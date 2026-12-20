// 초등 5학년 1학기 '3. 규칙과 대응' 순수 계산 (RuleCorrCore, docs/math_5-1_corr_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var PICS = [
    { icon: '🐙', name: '문어', part: '다리', unit: '개', counter: '마리', per: 8 },
    { icon: '🚲', name: '세발자전거', part: '바퀴', unit: '개', counter: '대', per: 3 },
    { icon: '🪑', name: '의자', part: '다리', unit: '개', counter: '개', per: 4 },
    { icon: '🖐️', name: '손', part: '손가락', unit: '개', counter: '개', per: 5 },
    { icon: '🐞', name: '무당벌레', part: '다리', unit: '개', counter: '마리', per: 6 },
    { icon: '🍀', name: '네잎클로버', part: '잎', unit: '개', counter: '개', per: 4 },
    { icon: '🚗', name: '자동차', part: '바퀴', unit: '개', counter: '대', per: 4 },
    { icon: '🕷️', name: '거미', part: '다리', unit: '개', counter: '마리', per: 8 }
  ];

  var STORIES = [
    { fact: '언니는 동생보다 3살 많아요', label: '□: 동생 나이 · △: 언니 나이', rule: { op: '+', k: 3 }, ask: function (x) { return '동생이 ' + x + '살이면 언니는?'; } },
    { fact: '한 상자에 연필이 6자루씩 들어 있어요', label: '□: 상자 수 · △: 연필 수', rule: { op: '×', k: 6 }, ask: function (x) { return '상자가 ' + x + '개면 연필은 몇 자루?'; } },
    { fact: '한 주는 7일이에요', label: '□: 주 수 · △: 날수', rule: { op: '×', k: 7 }, ask: function (x) { return x + '주는 모두 며칠이에요?'; } },
    { fact: '세발자전거 한 대에 바퀴가 3개씩 있어요', label: '□: 자전거 수 · △: 바퀴 수', rule: { op: '×', k: 3 }, ask: function (x) { return '자전거가 ' + x + '대면 바퀴는 몇 개?'; } },
    { fact: '동생은 형보다 2살 적어요', label: '□: 형 나이 · △: 동생 나이', rule: { op: '−', k: 2 }, ask: function (x) { return '형이 ' + x + '살이면 동생은?'; } },
    { fact: '자동차 1대에 바퀴가 4개씩 달려 있어요', label: '□: 바퀴 수 · △: 자동차 수', rule: { op: '÷', k: 4 }, ask: function (x) { return '바퀴가 ' + x + '개면 자동차는 몇 대?'; } },
    { fact: '기본 4개에 낱개 사탕을 더 담아요', label: '□: 낱개 수 · △: 전체 사탕 수', rule: { op: '+', k: 4 }, ask: function (x) { return '낱개가 ' + x + '개면 전체는 몇 개?'; } },
    { fact: '네잎클로버 한 개에 잎이 4장씩 있어요', label: '□: 클로버 수 · △: 잎 수', rule: { op: '×', k: 4 }, ask: function (x) { return '클로버가 ' + x + '개면 잎은 몇 장?'; } }
  ];

  // 보기는 □·△가 무엇인지 문장 안에 들어 있게(「모자 5개와 낱개 사탕 수」처럼 뜻이 안 보이던 초안을 바꿈)
  var WHICH_SETS = [
    { k: 4, mul: '자동차 □대의 바퀴 △개', add: '□살 동생보다 4살 많은 언니 △살', div: '바퀴 □개로 만든 자동차 △대' },
    { k: 3, mul: '세발자전거 □대의 바퀴 △개', add: '□살 동생보다 3살 많은 형 △살', div: '바퀴 □개로 만든 세발자전거 △대' },
    { k: 5, mul: '손 □개의 손가락 △개', add: '□살 동생보다 5살 많은 언니 △살', div: '손가락 □개를 가진 손 △개' },
    { k: 6, mul: '상자 □개에 든 연필 △자루(6자루씩)', add: '□살 동생보다 6살 많은 형 △살', div: '연필 □자루를 6자루씩 담은 상자 △개' }
  ];

  var LAB_KINDS = {
    1: ['pic-total', 'pic-step', 'pic-far'],
    2: ['table-blank', 'table-far', 'table-say'],
    3: ['expr-from-table', 'expr-from-pic', 'expr-from-words'],
    4: ['value-fwd', 'value-back', 'value-pair'],
    5: ['life-expr', 'life-value', 'life-which']
  };

  var HINTS = {
    'add-instead': '한 마리마다 다리가 있어요',
    'group-slip': '몇 마리인지 다시 봐요',
    'total-as-step': '늘어난 만큼만 세요',
    'row-step': '위 칸과 세로로 비교해요',
    'op-swap': '두 칸 이상에 맞는지 봐요',
    'continue-wrong': '앞 칸에 더하지 말고 □로 셈해요',
    'first-pair': '첫 칸 말고 다른 칸도 봐요',
    'mix-up': '셈과 수를 함께 봐요',
    'inverse': '□에 셈을 해서 △가 나와요',
    'forward-instead': '거꾸로 셈해요',
    'count-slip': '다시 셈해 봐요',
    'other-rule': '1 커질 때 몇 커지는지 봐요'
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

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var JOSA = {
    eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'],
    eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], ira: ['이라', '라']
  };
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), ch = s.charAt(s.length - 1), code;
    if (!ch) return false;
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

  function applyRule(rule, x) {
    if (rule.op === '×') return x * rule.k;
    if (rule.op === '+') return x + rule.k;
    if (rule.op === '−') return x - rule.k;
    return x / rule.k;
  }
  function ruleText(rule) { return '△ = □ ' + rule.op + ' ' + rule.k; }
  function fitsAll(rule, pairs) {
    var i;
    if (!pairs || !pairs.length) return false;
    for (i = 0; i < pairs.length; i++) {
      if (rule.op === '÷' && pairs[i][0] % rule.k !== 0) return false;
      if (rule.op === '−' && pairs[i][0] <= rule.k) return false;
      if (applyRule(rule, pairs[i][0]) !== pairs[i][1]) return false;
    }
    return true;
  }
  function firstPairRules(x, y) {
    var out = [], k;
    for (k = 2; k <= 9; k++) if (x * k === y && y <= 100) out.push({ op: '×', k: k });
    for (k = 1; k <= 20; k++) if (x + k === y) out.push({ op: '+', k: k });
    for (k = 1; k <= 5; k++) if (x >= k + 1 && x - k === y) out.push({ op: '−', k: k });
    for (k = 2; k <= 9; k++) if (y >= 1 && y <= 12 && x <= 100 && x === y * k) out.push({ op: '÷', k: k });
    return out;
  }
  function otherRules(rule, x) {
    var y = applyRule(rule, x), all = firstPairRules(x, y), out = [], i;
    for (i = 0; i < all.length; i++) {
      if (all[i].op !== rule.op || all[i].k !== rule.k) out.push(all[i]);
    }
    return out;
  }

  function makeRule(rng, opts) {
    var r = pickRng(rng), ops = (opts && opts.ops) || ['×', '+', '−', '÷'], op = pickOne(ops, r), k;
    if (op === '×') k = randInt(2, 9, r);
    else if (op === '+') k = randInt(1, 20, r);
    else if (op === '−') k = randInt(1, 5, r);
    else k = randInt(2, 9, r);
    return { op: op, k: k };
  }

  function invOp(op) { return op === '×' ? '÷' : (op === '÷' ? '×' : (op === '+' ? '−' : '+')); }
  function swapOp(op) { return op === '×' ? '+' : (op === '+' ? '×' : (op === '−' ? '÷' : '−')); }
  function sayRule(rule) {
    if (rule.op === '×') return '□에 ' + josaNum(rule.k, 'eul') + ' 곱하면 △예요';
    if (rule.op === '+') return '□에 ' + josaNum(rule.k, 'eul') + ' 더하면 △예요';
    if (rule.op === '−') return '□에서 ' + josaNum(rule.k, 'eul') + ' 빼면 △예요';
    return '□를 ' + josaNum(rule.k, 'ro') + ' 나누면 △예요';
  }
  function explainRule(rule) {
    if (rule.op === '×') return '□에 ' + josaNum(rule.k, 'eul') + ' 곱하면 △가 되므로 식은 ' + josa(ruleText(rule), 'ieyo') + '.';
    if (rule.op === '+') return '□에 ' + josaNum(rule.k, 'eul') + ' 더하면 △가 되므로 식은 ' + josa(ruleText(rule), 'ieyo') + '.';
    if (rule.op === '−') return '□에서 ' + josaNum(rule.k, 'eul') + ' 빼면 △가 되므로 식은 ' + josa(ruleText(rule), 'ieyo') + '.';
    return '□를 ' + josaNum(rule.k, 'ro') + ' 나누면 △가 되므로 식은 ' + josa(ruleText(rule), 'ieyo') + '.';
  }

  function validXs(rule, maxX) {
    var xs = [], x, hi = maxX || 12;
    if (rule.op === '×') {
      for (x = 1; x <= hi; x++) if (x * rule.k <= 100) xs.push(x);
    } else if (rule.op === '+') {
      for (x = 1; x <= hi; x++) if (x + rule.k <= 100) xs.push(x);
    } else if (rule.op === '−') {
      for (x = rule.k + 1; x <= hi; x++) xs.push(x);
    } else {
      for (x = 1; x <= 12; x++) if (x * rule.k <= 100) xs.push(x * rule.k);
    }
    return xs;
  }

  function buildTablePairs(rule, count, r, needTrap, needFar) {
    var pool = validXs(rule, 12), step, maxStart, start, xs, i, x0, cands = [], farX;
    var stepMul = rule.op === '÷' ? rule.k : 1;
    step = randInt(1, 2, r) * stepMul;
    if (needTrap) {
      for (i = 0; i < pool.length; i++) {
        x0 = pool[i];
        if (otherRules(rule, x0).length > 0 && x0 + step * (count - 1) <= pool[pool.length - 1]) {
          if (!needFar || x0 + step * (count - 1) + 2 <= pool[pool.length - 1]) cands.push(x0);
        }
      }
    }
    if (cands.length > 0) {
      start = pickOne(cands, r);
    } else {
      maxStart = pool[pool.length - 1] - step * (count - 1) - (needFar ? 2 * stepMul : 0);
      var starts = [];
      for (i = 0; i < pool.length; i++) if (pool[i] <= maxStart) starts.push(pool[i]);
      if (!starts.length) { step = stepMul; starts = [pool[0]]; }
      start = pickOne(starts, r);
    }
    xs = [];
    for (i = 0; i < count; i++) xs.push(start + step * i);
    if (needFar) {
      var lastX = xs[xs.length - 1], farPool = [];
      for (i = 0; i < pool.length; i++) if (pool[i] >= lastX + 2) farPool.push(pool[i]);
      farX = farPool.length ? pickOne(farPool, r) : lastX + 2 * stepMul;
    }
    var pairs = [];
    for (i = 0; i < xs.length; i++) pairs.push([xs[i], applyRule(rule, xs[i])]);
    return { xs: xs, pairs: pairs, farX: farX };
  }

  function numWrongs(ans, cands, rng, opts) {
    var r = pickRng(rng), o = opts || {}, lo = o.lo !== undefined ? o.lo : 1;
    var hi = o.hi !== undefined ? o.hi : Math.max(200, ans * 2);
    var unit = o.unit || '', smalls = [], bigs = [], seen = {}, i, c, v;
    seen[ans] = true;
    for (i = 0; i < cands.length; i++) {
      c = cands[i];
      if (c && c.v >= lo && c.v <= hi && !seen[c.v]) {
        seen[c.v] = true;
        if (c.v < ans) smalls.push(c); else bigs.push(c);
      }
    }
    var fb = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
    for (i = 0; i < fb.length; i++) {
      v = ans + fb[i];
      if (v >= lo && v <= hi && !seen[v]) {
        seen[v] = true;
        if (v < ans) smalls.push({ v: v, m: 'count-slip' }); else bigs.push({ v: v, m: 'count-slip' });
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
    return [{ text: picked[0].v + unit, mistake: picked[0].m }, { text: picked[1].v + unit, mistake: picked[1].m }];
  }

  // 식 보기 셋은 「셈이 몇 번 나왔나·수가 몇 번 나왔나」 모양만 보고 찍지 못하게 셋째 보기를 두 가지 꼴 중 반반으로 고른다.
  // 함정이 있으면: 셋째 = (정답 셈 + 함정 수) 또는 (함정 셈 + 정답 수). 함정이 없으면: 셋째 = (정답 셈 + 다른 수) 또는 (역셈 + 다른 수).
  // 한 꼴만 쓰면 정답의 모양이 늘 같아 찍힘(시험에서 찾음 — 셈 다수결 300/300).
  function okRule(x) {
    if (!x || !x.k) return false;
    if (x.op === '×' || x.op === '÷') return x.k >= 2 && x.k <= 9;
    if (x.op === '+') return x.k >= 1 && x.k <= 20;
    return x.k >= 1 && x.k <= 5;
  }
  function exprChoices(rule, pairs, rng) {
    var r = pickRng(rng), ansStr = ruleText(rule), traps = [], x0 = pairs[0][0], y0 = pairs[0][1];
    var all0 = firstPairRules(x0, y0), i, cand, trap = null, mix, altK, inv, tries, bad;
    function badMix(m, other) { return !okRule(m) || ruleText(m) === ansStr || ruleText(m) === ruleText(other) || fitsAll(m, pairs); }
    for (i = 0; i < all0.length; i++) {
      cand = all0[i];
      if ((cand.op !== rule.op || cand.k !== rule.k) && !fitsAll(cand, pairs)) traps.push(cand);
    }
    if (traps.length > 0) trap = pickOne(traps, r);
    if (trap) {
      tries = randInt(0, 1, r) === 0 ? [{ op: rule.op, k: trap.k }, { op: trap.op, k: rule.k }] : [{ op: trap.op, k: rule.k }, { op: rule.op, k: trap.k }];
      mix = badMix(tries[0], trap) ? tries[1] : tries[0];
      if (badMix(mix, trap)) {
        altK = rule.k + 1;
        mix = { op: rule.op, k: okRule({ op: rule.op, k: altK }) ? altK : rule.k - 1 };
      }
      return [{ rule: trap, mistake: 'first-pair' }, { rule: mix, mistake: 'mix-up' }];
    }
    inv = { op: invOp(rule.op), k: rule.k };
    altK = rule.k > 2 ? rule.k - 1 : rule.k + 1;
    tries = randInt(0, 1, r) === 0 ? [{ op: rule.op, k: altK }, { op: inv.op, k: altK }] : [{ op: inv.op, k: altK }, { op: rule.op, k: altK }];
    mix = badMix(tries[0], inv) ? tries[1] : tries[0];
    bad = badMix(mix, inv);
    if (bad) mix = { op: rule.op, k: okRule({ op: rule.op, k: rule.k + 2 }) ? rule.k + 2 : Math.max(1, rule.k - 2) };
    return [{ rule: inv, mistake: 'inverse' }, { rule: mix, mistake: 'mix-up' }];
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (obj.label === undefined) obj.label = '';
    if (!obj.mode) obj.mode = 'pick';
    return obj;
  }

  function makeTableObj(xs, ys, blanks, ask) {
    return { top: { label: '□', values: xs }, bottom: { label: '△', values: ys }, blanks: blanks || [], ask: ask };
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), pic, n, ans, rule, built, xs, ys, i, blankIdx, farX, x, y, st, wset, ops, op;

    if (kind === 'pic-total' || kind === 'pic-step') {
      pic = pickOne(PICS, r);
      n = randInt(2, 4, r);
      var pics = { icon: pic.icon, unit: pic.unit, per: pic.per, n: n, caption: pic.icon + ' ' + pic.name + ' ' + n + pic.counter };
      if (kind === 'pic-total') {
        ans = pic.per * n;
        return finishProblem({
          kind: kind, pics: pics, rule: { op: '×', k: pic.per }, per: pic.per, n: n,
          question: pic.name + ' ' + n + pic.counter + '의 ' + josa(pic.part, 'eun') + ' 모두 몇 개?',
          answerText: String(ans),
          explain: '한 ' + pic.counter + '에 ' + pic.per + '개씩 ' + n + pic.counter + '이므로 ' + pic.per + ' × ' + n + ' = ' + josaNum(ans, 'ieyo') + '.'
        });
      }
      return finishProblem({
        kind: kind, pics: pics, rule: { op: '×', k: pic.per }, per: pic.per, n: n,
        question: josa(pic.name, 'i') + ' 1' + pic.counter + ' 늘면 ' + josa(pic.part, 'eun') + ' 몇 개 늘어요?',
        answerText: String(pic.per),
        explain: pic.name + ' 한 ' + pic.counter + '마다 ' + josa(pic.part, 'i') + ' ' + pic.per + '개씩 있으므로 ' + josaNum(pic.per, 'ieyo') + '.'
      });
    }
    if (kind === 'pic-far') {
      pic = pickOne(PICS, r);
      n = randInt(5, Math.min(12, Math.floor(100 / pic.per)), r);
      ans = pic.per * n;
      return finishProblem({
        kind: kind, rule: { op: '×', k: pic.per }, per: pic.per, n: n,
        fact: pic.name + ' 한 ' + pic.counter + '의 ' + josa(pic.part, 'eun') + ' ' + pic.per + '개예요',
        question: pic.name + ' ' + n + pic.counter + '의 ' + josa(pic.part, 'eun') + ' 모두 몇 개?',
        answerText: String(ans),
        explain: pic.per + '개씩 ' + n + pic.counter + '이므로 ' + pic.per + ' × ' + n + ' = ' + josaNum(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'table-blank' || kind === 'table-far' || kind === 'table-say' || kind === 'expr-from-table') {
      rule = makeRule(r);
      var cnt = kind === 'table-far' ? 3 : 4;
      var needTrap = (kind === 'table-say' || kind === 'expr-from-table');
      built = buildTablePairs(rule, cnt, r, needTrap, kind === 'table-far');
      xs = built.xs;
      ys = [];
      for (i = 0; i < built.pairs.length; i++) ys.push(built.pairs[i][1]);
      if (kind === 'table-blank') {
        blankIdx = randInt(1, 2, r);
        ans = ys[blankIdx];
        return finishProblem({
          kind: kind, rule: rule, table: makeTableObj(xs, ys, [blankIdx]), pairs: built.pairs, blankIdx: blankIdx,
          question: '?에 알맞은 수는?', answerText: String(ans),
          explain: '□가 ' + xs[blankIdx] + '일 때 ' + josa(ruleText(rule), 'ro') + ' 셈하면 ' + josaNum(ans, 'ieyo') + '.'
        });
      }
      if (kind === 'table-far') {
        farX = built.farX;
        ans = applyRule(rule, farX);
        return finishProblem({
          kind: kind, rule: rule, table: makeTableObj(xs, ys, [], farX), pairs: built.pairs, farX: farX,
          question: '□가 ' + farX + '이면 △는?', answerText: String(ans),
          explain: josa(ruleText(rule), 'ro') + ' 셈하면 ' + farX + '에서 ' + josaNum(ans, 'ieyo') + '.'
        });
      }
      if (kind === 'table-say') {
        return finishProblem({
          kind: kind, column: true, rule: rule, table: makeTableObj(xs, ys, []), pairs: built.pairs,
          question: '□와 △ 사이의 규칙은?', answerText: sayRule(rule),
          explain: '표의 모든 칸을 세로로 보면 식이 ' + ruleText(rule).slice(0, -String(rule.k).length) + josaNum(rule.k, 'ieyo') + '.'
        });
      }
      return finishProblem({
        kind: kind, column: true, rule: rule, table: makeTableObj(xs, ys, []), pairs: built.pairs,
        question: '표를 식으로 나타내면?', answerText: ruleText(rule),
        explain: explainRule(rule)
      });
    }
    if (kind === 'expr-from-pic') {
      pic = pickOne(PICS, r);
      n = randInt(2, 4, r);
      rule = { op: '×', k: pic.per };
      return finishProblem({
        kind: kind, column: true, rule: rule,
        pics: { icon: pic.icon, unit: pic.unit, per: pic.per, n: n, caption: pic.icon + ' ' + pic.name + ' ' + n + pic.counter },
        label: '□: ' + pic.name + ' 수 · △: ' + pic.part + ' 수',
        question: '알맞은 식은?', answerText: ruleText(rule),
        explain: explainRule(rule)
      });
    }
    if (kind === 'expr-from-words') {
      ops = ['+', '−', '×', '÷'];
      op = pickOne(ops, r);
      rule = makeRule(r, { ops: [op] });
      var factW = op === '+' ? '△는 □보다 ' + rule.k + ' 커요'
        : (op === '−' ? '△는 □보다 ' + rule.k + ' 작아요'
        : (op === '×' ? '△는 □의 ' + rule.k + '배예요'
        : '△는 □를 ' + josaNum(rule.k, 'ro') + ' 나눈 수예요'));
      return finishProblem({
        kind: kind, column: true, rule: rule, fact: factW,
        question: '알맞은 식은?', answerText: ruleText(rule),
        explain: explainRule(rule)
      });
    }
    if (kind === 'value-fwd') {
      rule = makeRule(r);
      var poolF = validXs(rule, 12), fCands = [];
      for (i = 0; i < poolF.length; i++) {
        x = poolF[i]; y = applyRule(rule, x);
        if (applyRule({ op: swapOp(rule.op), k: rule.k }, x) !== y && applyRule({ op: invOp(rule.op), k: rule.k }, x) !== y) fCands.push(x);
      }
      x = fCands.length ? pickOne(fCands, r) : pickOne(poolF, r);
      y = applyRule(rule, x);
      return finishProblem({
        kind: kind, rule: rule, x: x, fact: ruleText(rule),
        question: '□가 ' + x + '이면 △는?', answerText: String(y),
        explain: '□에 ' + josaNum(x, 'eul') + ' 넣으면 ' + x + ' ' + rule.op + ' ' + rule.k + ' = ' + josaNum(y, 'ieyo') + '.'
      });
    }
    if (kind === 'value-back') {
      op = pickOne(['×', '+'], r);
      rule = op === '×' ? { op: '×', k: randInt(2, 5, r) } : { op: '+', k: randInt(1, 20, r) };
      x = op === '×' ? randInt(2, 9, r) : randInt(1, 12, r);
      y = applyRule(rule, x);
      return finishProblem({
        kind: kind, rule: rule, x: x, y: y, fact: ruleText(rule),
        question: '△가 ' + y + '이면 □는?', answerText: String(x),
        explain: y + ' ' + invOp(rule.op) + ' ' + rule.k + ' = ' + x + '이므로 □는 ' + josaNum(x, 'ieyo') + '.'
      });
    }
    if (kind === 'value-pair') {
      rule = makeRule(r);
      var poolP = validXs(rule, 11), pCands = [];
      for (i = 0; i < poolP.length; i++) {
        if (poolP[i] >= 2 && (rule.op !== '−' || poolP[i] >= rule.k + 2)) pCands.push(poolP[i]);
      }
      x = pCands.length ? pickOne(pCands, r) : poolP[0];
      y = applyRule(rule, x);
      return finishProblem({
        kind: kind, column: true, rule: rule, x: x, y: y, fact: ruleText(rule),
        question: '식에 맞는 짝은?', answerText: '□ ' + x + ', △ ' + y,
        explain: '□에 ' + josaNum(x, 'eul') + ' 넣으면 △는 ' + josaNum(y, 'ieyo') + '.'
      });
    }
    if (kind === 'life-expr') {
      st = pickOne(STORIES, r);
      return finishProblem({
        kind: kind, column: true, rule: st.rule, fact: st.fact, label: st.label,
        question: '□와 △ 사이의 식은?', answerText: ruleText(st.rule),
        explain: explainRule(st.rule)
      });
    }
    if (kind === 'life-value') {
      st = pickOne(STORIES, r);
      var poolL = validXs(st.rule, 12);
      x = pickOne(poolL.slice(1), r) || poolL[0];
      y = applyRule(st.rule, x);
      return finishProblem({
        kind: kind, rule: st.rule, x: x, fact: st.fact, label: st.label,
        question: st.ask(x), answerText: String(y),
        explain: '□에 ' + josaNum(x, 'eul') + ' 넣어 ' + josa(ruleText(st.rule), 'ro') + ' 셈하면 ' + josaNum(y, 'ieyo') + '.'
      });
    }
    if (kind === 'life-which') {
      wset = pickOne(WHICH_SETS, r);
      return finishProblem({
        kind: kind, column: true, rule: { op: '×', k: wset.k }, wset: wset,
        question: '□가 1 커질 때마다 △가 ' + wset.k + '씩 커지는 것은?',
        answerText: wset.mul,
        explain: '□가 1 커질 때마다 △가 ' + wset.k + '씩 커지는 것은 곱셈 관계인 「' + wset.mul + '」쪽이에요.'
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function altRuleVal(rule, x) {
    var alt = { op: swapOp(rule.op), k: rule.k };
    if (alt.op === '÷' && x % alt.k !== 0) alt = { op: invOp(rule.op), k: rule.k };
    if (alt.op === '÷' && x % alt.k !== 0) return null;
    if (alt.op === '−' && x <= alt.k) return null;
    var v = applyRule(alt, x);
    return (v >= 1 && v <= 200 && v !== applyRule(rule, x)) ? v : null;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, cands = [], ans, ex, i, v, sw, iv;

    if (k === 'pic-total' || k === 'pic-far') {
      ans = p.per * p.n;
      cands.push({ v: p.per + p.n, m: 'add-instead' });
      cands.push({ v: p.per * (p.n - 1), m: 'group-slip' });
      cands.push({ v: p.per * (p.n + 1), m: 'group-slip' });
      return numWrongs(ans, cands, r, { lo: 1, hi: Math.max(200, ans * 2) });
    }
    if (k === 'pic-step') {
      cands.push({ v: p.per * p.n, m: 'total-as-step' });
      return numWrongs(p.per, cands, r, { lo: 1, hi: Math.max(200, p.per * 2) });
    }
    if (k === 'table-blank') {
      ans = Number(p.answerText);
      var prevY = p.pairs[p.blankIdx - 1][1];
      var stepWrong = p.rule.op === '×' ? prevY + 1 : (p.rule.op === '÷' ? prevY + 2 : prevY + p.rule.k);
      if (stepWrong !== ans) cands.push({ v: stepWrong, m: 'row-step' });
      v = altRuleVal(p.rule, p.pairs[p.blankIdx][0]);
      if (v !== null) cands.push({ v: v, m: 'op-swap' });
      return numWrongs(ans, cands, r, { lo: 1, hi: Math.max(200, ans * 2) });
    }
    if (k === 'table-far') {
      ans = Number(p.answerText);
      var lastY = p.pairs[p.pairs.length - 1][1], diffY = lastY - p.pairs[p.pairs.length - 2][1];
      if (lastY + diffY !== ans && lastY + diffY >= 1) cands.push({ v: lastY + diffY, m: 'continue-wrong' });
      v = altRuleVal(p.rule, p.farX);
      if (v !== null) cands.push({ v: v, m: 'op-swap' });
      return numWrongs(ans, cands, r, { lo: 1, hi: Math.max(200, ans * 2) });
    }
    if (k === 'table-say') {
      ex = exprChoices(p.rule, p.pairs, r);
      return [{ text: sayRule(ex[0].rule), mistake: ex[0].mistake }, { text: sayRule(ex[1].rule), mistake: ex[1].mistake }];
    }
    if (k === 'expr-from-table') {
      ex = exprChoices(p.rule, p.pairs, r);
      return [{ text: ruleText(ex[0].rule), mistake: ex[0].mistake }, { text: ruleText(ex[1].rule), mistake: ex[1].mistake }];
    }
    if (k === 'expr-from-pic' || k === 'expr-from-words' || k === 'life-expr') {
      sw = { op: swapOp(p.rule.op), k: p.rule.k };
      iv = { op: invOp(p.rule.op), k: p.rule.k };
      return [{ text: ruleText(sw), mistake: 'op-swap' }, { text: ruleText(iv), mistake: 'inverse' }];
    }
    if (k === 'value-fwd' || k === 'life-value') {
      ans = Number(p.answerText);
      v = altRuleVal(p.rule, p.x);
      if (v !== null) cands.push({ v: v, m: 'op-swap' });
      return numWrongs(ans, cands, r, { lo: 1, hi: Math.max(200, ans * 2) });
    }
    if (k === 'value-back') {
      ans = p.x;
      var fwd = applyRule(p.rule, p.y);
      if (fwd <= 200) cands.push({ v: fwd, m: 'forward-instead' });
      if (p.rule.op === '×' && p.y - p.rule.k >= 1) cands.push({ v: p.y - p.rule.k, m: 'op-swap' });
      if (p.rule.op === '+' && p.y % p.rule.k === 0) cands.push({ v: p.y / p.rule.k, m: 'op-swap' });
      return numWrongs(ans, cands, r, { lo: 1, hi: Math.max(200, ans * 2) });
    }
    if (k === 'value-pair') {
      var x1 = p.x - 1, x2 = p.x + 1;
      var y1 = altRuleVal(p.rule, x1);
      if (y1 === null) y1 = Math.max(1, Math.round(applyRule(p.rule, x1)) + 1);
      var y2 = Math.round(applyRule(p.rule, x2)) + pickOne([1, 2], r);
      return [
        { text: '□ ' + x1 + ', △ ' + y1, mistake: 'op-swap' },
        { text: '□ ' + x2 + ', △ ' + y2, mistake: 'count-slip' }
      ];
    }
    if (k === 'life-which') {
      return [{ text: p.wset.add, mistake: 'other-rule' }, { text: p.wset.div, mistake: 'other-rule' }];
    }
    return [];
  }

  function hintFor(mistake, p) {
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function probKey(p) { return (p.kind || '') + '|' + (p.fact || '') + '|' + (p.question || '') + '|' + (p.answerText || ''); }
  function makeUnique(kind, seen, r) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r); k = probKey(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r); seen[probKey(p)] = true;
    return p;
  }
  function pickOrdered(arr, count, r) {
    var drop = randInt(0, arr.length - 1, r), out = [], i;
    if (count >= arr.length) return arr.slice();
    for (i = 0; i < arr.length; i++) if (i !== drop) out.push(arr[i]);
    return out.slice(0, count);
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, kinds = [], m, i;
    if (lab === 7) {
      for (m = 1; m <= 5; m++) kinds = kinds.concat(pickOrdered(LAB_KINDS[m], 2, r));
    } else {
      kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    }
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  var BOX_POOL = [
    { op: '×', k: 2 }, { op: '×', k: 3 }, { op: '×', k: 4 }, { op: '×', k: 5 }, { op: '×', k: 6 },
    { op: '+', k: 6 }, { op: '+', k: 8 }, { op: '+', k: 12 }, { op: '÷', k: 2 }
  ];
  function makeBox(rng) {
    var r = pickRng(rng), rule = pickOne(BOX_POOL, r), pool = validXs(rule, 12), cands = [], i;
    for (i = 0; i < pool.length; i++) {
      if (otherRules(rule, pool[i]).length >= 1) cands.push(pool[i]);
    }
    var inputs = shuffle(cands, r).slice(0, 4).sort(function (a, b) { return a - b; });
    return { rule: rule, inputs: inputs };
  }
  function boxChoices(rule, tried, rng) {
    var r = pickRng(rng), pairs = tried && tried.length ? tried : [[1, applyRule(rule, 1)]];
    var ex = exprChoices(rule, pairs, r);
    return [{ text: ruleText(ex[0].rule), mistake: ex[0].mistake }, { text: ruleText(ex[1].rule), mistake: ex[1].mistake }];
  }

  global.RuleCorrCore = {
    PICS: PICS, STORIES: STORIES, LAB_KINDS: LAB_KINDS, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum,
    applyRule: applyRule, ruleText: ruleText, fitsAll: fitsAll, firstPairRules: firstPairRules,
    makeRule: makeRule, numWrongs: numWrongs, makeProblem: makeProblem,
    wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound,
    makeBox: makeBox, boxChoices: boxChoices
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.RuleCorrCore;
})(typeof window !== 'undefined' ? window : globalThis);
