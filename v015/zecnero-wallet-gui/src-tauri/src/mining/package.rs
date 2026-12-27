//! A separate, user-requested component. No automatic downloads, updates or execution.
//! Digests from mainnet-v1.0.2 SHA256SUMS (archive) and BUILD-INFO.txt (program).
use ring::digest::{digest, SHA256};
use std::{
    fs,
    io::{Read, Write},
    path::{Path, PathBuf},
    time::Duration,
};
const BASE: &str = "https://downloads.zecnero.org/mainnet-v1.0.2/";
const MAX_ARCHIVE: u64 = 12 * 1024 * 1024;
const MAX_BIN: u64 = 48 * 1024 * 1024;

#[derive(serde::Serialize)]
pub(super) struct Package {
    url: String,
    archive_sha256: &'static str,
    sha256: &'static str,
    name: &'static str,
}

pub(super) fn package() -> Option<Package> {
    let (archive, archive_sha256, sha256) = match (std::env::consts::OS, std::env::consts::ARCH) {
        ("windows", "x86_64") => (
            "xmrig-zecnero-windows-x86_64.zip",
            "1da140a2addca6cfdad931897e902a2e71b0cd75d476300ec075eee04ade6438",
            "d49db70a00fb94d09fd0bb188e476a33ab9174e90404380d0536916e90354f1c",
        ),
        ("linux", "x86_64") => (
            "xmrig-zecnero-linux-x86_64.tar.xz",
            "19c2fbb3b0de29a982b2f36d881851baffaa8f3c013360ff287e40f4d4d135bd",
            "e81644f6f9a243086d0641ed85a909bb24a0f4e30f7b5a90c20f2a2860e9e6fa",
        ),
        ("macos", "aarch64" | "x86_64") => (
            "xmrig-zecnero-macos.tar.gz",
            "1129edc8583dd38363b29d03770ce51f9a6fe68b121529eb8d47d04c0adb6c31",
            "54bc633a16aa6bd2208733dc78548d7ddf2a91e128822c606acf5077e5f9c93c",
        ),
        _ => return None,
    };
    Some(Package {
        url: format!("{BASE}{archive}"),
        archive_sha256,
        sha256,
        name: if cfg!(windows) {
            "xmrig-zecnero.exe"
        } else {
            "xmrig-zecnero"
        },
    })
}

fn matches_digest(bytes: &[u8], expected: &str) -> bool {
    hex::encode(digest(&SHA256, bytes)) == expected
}
fn bounded(input: impl Read, limit: u64) -> Result<Vec<u8>, String> {
    let mut bytes = Vec::new();
    input
        .take(limit + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| "read")?;
    if bytes.is_empty() || bytes.len() as u64 > limit {
        return Err("size".into());
    }
    Ok(bytes)
}

pub(super) fn private_dir(path: &Path) -> Result<(), String> {
    let b = fs::DirBuilder::new();
    #[cfg(unix)]
    let b = {
        use std::os::unix::fs::DirBuilderExt;
        let mut b = b;
        b.mode(0o700);
        b
    };
    b.create(path).map_err(|_| "storage".to_owned())
}
pub(super) fn write_new(path: &Path, data: &[u8], executable: bool) -> Result<(), String> {
    let mut o = fs::OpenOptions::new();
    o.create_new(true).write(true);
    #[cfg(unix)]
    {
        use std::os::unix::fs::OpenOptionsExt;
        o.mode(if executable { 0o700 } else { 0o600 });
    }
    #[cfg(not(unix))]
    let _ = executable;
    let mut f = o.open(path).map_err(|_| "storage")?;
    if f.write_all(data).and_then(|_| f.sync_all()).is_err() {
        drop(f);
        let _ = fs::remove_file(path);
        return Err("storage".into());
    }
    Ok(())
}
fn directory(base: &Path) -> PathBuf {
    base.join("xmrig-zecnero-mainnet-v1.0.2")
}

// Never search PATH or accept an executable path from web content.
pub(super) fn locate(base: &Path) -> Result<(PathBuf, fs::File), String> {
    let pkg = package().ok_or("platform")?;
    let dir = directory(base);
    if dir.is_symlink() {
        return Err("storage".into());
    }
    let path = dir.join(pkg.name);
    let attr = path.symlink_metadata().map_err(|_| "missing")?;
    if !attr.is_file() || attr.len() > MAX_BIN {
        return Err("integrity".into());
    }
    let mut open = fs::OpenOptions::new();
    open.read(true);
    #[cfg(windows)]
    {
        use std::os::windows::fs::OpenOptionsExt;
        open.share_mode(1);
    }
    let file = open.open(&path).map_err(|_| "read")?;
    let bytes = bounded(&file, MAX_BIN)?;
    if !matches_digest(&bytes, pkg.sha256) {
        return Err("integrity".into());
    }
    Ok((path, file))
}

// Read the official single-executable ZIP directly into memory. Only reached
// after verifying the full archive. Never use archive paths as target paths.
#[cfg(any(windows, test))]
fn unzip(zip: &[u8]) -> Result<Vec<u8>, String> {
    let u16at = |i: usize| -> usize { usize::from(u16::from_le_bytes([zip[i], zip[i + 1]])) };
    if zip.len() < 30 || !zip.starts_with(b"PK\x03\x04") || u16at(6) & 1 != 0 {
        return Err("archive".into());
    }
    let name = zip.get(30..30 + u16at(26)).ok_or("archive")?;
    if name.rsplit(|v| *v == b'/').next() != Some(b"xmrig-zecnero.exe".as_slice()) {
        return Err("archive".into());
    }
    let payload = zip.get(30 + name.len() + u16at(28)..).ok_or("archive")?;
    match u16at(8) {
        8 => bounded(flate2::read::DeflateDecoder::new(payload), MAX_BIN),
        0 => {
            let size = u16at(18) + (u16at(20) << 16);
            bounded(payload.get(..size).ok_or("archive")?, MAX_BIN)
        }
        _ => Err("archive".into()),
    }
}

#[cfg(unix)]
fn untar(archive: &[u8]) -> Result<Vec<u8>, String> {
    use std::process::{Command, Stdio};
    let mut child = Command::new("/usr/bin/tar")
        .env_clear()
        .env("PATH", "/usr/bin:/bin")
        .arg(if cfg!(target_os = "macos") {
            "-xzOf"
        } else {
            "-xJOf"
        })
        .arg("-")
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::null())
        .spawn()
        .map_err(|_| "archive")?;
    let mut stdin = child.stdin.take().ok_or("archive")?;
    let output = child.stdout.take().ok_or("archive")?;
    std::thread::scope(|s| {
        let writer = s.spawn(move || stdin.write_all(archive));
        let result = bounded(output, MAX_BIN);
        if result.is_err() {
            let _ = child.kill();
        }
        let status = child.wait().map_err(|_| "archive")?;
        if !status.success() || !matches!(writer.join(), Ok(Ok(()))) {
            return Err("archive".into());
        }
        result
    })
}

pub(super) fn install(base: &Path) -> Result<(), String> {
    let pkg = package().ok_or("platform")?;
    if locate(base).is_ok() {
        return Ok(());
    }
    let archive = ureq::AgentBuilder::new()
        .timeout(Duration::from_secs(50))
        .redirects(0)
        .build()
        .get(&pkg.url)
        .call()
        .map_err(|_| "download")?;
    if archive.status() != 200 {
        return Err("download".into());
    }
    let bytes = bounded(archive.into_reader(), MAX_ARCHIVE)?;
    if !matches_digest(&bytes, pkg.archive_sha256) {
        return Err("integrity".into());
    }
    #[cfg(windows)]
    let program = unzip(&bytes)?;
    #[cfg(unix)]
    let program = untar(&bytes)?;
    if !matches_digest(&program, pkg.sha256) {
        return Err("integrity".into());
    }
    let dir = directory(base);
    if !dir.exists() {
        private_dir(&dir)?;
    }
    if dir.is_symlink() || !dir.is_dir() {
        return Err("storage".into());
    }
    let path = dir.join(pkg.name);
    // Do not replace any existing file, including a tampered component.
    write_new(&path, &program, true)?;
    locate(base).map(|_| ())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn bounded_reader_and_single_file_zip() {
        assert!(bounded(&b"long"[..], 3).is_err());
        assert!(unzip(b"short").is_err());
        let mut header = vec![0; 30];
        header[..4].copy_from_slice(b"PK\x03\x04");
        let name = b"xmrig-zecnero.exe";
        header[26] = name.len() as u8;
        header.extend_from_slice(name);
        header[8] = 8;
        let mut encoder =
            flate2::write::DeflateEncoder::new(Vec::new(), flate2::Compression::fast());
        encoder.write_all(b"synthetic sample").unwrap();
        header.extend(encoder.finish().unwrap());
        assert_eq!(unzip(&header).unwrap(), b"synthetic sample");
        header[31] = 0;
        assert!(unzip(&header).is_err());
        assert!(!matches_digest(&header, "invalid"));
    }
    #[test]
    fn untrusted_program_refused() {
        let root =
            std::env::temp_dir().join(format!("zecmail-component-{:x}", rand::random::<u128>()));
        let Some(pkg) = package() else { return };
        private_dir(&root).unwrap();
        let dir = directory(&root);
        private_dir(&dir).unwrap();
        let path = dir.join(pkg.name);
        write_new(&path, b"not a program", false).unwrap();
        assert!(write_new(&path, b"must not replace", false).is_err());
        assert_eq!(locate(&root).unwrap_err(), "integrity");
        fs::remove_file(path).unwrap();
        fs::remove_dir(dir).unwrap();
        fs::remove_dir(root).unwrap();
    }
}
