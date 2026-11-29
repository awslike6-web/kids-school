// 초등 3학년 1학기 '4. 곱셈' 두 자리 × 한 자리 순수 계산 (MulOneCore, docs/math_3-1_mul_spec.md)
(function (global) {
  'use strict';

  var TIMES = '\u00D7';
  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['tens-x-pic', 'tens-x', 'tens-x-big'],
    2: ['no-carry', 'no-carry', 'no-carry'],
    3: ['carry-tens', 'carry-tens', 'carry-tens'],
    4: ['carry-ones', 'carry-ones', 'carry-ones'],
    5: ['carry-both', 'carry-both', 'carry-both'],
    6: ['story', 'story', 'story']
  };

  var KIND_ORDER = (function () {
    var out = [];
    var seen = {};
    var lab, list, i, item;
    for (lab = 1; lab <= 6; lab++) {
      list = LAB_KINDS[lab];
      for (i = 0; i < list.length; i++) {
        item = list[i];
        if (!seen[item]) {
          seen[item] = true;
          out.push(item);
        }
      }
    }
    return out;
  })();

  var BINGO_KINDS = [
    'tens-x', 'no-carry', 'carry-tens', 'carry-ones', 'carry-both'
  ];

  var STORY_CALC_KINDS = [
    'no-carry', 'carry-tens', 'carry-ones', 'carry-both'
  ];

  var HINTS = {
    'place-slip': '일의 자리 곱은 일의 자리에',
    'drop-zero': '몇십은 0을 붙여요',
    'extra-zero': '0은 하나만 붙여요',
    'table-slip': '곱셈구구를 다시 봐요',
    'ones-only': '십의 자리도 곱해요',
    'drop-hundreds': '십의 자리 곱을 다 써요',
    'no-carry': '올린 수를 더해요',
    'write-both': '올림은 위에 작게 써요',
    'carry-first': '먼저 곱하고 올림을 더해요',
    'add-instead': '몇씩 몇 묶음은 곱해요'
  };

  var NATIVE_COUNTS = {
    2: '두', 3: '세', 4: '네', 5: '다섯',
    6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉'
  };

  var STORIES = [
    {
      id: 'box',
      unit: '개',
      item: '사과',
      count: '상자',
      fact: function (a) { return '사과가 한 상자에 ' + a + '개씩 있어요'; },
      question: function (bWord) { return bWord + ' 상자에는 모두 몇 개일까요?'; }
    },
    {
      id: 'bag',
      unit: '개',
      item: '사탕',
      count: '봉지',
      fact: function (a) { return '사탕이 한 봉지에 ' + a + '개씩 있어요'; },
      question: function (bWord) { return bWord + ' 봉지에는 모두 몇 개일까요?'; }
    },
    {
      id: 'basket',
      unit: '개',
      item: '귤',
      count: '바구니',
      fact: function (a) { return '귤이 한 바구니에 ' + a + '개씩 있어요'; },
      question: function (bWord) { return bWord + ' 바구니에는 모두 몇 개일까요?'; }
    },
    {
      id: 'row',
      unit: '개',
      item: '의자',
      count: '줄',
      fact: function (a) { return '의자가 한 줄에 ' + a + '개씩 있어요'; },
      question: function (bWord) { return bWord + ' 줄에는 모두 몇 개일까요?'; }
    },
    {
      id: 'pack',
      unit: '장',
      item: '색종이',
      count: '묶음',
      fact: function (a) { return '색종이가 한 묶음에 ' + a + '장씩 있어요'; },
      question: function (bWord) { return bWord + ' 묶음에는 모두 몇 장일까요?'; }
    },
    {
      id: 'shelf',
      unit: '권',
      item: '책',
      count: '책꽂이 한 칸',
      fact: function (a) { return '책이 책꽂이 한 칸에 ' + a + '권씩 있어요'; },
      question: function (bWord) { return bWord + ' 칸에는 모두 몇 권일까요?'; }
    }
  ];

  var fallbackState = 135792468;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }

  function pickRng(rng) {
    return typeof rng === 'function' ? rng : fallbackRng;
  }

  function randInt(lo, hi, rng) {
    var r = pickRng(rng)();
    if (r < 0) r = 0;
    if (r >= 1) r = 0.999999999999;
    return lo + Math.floor(r * (hi - lo + 1));
  }

  function digits(n) {
    var v = Math.abs(n | 0);
    return {
      th: Math.floor(v / 1000) % 10,
      h: Math.floor(v / 100) % 10,
      t: Math.floor(v / 10) % 10,
      o: v % 10
    };
  }

  function josaNum(n, pair) {
    var ones = Math.abs(n | 0) % 10;
    var hasBatchim = ones === 0 || ones === 1 || ones === 3 || ones === 6 || ones === 7 || ones === 8;
    if (pair === 'iga') return hasBatchim ? '이' : '가';
    if (pair === 'eul') return hasBatchim ? '을' : '를';
    return hasBatchim ? '은' : '는';
  }

  function nativeCount(n) {
    return NATIVE_COUNTS[n] || String(n);
  }

  function makeCalc(kind, a, b) {
    var ans = a * b;
    return { kind: kind, a: a, b: b, answer: ans, answerText: String(ans) };
  }

  function makeStory(s, calcKind, a, b) {
    var ans = a * b;
    return {
      kind: 'story',
      calcKind: calcKind,
      a: a,
      b: b,
      answer: ans,
      story: s.id,
      fact: s.fact(a),
      question: s.question(nativeCount(b)),
      answerText: ans + s.unit
    };
  }

  function fallbackProblem(kind) {
    switch (kind) {
      case 'tens-x-pic': return makeCalc(kind, 30, 2);
      case 'tens-x': return makeCalc(kind, 30, 2);
      case 'tens-x-big': return makeCalc(kind, 70, 4);
      case 'no-carry': return makeCalc(kind, 32, 3);
      case 'carry-tens': return makeCalc(kind, 42, 3);
      case 'carry-ones': return makeCalc(kind, 16, 4);
      case 'carry-both': return makeCalc(kind, 47, 6);
      case 'story': return makeStory(STORIES[0], 'no-carry', 32, 3);
      default: return makeCalc('no-carry', 32, 3);
    }
  }

  // 곱하는 수가 5 이상이면 십·일의 자리가 1뿐인 수(11, 41 등)만 남는 종류는 2~4를 더 자주 (outOf번 중 outOf − 1번)
  function smallB(r, outOf) {
    return randInt(1, outOf || 4, r) < (outOf || 4) ? randInt(2, 4, r) : randInt(5, 9, r);
  }

  function tryProblem(kind, r) {
    var at, ao, a, b, carry, maxAt, minAt, calcKind, base, s;
    if (kind === 'tens-x-pic') {
      b = randInt(2, 4, r);
      at = randInt(1, Math.floor(9 / b), r);
      a = at * 10;
      return (at * b <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'tens-x') {
      b = smallB(r);
      at = randInt(1, Math.floor(9 / b), r);
      a = at * 10;
      return (at * b <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'tens-x-big') {
      b = randInt(2, 9, r);
      at = randInt(Math.floor(9 / b) + 1, 9, r);
      a = at * 10;
      return (at * b >= 10) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'no-carry') {
      b = smallB(r, 10);
      ao = randInt(1, Math.floor(9 / b), r);
      at = randInt(1, Math.floor(9 / b), r);
      a = at * 10 + ao;
      return (ao !== 0 && ao * b <= 9 && at * b <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'carry-tens') {
      b = smallB(r);
      ao = randInt(1, Math.floor(9 / b), r);
      at = randInt(Math.floor(9 / b) + 1, 9, r);
      a = at * 10 + ao;
      return (ao !== 0 && ao * b <= 9 && at * b >= 10) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'carry-ones') {
      b = randInt(2, 8, r);
      ao = randInt(Math.floor(9 / b) + 1, 9, r);
      carry = Math.floor((ao * b) / 10);
      maxAt = Math.floor((9 - carry) / b);
      if (maxAt < 1) return null;
      at = randInt(1, maxAt, r);
      a = at * 10 + ao;
      return (ao * b >= 10 && at * b + carry <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'carry-both') {
      b = randInt(2, 9, r);
      ao = randInt(Math.floor(9 / b) + 1, 9, r);
      carry = Math.floor((ao * b) / 10);
      minAt = Math.max(1, Math.floor((9 - carry) / b) + 1);
      if (minAt > 9) return null;
      at = randInt(minAt, 9, r);
      a = at * 10 + ao;
      return (ao * b >= 10 && at * b + carry >= 10) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'story') {
      calcKind = STORY_CALC_KINDS[randInt(0, STORY_CALC_KINDS.length - 1, r)];
      base = makeProblem(calcKind, r);
      s = STORIES[randInt(0, STORIES.length - 1, r)];
      return makeStory(s, base.kind, base.a, base.b);
    }
    return null;
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng);
    var i, p;
    for (i = 0; i < MAX_TRIES; i++) {
      p = tryProblem(kind, r);
      if (p) return p;
    }
    return fallbackProblem(kind);
  }

  function exprText(p) {
    return p.a + ' ' + TIMES + ' ' + p.b;
  }

  function speakText(p) {
    var s = p.kind === 'story'
      ? p.fact + '. ' + p.question
      : exprText(p).replace(/\u00D7/g, '곱하기');
    s = s.replace(/\u00D7/g, ' 곱하기 ').replace(/[=\u25A1]/g, '');
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function onesOnlyVal(at, ao, b) {
    return at * 10 + ao * b;
  }

  function dropHundredsVal(at, ao, b, ans) {
    var rem = ans % 100;
    return rem < 10 ? onesOnlyVal(at, ao, b) : rem;
  }

  function noCarryVal(at, ao, b) {
    return (at * b) * 10 + (ao * b) % 10;
  }

  function writeBothVal(at, ao, b) {
    return Number(String(at * b) + String(ao * b));
  }

  function carryFirstVal(at, ao, b) {
    var carry = Math.floor((ao * b) / 10);
    return ((at + carry) * b) * 10 + (ao * b) % 10;
  }

  function calcMainMistake(calcKind, at, ao, b, ans) {
    if (calcKind === 'no-carry') {
      return { value: onesOnlyVal(at, ao, b), mistake: 'ones-only' };
    }
    if (calcKind === 'carry-tens') {
      return { value: dropHundredsVal(at, ao, b, ans), mistake: 'drop-hundreds' };
    }
    return { value: noCarryVal(at, ao, b), mistake: 'no-carry' };
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng);
    var sameSide = randInt(0, 1, r) === 0;
    var out = [];
    var used = {};
    used[p.answerText] = true;

    var da = digits(p.a);
    var at = da.t;
    var ao = da.o;
    var b = p.b;
    var ans = p.answer;
    var suffix = p.kind === 'story' ? p.answerText.slice(String(ans).length) : '';

    function pushChoice(value, mistake) {
      if (out.length >= 2) return;
      if (typeof value !== 'number' || isNaN(value) || value < 1) return;
      var t = String(value) + suffix;
      if (used[t]) return;
      used[t] = true;
      out.push({ value: value, text: t, mistake: mistake });
    }

    var k = p.kind;
    var fallbackDir = 1;
    var slip, rep, hasOnesCarry;

    if (k === 'tens-x' || k === 'tens-x-pic' || k === 'tens-x-big') {
      pushChoice(at * b, 'drop-zero');
      if (sameSide) {
        slip = (at * b - b) * 10;
        pushChoice(slip <= 0 ? (at * b + b) * 10 : slip, 'table-slip');
      } else {
        pushChoice(ans * 10, 'extra-zero');
      }
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'no-carry') {
      pushChoice(onesOnlyVal(at, ao, b), 'ones-only');
      if (sameSide) pushChoice(ans - 10, 'table-slip');
      else pushChoice(ans + 10, 'table-slip');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'carry-tens') {
      pushChoice(dropHundredsVal(at, ao, b, ans), 'drop-hundreds');
      if (sameSide) pushChoice(ans - b, 'table-slip');
      else pushChoice(ans + 100, 'table-slip');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'carry-ones') {
      pushChoice(noCarryVal(at, ao, b), 'no-carry');
      if (sameSide) pushChoice(ans - b, 'table-slip');
      else pushChoice(writeBothVal(at, ao, b), 'write-both');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'carry-both') {
      pushChoice(noCarryVal(at, ao, b), 'no-carry');
      if (sameSide) pushChoice(ans - 10, 'table-slip');
      else pushChoice(carryFirstVal(at, ao, b), 'carry-first');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'story') {
      pushChoice(p.a + b, 'add-instead');
      if (sameSide) {
        rep = calcMainMistake(p.calcKind, at, ao, b, ans);
        pushChoice(rep.value, rep.mistake);
      } else {
        hasOnesCarry = p.calcKind === 'carry-ones' || p.calcKind === 'carry-both';
        if (hasOnesCarry) pushChoice(carryFirstVal(at, ao, b), 'carry-first');
        else pushChoice(ans + 10, 'table-slip');
      }
      fallbackDir = sameSide ? -1 : 1;
    }

    var d;
    for (d = 1; d <= 9 && out.length < 2; d++) {
      pushChoice(ans + fallbackDir * d * 10, 'table-slip');
      if (out.length < 2) pushChoice(ans - fallbackDir * d * 10, 'table-slip');
    }
    for (d = 1; out.length < 2; d++) {
      pushChoice(ans + fallbackDir * d, 'table-slip');
      if (out.length < 2) pushChoice(ans - fallbackDir * d, 'table-slip');
    }
    return out;
  }

  function hintFor(mistake) {
    return HINTS[mistake] || '다시 계산해 봐요';
  }

  function problemKey(p) {
    return p.kind + '|' + exprText(p);
  }

  function makeUniqueProblem(kind, seenExpr, seenStory, r) {
    var i, p, expr;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r);
      expr = exprText(p);
      if (!seenExpr[expr] && (kind !== 'story' || !seenStory[p.story])) {
        seenExpr[expr] = true;
        if (kind === 'story') seenStory[p.story] = true;
        return p;
      }
    }
    p = makeProblem(kind, r);
    seenExpr[exprText(p)] = true;
    if (kind === 'story') seenStory[p.story] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng);
    var kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    var out = [];
    var seenExpr = {};
    var seenStory = {};
    var i, slot, kind, p;
    for (i = 0; i < kinds.length; i++) {
      slot = kinds[i];
      kind = typeof slot === 'string' ? slot : slot[randInt(0, slot.length - 1, r)];
      p = makeUniqueProblem(kind, seenExpr, seenStory, r);
      p.mode = (lab === 1 || lab === 6) ? 'pick' : (i < 2 ? 'column' : 'pick');
      out.push(p);
    }
    return out;
  }

  function makeBingo(rng) {
    var r = pickRng(rng);
    var out = [];
    var usedAns = {};
    var i, t, kind, p, cand;
    for (i = 0; i < 9; i++) {
      p = null;
      for (t = 0; t < MAX_TRIES; t++) {
        kind = BINGO_KINDS[randInt(0, BINGO_KINDS.length - 1, r)];
        cand = makeProblem(kind, r);
        if (!usedAns[cand.answerText]) {
          p = cand;
          break;
        }
      }
      if (!p) {
        for (t = 0; t < BINGO_KINDS.length && !p; t++) {
          cand = makeProblem(BINGO_KINDS[t], r);
          if (!usedAns[cand.answerText]) {
            p = cand;
          }
        }
      }
      if (!p) p = makeProblem(BINGO_KINDS[i % BINGO_KINDS.length], r);
      usedAns[p.answerText] = true;
      p.call = exprText(p);
      p.speak = speakText(p);
      out.push(p);
    }
    return out;
  }

  global.MulOneCore = {
    TIMES: TIMES,
    LAB_KINDS: LAB_KINDS,
    KIND_ORDER: KIND_ORDER,
    BINGO_KINDS: BINGO_KINDS,
    HINTS: HINTS,
    STORIES: STORIES,
    randInt: randInt,
    digits: digits,
    josaNum: josaNum,
    nativeCount: nativeCount,
    makeProblem: makeProblem,
    exprText: exprText,
    speakText: speakText,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound,
    makeBingo: makeBingo
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.MulOneCore;
})(typeof window !== 'undefined' ? window : globalThis);
