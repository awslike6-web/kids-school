// 초등 6학년 1학기 '6. 직육면체의 겉넓이와 부피' 탐험관 1~7관 및 마운트 (CVolLabs, docs/math_6-1_cvol_spec.md)
(function (global) {
  'use strict';

  var KEY = 'cvol61';
  var UNIT = '6. 직육면체의 겉넓이와 부피';
  var CORE = global.CVolCore;
  var DRAW = global.CVolDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 마주 보는 면',
    body: '직육면체는 마주 보는 면끼리 모양과 크기가 같아요. 크기가 다른 세 면의 넓이를 더해 × 2 하면 겉넓이예요.',
    question: {
      question: '세 면이 2, 3, 4 cm²이면 겉넓이는?',
      choices: ['18', '9', '24'],
      answer: 0,
      explain: '(2 + 3 + 4) × 2 = 18이라서 18 cm²예요.'
    }
  };

  var LADDER2 = {
    title: '🪜 옆면 띠와 정육면체',
    body: '옆면 넷을 펼치면 긴 직사각형 하나예요. 가로는 밑면의 둘레, 세로는 높이예요. 정육면체는 여섯 면이 모두 같아서 한 면 × 6이에요.',
    question: {
      question: '밑면 둘레 10 cm, 높이 3 cm이면 옆면 넓이는?',
      choices: ['30', '13', '60'],
      answer: 0,
      explain: '밑면 둘레 × 높이는 10 × 3 = 30이라서 30 cm²예요.'
    }
  };

  var LADDER3 = {
    title: '🪜 한 층씩 세기',
    body: '한 층에 놓인 쌓기나무 수에 층 수를 곱해요. 한 층 6개, 3층이면 18개, 18 cm³예요.',
    question: {
      question: '한 층 4개, 5층이면 몇 cm³?',
      choices: ['20', '9', '24'],
      answer: 0,
      explain: '한 층 4개씩 5층이라서 4 × 5 = 20, 20 cm³예요.'
    }
  };

  var LADDER4 = {
    title: '🪜 부피 공식',
    body: '가로 × 세로가 한 층의 쌓기나무 수, 높이가 층 수예요.',
    question: {
      question: '가로 2, 세로 3, 높이 4 cm의 부피는?',
      choices: ['24', '9', '52'],
      answer: 0,
      explain: '2 × 3 × 4 = 24라서 24 cm³예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 세 번 곱하기',
    body: '정육면체는 모서리가 모두 같아서 한 모서리를 세 번 곱해요.',
    question: {
      question: '한 모서리 3 cm의 부피는?',
      choices: ['27', '9', '54'],
      answer: 0,
      explain: '3 × 3 × 3 = 27이라서 27 cm³예요.'
    }
  };

  var LADDER6 = {
    title: '🪜 1 m³는 얼마?',
    body: '1 m는 100 cm라서 1 m³ = 100 × 100 × 100 = 1,000,000 cm³예요.',
    question: {
      question: '2 m³는 몇 cm³?',
      choices: ['2,000,000', '200', '20,000'],
      answer: 0,
      explain: '1 m³는 1,000,000 cm³라서 2 m³는 2,000,000 cm³예요.'
    }
  };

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

  // 문제 그림(겨냥도·쌓기나무·두 덩어리·전개도). 묻는 값은 그림에 쓰지 않는다
  function drawFor(ui, d) {
    if (!d) return null;
    if (!DRAW) return null;
    if (d.type === 'box') return DRAW.box(ui, d);
    if (d.type === 'stack') return DRAW.stack(ui, d);
    if (d.type === 'twoStacks') return DRAW.twoStacks(ui, d);
    if (d.type === 'net') return DRAW.net(ui, d);
    return null;
  }

  // 그림 → 상황 → 질문·보기. 정답 뒤 다음 문제를 바로 연다
  function makeRenderer(ladder) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false;
      var pic = drawFor(ui, p.draw);
      if (pic && pic.el) box.appendChild(pic.el);
      if (p.fact) box.appendChild(ui.el('div', 'cv-fact', p.fact));
      box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
        if (solved) return;
        solved = true;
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
    title: '1관 직육면체의 겉넓이',
    icon: '📦',
    sub: '여섯 면 = 세 쌍',
    guide: '전개도와 겨냥도를 보고 직육면체의 겉넓이를 구해 보아요.',
    steps: ['크기가 다른 세 면을 찾아요', '세 면의 넓이를 모두 더해요', '마주 보는 면까지 × 2 해요'],
    whyBody: '직육면체의 여섯 면은 위아래, 앞뒤, 양옆처럼 마주 보는 두 면씩 모양과 크기가 같아요. 가로 5 cm, 세로 3 cm, 높이 4 cm이면 크기가 다른 세 면 넓이 15, 12, 20 cm²를 더한 뒤 × 2 하면 여섯 면을 모두 더한 94 cm²가 돼요.',
    ladder: LADDER1
  });

  var lab2 = buildLab(2, {
    title: '2관 옆면·정육면체 겉넓이',
    icon: '🧊',
    sub: '옆면 띠·한 면×6',
    guide: '옆면 띠의 넓이와 정육면체의 겉넓이를 구해 보아요.',
    steps: ['옆면 띠 = 밑면 둘레 × 높이', '정육면체는 여섯 면이 같아요', '정육면체는 한 면 넓이 × 6'],
    whyBody: '옆면 넷을 펼쳐 이어 붙이면 가로가 밑면의 둘레, 세로가 높이인 긴 직사각형 하나가 돼요. 밑면 둘레가 16 cm이고 높이가 4 cm이면 옆면 넓이는 16 × 4 = 64 cm²예요. 정육면체는 여섯 면이 모두 같아서 한 모서리가 4 cm이면 한 면 16 cm²에 × 6 해 96 cm²예요.',
    ladder: LADDER2
  });

  var lab3 = buildLab(3, {
    title: '3관 부피와 1 cm³',
    icon: '🧱',
    sub: '쌓기나무로 세기',
    guide: '1 cm³ 쌓기나무로 물건의 부피를 세고 비교해 보아요.',
    steps: ['쌓기나무 한 개는 1 cm³예요', '한 층에 놓인 개수를 세어요', '한 층 수 × 층 수 = 부피'],
    whyBody: '한 모서리가 1 cm인 쌓기나무 한 개의 부피를 1 cm³라고 해요. 한 층에 6개씩 3층으로 쌓으면 모두 6 × 3 = 18개이므로 부피는 18 cm³예요. 한 층씩 묶어 세면 안쪽에 숨은 쌓기나무까지 빠뜨리지 않고 셀 수 있어요.',
    ladder: LADDER3
  });

  var lab4 = buildLab(4, {
    title: '4관 직육면체의 부피',
    icon: '📐',
    sub: '가로 × 세로 × 높이',
    guide: '가로, 세로, 높이를 이용해 직육면체의 부피를 구해 보아요.',
    steps: ['가로 × 세로 = 한 층의 넓이', '높이는 쌓인 층 수와 같아요', '부피 = 가로 × 세로 × 높이'],
    whyBody: '가로 5 cm, 세로 3 cm인 밑면에는 1 cm³ 쌓기나무가 한 층에 5 × 3 = 15개 놓여요. 높이가 4 cm이면 그 층이 4층 쌓이므로 15 × 4 = 60개, 부피는 60 cm³예요. 그래서 가로 × 세로 × 높이로 바로 구할 수 있어요.',
    ladder: LADDER4
  });

  var lab5 = buildLab(5, {
    title: '5관 정육면체의 부피',
    icon: '🎲',
    sub: '한 모서리 세 번',
    guide: '한 모서리의 길이로 정육면체의 부피를 구해 보아요.',
    steps: ['정육면체는 모서리가 모두 같아요', '한 모서리를 세 번 곱해요', '겉넓이는 ÷ 6으로 한 면부터'],
    whyBody: '정육면체는 가로, 세로, 높이가 모두 같은 특별한 직육면체예요. 한 모서리가 4 cm이면 가로 4, 세로 4, 높이 4라서 부피는 4 × 4 × 4 = 64 cm³예요. 같은 수를 세 번 곱하면 정육면체의 부피가 나와요.',
    ladder: LADDER5
  });

  var lab6 = buildLab(6, {
    title: '6관 1 m³',
    icon: '🏗️',
    sub: '1 m³와 cm³',
    guide: '큰 부피 단위 1 m³를 이해하고 단위를 바꾸어 보아요.',
    steps: ['1 m는 100 cm와 같아요', '100을 세 번 곱하면 100만', 'cm를 m로 바꾼 뒤 곱해요'],
    whyBody: '1 m는 100 cm와 같아요. 한 모서리가 1 m인 정육면체 안에는 1 cm³ 쌓기나무가 가로 100개, 세로 100개, 높이 100층으로 들어가요. 그래서 1 m³ = 100 × 100 × 100 = 1,000,000 cm³예요.',
    ladder: LADDER6
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['겉넓이 = 세 면 합 × 2', '부피 = 가로 × 세로 × 높이', '1 m³ = 1,000,000 cm³']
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

  global.CVolLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
