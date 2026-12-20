// 초등 6학년 2학기 '5. 원의 둘레와 넓이' 그리기 (CAreaDraw, docs/math_6-2_carea_spec.md)
// 원 · 내접 정육각형/외접 정사각형 · 안/밖 정사각형 · 부채꼴 잘라 붙인 직사각형 · 색칠한 넓이. 색·크기는 CSS 클래스(math_circle_area.css)
(function (global) {
  'use strict';

  var CX = 130;
  var CY = 100;
  var R = 80;
  var SMALL_R = 36;

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  // ---------- 순수 계산 (DOM 없이 node 시험 대상) ----------
  // 0°(오른쪽 끝)부터 60°씩 꼭짓점 6개
  function hexPoints(cx, cy, r) {
    var out = [], i, rad;
    for (i = 0; i < 6; i += 1) {
      rad = (i * 60) * Math.PI / 180;
      out.push({
        x: round2(cx + r * Math.cos(rad)),
        y: round2(cy + r * Math.sin(rad))
      });
    }
    return out;
  }

  // 부채꼴 n조각 밑변 가운데 x (왼쪽부터 같은 간격, 0 <= x <= width), up은 true/false 번갈아
  function wedges(n, width) {
    var out = [], step = width / (n + 1), i;
    for (i = 0; i < n; i += 1) {
      out.push({
        x: round2((i + 1) * step),
        up: i % 2 === 0
      });
    }
    return out;
  }

  // ---------- 공통 SVG 도우미 ----------
  function tagWidth(text) {
    var s = String(text), w = 14, i;
    for (i = 0; i < s.length; i += 1) {
      w += s.charCodeAt(i) > 127 ? 11.5 : 7.2;
    }
    return Math.max(36, Math.round(w));
  }

  function tag(ui, svg, x, y, text, cls) {
    if (!text) return;
    var w = tagWidth(text);
    var extra = cls ? ' ' + cls : '';
    svg.appendChild(ui.svg('rect', {
      x: round2(x - w / 2),
      y: round2(y - 10),
      width: w,
      height: 20,
      rx: 6,
      class: 'ca-tag-bg' + extra
    }));
    ui.text(svg, x, y, String(text), 'ca-tag' + extra);
  }

  function drawMark(ui, svg, cx, cy, r, mark, label) {
    var isD = mark === 'd';
    var x1 = isD ? cx - r : cx;
    var x2 = cx + r;
    svg.appendChild(ui.svg('line', { x1: x1, y1: cy, x2: x2, y2: cy, class: 'ca-line' }));
    svg.appendChild(ui.svg('circle', { cx: cx, cy: cy, r: 3.5, class: 'ca-dot' }));
    tag(ui, svg, (x1 + x2) / 2, cy - 16, label);
  }

  function withCaption(ui, wrap) {
    var cap = null;
    return {
      el: wrap,
      set: function (text) {
        var s = text && typeof text === 'object' ? text.text : text;
        if (!s) return;
        if (!cap) {
          cap = ui.el('div', 'ca-caption');
          wrap.appendChild(cap);
        }
        cap.textContent = String(s);
      }
    };
  }

  function makeBoard(ui, viewBox, aria) {
    var b = ui.board(viewBox, 'ca-board');
    b.svg.setAttribute('role', 'img');
    b.svg.setAttribute('aria-label', aria);
    return b;
  }

  // ---------- 1. 원 (반지름 / 지름) ----------
  function circle(ui, opts) {
    var o = opts || {};
    var b = makeBoard(ui, '0 0 260 200', (o.mark === 'd' ? '지름 ' : '반지름 ') + (o.label || '') + '인 원');
    b.svg.appendChild(ui.svg('circle', { cx: CX, cy: CY, r: R, class: 'ca-circle' }));
    drawMark(ui, b.svg, CX, CY, R, o.mark, o.label);
    return withCaption(ui, b.wrap);
  }

  // ---------- 2. 원 안 정육각형 · 원 밖 정사각형 ----------
  function polygons(ui, opts) {
    var o = opts || {};
    var cy = 92;
    var show = o.show || 'both';
    var b = makeBoard(ui, '0 0 260 210', (o.label || '') + ' 원과 다각형');
    if (show === 'square' || show === 'both') {
      b.svg.appendChild(ui.svg('rect', {
        x: CX - R,
        y: cy - R,
        width: R * 2,
        height: R * 2,
        class: 'ca-square'
      }));
    }
    b.svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: R, class: 'ca-circle' }));
    if (show === 'hexa' || show === 'both') {
      var pts = hexPoints(CX, cy, R).map(function (pt) { return pt.x + ',' + pt.y; }).join(' ');
      b.svg.appendChild(ui.svg('polygon', { points: pts, class: 'ca-hexa' }));
    }
    b.svg.appendChild(ui.svg('line', { x1: CX - R, y1: cy, x2: CX + R, y2: cy, class: 'ca-line ca-dash' }));
    b.svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: 3.5, class: 'ca-dot' }));
    tag(ui, b.svg, CX, 192, o.label);
    return withCaption(ui, b.wrap);
  }

  // ---------- 3. 원 밖 정사각형 · 원 안 정사각형 ----------
  function squares(ui, opts) {
    var o = opts || {};
    var show = o.show || 'both';
    var b = makeBoard(ui, '0 0 260 200', '원과 안·밖 정사각형');
    var outCls = show === 'out' ? 'ca-sq-out ca-fill' : 'ca-sq-out';
    var inCls = show === 'in' ? 'ca-sq-in ca-fill' : 'ca-sq-in';
    b.svg.appendChild(ui.svg('rect', {
      x: CX - R,
      y: CY - R,
      width: R * 2,
      height: R * 2,
      class: outCls
    }));
    b.svg.appendChild(ui.svg('circle', { cx: CX, cy: CY, r: R, class: 'ca-circle' }));
    b.svg.appendChild(ui.svg('polygon', {
      points: CX + ',' + (CY - R) + ' ' + (CX + R) + ',' + CY + ' ' + CX + ',' + (CY + R) + ' ' + (CX - R) + ',' + CY,
      class: inCls
    }));
    drawMark(ui, b.svg, CX, CY, R, o.mark, o.label);
    return withCaption(ui, b.wrap);
  }

  // ---------- 4. 부채꼴 16조각 물결 직사각형 ----------
  function cutRect(ui, opts) {
    var o = opts || {};
    var initW = o.width || '원주 × 1/2';
    var initH = o.height || '반지름';
    var b = makeBoard(ui, '0 0 304 112', '원을 16조각으로 잘라 붙인 직사각형');
    var x0 = 78, yTop = 20, h = 70, yBot = yTop + h, wTotal = 220;
    var list = wedges(16, wTotal), dx = wTotal / 17, i, item, px, lx, rx, d;
    for (i = 0; i < list.length; i += 1) {
      item = list[i];
      px = round2(x0 + item.x);
      lx = round2(px - dx);
      rx = round2(px + dx);
      if (item.up) {
        d = 'M ' + px + ' ' + yTop + ' L ' + lx + ' ' + yBot + ' Q ' + px + ' ' + (yBot + 6) + ' ' + rx + ' ' + yBot + ' Z';
      } else {
        d = 'M ' + px + ' ' + yBot + ' L ' + lx + ' ' + yTop + ' Q ' + px + ' ' + (yTop - 6) + ' ' + rx + ' ' + yTop + ' Z';
      }
      b.svg.appendChild(ui.svg('path', { d: d, class: item.up ? 'ca-wedge-up' : 'ca-wedge-down' }));
    }
    var ax = 70;
    b.svg.appendChild(ui.svg('line', { x1: ax, y1: yTop, x2: ax, y2: yBot, class: 'ca-line' }));
    b.svg.appendChild(ui.svg('path', {
      d: 'M ' + (ax - 4) + ' ' + (yTop + 6) + ' L ' + ax + ' ' + yTop + ' L ' + (ax + 4) + ' ' + (yTop + 6),
      class: 'ca-line'
    }));
    b.svg.appendChild(ui.svg('path', {
      d: 'M ' + (ax - 4) + ' ' + (yBot - 6) + ' L ' + ax + ' ' + yBot + ' L ' + (ax + 4) + ' ' + (yBot - 6),
      class: 'ca-line'
    }));
    var hText = ui.text(b.svg, ax - 6, yTop + h / 2, initH, 'ca-cut-h', 'end');
    var wLine = ui.el('div', 'ca-cut-w');
    ui.fill(wLine, '가로 = ' + initW);
    b.wrap.appendChild(wLine);
    return {
      el: b.wrap,
      set: function (solved) {
        if (!solved) return;
        if (typeof solved === 'object') {
          if (solved.width) ui.fill(wLine, '가로 = ' + initW + ' = ' + solved.width);
          if (solved.height) hText.textContent = initH + ' ' + solved.height;
        } else {
          ui.fill(wLine, String(solved));
        }
      }
    };
  }

  // ---------- 5. 여러 가지 색칠한 원의 넓이 (반원 · 고리 · 정사각형 − 원) ----------
  function shaded(ui, opts) {
    var o = opts || {};
    var shape = o.shape || 'half';
    var labels = o.labels || {};
    var b;
    if (shape === 'half') {
      var cy = 118;
      b = makeBoard(ui, '0 0 260 156', '색칠한 반원');
      b.svg.appendChild(ui.svg('path', {
        d: 'M ' + (CX - R) + ' ' + cy + ' A ' + R + ' ' + R + ' 0 0 1 ' + (CX + R) + ' ' + cy + ' Z',
        class: 'ca-circle ca-fill'
      }));
      if (labels.mark === 'r') {
        b.svg.appendChild(ui.svg('line', { x1: CX, y1: cy, x2: CX + R, y2: cy, class: 'ca-line' }));
        b.svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: 3.5, class: 'ca-dot' }));
        tag(ui, b.svg, CX + R / 2, cy + 20, labels.main);
      } else {
        b.svg.appendChild(ui.svg('line', { x1: CX - R, y1: cy, x2: CX + R, y2: cy, class: 'ca-line' }));
        b.svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: 3.5, class: 'ca-dot' }));
        tag(ui, b.svg, CX, cy + 20, labels.main);
      }
      return withCaption(ui, b.wrap);
    }
    if (shape === 'ring') {
      b = makeBoard(ui, '0 0 260 200', '색칠한 고리 모양');
      b.svg.appendChild(ui.svg('circle', { cx: CX, cy: CY, r: R, class: 'ca-circle ca-fill' }));
      b.svg.appendChild(ui.svg('circle', { cx: CX, cy: CY, r: SMALL_R, class: 'ca-circle ca-hole' }));
      var radBig = -35 * Math.PI / 180;
      var bx = round2(CX + R * Math.cos(radBig));
      var by = round2(CY + R * Math.sin(radBig));
      b.svg.appendChild(ui.svg('line', { x1: CX, y1: CY, x2: bx, y2: by, class: 'ca-line' }));
      var radSmall = Math.PI; // 작은 원 반지름은 왼쪽 수평 (큰 원 선과 한 줄로 이어 보이지 않게)
      var sx = round2(CX + SMALL_R * Math.cos(radSmall));
      var sy = round2(CY + SMALL_R * Math.sin(radSmall));
      b.svg.appendChild(ui.svg('line', { x1: CX, y1: CY, x2: sx, y2: sy, class: 'ca-line' }));
      b.svg.appendChild(ui.svg('circle', { cx: CX, cy: CY, r: 3.5, class: 'ca-dot' }));
      tag(ui, b.svg, 224, 38, labels.big);
      tag(ui, b.svg, CX - 16, CY + 20, labels.small);
      return withCaption(ui, b.wrap);
    }
    var sqCy = 114;
    b = makeBoard(ui, '0 0 260 210', '정사각형에서 원을 뺀 색칠한 부분');
    b.svg.appendChild(ui.svg('rect', {
      x: CX - R,
      y: sqCy - R,
      width: R * 2,
      height: R * 2,
      class: 'ca-sq-out ca-fill'
    }));
    b.svg.appendChild(ui.svg('circle', { cx: CX, cy: sqCy, r: R, class: 'ca-circle ca-hole' }));
    tag(ui, b.svg, CX, 16, labels.main);
    return withCaption(ui, b.wrap);
  }

  var api = {
    circle: circle,
    polygons: polygons,
    squares: squares,
    cutRect: cutRect,
    shaded: shaded,
    hexPoints: hexPoints,
    wedges: wedges
  };
  global.CAreaDraw = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
