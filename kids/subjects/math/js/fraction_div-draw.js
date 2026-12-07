// 초등 6학년 1학기 '1. 분수의 나눗셈' 그리기 부품 FracDivDraw: 막대 나누어 주기·칠한 칸 묶기 (docs/math_6-1_fracdiv_spec.md)
(function (global) {
  'use strict';

  var ANIM_MS = 400;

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

  // 순수 함수: 막대 a개를 b명에게 똑같이 나눌 때 한 사람 몫 (DOM 없음)
  function shareLayout(a, b) {
    var total = Math.max(0, Math.floor(Number(a) || 0));
    var people = Math.max(1, Math.floor(Number(b) || 1));
    var whole = Math.floor(total / people);
    var left = total % people;
    return {
      whole: whole,
      left: left,
      pieces: left
    };
  }

  // 순수 함수: d칸 중 a칸 칠한 막대를 n묶음으로 나눌 때 칸·칠한 칸·묶음당 칸 수 (DOM 없음)
  function groupLayout(d, a, n, split) {
    var baseD = Math.max(1, Math.floor(Number(d) || 1));
    var baseA = Math.max(0, Math.floor(Number(a) || 0));
    var groups = Math.max(1, Math.floor(Number(n) || 1));
    var mul = split ? groups : 1;
    var cells = baseD * mul;
    var shaded = baseA * mul;
    var perGroup = (shaded % groups === 0) ? (shaded / groups) : null;
    return {
      cells: cells,
      shaded: shaded,
      perGroup: perGroup
    };
  }

  function buildSplitBar(h, barCls, b, splitNow, firstOn) {
    var bar = h.el('div', barCls);
    var i;
    if (!splitNow) {
      bar.appendChild(h.el('div', firstOn ? 'fd-cell on' : 'fd-cell is-whole'));
      return bar;
    }
    for (i = 0; i < b; i += 1) {
      bar.appendChild(h.el('div', i === 0 ? 'fd-cell on' : 'fd-cell dim'));
    }
    return bar;
  }

  function startSplitOverlay(h, bar, count) {
    var cells = bar.children;
    var i, j;
    for (i = 0; i < cells.length; i += 1) {
      clearNode(cells[i]);
      for (j = 0; j < count; j += 1) {
        cells[i].appendChild(h.el('span', 'fd-sub'));
      }
    }
    bar.classList.add('is-splitting');
  }

  // 1) 막대 나누어 주기 (1·2관 그림 문제)
  function shareBars(ui, opts) {
    var hasOpts = Boolean(opts && typeof opts === 'object');
    var o = hasOpts ? opts : (ui && typeof ui === 'object' ? ui : {});
    var h = uiHelpers(hasOpts ? ui : null);

    var a = Math.max(1, Math.floor(Number(o.a) || 1));
    var b = Math.max(2, Math.floor(Number(o.b) || 2));
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var layout = shareLayout(a, b);
    var isProper = a < b;

    var busy = false;
    var doneCalled = false;
    var barNodes = [];

    var wrap = h.el('div', isProper ? 'fd-share is-long' : 'fd-share is-short');
    var noteEl = h.el('p', 'fd-note');
    noteEl.setAttribute('aria-live', 'polite');
    h.fill(noteEl, b + '명이 똑같이 나눠요');

    var barsWrap = h.el('div', isProper ? 'fd-bars is-stack' : 'fd-bars is-grid');
    barsWrap.setAttribute('aria-label', '막대 ' + a + '개');

    var shareRow = h.el('div', 'fd-share-row');
    shareRow.hidden = true;

    var actionsEl = h.el('div', 'fd-actions');
    var divBtn = h.button(b + '명에게 나누어 주기', 'mx-btn fd-btn primary', null);

    function renderInitialBars() {
      var i, item, oneEl, barEl;
      clearNode(barsWrap);
      barNodes = [];
      for (i = 0; i < a; i += 1) {
        item = h.el('div', isProper ? 'fd-bar-item' : 'fd-short-item');
        oneEl = h.el('span', 'fd-one', '1');
        oneEl.setAttribute('aria-hidden', 'true');
        barEl = buildSplitBar(h, isProper ? 'fd-bar is-long' : 'fd-bar is-short', b, false, false);
        item.appendChild(oneEl);
        item.appendChild(barEl);
        barsWrap.appendChild(item);
        barNodes.push(barEl);
      }
    }

    function renderDividedBars() {
      var i, j, barEl, wholeEnd;
      if (isProper) {
        for (i = 0; i < barNodes.length; i += 1) {
          barEl = barNodes[i];
          barEl.classList.remove('is-splitting');
          clearNode(barEl);
          for (j = 0; j < b; j += 1) {
            barEl.appendChild(h.el('div', j === 0 ? 'fd-cell on' : 'fd-cell dim'));
          }
        }
        return;
      }

      wholeEnd = layout.whole * b;
      for (i = 0; i < barNodes.length; i += 1) {
        barEl = barNodes[i];
        barEl.classList.remove('is-splitting');
        clearNode(barEl);
        if (i < layout.whole) {
          barEl.appendChild(h.el('div', 'fd-cell on'));
        } else if (i < wholeEnd) {
          barEl.appendChild(h.el('div', 'fd-cell dim'));
        } else {
          for (j = 0; j < b; j += 1) {
            barEl.appendChild(h.el('div', j === 0 ? 'fd-cell on' : 'fd-cell dim'));
          }
        }
      }
    }

    function renderShareRow() {
      var i, rowLabel, item, oneEl, frameBar, piecesWrap, pieceFrame;
      clearNode(shareRow);
      rowLabel = h.el('div', 'fd-share-label', '🙂 한 사람 몫');
      shareRow.appendChild(rowLabel);

      if (isProper) {
        item = h.el('div', 'fd-bar-item');
        oneEl = h.el('span', 'fd-one', '1');
        oneEl.setAttribute('aria-hidden', 'true');
        frameBar = h.el('div', 'fd-bar is-long is-frame');
        for (i = 0; i < b; i += 1) {
          frameBar.appendChild(h.el('div', i < layout.pieces ? 'fd-cell on' : 'fd-cell is-guide'));
        }
        item.appendChild(oneEl);
        item.appendChild(frameBar);
        shareRow.appendChild(item);
      } else {
        piecesWrap = h.el('div', 'fd-share-pieces');
        for (i = 0; i < layout.whole; i += 1) {
          var wholeBar = h.el('div', 'fd-bar is-short is-result');
          wholeBar.appendChild(h.el('div', 'fd-cell on'));
          piecesWrap.appendChild(wholeBar);
        }
        if (layout.pieces > 0) {
          pieceFrame = h.el('div', 'fd-bar is-short is-frame is-result');
          for (i = 0; i < b; i += 1) {
            pieceFrame.appendChild(h.el('div', i < layout.pieces ? 'fd-cell on' : 'fd-cell is-guide'));
          }
          piecesWrap.appendChild(pieceFrame);
        }
        shareRow.appendChild(piecesWrap);
      }
      shareRow.hidden = false;
    }

    function finishShare() {
      busy = false;
      renderDividedBars();
      renderShareRow();
      wrap.classList.add('is-done');
      h.fill(noteEl, '한 사람 몫을 살펴보세요');
      if (!doneCalled) {
        doneCalled = true;
        if (onDone) onDone(layout);
      }
    }

    divBtn.addEventListener('click', function () {
      if (busy || doneCalled || divBtn.disabled) return;
      playTapSound();
      divBtn.disabled = true;
      divBtn.classList.add('is-used');

      if (reducedMotion()) {
        finishShare();
        return;
      }

      busy = true;
      var startIdx = isProper ? 0 : (layout.whole * b);
      var i;
      for (i = startIdx; i < barNodes.length; i += 1) {
        startSplitOverlay(h, barNodes[i], b);
      }
      global.setTimeout(finishShare, ANIM_MS);
    });

    renderInitialBars();
    actionsEl.appendChild(divBtn);

    wrap.appendChild(noteEl);
    wrap.appendChild(barsWrap);
    wrap.appendChild(shareRow);
    wrap.appendChild(actionsEl);
    return { el: wrap };
  }

  // 2) 칠한 칸 똑같이 묶기 (3·4관 그림 문제)
  function groupBar(ui, opts) {
    var hasOpts = Boolean(opts && typeof opts === 'object');
    var o = hasOpts ? opts : (ui && typeof ui === 'object' ? ui : {});
    var h = uiHelpers(hasOpts ? ui : null);

    var d = Math.max(1, Math.floor(Number(o.d) || 4));
    var a = Math.max(1, Math.min(d, Math.floor(Number(o.a) || 1)));
    var n = Math.max(2, Math.floor(Number(o.n) || 2));
    var isDiv = (typeof o.divisible === 'boolean') ? o.divisible : (a % n === 0);
    var mode = o.mode === 'choose' ? 'choose' : 'one';
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onTry = typeof o.onTry === 'function' ? o.onTry : null;

    var busy = false;
    var doneCalled = false;
    var buttons = [];

    var wrap = h.el('div', 'fd-group-wrap');
    var noteEl = h.el('p', 'fd-note');
    noteEl.setAttribute('aria-live', 'polite');
    h.fill(noteEl, mode === 'choose'
      ? ('칠한 칸을 ' + n + '묶음으로 나누어 보세요')
      : ('칠한 칸을 ' + n + '묶음으로 나눠요'));

    var barEl = h.el('div', 'fd-group-bar');
    barEl.setAttribute('aria-label', d + '칸 막대');

    var actionsEl = h.el('div', 'fd-actions');

    function lockButtons() {
      var i;
      for (i = 0; i < buttons.length; i += 1) {
        buttons[i].disabled = true;
      }
    }

    function renderInitialBar() {
      var i;
      clearNode(barEl);
      barEl.classList.remove('is-splitting');
      barEl.classList.toggle('is-dense', d >= 12);
      for (i = 0; i < d; i += 1) {
        barEl.appendChild(h.el('div', i < a ? 'fd-cell blue' : 'fd-cell'));
      }
    }

    function renderGroupedBar(layout) {
      var g, i, grp, restWrap;
      var cells = layout.cells;
      var shaded = layout.shaded;
      var per = layout.perGroup;
      var groupPct = (per * 100 / cells) + '%';
      var restCount = cells - shaded;

      clearNode(barEl);
      barEl.classList.remove('is-splitting');
      barEl.classList.toggle('is-dense', cells >= 12);

      for (g = 0; g < n; g += 1) {
        grp = h.el('div', g === 0 ? 'fd-group is-first' : 'fd-group is-rest');
        grp.style.width = groupPct;
        for (i = 0; i < per; i += 1) {
          grp.appendChild(h.el('div', g === 0 ? 'fd-cell on' : 'fd-cell is-rest'));
        }
        barEl.appendChild(grp);
      }

      if (restCount > 0) {
        restWrap = h.el('div', 'fd-rest-cells');
        restWrap.style.width = (restCount * 100 / cells) + '%';
        for (i = 0; i < restCount; i += 1) {
          restWrap.appendChild(h.el('div', 'fd-cell'));
        }
        barEl.appendChild(restWrap);
      }
    }

    function finishGroup(layout) {
      busy = false;
      lockButtons();
      renderGroupedBar(layout);
      wrap.classList.add('is-done');
      noteEl.classList.remove('is-warn');
      h.fill(noteEl, '첫 묶음이 한 묶음의 크기예요');
      if (!doneCalled) {
        doneCalled = true;
        if (onDone) onDone(layout);
      }
    }

    function runSplitAndGroup() {
      var splitLayout = groupLayout(d, a, n, true);
      lockButtons();
      if (reducedMotion()) {
        finishGroup(splitLayout);
        return;
      }
      busy = true;
      startSplitOverlay(h, barEl, n);
      global.setTimeout(function () {
        finishGroup(splitLayout);
      }, ANIM_MS);
    }

    if (mode === 'one') {
      var oneBtn = h.button(n + '묶음으로 나누기', 'mx-btn fd-btn primary', function () {
        if (busy || doneCalled || oneBtn.disabled) return;
        playTapSound();
        var direct = groupLayout(d, a, n, false);
        if (direct.perGroup === null) {
          runSplitAndGroup();
          return;
        }
        finishGroup(direct);
      });
      buttons.push(oneBtn);
      actionsEl.appendChild(oneBtn);
    } else {
      var directBtn = h.button('그대로 ' + n + '묶음', 'mx-btn fd-btn', function () {
        if (busy || doneCalled || directBtn.disabled) return;
        playTapSound();
        var direct = groupLayout(d, a, n, false);
        if (!isDiv || direct.perGroup === null) {
          directBtn.disabled = true;
          directBtn.classList.add('is-stuck');
          noteEl.classList.add('is-warn');
          h.fill(noteEl, a + '칸은 ' + n + '묶음으로 똑같이 안 나뉘어요');
          if (onTry) onTry('stuck');
          return;
        }
        finishGroup(direct);
      });
      var splitBtn = h.button('칸을 ' + n + '조각씩 쪼개서 묶기', 'mx-btn fd-btn primary', function () {
        if (busy || doneCalled || splitBtn.disabled) return;
        playTapSound();
        runSplitAndGroup();
      });
      buttons.push(directBtn);
      buttons.push(splitBtn);
      actionsEl.appendChild(directBtn);
      actionsEl.appendChild(splitBtn);
    }

    renderInitialBar();
    wrap.appendChild(noteEl);
    wrap.appendChild(barEl);
    wrap.appendChild(actionsEl);
    return { el: wrap };
  }

  global.FracDivDraw = {
    shareBars: shareBars,
    groupBar: groupBar,
    shareLayout: shareLayout,
    groupLayout: groupLayout
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FracDivDraw;
})(typeof window !== 'undefined' ? window : globalThis);
