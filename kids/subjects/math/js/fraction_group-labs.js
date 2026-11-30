// 초등 3학년 2학기 '4. 분수' 탐험관 1~7관 및 마운트 (FracGroupLabs, docs/math_3-2_fraction_spec.md)
(function (global) {
  'use strict';

  var KEY = 'frac32';
  var UNIT = '4. 분수';
  var CORE = global.FracGroupCore;
  var DRAW = global.FracGroupDraw;
  var LADDER_LABEL = '🪜 계단 다시 보기';

  // 숫자·글자 뒤 조사 연결
  function J(text, type) {
    if (CORE && typeof CORE.josa === 'function') return CORE.josa(String(text), type);
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  // 분수 뒤 조사 연결 (분자 받침 기준)
  function JF(text, type) {
    if (CORE && typeof CORE.josaFrac === 'function') return CORE.josaFrac(String(text), type);
    var me = global.MathExplorer;
    return me && me.josaFrac ? me.josaFrac(String(text), type) : J(text, type);
  }

  // 코어 해설이 없을 때 기본 해설
  function fallbackExplain(text) {
    var s = String(text || '');
    return (/\d+\/\d+\s*$/.test(s) ? JF(s, 'ieyo') : J(s, 'ieyo')) + '.';
  }

  // 문항 기록 추적기 생성
  function makeTrack(kind) {
    return global.MathDrill && typeof global.MathDrill.track === 'function'
      ? global.MathDrill.track(KEY, kind)
      : { wrong: function () {}, done: function () {} };
  }

  var LADDER1 = {
    title: '🪜 분수 읽기',
    body: '전체를 똑같이 4로 나눈 것 중 3은 ' + JF('3/4', 'ieyo') + '.',
    question: {
      question: '똑같이 5로 나눈 것 중 2는?',
      choices: ['2/5', '5/2', '2/3'],
      answer: 0,
      explain: '똑같이 5로 나눈 것 중 2라서 ' + JF('2/5', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 똑같이 나누기',
    body: '12를 3묶음으로 똑같이 나누면 한 묶음은 4예요.',
    question: {
      question: '15를 5묶음으로 똑같이 나누면 한 묶음은?',
      choices: ['3', '5', '10'],
      answer: 0,
      explain: '15를 5묶음으로 똑같이 나누면 한 묶음은 ' + J('3', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 단위분수 모으기',
    body: '1/4이 4개 모이면 4/4, 곧 1이에요.',
    question: {
      question: '1/3이 3개 모이면?',
      choices: ['1', '3', '1/9'],
      answer: 0,
      explain: '1/3이 3개 모이면 3/3, 곧 ' + J('1', 'ieyo') + '.'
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

  // 에러리스 3지선다 공통 생성기 (세로 분수 키 때문에 기본 column: true)
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    var ans = o.answer !== undefined ? o.answer : p.answerText;
    var wrongs = o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random));
    var hints = o.hints || buildHints(wrongs, p);
    var explain = o.explain !== undefined ? o.explain : (p.explain || fallbackExplain(ans));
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
      column: o.column !== false,
      say: ctx.say,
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
    if (pic.type === 'objects') return DRAW.objects(pic);
    if (pic.type === 'bars') return DRAW.bars(pic).el;
    if (pic.type === 'length') return DRAW.lengthStrip(pic);
    return null;
  }

  // 1관 첫 문제: 똑같이 묶기 놀이 → 색칠 그림으로 바꾸고 뒤 질문
  function renderGroup(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var done = false;
    var solved = false;
    var track = makeTrack(p.kind);
    var icon = p.picture && p.picture.icon ? p.picture.icon : '';
    var stage = ui.el('div', 'fg-play-slot');
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));
    box.appendChild(stage);
    box.appendChild(hintEl);

    var play = DRAW.groupPlay(ui, {
      total: p.total,
      groups: p.groups,
      icon: icon,
      onWrong: function (per) {
        if (typeof ctx.encourage === 'function') ctx.encourage();
        track.wrong(per + '개씩');
        var msg = CORE.hintFor('group', p);
        ui.hint(hintEl, '💡 ' + msg);
        if (typeof ctx.say === 'function') ctx.say(CORE.speakText(msg));
      },
      onDone: function () {
        if (done) return;
        done = true;
        track.done();
        ui.hint(hintEl, '');
        if (typeof ctx.praise === 'function') ctx.praise();
        stage.replaceChildren();
        stage.appendChild(DRAW.objects({
          total: p.total,
          per: p.per,
          shaded: p.k * p.per,
          icon: icon
        }));
        box.appendChild(askWrap(ctx, p, extra, counter, function () {
          if (solved) return;
          solved = true;
          next();
        }, {
          question: p.after.question,
          speak: CORE.speakText(p.after.question),
          answer: p.after.answerText,
          wrongs: toAskWrongs(CORE.stepWrongs(p, 0, Math.random)),
          ladder: ladder,
          explain: p.explain || fallbackExplain(p.after.answerText)
        }));
      }
    });
    stage.appendChild(play.el);
    if (typeof ctx.say === 'function' && p.speak) ctx.say(p.speak);
  }

  // 2관 첫 문제: 묶음 색칠 놀이 → 뒤 질문
  function renderPaint(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var done = false;
    var solved = false;
    var track = makeTrack(p.kind);
    var icon = p.picture && p.picture.icon ? p.picture.icon : '';
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));

    var play = DRAW.paintPlay(ui, {
      total: p.total,
      per: p.per,
      target: p.target,
      icon: icon,
      onWrong: function (kind) {
        if (typeof ctx.encourage === 'function') ctx.encourage();
        track.wrong(kind);
        var msg = CORE.hintFor(kind, p);
        ui.hint(hintEl, '💡 ' + msg);
        if (typeof ctx.say === 'function') ctx.say(CORE.speakText(msg));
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
          wrongs: toAskWrongs(CORE.stepWrongs(p, 0, Math.random)),
          ladder: ladder,
          explain: p.explain || fallbackExplain(p.after.answerText)
        }));
      }
    });
    box.appendChild(play.el);
    box.appendChild(hintEl);
    if (typeof ctx.say === 'function' && p.speak) ctx.say(p.speak);
  }

  // 3관 첫·4관 셋째: 막대 색칠 놀이 (뒤 질문 없음)
  function renderBuild(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = false;
    var track = makeTrack(p.kind);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    if (p.fact) box.appendChild(ui.guide(p.fact));
    box.appendChild(ui.guide(p.question));

    var play = DRAW.buildPlay(ui, {
      d: p.d,
      count: p.count,
      target: p.target,
      onWrong: function (kind) {
        if (typeof ctx.encourage === 'function') ctx.encourage();
        track.wrong(kind);
        var msg = CORE.hintFor(kind, p);
        ui.hint(hintEl, '💡 ' + msg);
        if (typeof ctx.say === 'function') ctx.say(CORE.speakText(msg));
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
    if (typeof ctx.say === 'function' && p.speak) ctx.say(p.speak);
  }

  // 5관 앞 두 문제: 분수 막대 위 + 아래 단계 자리 하나에서 0→애니메이션→1→guide 교체
  function renderConvert(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var step0Done = false;
    var step1Done = false;
    var bars = DRAW.bars(p.picture);
    var slot = ui.el('div', 'fg-step-slot');

    box.appendChild(ui.guide(p.question));
    box.appendChild(bars.el);
    box.appendChild(slot);

    function showStep1() {
      var s1 = p.steps[1];
      slot.replaceChildren();
      slot.appendChild(askWrap(ctx, p, extra, counter, function () {
        if (step1Done) return;
        step1Done = true;
        slot.replaceChildren();
        slot.appendChild(ui.guide(p.guide || p.explain || fallbackExplain(p.answerText)));
        next();
      }, {
        question: s1.question,
        speak: CORE.speakText(s1.question),
        answer: s1.answerText,
        wrongs: toAskWrongs(CORE.stepWrongs(p, 1, Math.random)),
        explain: p.explain || fallbackExplain(p.answerText)
      }));
    }

    var s0 = p.steps[0];
    slot.appendChild(askWrap(ctx, p, false, null, function () {
      if (step0Done) return;
      step0Done = true;
      if (p.kind === 'conv-improper') bars.split(showStep1);
      else if (p.kind === 'conv-mixed') bars.merge(showStep1);
      else showStep1();
    }, {
      question: s0.question,
      speak: CORE.speakText(s0.question),
      answer: s0.answerText,
      wrongs: toAskWrongs(CORE.stepWrongs(p, 0, Math.random)),
      explain: ''
    }));
  }

  // 일반 3지선다 (pick, cmp-*는 맞힌 뒤 해설 아래 수직선 추가)
  function renderPick(ctx, box, p, next, extra, counter, ladder) {
    var ui = ctx.ui;
    var solved = false;
    if (p.fact) box.appendChild(ui.guide(p.fact));
    var pic = drawFor(p);
    if (pic) box.appendChild(pic);
    box.appendChild(askWrap(ctx, p, extra, counter, function () {
      if (solved) return;
      solved = true;
      if (p.line && p.kind && p.kind.indexOf('cmp-') === 0) {
        box.appendChild(DRAW.numberLine(p.line));
      }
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
      if (p.mode === 'group') {
        renderGroup(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      if (p.mode === 'paint') {
        renderPaint(ctx, box, p, next, extra, counter, ladder);
        return;
      }
      if (p.mode === 'build') {
        renderBuild(ctx, box, p, next, extra, counter);
        return;
      }
      if (p.mode === 'convert') {
        renderConvert(ctx, box, p, next, extra, counter);
        return;
      }
      renderPick(ctx, box, p, next, extra, counter, ladder);
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 묶음으로 분수 나타내기',
    icon: '🍪',
    sub: '부분은 전체의 몇 분의 몇',
    guide: '전체를 똑같이 나눈 묶음 수와 색칠한 묶음 수로 분수를 나타내요.',
    steps: ['전체를 똑같이 몇 묶음으로 나누었는지 세어 분모에 써요', '색칠한 묶음 수를 세어 분자에 써요'],
    whyTitle: '묶음으로 분수 나타내기',
    whyBody: '전체 개수가 같아도 몇 개씩 묶느냐에 따라 묶음 수가 달라져요. 분모는 전체 묶음 수, 분자는 색칠한 묶음 수예요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 분수만큼은 얼마',
    icon: '🧮',
    sub: '전체의 분수만큼',
    guide: '전체를 분모만큼 똑같이 나눈 뒤, 분자만큼 묶음을 모으면 얼마인지 알 수 있어요.',
    steps: ['전체를 분모만큼 똑같이 나눠 한 묶음의 수를 구해요', '한 묶음의 수를 분자만큼 모아 전체의 분수만큼을 구해요'],
    whyTitle: '전체의 분수만큼',
    whyBody: '전체를 분모로 나누면 단위분수 하나만큼의 크기가 나와요. 그 크기를 분자만큼 모으면 전체의 분수만큼이 돼요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab3 = buildLab(3, {
    title: '3관 진분수·가분수·자연수',
    icon: '🍰',
    sub: '1보다 작은·같은·큰',
    guide: '분자가 분모보다 작으면 진분수, 분자가 분모와 같거나 크면 가분수예요.',
    steps: ['막대 하나가 1이에요. 한 칸의 크기와 색칠한 칸 수를 세어요', JF('4/4', 'eun') + ' 1, ' + JF('8/4', 'eun') + ' 2처럼 1이 몇 개인지 세어 자연수로 나타내요'],
    whyTitle: '진분수와 가분수',
    whyBody: '3/4처럼 1보다 작은 분수는 진분수예요. ' + JF('4/4', 'eun') + ' 1과 같고 ' + JF('7/4', 'eun') + ' 1보다 커서 둘 다 가분수예요.',
    renderProblem: makeRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 대분수',
    icon: '🎂',
    sub: '자연수와 진분수',
    guide: '자연수와 진분수로 이루어진 분수를 대분수라고 해요.',
    steps: ['꽉 찬 막대가 몇 개인지 세어 자연수 자리에 써요', '남은 색칠 부분을 진분수로 써서 자연수 뒤에 붙여요'],
    whyTitle: '대분수',
    whyBody: '1과 2/3처럼 자연수와 진분수가 함께 있는 분수가 대분수예요. ' + JF('4/4', 'eun') + ' 자연수가 없어 가분수예요.',
    renderProblem: makeRenderer(null)
  });

  var lab5 = buildLab(5, {
    title: '5관 대분수 ↔ 가분수',
    icon: '🔄',
    sub: '1을 조각으로·조각을 1로',
    guide: '자연수 1을 분모만큼의 조각으로 나누면 가분수, 조각을 1로 묶으면 대분수가 돼요.',
    steps: ['대분수를 가분수로 바꿀 때는 자연수를 조각으로 나눠 분자에 더해요', '가분수를 대분수로 바꿀 때는 1이 몇 개인지 찾고 남은 조각을 써요'],
    whyTitle: '대분수와 가분수 바꾸기',
    whyBody: '2와 1/3에서 2는 6/3이므로 합치면 ' + JF('7/3', 'ieyo') + '. 거꾸로 11/4 안에 4/4가 2개 있고 3/4이 남아 ' + JF('2와 3/4', 'ieyo') + '.',
    renderProblem: makeRenderer(null)
  });

  var lab6 = buildLab(6, {
    title: '6관 분수의 크기 비교',
    icon: '⚖️',
    sub: '분모가 같을 때',
    guide: '분모가 같은 분수는 자연수부터 비교하고, 꼴이 다르면 같은 꼴로 바꿔 비교해요.',
    steps: ['가분수끼리는 분자가 클수록 크고, 대분수끼리는 자연수부터 비교해요', '대분수와 가분수는 둘 다 가분수나 대분수로 바꿔 비교해요'],
    whyTitle: '분수의 크기 비교',
    whyBody: '분모가 같으면 한 조각의 크기가 같아요. 그래서 대분수는 자연수가 큰 쪽이 크고, 꼴이 다르면 같은 꼴로 바꾸어 견주면 쉬워요.',
    renderProblem: makeRenderer(null)
  });

  // 7관: 🎯 분수 빙고
  var lab7 = {
    title: '7관 🎯 분수 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 🎯 분수 빙고');
      card.appendChild(ui.guide('분수를 판에 놓고, 들리는 문제에 맞는 분수를 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);
      global.MathBingo.render(area, ctx, {
        title: '🎯 분수 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6,
        labels: {
          place: '분수를 골라 내 판에 놓아요',
          pickFirst: '먼저 아래 분수를 골라요'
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
      fractions: true,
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

  global.FracGroupLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
