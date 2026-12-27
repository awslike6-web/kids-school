/**
 * 6-1 과학 「산과 염기」 가상 실험실 3곳의 화면 (window.ScienceAcidLab)
 * - #acidLab의 data-lab 값(indicator·reaction·mix)에 맞는 실험을 그린다. 글과 색은 kids/data/science_acid_data.js
 * - 초안: 안티그래비티 Helium, 검토: Claude
 */
(function () {
  'use strict';

  function getData() {
    return window.SCIENCE_ACID_DATA || { solutions: [], indicators: [], materials: [], noChange: '', mixSteps: [] };
  }

  function clickSound() {
    window.ScienceLabEngine?.playClickSound?.();
  }

  function findById(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function btn(cls, text, onClick) {
    var b = el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', function () {
      clickSound();
      onClick();
    });
    return b;
  }

  // 처음 색으로 되돌린 뒤 결과 색으로 천천히 바뀌게 한다
  function paintFrom(node, from, to) {
    node.style.transition = 'none';
    node.style.backgroundColor = from;
    void node.offsetWidth;
    node.style.transition = '';
    node.style.backgroundColor = to;
  }

  function setChipState(b, active) {
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  }

  function indicatorResult(solutionId, indicatorId) {
    var d = getData();
    var sol = findById(d.solutions, solutionId);
    var ind = findById(d.indicators, indicatorId);
    if (!sol || !ind) return { changed: false, color: null, text: '' };
    var entry = sol.kind === 'acid' ? ind.acid : ind.basic;
    if (!entry || entry.color === null) {
      return { changed: false, color: null, text: entry ? entry.text : '' };
    }
    var color = entry.color === 'cabbage' ? sol.cabbage : entry.color;
    return { changed: true, color: color, text: entry.text };
  }

  function reactionResult(kind, materialId, later) {
    var d = getData();
    var mat = findById(d.materials, materialId);
    if (!mat || (kind !== 'acid' && kind !== 'base')) {
      return { changed: false, text: d.noChange };
    }
    if (mat.reactsWith !== kind) {
      return { changed: false, text: d.noChange };
    }
    var changed = Boolean(later) || mat.reactsWith === 'acid';
    return { changed: changed, text: later ? mat.later : mat.now };
  }

  function mixState(start, added) {
    var d = getData();
    var max = d.mixSteps.length > 0 ? d.mixSteps.length - 1 : 6;
    var n = Math.max(0, Math.min(max, Number(added) || 0));
    var index = start === 'base' ? max - n : n;
    var step = d.mixSteps[index] || { name: '', color: '' };
    return {
      index: index,
      name: step.name,
      color: step.color
    };
  }

  function mountIndicator(root) {
    var d = getData();
    var state = {
      solId: d.solutions.length ? d.solutions[0].id : null,
      indId: null,
      tried: {},
      wrong: {},
      sorted: {}
    };

    var solLabel = el('div', 'acid-label', '용액을 골라 봐요');
    var solRow = el('div', 'acid-row');
    var solBtns = {};
    d.solutions.forEach(function (sol) {
      var b = btn('acid-chip', sol.name, function () {
        state.solId = sol.id;
        state.indId = null;
        render();
      });
      solBtns[sol.id] = b;
      solRow.appendChild(b);
    });

    var stage = el('div', 'acid-stage');
    var beaker = el('div', 'acid-beaker');
    var liquid = el('div', 'acid-liquid');
    beaker.appendChild(liquid);
    var paper = el('div', 'acid-paper');
    stage.appendChild(beaker);
    stage.appendChild(paper);

    var result = el('p', 'acid-result', '');
    result.setAttribute('aria-live', 'polite');

    var indLabel = el('div', 'acid-label', '지시약을 골라 써 봐요');
    var indRow = el('div', 'acid-row');
    var indBtns = {};
    d.indicators.forEach(function (ind) {
      var b = btn('acid-chip', ind.name, function () {
        state.indId = ind.id;
        state.tried[state.solId] = true;
        render();
      });
      indBtns[ind.id] = b;
      indRow.appendChild(b);
    });

    var pickLabel = el('div', 'acid-label', '이 용액은 어떤 성질일까요?');
    var pickRow = el('div', 'acid-row');
    function classify(guess) {
      var sol = findById(d.solutions, state.solId);
      if (!sol || !state.tried[sol.id] || state.sorted[sol.id]) return;
      if (sol.kind === guess) {
        state.sorted[sol.id] = guess;
        result.textContent = '맞아요! ' + sol.name + ' → ' + (guess === 'acid' ? '산성 용액' : '염기성 용액');
      } else {
        if (!state.wrong[sol.id]) state.wrong[sol.id] = {};
        state.wrong[sol.id][guess] = true;
        result.textContent = '지시약을 하나 더 써 보고 색깔 변화를 다시 살펴봐요.';
      }
      render(true);
    }
    var acidPickBtn = btn('acid-action', '산성 용액', function () { classify('acid'); });
    var basePickBtn = btn('acid-action', '염기성 용액', function () { classify('base'); });
    pickRow.appendChild(acidPickBtn);
    pickRow.appendChild(basePickBtn);

    var count = el('div', 'acid-count', '');
    var bins = el('div', 'acid-bins');
    var acidBin = el('div', 'acid-bin');
    var baseBin = el('div', 'acid-bin');
    bins.appendChild(acidBin);
    bins.appendChild(baseBin);

    var done = el('p', 'acid-done', '');
    done.setAttribute('role', 'status');
    done.hidden = true;

    root.append(solLabel, solRow, stage, result, indLabel, indRow, pickLabel, pickRow, count, bins, done);

    function fillBin(box, title, kind) {
      while (box.firstChild) box.removeChild(box.firstChild);
      box.appendChild(el('div', 'acid-label', title));
      d.solutions.forEach(function (sol) {
        if (state.sorted[sol.id] === kind) {
          box.appendChild(el('div', '', sol.name));
        }
      });
    }

    function render(keepMessage) {
      var sol = findById(d.solutions, state.solId);
      if (!sol) return;
      d.solutions.forEach(function (s) { setChipState(solBtns[s.id], s.id === state.solId); });
      d.indicators.forEach(function (ind) { setChipState(indBtns[ind.id], ind.id === state.indId); });

      if (!keepMessage) {
        var ind = state.indId ? findById(d.indicators, state.indId) : null;
        var res = ind ? indicatorResult(sol.id, ind.id) : null;
        var isPaper = Boolean(ind) && ind.type === 'paper';
        paper.hidden = !isPaper;
        if (isPaper) paintFrom(paper, ind.base, res.changed ? res.color : ind.base);
        paintFrom(liquid, sol.liquid, ind && !isPaper && res.changed ? res.color : sol.liquid);
        result.textContent = ind ? ind.name + ': ' + res.text : sol.name + ' (' + sol.look + ')';
      }

      var tried = Boolean(state.tried[sol.id]);
      var sorted = Boolean(state.sorted[sol.id]);
      var wrong = state.wrong[sol.id] || {};
      acidPickBtn.disabled = !tried || sorted || Boolean(wrong.acid);
      basePickBtn.disabled = !tried || sorted || Boolean(wrong.base);

      var sortedCount = 0;
      d.solutions.forEach(function (s) { if (state.sorted[s.id]) sortedCount++; });
      count.textContent = '나눈 용액 ' + sortedCount + ' / ' + d.solutions.length;
      fillBin(acidBin, '산성 용액', 'acid');
      fillBin(baseBin, '염기성 용액', 'base');

      if (sortedCount === d.solutions.length && d.solutions.length > 0) {
        done.hidden = false;
        done.textContent = '산성 용액은 푸른색 리트머스 종이를 붉게 만들고, 염기성 용액은 붉은색 리트머스 종이를 푸르게 하며 페놀프탈레인 용액을 붉게 만들어요.';
      } else {
        done.hidden = true;
      }
    }

    render();
  }

  function mountReaction(root) {
    var d = getData();
    var state = {
      kind: 'acid',
      matId: d.materials.length ? d.materials[0].id : null,
      later: false,
      seenLater: {}
    };

    var kindLabel = el('div', 'acid-label', '용액을 골라 봐요');
    var kindRow = el('div', 'acid-row');
    var acidBtn = btn('acid-chip', '묽은 염산 (산성)', function () { state.kind = 'acid'; state.later = false; render(); });
    var baseBtn = btn('acid-chip', '묽은 수산화 나트륨 용액 (염기성)', function () { state.kind = 'base'; state.later = false; render(); });
    kindRow.appendChild(acidBtn);
    kindRow.appendChild(baseBtn);

    var matLabel = el('div', 'acid-label', '넣을 물질을 골라 봐요');
    var matRow = el('div', 'acid-row');
    var matBtns = {};
    d.materials.forEach(function (m) {
      var b = btn('acid-chip', m.name, function () { state.matId = m.id; state.later = false; render(); });
      matBtns[m.id] = b;
      matRow.appendChild(b);
    });

    var timeLabel = el('div', 'acid-label', '관찰할 때를 골라 봐요');
    var timeRow = el('div', 'acid-row');
    var nowBtn = btn('acid-chip', '넣은 직후', function () { state.later = false; render(); });
    var laterBtn = btn('acid-chip', '하루 뒤', function () {
      state.later = true;
      render();
    });
    timeRow.appendChild(nowBtn);
    timeRow.appendChild(laterBtn);

    var stage = el('div', 'acid-stage');
    var beaker = el('div', 'acid-beaker');
    var liquid = el('div', 'acid-liquid');
    var material = el('div', 'acid-material', '');
    beaker.appendChild(liquid);
    beaker.appendChild(material);
    stage.appendChild(beaker);

    var result = el('p', 'acid-result', '');
    result.setAttribute('aria-live', 'polite');

    var tableLabel = el('div', 'acid-label', '관찰 기록표');
    var table = el('table', 'acid-table');
    var thead = el('thead');
    var htr = el('tr');
    htr.appendChild(el('th', '', '물질'));
    htr.appendChild(el('th', '', '산성'));
    htr.appendChild(el('th', '', '염기성'));
    thead.appendChild(htr);
    table.appendChild(thead);

    var tbody = el('tbody');
    var cells = {};
    d.materials.forEach(function (m) {
      var tr = el('tr');
      tr.appendChild(el('th', '', m.name));
      var tdA = el('td', '', '?');
      var tdB = el('td', '', '?');
      cells[m.id + ':acid'] = tdA;
      cells[m.id + ':base'] = tdB;
      tr.appendChild(tdA);
      tr.appendChild(tdB);
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);

    var done = el('p', 'acid-done', '');
    done.setAttribute('role', 'status');
    done.hidden = true;

    root.append(kindLabel, kindRow, matLabel, matRow, timeLabel, timeRow, stage, result, tableLabel, table, done);

    function render() {
      var mat = findById(d.materials, state.matId);
      if (!mat) return;
      if (state.later) state.seenLater[mat.id + ':' + state.kind] = true;

      setChipState(acidBtn, state.kind === 'acid');
      setChipState(baseBtn, state.kind === 'base');
      d.materials.forEach(function (m) { setChipState(matBtns[m.id], m.id === state.matId); });
      setChipState(nowBtn, !state.later);
      setChipState(laterBtn, state.later);

      var res = reactionResult(state.kind, mat.id, state.later);
      material.dataset.shape = mat.id; // 그림은 science_acid_lab.css
      material.classList.toggle('is-bubbling', res.changed && state.kind === 'acid' && !state.later);
      material.classList.toggle('is-dissolved', res.changed && state.later);
      liquid.classList.toggle('is-cloudy', state.kind === 'base' && res.changed);
      result.textContent = res.text;

      var filled = 0;
      d.materials.forEach(function (m) {
        ['acid', 'base'].forEach(function (k) {
          var key = m.id + ':' + k;
          if (state.seenLater[key]) {
            cells[key].textContent = reactionResult(k, m.id, true).text;
            filled++;
          } else {
            cells[key].textContent = '?';
          }
        });
      });

      if (filled === d.materials.length * 2 && d.materials.length > 0) {
        done.hidden = false;
        done.textContent = '산성 용액은 달걀 껍데기와 대리석을 녹이고, 염기성 용액은 달걀흰자와 두부를 흐물흐물하게 해요.';
      } else {
        done.hidden = true;
      }
    }

    render();
  }

  function mountMix(root) {
    var state = { start: 'acid', added: 0 };

    var startLabel = el('div', 'acid-label', '붉은 양배추 지시약을 넣은 용액에서 시작해요');
    var startRow = el('div', 'acid-row');
    var startAcidBtn = btn('acid-chip', '묽은 염산에서 시작', function () {
      state.start = 'acid';
      state.added = 0;
      render();
    });
    var startBaseBtn = btn('acid-chip', '묽은 수산화 나트륨 용액에서 시작', function () {
      state.start = 'base';
      state.added = 0;
      render();
    });
    startRow.appendChild(startAcidBtn);
    startRow.appendChild(startBaseBtn);

    var stage = el('div', 'acid-stage');
    var beaker = el('div', 'acid-beaker');
    var liquid = el('div', 'acid-liquid');
    beaker.appendChild(liquid);
    stage.appendChild(beaker);

    var result = el('p', 'acid-result', '');
    result.setAttribute('aria-live', 'polite');

    var actionLabel = el('div', 'acid-label', '반대쪽 용액을 한 칸씩 넣어 봐요');
    var actionRow = el('div', 'acid-row');
    var addBtn = btn('acid-action', '', function () {
      if (state.added < 6) {
        state.added++;
        render();
      }
    });
    var resetBtn = btn('acid-action', '처음부터', function () {
      state.added = 0;
      render();
    });
    actionRow.appendChild(addBtn);
    actionRow.appendChild(resetBtn);

    var stepsLabel = el('div', 'acid-label', '색깔 변화 기록');
    var stepsRow = el('div', 'acid-steps');

    var done = el('p', 'acid-done', '');
    done.setAttribute('role', 'status');
    done.hidden = true;

    root.append(startLabel, startRow, stage, result, actionLabel, actionRow, stepsLabel, stepsRow, done);

    function render() {
      setChipState(startAcidBtn, state.start === 'acid');
      setChipState(startBaseBtn, state.start === 'base');

      var otherName = state.start === 'acid' ? '묽은 수산화 나트륨 용액' : '묽은 염산';
      addBtn.textContent = '+ ' + otherName + ' 한 칸 넣기';
      addBtn.disabled = state.added >= 6;

      var st = mixState(state.start, state.added);
      liquid.style.backgroundColor = st.color;
      liquid.style.setProperty('--level', String(state.added));
      result.textContent = state.added === 0
        ? '아직 넣지 않았어요: ' + st.name
        : (state.start === 'acid' ? '염기성' : '산성') + ' 용액 ' + state.added + '칸: ' + st.name;

      while (stepsRow.firstChild) stepsRow.removeChild(stepsRow.firstChild);
      for (var i = 0; i <= state.added; i++) {
        var step = mixState(state.start, i);
        var item = el('span');
        var dot = el('span', 'acid-dot');
        dot.style.backgroundColor = step.color;
        item.appendChild(dot);
        item.appendChild(el('span', '', step.name));
        stepsRow.appendChild(item);
      }

      if (state.added >= 6) {
        done.hidden = false;
        done.textContent = state.start === 'acid'
          ? '산성 용액에 염기성 용액을 계속 넣을수록 산성이 약해지다가 염기성으로 변해요.'
          : '염기성 용액에 산성 용액을 계속 넣을수록 염기성이 약해지다가 산성으로 변해요.';
      } else {
        done.hidden = true;
      }
    }

    render();
  }

  function init(root) {
    if (!root || !root.dataset) return;
    while (root.firstChild) root.removeChild(root.firstChild);
    var lab = root.dataset.lab;
    if (lab === 'indicator') mountIndicator(root);
    else if (lab === 'reaction') mountReaction(root);
    else if (lab === 'mix') mountMix(root);
  }

  window.ScienceAcidLab = {
    indicatorResult: indicatorResult,
    reactionResult: reactionResult,
    mixState: mixState,
    init: init
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', function () {
      var root = document.getElementById('acidLab');
      if (root) init(root);
    });
  }
})();
