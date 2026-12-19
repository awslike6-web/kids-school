// 5-2 수학 5단원 직육면체와 정육면체: 1~4관 화면 + 누르기 문제의 틀 (CuboidLabsA)
// 1관 직육면체·정육면체 110~111·114~115쪽 · 2관 면·모서리·꼭짓점 110~111쪽 · 3관 평행·수직 112~113쪽 · 4관 겨냥도 116~117쪽
// 연습이 먼저, 예전 활동은 접힌 살펴보기 (docs/math_5-2_move_spec.md §12)
(function (global) {
  'use strict';

  var G = global.CuboidGeo;
  var W = global.CuboidDraw;
  var P = global.CuboidPractice;
  var practiceTab = global.MathPracticeTab.create(P).practiceTab;
  var QUIET = { wrong: function () {}, hint: function () {}, done: function () {} };

  // ───────── 누르기 문제의 틀 (§12-6): 바구니·모서리·칸을 눌러 답한다 ─────────
  // 첫 오답은 고른 것만 끄고 힌트, [도와줘요]나 다음 오답에 정답이 반짝이고 풀이. 누를 것이 정답만 남으면 첫 오답에 바로 풀이
  // o: { wrongs: 틀린 자리 수, paint(상태 { off, glow, fixed }, 고르기 함수) → 그림, hint, soft?(고른 것) → 틀린 것은 아닌 답에 할 말,
  //      picture?(), quiet: 살펴보기라서 기록하지 않음 }
  function tapStep(ctx, box, p, o, next) {
    var ui = ctx.ui;
    var D = global.MathDrill;
    var tracker = o.quiet ? QUIET : D.track(P.PREFIX, p.kind);
    var state = { off: {}, glow: null, fixed: false };
    box.appendChild(ui.el('p', 'mx-question', p.question));
    var holder = ui.el('div');
    box.appendChild(holder);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;
    var set = {
      hintEl: hintEl,
      wrongs: o.wrongs,
      solution: function () { return p.explain + (o.glowText || ''); },
      onSolution: function () {
        state.glow = p.answerText;
        tracker.hint();
        paint();
      }
    };
    var stage = D.hintStage(ui, set);
    box.appendChild(hintEl);
    box.appendChild(stage.btn);
    var later = ui.el('div', 'mx-later-pic');
    box.appendChild(later);

    function paint() { holder.replaceChildren(o.paint(state, pick)); }

    function pick(key) {
      if (state.fixed || state.off[key]) return;
      if (key === p.answerText) {
        state.fixed = true;
        state.glow = null;
        ctx.praise();
        stage.done();
        ui.hint(hintEl, '✨ ' + p.explain);
        tracker.done();
        paint();
        next();
        return;
      }
      state.off[key] = true;
      var soft = o.soft ? o.soft(key) : '';
      if (soft) {
        // 맞는 생각이라 틀렸다고 하지 않는다. 판 끝에 한 번 더 만나기만 한다
        set.wrongs -= 1;
        if (!o.quiet) D.missed();
        ui.hint(hintEl, soft);
        paint();
        return;
      }
      tracker.wrong(o.label ? o.label(key) : key);
      ctx.encourage();
      stage.wrong(o.hint);
      if (o.picture && !later.firstChild) later.appendChild(o.picture());
      paint();
    }

    paint();
  }

  function show(ui, p) { return p.show ? W.figure(ui, p.show) : null; }

  // 관 만들기: 문제 그림은 모두 자료(show·pic)에서 그린다
  function tab(o) {
    o.show = show;
    o.picture = function (ui, pic) { return W.figure(ui, pic); };
    return practiceTab(o);
  }

  function counted(next, extra, counter) {
    return function () {
      if (extra) counter.add();
      next();
    };
  }

  // ───────── 1관 바구니 ─────────

  var ZONES = [['직육면체', '📦 직육면체 바구니'], ['정육면체', '🎲 정육면체 바구니'], ['둘 다 아니에요', '🙅 둘 다 아니에요']];

  function sortStep(ctx, box, p, quiet, next) {
    var ui = ctx.ui;
    box.appendChild(W.figure(ui, p.show));
    tapStep(ctx, box, p, {
      wrongs: 2,
      quiet: quiet,
      hint: quiet ? '면의 모양을 하나씩 살펴봐요' : P.hintsOf(p)[p.wrongs[0].mistake],
      soft: function (key) {
        return p.answerText === '정육면체' && key === '직육면체' ? '👍 맞아요, 직육면체이기도 해요. 더 알맞은 바구니가 있을까요?' : '';
      },
      paint: function (state, pick) {
        var row = ui.el('div', 'mx-btn-row cc-zone-row');
        ZONES.forEach(function (z) {
          var b = ui.button(z[1], 'mx-btn', function () { pick(z[0]); });
          if (state.off[z[0]]) { b.disabled = true; b.classList.add('is-off'); }
          if (state.glow === z[0]) b.classList.add('mx-glow');
          if (state.fixed) {
            b.disabled = true;
            b.classList.add(z[0] === p.answerText ? 'is-correct' : 'is-off');
          }
          row.appendChild(b);
        });
        return row;
      }
    }, next);
  }

  var SHAPES = [
    ['납작한 상자', '직육면체', { type: 'solid', dims: [7, 3, 4], yaw: -30 }],
    ['키 큰 상자', '직육면체', { type: 'solid', dims: [4, 7, 3], yaw: -30 }],
    ['택배 상자', '직육면체', { type: 'solid', dims: [6, 4, 4], yaw: 30 }],
    ['주사위 모양', '정육면체', { type: 'solid', dims: [4, 4, 4], yaw: -30 }],
    ['큐브 모양', '정육면체', { type: 'solid', dims: [4, 4, 4], yaw: 30 }],
    ['삼각기둥', '둘 다 아니에요', { type: 'shape', shape: 'triPrism', yaw: -30 }],
    ['사각뿔', '둘 다 아니에요', { type: 'shape', shape: 'pyramid', yaw: -30 }],
    ['둥근기둥', '둘 다 아니에요', { type: 'shape', shape: 'cylinder', yaw: -30 }]
  ];

  // 살펴보기: 큰 바구니 안에 작은 바구니가 든 그림에 상자 8개 담기
  function basketPeek(box, ctx) {
    var ui = ctx.ui;
    var el = ui.el;
    var zones = {};
    function basket(cls, title, key) {
      var b = el('div', 'cc-basket ' + cls);
      b.appendChild(el('div', 'cc-basket-title', title));
      zones[key] = el('div', 'cc-basket-items');
      b.appendChild(zones[key]);
      return b;
    }
    box.appendChild(ui.guide('큰 바구니는 직육면체, 그 안의 작은 바구니는 정육면체예요. 둘 다 아니면 옆 바구니에 담아요.'));
    var stage = el('div', 'cc-sort-stage');
    box.appendChild(stage);
    var venn = el('div', 'cc-venn');
    var outer = basket('cc-basket-outer', '📦 직육면체 바구니', '직육면체');
    outer.appendChild(basket('cc-basket-inner', '🎲 정육면체 바구니', '정육면체'));
    venn.appendChild(outer);
    venn.appendChild(basket('cc-basket-side', '🙅 둘 다 아니에요', '둘 다 아니에요'));
    box.appendChild(venn);
    var list = ui.shuffle(SHAPES);
    var WHY = { 직육면체: '면이 모두 직사각형이에요.', 정육면체: '면 6개가 모두 똑같은 정사각형이에요.', '둘 다 아니에요': '직사각형이 아닌 면이 있어요.' };

    function run(i) {
      stage.replaceChildren();
      if (i >= list.length) {
        stage.appendChild(el('p', 'mx-note', '작은 바구니가 큰 바구니 안에 있지요? 그래서 정육면체도 직육면체예요.'));
        return;
      }
      var s = list[i];
      sortStep(ctx, stage, {
        question: (i + 1) + ' / ' + list.length + ' · ' + ui.josa(s[0], 'eun') + ' 어느 바구니에 담을까요?',
        answerText: s[1], explain: WHY[s[1]], show: s[2]
      }, true, function () {
        var chip = el('div', 'cc-chip');
        var pic = W.figure(ui, s[2]);
        pic.classList.add('cc-thumb');
        chip.appendChild(pic);
        chip.appendChild(el('span', 'cc-chip-name', s[0]));
        zones[s[1]].appendChild(chip);
        stage.appendChild(ui.button('다음 상자 ▶', 'mx-btn primary', function () { run(i + 1); }));
      });
    }
    run(0);
  }

  var tab1 = tab({
    num: 1,
    title: '1관 바구니 분류',
    icon: '🧺',
    sub: '직육면체·정육면체',
    say: '1관이에요. 상자를 알맞은 바구니에 담아 볼까요?',
    steps: ['면이 모두 직사각형인지 봐요', '그러면 직육면체예요', '면이 모두 정사각형이면 정육면체예요'],
    why: ['🧺 직육면체와 정육면체', '직사각형 6개로 둘러싸인 도형을 직육면체라고 해요. 정사각형 6개로 둘러싸인 도형은 정육면체예요. 정사각형도 직사각형이니까, 정육면체는 직육면체라고 할 수 있어요.'],
    peek: { label: '🔍 바구니에 담으며 살펴보기', render: basketPeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (p.kind.indexOf('so-') !== 0) return false;
      sortStep(ctx, box, p, false, counted(next, extra, counter));
      return true;
    }
  });

  // ───────── 2관 세어 보기 ─────────

  // 돌려 보는 상자: draw(yaw, pitch)를 부르는 버튼 세 개
  function turner(ui, draw) {
    var yaw = W.STD_YAW;
    var pitch = W.STD_PITCH;
    var row = ui.el('div', 'mx-btn-row cc-rotate-row');
    function add(text, change) {
      row.appendChild(ui.button(text, 'mx-btn', function () { change(); draw(yaw, pitch); }));
    }
    add('⟲ 왼쪽', function () { yaw -= 90; });
    add('⟳ 오른쪽', function () { yaw += 90; });
    add('↕ 뒤집기', function () { pitch = -pitch; });
    return row;
  }

  var MODES = [
    { id: 'face', label: '면', total: 6, desc: '선분으로 둘러싸인 부분' },
    { id: 'edge', label: '모서리', total: 12, desc: '면과 면이 만나는 선분' },
    { id: 'vertex', label: '꼭짓점', total: 8, desc: '모서리와 모서리가 만나는 점' }
  ];

  // 살펴보기: 상자를 돌려 가며 하나씩 눌러 센다
  function countPeek(box, ctx) {
    var ui = ctx.ui;
    var el = ui.el;
    var solid = G.cuboid(3, 2, 2);
    var mode = MODES[0];
    var found = { face: {}, edge: {}, vertex: {} };
    var last = [W.STD_YAW, W.STD_PITCH];
    var modeRow = el('div', 'mx-btn-row');
    var modeBtns = MODES.map(function (m) {
      var b = ui.button(m.label + ' 세기', 'mx-btn', function () { mode = m; draw(); });
      modeRow.appendChild(b);
      return b;
    });
    box.appendChild(modeRow);
    var status = el('p', 'mx-question');
    box.appendChild(status);
    var board = ui.board('0 0 300 230');
    box.appendChild(board.wrap);
    box.appendChild(turner(ui, function (yaw, pitch) { last = [yaw, pitch]; draw(); }));
    var note = el('p', 'mx-note');
    box.appendChild(note);

    function count(m) { return Object.keys(found[m.id]).length; }

    function tap(key) {
      if (found[mode.id][key]) return;
      found[mode.id][key] = count(mode) + 1;
      if (count(mode) === mode.total) {
        ctx.praise();
        ctx.say(ui.josa(mode.label, 'eun') + ' 모두 ' + mode.total + '개예요!');
      }
      draw();
    }

    function draw() {
      var n = count(mode);
      modeBtns.forEach(function (b, i) {
        b.classList.toggle('selected', MODES[i] === mode);
        b.textContent = MODES[i].label + ' 세기' + (count(MODES[i]) === MODES[i].total ? ' ✅' : '');
      });
      status.textContent = ui.josa(mode.label, 'eul') + ' 하나씩 눌러요 (' + mode.desc + ') · 찾은 ' + mode.label + ' ' + n + '개' + (n === mode.total ? ' — 모두 ' + n + '개!' : '');
      note.textContent = mode.id === 'face' ? '안 보이는 면은 상자를 돌리거나 뒤집어서 찾아요.' : '점선은 안 보이는 쪽에 있는 ' + ui.josa(mode.label, 'ieyo') + '. 점선도 눌러서 세요.';
      board.svg.replaceChildren();
      var v = W.drawSolid(board.svg, ui, solid, {
        yaw: last[0], pitch: last[1], scale: 44, ox: 150, oy: 112,
        faceClass: function (fi, visible) { return !visible ? '' : found.face[solid.faces[fi].id] ? 'cc-face cc-face-found' : 'cc-face'; },
        onFace: mode.id === 'face' ? function (fi) { tap(solid.faces[fi].id); } : null,
        edgeClass: function (e) { return found.edge[e.a + '-' + e.b] ? 'cc-edge-found' : ''; },
        onEdge: mode.id === 'edge' ? function (e) { tap(e.a + '-' + e.b); } : null,
        vertexClass: function (vi) { return mode.id !== 'vertex' ? '' : found.vertex[vi] ? 'cc-vertex cc-vertex-found' : 'cc-vertex'; },
        onVertex: mode.id === 'vertex' ? function (vi) { tap(String(vi)); } : null
      });
      solid.faces.forEach(function (f, fi) {
        if (!v.faceVisible[fi] || !found.face[f.id]) return;
        var cx = 0;
        var cy = 0;
        f.v.forEach(function (vi) { cx += v.points[vi][0] / 4; cy += v.points[vi][1] / 4; });
        ui.text(board.svg, cx, cy, String(found.face[f.id]), 'mx-label mx-label-lg mx-label-accent');
      });
    }
    draw();
  }

  var tab2 = tab({
    num: 2,
    title: '2관 세어 보기',
    icon: '🔢',
    sub: '면·모서리·꼭짓점',
    say: '2관이에요. 면, 모서리, 꼭짓점을 알아볼까요?',
    steps: ['면은 6개, 모서리는 12개, 꼭짓점은 8개예요', '길이가 같은 모서리는 4개씩 3묶음이에요', '모두 더하면 (가로 + 세로 + 높이) × 4예요'],
    why: ['🔢 면, 모서리, 꼭짓점', '직육면체에서 선분으로 둘러싸인 부분을 면, 면과 면이 만나는 선분을 모서리, 모서리와 모서리가 만나는 점을 꼭짓점이라고 해요. 정육면체도 면 6개, 모서리 12개, 꼭짓점 8개로 똑같아요.'],
    peek: { label: '🔍 상자를 돌려 가며 세어 보기', render: countPeek }
  });

  // ───────── 3관 평행·수직 ─────────

  // 살펴보기: 면을 고르면 평행한 면은 초록, 수직인 면은 주황
  function facePeek(box, ctx) {
    var ui = ctx.ui;
    var el = ui.el;
    var solid = G.cuboid(3, 2, 2);
    box.appendChild(ui.guide('면을 하나 고르면 평행한 면(초록)과 수직인 면(주황)이 보여요.'));
    var board = ui.board('0 0 300 230');
    box.appendChild(board.wrap);
    var info = el('p', 'mx-note');
    box.appendChild(info);
    var row = el('div', 'mx-btn-row cc-face-row');
    box.appendChild(row);

    function draw(chosen) {
      var par = chosen ? G.parallelFace(chosen) : null;
      var perp = chosen ? G.perpendicularFaces(chosen) : [];
      board.svg.replaceChildren();
      W.drawSolid(board.svg, ui, solid, {
        scale: 44, ox: 150, oy: 112, labels: G.LABELS,
        faceClass: function (fi, visible) {
          var id = solid.faces[fi].id;
          if (id === chosen) return 'cc-face-chosen';
          if (id === par) return 'cc-face-parallel';
          if (perp.indexOf(id) >= 0) return visible ? 'cc-face-perp' : '';
          return visible ? 'cc-face cc-face-soft' : '';
        }
      });
      info.textContent = chosen ? ui.josa('면 ' + G.FACE_NAMES[chosen], 'gwa') + ' 평행한 면: 면 ' + G.FACE_NAMES[par] + ' · 수직인 면: ' + perp.length + '개' : '어느 면이든 밑면이 될 수 있어요.';
    }
    G.FACES.forEach(function (f) {
      row.appendChild(ui.button('면 ' + G.FACE_NAMES[f.id] + ' (' + f.place + ')', 'mx-btn cc-face-btn', function () { draw(f.id); }));
    });
    draw(null);
  }

  var tab3 = tab({
    num: 3,
    title: '3관 평행·수직',
    icon: '📐',
    sub: '밑면·옆면',
    say: '3관이에요. 평행한 면과 수직인 면을 찾아볼까요?',
    steps: ['만나지 않는 두 면은 서로 평행해요', '평행한 두 면이 밑면, 나머지 4개가 옆면이에요', '평행한 두 면은 모양과 크기가 같아요'],
    why: ['📐 평행한 면, 밑면, 옆면', '계속 늘여도 만나지 않는 두 면은 서로 평행해요. 이 두 면을 밑면이라고 해요. 직육면체에는 평행한 면이 3쌍 있고, 어느 쌍이든 밑면이 될 수 있어요. 밑면과 수직인 면은 옆면이고, 한 밑면에 대한 옆면은 4개예요.'],
    peek: { label: '🔍 면을 골라 살펴보기', render: facePeek }
  });

  // ───────── 4관 겨냥도 ─────────

  // 살펴보기: 상자를 돌리면 점선이 되는 모서리가 바뀐다
  function turnPeek(box, ctx) {
    var ui = ctx.ui;
    var solid = G.cuboid(3, 2, 2);
    box.appendChild(ui.guide('상자를 돌려 봐요. 어느 모서리가 점선이 되는지 바뀌어요.'));
    var board = ui.board('0 0 300 230');
    box.appendChild(board.wrap);
    function draw(yaw, pitch) {
      board.svg.replaceChildren();
      W.drawSolid(board.svg, ui, solid, {
        yaw: yaw, pitch: pitch, scale: 44, ox: 150, oy: 112, labels: G.LABELS,
        vertexClass: function (vi, visible) { return visible ? '' : 'cc-vertex'; }
      });
    }
    box.appendChild(turner(ui, draw));
    box.appendChild(ui.el('p', 'mx-note', '어떻게 돌려도 점선은 늘 3개이고, 숨은 꼭짓점 하나에 모여요.'));
    draw(W.STD_YAW, W.STD_PITCH);
  }

  var tab4 = tab({
    num: 4,
    title: '4관 겨냥도',
    icon: '✏️',
    sub: '실선·점선',
    say: '4관이에요. 겨냥도에서 실선과 점선을 살펴볼까요?',
    steps: ['보이는 모서리 9개는 실선으로 그려요', '보이지 않는 모서리 3개는 점선으로 그려요', '점선 3개는 숨은 꼭짓점 하나에 모여요'],
    why: ['✏️ 직육면체의 겨냥도', '직육면체 모양을 잘 알 수 있도록 나타낸 그림을 겨냥도라고 해요. 겨냥도에서 보이는 모서리는 실선으로, 보이지 않는 모서리는 점선으로 그려요.'],
    peek: { label: '🔍 상자를 돌려 살펴보기', render: turnPeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (p.show.tap !== 'edge') return false;
      tapStep(ctx, box, p, {
        wrongs: 11,
        hint: P.tapHint(p),
        glowText: ' 반짝이는 모서리를 눌러 봐요.',
        paint: function (state, pick) { return W.figure(ctx.ui, p.show, { onPick: state.fixed ? null : pick, off: state.off, glow: state.glow, fixed: state.fixed }); }
      }, counted(next, extra, counter));
      return true;
    }
  });

  global.CuboidLabsA = { tab1: tab1, tab2: tab2, tab3: tab3, tab4: tab4, tab: tab, tapStep: tapStep, counted: counted };
})(typeof window !== 'undefined' ? window : globalThis);
