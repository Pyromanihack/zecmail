//! Local display name, independent of the miner and its login. Never query a
//! processor serial number or forward this value to the pool.
use std::sync::OnceLock;

pub(super) fn model() -> Option<String> {
    static NAME: OnceLock<Option<String>> = OnceLock::new();
    NAME.get_or_init(detect).clone()
}

fn detect() -> Option<String> {
    #[cfg(target_os = "macos")]
    if let Ok(output) = std::process::Command::new("/usr/sbin/sysctl")
        .args(["-n", "machdep.cpu.brand_string"])
        .env_clear()
        .output()
    {
        if output.status.success() {
            if let Some(name) = clean(&output.stdout) {
                return Some(name);
            }
        }
    }
    #[cfg(target_arch = "x86_64")]
    if let Some(name) = brand() {
        return Some(name);
    }
    #[cfg(target_os = "linux")]
    {
        use std::io::Read;
        let mut first = String::new();
        std::fs::File::open("/proc/cpuinfo")
            .ok()?
            .take(8192)
            .read_to_string(&mut first)
            .ok()?;
        return cpuinfo_model(&first);
    }
    #[cfg(not(target_os = "linux"))]
    None
}

#[cfg(target_arch = "x86_64")]
fn brand() -> Option<String> {
    use std::arch::x86_64::__cpuid;
    let mut name = [0u8; 48];
    // SAFETY: CPUID is available on x86-64. Check the largest extended
    // function before reading the three brand-string leaves. Rust 1.85
    // declares the intrinsic unsafe, newer toolchains make it safe.
    #[allow(unused_unsafe)]
    unsafe {
        if __cpuid(0x8000_0000).eax < 0x8000_0004 {
            return None;
        }
        for (leaf, block) in (0x8000_0002..=0x8000_0004).zip(name.chunks_exact_mut(16)) {
            let r = __cpuid(leaf);
            for (part, word) in block.chunks_exact_mut(4).zip([r.eax, r.ebx, r.ecx, r.edx]) {
                part.copy_from_slice(&word.to_le_bytes());
            }
        }
    }
    clean(&name)
}

#[cfg(any(target_os = "linux", test))]
fn cpuinfo_model(text: &str) -> Option<String> {
    text.lines().find_map(|line| {
        let (field, value) = line.split_once(':')?;
        match field.trim() {
            "model name" | "Processor" => clean(value.as_bytes()),
            _ => None,
        }
    })
}

fn clean(bytes: &[u8]) -> Option<String> {
    let text = std::str::from_utf8(bytes)
        .ok()?
        .trim_matches(['\0', ' ', '\t', '\r', '\n']);
    if text.len() > 128
        || !text.chars().any(|c| c.is_ascii_alphabetic())
        || !text
            .chars()
            .all(|c| c.is_ascii_graphic() || matches!(c, ' ' | '\t' | '®' | '™'))
    {
        return None;
    }
    Some(text.split_ascii_whitespace().collect::<Vec<_>>().join(" "))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalizes_cpu_brand_and_sysctl_padding() {
        assert_eq!(
            clean(b"  AMD Ryzen   9 9950X  \0\0").as_deref(),
            Some("AMD Ryzen 9 9950X")
        );
        assert_eq!(clean(b"Apple M4 Pro\n").as_deref(), Some("Apple M4 Pro"));
        for invalid in ["", "0", "Chip\0extra", "Chip\nextra", "Chip\u{202e}abc"] {
            assert!(clean(invalid.as_bytes()).is_none());
        }
        assert!(clean(&[b'x'; 129]).is_none());
        assert!(clean(&[0xff]).is_none());
    }

    #[test]
    fn selects_only_cpu_model_fields() {
        let text = "processor : 0\nmodel name\t: Cortex-A76\nSerial : ignored\n";
        assert_eq!(cpuinfo_model(text).as_deref(), Some("Cortex-A76"));
        assert_eq!(
            cpuinfo_model("Processor : ARMv7\n").as_deref(),
            Some("ARMv7")
        );
        assert!(cpuinfo_model("processor : 0\nSerial : ignored\n").is_none());
    }

    #[test]
    fn local_detection_is_stable_or_unavailable() {
        if let Some(name) = model() {
            assert_eq!(clean(name.as_bytes()).as_deref(), Some(name.as_str()));
            assert_eq!(model(), Some(name));
        }
    }
}
