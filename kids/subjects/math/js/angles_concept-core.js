// 초등 4학년 1학기 각도 탐험관 순수 계산 모듈 (AngleCore): 각의 이름, 부채꼴, 적힌 각대로 꼭짓점 구하기. 문제는 angles_concept-practice.js
// 각은 수학 좌표 기준(0°=오른쪽, 시계 반대 방향으로 커짐). SVG에 그릴 때만 y를 뒤집는다.
(function (global) {
  'use strict';

  var KIND_NAMES = { acute: '예각', right: '직각', obtuse: '둔각' };

  function rad(deg) {
    return deg * Math.PI / 180;
  }

  function round2(v) {
    return Math.round(v * 100) / 100;
  }

  // SVG 점 (y는 아래로 커짐)
  function polar(cx, cy, r, deg) {
    return [round2(cx + r * Math.cos(rad(deg))), round2(cy - r * Math.sin(rad(deg)))];
  }

  // 부채꼴: from°에서 to°까지 시계 반대 방향(SVG sweep 0)
  function wedgePath(cx, cy, r, from, to) {
    var a = polar(cx, cy, r, from);
    var b = polar(cx, cy, r, to);
    var large = to - from > 180 ? 1 : 0;
    return 'M ' + cx + ' ' + cy + ' L ' + a[0] + ' ' + a[1] + ' A ' + r + ' ' + r + ' 0 ' + large + ' 0 ' + b[0] + ' ' + b[1] + ' Z';
  }

  // 각의 종류 (0°·180°·그 밖은 null)
  function kind(deg) {
    if (deg > 0 && deg < 90) return 'acute';
    if (deg === 90) return 'right';
    if (deg > 90 && deg < 180) return 'obtuse';
    return null;
  }

  // 삼각형 꼭짓점 (수학 좌표): 밑변 (0,0)-(1,0), A=왼쪽 아래 각, B=오른쪽 아래 각
  function triPoints(A, B) {
    var C = 180 - A - B;
    var L = Math.sin(rad(B)) / Math.sin(rad(C));
    return [[0, 0], [1, 0], [L * Math.cos(rad(A)), L * Math.sin(rad(A))]];
  }

  // 사각형 꼭짓점 (수학 좌표, 시계 반대 방향): P0 왼쪽 아래, P1 오른쪽 아래, P2 오른쪽 위, P3 왼쪽 위
  // angles = [P0, P1, P2, P3의 각], 밑변 1, 오른쪽 변 s. 나머지 두 변 길이를 풀어 닫는다. 실패하면 null.
  function quadPoints(angles, s) {
    var A = angles[0];
    var B = angles[1];
    var C = angles[2];
    var h1 = 180 - B;
    var h2 = 360 - B - C;
    var h3 = 180 + A;
    var p2 = [1 + s * Math.cos(rad(h1)), s * Math.sin(rad(h1))];
    // p2 + t·e(h2) + u·e(h3) = 0
    var ax = Math.cos(rad(h2));
    var ay = Math.sin(rad(h2));
    var bx = Math.cos(rad(h3));
    var by = Math.sin(rad(h3));
    var det = ax * by - ay * bx;
    if (Math.abs(det) < 1e-9) return null;
    var t = (-p2[0] * by + p2[1] * bx) / det;
    var u = (-ax * p2[1] + ay * p2[0]) / det;
    if (!(t > 0.5 && u > 0.5)) return null;
    var p3 = [p2[0] + t * ax, p2[1] + t * ay];
    return [[0, 0], [1, 0], p2, p3];
  }

  // 꼭짓점 i의 안쪽 각 방향: 다음 꼭짓점 쪽에서 시작해 시계 반대 방향으로 각만큼 (시계 반대 방향 다각형)
  function cornerStart(pts, i) {
    var v = pts[i];
    var n = pts[(i + 1) % pts.length];
    var d = Math.atan2(n[1] - v[1], n[0] - v[0]) * 180 / Math.PI;
    return (d + 360) % 360;
  }

  // 실제 꼭짓점 좌표로 잰 안쪽 각
  function measure(pts, i) {
    var v = pts[i];
    var p = pts[(i + pts.length - 1) % pts.length];
    var n = pts[(i + 1) % pts.length];
    var a1 = Math.atan2(n[1] - v[1], n[0] - v[0]);
    var a2 = Math.atan2(p[1] - v[1], p[0] - v[0]);
    var d = (a2 - a1) * 180 / Math.PI;
    return ((d % 360) + 360) % 360;
  }

  // 수학 좌표 점들을 SVG 상자(w×h, 여백 pad)에 맞춤: y 뒤집기, 가운데 정렬
  function fit(pts, w, h, pad) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    pts.forEach(function (p) {
      minX = Math.min(minX, p[0]);
      maxX = Math.max(maxX, p[0]);
      minY = Math.min(minY, p[1]);
      maxY = Math.max(maxY, p[1]);
    });
    var k = Math.min((w - 2 * pad) / (maxX - minX), (h - 2 * pad) / (maxY - minY));
    var ox = (w - (maxX - minX) * k) / 2;
    var oy = (h - (maxY - minY) * k) / 2;
    return pts.map(function (p) {
      return [round2(ox + (p[0] - minX) * k), round2(h - oy - (p[1] - minY) * k)];
    });
  }

  global.AngleCore = {
    KIND_NAMES: KIND_NAMES,
    polar: polar,
    wedgePath: wedgePath,
    kind: kind,
    triPoints: triPoints,
    quadPoints: quadPoints,
    cornerStart: cornerStart,
    measure: measure,
    fit: fit
  };
})(typeof window !== 'undefined' ? window : globalThis);
