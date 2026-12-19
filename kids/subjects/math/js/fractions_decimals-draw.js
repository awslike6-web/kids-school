// 3-1 분수와 소수 그림 부품 (FracDec3Draw): 나눈 그림, 막대 늘어놓기, 수직선과 자, 0.1 조각, 소수점 맞춰 놓기
// 명세 docs/math_3-4_move_spec.md §8-6
(function (global) {
  'use strict';

  var C = global.FracDec3Core;

  function equal(d) { var out = []; for (var i = 0; i < d; i += 1) out.push(1); return out; }

  // 피자 한 조각: 위에서부터 시계 방향, 크기 from~to (전체 1)
  function slicePath(from, to) {
    function at(p) { return (110 + 100 * Math.sin(p * 2 * Math.PI)).toFixed(2) + ' ' + (110 - 100 * Math.cos(p * 2 * Math.PI)).toFixed(2); }
    return 'M 110 110 L ' + at(from) + ' A 100 100 0 ' + (to - from > 0.5 ? 1 : 0) + ' 1 ' + at(to) + ' Z';
  }

  // 나눈 그림. o: { form:'pie'|'bar', d 또는 sizes(조각 크기들), on:[색칠한 조각], onTap(조각 번호), glow:[반짝일 조각], height(막대) }
  function shape(ui, o) {
    var sizes = o.sizes || equal(o.d);
    var sum = sizes.reduce(function (a, b) { return a + b; }, 0);
    var pie = o.form === 'pie';
    var high = o.height || 64;
    var b = ui.board(pie ? '0 0 220 220' : '0 0 324 ' + (high + 8), pie ? 'fd-pie' : 'fd-bar-board');
    var at = 0;
    var glowing = []; // 옆 조각의 선에 덮이지 않게 맨 위에 그린다
    sizes.forEach(function (size, i) {
      var to = at + size / sum;
      var cls = 'fd-piece' + (o.on.indexOf(i) >= 0 ? ' is-on' : '') + (o.onTap ? ' is-tap' : '') + (o.glow && o.glow.indexOf(i) >= 0 ? ' is-glow' : '');
      var piece = pie
        ? ui.svg('path', { d: slicePath(at, to), class: cls })
        : ui.svg('rect', { x: (4 + at * 316).toFixed(2), y: 4, width: ((to - at) * 316).toFixed(2), height: high, class: cls });
      if (o.onTap) {
        piece.setAttribute('role', 'button');
        piece.setAttribute('tabindex', '0');
        piece.setAttribute('aria-label', (i + 1) + '번째 조각');
        piece.addEventListener('click', function () { o.onTap(i); });
        piece.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); o.onTap(i); } });
      }
      if (o.glow && o.glow.indexOf(i) >= 0) glowing.push(piece);
      else b.svg.appendChild(piece);
      at = to;
    });
    glowing.forEach(function (piece) { b.svg.appendChild(piece); });
    return b.wrap;
  }

  // 길이가 같은 막대를 한 줄씩. list = [{ n, d }], plain: 분수 글자 없이
  function bars(ui, list, plain) {
    var box = ui.el('div', plain ? 'fd-bars is-plain' : 'fd-bars');
    list.forEach(function (f) {
      var row = ui.el('div', 'fd-bars-row');
      if (!plain) row.appendChild(ui.fracNode(f.n + '/' + f.d));
      var on = [];
      for (var i = 0; i < f.n; i += 1) on.push(i);
      row.appendChild(shape(ui, { form: 'bar', d: f.d, on: on, height: 34 }));
      box.appendChild(row);
    });
    return box;
  }

  // 수직선(0.1 한 칸)과 자(1 mm 한 칸). 숫자는 자연수 자리에만 쓴다
  // o: { from, to(자연수), start, len(막대, 0.1 단위), label(막대 위 글), at(가리킬 곳), goal(점선), unit, onTap(0.1 단위) }
  function line(ui, o) {
    var cells = (o.to - o.from) * 10;
    var b = ui.board('0 0 340 92', 'fd-line');
    function x(t) { return 22 + (t - o.from * 10) * 296 / cells; }
    if (o.len) {
      b.svg.appendChild(ui.svg('rect', { x: x(o.start).toFixed(2), y: 16, width: (x(o.start + o.len) - x(o.start)).toFixed(2), height: 28, rx: 4, class: 'fd-bar' }));
    }
    b.svg.appendChild(ui.svg('line', { x1: x(o.from * 10), y1: 50, x2: x(o.to * 10), y2: 50, class: 'fd-axis' }));
    for (var i = 0; i <= cells; i += 1) {
      var big = i % 10 === 0;
      var px = x(o.from * 10 + i).toFixed(2);
      b.svg.appendChild(ui.svg('line', { x1: px, y1: 50, x2: px, y2: big ? 66 : 59, class: big ? 'fd-tick is-big' : 'fd-tick' }));
      if (big) ui.text(b.svg, px, 80, (o.from + i / 10) + (o.unit ? ' ' + o.unit : ''), 'fd-tick-label', i === 0 && o.unit ? 'start' : i === cells && o.unit ? 'end' : 'middle');
    }
    if (o.at !== undefined) {
      var p = x(o.at);
      b.svg.appendChild(ui.svg('path', { d: 'M ' + (p - 8) + ' 26 L ' + (p + 8) + ' 26 L ' + p + ' 46 Z', class: 'fd-point' }));
    }
    if (o.goal !== undefined) b.svg.appendChild(ui.svg('line', { x1: x(o.goal), y1: 6, x2: x(o.goal), y2: 64, class: 'fd-goal' }));
    if (o.onTap) {
      b.svg.addEventListener('click', function (e) {
        var r = b.svg.getBoundingClientRect();
        var t = Math.round(((e.clientX - r.left) / r.width * 340 - 22) * cells / 296);
        o.onTap(o.from * 10 + Math.max(0, Math.min(cells, t)));
      });
    }
    return b.wrap;
  }

  // 0.1 조각을 열 개씩 한 줄로
  function tiles(ui, count) {
    var box = ui.el('div', 'fd-tiles');
    for (var i = 0; i < count; i += 1) box.appendChild(ui.el('span', 'fd-tile'));
    return box;
  }

  // 소수점을 맞춰 한 줄씩 (0.1 단위 수들)
  function stack(ui, list) {
    var box = ui.el('div', 'fd-stack');
    list.forEach(function (t) {
      var row = ui.el('div', 'fd-stack-row');
      C.decimalText(t).split('.').forEach(function (part, i) {
        if (i) row.appendChild(ui.el('span', '', '.'));
        row.appendChild(ui.el('span', '', part));
      });
      box.appendChild(row);
    });
    return box;
  }

  // □가 든 분수: 공용 세로 분수는 숫자만 받으므로 같은 모양으로 만든다
  function boxFrac(ui, f) {
    var wrap = ui.el('span', 'mx-frac');
    var inner = ui.el('span', 'mx-frac-stack');
    inner.appendChild(ui.el('span', 'mx-frac-num', f.n));
    inner.appendChild(ui.el('span', 'mx-frac-den', f.d));
    wrap.appendChild(inner);
    return wrap;
  }
  function cmp(ui, o) {
    var box = ui.el('div', 'fd-cmp');
    box.appendChild(boxFrac(ui, o.left));
    box.appendChild(ui.el('span', '', o.op));
    box.appendChild(boxFrac(ui, o.right));
    return box;
  }

  global.FracDec3Draw = { shape: shape, bars: bars, line: line, tiles: tiles, stack: stack, cmp: cmp };
})(typeof window !== 'undefined' ? window : globalThis);
