// 초등 3학년 길이와 시간 탐험관: 1~4관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §5)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → time_clock-draw → draw → labs
(function (global) {
  'use strict';

  var C = global.LenTimeCore;
  var P = global.LenTimePractice;
  var D = global.LenTimeDraw;
  var practiceTab = global.MathPracticeTab.create(P).practiceTab;
  var explore = global.MathPracticeTab.explore;

  function showData(ui, p) {
    if (!p.show) return null;
    return p.show.type === 'ruler' ? D.ruler(ui, p.show.bar) : D.hand(ui, p.show.sec);
  }

  function helpPicture(ui, pic) {
    return pic.type === 'zoom' ? D.zoom(ui, pic.bar) : D.pack(ui, pic);
  }

  // 살펴보기의 3지선다: 연습과 같은 문제 부품, 기록은 남지 않는다
  function askPlain(stage, ctx, p, done) {
    var hints = P.hintsOf(p);
    stage.appendChild(ctx.ui.choiceQuestion({
      question: p.question,
      choices: [p.answerText, p.wrongs[0].token, p.wrongs[1].token],
      answer: 0,
      hint: function (i) { return i > 0 ? hints[p.wrongs[i - 1].mistake] : ''; },
      explain: p.explain,
      onSolved: done
    }));
  }

  // ── 1관 자로 재기 ──
  var tab1 = practiceTab({
    num: 1,
    title: '1관 자로 재기',
    icon: '📏',
    sub: '1cm = 10mm',
    say: '1관이에요. 막대가 어디에서 시작하는지 먼저 볼까요?',
    steps: ['막대가 시작하는 눈금을 봐요', '1cm가 몇 개인지 세어요', '남은 작은 눈금은 한 칸에 1mm예요'],
    why: ['📏 1mm', '자에서 1cm를 작은 눈금 10칸으로 똑같이 나눈 한 칸의 길이가 1mm예요. 1cm는 10mm예요. 막대가 눈금 0에서 시작하지 않으면 시작 눈금부터 끝 눈금까지 몇 칸인지 세어요.'],
    show: showData,
    picture: helpPicture,
    peek: {
      label: '🔍 크게 보며 재기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: P.makeProblem('read-zero'),
          makeNext: function () { return P.makeProblem('read-off'); },
          solve: function (stage, c, p, done) {
            stage.appendChild(D.ruler(c.ui, p.show.bar));
            stage.appendChild(D.zoom(c.ui, p.show.bar));
            askPlain(stage, c, p, done);
          }
        });
      }
    }
  });

  // ── 2관 단위 바꾸기 ──
  function unitTable(ui) {
    var table = ui.el('div', 'lt-unit-table');
    [['1cm', '10mm'], ['1m', '100cm'], ['1km', '1000m']].forEach(function (p) {
      var cell = ui.el('div', 'lt-unit-cell');
      cell.appendChild(ui.el('span', 'lt-unit-big', p[0]));
      cell.appendChild(ui.el('span', 'lt-unit-eq', '='));
      cell.appendChild(ui.el('span', 'lt-unit-small', p[1]));
      table.appendChild(cell);
    });
    return table;
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 단위 바꾸기',
    icon: '🔁',
    sub: 'mm·cm·m·km',
    say: '2관이에요. 큰 단위를 먼저 작은 단위로 바꿔 볼까요?',
    steps: ['큰 단위를 먼저 바꿔요 (2km → 2000m)', '남은 수를 더해요 (2000m와 30m)', '자리를 맞춰 써요 (2030m)'],
    head: unitTable,
    why: ['🔁 1km', '1000m를 1km라고 해요. 1km 200m는 1200m와 같아요. 작은 단위로는 1cm가 10mm예요. 바꿀 때는 큰 단위를 먼저 작은 단위로 바꾸고, 남은 수를 자리에 맞춰 더해요.']
  });

  // ── 3관 1초 감각 ──

  function clockText(ms) {
    var t = Math.floor(ms / 100);
    return Math.floor(t / 10) + '.' + (t % 10) + '초';
  }

  // 초 멈추기: 맞고 틀림을 매기지 않는다. watch면 초시계를 보면서 센다. onStop은 처음 멈췄을 때 한 번
  function stopWatch(box, ctx, target, watch, onStop) {
    var ui = ctx.ui;
    box.appendChild(ui.el('p', 'mx-question', (watch ? '초시계를 보면서 ' : '마음속으로 세다가 ') + target + '초가 되면 멈춰 보세요.'));
    var face = ui.el('div', 'lt-watch', '⏱️ 준비');
    box.appendChild(face);
    var row = ui.el('div', 'mx-btn-row');
    box.appendChild(row);
    var hint = ui.el('div', 'mx-hint');
    hint.hidden = true;
    box.appendChild(hint);
    var startAt = 0;
    var timer = null;
    var running = false;
    var told = false;

    function stopTicker() {
      if (timer) global.clearInterval(timer);
      timer = null;
    }
    function tick() {
      if (!face.isConnected) { stopTicker(); return; } // 관을 떠나면 초시계도 멈춘다
      face.textContent = '⏱️ ' + clockText(Date.now() - startAt);
    }
    function start() {
      running = true;
      startAt = Date.now();
      go.textContent = '■ 멈춤';
      ui.hint(hint, '');
      face.classList.add('is-running');
      if (watch) {
        tick();
        timer = global.setInterval(tick, 100);
      } else {
        face.textContent = '⏳ 마음속으로 세는 중…';
      }
    }
    function stop() {
      var j = C.judgeSense(target, Date.now() - startAt);
      running = false;
      stopTicker();
      face.classList.remove('is-running');
      face.textContent = '⏱️ ' + j.shown;
      go.textContent = '🔁 한 번 더 해 보기';
      if (j.ok) ctx.praise();
      ui.hint(hint, j.diffTenth === 0 ? '✨ 딱 ' + target + '초에 멈췄어요!'
        : (j.ok ? '✨ ' : '⏱️ ') + j.shown + '에 멈췄어요. 목표보다 ' + j.diffText + ' ' + (j.early ? '빨랐어요.' : '늦었어요.'));
      if (!told) {
        told = true;
        if (onStop) onStop(row);
      }
    }
    var go = ui.button('▶ 시작', 'mx-btn primary lt-go', function () { if (running) stop(); else start(); });
    row.appendChild(go);
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 1초 감각',
    icon: '⏱️',
    sub: '보지 않고 멈추기',
    say: '3관이에요. 초바늘이 가리키는 곳을 읽어 볼까요?',
    steps: ['작은 눈금 한 칸이 1초예요', '숫자에서 다음 숫자까지는 5초예요', '초바늘이 한 바퀴 돌면 60초, 1분이에요'],
    why: ['⏱️ 1초', '초바늘이 작은 눈금 한 칸을 가는 동안이 1초예요. 초바늘이 한 바퀴 도는 60초가 1분이에요. 「하나, 둘, 셋」을 천천히 세면 한 번에 1초쯤이에요.'],
    show: showData,
    render: function (ctx, box, p, next) {
      if (p.kind !== 'stop') return false;
      stopWatch(box, ctx, p.target, false, function (row) {
        var btn = ctx.ui.button('다음 ▶', 'mx-btn', function () {
          btn.hidden = true;
          next();
        });
        row.appendChild(btn);
      });
      return true;
    },
    peek: {
      label: '👀 초시계를 보면서 세어 보기',
      render: function (box, ctx) { stopWatch(box, ctx, 10, true); }
    }
  });

  // ── 4관 시간 계산 ──

  // 살펴보기: 긴 띠에서 60초씩 묶어 낸 다음 몇 분 몇 초인지 답한다
  function packProblem(stage, ctx, p, done) {
    var ui = ctx.ui;
    var all = Math.floor(p.pic.sec / 60);
    var packed = 0;
    stage.appendChild(ui.guide(p.pic.sec + '초를 60초씩 묶어 볼까요?'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() { holder.replaceChildren(D.pack(ui, p.pic, packed)); }
    var row = ui.el('div', 'mx-btn-row');
    var btn = ui.button('📦 60초 묶기', 'mx-btn primary', function () {
      packed += 1;
      paint();
      if (packed < all) return;
      btn.hidden = true;
      askPlain(stage, ctx, p, done);
    });
    row.appendChild(btn);
    stage.appendChild(row);
    paint();
  }

  function hundredFirst() {
    var p;
    do { p = P.makeProblem('to-min'); } while (p.pic.sec !== 100);
    return p;
  }

  var tab4 = practiceTab({
    num: 4,
    title: '4관 시간 계산',
    icon: '🕰️',
    sub: '1분 = 60초',
    say: '4관이에요. 1분은 60초예요. 초끼리 먼저 계산해 볼까요?',
    steps: ['초는 초끼리, 분은 분끼리 계산해요', '60초가 되면 1분으로 올려요', '초끼리 뺄 수 없으면 1분을 60초로 내려요'],
    why: ['🕰️ 시간의 덧셈과 뺄셈', '1분은 60초예요. 시간을 더하고 뺄 때는 초는 초끼리, 분은 분끼리 계산해요. 초끼리 더해 60초가 되거나 넘으면 60초를 1분으로 받아올리고, 초끼리 뺄 수 없으면 1분을 60초로 받아내려요.'],
    picture: helpPicture,
    peek: {
      label: '🔍 60초씩 묶어 보기',
      render: function (box, ctx) {
        explore(box, ctx, { first: hundredFirst(), makeNext: function () { return P.makeProblem('to-min'); }, solve: packProblem });
      }
    }
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'lentime3',
      rememberTab: true,
      labs: [tab1, tab2, tab3, tab4],
      quiz: global.MathExplorerQuiz.create({
        grade: '3-1',
        unit: '5. 길이와 시간',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.LenTimeLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
