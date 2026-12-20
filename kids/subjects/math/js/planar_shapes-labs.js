// 초등 3학년 1학기 평면도형 탐험관: 1~3관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §10)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → angles_concept-core → core → practice → draw → labs
(function (global) {
  'use strict';

  var P = global.PlanarPractice;
  var D = global.PlanarDraw;
  var T = global.MathPracticeTab.create(P);
  var practiceTab = T.practiceTab;
  var explore = global.MathPracticeTab.explore;

  // 자료와 도움 그림은 같은 꼴이라 한 함수로 그린다
  function draw(ui, s) {
    if (s.type === 'line') return D.line(ui, s);
    if (s.type === 'angle') return D.angle(ui, s);
    return D.shape(ui, s);
  }
  function showData(ui, p) { return p.show ? draw(ui, p.show) : null; }

  function counted(next, extra, counter) {
    return function () {
      if (extra) counter.add();
      next();
    };
  }

  // 그림을 눌러 고르는 문제. one(그림) → 버튼 안에 놓을 것, cls: 늘어놓는 모양
  function figures(ui, p, state, pick, one, cls) {
    var box = ui.el('div', 'ps-figs' + cls);
    p.figs.forEach(function (f) {
      var right = state.fixed && f.key === p.answerText;
      var b = ui.el('button', 'ps-fig' + (state.off[f.key] ? ' is-off' : '') + (state.glow === f.key ? ' mx-glow' : '') + (right ? ' is-right' : ''));
      b.type = 'button';
      b.disabled = !!(state.fixed || state.off[f.key]);
      b.dataset.key = f.key;
      b.setAttribute('aria-label', '그림');
      b.appendChild(one(f));
      b.addEventListener('click', function () { pick(f.key); });
      box.appendChild(b);
    });
    return box;
  }
  function tap(ctx, box, p, wrongs, paint, next) {
    T.tapStep(ctx, box, p, { wrongs: wrongs, hint: function (key) { return P.tapHint(p, key); }, paint: paint }, next);
    return true;
  }
  function toggle(list, x) { return list.indexOf(x) >= 0 ? list.filter(function (k) { return k !== x; }) : list.concat([x]); }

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

  // ── 1관 선의 3총사 ──

  var SIDES = [['left', '⬅️ 왼쪽으로 늘이기'], ['right', '➡️ 오른쪽으로 늘이기']];

  function renderLine(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = counted(next, extra, counter);
    if (p.kind === 'pick') {
      return tap(ctx, box, p, 2, function (state, pick) {
        return figures(ui, p, state, pick, function (f) {
          return D.line(ui, { kind: f.line, left: f.left, right: f.right, marks: state.fixed && f.key === p.answerText });
        }, ' is-rows');
      }, done);
    }
    if (p.kind !== 'make') return false;
    T.submitStep(ctx, box, p, {
      start: { left: false, right: false },
      size: function (ext) { return P.builtName(p, ext); },
      goal: function () { return { left: p.line !== 'lr', right: p.line !== 'rl' }; },
      send: '✅ 다 만들었어요',
      empty: '버튼을 눌러 선을 늘여 봐요',
      glowText: '아래 점선처럼 만들어 봐요.',
      buttons: function (change, state) {
        var row = ui.el('div', 'mx-btn-row');
        SIDES.forEach(function (s) {
          var b = ui.button(s[1], 'mx-btn ps-pick', function () {
            var ext = { left: state.value.left, right: state.value.right };
            if (state.fixed) return;
            ext[s[0]] = !ext[s[0]];
            b.classList.toggle('active', ext[s[0]]);
            change(ext);
          });
          row.appendChild(b);
        });
        return row;
      },
      draw: function (state) {
        return D.line(ui, { ext: state.value, left: p.left, right: p.right, marks: state.fixed, goal: state.glow });
      }
    }, done);
    return true;
  }

  var LINE_INFO = {
    seg: ['선분 ㄱㄴ (선분 ㄴㄱ)', '두 점을 곧게 이은 선이에요. 양쪽에 끝이 있어서 길이를 잴 수 있어요.'],
    lr: ['반직선 ㄱㄴ', '점 ㄱ에서 시작해 점 ㄴ 쪽으로 끝없이 늘인 곧은 선이에요. 시작점을 먼저 읽어요.'],
    rl: ['반직선 ㄴㄱ', '점 ㄴ에서 시작해 점 ㄱ 쪽으로 끝없이 늘인 곧은 선이에요. 반직선 ㄱㄴ과 시작점이 달라요.'],
    line: ['직선 ㄱㄴ (직선 ㄴㄱ)', '선분을 양쪽으로 끝없이 늘인 곧은 선이에요. 끝이 없어서 길이를 잴 수 없어요.']
  };

  // 버튼 넷으로 선이 어디까지 늘어나는지 본다
  function lineSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    var play = ui.el('div');
    stage.appendChild(play);
    play.appendChild(ui.guide('이름을 눌러 선이 어디까지 늘어나는지 봐요.'));
    var row = ui.el('div', 'mx-btn-row');
    var buttons = Object.keys(LINE_INFO).map(function (k) {
      var b = ui.button(LINE_INFO[k][0].replace(/ \(.*/, ''), 'mx-btn ps-pick', function () {
        show(k);
        ctx.say(LINE_INFO[k][0].replace(/ \(.*/, '') + '. ' + LINE_INFO[k][1]);
      });
      row.appendChild(b);
      return { k: k, b: b };
    });
    play.appendChild(row);
    var holder = ui.el('div');
    play.appendChild(holder);
    function show(k) {
      buttons.forEach(function (x) { x.b.classList.toggle('active', x.k === k); });
      holder.replaceChildren(D.line(ui, { kind: k, left: 'ㄱ', right: 'ㄴ', marks: true }), ui.el('p', 'ps-show', LINE_INFO[k][0]), ui.el('p', 'ps-sub', LINE_INFO[k][1]));
    }
    show('seg');
    solveButton(stage, ctx, play, p, done);
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 선의 3총사',
    icon: '📏',
    sub: '선분·반직선·직선',
    say: '1관이에요. 선이 어느 쪽으로 늘어났는지 먼저 볼까요?',
    steps: ['시작하는 점이 있는지 봐요', '끝없이 늘어난 쪽을 봐요', '반직선은 시작점을 먼저 읽어요'],
    why: ['📏 선분, 반직선, 직선', '두 점을 곧게 이은 선이 선분이에요. 한 점에서 시작해 한쪽으로 끝없이 늘이면 반직선, 양쪽으로 끝없이 늘이면 직선이에요. 반직선은 시작점이 달라지면 다른 선이라서 시작점을 먼저 읽어요.'],
    show: showData,
    picture: draw,
    render: renderLine,
    peek: peek('🔍 선을 늘여 보기', 'name', lineSolve)
  });

  // ── 2관 각과 직각 ──

  function renderAngle(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = counted(next, extra, counter);
    if (p.kind === 'angle' || p.kind === 'pickRight') {
      return tap(ctx, box, p, 2, function (state, pick) {
        return figures(ui, p, state, pick, function (f) { return D.angle(ui, f, true); }, '');
      }, done);
    }
    if (p.kind === 'vertex') return tap(ctx, box, p, 2, function (state, pick) { return D.three(ui, p, state, pick); }, done);
    if (p.kind !== 'rights') return false;
    T.submitStep(ctx, box, p, {
      start: [],
      size: P.cornerName,
      goal: function () { return p.corners; },
      send: '✅ 다 찾았어요',
      empty: '모퉁이를 눌러 봐요',
      glowText: '점선이 있는 곳만 눌러 봐요.',
      draw: function (state, change) {
        return D.shape(ui, {
          pts: p.pts, rights: state.fixed ? p.corners : [], on: state.fixed ? null : state.value, glow: state.glow,
          onTap: state.fixed ? null : function (i) { change(toggle(state.value, i)); }
        });
      }
    }, done);
    return true;
  }

  var FOLDS = [
    ['✋ 한 번 접기', '아무렇게나 생긴 종이예요. 접어 볼까요?'],
    ['✋ 또 접기', '한 번 접었더니 곧은 선이 생겼어요.'],
    ['📄 펼치기', '접은 선끼리 꼭 맞춰 또 접었더니 모서리가 직각이에요.'],
    ['🔄 처음부터', '펼치면 접은 자국이 만나는 곳에 직각이 4개 있어요.']
  ];

  // 종이를 두 번 접어 직각을 만든다
  function foldSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    var step = 0;
    var play = ui.el('div');
    stage.appendChild(play);
    function paint() {
      var row = ui.el('div', 'mx-btn-row ps-fold');
      row.appendChild(ui.button(FOLDS[step][0], 'mx-btn', function () {
        step = (step + 1) % FOLDS.length;
        paint();
        ctx.say(FOLDS[step][1]);
      }));
      play.replaceChildren(D.paper(ui, step), ui.el('p', 'ps-sub', FOLDS[step][1]), row);
    }
    paint();
    solveButton(stage, ctx, play, p, done);
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 각과 직각',
    icon: '📐',
    sub: '꼭짓점·변·직각',
    say: '2관이에요. 두 변이 만나는 꼭짓점을 먼저 찾아볼까요?',
    steps: ['한 점에서 반직선 두 개가 나와요', '그 점이 꼭짓점, 이름의 가운데예요', '종이의 모서리를 대어 직각을 찾아요'],
    why: ['📐 각과 직각', '한 점에서 그은 두 반직선으로 이루어진 도형이 각이에요. 그 점이 꼭짓점, 두 반직선이 변이에요. 종이를 반듯하게 두 번 접었을 때 생기는 각이 직각이에요. 각을 돌려 놓아도 직각은 그대로 직각이에요.'],
    show: showData,
    picture: draw,
    render: renderAngle,
    peek: peek('🔍 종이를 접어 직각 만들기', 'compare', foldSolve)
  });

  // ── 3관 도형 3총사 ──

  function renderShape(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = counted(next, extra, counter);
    if (p.kind === 'dot') return tap(ctx, box, p, 3, function (state, pick) { return D.dots(ui, p, state, pick); }, done);
    if (p.kind !== 'all') return false;
    T.submitStep(ctx, box, p, {
      start: [],
      size: function (on) { return P.figNames(p, on); },
      goal: function () { return p.target.split('·'); },
      send: '✅ 다 찾았어요',
      empty: '도형을 눌러 봐요',
      glowText: '반짝이는 도형만 눌러 봐요.',
      draw: function (state, change) {
        var grid = ui.el('div', 'ps-figs');
        p.figs.forEach(function (f) {
          var on = state.value.indexOf(f.key) >= 0;
          var b = ui.el('button', 'ps-fig' + (state.glow && state.glow.indexOf(f.key) >= 0 ? ' mx-glow' : '') + (on ? (state.fixed ? ' is-right' : ' is-on') : ''));
          b.type = 'button';
          b.disabled = state.fixed;
          b.dataset.key = f.key;
          b.setAttribute('aria-label', '도형');
          b.setAttribute('aria-pressed', String(on));
          b.appendChild(D.shape(ui, { pts: f.pts, size: f.size, rights: state.fixed && on ? global.PlanarCore.rightsOf(f.pts) : [] }));
          b.addEventListener('click', function () { change(toggle(state.value, f.key)); });
          grid.appendChild(b);
        });
        return grid;
      }
    }, done);
    return true;
  }

  // 직사각형의 가로를 바꾸다가 세로와 같아지면 정사각형이 된다
  function boxSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    var play = ui.el('div');
    stage.appendChild(play);
    play.appendChild(ui.guide('가로를 바꿔 봐요. 언제 정사각형이 될까요?'));
    var holder = ui.el('div');
    play.appendChild(holder);
    var s = ui.el('input', 'ps-slider');
    s.type = 'range';
    s.min = '2';
    s.max = '8';
    s.step = '1';
    s.value = '7';
    s.setAttribute('aria-label', '가로 칸 수');
    s.addEventListener('input', function () { paint(Number(s.value)); });
    play.appendChild(s);
    function paint(w) {
      holder.replaceChildren(
        D.gridBox(ui, w, 4),
        ui.el('p', 'ps-show', '가로 ' + w + '칸, 세로 4칸'),
        ui.el('p', 'ps-sub', w === 4 ? '네 변의 길이가 같아졌어요. 정사각형이에요. 직사각형이기도 해요.' : '네 각이 모두 직각이니 직사각형이에요.')
      );
    }
    paint(7);
    solveButton(stage, ctx, play, p, done);
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 도형 3총사',
    icon: '🔺',
    sub: '직각삼각형·직사각형·정사각형',
    say: '3관이에요. 직각이 몇 개인지 먼저 찾아볼까요?',
    steps: ['변이 몇 개인지 세어요', '직각을 모두 찾아요', '변의 길이를 견줘요'],
    why: ['🔺 세 도형의 약속', '한 각이 직각인 삼각형이 직각삼각형이에요. 네 각이 모두 직각인 사각형이 직사각형이고, 마주 보는 두 변의 길이가 같아요. 네 각이 모두 직각이고 네 변의 길이도 모두 같으면 정사각형이에요. 그래서 정사각형은 직사각형이라고 할 수 있어요.'],
    show: showData,
    picture: draw,
    render: renderShape,
    peek: peek('🔍 직사각형을 줄여 보기', 'rel', boxSolve)
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'planar3',
      rememberTab: true,
      labs: [tab1, tab2, tab3],
      quiz: global.MathExplorerQuiz.create({
        grade: '3-1',
        unit: '2. 평면도형',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.PlanarLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
