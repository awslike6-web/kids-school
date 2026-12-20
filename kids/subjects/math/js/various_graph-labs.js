// 초등 6학년 1학기 '5. 여러 가지 그래프' 탐험관 1~7관 및 마운트 (VGraphLabs, docs/math_6-1_vgraph_spec.md)
(function (global) {
  'use strict';

  var KEY = 'vgraph61';
  var UNIT = '5. 여러 가지 그래프';
  var CORE = global.VGraphCore;
  var DRAW = global.VGraphDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 반올림과 그림',
    body: '십의 자리 숫자가 5 이상이면 올리고, 4 이하면 버려요. 2360은 2400이라서 큰 그림(1000) 2개, 작은 그림(100) 4개예요.',
    question: {
      question: '1270을 십의 자리에서 반올림하면?',
      choices: ['1300', '1200', '1000'],
      answer: 0,
      explain: '십의 자리 숫자가 7이라서 올리면 1300이에요.'
    }
  };

  var LADDER2 = {
    title: '🪜 띠그래프 눈금',
    body: '눈금 한 칸이 몇 %인지 먼저 봐요. 칸의 시작 눈금과 끝 눈금의 차가 그 항목의 백분율이에요.',
    question: {
      question: '20%에서 시작해 45%에서 끝나는 칸은?',
      choices: ['25%', '45%', '20%'],
      answer: 0,
      explain: '45 − 20 = 25라서 25%예요.'
    }
  };

  var LADDER3 = {
    title: '🪜 백분율 구하기',
    body: '항목 수/전체 수를 분모가 100인 분수로 고쳐요. 20명 중 5명이면 5/20 = 25/100이라서 25%예요.',
    question: {
      question: '20명 중 4명은 몇 %예요?',
      choices: ['20%', '4%', '80%'],
      answer: 0,
      explain: '4/20 = 20/100이라서 20%예요.'
    }
  };

  var LADDER4 = {
    title: '🪜 원그래프 눈금',
    body: '원 둘레 눈금 20칸이 100%라서 한 칸은 5%예요.',
    question: {
      question: '눈금 6칸은 몇 %예요?',
      choices: ['30%', '6%', '60%'],
      answer: 0,
      explain: '한 칸이 5%라서 6 × 5 = 30, 30%예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 칸 수 세기',
    body: '한 칸이 5%라서 백분율 ÷ 5가 칸 수예요.',
    question: {
      question: '25%는 몇 칸이에요?',
      choices: ['5', '25', '4'],
      answer: 0,
      explain: '25 ÷ 5 = 5라서 5칸이에요.'
    }
  };

  var LADDER6 = {
    title: '🪜 실제 수',
    body: '전체 수의 1%를 먼저 구해요. 200명의 1%는 2명이라서 10%는 2 × 10 = 20명이에요.',
    question: {
      question: '300명의 10%는 몇 명이에요?',
      choices: ['30', '10', '270'],
      answer: 0,
      explain: '300명의 1%는 3명이라서 10%는 3 × 10 = 30명이에요.'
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

  // 문제 그림(그림그래프·띠·원·표·두 띠). 묻는 값은 그림에 쓰지 않는다
  function drawFor(ui, d) {
    if (!d) return null;
    if (d.type === 'pic') {
      var pg = global.PicGraphDraw;
      return pg ? { el: pg.graph(d) } : null;
    }
    if (!DRAW) return null;
    if (d.type === 'band') return DRAW.band(ui, d);
    if (d.type === 'pie') return DRAW.pie(ui, d);
    if (d.type === 'table') return DRAW.dataTable(ui, d);
    if (d.type === 'twoBands') return DRAW.twoBands(ui, d);
    return null;
  }

  // 그림 → 상황 → 질문·보기. 정답 뒤 다음 문제를 바로 연다
  function makeRenderer(ladder) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false;
      var pic = drawFor(ui, p.draw);
      if (pic && pic.el) box.appendChild(pic.el);
      if (p.fact) box.appendChild(ui.el('div', 'vg-fact', p.fact));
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
    title: '1관 그림그래프',
    icon: '🗺️',
    sub: '큰 그림 1000·작은 그림 100',
    guide: '큰 그림과 작은 그림으로 나타낸 큰 수를 읽고, 어림해서 나타내 보아요.',
    steps: ['큰 그림과 작은 그림이 나타내는 수를 봐요', '큰 그림부터 세어요', '나타낼 때는 십의 자리에서 반올림해요'],
    whyBody: '2360상자를 작은 그림(100)으로만 나타내면 그림이 너무 많아요. 십의 자리에서 반올림해 2400으로 어림하면 큰 그림 2개, 작은 그림 4개로 한눈에 볼 수 있어요.',
    ladder: LADDER1
  });

  var lab2 = buildLab(2, {
    title: '2관 띠그래프 읽기',
    icon: '📏',
    sub: '눈금 읽기·합계 100%',
    guide: '전체를 100%로 보고 띠 모양에 나타낸 띠그래프를 읽어 보아요.',
    steps: ['눈금 한 칸이 몇 %인지 봐요', '칸의 끝 눈금 − 시작 눈금', '모든 항목을 더하면 100%'],
    whyBody: '띠그래프는 전체를 100%로 놓고 각 항목이 차지하는 비율만큼 띠를 나눈 그래프예요. 칸의 길이가 길수록 비율이 커서, 어느 항목이 전체에서 얼마만큼인지 한눈에 보여요.',
    ladder: LADDER2
  });

  var lab3 = buildLab(3, {
    title: '3관 띠그래프로 나타내기',
    icon: '✏️',
    sub: '백분율 구하기·띠 길이',
    guide: '조사한 표를 보고 항목마다 백분율을 구해 띠그래프로 나타내 보아요.',
    steps: ['항목 수/전체 수를 써요', '분모가 100인 분수로 고쳐요', '띠 길이 = 전체 길이의 몇 %'],
    whyBody: '20명 중 7명은 7/20이에요. 분모를 100으로 고치면 35/100이라서 35%예요. 모든 항목의 백분율을 더하면 꼭 100%가 되는지 확인해요.',
    ladder: LADDER3
  });

  var lab4 = buildLab(4, {
    title: '4관 원그래프 읽기',
    icon: '🥧',
    sub: '눈금 한 칸 5%',
    guide: '전체를 100%로 보고 원을 나눈 원그래프를 읽어 보아요.',
    steps: ['한 칸은 5%예요', '부채꼴의 칸 수를 세어요', '칸 수 × 5 = 백분율'],
    whyBody: '원그래프는 원 전체를 100%로 놓고 비율만큼 부채꼴로 나눈 그래프예요. 둘레 눈금 20칸이 100%라서 한 칸은 5%예요.',
    ladder: LADDER4
  });

  var lab5 = buildLab(5, {
    title: '5관 원그래프로 나타내기',
    icon: '🔄',
    sub: '칸 수·두 그래프 비교',
    guide: '백분율만큼 원을 나누고, 두 해의 띠그래프를 비교해 보아요.',
    steps: ['백분율 ÷ 5 = 칸 수', '항목 수/전체 수를 백분율로', '같은 항목끼리 비교해요'],
    whyBody: '35%를 원그래프에 나타내려면 한 칸이 5%이니 35 ÷ 5 = 7칸을 차지하게 그려요. 두 해의 그래프를 비교할 때는 같은 항목의 백분율끼리 봐요.',
    ladder: LADDER5
  });

  var lab6 = buildLab(6, {
    title: '6관 그래프 해석·고르기',
    icon: '🧭',
    sub: '실제 수·알맞은 그래프',
    guide: '백분율로 실제 수를 구하고, 자료에 알맞은 그래프를 골라 보아요.',
    steps: ['전체 수의 1%를 구해요', '1%에 백분율을 곱해요', '자료에 맞는 그래프를 골라요'],
    whyBody: '400명의 1%는 4명이라서 35%는 4 × 35 = 140명이에요. 바뀌는 모습은 꺾은선그래프, 전체에 대한 비율은 띠·원그래프, 항목끼리 비교는 막대그래프가 알맞아요.',
    ladder: LADDER6
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['전체는 100%', '항목 수/전체 수 → 백분율', '실제 수 = 1% × 백분율']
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

  global.VGraphLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
