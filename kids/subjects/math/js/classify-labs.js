// 초등 2학년 1학기 '5. 분류하기' 탐험관 1~6관 및 마운트 (ClassifyLabs, docs/math_2-1_classify_spec.md)
(function (global) {
  'use strict';

  var KEY = 'sort21';
  var UNIT = '5. 분류하기';
  var CORE = global.ClassifyCore;
  var DRAW = global.ClassifyDraw;
  var TG = global.TableGraphDraw;
  var LADDER_LABEL = '🪜 1학년 계단 다시 보기';

  // 숫자·단어 뒤 조사 연결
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

  // 칭찬 효과음
  function praise(ctx) {
    if (ctx && typeof ctx.praise === 'function') ctx.praise();
    else if (typeof global.fairyPraise === 'function') global.fairyPraise();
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

  // 놀이 카운터 생성 (6문제마다 사탕, 하루 3)
  function makeCounter(ui) {
    if (global.MathDrill && typeof global.MathDrill.counter === 'function') {
      return global.MathDrill.counter(KEY, { perReward: 6 });
    }
    return {
      add: function () {},
      view: function () { return ui.el('span', 'mx-drill-count', ''); }
    };
  }

  // 기준 키의 우리말 이름
  function critLabel(crit) {
    var list = CORE.CRITERIA || [];
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].key === crit) return list[i].label;
    }
    return '색깔';
  }

  // ClassifyCore의 { criterion, key } 표지를 ClassifyDraw의 { type, value } 형식으로 맞춤
  function normSwatch(sw) {
    if (sw && typeof sw === 'object' && sw.criterion && sw.key !== undefined) {
      return { type: sw.criterion, value: sw.key };
    }
    return sw;
  }

  function normBaskets(groups) {
    var out = [];
    for (var i = 0; i < groups.length; i += 1) {
      var g = groups[i] || {};
      out.push({ label: g.label, swatch: normSwatch(g.swatch), items: g.items });
    }
    return out;
  }

  function normValues(values) {
    var out = [];
    for (var i = 0; i < values.length; i += 1) {
      var v = values[i] || {};
      out.push({ key: v.key, label: v.label, swatch: normSwatch(v.swatch) });
    }
    return out;
  }

  var LADDER1 = {
    title: '🪜 같은 것끼리',
    body: '1학년 때 같은 모양끼리 모았어요.',
    question: {
      question: '사과, 사과, 바나나 중 사과는 몇 개?',
      choices: ['2개', '3개', '1개'],
      answer: 0,
      explain: '사과만 하나씩 세면 ' + J('2개', 'ieyo') + '.'
    }
  };

  var LADDER3 = {
    title: '🪜 하나씩 짚으며 세기',
    body: '센 것에 ✓ 표시를 하면 두 번 세지 않아요.',
    question: {
      question: '단추 다섯 개를 하나씩 세면?',
      choices: ['5개', '4개', '6개'],
      answer: 0,
      explain: '하나씩 빠뜨리지 않고 세면 ' + J('5개', 'ieyo') + '.'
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

  // 문장 보기(criterion-ok)만 세로 1열, 수·이름 보기는 가로 3칸
  function needsColumn(p) {
    return Boolean(p && p.kind === 'criterion-ok');
  }

  // 문제에 붙은 그림 도우미 추가 (board 먼저 → baskets → newItem → table → cards)
  function appendVisual(box, ui, p) {
    if (p.board) {
      box.appendChild(DRAW.board(p.board, { cols: 4, checkable: true }));
    }
    if (p.baskets) {
      box.appendChild(DRAW.baskets(normBaskets(p.baskets), { hideLabels: Boolean(p.hideLabels) }));
    }
    if (p.newItem) {
      var wrap = ui.el('div', 'cl-new-item');
      wrap.appendChild(ui.el('span', 'cl-new-label', '새 단추'));
      wrap.appendChild(DRAW.token(p.newItem, { size: 52 }));
      box.appendChild(wrap);
    }
    if (p.table) {
      box.appendChild(TG.table(p.table));
    }
    if (p.cards) {
      box.appendChild(TG.cards(p.cards, { cols: 4 }));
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
    var cfg = {
      question: o.question !== undefined ? o.question : p.question,
      speak: o.speak !== undefined ? o.speak : p.speak,
      answer: ans,
      wrongs: wrongs,
      hints: hints,
      hint: o.hint || '다시 생각해 봐요',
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
    };
    var order = o.order !== undefined ? o.order : p.order;
    if (order) cfg.order = order;
    return global.MathDrill.ask(ctx.ui, cfg);
  }

  // 일반 3지선다 (pick): fact → 그림 → 질문·보기
  function renderPick(ladder) {
    return function (ctx, box, p, next, extra, counter) {
      var ui = ctx.ui;
      var solved = false;
      if (p.fact) box.appendChild(ui.guide(p.fact));
      appendVisual(box, ui, p);
      box.appendChild(askWrap(ctx, p, extra, counter, function () {
        if (solved) return;
        solved = true;
        next();
      }, {
        ladder: ladder
      }));
    };
  }

  // 판 놀이 관 공통 틀 (1·3·4관)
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

  // 1관: 분류 기준
  var lab1 = buildLab(1, {
    title: '1관 분류 기준',
    icon: '🧐',
    sub: '누가 해도 같게',
    guide: '누가 나누어도 같은 기준을 찾아요.',
    steps: [
      '색깔이나 모양처럼 누가 해도 같은 기준을 골라요',
      '바구니마다 같은 점이 무엇인지 찾아봐요'
    ],
    whyTitle: '분류 기준 알기',
    whyBody: '느낌이 아니라 눈에 보이는 기준이어야 누가 해도 같아요.',
    renderProblem: renderPick(LADDER1)
  });

  // 2관: 🧺 바구니에 나누기 (관 전체가 놀이)
  var lab2 = {
    title: '2관 바구니에 나누기',
    icon: '🧺',
    sub: '정해진 기준',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var counter = makeCounter(ui);
      var card = ui.card('2관 바구니에 나누기');
      card.appendChild(ui.guide('단추를 보고 알맞은 바구니에 하나씩 넣어요.'));
      card.appendChild(global.MathDrill.algo(ui, [
        '위에 나온 단추의 기준을 잘 봐요',
        '알맞은 바구니 버튼을 눌러 넣어요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '정해진 기준으로 나누기', '한 가지 기준을 끝까지 지키며 나누면 깔끔하게 모여요.'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);

      var roundIdx = 0;
      var completed = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
      var hasNext = typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function';

      var statusEl = ui.el('div', 'mx-quiz-counter', '');
      var stageEl = ui.el('div', '');
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var nextRoundWrap = ui.el('div', 'mx-btn-row');
      nextRoundWrap.hidden = true;
      var counterWrap = ui.el('div', '');
      var nextWrap = ui.el('div', 'mx-btn-row');
      nextWrap.hidden = !(completed && hasNext);

      nextRoundWrap.appendChild(ui.button('다음 판 ▶', 'mx-btn primary', function () {
        startRound();
      }));
      if (hasNext) {
        nextWrap.appendChild(ui.button('다음 관 ▶', 'mx-btn primary', function () {
          ctx.goNext();
        }));
      }

      function startRound() {
        var crit = CORE.CRITERIA[roundIdx % CORE.CRITERIA.length].key;
        var r = CORE.makeSortRound(Math.random, crit);
        var tracker = makeTrack('sort-play');
        var done = false;

        statusEl.textContent = '🧺 ' + (roundIdx + 1) + '판';
        stageEl.replaceChildren();
        stageEl.appendChild(ui.guide(r.intro));
        ui.hint(hintEl, '');
        nextRoundWrap.hidden = true;

        var sp = DRAW.sortPlay(ui, {
          values: normValues(r.values),
          items: r.items,
          keyOf: function (item) {
            return CORE.keyOf(item, crit);
          },
          onWrong: function (_item, wrongKey) {
            tracker.wrong(wrongKey);
            var msg = CORE.hintFor('wrong-basket', { criterion: crit });
            ui.hint(hintEl, '💡 ' + msg);
            say(msg);
          },
          onDone: function () {
            if (done) return;
            done = true;
            praise(ctx);
            tracker.done();
            roundIdx += 1;
            counter.add();
            counter.add();
            counterWrap.replaceChildren(counter.view());

            var okMsg = '모두 알맞은 바구니에 넣었어요!';
            ui.hint(hintEl, '✨ ' + okMsg);
            say(okMsg);

            if (roundIdx >= 3) {
              var doneNow = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
              if (!completed && !doneNow && typeof ctx.complete === 'function') {
                completed = true;
                ctx.complete();
              } else {
                completed = true;
              }
              if (hasNext) nextWrap.hidden = false;
            }
            nextRoundWrap.hidden = false;
          }
        });

        stageEl.appendChild(sp.el);
        say(r.speak);
      }

      area.appendChild(statusEl);
      area.appendChild(stageEl);
      area.appendChild(hintEl);
      area.appendChild(nextRoundWrap);
      area.appendChild(counterWrap);
      area.appendChild(nextWrap);

      counterWrap.replaceChildren(counter.view());
      startRound();
    }
  };

  // 3관: 세어서 표로
  var lab3 = buildLab(3, {
    title: '3관 세어서 표로',
    icon: '🔢',
    sub: '빠뜨리지 않고',
    guide: '단추를 하나씩 짚으며 세고 표로 읽어요.',
    steps: [
      '센 단추를 눌러 ✓ 표시를 해요',
      '표의 빈칸과 전체 수를 차근차근 구해요'
    ],
    whyTitle: '표로 정리하기',
    whyBody: '표에 수를 적으면 몇 개인지 한눈에 알 수 있어요.',
    renderProblem: renderPick(LADDER3)
  });

  // 4관: 결과 말하기
  var lab4 = buildLab(4, {
    title: '4관 결과 말하기',
    icon: '💬',
    sub: '가장 많은 것',
    guide: '나눈 결과를 보고 많고 적음을 말해요.',
    steps: [
      '가장 많은 것과 적은 것을 찾아요',
      '두 바구니의 차이와 더 준비할 것을 알아봐요'
    ],
    whyTitle: '나눈 결과 읽기',
    whyBody: '나누어 놓으면 무엇이 많고 얼마나 다른지 바로 알아요.',
    renderProblem: renderPick(null)
  });

  // 5관: 🎨 내 기준으로 (관 전체가 놀이)
  var lab5 = {
    title: '5관 🎨 내 기준으로',
    icon: '🎨',
    sub: '기준 바꾸기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var counter = makeCounter(ui);
      var card = ui.card('5관 🎨 내 기준으로');
      card.appendChild(ui.guide('내가 고른 기준으로 단추를 나누고 결과를 비교해요.'));
      card.appendChild(global.MathDrill.algo(ui, [
        '나눌 기준을 골라 바구니에 넣어요',
        '다른 기준으로도 나누어 결과를 비교해요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '기준 바꾸기', '같은 단추라도 기준이 바뀌면 나눈 결과가 달라요.'));
      var area = ui.el('div', 'tw-area');
      card.appendChild(area);
      container.appendChild(card);

      var items = CORE.makeFreeSort(Math.random).items;
      var used = {};
      var results = [];
      var completed = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
      var hasNext = typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function';

      var compareEl = ui.el('div', '');
      compareEl.hidden = true;
      var stageEl = ui.el('div', '');
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var counterWrap = ui.el('div', '');
      var nextWrap = ui.el('div', 'mx-btn-row');
      nextWrap.hidden = !(completed && hasNext);

      if (hasNext) {
        nextWrap.appendChild(ui.button('다음 관 ▶', 'mx-btn primary', function () {
          ctx.goNext();
        }));
      }

      function remainingCriteria() {
        var out = [];
        for (var i = 0; i < CORE.CRITERIA.length; i += 1) {
          if (!used[CORE.CRITERIA[i].key]) out.push(CORE.CRITERIA[i]);
        }
        return out;
      }

      function makeValuesFor(crit) {
        var vals = CORE.ATTRS[crit] || [];
        var out = [];
        for (var i = 0; i < vals.length; i += 1) {
          out.push({ key: vals[i].key, label: vals[i].label, swatch: { type: crit, value: vals[i].key } });
        }
        return out;
      }

      function makeTableData(crit) {
        var vals = CORE.ATTRS[crit] || [];
        var counts = CORE.countBy(items, crit);
        var kinds = [];
        var values = [];
        for (var i = 0; i < vals.length; i += 1) {
          kinds.push({ label: vals[i].label });
          values.push(counts[vals[i].key]);
        }
        return {
          head: critLabel(crit),
          rowHead: '단추의 수',
          kinds: kinds,
          values: values,
          noTotal: true
        };
      }

      function renderCompare() {
        compareEl.replaceChildren();
        var grid = ui.el('div', 'cl-compare');
        // 지금 결과 표는 아래 문제 상자에 이미 있으니 앞선 결과만 위에 작게(같은 표가 두 번 보였음 — 화면 확인)
        for (var i = 0; i < results.length - 1; i += 1) {
          var cardBox = ui.el('div', 'cl-compare-card');
          cardBox.appendChild(ui.el('div', 'cl-compare-title', results[i].label + ' 기준'));
          cardBox.appendChild(TG.table(results[i].table));
          grid.appendChild(cardBox);
        }
        compareEl.appendChild(grid);
        compareEl.appendChild(ui.guide('같은 단추도 기준이 바뀌면 나눈 결과가 달라요'));
        compareEl.hidden = false;
      }

      function showFirstPicker() {
        compareEl.hidden = true;
        stageEl.replaceChildren();
        ui.hint(hintEl, '');
        stageEl.appendChild(DRAW.board(items, { cols: 4, checkable: false }));
        stageEl.appendChild(ui.guide('어떤 기준으로 나눌까요?'));
        stageEl.appendChild(DRAW.chips(remainingCriteria(), function (crit) {
          startSort(crit);
        }));
        say('어떤 기준으로 나눌까요?');
      }

      function showResultAsk(crit) {
        stageEl.replaceChildren();
        ui.hint(hintEl, '');

        var tblData = makeTableData(crit);
        var most = CORE.mostOf(items, crit);
        var counts = CORE.countBy(items, crit);
        var vals = CORE.ATTRS[crit] || [];
        var cands = [];
        for (var i = 0; i < vals.length; i += 1) {
          if (vals[i].key !== most.key) cands.push({ v: counts[vals[i].key], m: 'other-kind' });
        }
        cands.push({ v: most.n - 1, m: 'count-slip' });
        cands.push({ v: most.n + 1, m: 'count-slip' });

        var wrongs = toAskWrongs(CORE.numWrongs(most.n, cands, Math.random));
        var hints = buildHints(wrongs, { kind: 'free-sort', criterion: crit });
        var ansText = most.n + '개';
        var solved = false;

        stageEl.appendChild(TG.table(tblData));
        stageEl.appendChild(global.MathDrill.ask(ui, {
          question: '가장 많은 바구니에는 몇 개?',
          speak: CORE.speakText('가장 많은 바구니에는 몇 개?'),
          answer: ansText,
          wrongs: wrongs,
          hints: hints,
          hint: '표에서 가장 큰 수를 찾아요',
          explain: J(most.label, 'i') + ' ' + J(ansText, 'ro') + ' 가장 많으니 ' + J(ansText, 'ieyo') + '.',
          prefix: KEY,
          kind: 'free-sort',
          extra: false,
          column: false,
          say: say,
          sayHint: true,
          onSolved: function () {
            if (solved) return;
            solved = true;
            used[crit] = true;
            results.push({ crit: crit, label: critLabel(crit), table: tblData });
            counter.add();
            counter.add();
            counterWrap.replaceChildren(counter.view());

            var rem = remainingCriteria();
            if (results.length >= 2) {
              renderCompare();
              var doneNow = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
              if (!completed && !doneNow && typeof ctx.complete === 'function') {
                completed = true;
                ctx.complete();
              } else {
                completed = true;
              }
              if (hasNext) nextWrap.hidden = false;
              say('같은 단추도 기준이 바뀌면 나눈 결과가 달라요');
            }
            if (rem.length > 0) {
              var nextBox = ui.el('div', 'cl-free-next');
              nextBox.appendChild(ui.guide('다른 기준으로도 나눠 볼까요?'));
              nextBox.appendChild(DRAW.chips(rem, function (nextCrit) {
                startSort(nextCrit);
              }));
              stageEl.appendChild(nextBox);
              if (results.length < 2) say('다른 기준으로도 나눠 볼까요?');
            }
          }
        }));
      }

      function startSort(crit) {
        compareEl.hidden = true;
        stageEl.replaceChildren();
        ui.hint(hintEl, '');

        var intro = J(critLabel(crit), 'e') + ' 따라 나누어요';
        var tracker = makeTrack('free-sort');
        var done = false;

        stageEl.appendChild(ui.guide(intro));
        var sp = DRAW.sortPlay(ui, {
          values: makeValuesFor(crit),
          items: items,
          keyOf: function (item) {
            return CORE.keyOf(item, crit);
          },
          onWrong: function (_item, wrongKey) {
            tracker.wrong(wrongKey);
            var msg = CORE.hintFor('wrong-basket', { criterion: crit });
            ui.hint(hintEl, '💡 ' + msg);
            say(msg);
          },
          onDone: function () {
            if (done) return;
            done = true;
            praise(ctx);
            tracker.done();
            showResultAsk(crit);
          }
        });
        stageEl.appendChild(sp.el);
        say(intro);
      }

      area.appendChild(compareEl);
      area.appendChild(stageEl);
      area.appendChild(hintEl);
      area.appendChild(counterWrap);
      area.appendChild(nextWrap);

      counterWrap.replaceChildren(counter.view());
      showFirstPicker();
    }
  };

  // 6관: 🎯 분류 빙고
  var lab6 = {
    title: '6관 🎯 분류 빙고',
    icon: '🎯',
    sub: '9칸 빙고',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('6관 🎯 분류 빙고');
      card.appendChild(ui.guide('답을 판에 놓고, 들리는 문제의 답을 눌러요!'));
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
        title: '🎯 분류 빙고',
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
        grade: '2-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.ClassifyLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
