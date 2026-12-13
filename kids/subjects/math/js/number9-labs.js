// 1-1 수학 「9까지의 수」 탐험관 1~7관·퀴즈 배틀 (window.NineLabs) — docs/math_1-1_number9_spec.md §4.
// 초안: 안티그래비티 Neon, 검토: Claude
(function (global) {
  'use strict';

  var KEY = 'n9';
  var UNIT = '1. 9까지의 수';
  var CORE = global.NineCore;

  // CORE.speakText로 정제해 자연스럽게 읽기
  function sayFor(ctx) {
    return function (text) {
      if (ctx && typeof ctx.say === 'function' && text) {
        var clean = CORE && typeof CORE.speakText === 'function'
          ? CORE.speakText(String(text))
          : String(text);
        if (clean) ctx.say(clean);
      }
    };
  }

  // 오답 목록({ text, mistake })을 MathDrill.ask용 배열로 변환
  function toTokens(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      out.push({ token: list[i].text, mistake: list[i].mistake });
    }
    return out;
  }

  // 문항 기록기 생성
  function makeTrack(kind) {
    if (global.MathDrill && typeof global.MathDrill.track === 'function') {
      return global.MathDrill.track(KEY, kind);
    }
    return { wrong: function () {}, done: function () {} };
  }

  // 공용 에러리스 보기 질문 래퍼 (계단 없음)
  function askWrap(box, ctx, p, extra, counter, next, opt) {
    var o = opt || {};
    var cfg = {
      question: p.question,
      answer: p.answerText,
      wrongs: toTokens(CORE.wrongChoices(p, Math.random)),
      hints: CORE.HINTS,
      hint: '천천히 다시 살펴봐요.',
      explain: p.explain,
      prefix: KEY,
      kind: p.kind,
      extra: extra,
      counter: counter,
      say: sayFor(ctx),
      sayHint: true,
      column: Boolean(o.column),
      onSolved: o.onSolved || next
    };
    if (p.speak !== undefined) cfg.speak = p.speak;
    if (p.order) cfg.order = p.order;
    box.appendChild(global.MathDrill.ask(ctx.ui, cfg));
  }

  // 1~6관 공통 틀 생성
  function makeLab(num, spec) {
    return {
      title: spec.title,
      icon: spec.icon,
      sub: spec.sub,
      render: function (container, ctx) {
        var ui = ctx.ui;
        var card = ui.card(spec.title);
        card.appendChild(ui.guide(spec.guide));
        card.appendChild(global.MathDrill.algo(ui, spec.algo));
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
            spec.renderProblem(box, p, next, extra, counter, ctx);
          }
        });
      }
    };
  }

  // 5칸 세는 판 생성 (checkable이면 눌러 짚어 세기 가능)
  function buildCountGrid(ui, emojis, checkable) {
    var grid = ui.el('div', 'n9-count-grid');
    for (var i = 0; i < emojis.length; i += 1) {
      if (checkable) {
        (function (em) {
          var cell = ui.button(em, 'n9-count-item is-tap', function () {
            cell.classList.toggle('is-checked');
          });
          cell.setAttribute('aria-label', '짚어 세기');
          grid.appendChild(cell);
        })(emojis[i]);
      } else {
        grid.appendChild(ui.el('span', 'n9-count-item', emojis[i]));
      }
    }
    return grid;
  }

  // 1관: put-count 단추형 놀이
  function renderPutCount(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var tracker = makeTrack(p.kind);
    var count = 0;
    var solved = false;

    box.appendChild(ui.el('p', 'mx-question', p.question));
    say(p.speak !== undefined ? p.speak : p.question);

    var basket = ui.el('div', 'n9-basket');
    box.appendChild(basket);

    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    function drawBasket() {
      basket.replaceChildren();
      if (count === 0) {
        basket.appendChild(ui.el('p', 'n9-basket-empty', '여기에 담아 봐요'));
        return;
      }
      var list = [];
      for (var i = 0; i < count; i += 1) list.push(p.fruit.emoji);
      basket.appendChild(buildCountGrid(ui, list, false));
    }

    var ctrlRow = ui.el('div', 'n9-put-row');
    var addBtn = ui.button('＋ ' + p.fruit.emoji + ' ' + p.fruit.name, 'mx-btn n9-put-btn', function () {
      if (solved || count >= 9) return;
      count += 1;
      ui.hint(hintEl, '');
      drawBasket();
    });
    var subBtn = ui.button('－ 빼기', 'mx-btn n9-put-btn', function () {
      if (solved || count <= 0) return;
      count -= 1;
      ui.hint(hintEl, '');
      drawBasket();
    });
    var doneBtn = ui.button('다 담았어요', 'mx-btn primary n9-done-btn', function () {
      if (solved) return;
      if (count === p.n) {
        solved = true;
        addBtn.disabled = true;
        subBtn.disabled = true;
        doneBtn.disabled = true;
        tracker.done();
        ctx.praise();
        ui.hint(hintEl, '✨ ' + p.explain);
        if (extra && counter) counter.add();
        next();
        return;
      }
      var mistake = count < p.n ? 'too-few' : 'too-many';
      tracker.wrong(String(count));
      ctx.encourage();
      var h = (CORE.HINTS && CORE.HINTS[mistake]) || '개수를 다시 세어 봐요';
      ui.hint(hintEl, '💡 ' + h);
      say(h);
    });

    ctrlRow.appendChild(addBtn);
    ctrlRow.appendChild(subBtn);
    box.appendChild(ctrlRow);
    box.appendChild(doneBtn);
    box.appendChild(hintEl);
    drawBasket();
  }

  // 1관: 🍓 세어 보기
  var lab1 = makeLab(1, {
    title: '1관 세어 보기',
    icon: '🍓',
    sub: '하나씩 짚어 세기',
    guide: '과일을 하나씩 짚으며 세고, 알맞은 수만큼 담아 봐요.',
    algo: ['손가락으로 하나씩 짚으며 세어요', '5개씩 줄을 맞추면 한눈에 보여요'],
    whyTitle: '하나씩 짚어 세기',
    whyBody: '하나씩 짚으며 세면 빠뜨리거나 두 번 세지 않아요. 5개씩 놓으면 몇 개인지 금방 보여요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'put-count') {
        renderPutCount(box, p, next, extra, counter, ctx);
        return;
      }
      var emojis = [];
      var i;
      if (p.kind === 'count-picture') {
        for (i = 0; i < p.n; i += 1) emojis.push(p.fruit.emoji);
      } else {
        for (i = 0; i < p.items.length; i += 1) {
          var item = p.items[i];
          emojis.push(item.fruit ? item.fruit.emoji : item.emoji);
        }
      }
      box.appendChild(buildCountGrid(ui, emojis, true));
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 2관: 🗣️ 두 가지로 읽기
  var lab2 = makeLab(2, {
    title: '2관 두 가지로 읽기',
    icon: '🗣️',
    sub: '하나·일',
    guide: '수를 두 가지 말로 읽고, 들리는 수를 숫자로 찾아요.',
    algo: ['물건을 셀 때는 하나, 둘, 셋으로 읽어요', '날짜를 말할 때는 일, 이, 삼으로 읽어요'],
    whyTitle: '두 가지로 읽기',
    whyBody: '5는 다섯이라고도 읽고 오라고도 읽어요. 상황에 맞는 읽는 말을 익혀 봐요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      if (p.kind === 'listen-number') {
        box.appendChild(ui.button('🔊 다시 듣기', 'mx-btn n9-hear-btn', function () {
          say(p.reading);
        }));
      } else {
        box.appendChild(ui.el('div', 'n9-num-card', String(p.n)));
      }
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 3관: pick-order 단추형 놀이
  function renderPickOrder(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var tracker = makeTrack(p.kind);
    var solved = false;
    var btns = [];

    box.appendChild(ui.el('p', 'mx-question', p.question));
    say(p.speak !== undefined ? p.speak : p.question);

    var dirText = p.side === 'right' ? '⬅ 오른쪽부터 세어요' : '왼쪽부터 세어요 ➡';
    box.appendChild(ui.el('div', 'n9-dir-bar', dirText));

    var row = ui.el('div', 'n9-animal-row');
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    for (var i = 0; i < p.animals.length; i += 1) {
      (function (idx, animal) {
        var btn = ui.button(animal.emoji, 'n9-animal-btn', function () {
          if (solved || btn.disabled) return;
          if (idx === p.index) {
            solved = true;
            btn.classList.remove('mx-glow');
            btn.classList.add('is-correct');
            for (var k = 0; k < btns.length; k += 1) btns[k].disabled = true;
            tracker.done();
            ctx.praise();
            ui.hint(hintEl, '✨ ' + p.explain);
            if (extra && counter) counter.add();
            next();
            return;
          }
          btn.disabled = true;
          btn.classList.add('is-off');
          tracker.wrong(animal.name);
          ctx.encourage();
          var oppIdx = p.animals.length - 1 - p.index;
          var mistake = idx === oppIdx ? 'other-side' : 'order-slip';
          var h = (CORE.HINTS && CORE.HINTS[mistake]) || '첫째부터 짚어 봐요';
          ui.hint(hintEl, '💡 ' + h);
          say(h);
          if (btns[p.index]) btns[p.index].classList.add('mx-glow');
        });
        btn.setAttribute('aria-label', animal.name);
        btns.push(btn);
        row.appendChild(btn);
      })(i, p.animals[i]);
    }

    box.appendChild(row);
    box.appendChild(hintEl);
  }

  // 3관: 🏃 몇째
  var lab3 = makeLab(3, {
    title: '3관 몇째',
    icon: '🏃',
    sub: '순서를 나타내는 수',
    guide: '줄 선 동물이나 동그라미를 보고 몇째인지 찾아요.',
    algo: ['왼쪽인지 오른쪽인지 먼저 확인해요', '첫째, 둘째 차례대로 짚어 봐요'],
    whyTitle: '몇째와 몇 개',
    whyBody: '왼쪽에서 셋째는 그 한 자리만 뜻하고, 왼쪽부터 세 개는 세 개 모두를 뜻해요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var i;
      if (p.kind === 'pick-order') {
        renderPickOrder(box, p, next, extra, counter, ctx);
        return;
      }
      if (p.kind === 'which-order') {
        var dirText = p.side === 'right' ? '⬅ 오른쪽부터 세어요' : '왼쪽부터 세어요 ➡';
        box.appendChild(ui.el('div', 'n9-dir-bar', dirText));
        var row = ui.el('div', 'n9-animal-row');
        for (i = 0; i < p.animals.length; i += 1) {
          var cell = ui.el('div', i === p.index ? 'n9-animal-cell is-star' : 'n9-animal-cell');
          if (i === p.index) cell.appendChild(ui.el('span', 'n9-star', '⭐'));
          cell.appendChild(ui.el('span', 'n9-animal-em', p.animals[i].emoji));
          row.appendChild(cell);
        }
        box.appendChild(row);
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      // order-or-count: 동그라미 7개 줄
      var dotRow = ui.el('div', 'n9-dot-row');
      for (i = 0; i < p.total; i += 1) {
        var filled = p.mode === 'count' ? i < p.k : i === p.k - 1;
        dotRow.appendChild(ui.el('span', filled ? 'n9-dot is-filled' : 'n9-dot'));
      }
      box.appendChild(dotRow);
      askWrap(box, ctx, p, extra, counter, next, { column: true });
    }
  });

  // 4관: 🦘 수의 순서
  var lab4 = makeLab(4, {
    title: '4관 수의 순서',
    icon: '🦘',
    sub: '1만큼 더 큰 수·작은 수',
    guide: '이어진 수의 빈칸과 1만큼 더 큰 수, 더 작은 수를 찾아요.',
    algo: ['1만큼 더 큰 수는 바로 다음 수예요', '1만큼 더 작은 수는 바로 앞 수예요'],
    whyTitle: '수의 순서',
    whyBody: '1부터 9까지 차례대로 커져요. 앞수와 뒷수를 떠올리면 금방 찾을 수 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'fill-strip') {
        var strip = ui.el('div', 'n9-strip');
        var blankCell = null;
        for (var i = 0; i < p.strip.length; i += 1) {
          var isBlank = i === p.blankIndex;
          var cell = ui.el('span', isBlank ? 'n9-strip-cell is-blank' : 'n9-strip-cell', isBlank ? '□' : String(p.strip[i]));
          if (isBlank) blankCell = cell;
          strip.appendChild(cell);
        }
        box.appendChild(strip);
        askWrap(box, ctx, p, extra, counter, next, {
          onSolved: function () {
            if (blankCell) {
              blankCell.textContent = p.answerText;
              blankCell.classList.remove('is-blank');
              blankCell.classList.add('is-filled');
            }
            next();
          }
        });
        return;
      }
      box.appendChild(ui.el('div', 'n9-num-card', String(p.start)));
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 5관: eat-cookies 과자 먹기 후 질문
  function renderEatCookies(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var eaten = 0;
    var asked = false;
    var cookies = [];

    var intro = '과자를 ' + p.eat + '개 먹어 봐요';
    box.appendChild(ui.guide(intro));
    say(intro);

    var plate = ui.el('div', 'n9-cookie-plate');
    for (var i = 0; i < p.count; i += 1) {
      var c = ui.el('span', 'n9-cookie', '🍪');
      cookies.push(c);
      plate.appendChild(c);
    }
    box.appendChild(plate);

    var eatBtn = ui.button('🍪 하나 먹기', 'mx-btn primary n9-eat-btn', function () {
      if (eaten >= p.eat) return;
      cookies[eaten].classList.add('is-eaten');
      eaten += 1;
      if (eaten >= p.eat && !asked) {
        asked = true;
        eatBtn.disabled = true;
        eatBtn.textContent = '🍪 다 먹었어요!';
        askWrap(box, ctx, p, extra, counter, next);
      }
    });
    box.appendChild(eatBtn);
  }

  // 5관: 🍪 0 알아보기
  var lab5 = makeLab(5, {
    title: '5관 0 알아보기',
    icon: '🍪',
    sub: '아무것도 없는 것 0',
    guide: '아무것도 없는 것을 0이라고 해요. 접시와 수로 익혀 봐요.',
    algo: ['아무것도 없는 것은 0이에요', '1보다 1만큼 더 작은 수가 0이에요'],
    whyTitle: '0 알아보기',
    whyBody: '접시에 과자가 하나도 남지 않으면 0개예요. 0은 1 바로 앞에 있는 수예요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'eat-cookies') {
        renderEatCookies(box, p, next, extra, counter, ctx);
        return;
      }
      if (p.kind === 'zero-plate') {
        var row = ui.el('div', 'n9-plates');
        for (var i = 0; i < p.plates.length; i += 1) {
          var pl = p.plates[i];
          var card = ui.el('div', 'n9-plate n9-plate-' + pl.tone);
          card.appendChild(ui.el('div', 'n9-plate-label', pl.label));
          var items = ui.el('div', 'n9-plate-items');
          for (var j = 0; j < pl.n; j += 1) {
            items.appendChild(ui.el('span', 'n9-plate-cookie', '🍪'));
          }
          card.appendChild(items);
          row.appendChild(card);
        }
        box.appendChild(row);
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      box.appendChild(ui.el('div', 'n9-num-card', String(p.start)));
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 6관: 🐰 크기 비교
  var lab6 = makeLab(6, {
    title: '6관 크기 비교',
    icon: '🐰',
    sub: '하나씩 짝 지어 비교',
    guide: '하나씩 짝을 짓고, 더 큰 수와 더 작은 수를 찾아요.',
    algo: ['그림은 나란히 놓고 하나씩 짝 지어요', '수는 1부터 9 차례에서 뒤에 올수록 커요'],
    whyTitle: '크기 비교',
    whyBody: '하나씩 짝을 지어 남는 쪽이 더 많아요. 세 수를 비교할 때도 차례대로 살펴봐요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var i;
      if (p.kind === 'compare-picture') {
        var board = ui.el('div', 'n9-cmp-board');
        var r1 = ui.el('div', 'n9-cmp-row');
        for (i = 0; i < p.a; i += 1) r1.appendChild(ui.el('span', 'n9-cmp-cell', '🐰'));
        var r2 = ui.el('div', 'n9-cmp-row');
        for (i = 0; i < p.b; i += 1) r2.appendChild(ui.el('span', 'n9-cmp-cell', '🥕'));
        board.appendChild(r1);
        board.appendChild(r2);
        box.appendChild(board);
      } else if (p.kind === 'compare-number') {
        var pair = ui.el('div', 'n9-num-row');
        pair.appendChild(ui.el('div', 'n9-num-card', String(p.a)));
        pair.appendChild(ui.el('div', 'n9-num-card', String(p.b)));
        box.appendChild(pair);
      } else {
        var trio = ui.el('div', 'n9-num-row');
        for (i = 0; i < p.nums.length; i += 1) {
          trio.appendChild(ui.el('div', 'n9-num-card', String(p.nums[i])));
        }
        box.appendChild(trio);
      }
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 7관: 🎯 수 빙고
  var lab7 = {
    title: '7관 수 빙고',
    icon: '🎯',
    sub: '섞어 풀기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 수 빙고');
      card.appendChild(ui.guide('숫자를 판에 놓고, 들리는 문제의 답을 눌러요!'));
      card.appendChild(global.MathDrill.algo(ui, [
        '숫자 1부터 9를 빈 칸에 놓아요',
        '들리는 문제를 듣고 알맞은 숫자를 눌러요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '수 빙고 놀이', '읽는 말과 1만큼 더 큰 수, 더 작은 수를 섞어 풀면 9까지의 수가 익숙해져요.'));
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
        title: '🎯 수 빙고',
        makeBingo: function () { return CORE.makeBingo(Math.random); },
        prefix: KEY,
        counterKey: KEY,
        perReward: 6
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
        grade: '1-1',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.NineLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
