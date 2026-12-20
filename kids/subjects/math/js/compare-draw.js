// 1-1 수학 「비교하기」 그림 부품 (window.CompareDraw) — docs/math_1-1_compare_spec.md §3-1.
// 초안: 안티그래비티 Neon, 검토: Claude
(function (global) {
  'use strict';

  var NS = 'http://www.w3.org/2000/svg';

  // SVG 요소 생성
  function svgEl(tag, attrs, text) {
    var el = document.createElementNS(NS, tag);
    var k;
    if (attrs) {
      for (k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined) {
          el.setAttribute(k, String(attrs[k]));
        }
      }
    }
    if (text !== undefined) el.textContent = String(text);
    return el;
  }

  // HTML 요소 생성
  function hEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text !== undefined) el.textContent = String(text);
    return el;
  }

  // 카드 안쪽 폭 300px 기준 SVG 보드 생성
  function makeBoard(h, cls) {
    var wrap = hEl('div', cls ? 'cp-board ' + cls : 'cp-board');
    var svg = svgEl('svg', { viewBox: '0 0 300 ' + h, class: 'cp-svg', role: 'img' });
    wrap.appendChild(svg);
    return { wrap: wrap, svg: svg };
  }

  // 톤 클래스 반환
  function toneCls(tone) {
    if (tone === 'red' || tone === 'blue' || tone === 'yellow') return 'cp-' + tone;
    return 'cp-blue';
  }

  // 이름표 축약 ('빨간 옷 친구' → '빨간 옷')
  function shortLabel(label) {
    var s = String(label || '');
    return s.replace(/\s*친구$/, '');
  }

  // 색 점 + 이름표 SVG 그룹
  function addDotLabel(parent, x, y, tone, text, anchor) {
    var g = svgEl('g', { class: 'cp-tag' });
    var a = anchor || 'start';
    if (a === 'start') {
      g.appendChild(svgEl('circle', { cx: x + 5, cy: y - 4, r: 4, class: 'cp-dot ' + toneCls(tone) }));
      g.appendChild(svgEl('text', { x: x + 13, y: y, class: 'cp-lbl', 'text-anchor': 'start' }, text));
    } else {
      g.appendChild(svgEl('text', { x: x, y: y, class: 'cp-lbl', 'text-anchor': a }, text));
    }
    parent.appendChild(g);
    return g;
  }

  // 1. 길이 비교: 가로로 놓은 연필/리본 2~3줄
  function lengths(items, opts) {
    var list = Array.isArray(items) ? items : [];
    var offsets = (opts && Array.isArray(opts.offsets)) ? opts.offsets : [];
    var padL = 16;
    var usableW = 268;
    var scale = usableW / 140;
    var rowH = 56;
    var h = 14 + list.length * rowH + 8;
    var b = makeBoard(h, 'cp-lengths');
    var hasOffset = false;
    var groups = [];
    var i;

    for (i = 0; i < list.length; i += 1) {
      if (offsets[i] && offsets[i] > 0) hasOffset = true;
    }

    var guide = svgEl('line', {
      x1: padL, y1: 6, x2: padL, y2: h - 6,
      class: hasOffset ? 'cp-guide-line cp-hidden' : 'cp-guide-line'
    });
    b.svg.appendChild(guide);

    for (i = 0; i < list.length; i += 1) {
      var it = list[i];
      var off = (offsets[i] || 0) * scale;
      var len = Math.max(36, (it.value || 50) * scale);
      var topY = 12 + i * rowH;
      var barY = topY + 18;
      var barH = 22;
      var g = svgEl('g', { class: 'cp-len-item' });
      var tc = toneCls(it.tone);

      addDotLabel(g, padL + 6, topY + 11, it.tone, it.label, 'start');

      if (it.shape === 'pencil') {
        var tipW = 16;
        var eraW = 10;
        var ferW = 4;
        var bodyW = Math.max(12, len - tipW - eraW - ferW);
        g.appendChild(svgEl('rect', { x: padL, y: barY, width: eraW, height: barH, rx: 3, class: 'cp-eraser' }));
        g.appendChild(svgEl('rect', { x: padL + eraW, y: barY, width: ferW, height: barH, class: 'cp-ferrule' }));
        g.appendChild(svgEl('rect', { x: padL + eraW + ferW, y: barY, width: bodyW, height: barH, class: tc }));
        var bx = padL + eraW + ferW + bodyW;
        var midY = barY + barH / 2;
        g.appendChild(svgEl('polygon', {
          points: bx + ',' + barY + ' ' + (bx + tipW) + ',' + midY + ' ' + bx + ',' + (barY + barH),
          class: 'cp-wood'
        }));
        g.appendChild(svgEl('polygon', {
          points: (bx + tipW - 5) + ',' + (midY - 3) + ' ' + (bx + tipW) + ',' + midY + ' ' + (bx + tipW - 5) + ',' + (midY + 3),
          class: 'cp-lead'
        }));
      } else {
        var rx = padL + len;
        var rMid = barY + barH / 2;
        var d = 'M' + padL + ',' + barY +
          ' H' + rx +
          ' L' + (rx - 9) + ',' + rMid +
          ' L' + rx + ',' + (barY + barH) +
          ' H' + padL + ' Z';
        g.appendChild(svgEl('path', { d: d, class: tc }));
        g.appendChild(svgEl('line', {
          x1: padL + 4, y1: rMid, x2: rx - 12, y2: rMid,
          class: 'cp-ribbon-stitch'
        }));
      }

      if (off > 0) g.style.transform = 'translateX(' + off.toFixed(1) + 'px)';
      b.svg.appendChild(g);
      groups.push(g);
    }

    function align() {
      guide.classList.remove('cp-hidden');
      for (var j = 0; j < groups.length; j += 1) {
        groups[j].style.transform = 'translateX(0px)';
      }
    }

    return { el: b.wrap, align: align };
  }

  // 2. 키와 높이: 바닥선 위에 세운 친구 또는 탑 2~3개
  function heights(items, opts) {
    var list = Array.isArray(items) ? items : [];
    var look = (opts && opts.look) || 'tower';
    var groundY = 144;
    var maxH = 114;
    var b = makeBoard(174, 'cp-heights');
    var n = list.length || 1;
    var i;

    b.svg.appendChild(svgEl('line', { x1: 14, y1: groundY, x2: 286, y2: groundY, class: 'cp-ground' }));

    for (i = 0; i < list.length; i += 1) {
      var it = list[i];
      var cx = (300 / (n + 1)) * (i + 1);
      var h = Math.max(36, ((it.value || 50) / 100) * maxH);
      var topY = groundY - h;
      var tc = toneCls(it.tone);

      if (look === 'person') {
        var r = 11;
        var headY = topY + r;
        var legH = Math.max(12, h * 0.28);
        var bodyY = topY + r * 2;
        var bodyH = Math.max(14, h - r * 2 - legH);
        b.svg.appendChild(svgEl('circle', { cx: cx, cy: headY, r: r, class: 'cp-skin' }));
        b.svg.appendChild(svgEl('circle', { cx: cx - 3.5, cy: headY - 1, r: 1.4, class: 'cp-face' }));
        b.svg.appendChild(svgEl('circle', { cx: cx + 3.5, cy: headY - 1, r: 1.4, class: 'cp-face' }));
        b.svg.appendChild(svgEl('rect', { x: cx - 13, y: bodyY, width: 26, height: bodyH, rx: 6, class: tc }));
        b.svg.appendChild(svgEl('rect', { x: cx - 9, y: bodyY + bodyH, width: 6, height: legH, rx: 2, class: 'cp-leg' }));
        b.svg.appendChild(svgEl('rect', { x: cx + 3, y: bodyY + bodyH, width: 6, height: legH, rx: 2, class: 'cp-leg' }));
      } else {
        var tw = 40;
        var tx = cx - tw / 2;
        b.svg.appendChild(svgEl('rect', { x: tx, y: topY, width: tw, height: h, rx: 3, class: tc }));
        for (var sy = groundY - 18; sy > topY + 6; sy -= 18) {
          b.svg.appendChild(svgEl('line', { x1: tx + 1, y1: sy, x2: tx + tw - 1, y2: sy, class: 'cp-block-line' }));
        }
      }

      addDotLabel(b.svg, cx, groundY + 20, it.tone, shortLabel(it.label), 'middle');
    }

    return b.wrap;
  }

  // 3. 무게: 시소 (높이 124, 두 개를 세로로 놓아도 360px 한 화면)
  function seesaw(left, right, opts) {
    var op = opts || {};
    var tilt = op.tilt === 'right' ? 'right' : 'left';
    var deg = tilt === 'left' ? -11 : 11;
    var b = makeBoard(124, 'cp-seesaw');
    var beam = svgEl('g', { class: op.settled ? 'cp-beam is-settled' : 'cp-beam' });

    b.svg.appendChild(svgEl('line', { x1: 20, y1: 100, x2: 280, y2: 100, class: 'cp-ground' }));
    b.svg.appendChild(svgEl('polygon', { points: '150,74 134,100 166,100', class: 'cp-fulcrum' }));

    beam.appendChild(svgEl('rect', { x: 36, y: 70, width: 228, height: 8, rx: 4, class: 'cp-plank' }));
    beam.appendChild(svgEl('circle', { cx: 150, cy: 74, r: 5, class: 'cp-pin' }));

    var lBig = Boolean(left && left.big);
    var rBig = Boolean(right && right.big);
    beam.appendChild(svgEl('text', {
      x: 68, y: lBig ? 54 : 58,
      class: lBig ? 'cp-ss-emoji is-big' : 'cp-ss-emoji',
      'text-anchor': 'middle'
    }, (left && left.emoji) || ''));
    beam.appendChild(svgEl('text', {
      x: 232, y: rBig ? 54 : 58,
      class: rBig ? 'cp-ss-emoji is-big' : 'cp-ss-emoji',
      'text-anchor': 'middle'
    }, (right && right.emoji) || ''));

    if (op.settled) beam.style.transform = 'rotate(' + deg + 'deg)';
    b.svg.appendChild(beam);

    b.svg.appendChild(svgEl('text', { x: 68, y: 117, class: 'cp-lbl', 'text-anchor': 'middle' }, (left && left.label) || ''));
    b.svg.appendChild(svgEl('text', { x: 232, y: 117, class: 'cp-lbl', 'text-anchor': 'middle' }, (right && right.label) || ''));

    function drop() {
      beam.style.transform = 'rotate(' + deg + 'deg)';
    }

    return { el: b.wrap, drop: drop };
  }

  // 4. 넓이: 네모 종이 2~3장 (겹치기 시 왼쪽 위 모서리 맞춤, 작은 종이가 위)
  function papers(items, opts) {
    var list = Array.isArray(items) ? items : [];
    var overlap = Boolean(opts && opts.overlap);
    var n = list.length || 1;
    var gap = 12;
    var sumW = 0;
    var maxItemW = 1;
    var maxItemH = 1;
    var i;

    for (i = 0; i < list.length; i += 1) {
      sumW += list[i].w || 50;
      if ((list[i].w || 50) > maxItemW) maxItemW = list[i].w || 50;
      if ((list[i].h || 50) > maxItemH) maxItemH = list[i].h || 50;
    }

    var scale = Math.min((268 - gap * (n - 1)) / sumW, 108 / maxItemH, 1.35);
    var totalW = sumW * scale + gap * (n - 1);
    var maxDrawW = maxItemW * scale;
    var maxDrawH = maxItemH * scale;
    var startX = (300 - totalW) / 2;
    var stackX = (300 - maxDrawW) / 2;
    var stackY = 14;
    var svgH = Math.ceil(stackY + maxDrawH + 28);
    var b = makeBoard(svgH, 'cp-papers');

    // 나란히 놓일 좌표 계산 후, 큰 종이부터 그려 겹칠 때 작은 종이가 위로 오게 함
    var placed = [];
    var curX = startX;
    for (i = 0; i < list.length; i += 1) {
      var pw = (list[i].w || 50) * scale;
      var ph = (list[i].h || 50) * scale;
      placed.push({ item: list[i], pw: pw, ph: ph, nx: curX, ny: stackY, area: pw * ph });
      curX += pw + gap;
    }

    var drawOrder = placed.slice().sort(function (a, c) { return c.area - a.area; });
    var rects = [];
    for (i = 0; i < drawOrder.length; i += 1) {
      var d = drawOrder[i];
      var g = svgEl('g', { class: 'cp-paper-item' });
      g.appendChild(svgEl('rect', {
        x: stackX, y: stackY, width: d.pw, height: d.ph, rx: 3,
        class: 'cp-paper-rect ' + toneCls(d.item.tone)
      }));
      if (!overlap) {
        g.style.transform = 'translate(' + (d.nx - stackX).toFixed(1) + 'px,' + (d.ny - stackY).toFixed(1) + 'px)';
      }
      b.svg.appendChild(g);
      rects.push(g);
    }

    // 나란히 있을 때 종이 아래 이름표
    var underLabels = svgEl('g', { class: overlap ? 'cp-paper-labels cp-hidden' : 'cp-paper-labels' });
    for (i = 0; i < placed.length; i += 1) {
      var p = placed[i];
      underLabels.appendChild(svgEl('text', {
        x: p.nx + p.pw / 2, y: stackY + maxDrawH + 18,
        class: 'cp-lbl', 'text-anchor': 'middle'
      }, p.item.label));
    }
    b.svg.appendChild(underLabels);

    // 겹친 뒤 한 줄 범례 (색 점 + 이름표)
    var legend = hEl('div', overlap ? 'cp-legend' : 'cp-legend cp-hidden');
    for (i = 0; i < list.length; i += 1) {
      var row = hEl('span', 'cp-legend-item');
      row.appendChild(hEl('span', 'cp-legend-dot ' + toneCls(list[i].tone)));
      row.appendChild(hEl('span', '', list[i].label));
      legend.appendChild(row);
    }
    b.wrap.appendChild(legend);

    function stack() {
      for (var j = 0; j < rects.length; j += 1) {
        rects[j].style.transform = 'translate(0px,0px)';
      }
      underLabels.classList.add('cp-hidden');
      legend.classList.remove('cp-hidden');
    }

    return { el: b.wrap, stack: stack };
  }

  // 5. 넓이(칸 세기): 같은 크기 칸 4열×3행 판 2개
  function cells(items) {
    var list = Array.isArray(items) ? items : [];
    var b = makeBoard(126, 'cp-cells');
    var cell = 24;
    var cols = 4;
    var rows = 3;
    var xs = [34, 170];
    var i, r, c, idx;

    for (i = 0; i < list.length && i < 2; i += 1) {
      var it = list[i];
      var x0 = xs[i];
      var y0 = 14;
      var tc = toneCls(it.tone);
      for (r = 0; r < rows; r += 1) {
        for (c = 0; c < cols; c += 1) {
          idx = r * cols + c;
          b.svg.appendChild(svgEl('rect', {
            x: x0 + c * cell, y: y0 + r * cell, width: cell, height: cell,
            class: idx < (it.n || 0) ? 'cp-cell is-filled ' + tc : 'cp-cell'
          }));
        }
      }
      b.svg.appendChild(svgEl('text', {
        x: x0 + (cols * cell) / 2, y: y0 + rows * cell + 20,
        class: 'cp-lbl', 'text-anchor': 'middle'
      }, it.label));
    }

    return b.wrap;
  }

  // 6. 담을 수 있는 양: 바닥 맞춘 그릇 2~3개
  function vessels(items) {
    var list = Array.isArray(items) ? items : [];
    var n = list.length || 1;
    var groundY = 132;
    var b = makeBoard(162, 'cp-vessels');
    var slotW = 280 / n;
    var maxW = 1;
    var maxH = 1;
    var i;

    for (i = 0; i < list.length; i += 1) {
      if ((list[i].w || 50) > maxW) maxW = list[i].w || 50;
      if ((list[i].h || 50) > maxH) maxH = list[i].h || 50;
    }

    var scale = Math.min((slotW - 22) / maxW, 102 / maxH, 1.2);
    b.svg.appendChild(svgEl('line', { x1: 14, y1: groundY, x2: 286, y2: groundY, class: 'cp-ground' }));

    for (i = 0; i < list.length; i += 1) {
      var it = list[i];
      var cx = 10 + slotW * (i + 0.5);
      var vw = Math.max(24, (it.w || 50) * scale);
      var vh = Math.max(30, (it.h || 50) * scale);
      var vx = cx - vw / 2;
      var vy = groundY - vh;
      var fill = Math.max(0, Math.min(1, Number(it.fill) || 0));
      var tc = toneCls(it.tone);

      if (fill > 0) {
        var wh = fill * (vh - 4);
        var wy = groundY - 2 - wh;
        b.svg.appendChild(svgEl('rect', {
          x: vx + 2, y: wy, width: vw - 4, height: wh, rx: 2, class: 'cp-water'
        }));
        b.svg.appendChild(svgEl('line', {
          x1: vx + 3, y1: wy, x2: vx + vw - 3, y2: wy, class: 'cp-water-top'
        }));
      }

      var pathD = 'M' + vx + ',' + vy +
        ' V' + (groundY - 4) +
        ' Q' + vx + ',' + groundY + ' ' + (vx + 4) + ',' + groundY +
        ' H' + (vx + vw - 4) +
        ' Q' + (vx + vw) + ',' + groundY + ' ' + (vx + vw) + ',' + (groundY - 4) +
        ' V' + vy;
      b.svg.appendChild(svgEl('path', { d: pathD, class: 'cp-vessel cp-stroke-' + (it.tone || 'blue') }));
      b.svg.appendChild(svgEl('rect', { x: vx - 2, y: vy - 3, width: vw + 4, height: 5, rx: 2, class: tc }));
      b.svg.appendChild(svgEl('text', { x: cx, y: groundY + 20, class: 'cp-lbl', 'text-anchor': 'middle' }, it.label));
    }

    return b.wrap;
  }

  global.CompareDraw = {
    lengths: lengths,
    heights: heights,
    seesaw: seesaw,
    papers: papers,
    cells: cells,
    vessels: vessels
  };
})(typeof window !== 'undefined' ? window : globalThis);
