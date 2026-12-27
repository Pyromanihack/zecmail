/* ZD1 is a data-only vector format. All coordinates are in a 960 × 400 plane.
   Byte 0 is the shape count. A record starts with H D CCC TTT (hatch,
   dash, palette, type), then the first point x-low, y-low, x-high:y-high.
   A pen adds a count of subsequent points and zigzag LEB128 coordinate
   deltas. Text adds a byte count and UTF-8. Other types add one point. */
(function (root) {
  'use strict';
  const W = 960, H = 400, MAX_BYTES = 4000, MAX_SHAPES = 64, MAX_POINTS = 1024;
  const MAX_STROKE = 192, MAX_TEXT = 96;
  const types = ['pen', 'rect', 'diamond', 'ellipse', 'arrow', 'line', 'text'];
  const palette = ['#f4f5f7', '#ff851c', '#ffda34', '#3de3bf', '#41a4ff', '#b794ff', '#ff6f89', '#969fac'];
  const utf8 = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });
  function check(ok) {
    if (!ok) throw new RangeError('Invalid ZD1 drawing');
  }
  const valid = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
  function point(x, y) {
    check(valid(x, W) && valid(y, H));
    return [x, y];
  }
  function label(text) {
    check(typeof text === 'string' && text.length <= MAX_TEXT && text.trim() &&
      !/[\x00-\x1f\x7f-\x9f\u2028-\u202e\u2066-\u2069\ufeff\uD800-\uDFFF]/u.test(text));
    const bytes = utf8.encode(text);
    check(bytes.length <= MAX_TEXT);
    return bytes;
  }
  function pack(bytes) {
    return 'ZD1:' + btoa(String.fromCharCode(...bytes))
      .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function encode(shapes) {
    check(Array.isArray(shapes) && shapes.length > 0 && shapes.length <= MAX_SHAPES);
    let count = 0;
    const bytes = [shapes.length];
    function delta(n) {
      const u = (n << 1) ^ (n >> 31);
      if (u < 128) bytes.push(u);
      else bytes.push(128 | (u & 127), u >> 7);
    }
    for (const shape of shapes) {
      check(shape && Object.keys(shape).every(k => ['type','color','points','text','hatch','dashed'].includes(k)));
      const { type, color, points, text, hatch = false, dashed = false } = shape;
      const id = types.indexOf(type);
      check(id >= 0 && valid(color, 7) && Array.isArray(points) && points.length &&
        (type === 'pen' ? points.length <= MAX_STROKE : points.length === (type === 'text' ? 1 : 2)));
      check(typeof dashed === 'boolean' && typeof hatch === 'boolean' &&
        (!hatch || id <= 3) && (type === 'text' ? !dashed : text === undefined));
      count += points.length;
      check(count <= MAX_POINTS);
      bytes.push(id | (color << 3) | (dashed ? 64 : 0) | (hatch ? 128 : 0));
      for (let i = 0; i < points.length; i++) {
        check(Array.isArray(points[i]) && points[i].length === 2);
        const [x, y] = point(...points[i]);
        if (i && type === 'pen') {
          delta(x - points[i-1][0]);
          delta(y - points[i-1][1]);
        } else {
          bytes.push(x & 255, y & 255, ((x >> 8) << 1) | (y >> 8));
          if (type === 'pen') bytes.push(points.length - 1);
          if (type === 'text') {
            const content = label(text);
            bytes.push(content.length, ...content);
          }
        }
      }
    }
    const payload = pack(bytes);
    check(payload.length <= MAX_BYTES);
    return payload;
  }
  function decode(payload) {
    check(typeof payload === 'string' && payload.length <= MAX_BYTES && /^ZD1:[\w-]+$/.test(payload));
    const raw = atob(payload.slice(4).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    let i = 0, count = 0;
    function read() {
      check(i < bytes.length);
      return bytes[i++];
    }
    function absolute() {
      const x = read(), y = read(), high = read();
      return point(x + ((high >> 1) << 8), y + ((high & 1) << 8));
    }
    function delta() {
      const first = read();
      const u = first < 128 ? first : (first & 127) + read() * 128;
      return (u >>> 1) ^ -(u & 1);
    }
    const n = read(), shapes = [];
    check(n && n <= MAX_SHAPES);
    while (shapes.length < n) {
      const header = read(), type = types[header & 7];
      check(type);
      const points = [absolute()], shape = { type, color: (header >> 3) & 7, points };
      if (header & 64) shape.dashed = true;
      if (header & 128) shape.hatch = true;
      if (type === 'pen') {
        let more = read();
        check(more < MAX_STROKE && count + more < MAX_POINTS);
        while (more--) {
          const [x, y] = points[points.length - 1];
          points.push(point(x + delta(), y + delta()));
        }
      } else if (type === 'text') {
        const len = read();
        check(len && len <= MAX_TEXT && i + len <= bytes.length);
        shape.text = decoder.decode(bytes.subarray(i, i + len));
        i += len;
      } else points.push(absolute());
      count += points.length;
      check(count <= MAX_POINTS);
      shapes.push(shape);
    }
    // Require a canonical wire representation including all flags and padding bits.
    check(i === bytes.length && encode(shapes) === payload);
    return shapes;
  }

  // Every part of the example is an ordinary editable shape.
  function example() {
    const shapes = [];
    function add(type, color, xy, props) {
      const points = [];
      for (let i = 0; i < xy.length; i += 2) points.push([xy[i], xy[i+1]]);
      shapes.push({ type, color, points, ...props });
    }
    const hatch = { hatch: true }, dashed = { dashed: true };
    add('ellipse', 0, [207,78,741,334], dashed);
    add('ellipse', 4, [373,105,575,307], hatch);
    add('pen', 3, [387,155,402,141,417,131,429,126,437,132,451,124,462,127,470,124,479,131,475,138,463,136,469,144,455,153,447,154,433,168,435,178,424,171,411,177,406,186,415,183,421,190,418,194,409,191,401,194,398,187,390,187,388,177,393,168,387,155], hatch);
    add('pen', 3, [420,194,429,203,440,198,453,204,466,217,479,221,483,230,477,241,465,246,460,259,447,271,449,281,443,285,437,275,437,248,425,238,419,228,424,213,420,208,418,196], hatch);
    add('pen', 3, [568,180,556,177,549,180,541,176,528,181,521,191,522,206,529,214,544,213,550,217,549,237,553,249,559,242,563,228,571,220,572,202,568,180], hatch);
    add('pen', 3, [541,138,532,148,536,152,547,148,550,152,541,161,546,166,557,160,563,167], hatch);
    add('arrow', 1, [474,206,666,111], dashed);
    add('ellipse', 1, [468,200,480,212], hatch);
    add('text', 1, [588,125], { text: 'r' });
    add('arrow', 3, [630,81,549,51]);
    add('text', 3, [588,38], { text: 'v' });
    // Satellite, with tilted solar arrays, antenna and receiver.
    add('line', 2, [652,85,710,112]);
    add('pen', 2, [678,80,699,90,686,115,665,105,678,80], hatch);
    add('pen', 2, [683,64,704,74,696,78,688,75,683,64], hatch);
    add('line', 2, [691,77,687,84]);
    add('line', 2, [694,69,699,59]);
    for (const [x,y] of [[645,65],[704,94]]) {
      add('pen', 4, [x,y,x+24,y+12,x+15,y+31,x-9,y+19,x,y], hatch);
      add('pen', 0, [x,y,x+24,y+12,x+15,y+31,x-9,y+19,x,y]);
      add('line', 0, [x+12,y+6,x+3,y+25]);
      add('line', 0, [x-4,y+9,x+20,y+21]);
    }
    for (const [x,y] of [[170,109],[243,63],[174,321],[817,71],[816,279]]) {
      add('pen', 2, [x,y-8,x+1,y-1,x+6,y,x+1,y+1,x,y+8,x-1,y+1,x-6,y,x-1,y-1,x,y-8]);
    }
    add('pen', 2, [272,67]);
    add('pen', 2, [751,317]);
    return encode(shapes);
  }

  function bounds(points) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const x = Math.min(...xs), y = Math.min(...ys);
    return [x, y, Math.max(...xs) - x, Math.max(...ys) - y];
  }
  function textBox(ctx, shape) {
    const variable = /^[a-z]$/i.test(shape.text);
    ctx.font = variable ? 'italic 44px Georgia, "Times New Roman", serif' :
      '500 29px "IBM Plex Sans", system-ui, sans-serif';
    const w = Math.min(W - 12, Math.ceil(ctx.measureText(shape.text).width)), h = 42;
    const [cx, cy] = shape.points[0];
    return [clamp(cx - w/2, 6, W - w - 6), clamp(cy - h/2, 0, H - h), w, h];
  }
  function shapePath({ type, points, hatch }) {
    const path = new Path2D();
    const [x, y, w, h] = bounds(points);
    const [a,b] = points[0], [c,d] = points[1] || points[0];
    if (type === 'rect') path.rect(x,y,w,h);
    if (type === 'ellipse') path.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);
    if (type === 'diamond') {
      path.moveTo(x+w/2,y);
      path.lineTo(x+w,y+h/2);
      path.lineTo(x+w/2,y+h);
      path.lineTo(x,y+h/2);
      path.closePath();
    }
    if (type === 'arrow' || type === 'line') {
      path.moveTo(a,b);
      path.lineTo(c,d);
    }
    if (type === 'pen') {
      path.moveTo(a,b);
      if (points.length === 1) path.lineTo(a+0.01,b);
      for (let i = 1; i < points.length; i++) {
        const [u,v] = points[i], next = points[i+1];
        if (next && !hatch) path.quadraticCurveTo(u,v,(u+next[0])/2,(v+next[1])/2);
        else path.lineTo(u,v);
      }
      if (hatch) path.closePath();
    }
    return path;
  }
  function draw(ctx, shape) {
    const { type, color, points, dashed, hatch } = shape;
    ctx.strokeStyle = ctx.fillStyle = palette[color];
    if (type === 'text') {
      const [x, y, w, h] = textBox(ctx, shape);
      ctx.textBaseline = 'middle';
      ctx.fillText(shape.text,x,y+h/2,w);
      return;
    }
    const path = shapePath(shape);
    if (hatch) {
      const [x,y,w,h] = bounds(points);
      ctx.save();
      ctx.clip(path);
      ctx.fillStyle = '#0b101a';
      ctx.fillRect(x,y,w,h);
      ctx.globalAlpha = .18;
      ctx.fillStyle = palette[color];
      ctx.fillRect(x,y,w,h);
      ctx.globalAlpha = .86;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      const step = Math.max(4, Math.min(10, (w+h)/39));
      for (let offset = 0; offset < w+h; offset += step) {
        ctx.moveTo(x+offset,y-1);
        ctx.lineTo(x+offset-h+Math.sin(offset*3)*3,y+h+1);
      }
      ctx.stroke();
      ctx.restore();
    }
    ctx.lineWidth = dashed ? 2.8 : points.length === 1 ? 6 : 3.5;
    if (dashed) ctx.setLineDash([12,11]);
    ctx.stroke(path);
    if (dashed) ctx.setLineDash([]);
    if (type === 'arrow') {
      const [[a,b],[c,d]] = points;
      const theta = Math.atan2(d-b,c-a);
      const size = Math.min(18,Math.hypot(c-a,d-b)*.55);
      ctx.beginPath();
      ctx.moveTo(c,d);
      for (const angle of [theta-.42, theta+.42]) ctx.lineTo(c-size*Math.cos(angle),d-size*Math.sin(angle));
      ctx.closePath();
      ctx.fill();
    }
  }
  function paint(canvas, shapes, selected = -1) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    ctx.clearRect(0,0,W,H);
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const shape of shapes) draw(ctx,shape);
    const item = shapes[selected];
    if (item) {
      const [x,y,w,h] = item.type === 'text' ? textBox(ctx,item) : bounds(item.points);
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#ff882b';
      ctx.fillStyle = '#fff4d7';
      ctx.strokeRect(x-7,y-7,w+14,h+14);
      for (const u of [x-7,x+w+7]) for (const v of [y-7,y+h+7]) {
        ctx.fillRect(u-4,v-4,8,8);
        ctx.strokeRect(u-4,v-4,8,8);
      }
    }
  }
  function hit(canvas, shapes, [x,y], touch) {
    const ctx = canvas.getContext('2d');
    const radius = Math.min(29, (touch ? 11 : 6)*W/canvas.getBoundingClientRect().width);
    ctx.save();
    ctx.resetTransform();
    ctx.lineWidth = 2*radius;
    let result = -1;
    for (let i = shapes.length-1; i >= 0; i--) {
      const item = shapes[i];
      if (item.type === 'text') {
        const [u,v,w,h] = textBox(ctx,item);
        if (x >= u-radius && x <= u+w+radius && y >= v-radius && y <= v+h+radius) result = i;
      } else {
        const path = shapePath(item);
        if (ctx.isPointInStroke(path,x,y)) result = i;
        // Prefer strokes over the empty interior of an overlapping shape.
        else if ((item.hatch || ['rect','ellipse','diamond'].includes(item.type)) &&
          ctx.isPointInPath(path,x,y)) {
          if (item.hatch) result = i;
          else if (result === -1) result = i;
          if (!item.hatch) continue;
        } else continue;
      }
      if (result === i) break;
    }
    ctx.restore();
    return result;
  }
  function clamp(n,min,max) { return Math.min(max,Math.max(min,n)); }
  function move(item, dx, dy) {
    const [x,y,w,h] = bounds(item.points);
    dx = clamp(dx,-x,W-x-w);
    dy = clamp(dy,-y,H-y-h);
    return { ...item, points: item.points.map(([u,v]) => [u+dx,v+dy]) };
  }

  const words = {
    title: ['Vector canvas','矢量画板','벡터 캔버스'],
    example: ['Load example','载入示例','예시 불러오기'],
    save: ['Done','完成','완료'], cancel: ['Cancel','取消','취소'],
    expand: ['View fullscreen','全屏查看','전체 화면으로 보기'], close: ['Close','关闭','닫기'],
    pen: ['Pen','画笔','펜'], select: ['Select and move','选择并移动','선택 및 이동'],
    rect: ['Rectangle','矩形','사각형'], diamond: ['Diamond','菱形','마름모'],
    ellipse: ['Ellipse','椭圆','타원'], arrow: ['Arrow','箭头','화살표'],
    line: ['Line','直线','직선'], text: ['Text','文字','텍스트'], erase: ['Eraser','橡皮擦','지우개'],
    undo: ['Undo','撤销','실행 취소'], redo: ['Redo','重做','다시 실행'],
    delete: ['Delete selected','删除选中项','선택 항목 삭제'], clear: ['Clear canvas','清空画板','모두 지우기'],
    hatch: ['Hatched fill','斜线填充','사선 채우기'], dashed: ['Dashed stroke','虚线','점선'],
    ink: ['White Orange Yellow Mint Blue Violet Pink Gray','白色 橙色 黄色 薄荷绿 蓝色 紫色 粉色 灰色','흰색 주황색 노란색 민트색 파란색 보라색 분홍색 회색'],
    label: ['Enter a label','输入文字','텍스트 입력'], edit: ['Edit text','编辑文字','텍스트 편집'],
    apply: ['Apply','应用','적용'], zoomIn: ['Zoom in','放大','확대'], zoomOut: ['Zoom out','缩小','축소'],
    fit: ['Fit to screen','适应屏幕','화면에 맞추기'],
    over: ['Drawing exceeds byte limit','画板内容超出字节限制','용량 제한 초과'],
    full: ['Drawing limit reached. Remove an object or simplify a stroke.','已达画板上限，请删除图形或简化笔迹。','한도에 도달했습니다. 개체를 삭제하거나 획을 단순화하세요.'],
    failed: ['Could not insert drawing. Check the available space.','未能插入画板，请检查剩余空间。','그림을 삽입할 수 없습니다. 남은 공간을 확인하세요.'],
    invalid: ['Use plain text up to 96 bytes.','请输入不超过 96 字节的纯文本。','일반 텍스트를 96바이트 이내로 입력하세요.'],
    hint: ['Choose a tool and draw here','选择工具，在这里绘制','도구를 선택하고 여기에 그려 보세요'],
    shift: ['Hold Shift to constrain proportions or angles','按住 Shift 键固定比例或角度','Shift 키로 비율 또는 각도 고정']
  };
  function translator(lang = document.documentElement.lang) {
    const i = /^zh/i.test(lang) ? 1 : /^ko/i.test(lang) ? 2 : 0;
    return id => i ? words[id][i] : globalThis.ZecI18n?.t?.(words[id][0]) || words[id][0];
  }
  const icons = {
    title: 'M4 4h5v5H4z M15 4h5v5h-5z M4 15h5v5H4z M15 15h5v5h-5z M9 6.5h6 M9 17.5h6 M6.5 9v6 M17.5 9v6',
    pen: 'm3 21 1-5L17 3q1-1 2 0l2 2q1 1 0 2L8 20Z M14 6l4 4 M4 16l4 4',
    select: 'm4 3 15 10-7 1-3 7Z M13 15l5 6',
    rect: 'M3 4h18v16H3z', diamond: 'M12 2 22 12 12 22 2 12z',
    ellipse: 'M3 12a9 9 0 1 1 18 0a9 9 0 1 1-18 0',
    arrow: 'M3 12h18 M14 5l7 7-7 7', line: 'M4 20 20 4',
    text: 'M4 20 12 4l8 16 M7 15h10 M2 20h4 M18 20h4',
    erase: 'm3 14 10-11q1-1 2 0l6 6q1 1 0 2l-8 9H8l-5-4q-1-1 0-2 M7 10l8 8 M13 20h8',
    undo: 'm8 4-5 5 5 5 M4 9h10a6 6 0 0 1 0 12h-3',
    redo: 'm16 4 5 5-5 5 M20 9H10a6 6 0 0 0 0 12h3',
    dashed: 'M2 12h4m4 0h4m4 0h4',
    hatch: 'M3 4h18v16H3z M4 11l7-7 M4 19 19 4 M11 20l10-10',
    delete: 'M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7',
    save: 'm4 12 5 5L20 6', close: 'M5 5l14 14M19 5 5 19',
    expand: 'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6',
    zoomIn: 'M4 12h16 M12 4v16', zoomOut: 'M4 12h16',
    example: 'M5 7h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V9q0-2 2-2 M7 3h10 M4 18l5-5 4 4 3-3 5 5 M16 10v.5'
  };
  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text) node.textContent = text;
    return node;
  }
  function icon(id) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg'), path = document.createElementNS(ns, 'path');
    svg.setAttribute('viewBox','0 0 24 24');
    svg.setAttribute('aria-hidden','true');
    path.setAttribute('d',icons[id]);
    svg.append(path);
    return svg;
  }
  function button(id, title, fn, caption = false) {
    const b = el('button','zd-btn');
    b.type = 'button';
    b.dataset.action = id;
    b.title = title;
    b.setAttribute('aria-label',title);
    if (icons[id]) b.append(icon(id));
    if (caption || !icons[id]) b.append(title);
    b.addEventListener('click',fn);
    return b;
  }
  function modal(cls, title) {
    const node = el('dialog', cls + ' zdraw-dialog zd-dialog');
    node.setAttribute('aria-label',title);
    node.addEventListener('close',() => node.remove(),{ once:true });
    node.addEventListener('keydown',e => e.stopPropagation());
    document.body.append(node);
    return node;
  }
  function board(scale, t, shapes) {
    const canvas = el('canvas','zdraw-board');
    canvas.width = W*scale;
    canvas.height = H*scale;
    canvas.setAttribute('aria-label', t('title'));
    paint(canvas,shapes);
    return canvas;
  }
  function render(payload, lang) {
    const shapes = decode(payload), t = translator(lang);
    const wrap = el('div','zdraw-view');
    const thumb = board(1,t,shapes);
    thumb.setAttribute('role','img');
    function expand(e) {
      e.stopPropagation();
      const dialog = modal('zdraw-full',t('title'));
      const stage = el('div','zd-stage');
      const canvas = board(2,t,shapes);
      const zoom = zoomBar(stage,canvas,t);
      stage.append(canvas);
      dialog.append(stage,zoom,button('close',t('close'),() => dialog.close()));
      dialog.showModal();
    }
    wrap.append(thumb, button('expand', t('expand'), expand));
    return wrap;
  }
  function zoomBar(stage,canvas,t) {
    const group = el('div','zd-cluster zd-zoom');
    const out = button('zoomOut',t('zoomOut'),() => change(level-1));
    const fit = button('fit',t('fit'),() => change(1));
    const plus = button('zoomIn',t('zoomIn'),() => change(level+1));
    let level = 1;
    function change(next) {
      const x = (stage.scrollLeft + stage.clientWidth/2) / level;
      const y = (stage.scrollTop + stage.clientHeight/2) / level;
      level = clamp(next,1,4);
      canvas.dataset.zoom = String(level);
      fit.textContent = level*100 + '%';
      out.disabled = level === 1;
      plus.disabled = level === 4;
      stage.scrollLeft = x*level - stage.clientWidth/2;
      stage.scrollTop = y*level - stage.clientHeight/2;
    }
    group.append(out,fit,plus);
    change(1);
    return group;
  }

  // Keep the original input samples out of the payload. Replace the most
  // recent sample while a stroke continues in nearly the same direction.
  function extend(points, p) {
    const [x,y] = p, [u,v] = points[points.length-1];
    if (Math.hypot(x-u,y-v) < 2) return;
    if (points.length > 1) {
      const [a,b] = points[points.length-2];
      const forward = (x-u)*(u-a)+(y-v)*(v-b);
      if (forward >= 0 && Math.abs((x-a)*(v-b)-(y-b)*(u-a)) < 1.35*Math.hypot(x-a,y-b)) {
        points[points.length-1] = p;
        return;
      }
    }
    // Avoid truncating a long stroke at the per-object limit.
    if (points.length === MAX_STROKE) {
      let best = Infinity, remove = 1;
      for (let i = 1; i < points.length-1; i++) {
        const [a,b] = points[i-1], [c,d] = points[i], [e,f] = points[i+1];
        const area = Math.abs((c-a)*(f-b)-(d-b)*(e-a));
        if (area < best) { best = area; remove = i; }
      }
      points.splice(remove,1);
    }
    points.push(p);
  }
  function snap(tool, [a,b], [x,y]) {
    if (['rect','ellipse','diamond'].includes(tool)) {
      const side = Math.min(Math.max(Math.abs(x-a),Math.abs(y-b)), x<a ? a : W-a, y<b ? b : H-b);
      return [x<a ? a-side : a+side, y<b ? b-side : b+side];
    }
    const angle = Math.round(Math.atan2(y-b,x-a)*4/Math.PI)*Math.PI/4;
    const len = Math.hypot(x-a,y-b);
    return [clamp(a+Math.round(len*Math.cos(angle)),0,W),clamp(b+Math.round(len*Math.sin(angle)),0,H)];
  }
  function enterText(t, initial, accept) {
    const d = modal('zdraw-label zd-label',t('label'));
    const input = el('input','zd-field');
    input.maxLength = MAX_TEXT;
    input.value = initial;
    input.placeholder = t('label');
    input.setAttribute('aria-label',t('label'));
    input.autocomplete = 'off';
    input.spellcheck = false;
    const error = el('span','zd-error');
    error.setAttribute('role','alert');
    function apply() {
      const value = input.value.trim();
      try { label(value); } catch {
        error.textContent = t('invalid');
        return;
      }
      d.close();
      accept(value);
    }
    const actions = el('div','zd-actions');
    actions.append(button('cancel',t('cancel'),() => d.close()),button('apply',t('apply'),apply));
    d.append(el('strong','',t('text')),input,error,actions);
    input.addEventListener('keydown',e => {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); apply(); }
    });
    d.showModal();
    input.focus();
    input.select();
  }

  function open({payload = null, budget = MAX_BYTES, onSave, lang} = {}) {
    const t = translator(lang);
    let shapes = payload === null ? [] : decode(payload);
    const limit = Number.isFinite(budget) ? clamp(Math.floor(budget),0,MAX_BYTES) : 0;
    const d = modal('zdraw-editor',t('title'));
    const header = el('div','zd-head'), title = el('strong','zd-title');
    const stage = el('div','zd-stage');
    const canvas = board(2,t,shapes);
    const hint = el('span','zd-hint',t('hint'));
    const tools = el('div','zd-tools'), colors = el('div','zd-cluster zd-swatches');
    const history = el('div','zd-cluster zd-history');
    const options = el('div','zd-tools zd-options');
    const footer = el('div','zd-foot');
    const bytes = el('span','zd-bytes');
    const error = el('span','zd-error');
    error.setAttribute('role','status');
    const before = [], after = [];
    let tool = shapes.length ? 'select' : 'pen', selected = -1, drag = null;
    let ink = 0, dashed = false, hatch = false, saving = false;
    const action = (id,fn,caption) => button(id,t(id),fn,caption);
    const load = action('example',() => {
      if (commit(decode(example()))) choose('select');
    },true);
    const undo = action('undo',() => restore(before,after));
    const redo = action('redo',() => restore(after,before));
    const remove = action('delete',() => erase(selected));
    const clear = action('clear',() => commit([]));
    const cancel = action('cancel',() => d.close());
    const save = action('save',submit,true);
    const edit = action('edit',() => editLabel(selected));
    const dash = action('dashed',() => toggle('dashed'));
    const fill = action('hatch',() => toggle('hatch'));
    const toolButtons = ['select','rect','diamond','ellipse','arrow','line','pen','text','erase'].map(id => {
      const b = action(id,() => choose(id));
      b.dataset.tool = id;
      tools.append(b);
      return b;
    });
    const swatches = t('ink').split(' ').map((name,i) => {
      const b = button('ink',name,() => {
        if (drag) return;
        ink = i;
        if (selected >= 0) patch({color:i});
        else redraw();
      });
      const dot = el('span','zd-swatch');
      b.replaceChildren(dot);
      b.dataset.color = String(i);
      colors.append(b);
      return b;
    });
    title.append(icon('title'), t('title'));
    history.append(undo,redo);
    header.append(title,load,history);
    stage.append(canvas,hint);
    options.append(colors,dash,fill,edit,remove,clear);
    footer.append(zoomBar(stage,canvas,t),error,bytes,cancel,save);
    d.append(header,tools,stage,options,footer);
    const canFill = type => ['rect','ellipse','diamond','pen'].includes(type);
    function redraw(list = shapes, message = '') {
      paint(canvas,list,selected);
      canvas.dataset.tool = tool;
      hint.hidden = list.length > 0;
      const item = list[selected], type = item ? item.type : tool;
      undo.disabled = !before.length;
      redo.disabled = !after.length;
      remove.disabled = !item;
      clear.disabled = !list.length;
      edit.hidden = type !== 'text' || !item;
      dash.disabled = ['text','erase','select'].includes(type);
      fill.disabled = !canFill(type);
      dash.setAttribute('aria-pressed',String(!dash.disabled && !!(item ? item.dashed : dashed)));
      fill.setAttribute('aria-pressed',String(!fill.disabled && !!(item ? item.hatch : hatch)));
      toolButtons.forEach(b => b.setAttribute('aria-pressed',String(tool === b.dataset.tool)));
      swatches.forEach((b,i) => b.setAttribute('aria-pressed',String(i === (item ? item.color : ink))));
      let size = 0, tooLarge = false;
      if (list.length) {
        try { size = encode(list).length; }
        catch { tooLarge = true; }
      }
      bytes.textContent = (tooLarge ? '—' : size) + ' / ' + limit + ' B';
      bytes.classList.toggle('zd-over', tooLarge || size > limit);
      error.textContent = message || (tooLarge ? t('full') : size > limit ? t('over') : '');
      save.disabled = saving || !size || size > limit || !!drag;
      return !tooLarge;
    }
    function commit(next, index = -1) {
      if (drag) return false;
      try { if (next.length) encode(next); }
      catch { redraw(shapes,t('full')); return false; }
      before.push(shapes);
      if (before.length > 50) before.shift();
      after.length = 0;
      shapes = next;
      selected = index;
      redraw();
      return true;
    }
    function restore(src,dst) {
      if (drag || !src.length) return;
      dst.push(shapes);
      shapes = src.pop();
      selected = -1;
      redraw();
    }
    function patch(changes) {
      if (selected < 0) return;
      const next = shapes.slice();
      next[selected] = { ...shapes[selected], ...changes };
      commit(next,selected);
    }
    function toggle(key) {
      if (drag) return;
      if (selected >= 0) patch({[key]:!shapes[selected][key]});
      else {
        if (key === 'dashed') dashed = !dashed;
        else hatch = !hatch;
        redraw();
      }
    }
    function choose(id) {
      if (drag) return;
      tool = id;
      selected = -1;
      redraw();
    }
    function erase(index) {
      if (index >= 0) commit(shapes.filter((_,i) => i !== index));
    }
    function editLabel(index) {
      if (shapes[index]?.type === 'text') {
        selected = index;
        enterText(t,shapes[index].text,text => patch({text}));
      }
    }
    async function submit() {
      if (saving || drag || !shapes.length) return;
      const value = encode(shapes);
      if (value.length > limit) return;
      saving = true;
      d.inert = true;
      save.disabled = true;
      try {
        if (await onSave(value) !== false) { d.close(); return; }
      } catch { /* Preserve the drawing on host errors. */ }
      saving = false;
      d.inert = false;
      redraw(shapes,t('failed'));
    }
    function position(e) {
      const rect = canvas.getBoundingClientRect();
      return [clamp(Math.round((e.clientX-rect.left)*W/rect.width),0,W),
        clamp(Math.round((e.clientY-rect.top)*H/rect.height),0,H)];
    }
    canvas.addEventListener('pointerdown',e => {
      if (drag || e.button !== 0 || !e.isPrimary) return;
      e.preventDefault();
      const p = position(e);
      selected = -1;
      if (tool === 'text') {
        enterText(t,'',text => {
          if (commit([...shapes,{type:'text',color:ink,points:[p],text}],shapes.length)) {
            tool = 'select';
            redraw();
          }
        });
        return;
      }
      if (tool === 'select' || tool === 'erase') {
        const index = hit(canvas,shapes,p,e.pointerType !== 'mouse');
        if (tool === 'erase') { erase(index); return; }
        selected = index;
      }
      canvas.setPointerCapture(e.pointerId);
      drag = { id:e.pointerId, p, samples:[p], left:stage.scrollLeft, top:stage.scrollTop,
        x:e.clientX, y:e.clientY };
      redraw();
    });
    function preview(e) {
      const p = position(e), start = drag.p;
      if (tool === 'select') {
        if (selected < 0) {
          stage.scrollLeft = drag.left + drag.x - e.clientX;
          stage.scrollTop = drag.top + drag.y - e.clientY;
          return;
        }
        const dx = p[0]-start[0], dy = p[1]-start[1];
        drag.next = null;
        if (dx || dy) {
          drag.next = shapes.slice();
          drag.next[selected] = move(shapes[selected],dx,dy);
        }
      } else {
        if (tool === 'pen') extend(drag.samples,p);
        const points = tool === 'pen' ? drag.samples : [start,e.shiftKey ? snap(tool,start,p) : p];
        const item = { type:tool, color:ink, points, dashed, hatch:hatch && canFill(tool) };
        drag.next = [...shapes,item];
      }
      redraw(drag.next || shapes);
    }
    canvas.addEventListener('pointermove',e => {
      if (drag?.id === e.pointerId) preview(e);
    });
    canvas.addEventListener('pointerup',e => {
      if (drag?.id !== e.pointerId) return;
      preview(e);
      const { next, p } = drag;
      drag = null;
      if (!next || (tool !== 'pen' && tool !== 'select' &&
        Math.hypot(position(e)[0]-p[0],position(e)[1]-p[1]) < 2)) redraw();
      else commit(next,selected);
    });
    function abort() { drag = null; redraw(); }
    for (const event of ['pointercancel','lostpointercapture']) {
      canvas.addEventListener(event,e => { if (drag?.id === e.pointerId) abort(); });
    }
    canvas.addEventListener('dblclick',() => { if (tool === 'select') editLabel(selected); });
    d.addEventListener('cancel',e => {
      if (saving || drag) e.preventDefault();
      if (drag) abort();
    });
    d.addEventListener('keydown',e => {
      if (drag || e.isComposing || saving) return;
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && (key === 'z' || key === 'y')) {
        e.preventDefault();
        if (key === 'y' || e.shiftKey) restore(after,before);
        else restore(before,after);
      } else if (key === 'delete' || key === 'backspace') {
        e.preventDefault();
        erase(selected);
      } else if (selected >= 0 && ['arrowleft','arrowright','arrowup','arrowdown'].includes(key)) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        patch(move(shapes[selected], (Number(key === 'arrowright')-Number(key === 'arrowleft'))*step,
          (Number(key === 'arrowdown')-Number(key === 'arrowup'))*step));
      }
    });
    tools.title = t('shift');
    redraw();
    d.showModal();
    toolButtons.find(b => b.dataset.tool === tool).focus({preventScroll:true});
    return d;
  }
  root.ZDraw = Object.freeze({ encode, decode, render, open, example });
})(typeof window === 'object' ? window : globalThis);
