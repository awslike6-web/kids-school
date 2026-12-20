// 초등 6학년 2학기 '4. 비례식과 비례배분' 탐험관 1~7관 및 마운트 (PropLabs, docs/math_6-2_prop_spec.md)
(function (global) {
  'use strict';

  var KEY = 'prop62';
  var UNIT = '4. 비례식과 비례배분';
  var CORE = global.PropCore;
  var DRAW = global.PropDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDERS = {
    1: {
      title: '🪜 비율이 같아요',
      body: '1 : 2와 2 : 4는 비율이 둘 다 1/2이에요. 0이 아닌 같은 수를 두 항에 곱해도 비율은 같아요.',
      question: {
        question: '1 : 3과 비율이 같은 비는?',
        choices: ['2 : 6', '2 : 4', '3 : 1'],
        answer: 0,
        explain: '두 항에 2를 곱하면 2 : 6이에요.'
      }
    },
    2: {
      title: '🪜 최대공약수',
      body: '4와 6을 둘 다 나누는 가장 큰 수는 2예요. 4 : 6을 2로 나누면 2 : 3이에요.',
      question: {
        question: '6 : 9를 간단한 자연수의 비로?',
        choices: ['2 : 3', '3 : 6', '3 : 2'],
        answer: 0,
        explain: '6과 9의 최대공약수 3으로 나누면 2 : 3이에요.'
      }
    },
    3: {
      title: '🪜 최소공배수',
      body: '2와 3의 공배수 중 가장 작은 수는 6이에요. 1/2 : 1/3에 6을 곱하면 3 : 2예요.',
      question: {
        question: '1/2 : 1/4에 4를 곱하면?',
        choices: ['2 : 1', '1 : 2', '2 : 4'],
        answer: 0,
        explain: '1/2 × 4 = 2, 1/4 × 4 = 1이라서 2 : 1이에요.'
      }
    },
    5: {
      title: '🪜 외항의 곱',
      body: '1 : 2 = 3 : 6에서 외항의 곱 1 × 6 = 6, 내항의 곱 2 × 3 = 6으로 같아요.',
      question: {
        question: '1 : 2 = 4 : □에서 □는?',
        choices: ['8', '5', '2'],
        answer: 0,
        explain: '내항의 곱 2 × 4 = 8이라서 1 × □ = 8, □는 8이에요.'
      }
    },
    6: {
      title: '🪜 나누어 가지기',
      body: '10을 2 : 3으로 나누면 다섯 칸 중 두 칸이라 10 × 2/5 = 4, 세 칸이라 10 × 3/5 = 6이에요.',
      question: {
        question: '10을 1 : 4로 나누면 앞의 수는?',
        choices: ['2', '8', '5'],
        answer: 0,
        explain: '다섯 칸 중 한 칸이라 10 × 1/5 = 2예요.'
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

  // 문제 그림: 비례식 줄 또는 비례배분 띠. 7관(연습 마당)은 그림 없음
  function drawFor(ui, d) {
    if (!d || !DRAW) return null;
    if (d.type === 'line') return DRAW.propLine(ui, d);
    if (d.type === 'bar') return DRAW.shareBar(ui, d);
    return null;
  }

  // 풀이 뒤: 비례식 줄을 바꿔 그리기 · 띠에 수 쓰기 · 풀이 줄·띠 새로 붙이기
  function showSolved(ui, box, before, pic, p) {
    var s = p.solved, add = null;
    if (!s) return;
    if (s.type === 'reveal') { if (pic && pic.reveal) pic.reveal(); return; }
    if (s.type === 'chain') add = DRAW.chain(ui, s);
    else if (s.type === 'bar') add = DRAW.shareBar(ui, s);
    else if (s.type === 'line') add = DRAW.propLine(ui, s);
    else if (pic && pic.set) { pic.set(s); return; }
    if (add && add.el) box.insertBefore(add.el, before);
  }

  function makeRenderer(withPic) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false, pic = withPic ? drawFor(ui, p.draw) : null, wrongs, node, slot;
      if (pic && pic.el) box.appendChild(pic.el);
      if (p.fact) box.appendChild(ui.fill(ui.el('div', 'pp-fact'), p.fact));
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
          if (withPic) showSolved(ui, box, slot, pic, p);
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
    title: '1관 비의 성질',
    icon: '🔁',
    sub: '전항·후항, 같은 수 곱하기',
    guide: '비의 전항과 후항에 같은 수를 곱하거나 나누어 비율이 같은 비를 만들어 보아요.',
    steps: ['기호 : 앞이 전항, 뒤가 후항이에요', '0이 아닌 같은 수를 두 항에 곱하거나 나눠요', '그래도 비율은 그대로예요'],
    whyBody: '2 : 5의 비율은 2/5예요. 두 항에 3을 곱한 6 : 15의 비율도 6/15 = 2/5로 같아요. 두 항을 같은 수로 나누어도 비율은 그대로예요. 하지만 같은 수를 더하거나 빼면 비율이 달라져요.'
  });

  var lab2 = buildLab(2, {
    title: '2관 자연수·소수의 비',
    icon: '✂️',
    sub: '최대공약수로 나누기',
    guide: '자연수의 비와 소수의 비를 간단한 자연수의 비로 나타내 보아요.',
    steps: ['소수면 10이나 100을 곱해요', '두 수의 최대공약수를 찾아요', '최대공약수로 나눠요'],
    whyBody: '비의 두 항을 같은 수로 나누어도 비율은 같아요. 최대공약수로 나누면 더 나눌 수 없는 가장 간단한 자연수의 비가 돼요. 소수는 먼저 10이나 100을 곱해 자연수로 만들어요.'
  });

  var lab3 = buildLab(3, {
    title: '3관 분수의 비',
    icon: '🍰',
    sub: '최소공배수 곱하기',
    guide: '분수의 비, 분수와 소수의 비를 간단한 자연수의 비로 나타내 보아요.',
    steps: ['소수는 분수로 바꿔요', '두 분모의 최소공배수를 곱해요', '더 나눌 수 있으면 나눠요'],
    whyBody: '분수에 분모를 곱하면 자연수가 돼요. 두 분모의 최소공배수를 두 항에 곱하면 두 분수가 한꺼번에 자연수가 되고, 비율은 그대로예요.'
  });

  var lab4 = buildLab(4, {
    title: '4관 비례식',
    icon: '🟰',
    sub: '외항·내항',
    guide: '비율이 같은 두 비를 =로 이은 비례식에서 외항과 내항을 찾아보아요.',
    steps: ['바깥 두 항이 외항이에요', '안쪽 두 항이 내항이에요', '비율이 같아야 비례식이에요'],
    whyBody: '2 : 3 = 4 : 6처럼 비율이 같은 두 비를 기호 =를 써서 나타낸 식을 비례식이라고 해요. 바깥쪽 2와 6이 외항, 안쪽 3과 4가 내항이에요. 외항의 곱 2 × 6과 내항의 곱 3 × 4는 둘 다 12예요.'
  });

  var lab5 = buildLab(5, {
    title: '5관 비례식의 성질',
    icon: '🔍',
    sub: '외항의 곱 = 내항의 곱',
    guide: '외항의 곱과 내항의 곱이 같다는 성질로 □를 구해 보아요.',
    steps: ['외항끼리 곱해요', '내항끼리 곱해요', '두 곱이 같다고 놓고 □를 구해요'],
    whyBody: '비례식에서는 외항의 곱과 내항의 곱이 늘 같아요. 3 : 4 = □ : 20이면 3 × 20 = 4 × □라서 4 × □ = 60, □는 60 ÷ 4 = 15예요. 같은 수를 곱해 바로 안 보일 때도 이 방법이면 구할 수 있어요.'
  });

  var lab6 = buildLab(6, {
    title: '6관 비례배분',
    icon: '🍕',
    sub: '전체 × (항 / 두 항의 합)',
    guide: '전체를 주어진 비로 나누어 가지는 비례배분을 해 보아요.',
    steps: ['두 항을 더해요', '전체에 (내 항 / 두 항의 합)을 곱해요', '두 몫을 더해 전체인지 봐요'],
    whyBody: '36을 4 : 5로 나누면 전체를 4 + 5 = 9칸으로 나눠 앞이 4칸, 뒤가 5칸을 가져요. 그래서 앞은 36 × 4/9 = 16, 뒤는 36 × 5/9 = 20이에요. 16 + 20 = 36이라 맞아요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['같은 수를 곱하거나 나눠요', '외항의 곱 = 내항의 곱', '전체 × (항 / 두 항의 합)']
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

  global.PropLabs = { mount: mount, LADDERS: LADDERS };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
