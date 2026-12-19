// 3-1 수학 6단원 분수와 소수: 연습 문제·보기·힌트 (FracDec3Practice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §4·§8. 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, pic? }와 문제 위에 놓을 자료(show)
// show = { type:'shape', form, d, on } | { type:'line', start, len } | { type:'cmp', left, op, right }
// 소수는 0.1이 몇 개인지(tenths)로 다룬다. 분수 글자는 세로 분수 계약("3/4")
(function (global) {
  'use strict';

  var C = global.FracDec3Core;
  var S = global.MathSlots;
  var PREFIX = 'fd3';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름: 정답에서 조금 벗어난 실수
  var dec = C.decimalText;

  var KINDS = {
    1: ['equal', 'paint', 'read', 'rest', 'eat'],
    2: ['count', 'unit', 'same', 'gap'],
    3: ['mark', 'dec', 'tenth', 'and', 'big'],
    4: ['bar', 'cm', 'mm', 'long']
  };

  function rnd(rng) { return (typeof rng === 'function' ? rng : Math.random)(); }
  function ri(min, max, rng) { return min + Math.floor(rnd(rng) * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function coin(rng) { return ri(0, 1, rng) === 1; }
  function J(text, type) { return global.MathExplorer.josaFrac(String(text), type); }
  function range(a, b) { var out = []; for (var i = a; i <= b; i += 1) out.push(i); return out; }

  // ───────── 보기: 정답 자리(작은·가운데·큰 값)를 먼저 고르게 정하고 실수를 찾는다 ─────────

  // 보기 하나: v = 크기(견주기용), token = 화면 글자
  function frac(n, d, mistake) { return { v: n / d, token: n + '/' + d, mistake: mistake }; }
  function ten(t, mistake) { return { v: t, token: dec(Math.max(t, 0)), mistake: mistake }; }
  function num(n, mistake) { return { v: n, token: String(n), mistake: mistake }; }

  // cands: 실제로 하는 실수(앞쪽 이름이 먼저), slips: 모자랄 때 쓸 값, first: 놓일 수 있으면 먼저 쓸 실수
  // 크기가 같은 분수(2/8과 1/4)는 둘 다 맞는 답이라 한 문제에 두지 않는다
  function wrongsOf(answer, cands, slips, rng, first) {
    var seen = [answer.v];
    function fresh(x) {
      if (!(x.v > 0) || !isFinite(x.v) || seen.some(function (v) { return Math.abs(v - x.v) < 1e-9; })) return false;
      seen.push(x.v);
      return true;
    }
    var natural = cands.filter(fresh);
    var all = natural.concat(slips.map(function (x) { return { v: x.v, token: x.token, mistake: SLIP }; }).filter(fresh));
    var got = S.bySlot(
      [S.pairs(natural, 2), S.pairs(all, 1), S.pairs(all, 0)],
      S.rankBy(function (x) { return x.v < answer.v; }), rng,
      first ? { prefer: function (p) { return p[0].mistake === first || p[1].mistake === first; } } : null
    );
    return got.pair.map(function (x) { return { token: x.token, mistake: x.mistake }; });
  }

  function fracSlips(n, d) {
    return [n - 1, n + 1, n - 2, n + 2].filter(function (k) { return k > 0 && k < d; }).map(function (k) { return frac(k, d); });
  }

  // ───────── 1관 피자 분수 ─────────

  var PIE = [3, 4, 5, 6, 8];

  // d칸 가운데 색칠할 n칸: 절반은 이어서, 절반은 떨어뜨려서
  function pickOn(n, d, rng) {
    var start = ri(0, d - 1, rng);
    var list = coin(rng) ? range(0, n - 1).map(function (i) { return (start + i) % d; }) : S.shuffle(range(0, d - 1), rng).slice(0, n);
    return list.sort(function (a, b) { return a - b; });
  }

  function shapeOf(n, d, rng, form) {
    return { type: 'shape', form: form || (PIE.indexOf(d) >= 0 && coin(rng) ? 'pie' : 'bar'), d: d, on: pickOn(n, d, rng) };
  }

  var UNEVEN = { 3: [[1, 1, 2.6], [1, 2, 3]], 4: [[1, 1, 1, 2.8], [1, 1, 2.6, 2.6], [1, 2, 1, 3]], 5: [[1, 1, 1, 1, 2.8], [1, 2.4, 1, 2.4, 1]] };
  var EQUAL_KEYS = { right: '똑같이 나눈 그림', uneven: '똑같지 않은 그림', ratio: '조각 수가 다른 그림' };

  // 그림 셋: 맞는 것, 똑같지 않게 나눈 것, 색칠한 조각 대 남은 조각을 n : d로 본 것
  function makeEqual(rng) {
    var d = ri(3, 5, rng);
    var n = ri(1, 2, rng);
    var form = coin(rng) ? 'pie' : 'bar';
    var sizes, on, sum, share;
    do { // 크기가 다른 조각을 칠했는데 우연히 n/d가 되는 그림은 쓰지 않는다
      sizes = S.shuffle(pick(UNEVEN[d], rng), rng);
      on = pickOn(n, d, rng);
      sum = sizes.reduce(function (a, b) { return a + b; }, 0);
      share = on.reduce(function (a, i) { return a + sizes[i]; }, 0) / sum;
    } while (Math.abs(share - n / d) < 0.07);
    var ones = function (k) { return range(1, k).map(function () { return 1; }); };
    return {
      kind: 'equal',
      question: n + '/' + d + '만큼 색칠한 것을 눌러 봐요',
      figs: S.shuffle([
        { key: EQUAL_KEYS.right, form: form, sizes: ones(d), on: pickOn(n, d, rng) },
        { key: EQUAL_KEYS.uneven, form: form, sizes: sizes, on: on },
        { key: EQUAL_KEYS.ratio, form: form, sizes: ones(n + d), on: pickOn(n, n + d, rng) }
      ], rng),
      answerText: EQUAL_KEYS.right,
      explain: '똑같이 ' + J(d, 'ro') + ' 나눈 것 중 ' + J(n, 'i') + ' ' + J(n + '/' + d, 'ieyo') + '.'
    };
  }

  function makePaint(rng) {
    var form = coin(rng) ? 'pie' : 'bar';
    var d = form === 'pie' ? pick(PIE, rng) : ri(3, 6, rng);
    var n = ri(1, d - 1, rng);
    return {
      kind: 'paint',
      question: n + '/' + d + '만큼 칠해 봐요',
      form: form, d: d, target: n,
      answerText: n + '/' + d,
      explain: '똑같이 ' + J(d, 'ro') + ' 나눈 것 중 ' + J(n, 'eul') + ' 칠하면 ' + J(n + '/' + d, 'ieyo') + '.'
    };
  }

  // given: { form, d, on }
  function makeRead(rng, given) {
    var d = given ? given.d : pick(PIE, rng);
    var n = given ? given.on.length : ri(1, d - 1, rng);
    var rest = d - n;
    var answer = frac(n, d);
    return {
      kind: 'read',
      show: given ? { type: 'shape', form: given.form, d: d, on: given.on } : shapeOf(n, d, rng),
      question: '색칠한 부분은 전체의 얼마일까요?',
      answerText: answer.token,
      wrongs: wrongsOf(answer, [n < rest ? frac(n, rest, 'ratio') : frac(rest, n, 'ratio'), frac(rest, d, 'other'), frac(n, d + 1, 'total')], fracSlips(n, d), rng, n < rest ? 'ratio' : 'other'),
      explain: '전체 ' + d + '조각 중 색칠한 ' + n + '조각은 ' + J(answer.token, 'ieyo') + '.'
    };
  }

  // 남은 쪽을 묻는 문제의 보기 (색칠한 n칸, 먹은 n조각)
  function restWrongs(n, d, rng) {
    var rest = d - n;
    return wrongsOf(frac(rest, d), [frac(n, d, 'other'), rest < n ? frac(rest, n, 'ratio') : frac(n, rest, 'ratio')], fracSlips(rest, d), rng, 'other');
  }

  function unhalf(list, rng) { // 절반이면 두 쪽이 같아서 무엇을 물었는지 가릴 수 없다
    for (;;) {
      var d = pick(list, rng);
      var n = ri(1, d - 1, rng);
      if (2 * n !== d) return { n: n, d: d };
    }
  }

  function makeRest(rng) {
    var x = unhalf([4, 5, 6, 7, 8, 9, 10], rng);
    var token = (x.d - x.n) + '/' + x.d;
    return {
      kind: 'rest',
      show: shapeOf(x.n, x.d, rng),
      question: '색칠하지 않은 부분은 전체의 얼마일까요?',
      answerText: token,
      wrongs: restWrongs(x.n, x.d, rng),
      explain: '전체 ' + x.d + '조각 중 색칠하지 않은 ' + (x.d - x.n) + '조각은 ' + J(token, 'ieyo') + '.'
    };
  }

  var FOODS = [['피자', 'pie'], ['케이크', 'pie'], ['파이', 'pie'], ['초콜릿', 'bar'], ['가래떡', 'bar']];

  function makeEat(rng) {
    var x = unhalf([5, 6, 8, 10], rng);
    var f = pick(FOODS, rng);
    var token = (x.d - x.n) + '/' + x.d;
    return {
      kind: 'eat',
      question: '똑같이 ' + x.d + '조각으로 나눈 ' + f[0] + '에서 ' + x.n + '조각을 먹었어요. 남은 ' + J(f[0], 'eun') + ' 전체의 얼마일까요?',
      answerText: token,
      wrongs: restWrongs(x.n, x.d, rng),
      explain: x.d + '조각에서 ' + x.n + '조각을 빼면 ' + (x.d - x.n) + '조각이 남아요. 전체의 ' + J(token, 'ieyo') + '.',
      pic: { type: 'shape', form: f[1], d: x.d, on: range(x.n, x.d - 1) }
    };
  }

  // ───────── 2관 단위분수와 크기 ─────────

  function makeCount(rng) {
    var d = ri(4, 9, rng);
    var n = ri(2, d - 1, rng);
    var one = '1/' + d;
    var all = n + '/' + d;
    var pic = { type: 'bars', list: [{ n: 0, d: d }], plain: true };
    if (coin(rng)) {
      return {
        kind: 'count',
        question: J(one, 'i') + ' ' + n + '개인 수는?',
        answerText: all,
        wrongs: wrongsOf(frac(n, d), [frac(1, n, 'one'), frac(1, d, 'one'), frac(1, n * d, 'one')], fracSlips(n, d), rng),
        explain: J(one, 'i') + ' ' + n + '개 모이면 ' + J(all, 'ieyo') + '.',
        pic: pic
      };
    }
    return {
      kind: 'count',
      question: J(all, 'eun') + ' ' + J(one, 'i') + ' 몇 개일까요?',
      answerText: String(n),
      wrongs: wrongsOf(num(n), [num(d, 'den'), num(d - n, 'den'), num(n + d, 'den')], [num(n - 1), num(n + 1)], rng, 'den'),
      explain: J(all, 'eun') + ' ' + J(one, 'i') + ' ' + n + '개 모인 수예요.',
      pic: pic
    };
  }

  // 세 수 가운데 가장 큰(작은) 것. list = [{ v, token }], mistakeOf(고른 것, 정답, 반대쪽 끝) → 실수 이름
  function mostOf(list, big, mistakeOf) {
    var sorted = list.slice().sort(function (a, b) { return a.v - b.v; });
    if (big) sorted.reverse();
    return {
      answer: sorted[0],
      wrongs: list.filter(function (x) { return x !== sorted[0]; }).map(function (x) {
        return { token: x.token, mistake: mistakeOf(x, sorted[0], sorted[2]) };
      })
    };
  }
  function word(big) { return big ? '큰' : '작은'; }

  // given: { list: 분모 셋, big }
  function makeUnit(rng, given) {
    var big = given ? given.big : coin(rng);
    var ds = given ? given.list : S.shuffle(range(2, 10), rng).slice(0, 3);
    var got = mostOf(ds.map(function (d) { return frac(1, d); }), big, function () { return 'size'; });
    return {
      kind: 'unit', big: big,
      question: '가장 ' + word(big) + ' 분수는?',
      answerText: got.answer.token,
      wrongs: got.wrongs,
      explain: '분자가 1이면 분모가 ' + (big ? '작을' : '클') + '수록 ' + (big ? '커요. ' : '작아요. ') + J(got.answer.token, 'i') + ' 가장 ' + (big ? '커요.' : '작아요.'),
      pic: { type: 'bars', list: ds.map(function (d) { return { n: 1, d: d }; }) }
    };
  }

  function makeSame(rng) {
    var big = coin(rng);
    var d = ri(5, 10, rng);
    var ns = S.shuffle(range(1, d - 1), rng).slice(0, 3);
    var got = mostOf(ns.map(function (n) { return frac(n, d); }), big, function (x, a, end) { return x === end ? 'flip' : 'size'; });
    return {
      kind: 'same', big: big,
      question: '가장 ' + word(big) + ' 분수는?',
      answerText: got.answer.token,
      wrongs: got.wrongs,
      explain: '분모가 같으면 분자가 ' + (big ? '클수록 커요. ' : '작을수록 작아요. ') + J(got.answer.token, 'i') + ' 가장 ' + (big ? '커요.' : '작아요.'),
      pic: { type: 'bars', list: ns.map(function (n) { return { n: n, d: d }; }) }
    };
  }

  // □/7 < 5/7 또는 1/□ > 1/5: 들어갈 수 있는 끝 수
  function makeGap(rng) {
    var top = coin(rng); // □가 분자에 있는지
    var big = coin(rng);
    var d = top ? ri(5, 9, rng) : ri(4, 9, rng);
    var n = top ? (big ? ri(3, d - 1, rng) : ri(2, d - 2, rng)) : d;
    var a = big ? n - 1 : n + 1;
    var out = big ? 1 : -1;
    var op = top === big ? '<' : '>';
    var known = top ? { n: n, d: d } : { n: 1, d: d };
    return {
      kind: 'gap', big: big,
      show: { type: 'cmp', left: top ? { n: '□', d: d } : { n: 1, d: '□' }, op: op, right: known },
      question: '□에 들어갈 수 있는 가장 ' + word(big) + ' 수는?',
      answerText: String(a),
      wrongs: wrongsOf(num(a), [num(n, 'same'), num(n + out, 'over'), num(n - 2 * out, 'more'), num(n - 3 * out, 'more')], [], rng),
      explain: J(a, 'eul') + ' 넣으면 맞고, ' + J(n, 'eul') + ' 넣으면 크기가 같아져요.',
      pic: { type: 'bars', list: [known] }
    };
  }

  // ───────── 3관 0.1 수직선 ─────────

  function makeMark(rng) {
    var t;
    do t = ri(2, 19, rng); while (t === 10);
    var ways = [dec(t) + '만큼', '0.1이 ' + t + '개인 수만큼'];
    if (t < 10) ways.push(t + '/10만큼', t + '/10만큼');
    return {
      kind: 'mark',
      question: '막대를 ' + pick(ways, rng) + ' 늘려 봐요',
      target: t,
      answerText: dec(t),
      explain: '0.1이 ' + t + '개이면 ' + J(dec(t), 'ieyo') + '.'
    };
  }

  function makeDec(rng) {
    var t = ri(3, 9, rng);
    var f = t + '/10';
    var pic = { type: 'bars', list: [{ n: 0, d: 10 }], plain: true };
    if (coin(rng)) {
      return {
        kind: 'dec',
        question: J(f, 'eul') + ' 소수로 쓰면?',
        answerText: dec(t),
        wrongs: wrongsOf(ten(t), [ten(t * 10, 'whole'), ten(10 + t, 'whole'), ten(t * 10 + 1, 'whole'), ten(1, 'unit')], [ten(t - 1), ten(t + 1), ten(t - 2)], rng),
        explain: J('1/10', 'i') + ' ' + t + '개이니 ' + J(dec(t), 'ieyo') + '.',
        pic: pic
      };
    }
    return {
      kind: 'dec',
      question: J(dec(t), 'eul') + ' 분수로 쓰면?',
      answerText: f,
      wrongs: wrongsOf(frac(t, 10), [frac(1, t, 'unit'), frac(10, t, 'unit'), frac(1, 10, 'unit')].concat(t < 9 ? [frac(t, 9, 'unit')] : []), [frac(t - 1, 10), frac(t + 1, 10), frac(t - 2, 10)], rng),
      explain: '0.1이 ' + t + '개이니 ' + J(f, 'ieyo') + '.',
      pic: pic
    };
  }

  // given: { t } 소수로 쓰기
  function makeTenth(rng, given) {
    var w = given ? Math.floor(given.t / 10) : ri(0, 3, rng);
    var r = given ? given.t % 10 : ri(2, 9, rng);
    var t = w * 10 + r;
    var text = dec(t);
    var pic = { type: 'tiles', count: t };
    if (given || coin(rng)) {
      return {
        kind: 'tenth',
        question: '0.1이 ' + t + '개인 수는?',
        answerText: text,
        wrongs: wrongsOf(ten(t), w
          ? [ten(t * 10, 'write'), ten(r * 10 + w, 'write'), ten(r, 'write'), ten(t + 10, 'write')]
          : [ten(t * 10, 'write'), ten(10 + r, 'write')], [ten(t - 1), ten(t + 1)], rng),
        explain: w ? '0.1이 ' + w * 10 + '개이면 ' + w + ', ' + r + '개이면 ' + dec(r) + '. 모두 ' + J(text, 'ieyo') + '.' : '0.1이 ' + t + '개이면 ' + J(text, 'ieyo') + '.',
        pic: pic
      };
    }
    return {
      kind: 'tenth',
      question: J(text, 'eun') + ' 0.1이 몇 개일까요?',
      answerText: String(t),
      wrongs: wrongsOf(num(t), w
        ? [num(r, 'count'), num(w + r, 'count'), num(w * 100 + r, 'count'), num(r * 10 + w, 'count')]
        : [num(10 + r, 'count'), num(r * 10, 'count')], [num(t - 1), num(t + 1)], rng),
      explain: w ? J(w, 'eun') + ' 0.1이 ' + w * 10 + '개, ' + J(dec(r), 'eun') + ' ' + r + '개. 모두 ' + t + '개예요.' : J(text, 'eun') + ' 0.1이 ' + t + '개예요.',
      pic: pic
    };
  }

  function makeAnd(rng) {
    var w = ri(1, 9, rng);
    var r;
    do r = ri(1, 9, rng); while (r === w);
    var t = w * 10 + r;
    var text = dec(t);
    return {
      kind: 'and',
      question: J(w, 'gwa') + ' ' + dec(r) + '만큼인 수는?',
      answerText: text,
      wrongs: wrongsOf(ten(t), [ten(r * 10 + w, 'swap'), ten((w + r) * 10, 'sum'), ten(w + r < 10 ? w + r : w * 10 + 1, 'sum'), ten(w * 100 + r, 'sum')], [ten(t - 1), ten(t + 1)], rng, 'swap'),
      explain: J(w, 'gwa') + ' ' + dec(r) + '만큼은 ' + J(text, 'ieyo') + '.',
      pic: { type: 'line', from: w, to: w + 1 }
    };
  }

  // 넷 중 하나는 자연수가 같고, 나머지는 큰 수의 소수점 뒤가 작다. given: { list(0.1 단위), big }
  function makeBig(rng, given) {
    var big = given ? given.big : coin(rng);
    var ts = given ? given.list : null;
    while (!ts) {
      var w = ri(0, 7, rng);
      if (ri(1, 4, rng) === 1) ts = S.shuffle(range(1, 9), rng).slice(0, 3).map(function (r) { return w * 10 + r; });
      else if (big) ts = [(w + 1) * 10 + ri(2, 4, rng), w * 10 + ri(6, 9, rng), coin(rng) ? w * 10 + ri(1, 5, rng) : (w + 1) * 10 + 1];
      else ts = [w * 10 + ri(6, 9, rng), (w + 1) * 10 + ri(1, 3, rng), (w + 1) * 10 + ri(4, 5, rng)];
      if (ts.some(function (t, i) { return ts.indexOf(t) !== i || t % 10 === 0; })) ts = null;
    }
    var tails = ts.map(function (t) { return t % 10; });
    var trap = Math[big ? 'max' : 'min'].apply(null, tails);
    var got = mostOf(ts.map(function (t) { return ten(t); }), big, function (x, a) {
      if (Math.floor(x.v / 10) === Math.floor(a.v / 10)) return 'same';
      return x.v % 10 === trap ? 'tail' : 'flip';
    });
    return {
      kind: 'big', big: big, list: ts,
      question: '가장 ' + word(big) + ' 수는?',
      answerText: got.answer.token,
      wrongs: got.wrongs,
      explain: '소수점 앞의 수부터 견주고, 같으면 소수점 뒤를 견줘요. ' + J(got.answer.token, 'i') + ' 가장 ' + (big ? '커요.' : '작아요.'),
      pic: { type: 'stack', list: ts }
    };
  }

  // ───────── 4관 소수 막대 재기 ─────────

  function makeBar(rng) {
    var start, len;
    do {
      start = pick([0, 2, 3, 4, 6], rng);
      len = ri(3, 12, rng);
    } while (len === 10 || start + len === 10);
    var end = start + len;
    var near = [ten(len + 1, 'tick'), ten(len - 1, 'tick')];
    return {
      kind: 'bar',
      show: { type: 'line', start: start, len: len },
      question: '막대의 길이는 얼마일까요?',
      answerText: dec(len),
      wrongs: wrongsOf(ten(len), start
        ? [ten(end, 'end')].concat(near, start < len ? [ten(start, 'end')] : [])
        : [ten(len * 10, 'whole')].concat(near, [ten(len + 10, 'tick')]), [ten(len - 2)], rng, start ? 'end' : ''),
      explain: dec(start) + '부터 ' + dec(end) + '까지 ' + len + '칸이라서 ' + J(dec(len), 'ieyo') + '.'
    };
  }

  // 몇 mm → [소수 cm, mm, 몇 cm 몇 mm]
  function lengthText(t, form) {
    var w = Math.floor(t / 10);
    var r = t % 10;
    if (form === 0) return dec(t) + ' cm';
    if (form === 1) return t + ' mm';
    return w ? w + ' cm' + (r ? ' ' + r + ' mm' : '') : r + ' mm';
  }
  function unitChoices(list, unit) { return list.map(function (x) { return { v: x.v, token: x.token + ' ' + unit, mistake: x.mistake }; }); }

  // given: { t }
  function makeCm(rng, given) {
    var w = given ? Math.floor(given.t / 10) : ri(0, 9, rng);
    var r = given ? given.t % 10 : ri(w ? 1 : 2, 9, rng);
    var t = w * 10 + r;
    var from = lengthText(t, w && coin(rng) ? 1 : 2);
    var text = lengthText(t, 0);
    return {
      kind: 'cm',
      question: from + '는 몇 cm일까요?',
      answerText: text,
      wrongs: wrongsOf(ten(t), unitChoices(w
        ? [ten(t * 10, 'unit'), ten(r * 10 + w, 'place'), ten((w + r) * 10, 'place'), ten(r, 'place')]
        : [ten(r * 10, 'unit'), ten(10 + r, 'place')], 'cm'), unitChoices([ten(t - 1), ten(t + 1), ten(t + 10)], 'cm'), rng, 'unit'),
      explain: w ? lengthText(t, 2) + '는 ' + w + ' cm와 ' + lengthText(r, 0) + '. 모두 ' + text + '예요.' : '1 mm가 ' + r + '개이니 ' + text + '예요.',
      pic: { type: 'line', from: w, to: w + 1, unit: 'cm', at: t }
    };
  }

  function makeMm(rng) {
    var w = ri(1, 12, rng);
    var r = ri(1, 9, rng);
    var t = w * 10 + r;
    return {
      kind: 'mm',
      question: lengthText(t, 0) + '는 몇 mm일까요?',
      answerText: lengthText(t, 1),
      wrongs: wrongsOf(num(t), unitChoices([num(w + r, 'ten'), num(w * 100 + r, 'ten'), num(t * 10, 'ten'), num(r * 10 + w % 10, 'ten'), num(r, 'ten')], 'mm'), unitChoices([num(t - 1), num(t + 1)], 'mm'), rng),
      explain: w + ' cm는 ' + w * 10 + ' mm, ' + lengthText(r, 0) + '는 ' + r + ' mm. 모두 ' + t + ' mm예요.',
      pic: { type: 'line', from: w, to: w + 1, unit: 'cm', at: t }
    };
  }

  // 세 길이를 세 가지 꼴로 하나씩 쓴다
  function makeLong(rng) {
    var big = coin(rng);
    var ts;
    do {
      var w = ri(2, 8, rng);
      ts = coin(rng)
        ? [w * 10 + ri(1, 9, rng), w * 10 + ri(1, 9, rng), w * 10 + ri(1, 9, rng)]
        : [w * 10 + ri(1, 9, rng), (w + 1) * 10 + ri(1, 4, rng), w * 10 + ri(5, 9, rng)];
    } while (ts[0] === ts[1] || ts[1] === ts[2] || ts[0] === ts[2]);
    var forms = S.shuffle([0, 1, 2], rng);
    var got = mostOf(ts.map(function (t, i) { return { v: t, token: lengthText(t, forms[i]) }; }), big, function () { return 'unit'; });
    return {
      kind: 'long', big: big,
      question: '가장 ' + (big ? '긴' : '짧은') + ' 것은?',
      answerText: got.answer.token,
      wrongs: got.wrongs,
      explain: 'mm로 바꾸면 ' + ts.map(function (t) { return t + ' mm'; }).join(', ') + '. ' + got.answer.token + '가 가장 ' + (big ? '길어요.' : '짧아요.')
    };
  }

  // ───────── 첫 힌트 (26자 안, 답을 말하지 않음). 이름이 없는 실수는 etc ─────────

  var WHOLE = '분모는 전체 조각 수예요';
  var HINTS = {
    read: { other: '색칠한 쪽을 물었어요', etc: WHOLE },
    rest: { other: '색칠하지 않은 쪽을 물었어요', etc: WHOLE },
    eat: { other: '남은 쪽을 물었어요', etc: WHOLE },
    count: { one: '한 조각이 여러 개 모였어요', etc: '분자는 조각이 몇 개인지예요' },
    unit: { etc: '많이 나눌수록 한 조각이 작아요' },
    same: { size: '조각의 크기가 같으니 개수를 봐요' },
    gap: { same: '같은 수를 넣으면 크기가 같아져요', over: '넣어 보고 크기가 맞는지 봐요' },
    dec: { whole: '1보다 작은 수예요', etc: '0.1은 10칸 중 한 칸이에요' },
    tenth: { write: '0.1이 10개 모이면 1이에요', count: '1은 0.1이 10개예요', etc: '0.1이 몇 개인지 다시 세어 봐요' },
    and: { swap: '소수점 앞에는 자연수를 써요', etc: '자연수 뒤에 소수점을 찍어요' },
    big: { tail: '소수점 앞의 수부터 견줘 봐요', same: '소수점 뒤의 수를 견줘 봐요' },
    bar: { end: '시작부터 끝까지 칸을 세어요', whole: '작은 눈금 한 칸은 0.1이에요', etc: '눈금이 아니라 칸을 세어 봐요' },
    cm: { unit: '1 mm는 0.1 cm예요', etc: 'cm는 앞에, mm는 소수점 뒤에 써요' },
    mm: { etc: '1 cm는 10 mm예요' },
    long: { etc: '같은 단위로 바꿔서 견줘 봐요' }
  };

  function hintsOf(p) {
    var table = HINTS[p.kind];
    var out = {};
    (p.wrongs || []).forEach(function (w) {
      out[w.mistake] = table[w.mistake] || table.etc ||
        (w.mistake === 'more' ? '맞지만 더 ' + word(p.big) + ' 수도 들어가요' : '가장 큰 것인지 작은 것인지 봐요');
    });
    return out;
  }

  // 내고 확인하는 문제(paint·mark)의 첫 힌트: got = 칠한 조각 수, 늘린 칸 수
  function submitHint(p, got) {
    if (p.kind === 'paint') {
      if (got === p.d - p.target) return '칠할 쪽과 남길 쪽을 바꿔 봐요';
      return got < p.target ? '아직 칠할 조각이 남았어요' : '조금 많이 칠했어요. 분자를 봐요';
    }
    if (Math.abs(got - p.target) === 10) return '1보다 큰지 작은지 먼저 봐요';
    return got < p.target ? '조금 더 가야 해요. 칸을 세어 봐요' : '조금 지나쳤어요. 칸을 세어 봐요';
  }

  // 그림 누르기(equal)의 첫 힌트
  function tapHint(key) {
    return key === EQUAL_KEYS.uneven ? '조각의 크기가 모두 같은지 봐요' : '색칠한 조각까지 모두 세어 봐요';
  }

  // ───────── 문제와 한 판 ─────────

  var MAKERS = {
    equal: makeEqual, paint: makePaint, read: makeRead, rest: makeRest, eat: makeEat,
    count: makeCount, unit: makeUnit, same: makeSame, gap: makeGap,
    mark: makeMark, dec: makeDec, tenth: makeTenth, and: makeAnd, big: makeBig,
    bar: makeBar, cm: makeCm, mm: makeMm, long: makeLong
  };

  // given(선택, 살펴보기용): read { form, d, on }, unit·big { list, big }, tenth·cm { t }
  function makeProblem(kind, rng, given) {
    if (!MAKERS[kind]) throw new Error('모르는 유형: ' + kind);
    return MAKERS[kind](rng, given);
  }

  // 2관은 차례를 섞는다: 분모가 같은지부터 보게
  function makeRound(lab, rng) {
    var kinds = lab === 1 ? ['equal', 'paint', 'read', pick(['rest', 'eat'], rng)]
      : lab === 2 ? S.shuffle(KINDS[2], rng) : KINDS[lab];
    return kinds.map(function (kind) { return makeProblem(kind, rng); });
  }

  global.FracDec3Practice = {
    PREFIX: PREFIX, KINDS: KINDS, makeProblem: makeProblem, makeRound: makeRound,
    hintsOf: hintsOf, submitHint: submitHint, tapHint: tapHint
  };
})(typeof window !== 'undefined' ? window : globalThis);
