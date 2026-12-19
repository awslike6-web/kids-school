// 4-1 수학 4단원 평면도형의 이동: 연습 문제·보기·힌트 (MovePractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §11. 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, pic?, column? }와 문제 위에 놓을 자료(show)
// show·pic = { type:'scene', cols, rows, home:{pts,x,y}, dx, dy, link? } | { type:'points', from, dx, dy, path? }
//          | { type:'pair', before, after, mirror?, top? } | { type:'row', tiles, big? } | { type:'card', text, op? }
// 누르기: figs(그림들)·dots(점들)·turns(무늬), 내고 확인하기: target(낸 모양의 이름)
// 교육과정에 맞춰 꼭짓점으로 설명하지 않고, 한 문제에 움직임은 한 가지만 쓴다 (§11-1)
(function (global) {
  'use strict';

  var C = global.MoveCore;
  var S = global.MathSlots;
  var PREFIX = 'mv4';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름

  var KINDS = {
    1: ['point', 'pointSay', 'slide', 'howfar', 'slid', 'back'],
    2: ['flip', 'flipDraw', 'flipName', 'flipBack', 'flipCard'],
    3: ['turn', 'turnDraw', 'turnName', 'mix', 'turnBack', 'sameTurn', 'turnCard'],
    4: ['next', 'rule', 'odd', 'fill']
  };

  function rnd(rng) { return (typeof rng === 'function' ? rng : Math.random)(); }
  function ri(min, max, rng) { return min + Math.floor(rnd(rng) * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function coin(rng) { return ri(0, 1, rng) === 1; }
  // 답을 뺀 나머지에서 둘을 고르게: 같은 보기 묶음에서는 어느 것이나 똑같이 답이 된다 (§11-4)
  function twoOthers(list, answer, rng) { return S.shuffle(list.filter(function (x) { return x !== answer; }), rng).slice(0, 2); }

  // 도형 하나: 여덟 모습 가운데 하나로 놓는다. 한 판에서는 서로 다른 도형을 쓴다(given.shape)
  function shape(rng, given) {
    return C.facing(C.SHAPES[(given && given.shape) || pick(Object.keys(C.SHAPES), rng)], ri(0, 7, rng));
  }

  // ───────── 1관 밀기 ─────────

  function across(dx) { return dx > 0 ? '오른쪽' : '왼쪽'; }
  function down(dy) { return dy > 0 ? '아래쪽' : '위쪽'; }
  function say(dx, dy, unit, swap) {
    var two = [across(dx) + '으로 ' + Math.abs(dx) + unit, down(dy) + '으로 ' + Math.abs(dy) + unit];
    return (swap ? two.reverse() : two).join(', ');
  }
  // 옮긴 만큼의 이름 (안 옮겼으면 0)
  function moveName(dx, dy) {
    var out = [];
    if (dx) out.push(across(dx) + ' ' + Math.abs(dx) + '칸');
    if (dy) out.push(down(dy) + ' ' + Math.abs(dy) + '칸');
    return out.length ? out.join('·') : 0;
  }

  var GX = 7; // 모눈점 8×7
  var GY = 6;
  function slipOf(v, rng) { return pick([v - 1, v + 1, -v].filter(Boolean), rng); }
  function wrongWay(v, w) { return v * w < 0; }

  // 맞는 가로·틀린 가로와 맞는 세로·틀린 세로를 짝지은 네 자리 (직사각형의 네 모서리)
  function fourSpots(rng) {
    for (;;) {
      var from = [ri(0, GX, rng), ri(0, GY, rng)];
      var dx = ri(2, 5, rng) * pick([1, -1], rng);
      var dy = ri(2, 4, rng) * pick([1, -1], rng);
      var xs = [dx, slipOf(dx, rng)];
      var ys = [dy, slipOf(dy, rng)];
      var ok = Math.abs(dx) !== Math.abs(dy) && xs.every(function (x) { return from[0] + x >= 0 && from[0] + x <= GX; }) &&
        ys.every(function (y) { return from[1] + y >= 0 && from[1] + y <= GY; });
      if (ok) return { from: from, dx: dx, dy: dy, spots: [[dx, dy], [xs[1], dy], [dx, ys[1]], [xs[1], ys[1]]] };
    }
  }
  function spotMistake(f, s) { return wrongWay(f.dx, s[0]) || wrongWay(f.dy, s[1]) ? 'dir' : 'step'; }

  function makePoint(rng) {
    var f = fourSpots(rng);
    var cm = ri(1, 3, rng) === 1;
    var text = say(f.dx, f.dy, cm ? 'cm' : '칸', coin(rng));
    return {
      kind: 'point', from: f.from, dx: f.dx, dy: f.dy,
      question: (cm ? '모눈 한 칸은 1cm예요. ' : '') + '점을 ' + text + ' 옮긴 자리를 눌러 봐요',
      dots: S.shuffle(f.spots, rng).map(function (s) {
        return { key: moveName(s[0], s[1]), at: [f.from[0] + s[0], f.from[1] + s[1]], mistake: spotMistake(f, s) };
      }),
      answerText: moveName(f.dx, f.dy),
      explain: text + ' 간 자리예요.'
    };
  }

  function makePointSay(rng) {
    var f = fourSpots(rng);
    var swap = coin(rng);
    var answer = say(f.dx, f.dy, '칸', swap);
    return {
      kind: 'pointSay',
      question: '점 ㄱ을 어떻게 옮기면 점 ㄴ이 될까요?',
      show: { type: 'points', from: f.from, dx: f.dx, dy: f.dy },
      pic: { type: 'points', from: f.from, dx: f.dx, dy: f.dy, path: true },
      answerText: answer,
      wrongs: S.shuffle(f.spots.slice(1), rng).slice(0, 2).map(function (s) { return { token: say(s[0], s[1], '칸', swap), mistake: spotMistake(f, s) }; }),
      column: true,
      explain: '점 ㄱ을 ' + answer + ' 옮기면 점 ㄴ이 돼요.'
    };
  }

  // 판 안에 처음 자리와 나중 자리가 모두 들어가게
  function placed(pts, dx, dy, cols, rows, rng) {
    var b = C.bounds(pts);
    return { pts: pts, x: ri(Math.max(0, -dx), cols - b.w - Math.max(0, dx), rng), y: ri(Math.max(0, -dy), rows - b.h - Math.max(0, dy), rng) };
  }

  function makeSlide(rng, given) {
    var dx = ri(2, 5, rng) * pick([1, -1], rng);
    var dy = ri(1, 3, rng) * pick([1, -1], rng);
    var text = say(dx, dy, '칸', coin(rng));
    return {
      kind: 'slide', cols: 10, rows: 8, dx: dx, dy: dy,
      home: placed(shape(rng, given), dx, dy, 10, 8, rng),
      question: '도형을 ' + text + ' 밀어 봐요',
      target: moveName(dx, dy),
      answerText: moveName(dx, dy),
      explain: text + ' 밀면 돼요. 모양과 크기는 그대로예요.'
    };
  }

  function w(v, mistake) { return { v: v, mistake: mistake }; }

  // 두 도형이 겹치지 않게 민다. 사이의 빈칸만 세면 도형의 폭만큼 모자란다
  function makeHowfar(rng, given) {
    var pts = shape(rng, given);
    var flat = coin(rng);
    var size = flat ? C.bounds(pts).w : C.bounds(pts).h;
    var n = ri(size + 1, (flat ? 11 : 9) - size, rng);
    var dx = flat ? n * pick([1, -1], rng) : 0;
    var dy = flat ? 0 : n * pick([1, -1], rng);
    var rows = flat ? 6 : 9;
    var home = placed(pts, dx, dy, 11, rows, rng);
    var seen = [n];
    function fresh(x) { if (x.v < 1 || seen.indexOf(x.v) >= 0) return false; seen.push(x.v); return true; }
    var natural = [w(n - size, 'gap'), w(n + 1, 'start'), w(n + size, 'far')].filter(fresh);
    var all = natural.concat([w(n - 1, SLIP), w(n + 1, SLIP), w(n - 2, SLIP)].filter(fresh));
    var two = S.bySlot([S.pairs(natural, 2), S.pairs(all, 1), S.pairs(all, 0)], S.rankBy(function (x) { return x.v < n; }), rng,
      { prefer: function (p) { return p[0].mistake === 'gap' || p[1].mistake === 'gap'; } }).pair;
    var way = flat ? across(dx) : down(dy);
    return {
      kind: 'howfar',
      question: '도형을 ' + way + '으로 몇 칸 밀었을까요?',
      show: { type: 'scene', cols: 11, rows: rows, home: home, dx: dx, dy: dy },
      pic: { type: 'scene', cols: 11, rows: rows, home: home, dx: dx, dy: dy, link: true },
      answerText: n + '칸',
      wrongs: two.map(function (x) { return { token: x.v + '칸', mistake: x.mistake }; }),
      explain: '같은 변끼리 세면 ' + way + '으로 ' + n + '칸이에요.'
    };
  }

  // 그림 보기의 이름. 화면에는 나오지 않고 문항기록에 남는다
  var LOOK = { id: '그대로인 모양', lr: '좌우가 바뀐 모양', tb: '위아래가 바뀐 모양', r90: '오른쪽으로 누운 모양', r180: '거꾸로 선 모양', r270: '왼쪽으로 누운 모양' };
  function figsOf(base, ops, rng) {
    return S.shuffle(ops, rng).map(function (op) { return { key: LOOK[op], op: op, pts: C.apply(base, op) }; });
  }

  function makeSlid(rng, given) {
    var base = shape(rng, given);
    return {
      kind: 'slid', base: base, label: '처음',
      question: '처음 도형을 밀어서 생긴 도형을 눌러 봐요',
      figs: figsOf(base, ['id'].concat(S.shuffle(['lr', 'tb', 'r90', 'r180', 'r270'], rng).slice(0, 2)), rng),
      answerText: LOOK.id,
      explain: '밀면 자리만 바뀌고 모양과 방향은 그대로예요.'
    };
  }

  function makeBack(rng, given) {
    var dx = ri(2, 5, rng) * pick([1, -1], rng);
    var dy = ri(1, 3, rng) * pick([1, -1], rng);
    var swap = coin(rng);
    var answer = say(-dx, -dy, '칸', swap);
    return {
      kind: 'back',
      question: '도형을 ' + say(dx, dy, '칸', swap) + ' 밀었어요. 처음 자리로 돌아가려면?',
      pic: { type: 'scene', cols: 10, rows: 8, home: placed(shape(rng, given), dx, dy, 10, 8, rng), dx: dx, dy: dy },
      answerText: answer,
      wrongs: S.shuffle([[dx, dy], [-dx, dy], [dx, -dy]], rng).slice(0, 2).map(function (s) { return { token: say(s[0], s[1], '칸', swap), mistake: 'dir' }; }),
      column: true,
      explain: '온 길을 거꾸로 ' + answer + ' 밀면 처음 자리예요.'
    };
  }

  // ───────── 2관 뒤집기 ─────────

  function side(op, rng) { return pick(op === 'lr' ? ['오른쪽', '왼쪽'] : ['위쪽', '아래쪽'], rng); }
  var CHANGED = { lr: '왼쪽과 오른쪽이 서로 바뀌어요.', tb: '위쪽과 아래쪽이 서로 바뀌어요.' };
  var ONCE = ['lr', 'tb', 'id'];

  // 답이 셋에 하나씩: 좌우, 위아래, 그대로(두 번 뒤집기)
  function flipAsk(rng) {
    var is = pick(ONCE, rng);
    var op = is === 'id' ? pick(['lr', 'tb'], rng) : is;
    return { is: is, op: op, side: side(op, rng), how: is === 'id' ? '으로 두 번 ' : '으로 ' };
  }
  function makeFlip(rng, given) {
    var a = flipAsk(rng);
    var base = shape(rng, given);
    return {
      kind: 'flip', base: base, label: '처음', is: a.is, op: a.op,
      question: a.side + a.how + '뒤집은 모양을 눌러 봐요',
      figs: figsOf(base, ONCE, rng),
      answerText: LOOK[a.is],
      explain: a.is === 'id' ? '같은 쪽으로 두 번 뒤집으면 처음 모양이 돼요.' : a.side + '으로 뒤집으면 ' + CHANGED[a.op]
    };
  }
  function makeFlipBack(rng, given) {
    var a = flipAsk(rng);
    var base = shape(rng, given);
    return {
      kind: 'flipBack', base: base, label: '나중', is: a.is, op: a.op,
      question: a.side + a.how + '뒤집었더니 이 모양이 되었어요. 처음 모양을 눌러 봐요',
      figs: figsOf(base, ONCE, rng),
      answerText: LOOK[a.is],
      explain: a.is === 'id' ? '같은 쪽으로 두 번 뒤집으면 처음 모양이 돼요.' : '한 번 더 뒤집으면 처음 모양으로 돌아와요.'
    };
  }

  // 칠한 칸들(0부터) → 이름 (없으면 0)
  function cellName(list) {
    return list.length ? '칸 ' + list.slice().sort(function (a, b) { return a - b; }).map(function (i) { return i + 1; }).join('·') : 0;
  }
  function drawing(kind, question, op, explain, more, rng) {
    var cells = C.moveCells(C.moveCells(pick(C.CELLS, rng), coin(rng) ? 'lr' : 'id'), C.quarter(ri(0, 3, rng)));
    var goal = C.moveCells(cells, op);
    var p = { kind: kind, cells: cells, op: op, goal: goal, question: question, target: cellName(goal), answerText: cellName(goal), explain: explain };
    Object.keys(more).forEach(function (k) { p[k] = more[k]; });
    return p;
  }
  function makeFlipDraw(rng) {
    var op = pick(['lr', 'tb'], rng);
    var to = side(op, rng);
    return drawing('flipDraw', to + '으로 뒤집은 모양을 칠해 봐요', op, '거울에 비친 것처럼 ' + CHANGED[op], { mirror: to }, rng);
  }

  // 처음과 나중을 보고 이름 고르기 (flipName · turnName · mix)
  function naming(kind, names, answer, others, base, mistakeOf, why, pic) {
    var after = C.apply(base, answer);
    return {
      kind: kind, is: answer,
      question: '처음 도형을 어떻게 움직였을까요?',
      show: { type: 'pair', before: base, after: after },
      pic: pic ? { type: 'pair', before: base, after: after, mirror: pic.mirror, top: pic.top } : null,
      answerText: names[answer],
      wrongs: others.map(function (op) { return { token: names[op], mistake: mistakeOf(op) }; }),
      column: true,
      explain: why
    };
  }
  function makeFlipName(rng, given) {
    var is = pick(ONCE, rng);
    var names = { lr: side('lr', rng) + '으로 뒤집기', tb: side('tb', rng) + '으로 뒤집기', id: side('lr', rng) + '으로 밀기' };
    return naming('flipName', names, is, ONCE.filter(function (x) { return x !== is; }), shape(rng, given), function () { return 'look'; },
      is === 'id' ? '모양과 방향이 그대로라서 밀기예요.' : names[is].replace('뒤집기', '뒤집으면 ') + CHANGED[is],
      { mirror: is === 'id' ? '' : names[is].replace('으로 뒤집기', '') });
  }

  // 전자시계 숫자 카드. 실수: 차례를 잘못 앎, 숫자 모양을 안 바꿈, 둘 다
  function ye(text) { return text + ('2459'.indexOf(text.slice(-1)) >= 0 ? '예요.' : '이에요.'); }
  function cardProblem(kind, swap, back, question, why, op, rng) {
    var text, list;
    do {
      text = S.shuffle(Object.keys(swap), rng).slice(0, 3).join('');
      list = [w(C.card(text, swap, back), 'ok'), w(C.card(text, swap, !back), 'order'), w(C.card(text, null, back), 'digit'), w(C.card(text, null, !back), 'both')];
    } while (list.some(function (x, i) { return x.v[0] === '0' || list.some(function (y, k) { return k < i && x.v === y.v; }); }));
    return {
      kind: kind, question: question,
      show: { type: 'card', text: text },
      pic: { type: 'card', text: text, op: op },
      sample: text.split('').filter(function (d) { return swap[d] !== d; })[0],
      answerText: list[0].v,
      wrongs: S.shuffle(list.slice(1), rng).slice(0, 2).map(function (x) { return { token: x.v, mistake: x.mistake }; }),
      explain: why + ' ' + ye(list[0].v)
    };
  }
  function makeFlipCard(rng) {
    var op = pick(['lr', 'tb'], rng);
    var to = side(op, rng);
    return cardProblem('flipCard', C.FLIP, op === 'lr', '수 카드를 ' + to + '으로 뒤집으면 어떤 수가 될까요?',
      '2와 5가 서로 바뀌고, 숫자의 차례는 ' + (op === 'lr' ? '거꾸로 돼요.' : '그대로예요.'), to, rng);
  }

  // ───────── 3관 돌리기 ─────────
  // q = 시계 방향으로 90°씩 돌린 횟수(0~3, 0은 한 바퀴)

  var QS = [0, 1, 2, 3];
  function degrees(q, cw) { return (cw ? q || 4 : 4 - q) * 90; }
  function around(q, cw) { return '시계 ' + (cw ? '' : '반대 ') + '방향으로 ' + degrees(q, cw) + '°만큼 '; }
  var WENT = ['한 바퀴를 돌아서 처음 모양 그대로예요.', '위쪽이 오른쪽으로 가요.', '위쪽이 아래쪽으로 가요.', '위쪽이 왼쪽으로 가요.'];

  function makeTurn(rng, given) {
    var q = pick(QS, rng);
    var base = shape(rng, given);
    var how = around(q, coin(rng));
    return {
      kind: 'turn', base: base, label: '처음', q: q,
      question: how + '돌린 모양을 눌러 봐요',
      figs: figsOf(base, [q].concat(twoOthers(QS, q, rng)).map(C.quarter), rng),
      answerText: LOOK[C.quarter(q)],
      explain: how + '돌리면 ' + WENT[q]
    };
  }
  function makeTurnBack(rng, given) {
    var q = pick(QS, rng);
    var base = shape(rng, given); // 돌린 뒤의 모양
    var is = (4 - q) % 4;
    return {
      kind: 'turnBack', base: base, label: '나중', q: q,
      question: around(q, coin(rng)) + '돌렸더니 이 모양이 되었어요. 처음 모양을 눌러 봐요',
      figs: figsOf(base, [is].concat(twoOthers(QS, is, rng)).map(C.quarter), rng),
      answerText: LOOK[C.quarter(is)],
      explain: q ? '반대 방향으로 같은 각도만큼 돌리면 처음 모양이에요.' : WENT[0]
    };
  }
  function makeTurnDraw(rng) {
    var q = ri(1, 3, rng);
    var cw = coin(rng);
    return drawing('turnDraw', around(q, cw) + '돌린 모양을 칠해 봐요', C.quarter(q), around(q, cw) + '돌리면 ' + WENT[q], { q: q, cw: cw, deg: degrees(q, cw) }, rng);
  }
  function makeTurnName(rng, given) {
    var q = pick(QS, rng);
    var names = {};
    QS.forEach(function (k) { names[C.quarter(k)] = around(k, coin(rng)) + '돌리기'; });
    return naming('turnName', names, C.quarter(q), twoOthers(QS, q, rng).map(C.quarter), shape(rng, given),
      function (op) { return q % 2 && op === C.quarter(4 - q) ? 'dir' : 'deg'; },
      names[C.quarter(q)].replace('돌리기', '돌리면 ') + WENT[q], { top: q });
  }
  var MIX = ['lr', 'tb', 'r180'];
  function makeMix(rng, given) {
    var is = pick(MIX, rng);
    var names = { lr: side('lr', rng) + '으로 뒤집기', tb: side('tb', rng) + '으로 뒤집기', r180: around(2, coin(rng)) + '돌리기' };
    return naming('mix', names, is, MIX.filter(function (x) { return x !== is; }), shape(rng, given), function () { return 'look'; },
      is === 'r180' ? '위아래와 좌우가 모두 바뀌어서 180°만큼 돌린 거예요.' : (is === 'lr' ? '좌우만' : '위아래만') + ' 바뀌어서 ' + names[is] + '예요.',
      is === 'r180' ? { top: 2 } : { mirror: names[is].replace('으로 뒤집기', '') });
  }

  var TIMES = { 1: '다섯', 2: '두', 3: '세', 0: '네' }; // 시계 방향 90°를 몇 번
  function makeSameTurn(rng, given) {
    var q = pick(QS, rng);
    var many = coin(rng);
    var cw = many ? true : coin(rng);
    var ask = many ? '시계 방향으로 90°만큼 ' + TIMES[q] + ' 번 ' : around(q, cw);
    var sayIn = many ? true : !cw; // 보기는 모두 한 방향으로만 말한다
    var base = shape(rng, given);
    function name(k) { return around(k, sayIn) + '돌리기'; }
    return {
      kind: 'sameTurn',
      question: ask + '돌리기와 결과가 같은 것은?',
      pic: { type: 'pair', before: base, after: C.apply(base, C.quarter(q)), top: q },
      answerText: name(q),
      wrongs: twoOthers(QS, q, rng).map(function (k) { return { token: name(k), mistake: 'deg' }; }),
      column: true,
      explain: ask + '돌리면 ' + around(q, sayIn) + '돌린 것과 같아요.'
    };
  }
  function makeTurnCard(rng) {
    return cardProblem('turnCard', C.TURN, true, '수 카드를 시계 ' + (coin(rng) ? '' : '반대 ') + '방향으로 180°만큼 돌리면 어떤 수가 될까요?',
      '6과 9가 서로 바뀌고, 숫자의 차례는 거꾸로 돼요.', 'turn', rng);
  }

  // ───────── 4관 무늬 꾸미기 ─────────
  // 타일 하나 = { q: 시계 방향 90°씩 돌린 횟수, flip: 뒤집은 것인지 }

  function tileName(q) { return q ? degrees(q, true) + '° 돌린 타일' : '똑바로 선 타일'; }
  var STEP = { 1: '시계 방향으로 90°만큼씩 돌린 줄이에요.', 2: '180°만큼씩 돌린 줄이에요.', 3: '시계 반대 방향으로 90°만큼씩 돌린 줄이에요.' };

  function makeNext(rng) {
    var start = ri(0, 3, rng);
    var step = ri(1, 3, rng);
    var blank = ri(3, 5, rng);
    var tiles = [0, 1, 2, 3, 4, 5].map(function (i) { return { q: (start + step * i) % 4 }; });
    var is = tiles[blank].q;
    return {
      kind: 'next', tiles: tiles, blank: blank, step: step,
      question: '?에 올 타일을 눌러 봐요',
      figs: S.shuffle([is].concat(twoOthers(QS, is, rng)), rng).map(function (q) { return { key: tileName(q), tile: { q: q } }; }),
      answerText: tileName(is),
      explain: STEP[step]
    };
  }

  var RULES = {
    slide: { name: '오른쪽으로 밀기', at: function () { return { q: 0 }; }, why: '모양과 방향이 모두 그대로라서 밀기예요.' },
    flip: { name: '오른쪽으로 뒤집기', at: function (i) { return { q: 0, flip: i % 2 === 1 }; }, why: '옆 타일과 좌우가 바뀌어서 뒤집기예요.' },
    r90: { name: '시계 방향으로 90°만큼 돌리기', at: function (i) { return { q: i % 4 }; }, why: '위쪽이 오른쪽으로 가서 90°만큼 돌린 거예요.' },
    r180: { name: '시계 방향으로 180°만큼 돌리기', at: function (i) { return { q: i * 2 % 4 }; }, why: '위쪽이 아래쪽으로 가서 180°만큼 돌린 거예요.' }
  };
  function makeRule(rng) {
    var is = pick(Object.keys(RULES), rng);
    var face = ri(0, 3, rng); // 첫 타일이 놓인 방향. 뒤집기는 놓인 방향 그대로 좌우를 바꾼다
    var tiles = [0, 1, 2, 3, 4, 5].map(function (i) {
      var t = RULES[is].at(i);
      return t.flip ? { q: (4 - face) % 4, flip: true } : { q: (t.q + face) % 4 };
    });
    return {
      kind: 'rule', is: is,
      question: '타일을 어떻게 움직여 만든 줄일까요?',
      show: { type: 'row', tiles: tiles },
      pic: { type: 'row', tiles: tiles.slice(0, 2), big: true },
      answerText: RULES[is].name,
      wrongs: twoOthers(Object.keys(RULES), is, rng).map(function (k) { return { token: RULES[k].name, mistake: 'look' }; }),
      column: true,
      explain: RULES[is].why
    };
  }

  function makeOdd(rng) {
    var right = pick(C.PATTERNS, rng);
    var at = ri(0, 8, rng);
    var turns = right.slice();
    turns[at] = (turns[at] + ri(1, 3, rng)) % 4;
    return {
      kind: 'odd', turns: turns, right: right, at: at,
      question: '규칙에 맞지 않는 타일을 하나 눌러 봐요',
      answerText: (at + 1) + '번째 타일',
      explain: '이 타일을 바르게 돌리면 줄마다 똑같이 돌아가요.'
    };
  }

  function fillName(turns) { return turns.map(function (q) { return q * 90 + '°'; }).join('·'); }
  function makeFill(rng) {
    var right = pick(C.PATTERNS, rng);
    var holes = S.shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8], rng).slice(0, 2).sort();
    return {
      kind: 'fill', right: right, holes: holes,
      start: holes.map(function (i) { return (right[i] + ri(1, 3, rng)) % 4; }), // 늘 틀린 방향에서 시작
      question: '빈자리의 타일 2개를 돌려서 규칙에 맞게 채워 봐요',
      target: fillName(holes.map(function (i) { return right[i]; })),
      answerText: fillName(holes.map(function (i) { return right[i]; })),
      explain: '줄마다 똑같이 돌아가는 무늬예요.'
    };
  }

  // ───────── 힌트 ─────────

  var WAY = '어느 쪽으로 가는지 다시 봐요';
  var CLOCK = '시계 방향인지 다시 봐요';
  var TOP = '도형의 위쪽이 어디로 갔나 봐요';
  var NEXT = '처음 점의 다음 칸부터 세어요';
  var TWO = '옆의 두 타일을 견줘 봐요';

  function hintsOf(p) {
    var d = p.sample;
    var digit = d + ('25'.indexOf(d) >= 0 || d === '9' ? '를 ' : '을 ') + (p.kind === 'turnCard' ? '거꾸로 보면' : '뒤집으면') + ' 어떤 숫자일까요?';
    var order = p.kind === 'turnCard' ? '맨 앞 숫자는 어디로 갈까요?' : '숫자의 차례도 생각해 봐요';
    var table = {
      pointSay: { dir: WAY, step: NEXT },
      howfar: { gap: '빈칸만 세면 모자라요', far: '같은 변끼리 세어 봐요', etc: '처음 변의 다음 칸부터 세어요' },
      back: { etc: '간 길을 거꾸로 돌아와요' },
      flipName: { etc: '위아래와 좌우 중 무엇이 바뀌었나요?' },
      flipCard: { order: order, etc: digit }, turnCard: { order: order, etc: digit },
      turnName: { dir: CLOCK, etc: TOP },
      mix: { etc: '위아래와 좌우를 따로 살펴봐요' },
      sameTurn: { etc: '한 바퀴는 360°예요' },
      rule: { etc: TWO }
    }[p.kind] || {};
    var out = {};
    (p.wrongs || []).forEach(function (x) { out[x.mistake] = table[x.mistake] || table.etc; });
    return out;
  }

  // 그림·점 누르기의 첫 힌트: key = 누른 것
  function tapHint(p, key) {
    if (p.kind === 'point') return p.dots.filter(function (d) { return d.key === key; })[0].mistake === 'dir' ? WAY : NEXT;
    if (p.kind === 'slid') return '밀면 모양도 방향도 그대로예요';
    if (p.kind === 'next') return TWO;
    if (p.kind === 'odd') return '줄마다 어떻게 도는지 봐요';
    var op = p.figs.filter(function (f) { return f.key === key; })[0].op;
    if (p.kind === 'flip' || p.kind === 'flipBack') {
      if (p.is === 'id') return op === p.op ? '한 번 더 뒤집어야 해요' : '두 번 뒤집은 것을 떠올려요';
      return op === 'id' ? '뒤집으면 어느 쪽이 바뀔까요?' : '거울을 어디에 세울지 생각해요';
    }
    if (p.kind === 'turnBack') return op === C.quarter(p.q) ? '거꾸로 돌려서 되돌려 봐요' : TOP;
    return p.q % 2 && op === C.quarter(4 - p.q) ? CLOCK : TOP;
  }

  // 내고 확인하기의 첫 힌트: got = 낸 모양의 이름(moveName·cellName·fillName)
  function submitHint(p, got) {
    if (p.kind === 'slide') {
      if (got.indexOf('·') < 0) return '두 번 밀어야 해요';
      return got.indexOf(across(p.dx)) < 0 || got.indexOf(down(p.dy)) < 0 ? '어느 쪽으로 미는지 다시 봐요' : '같은 변끼리 몇 칸인지 세어요';
    }
    if (p.kind === 'fill') return '같은 줄의 다른 타일을 봐요';
    function is(op) { return got === cellName(C.moveCells(p.cells, op)); }
    if (p.kind === 'flipDraw') {
      if (is('id')) return '밀기가 아니라 뒤집기예요';
      return is(p.op === 'lr' ? 'tb' : 'lr') ? '거울 줄이 어디 있는지 봐요' : '거울 줄에 가까운 칸부터 칠해요';
    }
    if (is('lr') || is('tb')) return '뒤집기가 아니라 돌리기예요';
    return p.q % 2 && is(C.quarter(4 - p.q)) ? CLOCK : '맨 위 칸이 어디로 갈까요?';
  }

  // ───────── 문제와 한 판 ─────────

  var MAKERS = {
    point: makePoint, pointSay: makePointSay, slide: makeSlide, howfar: makeHowfar, slid: makeSlid, back: makeBack,
    flip: makeFlip, flipDraw: makeFlipDraw, flipName: makeFlipName, flipBack: makeFlipBack, flipCard: makeFlipCard,
    turn: makeTurn, turnDraw: makeTurnDraw, turnName: makeTurnName, mix: makeMix, turnBack: makeTurnBack, sameTurn: makeSameTurn, turnCard: makeTurnCard,
    next: makeNext, rule: makeRule, odd: makeOdd, fill: makeFill
  };

  // given(선택): { shape: 도형 이름 }
  function makeProblem(kind, rng, given) {
    if (!MAKERS[kind]) throw new Error('모르는 유형: ' + kind);
    return MAKERS[kind](rng, given);
  }

  function makeRound(lab, rng) {
    var kinds = {
      1: ['point', 'pointSay', 'slide', 'howfar', pick(['slid', 'back'], rng)],
      2: KINDS[2],
      3: ['turn', 'turnDraw', pick(['turnName', 'mix'], rng), 'turnBack', pick(['sameTurn', 'turnCard'], rng)],
      4: KINDS[4]
    }[lab];
    var names = S.shuffle(Object.keys(C.SHAPES), rng); // 한 판에서는 서로 다른 도형
    return kinds.map(function (kind, i) { return makeProblem(kind, rng, { shape: names[i] }); });
  }

  global.MovePractice = {
    PREFIX: PREFIX, KINDS: KINDS, GX: GX, GY: GY, makeProblem: makeProblem, makeRound: makeRound,
    hintsOf: hintsOf, submitHint: submitHint, tapHint: tapHint,
    moveName: moveName, cellName: cellName, fillName: fillName
  };
})(typeof window !== 'undefined' ? window : globalThis);
