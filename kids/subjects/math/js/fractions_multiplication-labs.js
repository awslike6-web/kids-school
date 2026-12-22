// 5-2 수학 2단원 분수의 곱셈: 1~6관·퀴즈 배틀 (FracMulLabs) — docs/math_5-2_fracmul_spec.md
// 관마다 연습이 먼저(MathPracticeTab), 옛 화면의 피자·개구리·투구·털실·창문·가위 활동은 접힌 [🔍 살펴보기] 안에 있다
(function (global) {
  'use strict';

  var C = global.FracMulCore;
  var DRAW = global.FracMulDraw;
  var put = DRAW.put;
  var practiceTab = global.MathPracticeTab.create(C).practiceTab;

  // 버튼 여럿 중 하나 고르기
  function chooser(ui, items, onPick) {
    var row = ui.el('div', 'fm-row');
    var btns = items.map(function (label, i) {
      var b = ui.button(label, 'mx-btn', function () { mark(i); onPick(i); });
      row.appendChild(b);
      return b;
    });
    function mark(i) { btns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); }); }
    mark(0);
    return row;
  }

  // 단계를 하나씩 넘기는 활동. stages: [{ draw(ui) → 그림, text, next: 다음 버튼 글 }]
  function stepper(box, ctx, stages) {
    var ui = ctx.ui;
    var at = 0;
    var stage = ui.el('div', 'fm-stage');
    stage.setAttribute('aria-live', 'polite');
    var row = ui.el('div', 'mx-btn-row');
    box.appendChild(stage);
    box.appendChild(row);
    function show(aloud) {
      var s = stages[at];
      stage.replaceChildren(s.draw(ui), put(ui, 'fm-talk', s.text));
      row.replaceChildren();
      if (at < stages.length - 1) row.appendChild(ui.button(s.next, 'mx-btn primary', function () { at += 1; show(true); }));
      if (at > 0) row.appendChild(ui.button('🔄 처음으로', 'mx-btn', function () { at = 0; show(false); }));
      if (aloud) ctx.say(s.text);
    }
    show(false);
  }
  function icons(text) { return function (ui) { return ui.el('div', 'fm-icons', text); }; }

  /* ── 1관 피자 복제기 ── */

  var PIZZAS = [{ icon: '🍕', n: 1, d: 3, m: 2 }, { icon: '🧀', n: 1, d: 4, m: 3 }, { icon: '🍄', n: 2, d: 5, m: 2 }];

  function renderPizza(box, ctx) {
    var ui = ctx.ui;
    var now = PIZZAS[0];
    var m = now.m;
    var stage = ui.el('div');
    var less = ui.button('➖ 줄이기', 'mx-btn', function () { m -= 1; show(true); });
    var more = ui.button('➕ 한 번 더', 'mx-btn primary', function () { m += 1; show(true); });
    function show(aloud) {
      var total = now.n * m;
      var f = now.n + '/' + now.d;
      var raw = total + '/' + now.d;
      var last = C.tok(total, now.d);
      stage.replaceChildren(DRAW.pizza(ui, now.d, total), put(ui, 'fm-talk', f + ' × ' + m + ' = ' + raw + (raw === last ? '' : ' = ' + last)));
      less.disabled = m <= 1;
      more.disabled = m >= 6;
      if (aloud) ctx.say(f + '씩 ' + m + '번이면 ' + now.d + '분의 1조각이 ' + total + '개예요.');
    }
    box.appendChild(chooser(ui, PIZZAS.map(function (p) { return p.icon + ' ' + p.n + '/' + p.d; }), function (i) { now = PIZZAS[i]; m = now.m; show(false); }));
    box.appendChild(stage);
    var row = ui.el('div', 'mx-btn-row');
    row.appendChild(less);
    row.appendChild(more);
    box.appendChild(row);
    show(false);
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 피자 복제기',
    icon: '🍕',
    sub: '진분수 × 자연수',
    say: '1관이에요. 조각의 크기는 그대로 두고 조각의 수를 세어 볼까요?',
    steps: ['분모는 그대로 두어요', '분자에만 자연수를 곱해요 (1/3 × 2 = 2/3)', '분모와 자연수를 같은 수로 나눌 수 있으면 먼저 나눠요'],
    why: ['🍕 왜 분자에만 곱할까요', '분모는 조각의 크기이고 분자는 조각의 수예요. 1/3을 2번 모아도 조각의 크기는 바뀌지 않고 조각의 수만 2배가 돼요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 피자로 살펴보기', render: renderPizza }
  });

  /* ── 2관 수직선 징검다리 ── */

  function frog(k) { return function (ui) { return DRAW.jump(ui, 2, 5, k, 2); }; }
  function renderFrog(box, ctx) {
    stepper(box, ctx, [
      { draw: frog(0), text: '🐸 개구리가 2/5씩 3번 뛰려고 해요.', next: '🐸 점프!' },
      { draw: frog(1), text: '첫 번째 점프! 2/5에 왔어요.', next: '🐸 점프!' },
      { draw: frog(2), text: '두 번째 점프! 4/5에 왔어요.', next: '🐸 점프!' },
      { draw: frog(3), text: '세 번째 점프! 1을 넘어서 6/5에 왔어요. 5/5는 1이니까 6/5 = 1과 1/5' }
    ]);
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 수직선 징검다리',
    icon: '🐸',
    sub: '가분수를 대분수로',
    say: '2관이에요. 1을 넘으면 어떻게 나타낼까요?',
    steps: ['분자에 자연수를 곱해요 (2/5 × 3 = 6/5)', '분자를 분모로 나눠요. 몫이 자연수 부분이에요', '나머지가 분자예요 (6/5 = 1과 1/5)'],
    why: ['🐸 왜 대분수로 바꿀까요', '5/5는 1과 같아요. 6/5에서 5/5를 꺼내면 1이 되고 1/5이 남아요. 대분수로 쓰면 1보다 얼마나 큰지 바로 보여요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 개구리와 뛰어 보기', render: renderFrog }
  });

  /* ── 3관 가분수 투구 ── */

  function renderHelmet(box, ctx) {
    stepper(box, ctx, [
      { draw: icons('🏺 + 🧪🧪'), text: '가득 찬 1병과 작은 잔 2개, 1과 2/3병이에요. 작은 잔 3개가 1병이에요.', next: '🪖 가분수 투구 씌우기' },
      { draw: icons('🧪🧪🧪 🧪🧪'), text: '1병을 작은 잔 3개로 바꾸었어요. 모두 5잔, 1과 2/3 = 5/3', next: '✖️ 2배로 만들기' },
      { draw: icons('🧪🧪🧪🧪🧪 🧪🧪🧪🧪🧪'), text: '잔이 2배가 되었어요. 5/3 × 2 = 10/3', next: '🏺 병에 다시 담기' },
      { draw: icons('🏺🏺🏺 + 🧪'), text: '3잔씩 담으면 3병이 되고 1잔이 남아요. 10/3 = 3과 1/3' }
    ]);
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 가분수 투구',
    icon: '🪖',
    sub: '대분수 × 자연수',
    say: '3관이에요. 대분수를 가분수로 바꾸고 곱해 볼까요?',
    steps: ['대분수를 가분수로 바꿔요 (1과 2/3 = 5/3)', '분자에 자연수를 곱해요 (5/3 × 2 = 10/3)', '대분수로 정리해요 (3과 1/3)'],
    why: ['🪖 왜 가분수로 바꿀까요', '1과 2/3의 자연수 부분과 분수 부분에 모두 2를 곱해야 해요. 가분수 5/3로 바꾸면 분자에 한 번만 곱하면 되어서 빠뜨리지 않아요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 병과 잔으로 살펴보기', render: renderHelmet }
  });

  /* ── 4관 무지개 털실 ── */

  function renderYarn(box, ctx) {
    stepper(box, ctx, [
      { draw: function (ui) { return DRAW.yarn(ui, 1, 1, '6 m'); }, text: '길이가 6 m인 털실이에요. 6 m의 2/3는 몇 m일까요?', next: '✂️ 3도막으로 나누기' },
      { draw: function (ui) { return DRAW.yarn(ui, 3, 0, '2 m'); }, text: '똑같이 3도막으로 나누면 한 도막은 6 ÷ 3 = 2, 2 m예요.', next: '🎁 2도막 가져오기' },
      { draw: function (ui) { return DRAW.yarn(ui, 3, 2, '2 m'); }, text: '2도막을 가져오면 2 × 2 = 4, 4 m예요. 6 × 2/3 = 4' }
    ]);
  }

  var tab4 = practiceTab({
    num: 4,
    title: '4관 무지개 털실',
    icon: '🧶',
    sub: '자연수 × 진분수',
    say: '4관이에요. 전체를 똑같이 나눈 다음 몇 도막인지 볼까요?',
    steps: ['자연수를 분모로 나눠요 (6 × 2/3 → 6 ÷ 3 = 2)', '거기에 분자를 곱해요 (2 × 2 = 4)', '나누어떨어지지 않으면 자연수와 분자를 곱해 분자에 써요'],
    why: ['🧶 전체의 몇 분의 몇', '6의 2/3는 6을 똑같이 3으로 나눈 것 중 2예요. 1보다 작은 수를 곱하면 처음 수보다 작아져요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 털실로 살펴보기', render: renderYarn }
  });

  /* ── 5관 크리스털 창문 ── */

  var GLASSES = [{ a: 2, x: 1, b: 3, y: 1 }, { a: 3, x: 1, b: 4, y: 1 }, { a: 2, x: 1, b: 4, y: 1 }];

  function renderGlass(box, ctx) {
    var ui = ctx.ui;
    var holder = ui.el('div');
    box.appendChild(chooser(ui, GLASSES.map(function (g) { return '1/' + g.a + ' × 1/' + g.b; }), function (i) { open(GLASSES[i]); }));
    box.appendChild(holder);
    function open(g) {
      holder.replaceChildren();
      stepper(holder, ctx, [
        { draw: function (u) { return DRAW.glass(u, g, true); }, text: '파란빛은 창문의 1/' + g.a + ', 노란빛은 창문의 1/' + g.b + '을 비춰요.', next: '✨ 겹친 칸 보기' },
        { draw: function (u) { return DRAW.glass(u, g); }, text: '창문은 ' + g.a + ' × ' + g.b + ' = ' + g.a * g.b + '칸이고 겹친 곳은 1칸이에요. 1/' + g.a + ' × 1/' + g.b + ' = 1/' + g.a * g.b }
      ]);
    }
    open(GLASSES[0]);
  }

  var tab5 = practiceTab({
    num: 5,
    title: '5관 크리스털 창문',
    icon: '🪟',
    sub: '분수의 분수',
    say: '5관이에요. 두 빛이 겹친 칸을 찾아볼까요?',
    steps: ['분모끼리 곱하면 전체 칸 수예요', '분자끼리 곱하면 겹친 칸 수예요', '1/2 × 1/3 = 1/6'],
    why: ['🪟 분모끼리, 분자끼리', '1/2의 1/3은 2로 나눈 것을 다시 3으로 나눈 거예요. 전체를 2 × 3 = 6칸으로 나눈 것 중 1칸이라서 1/6이에요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 창문에 빛 비춰 보기', render: renderGlass }
  });

  /* ── 6관 번개 약분 ── */

  // before: 자를 수 있는 식, after: 자른 식 (빨간 짝을 누르면 자른다)
  var CUTS = [
    { name: '3/4 × 2/7', o: { n: 3, a: 4, m: 2, b: 7 }, tell: '4와 2는 둘 다 2로 나눌 수 있어요. 빨간 수를 눌러 봐요.', done: '4는 2가 되고 2는 1이 되었어요. 3/4 × 2/7 = 3/14' },
    { name: '2와 1/3 × 1과 1/5', o: { n: 7, a: 3, m: 6, b: 5 }, tell: '가분수로 바꾸면 7/3 × 6/5. 3과 6은 둘 다 3으로 나눌 수 있어요. 빨간 수를 눌러 봐요.', done: '3은 1이 되고 6은 2가 되었어요. 7/3 × 6/5 = 14/5 = 2와 4/5' }
  ];

  function renderCut(box, ctx) {
    var ui = ctx.ui;
    var stage = ui.el('div', 'fm-stage');
    stage.setAttribute('aria-live', 'polite');
    box.appendChild(chooser(ui, CUTS.map(function (c) { return c.name; }), function (i) { open(CUTS[i], false); }));
    box.appendChild(stage);
    function open(c, cut) {
      var o = c.o;
      var g = C.gcd(o.a, o.m);
      var expr = ui.el('div', 'fm-expr');
      function part(n, red) {
        if (!red) return ui.el('span', 'fm-part', String(n));
        if (!cut) return ui.button(String(n), 'fm-part fm-cut-btn is-red', function () { open(c, true); ctx.say(c.done); });
        var p = ui.el('span', 'fm-part');
        p.appendChild(ui.el('del', '', String(n)));
        p.appendChild(ui.el('strong', '', String(n / g)));
        return p;
      }
      function frac(a, b) {
        var f = ui.el('span', 'fm-frac');
        f.appendChild(a);
        f.appendChild(ui.el('span', 'fm-bar'));
        f.appendChild(b);
        return f;
      }
      expr.appendChild(frac(part(o.n, false), part(o.a, true)));
      expr.appendChild(ui.el('span', 'fm-times', '×'));
      expr.appendChild(frac(part(o.m, true), part(o.b, false)));
      stage.replaceChildren(expr, put(ui, 'fm-talk', cut ? '✂️ ' + c.done : c.tell));
      if (cut) stage.appendChild(ui.button('🔄 다시 자르기', 'mx-btn', function () { open(c, false); }));
    }
    open(CUTS[0], false);
  }

  var tab6 = practiceTab({
    num: 6,
    title: '6관 번개 약분',
    icon: '✂️',
    sub: '분수 × 분수',
    say: '6관이에요. 곱하기 전에 같은 수로 나눌 수 있는 짝을 찾아볼까요?',
    steps: ['대분수는 가분수로 바꿔요', '한쪽 분모와 다른 쪽 분자를 같은 수로 나눠요', '분모끼리, 분자끼리 곱해요 (3/4 × 2/7 = 3/14)'],
    why: ['✂️ 왜 먼저 나눌까요', '곱한 뒤에 약분해도 답은 같아요. 하지만 먼저 나누면 수가 작아져서 계산이 쉬워요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 가위로 잘라 보기', render: renderCut }
  });

  function start() {
    global.MathExplorer.mount({
      key: 'fracmul52',
      fractions: true,
      labs: [tab1, tab2, tab3, tab4, tab5, tab6],
      quiz: global.MathExplorerQuiz.create({
        grade: '5-2',
        unit: '2. 분수의 곱셈',
        title: '🏆 분수의 곱셈 퀴즈 배틀',
        intro: '분수의 곱셈 퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  if (global.document) {
    if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  global.FracMulLabs = { PIZZAS: PIZZAS, GLASSES: GLASSES, CUTS: CUTS };
})(typeof window !== 'undefined' ? window : globalThis);
