// 초등 6학년 1학기 '4. 비와 비율' 그리기 부품 RatioDraw: 대응 표·구슬·칸 그림·비교 카드 (docs/math_6-1_ratio_spec.md)
(function (global) {
  'use strict';

  var GRID_PRESETS = {
    10: { cols: 5, rows: 2, size: 40 },
    20: { cols: 5, rows: 4, size: 36 },
    25: { cols: 5, rows: 5, size: 36 },
    50: { cols: 10, rows: 5, size: 24 }
  };

  function makeEl(ui, tag, cls, text) {
    if (ui && typeof ui.el === 'function') {
      return ui.el(tag, cls, text);
    }
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function toInt(val, fallback) {
    var num = parseInt(val, 10);
    return isNaN(num) ? fallback : num;
  }

  function toNum(val, fallback) {
    var num = Number(val);
    return isFinite(num) ? num : fallback;
  }

  function clamp(val, min, max) {
    if (val < min) return min;
    if (val > max) return max;
    return val;
  }

  function cleanText(val) {
    if (val === undefined || val === null) return '';
    return String(val).trim();
  }

  function formatNum(val) {
    var rounded = Math.round(val * 1000) / 1000;
    return String(rounded);
  }

  function buildPairAria(aLabel, bLabel, cols, n, mark) {
    var topVals = [];
    var botVals = [];
    var c;
    for (c = 1; c <= cols; c += 1) {
      topVals.push(String(c));
      botVals.push(formatNum(c * n));
    }
    var text = aLabel + ' ' + topVals.join(', ') + '일 때 ' + bLabel + ' ' + botVals.join(', ');
    if (mark >= 1 && mark <= cols) {
      text += ', ' + mark + '번째 열 강조';
    }
    return text;
  }

  function buildTokensAria(rows) {
    var parts = [];
    var i, row, label, count;
    for (i = 0; i < rows.length; i += 1) {
      row = rows[i] || {};
      label = cleanText(row.label);
      count = clamp(toInt(row.count, 0), 0, 9);
      if (label) {
        parts.push(label + ' ' + count + '개');
      } else {
        parts.push(count + '개');
      }
    }
    return parts.join(', ');
  }

  function buildCompareAria(items) {
    var parts = [];
    var i, item, name, lines, j, lineText, lineParts;
    for (i = 0; i < items.length; i += 1) {
      item = items[i] || {};
      name = cleanText(item.name);
      lines = Array.isArray(item.lines) ? item.lines : [];
      lineParts = [];
      for (j = 0; j < lines.length; j += 1) {
        lineText = cleanText(lines[j]);
        if (lineText) lineParts.push(lineText);
      }
      if (name && lineParts.length) {
        parts.push(name + ' ' + lineParts.join(', '));
      } else if (name) {
        parts.push(name);
      } else if (lineParts.length) {
        parts.push(lineParts.join(', '));
      }
    }
    return parts.join(' / ');
  }

  function pairTable(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var aName = cleanText(o.aName);
    var bName = cleanText(o.bName);
    var aLabel = aName ? aName + ' 수' : '수';
    var bLabel = bName ? bName + ' 수' : '수';
    var n = toNum(o.n, 1);
    var cols = clamp(toInt(o.cols, 4), 1, 5);
    var mark = toInt(o.mark, 0);

    var wrap = makeEl(ui, 'div', 'rt-pt-wrap');
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', buildPairAria(aLabel, bLabel, cols, n, mark));

    var table = makeEl(ui, 'table', 'rt-pt');
    var tbody = makeEl(ui, 'tbody', 'rt-pt-body');
    var rowA = makeEl(ui, 'tr', 'rt-pt-row');
    var rowB = makeEl(ui, 'tr', 'rt-pt-row');

    var headA = makeEl(ui, 'th', 'rt-pt-head', aLabel);
    headA.setAttribute('scope', 'row');
    var headB = makeEl(ui, 'th', 'rt-pt-head', bLabel);
    headB.setAttribute('scope', 'row');
    rowA.appendChild(headA);
    rowB.appendChild(headB);

    var c, isMark, cellCls, tdA, tdB;
    for (c = 1; c <= cols; c += 1) {
      isMark = (c === mark);
      cellCls = isMark ? 'rt-pt-cell rt-pt-mark' : 'rt-pt-cell';
      tdA = makeEl(ui, 'td', cellCls, String(c));
      tdB = makeEl(ui, 'td', cellCls, formatNum(c * n));
      rowA.appendChild(tdA);
      rowB.appendChild(tdB);
    }

    tbody.appendChild(rowA);
    tbody.appendChild(rowB);
    table.appendChild(tbody);
    wrap.appendChild(table);
    return { el: wrap };
  }

  function tokens(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var rows = Array.isArray(o.rows) ? o.rows : [];
    var wrap = makeEl(ui, 'div', 'rt-tokens');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', buildTokensAria(rows));

    var i, row, label, icon, count, rowEl, labelEl, stripEl, j, itemEl;
    for (i = 0; i < rows.length; i += 1) {
      row = rows[i] || {};
      label = cleanText(row.label);
      icon = cleanText(row.icon) || '●';
      count = clamp(toInt(row.count, 0), 0, 9);

      rowEl = makeEl(ui, 'div', 'rt-tok-row');
      if (label) {
        labelEl = makeEl(ui, 'div', 'rt-tok-label', label);
        rowEl.appendChild(labelEl);
      }

      stripEl = makeEl(ui, 'div', 'rt-tok-items');
      stripEl.setAttribute('aria-hidden', 'true');
      for (j = 0; j < count; j += 1) {
        itemEl = makeEl(ui, 'span', 'rt-tok-item', icon);
        stripEl.appendChild(itemEl);
      }
      rowEl.appendChild(stripEl);
      wrap.appendChild(rowEl);
    }

    return { el: wrap };
  }

  function grid(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var rawTotal = toInt(o.total, 10);
    var total = GRID_PRESETS[rawTotal] ? rawTotal : 10;
    var shaded = clamp(toInt(o.shaded, 0), 0, total);

    var wrap = makeEl(ui, 'div', 'rt-grid-wrap');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', total + '칸 중 ' + shaded + '칸 색칠');

    var board = makeEl(ui, 'div', 'rt-grid rt-grid-' + total);
    board.setAttribute('aria-hidden', 'true');

    var i, cellCls;
    for (i = 0; i < total; i += 1) {
      cellCls = i < shaded ? 'rt-cell on' : 'rt-cell';
      board.appendChild(makeEl(ui, 'span', cellCls, ''));
    }

    wrap.appendChild(board);
    return { el: wrap };
  }

  function compare(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var items = Array.isArray(o.items) ? o.items : [];

    var wrap = makeEl(ui, 'div', 'rt-cmp');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', buildCompareAria(items));

    var i, item, name, lines, cardCls, card, badge, list, j, lineText;
    for (i = 0; i < items.length; i += 1) {
      item = items[i] || {};
      name = cleanText(item.name);
      lines = Array.isArray(item.lines) ? item.lines : [];
      cardCls = i === 0 ? 'rt-cmp-card rt-cmp-a' : 'rt-cmp-card rt-cmp-b';
      card = makeEl(ui, 'div', cardCls);

      badge = makeEl(ui, 'div', 'rt-cmp-badge', name);
      card.appendChild(badge);

      list = makeEl(ui, 'div', 'rt-cmp-lines');
      for (j = 0; j < lines.length; j += 1) {
        lineText = cleanText(lines[j]);
        if (lineText) {
          list.appendChild(makeEl(ui, 'div', 'rt-cmp-line', lineText));
        }
      }
      card.appendChild(list);
      wrap.appendChild(card);
    }

    return { el: wrap };
  }

  global.RatioDraw = {
    pairTable: pairTable,
    tokens: tokens,
    grid: grid,
    compare: compare
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.RatioDraw;
})(typeof window !== 'undefined' ? window : globalThis);
