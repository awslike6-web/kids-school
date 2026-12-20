// 초등 6학년 1학기 '4. 비와 비율' 탐험관 1~7관 및 마운트 (RatioLabs, docs/math_6-1_ratio_spec.md)
(function (global) {
  'use strict';

  var KEY = 'ratio61';
  var UNIT = '4. 비와 비율';
  var CORE = global.RatioCore;
  var DRAW = global.RatioDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER2 = {
    title: '🪜 기준량',
    body: '「~에 대한」 앞의 수가 기준량이에요. 4에 대한 3의 비는 3 : 4예요. 「3 대 4」·「3과 4의 비」는 말한 차례대로 써요.',
    question: {
      question: '6에 대한 5의 비는?',
      choices: ['5 : 6', '6 : 5', '5 : 11'],
      answer: 0,
      explain: '6이 기준량이라 5를 앞에 써서 5 : 6이에요.'
    }
  };

  var LADDER3 = {
    title: '🪜 비율',
    body: '비율은 비교하는 양 ÷ 기준량이에요. 1 : 2의 비율은 1/2이에요.',
    question: {
      question: '1 : 4의 비율은?',
      choices: ['1/4', '4', '1/5'],
      answer: 0,
      explain: '비교하는 양 1을 기준량 4로 나누면 1/4이에요.'
    }
  };

  var LADDER4 = {
    title: '🪜 무엇으로 나눌까',
    body: '「~에 대한」 앞이 기준량이라 그것으로 나눠요. 걸린 시간에 대한 간 거리는 간 거리 ÷ 걸린 시간이에요.',
    question: {
      question: '2시간 동안 100 km를 갔어요. 비율은?',
      choices: ['50', '98', '200'],
      answer: 0,
      explain: '100 ÷ 2 = 50이라서 걸린 시간에 대한 간 거리의 비율은 50이에요.'
    }
  };

  var LADDER5 = {
    title: '🪜 백분율',
    body: '비율에 100을 곱하면 백분율이에요. 0.5는 50%예요.',
    question: {
      question: '0.3을 백분율로 나타내면?',
      choices: ['30%', '3%', '300%'],
      answer: 0,
      explain: '0.3 × 100 = 30이라서 30%예요.'
    }
  };

  var LADDER6 = {
    title: '🪜 할인율',
    body: '깎아 준 금액 ÷ 원래 가격 × 100이에요. 1000원짜리를 800원에 사면 200 ÷ 1000 = 0.2라서 20%예요.',
    question: {
      question: '1000원짜리를 700원에 샀어요. 할인율은?',
      choices: ['30%', '70%', '3%'],
      answer: 0,
      explain: '깎아 준 금액 300원 ÷ 1000원 = 0.3이라서 30%예요.'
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

  // 문제 그림(표·구슬·칸·비교 카드). 정답 글자는 그림에 쓰지 않는다
  function drawFor(ui, d) {
    if (!d || !DRAW) return null;
    if (d.type === 'table') return DRAW.pairTable(ui, d);
    if (d.type === 'tokens') return DRAW.tokens(ui, d);
    if (d.type === 'grid') return DRAW.grid(ui, d);
    if (d.type === 'compare') return DRAW.compare(ui, d);
    return null;
  }

  // 그림 → 상황 → 질문·보기. 정답 뒤 다음 문제를 바로 연다
  function makeRenderer(ladder) {
    return function (ui, box, p, next, extra, counter) {
      var solved = false;
      var pic = drawFor(ui, p.draw);
      if (pic && pic.el) box.appendChild(pic.el);
      if (p.fact) box.appendChild(ui.el('div', 'rt-fact', p.fact));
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
    title: '1관 두 수 비교하기',
    icon: '⚖️',
    sub: '뺄셈 비교·나눗셈 비교',
    guide: '표를 보고 두 수를 뺄셈과 나눗셈으로 비교해 보아요.',
    steps: ['노란 칸의 두 수를 찾아요', '차는 뺄셈으로 구해요', '몇 배인지는 나눗셈으로 구해요'],
    whyBody: '꽃병이 1개, 2개, 3개로 늘면 꽃 수와 꽃병 수의 차는 4, 8, 12처럼 계속 바뀌어요. 그런데 꽃 수 ÷ 꽃병 수는 늘 5예요. 그래서 두 수를 나눗셈으로 비교하면 늘 같은 관계를 말할 수 있어요.'
  });

  var lab2 = buildLab(2, {
    title: '2관 비로 나타내기',
    icon: '🔤',
    sub: '비 쓰기·읽기, 기준량',
    guide: '두 수를 기호 : 를 써서 비로 나타내 보아요.',
    steps: ['기준량을 찾아요', '비교하는 양을 앞에 써요', '기준량을 : 오른쪽에 써요'],
    whyBody: '3 : 5는 「3 대 5」라고 읽고, 「3과 5의 비」, 「3의 5에 대한 비」, 「5에 대한 3의 비」라고도 해요. : 오른쪽의 5가 기준량, 왼쪽의 3이 비교하는 양이에요.',
    ladder: LADDER2
  });

  var lab3 = buildLab(3, {
    title: '3관 비율',
    icon: '🔢',
    sub: '비교하는 양 ÷ 기준량',
    guide: '비를 분수와 소수의 비율로 나타내 보아요.',
    steps: ['기준량을 찾아요', '비교하는 양 ÷ 기준량', '분수나 소수로 써요'],
    whyBody: '비율은 기준량을 1로 볼 때 비교하는 양이 얼마인지 나타내요. 3 : 5의 비율은 3 ÷ 5라서 분수로 3/5, 소수로 0.6이에요.',
    ladder: LADDER3
  });

  var lab4 = buildLab(4, {
    title: '4관 비율이 쓰이는 곳',
    icon: '🚗',
    sub: '빠르기·인구·진하기',
    guide: '빠르기, 붐비는 정도, 소금물의 진하기를 비율로 구해 보아요.',
    steps: ['「~에 대한」 앞이 기준량이에요', '비교하는 양 ÷ 기준량', '비율이 크면 더 빨라요·붐벼요·진해요'],
    whyBody: '간 거리만 보면 오래 달린 차가 더 멀리 가요. 걸린 시간으로 나눠서 1시간에 간 거리를 봐야 어느 차가 더 빠른지 알 수 있어요. 인구와 소금물도 기준량으로 나눠서 비교해요.',
    ladder: LADDER4
  });

  var lab5 = buildLab(5, {
    title: '5관 백분율',
    icon: '💯',
    sub: '비율 × 100',
    guide: '기준량을 100으로 볼 때의 비율, 백분율을 알아보아요.',
    steps: ['비율을 구해요', '100을 곱해요', '%를 붙여요'],
    whyBody: '백분율은 기준량을 100으로 할 때의 비율이에요. 기호 %를 쓰고 퍼센트라고 읽어요. 비율 0.35는 100 중 35만큼이라서 35%예요.',
    ladder: LADDER5
  });

  var lab6 = buildLab(6, {
    title: '6관 백분율이 쓰이는 곳',
    icon: '🏷️',
    sub: '득표율·할인율·성공률',
    guide: '득표율, 할인율, 성공률을 백분율로 구해 보아요.',
    steps: ['전체(기준량)를 찾아요', '비교하는 양 ÷ 기준량', '100을 곱해 %로 써요'],
    whyBody: '득표율은 전체 투표 수에 대한 얻은 표 수, 할인율은 원래 가격에 대한 깎아 준 금액의 비율을 백분율로 나타낸 거예요.',
    ladder: LADDER6
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 그림 없이 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['기준량을 찾아요', '비교하는 양 ÷ 기준량', '백분율은 × 100']
  });

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      fractions: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '6-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.RatioLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
