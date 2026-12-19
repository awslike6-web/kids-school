// 5-2 수학 3단원 합동과 대칭: 도형·글자·자르기·문장 자료와 대칭 셈 (SymShapes, 화면 코드 없음 · 시험 대상)
// 그림 하나 = { pts: 꼭짓점(닫힌 도형) } 또는 { strokes: 선분들 }. 좌표는 6칸 안, y는 아래로. 명세 docs/math_5-2_move_spec.md §13
(function (global) {
  'use strict';

  var G = global.CongruenceGeo;
  var TWO_PI = Math.PI * 2;

  // ───────── 셈 도우미 ─────────

  function ri(min, max, rng) { return min + Math.floor((typeof rng === 'function' ? rng : Math.random)() * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function shuffle(list, rng) { return global.MathSlots.shuffle(list, rng); }
  function dist(a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1]); }
  function area(pts) {
    return Math.abs(pts.reduce(function (t, p, i) { var q = pts[(i + 1) % pts.length]; return t + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;
  }
  function turn(p, deg, c) {
    var o = c || [0, 0];
    var t = deg * Math.PI / 180;
    var x = p[0] - o[0];
    var y = p[1] - o[1];
    return [o[0] + x * Math.cos(t) - y * Math.sin(t), o[1] + x * Math.sin(t) + y * Math.cos(t)];
  }
  function sides(pts) { return pts.map(function (p, i) { return dist(p, pts[(i + 1) % pts.length]); }); }
  // 꼭짓점이 또렷한 도형: 뾰족하지도(25°) 펴지지도(180°±15°) 않고 너무 납작하지 않다
  function clean(pts) {
    return area(pts) >= 5 && pts.every(function (p, i) {
      var a = G.angleAt(pts, i);
      return a >= 25 && a <= 335 && Math.abs(a - 180) >= 15;
    });
  }

  function segsOf(fig) {
    if (fig.strokes) return fig.strokes;
    return fig.pts.map(function (p, i) { return [p, fig.pts[(i + 1) % fig.pts.length]]; });
  }
  // 선분 길이로 무게를 준 가운데: 접거나 돌려도 그대로라 대칭축과 대칭의 중심이 꼭 지난다
  function middle(fig) {
    var x = 0;
    var y = 0;
    var w = 0;
    segsOf(fig).forEach(function (s) {
      var d = dist(s[0], s[1]);
      x += (s[0][0] + s[1][0]) / 2 * d;
      y += (s[0][1] + s[1][1]) / 2 * d;
      w += d;
    });
    return [x / w, y / w];
  }
  function near(a, b) { return dist(a, b) < 0.02; }
  function sameAfter(fig, move) {
    var all = segsOf(fig);
    return all.every(function (s) {
      var a = move(s[0]);
      var b = move(s[1]);
      return all.some(function (t) { return (near(a, t[0]) && near(b, t[1])) || (near(a, t[1]) && near(b, t[0])); });
    });
  }
  function flip(p, c, deg) {
    var t = deg * Math.PI / 90;
    var x = p[0] - c[0];
    var y = p[1] - c[1];
    return [c[0] + x * Math.cos(t) + y * Math.sin(t), c[1] + x * Math.sin(t) - y * Math.cos(t)];
  }
  // 대칭축의 기울기(도) 목록. 0 = 가로, 90 = 세로
  function axesOf(fig) {
    var c = middle(fig);
    var out = [];
    for (var d = 0; d < 180; d += 3) {
      if (sameAfter(fig, function (p) { return flip(p, c, d); })) out.push(d);
    }
    return out;
  }
  function isPoint(fig) {
    var c = middle(fig);
    return sameAfter(fig, function (p) { return [2 * c[0] - p[0], 2 * c[1] - p[1]]; });
  }

  // ───────── 대칭을 살피는 도형 (3·5관) ─────────

  function poly(n, r, start) {
    var out = [];
    for (var i = 0; i < n; i += 1) out.push(turn([3 + r, 3], (start || -90) + (360 / n) * i, [3, 3]));
    return out;
  }
  function heart() {
    var out = [];
    for (var i = 0; i < 36; i += 1) {
      var t = (TWO_PI * i) / 36;
      out.push([3 + 0.165 * 16 * Math.pow(Math.sin(t), 3), 2.75 - 0.165 * (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t))]);
    }
    return out;
  }

  // 이름 → 그때그때 크기가 조금씩 다른 도형
  var MAKE = {
    평행사변형: function (r) { var s = ri(1, 2, r); var h = ri(3, 4, r); var y = (6 - h) / 2; var w = ri(3, 4, r); return [[s, y], [s + w, y], [w, y + h], [0, y + h]]; },
    이등변삼각형: function (r) { var w = pick([2, 2, 3], r); var h = w === 3 ? ri(3, 4, r) : ri(4, 5, r); return [[3, 0.5], [3 + w, 0.5 + h], [3 - w, 0.5 + h]]; },
    화살표: function (r) { var w = pick([0.8, 1], r); var h = ri(2, 3, r); return [[3, 0.3], [5.6, 0.3 + h], [3 + w, 0.3 + h], [3 + w, 5.7], [3 - w, 5.7], [3 - w, 0.3 + h], [0.4, 0.3 + h]]; },
    하트: heart,
    연모양: function (r) { var y = ri(1, 2, r); var w = ri(2, 2, r); return [[3, 0.2], [3 + w, 0.2 + y], [3, 5.8], [3 - w, 0.2 + y]]; },
    사다리꼴: function (r) { var a = ri(1, 2, r); var h = ri(3, 4, r); return [[3 - a, 1], [3 + a, 1], [6, 1 + h], [0, 1 + h]]; },
    정삼각형: function () { return poly(3, 3); },
    정사각형: function (r) { return poly(4, 3.4, pick([45, -90], r)); },
    직사각형: function (r) { var h = ri(2, 4, r); return [[0.2, 3 - h / 2], [5.8, 3 - h / 2], [5.8, 3 + h / 2], [0.2, 3 + h / 2]]; },
    마름모: function (r) { var w = pick([1.6, 2], r); return [[3, 0.1], [3 + w, 3], [3, 5.9], [3 - w, 3]]; },
    정오각형: function () { return poly(5, 3); },
    정육각형: function (r) { return poly(6, 3, pick([360, -90], r)); },
    바람개비: function () { return [[3, 3], [3, 0.2], [5, 1.6], [3, 3], [5.8, 3], [4.4, 5], [3, 3], [3, 5.8], [1, 4.4], [3, 3], [0.2, 3], [1.6, 1]]; },
    번개: function (r) { var d = pick([0, 0.5], r); return [[2.5 - d, 0.3], [5, 0.3], [3.6, 2.6], [5 + d, 2.6], [3.5 + d, 5.7], [1, 5.7], [2.4, 3.4], [1 - d, 3.4]]; },
    직각삼각형: function (r) { var w = ri(3, 4, r); return [[1, 0.5], [1, 5.5], [1 + w, 5.5]]; },
    직각사다리꼴: function (r) { var a = ri(2, 3, r); return [[0.5, 1], [0.5 + a, 1], [5.5, 5], [0.5, 5]]; },
    네모꼴: function () { return [[0.5, 1.5], [4, 0.4], [5.6, 4], [1.6, 5.5]]; }
  };
  // 글자는 반듯한 선으로 그린다. 글꼴에 따라 답이 바뀌는 ㄱ · ㄴ · ㅅ · L은 쓰지 않는다 (§13-3)
  var A = [1, 0.5];
  var B = [5, 0.5];
  var C = [5, 5.5];
  var D = [1, 5.5];
  var L = [1, 3];
  var R = [5, 3];
  var T = [3, 0.5];
  var U = [3, 5.5];
  var LETTERS = {
    ㄷ: [[A, B], [A, D], [D, C]],
    ㄹ: [[A, B], [B, R], [R, L], [L, D], [D, C]],
    ㅁ: [[A, B], [B, C], [C, D], [D, A]],
    ㅂ: [[A, D], [B, C], [L, R], [D, C]],
    ㅋ: [[A, B], [B, C], [L, R]],
    ㅌ: [[A, B], [L, R], [D, C], [A, D]],
    ㅍ: [[A, B], [D, C], [[2.2, 0.5], [2.2, 5.5]], [[3.8, 0.5], [3.8, 5.5]]],
    A: [[T, D], [T, C], [[1.8, 3.5], [4.2, 3.5]]],
    E: [[A, B], [L, R], [D, C], [A, D]],
    F: [[A, B], [L, R], [A, D]],
    H: [[A, D], [B, C], [L, R]],
    M: [[A, D], [B, C], [A, [3, 3.6]], [B, [3, 3.6]]],
    N: [[A, D], [B, C], [A, C]],
    S: [[A, B], [A, L], [L, R], [R, C], [D, C]],
    T: [[A, B], [T, U]],
    X: [[A, C], [B, D]],
    Z: [[A, B], [B, D], [D, C]]
  };

  function figure(name, rng) {
    if (LETTERS[name]) return { name: name, strokes: LETTERS[name] };
    return { name: name, pts: MAKE[name](rng) };
  }
  function quarter(fig, n) { // 90°씩 돌려 세운 그림 (대칭은 그대로)
    if (!n) return fig;
    return { name: fig.name, pts: fig.pts.map(function (p) { return turn(p, 90 * n, [3, 3]); }) };
  }

  // 대칭에 따라 나눈 이름 (시험이 그림에서 다시 셈해 견준다)
  var GROUPS = {
    both: ['정사각형', '직사각형', '마름모', '정육각형', 'ㅁ', 'ㅍ', 'H', 'X'],
    line: ['이등변삼각형', '정삼각형', '하트', '화살표', '연모양', '사다리꼴', '정오각형', 'ㄷ', 'ㅂ', 'ㅌ', 'A', 'E', 'M', 'T'],
    point: ['평행사변형', '바람개비', '번개', 'ㄹ', 'N', 'S', 'Z'],
    none: ['직각삼각형', '직각사다리꼴', '네모꼴', 'ㅋ', 'F']
  };
  // 대칭축의 수를 묻는 도형 (이름을 말해 준다)
  var COUNTS = { 0: ['평행사변형'], 1: ['이등변삼각형', '화살표', '하트'], 2: ['직사각형', '마름모'], 3: ['정삼각형'], 4: ['정사각형'], 5: ['정오각형'], 6: ['정육각형'] };

  // ───────── 1관 합동 (모눈 위, 4칸 안) ─────────

  // 어느 쪽으로도 대칭이 아닌 밑그림. even: 변이 모두 짝수 칸이라 1.5배로 키워도 모눈에 맞는다
  var BASES = [
    { pts: [[0, 0], [0, 4], [3, 4]] },
    { pts: [[0, 0], [2, 0], [4, 3], [0, 3]] },
    { pts: [[0, 0], [3, 0], [3, 1], [1, 1], [1, 4], [0, 4]] },
    { pts: [[0, 0], [4, 1], [3, 4]] },
    { pts: [[0, 1], [3, 0], [4, 3], [0, 4]] },
    { pts: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 3], [0, 3]] },
    { pts: [[0, 0], [2, 0], [4, 4], [0, 4]], even: true },
    { pts: [[0, 0], [0, 4], [2, 4]], even: true },
    { pts: [[0, 0], [4, 0], [2, 4], [0, 2]], even: true }
  ];

  // 점선을 따라 자르기: cut은 테두리 위의 두 점. good = 두 조각이 합동
  var CUTS = [
    { good: true, pts: [[0, 0], [5, 0], [5, 3], [0, 3]], cut: [[0, 0], [5, 3]] },
    { good: true, pts: [[0, 0], [5, 0], [5, 3], [0, 3]], cut: [[2, 0], [3, 3]] },
    { good: true, pts: [[1, 0], [5, 0], [4, 3], [0, 3]], cut: [[1, 0], [4, 3]] },
    { good: true, pts: [[2, 0], [6, 0], [4, 3], [0, 3]], cut: [[6, 0], [0, 3]] },
    { good: true, pts: [[1, 0], [5, 0], [6, 4], [0, 4]], cut: [[3, 0], [3, 4]] },
    { good: true, pts: [[2, 0], [4, 2], [2, 6], [0, 2]], cut: [[2, 0], [2, 6]] },
    { good: true, pts: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]], cut: [[0, 0], [2, 2]] },
    { good: true, pts: [[0, 0], [4, 0], [4, 4], [0, 4]], cut: [[1, 0], [3, 4]] },
    { good: false, pts: [[0, 0], [5, 0], [5, 3], [0, 3]], cut: [[2, 0], [4, 3]] },
    { good: false, pts: [[1, 0], [5, 0], [6, 4], [0, 4]], cut: [[1, 0], [6, 4]] },
    { good: false, pts: [[2, 0], [4, 2], [2, 6], [0, 2]], cut: [[0, 2], [4, 2]] },
    { good: false, pts: [[0, 0], [4, 0], [4, 2], [2, 2], [2, 4], [0, 4]], cut: [[0, 2], [2, 2]] },
    { good: false, pts: [[1, 0], [5, 0], [4, 3], [0, 3]], cut: [[3, 0], [3, 3]] },
    { good: false, pts: [[0, 0], [3, 0], [5, 4], [0, 4]], cut: [[0, 0], [5, 4]] },
    { good: false, pts: [[0, 0], [4, 0], [4, 4], [0, 4]], cut: [[1, 0], [4, 4]] },
    { good: false, pts: [[2, 0], [5, 4], [0, 4]], cut: [[2, 0], [2, 4]] }
  ];

  var SAY_YES = [
    ['뒤집어서 완전히 겹치는 두 도형도 합동이에요.', '돌리거나 뒤집어도 모양과 크기는 그대로예요. 그래서 합동이에요.'],
    ['합동인 두 도형은 넓이가 같아요.', '완전히 겹치니까 넓이도 같아요.'],
    ['합동인 두 도형은 둘레가 같아요.', '대응변의 길이가 모두 같으니까 둘레도 같아요.'],
    ['한 변의 길이가 같은 두 정사각형은 합동이에요.', '정사각형은 네 변이 모두 같아서, 한 변만 같아도 완전히 겹쳐요.'],
    ['합동인 두 도형은 대응각의 크기가 서로 같아요.', '포개었을 때 겹치는 각이라 크기가 같아요.'],
    ['원 두 개의 반지름이 같으면 합동이에요.', '원은 모양이 모두 같아서, 반지름이 같으면 완전히 겹쳐요.']
  ];
  var SAY_NO = [
    ['모양이 같으면 크기가 달라도 합동이에요.', '크기가 다르면 완전히 겹치지 않아요. 모양과 크기가 모두 같아야 해요.'],
    ['넓이가 같은 두 도형은 모두 합동이에요.', '가로 6, 세로 2인 직사각형과 가로 4, 세로 3인 직사각형은 넓이가 같지만 겹치지 않아요.'],
    ['돌려야 겹치는 두 도형은 합동이 아니에요.', '돌려도 모양과 크기는 그대로예요. 겹치기만 하면 합동이에요.'],
    ['둘레가 같은 두 사각형은 모두 합동이에요.', '둘레가 같아도 길쭉한 것과 네모난 것은 겹치지 않아요.'],
    ['합동인 두 도형은 색깔도 같아야 해요.', '색깔은 상관없어요. 모양과 크기만 같으면 합동이에요.'],
    ['세 각의 크기가 같은 두 삼각형은 모두 합동이에요.', '각이 모두 같아도 크기가 다를 수 있어요. 그러면 겹치지 않아요.']
  ];

  // 선분으로 자른 두 조각
  function split(pts, cut) {
    var walk = [];
    pts.forEach(function (p, i) {
      var q = pts[(i + 1) % pts.length];
      walk.push(p);
      cut.forEach(function (c) {
        if (!near(c, p) && !near(c, q) && Math.abs(dist(p, c) + dist(c, q) - dist(p, q)) < 1e-6) walk.push(c);
      });
    });
    var at = cut.map(function (c) { return walk.findIndex(function (p) { return near(p, c); }); }).sort(function (a, b) { return a - b; });
    return [walk.slice(at[0], at[1] + 1), walk.slice(at[1]).concat(walk.slice(0, at[0] + 1))];
  }

  // ───────── 2관 짝이 하나뿐인 도형 ─────────

  // 다른 짝으로 맞추었을 때 가장 작은 어긋남 (평균 변 길이에 견준 값). 18%보다 작으면 눈으로 가릴 수 없다
  function apart(pts) {
    var n = pts.length;
    var mean = sides(pts).reduce(function (a, b) { return a + b; }, 0) / n;
    var best = Infinity;
    [1, -1].forEach(function (dir) {
      for (var o = dir === 1 ? 1 : 0; o < n; o += 1) {
        var worst = 0;
        for (var i = 0; i < n; i += 1) {
          for (var j = i + 1; j < n; j += 1) {
            var a = (((dir * i + o) % n) + n) % n;
            var b = (((dir * j + o) % n) + n) % n;
            worst = Math.max(worst, Math.abs(dist(pts[i], pts[j]) - dist(pts[a], pts[b])));
          }
        }
        best = Math.min(best, worst / mean);
      }
    });
    return best;
  }

  // ───────── 이름 ─────────

  // ───────── 글자 놓을 자리 (그림 부품과 문제 부품이 함께 쓴다) ─────────

  function unit(a, b) { var d = dist(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; }
  function inside(pts, p) {
    var hit = false;
    for (var i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) {
      if ((pts[i][1] > p[1]) !== (pts[j][1] > p[1]) && p[0] < ((pts[j][0] - pts[i][0]) * (p[1] - pts[i][1])) / (pts[j][1] - pts[i][1]) + pts[i][0]) hit = !hit;
    }
    return hit;
  }
  // 꼭짓점 i에서 안쪽(1)·바깥쪽(-1)으로 gap만큼 간 곳
  function offCorner(px, i, gap, side) {
    var n = px.length;
    var a = unit(px[i], px[(i - 1 + n) % n]);
    var b = unit(px[i], px[(i + 1) % n]);
    var v = [a[0] + b[0], a[1] + b[1]];
    var len = Math.hypot(v[0], v[1]);
    if (len < 0.05) { v = [-b[1], b[0]]; len = 1; }
    v = [v[0] / len, v[1] / len];
    var s = inside(px, [px[i][0] + v[0] * 2, px[i][1] + v[1] * 2]) ? side : -side;
    return [px[i][0] + v[0] * gap * s, px[i][1] + v[1] * gap * s];
  }
  // 각의 값을 적는 깊이: 뾰족할수록 안쪽 깊이
  function angleDepth(px, i) { return Math.max(27, Math.min(46, 15 / Math.sin(G.angleAt(px, i) * Math.PI / 360))); }
  // w×h 자리에 그렸을 때 꼭짓점 at의 각 값들이 서로 겹치지 않고 도형 안에 들어오는가. mate: 같은 배율로 나란히 그릴 도형
  function anglesFit(pts, at, w, h, mate) {
    function scale(list) {
      var span = [0, 1].map(function (k) { var v = list.map(function (p) { return p[k]; }); return Math.max.apply(null, v) - Math.min.apply(null, v); });
      return Math.min(w / span[0], h / span[1]);
    }
    var k = Math.min(scale(pts), scale(mate || pts));
    var px = pts.map(function (p) { return [p[0] * k, p[1] * k]; });
    var spots = at.map(function (i) { return offCorner(px, i, angleDepth(px, i), 1); });
    return spots.every(function (a, i) {
      return inside(px, a) && spots.every(function (b, j) { return i === j || Math.abs(a[0] - b[0]) >= 36 || Math.abs(a[1] - b[1]) >= 16; });
    });
  }

  function labels(n, from) { return G.LABELS.slice(from || 0, (from || 0) + n); }
  function sideName(lab, i, back) {
    var a = lab[i];
    var b = lab[(i + 1) % lab.length];
    return '변 ' + (back ? b + a : a + b);
  }
  function angleName(lab, i, back) {
    var n = lab.length;
    var a = lab[(i - 1 + n) % n];
    var b = lab[(i + 1) % n];
    return '각 ' + (back ? b + lab[i] + a : a + lab[i] + b);
  }

  global.SymShapes = {
    ri: ri, pick: pick, shuffle: shuffle, dist: dist, area: area, turn: turn, sides: sides, clean: clean,
    segsOf: segsOf, middle: middle, flip: flip, axesOf: axesOf, isPoint: isPoint,
    figure: figure, quarter: quarter, GROUPS: GROUPS, COUNTS: COUNTS,
    BASES: BASES, CUTS: CUTS, SAY_YES: SAY_YES, SAY_NO: SAY_NO, split: split, apart: apart,
    inside: inside, offCorner: offCorner, angleDepth: angleDepth, anglesFit: anglesFit,
    labels: labels, sideName: sideName, angleName: angleName
  };
})(typeof window !== 'undefined' ? window : globalThis);
