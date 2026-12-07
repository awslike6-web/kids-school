// 초등 6학년 1학기 '2. 각기둥과 각뿔' 탐험관 1~7관 및 마운트 (PrismLabs, docs/math_6-1_prism_spec.md)
(function (global) {
  'use strict';

  var KEY = 'prism61';
  var UNIT = '2. 각기둥과 각뿔';
  var CORE = global.PrismCore;
  var DRAW = global.PrismDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 직육면체',
    body: '직육면체는 모양이 같은 면이 마주 보고 3쌍 있어요.',
    question: {
      question: '직육면체의 면은 모두 몇 개일까요?',
      choices: ['6개', '4개', '8개'],
      answer: 0,
      explain: '마주 보는 면이 3쌍이라 면은 모두 6개예요.'
    }
  };

  var LADDER2 = {
    title: '🪜 모서리와 꼭짓점',
    body: '면과 면이 만나는 선이 모서리, 모서리가 만나는 점이 꼭짓점이에요.',
    question: {
      question: '직육면체의 꼭짓점은 몇 개일까요?',
      choices: ['8개', '6개', '12개'],
      answer: 0,
      explain: '위에 4개, 아래에 4개라서 꼭짓점은 8개예요.'
    }
  };

  var LADDER3 = {
    title: '🪜 묶음으로 세기',
    body: '같은 수가 3묶음이면 × 3으로 세요.',
    question: {
      question: '5개씩 3묶음은 모두 몇 개일까요?',
      choices: ['15개', '8개', '53개'],
      answer: 0,
      explain: '5 × 3 = 15라서 모두 15개예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 다각형 이름',
    body: '변이 5개인 도형은 오각형이에요.',
    question: {
      question: '변이 6개인 도형의 이름은?',
      choices: ['육각형', '오각형', '칠각형'],
      answer: 0,
      explain: '변이 6개인 도형은 육각형이에요.'
    }
  };

  var COUNT_STEPS = ['한 밑면의 변을 세요', '몇 묶음인지 봐요', '곱하거나 더해요'];

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환
  function toAskWrongs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) out.push({ token: list[i].text, mistake: list[i].mistake });
    return out;
  }

  // 오답 mistake별 힌트 맵 (그림 유무·각기둥/각뿔은 hintFor가 고름)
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

  // 그림(겨냥도·전개도)은 바로 보이고 질문도 바로 열린다. 전개도는 정답 뒤 [접어 보기]
  function makeRenderer(ladder) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false;
      var netView = null;
      if (p.draw && p.draw.type === 'net') {
        netView = DRAW.net(ui, p.draw);
        box.appendChild(netView.el);
      } else if (p.draw) {
        box.appendChild(DRAW.solid(ui, p.draw, Math.random).el);
      }
      box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
        if (solved) return;
        solved = true;
        if (netView && typeof netView.revealFold === 'function') netView.revealFold();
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
        var render = makeRenderer(spec.ladder || null);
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
    title: '1관 각기둥의 이름',
    icon: '🏛️',
    sub: '밑면 찾고 이름 짓기',
    guide: '마주 보는 같은 두 면을 찾아 각기둥의 이름을 지어 보아요.',
    steps: ['마주 보는 같은 두 면을 찾아요', '그 면의 변을 세요', '모양 이름 + 기둥'],
    whyBody: '모양과 크기가 같고 마주 보는 두 면이 밑면이에요. 밑면이 오각형이면 오각기둥이에요. 옆면 수는 밑면의 변 수와 같아요.',
    ladder: LADDER1
  });

  var lab2 = buildLab(2, {
    title: '2관 각기둥의 구성 요소',
    icon: '🧱',
    sub: '밑면·옆면·모서리·높이',
    guide: '표시한 부분이 무엇인지, 높이가 몇 cm인지 알아보아요.',
    steps: ['면인지 선인지 점인지 봐요', '밑면과 만나는지 봐요', '이름을 골라요'],
    whyBody: '밑면과 만나는 면이 옆면이에요. 면과 면이 만나는 선이 모서리, 모서리가 만나는 점이 꼭짓점이에요. 두 밑면 사이를 수직으로 잰 길이가 높이예요.',
    ladder: LADDER2
  });

  var lab3 = buildLab(3, {
    title: '3관 각기둥 세기',
    icon: '🔢',
    sub: '면·모서리·꼭짓점',
    guide: '한 밑면의 변 수로 면·모서리·꼭짓점을 묶어서 세어 보아요.',
    steps: COUNT_STEPS,
    whyBody: '각기둥의 모서리는 위 밑면, 아래 밑면, 옆 모서리로 같은 수가 3묶음이에요. 꼭짓점은 위·아래 2묶음이고, 면은 옆면에 밑면 2개를 더해요.',
    ladder: LADDER3
  });

  var lab4 = buildLab(4, {
    title: '4관 각기둥의 전개도',
    icon: '📐',
    sub: '전개도 읽기',
    guide: '전개도를 보고 어떤 각기둥이 되는지 알아보아요.',
    steps: ['밑면 두 개를 찾아요', '밑면의 변을 세요', '접으면 만나는 선을 찾아요'],
    whyBody: '각기둥의 전개도에는 밑면 2개와 직사각형 옆면이 밑면의 변 수만큼 있어요. 옆면의 세로 길이가 각기둥의 높이예요.'
  });

  var lab5 = buildLab(5, {
    title: '5관 각뿔 알아보기',
    icon: '🔺',
    sub: '이름·구성 요소',
    guide: '밑면이 하나인 각뿔의 이름과 구성 요소를 알아보아요.',
    steps: ['밑면 하나를 찾아요', '그 면의 변을 세요', '모양 이름 + 뿔'],
    whyBody: '각뿔은 밑면이 1개이고 옆면은 모두 삼각형이에요. 옆면이 모두 만나는 꼭대기 점이 각뿔의 꼭짓점이에요.',
    ladder: LADDER5
  });

  var lab6 = buildLab(6, {
    title: '6관 각뿔 세기',
    icon: '🔢',
    sub: '면·모서리·꼭짓점',
    guide: '한 밑면의 변 수로 각뿔의 면·모서리·꼭짓점을 세어 보아요.',
    steps: COUNT_STEPS,
    whyBody: '각뿔의 모서리는 밑면 모서리와 옆 모서리로 같은 수가 2묶음이에요. 면은 옆면에 밑면 1개를, 꼭짓점은 밑면의 꼭짓점에 각뿔의 꼭짓점 1개를 더해요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: COUNT_STEPS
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

  global.PrismLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
