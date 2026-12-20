// 초등 4학년 1학기 각도 탐험관: 1~4관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §9)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
(function (global) {
  'use strict';

  var C = global.AngleCore;
  var P = global.AnglePractice;
  var D = global.AngleDraw;
  var T = global.MathPracticeTab.create(P);
  var practiceTab = T.practiceTab;
  var explore = global.MathPracticeTab.explore;

  // 자료와 도움 그림은 같은 꼴이라 한 함수로 그린다
  function draw(ui, s) {
    if (s.type === 'prot') return D.protractor(ui, s);
    if (s.type === 'angle') return D.angle(ui, s);
    if (s.type === 'clock') return D.clock(ui, s);
    if (s.type === 'joined') return D.joined(ui, s);
    if (s.type === 'line') return D.onLine(ui, s);
    if (s.type === 'gather') return D.gather(ui, s);
    return D.shape(ui, s);
  }
  function showData(ui, p) { return p.show ? draw(ui, p.show) : null; }

  function counted(next, extra, counter) {
    return function () {
      if (extra) counter.add();
      next();
    };
  }

  // 살펴보기: 갖고 놀던 그림을 치우고 연습과 같은 문제 하나를 묻는다
  function askAfter(stage, ctx, play, p, done) {
    play.replaceChildren();
    var shown = showData(ctx.ui, p);
    if (shown) stage.appendChild(shown);
    T.askPlain(stage, ctx, p, done);
  }
  function solveButton(stage, ctx, play, p, done) {
    var btn = ctx.ui.button('✏️ 한 문제 풀기', 'mx-btn primary', function () {
      btn.hidden = true;
      askAfter(stage, ctx, play, p, done);
    });
    stage.appendChild(btn);
  }
  function slider(ui, value, onChange) {
    var s = ui.el('input', 'ac-slider');
    s.type = 'range';
    s.min = '5';
    s.max = '175';
    s.step = '5';
    s.value = String(value);
    s.setAttribute('aria-label', '각의 크기');
    s.addEventListener('input', function () { onChange(Number(s.value)); });
    return s;
  }
  function peek(label, kind, solve) {
    return {
      label: label,
      render: function (box, ctx) {
        explore(box, ctx, { first: P.makeProblem(kind), makeNext: function () { return P.makeProblem(kind); }, solve: solve });
      }
    };
  }

  // ── 1관 각도기 읽기 ──

  function drawFigs(ui, p, state, pick) {
    var box = ui.el('div', 'ac-figs');
    p.figs.forEach(function (f) {
      var right = state.fixed && f.key === p.answerText;
      var b = ui.el('button', 'ac-fig' + (state.off[f.key] ? ' is-off' : '') + (state.glow === f.key ? ' mx-glow' : '') + (right ? ' is-right' : ''));
      b.type = 'button';
      b.disabled = !!(state.fixed || state.off[f.key]);
      b.dataset.key = f.key;
      b.setAttribute('aria-label', '그림');
      b.appendChild(p.kind === 'wide' ? D.angle(ui, f) : D.placed(ui, f));
      b.addEventListener('click', function () { pick(f.key); });
      box.appendChild(b);
    });
    return box;
  }

  function renderRead(ctx, box, p, next, extra, counter) {
    if (p.kind !== 'wide' && p.kind !== 'place') return false;
    T.tapStep(ctx, box, p, {
      wrongs: 2,
      hint: P.tapHint,
      paint: function (state, pick) { return drawFigs(ctx.ui, p, state, pick); }
    }, counted(next, extra, counter));
    return true;
  }

  // 밑금 쪽을 고르고 변을 벌리면 안쪽 수와 바깥쪽 수가 함께 바뀐다
  function openSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    var value = 50;
    var left = false;
    var play = ui.el('div');
    stage.appendChild(play);
    play.appendChild(ui.guide('한 변을 놓을 쪽을 고르고, 다른 변을 벌려 봐요.'));
    var row = ui.el('div', 'mx-btn-row');
    var sides = [false, true].map(function (l) {
      var b = ui.button(l ? '밑금 왼쪽' : '밑금 오른쪽', 'mx-btn ac-pick', function () { left = l; paint(); });
      row.appendChild(b);
      return { left: l, b: b };
    });
    play.appendChild(row);
    var holder = ui.el('div');
    play.appendChild(holder);
    play.appendChild(slider(ui, value, function (v) { value = v; paint(); }));
    function paint() {
      sides.forEach(function (x) { x.b.classList.toggle('active', x.left === left); });
      holder.replaceChildren(
        D.protractor(ui, { base: left ? 180 : 0, ray: left ? 180 - value : value, strong: left ? 'out' : 'in' }),
        ui.el('p', 'ac-show', (left ? '바깥쪽 ' : '안쪽 ') + value + '°'),
        ui.el('p', 'ac-sub', '다른 줄의 ' + (180 - value) + '°는 반대쪽 0°에서 잰 각이에요.')
      );
    }
    paint();
    solveButton(stage, ctx, play, p, done);
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 각도기 읽기',
    icon: '📐',
    sub: '안쪽·바깥쪽 눈금',
    say: '1관이에요. 한 변이 어느 쪽 0도에 닿았는지 먼저 볼까요?',
    steps: ['중심을 꼭짓점에 맞춰요', '한 변이 닿은 쪽의 0°를 찾아요', '0°부터 커지는 눈금을 읽어요'],
    why: ['📐 눈금이 두 줄인 까닭', '각은 오른쪽에서도 왼쪽에서도 잴 수 있어요. 한 변이 밑금의 오른쪽에 있으면 안쪽 눈금이, 왼쪽에 있으면 바깥쪽 눈금이 0°에서 시작해요. 변의 길이는 각의 크기와 상관없어요.'],
    show: showData,
    picture: draw,
    render: renderRead,
    peek: peek('🔍 변을 벌려 보기', 'read', openSolve)
  });

  // ── 2관 각 만들기 ──

  function renderMake(ctx, box, p, next, extra, counter) {
    if (p.kind !== 'make') return false;
    var ui = ctx.ui;
    function dir(v) { return p.left ? 180 - v : v; } // 벌린 각 ↔ 변의 방향
    function keep(v) { return Math.max(5, Math.min(175, v)); }
    T.submitStep(ctx, box, p, {
      start: p.start,
      size: function (v) { return v === p.start ? 0 : v; },
      goal: function () { return p.target; },
      send: '✅ 다 만들었어요',
      empty: '버튼이나 눈금을 눌러 변을 움직여 봐요',
      glowText: '점선까지 움직여 봐요.',
      buttons: function (change, state) {
        var row = ui.el('div', 'mx-btn-row');
        row.appendChild(ui.button('➖ 조금 좁히기', 'mx-btn', function () { change(keep(state.value - 5)); }));
        row.appendChild(ui.button('➕ 조금 벌리기', 'mx-btn', function () { change(keep(state.value + 5)); }));
        return row;
      },
      draw: function (state, change) {
        return D.protractor(ui, {
          base: dir(0), ray: dir(state.value),
          goal: state.glow ? dir(state.glow) : undefined,
          onTap: function (v) { change(keep(dir(v))); }
        });
      }
    }, counted(next, extra, counter));
    return true;
  }

  // 각도기 없이 벌리며 이름이 바뀌는 곳을 본다
  function nameSolve(stage, ctx, p, done) {
    var ui = ctx.ui;
    var play = ui.el('div');
    stage.appendChild(play);
    play.appendChild(ui.guide('각을 천천히 벌려 봐요. 이름이 언제 바뀌는지 찾아봐요.'));
    var holder = ui.el('div');
    play.appendChild(holder);
    function paint(v) {
      holder.replaceChildren(D.angle(ui, { deg: v, turn: 0, guide: true, hold: true }), ui.el('p', 'ac-show', v + '° ' + C.KIND_NAMES[C.kind(v)]));
    }
    play.appendChild(slider(ui, 45, paint));
    paint(45);
    solveButton(stage, ctx, play, p, done);
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 각 만들기',
    icon: '✏️',
    sub: '예각·둔각·어림',
    say: '2관이에요. 직각보다 큰지 작은지 먼저 견줘 볼까요?',
    steps: ['직각과 먼저 견줘요', '직각보다 작으면 예각이에요', '직각보다 크면 둔각이에요'],
    why: ['✏️ 예각과 둔각', '0°보다 크고 직각(90°)보다 작은 각이 예각, 직각보다 크고 180°보다 작은 각이 둔각이에요. 각도의 합과 차는 자연수처럼 계산하고 °를 붙여요.'],
    show: showData,
    picture: draw,
    render: renderMake,
    peek: peek('🔍 이름이 바뀌는 곳 찾기', 'name', nameSolve)
  });

  // ── 3·4관 도형의 각 ──

  // 모퉁이를 모아 본 뒤 같은 도형으로 문제를 푼다. 사각형은 대각선도 그어 본다
  function cornerSolve(name, note) {
    return function (stage, ctx, p, done) {
      var ui = ctx.ui;
      var play = ui.el('div');
      stage.appendChild(play);
      var plain = { type: 'shape', angles: p.show.angles, pts: p.show.pts, labels: p.show.angles.map(function () { return ''; }), rights: p.show.rights, ext: -1 };
      var board = ui.el('div');
      var extra = ui.el('div');
      board.appendChild(D.shape(ui, plain));
      play.appendChild(board);
      var row = ui.el('div', 'mx-btn-row');
      row.appendChild(ui.button('✂️ ' + name + ' 모퉁이 모으기', 'mx-btn', function () {
        board.replaceChildren(D.shape(ui, plain));
        extra.replaceChildren(D.gather(ui, plain), ui.el('p', 'ac-sub', note));
        ctx.say(note);
      }));
      if (plain.angles.length === 4) {
        row.appendChild(ui.button('✏️ 대각선 긋기', 'mx-btn', function () {
          board.replaceChildren(D.shape(ui, plain, true));
          extra.replaceChildren(ui.el('p', 'ac-sub', '삼각형 2개가 생겨요. 180° + 180° = 360°예요.'));
          ctx.say('삼각형 두 개가 생겨요. 180도 더하기 180도는 360도예요.');
        }));
      }
      play.appendChild(row);
      play.appendChild(extra);
      solveButton(stage, ctx, play, p, done);
    };
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 삼각형 세 각',
    icon: '🔺',
    sub: '합은 180°',
    say: '3관이에요. 삼각형의 세 각을 모두 더하면 180도예요.',
    steps: ['세 각을 더하면 180°예요', '아는 각을 더해요', '180°에서 빼요'],
    why: ['🔺 왜 180°일까', '삼각형의 세 모퉁이를 잘라 한 점에 모으면 일직선이 돼요. 직선이 이루는 각은 180°라서, 어떤 삼각형이든 세 각의 합은 180°예요.'],
    show: showData,
    picture: draw,
    peek: peek('🔍 세 모퉁이 모으기', 'tri', cornerSolve('세', '세 모퉁이를 한 점에 모으면 일직선, 180°가 돼요.'))
  });

  var tab4 = practiceTab({
    num: 4,
    title: '4관 사각형 네 각',
    icon: '🔷',
    sub: '합은 360°',
    say: '4관이에요. 사각형의 네 각을 모두 더하면 360도예요.',
    steps: ['네 각을 더하면 360°예요', '아는 각을 더해요', '360°에서 빼요'],
    why: ['🔷 왜 360°일까', '대각선을 하나 그으면 삼각형 2개로 나뉘어요. 180° + 180° = 360°예요. 네 모퉁이를 한 점에 모으면 빈틈없이 한 바퀴가 돼요.'],
    show: showData,
    picture: draw,
    peek: peek('🔍 네 모퉁이 모으기', 'quad', cornerSolve('네', '네 모퉁이를 한 점에 모으면 한 바퀴, 360°가 돼요.'))
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'angles4',
      rememberTab: true,
      labs: [tab1, tab2, tab3, tab4],
      quiz: global.MathExplorerQuiz.create({
        grade: '4-1',
        unit: '2. 각도',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.AngleLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
