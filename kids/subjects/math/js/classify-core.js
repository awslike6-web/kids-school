// 초등 2학년 1학기 '5. 분류하기' 순수 계산 (ClassifyCore, docs/math_2-1_classify_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var ATTRS = {
    color: [
      { key: 'red', label: '빨강', adj: '빨간' },
      { key: 'yellow', label: '노랑', adj: '노란' },
      { key: 'blue', label: '파랑', adj: '파란' }
    ],
    shape: [
      { key: 'circle', label: '원', adj: '원 모양' },
      { key: 'tri', label: '삼각형', adj: '삼각형 모양' },
      { key: 'square', label: '사각형', adj: '사각형 모양' }
    ],
    holes: [
      { key: 2, label: '구멍 2개', adj: '구멍이 2개인' },
      { key: 4, label: '구멍 4개', adj: '구멍이 4개인' }
    ]
  };

  var CRITERIA = [
    { key: 'color', label: '색깔' },
    { key: 'shape', label: '모양' },
    { key: 'holes', label: '구멍 수' }
  ];

  var CRITERION_POOL = {
    clear: ['색깔이 같은 것끼리', '모양이 같은 것끼리', '구멍 수가 같은 것끼리', '다리 수가 같은 것끼리', '바퀴 수가 같은 것끼리'],
    feeling: ['예뻐 보이는 것끼리', '내가 좋아하는 것끼리', '멋있어 보이는 것끼리', '귀여워 보이는 것끼리']
  };

  var PREPARE_TOPICS = [
    { word: '아이스크림', items: [{ emoji: '🍓', label: '딸기' }, { emoji: '🍫', label: '초코' }, { emoji: '🍦', label: '바닐라' }] },
    { word: '빵', items: [{ emoji: '🍞', label: '식빵' }, { emoji: '🍩', label: '도넛' }, { emoji: '🧁', label: '컵케이크' }] },
    { word: '과일', items: [{ emoji: '🍎', label: '사과' }, { emoji: '🍌', label: '바나나' }, { emoji: '🍇', label: '포도' }] }
  ];

  var BINGO_ITEMS = [
    { slot: '빨강', group: 'color', items: [{ emoji: '🍓', label: '딸기' }, { emoji: '🍎', label: '사과' }] },
    { slot: '노랑', group: 'color', items: [{ emoji: '🍌', label: '바나나' }, { emoji: '🌻', label: '해바라기' }] },
    { slot: '초록', group: 'color', items: [{ emoji: '🥒', label: '오이' }, { emoji: '🥦', label: '브로콜리' }] },
    { slot: '하늘', group: 'place', items: [{ emoji: '✈️', label: '비행기' }, { emoji: '🚁', label: '헬리콥터' }] },
    { slot: '땅', group: 'place', items: [{ emoji: '🚗', label: '자동차' }, { emoji: '🚌', label: '버스' }] },
    { slot: '물', group: 'place', items: [{ emoji: '🚢', label: '배' }, { emoji: '⛵', label: '돛단배' }] },
    { slot: '다리 없음', group: 'legs', items: [{ emoji: '🐟', label: '물고기' }, { emoji: '🐍', label: '뱀' }] },
    { slot: '다리 2개', group: 'legs', items: [{ emoji: '🐔', label: '닭' }, { emoji: '🐧', label: '펭귄' }] },
    { slot: '다리 4개', group: 'legs', items: [{ emoji: '🐶', label: '강아지' }, { emoji: '🐱', label: '고양이' }] }
  ];

  var FREE_FALLBACK = [
    { color: 'red', shape: 'tri', holes: 2 }, { color: 'red', shape: 'tri', holes: 4 },
    { color: 'red', shape: 'circle', holes: 2 }, { color: 'red', shape: 'square', holes: 4 },
    { color: 'yellow', shape: 'tri', holes: 2 }, { color: 'yellow', shape: 'circle', holes: 4 },
    { color: 'blue', shape: 'square', holes: 2 }
  ];

  var LAB_KINDS = {
    1: ['criterion-ok', 'criterion-of', 'which-basket'],
    3: ['sort-count', 'count-table', 'count-total'],
    4: ['result-most', 'result-diff', 'result-prepare']
  };

  var HINTS = {
    'feeling': '사람마다 다를 수 있어요',
    'clear-ok': '누가 해도 같은지 봐요',
    'other-attr': '무엇을 세는지 봐요',
    'wrong-basket': '색깔을 봐요',
    'no-value': '바구니 이름을 봐요',
    'count-slip': '하나씩 짚으며 세어요',
    'other-kind': '다시 세어 봐요',
    'skip-one': '한 칸도 빼지 말고 더해요',
    'add-slip': '다시 더해 봐요',
    'most-least-swap': '많은지 적은지 봐요',
    'add-instead': '더 많은 만큼이에요',
    'read-one': '어느 쪽이 많은지 봐요'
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
    eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], e: ['에', '에']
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

  var NATIVE_COUNT = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u25CF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '');
    s = s.replace(/□/g, '빈칸');
    s = s.replace(/(^|[^\d])(\d+)(개|묶음|마리)/g, function (_, pre, num, unit) {
      var n = parseInt(num, 10);
      return pre + (n >= 0 && n <= 12 ? NATIVE_COUNT[n] + ' ' + unit : num + unit);
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function critMeta(criterion) {
    for (var i = 0; i < CRITERIA.length; i++) if (CRITERIA[i].key === criterion) return CRITERIA[i];
    return CRITERIA[0];
  }
  function keyOf(item, criterion) { return item[criterion]; }
  function countBy(items, criterion) {
    var vals = ATTRS[criterion], counts = {}, i;
    for (i = 0; i < vals.length; i++) counts[vals[i].key] = 0;
    for (i = 0; i < items.length; i++) counts[items[i][criterion]] += 1;
    return counts;
  }
  function mostOf(items, criterion) {
    var vals = ATTRS[criterion], counts = countBy(items, criterion), best = vals[0], i;
    for (i = 1; i < vals.length; i++) {
      if (counts[vals[i].key] > counts[best.key]) best = vals[i];
    }
    return { key: best.key, label: best.label, n: counts[best.key] };
  }
  function hasAllValues(items, crit) {
    var counts = countBy(items, crit), vals = ATTRS[crit], i;
    for (i = 0; i < vals.length; i++) if (counts[vals[i].key] < 1) return false;
    return true;
  }
  function hasUniqueMax(items, crit) {
    var counts = countBy(items, crit), vals = ATTRS[crit], maxV = -1, cnt = 0, i;
    for (i = 0; i < vals.length; i++) if (counts[vals[i].key] > maxV) maxV = counts[vals[i].key];
    for (i = 0; i < vals.length; i++) if (counts[vals[i].key] === maxV) cnt += 1;
    return cnt === 1;
  }
  function checkOnlySplit(items, crit) {
    var vals = ATTRS[crit], groups = {}, i, j, k, other, oVals, seen, hasMulti, cross;
    for (i = 0; i < vals.length; i++) groups[vals[i].key] = [];
    for (i = 0; i < items.length; i++) groups[items[i][crit]].push(items[i]);
    for (i = 0; i < vals.length; i++) if (groups[vals[i].key].length < 2) return false;
    for (i = 0; i < CRITERIA.length; i++) {
      other = CRITERIA[i].key;
      if (other === crit) continue;
      oVals = ATTRS[other];
      hasMulti = false;
      for (j = 0; j < vals.length; j++) {
        seen = {};
        var g = groups[vals[j].key], uniq = 0;
        for (k = 0; k < g.length; k++) {
          if (!seen[g[k][other]]) { seen[g[k][other]] = true; uniq += 1; }
        }
        if (uniq >= 2) { hasMulti = true; break; }
      }
      if (!hasMulti) return false;
      cross = false;
      for (j = 0; j < oVals.length; j++) {
        var inG = 0;
        for (k = 0; k < vals.length; k++) {
          var g2 = groups[vals[k].key], m;
          for (m = 0; m < g2.length; m++) {
            if (g2[m][other] === oVals[j].key) { inG += 1; break; }
          }
        }
        if (inG >= 2) { cross = true; break; }
      }
      if (!cross) return false;
    }
    return true;
  }
  function randButton(r) {
    return {
      color: pickOne(ATTRS.color, r).key,
      shape: pickOne(ATTRS.shape, r).key,
      holes: pickOne(ATTRS.holes, r).key
    };
  }
  function makeItems(rng, n, opts) {
    var r = pickRng(rng), o = opts || {};
    return pickWithRetry(function () {
      var arr = [], i;
      for (i = 0; i < n; i++) arr.push(randButton(r));
      if (o.allValues) {
        for (i = 0; i < CRITERIA.length; i++) if (!hasAllValues(arr, CRITERIA[i].key)) return null;
      }
      if (o.uniqueMax) {
        for (i = 0; i < CRITERIA.length; i++) if (!hasUniqueMax(arr, CRITERIA[i].key)) return null;
      }
      if (o.onlySplit && !checkOnlySplit(arr, o.onlySplit)) return null;
      return arr;
    }, FREE_FALLBACK.slice(0, Math.min(n, FREE_FALLBACK.length)));
  }

  function makeBaskets(items, crit) {
    var vals = ATTRS[crit], out = [], i, j, g;
    for (i = 0; i < vals.length; i++) {
      g = [];
      for (j = 0; j < items.length; j++) if (items[j][crit] === vals[i].key) g.push(items[j]);
      out.push({ label: vals[i].label, swatch: { criterion: crit, key: vals[i].key }, items: g });
    }
    return out;
  }
  function makeTable(items, crit, blankIdx) {
    var vals = ATTRS[crit], counts = countBy(items, crit), kinds = [], values = [], i;
    for (i = 0; i < vals.length; i++) {
      kinds.push({ label: vals[i].label });
      values.push(counts[vals[i].key]);
    }
    return { head: critMeta(crit).label, rowHead: '단추의 수', kinds: kinds, values: values, blank: blankIdx, noTotal: true };
  }

  function numWrongs(ans, cands, rng) {
    var r = pickRng(rng), smalls = [], bigs = [], seen = {}, i, c;
    seen[ans] = true;
    for (i = 0; i < cands.length; i++) {
      c = cands[i];
      if (c && c.v >= 1 && c.v <= 10 && !seen[c.v]) {
        seen[c.v] = true;
        if (c.v < ans) smalls.push(c);
        else bigs.push(c);
      }
    }
    var fb = [2, -2, 3, -3, 1, -1], v;
    for (i = 0; i < fb.length; i++) {
      v = ans + fb[i];
      if (v >= 1 && v <= 10 && !seen[v]) {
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
      { text: picked[0].v + '개', mistake: picked[0].m },
      { text: picked[1].v + '개', mistake: picked[1].m }
    ];
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.mode) obj.mode = 'pick';
    if (!obj.speak) obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), crit, vals, board, baskets, i, j, idx, v, n, ans, ex, tbl, a, b;
    if (kind === 'criterion-ok') {
      var askClear = randInt(0, 1, r) === 0;
      ans = pickOne(askClear ? CRITERION_POOL.clear : CRITERION_POOL.feeling, r);
      ex = askClear
        ? josa(ans, 'eun') + ' 누가 나누어도 결과가 같은 ' + josa('기준', 'ieyo') + '.'
        : josa(ans, 'eun') + ' 사람마다 생각이 다를 수 있는 ' + josa('기준', 'ieyo') + '.';
      return finishProblem({
        kind: kind, askClear: askClear,
        question: askClear ? '누가 나누어도 같은 기준은?' : '사람마다 다를 수 있는 기준은?',
        answerText: ans, explain: ex
      });
    }
    if (kind === 'criterion-of') {
      crit = pickOne(CRITERIA, r).key;
      board = makeItems(r, randInt(6, 8, r), { onlySplit: crit });
      baskets = makeBaskets(board, crit);
      ans = critMeta(crit).label;
      return finishProblem({
        kind: kind, criterion: crit,
        order: ['색깔', '모양', '구멍 수'],
        baskets: baskets, hideLabels: true,
        question: '무엇에 따라 나누었나요?', answerText: ans,
        explain: '바구니마다 ' + josa(ans, 'i') + ' 같은 단추끼리 모았으니 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'which-basket') {
      crit = pickOne(['color', 'shape'], r);
      vals = ATTRS[crit];
      board = pickWithRetry(function () {
        var arr = makeItems(r, randInt(6, 8, r));
        return hasAllValues(arr, crit) ? arr : null;
      }, FREE_FALLBACK.slice(0, 7));
      baskets = makeBaskets(board, crit);
      var newItem = randButton(r), order = [];
      for (i = 0; i < vals.length; i++) {
        order.push(vals[i].label);
        if (vals[i].key === newItem[crit]) ans = vals[i].label;
      }
      var cLabel = critMeta(crit).label;
      return finishProblem({
        kind: kind, criterion: crit, order: order,
        baskets: baskets, newItem: newItem,
        question: '이 단추는 어느 바구니에 넣어요?', answerText: ans,
        explain: '새 단추의 ' + josa(cLabel, 'eun') + ' ' + ans + '이니 ' + ans + ' ' + josa('바구니', 'ieyo') + '.'
      });
    }
    if (kind === 'sort-count') {
      board = makeItems(r, randInt(7, 9, r), { allValues: true });
      var cands = [];
      for (i = 0; i < CRITERIA.length; i++) {
        var ck = CRITERIA[i].key, cs = countBy(board, ck), vs = ATTRS[ck];
        for (j = 0; j < vs.length; j++) {
          if (cs[vs[j].key] >= 2 && cs[vs[j].key] <= 6) cands.push({ crit: ck, val: vs[j], n: cs[vs[j].key] });
        }
      }
      var picked = pickOne(cands, r);
      ans = picked.n + '개';
      return finishProblem({
        kind: kind, criterion: picked.crit, target: picked.val.key, n: picked.n, board: board,
        question: picked.val.adj + ' 단추는 몇 개예요?', answerText: ans,
        explain: picked.val.adj + ' 단추를 하나씩 세면 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'count-table') {
      board = makeItems(r, randInt(7, 9, r), { allValues: true });
      var tCands = [];
      for (i = 0; i < CRITERIA.length; i++) {
        var tk = CRITERIA[i].key, tcs = countBy(board, tk), tvs = ATTRS[tk];
        for (j = 0; j < tvs.length; j++) {
          if (tcs[tvs[j].key] >= 2 && tcs[tvs[j].key] <= 6) tCands.push({ crit: tk, idx: j, val: tvs[j], n: tcs[tvs[j].key] });
        }
      }
      var tp = pickOne(tCands, r);
      tbl = makeTable(board, tp.crit, tp.idx);
      ans = tp.n + '개';
      return finishProblem({
        kind: kind, criterion: tp.crit, n: tp.n, board: board, table: tbl,
        question: '□에 알맞은 수는?', answerText: ans,
        explain: tp.val.adj + ' 단추는 ' + ans + '이므로 빈칸에 알맞은 수는 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'count-total') {
      crit = pickOne(CRITERIA, r).key;
      board = makeItems(r, randInt(7, 9, r), { allValues: true });
      tbl = makeTable(board, crit, -1);
      n = board.length; ans = n + '개';
      return finishProblem({
        kind: kind, criterion: crit, n: n, table: tbl,
        question: '단추는 모두 몇 개예요?', answerText: ans,
        explain: tbl.values.map(function (v) { return v + '개'; }).join(', ') + '를 모두 더하면 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'result-most') {
      crit = pickOne(['color', 'shape'], r);
      vals = ATTRS[crit];
      board = pickWithRetry(function () {
        var arr = makeItems(r, randInt(6, 9, r));
        if (!hasAllValues(arr, crit)) return null;
        var cs = countBy(arr, crit);
        if (cs[vals[0].key] === cs[vals[1].key] || cs[vals[1].key] === cs[vals[2].key] || cs[vals[0].key] === cs[vals[2].key]) return null;
        return arr;
      }, FREE_FALLBACK.slice(0, 7));
      baskets = makeBaskets(board, crit);
      var askMost = randInt(0, 1, r) === 0, counts = countBy(board, crit);
      var bestIdx = 0, worstIdx = 0, mOrder = [];
      for (i = 0; i < vals.length; i++) {
        mOrder.push(vals[i].label);
        if (counts[vals[i].key] > counts[vals[bestIdx].key]) bestIdx = i;
        if (counts[vals[i].key] < counts[vals[worstIdx].key]) worstIdx = i;
      }
      var winIdx = askMost ? bestIdx : worstIdx, loseIdx = askMost ? worstIdx : bestIdx;
      ans = vals[winIdx].label;
      return finishProblem({
        kind: kind, criterion: crit, askMost: askMost, order: mOrder,
        baskets: baskets, loseLabel: vals[loseIdx].label,
        question: askMost ? '가장 많은 바구니는?' : '가장 적은 바구니는?', answerText: ans,
        explain: josa(ans, 'i') + ' ' + counts[vals[winIdx].key] + '개로 가장 ' + (askMost ? '많으니 ' : '적으니 ') + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'result-diff') {
      crit = pickOne(['color', 'shape'], r);
      vals = ATTRS[crit];
      var pickedPair = pickWithRetry(function () {
        var arr = makeItems(r, randInt(6, 9, r));
        if (!hasAllValues(arr, crit)) return null;
        var cs = countBy(arr, crit), ps = [];
        for (i = 0; i < 3; i++) {
          for (j = 0; j < 3; j++) {
            var d = cs[vals[i].key] - cs[vals[j].key];
            if (d >= 2 && d <= 4) ps.push({ arr: arr, a: i, b: j, va: cs[vals[i].key], vb: cs[vals[j].key], diff: d });
          }
        }
        return ps.length ? pickOne(ps, r) : null;
      }, { arr: FREE_FALLBACK.slice(0, 7), a: 0, b: 2, va: 4, vb: 1, diff: 3 });
      baskets = makeBaskets(pickedPair.arr, crit);
      a = vals[pickedPair.a]; b = vals[pickedPair.b];
      ans = pickedPair.diff + '개';
      return finishProblem({
        kind: kind, criterion: crit, baskets: baskets,
        va: pickedPair.va, vb: pickedPair.vb, diff: pickedPair.diff,
        // 모양은 「원 모양 단추」로 쓰면 25자를 넘어 「원 단추」로 줄임(시험에서 찾음)
        question: josa((crit === 'shape' ? a.label : a.adj) + ' 단추', 'i') + ' ' + (crit === 'shape' ? b.label : b.adj + ' 단추') + '보다 몇 개 더 많아요?',
        answerText: ans,
        explain: pickedPair.va + '에서 ' + josaNum(pickedPair.vb, 'eul') + ' 빼면 ' + pickedPair.diff + '이므로 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'result-prepare') {
      var topic = pickOne(PREPARE_TOPICS, r), total = randInt(6, 8, r);
      var cnts = pickWithRetry(function () {
        var c0 = randInt(1, total - 2, r), c1 = randInt(1, total - c0 - 1, r), c2 = total - c0 - c1;
        var arr = [c0, c1, c2], mx = Math.max(c0, c1, c2), mc = 0;
        for (i = 0; i < 3; i++) if (arr[i] === mx) mc += 1;
        return mc === 1 ? arr : null;
      }, [4, 2, 1]);
      var cards = [], maxI = 0, minI = 0;
      for (i = 0; i < 3; i++) {
        if (cnts[i] > cnts[maxI]) maxI = i;
        if (cnts[i] < cnts[minI]) minI = i;
        for (j = 0; j < cnts[i]; j++) cards.push({ emoji: topic.items[i].emoji, label: topic.items[i].label });
      }
      ans = topic.items[maxI].label;
      return finishProblem({
        kind: kind, cards: shuffle(cards, r), minLabel: topic.items[minI].label,
        fact: '가게에서 오늘 팔린 ' + josa(topic.word, 'ieyo'),
        question: '내일 무엇을 더 준비할까요?', answerText: ans,
        explain: josa(ans, 'i') + ' ' + cnts[maxI] + '개로 가장 많이 팔렸으니 ' + josa(ans, 'ieyo') + '.'
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, out = [], ans = p.answerText, i, j, half = randInt(0, 1, r) === 0;
    if (k === 'criterion-ok') {
      var pool = shuffle(p.askClear ? CRITERION_POOL.feeling : CRITERION_POOL.clear, r);
      var m = p.askClear ? 'feeling' : 'clear-ok';
      return [{ text: pool[0], mistake: m }, { text: pool[1], mistake: m }];
    }
    if (k === 'criterion-of' || k === 'which-basket') {
      var m2 = k === 'criterion-of' ? 'other-attr' : 'wrong-basket';
      for (i = 0; i < p.order.length; i++) if (p.order[i] !== ans) out.push({ text: p.order[i], mistake: m2 });
      return out;
    }
    if (k === 'sort-count') {
      var cs = [{ v: p.n + (half ? 1 : -1), m: 'count-slip' }];
      for (i = 0; i < CRITERIA.length; i++) {
        if (CRITERIA[i].key === p.criterion) continue;
        var oc = countBy(p.board, CRITERIA[i].key), ov = ATTRS[CRITERIA[i].key];
        for (j = 0; j < ov.length; j++) if (oc[ov[j].key] !== p.n) cs.push({ v: oc[ov[j].key], m: 'other-attr' });
      }
      return numWrongs(p.n, cs, r);
    }
    if (k === 'count-table') {
      var tc = [{ v: p.n + (half ? 1 : -1), m: 'count-slip' }];
      for (i = 0; i < p.table.values.length; i++) {
        if (i !== p.table.blank) tc.push({ v: p.table.values[i], m: 'other-kind' });
      }
      return numWrongs(p.n, tc, r);
    }
    if (k === 'count-total') {
      var totCands = [];
      for (i = 0; i < p.table.values.length; i++) totCands.push({ v: p.n - p.table.values[i], m: 'skip-one' });
      totCands.push({ v: p.n + 1, m: 'add-slip' });
      totCands.push({ v: p.n + 2, m: 'add-slip' });
      return numWrongs(p.n, totCands, r);
    }
    if (k === 'result-most') {
      out.push({ text: p.loseLabel, mistake: 'most-least-swap' });
      for (i = 0; i < p.order.length; i++) {
        if (p.order[i] !== ans && p.order[i] !== p.loseLabel) out.push({ text: p.order[i], mistake: 'other-kind' });
      }
      return out;
    }
    if (k === 'result-diff') {
      return numWrongs(p.diff, [
        { v: p.va + p.vb, m: 'add-instead' },
        { v: p.va, m: 'read-one' },
        { v: p.diff - 1, m: 'count-slip' },
        { v: p.diff + 1, m: 'count-slip' }
      ], r);
    }
    if (k === 'result-prepare') {
      out.push({ text: p.minLabel, mistake: 'most-least-swap' });
      var seenL = {}; seenL[ans] = true; seenL[p.minLabel] = true;
      for (i = 0; i < p.cards.length; i++) {
        if (!seenL[p.cards[i].label]) { out.push({ text: p.cards[i].label, mistake: 'other-kind' }); break; }
      }
      return out;
    }
    return out;
  }

  function hintFor(mistake, p) {
    if (mistake === 'other-attr') {
      return p && p.kind === 'criterion-of' ? '바구니마다 같은 것을 찾아요' : '무엇을 세는지 봐요';
    }
    if (mistake === 'wrong-basket') {
      if (p && p.criterion === 'shape') return '모양을 봐요';
      if (p && p.criterion === 'holes') return '구멍을 세어 봐요';
      return '색깔을 봐요';
    }
    if (mistake === 'other-kind') {
      return p && (p.kind === 'count-table' || p.kind === 'sort-count') ? '빈칸 위 이름을 봐요' : '다시 세어 봐요';
    }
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

  function makeSortRound(rng, criterion) {
    var r = pickRng(rng), crit = criterion || pickOne(CRITERIA, r).key, vals = ATTRS[crit], values = [], i;
    for (i = 0; i < vals.length; i++) values.push({ key: vals[i].key, label: vals[i].label, swatch: { criterion: crit, key: vals[i].key } });
    var items = pickWithRetry(function () {
      var arr = makeItems(r, randInt(6, 8, r));
      return hasAllValues(arr, crit) ? arr : null;
    }, FREE_FALLBACK.slice(0, 7));
    var intro = josa(critMeta(crit).label, 'e') + ' 따라 나누어요';
    return { criterion: crit, values: values, items: items, intro: intro, speak: speakText(intro) };
  }

  function countShape(items, crit) {
    var c = countBy(items, crit), k, v = [];
    for (k in c) if (Object.prototype.hasOwnProperty.call(c, k)) v.push(c[k]);
    return v.sort(function (x, y) { return y - x; }).join(',');
  }

  function makeFreeSort(rng) {
    // 색깔과 모양의 개수 모양이 같으면(둘 다 4·2·1) 「기준이 바뀌면 결과가 달라요」가 화면과 어긋남(화면 확인)
    var r = pickRng(rng);
    var items = pickWithRetry(function () {
      var arr = makeItems(r, randInt(7, 8, r), { allValues: true, uniqueMax: true });
      return countShape(arr, 'color') !== countShape(arr, 'shape') ? arr : null;
    }, FREE_FALLBACK.slice());
    return { items: items };
  }

  function makeBingo(rng) {
    var r = pickRng(rng), out = [], i, entry, it, call;
    for (i = 0; i < BINGO_ITEMS.length; i++) {
      entry = BINGO_ITEMS[i];
      it = pickOne(entry.items, r);
      if (entry.group === 'color') call = it.emoji + ' ' + josa(it.label, 'eun') + ' 무슨 색 바구니?';
      else if (entry.group === 'place') call = it.emoji + ' ' + josa(it.label, 'eun') + ' 어디로 다니는 탈것?';
      else call = '다리 수로 나누면 ' + it.emoji + ' ' + josa(it.label, 'eun') + ' 어디?';
      out.push({ kind: 'bingo-' + entry.group, call: call, speak: speakText(call), answerText: entry.slot });
    }
    return shuffle(out, r);
  }

  global.ClassifyCore = {
    ATTRS: ATTRS, CRITERIA: CRITERIA, CRITERION_POOL: CRITERION_POOL,
    PREPARE_TOPICS: PREPARE_TOPICS, BINGO_ITEMS: BINGO_ITEMS, FREE_FALLBACK: FREE_FALLBACK,
    LAB_KINDS: LAB_KINDS, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum, speakText: speakText,
    keyOf: keyOf, countBy: countBy, makeItems: makeItems, numWrongs: numWrongs,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor,
    makeRound: makeRound, makeSortRound: makeSortRound, makeFreeSort: makeFreeSort,
    mostOf: mostOf, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.ClassifyCore;
})(typeof window !== 'undefined' ? window : globalThis);
