// 초등 6학년 2학기 '3. 공간과 입체' 순수 계산 (SpaceCore, docs/math_6-2_space_spec.md) — 모양·평면 그림·보이는지·세 그림 해
// 높이 지도 h[y][x](3 × 3, y 0이 앞, 0은 빈 칸) · 보이는지 판정(깊이 비교 격자) · 세 그림 해 세기. 문제·보기·판은 space_solid-make.js가 같은 SpaceCore에 붙인다
(function (global) {
  'use strict';

  var PROJ = { k: 0.35 };
  var U = 20;
  var D = 7; // = U × PROJ.k
  var CLOSE = D / U;
  var UMIN = -27, VMIN = -7, RW = 136, RH = 116; // x·y -1~3, z 0~3을 모두 담는 격자
  var SEE = 0.6; // 맨 위 윗면이 이만큼 보이면 「잘 보임」

  // ---------- 난수 ----------
  var fallbackState = 135792468;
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
  // 숫자로 끝나는 말 뒤 「이에요/예요」·「을/를」
  function josa(text, type) {
    var s = String(text), ch = s.slice(-1), b;
    if (/[0-9]/.test(ch)) b = !!DIGIT_BATCHIM[ch];
    else {
      var code = ch.charCodeAt(0);
      b = code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0;
    }
    if (type === '을') return s + (b ? '을' : '를');
    if (type === '이라') return s + (b ? '이라' : '라');
    return s + (b ? '이에요' : '예요');
  }

  // ---------- 높이 지도 ----------
  function emptyH() { return [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; }
  function copyH(h) { return [h[0].slice(), h[1].slice(), h[2].slice()]; }
  function hKey(h) { return h[0].join('') + '/' + h[1].join('') + '/' + h[2].join(''); }
  function cellsOf(h) { // 앞줄 왼쪽부터
    var out = [], x, y;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] > 0) out.push([x, y]);
    return out;
  }
  function total(h) {
    var s = 0, x, y;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) s += h[y][x];
    return s;
  }
  function maxH(h) {
    var m = 0, x, y;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] > m) m = h[y][x];
    return m;
  }
  function dims(h) { // 바닥을 감싸는 상자 가로·세로 칸 수
    var w = 0, d = 0, x, y;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] > 0) { if (x + 1 > w) w = x + 1; if (y + 1 > d) d = y + 1; }
    return { w: w, d: d };
  }
  // 가장 작은 x = 0, 가장 작은 y = 0으로 당겨 맞춤
  function normalize(h) {
    var mx = 3, my = 3, x, y, out = emptyH();
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] > 0) { if (x < mx) mx = x; if (y < my) my = y; }
    if (mx === 3) return out;
    for (y = my; y < 3; y++) for (x = mx; x < 3; x++) out[y - my][x - mx] = h[y][x];
    return out;
  }
  function connected(h) {
    var cells = cellsOf(h), seen = {}, stack, c, n = 0, dir, nx, ny;
    if (!cells.length) return false;
    stack = [cells[0]]; seen[cells[0].join(',')] = true;
    while (stack.length) {
      c = stack.pop(); n++;
      for (dir = 0; dir < 4; dir++) {
        nx = c[0] + [1, -1, 0, 0][dir]; ny = c[1] + [0, 0, 1, -1][dir];
        if (nx < 0 || ny < 0 || nx > 2 || ny > 2 || !h[ny][nx] || seen[nx + ',' + ny]) continue;
        seen[nx + ',' + ny] = true; stack.push([nx, ny]);
      }
    }
    return n === cells.length;
  }
  // 바닥 칸 3~7개가 변으로 이어진 모양, 높이 1~3
  function makeShape(rng, opts) {
    var r = pickRng(rng), o = opts || {};
    var cmin = o.cmin || 3, cmax = o.cmax || 7, tmin = o.tmin || 4, tmax = o.tmax || 14;
    var t, n, h, cells, cand, c, x, y, s;
    for (t = 0; t < 200; t++) {
      n = randInt(cmin, cmax, r);
      h = emptyH();
      h[randInt(0, 2, r)][randInt(0, 2, r)] = 1;
      while (cellsOf(h).length < n) {
        cells = cellsOf(h); cand = [];
        for (c = 0; c < cells.length; c++) {
          x = cells[c][0]; y = cells[c][1];
          if (x > 0 && !h[y][x - 1]) cand.push([x - 1, y]);
          if (x < 2 && !h[y][x + 1]) cand.push([x + 1, y]);
          if (y > 0 && !h[y - 1][x]) cand.push([x, y - 1]);
          if (y < 2 && !h[y + 1][x]) cand.push([x, y + 1]);
        }
        c = pickOne(cand, r); h[c[1]][c[0]] = 1;
      }
      cells = cellsOf(h);
      for (c = 0; c < cells.length; c++) h[cells[c][1]][cells[c][0]] = randInt(1, 3, r);
      s = total(h);
      if (s >= tmin && s <= tmax) return normalize(h);
    }
    return normalize(h);
  }

  // ---------- 평면 그림 ----------
  function topView(h) {
    var out = [], c = cellsOf(h), i;
    for (i = 0; i < c.length; i++) out.push([c[i][0], c[i][1]]);
    return out;
  }
  function frontHeights(h) { // 줄(x)마다 가장 높은 층
    var f = [0, 0, 0], x, y;
    for (x = 0; x < 3; x++) for (y = 0; y < 3; y++) if (h[y][x] > f[x]) f[x] = h[y][x];
    return f;
  }
  function sideHeights(h) { // 줄(y)마다, 앞 줄부터
    var s = [0, 0, 0], x, y;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] > s[y]) s[y] = h[y][x];
    return s;
  }
  function barsToSquares(bars) {
    var out = [], i, z;
    for (i = 0; i < bars.length; i++) for (z = 0; z < bars[i]; z++) out.push([i, z]);
    return out;
  }
  function frontView(h) { return barsToSquares(frontHeights(h)); }
  function sideView(h) { return barsToSquares(sideHeights(h)); }
  function layerView(h, n) {
    var out = [], c = cellsOf(h), i;
    for (i = 0; i < c.length; i++) if (h[c[i][1]][c[i][0]] >= n) out.push([c[i][0], c[i][1]]);
    return out;
  }
  function trim(sq) {
    var mc = Infinity, mr = Infinity, i, out = [];
    for (i = 0; i < sq.length; i++) { if (sq[i][0] < mc) mc = sq[i][0]; if (sq[i][1] < mr) mr = sq[i][1]; }
    for (i = 0; i < sq.length; i++) out.push([sq[i][0] - mc, sq[i][1] - mr]);
    return out;
  }
  function extent(sq) {
    var w = 0, hh = 0, i;
    for (i = 0; i < sq.length; i++) { if (sq[i][0] + 1 > w) w = sq[i][0] + 1; if (sq[i][1] + 1 > hh) hh = sq[i][1] + 1; }
    return { cols: w, rows: hh };
  }
  // 그림을 줄 글로: 위 줄부터, ■ 칸 · □ 빈 칸, 줄은 /
  function token(sq) {
    var t = trim(sq), e = extent(t), on = {}, rows = [], i, c, row, line;
    for (i = 0; i < t.length; i++) on[t[i][0] + ',' + t[i][1]] = true;
    for (row = e.rows - 1; row >= 0; row--) {
      line = '';
      for (c = 0; c < e.cols; c++) line += on[c + ',' + row] ? '■' : '□';
      rows.push(line);
    }
    return rows.join('/');
  }
  function mirrorSq(sq) {
    var t = trim(sq), e = extent(t), out = [], i;
    for (i = 0; i < t.length; i++) out.push([e.cols - 1 - t[i][0], t[i][1]]);
    return out;
  }
  function flipSq(sq) {
    var t = trim(sq), e = extent(t), out = [], i;
    for (i = 0; i < t.length; i++) out.push([t[i][0], e.rows - 1 - t[i][1]]);
    return out;
  }

  // ---------- 보이는지 (깊이 비교 격자) ----------
  // 화면 좌표 u = X·U + Y·D, v = Z·U + Y·D (v 위가 +). 보는 사람 쪽으로 가까움 = (X + Z)·D/U − Y.
  // 화소 판정 점은 (i + 0.5, j + 0.25) — 격자선·45° 대각선에 걸치지 않음. 면 안쪽은 반열린 구간.
  function cubesOf(h) { // 그리기 순서(뒤 → 앞, 아래 → 위, 왼쪽 → 오른쪽)
    var out = [], x, y, z;
    for (y = 2; y >= 0; y--) for (z = 0; z < 3; z++) for (x = 0; x < 3; x++) if (h[y][x] > z) out.push([x, y, z]);
    return out;
  }
  function closeness(X, Y, Z) { return (X + Z) * CLOSE - Y; }
  function su(i) { return UMIN + i + 0.5; }
  function sv(j) { return VMIN + j + 0.25; }
  function iFrom(u) { return Math.ceil(u - UMIN - 0.5); }
  function jFrom(v) { return Math.ceil(v - VMIN - 0.25); }
  // 면 하나의 화소마다 fn(인덱스, 가까움) 부름. face 0 윗면 · 1 앞면 · 2 옆면
  function eachFacePixel(x, y, z, face, fn) {
    var i, j, u, v, t, i0, i1, j0, j1, u0, v0;
    if (face === 1) {
      u0 = x * U + y * D; v0 = z * U + y * D;
      i0 = Math.max(0, iFrom(u0)); i1 = Math.min(RW, iFrom(u0 + U));
      j0 = Math.max(0, jFrom(v0)); j1 = Math.min(RH, jFrom(v0 + U));
      for (j = j0; j < j1; j++) for (i = i0; i < i1; i++) {
        fn(j * RW + i, closeness(x + (su(i) - u0) / U, y, z + (sv(j) - v0) / U));
      }
    } else if (face === 0) {
      u0 = x * U + y * D; v0 = (z + 1) * U + y * D;
      i0 = Math.max(0, iFrom(u0)); i1 = Math.min(RW, iFrom(u0 + U + D));
      j0 = Math.max(0, jFrom(v0)); j1 = Math.min(RH, jFrom(v0 + D));
      for (j = j0; j < j1; j++) {
        v = sv(j); t = (v - v0) / D;
        for (i = i0; i < i1; i++) {
          u = su(i);
          if (u < u0 + t * D || u >= u0 + t * D + U) continue;
          fn(j * RW + i, closeness(x + (u - u0 - t * D) / U, y + t, z + 1));
        }
      }
    } else {
      u0 = (x + 1) * U + y * D; v0 = z * U + y * D;
      i0 = Math.max(0, iFrom(u0)); i1 = Math.min(RW, iFrom(u0 + D));
      j0 = Math.max(0, jFrom(v0)); j1 = Math.min(RH, jFrom(v0 + U + D));
      for (i = i0; i < i1; i++) {
        u = su(i); t = (u - u0) / D;
        for (j = j0; j < j1; j++) {
          v = sv(j);
          if (v < v0 + t * D || v >= v0 + t * D + U) continue;
          fn(j * RW + i, closeness(x + 1, y + t, z + (v - v0 - t * D) / U));
        }
      }
    }
  }
  // 격자 칠하기: ids[화소] = 쌓기나무 번호 × 3 + 면 (−1 빈 곳), depth[화소] = 가까움
  function raster(h) {
    var cubes = cubesOf(h), n = RW * RH, depth = new Float64Array(n), ids = new Int16Array(n), c, f;
    for (c = 0; c < n; c++) { depth[c] = -Infinity; ids[c] = -1; }
    for (c = 0; c < cubes.length; c++) {
      for (f = 0; f < 3; f++) {
        (function (id) {
          eachFacePixel(cubes[c][0], cubes[c][1], cubes[c][2], f, function (k, cl) {
            if (cl > depth[k]) { depth[k] = cl; ids[k] = id; }
          });
        })(c * 3 + f);
      }
    }
    return { cubes: cubes, depth: depth, ids: ids };
  }
  var TOP_AREA = (function () {
    var n = 0;
    eachFacePixel(0, 0, 0, 0, function () { n++; });
    return n;
  })();
  // 쌓기나무마다 면별 보이는 화소 수
  function visible(h) {
    var rs = raster(h), cnt = [], k, c;
    for (c = 0; c < rs.cubes.length; c++) cnt.push([0, 0, 0]);
    for (k = 0; k < rs.ids.length; k++) if (rs.ids[k] >= 0) cnt[Math.floor(rs.ids[k] / 3)][rs.ids[k] % 3]++;
    return { cubes: rs.cubes, count: cnt, depth: rs.depth };
  }
  // (x, y, z)에 하나를 놓으면 그 윗면이 몇 화소 보일지
  function addedTop(info, x, y, z) {
    var n = 0;
    eachFacePixel(x, y, z, 0, function (k, cl) { if (cl > info.depth[k]) n++; });
    return n;
  }
  function analyze(h) {
    var info = visible(h), cols = {}, c, cu, key, x, y, out = { ok: true, hidden: [], invisible: 0, info: info };
    for (c = 0; c < info.cubes.length; c++) {
      cu = info.cubes[c]; key = cu[0] + ',' + cu[1];
      if (!cols[key]) cols[key] = { any: 0, top: 0 };
      cols[key].any += info.count[c][0] + info.count[c][1] + info.count[c][2];
      if (info.count[c][0] + info.count[c][1] + info.count[c][2] === 0) out.invisible++;
      if (cu[2] === h[cu[1]][cu[0]] - 1) cols[key].top = info.count[c][0];
    }
    var need = SEE * TOP_AREA;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) {
      if (!h[y][x]) continue;
      key = x + ',' + y;
      if (addedTop(info, x, y, h[y][x]) < need) { out.ok = false; continue; }
      if (cols[key].top >= need) continue;
      if (cols[key].any === 0 && h[y][x] === 1) { out.hidden.push([x, y]); continue; }
      out.ok = false;
    }
    return out;
  }
  // 숨을 수 있는 칸 수(미리 거르기): 높이 1이고 바로 앞 칸이 2층 이상
  function hideSpots(h) {
    var n = 0, x, y;
    for (y = 1; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] === 1 && h[y - 1][x] >= 2) n++;
    return n;
  }
  function determinate(h) { return analyze(h).ok; }
  function hiddenCells(h) { return analyze(h).hidden; }
  // 겨냥도만 보는 문제(1관): 숨은 칸 없음 + 모든 칸 맨 위가 잘 보임. 화면이 「보이지 않는 쌓기나무는 없어요.」를 함께 보여 줌(교과서 약속)
  function isoClear(h) {
    var a = analyze(h);
    return a.ok && a.hidden.length === 0;
  }

  // ---------- 세 그림 해 ----------
  // 바닥 칸(top)과 앞 높이 F·옆 높이 S를 만족하는 높이 지도(칸마다 1~3) 모두 — 개수 제한 없음
  function solutions(top, F, S) {
    var out = [], n = top.length, hs = [], i;
    for (i = 0; i < n; i++) hs.push(1);
    function check() {
      var f = [0, 0, 0], s = [0, 0, 0], k, x, y, hv;
      for (k = 0; k < n; k++) {
        x = top[k][0]; y = top[k][1]; hv = hs[k];
        if (hv > f[x]) f[x] = hv;
        if (hv > s[y]) s[y] = hv;
      }
      for (k = 0; k < 3; k++) if (f[k] !== (F[k] || 0) || s[k] !== (S[k] || 0)) return false;
      return true;
    }
    function rec(k) {
      if (k === n) {
        if (check()) {
          var h = emptyH(), q;
          for (q = 0; q < n; q++) h[top[q][1]][top[q][0]] = hs[q];
          out.push(h);
        }
        return;
      }
      var lim = Math.min(3, F[top[k][0]] || 0, S[top[k][1]] || 0), v;
      for (v = 1; v <= lim; v++) { hs[k] = v; rec(k + 1); }
    }
    rec(0);
    return out;
  }
  function minMax(top, F, S) {
    var sols = solutions(top, F, S), lo = Infinity, hi = -Infinity, loH = null, hiH = null, i, t;
    for (i = 0; i < sols.length; i++) {
      t = total(sols[i]);
      if (t < lo) { lo = t; loH = sols[i]; }
      if (t > hi) { hi = t; hiH = sols[i]; }
    }
    return { count: sols.length, min: lo, max: hi, minH: loH, maxH: hiH };
  }
  function viewsOf(h) { return { top: topView(h), F: frontHeights(h), S: sideHeights(h) }; }

  global.SpaceCore = {
    PROJ: PROJ,
    TOP_AREA: TOP_AREA,
    randInt: randInt,
    pickOne: pickOne,
    pickRng: pickRng,
    shuffle: shuffle,
    josa: josa,
    copyH: copyH,
    hKey: hKey,
    cellsOf: cellsOf,
    total: total,
    maxH: maxH,
    dims: dims,
    normalize: normalize,
    connected: connected,
    makeShape: makeShape,
    topView: topView,
    frontHeights: frontHeights,
    sideHeights: sideHeights,
    barsToSquares: barsToSquares,
    frontView: frontView,
    sideView: sideView,
    layerView: layerView,
    trim: trim,
    token: token,
    mirrorSq: mirrorSq,
    flipSq: flipSq,
    raster: raster,
    visible: visible,
    analyze: analyze,
    hideSpots: hideSpots,
    determinate: determinate,
    hiddenCells: hiddenCells,
    isoClear: isoClear,
    solutions: solutions,
    minMax: minMax,
    viewsOf: viewsOf
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.SpaceCore;
})(typeof window !== 'undefined' ? window : globalThis);
