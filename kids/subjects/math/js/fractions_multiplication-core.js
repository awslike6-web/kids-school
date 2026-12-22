// 5-2 수학 2단원 분수의 곱셈: 연습 문제·보기·힌트 (FracMulCore, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_fracmul_spec.md. 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, pic? }
(function (global) {
  'use strict';

  var S = global.MathSlots;
  var FC = global.FractionCore;
  var FR = global.FracReduceCore;
  var gcd = FR.gcd;
  var PREFIX = 'fracmul';

  function rnd(rng) { return typeof rng === 'function' ? rng() : Math.random(); }
  function ri(lo, hi, rng) { return lo + Math.floor(rnd(rng) * (hi - lo + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function ye(n) { return josa(n, 'eul') === n + '을' ? n + '이에요' : n + '예요'; }

  // n/d를 기약분수·대분수 글자로 ("2와 1/3", "3/4", "5")
  function tok(n, d) { return FC.token(FR.simplify({ w: 0, n: n, d: d })); }
  function mixed(w, n, d) { return FC.token({ w: w, n: n, d: d }); }
  // 분수 글자 뒤 조사: 마지막에 읽는 분자에 맞춘다
  function jf(text, type) { return global.MathExplorer.josaFrac(text, type); }

  // 조건에 맞을 때까지 다시 뽑는다 (모든 조건은 답이 넉넉해 금방 끝난다)
  function until(make, ok) {
    for (;;) { var x = make(); if (ok(x)) return x; }
  }
  // 분모 d인 기약 진분수의 분자
  function top(d, rng) { return until(function () { return ri(1, d - 1, rng); }, function (n) { return gcd(n, d) === 1; }); }

  // ───────── 보기 고르기: 정답 자리(작은·가운데·큰)를 고르게 (공용 MathSlots) ─────────

  // 분수로 답하는 문제. ans = [분자, 분모], cands = [[분자, 분모, 실수 이름]]. 크기가 같은 보기는 뺀다
  function asFrac(p, ans, cands, unit, rng) {
    var g = gcd(ans[0], ans[1]);
    var D = ans[1] / g;
    cands = cands.filter(function (c) { return c[0] > 0 && c[1] / gcd(c[0], c[1]) <= 72; });
    cands.forEach(function (c) { D = FR.lcm(D, c[1]); });
    function fmt(v) { return tok(v, D) + (unit || ''); }
    return asNumber(p, ans[0] * D / ans[1], cands.map(function (c) { return [c[0] * D / c[1], c[2]]; }), D * g / ans[1], fmt, rng);
  }

  // 수 하나로 답하는 문제. cands = [[값, 실수 이름]]
  function asNumber(p, ans, cands, step, fmt, rng) {
    var seen = {};
    seen[ans] = true;
    p.answerValue = ans;
    p.cands = cands.filter(function (c) {
      if (!(c[0] > 0) || seen[c[0]]) return false;
      seen[c[0]] = true;
      return true;
    }).map(function (c) { return { value: c[0], text: fmt(c[0]), mistake: c[1] }; });
    p.step = step;
    p.answerText = fmt(ans);
    p.wrongs = S.toChoices(S.pickNum(p, rng, fmt), null).map(function (c) { return { token: c.text, mistake: c.mistake }; });
    delete p.answerValue; delete p.cands; delete p.step;
    return p;
  }

  // 「8과 2를 2로 나누면 4와 1이에요.」 나눌 수 없으면 빈 글
  function cutText(a, b) {
    var g = gcd(a, b);
    if (g === 1) return '';
    return josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' ' + josa(g, 'ro') + ' 나누면 ' + josa(a / g, 'gwa') + ' ' + ye(b / g) + '. ';
  }

  // ───────── 1·2관 진분수 × 자연수 ─────────

  function natCands(n, d, m) {
    return [[n, d * m, 'den'], [n, d, 'den'], [n + m, d, 'add'], [n * m + n, d, 'more'], [n * m - n, d, 'more']];
  }
  function natExplain(n, d, m) {
    var g = gcd(m, d);
    return (g > 1 ? cutText(d, m) : '분모 ' + josa(d, 'eun') + ' 그대로 두고 분자에만 ' + josa(m, 'eul') + ' 곱해요. ') + n + '/' + d + ' × ' + m + ' = ' + tok(n * m, d);
  }

  // over: 1보다 큰 답(2관), cut: 약분이 되는 문제
  function natCase(over, cut, rng) {
    return until(function () {
      var d = over ? ri(3, 9, rng) : ri(4, 12, rng);
      return { d: d, n: top(d, rng), m: ri(2, 5, rng) };
    }, function (x) {
      return (over ? x.n * x.m > x.d && x.n * x.m % x.d !== 0 : x.n * x.m < x.d) && (cut === null || (gcd(x.m, x.d) > 1) === cut);
    });
  }
  function makeNat(kind, over, cut, rng) {
    var x = natCase(over, cut, rng);
    return asFrac({
      kind: kind,
      question: x.n + '/' + x.d + ' × ' + josa(x.m, 'eul') + ' 계산하면?',
      explain: natExplain(x.n, x.d, x.m),
      pic: { type: over ? 'jump' : 'pizza', n: x.n, d: x.d, m: x.m }
    }, [x.n * x.m, x.d], natCands(x.n, x.d, x.m), '', rng);
  }

  var CUPS = [
    { unit: ' L', say: function (f, m) { return '한 컵에 우유가 ' + f + ' L씩 들어 있어요. ' + m + '컵이면 모두 몇 L일까요?'; } },
    { unit: ' m', say: function (f, m) { return '한 명에게 끈을 ' + f + ' m씩 나누어 줘요. ' + m + '명이면 끈은 모두 몇 m일까요?'; } },
    { unit: ' kg', say: function (f, m) { return '한 봉지에 밀가루가 ' + f + ' kg씩 들어 있어요. ' + m + '봉지면 모두 몇 kg일까요?'; } }
  ];
  function makeCup(rng) {
    var x = natCase(false, null, rng);
    var c = pick(CUPS, rng);
    return asFrac({
      kind: 'cup',
      question: c.say(x.n + '/' + x.d, x.m),
      explain: natExplain(x.n, x.d, x.m),
      pic: { type: 'pizza', n: x.n, d: x.d, m: x.m }
    }, [x.n * x.m, x.d], natCands(x.n, x.d, x.m), c.unit, rng);
  }

  // 가분수 → 대분수
  function makeOut(rng) {
    var x = until(function () { var d = ri(3, 9, rng); return { d: d, n: ri(d + 1, d * 4 - 1, rng) }; }, function (v) { return gcd(v.n, v.d) === 1; });
    var w = Math.floor(x.n / x.d);
    var r = x.n % x.d;
    var f = x.n + '/' + x.d;
    return asFrac({
      kind: 'out',
      question: '가분수 ' + jf(f, 'eul') + ' 대분수로 바꾸면?',
      explain: josa(x.n, 'eul') + ' ' + josa(x.d, 'ro') + ' 나누면 몫은 ' + w + ', 나머지는 ' + ye(r) + '. ' + f + ' = ' + mixed(w, r, x.d)
    }, [x.n, x.d], [[r * x.d + w, x.d, w < x.d ? 'swap' : 'count'], [(w + 1) * x.d + r, x.d, 'count'], [(w - 1) * x.d + r, x.d, 'count']].filter(function (c) { return c[0] > x.d; }), '', rng);
  }

  // ───────── 3관 대분수 × 자연수 ─────────

  function mixedCase(rng) { var d = ri(3, 7, rng); return { w: ri(1, 3, rng), d: d, n: top(d, rng), m: ri(2, 4, rng) }; }

  // 대분수 → 가분수: 분모를 그대로 둔 글자로 보인다
  function makeHelmet(rng) {
    var x = mixedCase(rng);
    var ans = x.w * x.d + x.n;
    var f = mixed(x.w, x.n, x.d);
    return asNumber({
      kind: 'helmet',
      question: '대분수 ' + jf(f, 'eul') + ' 가분수로 바꾸면?',
      explain: josa(x.w, 'eun') + ' 1/' + x.d + '이 ' + x.w * x.d + '개, 거기에 ' + x.n + '개를 더하면 ' + ans + '개예요. ' + f + ' = ' + ans + '/' + x.d
    }, ans, [[x.w + x.n, 'plus'], [x.w * x.d, 'left'], [x.w * x.n + x.d, 'swap'], [x.w * (x.d + x.n), 'swap'], [(x.w + 1) * x.d + x.n, 'more']].filter(function (c) { return c[0] >= x.d; }), 1, function (v) { return v + '/' + x.d; }, rng);
  }

  function mixedNatExplain(x) {
    var imp = x.w * x.d + x.n;
    return '가분수로 바꾸면 ' + mixed(x.w, x.n, x.d) + ' = ' + imp + '/' + x.d + '. ' + cutText(x.d, x.m) + imp + '/' + x.d + ' × ' + x.m + ' = ' + tok(imp * x.m, x.d);
  }
  function mixedNatCands(x) {
    var imp = x.w * x.d + x.n;
    return [[x.w * x.m * x.d + x.n, x.d, 'whole'], [x.w * x.d + x.n * x.m, x.d, 'part'], [imp + x.m * x.d, x.d, 'add'], [x.w * x.m, 1, 'whole'], [imp * (x.m + 1), x.d, 'more']];
  }
  function makeMixedNat(rng) {
    var x = mixedCase(rng);
    return asFrac({
      kind: 'mixnat',
      question: mixed(x.w, x.n, x.d) + ' × ' + josa(x.m, 'eul') + ' 계산하면?',
      explain: mixedNatExplain(x),
      pic: { type: 'jars', w: x.w, n: x.n, d: x.d, m: x.m }
    }, [(x.w * x.d + x.n) * x.m, x.d], mixedNatCands(x), '', rng);
  }
  function makeBottle(rng) {
    var x = mixedCase(rng);
    var c = pick([
      { unit: ' L', say: '한 병에 주스가 ', tail: ' L씩 들어 있어요. ' + x.m + '병이면 모두 몇 L일까요?' },
      { unit: ' km', say: '하루에 ', tail: ' km씩 걸어요. ' + x.m + '일 동안 걸으면 모두 몇 km일까요?' }
    ], rng);
    return asFrac({
      kind: 'bottle',
      question: c.say + mixed(x.w, x.n, x.d) + c.tail,
      explain: mixedNatExplain(x),
      pic: { type: 'jars', w: x.w, n: x.n, d: x.d, m: x.m }
    }, [(x.w * x.d + x.n) * x.m, x.d], mixedNatCands(x), c.unit, rng);
  }

  // ───────── 4관 자연수 × 진분수 ─────────

  function yarnCase(whole, rng) {
    if (whole) { var d = ri(3, 8, rng); return { d: d, n: top(d, rng), N: d * ri(2, 6, rng) }; }
    return until(function () { var b = ri(3, 9, rng); return { d: b, n: top(b, rng), N: ri(2, 9, rng) }; }, function (x) { return x.N % x.d !== 0; });
  }
  function yarnCands(x) {
    return [[x.N, x.d, 'one'], [x.N * x.d + x.n, x.d, 'add'], [x.n, x.d * x.N, 'den'], [x.N * (x.d - x.n), x.d, 'rest'], [x.N * (x.n + 1), x.d, 'more']];
  }
  function yarnExplain(x) {
    var k = x.N / x.d;
    if (k % 1 === 0) return josa(x.N, 'eul') + ' ' + josa(x.d, 'ro') + ' 나누면 ' + ye(k) + '. 그것을 ' + x.n + '번 모으면 ' + k + ' × ' + x.n + ' = ' + k * x.n;
    return (cutText(x.N, x.d) || '자연수와 분자를 곱해요. ') + x.N + ' × ' + x.n + '/' + x.d + ' = ' + tok(x.N * x.n, x.d);
  }

  function makeNatCut(rng) {
    var x = yarnCase(true, rng);
    var k = x.N / x.d;
    return asNumber({
      kind: 'natcut',
      question: x.N + ' × ' + x.n + '/' + x.d + '에서 ' + josa(x.N, 'gwa') + ' 분모 ' + josa(x.d, 'eul') + ' 같은 수 ' + josa(x.d, 'ro') + ' 나누어요. ' + josa(x.N, 'eun') + ' 몇이 될까요?',
      explain: x.N + ' ÷ ' + x.d + ' = ' + k + '. 분모는 1이 되어서 ' + k + ' × ' + x.n + ' = ' + k * x.n
    }, k, [[x.N - x.d, 'minus'], [x.d, 'same'], [x.N, 'same'], [k * x.n, 'far'], [k - 1, 'near'], [k + 1, 'near']], 1, String, rng);
  }
  function makeNatFrac(rng) {
    var x = yarnCase(rnd(rng) < 0.5, rng);
    return asFrac({
      kind: 'natfrac',
      question: x.N + ' × ' + jf(x.n + '/' + x.d, 'eul') + ' 계산하면?',
      explain: yarnExplain(x),
      pic: { type: 'yarn', N: x.N, n: x.n, d: x.d }
    }, [x.N * x.n, x.d], yarnCands(x), '', rng);
  }
  function makeYarn(rng) {
    var x = yarnCase(true, rng);
    var f = x.n + '/' + x.d;
    var c = pick([
      { unit: ' m', q: '길이가 ' + x.N + ' m인 털실의 ' + jf(f, 'eul') + ' 썼어요. 쓴 털실은 몇 m일까요?' },
      { unit: '개', q: '사탕 ' + x.N + '개의 ' + jf(f, 'eul') + ' 친구에게 주었어요. 준 사탕은 몇 개일까요?' },
      { unit: '쪽', q: x.N + '쪽짜리 책의 ' + jf(f, 'eul') + ' 읽었어요. 읽은 쪽은 몇 쪽일까요?' }
    ], rng);
    return asNumber({
      kind: 'yarn',
      question: c.q,
      explain: yarnExplain(x) + c.unit,
      pic: { type: 'yarn', N: x.N, n: x.n, d: x.d }
    }, x.N / x.d * x.n, [[x.N / x.d, 'one'], [x.N / x.d * (x.d - x.n), 'rest'], [x.N - x.n, 'minus'], [x.N - x.d, 'minus'], [x.N / x.d * (x.n + 1), 'more']], 1, function (v) { return v + c.unit; }, rng);
  }

  // ───────── 5관 분수의 분수 (겹친 넓이) ─────────

  function gridExplain(x, a, y, b) {
    return '전체는 ' + a + ' × ' + b + ' = ' + a * b + '칸, 겹친 곳은 ' + x + ' × ' + y + ' = ' + x * y + '칸이에요. ' + x + '/' + a + ' × ' + y + '/' + b + ' = ' + tok(x * y, a * b);
  }
  function gridCands(x, a, y, b) {
    return [[x + y, a + b, 'add'], [x * y, a + b, 'add'], [x * y, a * (b + 1), 'count'], [x * y, (a + 1) * b, 'count'], [x, a, 'one'], [y, b, 'one'], [x * y + 1, a * b, 'count']];
  }
  function makeWindow(rng) {
    var v = until(function () { var a = ri(2, 5, rng); var b = ri(2, 5, rng); return { a: a, b: b, x: top(a, rng), y: top(b, rng) }; },
      function (g) { return gcd(g.x * g.y, g.a * g.b) === 1; });
    return asFrac({
      kind: 'window',
      question: '두 빛이 겹친 초록색 칸은 창문 전체의 얼마일까요?',
      explain: gridExplain(v.x, v.a, v.y, v.b),
      pic: { type: 'window', first: true, a: v.a, x: v.x, b: v.b, y: v.y }
    }, [v.x * v.y, v.a * v.b], gridCands(v.x, v.a, v.y, v.b), '', rng);
  }
  function makeUnit(rng) {
    var a = ri(2, 9, rng);
    var b = ri(2, 9, rng);
    return asFrac({
      kind: 'unit',
      question: '1/' + a + ' × 1/' + b + '을 계산하면?',
      explain: '분모끼리 곱하면 ' + a + ' × ' + b + ' = ' + a * b + ', 분자끼리 곱하면 1이에요. 1/' + a + ' × 1/' + b + ' = 1/' + a * b,
      pic: a < 7 && b < 7 ? { type: 'window', a: a, x: 1, b: b, y: 1 } : undefined
    }, [1, a * b], gridCands(1, a, 1, b), '', rng);
  }
  function makePiece(rng) {
    var a = ri(2, 5, rng);
    var b = ri(2, 5, rng);
    var q = pick([
      '피자의 1/' + a + '이 남았어요. 남은 피자의 1/' + b + '을 먹었어요. 먹은 피자는 피자 한 판의 얼마일까요?',
      '밭의 1/' + a + '에 채소를 심었어요. 그중 1/' + b + '은 상추예요. 상추를 심은 곳은 밭 전체의 얼마일까요?'
    ], rng);
    return asFrac({
      kind: 'piece',
      question: q,
      explain: '1/' + a + '의 1/' + b + '은 전체를 ' + a + ' × ' + b + ' = ' + a * b + '칸으로 나눈 것 중 1칸이에요. 답은 1/' + a * b,
      pic: { type: 'window', a: a, x: 1, b: b, y: 1 }
    }, [1, a * b], gridCands(1, a, 1, b), '', rng);
  }

  // ───────── 6관 약분하고 곱하기 ─────────

  function crossCase(rng) {
    return until(function () { var a = ri(3, 9, rng); var b = ri(3, 9, rng); return { a: a, n: top(a, rng), b: b, m: top(b, rng) }; },
      function (x) { return gcd(x.a, x.m) > 1; });
  }
  function crossExplain(n, a, m, b) {
    return cutText(a, m) + cutText(b, n) + n + '/' + a + ' × ' + m + '/' + b + ' = ' + tok(n * m, a * b);
  }
  function makeCut(rng) {
    var x = until(function () { return crossCase(rng); }, function (c) { return c.m % c.a !== 0; }); // 나눈 답이 1인 것은 뺀다
    var g = gcd(x.a, x.m);
    return asNumber({
      kind: 'cut',
      question: x.n + '/' + x.a + ' × ' + x.m + '/' + x.b + '에서 분모 ' + josa(x.a, 'gwa') + ' 분자 ' + josa(x.m, 'eul') + ' ' + josa(g, 'ro') + ' 나누어요. 분모 ' + josa(x.a, 'eun') + ' 몇이 될까요?',
      explain: x.a + ' ÷ ' + g + ' = ' + x.a / g + '. 분자 ' + x.m + '도 ' + josa(g, 'ro') + ' 나누면 ' + ye(x.m / g) + '.'
    }, x.a / g, [[x.a - g, 'minus'], [x.a, 'same'], [g, 'same'], [x.m / g, 'other'], [x.a / g - 1, 'near'], [x.a / g + 1, 'near']], 1, String, rng);
  }
  function makeCross(rng) {
    var x = crossCase(rng);
    var N = x.n * x.m;
    var D = x.a * x.b;
    var g = gcd(x.a, x.m);
    return asFrac({
      kind: 'cross',
      question: x.n + '/' + x.a + ' × ' + jf(x.m + '/' + x.b, 'eul') + ' 계산하면?',
      explain: crossExplain(x.n, x.a, x.m, x.b),
      pic: { type: 'cut', n: x.n, a: x.a, m: x.m, b: x.b }
    }, [N, D], [[N * g, D, 'half'], [N, D * g, 'half'], [x.n + x.m, x.a + x.b, 'add'], [N, x.a + x.b, 'add'], [N - gcd(N, D), D, 'count']], '', rng);
  }
  function makeMixed(rng) {
    var x = until(function () { var a = ri(2, 6, rng); var b = ri(2, 6, rng); return { a: a, b: b, v: ri(1, 2, rng), w: ri(1, 2, rng), n: top(a, rng), m: top(b, rng) }; }, function (t) {
      return gcd(t.v * t.a + t.n, t.b) * gcd(t.w * t.b + t.m, t.a) > 1;
    });
    var p = x.v * x.a + x.n;
    var q = x.w * x.b + x.m;
    var D = x.a * x.b;
    return asFrac({
      kind: 'mixed',
      question: mixed(x.v, x.n, x.a) + ' × ' + jf(mixed(x.w, x.m, x.b), 'eul') + ' 계산하면?',
      explain: '가분수로 바꾸면 ' + p + '/' + x.a + ' × ' + q + '/' + x.b + '. ' + crossExplain(p, x.a, q, x.b),
      pic: { type: 'cut', n: p, a: x.a, m: q, b: x.b }
    }, [p * q, D], [[x.v * x.w * D + x.n * x.m, D, 'whole'], [p * x.b + q * x.a, D, 'add'], [x.v * x.w, 1, 'whole'], [p * q + D, D, 'count']], '', rng);
  }

  // ───────── 한 판·힌트 ─────────

  function makeRound(num, rng) {
    if (num === 1) return [makeNat('nat', false, false, rng), makeNat('natred', false, true, rng), makeCup(rng)];
    if (num === 2) return [makeOut(rng), makeNat('over', true, false, rng), makeNat('overred', true, true, rng)];
    if (num === 3) return [makeHelmet(rng), makeMixedNat(rng), makeBottle(rng)];
    if (num === 4) return [makeNatCut(rng), makeNatFrac(rng), makeYarn(rng)];
    if (num === 5) return [makeWindow(rng), makeUnit(rng), makePiece(rng)];
    return [makeCut(rng), makeCross(rng), makeMixed(rng)];
  }

  var AGAIN = '한 단계씩 다시 계산해 봐요.';
  var NAT = { den: '분모는 조각의 크기예요. 조각의 크기가 바뀔까요?', add: '더하는 것이 아니라 같은 분수를 여러 번 모아요.', more: '몇 번 모으는지 다시 세어 봐요.', 'count-slip': '조각이 모두 몇 개인지 다시 세어 봐요.' };
  var MIX = { whole: '분수 부분에도 자연수를 곱했나요?', part: '앞의 자연수 부분에도 곱했나요?', add: '더하지 않고 곱해요.', more: '몇 번 모으는지 다시 봐요.', 'count-slip': '먼저 가분수로 바꾸어 곱해 봐요.' };
  var YARN = { one: '한 도막만 구했어요. 몇 도막이 필요한가요?', rest: '남은 쪽이 아니라 묻는 쪽을 구해요.', add: '더하지 않고 곱해요.', den: '자연수는 분자 쪽에 곱해요.', more: '몇 도막이 필요한지 다시 봐요.', minus: '빼지 않고 똑같이 나누어요.', 'count-slip': '한 도막의 길이부터 구해 봐요.' };
  var GRID = { add: '더하지 않고 곱해요.', count: '전체가 몇 칸인지 다시 세어 봐요.', one: '한쪽 빛만 보았어요. 두 빛이 겹친 곳을 봐요.', 'count-slip': '전체가 몇 칸인지 다시 세어 봐요.' };
  var CUT = { minus: '빼는 것이 아니라 나누는 거예요.', same: '나눈 뒤의 수를 찾아요.', far: '아직 분자를 곱하지 않았어요.', other: '다른 쪽 수를 골랐어요. 어느 수를 묻는지 다시 봐요.', near: '나눗셈을 다시 해 봐요.', 'count-slip': '나눗셈을 다시 해 봐요.' };
  var CROSS = { half: '나눌 때는 분모와 분자를 둘 다 같은 수로 나눠요.', add: '더하지 않고 곱해요.', whole: '대분수를 먼저 가분수로 바꾸어요.', count: AGAIN, 'count-slip': AGAIN };
  var HINTS = {
    nat: NAT, natred: NAT, cup: NAT, over: NAT, overred: NAT,
    out: { swap: '몫과 나머지 자리가 바뀌지 않았나요?', count: '분자 안에 분모가 몇 번 들어가는지 세어 봐요.', 'count-slip': '나누고 남은 수를 다시 봐요.' },
    helmet: { plus: '자연수를 분모만큼 쪼개야 해요.', left: '원래 있던 분자도 더했나요?', swap: '자연수와 분모를 먼저 곱해요.', more: '자연수가 몇인지 다시 봐요.', 'count-slip': '조각이 모두 몇 개인지 다시 세어 봐요.' },
    mixnat: MIX, bottle: MIX, natcut: CUT, natfrac: YARN, yarn: YARN,
    window: GRID, unit: GRID, piece: GRID, cut: CUT, cross: CROSS, mixed: CROSS
  };
  function hintsOf(p) { return HINTS[p.kind]; }

  global.FracMulCore = { PREFIX: PREFIX, makeRound: makeRound, hintsOf: hintsOf, tok: tok, mixed: mixed, josa: josa, gcd: gcd };
})(typeof window !== 'undefined' ? window : globalThis);
