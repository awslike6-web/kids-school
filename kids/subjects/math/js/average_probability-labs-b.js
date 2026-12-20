// 5-2 수학 6단원 평균과 가능성: 4~6관 + 탐험관 띄우기 (AverageLabsB)
// 4관 가능성을 말로 140~141쪽 · 5관 가능성을 수로·비교 142~145쪽 · 6관 실험으로 판단 146~147쪽 · 퀴즈 배틀(노션)
// 관마다 연습 문제가 먼저(MathPracticeTab). 6관은 실험이 곧 연습이다 (docs/math_5-2_move_spec.md §11)
(function (global) {
  'use strict';

  var A = global.AverageCore;
  var H = global.AverageChance;
  var P = global.AveragePractice;
  var practiceTab = global.MathPracticeTab.create(P).practiceTab;
  var COLOR_CLASS = { red: 'ap-red', blue: 'ap-blue', yellow: 'ap-yellow' };

  // 회전판: 12시부터 시계 방향으로 칸을 그린다
  function drawSpinner(svg, ui, parts, cx, cy, r) {
    var start = -Math.PI / 2;
    parts.forEach(function (p) {
      var cls = 'ap-wedge ' + COLOR_CLASS[p.color];
      if (p.share >= 0.999) {
        svg.appendChild(ui.svg('circle', { cx: cx, cy: cy, r: r, class: cls }));
        return;
      }
      if (p.share <= 0) return;
      var end = start + p.share * Math.PI * 2;
      var x1 = cx + r * Math.cos(start);
      var y1 = cy + r * Math.sin(start);
      var x2 = cx + r * Math.cos(end);
      var y2 = cy + r * Math.sin(end);
      var large = p.share > 0.5 ? 1 : 0;
      svg.appendChild(ui.svg('path', { d: 'M' + cx + ' ' + cy + ' L' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2) + ' Z', class: cls }));
      start = end;
    });
    svg.appendChild(ui.svg('circle', { cx: cx, cy: cy, r: r, class: 'ap-spinner-rim' }));
    svg.appendChild(ui.svg('circle', { cx: cx, cy: cy, r: 4, class: 'ap-spinner-pin' }));
  }

  function verticalHalf(svg, ui, x, y, cls) {
    ui.text(svg, x, y - 9, '1', cls);
    svg.appendChild(ui.svg('line', { x1: x - 6, y1: y, x2: x + 6, y2: y, class: 'ap-frac-bar' }));
    ui.text(svg, x, y + 10, '2', cls);
  }

  // 문제에 보이는 상황 글과 회전판
  function showSituation(ui, p) {
    if (!p.show) return null;
    var box = ui.el('div');
    box.appendChild(ui.el('div', 'ap-situation', p.show.text));
    if (p.show.spinner) {
      var board = ui.board('0 0 120 120', 'ap-one-spinner');
      drawSpinner(board.svg, ui, p.show.spinner, 60, 60, 54);
      box.appendChild(board.wrap);
    }
    return box;
  }

  // ── 4관: 상황을 보고 가능성을 말로 ──
  var tab4 = practiceTab({
    num: 4,
    title: '4관 가능성 말로',
    icon: '💬',
    sub: '불가능~확실',
    say: '4관이에요. 일이 일어날 가능성을 말로 나타내 볼까요?',
    head: function (ui) {
      var scale = ui.el('div', 'ap-scale');
      A.LEVEL_WORDS.forEach(function (w, i) { scale.appendChild(ui.el('span', 'ap-scale-step ap-scale-' + i, w)); });
      return scale;
    },
    why: ['💬 가능성을 말로 나타내기', '가능성은 어떠한 상황에서 특정한 일이 일어나리라 기대할 수 있는 정도예요. 하나도 없으면 불가능하다, 절반이면 반반이다, 모두 맞으면 확실하다예요. 절반보다 적으면 ~아닐 것 같다, 절반보다 많으면 ~일 것 같다예요.'],
    show: showSituation
  });

  // ── 5관: 0·2분의 1·1 수직선 → 주사위 카드 순서 ──
  // 폰에서 글자가 작아지지 않게 320 너비로. 사이의 말 둘은 한 줄 위에 적어 겹치지 않는다
  var NL = { x0: 38, x1: 282, y: 76 };

  function drawNumberLine(svg, ui, marks) {
    svg.replaceChildren();
    var w = NL.x1 - NL.x0;
    svg.appendChild(ui.svg('rect', { x: NL.x0, y: NL.y - 8, width: w / 2, height: 16, class: 'ap-zone-low' }));
    svg.appendChild(ui.svg('rect', { x: NL.x0 + w / 2, y: NL.y - 8, width: w / 2, height: 16, class: 'ap-zone-high' }));
    svg.appendChild(ui.svg('line', { x1: NL.x0, y1: NL.y, x2: NL.x1, y2: NL.y, class: 'ap-nl' }));
    [0, 0.5, 1].forEach(function (t) {
      var x = NL.x0 + t * w;
      svg.appendChild(ui.svg('line', { x1: x, y1: NL.y - 12, x2: x, y2: NL.y + 12, class: 'ap-nl-tick' }));
    });
    ui.text(svg, NL.x0, NL.y + 26, '0', 'mx-label');
    verticalHalf(svg, ui, NL.x0 + w / 2, NL.y + 34, 'mx-label mx-label-sm');
    ui.text(svg, NL.x1, NL.y + 26, '1', 'mx-label');
    ui.text(svg, NL.x0, NL.y - 24, '불가능하다', 'mx-label mx-label-sm');
    ui.text(svg, NL.x0 + w / 4, NL.y - 50, '~아닐 것 같다', 'mx-label mx-label-sm mx-label-purple');
    ui.text(svg, NL.x0 + w / 2, NL.y - 24, '반반이다', 'mx-label mx-label-sm');
    ui.text(svg, NL.x0 + (3 * w) / 4, NL.y - 50, '~일 것 같다', 'mx-label mx-label-sm mx-label-purple');
    ui.text(svg, NL.x1, NL.y - 24, '확실하다', 'mx-label mx-label-sm');
    (marks || []).forEach(function (m) {
      var x = NL.x0 + m.t * w;
      svg.appendChild(ui.svg('circle', { cx: x, cy: NL.y, r: 9, class: 'ap-nl-mark' }));
      ui.text(svg, x, NL.y + 56, m.label, 'mx-label mx-label-sm mx-label-orange');
    });
  }

  var HALF_WORD = '2분의 1';
  var SPIN_CASES = [
    { label: '가', parts: [{ color: 'blue', share: 1 }], t: 0, word: '0', why: '회전판에 빨강이 없어요. 빨강에 멈추는 것은 불가능해요.' },
    { label: '나', parts: [{ color: 'red', share: 0.5 }, { color: 'blue', share: 0.5 }], t: 0.5, word: HALF_WORD, why: '빨강과 파랑이 반씩이에요. 반반이에요.' },
    { label: '다', parts: [{ color: 'red', share: 1 }], t: 1, word: '1', why: '회전판이 모두 빨강이에요. 빨강에 멈추는 것은 확실해요.' }
  ];

  function spinnerPart(box, ctx, go) {
    var ui = ctx.ui;
    var el = ui.el;
    box.appendChild(ui.guide('회전판을 돌릴 때 빨강에 멈출 가능성을 수로 나타내 봐요. 불가능하다는 0, 반반이다는 2분의 1, 확실하다는 1이에요.'));
    var spins = ui.board('0 0 320 130', 'mx-board-wide');
    SPIN_CASES.forEach(function (c, i) {
      drawSpinner(spins.svg, ui, c.parts, 55 + i * 105, 52, 46);
      ui.text(spins.svg, 55 + i * 105, 116, '회전판 ' + c.label, 'mx-label mx-label-sm');
    });
    box.appendChild(spins.wrap);
    var nl = ui.board('0 0 320 144', 'mx-board-wide');
    box.appendChild(nl.wrap);
    var marks = [];
    drawNumberLine(nl.svg, ui, marks);
    var steps = SPIN_CASES.map(function (c) {
      return function (s, next) {
        s.appendChild(ui.choiceQuestion({
          question: '회전판 ' + c.label + '에서 빨강에 멈출 가능성을 수로 나타내면?',
          choices: ['0', HALF_WORD, '1'],
          answer: ['0', HALF_WORD, '1'].indexOf(c.word),
          fixed: true,
          hint: '빨강이 얼마나 넓은지 봐요',
          explain: c.why + ' 그래서 ' + c.word + '이에요.',
          onSolved: function () {
            marks.push({ t: c.t, label: c.label });
            drawNumberLine(nl.svg, ui, marks);
            next();
          }
        }));
      };
    });
    steps.push(function (s, next) {
      s.appendChild(ui.choiceQuestion({
        question: '빨강이 4칸 중 3칸인 회전판이라면, 빨강에 멈출 가능성은 수직선의 어디쯤일까요?',
        choices: ['2분의 1과 1 사이', '0과 2분의 1 사이', '꼭 1'],
        answer: 0,
        fixed: true,
        hint: '3칸은 절반보다 넓을까요, 좁을까요?',
        explain: '가능성은 0, 2분의 1, 1 말고도 그 사이 어디든 될 수 있어요. 4칸 중 3칸이면 \'~일 것 같다\' 쪽이에요.',
        onSolved: next
      }));
    });
    ui.sequence(box, steps, go);
  }

  // 틀리면 나오는 그림: 말과 수를 나란히 적은 수직선 (점은 찍지 않는다)
  function linePicture(ui) {
    var nl = ui.board('0 0 320 124', 'mx-board-wide');
    drawNumberLine(nl.svg, ui, []);
    return nl.wrap;
  }

  // 주사위 카드 줄 세우기: 자리마다 힌트를 새로 센다. 첫 오답은 고른 카드만 끄고 힌트, [도와줘요]나 다음 오답에 맞는 카드가 반짝인다.
  // 카드가 둘 남았으면 첫 오답에 바로 풀이, 마지막 한 장은 저절로 놓인다 (§11-6)
  function orderProblem(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var el = ui.el;
    var D = global.MathDrill;
    var tracker = D.track(P.PREFIX, p.kind);
    box.appendChild(ui.guide('🎲 주사위를 한 번 굴려요. 카드의 일이 일어날 가능성이 낮은 것부터 차례로 눌러요.'));
    box.appendChild(el('div', 'ap-order-head', '낮음 ⟶ 높음'));
    var placed = el('div', 'ap-order-track');
    box.appendChild(placed);
    var poolRow = el('div', 'mx-btn-row');
    box.appendChild(poolRow);
    var foot = el('div');
    box.appendChild(foot);
    var buttons = {};
    var step = 0;
    var hintEl;
    var stage;

    function place(card) {
      placed.appendChild(el('div', 'ap-order-chip', card.text + ' · 6개 중 ' + card.count + '개'));
      buttons[card.text].hidden = true;
      buttons[card.text].disabled = true;
    }

    function open() {
      var want = p.cards[step];
      foot.replaceChildren();
      hintEl = el('div', 'mx-hint');
      hintEl.hidden = true;
      p.cards.slice(step).forEach(function (c) {
        buttons[c.text].disabled = false;
        buttons[c.text].classList.remove('is-off');
      });
      stage = D.hintStage(ui, {
        hintEl: hintEl,
        wrongs: p.cards.length - step - 1,
        solution: function () { return '반짝이는 카드는 6개 중 ' + want.count + '개라서 남은 것 중 가장 낮아요.'; },
        onSolution: function () {
          buttons[want.text].classList.add('mx-glow');
          tracker.hint();
        }
      });
      foot.appendChild(hintEl);
      foot.appendChild(stage.btn);
    }

    p.shuffled.forEach(function (card) {
      var b = ui.button('🎲 ' + card.text, 'mx-btn ap-card', function () {
        if (b.disabled || step >= p.cards.length - 1) return;
        if (card.text !== p.cards[step].text) {
          b.disabled = true;
          b.classList.add('is-off');
          tracker.wrong(card.text);
          ctx.encourage(); // 판 끝에 다시 나오게
          stage.wrong('카드마다 맞는 눈이 몇 개인지 세어 봐요');
          return;
        }
        b.classList.remove('mx-glow');
        ctx.praise();
        stage.done();
        place(card);
        step += 1;
        if (step < p.cards.length - 1) {
          open();
          return;
        }
        place(p.cards[step]);
        foot.replaceChildren();
        tracker.done();
        if (extra) counter.add();
        next();
      });
      buttons[card.text] = b;
      poolRow.appendChild(b);
    });
    open();
  }

  var tab5 = practiceTab({
    num: 5,
    title: '5관 가능성 수로',
    icon: '🎯',
    sub: '0 · 2분의 1 · 1',
    say: '5관이에요. 가능성을 수로 나타내 볼까요?',
    steps: ['불가능하다는 0이에요', '반반이다는 2분의 1이에요', '확실하다는 1이고, 나머지는 그 사이예요'],
    why: ['🎯 가능성을 수로, 그리고 비교하기', '일이 일어날 가능성을 0부터 1까지의 수로 나타내면 불가능하다는 0, 반반이다는 2분의 1, 확실하다는 1이에요. 가능성은 그 사이의 값일 수도 있어요.'],
    show: showSituation,
    picture: linePicture,
    peek: { label: '🔍 회전판과 수직선으로 살펴보기', render: function (box, ctx) { spinnerPart(box, ctx, function () { box.appendChild(ctx.ui.doneBadge('다 살펴봤어요!')); }); } },
    render: function (ctx, box, p, next, extra, counter) {
      if (p.kind !== 'order') return false;
      orderProblem(ctx, box, p, next, extra, counter);
      return true;
    }
  });

  // ── 6관: 모의 실험 결과로 회전판 짐작 ──
  var CHART_H = 130;

  function drawChart(svg, ui, counts, n) {
    svg.replaceChildren();
    A.COLORS.forEach(function (c, i) {
      var h = (counts[c] / (n * 0.6)) * CHART_H;
      var x = 25 + i * 100;
      svg.appendChild(ui.svg('rect', { x: x, y: 160 - h, width: 70, height: h, rx: 6, class: 'ap-wedge ' + COLOR_CLASS[c] }));
      ui.text(svg, x + 35, 150 - h, counts[c] + '번', 'mx-label mx-label-sm');
      ui.text(svg, x + 35, 176, A.COLOR_NAMES[c], 'mx-label mx-label-sm');
    });
  }

  function experimentProblem(ctx, box, p, next, extra, counter) {
    var ui = ctx.ui;
    var el = ui.el;
    box.appendChild(ui.guide('친구가 세 회전판 중 하나를 몰래 골라 돌렸어요. 결과를 보고 어느 것인지 짐작해 봐요.'));
    var spins = ui.board('0 0 320 130', 'mx-board-wide');
    p.wheels.forEach(function (key, i) {
      drawSpinner(spins.svg, ui, A.shapeParts(key), 55 + i * 105, 52, 46);
      ui.text(spins.svg, 55 + i * 105, 116, '회전판 ' + H.LETTERS[i], 'mx-label mx-label-sm');
    });
    box.appendChild(spins.wrap);
    var chart = ui.board('0 0 320 190', 'mx-board-wide');
    box.appendChild(chart.wrap);
    var row = el('div', 'mx-btn-row');
    box.appendChild(row);
    box.appendChild(el('p', 'mx-note', '※ 화면 속 모의 실험이에요. 진짜로 돌리면 결과가 조금씩 달라요.'));
    var after = el('div');
    box.appendChild(after);
    drawChart(chart.svg, ui, { red: 0, blue: 0, yellow: 0 }, 50);

    // 막대가 자라는 것을 보여 주고 끝나면 done
    function play(result, n, btn, done) {
      var seq = A.sequenceOf(result);
      var counts = { red: 0, blue: 0, yellow: 0 };
      var per = Math.ceil(n / 25);
      var i = 0;
      btn.disabled = true;
      var timer = setInterval(function () {
        for (var k = 0; k < per && i < seq.length; k += 1, i += 1) counts[seq[i]] += 1;
        drawChart(chart.svg, ui, counts, n);
        if (i < seq.length) return;
        clearInterval(timer);
        btn.hidden = true;
        done();
      }, 50);
    }

    var spinBtn = ui.button('🎡 50번 돌리기', 'mx-btn primary', function () {
      play(p.counts, 50, spinBtn, ask);
    });
    row.appendChild(spinBtn);

    function ask() {
      after.appendChild(global.MathDrill.ask(ui, {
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
          var more = ui.button('🎡 같은 회전판을 100번 돌려 보기', 'mx-btn', function () {
            play(A.simulate(p.shape, 100), 100, more, function () {
              after.appendChild(el('p', 'mx-note', '많이 돌릴수록 칸의 넓이와 결과가 더 비슷해져요.'));
            });
          });
          after.appendChild(more);
          next();
        }
      }));
    }
  }

  var tab6 = practiceTab({
    num: 6,
    title: '6관 실험 판단',
    icon: '🎡',
    sub: '결과로 짐작',
    say: '6관이에요. 회전판을 돌린 결과를 보고 어느 회전판인지 맞혀 볼까요?',
    steps: ['돌린 결과에서 많이 나온 색을 봐요', '넓은 칸일수록 자주 나와요', '결과와 가장 비슷한 회전판을 골라요'],
    why: ['🎡 실험 결과로 판단하기', '회전판을 여러 번 돌리면 넓은 칸의 색이 더 자주 나와요. 결과를 보고 어떤 회전판인지 짐작할 수 있어요. 많이 돌릴수록 칸의 넓이와 결과가 더 비슷해져요.'],
    render: experimentProblem
  });

  function start() {
    var L = global.AverageLabsA;
    if (!global.MathExplorer || !L) return;
    global.MathExplorer.mount({
      key: 'average',
      labs: [L.tab1, L.tab2, L.tab3, tab4, tab5, tab6],
      quiz: global.MathExplorerQuiz ? global.MathExplorerQuiz.create({
        grade: '5-2',
        unit: '6. 평균과 가능성',
        title: '🏆 평균과 가능성 퀴즈 배틀',
        intro: '평균과 가능성 퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      }) : null
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  global.AverageLabsB = { tab4: tab4, tab5: tab5, tab6: tab6, drawSpinner: drawSpinner };
})(typeof window !== 'undefined' ? window : globalThis);
