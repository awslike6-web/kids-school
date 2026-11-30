// 초등 3학년 2학기 '6. 그림그래프' 그리기 부품 PicGraphDraw: 그림그래프·그림그래프 그리기 놀이 (docs/math_3-2_picgraph_spec.md)
(function (global) {
  'use strict';

  var MAX_BIG = 6;
  var MAX_SMALL = 12;

  function normUnits(units) {
    var big = 10;
    var small = 1;
    if (Array.isArray(units) && units.length >= 2) {
      if (Number(units[0]) > 0) big = Number(units[0]);
      if (Number(units[1]) > 0) small = Number(units[1]);
    }
    return [big, small];
  }

  function hasIndex(val) {
    return typeof val === 'number' && !isNaN(val);
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function uiHelpers(ui) {
    var elFn = (ui && typeof ui.el === 'function') ? ui.el : makeEl;
    var btnFn = (ui && typeof ui.button === 'function') ? ui.button : function (text, cls, fn) {
      var b = makeEl('button', cls || 'mx-btn', text);
      b.type = 'button';
      if (typeof fn === 'function') b.addEventListener('click', fn);
      return b;
    };
    return { el: elFn, button: btnFn };
  }

  // 순수 함수: 값을 [큰 그림 수, 작은 그림 수]로 나눔 (DOM 없음)
  function split(value, units) {
    var u = normUnits(units);
    var v = Math.max(0, Math.floor(Number(value) || 0));
    var big = Math.floor(v / u[0]);
    var small = Math.floor((v % u[0]) / u[1]);
    return [big, small];
  }

  // 순수 함수: [큰 그림 수, 작은 그림 수]가 나타내는 값 (DOM 없음)
  function valueOf(counts, units) {
    var u = normUnits(units);
    var c = Array.isArray(counts) ? counts : [0, 0];
    var big = Math.max(0, Math.floor(Number(c[0]) || 0));
    var small = Math.max(0, Math.floor(Number(c[1]) || 0));
    return big * u[0] + small * u[1];
  }

  // 순수 함수: 그림그래프 그리기 판정 (DOM 없음)
  // 순서: 작은 그림 >= 10('small-ten') -> 큰 그림 비교 -> 작은 그림 비교 -> 'ok'
  function judge(counts, target, units) {
    var u = normUnits(units);
    var c = Array.isArray(counts) ? counts : [0, 0];
    var big = Math.max(0, Math.floor(Number(c[0]) || 0));
    var small = Math.max(0, Math.floor(Number(c[1]) || 0));
    if (small >= 10) return 'small-ten';
    var want = split(target, u);
    if (big < want[0]) return 'big-under';
    if (big > want[0]) return 'big-over';
    if (small < want[1]) return 'small-under';
    if (small > want[1]) return 'small-over';
    return 'ok';
  }

  function fillIcons(container, bigCount, smallCount, icon) {
    while (container.firstChild) container.removeChild(container.firstChild);
    for (var b = 0; b < bigCount; b += 1) {
      container.appendChild(makeEl('span', 'pg-big', icon));
    }
    for (var s = 0; s < smallCount; s += 1) {
      container.appendChild(makeEl('span', 'pg-small', icon));
    }
  }

  function buildKeyLine(icon, u, unit) {
    var key = makeEl('div', 'pg-key');
    var bigItem = makeEl('span', 'pg-key-item');
    bigItem.appendChild(makeEl('span', 'pg-big', icon));
    bigItem.appendChild(makeEl('span', 'pg-key-txt', String(u[0]) + unit));
    var smallItem = makeEl('span', 'pg-key-item');
    smallItem.appendChild(makeEl('span', 'pg-small', icon));
    smallItem.appendChild(makeEl('span', 'pg-key-txt', String(u[1]) + unit));
    key.appendChild(bigItem);
    key.appendChild(smallItem);
    return key;
  }

  // 1) 그림그래프 (DOM, 300px)
  function graph(opts) {
    var o = opts || {};
    var rows = Array.isArray(o.rows) ? o.rows : [];
    var u = normUnits(o.units);
    var unit = o.unit !== undefined && o.unit !== null ? String(o.unit) : '';
    var icon = o.icon ? String(o.icon) : '●';
    var hasBlank = hasIndex(o.blankRow);
    var blankIdx = hasBlank ? Math.floor(o.blankRow) : -1;
    var hasHl = hasIndex(o.highlight);
    var hlIdx = hasHl ? Math.floor(o.highlight) : -1;
    var hasOnly = hasIndex(o.onlyRow);
    var onlyIdx = hasOnly ? Math.floor(o.onlyRow) : -1;

    var wrap = makeEl('div', 'pg-graph');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', o.title ? String(o.title) : '그림그래프');

    if (o.title && !hasOnly) {
      wrap.appendChild(makeEl('div', 'pg-title', o.title));
    }

    var body = makeEl('div', 'pg-rows');
    for (var i = 0; i < rows.length; i += 1) {
      if (hasOnly && i !== onlyIdx) continue;
      var r = rows[i] || {};
      var rowCls = (hasHl && i === hlIdx) ? 'pg-row is-hl' : 'pg-row';
      var rowEl = makeEl('div', rowCls);
      var name = r.name !== undefined && r.name !== null ? r.name : (r.label || '');
      rowEl.appendChild(makeEl('div', 'pg-name', name));

      var iconsEl = makeEl('div', 'pg-icons');
      if (hasBlank && i === blankIdx) {
        iconsEl.appendChild(makeEl('span', 'pg-q', '?'));
      } else {
        var pair = split(r.value, u);
        fillIcons(iconsEl, pair[0], pair[1], icon);
      }
      rowEl.appendChild(iconsEl);
      body.appendChild(rowEl);
    }

    wrap.appendChild(body);
    wrap.appendChild(buildKeyLine(icon, u, unit));
    return wrap;
  }

  // 2) 그림그래프 그리기 놀이 (3관)
  function buildPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var rows = Array.isArray(o.rows) ? o.rows : [];
    var u = normUnits(o.units);
    var unit = o.unit !== undefined && o.unit !== null ? String(o.unit) : '';
    var icon = o.icon ? String(o.icon) : '●';
    var targetIdx = hasIndex(o.target) ? Math.floor(o.target) : 0;
    var targetRow = rows[targetIdx] || {};
    var targetVal = Math.max(0, Math.floor(Number(targetRow.value) || 0));
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'pg-play');
    var board = h.el('div', 'pg-graph');
    board.setAttribute('role', 'group');
    board.setAttribute('aria-label', o.title ? String(o.title) : '그림그래프 그리기');

    if (o.title) {
      board.appendChild(h.el('div', 'pg-title', o.title));
    }

    var body = h.el('div', 'pg-rows');
    var targetIconsEl = null;

    for (var i = 0; i < rows.length; i += 1) {
      var r = rows[i] || {};
      var isTarget = i === targetIdx;
      var rowEl = h.el('div', isTarget ? 'pg-row is-target' : 'pg-row');
      var name = r.name !== undefined && r.name !== null ? r.name : (r.label || '');
      rowEl.appendChild(h.el('div', 'pg-name', name));

      var iconsEl = h.el('div', 'pg-icons');
      if (isTarget) {
        targetIconsEl = iconsEl;
      } else {
        var pair = split(r.value, u);
        fillIcons(iconsEl, pair[0], pair[1], icon);
      }
      rowEl.appendChild(iconsEl);
      body.appendChild(rowEl);
    }

    board.appendChild(body);
    board.appendChild(buildKeyLine(icon, u, unit));

    var big = 0;
    var small = 0;
    var locked = false;
    var doneCalled = false;

    function makeActBtn(icoCls, label, extraCls, aria, fn) {
      var b = h.button('', 'mx-btn pg-act-btn ' + extraCls, fn);
      b.setAttribute('aria-label', aria);
      b.appendChild(makeEl('span', 'pg-btn-ico ' + icoCls, icon));
      b.appendChild(makeEl('span', 'pg-btn-lbl', label));
      return b;
    }

    var btnGrid = h.el('div', 'pg-btn-grid');
    var addBigBtn = makeActBtn('pg-btn-ico-big', '＋ 큰 그림', 'pg-act-add', '큰 그림 하나 더하기', function () {
      if (locked || big >= MAX_BIG) return;
      big += 1;
      sync();
    });
    var addSmallBtn = makeActBtn('pg-btn-ico-small', '＋ 작은 그림', 'pg-act-add', '작은 그림 하나 더하기', function () {
      if (locked || small >= MAX_SMALL) return;
      small += 1;
      sync();
    });
    var subBigBtn = makeActBtn('pg-btn-ico-big', '− 큰 그림', 'pg-act-sub', '큰 그림 하나 빼기', function () {
      if (locked || big <= 0) return;
      big -= 1;
      sync();
    });
    var subSmallBtn = makeActBtn('pg-btn-ico-small', '− 작은 그림', 'pg-act-sub', '작은 그림 하나 빼기', function () {
      if (locked || small <= 0) return;
      small -= 1;
      sync();
    });

    btnGrid.appendChild(addBigBtn);
    btnGrid.appendChild(addSmallBtn);
    btnGrid.appendChild(subBigBtn);
    btnGrid.appendChild(subSmallBtn);

    var submitBtn = h.button('다 그렸어요', 'mx-btn pg-submit', function () {
      if (locked) return;
      var res = judge([big, small], targetVal, u);
      if (res !== 'ok') {
        if (onWrong) onWrong(res);
        return;
      }
      locked = true;
      wrap.classList.add('is-locked');
      sync();
      if (!doneCalled) {
        doneCalled = true;
        if (onDone) onDone([big, small]);
      }
    });

    function sync() {
      if (targetIconsEl) fillIcons(targetIconsEl, big, small, icon);
      addBigBtn.disabled = locked || big >= MAX_BIG;
      addSmallBtn.disabled = locked || small >= MAX_SMALL;
      subBigBtn.disabled = locked || big <= 0;
      subSmallBtn.disabled = locked || small <= 0;
      submitBtn.disabled = locked;
    }

    sync();
    wrap.appendChild(board);
    wrap.appendChild(btnGrid);
    wrap.appendChild(submitBtn);
    return { el: wrap };
  }

  global.PicGraphDraw = {
    split: split,
    valueOf: valueOf,
    judge: judge,
    graph: graph,
    buildPlay: buildPlay
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PicGraphDraw;
})(typeof window !== 'undefined' ? window : globalThis);
