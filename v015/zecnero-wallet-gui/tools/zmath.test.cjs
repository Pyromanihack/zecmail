'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; }
  set textContent(value) { this.children = [{textContent:value}]; }
  get textContent() { return this.children.map(c => c.textContent).join(''); }
  replaceChildren(...children) { this.children = children; }
  appendChild(child) { this.children.push(child); }
  setAttribute(key, value) { this.attrs[key] = value; }
}

function reader(reply) {
  const blobs = new Map();
  const document = {
    createElement: tag => new Element(tag),
    createElementNS: (ns, tag) => {
      assert.equal(ns, 'http://www.w3.org/1998/Math/MathML');
      return new Element(tag);
    },
    createTextNode: textContent => ({textContent})
  };
  class Worker {
    constructor(id) {
      blobs.get(id).text().then(source => {
        if (this.closed) return;
        const context = vm.createContext({
          TextEncoder, close() {}, fetch() {},
          postMessage: data => queueMicrotask(() => this.onmessage?.({data}))
        }, {codeGeneration:{strings:false, wasm:false}});
        vm.runInContext('self = globalThis;\n' + source, context);
        assert.equal(context.fetch, undefined);
        this.context = context;
      });
    }
    postMessage(data) {
      if (reply) this.onmessage({data:reply});
      else this.context.onmessage({data});
    }
    terminate() { this.closed = true; }
  }
  const context = vm.createContext({
    window:{}, Worker, Blob, Uint8Array, atob, document, MathMLElement:Element,
    TextEncoder, queueMicrotask, setTimeout, clearTimeout,
    URL:{createObjectURL(blob) { blobs.set('blob:math', blob); return 'blob:math'; },
      revokeObjectURL(id) { blobs.delete(id); }}
  });
  for (const file of ['vendor/katex-source.js','js/markdown-worker.js','js/zmath.js']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../ui', file), 'utf8'), context);
  }
  return {...context.window.ZMath, blobs};
}

async function render(api, source, display = true) {
  const el = api.render(source, {display, lang:'zh'});
  for (let i = 0; i < 200 && el.dataset.state === 'pending'; i++) {
    await new Promise(resolve => setTimeout(resolve, 5));
  }
  assert.equal(api.blobs.size, 0);
  return el;
}

test('pinned KaTeX worker renders native block and inline MathML', async () => {
  const api = reader();
  const block = await render(api, '\\frac{1}{2} + \\sqrt{x^2} \\leq \\sum_{i=1}^n i');
  assert.equal(block.dataset.state, 'ready');
  assert.equal(block.children[0].attrs.display, 'block');
  for (const tag of ['mfrac','msqrt','msup','munderover']) assert.ok(JSON.stringify(block).includes(tag));
  const inline = await render(api, 'x < y', false);
  assert.equal(inline.textContent, 'x<y');
  assert.equal(inline.children[0].attrs.display, 'inline');
  const matrix = await render(api, '\\begin{pmatrix}a&b\\\\c&d\\end{pmatrix}');
  assert.ok(JSON.stringify(matrix).includes('mtable'));
});

test('unsupported commands, malformed input and budgets leave readable source', async () => {
  const api = reader();
  for (const source of ['\\href{https://example.invalid}{link}', '\\htmlId{a}{x}',
    '\\includegraphics{file}', '\\def\\a{\\a}\\a', '\\sqrt{', '字'.repeat(1500),
    'x+'.repeat(700), '\\sqrt{'.repeat(45) + 'x' + '}'.repeat(45)]) {
    const el = await render(api, source);
    assert.equal(el.dataset.state, 'source');
    assert.equal(el.textContent, source);
    assert.match(el.title, /源码/);
  }
});

test('untrusted worker replies cannot create links, handlers or arbitrary elements', async () => {
  const bad = JSON.stringify(['mi',{href:'link', style:'display:none', onclick:'run'},['<img>']]);
  const safe = await render(reader(bad), 'x');
  assert.deepEqual(safe.children[0].children[0].attrs, {});
  assert.equal(safe.textContent, '<img>');
  const rejected = await render(reader('["img",{},[]]'), 'x');
  assert.equal(rejected.dataset.state, 'source');
});

test('stop revokes active URL and cancels queued work', async () => {
  const api = reader();
  const jobs = [api.render('x'),api.render('y')];
  await Promise.resolve();
  assert.equal(api.blobs.size, 1);
  api.stop();
  assert.equal(api.blobs.size, 0);
  assert.ok(jobs.every(el => el.dataset.state === 'source'));
});
