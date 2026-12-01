// 초등 2학년 1학기 '6. 곱셈' 그리기 부품 MulGroupDraw: 묶음 눌러 세기·뛰어 세기 수직선·몇 배 막대·사탕 봉지 (docs/math_2-1_mul_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var BOARD_W = 300;
  var LINE_X0 = 22;
  var LINE_W = 256;
  var LINE_Y = 70;
  var ARCH_BASE_Y = 66;
  var ARCH_H = 22;
  var BAR_X = 10;
  var BAR_MAX_W = 280;

  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    try {
      return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function round1(v) {
    return Math.round(Number(v) * 10) / 10;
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
      var keys = Object.keys(attrs);
      for (var i = 0; i < keys.length; i += 1) {
        var k = keys[i];
        var v = attrs[k];
        if (v !== undefined && v !== null && v !== '') {
          node.setAttribute(k, String(v));
        }
      }
    }
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgText(parent, x, y, str, cls, anchor) {
    var node = makeSvg('text', {
      x: round1(x),
      y: round1(y),
      'class': cls,
      'text-anchor': anchor || 'middle',
      'dominant-baseline': 'central'
    }, str);
    parent.appendChild(node);
    return node;
  }

  function playTapSound() {
    var sq = global.MathSquishy;
    if (!sq) return;
    try {
      if (typeof sq.tap === 'function') sq.tap();
      else if (typeof sq.pop === 'function') sq.pop();
      else if (typeof sq.play === 'function') sq.play('tap');
    } catch (e) {
      // 효과음 모듈이 없거나 실패하면 조용히 넘김
    }
  }

  // 순수 함수: 수직선 최댓값 (5의 배수로 올림, 최소 10, DOM 없음)
  function hopMax(per, hops) {
    var p = Math.max(1, Math.floor(Number(per) || 0));
    var h = Math.max(1, Math.floor(Number(hops) || 0));
    var up = Math.ceil((p * h) / 5) * 5;
    return Math.max(10, up);
  }

  // 순수 함수: 수직선 x 좌표 (22 ~ 278, DOM 없음)
  function hopX(v, max) {
    var m = Math.max(1, Number(max) || 10);
    var val = Number(v) || 0;
    return LINE_X0 + (val / m) * LINE_W;
  }

  // 순수 함수: 몇 배 막대 한 칸 크기 (최대 32, 전체 280 안, DOM 없음)
  function cellSize(base, times) {
    var b = Math.max(1, Math.floor(Number(base) || 1));
    var t = Math.max(1, Math.floor(Number(times) || 1));
    return Math.min(32, Math.floor(BAR_MAX_W / (b * t)));
  }

  // 순수 함수: 뛰어 세기 수열 [per, 2per, ..., n*per] (DOM 없음)
  function skipSeq(per, n) {
    var p = Math.max(0, Math.floor(Number(per) || 0));
    var cnt = Math.max(0, Math.floor(Number(n) || 0));
    var out = [];
    for (var i = 1; i <= cnt; i += 1) {
      out.push(p * i);
    }
    return out;
  }

  function groupCounts(total, per) {
    var out = [];
    var rem = total;
    while (rem > 0) {
      var take = Math.min(per, rem);
      out.push(take);
      rem -= take;
    }
    return out;
  }

  // 1) 묶음 눌러 세기 놀이 (1관)
  function countPlay(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : (ui || {});
    var per = Math.max(1, Math.floor(Number(o.per) || 3));
    var total = Math.max(per, Math.floor(Number(o.total) || per * 3));
    var icon = o.icon ? String(o.icon) : '';
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;

    var counts = groupCounts(total, per);
    var clicked = [];
    var btnNodes = [];
    var seqParts = [];
    var clickedCount = 0;
    var runningTotal = 0;
    var lastBadge = null;
    var locked = false;
    var doneCalled = false;
    var revealed = false;

    var wrap = makeEl('div', 'mg-play mg-count-play');
    var nowEl = makeEl('div', 'mg-count-now', '지금까지: 0');
    nowEl.setAttribute('aria-live', 'polite');

    var grid = makeEl('div', 'mg-count-grid');

    function lockAll() {
      locked = true;
      wrap.classList.add('is-locked');
      for (var i = 0; i < btnNodes.length; i += 1) {
        btnNodes[i].disabled = true;
      }
    }

    function onGroupClick(idx, btn, badge) {
      if (locked || doneCalled || clicked[idx]) return;
      clicked[idx] = true;
      clickedCount += 1;
      runningTotal += counts[idx];

      btn.classList.add('is-on');
      btn.setAttribute('aria-pressed', 'true');
      playTapSound();

      var isLast = clickedCount === counts.length;
      if (isLast) {
        badge.textContent = '?';
        badge.classList.add('is-mystery');
        badge.hidden = false;
        if (!reducedMotion()) badge.classList.add('mg-pop');
        lastBadge = badge;
        seqParts.push('?');
        nowEl.textContent = seqParts.join(', ');
        lockAll();
        if (!doneCalled) {
          doneCalled = true;
          if (onDone) onDone(total);
        }
        return;
      }

      badge.textContent = String(runningTotal);
      badge.hidden = false;
      if (!reducedMotion()) badge.classList.add('mg-pop');
      seqParts.push(String(runningTotal));
      nowEl.textContent = seqParts.join(', ');
    }

    for (var g = 0; g < counts.length; g += 1) {
      clicked.push(false);
      (function (idx, cnt) {
        var btn = makeEl('button', 'mg-group-btn');
        btn.type = 'button';
        btn.setAttribute('aria-pressed', 'false');
        btn.setAttribute('aria-label', (idx + 1) + '번째 묶음, ' + cnt + '개');

        var badge = makeEl('span', 'mg-group-badge', '');
        badge.hidden = true;
        badge.setAttribute('aria-hidden', 'true');

        var itemsBox = makeEl('span', 'mg-group-items');
        for (var k = 0; k < cnt; k += 1) {
          var itemCls = icon ? 'mg-item mg-item-icon' : 'mg-item mg-item-dot';
          var item = makeEl('span', itemCls, icon || '');
          item.setAttribute('aria-hidden', 'true');
          itemsBox.appendChild(item);
        }

        btn.appendChild(badge);
        btn.appendChild(itemsBox);
        btn.addEventListener('click', function () {
          onGroupClick(idx, btn, badge);
        });

        btnNodes.push(btn);
        grid.appendChild(btn);
      })(g, counts[g]);
    }

    function reveal() {
      if (revealed) return;
      revealed = true;
      if (lastBadge) {
        lastBadge.textContent = String(total);
        lastBadge.classList.remove('is-mystery');
        lastBadge.classList.add('is-revealed');
        if (!reducedMotion()) lastBadge.classList.add('mg-pop');
      }
      if (seqParts.length > 0 && seqParts[seqParts.length - 1] === '?') {
        seqParts[seqParts.length - 1] = String(total);
        nowEl.textContent = seqParts.join(', ');
      } else if (seqParts.length === 0) {
        nowEl.textContent = String(total);
      }
    }

    wrap.appendChild(nowEl);
    wrap.appendChild(grid);
    return { el: wrap, reveal: reveal };
  }

  // 2) 뛰어 세기 수직선 (SVG 300×110)
  function hopLine(opts) {
    var o = opts || {};
    var per = Math.max(1, Math.floor(Number(o.per) || 2));
    var hops = Math.max(1, Math.floor(Number(o.hops) || 3));
    var maxVal = (o.max !== undefined && o.max !== null && Number(o.max) > 0)
      ? Math.floor(Number(o.max))
      : hopMax(per, hops);
    var showLast = o.showLast !== false;

    var svg = makeSvg('svg', {
      'class': 'mg-svg mg-hop-line',
      viewBox: '0 0 ' + BOARD_W + ' 110',
      role: 'img',
      'aria-label': per + '씩 ' + hops + '번 뛰어 세는 수직선'
    });

    svg.appendChild(makeSvg('line', {
      'class': 'mg-axis',
      x1: LINE_X0,
      y1: LINE_Y,
      x2: LINE_X0 + LINE_W,
      y2: LINE_Y
    }));

    for (var v = 0; v <= maxVal; v += 1) {
      var tx = round1(hopX(v, maxVal));
      var isMajor = v % 5 === 0;
      svg.appendChild(makeSvg('line', {
        'class': isMajor ? 'mg-tick mg-tick-major' : 'mg-tick',
        x1: tx,
        y1: isMajor ? 61 : 65,
        x2: tx,
        y2: isMajor ? 79 : 75
      }));
    }

    svgText(svg, hopX(0, maxVal), 95, '0', 'mg-line-num');

    var ctrlY = ARCH_BASE_Y - ARCH_H * 2;
    for (var k = 0; k < hops; k += 1) {
      var fromV = k * per;
      var toV = (k + 1) * per;
      if (toV > maxVal) break;

      var x1 = hopX(fromV, maxVal);
      var x2 = hopX(toV, maxVal);
      var w = x2 - x1;
      var mx = (x1 + x2) / 2;

      var d = 'M ' + round1(x1) + ' ' + ARCH_BASE_Y +
        ' Q ' + round1(mx) + ' ' + ctrlY + ' ' + round1(x2) + ' ' + ARCH_BASE_Y;
      svg.appendChild(makeSvg('path', { 'class': 'mg-hop-arc', d: d }));

      var arrowD = 'M ' + round1(x2 - 5) + ' ' + (ARCH_BASE_Y - 5) +
        ' L ' + round1(x2) + ' ' + ARCH_BASE_Y +
        ' L ' + round1(x2 + 1) + ' ' + (ARCH_BASE_Y - 6);
      svg.appendChild(makeSvg('path', { 'class': 'mg-hop-arrow', d: arrowD }));

      if (w >= 28) {
        svgText(svg, mx, 28, '+' + per, 'mg-hop-label');
      }

      var isLast = k === hops - 1;
      svg.appendChild(makeSvg('circle', {
        'class': (isLast && !showLast) ? 'mg-hop-dot mg-hop-dot-last' : 'mg-hop-dot',
        cx: round1(x2),
        cy: LINE_Y,
        r: 3.5
      }));

      var numText = (isLast && !showLast) ? '?' : String(toV);
      var numCls = (isLast && !showLast) ? 'mg-line-num mg-line-mystery' : 'mg-line-num';
      svgText(svg, x2, 95, numText, numCls);
    }

    return svg;
  }

  // 3) 몇 배 막대 (SVG, 300 폭 안)
  function timesBars(opts) {
    var o = opts || {};
    var base = Math.max(1, Math.floor(Number(o.base) || 2));
    var times = Math.max(1, Math.floor(Number(o.times) || 2));
    var total = base * times;
    var cell = cellSize(base, times);

    var row1LabelY = 16;
    var row1BarY = 28;
    var row2LabelY = row1BarY + cell + 22;
    var row2BarY = row2LabelY + 12;
    var svgH = row2BarY + cell + 12;

    var svg = makeSvg('svg', {
      'class': 'mg-svg mg-times-bars',
      viewBox: '0 0 ' + BOARD_W + ' ' + svgH,
      role: 'img',
      'aria-label': '빨간 막대 ' + base + '칸과 파란 막대 ' + total + '칸 비교 그림'
    });

    svg.appendChild(makeSvg('circle', { 'class': 'mg-dot-red', cx: 15, cy: row1LabelY, r: 5 }));
    svgText(svg, 25, row1LabelY, '빨간 막대', 'mg-bar-label', 'start');

    for (var i = 0; i < base; i += 1) {
      svg.appendChild(makeSvg('rect', {
        'class': 'mg-bar-cell mg-bar-red',
        x: BAR_X + i * cell,
        y: row1BarY,
        width: cell,
        height: cell
      }));
    }
    svg.appendChild(makeSvg('rect', {
      'class': 'mg-bar-frame mg-bar-frame-red',
      x: BAR_X,
      y: row1BarY,
      width: base * cell,
      height: cell,
      rx: 4
    }));

    svg.appendChild(makeSvg('circle', { 'class': 'mg-dot-blue', cx: 15, cy: row2LabelY, r: 5 }));
    svgText(svg, 25, row2LabelY, '파란 막대', 'mg-bar-label', 'start');

    for (var j = 0; j < total; j += 1) {
      svg.appendChild(makeSvg('rect', {
        'class': 'mg-bar-cell mg-bar-blue',
        x: BAR_X + j * cell,
        y: row2BarY,
        width: cell,
        height: cell
      }));
    }
    svg.appendChild(makeSvg('rect', {
      'class': 'mg-bar-frame mg-bar-frame-blue',
      x: BAR_X,
      y: row2BarY,
      width: total * cell,
      height: cell,
      rx: 4
    }));

    for (var g = 1; g < times; g += 1) {
      var gx = BAR_X + g * base * cell;
      svg.appendChild(makeSvg('line', {
        'class': 'mg-bar-group-sep',
        x1: gx,
        y1: row2BarY,
        x2: gx,
        y2: row2BarY + cell
      }));
    }

    return svg;
  }

  // 4) 사탕 봉지 놀이 판 (5관)
  function bagPlay(opts) {
    var o = opts || {};
    var per = Math.max(1, Math.floor(Number(o.per) || 3));
    var max = Math.max(1, Math.floor(Number(o.max) || 6));
    var icon = o.icon ? String(o.icon) : '🍬';

    var count = 0;
    var wrap = makeEl('div', 'mg-play mg-bag-play');
    var titleEl = makeEl('div', 'mg-bag-title', per + '개씩 0봉지');
    titleEl.setAttribute('aria-live', 'polite');

    var seqEl = makeEl('div', 'mg-bag-seq', '');
    seqEl.hidden = true;

    var emptyEl = makeEl('div', 'mg-bag-empty', '빈 바구니');
    var gridEl = makeEl('div', 'mg-bag-grid');
    gridEl.hidden = true;

    function makeBag(idx, isNew) {
      var cls = (isNew && !reducedMotion()) ? 'mg-bag mg-pop' : 'mg-bag';
      var bag = makeEl('div', cls);
      bag.setAttribute('aria-label', (idx + 1) + '번째 봉지, ' + per + '개');
      for (var i = 0; i < per; i += 1) {
        var item = makeEl('span', 'mg-bag-item', icon);
        item.setAttribute('aria-hidden', 'true');
        bag.appendChild(item);
      }
      return bag;
    }

    function syncText() {
      titleEl.textContent = per + '개씩 ' + count + '봉지';
      seqEl.textContent = count > 0 ? skipSeq(per, count).join(', ') : '';
      emptyEl.hidden = count > 0;
      gridEl.hidden = count === 0;
    }

    function set(n) {
      var next = Math.max(0, Math.min(max, Math.floor(Number(n) || 0)));
      var prev = count;
      if (next > prev) {
        for (var i = prev; i < next; i += 1) {
          gridEl.appendChild(makeBag(i, true));
        }
      } else if (next < prev) {
        while (gridEl.children.length > next) {
          gridEl.removeChild(gridEl.lastChild);
        }
      }
      count = next;
      syncText();
      return count;
    }

    function get() {
      return count;
    }

    function showSeq(bool) {
      var show = Boolean(bool);
      seqEl.hidden = !show;
      if (show) {
        seqEl.textContent = count > 0 ? skipSeq(per, count).join(', ') : '';
      }
    }

    wrap.appendChild(titleEl);
    wrap.appendChild(seqEl);
    wrap.appendChild(emptyEl);
    wrap.appendChild(gridEl);

    return {
      el: wrap,
      set: set,
      get: get,
      showSeq: showSeq
    };
  }

  global.MulGroupDraw = {
    hopMax: hopMax,
    hopX: hopX,
    cellSize: cellSize,
    skipSeq: skipSeq,
    countPlay: countPlay,
    hopLine: hopLine,
    timesBars: timesBars,
    bagPlay: bagPlay
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.MulGroupDraw;
})(typeof window !== 'undefined' ? window : globalThis);
