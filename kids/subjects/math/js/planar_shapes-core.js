// 초등 3학년 1학기 평면도형 탐험관 순수 계산 모듈 (PlanarCore): 직각의 수를 정해 도형 만들기, 꼭짓점으로 이름 가리기, 모눈점 고르기
// 좌표는 수학 좌표(y는 위로), 꼭짓점은 시계 반대 방향. 각 재기는 4-1 각도의 AngleCore를 쓴다. 문제는 planar_shapes-practice.js
(function (global) {
  'use strict';

  var A = global.AngleCore;

  function rnd(rng) { return (typeof rng === 'function' ? rng : Math.random)(); }
  function ri(min, max, rng) { return min + Math.floor(rnd(rng) * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function coin(rng) { return ri(0, 1, rng) === 1; }
  function dist(p, q) { return Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1])); }

  // ───────── 꼭짓점만 보고 알아내기 ─────────

  function anglesOf(pts) { return pts.map(function (p, i) { return A.measure(pts, i); }); }
  function isRight(a) { return Math.abs(a - 90) < 0.5; }
  function rightsOf(pts) {
    var out = [];
    anglesOf(pts).forEach(function (a, i) { if (isRight(a)) out.push(i); });
    return out;
  }
  function sidesOf(pts) { return pts.map(function (p, i) { return dist(p, pts[(i + 1) % pts.length]); }); }
  function allSame(sides) {
    var max = Math.max.apply(null, sides);
    return max - Math.min.apply(null, sides) < 0.02 * max;
  }

  // 'rt' 직각삼각형 | 'tri' 그 밖의 삼각형 | 'square' | 'rect'(정사각형은 빼고) | 'other'
  function nameOf(pts) {
    var n = rightsOf(pts).length;
    if (pts.length === 3) return n ? 'rt' : 'tri';
    if (pts.length !== 4 || n < 4) return 'other';
    return allSame(sidesOf(pts)) ? 'square' : 'rect';
  }

  // 눈으로 가를 수 있는 도형인지: 직각이 아닌 각은 15° 넘게 떨어져 있고, 어느 각도 너무 뾰족하거나 펴지지 않았다
  function clear(pts) {
    return anglesOf(pts).every(function (a) { return isRight(a) || (Math.abs(a - 90) >= 15 && a >= 24 && a <= 155); });
  }

  // ───────── 도형 만들기 ─────────

  var TRIS = [[60, 60], [70, 70], [40, 70], [50, 60], [30, 40], [35, 30], [40, 110]];
  var RECTS = [[5, 3], [6, 3], [6, 4], [6, 2.5], [7, 4]];

  // 기울어진 사각형: 네 변만 같은 것과 마주 보는 변만 같은 것
  function slanted(w, side, rng) {
    var a = pick([50, 55, 60, 65, 70], rng) * Math.PI / 180;
    var x = side * Math.cos(a);
    var y = side * Math.sin(a);
    return [[0, 0], [w, 0], [w + x, y], [x, y]];
  }

  var BUILD = {
    rt: function (rng) { return [[0, 0], [ri(3, 6, rng), 0], [0, ri(3, 6, rng)]]; },
    tri: function (rng) {
      var t = pick(TRIS, rng);
      return A.triPoints(t[0], t[1]);
    },
    rect: function (rng) {
      var r = pick(RECTS, rng);
      return [[0, 0], [r[0], 0], [r[0], r[1]], [0, r[1]]];
    },
    square: function () { return [[0, 0], [4, 0], [4, 4], [0, 4]]; },
    rhombus: function (rng) { return slanted(4, 4, rng); },
    para: function (rng) { return slanted(6, 3.5, rng); },
    trap: function (rng) { // 직각이 둘뿐인 사각형
      var a = ri(3, 4, rng);
      var h = ri(3, 4, rng);
      return [[0, 0], [a + ri(2, 3, rng), 0], [a, h], [0, h]];
    },
    house: function (rng) { // 집 모양 오각형: 지붕 꼭대기가 직각일 때도 있다
      var a = pick([4, 6], rng);
      var h = ri(2, 4, rng);
      return [[0, 0], [a, 0], [a, h], [a / 2, h + a / 2 * pick([0.6, 1], rng)], [0, h]];
    },
    cut: function (rng) { // 한 모서리를 자른 직사각형
      var a = ri(4, 6, rng);
      var h = ri(4, 5, rng);
      var c = ri(2, 3, rng);
      return [[0, 0], [a, 0], [a, h - c + 0.5], [a - c, h], [0, h]];
    },
    one: function (rng) { // 직각이 하나뿐인 사각형
      for (;;) {
        var p = [[0, 0], [ri(4, 6, rng), 0], [ri(6, 14, rng) / 2, ri(6, 14, rng) / 2], [0, ri(4, 6, rng)]];
        if (rightsOf(p).length === 1 && clear(p)) return p;
      }
    }
  };

  function flip(pts) { return pts.map(function (p) { return [-p[0], p[1]]; }).reverse(); }
  function spin(pts, deg) {
    var c = Math.cos(deg * Math.PI / 180);
    var s = Math.sin(deg * Math.PI / 180);
    return pts.map(function (p) { return [p[0] * c - p[1] * s, p[0] * s + p[1] * c]; });
  }

  // 돌려 놓는 각: 반듯한 것(0·90·180·270)과 비스듬한 것
  function straight(rng) { return ri(0, 3, rng) * 90; }
  function slope(rng) { return straight(rng) + pick([20, 30, 45, 60, 70], rng); }

  // 도형 하나. deg를 안 주면 반은 반듯하게, 반은 비스듬하게
  function make(name, rng, deg) {
    var pts;
    do { pts = BUILD[name](rng); } while (!clear(pts));
    if (coin(rng)) pts = flip(pts);
    return spin(pts, deg === undefined ? (coin(rng) ? straight(rng) : slope(rng)) : deg);
  }

  // ───────── 모눈점 ─────────

  var GX = 7;
  var GY = 5;
  function inGrid(p) { return p[0] >= 0 && p[0] <= GX && p[1] >= 0 && p[1] <= GY; }
  // 점 v에서 p와 q 쪽으로 벌어진 각 (0~180)
  function angleAt(p, v, q) {
    var a = Math.atan2(p[1] - v[1], p[0] - v[0]) - Math.atan2(q[1] - v[1], q[0] - v[0]);
    a = Math.abs(a * 180 / Math.PI) % 360;
    return a > 180 ? 360 - a : a;
  }
  // 세 점을 이으면 어느 각도 직각에 가깝지 않고 납작하지도 않은 삼각형인가
  function plainTri(p, q, r) {
    return [angleAt(q, p, r), angleAt(p, q, r), angleAt(p, r, q)].every(function (a) { return Math.abs(a - 90) >= 13 && a >= 12; });
  }

  function othersFor(rect, given, answer, rng) {
    var all = [];
    var x, y;
    for (x = 0; x <= GX; x += 1) for (y = 0; y <= GY; y += 1) all.push([x, y]);
    var out = [];
    global.MathSlots.shuffle(all, rng).forEach(function (c) {
      if (out.length === 3 || dist(c, answer) > 2.9 || dist(c, answer) < 1.4) return;
      if (given.some(function (g) { return dist(g, c) < 1.5; }) || out.some(function (o) { return dist(o, c) < 1.4; })) return;
      if (rect || plainTri(given[0], given[1], c)) out.push(c);
    });
    return out.length === 3 ? out : null;
  }

  // 점을 하나 더 골라 도형을 완성한다. rect: 세 꼭짓점이 주어진 직사각형 | 아니면 두 점이 주어진 직각삼각형
  // 돌려줌: { given: 이어 놓은 점들, answer, others: 오답 점 셋 }
  function dots(rect, rng) {
    var unit = ri(1, 3, rng) === 1 ? pick([[1, 1], [2, 1], [1, 2]], rng) : [1, 0];
    for (;;) {
      var m = ri(1, 5, rng) * pick([1, -1], rng);
      var n = ri(1, 5, rng) * pick([1, -1], rng);
      var v = [ri(0, GX, rng), ri(0, GY, rng)];
      var ends = [[v[0] + unit[0] * m, v[1] + unit[1] * m], [v[0] - unit[1] * n, v[1] + unit[0] * n]];
      if (coin(rng)) ends.reverse();
      if (dist(v, ends[0]) < 2 || dist(v, ends[1]) < 2) continue;
      var given = rect ? [ends[0], v, ends[1]] : [v, ends[0]];
      var answer = rect ? [ends[0][0] + ends[1][0] - v[0], ends[0][1] + ends[1][1] - v[1]] : ends[1];
      if (!given.concat([answer]).every(inGrid)) continue;
      var others = othersFor(rect, given, answer, rng);
      if (others) return { given: given, answer: answer, others: others };
    }
  }

  global.PlanarCore = {
    GX: GX, GY: GY, KINDS: Object.keys(BUILD),
    ri: ri, pick: pick, coin: coin, dist: dist,
    anglesOf: anglesOf, rightsOf: rightsOf, sidesOf: sidesOf, allSame: allSame, nameOf: nameOf, angleAt: angleAt,
    make: make, spin: spin, straight: straight, slope: slope, dots: dots
  };
})(typeof window !== 'undefined' ? window : globalThis);
