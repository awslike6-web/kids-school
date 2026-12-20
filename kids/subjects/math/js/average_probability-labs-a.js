// 5-2 수학 6단원 평균과 가능성: 1~3관 (AverageLabsA)
// 1관 고르게 하기 134~135쪽 · 2관 평균 구하기 136~137쪽 · 3관 평균 비교·빠진 값 138~139·148쪽
// 관마다 연습 문제가 먼저(MathPracticeTab), 옮기기·종이띠·막대 활동은 접힌 [🔍 살펴보기] 안에 있다 (docs/math_5-2_move_spec.md §11)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → core → chance → practice → labs-a → labs-b(탐험관 띄우기)
(function (global) {
  'use strict';

  var A = global.AverageCore;
  var P = global.AveragePractice;
  var practiceTab = global.MathPracticeTab.create(P).practiceTab;
  var explore = global.MathPracticeTab.explore;
  var NAMES = P.NAMES;
  var COL_W = 76;
  var GAP = 30;
  var STRIP_COLORS = ['ap-seg-a', 'ap-seg-b', 'ap-seg-c', 'ap-seg-d', 'ap-seg-e'];

  // ── 1관: ○를 옮겨 모두 같게 ──
  function levelProblem(stage, ctx, data, opts, done) {
    var ui = ctx.ui;
    var el = ui.el;
    var list = data.slice();
    var avg = A.mean(list);
    var maxV = Math.max.apply(null, list);
    var H = maxV * GAP + 60;
    var picked = null;
    var moves = 0;
    var solved = false;
    stage.appendChild(ui.guide(opts.story));
    stage.appendChild(el('p', 'mx-question', '많은 칸을 먼저 누르고, 적은 칸을 누르면 ○ 하나가 옮겨 가요. 모두 같게 만들어 보세요.'));
    var board = ui.board('0 0 ' + (list.length * COL_W + 20) + ' ' + H, 'mx-board-wide');
    stage.appendChild(board.wrap);
    var row = el('div', 'mx-btn-row');
    var hintEl = el('div', 'mx-hint');
    hintEl.hidden = true;
    row.appendChild(ui.button('💡 힌트', 'mx-btn', function () {
      var hi = list.indexOf(Math.max.apply(null, list));
      var lo = list.indexOf(Math.min.apply(null, list));
      ui.hint(hintEl, '💡 가장 많은 ' + NAMES[hi] + '의 ○를 가장 적은 ' + NAMES[lo] + '에게 옮겨 봐요.');
    }));
    row.appendChild(ui.button('↺ 처음부터', 'mx-btn', function () {
      if (solved) return;
      list = data.slice();
      picked = null;
      draw();
    }));
    stage.appendChild(row);
    stage.appendChild(hintEl);
    var after = el('div');
    stage.appendChild(after);

    function draw() {
      var s = board.svg;
      s.replaceChildren();
      var base = H - 30;
      list.forEach(function (v, i) {
        var x = 10 + i * COL_W;
        var hit = ui.svg('rect', { x: x + 4, y: 6, width: COL_W - 8, height: base - 2, rx: 12, class: 'ap-col' + (picked === i ? ' ap-col-picked' : '') });
        hit.addEventListener('click', function () { tapCol(i); });
        s.appendChild(hit);
        for (var k = 0; k < v; k += 1) {
          s.appendChild(ui.svg('circle', { cx: x + COL_W / 2, cy: base - 16 - k * GAP, r: 12, class: 'ap-dot' + (picked === i && k === v - 1 ? ' ap-dot-picked' : '') }));
        }
        ui.text(s, x + COL_W / 2, base + 14, NAMES[i], 'mx-label mx-label-sm');
      });
      if (solved) {
        var y = base - 16 - (avg - 1) * GAP - GAP / 2;
        s.appendChild(ui.svg('line', { x1: 6, y1: y, x2: list.length * COL_W + 14, y2: y, class: 'ap-avg-line' }));
      }
    }

    function tapCol(i) {
      if (solved) return;
      if (picked === null) {
        if (list[i] === 0) return;
        picked = i;
      } else if (picked === i) {
        picked = null;
      } else {
        var next = A.move(list, picked, i);
        if (next) {
          list = next;
          moves += 1;
        }
        picked = null;
        if (A.isLevel(list)) {
          solved = true;
          ctx.praise();
          ui.hint(hintEl, '');
          finish();
        }
      }
      draw();
    }

    function finish() {
      after.appendChild(el('p', 'mx-note', '✨ 모두 ' + avg + '개로 고르게 되었어요! (' + moves + '번 옮김)'));
      if (!opts.askName) { done(); return; }
      after.appendChild(ui.choiceQuestion({
        question: '고르게 한 값 ' + avg + '개를 이 자료의 무엇이라고 할까요?',
        choices: ['평균', '가장 큰 값', '합계'],
        answer: 0,
        hint: '모두 더한 것도, 가장 큰 것도 아니에요',
        explain: '각 자료의 값을 고르게 하여 그 자료를 대표하는 값을 평균이라고 해요. 평균 ' + avg + '개는 처음 자료에 없던 값일 수도 있어요.',
        onSolved: done
      }));
    }

    draw();
  }

  // ── 문제에 보이는 자료 그림 (답은 적지 않는다) ──

  function dotsBoard(ui, show) {
    var gap = 24; // 12개까지 쌓여도 폰 화면에 들어오게
    var H = Math.max.apply(null, show.values) * gap + 54;
    var board = ui.board('0 0 ' + (show.values.length * COL_W + 20) + ' ' + H, show.values.length > 2 ? 'mx-board-wide' : 'ap-dots-two');
    show.values.forEach(function (v, i) {
      var cx = 10 + i * COL_W + COL_W / 2;
      for (var k = 0; k < v; k += 1) board.svg.appendChild(ui.svg('circle', { cx: cx, cy: H - 42 - k * gap, r: 10, class: 'ap-dot' }));
      ui.text(board.svg, cx, H - 16, show.labels[i] + ' ' + v + '개', 'mx-label mx-label-sm');
    });
    return board.wrap;
  }

  function tableBox(ui, show) {
    var table = ui.el('div', 'ap-table');
    show.values.forEach(function (v, i) {
      var cell = ui.el('div', 'ap-table-cell ' + (v === null ? 'ap-cell-missing' : STRIP_COLORS[i]));
      cell.appendChild(ui.el('span', 'ap-table-name', show.labels[i]));
      cell.appendChild(ui.el('span', 'ap-table-val', v === null ? '?' : v + show.unit));
      table.appendChild(cell);
    });
    return table;
  }

  function groupsBox(ui, show) {
    var box = ui.el('div', 'ap-groups');
    show.groups.forEach(function (g) {
      var card = ui.el('div', 'ap-group');
      card.appendChild(ui.el('div', 'ap-group-name', g.name + ' (' + g.values.length + '명)'));
      card.appendChild(ui.el('div', 'ap-group-vals', g.values.join('점, ') + '점'));
      box.appendChild(card);
    });
    return box;
  }

  function showData(ui, p) {
    if (!p.show) return null;
    return { dots: dotsBoard, table: tableBox, groups: groupsBox }[p.show.type](ui, p.show);
  }

  // 종이띠를 한 줄로 이어 붙이고 자료의 수만큼 접은 그림. 여러 줄이면 같은 자로 그려 한 칸의 길이를 견줄 수 있다.
  // 숫자는 접은 선과 겹치지 않게 띠 아래에 적는다. 폰에서 글자가 작아지지 않게 320 너비로 그린다
  function stripsBoard(ui, pic) {
    var longest = Math.max.apply(null, pic.rows.map(function (r) { return A.sum(r.values); }));
    var rowH = 96;
    var board = ui.board('0 0 320 ' + (pic.rows.length * rowH), 'mx-board-wide');
    var px = 300 / longest;
    pic.rows.forEach(function (r, ri) {
      var y = 34 + ri * rowH;
      var x = 10;
      if (r.name) ui.text(board.svg, 10, y - 18, r.name, 'mx-label mx-label-sm', 'start');
      r.values.forEach(function (v, i) {
        if (!v) return;
        board.svg.appendChild(ui.svg('rect', { x: x, y: y, width: v * px, height: 26, rx: 4, class: 'ap-seg ' + STRIP_COLORS[i] }));
        ui.text(board.svg, x + v * px / 2, y + 46, String(v), 'mx-label mx-label-sm');
        x += v * px;
      });
      var cell = (x - 10) / r.values.length;
      for (var k = 0; k <= r.values.length; k += 1) board.svg.appendChild(ui.svg('line', { x1: 10 + k * cell, y1: y - 6, x2: 10 + k * cell, y2: y + 32, class: 'ap-fold-line' }));
    });
    return board.wrap;
  }

  // 막대와 평균 선. 빠진 날은 끝까지 올린 점선 칸에 물음표 (높이로 답을 짐작하지 않게)
  function barsBoard(ui, pic) {
    var top = Math.max(pic.mean, Math.max.apply(null, pic.values));
    var board = ui.board('0 0 320 210', 'mx-board-wide');
    var px = 140 / top;
    var base = 180;
    var step = 304 / pic.values.length;
    var y = base - pic.mean * px;
    pic.values.forEach(function (v, i) {
      var x = 8 + i * step + (step - 40) / 2;
      var h = v === null ? 140 : v * px;
      board.svg.appendChild(ui.svg('rect', { x: x, y: base - h, width: 40, height: h, rx: 6, class: 'ap-bar' + (v === null ? ' ap-bar-missing' : '') }));
      ui.text(board.svg, x + 20, base - 18, v === null ? '?' : String(v), 'mx-label mx-label-sm');
      ui.text(board.svg, x + 20, base + 15, pic.labels[i], 'mx-label mx-label-sm');
    });
    board.svg.appendChild(ui.svg('line', { x1: 4, y1: y, x2: 316, y2: y, class: 'ap-avg-line' }));
    ui.text(board.svg, 6, 16, '평균 ' + pic.mean, 'mx-label mx-label-sm mx-label-purple', 'start');
    return board.wrap;
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 고르게 하기',
    icon: '♻️',
    sub: '평균의 뜻',
    say: '1관이에요. 많은 쪽에서 적은 쪽으로 옮겨서 고르게 해 볼까요?',
    steps: ['많은 쪽에서 적은 쪽으로 옮겨요 (6, 2)', '모두 같아질 때까지 옮겨요 (4, 4)', '같아진 값이 평균이에요 (4)'],
    why: ['♻️ 평균은 고르게 한 값', '각 자료의 값을 고르게 하여 그 자료를 대표하는 값을 평균이라고 해요. 많은 쪽에서 적은 쪽으로 옮겨서 모두 같아지면, 그 값이 평균이에요.'],
    show: showData,
    peek: {
      label: '🔍 옮기며 살펴보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: { values: [6, 1, 4, 5], askName: true },
          makeNext: function () { return { values: A.makeLevelData(4, 8), askName: false }; },
          solve: function (stage, c, p, done) { levelProblem(stage, c, p.values, { story: '친구들이 모은 캔의 수예요. 한 사람당 몇 개쯤 모았다고 말하면 좋을까요?', askName: p.askName }, done); }
        });
      }
    }
  });

  // ── 2관: 종이띠 이어 붙여 등분하기 → 공식 ──

  function stripProblem(stage, ctx, p, done) {
    var ui = ctx.ui;
    var el = ui.el;
    var total = A.sum(p.values);
    var n = p.values.length;
    var avg = total / n;
    var W = 280; // 폰에서 글자가 작아지지 않게 320 너비 판에 그린다
    var unitPx = W / total;
    stage.appendChild(ui.guide(p.story));
    var table = el('div', 'ap-table');
    p.values.forEach(function (v, i) {
      var cell = el('div', 'ap-table-cell ' + STRIP_COLORS[i]);
      cell.appendChild(el('span', 'ap-table-name', NAMES[i]));
      cell.appendChild(el('span', 'ap-table-val', v + p.unit));
      table.appendChild(cell);
    });
    stage.appendChild(table);
    var board = ui.board('0 0 320 120', 'mx-board-wide');
    stage.appendChild(board.wrap);
    var row = el('div', 'mx-btn-row');
    stage.appendChild(row);
    var after = el('div');
    stage.appendChild(after);
    var phase = 0;
    var known = false; // 평균을 맞힌 뒤에만 칸에 적는다
    var trio = P.trios(p.values);

    function draw() {
      var s = board.svg;
      s.replaceChildren();
      var x = 10;
      p.values.forEach(function (v, i) {
        var w = v * unitPx;
        var y = phase === 0 ? 14 + (i % 2) * 22 : 40;
        s.appendChild(ui.svg('rect', { x: phase === 0 ? x + i * 5 : x, y: y, width: w, height: 30, rx: 4, class: 'ap-seg ' + STRIP_COLORS[i] }));
        ui.text(s, (phase === 0 ? x + i * 5 : x) + w / 2, phase === 2 ? 18 : y + 15, String(v), 'mx-label mx-label-sm'); // 접은 뒤에는 접은 선과 겹치지 않게 위에
        x += w;
      });
      if (phase === 2) {
        for (var k = 1; k < n; k += 1) {
          var cx = 10 + k * (W / n);
          s.appendChild(ui.svg('line', { x1: cx, y1: 30, x2: cx, y2: 82, class: 'ap-fold-line' }));
        }
        for (var m = 0; m < n; m += 1) ui.text(s, 10 + m * (W / n) + W / (2 * n), 98, known ? avg + p.unit : '?', 'mx-label mx-label-accent');
      }
    }

    var joinBtn = ui.button('🧷 한 줄로 이어 붙이기', 'mx-btn primary', function () {
      phase = 1;
      joinBtn.hidden = true;
      foldBtn.hidden = false;
      ctx.say('종이띠를 한 줄로 이어 붙였어요.');
      draw();
    });
    var foldBtn = ui.button('📏 ' + n + '등분으로 접기', 'mx-btn primary', function () {
      phase = 2;
      foldBtn.hidden = true;
      ctx.praise();
      ctx.say(n + '등분으로 접었어요. 한 칸이 평균이에요.');
      draw();
      steps();
    });
    foldBtn.hidden = true;
    row.appendChild(joinBtn);
    row.appendChild(foldBtn);

    function steps() {
      ui.sequence(after, [
        function (s, go) {
          s.appendChild(ui.choiceQuestion({
            question: '① 자료의 값을 모두 더하면 얼마일까요?',
            choices: trio.sum,
            answer: 0,
            hint: '이어 붙인 종이띠 전체 길이예요',
            explain: p.values.join(' + ') + ' = ' + total,
            onSolved: go
          }));
        },
        function (s, go) {
          s.appendChild(ui.choiceQuestion({
            question: '② 자료의 수는 몇 개일까요?',
            choices: trio.count,
            answer: 0,
            hint: '표에 있는 친구가 몇 명인지 세어 봐요',
            explain: '자료는 ' + n + '개예요. 그래서 ' + n + '등분으로 접었어요.',
            onSolved: go
          }));
        },
        function (s, go) {
          var line = el('div', 'mx-formula');
          line.appendChild(el('span', 'mx-chip', '(평균) = (자료의 값을 모두 더한 수) ÷ (자료의 수)'));
          s.appendChild(line);
          s.appendChild(ui.choiceQuestion({
            question: '③ 평균 = ' + total + ' ÷ ' + n + ' = ?',
            choices: trio.mean,
            answer: 0,
            hint: '전체 길이를 칸의 수로 나누어 봐요',
            explain: '평균은 ' + ui.josa(avg + p.unit, 'ieyo') + '.',
            onSolved: function () {
              known = true;
              draw();
              go();
            }
          }));
        }
      ], done);
    }

    draw();
  }

  var CARD_STORY = '친구들이 만든 환경 카드 수를 종이띠로 나타냈어요.';

  var tab2 = practiceTab({
    num: 2,
    title: '2관 평균 구하기',
    icon: '📏',
    sub: '종이띠 → 공식',
    say: '2관이에요. 모두 더하고 자료의 수로 나누어 볼까요?',
    steps: ['모두 더해요 (6 + 5 + 2 + 3 = 16)', '자료의 수를 세어요 (4개)', '나누어요 (16 ÷ 4 = 4)'],
    why: ['📏 평균 구하기', '종이띠를 한 줄로 이어 붙인 다음, 자료의 수만큼 똑같이 접으면 한 칸이 평균이에요. 식으로는 (평균) = (자료의 값을 모두 더한 수) ÷ (자료의 수)예요. 0도 자료라서 함께 세어요.'],
    show: showData,
    picture: stripsBoard,
    peek: {
      label: '🔍 종이띠로 살펴보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: { values: [6, 5, 2, 3], unit: '장', story: CARD_STORY },
          makeNext: function () { return { values: A.makeLevelData(A.randInt(4, 5), 9), unit: '장', story: CARD_STORY }; },
          solve: stripProblem
        });
      }
    }
  });

  // ── 3관: 빠진 값을 막대로 맞추기 (살펴보기) ──
  // p: { values(빠진 자리는 null), mean }
  function missingPart(box, ctx, p, go) {
    var ui = ctx.ui;
    var el = ui.el;
    var days = P.DAYS.slice(0, p.values.length);
    var known = p.values;
    var target = p.mean;
    var lost = days[known.indexOf(null)];
    var knownVals = known.filter(function (v) { return v !== null; });
    var need = A.missingValue(knownVals, target, days.length);
    var guess = 5;
    var solved = false;
    var UNIT = 11;
    var H = 20 * UNIT + 66;
    box.appendChild(ui.guide('준서가 ' + days.length + '일 동안 읽은 책 쪽수예요. ' + lost + ' 기록이 지워졌어요. 평균이 ' + target + '쪽이라면 ' + lost + '에는 몇 쪽을 읽었을까요?'));
    var board = ui.board('0 0 320 ' + H, 'mx-board-wide');
    box.appendChild(board.wrap);
    var status = el('p', 'mx-question');
    box.appendChild(status);
    var row = el('div', 'mx-btn-row');
    var minus = ui.button('➖ 1쪽', 'mx-btn', function () { set(guess - 1); });
    var plus = ui.button('➕ 1쪽', 'mx-btn', function () { set(guess + 1); });
    row.appendChild(minus);
    row.appendChild(plus);
    box.appendChild(row);
    var after = el('div');
    box.appendChild(after);

    function set(v) {
      if (solved) return;
      guess = Math.max(0, Math.min(20, v));
      draw();
      if (A.sum(knownVals) + guess === target * days.length) {
        solved = true;
        ctx.praise();
        steps();
      }
    }

    function draw() {
      var s = board.svg;
      s.replaceChildren();
      var base = H - 26;
      days.forEach(function (d, i) {
        var v = known[i] === null ? guess : known[i];
        var x = 18 + i * 61;
        s.appendChild(ui.svg('rect', { x: x, y: base - v * UNIT, width: 40, height: v * UNIT, rx: 6, class: known[i] === null ? 'ap-bar ap-bar-missing' : 'ap-bar' }));
        ui.text(s, x + 20, base - 14, v + '쪽', 'mx-label mx-label-sm' + (known[i] === null ? ' mx-label-orange' : ''));
        ui.text(s, x + 20, base + 14, d, 'mx-label mx-label-sm');
      });
      var y = base - target * UNIT;
      s.appendChild(ui.svg('line', { x1: 4, y1: y, x2: 316, y2: y, class: 'ap-avg-line' }));
      ui.text(s, 6, 12, '평균 ' + target, 'mx-label mx-label-sm mx-label-purple', 'start');
      var total = A.sum(knownVals) + guess;
      var goal = target * days.length;
      status.textContent = '평균 ' + target + '쪽이 되려면 ' + days.length + '일 합이 ' + target + ' × ' + days.length + ' = ' + goal + '쪽이어야 해요. 지금 합: ' + total + '쪽' + (total === goal ? ' ✅' : total < goal ? ' (모자라요)' : ' (넘쳐요)');
    }

    function steps() {
      after.appendChild(ui.choiceQuestion({
        question: '식으로도 확인해요. ' + target * days.length + ' − (' + knownVals.join(' + ') + ') = ?',
        choices: [String(need)].concat([[1, 2], [-1, 1], [-2, -1]][need > 2 ? A.randInt(0, 2) : 0].map(function (d) { return String(need + d); })),
        answer: 0,
        hint: '괄호 안의 수를 먼저 더해 봐요',
        explain: lost + '에는 ' + need + '쪽을 읽었어요. (평균 × 자료의 수) − (나머지의 합)으로 구할 수 있어요.',
        onSolved: go
      }));
    }

    draw();
  }

  // 다른 수로: 평균 8~12쪽, 빠진 날은 평균과 다른 수
  function makeMissingPart() {
    for (;;) {
      var mean = A.randInt(8, 12);
      var values = P.around(5, mean);
      var at = A.randInt(0, 4);
      if (values[at] === mean) continue;
      values[at] = null;
      return { values: values, mean: mean };
    }
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 평균 활용',
    icon: '⚖️',
    sub: '비교·빠진 값',
    say: '3관이에요. 평균으로 비교하고, 지워진 기록도 찾아볼까요?',
    steps: ['사람 수가 다르면 평균으로 견주어요', '모두 더한 수 = 평균 × 자료의 수 (5 × 4 = 20)', '빠진 값 = 모두 더한 수 − 나머지 (20 − 13 = 7)'],
    why: ['⚖️ 평균으로 비교하고 빠진 값 찾기', '사람 수가 다른 두 모둠은 합계로 비교하면 공평하지 않아요. 한 사람당 점수인 평균으로 비교해요. 평균을 알면 (평균) × (자료의 수)로 전체 합을 알 수 있어서, 지워진 기록도 찾을 수 있어요.'],
    show: showData,
    picture: function (ui, pic) { return pic.type === 'bars' ? barsBoard(ui, pic) : stripsBoard(ui, pic); },
    peek: {
      label: '🔍 막대로 살펴보기',
      render: function (box, ctx) {
        explore(box, ctx, { first: { values: [12, 15, 8, null, 10], mean: 11 }, makeNext: makeMissingPart, solve: missingPart });
      }
    }
  });

  global.AverageLabsA = { tab1: tab1, tab2: tab2, tab3: tab3 };
})(typeof window !== 'undefined' ? window : globalThis);
