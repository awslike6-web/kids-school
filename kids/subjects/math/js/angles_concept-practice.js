// 4-1 수학 2단원 각도: 연습 문제·보기·힌트 (AnglePractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §4·§9. 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, pic?, order?, column? }와 문제 위에 놓을 자료(show)
// show·pic = { type:'prot', base, ray, scale? } | { type:'angle', deg, turn, guide? } | { type:'clock', hour, guide? } | { type:'joined', a, b, minus }
//          | { type:'shape', angles, pts, labels, rights, ext } | { type:'line', angles, labels } | { type:'gather', angles, labels }
(function (global) {
  'use strict';

  var C = global.AngleCore;
  var S = global.MathSlots;
  var PREFIX = 'ang4';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름: 정답에서 10° 벗어난 값

  var KINDS = {
    1: ['wide', 'place', 'read', 'five', 'between'],
    2: ['make', 'name', 'clock', 'guess', 'add', 'sub'],
    3: ['tri', 'triTwo', 'line', 'triOut', 'triCan'],
    4: ['quad', 'quadTwo', 'corner', 'quadOut', 'quadCan']
  };

  function rnd(rng) { return (typeof rng === 'function' ? rng : Math.random)(); }
  function ri(min, max, rng) { return min + Math.floor(rnd(rng) * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function coin(rng) { return ri(0, 1, rng) === 1; }
  function five(min, max, rng) { return ri(min / 5, max / 5, rng) * 5; } // 5° 단위
  function sum(list) { return list.reduce(function (a, b) { return a + b; }, 0); }
  function deg(v) { return v + '°'; }

  // ───────── 보기: 정답 자리(작은·가운데·큰 값)를 먼저 고르게 정하고 실수를 찾는다 ─────────

  function w(v, mistake) { return { v: v, mistake: mistake }; }

  // cands: 실제로 하는 실수, o: { first: 놓일 수 있으면 먼저 쓸 실수, max: 보기로 쓸 수 있는 가장 큰 각(170), step: 메움 간격(10) }
  function wrongsOf(answer, cands, rng, o) {
    var seen = [answer];
    function fresh(x) {
      if (x.v < 10 || x.v > (o.max || 170) || x.v % 5 || seen.indexOf(x.v) >= 0) return false;
      seen.push(x.v);
      return true;
    }
    var natural = cands.filter(fresh);
    var all = natural.concat([-1, 1, -2, 2].map(function (k) { return w(answer + k * (o.step || 10), SLIP); }).filter(fresh));
    return tokens(S.bySlot(
      [S.pairs(natural, 2), S.pairs(all, 1), S.pairs(all, 0)],
      S.rankBy(function (x) { return x.v < answer; }), rng,
      o.first ? { prefer: function (p) { return p[0].mistake === o.first || p[1].mistake === o.first; } } : null
    ).pair);
  }
  function tokens(pair) { return pair.map(function (x) { return { token: deg(x.v), mistake: x.mistake }; }); }

  // ───────── 1관 각도기 읽기 ─────────

  var KEYS = {
    right: '맞는 그림', long: '변이 긴 각', other: '다른 각',
    center: '중심이 어긋난 각도기', tilt: '밑금이 어긋난 각도기'
  };

  // 각 셋: 답이 아닌 각의 변이 가장 길다
  function makeWide(rng) {
    var big = coin(rng);
    var small = ri(5, 8, rng) * 5; // 25~40
    var mid = small + ri(5, 8, rng) * 5;
    var large = mid + ri(5, 9, rng) * 5;
    var list = big ? [large, mid, small] : [small, mid, large];
    var longAt = ri(1, 2, rng);
    var figs = list.map(function (d, i) {
      return { key: i === 0 ? KEYS.right : i === longAt ? KEYS.long : KEYS.other, deg: d, turn: ri(0, 11, rng) * 30, arm: i === 0 ? ri(60, 70, rng) : i === longAt ? 100 : ri(70, 84, rng) };
    });
    return {
      kind: 'wide', big: big,
      question: '가장 ' + (big ? '크게' : '작게') + ' 벌어진 각을 눌러 봐요',
      figs: S.shuffle(figs, rng),
      answerText: KEYS.right,
      explain: '변의 길이와 상관없이 두 변이 ' + (big ? '많이' : '조금') + ' 벌어진 각이 ' + (big ? '커요.' : '작아요.')
    };
  }

  // 작은 각도기 셋: 바른 것, 중심이 꼭짓점에서 벗어난 것(dx: 반지름에 대한 비), 밑금이 변에서 돌아간 것(tilt: 도)
  function makePlace(rng) {
    var d = pick([40, 50, 60, 70, 110, 120, 130], rng);
    function fig(key, dx, tilt) { return { key: key, deg: d, dx: dx, tilt: tilt }; }
    return {
      kind: 'place',
      question: '각도기를 바르게 놓은 것을 눌러 봐요',
      figs: S.shuffle([
        fig(KEYS.right, 0, 0),
        fig(KEYS.center, pick([-0.42, 0.42], rng), 0),
        fig(KEYS.tilt, 0, pick([-28, 28], rng))
      ], rng),
      answerText: KEYS.right,
      explain: '각도기의 중심은 꼭짓점에, 밑금은 한 변에 맞춰요.'
    };
  }

  // 밑금 쪽: right면 오른쪽 0°에서 시작하는 안쪽 눈금, left면 왼쪽 0°에서 시작하는 바깥쪽 눈금
  function sideText(left) { return left ? '왼쪽 0°에서 시작하는 바깥쪽 눈금' : '오른쪽 0°에서 시작하는 안쪽 눈금'; }
  function protOf(d, left, scale) {
    var out = { type: 'prot', base: left ? 180 : 0, ray: left ? 180 - d : d };
    if (scale) out.scale = left ? 'out' : 'in';
    return out;
  }

  function readProblem(kind, d, cands, step, rng) {
    var left = coin(rng);
    return {
      kind: kind,
      show: protOf(d, left),
      question: '이 각은 몇 도일까요?',
      answerText: deg(d),
      wrongs: wrongsOf(d, cands, rng, { first: 'other', step: step }),
      explain: sideText(left) + '으로 읽으면 ' + deg(d) + '예요.',
      pic: protOf(d, left, true)
    };
  }

  function makeRead(rng) {
    var d = pick([20, 30, 40, 50, 60, 70, 80, 100, 110, 120, 130, 140, 150, 160], rng);
    return readProblem('read', d, [w(180 - d, 'other'), w(d - 10, 'off'), w(d + 10, 'off')], 10, rng);
  }

  function makeFive(rng) {
    var d = pick([25, 35, 45, 55, 65, 75, 105, 115, 125, 135, 145, 155], rng);
    return readProblem('five', d, [w(180 - d, 'other'), w(d - 5, 'half'), w(d + 5, 'half'), w(d - 10, 'turn'), w(d + 10, 'turn')], 5, rng);
  }

  // 두 변이 모두 0°가 아닌 곳에 있다 (안쪽 눈금 from~from+d)
  function makeBetween(rng) {
    var from, d;
    do {
      from = ri(2, 7, rng) * 10;
      d = ri(3, 11, rng) * 10;
    } while (from + d > 160 || d === from);
    var to = from + d;
    return {
      kind: 'between',
      show: { type: 'prot', base: from, ray: to },
      question: '두 변 사이의 각은 몇 도일까요?',
      answerText: deg(d),
      wrongs: wrongsOf(d, [w(to, 'end'), w(from, 'start'), w(180 - to, 'other')], rng, { first: 'end' }),
      explain: '안쪽 눈금의 큰 수에서 작은 수를 빼요. ' + deg(to) + ' − ' + deg(from) + ' = ' + deg(d) + '예요.',
      pic: { type: 'prot', base: from, ray: to, scale: 'in' }
    };
  }

  // ───────── 2관 각 만들기 ─────────

  function makeMake(rng) {
    var d = pick([25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 105, 110, 115, 120, 125, 130, 135, 140, 145, 150, 155], rng);
    var left = coin(rng);
    var start;
    do { start = five(20, 160, rng); } while (Math.abs(start - d) < 30 || start === 180 - d);
    return {
      kind: 'make',
      question: deg(d) + '인 각을 만들어 봐요',
      left: left, start: start, target: d,
      answerText: deg(d),
      explain: '한 변이 ' + (left ? '왼쪽' : '오른쪽') + '에 있으니 ' + (left ? '바깥쪽' : '안쪽') + ' 눈금의 ' + deg(d) + '에 맞춰요.'
    };
  }

  var NAMES = ['예각', '직각', '둔각'];
  function nameWrongs(name) { return NAMES.filter(function (n) { return n !== name; }).map(function (n) { return { token: n, mistake: 'name' }; }); }
  function nameWhy(d) {
    if (d === 90) return '네모난 종이의 모서리와 똑같아서 직각이에요.';
    return d < 90 ? '직각보다 작으니 예각이에요.' : '직각보다 크니 둔각이에요.';
  }

  // given: { deg }
  function makeName(rng, given) {
    var kind = pick(['acute', 'acute', 'right', 'obtuse', 'obtuse'], rng);
    var d = given ? given.deg : kind === 'right' ? 90 : kind === 'acute' ? five(25, 75, rng) : five(105, 160, rng);
    var turn = ri(0, 23, rng) * 15;
    var name = C.KIND_NAMES[C.kind(d)];
    return {
      kind: 'name',
      show: { type: 'angle', deg: d, turn: turn },
      question: '이 각의 이름은?',
      answerText: name, order: NAMES, wrongs: nameWrongs(name),
      explain: nameWhy(d),
      pic: { type: 'angle', deg: d, turn: turn, guide: true }
    };
  }

  function makeClock(rng) {
    var hour = pick([1, 2, 3, 4, 5, 7, 8, 9, 10, 11], rng);
    var cells = Math.min(hour, 12 - hour);
    var name = C.KIND_NAMES[C.kind(cells * 30)];
    return {
      kind: 'clock',
      show: { type: 'clock', hour: hour },
      question: hour + '시예요. 두 바늘이 이루는 작은 쪽 각의 이름은?',
      answerText: name, order: NAMES, wrongs: nameWrongs(name),
      explain: '숫자 ' + cells + '칸이 벌어져서 ' + deg(cells * 30) + '예요. ' + (cells === 3 ? '그래서 직각이에요.' : nameWhy(cells * 30)),
      pic: { type: 'clock', hour: hour, guide: true }
    };
  }

  // 세 보기가 서로 30° 넘게 차이 난다
  function makeGuess(rng) {
    var d = pick([30, 40, 50, 60, 70, 110, 120, 130, 140, 150], rng);
    var turn = ri(0, 23, rng) * 15;
    var pool = [w(180 - d, 'side')];
    [30, 40, 50, 60, 80].forEach(function (k) { pool.push(w(d - k, 'far'), w(d + k, 'far')); });
    pool = pool.filter(function (x, i) {
      return x.v >= 20 && x.v <= 170 && Math.abs(x.v - d) >= 30 && (i === 0 || x.v !== 180 - d);
    });
    var pairs = S.pairs(pool, 0).filter(function (p) { return Math.abs(p[0].v - p[1].v) >= 30; });
    var got = S.bySlot([pairs], S.rankBy(function (x) { return x.v < d; }), rng, { prefer: function (p) { return p[0].mistake === 'side' || p[1].mistake === 'side'; } });
    return {
      kind: 'guess', deg: d,
      show: { type: 'angle', deg: d, turn: turn },
      question: '이 각은 몇 도쯤일까요?',
      answerText: deg(d),
      wrongs: tokens(got.pair),
      explain: '직각(90°)보다 ' + (Math.abs(d - 90) <= 30 ? '조금 ' : '많이 ') + (d < 90 ? '작아요. ' : '커요. ') + deg(d) + '쯤이에요.',
      pic: { type: 'angle', deg: d, turn: turn, guide: true }
    };
  }

  function makeAdd(rng) {
    var a, b;
    do { a = five(20, 120, rng); b = five(20, 120, rng); } while (a + b > 175 || a === b || (a % 10 === 0 && b % 10 === 0));
    var s = a + b;
    return {
      kind: 'add',
      question: deg(a) + ' + ' + deg(b) + '는 몇 도일까요?',
      answerText: deg(s),
      wrongs: wrongsOf(s, [w(a % 10 && b % 10 ? s - 10 : s + 10, 'carry'), w(s - 5, 'five'), w(s + 5, 'five'), w(Math.abs(a - b), 'minus')], rng, { first: 'carry', max: 180 }),
      explain: a + ' + ' + b + ' = ' + s + (s % 10 ? '라서 ' : '이라서 ') + deg(s) + '예요.',
      pic: { type: 'joined', a: a, b: b, minus: false }
    };
  }

  function makeSub(rng) {
    var a, b;
    do { a = five(70, 175, rng); b = five(20, 120, rng); } while (a - b < 20 || (a % 10 === 0 && b % 10 === 0));
    var s = a - b;
    var cands = [w(s + 10, 'borrow'), w(s - 5, 'five'), w(s + 5, 'five'), w(a + b, 'plus')];
    if (a % 10 >= b % 10) cands.push(w(s - 10, 'borrow')); // 받아내림이 없는데 빌려 온 것
    return {
      kind: 'sub',
      question: deg(a) + ' − ' + deg(b) + '는 몇 도일까요?',
      answerText: deg(s),
      wrongs: wrongsOf(s, cands, rng, { first: 'borrow', max: 180 }),
      explain: a + ' − ' + b + ' = ' + s + (s % 10 ? '라서 ' : '이라서 ') + deg(s) + '예요.',
      pic: { type: 'joined', a: a, b: b, minus: true }
    };
  }

  // ───────── 3·4관 도형의 각 ─────────

  // 세 각: 저마다 30° 이상, 절반은 10° 단위
  function triAngles(rng) {
    for (;;) {
      var step = coin(rng) ? 2 : 1;
      var a = ri(6 / step, 22 / step, rng) * 5 * step;
      var b = ri(6 / step, 22 / step, rng) * 5 * step;
      if (180 - a - b >= 30) return [a, b, 180 - a - b];
    }
  }
  // 네 각: 저마다 60°~130°
  function quadAngles(rng) {
    for (;;) {
      var a = [five(60, 130, rng), five(60, 130, rng), five(60, 130, rng)];
      var d = 360 - sum(a);
      if (d >= 60 && d <= 130) return a.concat(d);
    }
  }
  // 그릴 수 있는 꼭짓점. 사각형은 변의 길이를 바꿔 가며 찾고, 안 되면 null
  function pointsOf(angles, rng) {
    if (angles.length === 3) return C.triPoints(angles[0], angles[1]);
    for (var i = 0; i < 30; i += 1) {
      var pts = C.quadPoints(angles, 0.6 + rnd(rng) * 0.5);
      if (pts) return pts;
    }
    return null;
  }

  // parts = [{ deg, label, right?, ext? }]를 섞어 꼭짓점에 놓는다. ext(바깥쪽 각을 물을 꼭짓점)는 늘 밑변의 끝(0·1번)
  function figure(parts, rng) {
    for (var i = 0; i < 60; i += 1) {
      var list = S.shuffle(parts, rng);
      var ext = -1;
      list.forEach(function (x, k) { if (x.ext) ext = k; });
      if (ext > 1) continue;
      var angles = list.map(function (x) { return x.deg; });
      var pts = pointsOf(angles, rng);
      if (!pts) continue;
      return {
        type: 'shape', angles: angles, pts: pts, ext: ext,
        labels: list.map(function (x) { return x.right || x.ext ? '' : x.label; }),
        rights: list.map(function (x) { return !!x.right; })
      };
    }
    return null;
  }
  function gatherOf(show) {
    return { type: 'gather', angles: show.angles, labels: show.labels.map(function (t, i) { return show.rights[i] ? '90°' : t; }) };
  }
  function known(d) { return { deg: d, label: deg(d) }; }
  function minus(total, list) { return [deg(total)].concat(list.map(deg)).join(' − '); }

  // 문제 틀: 도형 그림이 있고 각 하나(또는 두 각의 합)를 묻는다. build() → { parts, answer, cands, o, question, explain }
  function shapeProblem(kind, rng, build) {
    for (;;) {
      var b = build();
      var show = figure(b.parts, rng);
      if (!show) continue;
      return {
        kind: kind, show: show,
        question: b.question || '?는 몇 도일까요?',
        answerText: deg(b.answer),
        wrongs: wrongsOf(b.answer, b.cands, rng, b.o || {}),
        explain: b.explain,
        pic: gatherOf(show)
      };
    }
  }

  function makeTri(rng) {
    return shapeProblem('tri', rng, function () {
      var t = triAngles(rng);
      return {
        parts: [known(t[0]), known(t[1]), { deg: t[2], label: '?' }],
        answer: t[2],
        cands: [w(t[0] + t[1], 'given'), w(180 - t[0], 'one'), w(180 - t[1], 'one'), w(t[0], 'given'), w(t[1], 'given')],
        o: { first: 'given' },
        explain: minus(180, [t[0], t[1]]) + ' = ' + deg(t[2]) + '예요.'
      };
    });
  }

  function makeTriTwo(rng) {
    return shapeProblem('triTwo', rng, function () {
      var t;
      do { t = triAngles(rng); } while (t[0] === 90 || t[0] === 60);
      var s = 180 - t[0];
      return {
        parts: [known(t[0]), { deg: t[1], label: '㉠' }, { deg: t[2], label: '㉡' }],
        question: '㉠과 ㉡의 크기의 합은 몇 도일까요?',
        answer: s,
        cands: [w(t[0], 'given'), w(360 - t[0], 'full'), w(Math.abs(90 - t[0]), 'full'), w(s / 2, 'half')],
        o: { first: 'given', max: 340 },
        explain: minus(180, [t[0]]) + ' = ' + deg(s) + '예요.'
      };
    });
  }

  function makeLine(rng) {
    var list, x, cands;
    if (coin(rng)) {
      var a;
      do { a = five(25, 155, rng); } while (a === 90);
      list = [a];
      cands = [w(a, 'given'), w(Math.abs(90 - a), 'ninety')];
    } else {
      list = triAngles(rng).slice(0, 2);
      cands = [w(list[0] + list[1], 'given'), w(180 - list[0], 'one'), w(180 - list[1], 'one')];
    }
    x = 180 - sum(list);
    var parts = S.shuffle(list.map(known).concat({ deg: x, label: '?' }), rng);
    return {
      kind: 'line',
      show: { type: 'line', angles: parts.map(function (p) { return p.deg; }), labels: parts.map(function (p) { return p.label; }) },
      question: '?는 몇 도일까요?',
      answerText: deg(x),
      wrongs: wrongsOf(x, cands, rng, { first: 'given' }),
      explain: '직선이 이루는 각은 180°예요. ' + minus(180, list) + ' = ' + deg(x) + '예요.'
    };
  }

  function outExplain(total, list, inside, x) {
    return '안쪽 각은 ' + minus(total, list) + ' = ' + deg(inside) + ', 바깥쪽 각은 180° − ' + deg(inside) + ' = ' + deg(x) + '예요.';
  }

  function makeTriOut(rng) {
    return shapeProblem('triOut', rng, function () {
      var t;
      do { t = triAngles(rng); } while (t[2] === 90);
      var x = 180 - t[2];
      return {
        parts: [known(t[0]), known(t[1]), { deg: t[2], ext: true }],
        answer: x,
        cands: [w(t[2], 'inside'), w(180 - t[0], 'one'), w(180 - t[1], 'one'), w(Math.abs(t[0] - t[1]), 'one')],
        o: { first: 'inside', max: 175 },
        explain: outExplain(180, [t[0], t[1]], t[2], x)
      };
    });
  }

  function makeQuad(rng) {
    return shapeProblem('quad', rng, function () {
      var q = quadAngles(rng);
      var list = q.slice(0, 3);
      return {
        parts: list.map(known).concat({ deg: q[3], label: '?' }),
        answer: q[3],
        cands: [w(sum(list) - 180, 'half'), w(180 - q[3], 'half')].concat(list.map(function (v) { return w(v, 'given'); })),
        o: { max: 175 },
        explain: minus(360, list) + ' = ' + deg(q[3]) + '예요.'
      };
    });
  }

  function makeQuadTwo(rng) {
    return shapeProblem('quadTwo', rng, function () {
      var q = quadAngles(rng);
      var s = 360 - q[0] - q[1];
      return {
        parts: [known(q[0]), known(q[1]), { deg: q[2], label: '㉠' }, { deg: q[3], label: '㉡' }],
        question: '㉠과 ㉡의 크기의 합은 몇 도일까요?',
        answer: s,
        cands: [w(q[0] + q[1], 'given'), w(360 - q[0], 'one'), w(360 - q[1], 'one'), w(Math.abs(180 - q[0] - q[1]), 'tri'), w(s / 2, 'half')],
        o: { first: 'given', max: 340 },
        explain: minus(360, [q[0], q[1]]) + ' = ' + deg(s) + '예요.'
      };
    });
  }

  // 직각 표시가 하나나 둘. 직각에는 수를 적지 않는다
  function makeCorner(rng) {
    var two = coin(rng);
    return shapeProblem('corner', rng, function () {
      var a, b, x;
      do {
        a = five(50, 130, rng);
        b = two ? 90 : five(50, 130, rng);
        x = 270 - a - b;
      } while (x < 50 || x > 130 || x === 90 || a === 90 || (!two && b === 90));
      var right = { deg: 90, right: true };
      return {
        parts: [known(a), two ? { deg: 90, right: true } : known(b), right, { deg: x, label: '?' }],
        answer: x,
        cands: two ? [w(270 - a, 'miss'), w(a, 'given'), w(90, 'given')] : [w(360 - a - b, 'miss'), w(Math.abs(180 - a - b), 'tri'), w(a, 'given'), w(b, 'given')],
        o: { first: 'miss', max: 175 },
        explain: '직각은 90°예요. ' + minus(360, two ? [90, 90, a] : [90, a, b]) + ' = ' + deg(x) + '예요.'
      };
    });
  }

  function makeQuadOut(rng) {
    return shapeProblem('quadOut', rng, function () {
      var q;
      do { q = quadAngles(rng); } while (q[3] === 90);
      var list = q.slice(0, 3);
      var x = 180 - q[3];
      return {
        parts: list.map(known).concat({ deg: q[3], ext: true }),
        answer: x,
        cands: [w(q[3], 'inside')].concat(list.map(function (v) { return w(v, 'given'); })),
        o: { first: 'inside', max: 175 },
        explain: outExplain(360, list, q[3], x)
      };
    });
  }

  // 합이 맞는 묶음 하나와 맞지 않는 묶음 둘. 정답의 합이 놓일 자리(작은·가운데·큰)를 먼저 고른다
  function canProblem(kind, total, rng) {
    function set(s) { // 합이 s인 각 묶음 (10° 단위)
      for (;;) {
        var out = [];
        for (var i = 0; i < (total === 180 ? 2 : 3); i += 1) out.push(total === 180 ? ri(3, 10, rng) * 10 : ri(s === 180 ? 3 : 6, s === 180 ? 6 : 13, rng) * 10);
        var last = s - sum(out);
        if (last >= 30 && last <= 130) return out.concat(last);
      }
    }
    var off = pick([[[-20, -10]], [[-10, 10], [-20, 10], [-10, 20]], [[10, 20]]], rng);
    off = pick(off, rng);
    var sums = off.map(function (k) { return total + k; });
    if (total === 360 && off[0] < 0 && coin(rng)) sums[0] = 180;
    function text(list) { return list.map(deg).join(', '); }
    var right = set(total);
    return {
      kind: kind, column: true,
      question: (total === 180 ? '삼각형의 세 각' : '사각형의 네 각') + '이 될 수 있는 것은?',
      answerText: text(right),
      wrongs: sums.map(function (s) { return { token: text(set(s)), mistake: 'sum' }; }),
      explain: text(right) + '를 모두 더하면 ' + deg(total) + '예요.'
    };
  }

  // ───────── 힌트 ─────────

  var TRI = { given: '아는 각을 180°에서 빼요', one: '아는 각이 하나 더 있어요', full: '세 각을 모으면 직선이 돼요', half: '한 각이 아니라 두 각의 합이에요', etc: '세 각을 모으면 직선이 돼요' };
  var OUT = { inside: '물은 것은 바깥쪽 각이에요', etc: '안쪽 각부터 구해 봐요' };
  var NEAR0 = '한 변이 닿은 쪽의 0°부터 봐요';
  var HINTS = {
    read: { other: NEAR0, etc: '큰 눈금 한 칸은 10°예요' },
    five: { other: NEAR0, turn: '수가 어느 쪽으로 커지는지 봐요', etc: '두 수 사이의 가운데는 5°예요' },
    between: { end: '한 변이 0°에서 시작하지 않아요', start: '한 변이 0°에서 시작하지 않아요', etc: '같은 줄의 큰 수와 작은 수를 봐요' },
    name: { etc: '네모난 종이의 모서리를 대어 봐요' },
    clock: { etc: '시계의 숫자 한 칸은 30°예요' },
    guess: { side: '직각보다 큰지 작은지 먼저 봐요' },
    add: { minus: '두 각을 이어 붙이는 거예요', etc: '일의 자리부터 더해 봐요' },
    sub: { plus: '큰 각에서 작은 각을 덜어 내요', etc: '일의 자리부터 빼 봐요' },
    tri: TRI, triTwo: TRI,
    line: { etc: '직선이 이루는 각은 180°예요' },
    triOut: OUT, quadOut: OUT,
    triCan: { etc: '각을 모두 더해 봐요' }, quadCan: { etc: '각을 모두 더해 봐요' },
    quad: { given: '아는 각을 360°에서 빼요', etc: '사각형은 삼각형 2개로 나뉘어요' },
    quadTwo: { given: '아는 각을 360°에서 빼요', one: '아는 각이 하나 더 있어요', half: TRI.half, etc: '사각형은 삼각형 2개로 나뉘어요' },
    corner: { etc: '직각 표시가 있는 각도 빼요' }
  };

  function hintsOf(p) {
    var table = HINTS[p.kind];
    var out = {};
    (p.wrongs || []).forEach(function (x) {
      out[x.mistake] = table[x.mistake] || table.etc || (p.deg < 90 ? '직각의 반쯤인지 견줘 봐요' : '직각에서 얼마나 더 벌어졌을까요');
    });
    return out;
  }

  // 각 만들기(make)의 첫 힌트: got = 지금 벌린 각
  function submitHint(p, got) {
    if (got === 180 - p.target) return '한 변이 닿은 쪽의 0°부터 세요';
    return got < p.target ? '조금 더 벌려 봐요' : '조금 좁혀 봐요';
  }

  // 그림 누르기(wide·place)의 첫 힌트
  function tapHint(key) {
    if (key === KEYS.long) return '변의 길이 말고 벌어진 정도를 봐요';
    if (key === KEYS.center) return '각도기의 중심이 어디 있는지 봐요';
    if (key === KEYS.tilt) return '밑금이 한 변과 겹치는지 봐요';
    return '두 변이 벌어진 정도를 견줘 봐요';
  }

  // ───────── 문제와 한 판 ─────────

  var MAKERS = {
    wide: makeWide, place: makePlace, read: makeRead, five: makeFive, between: makeBetween,
    make: makeMake, name: makeName, clock: makeClock, guess: makeGuess, add: makeAdd, sub: makeSub,
    tri: makeTri, triTwo: makeTriTwo, line: makeLine, triOut: makeTriOut,
    triCan: function (rng) { return canProblem('triCan', 180, rng); },
    quad: makeQuad, quadTwo: makeQuadTwo, corner: makeCorner, quadOut: makeQuadOut,
    quadCan: function (rng) { return canProblem('quadCan', 360, rng); }
  };

  // given(선택): name { deg }
  function makeProblem(kind, rng, given) {
    if (!MAKERS[kind]) throw new Error('모르는 유형: ' + kind);
    return MAKERS[kind](rng, given);
  }

  function makeRound(lab, rng) {
    var kinds = {
      1: KINDS[1],
      2: ['make', pick(['name', 'clock'], rng), 'guess', 'add', 'sub'],
      3: ['tri', 'triTwo', 'line', pick(['triOut', 'triCan'], rng)],
      4: ['quad', 'quadTwo', 'corner', pick(['quadOut', 'quadCan'], rng)]
    }[lab];
    return kinds.map(function (kind) { return makeProblem(kind, rng); });
  }

  global.AnglePractice = {
    PREFIX: PREFIX, KINDS: KINDS, makeProblem: makeProblem, makeRound: makeRound,
    hintsOf: hintsOf, submitHint: submitHint, tapHint: tapHint
  };
})(typeof window !== 'undefined' ? window : globalThis);
