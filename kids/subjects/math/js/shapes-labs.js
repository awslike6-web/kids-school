// 1-1 수학 「여러 가지 모양 탐험관」 1~6관·퀴즈 배틀 (window.ShapesLabs) — docs/math_1-1_shapes_spec.md
(function (global) {
  'use strict';

  var KEY = 'shape11';
  var CORE = global.ShapesCore;
  var DRAW = global.ShapesDraw;

  function noop() {}

  function sayFor(ctx) {
    return function (text) { ctx.say(CORE.speakText(text)); };
  }

  // 옛 화면과 같은 기록 열쇠(s:shape-quiz:번호, s:shape-ws-테마:단계). 공용 MathDrill.track은 g:로 적어서 따로 둔다
  function tracker(id, part) {
    var log = global.LearningLog;
    var key = log && log.keyFor && log.question ? log.keyFor('s', id, part) : null;
    return key ? log.question({ subject: '수학', key: key }) : { wrong: noop, hint: noop, done: noop, skip: noop };
  }

  // 세 모양 고르기 (1관 연습·4관 조립)
  function askKind(ctx, o) {
    var say = sayFor(ctx);
    say(o.question);
    return ctx.ui.choiceQuestion({
      question: o.question,
      choices: CORE.KINDS.map(function (k) { return CORE.NAMES[k]; }),
      answer: CORE.KINDS.indexOf(o.answer),
      column: true,
      hint: function (i) { return CORE.HINTS[CORE.KINDS[i]]; },
      sayHint: say,
      explain: o.explain,
      onWrong: function (text) { o.track.wrong(text); },
      onHelp: function () { o.track.hint(); },
      onSolved: function () { o.track.done(); o.onSolved(); }
    });
  }

  // 하나만 켜지는 단추 줄. items: [{ id, label }]
  function pickRow(ui, items, first, onPick) {
    var row = ui.el('div', 'sh-pick-row');
    var btns = {};
    function mark(id) {
      Object.keys(btns).forEach(function (k) { btns[k].setAttribute('aria-pressed', k === id ? 'true' : 'false'); });
    }
    items.forEach(function (it) {
      btns[it.id] = ui.button(it.label, 'mx-btn', function () { mark(it.id); onPick(it.id); });
      row.appendChild(btns[it.id]);
    });
    mark(first);
    return { el: row, mark: mark };
  }

  function talkLine(ui, text) {
    var el = ui.el('p', 'sh-talk', text);
    el.setAttribute('aria-live', 'polite');
    return el;
  }

  // 서로 다른 것 세 개를 모으면 관을 마친다
  function missions(ctx, label, doneText) {
    var ui = ctx.ui;
    var seen = {};
    var over = false;
    var box = ui.el('div', 'sh-mission');
    var count = ui.el('div', 'sh-count');
    box.appendChild(count);
    function show() { count.textContent = label + ' ' + Math.min(3, Object.keys(seen).length) + ' / 3'; }
    show();
    return {
      el: box,
      add: function (id) {
        seen[id] = true;
        show();
        if (over || Object.keys(seen).length < 3) return;
        over = true;
        ctx.complete();
        box.appendChild(ui.doneBadge(doneText));
        if (ctx.hasNext()) box.appendChild(ui.button('다음 관 ▶', 'mx-btn sh-wide', function () { ctx.goNext(); }));
      }
    };
  }

  function canvas(ui, cls, w, h, label) {
    var c = ui.el('canvas', cls);
    c.width = w;
    c.height = h;
    c.setAttribute('role', 'img');
    c.setAttribute('aria-label', label);
    return c;
  }

  // 그림이 화면에 남아 있는 동안만 움직인다. step(지난 초) → 계속할지
  function animate(node, step) {
    var start = null;
    var id = 0;
    function tick(now) {
      if (!node.isConnected || node.offsetParent === null) return;
      if (start === null) start = now;
      if (step((now - start) / 1000) !== false) id = global.requestAnimationFrame(tick);
    }
    id = global.requestAnimationFrame(tick);
    return function () { global.cancelAnimationFrame(id); };
  }

  function calmMotion() {
    return Boolean(global.matchMedia && global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  // 1관 살펴보기: 손가락으로 돌려 보는 입체
  function renderViewer(box, ctx) {
    var ui = ctx.ui;
    var say = sayFor(ctx);
    var kind = 'box';
    var stop = null;
    var last = null;
    var cv = canvas(ui, 'sh-solid', 360, 290, '손가락으로 돌려 보는 모양');
    var view = DRAW.solid(cv);
    var talk = talkLine(ui, CORE.VIEW.box.intro);

    function tell(part) {
      view.set({ shape: kind, mark: part === 'intro' ? null : part });
      talk.textContent = CORE.VIEW[kind][part];
      say(CORE.VIEW[kind][part]);
    }
    function rest() { if (stop) stop(); stop = null; }

    cv.addEventListener('pointerdown', function (ev) {
      rest();
      last = { x: ev.clientX, y: ev.clientY };
      cv.setPointerCapture(ev.pointerId);
    });
    cv.addEventListener('pointermove', function (ev) {
      if (!last) return;
      view.turn((ev.clientX - last.x) * 0.012, (ev.clientY - last.y) * 0.012);
      last = { x: ev.clientX, y: ev.clientY };
    });
    ['pointerup', 'pointercancel'].forEach(function (t) { cv.addEventListener(t, function () { last = null; }); });

    box.appendChild(pickRow(ui, CORE.KINDS.map(function (k) { return { id: k, label: CORE.ICONS[k] + ' ' + CORE.NAMES[k].replace(' 모양', '') }; }), kind, function (k) {
      kind = k;
      tell('intro');
    }).el);
    box.appendChild(cv);
    var row = ui.el('div', 'sh-pick-row is-two');
    [['평평한 면', 'flat'], ['둥근 면', 'round'], ['뾰족한 곳', 'point']].forEach(function (f) {
      row.appendChild(ui.button(f[0] + ' 찾기', 'mx-btn', function () { tell(f[1]); }));
    });
    row.appendChild(ui.button('저절로 돌리기', 'mx-btn', function () {
      if (stop) { rest(); return; }
      var before = 0;
      stop = animate(cv, function (t) { view.turn((t - before) * 1.2, 0); before = t; });
    }));
    box.appendChild(row);
    box.appendChild(talk);
    view.set({ shape: kind });
  }

  // 1관: 📦 모양 살펴보기 + 물건 모양 고르기
  var lab1 = {
    title: '1관 모양 살펴보기',
    icon: '📦',
    sub: '상자·기둥·공',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var card = ui.card('1관 모양 살펴보기');
      card.appendChild(ui.guide('모양을 돌려 보고, 물건이 어떤 모양인지 골라요.'));
      card.appendChild(global.MathDrill.algo(ui, ['평평한 면이 있는지 찾아요', '둥근 면이 있는지 찾아요']));
      card.appendChild(global.MathDrill.peek(ctx, '📦 모양 돌려 보기', renderViewer));
      var area = ui.el('div');
      card.appendChild(area);
      container.appendChild(card);
      global.MathDrill.rounds(area, ctx, {
        counterKey: KEY,
        perReward: 6,
        nextButton: true,
        makeRound: function () { return CORE.makeRound(Math.random); },
        makeAgain: function (p, used, entry) {
          var q = global.MathDrill.sameKind(function () { return CORE.makeRound(Math.random); }, entry, used);
          if (q) q.again = true;
          return q;
        },
        renderProblem: function (box, p, next, extra, counter) {
          box.appendChild(ui.el('div', 'sh-item', p.emoji));
          box.appendChild(askKind(ctx, {
            question: p.question, answer: p.kind, explain: p.explain,
            track: tracker('shape-quiz', p.no + (p.again ? '~2' : '')),
            onSolved: function () { if (extra) counter.add(); next(); }
          }));
        }
      });
    }
  };

  // 2관: 🛝 미끄럼틀
  var lab2 = {
    title: '2관 미끄럼틀',
    icon: '🛝',
    sub: '구를까, 미끄러질까',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var id = 'box';
      var stop = null;
      var card = ui.card('2관 미끄럼틀');
      var cv = canvas(ui, 'sh-slide', 800, 320, '미끄럼틀');
      var scene = DRAW.slide(cv);
      var start = '모양을 고르고 출발을 눌러요. 구를까요, 미끄러질까요?';
      var talk = talkLine(ui, start);
      var m = missions(ctx, '내려 보낸 모양', '세 가지를 내려 보냈어요!');

      function reset() {
        if (stop) stop();
        stop = null;
        go.disabled = false;
        talk.textContent = start;
        scene.draw(id, CORE.slideAt(id, 0));
      }
      function arrive() {
        var s = CORE.slideOf(id);
        stop = null;
        go.disabled = false;
        scene.draw(id, CORE.slideAt(id, CORE.SLIDE_END));
        talk.textContent = s.icon + ' ' + s.name + ': ' + s.result;
        say(s.name + '. ' + s.result);
        m.add(id);
      }
      var go = ui.button('🚀 준비, 출발!', 'mx-btn primary', function () {
        go.disabled = true;
        talk.textContent = CORE.slideOf(id).name + ', 출발!';
        if (calmMotion()) { arrive(); return; }
        stop = animate(cv, function (t) {
          if (t >= CORE.SLIDE_END) { arrive(); return false; }
          scene.draw(id, CORE.slideAt(id, t));
          return true;
        });
      });

      card.appendChild(ui.guide('모양을 하나씩 내려 보내고 무엇이 다른지 살펴봐요.'));
      card.appendChild(pickRow(ui, CORE.SLIDES.map(function (s) { return { id: s.id, label: s.icon + ' ' + s.name }; }), id, function (next) {
        id = next;
        reset();
      }).el);
      card.appendChild(cv);
      var row = ui.el('div', 'sh-pick-row');
      row.appendChild(go);
      row.appendChild(ui.button('다시 놓기', 'mx-btn', reset));
      card.appendChild(row);
      card.appendChild(talk);
      card.appendChild(m.el);
      container.appendChild(card);
      reset();
    }
  };

  // 3관: 🧱 탑 쌓기
  var lab3 = {
    title: '3관 탑 쌓기',
    icon: '🧱',
    sub: '튼튼한 탑',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var tower = CORE.FLOORS.map(function (f) { return f[0]; });
      var card = ui.card('3관 탑 쌓기');
      var stage = ui.el('div', 'sh-tower');
      var talk = talkLine(ui, '층마다 블록을 고르고 쌓기를 눌러요.');
      var m = missions(ctx, '튼튼한 탑', '서로 다른 튼튼한 탑을 세 개 쌓았어요!');

      function drawTower(weak) {
        stage.replaceChildren();
        for (var i = 2; i >= 0; i -= 1) {
          var falls = weak && i + 1 >= weak ? ' is-fall-' + (i + 1) : '';
          stage.appendChild(ui.el('div', 'sh-block is-' + tower[i] + falls, CORE.BLOCKS[tower[i]].name));
        }
        stage.appendChild(ui.el('div', 'sh-table'));
      }

      card.appendChild(ui.guide('서로 다른 튼튼한 탑을 세 개 쌓아 봐요. 무너져도 괜찮아요.'));
      card.appendChild(stage);
      ['3층', '2층', '1층'].forEach(function (name, n) {
        var i = 2 - n;
        var row = ui.el('div', 'sh-floor');
        row.appendChild(ui.el('span', 'sh-floor-name', name));
        row.appendChild(pickRow(ui, CORE.FLOORS[i].map(function (b) { return { id: b, label: CORE.BLOCKS[b].icon + ' ' + CORE.BLOCKS[b].name }; }), tower[i], function (b) {
          tower[i] = b;
          drawTower(0);
        }).el);
        card.appendChild(row);
      });
      card.appendChild(ui.button('🏗️ 탑 쌓기!', 'mx-btn primary sh-wide', function () {
        var weak = CORE.weakFloor(tower);
        drawTower(weak);
        var msg;
        if (weak) {
          msg = '와르르! ' + weak + '층의 둥근 면이 흔들려서 위에 쌓을 수 없어요. ' + weak + '층을 바꿔 볼까요?';
          ctx.encourage();
        } else {
          msg = '튼튼한 탑이에요! 평평한 면끼리 만나서 흔들리지 않아요.';
          ctx.praise();
          m.add(tower.join(','));
        }
        talk.textContent = msg;
        say(msg);
        stage.scrollIntoView({ block: 'nearest' });
      }));
      card.appendChild(talk);
      card.appendChild(m.el);
      container.appendChild(card);
      drawTower(0);
    }
  };

  // 4관: 🤖 조립 공방
  var lab4 = {
    title: '4관 조립 공방',
    icon: '🤖',
    sub: '로봇·자동차·성',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var work = CORE.WORKS[0];
      var step = 0;
      var track = null;
      var card = ui.card('4관 조립 공방');
      var svg = ui.svg('svg', { viewBox: '0 0 360 280', class: 'sh-plan', role: 'img', 'aria-label': '조립 설계도' });
      var ask = ui.el('div');
      var m = missions(ctx, '만든 작품', '작품 세 개를 모두 만들었어요!');
      var row = pickRow(ui, CORE.WORKS.map(function (w) { return { id: w.id, label: w.icon + ' ' + w.name }; }), work.id, function (id) {
        open(CORE.WORKS.filter(function (w) { return w.id === id; })[0]);
      });

      function open(next) {
        if (track) track.skip(); // 틀린 채 다른 작품으로 가면 그 단계는 틀린 채 끝남으로 남는다
        track = null;
        work = next;
        step = 0;
        row.mark(work.id);
        show();
      }

      function show() {
        svg.innerHTML = DRAW.workshop(work.id, step);
        ask.replaceChildren();
        if (step >= work.steps.length) {
          ask.appendChild(ui.el('p', 'sh-talk', '🎉 ' + work.done));
          sayFor(ctx)(work.done);
          var after = ui.el('div', 'sh-pick-row');
          after.appendChild(ui.button('다시 조립하기', 'mx-btn', function () { open(work); }));
          after.appendChild(ui.button('다음 작품 만들기 ▶', 'mx-btn primary', function () {
            open(CORE.WORKS[(CORE.WORKS.indexOf(work) + 1) % CORE.WORKS.length]);
          }));
          ask.appendChild(after);
          m.add(work.id);
          return;
        }
        var s = work.steps[step];
        track = tracker('shape-ws-' + work.id, step);
        ask.appendChild(ui.el('p', 'sh-tip', (step + 1) + ' / ' + work.steps.length + ' · ' + s.tip));
        ask.appendChild(askKind(ctx, {
          question: s.q, answer: s.part, track: track,
          explain: CORE.NAMES[s.part] + '이에요. 설계도에 철컥 붙여요!',
          onSolved: function () { track = null; step += 1; show(); }
        }));
      }

      card.appendChild(ui.guide('설계도를 보고 알맞은 모양 부품을 골라 작품 세 개를 만들어요.'));
      card.appendChild(row.el);
      card.appendChild(svg);
      card.appendChild(ask);
      card.appendChild(m.el);
      container.appendChild(card);
      show();
    }
  };

  // 평면 조각 하나 (도장 자국·꾸미기 조각). place(x, y, 각도)
  function piece(ui, face, color) {
    var g = ui.svg('g', { fill: color, class: 'sh-piece' });
    if (face === 'square') g.appendChild(ui.svg('rect', { x: -45, y: -45, width: 90, height: 90 }));
    else if (face === 'circle') g.appendChild(ui.svg('circle', { r: 45 }));
    else g.appendChild(ui.svg('path', { d: 'M0 -51 L51 42 L-51 42 Z' }));
    var it = { el: g, face: face, x: 0, y: 0, angle: 0 };
    it.place = function (x, y, angle) {
      var at = CORE.clamp(x, y);
      it.x = at.x;
      it.y = at.y;
      if (angle !== undefined) it.angle = angle % 360;
      g.setAttribute('transform', 'translate(' + it.x + ' ' + it.y + ') rotate(' + it.angle + ')');
    };
    return it;
  }

  function pointOn(svg, ev) {
    var p = svg.createSVGPoint();
    p.x = ev.clientX;
    p.y = ev.clientY;
    return p.matrixTransform(svg.getScreenCTM().inverse());
  }

  function colorPick(ui, label, value, onChange) {
    var wrap = ui.el('label', 'sh-color', label);
    var input = ui.el('input');
    input.type = 'color';
    input.value = value;
    if (onChange) input.addEventListener('input', onChange);
    wrap.appendChild(input);
    return { el: wrap, input: input };
  }

  // 입체에서 찍을 면만 잉크 색으로
  function solidPicture(id, color) {
    return {
      box: '<path d="M45 50 L85 25 L145 25 L105 50Z" fill="#e2e8f0"/><path d="M105 50 L145 25 L145 85 L105 110Z" fill="#94a3b8"/><rect x="45" y="50" width="60" height="60" fill="' + color + '"/>',
      cylinder: '<path d="M45 45V110 A45 18 0 0 0 135 110V45" fill="#cbd5e1"/><ellipse cx="90" cy="45" rx="45" ry="18" fill="' + color + '"/>',
      prism: '<path d="M80 40 L120 115 L160 95 L140 20Z" fill="#94a3b8"/><path d="M45 115 L80 40 L120 115Z" fill="' + color + '"/>'
    }[id];
  }

  // 5관: 🎨 입체 도장
  var lab5 = {
    title: '5관 입체 도장',
    icon: '🎨',
    sub: '면을 쾅 찍기',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var say = sayFor(ctx);
      var solid = CORE.STAMPS[0];
      var inked = false;
      var count = 0;
      var card = ui.card('5관 입체 도장');
      var show = ui.svg('svg', { viewBox: '30 10 140 125', class: 'sh-stamp-solid', role: 'img', 'aria-label': '찍을 면을 색칠한 입체' });
      var paper = ui.svg('svg', { viewBox: '0 0 600 360', class: 'sh-paper', role: 'img', 'aria-label': '도장을 찍는 도화지' });
      var talk = talkLine(ui, '');
      var m = missions(ctx, '찍어 본 모양', '세 가지를 모두 찍어 봤어요!');
      var color = colorPick(ui, '잉크 색', '#ec4899', ready);

      function tell(text) { talk.textContent = text; }
      function ready() {
        inked = false;
        show.innerHTML = solidPicture(solid.id, color.input.value);
        tell('색칠된 면을 찍으면 어떤 모양일까요? 먼저 잉크를 묻혀요.');
      }
      function stamp(at) {
        if (!inked) { tell('먼저 잉크를 묻혀 주세요.'); say('먼저 잉크를 묻혀 주세요.'); return; }
        if (count >= CORE.MAX_PIECES) { tell('도화지가 가득 찼어요. 도화지를 비우고 찍어 봐요.'); return; }
        var it = piece(ui, solid.face, color.input.value);
        it.place(at.x, at.y, 0);
        paper.appendChild(it.el);
        count += 1;
        inked = false;
        var msg = ui.josa(CORE.FACES[solid.face].name, 'i') + ' 찍혔어요! ' + solid.name + '의 평평한 면 모양이에요.';
        tell(msg);
        say(msg);
        ctx.praise();
        m.add(solid.id);
      }

      paper.addEventListener('click', function (ev) { stamp(pointOn(paper, ev)); });
      card.appendChild(ui.guide('상자와 기둥의 평평한 면에 잉크를 묻혀 도화지에 찍어 봐요.'));
      card.appendChild(pickRow(ui, CORE.STAMPS.map(function (s) { return { id: s.id, label: s.name }; }), solid.id, function (id) {
        solid = CORE.STAMPS.filter(function (s) { return s.id === id; })[0];
        ready();
      }).el);
      var top = ui.el('div', 'sh-stamp-top');
      top.appendChild(show);
      var side = ui.el('div', 'sh-stamp-side');
      side.appendChild(color.el);
      side.appendChild(ui.button('잉크 묻히기', 'mx-btn primary', function () {
        inked = true;
        tell('잉크가 묻었어요! 도화지를 콕 눌러 찍어 봐요.');
      }));
      top.appendChild(side);
      card.appendChild(top);
      card.appendChild(talk);
      card.appendChild(paper);
      var row = ui.el('div', 'sh-pick-row');
      row.appendChild(ui.button('빈자리에 찍기', 'mx-btn', function () { stamp(CORE.spot(count)); }));
      row.appendChild(ui.button('도화지 비우기', 'mx-btn', function () { paper.replaceChildren(); count = 0; ready(); }));
      row.appendChild(ui.button('🔊 설명 듣기', 'mx-btn', function () { say(talk.textContent); }));
      card.appendChild(row);
      card.appendChild(m.el);
      container.appendChild(card);
      ready();
    }
  };

  var GUIDE_ART = {
    house: '<path d="M170 170L300 60L430 170Z M200 170V310H400V170 M270 310V240H330V310"/>',
    train: '<path d="M70 130H220V250H70Z M240 150H380V250H240Z M400 150H540V250H400Z"/><circle cx="110" cy="270" r="25"/><circle cx="180" cy="270" r="25"/><circle cx="280" cy="270" r="25"/><circle cx="340" cy="270" r="25"/><circle cx="440" cy="270" r="25"/><circle cx="500" cy="270" r="25"/>',
    butterfly: '<circle cx="230" cy="130" r="70"/><circle cx="370" cy="130" r="70"/><circle cx="240" cy="250" r="60"/><circle cx="360" cy="250" r="60"/><path d="M285 100H315V300H285Z"/>',
    free: ''
  };

  // 6관: 🦋 모양 꾸미기
  var lab6 = {
    title: '6관 모양 꾸미기',
    icon: '🦋',
    sub: '네모·세모·동그라미',
    render: function (container, ctx) {
      var ui = ctx.ui;
      var pieces = [];
      var chosen = null;
      var drag = null;
      var card = ui.card('6관 모양 꾸미기');
      var paper = ui.svg('svg', { viewBox: '0 0 600 360', class: 'sh-paper is-art', tabindex: '0', role: 'group', 'aria-label': '모양 꾸미기 도화지' });
      var back = ui.svg('g', { class: 'sh-guide' });
      var talk = talkLine(ui, '조각을 골라 붙이고, 손가락으로 끌어 옮겨요.');
      var m = missions(ctx, '써 본 모양', '네모·세모·동그라미를 모두 썼어요!');
      var color = colorPick(ui, '조각 색', '#38bdf8');

      function choose(it) {
        if (chosen) chosen.el.classList.remove('is-chosen');
        chosen = it;
        if (it) it.el.classList.add('is-chosen');
        rotate.disabled = !it;
        remove.disabled = !it;
      }
      function add(face) {
        if (pieces.length >= CORE.MAX_PIECES) { talk.textContent = '도화지가 가득 찼어요. 조각을 지우거나 새 도화지를 써요.'; return; }
        var it = piece(ui, face, color.input.value);
        it.place(220 + pieces.length % 5 * 40, 150 + pieces.length % 3 * 30, 0);
        it.el.addEventListener('pointerdown', function (ev) {
          ev.stopPropagation();
          choose(it);
          var p = pointOn(paper, ev);
          drag = { id: ev.pointerId, dx: p.x - it.x, dy: p.y - it.y };
          paper.setPointerCapture(ev.pointerId);
        });
        pieces.push(it);
        paper.appendChild(it.el);
        choose(it);
        talk.textContent = ui.josa(CORE.FACES[face].name, 'eul') + ' 붙였어요. 끌어서 옮기고 돌려 봐요.';
        m.add(face);
      }

      paper.addEventListener('pointerdown', function () { choose(null); });
      paper.addEventListener('pointermove', function (ev) {
        if (!drag || !chosen || ev.pointerId !== drag.id) return;
        var p = pointOn(paper, ev);
        chosen.place(p.x - drag.dx, p.y - drag.dy);
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) { paper.addEventListener(t, function () { drag = null; }); });
      paper.addEventListener('keydown', function (ev) {
        var d = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] }[ev.key];
        if (!chosen || !d) return;
        ev.preventDefault();
        chosen.place(chosen.x + d[0], chosen.y + d[1]);
      });

      var rotate = ui.button('↻ 돌리기', 'mx-btn', function () { if (chosen) chosen.place(chosen.x, chosen.y, chosen.angle + 45); });
      var remove = ui.button('지우기', 'mx-btn', function () {
        if (!chosen) return;
        paper.removeChild(chosen.el);
        pieces.splice(pieces.indexOf(chosen), 1);
        choose(null);
      });

      card.appendChild(ui.guide('네모, 세모, 동그라미를 모아 나만의 작품을 꾸며요.'));
      card.appendChild(pickRow(ui, CORE.GUIDES.map(function (g) { return { id: g[0], label: g[1] }; }), 'house', function (id) { back.innerHTML = GUIDE_ART[id]; }).el);
      var adds = ui.el('div', 'sh-pick-row');
      ['square', 'triangle', 'circle'].forEach(function (f) {
        adds.appendChild(ui.button(CORE.FACES[f].icon + ' ' + CORE.FACES[f].name, 'mx-btn', function () { add(f); }));
      });
      card.appendChild(adds);
      card.appendChild(color.el);
      card.appendChild(paper);
      var row = ui.el('div', 'sh-pick-row');
      row.appendChild(rotate);
      row.appendChild(remove);
      row.appendChild(ui.button('새 도화지', 'mx-btn', function () {
        pieces = [];
        choose(null);
        paper.replaceChildren(back);
      }));
      card.appendChild(row);
      card.appendChild(talk);
      card.appendChild(m.el);
      container.appendChild(card);
      back.innerHTML = GUIDE_ART.house;
      paper.appendChild(back);
      choose(null);
    }
  };

  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      wishBox: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6],
      quiz: global.MathExplorerQuiz.create({
        grade: '1-1',
        unit: '2. 여러 가지 모양',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 들어 보고 골라 볼까요?',
        sayQuestion: true,
        speakText: CORE.speakText
      })
    });
  }

  global.ShapesLabs = { mount: mount };
  if (global.document && global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', mount);
  else mount();
})(typeof window !== 'undefined' ? window : globalThis);
