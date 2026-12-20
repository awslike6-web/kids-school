// 4-1 각도 그림 부품 (AngleDraw): 각도기, 돌린 각, 작은 각도기, 시계, 이어 붙인 각, 직선 위의 각, 도형, 모퉁이 모으기
// 각은 수학 좌표(0°=오른쪽, 시계 반대 방향). 명세 docs/math_3-4_move_spec.md §9-6
(function (global) {
  'use strict';

  var C = global.AngleCore;

  function seg(ui, svg, a, b, cls) {
    svg.appendChild(ui.svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: cls }));
  }
  function wedge(ui, svg, v, r, from, to, cls) {
    svg.appendChild(ui.svg('path', { d: C.wedgePath(v[0], v[1], r, from, to), class: cls }));
  }
  function dot(ui, svg, v) { svg.appendChild(ui.svg('circle', { cx: v[0], cy: v[1], r: 4, class: 'ac-vertex' })); }

  // ───────── 각도기 ─────────

  var PX = 180;
  var PY = 186;
  var PR = 160;

  // o: { base, ray(변의 방향), scale: 'in'|'out'(그 줄의 숫자만), strong: 'in'|'out'(다른 줄은 흐리게), goal(정답 자리 점선), onTap(누른 방향, 5° 단위) }
  function protractor(ui, o) {
    var b = ui.board('0 -8 360 206', 'ac-prot-board');
    var svg = b.svg;
    var a = C.polar(PX, PY, PR, 0);
    var z = C.polar(PX, PY, PR, 180);
    svg.appendChild(ui.svg('path', { d: 'M ' + z[0] + ' ' + z[1] + ' A ' + PR + ' ' + PR + ' 0 0 1 ' + a[0] + ' ' + a[1] + ' Z', class: 'ac-prot' }));
    var d;
    for (d = 0; d <= 180; d += 5) {
      seg(ui, svg, C.polar(PX, PY, PR, d), C.polar(PX, PY, PR - (d % 10 ? 6 : d % 30 ? 11 : 16), d), 'ac-tick');
    }
    svg.appendChild(ui.svg('path', { d: 'M ' + (PX - 26) + ' ' + PY + ' A 26 26 0 0 1 ' + (PX + 26) + ' ' + PY + ' Z', class: 'ac-prot-hole' }));
    seg(ui, svg, [PX - PR, PY], [PX + PR, PY], 'ac-baseline');
    if (o.base !== o.ray) wedge(ui, svg, [PX, PY], 34, Math.min(o.base, o.ray), Math.max(o.base, o.ray), 'ac-wedge');
    if (o.goal !== undefined) seg(ui, svg, [PX, PY], C.polar(PX, PY, PR + 14, o.goal), 'ac-goal');
    [o.base, o.ray].forEach(function (dir) { seg(ui, svg, [PX, PY], C.polar(PX, PY, PR + 14, dir), 'ac-ray'); });
    // 눈금 숫자는 변 위에 (가려지지 않게)
    function number(r, text, name) {
      if (o.scale && o.scale !== name) return;
      var p = C.polar(PX, PY, r, d);
      ui.text(svg, p[0], p[1], String(text), 'ac-scale-' + name + (o.strong && o.strong !== name ? ' is-dim' : ''));
    }
    for (d = 0; d <= 180; d += 10) {
      number(PR - 26, 180 - d, 'out');
      number(PR - 45, d, 'in');
    }
    dot(ui, svg, [PX, PY]);
    if (o.onTap) {
      svg.addEventListener('click', function (e) {
        var r = svg.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width * 360 - PX;
        var y = PY - ((e.clientY - r.top) / r.height * 206 - 8);
        if (x * x + y * y < 900) return; // 꼭짓점 바로 옆은 방향을 알 수 없다
        o.onTap(Math.max(0, Math.min(180, Math.round(Math.atan2(y, x) * 36 / Math.PI) * 5)));
      });
    }
    return b.wrap;
  }

  // ───────── 각 ─────────

  // 그림판 크기에 맞춘 각. o: { deg, turn, arm(긴 변 100), guide: 직각 점선을 겹침, hold: 벌려도 꼭짓점이 제자리(살펴보기) }
  function angle(ui, o) {
    var arm = o.arm || 88;
    var b = ui.board('15 15 190 190', 'ac-angle');
    // 꼭짓점을 벌어진 쪽의 반대로 밀어 그림이 가운데에 오게
    var v = o.hold ? [110, 150] : C.polar(110, 110, arm * (o.deg <= 120 ? 0.5 : 0.3), o.turn + o.deg / 2 + 180);
    wedge(ui, b.svg, v, Math.min(26, arm * 0.4), o.turn, o.turn + o.deg, 'ac-wedge');
    if (o.guide) {
      seg(ui, b.svg, v, C.polar(v[0], v[1], arm, o.turn + 90), 'ac-goal');
      corner(ui, b.svg, v, o.turn, 16, 'ac-right is-guide');
    }
    [o.turn, o.turn + o.deg].forEach(function (dir) { seg(ui, b.svg, v, C.polar(v[0], v[1], arm, dir), 'ac-ray'); });
    dot(ui, b.svg, v);
    return b.wrap;
  }

  // 직각 표시: 꼭짓점 v에서 from 방향과 그 90° 방향
  function corner(ui, svg, v, from, size, cls) {
    var p = C.polar(v[0], v[1], size, from);
    var m = C.polar(v[0], v[1], size * Math.SQRT2, from + 45);
    var q = C.polar(v[0], v[1], size, from + 90);
    svg.appendChild(ui.svg('path', { d: 'M ' + p.join(' ') + ' L ' + m.join(' ') + ' L ' + q.join(' '), class: cls }));
  }

  // 숫자 없는 작은 각도기를 각 위에 놓은 모습. dx = 중심이 벗어난 만큼(반지름에 대한 비), tilt = 밑금이 돌아간 각
  function placed(ui, f) {
    var b = ui.board('0 0 200 150', 'ac-placed');
    var v = [100, 112];
    var r = 60;
    var c = [100 + f.dx * r, 112];
    var a = C.polar(c[0], c[1], r, f.tilt);
    var z = C.polar(c[0], c[1], r, f.tilt + 180);
    b.svg.appendChild(ui.svg('path', { d: 'M ' + a.join(' ') + ' A ' + r + ' ' + r + ' 0 0 0 ' + z.join(' ') + ' Z', class: 'ac-prot' }));
    for (var d = 0; d <= 180; d += 15) seg(ui, b.svg, C.polar(c[0], c[1], r, d + f.tilt), C.polar(c[0], c[1], r - 9, d + f.tilt), 'ac-tick');
    seg(ui, b.svg, a, z, 'ac-baseline');
    [0, f.deg].forEach(function (dir) { seg(ui, b.svg, v, C.polar(v[0], v[1], 84, dir), 'ac-ray'); });
    b.svg.appendChild(ui.svg('circle', { cx: c[0], cy: c[1], r: 6, class: 'ac-center' }));
    return b.wrap;
  }

  // 정각 시계. guide: 12에서 직각만큼 떨어진 곳에 점선
  function clock(ui, o) {
    var b = ui.board('0 0 220 220', 'ac-angle');
    var v = [110, 110];
    b.svg.appendChild(ui.svg('circle', { cx: 110, cy: 110, r: 100, class: 'ac-clock' }));
    for (var h = 1; h <= 12; h += 1) {
      var p = C.polar(110, 110, 82, 90 - h * 30);
      ui.text(b.svg, p[0], p[1], String(h), 'ac-clock-num');
    }
    var hand = 90 - o.hour * 30;
    wedge(ui, b.svg, v, 24, o.hour <= 6 ? hand : 90, o.hour <= 6 ? 90 : 90 + (12 - o.hour) * 30, 'ac-wedge');
    if (o.guide) seg(ui, b.svg, v, C.polar(110, 110, 66, o.hour <= 6 ? 0 : 180), 'ac-goal');
    seg(ui, b.svg, v, C.polar(110, 110, 66, 90), 'ac-hand');
    seg(ui, b.svg, v, C.polar(110, 110, 44, hand), 'ac-hand is-hour');
    dot(ui, b.svg, v);
    return b.wrap;
  }

  // ───────── 한 점에 모인 각 ─────────

  // 부채꼴을 이어 놓는다. list = [{ deg, label }], at = 글자 자리(반지름에 대한 비)
  function fan(ui, svg, v, r, list, at) {
    var from = 0;
    var texts = [];
    list.forEach(function (x, i) {
      wedge(ui, svg, v, r, from, from + x.deg, 'ac-corner ac-gathered ac-c' + i);
      texts.push([C.polar(v[0], v[1], r * (x.deg < 35 ? at + 0.14 : at), from + x.deg / 2), x.label]);
      from += x.deg;
    });
    texts.forEach(function (t) { if (t[1]) ui.text(svg, t[0][0], t[0][1], t[1], 'ac-label ac-label-in'); });
    dot(ui, svg, v);
  }
  function zip(angles, labels) { return angles.map(function (d, i) { return { deg: d, label: labels[i] }; }); }

  // 삼각형은 일직선, 사각형은 한 바퀴
  function gather(ui, o) {
    var full = o.angles.length === 4;
    var b = ui.board(full ? '0 0 300 170' : '0 0 300 130', 'ac-fan');
    fan(ui, b.svg, full ? [150, 85] : [150, 112], full ? 76 : 98, zip(o.angles, o.labels), 0.66);
    if (!full) seg(ui, b.svg, [20, 112], [280, 112], 'ac-baseline'); // 부채꼴에 덮이지 않게 나중에
    return b.wrap;
  }

  function onLine(ui, o) {
    var b = ui.board('0 0 320 140', 'ac-fan');
    fan(ui, b.svg, [160, 122], 108, zip(o.angles, o.labels), 0.68);
    seg(ui, b.svg, [10, 122], [310, 122], 'ac-baseline');
    return b.wrap;
  }

  // 두 각을 이어 붙인 것, 큰 각에서 작은 각을 덜어 낸 것(남는 쪽만 진하게)
  function joined(ui, o) {
    var b = ui.board('0 0 320 140', 'ac-fan');
    var v = [160, 122];
    if (!o.minus) {
      fan(ui, b.svg, v, 108, [{ deg: o.a, label: o.a + '°' }, { deg: o.b, label: o.b + '°' }], 0.68);
      return b.wrap;
    }
    fan(ui, b.svg, v, 108, [{ deg: o.b, label: o.b + '°' }, { deg: o.a - o.b, label: '?' }], 0.68);
    b.svg.children[0].setAttribute('class', 'ac-corner ac-gathered ac-off');
    return b.wrap;
  }

  // ───────── 삼각형·사각형 ─────────

  var BW = 320;
  var BH = 210;

  function dist(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }

  // o: 문제의 show { angles, pts, labels, rights, ext }, diagonal: 대각선을 그을지
  function shape(ui, o, diagonal) {
    var b = ui.board('0 0 ' + BW + ' ' + BH, 'ac-shape-board');
    var svg = b.svg;
    var all = o.pts.slice();
    if (o.ext === 1) all.push([o.pts[1][0] + 0.45, 0]);
    if (o.ext === 0) all.push([o.pts[0][0] - 0.45, 0]);
    var pts = C.fit(all, BW, BH, 22);
    var n = o.pts.length;
    if (o.ext >= 0) seg(ui, svg, pts[o.ext], pts[n], 'ac-extend');
    svg.appendChild(ui.svg('polygon', { points: pts.slice(0, n).map(function (p) { return p.join(','); }).join(' '), class: 'ac-shape' }));
    if (diagonal) seg(ui, svg, pts[0], pts[2], 'ac-diagonal');
    var texts = [];
    o.angles.forEach(function (ang, i) {
      var v = pts[i];
      var start = C.cornerStart(o.pts, i);
      // 부채꼴과 글자 거리는 짧은 이웃 변에 맞춰 줄인다 (글자가 다른 꼭짓점 쪽으로 넘어가지 않게)
      var side = Math.min(dist(v, pts[(i + 1) % n]), dist(v, pts[(i + n - 1) % n]));
      if (o.rights[i]) corner(ui, svg, v, start, Math.min(18, side * 0.25), 'ac-right');
      else if (i !== o.ext) wedge(ui, svg, v, Math.min(26, side * 0.28), start, start + ang, 'ac-corner ac-c' + i);
      if (i === o.ext) {
        // 바깥쪽 각: 길게 늘인 밑변과 이웃한 변 사이
        var from = o.ext === 1 ? 0 : start + ang;
        wedge(ui, svg, v, 24, from, from + 180 - ang, 'ac-wedge');
        texts.push([C.polar(v[0], v[1], 42, from + (180 - ang) / 2), '?']);
      } else if (o.labels[i]) {
        texts.push([C.polar(v[0], v[1], Math.min(ang < 45 ? 58 : 46, side * 0.46), start + ang / 2), o.labels[i]]);
      }
    });
    texts.forEach(function (t) {
      ui.text(svg, t[0][0], t[0][1], t[1], /\d/.test(t[1]) ? 'ac-label' : 'ac-label ac-label-q');
    });
    return b.wrap;
  }

  global.AngleDraw = {
    protractor: protractor, angle: angle, placed: placed, clock: clock,
    gather: gather, onLine: onLine, joined: joined, shape: shape
  };
})(typeof window !== 'undefined' ? window : globalThis);
