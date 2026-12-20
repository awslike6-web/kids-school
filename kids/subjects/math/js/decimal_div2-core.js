// 초등 6학년 2학기 '2. 소수의 나눗셈' 순수 계산 (DecDiv2Core, docs/math_6-2_decdiv_spec.md)
(function (global) {
  'use strict';

  var DD = global.DecDivCore || (typeof require === 'function' ? require('./decimal_div-core.js') : null);
  if (!DD) throw new Error('DecDivCore가 먼저 로드되어야 합니다');

  var fmt = DD.fmt;
  var norm = DD.norm;
  var div = DD.div;
  var places = DD.places;
  var digitsOf = DD.digitsOf;
  var longDiv = DD.longDiv;
  var josa = DD.josa;
  var dec = DD.dec;
  var pow10 = DD.pow10;
  var cmpDec = DD.cmpDec;
  var shiftDec = DD.shiftDec;
  var isValidCand = DD.isValidCand;
  var pickPosChoices = DD.pickPosChoices;
  var arrangeChoices = DD.arrangeChoices;

  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['scale-tenth', 'scale-hundredth', 'scale-same'],
    2: ['same-tenth', 'same-hundredth', 'same-tenth'],
    3: ['diff-shift', 'diff-more', 'diff-less'],
    4: ['nat-tenth', 'nat-hundredth', 'nat-story'],
    5: ['round-1', 'round-2', 'round-0'],
    6: ['rest-count', 'rest-amount', 'rest-amount'],
    7: [
      'same-tenth', 'same-hundredth', 'diff-more', 'diff-less',
      'nat-tenth', 'nat-hundredth', 'round-1', 'round-2',
      'rest-count', 'rest-amount'
    ]
  };
  var PRACTICE_KINDS = LAB_KINDS[7].slice();

  var STORIES = {
    nat: [
      {
        thing: '물', unit: 'L', count: '병',
        fact: '물 {a} L를 {b} L씩 병에 담아요.',
        question: '몇 병이 될까요?',
        tail: '{q}병'
      },
      {
        thing: '밀가루', unit: 'kg', count: '봉지',
        fact: '밀가루 {a} kg을 {b} kg씩 봉지에 담아요.',
        question: '몇 봉지가 될까요?',
        tail: '{q}봉지'
      },
      {
        thing: '끈', unit: 'm', count: '도막',
        fact: '끈 {a} m를 {b} m씩 잘라요.',
        question: '몇 도막이 될까요?',
        tail: '{q}도막'
      },
      {
        thing: '주스', unit: 'L', count: '컵',
        fact: '주스 {a} L를 {b} L씩 컵에 나눠 담아요.',
        question: '몇 컵이 될까요?',
        tail: '{q}컵'
      }
    ],
    rest: [
      {
        thing: '설탕', unit: 'kg', count: '봉지',
        fact: '설탕 {a} kg을 {b} kg씩 봉지에 담아요.',
        qCount: '몇 봉지까지 담을 수 있을까요?',
        qAmount: '담고 남는 설탕은 몇 kg일까요?'
      },
      {
        thing: '주스', unit: 'L', count: '병',
        fact: '주스 {a} L를 {b} L씩 병에 담아요.',
        qCount: '몇 병까지 담을 수 있을까요?',
        qAmount: '담고 남는 주스는 몇 L일까요?'
      },
      {
        thing: '쌀', unit: 'kg', count: '상자',
        fact: '쌀 {a} kg을 {b} kg씩 상자에 담아요.',
        qCount: '몇 상자까지 담을 수 있을까요?',
        qAmount: '담고 남는 쌀은 몇 kg일까요?'
      },
      {
        thing: '물', unit: 'L', count: '통',
        fact: '물 {a} L를 {b} L씩 통에 담아요.',
        qCount: '몇 통까지 담을 수 있을까요?',
        qAmount: '담고 남는 물은 몇 L일까요?'
      },
      {
        thing: '모래', unit: 'kg', count: '자루',
        fact: '모래 {a} kg을 {b} kg씩 자루에 담아요.',
        qCount: '몇 자루까지 담을 수 있을까요?',
        qAmount: '담고 남는 모래는 몇 kg일까요?'
      }
    ]
  };

  var HINTS = {
    'shift-b-only': '나누어지는 수의 소수점도 옮겨요',
    'shift-a-more': '나누는 수만큼만 옮겨요',
    'shift-a-less': '모자라면 0을 붙여 옮겨요',
    'no-append': '자연수 끝에 0을 붙여 옮겨요',
    'rem-drop': '남은 수는 다음 자리로 넘겨요',
    'quot-up': '곱이 나누어지는 수를 넘지 않게 해요',
    'point-shift': '옮긴 소수점 위에 찍어요',
    'count-slip': '한 자리씩 다시 나눠 봐요',
    'point-big': '두 수를 똑같이 키우면 몫은 그대로예요',
    'point-small': '두 수를 똑같이 키우면 몫은 그대로예요',
    'uneven': '두 수를 똑같이 10배 해요',
    'trunc': '아래 숫자가 5 이상이면 올려요',
    'ceil': '아래 숫자가 4 이하면 버려요',
    'look-wrong': '한 자리 아래 숫자를 봐요',
    'place-up': '물은 자리까지 나타내요',
    'place-down': '물은 자리 아래는 반올림해요',
    'count-up': '다 채운 봉지만 세어요',
    'count-down': '한 번 더 담을 수 있는지 봐요',
    'rem-shift-big': '소수점을 그대로 내려 찍어요',
    'rem-shift-small': '소수점을 그대로 내려 찍어요',
    'sub-once': '담을 수 있는 만큼 다 빼요',
    'rem-plus-b': '한 번 더 담을 수 있어요',
    'rem-int': '남는 양을 모두 써요',
    'rem-dec': '남는 양을 모두 써요'
  };

  var fallbackState = 975312468;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = pickRng(rng)();
    if (r < 0) r = 0;
    if (r >= 1) r = 0.999999999999;
    return lo + Math.floor(r * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = randInt(0, i, rng);
      tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  function toDec(x) {
    return typeof x === 'number' ? norm(dec(x, 0)) : norm(x);
  }
  function toNat(x) {
    return typeof x === 'number' ? x : norm(x).n;
  }

  // 나누는 수가 자연수가 되도록 두 수의 소수점을 똑같이 오른쪽으로 옮긴다
  function shift(a, b) {
    var na = toDec(a), nb = toDec(b), k = places(nb);
    var A = shiftDec(na, k);
    var B = shiftDec(nb, k).n;
    var appended = Math.max(0, k - places(na));
    return { k: k, A: A, B: B, appended: appended };
  }

  function divDec(a, b) {
    var s = shift(a, b);
    return div(s.A, s.B);
  }

  // 나누어떨어지지 않는 나눗셈의 몫을 place 자리까지 반올림 (정수 셈)
  function roundQ(a, b, place) {
    var na = toDec(a), bv = toNat(b), pl = place || 0;
    var exp = pl + 2 - na.p;
    var num = exp >= 0 ? na.n * pow10(exp) : na.n;
    var den = exp >= 0 ? bv : bv * pow10(-exp);
    var T = Math.floor(num / den);
    var t1 = Math.floor(T / 10);
    var d2 = T % 10;
    var d1 = t1 % 10;
    var t0 = Math.floor(t1 / 10);
    var up = d1 >= 5;
    var ansN = t0 + (up ? 1 : 0);
    var downN = t1 + (d2 >= 5 ? 1 : 0);
    var p1 = pl + 1, s = String(t1);
    while (s.length <= p1) s = '0' + s;
    var text = s.slice(0, s.length - p1) + '.' + s.slice(s.length - p1) + '…';
    return {
      answer: norm(dec(ansN, pl)),
      text: text,
      up: up,
      down: norm(dec(downN, p1))
    };
  }

  // (소수) ÷ (자연수)에서 몫을 자연수까지만 구하고 남는 양을 소수로 반환
  function restDiv(a, b) {
    var na = toDec(a), bv = toNat(b), sc = pow10(na.p);
    var q = Math.floor(na.n / (bv * sc));
    var rn = na.n - bv * sc * q;
    return { q: q, r: norm(dec(rn, na.p)) };
  }

  function validShiftPair(a, b) {
    var s = shift(a, b), q, ld;
    if (s.B < 2 || s.B > 99) return null;
    if (cmpDec(a, b) === 0) return null;
    q = div(s.A, s.B);
    if (!q || cmpDec(q, dec(1, 0)) === 0) return null;
    ld = longDiv(s.A, s.B);
    if (!ld || ld.digits.length > 4 || ld.steps.length > 4) return null;
    return { a: a, b: b, q: q, sh: s };
  }

  // 종류별 조건에 맞는 (a, b) 후보 목록을 한 번만 만들어 캐시한다
  var POOLS = {};

  function buildScalePool(p) {
    var list = [], B, M, A, a, b, hit;
    for (B = 2; B <= 9; B++) {
      for (M = 12; M <= 99; M++) {
        A = M * B;
        if (A < 101 || A > 999 || A % 10 === 0) continue;
        a = dec(A, p); b = dec(B, p);
        hit = validShiftPair(a, b);
        if (hit && hit.q.p === 0) list.push(hit);
      }
    }
    return list;
  }

  function buildSameTenthPools() {
    var small = [], big = [], B, M, A, hit;
    for (B = 2; B <= 25; B++) {
      if (B % 10 === 0) continue;
      for (M = 3; M <= 30; M++) {
        A = M * B;
        if (A < 11 || A > 999 || A % 10 === 0) continue;
        hit = validShiftPair(dec(A, 1), dec(B, 1));
        if (!hit || hit.q.p !== 0) continue;
        if (B > 10) big.push(hit);
        else small.push(hit);
      }
    }
    return { small: small, big: big };
  }

  function buildSameHundredthPool() {
    var list = [], B, M, A, hit;
    for (B = 2; B <= 99; B++) {
      if (B % 10 === 0) continue;
      for (M = 3; M <= 19; M++) {
        A = M * B;
        if (A < 11 || A > 999 || A % 10 === 0) continue;
        hit = validShiftPair(dec(A, 2), dec(B, 2));
        if (hit && hit.q.p === 0) list.push(hit);
      }
    }
    return list;
  }

  function buildDiffMorePool() {
    var list = [], B, qn, an, hit;
    for (B = 11; B <= 19; B++) {
      for (qn = 2; qn <= 99; qn++) {
        if (qn % 10 === 0) continue;
        an = B * qn;
        if (an % 10 === 0) continue;
        hit = validShiftPair(dec(an, 2), dec(B, 1));
        if (hit && hit.q.p === 1 && hit.q.n >= 2 && hit.q.n <= 99) list.push(hit);
      }
    }
    return list;
  }

  function buildDiffLessPool() {
    var list = [], an, B, hit;
    for (an = 11; an <= 99; an++) {
      if (an % 10 === 0) continue;
      for (B = 12; B <= 99; B++) {
        if (B % 10 === 0) continue;
        hit = validShiftPair(dec(an, 1), dec(B, 2));
        if (!hit) continue;
        if (hit.q.p === 0 && hit.q.n >= 3 && hit.q.n <= 60) list.push(hit);
        else if (hit.q.p === 1 && hit.q.n >= 3 && hit.q.n <= 600) list.push(hit);
      }
    }
    return list;
  }

  function buildNatTenthPool() {
    var list = [], an, B, hit;
    for (an = 2; an <= 30; an++) {
      for (B = 11; B <= 25; B++) {
        if (B % 10 === 0) continue;
        hit = validShiftPair(dec(an, 0), dec(B, 1));
        if (hit && hit.q.p === 0 && hit.q.n >= 3 && hit.q.n <= 60) list.push(hit);
      }
    }
    return list;
  }

  function buildNatHundredthPool() {
    var list = [], an, B, hit;
    for (an = 1; an <= 20; an++) {
      for (B = 4; B <= 96; B++) {
        if (B % 10 === 0) continue;
        hit = validShiftPair(dec(an, 0), dec(B, 2));
        if (hit && hit.q.p === 0 && hit.q.n >= 3 && hit.q.n <= 99) list.push(hit);
      }
    }
    return list;
  }

  function buildNatStoryPool() {
    var list = [], bs = [
      dec(2, 1), dec(3, 1), dec(4, 1), dec(5, 1), dec(6, 1), dec(7, 1), dec(8, 1),
      dec(25, 2), dec(75, 2)
    ], an, bi, hit;
    for (an = 2; an <= 12; an++) {
      for (bi = 0; bi < bs.length; bi++) {
        hit = validShiftPair(dec(an, 0), bs[bi]);
        if (hit && hit.q.p === 0 && hit.q.n >= 3 && hit.q.n <= 40) list.push(hit);
      }
    }
    return list;
  }

  function buildRoundPool(place) {
    var natUp = [], natDown = [], decUp = [], decDown = [];
    var bs = [3, 6, 7, 9, 11], bi, b, an, a, exp, num, den, rq, ansN, entry;
    function tryAdd(aDec, bv, isNat) {
      if (cmpDec(aDec, dec(bv, 0)) === 0) return;
      if (place === 0 && cmpDec(aDec, dec(bv, 0)) <= 0) return;
      exp = place + 2 - aDec.p;
      num = exp >= 0 ? aDec.n * pow10(exp) : aDec.n;
      den = exp >= 0 ? bv : bv * pow10(-exp);
      if (num % den === 0) return;
      rq = roundQ(aDec, bv, place);
      if (rq.answer.p !== place) return;
      ansN = rq.answer.n;
      if (ansN < 3 || ansN % 10 === 0) return;
      entry = { a: aDec, b: dec(bv, 0), rq: rq };
      if (isNat) (rq.up ? natUp : natDown).push(entry);
      else (rq.up ? decUp : decDown).push(entry);
    }
    for (bi = 0; bi < bs.length; bi++) {
      b = bs[bi];
      for (an = 1; an <= 29; an++) tryAdd(dec(an, 0), b, true);
      for (an = 11; an <= 199; an++) {
        if (an % 10 === 0) continue;
        a = dec(an, 1);
        tryAdd(a, b, false);
      }
    }
    return { natUp: natUp, natDown: natDown, decUp: decUp, decDown: decDown };
  }

  function buildRestPool() {
    var bigR = [], smallR = [], an, b, a, rd, entry;
    for (an = 51; an <= 499; an++) {
      if (an % 10 === 0) continue;
      a = dec(an, 1);
      for (b = 2; b <= 9; b++) {
        rd = restDiv(a, b);
        if (rd.q < 3 || rd.q > 9) continue;
        if (rd.r.p !== 1 || rd.r.n < 3) continue;
        entry = { a: a, b: dec(b, 0), rd: rd };
        if (rd.r.n >= 10) bigR.push(entry);
        else smallR.push(entry);
      }
    }
    return { bigR: bigR, smallR: smallR };
  }

  function getPool(name) {
    if (POOLS[name]) return POOLS[name];
    if (name === 'scale-tenth') POOLS[name] = buildScalePool(1);
    else if (name === 'scale-hundredth') POOLS[name] = buildScalePool(2);
    else if (name === 'same-tenth') POOLS[name] = buildSameTenthPools();
    else if (name === 'same-hundredth') POOLS[name] = buildSameHundredthPool();
    else if (name === 'diff-more') POOLS[name] = buildDiffMorePool();
    else if (name === 'diff-less') POOLS[name] = buildDiffLessPool();
    else if (name === 'nat-tenth') POOLS[name] = buildNatTenthPool();
    else if (name === 'nat-hundredth') POOLS[name] = buildNatHundredthPool();
    else if (name === 'nat-story') POOLS[name] = buildNatStoryPool();
    else if (name === 'round-0') POOLS[name] = buildRoundPool(0);
    else if (name === 'round-1') POOLS[name] = buildRoundPool(1);
    else if (name === 'round-2') POOLS[name] = buildRoundPool(2);
    else if (name === 'rest') POOLS[name] = buildRestPool();
    else throw new Error('알 수 없는 문제 종류: ' + name);
    return POOLS[name];
  }

  function pickCommon(kind, r, opts) {
    var o = opts || {}, pool, wantUp, useNat, sub;
    if (kind === 'scale-same') {
      return pickOne(getPool(randInt(0, 1, r) === 0 ? 'scale-tenth' : 'scale-hundredth'), r);
    }
    if (kind === 'diff-shift') {
      return pickOne(getPool(randInt(0, 1, r) === 0 ? 'diff-more' : 'diff-less'), r);
    }
    if (kind === 'same-tenth') {
      pool = getPool('same-tenth');
      if (o.bBig === true) return pickOne(pool.big, r);
      if (o.bBig === false) return pickOne(pool.small, r);
      return pickOne(randInt(0, 1, r) === 0 ? pool.small : pool.big, r);
    }
    if (kind === 'round-0' || kind === 'round-1' || kind === 'round-2') {
      pool = getPool(kind);
      wantUp = randInt(0, 1, r) === 0;
      useNat = randInt(0, 1, r) === 0;
      sub = wantUp ? (useNat ? pool.natUp : pool.decUp) : (useNat ? pool.natDown : pool.decDown);
      if (!sub.length) sub = wantUp ? pool.decUp.concat(pool.natUp) : pool.decDown.concat(pool.natDown);
      return pickOne(sub, r);
    }
    if (kind === 'rest-count' || kind === 'rest-amount') {
      pool = getPool('rest');
      return pickOne(randInt(0, 2, r) < 2 ? pool.bigR : pool.smallR, r);
    }
    return pickOne(getPool(kind), r);
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, d = pickCommon(kind, r, o);
    var a = d.a, b = d.b, expr = fmt(a) + ' ÷ ' + fmt(b);
    var helper = null, fact = null, board = null, question, answer, answerText, explain;
    var pattern = null, sh = d.sh || null, rd = d.rd || null, rq = d.rq || null;
    var out, times, stepWord, st, place, placeName, nextName, nextDigit, act;

    if (kind === 'scale-tenth' || kind === 'scale-hundredth') {
      times = sh.k === 1 ? '10배' : '100배';
      helper = fmt(sh.A) + ' ÷ ' + sh.B + ' = ' + fmt(d.q);
      question = '몫은?';
      answer = d.q; answerText = fmt(d.q); pattern = 'point';
      explain = '두 수를 똑같이 ' + times + ' 하면 ' + fmt(sh.A) + ' ÷ ' + sh.B + ' = ' +
        josa(answerText, '이라') + ' 몫은 ' + josa(answerText, '이에요') + '.';
    } else if (kind === 'scale-same') {
      times = sh.k === 1 ? '10배' : '100배';
      question = '몫이 같은 나눗셈은?';
      answer = null; answerText = fmt(sh.A) + ' ÷ ' + sh.B; pattern = 'same';
      explain = '두 수를 똑같이 ' + times + ' 하면 ' + josa(answerText, '이에요') + '.';
    } else if (kind === 'same-tenth' || kind === 'same-hundredth') {
      board = 'shift';
      stepWord = sh.k === 1 ? '한 칸' : '두 칸';
      question = '계산하면?';
      answer = d.q; answerText = fmt(d.q);
      explain = '두 수의 소수점을 ' + stepWord + '씩 옮기면 ' + fmt(sh.A) + ' ÷ ' + sh.B + ' = ' +
        josa(answerText, '이에요') + '.';
    } else if (kind === 'diff-shift') {
      stepWord = sh.k === 1 ? '한 칸' : '두 칸';
      question = expr + ' = □ ÷ ' + sh.B + '에서 □는?';
      answer = sh.A; answerText = fmt(sh.A); pattern = 'point';
      explain = '두 수의 소수점을 ' + stepWord + '씩 옮기면 ' + fmt(sh.A) + ' ÷ ' +
        josa(String(sh.B), '이라') + ' □는 ' + josa(answerText, '이에요') + '.';
    } else if (kind === 'diff-more' || kind === 'diff-less' || kind === 'nat-tenth' || kind === 'nat-hundredth') {
      board = 'shift';
      stepWord = sh.k === 1 ? '한 칸' : '두 칸';
      question = josa(expr, '을') + ' 계산하면?';
      answer = d.q; answerText = fmt(d.q);
      explain = '두 수의 소수점을 ' + stepWord + '씩 옮기면 ' + fmt(sh.A) + ' ÷ ' + sh.B + ' = ' +
        josa(answerText, '이에요') + '.';
    } else if (kind === 'nat-story') {
      st = o.storyIdx !== undefined ? STORIES.nat[o.storyIdx % STORIES.nat.length] : pickOne(STORIES.nat, r);
      fact = st.fact.replace('{a}', fmt(a)).replace('{b}', fmt(b));
      question = st.question;
      answer = d.q; answerText = fmt(d.q);
      explain = expr + ' = ' + fmt(sh.A) + ' ÷ ' + sh.B + ' = ' + josa(answerText, '이라') + ' ' +
        josa(st.tail.replace('{q}', answerText), '이에요') + '.';
    } else if (kind === 'round-0' || kind === 'round-1' || kind === 'round-2') {
      place = kind === 'round-0' ? 0 : (kind === 'round-1' ? 1 : 2);
      placeName = place === 0 ? '일의 자리' : (place === 1 ? '소수 첫째 자리' : '소수 둘째 자리');
      nextName = place === 0 ? '소수 첫째 자리' : (place === 1 ? '소수 둘째 자리' : '소수 셋째 자리');
      nextDigit = rq.text.charAt(rq.text.length - 2);
      act = rq.up ? '올려서' : '버려서';
      question = '몫을 반올림해 ' + placeName + '까지?';
      answer = rq.answer; answerText = fmt(rq.answer);
      explain = expr + ' = ' + rq.text + '이고 ' + nextName + '가 ' + josa(nextDigit, '이라') + ' ' +
        act + ' ' + josa(answerText, '이에요') + '.';
    } else if (kind === 'rest-count' || kind === 'rest-amount') {
      board = 'rest';
      st = o.storyIdx !== undefined ? STORIES.rest[o.storyIdx % STORIES.rest.length] : pickOne(STORIES.rest, r);
      fact = st.fact.replace('{a}', fmt(a)).replace('{b}', fmt(b));
      question = kind === 'rest-count' ? st.qCount : st.qAmount;
      answer = kind === 'rest-count' ? dec(rd.q, 0) : rd.r;
      answerText = fmt(answer);
      explain = expr + ' = ' + rd.q + ' … ' + josa(fmt(rd.r), '이라') + ' ' + rd.q + st.count +
        ' 담고 ' + fmt(rd.r) + ' ' + st.unit + ' 남아요. ' + b.n + ' × ' + rd.q + ' + ' +
        fmt(rd.r) + ' = ' + josa(fmt(a), '이에요') + '.';
    } else {
      throw new Error('알 수 없는 문제 종류: ' + kind);
    }

    out = {
      kind: kind,
      mode: 'pick',
      a: a,
      b: b,
      expr: expr,
      helper: helper,
      fact: fact,
      board: board,
      question: question,
      answer: answer,
      answerText: answerText,
      explain: explain,
      pattern: pattern,
      key: kind + '|' + fmt(a) + '|' + fmt(b)
    };
    if (sh) out.shift = sh;
    if (rq) out.round = { place: place, text: rq.text, up: rq.up, down: rq.down };
    if (rd) out.rest = { q: rd.q, r: rd.r };
    if (st) out.story = { unit: st.unit, thing: st.thing, count: st.count };
    if (kind === 'scale-same') out.choicesAreExpr = true;
    return out;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, q = p.answer, a = p.a, b = p.b;
    var sh = p.shift || shift(a, b);

    if (k === 'scale-same') {
      p.pattern = 'same';
      if (randInt(0, 1, r) === 0) {
        return [
          { text: fmt(sh.A) + ' ÷ ' + fmt(shiftDec(dec(sh.B, 0), -1)), mistake: 'uneven' },
          { text: fmt(sh.A) + ' ÷ ' + fmt(shiftDec(dec(sh.B, 0), 1)), mistake: 'uneven' }
        ];
      }
      return [
        { text: fmt(shiftDec(sh.A, -1)) + ' ÷ ' + sh.B, mistake: 'uneven' },
        { text: fmt(shiftDec(sh.A, 1)) + ' ÷ ' + sh.B, mistake: 'uneven' }
      ];
    }

    if (k === 'scale-tenth' || k === 'scale-hundredth' || k === 'diff-shift') {
      p.pattern = 'point';
      var bigP = [], smallP = [], seenP = {};
      seenP[fmt(q)] = true;
      function addP(list, x, mis) {
        var nx = norm(x), t = fmt(nx);
        if (!isValidCand(nx, q) || seenP[t]) return;
        seenP[t] = true;
        list.push({ x: nx, mistake: mis });
      }
      addP(bigP, shiftDec(q, 1), 'point-big');
      addP(bigP, shiftDec(q, 2), 'point-big');
      addP(smallP, shiftDec(q, -1), 'point-small');
      addP(smallP, shiftDec(q, -2), 'point-small');
      return pickPosChoices(bigP, smallP, q, r);
    }

    var qp = places(q), seen = {}, i;
    var numBig = [], numSmall = [], shapeMove = [], shapeOther = [];
    seen[fmt(q)] = true;
    function pushCand(x, mis, isMove) {
      if (!x) return;
      var nx = norm(x), t = fmt(nx);
      if (!isValidCand(nx, q) || seen[t]) return;
      seen[t] = true;
      if (nx.p === qp) (cmpDec(nx, q) > 0 ? numBig : numSmall).push({ x: nx, mistake: mis });
      else (isMove ? shapeMove : shapeOther).push({ x: nx, mistake: mis });
    }

    if (k === 'round-0' || k === 'round-1' || k === 'round-2') {
      var rnd = p.round, pl = rnd.place;
      var t0 = rnd.up ? q.n - 1 : q.n;
      var lastD = t0 % 10;
      if (rnd.up) {
        pushCand(dec(q.n - 1, pl), lastD < 5 && randInt(0, 1, r) === 0 ? 'look-wrong' : 'trunc', false);
      } else {
        pushCand(dec(q.n + 1, pl), lastD >= 5 && randInt(0, 1, r) === 0 ? 'look-wrong' : 'ceil', false);
      }
      if (pl >= 1) pushCand(roundQ(a, b.n, pl - 1).answer, 'place-up', false);
      pushCand(rnd.down, 'place-down', false);
      return arrangeChoices(p, q, { numBig: numBig, numSmall: numSmall, shapeMove: shapeMove, shapeOther: shapeOther, seen: seen, noC: true, patterns: ['B', 'B', 'B', 'B'] }, r);
    }

    if (k === 'rest-count') {
      pushCand(dec(q.n + 1, 0), 'count-up', false);
      pushCand(dec(q.n - 1, 0), 'count-down', false);
      return arrangeChoices(p, q, { numBig: numBig, numSmall: numSmall, shapeMove: shapeMove, shapeOther: shapeOther, seen: seen, noC: true }, r);
    }

    if (k === 'rest-amount') {
      var bv = b.n;
      pushCand(shiftDec(q, 1), 'rem-shift-big', true);
      pushCand(shiftDec(q, -1), 'rem-shift-small', true);
      pushCand(dec(a.n - bv * pow10(a.p), a.p), 'sub-once', false);
      pushCand(dec(q.n + bv * pow10(q.p), q.p), 'rem-plus-b', false);
      if (q.p === 1 && q.n >= 10) {
        pushCand(dec(Math.floor(q.n / 10), 0), 'rem-int', false);
        pushCand(dec(q.n % 10, 1), 'rem-dec', false);
      }
      return arrangeChoices(p, q, { numBig: numBig, numSmall: numSmall, shapeMove: shapeMove, shapeOther: shapeOther, seen: seen }, r);
    }

    // 2~4관·7관 옮기기 나눗셈 오답 후보
    pushCand(shiftDec(q, -sh.k), 'shift-b-only', true);
    if (k === 'diff-more') pushCand(shiftDec(q, 1), 'shift-a-more', true);
    if (k === 'diff-less' || k === 'nat-hundredth') pushCand(shiftDec(q, -1), 'shift-a-less', true);
    if (k === 'nat-tenth' || k === 'nat-hundredth' || k === 'nat-story') {
      pushCand(shiftDec(q, -sh.appended), 'no-append', true);
    }

    var A = sh.A, B = sh.B;
    if (A.p > 0) {
      var intA = Math.floor(A.n / pow10(A.p)), qInt = Math.floor(intA / B);
      var decStr = String(A.n % pow10(A.p)), decAcc = 0;
      while (decStr.length < A.p) decStr = '0' + decStr;
      for (i = 0; i < decStr.length; i++) decAcc = decAcc * 10 + Math.floor(Number(decStr.charAt(i)) / B);
      pushCand(dec(qInt * pow10(A.p) + decAcc, A.p), 'rem-drop', false);
    } else if (B < 10) {
      var as = String(A.n), acc = 0;
      for (i = 0; i < as.length; i++) acc = acc * 10 + Math.floor(Number(as.charAt(i)) / B);
      if (acc > 0) pushCand(dec(acc, 0), 'rem-drop', false);
    }

    var qs = digitsOf(q);
    pushCand(dec(q.n + pow10(qs.length - 1), q.p), 'quot-up', false);
    pushCand(shiftDec(q, 1), 'point-shift', true);
    pushCand(shiftDec(q, -1), 'point-shift', true);

    // B 짜임(점 옮긴 모양 + 숫자)은 늘 정답이 두 칸 다수결이 되므로 C(숫자 + 그 점 옮긴 것)를 더 자주 뽑는다
    return arrangeChoices(p, q, { numBig: numBig, numSmall: numSmall, shapeMove: shapeMove, shapeOther: shapeOther, seen: seen, patterns: ['A', 'B', 'C', 'C'] }, r);
  }

  function hintFor(mistake, p) {
    if (mistake === 'uneven') {
      var k = p && p.shift ? p.shift.k : 1;
      return k === 2 ? '두 수를 똑같이 100배 해요' : '두 수를 똑같이 10배 해요';
    }
    if (p && p.kind === 'rest-count') {
      var cnt = (p.story && p.story.count) || '봉지';
      if (mistake === 'count-up') return '다 채운 ' + cnt + '만 세어요';
      if (mistake === 'count-down') return '한 ' + cnt + ' 더 담을 수 있는지 봐요';
      if (mistake === 'count-slip') return '몇 ' + cnt + '까지 담을 수 있는지 세어요';
    }
    if (p && p.round) {
      if (mistake === 'point-shift') return '몫의 소수점 자리를 다시 봐요';
      if (mistake === 'count-slip') return '한 자리 더 나눠 다시 봐요';
    }
    if (p && p.kind === 'rest-amount') {
      if (mistake === 'point-shift') return '소수점을 그대로 내려 찍어요';
      if (mistake === 'count-slip') return '남는 양을 다시 빼 봐요';
    }
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function makeUnique(kind, seenKeys, seenPairs, r, opts) {
    var i, p, pair;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, opts);
      pair = fmt(p.a) + '|' + fmt(p.b);
      if (!seenKeys[p.key] && !seenPairs[pair]) {
        seenKeys[p.key] = true;
        seenPairs[pair] = true;
        return p;
      }
    }
    seenKeys[p.key] = true;
    seenPairs[fmt(p.a) + '|' + fmt(p.b)] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seenKeys = {}, seenPairs = {}, kinds, i, ok, t;
    if (lab === 7) {
      for (t = 0; t < 40; t++) {
        kinds = shuffle(PRACTICE_KINDS, r);
        ok = true;
        for (i = 1; i < kinds.length; i++) if (kinds[i] === kinds[i - 1]) { ok = false; break; }
        if (ok) break;
      }
      for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seenKeys, seenPairs, r));
      return out;
    }
    if (lab === 2) {
      out.push(makeUnique('same-tenth', seenKeys, seenPairs, r, { bBig: false }));
      out.push(makeUnique('same-hundredth', seenKeys, seenPairs, r));
      out.push(makeUnique('same-tenth', seenKeys, seenPairs, r, { bBig: true }));
      return out;
    }
    if (lab === 6) {
      var idxs = shuffle([0, 1, 2, 3, 4], r);
      kinds = LAB_KINDS[6];
      for (i = 0; i < kinds.length; i++) {
        out.push(makeUnique(kinds[i], seenKeys, seenPairs, r, { storyIdx: idxs[i] }));
      }
      return out;
    }
    kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seenKeys, seenPairs, r));
    return out;
  }

  global.DecDiv2Core = {
    LAB_KINDS: LAB_KINDS,
    PRACTICE_KINDS: PRACTICE_KINDS,
    HINTS: HINTS,
    STORIES: STORIES,
    shift: shift,
    divDec: divDec,
    roundQ: roundQ,
    restDiv: restDiv,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.DecDiv2Core;
})(typeof window !== 'undefined' ? window : globalThis);
