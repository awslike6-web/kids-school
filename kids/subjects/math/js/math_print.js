// 수학 문제 인쇄방: 「혼자 풀기」 주관식 문제를 골라 A4로 뽑는다 (MathPrint, docs/math_solo_spec.md §10)
(function (global) {
  'use strict';
  var PER_PAGE = 8, ANSWERS_PER_PAGE = 16;
  // 문제 종류의 순서는 MathSoloProblems.makeOne(key, 자리)의 자리와 같다
  var UNITS = [
    { key: 'time2', title: '2-2 시각과 시간', kinds: ['몇 시간 몇 분 → 몇 분', '몇 분 → 몇 시간 몇 분', '걸린 시간 구하기'] },
    { key: 'add3', title: '3-1 세 자리 수 뺄셈', kinds: ['받아내림 두 번', '0이 있는 수에서 빼기', '이야기 문제'] },
    { key: 'divide3', title: '3-1 나눗셈', kinds: ['몇 번 뺄 수 있나', '똑같이 나누기 식 쓰기', '몇 개씩 담기 식 쓰기'] },
    { key: 'mul3', title: '3-1 두 자리 × 한 자리', kinds: ['일의 자리 올림', '올림 두 번', '이야기 문제'] },
    // 가운데 자리는 첫 자리와 같은 종류라 고르는 칸을 두지 않는다
    { key: 'mul32', title: '3-2 두 자리 × 두 자리', kinds: ['계산하기', null, '이야기 문제'] }
  ];

  // picks: [{ key, slot }] 고른 종류. 돌아가며 내고, 낼 문제가 남아 있는 동안은 같은 문제를 다시 내지 않는다
  function makeSheet(picks, count, rng) {
    var used = {}, kind, list = [], i, tries, pick, problem;
    for (i = 0; picks.length && i < count; i += 1) {
      pick = picks[i % picks.length];
      for (tries = 0; tries < 80; tries += 1) {
        problem = global.MathSoloProblems.makeOne(pick.key, pick.slot, [], rng);
        if (!used[problem.expr]) break;
      }
      // 그 종류의 문제를 다 썼으면 처음부터 다시 낸다
      kind = pick.key + pick.slot;
      if (used[problem.expr]) Object.keys(used).forEach(function (k) { if (used[k] === kind) delete used[k]; });
      used[problem.expr] = kind;
      list.push(problem);
    }
    return list;
  }

  function answerText(problem) {
    return problem.fields.map(function (f) {
      return [f.before === '=' ? '' : f.before, f.answer].join('') + f.after;
    }).join(' ');
  }

  global.MathPrint = { UNITS: UNITS, makeSheet: makeSheet, answerText: answerText };
  var doc = global.document;
  var pool = doc && doc.getElementById && doc.getElementById('pmUnits');
  if (!pool) return;

  var sheet = [], sheetNo = '';
  function byId(id) { return doc.getElementById(id); }
  function el(tag, cls, text, parent) {
    var node = doc.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    if (parent) parent.appendChild(node);
    return node;
  }
  function say(text) {
    byId('pmMsg').textContent = text;
    byId('pmMsg').hidden = !text;
  }

  function check(parent, text) {
    var label = el('label', '', '', parent);
    var box = el('input', '', '', label);
    box.type = 'checkbox';
    el('span', '', text, label);
    return box;
  }

  function buildPicker() {
    var want = new URLSearchParams(global.location.search).get('unit');
    if (!UNITS.some(function (u) { return u.key === want; })) want = null;
    UNITS.forEach(function (unit) {
      var set = el('fieldset', 'pm-unit', '', pool);
      var all = check(el('legend', '', '', set), unit.title);
      var boxes = [];
      unit.kinds.forEach(function (name, slot) {
        if (!name) return;
        var box = check(set, name);
        box.dataset.key = unit.key;
        box.dataset.slot = slot;
        box.checked = !want || want === unit.key;
        box.addEventListener('change', function () { mark(); draw(); });
        boxes.push(box);
      });
      function mark() {
        var on = boxes.filter(function (b) { return b.checked; }).length;
        all.checked = on === boxes.length;
        all.indeterminate = on > 0 && on < boxes.length;
      }
      all.addEventListener('change', function () {
        boxes.forEach(function (b) { b.checked = all.checked; });
        draw();
      });
      mark();
    });
  }

  function page(title, extra) {
    var node = el('div', 'a4-page pm-page' + (extra || ''), '', byId('print-container'));
    var head = el('div', 'pm-head', '', node);
    el('b', '', title, head);
    el('span', '', '문제지 번호 ' + sheetNo, head);
    return { node: node, head: head };
  }

  function draw() {
    var picks = [].filter.call(pool.querySelectorAll('input[data-key]'), function (b) { return b.checked; })
      .map(function (b) { return { key: b.dataset.key, slot: Number(b.dataset.slot) }; });
    sheet = makeSheet(picks, Number(byId('pmCount').value));
    sheetNo = String(1000 + Math.floor(Math.random() * 9000));
    byId('print-container').textContent = '';
    say('');
    if (!sheet.length) {
      el('div', 'loading', '위에서 풀 문제를 골라 주세요.', byId('print-container'));
      return;
    }
    var pages = Math.ceil(sheet.length / PER_PAGE), at, p, grid;
    for (at = 0; at < sheet.length; at += PER_PAGE) {
      p = page('수학 혼자 풀기 (' + (at / PER_PAGE + 1) + '/' + pages + ')');
      el('span', '', '이름 ____________  날짜 ____월 ____일', p.head);
      grid = el('div', 'pm-grid', '', p.node);
      sheet.slice(at, at + PER_PAGE).forEach(function (problem, i) {
        var box = el('div', 'pm-q', '', grid);
        var line = el('div', '', '', box);
        el('b', '', (at + i + 1) + '.', line);
        line.appendChild(doc.createTextNode((problem.note ? problem.note + ' ' : '') + problem.question));
        el('div', 'pm-work', '', box);
        var blanks = el('div', 'pm-blanks' + (problem.fields.length > 1 ? ' many' : ''), '', box);
        problem.fields.forEach(function (f) {
          el('span', '', f.before, blanks);
          el('span', 'pm-blank', '', blanks);
          el('span', '', f.after, blanks);
        });
      });
    }
    for (at = 0; at < sheet.length; at += ANSWERS_PER_PAGE) {
      p = page('정답과 풀이', ' pm-key');
      grid = el('div', 'pm-answers', '', p.node);
      sheet.slice(at, at + ANSWERS_PER_PAGE).forEach(function (problem, i) {
        var box = el('div', 'pm-a', '', grid);
        el('b', '', (at + i + 1) + '. ' + answerText(problem), box);
        problem.explain.forEach(function (text) { el('div', '', text, box); });
      });
    }
    withAnswers();
  }

  // 정답지를 빼면 종이에도 나오지 않게 한다
  function withAnswers() {
    [].forEach.call(doc.querySelectorAll('.pm-key'), function (node) { node.classList.toggle('no-print', !byId('pmAnswer').checked); });
  }

  function print() {
    if (!sheet.length) { say('풀 문제를 먼저 골라 주세요.'); return; }
    var ready = doc.fonts && doc.fonts.ready ? doc.fonts.ready : Promise.resolve();
    ready.then(function () { global.print(); });
  }

  buildPicker();
  byId('pmCount').addEventListener('change', draw);
  byId('pmAgain').addEventListener('click', draw);
  byId('pmAnswer').addEventListener('change', withAnswers);
  byId('pmPrint').addEventListener('click', print);
  draw();
})(typeof window !== 'undefined' ? window : globalThis);
