// 초등 3학년 1학기 분수와 소수 첫걸음 탐험관: 1~4관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §8)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
(function (global) {
  'use strict';

  var C = global.FracDec3Core;
  var P = global.FracDec3Practice;
  var D = global.FracDec3Draw;
  var T = global.MathPracticeTab.create(P);
  var practiceTab = T.practiceTab;
  var askPlain = T.askPlain;
  var explore = global.MathPracticeTab.explore;

  function ri(min, max) { return min + Math.floor(Math.random() * (max - min + 1)); }

  // 문제 위에 놓는 자료
  function showData(ui, p) {
    var s = p.show;
    if (!s) return null;
    if (s.type === 'shape') return D.shape(ui, s);
    if (s.type === 'cmp') return D.cmp(ui, s);
    return D.line(ui, { from: 0, to: 2, start: s.start, len: s.len });
  }

  // 처음 틀리면 펴지는 그림
  function helpPicture(ui, pic) {
    if (pic.type === 'shape') return D.shape(ui, pic);
    if (pic.type === 'bars') return D.bars(ui, pic.list, pic.plain);
    if (pic.type === 'tiles') return D.tiles(ui, pic.count);
    if (pic.type === 'stack') return D.stack(ui, pic.list);
    return D.line(ui, pic);
  }

  // ── 내고 확인하는 문제: 그림을 고치고 [다 했어요]를 눌러야 맞았는지 본다. 지금 몇인지는 글로 알려 주지 않는다 ──
  // o: { start, size(값) → 조각·칸 수, draw(상태 { value, glow, fixed }, 바꾸기 함수) → 그림, buttons?(바꾸기 함수, 상태) → 조작 버튼 줄,
  //      goal(값) → 정답 자리, send: 내기 버튼 글, empty: 아무것도 안 했을 때 할 말, glowText: 정답 자리를 보일 때 할 말 }
  function submitStep(ctx, box, p, o, next) {
    var ui = ctx.ui;
    var M = global.MathDrill;
    var tracker = M.track(P.PREFIX, p.kind);
    var state = { value: o.start, glow: null, fixed: false };
    var last = null; // 마지막으로 낸 틀린 답. 고치지 않고 또 내면 다시 세지 않는다
    box.appendChild(ui.fill(ui.el('p', 'mx-question'), p.question));
    var holder = ui.el('div');
    box.appendChild(holder);
    if (o.buttons) box.appendChild(o.buttons(change, state));
    var send = ui.button(o.send, 'mx-btn primary fd-send', submit);
    box.appendChild(send);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;
    var stage = M.hintStage(ui, {
      hintEl: hintEl,
      solution: function () { return p.explain + ' ' + o.glowText; },
      onSolution: function () {
        state.glow = o.goal(state.value); // 한 번 정한 자리는 고치는 동안 바뀌지 않는다
        tracker.hint();
        paint();
      }
    });
    box.appendChild(hintEl);
    box.appendChild(stage.btn);

    function paint() { holder.replaceChildren(o.draw(state, change)); }
    function change(value) {
      if (state.fixed) return;
      state.value = value;
      paint();
    }
    function submit() {
      if (state.fixed) return;
      var got = o.size(state.value);
      if (got === 0) { ui.hint(hintEl, '💡 ' + o.empty); return; }
      if (got === p.target) {
        state.fixed = true;
        state.glow = null;
        send.hidden = true;
        ctx.praise();
        stage.done();
        ui.hint(hintEl, '✨ ' + p.explain);
        tracker.done();
        paint();
        next();
        return;
      }
      if (got === last) { stage.again(); return; }
      last = got;
      tracker.wrong(String(got));
      ctx.encourage();
      stage.wrong(P.submitHint(p, got));
    }
    paint();
  }

  function counted(next, extra, counter) {
    return function () {
      if (extra) counter.add();
      next();
    };
  }

  // ── 1관 피자 분수 ──

  function drawFigs(ui, p, state, pick) {
    var box = ui.el('div', 'fd-figs is-' + p.figs[0].form);
    p.figs.forEach(function (f) {
      var cls = 'fd-fig' + (state.off[f.key] ? ' is-off' : '') + (state.glow === f.key ? ' mx-glow' : '') + (state.fixed && f.key === p.answerText ? ' is-right' : '');
      var b = ui.el('button', cls);
      b.type = 'button';
      b.disabled = !!(state.fixed || state.off[f.key]);
      b.dataset.key = f.key;
      b.setAttribute('aria-label', '그림');
      b.appendChild(D.shape(ui, { form: f.form, sizes: f.sizes, on: f.on, height: 44 }));
      b.addEventListener('click', function () { pick(f.key); });
      box.appendChild(b);
    });
    return box;
  }

  // 정답 자리: 이미 칠한 조각을 살리고 모자라면 앞에서부터 채운다
  function glowOf(on, p) {
    var out = on.slice(0, p.target);
    for (var i = 0; i < p.d && out.length < p.target; i += 1) if (out.indexOf(i) < 0) out.push(i);
    return out;
  }

  function toggle(list, i) { return list.indexOf(i) >= 0 ? list.filter(function (k) { return k !== i; }) : list.concat(i); }

  function renderPizza(ctx, box, p, next, extra, counter) {
    if (p.kind === 'equal') {
      T.tapStep(ctx, box, p, {
        wrongs: 2,
        hint: P.tapHint,
        paint: function (state, pick) { return drawFigs(ctx.ui, p, state, pick); }
      }, counted(next, extra, counter));
      ctx.ui.fill(box.querySelector('.mx-question'), p.question);
      return true;
    }
    if (p.kind !== 'paint') return false;
    submitStep(ctx, box, p, {
      start: [],
      size: function (on) { return on.length; },
      goal: function (on) { return glowOf(on, p); },
      send: '🎨 다 칠했어요',
      empty: '조각을 눌러서 칠해 봐요',
      glowText: '반짝이는 조각만 칠해 봐요.',
      draw: function (state, change) {
        return D.shape(ctx.ui, {
          form: p.form, d: p.d, on: state.value,
          glow: state.glow,
          onTap: state.fixed ? null : function (i) { change(toggle(state.value, i)); }
        });
      }
    }, counted(next, extra, counter));
    return true;
  }

  // 몇 조각으로 나눌지 고르고 조각을 눌러 분수가 바뀌는 것을 본다
  function pizzaSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var d = it.d;
    var on = [0];
    var play = ui.el('div');
    stage.appendChild(play);
    play.appendChild(ui.guide('몇 조각으로 나눌지 고르고, 조각을 눌러 칠해 봐요.'));
    var row = ui.el('div', 'mx-btn-row');
    var picks = [2, 3, 4, 6, 8].map(function (k) {
      var b = ui.button(k + '조각', 'mx-btn fd-pick', function () { d = k; on = on.filter(function (i) { return i < k; }); paint(); });
      row.appendChild(b);
      return { k: k, b: b };
    });
    play.appendChild(row);
    var holder = ui.el('div');
    play.appendChild(holder);
    function paint() {
      picks.forEach(function (x) { x.b.classList.toggle('active', x.k === d); });
      var text = ui.el('p', 'fd-show');
      ui.fill(text, '전체 ' + d + '조각 중 ' + on.length + '조각' + (on.length ? ' = ' + on.length + '/' + d : ''));
      holder.replaceChildren(D.shape(ui, { form: 'pie', d: d, on: on, onTap: function (i) { on = toggle(on, i); paint(); } }), text);
    }
    var btn = ui.button('✏️ 한 문제 풀기', 'mx-btn primary', function () {
      btn.hidden = true;
      play.replaceChildren(); // 갖고 놀던 피자와 문제의 그림이 섞이지 않게
      stage.appendChild(showData(ui, it.p));
      askPlain(stage, ctx, it.p, done);
    });
    stage.appendChild(btn);
    paint();
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 피자 분수',
    icon: '🍕',
    sub: '분모와 분자',
    say: '1관이에요. 똑같이 나누었는지 먼저 볼까요?',
    steps: ['똑같이 나누었는지 봐요', '전체 조각 수를 아래에 써요', '색칠한 조각 수를 위에 써요'],
    why: ['🍕 분모와 분자', '피자를 똑같이 나눈 전체 조각 수가 분모, 그중 색칠한 조각 수가 분자예요. 4조각 중 3조각은 3/4이에요. 조각의 크기가 다르면 분수로 쓸 수 없어요.'],
    show: showData,
    picture: helpPicture,
    render: renderPizza,
    peek: {
      label: '🔍 똑같이 나눠 보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: { d: 4, p: P.makeProblem('read', Math.random, { form: 'pie', d: 4, on: [0, 1, 2] }) },
          makeNext: function () { return { d: 8, p: P.makeProblem('read') }; },
          solve: pizzaSolve
        });
      }
    }
  });

  // ── 2관 분수의 이름: 단위분수와 크기 ──

  function thinSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var d = 2;
    stage.appendChild(ui.guide('똑같은 막대를 더 잘게 나눠요. 한 조각이 어떻게 되는지 봐요.'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() {
      var list = [];
      for (var k = 2; k <= d; k += 1) list.push({ n: 1, d: k });
      holder.replaceChildren(D.bars(ui, list));
    }
    var btn = ui.button('🔪 더 잘게 나누기', 'mx-btn primary', function () {
      if (d >= 8) return;
      d += 1;
      paint();
      if (d < 8) return;
      btn.hidden = true;
      askPlain(stage, ctx, it, done);
    });
    stage.appendChild(btn);
    paint();
  }

  // 3-2에서 배우지만 퀴즈에 나오는 이름 (퀴즈 자료 math_3-1_6.json Q04·Q05)
  function laterNames(ui) {
    var box = ui.el('div', 'fd-names');
    box.appendChild(ui.el('p', 'fd-names-title', '🏷️ 3학년 2학기에 만날 이름'));
    ['진분수: 분자가 분모보다 작아요. 3/4', '가분수: 분자가 분모와 같거나 커요. 5/4', '대분수: 자연수와 진분수가 함께 있어요. 1과 1/4'].forEach(function (t) {
      box.appendChild(ui.fill(ui.el('p'), t));
    });
    return box;
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 분수의 이름',
    icon: '✨',
    sub: '단위분수와 크기',
    say: '2관이에요. 분모가 같은지 먼저 볼까요?',
    steps: ['분모가 같은지 봐요', '분모가 같으면 분자가 큰 쪽이 커요', '분자가 1이면 분모가 작은 쪽이 커요'],
    why: ['✨ 단위분수', '1/2, 1/3, 1/4처럼 분자가 1인 분수를 단위분수라고 해요. 많이 나눌수록 한 조각이 작아지니 1/2은 1/4보다 커요. 분모가 같으면 조각의 크기가 같아서 개수만 견주면 돼요.'],
    show: showData,
    picture: helpPicture,
    peek: {
      label: '🔍 더 잘게 나눠 보기',
      render: function (box, ctx) {
        var play = ctx.ui.el('div');
        box.appendChild(play);
        box.appendChild(laterNames(ctx.ui));
        explore(play, ctx, {
          first: P.makeProblem('unit', Math.random, { list: [3, 5, 8], big: true }),
          makeNext: function () { return P.makeProblem('unit'); },
          solve: thinSolve
        });
      }
    }
  });

  // ── 3관 0.1 수직선 ──

  function renderMark(ctx, box, p, next, extra, counter) {
    if (p.kind !== 'mark') return false;
    var ui = ctx.ui;
    submitStep(ctx, box, p, {
      start: 0,
      size: Number,
      goal: function () { return p.target; },
      send: '📏 다 맞췄어요',
      empty: '버튼을 눌러 막대를 늘려 봐요',
      glowText: '점선까지 맞춰 봐요.',
      buttons: function (change, state) {
        var row = ui.el('div', 'mx-btn-row');
        row.appendChild(ui.button('➖ 0.1', 'mx-btn', function () { if (state.value > 0) change(state.value - 1); }));
        row.appendChild(ui.button('➕ 0.1', 'mx-btn', function () { if (state.value < 20) change(state.value + 1); }));
        return row;
      },
      draw: function (state, change) {
        return D.line(ui, { from: 0, to: 2, start: 0, len: state.value, goal: state.glow || undefined, onTap: change });
      }
    }, counted(next, extra, counter));
    return true;
  }

  function gatherSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var t = 0;
    stage.appendChild(ui.guide('0.1씩 더하며 소수와 분수가 함께 바뀌는 것을 봐요.'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() {
      var text = ui.el('p', 'fd-show');
      // 1보다 큰 분수의 꼴(1과 2/10)은 3-2에서 배우므로 1부터는 소수만
      ui.fill(text, t === 0 ? '0' : t + '칸 = ' + C.decimalText(t) + (t < 10 ? ' = ' + C.tenthsToken(t) : ''));
      holder.replaceChildren(D.line(ui, { from: 0, to: 2, start: 0, len: t }), text);
    }
    var btn = ui.button('➕ 0.1 더하기', 'mx-btn primary', function () {
      if (t >= it.goal) return;
      t += 1;
      paint();
      if (t < it.goal) return;
      btn.hidden = true;
      askPlain(stage, ctx, it.p, done);
    });
    stage.appendChild(btn);
    paint();
  }

  function gather(goal, t) { return { goal: goal, p: P.makeProblem('tenth', Math.random, { t: t }) }; }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 0.1 수직선',
    icon: '📏',
    sub: '1/10 = 0.1',
    say: '3관이에요. 한 칸이 0.1인 수직선이에요.',
    steps: ['1을 똑같이 10칸으로 나눠요', '한 칸이 0.1이에요', '10칸이 모이면 1이에요'],
    why: ['📏 0.1은 얼마일까', '1을 똑같이 10칸으로 나눈 한 칸은 1/10이에요. 1/10을 0.1이라 쓰고 영 점 일이라고 읽어요. 0.1이 10개 모이면 1이 되고, 13개 모이면 1.3이 돼요.'],
    show: showData,
    picture: helpPicture,
    render: renderMark,
    peek: {
      label: '🔍 0.1씩 모아 보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: gather(12, 14),
          makeNext: function () { return gather(ri(11, 14), ri(1, 3) * 10 + ri(2, 9)); },
          solve: gatherSolve
        });
      }
    }
  });

  // ── 4관 소수 막대 재기 ──

  function growSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var mm = 0;
    stage.appendChild(ui.guide(it.cm + ' cm에서 시작해 1 mm씩 늘려요. 세 가지로 쓴 길이가 함께 바뀌어요.'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() {
      var t = it.cm * 10 + mm;
      var text = mm ? it.cm + ' cm ' + mm + ' mm = ' + t + ' mm = ' + C.decimalText(t) + ' cm' : it.cm + ' cm = ' + t + ' mm';
      holder.replaceChildren(D.line(ui, { from: it.cm, to: it.cm + 1, unit: 'cm', start: it.cm * 10, len: mm, at: t }), ui.el('p', 'fd-show', text));
    }
    var btn = ui.button('➕ 1 mm 늘리기', 'mx-btn primary', function () {
      if (mm >= it.goal) return;
      mm += 1;
      paint();
      if (mm < it.goal) return;
      btn.hidden = true;
      askPlain(stage, ctx, it.p, done);
    });
    stage.appendChild(btn);
    paint();
  }

  function grow(cm, goal, t) { return { cm: cm, goal: goal, p: P.makeProblem('cm', Math.random, { t: t }) }; }

  var tab4 = practiceTab({
    num: 4,
    title: '4관 소수 막대 재기',
    icon: '🎲',
    sub: '칸 수 세기',
    say: '4관이에요. 막대가 어디에서 시작하는지 먼저 볼까요?',
    steps: ['시작과 끝을 봐요', '사이의 칸을 세요', '1 mm는 0.1 cm예요'],
    why: ['🎲 칸을 세는 까닭', '막대가 0에서 시작하지 않으면 끝의 숫자는 길이가 아니에요. 시작부터 끝까지 칸을 세어요. 자에서는 1 cm를 10칸으로 나눈 한 칸이 1 mm라서 1 mm는 0.1 cm예요.'],
    show: showData,
    picture: helpPicture,
    peek: {
      label: '🔍 1 mm씩 늘려 보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: grow(3, 5, 37),
          makeNext: function () { return grow(ri(1, 8), ri(3, 8), ri(1, 9) * 10 + ri(1, 9)); },
          solve: growSolve
        });
      }
    }
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'fracdec3',
      fractions: true,
      rememberTab: true,
      labs: [tab1, tab2, tab3, tab4],
      quiz: global.MathExplorerQuiz.create({
        grade: '3-1',
        unit: '6. 분수와 소수',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.FracDec3Labs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
