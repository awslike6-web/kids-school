// 초등 3학년 1학기 '1. 덧셈과 뺄셈' 탐험관 1~6관 및 마운트 (ThreeDigitLabs, docs/math_3-1_addsub_spec.md)
(function (global) {
  'use strict';

  var KEY = 'add3';
  var UNIT = '1. 덧셈과 뺄셈';
  var CORE = global.ThreeDigitCore;
  var MINUS = (CORE && CORE.MINUS) || '\u2212';
  var BOX = (CORE && CORE.BOX) || '□';
  var LADDER_LABEL = '🪜 2학년 계단 다시 보기';

  // 숫자·글자 뒤 조사 연결
  function J(text, type) {
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  var LADDER1 = {
    title: '🪜 두 자리 받아올림',
    body: '일의 자리끼리 더해 10이 넘으면 십의 자리로 1을 올려요.',
    question: {
      question: '38 + 45는?',
      choices: ['83', '73', '713'],
      answer: 0,
      explain: '8 + 5 = 13에서 1을 십의 자리로 올려 ' + J('83', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 받아올림 한 번',
    body: '올린 1을 윗자리에 꼭 더해요.',
    question: {
      question: '256 + 137은?',
      choices: ['393', '383', '3813'],
      answer: 0,
      explain: '일의 자리 받아올림 1을 십의 자리에 더해 ' + J('393', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 두 자리 받아내림',
    body: '일의 자리가 모자라면 십의 자리에서 10을 빌려 와요.',
    question: {
      question: '52 ' + MINUS + ' 17은?',
      choices: ['35', '45', '34'],
      answer: 0,
      explain: '십의 자리에서 10을 빌려 와 계산하면 ' + J('35', 'ieyo') + '.'
    }
  };

  var LADDER4 = {
    title: '🪜 받아내림 한 번',
    body: '빌려 준 자리는 1 작아진 수로 빼요.',
    question: {
      question: '463 ' + MINUS + ' 128은?',
      choices: ['335', '345', '325'],
      answer: 0,
      explain: '십의 자리가 5가 되어 5 ' + MINUS + ' 2 = 3, 답은 ' + J('335', 'ieyo') + '.'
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

  // 어림 질문을 읽기용 글로 변환 (+ → 더하기, − → 빼기)
  function speakEst(p) {
    return String(CORE.estQuestion(p))
      .replace(/\+/g, '더하기')
      .replace(/\u2212/g, '빼기')
      .replace(/-/g, '빼기');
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

  // 관 공통 틀 생성기 (1~5관)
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

  // 1관·3관 세로셈 칸판 아래 접힌 수 모형 상자
  function buildPicsDetails(ui, p, picMode) {
    var details = ui.el('details', 'add3-pics');
    details.appendChild(ui.el('summary', '', '🧱 수 모형으로 보기'));
    var body = ui.el('div', 'add3-pics-body');
    var row = ui.el('div', 'add3-pic-row');
    row.appendChild(global.BaseTenDraw.picture(p.a));
    if (picMode === 'add') {
      row.appendChild(ui.el('span', 'add3-sign', '+'));
      row.appendChild(global.BaseTenDraw.picture(p.b));
      body.appendChild(row);
    } else {
      body.appendChild(row);
      body.appendChild(ui.guide(p.a + '에서 ' + p.b + '만큼 덜어 내요'));
    }
    details.appendChild(body);
    return details;
  }

  // 1~4관 세로셈 칸판 문제
  function renderColumnProblem(ctx, box, p, next, extra, counter, picMode) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    var t = global.MathDrill.track(KEY, p.kind);
    box.appendChild(global.MathDrill.expr(ui, expr));
    ctx.say(CORE.speakText(p));
    box.appendChild(global.ColumnDraw.column(ui, {
      a: p.a,
      b: p.b,
      op: p.op,
      big: true,
      onWrong: function (picked) { t.wrong(picked); },
      onDone: function () {
        t.done();
        if (extra && counter) counter.add();
        ctx.praise();
        box.appendChild(ui.guide(expr + ' = ' + p.answerText));
        next();
      }
    }));
    if (picMode === 'add' || picMode === 'sub') {
      box.appendChild(buildPicsDetails(ui, p, picMode));
    }
  }

  // 1~4관 공통 렌더러 (column / pick 분기)
  function makeCalcRenderer(ladder, picMode) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'column') {
        renderColumnProblem(ctx, box, p, next, extra, counter, picMode);
        return;
      }
      var ui = ctx.ui;
      var expr = CORE.exprText(p);
      box.appendChild(global.MathDrill.expr(ui, expr));
      box.appendChild(askWrap(ctx, p, extra, counter, next, {
        question: expr + ' = ?',
        speak: CORE.speakText(p),
        ladder: ladder,
        explain: expr + ' = ' + J(p.answerText, 'ieyo') + '.'
      }));
    };
  }

  // 5관: 어림과 □ (모두 pick)
  function renderLab5(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    box.appendChild(global.MathDrill.expr(ui, expr));

    if (p.kind === 'est-add' || p.kind === 'est-sub') {
      box.appendChild(askWrap(ctx, p, extra, counter, next, {
        question: CORE.estQuestion(p),
        speak: speakEst(p),
        explain: J(p.a, 'eun') + ' 약 ' + p.ra + ', ' + J(p.b, 'eun') + ' 약 ' + p.rb + '이라서 약 ' + J(p.answer, 'ieyo') + '.'
      }));
      return;
    }

    var invOp = p.form === 'minus' ? '+' : MINUS;
    var invExpr = p.c + ' ' + invOp + ' ' + p.b;
    var boxHint = BOX + ' = ' + invExpr + '로 구해요';
    var boxHints = {
      'wrong-op': boxHint,
      'off-by-hundred': BOX + ' = ' + invExpr + ', 다시 계산해 봐요',
      'off-by-ten': boxHint,
      'off-by-one': boxHint
    };
    box.appendChild(askWrap(ctx, p, extra, counter, next, {
      question: BOX + '는 얼마일까요?',
      speak: CORE.speakText(p) + '. 네모는 얼마일까요?',
      hints: boxHints,
      hint: boxHint,
      explain: invExpr + ' = ' + p.answerText + '. ' + BOX + '는 ' + J(p.answerText, 'ieyo') + '.'
    }));
  }

  var lab1 = buildLab(1, {
    title: '1관 받아올림 한 번',
    icon: '➕',
    sub: '세 자리 + 세 자리',
    guide: '같은 자리끼리 줄을 맞춰 세 자리 수를 더해 봐요.',
    steps: ['일의 자리부터 차례로 더해요', '합이 10 이상이면 윗자리로 1을 받아올림해요'],
    whyTitle: '받아올림 한 번',
    whyBody: '한 자리의 합이 10 이상이면 10을 윗자리 1로 올려요. 백의 자리에서 받아올림하면 천의 자리가 생겨요.',
    renderProblem: makeCalcRenderer(LADDER1, 'add')
  });

  var lab2 = buildLab(2, {
    title: '2관 받아올림 여러 번',
    icon: '🧮',
    sub: '천의 자리까지',
    guide: '받아올림이 여러 번 나와도 자리마다 차근차근 더해 봐요.',
    steps: ['올린 1을 윗자리 두 수에 꼭 더해요', '백의 자리가 10 이상이면 천의 자리에 써요'],
    whyTitle: '받아올림 여러 번',
    whyBody: '일의 자리·십의 자리·백의 자리에서 연달아 받아올림해도 규칙은 같아요. 올린 1을 잊지 않고 더해요.',
    renderProblem: makeCalcRenderer(LADDER2, '')
  });

  var lab3 = buildLab(3, {
    title: '3관 받아내림 한 번',
    icon: '➖',
    sub: '세 자리 ' + MINUS + ' 세 자리',
    guide: '일의 자리부터 빼고, 모자라면 윗자리에서 받아내림해요.',
    steps: ['일의 자리부터 차례로 빼요', '모자라면 바로 윗자리에서 10을 빌려 와요'],
    whyTitle: '받아내림 한 번',
    whyBody: '모자라는 자리는 윗자리에서 10을 빌려 와 빼고, 빌려 준 자리는 1 작아진 수로 계산해요.',
    renderProblem: makeCalcRenderer(LADDER3, 'sub')
  });

  var lab4 = buildLab(4, {
    title: '4관 받아내림 두 번',
    icon: '🧱',
    sub: '가운데 0, 몇백에서',
    guide: '십의 자리가 0이면 백의 자리에서 차례로 받아내림해요.',
    steps: ['십의 자리가 0이면 백의 자리에서 먼저 빌려 와요', '십의 자리는 9가 되고 일의 자리는 10이 커져요'],
    whyTitle: '가운데 0과 몇백',
    whyBody: '십의 자리가 0이라 못 빌려 주면 백의 자리에서 100을 빌려 와 십의 자리에는 9, 일의 자리에는 10을 나눠 줘요.',
    renderProblem: makeCalcRenderer(LADDER4, '')
  });

  var lab5 = buildLab(5, {
    title: '5관 어림과 ' + BOX,
    icon: '🔎',
    sub: '약 몇백, 거꾸로 구하기',
    guide: '가까운 몇백으로 어림하거나 ' + BOX + '를 거꾸로 구해 봐요.',
    steps: ['어림은 가까운 몇백으로 바꾼 뒤 계산해요', BOX + '는 덧셈·뺄셈의 반대 셈으로 구해요'],
    whyTitle: '어림과 거꾸로 구하기',
    whyBody: '가까운 몇백으로 어림하면 답의 크기를 미리 짐작할 수 있어요. ' + BOX + '는 반대 셈으로 찾아요.',
    renderProblem: renderLab5
  });

  // 6관: 🎯 세 자리 빙고
  var lab6 = {
    title: '6관 🎯 세 자리 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 세 자리 빙고');
      card.appendChild(ui.guide('숫자를 판에 놓고, 들리는 식의 답을 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);
      global.MathBingo.render(area, ctx, {
        title: '🎯 세 자리 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6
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
        grade: '3-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true
      })
    });
  }

  global.ThreeDigitLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
