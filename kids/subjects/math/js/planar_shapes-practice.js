// 3-1 수학 2단원 평면도형: 연습 문제·보기·힌트 (PlanarPractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §10. 싣는 순서: shell → ladder → practice-tab → choice-slots → angles_concept-core → core → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, pic?, order?, column? }와 문제 위에 놓을 자료(show)
// show·pic = { type:'line', kind, left, right, tilt, marks? } | { type:'angle', deg, turn, names?, guide?, red? }
//          | { type:'shape', pts, rights?, ticks?, curved?, dim?, labels?, pairs? }
// 누르기: figs(그림들) 또는 dots(점들), 내고 확인하기: target(맞는 모양의 이름)
(function (global) {
  'use strict';

  var C = global.PlanarCore;
  var S = global.MathSlots;
  var ri = C.ri;
  var pick = C.pick;
  var coin = C.coin;
  var PREFIX = 'pl3';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름

  var KINDS = {
    1: ['name', 'pick', 'make', 'mean', 'segs'],
    2: ['angle', 'angleName', 'vertex', 'compare', 'pickRight', 'rights'],
    3: ['all', 'whyTri', 'rel', 'whySquare', 'dot', 'side', 'sum']
  };

  var LETTERS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ']; // 글자 이름이 모두 받침으로 끝나 을·이에요가 맞는다
  function letters(n, rng) { // 이어진 글자 n개를 자리를 섞어
    var from = ri(0, LETTERS.length - n, rng);
    return S.shuffle(LETTERS.slice(from, from + n), rng);
  }

  // ───────── 수 보기: 정답 자리(작은·가운데·큰 값)를 먼저 고르게 정하고 실수를 찾는다 ─────────

  function w(v, mistake) { return { v: v, mistake: mistake }; }
  // o: { unit, cands: 실제로 하는 실수, slips: 메움 간격들, min: 보기로 쓸 수 있는 가장 작은 수, first: 놓일 수 있으면 먼저 쓸 실수 }
  function numbers(answer, o, rng) {
    var seen = [answer];
    function fresh(x) {
      if (x.v < o.min || seen.indexOf(x.v) >= 0) return false;
      seen.push(x.v);
      return true;
    }
    var natural = o.cands.filter(fresh);
    var all = natural.concat(o.slips.map(function (k) { return w(answer + k, SLIP); }).filter(fresh));
    return S.bySlot(
      [S.pairs(natural, 2), S.pairs(all, 1), S.pairs(all, 0)],
      S.rankBy(function (x) { return x.v < answer; }), rng,
      { prefer: function (p) { return p[0].mistake === o.first || p[1].mistake === o.first; } }
    ).pair.map(function (x) { return { token: x.v + o.unit, mistake: x.mistake }; });
  }

  // ───────── 1관 선의 3총사 ─────────

  // 선은 넷: 'seg' 선분, 'line' 직선, 'lr' 왼쪽 점에서 시작하는 반직선, 'rl' 오른쪽 점에서 시작하는 반직선
  var LINES = ['seg', 'line', 'lr', 'rl'];
  function isRay(kind) { return kind === 'lr' || kind === 'rl'; }

  // swap: 선분과 직선은 두 점의 순서를 바꿔 불러도 같다
  function lineName(kind, L, R, swap) {
    if (kind === 'lr') return '반직선 ' + L + R;
    if (kind === 'rl') return '반직선 ' + R + L;
    return (kind === 'seg' ? '선분 ' : '직선 ') + (swap ? R + L : L + R);
  }
  function lineWhy(kind, L, R) {
    if (kind === 'seg') return '두 점을 곧게 이었고 양쪽에 끝이 있어서 ';
    if (kind === 'line') return '양쪽으로 끝없이 늘어나서 ';
    return '점 ' + (kind === 'lr' ? L : R) + '에서 시작해 점 ' + (kind === 'lr' ? R : L) + ' 쪽으로 끝없이 늘어나서 ';
  }

  // 답을 고르게 정하고 나머지 셋 가운데 둘을 고르게 뽑는다: 같은 보기 묶음에서는 어느 것이나 똑같이 답이 된다 (§10-3)
  function lineSet(rng, given) {
    var kind = (given && given.line) || pick(LINES, rng);
    var two = letters(2, rng);
    return {
      line: kind, L: two[0], R: two[1], swap: coin(rng),
      others: S.shuffle(LINES.filter(function (k) { return k !== kind; }), rng).slice(0, 2)
    };
  }
  function lineShow(s, tilt, marks) { return { type: 'line', kind: s.line, left: s.L, right: s.R, tilt: tilt, marks: marks }; }
  function lineProblem(kind, question, show, pic, s, rng) {
    var answer = lineName(s.line, s.L, s.R, s.swap);
    return {
      kind: kind, line: s.line, question: question, show: show, pic: pic,
      answerText: answer,
      wrongs: s.others.map(function (k) {
        return { token: lineName(k, s.L, s.R, coin(rng)), mistake: isRay(k) && isRay(s.line) ? 'start' : 'ends' };
      }),
      explain: lineWhy(s.line, s.L, s.R) + answer + '이에요.'
    };
  }

  function makeName(rng, given) {
    var s = lineSet(rng, given);
    var tilt = pick([0, 0, 12, -12, 20, -20], rng);
    return lineProblem('name', '이 선의 이름은?', lineShow(s, tilt, false), lineShow(s, tilt, true), s, rng);
  }

  function makeMean(rng, given) {
    var s = lineSet(rng, given);
    var two = coin(rng) ? [s.L, s.R] : [s.R, s.L];
    var question = {
      seg: '점 ' + two[0] + '과 점 ' + two[1] + '을 곧게 이은 선은?',
      line: '점 ' + two[0] + '과 점 ' + two[1] + '을 지나고 양쪽으로 끝없이 늘인 곧은 선은?',
      lr: '점 ' + s.L + '에서 시작해 점 ' + s.R + ' 쪽으로 끝없이 늘인 곧은 선은?',
      rl: '점 ' + s.R + '에서 시작해 점 ' + s.L + ' 쪽으로 끝없이 늘인 곧은 선은?'
    }[s.line];
    return lineProblem('mean', question, null, lineShow(s, 0, true), s, rng);
  }

  function makePick(rng, given) {
    var s = lineSet(rng, given);
    var name = lineName(s.line, s.L, s.R, s.swap);
    return {
      kind: 'pick', line: s.line,
      question: name + '을 눌러 봐요',
      figs: S.shuffle([s.line].concat(s.others), rng).map(function (k) {
        return { key: lineName(k, s.L, s.R), line: k, left: s.L, right: s.R };
      }),
      answerText: lineName(s.line, s.L, s.R),
      explain: lineWhy(s.line, s.L, s.R) + name + '이에요.'
    };
  }

  // 두 점을 이은 선분에서 시작해 늘인다. 처음 모양인 선분은 묻지 않는다
  function makeMake(rng, given) {
    var line = given && given.line && given.line !== 'seg' ? given.line : pick(['line', 'lr', 'rl'], rng);
    var two = letters(2, rng);
    var name = lineName(line, two[0], two[1], coin(rng));
    return {
      kind: 'make', line: line, left: two[0], right: two[1],
      question: name + '을 만들어 봐요',
      target: lineName(line, two[0], two[1]),
      answerText: name,
      explain: lineWhy(line, two[0], two[1]) + name + '이에요.'
    };
  }
  // 늘인 쪽 { left, right } → 선의 이름 (아무 쪽도 안 늘였으면 0)
  function builtName(p, ext) {
    if (!ext.left && !ext.right) return 0;
    return lineName(ext.left && ext.right ? 'line' : ext.right ? 'lr' : 'rl', p.left, p.right);
  }

  // 곧은 선과 굽은 선이 섞인 닫힌 도형
  function makeSegs(rng) {
    var c = ri(1, 2, rng);
    var n = ri(c + 3, 7, rng);
    var answer = n - c;
    var from = ri(0, 11, rng) * 30;
    var pts = [];
    var all = [];
    for (var i = 0; i < n; i += 1) {
      var a = (from + i * 360 / n + ri(-6, 6, rng)) * Math.PI / 180;
      var r = ri(88, 108, rng) / 100;
      pts.push([r * 1.25 * Math.cos(a), r * Math.sin(a)]);
      all.push(i);
    }
    var curved = S.shuffle(all, rng).slice(0, c);
    return {
      kind: 'segs',
      question: '선분은 모두 몇 개일까요?',
      show: { type: 'shape', pts: pts, curved: curved },
      pic: { type: 'shape', pts: pts, curved: curved, dim: true },
      answerText: answer + '개',
      wrongs: numbers(answer, { unit: '개', cands: [w(n, 'all'), w(c, 'curve')], slips: [-1, 1, -2, 2], min: 1, first: 'all' }, rng),
      explain: '곧은 선만 세면 ' + answer + '개예요. 굽은 선은 선분이 아니에요.'
    };
  }

  // ───────── 2관 각과 직각 ─────────

  function turn(rng) { return ri(0, 23, rng) * 15; }
  function less(rng) { return ri(8, 15, rng) * 5; } // 40~75
  function more(rng) { return ri(21, 28, rng) * 5; } // 105~140
  function notRight(rng) { return coin(rng) ? less(rng) : more(rng); }

  var BAD = { curve: '굽은 변', gap: '만나지 않는 변' };

  function makeAngle(rng) {
    var not = coin(rng);
    var bad = pick(['curve', 'gap'], rng);
    function fig(key, shape) { return { key: key, shape: shape, deg: notRight(rng), turn: turn(rng) }; }
    var figs = not
      ? [fig(BAD[bad], bad), fig('각', 'angle'), fig('다른 각', 'angle')]
      : [fig('각', 'angle'), fig(BAD.curve, 'curve'), fig(BAD.gap, 'gap')];
    return {
      kind: 'angle', not: not,
      question: not ? '각이 아닌 것을 눌러 봐요' : '각을 눌러 봐요',
      answerText: figs[0].key,
      figs: S.shuffle(figs, rng),
      explain: !not ? '한 점에서 그은 두 변이 모두 곧아서 각이에요.'
        : bad === 'curve' ? '한 변이 굽어서 각이 아니에요.' : '두 변이 한 점에서 만나지 않아서 각이 아니에요.'
    };
  }

  function angleName(side, mid, other, rng) { return '각 ' + (coin(rng) ? side + mid + other : other + mid + side); }

  function makeAngleName(rng) {
    var n = letters(3, rng); // [한 변 끝, 꼭짓점, 다른 변 끝]
    var show = { type: 'angle', deg: pick([notRight(rng), 90], rng), turn: turn(rng), names: n };
    var answer = angleName(n[0], n[1], n[2], rng);
    return {
      kind: 'angleName',
      question: '이 각의 이름은?',
      show: show,
      pic: { type: 'angle', deg: show.deg, turn: show.turn, names: n, red: true },
      answerText: answer,
      wrongs: [
        { token: angleName(n[1], n[0], n[2], rng), mistake: 'vertex' },
        { token: angleName(n[0], n[2], n[1], rng), mistake: 'vertex' }
      ],
      explain: '꼭짓점 ' + n[1] + '을 가운데에 읽어서 ' + answer + '이에요.'
    };
  }

  // 이어지지 않은 점 셋. 이름만 보고 꼭짓점이 될 점을 누른다
  var SPOTS = [[[60, 130], [160, 40], [260, 120]], [[70, 40], [250, 50], [140, 135]], [[60, 80], [200, 35], [250, 135]], [[70, 135], [110, 40], [260, 90]]];
  function makeVertex(rng) {
    var n = letters(3, rng);
    var at = S.shuffle(pick(SPOTS, rng), rng);
    return {
      kind: 'vertex',
      question: '각 ' + n.join('') + '의 꼭짓점을 눌러 봐요',
      dots: n.map(function (key, i) { return { key: key, at: at[i] }; }),
      answerText: n[1],
      explain: '이름의 가운데 글자인 점 ' + n[1] + '이 꼭짓점이에요.'
    };
  }

  var COMPARE = { less: '직각보다 작아요', right: '직각이에요', more: '직각보다 커요' };
  function makeCompare(rng) {
    var is = pick(['less', 'right', 'more'], rng);
    var deg = is === 'right' ? 90 : is === 'less' ? less(rng) : more(rng);
    var t = turn(rng);
    return {
      kind: 'compare',
      question: '이 각을 직각과 견주면?',
      show: { type: 'angle', deg: deg, turn: t },
      pic: { type: 'angle', deg: deg, turn: t, guide: true },
      answerText: COMPARE[is],
      wrongs: ['less', 'right', 'more'].filter(function (k) { return k !== is; }).map(function (k) { return { token: COMPARE[k], mistake: 'look' }; }),
      order: [COMPARE.less, COMPARE.right, COMPARE.more],
      explain: is === 'right' ? '종이의 모서리와 꼭 맞아서 직각이에요.' : '종이의 모서리보다 ' + (is === 'less' ? '좁아서 직각보다 작아요.' : '넓어서 직각보다 커요.')
    };
  }

  // 다른 두 각은 저마다 좁거나 넓다: 늘 하나씩이면 가운데 크기가 답이 된다
  function makePickRight(rng) {
    var a = notRight(rng);
    var b;
    do { b = notRight(rng); } while (Math.abs(a - b) < 10);
    return {
      kind: 'pickRight',
      question: '직각을 눌러 봐요',
      figs: S.shuffle([90, a, b], rng).map(function (d) {
        return { key: d === 90 ? '직각' : d + '°인 각', shape: 'angle', deg: d, turn: turn(rng), arm: ri(66, 92, rng) };
      }),
      answerText: '직각',
      explain: '종이의 모서리와 꼭 맞는 각이 직각이에요.'
    };
  }

  // 고른 모퉁이들(0부터) → 이름 (없으면 0)
  function cornerName(list) {
    return list.length ? '모퉁이 ' + list.slice().sort().map(function (i) { return i + 1; }).join('·') : 0;
  }
  function makeRights(rng) {
    var pts = C.make(pick(['rt', 'one', 'trap', 'house', 'cut', 'rect'], rng), rng);
    var corners = C.rightsOf(pts);
    return {
      kind: 'rights', pts: pts, corners: corners,
      question: '직각인 곳을 모두 눌러 봐요',
      target: cornerName(corners),
      answerText: cornerName(corners),
      explain: '직각은 모두 ' + corners.length + '개예요.'
    };
  }

  // ───────── 3관 도형 3총사 ─────────

  // 앞의 셋만 화면에 나온다. 나머지는 문항기록에 남는 이름이다
  var SHAPE = {
    rt: '직각삼각형', rect: '직사각형', square: '정사각형',
    tri: '직각 없는 삼각형', para: '기울어진 사각형', rhombus: '네 변만 같은 사각형', trap: '직각이 둘인 사각형', one: '직각이 하나인 사각형'
  };
  var MIX = { rt: ['tri', 'tri', 'trap', 'one'], rect: ['para', 'trap', 'rhombus', 'one'], square: ['rect', 'rhombus', 'trap', 'rect'] };

  // 여섯 도형 가운데 둘이나 셋이 맞다. 직사각형을 찾을 때는 정사각형도 골라야 한다
  function makeAll(rng) {
    var goal = pick(['rt', 'rect', 'square'], rng);
    var right = goal === 'rect' ? ['rect', 'square'] : [goal, goal];
    if (coin(rng)) right.push(goal);
    var slant = ri(0, right.length - 1, rng); // 맞는 도형 가운데 하나는 꼭 비스듬하게, 하나는 꼭 반듯하게
    var count = {};
    function any() { return coin(rng) ? C.slope(rng) : C.straight(rng); }
    function fig(name, ok, deg) {
      count[name] = (count[name] || 0) + 1;
      return { key: SHAPE[name] + ' ' + count[name], name: name, ok: ok, slant: deg % 90 !== 0, pts: C.make(name, rng, deg), size: 0.8 + ri(0, 2, rng) / 10 };
    }
    var figs = right.map(function (name, i) {
      return fig(name, true, i === slant ? C.slope(rng) : i === (slant + 1) % right.length ? C.straight(rng) : any());
    }).concat(MIX[goal].slice(0, 6 - right.length).map(function (name) { return fig(name, false, any()); }));
    figs = S.shuffle(figs, rng);
    var keys = figs.filter(function (f) { return f.ok; }).map(function (f) { return f.key; });
    return {
      kind: 'all', goal: goal, figs: figs,
      question: SHAPE[goal] + '을 모두 눌러 봐요',
      target: keys.join('·'),
      answerText: keys.join('·'),
      explain: {
        rt: '한 각이 직각인 삼각형은 모두 ' + keys.length + '개예요.',
        rect: '네 각이 모두 직각인 사각형은 ' + keys.length + '개예요. 정사각형도 직사각형이에요.',
        square: '네 각이 모두 직각이고 네 변의 길이가 같은 사각형은 ' + keys.length + '개예요.'
      }[goal]
    };
  }
  // 고른 도형들 → 이름 (차례는 그림의 차례, 없으면 0)
  function figNames(p, on) {
    var list = p.figs.filter(function (f) { return on.indexOf(f.key) >= 0; }).map(function (f) { return f.key; });
    return list.length ? list.join('·') : 0;
  }

  // 까닭까지 고르는 문제: 세 까닭이 저마다 셋에 하나씩 답이 되고, 한 도형에 맞는 까닭은 하나뿐이다
  // look: 이 까닭을 고르거나 놓쳤을 때 살필 것
  var WHY = {
    whyTri: {
      question: '이 도형은 직각삼각형일까요?',
      text: { yes: '네, 한 각이 직각이에요', right: '아니요, 직각이 없어요', side: '아니요, 변이 3개가 아니에요' },
      from: { yes: ['rt'], right: ['tri'], side: ['trap', 'one', 'rect'] },
      why: { yes: '변이 3개이고 한 각이 직각이에요.', right: '변은 3개지만 직각이 없어요.', side: '직각이 있지만 변이 4개예요.' },
      look: 'side', otherwise: 'right'
    },
    rel: {
      question: '이 도형에 알맞은 말은?',
      text: { rect: '직사각형이지만 정사각형은 아니에요', square: '직사각형이면서 정사각형이에요', right: '직사각형이 아니에요' },
      from: { rect: ['rect'], square: ['square'], right: ['para', 'trap', 'rhombus'] },
      why: { rect: '네 각이 모두 직각이지만 길이가 다른 변이 있어요.', square: '네 각이 모두 직각이고 네 변의 길이도 모두 같아요.', right: '직각이 아닌 각이 있어요.' },
      look: 'right', otherwise: 'len'
    },
    whySquare: {
      question: '이 도형은 정사각형일까요?',
      text: { yes: '네, 네 각이 직각이고 네 변이 같아요', len: '아니요, 네 변의 길이가 같지 않아요', right: '아니요, 네 각이 직각이 아니에요' },
      from: { yes: ['square'], len: ['rect'], right: ['rhombus'] },
      why: { yes: '네 각이 모두 직각이고 네 변의 길이도 모두 같아요.', len: '네 각은 직각이지만 길이가 다른 변이 있어요.', right: '네 변의 길이는 같지만 네 각이 직각이 아니에요.' },
      look: 'right', otherwise: 'len'
    }
  };
  function makeWhy(kind) {
    return function (rng) {
      var t = WHY[kind];
      var keys = Object.keys(t.text);
      var is = pick(keys, rng);
      var pts = C.make(pick(t.from[is], rng), rng);
      return {
        kind: kind,
        question: t.question,
        show: { type: 'shape', pts: pts },
        pic: { type: 'shape', pts: pts, rights: C.rightsOf(pts), ticks: kind !== 'whyTri' },
        answerText: t.text[is],
        wrongs: keys.filter(function (k) { return k !== is; }).map(function (k) {
          return { token: t.text[k], mistake: is === t.look || k === t.look ? t.look : t.otherwise };
        }),
        column: true,
        explain: t.why[is]
      };
    };
  }

  function makeDot(rng) {
    var rect = coin(rng);
    var d = C.dots(rect, rng);
    var list = [{ key: '맞는 점', at: d.answer }].concat(d.others.map(function (at, i) { return { key: '다른 점 ' + (i + 1), at: at }; }));
    return {
      kind: 'dot', rect: rect, given: d.given,
      question: (rect ? '직사각형' : '직각삼각형') + '이 되게 점을 하나 골라 봐요',
      dots: S.shuffle(list, rng),
      answerText: '맞는 점',
      explain: rect ? '이 점과 이으면 네 각이 모두 직각인 사각형이 돼요.' : '이 점과 이으면 한 각이 직각인 삼각형이 돼요.'
    };
  }

  function box(a, b, rng) { return C.spin([[0, 0], [a, 0], [a, b], [0, b]], pick([0, 0, 90, 20, -20], rng)); }
  function twoLengths(rng) { // 긴 변과 짧은 변: 눈으로 보아도 다르고 너무 길쭉하지 않게
    var a, b;
    do { a = ri(5, 12, rng); b = ri(2, 8, rng); } while (a < 1.4 * b || a > 3 * b);
    return [a, b];
  }
  function cm(v) { return v + 'cm'; }

  // 이웃한 두 변에 길이를 적고, 그 가운데 하나와 마주 보는 변을 묻는다
  function makeSide(rng) {
    var t = twoLengths(rng);
    var pts = box(t[0], t[1], rng);
    var long = coin(rng);
    var answer = long ? t[0] : t[1];
    var other = long ? t[1] : t[0];
    var labels = [cm(t[0]), cm(t[1]), long ? '?' : '', long ? '' : '?'];
    return {
      kind: 'side',
      question: '직사각형이에요. ?는 몇 cm일까요?',
      show: { type: 'shape', pts: pts, labels: labels },
      pic: { type: 'shape', pts: pts, labels: labels, pairs: true },
      answerText: cm(answer),
      wrongs: numbers(answer, {
        unit: 'cm', min: 2, first: 'other', slips: [-1, 1, -2, 2],
        cands: [w(other, 'other'), w(answer + other, 'plus'), w(Math.abs(answer - other), 'etc')]
      }, rng),
      explain: '직사각형은 마주 보는 두 변의 길이가 같아서 ' + cm(answer) + '예요.'
    };
  }

  function makeSum(rng) {
    var square = coin(rng);
    var one = ri(3, 9, rng);
    var t = square ? [one, one] : twoLengths(rng);
    var a = t[0];
    var b = t[1];
    var answer = 2 * (a + b);
    var pts = box(a, b, rng);
    return {
      kind: 'sum', square: square,
      question: (square ? '정사각형' : '직사각형') + '이에요. 네 변의 길이를 모두 더하면 몇 cm일까요?',
      show: { type: 'shape', pts: pts, labels: [cm(a), square ? '' : cm(b), '', ''] },
      pic: { type: 'shape', pts: pts, labels: [cm(a), cm(b), cm(a), cm(b)], pairs: !square },
      answerText: cm(answer),
      wrongs: numbers(answer, {
        unit: 'cm', min: 2, first: 'two', slips: [-2, 2, 4],
        cands: square
          ? [w(2 * a, 'two'), w(3 * a, 'two'), w(answer + 4, 'etc'), w(answer - 4, 'etc'), w(a + 4, 'etc')]
          : [w(a + b, 'two'), w(2 * a + b, 'two'), w(a + 2 * b, 'two'), w(4 * a, 'same'), w(4 * b, 'same')]
      }, rng),
      explain: [a, b, a, b].join(' + ') + ' = ' + answer + ([2, 4].indexOf(answer % 10) >= 0 ? '라서 ' : '이라서 ') + cm(answer) + '예요.'
    };
  }

  // ───────── 힌트 ─────────

  var LINE_HINT = { start: '시작점이 어느 점인지 봐요', etc: '끝없이 늘어난 쪽이 있는지 봐요' };
  var PAPER = '네모난 종이의 모서리를 대어 봐요';
  var FOUR = { right: '네 각이 모두 직각인지 봐요', etc: '네 변의 길이를 견줘 봐요' };
  var HINTS = {
    name: LINE_HINT, mean: LINE_HINT,
    segs: { all: '굽은 선은 선분이 아니에요', curve: '곧은 선을 세어 봐요', etc: '센 곳을 손으로 짚으며 세어 봐요' },
    angleName: { etc: '꼭짓점을 가운데에 읽어요' },
    compare: { etc: PAPER },
    whyTri: { side: '변이 몇 개인지 세어 봐요', etc: '직각이 있는지 찾아봐요' },
    rel: FOUR, whySquare: FOUR,
    side: { plus: '한 변의 길이만 물었어요', etc: '마주 보는 변을 찾아봐요' },
    sum: { two: '빠뜨린 변이 있어요', same: '가로와 세로의 길이가 달라요', etc: '네 변을 하나씩 더해 봐요' }
  };

  function hintsOf(p) {
    var table = HINTS[p.kind] || {};
    var out = {};
    (p.wrongs || []).forEach(function (x) { out[x.mistake] = table[x.mistake] || table.etc; });
    return out;
  }

  // 그림·점 누르기의 첫 힌트: key = 누른 것
  function tapHint(p, key) {
    if (p.kind === 'pick') return isRay(p.line) && key.indexOf('반직선') === 0 ? LINE_HINT.start : LINE_HINT.etc;
    if (p.kind === 'angle') return p.not ? '각이 아닌 것을 찾고 있어요' : key === BAD.curve ? '변이 곧은지 봐요' : '두 변이 한 점에서 만나는지 봐요';
    if (p.kind === 'vertex') return '각의 이름에서 가운데 글자를 봐요';
    if (p.kind === 'dot') return p.rect ? '네 각이 모두 직각이 되는지 봐요' : '이었을 때 직각이 생기는지 봐요';
    return PAPER;
  }

  // 내고 확인하기의 첫 힌트: got = 낸 모양의 이름(builtName·cornerName·figNames)
  function submitHint(p, got) {
    if (p.kind === 'make') {
      if (p.line === 'line') return '직선은 시작점이 없어요';
      return got.indexOf('직선') === 0 ? '반직선은 시작점이 있어요' : '먼저 읽은 점이 시작점이에요';
    }
    if (p.kind === 'rights') {
      var bad = got.replace('모퉁이 ', '').split('·').some(function (t) { return p.corners.indexOf(Number(t) - 1) < 0; });
      return bad ? '직각이 아닌 곳도 눌렀어요' : '누른 곳은 맞아요. 더 있어요';
    }
    var chosen = got.split('·');
    var extra = p.figs.filter(function (f) { return !f.ok && chosen.indexOf(f.key) >= 0; })[0];
    if (extra) {
      if (p.goal === 'square' && extra.name === 'rect') return '네 변의 길이도 견줘 봐요';
      if (p.goal === 'rt' && extra.pts.length !== 3) return '변이 몇 개인지도 세어 봐요';
      return '직각이 맞는지 하나씩 봐요';
    }
    var left = p.figs.filter(function (f) { return f.ok && chosen.indexOf(f.key) < 0; });
    if (left.some(function (f) { return p.goal === 'rect' && f.name === 'square'; })) return '네 각이 모두 직각인 것을 봐요';
    return left.some(function (f) { return f.slant; }) ? '기울어진 도형도 살펴봐요' : '누른 것은 맞아요. 더 있어요';
  }

  // ───────── 문제와 한 판 ─────────

  var MAKERS = {
    name: makeName, pick: makePick, make: makeMake, mean: makeMean, segs: makeSegs,
    angle: makeAngle, angleName: makeAngleName, vertex: makeVertex, compare: makeCompare, pickRight: makePickRight, rights: makeRights,
    all: makeAll, whyTri: makeWhy('whyTri'), rel: makeWhy('rel'), whySquare: makeWhy('whySquare'), dot: makeDot, side: makeSide, sum: makeSum
  };

  // given(선택): name·pick·make·mean { line }
  function makeProblem(kind, rng, given) {
    if (!MAKERS[kind]) throw new Error('모르는 유형: ' + kind);
    return MAKERS[kind](rng, given);
  }

  function makeRound(lab, rng) {
    var kinds = {
      1: KINDS[1],
      2: ['angle', 'angleName', 'vertex', pick(['compare', 'pickRight'], rng), 'rights'],
      3: ['all', 'whyTri', pick(['rel', 'whySquare'], rng), 'dot', pick(['side', 'sum'], rng)]
    }[lab];
    var lines = S.shuffle(LINES, rng); // 한 판의 선 문제는 서로 다른 선을 묻는다
    return kinds.map(function (kind, i) { return makeProblem(kind, rng, { line: lines[i % 4] }); });
  }

  global.PlanarPractice = {
    PREFIX: PREFIX, KINDS: KINDS, makeProblem: makeProblem, makeRound: makeRound,
    hintsOf: hintsOf, submitHint: submitHint, tapHint: tapHint,
    builtName: builtName, cornerName: cornerName, figNames: figNames
  };
})(typeof window !== 'undefined' ? window : globalThis);
