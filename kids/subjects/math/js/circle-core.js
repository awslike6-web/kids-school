// 초등 3학년 2학기 '3. 원' 순수 계산 (CircleCore, docs/math_3-2_circle_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;
  var LAB_KINDS = {
    1: ['center-find', 'center-same', 'center-pin'],
    2: ['name-radius', 'name-diameter', 'longest'],
    3: ['r-to-d', 'd-to-r', 'compare'],
    4: ['compass-r', 'compass-d', 'compass-pick'],
    5: ['chain-row', 'chain-center', 'pattern']
  };
  var KIND_ORDER = (function () {
    var out = [], lab, list, i;
    for (lab = 1; lab <= 5; lab++) {
      list = LAB_KINDS[lab];
      for (i = 0; i < list.length; i++) out.push(list[i]);
    }
    return out;
  })();
  var HINTS = {
    'not-center': '원의 한가운데를 찾아요',
    'same-length': '지름은 반지름의 2배예요',
    'half-instead': '반으로 나누면 반지름이에요',
    'double-instead': '반지름은 지름의 반이에요',
    'chord': '원의 중심을 지나는지 봐요',
    'inner': '끝이 원 위에 있는지 봐요',
    'mix-rd': '지름을 반지름으로 바꿔 봐요',
    'r-not-d': '원 하나의 길이는 지름이에요',
    'count-slip': '원이 몇 개인지 세어요',
    'ends-not-centers': '중심끼리 이은 길이예요',
    'pattern-mix': '무엇이 바뀌는지 봐요',
    'open-d': '반지름만큼 벌려요',
    'guess-diff': '한 원의 반지름은 모두 같아요',
    'outside': '원의 한가운데 점이에요',
    'double-twice': '반지름의 2배만 해요',
    'size-slip': '모두 지름으로 바꿔 견줘요'
  };
  var JAMO = {
    'ㄱ': '기역', 'ㄴ': '니은', 'ㄷ': '디귿',
    'ㄹ': '리을', 'ㅁ': '미음', 'ㅂ': '비읍', 'ㅇ': '이응'
  };
  var BADGES = ['가', '나', '다'];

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
  function shuffle(arr, rng) {
    var copy = arr.slice(), i, j, tmp;
    for (i = copy.length - 1; i > 0; i--) {
      j = randInt(0, i, rng);
      tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function josaNum(n, pair) {
    var ones = Math.abs(n | 0) % 10;
    var hasBatchim = ones === 0 || ones === 1 || ones === 3 || ones === 6 || ones === 7 || ones === 8;
    if (pair === 'iga') return hasBatchim ? '이' : '가';
    if (pair === 'eul') return hasBatchim ? '을' : '를';
    return hasBatchim ? '은' : '는';
  }
  function jamoName(ch) { return JAMO[ch] || ch; }
  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0F]/g, '');
    s = s.replace(/(^|,\s*)([가나다])\s+(반지름|지름)/g, '$1$2 원은 $3');
    if (/^(가|나|다)$/.test(s)) s = s + ' 선분';
    s = s.replace(/(\d+)\s*=\s*/g, function (_, n) { return n + josaNum(Number(n), 'eunneun') + ' '; });
    s = s.replace(/\u00D7/g, ' 곱하기 ').replace(/\u00F7/g, ' 나누기 ').replace(/=/g, '').replace(/cm/gi, '센티미터');
    s = s.replace(/선분\s*([ㄱ-ㅎ])([ㄱ-ㅎ])/g, function (_, a, b) {
      return '선분 ' + jamoName(a) + ' ' + jamoName(b);
    });
    s = s.replace(/(^|\s)([ㄱ-ㅎ])([ㄱ-ㅎ])(?=$|[\s,.?!]|은|는|이|가|을|를|과|와|까지|의|도|로)/g, function (_, sp, a, b) {
      return sp + jamoName(a) + ' ' + jamoName(b);
    });
    s = s.replace(/(^|\s)([ㄱ-ㅎ])(?=$|[\s,.?!]|은|는|이|가|을|를|과|와|까지|의|도|로)/g, function (_, sp, a) {
      return sp + jamoName(a);
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }
  function chainLength(n, r, mode) {
    return mode === 'centers' ? 2 * r * (n - 1) : 2 * r * n;
  }

  function angDiff(a, b) {
    var d = Math.abs((a - b) % 360);
    return d > 180 ? 360 - d : d;
  }
  function allApart(list, minSep) {
    var j, k;
    for (j = 0; j < list.length; j++) {
      for (k = j + 1; k < list.length; k++) {
        if (angDiff(list[j], list[k]) < minSep) return false;
      }
    }
    return true;
  }
  function pickAngles(count, minSep, rng) {
    var i, t, a, ok, out, j;
    for (t = 0; t < MAX_TRIES; t++) {
      out = [];
      for (i = 0; i < count; i++) {
        a = randInt(0, 359, rng);
        ok = true;
        for (j = 0; j < out.length; j++) {
          if (angDiff(a, out[j]) < minSep) { ok = false; break; }
        }
        if (ok) out.push(a);
      }
      if (out.length === count) return out;
    }
    out = [];
    for (i = 0; i < count; i++) out.push((i * Math.floor(360 / count)) % 360);
    return out;
  }
  function pickChordsAndDiameter(chordCount, hasDiam, rng) {
    var t, angles, dBase, i, c1, diff;
    for (t = 0; t < MAX_TRIES; t++) {
      angles = [];
      if (hasDiam) { dBase = randInt(0, 179, rng); angles.push(dBase, dBase + 180); }
      for (i = 0; i < chordCount; i++) {
        c1 = randInt(0, 359, rng);
        diff = randInt(60, 145, rng) * (randInt(0, 1, rng) === 0 ? 1 : -1);
        angles.push(c1, (c1 + diff + 360) % 360);
      }
      if (allApart(angles, 40)) return angles;
    }
    return hasDiam
      ? (chordCount === 2 ? [10, 190, 60, 130, 240, 315] : [15, 195, 70, 140])
      : [20, 110, 200, 290];
  }

  function pt(name, angle, at, dist) {
    return { name: name, angle: angle, at: at, dist: dist };
  }
  function seg(from, to, badge, label, role) {
    return { from: from, to: to, badge: badge, label: label, role: role };
  }
  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }
  function makeSegProblem(kind, question, answerText, points, segs, rng) {
    return finishProblem({
      kind: kind,
      question: question,
      fact: '',
      answerText: answerText,
      segRoles: segs.map(function (s) { return { badge: s.badge, role: s.role }; }),
      figure: {
        r: randInt(3, 7, rng),
        showCenter: true,
        points: points,
        segments: segs.map(function (s) {
          return { from: s.from, to: s.to, badge: s.badge, label: s.label };
        })
      }
    });
  }

  function makeCenterFind(rng) {
    var names = shuffle(['ㄱ', 'ㄴ', 'ㄷ'], rng);
    var angles = pickAngles(2, 60, rng);
    var points = [
      pt(names[0], 0, 'center', 0),
      pt(names[1], angles[0], 'inside', randInt(35, 65, rng) / 100),
      pt(names[2], angles[1], 'inside', randInt(35, 65, rng) / 100)
    ];
    return finishProblem({
      kind: 'center-find',
      question: '원의 중심은 어느 점일까요?',
      fact: '',
      answerText: names[0],
      figure: { r: randInt(3, 7, rng), showCenter: false, points: shuffle(points, rng), segments: [] }
    });
  }
  function makeCenterSame(rng) {
    var rad = randInt(2, 9, rng);
    var angles = pickAngles(3, 50, rng);
    return finishProblem({
      kind: 'center-same',
      r: rad,
      question: '선분 ㅇㄴ은 몇 cm일까요?',
      fact: '',
      answerText: rad + 'cm',
      figure: {
        r: rad,
        showCenter: true,
        points: [pt('ㅇ', 0, 'center', 0), pt('ㄱ', angles[0], 'circle', 1), pt('ㄴ', angles[1], 'circle', 1), pt('ㄷ', angles[2], 'circle', 1)],
        segments: [{ from: 'ㅇ', to: 'ㄱ', badge: '', label: rad + 'cm' }, { from: 'ㅇ', to: 'ㄴ', badge: '', label: '' }]
      }
    });
  }
  function makeCenterPin() {
    return finishProblem({ kind: 'center-pin', question: '원을 그릴 때 움직이지 않는 점은?', fact: '', answerText: '원의 중심' });
  }
  function makeNameRadius(rng) {
    var useDiam = randInt(0, 1, rng) === 0;
    var badges = shuffle(BADGES, rng);
    var angles = pickAngles(4, 42, rng), i, cand, c1, base;
    for (i = 0; i < MAX_TRIES; i++) {
      if (useDiam) {
        base = randInt(0, 179, rng);
        cand = [randInt(0, 359, rng), randInt(0, 359, rng), base, (base + 180) % 360];
      } else {
        c1 = randInt(0, 359, rng);
        cand = [randInt(0, 359, rng), randInt(0, 359, rng), c1, (c1 + randInt(60, 145, rng) + 360) % 360];
      }
      if (allApart(cand, 40)) { angles = cand; break; }
    }
    return makeSegProblem('name-radius', '반지름은 어느 선분일까요?', badges[0], [
      pt('', 0, 'center', 0),
      pt('', angles[0], 'circle', 1),
      pt('', angles[1], 'inside', randInt(35, 65, rng) / 100),
      pt('', angles[2], 'circle', 1),
      pt('', angles[3], 'circle', 1)
    ], [
      seg(0, 1, badges[0], '', 'radius'),
      seg(0, 2, badges[1], '', 'inner'),
      seg(3, 4, badges[2], '', useDiam ? 'same-length' : 'chord')
    ], rng);
  }
  function makeNameDiameter(rng) {
    var badges = shuffle(BADGES, rng);
    var pts = [15, 195, 65, 140, 260], t, base, c1, cand;
    for (t = 0; t < MAX_TRIES; t++) {
      base = randInt(0, 179, rng);
      c1 = randInt(0, 359, rng);
      cand = [base, base + 180, c1, (c1 + randInt(60, 145, rng)) % 360, randInt(0, 359, rng)];
      if (allApart(cand, 40)) { pts = cand; break; }
    }
    return makeSegProblem('name-diameter', '지름은 어느 선분일까요?', badges[0], [
      pt('', 0, 'center', 0),
      pt('', pts[0], 'circle', 1), pt('', pts[1], 'circle', 1),
      pt('', pts[2], 'circle', 1), pt('', pts[3], 'circle', 1), pt('', pts[4], 'circle', 1)
    ], [
      seg(1, 2, badges[0], '', 'diameter'),
      seg(3, 4, badges[1], '', 'chord'),
      seg(0, 5, badges[2], '', 'same-length')
    ], rng);
  }
  function makeLongest(rng) {
    var badges = shuffle(BADGES, rng);
    var angs = pickChordsAndDiameter(2, true, rng);
    var points = [], i;
    for (i = 0; i < 6; i++) points.push(pt('', angs[i], 'circle', 1));
    return makeSegProblem('longest', '가장 긴 선분은?', badges[0], points, [
      seg(0, 1, badges[0], '', 'diameter'),
      seg(2, 3, badges[1], '', 'chord'),
      seg(4, 5, badges[2], '', 'chord')
    ], rng);
  }
  function makeRToD(rng) {
    var rad = randInt(2, 9, rng), ang = randInt(0, 359, rng);
    return finishProblem({
      kind: 'r-to-d', r: rad, question: '지름은 몇 cm일까요?', fact: '', answerText: (2 * rad) + 'cm',
      figure: {
        r: rad, showCenter: true,
        points: [pt('ㅇ', 0, 'center', 0), pt('ㄱ', ang, 'circle', 1)],
        segments: [{ from: 'ㅇ', to: 'ㄱ', badge: '', label: rad + 'cm' }]
      }
    });
  }
  function makeDToR(rng) {
    var rad = randInt(2, 9, rng), d = 2 * rad, ang = randInt(0, 179, rng);
    return finishProblem({
      kind: 'd-to-r', r: rad, d: d, question: '반지름은 몇 cm일까요?', fact: '', answerText: rad + 'cm',
      figure: {
        r: rad, showCenter: true,
        points: [pt('ㄱ', ang, 'circle', 1), pt('ㄴ', ang + 180, 'circle', 1)],
        segments: [{ from: 'ㄱ', to: 'ㄴ', badge: '', label: d + 'cm' }]
      }
    });
  }
  function makeCompare(rng) {
    var ask = randInt(0, 1, rng) === 0 ? 'big' : 'small';
    var names = shuffle(BADGES, rng);
    var ansItem, trapItem, slipItem, rAns, dTrap, rOther, dAns, rTrap, dOther;
    if (ask === 'big') {
      rAns = randInt(4, 6, rng);
      dTrap = randInt(rAns + 1, Math.min(9, 2 * rAns - 1), rng);
      rOther = randInt(2, rAns - 1, rng);
      if (2 * rOther === dTrap) rOther = rOther > 2 ? rOther - 1 : rOther + 1;
      if (2 * rOther >= 2 * rAns || 2 * rOther === dTrap) rOther = 2;
      ansItem = { name: names[0], kind: 'r', len: rAns, role: 'answer' };
      trapItem = { name: names[1], kind: 'd', len: dTrap, role: 'mix-rd' };
      slipItem = { name: names[2], kind: 'r', len: rOther, role: 'size-slip' };
    } else {
      dAns = randInt(4, 7, rng);
      rTrap = randInt(Math.floor(dAns / 2) + 1, dAns - 1, rng);
      dOther = randInt(dAns + 1, 9, rng);
      if (dOther === 2 * rTrap) dOther = dOther < 9 ? dOther + 1 : dAns + 1;
      if (dOther === 2 * rTrap || dOther <= dAns) return makeCompare(rng);
      ansItem = { name: names[0], kind: 'd', len: dAns, role: 'answer' };
      trapItem = { name: names[1], kind: 'r', len: rTrap, role: 'mix-rd' };
      slipItem = { name: names[2], kind: 'd', len: dOther, role: 'size-slip' };
    }
    var ordered = [ansItem, trapItem, slipItem].sort(function (a, b) { return a.name < b.name ? -1 : 1; });
    var parts = [], items = [], i, it;
    for (i = 0; i < ordered.length; i++) {
      it = ordered[i];
      parts.push(it.name + ' ' + (it.kind === 'r' ? '반지름 ' : '지름 ') + it.len + 'cm');
      items.push({ name: it.name, kind: it.kind, len: it.len });
    }
    return finishProblem({
      kind: 'compare', ask: ask, items: items,
      compareRoles: [{ name: trapItem.name, role: 'mix-rd' }, { name: slipItem.name, role: 'size-slip' }],
      fact: parts.join(', '),
      question: ask === 'big' ? '가장 큰 원은 어느 것일까요?' : '가장 작은 원은 어느 것일까요?',
      answerText: ansItem.name
    });
  }
  function makeCompassDraw(kind, target, given, len, question) {
    return finishProblem({
      kind: kind, target: target, given: given, len: len, max: 10,
      wrongHint: { tooBig: '원이 너무 커요', tooSmall: '원이 너무 작아요', openD: '반지름만큼 벌려요' },
      question: question, fact: '', answerText: target + 'cm'
    });
  }
  function makeCompassR(rng) {
    var rad = randInt(2, 8, rng);
    return makeCompassDraw('compass-r', rad, 'r', rad, '반지름이 ' + rad + 'cm인 원을 그려요');
  }
  function makeCompassD(rng) {
    var dList = [4, 6, 8, 10];
    var d = dList[randInt(0, dList.length - 1, rng)];
    return makeCompassDraw('compass-d', d / 2, 'd', d, '지름이 ' + d + 'cm인 원을 그려요');
  }
  function makeCompassPick(rng) {
    var rad = randInt(2, 9, rng);
    return finishProblem({
      kind: 'compass-pick', r: rad,
      question: '반지름 ' + rad + 'cm 원은 몇 cm 벌려요?', fact: '', answerText: rad + 'cm'
    });
  }
  function makeChain(kind, rng) {
    var n = randInt(3, 5, rng), rad = randInt(1, 6, rng);
    var mode = kind === 'chain-center' ? 'centers' : 'row';
    return finishProblem({
      kind: kind, n: n, r: rad, chainMode: mode,
      fact: '반지름 ' + rad + 'cm 원 ' + n + '개를 이었어요',
      question: '선분 ㄱㄴ은 몇 cm일까요?',
      answerText: chainLength(n, rad, mode) + 'cm'
    });
  }
  function patternSentence(rule, k, dir) {
    var dWord = dir === 'down' ? '아래로 ' : '오른쪽으로 ';
    if (rule === 'grow') return '중심은 그대로, 반지름이 ' + k + '칸씩 커져요';
    if (rule === 'move') return '반지름은 그대로, 중심이 ' + dWord + k + '칸씩 옮겨져요';
    return '중심이 ' + dWord + k + '칸씩, 반지름도 1칸씩 커져요';
  }
  function makePattern(rng) {
    var rules = ['grow', 'move', 'both'];
    var rule = rules[randInt(0, 2, rng)];
    var k = rule === 'grow' ? 1 : randInt(1, 2, rng);
    var dir = rule === 'move' ? (randInt(0, 1, rng) === 0 ? 'right' : 'down') : 'right';
    var list = [], cx, cy, rad, i;
    if (rule === 'grow') {
      cx = randInt(4, 10, rng); cy = randInt(3, 6, rng);
      for (i = 0; i < 3; i++) list.push({ cx: cx, cy: cy, r: 1 + i * k });
    } else if (rule === 'move') {
      rad = randInt(1, 2, rng);
      if (dir === 'right') {
        cx = randInt(rad, 14 - rad - 2 * k, rng); cy = randInt(rad + 1, 9 - rad - 1, rng);
        for (i = 0; i < 3; i++) list.push({ cx: cx + i * k, cy: cy, r: rad });
      } else {
        cx = randInt(rad + 1, 14 - rad - 1, rng); cy = randInt(rad, 9 - rad - 2 * k, rng);
        for (i = 0; i < 3; i++) list.push({ cx: cx, cy: cy + i * k, r: rad });
      }
    } else {
      cx = randInt(2, 11 - 2 * k, rng); cy = randInt(3, 6, rng);
      for (i = 0; i < 3; i++) list.push({ cx: cx + i * k, cy: cy, r: 1 + i });
    }
    return finishProblem({
      kind: 'pattern', rule: rule, k: k, dir: dir, list: list,
      question: '어떤 규칙인가요?', fact: '', answerText: patternSentence(rule, k, dir)
    });
  }

  var MAKERS = {
    'center-find': makeCenterFind, 'center-same': makeCenterSame, 'center-pin': makeCenterPin,
    'name-radius': makeNameRadius, 'name-diameter': makeNameDiameter, 'longest': makeLongest,
    'r-to-d': makeRToD, 'd-to-r': makeDToR, 'compare': makeCompare,
    'compass-r': makeCompassR, 'compass-d': makeCompassD, 'compass-pick': makeCompassPick,
    'chain-row': function (r) { return makeChain('chain-row', r); },
    'chain-center': function (r) { return makeChain('chain-center', r); },
    'pattern': makePattern
  };
  function tryProblem(kind, r) { return MAKERS[kind] ? MAKERS[kind](r) : null; }
  function fallbackProblem(kind) { return tryProblem(kind, fallbackRng) || makeCenterPin(); }
  function makeProblem(kind, rng) {
    var r = pickRng(rng), i, p;
    for (i = 0; i < MAX_TRIES; i++) {
      p = tryProblem(kind, r);
      if (p) return p;
    }
    return fallbackProblem(kind);
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0;
    var out = [], used = {}, k = p.kind, i, item, val, stepBase;
    used[p.answerText] = true;
    function pushChoice(text, mistake) {
      if (out.length >= 2 || !text || used[text]) return;
      used[text] = true;
      out.push({ text: text, mistake: mistake });
    }
    function pushCm(num, mistake) {
      if (typeof num === 'number' && !isNaN(num) && num >= 1) pushChoice(num + 'cm', mistake);
    }
    function fillCm(ansNum, radStep) {
      var step = radStep || 1;
      for (i = 1; i <= 12 && out.length < 2; i++) {
        pushCm(ansNum + i * step, 'count-slip');
        if (out.length < 2) pushCm(ansNum - i * step, 'count-slip');
      }
      for (i = 1; i <= 12 && out.length < 2; i++) {
        pushCm(ansNum + i, 'count-slip');
        if (out.length < 2) pushCm(ansNum - i, 'count-slip');
      }
    }
    if (k === 'center-find') {
      for (i = 0; i < p.figure.points.length; i++) {
        item = p.figure.points[i];
        if (item.name !== p.answerText) pushChoice(item.name, 'not-center');
      }
      return out;
    }
    if (k === 'center-pin') {
      pushChoice('원 위의 점', 'not-center');
      pushChoice('원 바깥의 점', 'outside');
      return out;
    }
    if (k === 'name-radius' || k === 'name-diameter' || k === 'longest') {
      for (i = 0; i < p.segRoles.length; i++) {
        item = p.segRoles[i];
        if (item.badge !== p.answerText) pushChoice(item.badge, item.role);
      }
      return out;
    }
    if (k === 'compare') {
      for (i = 0; i < p.compareRoles.length; i++) pushChoice(p.compareRoles[i].name, p.compareRoles[i].role);
      return out;
    }
    if (k === 'pattern') {
      var otherRules = ['grow', 'move', 'both'];
      for (i = 0; i < otherRules.length; i++) {
        if (otherRules[i] !== p.rule) pushChoice(patternSentence(otherRules[i], p.k, p.dir), 'pattern-mix');
      }
      return out;
    }
    if (k === 'center-same') {
      val = p.r; pushCm(2 * val, 'double-instead'); pushCm(half ? val - 1 : val + 1, 'guess-diff'); fillCm(val, val);
    } else if (k === 'r-to-d') {
      val = p.r; pushCm(val, 'same-length');
      if (half) { if (val % 2 === 0) pushCm(val / 2, 'half-instead'); else pushCm(val + 1, 'count-slip'); }
      else pushCm(4 * val, 'double-twice');
      fillCm(2 * val, val);
    } else if (k === 'd-to-r') {
      val = p.r; pushCm(p.d, 'same-length');
      if (half) pushCm(2 * p.d, 'double-instead'); else pushCm(val - 1 < 1 ? val + 1 : val - 1, 'count-slip');
      fillCm(val, val);
    } else if (k === 'compass-pick' || k === 'compass-r' || k === 'compass-d') {
      val = p.r || p.target; pushCm(2 * val, 'open-d'); pushCm(half ? val - 1 : val + 1, 'count-slip'); fillCm(val, val);
    } else if (k === 'chain-row') {
      stepBase = chainLength(p.n, p.r, 'row');
      pushCm(p.r * p.n, 'r-not-d'); pushCm(half ? 2 * p.r * (p.n - 1) : 2 * p.r * (p.n + 1), 'count-slip'); fillCm(stepBase, p.r);
    } else if (k === 'chain-center') {
      stepBase = chainLength(p.n, p.r, 'centers');
      // 반반: (끝에서 끝 2rn + 반지름만 r(n−1)) → 정답 가운데 / (반지름만 r(n−1) + 원 하나 덜 2r(n−2)) → 정답 가장 큼
      if (half) {
        pushCm(2 * p.r * p.n, 'ends-not-centers');
        pushCm(p.r * (p.n - 1), 'r-not-d');
      } else {
        pushCm(p.r * (p.n - 1), 'r-not-d');
        pushCm(2 * p.r * (p.n - 2), 'count-slip');
      }
      fillCm(stepBase, -p.r);
    }
    return out;
  }

  function hintFor(mistake) { return HINTS[mistake] || '다시 생각해 봐요'; }
  function keyOf(p) { return (p.question || '') + '|' + (p.fact || ''); }
  function makeUniqueProblem(kind, seen, r) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r);
      k = keyOf(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r);
    seen[keyOf(p)] = true;
    return p;
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), kinds = LAB_KINDS[lab] || LAB_KINDS[1], out = [], seen = {}, i, p;
    for (i = 0; i < kinds.length; i++) {
      p = makeUniqueProblem(kinds[i], seen, r);
      p.mode = (lab === 4 && i < 2) ? 'compass' : 'pick';
      out.push(p);
    }
    return out;
  }

  function makeBingoCall(rng) {
    var kindPick = randInt(0, 2, rng), rad, d, n, ans, call;
    if (kindPick === 0) {
      rad = randInt(2, 9, rng); ans = 2 * rad;
      call = '반지름 ' + rad + 'cm인 원의 지름은?';
      return { kind: 'r-to-d', call: call, speak: speakText(call), answerText: String(ans) };
    }
    if (kindPick === 1) {
      rad = randInt(2, 9, rng); d = 2 * rad;
      call = '지름 ' + d + 'cm인 원의 반지름은?';
      return { kind: 'd-to-r', call: call, speak: speakText(call), answerText: String(rad) };
    }
    n = randInt(3, 5, rng); rad = randInt(1, 6, rng); ans = chainLength(n, rad, 'row');
    call = '반지름 ' + rad + 'cm 원 ' + n + '개, 끝에서 끝은?';
    return { kind: 'chain-row', call: call, speak: speakText(call), answerText: String(ans) };
  }
  function makeBingo(rng) {
    var r = pickRng(rng), out = [], usedAns = {}, i, t, item, cand, fbAns, fbCall;
    for (i = 0; i < 9; i++) {
      item = null;
      for (t = 0; t < MAX_TRIES; t++) {
        cand = makeBingoCall(r);
        if (!usedAns[cand.answerText]) { item = cand; break; }
      }
      if (!item) {
        fbAns = String(30 + i);
        fbCall = '반지름 ' + (15 + i) + 'cm인 원의 지름은?';
        item = { kind: 'r-to-d', call: fbCall, speak: speakText(fbCall), answerText: fbAns };
      }
      usedAns[item.answerText] = true;
      out.push(item);
    }
    return out;
  }

  global.CircleCore = {
    LAB_KINDS: LAB_KINDS, KIND_ORDER: KIND_ORDER, HINTS: HINTS, JAMO: JAMO,
    randInt: randInt, josaNum: josaNum, jamoName: jamoName, speakText: speakText,
    chainLength: chainLength, makeProblem: makeProblem, wrongChoices: wrongChoices,
    hintFor: hintFor, makeRound: makeRound, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CircleCore;
})(typeof window !== 'undefined' ? window : globalThis);
