// 4-1 평면도형의 이동 그림 부품 (MoveDraw): 모눈 판, 점의 이동, 도형 카드, 처음 → 나중, 3×3 칠하기, 타일과 무늬, 전자시계 수 카드
// 좌표는 MoveCore와 같다(모눈 칸, y는 아래로). 명세 docs/math_3-4_move_spec.md §11-7
(function (global) {
  'use strict';

  var C = global.MoveCore;
  var P = global.MovePractice;

  function put(ui, svg, tag, attrs) {
    var e = ui.svg(tag, attrs);
    svg.appendChild(e);
    return e;
  }
  function seg(ui, svg, a, b, cls) { return put(ui, svg, 'line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls }); }
  function dot(ui, svg, p, r, cls) { return put(ui, svg, 'circle', { cx: p[0], cy: p[1], r: r, class: cls }); }

  // a에서 b로 가는 화살표
  function arrow(ui, svg, a, b, cls) {
    var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    var u = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
    var neck = [b[0] - u[0] * 11, b[1] - u[1] * 11];
    seg(ui, svg, a, neck, 'sm-arrow-line ' + (cls || ''));
    put(ui, svg, 'polygon', {
      points: [b, [neck[0] - u[1] * 7, neck[1] + u[0] * 7], [neck[0] + u[1] * 7, neck[1] - u[0] * 7]].map(function (p) { return p.join(','); }).join(' '),
      class: 'sm-arrow-head ' + (cls || '')
    });
  }

  // ───────── 모눈 판 ─────────

  var CELL = 28;
  function at(x, y) { return [2 + x * CELL, 2 + y * CELL]; }
  function grid(ui, svg, cols, rows) {
    for (var i = 0; i <= cols; i += 1) seg(ui, svg, at(i, 0), at(i, rows), 'sm-grid');
    for (var j = 0; j <= rows; j += 1) seg(ui, svg, at(0, j), at(cols, j), 'sm-grid');
  }
  function shape(ui, svg, pts, x, y, cls) {
    put(ui, svg, 'polygon', { points: pts.map(function (p) { return at(x + p[0], y + p[1]).join(','); }).join(' '), class: 'sm-shape ' + (cls || '') });
  }

  // s: { cols, rows, home: { pts, x, y }, dx, dy, link: 같은 변 하나씩을 진하게 하고 화살표로 잇기, goal: [dx, dy] 갈 자리를 점선으로 }
  function scene(ui, s) {
    var b = ui.board('0 0 ' + (s.cols * CELL + 4) + ' ' + (s.rows * CELL + 4), 'sm-scene');
    var f = s.home;
    grid(ui, b.svg, s.cols, s.rows);
    shape(ui, b.svg, f.pts, f.x, f.y, 'is-first');
    if (s.dx || s.dy) shape(ui, b.svg, f.pts, f.x + s.dx, f.y + s.dy, 'is-after');
    if (s.goal) shape(ui, b.svg, f.pts, f.x + s.goal[0], f.y + s.goal[1], 'is-goal');
    if (s.link) link(ui, b.svg, s);
    return b.wrap;
  }
  // 미는 방향과 가장 반듯하게 마주 보는 변을 고른다
  function link(ui, svg, s) {
    var f = s.home;
    var k = s.dx ? 1 : 0;
    var best = null;
    f.pts.forEach(function (p, i) {
      var q = f.pts[(i + 1) % f.pts.length];
      var score = Math.abs(p[k] - q[k]) - 2 * Math.abs(p[1 - k] - q[1 - k]);
      if (!best || score > best.score) best = { p: p, q: q, score: score };
    });
    function spot(p, moved) { return at(f.x + p[0] + (moved ? s.dx : 0), f.y + p[1] + (moved ? s.dy : 0)); }
    var mid = [(best.p[0] + best.q[0]) / 2, (best.p[1] + best.q[1]) / 2];
    seg(ui, svg, spot(best.p), spot(best.q), 'sm-edge');
    seg(ui, svg, spot(best.p, true), spot(best.q, true), 'sm-edge');
    arrow(ui, svg, spot(mid), spot(mid, true));
  }

  // ───────── 점의 이동 ─────────

  var GAP = 40;
  function place(x, y) { return [24 + x * GAP, 24 + y * GAP]; }
  function pointBoard(ui) {
    var b = ui.board('0 0 ' + (48 + P.GX * GAP) + ' ' + (48 + P.GY * GAP), 'sm-points');
    for (var x = 0; x <= P.GX; x += 1) seg(ui, b.svg, place(x, 0), place(x, P.GY), 'sm-grid');
    for (var y = 0; y <= P.GY; y += 1) seg(ui, b.svg, place(0, y), place(P.GX, y), 'sm-grid');
    return b;
  }
  function route(ui, svg, from, dx, dy) { // 가로로 간 길, 세로로 간 길
    var turn = place(from[0] + dx, from[1]);
    arrow(ui, svg, place(from[0], from[1]), turn);
    arrow(ui, svg, turn, place(from[0] + dx, from[1] + dy), 'is-second');
  }
  function named(ui, svg, p, text, cls) {
    dot(ui, svg, p, 7, 'sm-dot ' + (cls || ''));
    ui.text(svg, p[0] + (p[0] > 260 ? -15 : 15), p[1] + (p[1] < 40 ? 21 : -8), text, 'sm-label ' + (cls || ''));
  }

  // s: { from, dx, dy, path: 간 길 }
  function points(ui, s) {
    var b = pointBoard(ui);
    if (s.path) route(ui, b.svg, s.from, s.dx, s.dy);
    named(ui, b.svg, place(s.from[0], s.from[1]), 'ㄱ', 'is-start');
    named(ui, b.svg, place(s.from[0] + s.dx, s.from[1] + s.dy), 'ㄴ');
    return b.wrap;
  }

  // 네 자리 가운데 옮긴 자리 누르기. 맞히면 간 길이 그려진다
  function pointTap(ui, p, state, pick) {
    var b = pointBoard(ui);
    if (state.fixed) route(ui, b.svg, p.from, p.dx, p.dy);
    dot(ui, b.svg, place(p.from[0], p.from[1]), 8, 'sm-dot is-start');
    var near = Infinity;
    p.dots.forEach(function (d, i) {
      p.dots.forEach(function (e, k) { if (k < i) near = Math.min(near, Math.hypot(d.at[0] - e.at[0], d.at[1] - e.at[1])); });
    });
    p.dots.forEach(function (d) {
      var q = place(d.at[0], d.at[1]);
      if (state.fixed && d.key !== p.answerText) return;
      if (state.glow === d.key) dot(ui, b.svg, q, 18, 'sm-ring');
      dot(ui, b.svg, q, 11, 'sm-pin' + (state.fixed ? ' is-on' : '') + (state.off[d.key] ? ' is-off' : ''));
      if (!state.fixed && !state.off[d.key]) {
        dot(ui, b.svg, q, Math.min(26, near * GAP / 2), 'sm-hit').addEventListener('click', function () { pick(d.key); });
      }
    });
    return b.wrap;
  }

  // ───────── 도형 카드, 처음 → 나중 ─────────

  var SIDE = 134; // 카드 한 변
  // 도형을 한가운데에 놓고 옅은 모눈을 도형에 맞춘다. edge: 색칠할 쪽(0 위, 1 오른쪽, 2 아래, 3 왼쪽)
  function card(ui, pts, cls, edge) {
    var b = ui.board('0 0 ' + SIDE + ' ' + SIDE, 'sm-card');
    var box = C.bounds(pts);
    var x = (SIDE - box.w * CELL) / 2;
    var y = (SIDE - box.h * CELL) / 2;
    for (var i = x % CELL; i < SIDE; i += CELL) seg(ui, b.svg, [i, 0], [i, SIDE], 'sm-grid');
    for (var j = y % CELL; j < SIDE; j += CELL) seg(ui, b.svg, [0, j], [SIDE, j], 'sm-grid');
    put(ui, b.svg, 'polygon', { points: pts.map(function (p) { return (x + p[0] * CELL) + ',' + (y + p[1] * CELL); }).join(' '), class: 'sm-shape ' + (cls || '') });
    if (edge !== undefined) {
      var e = SIDE - 4;
      var bar = [[[4, 4], [e, 4]], [[e, 4], [e, e]], [[4, e], [e, e]], [[4, 4], [4, e]]][edge];
      seg(ui, b.svg, bar[0], bar[1], 'sm-bar');
    }
    return b.wrap;
  }
  function captioned(ui, text, node) {
    var box = ui.el('div', 'sm-cap');
    box.appendChild(ui.el('p', 'sm-cap-text', text));
    box.appendChild(node);
    return box;
  }

  // 두 그림을 뒤집는 쪽에 맞춰 놓고 사이에 거울 줄을 세운다. 거울이 없으면 화살표
  function two(ui, first, after, mirror, sign) {
    var tall = mirror === '위쪽' || mirror === '아래쪽';
    var box = ui.el('div', 'sm-two' + (tall ? ' is-tall' : ''));
    var mid = mirror ? ui.el('div', 'sm-mirror') : ui.el('div', 'sm-go', sign || '➜');
    var list = mirror === '왼쪽' || mirror === '위쪽' ? [after, mid, first] : [first, mid, after];
    list.forEach(function (x) { box.appendChild(x); });
    return box;
  }

  // s: { before, after, mirror: 거울을 세울 쪽, top: 시계 방향 90°씩 돌린 횟수(위쪽이 간 자리를 색칠) }
  function pair(ui, s) {
    var marked = s.top !== undefined;
    return two(ui,
      captioned(ui, '처음', card(ui, s.before, 'is-first', marked ? 0 : undefined)),
      captioned(ui, '나중', card(ui, s.after, 'is-after', marked ? s.top : undefined)), s.mirror);
  }

  // ───────── 3×3 칠하기 ─────────

  // o: { cells: 처음 칸, on: 칠한 칸, goal: 정답 칸(점선), mirror 또는 sign, fixed, onTap(칸) }
  function paint(ui, o) {
    function board(on, tap) {
      var box = ui.el('div', 'sm-cells');
      for (var i = 0; i < 9; i += 1) box.appendChild(cell(i, on.indexOf(i) >= 0, tap));
      return box;
    }
    function cell(i, filled, tap) {
      var c = ui.el(tap ? 'button' : 'div', 'sm-cell' + (filled ? (tap ? ' is-on' : ' is-first') : '') + (tap && o.goal && o.goal.indexOf(i) >= 0 ? ' is-goal' : ''));
      if (!tap) return c;
      c.type = 'button';
      c.disabled = !!o.fixed;
      c.setAttribute('aria-label', (Math.floor(i / 3) + 1) + '째 줄 ' + (i % 3 + 1) + '째 칸');
      c.setAttribute('aria-pressed', String(filled));
      c.addEventListener('click', function () { o.onTap(i); });
      return c;
    }
    return two(ui, captioned(ui, '처음', board(o.cells)), captioned(ui, '내 그림', board(o.on, true)), o.mirror, o.sign);
  }

  // ───────── 타일 ─────────

  // t: { q: 시계 방향 90°씩 돌린 횟수, flip: 먼저 좌우로 뒤집음 }
  function tile(ui, t) {
    var svg = ui.svg('svg', { viewBox: '0 0 50 50', class: 'sm-tile-svg' });
    var g = put(ui, svg, 'g', { transform: 'rotate(' + t.q * 90 + ' 25 25)' + (t.flip ? ' translate(50 0) scale(-1 1)' : '') });
    put(ui, g, 'polygon', { points: '4,4 46,4 4,27', class: 'sm-tile-tri' });
    put(ui, g, 'circle', { cx: 13, cy: 38, r: 6, class: 'sm-tile-dot' });
    return svg;
  }
  // 타일 줄. blank: ?로 비울 자리, fill: 빈 자리에 넣어 보일 타일
  function row(ui, tiles, o) {
    var box = ui.el('div', 'sm-row' + (o && o.big ? ' is-big' : ''));
    tiles.forEach(function (t, i) {
      var hole = o && o.blank === i;
      var c = ui.el('div', 'sm-tile' + (hole ? ' is-hole' : ''), hole && !o.fill ? '?' : '');
      if (!hole || o.fill) c.appendChild(tile(ui, t));
      box.appendChild(c);
    });
    return box;
  }
  // 3×3 무늬. look(칸) → 덧붙일 모양 이름, onTap(칸): 누를 수 있는 칸이면 눌렀을 때, can(칸) → 누를 수 있는지
  function pattern(ui, turns, o) {
    var box = ui.el('div', 'sm-pattern');
    turns.forEach(function (q, i) {
      var can = o.can(i);
      var c = ui.el(can ? 'button' : 'div', 'sm-tile' + o.look(i));
      if (can) {
        c.type = 'button';
        c.setAttribute('aria-label', (i + 1) + '번째 타일');
        c.addEventListener('click', function () { o.onTap(i); });
      }
      c.appendChild(tile(ui, { q: q }));
      box.appendChild(c);
    });
    return box;
  }

  // ───────── 전자시계 수 카드 ─────────

  // 가로 세 줄(위·가운데·아래), 세로 넷(왼쪽 위·오른쪽 위·왼쪽 아래·오른쪽 아래). 1은 한가운데에 곧게 세운다
  var BARS = {
    top: [[8, 5], [26, 5]], mid: [[8, 30], [26, 30]], low: [[8, 55], [26, 55]],
    tl: [[5, 8], [5, 27]], tr: [[29, 8], [29, 27]], bl: [[5, 33], [5, 52]], br: [[29, 33], [29, 52]]
  };
  var DIGIT = {
    0: 'top low tl tr bl br', 2: 'top mid low tr bl', 5: 'top mid low tl br', 6: 'top mid low tl bl br',
    8: 'top mid low tl tr bl br', 9: 'top mid low tl tr br'
  };
  // marks: 색칠할 자리 번호, empty: 숫자 대신 빈칸
  function cardOf(ui, text, marked, empty) {
    var b = ui.board('0 0 140 84', 'sm-digits');
    text.split('').forEach(function (d, i) {
      var g = put(ui, b.svg, 'g', { transform: 'translate(' + (10 + i * 43) + ' 12)', class: 'sm-digit' + (i === marked ? ' is-marked' : '') });
      if (empty) put(ui, g, 'rect', { x: 1, y: 1, width: 32, height: 58, rx: 6, class: 'sm-slot' });
      else if (d === '1') seg(ui, g, [17, 6], [17, 54], 'sm-led');
      else DIGIT[d].split(' ').forEach(function (k) { seg(ui, g, BARS[k][0], BARS[k][1], 'sm-led'); });
    });
    return b.wrap;
  }
  // s: { text, op: 뒤집는 쪽 또는 'turn'. 있으면 맨 앞 숫자가 갈 자리를 같은 색으로 보여 준다 }
  function digits(ui, s) {
    if (!s.op) return cardOf(ui, s.text);
    var flat = s.op === '위쪽' || s.op === '아래쪽';
    return two(ui, captioned(ui, '처음', cardOf(ui, s.text, 0)), captioned(ui, '나중', cardOf(ui, s.text, flat ? 0 : 2, true)), s.op === 'turn' ? '' : s.op);
  }

  global.MoveDraw = {
    scene: scene, points: points, pointTap: pointTap, card: card, captioned: captioned, two: two, pair: pair, paint: paint,
    tile: tile, row: row, pattern: pattern, digits: digits
  };
})(typeof window !== 'undefined' ? window : globalThis);
