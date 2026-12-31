// 5-2 수학 1단원 수의 범위와 올림·버림·반올림: 1~5관·교과서 보기·퀴즈 배틀 (RangeLabs) — docs/math_5-2_ranges_spec.md
// 관마다 연습이 먼저(MathPracticeTab), 옛 화면의 수직선·언덕·생활 활동은 접힌 [🔍 살펴보기] 안에 있다
(function (global) {
  'use strict';

  var C = global.RangeCore;
  var DRAW = global.RangeDraw;
  var practiceTab = global.MathPracticeTab.create(C).practiceTab;

  // 버튼 여럿 중 하나 고르기. items: [글자], 처음에는 first번째가 눌린 모양
  function chooser(ui, items, first, onPick) {
    var row = ui.el('div', 're-row');
    var btns = items.map(function (label, i) {
      var b = ui.button(label, 'mx-btn', function () { show(i); onPick(i); });
      row.appendChild(b);
      return b;
    });
    function show(i) { btns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); }); }
    if (first !== null) show(first);
    return row;
  }
  function live(ui, cls) {
    var p = ui.el('p', cls || 're-talk');
    p.setAttribute('aria-live', 'polite');
    return p;
  }

  /* ── 1관 살펴보기: 수직선 공작소 ── */

  var SCENES = [
    { icon: '🏃', name: '20세 이상', range: C.rangeOf('ge', 20), key: 'ge', from: 15, to: 25, cards: [18, 19, 20, 21, 24] },
    { icon: '🧳', name: '10 kg 이하', range: C.rangeOf('le', 10), key: 'le', from: 5, to: 15, cards: [8, 9, 10, 11, 13] },
    { icon: '🛷', name: '38 kg 초과', range: C.rangeOf('gt', 38), key: 'gt', from: 34, to: 44, cards: [36, 37, 38, 39, 41] },
    { icon: '❄️', name: '30 ℃ 미만', range: C.rangeOf('lt', 30), key: 'lt', from: 25, to: 35, cards: [27, 29, 30, 31, 33] },
    { icon: '👕', name: '125 이상 135 미만', range: C.band(125, true, 135, false), from: 120, to: 140, cards: [124, 125, 130, 134, 135, 136] },
    { icon: '🏋️', name: '60 초과 70 이하', range: C.band(60, false, 70, true), from: 55, to: 75, cards: [58, 60, 65, 70, 71] }
  ];

  function sceneText(s) {
    if (s.key) return C.meaning(s.key, (s.range.min || s.range.max).n);
    return [s.range.min, s.range.max].map(function (e) { return C.josa(e.n, 'eun') + ' ' + (e.closed ? '들어가요' : '들어가지 않아요'); }).join('. ') + '.';
  }

  function renderLine(box, ctx) {
    var ui = ctx.ui;
    var stage = ui.el('div');
    box.appendChild(chooser(ui, SCENES.map(function (s) { return s.icon + ' ' + s.name; }), 0, function (i) { open(SCENES[i], true); }));
    box.appendChild(stage);
    function open(s, aloud) {
      stage.replaceChildren();
      stage.appendChild(DRAW.line(ui, s));
      stage.appendChild(ui.el('p', 'mx-note', sceneText(s)));
      stage.appendChild(ui.guide('수 카드를 눌러 범위에 들어가는지 알아봐요.'));
      var row = ui.el('div', 're-row re-cards');
      var talk = live(ui);
      s.cards.forEach(function (n) {
        var b = ui.button(String(n), 'mx-btn', function () {
          var ok = C.inRange(s.range, n);
          b.classList.add(ok ? 'is-in' : 'is-out');
          var text = C.josa(n, 'eun') + ' 「' + C.phrase(s.range) + '」에 ' + (ok ? '들어가요.' : '들어가지 않아요.');
          talk.textContent = (ok ? '⭕ ' : '✖ ') + text;
          ctx.say(text);
        });
        row.appendChild(b);
      });
      stage.appendChild(row);
      stage.appendChild(talk);
      if (aloud) ctx.say(sceneText(s));
    }
    open(SCENES[0], false);
  }

  var tab1 = practiceTab({
    num: 1,
    title: '1관 수의 범위',
    icon: '📏',
    sub: '이상·이하·초과·미만',
    say: '1관이에요. 기준이 되는 수가 들어가는지 잘 살펴볼까요?',
    steps: ['이상·이하: 기준 수도 들어가요 ●', '초과·미만: 기준 수는 빠져요 ○', '이상·초과는 큰 쪽, 이하·미만은 작은 쪽'],
    why: ['📏 이상·이하와 초과·미만', '20과 같거나 큰 수를 20 이상인 수, 20보다 큰 수를 20 초과인 수라고 해요. 둘의 다른 점은 20이 들어가는지예요. 이하와 미만도 마찬가지예요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 수직선으로 살펴보기', render: renderLine }
  });

  /* ── 2관 올림 · 3관 버림: 자연수로 한 가지씩 (숙제와 같은 차례) ── */

  var UNITS = [10, 100, 1000];

  // 살펴보기: 자리를 골라 수를 가르고, 남는 수를 올리거나 버린 결과를 본다
  function renderSplit(way) {
    return function (box, ctx) {
      var ui = ctx.ui;
      var n = 2045;
      var unit = 100;
      var stage = ui.el('div');
      var talk = live(ui, 're-talk re-big');
      function show() {
        stage.replaceChildren(DRAW.split(ui, { n: n, unit: unit }));
        talk.textContent = C.comma(n) + ' → ' + C.comma(C[way](n, unit));
      }
      box.appendChild(chooser(ui, UNITS.map(function (u) { return C.PLACES[u] + '까지'; }), 1, function (i) { unit = UNITS[i]; show(); }));
      box.appendChild(stage);
      box.appendChild(talk);
      box.appendChild(ui.button('🎲 다른 수로', 'mx-btn', function () { n = C.mixed(4, 1000, way); show(); }));
      show();
    };
  }

  function carryTab(o) {
    return practiceTab({
      num: o.num, title: o.title, icon: o.icon, sub: o.sub, say: o.say, steps: o.steps, why: o.why,
      head: function (ui) { return ui.guide(o.mean); },
      picture: DRAW.picture,
      peek: { label: '🔍 자리를 바꿔 살펴보기', render: renderSplit(o.way) }
    });
  }

  var tab2 = carryTab({
    num: 2, way: 'up',
    title: '2관 올림',
    icon: '⬆️',
    sub: '남으면 올려요',
    say: '2관이에요. 구하려는 자리 아래에 남는 수가 있는지 볼까요?',
    mean: '올림: 구하려는 자리 아래 수를 올려서 나타내는 방법',
    steps: ['구하려는 자리 아래를 봐요 (2,045 → 백의 자리면 45)', '조금이라도 남으면 그 자리를 1 크게 해요', '아래는 모두 0으로 써요 (2,100)'],
    why: ['⬆️ 언제 올림을 쓸까요', '물건을 모두 담거나 돈이 모자라지 않게 낼 때 써요. 1개만 남아도 상자가 하나 더 있어야 하니까 올려요.']
  });

  var tab3 = carryTab({
    num: 3, way: 'down',
    title: '3관 버림',
    icon: '⬇️',
    sub: '남아도 버려요',
    say: '3관이에요. 구하려는 자리 아래에 남는 수는 버려 볼까요?',
    mean: '버림: 구하려는 자리 아래 수를 버려서 나타내는 방법',
    steps: ['구하려는 자리 아래를 봐요 (2,098 → 백의 자리면 98)', '아무리 많이 남아도 버려요', '아래는 모두 0으로 써요 (2,000)'],
    why: ['⬇️ 언제 버림을 쓸까요', '다 찬 상자만 팔거나 동전을 지폐로 바꿀 때 써요. 9개가 남아도 10개가 안 되면 한 상자를 채울 수 없으니까 버려요.']
  });

  /* ── 4관 살펴보기: 반올림 언덕 ── */

  // make(숫자) → [원래 수, 반올림한 수]. 보는 자리의 숫자만 바뀐다
  var SCOPES = [
    { name: '십의 자리까지', look: '일의 자리', make: function (d) { return [220 + d, C.round(220 + d, 10)].map(C.comma); } },
    { name: '백의 자리까지', look: '십의 자리', make: function (d) { return [208 + d * 10, C.round(208 + d * 10, 100)].map(C.comma); } },
    { name: '천의 자리까지', look: '백의 자리', make: function (d) { return [24082 + d * 100, C.round(24082 + d * 100, 1000)].map(C.comma); } },
    { name: '소수 첫째 자리까지', look: '소수 둘째 자리', make: function (d) { return ['3.7' + d, C.dec(C.round(3700 + d * 10, 100))]; } }
  ];

  function renderHill(box, ctx) {
    var ui = ctx.ui;
    var scope = SCOPES[0];
    var digit = 8;
    var hill = DRAW.hill(ui);
    var head = ui.el('p', 'mx-note');
    var talk = live(ui, 're-talk re-big');
    function show(aloud) {
      var got = scope.make(digit);
      head.textContent = scope.name + ' 나타내려면 ' + scope.look + ' 숫자를 봐요.';
      hill.roll(digit);
      talk.textContent = got[0] + ' → ' + got[1];
      if (aloud) ctx.say(C.josa(digit, 'eun') + ' ' + (digit >= 5 ? '5이거나 5보다 크니까 올려요.' : '5보다 작으니까 버려요.'));
    }
    box.appendChild(chooser(ui, SCOPES.map(function (s) { return s.name; }), 0, function (i) { scope = SCOPES[i]; show(false); }));
    box.appendChild(head);
    box.appendChild(hill.wrap);
    box.appendChild(talk);
    box.appendChild(ui.guide('숫자를 골라 구슬을 굴려 봐요.'));
    var digits = chooser(ui, ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'], digit, function (i) { digit = i; show(true); });
    digits.classList.add('re-digits');
    box.appendChild(digits);
    show(false);
  }

  var tab4 = practiceTab({
    num: 4,
    title: '4관 반올림 언덕',
    icon: '⛰️',
    sub: '5부터 올려요',
    say: '4관이에요. 구하려는 자리 바로 아래 숫자를 살펴볼까요?',
    steps: ['구하려는 자리 바로 아래 숫자를 봐요 (4,785 → 백의 자리면 8)', '0, 1, 2, 3, 4면 버려요', '5, 6, 7, 8, 9면 올려요 (4,800)'],
    why: ['⛰️ 왜 5부터 올릴까요', '0부터 9까지 숫자 열 개를 반으로 나누면 0, 1, 2, 3, 4와 5, 6, 7, 8, 9예요. 앞의 다섯은 버리고 뒤의 다섯은 올려서 가까운 쪽으로 나타내는 방법이 반올림이에요.'],
    picture: DRAW.picture,
    peek: { label: '🔍 언덕에서 굴려 보기', render: renderHill }
  });

  /* ── 5관 살펴보기: 상자·지폐·관중 ── */

  var SHOPS = [
    { icon: '🏅', name: '올림: 배지 상자', label: '배지 수', unit: '개', start: 352, max: 9999, sizes: [10, 100], sizeText: function (n) { return n + '개씩'; },
      tell: function (n, k) {
        var rest = n % k;
        var full = C.down(n, k) / k;
        return ['📦 ' + C.comma(C.up(n, k) / k) + '상자가 있어야 해요', C.comma(full) + '상자가 차고 ' + (rest ? rest + '개가 남아 1상자가 더 있어야 해요.' : '남는 배지가 없어요.')];
      } },
    { icon: '💰', name: '버림: 지폐 바꾸기', label: '모은 동전', unit: '원', start: 18450, max: 999999, sizes: [1000, 10000], sizeText: function (n) { return C.comma(n) + '원 지폐'; },
      tell: function (n, k) {
        return ['💵 ' + C.comma(C.down(n, k)) + '원까지 바꿔요', C.comma(k) + '원짜리 ' + C.down(n, k) / k + '장이에요. ' + (n % k ? C.comma(n % k) + '원은 동전으로 남아요.' : '남는 동전이 없어요.')];
      } },
    { icon: '🏟️', name: '반올림: 관중 수', label: '온 사람', unit: '명', start: 24682, max: 999999, sizes: [1000, 100], sizeText: function (n) { return n === 1000 ? '천의 자리까지' : '백의 자리까지'; },
      tell: function (n, k) {
        var d = C.below(n, k);
        return ['📰 약 ' + C.comma(C.round(n, k)) + '명이 왔어요', (k === 1000 ? '백' : '십') + '의 자리 숫자가 ' + d + '. ' + (d >= 5 ? '5이거나 5보다 크니까 올려요.' : '5보다 작으니까 버려요.')];
      } }
  ];

  function renderShops(box, ctx) {
    var ui = ctx.ui;
    SHOPS.forEach(function (shop) {
      var card = ui.el('div', 're-shop');
      var size = shop.sizes[0];
      card.appendChild(ui.el('h3', 're-shop-name', shop.icon + ' ' + shop.name));
      var line = ui.el('label', 're-input-row', shop.label + ' ');
      var input = ui.el('input', 're-input');
      input.type = 'number';
      input.setAttribute('inputmode', 'numeric');
      input.value = String(shop.start);
      line.appendChild(input);
      line.appendChild(ui.el('span', '', ' ' + shop.unit));
      card.appendChild(line);
      card.appendChild(chooser(ui, shop.sizes.map(shop.sizeText), 0, function (i) { size = shop.sizes[i]; show(); }));
      var big = live(ui, 're-talk re-big');
      var small = ui.el('p', 'mx-note');
      card.appendChild(big);
      card.appendChild(small);
      function show() {
        var n = Math.floor(Number(input.value));
        var ok = n >= 1 && n <= shop.max;
        var got = ok ? shop.tell(n, size) : ['1부터 ' + C.comma(shop.max) + '까지 넣어 봐요', ''];
        big.textContent = got[0];
        small.textContent = got[1];
      }
      input.addEventListener('input', show);
      show();
      box.appendChild(card);
    });
  }

  var tab5 = practiceTab({
    num: 5,
    title: '5관 올림·버림·반올림',
    icon: '📦',
    sub: '생활에서 쓰기',
    say: '5관이에요. 남는 것을 어떻게 할지 생각하며 골라 볼까요?',
    steps: ['올림: 남는 것도 모두 넣어야 할 때 (352 → 360)', '버림: 다 찬 것만 셀 때 (847 → 840)', '반올림: 가까운 수로 말할 때 (228 → 230)'],
    why: ['📦 언제 무엇을 쓸까요', '물건을 모두 담거나 돈이 모자라지 않게 낼 때는 올림을 써요. 다 찬 상자만 팔거나 지폐로 바꿀 때는 버림을 써요. 사람 수처럼 큰 수를 알기 쉽게 말할 때는 반올림을 써요.'],
    peek: { label: '🔍 상자·지폐·관중 살펴보기', render: renderShops }
  });

  // 올림·버림 관을 끼워 넣기 전의 이름표. 이미 받은 ✅가 그대로 남는다
  tab4.id = '2관 반올림 언덕';
  tab5.id = '3관 올림·버림·반올림';

  /* ── 교과서 보기 ── */

  var PAGES = [
    ['1000032806', '1단원 시작'], ['1000032807', '10~11쪽 이상과 이하'], ['1000032808', '12~13쪽 초과와 미만'], ['1000032809', '14~15쪽 수의 범위 활용'],
    ['1000032810', '16~17쪽 올림'], ['1000032811', '18~19쪽 버림'], ['1000032812', '20~21쪽 반올림'], ['1000032813', '22~23쪽 올림·버림·반올림 활용'],
    ['1000032814', '24~25쪽 탐구 수학'], ['1000032815', '26쪽 얼마나 알고 있나요 ①'], ['1000032816', '27쪽 얼마나 알고 있나요 ②'],
    ['1000032817', '28쪽 얼마나 알고 있나요 ③'], ['1000032818', '29쪽 단원 마무리']
  ];

  function mountBook() {
    var doc = global.document;
    function $(id) { return doc.getElementById(id); }
    var at = 0;
    function show() {
      $('reBookImg').src = './images/minsu/5-2/1/' + PAGES[at][0] + '.jpg'; // 사진은 창을 열 때만 받는다
      $('reBookImg').alt = '교과서 ' + PAGES[at][1];
      $('reBookTitle').textContent = PAGES[at][1];
      $('reBookCount').textContent = (at + 1) + ' / ' + PAGES.length;
      $('reBookPrev').disabled = at === 0;
      $('reBookNext').disabled = at === PAGES.length - 1;
      $('reBookView').scrollTop = 0;
      $('reBookView').scrollLeft = 0;
    }
    function move(d) { at = Math.min(PAGES.length - 1, Math.max(0, at + d)); show(); }
    $('reBookOpen').addEventListener('click', function () { $('reBook').hidden = false; show(); });
    $('reBookClose').addEventListener('click', function () { $('reBook').hidden = true; });
    $('reBookPrev').addEventListener('click', function () { move(-1); });
    $('reBookNext').addEventListener('click', function () { move(1); });
    $('reBookImg').addEventListener('click', function () { $('reBookView').classList.toggle('is-big'); });
  }

  function start() {
    global.MathExplorer.mount({
      key: 'range52',
      labs: [tab1, tab2, tab3, tab4, tab5],
      quiz: global.MathExplorerQuiz.create({
        grade: '5-2',
        unit: '1. 수의 범위와 올림, 버림, 반올림',
        title: '🏆 수의 범위와 어림 퀴즈 배틀',
        intro: '수의 범위와 어림 퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
    mountBook();
  }

  if (global.document) {
    if (global.document.readyState === 'loading') global.document.addEventListener('DOMContentLoaded', start);
    else start();
  }

  global.RangeLabs = { PAGES: PAGES, SCENES: SCENES, SCOPES: SCOPES, SHOPS: SHOPS };
})(typeof window !== 'undefined' ? window : globalThis);
