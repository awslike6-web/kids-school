// 초등 3학년 2학기 '2. 나눗셈' 순수 계산 (DivOneCore, docs/math_3-2_div_spec.md)
(function (global) {
  'use strict';

  var DIV = '\u00F7';
  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['tens-div', 'tens-div', 'tens-div-carry'],
    2: ['nn-even', 'nn-even', 'nn-even'],
    3: ['nn-rem', 'nn-rem', 'nn-rem'],
    4: ['nn-carry', 'nn-carry', 'nn-carry-rem'],
    5: ['hhh', 'hhh-rem', ['hhh', 'hhh-rem']],
    6: ['check-value', 'check-find', 'story']
  };

  var KIND_ORDER = (function () {
    var out = [];
    var seen = {};
    var lab, list, i, slot, j, item;
    for (lab = 1; lab <= 6; lab++) {
      list = LAB_KINDS[lab];
      for (i = 0; i < list.length; i++) {
        slot = list[i];
        if (typeof slot === 'string') {
          if (!seen[slot]) {
            seen[slot] = true;
            out.push(slot);
          }
        } else {
          for (j = 0; j < slot.length; j++) {
            item = slot[j];
            if (!seen[item]) {
              seen[item] = true;
              out.push(item);
            }
          }
        }
      }
    }
    return out;
  })();

  var BINGO_KINDS = ['tens-div', 'nn-even', 'nn-carry', 'hhh'];

  var HINTS = {
    'drop-zero': '몇십 ÷ 몇은 0을 붙여요',
    'extra-zero': '0은 하나만 붙여요',
    'table-slip': '곱셈구구를 다시 봐요',
    'no-carry-down': '남은 수를 내려 써요',
    'under-q': '더 나눌 수 있어요',
    'over-q': '곱한 값이 넘지 않게',
    'place-slip': '자리를 맞춰 써요',
    'rem-too-big': '나머지는 나누는 수보다 작게',
    'rem-slip': '곱셈으로 확인해요',
    'q-slip': '곱셈으로 확인해요',
    'check-swap': '나누는 수 × 몫에 나머지를 더해요',
    'check-mix': '나누는 수와 몫을 곱해요'
  };

  var TENS_CARRY_PAIRS = [
    [30, 2], [50, 2], [70, 2], [90, 2],
    [60, 4], [60, 5], [70, 5], [80, 5], [90, 5], [90, 6]
  ];

  var STORIES = [
    {
      id: 'candy',
      unit: '개',
      fact: function (a, b) { return '사탕 ' + a + '개를 ' + b + '명이 똑같이 나눠요'; },
      question: function () { return '한 명에 몇 개씩, 몇 개 남을까요?'; },
      answerText: function (q, r) { return q + '개씩, ' + r + '개 남아요'; }
    },
    {
      id: 'paper',
      unit: '장',
      fact: function (a, b) { return '색종이 ' + a + '장을 ' + b + '모둠이 똑같이 나눠요'; },
      question: function () { return '한 모둠에 몇 장씩, 몇 장 남을까요?'; },
      answerText: function (q, r) { return q + '장씩, ' + r + '장 남아요'; }
    },
    {
      id: 'marble',
      unit: '개',
      fact: function (a, b) { return '구슬 ' + a + '개를 ' + b + '상자에 똑같이 담아요'; },
      question: function () { return '한 상자에 몇 개씩, 몇 개 남을까요?'; },
      answerText: function (q, r) { return q + '개씩, ' + r + '개 남아요'; }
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

  function token(q, r) {
    if (q && typeof q === 'object') {
      r = q.r;
      q = q.q;
    }
    return r ? q + '\u2026' + r : String(q);
  }

  function label(q, r) {
    if (q && typeof q === 'object') {
      r = q.r;
      q = q.q;
    }
    return r ? '몫 ' + q + ', 나머지 ' + r : String(q);
  }

  function longDivide(a, b) {
    var s = String(a);
    var len = s.length;
    var idx = 0;
    var take = 0;
    var stepList = [];

    while (idx < len) {
      take = take * 10 + Number(s.charAt(idx));
      idx += 1;
      if (take >= b) break;
    }

    while (true) {
      var stepQ = Math.floor(take / b);
      var prod = stepQ * b;
      var remain = take - prod;
      var next = null;
      if (idx < len) {
        next = remain * 10 + Number(s.charAt(idx));
        idx += 1;
      }
      stepList.push({ q: stepQ, take: take, product: prod, remain: remain, next: next });
      if (next === null) break;
      take = next;
    }

    return { q: Math.floor(a / b), r: a % b, steps: stepList };
  }

  function steps(p) {
    return longDivide(p.a, p.b).steps;
  }

  function noZeroSteps(a, b) {
    var st = longDivide(a, b).steps;
    var i;
    for (i = 0; i < st.length; i++) {
      if (st[i].q < 1) return false;
    }
    return true;
  }

  function makeCalc(kind, a, b) {
    var q = Math.floor(a / b);
    var r = a % b;
    return {
      kind: kind,
      a: a,
      b: b,
      q: q,
      r: r,
      token: token(q, r),
      answerText: label(q, r),
      bingoAnswer: String(q)
    };
  }

  function makeCheckValue(a, b) {
    var q = Math.floor(a / b);
    var r = a % b;
    var tok = token(q, r);
    return {
      kind: 'check-value',
      a: a,
      b: b,
      q: q,
      r: r,
      token: tok,
      fact: a + ' ' + DIV + ' ' + b + ' = ' + tok,
      question: '이 계산을 확인하는 식은?',
      answerText: b + ' \u00D7 ' + q + ' + ' + r + ' = ' + a,
      bingoAnswer: String(q)
    };
  }

  function makeCheckFind(a, b) {
    var q = Math.floor(a / b);
    var r = a % b;
    return {
      kind: 'check-find',
      a: a,
      b: b,
      q: q,
      r: r,
      token: token(q, r),
      question: a + ' ' + DIV + ' ' + b + '의 몫과 나머지는?',
      answerText: label(q, r),
      bingoAnswer: String(q)
    };
  }

  function makeStoryProblem(s, a, b) {
    var q = Math.floor(a / b);
    var r = a % b;
    return {
      kind: 'story',
      a: a,
      b: b,
      q: q,
      r: r,
      token: token(q, r),
      story: s.id,
      unit: s.unit,
      fact: s.fact(a, b),
      question: s.question(),
      answerText: s.answerText(q, r),
      bingoAnswer: String(q)
    };
  }

  // 나누는 수가 5 이상이면 같은 꼴만 남는 종류는 2~4를 더 자주 뽑음
  function smallB(r, outOf) {
    return randInt(1, outOf || 4, r) < (outOf || 4) ? randInt(2, 4, r) : randInt(5, 9, r);
  }

  function tryProblem(kind, r) {
    var a, b, at, ao, ah, pair, q, base, s;

    if (kind === 'tens-div') {
      b = smallB(r);
      at = b * randInt(1, Math.floor(9 / b), r);
      a = at * 10;
      return (at >= b && at % b === 0 && a % b === 0) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'tens-div-carry') {
      pair = TENS_CARRY_PAIRS[randInt(0, TENS_CARRY_PAIRS.length - 1, r)];
      return makeCalc(kind, pair[0], pair[1]);
    }
    if (kind === 'nn-even') {
      b = randInt(2, 4, r);
      at = b * randInt(1, Math.floor(9 / b), r);
      ao = b * randInt(1, Math.floor(9 / b), r);
      a = at * 10 + ao;
      return makeCalc(kind, a, b);
    }
    if (kind === 'nn-rem') {
      b = randInt(2, 5, r);
      at = b * randInt(1, Math.floor(9 / b), r);
      ao = randInt(b + 1, 9, r);
      if (ao % b === 0) return null;
      a = at * 10 + ao;
      return makeCalc(kind, a, b);
    }
    if (kind === 'nn-carry') {
      b = smallB(r);
      at = randInt(b, 9, r);
      if (at % b === 0) return null;
      ao = randInt(0, 9, r);
      a = at * 10 + ao;
      if (a % b !== 0) return null;
      q = a / b;
      return (q >= 10 && noZeroSteps(a, b)) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'nn-carry-rem') {
      b = smallB(r);
      at = randInt(b, 9, r);
      if (at % b === 0) return null;
      ao = randInt(0, 9, r);
      a = at * 10 + ao;
      if (a % b === 0) return null;
      q = Math.floor(a / b);
      return (q >= 10 && noZeroSteps(a, b)) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'hhh') {
      b = smallB(r);
      ah = randInt(1, 9, r);
      at = randInt(0, 9, r);
      ao = randInt(0, 9, r);
      a = ah * 100 + at * 10 + ao;
      if (a % b !== 0) return null;
      q = a / b;
      return (q >= 10 && noZeroSteps(a, b)) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'hhh-rem') {
      b = smallB(r);
      ah = randInt(1, 9, r);
      at = randInt(0, 9, r);
      ao = randInt(0, 9, r);
      a = ah * 100 + at * 10 + ao;
      if (a % b === 0) return null;
      q = Math.floor(a / b);
      return (q >= 10 && noZeroSteps(a, b)) ? makeCalc(kind, a, b) : null;
    }
    if (kind === 'check-value') {
      base = tryProblem(randInt(0, 1, r) === 0 ? 'nn-carry-rem' : 'nn-rem', r);
      return base ? makeCheckValue(base.a, base.b) : null;
    }
    if (kind === 'check-find') {
      base = tryProblem(randInt(0, 1, r) === 0 ? 'nn-carry-rem' : 'nn-rem', r);
      return base ? makeCheckFind(base.a, base.b) : null;
    }
    if (kind === 'story') {
      base = tryProblem('nn-carry-rem', r);
      if (!base) return null;
      s = STORIES[randInt(0, STORIES.length - 1, r)];
      return makeStoryProblem(s, base.a, base.b);
    }
    return null;
  }

  function fallbackProblem(kind) {
    switch (kind) {
      case 'tens-div': return makeCalc(kind, 60, 3);
      case 'tens-div-carry': return makeCalc(kind, 70, 5);
      case 'nn-even': return makeCalc(kind, 48, 4);
      case 'nn-rem': return makeCalc(kind, 49, 4);
      case 'nn-carry': return makeCalc(kind, 72, 3);
      case 'nn-carry-rem': return makeCalc(kind, 73, 3);
      case 'hhh': return makeCalc(kind, 456, 3);
      case 'hhh-rem': return makeCalc(kind, 457, 3);
      case 'check-value': return makeCheckValue(73, 3);
      case 'check-find': return makeCheckFind(67, 5);
      case 'story': return makeStoryProblem(STORIES[0], 75, 4);
      default: return makeCalc('tens-div', 60, 3);
    }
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
    return p.a + ' ' + DIV + ' ' + p.b;
  }

  function speakText(p) {
    var s;
    if (p.kind === 'check-value' || p.kind === 'check-find' || p.kind === 'story') {
      s = p.fact ? (p.fact + '. ' + p.question) : p.question;
      s = s.replace(/(\d+)\u2026(\d+)/g, '몫 $1, 나머지 $2');
      s = s.replace(/(\d+)\s*=\s*/g, function (_, n) {
        return n + josaNum(Number(n), 'eunneun') + ' ';
      });
      s = s.replace(/\u00F7/g, ' 나누기 ')
        .replace(/\u00D7/g, ' 곱하기 ')
        .replace(/\+/g, ' 더하기 ')
        .replace(/[\u2212\-]/g, ' 빼기 ')
        .replace(/[=\u25A1]/g, '');
    } else {
      s = exprText(p).replace(/\s*\u00F7\s*/g, ' 나누기 ');
    }
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function stepSpeak(p, i) {
    var stList = steps(p);
    var st = stList[i];
    var places = ['백', '십', '일'];
    var place = places[places.length - stList.length + i];
    return '몫의 ' + place + '의 자리, ' + st.take + ' 나누기 ' + p.b;
  }

  function remSpeak(p) {
    var stList = steps(p);
    var last = stList[stList.length - 1];
    return '나머지, ' + last.take + ' 빼기 ' + last.product;
  }

  function findStory(id) {
    var i;
    for (i = 0; i < STORIES.length; i++) {
      if (STORIES[i].id === id) return STORIES[i];
    }
    return STORIES[0];
  }

  function noCarryQuotient(a, b) {
    var d = digits(a);
    if (a >= 100) {
      return Math.floor(d.h / b) * 100 + Math.floor(d.t / b) * 10 + Math.floor(d.o / b);
    }
    return Math.floor(d.t / b) * 10 + Math.floor(d.o / b);
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng);
    var sameSide = randInt(0, 1, r) === 0;
    var out = [];
    var used = {};
    used[p.answerText] = true;

    var a = p.a;
    var b = p.b;
    var q = p.q;
    var rem = p.r;
    var k = p.kind;
    var storyObj = k === 'story' ? findStory(p.story) : null;

    function formatChoice(cq, cr) {
      if (storyObj) return storyObj.answerText(cq, cr);
      return label(cq, cr);
    }

    function pushText(text, mistake, cq, cr) {
      if (out.length >= 2) return;
      if (used[text]) return;
      used[text] = true;
      out.push({ text: text, mistake: mistake, q: cq, r: cr });
    }

    function pushDiv(cq, cr, mistake) {
      if (out.length >= 2) return;
      if (typeof cq !== 'number' || isNaN(cq) || cq < 1) return;
      if (typeof cr !== 'number' || isNaN(cr) || cr < 0) return;
      if (rem > 0 && cr < 1) return;
      if (rem === 0 && cr !== 0) return;
      pushText(formatChoice(cq, cr), mistake, cq, cr);
    }

    var d = digits(a);
    var nq, nr, dir, stepDir, i, rr;

    if (k === 'check-value') {
      pushText(b + ' \u00D7 ' + rem + ' + ' + q + ' = ' + a, 'check-swap', q, rem);
      pushText(q + ' \u00D7 ' + rem + ' + ' + b + ' = ' + a, 'check-mix', q, rem);
      for (i = 1; out.length < 2; i++) {
        pushText(b + ' \u00D7 ' + (q + i) + ' + ' + rem + ' = ' + a, 'q-slip', q + i, rem);
        if (out.length < 2 && q - i >= 1) {
          pushText(b + ' \u00D7 ' + (q - i) + ' + ' + rem + ' = ' + a, 'q-slip', q - i, rem);
        }
      }
      return out;
    }

    if (k === 'tens-div') {
      if (q > 10 && randInt(0, 1, r) === 0) {
        pushDiv(Math.floor(q / 10), 0, 'drop-zero');
        pushDiv(q - 10, 0, 'table-slip');
      } else {
        pushDiv(q * 10, 0, 'extra-zero');
        pushDiv(q + 10, 0, 'table-slip');
      }
    } else if (k === 'tens-div-carry' || k === 'nn-carry') {
      pushDiv(noCarryQuotient(a, b), 0, 'no-carry-down');
      if (sameSide) pushDiv(q - 1, 0, 'under-q');
      else pushDiv(q + 1, 0, 'over-q');
    } else if (k === 'nn-even') {
      dir = randInt(0, 1, r) === 0 ? 10 : -10;
      pushDiv(q + dir > 0 ? q + dir : q + 10, 0, 'place-slip');
      if (sameSide) pushDiv(q - 1, 0, 'under-q');
      else pushDiv(q + 1, 0, 'over-q');
    } else if (k === 'hhh') {
      nq = noCarryQuotient(a, b);
      if (nq !== q && nq >= 1) {
        pushDiv(nq, 0, 'no-carry-down');
      } else {
        dir = randInt(0, 1, r) === 0 ? 10 : -10;
        pushDiv(q + dir > 0 ? q + dir : q + 10, 0, 'place-slip');
      }
      if (sameSide) pushDiv(q - 1, 0, 'under-q');
      else pushDiv(q + 1, 0, 'over-q');
    } else if (k === 'nn-rem') {
      pushDiv(q - 1, rem + b, 'rem-too-big');
      pushDiv(sameSide ? q - 1 : q + 1, rem, 'q-slip');
    } else {
      // nn-carry-rem, hhh-rem, check-find, story
      pushDiv(q - 1, rem + b, 'rem-too-big');
      if (sameSide) {
        nq = noCarryQuotient(a, b);
        nr = d.o % b;
        if (nq >= 1 && nr >= 1 && (nq !== q || nr !== rem)) {
          pushDiv(nq, nr, 'no-carry-down');
        } else {
          pushDiv(q - 1, rem, 'q-slip');
        }
      } else {
        dir = randInt(0, 1, r) === 0 ? 1 : -1;
        pushDiv(q + dir, rem, 'q-slip');
      }
    }

    // 겹치면 채우기: 나머지 종류는 나머지를 a - b * 몫으로 다시 계산하지 않음
    stepDir = sameSide ? -1 : 1;
    for (i = 1; i <= 10 && out.length < 2; i++) {
      pushDiv(q + stepDir * i, rem, rem > 0 ? 'q-slip' : 'table-slip');
      if (out.length < 2) pushDiv(q - stepDir * i, rem, rem > 0 ? 'q-slip' : 'table-slip');
    }
    if (rem > 0) {
      for (rr = 1; rr < b && out.length < 2; rr++) {
        if (rr !== rem) pushDiv(q, rr, 'rem-slip');
      }
    }
    return out;
  }

  function stepChoices(p, i, rng) {
    var st = steps(p)[i];
    var ans = st.q;
    var c2 = ans === 9 ? ans - 2 : ans + 1;
    var c3 = ans === 1 ? ans + 2 : ans - 1;
    return [String(ans), String(c2), String(c3)];
  }

  function remChoices(p, rng) {
    var r = pickRng(rng);
    var ans = p.r;
    var b = p.b;
    var c2 = ans + b;
    var c3, dir;
    if (b <= 2) {
      c3 = ans + 2 * b;
    } else {
      dir = randInt(0, 1, r) === 0 ? 1 : -1;
      c3 = ans + dir;
      if (c3 < 1 || c3 >= b) c3 = ans - dir;
    }
    return [String(ans), String(c2), String(c3)];
  }

  function hintFor(mistake) {
    return HINTS[mistake] || '다시 계산해 봐요';
  }

  function makeUniqueProblem(kind, seenExpr, r) {
    var i, p, expr;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r);
      expr = exprText(p);
      if (!seenExpr[expr]) {
        seenExpr[expr] = true;
        return p;
      }
    }
    p = makeProblem(kind, r);
    seenExpr[exprText(p)] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng);
    var kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    var out = [];
    var seenExpr = {};
    var i, slot, kind, mode, p;
    for (i = 0; i < kinds.length; i++) {
      slot = kinds[i];
      kind = typeof slot === 'string' ? slot : slot[randInt(0, slot.length - 1, r)];
      if (lab === 1) mode = i < 2 ? 'pick' : 'board';
      else if (lab >= 2 && lab <= 5) mode = i < 2 ? 'board' : 'pick';
      else mode = 'pick';
      p = makeUniqueProblem(kind, seenExpr, r);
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
        cand = makeProblem(kind, r);
        if (!usedAns[cand.bingoAnswer]) {
          p = cand;
          break;
        }
      }
      if (!p) {
        for (t = 0; t < BINGO_KINDS.length && !p; t++) {
          cand = makeProblem(BINGO_KINDS[t], r);
          if (!usedAns[cand.bingoAnswer]) p = cand;
        }
      }
      if (!p) p = makeProblem(BINGO_KINDS[i % BINGO_KINDS.length], r);
      usedAns[p.bingoAnswer] = true;
      p.call = exprText(p);
      p.speak = speakText(p);
      out.push(p);
    }
    return out;
  }

  global.DivOneCore = {
    DIV: DIV,
    LAB_KINDS: LAB_KINDS,
    KIND_ORDER: KIND_ORDER,
    BINGO_KINDS: BINGO_KINDS,
    HINTS: HINTS,
    TENS_CARRY_PAIRS: TENS_CARRY_PAIRS,
    STORIES: STORIES,
    randInt: randInt,
    digits: digits,
    josaNum: josaNum,
    token: token,
    label: label,
    exprText: exprText,
    speakText: speakText,
    stepSpeak: stepSpeak,
    remSpeak: remSpeak,
    steps: steps,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    stepChoices: stepChoices,
    remChoices: remChoices,
    hintFor: hintFor,
    makeRound: makeRound,
    makeBingo: makeBingo
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.DivOneCore;
})(typeof window !== 'undefined' ? window : globalThis);
