// 초등 2학년 1학기 '2. 여러 가지 도형' 탐험관 1~6관 및 마운트 (ShapeKindsLabs, docs/math_2-1_shapes_spec.md)
(function (global) {
  'use strict';

  var KEY = 'shape21';
  var UNIT = '2. 여러 가지 도형';
  var CORE = global.ShapeKindsCore;
  var DRAW = global.ShapeKindsDraw;
  var LADDER_LABEL = '🪜 1학년 계단 다시 보기';
  var ASKED_WORDS = [
    '아직 질문 안 했어요',
    '질문 한 개 했어요',
    '질문 두 개 했어요',
    '질문 세 개 했어요',
    '질문 네 개 했어요',
    '질문 다섯 개 했어요'
  ];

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

  // 추가 놀이 카운터 생성
  function makeCounter(ui) {
    if (global.MathDrill && typeof global.MathDrill.counter === 'function') {
      return global.MathDrill.counter(KEY, { perReward: 6 });
    }
    return {
      add: function () {},
      view: function () { return ui.el('span', 'mx-drill-count', ''); }
    };
  }

  // 질문 횟수 표시(숫자+단위 호칭 금지)
  function askedLabel(n) {
    return ASKED_WORDS[n] || ('질문 ' + n + '개 했어요');
  }

  var LADDER1 = {
    title: '🪜 세모·네모·동그라미',
    body: '1학년 때 세모는 뾰족한 곳이 3개였어요.',
    question: {
      question: '뾰족한 곳이 3개인 모양은?',
      choices: ['세모', '네모', '동그라미'],
      answer: 0,
      explain: '뾰족한 곳이 3개인 모양은 ' + J('세모', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 하나씩 짚으며 세기',
    body: '손가락으로 하나씩 짚으면 빠뜨리지 않아요.',
    question: {
      question: '사과 다섯 개를 하나씩 세면?',
      choices: ['5개', '4개', '6개'],
      answer: 0,
      explain: '하나씩 짚으며 세면 ' + J('5개', 'ieyo') + '.'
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

  // 문장 보기만 세로 1열, 수·이름·색 보기는 가로 3칸
  function needsColumn(p) {
    return Boolean(p && (p.kind === 'circle-fact' || p.kind === 'cube-describe'));
  }

  // 문제에 붙은 그림 도우미 추가
  function appendVisual(box, p) {
    if (p.shape) {
      var sh = DRAW.shape(p.shape);
      box.appendChild(sh && sh.el ? sh.el : sh);
    }
    if (p.tangram) box.appendChild(DRAW.tangram(p.tangram));
    if (p.cubes) box.appendChild(DRAW.cubes(p.cubes));
  }

  // 에러리스 3지선다 공통 생성기
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
    var column = o.column !== undefined ? Boolean(o.column) : needsColumn(p);
    return global.MathDrill.ask(ctx.ui, {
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
    });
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

  // 1관 첫 문제: 도형 모두 찾아 누르기 놀이 (뒤 질문 없음)
  function renderFind(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var done = false;
    var track = makeTrack(p.kind);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));

    var play = DRAW.findBoard(ui, {
      items: p.board.items,
      onWrong: function (item) {
        var mistake = item && item.trap && item.trap.kind ? item.trap.kind : 'other-kind';
        if (typeof ctx.encourage === 'function') ctx.encourage();
        track.wrong(mistake);
        var msg = CORE.hintFor(mistake, p);
        ui.hint(hintEl, '💡 ' + msg);
        say(msg);
      },
      onDone: function () {
        if (done) return;
        done = true;
        track.done();
        ui.hint(hintEl, '');
        if (extra && counter && typeof counter.add === 'function') counter.add();
        if (typeof ctx.praise === 'function') ctx.praise();
        box.appendChild(ui.guide(p.explain || fallbackExplain(p.answerText)));
        next();
      }
    });
    box.appendChild(play.el);
    box.appendChild(hintEl);
    say(p.speak || p.question);
  }

  // 2관 첫 문제: 꼭짓점을 모두 누른 뒤 개수 묻기 (한 번에 한 단계)
  function renderTap(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var asked = false;
    var solved = false;
    var total = p.shape && Array.isArray(p.shape.pts) ? p.shape.pts.length : p.v;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));

    var sh = DRAW.shape({
      kind: p.shape.kind,
      pts: p.shape.pts,
      tapVertices: true,
      onVertex: function (count) {
        if (asked || count < total) return;
        asked = true;
        box.appendChild(askWrap(ctx, p, extra, counter, function () {
          if (solved) return;
          solved = true;
          next();
        }, {
          question: p.after.question,
          speak: CORE.speakText(p.after.question),
          answer: p.after.answerText,
          wrongs: toAskWrongs(CORE.wrongChoices(p, Math.random)),
          ladder: ladder,
          explain: p.explain || fallbackExplain(p.after.answerText)
        }));
      }
    });
    box.appendChild(sh && sh.el ? sh.el : sh);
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
      if (p.mode === 'find') {
        renderFind(ctx, box, p, next, extra, counter);
        return;
      }
      if (p.mode === 'tap') {
        renderTap(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder);
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 도형 이름',
    icon: '🔺',
    sub: '원·삼각형·사각형…',
    guide: '동그란 원과 곧은 선 도형을 찾아요.',
    steps: [
      '곧은 선이 없으면 원이에요',
      '변의 수로 이름을 불러요'
    ],
    whyTitle: '도형 이름',
    whyBody: '변이 3개면 삼각형, 4개면 사각형이에요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 변과 꼭짓점',
    icon: '📍',
    sub: '하나씩 세기',
    guide: '꼭짓점과 변을 하나씩 짚으며 세어요.',
    steps: [
      '뾰족한 점이 꼭짓점이에요',
      '곧은 선이 변이에요'
    ],
    whyTitle: '변과 꼭짓점',
    whyBody: '하나씩 짚어 세면 빠뜨리지 않아요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 칠교판',
    icon: '🧩',
    sub: '조각 알기',
    guide: '칠교판 조각을 보고 모양을 맞혀요.',
    steps: [
      '삼각형은 5개, 사각형은 2개예요',
      '붙인 모양 전체를 봐요'
    ],
    whyTitle: '칠교판 조각',
    whyBody: '조각을 이어 붙이면 큰 도형이 돼요.',
    renderProblem: makeRenderer(null)
  });

  var lab4 = buildLab(4, {
    title: '4관 쌓기나무',
    icon: '🧊',
    sub: '몇 개·어디에',
    guide: '쌓기나무 개수와 놓인 곳을 찾아요.',
    steps: [
      '숨어 있는 아래층도 세어요',
      '오른쪽·왼쪽·위를 잘 봐요'
    ],
    whyTitle: '쌓기나무',
    whyBody: '위층 아래에 숨은 나무까지 함께 세어요.',
    renderProblem: makeRenderer(null)
  });

  // 5관: 🔍 도형 스무고개 (관 전체가 놀이)
  var lab5 = {
    title: '5관 🔍 도형 스무고개',
    icon: '🔍',
    sub: '특징으로 맞히기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var counter = makeCounter(ui);
      var card = ui.card('5관 🔍 도형 스무고개');
      card.appendChild(ui.guide('질문으로 숨은 도형을 찾아요.'));
      card.appendChild(global.MathDrill.algo(ui, [
        '질문을 눌러 네·아니요를 들어요',
        '하나만 남으면 도형을 눌러요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '도형 스무고개', '특징을 물어보면 아닌 도형이 사라져요.'));
      var area = ui.el('div', 'tw-area sk-riddle');
      card.appendChild(area);
      container.appendChild(card);

      function startRound(isExtra) {
        area.replaceChildren();
        var game = CORE.makeRiddle(Math.random);
        var remaining = game.cards.slice();
        var askedCount = 0;
        var solved = false;
        var tracker = makeTrack('riddle');

        var statusBar = ui.el('div', 'sk-riddle-status');
        var remainEl = ui.el('span', 'sk-riddle-remain', '');
        var countEl = ui.el('span', 'sk-riddle-count', '');
        var speakBtn = ui.button('🔊', 'mx-btn sk-riddle-say', function () {
          say('남은 도형이 ' + remaining.length + '개예요.');
        });
        speakBtn.setAttribute('aria-label', '남은 도형 수 듣기');
        statusBar.appendChild(remainEl);
        statusBar.appendChild(countEl);
        statusBar.appendChild(speakBtn);

        var cardsRow = ui.el('div', 'sk-riddle-cards');
        var cardBtns = [];
        var answerEl = ui.el('div', 'sk-riddle-answer', '');
        answerEl.hidden = true;
        var chipsBox = ui.el('div', 'sk-riddle-chips');
        var endBox = ui.el('div', 'sk-riddle-end');
        endBox.hidden = true;

        area.appendChild(statusBar);
        area.appendChild(cardsRow);
        area.appendChild(answerEl);
        area.appendChild(chipsBox);
        area.appendChild(endBox);

        function isAlive(target) {
          var i;
          for (i = 0; i < remaining.length; i += 1) {
            if (remaining[i] === target) return true;
          }
          return false;
        }

        function updateStatus() {
          remainEl.textContent = '남은 도형 ' + remaining.length + '개';
          countEl.textContent = askedLabel(askedCount);
        }

        function finishWin(btn) {
          if (solved) return;
          solved = true;
          btn.disabled = true;
          btn.classList.remove('is-ready');
          btn.classList.add('is-found');
          tracker.done();
          if (typeof ctx.praise === 'function') ctx.praise();
          if (typeof global.fairyReward === 'function') global.fairyReward();
          var doneNow = typeof ctx.isDone === 'function' ? ctx.isDone() : false;
          if (!isExtra && !doneNow && typeof ctx.complete === 'function') {
            ctx.complete();
          } else {
            counter.add();
          }
          var name = CORE.SHAPE_KINDS[game.secret.kind].name;
          say('정답! ' + J(name, 'ieyo') + '.');
          endBox.replaceChildren();
          endBox.appendChild(ui.guide('🎉 ' + J(name, 'ieyo') + '.'));
          endBox.appendChild(ui.doneBadge('맞혔어요!'));
          endBox.appendChild(counter.view());
          var actRow = ui.el('div', 'sk-riddle-actions');
          actRow.appendChild(ui.button('🔁 한 판 더', 'mx-btn primary', function () {
            startRound(true);
          }));
          if (typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function') {
            actRow.appendChild(ui.button('다음 관 ▶', 'mx-btn', function () {
              ctx.goNext();
            }));
          }
          endBox.appendChild(actRow);
          endBox.hidden = false;
        }

        function syncCards() {
          var onlyOne = remaining.length === 1;
          var i, alive, btn;
          for (i = 0; i < game.cards.length; i += 1) {
            alive = isAlive(game.cards[i]);
            btn = cardBtns[i];
            btn.classList.toggle('is-out', !alive);
            btn.classList.toggle('is-ready', !solved && onlyOne && alive);
            btn.disabled = solved || !(onlyOne && alive);
          }
        }

        function renderChips() {
          chipsBox.replaceChildren();
          if (solved || remaining.length <= 1) {
            chipsBox.hidden = true;
            return;
          }
          chipsBox.hidden = false;
          var list = CORE.riddleChips(remaining, Math.random);
          var i;
          for (i = 0; i < list.length; i += 1) {
            (function (chip) {
              var btn = ui.button(chip.text, 'mx-btn sk-riddle-chip', function () {
                if (solved) return;
                var yes = CORE.riddleAnswer(game.secret, chip);
                var ansText = yes ? '네!' : '아니요!';
                var nextRem = [];
                var k;
                askedCount += 1;
                for (k = 0; k < remaining.length; k += 1) {
                  if (CORE.riddleAnswer(remaining[k], chip) === yes) {
                    nextRem.push(remaining[k]);
                  }
                }
                remaining = nextRem;
                answerEl.textContent = chip.text + ' → ' + ansText;
                answerEl.hidden = false;
                updateStatus();
                syncCards();
                renderChips();
                if (remaining.length === 1) {
                  say(ansText + ' 하나만 남았어요. 반짝이는 도형을 눌러요.');
                } else {
                  say(ansText);
                }
              });
              chipsBox.appendChild(btn);
            })(list[i]);
          }
        }

        var idx;
        for (idx = 0; idx < game.cards.length; idx += 1) {
          (function (cardItem) {
            var btn = ui.button('', 'mx-btn sk-riddle-card', function () {
              if (solved || btn.disabled) return;
              finishWin(btn);
            });
            btn.disabled = true;
            btn.setAttribute('aria-label', '도형 카드');
            var fig = DRAW.shape(cardItem.shape);
            btn.appendChild(fig && fig.el ? fig.el : fig);
            cardBtns.push(btn);
            cardsRow.appendChild(btn);
          })(game.cards[idx]);
        }

        updateStatus();
        syncCards();
        renderChips();
        say('질문을 눌러 숨은 도형을 찾아요.');
      }

      var firstExtra = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
      startRound(firstExtra);
    }
  };

  // 6관: 🎯 도형 빙고
  var lab6 = {
    title: '6관 🎯 도형 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 도형 빙고');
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
        title: '🎯 도형 빙고',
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

  global.ShapeKindsLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
