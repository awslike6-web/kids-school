// 3-1 수학 5단원 길이와 시간: 연습 문제·보기·힌트 (LenTimePractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §4·§5. 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, note?, show?, pic? }, 초 멈추기만 { kind:'stop', target }
// 길이는 mm·m, 시간은 초 정수로만 계산한다
(function (global) {
  'use strict';

  var C = global.LenTimeCore;
  var S = global.MathSlots;
  var PREFIX = 'lt3';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름: 정답에서 조금 벗어난 계산 실수

  var KINDS = {
    1: ['read-zero', 'read-off', 'len-fit'],
    2: ['to-mm', 'to-cm', 'to-m', 'to-km', 'len-add', 'len-sub'],
    3: ['hand-five', 'hand-any', 'time-fit'],
    4: ['to-sec', 'to-min', 't-add', 't-add-up', 't-sub', 't-sub-down', 't-end']
  };

  function ri(min, max, rng) { return C.randInt(min, max, rng); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function c(v, mistake) { return { v: v, mistake: mistake }; }

  // ───────── 보기: 정답 자리(작은·가운데·큰 값)를 먼저 고르게 정하고 실수를 찾는다 ─────────

  // 한 오답은 큰 단위가, 다른 오답은 작은 단위가 정답과 같으면 둘이 겹치는 곳이 곧 정답이다
  function crosses(pair, answer, unit) {
    function big(v) { return Math.floor(v / unit) === Math.floor(answer / unit); }
    function small(v) { return v % unit === answer % unit; }
    return (big(pair[0].v) && small(pair[1].v)) || (big(pair[1].v) && small(pair[0].v));
  }

  // cands: 실제로 하는 실수(앞쪽 이름이 먼저), steps: 모자랄 때 정답에서 벗어날 만큼들
  // o: { unit: 큰 단위 하나가 작은 단위 몇인가, first: 놓일 수 있으면 먼저 쓸 실수, min: 보기로 쓸 가장 작은 값 }
  function wrongsOf(answer, cands, steps, textOf, rng, o) {
    var opts = o || {};
    var seen = {};
    seen[answer] = true;
    function fresh(x) {
      if (!(x.v >= (opts.min || 1)) || seen[x.v]) return false;
      seen[x.v] = true;
      return true;
    }
    var natural = cands.filter(fresh);
    var all = natural.concat(steps.map(function (d) { return c(answer + d, SLIP); }).filter(fresh));
    function clean(pairs) {
      return opts.unit ? pairs.filter(function (p) { return !crosses(p, answer, opts.unit); }) : pairs;
    }
    var got = S.bySlot(
      [clean(S.pairs(natural, 2)), clean(S.pairs(all, 1)), clean(S.pairs(all, 0)), S.pairs(all, 0)],
      S.rankBy(function (x) { return x.v < answer; }), rng,
      opts.first ? { prefer: function (p) { return p[0].mistake === opts.first || p[1].mistake === opts.first; } } : null
    );
    return got.pair.map(function (x) { return { token: textOf(x.v), mistake: x.mistake }; });
  }

  // ───────── 1관 자로 재기 ─────────

  var STARTS = [10, 15, 20, 25];

  function makeRead(kind, rng) {
    var off = kind === 'read-off';
    var start, len;
    do {
      start = off ? pick(STARTS, rng) : 0;
      len = ri(11, off ? 42 : 58, rng);
    } while (len % 10 === 0 || start + len > 60);
    var end = start + len;
    var cm = Math.floor(len / 10);
    var mm = len % 10;
    var cands = off ? [c(end, 'end')] : [c(mm * 10 + cm, 'swap')];
    cands.push(c(len + 10, 'cm'), c(len - 10, 'cm'));
    var bar = { start: start, end: end };
    return {
      kind: kind,
      question: '막대의 길이는 몇 cm 몇 mm일까요?',
      answerText: C.fmtMm(len),
      wrongs: wrongsOf(len, cands, [1, -1, 2, -2], C.fmtMm, rng, { unit: 10, first: 'end' }),
      explain: (off ? C.fmtMm(start) + ' 눈금에서 ' + C.fmtMm(end) + ' 눈금까지 ' : '') + '1cm가 ' + cm + '개, 1mm가 ' + mm + '개라서 ' + C.fmtMm(len) + '예요.',
      show: { type: 'ruler', bar: bar },
      pic: { type: 'zoom', bar: bar }
    };
  }

  // 알맞은 단위: [물건, 수, 답의 단위]. 세 보기는 수가 같고 단위만 다르다
  var LENGTHS = [
    ['동전의 두께', 2, 'mm'], ['개미의 몸길이', 5, 'mm'], ['색연필 심의 굵기', 3, 'mm'],
    ['새 연필의 길이', 18, 'cm'], ['가위의 길이', 15, 'cm'], ['실내화의 길이', 22, 'cm'],
    ['교실 문의 높이', 2, 'm'], ['버스의 길이', 11, 'm'], ['농구 골대의 높이', 3, 'm'],
    ['걸어서 30분쯤 가는 거리', 2, 'km'], ['자동차로 한 시간쯤 달린 거리', 60, 'km'], ['비행기가 높이 날 때의 높이', 10, 'km']
  ];
  var LENGTH_UNITS = ['mm', 'cm', 'm', 'km'];

  var TIMES = [
    ['횡단보도를 건너는 데', 20, '초'], ['50m를 힘껏 달리는 데', 11, '초'], ['물 한 컵을 마시는 데', 10, '초'], ['손뼉을 열 번 치는 데', 5, '초'],
    ['양치질을 하는 데', 3, '분'], ['라면을 끓이는 데', 4, '분'], ['샤워를 하는 데', 10, '분'], ['노래 한 곡을 듣는 데', 4, '분'],
    ['밤에 잠을 자는 데', 9, '시간'], ['영화 한 편을 보는 데', 2, '시간'], ['학교에서 하루를 보내는 데', 5, '시간'], ['높은 산에 올라갔다 내려오는 데', 6, '시간']
  ];
  var TIME_UNITS = ['초', '분', '시간'];

  function fitWrongs(n, unit, units) {
    return units.filter(function (u) { return u !== unit; }).map(function (u) { return { token: n + u, mistake: 'unit' }; });
  }

  function makeLenFit(rng) {
    var it = pick(LENGTHS, rng);
    var at = LENGTH_UNITS.indexOf(it[2]);
    var from = at === 0 ? 0 : at === 3 ? 1 : ri(0, 1, rng); // 이어진 단위 셋
    return {
      kind: 'len-fit',
      question: josa(it[0], 'ro') + ' 알맞은 것은?',
      answerText: it[1] + it[2],
      wrongs: fitWrongs(it[1], it[2], LENGTH_UNITS.slice(from, from + 3)),
      explain: josa(it[0], 'eun') + ' ' + it[1] + it[2] + '쯤이에요. 같은 수라도 단위가 다르면 길이가 아주 달라요.'
    };
  }

  function makeTimeFit(rng) {
    var it = pick(TIMES, rng);
    return {
      kind: 'time-fit',
      question: it[0] + ' 걸리는 시간으로 알맞은 것은?',
      answerText: it[1] + it[2],
      wrongs: fitWrongs(it[1], it[2], TIME_UNITS),
      explain: it[1] + it[2] + '쯤이 알맞아요. 60초가 1분, 60분이 1시간이에요.'
    };
  }

  // ───────── 2관 단위 바꾸기 ─────────

  function makeSmall(kind, rng) {
    var cm, mm;
    do {
      cm = ri(2, 9, rng);
      mm = ri(1, 9, rng);
    } while (cm === mm); // 자리를 바꾼 오답이 정답과 같아진다
    var len = cm * 10 + mm;
    var sum = cm * 10 + 'mm와 ' + mm + 'mm';
    if (kind === 'to-mm') {
      return {
        kind: kind,
        question: C.fmtMm(len) + '는 몇 mm일까요?',
        answerText: len + 'mm',
        wrongs: wrongsOf(len, [c(cm * 100 + mm, 'join'), c(len * 10, 'join'), c(mm * 10 + cm, 'swap'), c(cm + mm, 'plain')], [10, -10], function (v) { return v + 'mm'; }, rng),
        explain: cm + 'cm는 ' + cm * 10 + 'mm예요. ' + sum + '를 더하면 ' + len + 'mm예요.'
      };
    }
    return {
      kind: kind,
      question: len + 'mm는 몇 cm 몇 mm일까요?',
      answerText: C.fmtMm(len),
      wrongs: wrongsOf(len, [c(len * 10, 'unit'), c(mm * 10 + cm, 'swap'), c(cm * 100 + mm, 'join'), c(cm * 10, 'drop')], [10, -10, -20], C.fmtMm, rng, { unit: 10 }),
      explain: len + 'mm는 ' + sum + '예요. ' + cm * 10 + 'mm가 ' + cm + 'cm라서 ' + C.fmtMm(len) + '예요.'
    };
  }

  function makeLarge(kind, rng) {
    var km = ri(1, 9, rng);
    var m = (ri(0, 1, rng) ? ri(1, 9, rng) : ri(11, 99, rng)) * 10; // 절반은 백의 자리가 0
    var len = km * 1000 + m;
    var parts = km * 1000 + 'm와 ' + m + 'm';
    var zero = [c(km * 1000 + m / 10, 'zero'), c(km * 10000 + m, 'zero')];
    if (m < 100) zero.push(c(km * 1000 + m * 10, 'zero'));
    if (kind === 'to-m') {
      if (m < 100) zero.unshift(c(km * 100 + m, 'zero'));
      return {
        kind: kind,
        question: C.fmtM(len) + '는 몇 m일까요?',
        answerText: len + 'm',
        wrongs: wrongsOf(len, zero.concat([c(km * 100 + m, 'hundred')]), [1000, -1000, -10], function (v) { return v + 'm'; }, rng),
        explain: km + 'km는 ' + km * 1000 + 'm예요. ' + parts + '를 더하면 ' + len + 'm예요.'
      };
    }
    return {
      kind: kind,
      question: len + 'm는 몇 km 몇 m일까요?',
      answerText: C.fmtM(len),
      wrongs: wrongsOf(len, zero.concat([c(km * 1000, 'drop')]), [1000, -1000, 2000], C.fmtM, rng, { unit: 1000 }),
      explain: len + 'm는 ' + parts + '예요. ' + km * 1000 + 'm가 ' + km + 'km라서 ' + C.fmtM(len) + '예요.'
    };
  }

  // 받아올림·받아내림이 있는 길이 계산. 작은 단위 열 칸이 큰 단위 하나: cm와 mm(한 칸 1mm), km와 m(한 칸 100m)
  function makeLenCalc(kind, rng) {
    var add = kind === 'len-add';
    var large = ri(0, 1, rng) === 1;
    var fmt = large ? C.fmtM : C.fmtMm;
    var one = large ? 100 : 1;
    var unit = one * 10;
    var bigName = large ? 'km' : 'cm';
    var smallName = large ? 'm' : 'mm';
    var x, y;
    do {
      x = ri(add ? 2 : 1, add ? 9 : 8, rng);
      y = ri(2, 9, rng);
    } while (add ? x + y <= 10 : x >= y);
    var a = (add ? ri(1, 5, rng) : ri(4, 9, rng)) * unit + x * one;
    var b = ri(1, add ? 4 : 3, rng) * unit + y * one;
    var answer = add ? a + b : a - b;
    var bigs = Math.floor(a / unit) - Math.floor(b / unit);
    var cands = add
      ? [c(answer - unit, 'forget'), c(answer + unit, 'extra')]
      : [c(answer + unit, 'forget'), c(bigs * unit + (y - x) * one, 'flip'), c(answer - unit, 'extra')];
    return {
      kind: kind,
      question: fmt(a) + (add ? ' + ' : ' − ') + fmt(b) + '는 얼마일까요?',
      answerText: fmt(answer),
      wrongs: wrongsOf(answer, cands, [2 * unit, -2 * unit, one, -one, 2 * one, -2 * one], fmt, rng, { unit: unit, first: 'forget' }),
      explain: add
        ? smallName + '끼리 더하면 ' + (x + y) * one + smallName + '예요. ' + unit + smallName + '를 1' + bigName + '로 올려서 ' + fmt(answer) + '예요.'
        : '1' + bigName + '를 ' + unit + smallName + '로 내려요. ' + (unit + x * one) + smallName + '에서 ' + y * one + smallName + '를 빼서 ' + fmt(answer) + '예요.'
    };
  }

  // ───────── 3관 초바늘 읽기 ─────────

  function makeHand(kind, rng) {
    var five = kind === 'hand-five';
    var n = five ? ri(2, 11, rng) : ri(1, 10, rng); // 1(5초)은 힌트와 부딪혀 내지 않는다
    var more = five ? 0 : ri(1, 4, rng);
    var sec = n * 5 + more;
    var cands = five
      ? [c(n, 'number'), c(n * 10, 'number'), c(sec + 5, 'next'), c(sec - 5, 'next')]
      : [c(n + more, 'number'), c(n * 10 + more, 'number'), c(n * 5, 'next')];
    return {
      kind: kind,
      question: '초바늘이 몇 초를 가리킬까요?',
      answerText: sec + '초',
      wrongs: wrongsOf(sec, cands, five ? [1, -1] : [1, -1, 5, -5], function (v) { return v + '초'; }, rng, { first: 'number' }),
      explain: '숫자 ' + n + '까지 5초씩 ' + n + '번이면 ' + n * 5 + '초예요.' + (more ? ' 작은 눈금 ' + more + '칸을 더해 ' + sec + '초예요.' : ''),
      show: { type: 'hand', sec: sec }
    };
  }

  // ───────── 4관 시간 계산 ─────────

  // 「몇 분 몇 초일까요?」의 보기는 모두 1분 이상(min: 60): 「40초」는 풀지 않고도 지울 수 있다
  function secText(v) { return v + '초'; }
  var TIME_STEPS = [120, -120, 10, -10, 20, -20];

  function makeToSec(rng) {
    var m, s;
    do {
      m = ri(1, 4, rng);
      s = ri(1, 11, rng) * 5;
    } while (m * 60 + s === 100); // 답이 100초면 「1분은 100초가 아니라」와 부딪힌다
    var sec = m * 60 + s;
    return {
      kind: 'to-sec',
      question: C.fmtSec(sec) + '는 모두 몇 초일까요?',
      answerText: secText(sec),
      wrongs: wrongsOf(sec, [c(m * 100 + s, 'hundred'), c(m * 60, 'drop'), c(m * 10 + s, 'ten'), c(60 + s, 'one'), c(sec + 60, 'one')], [10, -10], secText, rng, { first: 'hundred' }),
      explain: m + '분은 ' + m * 60 + '초예요. ' + m * 60 + '초와 ' + s + '초를 더하면 ' + sec + '초예요.',
      pic: { type: 'pack', sec: sec, rest: s + '초' }
    };
  }

  function makeToMin(rng) {
    var sec;
    do { sec = ri(14, 58, rng) * 5; } while (sec % 60 === 0);
    var m = Math.floor(sec / 60);
    var h = Math.floor(sec / 100);
    var left = sec % 100;
    var cands = [];
    if (left < 60 && h > 0) cands.push(c(h * 60 + left, 'hundred'));
    if (left < 60) cands.push(c(m * 60 + left, 'rest'));
    cands.push(c(m * 60, 'drop'), c(sec + 60, 'one'), c(sec - 60, 'one'));
    return {
      kind: 'to-min',
      question: sec + '초는 몇 분 몇 초일까요?',
      answerText: C.fmtSec(sec),
      wrongs: wrongsOf(sec, cands, [120, -120, 10, -10], C.fmtSec, rng, { unit: 60, first: 'hundred', min: 60 }),
      explain: sec + '초는 ' + m * 60 + '초와 ' + sec % 60 + '초예요. ' + m * 60 + '초가 ' + m + '분이라서 ' + C.fmtSec(sec) + '예요.',
      pic: { type: 'pack', sec: sec, rest: '?초' }
    };
  }

  // 초끼리 더한 값 sum이 60을 넘을 때의 실수들. base: 올리기 전의 분(초로)
  function carryMistakes(answer, base, sum) {
    var list = [];
    if (sum >= 100) list.push(c(base + 60 + sum - 100, 'hundred'));
    list.push(c(answer - 60, 'forget'), c(answer + 60, 'extra'));
    return list;
  }

  function carryPair(rng) {
    var x, y;
    do {
      x = ri(2, 11, rng) * 5;
      y = ri(2, 11, rng) * 5;
    } while (x + y < 65);
    return [x, y];
  }

  function makeAdd(kind, rng) {
    var up = kind === 't-add-up';
    var pair = up ? carryPair(rng) : null;
    while (!pair || (!up && pair[0] + pair[1] >= 60)) pair = [ri(1, 10, rng) * 5, ri(1, 10, rng) * 5];
    var a = ri(1, 4, rng) * 60 + pair[0];
    var b = ri(1, 3, rng) * 60 + pair[1];
    var sum = pair[0] + pair[1];
    var answer = a + b;
    var p = {
      kind: kind,
      question: C.fmtSec(a) + ' + ' + C.fmtSec(b) + '는 몇 분 몇 초일까요?',
      answerText: C.fmtSec(answer),
      wrongs: wrongsOf(answer, up ? carryMistakes(answer, answer - sum, sum) : [c(answer + 60, 'extra')], up ? TIME_STEPS : [-60].concat(TIME_STEPS), C.fmtSec, rng, { unit: 60, first: up ? 'hundred' : 'extra', min: 60 }),
      explain: '초끼리 더하면 ' + sum + '초예요. ' + (up ? '60초를 1분으로 올려서 ' : '60초가 안 되니 그대로 ') + C.fmtSec(answer) + '예요.'
    };
    if (up) p.pic = { type: 'pack', sec: sum, rest: '?초', note: '초끼리 더한 ' + sum + '초' };
    return p;
  }

  function makeSub(kind, rng) {
    var down = kind === 't-sub-down';
    var x, y;
    do {
      x = ri(1, 11, rng) * 5;
      y = ri(1, 11, rng) * 5;
    } while (down ? x >= y : x <= y);
    var m1 = ri(5, 8, rng); // 답의 분이 0이 되지 않게
    var m2 = ri(1, 3, rng);
    var answer = (m1 - m2) * 60 + x - y;
    var cands = down
      ? [c(answer + 60, 'forget'), c((m1 - m2) * 60 + y - x, 'flip'), c(answer - 60, 'extra')]
      : [c(answer - 60, 'extra')];
    if (down && x + 100 - y < 60) cands.unshift(c((m1 - 1 - m2) * 60 + x + 100 - y, 'hundred'));
    return {
      kind: kind,
      question: C.fmtSec(m1 * 60 + x) + ' − ' + C.fmtSec(m2 * 60 + y) + '는 몇 분 몇 초일까요?',
      answerText: C.fmtSec(answer),
      wrongs: wrongsOf(answer, cands, down ? TIME_STEPS : [60].concat(TIME_STEPS), C.fmtSec, rng, { unit: 60, first: down ? 'hundred' : 'extra', min: 60 }),
      explain: down
        ? '1분을 60초로 내려요. ' + (60 + x) + '초에서 ' + y + '초를 빼면 ' + (60 + x - y) + '초, 분은 ' + (m1 - 1) + '분에서 ' + m2 + '분을 빼서 ' + C.fmtSec(answer) + '예요.'
        : '초끼리 빼면 ' + (x - y) + '초, 분끼리 빼면 ' + (m1 - m2) + '분이라서 ' + C.fmtSec(answer) + '예요.'
    };
  }

  var ENDS = ['줄넘기를', '책 읽기를', '그림 그리기를', '피아노 연습을', '방 청소를'];

  // 끝난 시각: 초에서만 올리고 분은 60을 넘지 않는다
  function makeEnd(rng) {
    var pair = carryPair(rng);
    var hour = ri(1, 11, rng);
    var start = ri(5, 40, rng) * 60 + pair[0];
    var took = ri(1, 9, rng) * 60 + pair[1];
    var answer = start + took;
    var sum = pair[0] + pair[1];
    function clock(v) { return hour + '시 ' + C.fmtSec(v); }
    return {
      kind: 't-end',
      note: clock(start) + '에 ' + pick(ENDS, rng) + ' 시작해서 ' + C.fmtSec(took) + ' 동안 했어요.',
      question: '끝난 시각은 언제일까요?',
      answerText: clock(answer),
      wrongs: wrongsOf(answer, carryMistakes(answer, answer - sum, sum), TIME_STEPS, clock, rng, { unit: 60, first: 'hundred' }),
      explain: '초끼리 더하면 ' + sum + '초예요. 60초를 1분으로 올려서 ' + clock(answer) + '예요.'
    };
  }

  // ───────── 첫 힌트 (26자 안, 답을 말하지 않음). 이름이 없는 실수는 etc ─────────

  var HINTS = {
    'read-zero': { etc: '큰 눈금은 1cm, 작은 눈금은 1mm예요' },
    'read-off': { end: '막대가 0에서 시작하지 않아요', etc: '큰 눈금은 1cm, 작은 눈금은 1mm예요' },
    'len-fit': { etc: '1cm는 손톱 너비쯤이에요' },
    'to-mm': { etc: '1cm는 10mm와 같아요' },
    'to-cm': { etc: '1cm는 10mm와 같아요' },
    'to-m': { zero: 'm가 몇 자리 수인지 봐요', etc: '1km는 1000m와 같아요' },
    'to-km': { zero: 'm가 몇 자리 수인지 봐요', etc: '1km는 1000m와 같아요' },
    'len-add': { etc: '작은 단위부터 더해요. 넘치면 올려요' },
    'len-sub': { etc: '작은 단위부터 빼요. 모자라면 내려요' },
    'hand-five': { number: '숫자 1은 5초를 나타내요', etc: '12부터 작은 눈금을 세어 봐요' },
    'hand-any': { number: '숫자 1은 5초를 나타내요', etc: '12부터 작은 눈금을 세어 봐요' },
    'time-fit': { etc: '1초는 눈을 한 번 깜빡이는 시간쯤이에요' },
    'to-sec': { hundred: '1분은 100초가 아니라 60초예요', etc: '60초씩 묶어 1분으로 생각해요' },
    'to-min': { hundred: '1분은 100초가 아니라 60초예요', etc: '60초씩 묶어 1분으로 생각해요' },
    't-add': { etc: '초끼리 먼저 계산해 봐요' },
    't-sub': { etc: '초끼리 먼저 계산해 봐요' },
    't-add-up': { hundred: '60초가 되면 1분으로 올려요', etc: '초끼리 더하면 60초가 넘어요' },
    't-end': { hundred: '60초가 되면 1분으로 올려요', etc: '초끼리 더하면 60초가 넘어요' },
    't-sub-down': { hundred: '1분을 내리면 60초가 돼요', etc: '초끼리 뺄 수 있는지 봐요' }
  };

  function hintsOf(p) {
    var table = HINTS[p.kind];
    var out = {};
    p.wrongs.forEach(function (w) { out[w.mistake] = table[w.mistake] || table.etc; });
    return out;
  }

  // ───────── 문제와 한 판 ─────────

  function makeProblem(kind, rng) {
    switch (kind) {
      case 'read-zero': case 'read-off': return makeRead(kind, rng);
      case 'len-fit': return makeLenFit(rng);
      case 'to-mm': case 'to-cm': return makeSmall(kind, rng);
      case 'to-m': case 'to-km': return makeLarge(kind, rng);
      case 'len-add': case 'len-sub': return makeLenCalc(kind, rng);
      case 'hand-five': case 'hand-any': return makeHand(kind, rng);
      case 'time-fit': return makeTimeFit(rng);
      case 'stop': return { kind: kind, target: pick(C.SENSE_TARGETS, rng) };
      case 'to-sec': return makeToSec(rng);
      case 'to-min': return makeToMin(rng);
      case 't-add': case 't-add-up': return makeAdd(kind, rng);
      case 't-sub': case 't-sub-down': return makeSub(kind, rng);
      case 't-end': return makeEnd(rng);
      default: throw new Error('모르는 유형: ' + kind);
    }
  }

  // 한 판의 짜임: 칸마다 하나를 고른다. 받아올림·받아내림이 없는 것은 셋에 하나
  var ROUNDS = {
    1: [['read-zero'], ['read-off'], ['len-fit']],
    2: [['to-mm', 'to-cm'], ['to-m', 'to-km'], ['len-add', 'len-sub']],
    3: [['hand-five', 'hand-any'], ['time-fit'], ['stop']],
    4: [['to-sec', 'to-min'], ['t-add', 't-add-up', 't-add-up'], ['t-sub', 't-sub-down', 't-sub-down'], ['t-end']]
  };

  function makeRound(lab, rng) {
    return ROUNDS[lab].map(function (kinds) { return makeProblem(pick(kinds, rng), rng); });
  }

  global.LenTimePractice = { PREFIX: PREFIX, KINDS: KINDS, LENGTHS: LENGTHS, TIMES: TIMES, makeProblem: makeProblem, makeRound: makeRound, hintsOf: hintsOf };
})(typeof window !== 'undefined' ? window : globalThis);
