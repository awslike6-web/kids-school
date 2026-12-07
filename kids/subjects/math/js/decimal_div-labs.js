// 초등 6학년 1학기 '3. 소수의 나눗셈' 탐험관 1~7관 및 마운트 (DecDivLabs, docs/math_6-1_decdiv_spec.md)
(function (global) {
  'use strict';

  var KEY = 'ddiv61';
  var UNIT = '3. 소수의 나눗셈';
  var CORE = global.DecDivCore;
  var DRAW = global.DecDivDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 1/10배',
    body: '소수점이 왼쪽으로 한 칸 가면 1/10배예요. 12.3의 1/10배는 1.23이에요.',
    question: {
      question: '45.6의 1/10배는?',
      choices: ['4.56', '456', '0.456'],
      answer: 0,
      explain: '소수점이 왼쪽으로 한 칸 가서 45.6의 1/10배는 4.56이에요.'
    }
  };

  var LADDER3 = {
    title: '🪜 일의 자리에 0',
    body: '일의 자리를 못 나누면 몫에 0.을 먼저 써요.',
    question: {
      question: '2.4 ÷ 3의 몫은 0.□예요. □는?',
      choices: ['8', '7', '9'],
      answer: 0,
      explain: '24 ÷ 3 = 8이라서 2.4 ÷ 3의 몫은 0.8이에요.'
    }
  };

  var LADDER4 = {
    title: '🪜 끝에 0 붙이기',
    body: '3.4와 3.40은 같은 수예요.',
    question: {
      question: '2.5와 같은 수는?',
      choices: ['2.50', '2.05', '25.0'],
      answer: 0,
      explain: '소수 끝에 0을 붙여도 크기가 같아서 2.5와 2.50은 같은 수예요.'
    }
  };

  var DIV_STEPS = ['자연수처럼 나눠요', '소수점을 바로 위에 찍어요', '남으면 끝에 0을 붙여 나눠요'];

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환
  function toAskWrongs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) out.push({ token: list[i].text, mistake: list[i].mistake });
    return out;
  }

  function buildHints(wrongs, p) {
    var map = {};
    for (var i = 0; i < wrongs.length; i += 1) {
      var m = wrongs[i] && wrongs[i].mistake;
      if (m) map[m] = CORE.hintFor(m, p);
    }
    return map;
  }

  // 에러리스 3지선다 (질문 자동 읽기 없음)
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
      onSolved: onSolved
    });
  }

  // 도움 식 → 상황 → 식 → 빈 세로셈 틀 → 질문·보기. 정답 뒤 틀 위에서 풀이를 채우고 다음 문제를 연다
  // o.showBoard: 2~5관 true, 7관 false(식만)
  function makeRenderer(ladder, o) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false;
      var board = null;
      if (p.helper) box.appendChild(DRAW.helper(ui, p.helper).el);
      if (p.fact) box.appendChild(ui.el('div', 'dd-fact', p.fact));
      if (p.expr) box.appendChild(global.MathDrill.expr(ui, p.expr));
      if (o.showBoard && p.board) {
        board = DRAW.board(ui, { a: p.a, b: p.b });
        box.appendChild(board.el);
      }
      box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
        if (solved) return;
        solved = true;
        // 풀이 장면은 틀 위에서 재생하고 다음 문제는 바로 아래에 연다(기다리게 하지 않음)
        if (board && typeof board.play === 'function') board.play();
        next();
      }));
    };
  }

  // 관 공통 틀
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
        if (spec.whyBody) card.appendChild(global.MathDrill.why(ui, '왜 그럴까?', spec.whyBody));
        var area = ui.el('div', '');
        card.appendChild(area);
        container.appendChild(card);
        var render = makeRenderer(spec.ladder || null, { showBoard: num !== 7 });
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          makeRound: function () { return CORE.makeRound(num, Math.random); },
          renderProblem: function (box, p, next, extra, counter) {
            render(ui, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 자연수의 나눗셈으로',
    icon: '🔟',
    sub: '1/10배·1/100배',
    guide: '자연수의 나눗셈 몫을 보고 소수의 나눗셈 몫을 찾아보아요.',
    steps: ['자연수의 나눗셈을 봐요', '나누어지는 수가 몇 배인지 봐요', '몫도 같은 배로 해요'],
    whyBody: '나누어지는 수가 1/10배가 되면 몫도 1/10배가 돼요. 369 ÷ 3 = 123이면 36.9 ÷ 3 = 12.3, 3.69 ÷ 3 = 1.23이에요.',
    ladder: LADDER1
  });

  var lab2 = buildLab(2, {
    title: '2관 세로셈으로',
    icon: '✏️',
    sub: '자연수처럼 나누고 찍기',
    guide: '자연수처럼 나누고 몫의 소수점을 바로 위에 찍어 보아요.',
    steps: DIV_STEPS,
    whyBody: '64 ÷ 4 = 16처럼 나누고, 6.4는 64의 1/10배라서 몫도 16의 1/10배인 1.6이에요. 그래서 몫의 소수점은 나누어지는 수의 소수점 바로 위에 찍어요.'
  });

  var lab3 = buildLab(3, {
    title: '3관 몫이 1보다 작을 때',
    icon: '🐣',
    sub: '일의 자리에 0',
    guide: '나누어지는 수가 나누는 수보다 작으면 몫이 어떻게 되는지 알아보아요.',
    steps: DIV_STEPS,
    whyBody: '2.4 ÷ 3에서 일의 자리 2는 3으로 나눌 수 없어요. 그래서 몫의 일의 자리에 0을 쓰고 소수점을 찍은 다음 24 ÷ 3 = 8을 써서 0.8이 돼요.',
    ladder: LADDER3
  });

  var lab4 = buildLab(4, {
    title: '4관 끝에 0을 붙여요',
    icon: '0️⃣',
    sub: '0을 내려 계속 나누기',
    guide: '나누어떨어지지 않으면 소수 끝에 0을 붙여 계속 나눠 보아요.',
    steps: DIV_STEPS,
    whyBody: '3.4와 3.40은 같은 수예요. 그래서 남은 수가 있으면 끝에 0을 붙여 내려서 계속 나눌 수 있어요. 7 ÷ 4도 7을 7.00으로 보고 나누면 1.75예요.',
    ladder: LADDER4
  });

  var lab5 = buildLab(5, {
    title: '5관 몫에 0을 써요',
    icon: '🕳️',
    sub: '몫의 소수 첫째 자리 0',
    guide: '내린 수가 나누는 수보다 작을 때 몫에 0을 써 보아요.',
    steps: ['자연수처럼 나눠요', '못 나누면 몫에 0을 써요', '다음 자리를 내려 나눠요'],
    whyBody: '6.24 ÷ 6에서 소수 첫째 자리 2는 6으로 나눌 수 없어요. 몫에 0을 쓰고 4를 내려 24 ÷ 6 = 4를 하면 1.04예요. 0을 빠뜨리면 1.4가 되어 틀려요.'
  });

  var lab6 = buildLab(6, {
    title: '6관 어림과 이야기',
    icon: '🎯',
    sub: '소수점 위치 확인',
    guide: '어림해서 몫이 대략 얼마인지 보고, 이야기를 나눗셈으로 풀어 보아요.',
    steps: ['나누는 수의 배수 중 가까운 수를 찾아요', '어림한 몫을 구해요', '가까운 수를 골라요'],
    whyBody: '19.2 ÷ 4는 19.2를 4의 배수 중 가까운 20으로 어림하면 20 ÷ 4 = 5예요. 그래서 몫은 5에 가까운 4.8이고, 0.48이나 48은 아니에요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '2~6관 문제를 세로셈 틀 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: DIV_STEPS
  });

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '6-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.DecDivLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
