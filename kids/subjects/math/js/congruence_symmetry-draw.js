// 5-2 수학 3단원 합동과 대칭: 그림 부품 (SymDraw). 문제 자료(show·pic)를 받아 그림 하나를 돌려주는 figure()가 입구다
// 움직임(접기·돌리기·포개기)은 animate 하나만 쓴다. 명세 docs/math_5-2_move_spec.md §13
(function (global) {
  'use strict';

  var H = global.SymShapes;
  var G = global.CongruenceGeo;
  var inside = H.inside;
  var offCorner = H.offCorner;
  var W = 320;
  var MARKS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧'];
  var PAIR = ['cs-pair-a', 'cs-pair-b', 'cs-pair-c', 'cs-pair-d'];
  var SAME = ['●', '▲', '■', '★']; // 같은 거리를 보여 주는 기호

  // ───────── 움직임 ─────────

  function still() {
    return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  // t: 0→1 동안 step(t), 끝나면 done(). 그림이 화면에서 사라지면 그 자리에서 멈추고 done도 부르지 않는다
  function animate(node, ms, step, done) {
    if (still()) { step(1); if (done) done(); return; }
    var start = null;
    function frame(now) {
      if (!node.isConnected) return;
      if (start === null) start = now;
      var t = Math.min(1, (now - start) / ms);
      step(t * (2 - t));
      if (t < 1) global.requestAnimationFrame(frame);
      else if (done) done();
    }
    global.requestAnimationFrame(frame);
  }

  // ───────── 그리기 도우미 ─────────

  // 도형 좌표 → 그림 좌표. 세로 크기는 부르는 쪽이 정한다
  function viewFit(all, x, y, w, h) {
    var xs = all.map(function (p) { return p[0]; });
    var ys = all.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs);
    var y0 = Math.min.apply(null, ys);
    var sx = Math.max.apply(null, xs) - x0;
    var sy = Math.max.apply(null, ys) - y0;
    return { k: Math.min(w / (sx || 1), h / (sy || 1)), x: x, y: y, w: w, h: h, x0: x0, y0: y0, sx: sx, sy: sy };
  }
  function viewAt(f, k) { // 정한 배율로 가운데에 놓는다
    var ox = f.x + (f.w - f.sx * k) / 2 - f.x0 * k;
    var oy = f.y + (f.h - f.sy * k) / 2 - f.y0 * k;
    return function (p) { return [ox + p[0] * k, oy + p[1] * k]; };
  }
  function points(list) { return list.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  function line(ui, svg, a, b, cls) {
    var l = ui.svg('line', { x1: a[0].toFixed(1), y1: a[1].toFixed(1), x2: b[0].toFixed(1), y2: b[1].toFixed(1), class: cls });
    svg.appendChild(l);
    return l;
  }
  function dot(ui, svg, p, r, cls) {
    var c = ui.svg('circle', { cx: p[0].toFixed(1), cy: p[1].toFixed(1), r: r, class: cls });
    svg.appendChild(c);
    return c;
  }
  function label(ui, svg, p, text, cls) { return ui.text(svg, p[0], p[1], text, 'mx-label ' + (cls || 'cs-name')); }
  function mid(a, b) { return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
  function toward(a, b, gap) { var d = H.dist(a, b) || 1; return [a[0] + ((b[0] - a[0]) / d) * gap, a[1] + ((b[1] - a[1]) / d) * gap]; }
  // 변의 t 자리(0~1)에서 바깥쪽으로 글자 놓을 곳. 글자는 가로로 기니 옆으로 비킬 때 더 멀리 둔다
  function offSide(px, i, wide, t, more) {
    var a = px[i];
    var b = px[(i + 1) % px.length];
    var d = H.dist(a, b) || 1;
    var m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    var v = [-(b[1] - a[1]) / d, (b[0] - a[0]) / d];
    var s = inside(px, [m[0] + v[0] * 2, m[1] + v[1] * 2]) ? -1 : 1;
    var gap = 11 + Math.abs(v[0]) * wide + (more || 0);
    return [m[0] + v[0] * gap * s, m[1] + v[1] * gap * s];
  }
  // 꼭짓점 이름 놓을 곳. 대칭축 위의 점은 축에 가리지 않게 옆으로 비킨다 (side: 축이 세로면 [1, 0], 가로면 [0, 1])
  function nameSpot(px, i, gap, side) {
    var p = offCorner(px, i, side ? gap - 3 : gap, -1);
    return side ? [p[0] + side[0] * 13, p[1] + side[1] * 13] : p;
  }
  // 각의 값 놓을 곳들: 뾰족할수록 안쪽 깊이, 겹치면 더 안쪽
  function angleSpots(px, i) {
    var r = H.angleDepth(px, i);
    return [r, r - 5, r + 6, r + 12, r + 18].map(function (gap) { return offCorner(px, i, gap, 1); });
  }
  // 글자끼리 겹치지 않게: 후보 자리 가운데 이미 놓인 글자와 가장 덜 겹치는 첫 자리에 적는다. 판(size) 밖도 겹침으로 친다
  function placer(ui, svg, size) {
    var done = [];
    function sizeOf(text, cls) {
      var w = 0;
      for (var i = 0; i < text.length; i += 1) w += /[0-9c]/.test(text[i]) ? 8.4 : text[i] === 'm' ? 12.5 : text[i] === '?' ? 10 : /[ °]/.test(text[i]) ? 5 : 14;
      return [w + 2, cls === 'cs-question' ? 17 : 14];
    }
    return function (spots, text, cls) {
      var z = sizeOf(text, cls);
      var best = null;
      spots.forEach(function (p) {
        var hit = done.reduce(function (sum, b) {
          var x = (z[0] + b[2]) / 2 - Math.abs(p[0] - b[0]);
          var y = (z[1] + b[3]) / 2 - Math.abs(p[1] - b[1]);
          return sum + (x > 0 && y > 0 ? x * y : 0);
        }, 0);
        [0, 1].forEach(function (k) { hit += 20 * Math.max(0, z[k] / 2 + 2 - p[k], p[k] + z[k] / 2 + 2 - size[k]); });
        if (!best || hit < best.hit) best = { p: p, hit: hit };
      });
      done.push([best.p[0], best.p[1], z[0], z[1]]);
      label(ui, svg, best.p, text, cls);
    };
  }
  function arc(ui, svg, px, i, cls) { // 안쪽 각 표시
    var n = px.length;
    var c = px[i];
    var t1 = Math.atan2(px[(i - 1 + n) % n][1] - c[1], px[(i - 1 + n) % n][0] - c[0]);
    var t2 = Math.atan2(px[(i + 1) % n][1] - c[1], px[(i + 1) % n][0] - c[0]);
    var deg = G.angleAt(px, i) * Math.PI / 180;
    function gap(a) { return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }
    var dir = gap(t1 + deg - t2) < gap(t1 - deg - t2) ? 1 : -1;
    var out = [];
    for (var k = 0; k <= 10; k += 1) out.push([c[0] + Math.cos(t1 + dir * deg * k / 10) * 15, c[1] + Math.sin(t1 + dir * deg * k / 10) * 15]);
    svg.appendChild(ui.svg('polyline', { points: points(out), class: 'cs-arc ' + (cls || '') }));
  }
  function grid(ui, svg, n, at) {
    for (var i = 0; i <= n; i += 1) {
      line(ui, svg, at([i, 0]), at([i, n]), 'cs-grid-line');
      line(ui, svg, at([0, i]), at([n, i]), 'cs-grid-line');
    }
  }
  function shape(ui, svg, fig, at, cls) { // 닫힌 도형이나 글자
    if (fig.strokes) {
      var g = ui.svg('g', { class: 'cs-letter ' + cls });
      fig.strokes.forEach(function (s) { line(ui, g, at(s[0]), at(s[1]), 'cs-stroke'); });
      svg.appendChild(g);
      return g;
    }
    var p = ui.svg('polygon', { points: points(fig.pts.map(at)), class: 'cs-shape ' + cls });
    svg.appendChild(p);
    return p;
  }
  function pointOf(svg, ev) { // 화면에서 누른 자리 → 그림 좌표
    var m = svg.getScreenCTM ? svg.getScreenCTM() : null;
    if (!m || !svg.createSVGPoint) return null;
    var p = svg.createSVGPoint();
    p.x = ev.clientX;
    p.y = ev.clientY;
    p = p.matrixTransform(m.inverse());
    return [p.x, p.y];
  }

  // 값과 이름을 적은 다각형: labels · sides · angles · askSide · askAngle · askPt
  // put: 글자 놓는 부품(placer), under(있으면): 도형과 글자 사이에 그릴 것, side(i): 축 위의 점이면 이름을 비킬 쪽
  function polygon(ui, svg, put, o, px, cls, pairs, under, side) {
    svg.appendChild(ui.svg('polygon', { points: points(px), class: 'cs-shape ' + cls }));
    if (under) under();
    var n = px.length;
    function sideSpots(i, wide) { // 대칭축이 지나는 변은 가운데를 피한다
      var t = side && side(i, (i + 1) % n) ? [0.24, 0.76, 0.15, 0.85] : [0.5, 0.36, 0.64, 0.25, 0.75];
      return t.map(function (x) { return offSide(px, i, wide, x); }).concat([7, 14, 20].map(function (more) { return offSide(px, i, wide, t[0], more); }), t.map(function (x) { return offSide(px, i, wide, x, 14); }));
    }
    Object.keys(pairs || {}).forEach(function (i) { line(ui, svg, px[i], px[(+i + 1) % n], 'cs-pair ' + pairs[i]); });
    if (o.askSide !== undefined && !pairs) line(ui, svg, px[o.askSide], px[(o.askSide + 1) % n], 'cs-ask-line');
    if (o.askPt !== undefined) dot(ui, svg, px[o.askPt], 8, 'cs-ask-dot');
    Object.keys(o.angles || {}).forEach(function (i) { arc(ui, svg, px, +i); });
    if (o.askAngle !== undefined) arc(ui, svg, px, o.askAngle, 'cs-arc-ask');
    (o.labels || []).forEach(function (t, i) {
      var s = side && side(i);
      var far = o.dotted || o.askPt === i ? 20 : 12; // 꼭짓점에 동그라미가 있으면 이름이 가리지 않게 더 떼어 놓는다
      put(s ? [nameSpot(px, i, far, s), nameSpot(px, i, far, [-s[0], -s[1]])] : [nameSpot(px, i, far), nameSpot(px, i, far + 3)], t, 'cs-name');
    });
    if (o.askSide !== undefined && o.ask !== false) put(sideSpots(o.askSide, 4), '?', 'cs-question');
    if (o.askAngle !== undefined && o.ask !== false) put(angleSpots(px, o.askAngle), '?', 'cs-question');
    Object.keys(o.sides || {}).forEach(function (i) { put(sideSpots(+i, 15), o.sides[i], 'cs-size'); });
    Object.keys(o.angles || {}).forEach(function (i) { put(angleSpots(px, +i), o.angles[i], 'cs-size'); });
  }

  // ───────── 두 도형 (2관) ─────────

  function twoView(show) { // 두 도형을 같은 배율로 나란히
    var a = viewFit(show.a.pts, 42, 26, 104, 148);
    var b = viewFit(show.b.pts, 218, 26, 104, 148);
    var k = Math.min(a.k, b.k);
    return { a: show.a.pts.map(viewAt(a, k)), b: show.b.pts.map(viewAt(b, k)), k: k };
  }
  function drawTwo(ui, show, o) {
    var bd = ui.board('0 0 364 200', 'cs-board');
    var put = placer(ui, bd.svg, [364, 200]); // 두 도형의 글자가 서로 겹치지 않게 함께 쓴다
    var v = twoView(show);
    var pa = null;
    var pb = null;
    if (show.sidePairs) {
      pa = {};
      pb = {};
      show.sidePairs.forEach(function (s, i) { pa[s[0]] = PAIR[i]; pb[s[1]] = PAIR[i]; });
    }
    polygon(ui, bd.svg, put, show.a, v.a, '', pa);
    polygon(ui, bd.svg, put, show.tap && show.tap !== 'edge' ? Object.assign({ dotted: true }, show.b) : show.b, v.b, 'cs-shape-b', pb);
    bd.wrap.svg = bd.svg;
    if (!show.tap || !o) return bd.wrap;
    var lab = show.b.labels;
    var n = lab.length;
    v.b.forEach(function (p, i) {
      var q = v.b[(i + 1) % n];
      var key = show.tap === 'edge' ? H.sideName(lab, i) : '점 ' + lab[i];
      var hot = o.glow === key ? ' cs-glow' : o.fixed && o.right === key ? ' cs-right' : '';
      var off = o.off && o.off[key];
      var hit;
      if (show.tap === 'edge') {
        if (hot || off) line(ui, bd.svg, p, q, 'cs-edge-mark' + hot + (off ? ' is-off' : ''));
        hit = o.onPick && line(ui, bd.svg, toward(p, q, 10), toward(q, p, 10), 'cs-hit-line');
      } else {
        dot(ui, bd.svg, p, 8, 'cs-pick-dot' + hot + (off ? ' is-off' : ''));
        hit = o.onPick && dot(ui, bd.svg, p, 25, 'cs-hit');
      }
      if (hit) hit.addEventListener('click', function () { o.onPick(key); });
    });
    return bd.wrap;
  }

  // ───────── 가 · 나 · 다 ─────────

  function cell(ui, name, fig, n, cls) {
    var box = ui.el('div', 'cs-trio-cell');
    box.appendChild(ui.el('div', 'cs-trio-name', name));
    var bd = ui.board('0 0 150 150', 'cs-board');
    function at(p) { return [9 + p[0] * 22, 9 + p[1] * 22]; }
    if (n) grid(ui, bd.svg, n, at);
    shape(ui, bd.svg, fig, at, cls);
    if (fig.cut) line(ui, bd.svg, at(fig.cut[0]), at(fig.cut[1]), 'cs-cut');
    box.appendChild(bd.wrap);
    return box;
  }
  function drawTrio(ui, show) {
    var row = ui.el('div', 'cs-trio' + (show.base ? ' cs-trio-four' : ''));
    if (show.base) row.appendChild(cell(ui, '기준', show.base, show.grid, ''));
    ['가', '나', '다'].forEach(function (name, i) { row.appendChild(cell(ui, name, show.figs[i], show.grid, 'cs-shape-b')); });
    return row;
  }

  // ───────── 도형 하나 (3·5관) ─────────

  function bigAt(p) { return [W / 2 + (p[0] - 3) * 34, W / 2 + (p[1] - 3) * 34]; } // 6칸 도형을 320 판 가운데에
  function plain(ui, show, small) {
    var bd = ui.board(small ? '40 40 240 240' : '0 0 ' + W + ' ' + W, 'cs-board');
    shape(ui, bd.svg, show.fig, bigAt, '');
    bd.wrap.svg = bd.svg;
    return bd;
  }
  // 겹쳐 보이는 사본을 move(점, t)로 움직인다
  function ghostMove(ui, svg, fig, move, ms, done) {
    var g = shape(ui, svg, fig, bigAt, 'cs-ghost');
    function put(t) {
      if (fig.strokes) {
        fig.strokes.forEach(function (s, i) {
          var a = bigAt(move(s[0], t));
          var b = bigAt(move(s[1], t));
          [['x1', a[0]], ['y1', a[1]], ['x2', b[0]], ['y2', b[1]]].forEach(function (x) { g.children[i].setAttribute(x[0], x[1]); });
        });
      } else g.setAttribute('points', points(fig.pts.map(function (p) { return bigAt(move(p, t)); })));
    }
    animate(svg, ms, put, done);
    return g;
  }
  function foldGhost(ui, svg, fig, l, done) { // 선을 따라 접기: 점마다 건너편 같은 거리로
    return ghostMove(ui, svg, fig, function (p, t) {
      var q = H.flip(p, l.p, l.deg);
      return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    }, 800, done);
  }
  function spinGhost(ui, svg, fig, c, deg, done, from) { // from(없으면 0)도에서 deg도까지
    var a = from || 0;
    return ghostMove(ui, svg, fig, function (p, t) { return H.turn(p, a + (deg - a) * t, c); }, 1000, done);
  }
  // 도형을 둘러싼 네모의 대각선 기울기(도)
  function tiltOf(fig) {
    var f = viewFit(fig.pts, 0, 0, 1, 1);
    return Math.round(Math.atan2(f.sy, f.sx) * 180 / Math.PI);
  }
  function longLine(ui, svg, l, cls) {
    var r = l.deg * Math.PI / 180;
    var v = [Math.cos(r) * 4, Math.sin(r) * 4];
    return line(ui, svg, bigAt([l.p[0] - v[0], l.p[1] - v[1]]), bigAt([l.p[0] + v[0], l.p[1] + v[1]]), cls);
  }
  function numbered(ui, svg, spots, o) { // 번호를 눌러 답하는 자리
    spots.forEach(function (p, i) {
      var key = MARKS[i];
      var q = bigAt(p);
      dot(ui, svg, q, 14, 'cs-num' + (o && o.glow === key ? ' cs-glow' : '') + (o && o.off && o.off[key] ? ' is-off' : '') + (o && ((o.fixed && o.right === key) || (o.found && o.found[key])) ? ' cs-right' : ''));
      label(ui, svg, q, String(i + 1), 'cs-num-text');
      if (!o || !o.onPick) return;
      dot(ui, svg, q, 23, 'cs-hit').addEventListener('click', function () { o.onPick(key); });
    });
  }
  function drawLines(ui, show, o) {
    var bd = plain(ui, show);
    show.lines.forEach(function (l, i) {
      var key = MARKS[i];
      longLine(ui, bd.svg, l, 'cs-axis-cand' + (o && o.off && o.off[key] ? ' is-off' : '') + (o && o.glow === key ? ' cs-glow' : '') + (o && ((o.fixed && i === show.good) || (o.found && o.found[key])) ? ' cs-right' : ''));
    });
    if (o && o.fixed) foldGhost(ui, bd.svg, show.fig, show.lines[show.good]); // 번호보다 먼저 그려 번호를 덮지 않게
    numbered(ui, bd.svg, show.lines.map(function (l) { return l.tag; }), o);
    bd.wrap.svg = bd.svg;
    return bd.wrap;
  }
  function drawDots(ui, show, o) {
    var bd = plain(ui, show);
    if (o && o.fixed) spinGhost(ui, bd.svg, show.fig, show.dots[show.good], 180);
    numbered(ui, bd.svg, show.dots, o);
    return bd.wrap;
  }

  // ───────── 값을 적은 대칭도형 (4·6관) ─────────

  function drawFig(ui, show) {
    var more = show.axis || (show.center ? [show.center] : []);
    var f = viewFit(show.pts.concat(more), 52, 33, 216, 174);
    var at = viewAt(f, f.k);
    var px = show.pts.map(at);
    var bd = ui.board('0 0 ' + W + ' 240', 'cs-board');
    var pairs = null;
    if (show.sidePairs) {
      pairs = {};
      show.sidePairs.forEach(function (s, i) { s.forEach(function (x) { pairs[x] = PAIR[i]; }); });
    }
    var k = show.axis && show.axis[0][0] === show.axis[1][0] ? 0 : 1; // 축을 건너갈 때 바뀌는 좌표
    var put = placer(ui, bd.svg, [W, 240]);
    polygon(ui, bd.svg, put, show, px, '', pairs, function () {
      if (show.axis) line(ui, bd.svg, at(show.axis[0]), at(show.axis[1]), 'cs-axis');
    }, show.axis && function (i, j) { // 축 위의 점, 또는 축이 가운데를 지나는 변
      var gap = (show.pts[i][k] + show.pts[j === undefined ? i : j][k]) / 2 - show.axis[0][k];
      return Math.abs(gap) < 1e-6 ? (k ? [0, 1] : [1, 0]) : null;
    });
    (show.anglePairs || []).forEach(function (s, i) { s.forEach(function (x) { arc(ui, bd.svg, px, x, PAIR[i]); }); });
    if (show.link) {
      var a = px[show.link.pair[0]];
      var b = px[show.link.pair[1]];
      var m = mid(a, b);
      line(ui, bd.svg, a, b, 'cs-link');
      if (show.link.half) line(ui, bd.svg, a, m, 'cs-link-half');
      var flat = Math.abs(a[0] - b[0]) >= Math.abs(a[1] - b[1]); // 선이 누웠으면 위아래로, 섰으면 양옆으로 비켜 적는다
      var ends = show.link.half ? [a, m] : [m, b];
      var spots = [];
      [0.5, 0.35, 0.65].forEach(function (t) {
        [-1, 1].forEach(function (s) {
          spots.push([ends[0][0] + (ends[1][0] - ends[0][0]) * t + (flat ? 0 : 27 * s), ends[0][1] + (ends[1][1] - ends[0][1]) * t + (flat ? 14 * s : 0)]);
        });
      });
      put(spots, show.link.half || show.link.whole, 'cs-size');
      if (show.linkSame) [mid(a, m), mid(m, b)].forEach(function (p) { dot(ui, bd.svg, p, 5, 'cs-same'); });
    }
    if (show.center) dot(ui, bd.svg, at(show.center), 5, 'cs-center');
    return bd.wrap;
  }

  // ───────── 모눈에 점 찍기 (4·6관) ─────────

  function cellAt(p) { return [34 + p[0] * 42, 34 + p[1] * 42]; }
  function keyOf(p) { return p[0] + ',' + p[1]; }
  function onAxis(show, p) { return show.mode === 'line' ? p[show.axis.kind === 'v' ? 0 : 1] === show.axis.at : keyOf(p) === keyOf(show.center); }
  // 누른 곳에서 가장 가까운 모눈점. 판 밖으로 반 칸 넘게 벗어났으면 null
  function nearest(q) {
    var p = [(q[0] - 34) / 42, (q[1] - 34) / 42];
    if (p[0] < -0.5 || p[0] > 6.5 || p[1] < -0.5 || p[1] > 6.5) return null;
    return p.map(function (x) { return Math.max(0, Math.min(6, Math.round(x))); });
  }
  // 틀렸다고 하지 않고 무시하는 자리: 이미 찍힌 점, 대칭축 위, 중심
  function ignored(show, p) {
    var gone = show.gone || [show.miss];
    return onAxis(show, p) || show.pts.some(function (v, i) { return gone.indexOf(i) < 0 && keyOf(v) === keyOf(p); });
  }
  function drawDot(ui, show, o) {
    var bd = ui.board('0 0 ' + W + ' ' + W, 'cs-board');
    var svg = bd.svg;
    var st = o || {};
    var pts = show.pts;
    var n = pts.length;
    var gone = st.fixed ? (show.gone || [show.miss]).filter(function (i) { return i !== show.miss; }) : show.gone || [show.miss];
    grid(ui, svg, 6, cellAt);
    for (var gx = 0; gx <= 6; gx += 1) for (var gy = 0; gy <= 6; gy += 1) dot(ui, svg, cellAt([gx, gy]), 2.4, 'cs-grid-dot');
    if (!gone.length) svg.appendChild(ui.svg('polygon', { points: points(pts.map(cellAt)), class: 'cs-shape cs-shape-ok' }));
    pts.forEach(function (p, i) {
      var j = (i + 1) % n;
      if (gone.indexOf(i) < 0 && gone.indexOf(j) < 0) line(ui, svg, cellAt(p), cellAt(pts[j]), 'cs-path');
    });
    if (show.mode === 'line') {
      var at = show.axis.at;
      line(ui, svg, cellAt(show.axis.kind === 'v' ? [at, -0.6] : [-0.6, at]), cellAt(show.axis.kind === 'v' ? [at, 6.6] : [6.6, at]), 'cs-axis');
    } else {
      dot(ui, svg, cellAt(show.center), 6, 'cs-center');
      label(ui, svg, [cellAt(show.center)[0] + 13, cellAt(show.center)[1] - 13], 'ㅇ', 'cs-name cs-center-name');
    }
    if (!gone.length) same(ui, svg, show);
    var px = pts.map(cellAt);
    pts.forEach(function (p, i) {
      if (gone.indexOf(i) >= 0) return;
      dot(ui, svg, px[i], i === show.src && !st.fixed ? 9 : 6, i === show.src && !st.fixed ? 'cs-ask-dot' : i === show.miss ? 'cs-new-dot' : 'cs-given-dot');
      label(ui, svg, nameSpot(px, i, i === show.src && !st.fixed ? 22 : 17, show.axis && onAxis(show, p) && (show.axis.kind === 'v' ? [1, 0] : [0, 1])), show.labels[i]);
    });
    Object.keys(st.off || {}).forEach(function (k) { dot(ui, svg, cellAt(k.split(',').map(Number)), 6, 'cs-pick-dot is-off'); });
    if (st.glow) dot(ui, svg, cellAt(st.glow.split(',').map(Number)), 10, 'cs-pick-dot cs-glow');
    if (st.onPick) {
      svg.addEventListener('click', function (ev) {
        var q = pointOf(svg, ev);
        var p = q && nearest(q);
        if (p && !ignored(show, p)) st.onPick(keyOf(p));
      });
    }
    bd.wrap.svg = svg;
    return bd.wrap;
  }
  // 다 이은 뒤: 대응점을 이은 선과 같은 거리 표시
  function same(ui, svg, show) {
    var k = 0;
    show.mirror.forEach(function (j, i) {
      if (j <= i) return;
      var a = cellAt(show.pts[i]);
      var b = cellAt(show.pts[j]);
      var m = mid(a, b);
      line(ui, svg, a, b, 'cs-aux');
      [mid(a, m), mid(m, b)].forEach(function (p) { label(ui, svg, p, SAME[k % 4], 'cs-aux-mark'); });
      k += 1;
    });
  }

  // ───────── 입구 ─────────

  // o: { off, glow, fixed, right, onPick } — 누르기 문제의 상태 (tapStep이 준다)
  function figure(ui, show, o) {
    switch (show.type) {
      case 'two': return drawTwo(ui, show, o);
      case 'trio': return drawTrio(ui, show);
      case 'plain': return plain(ui, show, true).wrap;
      case 'lines': return drawLines(ui, show, o);
      case 'dots': return drawDots(ui, show, o);
      case 'dot': return drawDot(ui, show, o);
      default: return drawFig(ui, show);
    }
  }

  global.SymDraw = {
    MARKS: MARKS, figure: figure, animate: animate, still: still, nearest: nearest, ignored: ignored, keyOf: keyOf, twoView: twoView, tiltOf: tiltOf, shape: shape,
    bigAt: bigAt, points: points, dot: dot, line: line, foldGhost: foldGhost, spinGhost: spinGhost, grid: grid
  };
})(typeof window !== 'undefined' ? window : globalThis);
