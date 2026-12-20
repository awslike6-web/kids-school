// 초등 3학년 2학기 '3. 원' 그리기 부품 CircleDraw: 원 그림·이어 붙인 원·규칙 줄·컴퍼스 놀이 (docs/math_3-2_circle_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var FIG_W = 300;
  var FIG_H = 240;
  var FIG_CX = 150;
  var FIG_CY = 120;
  var FIG_R = 90;
  var RULER_STEP = 28;
  var RULER_LEFT = 10;
  var COMPASS_SCALE = 8;
  var PATTERN_NUMS = ['①', '②', '③', '④', '⑤'];
  var PATTERN_CLASSES = ['ci-p1', 'ci-p2', 'ci-p3'];

  function round1(v) {
    return Math.round(v * 10) / 10;
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeSvg(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs && typeof attrs === 'object') {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v !== null && v !== undefined && v !== '') node.setAttribute(k, String(v));
      });
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgText(parent, x, y, str, cls) {
    var t = makeSvg('text', {
      x: x,
      y: y,
      class: cls,
      'text-anchor': 'middle',
      'dominant-baseline': 'central'
    }, str);
    parent.appendChild(t);
    return t;
  }

  // 순수 함수: 각도(도, 0=오른쪽·반시계)와 반지름 비율 dist(1=원 위) → SVG 좌표
  function pointXY(angle, dist) {
    var d = (dist === undefined || dist === null) ? 1 : Number(dist);
    if (isNaN(d)) d = 1;
    var rad = (Number(angle) || 0) * Math.PI / 180;
    return {
      x: round1(FIG_CX + Math.cos(rad) * FIG_R * d),
      y: round1(FIG_CY - Math.sin(rad) * FIG_R * d)
    };
  }

  // 순수 함수: 이어 붙인 원 n개(반지름 r cm)의 길이 (row: 2rn, centers: 2r(n-1))
  function chainLength(n, r, mode) {
    var cnt = Math.max(0, Number(n) || 0);
    var rad = Math.max(0, Number(r) || 0);
    if (mode === 'centers') return cnt > 0 ? 2 * rad * (cnt - 1) : 0;
    return 2 * rad * cnt;
  }

  // 순수 함수: 이어 붙인 원 판 배치 계산 (300px 안)
  function chainLayout(n, r, mode) {
    var cnt = Math.max(1, Math.floor(Number(n) || 3));
    var rpx = Math.min(40, 280 / (2 * cnt));
    var width = FIG_W;
    var totalW = 2 * rpx * cnt;
    var startX = (width - totalW) / 2;
    var centers = [];
    for (var i = 0; i < cnt; i += 1) {
      centers.push(round1(startX + rpx + i * 2 * rpx));
    }
    var x1 = mode === 'centers' ? centers[0] : round1(startX);
    var x2 = mode === 'centers' ? centers[cnt - 1] : round1(startX + totalW);
    var height = round1(2 * rpx + 60);
    return {
      rpx: round1(rpx),
      centers: centers,
      x1: x1,
      x2: x2,
      width: width,
      height: height
    };
  }

  // 순수 함수: 자 위 px(0cm 기준) → 가장 가까운 정수 cm(0~max)
  function snapCm(px, max) {
    var hi = (max === undefined || max === null) ? 10 : Math.max(0, Math.floor(Number(max) || 0));
    var v = Math.round((Number(px) || 0) / RULER_STEP);
    if (v < 0) return 0;
    if (v > hi) return hi;
    return v;
  }

  // 1) 원 그림: 판 300×240, 중심 (150,120), 반지름 90px
  function figure(opts) {
    var o = opts || {};
    var pts = Array.isArray(o.points) ? o.points : [];
    var segs = Array.isArray(o.segments) ? o.segments : [];
    var hlMap = {};
    if (Array.isArray(o.highlight)) {
      for (var h = 0; h < o.highlight.length; h += 1) {
        hlMap[String(o.highlight[h])] = true;
      }
    }

    var wrap = makeEl('div', 'ci-board');
    var svg = makeSvg('svg', {
      class: 'ci-svg',
      viewBox: '0 0 ' + FIG_W + ' ' + FIG_H,
      role: 'img',
      'aria-label': '원 그림'
    });
    svg.appendChild(makeSvg('circle', { class: 'ci-circle', cx: FIG_CX, cy: FIG_CY, r: FIG_R }));

    var posMap = { 'ㅇ': { x: FIG_CX, y: FIG_CY } };
    var drawPoints = [];
    var hasCenterPoint = false;

    for (var i = 0; i < pts.length; i += 1) {
      var p = pts[i] || {};
      var at = p.at || 'circle';
      var pos;
      var labelPos;
      var pName = p.name ? String(p.name) : (at === 'center' ? 'ㅇ' : '');

      if (at === 'center') {
        hasCenterPoint = true;
        pos = { x: FIG_CX, y: FIG_CY };
        labelPos = { x: FIG_CX, y: FIG_CY - 14 };
      } else if (at === 'inside') {
        var d = (p.dist === undefined || p.dist === null) ? 0.5 : Number(p.dist);
        pos = pointXY(p.angle, d);
        labelPos = { x: pos.x, y: round1(pos.y - 14) };
      } else {
        pos = pointXY(p.angle, 1);
        var rad = (Number(p.angle) || 0) * Math.PI / 180;
        labelPos = {
          x: round1(FIG_CX + Math.cos(rad) * (FIG_R + 16)),
          y: round1(FIG_CY - Math.sin(rad) * (FIG_R + 16))
        };
      }

      if (pName) posMap[pName] = pos;
      drawPoints.push({ name: pName, pos: pos, labelPos: labelPos, isCenter: at === 'center' });
    }

    if (o.showCenter && !hasCenterPoint) {
      drawPoints.push({
        name: 'ㅇ',
        pos: { x: FIG_CX, y: FIG_CY },
        labelPos: { x: FIG_CX, y: FIG_CY - 14 },
        isCenter: true
      });
    }

    var badgeQueue = [];
    for (var s = 0; s < segs.length; s += 1) {
      var seg = segs[s] || {};
      // 끝점은 점 이름(문자) 또는 points 번호(숫자) — 2관은 점 이름 없이 번호로 넘김
      var p1 = typeof seg.from === 'number' ? (drawPoints[seg.from] || {}).pos : posMap[seg.from];
      var p2 = typeof seg.to === 'number' ? (drawPoints[seg.to] || {}).pos : posMap[seg.to];
      if (!p1 || !p2) continue;
      var isHl = Boolean(seg.badge && hlMap[String(seg.badge)]);
      svg.appendChild(makeSvg('line', {
        class: isHl ? 'ci-seg is-hl' : 'ci-seg',
        x1: p1.x,
        y1: p1.y,
        x2: p2.x,
        y2: p2.y
      }));
      var mx = round1((p1.x + p2.x) / 2);
      var my = round1((p1.y + p2.y) / 2);
      if (seg.badge) {
        badgeQueue.push({ x: mx, y: my, text: String(seg.badge), isHl: isHl });
      }
      if (seg.label) {
        svgText(svg, mx, round1(my - 12), String(seg.label), 'ci-label');
      }
    }

    for (var k = 0; k < drawPoints.length; k += 1) {
      var dp = drawPoints[k];
      svg.appendChild(makeSvg('circle', {
        class: dp.isCenter && o.showCenter ? 'ci-dot ci-dot-center' : 'ci-dot',
        cx: dp.pos.x,
        cy: dp.pos.y,
        r: 5
      }));
      if (dp.name) {
        svgText(svg, dp.labelPos.x, dp.labelPos.y, dp.name, 'ci-name');
      }
    }

    for (var b = 0; b < badgeQueue.length; b += 1) {
      var bg = badgeQueue[b];
      svg.appendChild(makeSvg('circle', {
        class: bg.isHl ? 'ci-badge is-hl' : 'ci-badge',
        cx: bg.x,
        cy: bg.y,
        r: 11
      }));
      svgText(svg, bg.x, bg.y, bg.text, 'ci-badge-text');
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 2) 이어 붙인 원: 크기가 같은 원 n개(3~5) + 첫 원 반지름 + 아래 치수선 ㄱㄴ
  function chain(opts) {
    var o = opts || {};
    var mode = o.mode === 'centers' ? 'centers' : 'row';
    var lay = chainLayout(o.n, o.r, mode);
    var cy = round1(lay.rpx + 18);
    var dimY = round1(cy + lay.rpx + 20);

    var wrap = makeEl('div', 'ci-board');
    var svg = makeSvg('svg', {
      class: 'ci-svg',
      viewBox: '0 0 ' + lay.width + ' ' + lay.height,
      role: 'img',
      'aria-label': '이어 붙인 원 그림'
    });

    for (var i = 0; i < lay.centers.length; i += 1) {
      var cx = lay.centers[i];
      svg.appendChild(makeSvg('circle', { class: 'ci-circle', cx: cx, cy: cy, r: lay.rpx }));
      if (mode === 'centers' || i === 0) {
        svg.appendChild(makeSvg('circle', { class: 'ci-dot', cx: cx, cy: cy, r: 3.5 }));
      }
    }

    // 첫 원 반지름 선 (-60° 방향, 위쪽)과 글
    var c0 = lay.centers[0];
    var rx = round1(c0 + Math.cos(Math.PI / 3) * lay.rpx);
    var ry = round1(cy - Math.sin(Math.PI / 3) * lay.rpx);
    svg.appendChild(makeSvg('line', { class: 'ci-seg is-hl', x1: c0, y1: cy, x2: rx, y2: ry }));
    var rStr = (o.rText !== undefined && o.rText !== null) ? String(o.rText) : (String(o.r) + 'cm');
    svgText(svg, round1(c0 + lay.rpx * 0.65), round1(cy - lay.rpx - 8), rStr, 'ci-label');

    // 원 아래 20px 치수선 ㄱㄴ
    svg.appendChild(makeSvg('line', { class: 'ci-dim', x1: lay.x1, y1: dimY, x2: lay.x2, y2: dimY }));
    svg.appendChild(makeSvg('line', { class: 'ci-dim', x1: lay.x1, y1: dimY - 5, x2: lay.x1, y2: dimY + 5 }));
    svg.appendChild(makeSvg('line', { class: 'ci-dim', x1: lay.x2, y1: dimY - 5, x2: lay.x2, y2: dimY + 5 }));
    svgText(svg, lay.x1, dimY + 14, 'ㄱ', 'ci-name');
    svgText(svg, lay.x2, dimY + 14, 'ㄴ', 'ci-name');

    wrap.appendChild(svg);
    return wrap;
  }

  // 3) 원 규칙 줄: 14×9칸(한 칸 20px, 280×180), 원 3개 농도 순 + 중심 점 + ①②③
  function patternRow(opts) {
    var list = Array.isArray(opts) ? opts : (opts && Array.isArray(opts.list) ? opts.list : []);
    var cols = 14;
    var rows = 9;
    var cell = 20;
    var w = cols * cell;
    var h = rows * cell;

    var wrap = makeEl('div', 'ci-board');
    var svg = makeSvg('svg', {
      class: 'ci-svg',
      viewBox: '0 0 ' + w + ' ' + h,
      role: 'img',
      'aria-label': '원 규칙 그림'
    });

    for (var gx = 0; gx <= cols; gx += 1) {
      svg.appendChild(makeSvg('line', { class: 'ci-grid', x1: gx * cell, y1: 0, x2: gx * cell, y2: h }));
    }
    for (var gy = 0; gy <= rows; gy += 1) {
      svg.appendChild(makeSvg('line', { class: 'ci-grid', x1: 0, y1: gy * cell, x2: w, y2: gy * cell }));
    }

    for (var i = 0; i < list.length; i += 1) {
      var item = list[i] || {};
      var px = round1((Number(item.cx) || 0) * cell);
      var py = round1((Number(item.cy) || 0) * cell);
      var pr = round1((Number(item.r) || 1) * cell);
      var cls = PATTERN_CLASSES[i] || 'ci-p3';
      svg.appendChild(makeSvg('circle', { class: cls, cx: px, cy: py, r: pr }));
      svg.appendChild(makeSvg('circle', { class: 'ci-dot', cx: px, cy: py, r: 3.5 }));
      // 번호는 원 테두리 오른쪽 위(45°) 바깥에 — 중심이 같은 원(반지름만 커짐)도 번호가 겹치지 않음
      var nx = Math.min(w - 10, Math.max(10, round1(px + (pr + 7) * 0.7071)));
      var ny = Math.min(h - 10, Math.max(10, round1(py - (pr + 7) * 0.7071)));
      svgText(svg, nx, ny, PATTERN_NUMS[i] || String(i + 1), 'ci-p-num');
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 4) 컴퍼스 놀이: 자 + 컴퍼스 두 다리 + [◀][▶] + [⭕ 원 그리기] + 원 그리기 판
  function compass(ui, opts) {
    var o = opts || {};
    var max = (o.max === undefined || o.max === null) ? 10 : Math.max(1, Math.floor(Number(o.max) || 10));
    var target = Math.floor(Number(o.target) || 1);
    var given = o.given || '';
    var len = Number(o.len) || 0;
    var hints = o.hints || {};
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var elFn = (ui && typeof ui.el === 'function') ? ui.el : makeEl;
    var btnFn = (ui && typeof ui.button === 'function') ? ui.button : function (text, cls, fn) {
      var b = makeEl('button', cls || 'mx-btn', text);
      b.type = 'button';
      if (typeof fn === 'function') b.addEventListener('click', fn);
      return b;
    };

    var openCm = Math.min(max, 1);
    var locked = false;
    var doneCalled = false;
    var dragging = false;

    var rulerW = RULER_LEFT * 2 + max * RULER_STEP;
    var rulerH = 92;
    var wrap = elFn('div', 'ci-compass');

    // 자 + 컴퍼스 SVG
    var rulerSvg = makeSvg('svg', {
      class: 'ci-ruler',
      viewBox: '0 0 ' + rulerW + ' ' + rulerH,
      role: 'slider',
      'aria-label': '컴퍼스 자',
      'aria-valuemin': 0,
      'aria-valuemax': max,
      'aria-valuenow': openCm
    });

    rulerSvg.appendChild(makeSvg('rect', { class: 'ci-ruler-body', x: 0, y: 54, width: rulerW, height: 34, rx: 6 }));
    var spanRect = makeSvg('rect', { class: 'ci-ruler-span', x: RULER_LEFT, y: 54, width: openCm * RULER_STEP, height: 10 });
    rulerSvg.appendChild(spanRect);

    for (var i = 0; i <= max; i += 1) {
      var tx = RULER_LEFT + i * RULER_STEP;
      rulerSvg.appendChild(makeSvg('line', { class: 'ci-ruler-tick', x1: tx, y1: 54, x2: tx, y2: 66 }));
      svgText(rulerSvg, tx, 78, String(i), 'ci-ruler-num');
      if (i < max) {
        var hx = tx + RULER_STEP / 2;
        rulerSvg.appendChild(makeSvg('line', { class: 'ci-ruler-tick-half', x1: hx, y1: 54, x2: hx, y2: 61 }));
      }
    }

    var handleLine = makeSvg('line', { class: 'ci-leg', x1: RULER_LEFT, y1: 3, x2: RULER_LEFT, y2: 12 });
    var needleLeg = makeSvg('line', { class: 'ci-leg', x1: RULER_LEFT, y1: 12, x2: RULER_LEFT, y2: 54 });
    var pencilLeg = makeSvg('line', { class: 'ci-leg ci-pencil', x1: RULER_LEFT, y1: 12, x2: RULER_LEFT, y2: 54 });
    var hingeDot = makeSvg('circle', { class: 'ci-hinge', cx: RULER_LEFT, cy: 12, r: 4 });
    var pencilTip = makeSvg('circle', { class: 'ci-pencil-tip', cx: RULER_LEFT, cy: 54, r: 4.5 });
    rulerSvg.appendChild(handleLine);
    rulerSvg.appendChild(needleLeg);
    rulerSvg.appendChild(pencilLeg);
    rulerSvg.appendChild(hingeDot);
    rulerSvg.appendChild(pencilTip);

    // [◀] '{n}cm 벌렸어요' [▶]
    var ctrlRow = elFn('div', 'ci-compass-row');
    var minusBtn = btnFn('◀', 'mx-btn ci-step-btn', function () {
      if (!locked) setOpen(openCm - 1);
    });
    minusBtn.setAttribute('aria-label', '1cm 줄이기');
    var readEl = elFn('span', 'ci-open-read', '');
    var plusBtn = btnFn('▶', 'mx-btn ci-step-btn', function () {
      if (!locked) setOpen(openCm + 1);
    });
    plusBtn.setAttribute('aria-label', '1cm 늘리기');
    ctrlRow.appendChild(minusBtn);
    ctrlRow.appendChild(readEl);
    ctrlRow.appendChild(plusBtn);

    var drawBtn = btnFn('⭕ 원 그리기', 'mx-btn ci-draw-btn', handleDraw);
    var hintEl = elFn('div', 'mx-hint ci-compass-hint', '');
    hintEl.hidden = true;

    // 아래 원 그리기 판 (높이 170px)
    var boardWrap = elFn('div', 'ci-draw-board');
    var boardSvg = makeSvg('svg', {
      class: 'ci-svg',
      viewBox: '0 0 ' + FIG_W + ' 170',
      role: 'img',
      'aria-label': '원 그리기 판'
    });
    boardSvg.appendChild(makeSvg('circle', { class: 'ci-dot ci-dot-center', cx: 150, cy: 85, r: 4 }));
    boardWrap.appendChild(boardSvg);

    function syncView() {
      var x0 = RULER_LEFT;
      var x1 = RULER_LEFT + openCm * RULER_STEP;
      var mid = round1((x0 + x1) / 2);
      spanRect.setAttribute('width', String(openCm * RULER_STEP));
      handleLine.setAttribute('x1', String(mid));
      handleLine.setAttribute('x2', String(mid));
      needleLeg.setAttribute('x1', String(mid));
      pencilLeg.setAttribute('x1', String(mid));
      pencilLeg.setAttribute('x2', String(x1));
      hingeDot.setAttribute('cx', String(mid));
      pencilTip.setAttribute('cx', String(x1));
      rulerSvg.setAttribute('aria-valuenow', String(openCm));
      readEl.textContent = openCm + 'cm 벌렸어요';
      minusBtn.disabled = locked || openCm <= 0;
      plusBtn.disabled = locked || openCm >= max;
      drawBtn.disabled = locked;
    }

    function setOpen(val) {
      var next = Math.max(0, Math.min(max, Math.floor(Number(val) || 0)));
      openCm = next;
      syncView();
    }

    function cmFromEvent(ev) {
      var rect = rulerSvg.getBoundingClientRect();
      if (!rect.width) return openCm;
      var svgX = (ev.clientX - rect.left) * (rulerW / rect.width);
      return snapCm(svgX - RULER_LEFT, max);
    }

    rulerSvg.addEventListener('pointerdown', function (ev) {
      if (locked) return;
      dragging = true;
      if (typeof rulerSvg.setPointerCapture === 'function') {
        try { rulerSvg.setPointerCapture(ev.pointerId); } catch (e) { /* 캡처 미지원 시 무시 */ }
      }
      setOpen(cmFromEvent(ev));
    });
    rulerSvg.addEventListener('pointermove', function (ev) {
      if (!dragging || locked) return;
      setOpen(cmFromEvent(ev));
    });
    rulerSvg.addEventListener('pointerup', function () { dragging = false; });
    rulerSvg.addEventListener('pointercancel', function () { dragging = false; });

    function handleDraw() {
      if (locked) return;
      boardSvg.replaceChildren();
      var cx = 150;
      var cy = 85;
      var rPx = openCm * COMPASS_SCALE;

      if (rPx > 0) {
        boardSvg.appendChild(makeSvg('circle', {
          class: 'ci-draw-circle',
          cx: cx,
          cy: cy,
          r: rPx,
          pathLength: 100
        }));
        boardSvg.appendChild(makeSvg('line', {
          class: 'ci-seg',
          x1: cx,
          y1: cy,
          x2: cx + rPx,
          y2: cy
        }));
      }
      boardSvg.appendChild(makeSvg('circle', { class: 'ci-dot ci-dot-center', cx: cx, cy: cy, r: 4 }));

      if (openCm === target) {
        var textY = 12; // 판 맨 위(목표 반지름은 8cm까지라 원 꼭대기 y ≥ 21과 겹치지 않음)
        svgText(boardSvg, cx, textY, '반지름 ' + openCm + 'cm 원', 'ci-draw-done');
        hintEl.textContent = '';
        hintEl.hidden = true;
        locked = true;
        wrap.classList.add('is-locked');
        syncView();
        if (!doneCalled) {
          doneCalled = true;
          if (onDone) onDone();
        }
        return;
      }

      var msg;
      if (given === 'd' && openCm === len && hints.openD) {
        msg = hints.openD;
      } else if (openCm > target) {
        msg = hints.tooBig || '원이 너무 커요. 컴퍼스를 조금 줄여 보세요.';
      } else {
        msg = hints.tooSmall || '원이 너무 작아요. 컴퍼스를 조금 더 벌려 보세요.';
      }
      hintEl.textContent = '💡 ' + msg;
      hintEl.hidden = false;
      if (onWrong) onWrong(openCm);
    }

    wrap.appendChild(rulerSvg);
    wrap.appendChild(ctrlRow);
    wrap.appendChild(drawBtn);
    wrap.appendChild(hintEl);
    wrap.appendChild(boardWrap);
    syncView();

    return { el: wrap };
  }

  global.CircleDraw = {
    pointXY: pointXY,
    chainLength: chainLength,
    chainLayout: chainLayout,
    snapCm: snapCm,
    figure: figure,
    chain: chain,
    patternRow: patternRow,
    compass: compass
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CircleDraw;
})(typeof window !== 'undefined' ? window : globalThis);
