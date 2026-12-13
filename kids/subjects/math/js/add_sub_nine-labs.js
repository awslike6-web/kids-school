// 1-1 수학 「덧셈과 뺄셈」 탐험관 1~7관·퀴즈 배틀 (window.AddSubNineLabs) — docs/math_1-1_addsub_spec.md §4.
// 초안: 안티그래비티 Neon, 검토: Claude
(function (global) {
  'use strict';

  var KEY = 'as9';
  var UNIT = '3. 덧셈과 뺄셈';
  var CORE = global.AddSubNineCore;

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

  // 공용 에러리스 보기 질문 래퍼
  function askWrap(box, ctx, p, extra, counter, next, opt) {
    var o = opt || {};
    var cfg = {
      question: o.question !== undefined ? o.question : p.question,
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
    if (o.speak !== undefined) cfg.speak = o.speak;
    else if (p.speak !== undefined) cfg.speak = p.speak;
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

  // 5칸 줄 그림 묶음 생성
  function buildGrid(ui, emoji, count, tone) {
    var grid = ui.el('div', 'as9-grid');
    var cls = tone ? 'as9-item ' + tone : 'as9-item';
    for (var i = 0; i < count; i += 1) {
      grid.appendChild(ui.el('span', cls, emoji));
    }
    return grid;
  }

  // 두 접시 그림(0개면 빈 접시 표시)
  function renderTwoPlates(ui, emojiA, a, emojiB, b) {
    var plates = ui.el('div', 'as9-plates');
    var pA = ui.el('div', 'as9-plate');
    var pB = ui.el('div', 'as9-plate');
    if (a > 0) pA.appendChild(buildGrid(ui, emojiA, a, 'is-a'));
    else pA.appendChild(ui.el('p', 'as9-empty', '빈 접시'));
    if (b > 0) pB.appendChild(buildGrid(ui, emojiB, b, 'is-b'));
    else pB.appendChild(ui.el('p', 'as9-empty', '빈 접시'));
    plates.appendChild(pA);
    plates.appendChild(pB);
    return plates;
  }

  // n개 중 뒤 b개에 × 표(is-gone)
  function renderTakeGrid(ui, emoji, n, b) {
    var grid = ui.el('div', 'as9-grid');
    var keep = n - b;
    for (var i = 0; i < n; i += 1) {
      var cls = i >= keep ? 'as9-item is-a is-gone' : 'as9-item is-a';
      grid.appendChild(ui.el('span', cls, emoji));
    }
    return grid;
  }

  // 빈 칸이 맞히면 채워지는 모으기·가르기 트리 공통
  function renderTree(box, ui, mode, p, next, extra, counter, ctx) {
    var tree = ui.el('div', 'as9-tree');
    var top = ui.el('div', 'as9-tree-top');
    var bottom = ui.el('div', 'as9-tree-bottom');
    var blankCell = ui.el('span', 'as9-tree-cell is-blank', '□');
    var dots = ui.el('div', 'as9-dots');
    var i;

    if (mode === 'gather') {
      top.appendChild(ui.el('span', 'as9-tree-cell', String(p.a)));
      top.appendChild(ui.el('span', 'as9-tree-cell', String(p.b)));
      bottom.appendChild(blankCell);
      for (i = 0; i < p.a; i += 1) dots.appendChild(ui.el('span', 'as9-dot is-a'));
      for (i = 0; i < p.b; i += 1) dots.appendChild(ui.el('span', 'as9-dot is-b'));
    } else {
      top.appendChild(ui.el('span', 'as9-tree-cell', String(p.n)));
      bottom.appendChild(ui.el('span', 'as9-tree-cell', String(p.a)));
      bottom.appendChild(blankCell);
      for (i = 0; i < p.n; i += 1) {
        dots.appendChild(ui.el('span', i < p.a ? 'as9-dot is-a' : 'as9-dot is-rest'));
      }
    }

    tree.appendChild(top);
    tree.appendChild(ui.el('div', 'as9-tree-lines'));
    tree.appendChild(bottom);
    box.appendChild(tree);
    box.appendChild(dots);

    askWrap(box, ctx, p, extra, counter, next, {
      onSolved: function () {
        blankCell.textContent = p.answerText;
        blankCell.classList.remove('is-blank');
        blankCell.classList.add('is-filled');
        next();
      }
    });
  }

  // 1관: gather-basket 바구니에 모으기 조작
  function renderGatherBasket(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var intro = p.intro || '두 접시의 그림을 바구니에 모아 봐요';
    var gathered = false;

    box.appendChild(ui.guide(intro));
    say(p.introSpeak || intro);

    var plates = ui.el('div', 'as9-plates');
    var plateA = ui.el('div', 'as9-plate');
    var plateB = ui.el('div', 'as9-plate');
    plateA.appendChild(buildGrid(ui, p.fruit.emoji, p.a, 'is-a'));
    plateB.appendChild(buildGrid(ui, p.fruit.emoji, p.b, 'is-b'));
    plates.appendChild(plateA);
    plates.appendChild(plateB);
    box.appendChild(plates);

    var basket = ui.el('div', 'as9-basket');
    basket.appendChild(ui.el('p', 'as9-empty', '여기에 모여요'));
    box.appendChild(basket);

    var tapBtn = ui.button('🧺 바구니에 모으기', 'mx-btn primary as9-tap-btn', function () {
      if (gathered) return;
      gathered = true;
      tapBtn.disabled = true;
      plateA.classList.add('is-dim');
      plateB.classList.add('is-dim');
      basket.replaceChildren();
      var g = ui.el('div', 'as9-grid');
      var i;
      for (i = 0; i < p.a; i += 1) g.appendChild(ui.el('span', 'as9-item is-a', p.fruit.emoji));
      for (i = 0; i < p.b; i += 1) g.appendChild(ui.el('span', 'as9-item is-b', p.fruit.emoji));
      basket.appendChild(g);
      askWrap(box, ctx, p, extra, counter, next);
    });
    box.appendChild(tapBtn);
  }

  // 1관: 🧺 모으기
  var lab1 = makeLab(1, {
    title: '1관 모으기',
    icon: '🧺',
    sub: '두 수를 하나로 모으기',
    guide: '두 접시의 그림을 한 바구니에 모아 보고, 모은 수를 찾아요.',
    algo: ['두 쪽의 수를 한데 모아 하나로 만들어요', '점을 하나씩 세어 모은 수를 찾아요'],
    whyTitle: '모으기',
    whyBody: '두 수를 한데 모으면 하나의 큰 수가 돼요. 3과 2를 모으면 5가 돼요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'gather-basket') {
        renderGatherBasket(box, p, next, extra, counter, ctx);
        return;
      }
      if (p.kind === 'gather-tree') {
        renderTree(box, ui, 'gather', p, next, extra, counter, ctx);
        return;
      }
      box.appendChild(ui.el('div', 'as9-num-card', String(p.n)));
      askWrap(box, ctx, p, extra, counter, next, { column: true });
    }
  });

  // 2관: split-pocket 두 주머니에 가르기 조작
  function renderSplitPocket(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var intro = p.intro || '구슬을 왼쪽 주머니에 담아 봐요';
    var marble = (p.fruit && p.fruit.emoji) || p.emoji || '🔵';
    var moved = 0;
    var done = false;

    box.appendChild(ui.guide(intro));
    say(p.introSpeak || intro);

    var pool = ui.el('div', 'as9-grid');
    box.appendChild(pool);

    var pockets = ui.el('div', 'as9-pockets');
    var leftPocket = ui.el('div', 'as9-pocket');
    leftPocket.appendChild(ui.el('div', 'as9-pocket-label', '왼쪽 주머니'));
    var leftBody = ui.el('div', 'as9-grid');
    leftPocket.appendChild(leftBody);

    var rightPocket = ui.el('div', 'as9-pocket');
    rightPocket.appendChild(ui.el('div', 'as9-pocket-label', '오른쪽 주머니'));
    var rightBody = ui.el('div', 'as9-grid');
    rightPocket.appendChild(rightBody);

    pockets.appendChild(leftPocket);
    pockets.appendChild(rightPocket);
    box.appendChild(pockets);

    function draw() {
      var i;
      var rem = done ? 0 : (p.n - moved);
      pool.replaceChildren();
      for (i = 0; i < rem; i += 1) pool.appendChild(ui.el('span', 'as9-item', marble));

      leftBody.replaceChildren();
      if (moved === 0) {
        leftBody.appendChild(ui.el('p', 'as9-empty', '여기에 담아요'));
      } else {
        for (i = 0; i < moved; i += 1) leftBody.appendChild(ui.el('span', 'as9-item is-a', marble));
      }

      rightBody.replaceChildren();
      if (!done) {
        rightBody.appendChild(ui.el('p', 'as9-empty', '남은 구슬이 와요'));
      } else {
        for (i = 0; i < p.b; i += 1) rightBody.appendChild(ui.el('span', 'as9-item is-b', marble));
      }
    }

    var tapBtn = ui.button('👈 왼쪽 주머니에 담기', 'mx-btn primary as9-tap-btn', function () {
      if (done) return;
      moved += 1;
      if (moved >= p.a) {
        done = true;
        tapBtn.disabled = true;
        draw();
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      draw();
    });
    box.appendChild(tapBtn);
    draw();
  }

  // 2관: 👛 가르기
  var lab2 = makeLab(2, {
    title: '2관 가르기',
    icon: '👛',
    sub: '한 수를 두 수로 가르기',
    guide: '구슬을 두 주머니로 나누어 담아 보고, 알맞게 가른 수를 찾아요.',
    algo: ['전체를 두 쪽으로 나누어 가를 수 있어요', '한쪽 수를 세고 남은 쪽 수를 찾아요'],
    whyTitle: '가르기',
    whyBody: '한 수를 두 수로 나누면 여러 가지로 가를 수 있어요. 5는 2와 3으로 가를 수 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'split-pocket') {
        renderSplitPocket(box, p, next, extra, counter, ctx);
        return;
      }
      if (p.kind === 'split-tree') {
        renderTree(box, ui, 'split', p, next, extra, counter, ctx);
        return;
      }
      box.appendChild(ui.el('div', 'as9-num-card', String(p.n)));
      askWrap(box, ctx, p, extra, counter, next, { column: true });
    }
  });

  // 3관: add-join 하나씩 더 부르기 조작
  function renderAddJoin(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var emoji = (p.scene && p.scene.emoji) || '🐦';
    var btnLabel = (p.scene && p.scene.tap) || '하나 더 부르기';
    var added = 0;

    box.appendChild(ui.guide(p.intro));
    say(p.introSpeak || p.intro);

    var grid = buildGrid(ui, emoji, p.a, 'is-a');
    box.appendChild(grid);

    var tapBtn = ui.button(btnLabel, 'mx-btn primary as9-tap-btn', function () {
      if (added >= p.b) return;
      added += 1;
      grid.appendChild(ui.el('span', 'as9-item is-b', emoji));
      if (added >= p.b) {
        tapBtn.disabled = true;
        askWrap(box, ctx, p, extra, counter, next);
      }
    });
    box.appendChild(tapBtn);
  }

  // 3관: ➕ 덧셈
  var lab3 = makeLab(3, {
    title: '3관 덧셈',
    icon: '➕',
    sub: '늘어나기·합치기',
    guide: '늘어나는 그림을 보며 더하기를 익히고, 덧셈식과 답을 찾아요.',
    algo: ['두 수를 합칠 때 + 기호를 써요', '그림을 하나씩 세어 모두 몇 개인지 구해요'],
    whyTitle: '덧셈 알아보기',
    whyBody: '3에 2를 더하면 5가 돼요. 식으로 3 + 2 = 5라고 쓰고 3 더하기 2는 5와 같다고 읽어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'add-join') {
        renderAddJoin(box, p, next, extra, counter, ctx);
        return;
      }
      if (p.kind === 'add-eq') {
        box.appendChild(renderTwoPlates(ui, p.fruit.emoji, p.a, p.other.emoji, p.b));
        askWrap(box, ctx, p, extra, counter, next, { column: true });
        return;
      }
      var em = (p.fruit && p.fruit.emoji) || '🔴';
      box.appendChild(renderTwoPlates(ui, em, p.a, em, p.b));
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 4관: sub-take 뒤에서부터 하나씩 덜어 내기 조작
  function renderSubTake(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var emoji = (p.scene && p.scene.emoji) || '🎈';
    var btnLabel = (p.scene && p.scene.tap) || '하나 빼기';
    var items = [];
    var taken = 0;

    box.appendChild(ui.guide(p.intro));
    say(p.introSpeak || p.intro);

    var grid = ui.el('div', 'as9-grid');
    for (var i = 0; i < p.n; i += 1) {
      var sp = ui.el('span', 'as9-item is-a', emoji);
      items.push(sp);
      grid.appendChild(sp);
    }
    box.appendChild(grid);

    var tapBtn = ui.button(btnLabel, 'mx-btn primary as9-tap-btn', function () {
      if (taken >= p.b) return;
      var idx = p.n - 1 - taken;
      if (items[idx]) items[idx].classList.add('is-gone');
      taken += 1;
      if (taken >= p.b) {
        tapBtn.disabled = true;
        askWrap(box, ctx, p, extra, counter, next);
      }
    });
    box.appendChild(tapBtn);
  }

  // 4관: ➖ 뺄셈
  var lab4 = makeLab(4, {
    title: '4관 뺄셈',
    icon: '➖',
    sub: '덜어 내기·비교하기',
    guide: '덜어 내고 짝을 지어 보며 빼기와 뺄셈식을 익혀요.',
    algo: ['덜어 내거나 비교할 때 − 기호를 써요', '남은 개수나 짝이 없는 개수를 세어요'],
    whyTitle: '뺄셈 알아보기',
    whyBody: '6에서 2를 빼면 4가 남아요. 두 무리를 하나씩 짝 지어 몇 개 더 많은지 찾을 때도 빼기를 써요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      var i;
      if (p.kind === 'sub-take') {
        renderSubTake(box, p, next, extra, counter, ctx);
        return;
      }
      if (p.kind === 'sub-eq') {
        box.appendChild(renderTakeGrid(ui, p.fruit.emoji, p.n, p.b));
        askWrap(box, ctx, p, extra, counter, next, { column: true });
        return;
      }
      var board = ui.el('div', 'as9-cmp-board');
      board.appendChild(ui.el('div', 'as9-cmp-name', p.fruit.name));
      var r1 = ui.el('div', 'as9-cmp-row');
      for (i = 0; i < p.a; i += 1) r1.appendChild(ui.el('span', 'as9-cmp-cell', p.fruit.emoji));
      board.appendChild(r1);
      board.appendChild(ui.el('div', 'as9-cmp-name', p.other.name));
      var r2 = ui.el('div', 'as9-cmp-row');
      for (i = 0; i < p.b; i += 1) r2.appendChild(ui.el('span', 'as9-cmp-cell', p.other.emoji));
      board.appendChild(r2);
      box.appendChild(board);
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 5관: 🍽️ 0이 있는 계산
  var lab5 = makeLab(5, {
    title: '5관 0이 있는 계산',
    icon: '🍽️',
    sub: '0을 더하고 빼기',
    guide: '빈 접시를 보며 0을 더하거나 뺄 때의 답을 찾아요.',
    algo: ['0을 더하거나 빼면 원래 수 그대로예요', '같은 수끼리 모두 빼면 0이 돼요'],
    whyTitle: '0이 있는 계산',
    whyBody: '0은 아무것도 없는 거예요. 3 + 0은 3 그대로이고, 4 − 4처럼 모두 빼면 0이 돼요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      var ui = ctx.ui;
      if (p.kind === 'zero-add') {
        var emA = (p.fruit && p.fruit.emoji) || '🍪';
        box.appendChild(renderTwoPlates(ui, emA, p.a, emA, p.b));
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      if (p.kind === 'zero-sub') {
        var emS = (p.fruit && p.fruit.emoji) || '🍪';
        box.appendChild(renderTakeGrid(ui, emS, p.n, p.b));
        askWrap(box, ctx, p, extra, counter, next);
        return;
      }
      box.appendChild(ui.el('div', 'as9-num-card', '0'));
      askWrap(box, ctx, p, extra, counter, next, { column: true });
    }
  });

  // 이야기 글상자 + 그림 (늘고 주는 이야기는 처음 수만, 합치기·비교는 두 무리). 그림 상자를 돌려준다.
  function appendStoryView(box, ui, p) {
    box.appendChild(ui.el('p', 'as9-story', p.story));
    var pics = ui.el('div');
    for (var r = 0; r < p.pics.length; r += 1) {
      pics.appendChild(buildGrid(ui, p.pics[r].emoji, p.pics[r].n, r === 0 ? 'is-a' : 'is-b'));
    }
    box.appendChild(pics);
    return pics;
  }

  // 더하기·빼기를 고른 뒤 늘고 주는 이야기의 그림을 셀 수 있게 바꾼다 (더 온 것은 is-b, 없어진 것은 ×)
  function showStoryChange(ui, pics, p) {
    var emoji = p.pics[0].emoji;
    if (p.type === 'join') pics.appendChild(buildGrid(ui, emoji, p.b, 'is-b'));
    if (p.type === 'take') pics.replaceChildren(renderTakeGrid(ui, emoji, p.a, p.b));
  }

  // 6관: story-solve 1단계(더하기/빼기 고르기) → 2단계(식과 답)
  function renderStorySolve(box, p, next, extra, counter, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var tracker = makeTrack(p.kind);
    var picked = false;

    var pics = appendStoryView(box, ui, p);
    box.appendChild(ui.el('p', 'mx-question', p.opQuestion || '더할까요, 뺄까요?'));
    say(p.speak !== undefined ? p.speak : p.story);

    var opRow = ui.el('div', 'as9-op-row');
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;

    var plusBtn = ui.button('＋ 더하기', 'mx-btn', function () {
      handleOp('+', plusBtn, '더하기');
    });
    var minusBtn = ui.button('－ 빼기', 'mx-btn', function () {
      handleOp('−', minusBtn, '빼기');
    });

    function handleOp(op, btn, label) {
      if (picked || btn.disabled) return;
      var ok = op === '+' ? p.op === '+' : p.op !== '+';
      if (ok) {
        picked = true;
        plusBtn.disabled = true;
        minusBtn.disabled = true;
        btn.classList.add('is-correct');
        ui.hint(hintEl, '');
        showStoryChange(ui, pics, p);
        var qSpeak = CORE && typeof CORE.speakText === 'function'
          ? CORE.speakText(p.question)
          : p.question;
        askWrap(box, ctx, p, extra, counter, next, {
          question: p.question,
          speak: qSpeak
        });
        return;
      }
      btn.disabled = true;
      btn.classList.add('is-off');
      tracker.wrong(label);
      ctx.encourage();
      var h = (CORE.HINTS && CORE.HINTS['op-swap-' + p.type]) || '이야기를 다시 읽어 봐요';
      ui.hint(hintEl, '💡 ' + h);
      say(h);
    }

    opRow.appendChild(plusBtn);
    opRow.appendChild(minusBtn);
    box.appendChild(opRow);
    box.appendChild(hintEl);
  }

  // 6관: 🔍 더할까 뺄까
  var lab6 = makeLab(6, {
    title: '6관 더할까 뺄까',
    icon: '🔍',
    sub: '이야기에서 식 찾기',
    guide: '이야기를 잘 읽고 더할지 뺄지 고른 다음, 식과 답을 찾아요.',
    algo: ['늘어나거나 한데 모으면 더하기를 써요', '덜어 내거나 비교할 때는 빼기를 써요'],
    whyTitle: '더하기와 빼기 고르기',
    whyBody: '이야기 속 상황을 떠올려 보면 더해야 할지 빼야 할지 알 수 있어요.',
    renderProblem: function (box, p, next, extra, counter, ctx) {
      if (p.kind === 'story-solve') {
        renderStorySolve(box, p, next, extra, counter, ctx);
        return;
      }
      appendStoryView(box, ctx.ui, p);
      if (p.kind === 'story-eq') {
        askWrap(box, ctx, p, extra, counter, next, { column: true });
        return;
      }
      askWrap(box, ctx, p, extra, counter, next);
    }
  });

  // 7관: 🎯 셈 빙고
  var lab7 = {
    title: '7관 셈 빙고',
    icon: '🎯',
    sub: '섞어 풀기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('7관 셈 빙고');
      card.appendChild(ui.guide('숫자를 판에 놓고, 들리는 셈의 답을 눌러요!'));
      card.appendChild(global.MathDrill.algo(ui, [
        '숫자 1부터 9를 빈 칸에 놓아요',
        '들리는 문제를 풀고 알맞은 숫자를 눌러요'
      ]));
      card.appendChild(global.MathDrill.why(ui, '셈 빙고 놀이', '모으기, 가르기, 덧셈, 뺄셈을 섞어 풀면 9까지의 셈이 익숙해져요.'));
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
        title: '🎯 셈 빙고',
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

  global.AddSubNineLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
