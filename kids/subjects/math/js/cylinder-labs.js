// 초등 6학년 2학기 '6. 원기둥, 원뿔, 구' 탐험관 1~7관 및 마운트 (CylLabs, docs/math_6-2_cyl_spec.md)
(function (global) {
  'use strict';

  var KEY = 'cyl62';
  var UNIT = '6. 원기둥, 원뿔, 구';
  var CORE = global.CylCore;
  var DRAW = global.CylDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDERS = {
    1: {
      title: '🪜 각기둥의 밑면',
      body: '각기둥은 모양과 크기가 같고 마주 보는 두 면이 밑면이에요.',
      question: {
        question: '삼각기둥의 밑면은 몇 개일까요?',
        choices: ['2개', '1개', '3개'],
        answer: 0,
        explain: '마주 보는 두 면이 밑면이라서 2개예요.'
      }
    },
    2: {
      title: '🪜 원주 = 지름 × 원주율',
      body: '원의 둘레는 지름에 원주율을 곱해요.',
      question: {
        question: '지름 10 cm, 원주율 3.14면 원주는?',
        choices: ['31.4 cm', '13.14 cm', '15.7 cm'],
        answer: 0,
        explain: '10 × 3.14 = 31.4라서 31.4 cm예요.'
      }
    },
    3: {
      title: '🪜 각뿔의 꼭짓점',
      body: '각뿔에서 옆면이 모두 만나는 꼭대기 점이 각뿔의 꼭짓점이에요.',
      question: {
        question: '사각뿔에서 각뿔의 꼭짓점은 몇 개?',
        choices: ['1개', '4개', '5개'],
        answer: 0,
        explain: '옆면이 모두 만나는 꼭대기 점은 하나라서 1개예요.'
      }
    },
    5: {
      title: '🪜 반지름과 지름',
      body: '지름은 반지름의 2배예요.',
      question: {
        question: '반지름이 6 cm인 원의 지름은?',
        choices: ['12 cm', '3 cm', '6 cm'],
        answer: 0,
        explain: '6 × 2 = 12라서 12 cm예요.'
      }
    },
    6: {
      title: '🪜 위·앞에서 본 모양',
      body: '입체도형은 위·앞·옆에서 보면 모양이 달라요.',
      question: {
        question: '직육면체를 앞에서 보면 어떤 모양?',
        choices: ['직사각형', '원', '삼각형'],
        answer: 0,
        explain: '앞에서 보면 네 각이 직각인 직사각형이에요.'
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

  // 문제 그림: 입체도형 · 원기둥 전개도 · 평면도형(돌려 만들기). 6·7관은 그림 없음
  function drawFor(ui, d) {
    if (!d || !DRAW) return null;
    if (d.type === 'solid') return DRAW.solid(ui, d);
    if (d.type === 'net') return DRAW.net(ui, d);
    if (d.type === 'flat') return DRAW.flat(ui, d);
    return null;
  }

  function makeRenderer(withPic) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false, pic = withPic ? drawFor(ui, p.draw) : null, wrongs, node, slot;
      if (pic && pic.el) box.appendChild(pic.el);
      if (p.chip) box.appendChild(ui.el('div', 'cy-chip', p.chip));
      if (p.fact) box.appendChild(ui.fill(ui.el('div', 'cy-fact'), p.fact));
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
          if (withPic && pic && pic.set && p.solved && p.solved.text) {
            pic.set(p.solved.text);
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
    title: '1관 원기둥',
    icon: '🥫',
    sub: '밑면·옆면·높이',
    guide: '원기둥의 밑면, 옆면, 높이를 알아보아요.',
    steps: ['마주 보는 두 원이 밑면', '굽은 면이 옆면', '두 밑면 사이가 높이예요'],
    whyBody: '원기둥은 크기와 모양이 같은 두 원이 마주 보고 있어요. 이 두 원이 밑면이고, 두 밑면과 만나는 굽은 면이 옆면이에요. 두 밑면 사이를 수직으로 잰 길이가 높이예요.'
  });

  var lab2 = buildLab(2, {
    title: '2관 원기둥의 전개도',
    icon: '📜',
    sub: '옆면 가로 = 밑면의 둘레',
    guide: '원기둥을 펼친 전개도에서 옆면의 가로와 세로를 구해 보아요.',
    steps: ['옆면은 직사각형', '가로 = 지름 × 원주율', '세로 = 높이'],
    whyBody: '원기둥을 펼치면 밑면 원 두 개와 옆면 직사각형이 나와요. 옆면이 밑면 둘레를 한 바퀴 감싸서 옆면의 가로는 밑면의 둘레(지름 × 원주율)와 같고, 세로는 원기둥의 높이와 같아요.'
  });

  var lab3 = buildLab(3, {
    title: '3관 원뿔',
    icon: '🍦',
    sub: '꼭짓점·모선·높이',
    guide: '원뿔의 밑면, 옆면, 원뿔의 꼭짓점, 모선, 높이를 알아보아요.',
    steps: ['밑면은 하나', '꼭대기가 원뿔의 꼭짓점', '비스듬한 선이 모선, 수직이 높이'],
    whyBody: '원뿔은 밑면이 원 하나이고 옆면은 굽은 면이에요. 뾰족한 꼭대기 점이 원뿔의 꼭짓점이에요. 원뿔의 꼭짓점과 밑면 둘레의 한 점을 이은 선분이 모선, 원뿔의 꼭짓점에서 밑면에 수직인 선분의 길이가 높이예요.'
  });

  var lab4 = buildLab(4, {
    title: '4관 구',
    icon: '⚽',
    sub: '중심·반지름',
    guide: '구의 중심과 반지름, 돌리면 생기는 입체를 알아보아요.',
    steps: ['가운데 점이 구의 중심', '중심에서 겉면까지가 반지름', '반원을 돌리면 구'],
    whyBody: '공처럼 둥근 입체가 구예요. 구의 가장 안쪽 가운데 점이 구의 중심이고, 중심에서 겉면의 한 점을 이은 선분이 구의 반지름이에요. 반원의 지름을 기준으로 한 바퀴 돌리면 구가 돼요.'
  });

  var lab5 = buildLab(5, {
    title: '5관 돌려 만들기',
    icon: '🔄',
    sub: '기준 변 = 높이',
    guide: '평면도형을 한 변을 기준으로 돌려 만든 입체의 길이를 구해 보아요.',
    steps: ['기준 변이 높이', '다른 변이 밑면의 반지름', '지름은 × 2'],
    whyBody: '직사각형을 한 변을 기준으로 돌리면 원기둥, 직각삼각형을 직각을 낀 한 변을 기준으로 돌리면 원뿔이 돼요. 기준 변은 높이가 되고, 기준 변과 직각인 변은 밑면의 반지름이 돼요. 직각삼각형의 가장 긴 변은 원뿔의 모선이 돼요.'
  });

  var lab6 = buildLab(6, {
    title: '6관 비교하기',
    icon: '🔍',
    sub: '원기둥·원뿔·구·각기둥',
    guide: '원기둥, 원뿔, 구를 서로, 그리고 각기둥·각뿔과 비교해 보아요.',
    steps: ['밑면 수를 세요', '꼭짓점이 있는지 봐요', '앞에서 본 모양을 떠올려요'],
    whyBody: '원기둥은 밑면이 2개, 원뿔은 1개, 구는 없어요. 원뿔만 꼭짓점이 있어요. 앞에서 보면 원기둥은 직사각형, 원뿔은 삼각형, 구는 원이에요. 각기둥·각뿔은 밑면이 다각형이고 옆면이 평평해요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['옆면 가로 = 지름 × 원주율', '기준 변 = 높이', '반지름 = 지름 ÷ 2']
  });

  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      fractions: false,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '6-2',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.CylLabs = { mount: mount, LADDERS: LADDERS };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
