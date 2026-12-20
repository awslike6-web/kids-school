// 초등 2학년 1학기 '4. 길이 재기' 순수 계산 (LengthCmCore, docs/math_2-1_length_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var ITEMS = [
    { name: '연필', item: 'pencil' },
    { name: '크레파스', item: 'crayon' },
    { name: '빨대', item: 'straw' },
    { name: '리본', item: 'ribbon' },
    { name: '막대', item: 'stick' }
  ];

  var UNITS = [
    { name: '클립', unit: 'clip' },
    { name: '지우개', unit: 'eraser' },
    { name: '블록', unit: 'cube' }
  ];

  var THINGS = [
    { cm: 1, answer: '손톱 너비', wrongs: ['지우개', '새 연필'] },
    { cm: 3, answer: '클립', wrongs: ['공책 긴 쪽', '새 연필'] },
    { cm: 5, answer: '지우개', wrongs: ['손톱 너비', '공책 긴 쪽'] },
    { cm: 8, answer: '크레파스', wrongs: ['손톱 너비', '공책 긴 쪽'] },
    { cm: 17, answer: '새 연필', wrongs: ['클립', '손톱 너비'] },
    { cm: 26, answer: '공책 긴 쪽', wrongs: ['지우개', '클립'] }
  ];

  var RULER_FACTS = {
    right: ['한쪽 끝을 0에 맞춰요', '자와 똑바로 놓아요', '1cm가 몇 번인지 세요'],
    wrong: ['자의 맨 끝에 맞춰요', '비뚤게 놓고 재요', '물건 가운데를 맞춰요']
  };
  var RULER_WRONG_MISTAKES = ['ruler-edge', 'slant', 'middle'];

  var LAB_KINDS = {
    1: ['compare-shift', 'unit-count', 'unit-who'],
    2: ['cm-count', 'cm-times', 'ruler-zero'],
    3: ['ruler-slide', 'ruler-shift', 'ruler-fact'],
    4: ['about-read', 'guess-closest', 'guess-thing']
  };

  var HINTS = {
    'end-only': '시작한 칸도 봐요',
    'not-equal': '모눈 칸을 세어 봐요',
    'equal': '모눈 칸을 세어 봐요',
    'reverse': '모눈 칸을 세어 봐요',
    'count-slip': '하나씩 짚으며 세어요',
    'more-is-longer': '뼘이 길면 적게 재요',
    'less-is-shorter': '뼘이 짧으면 많이 재요',
    'same-desk': '잰 횟수가 달라요',
    'not-same': '잰 횟수가 같아요',
    'end-read': '0에서 시작했나 봐요',
    'start-read': '끝 눈금도 봐요',
    'tick-count': '눈금 말고 칸을 세어요',
    'ruler-edge': '눈금 0을 찾아요',
    'slant': '자와 똑바로 놓아요',
    'middle': '물건 끝을 맞춰요',
    'round-wrong': '더 가까운 눈금을 봐요',
    'far-guess': '잰 길이와 얼마나 먼지 봐요',
    'size-sense': '손가락으로 떠올려 봐요'
  };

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
    if (/cm$/i.test(s)) return false;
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
  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u25CF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '');
    s = s.replace(/(\d+)\s*cm/gi, function (_, num) {
      return toSino(parseInt(num, 10)) + ' 센티미터';
    });
    s = s.replace(/cm/gi, '센티미터');
    s = s.replace(/(^|[^\d])(\d+)(번|개|뼘|칸|마리)/g, function (_, pre, num, unit) {
      var n = parseInt(num, 10);
      return pre + (n >= 0 && n <= 12 ? NATIVE_COUNT[n] + ' ' + unit : num + unit);
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function fmt(n) { return n + 'cm'; }
  function fmtAbout(n) { return '약 ' + n + 'cm'; }
  function rulerMax(ends) {
    var arr = Array.isArray(ends) ? ends : [ends], maxE = 0, i, m;
    for (i = 0; i < arr.length; i++) if (arr[i] > maxE) maxE = arr[i];
    m = (maxE === Math.floor(maxE) ? maxE : Math.ceil(maxE)) + 1;
    if (m < 6) m = 6;
    if (m > 11) m = 11;
    return m;
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.mode) obj.mode = 'pick';
    if (!obj.speak) obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), it, un, n, a, b, f, q, ans, ex;
    if (kind === 'compare-shift') {
      var br = ['trap', 'trap', 'equal', 'right'][randInt(0, 3, r)];
      var rStart, rLen, bStart, bLen, longRed, diff, lLen, sLen, lStart, sStart, bars, endLabel, shortLabel;
      if (br === 'equal') {
        lLen = randInt(4, 8, r);
        lStart = randInt(0, 12 - lLen, r);
        diff = randInt(1, 3, r);
        sStart = lStart + diff <= 12 - lLen ? lStart + diff : lStart - diff;
        if (sStart < 0) sStart = lStart + 1;
        longRed = randInt(0, 1, r) === 0;
        rStart = longRed ? lStart : sStart; bStart = longRed ? sStart : lStart;
        rLen = lLen; bLen = lLen; ans = '같아요';
        ex = '시작한 칸은 달라도 두 띠 모두 ' + lLen + '칸짜리예요.';
      } else {
        diff = randInt(1, 2, r);
        lLen = randInt(4 + diff, 8, r);
        sLen = lLen - diff;
        if (br === 'trap') {
          lStart = randInt(0, Math.min(3, 11 - lLen), r);
          sStart = randInt(lStart + diff + 1, 12 - sLen, r);
        } else {
          lStart = randInt(1, 12 - lLen, r);
          sStart = randInt(0, Math.min(lStart + diff - 1, 12 - sLen), r);
        }
        longRed = randInt(0, 1, r) === 0;
        rStart = longRed ? lStart : sStart; rLen = longRed ? lLen : sLen;
        bStart = longRed ? sStart : lStart; bLen = longRed ? sLen : lLen;
        ans = longRed ? '빨간 띠' : '파란 띠';
        shortLabel = longRed ? '파란 띠' : '빨간 띠';
        endLabel = br === 'trap' ? shortLabel : ans;
        ex = '빨간 띠는 ' + rLen + '칸, 파란 띠는 ' + bLen + '칸이라 더 긴 것은 ' + josa(ans, 'ieyo') + '.';
      }
      bars = [
        { start: rStart, len: rLen, cls: 'red', label: '빨간 띠' },
        { start: bStart, len: bLen, cls: 'blue', label: '파란 띠' }
      ];
      return finishProblem({
        kind: kind, mode: 'pick', branch: br, endBar: endLabel || '', shortBar: shortLabel || '',
        order: ['빨간 띠', '파란 띠', '같아요'],
        grid: { cols: 12, bars: bars },
        question: '더 긴 띠는?', answerText: ans, explain: ex
      });
    }
    if (kind === 'unit-count') {
      it = pickOne(ITEMS, r); un = pickOne(UNITS, r); n = randInt(3, 8, r);
      ans = n + '개';
      return finishProblem({
        kind: kind, mode: 'pick', n: n,
        units: { len: n, unit: un.unit, count: n, item: it.item },
        question: josa(it.name, 'eun') + ' ' + un.name + ' 몇 개 길이예요?',
        answerText: ans,
        explain: josa(un.name, 'i') + ' ' + n + '번 이어져 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'unit-who') {
      var eq = randInt(0, 3, r) === 0, c1, c2, askLong = randInt(0, 1, r) === 0;
      if (eq) {
        c1 = randInt(3, 8, r); c2 = c1; ans = '같아요';
        ex = '둘 다 ' + c1 + '뼘이라 뼘 길이가 같다는 ' + josa('뜻', 'ieyo') + '.';
      } else {
        var pair = pickWithRetry(function () {
          var x = randInt(3, 8, r), y = randInt(3, 8, r);
          return Math.abs(x - y) >= 2 ? [x, y] : null;
        }, [6, 4]);
        c1 = pair[0]; c2 = pair[1];
        ans = askLong ? (c1 < c2 ? '🐰 토끼' : '🐻 곰') : (c1 > c2 ? '🐰 토끼' : '🐻 곰');
        ex = '같은 책상을 더 ' + (askLong ? '적게 잰 쪽이 뼘이 길어서 ' : '많이 잰 쪽이 뼘이 짧아서 ') + josa(ans.split(' ')[1], 'ieyo') + '.';
      }
      return finishProblem({
        kind: kind, mode: 'pick', eq: eq, askLong: askLong,
        order: ['🐰 토끼', '🐻 곰', '같아요'],
        fact: '책상을 🐰 토끼는 ' + c1 + '뼘, 🐻 곰은 ' + c2 + '뼘으로 쟀어요',
        hands: { len: 10, rows: [{ who: 'rabbit', label: '🐰 토끼', count: c1 }, { who: 'bear', label: '🐻 곰', count: c2 }] },
        question: askLong ? '누구 뼘이 더 길까요?' : '누구 뼘이 더 짧을까요?',
        answerText: ans, explain: ex
      });
    }
    if (kind === 'cm-count') {
      n = randInt(3, 9, r); ans = fmt(n);
      return finishProblem({
        kind: kind, mode: 'pick', n: n,
        units: { len: n, unit: 'cm', count: n, item: 'ribbon' },
        question: '띠의 길이는 몇 cm예요?', answerText: ans,
        explain: '1cm가 ' + n + '번 이어졌으니 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'cm-times') {
      n = randInt(3, 12, r); ans = fmt(n);
      return finishProblem({
        kind: kind, mode: 'pick', n: n,
        question: '1cm가 ' + n + '번이면 몇 cm?', answerText: ans,
        explain: '1cm가 ' + n + '번이면 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'ruler-zero') {
      it = pickOne(ITEMS, r); n = randInt(3, 10, r); ans = fmt(n);
      return finishProblem({
        kind: kind, mode: 'pick', n: n,
        ruler: { max: rulerMax(n), obj: { start: 0, end: n, item: it.item } },
        question: it.name + '의 길이는 몇 cm예요?', answerText: ans,
        explain: '0에서 시작해 ' + n + '에서 끝나니 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'ruler-slide' || kind === 'ruler-shift') {
      it = pickOne(ITEMS, r);
      a = randInt(1, 4, r);
      n = randInt(3, Math.min(7, 10 - a), r);
      b = a + n; ans = fmt(n);
      var isSlide = kind === 'ruler-slide';
      ex = isSlide
        ? '0에 맞추면 끝이 ' + n + '에 오니 ' + josa(ans, 'ieyo') + '.'
        : a + '에서 시작해 ' + b + '에서 끝나니 1cm가 ' + n + '번이라 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: isSlide ? 'slide' : 'pick', a: a, b: b, n: n, itemName: it.name,
        ruler: { max: rulerMax(b), obj: { start: a, end: b, item: it.item }, slide: isSlide },
        slide: isSlide ? { a: a, b: b } : undefined,
        question: it.name + '의 길이는 몇 cm예요?', answerText: ans, explain: ex
      });
    }
    if (kind === 'ruler-fact') {
      ans = pickOne(RULER_FACTS.right, r);
      return finishProblem({
        kind: kind, mode: 'pick',
        question: '자로 잴 때 맞는 말은?', answerText: ans,
        explain: '한쪽 끝을 0에 맞추고 자와 똑바로 놓아 1cm가 몇 번인지 세는 것이 바른 ' + josa('방법', 'ieyo') + '.'
      });
    }
    if (kind === 'about-read') {
      it = pickOne(ITEMS, r); n = randInt(3, 8, r);
      var isDown = randInt(0, 1, r) === 0;
      f = isDown ? randInt(20, 35, r) / 100 : randInt(65, 80, r) / 100;
      var end = Math.round((n + f) * 100) / 100;
      var k = isDown ? n : n + 1;
      ans = fmtAbout(k);
      return finishProblem({
        kind: kind, mode: 'pick', k: k, isDown: isDown,
        ruler: { max: rulerMax(end), obj: { start: 0, end: end, item: it.item } },
        question: josa(it.name, 'eun') + ' 약 몇 cm예요?', answerText: ans,
        explain: k + '에 더 가까우니 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'guess-closest') {
      var picked = pickWithRetry(function () {
        var real = randInt(4, 8, r);
        var g1 = randInt(1, 10, r), g2 = randInt(1, 10, r), g3 = randInt(1, 10, r);
        if (g1 === real || g2 === real || g3 === real) return null;
        if (g1 === g2 || g1 === g3 || g2 === g3) return null;
        var ds = [Math.abs(g1 - real), Math.abs(g2 - real), Math.abs(g3 - real)].sort(function (x, y) { return x - y; });
        if (ds[0] < 1 || ds[0] > 2 || ds[1] < ds[0] + 2 || ds[2] < ds[1] + 1) return null;
        return { real: real, vals: [g1, g2, g3] };
      }, { real: 6, vals: [5, 9, 2] });
      var animals = [
        { label: '🐰', name: '🐰 토끼', cls: 'rabbit' },
        { label: '🐻', name: '🐻 곰', cls: 'bear' },
        { label: '🦊', name: '🦊 여우', cls: 'fox' }
      ];
      var pins = [{ at: picked.real, label: '⭐', cls: 'real', side: 'top' }];
      var bestIdx = 0, bestD = 99, i, d;
      for (i = 0; i < 3; i++) {
        d = Math.abs(picked.vals[i] - picked.real);
        if (d < bestD) { bestD = d; bestIdx = i; }
        pins.push({ at: picked.vals[i], label: animals[i].label, cls: animals[i].cls, side: 'bottom' });
      }
      ans = animals[bestIdx].name;
      return finishProblem({
        kind: kind, mode: 'pick', order: ['🐰 토끼', '🐻 곰', '🦊 여우'],
        fact: '자로 잰 길이는 ' + fmt(picked.real) + '예요',
        ruler: { max: rulerMax([picked.real].concat(picked.vals)), pins: pins },
        question: '누가 가장 가깝게 어림했나요?', answerText: ans,
        explain: josa(fmt(picked.real), 'gwa') + ' 가장 가까운 ' + josa(fmt(picked.vals[bestIdx]), 'eul') + ' 어림한 ' + josa(ans.split(' ')[1], 'ieyo') + '.'
      });
    }
    if (kind === 'guess-thing') {
      var th = pickOne(THINGS, r);
      return finishProblem({
        kind: kind, mode: 'pick', wrongs: th.wrongs.slice(),
        question: '길이가 ' + fmtAbout(th.cm) + '인 것은?', answerText: th.answer,
        explain: josa(th.answer, 'eun') + ' 길이가 ' + josa(fmtAbout(th.cm), 'ieyo') + '.'
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function pushChoice(out, ans, text, mistake) {
    if (out.length >= 2 || text === ans) return;
    for (var i = 0; i < out.length; i++) if (out[i].text === text) return;
    out.push({ text: text, mistake: mistake });
  }

  function numSlipWrongs(n, minV, maxV, fmtFn, mistake, r) {
    var half = randInt(0, 1, r) === 0, up = randInt(0, 1, r) === 0;
    var w1 = n + (up ? 1 : -1), w2 = half ? n + (up ? 2 : -2) : n + (up ? -1 : 1);
    var out = [], cand = [w1, w2, n - 1, n + 1, n - 2, n + 2], i;
    if (w1 < minV || w1 > maxV || w2 < minV || w2 > maxV) {
      w1 = n + 1 <= maxV ? n + 1 : n - 1;
      w2 = n - 1 >= minV && w1 !== n - 1 ? n - 1 : (n + 2 <= maxV ? n + 2 : n - 2);
      cand = [w1, w2, n - 1, n + 1, n - 2, n + 2];
    }
    for (i = 0; i < cand.length && out.length < 2; i++) {
      if (cand[i] >= minV && cand[i] <= maxV) pushChoice(out, fmtFn(n), fmtFn(cand[i]), mistake);
    }
    return out;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, k = p.kind, out = [], ans = p.answerText, i;
    if (k === 'compare-shift') {
      if (p.branch === 'trap') {
        pushChoice(out, ans, p.endBar, 'end-only');
        pushChoice(out, ans, '같아요', 'equal');
      } else if (p.branch === 'equal') {
        pushChoice(out, ans, '빨간 띠', 'not-equal');
        pushChoice(out, ans, '파란 띠', 'not-equal');
      } else {
        pushChoice(out, ans, p.shortBar, 'reverse');
        pushChoice(out, ans, '같아요', 'equal');
      }
      return out;
    }
    if (k === 'unit-count') return numSlipWrongs(p.n, 2, 10, function (v) { return v + '개'; }, 'count-slip', r);
    if (k === 'unit-who') {
      if (p.eq) {
        pushChoice(out, ans, '🐰 토끼', 'not-same');
        pushChoice(out, ans, '🐻 곰', 'not-same');
      } else {
        pushChoice(out, ans, ans === '🐰 토끼' ? '🐻 곰' : '🐰 토끼', p.askLong ? 'more-is-longer' : 'less-is-shorter');
        pushChoice(out, ans, '같아요', 'same-desk');
      }
      return out;
    }
    if (k === 'cm-count' || k === 'cm-times' || k === 'ruler-zero') return numSlipWrongs(p.n, 1, 12, fmt, 'count-slip', r);
    if (k === 'ruler-slide') {
      pushChoice(out, ans, fmt(p.b), 'end-read');
      var w2 = p.n + (half ? 1 : -1);
      if (w2 === p.b || w2 < 1) w2 = p.n - 1 >= 1 ? p.n - 1 : p.n + 1;
      pushChoice(out, ans, fmt(w2), 'count-slip');
      return out;
    }
    if (k === 'ruler-shift') {
      var raw = [
        { v: p.b, m: 'end-read' }, { v: p.a, m: 'start-read' },
        { v: p.n + 1, m: 'tick-count' }, { v: p.n - 1, m: 'count-slip' }
      ], seenV = {}, bigs = [], smalls = [];
      seenV[p.n] = true;
      for (i = 0; i < raw.length; i++) {
        if (!seenV[raw[i].v]) {
          seenV[raw[i].v] = true;
          if (raw[i].v > p.n) bigs.push(raw[i]);
          else if (raw[i].v >= 1) smalls.push(raw[i]);
        }
      }
      if (smalls.length < 2 && p.n - 2 >= 1 && !seenV[p.n - 2]) smalls.push({ v: p.n - 2, m: 'count-slip' });
      var pat = randInt(0, 2, r);
      if (pat === 1 && bigs.length >= 2) {
        pushChoice(out, ans, fmt(bigs[0].v), bigs[0].m);
        pushChoice(out, ans, fmt(bigs[1].v), bigs[1].m);
      } else if (pat === 2 && smalls.length >= 2) {
        pushChoice(out, ans, fmt(smalls[0].v), smalls[0].m);
        pushChoice(out, ans, fmt(smalls[1].v), smalls[1].m);
      } else {
        if (bigs.length) pushChoice(out, ans, fmt(bigs[0].v), bigs[0].m);
        if (smalls.length) pushChoice(out, ans, fmt(smalls[0].v), smalls[0].m);
        for (i = 0; i < bigs.length && out.length < 2; i++) pushChoice(out, ans, fmt(bigs[i].v), bigs[i].m);
        for (i = 0; i < smalls.length && out.length < 2; i++) pushChoice(out, ans, fmt(smalls[i].v), smalls[i].m);
      }
      return out;
    }
    if (k === 'ruler-fact') {
      var idxs = shuffle([0, 1, 2], r);
      pushChoice(out, ans, RULER_FACTS.wrong[idxs[0]], RULER_WRONG_MISTAKES[idxs[0]]);
      pushChoice(out, ans, RULER_FACTS.wrong[idxs[1]], RULER_WRONG_MISTAKES[idxs[1]]);
      return out;
    }
    if (k === 'about-read') {
      var kv = p.k, rMax = p.ruler.max, clusters = [];
      var allC = [[kv - 2, kv - 1, kv], [kv - 1, kv, kv + 1], [kv, kv + 1, kv + 2]];
      for (i = 0; i < allC.length; i++) {
        if (allC[i][0] >= 1 && allC[i][2] <= rMax) clusters.push(allC[i]);
      }
      var cl = pickOne(clusters, r), opp = p.isDown ? kv + 1 : kv - 1, other = [], rw = null;
      for (i = 0; i < cl.length; i++) if (cl[i] !== kv) other.push(cl[i]);
      for (i = 0; i < other.length; i++) if (other[i] === opp) rw = other[i];
      if (rw === null) rw = Math.abs(other[0] - kv) === 1 ? other[0] : other[1];
      pushChoice(out, ans, fmtAbout(rw), 'round-wrong');
      pushChoice(out, ans, fmtAbout(other[0] === rw ? other[1] : other[0]), 'count-slip');
      return out;
    }
    if (k === 'guess-closest') {
      for (i = 0; i < p.order.length; i++) pushChoice(out, ans, p.order[i], 'far-guess');
      return out;
    }
    if (k === 'guess-thing') {
      pushChoice(out, ans, p.wrongs[0], 'size-sense');
      pushChoice(out, ans, p.wrongs[1], 'size-sense');
      return out;
    }
    return out;
  }

  function hintFor(mistake, p) {
    if (p && p.kind === 'ruler-fact') return '그렇게 재면 눈금이 맞을까요?'; // 바른 말이 곧 답이라
    if (p && p.kind === 'unit-who' && p.eq) return '몇 번씩 쟀는지 비교해 봐요';
    if (mistake === 'end-read' && p && p.mode === 'slide') {
      return '옮긴 ' + (p.itemName || '연필') + ' 끝을 봐요';
    }
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function keyOf(p) { return (p.kind || '') + '|' + (p.fact || '') + '|' + (p.question || '') + '|' + (p.answerText || ''); }
  function makeUnique(kind, seen, r) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r); k = keyOf(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r); seen[keyOf(p)] = true;
    return p;
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), kinds = LAB_KINDS[lab] || LAB_KINDS[1], out = [], seen = {}, i;
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  function makeBugOrder(rng, cur) {
    var r = pickRng(rng), target, text;
    if (typeof cur === 'number') {
      target = pickWithRetry(function () {
        var t = randInt(2, 9, r), d = Math.abs(t - cur);
        return d >= 1 && d <= 4 ? t : null;
      }, cur <= 5 ? cur + 2 : cur - 2);
    } else {
      target = randInt(2, 9, r);
    }
    text = fmt(target) + ' 애벌레를 만들어요';
    return { target: target, text: text, speak: speakText(text) };
  }
  function bugPress(cur, btn) {
    if (btn === '+') return cur < 10 ? cur + 1 : cur;
    if (btn === '-') return cur > 0 ? cur - 1 : cur;
    return cur;
  }
  function bugFeedback(cur, target) {
    var diff = cur - target;
    if (diff === 0) return { ok: true, text: '' };
    return { ok: false, text: fmt(target) + '보다 ' + fmt(Math.abs(diff)) + (diff > 0 ? ' 길어요' : ' 짧아요') };
  }

  function makeBingo(rng) {
    var r = pickRng(rng), pool = shuffle([2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], r).slice(0, 9);
    var out = [], used = { times: 0, add: 0, ruler: 0, sub: 0 }, i, ans, tpls, tpl, a, b, call, least;
    // 답 10~12는 「1cm가 n번」뿐이라 나머지 답은 덜 쓴 틀부터 — 마구 고르면 「n번이면?」이 판을 채움(화면 확인)
    pool.sort(function (x, y) { return y - x; });
    for (i = 0; i < pool.length; i++) {
      ans = pool[i];
      tpls = ['times'];
      if (ans <= 9) tpls.push('add');
      if (ans <= 8) { tpls.push('ruler'); tpls.push('sub'); }
      least = Math.min.apply(null, tpls.map(function (t) { return used[t]; }));
      tpl = pickOne(tpls.filter(function (t) { return used[t] === least; }), r);
      used[tpl] += 1;
      if (tpl === 'times') {
        call = '1cm가 ' + ans + '번이면?';
      } else if (tpl === 'ruler') {
        a = randInt(1, Math.min(5, 9 - ans), r); b = a + ans;
        call = '눈금 ' + a + '부터 ' + b + '까지는?';
      } else if (tpl === 'add') {
        a = randInt(1, ans - 1, r); b = ans - a;
        call = josa(fmt(a), 'gwa') + ' ' + fmt(b) + '를 이으면?';
      } else {
        a = randInt(ans + 1, 9, r); b = a - ans;
        call = fmt(a) + '에서 ' + fmt(b) + '를 자르면?';
      }
      out.push({ kind: 'bingo-' + tpl, call: call, speak: speakText(call), answerText: fmt(ans) });
    }
    return shuffle(out, r);
  }

  global.LengthCmCore = {
    ITEMS: ITEMS, UNITS: UNITS, THINGS: THINGS, RULER_FACTS: RULER_FACTS,
    LAB_KINDS: LAB_KINDS, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum, speakText: speakText,
    fmt: fmt, fmtAbout: fmtAbout, rulerMax: rulerMax,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound,
    makeBugOrder: makeBugOrder, bugPress: bugPress, bugFeedback: bugFeedback, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.LengthCmCore;
})(typeof window !== 'undefined' ? window : globalThis);
