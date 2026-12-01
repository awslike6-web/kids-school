// 초등 5학년 1학기 '2. 약수와 배수' 탐험관 1~7관 및 마운트 (FactorMultLabs, docs/math_5-1_factor_spec.md)
(function (global) {
  'use strict';

  var KEY = 'fm51';
  var UNIT = '2. 약수와 배수';
  var CORE = global.FactorMultCore;
  var DRAW = global.FactorMultDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDER1 = {
    title: '🪜 나누어떨어지기',
    body: '12 ÷ 4 = 3처럼 나머지가 0이면 나누어떨어져요.',
    question: {
      question: '15 ÷ 4는 어떻게 될까요?',
      choices: ['아니요, 3이 남아요', '네, 나누어떨어져요', '아니요, 1이 남아요'],
      answer: 0,
      explain: '15 ÷ 4는 몫이 3이고 나머지가 3이에요.'
    }
  };

  var LADDER2 = {
    title: '🪜 뛰어 세기',
    body: '7, 14, 21처럼 7씩 뛰어 세요.',
    question: {
      question: '7씩 뛰어 셀 때 21 다음은?',
      choices: ['28', '22', '27'],
      answer: 0,
      explain: '21에 7을 더하면 28이에요.'
    }
  };

  var LADDER4 = {
    title: '🪜 약수 찾기',
    body: '곱해서 12가 되는 짝을 찾으면 약수예요.',
    question: {
      question: '3 × □ = 12에서 □는?',
      choices: ['4', '3', '9'],
      answer: 0,
      explain: '3 × 4 = 12이므로 □는 4예요.'
    }
  };

  var LADDER5 = {
    title: '🪜 배수 찾기',
    body: '8의 배수: 8, 16, 24…',
    question: {
      question: '24 ÷ 6은 어떻게 될까요?',
      choices: ['네, 몫이 4예요', '아니요, 2가 남아요', '아니요, 4가 남아요'],
      answer: 0,
      explain: '6 × 4 = 24이므로 24 ÷ 6은 나누어떨어지고 몫이 4예요.'
    }
  };

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환
  function toAskWrongs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      out.push({ token: list[i].text, mistake: list[i].mistake });
    }
    return out;
  }

  // 오답 mistake별 힌트 맵 생성
  function buildHints(wrongs, p) {
    var map = {};
    for (var i = 0; i < wrongs.length; i += 1) {
      var m = wrongs[i] && wrongs[i].mistake;
      if (m) map[m] = CORE.hintFor(m, p);
    }
    return map;
  }

  // numRows 전달용 줄 배열 복사 (multiple-nth는 말줄임 표시 포함)
  function buildRows(p) {
    var out = [];
    for (var i = 0; i < p.rows.length; i += 1) {
      var row = p.rows[i];
      out.push({
        label: row.label,
        nums: row.nums,
        more: row.more !== undefined ? row.more : (p.kind === 'multiple-nth')
      });
    }
    return out;
  }

  // 정답을 고른 뒤 해설 아래 보여 주는 확인 장면
  function showConfirm(ui, box, p) {
    if (p.rows && (p.highlight || p.mark !== undefined)) {
      var rowWrap = ui.el('div', 'fm-confirm');
      rowWrap.appendChild(DRAW.numRows({
        rows: buildRows(p),
        highlight: p.highlight,
        mark: p.mark
      }));
      box.appendChild(rowWrap);
      return;
    }
    if (p.kind === 'factor-divide' || p.kind === 'factor-pick' || p.kind === 'factor-list') {
      var pairWrap = ui.el('div', 'fm-confirm');
      pairWrap.appendChild(ui.el('div', 'fm-pairs-label', p.n + '의 곱셈 짝'));
      pairWrap.appendChild(DRAW.pairChips(p.n, DRAW.smallPairs(p.n)));
      box.appendChild(pairWrap);
    }
  }

  // 에러리스 3지선다 공통 생성기 (질문 자동 읽기 없음)
  function askWrap(ui, p, extra, counter, ladder, onSolved) {
    var wrongs = toAskWrongs(CORE.wrongChoices(p, Math.random));
    var cfg = {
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
      column: Boolean(p.column),
      onSolved: onSolved
    };
    if (p.order) cfg.order = p.order;
    return global.MathDrill.ask(ui, cfg);
  }

  // 1관 첫 문제: 똑같이 나누기 놀이 후 질문·보기 열기
  function renderDividePlay(ui, box, p, next, extra, counter, ladder) {
    var askShown = false;
    var solved = false;

    if (p.fact) {
      box.appendChild(ui.el('div', 'fm-fact', p.fact));
    }

    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    var dp = DRAW.dividePlay(ui, {
      n: p.n,
      onWrong: function (mistake) {
        ui.hint(hintEl, '💡 ' + CORE.hintFor(mistake || 'not-all', p));
      },
      onDone: function () {
        if (askShown || !box.isConnected) return;
        askShown = true;
        ui.hint(hintEl, '');
        hintEl.hidden = true;
        box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
          if (solved) return;
          solved = true;
          showConfirm(ui, box, p);
          next();
        }));
      }
    });

    box.appendChild(dp.el);
    box.appendChild(hintEl);
  }

  // 일반 3지선다 (pick): fact → 그림(강조 없음) → 질문·보기 → 정답 후 확인 장면
  function renderPick(ui, box, p, next, extra, counter, ladder) {
    var solved = false;

    if (p.fact) {
      box.appendChild(ui.el('div', 'fm-fact', p.fact));
    }
    if (p.rows) {
      box.appendChild(DRAW.numRows({ rows: buildRows(p) }));
    }

    box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
      if (solved) return;
      solved = true;
      showConfirm(ui, box, p);
      next();
    }));
  }

  // mode별 문제 렌더러
  function makeRenderer(ladder) {
    return function (ui, box, p, next, extra, counter) {
      if (p.mode === 'play') {
        renderDividePlay(ui, box, p, next, extra, counter, ladder);
        return;
      }
      renderPick(ui, box, p, next, extra, counter, ladder);
    };
  }

  // 관 공통 틀 생성기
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
        var area = ui.el('div', '');
        card.appendChild(area);
        container.appendChild(card);
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          makeRound: function () {
            return CORE.makeRound(num, Math.random);
          },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(ui, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 약수',
    icon: '🍬',
    sub: '똑같이 나누기',
    guide: '어떤 수를 나누어떨어지게 하는 수인 약수를 찾아 보아요.',
    steps: [
      '1부터 차례로 나누어 나머지가 0인 수를 찾아요',
      '곱해서 그 수가 되는 짝을 함께 적어요',
      '1과 자기 자신도 빼먹지 않고 넣어요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '구슬을 남김없이 똑같이 나눌 수 있는 수가 약수예요. 12 = 2 × 6처럼 곱셈 짝으로 찾으면 빠뜨리지 않고 모두 찾을 수 있어요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 배수',
    icon: '🔁',
    sub: '1배·2배·3배',
    guide: '어떤 수에 1배, 2배, 3배 하며 배수를 찾아 보아요.',
    steps: [
      '기준 수에 1, 2, 3…을 차례로 곱해요',
      '몇 번째 배수는 기준 수에 그 수를 곱해요',
      '정해진 수까지 몇 개인지는 나누어 몫을 구해요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '배수는 같은 수씩 뛰어 세는 것과 같아요. 어떤 수의 배수는 끝없이 이어지고, 가장 작은 배수는 자기 자신이에요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 약수와 배수의 관계',
    icon: '🤝',
    sub: '곱셈식으로 보기',
    guide: '곱셈식을 보고 어떤 수가 약수이고 배수인지 알아맞혀요.',
    steps: [
      '큰 수가 작은 수로 나누어떨어지는지 먼저 봐요',
      '나누어떨어지면 작은 수가 약수, 큰 수가 배수예요',
      '나머지가 남으면 약수와 배수 사이가 아니에요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '4 × 6 = 24처럼 곱셈식 하나에 약수와 배수가 함께 들어 있어요. 4와 6은 24의 약수이고, 24는 4와 6의 배수예요.',
    renderProblem: makeRenderer(null)
  });

  var lab4 = buildLab(4, {
    title: '4관 공약수와 최대공약수',
    icon: '✂️',
    sub: '약수 줄에서 같은 수',
    guide: '두 수의 약수 중에서 같은 수인 공약수와 최대공약수를 찾아요.',
    steps: [
      '두 수의 약수를 각각 구해요',
      '두 줄에 모두 들어 있는 공약수를 찾아요',
      '공약수 중 가장 큰 수가 최대공약수예요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '공약수는 두 수를 동시에 나누어떨어지게 하는 수예요. 공약수는 최대공약수의 약수예요. 공약수로 나누기(사다리)로도 구할 수 있어요.',
    renderProblem: makeRenderer(LADDER4)
  });

  var lab5 = buildLab(5, {
    title: '5관 공배수와 최소공배수',
    icon: '🔗',
    sub: '큰 수의 배수 세기',
    guide: '큰 수의 배수를 세며 공배수와 최소공배수를 구해요.',
    steps: [
      '두 수 중 큰 수의 배수를 차례로 세어요',
      '작은 수로도 나누어떨어지는 첫 수가 최소공배수예요',
      '최소공배수에 1, 2, 3…을 곱하면 공배수가 나와요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '큰 수의 배수에서 찾으면 훨씬 빨리 최소공배수를 찾을 수 있어요. 공배수는 최소공배수의 배수예요.',
    renderProblem: makeRenderer(LADDER5)
  });

  var lab6 = buildLab(6, {
    title: '6관 생활 속 약수와 배수',
    icon: '🧩',
    sub: '언제 무엇을 구할까',
    guide: '이야기 문제를 읽고 최대공약수와 최소공배수 중 알맞은 것을 구해요.',
    steps: [
      '남김없이 똑같이 나누면 최대공약수를 구해요',
      '처음으로 다시 함께 만나면 최소공배수를 구해요',
      '두 수의 약수·배수를 차근차근 계산해요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '똑같이 나누어 주는 수는 두 수보다 작거나 같아서 최대공약수이고, 다시 만나는 때는 두 수보다 크거나 같아서 최소공배수예요.',
    renderProblem: makeRenderer(null)
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: [
      '문제를 끝까지 읽고 무엇을 묻는지 확인해요',
      '약수·배수·공약수·공배수 방법을 떠올려요',
      '알맞은 답을 고르고 확인 그림도 살펴봐요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '여러 종류의 문제를 섞어서 많이 풀면 어떤 문제인지 한눈에 알아볼 수 있어요. 틀려도 다시 고르면 돼요.',
    renderProblem: makeRenderer(null)
  });

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '5-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.FactorMultLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
