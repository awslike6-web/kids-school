// 초등 6학년 2학기 '5. 원의 둘레와 넓이' 탐험관 1~7관 및 마운트 (CAreaLabs, docs/math_6-2_carea_spec.md)
(function (global) {
  'use strict';

  var KEY = 'carea62';
  var UNIT = '5. 원의 둘레와 넓이';
  var CORE = global.CAreaCore;
  var DRAW = global.CAreaDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDERS = {
    1: {
      title: '🪜 정육각형 둘레',
      body: '원 안 정육각형은 한 변이 반지름이라 둘레가 반지름 × 6 = 지름 × 3이에요.',
      question: {
        question: '지름 4 cm인 원 안 정육각형의 둘레는?',
        choices: ['12 cm', '24 cm', '8 cm'],
        answer: 0,
        explain: '한 변이 반지름 2 cm라서 2 × 6 = 12, 12 cm예요.'
      }
    },
    3: {
      title: '🪜 지름 × 원주율',
      body: '원주는 지름에 원주율을 곱해요. 지름 10 cm면 10 × 3.14 = 31.4예요.',
      question: {
        question: '지름 2 cm, 원주율 3.14면 원주는?',
        choices: ['6.28 cm', '5.14 cm', '3.14 cm'],
        answer: 0,
        explain: '2 × 3.14 = 6.28이라서 6.28 cm예요.'
      }
    },
    4: {
      title: '🪜 지름 × 지름 ÷ 2',
      body: '원 밖 정사각형은 지름 × 지름, 원 안 정사각형은 지름 × 지름 ÷ 2예요.',
      question: {
        question: '지름 4 cm인 원 안 정사각형의 넓이는?',
        choices: ['8 cm²', '16 cm²', '4 cm²'],
        answer: 0,
        explain: '4 × 4 ÷ 2 = 8이라서 8 cm²예요.'
      }
    },
    5: {
      title: '🪜 반지름 × 반지름',
      body: '반지름 3 cm면 3 × 3 = 9, 9 × 3.14 = 28.26이에요.',
      question: {
        question: '반지름 2 cm, 원주율 3이면 넓이는?',
        choices: ['12 cm²', '6 cm²', '4 cm²'],
        answer: 0,
        explain: '2 × 2 × 3 = 12라서 12 cm²예요.'
      }
    },
    6: {
      title: '🪜 빼서 구해요',
      body: '색칠한 부분은 큰 넓이에서 작은 넓이를 빼요. 반원은 원의 넓이 ÷ 2예요.',
      question: {
        question: '넓이 50 cm²에서 20 cm²를 빼면?',
        choices: ['30 cm²', '70 cm²', '20 cm²'],
        answer: 0,
        explain: '50 − 20 = 30이라서 30 cm²예요.'
      }
    }
  };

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

  // 문제 그림: 원 · 다각형 · 두 정사각형 · 물결 직사각형 · 색칠한 넓이. 7관(연습 마당)은 그림 없음
  function drawFor(ui, d) {
    if (!d || !DRAW) return null;
    if (d.type === 'circle') return DRAW.circle(ui, d);
    if (d.type === 'poly') return DRAW.polygons(ui, d);
    if (d.type === 'squares') return DRAW.squares(ui, d);
    if (d.type === 'cut') return DRAW.cutRect(ui, d);
    if (d.type === 'shaded') return DRAW.shaded(ui, d);
    return null;
  }

  function makeRenderer(withPic) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false, pic = withPic ? drawFor(ui, p.draw) : null, wrongs, node, slot;
      if (pic && pic.el) box.appendChild(pic.el);
      if (p.chip) box.appendChild(ui.el('div', 'ca-chip', p.chip));
      if (p.fact) box.appendChild(ui.fill(ui.el('div', 'ca-fact'), p.fact));
      slot = ui.el('div', '');
      box.appendChild(slot);
      wrongs = toAskWrongs(CORE.wrongChoices(p, Math.random));
      node = global.MathDrill.ask(ui, {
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
        ladder: LADDERS[p.lab] || null,
        ladderLabel: LADDERS[p.lab] ? LADDER_LABEL : undefined,
        onSolved: function () {
          if (solved) return;
          solved = true;
          if (withPic && pic && pic.set && p.solved) {
            if (p.solved.width !== undefined) pic.set(p.solved);
            else if (p.solved.text) pic.set(p.solved.text);
          }
          next();
        }
      });
      box.appendChild(node);
    };
  }

  function buildLab(num, spec) {
    var render = makeRenderer(num !== 7);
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
    title: '1관 원주와 지름',
    icon: '🍩',
    sub: '원주는 지름의 몇 배?',
    guide: '원 안 정육각형과 원 밖 정사각형의 둘레로 원주를 어림해 보아요.',
    steps: ['원 안 정육각형 둘레 = 지름 × 3', '원 밖 정사각형 둘레 = 지름 × 4', '원주는 그 사이예요'],
    whyBody: '원의 둘레를 원주라고 해요. 원 안 정육각형은 한 변이 반지름이라 둘레가 지름의 3배예요. 원 밖 정사각형은 한 변이 지름이라 둘레가 지름의 4배예요. 원주는 정육각형보다 길고 정사각형보다 짧아서 지름의 3배보다 길고 4배보다 짧아요.'
  });

  var lab2 = buildLab(2, {
    title: '2관 원주율',
    icon: '🥧',
    sub: '원주 ÷ 지름',
    guide: '원주를 지름으로 나눈 값, 원주율을 알아보아요.',
    steps: ['원주 ÷ 지름 = 원주율', '원이 커져도 원주율은 같아요', '어림할 때는 3을 곱해요'],
    whyBody: '원이 커지면 원주도 지름도 같은 비율로 커져요. 그래서 원주 ÷ 지름은 어떤 원이든 늘 같아요. 이 값을 원주율이라고 하고 3.14로 써요. 어림할 때는 3을 쓰기도 해요.'
  });

  var lab3 = buildLab(3, {
    title: '3관 원주·지름 구하기',
    icon: '📏',
    sub: '지름 × 원주율',
    guide: '원주율로 원주와 지름을 구해 보아요.',
    steps: ['반지름이면 × 2로 지름', '원주 = 지름 × 원주율', '지름 = 원주 ÷ 원주율'],
    whyBody: '원주율 = 원주 ÷ 지름이에요. 그래서 원주 = 지름 × 원주율, 지름 = 원주 ÷ 원주율로 구할 수 있어요. 반지름이 주어지면 먼저 2배 해서 지름을 만들어요.'
  });

  var lab4 = buildLab(4, {
    title: '4관 원의 넓이 어림',
    icon: '🔲',
    sub: '두 정사각형 사이',
    guide: '원 안 정사각형과 원 밖 정사각형으로 원의 넓이를 어림해 보아요.',
    steps: ['밖 정사각형 = 지름 × 지름', '안 정사각형 = 지름 × 지름 ÷ 2', '원의 넓이는 그 사이예요'],
    whyBody: '원 밖 정사각형은 한 변이 지름이라 넓이가 지름 × 지름이에요. 원 안 정사각형은 두 대각선이 지름이라 넓이가 지름 × 지름 ÷ 2예요. 원의 넓이는 안 정사각형보다 넓고 밖 정사각형보다 좁아요.'
  });

  var lab5 = buildLab(5, {
    title: '5관 원의 넓이 구하기',
    icon: '🍕',
    sub: '반지름 × 반지름 × 원주율',
    guide: '원을 잘라 붙인 직사각형으로 원의 넓이를 구해 보아요.',
    steps: ['지름이면 ÷ 2로 반지름', '반지름 × 반지름', '× 원주율'],
    whyBody: '원을 아주 잘게 잘라 번갈아 붙이면 직사각형에 가까워져요. 가로는 원주의 반 = 반지름 × 원주율, 세로는 반지름이에요. 그래서 원의 넓이 = 반지름 × 반지름 × 원주율이에요.'
  });

  var lab6 = buildLab(6, {
    title: '6관 여러 가지 원의 넓이',
    icon: '🎯',
    sub: '반원·고리·빼기',
    guide: '반원, 고리, 정사각형에서 원을 뺀 부분의 넓이를 구해 보아요.',
    steps: ['전체 넓이를 구해요', '빼거나 반으로 나눠요', '단위 cm²를 붙여요'],
    whyBody: '반원은 원의 넓이를 반으로 나눠요. 고리는 큰 원 넓이에서 작은 원 넓이를 빼요. 정사각형 안에 꼭 맞는 원이면 정사각형 넓이에서 원의 넓이를 빼요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['원주 = 지름 × 원주율', '넓이 = 반지름 × 반지름 × 원주율', '색칠한 부분은 빼서 구해요']
  });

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

  global.CAreaLabs = { mount: mount, LADDERS: LADDERS };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
