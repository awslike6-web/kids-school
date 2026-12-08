// 초등 6학년 1학기 '5. 여러 가지 그래프' 그리기 부품 VGraphDraw: 띠그래프·원그래프·조사한 표·두 띠 비교 (docs/math_6-1_vgraph_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var PIE_CX = 110;
  var PIE_CY = 110;
  var PIE_R = 96;

  function makeEl(ui, tag, cls, text) {
    if (ui && typeof ui.el === 'function') {
      return ui.el(tag, cls, text);
    }
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeSvg(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    var key;
    if (attrs) {
      for (key in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, key)) {
          node.setAttribute(key, String(attrs[key]));
        }
      }
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function cleanText(val) {
    if (val === undefined || val === null) return '';
    return String(val).trim();
  }

  function toNum(val, fallback) {
    var num = Number(val);
    return isFinite(num) ? num : fallback;
  }

  function parseBlank(val) {
    if (val === undefined || val === null || val === '') return -1;
    var num = parseInt(val, 10);
    return isNaN(num) ? -1 : num;
  }

  function roundCoord(val) {
    return Math.round(val * 100) / 100;
  }

  function polarPoint(cx, cy, r, deg) {
    var rad = (deg - 90) * Math.PI / 180;
    return {
      x: roundCoord(cx + r * Math.cos(rad)),
      y: roundCoord(cy + r * Math.sin(rad))
    };
  }

  function normalizeItems(raw) {
    var list = Array.isArray(raw) ? raw : [];
    var out = [];
    var i, item, pct;
    for (i = 0; i < list.length; i += 1) {
      item = list[i] || {};
      pct = Math.max(0, toNum(item.pct, 0));
      out.push({
        name: cleanText(item.name),
        pct: pct
      });
    }
    return out;
  }

  function buildItemsAria(items, showPct, blankIdx, suffix) {
    var parts = [];
    var i, it;
    for (i = 0; i < items.length; i += 1) {
      it = items[i];
      if (showPct) {
        if (i === blankIdx) {
          parts.push(it.name + ' 모름');
        } else {
          parts.push(it.name + ' ' + it.pct + '%');
        }
      } else {
        parts.push(it.name);
      }
    }
    if (showPct) return parts.join(', ');
    return parts.join(', ') + (suffix ? ' ' + suffix : '');
  }

  function buildBandBar(ui, items, showPct, blankIdx) {
    var bar = makeEl(ui, 'div', 'vg-band-bar');
    bar.setAttribute('aria-hidden', 'true');
    var i, it, seg, pctText;
    for (i = 0; i < items.length; i += 1) {
      it = items[i];
      seg = makeEl(ui, 'div', 'vg-seg vg-c' + (i % 4));
      seg.style.width = it.pct + '%';
      seg.appendChild(makeEl(ui, 'span', 'vg-seg-name', it.name));
      if (showPct) {
        pctText = (i === blankIdx) ? '?' : (it.pct + '%');
        seg.appendChild(makeEl(ui, 'span', 'vg-seg-pct', pctText));
      }
      bar.appendChild(seg);
    }
    return bar;
  }

  function buildBandScale(ui) {
    var box = makeEl(ui, 'div', 'vg-scale-box');
    box.setAttribute('aria-hidden', 'true');

    var scale = makeEl(ui, 'div', 'vg-scale');
    var p, isMajor, tickCls, tick, numCls, num;
    for (p = 0; p <= 100; p += 5) {
      isMajor = (p % 10 === 0);
      tickCls = isMajor ? 'vg-tick vg-tick-major' : 'vg-tick vg-tick-minor';
      if (p === 100) tickCls += ' vg-tick-end';
      tick = makeEl(ui, 'span', tickCls);
      tick.style.left = p + '%';
      scale.appendChild(tick);

      if (isMajor) {
        numCls = 'vg-scale-num';
        if (p === 0) numCls += ' vg-num-start';
        else if (p === 100) numCls += ' vg-num-end';
        num = makeEl(ui, 'span', numCls, String(p));
        if (p > 0 && p < 100) num.style.left = p + '%';
        scale.appendChild(num);
      }
    }
    box.appendChild(scale);
    box.appendChild(makeEl(ui, 'div', 'vg-scale-unit', '(%)'));
    return box;
  }

  function band(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var title = cleanText(o.title);
    var items = normalizeItems(o.items);
    var showPct = !!o.showPct;
    var blankIdx = showPct ? parseBlank(o.blank) : -1;

    var wrap = makeEl(ui, 'div', 'vg-wrap vg-band-wrap');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', buildItemsAria(items, showPct, blankIdx, '띠그래프'));

    if (title) {
      wrap.appendChild(makeEl(ui, 'div', 'vg-title', title));
    }
    wrap.appendChild(buildBandBar(ui, items, showPct, blankIdx));
    wrap.appendChild(buildBandScale(ui));
    return { el: wrap };
  }

  function appendPieTicks(svg) {
    var k, deg, outerR, p1, p2, cls;
    for (k = 0; k < 20; k += 1) {
      deg = k * 18;
      outerR = (k % 5 === 0) ? 106 : 102;
      p1 = polarPoint(PIE_CX, PIE_CY, PIE_R, deg);
      p2 = polarPoint(PIE_CX, PIE_CY, outerR, deg);
      cls = (k % 5 === 0) ? 'vg-pie-tick vg-pie-tick-major' : 'vg-pie-tick';
      svg.appendChild(makeSvg('line', {
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y,
        'class': cls
      }));
    }
  }

  function pie(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var title = cleanText(o.title);
    var isEmpty = !!o.empty;
    var items = normalizeItems(o.items);
    var showPct = !!o.showPct;
    var blankIdx = showPct ? parseBlank(o.blank) : -1;

    var wrap = makeEl(ui, 'div', 'vg-wrap vg-pie-wrap');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute(
      'aria-label',
      isEmpty ? '눈금 20칸 원' : buildItemsAria(items, showPct, blankIdx, '원그래프')
    );

    if (title) {
      wrap.appendChild(makeEl(ui, 'div', 'vg-title', title));
    }

    var svg = makeSvg('svg', {
      viewBox: '0 0 220 220',
      width: '220',
      height: '220',
      'class': 'vg-pie',
      'aria-hidden': 'true'
    });

    if (isEmpty) {
      svg.appendChild(makeSvg('circle', {
        cx: PIE_CX,
        cy: PIE_CY,
        r: PIE_R,
        'class': 'vg-pie-empty'
      }));
      svg.appendChild(makeSvg('line', {
        x1: PIE_CX,
        y1: PIE_CY,
        x2: PIE_CX,
        y2: PIE_CY - PIE_R,
        'class': 'vg-pie-hand'
      }));
      appendPieTicks(svg);
    } else {
      var startDeg = 0;
      var i, it, sweep, endDeg, p1, p2, largeArc, dPath;
      var midDeg, isSmall, lr, lp, nameY, pctY, nameCls, pctCls, pctText;

      for (i = 0; i < items.length; i += 1) {
        it = items[i];
        sweep = it.pct * 3.6;
        endDeg = startDeg + sweep;
        p1 = polarPoint(PIE_CX, PIE_CY, PIE_R, startDeg);
        p2 = polarPoint(PIE_CX, PIE_CY, PIE_R, endDeg);
        largeArc = sweep > 180 ? 1 : 0;
        dPath = 'M ' + PIE_CX + ' ' + PIE_CY +
          ' L ' + p1.x + ' ' + p1.y +
          ' A ' + PIE_R + ' ' + PIE_R + ' 0 ' + largeArc + ' 1 ' + p2.x + ' ' + p2.y +
          ' Z';
        svg.appendChild(makeSvg('path', {
          d: dPath,
          'class': 'vg-slice vg-c' + (i % 4)
        }));
        startDeg = endDeg;
      }

      svg.appendChild(makeSvg('circle', {
        cx: PIE_CX,
        cy: PIE_CY,
        r: PIE_R,
        'class': 'vg-pie-ring'
      }));
      appendPieTicks(svg);

      startDeg = 0;
      for (i = 0; i < items.length; i += 1) {
        it = items[i];
        sweep = it.pct * 3.6;
        midDeg = startDeg + sweep / 2;
        isSmall = it.pct <= 15;
        lr = isSmall ? 67 : 58;
        lp = polarPoint(PIE_CX, PIE_CY, lr, midDeg);
        nameCls = isSmall ? 'vg-pie-name vg-pie-sm' : 'vg-pie-name';
        pctCls = isSmall ? 'vg-pie-pct vg-pie-sm' : 'vg-pie-pct';

        if (showPct) {
          nameY = roundCoord(lp.y - (isSmall ? 5 : 6));
          pctY = roundCoord(lp.y + (isSmall ? 6 : 8));
          pctText = (i === blankIdx) ? '?' : (it.pct + '%');
          svg.appendChild(makeSvg('text', {
            x: lp.x,
            y: nameY,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'class': nameCls
          }, it.name));
          svg.appendChild(makeSvg('text', {
            x: lp.x,
            y: pctY,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'class': pctCls
          }, pctText));
        } else {
          svg.appendChild(makeSvg('text', {
            x: lp.x,
            y: lp.y,
            'text-anchor': 'middle',
            'dominant-baseline': 'central',
            'class': nameCls
          }, it.name));
        }
        startDeg += sweep;
      }
    }

    wrap.appendChild(svg);
    return { el: wrap };
  }

  function dataTable(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var title = cleanText(o.title);
    var unit = cleanText(o.unit);
    var names = Array.isArray(o.names) ? o.names : [];
    var values = Array.isArray(o.values) ? o.values : [];
    var hasTotal = (o.total !== undefined && o.total !== null);
    var blankIdx = parseBlank(o.blank);

    var headText = '';
    if (title && unit) headText = title + ' (단위: ' + unit + ')';
    else if (title) headText = title;
    else if (unit) headText = '(단위: ' + unit + ')';

    var colCount = names.length + (hasTotal ? 1 : 0);
    var tableW = Math.min(colCount * 56, 290);

    var ariaParts = [];
    var i, nameStr, valStr, isBlank;
    for (i = 0; i < names.length; i += 1) {
      nameStr = cleanText(names[i]);
      isBlank = (i === blankIdx);
      valStr = isBlank ? '모름' : cleanText(values[i]);
      ariaParts.push(nameStr + ' ' + valStr);
    }
    if (hasTotal) {
      ariaParts.push('합계 ' + (blankIdx === names.length ? '모름' : cleanText(o.total)));
    }

    var wrap = makeEl(ui, 'div', 'vg-wrap vg-dt-wrap');
    wrap.setAttribute('role', 'region');
    wrap.setAttribute('aria-label', (headText ? headText + ': ' : '') + ariaParts.join(', '));

    if (headText) {
      wrap.appendChild(makeEl(ui, 'div', 'vg-title', headText));
    }

    var table = makeEl(ui, 'table', 'vg-dt');
    table.style.width = tableW + 'px';
    var tbody = makeEl(ui, 'tbody', 'vg-dt-body');
    var rowHead = makeEl(ui, 'tr', 'vg-dt-row');
    var rowVal = makeEl(ui, 'tr', 'vg-dt-row');
    var th, td, tdCls;

    for (i = 0; i < names.length; i += 1) {
      th = makeEl(ui, 'th', 'vg-dt-th', cleanText(names[i]));
      th.setAttribute('scope', 'col');
      rowHead.appendChild(th);

      isBlank = (i === blankIdx);
      tdCls = isBlank ? 'vg-dt-td vg-dt-blank' : 'vg-dt-td';
      td = makeEl(ui, 'td', tdCls, isBlank ? '?' : cleanText(values[i]));
      rowVal.appendChild(td);
    }

    if (hasTotal) {
      th = makeEl(ui, 'th', 'vg-dt-th vg-dt-total', '합계');
      th.setAttribute('scope', 'col');
      rowHead.appendChild(th);

      isBlank = (blankIdx === names.length);
      tdCls = isBlank ? 'vg-dt-td vg-dt-total vg-dt-blank' : 'vg-dt-td vg-dt-total';
      td = makeEl(ui, 'td', tdCls, isBlank ? '?' : cleanText(o.total));
      rowVal.appendChild(td);
    }

    tbody.appendChild(rowHead);
    tbody.appendChild(rowVal);
    table.appendChild(tbody);
    wrap.appendChild(table);
    return { el: wrap };
  }

  function twoBands(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var title = cleanText(o.title);
    var labels = Array.isArray(o.labels) ? o.labels : [];
    var bands = Array.isArray(o.bands) ? o.bands : [];
    var showPct = !!o.showPct;

    var ariaParts = [];
    var i, lbl, items;
    for (i = 0; i < bands.length; i += 1) {
      lbl = cleanText(labels[i]);
      items = normalizeItems(bands[i]);
      ariaParts.push((lbl ? lbl + ': ' : '') + buildItemsAria(items, showPct, -1, ''));
    }

    var wrap = makeEl(ui, 'div', 'vg-wrap vg-two-wrap');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', ariaParts.join(' / '));

    if (title) {
      wrap.appendChild(makeEl(ui, 'div', 'vg-title', title));
    }

    var list = makeEl(ui, 'div', 'vg-two-list');
    list.setAttribute('aria-hidden', 'true');
    var block;
    for (i = 0; i < bands.length; i += 1) {
      lbl = cleanText(labels[i]);
      items = normalizeItems(bands[i]);
      block = makeEl(ui, 'div', 'vg-two-item');
      if (lbl) {
        block.appendChild(makeEl(ui, 'div', 'vg-two-label', lbl));
      }
      block.appendChild(buildBandBar(ui, items, showPct, -1));
      list.appendChild(block);
    }

    wrap.appendChild(list);
    wrap.appendChild(buildBandScale(ui));
    return { el: wrap };
  }

  global.VGraphDraw = {
    band: band,
    pie: pie,
    dataTable: dataTable,
    twoBands: twoBands
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.VGraphDraw;
})(typeof window !== 'undefined' ? window : globalThis);
