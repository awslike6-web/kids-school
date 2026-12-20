// 5-2 수학 5단원 직육면체와 정육면체: 5·6관 전개도·주사위 문제 (CuboidNets, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_move_spec.md §12. 초안: 안티그래비티 Helium, 검토: Claude
(function (global) {
  'use strict';

  var G = global.CuboidGeo;
  var S = global.MathSlots;
  var josa = global.MathExplorer.josa;
  var MAX_TRY = 400;
  var OPP_BOX = [2, 3, 0, 1, 5, 4];
  var FIG_NAMES = ['가', '나', '다'];
  var PT_NAMES = ['ㄴ', 'ㄷ', 'ㄹ'];

  var KINDS = {
    5: ['nt-yes', 'nt-no', 'nt-in', 'nt-out', 'nb-opp', 'nb-len'],
    6: ['dc-line', 'dc-turn', 'dc-fill', 'dc-meet']
  };
  var HINTS = {
    nt: '한 면을 바닥에 두고 접어 봐요',
    len: '접으면 ?가 어느 변과 붙을까요?',
    fill: '?와 마주 보는 면부터 찾아봐요',
    meet: '점 ㄱ 옆의 두 변이 어디에 붙나요?',
    'nb-opp': '칠한 면을 바닥에 두고 접어 봐요',
    'dc-line': '칠한 면을 바닥에 두고 접어 봐요',
    'dc-turn': '칠한 면을 바닥에 두고 접어 봐요'
  };

  function ri(min, max, rng) {
    var r = typeof rng === 'function' ? rng : Math.random;
    return min + Math.floor(r() * (max - min + 1));
  }
  function norm(cells) {
    var mx = cells[0][0], my = cells[0][1], i;
    for (i = 1; i < cells.length; i++) {
      if (cells[i][0] < mx) mx = cells[i][0];
      if (cells[i][1] < my) my = cells[i][1];
    }
    return cells.map(function (c) { return [c[0] - mx, c[1] - my]; });
  }
  function turn(cells, k) {
    var flip = k >= 4 ? 1 : 0, rot = k % 4;
    return norm(cells.map(function (c) {
      var x = flip ? -c[0] : c[0], y = c[1], r, t;
      for (r = 0; r < rot; r++) { t = x; x = -y; y = t; }
      return [x, y];
    }));
  }
  function cellKey(cells) {
    return cells.map(function (c) { return c[0] + ',' + c[1]; }).sort().join(';');
  }
  function canon(cells) {
    var best = cellKey(turn(cells, 0)), k, s;
    for (k = 1; k < 8; k++) {
      s = cellKey(turn(cells, k));
      if (s < best) best = s;
    }
    return best;
  }
  function hasMap(cells) {
    var m = {}, i;
    for (i = 0; i < cells.length; i++) m[cells[i][0] + ',' + cells[i][1]] = true;
    return m;
  }
  function badCat(cells) {
    var m = hasMap(cells), rx = {}, ry = {}, i, x, y;
    for (i = 0; i < cells.length; i++) {
      x = cells[i][0]; y = cells[i][1];
      if (m[(x + 1) + ',' + y] && m[x + ',' + (y + 1)] && m[(x + 1) + ',' + (y + 1)]) return 'block';
      rx[x] = (rx[x] || 0) + 1;
      ry[y] = (ry[y] || 0) + 1;
    }
    for (x in rx) if (rx[x] >= 5) return 'line';
    for (y in ry) if (ry[y] >= 5) return 'line';
    return 'hard';
  }
  function calcBadNets() {
    var out = { hard: [], block: [], line: [] };
    var cur = [[[0, 0]]], dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    var n, next, seen, i, base, m, j, d, nx, ny, cand, key;
    for (n = 1; n < 6; n++) {
      next = []; seen = {};
      for (i = 0; i < cur.length; i++) {
        base = cur[i]; m = hasMap(base);
        for (j = 0; j < base.length; j++) {
          for (d = 0; d < 4; d++) {
            nx = base[j][0] + dirs[d][0]; ny = base[j][1] + dirs[d][1];
            if (m[nx + ',' + ny]) continue;
            cand = norm(base.concat([[nx, ny]]));
            key = canon(cand);
            if (!seen[key]) { seen[key] = true; next.push(cand); }
          }
        }
      }
      cur = next;
    }
    for (i = 0; i < cur.length; i++) {
      if (!G.foldNet(cur[i]).isCube) out[badCat(cur[i])].push(cur[i]);
    }
    return out;
  }
  var BAD_NETS = calcBadNets();

  function pickGood(rng) {
    return turn(G.CUBE_NETS[ri(0, G.CUBE_NETS.length - 1, rng)], ri(0, 7, rng));
  }
  function pickBad(rng) {
    var r = ri(1, 100, rng);
    var cat = r <= 60 ? 'hard' : (r <= 85 ? 'block' : 'line');
    var list = BAD_NETS[cat];
    return { cells: turn(list[ri(0, list.length - 1, rng)], ri(0, 7, rng)), cat: cat };
  }

  function makeNtYesNo(kind, rng) {
    var yes = kind === 'nt-yes', bad = yes ? null : pickBad(rng);
    var cells = yes ? pickGood(rng) : bad.cells;
    var exp = yes ? '6개의 면이 겹치지 않고 하나씩 자리를 잡아요.'
      : (bad.cat === 'block' ? '네 칸이 한데 뭉쳐 있으면 접을 수 없어요.'
        : (bad.cat === 'line' ? '한 줄에 5칸이 이어지면 첫 칸과 다섯째 칸이 겹쳐요.'
          : '접으면 두 면이 같은 자리에서 겹치고 한쪽이 비어요.'));
    var ans = yes ? '정육면체가 돼요' : '정육면체가 안 돼요';
    var badTok = yes ? '정육면체가 안 돼요' : '정육면체가 돼요';
    return {
      kind: kind,
      question: '이 전개도를 접으면 정육면체가 될까요?',
      answerText: ans,
      wrongs: [{ token: badTok, mistake: 'nt' }],
      order: ['정육면체가 돼요', '정육면체가 안 돼요'],
      show: { type: 'net', cells: cells },
      explain: exp
    };
  }
  function makeNtInOut(kind, rng) {
    var isIn = kind === 'nt-in', goodN = isIn ? 1 : 2, badN = isIn ? 2 : 1;
    var items = [], seen = {}, tries = 0, c, k;
    while (items.length < goodN && tries < MAX_TRY) {
      tries++; c = pickGood(rng); k = canon(c);
      if (!seen[k]) { seen[k] = true; items.push({ cells: c, good: true }); }
    }
    while (items.length < goodN + badN && tries < MAX_TRY * 2) {
      tries++; c = pickBad(rng).cells; k = canon(c);
      if (!seen[k]) { seen[k] = true; items.push({ cells: c, good: false }); }
    }
    var mixed = S.shuffle(items, rng), figs = [], ansIdx = 0, i, w = [];
    for (i = 0; i < mixed.length; i++) {
      figs.push(mixed[i].cells);
      if (mixed[i].good === isIn) ansIdx = i;
    }
    for (i = 0; i < 3; i++) if (i !== ansIdx) w.push({ token: FIG_NAMES[i], mistake: 'nt' });
    var ans = FIG_NAMES[ansIdx];
    return {
      kind: kind,
      question: isIn ? '정육면체의 전개도는 어느 것일까요?' : '정육면체의 전개도가 아닌 것은 어느 것일까요?',
      answerText: ans,
      wrongs: w,
      order: FIG_NAMES.slice(),
      show: { type: 'nets', figs: figs },
      fold: figs[ansIdx],
      explain: josa(ans, 'eul') + (isIn ? ' 접으면 여섯 면이 겹치지 않아요.' : ' 접으면 두 면이 겹쳐요.')
    };
  }

  function boxNet(a, b, c, i, j, lay) {
    var ws = [a, b, a, b], xs = [0, a, a + b, 2 * a + b];
    var uh = i % 2 === 0 ? b : a, dh = j % 2 === 0 ? b : a;
    var rects = [
      { id: 'w0', x: xs[0], y: uh, w: ws[0], h: c },
      { id: 'w1', x: xs[1], y: uh, w: ws[1], h: c },
      { id: 'w2', x: xs[2], y: uh, w: ws[2], h: c },
      { id: 'w3', x: xs[3], y: uh, w: ws[3], h: c },
      { id: 'up', x: xs[i], y: 0, w: ws[i], h: uh },
      { id: 'down', x: xs[j], y: uh + c, w: ws[j], h: dh }
    ];
    if (lay) {
      rects = rects.map(function (r) { return { id: r.id, x: r.y, y: r.x, w: r.h, h: r.w }; });
    }
    return { rects: rects, i: i, j: j, lay: !!lay };
  }
  function pairKey(p, q) { return p < q ? p + '|' + q : q + '|' + p; }
  function edgeAt(r, side) {
    var x1 = r.x, y1 = r.y, x2 = r.x + r.w, y2 = r.y + r.h, a, b;
    if (side === 'top') { a = x1 + ',' + y1; b = x2 + ',' + y1; }
    else if (side === 'bottom') { a = x1 + ',' + y2; b = x2 + ',' + y2; }
    else if (side === 'left') { a = x1 + ',' + y1; b = x1 + ',' + y2; }
    else { a = x2 + ',' + y1; b = x2 + ',' + y2; }
    return pairKey(a, b);
  }
  function boxEdges(net) {
    var rects = net.rects, i = net.i, j = net.j, lay = net.lay;
    var swap = { top: 'left', left: 'top', bottom: 'right', right: 'bottom' };
    var out = [], k;
    function push(idx, baseSide, p, q) {
      var side = lay ? swap[baseSide] : baseSide, r = rects[idx];
      var len = (side === 'top' || side === 'bottom') ? r.w : r.h;
      out.push({ rect: idx, side: side, len: len, key: pairKey(p, q), at: edgeAt(r, side) });
    }
    for (k = 0; k < 4; k++) {
      var n = (k + 1) % 4;
      push(k, 'top', 'P' + k + 'T', 'P' + n + 'T');
      push(k, 'right', 'P' + n + 'T', 'P' + n + 'B');
      push(k, 'bottom', 'P' + k + 'B', 'P' + n + 'B');
      push(k, 'left', 'P' + k + 'T', 'P' + k + 'B');
    }
    var u0 = 'P' + i + 'T', u1 = 'P' + ((i + 1) % 4) + 'T', um = 'P' + ((i + 3) % 4) + 'T', u2 = 'P' + ((i + 2) % 4) + 'T';
    push(4, 'top', um, u2); push(4, 'right', u1, u2); push(4, 'bottom', u0, u1); push(4, 'left', um, u0);
    var d0 = 'P' + j + 'B', d1 = 'P' + ((j + 1) % 4) + 'B', dm = 'P' + ((j + 3) % 4) + 'B', d2 = 'P' + ((j + 2) % 4) + 'B';
    push(5, 'top', d0, d1); push(5, 'right', d1, d2); push(5, 'bottom', dm, d2); push(5, 'left', d0, dm);
    return out;
  }

  function makeNbOpp(rng) {
    var same = ri(0, 1, rng) === 1, a, b, c, d;
    // 3보다 작으면 폰에서 누를 자리가 좁다
    d = S.shuffle([3, 4, 5], rng);
    a = d[0]; b = same ? a : d[1]; c = d[2];
    var net = boxNet(a, b, c, ri(0, 3, rng), ri(0, 3, rng), ri(0, 1, rng) === 1);
    var col = same ? ri(0, 3, rng) : ri(0, 5, rng);
    return {
      kind: 'nb-opp',
      question: '색칠한 면과 마주 보는 면을 찾아 눌러요.',
      answerText: String(OPP_BOX[col]),
      wrongs: [],
      show: { type: 'box', rects: net.rects, color: col, tap: 'rect' },
      explain: '두 면은 접으면 서로 평행하게 마주 봐요. 모양과 크기도 같아요.'
    };
  }
  function pickDims(rng) {
    var t, a, b, c, s;
    for (t = 0; t < MAX_TRY; t++) {
      a = ri(2, 6, rng); b = ri(2, 6, rng); c = ri(2, 6, rng);
      if (a === b || b === c || a === c) continue;
      s = [a, b, c].sort(function (x, y) { return x - y; });
      if (s[2] <= s[0] * 2.5) return { dims: S.shuffle(s, rng), sorted: s };
    }
    return { dims: [3, 4, 5], sorted: [3, 4, 5] };
  }
  function meetPairs(edges) {
    var map = {}, pairs = [], i, e;
    for (i = 0; i < edges.length; i++) {
      e = edges[i];
      if (!map[e.key]) map[e.key] = [e];
      else map[e.key].push(e);
    }
    for (i in map) {
      if (map[i].length === 2 && map[i][0].at !== map[i][1].at) pairs.push(map[i]);
    }
    return pairs;
  }
  // 그림은 2~6칸으로 그리고, 적는 길이는 1~3배로 늘려 수를 바꾼다
  function makeNbLen(rng) {
    var k = ri(1, 3, rng);
    function cm(n) { return n * k + ' cm'; }
    var rank = ri(0, 2, rng), t, pd, d, net, edges, hits, targetLen;
    for (t = 0; t < MAX_TRY; t++) {
      pd = pickDims(rng); d = pd.dims; targetLen = pd.sorted[rank];
      net = boxNet(d[0], d[1], d[2], ri(0, 3, rng), ri(0, 3, rng), ri(0, 1, rng) === 1);
      edges = boxEdges(net);
      hits = meetPairs(edges).filter(function (pr) { return pr[0].len === targetLen; });
      if (hits.length > 0) break;
    }
    var pair = hits[ri(0, hits.length - 1, rng)];
    var flip = ri(0, 1, rng), ask = pair[flip], given = pair[1 - flip];
    var used = {}, rCnt = {}, sizes = [];
    used[ask.rect + ':' + ask.side] = true;
    used[given.rect + ':' + given.side] = true;
    rCnt[ask.rect] = 1; rCnt[given.rect] = (rCnt[given.rect] || 0) + 1;
    sizes.push({ rect: given.rect, side: given.side, text: cm(targetLen) });
    var others = pd.sorted.filter(function (v) { return v !== targetLen; });
    others.forEach(function (L) {
      var cand = edges.filter(function (e) { return e.len === L && !used[e.rect + ':' + e.side]; });
      var pref = cand.filter(function (e) { return !rCnt[e.rect]; }); // 한 면에 글자가 몰리지 않게
      var pickList = pref.length > 0 ? pref : cand;
      var chosen = pickList[ri(0, pickList.length - 1, rng)];
      used[chosen.rect + ':' + chosen.side] = true;
      rCnt[chosen.rect] = (rCnt[chosen.rect] || 0) + 1;
      sizes.push({ rect: chosen.rect, side: chosen.side, text: cm(L) });
    });
    var askObj = { rect: ask.rect, side: ask.side };
    var show = { type: 'box', rects: net.rects, sizes: sizes, ask: askObj };
    var pic = { type: 'box', rects: net.rects, sizes: sizes, ask: askObj, meet: [askObj, { rect: given.rect, side: given.side }] };
    return {
      kind: 'nb-len',
      question: '?는 몇 cm일까요?',
      answerText: cm(targetLen),
      wrongs: others.map(function (v) { return { token: cm(v), mistake: 'len' }; }),
      show: show,
      pic: pic,
      explain: '접으면 ?가 ' + cm(targetLen) + '인 변과 맞닿아요. 그래서 ' + cm(targetLen) + '예요.'
    };
  }

  function isLineOpp(cells, u, v) {
    var m = hasMap(cells), a = cells[u], b = cells[v];
    if (a[0] === b[0] && Math.abs(a[1] - b[1]) === 2) return !!m[a[0] + ',' + ((a[1] + b[1]) / 2)];
    if (a[1] === b[1] && Math.abs(a[0] - b[0]) === 2) return !!m[((a[0] + b[0]) / 2) + ',' + a[1]];
    return false;
  }
  function makeDcOpp(kind, rng) {
    var wantLine = kind === 'dc-line', t, cells, opp, c, hit = [], i;
    for (t = 0; t < MAX_TRY; t++) {
      cells = pickGood(rng); opp = G.oppositeCells(cells); hit = [];
      for (i = 0; i < 6; i++) if (isLineOpp(cells, i, opp[i]) === wantLine) hit.push(i);
      if (hit.length > 0) { c = hit[ri(0, hit.length - 1, rng)]; break; }
    }
    if (hit.length === 0) { c = ri(0, 5, rng); }
    return {
      kind: kind,
      question: '색칠한 면과 마주 보는 면을 찾아 눌러요.',
      answerText: String(opp[c]),
      wrongs: [],
      show: { type: 'net', cells: cells, color: c, tap: 'cell' },
      pic: { type: 'fold', cells: cells, color: c },
      explain: wantLine ? '한 줄에서 한 칸 건너 있는 면은 서로 마주 봐요.' : '접으면 두 면이 서로 닿지 않고 마주 봐요.'
    };
  }
  function makeDcFill(rng) {
    var cells = pickGood(rng), opp = G.oppositeCells(cells);
    var pairs = [], seen = {}, vals = S.shuffle([[1, 6], [2, 5], [3, 4]], rng), i;
    for (i = 0; i < 6; i++) {
      if (seen[i]) continue;
      seen[i] = true; seen[opp[i]] = true;
      pairs.push([i, opp[i]]);
    }
    var faceVal = {}, values = {}, empties = [];
    for (i = 0; i < 3; i++) {
      var fv = ri(0, 1, rng) ? [vals[i][1], vals[i][0]] : vals[i];
      var showIdx = ri(0, 1, rng);
      faceVal[pairs[i][0]] = fv[0]; faceVal[pairs[i][1]] = fv[1];
      values[pairs[i][showIdx]] = fv[showIdx];
      empties.push(pairs[i][1 - showIdx]);
    }
    var ask = empties[ri(0, 2, rng)], ans = faceVal[ask], oppV = faceVal[opp[ask]];
    var w = empties.filter(function (e) { return e !== ask; }).map(function (e) {
      return { token: String(faceVal[e]), mistake: 'fill' };
    });
    return {
      kind: 'dc-fill',
      question: '주사위 전개도예요. ?에 들어갈 눈의 수는 몇일까요?',
      answerText: String(ans),
      wrongs: w,
      show: { type: 'dice', cells: cells, values: values, ask: ask },
      pic: { type: 'fold', cells: cells, values: values, ask: ask },
      explain: '?와 마주 보는 면의 눈이 ' + josa(String(oppV), 'ieyo') + '. 7 − ' + oppV + ' = ' + josa(String(ans), 'ieyo') + '.'
    };
  }

  function dist2(a, b) { var dx = a[0] - b[0], dy = a[1] - b[1]; return dx * dx + dy * dy; }
  function netVerts(cells) {
    var seen = {}, out = [], i, x, y, d = [[0, 0], [1, 0], [0, 1], [1, 1]], j, k;
    for (i = 0; i < cells.length; i++) {
      x = cells[i][0]; y = cells[i][1];
      for (j = 0; j < 4; j++) {
        k = (x + d[j][0]) + ',' + (y + d[j][1]);
        if (!seen[k]) { seen[k] = true; out.push([x + d[j][0], y + d[j][1]]); }
      }
    }
    return out;
  }
  function makeDcMeet(rng) {
    var rank = ri(0, 2, rng), t, cells, verts, vs, i, p0, meets, mMap, ansPt, dAns, closer, farther, w1, w2;
    for (t = 0; t < MAX_TRY; t++) {
      cells = pickGood(rng); verts = netVerts(cells); vs = S.shuffle(verts, rng);
      for (i = 0; i < vs.length; i++) {
        p0 = vs[i]; meets = G.meetingPoints(cells, p0);
        if (!meets || meets.length === 0) continue;
        mMap = {}; mMap[p0[0] + ',' + p0[1]] = true;
        meets.forEach(function (mp) { mMap[mp[0] + ',' + mp[1]] = true; });
        ansPt = meets[ri(0, meets.length - 1, rng)]; dAns = dist2(p0, ansPt);
        closer = []; farther = [];
        verts.forEach(function (v) {
          if (mMap[v[0] + ',' + v[1]]) return; // 만나는 다른 점도 오답에서 뺀다
          var dv = dist2(p0, v);
          if (dv < dAns) closer.push(v);
          else if (dv > dAns) farther.push(v);
        });
        if (rank === 0 && farther.length >= 2) {
          farther = S.shuffle(farther, rng); w1 = farther[0]; w2 = farther[1]; break;
        }
        if (rank === 1 && closer.length >= 1 && farther.length >= 1) {
          w1 = closer[ri(0, closer.length - 1, rng)]; w2 = farther[ri(0, farther.length - 1, rng)]; break;
        }
        if (rank === 2 && closer.length >= 2) {
          closer = S.shuffle(closer, rng); w1 = closer[0]; w2 = closer[1]; break;
        }
      }
      if (w1) break;
    }
    var picks = S.shuffle([{ pt: ansPt, ok: true }, { pt: w1, ok: false }, { pt: w2, ok: false }], rng);
    var points = [[p0[0], p0[1], 'ㄱ']], ansName = '', w = [];
    for (i = 0; i < 3; i++) {
      points.push([picks[i].pt[0], picks[i].pt[1], PT_NAMES[i]]);
      if (picks[i].ok) ansName = '점 ' + PT_NAMES[i];
      else w.push({ token: '점 ' + PT_NAMES[i], mistake: 'meet' });
    }
    return {
      kind: 'dc-meet',
      question: '접으면 점 ㄱ과 만나는 점은 어느 것일까요?',
      answerText: ansName,
      wrongs: w,
      order: ['점 ㄴ', '점 ㄷ', '점 ㄹ'],
      show: { type: 'points', cells: cells, points: points },
      pic: { type: 'fold', cells: cells },
      explain: '접으면 점 ㄱ과 ' + josa(ansName, 'i') + ' 같은 꼭짓점에 모여요.'
    };
  }

  function makeProblem(kind, rng) {
    if (kind === 'nt-yes' || kind === 'nt-no') return makeNtYesNo(kind, rng);
    if (kind === 'nt-in' || kind === 'nt-out') return makeNtInOut(kind, rng);
    if (kind === 'nb-opp') return makeNbOpp(rng);
    if (kind === 'nb-len') return makeNbLen(rng);
    if (kind === 'dc-line' || kind === 'dc-turn') return makeDcOpp(kind, rng);
    if (kind === 'dc-fill') return makeDcFill(rng);
    if (kind === 'dc-meet') return makeDcMeet(rng);
    return null;
  }
  function makeRound(stage, rng) {
    if (stage === 5) {
      return [
        makeProblem(ri(0, 1, rng) === 0 ? 'nt-yes' : 'nt-no', rng),
        makeProblem(ri(0, 1, rng) === 0 ? 'nt-in' : 'nt-out', rng),
        makeProblem('nb-opp', rng),
        makeProblem('nb-len', rng)
      ];
    }
    if (stage === 6) {
      return [
        makeProblem(ri(1, 10, rng) <= 3 ? 'dc-line' : 'dc-turn', rng),
        makeProblem('dc-fill', rng),
        makeProblem('dc-meet', rng)
      ];
    }
    return [];
  }
  function makeAgain(p, rng) {
    if (!p || (p.kind !== 'nt-yes' && p.kind !== 'nt-no')) return null;
    var other = p.kind === 'nt-yes' ? 'nt-no' : 'nt-yes';
    var nextKind = ri(1, 3, rng) <= 2 ? p.kind : other;
    var oldKey = cellKey(p.show.cells), t, q;
    for (t = 0; t < MAX_TRY; t++) {
      q = makeProblem(nextKind, rng);
      if (cellKey(q.show.cells) !== oldKey) return q;
    }
    return q;
  }

  global.CuboidNets = {
    KINDS: KINDS,
    HINTS: HINTS,
    BAD_NETS: BAD_NETS,
    turn: turn,
    boxNet: boxNet,
    boxEdges: boxEdges,
    makeProblem: makeProblem,
    makeRound: makeRound,
    makeAgain: makeAgain
  };
})(typeof window !== 'undefined' ? window : globalThis);
