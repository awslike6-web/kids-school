// 초등 2학년 1학기 '6. 곱셈' 탐험관 1~6관 및 마운트 (MulGroupLabs, docs/math_2-1_mul_spec.md)
(function (global) {
  'use strict';

  var KEY = 'mul21';
  var UNIT = '6. 곱셈';
  var CORE = global.MulGroupCore;
  var DRAW = global.MulGroupDraw;
  var FG = global.FracGroupDraw;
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

  // 칭찬 효과음
  function praise(ctx) {
    if (ctx && typeof ctx.praise === 'function') ctx.praise();
    else if (typeof global.fairyPraise === 'function') global.fairyPraise();
  }

  // 짧은 터치 효과음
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

  // 놀이 카운터 생성 (6문제마다 사탕, 하루 3)
  function makeCounter(ui) {
    if (global.MathDrill && typeof global.MathDrill.counter === 'function') {
      return global.MathDrill.counter(KEY, { perReward: 6 });
    }
    return {
      add: function () {},
      view: function () { return ui.el('span', 'mx-drill-count', ''); }
    };
  }

  var LADDER1 = {
    title: '🪜 둘씩 세기',
    body: '1학년 때 2, 4, 6처럼 둘씩(2씩) 뛰어 셌어요.',
    question: {
      question: '2, 4, 6 다음은?',
      choices: ['8', '7', '10'],
      answer: 0,
      explain: '2씩 뛰어 세면 6 다음은 ' + J('8', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 같은 수 더하기',
    body: '같은 수를 여러 번 더하면 묶음이 몇 개인지 알 수 있어요.',
    question: {
      question: '3 + 3 + 3은?',
      choices: ['9', '6', '12'],
      answer: 0,
      explain: '3을 3번 더하면 ' + J('9', 'ieyo') + '.'
    }
  };

  var LADDER4 = {
    title: '🪜 덧셈식',
    body: '같은 수를 여러 번 더할 때 곱셈식을 써요.',
    question: {
      question: '2 + 2 + 2는 2를 몇 번 더했어요?',
      choices: ['3번', '2번', '6번'],
      answer: 0,
      explain: '2가 세 개이니 ' + J('3번', 'ieyo') + '.'
    }
  };

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환
  function toAskWrongs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      out.push({ token: list[i].text, mistake: list[i].mistake });
    }
    return out;
  }

  // 오답 mistake별 힌트 맵 생성
  function buildHints(wrongs, p) {
    var map = {};
    for (var i = 0; i < wrongs.length; i += 1) {
      var m = wrongs[i] && wrongs[i].mistake;
      if (m) map[m] = CORE.hintFor(m, p);
    }
    return map;
  }

  // 문제에 붙은 그림 도우미 추가
  function appendVisual(box, p) {
    if (p.groups) {
      box.appendChild(FG.objects(p.groups));
    }
    if (p.hop) {
      box.appendChild(DRAW.hopLine(p.hop));
    }
    if (p.bars) {
      box.appendChild(DRAW.timesBars(p.bars));
    }
  }

  // 에러리스 3지선다 공통 생성기
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
    var column = o.column !== undefined ? Boolean(o.column) : Boolean(p && p.column);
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

  // 1관 첫 문제: 묶음 눌러 세기 놀이 후 보기 열기
  function renderCountPlay(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var askShown = false;
    var solved = false;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    var stepGuide = ui.guide('묶음을 하나씩 눌러 세어요');
    box.appendChild(stepGuide);

    var cp = DRAW.countPlay(ui, {
      total: p.groups.total,
      per: p.groups.per,
      icon: p.groups.icon,
      onDone: function () {
        if (askShown || !box.isConnected) return;
        askShown = true;
        stepGuide.hidden = true;
        box.appendChild(askWrap(ctx, p, extra, counter, function () {
          if (solved) return;
          solved = true;
          cp.reveal();
          next();
        }, {
          ladder: ladder
        }));
      }
    });

    box.appendChild(cp.el);
    say((p.fact ? p.fact + '. ' : '') + '묶음을 하나씩 눌러 세어요');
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
      ladder: ladder
    }));
  }

  // 1~4관 공통 렌더러 (mode별 분기)
  function makeRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'play') {
        renderCountPlay(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder);
    };
  }

  // 판 놀이 관 공통 틀 (1~4관)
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

  var lab1 = buildLab(1, {
    title: '1관 여러 가지로 세기',
    icon: '🔢',
    sub: '뛰어 세기·묶어 세기',
    guide: '묶음을 누르거나 뛰어 세며 모두 몇 개인지 구해요.',
    steps: [
      '묶음을 하나씩 눌러 뛰어 세어요',
      '수직선에서 몇씩 몇 번 뛰었는지 봐요'
    ],
    whyTitle: '뛰어 세기와 묶어 세기',
    whyBody: '같은 수씩 묶거나 뛰어 세면 하나씩 셀 때보다 빨라요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 묶어 세기',
    icon: '🧺',
    sub: '몇씩 몇 묶음',
    guide: '물건을 몇씩 몇 묶음으로 세어 봐요.',
    steps: [
      '한 묶음에 몇 개인지 먼저 세어요',
      '묶음이 모두 몇 개인지 세어 봐요'
    ],
    whyTitle: '몇씩 몇 묶음',
    whyBody: '같은 수라도 여러 가지 방법으로 묶어 셀 수 있어요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 몇의 몇 배',
    icon: '✖️',
    sub: '몇 배 말하기',
    guide: '몇씩 몇 묶음을 몇의 몇 배로 말해요.',
    steps: [
      '빨간 막대가 파란 막대에 몇 번 들어가는지 봐요',
      '몇 개씩 몇 묶음이면 몇의 몇 배예요'
    ],
    whyTitle: '몇의 몇 배 알기',
    whyBody: '3이 4번 있으면 3의 4배라고 말해요.',
    renderProblem: makeRenderer(null)
  });

  var lab4 = buildLab(4, {
    title: '4관 곱셈식',
    icon: '📝',
    sub: '×와 =',
    guide: '같은 수를 여러 번 더할 때 곱셈식으로 써요.',
    steps: [
      '한 묶음의 수를 앞에, 묶음 수를 뒤에 써요',
      '×는 곱하기, =는 같습니다로 읽어요'
    ],
    whyTitle: '곱셈식 쓰고 읽기',
    whyBody: '3을 4번 더하는 것을 3 × 4 = 12로 간단히 써요.',
    renderProblem: makeRenderer(LADDER4)
  });

  // 5관: 🍬 사탕 봉지 놀이 (관 전체가 놀이)
  var lab5 = {
    title: '5관 🍬 사탕 봉지',
    icon: '🍬',
    sub: '곱셈식 만들기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var counter = makeCounter(ui);
      var card = ui.card('5관 🍬 사탕 봉지');
      card.appendChild(ui.guide('손님 주문대로 사탕 봉지를 담고 모두 몇 개인지 구해요.'));
      card.appendChild(global.MathDrill.algo(ui, [
        '＋와 －로 알맞은 봉지 수만큼 담아요',
        '다 담았어요를 누르고 모두 몇 개인지 골라요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '사탕 봉지와 곱셈식', '같은 개수의 봉지가 늘어날수록 곱셈식으로 쉽게 구해요.'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);

      var ROUND_CUSTOMERS = 3;
      var served = 0;
      var totalCandies = 0;
      var cur = 0;
      var locked = false;
      var order = null;
      var bp = null;
      var tracker = makeTrack('bag-play');
      var completed = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
      var hasNext = typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function';

      var statusEl = ui.el('div', 'mx-quiz-counter', '');
      var shelfEl = ui.el('div', 'mg-candy-shelf', '');
      shelfEl.setAttribute('aria-hidden', 'true');
      var orderEl = ui.el('div', 'mx-expr', '');
      var boardWrap = ui.el('div', '');
      var btnRow = ui.el('div', 'mg-play-row');
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var askArea = ui.el('div', '');
      var actionWrap = ui.el('div', 'mx-btn-row');
      actionWrap.hidden = true;
      var counterWrap = ui.el('div', '');
      var nextWrap = ui.el('div', 'mx-btn-row');
      nextWrap.hidden = !(completed && hasNext);

      if (hasNext) {
        nextWrap.appendChild(ui.button('다음 관 ▶', 'mx-btn primary', function () {
          ctx.goNext();
        }));
      }

      function syncBtns() {
        btnPlus.disabled = locked || cur >= 6;
        btnMinus.disabled = locked || cur <= 0;
        btnDone.disabled = locked || cur <= 0;
      }

      function pressBag(delta) {
        if (locked || !bp) return;
        var nxt = cur + delta;
        if (nxt < 0 || nxt > 6) return;
        cur = bp.set(nxt);
        playSquish(ctx);
        ui.hint(hintEl, '');
        syncBtns();
      }

      function makeBagWrongs(per, bags) {
        var total = per * bags;
        var upOk = (bags + 1) * per <= 30 && bags < 6;
        var slip = (!upOk || (bags > 2 && Math.random() < 0.5)) ? (bags - 1) * per : (bags + 1) * per;
        var cands = [
          { v: slip, m: 'group-slip' },
          { v: per + bags, m: 'add-instead' },
          { v: bags, m: 'groups-as-total' }
        ];
        return toAskWrongs(CORE.numWrongs(total, cands, Math.random, { lo: 1, hi: 30, unit: '개' }));
      }

      function showOrder() {
        locked = false;
        tracker = makeTrack('bag-play');
        statusEl.textContent = '🍬 손님 ' + (served + 1) + ' / ' + ROUND_CUSTOMERS;
        orderEl.textContent = order.text;
        ui.hint(hintEl, '');
        askArea.replaceChildren();
        actionWrap.replaceChildren();
        actionWrap.hidden = true;
        syncBtns();
        say(order.speak);
      }

      function startRound() {
        served = 0;
        cur = 0;
        order = CORE.makeBagOrder(Math.random, 0);
        bp = DRAW.bagPlay({ per: order.per, max: 6 });
        boardWrap.replaceChildren(bp.el);
        showOrder();
      }

      function nextCustomer() {
        cur = bp.get();
        bp.showSeq(false);
        order = CORE.makeBagOrder(Math.random, cur, order.per);
        showOrder();
      }

      function openCountAsk() {
        var total = order.per * order.bags;
        var ansText = total + '개';
        var wrongs = makeBagWrongs(order.per, order.bags);
        var hints = buildHints(wrongs, { kind: 'bag-play' });
        var solved = false;

        askArea.replaceChildren(global.MathDrill.ask(ui, {
          question: '모두 몇 개예요?',
          speak: CORE.speakText('모두 몇 개예요?'),
          answer: ansText,
          wrongs: wrongs,
          hints: hints,
          hint: '한 봉지의 수를 묶음 수만큼 세어요',
          explain: order.per + '개씩 ' + order.bags + '봉지는 ' + order.per + ' × ' + order.bags + ' = ' +
            CORE.josaNum(total, 'ira') + ' ' + J(ansText, 'ieyo') + '.',
          prefix: KEY,
          kind: 'bag-play',
          extra: false,
          column: false,
          say: say,
          sayHint: true,
          onSolved: function () {
            if (solved) return;
            solved = true;
            tracker.done();
            bp.showSeq(true);

            var mulText = CORE.fmtMul(order.per, order.bags);
            ui.hint(hintEl, '✨ ' + mulText);
            say(mulText);

            served += 1;
            totalCandies += 1;
            shelfEl.appendChild(ui.el('span', '', '🍬'));
            counter.add();
            counter.add();
            counterWrap.replaceChildren(counter.view());

            if (served >= ROUND_CUSTOMERS) {
              var doneNow = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
              if (!completed && !doneNow && typeof ctx.complete === 'function') {
                completed = true;
                ctx.complete();
              } else {
                completed = true;
              }
              if (hasNext) nextWrap.hidden = false;
              actionWrap.replaceChildren(ui.button('다음 판 ▶', 'mx-btn primary', function () {
                startRound();
              }));
            } else {
              actionWrap.replaceChildren(ui.button('다음 손님 ▶', 'mx-btn primary', function () {
                nextCustomer();
              }));
            }
            actionWrap.hidden = false;
          }
        }));
      }

      var btnPlus = ui.button('＋ 한 봉지', 'mx-btn mg-play-btn', function () {
        pressBag(1);
      });
      var btnMinus = ui.button('－ 한 봉지', 'mx-btn mg-play-btn', function () {
        pressBag(-1);
      });
      var btnDone = ui.button('다 담았어요', 'mx-btn primary mg-play-btn', function () {
        if (locked || cur <= 0) return;
        var fb = CORE.bagFeedback(cur, order.bags);
        if (fb.ok) {
          locked = true;
          syncBtns();
          ui.hint(hintEl, '');
          praise(ctx);
          openCountAsk();
        } else {
          tracker.wrong(cur);
          ui.hint(hintEl, '💡 ' + fb.text);
          say(fb.text);
        }
      });

      btnRow.appendChild(btnPlus);
      btnRow.appendChild(btnMinus);
      btnRow.appendChild(btnDone);

      area.appendChild(statusEl);
      area.appendChild(shelfEl);
      area.appendChild(orderEl);
      area.appendChild(boardWrap);
      area.appendChild(btnRow);
      area.appendChild(hintEl);
      area.appendChild(askArea);
      area.appendChild(actionWrap);
      area.appendChild(counterWrap);
      area.appendChild(nextWrap);

      counterWrap.replaceChildren(counter.view());
      startRound();
    }
  };

  // 6관: 🎯 곱셈 빙고
  var lab6 = {
    title: '6관 🎯 곱셈 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 곱셈 빙고');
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
        title: '🎯 곱셈 빙고',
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

  global.MulGroupLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
