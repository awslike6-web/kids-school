// 5-2 수학 5단원 직육면체와 정육면체: 5·6관 화면 + 탐험관 띄우기 (CuboidNet)
// 5관 전개도 118~123쪽(정육면체가 되는 모양, 마주 보는 면과 길이) · 6관 126~127쪽(주사위, 만나는 점)
// 연습이 먼저, 예전 활동은 접힌 살펴보기 (docs/math_5-2_move_spec.md §12)
(function (global) {
  'use strict';

  var G = global.CuboidGeo;
  var W = global.CuboidDraw;
  var P = global.CuboidPractice;
  var N = global.CuboidNets;
  var L = global.CuboidLabsA;

  // 전개도의 칸·면 누르기
  function tapNet(ctx, box, p, next, extra, counter) {
    L.tapStep(ctx, box, p, {
      wrongs: 4,
      hint: P.tapHint(p),
      glowText: ' 노란 면을 눌러 봐요.',
      picture: p.pic ? function () { return W.figure(ctx.ui, p.pic); } : null,
      paint: function (state, pick) {
        return W.figure(ctx.ui, p.show, { onPick: state.fixed ? null : pick, off: state.off, glow: state.fixed ? p.answerText : state.glow });
      }
    }, L.counted(next, extra, counter));
  }

  // 접으면 정육면체가 될까: 풀고 나면 그 전개도를 접어서 보여 준다
  function foldAsk(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    box.appendChild(W.figure(ui, p.show));
    box.appendChild(global.MathDrill.ask(ui, {
      question: p.question,
      answer: p.answerText,
      wrongs: p.wrongs,
      order: p.order,
      hints: P.hintsOf(p),
      explain: p.explain,
      prefix: P.PREFIX,
      kind: p.kind,
      extra: extra,
      counter: counter,
      onSolved: function () {
        var fold = W.figure(ui, { type: 'fold', cells: p.fold || p.show.cells });
        box.appendChild(fold);
        setTimeout(fold.fold, 300);
        next();
      }
    }));
  }

  // 살펴보기: 되는 모양 11가지를 접고 펴 보기 + 상자 전개도의 마주 보는 면 색칠하기
  function netPeek(box, ctx) {
    var ui = ctx.ui;
    var list = ui.shuffle(G.CUBE_NETS);
    var at = 0;
    box.appendChild(ui.guide('정육면체의 전개도는 모두 11가지예요. 접었다 펴 봐요.'));
    var holder = ui.el('div');
    box.appendChild(holder);
    function run() { holder.replaceChildren(W.figure(ui, { type: 'fold', cells: list[at % list.length] })); }
    var row = ui.el('div', 'mx-btn-row');
    row.appendChild(ui.button('🎲 다른 전개도', 'mx-btn', function () { at += 1; run(); }));
    box.appendChild(row);
    run();

    var PAIR = [0, 1, 0, 1, 2, 2]; // 옆면 넷은 하나 건너끼리, 위아래 뚜껑끼리
    var COLORS = ['cc-pair-a', 'cc-pair-b', 'cc-pair-c'];
    var rects = N.boxNet(3, 4, 5, 1, 1, false).rects;
    var found = [];
    box.appendChild(ui.guide('상자의 전개도예요. 면을 누르면 접었을 때 마주 보는 면이 같은 색으로 칠해져요.'));
    var net = ui.el('div');
    box.appendChild(net);
    var note = ui.el('p', 'mx-note');
    box.appendChild(note);
    function draw() {
      net.replaceChildren(W.figure(ui, {
        type: 'box', rects: rects, tap: 'rect',
        colors: PAIR.map(function (n) { return found.indexOf(n) >= 0 ? COLORS[n] : ''; })
      }, {
        onPick: function (i) {
          var n = PAIR[Number(i)];
          if (found.indexOf(n) < 0) found.push(n);
          draw();
        }
      }));
      note.textContent = '찾은 마주 보는 면: ' + found.length + ' / 3쌍' + (found.length === 3 ? ' · 마주 보는 면은 모양과 크기가 같아요.' : '');
    }
    draw();
  }

  var tab5 = L.tab({
    num: 5,
    title: '5관 전개도',
    icon: '🗺️',
    sub: '접으면 상자가 될까?',
    say: '5관이에요. 전개도를 접으면 어떤 모양이 될지 생각해 볼까요?',
    steps: ['면이 6개인지 세어요', '접었을 때 겹치는 면이 없는지 봐요', '마주 보는 면은 모양과 크기가 같아요'],
    why: ['🗺️ 전개도', '직육면체의 모서리를 잘라서 평면 위에 펼친 그림을 전개도라고 해요. 전개도를 접었을 때 면끼리 겹치거나 빈 곳이 생기면 상자가 될 수 없어요.'],
    peek: { label: '🔍 전개도를 접으며 살펴보기', render: netPeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (p.kind.indexOf('nt-') === 0) foldAsk(ctx, box, p, next, extra, counter);
      else if (p.show.tap) tapNet(ctx, box, p, next, extra, counter);
      else return false;
      return true;
    }
  });

  // 살펴보기: 빈 칸 셋을 채워 주사위를 완성하고 접기. 마주 보는 칸은 틀린 뒤에만 칠한다
  function dicePeek(box, ctx) {
    var ui = ctx.ui;
    var p = N.makeProblem('dc-fill');
    var cells = p.show.cells;
    var opp = G.oppositeCells(cells);
    var values = {};
    Object.keys(p.show.values).forEach(function (i) { values[i] = p.show.values[i]; });
    var left = cells.map(function (c, i) { return i; }).filter(function (i) { return values[i] === undefined; });
    var eyes = left.map(function (i) { return 7 - values[opp[i]]; }).sort();
    var chosen = null;
    var mate = false;
    box.appendChild(ui.guide('주사위는 마주 보는 면의 눈의 수를 더하면 7이에요. 빈 면을 누르고 알맞은 눈을 골라요.'));
    var holder = ui.el('div');
    box.appendChild(holder);
    var row = ui.el('div', 'mx-btn-row');
    box.appendChild(row);
    var hintEl = ui.el('div', 'mx-hint');
    hintEl.hidden = true;
    box.appendChild(hintEl);

    function select(i) {
      if (values[i] !== undefined) return;
      chosen = i;
      mate = false;
      ui.hint(hintEl, '');
      row.replaceChildren();
      eyes.forEach(function (n) {
        var b = ui.button('눈 ' + n, 'mx-btn', function () { put(n, b); });
        row.appendChild(b);
      });
      draw();
    }

    function put(n, b) {
      if (n + values[opp[chosen]] !== 7) {
        b.disabled = true;
        b.classList.add('is-off');
        ctx.encourage();
        mate = true;
        ui.hint(hintEl, '💡 노란 면이 마주 보는 면이에요. 두 눈의 합이 7이 되게 골라요.');
        draw();
        return;
      }
      values[chosen] = n;
      chosen = null;
      mate = false;
      ctx.praise();
      ui.hint(hintEl, '');
      row.replaceChildren();
      draw();
      if (Object.keys(values).length < 6) return;
      var fold = W.figure(ui, { type: 'fold', cells: cells, values: values });
      box.appendChild(fold);
      setTimeout(fold.fold, 300);
      box.appendChild(ui.button('🎲 다른 주사위', 'mx-btn', function () { box.replaceChildren(); dicePeek(box, ctx); }));
    }

    function draw() {
      holder.replaceChildren(W.drawNet(ui, cells, {
        cellClass: function (i) {
          if (i === chosen) return 'cc-net-selected';
          if (mate && i === opp[chosen]) return 'cc-net-mate';
          return values[i] !== undefined ? 'cc-net-filled' : 'cc-net-blank';
        },
        label: function (i) { return values[i] !== undefined ? String(values[i]) : i === chosen ? '?' : ''; },
        onCell: select
      }));
    }
    draw();
  }

  var tab6 = L.tab({
    num: 6,
    title: '6관 주사위',
    icon: '🎲',
    sub: '마주 보는 면·만나는 점',
    say: '6관이에요. 전개도를 접었을 때 마주 보는 면을 찾아볼까요?',
    steps: ['한 줄에서 한 칸 건너 있는 면은 마주 봐요', '주사위는 마주 보는 두 눈의 합이 7이에요', '접으면 같은 꼭짓점에 모이는 점이 있어요'],
    why: ['🎲 주사위 전개도와 만나는 점', '정육면체 전개도를 접으면 마주 보는 면은 서로 닿지 않아요. 주사위는 마주 보는 면의 눈의 수를 더하면 7이에요. 접었을 때 같은 꼭짓점에 모이는 점들은 서로 만나는 점이에요.'],
    peek: { label: '🔍 주사위를 만들며 살펴보기', render: dicePeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (!p.show.tap) return false;
      tapNet(ctx, box, p, next, extra, counter);
      return true;
    }
  });

  function start() {
    if (!global.MathExplorer || !L) return;
    global.MathExplorer.mount({
      key: 'cuboid',
      labs: [L.tab1, L.tab2, L.tab3, L.tab4, tab5, tab6],
      quiz: global.MathExplorerQuiz ? global.MathExplorerQuiz.create({
        grade: '5-2',
        unit: '5. 직육면체와 정육면체',
        title: '🏆 직육면체와 정육면체 퀴즈 배틀',
        intro: '직육면체와 정육면체 퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      }) : null
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  global.CuboidNet = { tab5: tab5, tab6: tab6 };
})(typeof window !== 'undefined' ? window : globalThis);
