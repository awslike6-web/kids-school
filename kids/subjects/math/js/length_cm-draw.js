// 초등 2학년 1학기 '4. 길이 재기' 그리기 부품 CmRulerDraw: cm 자·단위 늘어놓기·뼘·모눈 비교·애벌레 놀이 (docs/math_2-1_length_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var SVG_W = 300;
  var MARGIN_X = 8;
  var BODY_PAD = 10;
  var X0 = MARGIN_X + BODY_PAD;
  var SLIDE_MS = 600;
  var ARCH_H = 28;

  var ITEMS = {
    pencil: 'pencil',
    crayon: 'crayon',
    straw: 'straw',
    ribbon: 'ribbon',
    stick: 'stick'
  };

  function clamp(n, lo, hi) {
    var v = Number(n);
    if (isNaN(v)) v = lo;
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
  }

  function round1(v) {
    return Math.round(Number(v) * 10) / 10;
  }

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

  // 순수 함수: 1cm당 SVG px (DOM 없음)
  function cmPx(max) {
    var m = Number(max);
    if (!m || m <= 0 || isNaN(m)) m = 10;
    return Math.floor(264 / m);
  }

  // 순수 함수: 눈금 사이 끝값의 가까운 정수 cm (DOM 없음)
  function aboutCm(end) {
    return Math.round(Number(end) || 0);
  }

  // 순수 함수: 깃발 줄 번호(top은 0, bottom은 at 순으로 1cm 이웃이면 0/1 엇갈림, DOM 없음)
  function pinRows(pins) {
    if (!Array.isArray(pins) || pins.length === 0) return [];
    var rows = [];
    var bottoms = [];
    for (var i = 0; i < pins.length; i += 1) {
      rows.push(0);
      var p = pins[i] || {};
      if (p.side !== 'top') {
        bottoms.push({ idx: i, at: Number(p.at) || 0 });
      }
    }
    bottoms.sort(function (a, b) {
      if (a.at !== b.at) return a.at - b.at;
      return a.idx - b.idx;
    });
    var cur = 0;
    for (var j = 0; j < bottoms.length; j += 1) {
      if (j === 0) {
        cur = 0;
      } else if (bottoms[j].at - bottoms[j - 1].at <= 1) {
        cur = cur === 0 ? 1 : 0;
      } else {
        cur = 0;
      }
      rows[bottoms[j].idx] = cur;
    }
    return rows;
  }

  // 공통: cm 자 몸통 + 1cm 눈금 + 숫자
  function appendRulerBase(svg, max, rulerY, rulerH) {
    var step = cmPx(max);
    var bodyW = BODY_PAD + max * step + BODY_PAD;
    var g = makeSvg('g', { 'class': 'lc-ruler-base' });
    g.appendChild(makeSvg('rect', {
      x: MARGIN_X,
      y: rulerY,
      width: bodyW,
      height: rulerH,
      rx: 5,
      'class': 'lc-ruler-body'
    }));
    for (var c = 0; c <= max; c += 1) {
      var tx = round1(X0 + c * step);
      var isMajor = c % 5 === 0;
      var tickH = isMajor ? 18 : 12;
      g.appendChild(makeSvg('line', {
        x1: tx,
        y1: rulerY,
        x2: tx,
        y2: rulerY + tickH,
        'class': isMajor ? 'lc-tick lc-tick-major' : 'lc-tick'
      }));
      g.appendChild(makeSvg('text', {
        x: tx,
        y: rulerY + rulerH - 9,
        'class': 'lc-num'
      }, String(c)));
    }
    svg.appendChild(g);
  }

  // 공통: 물건 막대 (pencil은 오른쪽 끝 뾰족)
  function appendObject(parent, x1, x2, y, h, item, extraCls) {
    var key = ITEMS[item] ? ITEMS[item] : 'pencil';
    var left = round1(Math.min(x1, x2));
    var right = round1(Math.max(x1, x2));
    var w = round1(Math.max(6, right - left));
    var isGhost = extraCls && extraCls.indexOf('lc-ghost') >= 0;
    var cls = 'lc-obj lc-item-' + key + (extraCls ? ' ' + extraCls : '');
    var g = makeSvg('g', { 'class': cls });

    if (key === 'pencil') {
      var tip = round1(Math.min(14, w * 0.28));
      var bodyRight = round1(right - tip);
      var midY = round1(y + h / 2);
      var pts = left + ',' + y + ' ' + bodyRight + ',' + y + ' ' +
        right + ',' + midY + ' ' + bodyRight + ',' + (y + h) + ' ' + left + ',' + (y + h);
      g.appendChild(makeSvg('polygon', { points: pts, 'class': 'lc-obj-shape' }));
      if (!isGhost && w > 24) {
        var woodPts = bodyRight + ',' + y + ' ' + right + ',' + midY + ' ' + bodyRight + ',' + (y + h);
        g.appendChild(makeSvg('polygon', { points: woodPts, 'class': 'lc-pencil-tip' }));
        var leadX = round1(right - tip * 0.36);
        var leadPts = leadX + ',' + round1(midY - h * 0.18) + ' ' + right + ',' + midY + ' ' +
          leadX + ',' + round1(midY + h * 0.18);
        g.appendChild(makeSvg('polygon', { points: leadPts, 'class': 'lc-pencil-lead' }));
        g.appendChild(makeSvg('line', {
          x1: round1(left + 7),
          y1: y,
          x2: round1(left + 7),
          y2: y + h,
          'class': 'lc-detail-line'
        }));
      }
    } else {
      g.appendChild(makeSvg('rect', {
        x: left,
        y: y,
        width: w,
        height: h,
        rx: key === 'ribbon' ? 2 : 5,
        'class': 'lc-obj-shape'
      }));
      if (!isGhost && key === 'crayon' && w > 28) {
        g.appendChild(makeSvg('line', {
          x1: round1(left + 9),
          y1: y,
          x2: round1(left + 9),
          y2: y + h,
          'class': 'lc-detail-line'
        }));
        g.appendChild(makeSvg('line', {
          x1: round1(right - 9),
          y1: y,
          x2: round1(right - 9),
          y2: y + h,
          'class': 'lc-detail-line'
        }));
      }
    }

    parent.appendChild(g);
    return g;
  }

  function appendGuide(parent, x, y1, y2, cls) {
    parent.appendChild(makeSvg('line', {
      x1: round1(x),
      y1: round1(y1),
      x2: round1(x),
      y2: round1(y2),
      'class': cls || 'lc-guide'
    }));
  }

  // 1) cm 자 (물건·어림 깃발·0에 맞춰 밀기)
  function ruler(opts) {
    var o = opts || {};
    var max = o.max > 0 ? Math.floor(Number(o.max)) : 10;
    var step = cmPx(max);
    var hasPins = Array.isArray(o.pins) && o.pins.length > 0;
    var svgH = hasPins ? 160 : 126;
    var rulerY = hasPins ? 48 : 62;
    var rulerH = hasPins ? 46 : 48;
    var objY = hasPins ? 18 : 24;
    var objH = hasPins ? 18 : 22;

    var wrap = makeEl('div', hasPins ? 'lc-box lc-ruler-box has-pins' : 'lc-box lc-ruler-box');
    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + SVG_W + ' ' + svgH,
      'class': 'lc-svg',
      role: 'img',
      'aria-label': o.ariaLabel || ('0부터 ' + max + 'cm 자')
    });

    appendRulerBase(svg, max, rulerY, rulerH);

    var ghostGrp = null;
    var slideGrp = null;
    var slideDx = 0;

    if (o.obj) {
      var st = clamp(o.obj.start, 0, max);
      var en = clamp(o.obj.end, 0, max);
      var xStart = round1(X0 + st * step);
      var xEnd = round1(X0 + en * step);
      slideDx = round1(st * step);

      if (o.slide) {
        ghostGrp = makeSvg('g', { 'class': 'lc-ghost-grp' });
        appendObject(ghostGrp, xStart, xEnd, objY, objH, o.obj.item, 'lc-ghost');
        appendGuide(ghostGrp, xEnd, objY + objH, rulerY, 'lc-guide lc-ghost-guide');
        svg.appendChild(ghostGrp);
      }

      slideGrp = makeSvg('g', { 'class': 'lc-slide-grp', transform: 'translate(0 0)' });
      appendGuide(slideGrp, xStart, objY + objH, rulerY, 'lc-guide');
      appendGuide(slideGrp, xEnd, objY + objH, rulerY, 'lc-guide');
      appendObject(slideGrp, xStart, xEnd, objY, objH, o.obj.item, '');
      svg.appendChild(slideGrp);
    }

    if (hasPins) {
      var rows = pinRows(o.pins);
      for (var i = 0; i < o.pins.length; i += 1) {
        var pin = o.pins[i] || {};
        var px = round1(X0 + clamp(pin.at, 0, max) * step);
        var pillX = round1(clamp(px, 16, SVG_W - 16));
        var extra = pin.cls ? ' ' + pin.cls : '';

        if (pin.side === 'top') {
          var tg = makeSvg('g', { 'class': 'lc-pin lc-pin-top' + extra });
          tg.appendChild(makeSvg('line', {
            x1: px,
            y1: 32,
            x2: px,
            y2: rulerY,
            'class': 'lc-pin-stem'
          }));
          tg.appendChild(makeSvg('rect', {
            x: round1(pillX - 15),
            y: 6,
            width: 30,
            height: 26,
            rx: 13,
            'class': 'lc-pin-pill'
          }));
          tg.appendChild(makeSvg('text', {
            x: pillX,
            y: 24,
            'class': 'lc-pin-text'
          }, pin.label || '⭐'));
          svg.appendChild(tg);
        } else {
          var rowY = rows[i] === 1 ? 130 : 102;
          var bg = makeSvg('g', { 'class': 'lc-pin lc-pin-bot' + extra });
          bg.appendChild(makeSvg('line', {
            x1: px,
            y1: rulerY + rulerH,
            x2: px,
            y2: rowY,
            'class': 'lc-pin-stem'
          }));
          bg.appendChild(makeSvg('rect', {
            x: round1(pillX - 15),
            y: rowY,
            width: 30,
            height: 24,
            rx: 12,
            'class': 'lc-pin-pill'
          }));
          bg.appendChild(makeSvg('text', {
            x: pillX,
            y: rowY + 17,
            'class': 'lc-pin-text'
          }, pin.label || ''));
          svg.appendChild(bg);
        }
      }
    }

    wrap.appendChild(svg);

    var slid = false;
    var doneCalled = false;

    function slideToZero(onDone) {
      if (slid) return;
      slid = true;
      var cb = typeof onDone === 'function' ? onDone : null;

      function finish() {
        if (doneCalled) return;
        doneCalled = true;
        wrap.classList.add('is-slid');
        if (cb) cb();
      }

      if (!slideGrp || !o.slide) {
        finish();
        return;
      }
      if (ghostGrp) ghostGrp.classList.add('is-shown');
      if (reducedMotion() || slideDx === 0) {
        slideGrp.setAttribute('transform', 'translate(' + round1(-slideDx) + ' 0)');
        finish();
        return;
      }
      slideGrp.classList.add('is-sliding');
      slideGrp.setAttribute('transform', 'translate(' + round1(-slideDx) + ' 0)');
      setTimeout(finish, SLIDE_MS);
    }

    return {
      el: wrap,
      slideToZero: slideToZero
    };
  }

  // 2) 단위로 재기 (물건 아래 clip·eraser·cube·cm 칸 빈틈없이)
  function units(opts) {
    var o = opts || {};
    var count = Math.max(1, Math.round(Number(o.count) || 1));
    var unitType = o.unit || 'clip';
    var ratio = o.len ? clamp(o.len, 3, 10) / 10 : clamp(count, 3, 10) / 10;
    var barW = round1(clamp(92 + ratio * 180, 150, 272));
    var startX = round1((SVG_W - barW) / 2);
    var unitW = barW / count;

    var wrap = makeEl('div', 'lc-box lc-units-box');
    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + SVG_W + ' 108',
      'class': 'lc-svg',
      role: 'img',
      'aria-label': o.ariaLabel || '단위로 길이 재기'
    });

    var objItem = o.item || (unitType === 'cm' ? 'ribbon' : 'pencil');
    appendGuide(svg, startX, 40, 56, 'lc-guide');
    appendGuide(svg, startX + barW, 40, 56, 'lc-guide');
    appendObject(svg, startX, startX + barW, 18, 22, objItem, '');

    var rowY = 56;
    var rowH = 28;
    for (var i = 0; i < count; i += 1) {
      var ux = round1(startX + i * unitW);
      var nextX = round1(startX + (i + 1) * unitW);
      var uw = round1(Math.max(4, nextX - ux));
      var g = makeSvg('g', { 'class': 'lc-unit lc-unit-' + unitType });

      if (unitType === 'clip') {
        g.appendChild(makeSvg('rect', {
          x: ux,
          y: rowY + 4,
          width: uw,
          height: rowH - 8,
          rx: 9,
          'class': 'lc-unit-shape'
        }));
        if (uw > 12) {
          g.appendChild(makeSvg('rect', {
            x: round1(ux + 4),
            y: rowY + 8,
            width: round1(uw - 8),
            height: rowH - 16,
            rx: 5,
            'class': 'lc-unit-clip-in'
          }));
        }
      } else if (unitType === 'eraser') {
        g.appendChild(makeSvg('rect', {
          x: ux,
          y: rowY + 2,
          width: uw,
          height: rowH - 4,
          rx: 3,
          'class': 'lc-unit-shape'
        }));
        // 띠(종이 싸개)는 지우개 안쪽 가운데에 작게 — 바깥까지 닿으면 지우개 하나가 두 칸으로 보임(화면 확인)
        g.appendChild(makeSvg('rect', {
          x: round1(ux + uw * 0.3),
          y: rowY + 7,
          width: round1(uw * 0.4),
          height: rowH - 14,
          rx: 2,
          'class': 'lc-unit-eraser-band'
        }));
      } else {
        g.appendChild(makeSvg('rect', {
          x: ux,
          y: rowY,
          width: uw,
          height: rowH,
          rx: unitType === 'cube' ? 3 : 1,
          'class': 'lc-unit-shape'
        }));
        if (unitType === 'cube' && uw > 10) {
          g.appendChild(makeSvg('line', {
            x1: round1(ux + 3),
            y1: rowY + 6,
            x2: round1(ux + uw - 3),
            y2: rowY + 6,
            'class': 'lc-detail-line'
          }));
        }
      }
      svg.appendChild(g);
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 3) 뼘으로 재기 (책상 막대 아래 두 줄, SVG 아치 호 높이 28 + 경계 세로 금)
  function hands(opts) {
    var o = opts || {};
    var rows = Array.isArray(o.rows) ? o.rows : [];
    var deskX = 80;
    var deskW = 210;
    var wrap = makeEl('div', 'lc-box lc-hands-box');
    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + SVG_W + ' 132',
      'class': 'lc-svg',
      role: 'img',
      'aria-label': o.ariaLabel || '뼘으로 책상 재기'
    });

    svg.appendChild(makeSvg('text', { x: 6, y: 26, 'class': 'lc-row-label' }, '책상'));
    svg.appendChild(makeSvg('rect', {
      x: deskX,
      y: 10,
      width: deskW,
      height: 22,
      rx: 4,
      'class': 'lc-desk'
    }));

    var baseYs = [74, 120];
    var rowCount = Math.min(rows.length, 2);
    for (var r = 0; r < rowCount; r += 1) {
      var item = rows[r] || {};
      var baseY = baseYs[r];
      var cnt = Math.max(1, Math.round(Number(item.count) || 1));
      var archW = deskW / cnt;
      var labelText = item.label || item.who || '';
      var ctrlY = baseY - ARCH_H * 2;

      svg.appendChild(makeSvg('text', {
        x: 6,
        y: baseY - 6,
        'class': 'lc-row-label'
      }, labelText));

      svg.appendChild(makeSvg('line', {
        x1: deskX,
        y1: baseY,
        x2: deskX + deskW,
        y2: baseY,
        'class': 'lc-hand-base'
      }));

      for (var i = 0; i < cnt; i += 1) {
        var ax1 = round1(deskX + i * archW);
        var ax2 = round1(deskX + (i + 1) * archW);
        var midX = round1((ax1 + ax2) / 2);
        svg.appendChild(makeSvg('path', {
          d: 'M ' + ax1 + ' ' + baseY + ' Q ' + midX + ' ' + ctrlY + ' ' + ax2 + ' ' + baseY,
          'class': 'lc-hand-arch'
        }));
      }

      for (var t = 0; t <= cnt; t += 1) {
        var tx = round1(deskX + t * archW);
        svg.appendChild(makeSvg('line', {
          x1: tx,
          y1: baseY - 10,
          x2: tx,
          y2: baseY + 5,
          'class': 'lc-hand-tick'
        }));
      }
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 4) 모눈 비교 (12칸 모눈, 띠 둘 + 왼쪽 색 점)
  function grid(opts) {
    var o = opts || {};
    var cols = o.cols > 0 ? Math.floor(Number(o.cols)) : 12;
    var bars = Array.isArray(o.bars) ? o.bars : [];
    var cellW = Math.floor(280 / cols);
    var gridW = cols * cellW;
    var gridX = 20;
    var gridY = 16;
    var rowH = 34;
    var rowCount = Math.max(2, bars.length);
    var gridH = rowCount * rowH;
    var svgH = gridY + gridH + 16;

    var wrap = makeEl('div', 'lc-box lc-grid-box');
    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + SVG_W + ' ' + svgH,
      'class': 'lc-svg',
      role: 'img',
      'aria-label': o.ariaLabel || '모눈 위 두 띠 비교'
    });

    svg.appendChild(makeSvg('rect', {
      x: gridX,
      y: gridY,
      width: gridW,
      height: gridH,
      'class': 'lc-grid-bg'
    }));

    for (var c = 0; c <= cols; c += 1) {
      var lx = gridX + c * cellW;
      svg.appendChild(makeSvg('line', {
        x1: lx,
        y1: gridY,
        x2: lx,
        y2: gridY + gridH,
        'class': 'lc-grid-line'
      }));
    }
    for (var r = 0; r <= rowCount; r += 1) {
      var ly = gridY + r * rowH;
      svg.appendChild(makeSvg('line', {
        x1: gridX,
        y1: ly,
        x2: gridX + gridW,
        y2: ly,
        'class': 'lc-grid-line'
      }));
    }

    for (var b = 0; b < bars.length; b += 1) {
      var bar = bars[b] || {};
      var rawCls = bar.cls || (b === 0 ? 'red' : 'blue');
      var colorCls = rawCls.indexOf('lc-') === 0 ? rawCls : 'lc-bar-' + rawCls;
      var cy = round1(gridY + b * rowH + rowH / 2);
      var bx = round1(gridX + clamp(bar.start, 0, cols) * cellW + 1);
      var bw = round1(Math.max(4, clamp(bar.len, 0, cols) * cellW - 2));

      svg.appendChild(makeSvg('circle', {
        cx: 10,
        cy: cy,
        r: 5,
        'class': 'lc-grid-dot ' + colorCls
      }));
      svg.appendChild(makeSvg('rect', {
        x: bx,
        y: gridY + b * rowH + 6,
        width: bw,
        height: rowH - 12,
        rx: 4,
        'class': 'lc-grid-bar ' + colorCls
      }));
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 5) 애벌레 키우기 놀이 판 (0~10 자 위 마디 원 n개 + 끝 얼굴)
  function bug(opts) {
    var o = opts || {};
    var max = o.max > 0 ? Math.floor(Number(o.max)) : 10;
    var step = cmPx(max);
    var cur = 0;
    var segR = round1(Math.min(12.5, step * 0.48));
    var bodyCy = 44;
    var rulerY = 60;
    var rulerH = 46;

    var wrap = makeEl('div', 'lc-box lc-bug-box');
    var nowEl = makeEl('div', 'lc-bug-now', '지금 0cm');
    nowEl.setAttribute('aria-live', 'polite');

    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + SVG_W + ' 116',
      'class': 'lc-svg',
      role: 'img',
      'aria-label': '애벌레 길이 재기 놀이 판'
    });

    appendRulerBase(svg, max, rulerY, rulerH);

    var endGrp = makeSvg('g', { 'class': 'lc-bug-end', transform: 'translate(' + X0 + ' 0)' });
    endGrp.appendChild(makeSvg('line', {
      x1: 0,
      y1: bodyCy,
      x2: 0,
      y2: rulerY,
      'class': 'lc-guide'
    }));
    svg.appendChild(endGrp);

    var segs = [];
    for (var i = 0; i < max; i += 1) {
      var cx = round1(X0 + (i + 0.5) * step);
      var seg = makeSvg('circle', {
        cx: cx,
        cy: bodyCy,
        r: segR,
        'class': i % 2 === 0 ? 'lc-bug-seg lc-bug-seg-a' : 'lc-bug-seg lc-bug-seg-b'
      });
      segs.push(seg);
      svg.appendChild(seg);
    }

    var headGrp = makeSvg('g', { 'class': 'lc-bug-head', transform: 'translate(' + X0 + ' 0)' });
    headGrp.appendChild(makeSvg('path', {
      d: 'M -4 32 Q -8 23 -11 21',
      'class': 'lc-bug-ant'
    }));
    headGrp.appendChild(makeSvg('path', {
      d: 'M 4 32 Q 8 23 11 21',
      'class': 'lc-bug-ant'
    }));
    headGrp.appendChild(makeSvg('circle', { cx: -11, cy: 20, r: 2.2, 'class': 'lc-bug-ant-dot' }));
    headGrp.appendChild(makeSvg('circle', { cx: 11, cy: 20, r: 2.2, 'class': 'lc-bug-ant-dot' }));
    headGrp.appendChild(makeSvg('circle', { cx: 0, cy: bodyCy, r: segR, 'class': 'lc-bug-face' }));
    headGrp.appendChild(makeSvg('circle', { cx: -3.5, cy: bodyCy - 2, r: 2.1, 'class': 'lc-bug-eye' }));
    headGrp.appendChild(makeSvg('circle', { cx: 4.5, cy: bodyCy - 2, r: 2.1, 'class': 'lc-bug-eye' }));
    headGrp.appendChild(makeSvg('path', {
      d: 'M -2.5 47.5 Q 1 51 4.5 47.5',
      'class': 'lc-bug-smile'
    }));
    svg.appendChild(headGrp);

    wrap.appendChild(nowEl);
    wrap.appendChild(svg);

    function set(n) {
      cur = clamp(Math.round(Number(n) || 0), 0, max);
      for (var k = 0; k < segs.length; k += 1) {
        if (k < cur) segs[k].classList.add('is-on');
        else segs[k].classList.remove('is-on');
      }
      var hx = cur === 0 ? X0 : round1(X0 + (cur - 0.5) * step);
      headGrp.setAttribute('transform', 'translate(' + hx + ' 0)');
      endGrp.setAttribute('transform', 'translate(' + round1(X0 + cur * step) + ' 0)');
      if (cur > 0) endGrp.classList.add('is-on');
      else endGrp.classList.remove('is-on');
      nowEl.textContent = '지금 ' + cur + 'cm';
    }

    function get() {
      return cur;
    }

    return {
      el: wrap,
      set: set,
      get: get
    };
  }

  global.CmRulerDraw = {
    cmPx: cmPx,
    aboutCm: aboutCm,
    pinRows: pinRows,
    ruler: ruler,
    units: units,
    hands: hands,
    grid: grid,
    bug: bug
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CmRulerDraw;
})(typeof window !== 'undefined' ? window : globalThis);
