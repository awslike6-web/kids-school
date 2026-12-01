// 초등 2학년 1학기 '6. 곱셈' 순수 계산 (MulGroupCore, docs/math_2-1_mul_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var ITEMS = [
    { icon: '🍓', name: '딸기' }, { icon: '🍪', name: '쿠키' }, { icon: '🍬', name: '사탕' },
    { icon: '🥚', name: '달걀' }, { icon: '🍎', name: '사과' }, { icon: '🍩', name: '도넛' } // 모두 「개」로 세는 것만(물고기·꽃은 「마리·송이」)
  ];

  var LAB_KINDS = {
    1: ['count-play', 'skip-hop', 'skip-next'],
    2: ['group-count', 'group-total', 'same-total'],
    3: ['times-read', 'times-of', 'times-value'],
    4: ['mul-write', 'add-to-mul', 'mul-read']
  };

  var HINTS = {
    'group-slip': '묶음 수를 다시 세어요',
    'groups-as-total': '묶음이 아니라 모두예요',
    'hop-slip': '뛴 횟수를 세어요',
    'add-instead': '더하기가 아니에요',
    'plus-one': '같은 수만큼 뛰어요',
    'skip-two': '한 번만 더 뛰어요',
    'count-slip': '하나씩 짚으며 세어요',
    'per-as-groups': '묶음이 몇 개인지 봐요',
    'base-as-times': '빨간 막대 몇 번인지 봐요',
    'swap': '몇 묶음인지 봐요',
    'per-slip': '한 묶음에 몇 개인지 봐요',
    'diff-total': '모두 몇 개인지 세어 봐요',
    'term-as-count': '몇 번 더했는지 세어요',
    'read-plus': '×는 곱하기예요',
    'read-order': '앞의 수부터 읽어요'
  };

  var SAME_TOTALS = [6, 8, 10, 12, 15, 20];
  var BINGO_POOL = [6, 8, 9, 10, 12, 15, 16, 18, 20];

  var fallbackState = 246813579;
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
  function pickWithRetry(tryFn, fallback) {
    for (var i = 0; i < MAX_TRIES; i++) {
      var res = tryFn();
      if (res !== null) return res;
    }
    return fallback;
  }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var JOSA = {
    eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'],
    eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], ira: ['이라', '라']
  };
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), ch, code;
    if (!s) return false;
    ch = s.charAt(s.length - 1);
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return code >= 0x3131 && code <= 0x314e;
  }
  function josa(word, type) {
    var pair = JOSA[type] || JOSA.eul, s = String(word), b = hasBatchim(s);
    if (type === 'ro' && /[178]$/.test(s.replace(/^\s+|\s+$/g, ''))) b = false;
    return s + (b ? pair[0] : pair[1]);
  }
  function josaNum(n, type) {
    var t = type === 'iga' ? 'i' : (type === 'eunneun' ? 'eun' : (type === 'eulreul' ? 'eul' : type));
    return josa(String(Math.abs(n | 0)), t);
  }

  var SINO_NUM = ['영', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구', '십', '십일', '십이'];
  var NATIVE_COUNT = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
  function toSino(n) {
    if (n >= 0 && n <= 12) return SINO_NUM[n];
    if (n < 100) {
      var t = Math.floor(n / 10), o = n % 10;
      return (t === 1 ? '' : SINO_NUM[t]) + '십' + (o === 0 ? '' : SINO_NUM[o]);
    }
    return String(n);
  }
  function toNative(n) {
    if (n >= 0 && n <= 12) return NATIVE_COUNT[n];
    if (n === 20) return '스무';
    if (n === 30) return '서른';
    if (n > 12 && n < 30) return (n < 20 ? '열' : '스물') + NATIVE_COUNT[n % 10];
    return String(n);
  }
  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u25CF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '');
    s = s.replace(/□/g, '빈칸');
    s = s.replace(/(\S)\s*=\s*/g, function (_, prev) {
      return prev + (hasBatchim(prev) ? '은 ' : '는 ');
    });
    s = s.replace(/\s*×\s*/g, ' 곱하기 ').replace(/\s*\+\s*/g, ' 더하기 ');
    s = s.replace(/(^|[^\d])(\d+)(씩|배)/g, function (_, pre, num, unit) {
      return pre + toSino(parseInt(num, 10)) + unit;
    });
    s = s.replace(/(^|[^\d])(\d+)(개|묶음|봉지|번)/g, function (_, pre, num, unit) {
      var n = parseInt(num, 10);
      return pre + (n >= 0 && n <= 30 ? toNative(n) + ' ' + unit : num + unit);
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function fmtMul(a, b) { return a + ' × ' + b + ' = ' + (a * b); }
  function fmtAdd(a, n) {
    var arr = [], i;
    for (i = 0; i < n; i++) arr.push(String(a));
    return arr.join(' + ');
  }
  function readMul(a, b) { return a + ' 곱하기 ' + josaNum(b, 'eun') + ' ' + josaNum(a * b, 'gwa') + ' 같습니다'; }
  function readAdd(a, b) { return a + ' 더하기 ' + josaNum(b, 'eun') + ' ' + josaNum(a + b, 'gwa') + ' 같습니다'; }
  function hopMax(per, hops) {
    var m = Math.ceil((per * hops) / 5) * 5;
    if (m < 10) m = 10;
    return m > 30 ? 30 : m;
  }

  function pickPair(r, opts) {
    var o = opts || {}, maxProd = o.maxProd || 30, minB = o.minB || 2, maxB = o.maxB || 6;
    var minA = o.minA || 2, maxA = o.maxA || 5;
    return pickWithRetry(function () {
      var a = randInt(minA, maxA, r), b = randInt(minB, maxB, r);
      if (a === 2 && b === 2) return null;
      if (a * b > maxProd) return null;
      if (o.diff && a === b) return null;
      return { a: a, b: b, total: a * b };
    }, { a: 3, b: 4, total: 12 });
  }

  function numWrongs(ans, cands, rng, opts) {
    var r = pickRng(rng), o = opts || {}, lo = o.lo !== undefined ? o.lo : 1, hi = o.hi !== undefined ? o.hi : 30;
    var unit = o.unit || '', smalls = [], bigs = [], seen = {}, i, c;
    seen[ans] = true;
    for (i = 0; i < cands.length; i++) {
      c = cands[i];
      if (c && c.v >= lo && c.v <= hi && !seen[c.v]) {
        seen[c.v] = true;
        if (c.v < ans) smalls.push(c);
        else bigs.push(c);
      }
    }
    var fb = [1, -1, 2, -2, 3, -3, 4, -4], v;
    for (i = 0; i < fb.length; i++) {
      v = ans + fb[i];
      if (v >= lo && v <= hi && !seen[v]) {
        seen[v] = true;
        if (v < ans) smalls.push({ v: v, m: 'count-slip' });
        else bigs.push({ v: v, m: 'count-slip' });
      }
    }
    var modes = [];
    if (smalls.length >= 1 && bigs.length >= 1) modes.push('mid');
    if (bigs.length >= 2) modes.push('low');
    if (smalls.length >= 2) modes.push('high');
    var mode = pickOne(modes, r), picked;
    if (mode === 'low') picked = [bigs[0], bigs[1]];
    else if (mode === 'high') picked = [smalls[0], smalls[1]];
    else picked = [smalls[0], bigs[0]];
    return [
      { text: picked[0].v + unit, mistake: picked[0].m },
      { text: picked[1].v + unit, mistake: picked[1].m }
    ];
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.mode) obj.mode = 'pick';
    if (!obj.speak) obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), p, it, ans, ex, i;
    if (kind === 'count-play') {
      p = pickPair(r, { minB: 3, maxB: 6, maxProd: 30 });
      it = pickOne(ITEMS, r); ans = p.total + '개';
      return finishProblem({
        kind: kind, mode: 'play', a: p.a, b: p.b, total: p.total,
        groups: { total: p.total, per: p.a, icon: it.icon },
        fact: it.icon + ' ' + josa(it.name, 'eul') + ' ' + p.a + '개씩 묶었어요',
        question: josa(it.name, 'eun') + ' 모두 몇 개예요?',
        answerText: ans,
        explain: p.a + '개씩 ' + p.b + '묶음은 ' + p.a + ' × ' + p.b + ' = ' + josaNum(p.total, 'ira') + ' ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'skip-hop') {
      p = pickPair(r, { minB: 3, maxB: 6, maxProd: 30 }); ans = String(p.total);
      return finishProblem({
        kind: kind, mode: 'pick', a: p.a, b: p.b, total: p.total,
        hop: { per: p.a, hops: p.b, max: hopMax(p.a, p.b), showLast: false },
        question: p.a + '씩 ' + p.b + '번 뛰어 세면 어디예요?',
        answerText: ans,
        explain: '0부터 ' + p.a + '씩 ' + p.b + '번 뛰어 세면 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'skip-next') {
      var sn = pickWithRetry(function () {
        var a = randInt(2, 5, r), s = randInt(1, 3, r), len = randInt(3, 4, r);
        if ((s + len) * a > 30) return null;
        var seq = [], k;
        for (k = 0; k < len; k++) seq.push((s + k) * a);
        return { a: a, b: s + len, seq: seq, last: seq[len - 1], next: (s + len) * a };
      }, { a: 3, b: 5, seq: [6, 9, 12], last: 12, next: 15 });
      ans = String(sn.next);
      return finishProblem({
        kind: kind, mode: 'pick', a: sn.a, b: sn.b, last: sn.last, next: sn.next,
        question: sn.seq.join(', ') + ', 다음 수는?',
        answerText: ans,
        explain: sn.a + '씩 뛰어 세는 수라 ' + sn.last + ' 다음은 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'group-count') {
      p = pickPair(r, { minB: 2, maxB: 6, maxProd: 30 });
      it = pickOne(ITEMS, r); ans = p.b + '묶음';
      return finishProblem({
        kind: kind, mode: 'pick', a: p.a, b: p.b, total: p.total,
        groups: { total: p.total, per: p.a, icon: it.icon },
        question: p.a + '씩 몇 묶음이에요?',
        answerText: ans,
        explain: p.total + '개를 ' + p.a + '개씩 묶으면 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'group-total') {
      p = pickPair(r, { minB: 2, maxB: 6, maxProd: 30 });
      it = pickOne(ITEMS, r); ans = p.total + '개';
      return finishProblem({
        kind: kind, mode: 'pick', a: p.a, b: p.b, total: p.total,
        groups: { total: p.total, per: p.a, icon: it.icon },
        question: p.a + '씩 ' + p.b + '묶음은 모두 몇 개예요?',
        answerText: ans,
        explain: p.a + '씩 ' + p.b + '묶음은 ' + p.a + ' × ' + p.b + ' = ' + josaNum(p.total, 'ira') + ' ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'same-total') {
      var tot = pickOne(SAME_TOTALS, r), ways = [], x;
      for (x = 2; x <= 5; x++) if (tot % x === 0 && tot / x >= 2 && tot / x <= 6) ways.push([x, tot / x]);
      ways = shuffle(ways, r);
      var w1 = ways[0], w2 = ways[1];
      it = pickOne(ITEMS, r); ans = w2[0] + '씩 ' + w2[1] + '묶음';
      return finishProblem({
        kind: kind, mode: 'pick', a: w1[0], b: w1[1], a2: w2[0], b2: w2[1], total: tot,
        groups: { total: tot, per: w1[0], icon: it.icon },
        question: w1[0] + '씩 ' + w1[1] + '묶음과 수가 같은 것은?',
        answerText: ans,
        explain: w1[0] + ' × ' + w1[1] + ' = ' + tot + '이고 ' + w2[0] + ' × ' + w2[1] + '도 ' + josaNum(tot, 'ira') + ' ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'times-read') {
      p = pickPair(r, { minA: 2, maxA: 4, minB: 2, maxB: 3, maxProd: 12 }); ans = p.b + '배';
      return finishProblem({
        kind: kind, mode: 'pick', a: p.a, b: p.b,
        bars: { base: p.a, times: p.b },
        question: '파란 막대는 빨간 막대의 몇 배예요?',
        answerText: ans,
        explain: '파란 막대는 ' + p.a + '짜리 빨간 막대가 ' + p.b + '번 이어진 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'times-of') {
      if (randInt(0, 3, r) === 0) {
        var eq = randInt(3, 5, r);
        p = { a: eq, b: eq, total: eq * eq };
      } else {
        p = pickPair(r, { diff: true, maxProd: 30 });
      }
      it = pickOne(ITEMS, r); ans = p.b + '배';
      return finishProblem({
        kind: kind, mode: 'pick', a: p.a, b: p.b, total: p.total,
        groups: { total: p.total, per: p.a, icon: it.icon },
        question: '이 그림은 ' + p.a + '의 몇 배예요?',
        answerText: ans,
        explain: p.a + '개씩 ' + p.b + '묶음이므로 ' + p.a + '의 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'times-value') {
      p = pickPair(r, { maxProd: 20 }); ans = String(p.total);
      return finishProblem({
        kind: kind, mode: 'pick', a: p.a, b: p.b, total: p.total,
        question: p.a + '의 ' + p.b + '배는 얼마예요?',
        answerText: ans,
        explain: p.a + '의 ' + p.b + '배는 ' + p.a + ' × ' + p.b + ' = ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'mul-write') {
      p = pickPair(r, { maxProd: 30 }); it = pickOne(ITEMS, r); ans = fmtMul(p.a, p.b);
      return finishProblem({
        kind: kind, mode: 'pick', column: true, a: p.a, b: p.b, total: p.total,
        groups: { total: p.total, per: p.a, icon: it.icon },
        fact: p.a + '개씩 ' + p.b + '묶음이에요',
        question: '그림에 알맞은 곱셈식은?',
        answerText: ans,
        explain: p.a + '개씩 ' + p.b + '묶음은 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'add-to-mul') {
      p = pickPair(r, { minB: 3, maxB: 5, diff: true, maxProd: 30 }); ans = fmtMul(p.a, p.b);
      return finishProblem({
        kind: kind, mode: 'pick', column: true, a: p.a, b: p.b, total: p.total,
        fact: fmtAdd(p.a, p.b),
        question: '곱셈식으로 나타내면?',
        answerText: ans,
        explain: josaNum(p.a, 'eul') + ' ' + p.b + '번 더했으므로 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'mul-read') {
      p = pickPair(r, { diff: true, maxProd: 30 }); ans = readMul(p.a, p.b);
      return finishProblem({
        kind: kind, mode: 'pick', column: true, a: p.a, b: p.b, total: p.total,
        question: josa(fmtMul(p.a, p.b), 'eul') + ' 바르게 읽은 것은?',
        speak: speakText('이 곱셈식을 바르게 읽은 것은?'),
        answerText: ans,
        explain: '×는 「곱하기」로, =는 「같습니다」로 앞의 수부터 차례로 읽는 것이 바른 ' + josa('읽기', 'ieyo') + '.'
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function slipVal(a, b, maxProd, half) {
    var up = (b + 1) * a <= maxProd && b < 6, dn = b > 2;
    if (!up) return (b - 1) * a;
    if (!dn) return (b + 1) * a;
    return (half ? b + 1 : b - 1) * a;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, half = randInt(0, 1, r) === 0, cands = [];
    if (k === 'count-play') {
      cands.push({ v: slipVal(p.a, p.b, 30, half), m: 'group-slip' });
      cands.push({ v: p.b, m: 'groups-as-total' });
      return numWrongs(p.total, cands, r, { lo: 1, hi: 30, unit: '개' });
    }
    if (k === 'skip-hop') {
      cands.push({ v: slipVal(p.a, p.b, 30, half), m: 'hop-slip' });
      cands.push({ v: p.a + p.b, m: 'add-instead' });
      return numWrongs(p.total, cands, r, { lo: 1, hi: 30, unit: '' });
    }
    if (k === 'skip-next') {
      var pool = shuffle([
        { v: p.last + 1, m: 'plus-one' },
        { v: p.next + p.a, m: 'skip-two' },
        { v: p.next + (half ? 1 : -1), m: 'count-slip' }
      ], r);
      return numWrongs(p.next, [pool[0], pool[1]], r, { lo: 1, hi: 30, unit: '' });
    }
    if (k === 'group-count') {
      if (p.a !== p.b) cands.push({ v: p.a, m: 'per-as-groups' });
      var gb = p.b === 2 ? 3 : (p.b >= 6 ? 5 : p.b + (half ? 1 : -1));
      cands.push({ v: gb, m: 'count-slip' });
      return numWrongs(p.b, cands, r, { lo: 2, hi: 6, unit: '묶음' });
    }
    if (k === 'group-total') {
      cands.push({ v: p.a + p.b, m: 'add-instead' });
      cands.push({ v: slipVal(p.a, p.b, 30, half), m: 'group-slip' });
      return numWrongs(p.total, cands, r, { lo: 1, hi: 30, unit: '개' });
    }
    if (k === 'same-total') {
      var nb = p.b2 >= 6 ? p.b2 - 1 : (p.b2 <= 2 ? p.b2 + 1 : p.b2 + (half ? 1 : -1));
      var na = p.a2 >= 5 ? p.a2 - 1 : (p.a2 <= 2 ? p.a2 + 1 : p.a2 + (half ? -1 : 1));
      return [
        { text: p.a2 + '씩 ' + nb + '묶음', mistake: 'diff-total' },
        { text: na + '씩 ' + p.b2 + '묶음', mistake: 'diff-total' }
      ];
    }
    if (k === 'times-read') {
      if (p.a !== p.b) cands.push({ v: p.a, m: 'base-as-times' });
      cands.push({ v: p.b === 2 ? 3 : 2, m: 'count-slip' });
      return numWrongs(p.b, cands, r, { lo: 2, hi: 6, unit: '배' });
    }
    if (k === 'times-of') {
      if (p.a !== p.b) cands.push({ v: p.a, m: 'swap' });
      var tb = p.b === 2 ? 3 : (p.b >= 6 ? 5 : p.b + (half ? 1 : -1));
      cands.push({ v: tb, m: 'count-slip' });
      return numWrongs(p.b, cands, r, { lo: 2, hi: 6, unit: '배' });
    }
    if (k === 'times-value') {
      cands.push({ v: p.a + p.b, m: 'add-instead' });
      cands.push({ v: slipVal(p.a, p.b, 20, half), m: 'group-slip' });
      return numWrongs(p.total, cands, r, { lo: 1, hi: 20, unit: '' });
    }
    if (k === 'mul-write') {
      var w1 = p.a !== p.b
        ? { text: fmtMul(p.b, p.a), mistake: 'swap' }
        : { text: fmtMul(p.a + (p.a >= 5 || (half && p.a > 2) ? -1 : 1), p.b), mistake: 'per-slip' };
      var mb = p.b === 2 ? 3 : ((p.b + 1) * p.a > 30 || p.b >= 6 ? p.b - 1 : p.b + (half ? 1 : -1));
      return [w1, { text: fmtMul(p.a, mb), mistake: 'count-slip' }];
    }
    if (k === 'add-to-mul') {
      var opts = half ? [p.b + 1, p.b - 1] : [p.b - 1, p.b + 1], ab = p.b - 1, i;
      for (i = 0; i < opts.length; i++) {
        if (opts[i] >= 2 && opts[i] <= 6 && opts[i] !== p.a && p.a * opts[i] <= 30) { ab = opts[i]; break; }
      }
      return [
        { text: fmtMul(p.a, p.a), mistake: 'term-as-count' },
        { text: fmtMul(p.a, ab), mistake: 'count-slip' }
      ];
    }
    if (k === 'mul-read') {
      return [
        { text: readAdd(p.a, p.b), mistake: 'read-plus' },
        { text: readMul(p.b, p.a), mistake: 'read-order' }
      ];
    }
    return [];
  }

  function hintFor(mistake, p) {
    var isLab4 = p && (p.kind === 'mul-write' || p.kind === 'add-to-mul' || p.kind === 'mul-read');
    if (mistake === 'add-instead' && isLab4) return '같은 수를 여러 번이에요';
    if (mistake === 'swap' && isLab4) return '몇씩인지 먼저 써요';
    // 그림 없는 문제에서 「하나씩 짚으며 세어요」는 맞지 않음(화면 확인)
    if (mistake === 'count-slip' && p && (p.kind === 'times-value' || p.kind === 'skip-next')) return '같은 수씩 차례로 세어요';
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function probKey(p) { return (p.kind || '') + '|' + (p.fact || '') + '|' + (p.question || '') + '|' + (p.answerText || ''); }
  function makeRound(lab, rng) {
    var r = pickRng(rng), kinds = LAB_KINDS[lab] || LAB_KINDS[1], out = [], seen = {}, i, j, p;
    for (i = 0; i < kinds.length; i++) {
      p = makeProblem(kinds[i], r);
      for (j = 0; j < MAX_TRIES && seen[probKey(p)]; j++) p = makeProblem(kinds[i], r);
      seen[probKey(p)] = true;
      out.push(p);
    }
    return out;
  }

  function makeBagOrder(rng, cur, per) {
    var r = pickRng(rng), p = typeof per === 'number' && per >= 2 && per <= 5 ? per : randInt(2, 5, r), bags, text;
    if (!cur) {
      bags = randInt(2, 4, r);
    } else {
      bags = pickWithRetry(function () {
        var b = randInt(2, 6, r), d = Math.abs(b - cur);
        return d >= 1 && d <= 3 && p * b <= 30 ? b : null;
      }, cur > 2 && p * (cur - 1) <= 30 ? cur - 1 : cur + 1);
    }
    text = '사탕을 ' + p + '개씩 ' + bags + '봉지 주세요';
    return { per: p, bags: bags, text: text, speak: speakText(text) };
  }
  function bagFeedback(cur, bags) {
    var diff = cur - bags;
    if (diff === 0) return { ok: true, text: '' };
    return { ok: false, text: bags + '봉지보다 ' + Math.abs(diff) + '봉지 ' + (diff > 0 ? '많아요' : '적어요') };
  }

  function bingoWays(ans) {
    var out = [], a, b;
    for (a = 2; a <= 5; a++) {
      if (ans % a === 0) {
        b = ans / a;
        if (b >= 2 && b <= 6) {
          out.push({ tpl: 'group', a: a, b: b });
          out.push({ tpl: 'times', a: a, b: b });
          out.push({ tpl: 'hop', a: a, b: b });
          if (b >= 3 && b <= 4) out.push({ tpl: 'add', a: a, b: b });
        }
      }
    }
    return out;
  }
  function makeBingo(rng) {
    var r = pickRng(rng), pool = shuffle(BINGO_POOL, r), out = [], used = { group: 0, times: 0, hop: 0, add: 0 }, i, j, ans, ways, tpls, least, tpl, pick, call;
    pool.sort(function (x, y) { return bingoWays(x).length - bingoWays(y).length; });
    for (i = 0; i < pool.length; i++) {
      ans = pool[i]; ways = bingoWays(ans); tpls = [];
      for (j = 0; j < ways.length; j++) if (tpls.indexOf(ways[j].tpl) === -1) tpls.push(ways[j].tpl);
      least = Math.min.apply(null, tpls.map(function (t) { return used[t]; }));
      tpl = pickOne(tpls.filter(function (t) { return used[t] === least; }), r);
      used[tpl] += 1;
      pick = pickOne(ways.filter(function (w) { return w.tpl === tpl; }), r);
      if (tpl === 'group') call = pick.a + '씩 ' + pick.b + '묶음은?';
      else if (tpl === 'times') call = pick.a + '의 ' + pick.b + '배는?';
      else if (tpl === 'hop') call = pick.a + '씩 ' + pick.b + '번 뛰어 세면?';
      else call = josa(fmtAdd(pick.a, pick.b), 'eun') + '?'; // josaNum은 수만 받아 「0은?」이 됐음(시험에서 찾음)
      out.push({ kind: 'bingo-' + tpl, call: call, speak: speakText(call), answerText: String(ans) });
    }
    return shuffle(out, r);
  }

  global.MulGroupCore = {
    ITEMS: ITEMS, LAB_KINDS: LAB_KINDS, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum, speakText: speakText,
    fmtMul: fmtMul, fmtAdd: fmtAdd, numWrongs: numWrongs,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor,
    makeRound: makeRound, makeBagOrder: makeBagOrder, bagFeedback: bagFeedback, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.MulGroupCore;
})(typeof window !== 'undefined' ? window : globalThis);
