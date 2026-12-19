// 4-1 수학 1단원 큰 수: 연습 문제·보기·힌트 (BigNumPractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §4·§7. 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, pic?, order? }와 문제 위에 놓을 자료(show)
// show = { type:'line', text } | { type:'duel', a, b } | { type:'strip', values, blank }
(function (global) {
  'use strict';

  var C = global.BigNumCore;
  var S = global.MathSlots;
  var PREFIX = 'big4';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름: 정답에서 조금 벗어난 계산 실수
  var LIMIT = C.pow10(16); // 9999조까지만 읽는다

  var KINDS = {
    1: ['place', 'read', 'make', 'tens', 'value', 'write'],
    2: ['next', 'back', 'step', 'story'],
    3: ['sign', 'most', 'digit']
  };

  var P10 = C.pow10;
  var comma = C.comma;
  var korean = C.korean;

  function rnd(rng) { return (typeof rng === 'function' ? rng : Math.random)(); }
  function ri(min, max, rng) { return min + Math.floor(rnd(rng) * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function c(v, mistake) { return { v: v, mistake: mistake }; }

  // ───────── 보기: 정답 자리(작은·가운데·큰 값)를 먼저 고르게 정하고 실수를 찾는다 ─────────

  // cands: 실제로 하는 실수(앞쪽 이름이 먼저), slips: 모자랄 때 쓸 값, first: 놓일 수 있으면 먼저 쓸 실수
  function wrongsOf(answer, cands, slips, textOf, rng, first) {
    var seen = {};
    seen[answer] = true;
    function fresh(x) {
      if (x.v !== Math.floor(x.v) || !(x.v > 0) || x.v >= LIMIT || seen[x.v]) return false;
      seen[x.v] = true;
      return true;
    }
    var natural = cands.filter(fresh);
    var all = natural.concat(slips.map(function (v) { return c(v, SLIP); }).filter(fresh));
    var got = S.bySlot(
      [S.pairs(natural, 2), S.pairs(all, 1), S.pairs(all, 0)],
      S.rankBy(function (x) { return x.v < answer; }), rng,
      first ? { prefer: function (p) { return p[0].mistake === first || p[1].mistake === first; } } : null
    );
    return got.pair.map(function (x) { return { token: textOf(x.v), mistake: x.mistake }; });
  }

  // ───────── 1관 자릿값 계수기 ─────────

  var UNITS = ['일', '만', '억', '조'];

  // 이웃한 두 묶음으로 된 수: 25억 300만 = { hi: 25, lo: 300, u: 2 }. 절반은 뒤 묶음이 네 자리를 다 채우지 않는다
  function makeNumber(rng) {
    var u = pick([1, 1, 2, 2, 3], rng);
    var hi = pick(u === 3 ? [ri(2, 9, rng), ri(12, 99, rng)] : [ri(2, 9, rng), ri(12, 99, rng), ri(12, 99, rng), ri(120, 980, rng)], rng);
    if (u === 1 && hi < 10) hi += 10;
    if (hi % 10 === 0) hi += 1;
    var lo = ri(0, 1, rng) ? ri(11, 99, rng) * 100 : pick([ri(2, 9, rng) * 100, ri(12, 99, rng) * 10, ri(2, 9, rng) * 10], rng);
    return { hi: hi, lo: lo, u: u, n: join(u, hi, lo) };
  }
  function join(u, hi, lo) { return (hi * 10000 + lo) * P10(4 * (u - 1)); }

  // 2,503,000,000 → '25 | 0300 | 0000'
  function cutText(n) {
    var s = String(n);
    var out = [];
    for (; s.length > 4; s = s.slice(0, -4)) out.unshift(s.slice(-4));
    out.unshift(s);
    return out.join(' | ');
  }

  function digitAt(n, exp) { return Math.floor(n / P10(exp)) % 10; }

  function makePlace(rng) {
    var x = makeNumber(rng);
    var exp = ri(3, String(x.n).length - 1, rng);
    var name = C.placeName(exp);
    return {
      kind: 'place',
      n: x.n,
      question: name + ' 숫자를 눌러 봐요',
      answerText: name,
      explain: '네 자리씩 끊으면 ' + cutText(x.n) + '. ' + name + ' 숫자는 ' + josa(digitAt(x.n, exp), 'ieyo') + '.'
    };
  }

  // 누른 자리가 같은 묶음인지에 따라 첫 힌트가 다르다
  function tapHint(p, key) {
    function groupOf(name) {
      for (var e = 0; e < 16; e += 1) if (C.placeName(e) === name) return Math.floor(e / 4);
      return -1;
    }
    return groupOf(key) === groupOf(p.answerText) ? '묶음은 맞아요. 일, 십, 백, 천을 세어요' : '오른쪽부터 네 칸씩 일, 만, 억이에요';
  }

  // 끊는 곳이 한두 칸 어긋남(cut), 뒤 묶음의 0을 잘못 셈(gap)
  function shiftCands(x) {
    return [
      c(x.n * 10, 'cut'), c(x.n / 10, 'cut'),
      c(x.lo < 1000 ? join(x.u, x.hi, x.lo * 10) : 0, 'gap'),
      c(x.lo % 10 ? 0 : join(x.u, x.hi, x.lo / 10), 'gap'),
      c(x.lo < 1000 ? 0 : x.n * 100, 'cut') // 뒤 묶음이 꽉 차면 정답보다 큰 실수가 하나뿐이라
    ];
  }

  function makeRead(rng) {
    var x = makeNumber(rng);
    return {
      kind: 'read',
      show: { type: 'line', text: comma(x.n) },
      question: '바르게 읽은 것은?',
      answerText: korean(x.n),
      wrongs: wrongsOf(x.n, shiftCands(x), [], korean, rng, 'gap'),
      explain: '네 자리씩 끊으면 ' + cutText(x.n) + '. ' + josa(korean(x.n), 'ieyo') + '.',
      pic: { type: 'cells', n: x.n }
    };
  }

  function makeWrite(rng) {
    var x = makeNumber(rng);
    var pad = x.lo < 1000 ? Number(String(x.hi) + x.lo) * P10(4 * (x.u - 1)) : 0; // 25 · 300을 그대로 이어 씀
    var names = UNITS.slice(0, x.u + 1).reverse();
    return {
      kind: 'write',
      show: { type: 'line', text: korean(x.n) },
      question: '숫자로 바르게 쓴 것은?',
      answerText: comma(x.n),
      wrongs: wrongsOf(x.n, [c(pad, 'pad')].concat(shiftCands(x)), [], comma, rng, 'pad'),
      explain: '묶음마다 네 자리를 채우면 ' + cutText(x.n) + '. ' + josa(comma(x.n), 'ieyo') + '.',
      pic: { type: 'slots', names: names, lead: String(x.hi).length }
    };
  }

  function makeValue(rng) {
    for (;;) {
      var x = makeNumber(rng);
      var s = String(x.n);
      var exp = ri(3, s.length - 1, rng);
      var d = digitAt(x.n, exp);
      if (d === 0 || s.split(String(d)).length !== 2) continue; // 한 번만 나오는 숫자여야 어느 자리인지 헷갈리지 않는다
      var a = d * P10(exp);
      return {
        kind: 'value',
        show: { type: 'line', text: comma(x.n) },
        question: '숫자 ' + josa(d, 'i') + ' 나타내는 값은?',
        answerText: korean(a),
        wrongs: wrongsOf(a, [c(a * 10, 'near'), c(a / 10, 'near'), c(exp >= 4 ? a / 10000 : 0, 'unit'), c(a * 100, 'near')], [], korean, rng, 'unit'),
        explain: josa(d, 'eun') + ' ' + C.placeName(exp) + ' 숫자라서 ' + josa(korean(a), 'eul') + ' 나타내요.',
        pic: { type: 'cells', n: x.n }
      };
    }
  }

  // 「10000이 3개, 1000이 4개, 10이 6개인 수」: 없는 자리에 0을 써야 한다
  function makeMake(rng) {
    var exps = S.shuffle([3, 2, 1, 0], rng).slice(0, 2).sort(function (a, b) { return b - a; });
    var d = S.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    function put(i, j) { return d[0] * 10000 + d[1] * P10(i) + d[2] * P10(j); }
    var a = put(exps[0], exps[1]);
    var cands = [];
    for (var i = 3; i > 0; i -= 1) for (var j = i - 1; j >= 0; j -= 1) cands.push(c(put(i, j), 'zero'));
    cands.push(c(d[0] * 1000 + d[1] * 100 + d[2] * 10, 'skip'));
    return {
      kind: 'make',
      question: '10000이 ' + d[0] + '개, ' + P10(exps[0]) + '이 ' + d[1] + '개, ' + P10(exps[1]) + '이 ' + d[2] + '개인 수는?',
      answerText: comma(a),
      wrongs: wrongsOf(a, cands, [], comma, rng, 'skip'),
      explain: '없는 자리에 0을 쓰면 ' + josa(comma(a), 'ieyo') + '.',
      pic: { type: 'slots', names: ['만', '천', '백', '십', '일'] }
    };
  }

  // given: { exp, count }
  function makeTens(rng, given) {
    var exp = given ? given.exp : ri(3, 11, rng);
    var count = given ? given.count : pick([10, 10, ri(2, 9, rng) * 10, 100], rng);
    var one = P10(exp);
    var a = one * count;
    return {
      kind: 'tens',
      question: josa(korean(one), 'i') + ' ' + count + '개인 수는?',
      answerText: korean(a),
      wrongs: wrongsOf(a, [c(a / 10, 'less'), c(a * 10, 'more'), c(a / 100, 'less'), c(a * 100, 'more')], [], korean, rng),
      explain: josa(korean(one), 'i') + ' ' + count + '개 모이면 ' + josa(korean(a), 'ieyo') + '.'
    };
  }

  // ───────── 2관 뛰어 세기 ─────────

  var STEP_EXPS = [3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 9, 10, 11]; // 1000 ~ 1000억

  // 한 문제 안의 수는 같은 꼴로 쓴다. 천만보다 작으면 절반은 숫자로
  function styleOf(values, rng) {
    return Math.max.apply(null, values) < P10(7) && ri(0, 1, rng) ? comma : korean;
  }

  // given: { cross } 빈칸에서 자리가 넘어가는지, 또는 { values, blank } 그대로
  function makeJump(kind, rng, given) {
    var g = given || {};
    var up = kind === 'next';
    var dir = up ? 1 : -1;
    var blank = g.blank || ri(2, 4, rng);
    var values = g.values;
    if (!values) {
      var cross = g.cross === undefined ? ri(0, 1, rng) === 1 : g.cross;
      var one = P10(pick(STEP_EXPS, rng));
      var before; // 빈칸 바로 앞의 수
      if (cross && ri(0, 1, rng)) before = up ? 99 * one : 100 * one;
      else if (up) before = (ri(1, 9, rng) * 10 + (cross ? 9 : ri(blank - 1, 4 + blank, rng))) * one;
      else before = (ri(2, 9, rng) * 10 + (cross ? 0 : ri(5 - blank, 10 - blank, rng))) * one;
      if (ri(1, 10, rng) <= 3) before += ri(1, 9, rng) * one / 10;
      values = [0, 1, 2, 3, 4].map(function (i) { return before + dir * (i - blank + 1) * one; });
    }
    var step = Math.abs(values[1] - values[0]);
    var prev = values[blank - 1];
    var a = values[blank];
    var exp = String(step).length - 1;
    var crossed = digitAt(prev, exp) === (up ? 9 : 0);
    var cands = up
      ? [c(crossed ? prev - 9 * step : 0, 'drop'), c(prev + step / 10, 'small'), c(prev + step / 100, 'small'), c(prev + 10 * step, 'big'), c(prev + 11 * step, 'big')]
      : [c(prev - 10 * step, 'big'), c(prev - 11 * step, 'big'), c(prev - step / 10, 'small'), c(prev - step / 100, 'small')];
    cands = cands.filter(function (x) { return values.indexOf(x.v) < 0; }); // 띠에 보이는 수는 보지 않고도 지운다
    var text = styleOf(values, rng);
    return {
      kind: kind,
      crossed: crossed,
      show: { type: 'strip', values: values.map(text), blank: blank },
      question: (up ? '' : '거꾸로 ') + '뛰어 셀 때 ?에 알맞은 수는?',
      answerText: text(a),
      wrongs: wrongsOf(a, cands, [a + 2 * step, a - 2 * step].filter(function (v) { return values.indexOf(v) < 0; }), text, rng, 'drop'),
      explain: korean(step) + '씩 ' + (up ? '커져요. ' : '작아져요. ') + text(prev) + ' 다음은 ' + josa(text(a), 'ieyo') + '.',
      pic: { type: 'cells', n: prev, mark: exp }
    };
  }

  function makeStep(rng) {
    var step = pick([1, 1, 1, 2, 5], rng) * P10(pick(STEP_EXPS, rng));
    var one = P10(String(step).length - 1);
    var start = ri(12, 96, rng) * one + (ri(1, 10, rng) <= 3 ? ri(1, 9, rng) * one / 10 : 0);
    var values = [0, 1, 2, 3, 4].map(function (i) { return start + i * step; });
    var text = styleOf(values, rng);
    function each(v) { return korean(v) + '씩'; }
    return {
      kind: 'step',
      show: { type: 'strip', values: values.map(text), blank: -1 },
      question: '얼마씩 뛰어 세었을까요?',
      answerText: each(step),
      wrongs: wrongsOf(step, [c(step * 10, 'big'), c(step / 10, 'small'), c(step * 100, 'big'), c(step / 100, 'small')], [], each, rng),
      explain: text(values[0]) + '에서 ' + josa(text(values[1]), 'ro') + ' ' + korean(step) + ' 커졌어요. ' + each(step) + ' 뛰어 세었어요.',
      pic: { type: 'stack', list: [String(values[0]), String(values[1])] }
    };
  }

  // [글, 단위, 때의 단위, 한 번에 커지는 크기(10의 몇 번 곱)]
  var STORIES = [
    ['저금통에 {st} 있어요. 한 달에 {m}씩 {t}달 더 모으면 모두 얼마일까요?', '원', '달', [3, 4, 4, 5]],
    ['통장에 {st} 있어요. 한 달에 {m}씩 {t}달 더 모으면 모두 얼마일까요?', '원', '달', [5, 5, 6]],
    ['빵 공장에서 빵을 {st} 만들었어요. 하루에 {m}씩 {t}일 더 만들면 모두 몇 개일까요?', '개', '일', [3, 4, 5]],
    ['누리집에 {st} 다녀갔어요. 하루에 {m}씩 {t}일 더 다녀가면 모두 몇 명일까요?', '명', '일', [3, 4, 5, 6]]
  ];

  function withUnit(n, unit) {
    var s = korean(n);
    return s + (/\d$/.test(s) ? '' : ' ') + unit; // 35만 원, 3만 2000원
  }

  function makeStory(rng) {
    var s = pick(STORIES, rng);
    var m = P10(pick(s[3], rng));
    var t = ri(3, 6, rng);
    var st = ri(12, 98, rng) * m;
    var a = st + m * t;
    function text(v) { return withUnit(v, s[1]); }
    return {
      kind: 'story',
      question: s[0].replace('{st}', s[1] === '개' ? text(st) : josa(text(st), 'i')).replace('{m}', text(m)).replace('{t}', t),
      answerText: text(a),
      wrongs: wrongsOf(a, [c(st + m, 'once'), c(st + m * t / 10, 'small'), c(st + m * t * 10, 'big')], [a + m, a - m, a + 2 * m], text, rng, 'small'),
      explain: korean(m) + '씩 ' + t + '번이면 ' + korean(m * t) + '. ' + korean(st) + '에 더하면 ' + josa(text(a), 'ieyo') + '.'
    };
  }

  // ───────── 3관 크기 비교 ─────────

  var SIGNS = ['>', '<', '='];

  // 한쪽은 숫자로, 한쪽은 한글 단위로 쓴다. 다른 수는 끊는 곳이나 0을 잘못 세었을 때 같아 보이는 수
  function makeSign(rng) {
    var sign = pick(SIGNS, rng);
    var x = makeNumber(rng);
    var other = x.n;
    if (sign !== '=') {
      var top = x.lo >= 1000 ? 100 : x.lo >= 100 ? 10 : 1;
      var pool = shiftCands(x).map(function (k) { return k.v; });
      pool.push(join(x.u, x.hi, x.lo + top * ri(1, 5, rng)), join(x.u, x.hi, x.lo - top * ri(1, 5, rng)));
      pool = pool.filter(function (v) { return v === Math.floor(v) && v > 0 && v < LIMIT / 10 && (sign === '>' ? v < x.n : v > x.n); });
      other = pick(pool, rng);
    }
    var digitsFirst = ri(0, 1, rng) === 1;
    var read = josa(comma(digitsFirst ? x.n : other), 'eun') + ' ' + korean(digitsFirst ? x.n : other) + '. ';
    return {
      kind: 'sign',
      show: { type: 'duel', a: (digitsFirst ? comma : korean)(x.n), b: (digitsFirst ? korean : comma)(other) },
      question: '○에 알맞은 기호는?',
      answerText: sign,
      wrongs: SIGNS.filter(function (s) { return s !== sign; }).map(function (s) { return { token: s, mistake: s === '=' ? 'same' : 'order' }; }),
      order: SIGNS.slice(),
      explain: read + (sign === '=' ? '같은 수를 다르게 썼어요.' : josa(korean(Math.max(x.n, other)), 'i') + ' 더 커요.'),
      pic: { type: 'stack', list: [String(x.n), String(other)] }
    };
  }

  // 셋의 자릿수가 같거나(4분의 1), 짧은 수의 맨 앞 숫자가 더 크다. given: { list, big }
  function makeMost(rng, given) {
    var big = given ? given.big : ri(0, 1, rng) === 1;
    var list = given ? given.list : null;
    if (!list) {
      var len = ri(6, 10, rng);
      var d = S.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
      var head;
      var near = function (k, n) { return (head * 100 + d[k] * 10 + ri(0, 9, rng)) * P10(n - 3); };
      if (ri(1, 4, rng) === 1) {
        head = ri(1, 9, rng);
        list = [near(0, len), near(1, len), near(2, len)];
      } else if (ri(0, 1, rng)) { // 긴 수 둘과 앞 숫자가 큰 짧은 수
        head = ri(1, 6, rng);
        list = [near(0, len), near(1, len), (ri(head + 1, 9, rng) * 100 + ri(1, 99, rng)) * P10(len - 4)];
      } else { // 짧은 수 둘과 앞 숫자가 작은 긴 수
        head = ri(4, 9, rng);
        list = [near(0, len - 1), near(1, len - 1), (ri(1, head - 2, rng) * 100 + ri(1, 99, rng)) * P10(len - 3)];
      }
    }
    var answer = Math[big ? 'max' : 'min'].apply(null, list);
    var end = Math[big ? 'min' : 'max'].apply(null, list);
    function len2(v) { return String(v).length; }
    var same = list.filter(function (v) { return len2(v) === len2(answer); }).length;
    var text = ri(0, 1, rng) ? comma : korean;
    var word = big ? '커요' : '작아요';
    return {
      kind: 'most',
      big: big,
      list: list,
      question: '가장 ' + (big ? '큰' : '작은') + ' 수는?',
      answerText: text(answer),
      wrongs: list.filter(function (v) { return v !== answer; }).map(function (v) {
        return { token: text(v), mistake: len2(v) !== len2(answer) ? 'len' : v === end ? 'flip' : 'second' };
      }),
      explain: same === 1
        ? '자릿수가 가장 ' + (big ? '많은 ' : '적은 ') + josa(text(answer), 'i') + ' 가장 ' + word + '.'
        : '자릿수가 같은 수는 높은 자리부터 견줘요. ' + josa(text(answer), 'i') + ' 가장 ' + word + '.',
      pic: { type: 'stack', list: list.map(String) }
    };
  }

  // 숫자 글자(□ 포함)에 쉼표
  function commaText(s) { return s.replace(/(.)(?=(...)+$)/g, '$1,'); }

  // 34□,500 < 347,200: 아랫자리에 따라 같은 숫자가 되기도, 안 되기도 한다
  function makeDigit(rng) {
    var op = pick(['<', '>'], rng);
    var head = ri(0, 1, rng) ? ri(1, 9, rng) : ri(12, 98, rng);
    var d = ri(2, 7, rng);
    var zeros = new Array(ri(2, 5, rng) + 1).join('0');
    var lows = S.shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng);
    function left(x) { return head + String(x) + lows[0] + zeros; }
    var right = head + String(d) + lows[1] + zeros;
    function fits(x) { return op === '<' ? Number(left(x)) < Number(right) : Number(left(x)) > Number(right); }
    var a = fits(d) ? d : op === '<' ? d - 1 : d + 1;
    var past = op === '<' ? a + 1 : a - 1;
    function line(x) { return commaText(left(x)) + ' ' + op + ' ' + commaText(right); }
    return {
      kind: 'digit',
      op: op,
      show: { type: 'line', text: line('□') },
      question: '□에 들어갈 수 있는 가장 ' + (op === '<' ? '큰' : '작은') + ' 수는?',
      answerText: String(a),
      wrongs: wrongsOf(a, [a + 1, a - 1, a + 2, a - 2].filter(function (v) { return v >= 1 && v <= 9; }).map(function (v) { return c(v, fits(v) ? 'more' : 'over'); }), [], String, rng),
      explain: josa(a, 'eul') + ' 넣으면 맞고, ' + josa(past, 'eul') + ' 넣으면 맞지 않아요.',
      pic: { type: 'stack', list: [left('□'), right] }
    };
  }

  // ───────── 첫 힌트 (26자 안, 답을 말하지 않음). 이름이 없는 실수는 etc ─────────

  var SMALL = '더 큰 자리가 바뀌고 있어요';
  var BIG = '더 작은 자리가 바뀌고 있어요';
  var HINTS = {
    read: { cut: '오른쪽부터 네 자리씩 끊어 봐요', etc: '네 자리 안에서 0의 자리를 봐요' },
    write: { pad: '묶음마다 네 자리를 채워 써요', cut: '묶음 뒤의 0이 몇 개인지 세어요', etc: '빈 자리에 0을 써서 네 자리로 맞춰요' },
    value: { unit: '만, 억 같은 묶음 이름을 다시 봐요', etc: '일, 십, 백, 천 차례로 자리를 세어요' },
    make: { skip: '만의 자리부터 다섯 자리여야 해요', etc: '없는 자리에는 0을 써요' },
    tens: { less: '모인 수만큼 0을 더 붙여 봐요', etc: '0을 너무 많이 붙였는지 봐요' },
    next: { drop: '9 다음은 윗자리가 하나 커져요', small: SMALL, big: BIG, etc: '앞의 두 수가 얼마나 다른지 봐요' },
    back: { small: SMALL, big: BIG, etc: '앞의 두 수가 얼마나 다른지 봐요' },
    step: { big: '그만큼 뛰면 훨씬 많이 커져요', etc: '그만큼 뛰면 조금만 커져요' },
    story: { once: '한 번이 아니라 여러 번 더해요', small: '몇의 자리가 커지는지 봐요', big: '몇의 자리가 커지는지 봐요', etc: '몇 번 더했는지 다시 세어요' },
    sign: { same: '두 수를 같은 꼴로 바꿔 봐요', etc: '네 자리씩 끊어 큰 묶음부터 견줘요' },
    most: { len: '몇 자리 수인지부터 견줘 봐요', flip: '가장 큰 수인지 작은 수인지 봐요', etc: '자릿수가 같으면 높은 자리부터 봐요' },
    digit: { over: '넣어 보고 크기가 맞는지 봐요' }
  };

  function hintsOf(p) {
    var table = HINTS[p.kind];
    var out = {};
    (p.wrongs || []).forEach(function (w) {
      out[w.mistake] = table[w.mistake] || table.etc || '맞지만 더 ' + (p.op === '<' ? '큰' : '작은') + ' 수도 들어가요';
    });
    return out;
  }

  // ───────── 문제와 한 판 ─────────

  // given(선택, 한 판 짜기와 살펴보기용): next·back { cross } 또는 { values, blank }, tens { exp, count }, most { list, big }
  function makeProblem(kind, rng, given) {
    switch (kind) {
      case 'place': return makePlace(rng);
      case 'read': return makeRead(rng);
      case 'make': return makeMake(rng);
      case 'tens': return makeTens(rng, given);
      case 'value': return makeValue(rng);
      case 'write': return makeWrite(rng);
      case 'next': case 'back': return makeJump(kind, rng, given);
      case 'step': return makeStep(rng);
      case 'story': return makeStory(rng);
      case 'sign': return makeSign(rng);
      case 'most': return makeMost(rng, given);
      case 'digit': return makeDigit(rng);
      default: throw new Error('모르는 유형: ' + kind);
    }
  }

  // 2관은 앞으로와 거꾸로 가운데 하나만 빈칸에서 자리가 넘어간다
  function makeRound(lab, rng) {
    function make(kind) { return makeProblem(kind, rng); }
    if (lab === 1) return ['place', 'read', pick(['make', 'tens'], rng), 'value', 'write'].map(make);
    if (lab === 2) {
      var cross = ri(0, 1, rng) === 1;
      return [makeProblem('next', rng, { cross: cross }), makeProblem('back', rng, { cross: !cross }), make('step'), make('story')];
    }
    return ['sign', 'most', 'sign', 'digit'].map(make);
  }

  global.BigNumPractice = { PREFIX: PREFIX, KINDS: KINDS, makeProblem: makeProblem, makeRound: makeRound, hintsOf: hintsOf, tapHint: tapHint };
})(typeof window !== 'undefined' ? window : globalThis);
