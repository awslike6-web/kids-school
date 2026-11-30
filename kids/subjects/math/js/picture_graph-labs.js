// 초등 3학년 2학기 '6. 그림그래프' 탐험관 1~6관 및 마운트 (PicGraphLabs, docs/math_3-2_picgraph_spec.md)
(function (global) {
  'use strict';

  var KEY = 'pgraph32';
  var UNIT = '6. 그림그래프';
  var CORE = global.PicGraphCore;
  var DRAW = global.PicGraphDraw;
  var TABLE = global.TableGraphDraw;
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
    title: '🪜 10씩 묶어 세기',
    body: '10이 3개, 1이 4개면 34예요.',
    question: {
      question: '10이 2개, 1이 5개면?',
      choices: ['25', '52', '7'],
      answer: 0,
      explain: '10이 2개는 20, 1이 5개는 5라 ' + J('25', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 ○ 그래프 읽기',
    body: '○ 하나가 한 명이면 ○ 수가 사람 수예요.',
    question: {
      question: '○가 5개면 몇 명?',
      choices: ['5명', '50명', '1명'],
      answer: 0,
      explain: '○ 하나가 한 명이니 5개면 ' + J('5명', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 몇십몇 가르기',
    body: '34는 10이 3개, 1이 4개예요.',
    question: {
      question: '27은 10이 몇 개?',
      choices: ['2개', '7개', '27개'],
      answer: 0,
      explain: '27은 10이 2개, 1이 7개라 ' + J('2개', 'ieyo') + '.'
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

  // 「큰 그림 a개, 작은 그림 b개」·문장 보기는 세로 배치
  function needsColumn(p, ans, wrongs) {
    if (p && (p.kind === 'pg-draw-pick' || p.kind === 'pg-why')) return true;
    var i;
    if (String(ans || '').length > 7) return true;
    for (i = 0; i < wrongs.length; i += 1) {
      if (String(wrongs[i].token || '').length > 7) return true;
    }
    return false;
  }

  // 에러리스 3지선다 공통 생성기 (짧은 수·이름은 가로 3칸, 긴 보기는 세로)
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
    var column = o.column !== undefined ? Boolean(o.column) : needsColumn(p, ans, wrongs);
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
        var lastData = null;
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          perReward: 6,
          nextButton: true,
          makeRound: function () {
            lastData = null;
            return CORE.makeRound(num, Math.random);
          },
          renderProblem: function (box, p, next, extra, counter) {
            var skipGraph = Boolean(spec.shareGraph && p && p.data && p.data === lastData);
            if (p && p.data) lastData = p.data;
            spec.renderProblem(ctx, box, p, next, extra, counter, skipGraph);
          }
        });
      }
    };
  }

  // 3관 앞 두 문제: 그림그래프 그리기 놀이 (뒤 질문 없음)
  function renderDraw(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var done = false;
    var track = makeTrack(p.kind);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    if (p.table) box.appendChild(TABLE.table(p.table));
    box.appendChild(ui.guide(p.question));

    var play = DRAW.buildPlay(ui, {
      rows: p.graph.rows,
      target: p.target,
      unit: p.graph.unit,
      icon: p.graph.icon,
      units: p.graph.units,
      title: p.graph.title,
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

  // 일반 3지선다 (pick): fact → 표 → 그래프 → 질문·보기
  function renderPick(ctx, box, p, next, extra, counter, ladder, skipGraph) {
    var ui = ctx.ui;
    var solved = false;
    if (p.fact) box.appendChild(ui.guide(p.fact));
    if (p.table) box.appendChild(TABLE.table(p.table));
    if (p.graph && !skipGraph) box.appendChild(DRAW.graph(p.graph));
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
    return function (ctx, box, p, next, extra, counter, skipGraph) {
      if (p.mode === 'draw') {
        renderDraw(ctx, box, p, next, extra, counter);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder, skipGraph);
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 그림그래프 알아보기',
    icon: '🖼️',
    sub: '큰 그림 10, 작은 그림 1',
    guide: '그림의 크기에 따라 나타내는 수가 달라요. 그림이 나타내는 수를 보고 수를 읽어 봐요.',
    steps: [
      '먼저 아래에서 큰 그림과 작은 그림이 나타내는 수를 확인해요',
      '큰 그림 수와 작은 그림 수를 따로 세어 합해요'
    ],
    whyTitle: '왜 그림 크기를 다르게 그릴까요?',
    whyBody: '큰 수를 그림 하나로 묶어 나타내면 그림을 적게 그려도 되고, 수가 얼마나 큰지 한눈에 알 수 있어요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 그림그래프 읽기',
    icon: '📖',
    sub: '가장 많은·적은, 몇 더, 모두',
    guide: '그림 수가 아니라 그림이 나타내는 수를 보고 많고 적음과 차이, 합을 구해요.',
    steps: [
      '그림 수가 많아 보여도 큰 그림이 많은 쪽이 더 큰 수예요',
      '몇 더 많은지는 큰 수에서 작은 수를 빼고, 모두 몇인지는 다 더해요'
    ],
    whyTitle: '그림 수만 세면 안 되는 까닭',
    whyBody: '큰 그림과 작은 그림이 나타내는 수가 달라요. 그림 개수만 세지 말고 꼭 그림이 나타내는 수로 바꾸어 견주어요.',
    shareGraph: true,
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 그림그래프 그리기',
    icon: '✏️',
    sub: '표를 보고 그려요',
    guide: '표의 수를 큰 그림과 작은 그림으로 나누어 그림그래프를 완성해요.',
    steps: [
      '표의 수를 큰 그림이 나타내는 수로 먼저 묶어 큰 그림을 그려요',
      '남은 수는 작은 그림으로 그려요. 작은 그림 10개는 큰 그림 1개로 바꿔요'
    ],
    whyTitle: '표를 그림그래프로 그릴 때',
    whyBody: '큰 그림부터 채우고 남은 만큼 작은 그림을 그리면 깔끔해요. 100과 10 짝도 같은 방법으로 그려요.',
    renderProblem: makeRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 표와 그림그래프',
    icon: '📋',
    sub: '서로 바꾸기',
    guide: '그림그래프를 표로 옮기고, 전체 합계로 비어 있는 칸의 수도 구해 봐요.',
    steps: [
      '그림그래프에서 해당 항목의 그림을 세어 표의 빈칸에 알맞은 수를 찾아요',
      '물음표 칸은 전체 합계에서 나머지 항목의 수를 모두 빼서 구해요'
    ],
    whyTitle: '표와 그림그래프를 함께 보면',
    whyBody: '표는 정확한 수와 합계를 알기 좋고, 그림그래프는 많고 적음을 한눈에 보기 좋아요. 서로 바꾸며 살펴봐요.',
    renderProblem: makeRenderer(null)
  });

  var lab5 = buildLab(5, {
    title: '5관 그림그래프로 판단하기',
    icon: '💡',
    sub: '알맞은 판단',
    guide: '그림그래프를 보고 상황에 알맞은 곳을 고르고, 그래프의 좋은 점도 알아봐요.',
    steps: [
      '가장 많은 곳인지 가장 적은 곳인지 조건을 먼저 확인해요',
      '그림그래프로 한눈에 알 수 있는 것과 알 수 없는 것을 구분해요'
    ],
    whyTitle: '그림그래프로 판단하기',
    whyBody: '그림그래프를 보면 어느 쪽이 많고 적은지 바로 보여서, 도서관을 짓거나 나무를 심을 곳을 쉽게 정할 수 있어요.',
    renderProblem: makeRenderer(null)
  });

  // 6관: 🎯 그림그래프 빙고
  var lab6 = {
    title: '6관 🎯 그림그래프 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 그림그래프 빙고');
      card.appendChild(ui.guide('그림그래프를 보고 답을 판에 놓은 뒤, 들리는 문제의 답을 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      var graphSlot = ui.el('div', 'pg-bingo-graph');
      var bingoSlot = ui.el('div', '');
      area.appendChild(graphSlot);
      area.appendChild(bingoSlot);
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

      global.MathBingo.render(bingoSlot, bingoCtx, {
        title: '🎯 그림그래프 빙고',
        prefix: KEY,
        counterKey: KEY + '-bingo',
        perReward: 6,
        makeBingo: function () {
          var b = CORE.makeBingo(Math.random);
          graphSlot.replaceChildren(DRAW.graph({
            title: b.data.title,
            rows: b.data.rows,
            unit: b.data.unit,
            icon: b.data.icon,
            units: b.data.units
          }));
          return b.problems;
        },
        labels: {
          place: '답을 골라 내 판에 놓아요',
          pickFirst: '먼저 아래 답을 골라요'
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
        grade: '3-2',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.PicGraphLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
