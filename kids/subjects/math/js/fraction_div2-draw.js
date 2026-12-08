// 초등 6학년 2학기 '1. 분수의 나눗셈' 그리기 부품 FracDiv2Draw: 묶음 세기 막대 (docs/math_6-2_fracdiv_spec.md)
(function (global) {
  'use strict';

  var ANIM_MS = 400;
  var STEP_MS = 150;
  var TRACK_W = 300;

  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    try {
      return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function uiHelpers(ui) {
    var elFn = (ui && typeof ui.el === 'function') ? ui.el : makeEl;
    var fillFn = (ui && typeof ui.fill === 'function') ? ui.fill : function (node, text) {
      node.textContent = text === undefined || text === null ? '' : String(text);
      return node;
    };
    var btnFn = (ui && typeof ui.button === 'function') ? ui.button : function (text, cls, fn) {
      var b = makeEl('button', cls || 'mx-btn', text);
      b.type = 'button';
      if (typeof fn === 'function') b.addEventListener('click', fn);
      return b;
    };
    return { el: elFn, fill: fillFn, button: btnFn };
  }

  function playTapSound() {
    var sq = global.MathSquishy;
    if (!sq) return;
    try {
      if (typeof sq.tap === 'function') sq.tap();
      else if (typeof sq.pop === 'function') sq.pop();
      else if (typeof sq.play === 'function') sq.play('tap');
    } catch (e) {
      // 효과음 모듈이 없거나 실패하면 조용히 넘김
    }
  }

  // 순수 함수: cells칸 중 shaded칸을 group칸씩 묶을 때 묶음·나머지·전체 칸 길이 (DOM 없음)
  function measureLayout(cells, shaded, group) {
    var c = Math.max(1, Math.floor(Number(cells) || 1));
    var s = Math.max(0, Math.floor(Number(shaded) || 0));
    var g = Math.max(1, Math.floor(Number(group) || 1));
    var full = Math.floor(s / g);
    var left = s % g;
    var span = Math.max(c, (full + (left > 0 ? 1 : 0)) * g);
    return {
      full: full,
      left: left,
      span: span
    };
  }

  function startSplitOverlay(h, bar, count) {
    var nodes = bar.children;
    var i, j, cell;
    for (i = 0; i < nodes.length; i += 1) {
      cell = nodes[i];
      if (!cell.classList || !cell.classList.contains('fd2-cell')) continue;
      clearNode(cell);
      for (j = 0; j < count; j += 1) {
        cell.appendChild(h.el('span', 'fd2-sub'));
      }
    }
    bar.classList.add('is-splitting');
  }

  function buildMajorOnes(h, cells, major, cellW) {
    var row = h.el('div', 'fd2-ones');
    var wholes = Math.floor(cells / major);
    var i, oneEl;
    row.setAttribute('aria-hidden', 'true');
    for (i = 0; i < wholes; i += 1) {
      oneEl = h.el('span', 'fd2-one', '1');
      oneEl.style.left = (i * major * cellW) + 'px';
      oneEl.style.width = (major * cellW) + 'px';
      row.appendChild(oneEl);
    }
    return row;
  }

  // 묶음 세기 막대
  function measureBar(ui, opts) {
    var hasOpts = Boolean(opts && typeof opts === 'object');
    var o = hasOpts ? opts : (ui && typeof ui === 'object' ? ui : {});
    var h = uiHelpers(hasOpts ? ui : null);

    var cells = Math.max(1, Math.floor(Number(o.cells) || 1));
    var shaded = Math.max(0, Math.min(cells, Math.floor(Number(o.shaded) || 0)));
    var group = Math.max(1, Math.floor(Number(o.group) || 1));
    var major = Math.floor(Number(o.major) || 0);
    var splitK = Math.floor(Number(o.split) || 0);
    var hasSplit = splitK >= 2 && (cells % splitK === 0) && (shaded % splitK === 0);
    var unitBefore = o.unitBefore !== undefined && o.unitBefore !== null ? String(o.unitBefore) : '';
    var unitAfter = o.unitAfter !== undefined && o.unitAfter !== null ? String(o.unitAfter) : '';
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;

    var layout = measureLayout(cells, shaded, group);
    var cellW = TRACK_W / layout.span;

    var busy = false;
    var splitDone = !hasSplit;
    var groupStarted = false;
    var doneCalled = false;
    var cellNodes = [];

    var wrap = h.el('div', 'fd2-measure');
    var onesRow = (major > 0 && major <= cells) ? buildMajorOnes(h, cells, major, cellW) : null;

    var stageEl = h.el('div', 'fd2-stage');
    var barEl = h.el('div', 'fd2-bar');
    barEl.style.width = (cells * cellW) + 'px';
    barEl.setAttribute('aria-label', cells + '칸 중 ' + shaded + '칸이 칠해진 막대');

    var overlayEl = h.el('div', 'fd2-overlay');
    overlayEl.setAttribute('aria-hidden', 'true');

    var unitEl = h.el('p', 'fd2-unit');
    var noteEl = h.el('p', 'fd2-note');
    noteEl.setAttribute('aria-live', 'polite');

    var actionsEl = h.el('div', 'fd2-actions');

    function setUnitText(text) {
      if (text) {
        unitEl.hidden = false;
        h.fill(unitEl, '1칸 = ' + text); // 명세 §3: 「1칸 = 1/8」
      } else {
        unitEl.hidden = true;
        h.fill(unitEl, '');
      }
    }

    function renderCells(count, fillCount, widthPx, majorStep) {
      var i, cls, cell, endEl;
      clearNode(barEl);
      barEl.classList.remove('is-splitting');
      barEl.classList.toggle('is-dense', layout.span >= 12 && widthPx < 28);
      cellNodes = [];

      for (i = 0; i < count; i += 1) {
        cls = i < fillCount ? 'fd2-cell is-shaded' : 'fd2-cell';
        if (majorStep > 0 && ((i + 1) % majorStep === 0) && (i + 1 < count)) {
          cls += ' fd2-major';
        }
        cell = h.el('div', cls);
        cell.style.width = widthPx + 'px';
        barEl.appendChild(cell);
        cellNodes.push(cell);
      }

      endEl = h.el('span', 'fd2-end');
      endEl.setAttribute('aria-hidden', 'true');
      barEl.appendChild(endEl);
    }

    function markRestCells() {
      var start = layout.full * group;
      var i;
      for (i = start; i < shaded && i < cellNodes.length; i += 1) {
        cellNodes[i].classList.remove('is-shaded');
        cellNodes[i].classList.add('is-rest');
      }
    }

    function appendGroupBox(idx, immediate) {
      var grp = h.el('div', immediate ? 'fd2-group is-shown' : 'fd2-group');
      grp.style.left = (idx * group * cellW) + 'px';
      grp.style.width = (group * cellW) + 'px';
      overlayEl.appendChild(grp);
      if (!immediate) {
        global.setTimeout(function () {
          grp.classList.add('is-shown');
        }, 16);
      }
    }

    function appendRestBox(immediate) {
      var rest = h.el('div', immediate ? 'fd2-rest is-shown' : 'fd2-rest');
      rest.style.left = (layout.full * group * cellW) + 'px';
      rest.style.width = (group * cellW) + 'px';
      overlayEl.appendChild(rest);
      markRestCells();
      if (!immediate) {
        global.setTimeout(function () {
          rest.classList.add('is-shown');
        }, 16);
      }
    }

    function finishGrouping() {
      busy = false;
      wrap.classList.add('is-done');
      h.fill(noteEl, '몇 묶음일까요?');
      clearNode(actionsEl);
      actionsEl.hidden = true;
      if (!doneCalled) {
        doneCalled = true;
        if (onDone) onDone(layout);
      }
    }

    function runGrouping() {
      var i, totalSteps;
      clearNode(overlayEl);

      if (reducedMotion()) {
        for (i = 0; i < layout.full; i += 1) {
          appendGroupBox(i, true);
        }
        if (layout.left > 0) {
          appendRestBox(true);
        }
        finishGrouping();
        return;
      }

      totalSteps = layout.full + (layout.left > 0 ? 1 : 0);
      if (totalSteps === 0) {
        finishGrouping();
        return;
      }

      busy = true;
      for (i = 0; i < layout.full; i += 1) {
        (function (idx) {
          global.setTimeout(function () {
            appendGroupBox(idx, false);
          }, idx * STEP_MS);
        })(i);
      }

      if (layout.left > 0) {
        global.setTimeout(function () {
          appendRestBox(false);
        }, layout.full * STEP_MS);
      }

      global.setTimeout(finishGrouping, totalSteps * STEP_MS);
    }

    function mountGroupButton() {
      var groupBtn = h.button(group + '칸씩 묶기', 'mx-btn fd2-btn primary', function () {
        if (busy || groupStarted || doneCalled || groupBtn.disabled) return;
        groupStarted = true;
        groupBtn.disabled = true;
        groupBtn.classList.add('is-used');
        playTapSound();
        runGrouping();
      });
      clearNode(actionsEl);
      actionsEl.hidden = false;
      actionsEl.appendChild(groupBtn);
    }

    function finishSplit() {
      busy = false;
      renderCells(cells, shaded, cellW, major > 0 ? major : 0);
      setUnitText(unitAfter);
      h.fill(noteEl, group + '칸씩 묶어 보세요');
      mountGroupButton();
    }

    function mountSplitButton() {
      var splitBtn = h.button('한 칸을 ' + splitK + '조각으로 쪼개기', 'mx-btn fd2-btn primary', function () {
        if (busy || splitDone || splitBtn.disabled) return;
        splitDone = true;
        splitBtn.disabled = true;
        splitBtn.classList.add('is-used');
        playTapSound();

        if (reducedMotion()) {
          finishSplit();
          return;
        }
        busy = true;
        startSplitOverlay(h, barEl, splitK);
        global.setTimeout(finishSplit, ANIM_MS);
      });
      clearNode(actionsEl);
      actionsEl.hidden = false;
      actionsEl.appendChild(splitBtn);
    }

    if (hasSplit) {
      var coarseMajor = (major > 0 && major % splitK === 0) ? (major / splitK) : 0;
      renderCells(cells / splitK, shaded / splitK, cellW * splitK, coarseMajor);
      setUnitText(unitBefore || unitAfter);
      h.fill(noteEl, '한 칸을 ' + splitK + '조각으로 쪼개 보세요');
      mountSplitButton();
    } else {
      renderCells(cells, shaded, cellW, major > 0 ? major : 0);
      setUnitText(unitAfter);
      h.fill(noteEl, group + '칸씩 묶어 보세요');
      mountGroupButton();
    }

    stageEl.appendChild(barEl);
    stageEl.appendChild(overlayEl);

    if (onesRow) wrap.appendChild(onesRow);
    wrap.appendChild(stageEl);
    wrap.appendChild(unitEl);
    wrap.appendChild(noteEl);
    wrap.appendChild(actionsEl);

    return { el: wrap };
  }

  global.FracDiv2Draw = {
    measureBar: measureBar,
    measureLayout: measureLayout
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FracDiv2Draw;
})(typeof window !== 'undefined' ? window : globalThis);
