// 초등 4학년 1학기 평면도형의 이동 탐험관 순수 계산 모듈 (MoveCore): 도형과 칸, 뒤집기·돌리기, 무늬, 전자시계 숫자
// 좌표는 모눈 칸, y는 아래로 커진다. 문제는 shape_movement-practice.js, 명세 docs/math_3-4_move_spec.md §11
(function (global) {
  'use strict';

  // 여덟 모습(돌린 넷, 뒤집어 돌린 넷)이 모두 다르고, 가장 닮은 둘도 넓이의 절반 넘게 다른 도형. 이름은 화면에 나오지 않는다
  var SHAPES = {
    F: [[0, 0], [3, 0], [3, 1], [1, 1], [1, 2], [2, 2], [2, 3], [1, 3], [1, 4], [0, 4]],
    깃발: [[0, 0], [3, 1], [1, 2], [1, 4], [0, 4]],
    직각삼각형: [[0, 0], [2, 4], [0, 4]],
    납작삼각형: [[0, 0], [4, 0], [0, 2]],
    기운사각형: [[0, 0], [1, 0], [3, 4], [0, 4]],
    배: [[0, 3], [1, 3], [1, 0], [3, 3], [4, 3], [3, 4], [1, 4]],
    번개: [[1, 0], [3, 0], [2, 2], [3, 2], [0, 4], [1, 2], [0, 2]],
    ㄴ: [[0, 0], [1, 0], [1, 3], [3, 3], [3, 4], [0, 4]],
    갈고리: [[0, 0], [3, 0], [3, 2], [2, 2], [2, 1], [1, 1], [1, 4], [0, 4]],
    지느러미: [[1, 0], [3, 2], [2, 2], [2, 4], [0, 4], [1, 2]],
    반쪽화살: [[0, 0], [3, 2], [1, 2], [1, 4], [0, 4]],
    P: [[0, 0], [2, 0], [2, 2], [1, 2], [1, 4], [0, 4]],
    열쇠: [[0, 0], [2, 0], [2, 1], [1, 1], [1, 2], [3, 2], [3, 3], [1, 3], [1, 4], [0, 4]]
  };

  // 칠하기 도형: 3×3 칸에서 세 줄과 세 칸을 모두 쓰는 것 (돌려도 모눈에 꼭 맞는다)
  var CELLS = [
    ['###', '#.#', '#..'],
    ['.#.', '###', '#..'],
    ['##.', '###', '#..'],
    ['#.#', '###', '#..'],
    ['.##', '###', '#..']
  ].map(function (rows) {
    var out = [];
    rows.forEach(function (row, y) { row.split('').forEach(function (c, x) { if (c === '#') out.push(y * 3 + x); }); });
    return out;
  });

  // ───────── 움직이기 ─────────
  // 움직임: 'id' 그대로 | 'lr' 좌우 | 'tb' 위아래 | 'r90'·'r180'·'r270' 시계 방향

  function moved(p, op) { // 원점 둘레로 점 하나
    if (op === 'lr') return [-p[0], p[1]];
    if (op === 'tb') return [p[0], -p[1]];
    if (op === 'r90') return [-p[1], p[0]];
    if (op === 'r180') return [-p[0], -p[1]];
    if (op === 'r270') return [p[1], -p[0]];
    if (op === 'id') return [p[0], p[1]];
    throw new Error('모르는 움직임: ' + op);
  }
  function quarter(q) { return ['id', 'r90', 'r180', 'r270'][((q % 4) + 4) % 4]; }

  function bounds(pts) {
    var xs = pts.map(function (p) { return p[0]; });
    var ys = pts.map(function (p) { return p[1]; });
    var x = Math.min.apply(null, xs);
    var y = Math.min.apply(null, ys);
    return { minX: x, minY: y, w: Math.max.apply(null, xs) - x, h: Math.max.apply(null, ys) - y };
  }
  function normalize(pts) { // 왼쪽 위를 (0,0)으로
    var b = bounds(pts);
    return pts.map(function (p) { return [p[0] - b.minX, p[1] - b.minY]; });
  }
  function apply(pts, op) { return normalize(pts.map(function (p) { return moved(p, op); })); }
  // 꼭짓점 집합으로 견준다 (시작점·차례와 무관)
  function key(pts) { return normalize(pts).map(function (p) { return p[0] + ',' + p[1]; }).sort().join(' '); }
  function same(a, b) { return key(a) === key(b); }

  // 여덟 모습 가운데 하나로 놓기
  function facing(pts, k) { return apply(k >= 4 ? apply(pts, 'lr') : pts, quarter(k)); }

  // 3×3 칸의 번호(0~8) 목록을 칸 안에서 움직인다
  function moveCells(cells, op) {
    return cells.map(function (i) {
      var p = moved([i % 3 - 1, Math.floor(i / 3) - 1], op);
      return (p[1] + 1) * 3 + p[0] + 1;
    }).sort(function (a, b) { return a - b; });
  }

  // ───────── 무늬 ─────────
  // 3×3 타일의 돌린 횟수(0~3, 시계 방향 90°씩) = 처음 + a × 줄 + b × 칸. 어느 둘도 타일이 셋 넘게 다르다

  function pattern(s, a, b) {
    var out = [];
    for (var r = 0; r < 3; r += 1) for (var c = 0; c < 3; c += 1) out.push((s + a * r + b * c) % 4);
    return out;
  }
  var PATTERNS = [];
  for (var s = 0; s < 4; s += 1) for (var a = 0; a < 4; a += 1) for (var b = 0; b < 4; b += 1) if (a || b) PATTERNS.push(pattern(s, a, b));

  // ───────── 전자시계 숫자 ─────────

  var FLIP = { 0: '0', 1: '1', 2: '5', 5: '2', 8: '8' };
  var TURN = { 0: '0', 1: '1', 2: '2', 5: '5', 6: '9', 8: '8', 9: '6' };
  // swap: 숫자 모양을 바꿀 표(없으면 그대로), back: 차례를 거꾸로
  function card(text, swap, back) {
    var list = text.split('').map(function (d) { return swap ? swap[d] : d; });
    return (back ? list.reverse() : list).join('');
  }

  global.MoveCore = {
    SHAPES: SHAPES, CELLS: CELLS, PATTERNS: PATTERNS, FLIP: FLIP, TURN: TURN,
    bounds: bounds, normalize: normalize, apply: apply, key: key, same: same, quarter: quarter, facing: facing,
    moveCells: moveCells, pattern: pattern, card: card
  };
})(typeof window !== 'undefined' ? window : globalThis);
