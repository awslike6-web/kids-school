// 1-1 수학 「50까지의 수 탐험관」 문제 만들기 (window.Number50Core, 화면 없음) — docs/math_1-1_number50_spec.md
// 읽기 낱말은 100까지의 수 부품(HundredCore)을 그대로 쓴다
(function (global) {
  'use strict';

  var H = global.HundredCore;
  var POOL = [10, 20, 30, 40, 50, 12, 23, 34, 45, 16, 27, 38, 49, 15, 25, 35, 42]; // 3관 선 잇기에 나오는 수(옛 화면 그대로)
  var CARS = 7;
  var BLANKS = 3;
  var LINES = 12; // 네 수 × 줄 사이 세 곳

  var KINDS = {
    1: ['partner-near', 'partner-mid', 'partner-far'],
    2: ['grid-teen', 'grid-twenty', 'grid-high'],
    4: ['train', 'bigger', 'smaller']
  };

  function rand(lo, hi, rng) { return H.randInt(lo, hi, rng || Math.random); }

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = rand(0, i, rng);
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 오답 두 개까지: 후보를 차례로 보고 정답·중복·범위 밖을 뺀 뒤, 모자라면 가까운 수로 채운다
  function wrongs(answer, list, lo, hi) {
    var out = [];
    function put(v, mistake) {
      if (out.length >= 2 || v === answer || v < lo || v > hi) return;
      if (out.some(function (w) { return w.token === String(v); })) return;
      out.push({ token: String(v), mistake: mistake });
    }
    list.forEach(function (c) { put(c[0], c[1]); });
    [1, -1, 2, -2].forEach(function (d) { put(answer + d, 'near'); });
    return out;
  }

  function partner(kind, rng) {
    var range = { 'partner-near': [7, 9], 'partner-mid': [4, 6], 'partner-far': [1, 3] }[kind];
    var n = rand(range[0], range[1], rng);
    return { kind: kind, n: n, answerText: String(10 - n) };
  }

  function grid(kind, rng) {
    var t = kind === 'grid-teen' ? 1 : kind === 'grid-twenty' ? 2 : rand(3, 4, rng);
    var o = rand(1, 9, rng);
    return { kind: kind, t: t, o: o, n: t * 10 + o, answerText: String(t * 10 + o) };
  }

  // 2관 한 문제의 세 질문: 묶음 → 낱개 → 모두
  function gridSteps(p) {
    return [
      { id: 'tens', question: '10개씩 묶음은 몇 개예요?', answer: String(p.t), hint: '긴 막대를 하나씩 세어 봐요.', wrongs: wrongs(p.t, [[p.o, 'swap'], [p.t + 1, 'near']], 1, 9), explain: '긴 막대 하나가 10개씩 묶음 1개예요.' },
      { id: 'ones', question: '낱개는 몇 개예요?', answer: String(p.o), hint: '작은 조각을 하나씩 세어 봐요.', wrongs: wrongs(p.o, [[p.t, 'swap'], [p.o + 1, 'near']], 0, 9), explain: '묶음이 되지 않은 작은 조각이 낱개예요.' },
      { id: 'all', question: '모두 얼마예요?', answer: String(p.n), hint: '묶음 수를 앞에, 낱개 수를 뒤에 써요.', wrongs: wrongs(p.n, [[p.o * 10 + p.t, 'swap'], [p.t + p.o, 'add']], 1, 99), explain: '묶음이 ' + p.t * 10 + ', 낱개가 ' + p.o + '. 모두 ' + p.n + '. 읽을 때는 ' + H.readSino(p.n) + ', ' + H.readNative(p.n) + '.' }
    ];
  }

  function train(rng) {
    var start = rand(1, 50 - CARS + 1, rng);
    var spots = [];
    for (var i = 0; i < CARS; i += 1) spots.push(i);
    var blanks = shuffle(spots, rng).slice(0, BLANKS).sort(function (a, b) { return a - b; });
    return { kind: 'train', start: start, blanks: blanks, steps: blanks.map(function (at) { return { at: at, answerText: String(start + at) }; }) };
  }

  // 기차 빈칸 하나의 질문. 왼쪽 빈칸부터 채우므로 앞 칸은 늘 보인다
  function trainStep(p, at) {
    var n = p.start + at;
    var nextShown = p.blanks.indexOf(at + 1) < 0;
    var hint = at > 0 ? '앞 칸보다 1만큼 더 큰 수예요.' : nextShown ? '뒤 칸보다 1만큼 더 작은 수예요.' : '보이는 수에서 거꾸로 하나씩 세어 봐요.';
    var explain = at > 0 ? (n - 1) + ' 바로 다음 수는 ' + n + '.' : (n + 1) + ' 바로 앞의 수는 ' + n + '.';
    // 정답이 늘 가운데 수가 되지 않게 부호를 수마다 달리한다
    var ten = n % 2 ? 10 : -10;
    var one = n % 4 < 2 ? 1 : -1;
    return { question: '반짝이는 칸에 들어갈 수는?', answer: String(n), hint: hint, explain: explain, wrongs: wrongs(n, [[n + ten, 'ten'], [n + one, 'near']], 1, 50) };
  }

  function compare(kind, rng) {
    var a = rand(1, 50, rng);
    var b = rand(1, 49, rng);
    if (b >= a) b += 1;
    var answer = kind === 'bigger' ? Math.max(a, b) : Math.min(a, b);
    return { kind: kind, a: a, b: b, answerText: String(answer) };
  }

  function compareStep(p) {
    var big = p.kind === 'bigger';
    var ans = Number(p.answerText);
    var same = Math.floor(p.a / 10) === Math.floor(p.b / 10);
    var word = big ? '더 큰 수' : '더 작은 수';
    var why = same ? '10개씩 묶음 수가 같으니 낱개를 비교해요. ' : '10개씩 묶음 수부터 비교해요. ' + (big ? '묶음이 더 많은 쪽이 커요. ' : '묶음이 더 적은 쪽이 작아요. ');
    return { question: '두 수 중 ' + word + '는?', answer: p.answerText, wrongs: [{ token: String(p.a + p.b - ans), mistake: 'reverse' }], hint: '10개씩 묶음 수부터 비교해 봐요.', explain: why + word + '는 ' + ans + '.' };
  }

  function make(kind, rng) {
    if (kind.indexOf('partner') === 0) return partner(kind, rng);
    if (kind.indexOf('grid') === 0) return grid(kind, rng);
    return kind === 'train' ? train(rng) : compare(kind, rng);
  }

  function makeRound(lab, rng) { return KINDS[lab].map(function (k) { return make(k, rng); }); }

  // 3관 선 잇기 판: 네 수를 네 줄에 저마다 섞어 놓는다
  function makeBoard(rng) {
    var nums = shuffle(POOL, rng).slice(0, 4);
    return { nums: nums, cols: [0, 1, 2, 3].map(function () { return shuffle(nums, rng); }) };
  }

  // 두 카드를 이을 수 있는지: 'same'(같은 줄) · 'far'(옆 줄이 아님) · 'wrong'(다른 수) · 'ok'
  function link(a, b) {
    if (a.col === b.col) return 'same';
    if (Math.abs(a.col - b.col) !== 1) return 'far';
    return a.n === b.n ? 'ok' : 'wrong';
  }

  global.Number50Core = {
    KINDS: KINDS, POOL: POOL, CARS: CARS, LINES: LINES,
    makeRound: makeRound, wrongs: wrongs, gridSteps: gridSteps, trainStep: trainStep, compareStep: compareStep,
    makeBoard: makeBoard, link: link, readSino: H.readSino, readNative: H.readNative
  };
})(typeof window !== 'undefined' ? window : globalThis);
