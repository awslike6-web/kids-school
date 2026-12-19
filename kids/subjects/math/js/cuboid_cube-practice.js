// 5-2 수학 5단원 직육면체와 정육면체: 1~4관 연습 문제·보기·힌트 (CuboidPractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_move_spec.md §12. 초안: 안티그래비티 Helium, 검토: Claude
(function (global) {
  'use strict';

  var E = global.MathExplorer;
  var S = global.MathSlots;
  var G = global.CuboidGeo;
  var D = global.CuboidDraw;
  var N = global.CuboidNets;

  var SLIP = 'count-slip';
  var SO_ORDER = ['직육면체', '정육면체', '둘 다 아니에요'];
  var IS_ORDER = ['맞아요', '아니에요'];
  var NM_ORDER = ['면', '모서리', '꼭짓점'];
  var CT_ORDER = ['6개', '8개', '12개'];
  var LN_ORDER = ['4개', '8개', '12개'];
  var FIG_NAMES = ['가', '나', '다'];
  var FACE_IDS = ['top', 'bottom', 'front', 'back', 'left', 'right'];
  var GROUPS = [
    ['so-box', 'so-sq', 'so-cube', 'so-none'],
    ['is-yes', 'is-no'],
    ['nm-face', 'nm-edge', 'nm-vertex'],
    ['ct-face', 'ct-edge', 'ct-vertex'],
    ['ln-4', 'ln-8', 'ln-12']
  ];

  var IS_YES = [
    ['정육면체는 직육면체라고 할 수 있어요.', '정육면체도 직사각형인 면 6개로 둘러싸인 입체도형이에요.'],
    ['정육면체는 모서리의 길이가 모두 같아요.', '정육면체는 모든 면이 같은 크기의 정사각형이라 모서리가 모두 같아요.'],
    ['직육면체에도 정사각형인 면이 있을 수 있어요.', '정사각형도 직사각형이에요. 그래서 직육면체에 정사각형인 면이 있어도 돼요.'],
    ['직육면체와 정육면체는 꼭짓점의 수가 같아요.', '직육면체와 정육면체 모두 꼭짓점이 8개로 같아요.'],
    ['정육면체의 면은 모두 합동인 정사각형이에요.', '정육면체는 모양과 크기가 같은 정사각형 6개로 둘러싸여 있어요.'],
    ['직육면체에서 마주 보는 두 면은 서로 평행해요.', '직육면체에서 마주 보는 두 면은 꼭짓점을 함께 쓰지 않아 평행해요.']
  ];
  var IS_NO = [
    ['직육면체는 모두 정육면체예요.', '길이가 서로 다른 직육면체는 정사각형이 아닌 면이 있어 정육면체가 아니에요.'],
    ['정사각형인 면이 있으면 직육면체가 아니에요.', '정사각형도 직사각형이라 정사각형인 면이 있어도 직육면체예요.'],
    ['직육면체는 모서리의 길이가 모두 같아요.', '직육면체는 가로, 세로, 높이가 서로 다를 수 있어 모든 모서리가 같지는 않아요.'],
    ['정육면체는 직육면체보다 면이 많아요.', '정육면체와 직육면체 모두 면이 6개로 같아요.'],
    ['면이 6개이면 모두 직육면체예요.', '면이 6개여도 사다리꼴인 면이 있으면 직육면체가 아니에요.'],
    ['정육면체에서 만나는 두 모서리는 평행해요.', '한 점에서 만나는 두 모서리는 서로 수직이에요.']
  ];

  var HINTS_EXACT = {
    'so-size': '길이와 면의 모양을 함께 봐요',
    'so-face': '면의 모양을 하나씩 살펴봐요',
    'is': '바구니 그림을 떠올려 봐요',
    'nm': '넓은 곳인지, 선인지, 점인지 봐요',
    'ct': '위, 아래, 옆으로 나누어 세어 봐요',
    'ct-vertex': '위와 아래로 나누어 세어 봐요',
    'ln': '물어본 길이가 몇 군데 적혀 있나요?',
    'par': '칠한 면과 만나지 않는 면을 찾아요',
    'pair': '두 면이 만나는지 그림에서 봐요',
    'pick': '점선 셋이 한 점에 모이는지 봐요'
  };

  function ri(min, max, rng) {
    var r = typeof rng === 'function' ? rng : Math.random;
    return min + Math.floor(r() * (max - min + 1));
  }
  function pick(arr, rng) { return arr[ri(0, arr.length - 1, rng)]; }
  function yawOf(rng) { return ri(0, 1, rng) === 0 ? -30 : 30; }
  function edgeKey(a, b) { return a < b ? a + '-' + b : b + '-' + a; }

  function pool(answer, list) { // 자연수가 아니거나 0 이하, 정답과 같거나 겹치는 값은 버린다
    var seen = {}; seen[answer] = true;
    return list.filter(function (c) {
      if (!(c.x > 0) || c.x % 1 !== 0 || seen[c.x]) return false;
      seen[c.x] = true; return true;
    });
  }
  function slips(answer, steps) { return steps.map(function (k) { return { x: answer + k, mistake: SLIP }; }); }
  function wrongsOf(answer, list, unit, rng) {
    var cands = pool(answer, list);
    var tries = [S.pairs(cands, 2), S.pairs(cands, 1), S.pairs(cands, 0)];
    var got = S.bySlot(tries, S.rankBy(function (c) { return c.x < answer; }), rng);
    return got.pair.map(function (c) { return { token: c.x + unit, mistake: c.mistake }; });
  }

  function dimsOk(dims, yaw, minRatio) {
    var mx = Math.max(dims[0], dims[1], dims[2]);
    var mn = Math.min(dims[0], dims[1], dims[2]);
    if (mx / mn > 2.5) return false;
    if (minRatio && mx / mn < minRatio) return false;
    return D.clear(dims, yaw);
  }
  function pickDims(mode, yaw, rng, minRatio) {
    var i, a, b, c, d, p;
    for (i = 0; i < 400; i++) {
      if (mode === 'cube') {
        a = ri(2, 9, rng); d = [a, a, a];
      } else if (mode === 'sq') {
        a = ri(2, 9, rng); b = ri(2, 9, rng);
        if (a === b) continue;
        p = ri(0, 2, rng);
        d = p === 0 ? [a, a, b] : p === 1 ? [a, b, a] : [b, a, a];
      } else if (mode === 'diff') {
        a = ri(2, 9, rng); b = ri(2, 9, rng); c = ri(2, 9, rng);
        if (a === b || b === c || a === c) continue;
        d = [a, b, c];
      } else {
        a = ri(2, 9, rng); b = ri(2, 9, rng); c = ri(2, 9, rng);
        if (a === b && b === c) continue;
        d = [a, b, c];
      }
      if (dimsOk(d, yaw, minRatio)) return d;
    }
    return mode === 'cube' ? [4, 4, 4] : mode === 'sq' ? [4, 4, 6] : [6, 3, 4];
  }
  function solid(dims, yaw, more) {
    var o = { type: 'solid', dims: dims, yaw: yaw };
    Object.keys(more || {}).forEach(function (k) { o[k] = more[k]; });
    return o;
  }
  function viewOf(dims, yaw) { return G.view(G.cuboid(dims[0], dims[1], dims[2]), yaw, 22, 1, 0, 0); }
  function splitEdges(dims, yaw) {
    var edges = viewOf(dims, yaw).edges, hid = [], vis = [], i;
    for (i = 0; i < edges.length; i++) (edges[i].visible ? vis : hid).push(edgeKey(edges[i].a, edges[i].b));
    return { hid: hid, vis: vis };
  }
  function soWrongs(ans, mistake) {
    return SO_ORDER.filter(function (t) { return t !== ans; }).map(function (t) {
      return { token: t, mistake: mistake };
    });
  }
  function faceLabel(id, start) { return '면 ' + D.faceName(id, start); }
  function pairLabel(a, b, start) { return E.josa(faceLabel(a, start), 'gwa') + ' ' + faceLabel(b, start); }

  function lengthsWhy(dims) { return '길이가 ' + dims.map(function (n) { return n + ' cm'; }).join(', ') + '라 정사각형이 아닌 면이 있어요. 그래서 직육면체예요.'; }

  // 실제로 만들 수 있는 길이만. 삼각기둥 [밑변, 옆변, 깊이], 사다리꼴 기둥 [아랫변, 윗변, 깊이]
  function shapeSizes(shape, rng) {
    var base = ri(4, 8, rng);
    if (shape === 'triPrism') return [base, ri(Math.ceil(base * 0.7), Math.min(9, base + 2), rng), ri(3, 7, rng)];
    return [base, ri(2, base - 2, rng), ri(3, 7, rng)];
  }

  function mkSort(kind, rng) {
    var yaw = yawOf(rng), dims, hasSize, ans, more, shape, explain, sz;
    if (kind === 'so-box') {
      hasSize = ri(0, 2, rng) === 0;
      dims = pickDims('diff', yaw, rng, hasSize ? 0 : 1.8);
      more = hasSize ? { sizes: true } : null;
      ans = '직육면체';
      explain = hasSize
        ? lengthsWhy(dims)
        : '직사각형인 면 6개로 둘러싸였고, 길이가 서로 달라요. 그래서 직육면체예요.';
      return {
        kind: kind, question: '가장 알맞은 바구니는 어디일까요?', answerText: ans,
        wrongs: soWrongs(ans, hasSize ? 'so-size' : 'so-face'), explain: explain,
        order: SO_ORDER.slice(), show: solid(dims, yaw, more)
      };
    }
    if (kind === 'so-sq') {
      dims = pickDims('sq', yaw, rng);
      ans = '직육면체';
      return {
        kind: kind, question: '가장 알맞은 바구니는 어디일까요?', answerText: ans,
        wrongs: soWrongs(ans, 'so-size'),
        explain: lengthsWhy(dims),
        order: SO_ORDER.slice(), show: solid(dims, yaw, { sizes: true })
      };
    }
    if (kind === 'so-cube') {
      dims = pickDims('cube', yaw, rng);
      ans = '정육면체';
      return {
        kind: kind, question: '가장 알맞은 바구니는 어디일까요?', answerText: ans,
        wrongs: soWrongs(ans, 'so-size'),
        explain: '세 길이가 모두 ' + dims[0] + ' cm라 면 6개가 모두 정사각형이에요. 그래서 정육면체예요.',
        order: SO_ORDER.slice(), show: solid(dims, yaw, { sizes: true })
      };
    }
    hasSize = ri(0, 1, rng) === 0;
    shape = hasSize ? pick(['triPrism', 'trapPrism'], rng) : pick(['triPrism', 'trapPrism', 'pyramid', 'cylinder'], rng);
    explain = shape === 'trapPrism' ? '면은 6개이지만 사다리꼴인 면이 있어요. 그래서 둘 다 아니에요.'
      : shape === 'triPrism' ? '삼각형인 면이 있어요. 그래서 둘 다 아니에요.'
      : shape === 'pyramid' ? '옆면이 삼각형이에요. 그래서 둘 다 아니에요.'
      : '둥근 면이 있어요. 그래서 둘 다 아니에요.';
    sz = hasSize ? shapeSizes(shape, rng) : null;
    ans = '둘 다 아니에요';
    return {
      kind: kind, question: '가장 알맞은 바구니는 어디일까요?', answerText: ans,
      wrongs: soWrongs(ans, hasSize ? 'so-size' : 'so-face'), explain: explain, order: SO_ORDER.slice(),
      show: hasSize ? { type: 'shape', shape: shape, sizes: sz, yaw: yaw } : { type: 'shape', shape: shape, yaw: yaw }
    };
  }

  function mkIs(kind, rng) {
    var yes = kind === 'is-yes', row = pick(yes ? IS_YES : IS_NO, rng);
    return {
      kind: kind, question: '「' + row[0] + '」 맞는 말일까요?', answerText: yes ? '맞아요' : '아니에요',
      wrongs: [{ token: yes ? '아니에요' : '맞아요', mistake: 'is' }],
      explain: row[1], order: IS_ORDER.slice(), pic: { type: 'venn' }
    };
  }

  function mkName(kind, rng) {
    var yaw = yawOf(rng), dims = pickDims('notCube', yaw, rng), v = viewOf(dims, yaw), i, list = [], mark, ans, exp;
    if (kind === 'nm-face') {
      for (i = 0; i < G.FACES.length; i++) if (v.faceVisible[i]) list.push(G.FACES[i].id);
      mark = { face: pick(list.length ? list : ['front'], rng) };
      ans = '면'; exp = '선분으로 둘러싸인 부분이라 면이에요.';
    } else if (kind === 'nm-edge') {
      list = splitEdges(dims, yaw).vis;
      mark = { edge: pick(list, rng) };
      ans = '모서리'; exp = '면과 면이 만나는 선분이라 모서리예요.';
    } else {
      for (i = 0; i < v.vertexVisible.length; i++) if (v.vertexVisible[i]) list.push(i);
      mark = { vertex: pick(list.length ? list : [0], rng) };
      ans = '꼭짓점'; exp = '모서리와 모서리가 만나는 점이라 꼭짓점이에요.';
    }
    return {
      kind: kind, question: '색칠한 곳의 이름은 무엇일까요?', answerText: ans,
      wrongs: NM_ORDER.filter(function (t) { return t !== ans; }).map(function (t) { return { token: t, mistake: 'nm' }; }),
      explain: exp, order: NM_ORDER.slice(), show: solid(dims, yaw, { mark: mark })
    };
  }

  function mkCount(kind, rng) {
    var yaw = yawOf(rng), isCube = ri(0, 1, rng) === 0;
    var dims = pickDims(isCube ? 'cube' : 'diff', yaw, rng), shapeWord = isCube ? '정육면체' : '직육면체';
    var info = kind === 'ct-face' ? ['면', '6개', '위·아래 2개와 옆 4개라 모두 6개예요.', 'ct']
      : kind === 'ct-vertex' ? ['꼭짓점', '8개', '위에 4개, 아래에 4개라 모두 8개예요.', 'ct-vertex']
      : ['모서리', '12개', '위 4개, 아래 4개, 옆 4개라 모두 12개예요.', 'ct'];
    return {
      kind: kind, question: shapeWord + '의 ' + E.josa(info[0], 'eun') + ' 모두 몇 개일까요?',
      answerText: info[1],
      wrongs: CT_ORDER.filter(function (t) { return t !== info[1]; }).map(function (t) { return { token: t, mistake: info[3] }; }),
      explain: info[2], order: CT_ORDER.slice(), show: solid(dims, yaw)
    };
  }

  function mkLnCount(kind, rng) {
    var yaw = yawOf(rng), dims, target, ans, exp;
    if (kind === 'ln-12') {
      dims = pickDims('cube', yaw, rng); target = dims[0]; ans = '12개';
      exp = target + ' cm가 세 군데 적혀 있어요. 한 군데마다 4개씩, 모두 12개예요.';
    } else if (kind === 'ln-8') {
      dims = pickDims('sq', yaw, rng);
      target = dims[0] === dims[1] || dims[0] === dims[2] ? dims[0] : dims[1];
      ans = '8개'; exp = target + ' cm가 두 군데 적혀 있어요. 한 군데마다 4개씩, 모두 8개예요.';
    } else {
      if (ri(0, 1, rng) === 0) {
        dims = pickDims('diff', yaw, rng); target = pick(dims, rng);
      } else {
        dims = pickDims('sq', yaw, rng);
        target = dims[0] === dims[1] ? dims[2] : dims[0] === dims[2] ? dims[1] : dims[0];
      }
      ans = '4개'; exp = target + ' cm가 한 군데 적혀 있어요. 한 군데마다 4개씩, 모두 4개예요.';
    }
    return {
      kind: kind, question: '길이가 ' + target + ' cm인 모서리는 모두 몇 개일까요?', answerText: ans,
      wrongs: LN_ORDER.filter(function (t) { return t !== ans; }).map(function (t) { return { token: t, mistake: 'ln' }; }),
      explain: exp, order: LN_ORDER.slice(), show: solid(dims, yaw, { sizes: true })
    };
  }

  function mkLnSum(kind, rng) {
    var yaw = yawOf(rng), dims, s, ans, list, a;
    if (kind === 'ln-sum') {
      dims = pickDims('notCube', yaw, rng); s = dims[0] + dims[1] + dims[2]; ans = 4 * s;
      list = [
        { x: s, mistake: 'once' }, { x: 8 * s, mistake: 'twice' },
        { x: 3 * s, mistake: 'nine' }, { x: 6 * s, mistake: 'six' },
        { x: ans - 4 * dims[0], mistake: 'group' }, { x: ans + 4 * dims[0], mistake: 'group' },
        { x: ans - 4 * dims[1], mistake: 'group' }, { x: ans + 4 * dims[2], mistake: 'group' }
      ].concat(slips(ans, [-4, 4]));
      return {
        kind: kind, question: '모든 모서리 길이의 합은 몇 cm일까요?', answerText: ans + ' cm',
        wrongs: wrongsOf(ans, list, ' cm', rng),
        explain: '(' + dims[0] + ' + ' + dims[1] + ' + ' + dims[2] + ') × 4 = ' + ans + ' cm예요.',
        show: solid(dims, yaw, { sizes: true }), pic: solid(dims, yaw, { sizes: true, groups: true })
      };
    }
    if (kind === 'ln-cube') {
      dims = pickDims('cube', yaw, rng); a = dims[0]; ans = 12 * a;
      list = [
        { x: 6 * a, mistake: 'six' }, { x: 8 * a, mistake: 'eight' }, { x: 24 * a, mistake: 'twice' },
        { x: 4 * a, mistake: 'four' }, { x: 9 * a, mistake: 'nine' },
        { x: ans - a, mistake: 'group' }, { x: ans + a, mistake: 'group' }
      ];
      return {
        kind: kind, question: '모든 모서리 길이의 합은 몇 cm일까요?', answerText: ans + ' cm',
        wrongs: wrongsOf(ans, list, ' cm', rng),
        explain: '모서리 12개가 모두 ' + a + ' cm예요. ' + a + ' × 12 = ' + ans + ' cm예요.',
        show: solid(dims, yaw, { sizes: true }), pic: solid(dims, yaw, { sizes: true, groups: true })
      };
    }
    // ln-back: 정답이 가장 큰 보기일 때는 a가 짝수이고 a/2가 보기에 있을 때만 허용
    a = ri(0, 9, rng) < 7 ? pick([4, 6, 8, 10, 12], rng) : pick([3, 5, 7, 9, 11], rng);
    dims = pickDims('cube', yaw, rng);
    list = [{ x: 2 * a, mistake: 'six' }, { x: 3 * a, mistake: 'four' }];
    if (a % 2 === 0) {
      list.push({ x: a * 3 / 2, mistake: 'eight' });
      list.push({ x: a / 2, mistake: 'twice' });
    }
    list = list.concat(slips(a, [-2, -1, 1, 2]));
    var cands = pool(a, list), pairs, slot = a % 2 === 0 ? ri(0, 2, rng) : ri(0, 1, rng);
    pairs = S.pairs(cands, 1).filter(function (pr) {
      var lt = (pr[0].x < a ? 1 : 0) + (pr[1].x < a ? 1 : 0);
      if (lt !== slot) return false;
      if (slot === 2 && (a % 2 !== 0 || (pr[0].x !== a / 2 && pr[1].x !== a / 2))) return false;
      return true;
    });
    if (!pairs.length) pairs = S.pairs(cands, 1).filter(function (pr) { return (pr[0].x < a ? 1 : 0) + (pr[1].x < a ? 1 : 0) < 2; });
    var chosen = pick(pairs, rng);
    return {
      kind: kind, question: '모든 모서리 길이의 합이 ' + (12 * a) + ' cm인 정육면체예요. 한 모서리는 몇 cm일까요?',
      answerText: a + ' cm',
      wrongs: chosen.map(function (c) { return { token: c.x + ' cm', mistake: c.mistake }; }),
      explain: '길이가 같은 모서리가 12개예요. ' + (12 * a) + ' ÷ 12 = ' + a + ' cm예요.',
      show: solid(dims, yaw), pic: solid(dims, yaw, { groups: true })
    };
  }

  function mkFace(kind, rng) {
    var yaw = yawOf(rng), start = ri(0, 3, rng), dims, fid, pid, fa, pa, perp, q, exp, ans;
    if (kind === 'fa-par' || kind === 'fa-base' || kind === 'fa-other') {
      dims = pickDims('notCube', yaw, rng); fid = pick(FACE_IDS, rng); pid = G.parallelFace(fid);
      fa = faceLabel(fid, start); pa = faceLabel(pid, start);
      perp = S.shuffle(G.perpendicularFaces(fid), rng).slice(0, 2);
      q = kind === 'fa-par' ? E.josa(fa, 'gwa') + ' 평행한 면은 어느 것일까요?'
        : kind === 'fa-base' ? E.josa(fa, 'i') + ' 밑면일 때, 다른 밑면은 어느 것일까요?'
        : E.josa(fa, 'i') + ' 밑면일 때, 옆면이 아닌 면은 어느 것일까요?';
      exp = '평행한 두 면은 꼭짓점을 함께 쓰지 않아요. ' + E.josa(fa, 'gwa') + ' ' + E.josa(pa, 'eun') + ' 서로 평행해요.';
      if (kind === 'fa-other') exp += ' 나머지 네 면은 옆면이에요.';
      return {
        kind: kind, question: q, answerText: pa,
        wrongs: perp.map(function (id) { return { token: faceLabel(id, start), mistake: 'par' }; }),
        explain: exp, show: solid(dims, yaw, { start: start, mark: { face: fid } })
      };
    }
    if (kind === 'fa-ppair' || kind === 'fa-vpair') {
      dims = pickDims('notCube', yaw, rng);
      var parPairs = [['top', 'bottom'], ['front', 'back'], ['left', 'right']], perpPairs = [], i, j;
      for (i = 0; i < FACE_IDS.length; i++) {
        for (j = i + 1; j < FACE_IDS.length; j++) {
          if (G.parallelFace(FACE_IDS[i]) !== FACE_IDS[j]) perpPairs.push([FACE_IDS[i], FACE_IDS[j]]);
        }
      }
      var rightSet = kind === 'fa-ppair' ? parPairs : perpPairs;
      var wrongSet = kind === 'fa-ppair' ? perpPairs : parPairs;
      var rp = pick(rightSet, rng), wps = S.shuffle(wrongSet, rng).slice(0, 2);
      return {
        kind: kind,
        question: kind === 'fa-ppair' ? '서로 평행한 두 면은 어느 것일까요?' : '서로 수직인 두 면은 어느 것일까요?',
        answerText: pairLabel(rp[0], rp[1], start),
        wrongs: wps.map(function (wp) { return { token: pairLabel(wp[0], wp[1], start), mistake: 'pair' }; }),
        explain: kind === 'fa-ppair' ? '마주 보는 두 면은 꼭짓점을 함께 쓰지 않아 서로 평행해요.' : '모서리를 함께 쓰는 두 면은 서로 수직이에요.',
        show: solid(dims, yaw, { start: start })
      };
    }
    dims = pickDims('diff', yaw, rng); fid = pick(FACE_IDS, rng);
    var m = fid === 'left' || fid === 'right' ? dims[2] : dims[0];
    var n = fid === 'top' || fid === 'bottom' ? dims[2] : dims[1];
    ans = 2 * (m + n);
    var list = [
      { x: m + n, mistake: 'half' }, { x: m * n, mistake: 'area' },
      { x: 2 * (dims[0] + dims[1]), mistake: 'face' },
      { x: 2 * (dims[0] + dims[2]), mistake: 'face' },
      { x: 2 * (dims[1] + dims[2]), mistake: 'face' }
    ].concat(slips(ans, [-4, -2, 2, 4]));
    return {
      kind: kind, question: '칠한 면과 평행한 면의 모서리 길이의 합은 몇 cm일까요?',
      answerText: ans + ' cm', wrongs: wrongsOf(ans, list, ' cm', rng),
      explain: '평행한 면도 모양과 크기가 같아요. (' + m + ' + ' + n + ') × 2 = ' + ans + ' cm예요.',
      show: solid(dims, yaw, { sizes: true, mark: { face: fid } }),
      pic: { type: 'rect', w: m, h: n }
    };
  }

  var SK_STATS = [
    { cat: 'face', label: '보이는 면', val: 3, opp: 3, all: 6 },
    { cat: 'face', label: '보이지 않는 면', val: 3, opp: 3, all: 6 },
    { cat: 'edge', label: '보이는 모서리', val: 9, opp: 3, all: 12 },
    { cat: 'edge', label: '보이지 않는 모서리', val: 3, opp: 9, all: 12 },
    { cat: 'vertex', label: '보이는 꼭짓점', val: 7, opp: 1, all: 8 },
    { cat: 'vertex', label: '보이지 않는 꼭짓점', val: 1, opp: 7, all: 8 }
  ];

  var SK_NAMES = { face: '면', edge: '모서리', vertex: '꼭짓점' };

  function mkSketch(kind, rng) {
    var yaw = yawOf(rng), dims = pickDims('notCube', yaw, rng), se, st, s1, s2, list, ans;
    if (kind === 'sk-one') {
      st = pick(SK_STATS, rng); ans = st.val;
      list = [{ x: st.opp, mistake: 'swap' }, { x: st.all, mistake: 'all' }].concat(slips(ans, [-2, -1, 1, 2]));
      return {
        kind: kind, question: '이 겨냥도에서 ' + E.josa(st.label, 'eun') + ' 몇 개일까요?',
        answerText: ans + '개', wrongs: wrongsOf(ans, list, '개', rng),
        explain: SK_NAMES[st.cat] + ' ' + st.all + '개 중 ' + ans + (st.label.indexOf('않는') >= 0 ? '개가 보이지 않아요.' : '개가 보여요.'), show: solid(dims, yaw)
      };
    }
    if (kind === 'sk-two') {
      s1 = pick(SK_STATS, rng);
      s2 = pick(SK_STATS.filter(function (x) { return x.cat !== s1.cat; }), rng);
      ans = s1.val + s2.val;
      list = [
        { x: s1.opp + s2.val, mistake: 'swap' }, { x: s1.val + s2.opp, mistake: 'swap' },
        { x: s1.opp + s2.opp, mistake: 'swap' }
      ].concat(slips(ans, [-2, -1, 1, 2]));
      return {
        kind: kind, question: s1.label + '의 수와 ' + s2.label + '의 수를 더하면 얼마일까요?',
        answerText: String(ans), wrongs: wrongsOf(ans, list, '', rng),
        explain: E.josa(s1.label, 'eun') + ' ' + s1.val + '개, ' + E.josa(s2.label, 'eun') + ' ' + s2.val + '개예요. ' + s1.val + ' + ' + s2.val + ' = ' + E.josa(ans, 'ieyo') + '.', show: solid(dims, yaw)
      };
    }
    if (kind === 'sk-solid' || kind === 'sk-dash') {
      se = splitEdges(dims, yaw);
      var key = pick(kind === 'sk-solid' ? se.hid : se.vis, rng);
      return {
        kind: kind, question: '잘못 그린 모서리를 찾아 눌러요.', answerText: key, wrongs: [],
        explain: kind === 'sk-solid' ? '보이지 않는 모서리는 점선으로 그려야 해요.' : '보이는 모서리는 실선으로 그려야 해요.',
        show: solid(dims, yaw, { flip: [key], tap: 'edge' })
      };
    }
    if (kind === 'sk-pick') {
      se = splitEdges(dims, yaw);
      var h1 = pick(se.hid, rng), v1 = pick(se.vis, rng), h2 = pick(se.hid, rng), v2 = pick(se.vis, rng);
      var other = pick([{ flip: [h2], drop: [] }, { flip: [v2], drop: [] }, { flip: [], drop: [h2] }], rng);
      var figs = S.shuffle([
        { ok: true, fig: { flip: [], drop: [] } },
        { ok: false, fig: { flip: [h1, v1], drop: [] } },
        { ok: false, fig: other }
      ], rng);
      var okIdx = figs[0].ok ? 0 : figs[1].ok ? 1 : 2;
      ans = FIG_NAMES[okIdx];
      return {
        kind: kind, question: '겨냥도를 바르게 그린 것은 어느 것일까요?', answerText: ans,
        wrongs: FIG_NAMES.filter(function (t) { return t !== ans; }).map(function (t) { return { token: t, mistake: 'pick' }; }),
        explain: '보이지 않는 모서리 3개만 점선이고, 그 셋이 한 점에서 만나는 그림은 ' + E.josa(ans, 'ieyo') + '.',
        order: FIG_NAMES.slice(),
        show: { type: 'three', dims: dims, yaw: yaw, figs: figs.map(function (f) { return f.fig; }) }
      };
    }
    var sum = dims[0] + dims[1] + dims[2];
    if (kind === 'sk-hsum') {
      ans = sum;
      list = [
        { x: dims[0] + dims[1], mistake: 'two' }, { x: dims[0] + dims[2], mistake: 'two' },
        { x: dims[1] + dims[2], mistake: 'two' }, { x: 4 * sum, mistake: 'all' },
        { x: sum + pick(dims, rng), mistake: 'again' }
      ].concat(slips(ans, [-2, -1, 1, 2]));
      return {
        kind: kind, question: '보이지 않는 모서리 길이의 합은 몇 cm일까요?',
        answerText: ans + ' cm', wrongs: wrongsOf(ans, list, ' cm', rng),
        explain: '세 길이가 하나씩 숨어 있어요. ' + dims.join(' + ') + ' = ' + ans + ' cm예요.',
        show: solid(dims, yaw, { sizes: true }), pic: solid(dims, yaw, { sizes: true, bold: 'hidden' })
      };
    }
    ans = 3 * sum;
    list = [
      { x: 4 * sum, mistake: 'all' }, { x: sum, mistake: 'three' }, { x: 2 * sum, mistake: 'two' },
      { x: ans - dims[0], mistake: 'group' }, { x: ans + dims[0], mistake: 'group' },
      { x: ans - dims[1], mistake: 'group' }, { x: ans + dims[2], mistake: 'group' }
    ];
    return {
      kind: kind, question: '보이는 모서리 길이의 합은 몇 cm일까요?',
      answerText: ans + ' cm', wrongs: wrongsOf(ans, list, ' cm', rng),
      explain: '세 길이가 3개씩 보여요. (' + dims.join(' + ') + ') × 3 = ' + ans + ' cm예요.',
      show: solid(dims, yaw, { sizes: true }), pic: solid(dims, yaw, { sizes: true, bold: 'visible' })
    };
  }

  function makeProblem(kind, rng) {
    if (kind.indexOf('so-') === 0) return mkSort(kind, rng);
    if (kind.indexOf('is-') === 0) return mkIs(kind, rng);
    if (kind.indexOf('nm-') === 0) return mkName(kind, rng);
    if (kind.indexOf('ct-') === 0) return mkCount(kind, rng);
    if (kind === 'ln-4' || kind === 'ln-8' || kind === 'ln-12') return mkLnCount(kind, rng);
    if (kind.indexOf('ln-') === 0) return mkLnSum(kind, rng);
    if (kind.indexOf('fa-') === 0) return mkFace(kind, rng);
    if (kind.indexOf('sk-') === 0) return mkSketch(kind, rng);
    return N.makeProblem(kind, rng);
  }

  function makeRound(num, rng) {
    if (num === 5 || num === 6) return N.makeRound(num, rng);
    var out = [], cats, i, k, r;
    if (num === 1) {
      cats = [ri(0, 2, rng), ri(0, 2, rng), ri(0, 2, rng)];
      if (cats[0] === cats[1] && cats[1] === cats[2]) cats[2] = (cats[2] + 1) % 3;
      for (i = 0; i < 3; i++) {
        k = cats[i] === 0 ? (ri(0, 9, rng) < 6 ? 'so-box' : 'so-sq') : cats[i] === 1 ? 'so-cube' : 'so-none';
        out.push(makeProblem(k, rng));
      }
      out.push(makeProblem(ri(0, 1, rng) === 0 ? 'is-yes' : 'is-no', rng));
      return out;
    }
    if (num === 2) {
      out.push(makeProblem(pick(['nm-face', 'nm-edge', 'nm-vertex', 'ct-face', 'ct-edge', 'ct-vertex'], rng), rng));
      r = ri(0, 9, rng);
      out.push(makeProblem(r < 4 ? 'ln-4' : r < 7 ? 'ln-8' : 'ln-12', rng));
      out.push(makeProblem(pick(['ln-sum', 'ln-cube', 'ln-back'], rng), rng));
      return out;
    }
    if (num === 3) {
      out.push(makeProblem(pick(['fa-par', 'fa-base', 'fa-other'], rng), rng));
      out.push(makeProblem(pick(['fa-ppair', 'fa-vpair'], rng), rng));
      out.push(makeProblem('fa-peri', rng));
      return out;
    }
    out.push(makeProblem(ri(0, 9, rng) < 3 ? 'sk-one' : 'sk-two', rng));
    out.push(makeProblem(ri(0, 1, rng) === 0 ? 'sk-solid' : 'sk-dash', rng));
    out.push(makeProblem('sk-pick', rng));
    out.push(makeProblem(ri(0, 1, rng) === 0 ? 'sk-hsum' : 'sk-vsum', rng));
    return out;
  }

  function makeAgain(p, rng) {
    if (N.KINDS[5].indexOf(p.kind) >= 0 || N.KINDS[6].indexOf(p.kind) >= 0) return N.makeAgain(p, rng);
    var grp = null, i, k, q, prevShow = JSON.stringify(p.show);
    for (i = 0; i < GROUPS.length; i++) if (GROUPS[i].indexOf(p.kind) >= 0) grp = GROUPS[i];
    if (!grp) return null;
    for (i = 0; i < 60; i++) {
      k = ri(0, 2, rng) < 2 ? p.kind : pick(grp.filter(function (x) { return x !== p.kind; }), rng);
      q = makeProblem(k, rng);
      if (JSON.stringify(q.show) !== prevShow || q.question !== p.question) return q;
    }
    return null;
  }

  function hintFor(kind, mistake) {
    if (kind === 'ln-sum' || kind === 'ln-cube') return '모서리는 모두 몇 개인지 먼저 봐요';
    if (kind === 'ln-back') return '모서리 몇 개를 더한 길이일까요?';
    if (kind === 'fa-peri') return mistake === 'area' ? '넓이가 아니라 둘레를 구해요' : '평행한 면도 모양과 크기가 같아요';
    if (kind === 'sk-one' || kind === 'sk-two') return '보이는 것과 숨은 것을 나누어 세요';
    if (kind === 'sk-hsum' || kind === 'sk-vsum') return '그 모서리가 몇 개인지 먼저 세요';
    return HINTS_EXACT[mistake] || N.HINTS[mistake] || '';
  }
  function hintsOf(p) {
    var out = {}, i, m;
    for (i = 0; i < p.wrongs.length; i++) {
      m = p.wrongs[i].mistake;
      if (!out[m]) out[m] = hintFor(p.kind, m);
    }
    return out;
  }
  function tapHint(p) {
    if (p.kind === 'sk-solid' || p.kind === 'sk-dash') return '보이는 선은 실선, 숨은 선은 점선이에요';
    return N.HINTS[p.kind] || '';
  }

  global.CuboidPractice = {
    PREFIX: 'cub',
    KINDS: {
      1: ['so-box', 'so-sq', 'so-cube', 'so-none', 'is-yes', 'is-no'],
      2: ['nm-face', 'nm-edge', 'nm-vertex', 'ct-face', 'ct-edge', 'ct-vertex', 'ln-4', 'ln-8', 'ln-12', 'ln-sum', 'ln-cube', 'ln-back'],
      3: ['fa-par', 'fa-base', 'fa-other', 'fa-ppair', 'fa-vpair', 'fa-peri'],
      4: ['sk-one', 'sk-two', 'sk-solid', 'sk-dash', 'sk-pick', 'sk-hsum', 'sk-vsum'],
      5: N.KINDS[5],
      6: N.KINDS[6]
    },
    makeProblem: makeProblem,
    makeRound: makeRound,
    makeAgain: makeAgain,
    hintsOf: hintsOf,
    tapHint: tapHint
  };
})(typeof window !== 'undefined' ? window : globalThis);
