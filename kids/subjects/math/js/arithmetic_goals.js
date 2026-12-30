// ✅ 덧셈·뺄셈 탐험대의 「끝났다」 신호 — 전역 ArithmeticGoals (docs/vacation_plan_spec.md §1-2)
// 활동마다 정한 횟수를 채우면 그 탭에 ✅가 남고, 로비 방학 계획 카드에도 한 관으로 센다. 보석은 새로 주지 않는다.
(function (global) {
  'use strict';
  var ADD = [
    { id: 'strategy', name: '10 만들어 더하기', times: 3, unit: '번' },
    { id: 'train', name: '세 수 기차', times: 3, unit: '번' },
    { id: 'partner', name: '짝꿍 풍선', times: 3, unit: '번' },
    { id: 'story', name: '그림 문장제', times: 3, unit: '번' },
    { id: 'bingo', name: '10 빙고', times: 1, unit: '판' },
    { id: 'quiz', name: '개념 퀴즈', times: 6, unit: '문제' }
  ];
  // 순서가 방학 기록의 칸 번호라 끼워 넣지 않고 뒤에 붙인다
  var SUB = ADD.filter(function (g) { return g.id !== 'story'; })
    .map(function (g) { return g.id === 'strategy' ? Object.assign({}, g, { name: '두 방법 비교' }) : g; });
  function goalsOf(subtract) { return subtract ? SUB : ADD; }
  function keyOf(subtract) { return subtract ? 'cpa_sub' : 'cpa_add'; }

  // create({ goals, progress, tabOf(id) → 탭 단추, note }) → { hit(id), show(id) }
  function create(o) {
    var counts = {}; // 이번에 연 화면에서 한 횟수
    var shown = '';
    function indexOf(id) { for (var i = 0; i < o.goals.length; i += 1) if (o.goals[i].id === id) return i; return -1; }
    function badge(id) {
      var tab = o.tabOf(id);
      if (!tab || !o.progress.isLabDone(indexOf(id)) || tab.dataset.goal === 'done') return;
      tab.dataset.goal = 'done';
      tab.textContent += ' ✅';
    }
    function show(id) {
      shown = id;
      if (!o.note) return;
      var i = indexOf(id);
      var g = o.goals[i];
      var n = counts[id] || 0;
      o.note.hidden = !g;
      if (!g) return;
      o.note.textContent = o.progress.isLabDone(i) ? '✅ ' + g.name + ' 활동을 마쳤어요!'
        : g.name + ': ' + g.times + g.unit + ' 하면 ✅ · 지금 ' + n + g.unit;
    }
    o.goals.forEach(function (g) { badge(g.id); });
    return {
      show: show,
      hit: function (id) {
        var i = indexOf(id);
        if (i < 0) return;
        counts[id] = (counts[id] || 0) + 1;
        if (counts[id] === o.goals[i].times) { o.progress.markLab(i); badge(id); }
        if (shown === id) show(id);
      }
    };
  }

  // arithmetic_cpa.js의 initPage가 부른다. 그 전에 온 신호는 없다
  var page = null;
  function init(subtract) {
    var doc = global.document;
    var nav = doc.querySelector('.cpa-nav');
    if (!nav || !global.MathExplorer || !global.MathExplorer.openProgress) return;
    var note = doc.createElement('p');
    note.className = 'cpa-goal';
    note.setAttribute('role', 'status');
    nav.after(note);
    var goals = goalsOf(subtract);
    page = create({
      goals: goals, note: note,
      progress: global.MathExplorer.openProgress({ key: keyOf(subtract), labs: goals, reward: false }),
      tabOf: function (id) { return doc.querySelector('[data-panel="panel-' + id + '"]'); }
    });
    page.show('strategy'); // 처음 열려 있는 탭
  }
  global.ArithmeticGoals = {
    goalsOf: goalsOf, keyOf: keyOf, create: create, init: init,
    hit: function (id) { if (page) page.hit(id); },
    show: function (id) { if (page) page.show(id); }
  };
})(typeof window !== 'undefined' ? window : globalThis);
