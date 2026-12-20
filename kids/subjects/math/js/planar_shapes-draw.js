// 3-1 평면도형 그림 부품 (PlanarDraw): 선, 각과 각이 아닌 것, 점 셋, 도형, 모눈점, 접은 종이, 모눈 위 직사각형
// 도형의 좌표는 수학 좌표(y는 위로, 시계 반대 방향)로 받아 그릴 때 뒤집는다. 명세 docs/math_3-4_move_spec.md §10-6
(function (global) {
  'use strict';

  var A = global.AngleCore;
  var C = global.PlanarCore;

  function put(ui, svg, tag, attrs) {
    var e = ui.svg(tag, attrs);
    svg.appendChild(e);
    return e;
  }
  function seg(ui, svg, a, b, cls) { return put(ui, svg, 'line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls }); }
  function dot(ui, svg, p, r, cls) { return put(ui, svg, 'circle', { cx: p[0], cy: p[1], r: r, class: cls }); }
  function add(p, q, k) { return [p[0] + q[0] * k, p[1] + q[1] * k]; }
  function path(list) { return 'M ' + list.map(function (p) { return p.join(' '); }).join(' L '); }

  // 직각 표시: 꼭짓점 v에서 from 방향(수학 좌표의 도)과 그 90° 방향
  function square(ui, svg, v, from, size, cls) {
    put(ui, svg, 'path', { d: path([A.polar(v[0], v[1], size, from), A.polar(v[0], v[1], size * Math.SQRT2, from + 45), A.polar(v[0], v[1], size, from + 90)]), class: cls });
  }

  // 누르는 자리: 보이지 않는 큰 원을 맨 위에 얹는다
  function hit(ui, svg, p, r, onTap) {
    dot(ui, svg, p, r, 'ps-hit').addEventListener('click', onTap);
  }

  // ───────── 1관 선 ─────────

  var MID = 170;
  var NEAR = 78; // 가운데에서 점까지
  var FAR = 152; // 가운데에서 늘인 끝까지

  // o: { kind 또는 ext: { left, right }(늘인 쪽), left·right(점 이름), tilt, marks: 화살표와 빨간 시작점, goal: 아래에 점선으로 보일 정답의 ext }
  // 문제의 선은 교과서처럼 점을 지나 더 그은 모양이고 화살표가 없다
  function line(ui, o) {
    var ext = o.ext || { left: o.kind === 'line' || o.kind === 'rl', right: o.kind === 'line' || o.kind === 'lr' };
    var rise = Math.ceil(FAR * Math.sin(Math.abs(o.tilt || 0) * Math.PI / 180));
    var h = 70 + 2 * rise + (o.goal ? 34 : 0);
    var b = ui.board('0 0 340 ' + h, 'ps-line-board');
    var mid = [MID, 22 + rise];
    var dir = A.polar(0, 0, 1, o.tilt || 0);
    function at(d) { return add(mid, dir, d); }
    function ends(e) { return [at(e.left ? -FAR : -NEAR), at(e.right ? FAR : NEAR)]; }
    var two = ends(ext);
    seg(ui, b.svg, two[0], two[1], 'ps-stroke');
    var start = ext.left === ext.right ? '' : ext.right ? 'left' : 'right';
    if (o.marks && ext.left) arrow(ui, b.svg, two[0], (o.tilt || 0) + 180);
    if (o.marks && ext.right) arrow(ui, b.svg, two[1], o.tilt || 0);
    [['left', -NEAR, o.left], ['right', NEAR, o.right]].forEach(function (x) {
      var red = o.marks && start === x[0] ? ' is-start' : '';
      var p = at(x[1]);
      dot(ui, b.svg, p, 6, 'ps-dot' + red);
      ui.text(b.svg, p[0], p[1] + 27, x[2], 'ps-label' + red);
    });
    if (o.goal) {
      var goal = ends(o.goal);
      seg(ui, b.svg, add(goal[0], [0, 58], 1), add(goal[1], [0, 58], 1), 'ps-goal');
    }
    return b.wrap;
  }
  function arrow(ui, svg, tip, deg) {
    var p = [A.polar(tip[0], tip[1], 12, deg), A.polar(tip[0], tip[1], 9, deg + 110), A.polar(tip[0], tip[1], 9, deg - 110)];
    put(ui, svg, 'polygon', { points: p.map(function (q) { return q.join(','); }).join(' '), class: 'ps-arrow' });
  }

  // ───────── 2관 각 ─────────

  // o: { shape: 'angle'|'curve'(한 변이 굽음)|'gap'(한 점에서 만나지 않음), deg, turn, arm, names: [끝, 꼭짓점, 끝], red: 꼭짓점을 빨갛게, guide: 직각 점선 }
  // tight: 누르는 카드 안에서 각이 크게 보이도록 그림판을 각에 맞춰 자른다
  function angle(ui, o, tight) {
    var arm = o.arm || (o.names ? 96 : 88);
    var mid = o.names ? 120 : 110;
    // 꼭짓점을 벌어진 쪽의 반대로 밀어 그림이 가운데에 오게
    var v = A.polar(mid, mid, arm * (o.deg <= 100 ? 0.5 : 0.35), o.turn + o.deg / 2 + 180);
    var ends = [A.polar(v[0], v[1], arm, o.turn), A.polar(v[0], v[1], arm, o.turn + o.deg)];
    var b = ui.board(tight ? around([v].concat(ends)) : o.names ? '0 0 240 240' : '15 15 190 190', 'ps-angle-board' + (o.names ? ' is-named' : ''));
    if (o.guide) {
      seg(ui, b.svg, v, A.polar(v[0], v[1], arm, o.turn + 90), 'ps-goal');
      square(ui, b.svg, v, o.turn, 16, 'ps-mark');
    }
    if (o.shape === 'curve') {
      var bend = A.polar(v[0], v[1], arm * 0.75, o.turn + o.deg + 42);
      seg(ui, b.svg, v, ends[0], 'ps-stroke');
      put(ui, b.svg, 'path', { d: 'M ' + v.join(' ') + ' Q ' + bend.join(' ') + ' ' + ends[1].join(' '), class: 'ps-stroke' });
    } else {
      var from = o.shape === 'gap' ? 34 : 0;
      seg(ui, b.svg, A.polar(v[0], v[1], from, o.turn), ends[0], 'ps-stroke');
      seg(ui, b.svg, A.polar(v[0], v[1], from, o.turn + o.deg), ends[1], 'ps-stroke');
    }
    if (o.names) {
      ends.forEach(function (p) { dot(ui, b.svg, p, 5, 'ps-dot'); });
      dot(ui, b.svg, v, o.red ? 7 : 5, 'ps-dot' + (o.red ? ' is-start' : ''));
      label(ui, b.svg, A.polar(v[0], v[1], arm + 19, o.turn), o.names[0]);
      label(ui, b.svg, A.polar(v[0], v[1], 21, o.turn + o.deg / 2 + 180), o.names[1], o.red ? ' is-start' : '');
      label(ui, b.svg, A.polar(v[0], v[1], arm + 19, o.turn + o.deg), o.names[2]);
    }
    return b.wrap;
  }
  function around(pts) {
    var low = [0, 1].map(function (k) { return Math.min.apply(null, pts.map(function (p) { return p[k]; })); });
    var high = [0, 1].map(function (k) { return Math.max.apply(null, pts.map(function (p) { return p[k]; })); });
    var size = Math.max(126, high[0] - low[0] + 30, high[1] - low[1] + 30);
    return [(low[0] + high[0] - size) / 2, (low[1] + high[1] - size) / 2, size, size].map(Math.round).join(' ');
  }
  function label(ui, svg, p, text, cls) { ui.text(svg, p[0], p[1], text, 'ps-label' + (cls || '')); }

  // 이어지지 않은 점 셋. 맞히면 그 점에서 다른 두 점으로 반직선을 그어 각을 보여 준다
  function three(ui, p, state, pick) {
    var b = ui.board('0 0 320 170', 'ps-three');
    var mid = p.dots.reduce(function (m, d) { return add(m, d.at, 1 / 3); }, [0, 0]);
    if (state.fixed) {
      var v = p.dots.filter(function (d) { return d.key === p.answerText; })[0].at;
      p.dots.forEach(function (d) { if (d.key !== p.answerText) seg(ui, b.svg, v, d.at, 'ps-stroke'); });
    }
    p.dots.forEach(function (d) {
      var on = state.fixed && d.key === p.answerText;
      if (state.glow === d.key) dot(ui, b.svg, d.at, 20, 'ps-ring');
      dot(ui, b.svg, d.at, 8, 'ps-dot' + (on ? ' is-start' : '') + (state.off[d.key] ? ' is-off' : ''));
      label(ui, b.svg, add(d.at, [d.at[0] - mid[0], d.at[1] - mid[1]], 23 / C.dist(d.at, mid)), d.key, // 이름은 세 점의 바깥쪽에
        (on ? ' is-start' : '') + (state.off[d.key] ? ' is-off' : ''));
      if (!state.fixed && !state.off[d.key]) hit(ui, b.svg, d.at, 32, function () { pick(d.key); });
    });
    return b.wrap;
  }

  // ───────── 도형 ─────────

  // o: { pts, rights: 직각 표시할 모퉁이, ticks: 길이가 같은 변에 같은 표시, curved: 굽은 변, dim: 굽은 변을 흐리게, labels: 변마다 글, pairs: 마주 보는 변을 같은 색으로,
  //      on·glow: 고른 모퉁이와 정답 모퉁이, onTap(모퉁이), size: 작은 그림판에서의 크기(0~1) }
  function shape(ui, o) {
    var small = o.size !== undefined;
    var w = small ? 100 : 320;
    var h = small ? 100 : o.labels ? 230 : 200;
    var b = ui.board('0 0 ' + w + ' ' + h, small ? 'ps-small' : 'ps-shape-board');
    var svg = b.svg;
    var n = o.pts.length;
    var pts = A.fit(o.pts, w, h, small ? 8 + 45 * (1 - o.size) : o.labels ? 44 : o.curved ? 34 : 22);
    var mid = pts.reduce(function (m, p) { return add(m, p, 1 / n); }, [0, 0]);
    function out(i) { // 변 i의 가운데와 바깥쪽 방향
      var p = pts[i];
      var q = pts[(i + 1) % n];
      var len = C.dist(p, q);
      return { at: [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], dir: [(q[1] - p[1]) / len, (p[0] - q[0]) / len], along: [(q[0] - p[0]) / len, (q[1] - p[1]) / len], len: len };
    }
    var d = 'M ' + pts[0].join(' ');
    var bends = [];
    pts.forEach(function (p, i) {
      var q = pts[(i + 1) % n];
      var side = out(i);
      if (dotProduct(side.dir, [side.at[0] - mid[0], side.at[1] - mid[1]]) < 0) side.dir = [-side.dir[0], -side.dir[1]];
      bends.push(side);
      d += o.curved && o.curved.indexOf(i) >= 0 ? ' Q ' + add(side.at, side.dir, side.len * 0.5).join(' ') + ' ' + q.join(' ') : ' L ' + q.join(' ');
    });
    put(ui, svg, 'path', { d: d + ' Z', class: 'ps-shape' + (o.curved ? ' is-plain' : '') });
    if (o.curved) {
      pts.forEach(function (p, i) {
        var q = pts[(i + 1) % n];
        if (o.curved.indexOf(i) < 0) seg(ui, svg, p, q, 'ps-stroke');
        else put(ui, svg, 'path', { d: 'M ' + p.join(' ') + ' Q ' + add(bends[i].at, bends[i].dir, bends[i].len * 0.5).join(' ') + ' ' + q.join(' '), class: 'ps-stroke' + (o.dim ? ' is-dim' : '') });
      });
      pts.forEach(function (p) { dot(ui, svg, p, 5, 'ps-dot'); });
    }
    if (o.pairs) pts.forEach(function (p, i) { seg(ui, svg, p, pts[(i + 1) % n], 'ps-pair ps-pair-' + i % 2); });
    if (o.ticks) marksOf(o.pts).forEach(function (count, i) {
      for (var k = 0; k < count; k += 1) {
        var c = add(bends[i].at, bends[i].along, (k - (count - 1) / 2) * 7);
        seg(ui, svg, add(c, bends[i].dir, -8), add(c, bends[i].dir, 8), 'ps-tick');
      }
    });
    (o.rights || []).forEach(function (i) { square(ui, svg, pts[i], A.cornerStart(o.pts, i), small ? 9 : 15, 'ps-mark'); });
    if (o.labels) o.labels.forEach(function (text, i) {
      if (text) label(ui, svg, add(bends[i].at, bends[i].dir, 23), text, text === '?' ? ' is-start' : '');
    });
    if (o.onTap || o.on) pts.forEach(function (p, i) {
      var on = o.on && o.on.indexOf(i) >= 0;
      if (o.glow && o.glow.indexOf(i) >= 0) dot(ui, svg, p, 20, 'ps-ring');
      dot(ui, svg, p, on ? 12 : 6, 'ps-pin' + (on ? ' is-on' : ''));
      if (o.onTap) hit(ui, svg, p, 25, function () { o.onTap(i); });
    });
    return b.wrap;
  }
  function dotProduct(a, b) { return a[0] * b[0] + a[1] * b[1]; }

  // 길이가 같은 변끼리 같은 수의 짧은 선을 긋는다 (짝이 없는 변은 0)
  function marksOf(pts) {
    var sides = C.sidesOf(pts);
    var groups = [];
    var of = sides.map(function (s) {
      for (var g = 0; g < groups.length; g += 1) if (Math.abs(groups[g].len - s) < 0.02 * s) { groups[g].count += 1; return g; }
      groups.push({ len: s, count: 1 });
      return groups.length - 1;
    });
    var next = 0;
    groups.forEach(function (g) { g.mark = g.count > 1 ? (next += 1) : 0; });
    return of.map(function (g) { return groups[g].mark; });
  }

  // ───────── 모눈점 ─────────

  var GAP = 40;
  function place(p) { return [24 + p[0] * GAP, 24 + (C.GY - p[1]) * GAP]; }

  // 주어진 점을 이어 두고 고를 점 넷을 크게 그린다. 맞히면 도형이 완성된다
  function dots(ui, p, state, pick) {
    var b = ui.board('0 0 ' + (48 + C.GX * GAP) + ' ' + (48 + C.GY * GAP), 'ps-dots');
    for (var x = 0; x <= C.GX; x += 1) for (var y = 0; y <= C.GY; y += 1) dot(ui, b.svg, place([x, y]), 2.5, 'ps-grid-dot');
    var given = p.given.map(place);
    if (state.fixed) {
      var all = given.concat([place(p.dots.filter(function (d) { return d.key === p.answerText; })[0].at)]);
      put(ui, b.svg, 'path', { d: path(all) + ' Z', class: 'ps-shape' });
    } else {
      put(ui, b.svg, 'path', { d: path(given), class: 'ps-stroke' });
    }
    given.forEach(function (q) { dot(ui, b.svg, q, 6, 'ps-dot'); });
    p.dots.forEach(function (d) {
      var q = place(d.at);
      if (state.fixed && d.key !== p.answerText) return;
      if (state.glow === d.key) dot(ui, b.svg, q, 19, 'ps-ring');
      dot(ui, b.svg, q, 11, 'ps-pin' + (state.fixed ? ' is-on' : '') + (state.off[d.key] ? ' is-off' : ''));
      if (!state.fixed && !state.off[d.key]) hit(ui, b.svg, q, 26, function () { pick(d.key); });
    });
    return b.wrap;
  }

  // ───────── 살펴보기 ─────────

  // 아무렇게나 생긴 종이. step 0 그대로 · 1 한 번 접음 · 2 또 접음(모서리가 직각) · 3 펼침(접은 자국과 직각 넷)
  function paper(ui, step) {
    var b = ui.board('0 0 300 210', 'ps-paper-board');
    var v = [150, 105];
    function edge(from, to) {
      var out = [];
      for (var a = from; a <= to; a += 10) {
        var r = a * Math.PI / 180;
        out.push(A.polar(v[0], v[1], 88 + 6 * Math.sin(3 * r) + 5 * Math.cos(2 * r), a));
      }
      return out;
    }
    if (step === 1 || step === 2) put(ui, b.svg, 'path', { d: path(edge(0, 360)) + ' Z', class: 'ps-paper is-ghost' });
    var shown = step === 1 ? edge(0, 180) : step === 2 ? [v].concat(edge(0, 90)) : edge(0, 360);
    put(ui, b.svg, 'path', { d: path(shown) + ' Z', class: 'ps-paper' });
    if (step === 2) square(ui, b.svg, v, 0, 18, 'ps-mark');
    if (step === 3) {
      seg(ui, b.svg, edge(0, 0)[0], edge(180, 180)[0], 'ps-crease');
      seg(ui, b.svg, edge(90, 90)[0], edge(270, 270)[0], 'ps-crease');
      [0, 90, 180, 270].forEach(function (a) { square(ui, b.svg, v, a, 18, 'ps-mark'); });
    }
    return b.wrap;
  }

  // 모눈 위 직사각형 (칸 수 w×h, 모눈 8×5)
  function gridBox(ui, w, h) {
    var b = ui.board('0 0 292 190', 'ps-grid-board');
    var i;
    for (i = 0; i <= 8; i += 1) seg(ui, b.svg, [10 + i * 34, 10], [10 + i * 34, 180], 'ps-grid');
    for (i = 0; i <= 5; i += 1) seg(ui, b.svg, [10, 10 + i * 34], [282, 10 + i * 34], 'ps-grid');
    var x = 10;
    var y = 180;
    var pts = [[x, y], [x + w * 34, y], [x + w * 34, y - h * 34], [x, y - h * 34]];
    put(ui, b.svg, 'path', { d: path(pts) + ' Z', class: 'ps-shape' });
    pts.forEach(function (p, k) { square(ui, b.svg, p, k * 90, 13, 'ps-mark'); });
    return b.wrap;
  }

  global.PlanarDraw = { line: line, angle: angle, three: three, shape: shape, marksOf: marksOf, dots: dots, paper: paper, gridBox: gridBox };
})(typeof window !== 'undefined' ? window : globalThis);
