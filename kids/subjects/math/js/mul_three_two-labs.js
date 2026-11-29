// 초등 3학년 2학기 '1. 곱셈' 탐험관 1~7관 및 마운트 (MulBigLabs, docs/math_3-2_mul_spec.md)
(function (global) {
  'use strict';

  var KEY = 'mul32';
  var UNIT = '1. 곱셈';
  var CORE = global.MulBigCore;
  var DRAW_ONE = global.MulOneDraw;
  var DRAW_DIV = global.MulDivDraw;
  var TIMES = (CORE && CORE.TIMES) || '\u00D7';
  var LADDER_LABEL = '🪜 계단 다시 보기';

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

  var LADDER1 = {
    title: '🪜 두 자리 ' + TIMES + ' 한 자리',
    body: '일의 자리부터 곱하고 올림을 윗자리에 더해요.',
    question: {
      question: '24 ' + TIMES + ' 3은?',
      choices: ['72', '62', '92'],
      answer: 0,
      explain: '4 ' + TIMES + ' 3 = 12에서 1을 올리고 2 ' + TIMES + ' 3 + 1 = 7이라서 ' + J('72', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 몇십 ' + TIMES + ' 몇',
    body: '곱셈구구를 하고 0을 붙여요.',
    question: {
      question: '30 ' + TIMES + ' 4는?',
      choices: ['120', '12', '1200'],
      answer: 0,
      explain: '3 ' + TIMES + ' 4 = 12에 0을 하나 붙여 ' + J('120', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 나눠 곱하기',
    body: '일의 자리와 십의 자리를 따로 곱해 더해요.',
    question: {
      question: '12 ' + TIMES + ' 4는?',
      choices: ['48', '44', '84'],
      answer: 0,
      explain: '2 ' + TIMES + ' 4 = 8, 10 ' + TIMES + ' 4 = 40을 더해 ' + J('48', 'ieyo') + '.'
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
  function slotWrongs(p, slot, m1, m2) {
    var list = CORE.slotChoices(p, slot, Math.random);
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

  // 1·2관 세로셈 carry 모드
  function renderCarryProblem(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    var t = global.MathDrill.track(KEY, p.kind);
    box.appendChild(global.MathDrill.expr(ui, expr));
    ctx.say(CORE.speakText(p));
    box.appendChild(DRAW_ONE.carry(ui, {
      a: p.a,
      b: p.b,
      onWrong: function (picked) { t.wrong(picked); },
      onDone: function () {
        t.done();
        if (extra && counter) counter.add();
        ctx.praise();
        box.appendChild(ui.guide(expr + ' = ' + p.answerText));
        next();
      }
    }));
  }

  // 4·5관 두 줄 세로셈 board 모드 (① 일의 자리 곱 → ② 십의 자리 곱 → ③ 두 줄 더하기)
  function renderBoardProblem(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    var b1 = p.b % 10;
    var b2 = Math.floor(p.b / 10);
    var ones = p.a * b1;
    var tens = p.a * b2 * 10;
    box.appendChild(global.MathDrill.expr(ui, expr));
    var board = DRAW_DIV.mulBoard(ui, p.a, p.b);
    box.appendChild(board.el);
    var stepArea = ui.el('div', 'md4-step-area');
    box.appendChild(stepArea);

    function clearStep() {
      while (stepArea.firstChild) stepArea.removeChild(stepArea.firstChild);
    }

    function askSum() {
      clearStep();
      board.focus('sum');
      stepArea.appendChild(askWrap(ctx, p, extra, counter, function () {
        board.focus(null);
        board.fill('sum', function () {
          box.appendChild(ui.guide(expr + ' = ' + p.answerText));
          next();
        });
      }, {
        kind: p.kind + '-sum',
        question: '③ 두 줄 더하기: ' + ones + ' + ' + tens + ' = ?',
        speak: CORE.boardSpeak(p, 'sum'),
        answer: p.answerText,
        wrongs: slotWrongs(p, 'sum', 'add-slip', 'add-slip'),
        ladder: ladder,
        explain: ones + ' + ' + tens + ' = ' + J(p.answerText, 'ieyo') + '.'
      }));
    }

    function askTens() {
      clearStep();
      board.focus('tens');
      stepArea.appendChild(askWrap(ctx, p, extra, null, function () {
        board.fill('tens', askSum);
      }, {
        kind: p.kind + '-tens',
        question: '② 십의 자리 곱: ' + p.a + ' ' + TIMES + ' ' + b2 + '0 = ?',
        speak: CORE.boardSpeak(p, 'tens'),
        answer: String(tens),
        wrongs: slotWrongs(p, 'tens', 'drop-zero', 'table-slip'),
        ladder: ladder,
        explain: p.a + ' ' + TIMES + ' ' + b2 + '0 = ' + J(tens, 'ieyo') + '.'
      }));
    }

    board.focus('ones');
    stepArea.appendChild(askWrap(ctx, p, extra, null, function () {
      board.fill('ones', askTens);
    }, {
      kind: p.kind + '-ones',
      question: '① 일의 자리 곱: ' + p.a + ' ' + TIMES + ' ' + b1 + ' = ?',
      speak: CORE.boardSpeak(p, 'ones'),
      answer: String(ones),
      wrongs: slotWrongs(p, 'ones', 'table-slip', 'table-slip'),
      ladder: ladder,
      explain: p.a + ' ' + TIMES + ' ' + b1 + ' = ' + J(ones, 'ieyo') + '.'
    }));
  }

  // pick 해설 생성 (3관 몇십 곱셈은 0 붙이기 해설)
  function pickExplain(p, expr) {
    var bt = Math.floor(p.b / 10);
    if (p.kind === 'tens-tens') {
      var at = Math.floor(p.a / 10);
      return at + ' ' + TIMES + ' ' + bt + ' = ' + (at * bt) + '에 0을 두 개 붙여 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (p.kind === 'two-tens' || p.kind === 'two-tens-big') {
      return p.a + ' ' + TIMES + ' ' + bt + ' = ' + (p.a * bt) + '에 0을 붙여 ' + J(p.answerText, 'ieyo') + '.';
    }
    return expr + ' = ' + J(p.answerText, 'ieyo') + '.';
  }

  // 1~5관 공통 렌더러 (carry / board / pick 분기)
  function makeCalcRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'carry') {
        renderCarryProblem(ctx, box, p, next, extra, counter);
        return;
      }
      if (p.mode === 'board') {
        renderBoardProblem(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      var ui = ctx.ui;
      var expr = CORE.exprText(p);
      box.appendChild(global.MathDrill.expr(ui, expr));
      box.appendChild(askWrap(ctx, p, extra, counter, next, {
        question: expr + ' = ?',
        speak: CORE.speakText(p),
        ladder: ladder,
        explain: pickExplain(p, expr)
      }));
    };
  }

  // 6관: 생활 속 곱셈 (모두 pick, 문장제)
  function renderLab6(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    box.appendChild(ui.guide(p.fact));
    box.appendChild(askWrap(ctx, p, extra, counter, next, {
      question: p.question,
      speak: CORE.speakText(p),
      explain: expr + ' = ' + iraseo(p.answer) + ' ' + J(p.answerText, 'ieyo') + '.'
    }));
  }

  var lab1 = buildLab(1, {
    title: '1관 세 자리 ' + TIMES + ' 한 자리',
    icon: '➡️',
    sub: '올림 없음·한 번',
    guide: '일의 자리부터 차례로 곱하고, 올림이 있으면 윗자리에 더해요.',
    steps: ['일의 자리부터 한 자리씩 곱해요', '다음 자리 수에 곱하고 올림을 더해요'],
    whyTitle: '세 자리 ' + TIMES + ' 한 자리',
    whyBody: '세 자리 수도 두 자리 수와 방법이 같아요. 일의 자리, 십의 자리, 백의 자리 순서로 곱하고 올림을 더해요.',
    renderProblem: makeCalcRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 올림 여러 번',
    icon: '🔁',
    sub: '천의 자리까지',
    guide: '올림이 여러 번 생기거나 천의 자리까지 커져도 순서는 같아요.',
    steps: ['일의 자리와 십의 자리 올림을 윗자리에 작게 써요', '백의 자리 수에 곱하고 올림을 더해 천의 자리까지 써요'],
    whyTitle: '올림 여러 번과 천의 자리',
    whyBody: '백의 자리 수에 곱하고 올림을 더한 수가 10 이상이면 천의 자리가 생겨요. 자리마다 차근차근 올려요.',
    renderProblem: makeCalcRenderer(null)
  });

  var lab3 = buildLab(3, {
    title: '3관 몇십 ' + TIMES + ' 몇십',
    icon: '0️⃣',
    sub: '0 두 개 붙이기',
    guide: '0을 떼고 먼저 곱한 뒤, 떼어 둔 0만큼 뒤에 붙여요.',
    steps: ['0을 뺀 수끼리 먼저 곱해요', '떼어 둔 0의 개수만큼 뒤에 붙여요'],
    whyTitle: '몇십 ' + TIMES + ' 몇십',
    whyBody: '30 ' + TIMES + ' 20은 3 ' + TIMES + ' 2에 10배를 두 번 한 것과 같아요. 그래서 6 뒤에 0을 두 개 붙여 600이 돼요.',
    renderProblem: makeCalcRenderer(LADDER2)
  });

  var lab4 = buildLab(4, {
    title: '4관 몇 ' + TIMES + ' 몇십몇',
    icon: '📏',
    sub: '두 줄로 곱하기',
    guide: '일의 자리 곱과 십의 자리 곱을 두 줄로 구해 더해요.',
    steps: ['일의 자리 곱을 첫째 줄에, 십의 자리 곱을 둘째 줄에 써요', '두 줄의 수를 자리를 맞추어 더해요'],
    whyTitle: '두 줄로 곱하기',
    whyBody: '6 ' + TIMES + ' 24는 6 ' + TIMES + ' 4와 6 ' + TIMES + ' 20을 더한 값이에요. 일의 자리 곱과 십의 자리 곱을 따로 구해 더해요.',
    renderProblem: makeCalcRenderer(LADDER3)
  });

  var lab5 = buildLab(5, {
    title: '5관 몇십몇 ' + TIMES + ' 몇십몇',
    icon: '🧮',
    sub: '일의 자리 곱 + 십의 자리 곱',
    guide: '두 자리 수끼리도 일의 자리 곱과 십의 자리 곱을 구해 더해요.',
    steps: ['일의 자리 곱을 첫째 줄에, 십의 자리 곱을 둘째 줄에 써요', '두 줄을 같은 자리끼리 더해요'],
    whyTitle: '몇십몇 ' + TIMES + ' 몇십몇',
    whyBody: '24 ' + TIMES + ' 36은 24 ' + TIMES + ' 6과 24 ' + TIMES + ' 30을 더한 값이에요. 십의 자리 곱은 끝이 0이라 한 칸 왼쪽부터 써요.',
    renderProblem: makeCalcRenderer(null)
  });

  var lab6 = buildLab(6, {
    title: '6관 생활 속 곱셈',
    icon: '🛒',
    sub: '큰 수 문장제',
    guide: '이야기를 읽고 한 묶음의 수와 묶음 수를 찾아 곱해요.',
    steps: ['한 묶음에 얼마씩 있는지 찾아요', '묶음 수를 곱해 알맞은 단위를 붙여요'],
    whyTitle: '생활 속 큰 수 곱셈',
    whyBody: '같은 양이 여러 묶음 있을 때는 곱셈으로 구해요. 식을 세워 계산하고 단위를 꼭 확인해요.',
    renderProblem: renderLab6
  });

  // 7관: 🎯 곱셈 빙고
  var lab7 = {
    title: '7관 🎯 곱셈 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 🎯 곱셈 빙고');
      card.appendChild(ui.guide('숫자를 판에 놓고, 들리는 식의 답을 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);
      global.MathBingo.render(area, ctx, {
        title: '🎯 곱셈 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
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

  global.MulBigLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
