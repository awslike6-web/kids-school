// 초등 3학년 2학기 '4. 분수' 그리기 부품 FracGroupDraw: 묶음 그림·묶기·색칠·분수 막대·길이 띠·수직선 (docs/math_3-2_fraction_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var BOARD_W = 300;
  var BAR_X = 10;
  var BAR_W = 280;
  var BAR_H = 32;
  var BAR_STEP = 40;
  var ANIM_MS = 400;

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

  function svgText(parent, x, y, str, cls, anchor) {
    var t = makeSvg('text', {
      x: x,
      y: y,
      class: cls,
      'text-anchor': anchor || 'middle',
      'dominant-baseline': 'central'
    }, str);
    parent.appendChild(t);
    return t;
  }

  function prefersReducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    try {
      return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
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

  // 순수 함수: 전체 total개를 per개씩 묶은 상자별 개수 배열 (per가 0이면 [total])
  function groupLayout(total, per) {
    var t = Math.max(0, Math.floor(Number(total) || 0));
    var p = Math.max(0, Math.floor(Number(per) || 0));
    if (p <= 0) return [t];
    var out = [];
    var rem = t;
    while (rem > 0) {
      var take = Math.min(p, rem);
      out.push(take);
      rem -= take;
    }
    return out;
  }

  // 순수 함수: total의 약수 중 2~6이고 묶음 수 9 이하인 것 오름차순 최대 4개, answerPer는 늘 포함
  function divisorsFor(total, answerPer) {
    var t = Math.max(1, Math.floor(Number(total) || 0));
    var ans = Math.floor(Number(answerPer) || 0);
    var divs = [];
    for (var d = 2; d <= 6; d += 1) {
      if (t % d === 0 && t / d <= 9) divs.push(d);
    }
    if (ans > 0 && divs.indexOf(ans) === -1) divs.push(ans);
    if (divs.length > 4) {
      divs.sort(function (a, b) {
        var da = Math.abs(a - ans);
        var db = Math.abs(b - ans);
        return da !== db ? da - db : a - b;
      });
      divs = divs.slice(0, 4);
    }
    divs.sort(function (a, b) { return a - b; });
    return divs;
  }

  // 순수 함수: 분모 d, 색칠 n칸, 막대 count개일 때 막대별 색칠 칸 수 배열
  function barCells(d, n, count) {
    var den = Math.max(1, Math.floor(Number(d) || 1));
    var num = Math.max(0, Math.floor(Number(n) || 0));
    var cnt = (count !== undefined && count !== null && Number(count) > 0)
      ? Math.floor(Number(count))
      : Math.max(1, Math.min(3, Math.ceil(num / den) || 1));
    var out = [];
    var rem = num;
    for (var i = 0; i < cnt; i += 1) {
      var take = Math.min(den, rem);
      out.push(take);
      rem -= take;
    }
    return out;
  }

  // 순수 함수: 수직선 x 좌표 (10 ~ 290)
  function lineX(at, d, max) {
    var den = Math.max(1, Number(d) || 1);
    var mx = Math.max(1, Number(max) || 1);
    var pos = Number(at) || 0;
    return BAR_X + (BAR_W * pos) / (den * mx);
  }

  function makeItemNode(shaded, icon) {
    var cls = shaded ? 'fg-item is-on' : 'fg-item';
    if (icon) cls += ' fg-item-icon';
    return makeEl('span', cls, icon ? String(icon) : '');
  }

  // 1) 묶음 그림 (DOM)
  function objects(opts) {
    var o = opts || {};
    var total = Math.max(0, Math.floor(Number(o.total) || 0));
    var per = Math.max(0, Math.floor(Number(o.per) || 0));
    var shaded = Math.max(0, Math.floor(Number(o.shaded) || 0));
    var icon = o.icon ? String(o.icon) : '';

    var wrap = makeEl('div', 'fg-board fg-objects');
    wrap.setAttribute('role', 'img');
    wrap.setAttribute('aria-label', per > 0
      ? ('물건 ' + total + '개를 ' + per + '개씩 묶은 그림')
      : ('흩어진 물건 ' + total + '개 그림'));

    if (per <= 0) {
      var loose = makeEl('div', 'fg-loose');
      for (var i = 0; i < total; i += 1) {
        loose.appendChild(makeItemNode(i < shaded, icon));
      }
      wrap.appendChild(loose);
      return wrap;
    }

    var groups = groupLayout(total, per);
    var idx = 0;
    for (var g = 0; g < groups.length; g += 1) {
      var cnt = groups[g];
      var box = makeEl('div', 'fg-group');
      var boxOn = 0;
      for (var k = 0; k < cnt; k += 1) {
        var on = idx < shaded;
        if (on) boxOn += 1;
        box.appendChild(makeItemNode(on, icon));
        idx += 1;
      }
      if (cnt > 0 && boxOn === cnt) box.classList.add('is-on');
      wrap.appendChild(box);
    }
    return wrap;
  }

  // 2) 똑같이 묶기 놀이 (1관)
  function groupPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var total = Math.max(1, Math.floor(Number(o.total) || 12));
    var groups = Math.max(1, Math.floor(Number(o.groups) || 2));
    var icon = o.icon ? String(o.icon) : '';
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'fg-play fg-group-play');
    var stage = h.el('div', 'fg-stage');
    stage.appendChild(objects({ total: total, per: 0, shaded: 0, icon: icon }));

    var btnRow = h.el('div', 'fg-btn-row');
    var statusEl = h.el('p', 'mx-guide fg-status', '');
    statusEl.hidden = true;

    var locked = false;
    var doneCalled = false;
    var btns = [];
    var choices = divisorsFor(total, Math.round(total / groups));

    function handlePick(per, pickedBtn) {
      if (locked) return;
      var board = objects({ total: total, per: per, shaded: 0, icon: icon });
      if (!prefersReducedMotion()) board.classList.add('fg-fade-in');
      stage.replaceChildren();
      stage.appendChild(board);

      for (var i = 0; i < btns.length; i += 1) {
        var isPicked = btns[i] === pickedBtn;
        btns[i].classList.toggle('is-selected', isPicked);
        btns[i].setAttribute('aria-pressed', isPicked ? 'true' : 'false');
      }

      var made = groupLayout(total, per).length;
      statusEl.textContent = made + '묶음이 됐어요';
      statusEl.hidden = false;

      if (made === groups) {
        locked = true;
        wrap.classList.add('is-locked');
        for (var j = 0; j < btns.length; j += 1) btns[j].disabled = true;
        if (!doneCalled) {
          doneCalled = true;
          if (onDone) onDone(per);
        }
        return;
      }
      if (onWrong) onWrong(per);
    }

    for (var c = 0; c < choices.length; c += 1) {
      (function (per) {
        var b = h.button(per + '개씩', 'mx-btn fg-choice-btn', function () {
          handlePick(per, b);
        });
        b.setAttribute('aria-pressed', 'false');
        btns.push(b);
        btnRow.appendChild(b);
      })(choices[c]);
    }

    wrap.appendChild(stage);
    wrap.appendChild(btnRow);
    wrap.appendChild(statusEl);
    return { el: wrap };
  }

  // 3) 묶음 색칠 놀이 (2관)
  function paintPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var total = Math.max(1, Math.floor(Number(o.total) || 12));
    var per = Math.max(1, Math.floor(Number(o.per) || 3));
    var target = Math.max(1, Math.floor(Number(o.target) || 1));
    var icon = o.icon ? String(o.icon) : '';
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'fg-play fg-paint-play');
    var countEl = h.el('div', 'fg-count', '색칠한 묶음: 0');
    var board = h.el('div', 'fg-board fg-objects');

    var groups = groupLayout(total, per);
    var selected = [];
    var groupBtns = [];
    var locked = false;
    var doneCalled = false;

    function countSelected() {
      var k = 0;
      for (var i = 0; i < selected.length; i += 1) {
        if (selected[i]) k += 1;
      }
      return k;
    }

    function syncGroup(idx) {
      var on = Boolean(selected[idx]);
      var btn = groupBtns[idx];
      btn.classList.toggle('is-on', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      var items = btn.querySelectorAll('.fg-item');
      for (var j = 0; j < items.length; j += 1) {
        items[j].classList.toggle('is-on', on);
      }
      countEl.textContent = '색칠한 묶음: ' + countSelected();
    }

    for (var g = 0; g < groups.length; g += 1) {
      selected.push(false);
      (function (idx, cnt) {
        var btn = makeEl('button', 'fg-group fg-group-btn');
        btn.type = 'button';
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', (idx + 1) + '번째 묶음');
        for (var k = 0; k < cnt; k += 1) {
          btn.appendChild(makeItemNode(false, icon));
        }
        btn.addEventListener('click', function () {
          if (locked) return;
          selected[idx] = !selected[idx];
          syncGroup(idx);
        });
        groupBtns.push(btn);
        board.appendChild(btn);
      })(g, groups[g]);
    }

    var submitBtn = h.button('다 칠했어요', 'mx-btn fg-submit-btn', function () {
      if (locked) return;
      var k = countSelected();
      if (k < target) {
        if (onWrong) onWrong('under');
        return;
      }
      if (k > target) {
        if (onWrong) onWrong('over');
        return;
      }
      locked = true;
      wrap.classList.add('is-locked');
      for (var i = 0; i < groupBtns.length; i += 1) groupBtns[i].disabled = true;
      submitBtn.disabled = true;
      if (!doneCalled) {
        doneCalled = true;
        if (onDone) onDone();
      }
    });

    wrap.appendChild(countEl);
    wrap.appendChild(board);
    wrap.appendChild(submitBtn);
    return { el: wrap };
  }

  // 4) 분수 막대 (SVG, split/merge 연출 지원)
  function bars(opts) {
    var o = opts || {};
    var d = Math.max(1, Math.floor(Number(o.d) || 2));
    var n = Math.max(0, Math.floor(Number(o.n) || 0));
    var cells = barCells(d, n, o.count);
    var cnt = cells.length;
    var solid = Boolean(o.solid);
    var svgH = cnt * BAR_STEP;

    var wrap = makeEl('div', 'fg-board fg-bars');
    var svg = makeSvg('svg', {
      class: 'fg-svg',
      viewBox: '0 0 ' + BOARD_W + ' ' + svgH,
      role: 'img',
      'aria-label': '분수 막대 그림'
    });

    var fullBars = [];
    var timers = [];

    function clearTimers() {
      for (var i = 0; i < timers.length; i += 1) clearTimeout(timers[i]);
      timers = [];
    }

    for (var b = 0; b < cnt; b += 1) {
      var by = b * BAR_STEP + 4;
      var filled = cells[b];
      var isFull = filled >= d;
      var cellW = BAR_W / d;

      svg.appendChild(makeSvg('rect', {
        class: 'fg-bar-bg',
        x: BAR_X,
        y: by,
        width: BAR_W,
        height: BAR_H,
        rx: 6
      }));

      for (var c = 0; c < d; c += 1) {
        svg.appendChild(makeSvg('rect', {
          class: c < filled ? 'fg-cell is-on' : 'fg-cell',
          x: round1(BAR_X + c * cellW),
          y: by,
          width: round1(cellW),
          height: BAR_H
        }));
      }

      var cutsGroup = makeSvg('g', { class: (solid && isFull) ? 'fg-cuts is-hidden' : 'fg-cuts' });
      var cutLines = [];
      for (var k = 1; k < d; k += 1) {
        var lx = round1(BAR_X + k * cellW);
        var line = makeSvg('line', {
          class: 'fg-cut',
          x1: lx,
          y1: by,
          x2: lx,
          y2: by + BAR_H
        });
        cutsGroup.appendChild(line);
        cutLines.push(line);
      }
      svg.appendChild(cutsGroup);

      var numsGroup = makeSvg('g', { class: 'fg-nums is-hidden' });
      var numNodes = [];
      for (var m = 0; m < d; m += 1) {
        var nx = round1(BAR_X + (m + 0.5) * cellW);
        numNodes.push(svgText(numsGroup, nx, by + 16, String(m + 1), 'fg-num'));
      }
      svg.appendChild(numsGroup);

      svg.appendChild(makeSvg('rect', {
        class: 'fg-bar-frame',
        x: BAR_X,
        y: by,
        width: BAR_W,
        height: BAR_H,
        rx: 6
      }));

      var oneGroup = null;
      if (isFull) {
        oneGroup = makeSvg('g', { class: 'fg-one' });
        oneGroup.appendChild(makeSvg('circle', {
          class: 'fg-one-bg',
          cx: BAR_X + BAR_W - 14,
          cy: by + 16,
          r: 10
        }));
        svgText(oneGroup, BAR_X + BAR_W - 14, by + 16, '1', 'fg-one-text');
        svg.appendChild(oneGroup);
        fullBars.push({ cuts: cutsGroup, cutLines: cutLines, nums: numsGroup, numNodes: numNodes, one: oneGroup });
      }
    }

    function split(done) {
      clearTimers();
      var instant = prefersReducedMotion();
      for (var i = 0; i < fullBars.length; i += 1) {
        var fb = fullBars[i];
        fb.one.classList.add('is-hidden');
        fb.cuts.classList.remove('is-hidden');
        fb.nums.classList.remove('is-hidden');
        if (!instant) {
          for (var c = 0; c < fb.cutLines.length; c += 1) {
            fb.cutLines[c].classList.add('is-hidden');
          }
          for (var m = 0; m < fb.numNodes.length; m += 1) {
            fb.numNodes[m].classList.add('is-hidden');
          }
        }
      }
      if (instant) {
        if (typeof done === 'function') done();
        return;
      }
      var steps = Math.max(1, d);
      var gap = Math.floor(320 / steps);
      for (var s = 0; s < steps; s += 1) {
        (function (stepIdx) {
          timers.push(setTimeout(function () {
            for (var j = 0; j < fullBars.length; j += 1) {
              var bar = fullBars[j];
              if (bar.cutLines[stepIdx]) bar.cutLines[stepIdx].classList.remove('is-hidden');
              if (bar.numNodes[stepIdx]) bar.numNodes[stepIdx].classList.remove('is-hidden');
            }
          }, stepIdx * gap));
        })(s);
      }
      timers.push(setTimeout(function () {
        if (typeof done === 'function') done();
      }, ANIM_MS));
    }

    function merge(done) {
      clearTimers();
      for (var i = 0; i < fullBars.length; i += 1) {
        var fb = fullBars[i];
        fb.cuts.classList.add('is-hidden');
        fb.nums.classList.add('is-hidden');
        fb.one.classList.remove('is-hidden');
      }
      if (prefersReducedMotion()) {
        if (typeof done === 'function') done();
        return;
      }
      timers.push(setTimeout(function () {
        if (typeof done === 'function') done();
      }, ANIM_MS));
    }

    wrap.appendChild(svg);
    return { el: wrap, split: split, merge: merge };
  }

  // 5) 막대 색칠 놀이 (3·4관, DOM 그리드)
  function buildPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var d = Math.max(2, Math.min(6, Math.floor(Number(o.d) || 4)));
    var target = Math.max(1, Math.floor(Number(o.target) || 1));
    var count = (o.count !== undefined && o.count !== null && Number(o.count) > 0)
      ? Math.min(3, Math.floor(Number(o.count)))
      : (target <= d ? 2 : Math.min(3, Math.ceil(target / d)));
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'fg-play fg-build-play');
    var countEl = h.el('div', 'fg-count', '색칠한 조각: 0개');
    var board = h.el('div', 'fg-board fg-build-bars');

    var shaded = 0;
    var locked = false;
    var doneCalled = false;
    var cellBtns = [];
    var oneBadges = [];

    function syncCells() {
      for (var i = 0; i < cellBtns.length; i += 1) {
        var on = i < shaded;
        cellBtns[i].classList.toggle('is-on', on);
        cellBtns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      }
      for (var b = 0; b < oneBadges.length; b += 1) {
        oneBadges[b].hidden = shaded < (b + 1) * d;
      }
      countEl.textContent = '색칠한 조각: ' + shaded + '개';
    }

    for (var b = 0; b < count; b += 1) {
      var row = h.el('div', 'fg-bar-row');
      var grid = h.el('div', 'fg-bar-grid fg-cols-' + d);
      for (var c = 0; c < d; c += 1) {
        (function (idx) {
          var btn = makeEl('button', 'fg-bar-cell');
          btn.type = 'button';
          btn.setAttribute('aria-pressed', 'false');
          btn.setAttribute('aria-label', (idx + 1) + '번째 조각');
          btn.addEventListener('click', function () {
            if (locked) return;
            shaded = (idx === 0 && shaded === 1) ? 0 : (idx + 1);
            syncCells();
          });
          cellBtns.push(btn);
          grid.appendChild(btn);
        })(b * d + c);
      }
      var badge = h.el('span', 'fg-one-badge', '1');
      badge.hidden = true;
      badge.setAttribute('aria-hidden', 'true');
      oneBadges.push(badge);
      row.appendChild(grid);
      row.appendChild(badge);
      board.appendChild(row);
    }

    var submitBtn = h.button('다 칠했어요', 'mx-btn fg-submit-btn', function () {
      if (locked) return;
      if (shaded < target) {
        if (onWrong) onWrong('under');
        return;
      }
      if (shaded > target) {
        if (onWrong) onWrong('over');
        return;
      }
      locked = true;
      wrap.classList.add('is-locked');
      for (var i = 0; i < cellBtns.length; i += 1) cellBtns[i].disabled = true;
      submitBtn.disabled = true;
      if (!doneCalled) {
        doneCalled = true;
        if (onDone) onDone();
      }
    });

    wrap.appendChild(countEl);
    wrap.appendChild(board);
    wrap.appendChild(submitBtn);
    return { el: wrap };
  }

  // 6) 길이 띠 (2관, SVG 300×90)
  function lengthStrip(opts) {
    var o = opts || {};
    var total = Math.max(1, Math.floor(Number(o.total) || 12));
    var d = Math.max(1, Math.floor(Number(o.d) || 4));
    var n = Math.max(0, Math.floor(Number(o.n) || 0));

    var wrap = makeEl('div', 'fg-board fg-length');
    var svg = makeSvg('svg', {
      class: 'fg-svg',
      viewBox: '0 0 300 90',
      role: 'img',
      'aria-label': '길이 ' + total + 'cm 띠 그림'
    });

    svg.appendChild(makeSvg('line', { class: 'fg-ruler-line', x1: BAR_X, y1: 34, x2: BAR_X + BAR_W, y2: 34 }));
    for (var cm = 0; cm <= total; cm += 1) {
      var tx = round1(BAR_X + (BAR_W * cm) / total);
      var isEnd = cm === 0 || cm === total;
      svg.appendChild(makeSvg('line', {
        class: isEnd ? 'fg-ruler-tick-major' : 'fg-ruler-tick',
        x1: tx,
        y1: isEnd ? 20 : 26,
        x2: tx,
        y2: 34
      }));
    }
    svgText(svg, BAR_X, 12, '0', 'fg-ruler-num', 'start');
    svgText(svg, BAR_X + BAR_W, 12, String(total), 'fg-ruler-num', 'end');

    var stripY = 48;
    var stripH = 26;
    var cellW = BAR_W / d;
    svg.appendChild(makeSvg('rect', { class: 'fg-bar-bg', x: BAR_X, y: stripY, width: BAR_W, height: stripH, rx: 4 }));
    for (var c = 0; c < d; c += 1) {
      svg.appendChild(makeSvg('rect', {
        class: c < n ? 'fg-cell is-on' : 'fg-cell',
        x: round1(BAR_X + c * cellW),
        y: stripY,
        width: round1(cellW),
        height: stripH
      }));
    }
    for (var k = 1; k < d; k += 1) {
      var cx = round1(BAR_X + k * cellW);
      svg.appendChild(makeSvg('line', { class: 'fg-cut', x1: cx, y1: stripY, x2: cx, y2: stripY + stripH }));
    }
    svg.appendChild(makeSvg('rect', { class: 'fg-bar-frame', x: BAR_X, y: stripY, width: BAR_W, height: stripH, rx: 4 }));

    wrap.appendChild(svg);
    return wrap;
  }

  function parseFracText(text) {
    var s = String(text === undefined || text === null ? '' : text).trim();
    var m = /^(\d+)[와과]\s*(\d+)\/(\d+)$/.exec(s);
    if (m) return { w: m[1], n: m[2], d: m[3] };
    var f = /^(\d+)\/(\d+)$/.exec(s);
    if (f) return { w: '', n: f[1], d: f[2] };
    return { raw: s };
  }

  // 7) 수직선 (6관 해설, SVG 300×120)
  function numberLine(opts) {
    var o = opts || {};
    var d = Math.max(1, Math.floor(Number(o.d) || 4));
    var max = Math.max(1, Math.floor(Number(o.max) || 2));
    var marks = Array.isArray(o.marks) ? o.marks : [];

    var wrap = makeEl('div', 'fg-board fg-number-line');
    var svg = makeSvg('svg', {
      class: 'fg-svg',
      viewBox: '0 0 300 140',
      role: 'img',
      'aria-label': '분수 수직선'
    });

    svg.appendChild(makeSvg('line', { class: 'fg-nl-axis', x1: BAR_X, y1: 112, x2: BAR_X + BAR_W, y2: 112 }));
    var totalTicks = d * max;
    for (var t = 0; t <= totalTicks; t += 1) {
      var tx = round1(lineX(t, d, max));
      var isWhole = t % d === 0;
      svg.appendChild(makeSvg('line', {
        class: isWhole ? 'fg-nl-major' : 'fg-nl-minor',
        x1: tx,
        y1: isWhole ? 104 : 108,
        x2: tx,
        y2: isWhole ? 120 : 116
      }));
      if (isWhole) svgText(svg, tx, 132, String(t / d), 'fg-nl-whole');
    }

    for (var i = 0; i < marks.length; i += 1) {
      var mk = marks[i] || {};
      var mx = round1(lineX(mk.at, d, max));
      var tone = mk.tone ? String(mk.tone) : ['a', 'b', 'c'][i % 3];
      var tier = i % 3;
      var cy = 80 - tier * 32;
      var g = makeSvg('g', { class: 'fg-mark fg-mark-' + tone });

      g.appendChild(makeSvg('polygon', {
        class: 'fg-mark-arrow',
        points: round1(mx - 5) + ',99 ' + round1(mx + 5) + ',99 ' + mx + ',106'
      }));
      if (tier > 0) {
        g.appendChild(makeSvg('line', {
          class: 'fg-mark-stem',
          x1: mx,
          y1: cy + 16,
          x2: mx,
          y2: 99
        }));
      }

      var parsed = parseFracText(mk.text);
      var lx = Math.max(parsed.w ? 30 : 20, Math.min(282, mx));
      if (parsed.raw !== undefined) {
        svgText(g, lx, cy, parsed.raw, 'fg-mark-text');
      } else {
        var fx = parsed.w ? round1(lx + 6) : lx;
        if (parsed.w) svgText(g, round1(lx - 11), cy, parsed.w, 'fg-mark-whole');
        svgText(g, fx, cy - 8, parsed.n, 'fg-mark-text');
        g.appendChild(makeSvg('line', {
          class: 'fg-mark-bar',
          x1: round1(fx - 9),
          y1: cy,
          x2: round1(fx + 9),
          y2: cy
        }));
        svgText(g, fx, cy + 9, parsed.d, 'fg-mark-text');
      }
      svg.appendChild(g);
    }

    wrap.appendChild(svg);
    return wrap;
  }

  global.FracGroupDraw = {
    groupLayout: groupLayout,
    divisorsFor: divisorsFor,
    barCells: barCells,
    lineX: lineX,
    objects: objects,
    groupPlay: groupPlay,
    paintPlay: paintPlay,
    bars: bars,
    buildPlay: buildPlay,
    lengthStrip: lengthStrip,
    numberLine: numberLine
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FracGroupDraw;
})(typeof window !== 'undefined' ? window : globalThis);
