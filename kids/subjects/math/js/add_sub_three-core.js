// 초등 3학년 1학기 '1. 덧셈과 뺄셈' 세 자리 수 순수 계산 (ThreeDigitCore, docs/math_3-1_addsub_spec.md)
(function (global) {
  'use strict';

  var MINUS = '\u2212';
  var BOX = '\u25A1';
  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['add-none', ['add-one-o', 'add-one-h'], 'add-one-t'],
    2: ['add-two', 'add-two-th', 'add-three'],
    3: ['sub-none', 'sub-one-t', 'sub-one-h'],
    4: ['sub-two', 'sub-zero', 'sub-hundred'],
    5: ['est-add', 'est-sub', 'box-find']
  };

  var KIND_ORDER = (function () {
    var out = [];
    var seen = {};
    var lab, list, i, j, item;
    for (lab = 1; lab <= 5; lab++) {
      list = LAB_KINDS[lab];
      for (i = 0; i < list.length; i++) {
        item = list[i];
        if (typeof item === 'string') {
          if (!seen[item]) {
            seen[item] = true;
            out.push(item);
          }
        } else {
          for (j = 0; j < item.length; j++) {
            if (!seen[item[j]]) {
              seen[item[j]] = true;
              out.push(item[j]);
            }
          }
        }
      }
    }
    return out;
  })();

  var BINGO_KINDS = [
    'add-one-o', 'add-one-t', 'add-two',
    'sub-one-t', 'sub-one-h', 'sub-two', 'sub-zero', 'sub-hundred'
  ];

  var HINTS = {
    'over-carry': '10이 안 되면 올리지 않아요',
    'no-carry': '받아올림한 1을 윗자리에 더해요',
    'lost-carry': '받아올림한 1을 윗자리에 더해요',
    'write-sum': '한 자리에는 숫자 하나만 써요',
    'no-thousand': '백이 10개면 천이 돼요',
    'over-borrow': '받아내림은 모자랄 때만 해요',
    'extra-borrow': '받아내림은 모자랄 때만 해요',
    'reverse-subtract': '위 수에서 아래 수를 빼요',
    'no-borrow-mark': '받아내림한 자리는 1 작아져요',
    'zero-passthrough': '0이면 백의 자리에서 받아내림해요',
    'cut-down': '어느 몇백에 가까운지 봐요',
    'round-slip': '가까운 몇백끼리 계산해요',
    'wrong-op': BOX + '는 반대 셈으로 구해요',
    'off-by-ten': '다시 계산해 봐요',
    'off-by-hundred': '다시 계산해 봐요',
    'off-by-one': '다시 계산해 봐요'
  };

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

  function makeBinary(kind, op, a, b) {
    var ans = op === '+' ? a + b : a - b;
    return { kind: kind, op: op, a: a, b: b, answer: ans, answerText: String(ans) };
  }

  function makeEst(kind, op, a, b, ra, rb) {
    var exact = op === '+' ? a + b : a - b;
    var ans = op === '+' ? ra + rb : ra - rb;
    return {
      kind: kind,
      op: op,
      a: a,
      b: b,
      ra: ra,
      rb: rb,
      exact: exact,
      answer: ans,
      answerText: '약 ' + ans
    };
  }

  function makeBoxFind(form, b, c) {
    var ans = form === 'plus' ? c - b : c + b;
    return { kind: 'box-find', form: form, b: b, c: c, answer: ans, answerText: String(ans) };
  }

  function fallbackProblem(kind) {
    switch (kind) {
      case 'add-none': return makeBinary(kind, '+', 213, 452);
      case 'add-one-o': return makeBinary(kind, '+', 256, 137);
      case 'add-one-h': return makeBinary(kind, '+', 623, 514);
      case 'add-one-t': return makeBinary(kind, '+', 352, 461);
      case 'add-two': return makeBinary(kind, '+', 347, 285);
      case 'add-two-th': return makeBinary(kind, '+', 465, 672);
      case 'add-three': return makeBinary(kind, '+', 785, 426);
      case 'sub-none': return makeBinary(kind, MINUS, 586, 243);
      case 'sub-one-t': return makeBinary(kind, MINUS, 463, 128);
      case 'sub-one-h': return makeBinary(kind, MINUS, 527, 283);
      case 'sub-two': return makeBinary(kind, MINUS, 431, 257);
      case 'sub-zero': return makeBinary(kind, MINUS, 503, 278);
      case 'sub-hundred': return makeBinary(kind, MINUS, 600, 254);
      case 'est-add': return makeEst('est-add', '+', 298, 411, 300, 400);
      case 'est-sub': return makeEst('est-sub', MINUS, 612, 289, 600, 300);
      case 'box-find': return makeBoxFind('plus', 245, 612);
      default: return makeBinary('add-none', '+', 213, 452);
    }
  }

  function buildNum(h, t, o) {
    return h * 100 + t * 10 + o;
  }

  function tryProblem(kind, r) {
    var ah, at, ao, bh, bt, bo, a, b, c, ra, rb, da, db, form;
    if (kind === 'add-none') {
      ao = randInt(0, 9, r); bo = randInt(0, 9 - ao, r);
      at = randInt(0, 9, r); bt = randInt(0, 9 - at, r);
      ah = randInt(1, 8, r); bh = randInt(1, 9 - ah, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo <= 9 && at + bt <= 9 && ah + bh <= 9) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'add-one-o') {
      ao = randInt(1, 9, r); bo = randInt(10 - ao, 9, r);
      at = randInt(0, 8, r); bt = randInt(0, 8 - at, r);
      ah = randInt(1, 8, r); bh = randInt(1, 9 - ah, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo >= 10 && at + bt + 1 <= 9 && ah + bh <= 9) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'add-one-h') {
      ao = randInt(0, 9, r); bo = randInt(0, 9 - ao, r);
      at = randInt(0, 9, r); bt = randInt(0, 9 - at, r);
      ah = randInt(1, 9, r); bh = randInt(10 - ah, 9, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo <= 9 && at + bt <= 9 && ah + bh >= 10 && a + b >= 1000) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'add-one-t') {
      ao = randInt(0, 9, r); bo = randInt(0, 9 - ao, r);
      at = randInt(1, 9, r); bt = randInt(10 - at, 9, r);
      ah = randInt(1, 7, r); bh = randInt(1, 8 - ah, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo <= 9 && at + bt >= 10 && ah + bh + 1 <= 9) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'add-two') {
      ao = randInt(1, 9, r); bo = randInt(10 - ao, 9, r);
      at = randInt(0, 9, r); bt = randInt(at >= 9 ? 0 : 9 - at, 9, r);
      ah = randInt(1, 7, r); bh = randInt(1, 8 - ah, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo >= 10 && at + bt + 1 >= 10 && ah + bh + 1 <= 9 && a + b < 1000) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'add-two-th') {
      ao = randInt(0, 9, r); bo = randInt(0, 9 - ao, r);
      at = randInt(1, 9, r); bt = randInt(10 - at, 9, r);
      ah = randInt(1, 9, r); bh = randInt(ah >= 9 ? 1 : 9 - ah, 9, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo <= 9 && at + bt >= 10 && ah + bh + 1 >= 10 && a + b >= 1000) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'add-three') {
      ao = randInt(1, 9, r); bo = randInt(10 - ao, 9, r);
      at = randInt(0, 9, r); bt = randInt(at >= 9 ? 0 : 9 - at, 9, r);
      ah = randInt(1, 9, r); bh = randInt(ah >= 9 ? 1 : 9 - ah, 9, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao + bo >= 10 && at + bt + 1 >= 10 && ah + bh + 1 >= 10 && a + b >= 1000) ? makeBinary(kind, '+', a, b) : null;
    }
    if (kind === 'sub-none') {
      ao = randInt(0, 9, r); bo = randInt(0, ao, r);
      at = randInt(0, 9, r); bt = randInt(0, at, r);
      ah = randInt(2, 9, r); bh = randInt(1, ah - 1, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao >= bo && at >= bt && ah > bh && a - b >= 100) ? makeBinary(kind, MINUS, a, b) : null;
    }
    if (kind === 'sub-one-t') {
      ao = randInt(0, 8, r); bo = randInt(ao + 1, 9, r);
      at = randInt(1, 9, r); bt = randInt(0, at - 1, r);
      ah = randInt(2, 9, r); bh = randInt(1, ah - 1, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao < bo && at - 1 >= bt && ah > bh && a - b >= 100) ? makeBinary(kind, MINUS, a, b) : null;
    }
    if (kind === 'sub-one-h') {
      ao = randInt(0, 9, r); bo = randInt(0, ao, r);
      at = randInt(0, 8, r); bt = randInt(at + 1, 9, r);
      ah = randInt(3, 9, r); bh = randInt(1, ah - 2, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao >= bo && at < bt && ah - 1 > bh && a - b >= 100) ? makeBinary(kind, MINUS, a, b) : null;
    }
    if (kind === 'sub-two') {
      ao = randInt(0, 8, r); bo = randInt(ao + 1, 9, r);
      at = randInt(1, 9, r); bt = randInt(at, 9, r);
      ah = randInt(2, 9, r); bh = randInt(1, ah - 1, r);
      a = buildNum(ah, at, ao); b = buildNum(bh, bt, bo);
      return (ao < bo && at - 1 < bt && ah - 1 >= bh && a - b >= 10) ? makeBinary(kind, MINUS, a, b) : null;
    }
    if (kind === 'sub-zero') {
      ao = randInt(1, 8, r); bo = randInt(ao + 1, 9, r);
      bt = randInt(0, 9, r);
      ah = randInt(2, 9, r); bh = randInt(1, ah - 1, r);
      a = buildNum(ah, 0, ao); b = buildNum(bh, bt, bo);
      return (ao !== 0 && ao < bo && ah - 1 >= bh && a - b >= 10) ? makeBinary(kind, MINUS, a, b) : null;
    }
    if (kind === 'sub-hundred') {
      ah = randInt(2, 9, r);
      bh = randInt(1, ah - 1, r);
      bt = randInt(0, 9, r);
      bo = randInt(1, 9, r);
      a = ah * 100; b = buildNum(bh, bt, bo);
      return (bo !== 0 && ah - 1 >= bh && a - b >= 10) ? makeBinary(kind, MINUS, a, b) : null;
    }
    if (kind === 'est-add') {
      ra = randInt(2, 7, r) * 100;
      rb = randInt(2, 9 - ra / 100, r) * 100;
      da = randInt(1, 15, r) * (randInt(0, 1, r) === 0 ? 1 : -1);
      db = randInt(1, 15, r) * (randInt(0, 1, r) === 0 ? 1 : -1);
      a = ra + da; b = rb + db;
      return (ra + rb <= 900 && a >= 100 && a <= 999 && b >= 100 && b <= 999) ? makeEst(kind, '+', a, b, ra, rb) : null;
    }
    if (kind === 'est-sub') {
      ra = randInt(4, 8, r) * 100;
      rb = randInt(2, ra / 100 - 2, r) * 100;
      da = randInt(1, 15, r) * (randInt(0, 1, r) === 0 ? 1 : -1);
      db = randInt(1, 15, r) * (randInt(0, 1, r) === 0 ? 1 : -1);
      a = ra + da; b = rb + db;
      return (ra - rb >= 200 && a >= 100 && a <= 999 && b >= 100 && b <= 999) ? makeEst(kind, MINUS, a, b, ra, rb) : null;
    }
    if (kind === 'box-find') {
      form = randInt(0, 1, r) === 0 ? 'plus' : 'minus';
      if (form === 'plus') {
        b = randInt(100, 449, r);
        c = randInt(b + 100, 999 - b, r);
        return (c - b >= 100 && c + b <= 999) ? makeBoxFind('plus', b, c) : null;
      }
      b = randInt(100, 399, r);
      c = randInt(b + 100, 999 - b, r);
      return (c + b <= 999 && c - b >= 100) ? makeBoxFind('minus', b, c) : null;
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
    if (p.kind === 'box-find') {
      return BOX + ' ' + (p.form === 'plus' ? '+' : MINUS) + ' ' + p.b + ' = ' + p.c;
    }
    return p.a + ' ' + p.op + ' ' + p.b;
  }

  function speakText(p) {
    var s = exprText(p);
    if (p.kind === 'box-find') {
      s = s.replace(' = ', josaNum(p.b, 'eunneun') + ' ');
    }
    s = s.replace(/\+/g, ' 더하기 ');
    s = s.replace(/\u2212/g, ' 빼기 ');
    s = s.replace(/\u25A1/g, ' 네모 ');
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function estQuestion(p) {
    return exprText(p) + josaNum(p.b, 'eunneun') + ' 약 몇백?';
  }

  function writeSumVal(a, b) {
    var da = digits(a);
    var db = digits(b);
    return Number(String(da.h + db.h) + String(da.t + db.t) + String(da.o + db.o));
  }

  function reverseSubVal(a, b) {
    var da = digits(a);
    var db = digits(b);
    var h = Math.abs(da.h - db.h);
    var t = Math.abs(da.t - db.t);
    var o = Math.abs(da.o - db.o);
    return h * 100 + t * 10 + o;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng);
    var sameSide = randInt(0, 1, r) === 0;
    var isEst = p.kind === 'est-add' || p.kind === 'est-sub';
    var out = [];
    var used = {};
    used[p.answerText] = true;

    function pushChoice(value, mistake) {
      if (out.length >= 2) return;
      if (typeof value !== 'number' || isNaN(value) || value < 1) return;
      var t = isEst ? '약 ' + value : String(value);
      if (used[t]) return;
      used[t] = true;
      out.push({ value: value, text: t, mistake: mistake });
    }

    var k = p.kind;
    var ans = p.answer;
    var fallbackDir = 1;
    var roundDir, cutDown, roundSlip, oppSlip, boxDir, oppVal;

    if (k === 'add-none') {
      pushChoice(ans + 10, 'over-carry');
      if (sameSide) pushChoice(ans + 100, 'over-carry');
      else pushChoice(ans - 10, 'off-by-ten');
      fallbackDir = sameSide ? 1 : -1;
    } else if (k === 'add-one-o') {
      pushChoice(ans - 10, 'no-carry');
      if (sameSide) pushChoice(ans - 1, 'off-by-one');
      else pushChoice(writeSumVal(p.a, p.b), 'write-sum');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'add-one-t') {
      pushChoice(ans - 100, 'no-carry');
      if (sameSide) pushChoice(ans - 10, 'off-by-ten');
      else pushChoice(writeSumVal(p.a, p.b), 'write-sum');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'add-one-h') {
      pushChoice(ans - 1000, 'no-thousand');
      if (sameSide) pushChoice(ans - 10, 'off-by-ten');
      else pushChoice(ans + 10, 'off-by-ten');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'add-two') {
      pushChoice(ans - 110, 'no-carry');
      if (sameSide) pushChoice(ans - 10, 'lost-carry');
      else pushChoice(ans + 10, 'off-by-ten');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'add-two-th') {
      pushChoice(ans - 100, 'lost-carry');
      if (sameSide) pushChoice(ans - 1000, 'no-thousand');
      else pushChoice(ans + 10, 'off-by-ten');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'add-three') {
      pushChoice(ans - 10, 'lost-carry');
      if (sameSide) pushChoice(ans - 1000, 'no-thousand');
      else pushChoice(ans + 100, 'off-by-ten');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'sub-none') {
      pushChoice(ans - 10, 'over-borrow');
      if (sameSide) pushChoice(ans - 100, 'over-borrow');
      else pushChoice(ans + 10, 'off-by-ten');
      fallbackDir = sameSide ? -1 : 1;
    } else if (k === 'sub-one-t') {
      pushChoice(ans + 10, 'no-borrow-mark');
      if (sameSide) pushChoice(reverseSubVal(p.a, p.b), 'reverse-subtract');
      else pushChoice(ans - 100 >= 1 ? ans - 100 : ans - 10, 'extra-borrow');
      fallbackDir = sameSide ? 1 : -1;
    } else if (k === 'sub-one-h') {
      pushChoice(ans + 100, 'no-borrow-mark');
      if (sameSide) pushChoice(reverseSubVal(p.a, p.b), 'reverse-subtract');
      else pushChoice(ans - 10, 'extra-borrow');
      fallbackDir = sameSide ? 1 : -1;
    } else if (k === 'sub-two') {
      pushChoice(ans + 110, 'no-borrow-mark');
      if (sameSide) pushChoice(reverseSubVal(p.a, p.b), 'reverse-subtract');
      else pushChoice(ans - 10, 'extra-borrow');
      fallbackDir = sameSide ? 1 : -1;
    } else if (k === 'sub-zero' || k === 'sub-hundred') {
      pushChoice(ans + 100, 'zero-passthrough');
      if (sameSide) pushChoice(reverseSubVal(p.a, p.b), 'reverse-subtract');
      else if (ans - 10 >= 1) pushChoice(ans - 10, 'extra-borrow');
      else pushChoice(ans + 10, 'off-by-ten');
      fallbackDir = sameSide ? 1 : -1;
    } else if (isEst) {
      roundDir = randInt(0, 1, r) === 0 ? 1 : -1;
      if (k === 'est-add' && ans === 900) roundDir = -1;
      if (ans + roundDir * 100 < 100 || ans + roundDir * 100 > 900) roundDir = -roundDir;
      roundSlip = ans + roundDir * 100;
      oppSlip = ans - roundDir * 100;
      cutDown = k === 'est-add'
        ? (Math.floor(p.a / 100) + Math.floor(p.b / 100)) * 100
        : (Math.floor(p.a / 100) - Math.floor(p.b / 100)) * 100;

      if (cutDown !== ans && cutDown >= 100) {
        pushChoice(cutDown, 'cut-down');
        // 둘째는 cut-down과 같은 쪽/반대쪽 반반 (정답이 늘 가운데가 되지 않게)
        var dirC = cutDown > ans ? 1 : -1;
        var sideVal = sameSide ? ans + dirC * 100 : ans - dirC * 100;
        if (sameSide && sideVal === cutDown) sideVal = ans + dirC * 200;
        if (sideVal < 100 || sideVal > 900) sideVal = sameSide ? ans - dirC * 100 : ans + dirC * 200;
        pushChoice(sideVal, 'round-slip');
      } else if (oppSlip >= 100 && oppSlip <= 900) {
        pushChoice(oppSlip, 'round-slip');
      }
      pushChoice(roundSlip, 'round-slip');
      if (out.length < 2 && oppSlip >= 100 && oppSlip <= 900) {
        pushChoice(oppSlip, 'round-slip');
      }
      // 어림 오답은 늘 몇백(100~900): 모자라면 같은 방향으로 200
      if (out.length < 2 && ans + roundDir * 200 >= 100 && ans + roundDir * 200 <= 900) {
        pushChoice(ans + roundDir * 200, 'round-slip');
      }
      if (out.length < 2) pushChoice(ans - roundDir * 200, 'round-slip');
      fallbackDir = roundDir;
    } else if (k === 'box-find') {
      oppVal = p.form === 'plus' ? p.c + p.b : p.c - p.b;
      pushChoice(oppVal, 'wrong-op');
      boxDir = randInt(0, 1, r) === 0 ? 1 : -1;
      if (ans + boxDir * 100 < 100 || ans + boxDir * 100 > 999) boxDir = -boxDir;
      pushChoice(ans + boxDir * 100, 'off-by-hundred');
      fallbackDir = boxDir;
    }

    var d;
    for (d = 1; d <= 9 && out.length < 2; d++) {
      pushChoice(ans + fallbackDir * d * 10, 'off-by-ten');
      if (out.length < 2) pushChoice(ans - fallbackDir * d * 10, 'off-by-ten');
    }
    for (d = 1; out.length < 2; d++) {
      pushChoice(ans + fallbackDir * d, 'off-by-one');
      if (out.length < 2) pushChoice(ans - fallbackDir * d, 'off-by-one');
    }
    return out;
  }

  function hintFor(mistake) {
    return HINTS[mistake] || '다시 계산해 봐요';
  }

  function problemKey(p) {
    return p.kind + '|' + exprText(p);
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
    var i, slot, kind, p;
    for (i = 0; i < kinds.length; i++) {
      slot = kinds[i];
      kind = typeof slot === 'string' ? slot : slot[randInt(0, slot.length - 1, r)];
      p = makeUniqueProblem(kind, seenExpr, r);
      p.mode = lab === 5 ? 'pick' : (i < 2 ? 'column' : 'pick');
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
        if (cand.answer >= 100 && cand.answer <= 999 && !usedAns[cand.answerText]) {
          p = cand;
          break;
        }
      }
      if (!p) {
        for (t = 0; t < BINGO_KINDS.length && !p; t++) {
          cand = makeProblem(BINGO_KINDS[t], r);
          if (cand.answer >= 100 && cand.answer <= 999 && !usedAns[cand.answerText]) {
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

  global.ThreeDigitCore = {
    MINUS: MINUS,
    BOX: BOX,
    LAB_KINDS: LAB_KINDS,
    KIND_ORDER: KIND_ORDER,
    BINGO_KINDS: BINGO_KINDS,
    HINTS: HINTS,
    randInt: randInt,
    digits: digits,
    josaNum: josaNum,
    makeProblem: makeProblem,
    exprText: exprText,
    speakText: speakText,
    estQuestion: estQuestion,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound,
    makeBingo: makeBingo
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = global.ThreeDigitCore;
})(typeof window !== 'undefined' ? window : globalThis);
