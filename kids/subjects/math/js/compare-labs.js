// 1-1 수학 「비교하기」 탐험관 1~7관·퀴즈 배틀 (window.CompareLabs) — docs/math_1-1_compare_spec.md §4.
// 초안: 안티그래비티 Neon, 검토: Claude
(function (global) {
  'use strict';

  var KEY = 'cmp11';
  var UNIT = '4. 비교하기';
  var CORE = global.CompareCore;
  var DRAW = global.CompareDraw;

  // 줄인 움직임 설정 확인
  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // CORE.speakText를 거쳐 자연스럽게 읽기
  function sayFor(ctx) {
    return function (text) {
      if (!ctx || typeof ctx.say !== 'function' || !text) return;
      var clean = CORE && typeof CORE.speakText === 'function' ? CORE.speakText(String(text)) : String(text);
      if (clean) ctx.say(clean);
    };
  }

  // 오답 배열을 MathDrill.ask 형식으로 변환
  function toTokens(list) {
    var out = [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      out.push({ token: list[i].text, mistake: list[i].mistake });
    }
    return out;
  }

  // 공용 보기 선택 묻기 (CORE 문제 객체에서 질문·음성·정답·해설·순서·힌트를 그대로 받음)
  function askWrap(box, ctx, p, extra, counter, next) {
    var wrongs = toTokens(CORE.wrongChoices(p, Math.random));
    var isColumn = (p.order && p.order.length >= 3) || wrongs.length >= 2 || p.kind === 'word-what';
    var cfg = {
      question: p.question,
      speak: p.speak !== undefined ? p.speak : p.question,
      answer: p.answerText,
      wrongs: wrongs,
      hints: CORE.HINTS,
      hint: '그림과 질문을 다시 살펴봐요.',
      explain: p.explain,
      prefix: KEY,
      kind: p.kind,
      extra: extra,
      counter: counter,
      say: sayFor(ctx),
      sayHint: true,
      column: isColumn,
      onSolved: next
    };
    if (p.order) cfg.order = p.order;
    box.appendChild(global.MathDrill.ask(ctx.ui, cfg));
  }

  // 조작 버튼 한 번 눌러 움직임이 끝난 뒤에만 질문·보기 표시 (관을 떠나면 읽지 않음)
  function attachAction(box, ctx, btnLabel, runAnim, onReady) {
    var asked = false;
    var btn = ctx.ui.button(btnLabel, 'mx-btn primary cp-act-btn', function () {
      if (btn.disabled) return;
      btn.disabled = true;
      runAnim();
      function showQuestion() {
        if (asked || !box.parentNode) return;
        asked = true;
        onReady();
      }
      if (reducedMotion()) showQuestion();
      else setTimeout(showQuestion, 550);
    });
    box.appendChild(btn);
  }

  // 1~6관 공통 틀 생성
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

  // 1관: 길이
  var lab1 = makeLab(1, {
    title: '1관 길이',
    icon: '📏',
    sub: '길다·짧다',
    guide: '한쪽 끝을 나란히 맞추어 어느 것이 더 긴지 비교해요.',
    algo: ['한쪽 끝을 똑같이 맞춰요', '다른 쪽 끝이 더 나온 쪽이 길어요'],
    whyTitle: '한쪽 끝을 맞추는 까닭',
    whyBody: '시작하는 자리가 다르면 짧은 것도 길어 보일 수 있어요. 꼭 한쪽 끝을 맞추고 비교해요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var view = DRAW.lengths(p.items, { offsets: p.offsets });
      box.appendChild(view.el);
      if (p.kind === 'len-align') {
        attachAction(box, ctx, '◀ 한쪽 끝 맞추기', view.align, function () {
          askWrap(box, ctx, p, extra, counter, next);
        });
        return;
      }
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 2관: 키와 높이
  var lab2 = makeLab(2, {
    title: '2관 키와 높이',
    icon: '🗼',
    sub: '크다·높다',
    guide: '같은 바닥 위에 서 있는 친구와 탑의 높이를 비교해요.',
    algo: ['바닥선이 같은지 확인해요', '맨 위가 더 높이 올라간 쪽을 찾아요'],
    whyTitle: '바닥을 맞추는 까닭',
    whyBody: '키와 높이는 같은 바닥에서 잴 때 똑바로 비교할 수 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      box.appendChild(DRAW.heights(p.items, { look: p.look }));
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 3관: 무게
  var lab3 = makeLab(3, {
    title: '3관 무게',
    icon: '⚖️',
    sub: '무겁다·가볍다',
    guide: '시소에 올려 보고 어느 쪽이 더 무거운지 알아봐요.',
    algo: ['시소에서 아래로 내려간 쪽이 무거워요', '크기가 커도 더 가벼울 수 있어요'],
    whyTitle: '크기와 무게는 달라요',
    whyBody: '풍선처럼 크지만 가벼운 것도 있어요. 시소가 내려간 쪽을 보면 무게를 정확히 알 수 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      if (p.kind === 'wt-three') {
        var stack = ctx.ui.el('div', 'cp-seesaw-stack');
        var pairs = p.pairs || [];
        for (var i = 0; i < pairs.length; i += 1) {
          stack.appendChild(DRAW.seesaw(pairs[i].left, pairs[i].right, {
            tilt: pairs[i].tilt,
            settled: true
          }).el);
        }
        box.appendChild(stack);
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      var ss = DRAW.seesaw(p.left, p.right, { tilt: p.tilt });
      box.appendChild(ss.el);
      attachAction(box, ctx, '⚖️ 올려 보기', ss.drop, function () {
        askWrap(box, ctx, p, extra, counter, next);
      });
    }
  });

  // 4관: 넓이
  var lab4 = makeLab(4, {
    title: '4관 넓이',
    icon: '🟦',
    sub: '넓다·좁다',
    guide: '종이를 겹쳐 보거나 같은 칸의 수를 세어 넓이를 비교해요.',
    algo: ['모서리를 맞춰 겹치면 넓은 쪽이 삐져나와요', '같은 칸을 더 많이 칠한 쪽이 넓어요'],
    whyTitle: '넓이를 비교하는 법',
    whyBody: '눈으로 헷갈릴 때는 종이를 겹쳐 보거나 똑같은 크기 칸이 몇 개인지 세어 봐요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      if (p.kind === 'area-cells') {
        box.appendChild(DRAW.cells(p.items));
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      var pv = DRAW.papers(p.items, {});
      box.appendChild(pv.el);
      if (p.kind === 'area-two') {
        attachAction(box, ctx, '📄 겹쳐 보기', pv.stack, function () {
          askWrap(box, ctx, p, extra, counter, next);
        });
        return;
      }
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 5관: 담을 수 있는 양
  var lab5 = makeLab(5, {
    title: '5관 담을 수 있는 양',
    icon: '🥛',
    sub: '많다·적다',
    guide: '그릇의 크기와 물의 높이·너비를 보고 양을 비교해요.',
    algo: ['같은 컵이면 물이 높이 찬 쪽이 많아요', '높이가 같으면 더 넓은 컵이 많아요'],
    whyTitle: '높이와 너비를 함께 봐요',
    whyBody: '물의 높이가 같아도 컵이 더 넓으면 물이 더 많이 들어 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      box.appendChild(DRAW.vessels(p.items));
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 6관: 비교하는 말
  var lab6 = makeLab(6, {
    title: '6관 비교하는 말',
    icon: '💬',
    sub: '알맞은 말',
    guide: '무엇을 비교하는지 잘 듣고 알맞은 비교하는 말을 골라요.',
    algo: ['길이·무게·넓이·높이·양마다 말이 달라요', '반대말 짝을 떠올리며 골라요'],
    whyTitle: '상황에 맞는 비교하는 말',
    whyBody: '길이는 길다·짧다, 무게는 무겁다·가볍다처럼 비교하는 것에 따라 알맞은 말을 써요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 7관: 비교 빙고
  var lab7 = {
    title: '7관 비교 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 비교 빙고');
      card.appendChild(ui.guide('비교하는 말을 판에 놓고, 들리는 문제의 답을 눌러요!'));
      card.appendChild(global.MathDrill.algo(ui, [
        '비교하는 말 9개를 내 판에 놓아요',
        '문제를 잘 듣고 알맞은 말을 눌러 빙고를 만들어요'
      ]));
      card.appendChild(global.MathDrill.why(
        ui,
        '비교 빙고 즐기기',
        '반대말과 생활 속 비교 말을 떠올리며 3줄 빙고를 완성해 봐요.'
      ));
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
        title: '🎯 비교 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6,
        labels: {
          place: '말을 골라 내 판에 놓아요',
          pickFirst: '먼저 아래 말을 골라요'
        }
      });
    }
  };

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '1-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.CompareLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
