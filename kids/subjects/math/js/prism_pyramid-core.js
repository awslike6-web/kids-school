// 초등 6학년 1학기 '2. 각기둥과 각뿔' 순수 계산 (PrismCore, docs/math_6-1_prism_spec.md)
(function (global) {
  'use strict';

  var Geo = global.CuboidGeo;
  if (!Geo && typeof require === 'function') {
    try {
      require('./cuboid_cube-geo.js');
      Geo = global.CuboidGeo || (typeof globalThis !== 'undefined' ? globalThis.CuboidGeo : null);
    } catch (e) { /* viewSolid 호출 시 검사 */ }
  }

  var NAMES = { 3: '삼각', 4: '사각', 5: '오각', 6: '육각', 7: '칠각', 8: '팔각', 9: '구각', 10: '십각' };
  var SHAPES = { 3: '삼각형', 4: '사각형', 5: '오각형', 6: '육각형', 7: '칠각형', 8: '팔각형', 9: '구각형', 10: '십각형' };
  var VIEW = { yaw: 25, pitch: 30 };

  var LAB_KINDS = {
    1: ['prism-name-pic', 'prism-name-pic', 'prism-name-side'],
    2: ['prism-part-pic', 'prism-part-pic', 'prism-height-len'],
    3: ['prism-count-pic', 'prism-count-pic', 'prism-count-pic'],
    4: ['net-name', 'net-meet', 'net-height'],
    5: ['pyr-name-pic', 'pyr-part-pic', 'side-shape'],
    6: ['pyr-count-pic', 'pyr-count-pic', 'pyr-from-count']
  };
  var PRACTICE_KINDS = ['prism-name-side', 'prism-count', 'side-shape', 'pyr-name-side', 'pyr-count', 'prism-from-count', 'pyr-from-count'];

  var PRISM_PARTS = ['base', 'side', 'edge', 'side-edge', 'vertex', 'height'];
  var PYR_PARTS = ['base', 'side', 'edge', 'side-edge', 'vertex', 'apex', 'height'];
  var TERM_LABEL = { base: '밑면', side: '옆면', edge: '모서리', 'side-edge': '모서리', vertex: '꼭짓점', apex: '각뿔의 꼭짓점', height: '높이' };
  var WHAT_KO = { face: '면', edge: '모서리', vertex: '꼭짓점' };
  var NAME_PATTERNS = ['A', 'A', 'B', 'C', 'D'];

  var HINTS = {
    'side-plus-base': { pic: '밑면은 빼고 세어 봐요', plain: '옆면 수가 밑면의 변 수예요' },
    'count-all': { pic: '밑면은 빼고 세어 봐요', plain: '밑면은 빼고 세어 봐요' },
    'half': { pic: '밑면의 변을 다시 세어 봐요', plain: '다시 세어 봐요' },
    'half2': { pic: '밑면의 변을 다시 세어 봐요', plain: '다시 세어 봐요' },
    'count-slip': { pic: '밑면의 변을 다시 세어 봐요', plain: '다시 세어 봐요' },
    'count-slip-up': { pic: '밑면의 변을 다시 세어 봐요', plain: '다시 세어 봐요' },
    'count-slip-up2': { pic: '밑면의 변을 다시 세어 봐요', plain: '다시 세어 봐요' },
    'count-slip-down': { pic: '밑면의 변을 다시 세어 봐요', plain: '다시 세어 봐요' },
    'pyramid-mix': { pic: '각기둥은 밑면이 2개예요', plain: '각기둥의 옆면은 직사각형이에요' },
    'prism-mix': { pic: '각뿔은 밑면이 1개예요', plain: '각뿔의 옆면은 삼각형이에요' },
    'prism-rule': { pic: '각뿔은 밑면이 1개예요', plain: '각뿔은 밑면이 1개예요' },
    'forgot-base': { pic: '밑면도 면이에요', plain: '밑면도 면이에요' },
    'one-base': {
      prism: { pic: '위·아래 밑면을 다 세어요', plain: '위·아래 밑면을 다 세어요' },
      pyramid: { pic: '밑면 모서리 + 옆 모서리예요', plain: '밑면 모서리 + 옆 모서리예요' }
    },
    'count-as-edge': { pic: '옆면 + 밑면 2개예요', plain: '옆면 + 밑면 2개예요' },
    'plus-three': { pic: '옆면 + 밑면 2개예요', plain: '옆면 + 밑면 2개예요' },
    'plus-four': { pic: '옆면 + 밑면 2개예요', plain: '옆면 + 밑면 2개예요' },
    'forgot-side': { pic: '옆 모서리도 세어 봐요', plain: '옆 모서리도 세어 봐요' },
    'times-four': { pic: '몇 묶음인지 다시 봐요', plain: '몇 묶음인지 다시 봐요' },
    'times-three': { pic: '몇 묶음인지 다시 봐요', plain: '몇 묶음인지 다시 봐요' },
    'slip-up3': { pic: '밑면의 변을 다시 세어 봐요', plain: '한 밑면의 변 수로 곱해요' },
    'slip-down3': { pic: '밑면의 변을 다시 세어 봐요', plain: '한 밑면의 변 수로 곱해요' },
    'slip-up2': { pic: '밑면의 변을 다시 세어 봐요', plain: '한 밑면의 변 수로 곱해요' },
    'slip-down2': { pic: '밑면의 변을 다시 세어 봐요', plain: '한 밑면의 변 수로 곱해요' },
    'forgot-apex': { pic: '꼭대기 점도 꼭짓점이에요', plain: '꼭대기 점도 꼭짓점이에요' },
    'double': {
      prism: { pic: '두 밑면 사이의 길이예요', plain: '두 밑면 사이의 길이예요' },
      pyramid: { pic: '밑면은 하나예요', plain: '밑면은 하나예요' }
    },
    'plus-one': { pic: '밑면 모서리 + 옆 모서리예요', plain: '밑면 모서리 + 옆 모서리예요' },
    'add-both': { pic: '두 밑면 사이의 길이예요', plain: '두 밑면 사이의 길이예요' },
    'diff': { pic: '두 밑면 사이의 길이예요', plain: '두 밑면 사이의 길이예요' },
    'half-h': { pic: '두 밑면 사이의 길이예요', plain: '두 밑면 사이의 길이예요' },
    'base-edge': { pic: '두 밑면 사이의 길이예요', plain: '두 밑면 사이의 길이예요' },
    'near-edge': { pic: '접으면 만나는 선을 찾아봐요', plain: '접으면 만나는 선을 찾아봐요' },
    'same-length': { pic: '접으면 만나는 선을 찾아봐요', plain: '접으면 만나는 선을 찾아봐요' },
    'wrong-rule': {
      prism: { pic: '밑면과 묶음 수를 다시 봐요', plain: '밑면과 묶음 수를 다시 봐요' },
      pyramid: { pic: '각뿔의 모서리는 변 수의 2배예요', plain: '각뿔의 모서리는 변 수의 2배예요' }
    },
    'base-shape': { pic: '옆면 모양을 봐요', plain: '옆면 모양을 봐요' },
    'term-밑면': {
      prism: { pic: '밑면은 마주 보는 같은 두 면이에요', plain: '밑면은 마주 보는 같은 두 면이에요' },
      pyramid: { pic: '밑면은 바닥의 한 면이에요', plain: '밑면은 바닥의 한 면이에요' }
    },
    'term-옆면': { pic: '옆면은 밑면과 만나는 면이에요', plain: '옆면은 밑면과 만나는 면이에요' },
    'term-모서리': { pic: '모서리는 면과 면이 만나는 선이에요', plain: '모서리는 면과 면이 만나는 선이에요' },
    'term-높이': {
      prism: { pic: '두 밑면 사이 수직 길이에요', plain: '두 밑면 사이 수직 길이에요' },
      pyramid: { pic: '꼭대기에서 밑면까지 수직이에요', plain: '꼭대기에서 밑면까지 수직이에요' }
    },
    'term-꼭짓점': { pic: '꼭짓점은 모서리가 만나는 점이에요', plain: '꼭짓점은 모서리가 만나는 점이에요' },
    'term-각뿔의 꼭짓점': { pic: '옆면이 모두 만나는 꼭대기 점이에요', plain: '옆면이 모두 만나는 꼭대기 점이에요' }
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
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), ch, code;
    if (!s) return false;
    if (/cm$/i.test(s)) return false;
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

  function name(kind, n) {
    if (!NAMES[n]) return null;
    if (kind === 'prism') return NAMES[n] + '기둥';
    if (kind === 'pyramid') return NAMES[n] + '뿔';
    return null;
  }
  function counts(kind, n) {
    if (!NAMES[n] || Math.floor(n) !== n) return null;
    if (kind === 'prism') return { face: n + 2, edge: 3 * n, vertex: 2 * n };
    if (kind === 'pyramid') return { face: n + 1, edge: 2 * n, vertex: n + 1 };
    return null;
  }
  function fromCount(kind, what, value) {
    var v = Number(value), n = null;
    if (!(v > 0) || Math.floor(v) !== v) return null;
    if (kind === 'prism') {
      if (what === 'face') n = v - 2;
      else if (what === 'edge' && v % 3 === 0) n = v / 3;
      else if (what === 'vertex' && v % 2 === 0) n = v / 2;
    } else if (kind === 'pyramid') {
      if (what === 'face' || what === 'vertex') n = v - 1;
      else if (what === 'edge' && v % 2 === 0) n = v / 2;
    }
    if (n === null || n < 3 || n > 10 || Math.floor(n) !== n) return null;
    return n;
  }

  function solid(kind, n) {
    var h = 1.6, vertices = [], faces = [], edges = [], i, j, t, bot = [], top = [];
    for (i = 0; i < n; i++) {
      t = Math.PI / 2 + Math.PI / n + (2 * Math.PI * i) / n;
      vertices.push([Math.cos(t), 0, Math.sin(t)]);
      bot.push(i);
    }
    if (kind === 'prism') {
      for (i = 0; i < n; i++) {
        vertices.push([vertices[i][0], h, vertices[i][2]]);
        top.push(2 * n - 1 - i);
      }
      faces.push({ v: bot, role: 'base', id: 'base0' });
      faces.push({ v: top, role: 'base', id: 'base1' });
      for (i = 0; i < n; i++) {
        j = (i + 1) % n;
        faces.push({ v: [i, n + i, n + j, j], role: 'side', id: 'side' + i });
        edges.push({ a: Math.min(i, j), b: Math.max(i, j), role: 'base' });
        edges.push({ a: Math.min(n + i, n + j), b: Math.max(n + i, n + j), role: 'base' });
        edges.push({ a: i, b: n + i, role: 'side' });
      }
    } else {
      vertices.push([0, h, 0]);
      faces.push({ v: bot, role: 'base', id: 'base0' });
      for (i = 0; i < n; i++) {
        j = (i + 1) % n;
        faces.push({ v: [i, n, j], role: 'side', id: 'side' + i });
        edges.push({ a: Math.min(i, j), b: Math.max(i, j), role: 'base' });
        edges.push({ a: i, b: n, role: 'side' });
      }
    }
    return { vertices: vertices, faces: faces, edges: edges };
  }

  function viewSolid(kind, n, opts) {
    var geo = Geo || global.CuboidGeo;
    if (!geo) throw new Error('CuboidGeo가 필요합니다');
    var o = opts || {}, topView = !!o.topView;
    var pitch = topView ? 90 : VIEW.pitch;
    var yaw = (o.yaw !== undefined && o.yaw !== null) ? o.yaw : VIEW.yaw;
    var s = solid(kind, n), v0 = geo.view(s, yaw, pitch, 1, 0, 0);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, i, pt;
    for (i = 0; i < v0.points.length; i++) {
      pt = v0.points[i];
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
    var w = maxX - minX || 1, h = maxY - minY || 1;
    var scale = Math.min((300 - 44) / w, (240 - 44) / h);
    var ox = 150 - ((minX + maxX) / 2) * scale, oy = 120 - ((minY + maxY) / 2) * scale;
    var v = geo.view(s, yaw, pitch, scale, ox, oy);
    var edgeVis = {}, e, sides = [], baseFaces = [], baseEdges = [], sideEdges = [], vertices = [];
    for (i = 0; i < v.edges.length; i++) {
      e = v.edges[i];
      edgeVis[e.a + '-' + e.b] = e.visible;
    }
    for (i = 0; i < s.faces.length; i++) {
      if (s.faces[i].role === 'base') baseFaces.push(i);
      else if (v.faceVisible[i]) sides.push(i);
    }
    for (i = 0; i < s.edges.length; i++) {
      e = s.edges[i];
      if (!edgeVis[e.a + '-' + e.b]) continue;
      if (e.role === 'base') baseEdges.push(i);
      else sideEdges.push(i);
    }
    for (i = 0; i < v.vertexVisible.length; i++) {
      if (v.vertexVisible[i] && (kind !== 'pyramid' || i < n)) vertices.push(i);
    }
    var heightLine = null;
    if (kind === 'prism') {
      var rightX = -Infinity, topIdx = n;
      for (i = 0; i < v.points.length; i++) if (v.points[i][0] > rightX) rightX = v.points[i][0];
      for (i = n; i < 2 * n; i++) if (v.points[i][0] > v.points[topIdx][0]) topIdx = i;
      heightLine = { a: [rightX + 18, v.points[topIdx][1]], b: [rightX + 18, v.points[topIdx - n][1]] };
    } else {
      var sx = 0, sy = 0;
      for (i = 0; i < n; i++) { sx += v.points[i][0]; sy += v.points[i][1]; }
      var ctr = [sx / n, sy / n], ap = v.points[n];
      var dx = ap[0] - ctr[0], dy = ap[1] - ctr[1], dlen = Math.sqrt(dx * dx + dy * dy) || 1;
      var ux = dx / dlen, uy = dy / dlen, px = -uy, py = ux;
      if (px < 0) { px = -px; py = -py; }
      var p1 = [ctr[0] + px * 8, ctr[1] + py * 8], p2 = [p1[0] + ux * 8, p1[1] + uy * 8], p3 = [ctr[0] + ux * 8, ctr[1] + uy * 8];
      heightLine = { a: ap, b: ctr, mark: [p1, p2, p3] };
    }
    return {
      points: v.points, depth: v.depth, faceVisible: v.faceVisible, edges: v.edges, vertexVisible: v.vertexVisible,
      scale: scale, kind: kind, n: n, solid: s,
      visible: { sides: sides, baseEdges: baseEdges, sideEdges: sideEdges, vertices: vertices, apex: kind === 'pyramid' ? n : null },
      baseFaces: baseFaces, heightLine: heightLine
    };
  }

  function highlightTarget(view, type, rng) {
    if (!view || !view.solid) return null;
    var r = pickRng(rng), cands = [], i, f, e, sum, k;
    if (type === 'base') {
      return (view.baseFaces && view.baseFaces.length) ? { type: 'base', face: view.baseFaces.slice() } : null;
    }
    if (type === 'height') {
      return view.heightLine ? { type: 'height', heightLine: view.heightLine } : null;
    }
    if (type === 'apex') {
      return (view.visible && view.visible.apex !== null && view.visible.apex !== undefined)
        ? { type: 'apex', vertex: view.visible.apex } : null;
    }
    if (type === 'side') {
      for (i = 0; i < view.visible.sides.length; i++) {
        f = view.solid.faces[view.visible.sides[i]];
        for (sum = 0, k = 0; k < f.v.length; k++) sum += view.depth[f.v[k]];
        cands.push({ idx: view.visible.sides[i], d: sum / f.v.length });
      }
      if (!cands.length) return null;
      cands.sort(function (x, y) { return y.d - x.d; });
      return { type: 'side', face: pickOne(cands.slice(0, 2), r).idx };
    }
    if (type === 'edge' || type === 'side-edge') {
      var list = type === 'edge' ? view.visible.baseEdges : view.visible.sideEdges;
      for (i = 0; i < list.length; i++) {
        e = view.solid.edges[list[i]];
        cands.push({ idx: list[i], d: (view.depth[e.a] + view.depth[e.b]) / 2 });
      }
      if (!cands.length) return null;
      cands.sort(function (x, y) { return y.d - x.d; });
      return { type: type, edge: pickOne(cands.slice(0, 2), r).idx };
    }
    if (type === 'vertex') {
      for (i = 0; i < view.visible.vertices.length; i++) {
        k = view.visible.vertices[i];
        cands.push({ idx: k, d: view.depth[k] });
      }
      if (!cands.length) return null;
      cands.sort(function (x, y) { return y.d - x.d; });
      return { type: 'vertex', vertex: pickOne(cands.slice(0, 2), r).idx };
    }
    return null;
  }

  function netLayout(n, a, h) {
    var k = Math.floor((n - 1) / 2), polys = [], edges = [], i, s, ang, cur;
    h = a * Math.max(0.8, Math.min(2.5, h / a));
    for (i = 0; i < n; i++) {
      polys.push({ pts: [[i * a, 0], [(i + 1) * a, 0], [(i + 1) * a, h], [i * a, h]], role: 'side' });
    }
    function buildBasePoly(y0, dir) {
      var pts = [[k * a, y0], [(k + 1) * a, y0]], segs = [];
      cur = [(k + 1) * a, y0];
      ang = 0;
      for (s = 1; s < n; s++) {
        ang += dir * (2 * Math.PI / n);
        var next = s === n - 1 ? [k * a, y0] : [cur[0] + a * Math.cos(ang), cur[1] + a * Math.sin(ang)];
        segs.push({ s: s, p: cur, q: next });
        if (s < n - 1) pts.push(next);
        cur = next;
      }
      return { pts: pts, segs: segs };
    }
    var topPoly = buildBasePoly(0, -1), botPoly = buildBasePoly(h, 1);
    polys.push({ pts: topPoly.pts, role: 'base' });
    polys.push({ pts: botPoly.pts, role: 'base' });

    for (i = 0; i < n; i++) {
      var ms = (i - k + n) % n;
      edges.push({ id: 'top-' + i, p: [i * a, 0], q: [(i + 1) * a, 0], len: a, outer: i !== k, meet: i !== k ? 't-' + ms : null, poly: i });
      edges.push({ id: 'bot-' + i, p: [i * a, h], q: [(i + 1) * a, h], len: a, outer: i !== k, meet: i !== k ? 'b-' + ms : null, poly: i });
    }
    for (i = 0; i <= n; i++) {
      var isEnd = i === 0 || i === n;
      edges.push({
        id: 'v-' + i, p: [i * a, 0], q: [i * a, h], len: h, outer: isEnd,
        meet: i === 0 ? 'v-' + n : (i === n ? 'v-0' : null), poly: i === n ? n - 1 : i
      });
    }
    for (i = 0; i < topPoly.segs.length; i++) {
      var ts = topPoly.segs[i];
      edges.push({ id: 't-' + ts.s, p: ts.p, q: ts.q, len: a, outer: true, meet: 'top-' + ((k + ts.s) % n), poly: n });
    }
    for (i = 0; i < botPoly.segs.length; i++) {
      var bs = botPoly.segs[i];
      edges.push({ id: 'b-' + bs.s, p: bs.p, q: bs.q, len: a, outer: true, meet: 'bot-' + ((k + bs.s) % n), poly: n + 1 });
    }

    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, j, pt;
    for (i = 0; i < polys.length; i++) {
      for (j = 0; j < polys[i].pts.length; j++) {
        pt = polys[i].pts[j];
        if (pt[0] < minX) minX = pt[0];
        if (pt[0] > maxX) maxX = pt[0];
        if (pt[1] < minY) minY = pt[1];
        if (pt[1] > maxY) maxY = pt[1];
      }
    }
    var pad = 26, rawW = maxX - minX || 1, rawH = maxY - minY || 1;
    var scale = Math.min((300 - pad * 2) / rawW, (260 - pad * 2) / rawH);
    var ox = pad - minX * scale, oy = pad - minY * scale;
    for (i = 0; i < polys.length; i++) {
      polys[i].pts = polys[i].pts.map(function (q) { return [ox + q[0] * scale, oy + q[1] * scale]; });
    }
    for (i = 0; i < edges.length; i++) {
      edges[i].p = [ox + edges[i].p[0] * scale, oy + edges[i].p[1] * scale];
      edges[i].q = [ox + edges[i].q[0] * scale, oy + edges[i].q[1] * scale];
    }
    return {
      polys: polys, edges: edges, scale: scale,
      width: Math.min(300, Math.round((rawW * scale + pad * 2) * 10) / 10),
      height: Math.min(260, Math.round((rawH * scale + pad * 2) * 10) / 10)
    };
  }

  // lo·hi: 오답이 들어갈 수 범위(이름 문제는 3~10). 자리를 먼저 정하고, 그 쪽 후보가 모자라면 범위 안에서 ±1로 메운다.
  function pickNumWrongs(ans, big, small, rng, lo, hi, preferNatural) {
    var r = pickRng(rng), bigList = [], smallList = [], used = {}, i, v;
    var LO = lo === undefined ? 1 : lo, HI = hi === undefined ? Infinity : hi;
    used[ans] = true;
    function push(cnd) {
      if (!cnd) return;
      v = cnd.v;
      if (!(v >= LO) || v > HI || Math.floor(v) !== v || used[v]) return;
      used[v] = true;
      if (v > ans) bigList.push({ v: v, mistake: cnd.mistake });
      else smallList.push({ v: v, mistake: cnd.mistake });
    }
    for (i = 0; i < (big || []).length; i++) push(big[i]);
    for (i = 0; i < (small || []).length; i++) push(small[i]);
    bigList = shuffle(bigList, r);
    smallList = shuffle(smallList, r);

    var roomS = Math.min(2, ans - LO), roomB = Math.min(2, HI - ans);
    var opts = [], pos, needS, needB;
    if (roomB >= 2) opts.push(0);
    if (roomS >= 1 && roomB >= 1) opts.push(1);
    if (roomS >= 2) opts.push(2);
    if (preferNatural) {
      var nat = opts.filter(function (q) {
        var nb = q === 0 ? 2 : (q === 1 ? 1 : 0);
        return bigList.length >= nb && smallList.length >= 2 - nb;
      });
      if (nat.length) opts = nat;
    }
    pos = opts.length ? pickOne(opts, r) : 1;
    needB = pos === 0 ? 2 : (pos === 1 ? 1 : 0);
    needS = 2 - needB;
    for (i = 1; smallList.length < needS && ans - i >= LO; i++) push({ v: ans - i, mistake: 'count-slip' });
    for (i = 1; bigList.length < needB && ans + i <= HI; i++) push({ v: ans + i, mistake: 'count-slip' });

    var picked = smallList.slice(0, needS).concat(bigList.slice(0, needB));
    return picked.map(function (x) { return { text: String(x.v), mistake: x.mistake }; });
  }

  function nameCandidates(p) {
    var n = p.n, big = [], small = [];
    if (p.kind === 'prism-from-count' || p.kind === 'pyr-from-count') {
      var v = p.countVal, rules = [v, v - 2, v - 1, v % 2 === 0 ? v / 2 : -1, v % 3 === 0 ? v / 3 : -1], i, m;
      for (i = 0; i < rules.length; i++) {
        m = rules[i];
        if (m >= 3 && m <= 10 && m !== n) (m > n ? big : small).push({ v: m, mistake: 'wrong-rule' });
      }
      // 밑면의 변 수 대신 면 수로 이름을 지음
      m = p.solidKind === 'prism' ? n + 2 : n + 1;
      if (m <= 10) big.push({ v: m, mistake: 'side-plus-base' });
      return { big: big, small: small };
    }
    if (p.solidKind === 'prism') {
      if (p.kind === 'net-name') {
        big = [{ v: n + 2, mistake: 'count-all' }, { v: n + 1, mistake: 'count-slip-up' }];
      } else {
        big = [{ v: n + 2, mistake: 'side-plus-base' }, { v: n + 1, mistake: 'count-slip-up' }];
      }
      small = [{ v: n - 1, mistake: 'half' }, { v: n - 2, mistake: 'half2' }];
    } else {
      big = [{ v: n + 1, mistake: 'side-plus-base' }, { v: n + 2, mistake: 'count-slip-up2' }];
      small = [{ v: n - 1, mistake: 'half' }, { v: n - 2, mistake: 'half2' }];
    }
    return {
      big: big.filter(function (c) { return c.v >= 3 && c.v <= 10; }),
      small: small.filter(function (c) { return c.v >= 3 && c.v <= 10; })
    };
  }

  function pickNameWrongs(p, pattern, rng) {
    var r = pickRng(rng), pat = pattern || p.pattern || 'A', sk = p.solidKind, ok = sk === 'prism' ? 'pyramid' : 'prism';
    var okMis = sk === 'prism' ? 'pyramid-mix' : 'prism-mix', cands = nameCandidates(p);
    if (pat === 'A') {
      return pickNumWrongs(p.n, cands.big, cands.small, r, 3, 10, true).map(function (c) {
        return { text: name(sk, Number(c.text)), mistake: c.mistake };
      });
    }
    // B·C·D: 다른 수 m 하나(오개념 후보에서, 없으면 ±1)
    var nums = cands.big.concat(cands.small);
    if (!nums.length) nums = [{ v: p.n === 10 ? 9 : p.n + 1, mistake: 'count-slip' }];
    var other = pickOne(nums, r);
    if (pat === 'B') return [{ text: name(ok, p.n), mistake: okMis }, { text: name(ok, other.v), mistake: okMis }];
    if (pat === 'C') return [{ text: name(ok, p.n), mistake: okMis }, { text: name(sk, other.v), mistake: other.mistake }];
    return [{ text: name(sk, other.v), mistake: other.mistake }, { text: name(ok, other.v), mistake: okMis }];
  }

  function pickDims(r, opts) {
    var o = opts || {}, gt = o.gt !== undefined ? o.gt : randInt(0, 1, r) === 0;
    var a, h, tries = 0;
    do {
      a = randInt(3, 12, r);
      h = randInt(4, 12, r);
      tries++;
    } while ((Math.abs(a - h) < 2 || (gt ? a <= h : a >= h)) && tries < 100);
    return { a: a, h: h };
  }

  function samePt(p, q) { return Math.abs(p[0] - q[0]) < 1e-4 && Math.abs(p[1] - q[1]) < 1e-4; }

  function makeNetMeetData(n, a, h, r) {
    var lay = netLayout(n, a, h), byId = {}, i, cands = [], near = [], sameL = [];
    for (i = 0; i < lay.edges.length; i++) byId[lay.edges[i].id] = lay.edges[i];
    for (i = 0; i < lay.edges.length; i++) {
      var e = lay.edges[i];
      if (e.outer && e.len === a && e.meet && byId[e.meet] && byId[e.meet].poly !== e.poly) cands.push(e);
    }
    var target = pickOne(cands, r), meet = byId[target.meet];
    for (i = 0; i < lay.edges.length; i++) {
      var x = lay.edges[i];
      if (!x.outer || x.id === target.id || x.id === meet.id) continue;
      if (samePt(x.p, target.p) || samePt(x.p, target.q) || samePt(x.q, target.p) || samePt(x.q, target.q)) near.push(x);
      else if (x.len === a) sameL.push(x);
    }
    var nEdge = pickOne(near, r), sEdge = pickOne(sameL.filter(function (x) { return x.id !== nEdge.id; }), r);
    var letters = shuffle(['가', '나', '다'], r), tags = {};
    tags[letters[0]] = meet.id;
    tags[letters[1]] = nEdge.id;
    tags[letters[2]] = sEdge.id;
    return {
      targetId: target.id, tags: tags, ansTag: letters[0],
      wrongs: [{ text: letters[1], mistake: 'near-edge' }, { text: letters[2], mistake: 'same-length' }]
    };
  }

  function partExplain(solidKind, hl) {
    if (hl === 'base') return solidKind === 'prism' ? '마주 보는 같은 두 면은 밑면이에요.' : '각뿔의 바닥에 있는 한 면은 밑면이에요.';
    if (hl === 'side') return solidKind === 'prism' ? '밑면과 만나는 면은 옆면이에요.' : '밑면과 만나는 삼각형 면은 옆면이에요.';
    if (hl === 'edge' || hl === 'side-edge') return '면과 면이 만나는 선은 모서리예요.';
    if (hl === 'vertex') return '모서리가 만나는 점은 꼭짓점이에요.';
    if (hl === 'apex') return '옆면이 모두 만나는 꼭대기 점은 각뿔의 꼭짓점이에요.';
    return solidKind === 'prism' ? '두 밑면 사이를 수직으로 잰 길이는 높이예요.' : '각뿔의 꼭짓점에서 밑면까지 수직으로 잰 길이는 높이예요.';
  }

  function countExplain(kind, n, what, c) {
    var nm = name(kind, n);
    if (kind === 'prism') {
      if (what === 'face') return nm + '의 면은 옆면 ' + n + '개에 밑면 2개를 더해 ' + c + '개예요.';
      if (what === 'edge') return nm + '의 모서리는 ' + n + '개씩 3묶음이라 ' + c + '개예요.';
      return nm + '의 꼭짓점은 ' + n + '개씩 2묶음이라 ' + c + '개예요.';
    }
    if (what === 'face') return nm + '의 면은 옆면 ' + n + '개에 밑면 1개를 더해 ' + c + '개예요.';
    if (what === 'edge') return nm + '의 모서리는 ' + n + '개씩 2묶음이라 ' + c + '개예요.';
    return nm + '의 꼭짓점은 밑면 ' + n + '개에 꼭대기 1개를 더해 ' + c + '개예요.';
  }

  function fromExplain(kind, n, what, c) {
    var nm = josa(name(kind, n), 'ieyo');
    if (kind === 'prism') {
      if (what === 'face') return '면 ' + c + '개에서 밑면 2개를 빼면 한 밑면에 ' + n + '개라서 ' + nm + '.';
      if (what === 'edge') return '모서리 ' + c + '개가 3묶음으로 나뉘니 한 밑면에 ' + n + '개라서 ' + nm + '.';
      return '꼭짓점 ' + c + '개가 위·아래로 나뉘니 한 밑면에 ' + n + '개라서 ' + nm + '.';
    }
    if (what === 'face') return '면 ' + c + '개에서 밑면 1개를 빼면 한 밑면에 ' + n + '개라서 ' + nm + '.';
    if (what === 'edge') return '모서리 ' + c + '개가 2묶음으로 나뉘니 한 밑면에 ' + n + '개라서 ' + nm + '.';
    return '꼭짓점 ' + c + '개에서 꼭대기 1개를 빼면 한 밑면에 ' + n + '개라서 ' + nm + '.';
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, isPic = kind.indexOf('-pic') >= 0 || kind.indexOf('net-') === 0 || kind === 'prism-height-len';
    var sk = (kind.indexOf('pyr-') === 0) ? 'pyramid' : (kind === 'side-shape' ? (o.solidKind || (randInt(0, 1, r) === 0 ? 'prism' : 'pyramid')) : 'prism');
    var maxN = kind === 'net-meet' ? 5 : (isPic ? 6 : 10);
    var n = o.n || randInt(3, maxN, r), what, hl, dims, c, pat, nm;

    if (kind === 'prism-name-pic' || kind === 'pyr-name-pic') {
      pat = o.pattern || pickOne(NAME_PATTERNS, r); nm = name(sk, n);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: sk, pattern: pat,
        question: '이 입체도형의 이름은?', answerText: nm,
        explain: '밑면이 ' + SHAPES[n] + '이라서 ' + josa(nm, 'ieyo') + '.',
        draw: { type: 'solid', kind: sk, n: n, highlight: null }
      };
    }
    if (kind === 'prism-name-side' || kind === 'pyr-name-side') {
      nm = name(sk, n);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: sk, pattern: 'A',
        question: '옆면이 ' + n + '개인 ' + (sk === 'prism' ? '각기둥' : '각뿔') + '의 이름은?', answerText: nm,
        explain: '옆면이 ' + n + '개면 밑면이 ' + SHAPES[n] + '이라서 ' + josa(nm, 'ieyo') + '.'
      };
    }
    if (kind === 'prism-part-pic' || kind === 'pyr-part-pic') {
      hl = o.highlight || pickOne(sk === 'prism' ? PRISM_PARTS : PYR_PARTS, r);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: sk, highlight: hl,
        question: '표시한 부분의 이름은?', answerText: TERM_LABEL[hl],
        explain: partExplain(sk, hl),
        draw: { type: 'solid', kind: sk, n: n, highlight: { type: hl } }
      };
    }
    if (kind === 'prism-height-len') {
      dims = pickDims(r, o);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: 'prism', a: dims.a, h: dims.h,
        question: '이 각기둥의 높이는 몇 cm일까요?', answer: dims.h, answerText: dims.h + ' cm',
        explain: '바로 선 각기둥의 높이는 옆 모서리 길이와 같아서 ' + dims.h + ' cm예요.',
        draw: { type: 'solid', kind: 'prism', n: n, highlight: null, dims: { base: dims.a + ' cm', side: dims.h + ' cm' } }
      };
    }
    if (kind === 'prism-count-pic' || kind === 'pyr-count-pic' || kind === 'prism-count' || kind === 'pyr-count') {
      what = o.what || pickOne(['face', 'edge', 'vertex'], r);
      c = counts(sk, n)[what];
      return {
        kind: kind, mode: 'pick', n: n, solidKind: sk, what: what, answer: c, answerText: String(c),
        question: isPic ? josa(WHAT_KO[what], 'eun') + ' 모두 몇 개일까요?' : name(sk, n) + '의 ' + josa(WHAT_KO[what], 'eun') + ' 몇 개일까요?',
        explain: countExplain(sk, n, what, c),
        draw: isPic ? { type: 'solid', kind: sk, n: n, highlight: null, topView: true } : undefined
      };
    }
    if (kind === 'net-name') {
      pat = o.pattern || pickOne(NAME_PATTERNS, r); nm = name('prism', n);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: 'prism', pattern: pat,
        question: '접으면 어떤 입체도형이 될까요?', answerText: nm,
        explain: '밑면이 ' + SHAPES[n] + '인 각기둥이라서 ' + josa(nm, 'ieyo') + '.',
        draw: { type: 'net', n: n, a: 1, h: 1.4 }
      };
    }
    if (kind === 'net-meet') {
      var md = makeNetMeetData(n, 1, 1.5, r);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: 'prism', meetWrongs: md.wrongs,
        question: '접을 때 빨간 선분과 만나는 선분은?', answerText: md.ansTag,
        explain: '전개도를 접으면 빨간 선분과 만나는 선분은 ' + josa(md.ansTag, 'ieyo') + '.',
        draw: { type: 'net', n: n, a: 1, h: 1.5, highlight: md.targetId, tags: md.tags }
      };
    }
    if (kind === 'net-height') {
      dims = pickDims(r, o);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: 'prism', a: dims.a, h: dims.h,
        question: '이 전개도로 만든 각기둥의 높이는?', answer: dims.h, answerText: dims.h + ' cm',
        explain: '전개도의 옆면 세로 길이가 높이여서 ' + dims.h + ' cm예요.',
        draw: { type: 'net', n: n, a: dims.a, h: dims.h, labels: [{ id: 't-1', text: dims.a + ' cm' }, { id: 'v-0', text: dims.h + ' cm' }] }
      };
    }
    if (kind === 'side-shape') {
      var ansShape = sk === 'prism' ? '직사각형' : '삼각형';
      return {
        kind: kind, mode: 'pick', n: n, solidKind: sk,
        question: name(sk, n) + '의 옆면은 어떤 모양일까요?', answerText: ansShape,
        explain: sk === 'prism' ? '각기둥의 옆면은 모두 직사각형이에요.' : '각뿔의 옆면은 모두 삼각형이에요.'
      };
    }
    if (kind === 'prism-from-count' || kind === 'pyr-from-count') {
      what = o.what || pickOne(['face', 'edge', 'vertex'], r);
      c = counts(sk, n)[what]; nm = name(sk, n);
      return {
        kind: kind, mode: 'pick', n: n, solidKind: sk, what: what, countVal: c, pattern: 'A',
        question: josa(WHAT_KO[what], 'i') + ' ' + c + '개인 ' + (sk === 'prism' ? '각기둥' : '각뿔') + '의 이름은?',
        answerText: nm, explain: fromExplain(sk, n, what, c)
      };
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, n = p.n, big = [], small = [];
    if (k === 'prism-name-pic' || k === 'prism-name-side' || k === 'pyr-name-pic' || k === 'pyr-name-side' ||
        k === 'net-name' || k === 'prism-from-count' || k === 'pyr-from-count') {
      return pickNameWrongs(p, p.pattern, r);
    }
    if (k === 'net-meet') return p.meetWrongs.slice();
    if (k === 'side-shape') {
      var baseOpt = n === 3 ? '오각형' : SHAPES[n];
      return p.solidKind === 'prism'
        ? [{ text: '삼각형', mistake: 'pyramid-mix' }, { text: baseOpt, mistake: 'base-shape' }]
        : [{ text: '직사각형', mistake: 'prism-mix' }, { text: baseOpt, mistake: 'base-shape' }];
    }
    if (k === 'prism-part-pic' || k === 'pyr-part-pic') {
      var hl = p.highlight;
      if (hl === 'apex') return [{ text: '높이', mistake: 'term-높이' }, { text: '밑면', mistake: 'term-밑면' }];
      var pair = hl === 'base' ? '옆면' : (hl === 'side' ? '밑면' :
        ((hl === 'edge' || hl === 'side-edge') ? '높이' : (hl === 'height' ? '모서리' : '각뿔의 꼭짓점')));
      var ansT = TERM_LABEL[hl];
      var pool = ['밑면', '옆면', '모서리', '꼭짓점', '높이', '각뿔의 꼭짓점'].filter(function (t) {
        return t !== ansT && t !== pair;
      });
      var third = pickOne(pool, r);
      return [{ text: pair, mistake: 'term-' + pair }, { text: third, mistake: 'term-' + third }];
    }
    if (k === 'prism-height-len' || k === 'net-height') {
      var a = p.a, h = p.h;
      big = [{ v: a + h, mistake: 'add-both' }, { v: 2 * h, mistake: 'double' }, { v: a, mistake: 'base-edge' }];
      small = [{ v: Math.abs(a - h), mistake: 'diff' }, { v: Math.floor(h / 2), mistake: 'half-h' }];
      return pickNumWrongs(h, big, small, r).map(function (c) { return { text: c.text + ' cm', mistake: c.mistake }; });
    }
    if (k === 'prism-count-pic' || k === 'prism-count') {
      if (p.what === 'face') {
        big = [{ v: 2 * n, mistake: 'count-as-edge' }, { v: n + 3, mistake: 'plus-three' }, { v: n + 4, mistake: 'plus-four' }];
        small = [{ v: n, mistake: 'forgot-base' }, { v: n + 1, mistake: 'one-base' }];
      } else if (p.what === 'edge') {
        big = [{ v: 4 * n, mistake: 'times-four' }, { v: 3 * (n + 1), mistake: 'slip-up3' }];
        small = [{ v: 2 * n, mistake: 'forgot-side' }, { v: 3 * (n - 1), mistake: 'slip-down3' }, { v: n, mistake: 'one-base' }];
      } else {
        big = [{ v: 3 * n, mistake: 'times-three' }, { v: 2 * (n + 1), mistake: 'slip-up2' }];
        small = [{ v: n, mistake: 'one-base' }, { v: 2 * (n - 1), mistake: 'slip-down2' }];
      }
      return pickNumWrongs(p.answer, big, small, r);
    }
    if (k === 'pyr-count-pic' || k === 'pyr-count') {
      if (p.what === 'face' || p.what === 'vertex') {
        big = [{ v: n + 2, mistake: 'prism-rule' }, { v: 2 * n, mistake: 'double' }];
        small = [{ v: n, mistake: p.what === 'face' ? 'forgot-base' : 'forgot-apex' }, { v: n - 1, mistake: 'count-slip-down' }];
      } else {
        big = [{ v: 3 * n, mistake: 'prism-rule' }, { v: 2 * (n + 1), mistake: 'slip-up2' }];
        small = [{ v: n, mistake: 'one-base' }, { v: 2 * (n - 1), mistake: 'slip-down2' }, { v: n + 1, mistake: 'plus-one' }];
      }
      return pickNumWrongs(p.answer, big, small, r);
    }
    throw new Error('알 수 없는 문제 종류: ' + k);
  }

  // 첫 힌트가 답을 말하지 않게 이 유형은 보는 법만 알려 준다 (docs/math_help_all_spec.md §4-3)
  var SOFT = {
    'prism-part-pic': '점인지, 선인지, 면인지 먼저 봐요', 'pyr-part-pic': '점인지, 선인지, 면인지 먼저 봐요',
    'side-shape': '옆면 하나의 변이 몇 개인지 세어 봐요'
  };
  function hintFor(mistake, p) {
    if (p && SOFT[p.kind]) return SOFT[p.kind];
    if (mistake === 'wrong-rule' && p && p.what) {
      if (p.solidKind === 'prism') {
        if (p.what === 'face') return '각기둥의 면은 변 수 + 2예요';
        if (p.what === 'edge') return '각기둥 모서리는 변 수의 3배예요';
        return '각기둥 꼭짓점은 변 수의 2배예요';
      }
      if (p.what === 'face') return '각뿔의 면은 변 수 + 1이에요';
      if (p.what === 'edge') return '각뿔 모서리는 변 수의 2배예요';
      return '각뿔 꼭짓점은 변 수 + 1이에요';
    }
    var entry = HINTS[mistake];
    if (!entry) return '다시 생각해 봐요';
    if (entry.prism && entry.pyramid) entry = (p && p.solidKind === 'pyramid') ? entry.pyramid : entry.prism;
    return (p && p.draw) ? entry.pic : entry.plain;
  }

  function makeUnique(kind, seen, r, opts) {
    var i, p, k, o = opts || {};
    for (i = 0; i < 80; i++) {
      p = makeProblem(kind, r, o);
      k = p.kind + '|' + p.n + '|' + (p.what || '') + '|' + (p.highlight || '') + '|' + p.solidKind;
      if (!seen[k]) { seen[k] = true; return p; }
    }
    seen[k] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, i, w;
    if (lab === 7) {
      var ws1 = shuffle(['face', 'edge', 'vertex'], r), ws2 = shuffle(['face', 'edge', 'vertex'], r);
      var extras = shuffle(['prism-name-side', 'pyr-name-side', 'prism-from-count', 'pyr-from-count', 'side-shape-prism', 'side-shape-pyr'], r).slice(0, 4);
      var raw = [];
      for (i = 0; i < 3; i++) {
        raw.push(makeUnique('prism-count', seen, r, { what: ws1[i] }));
        raw.push(makeUnique('pyr-count', seen, r, { what: ws2[i] }));
      }
      for (i = 0; i < extras.length; i++) {
        if (extras[i] === 'side-shape-prism') raw.push(makeUnique('side-shape', seen, r, { solidKind: 'prism' }));
        else if (extras[i] === 'side-shape-pyr') raw.push(makeUnique('side-shape', seen, r, { solidKind: 'pyramid' }));
        else raw.push(makeUnique(extras[i], seen, r));
      }
      for (var t = 0; t < 40; t++) {
        out = shuffle(raw, r);
        var ok = true;
        for (i = 1; i < out.length; i++) {
          if (out[i].solidKind === out[i - 1].solidKind && out[i].n === out[i - 1].n) { ok = false; break; }
        }
        if (ok) return out;
      }
      return out;
    }
    if (lab === 2) {
      var hls = shuffle(['base', 'side', 'edge', 'vertex', 'height'], r).slice(0, 2).map(function (t) {
        return t === 'edge' ? pickOne(['edge', 'side-edge'], r) : t;
      });
      out.push(makeUnique('prism-part-pic', seen, r, { highlight: hls[0] }));
      out.push(makeUnique('prism-part-pic', seen, r, { highlight: hls[1] }));
      out.push(makeUnique('prism-height-len', seen, r));
      return out;
    }
    if (lab === 3) {
      w = shuffle(['face', 'edge', 'vertex'], r);
      for (i = 0; i < 3; i++) out.push(makeUnique('prism-count-pic', seen, r, { what: w[i] }));
      return out;
    }
    if (lab === 5) {
      out.push(makeUnique('pyr-name-pic', seen, r));
      var pt = pickOne(['base', 'side', 'edge', 'vertex', 'apex', 'height'], r);
      out.push(makeUnique('pyr-part-pic', seen, r, { highlight: pt === 'edge' ? pickOne(['edge', 'side-edge'], r) : pt }));
      out.push(makeUnique('side-shape', seen, r));
      return out;
    }
    if (lab === 6) {
      w = shuffle(['face', 'edge', 'vertex'], r);
      out.push(makeUnique('pyr-count-pic', seen, r, { what: w[0] }));
      out.push(makeUnique('pyr-count-pic', seen, r, { what: w[1] }));
      out.push(makeUnique('pyr-from-count', seen, r));
      return out;
    }
    var kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  global.PrismCore = {
    NAMES: NAMES, SHAPES: SHAPES, VIEW: VIEW,
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum,
    name: name, counts: counts, fromCount: fromCount,
    solid: solid, viewSolid: viewSolid, highlightTarget: highlightTarget, netLayout: netLayout,
    pickNumWrongs: pickNumWrongs, pickNameWrongs: pickNameWrongs,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PrismCore;
})(typeof window !== 'undefined' ? window : globalThis);
