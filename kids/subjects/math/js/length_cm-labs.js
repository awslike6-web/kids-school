// 초등 2학년 1학기 '4. 길이 재기' 탐험관 1~6관 및 마운트 (LengthCmLabs, docs/math_2-1_length_spec.md)
(function (global) {
  'use strict';

  var KEY = 'cm21';
  var UNIT = '4. 길이 재기';
  var CORE = global.LengthCmCore;
  var DRAW = global.CmRulerDraw;
  var LADDER_LABEL = '🪜 1학년 계단 다시 보기';

  // 숫자·단어 뒤 조사 연결
  function J(text, type) {
    if (CORE && typeof CORE.josa === 'function') return CORE.josa(String(text), type);
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  // 모든 읽기를 CORE.speakText로 감싸 자연스러운 우리말로 읽게 한다
  function sayFor(ctx) {
    return function (text) {
      if (ctx && typeof ctx.say === 'function' && text) {
        var clean = CORE.speakText(String(text));
        if (clean) ctx.say(clean);
      }
    };
  }

  // 코어 해설이 없을 때 기본 해설
  function fallbackExplain(text) {
    return J(String(text || ''), 'ieyo') + '.';
  }

  // 문항 기록 추적기 생성
  function makeTrack(kind) {
    return global.MathDrill && typeof global.MathDrill.track === 'function'
      ? global.MathDrill.track(KEY, kind)
      : { wrong: function () {}, done: function () {} };
  }

  // 추가 놀이 카운터 생성 (6개마다 사탕, 하루 3)
  function makeCounter(ui) {
    if (global.MathDrill && typeof global.MathDrill.counter === 'function') {
      return global.MathDrill.counter(KEY, { perReward: 6 });
    }
    return {
      add: function () {},
      view: function () { return ui.el('span', 'mx-drill-count', ''); }
    };
  }

  // 짧은 효과음 (공용 squish가 있을 때만)
  function playSquish(ctx) {
    if (ctx && typeof ctx.squish === 'function') {
      ctx.squish();
      return;
    }
    if (typeof global.fairySquish === 'function') {
      global.fairySquish();
      return;
    }
    if (global.FairyEngine && typeof global.FairyEngine.squish === 'function') {
      global.FairyEngine.squish();
    }
  }

  var LADDER1 = {
    title: '🪜 끝을 맞춰 비교',
    body: '1학년 때 한쪽 끝을 맞추고 다른 쪽 끝을 봤어요.',
    question: {
      question: '끝을 맞췄을 때 더 많이 나온 쪽은?',
      choices: ['더 길어요', '더 짧아요', '같아요'],
      answer: 0,
      explain: '한쪽 끝을 맞췄을 때 더 많이 나온 쪽이 더 긴 ' + J('쪽', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 1cm가 몇 번',
    body: '물건 길이는 1cm가 몇 번인지 세면 알아요.',
    question: {
      question: '1cm가 4번이면?',
      choices: ['4cm', '5cm', '3cm'],
      answer: 0,
      explain: '1cm가 4번이면 ' + J('4cm', 'ieyo') + '.'
    }
  };

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환
  function toAskWrongs(list) {
    var out = [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      out.push({ token: list[i].text, mistake: list[i].mistake });
    }
    return out;
  }

  // 오답 mistake별 힌트 맵 생성
  function buildHints(wrongs, p) {
    var map = {};
    var i, m;
    for (i = 0; i < wrongs.length; i += 1) {
      m = wrongs[i] && wrongs[i].mistake;
      if (m) map[m] = CORE.hintFor(m, p);
    }
    return map;
  }

  // 문장 보기만 세로 1열, 길이·이름 보기는 가로 3칸
  function needsColumn(p) {
    return Boolean(p && p.kind === 'ruler-fact');
  }

  // 문제에 붙은 그림 도우미 추가
  function appendVisual(box, p) {
    if (p.ruler) {
      var rl = DRAW.ruler(p.ruler);
      box.appendChild(rl && rl.el ? rl.el : rl);
    }
    if (p.units) box.appendChild(DRAW.units(p.units));
    if (p.hands) box.appendChild(DRAW.hands(p.hands));
    if (p.grid) box.appendChild(DRAW.grid(p.grid));
  }

  // 에러리스 3지선다 공통 생성기
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
    var column = o.column !== undefined ? Boolean(o.column) : needsColumn(p);
    var cfg = {
      question: o.question !== undefined ? o.question : p.question,
      speak: o.speak !== undefined ? o.speak : p.speak,
      answer: ans,
      wrongs: wrongs,
      hints: hints,
      hint: o.hint || '다시 생각해 봐요',
      explain: explain,
      prefix: KEY,
      kind: o.kind || p.kind,
      extra: extra,
      counter: counter,
      ladder: o.ladder || null,
      ladderLabel: LADDER_LABEL,
      column: column,
      say: sayFor(ctx),
      sayHint: true,
      onSolved: onSolved
    };
    var order = o.order !== undefined ? o.order : p.order;
    if (order) cfg.order = order;
    return global.MathDrill.ask(ctx.ui, cfg);
  }

  // 관 공통 틀 생성기 (1~4관)
  function buildLab(num, spec) {
    return {
      title: spec.title,
      icon: spec.icon,
      sub: spec.sub,
      render: function (container, ctx) {
        var ui = ctx.ui;
        var card = ui.card(spec.title);
        card.appendChild(ui.guide(spec.guide));
        card.appendChild(global.MathDrill.algo(ui, spec.steps));
        card.appendChild(global.MathDrill.why(ui, spec.whyTitle, spec.whyBody));
        var area = ui.el('div', 'tw-area');
        card.appendChild(area);
        container.appendChild(card);
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          perReward: 6,
          nextButton: true,
          makeRound: function () {
            return CORE.makeRound(num, Math.random);
          },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(ctx, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  // 3관 첫 문제: 0에 맞춰 밀기 후 보기 열기 (한 번에 한 단계)
  function renderSlide(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var sliding = false;
    var solved = false;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    var promptEl = ui.guide(p.question);
    box.appendChild(promptEl);

    var rulerOpts = {
      max: p.ruler && p.ruler.max,
      obj: p.ruler && p.ruler.obj,
      pins: p.ruler && p.ruler.pins,
      ariaLabel: p.ruler && p.ruler.ariaLabel,
      slide: true
    };
    var r = DRAW.ruler(rulerOpts);
    box.appendChild(r.el);

    var btnRow = ui.el('div', 'mx-btn-row lc-slide-row');
    var slideBtn = ui.button('◀ 0에 맞춰 보기', 'mx-btn primary lc-slide-btn', function () {
      if (sliding) return;
      sliding = true;
      slideBtn.disabled = true;
      btnRow.hidden = true;
      r.slideToZero(function () {
        if (!box.isConnected) return;
        promptEl.hidden = true;
        box.appendChild(askWrap(ctx, p, extra, counter, function () {
          if (solved) return;
          solved = true;
          next();
        }, {
          question: p.question,
          speak: p.speak,
          ladder: ladder,
          explain: p.explain || fallbackExplain(p.answerText)
        }));
      });
    });
    btnRow.appendChild(slideBtn);
    box.appendChild(btnRow);
    say(p.speak || p.question);
  }

  // 일반 3지선다 (pick): fact → 그림 → 질문·보기
  function renderPick(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var solved = false;
    if (p.fact) box.appendChild(ui.guide(p.fact));
    appendVisual(box, p);
    box.appendChild(askWrap(ctx, p, extra, counter, function () {
      if (solved) return;
      solved = true;
      next();
    }, {
      question: p.question,
      speak: p.speak,
      ladder: ladder,
      explain: p.explain || fallbackExplain(p.answerText)
    }));
  }

  // 1~4관 공통 렌더러 (mode별 분기)
  function makeRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'slide') {
        renderSlide(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder);
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 길이 비교와 단위',
    icon: '📐',
    sub: '모눈·클립·뼘',
    guide: '모눈과 클립, 뼘으로 길이를 비교해요.',
    steps: [
      '시작한 칸과 끝 칸을 함께 봐요',
      '단위가 클수록 재는 횟수가 적어요'
    ],
    whyTitle: '길이 비교와 단위',
    whyBody: '끝만 보지 않고 몇 칸인지 세면 정확해요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 1cm',
    icon: '1️⃣',
    sub: '1cm가 몇 번',
    guide: '1cm가 몇 번 이어졌는지 세어 봐요.',
    steps: [
      '1cm 칸을 하나씩 세어요',
      '0에서 시작하면 끝 눈금이 길이에요'
    ],
    whyTitle: '1cm 알기',
    whyBody: '1cm가 5번 이어지면 5cm예요.',
    renderProblem: makeRenderer(null)
  });

  var lab3 = buildLab(3, {
    title: '3관 자로 재기',
    icon: '📏',
    sub: '0에 맞춰 재기',
    guide: '물건 한쪽 끝을 눈금 0에 맞춰 재어요.',
    steps: [
      '한쪽 끝을 0에 맞추고 똑바로 놓아요',
      '0이 아니면 1cm가 몇 번인지 세어요'
    ],
    whyTitle: '자로 재는 법',
    whyBody: '0에 맞춰야 끝 눈금이 바로 길이가 돼요.',
    renderProblem: makeRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 약 몇 cm·어림',
    icon: '🔎',
    sub: '가까운 눈금',
    guide: '눈금 사이면 더 가까운 눈금을 읽어요.',
    steps: [
      '가까운 눈금을 찾고 약을 붙여요',
      '손가락 크기를 떠올려 어림해요'
    ],
    whyTitle: '약 몇 cm와 어림',
    whyBody: '눈금 사이는 더 가까운 쪽으로 약 몇 cm라고 읽어요.',
    renderProblem: makeRenderer(null)
  });

  // 5관: 🐛 애벌레 키우기 (관 전체가 놀이)
  var lab5 = {
    title: '5관 🐛 애벌레 키우기',
    icon: '🐛',
    sub: '길이 만들기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var counter = makeCounter(ui);
      var card = ui.card('5관 🐛 애벌레 키우기');
      card.appendChild(ui.guide('버튼을 눌러 알맞은 길이의 애벌레를 만들어요.'));
      card.appendChild(global.MathDrill.algo(ui, [
        '＋와 －로 1cm씩 길이를 바꿔요',
        '길이가 맞으면 다 됐어요를 눌러요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '애벌레 키우기', '1cm씩 늘이거나 줄이며 길이를 느껴 봐요.'));
      var area = ui.el('div', 'tw-area lc-bug-area');
      card.appendChild(area);
      container.appendChild(card);

      var cur = 0;
      var made = 0;
      var locked = false;
      var completed = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
      var order = CORE.makeBugOrder(Math.random, cur);
      var tracker = makeTrack('bug');
      var hasNext = typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function';

      var countEl = ui.el('div', 'mx-quiz-counter', '🐛 모은 애벌레 0마리');
      var shelfEl = ui.el('div', 'lc-bug-shelf', '');
      shelfEl.setAttribute('aria-hidden', 'true');
      var orderEl = ui.el('div', 'mx-expr lc-bug-order', order.text);
      var b = DRAW.bug({ max: 10 });
      var btns = ui.el('div', 'lc-bug-btns');
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var counterWrap = ui.el('div', 'lc-bug-counter');
      var nextWrap = ui.el('div', 'mx-btn-row');
      nextWrap.hidden = !completed;

      if (hasNext) {
        nextWrap.appendChild(ui.button('다음 관 ▶', 'mx-btn primary', function () {
          ctx.goNext();
        }));
      }

      function syncBtns() {
        btnPlus.disabled = locked || cur >= 10;
        btnMinus.disabled = locked || cur <= 0;
        btnDone.disabled = locked || cur <= 0;
      }

      function press(dir) {
        if (locked) return;
        var nxt = CORE.bugPress(cur, dir);
        if (nxt === cur) return;
        cur = nxt;
        b.set(cur);
        playSquish(ctx);
        ui.hint(hintEl, '');
        syncBtns();
      }

      function nextBug() {
        order = CORE.makeBugOrder(Math.random, cur);
        locked = false;
        tracker = makeTrack('bug');
        orderEl.textContent = order.text;
        ui.hint(hintEl, '');
        syncBtns();
        say(order.speak);
      }

      var btnPlus = ui.button('＋ 1cm', 'mx-btn lc-bug-btn', function () {
        press('+');
      });
      var btnMinus = ui.button('－ 1cm', 'mx-btn lc-bug-btn', function () {
        press('-');
      });
      var btnDone = ui.button('다 됐어요', 'mx-btn primary lc-bug-btn', function () {
        if (locked || cur <= 0) return;
        var fb = CORE.bugFeedback(cur, order.target);
        if (fb.ok) {
          locked = true;
          syncBtns();
          if (typeof ctx.praise === 'function') ctx.praise();
          else if (typeof global.fairyPraise === 'function') global.fairyPraise();
          tracker.done();
          made += 1;
          countEl.textContent = '🐛 모은 애벌레 ' + made + '마리';
          shelfEl.appendChild(ui.el('span', 'lc-bug-chip', '🐛'));
          counter.add();
          counterWrap.replaceChildren(counter.view());
          var doneNow = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
          if (!completed && !doneNow && typeof ctx.complete === 'function') {
            completed = true;
            ctx.complete();
          }
          if (hasNext) nextWrap.hidden = false;
          var okMsg = CORE.fmt(order.target) + ' 애벌레를 만들었어요!';
          ui.hint(hintEl, '✨ ' + okMsg);
          say(okMsg);
          setTimeout(function () {
            if (!area.isConnected) return;
            nextBug();
          }, 800);
        } else {
          tracker.wrong(cur);
          ui.hint(hintEl, '💡 ' + fb.text);
          say(fb.text);
        }
      });

      btns.appendChild(btnPlus);
      btns.appendChild(btnMinus);
      btns.appendChild(btnDone);

      area.appendChild(countEl);
      area.appendChild(shelfEl);
      area.appendChild(orderEl);
      area.appendChild(b.el);
      area.appendChild(btns);
      area.appendChild(hintEl);
      area.appendChild(counterWrap);
      area.appendChild(nextWrap);

      syncBtns();
      say(order.speak);
    }
  };

  // 6관: 🎯 길이 빙고
  var lab6 = {
    title: '6관 🎯 길이 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 길이 빙고');
      card.appendChild(ui.guide('답을 판에 놓고, 들리는 문제의 답을 눌러요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);

      var bingoCtx = {
        ui: ctx.ui,
        say: sayFor(ctx),
        praise: ctx.praise,
        encourage: ctx.encourage,
        complete: ctx.complete,
        isDone: ctx.isDone,
        hasNext: ctx.hasNext,
        goNext: ctx.goNext
      };

      global.MathBingo.render(area, bingoCtx, {
        title: '🎯 길이 빙고',
        makeBingo: function () {
          return CORE.makeBingo(Math.random);
        },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6,
        labels: {
          place: '답을 골라 내 판에 놓아요'
        }
      });
    }
  };

  // 전체 1~6관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6],
      quiz: global.MathExplorerQuiz.create({
        grade: '2-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.LengthCmLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
