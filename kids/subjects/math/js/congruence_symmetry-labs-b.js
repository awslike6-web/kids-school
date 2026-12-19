// 5-2 수학 3단원 합동과 대칭: 4~6관 화면 + 탐험관 띄우기 (SymLabsB)
// 4관 선대칭 완성 · 5관 점대칭 돌리기 · 6관 점대칭 완성. 명세 docs/math_5-2_move_spec.md §13
(function (global) {
  'use strict';

  var H = global.SymShapes;
  var W = global.SymDraw;
  var P = global.SymPractice;
  var N = global.SymPoints;
  var L = global.SymLabsA;

  // ───────── 4·6관: 모눈에 점 찍기 ─────────

  var FAR = 99; // 모눈점은 많아서 「정답만 남는」 일이 없다

  function dotRender(ctx, box, p, next, extra, counter) {
    if (p.show.type !== 'dot') return false;
    L.tapFigure(ctx, box, p, { wrongs: FAR, glowText: ' 노란 점을 눌러 봐요.' }, L.counted(next, extra, counter));
    return true;
  }

  // 살펴보기: 도형 하나의 한쪽만 보고 나머지 점을 차례로 모두 찍는다 + 픽토그램 공방
  function wholePeek(mode) {
    return function (box, ctx) {
      var ui = ctx.ui;
      box.appendChild(ui.guide(mode === 'line' ? '한쪽만 그려져 있어요. 대응점을 하나씩 찍어 선대칭도형을 완성해요.' : '반쪽만 그려져 있어요. 대응점을 하나씩 찍어 점대칭도형을 완성해요.'));
      L.reel(box, ctx, function (stage) {
        var z = mode === 'line' ? N.linePuzzle(Math.random, Math.random() < 0.5 ? 'v' : 'h') : N.pointPuzzle(Math.random, 3);
        var gone = z.mirror.map(function (j, i) { return i > j ? i : -1; }).filter(function (i) { return i >= 0; });
        var total = gone.length;
        function step() {
          stage.replaceChildren();
          var p = N.dotProblem(z, gone[0]);
          p.question = (total - gone.length + 1) + ' / ' + total + ' · ' + p.question;
          p.show.gone = gone.slice();
          L.tapFigure(ctx, stage, p, { wrongs: FAR, quiet: true, glowText: ' 노란 점을 눌러 봐요.' }, function () {
            gone.shift();
            if (gone.length) stage.appendChild(ui.button('다음 점 ▶', 'mx-btn primary', step));
            else stage.appendChild(ui.el('p', 'mx-note', mode === 'line' ? '🎉 완성! 대응점을 이은 선은 대칭축과 수직으로 만나고, 대칭축까지의 거리가 서로 같아요.' : '🎉 완성! 대응점을 이은 선은 모두 중심을 지나고, 중심까지의 거리가 서로 같아요.'));
          });
        }
        step();
      });
      var shop = ui.button('🎨 픽토그램 공방 열기', 'mx-btn', function () {
        shop.hidden = true;
        box.appendChild(workshop(ui, mode));
      });
      box.appendChild(shop);
    };
  }

  var PAINT = [['파랑', 'paint-blue'], ['초록', 'paint-green'], ['주황', 'paint-orange'], ['보라', 'paint-purple'], ['지우개', '']];

  // 한쪽을 칠하면 짝이 되는 칸도 칠해지는 8×8 판
  function workshop(ui, mode) {
    var box = ui.el('div', 'cs-workshop');
    box.appendChild(ui.guide(mode === 'line' ? '한쪽만 칠하면 대칭축 반대쪽은 저절로 칠해져요. 나만의 선대칭 무늬를 만들어 봐요.' : '한 칸을 칠하면 중심을 지나 반대쪽 칸도 저절로 칠해져요. 나만의 점대칭 무늬를 만들어 봐요.'));
    var palette = ui.el('div', 'mx-btn-row cs-palette');
    var color = PAINT[0][1];
    var swatches = PAINT.map(function (c) {
      var b = ui.button(c[0], 'mx-btn cs-swatch ' + c[1], function () { color = c[1]; refresh(); });
      palette.appendChild(b);
      return b;
    });
    function refresh() {
      swatches.forEach(function (b, i) {
        var on = PAINT[i][1] === color;
        b.classList.toggle('is-chosen', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    }
    refresh();
    box.appendChild(palette);
    var bd = ui.board('0 0 328 328', 'cs-board');
    var cells = [];
    function paint(c, r, value) { cells[c * 8 + r].setAttribute('class', 'cs-cell ' + value); }
    function press(c, r) {
      paint(c, r, color);
      paint(7 - c, mode === 'line' ? r : 7 - r, color);
    }
    for (var i = 0; i < 64; i += 1) {
      var c = Math.floor(i / 8);
      var r = i % 8;
      var rect = ui.svg('rect', { x: 4 + c * 40, y: 4 + r * 40, width: 40, height: 40, class: 'cs-cell ' });
      rect.addEventListener('click', press.bind(null, c, r));
      bd.svg.appendChild(rect);
      cells.push(rect);
    }
    if (mode === 'line') W.line(ui, bd.svg, [164, 0], [164, 328], 'cs-axis');
    else W.dot(ui, bd.svg, [164, 164], 6, 'cs-center');
    box.appendChild(bd.wrap);
    var row = ui.el('div', 'mx-btn-row');
    row.appendChild(ui.button('모두 지우기', 'mx-btn', function () {
      cells.forEach(function (x) { x.setAttribute('class', 'cs-cell '); });
    }));
    box.appendChild(row);
    return box;
  }

  var tab4 = L.tab({
    num: 4,
    title: '4관 선대칭 완성',
    icon: '✏️',
    sub: '선대칭 그리기',
    say: '4관이에요. 대칭축 건너편에 대응점을 찍어 볼까요?',
    steps: ['대칭축까지 몇 칸인지 세어요', '대칭축과 수직으로 건너가요', '똑같은 칸 수만큼 가서 찍어요'],
    why: ['✏️ 선대칭도형의 성질', '선대칭도형은 대응변의 길이와 대응각의 크기가 각각 같아요. 대응점끼리 이은 선분은 대칭축과 수직으로 만나고, 대칭축에서 두 대응점까지의 거리가 같아요.'],
    peek: { label: '🔍 도형을 완성하며 살펴보기', render: wholePeek('line') },
    render: dotRender
  });

  var tab6 = L.tab({
    num: 6,
    title: '6관 점대칭 완성',
    icon: '✳️',
    sub: '점대칭 그리기',
    say: '6관이에요. 대칭의 중심을 지나 대응점을 찍어 볼까요?',
    steps: ['중심까지 가로 · 세로로 몇 칸인지 세어요', '중심을 지나 반대쪽으로 가요', '똑같은 칸 수만큼 가서 찍어요'],
    why: ['✳️ 점대칭도형의 성질', '점대칭도형은 대응변의 길이와 대응각의 크기가 각각 같아요. 대응점끼리 이은 선분은 대칭의 중심을 지나고, 대칭의 중심에서 두 대응점까지의 거리가 같아요.'],
    peek: { label: '🔍 도형을 완성하며 살펴보기', render: wholePeek('point') },
    render: dotRender
  });

  // ───────── 5관 점대칭 돌리기 ─────────

  // 점대칭도형일까: 풀고 나면 반 바퀴 돌려서 보여 준다
  function spinAsk(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var wrap = W.figure(ui, p.show);
    box.appendChild(wrap);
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
        W.spinGhost(ui, wrap.svg, p.show.fig, H.middle(p.show.fig), 180);
        next();
      }
    }));
  }

  var SPINS = ['평행사변형', '정삼각형', '직사각형', '하트', '마름모', 'N', '정육각형', '번개', '이등변삼각형', 'H'];

  function spinPeek(box, ctx) {
    var ui = ctx.ui;
    var at = 0;
    box.appendChild(ui.guide('도형을 돌려 봐요. 반 바퀴(180°) 돌렸을 때 완전히 겹치면 점대칭도형이에요.'));
    L.reel(box, ctx, function (stage) {
      var fig = H.figure(SPINS[at % SPINS.length]);
      at += 1;
      var ok = H.isPoint(fig);
      var c = H.middle(fig);
      var deg = 0;
      var busy = false;
      var ghost = null;
      var wrap = W.figure(ui, { type: 'plain', fig: fig });
      W.dot(ui, wrap.svg, W.bigAt(c), 6, 'cs-center');
      stage.appendChild(wrap);
      var note = ui.el('p', 'mx-note', '가운데 점을 중심으로 돌아요.');
      stage.appendChild(note);
      function turnTo(to) {
        if (busy) return;
        busy = true;
        if (ghost) ghost.remove();
        ghost = W.spinGhost(ui, wrap.svg, fig, c, to, function () {
          busy = false;
          deg = to % 360;
          if (to === 180) note.textContent = ok ? '180° 돌렸더니 완전히 겹쳐요. 점대칭도형이에요.' : '180° 돌렸더니 어긋나요. 점대칭도형이 아니에요.';
          else note.textContent = '지금 ' + to + '° 돌렸어요.' + (to === 360 ? ' 한 바퀴 돌아 제자리로 왔어요.' : '');
        }, deg);
      }
      var row = ui.el('div', 'mx-btn-row');
      row.appendChild(ui.button('↻ 90° 돌리기', 'mx-btn', function () { turnTo(deg + 90); }));
      row.appendChild(ui.button('↻ 반 바퀴 돌리기', 'mx-btn primary', function () { if (!busy) { deg = 0; turnTo(180); } }));
      stage.appendChild(row);
    });
  }

  var tab5 = L.tab({
    num: 5,
    title: '5관 점대칭 돌리기',
    icon: '🌀',
    sub: '대칭의 중심',
    say: '5관이에요. 반 바퀴 돌리면 겹치는 도형을 찾아볼까요?',
    steps: ['가운데 점을 중심으로 180° 돌린다고 생각해요', '처음 모양과 완전히 겹치는지 봐요', '겹치면 점대칭도형, 그 점이 대칭의 중심이에요'],
    why: ['🌀 점대칭도형과 대칭의 중심', '한 점을 중심으로 180° 돌렸을 때 처음 도형과 완전히 겹치는 도형을 점대칭도형이라고 해요. 이때 그 점을 대칭의 중심이라고 해요. 대칭의 중심은 하나뿐이에요.'],
    peek: { label: '🔍 돌리며 살펴보기', render: spinPeek },
    render: function (ctx, box, p, next, extra, counter) {
      if (p.kind === 'pt-yes' || p.kind === 'pt-no') spinAsk(ctx, box, p, next, extra, counter);
      else if (p.kind === 'pt-mid') L.tapFigure(ctx, box, p, { wrongs: 3, glowText: ' 노란 번호를 눌러 봐요.' }, L.counted(next, extra, counter));
      else return false;
      return true;
    }
  });

  function start() {
    if (!global.MathExplorer || !L) return;
    global.MathExplorer.mount({
      key: 'cs',
      labs: [L.tab1, L.tab2, L.tab3, tab4, tab5, tab6],
      quiz: global.MathExplorerQuiz ? global.MathExplorerQuiz.create({
        grade: '5-2',
        unit: '3. 합동과 대칭',
        title: '🏆 합동과 대칭 퀴즈 배틀',
        intro: '합동과 대칭 퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      }) : null
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  global.SymLabsB = { tab4: tab4, tab5: tab5, tab6: tab6 };
})(typeof window !== 'undefined' ? window : globalThis);
