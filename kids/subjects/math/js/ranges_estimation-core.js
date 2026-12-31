// 5-2 수학 1단원 수의 범위와 올림·버림·반올림: 연습 문제·보기·힌트 (RangeCore, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_ranges_spec.md. 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, column?, pic? }
(function (global) {
  'use strict';

  var S = global.MathSlots;
  var PREFIX = 'range';

  function rnd(rng) { return typeof rng === 'function' ? rng() : Math.random(); }
  function ri(lo, hi, rng) { return lo + Math.floor(rnd(rng) * (hi - lo + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function comma(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

  // ───────── 어림: 단위(10·100·1000)에 맞춰 올림·버림·반올림 ─────────

  function down(n, unit) { return Math.floor(n / unit) * unit; }
  function up(n, unit) { return Math.ceil(n / unit) * unit; }
  function round(n, unit) { return Math.floor((n * 2 + unit) / (unit * 2)) * unit; }
  // unit 자리 바로 아래 자리의 숫자
  function below(n, unit) { return Math.floor((n % unit) / (unit / 10)); }

  // ───────── 1관 수의 범위 ─────────

  // side: 기준이 왼쪽 끝(min)인지 오른쪽 끝(max)인지, closed: 기준이 되는 수가 들어가는지
  var WORDS = {
    ge: { word: '이상', side: 'min', closed: true, pair: 'gt', flip: 'le', mean: ' 같거나 큰 수' },
    le: { word: '이하', side: 'max', closed: true, pair: 'lt', flip: 'ge', mean: ' 같거나 작은 수' },
    gt: { word: '초과', side: 'min', closed: false, pair: 'ge', flip: 'lt', mean: '보다 큰 수' },
    lt: { word: '미만', side: 'max', closed: false, pair: 'le', flip: 'gt', mean: '보다 작은 수' }
  };
  var WORD_KEYS = ['ge', 'le', 'gt', 'lt'];

  function meaning(key, n) {
    var w = WORDS[key];
    return n + ' ' + josa(w.word, 'eun') + ' ' + (w.closed ? josa(n, 'gwa') : String(n)) + w.mean + '예요.';
  }

  // 범위 { min?: { n, closed }, max?: { n, closed } }
  function rangeOf(key, n) {
    var r = {};
    r[WORDS[key].side] = { n: n, closed: WORDS[key].closed };
    return r;
  }
  function band(lo, loClosed, hi, hiClosed) { return { min: { n: lo, closed: loClosed }, max: { n: hi, closed: hiClosed } }; }
  function inRange(r, v) {
    if (r.min && (r.min.closed ? v < r.min.n : v <= r.min.n)) return false;
    if (r.max && (r.max.closed ? v > r.max.n : v >= r.max.n)) return false;
    return true;
  }
  function phrase(r) {
    var out = [];
    if (r.min) out.push(r.min.n + (r.min.closed ? ' 이상' : ' 초과'));
    if (r.max) out.push(r.max.n + (r.max.closed ? ' 이하' : ' 미만'));
    return out.join(' ');
  }

  function makeSet(rng) {
    var key = pick(WORD_KEYS, rng);
    var n = ri(13, 87, rng);
    function list(k) {
      var out = [];
      for (var v = n - 3; v <= n + 3; v += 1) if (inRange(rangeOf(k, n), v)) out.push(v);
      return out.join(', ');
    }
    return {
      kind: 'set-' + key,
      question: (n - 3) + '부터 ' + (n + 3) + '까지의 자연수 중에서 「' + n + ' ' + WORDS[key].word + '인 수」를 모두 고르면?',
      answerText: list(key),
      wrongs: [{ token: list(WORDS[key].pair), mistake: 'edge' }, { token: list(WORDS[key].flip), mistake: 'way' }],
      explain: meaning(key, n) + ' 그래서 ' + josa(n, 'eun') + ' ' + (WORDS[key].closed ? '들어가요.' : '들어가지 않아요.'),
      column: true,
      pic: { type: 'line', range: rangeOf(key, n), from: n - 5, to: n + 5 }
    };
  }

  function makeLine(rng) {
    var lo = ri(12, 80, rng);
    var hi = lo + ri(4, 8, rng);
    var a = rnd(rng) < 0.5;
    var b = rnd(rng) < 0.5;
    var right = band(lo, a, hi, b);
    var others = S.shuffle([band(lo, !a, hi, b), band(lo, a, hi, !b), band(lo, !a, hi, !b)], rng).slice(0, 2);
    return {
      kind: 'line',
      question: '수직선에 나타낸 수의 범위는?',
      answerText: phrase(right) + '인 수',
      wrongs: others.map(function (r) { return { token: phrase(r) + '인 수', mistake: 'edge' }; }),
      explain: '속이 찬 점은 그 수가 들어가고, 속이 빈 점은 들어가지 않아요. ' + lo + (a ? ' 이상' : ' 초과') + ', ' + hi + (b ? ' 이하예요.' : ' 미만이에요.'),
      column: true,
      pic: { type: 'line', first: true, range: right, from: lo - 2, to: hi + 2 }
    };
  }

  // 양쪽 끝이 있는 생활 장면 (교과서 14~15쪽의 체급·티셔츠·놀이기구·버스 요금)
  var LIVES = [
    { unit: 'cm', lo: [110, 140], width: [15, 30], loClosed: false, hiClosed: true, say: '키가 ', ask: '인 사람만 타는 놀이기구가 있어요. 탈 수 있는 키는?' },
    { unit: 'cm', lo: [120, 150], width: [10, 10], loClosed: true, hiClosed: false, say: '키가 ', ask: '인 사람에게 맞는 티셔츠예요. 이 티셔츠가 맞는 키는?' },
    { unit: 'kg', lo: [45, 75], width: [8, 12], loClosed: false, hiClosed: true, say: '몸무게가 ', ask: '인 선수가 나가는 체급이에요. 이 체급에 들어가는 몸무게는?' },
    { unit: '세', lo: [5, 8], width: [6, 8], loClosed: true, hiClosed: false, say: '나이가 ', ask: '이면 어린이 요금을 내요. 어린이 요금을 내는 나이는?' }
  ];

  // 답이 될 수 있는 수 lo~hi(둘 다 들어감). 정답 자리(작은·가운데·큰)를 먼저 고르게 정하고 오답은 바로 바깥 수부터
  function sidePick(lo, hi, rng) {
    var rank = ri(0, 2, rng);
    var wrongs = [];
    for (var i = 0; i < rank; i += 1) wrongs.push({ v: lo - 1 - i * ri(1, 2, rng), mistake: 'small' });
    for (var j = 0; j < 2 - rank; j += 1) wrongs.push({ v: hi + 1 + j * ri(1, 2, rng), mistake: 'big' });
    var inner = [lo, hi, ri(lo, hi, rng)];
    return { answer: pick(inner, rng), wrongs: wrongs };
  }

  function makeLife(rng) {
    var L = pick(LIVES, rng);
    var lo = ri(L.lo[0], L.lo[1], rng);
    var hi = lo + ri(L.width[0], L.width[1], rng);
    var r = band(lo, L.loClosed, hi, L.hiClosed);
    var got = sidePick(L.loClosed ? lo : lo + 1, L.hiClosed ? hi : hi - 1, rng);
    var u = L.unit === '세' ? '세' : ' ' + L.unit;
    return {
      kind: 'life',
      question: L.say + lo + u + (L.loClosed ? ' 이상 ' : ' 초과 ') + hi + u + (L.hiClosed ? ' 이하' : ' 미만') + L.ask,
      answerText: got.answer + u,
      wrongs: got.wrongs.map(function (w) { return { token: w.v + u, mistake: w.v === lo || w.v === hi ? 'edge' : w.mistake }; }),
      explain: josa(lo + u, 'eun') + (L.loClosed ? ' 들어가고 ' : ' 들어가지 않고 ') + josa(hi + u, 'eun') + (L.hiClosed ? ' 들어가요. ' : ' 들어가지 않아요. ') + josa(got.answer + u, 'eun') + ' 범위 안에 있어요.',
      pic: { type: 'line', range: r, from: lo - 3, to: hi + 3 }
    };
  }

  // ───────── 4관 반올림 (올림·버림과 같이 쓰는 도구 포함) ─────────

  var PLACES = { 10: '십의 자리', 100: '백의 자리', 1000: '천의 자리' };
  var ONES = { 1: '일의 자리', 10: '십의 자리', 100: '백의 자리', 1000: '천의 자리' };

  // 네 자리 수: 어느 자리에도 0이 없고, 끝이 단위에 딱 맞지 않는다
  function four(rng) { return ri(1, 8, rng) * 1000 + ri(1, 9, rng) * 100 + ri(1, 9, rng) * 10 + ri(1, 9, rng); }

  function clean(answer, cands) {
    var seen = {};
    seen[answer] = true;
    return cands.filter(function (c) {
      if (!(c.value > 0) || seen[c.value]) return false;
      seen[c.value] = true;
      return true;
    });
  }

  // 수 하나로 답하는 문제: 후보에서 정답 자리에 맞는 오답 둘 (공용 MathSlots)
  function numeric(p, answer, cands, step, fmt, rng) {
    p.answerValue = answer;
    p.cands = clean(answer, cands).map(function (c) { return { value: c.value, text: fmt(c.value), mistake: c.mistake }; });
    p.step = step;
    p.answerText = fmt(answer);
    p.wrongs = S.toChoices(S.pickNum(p, rng, fmt), null).map(function (c) { return { token: c.text, mistake: c.mistake }; });
    delete p.answerValue; delete p.cands; delete p.step;
    return p;
  }

  function hillPic(digit) { return { type: 'hill', digit: digit }; }
  function verdict(place, d) { return place + ' 숫자가 ' + d + (josa(d, 'eul') === d + '을' ? '이라 ' : '라 ') + (d >= 5 ? '올려요. ' : '버려요. '); }

  function makeLook(rng) {
    var unit = pick([10, 100, 1000], rng);
    var n = four(rng);
    var others = [1, 10, 100, 1000].filter(function (u) { return u !== unit && u !== unit / 10; });
    return {
      kind: 'look',
      question: josa(comma(n), 'eul') + ' 반올림하여 ' + PLACES[unit] + '까지 나타내려고 해요. 어느 자리 숫자를 보아야 할까요?',
      answerText: ONES[unit / 10],
      wrongs: [{ token: PLACES[unit], mistake: 'same' }, { token: ONES[pick(others, rng)], mistake: 'far' }],
      explain: PLACES[unit] + ' 바로 아래는 ' + ONES[unit / 10] + '예요. 그 숫자가 5보다 작으면 버리고, 5이거나 크면 올려요.'
    };
  }

  function makeInt(rng) {
    var unit = pick([10, 100, 1000], rng);
    var n = four(rng);
    var ans = round(n, unit);
    var d = below(n, unit);
    var cands = [
      { value: ans === up(n, unit) ? down(n, unit) : up(n, unit), mistake: 'way' },
      { value: d >= 5 ? n + unit : n - n % (unit / 10), mistake: 'tail' }
    ];
    if (unit > 10) cands.push({ value: round(n, unit / 10), mistake: 'place' });
    if (unit < 1000) cands.push({ value: round(n, unit * 10), mistake: 'place' });
    return numeric({
      kind: 'int',
      question: josa(comma(n), 'eul') + ' 반올림하여 ' + PLACES[unit] + '까지 나타내면?',
      explain: verdict(ONES[unit / 10], d) + comma(n) + ' → ' + comma(ans),
      pic: hillPic(d)
    }, ans, cands.filter(function (c) { return c.value !== n; }), unit, comma, rng);
  }

  // 소수는 1000배한 자연수로 셈한다
  var DEC = { 1000: { name: '일의 자리', look: '소수 첫째 자리', p: 0 }, 100: { name: '소수 첫째 자리', look: '소수 둘째 자리', p: 1 }, 10: { name: '소수 둘째 자리', look: '소수 셋째 자리', p: 2 } };
  function dec(v) {
    var s = String(v % 1000).padStart(3, '0').replace(/0+$/, '');
    return Math.floor(v / 1000) + (s ? '.' + s : '');
  }

  function makeDec(rng) {
    for (;;) {
      var unit = pick([1000, 100, 10], rng);
      var n = four(rng);
      if (unit > 10 && rnd(rng) < 0.5) n -= n % 10; // 절반은 소수 두 자리 수
      var ans = round(n, unit);
      if (unit < 1000 && ans % (unit * 10) === 0) continue; // 4.0처럼 끝이 0인 답은 내지 않는다
      var d = below(n, unit);
      var cands = [
        { value: ans === up(n, unit) ? down(n, unit) : up(n, unit), mistake: 'way' },
        { value: d >= 5 ? n + unit : n - n % (unit / 10), mistake: 'tail' }
      ];
      if (unit < 1000) cands.push({ value: round(n, unit * 10), mistake: 'place' });
      if (unit > 10) cands.push({ value: round(n, unit / 10), mistake: 'place' });
      return numeric({
        kind: 'dec',
        question: josa(dec(n), 'eul') + ' 반올림하여 ' + DEC[unit].name + '까지 나타내면?',
        explain: verdict(DEC[unit].look, d) + dec(n) + ' → ' + dec(ans),
        pic: hillPic(d)
      }, ans, cands.filter(function (c) { return c.value !== n; }), unit, dec, rng);
    }
  }

  // 거꾸로: 반올림하면 T가 되는 수
  function makeBack(rng) {
    var unit = pick([10, 100], rng);
    var T = ri(3, 28, rng) * unit;
    var got = sidePick(T - unit / 2, T + unit / 2 - 1, rng);
    return {
      kind: 'back',
      question: '반올림하여 ' + PLACES[unit] + '까지 나타내면 ' + comma(T) + '이 되는 자연수는?',
      answerText: comma(got.answer),
      wrongs: got.wrongs.map(function (w) { return { token: comma(w.v), mistake: 'near' }; }),
      explain: comma(T - unit / 2) + '부터 ' + comma(T + unit / 2 - 1) + '까지의 자연수는 모두 ' + josa(comma(T), 'i') + ' 돼요.'
    };
  }

  // ───────── 5관 올림·버림·반올림 생활 ─────────

  // 올림·버림이 반올림과 다른 답이 되는 수를 넉넉히 낸다 (way: up이면 아래 숫자가 작은 쪽, down이면 큰 쪽)
  function trap(digits, unit, way, rng) {
    for (var t = 0; t < 200; t += 1) {
      var n = digits === 3 ? ri(1, 9, rng) * 100 + ri(1, 9, rng) * 10 + ri(1, 9, rng) : four(rng);
      if (n < unit) continue;
      if (rnd(rng) < 0.3 || (way === 'up' ? below(n, unit) < 5 : below(n, unit) >= 5)) return n;
    }
    return digits === 3 ? 352 : 7352;
  }

  function countStory(way, rng) {
    var unit = pick([10, 100], rng);
    var n = trap(3, unit, way, rng);
    var full = down(n, unit) / unit;
    var rest = n % unit;
    var isUp = way === 'up';
    var ans = isUp ? full + 1 : full;
    return numeric({
      kind: way,
      question: isUp
        ? '배지 ' + n + '개를 한 상자에 ' + unit + '개까지 담아요. 모두 담으려면 적어도 몇 상자가 있어야 할까요?'
        : '공 ' + n + '개를 한 상자에 ' + unit + '개씩 담아 팔아요. 많아야 몇 상자를 팔 수 있을까요?',
      explain: unit + '개씩 ' + full + '상자가 차고 ' + rest + '개가 남아요. ' + (isUp ? '남은 것도 담아야 하니 1상자가 더 있어야 해요. ' : '다 차지 않은 상자는 팔 수 없어요. ') + '답은 ' + ans + '상자예요.'
    }, ans, [{ value: isUp ? full : full + 1, mistake: 'way' }, { value: isUp ? ans + 1 : ans - 1, mistake: 'near' }], 1, function (v) { return v + '상자'; }, rng);
  }

  function moneyStory(way, rng) {
    var isUp = way === 'up';
    var n = trap(4, 1000, way, rng);
    n -= n % 10;
    if (!isUp) n += ri(1, 3, rng) * 10000;
    var ans = isUp ? up(n, 1000) : down(n, 1000);
    return numeric({
      kind: way,
      question: isUp
        ? comma(n) + '원짜리 책을 1,000원짜리 지폐로만 사려고 해요. 적어도 얼마를 내야 할까요?'
        : '저금통에 모은 동전 ' + comma(n) + '원을 1,000원짜리 지폐로 바꿔요. 많아야 얼마까지 바꿀 수 있을까요?',
      explain: (isUp ? comma(down(n, 1000)) + '원만 내면 ' + n % 1000 + '원이 모자라요. ' : '1,000원이 안 되는 ' + n % 1000 + '원은 지폐로 바꿀 수 없어요. ') + '답은 ' + comma(ans) + '원이에요.'
    }, ans, [
      { value: isUp ? down(n, 1000) : up(n, 1000), mistake: 'way' },
      { value: isUp ? ans + 1000 : ans - 1000, mistake: 'near' },
      { value: isUp ? up(n, 100) : down(n, 100), mistake: 'place' }
    ], 1000, function (v) { return comma(v) + '원'; }, rng);
  }

  function plain(way, rng) {
    var unit = pick([10, 100, 1000], rng);
    var n = trap(4, unit, way, rng);
    var isUp = way === 'up';
    var ans = isUp ? up(n, unit) : down(n, unit);
    var cands = [{ value: isUp ? down(n, unit) : up(n, unit), mistake: 'way' }, { value: isUp ? ans + unit : ans - unit, mistake: 'near' }];
    if (unit > 10) cands.push({ value: isUp ? up(n, unit / 10) : down(n, unit / 10), mistake: 'place' });
    if (unit < 1000) cands.push({ value: isUp ? up(n, unit * 10) : down(n, unit * 10), mistake: 'place' });
    return numeric({
      kind: way,
      question: josa(comma(n), 'eul') + ' ' + (isUp ? '올림' : '버림') + '하여 ' + PLACES[unit] + '까지 나타내면?',
      explain: PLACES[unit] + ' 아래 수 ' + josa(n % unit, 'eul') + ' ' + (isUp ? '올려서 나타내요. ' : '버려서 나타내요. ') + comma(n) + ' → ' + comma(ans)
    }, ans, cands, unit, comma, rng);
  }

  function makeWay(way, rng) {
    return pick([countStory, moneyStory, plain], rng)(way, rng);
  }

  function makeCrowd(rng) {
    var unit = pick([100, 1000], rng);
    var n = ri(1, 4, rng) * 10000 + four(rng);
    var ans = round(n, unit);
    var d = below(n, unit);
    return numeric({
      kind: 'crowd',
      question: '경기장에 ' + comma(n) + '명이 왔어요. 반올림하여 ' + PLACES[unit] + '까지 나타내면 약 몇 명일까요?',
      explain: verdict(ONES[unit / 10], d) + '약 ' + comma(ans) + '명이에요.'
    }, ans, [
      { value: ans === up(n, unit) ? down(n, unit) : up(n, unit), mistake: 'way' },
      { value: round(n, unit / 10), mistake: 'place' },
      { value: round(n, unit * 10), mistake: 'place' }
    ], unit, function (v) { return comma(v) + '명'; }, rng);
  }

  // ───────── 2관 올림 · 3관 버림: 자연수만, 한 가지 방법만 ─────────

  // 0이 섞인 수 (6,083처럼). 앞자리는 0이 아니고, 단위 아래에 남는 수가 있다. 어림한 답이 반올림과 다른 수를 넉넉히 낸다
  function mixed(digits, unit, way, rng) {
    for (var t = 0; t < 200; t += 1) {
      var n = ri(1, 9, rng);
      for (var i = 1; i < digits; i += 1) n = n * 10 + (rnd(rng) < 0.3 ? 0 : ri(1, 9, rng));
      if (n % unit === 0 || down(n, unit) === 0) continue;
      if (rnd(rng) < 0.3 || (way === 'up' ? below(n, unit) < 5 : below(n, unit) >= 5)) return n;
    }
    return digits === 3 ? 304 : digits === 4 ? 6083 : 24608;
  }

  function carryNum(way, digits, unit, rng) {
    var isUp = way === 'up';
    var n = mixed(digits, unit, way, rng);
    var exact = digits > 3 && rnd(rng) < 0.12; // 가끔은 남는 수가 없어 그대로인 수
    if (exact) n = down(n, unit);
    var f = isUp ? up : down;
    var ans = f(n, unit);
    var cands = exact
      ? [{ value: n + unit, mistake: 'exact' }, { value: n - unit, mistake: 'exact' }]
      : [{ value: isUp ? down(n, unit) : up(n, unit), mistake: 'way' }, { value: isUp ? ans + unit : ans - unit, mistake: 'near' }];
    if (!exact && isUp) cands.push({ value: n + unit, mistake: 'tail' });
    if (!exact && unit > 10) cands.push({ value: f(n, unit / 10), mistake: 'place' });
    if (unit < 1000) cands.push({ value: f(n, unit * 10), mistake: 'place' });
    return numeric({
      kind: way + '-num',
      question: josa(comma(n), 'eul') + ' ' + (isUp ? '올림' : '버림') + '하여 ' + PLACES[unit] + '까지 나타내면?',
      explain: exact
        ? PLACES[unit] + ' 아래에 남는 수가 없어요. 그래서 ' + comma(n) + ' 그대로예요.'
        : PLACES[unit] + ' 아래 수 ' + josa(comma(n % unit), 'eul') + ' ' + (isUp ? '올려요. ' : '버려요. ') + comma(n) + ' → ' + comma(ans),
      pic: { type: 'split', n: n, unit: unit }
    }, ans, exact ? cands : cands.filter(function (c) { return c.value !== n; }), unit, comma, rng);
  }

  // 묶음으로만 사거나 파는 장면: 답이 묶음 수가 아니라 낱개 수
  function packStory(way, rng) {
    var isUp = way === 'up';
    var unit = pick([10, 100], rng);
    var n = mixed(3, unit, way, rng);
    var ans = isUp ? up(n, unit) : down(n, unit);
    var u = isUp ? '장' : '개';
    return numeric({
      kind: way,
      question: isUp
        ? '색종이를 ' + unit + '장씩 묶어서만 팔아요. ' + n + '명에게 한 장씩 주려면 적어도 몇 장을 사야 할까요?'
        : '쿠키 ' + n + '개를 한 봉지에 ' + unit + '개씩 담아 팔아요. 많아야 몇 개를 팔 수 있을까요?',
      explain: isUp
        ? down(n, unit) + '장만 사면 ' + n % unit + '장이 모자라요. 한 묶음을 더 사서 ' + ans + '장이에요.'
        : '봉지를 다 채우지 못한 ' + n % unit + '개는 팔 수 없어요. 답은 ' + ans + '개예요.'
    }, ans, [{ value: isUp ? down(n, unit) : up(n, unit), mistake: 'way' }, { value: isUp ? ans + unit : ans - unit, mistake: 'near' }], unit, function (v) { return v + u; }, rng);
  }

  function carryLife(way, rng) {
    var p = pick([countStory, moneyStory, packStory], rng)(way, rng);
    p.kind = way + '-life';
    return p;
  }

  // 거꾸로: 올림(버림)하면 T가 되는 수. 정답 자리(작은·가운데·큰)를 먼저 고른다
  function carryBack(way, rng) {
    var isUp = way === 'up';
    var word = isUp ? '올림' : '버림';
    var unit = pick([10, 100, 1000], rng);
    var T = (unit === 1000 ? ri(12, 88, rng) : ri(13, 89, rng)) * unit;
    var lo = isUp ? T - unit + 1 : T;
    var hi = isUp ? T : T + unit - 1;
    var f = isUp ? up : down;
    var rank = ri(0, 2, rng);
    var gap = unit / 10 * 3;
    var out = [];
    for (var i = 0; i < 2; i += 1) out.push(i < rank ? lo - ri(i * gap + 1, i * gap + gap, rng) : hi + ri(i * gap + 1, i * gap + gap, rng));
    var ans = ri(lo + 1, hi - 1, rng);
    return {
      kind: way + '-back',
      question: word + '하여 ' + PLACES[unit] + '까지 나타내면 ' + comma(T) + '이 되는 수는?',
      answerText: comma(ans),
      wrongs: out.map(function (v) { return { token: comma(v), mistake: 'try' }; }),
      explain: josa(comma(ans), 'eul') + ' ' + word + '하면 ' + comma(T) + '이에요. ' + josa(comma(out[0]), 'eun') + ' ' + comma(f(out[0], unit)) + '이 돼요.'
    };
  }

  // 쉬운 것부터: 세 자리 수 → 네·다섯 자리 수 → 생활 또는 거꾸로
  function carryRound(way, rng) {
    return [
      carryNum(way, 3, pick([10, 100], rng), rng),
      carryNum(way, pick([4, 4, 5], rng), pick([10, 100, 1000], rng), rng),
      rnd(rng) < 0.5 ? carryLife(way, rng) : carryBack(way, rng)
    ];
  }

  // ───────── 한 판·힌트 ─────────

  function makeRound(num, rng) {
    if (num === 1) return [makeSet(rng), makeLine(rng), makeLife(rng)];
    if (num === 2) return carryRound('up', rng);
    if (num === 3) return carryRound('down', rng);
    if (num === 4) return rnd(rng) < 0.5 ? [makeLook(rng), makeInt(rng), makeDec(rng)] : [makeInt(rng), makeDec(rng), makeBack(rng)];
    return S.shuffle([makeWay('up', rng), makeWay('down', rng), makeCrowd(rng)], rng);
  }

  var ROUND_HINTS = {
    way: '바로 아래 자리 숫자를 다시 살펴봐요.',
    tail: '구하려는 자리 아래는 모두 0이 돼요.',
    place: '어느 자리까지인지 다시 읽어 봐요.',
    'count-slip': '바로 아래 자리 숫자를 다시 살펴봐요.'
  };
  var DEC_HINTS = { way: ROUND_HINTS.way, tail: '구하려는 자리 아래는 쓰지 않아요.', place: ROUND_HINTS.place, 'count-slip': ROUND_HINTS.way };
  var EDGE = '기준이 되는 수도 들어가는지 생각해 봐요.';
  var BETWEEN = '수직선에서 어느 두 수 사이인지 생각해 봐요.';
  function carryHints(way) {
    return {
      way: way === 'up' ? '남는 수가 조금이라도 있으면 올려요.' : '남는 수가 많아도 버려요.',
      tail: ROUND_HINTS.tail, place: ROUND_HINTS.place, near: '그 자리 숫자가 얼마나 달라지는지 다시 봐요.', 'count-slip': '그 자리 숫자가 얼마나 달라지는지 다시 봐요.',
      exact: '아래에 남는 수가 있는지 먼저 봐요.'
    };
  }
  var HINTS = {
    'up-num': carryHints('up'),
    'down-num': carryHints('down'),
    'up-back': { try: '고른 수를 직접 올림해 봐요.' },
    'down-back': { try: '고른 수를 직접 버림해 봐요.' },
    line: { edge: '점의 속이 찼는지 비었는지 봐요.' },
    life: { edge: EDGE, small: '왼쪽 끝 수와 견주어 봐요.', big: '오른쪽 끝 수와 견주어 봐요.' },
    look: { same: '그 자리의 바로 아래를 봐야 해요.', far: '구하려는 자리에서 한 칸만 내려가요.' },
    int: ROUND_HINTS,
    dec: DEC_HINTS,
    back: { near: '고른 수를 직접 반올림해 봐요.' },
    up: { way: '아래에 남는 수를 그냥 두어도 될까요?', place: ROUND_HINTS.place, near: BETWEEN, 'count-slip': BETWEEN },
    down: { way: '다 채우지 못한 것까지 세지 않았나요?', place: ROUND_HINTS.place, near: BETWEEN, 'count-slip': BETWEEN },
    crowd: ROUND_HINTS
  };
  HINTS['up-life'] = HINTS.up;
  HINTS['down-life'] = HINTS.down;
  function hintsOf(p) {
    return HINTS[p.kind] || { edge: EDGE, way: '큰 쪽인지 작은 쪽인지 다시 봐요.' };
  }

  global.RangeCore = {
    PREFIX: PREFIX, WORDS: WORDS, PLACES: PLACES, mixed: mixed, makeRound: makeRound, hintsOf: hintsOf,
    up: up, down: down, round: round, below: below, comma: comma, dec: dec, josa: josa,
    rangeOf: rangeOf, band: band, inRange: inRange, phrase: phrase, meaning: meaning
  };
})(typeof window !== 'undefined' ? window : globalThis);
