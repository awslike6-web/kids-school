// 초등 6학년 2학기 '5. 원의 둘레와 넓이' 순수 계산 (CAreaCore, docs/math_6-2_carea_spec.md)
// 원주와 지름 · 원주율 · 원주·지름 구하기 · 넓이 어림 · 넓이 구하기 · 여러 가지 넓이. 값은 0.01 단위 정수(c)로만 셈
(function (global) {
  'use strict';

  var R = global.RatioCore || (typeof require === 'function' ? require('./ratio-core.js') : null);
  var josa = R.josa;
  var MAX_TRIES = 400;

  var LAB_KINDS = {
    1: ['hexa-peri', 'square-peri', 'circ-range'],
    2: ['pi-div', 'est-circ', 'est-dia'],
    3: ['circ-d', 'circ-r', 'dia-from-c'],
    4: ['sq-out', 'sq-in', 'area-range'],
    5: ['cut-side', 'area-r', 'area-d'],
    6: ['half-area', 'ring-area', 'sq-minus']
  };
  // 7관: pi-div는 답이 늘 3.14라 빼기 (검토 #13)
  var PRACTICE_KINDS = { 1: LAB_KINDS[1], 2: ['est-circ', 'est-dia'], 3: LAB_KINDS[3], 4: LAB_KINDS[4], 5: LAB_KINDS[5], 6: LAB_KINDS[6] };
  var KIND_LAB = {};
  (function () { for (var lab in LAB_KINDS) LAB_KINDS[lab].forEach(function (k) { KIND_LAB[k] = Number(lab); }); })();
  var RANGE_KINDS = { 'circ-range': true, 'area-range': true };

  var HINTS = {
    'side-d': '정육각형 한 변은 반지름이에요', 'four-r': '한 변의 길이를 먼저 봐요', 'two-d': '한 변의 길이를 먼저 봐요',
    'square': '정육각형은 × 3, 정사각형은 × 4', 'three': '정육각형은 × 3, 정사각형은 × 4', 'six': '정육각형은 × 3, 정사각형은 × 4',
    'low': '지름의 3배보다 길고 4배보다 짧아요', 'high': '지름의 3배보다 길고 4배보다 짧아요', 'range-r': '반지름 말고 지름의 몇 배인지 봐요',
    'twice': '지름의 3배보다 길고 4배보다 짧아요', 'six-r': '지름의 3배보다 길고 4배보다 짧아요',
    'by-r': '원주를 지름으로 나눠요', 'sub': '원주를 지름으로 나눠요', 'approx': '어림 말고 정확히 나눠요',
    'radius': '반지름이면 먼저 × 2로 지름', 'add': '지름에 3을 곱해요', 'four': '원주율 3을 곱해요',
    'mul': '원주 ÷ 3이에요', 'sub3': '원주 ÷ 3이에요', 'est-r': '원주 ÷ 3이 지름이에요',
    'double': '원주 = 지름 × 원주율이에요', 'no-double': '반지름이면 먼저 × 2로 지름', 'area': '원주 = 지름 × 원주율이에요',
    'c-sub': '원주 ÷ 원주율이에요', 'c-half': '원주 ÷ 원주율이 지름이에요', 'c-diam': '지름을 반으로 나눠요', 'c-quarter': '지름을 한 번만 반으로 나눠요',
    'r-square': '정사각형 넓이 = 한 변 × 한 변', 'in': '정사각형 넓이 = 한 변 × 한 변', 'peri': '넓이는 한 변 × 한 변이에요',
    'big-side': '정사각형 한 변은 지름이에요', 'no-half': '지름 × 지름 ÷ 2예요', 'diag-sum': '지름 × 지름 ÷ 2예요',
    'a-low': '안 정사각형보다 넓고 밖보다 좁아요', 'a-high': '안 정사각형보다 넓고 밖보다 좁아요', 'a-circ': '둘레 말고 넓이를 견줘요',
    'a-radius': '정사각형 한 변·대각선은 지름이에요', 'a-double': '정사각형 한 변·대각선은 지름이에요',
    'whole': '가로는 원주의 반이에요', 'height': '가로는 원주의 반, 세로는 반지름', 'diam': '가로는 원주의 반, 세로는 반지름',
    'width': '세로는 반지름이에요',
    'circ': '반지름 × 반지름 × 원주율이에요', 'diam-sq': '지름이면 ÷ 2로 반지름부터', 'no-r': '반지름을 두 번 곱해요',
    'half': '반지름 × 반지름 × 원주율이에요',
    'h-whole': '반원은 원의 넓이 ÷ 2예요', 'h-quarter': '반원은 원의 넓이 ÷ 2예요', 'h-diam': '지름이면 ÷ 2로 반지름부터', 'h-circ': '둘레가 아니라 넓이예요',
    'diff-sq': '큰 원 넓이 − 작은 원 넓이예요', 'big-only': '큰 원 넓이 − 작은 원 넓이예요', 'sum': '더하지 말고 빼요',
    's-circle': '정사각형 − 원의 넓이예요', 's-square': '정사각형 − 원의 넓이예요', 's-circ': '원주 말고 원의 넓이를 빼요', 's-peri': '둘레가 아니라 넓이를 빼요',
    'count-slip': '다시 천천히 계산해 봐요'
  };

  // ---------- 난수·작은 도우미 ----------
  var fallbackState = 864213579;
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
  function randEven(lo, hi, r) { return 2 * randInt(Math.ceil(lo / 2), Math.floor(hi / 2), r); }
  // 0.01 단위 정수 → 글 (끝 0 없음, 1,000 이상 쉼표)
  function fmtC(c) {
    var neg = c < 0, a = Math.abs(c), ip = Math.floor(a / 100), fp = a % 100, s = String(ip), out;
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (fp === 0) out = s;
    else if (fp % 10 === 0) out = s + '.' + (fp / 10);
    else out = s + '.' + (fp < 10 ? '0' : '') + fp;
    return (neg ? '-' : '') + out;
  }
  function piOf(r) { return pickRng(r)() < 0.7 ? 314 : 310; }
  function piText(pi) { return fmtC(pi); }
  function cm(c) { return fmtC(c) + ' cm'; }
  function sq(c) { return fmtC(c) + ' cm²'; }

  // ---------- 문제 꼴 ----------
  function base(kind, question, answerC, explain, key) {
    var p = { kind: kind, lab: KIND_LAB[kind], mode: RANGE_KINDS[kind] ? 'range' : 'num', question: question, explain: explain, key: kind + ':' + key, cands: [] };
    if (answerC !== null) { p.answerValue = answerC; p.answerText = fmtC(answerC); }
    return p;
  }
  function numCand(p, c, mistake) { p.cands.push({ value: c, text: fmtC(c), mistake: mistake }); }
  function rangeText(lo, hi, unit, wide) { return fmtC(lo) + ' ' + unit + (wide ? '보다 넓고 ' : '보다 길고 ') + fmtC(hi) + ' ' + unit + (wide ? '보다 좁아요' : '보다 짧아요'); }
  function rangeCand(p, lo, hi, mistake) { p.cands.push({ text: rangeText(lo, hi, p.unit, p.wide), cells: [lo, hi], mistake: mistake }); }
  function setPi(p, pi) { p.pi = pi; p.chip = '원주율 ' + piText(pi); }
  function endWith(c) { return josa(fmtC(c), '이에요') + '.'; }
  function rase(n) { return josa(String(n), '이라') + '서'; }

  // ---------- 1관 원주와 지름 ----------
  function makeHexa(r) {
    var d = randEven(4, 20, r), h = d / 2, ans = 3 * d * 100, p;
    p = base('hexa-peri', '지름 ' + d + ' cm인 원 안 정육각형의 둘레는 몇 cm?', ans,
      '정육각형 한 변은 반지름 ' + h + ' cm라서 둘레는 ' + h + ' × 6 = ' + endWith(ans), d);
    p.draw = { type: 'poly', show: 'hexa', label: '지름 ' + d + ' cm' };
    p.solved = { text: '정육각형 둘레 ' + cm(ans) };
    p.step = h * 100;
    numCand(p, 6 * d * 100, 'side-d');
    numCand(p, 4 * h * 100, 'four-r');
    numCand(p, 4 * d * 100, 'square');
    return p;
  }
  function makeSquare(r) {
    var d = randInt(3, 15, r), ans = 4 * d * 100, p;
    p = base('square-peri', '지름 ' + d + ' cm인 원 밖 정사각형의 둘레는 몇 cm?', ans,
      '정사각형 한 변은 지름 ' + d + ' cm라서 둘레는 ' + d + ' × 4 = ' + endWith(ans), d);
    p.draw = { type: 'poly', show: 'square', label: '지름 ' + d + ' cm' };
    p.solved = { text: '정사각형 둘레 ' + cm(ans) };
    p.step = 100;
    numCand(p, 3 * d * 100, 'three');
    numCand(p, 2 * d * 100, 'two-d');
    numCand(p, 6 * d * 100, 'six');
    return p;
  }
  function makeCircRange(r) {
    var d = randInt(3, 15, r), p;
    p = base('circ-range', '지름 ' + d + ' cm인 원의 원주는?', null,
      '지름 ' + d + ' cm의 3배 ' + (3 * d) + ' cm보다 길고 4배 ' + (4 * d) + ' cm보다 짧아' + '요.', d);
    p.unit = 'cm'; p.wide = false;
    p.answerText = rangeText(3 * d * 100, 4 * d * 100, 'cm', false);
    p.cells = [3 * d * 100, 4 * d * 100];
    p.explain = '원주는 지름 ' + d + ' cm의 3배 ' + (3 * d) + ' cm보다 길고 4배 ' + (4 * d) + ' cm보다 짧아서 답은 「' + p.answerText + '」예요.';
    p.draw = { type: 'poly', show: 'both', label: '지름 ' + d + ' cm' };
    p.solved = { text: '정육각형 ' + (3 * d) + ' cm < 원주 < 정사각형 ' + (4 * d) + ' cm' };
    rangeCand(p, 2 * d * 100, 3 * d * 100, 'low');
    rangeCand(p, d * 100, 2 * d * 100, 'twice');
    if (d % 2 === 0) rangeCand(p, 3 * d * 50, 4 * d * 50, 'range-r');
    rangeCand(p, 4 * d * 100, 5 * d * 100, 'high');
    rangeCand(p, 5 * d * 100, 6 * d * 100, 'six-r');
    return p;
  }

  // ---------- 2관 원주율 ----------
  function makePiDiv(r) {
    var d = randInt(2, 12, r), C = d * 314, p;
    p = base('pi-div', '원주 ÷ 지름은 얼마예요?', 314, fmtC(C) + ' ÷ ' + d + ' = 3.14예요. 원의 크기와 상관없이 같은 이 값이 원주율이에요.', d);
    p.fact = '원주가 ' + fmtC(C) + ' cm, 지름이 ' + d + ' cm인 원이에요.';
    p.step = 10;
    if (d % 2 === 0) numCand(p, 628, 'by-r');
    numCand(p, C - d * 100, 'sub');
    numCand(p, 300, 'approx');
    return p;
  }
  function makeEstCirc(r) {
    var byR = coin(r), d = byR ? randEven(4, 20, r) : randInt(4, 20, r), h = d / 2, ans = 3 * d * 100, p;
    p = base('est-circ', (byR ? '반지름 ' + h : '지름 ' + d) + ' cm인 원의 원주는 약 몇 cm?', ans,
      (byR ? '지름은 ' + h + ' × 2 = ' + d + ' cm, ' : '') + d + ' × 3 = ' + rase(3 * d) + ' 약 ' + endWith(ans), (byR ? 'r' : 'd') + d);
    p.form = byR ? 'r' : 'd';
    p.chip = '원주율을 3으로 어림';
    p.step = 300;
    if (byR) numCand(p, 3 * h * 100, 'radius');
    numCand(p, (d + 3) * 100, 'add');
    numCand(p, 4 * d * 100, 'four');
    if (!byR && d % 2 === 0) numCand(p, 6 * d * 100, 'double');
    return p;
  }
  function makeEstDia(r) {
    var d = randInt(3, 15, r), C = 3 * d, ans = d * 100, p;
    p = base('est-dia', '원주가 ' + C + ' cm인 원의 지름은 약 몇 cm?', ans,
      C + ' ÷ 3 = ' + rase(d) + ' 지름은 약 ' + endWith(ans), d);
    p.chip = '원주율을 3으로 어림';
    p.step = 100;
    numCand(p, C * 3 * 100, 'mul');
    numCand(p, (C - 3) * 100, 'sub3');
    if (d % 2 === 0) numCand(p, d * 50, 'est-r');
    return p;
  }

  // ---------- 3관 원주·지름 구하기 ----------
  function makeCircD(r) {
    var d = randInt(3, 16, r), pi = piOf(r), ans = d * pi, p;
    p = base('circ-d', '지름 ' + d + ' cm인 원의 원주는 몇 cm?', ans, d + ' × ' + piText(pi) + ' = ' + endWith(ans), d + '/' + pi);
    setPi(p, pi);
    p.draw = { type: 'circle', mark: 'd', label: d + ' cm' };
    p.solved = { text: '원주 ' + cm(ans) };
    p.step = pi;
    if (d % 2 === 0) numCand(p, d / 2 * pi, 'radius');
    numCand(p, 2 * d * pi, 'double');
    numCand(p, d * 100 + pi, 'add');
    return p;
  }
  function makeCircR(r) {
    var h = randInt(2, 8, r), d = 2 * h, pi = piOf(r), ans = d * pi, p;
    p = base('circ-r', '반지름 ' + h + ' cm인 원의 원주는 몇 cm?', ans,
      '지름은 ' + h + ' × 2 = ' + d + ' cm, ' + d + ' × ' + piText(pi) + ' = ' + endWith(ans), h + '/' + pi);
    setPi(p, pi);
    p.draw = { type: 'circle', mark: 'r', label: h + ' cm' };
    p.solved = { text: '원주 ' + cm(ans) };
    p.step = pi;
    numCand(p, h * pi, 'no-double');
    numCand(p, h * h * pi, 'area');
    numCand(p, d * 100 + pi, 'add');
    return p;
  }
  function makeDiaFromC(r) {
    var askR = coin(r), d = askR ? randEven(4, 12, r) : randInt(3, 12, r), h = d / 2, pi = piOf(r), C = d * pi, ans = (askR ? h : d) * 100, p;
    p = base('dia-from-c', '원주가 ' + fmtC(C) + ' cm인 원의 ' + (askR ? '반지름' : '지름') + '은 몇 cm?', ans,
      fmtC(C) + ' ÷ ' + piText(pi) + ' = ' + rase(d) + ' ' + (askR ? '지름 ' + d + ' cm, 반지름은 ' + d + ' ÷ 2 = ' + endWith(ans) : '지름은 ' + endWith(ans)), (askR ? 'r' : 'd') + d + '/' + pi);
    p.form = askR ? 'r' : 'd';
    setPi(p, pi);
    p.step = 100;
    numCand(p, C - pi, 'c-sub');
    if (askR) {
      numCand(p, d * 100, 'c-half');
      if (h % 2 === 0) numCand(p, h * 50, 'c-quarter');
    } else {
      if (d % 2 === 0) numCand(p, h * 100, 'c-diam');
      numCand(p, 2 * d * 100, 'double');
    }
    return p;
  }

  // ---------- 4관 넓이 어림 ----------
  // byD: 지름으로 줌(반지름 짝수 아님도 됨). 밖 = 지름², 안 = 지름² ÷ 2
  function sqNums(r) {
    var byD = coin(r), h = randInt(2, 10, r), d = 2 * h;
    return { byD: byD, h: h, d: d, out: d * d * 100, inn: d * d * 50, label: byD ? '지름 ' + d + ' cm' : '반지름 ' + h + ' cm', mark: byD ? 'd' : 'r' };
  }
  function makeSqOut(r) {
    var s = sqNums(r), p;
    p = base('sq-out', s.label + '인 원 밖 정사각형 넓이는 몇 cm²?', s.out,
      (s.byD ? '' : '한 변은 지름 ' + s.h + ' × 2 = ' + s.d + ' cm, ') + s.d + ' × ' + s.d + ' = ' + endWith(s.out), (s.byD ? 'd' : 'r') + s.h);
    p.form = s.mark;
    p.draw = { type: 'squares', show: 'out', mark: s.mark, label: (s.byD ? s.d : s.h) + ' cm' };
    p.solved = { text: '밖 정사각형 ' + sq(s.out) };
    p.step = s.d * 100;
    numCand(p, s.h * s.h * 100, 'r-square');
    numCand(p, s.inn, 'in');
    numCand(p, s.d * 4 * 100, 'peri');
    if (s.byD) numCand(p, 4 * s.out, 'big-side');
    return p;
  }
  function makeSqIn(r) {
    var s = sqNums(r), p;
    p = base('sq-in', s.label + '인 원 안 정사각형 넓이는 몇 cm²?', s.inn,
      (s.byD ? '' : '지름은 ' + s.h + ' × 2 = ' + s.d + ' cm, ') + '지름 × 지름 ÷ 2 = ' + s.d + ' × ' + s.d + ' ÷ 2 = ' + endWith(s.inn), (s.byD ? 'd' : 'r') + s.h);
    p.form = s.mark;
    p.draw = { type: 'squares', show: 'in', mark: s.mark, label: (s.byD ? s.d : s.h) + ' cm' };
    p.solved = { text: '안 정사각형 ' + sq(s.inn) };
    p.step = s.d * 100;
    numCand(p, s.out, 'no-half');
    numCand(p, s.h * s.h * 100, 'r-square');
    numCand(p, s.d * 2 * 100, 'diag-sum');
    return p;
  }
  function makeAreaRange(r) {
    var s = sqNums(r), p;
    p = base('area-range', s.label + '인 원의 넓이는?', null, '', (s.byD ? 'd' : 'r') + s.h);
    p.form = s.mark;
    p.unit = 'cm²'; p.wide = true;
    p.answerText = rangeText(s.inn, s.out, 'cm²', true);
    p.cells = [s.inn, s.out];
    p.explain = '안 정사각형 ' + fmtC(s.inn) + ' cm²보다 넓고 밖 정사각형 ' + fmtC(s.out) + ' cm²보다 좁아서 답은 「' + p.answerText + '」예요.';
    p.draw = { type: 'squares', show: 'both', mark: s.mark, label: (s.byD ? s.d : s.h) + ' cm' };
    p.solved = { text: '안 ' + fmtC(s.inn) + ' cm² < 원 < 밖 ' + fmtC(s.out) + ' cm²' };
    rangeCand(p, s.h * s.h * 100, s.inn, 'a-low');
    rangeCand(p, s.h * s.h * 50, s.h * s.h * 100, 'a-radius');
    rangeCand(p, s.out, 2 * s.out, 'a-high');
    rangeCand(p, 2 * s.out, 4 * s.out, 'a-double');
    rangeCand(p, 3 * s.d * 100, 4 * s.d * 100, 'a-circ');
    return p;
  }

  // ---------- 5관 넓이 구하기 ----------
  function makeCutSide(r) {
    var h = randInt(2, 8, r), pi = piOf(r), askW = pickRng(r)() < 0.6, W = h * pi, ans = askW ? W : h * 100, p;
    p = base('cut-side', '직사각형의 ' + (askW ? '가로' : '세로') + '는 몇 cm?', ans,
      askW ? '가로는 원주의 반이라 ' + (2 * h) + ' × ' + piText(pi) + ' × 1/2 = ' + endWith(ans) : '세로는 원의 반지름이라 ' + endWith(ans), (askW ? 'w' : 'h') + h + '/' + pi);
    p.form = askW ? 'w' : 'h';
    p.fact = '반지름 ' + h + ' cm인 원을 잘게 잘라 직사각형 꼴로 붙였어요.';
    setPi(p, pi);
    p.draw = { type: 'cut', width: '원주 × 1/2', height: '반지름' };
    p.solved = { width: cm(W), height: h + ' cm' };
    if (askW) {
      p.step = pi;
      numCand(p, 2 * W, 'whole');
      numCand(p, h * 100, 'height');
      numCand(p, 2 * h * 100, 'diam');
    } else {
      p.step = 100;
      numCand(p, W, 'width');
      numCand(p, 2 * h * 100, 'diam');
      numCand(p, 2 * W, 'whole');
    }
    return p;
  }
  function makeAreaR(r) {
    var h = randInt(2, 8, r), pi = piOf(r), ans = h * h * pi, p;
    p = base('area-r', '반지름 ' + h + ' cm인 원의 넓이는 몇 cm²?', ans,
      h + ' × ' + h + ' = ' + (h * h) + ', ' + (h * h) + ' × ' + piText(pi) + ' = ' + endWith(ans), h + '/' + pi);
    setPi(p, pi);
    p.draw = { type: 'circle', mark: 'r', label: h + ' cm' };
    p.solved = { text: '넓이 ' + sq(ans) };
    p.step = pi;
    numCand(p, 2 * h * pi, 'circ');
    numCand(p, 4 * h * h * pi, 'diam-sq');
    numCand(p, h * pi, 'no-r');
    return p;
  }
  function makeAreaD(r) {
    var d = randEven(4, 16, r), h = d / 2, pi = piOf(r), ans = h * h * pi, p;
    p = base('area-d', '지름 ' + d + ' cm인 원의 넓이는 몇 cm²?', ans,
      '반지름은 ' + d + ' ÷ 2 = ' + h + ' cm, ' + h + ' × ' + h + ' × ' + piText(pi) + ' = ' + endWith(ans), d + '/' + pi);
    setPi(p, pi);
    p.draw = { type: 'circle', mark: 'd', label: d + ' cm' };
    p.solved = { text: '넓이 ' + sq(ans) };
    p.step = pi;
    numCand(p, d * d * pi, 'diam-sq');
    numCand(p, d * pi, 'circ');
    numCand(p, d * d * pi / 2, 'half');
    return p;
  }

  // ---------- 6관 여러 가지 넓이 ----------
  function makeHalf(r) {
    var byD = coin(r), h = randInt(2, 8, r), d = 2 * h, pi = piOf(r), whole = h * h * pi, ans = whole / 2, p;
    p = base('half-area', (byD ? '지름 ' + d : '반지름 ' + h) + ' cm인 반원의 넓이는 몇 cm²?', ans,
      (byD ? '반지름 ' + h + ' cm, ' : '') + '원의 넓이 ' + h + ' × ' + h + ' × ' + piText(pi) + ' = ' + fmtC(whole) + ', ÷ 2 = ' + endWith(ans), (byD ? 'd' : 'r') + h + '/' + pi);
    p.form = byD ? 'd' : 'r';
    setPi(p, pi);
    p.draw = { type: 'shaded', shape: 'half', labels: { main: (byD ? '지름 ' + d : '반지름 ' + h) + ' cm', mark: byD ? 'd' : 'r' } };
    p.solved = { text: '반원 ' + sq(ans) };
    p.step = pi;
    numCand(p, whole, 'h-whole');
    if ((whole / 4) === Math.floor(whole / 4)) numCand(p, whole / 4, 'h-quarter');
    if (byD) numCand(p, d * d * pi / 2, 'h-diam');
    numCand(p, h * pi, 'h-circ');
    return p;
  }
  function makeRing(r) {
    var B = randInt(3, 8, r), s = randInt(1, B - 1, r), pi = piOf(r), big = B * B * pi, small = s * s * pi, ans = big - small, p;
    p = base('ring-area', '색칠한 고리의 넓이는 몇 cm²?', ans,
      '큰 원 ' + fmtC(big) + ' − 작은 원 ' + fmtC(small) + ' = ' + endWith(ans), B + ',' + s + '/' + pi);
    p.fact = '같은 중심, 큰 원 반지름 ' + B + ' cm · 작은 원 반지름 ' + s + ' cm';
    setPi(p, pi);
    p.draw = { type: 'shaded', shape: 'ring', labels: { big: B + ' cm', small: s + ' cm' } };
    p.solved = { text: '고리 ' + sq(ans) };
    p.step = pi;
    numCand(p, (B - s) * (B - s) * pi, 'diff-sq');
    numCand(p, big, 'big-only');
    numCand(p, big + small, 'sum');
    return p;
  }
  function makeSqMinus(r) {
    var a = randEven(4, 16, r), h = a / 2, pi = piOf(r), circle = h * h * pi, ans = a * a * 100 - circle, p;
    p = base('sq-minus', '색칠한 부분의 넓이는 몇 cm²?', ans,
      '정사각형 ' + a + ' × ' + a + ' = ' + (a * a) + ', 원 ' + h + ' × ' + h + ' × ' + piText(pi) + ' = ' + fmtC(circle) + ', 빼면 ' + endWith(ans), a + '/' + pi);
    p.fact = '한 변 ' + a + ' cm인 정사각형 안에 꼭 맞는 원을 뺀 부분';
    setPi(p, pi);
    p.draw = { type: 'shaded', shape: 'sq-minus', labels: { main: a + ' cm' } };
    p.solved = { text: '색칠한 부분 ' + sq(ans) };
    p.step = pi;
    numCand(p, circle, 's-circle');
    numCand(p, a * a * 100, 's-square');
    numCand(p, a * a * 100 - a * pi, 's-circ');
    numCand(p, 4 * a * 100 - a * pi, 's-peri');
    return p;
  }

  var MAKERS = {
    'hexa-peri': makeHexa, 'square-peri': makeSquare, 'circ-range': makeCircRange,
    'pi-div': makePiDiv, 'est-circ': makeEstCirc, 'est-dia': makeEstDia,
    'circ-d': makeCircD, 'circ-r': makeCircR, 'dia-from-c': makeDiaFromC,
    'sq-out': makeSqOut, 'sq-in': makeSqIn, 'area-range': makeAreaRange,
    'cut-side': makeCutSide, 'area-r': makeAreaR, 'area-d': makeAreaD,
    'half-area': makeHalf, 'ring-area': makeRing, 'sq-minus': makeSqMinus
  };

  function cleanCands(p) {
    var seen = {}, out = [];
    seen[p.answerText] = true;
    p.cands.forEach(function (c) {
      if (seen[c.text]) return;
      if (c.value !== undefined && (!(c.value > 0) || c.value !== Math.floor(c.value) || c.value === p.answerValue)) return;
      if (c.cells && (c.cells[0] <= 0 || c.cells[1] <= c.cells[0])) return;
      seen[c.text] = true;
      out.push(c);
    });
    p.cands = out;
    return p;
  }
  function makeProblem(kind, rng) {
    var r = pickRng(rng), t, p;
    if (!MAKERS[kind]) throw new Error('unknown kind ' + kind);
    for (t = 0; t < MAX_TRIES; t++) {
      p = MAKERS[kind](r);
      if (p) return cleanCands(p);
    }
    throw new Error('cannot make ' + kind);
  }

  // ---------- 보기 ----------
  var SLOTS = ['small', 'middle', 'big'];
  // 정답 자리를 먼저 고르고 자연 오답으로 채움 → 모자라면 메움(± step)
  function pickNum(p, r) {
    var ans = p.answerValue, step = p.step || 100, small = [], big = [], i, order, want, got;
    p.cands.forEach(function (c) { (c.value < ans ? small : big).push(c); });
    small = shuffle(small, r); big = shuffle(big, r);
    function slips(dir) {
      var out = [], k, v;
      for (k = 1; k <= 3; k++) {
        v = ans + dir * k * step;
        if (v > 0 && !p.cands.some(function (c) { return c.value === v; })) out.push({ value: v, text: fmtC(v), mistake: 'count-slip' });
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
  // 범위 보기: 아래 경계로 줄 세워 정답 자리(작은·가운데·큰)를 먼저 고르고, 두 칸 다수결로 안 찍히는 짝 (검토 #8)
  function pickCells(p, r) {
    var lo = p.cells[0], below = shuffle(p.cands.filter(function (c) { return c.cells[0] < lo; }), r),
      above = shuffle(p.cands.filter(function (c) { return c.cells[0] > lo; }), r), order, i, a, b, nS, x, y;
    order = shuffle(SLOTS, r);
    for (i = 0; i < order.length; i++) {
      nS = SLOTS.indexOf(order[i]);
      a = nS === 0 ? above : below; b = nS === 2 ? below : above;
      for (x = 0; x < a.length; x++) for (y = 0; y < b.length; y++) {
        if (a[x] === b[y]) continue;
        if (nS !== 1 && y <= x && a === b) continue;
        if (!majorityAnswer(p.cells, a[x].cells, b[y].cells)) return [a[x], b[y]];
      }
    }
    return below.concat(above).slice(0, 2);
  }
  function wrongChoices(p, rng) {
    var r = pickRng(rng), list = p.mode === 'range' ? pickCells(p, r) : pickNum(p, r);
    return list.map(function (c) { return { text: c.text, mistake: c.mistake }; });
  }

  function hintFor(mistake, p) {
    var lab = p && p.lab;
    if (lab === 3 && /^(add|four)$/.test(mistake)) return '원주율을 곱해요';
    if (lab === 2 && mistake === 'radius') return '반지름이면 먼저 × 2로 지름';
    if (lab === 3 && mistake === 'double' && p.kind === 'dia-from-c') return '원주 ÷ 원주율이 지름이에요';
    if (lab === 3 && mistake === 'radius') return '지름 × 원주율이에요';
    if (p && p.kind === 'sq-in' && mistake === 'r-square') return '반지름 말고 지름 × 지름 ÷ 2예요';
    if (p && p.kind === 'sq-in' && mistake === 'count-slip') return '지름 × 지름 ÷ 2예요';
    if (p && p.kind === 'dia-from-c' && mistake === 'count-slip') return '원주 ÷ 원주율이에요';
    if (p && p.kind === 'sq-out' && mistake === 'count-slip') return '한 변은 지름이에요';
    return HINTS[mistake] || HINTS['count-slip'];
  }

  // ---------- 판 ----------
  function makeUnique(kind, seen, r) {
    var t, p;
    for (t = 0; t < 40; t++) {
      p = makeProblem(kind, r);
      if (!seen[p.key]) { seen[p.key] = true; return p; }
    }
    return p;
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), seen = {}, kinds, picks, rest, i, t, ok;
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
    return kinds.map(function (k) { return makeUnique(k, seen, r); });
  }

  global.CAreaCore = {
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, KIND_LAB: KIND_LAB, HINTS: HINTS,
    randInt: randInt, josa: josa, fmtC: fmtC,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CAreaCore;
})(typeof window !== 'undefined' ? window : globalThis);
