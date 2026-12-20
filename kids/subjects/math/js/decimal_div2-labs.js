// 초등 6학년 2학기 '2. 소수의 나눗셈' 탐험관 1~7관 및 마운트 (DecDiv2Labs, docs/math_6-2_decdiv_spec.md)
(function (global) {
  'use strict';

  var KEY = 'ddiv62';
  var UNIT = '2. 소수의 나눗셈';
  var CORE = global.DecDiv2Core;
  var DRAW = global.DecDivDraw;
  var DRAW2 = global.DecDiv2Draw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 똑같이 10배',
    body: '두 수를 똑같이 10배 해도 몫은 같아요. 12 ÷ 3 = 120 ÷ 30 = 4예요.',
    question: {
      question: '6 ÷ 2와 몫이 같은 것은?',
      choices: ['60 ÷ 20', '60 ÷ 2', '6 ÷ 20'],
      answer: 0,
      explain: '6과 2를 똑같이 10배 한 60 ÷ 20도 몫이 3이에요.'
    }
  };

  var LADDER3 = {
    title: '🪜 소수점 옮기기',
    body: '나누는 수가 자연수가 되게 두 수의 소수점을 똑같이 옮겨요.',
    question: {
      question: '5.04 ÷ 1.4 = □ ÷ 14에서 □는?',
      choices: ['50.4', '504', '5.04'],
      answer: 0,
      explain: '1.4를 14로 한 칸 옮겼으니 5.04도 한 칸 옮겨 50.4예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 반올림',
    body: '구하려는 자리 아래 숫자가 5 이상이면 올리고, 4 이하면 버려요.',
    question: {
      question: '0.67을 반올림해 소수 첫째 자리까지 나타내면?',
      choices: ['0.7', '0.6', '0.67'],
      answer: 0,
      explain: '소수 둘째 자리 숫자가 7이라 올려서 0.7이에요.'
    }
  };

  var SHIFT_STEPS = ['나누는 수가 자연수가 되게', '두 수의 소수점을 똑같이 옮겨요', '자연수처럼 나누고 옮긴 소수점 위에 찍어요'];
  var ROUND_STEPS = ['한 자리 더 나눠요', '방금 구한 끝자리 숫자를 봐요', '5 이상이면 올리고 4 이하면 버려요'];
  var REST_STEPS = ['몫을 자연수까지만 구해요', '남는 양의 소수점은 그대로 내려 찍어요', '곱하고 더해서 확인해요'];

  // 이야기 문제는 식을 숨기고 해설에만 쓴다
  var HIDE_EXPR = { 'nat-story': true, 'rest-count': true, 'rest-amount': true };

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

  // 정답 전에 보일 그림(옮기기 판·남는 양 막대)과 정답 뒤에만 채우는 반올림 띠
  function makeScene(ui, p) {
    if (p.board === 'shift' && p.shift) {
      return DRAW2.shiftBoard(ui, { a: p.a, b: p.b, shift: p.shift });
    }
    if (p.board === 'rest' && p.rest) {
      return DRAW2.restBar(ui, { a: p.a, b: p.b, q: p.rest.q, r: p.rest.r, unit: p.story ? p.story.unit : '' });
    }
    if (p.round) {
      return DRAW2.roundStrip(ui, { text: p.round.text, place: p.round.place, up: p.round.up, answerText: p.answerText });
    }
    return null;
  }

  // 도움 식 → 상황 → 식 → 그림 → 질문·보기. 정답 뒤 그림에서 풀이를 재생하고 다음 문제를 바로 연다
  // o.showScene: 1~6관 true, 7관 false(식만)
  function makeRenderer(ladder, o) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false;
      var scene = null;
      if (p.helper) box.appendChild(DRAW.helper(ui, p.helper).el);
      if (p.fact) box.appendChild(ui.el('div', 'dd2-fact', p.fact));
      if (p.expr && !HIDE_EXPR[p.kind]) box.appendChild(global.MathDrill.expr(ui, p.expr));
      if (o.showScene) {
        scene = makeScene(ui, p);
        if (scene) box.appendChild(scene.el);
      }
      box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
        if (solved) return;
        solved = true;
        // 풀이 장면은 그림 위에서 재생하고 다음 문제는 바로 아래에 연다(기다리게 하지 않음)
        if (scene && typeof scene.play === 'function') scene.play();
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
        var render = makeRenderer(spec.ladder || null, { showScene: num !== 7 });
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
    sub: '똑같이 10배·100배',
    guide: '자연수의 나눗셈을 보고 소수 ÷ 소수의 몫을 찾아보아요.',
    steps: ['두 수가 몇 배가 됐는지 봐요', '두 수가 똑같이 커졌나 봐요', '똑같이 커지면 몫은 그대로예요'],
    whyBody: '12.6 ÷ 0.6에서 두 수를 똑같이 10배 하면 126 ÷ 6이에요. 0.6이 12.6 안에 몇 번 들어가는지와 6이 126 안에 몇 번 들어가는지는 같아서 몫은 21 그대로예요.',
    ladder: LADDER1
  });

  var lab2 = buildLab(2, {
    title: '2관 자릿수가 같은 소수',
    icon: '✏️',
    sub: '똑같이 옮겨 세로셈',
    guide: '두 수의 소수점을 똑같이 옮겨 자연수의 나눗셈으로 바꿔 보아요.',
    steps: SHIFT_STEPS,
    whyBody: '7.2 ÷ 0.4에서 두 수의 소수점을 한 칸씩 옮기면 72 ÷ 4예요. 두 수를 똑같이 10배 한 것이라 몫은 18 그대로예요.'
  });

  var lab3 = buildLab(3, {
    title: '3관 자릿수가 다른 소수',
    icon: '🔀',
    sub: '나누는 수 자리만큼 옮기기',
    guide: '나누는 수의 소수 자리 수만큼 두 수의 소수점을 옮겨 보아요.',
    steps: SHIFT_STEPS,
    whyBody: '5.04 ÷ 1.4는 1.4를 14로 한 칸 옮기고 5.04도 한 칸 옮겨 50.4 ÷ 14로 나눠요. 7.8 ÷ 0.26은 두 칸 옮겨야 하는데 7.8은 자리가 모자라서 끝에 0을 붙여 780 ÷ 26으로 나눠요.',
    ladder: LADDER3
  });

  var lab4 = buildLab(4, {
    title: '4관 자연수 ÷ 소수',
    icon: '🍞',
    sub: '0을 붙여 옮기기',
    guide: '자연수 끝에 0을 붙여 소수점을 옮겨 보아요.',
    steps: SHIFT_STEPS,
    whyBody: '9 ÷ 1.5에서 1.5를 15로 옮기면 9도 한 칸 옮겨야 해요. 9는 9.0과 같아서 끝에 0을 붙여 90 ÷ 15 = 6이에요. 1보다 작은 수로 나누면 몫이 나누어지는 수보다 커져요.'
  });

  var lab5 = buildLab(5, {
    title: '5관 몫을 반올림해요',
    icon: '🎯',
    sub: '한 자리 더 나눠 반올림',
    guide: '나누어떨어지지 않는 몫을 반올림해서 나타내 보아요.',
    steps: ROUND_STEPS,
    whyBody: '2 ÷ 3 = 0.666…은 끝없이 이어져요. 소수 첫째 자리까지 나타내려면 소수 둘째 자리까지 구한 0.66에서 둘째 자리 6을 보고 올려서 0.7로 써요.',
    ladder: LADDER5
  });

  var lab6 = buildLab(6, {
    title: '6관 나누어 주고 남는 양',
    icon: '🎁',
    sub: '몫은 자연수까지, 남는 양',
    guide: '몇 번 나누어 줄 수 있고 얼마가 남는지 알아보아요.',
    steps: REST_STEPS,
    whyBody: '설탕 15.3 kg을 4 kg씩 담으면 4 × 3 = 12라서 3봉지를 담고 15.3 − 12 = 3.3 kg이 남아요. 남는 양의 소수점은 15.3의 소수점 자리 그대로예요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '2~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: SHIFT_STEPS
  });

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '6-2',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.DecDiv2Labs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
