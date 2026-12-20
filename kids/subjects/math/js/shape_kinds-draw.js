// 초등 2학년 1학기 '2. 여러 가지 도형' 그리기 부품 ShapeKindsDraw: 도형·찾기 놀이·꼭짓점 누르기·칠교판·쌓기나무 (docs/math_2-1_shapes_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var VERTEX_HIT_R = 10.2;
  var VERTEX_DOT_R = 5.4;
  var CUBE_W = 54;
  var CUBE_H = 44;
  var CUBE_DX = 22;
  var CUBE_DY = 28;
  var CUBE_SVG_W = 300;
  var CUBE_SVG_H = 220;

  var TANGRAM = [
    { id: 1, kind: 'tri', size: 'big', pts: [[0, 0], [200, 0], [100, 100]] },
    { id: 2, kind: 'tri', size: 'big', pts: [[0, 0], [100, 100], [0, 200]] },
    { id: 3, kind: 'tri', size: 'mid', pts: [[200, 100], [200, 200], [100, 200]] },
    { id: 4, kind: 'tri', size: 'small', pts: [[100, 100], [150, 50], [150, 150]] },
    { id: 5, kind: 'tri', size: 'small', pts: [[0, 200], [50, 150], [100, 200]] },
    { id: 6, kind: 'square', size: 'mid', pts: [[100, 100], [150, 150], [100, 200], [50, 150]] },
    { id: 7, kind: 'para', size: 'mid', pts: [[150, 50], [200, 0], [200, 100], [150, 150]] }
  ];

  var COLOR_MAP = {
    red: 'red',
    yellow: 'yellow',
    blue: 'blue',
    green: 'green',
    '빨강': 'red',
    '노랑': 'yellow',
    '파랑': 'blue',
    '초록': 'green'
  };

  var TARGET_SIDES = {
    tri: 3,
    '삼각형': 3,
    quad: 4,
    '사각형': 4,
    pent: 5,
    '오각형': 5,
    hex: 6,
    '육각형': 6
  };

  function round1(v) {
    return Math.round(Number(v) * 10) / 10;
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeSvg(tag, attrs) {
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
    return node;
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

  function ptsAttr(pts) {
    var out = [];
    for (var i = 0; i < pts.length; i += 1) {
      out.push(String(round1(pts[i][0])) + ',' + String(round1(pts[i][1])));
    }
    return out.join(' ');
  }

  function playTapSound() {
    try {
      if (global.MathSquishy && typeof global.MathSquishy.getPrefs === 'function' &&
          typeof global.MathSquishy.play === 'function') {
        var snd = global.MathSquishy.getPrefs().sound;
        if (snd && snd !== 'off') global.MathSquishy.play(snd);
      }
    } catch (e) {
      // 효과음 재생 실패는 학습을 막지 않는다
    }
  }

  // 순수 함수: 다각형 꼭짓점 개수 (DOM 없음)
  function polyCount(pts) {
    return Array.isArray(pts) ? pts.length : 0;
  }

  // 순수 함수: 볼록 다각형 여부 — 외적 부호 일정 (DOM 없음)
  function isConvex(pts) {
    if (!Array.isArray(pts) || pts.length < 3) return false;
    var n = pts.length;
    var sign = 0;
    for (var i = 0; i < n; i += 1) {
      var a = pts[i];
      var b = pts[(i + 1) % n];
      var c = pts[(i + 2) % n];
      if (!Array.isArray(a) || !Array.isArray(b) || !Array.isArray(c)) return false;
      var z = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(z) < 1e-6) return false;
      var cur = z > 0 ? 1 : -1;
      if (sign === 0) sign = cur;
      else if (cur !== sign) return false;
    }
    return sign !== 0;
  }

  // 순수 함수: 꼭짓점 쌍 사이 최단 거리 × scale (DOM 없음)
  function minGap(pts, scale) {
    if (!Array.isArray(pts) || pts.length < 2) return 0;
    var s = (scale === undefined || scale === null) ? 1 : Number(scale);
    if (isNaN(s)) s = 1;
    var best = Infinity;
    for (var i = 0; i < pts.length; i += 1) {
      for (var j = i + 1; j < pts.length; j += 1) {
        var dx = pts[i][0] - pts[j][0];
        var dy = pts[i][1] - pts[j][1];
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < best) best = d;
      }
    }
    return best === Infinity ? 0 : best * s;
  }

  // 순수 함수: 쌓기나무 그리기 순서 — 뒤(y 큰 것)→앞, 아래→위, 왼쪽→오른쪽 (DOM 없음)
  function cubeOrder(cells) {
    if (!Array.isArray(cells)) return [];
    var copy = cells.slice();
    copy.sort(function (a, b) {
      var ay = Number(a.y) || 0;
      var by = Number(b.y) || 0;
      if (by !== ay) return by - ay;
      var az = Number(a.z) || 0;
      var bz = Number(b.z) || 0;
      if (az !== bz) return az - bz;
      var ax = Number(a.x) || 0;
      var bx = Number(b.x) || 0;
      return ax - bx;
    });
    return copy;
  }

  // 1) 도형 하나 (보기용 160px / 꼭짓점 누르기 260px)
  function shape(opts) {
    var o = opts || {};
    var isTap = Boolean(o.tapVertices && Array.isArray(o.pts) && o.pts.length > 0);
    var wrap = makeEl('div', isTap ? 'sk-shape sk-tapboard' : 'sk-shape');
    var svg = makeSvg('svg', {
      viewBox: '0 0 120 120',
      'class': 'sk-svg',
      role: 'img',
      'aria-label': o.ariaLabel || '도형'
    });

    if (o.trap && o.trap.path) {
      var trapCls = (o.trap.open || o.trap.kind === 'open') ? 'sk-trap is-open' : 'sk-trap';
      svg.appendChild(makeSvg('path', { d: o.trap.path, 'class': trapCls }));
    } else if (o.kind === 'circle') {
      var r = Number(o.r);
      if (isNaN(r) || r <= 0) r = 42;
      svg.appendChild(makeSvg('circle', { cx: 60, cy: 60, r: round1(r), 'class': 'sk-circle' }));
    } else if (Array.isArray(o.pts) && o.pts.length >= 3) {
      svg.appendChild(makeSvg('polygon', { points: ptsAttr(o.pts), 'class': 'sk-poly' }));
    }

    if (isTap) {
      var pts = o.pts;
      var onVertex = typeof o.onVertex === 'function' ? o.onVertex : null;
      var lit = [];
      var litCount = 0;
      var locked = false;

      var bindVertex = function (grp, dot, idx) {
        function activate() {
          if (locked || lit[idx]) return;
          lit[idx] = true;
          litCount += 1;
          dot.classList.add('is-lit');
          grp.classList.add('is-lit');
          grp.setAttribute('aria-pressed', 'true');
          playTapSound();
          if (litCount >= pts.length) {
            locked = true;
            wrap.classList.add('is-locked');
          }
          if (onVertex) onVertex(litCount);
        }
        grp.addEventListener('click', activate);
        grp.addEventListener('keydown', function (ev) {
          if (ev.key === 'Enter' || ev.key === ' ') {
            ev.preventDefault();
            activate();
          }
        });
      };

      for (var i = 0; i < pts.length; i += 1) {
        lit.push(false);
        var vx = round1(pts[i][0]);
        var vy = round1(pts[i][1]);
        var grp = makeSvg('g', {
          'class': 'sk-vbtn',
          role: 'button',
          tabindex: '0',
          'aria-pressed': 'false',
          'aria-label': '꼭짓점'
        });
        var dot = makeSvg('circle', { cx: vx, cy: vy, r: VERTEX_DOT_R, 'class': 'sk-vdot' });
        var hit = makeSvg('circle', { cx: vx, cy: vy, r: VERTEX_HIT_R, 'class': 'sk-vhit' });
        grp.appendChild(dot);
        grp.appendChild(hit);
        bindVertex(grp, dot, i);
        svg.appendChild(grp);
      }
    }

    wrap.appendChild(svg);
    return { el: wrap };
  }

  function isFindMatch(item, target) {
    if (!item) return false;
    if (typeof item.isTarget === 'boolean') return item.isTarget;
    if (typeof item.ok === 'boolean') return item.ok;
    if (typeof item.correct === 'boolean') return item.correct;
    if (item.trap) return false;
    if (typeof target === 'function') return Boolean(target(item));
    if (target === undefined || target === null) return false;
    if (item.tag === target || item.type === target || item.name === target || item.kind === target) {
      return true;
    }
    if ((target === 'circle' || target === '원') && item.kind === 'circle') return true;
    if (typeof target === 'number' && Array.isArray(item.pts)) return item.pts.length === target;
    if (TARGET_SIDES[target] && Array.isArray(item.pts)) {
      return item.pts.length === TARGET_SIDES[target];
    }
    return false;
  }

  // 2) 눌러서 찾기 놀이 (2열 × 3줄)
  function findBoard(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var items = Array.isArray(o.items) ? o.items : [];
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var wrap = h.el('div', 'sk-find');
    var dotsRow = h.el('div', 'sk-dots');
    dotsRow.setAttribute('role', 'status');
    dotsRow.setAttribute('aria-label', '찾은 개수');

    var targets = [];
    var totalTargets = 0;
    for (var i = 0; i < items.length; i += 1) {
      var ok = isFindMatch(items[i], o.target);
      targets.push(ok);
      if (ok) totalTargets += 1;
    }

    var dots = [];
    for (var d = 0; d < totalTargets; d += 1) {
      var dotEl = h.el('span', 'sk-dot');
      dots.push(dotEl);
      dotsRow.appendChild(dotEl);
    }

    var grid = h.el('div', 'sk-find-grid');
    var btns = [];
    var foundMap = [];
    var foundCount = 0;
    var locked = false;
    var doneCalled = false;

    function lockAll() {
      locked = true;
      wrap.classList.add('is-locked');
      for (var k = 0; k < btns.length; k += 1) {
        btns[k].disabled = true;
      }
    }

    function bindCell(btn, item, idx) {
      var shakeTimer = null;
      btn.addEventListener('click', function () {
        if (locked || foundMap[idx]) return;
        if (targets[idx]) {
          foundMap[idx] = true;
          btn.classList.remove('is-shake');
          btn.classList.add('is-found');
          btn.disabled = true;
          btn.setAttribute('aria-pressed', 'true');
          if (dots[foundCount]) dots[foundCount].classList.add('is-on');
          foundCount += 1;
          if (foundCount >= totalTargets) {
            lockAll();
            if (!doneCalled) {
              doneCalled = true;
              if (onDone) onDone();
            }
          }
          return;
        }
        btn.classList.remove('is-shake');
        void btn.offsetWidth;
        btn.classList.add('is-shake');
        if (shakeTimer) clearTimeout(shakeTimer);
        shakeTimer = setTimeout(function () {
          btn.classList.remove('is-shake');
        }, 400);
        if (onWrong) onWrong(item);
      });
    }

    for (var j = 0; j < items.length; j += 1) {
      foundMap.push(false);
      var it = items[j] || {};
      var cellBtn = h.button('', 'mx-btn sk-cell', null);
      cellBtn.setAttribute('aria-pressed', 'false');
      cellBtn.setAttribute('aria-label', it.ariaLabel || it.label || ('도형 ' + (j + 1)));
      var fig = shape({ kind: it.kind, pts: it.pts, r: it.r, trap: it.trap });
      cellBtn.appendChild(fig.el);
      btns.push(cellBtn);
      bindCell(cellBtn, it, j);
      grid.appendChild(cellBtn);
    }

    wrap.appendChild(dotsRow);
    wrap.appendChild(grid);
    return { el: wrap };
  }

  function findTanPiece(id) {
    var num = Number(id);
    for (var i = 0; i < TANGRAM.length; i += 1) {
      if (TANGRAM[i].id === num) return TANGRAM[i];
    }
    return null;
  }

  function transformTanPts(pts, at, rot) {
    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    for (var i = 0; i < pts.length; i += 1) {
      if (pts[i][0] < minX) minX = pts[i][0];
      if (pts[i][0] > maxX) maxX = pts[i][0];
      if (pts[i][1] < minY) minY = pts[i][1];
      if (pts[i][1] > maxY) maxY = pts[i][1];
    }
    var cx = (minX + maxX) / 2;
    var cy = (minY + maxY) / 2;
    var deg = ((Number(rot) || 0) % 360 + 360) % 360;
    var cosV = deg === 0 ? 1 : (deg === 90 ? 0 : (deg === 180 ? -1 : (deg === 270 ? 0 : Math.cos(deg * Math.PI / 180))));
    var sinV = deg === 0 ? 0 : (deg === 90 ? 1 : (deg === 180 ? 0 : (deg === 270 ? -1 : Math.sin(deg * Math.PI / 180))));
    var dx = Array.isArray(at) ? (Number(at[0]) || 0) : 0;
    var dy = Array.isArray(at) ? (Number(at[1]) || 0) : 0;
    var out = [];
    for (var j = 0; j < pts.length; j += 1) {
      var rx = pts[j][0] - cx;
      var ry = pts[j][1] - cy;
      out.push([
        round1(cx + rx * cosV - ry * sinV + dx),
        round1(cy + rx * sinV + ry * cosV + dy)
      ]);
    }
    return out;
  }

  function sharedEdgeSegment(a, b, c, d) {
    var ux = b[0] - a[0];
    var uy = b[1] - a[1];
    var len = Math.sqrt(ux * ux + uy * uy);
    if (len < 1e-4) return null;
    var nx = ux / len;
    var ny = uy / len;
    var distC = Math.abs((c[0] - a[0]) * ny - (c[1] - a[1]) * nx);
    var distD = Math.abs((d[0] - a[0]) * ny - (d[1] - a[1]) * nx);
    if (distC > 1.5 || distD > 1.5) return null;
    var tc = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny;
    var td = (d[0] - a[0]) * nx + (d[1] - a[1]) * ny;
    var lo = Math.max(0, Math.min(tc, td));
    var hi = Math.min(len, Math.max(tc, td));
    if (hi - lo <= 1.5) return null;
    return [
      [round1(a[0] + nx * lo), round1(a[1] + ny * lo)],
      [round1(a[0] + nx * hi), round1(a[1] + ny * hi)]
    ];
  }

  // 3) 칠교판 (전체 7조각 / 강조 / 모양 만들기)
  function tangram(opts) {
    var o = opts || {};
    var wrap = makeEl('div', 'sk-tangram');

    if (o.make && Array.isArray(o.make.pieces) && o.make.pieces.length > 0) {
      var placed = [];
      var minX = Infinity;
      var maxX = -Infinity;
      var minY = Infinity;
      var maxY = -Infinity;

      for (var p = 0; p < o.make.pieces.length; p += 1) {
        var spec = o.make.pieces[p];
        var base = findTanPiece(spec && spec.id);
        if (!base) continue;
        var tPts = transformTanPts(base.pts, spec.at, spec.rot);
        placed.push({ id: base.id, pts: tPts });
        for (var q = 0; q < tPts.length; q += 1) {
          if (tPts[q][0] < minX) minX = tPts[q][0];
          if (tPts[q][0] > maxX) maxX = tPts[q][0];
          if (tPts[q][1] < minY) minY = tPts[q][1];
          if (tPts[q][1] > maxY) maxY = tPts[q][1];
        }
      }

      var pad = 14;
      var vbX = placed.length > 0 ? round1(minX - pad) : 0;
      var vbY = placed.length > 0 ? round1(minY - pad) : 0;
      var vbW = placed.length > 0 ? round1(Math.max(40, (maxX - minX) + pad * 2)) : 200;
      var vbH = placed.length > 0 ? round1(Math.max(40, (maxY - minY) + pad * 2)) : 200;

      var makeSvgEl = makeSvg('svg', {
        viewBox: vbX + ' ' + vbY + ' ' + vbW + ' ' + vbH,
        'class': 'sk-tan-svg is-make',
        role: 'img',
        'aria-label': '칠교판 모양 만들기'
      });

      var idx;
      for (idx = 0; idx < placed.length; idx += 1) {
        makeSvgEl.appendChild(makeSvg('polygon', {
          points: ptsAttr(placed[idx].pts),
          'class': 'sk-make-out'
        }));
      }
      for (idx = 0; idx < placed.length; idx += 1) {
        makeSvgEl.appendChild(makeSvg('polygon', {
          points: ptsAttr(placed[idx].pts),
          'class': 'sk-tan-piece sk-tan-' + placed[idx].id + ' sk-make-fill'
        }));
      }
      for (var i = 0; i < placed.length; i += 1) {
        var pa = placed[i].pts;
        for (var j = i + 1; j < placed.length; j += 1) {
          var pb = placed[j].pts;
          for (var ea = 0; ea < pa.length; ea += 1) {
            for (var eb = 0; eb < pb.length; eb += 1) {
              var seg = sharedEdgeSegment(pa[ea], pa[(ea + 1) % pa.length], pb[eb], pb[(eb + 1) % pb.length]);
              if (seg) {
                makeSvgEl.appendChild(makeSvg('line', {
                  x1: seg[0][0],
                  y1: seg[0][1],
                  x2: seg[1][0],
                  y2: seg[1][1],
                  'class': 'sk-make-in'
                }));
              }
            }
          }
        }
      }

      wrap.appendChild(makeSvgEl);
      return wrap;
    }

    var hlId = (o.highlight !== undefined && o.highlight !== null) ? Number(o.highlight) : 0;
    var svg = makeSvg('svg', {
      viewBox: '0 0 200 200',
      'class': 'sk-tan-svg',
      role: 'img',
      'aria-label': '칠교판'
    });

    var hlPiece = null;
    for (var k = 0; k < TANGRAM.length; k += 1) {
      var piece = TANGRAM[k];
      if (hlId > 0 && piece.id === hlId) {
        hlPiece = piece;
        continue;
      }
      var cls = 'sk-tan-piece sk-tan-' + piece.id + (hlId > 0 ? ' sk-tan-dim' : '');
      svg.appendChild(makeSvg('polygon', { points: ptsAttr(piece.pts), 'class': cls }));
    }
    if (hlPiece) {
      svg.appendChild(makeSvg('polygon', {
        points: ptsAttr(hlPiece.pts),
        'class': 'sk-tan-piece sk-tan-' + hlPiece.id + ' sk-tan-hl'
      }));
    }

    wrap.appendChild(svg);
    return wrap;
  }

  // 4) 쌓기나무 (300 × 220 비스듬한 정육면체)
  function cubes(opts) {
    var o = opts || {};
    var ordered = cubeOrder(o.cells);
    var wrap = makeEl('div', 'sk-cubes');
    var svg = makeSvg('svg', {
      viewBox: '0 0 ' + CUBE_SVG_W + ' ' + CUBE_SVG_H,
      'class': 'sk-cube-svg',
      role: 'img',
      'aria-label': '쌓기나무 모양'
    });

    if (ordered.length === 0) {
      wrap.appendChild(svg);
      return wrap;
    }

    var minX = Infinity;
    var maxX = -Infinity;
    var minY = Infinity;
    var maxY = -Infinity;
    var origins = [];

    for (var i = 0; i < ordered.length; i += 1) {
      var c = ordered[i];
      var ox = (Number(c.x) || 0) * CUBE_W + (Number(c.y) || 0) * CUBE_DX;
      var oy = -(Number(c.y) || 0) * CUBE_DY - (Number(c.z) || 0) * CUBE_H;
      origins.push({ ox: ox, oy: oy, color: c.color });
      if (ox < minX) minX = ox;
      if (ox + CUBE_W + CUBE_DX > maxX) maxX = ox + CUBE_W + CUBE_DX;
      if (oy - CUBE_H - CUBE_DY < minY) minY = oy - CUBE_H - CUBE_DY;
      if (oy > maxY) maxY = oy;
    }

    var shiftX = (CUBE_SVG_W - (minX + maxX)) / 2;
    var shiftY = (CUBE_SVG_H - (minY + maxY)) / 2;

    for (var j = 0; j < origins.length; j += 1) {
      var bx = origins[j].ox + shiftX;
      var by = origins[j].oy + shiftY;
      var colorKey = origins[j].color ? COLOR_MAP[String(origins[j].color)] : '';
      var gCls = colorKey ? 'sk-cube sk-c-' + colorKey : 'sk-cube';
      var g = makeSvg('g', { 'class': gCls });

      var topPts = [
        [bx, by - CUBE_H],
        [bx + CUBE_W, by - CUBE_H],
        [bx + CUBE_W + CUBE_DX, by - CUBE_H - CUBE_DY],
        [bx + CUBE_DX, by - CUBE_H - CUBE_DY]
      ];
      var frontPts = [
        [bx, by],
        [bx + CUBE_W, by],
        [bx + CUBE_W, by - CUBE_H],
        [bx, by - CUBE_H]
      ];
      var sidePts = [
        [bx + CUBE_W, by],
        [bx + CUBE_W + CUBE_DX, by - CUBE_DY],
        [bx + CUBE_W + CUBE_DX, by - CUBE_H - CUBE_DY],
        [bx + CUBE_W, by - CUBE_H]
      ];

      g.appendChild(makeSvg('polygon', { points: ptsAttr(topPts), 'class': 'sk-cube-top' }));
      g.appendChild(makeSvg('polygon', { points: ptsAttr(frontPts), 'class': 'sk-cube-front' }));
      g.appendChild(makeSvg('polygon', { points: ptsAttr(sidePts), 'class': 'sk-cube-side' }));
      svg.appendChild(g);
    }

    wrap.appendChild(svg);
    return wrap;
  }

  global.ShapeKindsDraw = {
    TANGRAM: TANGRAM,
    polyCount: polyCount,
    isConvex: isConvex,
    minGap: minGap,
    cubeOrder: cubeOrder,
    shape: shape,
    findBoard: findBoard,
    tangram: tangram,
    cubes: cubes
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.ShapeKindsDraw;
})(typeof window !== 'undefined' ? window : globalThis);
