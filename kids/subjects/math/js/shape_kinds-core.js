// 초등 2학년 1학기 '2. 여러 가지 도형' 순수 계산 (ShapeKindsCore, docs/math_2-1_shapes_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var SHAPE_KINDS = {
    circle: { name: '원', v: 0 },
    tri: { name: '삼각형', v: 3 },
    quad: { name: '사각형', v: 4 },
    penta: { name: '오각형', v: 5 },
    hexa: { name: '육각형', v: 6 }
  };
  var POLY_KINDS = ['tri', 'quad', 'penta', 'hexa'];
  var ALL_SHAPES = ['circle', 'tri', 'quad', 'penta', 'hexa'];

  var TRAPS = [
    { kind: 'curved', base: 'tri', path: 'M60 16 Q98 52 102 98 Q60 108 18 98 Q22 52 60 16 Z', hint: '선이 굽었어요' },
    { kind: 'curved', base: 'quad', path: 'M24 26 Q60 6 96 26 Q114 60 96 94 Q60 114 24 94 Q6 60 24 26 Z', hint: '선이 굽었어요' },
    { kind: 'open', base: 'tri', path: 'M60 18 L102 96 L20 96 L48 40', hint: '선이 닫히지 않았어요' },
    { kind: 'open', base: 'quad', path: 'M24 24 L96 24 L96 96 L24 96 L24 44', hint: '선이 닫히지 않았어요' },
    { kind: 'rounded', base: 'tri', path: 'M50 22 Q60 12 70 22 L98 76 Q106 94 86 96 L34 96 Q14 94 22 76 Z', hint: '뾰족한 곳이 둥글어요' },
    { kind: 'rounded', base: 'quad', path: 'M34 22 L86 22 Q100 22 100 36 L100 84 Q100 98 86 98 L34 98 Q20 98 20 84 L20 36 Q20 22 34 22 Z', hint: '뾰족한 곳이 둥글어요' }
  ];

  var CIRCLE_FACTS = {
    right: ['뾰족한 곳이 없어요', '곧은 선이 없어요', '어디서 봐도 동그래요', '꼭짓점이 0개예요'],
    wrong: ['꼭짓점이 1개 있어요', '곧은 선이 하나 있어요', '변이 2개예요', '모서리가 뾰족해요']
  };

  var TAN_MAKES = [
    { name: '작은 삼각형 2개로 만든 큰 삼각형', pieces: [{ id: 4, at: [60, 70], rot: 0 }, { id: 5, at: [110, 70], rot: 90 }], answer: '삼각형', wrongs: [{ text: '사각형', mistake: 'piece-name' }, { text: '오각형', mistake: 'count-slip' }] },
    { name: '작은 삼각형 2개로 만든 정사각형', pieces: [{ id: 4, at: [75, 75], rot: 45 }, { id: 5, at: [75, 75], rot: 225 }], answer: '사각형', wrongs: [{ text: '삼각형', mistake: 'piece-name' }, { text: '오각형', mistake: 'count-slip' }] },
    { name: '작은 삼각형 2개로 만든 평행사변형', pieces: [{ id: 4, at: [60, 75], rot: 0 }, { id: 5, at: [110, 75], rot: 180 }], answer: '사각형', wrongs: [{ text: '삼각형', mistake: 'piece-name' }, { text: '육각형', mistake: 'count-slip' }] },
    { name: '중간·작은 삼각형으로 만든 큰 삼각형', pieces: [{ id: 3, at: [60, 60], rot: 0 }, { id: 4, at: [110, 60], rot: 90 }, { id: 5, at: [60, 110], rot: 270 }], answer: '삼각형', wrongs: [{ text: '사각형', mistake: 'piece-name' }, { text: '오각형', mistake: 'count-slip' }] },
    { name: '정사각형·작은 삼각형 사다리꼴', pieces: [{ id: 6, at: [75, 75], rot: 0 }, { id: 4, at: [25, 75], rot: 0 }, { id: 5, at: [125, 75], rot: 90 }], answer: '사각형', wrongs: [{ text: '오각형', mistake: 'count-slip' }, { text: '육각형', mistake: 'count-slip' }] },
    { name: '정사각형·작은 삼각형 큰 삼각형', pieces: [{ id: 6, at: [75, 75], rot: 45 }, { id: 4, at: [40, 110], rot: 0 }, { id: 5, at: [110, 110], rot: 90 }], answer: '삼각형', wrongs: [{ text: '오각형', mistake: 'count-slip' }, { text: '육각형', mistake: 'count-slip' }] }
  ];

  function c(x, y, z) { return { x: x, y: y, z: z }; }
  // 손으로 그린 배치 12개 — 뒤 줄(y = 1) 쌓기나무는 바로 앞 칸(같은 x, y = 0)이 비어 있을 때만 둔다
  // (앞에 쌓기나무가 있으면 비스듬한 그림에서 뒤 쌓기나무가 거의 다 가려져 1학년이 셀 수 없음 — 2026-11-30 화면 확인)
  var CUBE_LAYOUTS = [
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0)] },
    { cells: [c(0,0,0), c(1,0,0), c(0,0,1)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(1,0,1)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(0,0,1)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(1,0,1), c(1,0,2)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(0,0,1), c(2,0,1)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(0,0,1), c(1,0,1), c(2,0,1)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(0,0,1), c(0,0,2), c(1,0,1)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(0,0,1), c(1,0,1), c(2,0,1), c(1,0,2)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,0,0), c(0,0,1), c(1,0,1), c(2,0,1), c(0,0,2), c(2,0,2)] },
    { cells: [c(0,0,0), c(1,0,0), c(2,1,0), c(2,1,1)] },
    { cells: [c(0,0,0), c(1,1,0), c(2,1,0), c(1,1,1)] }
  ];

  var LAB_KINDS = {
    1: ['find', 'name-pick', 'circle-fact'],
    2: ['tap-vertex', 'count-side', 'name-by-count'],
    3: ['tan-count', 'tan-piece', 'tan-make'],
    4: ['cube-count', 'cube-where', 'cube-describe']
  };
  var KIND_ORDER = LAB_KINDS[1].concat(LAB_KINDS[2], LAB_KINDS[3], LAB_KINDS[4]);

  var HINTS = {
    'count-slip': '하나씩 짚으며 세어요',
    'no-line': '곧은 선이 있나 봐요',
    'line-in-circle': '원은 곧은 선이 없어요',
    'vertex-in-circle': '원은 뾰족한 곳이 없어요',
    'piece-total': '삼각형 조각만 세어요',
    'swap': '삼각형인지 사각형인지 봐요',
    'tan-piece': '칠한 조각의 변만 세어요',
    'piece-name': '붙인 모양 전체를 봐요',
    'top-only': '아래층도 세어요',
    'left-right': '오른손 쪽이 오른쪽이에요',
    'describe': '층마다 세어 봐요',
    'curved': '선이 굽었어요',
    'open': '선이 닫히지 않았어요',
    'rounded': '뾰족한 곳이 둥글어요',
    'other-kind': '꼭짓점을 세어 봐요'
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

  var NATIVE_COUNT = ['영', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열', '열한', '열두'];
  var SINO_FLOOR = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u25CF\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '');
    s = s.replace(/(^|[^\d])(\d+)개/g, function (_, pre, num) {
      var n = parseInt(num, 10);
      return pre + (n >= 0 && n <= 12 ? NATIVE_COUNT[n] + ' 개' : num + '개');
    });
    s = s.replace(/(^|[^\d])(\d+)층/g, function (_, pre, num) {
      var n = parseInt(num, 10);
      return pre + (n >= 1 && n <= 9 ? SINO_FLOOR[n] + ' 층' : num + '층');
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function dist(a, b) {
    var dx = a[0] - b[0], dy = a[1] - b[1];
    return Math.sqrt(dx * dx + dy * dy);
  }
  function isConvexOk(pts, minGap, minDot) {
    var n = pts.length, sign = 0, i, a, b, cPt, dx1, dy1, dx2, dy2, cr, l1, l2, dot;
    for (i = 0; i < n; i++) {
      a = pts[i]; b = pts[(i + 1) % n]; cPt = pts[(i + 2) % n];
      dx1 = b[0] - a[0]; dy1 = b[1] - a[1];
      dx2 = cPt[0] - b[0]; dy2 = cPt[1] - b[1];
      l1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
      l2 = Math.sqrt(dx2 * dx2 + dy2 * dy2);
      if (l1 < minGap || l2 < minGap) return false;
      cr = dx1 * dy2 - dy1 * dx2;
      if (Math.abs(cr) < 20) return false;
      if (sign === 0) sign = cr > 0 ? 1 : -1;
      else if ((cr > 0 ? 1 : -1) !== sign) return false;
      dot = (-dx1 * dx2 - dy1 * dy2) / (l1 * l2);
      if (dot > minDot) return false;
    }
    for (i = 0; i < n; i++) {
      for (var j = i + 1; j < n; j++) {
        if (dist(pts[i], pts[j]) < minGap) return false;
      }
    }
    return true;
  }

  function polyPts(kind, rng, opts) {
    var r = pickRng(rng), v = SHAPE_KINDS[kind] ? SHAPE_KINDS[kind].v : 3;
    var tap = opts && opts.tap, minGap = tap ? 24 : 12, minDot = tap ? 0.85 : 0.92;
    var t, i, ang, base, sx, sy, rot, cr, sr, pts, x, y, ok, rad;
    for (t = 0; t < MAX_TRIES; t++) {
      rot = r() * Math.PI * 2;
      sx = 0.7 + r() * 0.3;
      sy = 0.7 + r() * 0.3;
      cr = Math.cos(rot); sr = Math.sin(rot);
      pts = []; ok = true;
      for (i = 0; i < v; i++) {
        base = (2 * Math.PI * i) / v;
        ang = base + (r() - 0.5) * (Math.PI / v) * 0.45;
        rad = tap ? (40 + r() * 8) : (36 + r() * 12);
        x = Math.cos(ang) * rad * sx;
        y = Math.sin(ang) * rad * sy;
        pts.push([Math.round(60 + x * cr - y * sr), Math.round(60 + x * sr + y * cr)]);
      }
      for (i = 0; i < v; i++) {
        if (pts[i][0] < 8 || pts[i][0] > 112 || pts[i][1] < 8 || pts[i][1] > 112) { ok = false; break; }
      }
      if (ok && isConvexOk(pts, minGap, minDot)) return pts;
    }
    pts = [];
    for (i = 0; i < v; i++) {
      ang = -Math.PI / 2 + (2 * Math.PI * i) / v;
      pts.push([Math.round(60 + 46 * Math.cos(ang)), Math.round(60 + 46 * Math.sin(ang))]);
    }
    return pts;
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.speak) obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function hasCell(cells, x, y, z) {
    for (var i = 0; i < cells.length; i++) {
      if (cells[i].x === x && cells[i].y === y && cells[i].z === z) return true;
    }
    return false;
  }
  function maxZ(cells) {
    var m = 0, i;
    for (i = 0; i < cells.length; i++) if (cells[i].z > m) m = cells[i].z;
    return m;
  }
  function findWhereAnchor(cells) {
    for (var i = 0; i < cells.length; i++) {
      var p = cells[i];
      if (hasCell(cells, p.x + 1, p.y, p.z) && hasCell(cells, p.x - 1, p.y, p.z) && hasCell(cells, p.x, p.y, p.z + 1)) {
        return p;
      }
    }
    return null;
  }
  function layerCounts(cells) {
    var c = [0, 0, 0], i;
    for (i = 0; i < cells.length; i++) c[cells[i].z]++;
    return c;
  }
  function formatLayers(c) {
    var out = '1층에 ' + c[0] + '개, 2층에 ' + c[1] + '개';
    if (c[2] > 0) out += ', 3층에 ' + c[2] + '개';
    return out;
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), sk, v, name, q, ans, ex, lay, i;
    if (kind === 'find') {
      var target = pickOne(['circle', 'tri', 'quad'], r);
      var tCnt = randInt(2, 3, r), trCnt = randInt(1, 2, r), items = [], others = [], k;
      for (i = 0; i < ALL_SHAPES.length; i++) if (ALL_SHAPES[i] !== target) others.push(ALL_SHAPES[i]);
      for (i = 0; i < tCnt; i++) {
        items.push(target === 'circle'
          ? { kind: 'circle', r: randInt(34, 48, r), isTarget: true }
          : { kind: target, pts: polyPts(target, r), isTarget: true });
      }
      var trPool = shuffle(TRAPS, r);
      for (i = 0; i < trCnt; i++) {
        items.push({ kind: trPool[i].kind, trap: trPool[i], isTarget: false });
      }
      while (items.length < 6) {
        k = pickOne(others, r);
        items.push(k === 'circle'
          ? { kind: 'circle', r: randInt(34, 48, r), isTarget: false }
          : { kind: k, pts: polyPts(k, r), isTarget: false });
      }
      name = SHAPE_KINDS[target].name;
      ex = target === 'circle'
        ? '어느 쪽에서 봐도 동그란 모양이 원이에요.'
        : '곧은 선 ' + SHAPE_KINDS[target].v + '개로 둘러싸인 도형이 ' + josa(name, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'find', target: target,
        question: josa(name, 'eul') + ' 모두 찾아 눌러요', answerText: '', explain: ex,
        board: { items: shuffle(items, r) }
      });
    }
    if (kind === 'name-pick') {
      sk = pickOne(ALL_SHAPES, r);
      name = SHAPE_KINDS[sk].name; v = SHAPE_KINDS[sk].v;
      ex = sk === 'circle'
        ? '곧은 선과 뾰족한 곳이 없는 동그란 도형이라 원이에요.'
        : '변이 ' + v + '개, 꼭짓점이 ' + v + '개라 ' + josa(name, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', shapeKind: sk,
        question: '이 도형의 이름은?', answerText: name, explain: ex,
        shape: sk === 'circle' ? { kind: 'circle', r: randInt(34, 48, r) } : { kind: 'poly', pts: polyPts(sk, r) }
      });
    }
    if (kind === 'circle-fact') {
      ans = pickOne(CIRCLE_FACTS.right, r);
      return finishProblem({
        kind: kind, mode: 'pick', question: '원에 대해 맞는 말은?', answerText: ans,
        explain: '곧은 선과 꼭짓점 없이 어느 쪽에서 봐도 동그란 도형이 원이에요.'
      });
    }
    if (kind === 'tap-vertex') {
      sk = pickOne(POLY_KINDS, r); v = SHAPE_KINDS[sk].v; ans = v + '개';
      return finishProblem({
        kind: kind, mode: 'tap', shapeKind: sk, v: v,
        question: '꼭짓점을 하나씩 눌러 세어요', answerText: ans,
        explain: '두 변이 만나는 점인 꼭짓점이 ' + v + '개라 ' + josa(ans, 'ieyo') + '.',
        shape: { kind: 'poly', pts: polyPts(sk, r, { tap: true }) },
        after: { question: '꼭짓점은 몇 개?', answerText: ans }
      });
    }
    if (kind === 'count-side') {
      sk = pickOne(POLY_KINDS, r); v = SHAPE_KINDS[sk].v; ans = v + '개';
      return finishProblem({
        kind: kind, mode: 'pick', shapeKind: sk, v: v,
        question: '변은 몇 개?', answerText: ans,
        explain: '도형을 둘러싼 곧은 선인 변이 ' + v + '개라 ' + josa(ans, 'ieyo') + '.',
        shape: { kind: 'poly', pts: polyPts(sk, r) }
      });
    }
    if (kind === 'name-by-count') {
      sk = pickOne(POLY_KINDS, r); v = SHAPE_KINDS[sk].v; name = SHAPE_KINDS[sk].name;
      var askW = randInt(0, 1, r) === 0 ? '꼭짓점이' : '변이';
      return finishProblem({
        kind: kind, mode: 'pick', shapeKind: sk, v: v,
        question: askW + ' ' + v + '개인 도형은?', answerText: name,
        explain: askW + ' ' + v + '개인 도형은 ' + josa(name, 'ieyo') + '.'
      });
    }
    if (kind === 'tan-count') {
      var askTri = randInt(0, 1, r) === 0;
      return finishProblem({
        kind: kind, mode: 'pick',
        question: askTri ? '삼각형 조각은 몇 개?' : '사각형 조각은 몇 개?',
        answerText: askTri ? '5개' : '2개',
        explain: askTri
          ? '큰 삼각형 2개, 중간 삼각형 1개, 작은 삼각형 2개를 합쳐 5개예요.'
          : '정사각형 1개와 평행사변형 1개를 합쳐 사각형 조각은 2개예요.',
        tangram: {}
      });
    }
    if (kind === 'tan-piece') {
      var pid = randInt(1, 7, r), isTri = pid <= 5;
      ans = isTri ? '삼각형' : '사각형';
      ex = pid === 7
        ? '기울어진 모양이지만 변이 4개, 꼭짓점이 4개라 사각형이에요.'
        : (isTri ? '변이 3개, 꼭짓점이 3개라 삼각형이에요.' : '변이 4개, 꼭짓점이 4개라 사각형이에요.');
      return finishProblem({
        kind: kind, mode: 'pick', pieceId: pid,
        question: '칠한 조각의 이름은?', answerText: ans, explain: ex,
        tangram: { highlight: pid }
      });
    }
    if (kind === 'tan-make') {
      var tm = pickOne(TAN_MAKES, r);
      return finishProblem({
        kind: kind, mode: 'pick', tanWrongs: tm.wrongs.slice(),
        question: '어떤 도형이 되었나요?', answerText: tm.answer,
        explain: '조각을 이어 붙인 전체 모양을 보면 ' + josa(tm.answer, 'ieyo') + '.',
        tangram: { make: { pieces: tm.pieces } }
      });
    }
    if (kind === 'cube-count') {
      var multi = [];
      for (i = 0; i < CUBE_LAYOUTS.length; i++) if (maxZ(CUBE_LAYOUTS[i].cells) >= 1) multi.push(CUBE_LAYOUTS[i]);
      lay = pickOne(multi, r);
      ans = lay.cells.length + '개';
      return finishProblem({
        kind: kind, mode: 'pick', question: '쌓기나무는 몇 개?', answerText: ans,
        explain: '아래층까지 하나씩 모두 세면 ' + josa(ans, 'ieyo') + '.',
        cubes: { cells: lay.cells.slice() }
      });
    }
    if (kind === 'cube-where') {
      var wPool = [];
      for (i = 0; i < CUBE_LAYOUTS.length; i++) if (findWhereAnchor(CUBE_LAYOUTS[i].cells)) wPool.push(CUBE_LAYOUTS[i]);
      lay = pickOne(wPool, r);
      var anc = findWhereAnchor(lay.cells), cols = shuffle(['노랑', '파랑', '초록'], r), painted = [];
      var rCol = cols[0], lCol = cols[1], uCol = cols[2];
      for (i = 0; i < lay.cells.length; i++) {
        var cp = lay.cells[i], col = null;
        if (cp.x === anc.x && cp.y === anc.y && cp.z === anc.z) col = '빨강';
        else if (cp.x === anc.x + 1 && cp.y === anc.y && cp.z === anc.z) col = rCol;
        else if (cp.x === anc.x - 1 && cp.y === anc.y && cp.z === anc.z) col = lCol;
        else if (cp.x === anc.x && cp.y === anc.y && cp.z === anc.z + 1) col = uCol;
        painted.push(col ? { x: cp.x, y: cp.y, z: cp.z, color: col } : { x: cp.x, y: cp.y, z: cp.z });
      }
      var dir = pickOne(['오른쪽', '왼쪽', '위'], r);
      ans = dir === '오른쪽' ? rCol : (dir === '왼쪽' ? lCol : uCol);
      return finishProblem({
        kind: kind, mode: 'pick', dir: dir, rCol: rCol, lCol: lCol, uCol: uCol,
        question: '빨간 쌓기나무 ' + josa(dir, 'eun') + ' 무슨 색?', answerText: ans,
        explain: '빨간 쌓기나무의 ' + dir + '에 놓인 것은 ' + josa(ans, 'ieyo') + '.',
        cubes: { cells: painted }
      });
    }
    if (kind === 'cube-describe') {
      var dPool = [];
      for (i = 0; i < CUBE_LAYOUTS.length; i++) if (maxZ(CUBE_LAYOUTS[i].cells) >= 1) dPool.push(CUBE_LAYOUTS[i]);
      lay = pickOne(dPool, r);
      var lc = layerCounts(lay.cells);
      ans = formatLayers(lc);
      return finishProblem({
        kind: kind, mode: 'pick', layers: lc,
        question: '설명에 맞는 것은?', answerText: ans,
        explain: '아래층부터 층마다 세면 ' + josa(ans, 'ieyo') + '.',
        cubes: { cells: lay.cells.slice() }
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function pushChoice(out, ans, text, mistake) {
    if (out.length >= 2 || text === ans) return;
    for (var i = 0; i < out.length; i++) if (out[i].text === text) return;
    out.push({ text: text, mistake: mistake });
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, k = p.kind, out = [], ans = p.answerText;
    if (k === 'find' || k === 'riddle') return [];
    if (k === 'name-pick' || k === 'name-by-count') {
      var sk = p.shapeKind;
      if (sk === 'circle') {
        pushChoice(out, ans, '삼각형', 'no-line');
        pushChoice(out, ans, '사각형', 'no-line');
      } else if (sk === 'tri') {
        pushChoice(out, ans, '사각형', 'count-slip');
        pushChoice(out, ans, (k === 'name-pick' && half) ? '원' : '오각형', (k === 'name-pick' && half) ? 'no-line' : 'count-slip');
      } else if (sk === 'quad') {
        pushChoice(out, ans, '삼각형', 'count-slip');
        pushChoice(out, ans, '오각형', 'count-slip');
      } else if (sk === 'penta') {
        pushChoice(out, ans, '사각형', 'count-slip');
        pushChoice(out, ans, '육각형', 'count-slip');
      } else {
        pushChoice(out, ans, '오각형', 'count-slip');
        pushChoice(out, ans, '사각형', 'count-slip');
      }
      return out;
    }
    if (k === 'circle-fact') {
      pushChoice(out, ans, pickOne(['꼭짓점이 1개 있어요', '모서리가 뾰족해요'], r), 'vertex-in-circle');
      pushChoice(out, ans, pickOne(['곧은 선이 하나 있어요', '변이 2개예요'], r), 'line-in-circle');
      return out;
    }
    if (k === 'tap-vertex' || k === 'count-side') {
      // 대표 하나 차이 + 둘째는 반반 같은 쪽 둘 차이/반대쪽 하나 차이 — 늘 ±1 양쪽이면 정답이 늘 가운데(시험에서 찾음)
      var n = p.v, up = randInt(0, 1, r) === 0, w1 = n + (up ? 1 : -1), w2 = half ? n + (up ? 2 : -2) : n + (up ? -1 : 1);
      if (w1 < 2) { w1 = n + 1; w2 = n + 2; }
      if (w2 < 2 || w2 === w1) w2 = Math.max(w1, n) + 1;
      pushChoice(out, ans, w1 + '개', 'count-slip');
      pushChoice(out, ans, w2 + '개', 'count-slip');
      return out;
    }
    if (k === 'tan-count') {
      if (ans === '5개') {
        pushChoice(out, ans, '4개', 'count-slip');
        pushChoice(out, ans, half ? '7개' : '2개', half ? 'piece-total' : 'swap');
      } else {
        pushChoice(out, ans, '7개', 'piece-total');
        pushChoice(out, ans, half ? '1개' : '3개', 'count-slip');
      }
      return out;
    }
    if (k === 'tan-piece') {
      pushChoice(out, ans, ans === '삼각형' ? '사각형' : '삼각형', 'tan-piece');
      pushChoice(out, ans, pickOne(['오각형', '육각형', '원'], r), 'count-slip');
      return out;
    }
    if (k === 'tan-make') return p.tanWrongs.slice();
    if (k === 'cube-count') {
      var cells = p.cubes.cells, top = {}, topCnt = 0, i, key;
      for (i = 0; i < cells.length; i++) {
        key = cells[i].x + ',' + cells[i].y;
        if (!top[key]) { top[key] = true; topCnt++; }
      }
      pushChoice(out, ans, topCnt + '개', 'top-only');
      // 둘째는 반반 하나 많게/하나 적게(위에서 보이는 수와 다르게) — 늘 하나 많게면 정답이 늘 가운데(시험에서 찾음)
      var lessN = cells.length - 1 !== topCnt ? cells.length - 1 : cells.length - 2;
      pushChoice(out, ans, (half || lessN < 1 ? cells.length + 1 : lessN) + '개', 'count-slip');
      if (out.length < 2) pushChoice(out, ans, (cells.length + 1) + '개', 'count-slip');
      return out;
    }
    if (k === 'cube-where') {
      if (p.dir === '오른쪽') {
        pushChoice(out, ans, p.lCol, 'left-right');
        pushChoice(out, ans, p.uCol, 'left-right');
      } else if (p.dir === '왼쪽') {
        pushChoice(out, ans, p.rCol, 'left-right');
        pushChoice(out, ans, p.uCol, 'left-right');
      } else {
        pushChoice(out, ans, p.rCol, 'left-right');
        pushChoice(out, ans, p.lCol, 'left-right');
      }
      return out;
    }
    if (k === 'cube-describe') {
      var c0 = p.layers[0], c1 = p.layers[1], c2 = p.layers[2];
      if (c0 !== c1) pushChoice(out, ans, formatLayers([c1, c0, c2]), 'describe');
      else pushChoice(out, ans, formatLayers([c0 + 1, Math.max(1, c1 - 1), c2]), 'describe');
      if (c1 > 1) pushChoice(out, ans, formatLayers([c0 + 1, c1 - 1, c2]), 'describe');
      if (out.length < 2) pushChoice(out, ans, formatLayers([Math.max(1, c0 - 1), c1 + 1, c2]), 'describe');
      if (out.length < 2) pushChoice(out, ans, formatLayers([c0 + 1, c1, c2]), 'describe');
      return out;
    }
    return out;
  }

  function hintFor(mistake, p) {
    if (p && p.kind === 'circle-fact') return '원을 손가락으로 따라 그려 봐요'; // 바른 말이 곧 답이라
    if (mistake === 'piece-total' && p && p.answerText === '2개') return '사각형 조각만 세어요';
    if (mistake === 'tan-piece' && p && p.pieceId === 7) return '기울어도 변이 4개면 사각형';
    if (mistake === 'left-right' && p) {
      if (p.dir === '왼쪽') return '왼손 쪽이 왼쪽이에요';
      if (p.dir === '위') return '빨간 것 바로 위를 봐요';
    }
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function keyOf(p) { return (p.kind || '') + '|' + (p.question || '') + '|' + (p.answerText || ''); }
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

  var RIDDLE_CHIPS = [
    { id: 'straight', text: '곧은 선이 있어요?' },
    { id: 'gt4', text: '꼭짓점이 4개보다 많아요?' },
    { id: 'v3', text: '꼭짓점이 3개예요?' },
    { id: 'v4', text: '꼭짓점이 4개예요?' },
    { id: 'v5', text: '꼭짓점이 5개예요?' }
  ];
  function makeRiddle(rng) {
    var r = pickRng(rng), ks = shuffle(ALL_SHAPES, r), cards = [], i, k;
    for (i = 0; i < ks.length; i++) {
      k = ks[i];
      cards.push({ kind: k, shape: k === 'circle' ? { kind: 'circle', r: randInt(36, 46, r) } : { kind: 'poly', pts: polyPts(k, r) } });
    }
    return { cards: cards, secret: pickOne(cards, r) };
  }
  function riddleAnswer(card, chip) {
    var id = typeof chip === 'string' ? chip : chip.id, v = SHAPE_KINDS[card.kind].v;
    if (id === 'straight') return v > 0;
    if (id === 'gt4') return v > 4;
    if (id === 'v3') return v === 3;
    if (id === 'v4') return v === 4;
    return v === 5;
  }
  function riddleChips(remaining, rng) {
    var r = pickRng(rng), n = remaining ? remaining.length : 0, scored = [], i, j, yes, diff;
    if (n <= 1) return [];
    for (i = 0; i < RIDDLE_CHIPS.length; i++) {
      yes = 0;
      for (j = 0; j < n; j++) if (riddleAnswer(remaining[j], RIDDLE_CHIPS[i])) yes++;
      if (yes > 0 && yes < n) {
        diff = Math.abs(yes - n / 2);
        scored.push({ chip: RIDDLE_CHIPS[i], diff: diff, tie: r() });
      }
    }
    scored.sort(function (a, b) { return a.diff !== b.diff ? a.diff - b.diff : a.tie - b.tie; });
    var out = [];
    for (i = 0; i < scored.length && out.length < 2; i++) out.push(scored[i].chip);
    return out;
  }

  var BINGO_SLOTS = [
    { n: 0, q: ['원의 꼭짓점은 몇 개?', '원의 변은 몇 개?'] },
    { n: 2, q: ['칠교판 사각형 조각은 몇 개?'] },
    { n: 3, q: ['삼각형의 변은 몇 개?', '삼각형의 꼭짓점은 몇 개?'] },
    { n: 4, q: ['사각형의 변은 몇 개?', '사각형의 꼭짓점은 몇 개?'] },
    { n: 5, q: ['오각형의 변은 몇 개?', '오각형의 꼭짓점은 몇 개?', '칠교판 삼각형 조각은 몇 개?'] },
    { n: 6, q: ['육각형의 변은 몇 개?', '육각형의 꼭짓점은 몇 개?'] },
    { n: 7, q: ['칠교 조각은 모두 몇 개?'] },
    { n: 8, q: ['사각형 2개의 변은 모두 몇 개?', '사각형 2개의 꼭짓점은 몇 개?'] },
    { n: 10, q: ['오각형 2개의 변은 모두 몇 개?', '오각형 2개의 꼭짓점은 몇 개?'] }
  ];
  function makeBingo(rng) {
    var r = pickRng(rng), slots = shuffle(BINGO_SLOTS, r), out = [], i, call;
    for (i = 0; i < slots.length; i++) {
      call = pickOne(slots[i].q, r);
      out.push({ kind: 'bingo-' + slots[i].n, call: call, speak: speakText(call), answerText: slots[i].n + '개' });
    }
    return out;
  }

  global.ShapeKindsCore = {
    SHAPE_KINDS: SHAPE_KINDS, TRAPS: TRAPS, CIRCLE_FACTS: CIRCLE_FACTS,
    TAN_MAKES: TAN_MAKES, CUBE_LAYOUTS: CUBE_LAYOUTS,
    LAB_KINDS: LAB_KINDS, KIND_ORDER: KIND_ORDER, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum, speakText: speakText,
    polyPts: polyPts, makeProblem: makeProblem, wrongChoices: wrongChoices,
    hintFor: hintFor, makeRound: makeRound,
    makeRiddle: makeRiddle, riddleAnswer: riddleAnswer, riddleChips: riddleChips,
    makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.ShapeKindsCore;
})(typeof window !== 'undefined' ? window : globalThis);
