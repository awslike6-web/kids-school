// 초등 3학년 2학기 '1. 곱셈' 세 자리 × 한 자리·두 자리 × 두 자리 순수 계산 (MulBigCore, docs/math_3-2_mul_spec.md)
(function (global) {
  'use strict';

  var TIMES = '\u00D7';
  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['h-none', 'h-carry-o', 'h-carry-t'],
    2: ['h-carry-two', 'h-carry-th', 'h-carry-all'],
    3: ['tens-tens', 'two-tens', 'two-tens-big'],
    4: ['one-two', 'one-two', 'one-two'],
    5: ['two-two', 'two-two', 'two-two'],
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
    'h-carry-o', 'h-carry-two', 'tens-tens', 'one-two', 'two-two'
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
    'add-instead': '몇씩 몇 묶음은 곱해요',
    'no-shift': '십의 자리 곱은 한 칸 왼쪽',
    'over-carry': '10이 안 되면 올리지 않아요',
    'no-thousand': '천의 자리를 꼭 써요',
    'one-less': '묶음 수만큼 곱해요',
    'add-slip': '자리를 맞춰 다시 더해요'
  };

  var NATIVE_COUNTS = {
    2: '두', 3: '세', 4: '네', 5: '다섯',
    6: '여섯', 7: '일곱', 8: '여덟', 9: '아홉'
  };

  var STORIES_BIG = [
    {
      id: 'notebook',
      unit: '원',
      fact: function (a) { return '공책 한 권은 ' + a + '원이에요'; },
      question: function (bWord) { return bWord + ' 권은 모두 몇 원일까요?'; }
    },
    {
      id: 'track',
      unit: 'm',
      fact: function (a) { return '운동장 한 바퀴는 ' + a + 'm예요'; },
      question: function (bWord) { return bWord + ' 바퀴는 몇 m일까요?'; }
    },
    {
      id: 'rope',
      unit: '회',
      fact: function (a) { return '줄넘기를 하루에 ' + a + '회씩 해요'; },
      question: function (bWord) { return bWord + ' 날 동안 모두 몇 회일까요?'; }
    }
  ];

  var STORIES_TWO = [
    {
      id: 'class',
      unit: '명',
      fact: function (a) { return '한 반에 학생이 ' + a + '명씩 있어요'; },
      question: function (b) { return b + '반은 모두 몇 명일까요?'; }
    },
    {
      id: 'book',
      unit: '쪽',
      fact: function (a) { return '책을 하루에 ' + a + '쪽씩 읽어요'; },
      question: function (b) { return b + '일 동안 모두 몇 쪽일까요?'; }
    },
    {
      id: 'paper',
      unit: '장',
      fact: function (a) { return '색종이가 한 묶음에 ' + a + '장씩 있어요'; },
      question: function (b) { return b + '묶음은 모두 몇 장일까요?'; }
    }
  ];

  var fallbackState = 246813579;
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

  function noCarryValue(a, b) {
    var n = Math.abs(a | 0);
    var place = 1;
    var res = 0;
    var d, prod;
    if (n === 0) return 0;
    while (n > 0) {
      d = n % 10;
      n = Math.floor(n / 10);
      prod = d * b;
      res += (n === 0 ? prod : prod % 10) * place;
      place *= 10;
    }
    return res;
  }

  function carryFirstValue(a, b) {
    var n = Math.abs(a | 0);
    var place = 1;
    var res = 0;
    var c = 0;
    var d, v;
    if (n === 0) return 0;
    while (n > 0) {
      d = n % 10;
      n = Math.floor(n / 10);
      v = (d + c) * b;
      if (n === 0) {
        res += v * place;
      } else {
        res += (v % 10) * place;
        c = Math.floor(v / 10);
      }
      place *= 10;
    }
    return res;
  }

  function makeCalc(kind, a, b) {
    var ans = a * b;
    return { kind: kind, a: a, b: b, answer: ans, answerText: String(ans) };
  }

  function makeStory(s, calcKind, a, b, useNative) {
    var ans = a * b;
    var bLabel = useNative ? nativeCount(b) : b;
    return {
      kind: 'story',
      calcKind: calcKind,
      a: a,
      b: b,
      answer: ans,
      story: s.id,
      fact: s.fact(a),
      question: s.question(bLabel),
      answerText: ans + s.unit
    };
  }

  function fallbackProblem(kind) {
    switch (kind) {
      case 'h-none': return makeCalc(kind, 213, 3);
      case 'h-carry-o': return makeCalc(kind, 216, 3);
      case 'h-carry-t': return makeCalc(kind, 241, 3);
      case 'h-carry-two': return makeCalc(kind, 157, 4);
      case 'h-carry-th': return makeCalc(kind, 423, 3);
      case 'h-carry-all': return makeCalc(kind, 376, 5);
      case 'tens-tens': return makeCalc(kind, 30, 20);
      case 'two-tens': return makeCalc(kind, 23, 30);
      case 'two-tens-big': return makeCalc(kind, 47, 60);
      case 'one-two': return makeCalc(kind, 6, 24);
      case 'two-two': return makeCalc(kind, 24, 36);
      case 'story': return makeStory(STORIES_BIG[0], 'h-carry-o', 216, 3, true);
      default: return makeCalc('h-none', 213, 3);
    }
  }

  // 곱하는 수가 5 이상이면 자리 수가 작게만 남는 종류는 2~4를 더 자주 뽑음
  function smallB(r, outOf) {
    return randInt(1, outOf || 4, r) < (outOf || 4) ? randInt(2, 4, r) : randInt(5, 9, r);
  }

  function tryProblem(kind, r, opts) {
    var ah, at, ao, a, b, bt, c1, c2, maxD, maxAt, minAt, maxAh, minAh;
    var maxA, minA, maxB, useBig, calcKind, base, s;

    if (kind === 'h-none') {
      b = smallB(r, 10);
      maxD = Math.floor(9 / b);
      ah = randInt(1, maxD, r);
      at = randInt(0, maxD, r);
      ao = randInt(0, maxD, r);
      a = ah * 100 + at * 10 + ao;
      return (a % 100 !== 0 && ao * b <= 9 && at * b <= 9 && ah * b <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'h-carry-o') {
      b = smallB(r);
      ao = randInt(Math.floor(9 / b) + 1, 9, r);
      c1 = Math.floor((ao * b) / 10);
      maxAt = Math.floor((9 - c1) / b);
      if (maxAt < 0) return null;
      at = randInt(0, maxAt, r);
      maxAh = Math.floor(9 / b);
      if (maxAh < 1) return null;
      ah = randInt(1, maxAh, r);
      a = ah * 100 + at * 10 + ao;
      return (a % 100 !== 0 && ao * b >= 10 && at * b + c1 <= 9 && ah * b <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'h-carry-t') {
      b = smallB(r);
      ao = randInt(0, Math.floor(9 / b), r);
      at = randInt(Math.floor(9 / b) + 1, 9, r);
      c2 = Math.floor((at * b) / 10);
      maxAh = Math.floor((9 - c2) / b);
      if (maxAh < 1) return null;
      ah = randInt(1, maxAh, r);
      a = ah * 100 + at * 10 + ao;
      return (a % 100 !== 0 && ao * b <= 9 && at * b >= 10 && ah * b + c2 <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'h-carry-two') {
      b = smallB(r);
      ao = randInt(Math.floor(9 / b) + 1, 9, r);
      c1 = Math.floor((ao * b) / 10);
      minAt = Math.max(0, Math.floor((9 - c1) / b) + 1);
      if (minAt > 9) return null;
      at = randInt(minAt, 9, r);
      c2 = Math.floor((at * b + c1) / 10);
      maxAh = Math.floor((9 - c2) / b);
      if (maxAh < 1) return null;
      ah = randInt(1, maxAh, r);
      a = ah * 100 + at * 10 + ao;
      return (a % 100 !== 0 && ao * b >= 10 && at * b + c1 >= 10 && ah * b + c2 <= 9) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'h-carry-th') {
      b = smallB(r);
      maxD = Math.floor(9 / b);
      ao = randInt(0, maxD, r);
      at = randInt(0, maxD, r);
      minAh = Math.max(1, maxD + 1);
      if (minAh > 9) return null;
      ah = randInt(minAh, 9, r);
      a = ah * 100 + at * 10 + ao;
      return (a % 100 !== 0 && ao * b <= 9 && at * b <= 9 && ah * b >= 10) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'h-carry-all') {
      b = randInt(2, 9, r);
      ao = randInt(Math.floor(9 / b) + 1, 9, r);
      c1 = Math.floor((ao * b) / 10);
      minAt = Math.max(0, Math.floor((9 - c1) / b) + 1);
      if (minAt > 9) return null;
      at = randInt(minAt, 9, r);
      c2 = Math.floor((at * b + c1) / 10);
      minAh = Math.max(1, Math.floor((9 - c2) / b) + 1);
      if (minAh > 9) return null;
      ah = randInt(minAh, 9, r);
      a = ah * 100 + at * 10 + ao;
      return (a % 100 !== 0 && ao * b >= 10 && at * b + c1 >= 10 && ah * b + c2 >= 10) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'tens-tens') {
      at = randInt(2, 9, r);
      bt = randInt(2, 9, r);
      return makeCalc(kind, at * 10, bt * 10);
    }
    if (kind === 'two-tens') {
      bt = smallB(r);
      maxA = Math.floor(99 / bt);
      if (maxA < 11) return null;
      a = randInt(11, maxA, r);
      return (a % 10 !== 0 && a * bt <= 99) ? makeCalc(kind, a, bt * 10) : null;
    }
    if (kind === 'two-tens-big') {
      bt = randInt(2, 9, r);
      minA = Math.max(11, Math.floor(99 / bt) + 1);
      a = randInt(minA, 99, r);
      return (a % 10 !== 0 && a * bt >= 100) ? makeCalc(kind, a, bt * 10) : null;
    }
    if (kind === 'one-two') {
      a = randInt(2, 9, r);
      b = randInt(11, 99, r);
      return (b % 10 !== 0) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'two-two') {
      maxA = (opts && opts.small) ? 39 : 99;
      maxB = (opts && opts.small) ? 29 : 99;
      a = randInt(11, maxA, r);
      b = randInt(11, maxB, r);
      return (a % 10 !== 0 && b % 10 !== 0) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'story') {
      useBig = randInt(0, 1, r) === 0;
      if (useBig) {
        calcKind = randInt(0, 1, r) === 0 ? 'h-carry-o' : 'h-carry-two';
        base = makeProblem(calcKind, r);
        s = STORIES_BIG[randInt(0, STORIES_BIG.length - 1, r)];
        return makeStory(s, base.kind, base.a, base.b, true);
      }
      base = makeProblem('two-two', r, { small: true });
      s = STORIES_TWO[randInt(0, STORIES_TWO.length - 1, r)];
      return makeStory(s, base.kind, base.a, base.b, false);
    }
    return null;
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng);
    var i, p;
    for (i = 0; i < MAX_TRIES; i++) {
      p = tryProblem(kind, r, opts);
      if (p) return p;
    }
    return fallbackProblem(kind);
  }

  function exprText(p) {
    return p.a + ' ' + TIMES + ' ' + p.b;
  }

  function speakText(p) {
    var s;
    if (p.kind === 'story') {
      s = p.fact + '. ' + p.question;
      s = s.replace(/\u00D7/g, ' 곱하기 ').replace(/[=\u2460\u2461:+\u25A1]/g, '');
    } else {
      s = exprText(p).replace(/\s*\u00D7\s*/g, ' 곱하기 ').replace(/[=\u2460\u2461:?+\u25A1]/g, '');
    }
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function boardSpeak(p, slot) {
    var b1 = p.b % 10;
    var b2 = Math.floor(p.b / 10);
    if (slot === 'ones') return '일의 자리 곱, ' + p.a + ' 곱하기 ' + b1;
    if (slot === 'tens') return '십의 자리 곱, ' + p.a + ' 곱하기 ' + b2 + '0';
    return '두 줄을 더해요, ' + (p.a * b1) + ' 더하기 ' + (p.a * b2 * 10);
  }

  function noShiftVal(a, b) {
    return a * (b % 10) + a * Math.floor(b / 10);
  }

  function sameLen(x, y) {
    return String(x).length === String(y).length;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng);
    var sameSide = randInt(0, 1, r) === 0;
    var out = [];
    var used = {};
    used[p.answerText] = true;

    var a = p.a;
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
    var fallbackDir = sameSide ? -1 : 1;
    var cf, rem, slip, isTwo;

    if (k === 'h-none') {
      pushChoice(ans + 10, 'over-carry');
      if (sameSide) pushChoice(ans + 100, 'over-carry');
      else pushChoice(ans - b, 'table-slip');
      fallbackDir = sameSide ? 1 : -1;
    } else if (k === 'h-carry-o' || k === 'h-carry-t' || k === 'h-carry-two' || k === 'h-carry-all') {
      pushChoice(noCarryValue(a, b), 'no-carry');
      if (sameSide) {
        pushChoice(ans - b, 'table-slip');
      } else {
        cf = carryFirstValue(a, b);
        if (cf !== ans && sameLen(cf, ans)) pushChoice(cf, 'carry-first');
        else pushChoice(ans + 100, 'table-slip');
      }
    } else if (k === 'h-carry-th') {
      rem = ans % 1000;
      pushChoice(rem < 100 ? ans - 100 : rem, 'no-thousand');
      if (sameSide) pushChoice(ans - b, 'table-slip');
      else pushChoice(ans + 100, 'table-slip');
    } else if (k === 'tens-tens' || k === 'two-tens' || k === 'two-tens-big') {
      if (sameSide) {
        pushChoice(Math.floor(ans / 10), 'drop-zero');
        slip = k === 'tens-tens' ? (Math.floor(a / 10) - 1) * 10 * b : ans - b;
        pushChoice(slip, 'table-slip');
      } else {
        pushChoice(ans * 10, 'extra-zero');
        slip = k === 'tens-tens' ? (Math.floor(a / 10) + 1) * 10 * b : ans + b;
        pushChoice(slip, 'table-slip');
      }
    } else if (k === 'one-two' || k === 'two-two') {
      pushChoice(noShiftVal(a, b), 'no-shift');
      if (sameSide) pushChoice(ans - a, 'table-slip');
      else pushChoice(ans + a * 10, 'table-slip');
    } else if (k === 'story') {
      isTwo = p.calcKind === 'two-two';
      if (isTwo) pushChoice(noShiftVal(a, b), 'no-shift');
      else pushChoice(noCarryValue(a, b), 'no-carry');
      if (sameSide) {
        pushChoice(ans - a, 'one-less');
      } else if (isTwo) {
        pushChoice(ans + a * 10, 'table-slip');
      } else {
        cf = carryFirstValue(a, b);
        if (cf !== ans && sameLen(cf, ans)) pushChoice(cf, 'carry-first');
        else pushChoice(ans + 100, 'table-slip');
      }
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

  function slotChoices(p, slot, rng) {
    var r = pickRng(rng);
    var a = p.a;
    var b1 = p.b % 10;
    var b2 = Math.floor(p.b / 10);
    var out = [];
    var used = {};
    var ans, dir, dir2, d;

    function pushSlot(val) {
      if (out.length >= 3) return;
      if (typeof val !== 'number' || isNaN(val) || val < 1) return;
      var t = String(val);
      if (used[t]) return;
      used[t] = true;
      out.push(t);
    }

    if (slot === 'ones') {
      ans = a * b1;
      pushSlot(ans);
      dir = b1 === 1 ? 1 : (randInt(0, 1, r) === 0 ? 1 : -1);
      pushSlot(a * (b1 + dir));
      dir2 = ans > 10 ? (randInt(0, 1, r) === 0 ? 1 : -1) : 1;
      pushSlot(ans + dir2 * 10);
    } else if (slot === 'tens') {
      ans = a * b2 * 10;
      pushSlot(ans);
      pushSlot(a * b2);
      dir = b2 === 1 ? 1 : (randInt(0, 1, r) === 0 ? 1 : -1);
      pushSlot(ans + dir * a * 10);
    } else {
      ans = p.answer;
      pushSlot(ans);
      dir = randInt(0, 1, r) === 0 ? 1 : -1;
      pushSlot(ans + dir * 100);
      pushSlot(ans - dir * 10);
    }

    for (d = 1; out.length < 3; d++) {
      pushSlot(ans + d);
      if (out.length < 3) pushSlot(ans - d);
    }
    return out;
  }

  function hintFor(mistake) {
    return HINTS[mistake] || '다시 계산해 봐요';
  }

  function makeUniqueProblem(kind, opts, seenExpr, seenStory, r) {
    var i, p, expr;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, opts);
      expr = exprText(p);
      if (!seenExpr[expr] && (kind !== 'story' || !seenStory[p.story])) {
        seenExpr[expr] = true;
        if (kind === 'story') seenStory[p.story] = true;
        return p;
      }
    }
    p = makeProblem(kind, r, opts);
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
    var i, slot, kind, mode, opts, p;
    for (i = 0; i < kinds.length; i++) {
      slot = kinds[i];
      kind = typeof slot === 'string' ? slot : slot[randInt(0, slot.length - 1, r)];
      if (lab === 1 || lab === 2) mode = i < 2 ? 'carry' : 'pick';
      else if (lab === 4 || lab === 5) mode = i < 2 ? 'board' : 'pick';
      else mode = 'pick';
      opts = (kind === 'two-two' && mode === 'pick') ? { small: true } : null;
      p = makeUniqueProblem(kind, opts, seenExpr, seenStory, r);
      p.mode = mode;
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
        cand = makeProblem(kind, r, { small: true });
        if (!usedAns[cand.answerText]) {
          p = cand;
          break;
        }
      }
      if (!p) {
        for (t = 0; t < BINGO_KINDS.length && !p; t++) {
          cand = makeProblem(BINGO_KINDS[t], r, { small: true });
          if (!usedAns[cand.answerText]) p = cand;
        }
      }
      if (!p) p = makeProblem(BINGO_KINDS[i % BINGO_KINDS.length], r, { small: true });
      usedAns[p.answerText] = true;
      p.call = exprText(p);
      p.speak = speakText(p);
      out.push(p);
    }
    return out;
  }

  global.MulBigCore = {
    TIMES: TIMES,
    LAB_KINDS: LAB_KINDS,
    KIND_ORDER: KIND_ORDER,
    BINGO_KINDS: BINGO_KINDS,
    HINTS: HINTS,
    STORIES_BIG: STORIES_BIG,
    STORIES_TWO: STORIES_TWO,
    randInt: randInt,
    digits: digits,
    josaNum: josaNum,
    nativeCount: nativeCount,
    noCarryValue: noCarryValue,
    carryFirstValue: carryFirstValue,
    makeProblem: makeProblem,
    exprText: exprText,
    speakText: speakText,
    boardSpeak: boardSpeak,
    wrongChoices: wrongChoices,
    slotChoices: slotChoices,
    hintFor: hintFor,
    makeRound: makeRound,
    makeBingo: makeBingo
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.MulBigCore;
})(typeof window !== 'undefined' ? window : globalThis);
