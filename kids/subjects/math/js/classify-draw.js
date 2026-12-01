// 초등 2학년 1학기 '5. 분류하기' 그리기 부품 ClassifyDraw: 단추·단추판·바구니·바구니 나누기 놀이·기준 칩 (docs/math_2-1_classify_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var CIRCLE_CX = 24;
  var CIRCLE_CY = 24;
  var CIRCLE_R = 21;
  var HOLE_R = 4;
  var SHAKE_MS = 400;
  var HIDE_LABELS = ['가', '나', '다', '라'];

  var COLORS = {
    red: '빨간',
    yellow: '노란',
    blue: '파란'
  };

  var SHAPES = {
    circle: '원',
    tri: '삼각형',
    square: '사각형'
  };

  var TRI_PTS = [[24, 3], [46, 44], [2, 44]];
  var SQUARE_PTS = [[4, 4], [44, 4], [44, 44], [4, 44]];

  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeSvg(tag, attrs, text) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs) {
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i += 1) {
        var k = keys[i];
        if (attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function round1(v) {
    return Math.round(Number(v) * 10) / 10;
  }

  function clonePts(pts) {
    var out = [];
    for (var i = 0; i < pts.length; i += 1) {
      out.push([pts[i][0], pts[i][1]]);
    }
    return out;
  }

  // 순수 함수: 모양 꼭짓점 좌표 (원은 [], DOM 없음)
  function shapePts(shape) {
    if (shape === 'tri') return clonePts(TRI_PTS);
    if (shape === 'square') return clonePts(SQUARE_PTS);
    return [];
  }

  // 순수 함수: 구멍 중심 좌표 (48×48 기준, 반지름 4, DOM 없음)
  function holePts(holes, shape) {
    var count = Number(holes) === 4 ? 4 : 2;
    if (shape === 'tri') {
      if (count === 4) {
        return [[18, 26], [30, 26], [18, 37], [30, 37]];
      }
      return [[18, 32], [30, 32]];
    }
    if (count === 4) {
      return [[17, 17], [31, 17], [17, 31], [31, 31]];
    }
    return [[17, 24], [31, 24]];
  }

  // 순수 함수: 반지름 r 원이 모양 안에 완전히 들어가는지 (DOM 없음)
  function inShape(shape, x, y, r) {
    var px = Number(x);
    var py = Number(y);
    var rad = (r === undefined || r === null) ? HOLE_R : Number(r);
    if (isNaN(px) || isNaN(py) || isNaN(rad) || rad < 0) return false;

    if (shape === 'circle') {
      var dx = px - CIRCLE_CX;
      var dy = py - CIRCLE_CY;
      return Math.sqrt(dx * dx + dy * dy) + rad <= CIRCLE_R + 1e-6;
    }

    var pts = shapePts(shape);
    if (pts.length < 3) return false;

    for (var i = 0; i < pts.length; i += 1) {
      var a = pts[i];
      var b = pts[(i + 1) % pts.length];
      var ex = b[0] - a[0];
      var ey = b[1] - a[1];
      var len = Math.sqrt(ex * ex + ey * ey);
      if (len === 0) return false;
      var cross = ex * (py - a[1]) - ey * (px - a[0]);
      if (cross / len < rad - 1e-6) return false;
    }
    return true;
  }

  // 꼭짓점이 둥근 삼각형 path 문자열
  function roundedPolyPath(pts, cornerR) {
    var parts = [];
    var n = pts.length;
    for (var i = 0; i < n; i += 1) {
      var prev = pts[(i - 1 + n) % n];
      var curr = pts[i];
      var next = pts[(i + 1) % n];

      var v1x = prev[0] - curr[0];
      var v1y = prev[1] - curr[1];
      var l1 = Math.sqrt(v1x * v1x + v1y * v1y) || 1;
      var v2x = next[0] - curr[0];
      var v2y = next[1] - curr[1];
      var l2 = Math.sqrt(v2x * v2x + v2y * v2y) || 1;

      var sx = round1(curr[0] + (v1x / l1) * cornerR);
      var sy = round1(curr[1] + (v1y / l1) * cornerR);
      var ex = round1(curr[0] + (v2x / l2) * cornerR);
      var ey = round1(curr[1] + (v2y / l2) * cornerR);

      parts.push((i === 0 ? 'M ' : 'L ') + sx + ' ' + sy);
      parts.push('Q ' + curr[0] + ' ' + curr[1] + ' ' + ex + ' ' + ey);
    }
    parts.push('Z');
    return parts.join(' ');
  }

  function sizeClass(size) {
    var s = Number(size);
    if (!s || isNaN(s)) return 'cl-size-52';
    if (s <= 34) return 'cl-size-28';
    if (s <= 48) return 'cl-size-44';
    if (s <= 62) return 'cl-size-52';
    return 'cl-size-72';
  }

  // 1) 단추 하나 SVG
  function token(t, opts) {
    var data = t || {};
    var o = opts || {};
    var color = COLORS[data.color] ? data.color : 'red';
    var shape = SHAPES[data.shape] ? data.shape : 'circle';
    var holes = Number(data.holes) === 4 ? 4 : 2;
    var sCls = sizeClass(o.size);

    var label = COLORS[color] + ' ' + SHAPES[shape] + ' 모양 구멍 ' + holes + '개 단추';
    var svg = makeSvg('svg', {
      viewBox: '0 0 48 48',
      'class': 'cl-token cl-' + color + ' cl-shape-' + shape + ' ' + sCls,
      role: 'img',
      'aria-label': o.ariaLabel || label
    });

    if (shape === 'circle') {
      svg.appendChild(makeSvg('circle', {
        cx: CIRCLE_CX,
        cy: CIRCLE_CY,
        r: CIRCLE_R,
        'class': 'cl-body'
      }));
    } else if (shape === 'tri') {
      svg.appendChild(makeSvg('path', {
        d: roundedPolyPath(TRI_PTS, 4.5),
        'class': 'cl-body'
      }));
    } else {
      svg.appendChild(makeSvg('rect', {
        x: 4,
        y: 4,
        width: 40,
        height: 40,
        rx: 7,
        'class': 'cl-body'
      }));
    }

    var pts = holePts(holes, shape);
    for (var i = 0; i < pts.length; i += 1) {
      svg.appendChild(makeSvg('circle', {
        cx: pts[i][0],
        cy: pts[i][1],
        r: HOLE_R,
        'class': 'cl-hole'
      }));
    }

    return svg;
  }

  // 작은 표지(색 점 · 모양 윤곽 · 구멍 그림)
  function parseSwatch(swatch) {
    if (swatch === undefined || swatch === null || swatch === '') return null;
    if (typeof swatch === 'object') {
      if (swatch.color || swatch.type === 'color') {
        return { kind: 'color', val: swatch.color || swatch.value };
      }
      if (swatch.shape || swatch.type === 'shape') {
        return { kind: 'shape', val: swatch.shape || swatch.value };
      }
      if (swatch.holes !== undefined || swatch.type === 'holes') {
        return { kind: 'holes', val: Number(swatch.holes !== undefined ? swatch.holes : swatch.value) };
      }
      return null;
    }
    var s = String(swatch);
    if (COLORS[s]) return { kind: 'color', val: s };
    if (SHAPES[s]) return { kind: 'shape', val: s };
    if (s === '2' || s === 'holes-2') return { kind: 'holes', val: 2 };
    if (s === '4' || s === 'holes-4') return { kind: 'holes', val: 4 };
    return null;
  }

  function makeSwatch(swatch) {
    var info = parseSwatch(swatch);
    if (!info) return null;

    var cls = 'cl-swatch';
    if (info.kind === 'color' && COLORS[info.val]) cls += ' cl-' + info.val;

    var svg = makeSvg('svg', {
      viewBox: '0 0 24 24',
      'class': cls,
      'aria-hidden': 'true'
    });

    if (info.kind === 'color') {
      svg.appendChild(makeSvg('circle', { cx: 12, cy: 12, r: 9, 'class': 'cl-sw-fill' }));
    } else if (info.kind === 'shape') {
      if (info.val === 'circle') {
        svg.appendChild(makeSvg('circle', { cx: 12, cy: 12, r: 8.5, 'class': 'cl-sw-outline' }));
      } else if (info.val === 'tri') {
        svg.appendChild(makeSvg('path', {
          d: roundedPolyPath([[12, 3], [21, 20], [3, 20]], 2),
          'class': 'cl-sw-outline'
        }));
      } else {
        svg.appendChild(makeSvg('rect', {
          x: 4,
          y: 4,
          width: 16,
          height: 16,
          rx: 3,
          'class': 'cl-sw-outline'
        }));
      }
    } else {
      var isFour = info.val === 4;
      var dots = isFour
        ? [[8, 8], [16, 8], [8, 16], [16, 16]]
        : [[8, 12], [16, 12]];
      for (var i = 0; i < dots.length; i += 1) {
        svg.appendChild(makeSvg('circle', {
          cx: dots[i][0],
          cy: dots[i][1],
          r: 2.8,
          'class': 'cl-sw-hole'
        }));
      }
    }

    return svg;
  }

  // 2) 섞인 단추판 (4열 격자, checkable이면 ✓ 표시 토글)
  function board(items, opts) {
    var list = Array.isArray(items) ? items : [];
    var o = opts || {};
    var cols = Number(o.cols);
    if (cols !== 3 && cols !== 4 && cols !== 5) cols = 4;
    var checkable = Boolean(o.checkable);

    var wrap = makeEl('div', 'cl-board cl-cols-' + cols);
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i] || {};
      var cell = checkable
        ? makeEl('button', 'cl-cell cl-checkable')
        : makeEl('div', 'cl-cell');

      cell.appendChild(token(item, { size: 52 }));

      if (checkable) {
        cell.type = 'button';
        cell.setAttribute('aria-pressed', 'false');
        cell.appendChild(makeEl('span', 'cl-check', '✓'));
        (function (btn) {
          btn.addEventListener('click', function () {
            var checked = btn.classList.toggle('is-checked');
            btn.setAttribute('aria-pressed', checked ? 'true' : 'false');
          });
        })(cell);
      }

      wrap.appendChild(cell);
    }
    return wrap;
  }

  // 3) 나누어 담은 바구니 (세로 줄 목록, 왼쪽 64px 이름표 + 오른쪽 단추 44px 한 줄 최대 6개)
  function baskets(groups, opts) {
    var list = Array.isArray(groups) ? groups : [];
    var o = opts || {};
    var hideLabels = Boolean(o.hideLabels);

    var wrap = makeEl('div', 'cl-baskets');
    for (var i = 0; i < list.length; i += 1) {
      var grp = list[i] || {};
      var row = makeEl('div', 'cl-basket-row');
      var tag = makeEl('div', 'cl-basket-tag');

      if (!hideLabels) {
        var sw = makeSwatch(grp.swatch);
        if (sw) tag.appendChild(sw);
      }
      var labelText = hideLabels ? (HIDE_LABELS[i] || String(i + 1)) : (grp.label || '');
      tag.appendChild(makeEl('span', 'cl-basket-label', labelText));

      var items = Array.isArray(grp.items) ? grp.items : [];
      var shown = Math.min(items.length, 6);
      var rowCls = 'cl-basket-items';

      var itemsBox = makeEl('div', rowCls);
      for (var j = 0; j < shown; j += 1) {
        itemsBox.appendChild(token(items[j], { size: 44 }));
      }

      row.appendChild(tag);
      row.appendChild(itemsBox);
      wrap.appendChild(row);
    }

    return wrap;
  }

  // 4) 바구니 나누기 놀이
  function sortPlay(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : (ui || {});
    var values = Array.isArray(o.values) ? o.values : [];
    var items = Array.isArray(o.items) ? o.items : [];
    var keyOf = typeof o.keyOf === 'function' ? o.keyOf : function () { return ''; };
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;

    var idx = 0;
    var locked = false;
    var doneCalled = false;
    var bins = {};
    var btnNodes = [];
    var previewNodes = {};
    var badgeNodes = {};
    var shakeTimers = {};

    var wrap = makeEl('div', 'cl-sort');
    var stage = makeEl('div', 'cl-sort-stage');
    var caption = makeEl('div', 'cl-sort-caption', '지금 넣을 단추');
    var slot = makeEl('div', 'cl-sort-slot');
    var dots = makeEl('div', 'cl-sort-dots');
    dots.setAttribute('aria-live', 'polite');

    stage.appendChild(caption);
    stage.appendChild(slot);
    stage.appendChild(dots);
    wrap.appendChild(stage);

    var colsCls = values.length <= 2 ? 'cl-cols-2' : 'cl-cols-3';
    var grid = makeEl('div', 'cl-sort-baskets ' + colsCls);

    function renderDots() {
      dots.innerHTML = '';
      for (var i = 0; i < items.length; i += 1) {
        var done = i < idx;
        dots.appendChild(makeEl('span', done ? 'cl-dot is-done' : 'cl-dot', done ? '●' : '○'));
      }
      dots.setAttribute('aria-label', '남은 단추 ' + (items.length - idx) + '개');
    }

    function renderCurrent() {
      slot.innerHTML = '';
      if (idx >= items.length) {
        slot.appendChild(makeEl('div', 'cl-sort-done', '✨ 다 넣었어요!'));
        return;
      }
      var tok = token(items[idx], { size: 72 });
      if (!reducedMotion()) tok.classList.add('cl-pop');
      slot.appendChild(tok);
    }

    function renderBin(key) {
      var list = bins[key] || [];
      if (badgeNodes[key]) badgeNodes[key].textContent = String(list.length);
      var prev = previewNodes[key];
      if (!prev) return;
      prev.innerHTML = '';
      var start = Math.max(0, list.length - 3);
      for (var i = start; i < list.length; i += 1) {
        prev.appendChild(token(list[i], { size: 28 }));
      }
    }

    function lockAll() {
      locked = true;
      for (var i = 0; i < btnNodes.length; i += 1) {
        btnNodes[i].disabled = true;
      }
    }

    function finishOnce() {
      lockAll();
      if (doneCalled) return;
      doneCalled = true;
      if (onDone) onDone();
    }

    function triggerShake(btn, key) {
      if (shakeTimers[key]) {
        clearTimeout(shakeTimers[key]);
        shakeTimers[key] = null;
      }
      btn.classList.remove('is-shake');
      if (!reducedMotion()) {
        void btn.offsetWidth;
      }
      btn.classList.add('is-shake');
      shakeTimers[key] = setTimeout(function () {
        btn.classList.remove('is-shake');
        shakeTimers[key] = null;
      }, SHAKE_MS);
    }

    function onBasketClick(btn, key) {
      if (locked || doneCalled || idx >= items.length) return;
      var cur = items[idx];
      var expected = keyOf(cur);
      if (String(expected) === String(key)) {
        bins[key].push(cur);
        renderBin(key);
        idx += 1;
        renderDots();
        renderCurrent();
        if (idx >= items.length) {
          finishOnce();
        }
      } else {
        triggerShake(btn, key);
        if (onWrong) onWrong(cur, key);
      }
    }

    for (var v = 0; v < values.length; v += 1) {
      var val = values[v] || {};
      var key = String(val.key !== undefined ? val.key : v);
      bins[key] = [];

      var btn = makeEl('button', 'cl-sort-btn');
      btn.type = 'button';

      var head = makeEl('span', 'cl-sort-head');
      var sw = makeSwatch(val.swatch);
      if (sw) head.appendChild(sw);
      head.appendChild(makeEl('span', 'cl-sort-label', val.label || ''));
      var badge = makeEl('span', 'cl-sort-badge', '0');
      head.appendChild(badge);

      var preview = makeEl('span', 'cl-sort-preview');
      btn.appendChild(head);
      btn.appendChild(preview);

      (function (bNode, bKey) {
        bNode.addEventListener('click', function () {
          onBasketClick(bNode, bKey);
        });
      })(btn, key);

      btnNodes.push(btn);
      previewNodes[key] = preview;
      badgeNodes[key] = badge;
      grid.appendChild(btn);
    }

    wrap.appendChild(grid);
    renderDots();
    renderCurrent();

    if (items.length === 0) {
      finishOnce();
    }

    return { el: wrap };
  }

  // 5) 기준 고르기 칩 (56px, 한 번 고르면 모두 잠금)
  function chips(list, onPick) {
    var items = Array.isArray(list) ? list : [];
    var cb = typeof onPick === 'function' ? onPick : null;
    var picked = false;
    var btns = [];

    var wrap = makeEl('div', 'cl-chips');
    for (var i = 0; i < items.length; i += 1) {
      var item = items[i] || {};
      var btn = makeEl('button', 'cl-chip');
      btn.type = 'button';
      btn.setAttribute('aria-pressed', 'false');

      if (item.icon) {
        var ic = makeEl('span', 'cl-chip-icon', item.icon);
        ic.setAttribute('aria-hidden', 'true');
        btn.appendChild(ic);
      }
      btn.appendChild(makeEl('span', 'cl-chip-label', item.label || ''));

      (function (node, key) {
        node.addEventListener('click', function () {
          if (picked) return;
          picked = true;
          for (var j = 0; j < btns.length; j += 1) {
            btns[j].disabled = true;
          }
          node.classList.add('is-picked');
          node.setAttribute('aria-pressed', 'true');
          if (cb) cb(key);
        });
      })(btn, item.key);

      btns.push(btn);
      wrap.appendChild(btn);
    }

    return wrap;
  }

  global.ClassifyDraw = {
    shapePts: shapePts,
    holePts: holePts,
    inShape: inShape,
    token: token,
    board: board,
    baskets: baskets,
    sortPlay: sortPlay,
    chips: chips
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.ClassifyDraw;
})(typeof window !== 'undefined' ? window : globalThis);
