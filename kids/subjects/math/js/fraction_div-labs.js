// 초등 6학년 1학기 '1. 분수의 나눗셈' 탐험관 1~7관 및 마운트 (FracDivLabs, docs/math_6-1_fracdiv_spec.md)
(function (global) {
  'use strict';

  var KEY = 'fdiv61';
  var UNIT = '1. 분수의 나눗셈';
  var CORE = global.FracDivCore;
  var DRAW = global.FracDivDraw;
  var F5DRAW = global.Frac5Draw;
  var FC = global.FractionCore;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 똑같이 나누기',
    body: '사탕 8개를 4명이 똑같이 나누면 한 사람 몫은 2개예요. 이것을 8 ÷ 4의 몫이라고 해요.',
    question: {
      question: '6 ÷ 3의 몫은 얼마일까요?',
      choices: ['2', '3', '18'],
      answer: 0,
      explain: '사탕 6개를 3명이 똑같이 나누면 한 사람 몫은 2개예요.'
    }
  };

  var LADDER3 = {
    title: '🪜 분수의 뜻',
    body: '4/5는 1/5이 4개예요.',
    question: {
      question: '3/7은 1/7이 몇 개일까요?',
      choices: ['3개', '7개', '4개'],
      answer: 0,
      explain: '3/7은 전체를 7등분한 것 중 3개이므로 1/7이 3개예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 분수의 곱셈',
    body: '분자끼리, 분모끼리 곱해요.',
    question: {
      question: '2/3 × 1/5을 계산하면?',
      choices: ['2/15', '2/8', '3/10'],
      answer: 0,
      explain: '분자끼리 곱하면 2 × 1 = 2, 분모끼리 곱하면 3 × 5 = 15이므로 2/15예요.'
    }
  };

  var LADDER6 = {
    title: '🪜 대분수를 가분수로',
    body: '2와 1/3은 1/3이 7개라서 7/3이에요.',
    question: {
      question: '1과 2/5를 가분수로 나타내면?',
      choices: ['7/5', '3/5', '12/5'],
      answer: 0,
      explain: '1과 2/5는 1/5이 5 + 2 = 7개라서 7/5이에요.'
    }
  };

  var CALC_STEPS = [
    '÷ 자연수를 × 1/자연수로 바꿔요',
    '분자끼리, 분모끼리 곱해요',
    '기약분수로, 1보다 크면 대분수로'
  ];

  function fracPart(f) {
    return { w: 0, n: f.n, d: f.d };
  }

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환 (value 보존)
  function toAskWrongs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i];
      var entry = { token: item.text, mistake: item.mistake };
      if (item.value !== undefined) entry.value = item.value;
      out.push(entry);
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

  // 약분 안 한 답(not-reduced)을 고르면 문제 상자 안에 나누기 디딤돌 줄을 한 번만 펼친다
  function makeStepstoneHandler(ui) {
    return function (text, wrongInfo, qBox) {
      if (!wrongInfo || wrongInfo.mistake !== 'not-reduced' || !wrongInfo.value) return;
      if (!qBox || qBox.querySelector('.f5-stepstone')) return;
      if (!F5DRAW || typeof F5DRAW.divideRow !== 'function') return;
      var fp = fracPart(wrongInfo.value);
      var tok = FC ? FC.token(fp) : (fp.n + '/' + fp.d);
      var label = CORE && typeof CORE.josaFrac === 'function'
        ? CORE.josaFrac(fp, 'eul')
        : (tok + '을');
      var stepWrap = ui.el('div', 'f5-stepstone');
      var title = ui.el('p', 'f5-stepstone-title');
      ui.fill(title, '🪜 ' + label + ' 더 나눠 볼까요?');
      stepWrap.appendChild(title);
      stepWrap.appendChild(F5DRAW.divideRow(fp, null, null, { fill: ui.fill }));
      qBox.appendChild(stepWrap);
    };
  }

  // 정답 뒤 확인 장면: 5·6관 약분된 문제(분모 <= 24, 답 <= 1)만 막대 merge 장면 표시
  function showConfirmScene(ui, box, p, next) {
    if (!p.raw || !p.answer || !F5DRAW || typeof F5DRAW.splitBar !== 'function') {
      next();
      return;
    }
    var rawD = p.raw.d;
    var ansD = p.answer.d;
    if (rawD === ansD || rawD > 24 || CORE.value(p.answer) > 1 || rawD % ansD !== 0) {
      next();
      return;
    }
    var k = rawD / ansD;
    if (!(k > 1)) {
      next();
      return;
    }
    var wrap = ui.el('div', 'fd-confirm');
    var label = ui.el('p', 'fd-note');
    ui.fill(
      label,
      '✨ ' + CORE.josaFrac(p.raw, 'eul') + ' ' + CORE.josaNum(k, 'ro') + ' 약분하면 ' + CORE.josaFrac(p.answer, 'ieyo')
    );
    wrap.appendChild(label);
    var resBar = F5DRAW.splitBar(rawD, p.raw.n, 'blue');
    wrap.appendChild(resBar.el);
    box.appendChild(wrap);
    global.setTimeout(function () {
      if (!box.isConnected) return;
      resBar.merge(k, next);
    }, 400);
  }

  // 에러리스 3지선다 공통 생성기 (질문 자동 읽기 없음)
  function askWrap(ui, p, extra, counter, ladder, onSolved) {
    var wrongs = toAskWrongs(CORE.wrongChoices(p, Math.random));
    return global.MathDrill.ask(ui, {
      question: p.question,
      answer: p.answerText,
      wrongs: wrongs,
      hints: buildHints(wrongs, p),
      hint: '다시 천천히 생각해 봐요',
      explain: p.explain,
      prefix: KEY,
      kind: p.kind,
      extra: extra,
      counter: counter,
      ladder: ladder || null,
      ladderLabel: ladder ? LADDER_LABEL : undefined,
      onWrong: makeStepstoneHandler(ui),
      onSolved: onSolved
    });
  }

  function appendHeader(ui, box, p) {
    if (p.fact) {
      var factEl = ui.el('div', 'fd-fact');
      ui.fill(factEl, p.fact);
      box.appendChild(factEl);
    }
    if (p.expr) {
      box.appendChild(global.MathDrill.expr(ui, p.expr));
    }
  }

  // 그림 조작 문제 (play): 조작 완료(onDone) 뒤에만 질문·보기 열기
  function renderPlay(ui, box, p, next, extra, counter, ladder, labNum) {
    var askShown = false;
    var solved = false;

    appendHeader(ui, box, p);

    function openAsk() {
      if (askShown || !box.isConnected) return;
      askShown = true;
      box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
        if (solved) return;
        solved = true;
        showConfirmScene(ui, box, p, next);
      }));
    }

    if (p.draw && p.draw.type === 'share') {
      var shareView = DRAW.shareBars(ui, {
        a: p.draw.a,
        b: p.draw.b,
        onDone: openAsk
      });
      box.appendChild(shareView.el);
      return;
    }

    if (p.draw && p.draw.type === 'group') {
      var groupView = DRAW.groupBar(ui, {
        d: p.draw.d,
        a: p.draw.a,
        n: p.draw.n,
        divisible: p.draw.divisible,
        mode: labNum === 4 ? 'choose' : 'one',
        onDone: openAsk,
        onTry: function (state) {
          if (state === 'stuck') return;
        }
      });
      box.appendChild(groupView.el);
      return;
    }

    openAsk();
  }

  // 일반 3지선다 (pick): fact → 식 → 질문·보기 → 정답 후 확인 장면
  function renderPick(ui, box, p, next, extra, counter, ladder) {
    var solved = false;
    appendHeader(ui, box, p);
    box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
      if (solved) return;
      solved = true;
      showConfirmScene(ui, box, p, next);
    }));
  }

  // mode별 문제 렌더러
  function makeRenderer(labNum, ladder) {
    return function (ui, box, p, next, extra, counter) {
      if (p.mode === 'play') {
        renderPlay(ui, box, p, next, extra, counter, ladder, labNum);
        return;
      }
      renderPick(ui, box, p, next, extra, counter, ladder);
    };
  }

  // 관 공통 틀 생성기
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
        if (spec.whyBody) {
          card.appendChild(global.MathDrill.why(ui, spec.whyTitle || '왜 그럴까?', spec.whyBody));
        }
        var area = ui.el('div', 'f5-area');
        card.appendChild(area);
        container.appendChild(card);
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          makeRound: function () {
            return CORE.makeRound(num, Math.random);
          },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(ui, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 몫이 1보다 작은 나눗셈',
    icon: '🍰',
    sub: '막대 나누어 주기',
    guide: '자연수 ÷ 자연수의 몫을 막대로 나누어 분수로 나타내 보아요.',
    steps: [
      '똑같이 나눠요',
      '한 사람 몫을 봐요',
      '막대 하나가 1이에요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '1 ÷ 4는 막대 하나를 4명이 나눈 것이라 한 사람 몫은 1/4이에요. 3 ÷ 4는 1/4이 3개라서 3/4이에요.',
    renderProblem: makeRenderer(1, LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 몫이 1보다 큰 나눗셈',
    icon: '🍫',
    sub: '대분수로',
    guide: '몫이 1보다 큰 나눗셈을 가분수와 대분수로 나타내 보아요.',
    steps: [
      '나누어지는 수를 분자에 써요',
      '나누는 수를 분모에 써요',
      '1보다 크면 대분수로 바꿔요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '7 ÷ 3은 막대 7개를 3명이 나눠요. 2개씩 받고 남은 1개를 3조각으로 나눠 1/3씩 더 받아요.',
    renderProblem: makeRenderer(2, null)
  });

  var lab3 = buildLab(3, {
    title: '3관 분수 ÷ 자연수 ①',
    icon: '🧩',
    sub: '그대로 묶기',
    guide: '분자가 자연수로 나누어떨어질 때 칠한 칸을 똑같이 묶어 보아요.',
    steps: [
      '칠한 칸을 봐요',
      '똑같이 묶어요',
      '한 묶음을 분수로 읽어요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '분자가 나누는 수로 나누어떨어지면 분자만 나누면 빨라요. 분모는 그대로예요.',
    renderProblem: makeRenderer(3, LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 분수 ÷ 자연수 ②',
    icon: '✂️',
    sub: '쪼개서 묶기',
    guide: '칠한 칸이 그대로 안 나뉘면 칸을 쪼개서 똑같이 묶어 보아요.',
    steps: [
      '나누어떨어지나 봐요',
      '안 되면 칸을 쪼개요',
      '한 묶음을 분수로 읽어요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '3/5은 6/10과 크기가 같아요. 6칸이면 2묶음으로 똑같이 나눌 수 있어요.',
    renderProblem: makeRenderer(4, null)
  });

  var lab5 = buildLab(5, {
    title: '5관 분수의 곱셈으로',
    icon: '✖️',
    sub: '÷ n = × 1/n',
    guide: '분수 ÷ 자연수를 분수의 곱셈으로 바꾸어 계산해 보아요.',
    steps: CALC_STEPS,
    whyTitle: '왜 그럴까?',
    whyBody: '4로 나누는 것은 4묶음 중 하나를 구하는 것이라 1/4을 곱하는 것과 같아요.',
    renderProblem: makeRenderer(5, LADDER5)
  });

  var lab6 = buildLab(6, {
    title: '6관 대분수 ÷ 자연수',
    icon: '🎂',
    sub: '가분수로 바꿔서',
    guide: '대분수를 가분수로 바꾼 뒤 분수의 곱셈으로 계산해 보아요.',
    steps: [
      '대분수를 가분수로 바꿔요',
      '× 1/자연수로 바꿔 곱해요',
      '기약분수로, 1보다 크면 대분수로'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '자연수 부분과 분수 부분을 따로 나누지 말고, 먼저 가분수로 바꾸면 한 번에 계산할 수 있어요.',
    renderProblem: makeRenderer(6, LADDER6)
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 계산 문제를 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: CALC_STEPS,
    renderProblem: makeRenderer(7, null)
  });

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      fractions: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '6-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.FracDivLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
