// 초등 6학년 2학기 '4. 비례식과 비례배분' 순수 계산 (PropCore, docs/math_6-2_prop_spec.md)
// 비의 성질 · 간단한 자연수의 비 · 비례식(외항·내항) · 외항의 곱 = 내항의 곱 · 비례배분. 6-1 RatioCore의 gcd·josa·fmtDec를 불러 씀
(function (global) {
  'use strict';

  var R = global.RatioCore || (typeof require === 'function' ? require('./ratio-core.js') : null);
  var gcd = R.gcd, josa = R.josa, fmtDec = R.fmtDec;
  var MAX_TRIES = 400;

  var LAB_KINDS = {
    1: ['term-name', 'prop-scale', 'prop-same'],
    2: ['simp-nat', 'simp-dec1', 'simp-dec2'],
    3: ['simp-unit', 'simp-frac', 'simp-mixed'],
    4: ['pf-terms', 'pf-pick', 'pf-product'],
    5: ['solve-outer', 'solve-inner', 'pf-story'],
    6: ['share-expr', 'share-num', 'share-story']
  };
  var PRACTICE_KINDS = LAB_KINDS;
  var KIND_LAB = {};
  (function () { for (var lab in LAB_KINDS) LAB_KINDS[lab].forEach(function (k) { KIND_LAB[k] = Number(lab); }); })();
  var MODE = {
    'term-name': 'num', 'prop-scale': 'num', 'prop-same': 'ratio', 'simp-nat': 'ratio', 'simp-dec1': 'ratio', 'simp-dec2': 'ratio',
    'simp-unit': 'ratio', 'simp-frac': 'ratio', 'simp-mixed': 'ratio', 'pf-terms': 'text', 'pf-pick': 'text', 'pf-product': 'num',
    'solve-outer': 'num', 'solve-inner': 'num', 'pf-story': 'num', 'share-expr': 'text', 'share-num': 'num', 'share-story': 'num'
  };

  // 비례식 활용 상황: 첫 비 A : B, 묻는 C : □. step = 둘째 양의 한 눈금(값 × step)
  var STORY_CONTEXTS = [
    // fit: 일상에서 그럴듯한 값만 (t = [a, b, c, x], 단위 반영 뒤)
    { fact: function (a, b) { return '밀가루 ' + a + '컵으로 쿠키 ' + b + '개를 만들어요.'; }, q: function (c) { return '밀가루 ' + c + '컵으로는 쿠키 몇 개?'; }, step: 1, unit: '개', fit: function (t) { return t[1] >= 2 * t[0]; } },
    { fact: function (a, b) { return '물 ' + a + '컵에 설탕을 ' + b + '숟가락 넣어요.'; }, q: function (c) { return '물 ' + c + '컵에는 설탕 몇 숟가락을 넣어요?'; }, step: 1, unit: '숟가락', fit: function (t) { return t[1] <= 3 * t[0]; } },
    { fact: function (a, b) { return '빵 ' + a + '개에 ' + b + '원이에요.'; }, q: function (c) { return '빵 ' + c + '개는 몇 원이에요?'; }, step: 100, steps: [100, 200, 500], unit: '원', fit: function (t) { return t[1] >= 300 * t[0] && t[1] <= 3000 * t[0]; } },
    { fact: function (a, b) { return '자동차가 ' + a + '시간 동안 ' + b + ' km를 가요.'; }, q: function (c) { return c + '시간 동안은 몇 km를 가요?'; }, step: 10, steps: [10, 20, 30], unit: 'km', fit: function (t) { return t[1] >= 30 * t[0] && t[1] <= 120 * t[0]; } },
    { fact: function (a, b) { return '끈 ' + a + ' m의 무게가 ' + b + ' g이에요.'; }, q: function (c) { return '끈 ' + c + ' m의 무게는 몇 g이에요?'; }, step: 10, unit: 'g', fit: function (t) { return t[1] >= 10 * t[0]; } }
  ];
  // 비례배분 상황
  var SHARE_CONTEXTS = [
    { item: '사탕', unit: '개', names: ['언니', '동생'] },
    { item: '구슬', unit: '개', names: ['형', '나'] },
    { item: '땅콩', unit: '개', names: ['가 모둠', '나 모둠'] },
    { item: '색종이', unit: '장', names: ['수아', '지호'] }
  ];

  var HINTS = {
    'other-term': '기호 : 앞이 전항, 뒤가 후항이에요', 'sum': '두 항 중 하나를 골라요', 'diff': '두 항 중 하나를 골라요',
    'add-diff': '두 항에 같은 수를 곱해요', 'sub-diff': '두 항을 같은 수로 나눠요', 'k-only': '곱한 수가 아니라 항을 구해요',
    'mul-both': '몇 배인지 먼저 찾아요', 'mul-instead': '몇 배인지 먼저 찾아요', 'add-same': '두 항에 같은 수를 곱해요',
    'one-side': '두 항에 같은 수를 곱해요', 'back-only': '두 항 모두 곱해요', 'sub-same': '두 항을 같은 수로 나눠요',
    'not-done': '더 나눌 수 있는지 봐요', 'x-only': '더 나눌 수 있는지 봐요', 'mul-dens': '더 나눌 수 있는지 봐요',
    'swap': '전항과 후항 차례 그대로예요', 'glue-digits': '두 수에 같은 수를 곱해요', 'den-only': '분모의 최소공배수를 곱해요',
    'num-only': '분모의 최소공배수를 곱해요', 'glue': '소수를 분수로 바꿔요', 'num-den': '소수를 분수로 바꿔요',
    'inner': '바깥 두 항이 외항이에요', 'front-pair': '바깥 두 항이 외항이에요', 'back-pair': '바깥 두 항이 외항이에요',
    'cross': '두 비의 비율이 같은지 봐요', 'outer-sum': '더하지 말고 곱해요', 'left-product': '외항끼리, 내항끼리 곱해요',
    'product-only': '곱을 아는 수로 나눠요', 'wrong-pair': '외항끼리, 내항끼리 곱해요', 'unit-only': '하나만이 아니라 모두 구해요',
    'wrong-den': '두 항의 합으로 나눠요', 'flip': '두 항의 합이 분모예요', 'half': '두 항의 합으로 나눠요',
    'other-part': '묻는 쪽의 항을 봐요', 'per-part': '한 칸에 칸 수를 곱해요', 'count-slip': '다시 천천히 계산해 봐요'
  };

  // ---------- 난수·작은 도우미 ----------
  var fallbackState = 975318642;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var v = Math.min(Math.max(pickRng(rng)(), 0), 0.999999999999);
    return lo + Math.floor(v * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }
  function coin(rng) { return pickRng(rng)() < 0.5; }
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, t;
    for (i = out.length - 1; i > 0; i--) { j = randInt(0, i, rng); t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  }
  function lcm(a, b) { return a / gcd(a, b) * b; }
  function ratioText(a, b) { return a + ' : ' + b; }
  function eqText(t, sep) { return ratioText(t[0], t[1]) + (sep || ' = ') + ratioText(t[2], t[3]); }
  function dec(n, p) { return fmtDec({ n: n, p: p }); }
  function decPlaces(n, p) { var q = p; while (q > 0 && n % 10 === 0) { n /= 10; q--; } return q; }
  function andText(x, y) { return josa(String(x), '와') + ' ' + y; }
  function isInt(x) { return x === Math.floor(x); }
  // 서로소인 두 수 (lo~hi, 서로 다름, 둘 다 1은 아님)
  function coprime(lo, hi, r) {
    var a, b, t;
    for (t = 0; t < 100; t++) {
      a = randInt(lo, hi, r); b = randInt(lo, hi, r);
      if (a !== b && gcd(a, b) === 1) return [a, b];
    }
    return [2, 3];
  }
  function properDivisors(g) { var out = [], d; for (d = 2; d < g; d++) if (g % d === 0) out.push(d); return out; }
  function distinct4(t) { return t[0] !== t[1] && t[0] !== t[2] && t[0] !== t[3] && t[1] !== t[2] && t[1] !== t[3] && t[2] !== t[3]; }

  // ---------- 문제 꼴 ----------
  function base(kind, question, answerText, answerValue, explain, key) {
    return { kind: kind, lab: KIND_LAB[kind], mode: MODE[kind], question: question, answerText: answerText, answerValue: answerValue, explain: explain, key: kind + ':' + key, cands: [] };
  }
  function numCand(p, value, mistake) { p.cands.push({ value: value, text: String(value), mistake: mistake }); }
  function ratioCand(p, a, b, mistake) { p.cands.push({ ratio: [a, b], text: ratioText(a, b), mistake: mistake }); }
  function textCand(p, text, mistake, cells) { p.cands.push({ text: text, mistake: mistake, cells: cells }); }
  function ratioAnswer(p, a, b) { p.ratio = [a, b]; }

  // ---------- 1관 비의 성질 ----------
  function makeTermName(r) {
    var a = randInt(2, 15, r), b = randInt(2, 15, r), front = coin(r), ans, p;
    if (a === b) return null;
    ans = front ? a : b;
    p = base('term-name', ratioText(a, b) + '에서 ' + (front ? '전항' : '후항') + '은?', String(ans), ans,
      '기호 : ' + (front ? '앞이 전항' : '뒤가 후항') + '이라 ' + josa(ans, '이에요') + '.', a + ',' + b + ',' + front);
    p.ask = front ? 'front' : 'back';
    numCand(p, front ? b : a, 'other-term');
    numCand(p, a + b, 'sum');
    numCand(p, Math.abs(a - b), 'diff');
    return p;
  }

  var SCALE_FORMS = ['mul-back', 'mul-front', 'div-back', 'div-front'];
  function makePropScale(r, opts) {
    var ab = coprime(2, 9, r), a = ab[0], b = ab[1], k = randInt(2, 6, r), ka = k * a, kb = k * b;
    var form = (opts && opts.form) || pickOne(SCALE_FORMS, r), mul = form.indexOf('mul') === 0, back = /back$/.test(form);
    var terms, ans, p, ex, small, big, partner, other, otherBig;
    if (kb > 60 || ka > 60) return null;
    if (mul) terms = back ? [a, b, ka, '□'] : [a, b, '□', kb];
    else terms = back ? [ka, kb, a, '□'] : [ka, kb, '□', b];
    ans = mul ? (back ? kb : ka) : (back ? b : a);
    // 아는 쪽 짝: 곱한(나눈) 항 small → big, □ 쪽 짝 partner → ans
    small = mul ? (back ? a : b) : (back ? ka : kb);
    big = mul ? (back ? ka : kb) : (back ? a : b);
    partner = mul ? (back ? b : a) : (back ? kb : ka);
    if (mul) {
      ex = small + '에 ' + josa(k, '을') + ' 곱하면 ' + josa(big, '이라') + '서 ' + partner + '에도 ' + josa(k, '을') + ' 곱해 ' + josa(ans, '이에요') + '.';
    } else {
      ex = josa(small, '을') + ' ' + josa(k, '으로') + ' 나누면 ' + josa(big, '이라') + '서 ' + partner + '도 ' + josa(k, '으로') + ' 나눠 ' + josa(ans, '이에요') + '.';
    }
    p = base('prop-scale', eqText(terms, ' → ') + '에서 □는?', String(ans), ans, ex, form + ':' + terms.join(','));
    p.form = form;
    p.draw = { type: 'line', sep: '→', terms: terms, arcs: 'scale', labels: { top: mul ? '× ?' : '÷ ?', bottom: mul ? '× ?' : '÷ ?' }, unknown: back ? 3 : 2 };
    p.solved = { terms: terms.map(function (t) { return t === '□' ? ans : t; }), labels: { top: (mul ? '× ' : '÷ ') + k, bottom: (mul ? '× ' : '÷ ') + k } };
    if (mul) {
      numCand(p, partner + (big - small), 'add-diff');
      numCand(p, k, 'k-only');
      numCand(p, partner * big, 'mul-both');
    } else {
      other = partner - (small - big);
      if (other >= 1) numCand(p, other, 'sub-diff');
      numCand(p, k, 'k-only');
      otherBig = partner * k;
      numCand(p, otherBig, 'mul-instead');
    }
    return p;
  }

  function makePropSame(r) {
    var ab = coprime(2, 9, r), a = ab[0], b = ab[1], k = randInt(2, 5, r), ka = k * a, kb = k * b, p;
    p = base('prop-same', '비율이 ' + josa(ratioText(a, b), '와') + ' 같은 비는?', ratioText(ka, kb), null,
      '두 항에 ' + josa(k, '을') + ' 곱하면 ' + josa(ratioText(ka, kb), '이에요') + '.', a + ',' + b + ',' + k);
    ratioAnswer(p, ka, kb);
    if (b + ka - a >= 1) ratioCand(p, ka, b + ka - a, 'add-same');
    ratioCand(p, ka, b, 'one-side');
    ratioCand(p, a, kb, 'back-only');
    ratioCand(p, kb, ka, 'swap');
    return p;
  }

  // ---------- 2관 자연수·소수의 비 ----------
  function subSame(p, A, B) {
    var s = Math.min(A, B) - 1, x = A - s, y = B - s;
    if (s > 0 && x !== y) ratioCand(p, x, y, 'sub-same');
  }
  function notDone(p, A, B, g) {
    var ds = properDivisors(g), d;
    if (!ds.length) return;
    d = ds[ds.length - 1];
    ratioCand(p, A / d, B / d, 'not-done');
  }
  function makeSimpNat(r) {
    var ab = coprime(1, 9, r), a = ab[0], b = ab[1], g = pickOne([4, 6, 8, 9, 10, 12], r), A = g * a, B = g * b, p;
    if (A > 99 || B > 99) return null;
    p = base('simp-nat', ratioText(A, B) + '를 간단한 자연수의 비로?', ratioText(a, b), null,
      andText(A, B) + '의 최대공약수 ' + josa(g, '으로') + ' 나누면 ' + josa(ratioText(a, b), '이에요') + '.', A + ',' + B);
    p.question = josa(ratioText(A, B), '을') + ' 간단한 자연수의 비로?';
    ratioAnswer(p, a, b);
    p.solved = { type: 'chain', steps: [ratioText(A, B), ratioText(a, b)], ops: ['÷ ' + g] };
    notDone(p, A, B, g);
    ratioCand(p, b, a, 'swap');
    subSame(p, A, B);
    return p;
  }

  // 소수의 비: places 1이면 10배, 2이면 100배
  function makeSimpDec(kind, r) {
    var two = kind === 'simp-dec2', mul = two ? 100 : 10, lim = two ? 100 : 99;
    var ab = coprime(1, 9, r), a = ab[0], b = ab[1], g, A, B, p, dA, dB, ga, gb, gg, t, steps, ops, ex;
    for (t = 0; t < 40; t++) {
      g = randInt(2, two ? 50 : 15, r);
      A = g * a; B = g * b;
      if (A > lim || B > lim || A % 10 === 0 && !two || B % 10 === 0 && !two) continue;
      if (two && (A % 100 === 0 || B % 100 === 0 || (A % 10 === 0 && B % 10 === 0))) continue;
      break;
    }
    if (t === 40) return null;
    dA = dec(A, two ? 2 : 1); dB = dec(B, two ? 2 : 1);
    steps = [ratioText(dA, dB), ratioText(A, B)]; ops = ['× ' + mul];
    steps.push(ratioText(a, b)); ops.push('÷ ' + g);
    ex = josa(mul, '을') + ' 곱하면 ' + ratioText(A, B) + ', ' + josa(g, '으로') + ' 나누면 ' + josa(ratioText(a, b), '이에요') + '.';
    p = base(kind, josa(ratioText(dA, dB), '을') + ' 간단한 자연수의 비로?', ratioText(a, b), null, ex, A + ',' + B);
    ratioAnswer(p, a, b);
    p.solved = { type: 'chain', steps: steps, ops: ops };
    ratioCand(p, A, B, 'x-only');
    notDone(p, A, B, g);
    ratioCand(p, b, a, 'swap');
    subSame(p, A, B);
    // 소수점만 지움 (자리 수가 다를 때): 0.25 : 0.5 → 25 : 5 → 간단히
    if (two && decPlaces(A, 2) !== decPlaces(B, 2)) {
      ga = A / Math.pow(10, 2 - decPlaces(A, 2)); gb = B / Math.pow(10, 2 - decPlaces(B, 2)); gg = gcd(ga, gb);
      if (ga / gg !== gb / gg) ratioCand(p, ga / gg, gb / gg, 'glue-digits');
    }
    return p;
  }

  // ---------- 3관 분수의 비 ----------
  function fracText(n, d) { return n + '/' + d; }
  function makeSimpUnit(r) {
    var p1 = randInt(2, 9, r), q1 = randInt(2, 9, r), L, a, b, p;
    if (p1 === q1) return null;
    if (gcd(p1, q1) === 1 && pickRng(r)() < 0.7) return null; // 70%쯤은 최소공배수 ≠ 두 분모의 곱(mul-dens가 생기게)
    L = lcm(p1, q1); a = L / p1; b = L / q1;
    p = base('simp-unit', josa(ratioText(fracText(1, p1), fracText(1, q1)), '을') + ' 간단한 자연수의 비로?', ratioText(a, b), null,
      andText(p1, q1) + '의 최소공배수 ' + josa(L, '을') + ' 곱하면 ' + josa(ratioText(a, b), '이에요') + '.', p1 + ',' + q1);
    ratioAnswer(p, a, b);
    p.solved = { type: 'chain', steps: [ratioText(fracText(1, p1), fracText(1, q1)), ratioText(a, b)], ops: ['× ' + L] };
    ratioCand(p, p1, q1, 'den-only');
    if (L !== p1 * q1) ratioCand(p, q1, p1, 'mul-dens');
    ratioCand(p, b, a, 'swap');
    return p;
  }

  function finishFracRatio(p, X, Y, L, lead, steps, ops) {
    var G = gcd(X, Y), a = X / G, b = Y / G;
    if (a === b) return null;
    steps.push(ratioText(X, Y)); ops.push('× ' + L);
    if (G > 1) { steps.push(ratioText(a, b)); ops.push('÷ ' + G); }
    p.answerText = ratioText(a, b);
    p.explain = lead + josa(L, '을') + ' 곱하면 ' + (G > 1 ? ratioText(X, Y) + ', ' + josa(G, '으로') + ' 나누면 ' : '') + josa(ratioText(a, b), '이에요') + '.';
    ratioAnswer(p, a, b);
    p.solved = { type: 'chain', steps: steps, ops: ops };
    if (G > 1) ratioCand(p, X, Y, 'not-done');
    ratioCand(p, b, a, 'swap');
    return [a, b];
  }

  function makeSimpFrac(r) {
    var p1 = randInt(2, 9, r), q1 = randInt(2, 9, r), c = randInt(1, p1 - 1, r), d = randInt(1, q1 - 1, r), L, X, Y, p, ans;
    if (p1 === q1 || gcd(c, p1) !== 1 || gcd(d, q1) !== 1 || (c === 1 && d === 1)) return null;
    L = lcm(p1, q1); X = c * L / p1; Y = d * L / q1;
    if (X > 30 * gcd(X, Y) && Y > 30 * gcd(X, Y)) return null;
    p = base('simp-frac', josa(ratioText(fracText(c, p1), fracText(d, q1)), '을') + ' 간단한 자연수의 비로?', '', null, '', [c, p1, d, q1].join(','));
    ans = finishFracRatio(p, X, Y, L, andText(p1, q1) + '의 최소공배수 ', [ratioText(fracText(c, p1), fracText(d, q1))], []);
    if (!ans || ans[0] > 30 || ans[1] > 30) return null;
    if (c !== d) ratioCand(p, c, d, 'num-only');
    ratioCand(p, p1, q1, 'den-only');
    if (L !== p1 * q1) ratioCand(p, c * q1, d * p1, 'mul-dens');
    return p;
  }

  function makeSimpMixed(r) {
    var t = randInt(1, 19, r), q = pickOne([2, 3, 4, 5, 6, 8], r), c = randInt(1, q - 1, r), first = coin(r), L, X, Y, p, ans, dTxt, fTxt, left;
    if (t % 10 === 0 || gcd(c, q) !== 1) return null;
    L = lcm(10, q); dTxt = dec(t, 1); fTxt = fracText(c, q);
    X = t * L / 10; Y = c * L / q;
    if (!first) { var s = X; X = Y; Y = s; }
    left = first ? ratioText(dTxt, fTxt) : ratioText(fTxt, dTxt);
    p = base('simp-mixed', josa(left, '을') + ' 간단한 자연수의 비로?', '', null, '', t + ',' + c + '/' + q + ',' + first);
    ans = finishFracRatio(p, X, Y, L, dTxt + ' = ' + fracText(t, 10) + '이라 ', [left, first ? ratioText(fracText(t, 10), fTxt) : ratioText(fTxt, fracText(t, 10))], ['분수로']);
    if (!ans || ans[0] > 40 || ans[1] > 40) return null;
    if (first) { if (t !== c) ratioCand(p, t, c, 'glue'); ratioCand(p, t, q, 'num-den'); } else { if (t !== c) ratioCand(p, c, t, 'glue'); ratioCand(p, q, t, 'num-den'); }
    return p;
  }

  // ---------- 4관 비례식 ----------
  function propTerms(r, kMax) {
    var ab = coprime(2, 9, r), a = ab[0], b = ab[1], k = randInt(2, kMax, r), t = [a, b, k * a, k * b];
    if (coin(r)) t = [t[2], t[3], t[0], t[1]];
    return distinct4(t) ? t : null;
  }
  function pairText(x, y) { return andText(x, y); }
  function makePfTerms(r) {
    var t = propTerms(r, 5), outer = coin(r), p, ans;
    if (!t) return null;
    ans = outer ? pairText(t[0], t[3]) : pairText(t[1], t[2]);
    p = base('pf-terms', eqText(t) + '에서 ' + (outer ? '외항' : '내항') + '은?', ans, null,
      (outer ? '바깥 두 항 ' + andText(t[0], josa(t[3], '이')) + ' 외항' : '안쪽 두 항 ' + andText(t[1], josa(t[2], '이')) + ' 내항') + '이에요.', t.join(',') + outer);
    p.ask = outer ? 'outer' : 'inner';
    p.draw = { type: 'line', terms: t, arcs: 'none' };
    p.solved = { terms: t, arcs: 'cross', labels: { top: '외항', bottom: '내항' } };
    p.cells = outer ? [t[0], t[3]] : [t[1], t[2]];
    textCand(p, outer ? pairText(t[1], t[2]) : pairText(t[0], t[3]), 'inner', outer ? [t[1], t[2]] : [t[0], t[3]]);
    textCand(p, pairText(t[0], t[2]), 'front-pair', [t[0], t[2]]);
    textCand(p, pairText(t[1], t[3]), 'back-pair', [t[1], t[3]]);
    return p;
  }

  function makePfPick(r) {
    var ab = coprime(2, 9, r), a = ab[0], b = ab[1], k = randInt(2, 5, r), ka = k * a, kb = k * b, s = ka - a, L = ratioText(a, b), p;
    p = base('pf-pick', '비례식인 것은?', L + ' = ' + ratioText(ka, kb), null,
      andText(L, ratioText(ka, kb)) + '는 비율이 같아서 비례식이에요.', a + ',' + b + ',' + k);
    p.explain = josa(L, '와') + ' ' + ratioText(ka, kb) + '는 비율이 같아서 비례식이에요.';
    var nb = kb + (coin(r) ? 1 : -1);
    p.cells = [ka, kb];
    textCand(p, L + ' = ' + ratioText(a + s, b + s), 'add-same', [a + s, b + s]);
    textCand(p, L + ' = ' + ratioText(kb, ka), 'cross', [kb, ka]);
    textCand(p, L + ' = ' + ratioText(ka, nb), 'one-side', [ka, nb]);
    return p;
  }

  function makePfProduct(r) {
    var t = propTerms(r, 4), outer = coin(r), P, p;
    if (!t) return null;
    P = t[0] * t[3];
    if (P > 200) return null;
    p = base('pf-product', eqText(t) + '에서 ' + (outer ? '외항' : '내항') + '의 곱은?', String(P), P,
      '외항의 곱 ' + t[0] + ' × ' + t[3] + ', 내항의 곱 ' + t[1] + ' × ' + josa(t[2], '은') + ' 둘 다 ' + josa(P, '이에요') + '.', t.join(',') + outer);
    p.ask = outer ? 'outer' : 'inner';
    p.draw = { type: 'line', terms: t, arcs: 'cross', labels: { top: '외항', bottom: '내항' } };
    p.solved = { terms: t, arcs: 'cross', labels: { top: t[0] + ' × ' + t[3] + ' = ' + P, bottom: t[1] + ' × ' + t[2] + ' = ' + P } };
    numCand(p, outer ? t[0] + t[3] : t[1] + t[2], 'outer-sum');
    numCand(p, t[0] * t[1], 'left-product');
    numCand(p, t[2] * t[3], 'left-product');
    numCand(p, t[0] * t[2], 'left-product');
    numCand(p, t[1] * t[3], 'left-product');
    return p;
  }

  // ---------- 5관 비례식의 성질 ----------
  // 두 비 pa : pb = qa : qb. 절반은 q/p가 자연수 아님
  var FRAC_SCALES = [[2, 3], [3, 2], [2, 5], [5, 2], [3, 4], [4, 3], [3, 5], [5, 3]];
  function solveTerms(r) {
    var ab = coprime(2, 9, r), a = ab[0], b = ab[1], pq = pickRng(r)() < 0.7 ? pickOne(FRAC_SCALES, r) : [1, randInt(2, 6, r)], t;
    if (coin(r)) pq = [pq[1], pq[0]];
    t = [pq[0] * a, pq[0] * b, pq[1] * a, pq[1] * b];
    if (!distinct4(t) || t[0] * t[3] > 150) return null;
    return t;
  }
  // □와 곱하는 항(나누는 수) ≤ 12
  var PARTNER = [3, 2, 1, 0];
  function solveCore(p, t, at, step) {
    var x = t[at], P = t[0] * t[3], known = at === 0 || at === 3 ? [t[1], t[2]] : [t[0], t[3]];
    var mine = at === 0 ? [null, t[3]] : at === 3 ? [t[0], null] : at === 1 ? [null, t[2]] : [t[1], null];
    var other = mine[0] === null ? '□ × ' + mine[1] : mine[0] + ' × □', addd, wp, i;
    var shown = t.map(function (v, i2) { return i2 === at ? '□' : v; });
    p.draw = { type: 'line', terms: shown, arcs: 'cross', labels: { top: at === 0 || at === 3 ? other : t[0] + ' × ' + t[3], bottom: at === 0 || at === 3 ? t[1] + ' × ' + t[2] : other } };
    p.solved = { terms: t, arcs: 'cross', labels: { top: t[0] + ' × ' + t[3] + ' = ' + P, bottom: t[1] + ' × ' + t[2] + ' = ' + P } };
    p.lead = (at === 0 || at === 3 ? '내항' : '외항') + '의 곱이 ' + known[0] + ' × ' + known[1] + ' = ' + josa(P, '이라') + '서 ' + other + ' = ' + P;
    // 더하기 생각: 같은 비의 짝 항이 늘어난 만큼 더함
    addd = [t[2] - (t[3] - t[1]), t[3] - (t[2] - t[0]), t[0] + (t[3] - t[1]), t[1] + (t[2] - t[0])][at];
    if (addd >= 1 && step === 1) numCand(p, addd, 'add-diff');
    numCand(p, P, 'product-only');
    if (t[2] % t[0] === 0) numCand(p, t[2] / t[0], 'k-only');
    else if (t[0] % t[2] === 0) numCand(p, t[0] / t[2], 'k-only');
    // 엇갈려 곱하고 나눔: 짝이 아닌 두 항의 곱 ÷ 남은 항
    for (i = 0; i < 4; i++) {
      if (i === at) continue;
      var rest = [0, 1, 2, 3].filter(function (j) { return j !== at && j !== i; });
      wp = t[rest[0]] * t[rest[1]] / t[i];
      if (isInt(wp) && wp !== x && wp > 0 && !(i === 3 - at)) { numCand(p, wp, 'wrong-pair'); break; }
    }
    return x;
  }
  function makeSolve(kind, r) {
    var t = solveTerms(r), outer = kind === 'solve-outer', at, x, p;
    if (!t) return null;
    at = outer ? (coin(r) ? 0 : 3) : (coin(r) ? 1 : 2);
    if (t[PARTNER[at]] > 12) return null;
    p = base(kind, '', String(t[at]), t[at], '', t.join(',') + '@' + at);
    x = solveCore(p, t, at, 1);
    p.question = eqText(t.map(function (v, i) { return i === at ? '□' : v; })) + '에서 □는?';
    p.explain = p.lead + ', □는 ' + josa(x, '이에요') + '.';
    return p;
  }
  function makePfStory(r) {
    var ctx = pickOne(STORY_CONTEXTS, r), t, u, s, p, x, P, tries;
    // 상황을 먼저 고르고 그 상황에 그럴듯한 수가 나올 때까지 (상황이 한쪽으로 쏠리지 않게)
    for (tries = 0; tries < 80; tries++) {
      u = solveTerms(r);
      if (!u || u[0] > 12) continue;
      s = ctx.steps ? pickOne(ctx.steps, r) : ctx.step;
      t = [u[0], u[1] * s, u[2], u[3] * s];
      if (t[1] > 2000 || t[3] > 2000 || (ctx.fit && !ctx.fit(t))) { t = null; continue; }
      break;
    }
    if (!t) return null;
    x = t[3]; P = t[1] * t[2];
    p = base('pf-story', ctx.q(t[2]), String(x), x, '', STORY_CONTEXTS.indexOf(ctx) + ':' + t.join(','));
    p.fact = ctx.fact(t[0], t[1]);
    p.step = s;
    p.solved = { type: 'line', terms: t, arcs: 'cross', labels: { top: t[0] + ' × ' + x + ' = ' + P, bottom: t[1] + ' × ' + t[2] + ' = ' + P } };
    p.explain = eqText([t[0], t[1], t[2], '□']) + '라서 ' + t[0] + ' × □ = ' + t[1] + ' × ' + t[2] + ' = ' + P + ', □는 ' + josa(x, '이에요') + '.';
    if (s === 1) numCand(p, t[1] + (t[2] - t[0]), 'add-diff');
    if (isInt(t[1] / t[0])) numCand(p, t[1] / t[0], 'unit-only');
    if (isInt(t[2] / t[0])) numCand(p, t[2] / t[0], 'k-only');
    numCand(p, P, 'product-only');
    if (isInt(t[0] * t[2] / t[1]) && t[0] * t[2] / t[1] !== x) numCand(p, t[0] * t[2] / t[1], 'wrong-pair');
    return p;
  }

  // ---------- 6관 비례배분 ----------
  function shareNums(r) {
    var ab = coprime(2, 9, r), a = ab[0], b = ab[1], m = randInt(2, 12, r), T = m * (a + b), front = coin(r);
    if (T > 120 || a + b > 12) return null;
    return { a: a, b: b, m: m, T: T, front: front, ans: front ? m * a : m * b, other: front ? m * b : m * a, mine: front ? a : b, theirs: front ? b : a };
  }
  function shareCands(p, s) {
    numCand(p, s.other, 'other-part');
    if (s.T % 2 === 0) numCand(p, s.T / 2, 'half');
    numCand(p, s.m, 'per-part');
    if ((s.T * s.mine) % s.theirs === 0 && s.T * s.mine / s.theirs <= 2 * s.T) numCand(p, s.T * s.mine / s.theirs, 'wrong-den');
  }
  function shareExplain(s, who, unit) {
    return s.T + ' × ' + fracText(s.mine, s.a + s.b) + ' = ' + josa(s.ans, '이라') + '서 ' + josa(who, '은') + ' ' + josa(s.ans + (unit || ''), '이에요') + '. ' + s.ans + ' + ' + s.other + ' = ' + josa(s.T, '이에요') + '.';
  }
  function makeShareNum(r) {
    var s = shareNums(r), p, who;
    if (!s) return null;
    who = s.front ? '앞의 수' : '뒤의 수';
    p = base('share-num', josa(s.T, '을') + ' ' + josa(ratioText(s.a, s.b), '으로') + ' 비례배분하면 ' + josa(who, '은') + '?', String(s.ans), s.ans, shareExplain(s, s.front ? '앞' : '뒤'), [s.T, s.a, s.b, s.front].join(','));
    p.draw = { type: 'bar', total: s.T, a: s.a, b: s.b, names: ['앞', '뒤'], unit: '' };
    p.solved = { type: 'reveal' };
    shareCands(p, s);
    return p;
  }
  function makeShareStory(r) {
    var s = shareNums(r), ctx = pickOne(SHARE_CONTEXTS, r), p, who;
    if (!s) return null;
    who = ctx.names[s.front ? 0 : 1];
    p = base('share-story', josa(who, '은') + ' ' + ctx.item + '를 몇 ' + ctx.unit + ' 가져요?', String(s.ans), s.ans, shareExplain(s, who, ctx.unit), SHARE_CONTEXTS.indexOf(ctx) + ':' + [s.T, s.a, s.b, s.front].join(','));
    p.question = josa(who, '은') + ' 몇 ' + josa(ctx.unit, '을') + ' 가져요?';
    p.fact = ctx.item + ' ' + s.T + ctx.unit + '를 ' + andText(ctx.names[0], ctx.names[1]) + '가 ' + josa(ratioText(s.a, s.b), '으로') + ' 나누어 가져요.';
    p.fact = josa(ctx.item + ' ' + s.T + ctx.unit, '을') + ' ' + andText(ctx.names[0], josa(ctx.names[1], '이')) + ' ' + josa(ratioText(s.a, s.b), '으로') + ' 나누어 가져요.';
    p.draw = null;
    p.solved = { type: 'bar', total: s.T, a: s.a, b: s.b, names: ctx.names, unit: ctx.unit, reveal: true };
    shareCands(p, s);
    return p;
  }
  function makeShareExpr(r) {
    var s = shareNums(r), p, who, ans;
    if (!s) return null;
    who = s.front ? '앞의 수' : '뒤의 수';
    ans = s.T + ' × ' + fracText(s.mine, s.a + s.b);
    p = base('share-expr', josa(who, '을') + ' 구하는 식은?', ans, null,
      '두 항의 합 ' + josa(s.a + s.b, '으로') + ' 나눠 ' + ans + ' = ' + josa(s.ans, '이에요') + '.', [s.T, s.a, s.b, s.front].join(','));
    p.fact = josa(s.T, '을') + ' ' + josa(ratioText(s.a, s.b), '으로') + ' 비례배분해요.';
    p.draw = { type: 'bar', total: s.T, a: s.a, b: s.b, names: ['앞', '뒤'], unit: '' };
    p.solved = { type: 'reveal' };
    p.cells = [s.mine, s.a + s.b];
    textCand(p, s.T + ' × ' + fracText(s.mine, s.theirs), 'wrong-den', [s.mine, s.theirs]);
    textCand(p, s.T + ' × ' + fracText(s.theirs, s.a + s.b), 'other-part', [s.theirs, s.a + s.b]);
    textCand(p, s.T + ' × ' + fracText(s.a + s.b, s.mine), 'flip', [s.a + s.b, s.mine]);
    textCand(p, s.T + ' × ' + fracText(s.theirs, s.mine), 'wrong-den', [s.theirs, s.mine]);
    return p;
  }

  // ---------- 만들기 ----------
  var MAKERS = {
    'term-name': makeTermName, 'prop-scale': makePropScale, 'prop-same': makePropSame,
    'simp-nat': makeSimpNat, 'simp-dec1': function (r) { return makeSimpDec('simp-dec1', r); }, 'simp-dec2': function (r) { return makeSimpDec('simp-dec2', r); },
    'simp-unit': makeSimpUnit, 'simp-frac': makeSimpFrac, 'simp-mixed': makeSimpMixed,
    'pf-terms': makePfTerms, 'pf-pick': makePfPick, 'pf-product': makePfProduct,
    'solve-outer': function (r) { return makeSolve('solve-outer', r); }, 'solve-inner': function (r) { return makeSolve('solve-inner', r); }, 'pf-story': makePfStory,
    'share-expr': makeShareExpr, 'share-num': makeShareNum, 'share-story': makeShareStory
  };
  // 후보 정리: 정답과 같은 글자·같은 값(수)·0 이하·겹침을 버림
  function cleanCands(p) {
    var seen = {}, out = [];
    seen[p.answerText] = true;
    p.cands.forEach(function (c) {
      if (seen[c.text]) return;
      if (c.value !== undefined && (!(c.value > 0) || !isInt(c.value))) return;
      if (c.ratio && (c.ratio[0] < 1 || c.ratio[1] < 1)) return;
      seen[c.text] = true;
      out.push(c);
    });
    p.cands = out;
    return p;
  }
  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), t, p;
    if (!MAKERS[kind]) throw new Error('unknown kind ' + kind);
    for (t = 0; t < MAX_TRIES; t++) {
      p = MAKERS[kind](r, opts || {});
      if (p) return cleanCands(p);
    }
    throw new Error('cannot make ' + kind);
  }

  // ---------- 보기 ----------
  var SLOTS = ['small', 'middle', 'big'];
  function pickNum(p, r) {
    var ans = p.answerValue, step = p.step || 1, small = [], big = [], i, order, want, got;
    p.cands.forEach(function (c) { (c.value < ans ? small : big).push(c); });
    small = shuffle(small, r); big = shuffle(big, r);
    function slips(dir) {
      var out = [], k, v;
      for (k = 1; k <= 3; k++) {
        v = ans + dir * k * step;
        if (v > 0 && !p.cands.some(function (c) { return c.value === v; })) out.push({ value: v, text: String(v), mistake: 'count-slip' });
      }
      return out;
    }
    function tryTake(slot, maxFill) {
      var nS = SLOTS.indexOf(slot), nB = 2 - nS, s = small.slice(0, nS), b = big.slice(0, nB), out;
      if (maxFill) { s = s.concat(slips(-1)).slice(0, nS); b = b.concat(slips(1)).slice(0, nB); }
      out = s.concat(b);
      if (out.length !== 2 || out.filter(function (c) { return c.mistake === 'count-slip'; }).length > maxFill) return null;
      return out;
    }
    want = pickOne(SLOTS, r);
    order = shuffle(SLOTS.filter(function (s) { return s !== want; }), r);
    if ((got = tryTake(want, 0)) || (got = tryTake(want, 1))) return got;
    for (i = 0; i < order.length; i++) if ((got = tryTake(order[i], 0))) return got;
    for (i = 0; i < order.length; i++) if ((got = tryTake(order[i], 2))) return got;
    return slips(1).slice(0, 2);
  }
  // 두 칸 다수결: 정답이 혼자 가장 높은 점수면 true
  function majorityAnswer(ans, w1, w2) {
    var all = [ans, w1, w2], score = [0, 0, 0], c, i, cnt;
    for (c = 0; c < 2; c++) {
      cnt = {};
      all.forEach(function (x) { cnt[x[c]] = (cnt[x[c]] || 0) + 1; });
      for (i = 0; i < 3; i++) if (cnt[all[i][c]] >= 2) score[i]++;
    }
    return score[0] > score[1] && score[0] > score[2];
  }
  function ratioSlips(p) {
    var a = p.ratio[0], b = p.ratio[1], out = [];
    [[a + 1, b], [a, b + 1], [a - 1, b], [a, b - 1]].forEach(function (x) {
      var t = ratioText(x[0], x[1]);
      if (x[0] >= 1 && x[1] >= 1 && x[0] !== x[1] && gcd(x[0], x[1]) === 1 && t !== p.answerText && !p.cands.some(function (c) { return c.text === t; })) out.push({ ratio: x, text: t, mistake: 'count-slip' });
    });
    return out;
  }
  function pickCells(p, r) {
    var pool = shuffle(p.cands.filter(function (c) { return c.cells; }), r), best = null, i, j;
    for (i = 0; i < pool.length && !best; i++) for (j = i + 1; j < pool.length; j++) {
      if (!majorityAnswer(p.cells, pool[i].cells, pool[j].cells)) { best = [pool[i], pool[j]]; break; }
    }
    return best || pool.slice(0, 2);
  }
  // 점수: 다수결로 안 찍힘 +2, 두 항의 합이 정답 이하인 오답 +1, 메움 −1. 차례 바꾸기(swap)는 40% 판에서 빼서 늘 나오지 않게
  function pickRatio(p, r) {
    var pool = p.cands.slice(), sum = p.ratio[0] + p.ratio[1], pairs = [], i, j, best = null, bestScore = -9, noSwap = pickRng(r)() < 0.4;
    if (noSwap && pool.filter(function (c) { return c.mistake !== 'swap'; }).length >= 2) pool = pool.filter(function (c) { return c.mistake !== 'swap'; });
    pool = shuffle(pool, r).concat(shuffle(ratioSlips(p), r).slice(0, 2));
    for (i = 0; i < pool.length; i++) for (j = i + 1; j < pool.length; j++) pairs.push([pool[i], pool[j]]);
    pairs.forEach(function (pr) {
      var sc = 0;
      if (!majorityAnswer(p.ratio, pr[0].ratio, pr[1].ratio)) sc += 2;
      if (pr.some(function (c) { return c.ratio[0] + c.ratio[1] <= sum; })) sc += 1;
      pr.forEach(function (c) { if (c.mistake === 'count-slip') sc -= 1.5; });
      if (sc > bestScore) { bestScore = sc; best = pr; }
    });
    return best || pool.slice(0, 2);
  }
  function wrongChoices(p, rng) {
    var r = pickRng(rng), list;
    if (p.mode === 'num') list = pickNum(p, r);
    else if (p.mode === 'ratio') list = pickRatio(p, r);
    else list = pickCells(p, r);
    return list.map(function (c) { return { text: c.text, mistake: c.mistake }; });
  }

  function hintFor(mistake, p) {
    var div = p && p.form && p.form.indexOf('div') === 0;
    if (p && p.lab === 4 && /^(add-same|one-side)$/.test(mistake)) return '두 비의 비율이 같은지 봐요';
    if (p && p.lab === 5 && mistake === 'add-diff') return '외항의 곱 = 내항의 곱이에요';
    if (mistake === 'add-diff' && div) return '두 항을 같은 수로 나눠요';
    if (mistake === 'k-only' && div) return '나눈 수가 아니라 항을 구해요';
    if (p && p.ask === 'inner' && /^(inner|front-pair|back-pair)$/.test(mistake)) return '안쪽 두 항이 내항이에요';
    if (p && p.kind === 'simp-mixed' && /^(den-only|num-only)$/.test(mistake)) return '소수를 분수로 바꿔요';
    if (p && p.kind === 'pf-product' && mistake === 'count-slip') return '외항끼리 곱해요';
    return HINTS[mistake] || HINTS['count-slip'];
  }

  // ---------- 판 ----------
  function makeUnique(kind, seen, r, opts) {
    var t, p;
    for (t = 0; t < 40; t++) {
      p = makeProblem(kind, r, opts);
      if (!seen[p.key]) { seen[p.key] = true; return p; }
    }
    return p;
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), seen = {}, kinds, picks, out, rest, i, t, ok, lst;
    if (lab >= 1 && lab <= 6) return LAB_KINDS[lab].map(function (k) { return makeUnique(k, seen, r); });
    picks = [];
    for (i = 1; i <= 6; i++) picks.push(pickOne(PRACTICE_KINDS[i], r));
    rest = shuffle([].concat.apply([], [1, 2, 3, 4, 5, 6].map(function (l) { return PRACTICE_KINDS[l]; })).filter(function (k) { return picks.indexOf(k) < 0; }), r);
    picks = picks.concat(rest.slice(0, 4));
    for (t = 0; t < 200; t++) {
      kinds = shuffle(picks, r); ok = true;
      for (i = 1; i < kinds.length; i++) if (KIND_LAB[kinds[i]] === KIND_LAB[kinds[i - 1]]) { ok = false; break; }
      if (ok) break;
    }
    out = kinds.map(function (k) { return makeUnique(k, seen, r); });
    lst = out;
    return lst;
  }

  global.PropCore = {
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, KIND_LAB: KIND_LAB, HINTS: HINTS, STORY_CONTEXTS: STORY_CONTEXTS, SHARE_CONTEXTS: SHARE_CONTEXTS,
    randInt: randInt, gcd: gcd, lcm: lcm, josa: josa, ratioText: ratioText, eqText: eqText,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PropCore;
})(typeof window !== 'undefined' ? window : globalThis);
