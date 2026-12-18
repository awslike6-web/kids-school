// 5-2 수학 6단원 평균과 가능성: 1~3관 연습 문제·보기·힌트 (AveragePractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_move_spec.md §11. 4~6관 문제는 average_probability-chance.js가 만들고 여기서 한 관씩 내준다
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, note?, helper?, show?, pic?, order? }
(function (global) {
  'use strict';

  var A = global.AverageCore;
  var H = global.AverageChance;
  var S = global.MathSlots;
  var PREFIX = 'avg';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름: 정답에서 조금 벗어난 계산 실수

  var NAMES = ['도윤', '서연', '하준', '지아', '민재'];
  var DAYS = ['월요일', '화요일', '수요일', '목요일', '금요일'];
  var TEAMS = ['해바라기', '민들레', '소나무', '은행나무', '무지개', '파도', '반달', '구름'];

  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function ri(min, max, rng) { return A.randInt(min, max, rng); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function chance(percent, rng) { return ri(1, 100, rng) <= percent; }
  function has(list, v) { return list.indexOf(v) >= 0; }

  // ───────── 자료 ─────────

  // n개, lo~hi(×step), 평균은 자연수(몇십이면 5의 배수)이고 2 이상, 많고 적은 차이가 gap칸 이상
  function makeData(n, lo, hi, step, gap, rng) {
    for (var t = 0; t < 2000; t += 1) {
      var list = [];
      for (var i = 0; i < n; i += 1) list.push(ri(lo, hi, rng) * step);
      var m = A.mean(list);
      if (m === null || m < 2 || (step > 1 && m % 5 !== 0)) continue;
      if (Math.max.apply(null, list) - Math.min.apply(null, list) >= gap * step) return list;
    }
    return [6, 1, 4, 5].map(function (v) { return v * step; });
  }

  // 평균이 mean인 n개. 값은 평균에서 많아야 4만큼, 모두 같지는 않게
  function around(n, mean, rng) {
    for (var t = 0; t < 2000; t += 1) {
      var list = [];
      for (var i = 0; i < n - 1; i += 1) list.push(ri(Math.max(1, mean - 4), mean + 4, rng));
      var last = mean * n - A.sum(list);
      list.push(last);
      if (last >= Math.max(1, mean - 4) && last <= mean + 4 && !A.isLevel(list)) return list;
    }
    return [mean - 1, mean + 1].concat(new Array(n - 2).fill(mean));
  }

  // ───────── 보기: 정답 자리를 먼저 고르게 정하고 실수를 찾는다 ─────────

  // 후보 모으기: 자연수가 아니거나 0 이하, 정답과 같거나 이미 있는 값은 버린다
  function pool(answer, list) {
    var seen = {};
    seen[answer] = true;
    return list.filter(function (c) {
      if (!(c.x > 0) || c.x % 1 !== 0 || seen[c.x]) return false;
      seen[c.x] = true;
      return true;
    });
  }

  function slips(answer, step) {
    return [1, -1, 2, -2, 3, -3].map(function (k) { return { x: answer + k * step, mistake: SLIP }; });
  }

  // 오답 둘. data: 화면에 보이는 자료(둘 다 자료에 있는 수면 쓰지 않음), big: 눈에 띄게 큰 실수 이름들(하나만)
  function wrongsOf(answer, list, unit, rng, data, big) {
    var cands = pool(answer, list);
    function ok(pair) {
      if (data && has(data, pair[0].x) && has(data, pair[1].x)) return false;
      return !(big && has(big, pair[0].mistake) && has(big, pair[1].mistake));
    }
    var tries = [S.pairs(cands, 2).filter(ok), S.pairs(cands, 1).filter(ok), S.pairs(cands, 0).filter(ok)];
    if (chance(50, rng)) tries.shift(); // 절반은 「조금 벗어난 수」도 섞는다
    var got = S.bySlot(tries, S.rankBy(function (c) { return c.x < answer; }), rng);
    return got.pair.map(function (c) { return { token: c.x + unit, mistake: c.mistake }; });
  }

  // 평균을 묻는 문제의 실수: 큰 값·작은 값·양 끝의 한가운데·합·자료의 수를 잘못 셈
  function meanMistakes(values, step, withSum) {
    var s = A.sum(values);
    var n = values.length;
    var hi = Math.max.apply(null, values);
    var lo = Math.min.apply(null, values);
    var list = [{ x: hi, mistake: 'edge' }, { x: lo, mistake: 'edge' }, { x: (hi + lo) / 2, mistake: 'ends' }];
    if (withSum) list.push({ x: s, mistake: 'sum' });
    if (n > 2) list.push({ x: s / (n - 1), mistake: 'less' }, { x: s / (n + 1), mistake: 'more' });
    if (step > 1) list = list.filter(function (c) { return c.x % 5 === 0; });
    return list.concat(slips(s / n, step > 1 ? 5 : 1));
  }

  function sumText(values) { return values.join(' + ') + ' = ' + A.sum(values); }
  function meanText(values, unit) {
    var s = A.sum(values);
    return sumText(values) + ', ' + s + ' ÷ ' + values.length + ' = ' + josa(s / values.length + unit, 'ieyo') + '.';
  }

  // ───────── 1관 고르게 하기 ─────────

  var LEVEL_STORIES = ['친구들이 모은 캔의 수예요.', '친구들이 가진 구슬의 수예요.', '친구들이 만든 종이꽃의 수예요.', '친구들이 딴 귤의 수예요.'];

  function makeLevel(kind, rng) {
    var two = kind === 'lv-two';
    var values = two ? makeData(2, 1, 12, 1, 2, rng) : makeData(ri(3, 4, rng), 1, 9, 1, 3, rng);
    var mean = A.mean(values);
    return {
      kind: kind,
      note: pick(LEVEL_STORIES, rng),
      question: '고르게 하면 한 사람이 몇 개씩일까요?',
      answerText: mean + '개',
      wrongs: wrongsOf(mean, meanMistakes(values, 1, true), '개', rng, values),
      explain: '많은 쪽에서 적은 쪽으로 옮기면 모두 ' + mean + '개로 같아져요. 평균은 ' + mean + '개예요.',
      show: { type: 'dots', values: values, labels: NAMES.slice(0, values.length) }
    };
  }

  // 고르게 하려면 몇 개를 주거나 받아야 할까요? 답이 1이면 더 작은 보기가 없어 2부터 낸다
  function makeGive(rng) {
    for (;;) {
      var values = makeData(ri(3, 4, rng), 1, 9, 1, 3, rng);
      var mean = A.mean(values);
      var who = ri(0, values.length - 1, rng);
      var diff = values[who] - mean;
      if (Math.abs(diff) < 2) continue;
      var need = Math.abs(diff);
      var gap = Math.max.apply(null, values) - Math.min.apply(null, values);
      var list = [{ x: gap, mistake: 'give' }, { x: mean, mistake: 'give' }, { x: values[who], mistake: 'give' }].concat(slips(need, 1));
      var name = josa(NAMES[who], 'eun');
      return {
        kind: 'lv-give',
        note: pick(LEVEL_STORIES, rng),
        question: '모두 고르게 하려면 ' + name + ' 몇 개를 ' + (diff > 0 ? '주어야' : '더 받아야') + ' 할까요?',
        answerText: need + '개',
        wrongs: wrongsOf(need, list, '개', rng),
        explain: '고르게 하면 ' + mean + '개씩이에요. ' + name + ' ' + values[who] + '개라서 ' + need + '개를 ' + (diff > 0 ? '주면' : '더 받으면') + ' 돼요.',
        show: { type: 'dots', values: values, labels: NAMES.slice(0, values.length) }
      };
    }
  }

  // ───────── 2관 평균 구하기 ─────────

  var TABLES = [
    { note: '친구들이 만든 환경 카드의 수예요.', unit: '장', labels: NAMES },
    { note: '요일마다 읽은 책의 쪽수예요.', unit: '쪽', labels: DAYS },
    { note: '친구들의 고리 던지기 점수예요.', unit: '점', labels: NAMES },
    { note: '요일마다 한 턱걸이의 횟수예요.', unit: '번', labels: DAYS }
  ];
  var TENS = [
    { unit: '분', text: function (n, v) { return n + '일 동안 운동을 ' + v + ' 했어요.'; }, ask: '하루에 평균 몇 분 했을까요?' },
    { unit: '분', text: function (n, v) { return n + '일 동안 책을 ' + v + ' 읽었어요.'; }, ask: '하루에 평균 몇 분 읽었을까요?' },
    { unit: '번', text: function (n, v) { return '줄넘기를 ' + n + '일 동안 ' + v + ' 했어요.'; }, ask: '하루에 평균 몇 번 했을까요?' },
    { unit: '쪽', text: function (n, v) { return '책 ' + n + '권의 쪽수가 ' + josa(v, 'ieyo') + '.'; }, ask: '한 권은 평균 몇 쪽일까요?' }
  ];

  function tableOf(t, values) { return { type: 'table', values: values, labels: t.labels.slice(0, values.length), unit: t.unit }; }
  function strips(values) { return { type: 'strips', rows: [{ values: values }] }; }

  function makeAverage(kind, rng) {
    var help = kind === 'av-help';
    var t = pick(TABLES, rng);
    var values = makeData(ri(4, 5, rng), 2, 15, 1, 3, rng);
    var mean = A.mean(values);
    return {
      kind: kind,
      note: t.note,
      helper: help ? sumText(values) : undefined,
      question: '평균은 몇 ' + t.unit + '일까요?',
      answerText: mean + t.unit,
      wrongs: wrongsOf(mean, meanMistakes(values, 1, !help), t.unit, rng, values),
      explain: meanText(values, t.unit),
      show: tableOf(t, values),
      pic: strips(values)
    };
  }

  function makeTens(rng) {
    var t = pick(TENS, rng);
    var values = makeData(ri(3, 5, rng), 2, 9, 10, 3, rng);
    var mean = A.mean(values);
    return {
      kind: 'av-story',
      note: t.text(values.length, values.map(function (v) { return v + t.unit; }).join(', ')),
      question: t.ask,
      answerText: mean + t.unit,
      wrongs: wrongsOf(mean, meanMistakes(values, 10, true), t.unit, rng, values),
      explain: meanText(values, t.unit),
      pic: strips(values)
    };
  }

  // 0도 자료: 열에 일곱은 「0을 빼고 센 몫」을 넣고, 나머지는 정답이 가장 큰 자리에 온다
  function makeZero(rng) {
    var skip = chance(70, rng);
    for (;;) {
      var n = ri(4, 5, rng);
      var values = [];
      for (var i = 0; i < n; i += 1) values.push(ri(1, 9, rng));
      var z = ri(0, n - 1, rng);
      values[z] = 0;
      var mean = A.mean(values);
      var s = A.sum(values);
      if (mean === null || mean < 3 || (skip && s % (n - 1) !== 0)) continue;
      var all = pool(mean, [{ x: s / (n - 1), mistake: 'less' }].concat(meanMistakes(values, 1, true)));
      var list = S.pairs(all, 0).filter(function (pair) {
        if (has(values, pair[0].x) && has(values, pair[1].x)) return false;
        if (skip) return pair[0].mistake === 'less' || pair[1].mistake === 'less';
        return pair[0].x < mean && pair[1].x < mean;
      });
      var got = list.length && S.bySlot([list], S.rankBy(function (c) { return c.x < mean; }), rng);
      if (!got) continue;
      return {
        kind: 'av-zero',
        note: '요일마다 읽은 책의 쪽수예요. ' + DAYS[z] + '에는 읽지 않았어요.',
        question: n + '일의 평균은 몇 쪽일까요?',
        answerText: mean + '쪽',
        wrongs: got.pair.map(function (c) { return { token: c.x + '쪽', mistake: c.mistake }; }),
        explain: '0쪽인 날도 세어서 ' + n + '일이에요. ' + s + ' ÷ ' + n + ' = ' + josa(mean + '쪽', 'ieyo') + '.',
        show: tableOf({ labels: DAYS, unit: '쪽' }, values),
        pic: strips(values)
      };
    }
  }

  // ───────── 3관 평균 활용 ─────────

  // 사람 수가 다른 두 모둠. trap: 합계는 많은 쪽이 크지만 평균은 사람이 적은 쪽이 큼, both: 사람 많은 쪽이 둘 다 큼, same: 평균이 같음
  function makeCompare(kind, rng) {
    var few = ri(3, 4, rng);
    var many = few + 1;
    var low = ri(5, 8, rng);
    var high = low + (kind === 'us-same' ? 0 : ri(1, 2, rng));
    if (kind === 'us-trap') { while (high * few >= low * many) high -= 1; if (high === low) return makeCompare(kind, rng); }
    var fewMean = kind === 'us-trap' ? high : low;
    var manyMean = kind === 'us-trap' ? low : high;
    var names = S.shuffle(TEAMS, rng).slice(0, 2).map(function (n) { return n + ' 모둠'; });
    var groups = [{ values: around(few, fewMean, rng), mean: fewMean }, { values: around(many, manyMean, rng), mean: manyMean }];
    if (chance(50, rng)) groups.reverse();
    groups.forEach(function (g, i) { g.name = names[i]; });
    var best = fewMean === manyMean ? null : groups.filter(function (g) { return g.mean === high; })[0];
    var answer = best ? best.name : '똑같아요';
    var order = [names[0], names[1], '똑같아요'];
    return {
      kind: kind,
      note: '두 모둠의 고리 던지기 점수예요.',
      question: '한 사람당 점수가 더 높은 모둠은 어디일까요?',
      answerText: answer,
      order: order,
      wrongs: order.filter(function (t) { return t !== answer; }).map(function (t) { return { token: t, mistake: 'cmp' }; }),
      explain: groups.map(function (g) {
        var s = A.sum(g.values);
        return josa(g.name, 'eun') + ' ' + s + ' ÷ ' + g.values.length + ' = ' + g.mean + '점';
      }).join(', ') + (best ? '이에요. 평균이 더 높은 쪽은 ' + josa(best.name, 'ieyo') + '.' : '이에요. 평균이 똑같아요.'),
      show: { type: 'groups', groups: groups.map(function (g) { return { name: g.name, values: g.values }; }), unit: '점' },
      pic: { type: 'strips', rows: groups.map(function (g) { return { name: g.name, values: g.values }; }) }
    };
  }

  var TOTALS = [
    { unit: '쪽', text: function (n, m) { return n + '일 동안 책을 하루에 평균 ' + m + '쪽씩 읽었어요.'; }, ask: '모두 몇 쪽 읽었을까요?', hint: '날마다 평균만큼 읽었다고 생각해요' },
    { unit: '분', text: function (n, m) { return n + '일 동안 피아노를 하루에 평균 ' + m + '분씩 쳤어요.'; }, ask: '모두 몇 분 쳤을까요?', hint: '날마다 평균만큼 쳤다고 생각해요' },
    { unit: '개', text: function (n, m) { return n + '명이 캔을 한 사람당 평균 ' + m + '개씩 모았어요.'; }, ask: '모두 몇 개 모았을까요?', hint: '모두 평균만큼 모았다고 생각해요' }
  ];

  function makeTotal(rng) {
    var t = pick(TOTALS, rng);
    var n = ri(3, 6, rng);
    var m = ri(5, 14, rng);
    var total = n * m;
    var list = [{ x: n + m, mistake: 'total' }, { x: (n - 1) * m, mistake: 'total' }, { x: (n + 1) * m, mistake: 'total' }, { x: total + 10, mistake: 'total' }, { x: total - 10, mistake: 'total' }].concat(slips(total, 1));
    return {
      kind: 'us-total',
      note: t.text(n, m),
      question: t.ask,
      answerText: total + t.unit,
      wrongs: wrongsOf(total, list, t.unit, rng),
      explain: '(평균) × (자료의 수)로 구해요. ' + m + ' × ' + n + ' = ' + josa(total + t.unit, 'ieyo') + '.',
      hint: t.hint
    };
  }

  function makeMissing(rng) {
    for (;;) {
      var n = ri(4, 5, rng);
      var mean = ri(5, 12, rng);
      var values = around(n, mean, rng);
      var at = ri(0, n - 1, rng);
      var need = values[at];
      if (need === mean || need < 2) continue;
      var known = values.filter(function (v, i) { return i !== at; });
      var rest = A.sum(known);
      var total = mean * n;
      var list = [{ x: mean, mistake: 'avg' }, { x: rest, mistake: 'big' }, { x: total, mistake: 'big' }].concat(slips(need, 1));
      var shown = values.map(function (v, i) { return i === at ? null : v; });
      return {
        kind: 'us-miss',
        note: '요일마다 읽은 책의 쪽수예요. ' + DAYS[at] + ' 기록이 지워졌어요.',
        question: n + '일의 평균은 ' + josa(mean + '쪽', 'ieyo') + '. ' + DAYS[at] + '에는 몇 쪽을 읽었을까요?',
        answerText: need + '쪽',
        wrongs: wrongsOf(need, list, '쪽', rng, null, ['big']),
        explain: '모두 더하면 ' + mean + ' × ' + n + ' = ' + total + ', 나머지는 ' + josa(rest, 'ieyo') + '. ' + total + ' − ' + rest + ' = ' + josa(need + '쪽', 'ieyo') + '.',
        show: { type: 'table', values: shown, labels: DAYS.slice(0, n), unit: '쪽' },
        pic: { type: 'bars', values: shown, labels: DAYS.slice(0, n), mean: mean }
      };
    }
  }

  // ───────── 한 문제·한 판 ─────────

  var MAKERS = {
    'lv-two': makeLevel.bind(null, 'lv-two'), 'lv-mean': makeLevel.bind(null, 'lv-mean'), 'lv-give': makeGive,
    'av-help': makeAverage.bind(null, 'av-help'), 'av-calc': makeAverage.bind(null, 'av-calc'), 'av-story': makeTens, 'av-zero': makeZero,
    'us-trap': makeCompare.bind(null, 'us-trap'), 'us-both': makeCompare.bind(null, 'us-both'), 'us-same': makeCompare.bind(null, 'us-same'),
    'us-total': makeTotal, 'us-miss': makeMissing
  };

  function makeProblem(kind, rng) { return MAKERS[kind] ? MAKERS[kind](rng) : H.makeProblem(kind, rng); }

  function makeRound(num, rng) {
    if (num > 3) return H.makeRound(num, rng);
    var r = ri(1, 10, rng);
    var kinds = num === 1 ? ['lv-two', 'lv-mean', 'lv-give']
      : num === 2 ? ['av-help', 'av-calc', r <= 5 ? 'av-story' : 'av-zero']
        : [r <= 4 ? 'us-trap' : r <= 7 ? 'us-both' : 'us-same', 'us-total', 'us-miss'];
    return kinds.map(function (k) { return makeProblem(k, rng); });
  }

  // 답이 하나로 굳은 유형은 셋에 하나꼴로 옆 유형을 다시 낸다. 그 밖의 유형은 null → 공용 sameKind가 고른다
  function makeAgain(p, rng) {
    if (p.kind === 'us-same') return makeCompare(chance(67, rng) ? 'us-same' : pick(['us-trap', 'us-both'], rng), rng);
    return H.makeAgain(p, rng);
  }

  // 첫 오답에 나오는 글. 답이나 셈 결과를 말하지 않는다
  var HINTS = {
    edge: '많은 쪽이 적은 쪽에 나누어 주면요?',
    ends: '가운데에 있는 자료도 함께 생각해요',
    sum: '모두 더한 다음에 할 일이 또 있어요',
    less: '빠뜨린 자료가 없는지 세어 봐요',
    more: '자료가 모두 몇 개인지 다시 세어요',
    give: '고르게 하면 몇 개인지 먼저 구해요',
    cmp: '두 모둠의 사람 수가 같은지 먼저 봐요',
    avg: '먼저 모두 더하면 얼마인지 구해요',
    big: '먼저 모두 더하면 얼마인지 구해요',
    count: '맞는 것이 몇 개인지 세어 봐요',
    life: '언제나, 가끔, 전혀 중 어느 쪽일까요?',
    'ex-big': '가장 많이 나온 색부터 찾아봐요',
    'ex-even': '세 색이 나온 횟수를 견주어 봐요',
    'ex-none': '한 번도 안 나온 색이 있나요?'
  };

  function hintFor(mistake, p) {
    if (p.hint) return p.hint;
    if (mistake === 'spin') return josa(p.color, 'i') + ' 얼마나 넓은지 봐요';
    if (mistake === 'band') return josa(p.color, 'eul') + ' 회전판의 절반과 견주어 봐요';
    if (mistake !== SLIP) return HINTS[mistake];
    if (p.kind === 'lv-give') return HINTS.give;
    if (p.kind === 'us-miss') return HINTS.avg;
    if (p.kind === 'av-help') return '합을 자료의 수로 다시 나누어 봐요';
    return p.kind.indexOf('lv-') === 0 ? '옮긴 뒤에 모두 같은지 다시 봐요' : '더하기와 나누기를 다시 해 봐요';
  }

  function hintsOf(p) {
    var out = {};
    p.wrongs.forEach(function (w) { out[w.mistake] = hintFor(w.mistake, p); });
    return out;
  }

  // 살펴보기(2관)의 세 질문 보기 [정답, 오답, 오답]. 정답 자리를 먼저 정한다
  function trios(values) {
    var s = A.sum(values);
    var n = values.length;
    var sums = [{ x: s - values[n - 1], mistake: 'sum' }, { x: s + values[0], mistake: 'sum' }, { x: s + 10, mistake: 'sum' }, { x: s - 10, mistake: 'sum' }].concat(slips(s, 1));
    function trio(answer, list, unit, data) { return [answer + unit].concat(wrongsOf(answer, list, unit, null, data).map(function (w) { return w.token; })); }
    return { sum: trio(s, sums, ''), count: trio(n, slips(n, 1), ''), mean: trio(s / n, meanMistakes(values, 1, true), '', values) };
  }

  global.AveragePractice = {
    PREFIX: PREFIX,
    KINDS: {
      1: ['lv-two', 'lv-mean', 'lv-give'],
      2: ['av-help', 'av-calc', 'av-story', 'av-zero'],
      3: ['us-trap', 'us-both', 'us-same', 'us-total', 'us-miss'],
      4: H.KINDS[4],
      5: H.KINDS[5],
      6: H.KINDS[6]
    },
    NAMES: NAMES,
    DAYS: DAYS,
    makeData: makeData,
    around: around,
    makeProblem: makeProblem,
    makeRound: makeRound,
    makeAgain: makeAgain,
    hintsOf: hintsOf,
    trios: trios
  };
})(typeof window !== 'undefined' ? window : globalThis);
