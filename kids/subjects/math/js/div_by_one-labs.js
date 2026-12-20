// 초등 3학년 2학기 '2. 나눗셈' 탐험관 1~7관 및 마운트 (DivOneLabs, docs/math_3-2_div_spec.md)
(function (global) {
  'use strict';

  var KEY = 'div32';
  var UNIT = '2. 나눗셈';
  var CORE = global.DivOneCore;
  var DRAW_DIV = global.MulDivDraw;
  var DIV = (CORE && CORE.DIV) || '\u00F7';
  var TIMES = (CORE && CORE.TIMES) || '\u00D7';
  var MINUS = '\u2212';
  var LADDER_LABEL = '🪜 계단 다시 보기';
  var PLACES = ['일', '십', '백', '천'];

  // 숫자·글자 뒤 조사 연결
  function J(text, type) {
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  // 숫자 뒤 '이라서/라서' 조사 연결
  function iraseo(n) {
    var hasBatchim = CORE && CORE.josaNum
      ? CORE.josaNum(n, 'iga') === '이'
      : J(n, 'i') === String(n) + '이';
    return n + (hasBatchim ? '이라서' : '라서');
  }

  // 몫 자릿수 n에서 i번째 숫자의 자리 이름 (백·십·일)
  function placeName(n, i) {
    var idx = n - i - 1;
    return PLACES[idx] || '일';
  }

  var LADDER1 = {
    title: '🪜 곱셈구구로 나누기',
    body: '나누는 수의 단 곱셈구구에서 몫을 찾아요.',
    question: {
      question: '24 ' + DIV + ' 4는?',
      choices: ['6', '5', '8'],
      answer: 0,
      explain: '4 ' + TIMES + ' 6 = ' + iraseo(24) + ' ' + J('6', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 똑같이 나누기',
    body: '한 접시에 똑같이 나눠 담아요.',
    question: {
      question: '24 ' + DIV + ' 3은?',
      choices: ['8', '7', '9'],
      answer: 0,
      explain: '3 ' + TIMES + ' 8 = ' + iraseo(24) + ' ' + J('8', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 몫과 나머지',
    body: '나머지는 나누는 수보다 작아야 해요.',
    question: {
      question: '17 ' + DIV + ' 5의 몫과 나머지는?',
      choices: ['몫 3, 나머지 2', '몫 2, 나머지 7', '몫 3, 나머지 3'],
      answer: 0,
      explain: '5 ' + TIMES + ' 3 + 2 = ' + iraseo(17) + ' ' + J('몫 3, 나머지 2', 'ieyo') + '.'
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

  // board 단계 보기(첫째 정답, 둘째·셋째 오답)를 token 형식으로 변환
  function choiceWrongs(list, m1, m2) {
    return [
      { token: list[1], mistake: m1 },
      { token: list[2], mistake: m2 }
    ];
  }

  // 에러리스 3지선다 공통 생성기
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    return global.MathDrill.ask(ctx.ui, {
      question: o.question,
      speak: o.speak,
      answer: o.answer !== undefined ? o.answer : p.answerText,
      wrongs: o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random)),
      hints: o.hints || CORE.HINTS,
      hint: o.hint || '천천히 다시 생각해 볼까요?',
      explain: o.explain,
      prefix: KEY,
      kind: o.kind || p.kind,
      extra: extra,
      counter: counter,
      ladder: o.ladder || null,
      ladderLabel: LADDER_LABEL,
      column: o.column !== false,
      say: ctx.say,
      sayHint: true,
      onSolved: onSolved
    });
  }

  // 관 공통 틀 생성기 (1~6관)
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
          makeRound: function () { return CORE.makeRound(num, Math.random); },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(ctx, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  // 세로셈 board 모드 (단계별 몫 질문 → 나머지가 있으면 나머지 질문 후 채움)
  function renderBoardProblem(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    var steps = CORE.steps(p);
    var n = steps.length;
    var lastIdx = n - 1;
    var hasRem = p.r > 0;

    box.appendChild(global.MathDrill.expr(ui, expr));
    var board = DRAW_DIV.divBoard(ui, p.a, p.b, steps);
    box.appendChild(board.el);
    var stepArea = ui.el('div', 'md4-step-area');
    box.appendChild(stepArea);

    function clearStep() {
      while (stepArea.firstChild) stepArea.removeChild(stepArea.firstChild);
    }

    function finishBoard() {
      var doneText = p.a + ' ' + DIV + ' ' + p.b + ' = ' + p.q + (hasRem ? ' \u2026 ' + p.r : '');
      box.appendChild(ui.guide(doneText));
      next();
    }

    function askRem() {
      var lastStep = steps[lastIdx];
      var rChoices = CORE.remChoices(p, Math.random);
      clearStep();
      board.focus('rem');
      stepArea.appendChild(askWrap(ctx, p, extra, counter, function () {
        board.focus(null);
        board.fillRemain(lastIdx);
        finishBoard();
      }, {
        kind: p.kind + '-rem',
        question: '나머지: ' + lastStep.take + ' ' + MINUS + ' ' + lastStep.product + ' = ?',
        speak: CORE.remSpeak(p),
        answer: rChoices[0],
        wrongs: choiceWrongs(rChoices, 'rem-too-big', 'rem-slip'),
        column: false,
        ladder: ladder,
        explain: lastStep.take + ' ' + MINUS + ' ' + lastStep.product + ' = ' + J(p.r, 'ieyo') + '.'
      }));
    }

    function askStep(i) {
      var s = steps[i];
      var place = placeName(n, i);
      var sChoices = CORE.stepChoices(p, i, Math.random);
      var isLastStep = i === lastIdx;
      var isFinalAsk = isLastStep && !hasRem;

      clearStep();
      board.focus('q' + i);
      stepArea.appendChild(askWrap(ctx, p, extra, isFinalAsk ? counter : null, function () {
        board.fillQuotient(i);
        board.fillProduct(i);
        if (!isLastStep) {
          board.fillRemain(i);
          askStep(i + 1);
          return;
        }
        if (hasRem) {
          askRem();
          return;
        }
        board.focus(null);
        board.fillRemain(lastIdx);
        finishBoard();
      }, {
        kind: p.kind + '-q' + i,
        question: '몫의 ' + place + '의 자리: ' + s.take + ' ' + DIV + ' ' + p.b + '의 몫은?',
        speak: CORE.stepSpeak(p, i),
        answer: sChoices[0],
        wrongs: choiceWrongs(sChoices, 'over-q', 'under-q'),
        column: false,
        ladder: ladder,
        explain: p.b + ' ' + TIMES + ' ' + s.q + ' = ' + iraseo(s.product) + ' ' + place + '의 자리 몫은 ' + J(s.q, 'ieyo') + '.'
      }));
    }

    askStep(0);
  }

  // pick 해설 생성 (곱셈으로 확인하는 글 · 1관 0 붙이기 · 6관 확인 식)
  function pickExplain(p) {
    if (p.kind === 'tens-div') {
      var at = Math.floor(p.a / 10);
      return at + ' ' + DIV + ' ' + p.b + ' = ' + (at / p.b) + '에 0을 붙여 ' + J(p.q, 'ieyo') + '.';
    }
    if (p.kind === 'check-value') {
      return '나누는 수 ' + TIMES + ' 몫 + 나머지 = ' + J('나누어지는 수', 'ieyo') + '.';
    }
    var check = p.b + ' ' + TIMES + ' ' + p.q + (p.r > 0 ? ' + ' + p.r : '') + ' = ' + iraseo(p.a);
    var ans = p.kind === 'story'
      ? (p.r > 0 ? '몫 ' + p.q + ', 나머지 ' + p.r : String(p.q))
      : p.answerText;
    return check + ' ' + J(ans, 'ieyo') + '.';
  }

  // 1~5관 공통 렌더러 (board / pick 분기)
  function makeCalcRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'board') {
        renderBoardProblem(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      var ui = ctx.ui;
      var expr = CORE.exprText(p);
      var qText = p.r > 0 ? expr + '의 몫과 나머지는?' : expr + ' = ?';
      box.appendChild(global.MathDrill.expr(ui, expr));
      box.appendChild(askWrap(ctx, p, extra, counter, next, {
        question: qText,
        speak: CORE.speakText(p),
        ladder: ladder,
        explain: pickExplain(p)
      }));
    };
  }

  // 6관: 맞는지 확인하기 (모두 pick: check-value · check-find · story)
  function renderLab6(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    if (p.fact) {
      box.appendChild(ui.guide(p.fact));
    } else {
      box.appendChild(global.MathDrill.expr(ui, expr));
    }
    box.appendChild(askWrap(ctx, p, extra, counter, next, {
      question: p.question || (p.r > 0 ? expr + '의 몫과 나머지는?' : expr + ' = ?'),
      speak: CORE.speakText(p),
      explain: pickExplain(p)
    }));
  }

  var lab1 = buildLab(1, {
    title: '1관 몇십 ' + DIV + ' 몇',
    icon: '🍪',
    sub: '곱셈구구로, 0 붙이기',
    guide: '십의 자리 숫자를 먼저 나누고, 0을 붙여 몫을 구해요.',
    steps: ['십의 자리 숫자를 나누는 수로 나눠요', '구한 몫 뒤에 0을 붙여요'],
    whyTitle: '몇십 ' + DIV + ' 몇',
    whyBody: '60 ' + DIV + ' 3은 10씩 6묶음을 3으로 나누는 것과 같아요. 한 곳에 2묶음씩 들어가므로 몫은 20이에요.',
    renderProblem: makeCalcRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 몇십몇 ' + DIV + ' 몇',
    icon: '✂️',
    sub: '내림·나머지 없음',
    guide: '십의 자리부터 나누고, 이어서 일의 자리를 차례로 나눠요.',
    steps: ['십의 자리 숫자를 나누어 몫의 십의 자리에 써요', '일의 자리 숫자를 나누어 몫의 일의 자리에 써요'],
    whyTitle: '내림이 없는 나눗셈',
    whyBody: '48 ' + DIV + ' 4는 40 ' + DIV + ' 4 = 10과 8 ' + DIV + ' 4 = 2를 합한 것과 같아요. 십의 자리와 일의 자리를 차례로 나눠요.',
    renderProblem: makeCalcRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 나머지가 있는 나눗셈',
    icon: '🍬',
    sub: '나머지는 나누는 수보다 작게',
    guide: '똑같이 나누고 남는 수를 나머지라고 해요. 나머지는 나누는 수보다 작아요.',
    steps: ['십의 자리와 일의 자리를 차례로 나눠요', '빼서 남은 나머지가 나누는 수보다 작은지 봐요'],
    whyTitle: '나머지의 약속',
    whyBody: '남은 수가 나누는 수와 같거나 크면 한 번 더 나눌 수 있어요. 그래서 나머지는 언제나 나누는 수보다 작아요.',
    renderProblem: makeCalcRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 내림이 있는 나눗셈',
    icon: '🔽',
    sub: '남은 십을 일의 자리로',
    guide: '십의 자리에서 남은 수는 일의 자리 숫자와 합쳐서 다시 나눠요.',
    steps: ['십의 자리를 나누고 남은 수를 아래에 써요', '일의 자리 숫자를 내려 써서 한 번 더 나눠요'],
    whyTitle: '남은 십을 일의 자리로 내리기',
    whyBody: '72 ' + DIV + ' 3에서 10씩 7묶음을 3으로 나누면 1묶음이 남아요. 남은 10과 2를 합친 12를 3으로 나눠 4를 얻어요.',
    renderProblem: makeCalcRenderer(null)
  });

  var lab5 = buildLab(5, {
    title: '5관 세 자리 ' + DIV + ' 한 자리',
    icon: '💯',
    sub: '자리마다 차례로',
    guide: '백의 자리부터 한 자리씩 차례로 나눠요. 백의 자리가 작으면 앞 두 자리부터 나눠요.',
    steps: ['가장 큰 자리부터 나누어 몫을 위에 써요', '곱하고 뺀 뒤 다음 자리를 내려 써서 계속 나눠요'],
    whyTitle: '세 자리 ' + DIV + ' 한 자리',
    whyBody: '세 자리 수도 두 자리 수와 방법이 같아요. 백의 자리 숫자가 나누는 수보다 작으면 백의 자리와 십의 자리를 묶어 먼저 나눠요.',
    renderProblem: makeCalcRenderer(null)
  });

  var lab6 = buildLab(6, {
    title: '6관 맞는지 확인하기',
    icon: '✅',
    sub: '곱셈으로 확인',
    guide: '나누는 수와 몫을 곱하고 나머지를 더해 나누어지는 수가 되는지 확인해요.',
    steps: ['나누는 수와 몫을 먼저 곱해요', '나머지를 더해 나누어지는 수와 같은지 확인해요'],
    whyTitle: '계산이 맞는지 확인하기',
    whyBody: '나눗셈은 똑같이 나누고 남은 것을 찾는 계산이에요. 나누는 수 ' + TIMES + ' 몫 + 나머지가 나누어지는 수와 같으면 바르게 계산한 거예요.',
    renderProblem: renderLab6
  });

  // 7관: 🎯 나눗셈 빙고 (빙고 칸 값은 몫 = bingoAnswer)
  var lab7 = {
    title: '7관 🎯 나눗셈 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 🎯 나눗셈 빙고');
      card.appendChild(ui.guide('숫자를 판에 놓고, 들리는 식의 몫을 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);
      global.MathBingo.render(area, ctx, {
        title: '🎯 나눗셈 빙고',
        makeBingo: function () {
          var list = CORE.makeBingo(Math.random);
          var i;
          for (i = 0; i < list.length; i += 1) {
            list[i].answerText = list[i].bingoAnswer;
          }
          return list;
        },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6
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
        grade: '3-2',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true
      })
    });
  }

  global.DivOneLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
