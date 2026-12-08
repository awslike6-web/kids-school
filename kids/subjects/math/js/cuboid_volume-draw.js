// 초등 6학년 1학기 '6. 직육면체의 겉넓이와 부피' 그리기 부품 CVolDraw: 겨냥도·쌓기나무·두 덩어리·전개도 (docs/math_6-1_cvol_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var COS45 = Math.SQRT1_2;
  var SIN45 = Math.SQRT1_2;
  var DEFAULT_K = 0.5;
  var TWO_STACK_K = 0.7;
  var STACK_K = 0.7; // 쌓기나무는 깊이 칸을 셀 수 있게 겨냥도(0.5)보다 깊게
  var MAX_U = 30;
  var NET_MAX_U = 22;
  var NET_MIN_U = 6;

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
    var num = Math.round(Number(val));
    return (isFinite(num) && num >= 1) ? num : fallback;
  }

  function roundCoord(val) {
    return Math.round(val * 100) / 100;
  }

  function dimText(val, unit) {
    var u = cleanText(unit);
    return u ? (String(val) + ' ' + u) : String(val);
  }

  function projectPoint(ox, oy, u, k, x, y, z) {
    return {
      x: roundCoord(ox + (x + z * k * COS45) * u),
      y: roundCoord(oy - (y + z * k * SIN45) * u)
    };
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

  function addText(parent, x, y, text, cls, anchor, baseline) {
    parent.appendChild(makeSvg('text', {
      x: roundCoord(x),
      y: roundCoord(y),
      'text-anchor': anchor || 'middle',
      'dominant-baseline': baseline || 'central',
      'class': cls
    }, text));
  }

  function computeUnit(a, b, c, k, availW, availH, maxU) {
    var dk = k * COS45;
    var spanX = a + b * dk;
    var spanY = c + b * dk;
    return Math.min(availW / spanX, availH / spanY, maxU);
  }

  function computeCuboidSize(a, b, c, k, u) {
    var dk = k * COS45;
    return {
      w: (a + b * dk) * u,
      h: (c + b * dk) * u
    };
  }

  function drawVisibleFaces(parent, a, b, c, ox, oy, u, k) {
    var p000 = projectPoint(ox, oy, u, k, 0, 0, 0);
    var pa00 = projectPoint(ox, oy, u, k, a, 0, 0);
    var pac0 = projectPoint(ox, oy, u, k, a, c, 0);
    var p0c0 = projectPoint(ox, oy, u, k, 0, c, 0);
    var pa0b = projectPoint(ox, oy, u, k, a, 0, b);
    var pacb = projectPoint(ox, oy, u, k, a, c, b);
    var p0cb = projectPoint(ox, oy, u, k, 0, c, b);

    addPoly(parent, [p000, pa00, pac0, p0c0], 'cv-face-front');
    addPoly(parent, [p0c0, pac0, pacb, p0cb], 'cv-face-top');
    addPoly(parent, [pa00, pa0b, pacb, pac0], 'cv-face-side');
  }

  function drawHiddenEdges(parent, a, b, c, ox, oy, u, k) {
    var p00b = projectPoint(ox, oy, u, k, 0, 0, b);
    var p000 = projectPoint(ox, oy, u, k, 0, 0, 0);
    var pa0b = projectPoint(ox, oy, u, k, a, 0, b);
    var p0cb = projectPoint(ox, oy, u, k, 0, c, b);

    addLine(parent, p00b, p000, 'cv-edge-hidden');
    addLine(parent, p00b, pa0b, 'cv-edge-hidden');
    addLine(parent, p00b, p0cb, 'cv-edge-hidden');
  }

  function drawVisibleEdges(parent, a, b, c, ox, oy, u, k) {
    var p000 = projectPoint(ox, oy, u, k, 0, 0, 0);
    var pa00 = projectPoint(ox, oy, u, k, a, 0, 0);
    var pac0 = projectPoint(ox, oy, u, k, a, c, 0);
    var p0c0 = projectPoint(ox, oy, u, k, 0, c, 0);
    var pa0b = projectPoint(ox, oy, u, k, a, 0, b);
    var pacb = projectPoint(ox, oy, u, k, a, c, b);
    var p0cb = projectPoint(ox, oy, u, k, 0, c, b);

    addLine(parent, p000, pa00, 'cv-edge');
    addLine(parent, pa00, pac0, 'cv-edge');
    addLine(parent, pac0, p0c0, 'cv-edge');
    addLine(parent, p0c0, p000, 'cv-edge');
    addLine(parent, p0c0, p0cb, 'cv-edge');
    addLine(parent, pac0, pacb, 'cv-edge');
    addLine(parent, p0cb, pacb, 'cv-edge');
    addLine(parent, pa00, pa0b, 'cv-edge');
    addLine(parent, pa0b, pacb, 'cv-edge');
  }

  function drawStackGrid(parent, a, b, c, ox, oy, u, k) {
    var i, j, m;
    for (i = 1; i < a; i += 1) {
      addLine(
        parent,
        projectPoint(ox, oy, u, k, i, 0, 0),
        projectPoint(ox, oy, u, k, i, c, 0),
        'cv-grid'
      );
      addLine(
        parent,
        projectPoint(ox, oy, u, k, i, c, 0),
        projectPoint(ox, oy, u, k, i, c, b),
        'cv-grid'
      );
    }
    for (j = 1; j < c; j += 1) {
      addLine(
        parent,
        projectPoint(ox, oy, u, k, 0, j, 0),
        projectPoint(ox, oy, u, k, a, j, 0),
        'cv-grid'
      );
      addLine(
        parent,
        projectPoint(ox, oy, u, k, a, j, 0),
        projectPoint(ox, oy, u, k, a, j, b),
        'cv-grid'
      );
    }
    for (m = 1; m < b; m += 1) {
      addLine(
        parent,
        projectPoint(ox, oy, u, k, 0, c, m),
        projectPoint(ox, oy, u, k, a, c, m),
        'cv-grid'
      );
      addLine(
        parent,
        projectPoint(ox, oy, u, k, a, 0, m),
        projectPoint(ox, oy, u, k, a, c, m),
        'cv-grid'
      );
    }
  }

  function drawStackAt(parent, a, b, c, ox, oy, u, k) {
    drawVisibleFaces(parent, a, b, c, ox, oy, u, k);
    drawStackGrid(parent, a, b, c, ox, oy, u, k);
    drawVisibleEdges(parent, a, b, c, ox, oy, u, k);
  }

  function createSvgWrap(ui, cls, ariaLabel, w, h) {
    var wrap = makeEl(ui, 'div', 'cv-wrap ' + cls);
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', ariaLabel);

    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + w + ' ' + h,
      width: String(w),
      height: String(h),
      'class': 'cv-svg',
      'aria-hidden': 'true'
    });
    wrap.appendChild(svg);
    return { wrap: wrap, svg: svg };
  }

  function box(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var a = toPositiveNum(o.a, 4);
    var b = toPositiveNum(o.b, 3);
    var c = toPositiveNum(o.c, 3);
    var unit = cleanText(o.unit);
    var showLabels = !!o.labels;
    var isCube = (a === b && b === c);

    var ariaLabel = isCube
      ? ('한 모서리 ' + dimText(a, unit) + '인 정육면체')
      : ('가로 ' + dimText(a, unit) + ', 세로 ' + dimText(b, unit) + ', 높이 ' + dimText(c, unit) + '인 직육면체');

    var W = 300;
    var H = 190;
    var padLeft = 42;
    var padRight = 42;
    var padTop = 16;
    var padBottom = 20;
    var availW = W - padLeft - padRight;
    var availH = H - padTop - padBottom;

    var u = computeUnit(a, b, c, DEFAULT_K, availW, availH, MAX_U);
    var size = computeCuboidSize(a, b, c, DEFAULT_K, u);
    var ox = padLeft + (availW - size.w) / 2;
    var oy = padTop + (availH + size.h) / 2;

    var res = createSvgWrap(ui, 'cv-box-wrap', ariaLabel, W, H);
    var svg = res.svg;

    drawVisibleFaces(svg, a, b, c, ox, oy, u, DEFAULT_K);
    drawHiddenEdges(svg, a, b, c, ox, oy, u, DEFAULT_K);
    drawVisibleEdges(svg, a, b, c, ox, oy, u, DEFAULT_K);

    if (showLabels) {
      var midFrontBottom = projectPoint(ox, oy, u, DEFAULT_K, a / 2, 0, 0);
      addText(svg, midFrontBottom.x, midFrontBottom.y + 12, dimText(a, unit), 'cv-dim', 'middle', 'central');

      if (!isCube) {
        // 세로: 오른쪽 아래 깊이 모서리 바깥 오른쪽(옆면과 겹치지 않게)
        var midBottomDepth = projectPoint(ox, oy, u, DEFAULT_K, a, 0, b / 2);
        addText(svg, midBottomDepth.x + 6, midBottomDepth.y + 6, dimText(b, unit), 'cv-dim', 'start', 'central');

        // 높이: 앞 왼쪽 세로 모서리 바깥 왼쪽(오른쪽은 옆면이라 글자가 면 위에 놓임)
        var midFrontLeft = projectPoint(ox, oy, u, DEFAULT_K, 0, c / 2, 0);
        addText(svg, midFrontLeft.x - 6, midFrontLeft.y, dimText(c, unit), 'cv-dim', 'end', 'central');
      }
    }

    return { el: res.wrap };
  }

  function stack(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var a = toPositiveInt(o.a, 3);
    var b = toPositiveInt(o.b, 2);
    var c = toPositiveInt(o.c, 2);

    var W = 300;
    var H = 190;
    var pad = 12;
    var availW = W - pad * 2;
    var availH = H - pad * 2;

    var u = computeUnit(a, b, c, STACK_K, availW, availH, MAX_U);
    var size = computeCuboidSize(a, b, c, STACK_K, u);
    var ox = pad + (availW - size.w) / 2;
    var oy = pad + (availH + size.h) / 2;

    var res = createSvgWrap(ui, 'cv-stack-wrap', '쌓기나무 덩어리', W, H);
    drawStackAt(res.svg, a, b, c, ox, oy, u, STACK_K);
    return { el: res.wrap };
  }

  function twoStacks(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var leftRaw = (o.left && typeof o.left === 'object') ? o.left : {};
    var rightRaw = (o.right && typeof o.right === 'object') ? o.right : {};

    var lA = toPositiveInt(leftRaw.a, 2);
    var lB = toPositiveInt(leftRaw.b, 2);
    var lC = toPositiveInt(leftRaw.c, 2);
    var lLabel = cleanText(leftRaw.label) || '가';

    var rA = toPositiveInt(rightRaw.a, 2);
    var rB = toPositiveInt(rightRaw.b, 2);
    var rC = toPositiveInt(rightRaw.c, 2);
    var rLabel = cleanText(rightRaw.label) || '나';

    var W = 300;
    var H = 200;
    var slotW = 140;
    var slotInnerW = 128;
    var slotInnerH = 148;
    var topPad = 10;
    var drawAreaH = 156;
    var leftSlotX = 6;
    var rightSlotX = 154;

    var uLeft = computeUnit(lA, lB, lC, TWO_STACK_K, slotInnerW, slotInnerH, MAX_U);
    var uRight = computeUnit(rA, rB, rC, TWO_STACK_K, slotInnerW, slotInnerH, MAX_U);
    var u = Math.min(uLeft, uRight);

    var lSize = computeCuboidSize(lA, lB, lC, TWO_STACK_K, u);
    var rSize = computeCuboidSize(rA, rB, rC, TWO_STACK_K, u);
    var maxH = Math.max(lSize.h, rSize.h);
    var baseOy = topPad + (drawAreaH + maxH) / 2;

    var lOx = leftSlotX + (slotW - lSize.w) / 2;
    var rOx = rightSlotX + (slotW - rSize.w) / 2;

    var ariaLabel = '쌓기나무 덩어리 ' + lLabel + '와 ' + rLabel;
    var res = createSvgWrap(ui, 'cv-two-wrap', ariaLabel, W, H);
    var svg = res.svg;

    drawStackAt(svg, lA, lB, lC, lOx, baseOy, u, TWO_STACK_K);
    drawStackAt(svg, rA, rB, rC, rOx, baseOy, u, TWO_STACK_K);

    addText(svg, leftSlotX + slotW / 2, 184, lLabel, 'cv-tag', 'middle', 'central');
    addText(svg, rightSlotX + slotW / 2, 184, rLabel, 'cv-tag', 'middle', 'central');

    return { el: res.wrap };
  }

  function addNetRect(parent, x, y, w, h, isHl) {
    parent.appendChild(makeSvg('rect', {
      x: roundCoord(x),
      y: roundCoord(y),
      width: roundCoord(w),
      height: roundCoord(h),
      'class': isHl ? 'cv-net-face cv-hl' : 'cv-net-face'
    }));
  }

  function net(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var a = toPositiveNum(o.a, 4);
    var b = toPositiveNum(o.b, 3);
    var c = toPositiveNum(o.c, 3);
    var unit = cleanText(o.unit);
    var mark = cleanText(o.mark);
    var face = cleanText(o.face);

    var W = 300;
    var H = 210;
    var padLeft = 36;
    var padRight = 36;
    var padTop = 10;
    var padBottom = 20;
    var availW = W - padLeft - padRight;
    var availH = H - padTop - padBottom;

    var gridW = 2 * (a + b);
    var gridH = c + 2 * b;
    var rawU = Math.min(availW / gridW, availH / gridH, NET_MAX_U);
    var u = Math.max(NET_MIN_U, rawU);

    var netW = gridW * u;
    var netH = gridH * u;
    var ox = padLeft + (availW - netW) / 2;
    var oy = padTop + (availH - netH) / 2;

    var x0 = ox;
    var x1 = ox + a * u;
    var x2 = ox + (a + b) * u;
    var x3 = ox + (2 * a + b) * u;
    var x4 = ox + netW;

    var y0 = oy;
    var y1 = oy + b * u;
    var y2 = oy + (b + c) * u;
    var y3 = oy + netH;

    var isSideMark = (mark === 'side');
    var isFaceMark = (mark === 'face');

    var res = createSvgWrap(ui, 'cv-net-wrap', '직육면체의 전개도', W, H);
    var svg = res.svg;

    addNetRect(svg, x0, y0, a * u, b * u, isFaceMark && face === 'top');
    addNetRect(svg, x0, y1, a * u, c * u, isSideMark || (isFaceMark && face === 'front'));
    addNetRect(svg, x1, y1, b * u, c * u, isSideMark || (isFaceMark && face === 'side'));
    addNetRect(svg, x2, y1, a * u, c * u, isSideMark);
    addNetRect(svg, x3, y1, b * u, c * u, isSideMark);
    addNetRect(svg, x0, y2, a * u, b * u, false);

    addLine(svg, { x: roundCoord(x0), y: roundCoord(y1) }, { x: roundCoord(x1), y: roundCoord(y1) }, 'cv-fold');
    addLine(svg, { x: roundCoord(x0), y: roundCoord(y2) }, { x: roundCoord(x1), y: roundCoord(y2) }, 'cv-fold');
    addLine(svg, { x: roundCoord(x1), y: roundCoord(y1) }, { x: roundCoord(x1), y: roundCoord(y2) }, 'cv-fold');
    addLine(svg, { x: roundCoord(x2), y: roundCoord(y1) }, { x: roundCoord(x2), y: roundCoord(y2) }, 'cv-fold');
    addLine(svg, { x: roundCoord(x3), y: roundCoord(y1) }, { x: roundCoord(x3), y: roundCoord(y2) }, 'cv-fold');

    addPoly(svg, [
      { x: roundCoord(x0), y: roundCoord(y0) },
      { x: roundCoord(x1), y: roundCoord(y0) },
      { x: roundCoord(x1), y: roundCoord(y1) },
      { x: roundCoord(x4), y: roundCoord(y1) },
      { x: roundCoord(x4), y: roundCoord(y2) },
      { x: roundCoord(x1), y: roundCoord(y2) },
      { x: roundCoord(x1), y: roundCoord(y3) },
      { x: roundCoord(x0), y: roundCoord(y3) }
    ], 'cv-edge');

    if (isFaceMark) {
      if (face === 'top') {
        addText(svg, (x0 + x1) / 2, (y0 + y1) / 2, '?', 'cv-q', 'middle', 'central');
      } else if (face === 'front') {
        addText(svg, (x0 + x1) / 2, (y1 + y2) / 2, '?', 'cv-q', 'middle', 'central');
      } else if (face === 'side') {
        addText(svg, (x1 + x2) / 2, (y1 + y2) / 2, '?', 'cv-q', 'middle', 'central');
      }
    } else if (isSideMark) {
      addText(svg, (x2 + x3) / 2, (y1 + y2) / 2, '옆면', 'cv-q cv-q-sm', 'middle', 'central');
    }

    addText(svg, (x0 + x1) / 2, y3 + 12, dimText(a, unit), 'cv-dim', 'middle', 'central');
    addText(svg, x0 - 5, (y0 + y1) / 2, dimText(b, unit), 'cv-dim', 'end', 'central');
    addText(svg, x4 + 5, (y1 + y2) / 2, dimText(c, unit), 'cv-dim', 'start', 'central');

    return { el: res.wrap };
  }

  global.CVolDraw = {
    box: box,
    stack: stack,
    twoStacks: twoStacks,
    net: net
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CVolDraw;
})(typeof window !== 'undefined' ? window : globalThis);
