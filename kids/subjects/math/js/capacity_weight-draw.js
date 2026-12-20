// 초등 3학년 2학기 '5. 들이와 무게' 그리기 부품 CapWeightDraw: 계량컵·옮긴 그릇·컵 잔·저울 눈금판·양팔저울·계산 표·물 붓기·추 올리기 (docs/math_3-2_capweight_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var UNIT_CAP = { big: 'L', small: 'mL' };
  var UNIT_WT = { big: 'kg', small: 'g' };

  function r1(v) { return Math.round(v * 10) / 10; }
  function clamp(v, lo, hi) {
    var n = Number(v);
    if (isNaN(n)) n = lo;
    return n < lo ? lo : (n > hi ? hi : n);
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

  function svgText(parent, x, y, str, cls, anchor) {
    var t = makeSvg('text', {
      x: x, y: y, class: cls, 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central'
    }, str);
    parent.appendChild(t);
    return t;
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

  // 순수 함수: 값(mL·g 정수)을 '1L 300mL'·'2kg'·'300mL' 꼴로 변환
  function fmtVal(v, unit) {
    var u = unit || UNIT_CAP;
    var n = Math.max(0, Math.round(Number(v) || 0));
    if (n >= 1000) {
      var big = Math.floor(n / 1000);
      var small = n % 1000;
      return small > 0 ? (big + u.big + ' ' + small + u.small) : (big + u.big);
    }
    return n + u.small;
  }

  // 순수 함수: 계량컵 물 높이 y 좌표 (바닥 220, 위 20)
  function beakerY(value, max) {
    var m = Number(max) > 0 ? Number(max) : 1000;
    var v = clamp(value, 0, m);
    return 220 - (200 * v) / m;
  }

  // 순수 함수: 원형 저울 바늘 각도 (12시=0°, 시계 방향)
  function dialAngle(value, maxKg) {
    var mk = Number(maxKg) > 0 ? Number(maxKg) : 3;
    var v = Number(value) || 0;
    return (360 * v) / (mk * 1000);
  }

  // 순수 함수: 양팔저울 기울기 (-1: 왼쪽 아래, 0: 수평, 1: 오른쪽 아래)
  function tiltOf(left, right) {
    var l = Number(left) || 0;
    var r = Number(right) || 0;
    return l > r ? -1 : (l < r ? 1 : 0);
  }

  // 순수 함수: 큰 버튼부터 욕심으로 센 최소 누름 수
  function pressPlan(target, buttons) {
    var rem = Math.max(0, Math.round(Number(target) || 0));
    var src = Array.isArray(buttons) && buttons.length ? buttons : [1000, 500, 100];
    var vals = src.map(function (b) {
      return (b && typeof b === 'object') ? (Number(b.value) || 0) : (Number(b) || 0);
    }).filter(function (v) { return v > 0; }).sort(function (a, b) { return b - a; });
    var count = 0;
    for (var i = 0; i < vals.length; i += 1) {
      if (rem <= 0) break;
      var take = Math.floor(rem / vals[i]);
      count += take;
      rem -= take * vals[i];
    }
    return count;
  }

  // 1) 계량컵 (SVG 300×240)
  function beaker(opts) {
    var o = opts || {};
    var max = Number(o.max) > 0 ? Number(o.max) : 1000;
    var val = clamp(o.value, 0, max);
    var step = Number(o.step) > 0 ? Number(o.step) : 100;
    var wy = r1(beakerY(val, max));

    var wrap = makeEl('div', 'cw-board cw-beaker');
    var svg = makeSvg('svg', {
      class: 'cw-svg', viewBox: '0 0 300 240', role: 'img',
      'aria-label': '눈금 계량컵 ' + val + 'mL'
    });

    svgText(svg, 150, 10, 'mL', 'cw-num cw-unit-top');
    svg.appendChild(makeSvg('rect', { class: 'cw-jar-bg', x: 110, y: 20, width: 80, height: 200 }));
    if (val > 0) {
      svg.appendChild(makeSvg('rect', { class: 'cw-water', x: 112, y: wy, width: 76, height: r1(220 - wy) }));
      svg.appendChild(makeSvg('line', { class: 'cw-water-top', x1: 112, y1: wy, x2: 188, y2: wy }));
    }

    var minorStep = 50;
    for (var m = 0; m <= max; m += minorStep) {
      var ty = r1(beakerY(m, max));
      var isMajor = m % step === 0;
      svg.appendChild(makeSvg('line', {
        class: isMajor ? 'cw-tick cw-tick-major' : 'cw-tick cw-tick-minor',
        x1: 110, y1: ty, x2: isMajor ? 124 : 117, y2: ty
      }));
      if (m % 200 === 0) svgText(svg, 198, ty, String(m), 'cw-num', 'start');
    }

    svg.appendChild(makeSvg('path', { class: 'cw-jar', d: 'M 110 20 L 110 220 L 190 220 L 190 20' }));
    wrap.appendChild(svg);
    if (o.label) wrap.appendChild(makeEl('div', 'cw-caption', o.label));
    return wrap;
  }

  // 2) 같은 그릇에 옮긴 물 높이 비교 (SVG 300×200)
  function twoJars(opts) {
    var o = opts || {};
    var ratios = [clamp(o.left, 0, 1), clamp(o.right, 0, 1)];
    var names = Array.isArray(o.names) ? o.names : ['가', '나'];
    var xs = [50, 170];
    var topY = 24;
    var botY = 164;
    var jarH = botY - topY;

    var wrap = makeEl('div', 'cw-board cw-two-jars');
    var svg = makeSvg('svg', {
      class: 'cw-svg', viewBox: '0 0 300 200', role: 'img',
      'aria-label': '같은 그릇 두 개의 물 높이 비교'
    });

    for (var i = 0; i < 2; i += 1) {
      var x = xs[i];
      var wh = r1(jarH * ratios[i]);
      var wy = r1(botY - wh);
      svg.appendChild(makeSvg('rect', { class: 'cw-jar-bg', x: x, y: topY, width: 80, height: jarH }));
      if (wh > 0) {
        svg.appendChild(makeSvg('rect', { class: 'cw-water', x: x + 2, y: wy, width: 76, height: wh }));
        svg.appendChild(makeSvg('line', { class: 'cw-water-top', x1: x + 2, y1: wy, x2: x + 78, y2: wy }));
      }
      svg.appendChild(makeSvg('path', {
        class: 'cw-jar', d: 'M ' + x + ' ' + topY + ' L ' + x + ' ' + botY + ' L ' + (x + 80) + ' ' + botY + ' L ' + (x + 80) + ' ' + topY
      }));
      svgText(svg, x + 40, 184, names[i] || '', 'cw-label');
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 3) 컵으로 몇 잔 (DOM)
  function cups(opts) {
    var o = opts || {};
    var items = Array.isArray(o.items) ? o.items : [];
    var wrap = makeEl('div', 'cw-board cw-cups');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', '컵으로 옮긴 잔 수 비교');

    for (var i = 0; i < items.length; i += 1) {
      var it = items[i] || {};
      var row = makeEl('div', 'cw-cup-row');
      row.appendChild(makeEl('span', 'cw-cup-name', it.name || ''));
      var icons = makeEl('div', 'cw-cup-icons');
      var n = clamp(Math.floor(Number(it.n) || 0), 0, 12);
      var icon = it.icon ? String(it.icon) : '🥤';
      for (var k = 0; k < n; k += 1) icons.appendChild(makeEl('span', 'cw-cup-icon', icon));
      row.appendChild(icons);
      wrap.appendChild(row);
    }
    return wrap;
  }

  // 4) 원형 저울 눈금판 (SVG 300×260)
  function dial(opts) {
    var o = opts || {};
    var maxKg = Math.max(1, Math.round(Number(o.max) || 3));
    var val = clamp(o.value, 0, maxKg * 1000);
    var unit = o.unit ? String(o.unit) : 'kg';
    var cx = 150;
    var cy = 135;
    var radOuter = 110;

    var wrap = makeEl('div', 'cw-board cw-dial-wrap');
    var svg = makeSvg('svg', {
      class: 'cw-svg', viewBox: '0 0 300 260', role: 'img',
      'aria-label': '저울 눈금판 ' + fmtVal(val, UNIT_WT)
    });

    svg.appendChild(makeSvg('circle', { class: 'cw-dial', cx: cx, cy: cy, r: radOuter }));
    var totalSteps = maxKg * 10;
    for (var s = 0; s < totalSteps; s += 1) {
      var deg = dialAngle(s * 100, maxKg);
      var rad = (deg - 90) * Math.PI / 180;
      var cos = Math.cos(rad);
      var sin = Math.sin(rad);
      var isKg = s % 10 === 0;
      var isHalf = !isKg && (s % 5 === 0);
      var rIn = isKg ? 94 : (isHalf ? 98 : 101);
      svg.appendChild(makeSvg('line', {
        class: isKg ? 'cw-tick cw-tick-major' : (isHalf ? 'cw-tick cw-tick-mid' : 'cw-tick cw-tick-minor'),
        x1: r1(cx + rIn * cos), y1: r1(cy + rIn * sin),
        x2: r1(cx + 106 * cos), y2: r1(cy + 106 * sin)
      }));
      if (isKg) svgText(svg, r1(cx + 86 * cos), r1(cy + 86 * sin), String(s / 10), 'cw-num');
    }

    var nRad = (dialAngle(val, maxKg) - 90) * Math.PI / 180;
    svg.appendChild(makeSvg('line', {
      class: 'cw-needle', x1: cx, y1: cy,
      x2: r1(cx + 70 * Math.cos(nRad)), y2: r1(cy + 70 * Math.sin(nRad))
    }));
    svg.appendChild(makeSvg('circle', { class: 'cw-dial-pin', cx: cx, cy: cy, r: 5 }));
    svgText(svg, cx, 253, unit, 'cw-num cw-dial-unit');

    wrap.appendChild(svg);
    return wrap;
  }

  // 내부 도우미: 양팔저울 생성 (balance·balances·weighPlay 공용)
  function buildBalance(opts) {
    var o = opts || {};
    var compact = Boolean(o.compact);
    var left = o.left || {};
    var right = o.right || {};
    var svgH = compact ? 110 : 200;
    var py = compact ? 24 : 60;
    var baseY = compact ? 92 : 170;
    var panY = compact ? 58 : 112;
    var panR = compact ? 24 : 26;
    var panRy = compact ? 10 : 14;
    var objY = compact ? 44 : 94;
    var lblY = compact ? 80 : 138;

    var wrap = makeEl('div', compact ? 'cw-board cw-balance cw-balance-compact' : 'cw-board cw-balance');
    var svg = makeSvg('svg', {
      class: 'cw-svg', viewBox: '0 0 300 ' + svgH, role: 'img', 'aria-label': '양팔저울'
    });

    var tri = compact ? '132,104 168,104 150,88' : '124,186 176,186 150,164';
    svg.appendChild(makeSvg('polygon', { class: 'cw-stand', points: tri }));
    svg.appendChild(makeSvg('line', { class: 'cw-stand-pole', x1: 150, y1: py, x2: 150, y2: baseY }));

    var beam = makeSvg('g', { class: 'cw-beam is-even' });
    beam.appendChild(makeSvg('line', { class: 'cw-beam-bar', x1: 40, y1: py, x2: 260, y2: py }));

    function addPan(cx, side) {
      var g = makeSvg('g', { class: 'cw-pan-group' });
      g.appendChild(makeSvg('line', { class: 'cw-rope', x1: cx, y1: py, x2: cx - panR + 4, y2: panY }));
      g.appendChild(makeSvg('line', { class: 'cw-rope', x1: cx, y1: py, x2: cx + panR - 4, y2: panY }));
      g.appendChild(makeSvg('path', {
        class: 'cw-pan',
        d: 'M ' + (cx - panR) + ' ' + panY + ' A ' + panR + ' ' + panRy + ' 0 0 0 ' + (cx + panR) + ' ' + panY + ' Z'
      }));
      if (side.icon) svgText(g, cx, objY, String(side.icon), 'cw-obj');
      if (side.label || side.name) svgText(g, cx, lblY, String(side.label || side.name), 'cw-label');
      beam.appendChild(g);
      return g;
    }

    addPan(40, left);
    var rightPan = addPan(260, right);
    svg.appendChild(beam);
    svg.appendChild(makeSvg('circle', { class: 'cw-dial-pin', cx: 150, cy: py, r: 4.5 }));

    function setTilt(t) {
      var v = t < 0 ? -1 : (t > 0 ? 1 : 0);
      beam.setAttribute('class', v < 0 ? 'cw-beam is-left' : (v > 0 ? 'cw-beam is-right' : 'cw-beam is-even'));
    }
    setTilt(Number(o.tilt) || 0);

    wrap.appendChild(svg);
    return { wrap: wrap, beam: beam, rightPan: rightPan, panY: panY, setTilt: setTilt };
  }

  // 5) 양팔저울 하나
  function balance(opts) {
    return buildBalance(opts).wrap;
  }

  // 6) 양팔저울 둘 위아래 (300×230 안)
  function balances(opts) {
    var o = opts || {};
    var list = Array.isArray(o.list) ? o.list : [];
    var wrap = makeEl('div', 'cw-board cw-balances');
    for (var i = 0; i < list.length; i += 1) {
      var item = list[i] || {};
      wrap.appendChild(buildBalance({
        left: item.left, right: item.right, tilt: item.tilt, compact: true
      }).wrap);
    }
    return wrap;
  }

  // 7) 세로 계산 표 (DOM)
  function unitTable(opts) {
    var o = opts || {};
    var rows = Array.isArray(o.rows) ? o.rows : [];
    var wrap = makeEl('div', 'cw-board cw-table-wrap');
    var tbl = makeEl('table', 'cw-table');

    var thead = makeEl('thead');
    var hr = makeEl('tr');
    hr.appendChild(makeEl('th', 'cw-op-col', ''));
    hr.appendChild(makeEl('th', '', o.big || ''));
    hr.appendChild(makeEl('th', '', o.small || ''));
    thead.appendChild(hr);
    tbl.appendChild(thead);

    var tbody = makeEl('tbody');
    for (var i = 0; i < rows.length; i += 1) {
      var r = rows[i] || {};
      var bVal = Array.isArray(r) ? r[0] : r.big;
      var sVal = Array.isArray(r) ? r[1] : r.small;
      var tr = makeEl('tr', i === rows.length - 1 ? 'cw-row-op' : '');
      tr.appendChild(makeEl('td', 'cw-op-col', i === 1 ? (o.op || '+') : ''));
      tr.appendChild(makeEl('td', 'cw-num-cell', (bVal === undefined || bVal === null || bVal === '') ? '' : String(bVal)));
      tr.appendChild(makeEl('td', 'cw-num-cell', (sVal === undefined || sVal === null || sVal === '') ? '0' : String(sVal)));
      tbody.appendChild(tr);
    }

    var ans = makeEl('tr', 'cw-ans-row');
    ans.appendChild(makeEl('td', 'cw-op-col', ''));
    ans.appendChild(makeEl('td', 'cw-ans-cell', ''));
    ans.appendChild(makeEl('td', 'cw-ans-cell', ''));
    tbody.appendChild(ans);
    tbl.appendChild(tbody);
    wrap.appendChild(tbl);
    return wrap;
  }

  function normBtns(arr, fallback) {
    var src = Array.isArray(arr) && arr.length ? arr : fallback;
    return src.map(function (b) {
      return (b && typeof b === 'object')
        ? { value: Number(b.value) || 0, label: b.label ? String(b.label) : '' }
        : { value: Number(b) || 0, label: '' };
    });
  }

  // 8) 물 붓기 놀이 (2관)
  function fillPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var target = Math.max(0, Math.round(Number(o.target) || 1000));
    var max = Math.max(1000, Math.round(Number(o.max) || 4000));
    var specs = normBtns(o.buttons, [1000, 500, 100]);
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'cw-play cw-fill-play');
    var board = h.el('div', 'cw-board cw-tank');
    var svg = makeSvg('svg', { class: 'cw-svg', viewBox: '0 0 300 220', role: 'img', 'aria-label': '물 붓기 큰 통' });
    svg.appendChild(makeSvg('rect', { class: 'cw-jar-bg', x: 100, y: 20, width: 100, height: 180 }));
    var waterRect = makeSvg('rect', { class: 'cw-water is-hidden', x: 102, y: 200, width: 96, height: 0 });
    var waterTop = makeSvg('line', { class: 'cw-water-top is-hidden', x1: 102, y1: 200, x2: 198, y2: 200 });
    svg.appendChild(waterRect);
    svg.appendChild(waterTop);

    for (var m = 500; m <= max; m += 500) {
      var ty = r1(200 - (180 * m) / max);
      var isL = m % 1000 === 0;
      svg.appendChild(makeSvg('line', {
        class: isL ? 'cw-tick cw-tick-major' : 'cw-tick cw-tick-minor',
        x1: 100, y1: ty, x2: isL ? 116 : 110, y2: ty
      }));
      if (isL) svgText(svg, 208, ty, (m / 1000) + 'L', 'cw-num', 'start');
    }
    svg.appendChild(makeSvg('path', { class: 'cw-jar', d: 'M 100 20 L 100 200 L 200 200 L 200 20' }));
    board.appendChild(svg);

    var nowEl = h.el('div', 'cw-now', '0mL 부었어요');
    var btnRow = h.el('div', 'cw-btn-row');
    var cur = 0;
    var stack = [];
    var locked = false;
    var doneCalled = false;
    var addBtns = [];

    function sync() {
      var wh = r1((180 * cur) / max);
      var wy = r1(200 - wh);
      waterRect.setAttribute('y', String(wy));
      waterRect.setAttribute('height', String(wh));
      waterRect.setAttribute('class', cur > 0 ? 'cw-water' : 'cw-water is-hidden');
      waterTop.setAttribute('y1', String(wy));
      waterTop.setAttribute('y2', String(wy));
      waterTop.setAttribute('class', cur > 0 ? 'cw-water-top' : 'cw-water-top is-hidden');
      nowEl.textContent = fmtVal(cur, UNIT_CAP) + ' 부었어요';
      for (var i = 0; i < addBtns.length; i += 1) {
        addBtns[i].el.disabled = locked || (cur + addBtns[i].val > max);
      }
      undoBtn.disabled = locked || stack.length === 0;
    }

    for (var i = 0; i < specs.length; i += 1) {
      (function (sp) {
        var lbl = sp.label || ('＋' + fmtVal(sp.value, UNIT_CAP));
        var b = h.button(lbl, 'mx-btn cw-act-btn', function () {
          if (locked || cur + sp.value > max) return;
          stack.push(sp.value);
          cur += sp.value;
          sync();
        });
        addBtns.push({ el: b, val: sp.value });
        btnRow.appendChild(b);
      })(specs[i]);
    }

    var undoBtn = h.button('↩ 되돌리기', 'mx-btn cw-act-btn cw-undo-btn', function () {
      if (locked || stack.length === 0) return;
      cur -= stack.pop();
      sync();
    });
    btnRow.appendChild(undoBtn);

    var submitBtn = h.button('다 부었어요', 'mx-btn cw-submit', function () {
      if (locked) return;
      if (cur < target) { if (onWrong) onWrong('under'); return; }
      if (cur > target) { if (onWrong) onWrong('over'); return; }
      locked = true;
      wrap.classList.add('is-locked');
      submitBtn.disabled = true;
      sync();
      if (!doneCalled) { doneCalled = true; if (onDone) onDone(cur); }
    });

    sync();
    wrap.appendChild(board);
    wrap.appendChild(nowEl);
    wrap.appendChild(btnRow);
    wrap.appendChild(submitBtn);
    return { el: wrap };
  }

  // 9) 추 올리기 놀이 (5관)
  function weighPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var target = Math.max(0, Math.round(Number(o.target) || 1000));
    var max = Math.max(1000, Math.round(Number(o.max) || 5000));
    var specs = normBtns(o.buttons, [1000, 500, 100]);
    var leftObj = (o.object && typeof o.object === 'object')
      ? o.object : { icon: String(o.object || '📦'), label: '' };
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'cw-play cw-weigh-play');
    var bal = buildBalance({ left: leftObj, right: { icon: '', label: '추' }, tilt: tiltOf(target, 0), compact: false });
    var chipsLayer = makeSvg('g', { class: 'cw-chips' });
    bal.rightPan.appendChild(chipsLayer);

    var btnRow = h.el('div', 'cw-btn-row');
    // 올린 추를 글로도 늘어놓음(합계는 쓰지 않음 — 아이가 더해서 뒤 질문에 답함), 칩이 많아 그림에서 잘려도 다 보이게
    var chipLine = h.el('div', 'cw-now cw-chip-line', '올린 추: 없음');
    var sum = 0;
    var stack = [];
    var locked = false;
    var doneCalled = false;
    var addBtns = [];

    function renderChips() {
      while (chipsLayer.firstChild) chipsLayer.removeChild(chipsLayer.firstChild);
      var shown = stack.slice(-10);
      for (var i = 0; i < shown.length; i += 1) {
        var col = i % 2;
        var row = Math.floor(i / 2);
        var cx = col === 0 ? 216 : 258;
        var cy = bal.panY - 20 - row * 20;
        chipsLayer.appendChild(makeSvg('rect', { class: 'cw-chip-bg', x: cx, y: cy, width: 40, height: 18, rx: 5 }));
        svgText(chipsLayer, cx + 20, cy + 9, fmtVal(shown[i], UNIT_WT), 'cw-chip-text');
      }
      chipLine.textContent = '올린 추: ' + (stack.length ? stack.map(function (v) { return fmtVal(v, UNIT_WT); }).join(', ') : '없음');
    }

    function sync() {
      bal.setTilt(tiltOf(target, sum));
      renderChips();
      for (var i = 0; i < addBtns.length; i += 1) {
        addBtns[i].el.disabled = locked || (sum + addBtns[i].val > max);
      }
      undoBtn.disabled = locked || stack.length === 0;
    }

    for (var i = 0; i < specs.length; i += 1) {
      (function (sp) {
        var lbl = sp.label || ('＋' + fmtVal(sp.value, UNIT_WT));
        var b = h.button(lbl, 'mx-btn cw-act-btn', function () {
          if (locked || sum + sp.value > max) return;
          stack.push(sp.value);
          sum += sp.value;
          sync();
        });
        addBtns.push({ el: b, val: sp.value });
        btnRow.appendChild(b);
      })(specs[i]);
    }

    var undoBtn = h.button('↩', 'mx-btn cw-act-btn cw-undo-btn', function () {
      if (locked || stack.length === 0) return;
      sum -= stack.pop();
      sync();
    });
    undoBtn.setAttribute('aria-label', '마지막 추 내리기');
    btnRow.appendChild(undoBtn);

    var submitBtn = h.button('다 재었어요', 'mx-btn cw-submit', function () {
      if (locked) return;
      if (sum < target) { if (onWrong) onWrong('weigh-under'); return; }
      if (sum > target) { if (onWrong) onWrong('weigh-over'); return; }
      locked = true;
      wrap.classList.add('is-locked');
      submitBtn.disabled = true;
      sync();
      if (!doneCalled) { doneCalled = true; if (onDone) onDone(sum); }
    });

    sync();
    wrap.appendChild(bal.wrap);
    wrap.appendChild(chipLine);
    wrap.appendChild(btnRow);
    wrap.appendChild(submitBtn);
    return { el: wrap };
  }

  global.CapWeightDraw = {
    fmtVal: fmtVal,
    beakerY: beakerY,
    dialAngle: dialAngle,
    tiltOf: tiltOf,
    pressPlan: pressPlan,
    beaker: beaker,
    twoJars: twoJars,
    cups: cups,
    dial: dial,
    balance: balance,
    balances: balances,
    unitTable: unitTable,
    fillPlay: fillPlay,
    weighPlay: weighPlay
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CapWeightDraw;
})(typeof window !== 'undefined' ? window : globalThis);
