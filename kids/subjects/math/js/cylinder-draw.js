// 초등 6학년 2학기 '6. 원기둥, 원뿔, 구' 그리기 (CylDraw, docs/math_6-2_cyl_spec.md)
// 입체도형(원기둥·원뿔·구) · 원기둥 전개도 · 평면도형(돌려 만들기). 색·굵기는 CSS 클래스(math_cylinder.css)
(function (global) {
  'use strict';

  var CX = 130;

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  // ---------- 순수 계산 (DOM 없이 node 시험 대상) ----------
  // half: 'front'(아래쪽 반, 왼쪽 끝 → 오른쪽 끝), 'back'(위쪽 반), 'full'(전체)
  function ellipsePath(cx, cy, rx, ry, half) {
    var xL = round2(cx - rx);
    var xR = round2(cx + rx);
    var y = round2(cy);
    var rx2 = round2(rx);
    var ry2 = round2(ry);
    if (half === 'back') {
      return 'M ' + xL + ' ' + y + ' A ' + rx2 + ' ' + ry2 + ' 0 0 1 ' + xR + ' ' + y;
    }
    if (half === 'full') {
      return 'M ' + xL + ' ' + y + ' A ' + rx2 + ' ' + ry2 + ' 0 0 0 ' + xR + ' ' + y +
        ' A ' + rx2 + ' ' + ry2 + ' 0 0 0 ' + xL + ' ' + y + ' Z';
    }
    return 'M ' + xL + ' ' + y + ' A ' + rx2 + ' ' + ry2 + ' 0 0 0 ' + xR + ' ' + y;
  }

  function netLayout() {
    return {
      rect: { x: 40, y: 70, w: 170, h: 100 },
      top: { cx: 125, cy: 45, r: 25 },
      bottom: { cx: 125, cy: 195, r: 25 }
    };
  }

  // ---------- 공통 SVG 도우미 ----------
  function tagWidth(text) {
    var s = String(text), w = 14, i;
    for (i = 0; i < s.length; i += 1) {
      w += s.charCodeAt(i) > 127 ? 11.5 : 7.2;
    }
    return Math.max(36, Math.round(w));
  }

  function tag(ui, svg, x, y, text) {
    if (!text) return;
    var w = tagWidth(text);
    svg.appendChild(ui.svg('rect', {
      x: round2(x - w / 2),
      y: round2(y - 10),
      width: w,
      height: 20,
      rx: 6,
      class: 'cy-tag-bg'
    }));
    ui.text(svg, round2(x), round2(y), String(text), 'cy-tag');
  }

  function rightAngle(ui, svg, x, y, dx, dy, cls) {
    var d = 'M ' + round2(x + dx) + ' ' + round2(y) +
      ' L ' + round2(x + dx) + ' ' + round2(y + dy) +
      ' L ' + round2(x) + ' ' + round2(y + dy);
    svg.appendChild(ui.svg('path', { d: d, class: cls }));
  }

  function findTag(tags, at) {
    if (!Array.isArray(tags)) return null;
    for (var i = 0; i < tags.length; i += 1) {
      if (tags[i] && tags[i].at === at) return tags[i];
    }
    return null;
  }

  function withCaption(ui, wrap) {
    var cap = null;
    return {
      el: wrap,
      set: function (text) {
        var s = text && typeof text === 'object' ? text.text : text;
        if (!s) return;
        if (!cap) {
          cap = ui.el('div', 'cy-caption');
          wrap.appendChild(cap);
        }
        cap.textContent = String(s);
      }
    };
  }

  function makeBoard(ui, viewBox, aria) {
    var b = ui.board(viewBox, 'cy-board');
    b.svg.setAttribute('role', 'img');
    b.svg.setAttribute('aria-label', aria);
    return b;
  }

  // ---------- 1. 입체도형 (원기둥 · 원뿔 · 구) ----------
  function drawCyl(ui, svg, hl, tags) {
    // 높이 꼬리표가 오른쪽에 들어가도록 원기둥은 왼쪽으로 비킴 (cx 110)
    var cx = 110, rx = 70, ry = 18, yT = 50, yB = 180, xH = cx + rx + 22;
    var xL = cx - rx, xR = cx + rx;
    var tDiam = findTag(tags, 'diam');
    var tHeight = findTag(tags, 'height');

    // 입체 바탕
    svg.appendChild(ui.svg('path', {
      d: 'M ' + xL + ' ' + yT + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + xR + ' ' + yT +
        ' L ' + xR + ' ' + yB + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + xL + ' ' + yB + ' Z',
      class: 'cy-face'
    }));

    // 강조 칠하기
    if (hl === 'side') {
      svg.appendChild(ui.svg('path', {
        d: 'M ' + xL + ' ' + yT + ' A ' + rx + ' ' + ry + ' 0 0 0 ' + xR + ' ' + yT +
          ' L ' + xR + ' ' + yB + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + xL + ' ' + yB + ' Z',
        class: 'cy-hl-fill'
      }));
    }
    if (hl === 'base') {
      svg.appendChild(ui.svg('path', { d: ellipsePath(cx, yT, rx, ry, 'full'), class: 'cy-hl-fill' }));
      svg.appendChild(ui.svg('path', { d: ellipsePath(cx, yB, rx, ry, 'full'), class: 'cy-hl-fill' }));
    }

    // 기본 윤곽선 (아래 타원 뒤 점선 → 양옆 세로선 → 아래 앞 실선 → 위 타원 실선)
    svg.appendChild(ui.svg('path', { d: ellipsePath(cx, yB, rx, ry, 'back'), class: 'cy-dash' }));
    svg.appendChild(ui.svg('line', { x1: xL, y1: yT, x2: xL, y2: yB, class: 'cy-line' }));
    svg.appendChild(ui.svg('line', { x1: xR, y1: yT, x2: xR, y2: yB, class: 'cy-line' }));
    svg.appendChild(ui.svg('path', { d: ellipsePath(cx, yB, rx, ry, 'front'), class: 'cy-line' }));
    svg.appendChild(ui.svg('path', { d: ellipsePath(cx, yT, rx, ry, 'full'), class: 'cy-line' }));

    // 높이 표시 (오른쪽 바깥 xH), 꼬리표는 점선 오른쪽
    if (hl === 'height' || tHeight) {
      svg.appendChild(ui.svg('line', { x1: xH, y1: yT, x2: xH, y2: yB, class: 'cy-hl-dash' }));
      svg.appendChild(ui.svg('line', { x1: xH - 6, y1: yT, x2: xH + 6, y2: yT, class: 'cy-hl-line' }));
      svg.appendChild(ui.svg('line', { x1: xH - 6, y1: yB, x2: xH + 6, y2: yB, class: 'cy-hl-line' }));
      rightAngle(ui, svg, xH, yB, -8, -8, 'cy-hl-line');
      if (tHeight) tag(ui, svg, round2(Math.min(xH + 10 + tagWidth(tHeight.text) / 2, 258 - tagWidth(tHeight.text) / 2)), 115, tHeight.text);
    }

    // 밑면 지름 꼬리표
    if (tDiam) {
      svg.appendChild(ui.svg('line', { x1: xL, y1: yB, x2: xR, y2: yB, class: 'cy-hl-dash' }));
      tag(ui, svg, cx, 208, tDiam.text);
    }
  }

  function drawCone(ui, svg, hl, tags) {
    var rx = 80, ry = 20, yA = 30, yB = 180;
    var xL = CX - rx, xR = CX + rx;
    var tHeight = findTag(tags, 'height');
    var tSlant = findTag(tags, 'slant');
    var tDiam = findTag(tags, 'diam');

    // 입체 바탕
    svg.appendChild(ui.svg('path', {
      d: 'M ' + CX + ' ' + yA + ' L ' + xR + ' ' + yB + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + xL + ' ' + yB + ' Z',
      class: 'cy-face'
    }));

    // 강조 칠하기
    if (hl === 'side') {
      svg.appendChild(ui.svg('path', {
        d: 'M ' + CX + ' ' + yA + ' L ' + xR + ' ' + yB + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + xL + ' ' + yB + ' Z',
        class: 'cy-hl-fill'
      }));
    }
    if (hl === 'base') {
      svg.appendChild(ui.svg('path', { d: ellipsePath(CX, yB, rx, ry, 'full'), class: 'cy-hl-fill' }));
    }

    // 기본 윤곽선
    svg.appendChild(ui.svg('path', { d: ellipsePath(CX, yB, rx, ry, 'back'), class: 'cy-dash' }));
    svg.appendChild(ui.svg('line', { x1: CX, y1: yA, x2: xL, y2: yB, class: 'cy-line' }));
    svg.appendChild(ui.svg('line', { x1: CX, y1: yA, x2: xR, y2: yB, class: 'cy-line' }));
    svg.appendChild(ui.svg('path', { d: ellipsePath(CX, yB, rx, ry, 'front'), class: 'cy-line' }));

    // 높이 · 모선 · 지름 · 꼭짓점
    if (hl === 'height' || tHeight) {
      svg.appendChild(ui.svg('line', { x1: CX, y1: yA, x2: CX, y2: yB, class: 'cy-hl-dash' }));
      rightAngle(ui, svg, CX, yB, 9, -9, 'cy-hl-line');
      svg.appendChild(ui.svg('circle', { cx: CX, cy: yB, r: 3.5, class: 'cy-hl-dot' }));
      if (tHeight) tag(ui, svg, CX, 128, tHeight.text); // 높이 점선 위에 얹어 옆선(모선)과 헷갈리지 않게
    }
    if (hl === 'slant' || tSlant) {
      svg.appendChild(ui.svg('line', { x1: CX, y1: yA, x2: xR, y2: yB, class: 'cy-hl-line' }));
      if (tSlant) tag(ui, svg, 205, 100, tSlant.text);
    }
    if (tDiam) {
      svg.appendChild(ui.svg('line', { x1: xL, y1: yB, x2: xR, y2: yB, class: 'cy-hl-dash' }));
      tag(ui, svg, CX, 210, tDiam.text);
    }
    if (hl === 'apex') {
      svg.appendChild(ui.svg('circle', { cx: CX, cy: yA, r: 6, class: 'cy-hl-dot' }));
    }
  }

  function drawSph(ui, svg, hl, tags) {
    var cy = 110, r = 85, ry = 20;
    var tRadius = findTag(tags, 'radius');
    var tDiam = findTag(tags, 'diam');

    svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: r, class: 'cy-face' }));
    svg.appendChild(ui.svg('path', { d: ellipsePath(CX, cy, r, ry, 'back'), class: 'cy-dash' }));
    svg.appendChild(ui.svg('path', { d: ellipsePath(CX, cy, r, ry, 'front'), class: 'cy-line' }));
    svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: r, class: 'cy-line' }));

    if (hl === 'radius' || tRadius) {
      svg.appendChild(ui.svg('line', { x1: CX, y1: cy, x2: CX + r, y2: cy, class: 'cy-hl-line' }));
      if (tRadius) tag(ui, svg, round2(CX + r / 2), cy - 16, tRadius.text);
    }
    if (tDiam) {
      svg.appendChild(ui.svg('line', { x1: CX - r, y1: cy, x2: CX + r, y2: cy, class: 'cy-hl-line' }));
      tag(ui, svg, CX, cy - 18, tDiam.text);
    }

    if (hl === 'center') {
      svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: 6, class: 'cy-hl-dot' }));
    } else {
      svg.appendChild(ui.svg('circle', { cx: CX, cy: cy, r: 3.5, class: 'cy-dot' }));
    }
  }

  function solid(ui, opts) {
    var o = opts || {};
    var shape = o.shape || 'cyl';
    var aria = shape === 'cone' ? '원뿔 그림' : shape === 'sph' ? '구 그림' : '원기둥 그림';
    var b = makeBoard(ui, '0 0 260 220', aria);
    if (shape === 'cone') drawCone(ui, b.svg, o.highlight, o.tags);
    else if (shape === 'sph') drawSph(ui, b.svg, o.highlight, o.tags);
    else drawCyl(ui, b.svg, o.highlight, o.tags);
    return withCaption(ui, b.wrap);
  }

  // ---------- 2. 원기둥의 전개도 ----------
  function net(ui, opts) {
    var o = opts || {};
    var lay = netLayout();
    var b = makeBoard(ui, '0 0 260 230', '원기둥의 전개도');
    b.svg.appendChild(ui.svg('circle', { cx: lay.top.cx, cy: lay.top.cy, r: lay.top.r, class: 'cy-net' }));
    b.svg.appendChild(ui.svg('circle', { cx: lay.bottom.cx, cy: lay.bottom.cy, r: lay.bottom.r, class: 'cy-net' }));
    b.svg.appendChild(ui.svg('rect', {
      x: lay.rect.x,
      y: lay.rect.y,
      width: lay.rect.w,
      height: lay.rect.h,
      class: 'cy-net'
    }));
    if (o.width) tag(ui, b.svg, 185, 186, o.width);
    if (o.height) tag(ui, b.svg, 232, 120, o.height);
    return withCaption(ui, b.wrap);
  }

  // ---------- 3. 평면도형 돌려 만들기 ----------
  function flat(ui, opts) {
    var o = opts || {};
    var shape = o.shape || 'rect';
    var labels = o.labels || null;
    var aria = shape === 'tri' ? '직각삼각형을 돌리는 그림'
      : shape === 'semi' ? '반원을 돌리는 그림' : '직사각형을 돌리는 그림';
    var b = makeBoard(ui, '0 0 260 220', aria);

    if (shape === 'tri') {
      b.svg.appendChild(ui.svg('polygon', { points: '80,40 80,180 190,180', class: 'cy-flat' }));
      rightAngle(ui, b.svg, 80, 180, 10, -10, 'cy-line');
      if (labels) {
        if (labels.axis) tag(ui, b.svg, 48, 110, labels.axis);
        if (labels.base) tag(ui, b.svg, 135, 200, labels.base);
        if (labels.hyp) tag(ui, b.svg, 160, 100, labels.hyp);
      }
    } else if (shape === 'semi') {
      b.svg.appendChild(ui.svg('path', { d: 'M 80 30 A 80 80 0 0 1 80 190 Z', class: 'cy-flat' }));
      if (labels && labels.diam) tag(ui, b.svg, 48, 110, labels.diam);
    } else {
      b.svg.appendChild(ui.svg('rect', { x: 80, y: 40, width: 110, height: 140, class: 'cy-flat' }));
      if (labels) {
        if (labels.axis) tag(ui, b.svg, 48, 110, labels.axis);
        if (labels.other) tag(ui, b.svg, 135, 200, labels.other);
      }
    }

    // 기준 세로 점선 + 위쪽 돌림 화살표
    b.svg.appendChild(ui.svg('line', { x1: 80, y1: 25, x2: 80, y2: 195, class: 'cy-axis' }));
    b.svg.appendChild(ui.svg('path', { d: 'M 66 22 A 14 5 0 0 0 94 22', class: 'cy-turn' }));
    b.svg.appendChild(ui.svg('path', { d: 'M 89 19 L 94 22 L 90 26', class: 'cy-turn' }));
    return withCaption(ui, b.wrap);
  }

  var api = {
    solid: solid,
    net: net,
    flat: flat,
    ellipsePath: ellipsePath,
    netLayout: netLayout
  };
  global.CylDraw = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
