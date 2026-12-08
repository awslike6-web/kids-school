// 초등 6학년 1학기 '6. 직육면체의 겉넓이와 부피' 순수 계산 (CVolCore, docs/math_6-1_cvol_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 80;
  var LAB_KINDS = {
    1: ['sa-face', 'sa-three', 'sa-box'],
    2: ['sa-side', 'sa-cube', 'cube-face'],
    3: ['vol-count', 'vol-layer', 'vol-compare'],
    4: ['vol-box', 'vol-base', 'vol-height'],
    5: ['vol-cube', 'cube-edge', 'cube-sa-vol'],
    6: ['m3-to-cm3', 'm3-box', 'm3-mixed']
  };
  // 7관(그림 없음): 관마다 하나씩 + 나머지에서 넷
  var PRACTICE_KINDS = {
    1: ['sa-three', 'sa-box'],
    2: ['sa-cube', 'cube-face'],
    3: ['vol-layer'],
    4: ['vol-box', 'vol-base', 'vol-height'],
    5: ['vol-cube', 'cube-edge', 'cube-sa-vol'],
    6: ['m3-to-cm3', 'm3-box', 'm3-mixed']
  };

  var HINTS = {
    'perimeter': '둘레가 아니라 넓이예요',
    'add': '더하지 말고 곱해요',
    'other-face': '?가 있는 면의 두 변을 봐요',
    'half': '마주 보는 면까지 × 2 해요',
    'skip-pair': '크기가 다른 세 면을 모두 더해요',
    'six-one': '면 크기가 셋이에요',
    'volume': '부피가 아니라 겉넓이예요',
    'half-perimeter': '밑면 둘레는 네 변을 다 더해요',
    'with-base': '밑면은 빼고 옆면만이에요',
    'four-faces': '정육면체 면은 6개예요',
    'one-face': '면 6개를 모두 더해요',
    'edge-6': '한 면은 모서리 × 모서리예요',
    'face-cube': '한 면은 모서리 × 모서리예요',
    'edge': '한 면의 넓이를 물어요',
    'one-layer': '층 수를 곱해요',
    'visible': '안쪽 쌓기나무도 세요',
    'surface': '겉넓이가 아니라 부피예요',
    'layer-more': '층 수를 다시 세어요',
    'pick-a': '두 부피의 차를 구해요',
    'layer-diff': '층 수까지 곱해서 비교해요',
    'two-dims': '높이까지 세 모서리를 곱해요',
    'base-only': '높이를 곱해요',
    'twice': '밑면 넓이 × 높이 한 번이에요',
    'one-div': '가로 × 세로로 나눠요',
    'base': '부피 ÷ 밑면 넓이예요',
    'sub': '나눗셈으로 구해요',
    'other-edge': '부피 ÷ (가로 × 세로)예요',
    'times3': '세 번 더하지 말고 곱해요',
    'square': '한 번 더 곱해요',
    'div3': '같은 수를 세 번 곱해 봐요',
    'div2': '같은 수를 세 번 곱해 봐요',
    'face': '한 모서리를 세 번 곱해요',
    'sa-as-vol': '겉넓이로 한 모서리부터 구해요',
    'cm-zeros': '100 × 100 × 100이에요',
    'square-zeros': '100을 세 번 곱해요',
    'liter': '0이 여섯 개예요',
    'extra-zero': '0이 여섯 개예요',
    'no-convert': 'cm를 m로 먼저 바꿔요',
    'half-convert': 'cm인 모서리를 모두 바꿔요',
    'count-slip': '다시 천천히 계산해 봐요'
  };

  var fallbackState = 246813579;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = Math.min(Math.max(pickRng(rng)(), 0), 0.999999999999);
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
    '이에요': ['이에요', '예요'], '을': ['을', '를'], '이': ['이', '가'],
    '은': ['은', '는'], '으로': ['으로', '로'], '이라': ['이라', '라'], '와': ['과', '와']
  };
  function josa(text, type) {
    var pair = JOSA[type] || JOSA['을'], s = String(text);
    var tr = s.replace(/\s+$/g, '').replace(/,/g, ''), m = /(\d+)\/\d+$/.exec(tr);
    var ch = (m ? m[1] : tr).slice(-1), code = ch.charCodeAt(0), b;
    if (!ch || ch === '%') b = false;
    else if (/[0-9]/.test(ch)) {
      b = !!DIGIT_BATCHIM[ch];
      if (type === '으로' && /[178]/.test(ch)) b = false;
    } else if (code >= 0xac00 && code <= 0xd7a3) {
      b = (code - 0xac00) % 28 !== 0;
      if (type === '으로' && (code - 0xac00) % 28 === 8) b = false;
    } else b = false;
    return s + (b ? pair[0] : pair[1]);
  }

  function fmtNum(n) {
    var s = String(n);
    if (Math.abs(n) < 1000) return s;
    return s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function sortedNums(arr) {
    return arr.slice().sort(function (x, y) { return x - y; });
  }

  // 직육면체 세 모서리(모두 다름, a >= b)
  function makeDims(r, lo, hi) {
    var i, x, y, z;
    for (i = 0; i < 120; i++) {
      x = randInt(lo, hi, r);
      y = randInt(lo, hi, r);
      z = randInt(lo, hi, r);
      if (x !== y && y !== z && x !== z) return x > y ? [x, y, z] : [y, x, z];
    }
    return [5, 3, 4];
  }

  function base(kind, lab, question, answerText, answerValue, explain, extra) {
    var p = {
      kind: kind, lab: lab, mode: 'pick', question: question,
      answerText: answerText, answerValue: answerValue, answerType: 'int',
      explain: explain, params: {}
    };
    var k;
    for (k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) p[k] = extra[k];
    p.key = kind + '|' + JSON.stringify([p.question, p.fact || '', p.draw || null, p.params]);
    return p;
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, noDraw = !!o.noDraw;
    var dims, a, b, c, p, q, s3, ans, face, x, y, S, V, n, h, N, dir;
    var a1, b1, a2, b2, v1, v2, mIdx, valsM, c1, c2, labels, parts, i;

    if (kind === 'sa-face') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      face = pickOne(['top', 'front', 'side'], r);
      if (face === 'top') { x = a; y = b; }
      else if (face === 'front') { x = a; y = c; }
      else { x = b; y = c; }
      ans = x * y;
      return base(kind, 1, '?인 면의 넓이는 몇 cm²예요?', fmtNum(ans), ans,
        '?인 면은 ' + x + ' cm, ' + y + ' cm라서 ' + x + ' × ' + y + ' = ' + fmtNum(ans) + ', ' + fmtNum(ans) + ' cm²예요.',
        {
          draw: { type: 'net', a: a, b: b, c: c, unit: 'cm', mark: 'face', face: face },
          params: { dims: dims, a: a, b: b, c: c, face: face, x: x, y: y, minEdge: Math.min(a, b, c) }
        });
    }

    if (kind === 'sa-three') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      p = a * b; q = b * c; s3 = a * c; ans = 2 * (p + q + s3);
      return base(kind, 1, '직육면체의 겉넓이는 몇 cm²예요?', fmtNum(ans), ans,
        '(' + p + ' + ' + q + ' + ' + s3 + ') × 2 = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm²예요.',
        {
          fact: '크기가 다른 세 면이 ' + p + ' cm², ' + q + ' cm², ' + s3 + ' cm²예요.',
          params: { dims: dims, a: a, b: b, c: c, faces: [p, q, s3], minEdge: Math.min(a, b, c) }
        });
    }

    if (kind === 'sa-box') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      ans = 2 * (a * b + b * c + a * c);
      return base(kind, 1, '직육면체의 겉넓이는 몇 cm²예요?', fmtNum(ans), ans,
        '(' + a + ' × ' + b + ' + ' + b + ' × ' + c + ' + ' + c + ' × ' + a + ') × 2 = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm²예요.',
        {
          fact: noDraw ? '가로 ' + a + ' cm, 세로 ' + b + ' cm, 높이 ' + c + ' cm예요.' : null,
          draw: noDraw ? null : { type: 'box', a: a, b: b, c: c, unit: 'cm', labels: true },
          params: { dims: dims, a: a, b: b, c: c, minEdge: Math.min(a, b, c) }
        });
    }

    if (kind === 'sa-side') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      ans = 2 * (a + b) * c;
      return base(kind, 2, '옆면 전체의 넓이는 몇 cm²예요?', fmtNum(ans), ans,
        '밑면 둘레 (' + a + ' + ' + b + ') × 2 = ' + (2 * (a + b)) + ', ' + (2 * (a + b)) + ' × ' + c + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm²예요.',
        {
          draw: { type: 'net', a: a, b: b, c: c, unit: 'cm', mark: 'side' },
          params: { dims: dims, a: a, b: b, c: c, minEdge: Math.min(a, b, c) }
        });
    }

    if (kind === 'sa-cube') {
      a = randInt(2, 9, r); ans = 6 * a * a;
      return base(kind, 2, '정육면체의 겉넓이는 몇 cm²예요?', fmtNum(ans), ans,
        a + ' × ' + a + ' = ' + (a * a) + ', ' + (a * a) + ' × 6 = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm²예요.',
        {
          fact: noDraw ? '한 모서리가 ' + a + ' cm예요.' : null,
          draw: noDraw ? null : { type: 'box', a: a, b: a, c: a, unit: 'cm', labels: true },
          params: { a: a }
        });
    }

    if (kind === 'cube-face') {
      a = randInt(2, 9, r); S = 6 * a * a; ans = a * a;
      return base(kind, 2, '한 면의 넓이는 몇 cm²예요?', fmtNum(ans), ans,
        fmtNum(S) + ' ÷ 6 = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm²예요.',
        {
          fact: '정육면체의 겉넓이가 ' + fmtNum(S) + ' cm²예요.',
          params: { a: a, S: S }
        });
    }

    if (kind === 'vol-count') {
      a = randInt(2, 5, r); b = randInt(2, 4, r); c = randInt(2, 3, r);
      if (a < b) { i = a; a = b; b = i; }
      ans = a * b * c;
      return base(kind, 3, '부피는 몇 cm³예요?', fmtNum(ans), ans,
        '한 층 ' + (a * b) + '개씩 ' + c + '층이라 ' + (a * b) + ' × ' + c + ' = ' + fmtNum(ans) + ', ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: '쌓기나무 한 개의 부피는 1 cm³예요.',
          draw: { type: 'stack', a: a, b: b, c: c },
          params: { dims: [a, b, c], a: a, b: b, c: c }
        });
    }

    if (kind === 'vol-layer') {
      n = randInt(2, 6, r) * randInt(2, 6, r);
      h = randInt(2, 6, r);
      ans = n * h;
      return base(kind, 3, '부피는 몇 cm³예요?', fmtNum(ans), ans,
        n + ' × ' + h + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: '한 층에 쌓기나무 ' + n + '개씩 ' + h + '층으로 쌓았어요.',
          params: { n: n, h: h }
        });
    }

    if (kind === 'vol-compare') {
      c = randInt(2, 3, r);
      for (i = 0; i < 120; i++) {
        a1 = randInt(2, 4, r); b1 = randInt(2, 3, r);
        if (a1 < b1) { x = a1; a1 = b1; b1 = x; }
        a2 = randInt(2, 4, r); b2 = randInt(2, 3, r);
        if (a2 < b2) { x = a2; a2 = b2; b2 = x; }
        if (a1 * b1 > a2 * b2) break;
      }
      if (a1 * b1 <= a2 * b2) { a1 = 4; b1 = 3; a2 = 3; b2 = 2; }
      v1 = a1 * b1 * c; v2 = a2 * b2 * c; ans = v1 - v2;
      return base(kind, 3, '가는 나보다 몇 cm³ 더 커요?', fmtNum(ans), ans,
        '가 ' + fmtNum(v1) + ' cm³, 나 ' + josa(fmtNum(v2) + ' cm³', '이라') + '서 ' + fmtNum(v1) + ' − ' + fmtNum(v2) + ' = ' + fmtNum(ans) + ', ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: '쌓기나무 한 개의 부피는 1 cm³예요.',
          draw: { type: 'twoStacks', left: { a: a1, b: b1, c: c, label: '가' }, right: { a: a2, b: b2, c: c, label: '나' } },
          params: { a1: a1, b1: b1, a2: a2, b2: b2, c: c, v1: v1, v2: v2 }
        });
    }

    if (kind === 'vol-box') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      ans = a * b * c;
      return base(kind, 4, '직육면체의 부피는 몇 cm³예요?', fmtNum(ans), ans,
        a + ' × ' + b + ' × ' + c + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: noDraw ? '가로 ' + a + ' cm, 세로 ' + b + ' cm, 높이 ' + c + ' cm예요.' : null,
          draw: noDraw ? null : { type: 'box', a: a, b: b, c: c, unit: 'cm', labels: true },
          params: { dims: dims, a: a, b: b, c: c, minEdge: Math.min(a, b, c) }
        });
    }

    if (kind === 'vol-base') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      p = a * b; h = c; ans = p * h;
      return base(kind, 4, '부피는 몇 cm³예요?', fmtNum(ans), ans,
        p + ' × ' + h + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: '밑면의 넓이가 ' + p + ' cm², 높이가 ' + h + ' cm예요.',
          params: { dims: dims, B: p, h: h, minEdge: Math.min(a, b, c) }
        });
    }

    if (kind === 'vol-height') {
      dims = makeDims(r, 2, 9); a = dims[0]; b = dims[1]; c = dims[2];
      V = a * b * c; ans = c;
      return base(kind, 4, '높이는 몇 cm예요?', fmtNum(ans), ans,
        a + ' × ' + b + ' = ' + (a * b) + '이고 ' + fmtNum(V) + ' ÷ ' + (a * b) + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm예요.',
        {
          fact: '부피 ' + fmtNum(V) + ' cm³, 가로 ' + a + ' cm, 세로 ' + b + ' cm예요.',
          params: { dims: dims, a: a, b: b, c: c, V: V }
        });
    }

    if (kind === 'vol-cube') {
      a = randInt(2, 9, r); ans = a * a * a;
      return base(kind, 5, '정육면체의 부피는 몇 cm³예요?', fmtNum(ans), ans,
        a + ' × ' + a + ' × ' + a + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: noDraw ? '한 모서리가 ' + a + ' cm예요.' : null,
          draw: noDraw ? null : { type: 'box', a: a, b: a, c: a, unit: 'cm', labels: true },
          params: { a: a }
        });
    }

    if (kind === 'cube-edge') {
      a = pickOne([2, 3, 4, 5, 6, 10], r); V = a * a * a; ans = a;
      return base(kind, 5, '한 모서리는 몇 cm예요?', fmtNum(ans), ans,
        a + ' × ' + a + ' × ' + a + ' = ' + josa(fmtNum(V), '이라') + '서 한 모서리는 ' + a + ' cm예요.',
        {
          fact: '정육면체의 부피가 ' + fmtNum(V) + ' cm³예요.',
          params: { a: a, V: V }
        });
    }

    if (kind === 'cube-sa-vol') {
      a = randInt(2, 5, r); S = 6 * a * a; ans = a * a * a;
      return base(kind, 5, '부피는 몇 cm³예요?', fmtNum(ans), ans,
        fmtNum(S) + ' ÷ 6 = ' + (a * a) + ' = ' + josa(a + ' × ' + a, '이라') + ' 한 모서리 ' + a + ' cm, ' + a + ' × ' + a + ' × ' + a + ' = ' + fmtNum(ans) + ', ' + fmtNum(ans) + ' cm³예요.',
        {
          fact: '정육면체의 겉넓이가 ' + fmtNum(S) + ' cm²예요.',
          params: { a: a, S: S }
        });
    }

    if (kind === 'm3-to-cm3') {
      n = randInt(2, 9, r);
      dir = randInt(0, 1, r) === 0 ? 'up' : 'down';
      if (dir === 'up') {
        ans = n * 1000000;
        return base(kind, 6, n + ' m³는 몇 cm³예요?', fmtNum(ans), ans,
          '1 m³는 1,000,000 cm³라서 ' + n + ' m³는 ' + fmtNum(ans) + ' cm³예요.',
          { params: { n: n, dir: dir } });
      }
      N = n * 1000000; ans = n;
      return base(kind, 6, fmtNum(N) + ' cm³는 몇 m³예요?', fmtNum(ans), ans,
        '1,000,000 cm³는 1 m³라서 ' + fmtNum(N) + ' cm³는 ' + fmtNum(ans) + ' m³예요.',
        { params: { n: n, dir: dir } });
    }

    if (kind === 'm3-box') {
      for (i = 0; i < 60; i++) {
        a = randInt(2, 5, r); b = randInt(2, 5, r); c = randInt(2, 5, r);
        if (a < b) { x = a; a = b; b = x; }
        if (!(a === b && b === c)) break;
      }
      if (a === b && b === c) { a = 4; b = 3; c = 2; }
      ans = a * b * c;
      return base(kind, 6, '부피는 몇 m³예요?', fmtNum(ans), ans,
        a + ' × ' + b + ' × ' + c + ' = ' + josa(fmtNum(ans), '이라') + '서 ' + fmtNum(ans) + ' m³예요.',
        {
          fact: noDraw ? '가로 ' + a + ' m, 세로 ' + b + ' m, 높이 ' + c + ' m예요.' : null,
          draw: noDraw ? null : { type: 'box', a: a, b: b, c: c, unit: 'm', labels: true },
          params: { dims: [a, b, c], a: a, b: b, c: c }
        });
    }

    if (kind === 'm3-mixed') {
      mIdx = randInt(0, 2, r);
      valsM = [randInt(2, 5, r), randInt(2, 5, r), randInt(2, 5, r)];
      ans = valsM[0] * valsM[1] * valsM[2];
      labels = ['가로', '세로', '높이'];
      parts = []; c1 = -1; c2 = -1;
      for (i = 0; i < 3; i++) {
        if (i === mIdx) parts.push(labels[i] + ' ' + valsM[i] + ' m');
        else {
          parts.push(labels[i] + ' ' + (valsM[i] * 100) + ' cm');
          if (c1 < 0) c1 = i; else c2 = i;
        }
      }
      return base(kind, 6, '부피는 몇 m³예요?', fmtNum(ans), ans,
        (valsM[c1] * 100) + ' cm = ' + valsM[c1] + ' m, ' + (valsM[c2] * 100) + ' cm = ' + valsM[c2] + ' m라서 ' +
        valsM[0] + ' × ' + valsM[1] + ' × ' + valsM[2] + ' = ' + fmtNum(ans) + ', ' + fmtNum(ans) + ' m³예요.',
        {
          fact: parts.join(', ') + '예요.',
          params: { dims: valsM.slice(), mIdx: mIdx, c1: c1, c2: c2 }
        });
    }

    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, pm = p.params, ans = p.answerValue;
    var nat = [], slips = [], seen = {};
    seen[ans] = true;

    function okVal(v) {
      return v > 0 && v === Math.floor(v) && !seen[v];
    }
    function add(v, mistake) {
      if (okVal(v)) { seen[v] = true; nat.push({ text: fmtNum(v), val: v, mistake: mistake }); }
    }
    function addSlip(v) {
      if (okVal(v)) { seen[v] = true; slips.push({ text: fmtNum(v), val: v, mistake: 'count-slip' }); }
    }

    var x, step = 1, noSlip = false, sf, sd, faces;
    if (k === 'sa-face') {
      add(2 * (pm.x + pm.y), 'perimeter');
      add(pm.x + pm.y, 'add');
      faces = [pm.a * pm.b, pm.b * pm.c, pm.a * pm.c];
      for (x = 0; x < 3; x++) if (faces[x] !== ans) add(faces[x], 'other-face');
      step = pm.minEdge;
    } else if (k === 'sa-three') {
      sf = sortedNums(pm.faces);
      add(pm.faces[0] + pm.faces[1] + pm.faces[2], 'half');
      add(2 * (sf[1] + sf[2]), 'skip-pair');
      add(sf[2] * 6, 'six-one');
      step = 2 * pm.minEdge;
    } else if (k === 'sa-box') {
      faces = [pm.a * pm.b, pm.b * pm.c, pm.a * pm.c];
      sf = sortedNums(faces);
      add(faces[0] + faces[1] + faces[2], 'half');
      add(pm.a * pm.b * pm.c, 'volume');
      add(sf[2] * 6, 'six-one');
      add(2 * (sf[1] + sf[2]), 'skip-pair');
      step = 2 * pm.minEdge;
    } else if (k === 'sa-side') {
      add((pm.a + pm.b) * pm.c, 'half-perimeter');
      add(2 * (pm.a * pm.b + pm.b * pm.c + pm.a * pm.c), 'with-base');
      add(pm.a * pm.b * pm.c, 'volume');
      step = 2 * pm.minEdge;
    } else if (k === 'sa-cube') {
      add(4 * pm.a * pm.a, 'four-faces');
      add(pm.a * pm.a, 'one-face');
      add(6 * pm.a, 'edge-6');
      add(pm.a * pm.a * pm.a * 6, 'face-cube');
      if (pm.a !== 6) add(pm.a * pm.a * pm.a, 'volume');
      step = 2 * pm.a;
    } else if (k === 'cube-face') {
      if (pm.S % 4 === 0) add(pm.S / 4, 'four-faces');
      add(pm.a, 'edge');
      add(pm.S / 2, 'half');
      step = pm.a;
    } else if (k === 'vol-count') {
      add(pm.a * pm.b, 'one-layer');
      add(ans - (pm.a - 1) * (pm.b - 1) * (pm.c - 1), 'visible');
      add(pm.a + pm.b + pm.c, 'add');
      if (2 * (pm.a * pm.b + pm.b * pm.c + pm.a * pm.c) > ans) {
        add(2 * (pm.a * pm.b + pm.b * pm.c + pm.a * pm.c), 'surface');
      }
      step = 1;
    } else if (k === 'vol-layer') {
      add(pm.n + pm.h, 'add');
      add(pm.n, 'one-layer');
      add(pm.n * (pm.h + 1), 'layer-more');
      step = 1;
    } else if (k === 'vol-compare') {
      add(pm.v1, 'pick-a');
      add(pm.v1 + pm.v2, 'add');
      add(pm.a1 * pm.b1 - pm.a2 * pm.b2, 'layer-diff');
      step = 1;
    } else if (k === 'vol-box') {
      sd = sortedNums(pm.dims);
      add(2 * (pm.a * pm.b + pm.b * pm.c + pm.a * pm.c), 'surface');
      add(pm.a + pm.b + pm.c, 'add');
      add(sd[1] * sd[2], 'two-dims');
      step = pm.minEdge;
    } else if (k === 'vol-base') {
      add(pm.B + pm.h, 'add');
      add(pm.B, 'base-only');
      add(pm.B * pm.h * 2, 'twice');
      step = pm.minEdge;
    } else if (k === 'vol-height') {
      add(pm.V / pm.a, 'one-div');
      add(pm.a * pm.b, 'base');
      add(pm.V - pm.a - pm.b, 'sub');
      if (pm.a < pm.c) add(pm.a, 'other-edge');
      if (pm.b < pm.c) add(pm.b, 'other-edge');
      step = 1;
    } else if (k === 'vol-cube') {
      add(3 * pm.a, 'times3');
      add(pm.a * pm.a, 'square');
      add(pm.a * pm.a * (pm.a + 1), 'layer-more');
      if (pm.a !== 6) add(6 * pm.a * pm.a, 'surface');
      step = pm.a;
    } else if (k === 'cube-edge') {
      if (pm.V % 3 === 0) add(pm.V / 3, 'div3');
      add(pm.a * pm.a, 'square');
      if (pm.V % 2 === 0) add(pm.V / 2, 'div2');
      step = 1;
    } else if (k === 'cube-sa-vol') {
      add(pm.a * pm.a, 'face');
      add(pm.a, 'edge');
      add(pm.S, 'sa-as-vol');
      step = pm.a;
    } else if (k === 'm3-to-cm3') {
      if (pm.dir === 'up') {
        add(pm.n * 100, 'cm-zeros');
        add(pm.n * 10000, 'square-zeros');
        add(pm.n * 1000, 'liter');
        add(pm.n * 10000000, 'extra-zero');
        add(pm.n * 100000000, 'extra-zero');
        noSlip = true;
      } else {
        add(pm.n * 10000, 'cm-zeros');
        add(pm.n * 100, 'square-zeros');
        add(pm.n * 1000, 'liter');
        step = 1;
      }
    } else if (k === 'm3-box') {
      sd = sortedNums(pm.dims);
      add(sd[1] * sd[2], 'two-dims');
      add(pm.a + pm.b + pm.c, 'add');
      add(2 * (pm.a * pm.b + pm.b * pm.c + pm.a * pm.c), 'surface');
      step = 1;
    } else if (k === 'm3-mixed') {
      sd = sortedNums(pm.dims);
      add((pm.dims[pm.c1] * 100) * pm.dims[pm.c2] * pm.dims[pm.mIdx], 'half-convert');
      add(pm.dims[pm.c1] * (pm.dims[pm.c2] * 100) * pm.dims[pm.mIdx], 'half-convert');
      add(pm.dims[0] + pm.dims[1] + pm.dims[2], 'add');
      add(sd[1] * sd[2], 'two-dims');
      add((pm.dims[pm.c1] * 100) * (pm.dims[pm.c2] * 100) * pm.dims[pm.mIdx], 'no-convert');
      step = 1;
    }

    if (!noSlip) {
      for (x = 1; x <= 3; x++) {
        addSlip(ans + x * step);
        addSlip(ans - x * step);
        if (nat.length + slips.length >= 6) break;
      }
    }

    function rankOf(pair) { return (pair[0].val < ans ? 1 : 0) + (pair[1].val < ans ? 1 : 0); }
    function hasNoConvert(pair) { return pair[0].mistake === 'no-convert' || pair[1].mistake === 'no-convert'; }
    function pairsNat(pool) {
      var out = [], a2, b2;
      for (a2 = 0; a2 < pool.length; a2++) {
        for (b2 = a2 + 1; b2 < pool.length; b2++) {
          if (pool[a2].mistake !== 'count-slip' || pool[b2].mistake !== 'count-slip') out.push([pool[a2], pool[b2]]);
        }
      }
      return out;
    }
    function pairsAll(pool) {
      var out = [], a2, b2;
      for (a2 = 0; a2 < pool.length; a2++) {
        for (b2 = a2 + 1; b2 < pool.length; b2++) out.push([pool[a2], pool[b2]]);
      }
      return out;
    }

    var slotNames = ['small', 'middle', 'big'], want = randInt(0, 2, r), order = [want], rest = shuffle([0, 1, 2], r);
    var ri, ti, pi, tries = [nat, nat.concat(slips)], hit, cleanHit, all;
    for (ri = 0; ri < 3; ri++) if (rest[ri] !== want) order.push(rest[ri]);

    for (ri = 0; ri < 3; ri++) {
      for (ti = 0; ti < tries.length; ti++) {
        all = pairsNat(tries[ti]); hit = [];
        for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[ri]) hit.push(all[pi]);
        if (hit.length) {
          cleanHit = hit.filter(function (pr) { return !hasNoConvert(pr); });
          var got = pickOne(cleanHit.length ? cleanHit : hit, r);
          p.slot = slotNames[order[ri]];
          return [{ text: got[0].text, mistake: got[0].mistake }, { text: got[1].text, mistake: got[1].mistake }];
        }
      }
    }
    all = pairsAll(nat.concat(slips));
    for (ri = 0; ri < 3; ri++) {
      hit = [];
      for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[ri]) hit.push(all[pi]);
      if (hit.length) {
        var g2 = pickOne(hit, r);
        p.slot = slotNames[order[ri]];
        return [{ text: g2[0].text, mistake: g2[0].mistake }, { text: g2[1].text, mistake: g2[1].mistake }];
      }
    }
    var m = nat.concat(slips);
    p.slot = slotNames[rankOf([m[0], m[1]])];
    return [{ text: m[0].text, mistake: m[0].mistake }, { text: m[1].text, mistake: m[1].mistake }];
  }

  function hintFor(mistake, p) {
    var k = p ? p.kind : '', pm = p ? p.params : null;
    if (mistake === 'edge') return k === 'cube-sa-vol' ? '한 모서리를 세 번 곱해요' : '한 면의 넓이를 물어요';
    if (mistake === 'half' && k === 'cube-face') return '면 6개로 나눠요';
    if (mistake === 'add' && k === 'vol-compare') return '더 큰 만큼은 빼서 구해요';
    if (mistake === 'volume' && k === 'sa-side') return '부피가 아니라 옆면의 넓이예요';
    if (mistake === 'surface') return k === 'vol-count' ? '겉면이 아니라 쌓기나무 수예요' : '겉넓이가 아니라 부피예요';
    if (mistake === 'layer-more' && k === 'vol-cube') return '한 모서리를 세 번 곱해요';
    if (mistake === 'square' && k === 'cube-edge') return '같은 수를 세 번 곱해 봐요';
    if (mistake === 'two-dims' && (k === 'm3-box' || k === 'm3-mixed')) return '세 모서리를 모두 곱해요';
    if (k === 'm3-to-cm3' && pm && pm.dir === 'down') {
      if (mistake === 'cm-zeros' || mistake === 'square-zeros' || mistake === 'liter') return '0을 여섯 개 떼어요';
    }
    if (mistake === 'count-slip') {
      return (k === 'vol-count' || k === 'vol-compare') ? '다시 천천히 세어 봐요' : '다시 천천히 계산해 봐요';
    }
    return HINTS[mistake] || '다시 천천히 생각해 봐요';
  }

  function makeUnique(kind, seen, r, opts) {
    var i, p;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, opts);
      if (!seen[p.key]) { seen[p.key] = true; return p; }
    }
    seen[p.key] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, i, t, ok, p;
    if (lab === 7) {
      var picked = [], rest = [], labNum, ks;
      for (labNum = 1; labNum <= 6; labNum++) {
        ks = shuffle(PRACTICE_KINDS[labNum], r);
        picked.push(ks[0]);
        for (i = 1; i < ks.length; i++) rest.push(ks[i]);
      }
      var kinds7 = picked.concat(shuffle(rest, r).slice(0, 4)), probs = [];
      for (i = 0; i < kinds7.length; i++) probs.push(makeUnique(kinds7[i], seen, r, { noDraw: true }));
      for (t = 0; t < 60; t++) {
        probs = shuffle(probs, r); ok = true;
        for (i = 1; i < probs.length; i++) if (probs[i].lab === probs[i - 1].lab) { ok = false; break; }
        if (ok) break;
      }
      return probs;
    }
    var kinds = LAB_KINDS[lab], usedDims = {};
    for (i = 0; i < kinds.length; i++) {
      if (lab === 1 || lab === 4) {
        for (t = 0; t < MAX_TRIES; t++) {
          p = makeProblem(kinds[i], r, null);
          var dKey = sortedNums(p.params.dims).join(',');
          if (!seen[p.key] && !usedDims[dKey]) {
            seen[p.key] = true; usedDims[dKey] = true; out.push(p); break;
          }
        }
        if (out.length <= i) { seen[p.key] = true; out.push(p); }
      } else {
        out.push(makeUnique(kinds[i], seen, r, null));
      }
    }
    return out;
  }

  global.CVolCore = {
    LAB_KINDS: LAB_KINDS,
    PRACTICE_KINDS: PRACTICE_KINDS,
    HINTS: HINTS,
    randInt: randInt,
    josa: josa,
    fmtNum: fmtNum,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CVolCore;
})(typeof window !== 'undefined' ? window : globalThis);
