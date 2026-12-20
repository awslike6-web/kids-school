// 초등 6학년 2학기 '3. 공간과 입체' 그리기 부품 SpaceDraw: 쌓기나무 겨냥도·위/앞/옆 그림·층 그림·그림 보기 (docs/math_6-2_space_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var DEFAULT_K = 0.35;
  var ISO_W = 190;
  var ISO_H = 150;
  var ISO_MAX_U = 34;
  var VIEW_MAX_CELL = 26;
  var ROW_MAX_CELL = 22;
  var PIC_MAX_CELL = 20;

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

  function toPositiveNum(val, fallback) {
    var num = Number(val);
    return (isFinite(num) && num > 0) ? num : fallback;
  }

  function toPositiveInt(val, fallback) {
    var num = Math.floor(Number(val));
    return (isFinite(num) && num >= 1) ? num : fallback;
  }

  function roundCoord(val) {
    return Math.round(val * 100) / 100;
  }

  function getK() {
    var core = global.SpaceCore;
    if (core && core.PROJ && isFinite(Number(core.PROJ.k))) {
      return Number(core.PROJ.k);
    }
    return DEFAULT_K;
  }

  function ptsAttr(list) {
    var out = [];
    var i;
    for (i = 0; i < list.length; i += 1) {
      out.push(list[i].x + ',' + list[i].y);
    }
    return out.join(' ');
  }

  function addLine(parent, p1, p2, cls) {
    parent.appendChild(makeSvg('line', {
      x1: p1.x,
      y1: p1.y,
      x2: p2.x,
      y2: p2.y,
      'class': cls
    }));
  }

  function addPoly(parent, pts, cls) {
    parent.appendChild(makeSvg('polygon', {
      points: ptsAttr(pts),
      'class': cls
    }));
  }

  function addRect(parent, x, y, w, h, cls) {
    parent.appendChild(makeSvg('rect', {
      x: roundCoord(x),
      y: roundCoord(y),
      width: roundCoord(w),
      height: roundCoord(h),
      'class': cls
    }));
  }

  function addText(parent, x, y, text, cls, anchor, baseline) {
    parent.appendChild(makeSvg('text', {
      x: roundCoord(x),
      y: roundCoord(y),
      'text-anchor': anchor || 'middle',
      'dominant-baseline': baseline || 'central',
      'class': cls
    }, text));
  }

  function createSvgWrap(ui, cls, ariaLabel, w, h) {
    var wrap = makeEl(ui, 'div', 'ss-wrap ' + cls);
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', ariaLabel);

    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + w + ' ' + h,
      width: String(w),
      height: String(h),
      'class': 'ss-svg',
      'aria-hidden': 'true'
    });
    wrap.appendChild(svg);
    return { wrap: wrap, svg: svg };
  }

  function fitCell(cols, rows, boxW, boxH, max) {
    var c = toPositiveInt(cols, 1);
    var r = toPositiveInt(rows, 1);
    var bw = toPositiveNum(boxW, 100);
    var bh = toPositiveNum(boxH, 100);
    var m = toPositiveInt(max, VIEW_MAX_CELL);
    var byW = Math.floor(bw / c);
    var byH = Math.floor(bh / r);
    return Math.max(1, Math.min(m, byW, byH));
  }

  function heightBounds(h, ghostBox) {
    var maxX = 0;
    var maxY = 0;
    var maxZ = 0;
    var y, x, row, val;

    if (Array.isArray(h)) {
      for (y = 0; y < h.length; y += 1) {
        row = h[y];
        if (!Array.isArray(row)) continue;
        for (x = 0; x < row.length; x += 1) {
          val = Math.floor(Number(row[x])) || 0;
          if (val > 0) {
            if (x + 1 > maxX) maxX = x + 1;
            if (y + 1 > maxY) maxY = y + 1;
            if (val > maxZ) maxZ = val;
          }
        }
      }
    }

    if (ghostBox && typeof ghostBox === 'object') {
      if (toPositiveNum(ghostBox.w, 0) > maxX) maxX = toPositiveNum(ghostBox.w, 0);
      if (toPositiveNum(ghostBox.d, 0) > maxY) maxY = toPositiveNum(ghostBox.d, 0);
      if (toPositiveNum(ghostBox.hgt, 0) > maxZ) maxZ = toPositiveNum(ghostBox.hgt, 0);
    }

    return {
      maxX: maxX > 0 ? maxX : 1,
      maxY: maxY > 0 ? maxY : 1,
      maxZ: maxZ > 0 ? maxZ : 1
    };
  }

  function drawOrder(h) {
    var list = [];
    var y, z, x, row, rowMaxZ, val;
    if (!Array.isArray(h)) return list;

    for (y = h.length - 1; y >= 0; y -= 1) {
      row = h[y];
      if (!Array.isArray(row)) continue;
      rowMaxZ = 0;
      for (x = 0; x < row.length; x += 1) {
        val = Math.floor(Number(row[x])) || 0;
        if (val > rowMaxZ) rowMaxZ = val;
      }
      for (z = 0; z < rowMaxZ; z += 1) {
        for (x = 0; x < row.length; x += 1) {
          val = Math.floor(Number(row[x])) || 0;
          if (val > z) {
            list.push({ x: x, y: y, z: z });
          }
        }
      }
    }
    return list;
  }

  function isoSize(h, u, ghostBox) {
    var b = heightBounds(h, ghostBox);
    var k = getK();
    var unit = toPositiveNum(u, 1);
    return {
      w: roundCoord((b.maxX + b.maxY * k) * unit),
      h: roundCoord((b.maxZ + b.maxY * k) * unit)
    };
  }

  function isoPoint(ox, oy, u, k, x, y, z) {
    return {
      x: roundCoord(ox + (x + y * k) * u),
      y: roundCoord(oy - (z + y * k) * u)
    };
  }

  function drawCube(parent, ox, oy, u, k, x, y, z) {
    var p000 = isoPoint(ox, oy, u, k, x, y, z);
    var p100 = isoPoint(ox, oy, u, k, x + 1, y, z);
    var p101 = isoPoint(ox, oy, u, k, x + 1, y, z + 1);
    var p001 = isoPoint(ox, oy, u, k, x, y, z + 1);
    var p011 = isoPoint(ox, oy, u, k, x, y + 1, z + 1);
    var p111 = isoPoint(ox, oy, u, k, x + 1, y + 1, z + 1);
    var p110 = isoPoint(ox, oy, u, k, x + 1, y + 1, z);

    addPoly(parent, [p001, p101, p111, p011], 'ss-top');
    addPoly(parent, [p000, p100, p101, p001], 'ss-front');
    addPoly(parent, [p100, p110, p111, p101], 'ss-side');
  }

  function drawGhostBox(parent, ox, oy, u, k, gb) {
    var w = toPositiveNum(gb.w, 0);
    var d = toPositiveNum(gb.d, 0);
    var hgt = toPositiveNum(gb.hgt, 0);
    if (!w || !d || !hgt) return;

    var p000 = isoPoint(ox, oy, u, k, 0, 0, 0);
    var pw00 = isoPoint(ox, oy, u, k, w, 0, 0);
    var pw0h = isoPoint(ox, oy, u, k, w, 0, hgt);
    var p00h = isoPoint(ox, oy, u, k, 0, 0, hgt);
    var p0dh = isoPoint(ox, oy, u, k, 0, d, hgt);
    var pwdh = isoPoint(ox, oy, u, k, w, d, hgt);
    var pwd0 = isoPoint(ox, oy, u, k, w, d, 0);

    addLine(parent, p000, pw00, 'ss-ghost');
    addLine(parent, pw00, pw0h, 'ss-ghost');
    addLine(parent, pw0h, p00h, 'ss-ghost');
    addLine(parent, p00h, p000, 'ss-ghost');
    addLine(parent, p00h, p0dh, 'ss-ghost');
    addLine(parent, p0dh, pwdh, 'ss-ghost');
    addLine(parent, pw0h, pwdh, 'ss-ghost');
    addLine(parent, pw00, pwd0, 'ss-ghost');
    addLine(parent, pwd0, pwdh, 'ss-ghost');
  }

  function iso(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var h = o.h;
    var ghostBox = o.ghostBox || null;
    var k = getK();
    var padLeft = 10;
    var padRight = 28;
    var padTop = 10;
    var padBottom = 24;
    var availW = ISO_W - padLeft - padRight;
    var availH = ISO_H - padTop - padBottom;

    var b = heightBounds(h, ghostBox);
    var spanX = b.maxX + b.maxY * k;
    var spanY = b.maxZ + b.maxY * k;
    var u = Math.min(ISO_MAX_U, availW / spanX, availH / spanY);
    var size = isoSize(h, u, ghostBox);

    var ox = padLeft + (availW - size.w) / 2;
    var oy = padTop + (availH + size.h) / 2;

    var res = createSvgWrap(ui, 'ss-iso-wrap', '쌓기나무 겨냥도', ISO_W, ISO_H);
    var svg = res.svg;
    var cubes = drawOrder(h);
    var i;
    for (i = 0; i < cubes.length; i += 1) {
      drawCube(svg, ox, oy, u, k, cubes[i].x, cubes[i].y, cubes[i].z);
    }

    if (ghostBox) {
      drawGhostBox(svg, ox, oy, u, k, ghostBox);
    }

    addText(svg, ox + size.w / 2, Math.min(ISO_H - 9, oy + 14), '앞', 'ss-dir', 'middle', 'central');
    addText(svg, Math.min(ISO_W - 11, ox + size.w + 14), oy - size.h / 2, '옆', 'ss-dir', 'middle', 'central');

    return { el: res.wrap };
  }

  function squaresBounds(squares) {
    var maxCol = 0;
    var maxRow = 0;
    var i, sq, c, r;
    if (Array.isArray(squares)) {
      for (i = 0; i < squares.length; i += 1) {
        sq = squares[i];
        if (!Array.isArray(sq) || sq.length < 2) continue;
        c = Math.floor(Number(sq[0])) + 1;
        r = Math.floor(Number(sq[1])) + 1;
        if (c > maxCol) maxCol = c;
        if (r > maxRow) maxRow = r;
      }
    }
    return {
      cols: maxCol > 0 ? maxCol : 1,
      rows: maxRow > 0 ? maxRow : 1
    };
  }

  function view(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var squares = Array.isArray(o.squares) ? o.squares : [];
    var title = cleanText(o.title);
    var hasFront = !!o.front;
    var hasGrid = !!(o.cols || o.rows);
    var bounds = squaresBounds(squares);
    var cols = o.cols ? toPositiveInt(o.cols, bounds.cols) : bounds.cols;
    var rows = o.rows ? toPositiveInt(o.rows, bounds.rows) : bounds.rows;
    var boxW = toPositiveNum(o.boxW, 100);
    var boxH = toPositiveNum(o.boxH, 100);
    var s = o.cell ? toPositiveInt(o.cell, 1) : fitCell(cols, rows, boxW, boxH, VIEW_MAX_CELL);

    var gridW = cols * s;
    var gridH = rows * s;
    var topH = title ? 20 : 4;
    var botH = hasFront ? 18 : 4;
    var svgW = Math.max(gridW + 8, title ? 56 : 0);
    var svgH = topH + gridH + botH;
    var gx = roundCoord((svgW - gridW) / 2);
    var gy = topH;

    var ariaLabel = title ? (title + ' 본 모양') : '쌓기나무 평면 그림';
    var res = createSvgWrap(ui, 'ss-view-wrap', ariaLabel, svgW, svgH);
    var svg = res.svg;
    var c, r, i, sq;

    if (hasGrid) {
      for (r = 0; r < rows; r += 1) {
        for (c = 0; c < cols; c += 1) {
          addRect(svg, gx + c * s, gy + (rows - 1 - r) * s, s, s, 'ss-slot');
        }
      }
    }

    for (i = 0; i < squares.length; i += 1) {
      sq = squares[i];
      if (!Array.isArray(sq) || sq.length < 2) continue;
      addRect(svg, gx + sq[0] * s, gy + (rows - 1 - sq[1]) * s, s, s, 'ss-cell');
    }

    var markGroup = makeSvg('g', { 'class': 'ss-marks' });
    var numGroup = makeSvg('g', { 'class': 'ss-nums' });
    svg.appendChild(markGroup);
    svg.appendChild(numGroup);

    function showMark(targetSq) {
      if (!Array.isArray(targetSq) || targetSq.length < 2) return;
      var cx = roundCoord(gx + (targetSq[0] + 0.5) * s);
      var cy = roundCoord(gy + (rows - 1 - targetSq[1] + 0.5) * s);
      markGroup.appendChild(makeSvg('circle', {
        cx: cx,
        cy: cy,
        r: roundCoord(s * 0.35),
        'class': 'ss-mark'
      }));
    }

    function showNumbers(nums) {
      while (numGroup.firstChild) {
        numGroup.removeChild(numGroup.firstChild);
      }
      if (!Array.isArray(nums)) return;
      var idx, item, cx, cy;
      for (idx = 0; idx < nums.length; idx += 1) {
        item = nums[idx];
        if (!item || !Array.isArray(item.sq) || item.sq.length < 2) continue;
        cx = gx + (item.sq[0] + 0.5) * s;
        cy = gy + (rows - 1 - item.sq[1] + 0.5) * s;
        addText(numGroup, cx, cy, String(item.n), 'ss-num', 'middle', 'central');
      }
    }

    if (o.mark) showMark(o.mark);
    if (o.numbers) showNumbers(o.numbers);

    if (title) {
      addText(svg, svgW / 2, 10, title, 'ss-title', 'middle', 'central');
    }
    if (hasFront) {
      addText(svg, svgW / 2, gy + gridH + 11, '앞쪽', 'ss-dir', 'middle', 'central');
    }

    return {
      el: res.wrap,
      showNumbers: showNumbers,
      showMark: showMark
    };
  }

  function isoWithTop(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var topRaw = (o.top && typeof o.top === 'object') ? o.top : {};
    var row = makeEl(ui, 'div', 'ss-row ss-iso-top');

    var isoRes = iso(ui, { h: o.h, ghostBox: o.ghostBox || null });
    var topRes = view(ui, {
      squares: topRaw.squares,
      numbers: topRaw.numbers,
      mark: topRaw.mark,
      title: '위에서',
      front: true,
      boxW: 90,
      boxH: 100
    });

    row.appendChild(isoRes.el);
    row.appendChild(topRes.el);
    return { el: row, top: topRes };
  }

  function threeViews(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var topRaw = (o.top && typeof o.top === 'object') ? o.top : {};
    var frontRaw = (o.front && typeof o.front === 'object') ? o.front : {};
    var sideRaw = (o.side && typeof o.side === 'object') ? o.side : {};

    var bTop = squaresBounds(topRaw.squares);
    var bFront = squaresBounds(frontRaw.squares);
    var bSide = squaresBounds(sideRaw.squares);

    var cell = Math.min(
      fitCell(bTop.cols, bTop.rows, 88, 88, ROW_MAX_CELL),
      fitCell(bFront.cols, bFront.rows, 88, 88, ROW_MAX_CELL),
      fitCell(bSide.cols, bSide.rows, 88, 88, ROW_MAX_CELL)
    );

    var topRes = view(ui, {
      squares: topRaw.squares,
      numbers: topRaw.numbers,
      mark: topRaw.mark,
      title: '위에서',
      front: true,
      cell: cell
    });
    var frontRes = view(ui, {
      squares: frontRaw.squares,
      numbers: frontRaw.numbers,
      mark: frontRaw.mark,
      title: '앞에서',
      front: false,
      cell: cell
    });
    var sideRes = view(ui, {
      squares: sideRaw.squares,
      numbers: sideRaw.numbers,
      mark: sideRaw.mark,
      title: '옆에서',
      front: false,
      cell: cell
    });

    var row = makeEl(ui, 'div', 'ss-row ss-three');
    row.appendChild(topRes.el);
    row.appendChild(frontRes.el);
    row.appendChild(sideRes.el);
    return { el: row, top: topRes };
  }

  function layers(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var h = Array.isArray(o.h) ? o.h : [];
    var b = heightBounds(h, null);
    var row = makeEl(ui, 'div', 'ss-row ss-layers');
    var cell = fitCell(b.maxX, b.maxY, 88, 88, ROW_MAX_CELL);
    var layer, y, x, line, val, sqs, v;

    if (drawOrder(h).length === 0) return { el: row };

    for (layer = 1; layer <= b.maxZ; layer += 1) {
      sqs = [];
      for (y = 0; y < h.length; y += 1) {
        line = h[y];
        if (!Array.isArray(line)) continue;
        for (x = 0; x < line.length; x += 1) {
          val = Math.floor(Number(line[x])) || 0;
          if (val >= layer) sqs.push([x, y]);
        }
      }
      v = view(ui, {
        squares: sqs,
        cols: b.maxX,
        rows: b.maxY,
        cell: cell,
        title: String(layer) + '층',
        front: true
      });
      row.appendChild(v.el);
    }

    return { el: row };
  }

  function pictureChoices(node, map, opts) {
    if (!node || !map || typeof map !== 'object') return;
    var o = (opts && typeof opts === 'object') ? opts : {};
    var isFront = !!o.front;
    var btns = node.querySelectorAll('.mx-choice');
    var matched = [];
    var maxCols = 1;
    var maxRows = 1;
    var i, btn, token, sqs, b, cell, v, svg, rowNode;

    for (i = 0; i < btns.length; i += 1) {
      btn = btns[i];
      token = cleanText(btn.textContent);
      if (Object.prototype.hasOwnProperty.call(map, token) && Array.isArray(map[token])) {
        sqs = map[token];
        b = squaresBounds(sqs);
        if (b.cols > maxCols) maxCols = b.cols;
        if (b.rows > maxRows) maxRows = b.rows;
        matched.push({ btn: btn, squares: sqs });
      }
    }

    if (matched.length === 0) return;

    cell = fitCell(maxCols, maxRows, 76, isFront ? 58 : 70, PIC_MAX_CELL);
    for (i = 0; i < matched.length; i += 1) {
      btn = matched[i].btn;
      v = view(null, {
        squares: matched[i].squares,
        cell: cell,
        front: isFront
      });
      svg = v.el.querySelector('svg');
      btn.textContent = '';
      btn.setAttribute('aria-label', '보기 그림');
      if (svg) btn.appendChild(svg);
    }

    rowNode = (node.classList && node.classList.contains('mx-choice-row'))
      ? node
      : (node.querySelector ? node.querySelector('.mx-choice-row') : null);
    if (rowNode && rowNode.classList) {
      rowNode.classList.add('ss-pic-choices');
    }
  }

  global.SpaceDraw = {
    iso: iso,
    view: view,
    isoWithTop: isoWithTop,
    threeViews: threeViews,
    layers: layers,
    pictureChoices: pictureChoices,
    fitCell: fitCell,
    isoSize: isoSize,
    drawOrder: drawOrder
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.SpaceDraw;
})(typeof window !== 'undefined' ? window : globalThis);
