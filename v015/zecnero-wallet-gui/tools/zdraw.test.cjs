'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
require('../ui/js/zdraw.js');
const { encode, decode, example, render } = globalThis.ZDraw;
const wire = bytes => 'ZD1:' + Buffer.from(bytes).toString('base64url');
const line = { type: 'line', color: 0, points: [[0,0],[960,400]] };
const pen = points => ({ type: 'pen', color: 1, points });
const text = value => ({ type: 'text', color: 7, points: [[500,200]], text: value });

test('ZD1 stable line bytes and canonical base64url without padding', () => {
  assert.equal(encode([line]), 'ZD1:AQUAAADAkAc');
  assert.deepEqual(decode('ZD1:AQUAAADAkAc'), [line]);
  for (const s of [null, false, {}, '', 'ZD1:', 'ZD2:AQUAAADAkAc', 'ZD1:AQUAAADAkAc=',
    'ZD1:AQUAAADAkAd', 'ZD1:AQUAAADAkAc\n', 'ZD1:A+AK', 'ZD1:' + 'A'.repeat(3997)]) {
    assert.throws(() => decode(s));
  }
});

test('all types, signed delta boundaries and UTF-8 labels round trip', () => {
  const shapes = [line, pen([[0,0],[63,63],[127,127],[64,64],[0,0],[960,400],[0,0]]),
    pen([[42,35]]), text('速度 v / 위성 🛰️'),
    { type:'rect', color:2, points:[[1,1],[43,54]], hatch:true },
    { type:'diamond', color:3, points:[[300,100],[270,99]], dashed:true, hatch:true },
    { type:'ellipse', color:4, points:[[12,318],[29,8]], dashed:true },
    { type:'arrow', color:5, points:[[900,400],[188,99]] },
    text('a'.repeat(96)), text('文'.repeat(32))];
  const payload = encode(shapes);
  assert.match(payload,/^ZD1:[A-Za-z0-9_-]+$/);
  assert.equal(payload.length,Buffer.byteLength(payload,'utf8'));
  assert.deepEqual(decode(payload), shapes);
  assert.equal(encode(decode(payload)),payload);
});

test('example is an editable set of ordinary shapes within 640 B', () => {
  const payload = example();
  const drawing = decode(payload);
  assert.ok(drawing.length > 15);
  assert.ok(payload.length <= 640);
  assert.ok(drawing.some(s => s.type === 'ellipse' && s.dashed));
  assert.deepEqual(drawing.filter(s => s.type === 'text').map(s => s.text),['r','v']);
  drawing[0].points[0][0]++;
  assert.notEqual(encode(drawing), payload);
  assert.equal(example(), payload);
});

test('reject invalid objects, flags, labels and coordinates before output', () => {
  for (const s of [null,{},[],[null], [{...line,type:'image'}], [{...line,href:'external'}],
    [{...line,color:-1}], [{...line,color:'2'}], [{...line,color:8}], [{...line,hatch:true}],
    [{...line,dashed:'yes'}], [{...line,text:'data'}], [{...line,points:[[0,1]]}],
    [pen([])], [pen([[-1,1]])], [pen([[961,0]])], [pen([[0,401]])], [pen([[.1,2]])],
    [pen([[0,NaN]])], [pen([[0,1,2]])], [pen(Array(193).fill([0,0]))], [text('')],
    [text(' ')], [text('a'.repeat(97))], [text('文'.repeat(33))], [text('\ud800')],
    [text('A\nB')], [text('abc\u202e')], [{...text('a'),dashed:true}]]) {
    assert.throws(() => encode(s));
  }
});

test('bounds on shape count, point count and total byte length', () => {
  assert.equal(decode(encode(Array(64).fill(line))).length,64);
  assert.throws(() => encode(Array(65).fill(line)));
  const points = n => pen(Array.from({ length:n }, (_,i) => [i,i]));
  const full = Array(5).fill(points(192));
  assert.equal(decode(encode([...full,points(64)])).length,6);
  assert.throws(() => encode([...full,points(65)]));
  assert.throws(() => encode(Array(31).fill(text('a'.repeat(96)))));
});

test('untrusted input rejects malformed records, UTF-8, and non-minimal integers', () => {
  const invalid = [
    [0], [65], [1,7,0,0,0], [1,5,0,0,8,0,0,0], [1,5,0,145,1,0,0,0],
    [1,5,193,0,6,0,0,0], [1,5|128,0,0,0,0,0,0],
    [1,0,0,0,0,192], [1,0,0,0,0,1,1,1], [1,0,0,0,0,1,128,0,0],
    [1,0,0,0,0,1,255,255,255,255], [1,6,0,0,0,0], [1,6,0,0,0,1,255],
    [1,6,0,0,0,2,192,128], [1,6,0,0,0,1,0], [1,6,0,0,0,2,97],
    [1,70,0,0,0,1,97], [1,6,0,0,0,1,97,0]
  ];
  for (const bytes of invalid) assert.throws(() => decode(wire(bytes)), JSON.stringify(bytes));
  const source = Buffer.from(example().slice(4),'base64url');
  for (let i = 0; i < source.length; i++) assert.throws(() => decode(wire(source.subarray(0,i))));
  assert.throws(() => render(wire([0])), RangeError);
});

test('corruptions can only decode into canonical drawings', () => {
  const source = Buffer.from(example().slice(4),'base64url');
  for (let i = 0; i < source.length; i++) {
    const mutated = Buffer.from(source);
    mutated[i] ^= 1 << (i%8);
    const value = wire(mutated);
    let shapes;
    try { shapes = decode(value); } catch { continue; }
    assert.equal(encode(shapes),value);
  }
});
