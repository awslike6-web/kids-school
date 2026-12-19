// 5-2 수학 3단원 합동과 대칭: 1·2·3·5관 연습 문제와 여섯 관의 입구 (SymPractice, 화면 코드 없음 · 시험 대상)
// 4·6관 문제는 SymPoints(congruence_symmetry-points.js, 먼저 실음). 명세 docs/math_5-2_move_spec.md §13
(function (global) {
  'use strict';

  var E = global.MathExplorer;
  var S = global.MathSlots;
  var G = global.CongruenceGeo;
  var H = global.SymShapes;
  var N = global.SymPoints;
  var ri = H.ri;
  var pick = H.pick;

  var TRIO = ['가', '나', '다'];
  var MARKS = ['①', '②', '③', '④'];
  var SAY = ['맞아요', '아니에요'];
  var YES = ['네, 점대칭도형이에요', '아니에요'];
  var SLIP = 'count-slip';

  function half(rng) { return ri(0, 1, rng) === 0; }
  function others(answer) { return TRIO.filter(function (t) { return t !== answer; }).map(function (t) { return { token: t, mistake: 'pick' }; }); }
  function copy(o) { return JSON.parse(JSON.stringify(o)); }

  // 가 · 나 · 다 문제: right가 놓일 자리를 고르고 나머지를 채운다
  function trio(kind, question, right, wrongs, why, rng, more) {
    var at = ri(0, 2, rng);
    var figs = H.shuffle(wrongs, rng);
    figs.splice(at, 0, right);
    var show = { type: 'trio', figs: figs };
    Object.keys(more || {}).forEach(function (k) { show[k] = more[k]; });
    return { kind: kind, question: question, answerText: TRIO[at], wrongs: others(TRIO[at]), order: TRIO.slice(), explain: why(TRIO[at]), show: show };
  }

  // 자연수가 아니거나 정답과 같은 값은 버리고, 정답 자리를 고르게 정해 둘을 고른다
  function wrongsOf(answer, list, unit, rng) {
    var seen = {};
    seen[answer] = true;
    var cands = list.filter(function (c) {
      if (c.x < (c.zero ? 0 : 1) || c.x % 1 !== 0 || seen[c.x] || (unit === '°' && c.x >= 180)) return false;
      seen[c.x] = true;
      return true;
    });
    var got = S.bySlot([S.pairs(cands, 2), S.pairs(cands, 1), S.pairs(cands, 0)], S.rankBy(function (c) { return c.x < answer; }), rng);
    return got.pair.map(function (c) { return { token: c.x + unit, mistake: c.mistake }; });
  }

  // ───────── 1관 합동 ─────────

  function cross(a, b, c) { return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]); }
  function simple(pts) { // 떨어진 두 변이 서로 만나지 않는다
    var n = pts.length;
    for (var i = 0; i < n; i += 1) {
      for (var j = i + 2; j < n; j += 1) {
        if (i === 0 && j === n - 1) continue;
        var a = pts[i];
        var b = pts[i + 1];
        var c = pts[j];
        var d = pts[(j + 1) % n];
        if (cross(a, b, c) * cross(a, b, d) <= 0 && cross(c, d, a) * cross(c, d, b) <= 0) return false;
      }
    }
    return true;
  }
  function spanOf(pts, k) {
    var v = pts.map(function (p) { return p[k]; });
    return Math.max.apply(null, v) - Math.min.apply(null, v);
  }
  function placed(pts) { // 6칸 판 가운데쯤에 놓는다 (모눈에 맞게)
    var dx = Math.floor((6 - spanOf(pts, 0)) / 2);
    var dy = Math.floor((6 - spanOf(pts, 1)) / 2);
    return G.normalize(pts).map(function (q) { return [q[0] + dx, q[1] + dy]; });
  }
  function moved(pts, rng) { // 돌리기만 하거나(반) 뒤집기까지(반). 처음과 똑같이 놓이지는 않는다
    return half(rng) ? G.transform(pts, ri(1, 3, rng), false) : G.transform(pts, ri(0, 3, rng), true);
  }
  function stretch(pts, rng) { // 한쪽으로 한 칸 늘임
    var k = ri(0, 1, rng);
    var max = Math.max.apply(null, pts.map(function (p) { return p[k]; }));
    return pts.map(function (p) { var q = p.slice(); if (q[k] === max) q[k] += 1; return q; });
  }
  function bump(pts, rng) { // 꼭짓점 하나를 한 칸 옮김
    for (var t = 0; t < 200; t += 1) {
      var i = ri(0, pts.length - 1, rng);
      var k = ri(0, 1, rng);
      var q = copy(pts);
      q[i][k] += half(rng) ? 1 : -1;
      if (simple(q) && H.clean(q) && !G.isCongruent(pts, q)) return q;
    }
    return stretch(pts, rng);
  }
  function unlike(base, way, rng) {
    if (way === 'size') return base.pts.map(function (p) { return [p[0] * 1.5, p[1] * 1.5]; });
    return way === 'bump' ? bump(base.pts, rng) : stretch(base.pts, rng);
  }
  function mkCongruent(kind, rng) {
    var base = pick(H.BASES, rng);
    var ways = H.shuffle(base.even ? ['size', 'bump', 'stretch'] : ['bump', 'stretch'], rng);
    var more = { base: { pts: placed(base.pts) }, grid: 6 };
    function fig(pts) { return { pts: placed(moved(pts, rng)) }; }
    if (kind === 'cg-pick') {
      return trio(kind, '기준 도형과 합동인 것은 어느 것일까요?', fig(base.pts), [fig(unlike(base, ways[0], rng)), fig(unlike(base, ways[1], rng))],
        function (a) { return E.josa(a, 'eul') + ' 돌리거나 뒤집으면 기준 도형과 완전히 겹쳐요.'; }, rng, more);
    }
    var a = moved(base.pts, rng);
    var b = moved(base.pts, rng);
    for (var t = 0; t < 40 && G.samePointSet(a, b); t += 1) b = moved(base.pts, rng);
    var why = { size: '모양은 같지만 크기가 달라요', bump: '꼭짓점 하나의 자리가 달라요', stretch: '한쪽으로 한 칸 더 길어요' }[ways[0]];
    return trio(kind, '기준 도형과 합동이 아닌 것은 어느 것일까요?', fig(unlike(base, ways[0], rng)), [{ pts: placed(a) }, { pts: placed(b) }],
      function (x) { return E.josa(x, 'eun') + ' ' + why + '. 그래서 겹치지 않아요.'; }, rng, more);
  }
  function mkCut(kind, rng) {
    function fig(c) { // 자르는 점도 함께 돌린다
      var put = placed(G.transform(c.pts.concat(c.cut), ri(0, 3, rng), half(rng)));
      return { pts: put.slice(0, -2), cut: put.slice(-2) };
    }
    var good = H.CUTS.filter(function (c) { return c.good; });
    var bad = H.shuffle(H.CUTS.filter(function (c) { return !c.good; }), rng);
    return trio(kind, '점선을 따라 잘랐을 때 합동인 두 도형이 되는 것은 어느 것일까요?', fig(pick(good, rng)), [fig(bad[0]), fig(bad[1])],
      function (a) { return E.josa(a, 'eul') + ' 자른 한쪽을 돌리거나 뒤집으면 다른 쪽과 완전히 겹쳐요.'; }, rng, { grid: 6 });
  }
  function mkSay(kind, rng) {
    var yes = kind === 'cg-yes';
    var s = pick(yes ? H.SAY_YES : H.SAY_NO, rng);
    return { kind: kind, question: '「' + s[0] + '」 맞는 말일까요?', answerText: SAY[yes ? 0 : 1], wrongs: [{ token: SAY[yes ? 1 : 0], mistake: 'say' }], order: SAY.slice(), explain: s[1] };
  }

  // ───────── 2관 대응 ─────────

  // 짝이 하나로 정해지는 도형. 뾰족하거나 거의 이등변인 것은 버린다
  function oddPoly(n, rng) {
    function at(x0, x1, y0, y1) { return [ri(x0, x1, rng), ri(y0, y1, rng)]; }
    for (var t = 0; t < 2000; t += 1) {
      var p = n === 3 ? [at(0, 6, 0, 6), at(0, 6, 0, 6), at(0, 6, 0, 6)] : [at(0, 2, 0, 2), at(4, 6, 0, 2), at(4, 6, 4, 6), at(0, 2, 4, 6)];
      if (H.clean(p) && anglesOf(p).every(function (a) { return a < 160; }) && H.apart(p) >= 0.18) return p;
    }
    return n === 3 ? [[0, 0], [5, 0], [0, 3]] : [[0, 0], [3, 0], [5, 4], [0, 4]];
  }
  function anglesOf(pts) { return pts.map(function (p, i) { return G.angleAt(pts, i); }); }
  // 두 각(도)으로 만든 삼각형
  function angleTriangle(a, b) {
    var r = Math.PI / 180;
    var side = 5 * Math.sin(b * r) / Math.sin((180 - a - b) * r);
    return [[0, 0], [5, 0], [side * Math.cos(a * r), side * Math.sin(a * r)]];
  }
  // 왼쪽 도형을 돌리고 뒤집어 오른쪽에 놓는다. 기호가 시작하는 점과 도는 쪽도 바꾼다. map[왼쪽 점] = 오른쪽 점
  function twin(pts, rng) {
    var n = pts.length;
    var deg = 30 * ri(1, 11, rng);
    var mirror = half(rng);
    var start = ri(0, n - 1, rng);
    var dir = half(rng) ? 1 : -1;
    var map = [];
    var out = [];
    for (var i = 0; i < n; i += 1) {
      var from = (((start + dir * i) % n) + n) % n;
      map[from] = i;
      out.push(H.turn(mirror ? [-pts[from][0], pts[from][1]] : pts[from], deg));
    }
    return { a: { pts: pts, labels: H.labels(n) }, b: { pts: out, labels: H.labels(n, n) }, map: map, n: n, deg: deg, mirror: mirror };
  }
  // 왼쪽 변 i의 짝: 오른쪽 변 번호와, 대응하는 차례로 읽은 이름
  function mateSide(t, i) {
    var u = t.map[i];
    var v = t.map[(i + 1) % t.n];
    return { idx: (u + 1) % t.n === v ? u : v, name: '변 ' + t.b.labels[u] + t.b.labels[v] };
  }
  function mateAngle(t, i) {
    return '각 ' + [i - 1 + t.n, i, i + 1].map(function (k) { return t.b.labels[t.map[k % t.n]]; }).join('');
  }
  function twoShow(t, tap) {
    var show = { type: 'two', a: copy(t.a), b: copy(t.b), map: t.map.slice(), tap: tap || '' };
    if (tap) show.a.ask = false; // 누르기 문제는 왼쪽에 물음표 없이 표시만
    return show;
  }
  function colored(show, t) { // 도움 그림: 대응변끼리 같은 색
    var pic = copy(show);
    pic.sidePairs = t.a.pts.map(function (p, i) { return [i, mateSide(t, i).idx]; });
    return pic;
  }

  function mkTap(kind, rng) {
    var t = twin(oddPoly(half(rng) ? 3 : 4, rng), rng);
    var i = ri(0, t.n - 1, rng);
    var show = twoShow(t, kind === 'co-edge' ? 'edge' : 'pt');
    var from;
    var to;
    if (kind === 'co-edge') {
      show.a.askSide = i;
      from = H.sideName(t.a.labels, i);
      to = mateSide(t, i);
      return { kind: kind, question: from + '의 대응변을 오른쪽 도형에서 눌러 보세요', answerText: H.sideName(t.b.labels, to.idx), wrongs: [],
        explain: '포개면 ' + from + '은 ' + to.name + '과 겹쳐요.', show: show };
    }
    var ang = kind === 'co-ang';
    show.a[ang ? 'askAngle' : 'askPt'] = i;
    from = ang ? H.angleName(t.a.labels, i) : '점 ' + t.a.labels[i];
    to = '점 ' + t.b.labels[t.map[i]];
    return { kind: kind, question: ang ? from + '의 대응각은 어디일까요? 오른쪽 도형의 꼭짓점을 눌러 보세요' : from + '의 대응점을 오른쪽 도형에서 눌러 보세요',
      answerText: to, wrongs: [], explain: '포개면 ' + from + '은 ' + (ang ? mateAngle(t, i) : to) + '과 겹쳐요.', show: show };
  }

  // 그림 길이를 늘려 반올림한 값
  function lengthsOf(pts, rng) {
    var k = pick([1, 1.5, 2], rng);
    return H.sides(pts).map(function (d) { return Math.round(d * k); });
  }
  function spread(list, gap) { // 서로 gap 이상 다르다
    var s = list.slice().sort(function (a, b) { return a - b; });
    return s.every(function (v, i) { return i === 0 || v - s[i - 1] >= gap; });
  }
  function sumOf(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
  function lengthsOk(v) { return Math.min.apply(null, v) >= 2 && sumOf(v) > 2 * Math.max.apply(null, v); } // 이어서 닫히는 길이
  function indexes(n) { var out = []; for (var i = 0; i < n; i += 1) out.push(i); return out; }
  function notes(at, vals, unit) { var o = {}; at.forEach(function (i) { o[i] = vals[i] + unit; }); return o; }

  function mkValue(kind, rng) { // co-len · co-deg: 왼쪽에 적힌 셋에서 대응하는 값 찾기
    var deg = kind === 'co-deg';
    var unit = deg ? '°' : ' cm';
    var pts;
    var all;
    var at;
    var t;
    do {
      pts = oddPoly(half(rng) ? 3 : 4, rng);
      t = twin(pts, rng);
      all = deg ? anglesOf(pts).map(Math.round) : lengthsOf(pts, rng);
      if (deg && pts.length === 3) all[2] = 180 - all[0] - all[1];
      at = H.shuffle(indexes(pts.length), rng).slice(0, 3);
    } while (!spread(at.map(function (i) { return all[i]; }), deg ? 8 : 2) || (deg ? !H.anglesFit(pts, at, 104, 148, t.b.pts) : !lengthsOk(all)));
    at.sort(function (a, b) { return all[a] - all[b]; });
    var ask = at[ri(0, 2, rng)];
    var show = twoShow(t);
    var mate = mateSide(t, ask);
    var name = deg ? mateAngle(t, ask) : mate.name;
    show.a[deg ? 'angles' : 'sides'] = notes(at, all, unit);
    if (deg) show.b.askAngle = t.map[ask];
    else show.b.askSide = mate.idx;
    return {
      kind: kind, question: name + (deg ? '은 몇 도일까요?' : '은 몇 cm일까요?'), answerText: all[ask] + unit,
      wrongs: at.filter(function (i) { return i !== ask; }).map(function (i) { return { token: all[i] + unit, mistake: 'other' }; }),
      explain: name + '의 ' + (deg ? '대응각은 ' + H.angleName(t.a.labels, ask) + '이에요. 크기가' : '대응변은 ' + H.sideName(t.a.labels, ask) + '이에요. 길이가') + ' 같으니까 ' + all[ask] + unit + '예요.',
      show: show, pic: colored(show, t)
    };
  }

  function mkSum(kind, rng) {
    var order = H.shuffle([0, 1, 2], rng);
    var left = order[0];
    var right = order[1];
    var direct = ri(1, 10, rng) <= 3; // 열에 셋은 왼쪽에 적힌 각의 대응각을 묻는다 (계산할 것이 없다)
    var ask = direct ? left : order[2];
    var v;
    var pts;
    var t;
    do { // 글자가 겹치지 않게 놓일 때까지 도형부터 다시 뽑는다
      v = [ri(30, 100, rng), ri(30, 100, rng)];
      v.push(180 - v[0] - v[1]);
      pts = v[2] < 30 || v[2] > 100 ? null : angleTriangle(v[0], v[1]);
      t = pts && twin(pts, rng);
    } while (!pts || !spread(v, 8) || v.indexOf(90) >= 0 || H.apart(pts) < 0.18 || !H.anglesFit(t.b.pts, [t.map[right], t.map[ask]], 104, 148, pts));
    var show = twoShow(t);
    show.a.angles = notes([left], v, '°');
    show.b.angles = {};
    show.b.angles[t.map[right]] = v[right] + '°';
    show.b.askAngle = t.map[ask];
    var name = mateAngle(t, ask);
    var list = [{ x: v[right], mistake: 'other' }, { x: direct ? v[order[2]] : v[left], mistake: 'other' }, { x: v[left] + v[right], mistake: 'sum' }, { x: 180 - v[left], mistake: 'one' }];
    if (!direct) list.push({ x: 180 - v[right], mistake: 'one' });
    list = list.concat([{ x: v[ask] + 10, mistake: SLIP }, { x: v[ask] - 10, mistake: SLIP }]);
    return {
      kind: kind, question: name + '은 몇 도일까요?', answerText: v[ask] + '°', wrongs: wrongsOf(v[ask], list, '°', rng),
      explain: direct ? name + '의 대응각은 ' + H.angleName(t.a.labels, ask) + '이에요. 크기가 같으니까 ' + v[ask] + '°예요.'
        : '대응각을 옮겨 적으면 한 삼각형의 두 각이 ' + v[left] + '°와 ' + v[right] + '°예요. 180° - ' + v[left] + '° - ' + v[right] + '° = ' + v[ask] + '°예요.',
      show: show, pic: colored(show, t)
    };
  }

  function mkPeri(kind, rng) {
    var n = half(rng) ? 3 : 4;
    var pts;
    var v;
    do {
      pts = oddPoly(n, rng);
      v = lengthsOf(pts, rng);
    } while (!spread(v, n === 3 ? 2 : 1) || !lengthsOk(v));
    var t = twin(pts, rng);
    var order = H.shuffle(indexes(n), rng);
    var both = order[0]; // 두 도형에 모두 적는 변
    var last = order[n - 1]; // 오른쪽에만 적는 변
    var show = twoShow(t);
    show.a.sides = notes(order.slice(0, n - 1), v, ' cm');
    show.b.sides = {};
    [both, last].forEach(function (i) { show.b.sides[mateSide(t, i).idx] = v[i] + ' cm'; });
    var ans = sumOf(v);
    var list = [{ x: ans + v[both], mistake: 'all' }, { x: ans + v[order[1]], mistake: 'again' }, { x: ans - v[both], mistake: 'miss' }, { x: ans - v[last], mistake: 'miss' }, { x: ans - v[order[1]], mistake: 'miss' }]
      .concat([-2, -1, 1, 2].map(function (d) { return { x: ans + d, mistake: SLIP }; }));
    return {
      kind: kind, question: '오른쪽 도형의 둘레는 몇 cm일까요?', answerText: ans + ' cm', wrongs: wrongsOf(ans, list, ' cm', rng),
      explain: v[both] + ' cm인 변은 서로 대응변이라 한 번만 더해요. ' + v.join(' + ') + ' = ' + ans + ', ' + ans + ' cm예요.',
      show: show, pic: colored(show, t)
    };
  }

  // ───────── 3·5관 대칭 살피기 ─────────

  function draw(name, rng) { var fig = H.figure(name, rng); return fig.pts ? H.quarter(fig, ri(0, 3, rng)) : fig; }
  function choose(names, n, rng) { // 같은 모양(ㅌ과 E)이 함께 나오지 않게
    var out = [];
    H.shuffle(names, rng).forEach(function (x) {
      if (out.length < n && !(x === 'E' && out.indexOf('ㅌ') >= 0) && !(x === 'ㅌ' && out.indexOf('E') >= 0)) out.push(x);
    });
    return out;
  }
  function foldWay(fig) {
    var deg = H.axesOf(fig);
    if (deg.indexOf(90) >= 0) return '세로로 접으면';
    return deg.indexOf(0) >= 0 ? '가로로 접으면' : '비스듬히 접으면';
  }
  // 종류마다: 물음, 답이 될 그림, 나머지 둘, 풀이
  function trioOf(kind, rng) {
    var g = H.GROUPS;
    var sure = ri(1, 10, rng) <= 7;
    var coin = half(rng);
    switch (kind) {
      case 'lx-pick': return [pick(coin ? g.line : g.both, rng), choose(half(rng) ? g.point : g.point.concat(g.none), 2, rng)];
      case 'lx-not': return [pick(sure ? ['평행사변형', '평행사변형', 'S', 'N', 'Z', '번개', '바람개비'] : g.none, rng), choose(g.line.concat(g.both), 2, rng)];
      case 'pt-pick': return [pick(coin ? g.point : g.both, rng), choose(g.line, half(rng) ? 2 : 1, rng).concat(pick(g.none, rng)).slice(0, 2)];
      case 'pt-not': return [pick(sure ? g.line : g.none, rng), choose(g.point.concat(g.both), 2, rng)];
      case 'pt-both': return [pick(g.both, rng), [pick(g.point, rng), pick(g.line, rng)]];
      default: return [pick(g.point, rng), [pick(g.both, rng), pick(g.line, rng)]];
    }
  }
  var ASK = {
    'lx-pick': '선대칭도형인 것은 어느 것일까요?',
    'lx-not': '선대칭도형이 아닌 것은 어느 것일까요?',
    'pt-pick': '점대칭도형인 것은 어느 것일까요?',
    'pt-not': '점대칭도형이 아닌 것은 어느 것일까요?',
    'pt-both': '선대칭도형이면서 점대칭도형인 것은 어느 것일까요?',
    'pt-only': '점대칭도형이지만 선대칭도형은 아닌 것은 어느 것일까요?'
  };
  function mkTrio(kind, rng) {
    var names = trioOf(kind, rng);
    var fig = draw(names[0], rng);
    var why = {
      'lx-pick': foldWay(fig) + ' 완전히 겹쳐요. 그래서 선대칭도형이에요.',
      'lx-not': '어느 선으로 접어도 완전히 겹치지 않아요.',
      'pt-pick': '180° 돌리면 처음과 완전히 겹쳐요. 그래서 점대칭도형이에요.',
      'pt-not': '180° 돌리면 처음과 어긋나요. 그래서 점대칭도형이 아니에요.',
      'pt-both': foldWay(fig) + ' 겹치고, 180° 돌려도 겹쳐요.',
      'pt-only': '180° 돌리면 겹치지만, 어느 선으로 접어도 겹치지 않아요.'
    }[kind];
    return trio(kind, ASK[kind], fig, names[1].map(function (x) { return draw(x, rng); }), function (a) { return E.josa(a, 'eun') + ' ' + why; }, rng);
  }

  var FOLDABLE = ['이등변삼각형', '화살표', '하트', '연모양', '사다리꼴', '직사각형', '마름모', '정삼각형', '정사각형', '정육각형'];
  function apartDeg(a, b) { var d = Math.abs(a - b) % 180; return Math.min(d, 180 - d); }
  function farApart(list, gap) {
    return list.every(function (a, i) { return list.every(function (b, j) { return i === j || H.dist(a, b) >= gap; }); });
  }
  function along(p, deg, r) { var t = deg * Math.PI / 180; return [p[0] + Math.cos(t) * r, p[1] + Math.sin(t) * r]; }
  function axisLines(fig, rng) { // 대칭축 하나와 아닌 선 셋. 번호는 선의 한쪽 끝(가운데에서 4칸)에 단다
    var c = H.middle(fig);
    var axes = H.axesOf(fig);
    var real = pick(axes, rng);
    var tilt = Math.round(Math.atan2(spanOf(fig.pts, 1), spanOf(fig.pts, 0)) * 180 / Math.PI);
    var lines = [0, 90, tilt, 180 - tilt].filter(function (d) { // 정말 대칭축인 선은 뺀다
      return axes.every(function (a) { return apartDeg(a, d) >= 12; });
    }).map(function (d) { return { p: c, deg: d }; });
    lines.push({ p: along(c, real + 90, 1), deg: real }, { p: along(c, real - 90, 1), deg: real }); // 한 칸 비껴간 선
    var list = H.shuffle(lines, rng).slice(0, 3).concat({ p: c, deg: real, good: true });
    list.forEach(function (l) { l.tag = along(l.p, l.deg, half(rng) ? 4 : -4); });
    return H.shuffle(list, rng);
  }
  function mkAxisTap(kind, rng) {
    var fig;
    var list;
    function inBoard(l) { return l.tag.every(function (x) { return Math.abs(x - 3) <= 4.3; }); } // 번호가 판 안에
    do {
      fig = draw(pick(FOLDABLE, rng), rng);
      list = axisLines(fig, rng);
    } while (list.length < 4 || !list.every(inBoard) || !farApart(list.map(function (l) { return l.tag; }), 1.35));
    var at = list.findIndex(function (l) { return l.good; });
    return {
      kind: kind, question: '대칭축은 어느 것일까요? 번호를 눌러 보세요', answerText: MARKS[at], wrongs: [],
      explain: MARKS[at] + '번 선을 따라 접으면 완전히 겹쳐요. 그래서 대칭축이에요.',
      show: { type: 'lines', fig: fig, lines: list.map(function (l) { return { p: l.p, deg: l.deg, tag: l.tag }; }), good: at }
    };
  }

  var COUNT_WHY = {
    평행사변형: '가로, 세로, 대각선 어느 쪽으로 접어도 겹치지 않아요. 그래서 0개예요.',
    이등변삼각형: '꼭대기와 밑변의 가운데를 지나는 선으로만 겹쳐요. 그래서 1개예요.',
    화살표: '화살표의 가운데를 길게 지나는 선으로만 겹쳐요. 그래서 1개예요.',
    하트: '하트의 가운데를 지나는 선으로만 겹쳐요. 그래서 1개예요.',
    직사각형: '마주 보는 변의 가운데로 접으면 겹치지만, 대각선으로 접으면 겹치지 않아요. 그래서 2개예요.',
    마름모: '두 대각선으로 접으면 겹쳐요. 그래서 2개예요.',
    정삼각형: '꼭짓점마다 마주 보는 변의 가운데로 접을 수 있어요. 그래서 3개예요.',
    정사각형: '대각선으로 2개, 마주 보는 변의 가운데로 2개예요. 그래서 모두 4개예요.',
    정오각형: '꼭짓점마다 마주 보는 변의 가운데로 접을 수 있어요. 그래서 5개예요.',
    정육각형: '마주 보는 꼭짓점끼리 3개, 마주 보는 변의 가운데끼리 3개예요. 그래서 모두 6개예요.'
  };
  function mkAxisCount(kind, rng) {
    var w = ri(1, 100, rng);
    var n = w <= 12 ? 0 : w <= 30 ? 1 : w <= 52 ? 2 : w <= 68 ? 3 : w <= 84 ? 4 : w <= 92 ? 5 : 6;
    var name = pick(H.COUNTS[n], rng);
    var fig = draw(name, rng);
    var list = [{ x: 1, mistake: 'updown' }, { x: 2, mistake: 'updown' }, { x: n === 1 && fig.pts.length > 3 ? 2 : fig.pts.length, mistake: 'corner' }, { x: n === 0 ? 2 : n * 2, mistake: 'diagonal' },
      { x: n - 2, mistake: SLIP, zero: true }, { x: n - 1, mistake: SLIP, zero: true }, { x: n + 1, mistake: SLIP }, { x: n + 2, mistake: SLIP }];
    return { kind: kind, question: '이 ' + name + '의 대칭축은 모두 몇 개일까요?', answerText: n + '개', wrongs: wrongsOf(n, list, '개', rng), explain: COUNT_WHY[name], show: { type: 'plain', fig: fig } };
  }

  function mkSpin(kind, rng) {
    var g = H.GROUPS;
    var yes = kind === 'pt-yes';
    var names = yes ? (half(rng) ? g.point : g.both) : (half(rng) ? ['정삼각형', '하트', '이등변삼각형', '정오각형', '화살표'] : g.none);
    var fig = draw(pick(names, rng), rng);
    return {
      kind: kind, question: '이 도형은 점대칭도형일까요?', answerText: YES[yes ? 0 : 1], wrongs: [{ token: YES[yes ? 1 : 0], mistake: 'spin' }], order: YES.slice(),
      explain: yes ? '180° 돌리면 처음과 완전히 겹쳐요. 그래서 점대칭도형이에요.'
        : (H.axesOf(fig).length ? '접으면 겹치지만, ' : '') + '180° 돌리면 처음과 어긋나요. 그래서 점대칭도형이 아니에요.',
      show: { type: 'plain', fig: fig, spin: true }
    };
  }

  function mkCenter(kind, rng) {
    var fig;
    var c;
    var list;
    do { // 중심 · 꼭짓점 · 변의 가운데 · 중심에서 비껴간 점
      fig = draw(pick(['평행사변형', '평행사변형', '번개', '직사각형', '마름모', '정육각형', 'N', 'S', 'Z'], rng), rng);
      c = H.middle(fig);
      var segs = H.shuffle(H.segsOf(fig), rng);
      var far = pick(segs, rng)[1];
      list = [c, segs[0][0], [(segs[1][0][0] + segs[1][1][0]) / 2, (segs[1][0][1] + segs[1][1][1]) / 2], [(c[0] + far[0]) / 2, (c[1] + far[1]) / 2]];
    } while (!farApart(list, 1.35));
    var dots = H.shuffle(list, rng);
    var at = dots.indexOf(c);
    return {
      kind: kind, question: '대칭의 중심은 어느 점일까요? 번호를 눌러 보세요', answerText: MARKS[at], wrongs: [],
      explain: MARKS[at] + '번 점을 중심으로 180° 돌리면 완전히 겹쳐요. 그래서 대칭의 중심이에요.',
      show: { type: 'dots', fig: fig, dots: dots, good: at }
    };
  }

  // ───────── 입구 ─────────

  var MAKERS = {
    'cg-pick': mkCongruent, 'cg-not': mkCongruent, 'cg-cut': mkCut, 'cg-yes': mkSay, 'cg-no': mkSay,
    'co-pt': mkTap, 'co-edge': mkTap, 'co-ang': mkTap, 'co-len': mkValue, 'co-deg': mkValue, 'co-sum': mkSum, 'co-peri': mkPeri,
    'lx-tap': mkAxisTap, 'lx-count': mkAxisCount, 'lx-pick': mkTrio, 'lx-not': mkTrio,
    'pt-yes': mkSpin, 'pt-no': mkSpin, 'pt-mid': mkCenter, 'pt-pick': mkTrio, 'pt-not': mkTrio, 'pt-both': mkTrio, 'pt-only': mkTrio
  };
  function kindsOf(head) { return Object.keys(MAKERS).filter(function (k) { return k.indexOf(head) === 0; }); }
  function makeProblem(kind, rng) { return MAKERS[kind] ? MAKERS[kind](kind, rng) : N.makeProblem(kind, rng); }

  function makeRound(num, rng) {
    var kinds;
    if (num === 4 || num === 6) kinds = N.roundKinds(num, rng);
    else if (num === 1) kinds = [ri(1, 10, rng) <= 6 ? 'cg-pick' : 'cg-not', 'cg-cut', half(rng) ? 'cg-yes' : 'cg-no'];
    else if (num === 2) kinds = H.shuffle(['co-pt', 'co-edge', 'co-ang'], rng).slice(0, 2).concat(half(rng) ? 'co-len' : 'co-deg', half(rng) ? 'co-sum' : 'co-peri');
    else if (num === 3) kinds = ['lx-tap', 'lx-count', half(rng) ? 'lx-pick' : 'lx-not'];
    else kinds = [half(rng) ? 'pt-yes' : 'pt-no', 'pt-mid', half(rng) ? 'pt-pick' : 'pt-not', half(rng) ? 'pt-both' : 'pt-only'];
    return kinds.map(function (k) { return makeProblem(k, rng); });
  }

  // 답이 하나로 굳은 유형: 셋에 둘은 같은 유형의 다른 문제, 하나는 짝 유형 (§13-3)
  var MATES = { 'cg-yes': 'cg-no', 'cg-no': 'cg-yes', 'pt-yes': 'pt-no', 'pt-no': 'pt-yes', 'lx-count': 'lx-count' };
  function makeAgain(p, rng) {
    var mate = MATES[p.kind];
    if (!mate) return null;
    var was = JSON.stringify([p.question, p.show]);
    for (var i = 0; i < 60; i += 1) {
      var q = makeProblem(ri(0, 2, rng) < 2 ? p.kind : mate, rng);
      if (JSON.stringify([q.question, q.show]) !== was && (p.kind !== 'lx-count' || q.question !== p.question)) return q;
    }
    return null;
  }

  var HINTS = {
    'cg-pick': '변의 길이와 꼭짓점 자리를 세어 봐요', 'cg-not': '변의 길이와 꼭짓점 자리를 세어 봐요', 'cg-cut': '자른 한쪽을 돌리거나 뒤집어 봐요',
    'cg-yes': '두 도형을 포갠다고 생각해 봐요', 'cg-no': '두 도형을 포갠다고 생각해 봐요',
    'co-pt': '포개면 어느 꼭짓점과 겹칠까요?', 'co-ang': '포개면 어느 꼭짓점과 겹칠까요?', 'co-edge': '포개면 어느 변과 겹칠까요?',
    'co-len': '왼쪽 도형의 대응변을 찾아봐요', 'co-deg': '왼쪽 도형의 대응각을 찾아봐요', 'co-sum': '물어본 각의 대응각부터 찾아봐요', 'co-peri': '대응변끼리 짝지어 한 번만 더해요',
    'lx-tap': '접으면 양쪽이 겹칠 선을 찾아봐요', 'lx-count': '접으면 딱 겹치는 선만 세어 봐요', 'lx-pick': '반으로 접는다고 생각해 봐요', 'lx-not': '반으로 접는다고 생각해 봐요',
    'pt-yes': '반 바퀴 돌린다고 생각해 봐요', 'pt-no': '반 바퀴 돌린다고 생각해 봐요', 'pt-mid': '반 바퀴 돌려도 그대로인 점이에요',
    'pt-pick': '책을 거꾸로 돌려 본다고 생각해요', 'pt-not': '책을 거꾸로 돌려 본다고 생각해요', 'pt-both': '접어 보고, 반 바퀴도 돌려 봐요', 'pt-only': '접어 보고, 반 바퀴도 돌려 봐요'
  };
  function hintsOf(p) {
    var out = {};
    p.wrongs.forEach(function (w) { out[w.mistake] = HINTS[p.kind] || N.hintFor(p.kind); });
    return out;
  }
  // 누르기 문제의 첫 힌트. 4·6관은 잘못 찍은 자리에 따라 다르다
  function tapHint(p, key) { return HINTS[p.kind] || N.tapHint(p, key); }

  global.SymPractice = {
    PREFIX: 'sym',
    KINDS: { 1: kindsOf('cg-'), 2: kindsOf('co-'), 3: kindsOf('lx-'), 4: N.KINDS[4], 5: kindsOf('pt-'), 6: N.KINDS[6] },
    makeProblem: makeProblem, makeRound: makeRound, makeAgain: makeAgain, hintsOf: hintsOf, tapHint: tapHint, twin: twin, oddPoly: oddPoly, placed: placed
  };
})(typeof window !== 'undefined' ? window : globalThis);
