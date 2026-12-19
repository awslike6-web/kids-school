// 초등 4학년 1학기 평면도형의 이동 탐험관: 1~4관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §11)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
(function (global) {
  'use strict';

  var C = global.MoveCore;
  var P = global.MovePractice;
  var D = global.MoveDraw;
  var T = global.MathPracticeTab.create(P);
  var practiceTab = T.practiceTab;
  var explore = global.MathPracticeTab.explore;

  // 자료와 도움 그림은 같은 꼴이라 한 함수로 그린다
  function draw(ui, s) {
    if (s.type === 'scene') return D.scene(ui, s);
    if (s.type === 'points') return D.points(ui, s);
    if (s.type === 'pair') return D.pair(ui, s);
    if (s.type === 'row') return D.row(ui, s.tiles, { big: s.big });
    return D.digits(ui, s);
  }
  function showData(ui, p) { return p.show ? draw(ui, p.show) : null; }

  function counted(next, extra, counter) {
    return function () {
      if (extra) counter.add();
      next();
    };
  }
  function toggle(list, x) { return list.indexOf(x) >= 0 ? list.filter(function (k) { return k !== x; }) : list.concat([x]); }

  // 그림 셋 가운데 눌러 고르는 문제. 처음(나중) 도형이나 타일 줄은 위에 둔다
  function tapFigures(ctx, box, p, done) {
    var ui = ctx.ui;
    T.tapStep(ctx, box, p, {
      wrongs: 2,
      hint: function (key) { return P.tapHint(p, key); },
      paint: function (state, pick) {
        var all = ui.el('div');
        if (p.base) {
          var top = ui.el('div', 'sm-base');
          top.appendChild(D.captioned(ui, p.label, D.card(ui, p.base, p.label === '처음' ? 'is-first' : 'is-after')));
          all.appendChild(top);
        } else {
          all.appendChild(D.row(ui, p.tiles, { blank: p.blank, fill: state.fixed }));
        }
        var figs = ui.el('div', 'sm-figs');
        p.figs.forEach(function (f, i) {
          var right = state.fixed && f.key === p.answerText;
          var b = ui.el('button', 'sm-fig' + (state.off[f.key] ? ' is-off' : '') + (state.glow === f.key ? ' mx-glow' : '') + (right ? ' is-right' : ''));
          b.type = 'button';
          b.disabled = !!(state.fixed || state.off[f.key]);
          b.dataset.key = f.key;
          b.setAttribute('aria-label', '그림 ' + (i + 1));
          b.appendChild(f.tile ? D.tile(ui, f.tile) : D.card(ui, f.pts, p.label === '처음' ? 'is-after' : 'is-first'));
          b.addEventListener('click', function () { pick(f.key); });
          figs.appendChild(b);
        });
        all.appendChild(figs);
        return all;
      }
    }, done);
    return true;
  }

  // 3×3 칸 칠하기
  function paintCells(ctx, box, p, done) {
    T.submitStep(ctx, box, p, {
      start: [],
      size: P.cellName,
      goal: function () { return p.goal; },
      send: '✅ 다 칠했어요',
      empty: '칸을 눌러 색칠해 봐요',
      glowText: '점선이 있는 칸만 칠해 봐요.',
      draw: function (state, change) {
        return D.paint(ctx.ui, {
          cells: p.cells, on: state.value, goal: state.glow, fixed: state.fixed, mirror: p.mirror,
          sign: p.mirror ? '' : (p.cw ? '↻' : '↺') + '\n' + p.deg + '°',
          onTap: function (i) { change(toggle(state.value, i)); }
        });
      }
    }, done);
    return true;
  }

  // 살펴보기: 갖고 놀던 그림을 치우고 연습과 같은 문제 하나를 묻는다
  function solveButton(stage, ctx, play, p, done) {
    var btn = ctx.ui.button('✏️ 한 문제 풀기', 'mx-btn primary', function () {
      btn.hidden = true;
      play.replaceChildren();
      stage.appendChild(showData(ctx.ui, p));
      T.askPlain(stage, ctx, p, done);
    });
    stage.appendChild(btn);
  }
  function peek(label, kind, solve) {
    return {
      label: label,
      render: function (box, ctx) {
        explore(box, ctx, { first: P.makeProblem(kind), makeNext: function () { return P.makeProblem(kind); }, solve: solve });
      }
    };
  }
  // 도형을 갖고 노는 살펴보기(1~3관)의 틀. paint(도형, 버튼 줄) → 그림과 글, [🔄 다른 도형]은 다음 도형으로
  function playShapes(stage, ctx, guide, start, p, done) {
    var ui = ctx.ui;
    var names = Object.keys(C.SHAPES);
    var i = 0;
    var play = ui.el('div');
    stage.appendChild(play);
    function open() {
      play.replaceChildren(ui.guide(guide));
      start(play, C.SHAPES[names[i]], ui.button('🔄 다른 도형', 'mx-btn', function () {
        i = (i + 1) % names.length;
        open();
      }));
    }
    open();
    solveButton(stage, ctx, play, p, done);
  }

  // ── 1관 밀기 ──

  // 화살표 버튼 넷과 처음 자리로. value = [가로로 민 칸, 세로로 민 칸], 판 밖으로는 나가지 않는다
  function pad(ui, scene, get, set, more) {
    var box = C.bounds(scene.home.pts);
    var row = ui.el('div', 'sm-pad');
    function inside(v, start, size, all) { return Math.max(-start, Math.min(all - size - start, v)); }
    [['⬆️ 위쪽', 0, -1], ['⬇️ 아래쪽', 0, 1], ['⬅️ 왼쪽', -1, 0], ['➡️ 오른쪽', 1, 0]].forEach(function (b) {
      row.appendChild(ui.button(b[0], 'mx-btn', function () {
        var v = get();
        set([inside(v[0] + b[1], scene.home.x, box.w, scene.cols), inside(v[1] + b[2], scene.home.y, box.h, scene.rows)]);
      }));
    });
    row.appendChild(ui.button('↩️ 처음 자리로', 'mx-btn', function () { set([0, 0]); }));
    if (more) row.appendChild(more);
    return row;
  }

  function renderSlide(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = counted(next, extra, counter);
    if (p.figs) return tapFigures(ctx, box, p, done);
    if (p.kind === 'point') {
      T.tapStep(ctx, box, p, { wrongs: 3, hint: function (key) { return P.tapHint(p, key); }, paint: function (state, pick) { return D.pointTap(ui, p, state, pick); } }, done);
      return true;
    }
    if (p.kind !== 'slide') return false;
    T.submitStep(ctx, box, p, {
      start: [0, 0],
      size: function (v) { return P.moveName(v[0], v[1]); },
      goal: function () { return [p.dx, p.dy]; },
      send: '✅ 다 밀었어요',
      empty: '화살표를 눌러 도형을 밀어 봐요',
      glowText: '점선이 있는 자리로 밀어 봐요.',
      buttons: function (change, state) { return pad(ui, p, function () { return state.value; }, change); },
      draw: function (state) {
        return D.scene(ui, { cols: p.cols, rows: p.rows, home: p.home, dx: state.value[0], dy: state.value[1], goal: state.glow });
      }
    }, done);
    return true;
  }

  function slideSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    playShapes(stage, ctx, '화살표를 눌러 봐요. 무엇이 바뀌고 무엇이 그대로일까요?', function (play, pts, other) {
      var s = { cols: 10, rows: 8, home: { pts: pts, x: 1, y: 1 }, dx: 0, dy: 0 };
      var holder = ui.el('div');
      play.appendChild(holder);
      play.appendChild(pad(ui, s, function () { return [s.dx, s.dy]; }, function (v) {
        s.dx = v[0];
        s.dy = v[1];
        paint();
      }, other));
      function paint() {
        var name = P.moveName(s.dx, s.dy);
        holder.replaceChildren(D.scene(ui, s), ui.el('p', 'sm-show', name ? '처음 자리에서 ' + name : '처음 자리예요'), ui.el('p', 'sm-sub', '모양과 크기는 그대로예요.'));
      }
      paint();
    }, p, done);
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 밀기',
    icon: '✋',
    sub: '위치만 바뀌어요',
    say: '1관이에요. 어느 쪽으로 몇 칸 가는지 먼저 볼까요?',
    steps: ['어느 쪽으로 가는지 봐요', '같은 변끼리 몇 칸인지 세어요', '모양과 크기는 그대로예요'],
    why: ['✋ 밀기', '도형을 어느 방향으로 밀어도 모양과 크기는 그대로예요. 도형이 놓인 위치만 바뀌어요. 도형 사이의 빈칸이 아니라, 처음 변에서 같은 변까지 세어야 민 칸 수가 돼요.'],
    show: showData,
    picture: draw,
    render: renderSlide,
    peek: peek('🔍 도형을 밀어 보기', 'howfar', slideSolve)
  });

  // ── 2관 뒤집기 · 3관 돌리기 ──

  function renderMove(ctx, box, p, next, extra, counter) {
    var done = counted(next, extra, counter);
    if (p.figs) return tapFigures(ctx, box, p, done);
    if (p.cells) return paintCells(ctx, box, p, done);
    return false;
  }

  function flipSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    playShapes(stage, ctx, '버튼을 눌러 뒤집어 봐요. 같은 쪽으로 두 번 뒤집으면 어떻게 될까요?', function (play, pts, other) {
      var holder = ui.el('div');
      var now = pts;
      function paint(side) {
        if (!side) {
          var base = ui.el('div', 'sm-base');
          base.appendChild(D.captioned(ui, '처음', D.card(ui, now, 'is-first')));
          holder.replaceChildren(base, ui.el('p', 'sm-sub', '어느 쪽으로 뒤집을까요?'));
          return;
        }
        var flat = side === '오른쪽' || side === '왼쪽';
        var after = C.apply(now, flat ? 'lr' : 'tb');
        var pic = D.two(ui, D.captioned(ui, '뒤집기 전', D.card(ui, now, 'is-first')), D.captioned(ui, '뒤집은 뒤', D.card(ui, after, 'is-after')), side);
        var text = (flat ? '왼쪽과 오른쪽이' : '위쪽과 아래쪽이') + ' 바뀌었어요.' + (C.same(after, pts) ? ' 처음 모양으로 돌아왔어요!' : '');
        holder.replaceChildren(pic, ui.el('p', 'sm-sub', text));
        now = after;
        ctx.say(text);
      }
      play.appendChild(holder);
      var row = ui.el('div', 'sm-pad');
      [['⬆️ 위쪽', '위쪽'], ['⬇️ 아래쪽', '아래쪽'], ['⬅️ 왼쪽', '왼쪽'], ['➡️ 오른쪽', '오른쪽']].forEach(function (b) {
        row.appendChild(ui.button(b[0], 'mx-btn', function () { paint(b[1]); }));
      });
      row.appendChild(ui.button('↩️ 처음 모양', 'mx-btn', function () {
        now = pts;
        paint();
      }));
      row.appendChild(other);
      play.appendChild(row);
      paint();
    }, p, done);
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 뒤집기',
    icon: '🪞',
    sub: '좌우·위아래',
    say: '2관이에요. 거울을 어느 쪽에 세울지 먼저 생각해 볼까요?',
    steps: ['어느 쪽으로 뒤집는지 봐요', '그쪽에 거울을 세워요', '거울에 가까운 쪽부터 옮겨요'],
    why: ['🪞 뒤집기', '도형을 오른쪽이나 왼쪽으로 뒤집으면 왼쪽과 오른쪽이 서로 바뀌어요. 위쪽이나 아래쪽으로 뒤집으면 위쪽과 아래쪽이 서로 바뀌어요. 같은 쪽으로 두 번 뒤집으면 처음 모양이 돼요.'],
    show: showData,
    picture: draw,
    render: renderMove,
    peek: peek('🔍 도형을 뒤집어 보기', 'flipName', flipSolve)
  });

  function turnSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    playShapes(stage, ctx, '버튼을 눌러 돌려 봐요. 색칠한 쪽이 처음의 위쪽이에요.', function (play, pts, other) {
      var holder = ui.el('div');
      var q = 0;
      function paint() {
        var base = ui.el('div', 'sm-base');
        base.appendChild(D.card(ui, C.apply(pts, C.quarter(q)), q ? 'is-after' : 'is-first', q));
        holder.replaceChildren(base,
          ui.el('p', 'sm-show', q ? '시계 방향으로 ' + q * 90 + '°' : '처음 모양'),
          ui.el('p', 'sm-sub', q ? '시계 반대 방향으로 ' + (360 - q * 90) + '°만큼 돌린 것과 같아요.' : '한 바퀴(360°)를 돌면 처음 모양이에요.'));
      }
      play.appendChild(holder);
      var row = ui.el('div', 'sm-pad');
      [['↻ 시계 방향 90°', 1], ['↺ 반대 방향 90°', 3]].forEach(function (b) {
        row.appendChild(ui.button(b[0], 'mx-btn', function () {
          q = (q + b[1]) % 4;
          paint();
        }));
      });
      row.appendChild(ui.button('↩️ 처음 모양', 'mx-btn', function () {
        q = 0;
        paint();
      }));
      row.appendChild(other);
      play.appendChild(row);
      paint();
    }, p, done);
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 돌리기',
    icon: '🔄',
    sub: '90°·180°·270°',
    say: '3관이에요. 시계 방향인지 반대 방향인지 먼저 볼까요?',
    steps: ['시계 방향인지 반대인지 봐요', '몇 도인지 봐요', '위쪽이 어디로 가는지 따라가요'],
    why: ['🔄 돌리기', '시계 방향으로 90°만큼 돌리면 위쪽이 오른쪽으로 가요. 180°만큼 돌리면 위쪽은 아래쪽으로, 왼쪽은 오른쪽으로 가요. 시계 방향으로 270°만큼 돌린 모양은 시계 반대 방향으로 90°만큼 돌린 모양과 같고, 360°만큼 돌리면 처음 모양이 돼요.'],
    show: showData,
    picture: draw,
    render: renderMove,
    peek: peek('🔍 도형을 돌려 보기', 'turnName', turnSolve)
  });

  // ── 4관 무늬 꾸미기 ──

  function renderPattern(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = counted(next, extra, counter);
    if (p.figs) return tapFigures(ctx, box, p, done);
    if (p.kind === 'odd') {
      T.tapStep(ctx, box, p, {
        wrongs: 8,
        hint: function (key) { return P.tapHint(p, key); },
        paint: function (state, pick) {
          function key(i) { return (i + 1) + '번째 타일'; }
          return D.pattern(ui, state.fixed ? p.right : p.turns, {
            can: function (i) { return !state.fixed && !state.off[key(i)]; },
            look: function (i) { return (state.off[key(i)] ? ' is-off' : '') + (state.glow === key(i) ? ' mx-glow' : '') + (state.fixed && i === p.at ? ' is-right' : ''); },
            onTap: function (i) { pick(key(i)); }
          });
        }
      }, done);
      return true;
    }
    if (p.kind !== 'fill') return false;
    box.appendChild(ui.guide('테두리가 진한 타일을 누르면 시계 방향으로 90°만큼 돌아가요.'));
    T.submitStep(ctx, box, p, {
      start: null, // 아직 한 번도 안 돌림
      size: function (v) { return v ? P.fillName(v) : 0; },
      goal: function () { return p.holes.map(function (i) { return p.right[i]; }); },
      send: '✅ 다 채웠어요',
      empty: '빈자리의 타일을 눌러 돌려 봐요',
      glowText: '아래 작은 그림처럼 돌려 봐요.',
      draw: function (state, change) {
        var now = state.value || p.start;
        var all = ui.el('div');
        all.appendChild(D.pattern(ui, p.right.map(function (q, i) { return p.holes.indexOf(i) >= 0 ? now[p.holes.indexOf(i)] : q; }), {
          can: function (i) { return !state.fixed && p.holes.indexOf(i) >= 0; },
          look: function (i) { return p.holes.indexOf(i) < 0 ? '' : state.fixed ? ' is-right' : ' is-mine'; },
          onTap: function (i) { change(now.map(function (q, k) { return p.holes[k] === i ? (q + 1) % 4 : q; })); }
        }));
        if (state.glow) {
          var goal = ui.el('div', 'sm-base sm-goal-tiles');
          p.holes.forEach(function (i, k) { goal.appendChild(D.captioned(ui, (i + 1) + '번째', D.row(ui, [{ q: state.glow[k] }]))); });
          all.appendChild(goal);
        }
        return all;
      }
    }, done);
    return true;
  }

  function patternSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    var play = ui.el('div');
    stage.appendChild(play);
    var turns = [0, 0, 0, 0, 0, 0, 0, 0, 0];
    play.appendChild(ui.guide('타일을 누르면 시계 방향으로 90°만큼 돌아가요. 나만의 무늬를 꾸며 봐요.'));
    var holder = ui.el('div');
    play.appendChild(holder);
    function paint() {
      holder.replaceChildren(D.pattern(ui, turns, {
        can: function () { return true; },
        look: function () { return ''; },
        onTap: function (i) {
          turns[i] = (turns[i] + 1) % 4;
          paint();
        }
      }));
    }
    paint();
    var row = ui.el('div', 'sm-pad');
    row.appendChild(ui.button('✨ 규칙 무늬', 'mx-btn', function () {
      turns = C.PATTERNS[Math.floor(Math.random() * C.PATTERNS.length)].slice();
      paint();
    }));
    row.appendChild(ui.button('↩️ 처음부터', 'mx-btn', function () {
      turns = turns.map(function () { return 0; });
      paint();
    }));
    play.appendChild(row);
    solveButton(stage, ctx, play, p, done);
  }

  var tab4 = practiceTab({
    num: 4,
    title: '4관 무늬 꾸미기',
    icon: '🎨',
    sub: '규칙 찾아 채우기',
    say: '4관이에요. 옆의 타일과 견주어 어떻게 움직였는지 볼까요?',
    steps: ['옆의 타일과 견줘요', '어떻게 움직였는지 찾아요', '다음 타일도 똑같이 움직여요'],
    why: ['🎨 무늬 꾸미기', '타일 하나를 밀고, 뒤집고, 돌려서 이어 붙이면 규칙 있는 무늬가 돼요. 옆 타일과 모양과 방향이 같으면 밀기, 좌우가 바뀌면 뒤집기, 위쪽이 다른 쪽으로 가면 돌리기예요.'],
    show: showData,
    picture: draw,
    render: renderPattern,
    peek: peek('🔍 무늬 꾸며 보기', 'rule', patternSolve)
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'move4',
      rememberTab: true,
      labs: [tab1, tab2, tab3, tab4],
      quiz: global.MathExplorerQuiz.create({
        grade: '4-1',
        unit: '4. 평면도형의 이동',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.MoveLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
