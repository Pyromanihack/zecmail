// Usage: npm pack --ignore-scripts katex@0.19.4, extract the npm archive,
// then run node tools/build-katex-source.cjs <path/to/package>.
// --check verifies the bundled bytes offline without an npm installation.
// https://registry.npmjs.org/katex/-/katex-0.19.4.tgz
// sha512-A6BFAST8DIJsneMOcyX59AYfUi7CMul1Mr37YVBLGtXNaSvhY0LBLZPffzlrLtWz2eAtV2DYrR6RkK1rvq2aXw==
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const assert = require('node:assert/strict');
const vendor = path.join(__dirname, '../ui/vendor');
const script = path.join(vendor, 'katex-source.js');
const license = path.join(vendor, 'katex-LICENSE.md');
const check = process.argv[2] === '--check';
const banner = '// Generated with tools/build-katex-source.cjs. KaTeX 0.19.4, MIT, see katex-LICENSE.md.\n' +
  "Object.defineProperty(window,'ZKaTeXSource',{value:'";
const read = file => fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
const prior = check && read(script);
const source = check ? Buffer.from(prior.slice(banner.length).split("'")[0], 'base64')
  : fs.readFileSync(path.join(process.argv[2], 'dist/katex.min.js'));
const notice = read(check ? license : path.join(process.argv[2], 'LICENSE'));
const sha256 = data => createHash('sha256').update(data).digest('hex');
assert.equal(sha256(source), '62413c6678a2796f27d776f60e3d596d2421b6b511b26ae533415a1f39ef8a35');
assert.equal(sha256(notice), '766ccc1f306c885aa45542a9846bbd0a505b27a0374f146778171c2254ce18e3');
const asset = banner + source.toString('base64') + "'});\n";
if (check) {
  assert.ok(prior === asset, 'Stale KaTeX asset');
} else {
  fs.writeFileSync(script, asset);
  fs.writeFileSync(license, notice);
}
