// 초등 4학년 1학기 '6. 규칙 찾기' 탐험관 1~6관 및 마운트 (RuleFourLabs, docs/math_4-1_rule_spec.md)
(function (global) {
  'use strict';

  var KEY = 'rule41';
  var UNIT = '6. 규칙 찾기';
  var CORE = global.RuleFourCore;
  var DRAW = global.RuleFourDraw;
  var CAL = global.ClockDraw;
  var LADDER_LABEL = '🪜 계단 다시 보기';

  // 숫자·단위 뒤 조사 연결
  function J(text, type) {
    if (CORE && typeof CORE.josa === 'function') return CORE.josa(String(text), type);
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  // 모든 읽기를 CORE.speakText로 감싸 자연스러운 우리말로 읽게 한다
  function sayFor(ctx) {
    return function (text) {
      if (ctx && typeof ctx.say === 'function' && text) {
        var clean = CORE.speakText(String(text));
        if (clean) ctx.say(clean);
      }
    };
  }

  // 코어 해설이 없을 때 기본 해설
  function fallbackExplain(text) {
    return J(String(text || ''), 'ieyo') + '.';
  }

  // 문항 기록 추적기 생성
  function makeTrack(kind) {
    return global.MathDrill && typeof global.MathDrill.track === 'function'
      ? global.MathDrill.track(KEY, kind)
      : { wrong: function () {}, done: function () {} };
  }

  var LADDER1 = {
    title: '🪜 몇씩 커지나',
    body: '옆 칸과 빼 보면 몇씩 커지는지 알아요.',
    question: {
      question: '3, 6, 9, 12는 몇씩 커져요?',
      choices: ['3씩', '6씩', '9씩'],
      answer: 0,
      explain: '옆 칸과 3씩 차이 나므로 ' + J('3씩', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 하나씩 더',
    body: '앞 모양보다 몇 개 많은지 세어 봐요.',
    question: {
      question: '1개, 3개, 5개 다음은?',
      choices: ['7개', '6개', '9개'],
      answer: 0,
      explain: '2개씩 늘어나므로 5개 다음은 ' + J('7개', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 같이 커지는 두 수',
    body: '더하는 두 수가 커지면 합도 커져요.',
    question: {
      question: '10 + 20 = 30, 11 + 21 = 32 다음 합은?',
      choices: ['34', '33', '36'],
      answer: 0,
      explain: '두 수가 1씩 커져 합은 2씩 커지므로 ' + J('34', 'ieyo') + '.'
    }
  };

  var LADDER5 = {
    title: '🪜 달력 읽기',
    body: '달력은 오른쪽으로 1씩, 아래로 7씩 커져요.',
    question: {
      question: '9일 바로 아래 날짜는?',
      choices: ['16일', '10일', '17일'],
      answer: 0,
      explain: '아래로 내려가면 7씩 커지므로 9에 7을 더한 ' + J('16일', 'ieyo') + '.'
    }
  };

  // Core 오답 배열을 MathDrill.ask의 token 형식으로 변환
  function toAskWrongs(list) {
    var out = [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      out.push({ token: list[i].text, mistake: list[i].mistake });
    }
    return out;
  }

  // 오답 mistake별 힌트 맵 생성
  function buildHints(wrongs, p) {
    var map = {};
    var i, m;
    for (i = 0; i < wrongs.length; i += 1) {
      m = wrongs[i] && wrongs[i].mistake;
      if (m) map[m] = CORE.hintFor(m, p);
    }
    return map;
  }

  // 계산식 보기만 세로 배치, 수·'○씩 커져요'·'○개씩'은 가로 3칸
  function needsColumn(p) {
    return Boolean(p && (p.kind === 'eq-add' || p.kind === 'eq-sub' || p.kind === 'div-next'));
  }

  // 문제에 붙은 그림 도우미 추가
  function appendVisual(box, p) {
    if (p.grid) box.appendChild(DRAW.numGrid(p.grid));
    if (p.fig) box.appendChild(DRAW.figSeries(p.fig));
    if (p.eq) box.appendChild(DRAW.eqList(p.eq));
    if (p.cal) {
      var calNode = CAL.calendar(p.cal);
      box.appendChild(calNode && calNode.el ? calNode.el : calNode);
    }
  }

  // 에러리스 3지선다 공통 생성기
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
    var column = o.column !== undefined ? Boolean(o.column) : needsColumn(p);
    return global.MathDrill.ask(ctx.ui, {
      question: o.question !== undefined ? o.question : p.question,
      speak: o.speak !== undefined ? o.speak : p.speak,
      answer: ans,
      wrongs: wrongs,
      hints: hints,
      hint: o.hint || '천천히 다시 생각해 볼까요?',
      explain: explain,
      prefix: KEY,
      kind: o.kind || p.kind,
      extra: extra,
      counter: counter,
      ladder: o.ladder || null,
      ladderLabel: LADDER_LABEL,
      column: column,
      say: sayFor(ctx),
      sayHint: true,
      onSolved: onSolved
    });
  }

  // 관 공통 틀 생성기 (1~5관)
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
        var area = ui.el('div', 'tw-area');
        card.appendChild(area);
        container.appendChild(card);
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          perReward: 6,
          nextButton: true,
          makeRound: function () {
            return CORE.makeRound(num, Math.random);
          },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(ctx, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  // 1관 첫 문제: 수 배열표 빈칸 채우기 놀이 (뒤 질문 없음)
  function renderFill(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var done = false;
    var track = makeTrack(p.kind);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));

    var play = DRAW.gridPlay(ui, {
      rows: p.grid.rows,
      cols: p.grid.cols,
      cells: p.grid.cells,
      blanks: p.blanks,
      chips: p.chips,
      onWrong: function (kind) {
        if (typeof ctx.encourage === 'function') ctx.encourage();
        track.wrong(kind);
        var msg = CORE.hintFor(kind, p);
        ui.hint(hintEl, '💡 ' + msg);
        say(msg);
      },
      onDone: function () {
        if (done) return;
        done = true;
        track.done();
        ui.hint(hintEl, '');
        if (extra && counter && typeof counter.add === 'function') counter.add();
        if (typeof ctx.praise === 'function') ctx.praise();
        box.appendChild(ui.guide(p.explain || fallbackExplain(p.answerText)));
        next();
      }
    });
    box.appendChild(play.el);
    box.appendChild(hintEl);
    if (p.speak) say(p.speak);
  }

  // 일반 3지선다 (pick): fact → 그림 → 질문·보기
  function renderPick(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var solved = false;
    if (p.fact) box.appendChild(ui.guide(p.fact));
    appendVisual(box, p);
    box.appendChild(askWrap(ctx, p, extra, counter, function () {
      if (solved) return;
      solved = true;
      next();
    }, {
      question: p.question,
      speak: p.speak,
      ladder: ladder,
      explain: p.explain || fallbackExplain(p.answerText)
    }));
  }

  // 1~5관 공통 렌더러 (mode별 분기)
  function makeRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'fill') {
        renderFill(ctx, box, p, next, extra, counter);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder);
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 수 배열표',
    icon: '🔢',
    sub: '가로·세로·↘ 규칙',
    guide: '수 배열표에서 가로, 세로, 오른쪽 아래 방향으로 수가 커지는 규칙을 찾아요.',
    steps: [
      '옆 칸과 아래 칸의 차를 구해 가로와 세로가 몇씩 커지는지 확인해요',
      '오른쪽 아래 방향은 가로 걸음과 세로 걸음을 더해 규칙을 찾아요'
    ],
    whyTitle: '수 배열표에서 규칙을 찾으면',
    whyBody: '가려진 칸의 수도 차례대로 다 세지 않고 가로·세로 규칙만으로 빠르게 구할 수 있어요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 도형의 배열',
    icon: '🟦',
    sub: '늘어나는 규칙',
    guide: '도형이 차례대로 놓인 모양을 보고 사각형이 늘어나는 규칙을 찾아요.',
    steps: [
      '첫째, 둘째, 셋째 모양의 사각형 개수를 차례대로 세어 비교해요',
      '같은 수씩 늘어나는지, 늘어나는 수가 점점 커지는지 확인해 다음 모양을 구해요'
    ],
    whyTitle: '도형 개수에서 규칙을 찾는 까닭',
    whyBody: '도형을 직접 다 그리지 않아도 늘어나는 규칙을 알면 넷째, 다섯째, 열째 모양의 개수까지 알 수 있어요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 덧셈식·뺄셈식',
    icon: '➕',
    sub: '계산식의 배열',
    guide: '덧셈식과 뺄셈식이 늘어선 차례를 보고 다음에 올 계산식과 빈칸을 찾아요.',
    steps: [
      '앞의 수와 뒤의 수가 각각 몇씩 커지는지 차례대로 살펴봐요',
      '뺄셈식에서 두 수가 같이 커지면 차가 그대로인지도 함께 확인해요'
    ],
    whyTitle: '계산식의 배열을 살피면',
    whyBody: '앞선 식의 변화 규칙을 알면 복잡한 계산을 새로 하지 않고도 다음 식과 답을 쉽게 알아낼 수 있어요.',
    renderProblem: makeRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 곱셈식·나눗셈식',
    icon: '✖️',
    sub: '신기한 계산식',
    guide: '곱셈식과 나눗셈식 속에 숨은 규칙을 찾아 다음 식의 답과 빈칸을 구해요.',
    steps: [
      '곱하는 수와 계산 결과의 숫자가 어떻게 바뀌는지 자리를 맞춰 비교해요',
      '나눗셈식에서는 나누어지는 수와 나누는 수가 같은 배수로 커질 때 몫을 확인해요'
    ],
    whyTitle: '큰 수의 곱셈·나눗셈도 쉽게',
    whyBody: '계산식의 규칙을 발견하면 자리수가 큰 곱셈이나 나눗셈도 계산기 없이 정확하게 예측할 수 있어요.',
    renderProblem: makeRenderer(null)
  });

  var lab5 = buildLab(5, {
    title: '5관 규칙적인 계산식',
    icon: '📅',
    sub: '달력과 등호',
    guide: '달력의 날짜 배열과 등호로 이어진 덧셈식에서 크기가 같은 규칙을 찾아요.',
    steps: [
      '달력에서 이어진 세 수의 합은 가운데 수의 3배, 대각선 두 수의 합은 서로 같아요',
      '등호 양쪽의 덧셈식은 한 수가 커진 만큼 다른 수가 작아지면 합이 같아요'
    ],
    whyTitle: '등호와 달력 속 규칙',
    whyBody: '등호는 양쪽의 크기가 같다는 뜻이에요. 수의 변화를 짝지어 보면 빈칸의 수를 금방 찾을 수 있어요.',
    renderProblem: makeRenderer(LADDER5)
  });

  // 6관: 🎯 규칙 빙고
  var lab6 = {
    title: '6관 🎯 규칙 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 규칙 빙고');
      card.appendChild(ui.guide('배운 규칙을 떠올려 답을 판에 놓은 뒤, 들리는 문제의 답을 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);

      var bingoCtx = {
        ui: ctx.ui,
        say: sayFor(ctx),
        praise: ctx.praise,
        encourage: ctx.encourage,
        complete: ctx.complete,
        isDone: ctx.isDone,
        hasNext: ctx.hasNext,
        goNext: ctx.goNext
      };

      global.MathBingo.render(area, bingoCtx, {
        title: '🎯 규칙 빙고',
        makeBingo: function () {
          return CORE.makeBingo(Math.random);
        },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6,
        labels: {
          place: '답을 골라 내 판에 놓아요'
        }
      });
    }
  };

  // 전체 1~6관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6],
      quiz: global.MathExplorerQuiz.create({
        grade: '4-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.RuleFourLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
