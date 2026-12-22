// 1-1 수학 「50까지의 수 탐험관」 1~4관·퀴즈 배틀 (window.Number50Labs) — docs/math_1-1_number50_spec.md
(function (global) {
  'use strict';

  var KEY = 'n50';
  var CORE = global.Number50Core;
  var DRILL = global.MathDrill;

  function J(v, type) { return global.MathExplorer.josa(String(v), type); }

  // 3지선다 한 번 묻기
  function ask(box, ctx, kind, s, extra, counter, next) {
    box.appendChild(DRILL.ask(ctx.ui, {
      prefix: KEY, kind: kind, question: s.question, answer: s.answer, wrongs: s.wrongs, hints: s.hints || {}, hint: s.hint,
      explain: s.explain, extra: extra, counter: counter, say: ctx.say, sayHint: true, onSolved: next
    }));
  }

  // 관 공통 틀 (문제 세 개가 한 판)
  function makeLab(num, spec) {
    return {
      title: spec.title, icon: spec.icon, sub: spec.sub,
      render: function (container, ctx) {
        var ui = ctx.ui;
        var card = ui.card(spec.title);
        card.appendChild(ui.guide(spec.guide));
        card.appendChild(DRILL.algo(ui, spec.algo));
        card.appendChild(DRILL.why(ui, spec.whyTitle, spec.whyBody));
        if (spec.peek) card.appendChild(DRILL.peek(ctx, spec.peek.label, spec.peek.render));
        var area = ui.el('div', 'tw-area');
        card.appendChild(area);
        container.appendChild(card);
        DRILL.rounds(area, ctx, {
          counterKey: KEY, perReward: 6, nextButton: true,
          makeRound: function () { return CORE.makeRound(num, Math.random); },
          renderProblem: function (box, p, next, extra, counter) { spec.problem(box, p, next, extra, counter, ctx); }
        });
      }
    };
  }

  /* ── 1관 10 만들기 ── */

  // 살펴보기: 낱개를 하나씩 넣으면 10개마다 묶음 막대로 바뀐다
  function renderGather(box, ctx) {
    var ui = ctx.ui;
    var goal = 10;
    var m = global.BaseTenDraw.model({ h: 0, t: 0, o: 0 });
    var talk = ui.el('p', 'n50-talk');
    talk.setAttribute('aria-live', 'polite');
    var goals = ui.el('div', 'n50-row');
    var starts = ui.el('div', 'n50-row');

    function total() { var s = m.get(); return s.t * 10 + s.o; }
    function tell(text, aloud) { talk.textContent = text; if (aloud) ctx.say(text); }
    function begin(n, text) {
      if (m.busy()) return;
      m.set(0, 0, n);
      tell(text || '낱개를 하나씩 넣어 ' + goal + '개를 모아 봐요.', Boolean(text));
      sync();
    }
    function sync() {
      addBtn.disabled = total() >= goal;
      Array.prototype.forEach.call(goals.children, function (b, i) { b.setAttribute('aria-pressed', goal === (i + 1) * 10 ? 'true' : 'false'); });
    }
    var addBtn = ui.button('➕ 낱개 1개 넣기', 'mx-btn primary', function () {
      if (m.busy() || total() >= goal) return;
      var s = m.get();
      m.set(0, s.t, s.o + 1);
      tell('지금 ' + total() + '개예요.');
      if (m.get().o < 10) return;
      addBtn.disabled = true;
      m.bundle('ones', function () {
        var done = total() >= goal;
        if (done) ctx.praise();
        tell(total() === 20 ? '10개씩 묶음 2개! 20은 이십 또는 스물이라고 읽어요.' : '10개씩 묶음 1개! 10은 십 또는 열이라고 읽어요.' + (done ? '' : ' 더 넣어 봐요.'), true);
        sync();
      });
    });
    [10, 20].forEach(function (g) {
      goals.appendChild(ui.button(g + '개 모으기', 'mx-btn', function () { if (!m.busy()) { goal = g; begin(0); } }));
    });
    [9, 8, 7, 6, 5, 4].forEach(function (n) {
      starts.appendChild(ui.button(n + '개부터', 'mx-btn', function () {
        if (m.busy()) return;
        goal = 10;
        begin(n, n + '개가 있어요. 10개가 될 때까지 넣어 봐요.');
      }));
    });
    [goals, m.el, talk, addBtn, starts, ui.button('🔄 다시 하기', 'mx-btn', function () { begin(0); })].forEach(function (e) { box.appendChild(e); });
    begin(0);
  }

  // 열 칸 상자: 찬 칸에는 번호, 빈칸은 점선
  function tenBox(ui, n) {
    var el = ui.el('div', 'n50-ten');
    var cells = [];
    for (var i = 0; i < 10; i += 1) {
      var c = ui.el('span', i < n ? 'n50-cube' : 'n50-cube is-empty', i < n ? String(i + 1) : '');
      cells.push(c);
      el.appendChild(c);
    }
    return {
      el: el,
      fill: function () {
        for (var k = n; k < 10; k += 1) { cells[k].classList.remove('is-empty'); cells[k].classList.add('is-new'); cells[k].textContent = String(k + 1); }
        el.classList.add('is-full');
      }
    };
  }

  var lab1 = makeLab(1, {
    title: '1관 10 만들기', icon: '🧊', sub: '몇 개 더?',
    guide: '낱개가 10개 모이면 10개씩 묶음 1개가 돼요. 몇 개가 더 있어야 할까요?',
    algo: ['지금 몇 개인지 세어요', '빈칸을 세면 더 필요한 수예요'],
    whyTitle: '10이 되는 짝꿍', whyBody: '9와 1, 8과 2, 7과 3, 6과 4, 5와 5를 모으면 10이에요.',
    peek: { label: '🧊 낱개 모아 보기', render: renderGather },
    problem: function (box, p, next, extra, counter, ctx) {
      var ten = tenBox(ctx.ui, p.n);
      box.appendChild(ten.el);
      ask(box, ctx, 'ten-' + p.n, {
        question: '낱개가 ' + p.n + '개 있어요. 10개가 되려면 몇 개 더 있어야 할까요?',
        answer: p.answerText,
        wrongs: CORE.wrongs(10 - p.n, [[p.n, 'have']], 1, 9),
        hints: { have: '지금 있는 수예요. 빈칸을 세어 봐요.' },
        hint: '빈칸을 하나씩 세어 봐요.',
        explain: J(p.n, 'gwa') + ' ' + J(p.answerText, 'eul') + ' 모으면 10이에요.'
      }, extra, counter, function () { ten.fill(); next(); });
    }
  });

  /* ── 2관 묶음과 낱개 ── */

  var lab2 = makeLab(2, {
    title: '2관 묶음과 낱개', icon: '📊', sub: '세어서 표 채우기',
    guide: '그림을 보고 10개씩 묶음, 낱개, 모두를 차례로 골라 표를 채워요.',
    algo: ['긴 막대는 10개씩 묶음이에요', '작은 조각은 낱개예요', '묶음 수를 앞에, 낱개 수를 뒤에 써요'],
    whyTitle: '묶음과 낱개', whyBody: '10개씩 묶음 2개는 20이에요. 낱개 4개가 더 있으면 24예요.',
    problem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var steps = CORE.gridSteps(p);
      var table = ui.el('div', 'n50-table');
      var cells = ['10개씩 묶음', '낱개', '모두'].map(function (name) {
        var col = ui.el('div', 'n50-cell');
        col.appendChild(ui.el('span', 'n50-cell-name', name));
        var v = ui.el('span', 'n50-cell-num', '?');
        col.appendChild(v);
        table.appendChild(col);
        return v;
      });
      box.appendChild(global.BaseTenDraw.picture(p.n));
      box.appendChild(table);
      var area = ui.el('div');
      box.appendChild(area);
      (function step(i) {
        cells[i].classList.add('is-asking');
        ask(area, ctx, 'grid-' + steps[i].id, steps[i], extra && i === 2, counter, function () {
          cells[i].textContent = steps[i].answer;
          cells[i].classList.remove('is-asking');
          if (i === 2) { next(); return; }
          area.replaceChildren(); // 폰에서 그림과 표가 화면에 남도록 지난 질문은 치운다
          step(i + 1);
        });
      })(0);
    }
  });

  /* ── 3관 선 잇기 ── */

  var HEADS = ['그림', '읽기', '숫자', '읽기'];
  var DEMO_MS = 300;

  function cardFace(ui, col, n) {
    if (col === 0) return global.BaseTenDraw.picture(n);
    return ui.el('span', 'n50-face', col === 1 ? CORE.readSino(n) : col === 2 ? String(n) : CORE.readNative(n));
  }

  var lab3 = {
    title: '3관 선 잇기', icon: '✏️', sub: '같은 수끼리',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('3관 선 잇기');
      card.appendChild(ui.guide('카드 하나를 누르고, 바로 옆 줄에서 같은 수를 누르면 줄이 이어져요. 옆으로 끌어도 돼요.'));
      var boardEl = ui.el('div', 'n50-board');
      var talk = ui.el('p', 'n50-talk');
      talk.setAttribute('aria-live', 'polite');
      var count = ui.el('p', 'n50-count');
      var doneBox = ui.el('div');
      var cards; var lines; var svg; var picked; var from; var dragged; var tracker; var shown; var run = 0;

      function tell(text, aloud) { talk.textContent = text; if (aloud) ctx.say(text); }
      function pick(c) {
        if (picked) picked.el.setAttribute('aria-pressed', 'false');
        picked = c;
        if (c) c.el.setAttribute('aria-pressed', 'true');
      }

      function draw() {
        if (!svg) return;
        svg.replaceChildren();
        var base = boardEl.getBoundingClientRect();
        lines.forEach(function (l) {
          var a = l.a.el.getBoundingClientRect();
          var b = l.b.el.getBoundingClientRect();
          svg.appendChild(ui.svg('line', { x1: a.right - base.left, y1: a.top + a.height / 2 - base.top, x2: b.left - base.left, y2: b.top + b.height / 2 - base.top, class: 'n50-line' }));
        });
        count.textContent = '이은 줄 ' + lines.length + ' / ' + CORE.LINES;
      }

      function add(a, b) {
        var l = a.col < b.col ? { a: a, b: b } : { a: b, b: a };
        if (lines.some(function (x) { return x.a === l.a && x.b === l.b; })) return false;
        lines.push(l);
        draw();
        return true;
      }

      function finish() {
        shown = true;
        tracker.done();
        ctx.praise();
        tell('모든 줄을 다 이었어요!', true);
        if (!ctx.isDone()) ctx.complete();
        if (doneBox.children.length) return;
        doneBox.appendChild(ui.doneBadge('같은 수끼리 모두 이었어요!'));
        if (ctx.hasNext && ctx.hasNext()) doneBox.appendChild(ui.button('다음 관 ▶', 'mx-btn n50-wide', function () { ctx.goNext(); }));
      }

      function join(a, b) {
        if (shown) return;
        var res = CORE.link(a, b);
        if (res === 'same') { pick(a === b ? null : b); return; }
        pick(null);
        if (res === 'far') { tell('바로 옆 줄끼리 이어요.', true); return; }
        if (res === 'wrong') {
          tracker.wrong(a.n + '-' + b.n);
          ctx.encourage();
          tell('같은 수를 나타내는 것끼리 이어요.', true);
          return;
        }
        if (!add(a, b)) return;
        tell(J(a.n, 'eun') + ' ' + CORE.readSino(a.n) + ', ' + CORE.readNative(a.n) + '.');
        if (lines.length === CORE.LINES) finish();
      }

      function cardAt(ev) {
        var hit = global.document.elementFromPoint ? global.document.elementFromPoint(ev.clientX, ev.clientY) : null;
        return cards.filter(function (c) { return hit && c.el.contains(hit); })[0] || null;
      }

      function open() {
        run += 1;
        var b = CORE.makeBoard(Math.random);
        cards = []; lines = []; picked = null; from = null; dragged = false; shown = false;
        tracker = DRILL.track(KEY, 'match');
        boardEl.replaceChildren();
        svg = ui.svg('svg', { class: 'n50-lines', 'aria-hidden': 'true' });
        boardEl.appendChild(svg);
        b.cols.forEach(function (list, col) {
          var colEl = ui.el('div', 'n50-col');
          colEl.appendChild(ui.el('span', 'n50-head', HEADS[col]));
          list.forEach(function (n) {
            var c = { col: col, n: n };
            c.el = ui.button('', 'n50-card', function () {
              if (dragged) { dragged = false; return; }
              if (shown) return;
              if (picked) join(picked, c); else pick(c);
            });
            if (col === 0) c.el.setAttribute('aria-label', '그림 10개씩 묶음 ' + Math.floor(n / 10) + '개, 낱개 ' + n % 10 + '개');
            c.el.setAttribute('aria-pressed', 'false');
            c.el.appendChild(cardFace(ui, col, n));
            c.el.addEventListener('pointerdown', function () { from = c; dragged = false; });
            cards.push(c);
            colEl.appendChild(c.el);
          });
          boardEl.appendChild(colEl);
        });
        tell('먼저 카드 하나를 눌러 봐요.');
        draw();
      }

      function onUp(ev) {
        var start = from;
        from = null;
        if (!start || shown) return;
        var end = cardAt(ev);
        if (!end || end === start) return;
        dragged = true;
        pick(null);
        join(start, end);
        global.setTimeout(function () { dragged = false; }, 0);
      }
      boardEl.addEventListener('pointerup', onUp);
      boardEl.addEventListener('pointercancel', function () { from = null; });
      // 손가락 끌기는 처음 누른 카드가 포인터를 붙잡으므로 놓아 준다
      boardEl.addEventListener('pointerdown', function (ev) {
        if (ev.target && ev.target.hasPointerCapture && ev.target.hasPointerCapture(ev.pointerId)) ev.target.releasePointerCapture(ev.pointerId);
      });

      // 풀이 보기: 차례로 이어 보여 주기만 하고 마친 것으로 세지 않는다
      function demo() {
        if (shown) return;
        shown = true;
        lines = [];
        pick(null);
        draw();
        tracker.hint();
        tell('같은 수끼리 이어 볼게요. 잘 보고 새 문제에서 해 봐요.', true);
        var mine = run;
        var pairs = [];
        cards.filter(function (c) { return c.col < 3; }).sort(function (a, b) { return a.n - b.n || a.col - b.col; }).forEach(function (a) {
          pairs.push([a, cards.filter(function (c) { return c.col === a.col + 1 && c.n === a.n; })[0]]);
        });
        (function one(i) {
          if (mine !== run || i >= pairs.length) return;
          add(pairs[i][0], pairs[i][1]);
          global.setTimeout(function () { one(i + 1); }, DEMO_MS);
        })(0);
      }

      var row = ui.el('div', 'n50-row');
      row.appendChild(ui.button('🔀 새 문제', 'mx-btn primary', open));
      row.appendChild(ui.button('🔄 다시 긋기', 'mx-btn', function () { if (!shown) { lines = []; pick(null); draw(); } }));
      row.appendChild(ui.button('🎬 풀이 보기', 'mx-btn', demo));
      [boardEl, count, talk, doneBox, row].forEach(function (e) { card.appendChild(e); });
      container.appendChild(card);
      open();
      if (global.ResizeObserver) new global.ResizeObserver(draw).observe(boardEl);
    }
  };

  /* ── 4관 기차와 크기 비교 ── */

  function renderTrain(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var track = ui.el('div', 'n50-train');
    var cars = [];
    for (var i = 0; i < CORE.CARS; i += 1) {
      var blank = p.blanks.indexOf(i) >= 0;
      var car = ui.el('span', blank ? 'n50-car is-blank' : 'n50-car', blank ? '?' : String(p.start + i));
      cars.push(car);
      track.appendChild(car);
    }
    var area = ui.el('div');
    box.appendChild(track);
    box.appendChild(area);
    (function step(k) {
      var at = p.blanks[k];
      var last = k === p.blanks.length - 1;
      cars[at].classList.add('is-asking');
      ask(area, ctx, 'train', CORE.trainStep(p, at), extra && last, counter, function () {
        cars[at].textContent = String(p.start + at);
        cars[at].classList.remove('is-asking', 'is-blank');
        if (last) { track.classList.add('is-go'); next(); return; }
        area.replaceChildren();
        step(k + 1);
      });
    })(0);
  }

  var lab4 = makeLab(4, {
    title: '4관 기차와 크기 비교', icon: '🚂', sub: '순서와 크기',
    guide: '기차의 빈칸에 알맞은 수를 넣고, 두 수의 크기를 비교해 봐요.',
    algo: ['오른쪽으로 갈수록 1씩 커져요', '크기는 10개씩 묶음 수부터 비교해요', '묶음 수가 같으면 낱개를 비교해요'],
    whyTitle: '수의 순서와 크기', whyBody: '수를 차례로 세면 뒤에 나오는 수가 더 커요. 32는 29보다 뒤에 나오니까 더 커요.',
    problem: function (box, p, next, extra, counter, ctx) {
      if (p.kind === 'train') { renderTrain(box, p, next, extra, counter, ctx); return; }
      ask(box, ctx, p.kind, CORE.compareStep(p), extra, counter, next);
    }
  });

  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4],
      quiz: global.MathExplorerQuiz.create({
        grade: '1-1',
        unit: '5. 50까지의 수',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true
      })
    });
  }

  global.Number50Labs = { mount: mount };
  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
