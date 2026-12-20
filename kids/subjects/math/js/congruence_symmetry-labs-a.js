// 5-2 수학 3단원 합동과 대칭: 1~3관 화면 (SymLabsA)
// 1관 합동 포개기 · 2관 대응 찾기 · 3관 선대칭 접기. 연습이 먼저, 예전 활동은 접힌 살펴보기 (docs/math_5-2_move_spec.md §13)
(function (global) {
  'use strict';

  var G = global.CongruenceGeo;
  var H = global.SymShapes;
  var W = global.SymDraw;
  var P = global.SymPractice;
  var T = global.MathPracticeTab.create(P);

  // 관 만들기: 문제 그림은 모두 자료(show·pic)에서 그린다
  function tab(o) {
    o.show = function (ui, p) { return p.show ? W.figure(ui, p.show) : null; };
    o.picture = function (ui, pic) { return W.figure(ui, pic); };
    return T.practiceTab(o);
  }
  function counted(next, extra, counter) {
    return function () {
      if (extra) counter.add();
      next();
    };
  }
  // 그림 위의 점·변·번호를 눌러 답하는 문제
  function tapFigure(ctx, box, p, o, next) {
    T.tapStep(ctx, box, p, {
      wrongs: o.wrongs,
      quiet: o.quiet,
      hint: function (key) { return P.tapHint(p, key); },
      glowText: o.glowText,
      paint: function (state, pick) {
        return W.figure(ctx.ui, p.show, { off: state.off, glow: state.glow, fixed: state.fixed, right: p.answerText, onPick: state.fixed ? null : pick });
      }
    }, next);
  }
  // 같은 꼴의 그림을 하나씩 넘겨 보는 [🎲 다른 도형]
  function reel(box, ctx, run) {
    var ui = ctx.ui;
    var stage = ui.el('div');
    box.appendChild(stage);
    var row = ui.el('div', 'mx-btn-row');
    row.appendChild(ui.button('🎲 다른 도형', 'mx-btn', function () { stage.replaceChildren(); run(stage); }));
    box.appendChild(row);
    run(stage);
  }
  function hintLine(ui, box) {
    var el = ui.el('div', 'mx-hint');
    el.hidden = true;
    box.appendChild(el);
    return el;
  }

  // ───────── 1관 합동 포개기 ─────────

  // 지금 놓인 모습에서 기준과 겹치기까지: { flip, rot }. 안 되면 null
  function pressesTo(cur, base) {
    var want = G.normalize(base);
    for (var f = 0; f < 2; f += 1) {
      for (var r = 0; r < 4; r += 1) {
        if (G.samePointSet(G.normalize(G.transform(G.transform(cur, 0, f === 1), r, false)), want)) return { flip: f, rot: r };
      }
    }
    return null;
  }

  function layPeek(box, ctx) {
    var ui = ctx.ui;
    box.appendChild(ui.guide('오른쪽 도형을 돌리고 뒤집어서 왼쪽 기준 도형에 포개 봐요. 완전히 겹치면 합동이에요.'));
    reel(box, ctx, function (stage) {
      var show = P.makeProblem('cg-pick').show;
      var names = ['가', '나', '다'];
      var cards = show.figs.map(function (f) { return { cur: f.pts, fails: 0, state: '' }; });
      var sel = 0;
      var busy = false;
      var picks = ui.el('div', 'mx-btn-row');
      var holder = ui.el('div');
      var row = ui.el('div', 'mx-btn-row');
      [picks, holder, row].forEach(function (n) { stage.appendChild(n); });
      var hintEl = hintLine(ui, stage);

      function at(dx) { return function (p) { return [10 + dx + p[0] * 23, 12 + p[1] * 23]; }; }
      function draw() {
        picks.replaceChildren();
        cards.forEach(function (c, i) {
          var b = ui.button(names[i] + (c.state ? ' ' + c.state : ''), 'mx-btn' + (i === sel ? ' primary' : ''), function () { if (!busy) { sel = i; ui.hint(hintEl, ''); draw(); } });
          b.setAttribute('aria-pressed', i === sel ? 'true' : 'false');
          picks.appendChild(b);
        });
        var bd = ui.board('0 0 320 162', 'cs-board');
        W.grid(ui, bd.svg, 6, at(0));
        W.grid(ui, bd.svg, 6, at(162));
        W.shape(ui, bd.svg, show.base, at(0), '');
        var poly = W.shape(ui, bd.svg, { pts: cards[sel].cur }, at(162), 'cs-shape-b');
        holder.replaceChildren(bd.wrap);
        row.replaceChildren();
        if (cards[sel].state) return;
        row.appendChild(ui.button('↻ 90° 돌리기', 'mx-btn', function () { change(1, false); }));
        row.appendChild(ui.button('↔ 뒤집기', 'mx-btn', function () { change(0, true); }));
        row.appendChild(ui.button('📄 포개기', 'mx-btn primary', function () { lay(poly, bd.svg); }));
      }
      function change(rot, flip) {
        if (busy) return;
        cards[sel].cur = P.placed(G.transform(cards[sel].cur, rot, flip));
        draw();
      }
      function lay(poly, svg) {
        if (busy) return;
        busy = true;
        var c = cards[sel];
        W.animate(svg, 700, function (t) { poly.setAttribute('points', W.points(c.cur.map(at(162 * (1 - t))))); }, function () {
          var need = pressesTo(c.cur, show.base.pts);
          busy = false;
          if (need && !need.flip && !need.rot) {
            c.state = '⭕';
            ctx.praise();
            ui.hint(hintEl, '✨ 완전히 겹쳐요! 합동이에요.');
          } else if (need) { // 합동인데 놓인 모습이 다르다: 처음에는 해 볼 일만, 두 번째에는 누를 것을
            c.fails += 1;
            ctx.encourage();
            var parts = [];
            if (need.flip) parts.push('뒤집기 1번');
            if (need.rot) parts.push('돌리기 ' + need.rot + '번');
            ui.hint(hintEl, c.fails < 2 ? '지금은 어긋나요. 돌리거나 뒤집어 다시 포개 봐요.' : parts.join(', ') + '을 하고 다시 포개 봐요.');
          } else {
            c.state = '❌';
            ui.hint(hintEl, '돌리고 뒤집어도 겹치지 않아요. 합동이 아니에요.');
          }
          later(svg, function () { if (!busy) draw(); });
        });
      }
      draw();
    });
  }
  // 겹친 모습을 잠깐 보여 준 뒤. 그림이 사라졌으면 아무 일도 하지 않는다
  function later(node, run) { setTimeout(function () { if (node.isConnected) run(); }, 1100); }

  var tab1 = tab({
    num: 1,
    title: '1관 합동 포개기',
    icon: '🧩',
    sub: '합동',
    say: '1관이에요. 모양과 크기가 똑같은 도형을 찾아볼까요?',
    steps: ['변의 길이와 꼭짓점 자리를 세어요', '돌리거나 뒤집어 포갠다고 생각해요', '완전히 겹치면 합동이에요'],
    why: ['🧩 합동', '모양과 크기가 같아서 포개었을 때 완전히 겹치는 두 도형을 서로 합동이라고 해요. 돌리거나 뒤집어서 겹쳐도 합동이에요.'],
    peek: { label: '🔍 포개며 살펴보기', render: layPeek }
  });

  // ───────── 2관 대응 찾기 ─────────

  var TINT = ['cs-pair-a', 'cs-pair-b', 'cs-pair-c', 'cs-pair-d'];

  function matePeek(box, ctx) {
    var ui = ctx.ui;
    box.appendChild(ui.guide('[포개기]를 누르면 왼쪽 도형이 오른쪽 도형 위로 가서 겹쳐요. 겹치는 점이 대응점이에요.'));
    reel(box, ctx, function (stage) {
      var t = P.twin(P.oddPoly(Math.random() < 0.5 ? 3 : 4));
      var show = { type: 'two', a: Object.assign({ dotted: true }, t.a), b: Object.assign({ dotted: true }, t.b) };
      var v = W.twoView(show);
      var wrap = W.figure(ui, show);
      var svg = wrap.svg;
      var note = ui.el('p', 'mx-note');
      var row = ui.el('div', 'mx-btn-row');
      stage.appendChild(wrap);
      stage.appendChild(row);
      stage.appendChild(note);
      function mean(px) { return [0, 1].map(function (k) { return px.reduce(function (s, p) { return s + p[k]; }, 0) / px.length; }); }
      var ca = mean(v.a);
      var cb = mean(v.b);
      function at(k) { // 뒤집히고 돌며 오른쪽으로
        return v.a.map(function (p) {
          var q = H.turn([(p[0] - ca[0]) * (t.mirror ? 1 - 2 * k : 1), p[1] - ca[1]], t.deg * k, [0, 0]);
          return [q[0] + ca[0] + (cb[0] - ca[0]) * k, q[1] + ca[1] + (cb[1] - ca[1]) * k];
        });
      }
      row.appendChild(ui.button('📄 포개기', 'mx-btn primary', function () {
        row.replaceChildren();
        var ghost = ui.svg('polygon', { points: W.points(v.a), class: 'cs-shape cs-ghost' });
        svg.appendChild(ghost);
        W.animate(svg, 1300, function (k) { ghost.setAttribute('points', W.points(at(k))); }, function () {
          note.textContent = '완전히 겹쳤어요. 이제 꼭짓점을 눌러 대응점을 찾아봐요.';
          v.a.forEach(function (p, i) {
            var pair = [p, v.b[t.map[i]]];
            var dots = pair.map(function (q) { return W.dot(ui, svg, q, 8, 'cs-pick-dot'); });
            pair.forEach(function (q) {
              W.dot(ui, svg, q, 22, 'cs-hit').addEventListener('click', function () {
                dots.forEach(function (d) { d.setAttribute('class', 'cs-dot ' + TINT[i]); });
                note.textContent = '점 ' + t.a.labels[i] + '의 대응점은 점 ' + t.b.labels[t.map[i]] + '이에요.';
              });
            });
          });
        });
      }));
    });
  }

  var tab2 = tab({
    num: 2,
    title: '2관 대응 찾기',
    icon: '🔗',
    sub: '대응점·변·각',
    say: '2관이에요. 포개면 어디와 겹치는지 찾아볼까요?',
    steps: ['두 도형을 포갠다고 생각해요', '겹치는 점 · 변 · 각끼리 짝지어요', '대응변의 길이와 대응각의 크기는 같아요'],
    why: ['🔗 대응점 · 대응변 · 대응각', '서로 합동인 두 도형을 포개었을 때 겹치는 점을 대응점, 겹치는 변을 대응변, 겹치는 각을 대응각이라고 해요. 합동인 도형은 대응변의 길이와 대응각의 크기가 각각 같아요.'],
    peek: { label: '🔍 포개지는 모습 살펴보기', render: matePeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (!p.show.tap) return false;
      var n = p.show.b.labels.length;
      tapFigure(ctx, box, p, { wrongs: n - 1, glowText: p.show.tap === 'edge' ? ' 노란 변을 눌러 봐요.' : ' 노란 점을 눌러 봐요.' }, counted(next, extra, counter));
      return true;
    }
  });

  // ───────── 3관 선대칭 접기 ─────────

  var FOLDS = ['직사각형', '이등변삼각형', '정사각형', '평행사변형', '정삼각형', '마름모', '하트'];

  // 접어 볼 선: 대칭축 모두 + 아닌 선. 번호는 이웃한 선끼리 반대쪽 끝에 단다
  function foldLines(fig) {
    var axes = H.axesOf(fig);
    var c = H.middle(fig);
    var tilt = W.tiltOf(fig);
    var all = axes.concat([0, 90, tilt, 180 - tilt].filter(function (d) {
      return axes.every(function (a) { var x = Math.abs(a - d) % 180; return Math.min(x, 180 - x) >= 12; });
    })).sort(function (a, b) { return a - b; });
    return all.map(function (d, i) {
      var r = d * Math.PI / 180;
      var s = i % 2 ? -4 : 4;
      return { p: c, deg: d, tag: [c[0] + Math.cos(r) * s, c[1] + Math.sin(r) * s], good: axes.indexOf(d) >= 0 };
    });
  }

  function foldPeek(box, ctx) {
    var ui = ctx.ui;
    var at = 0;
    box.appendChild(ui.guide('번호를 누르면 그 선을 따라 접어요. 완전히 겹치는 선이 대칭축이에요.'));
    reel(box, ctx, function (stage) {
      var name = FOLDS[at % FOLDS.length];
      at += 1;
      var fig = H.figure(name);
      var lines = foldLines(fig);
      var total = lines.filter(function (l) { return l.good; }).length;
      var found = {};
      var off = {};
      var miss = 0;
      var busy = false;
      stage.appendChild(ui.el('p', 'mx-question', name));
      var holder = ui.el('div');
      stage.appendChild(holder);
      var hintEl = hintLine(ui, stage);
      var row = ui.el('div', 'mx-btn-row');
      stage.appendChild(row);
      function left() { return W.MARKS.filter(function (m, i) { return lines[i] && lines[i].good && !found[m]; }); }
      function draw() {
        holder.replaceChildren(W.figure(ui, { type: 'lines', fig: fig, lines: lines, good: -1 }, { off: off, found: found, glow: miss >= 2 ? left()[0] : null, onPick: fold }));
      }
      function finish(text) {
        busy = true;
        row.replaceChildren();
        ctx.praise();
        ui.hint(hintEl, text);
      }
      function fold(key) {
        if (busy || found[key] || off[key]) return;
        busy = true;
        var l = lines[W.MARKS.indexOf(key)];
        var svg = holder.firstChild.svg;
        W.foldGhost(ui, svg, fig, l, function () {
          busy = false;
          if (l.good) {
            found[key] = true;
            miss = 0;
            draw();
            if (!left().length) finish('✨ ' + name + '의 대칭축은 모두 ' + total + '개예요.');
            else { ctx.praise(); ui.hint(hintEl, '✨ 완전히 겹쳐요! 이 선은 대칭축이에요. 대칭축이 더 있을까요?'); }
            return;
          }
          miss += 1;
          ctx.encourage();
          ui.hint(hintEl, '접으면 어긋나요. 이 선은 대칭축이 아니에요.' + (miss >= 2 && left().length ? ' 노란 선으로 접어 봐요.' : ''));
          busy = true;
          later(svg, function () { busy = false; off[key] = true; draw(); });
        });
      }
      row.appendChild(ui.button('🙅 대칭축이 없어요', 'mx-btn', function () {
        if (busy) return;
        if (!total) { finish('✨ 맞아요. 어느 선으로 접어도 겹치지 않아요. 대칭축이 없어요.'); return; }
        if (!left().length) return;
        ctx.encourage();
        ui.hint(hintEl, '아직 접어 보지 않은 선이 있어요.');
      }));
      draw();
    });
  }

  var tab3 = tab({
    num: 3,
    title: '3관 선대칭 접기',
    icon: '🦋',
    sub: '대칭축',
    say: '3관이에요. 접으면 딱 겹치는 선을 찾아볼까요?',
    steps: ['선을 따라 접는다고 생각해요', '양쪽이 완전히 겹치는지 봐요', '겹치면 선대칭도형, 그 선이 대칭축이에요'],
    why: ['🦋 선대칭도형과 대칭축', '한 직선을 따라 접었을 때 완전히 겹치는 도형을 선대칭도형이라고 해요. 이때 그 직선을 대칭축이라고 해요. 도형에 따라 대칭축이 여러 개일 수도 있어요.'],
    peek: { label: '🔍 접으며 살펴보기', render: foldPeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (p.kind !== 'lx-tap') return false;
      tapFigure(ctx, box, p, { wrongs: 3, glowText: ' 노란 번호를 눌러 봐요.' }, counted(next, extra, counter));
      return true;
    }
  });

  global.SymLabsA = { tab: tab, counted: counted, tapFigure: tapFigure, reel: reel, hintLine: hintLine, tab1: tab1, tab2: tab2, tab3: tab3 };
})(typeof window !== 'undefined' ? window : globalThis);
