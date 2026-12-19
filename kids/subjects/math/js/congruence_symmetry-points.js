// 5-2 수학 3단원 합동과 대칭: 4관(선대칭 완성)·6관(점대칭 완성) 연습 문제 (SymPoints, 화면 코드 없음 · 시험 대상)
// 좌표는 모눈 0..6, x는 오른쪽, y는 아래로. 명세 docs/math_5-2_move_spec.md §13
(function (global) {
  'use strict';

  var H = global.SymShapes;
  var G = global.CongruenceGeo;
  var S = global.MathSlots;
  var ri = H.ri;
  var pick = H.pick;
  var SLIP = 'count-slip';
  var TRIES = 400;

  var KINDS = {
    4: ['ld-v', 'ld-h', 'ld-len', 'ld-deg', 'ld-half', 'ld-peri', 'ld-tri'],
    6: ['pd-one', 'pd-two', 'pd-len', 'pd-deg', 'pd-half', 'pd-peri']
  };

  function half(rng) { return ri(0, 1, rng) === 0; }
  function sumOf(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
  function slips(ans, steps) { return steps.map(function (d) { return { x: ans + d, mistake: SLIP }; }); }

  // 서로 gap 이상 다르고 min..max 안인가
  function spread(vals, gap, min, max) {
    var s = vals.slice().sort(function (a, b) { return a - b; });
    return s.every(function (v, i) { return v >= min && v <= max && (i === 0 || v - s[i - 1] >= gap); });
  }

  // 정답이 놓일 자리를 고르게 정해 오답 둘을 고른다
  function wrongsOf(ans, list, unit, rng) {
    var seen = {};
    seen[ans] = true;
    var all = list.filter(function (c) {
      if (c.x < 1 || c.x % 1 !== 0 || seen[c.x] || (unit === '°' && c.x >= 180)) return false;
      seen[c.x] = true;
      return true;
    });
    var got = S.bySlot([S.pairs(all, 2), S.pairs(all, 1), S.pairs(all, 0)], S.rankBy(function (c) { return c.x < ans; }), rng);
    return got.pair.map(function (c) { return { token: c.x + unit, mistake: c.mistake }; });
  }

  // ───────── 밑그림 ─────────

  // 서로 다른 높이 count개 (위에서 아래로)
  function heights(min, max, count, rng) {
    var pool = [];
    for (var i = min; i <= max; i += 1) pool.push(i);
    return H.shuffle(pool, rng).slice(0, count).sort(function (a, b) { return a - b; });
  }

  // 선대칭 다각형. type 'on': 축이 꼭짓점 둘을 지남 · 'cross': 축이 변의 가운데를 지남. opt = { type, mids: 왼쪽 점 수 }
  function linePuzzle(rng, kind, opt) {
    var o = opt || {};
    for (var t = 0; t < TRIES; t += 1) {
      var at = pick([2, 3, 4], rng);
      var reach = Math.min(at, 6 - at);
      var on = o.type ? o.type === 'on' : ri(1, 10, rng) <= 7;
      var mids = o.mids || (on || o.type ? 2 : ri(2, 3, rng));
      var top = on ? ri(0, 2, rng) : 0;
      var low = on ? ri(top + 2, 6, rng) : 6;
      var left = heights(top, low, mids, rng).map(function (y) { return [at - ri(1, reach, rng), y]; });
      var right = left.slice().reverse().map(function (p) { return [2 * at - p[0], p[1]]; });
      var pts = on ? [[at, top]].concat(left, [[at, low]], right) : left.concat(right);
      var n = pts.length;
      var mirror = pts.map(function (p, i) { return on ? (n - i) % n : n - 1 - i; });
      if (kind === 'h') pts = pts.map(function (p) { return [p[1], p[0]]; });
      if (left.length === mids && H.clean(pts)) return { pts: pts, mirror: mirror, axis: { kind: kind, at: at }, type: on ? 'on' : 'cross' };
    }
    return { pts: [[3, 0], [1, 2], [2, 5], [3, 6], [4, 5], [5, 2]], mirror: [0, 5, 4, 3, 2, 1], axis: { kind: 'v', at: 3 }, type: 'on' };
  }

  // 점대칭 2n각형: 중심 아래쪽 반에서 n개를 고르고 반대편에 같은 차례로 잇는다
  function pointPuzzle(rng, n) {
    function turnOf(d) { return Math.atan2(d[1], d[0]); }
    for (var t = 0; t < TRIES; t += 1) {
      var c = pick([[3, 3], [2, 3], [4, 3], [3, 2], [3, 4]], rng);
      var rx = Math.min(c[0], 6 - c[0]);
      var ry = Math.min(c[1], 6 - c[1]);
      var pool = [];
      for (var dy = 0; dy <= ry; dy += 1) {
        for (var dx = dy ? -rx : 1; dx <= rx; dx += 1) pool.push([dx, dy]);
      }
      var arm = H.shuffle(pool, rng).slice(0, n).sort(function (a, b) { return turnOf(a) - turnOf(b); });
      var apart = arm.every(function (d, i) { return i === 0 || turnOf(d) - turnOf(arm[i - 1]) > 1e-6; });
      var pts = arm.map(function (d) { return [c[0] + d[0], c[1] + d[1]]; }).concat(arm.map(function (d) { return [c[0] - d[0], c[1] - d[1]]; }));
      if (apart && H.clean(pts)) return { pts: pts, mirror: pts.map(function (p, i) { return (i + n) % (2 * n); }), center: c };
    }
    return n === 2 ? { pts: [[5, 3], [4, 5], [1, 3], [2, 1]], mirror: [2, 3, 0, 1], center: [3, 3] }
      : { pts: [[6, 3], [5, 5], [2, 5], [0, 3], [1, 1], [4, 1]], mirror: [3, 4, 5, 0, 1, 2], center: [3, 3] };
  }

  // 조건에 맞는 값이 나올 때까지 도형부터 다시 만든다
  function until(make) {
    for (var t = 0; t < TRIES; t += 1) {
      var got = make();
      if (got) return got;
    }
    throw new Error('SymPoints: 조건에 맞는 도형을 찾지 못했어요');
  }

  // ───────── 모눈에 점 찍기 ─────────

  // z의 꼭짓점 miss를 비우고 찍게 한다 (연습과 살펴보기가 함께 쓴다)
  function dotProblem(z, miss, kind) {
    var src = z.mirror[miss];
    var labels = H.labels(z.pts.length);
    var name = '점 ' + labels[src];
    var c = z.center || (z.axis.kind === 'v' ? [z.axis.at, 0] : [0, z.axis.at]);
    var dx = z.axis && z.axis.kind === 'h' ? 0 : z.pts[src][0] - c[0];
    var dy = z.axis && z.axis.kind === 'v' ? 0 : z.pts[src][1] - c[1];
    function way(x, y) { // 가로 몇 칸, 세로 몇 칸
      var out = [];
      if (x) out.push((x > 0 ? '오른쪽으로 ' : '왼쪽으로 ') + Math.abs(x) + '칸');
      if (y) out.push((y > 0 ? '아래로 ' : '위로 ') + Math.abs(y) + '칸');
      return out.join(', ');
    }
    var show = { type: 'dot', mode: z.axis ? 'line' : 'point', pts: z.pts, labels: labels, mirror: z.mirror, miss: miss, src: src };
    if (z.axis) show.axis = z.axis;
    else show.center = z.center;
    return {
      kind: kind || (z.axis ? 'ld-' + z.axis.kind : 'pd-two'),
      question: name + '의 대응점을 찍어 보세요',
      answerText: z.pts[miss].join(','),
      wrongs: [],
      explain: name + '은 ' + (z.axis ? '대칭축에서 ' : '중심에서 ') + way(dx, dy) + ' 떨어져 있어요. 반대쪽인 ' + way(-dx, -dy) + ' 가요.',
      show: show
    };
  }
  function mkLineDot(kind, rng) {
    var z = linePuzzle(rng, kind.slice(3));
    return dotProblem(z, pick(z.mirror.filter(function (j, i) { return j !== i; }), rng), kind);
  }
  function mkPointDot(kind, rng) {
    return until(function () {
      var z = pointPuzzle(rng, ri(2, 3, rng));
      var spots = z.mirror.filter(function (j) {
        var slant = z.pts[j][0] !== z.center[0] && z.pts[j][1] !== z.center[1];
        return slant === (kind === 'pd-two');
      });
      return spots.length ? dotProblem(z, pick(spots, rng), kind) : null;
    });
  }

  // ───────── 값을 적은 도형 ─────────

  function figOf(z, more) {
    var show = { type: 'fig', pts: z.pts, labels: H.labels(z.pts.length) };
    if (z.axis) { // 대칭축은 도형보다 양쪽으로 반 칸씩 길게
      var k = z.axis.kind === 'v' ? 1 : 0;
      var v = z.pts.map(function (p) { return p[k]; });
      show.axis = [Math.min.apply(null, v) - 0.5, Math.max.apply(null, v) + 0.5].map(function (x) { return k ? [z.axis.at, x] : [x, z.axis.at]; });
    } else show.center = z.center;
    Object.keys(more).forEach(function (key) { show[key] = more[key]; });
    return show;
  }
  function withPic(p, key, pairs) { // 도움 그림: 짝끼리 같은 색
    p.pic = JSON.parse(JSON.stringify(p.show));
    p.pic[key] = pairs;
    return p;
  }
  function lengthsOf(z, at, rng) { // 그림 길이를 늘려 반올림한 수
    var k = pick([1.5, 2, 2.5, 3], rng);
    var d = H.sides(z.pts);
    var v = at.map(function (i) { return Math.round(d[i] * k); });
    return spread(v, 2, 2, 99) ? v : null;
  }
  function notes(at, vals, unit) { // { 번호: '값 단위' }
    var out = {};
    at.forEach(function (i, n) { out[i] = vals[n] + unit; });
    return out;
  }

  // 변(각) 셋에 값을 적고 그중 하나의 짝을 묻는다: ld-len · ld-deg · pd-len · pd-deg
  function mkMatch(kind, rng) {
    var line = kind.charAt(0) === 'l';
    var deg = kind.slice(3) === 'deg';
    var unit = deg ? '°' : ' cm';
    var rank = ri(0, 2, rng); // 묻는 값이 작은 것 · 가운데 · 큰 것
    return until(function () {
      var z = line ? linePuzzle(rng, half(rng) ? 'v' : 'h', { type: 'on' }) : pointPuzzle(rng, 3);
      var pairs = !line ? [[0, 3], [1, 4], [2, 5]] : deg ? [[1, 5], [2, 4]] : [[0, 5], [1, 4], [2, 3]];
      var groups = line && deg ? pairs.concat([[pick([0, 3], rng)]]) : pairs; // 축 위의 각은 짝이 자기 자신
      var at = groups.map(function (g) { return pick(g, rng); });
      var vals = deg ? at.map(function (i) { return Math.round(G.angleAt(z.pts, i)); }) : lengthsOf(z, at, rng);
      if (!vals || (deg && !spread(vals, 8, 25, 160))) return null;
      var t = [0, 1, 2].sort(function (a, b) { return vals[a] - vals[b]; })[rank];
      if (groups[t].length < 2) return null;
      var ask = groups[t][0] === at[t] ? groups[t][1] : groups[t][0];
      if (deg && !H.anglesFit(z.pts, at.concat(ask), 200, 170)) return null;
      var more = {};
      more[deg ? 'angles' : 'sides'] = notes(at, vals, unit);
      more[deg ? 'askAngle' : 'askSide'] = ask;
      var show = figOf(z, more);
      var name = deg ? H.angleName : H.sideName;
      var mate = name(show.labels, at[t], line); // 선대칭은 도는 쪽이 반대라 거꾸로 읽어야 대응하는 차례
      return withPic({
        kind: kind, question: name(show.labels, ask) + (deg ? '은 몇 도일까요?' : '은 몇 cm일까요?'), answerText: vals[t] + unit,
        wrongs: vals.filter(function (v, i) { return i !== t; }).map(function (v) { return { token: v + unit, mistake: 'other' }; }),
        explain: (line ? '접으면 ' : '중심을 지나 반 바퀴 돌리면 ') + mate + '과 겹쳐요. ' + (deg ? '대응각의 크기는' : '대응변의 길이는') + ' 같으니까 ' + vals[t] + unit + '예요.',
        show: show
      }, deg ? 'anglePairs' : 'sidePairs', pairs);
    });
  }

  // 대응점까지의 거리: 한쪽 → 전체, 전체 → 한쪽
  function mkHalf(kind, rng) {
    var line = kind === 'ld-half';
    var z = line ? linePuzzle(rng, half(rng) ? 'v' : 'h') : pointPuzzle(rng, ri(2, 3, rng));
    var i = pick(z.mirror.filter(function (j, k) { return j !== k; }), rng);
    var j = z.mirror[i];
    var d = ri(2, 9, rng);
    var all = d * 2;
    var up = half(rng); // 한쪽을 주고 전체를 묻는다
    var ans = up ? all : d;
    var L = H.labels(z.pts.length);
    var seg = '선분 ' + L[i] + L[j] + '의 길이는 ';
    var one = (line ? '점 ' + L[i] + '에서 대칭축까지의 거리는 ' : '대칭의 중심에서 점 ' + L[i] + '까지의 거리는 ');
    var cands = up ? [{ x: d, mistake: 'same' }, { x: d / 2, mistake: 'reverse' }] : [{ x: all, mistake: 'same' }, { x: all * 2, mistake: 'reverse' }];
    var show = figOf(z, { link: up ? { pair: [i, j], half: d + ' cm' } : { pair: [i, j], whole: all + ' cm' } });
    return withPic({
      kind: kind,
      question: up ? one + d + ' cm예요. ' + seg + '몇 cm일까요?' : seg + all + ' cm예요. ' + one + '몇 cm일까요?',
      answerText: ans + ' cm',
      wrongs: wrongsOf(ans, cands.concat(slips(ans, [-2, -1, 1, 2])), ' cm', rng),
      explain: (line ? '대칭축에서' : '대칭의 중심에서') + ' 두 대응점까지의 거리는 같아요. ' + (up ? d + ' × 2 = ' : all + ' ÷ 2 = ') + ans + ', ' + ans + ' cm예요.',
      show: show
    }, 'linkSame', true);
  }

  function mkLinePeri(kind, rng) {
    var on = ri(1, 10, rng) <= 4;
    return until(function () {
      var z = linePuzzle(rng, half(rng) ? 'v' : 'h', { type: on ? 'on' : 'cross', mids: on ? ri(1, 2, rng) : 2 });
      var n = z.pts.length;
      var pairs = [];
      if (on) for (var i = 0; i < n / 2; i += 1) pairs.push([i, n - 1 - i]);
      else pairs.push([0, 2]);
      var at = pairs.map(function (g) { return pick(g, rng); }).concat(on ? [] : [1, 3]); // 1·3은 축이 지나는 변
      var v = lengthsOf(z, at, rng);
      if (!v) return null;
      var sum = sumOf(v);
      var ans = on ? sum * 2 : sum + v[0];
      var cands = on ? v.map(function (x) { return { x: ans - x, mistake: 'once' }; }) : [{ x: sum * 2, mistake: 'all2' }, { x: sum + v[0] * 2, mistake: 'once' }];
      return withPic({
        kind: kind, question: '이 선대칭도형의 둘레는 몇 cm일까요?', answerText: ans + ' cm',
        wrongs: wrongsOf(ans, [{ x: sum, mistake: 'half' }].concat(cands, slips(ans, [-2, 2])), ' cm', rng),
        explain: (on ? '길이가 같은 변이 둘씩 있어요. (' + v.join(' + ') + ') × 2 = ' : '대칭축이 지나는 변은 한 번씩, 나머지 변은 두 번 더해요. ' + v[1] + ' + ' + v[2] + ' + ' + v[0] + ' × 2 = ') + ans + ', ' + ans + ' cm예요.',
        show: figOf(z, { sides: notes(at, v, ' cm') })
      }, 'sidePairs', pairs);
    });
  }

  function mkPointPeri(kind, rng) {
    var pairs = [[0, 3], [1, 4], [2, 5]];
    return until(function () {
      var z = pointPuzzle(rng, 3);
      var at = pairs.map(function (g) { return pick(g, rng); });
      var v = lengthsOf(z, at, rng);
      if (!v) return null;
      var sum = sumOf(v);
      var t = ri(0, 2, rng); // 양쪽에 모두 적는 쌍, 또는 묻는 쌍
      var back = half(rng); // 둘레를 주고 변을 묻는다
      var ans = back ? v[t] : sum * 2;
      var rest = v.filter(function (x, i) { return i !== t; });
      var more = { sides: notes(at, v, ' cm') };
      var q = '이 점대칭도형의 둘레는 몇 cm일까요?';
      var cands;
      if (back) {
        delete more.sides[at[t]];
        more.askSide = at[t];
        q = '이 점대칭도형의 둘레는 ' + sum * 2 + ' cm예요. ' + H.sideName(H.labels(6), at[t]) + '은 몇 cm일까요?';
        cands = [{ x: sum + v[t], mistake: 'nohalf' }, { x: (sum + v[t]) / 2, mistake: 'once' }, { x: sum, mistake: 'half' }, { x: v[t] * 2, mistake: 'nohalf' }].concat(slips(ans, [-2, -1, 1, 2]));
      } else {
        more.sides[(at[t] + 3) % 6] = v[t] + ' cm';
        cands = [{ x: sum + v[t], mistake: 'all' }, { x: (sum + v[t]) * 2, mistake: 'all2' }, { x: sum, mistake: 'half' }].concat(slips(ans, [-2, 2]));
      }
      return withPic({
        kind: kind, question: q, answerText: ans + ' cm', wrongs: wrongsOf(ans, cands, ' cm', rng),
        explain: back ? '둘레의 반은 ' + sum * 2 + ' ÷ 2 = ' + sum + '이에요. 나머지 두 변을 빼면 ' + sum + ' - ' + rest.join(' - ') + ' = ' + ans + ', ' + ans + ' cm예요.'
          : '길이가 같은 변이 둘씩 있어요. (' + v.join(' + ') + ') × 2 = ' + ans + ', ' + ans + ' cm예요.',
        show: figOf(z, more)
      }, 'sidePairs', pairs);
    });
  }

  // 이등변삼각형의 나머지 각
  function mkTri(kind, rng) {
    var b;
    do { b = ri(30, 75, rng); } while (b === 60);
    var a = 180 - 2 * b;
    var slope = Math.tan(b * Math.PI / 180);
    var w = Math.min(2.5, 5 / slope);
    var h = w * slope;
    var z = { pts: [[3, 3 - h / 2], [3 + w, 3 + h / 2], [3 - w, 3 + h / 2]], axis: { kind: 'v', at: 3 } };
    var top = half(rng); // 밑각을 주고 꼭지각을 묻는다
    var base = ri(1, 2, rng);
    var ans = top ? a : b;
    var more = { angles: {}, askAngle: top ? 0 : base };
    more.angles[top ? base : 0] = (top ? b : a) + '°';
    var cands = top ? [{ x: b, mistake: 'same' }, { x: 180 - b, mistake: 'once' }, { x: 2 * b, mistake: 'twice' }].concat(slips(a, [-10, 10]))
      : [{ x: 180 - a, mistake: 'nohalf' }, { x: a, mistake: 'same' }, { x: a / 2, mistake: 'twice' }].concat(slips(b, [-10, -5, 5, 10]));
    var show = figOf(z, more);
    return withPic({
      kind: kind, question: H.angleName(show.labels, more.askAngle) + '은 몇 도일까요?', answerText: ans + '°', wrongs: wrongsOf(ans, cands, '°', rng),
      explain: '접으면 겹치는 두 각의 크기는 같아요. ' + (top ? '180 - ' + b + ' - ' + b + ' = ' + a : '180 - ' + a + ' = ' + (180 - a) + ', ' + (180 - a) + ' ÷ 2 = ' + b) + '이니까 ' + ans + '°예요.',
      show: show
    }, 'anglePairs', [[1, 2]]);
  }

  // ───────── 입구 ─────────

  var MAKERS = {
    'ld-v': mkLineDot, 'ld-h': mkLineDot, 'ld-len': mkMatch, 'ld-deg': mkMatch, 'ld-half': mkHalf, 'ld-peri': mkLinePeri, 'ld-tri': mkTri,
    'pd-one': mkPointDot, 'pd-two': mkPointDot, 'pd-len': mkMatch, 'pd-deg': mkMatch, 'pd-half': mkHalf, 'pd-peri': mkPointPeri
  };
  function makeProblem(kind, rng) { return MAKERS[kind](kind, rng); }
  function roundKinds(num, rng) {
    return num === 4 ? ['ld-v', 'ld-h', half(rng) ? 'ld-len' : 'ld-deg', pick(['ld-half', 'ld-peri', 'ld-tri'], rng)]
      : ['pd-two', ri(1, 10, rng) <= 4 ? 'pd-one' : 'pd-two', half(rng) ? 'pd-len' : 'pd-deg', half(rng) ? 'pd-half' : 'pd-peri'];
  }

  var HINTS = {
    'ld-len': '접으면 어디와 겹치는지 봐요', 'ld-deg': '접으면 어디와 겹치는지 봐요', 'pd-len': '반 바퀴 돌리면 어디와 겹칠까요?', 'pd-deg': '반 바퀴 돌리면 어디와 겹칠까요?',
    'ld-half': '양쪽의 거리가 같다는 걸 떠올려요', 'pd-half': '양쪽의 거리가 같다는 걸 떠올려요', 'ld-peri': '길이가 같은 변끼리 짝지어 봐요', 'pd-peri': '길이가 같은 변끼리 짝지어 봐요',
    'ld-tri': '접으면 겹치는 두 각을 찾아봐요'
  };
  function hintFor(kind) { return HINTS[kind]; }

  // 잘못 찍은 자리 'x,y'에 맞는 첫 힌트
  function tapHint(p, key) {
    var s = p.show;
    var q = key.split(',').map(Number);
    var want = s.pts[s.miss];
    if (s.mode === 'line') {
      var k = s.axis.kind === 'v' ? 1 : 0; // 건너가도 그대로인 쪽
      return q[k] !== want[k] ? '대칭축과 수직으로 건너가 봐요' : '대칭축까지 몇 칸인지 세어 봐요';
    }
    var from = s.pts[s.src];
    var folded = (q[0] === want[0] && q[1] === from[1]) || (q[0] === from[0] && q[1] === want[1]);
    return p.kind === 'pd-two' && folded ? '접지 말고 중심을 지나가 봐요' : '중심까지 몇 칸인지 세어 봐요';
  }

  global.SymPoints = { KINDS: KINDS, makeProblem: makeProblem, roundKinds: roundKinds, linePuzzle: linePuzzle, pointPuzzle: pointPuzzle, dotProblem: dotProblem, hintFor: hintFor, tapHint: tapHint };
})(typeof window !== 'undefined' ? window : globalThis);
