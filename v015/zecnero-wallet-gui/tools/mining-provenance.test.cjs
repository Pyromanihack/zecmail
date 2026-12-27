'use strict';

// Offline checks only. release-desktop/node/prepare.py verify handles OpenPGP.
// The 1.0.2 node update left all three 1.0.1 miner packages unchanged.
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const {resolve} = require('node:path');
const read = name => readFileSync(resolve(__dirname, '..', name), 'utf8');
const upstream = name => read('../release-desktop/node/upstream/' + name);
const sha = text => createHash('sha256').update(text).digest('hex');

test('desktop miner archive and executable pins match signed build records', () => {
  const sums = upstream('SHA256SUMS');
  assert.equal(sha(sums), '743fb20fddb526a8492805c6b218c269e7ef29c6c3e00b95aaa6e009ef899ffa');
  const manifest = Object.fromEntries(sums.trim().split('\n').map(line => line.split('  ').reverse()));
  const info = upstream('BUILD-INFO.txt');
  assert.equal(sha(info), manifest['BUILD-INFO.txt']);
  const lines = info.split('\n').map(line => line.trim().split(/\s+/));
  const rust = read('src-tauri/src/mining/package.rs').replace(/\s+/g, '').replaceAll(',)', ')');
  assert.ok(rust.includes('"https://downloads.zecnero.org/mainnet-v1.0.2/"'));
  for (const [target, suffix, binary, universal] of [
    ['"windows","x86_64"', 'windows-x86_64.zip', 'xmrig-zecnero.exe', false],
    ['"linux","x86_64"', 'linux-x86_64.tar.xz', 'xmrig-zecnero', false],
    ['"macos","aarch64"|"x86_64"', 'macos.tar.gz', 'xmrig-zecnero', true]
  ]) {
    const file = 'xmrig-zecnero-' + suffix;
    const row = lines.find(([name, hash, arch]) => name === binary &&
      /^[0-9a-f]{64}$/.test(hash) && (arch === 'x86_64') === universal);
    assert.ok(row, file);
    const shipped = universal ? row[1] : row[2];
    assert.match(shipped, /^[0-9a-f]{64}$/);
    const tuple = JSON.stringify([file, manifest[file], shipped]).slice(1, -1);
    assert.ok(rust.replaceAll('=>{(', '=>(').includes('(' + target + ')=>(' + tuple + ')'), file);
  }
});

test('project pool uses the published Orchard, transport and fee settings', () => {
  const pools = JSON.parse(read('ui/assets/mining-pools.json'));
  const official = pools.filter(p => p.host === 'stratum.zecnero.org' || p.name === 'Zecnero');
  assert.equal(official.length, 1);
  const {name, host, port, secure, solo, soloTls, kind, scheme, fee, min} = official[0];
  assert.deepEqual([name, host, port, secure, solo, soloTls, kind, scheme, fee, min],
    ['Zecnero', 'stratum.zecnero.org', 3333, 3334, 0, 0, 'nu1', 'PPLNS', '1%', '0.5']);
  const config = read('src-tauri/src/mining/config.rs');
  assert.match(config, /OFFICIAL_PIN:\s*&str\s*=\s*"7b9008238d300004c54c1aa4652eaeca6a75263f0bbc0fb37216f329b5fbeb19"/);
  assert.match(config, /"algo"\s*:\s*"rx\/zecnero2"/);
});
