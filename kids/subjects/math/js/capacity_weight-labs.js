// 초등 3학년 2학기 '5. 들이와 무게' 탐험관 1~7관 및 마운트 (CapWeightLabs, docs/math_3-2_capweight_spec.md)
(function (global) {
  'use strict';

  var KEY = 'capwt32';
  var UNIT = '5. 들이와 무게';
  var CORE = global.CapWeightCore;
  var DRAW = global.CapWeightDraw;
  var LADDER_LABEL = '🪜 계단 다시 보기';

  // 숫자·단위 뒤 조사 연결
  function J(text, type) {
    if (CORE && typeof CORE.josaUnit === 'function') return CORE.josaUnit(String(text), type);
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  // 모든 읽기를 CORE.speakText로 감싸 단위 기호를 우리말로 읽게 한다
  function sayFor(ctx) {
    return function (text) {
      if (ctx && typeof ctx.say === 'function' && text) {
        ctx.say(CORE.speakText(String(text)));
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
    title: '🪜 더 많이 들어가는 쪽',
    body: '물을 가득 채워 같은 컵으로 옮기면, 높이 올라간 쪽이 더 많아요.',
    question: {
      question: '컵 4잔과 컵 6잔 중 더 많은 것은?',
      choices: ['6잔', '4잔', '같아요'],
      answer: 0,
      explain: '컵 6잔이 4잔보다 많아 ' + J('6잔', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 1000 알기',
    body: '100이 10개면 1000이에요.',
    question: {
      question: '100mL가 10개면?',
      choices: ['1000mL', '100mL', '110mL'],
      answer: 0,
      explain: '100mL가 10개 모이면 ' + J('1000mL', 'ieyo') + '.'
    }
  };

  var LADDER4 = {
    title: '🪜 양팔저울',
    body: '더 무거운 쪽 접시가 아래로 내려가요.',
    question: {
      question: '왼쪽 접시가 내려갔어요. 더 무거운 쪽은?',
      choices: ['왼쪽', '오른쪽', '같아요'],
      answer: 0,
      explain: '접시가 아래로 내려간 ' + J('왼쪽', 'ieyo') + '.'
    }
  };

  var LADDER6 = {
    title: '🪜 어림과 약',
    body: '정확히 재지 않고 대강 짐작하는 것을 어림이라 해요. 어림한 양에는 「약」을 붙여요.',
    question: {
      question: '우유 한 갑이 약 200mL면 두 갑은?',
      choices: ['약 400mL', '약 200mL', '약 400L'],
      answer: 0,
      explain: '200mL씩 두 갑이라 ' + J('약 400mL', 'ieyo') + '.'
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

  // 「몇 L 몇 mL」·「몇 kg 몇 g」 꼴 보기가 있으면 세로 배치
  function hasCompoundChoice(ans, wrongs) {
    var re = /\d+\s*(?:L|kg)\s+\d+\s*(?:mL|g)/;
    var i;
    if (re.test(String(ans || ''))) return true;
    for (i = 0; i < wrongs.length; i += 1) {
      if (re.test(String(wrongs[i].token || ''))) return true;
    }
    return false;
  }

  // 에러리스 3지선다 공통 생성기 (기본 가로 3칸, 복합 단위 보기는 세로)
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
    var column = o.column !== undefined ? Boolean(o.column) : hasCompoundChoice(ans, wrongs);
    return global.MathDrill.ask(ctx.ui, {
      question: o.question,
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

  // 관 공통 틀 생성기 (1~6관)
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
          makeRound: function () { return CORE.makeRound(num, Math.random); },
          renderProblem: function (box, p, next, extra, counter) {
            spec.renderProblem(ctx, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  // 문제 종류별 그림 도우미
  function drawFor(p) {
    var pic = p && p.picture;
    if (!pic) return null;
    if (pic.type === 'beaker') return DRAW.beaker(pic);
    if (pic.type === 'twoJars') return DRAW.twoJars(pic);
    if (pic.type === 'cups') return DRAW.cups(pic);
    if (pic.type === 'dial') return DRAW.dial(pic);
    if (pic.type === 'balance') return DRAW.balance(pic);
    if (pic.type === 'balances') return DRAW.balances(pic);
    if (pic.type === 'table') return DRAW.unitTable(pic);
    return null;
  }

  // 2관 첫 문제: 물 붓기 놀이 (뒤 질문 없음)
  function renderFill(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var done = false;
    var track = makeTrack(p.kind);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));

    var play = DRAW.fillPlay(ui, {
      target: p.target,
      max: p.max,
      buttons: p.buttons,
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

  // 5관 첫 문제: 추 올리기 놀이 → 뒤 질문
  function renderWeigh(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var done = false;
    var solved = false;
    var track = makeTrack(p.kind);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));

    var play = DRAW.weighPlay(ui, {
      target: p.target,
      buttons: p.buttons,
      object: p.object,
      max: p.max,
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
        if (typeof ctx.praise === 'function') ctx.praise();
        box.appendChild(askWrap(ctx, p, extra, counter, function () {
          if (solved) return;
          solved = true;
          next();
        }, {
          question: p.after.question,
          speak: CORE.speakText(p.after.question),
          answer: p.after.answerText,
          wrongs: toAskWrongs(CORE.wrongChoices(p, Math.random)),
          ladder: ladder,
          explain: p.explain || fallbackExplain(p.after.answerText)
        }));
      }
    });
    box.appendChild(play.el);
    box.appendChild(hintEl);
    if (p.speak) say(p.speak);
  }

  // 일반 3지선다 (pick)
  function renderPick(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var solved = false;
    if (p.fact) box.appendChild(ui.guide(p.fact));
    var pic = drawFor(p);
    if (pic) box.appendChild(pic);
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

  // 1~6관 공통 렌더러 (mode별 분기)
  function makeRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'fill') {
        renderFill(ctx, box, p, next, extra, counter);
        return;
      }
      if (p.mode === 'weigh') {
        renderWeigh(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder);
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 들이 비교',
    icon: '🥛',
    sub: '어느 그릇에 더 많이',
    guide: '그릇에 가득 채운 물을 같은 통이나 컵에 옮겨 들이를 비교해요.',
    steps: ['같은 통에 옮겼을 때 물 높이가 더 높은 쪽이 들이가 많아요', '같은 컵으로 옮긴 잔 수를 세어 더 많은 쪽과 차이를 구해요'],
    whyTitle: '들이 비교하기',
    whyBody: '그릇에 물을 가득 채워 같은 통에 옮기면 물 높이로, 같은 컵에 옮기면 잔 수로 들이를 비교할 수 있어요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 L와 mL',
    icon: '📏',
    sub: '1L = 1000mL',
    guide: '1L는 1000mL와 같아요. 물을 붓고, 눈금을 읽고, 단위를 바꿔 봐요.',
    steps: ['1000mL가 1L예요. 몇 L 몇 mL를 mL로, mL를 몇 L 몇 mL로 바꿔요', '계량컵 눈금 한 칸의 크기를 보고 물의 들이를 읽어요'],
    whyTitle: 'L와 mL의 관계',
    whyBody: '1L는 1000mL와 같아요. 그래서 2L 300mL는 2300mL이고, 1450mL는 1L 450mL예요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 들이의 덧셈과 뺄셈',
    icon: '➕',
    sub: 'L는 L끼리, mL는 mL끼리',
    guide: 'L는 L끼리, mL는 mL끼리 모아서 더하고 빼요.',
    steps: ['mL끼리 더해 1000mL가 넘으면 1000mL를 1L로 받아올려요', 'mL끼리 뺄 수 없으면 1L를 1000mL로 받아내려 빼요'],
    whyTitle: '들이의 덧셈과 뺄셈',
    whyBody: '같은 단위끼리 계산해요. 1000mL는 1L로 받아올리고, 모자라면 1L를 1000mL로 받아내리면 쉬워요.',
    renderProblem: makeRenderer(null)
  });

  var lab4 = buildLab(4, {
    title: '4관 무게 비교',
    icon: '⚖️',
    sub: '양팔저울·클립',
    guide: '양팔저울의 기울기와 클립 개수로 무게를 비교해요.',
    steps: ['양팔저울에서 아래로 내려간 쪽이 더 무겁고, 수평이면 무게가 같아요', '클립 개수의 차이를 구하거나 저울 둘을 이어 가장 무거운 것을 찾아요'],
    whyTitle: '무게 비교하기',
    whyBody: '양팔저울은 무거운 쪽 접시가 내려가요. 같은 클립으로 잴 때는 클립이 더 많이 필요한 쪽이 무거워요.',
    renderProblem: makeRenderer(LADDER4)
  });

  var lab5 = buildLab(5, {
    title: '5관 kg과 g',
    icon: '🧮',
    sub: '1kg = 1000g, 1t = 1000kg',
    guide: '추로 무게를 재고, 저울 눈금을 읽으며 kg·g·t를 서로 바꿔요.',
    steps: ['양팔저울이 수평이 되도록 추를 올리고, 원형 저울의 작은 눈금을 읽어요', '1kg은 1000g, 1t은 1000kg임을 떠올려 단위를 바꿔요'],
    whyTitle: 'kg, g, t의 관계',
    whyBody: '1kg은 1000g, 1t은 1000kg과 같아요. 아주 무거운 코끼리나 트럭은 t 단위로 나타내요.',
    renderProblem: makeRenderer(null)
  });

  var lab6 = buildLab(6, {
    title: '6관 들이·무게 계산과 어림',
    icon: '🧺',
    sub: 'kg은 kg끼리, 알맞은 단위',
    guide: '무게를 더하고 빼고, 물건에 알맞은 단위와 어림한 양을 골라요.',
    steps: ['kg은 kg끼리, g은 g끼리 계산하고 1000g은 1kg으로 바꿔요', '물건 크기를 떠올려 알맞은 단위를 고르고, 어림한 양에는 약을 붙여요'],
    whyTitle: '무게 계산과 어림하기',
    whyBody: '무게도 같은 단위끼리 계산해요. 익숙한 물건의 들이나 무게를 알면 여러 개의 양을 쉽게 어림할 수 있어요.',
    renderProblem: makeRenderer(LADDER6)
  });

  // 7관: 🎯 들이·무게 빙고
  var lab7 = {
    title: '7관 🎯 들이·무게 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 🎯 들이·무게 빙고');
      card.appendChild(ui.guide('답을 판에 놓고, 들리는 문제에 맞는 답을 터뜨려요!'));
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
        title: '🎯 들이·무게 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6,
        labels: {
          place: '답을 골라 내 판에 놓아요',
          pickFirst: '먼저 아래 답을 골라요'
        }
      });
    }
  };

  // 전체 1~7관과 퀴즈 배틀 마운트
  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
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

  global.CapWeightLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
