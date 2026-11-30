// 초등 3학년 2학기 '3. 원' 탐험관 1~6관 및 마운트 (CircleLabs, docs/math_3-2_circle_spec.md)
(function (global) {
  'use strict';

  var KEY = 'circle32';
  var UNIT = '3. 원';
  var CORE = global.CircleCore;
  var DRAW = global.CircleDraw;
  var TIMES = '\u00D7';
  var DIV = '\u00F7';
  var LADDER_LABEL = '🪜 계단 다시 보기';

  // 숫자·글자 뒤 조사 연결
  function J(text, type) {
    var me = global.MathExplorer;
    return me && me.josa ? me.josa(String(text), type) : String(text);
  }

  // 숫자 뒤 '이라서/라서' 조사 연결
  function iraseo(n) {
    var hasBatchim = CORE && CORE.josaNum
      ? CORE.josaNum(n, 'iga') === '이'
      : J(n, 'i') === String(n) + '이';
    return n + (hasBatchim ? '이라서' : '라서');
  }

  var LADDER1 = {
    title: '🪜 선분',
    body: '두 점을 곧게 이은 선을 선분이라고 해요.',
    question: {
      question: '점 ㄱ과 점 ㄴ을 곧게 이은 선은?',
      choices: ['선분 ㄱㄴ', '직선 ㄱㄴ', '반직선 ㄱㄴ'],
      answer: 0,
      explain: '두 점을 곧게 이은 선이라서 ' + J('선분 ㄱㄴ', 'ieyo') + '.'
    }
  };

  var LADDER2 = {
    title: '🪜 길이 재기',
    body: '자의 0에 맞추고 끝 눈금을 읽어요.',
    question: {
      question: '0에서 5까지면 몇 cm?',
      choices: ['5cm', '6cm', '4cm'],
      answer: 0,
      explain: '0에서 시작해 5에 닿아서 ' + J('5cm', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 두 배',
    body: '두 배는 같은 수를 두 번 더한 수예요.',
    question: {
      question: '4의 두 배는?',
      choices: ['8', '6', '16'],
      answer: 0,
      explain: '4 + 4 = ' + iraseo(8) + ' ' + J('8', 'ieyo') + '.'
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

  // 에러리스 3지선다 공통 생성기
  function askWrap(ctx, p, extra, counter, onSolved, opt) {
    var o = opt || {};
    return global.MathDrill.ask(ctx.ui, {
      question: o.question,
      speak: o.speak,
      answer: o.answer !== undefined ? o.answer : p.answerText,
      wrongs: o.wrongs || toAskWrongs(CORE.wrongChoices(p, Math.random)),
      hints: o.hints || CORE.HINTS,
      hint: o.hint || '천천히 다시 생각해 볼까요?',
      explain: o.explain,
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
    if (p.figure) return DRAW.figure(p.figure);
    if (p.kind === 'chain-row' || p.kind === 'chain-center') {
      return DRAW.chain({
        n: p.n,
        r: p.r,
        mode: p.chainMode
      });
    }
    if (p.list) return DRAW.patternRow(p.list);
    return null;
  }

  // pick 해설 생성 (모든 해설은 J(…, 'ieyo') + '.' 로 끝맺음)
  function pickExplain(p) {
    var k = p.kind;
    if (k === 'center-find') {
      return J('점 ' + p.answerText, 'i') + ' 원의 한가운데에 있어서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'center-same') {
      return '한 원의 반지름은 모두 같아서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'center-pin') {
      return '원을 그릴 때 바늘이 꽂혀 움직이지 않는 점이라서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'name-radius') {
      return J(p.answerText, 'eun') + ' 원의 중심과 원 위의 점을 이은 반지름이라서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'name-diameter') {
      return J(p.answerText, 'eun') + ' 원의 중심을 지나 원 위 두 점을 이은 지름이라서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'longest') {
      return J(p.answerText, 'eun') + ' 원의 중심을 지나는 지름이라서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'r-to-d') {
      return '지름은 반지름의 2배라서 ' + p.r + ' ' + TIMES + ' 2 = ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'd-to-r') {
      return '반지름은 지름의 반이라서 ' + p.d + ' ' + DIV + ' 2 = ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'compare') {
      return '모두 지름으로 바꿔 견주면 가장 ' + (p.ask === 'big' ? '큰' : '작은') + ' 원은 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'compass-pick') {
      return '컴퍼스는 반지름만큼 벌려야 해서 ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'chain-row') {
      var dRow = 2 * p.r;
      return '원 하나의 지름이 ' + dRow + 'cm라서 ' + dRow + ' ' + TIMES + ' ' + p.n + ' = ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'chain-center') {
      var dCen = 2 * p.r;
      return '원 하나의 지름이 ' + dCen + 'cm라서 ' + dCen + ' ' + TIMES + ' ' + (p.n - 1) + ' = ' + J(p.answerText, 'ieyo') + '.';
    }
    if (k === 'pattern') {
      var dirWord = p.dir === 'down' ? '아래로 ' : '오른쪽으로 ';
      if (p.rule === 'grow') {
        return '중심은 그대로이고 반지름만 ' + p.k + '칸씩 커지는 ' + J('규칙', 'ieyo') + '.';
      }
      if (p.rule === 'move') {
        return '반지름은 그대로이고 중심만 ' + dirWord + p.k + '칸씩 옮겨지는 ' + J('규칙', 'ieyo') + '.';
      }
      return '중심이 오른쪽으로 ' + p.k + '칸씩 옮겨지고 반지름도 1칸씩 커지는 ' + J('규칙', 'ieyo') + '.';
    }
    return J(p.answerText, 'ieyo') + '.';
  }

  // 4관 컴퍼스 놀이 모드 (앞 두 문제)
  function renderCompass(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var done = false;
    var track = global.MathDrill && typeof global.MathDrill.track === 'function'
      ? global.MathDrill.track(KEY, p.kind)
      : { wrong: function () {}, done: function () {} };

    box.appendChild(ui.guide(p.question));
    var comp = DRAW.compass(ui, {
      target: p.target,
      max: p.max,
      given: p.given,
      len: p.len,
      hints: p.wrongHint,
      onDone: function () {
        if (done) return;
        done = true;
        track.done();
        if (extra && counter && typeof counter.add === 'function') counter.add();
        if (typeof ctx.praise === 'function') ctx.praise();
        box.appendChild(ui.guide('반지름 ' + p.target + 'cm만큼 벌렸어요'));
        next();
      },
      onWrong: function (cm) {
        if (typeof ctx.encourage === 'function') ctx.encourage();
        track.wrong(cm + 'cm');
      }
    });
    box.appendChild(comp.el);
    if (typeof ctx.say === 'function' && p.speak) ctx.say(p.speak);
  }

  // 1~5관 공통 렌더러 (compass / pick 분기)
  function makeRenderer(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      if (p.mode === 'compass') {
        renderCompass(ctx, box, p, next, extra, counter);
        return;
      }
      var ui = ctx.ui;
      if (p.fact) box.appendChild(ui.guide(p.fact));
      var pic = drawFor(p);
      if (pic) box.appendChild(pic);
      box.appendChild(askWrap(ctx, p, extra, counter, next, {
        question: p.question,
        speak: p.speak,
        ladder: ladder,
        explain: pickExplain(p)
      }));
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 원의 중심',
    icon: '🎯',
    sub: '원의 한가운데 점',
    guide: '원을 그릴 때 움직이지 않는 한가운데 점을 원의 중심이라고 해요.',
    steps: ['원의 한가운데에 있는 점을 찾아요', '중심에서 원 위의 점까지 길이는 모두 같아요'],
    whyTitle: '원의 중심',
    whyBody: '원의 중심에서 원 위의 어느 점까지나 길이가 같아요. 그래서 중심을 알면 원 위의 점까지 길이를 바로 알 수 있어요.',
    renderProblem: makeRenderer(LADDER1)
  });

  var lab2 = buildLab(2, {
    title: '2관 반지름과 지름',
    icon: '📏',
    sub: '이름 알기',
    guide: '원의 중심과 원 위의 점을 이으면 반지름, 중심을 지나 원 위 두 점을 이으면 지름이에요.',
    steps: ['선분의 양 끝이 어디에 닿아 있는지 살펴봐요', '원의 중심을 지나 원 위 두 점을 이으면 지름이에요'],
    whyTitle: '반지름과 지름',
    whyBody: '원의 중심을 지나는 선분이 지름이에요. 한 원 안에서 그을 수 있는 선분 가운데 지름이 가장 길어요.',
    renderProblem: makeRenderer(null)
  });

  var lab3 = buildLab(3, {
    title: '3관 반지름과 지름의 관계',
    icon: '✖️',
    sub: '지름 = 반지름 ' + TIMES + ' 2',
    guide: '지름은 반지름의 2배이고, 반지름은 지름의 반이에요.',
    steps: ['반지름이 나오면 2를 곱해 지름을 구해요', '지름이 나오면 2로 나눠 반지름을 구해요'],
    whyTitle: '지름은 반지름의 2배',
    whyBody: '지름은 원의 중심을 지나 양쪽 원 위에 닿으므로 반지름 두 개를 이어 놓은 길이와 같아요. 크기를 견줄 때도 모두 지름으로 바꾸면 쉬워요.',
    renderProblem: makeRenderer(LADDER3)
  });

  var lab4 = buildLab(4, {
    title: '4관 컴퍼스로 원 그리기',
    icon: '🧭',
    sub: '반지름만큼 벌려요',
    guide: '컴퍼스로 원을 그릴 때는 자에 대고 반지름만큼 벌려요.',
    steps: ['지름이 나오면 먼저 반으로 나눠 반지름을 찾아요', '자의 0에 바늘을 대고 반지름 눈금만큼 벌려 그려요'],
    whyTitle: '컴퍼스는 반지름만큼 벌려요',
    whyBody: '컴퍼스 바늘은 원의 중심에, 연필은 원 위에 놓여요. 그래서 두 다리 사이 길이가 곧 원의 반지름이에요.',
    renderProblem: makeRenderer(LADDER2)
  });

  var lab5 = buildLab(5, {
    title: '5관 원으로 만든 모양',
    icon: '🔁',
    sub: '길이와 규칙',
    guide: '크기가 같은 원을 이어 붙이면 원 하나의 길이는 지름이에요. 중심과 반지름의 규칙도 찾아봐요.',
    steps: ['원 하나의 길이는 반지름의 2배인 지름으로 구해요', '규칙 그림은 ①②③ 순서로 중심과 반지름 변화를 봐요'],
    whyTitle: '원 하나의 길이는 지름',
    whyBody: '원 하나가 차지하는 가로 길이는 지름이에요. 끝에서 끝은 지름에 원 개수를 곱하고, 중심끼리 이은 길이는 원 개수보다 1 적은 수를 곱해요.',
    renderProblem: makeRenderer(null)
  });

  // 6관: 🎯 원 빙고
  var lab6 = {
    title: '6관 🎯 원 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 원 빙고');
      card.appendChild(ui.guide('숫자를 판에 놓고, 들리는 원 문제의 답을 터뜨려요!'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);
      global.MathBingo.render(area, ctx, {
        title: '🎯 원 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6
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

  global.CircleLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
