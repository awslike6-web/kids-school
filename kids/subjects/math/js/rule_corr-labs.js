// 초등 5학년 1학기 '3. 규칙과 대응' 탐험관 1~7관 및 마운트 (RuleCorrLabs, docs/math_5-1_corr_spec.md)
(function (global) {
  'use strict';

  var KEY = 'corr51';
  var UNIT = '3. 규칙과 대응';
  var CORE = global.RuleCorrCore;
  var DRAW = global.RuleCorrDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  // 숫자·단어 뒤 조사 연결
  function J(text, type) {
    if (CORE && typeof CORE.josa === 'function') return CORE.josa(String(text), type);
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  var LADDER1 = {
    title: '🪜 같은 수씩 커지기',
    body: '4, 8, 12처럼 4씩 커지는 수가 있어요.',
    question: {
      question: '4, 8, 12 다음 수는?',
      choices: ['16', '15', '20'],
      answer: 0,
      explain: '12에 4를 더하면 16이에요.'
    }
  };

  var LADDER2 = {
    title: '🪜 세로로 보기',
    body: '표는 위 칸과 아래 칸을 세로로 짝지어 봐요.',
    question: {
      question: '위 수 2에 얼마를 곱하면 아래 수 6이 돼요?',
      choices: ['3', '4', '2'],
      answer: 0,
      explain: '2 × 3 = 6이므로 3이에요.'
    }
  };

  var LADDER3 = {
    title: '🪜 □(네모)와 △(세모)',
    body: '□와 △는 바뀌는 수를 나타내는 기호예요.',
    question: {
      question: '□가 3, △가 5면 △는 □보다 몇 커요?',
      choices: ['2', '3', '8'],
      answer: 0,
      explain: '5 − 3 = 2이므로 2예요.'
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

  // 표의 blanks 칸과 ask 칸 정답 목록 (corrTable.reveal 순서와 일치)
  function tableAnswers(p) {
    var out = [];
    if (!p || !p.table || !p.rule) return out;
    var t = p.table;
    var xs = (t.top && Array.isArray(t.top.values)) ? t.top.values : [];
    var blanks = Array.isArray(t.blanks) ? t.blanks : [];
    var i, idx, x;
    for (i = 0; i < blanks.length; i += 1) {
      idx = Number(blanks[i]);
      if (idx >= 0 && idx < xs.length) {
        out.push(CORE.applyRule(p.rule, xs[idx]));
      }
    }
    if (t.ask !== undefined && t.ask !== null && t.ask !== '') {
      x = (typeof t.ask === 'object')
        ? (t.ask.top !== undefined ? t.ask.top : t.ask.x)
        : t.ask;
      out.push(CORE.applyRule(p.rule, Number(x)));
    }
    return out;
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

  // 일반 3지선다 (pick): fact → label → 그림(짝 그림·대응 표) → 질문·보기 → 정답 후 표 빈칸 채우기
  function renderPick(ui, box, p, next, extra, counter, ladder) {
    var solved = false;
    var tbl = null;

    if (p.fact) {
      box.appendChild(ui.el('div', 'rc-fact', p.fact));
    }
    if (p.label) {
      box.appendChild(ui.el('div', 'rc-label', p.label));
    }
    if (p.pics) {
      box.appendChild(DRAW.pairPics(p.pics));
    }
    if (p.table) {
      tbl = DRAW.corrTable(p.table);
      box.appendChild(tbl.el);
    }

    box.appendChild(askWrap(ui, p, extra, counter, ladder, function () {
      if (solved) return;
      solved = true;
      if (tbl) tbl.reveal(tableAnswers(p));
      next();
    }));
  }

  // 관별 렌더러 생성
  function makeRenderer(ladder) {
    return function (ui, box, p, next, extra, counter) {
      renderPick(ui, box, p, next, extra, counter, ladder);
    };
  }

  // 판 놀이 관 공통 틀 (1~5관, 7관)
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

  // 요술 상자 규칙 해설 (끝 예요/이에요)
  function boxExplain(rule) {
    var rText = CORE.ruleText(rule);
    if (rule.op === '×') {
      return '□에 ' + CORE.josaNum(rule.k, 'eul') + ' 곱하면 △가 되므로 식은 ' + J(rText, 'ieyo') + '.';
    }
    if (rule.op === '+') {
      return '□에 ' + CORE.josaNum(rule.k, 'eul') + ' 더하면 △가 되므로 식은 ' + J(rText, 'ieyo') + '.';
    }
    if (rule.op === '−') {
      return '□에서 ' + CORE.josaNum(rule.k, 'eul') + ' 빼면 △가 되므로 식은 ' + J(rText, 'ieyo') + '.';
    }
    return '□를 ' + CORE.josaNum(rule.k, 'ro') + ' 나누면 △가 되므로 식은 ' + J(rText, 'ieyo') + '.';
  }

  // 6관 놀이 보상 카운터 생성
  function makeCounter(ui) {
    if (global.MathDrill && typeof global.MathDrill.counter === 'function') {
      return global.MathDrill.counter(KEY);
    }
    return {
      add: function () {},
      view: function () { return ui.el('span', 'mx-drill-count', ''); }
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 두 양 사이의 관계',
    icon: '🐙',
    sub: '짝 그림',
    guide: '그림을 보고 한 양이 바뀔 때 다른 양이 어떻게 변하는지 찾아봐요.',
    steps: [
      '한 개에 몇 개씩 짝지어 있는지 먼저 봐요',
      '한 개 늘어나면 같은 수씩 커지는지 확인해요',
      '개수와 한 묶음의 수를 곱해 전체를 구해요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '한 양이 1씩 커질 때 다른 양이 같은 수씩 커지면 두 양 사이에 대응 관계가 있어요. 한 개에 몇 개인지 알면 수가 커져도 곱셈으로 바로 구할 수 있어요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 대응 표',
    icon: '📋',
    sub: '세로로 비교',
    guide: '표의 위 칸(□)과 아래 칸(△)을 세로로 비교해 규칙을 찾아요.',
    steps: [
      '위 칸 □와 아래 칸 △를 세로로 짝지어 봐요',
      '모든 세로 짝에 똑같이 맞는 셈과 수를 찾아요',
      '찾은 규칙으로 빈칸이나 먼 칸의 수를 구해요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '가로로 4씩 커지는 것도 보이지만 세로로 비교해야 식이 돼요. 첫 칸만 보면 다른 규칙도 맞을 수 있으니 두 칸 이상 확인해요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 □와 △로 식 쓰기',
    icon: '🔣',
    sub: '식으로 나타내기',
    guide: '두 양 사이의 대응 관계를 □와 △를 써서 식으로 나타내요.',
    steps: [
      '□와 △가 각각 무엇을 나타내는지 확인해요',
      '□에 어떤 셈을 하면 △가 되는지 찾아요',
      '△ = □ (셈) (수) 꼴의 식으로 나타내요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '바뀌는 두 양을 □와 △로 쓰면 어떤 수가 들어와도 한 줄로 나타낼 수 있어요. □ × 4 = △처럼 써도 같은 뜻이에요.',
    renderProblem: makeRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 식으로 값 구하기',
    icon: '🧮',
    sub: '앞으로·거꾸로',
    guide: '대응 식에 수를 넣어 △를 구하거나, △에서 거꾸로 □를 구해요.',
    steps: [
      '주어진 수가 □인지 △인지 먼저 확인해요',
      '□를 알면 식 그대로 셈해 △를 구해요',
      '△를 알면 거꾸로 셈해 □를 구해요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '식 하나만 알면 표에 없는 큰 수도 바로 구할 수 있어요. 곱셈은 나눗셈으로, 덧셈은 뺄셈으로 거꾸로 셈하면 □를 찾을 수 있어요.',
    renderProblem: makeRenderer(null)
  });

  var lab5 = buildLab(5, {
    title: '5관 생활 속 대응',
    icon: '🏠',
    sub: '상황 → 식',
    guide: '생활 속 이야기를 읽고 두 양의 관계를 식이나 값으로 구해요.',
    steps: [
      '이름표에서 □와 △가 무엇인지 먼저 봐요',
      '이야기 속 변하지 않는 수와 셈을 찾아요',
      '식으로 나타내거나 □에 수를 넣어 값을 구해요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '나이 차이, 묶음 수, 바퀴 수처럼 우리 주변에는 대응 관계가 많아요. 변하는 양을 □와 △로 정하면 복잡한 이야기도 간단한 식이 돼요.',
    renderProblem: makeRenderer(null)
  });

  // 6관: 🎩 요술 상자 (관 하나 전체가 놀이)
  var lab6 = {
    title: '6관 🎩 요술 상자',
    icon: '🎩',
    sub: '넣어 보고 맞히기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var counter = makeCounter(ui);
      var card = ui.card('6관 🎩 요술 상자');
      card.appendChild(ui.guide('숫자 칩을 상자에 넣어 나온 수를 보고 규칙을 맞혀 봐요.'));
      card.appendChild(global.MathDrill.algo(ui, [
        '숫자 칩을 두 개 이상 골라 요술 상자에 넣어요',
        '기록 표의 넣은 수(□)와 나온 수(△)를 세로로 비교해요',
        '모든 짝에 맞는 식을 골라 상자의 규칙을 맞혀요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '왜 그럴까?', '칩을 하나만 넣으면 맞는 규칙이 여러 개일 수 있어요. 다른 수를 더 넣어 모든 짝에 맞는 규칙 하나를 찾아요.'));
      var area = ui.el('div', '');
      card.appendChild(area);
      container.appendChild(card);

      var ROUND_BOXES = 3;
      var solvedCount = 0;
      var completed = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
      var hasNext = typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function';

      var statusEl = ui.el('div', 'mx-quiz-counter', '');
      var boardWrap = ui.el('div', '');
      var askArea = ui.el('div', '');
      var actionWrap = ui.el('div', 'mx-btn-row');
      actionWrap.hidden = true;
      var counterWrap = ui.el('div', '');
      var nextWrap = ui.el('div', 'mx-btn-row');
      nextWrap.hidden = !(completed && hasNext);

      if (hasNext) {
        nextWrap.appendChild(ui.button('다음 관 ▶', 'mx-btn primary', function () {
          ctx.goNext();
        }));
      }

      function buildBoxHints(rb, totalInputs) {
        var map = {
          'mix-up': '셈과 수를 함께 봐요',
          'inverse': '넣은 수가 □, 나온 수가 △예요'
        };
        Object.defineProperty(map, 'first-pair', {
          enumerable: true,
          get: function () {
            return rb.tried().length < totalInputs
              ? '다른 수를 넣어 확인해 봐요'
              : '기록 표의 짝이 모두 맞는지 봐요';
          }
        });
        return map;
      }

      function showBox() {
        var box = CORE.makeBox(Math.random);
        var rb = DRAW.ruleBox(ui, { rule: box.rule, inputs: box.inputs, minTries: 2 });
        var askShown = false;
        var solved = false;

        statusEl.textContent = '🎩 상자 ' + (solvedCount + 1) + ' / ' + ROUND_BOXES;
        boardWrap.replaceChildren(rb.el);
        askArea.replaceChildren();
        actionWrap.replaceChildren();
        actionWrap.hidden = true;

        rb.onReady(function () {
          if (askShown || !askArea.isConnected) return;
          askShown = true;
          var wrongs = toAskWrongs(CORE.boxChoices(box.rule, rb.tried(), Math.random));
          askArea.replaceChildren(global.MathDrill.ask(ui, {
            question: '이 상자의 규칙은?',
            answer: CORE.ruleText(box.rule),
            wrongs: wrongs,
            hints: buildBoxHints(rb, box.inputs.length),
            hint: '기록 표의 짝이 모두 맞는지 봐요',
            explain: boxExplain(box.rule),
            prefix: KEY,
            kind: 'magic-box',
            extra: false,
            column: true,
            onSolved: function () {
              if (solved) return;
              solved = true;
              rb.reveal();
              solvedCount += 1;
              counter.add();
              counter.add();
              counterWrap.replaceChildren(counter.view());

              if (solvedCount >= ROUND_BOXES) {
                var doneNow = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
                if (!completed && !doneNow && typeof ctx.complete === 'function') {
                  completed = true;
                  ctx.complete();
                } else {
                  completed = true;
                }
                if (hasNext) nextWrap.hidden = false;
                actionWrap.replaceChildren(ui.button('다음 상자', 'mx-btn primary', function () {
                  solvedCount = 0;
                  showBox();
                }));
              } else {
                actionWrap.replaceChildren(ui.button('다음 상자', 'mx-btn primary', function () {
                  showBox();
                }));
              }
              actionWrap.hidden = false;
            }
          }));
        });
      }

      area.appendChild(statusEl);
      area.appendChild(boardWrap);
      area.appendChild(askArea);
      area.appendChild(actionWrap);
      area.appendChild(counterWrap);
      area.appendChild(nextWrap);

      counterWrap.replaceChildren(counter.view());
      showBox();
    }
  };

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~5관 문제를 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: [
      '문제를 끝까지 읽고 무엇을 묻는지 확인해요',
      '표·그림·이야기에서 □와 △의 규칙을 찾아요',
      '알맞은 답을 고르고 해설도 함께 살펴봐요'
    ],
    whyTitle: '왜 그럴까?',
    whyBody: '여러 종류의 문제를 섞어서 많이 풀면 어떤 문제인지 한눈에 알아볼 수 있어요. 틀려도 힌트를 보고 다시 고르면 돼요.',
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

  global.RuleCorrLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
