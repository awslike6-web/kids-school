// 1-2 수학 「시계와 규칙 탐험관」 1~4관·퀴즈 배틀 (window.ClockRulesLabs) — docs/math_1-2_clock_rules_spec.md
// 초안: 안티그래비티 Helium, 검토: Claude
(function (global) {
  'use strict';

  var KEY = 'clock';
  var CORE = global.ClockRulesCore;

  // CORE.speakText로 그림 글자·기호를 말로 바꿔 읽는다
  function sayFor(ctx) {
    return function (text) {
      if (!ctx || typeof ctx.say !== 'function' || !text) return;
      var clean = CORE && typeof CORE.speakText === 'function'
        ? CORE.speakText(String(text))
        : String(text);
      if (clean) ctx.say(clean);
    };
  }

  // 관 공통 틀 (number9-labs 본보기)
  function makeLab(num, spec) {
    return {
      title: spec.title,
      icon: spec.icon,
      sub: spec.sub,
      render: function (container, ctx) {
        var ui = ctx.ui;
        var card = ui.card(spec.title);
        card.appendChild(ui.guide(spec.guide));
        card.appendChild(global.MathDrill.algo(ui, spec.algo));
        card.appendChild(global.MathDrill.why(ui, spec.whyTitle, spec.whyBody));
        if (spec.afterWhy) spec.afterWhy(card, ctx);
        var area = ui.el('div', 'tw-area');
        card.appendChild(area);
        container.appendChild(card);
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          perReward: 6,
          nextButton: true,
          makeRound: function () { return CORE.makeRound(num, Math.random); },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(box, p, next, extra, counter, ctx);
          }
        });
      }
    };
  }

  // 1관 미리 보기: 끌 수 있는 시계
  function renderClockPeek(box, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var total = 630;
    var timeEl = ui.el('div', 'cr-time');
    var zoneEl = ui.el('div', 'cr-zone');

    var clk = global.ClockDraw.clock({
      h: 10,
      m: 30,
      step: 1,
      draggable: true,
      hourHint: true,
      onChange: function (pos) {
        total = CORE.turn(total, pos.m);
        sync();
      }
    });

    function sync() {
      var parts = CORE.timeParts(total);
      clk.set(parts.h, parts.m);
      timeEl.textContent = CORE.timeText(parts.h, parts.m);
      zoneEl.textContent = CORE.zoneText(parts.h, parts.m);
    }

    clk.el.setAttribute('tabindex', '0');
    clk.el.addEventListener('keydown', function (ev) {
      var d = 0;
      if (ev.key === 'ArrowLeft' || ev.key === 'ArrowDown') d = -1;
      else if (ev.key === 'ArrowRight' || ev.key === 'ArrowUp') d = 1;
      if (!d) return;
      ev.preventDefault();
      total += d;
      sync();
    });

    var row = ui.el('div', 'cr-turn-row');
    [-30, -1, 1, 30].forEach(function (d) {
      var label = (d > 0 ? '+' : '') + d + '분';
      row.appendChild(ui.button(label, 'mx-btn', function () {
        total += d;
        sync();
      }));
    });

    box.appendChild(clk.el);
    box.appendChild(timeEl);
    box.appendChild(zoneEl);
    box.appendChild(row);
    box.appendChild(ui.button('🔊 들어 보기', 'mx-btn', function () {
      var p = CORE.timeParts(total);
      say(CORE.timeText(p.h, p.m) + '. ' + CORE.zoneText(p.h, p.m));
    }));
    sync();
  }

  // 1관: 🕒 시계 읽기
  var lab1 = makeLab(1, {
    title: '1관 시계 읽기',
    icon: '🕒',
    sub: '정각과 30분',
    guide: '짧은바늘과 긴바늘을 보고 몇 시인지, 몇 시 30분인지 읽어요.',
    algo: ['긴바늘이 12면 몇 시, 6이면 몇 시 30분이에요', '짧은바늘이 지나온 숫자를 먼저 읽어요'],
    whyTitle: '시계 바늘 읽기',
    whyBody: '긴바늘이 한 바퀴 돌면 짧은바늘이 다음 숫자로 가요. 30분일 때는 두 숫자 가운데쯤에 있어요.',
    afterWhy: function (card, ctx) {
      card.appendChild(global.MathDrill.peek(ctx, '🕒 시계 돌려 보기', renderClockPeek));
    },
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var clk = global.ClockDraw.clock({ h: p.h, m: p.m, hourHint: true });
      clk.el.classList.add('cr-hide-zone');
      box.appendChild(clk.el);
      box.appendChild(global.MathDrill.ask(ctx.ui, {
        prefix: 'clock',
        kind: p.log,
        question: p.question,
        answer: p.answerText,
        wrongs: CORE.wrongChoices(p),
        hints: CORE.HINTS,
        explain: p.explain,
        extra: extra,
        counter: counter,
        say: sayFor(ctx),
        sayHint: true,
        column: true,
        onWrong: function () { clk.el.classList.remove('cr-hide-zone'); },
        onSolved: function () {
          clk.el.classList.remove('cr-hide-zone');
          next();
        }
      }));
    }
  });

  // 2관: 📿 규칙 만들기 (진도·학습 기록 없이 서로 다른 규칙 3개 찾기)
  var lab2 = {
    title: '2관 규칙 만들기',
    icon: '📿',
    sub: '기차와 팔찌',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var family = CORE.FAMILIES[0];
      var mode = 'train';
      var beads = [];
      var found = null;
      var seen = {};
      var done = false;

      var card = ui.card('2관 규칙 만들기');
      card.appendChild(ui.guide('구슬을 이어 붙여 같은 마디가 두 번 이상 나오게 만들어 봐요.'));
      var famRow = ui.el('div', 'cr-pick-row');
      var modeRow = ui.el('div', 'cr-pick-row');
      var paletteEl = ui.el('div', 'cr-palette');
      var beadsEl = ui.el('div', 'cr-beads');
      var stampsEl = ui.el('div', 'cr-stamps');
      var talkEl = ui.el('p', 'cr-talk', '구슬을 누르면 빼낼 수 있어요. 같은 마디를 두 번 이상 만들어 봐요.');
      talkEl.setAttribute('aria-live', 'polite');
      var actRow = ui.el('div', 'cr-pick-row');
      var doneBox = ui.el('div');

      var findBtn = ui.button('코코야, 규칙을 찾아줘!', 'mx-btn primary', function () {
        var res = CORE.findRepeat(beads);
        if (!res) {
          found = null;
          nextBtn.disabled = true;
          var miss = '아직 반복 마디를 찾기 어려워요. 같은 순서가 두 번 이어지도록 만들어 볼까요?';
          talkEl.textContent = miss;
          ctx.encourage();
          say(miss);
          return;
        }
        found = res;
        nextBtn.disabled = false;
        var id = res.unit.join(',');
        var msg = '반복 마디는 ' + res.unit.join(' · ') + '! 다음 구슬은 ' + res.next + '! '
          + (seen[id] && !done ? '이번에는 다른 규칙도 만들어 봐요.' : '멋진 규칙이에요!');
        talkEl.textContent = msg;
        ctx.praise();
        say(msg);
        seen[id] = true;
        renderStamps();
        if (!done && countSeen() >= 3) {
          done = true;
          ctx.complete();
          doneBox.appendChild(ui.doneBadge('규칙 3개를 찾았어요!'));
          if (ctx.hasNext && ctx.hasNext()) {
            doneBox.appendChild(ui.button('다음 관 ▶', 'mx-btn', function () { ctx.goNext(); }));
          }
        }
      });

      var nextBtn = ui.button('다음 구슬 이어 붙이기', 'mx-btn', function () {
        if (!found) return;
        addBead(found.next);
      });
      nextBtn.disabled = true;

      var resetBtn = ui.button('새로 만들기', 'mx-btn', function () {
        beads = [];
        found = null;
        nextBtn.disabled = true;
        talkEl.textContent = '구슬을 누르면 빼낼 수 있어요. 같은 마디를 두 번 이상 만들어 봐요.';
        renderBeads();
      });

      function countSeen() { return Object.keys(seen).length; }
      function renderStamps() { stampsEl.textContent = '찾은 규칙 ' + countSeen() + ' / 3'; }

      function addBead(item) {
        if (beads.length >= CORE.MAX_BEADS) {
          var full = '기차가 가득 찼어요. 구슬을 빼거나 새로 만들어 봐요.';
          talkEl.textContent = full;
          say(full);
          return;
        }
        beads.push(item);
        found = null;
        nextBtn.disabled = true;
        renderBeads();
      }

      function renderPicks() {
        famRow.replaceChildren();
        CORE.FAMILIES.forEach(function (key) {
          var b = ui.button(CORE.PALETTES[key].name, 'mx-btn', function () {
            if (family === key) return;
            family = key;
            beads = [];
            found = null;
            nextBtn.disabled = true;
            renderPicks();
            renderPalette();
            renderBeads();
          });
          b.setAttribute('aria-pressed', family === key ? 'true' : 'false');
          famRow.appendChild(b);
        });
        modeRow.replaceChildren();
        [['train', '규칙 기차'], ['ring', '규칙 팔찌']].forEach(function (pair) {
          var b = ui.button(pair[1], 'mx-btn', function () {
            mode = pair[0];
            renderPicks();
            renderBeads();
          });
          b.setAttribute('aria-pressed', mode === pair[0] ? 'true' : 'false');
          modeRow.appendChild(b);
        });
      }

      function renderPalette() {
        paletteEl.replaceChildren();
        CORE.PALETTES[family].items.forEach(function (item) {
          paletteEl.appendChild(ui.button(item, 'cr-bead', function () { addBead(item); }));
        });
      }

      function renderBeads() {
        beadsEl.replaceChildren();
        beadsEl.classList.toggle('is-ring', mode === 'ring');
        var len = beads.length;
        beads.forEach(function (item, idx) {
          var b = ui.button(item, 'cr-bead', function () {
            beads.splice(idx, 1);
            found = null;
            nextBtn.disabled = true;
            renderBeads();
          });
          b.setAttribute('aria-label', (idx + 1) + '번째 구슬 ' + CORE.speakText(item) + ' 빼기');
          if (mode === 'ring' && len > 0) {
            var rad = (-90 + (360 * idx) / len) * Math.PI / 180;
            b.style.left = (50 + 39 * Math.cos(rad)) + '%';
            b.style.top = (50 + 39 * Math.sin(rad)) + '%';
          }
          beadsEl.appendChild(b);
        });
      }

      actRow.appendChild(findBtn);
      actRow.appendChild(nextBtn);
      actRow.appendChild(resetBtn);
      card.appendChild(famRow);
      card.appendChild(modeRow);
      card.appendChild(paletteEl);
      card.appendChild(beadsEl);
      card.appendChild(actRow);
      card.appendChild(talkEl);
      card.appendChild(stampsEl);
      card.appendChild(doneBox);
      container.appendChild(card);
      renderPicks();
      renderPalette();
      renderBeads();
      renderStamps();
    }
  };

  // 3관: 🧩 다음 구슬
  var lab3 = makeLab(3, {
    title: '3관 다음 구슬',
    icon: '🧩',
    sub: '이어질 모양',
    guide: '앞에 놓인 구슬이 어떤 마디로 반복되는지 보고 다음 구슬을 골라요.',
    algo: ['처음부터 반복되는 마디를 찾아요', '빈자리에 올 순서를 따라가며 골라요'],
    whyTitle: '규칙 찾기',
    whyBody: '같은 마디가 반복되는 것을 알면 보이지 않는 다음 구슬도 맞힐 수 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var train = ui.el('div', 'cr-train');
      p.shown.forEach(function (item) { train.appendChild(ui.el('span', 'cr-bead', item)); });
      train.appendChild(ui.el('span', 'cr-bead is-blank', '?'));
      box.appendChild(train);
      box.appendChild(global.MathDrill.ask(ui, {
        prefix: 'pattern',
        kind: p.log,
        question: p.question,
        answer: p.answerText,
        wrongs: CORE.wrongChoices(p),
        hints: CORE.HINTS,
        explain: p.explain,
        extra: extra,
        counter: counter,
        say: sayFor(ctx),
        sayHint: true,
        onSolved: next
      }));
    }
  });

  // 4관: 🔍 뛰어 세기
  var lab4 = makeLab(4, {
    title: '4관 뛰어 세기',
    icon: '🔍',
    sub: '수 배열판',
    guide: '색칠된 수가 몇씩 커지는지 보고 다음에 올 수를 수 배열판에서 눌러요.',
    algo: ['이웃한 두 수의 차이를 먼저 찾아요', '마지막 수에서 같은 만큼 뛰어 가요'],
    whyTitle: '수 배열판 뛰어 세기',
    whyBody: '수 배열판에서 같은 간격으로 색칠하면 규칙이 한눈에 보여요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var tracker = global.MathDrill.track('skipcount', p.log);
      var solved = false;
      var btns = [];
      var answerBtn = null;

      box.appendChild(ui.el('p', 'mx-question', p.question));
      say(p.question);
      box.appendChild(ui.el('div', 'cr-seq', p.shown.join(' → ') + ' → ?'));
      var grid = ui.el('div', 'cr-grid');
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var stage = global.MathDrill.hintStage(ui, {
        hintEl: hintEl,
        say: say,
        answer: p.answerText,
        wrongs: 99,
        solution: function () { return p.explain; },
        onSolution: function () {
          tracker.hint();
          if (answerBtn) answerBtn.classList.add('mx-glow');
        }
      });

      for (var n = 1; n <= 100; n += 1) {
        (function (num) {
          var marked = p.shown.indexOf(num) !== -1;
          var btn = ui.button(String(num), marked ? 'cr-cell is-marked' : 'cr-cell', function () {
            if (solved || btn.disabled) return;
            if (num === p.answer) {
              solved = true;
              btn.classList.remove('mx-glow');
              btn.classList.add('is-marked');
              for (var k = 0; k < btns.length; k += 1) btns[k].disabled = true;
              tracker.done();
              stage.done();
              ctx.praise();
              ui.hint(hintEl, '✨ ' + p.explain);
              if (extra && counter) counter.add();
              next();
              return;
            }
            btn.disabled = true;
            btn.classList.add('is-off');
            tracker.wrong(String(num));
            ctx.encourage();
            stage.wrong(p.hint);
          });
          if (num === p.answer) answerBtn = btn;
          btns.push(btn);
          grid.appendChild(btn);
        })(n);
      }

      // 배열판이 길어 아래에 두면 폰에서 힌트가 안 보인다
      box.appendChild(hintEl);
      box.appendChild(stage.btn);
      box.appendChild(grid);
    }
  });

  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4],
      quiz: global.MathExplorerQuiz.create({
        grade: '1-2',
        unit: [
          { grade: '1-2', unit: '3. 모양과 시각' },
          { grade: '1-2', unit: '5. 규칙 찾기' }
        ],
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.ClockRulesLabs = { mount: mount };
  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
