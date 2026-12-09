// 초등 6학년 2학기 '3. 공간과 입체' 문제 만들기 (SpaceCore에 붙임, docs/math_6-2_space_spec.md §4·§5)
// 관·종류·힌트 표 · 해설 글 · 종류별 문제 · 보기(자연스러운 실수 + 메움) · 한 판. 모양·보이는지 계산은 space_solid-core.js
(function (global) {
  'use strict';

  var C = global.SpaceCore || (typeof require === 'function' ? require('./space_solid-core.js') : null);
  var randInt = C.randInt, pickOne = C.pickOne, pickRng = C.pickRng, shuffle = C.shuffle, josa = C.josa, copyH = C.copyH;
  var hKey = C.hKey, cellsOf = C.cellsOf, total = C.total, maxH = C.maxH, dims = C.dims;
  var normalize = C.normalize, connected = C.connected, makeShape = C.makeShape, topView = C.topView, frontHeights = C.frontHeights;
  var sideHeights = C.sideHeights, barsToSquares = C.barsToSquares, frontView = C.frontView, sideView = C.sideView, layerView = C.layerView;
  var trim = C.trim, token = C.token, mirrorSq = C.mirrorSq, flipSq = C.flipSq, raster = C.raster;
  var visible = C.visible, analyze = C.analyze, hideSpots = C.hideSpots, determinate = C.determinate, hiddenCells = C.hiddenCells;
  var isoClear = C.isoClear, solutions = C.solutions, minMax = C.minMax, viewsOf = C.viewsOf;
  var MAX_TRIES = 600;

  var LAB_KINDS = {
    1: ['dir-view', 'pick-front', 'pick-top'],
    2: ['pic-count', 'hidden-count', 'hidden-count'],
    3: ['views-count', 'views-cell', 'views-count'],
    4: ['num-cell', 'num-front', 'num-side'],
    5: ['layers-count', 'layer-pick', 'layer-at'],
    6: ['views-max', 'views-min', 'fill-box']
  };
  var PRACTICE_KINDS = {
    1: ['dir-view', 'pick-front', 'pick-side', 'pick-top'],
    2: ['pic-count', 'hidden-count'],
    3: ['views-count', 'views-cell'],
    4: ['num-cell', 'num-front', 'num-side'],
    5: ['layers-count', 'layer-pick', 'layer-at'],
    6: ['views-max', 'views-min', 'fill-box']
  };
  var HEAVY = { 'hidden-count': true, 'views-count': true, 'views-max': true, 'views-min': true, 'fill-box': true };
  var KIND_LAB = {};
  (function () {
    var lab, i;
    for (lab = 1; lab <= 6; lab++) for (i = 0; i < PRACTICE_KINDS[lab].length; i++) KIND_LAB[PRACTICE_KINDS[lab][i]] = lab;
  })();
  var PIC_KINDS = { 'pick-front': true, 'pick-side': true, 'pick-top': true, 'num-front': true, 'num-side': true, 'layer-pick': true };
  var CELL_KINDS = { 'views-cell': true, 'num-cell': true };

  var HINTS = {
    'as-top': '위에서 보면 바닥 칸 모양이에요',
    'as-front': '앞에서 보면 줄마다 높이가 보여요',
    'as-side': '옆에서는 앞 줄이 왼쪽에 보여요',
    'side': '옆이 아니라 앞에서 본 모양이에요',
    'front': '앞이 아니라 옆에서 본 모양이에요',
    'mirror': '왼쪽과 오른쪽을 다시 봐요',
    'flip': '위 그림은 앞이 아래줄이에요',
    'cell-move': '바닥 칸 자리를 하나씩 맞춰 봐요',
    'top': '위가 아니라 앞에서 본 높이예요',
    'col-slip': '줄마다 가장 높은 층을 세어요',
    'sum-col': '더하지 말고 가장 큰 수예요',
    'floor': '1층이 아니라 2층 모양이에요',
    'exact': '3층 칸에도 2층이 있어요',
    'third': '3층 말고 2층 모양이에요',
    'visible': '가려진 쌓기나무도 세어요',
    'floor-only': '칸마다 쌓인 층까지 세어요',
    'full': '빈 곳은 세지 않아요',
    'miss-hidden': '숨은 칸에도 1개씩 있어요',
    'hidden-two': '2개면 그림에 보였을 거예요',
    'front-sum': '한 방향 그림만 더하면 안 돼요',
    'side-sum': '한 방향 그림만 더하면 안 돼요',
    'fs-sum': '두 그림을 다 더하면 안 돼요',
    'front-col': '옆에서 본 높이도 함께 봐요',
    'side-col': '앞에서 본 높이도 함께 봐요',
    'col-max': '그 칸 하나만 세어요',
    'one-layer': '2층·3층도 더해요',
    'top-layer': '1층도 더해요',
    'layers-times': '층마다 칸 수가 달라요',
    'exactly': '3층 칸에도 2층이 있어요',
    'above': '수가 2인 칸도 2층이 있어요',
    'sum-up': '2층에는 칸마다 1개예요',
    'min': '앞·옆 중 낮은 층까지 채워요',
    'max': '꼭 필요한 칸만 높이 쌓아요',
    'box-total': '이미 있는 것은 빼요',
    'total': '더 필요한 개수를 물어요',
    'layer-gap': '위층 빈 곳도 세어요',
    'count-slip': '다시 천천히 세어 봐요'
  };

  // ---------- 글 ----------
  function numsOf(h) {
    var out = [], c = cellsOf(h), i;
    for (i = 0; i < c.length; i++) out.push({ sq: c[i], n: h[c[i][1]][c[i][0]] });
    return out;
  }
  function sumText(h) {
    var c = cellsOf(h), parts = [], i;
    for (i = 0; i < c.length; i++) parts.push(h[c[i][1]][c[i][0]]);
    return { list: parts.join(', '), expr: parts.join(' + '), n: parts.length };
  }
  function sumExplain(h, lead) {
    var s = sumText(h), N = total(h);
    if (s.n === 1) return (lead || '') + N + '개예요.';
    return (lead || '') + '칸마다 ' + s.list + '개라서 ' + s.expr + ' = ' + N + ', ' + N + '개예요.';
  }
  function floorsText(bars, from) {
    var parts = [], i;
    for (i = 0; i < bars.length; i++) if (bars[i] > 0) parts.push(bars[i] + '층');
    return from + ' ' + parts.join(', ') + '이에요.';
  }

  function base(kind, h, question, answerText, answerValue, explain) {
    return {
      kind: kind, lab: KIND_LAB[kind], mode: 'num', question: question, h: h, draw: {},
      answerText: answerText, answerValue: answerValue, explain: explain, key: kind + ':' + hKey(h)
    };
  }

  // 조건에 맞는 모양 하나(못 찾으면 마지막 것)
  function shapeWhere(r, pred, opts) {
    var t, h;
    for (t = 0; t < MAX_TRIES; t++) {
      h = makeShape(r, opts);
      if (pred(h)) return h;
    }
    return null;
  }
  function distinctTokens(list) {
    var seen = {}, i;
    for (i = 0; i < list.length; i++) { if (seen[list[i]]) return false; seen[list[i]] = true; }
    return true;
  }
  function threeDistinct(h) {
    return distinctTokens([token(topView(h)), token(frontView(h)), token(sideView(h))]);
  }
  function asymmetric(sq) { return token(sq) !== token(mirrorSq(sq)); }
  function hasHeights(h, list) {
    var i, x, y, ok;
    for (i = 0; i < list.length; i++) {
      ok = false;
      for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) if (h[y][x] === list[i]) ok = true;
      if (!ok) return false;
    }
    return true;
  }
  // 바닥 칸 하나를 옆 빈 자리로 옮긴 이어진 모양들(위 그림 오답)
  function cellMoves(h) {
    var out = [], c = cellsOf(h), i, d, nx, ny, g;
    for (i = 0; i < c.length; i++) for (d = 0; d < 4; d++) {
      nx = c[i][0] + [1, -1, 0, 0][d]; ny = c[i][1] + [0, 0, 1, -1][d];
      if (nx < 0 || ny < 0 || nx > 2 || ny > 2 || h[ny][nx]) continue;
      g = copyH(h); g[ny][nx] = 1; g[c[i][1]][c[i][0]] = 0;
      if (connected(g)) out.push(topView(normalize(g)));
    }
    return out;
  }
  function colSlips(bars) {
    var out = [], i, b;
    for (i = 0; i < bars.length; i++) {
      if (!bars[i]) continue;
      for (b = -1; b <= 1; b += 2) {
        if (bars[i] + b < 1 || bars[i] + b > 3) continue;
        var nb = bars.slice(); nb[i] += b; out.push(barsToSquares(nb));
      }
    }
    return out;
  }
  function sumBars(h, byX) {
    var s = [0, 0, 0], x, y;
    for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) s[byX ? x : y] += h[y][x];
    return s;
  }
  // 그림 보기: 정답 + 자연 오답 둘(토큰이 모두 다름). nat: [{sq, mistake}], fill: 메움(같은 꼴)
  function pickPics(p, answerSq, nat, fill, r) {
    var ans = token(answerSq), used = {}, pool = [], out = [], i, tk;
    used[ans] = true;
    nat = shuffle(nat, r);
    for (i = 0; i < nat.length; i++) pool.push(nat[i]);
    fill = shuffle(fill || [], r);
    for (i = 0; i < fill.length; i++) pool.push(fill[i]);
    for (i = 0; i < pool.length && out.length < 2; i++) {
      tk = token(pool[i].sq);
      if (used[tk]) continue;
      used[tk] = true;
      out.push({ text: tk, sq: trim(pool[i].sq), mistake: pool[i].mistake });
    }
    if (out.length < 2) return false;
    p.mode = 'pic';
    p.answerText = ans;
    p.pics = {};
    p.pics[ans] = trim(answerSq);
    p.pics[out[0].text] = out[0].sq;
    p.pics[out[1].text] = out[1].sq;
    p.picWrongs = [{ text: out[0].text, mistake: out[0].mistake }, { text: out[1].text, mistake: out[1].mistake }];
    return true;
  }

  // ---------- 문제 만들기 ----------
  // opts: { hidden: 1|2 (hidden-count), target: 1|2|3 (칸 문제), dir: 'top'|'front'|'side', wide: true|false (views-max·min 차 2 이상) }
  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, p = null, t;
    for (t = 0; t < 30 && !p; t++) p = tryMake(kind, r, o);
    if (p && p.lab === 1) p.fact = '보이지 않는 쌓기나무는 없어요.';
    return p;
  }

  function tryMake(kind, r, o) {
    var h, p, a, F, S, N, C, M, v, sols, mm, i, tgt, cells, mark, x, y;
    if (kind === 'dir-view') {
      h = shapeWhere(r, function (g) { return threeDistinct(g) && isoClear(g); });
      if (!h) return null;
      var dir = o.dir || pickOne(['top', 'front', 'side'], r);
      var word = { top: '위', front: '앞', side: '옆' };
      p = base(kind, h, '이 그림은 어느 쪽에서 본 모양이에요?', word[dir], null,
        dir === 'top' ? '바닥 칸 모양이라 위에서 본 모양이에요.'
          : dir === 'front' ? '왼쪽부터 줄마다 가장 높은 층이 보여서 앞에서 본 모양이에요.'
            : '앞 줄부터 줄마다 가장 높은 층이 보여서 옆에서 본 모양이에요.');
      p.mode = 'dir';
      p.dir = dir;
      p.draw = { iso: {}, view: dir === 'top' ? topView(h) : dir === 'front' ? frontView(h) : sideView(h) };
      p.dirWrongs = [];
      for (i = 0; i < 3; i++) {
        var d2 = ['top', 'front', 'side'][i];
        if (d2 !== dir) p.dirWrongs.push({ text: word[d2], mistake: 'as-' + d2 });
      }
      p.key = kind + ':' + dir + ':' + hKey(h);
      return p;
    }
    if (kind === 'pick-front' || kind === 'pick-side') {
      var isF = kind === 'pick-front';
      h = shapeWhere(r, function (g) {
        return threeDistinct(g) && asymmetric(isF ? frontView(g) : sideView(g)) && isoClear(g);
      });
      if (!h) return null;
      F = frontHeights(h); S = sideHeights(h);
      p = base(kind, h, isF ? '앞에서 본 모양은 어느 것이에요?' : '옆에서 본 모양은 어느 것이에요?', '', null,
        isF ? '앞에서 보면 ' + floorsText(F, '왼쪽부터').replace(/^ /, '') : '옆에서 보면 ' + floorsText(S, '앞 줄부터').replace(/^ /, ''));
      p.draw = { iso: {} };
      var target = isF ? frontView(h) : sideView(h);
      var nat = [
        { sq: isF ? sideView(h) : frontView(h), mistake: isF ? 'side' : 'front' },
        { sq: mirrorSq(target), mistake: 'mirror' },
        { sq: topView(h), mistake: 'top' }
      ];
      var fill = [], cs = colSlips(isF ? F : S);
      for (i = 0; i < cs.length; i++) fill.push({ sq: cs[i], mistake: 'col-slip' });
      if (!pickPics(p, target, nat, fill, r)) return null;
      return p;
    }
    if (kind === 'pick-top') {
      h = shapeWhere(r, function (g) {
        var tv = topView(g);
        return threeDistinct(g) && distinctTokens([token(tv), token(flipSq(tv)), token(mirrorSq(tv))]) && isoClear(g);
      });
      if (!h) return null;
      var tv = topView(h);
      p = base(kind, h, '위에서 본 모양은 어느 것이에요?', '', null,
        '위에서 보면 바닥 칸 ' + cellsOf(h).length + '개가 보이는 모양이에요.');
      p.draw = { iso: {} };
      p.picFront = true;
      var nat2 = [{ sq: flipSq(tv), mistake: 'flip' }, { sq: mirrorSq(tv), mistake: 'mirror' }, { sq: frontView(h), mistake: 'front' }];
      var mv = cellMoves(h), fill2 = [];
      for (i = 0; i < mv.length; i++) fill2.push({ sq: mv[i], mistake: 'cell-move' });
      nat2.push(fill2.length ? pickOne(fill2, r) : nat2[0]);
      if (!pickPics(p, tv, nat2, fill2, r)) return null;
      return p;
    }
    if (kind === 'pic-count' || kind === 'hidden-count') {
      var k = kind === 'hidden-count' ? (o.hidden || pickOne([1, 2], r)) : 0, info = null;
      h = shapeWhere(r, function (g) {
        if (k && hideSpots(g) < k) return false;
        var an = analyze(g);
        if (!an.ok || an.hidden.length !== k) return false;
        if (k === 0 && an.invisible < 1) return false;
        info = an; return true;
      });
      if (!h && k === 2) { k = 1; h = shapeWhere(r, function (g) { var an = analyze(g); if (an.ok && an.hidden.length === 1) { info = an; return true; } return false; }); }
      if (!h) return null;
      N = total(h);
      if (k) {
        var shown = N - k;
        p = base(kind, h, '쌓기나무는 모두 몇 개예요?', String(N), N,
          '보이지 않는 칸에도 1개씩 있어요. ' + sumExplain(h));
        p.hiddenCount = k;
        p.solvedMarks = info.hidden;
        p.params = { shown: shown };
      } else {
        p = base(kind, h, '쌓기나무는 모두 몇 개예요?', String(N), N, sumExplain(h));
      }
      p.invisible = info.invisible;
      p.draw = { iso: {}, top: {} };
      p.solvedNumbers = numsOf(h);
      p.key = kind + ':' + hKey(h);
      return p;
    }
    if (kind === 'views-count' || kind === 'views-cell') {
      tgt = kind === 'views-cell' ? (o.target || randInt(1, 3, r)) : 0;
      h = shapeWhere(r, function (g) {
        if (tgt && !hasHeights(g, [tgt])) return false;
        var vw = viewsOf(g);
        return solutions(vw.top, vw.F, vw.S).length === 1;
      });
      if (!h) return null;
      F = frontHeights(h); S = sideHeights(h); N = total(h);
      if (kind === 'views-count') {
        p = base(kind, h, '쌓기나무는 모두 몇 개예요?', String(N), N, sumExplain(h, '세 그림에 맞게 쌓으면 '));
      } else {
        cells = cellsOf(h).filter(function (c) { return h[c[1]][c[0]] === tgt; });
        mark = pickOne(cells, r);
        p = base(kind, h, '○ 칸에는 몇 개 쌓였어요?', String(tgt), tgt,
          '세 그림에 맞게 쌓으면 ○ 칸에는 ' + tgt + '개예요.');
        p.mark = mark;
        p.key = kind + ':' + hKey(h) + ':' + mark.join(',');
      }
      p.draw = { views: { mark: p.mark || null } };
      p.solvedNumbers = numsOf(h);
      return p;
    }
    if (kind === 'num-cell') {
      tgt = o.target || randInt(1, 3, r);
      var an2 = null;
      h = shapeWhere(r, function (g) {
        if (!hasHeights(g, [tgt])) return false;
        var an = analyze(g);
        if (!an.ok) return false;
        an2 = an; return true;
      });
      if (!h) return null;
      var hid = {};
      for (i = 0; i < an2.hidden.length; i++) hid[an2.hidden[i].join(',')] = true;
      cells = cellsOf(h).filter(function (c) { return h[c[1]][c[0]] === tgt && !hid[c.join(',')]; });
      if (!cells.length) return null;
      mark = pickOne(cells, r);
      p = base(kind, h, '○ 칸에 쓸 수는 얼마예요?', String(tgt), tgt,
        '○ 칸에는 ' + tgt + '개가 쌓여 있어서 쓸 수는 ' + josa(tgt, '이에요') + '.');
      p.mark = mark;
      p.draw = { iso: {}, top: { mark: mark } };
      p.solvedNumbers = numsOf(h);
      p.key = kind + ':' + hKey(h) + ':' + mark.join(',');
      return p;
    }
    if (kind === 'num-front' || kind === 'num-side') {
      var isF2 = kind === 'num-front';
      h = shapeWhere(r, function (g) { return asymmetric(isF2 ? frontView(g) : sideView(g)) && threeDistinct(g); });
      if (!h) return null;
      F = frontHeights(h); S = sideHeights(h);
      var bars = isF2 ? F : S, sb = sumBars(h, isF2);
      p = base(kind, h, isF2 ? '앞에서 본 모양은 어느 것이에요?' : '옆에서 본 모양은 어느 것이에요?', '', null,
        '줄마다 가장 큰 수를 보면 ' + floorsText(bars, isF2 ? '왼쪽부터' : '앞 줄부터'));
      p.draw = { top: { numbers: numsOf(h) } };
      var tg2 = barsToSquares(bars);
      var nat3 = [
        { sq: isF2 ? sideView(h) : frontView(h), mistake: isF2 ? 'side' : 'front' },
        { sq: mirrorSq(tg2), mistake: 'mirror' }
      ];
      if (Math.max(sb[0], sb[1], sb[2]) <= 3 && token(barsToSquares(sb)) !== token(tg2)) nat3.push({ sq: barsToSquares(sb), mistake: 'sum-col' });
      var fill3 = [], cs3 = colSlips(bars);
      for (i = 0; i < cs3.length; i++) fill3.push({ sq: cs3[i], mistake: 'col-slip' });
      if (!pickPics(p, tg2, nat3, fill3, r)) return null;
      return p;
    }
    if (kind === 'layers-count') {
      h = shapeWhere(r, function (g) { return maxH(g) >= 2; });
      if (!h) return null;
      N = total(h);
      var ls = [], lz;
      for (lz = 1; lz <= maxH(h); lz++) ls.push(layerView(h, lz).length);
      var lparts = [];
      for (lz = 0; lz < ls.length; lz++) lparts.push((lz + 1) + '층 ' + ls[lz] + '개');
      p = base(kind, h, '쌓기나무는 모두 몇 개예요?', String(N), N,
        lparts.join(', ') + '라서 ' + ls.join(' + ') + ' = ' + N + ', ' + N + '개예요.');
      p.draw = { layers: {} };
      p.layerCounts = ls;
      return p;
    }
    if (kind === 'layer-pick') {
      h = shapeWhere(r, function (g) {
        return hasHeights(g, [1, 2, 3]) && distinctTokens([token(layerView(g, 1)), token(layerView(g, 2)), token(layerView(g, 3))]) && determinate(g);
      });
      if (!h) return null;
      var l2 = layerView(h, 2), ex = [], cc = cellsOf(h);
      for (i = 0; i < cc.length; i++) if (h[cc[i][1]][cc[i][0]] === 2) ex.push(cc[i]);
      p = base(kind, h, '2층 모양은 어느 것이에요?', '', null,
        '2개 이상 쌓인 칸이 ' + l2.length + '개라서 2층은 이 모양이에요.');
      p.draw = { iso: {}, top: {} };
      p.picFront = true;
      var nat4 = [{ sq: layerView(h, 1), mistake: 'floor' }, { sq: layerView(h, 3), mistake: 'third' }];
      if (ex.length) nat4.push({ sq: ex, mistake: 'exact' });
      if (!pickPics(p, l2, nat4, [{ sq: mirrorSq(l2), mistake: 'mirror' }, { sq: flipSq(l2), mistake: 'mirror' }], r)) return null;
      p.solvedNumbers = numsOf(h);
      return p;
    }
    if (kind === 'layer-at') {
      h = shapeWhere(r, function (g) { return hasHeights(g, [1, 2, 3]); });
      if (!h) return null;
      a = layerView(h, 2).length;
      p = base(kind, h, '2층에 있는 쌓기나무는 몇 개예요?', String(a), a,
        '2 이상인 칸이 ' + a + '개라서 2층에는 ' + a + '개예요.');
      p.draw = { top: { numbers: numsOf(h) } };
      return p;
    }
    if (kind === 'views-max' || kind === 'views-min') {
      var wide = o.wide !== undefined ? o.wide : r() < 0.5;
      h = shapeWhere(r, function (g) {
        var vw = viewsOf(g), m2 = minMax(vw.top, vw.F, vw.S);
        if (m2.count < 2 || m2.min >= m2.max) return false;
        return wide ? m2.max - m2.min >= 2 : true;
      });
      if (!h) return null;
      var vw2 = viewsOf(h);
      mm = minMax(vw2.top, vw2.F, vw2.S);
      if (kind === 'views-max') {
        p = base(kind, h, '쌓기나무가 가장 많을 때 몇 개예요?', String(mm.max), mm.max,
          sumExplain(mm.maxH, '앞·옆 중 낮은 층까지 쌓으면 '));
        p.solvedNumbers = numsOf(mm.maxH);
      } else {
        var st = sumText(mm.minH);
        p = base(kind, h, '쌓기나무가 가장 적을 때 몇 개예요?', String(mm.min), mm.min,
          '예를 들어 칸마다 ' + st.list + '개로 쌓으면 ' + st.expr + ' = ' + mm.min + ', 가장 적을 때 ' + mm.min + '개예요.');
        p.solvedNumbers = numsOf(mm.minH);
      }
      p.mm = { min: mm.min, max: mm.max, count: mm.count };
      p.draw = { views: {} };
      return p;
    }
    if (kind === 'fill-box') {
      h = shapeWhere(r, function (g) {
        var dm = dims(g);
        return dm.w * dm.d * maxH(g) - total(g) >= 2 && determinate(g);
      });
      if (!h) return null;
      var dm2 = dims(h), B = dm2.w * dm2.d, Mx = maxH(h), V = B * Mx;
      N = total(h); a = V - N;
      p = base(kind, h, '몇 개 더 필요해요?', String(a), a,
        '점선 직육면체는 ' + dm2.w + ' × ' + dm2.d + ' × ' + Mx + ' = ' + V + '개라서 ' + V + ' − ' + N + ' = ' + a + ', ' + a + '개예요.');
      p.fact = '더 쌓아서 점선 직육면체를 꽉 채워요.';
      p.draw = { iso: { ghostBox: { w: dm2.w, d: dm2.d, hgt: Mx } }, top: {} };
      p.solvedNumbers = numsOf(h);
      p.box = { w: dm2.w, d: dm2.d, hgt: Mx, V: V };
      return p;
    }
    return null;
  }

  // ---------- 보기 ----------
  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, h = p.h, ans = p.answerValue, i;
    if (p.mode === 'dir') { p.slot = null; return p.dirWrongs.slice(); }
    if (p.mode === 'pic') { p.slot = null; return p.picWrongs.slice(); }
    if (CELL_KINDS[k]) {
      var out = [], F = frontHeights(h), S = sideHeights(h), mx = p.mark[0], my = p.mark[1], v;
      for (v = 1; v <= 3; v++) {
        if (v === ans) continue;
        var ms = 'count-slip';
        if (k === 'views-cell') { if (v === F[mx]) ms = 'front-col'; else if (v === S[my]) ms = 'side-col'; }
        else if (v === F[mx]) ms = 'col-max';
        out.push({ text: String(v), mistake: ms });
      }
      p.slot = ans === 1 ? 'small' : ans === 2 ? 'middle' : 'big';
      return out;
    }
    var nat = [], slips = [], seen = {};
    seen[ans] = true;
    function add(val, mistake) {
      if (val > 0 && val === Math.floor(val) && !seen[val]) { seen[val] = true; nat.push({ text: String(val), val: val, mistake: mistake }); }
    }
    function addSlip(val) {
      if (val > 0 && !seen[val]) { seen[val] = true; slips.push({ text: String(val), val: val, mistake: 'count-slip' }); }
    }
    var N = total(h), C = cellsOf(h).length, M = maxH(h), dm = dims(h), B = dm.w * dm.d;
    var Fh = frontHeights(h), Sh = sideHeights(h), fsum = Fh[0] + Fh[1] + Fh[2], ssum = Sh[0] + Sh[1] + Sh[2];
    if (k === 'pic-count') {
      add(N - p.invisible, 'visible'); add(C, 'floor-only'); if (B * M > ans) add(B * M, 'full');
      if (C * M > ans) add(C * M, 'layers-times');
    } else if (k === 'hidden-count') {
      add(ans - p.hiddenCount, 'miss-hidden'); add(C, 'floor-only'); add(ans + p.hiddenCount, 'hidden-two');
      if (B * M > ans) add(B * M, 'full');
      if (C * M > ans) add(C * M, 'layers-times');
    } else if (k === 'views-count') {
      add(fsum, 'front-sum'); add(ssum, 'side-sum'); add(C, 'floor-only'); add(fsum + ssum, 'fs-sum');
      if (C * M > ans) add(C * M, 'full');
    } else if (k === 'layers-count') {
      add(C, 'one-layer'); add(N - C, 'top-layer'); if (M * C > ans) add(M * C, 'layers-times');
      if (B * M > ans) add(B * M, 'full');
    } else if (k === 'layer-at') {
      var ex = 0, ab = 0, su2 = 0, x, y;
      for (y = 0; y < 3; y++) for (x = 0; x < 3; x++) {
        if (h[y][x] === 2) ex++;
        if (h[y][x] === 3) ab++;
        if (h[y][x] >= 2) su2 += h[y][x];
      }
      add(ex, 'exactly'); add(ab, 'above'); add(C, 'floor-only'); add(su2, 'sum-up');
    } else if (k === 'views-max') {
      add(p.mm.min, 'min'); add(fsum, 'front-sum'); add(ssum, 'side-sum');
      if (fsum + ssum > ans) add(fsum + ssum, 'fs-sum');
      if (C * M > ans) add(C * M, 'full');
    } else if (k === 'views-min') {
      add(p.mm.max, 'max'); add(fsum + ssum, 'fs-sum');
      if (C < ans) add(C, 'floor-only');
      add(fsum, 'front-sum'); add(ssum, 'side-sum');
    } else if (k === 'fill-box') {
      add(p.box.V, 'box-total'); add(N, 'total'); add(B - C, 'layer-gap');
    }
    for (i = 1; i <= 3; i++) { addSlip(ans + i); addSlip(ans - i); }

    function rankOf(pair) { return (pair[0].val < ans ? 1 : 0) + (pair[1].val < ans ? 1 : 0); }
    function pairs(pool, needNat) {
      var o2 = [], a2, b2;
      for (a2 = 0; a2 < pool.length; a2++) for (b2 = a2 + 1; b2 < pool.length; b2++) {
        if (needNat === 2 && (pool[a2].mistake === 'count-slip' || pool[b2].mistake === 'count-slip')) continue;
        if (needNat === 1 && pool[a2].mistake === 'count-slip' && pool[b2].mistake === 'count-slip') continue;
        o2.push([pool[a2], pool[b2]]);
      }
      return o2;
    }
    var slotNames = ['small', 'middle', 'big'];
    var want = randInt(0, 2, r), order = [want], rest = shuffle([0, 1, 2], r), ri, ti, pi, hit, all;
    for (ri = 0; ri < 3; ri++) if (rest[ri] !== want) order.push(rest[ri]);
    var tries = [[nat, 2], [nat.concat(slips), 1], [nat.concat(slips), 0]];
    for (ri = 0; ri < 3; ri++) {
      for (ti = 0; ti < tries.length; ti++) {
        all = pairs(tries[ti][0], tries[ti][1]); hit = [];
        for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[ri]) hit.push(all[pi]);
        if (hit.length) {
          var got = pickOne(hit, r);
          p.slot = slotNames[order[ri]];
          return [{ text: got[0].text, mistake: got[0].mistake }, { text: got[1].text, mistake: got[1].mistake }];
        }
      }
    }
    var m = nat.concat(slips);
    p.slot = slotNames[rankOf([m[0], m[1]])];
    return [{ text: m[0].text, mistake: m[0].mistake }, { text: m[1].text, mistake: m[1].mistake }];
  }

  function hintFor(mistake, p) {
    var k = p ? p.kind : '';
    if (mistake === 'mirror') {
      if (k === 'pick-side' || k === 'num-side' || k === 'layer-pick') return '앞 줄이 어느 쪽인지 다시 봐요';
      return HINTS.mirror;
    }
    if (mistake === 'top') return k === 'pick-side' ? '위가 아니라 옆에서 본 높이예요' : '위가 아니라 앞에서 본 높이예요';
    if (mistake === 'front' && k === 'pick-top') return '위에서 보면 바닥 칸 모양이에요';
    if (mistake === 'full' && (k === 'views-max' || k === 'views-count')) return '앞·옆 높이를 넘으면 안 돼요';
    if (mistake === 'floor-only' && k === 'layer-at') return '1인 칸은 2층이 없어요';
    return HINTS[mistake] || '다시 천천히 살펴봐요';
  }

  // ---------- 판 ----------
  function makeUnique(kind, seen, r, opts) {
    var i, p = null, q;
    for (i = 0; i < 40; i++) {
      q = makeProblem(kind, r, opts);
      if (!q) continue;
      p = q;
      if (!seen[hKey(q.h)]) break;
    }
    if (p) seen[hKey(p.h)] = true;
    return p;
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, i, t, ok, kinds, opts;
    if (lab === 7) {
      var picked = [], rest = [], ln, ks, heavy = 0, list = [];
      for (ln = 1; ln <= 6; ln++) {
        ks = shuffle(PRACTICE_KINDS[ln], r);
        picked.push(ks[0]);
        for (i = 1; i < ks.length; i++) rest.push(ks[i]);
      }
      for (i = 0; i < picked.length; i++) if (HEAVY[picked[i]]) heavy++;
      rest = shuffle(rest, r);
      for (i = 0; i < rest.length && picked.length < 10; i++) {
        if (HEAVY[rest[i]] && heavy >= 4) continue;
        if (HEAVY[rest[i]]) heavy++;
        picked.push(rest[i]);
      }
      for (i = 0; i < picked.length; i++) list.push(makeUnique(picked[i], seen, r, null));
      for (t = 0; t < 80; t++) {
        list = shuffle(list, r); ok = true;
        for (i = 1; i < list.length; i++) if (list[i].lab === list[i - 1].lab) { ok = false; break; }
        if (ok) break;
      }
      return list;
    }
    kinds = LAB_KINDS[lab].slice();
    if (lab === 1 && r() < 0.5) kinds[1] = 'pick-side';
    for (i = 0; i < kinds.length; i++) {
      opts = null;
      if (lab === 2 && i > 0) opts = { hidden: i };
      out.push(makeUnique(kinds[i], seen, r, opts));
    }
    return out;
  }


  var api = {
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, HEAVY: HEAVY, KIND_LAB: KIND_LAB, PIC_KINDS: PIC_KINDS, HINTS: HINTS,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  for (var name in api) C[name] = api[name];
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
