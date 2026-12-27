// Local TeX reader. KaTeX runs only inside a disposable Markdown-style worker.
(function () {
  'use strict';
  const MAX_BYTES = 4096;
  const NS = 'http://www.w3.org/1998/Math/MathML';

  function parseFormula() {
    'use strict';
    self.onmessage = ({data}) => {
      self.onmessage = null;
      try {
        const {source, display} = data;
        if (typeof source !== 'string' || source.length > 4096 ||
            new TextEncoder().encode(source).length > 4096 ||
            /\\(?:[egx]?def|(?:re)?newcommand|providecommand|let|futurelet|csname|expandafter|href|url|includegraphics|html[A-Za-z]+)\b/.test(source)) {
          throw RangeError();
        }
        // The pinned 0.19.4 tree API lets us skip parsing markup altogether.
        // Drop the wrapper, annotation (which repeats the input), and classes.
        const tree = self.katex.__renderToDomTree(source, {
          output:'mathml', displayMode:display === true, throwOnError:true,
          strict:'error', trust:false, maxExpand:128, maxSize:8
        });
        const semantics = tree.children[0].children[0];
        if (semantics.type !== 'semantics') throw TypeError();
        let remaining = 1200;
        function pack(node, depth) {
          if (--remaining < 0 || depth > 32) throw RangeError();
          if (typeof node.text === 'string') return node.text;
          if (Number.isFinite(node.width) && !node.type) {
            return ['mspace', {width:node.width.toFixed(4) + 'em'}, []];
          }
          return [node.type, node.attributes, node.children.map(n => pack(n, depth + 1))];
        }
        const result = JSON.stringify(pack(semantics.children[0], 0));
        self.postMessage(result.length <= 65536 ? result : null);
      } catch (_) {
        self.postMessage(null);
      }
      self.close();
    };
    self.postMessage('ready');
  }

  const elements = new Set([
    'mrow','mi','mn','mo','mtext','mspace','mfrac','msqrt','mroot','mstyle',
    'msub','msup','msubsup','mover','munder','munderover','mtable','mtr','mtd'
  ]);
  function allow(name, value) {
    if (typeof value !== 'string' || value.length > 96) return false;
    switch (name) {
      case 'displaystyle': case 'stretchy': case 'fence': case 'separator':
      case 'accent': case 'accentunder': case 'largeop': case 'movablelimits':
        return value === 'true' || value === 'false';
      case 'scriptlevel': return /^[012]$/.test(value);
      case 'mathvariant':
        return /^(normal|italic|bold|bold-italic|double-struck|fraktur|script|sans-serif|monospace)$/.test(value);
      case 'columnalign': return /^(left|right|center)( (left|right|center))*$/.test(value);
      case 'width': case 'lspace': case 'rspace': case 'linethickness':
      case 'rowspacing': case 'columnspacing':
        return /^(0|[0-8](\.\d{1,6})?em)$/.test(value);
      default: return false;
    }
  }

  // Treat the worker response as untrusted data, including all attribute names.
  function build(result, display) {
    if (typeof result !== 'string' || result.length > 65536) throw RangeError();
    let remaining = 1200;
    function copy(node, depth) {
      if (--remaining < 0 || depth > 32) throw RangeError();
      if (typeof node === 'string' && depth && node.length <= MAX_BYTES) {
        return document.createTextNode(node);
      }
      if (!Array.isArray(node) || node.length !== 3) throw TypeError();
      const [tag, attrs, children] = node;
      if (!elements.has(tag) || !attrs || typeof attrs !== 'object' ||
          Array.isArray(attrs) || !Array.isArray(children)) throw TypeError();
      const el = document.createElementNS(NS, tag);
      for (const [name, value] of Object.entries(attrs)) {
        if (allow(name, value)) el.setAttribute(name, value);
      }
      for (const child of children) el.appendChild(copy(child, depth + 1));
      return el;
    }
    const math = document.createElementNS(NS, 'math');
    math.setAttribute('display', display ? 'block' : 'inline');
    math.appendChild(copy(JSON.parse(result), 0));
    if (!math.textContent.trim()) throw TypeError();
    return math;
  }

  let program;
  function workerProgram() {
    if (!program) {
      const bytes = Uint8Array.from(atob(window.ZKaTeXSource), c => c.charCodeAt(0));
      program = new Blob(['(', window.ZMarkdownSandbox.restrict.toString(), ')();\n',
        bytes, '\n;(', parseFormula.toString(), ')();\n'], {type:'text/javascript'});
    }
    return program;
  }

  const pending = [];
  let active;
  function pump() {
    if (active || !pending.length) return;
    const job = active = pending.shift();
    let worker, url, timer, started = false;
    function finish(result) {
      if (job !== active) return;
      clearTimeout(timer);
      if (worker) {
        worker.onmessage = worker.onerror = worker.onmessageerror = null;
        worker.terminate();
      }
      if (url) URL.revokeObjectURL(url);
      active = null;
      job.complete(result);
      queueMicrotask(pump);
    }
    job.cancel = () => finish(null);
    try {
      url = URL.createObjectURL(workerProgram());
      worker = new Worker(url);
      timer = setTimeout(job.cancel, 2000);
      worker.onerror = worker.onmessageerror = e => {
        e.preventDefault();
        finish(null);
      };
      worker.onmessage = e => {
        if (job !== active) return;
        if (started || e.data !== 'ready') return finish(started ? e.data : null);
        started = true;
        clearTimeout(timer);
        timer = setTimeout(job.cancel, 300);
        try { worker.postMessage(job.input); } catch (_) { finish(null); }
      };
    } catch (_) { finish(null); }
  }

  function stop() {
    for (const job of pending.splice(0)) job.complete(null);
    active?.cancel();
  }

  function render(source, {display = true, lang = 'en'} = {}) {
    const el = document.createElement('span');
    el.className = 'zmath ' + (display ? 'zmath-display' : 'zmath-inline');
    el.textContent = source;
    el.dataset.state = 'pending';
    function complete(result) {
      try {
        el.replaceChildren(build(result, display));
        el.dataset.state = 'ready';
      } catch (_) {
        el.dataset.state = 'source';
        el.title = lang === 'zh' ? '无法显示公式，已保留 LaTeX 源码' :
          lang === 'ko' ? '수식을 표시할 수 없어 LaTeX 원문을 보여 줍니다.' :
          globalThis.ZecI18n?.t?.('Cannot render this formula. Showing LaTeX source.') || 'Cannot render this formula. Showing LaTeX source.';
      }
    }
    if (typeof source !== 'string' || source.length > MAX_BYTES || !source.trim() ||
        new TextEncoder().encode(source).length > MAX_BYTES || pending.length >= 64 ||
        typeof MathMLElement === 'undefined') {
      complete(null);
    } else {
      pending.push({input:{source, display}, complete});
      queueMicrotask(pump);
    }
    return el;
  }
  window.ZMath = Object.freeze({render, stop, MAX_BYTES});
})();
