// 초등 3학년 1학기 '4. 곱셈' 탐험관 1~7관 및 마운트 (MulOneLabs, docs/math_3-1_mul_spec.md)
(function (global) {
  'use strict';

  var KEY = 'mul3';
  var UNIT = '4. 곱셈';
  var CORE = global.MulOneCore;
  var DRAW = global.MulOneDraw;
  var TIMES = (CORE && CORE.TIMES) || '\u00D7';
  var LADDER_LABEL = '🪜 2학년 계단 다시 보기';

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
    title: '🪜 곱셈구구',
    body: '같은 수를 여러 번 더한 것을 곱셈으로 나타내요.',
    question: {
      question: '3 ' + TIMES + ' 4는?',
      choices: ['12', '7', '15'],
      answer: 0,
      explain: '3을 4번 더하면 12, 3 ' + TIMES + ' 4 = ' + J('12', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 나눠 곱하기',
    body: '일의 자리와 십의 자리를 따로 곱해 더해요.',
    question: {
      question: '12 ' + TIMES + ' 3은?',
      choices: ['36', '15', '33'],
      answer: 0,
      explain: '2 ' + TIMES + ' 3 = 6, 10 ' + TIMES + ' 3 = 30을 더해 ' + J('36', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 올림',
    body: '일의 자리를 곱한 수가 10이거나 10보다 크면 십의 자리로 올려요.',
    question: {
      question: '15 ' + TIMES + ' 2는?',
      choices: ['30', '20', '210'],
      answer: 0,
      explain: '5 ' + TIMES + ' 2 = 10에서 1을 십의 자리로 올려 ' + J('30', 'ieyo') + '.'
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

  // 1관: 몇십 × 몇 (모두 pick, 첫 문제는 수 모형 묶음 그림)
  function renderLab1(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    var explain = expr + ' = ' + J(p.answerText, 'ieyo') + '.';
    box.appendChild(global.MathDrill.expr(ui, expr));
    if (p.kind === 'tens-x-pic') {
      var at = Math.floor(p.a / 10);
      box.appendChild(DRAW.groups(ui, p.a, p.b));
      box.appendChild(ui.guide('십 모형이 ' + at + '개씩 ' + p.b + '묶음이에요'));
      explain = at + ' ' + TIMES + ' ' + p.b + ' = ' + iraseo(at * p.b) + ' ' + expr + ' = ' + J(p.answerText, 'ieyo') + '.';
    }
    box.appendChild(askWrap(ctx, p, extra, counter, next, {
      question: expr + ' = ?',
      speak: CORE.speakText(p),
      ladder: LADDER1,
      explain: explain
    }));
  }

  // 2~5관 세로셈 문제 (2·3관 split, 4·5관 carry)
  function renderColumnProblem(ctx, box, p, next, extra, counter, drawMode) {
    var ui = ctx.ui;
    var expr = CORE.exprText(p);
    var t = global.MathDrill.track(KEY, p.kind);
    var drawFn = drawMode === 'carry' ? DRAW.carry : DRAW.split;
    box.appendChild(global.MathDrill.expr(ui, expr));
    ctx.say(CORE.speakText(p));
    box.appendChild(drawFn(ui, {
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

  // 2~5관 공통 렌더러 (column / pick 분기)
  function makeCalcRenderer(drawMode, ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'column') {
        renderColumnProblem(ctx, box, p, next, extra, counter, drawMode);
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
    title: '1관 몇십 ' + TIMES + ' 몇',
    icon: '🧱',
    sub: '곱셈구구에 0 붙이기',
    guide: '십 모형 묶음을 떠올리며 몇십에 한 자리 수를 곱해 봐요.',
    steps: ['십의 자리 숫자와 곱하는 수를 곱셈구구로 계산해요', '그 수 뒤에 0을 하나 붙여요'],
    whyTitle: '몇십 ' + TIMES + ' 몇',
    whyBody: '30은 십 모형이 3개예요. 30 ' + TIMES + ' 2는 십 모형 3개씩 2묶음이라 6개, 60이 돼요. 그래서 곱셈구구 뒤에 0을 하나 붙여요.',
    renderProblem: renderLab1
  });

  var lab2 = buildLab(2, {
    title: '2관 올림 없는 곱셈',
    icon: '✂️',
    sub: '나눠 곱하기',
    guide: '일의 자리와 십의 자리를 따로 곱한 뒤 더해 봐요.',
    steps: ['일의 자리부터 먼저 곱해요', '십의 자리를 곱한 수와 일의 자리를 곱한 수를 더해요'],
    whyTitle: '나눠 곱하기',
    whyBody: '32는 30과 2로 나눌 수 있어요. 2와 30을 따로 곱해 더하면 두 자리 수 곱셈도 쉽게 구할 수 있어요.',
    renderProblem: makeCalcRenderer('split', LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 십의 자리 올림',
    icon: '💯',
    sub: '답이 세 자리',
    guide: '십의 자리를 곱한 수가 100이 넘어도 나눠 곱하면 쉬워요.',
    steps: ['일의 자리를 먼저 곱해 첫째 줄에 써요', '십의 자리를 곱해 백의 자리까지 쓰고 두 수를 더해요'],
    whyTitle: '답이 세 자리인 곱셈',
    whyBody: '40 ' + TIMES + ' 3 = 120처럼 십의 자리를 곱해 100이 넘으면 백의 자리가 생겨요. 자리를 맞춰 더해요.',
    renderProblem: makeCalcRenderer('split', null)
  });

  var lab4 = buildLab(4, {
    title: '4관 일의 자리 올림',
    icon: '🔼',
    sub: '올림 표시',
    guide: '일의 자리에서 올림이 생기면 십의 자리 위에 작게 써요.',
    steps: ['일의 자리를 곱해 끝 숫자를 쓰고 올림은 위에 작게 써요', '십의 자리를 곱한 뒤 올린 수를 더해요'],
    whyTitle: '일의 자리 올림',
    whyBody: '일의 자리를 곱한 수가 10이거나 10보다 크면 십의 자리로 올려요. 십의 자리를 먼저 곱하고 올린 수를 더해요.',
    renderProblem: makeCalcRenderer('carry', LADDER3)
  });

  var lab5 = buildLab(5, {
    title: '5관 올림 두 번',
    icon: '🔁',
    sub: '일·십의 자리 모두',
    guide: '일의 자리와 십의 자리 모두 올림이 생겨도 차근차근 계산해요.',
    steps: ['일의 자리를 곱해 올림을 십의 자리 위에 써요', '십의 자리를 곱하고 올림을 더해 백의 자리까지 써요'],
    whyTitle: '올림이 두 번인 곱셈',
    whyBody: '올림이 두 번 나와도 순서는 같아요. 일의 자리를 먼저 계산하고, 십의 자리를 곱한 뒤 올린 수를 더해 백의 자리까지 써요.',
    renderProblem: makeCalcRenderer('carry', null)
  });

  var lab6 = buildLab(6, {
    title: '6관 생활 속 곱셈',
    icon: '🛒',
    sub: '몇씩 몇 묶음',
    guide: '이야기를 읽고 몇씩 몇 묶음인지 찾아 곱셈으로 풀어요.',
    steps: ['한 묶음에 몇 개씩 있는지 찾아요', '묶음 수를 곱해 모두 몇 개인지 구해요'],
    whyTitle: '생활 속 곱셈',
    whyBody: '같은 수가 여러 묶음 있을 때는 더하기보다 곱셈이 빨라요. 한 묶음의 수와 묶음 수를 곱해요.',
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
        grade: '3-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true
      })
    });
  }

  global.MulOneLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
