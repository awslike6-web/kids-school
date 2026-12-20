// 5-2 수학 6단원 평균과 가능성: 4~6관 상황·카드·실험 문제 (AverageChance, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_move_spec.md §11-3. 싣는 순서: core → chance → practice → labs-a → labs-b
// 단계(level): 0 불가능하다 · 1 ~아닐 것 같다 · 2 반반이다 · 3 ~일 것 같다 · 4 확실하다
(function (global) {
  'use strict';

  var A = global.AverageCore;
  var S = global.MathSlots;

  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function ri(min, max, rng) { return A.randInt(min, max, rng); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }

  // ───────── 조건 카드: 1~top 가운데 맞는 수를 실제로 세어 둔다 ─────────

  function conditions(top) {
    var list = [];
    function add(text, test) {
      var c = 0;
      for (var n = 1; n <= top; n += 1) if (test(n)) c += 1;
      list.push({ text: text, count: c });
    }
    function edge(k) {
      add(k + ' 초과', function (n) { return n > k; });
      add(k + ' 이상', function (n) { return n >= k; });
      add(k + ' 미만', function (n) { return n < k; });
      add(k + ' 이하', function (n) { return n <= k; });
    }
    for (var k = 1; k <= top + 1; k += 1) edge(k);
    add('짝수', function (n) { return n % 2 === 0; });
    add('홀수', function (n) { return n % 2 === 1; });
    add('3의 배수', function (n) { return n % 3 === 0; });
    add('5의 배수', function (n) { return n % 5 === 0; });
    add('1 이상 ' + top + ' 이하', function () { return true; });
    return list;
  }

  var DICE = conditions(6);
  var CARDS = conditions(10);

  // ───────── 상황: 소재마다 단계에 맞는 문장을 만든다 ─────────

  var BALLS = [['빨간', '파란'], ['노란', '초록'], ['흰', '검은']];

  function countWhy(thing, c, all) {
    if (c === 0) return josa(thing, 'eun') + ' 하나도 없어요.';
    return c === all ? '모두 ' + josa(thing, 'ieyo') + '.' : josa(thing, 'eun') + ' ' + all + '개 중 ' + c + '개예요.';
  }

  function bag(level, rng) {
    var c = [0, ri(1, 2, rng), 5, ri(8, 9, rng), 10][level];
    var pair = pick(BALLS, rng);
    if (ri(0, 1, rng)) pair = [pair[1], pair[0]];
    var me = pair[0] + ' 구슬';
    var other = pair[1] + ' 구슬';
    var inside = c === 0 ? other + '만 10개' : c === 10 ? me + '만 10개' : me + ' ' + c + '개와 ' + other + ' ' + (10 - c) + '개';
    return { text: '주머니에 ' + inside + '가 있어요. 하나를 꺼내면 ' + me + '일 거예요.', why: countWhy(me, c, 10), hint: 'count' };
  }

  function condition(list, counts, rng) {
    return pick(list.filter(function (c) { return counts.indexOf(c.count) >= 0; }), rng);
  }

  function dice(level, rng) {
    var c = condition(DICE, [[0], [1], [3], [5], [6]][level], rng);
    return { text: '주사위를 한 번 굴리면 눈의 수가 ' + c.text + '일 거예요.', why: countWhy(c.text + '인 눈', c.count, 6), hint: 'count' };
  }

  function card(level, rng) {
    var c = condition(CARDS, [[0], [1, 2], [5], [8, 9], [10]][level], rng);
    return { text: '1부터 10까지 적힌 수 카드 10장 중 한 장을 뽑으면 ' + c.text + '인 수일 거예요.', why: countWhy(c.text + '인 수', c.count, 10), hint: 'count' };
  }

  // 똑같은 칸 total개 중 count개를 color로. scatter면 한 칸씩 건너뛰며 칠한다
  function sectors(total, count, color, other, scatter) {
    var parts = [];
    for (var i = 0; i < total; i += 1) parts.push({ color: (scatter ? i % 2 === 0 : i < count) ? color : other, share: 1 / total });
    return parts;
  }

  function spin(level, rng) {
    var two = S.shuffle(A.COLORS, rng).slice(0, 2);
    var name = A.COLOR_NAMES[two[0]];
    return {
      text: '회전판을 돌리면 ' + name + '에 멈출 거예요.',
      why: level === 0 ? name + ' 칸이 없어요.' : level === 4 ? '회전판이 모두 ' + josa(name, 'ieyo') + '.' : name + ' 칸은 4칸 중 ' + level + '칸이에요.',
      hint: 'spin',
      color: name,
      spinner: sectors(4, level, two[0], two[1], false)
    };
  }

  function coin(level, rng) {
    if (level === 0) return { text: '동전 하나를 한 번 던지면 그림 면이 두 번 나올 거예요.', why: '한 번 던지면 면도 한 번만 나와요.', hint: 'life' };
    if (level === 4) return { text: '동전을 한 번 던지면 그림 면이나 숫자 면이 나올 거예요.', why: '동전에는 그 두 면뿐이에요.', hint: 'life' };
    return { text: '동전을 한 번 던지면 ' + pick(['그림', '숫자'], rng) + ' 면이 나올 거예요.', why: '동전의 두 면 중 하나예요.', hint: 'life' };
  }

  // 생활 문장은 사람마다 답이 갈리지 않는 확실하다·불가능하다만
  var LIFE = {
    0: [['내일 아침 해가 서쪽에서 뜰 거예요.', '해는 언제나 동쪽에서 떠요.'], ['오늘이 금요일이면 내일은 일요일일 거예요.', '금요일 다음 날은 언제나 토요일이에요.'],
      ['12월 다음 달은 2월일 거예요.', '12월 다음 달은 언제나 1월이에요.'], ['내년에는 2월이 31일까지 있을 거예요.', '2월은 28일이나 29일까지만 있어요.']],
    4: [['1월 다음 달은 2월일 거예요.', '달력은 언제나 1월 다음이 2월이에요.'], ['오늘이 월요일이면 내일은 화요일일 거예요.', '월요일 다음 날은 언제나 화요일이에요.'],
      ['내일 아침 해가 동쪽에서 뜰 거예요.', '해는 언제나 동쪽에서 떠요.'], ['내년에도 4월 다음에 5월이 올 거예요.', '달의 차례는 언제나 같아요.']]
  };

  function life(level, rng) {
    var l = pick(LIFE[level], rng);
    return { text: l[0], why: l[1], hint: 'life' };
  }

  var SOURCES = { bag: bag, dice: dice, card: card, spin: spin, coin: coin, life: life };
  var MAX = { bag: 2, dice: 2, card: 2, spin: 2, coin: 1, life: 1 };

  // used: 이 판에서 이미 쓴 소재 이름들
  function makeSituation(level, rng, used) {
    var taken = used || [];
    var open = Object.keys(SOURCES).filter(function (k) {
      if (k === 'life' && level !== 0 && level !== 4) return false;
      if (k === 'coin' && (level === 1 || level === 3)) return false;
      return taken.filter(function (u) { return u === k; }).length < MAX[k];
    });
    var src = pick(open, rng);
    var s = SOURCES[src](level, rng);
    s.src = src;
    s.level = level;
    return s;
  }

  function others(order, answer, mistake) {
    return order.filter(function (t) { return t !== answer; }).map(function (t) { return { token: t, mistake: mistake }; });
  }

  // 상황 하나를 문제로
  function ask(kind, s, o) {
    return {
      kind: kind,
      src: s.src,
      level: s.level,
      speak: s.text,
      question: o.question,
      answerText: o.answer,
      order: o.order,
      wrongs: others(o.order, o.answer, s.hint),
      explain: o.explain,
      show: { type: 'situation', text: s.text, spinner: s.spinner },
      color: s.color,
      pic: o.pic
    };
  }

  // ───────── 4관 말로 ─────────

  function makeSay(level, rng, used) {
    var s = makeSituation(level, rng, used);
    var word = A.LEVEL_WORDS[level];
    return ask('say-' + level, s, {
      question: '이 일이 일어날 가능성을 어떻게 말할까요?',
      answer: word,
      order: A.LEVEL_WORDS,
      explain: s.why + ' 그래서 「' + word + '」예요.'
    });
  }

  // ───────── 5관 수로 ─────────

  var NUMBERS = ['0', '2분의 1', '1'];
  var NUM_KINDS = ['num-0', 'num-half', 'num-1'];
  var NUM_WHY = ['불가능하니까 0이에요.', '반반이니까 2분의 1이에요.', '확실하니까 1이에요.'];
  var BANDS = ['0과 2분의 1 사이', '꼭 2분의 1', '2분의 1과 1 사이'];
  var BAND_KINDS = ['num-low', 'num-mid', 'num-high'];
  var BAND_WHY = ['절반보다 좁아서 0과 2분의 1 사이예요.', '꼭 절반이라 꼭 2분의 1이에요.', '절반보다 넓어서 2분의 1과 1 사이예요.'];

  function makeNumber(i, rng, used) {
    var s = makeSituation(i * 2, rng, used);
    return ask(NUM_KINDS[i], s, {
      question: '이 일이 일어날 가능성을 수로 나타내면?',
      answer: NUMBERS[i],
      order: NUMBERS,
      explain: s.why + ' ' + NUM_WHY[i],
      pic: { type: 'line' }
    });
  }

  function makeBand(i, rng) {
    var total = pick([4, 6, 8], rng);
    var half = total / 2;
    var count = i === 1 ? half : i === 0 ? ri(1, half - 1, rng) : ri(half + 1, total - 1, rng);
    var two = S.shuffle(A.COLORS, rng).slice(0, 2);
    var name = A.COLOR_NAMES[two[0]];
    var s = {
      src: 'spin',
      level: i,
      hint: 'band',
      color: name,
      text: '회전판은 똑같은 ' + total + '칸이고, ' + josa(name, 'eun') + ' ' + count + '칸이에요.',
      spinner: sectors(total, count, two[0], two[1], i === 1 && ri(0, 1, rng) === 1)
    };
    return ask(BAND_KINDS[i], s, {
      question: name + '에 멈출 가능성은 어디쯤일까요?',
      answer: BANDS[i],
      order: BANDS,
      explain: total + '칸의 절반은 ' + half + '칸이에요. ' + name + ' ' + count + '칸은 ' + BAND_WHY[i],
      pic: { type: 'line' }
    });
  }

  // 주사위 카드 줄 세우기: 맞는 눈의 수가 서로 다른 넷. cards는 낮은 것부터
  function makeOrder(rng) {
    var counts = S.shuffle([0, 1, 2, 3, 4, 5, 6], rng).slice(0, 4).sort(function (a, b) { return a - b; });
    var cards = counts.map(function (c) { return pick(DICE.filter(function (d) { return d.count === c; }), rng); });
    return {
      kind: 'order',
      cards: cards,
      shuffled: S.shuffle(cards, rng),
      answerText: cards.map(function (c) { return c.text; }).join(' → '),
      wrongs: []
    };
  }

  // ───────── 6관 실험 ─────────

  var LETTERS = ['가', '나', '다'];

  function makeExperiment(kind, rng) {
    var key = kind === 'ex-even' ? 'even' : (kind === 'ex-none' ? 'no-' : '') + pick(A.COLORS, rng);
    var rest = S.shuffle(Object.keys(A.SHAPES).filter(function (k) { return k !== key; }), rng).slice(0, 2);
    var wheels = S.shuffle([key].concat(rest), rng);
    var order = LETTERS.map(function (l) { return '회전판 ' + l; });
    var label = order[wheels.indexOf(key)];
    var counts = A.simulate(key, 50, rng);
    var name = josa(A.COLOR_NAMES[key.replace('no-', '')] || '', 'i');
    var why = kind === 'ex-even' ? '세 색이 비슷하게 나왔어요. 세 칸의 넓이가 같은 '
      : kind === 'ex-none' ? name + ' 한 번도 안 나왔어요. ' + name + ' 없는 '
        : name + ' ' + counts[key] + '번으로 가장 많아요. ' + name + ' 절반인 ';
    return {
      kind: kind,
      shape: key,
      wheels: wheels,
      counts: counts,
      question: '어느 회전판을 돌렸을까요?',
      answerText: label,
      order: order,
      wrongs: others(order, label, kind),
      explain: why + label + '일 가능성이 높아요.'
    };
  }

  // ───────── 한 문제·한 판·다시 낼 문제 ─────────

  function makeProblem(kind, rng, used) {
    if (kind.indexOf('say-') === 0) return makeSay(Number(kind.slice(4)), rng, used);
    if (NUM_KINDS.indexOf(kind) >= 0) return makeNumber(NUM_KINDS.indexOf(kind), rng, used);
    if (BAND_KINDS.indexOf(kind) >= 0) return makeBand(BAND_KINDS.indexOf(kind), rng);
    return kind === 'order' ? makeOrder(rng) : makeExperiment(kind, rng);
  }

  function makeRound(num, rng) {
    var used = [];
    function add(kind) {
      var p = makeProblem(kind, rng, used);
      if (p.src) used.push(p.src);
      return p;
    }
    if (num === 4) {
      return S.shuffle([0, 0, 1, 1, 2, 2, 3, 3, 4, 4], rng).slice(0, 5).map(function (l) { return add('say-' + l); });
    }
    if (num === 5) {
      var r = ri(1, 10, rng);
      return S.shuffle(NUM_KINDS, rng).slice(0, 2).concat([r <= 4 ? 'num-low' : r <= 6 ? 'num-mid' : 'num-high', 'order']).map(add);
    }
    return S.shuffle(['ex-big', 'ex-big', ri(0, 1, rng) ? 'ex-even' : 'ex-none'], rng).map(add);
  }

  var SAY_KINDS = ['say-0', 'say-1', 'say-2', 'say-3', 'say-4'];

  // 답이 유형에 굳어 있으면 셋에 둘은 같은 유형(소재를 바꿔서), 하나는 옆 유형. 6관은 가·나·다를 새로 붙여 같은 유형으로
  function makeAgain(p, rng) {
    var row = [SAY_KINDS, NUM_KINDS, BAND_KINDS].filter(function (r) { return r.indexOf(p.kind) >= 0; })[0];
    if (!row) return p.kind.indexOf('ex-') === 0 ? makeExperiment(p.kind, rng) : null;
    var kind = p.kind;
    if (ri(1, 3, rng) === 3) {
      var at = row.indexOf(kind);
      kind = pick([row[at - 1], row[at + 1]].filter(Boolean), rng);
    }
    for (var t = 0; t < 60; t += 1) {
      var q = makeProblem(kind, rng);
      if (q.show.text !== p.show.text && (q.src !== p.src || row === BAND_KINDS)) return q;
    }
    return null;
  }

  global.AverageChance = {
    KINDS: { 4: SAY_KINDS, 5: NUM_KINDS.concat(BAND_KINDS, ['order']), 6: ['ex-big', 'ex-even', 'ex-none'] },
    DICE: DICE,
    LETTERS: LETTERS,
    makeProblem: makeProblem,
    makeRound: makeRound,
    makeAgain: makeAgain
  };
})(typeof window !== 'undefined' ? window : globalThis);
