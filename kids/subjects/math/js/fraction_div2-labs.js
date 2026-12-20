// 초등 6학년 2학기 '1. 분수의 나눗셈' 탐험관 1~7관 및 마운트 (FracDiv2Labs, docs/math_6-2_fracdiv_spec.md)
(function (global) {
  'use strict';

  var KEY = 'fdiv62';
  var UNIT = '1. 분수의 나눗셈';
  var CORE = global.FracDiv2Core;
  var DRAW = global.FracDiv2Draw;
  var F5DRAW = global.Frac5Draw;
  var FC = global.FractionCore;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 분수의 뜻',
    body: '6/7은 1/7이 6개예요.',
    question: {
      question: '5/9는 1/9이 몇 개일까요?',
      choices: ['5개', '9개', '4개'],
      answer: 0,
      explain: '5/9는 전체를 9등분한 것 중 5개이므로 1/9이 5개예요.'
    }
  };

  var LADDER2 = {
    title: '🪜 나눗셈의 몫을 분수로',
    body: '7 ÷ 2의 몫은 7/2 = 3과 1/2이에요.',
    question: {
      question: '5 ÷ 3의 몫을 대분수로 나타내면?',
      choices: ['1과 2/3', '2와 1/3', '1과 1/3'],
      answer: 0,
      explain: '5 ÷ 3의 몫은 5/3이고 1과 2/3예요.'
    }
  };

  var LADDER3 = {
    title: '🪜 통분',
    body: '분모를 같게 만들어요. 3/4 = 6/8이에요.',
    question: {
      question: '2/3을 분모가 12인 분수로 나타내면?',
      choices: ['8/12', '2/12', '6/12'],
      answer: 0,
      explain: '분모와 분자에 4를 곱하면 8/12이에요.'
    }
  };

  var LADDER4 = {
    title: '🪜 1은 조각 몇 개?',
    body: '1은 1/3이 3개예요.',
    question: {
      question: '2는 1/3이 몇 개일까요?',
      choices: ['6개', '3개', '5개'],
      answer: 0,
      explain: '1은 1/3이 3개이므로 2는 1/3이 6개예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 분수의 곱셈',
    body: '분자끼리, 분모끼리 곱해요.',
    question: {
      question: '2/3 × 5/7을 계산하면?',
      choices: ['10/21', '7/10', '10/7'],
      answer: 0,
      explain: '분자끼리 2 × 5 = 10, 분모끼리 3 × 7 = 21이므로 10/21이에요.'
    }
  };

  var LADDER6 = {
    title: '🪜 대분수를 가분수로',
    body: '1과 1/2은 1/2이 3개라서 3/2이에요.',
    question: {
      question: '2와 1/3을 가분수로 나타내면?',
      choices: ['7/3', '3/3', '5/3'],
      answer: 0,
      explain: '2와 1/3은 1/3이 6 + 1 = 7개라서 7/3이에요.'
    }
  };

  var CALC_STEPS = [
    '뒤 분수의 분모와 분자를 바꿔요',
    '분자끼리, 분모끼리 곱해요',
    '기약분수로, 1보다 크면 대분수로'
  ];

  function fracPart(f) {
    return { w: 0, n: f.n, d: f.d };
  }

  function fracValue(f) {
    if (CORE && typeof CORE.value === 'function') return CORE.value(f);
    if (global.FracDivCore && typeof global.FracDivCore.value === 'function') {
      return global.FracDivCore.value(f);
    }
    return (f.w || 0) + (f.n || 0) / (f.d || 1);
  }

  function josaFrac(f, kind) {
    if (CORE && typeof CORE.josaFrac === 'function') return CORE.josaFrac(f, kind);
    if (global.FracDivCore && typeof global.FracDivCore.josaFrac === 'function') {
      return global.FracDivCore.josaFrac(f, kind);
    }
    var tok = FC ? FC.token(f) : (f.n + '/' + f.d);
    if (kind === 'ieyo') return tok + '이에요';
    return tok + '을';
  }

  function josaNum(n, kind) {
    if (CORE && typeof CORE.josaNum === 'function') return CORE.josaNum(n, kind);
    if (global.FracDivCore && typeof global.FracDivCore.josaNum === 'function') {
      return global.FracDivCore.josaNum(n, kind);
    }
    return String(n) + (kind === 'ro' ? '로' : '');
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
      var label = josaFrac(fp, 'eul');
      var stepWrap = ui.el('div', 'f5-stepstone');
      var title = ui.el('p', 'f5-stepstone-title');
      ui.fill(title, '🪜 ' + label + ' 더 나눠 볼까요?');
      stepWrap.appendChild(title);
      stepWrap.appendChild(F5DRAW.divideRow(fp, null, null, { fill: ui.fill }));
      qBox.appendChild(stepWrap);
    };
  }

  // 정답 뒤 확인 장면: 그림 문제는 해설 한 줄만, 계산 문제는 약분된 경우(분모 <= 24, 답 <= 1) 막대 merge 장면 표시
  function showConfirmScene(ui, box, p, next) {
    if (p.draw || p.mode === 'play') {
      next();
      return;
    }
    if (!p.raw || !p.answer || !F5DRAW || typeof F5DRAW.splitBar !== 'function') {
      next();
      return;
    }
    var rawD = p.raw.d;
    var ansD = p.answer.d;
    if (rawD === ansD || rawD > 24 || fracValue(p.answer) > 1 || rawD % ansD !== 0) {
      next();
      return;
    }
    var k = rawD / ansD;
    if (!(k > 1)) {
      next();
      return;
    }
    var wrap = ui.el('div', 'fd2-confirm');
    var label = ui.el('p', 'fd2-note');
    ui.fill(
      label,
      '✨ ' + josaFrac(p.raw, 'eul') + ' ' + josaNum(k, 'ro') + ' 약분하면 ' + josaFrac(p.answer, 'ieyo')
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
      var factEl = ui.el('div', 'fd2-fact');
      ui.fill(factEl, p.fact);
      box.appendChild(factEl);
    }
    if (p.expr) {
      box.appendChild(global.MathDrill.expr(ui, p.expr));
    }
  }

  // 그림 조작 문제 (play): measureBar 조작 완료(onDone) 뒤에만 질문·보기 열기
  function renderPlay(ui, box, p, next, extra, counter, ladder) {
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

    if (p.draw && p.draw.type === 'measure' && DRAW && typeof DRAW.measureBar === 'function') {
      var measureView = DRAW.measureBar(ui, {
        cells: p.draw.cells,
        shaded: p.draw.shaded,
        group: p.draw.group,
        major: p.draw.major,
        split: p.draw.split,
        unitBefore: p.draw.unitBefore,
        unitAfter: p.draw.unitAfter,
        onDone: openAsk
      });
      box.appendChild(measureView.el);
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
        renderPlay(ui, box, p, next, extra, counter, ladder);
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
    title: '1관 분모가 같은 분수 ÷ 분수 ①',
    icon: '🍰',
    sub: '분자끼리 나누기',
    guide: '분모가 같은 분수끼리 나누어떨어질 때 묶음을 세어 몫을 구해 보아요.',
    steps: [
      '몇 칸씩 묶는지 봐요',
      '묶음을 세어요',
      '분자끼리 나눈 수와 같아요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '6/7 ÷ 2/7은 1/7이 6개 안에 1/7이 2개씩 몇 묶음인지 세는 거라 6 ÷ 2와 같아요.',
    renderProblem: makeRenderer(1, LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 분모가 같은 분수 ÷ 분수 ②',
    icon: '🧩',
    sub: '남은 칸도 분수로',
    guide: '분자끼리 나누어떨어지지 않을 때 남은 칸을 분수로 나타내 보아요.',
    steps: [
      '묶음을 세어요',
      '남은 칸은 한 묶음의 몇인지 봐요',
      '분자끼리 나눠 분수로 써요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '남은 칸이 한 묶음의 절반이면 1/2묶음이에요.',
    renderProblem: makeRenderer(2, LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 분모가 다른 분수 ÷ 분수',
    icon: '🔀',
    sub: '통분해서 나누기',
    guide: '분모가 다른 분수의 나눗셈은 분모를 같게 통분한 뒤 계산해 보아요.',
    steps: [
      '분모를 같게 통분해요',
      '분자끼리 나눠요',
      '1보다 크면 대분수로'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '분모가 같아야 1칸의 크기가 같아서 칸끼리 묶을 수 있어요.',
    renderProblem: makeRenderer(3, LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 자연수 ÷ 분수',
    icon: '🍞',
    sub: '쪼개서 묶기',
    guide: '자연수를 분수 칸으로 쪼개어 묶거나 식으로 계산해 보아요.',
    steps: [
      '1을 분모만큼 쪼개요',
      '분자만큼씩 묶어요',
      '(자연수 ÷ 분자) × 분모'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '1은 1/3이 3개라서 2는 1/3이 6개예요. 2/3씩 묶으면 3묶음이에요.',
    renderProblem: makeRenderer(4, LADDER4)
  });

  var lab5 = buildLab(5, {
    title: '5관 분수의 곱셈으로',
    icon: '✖️',
    sub: '바꾸어 곱하기',
    guide: '나누는 분수의 분모와 분자를 바꾸어 분수의 곱셈으로 계산해 보아요.',
    steps: CALC_STEPS,
    whyTitle: '왜 그럴까?',
    whyBody: '÷ 2/5는 1/5이 몇 묶음인지 센 뒤 2로 나누는 것이라 × 5 ÷ 2, 곧 × 5/2와 같아요.',
    renderProblem: makeRenderer(5, LADDER5)
  });

  var lab6 = buildLab(6, {
    title: '6관 가분수·대분수 ÷ 분수',
    icon: '🎂',
    sub: '가분수로 바꿔서',
    guide: '대분수를 가분수로 바꾼 뒤 분수의 곱셈으로 계산해 보아요.',
    steps: [
      '대분수는 가분수로',
      '뒤 분수를 바꾸어 곱해요',
      '기약분수로, 1보다 크면 대분수로'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '대분수는 가분수로 바꾸면 5관과 똑같이 계산할 수 있어요.',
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
        grade: '6-2',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.FracDiv2Labs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
