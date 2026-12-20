// 초등 6학년 1학기 '2. 각기둥과 각뿔' 그리기 부품 PrismDraw: 겨냥도·위에서 보기·각기둥 전개도 (docs/math_6-1_prism_spec.md)
(function (global) {
  'use strict';

  var SVG_NS = 'http://www.w3.org/2000/svg';
  var SOLID_W = 300;
  var SOLID_H = 240;
  var NET_W = 300;
  var NET_MAX_H = 260;
  var FOLD_BLINK_MS = 600;

  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    try {
      return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function makeSvg(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    var k;
    if (attrs) {
      for (k in attrs) {
        if (Object.prototype.hasOwnProperty.call(attrs, k) && attrs[k] !== undefined && attrs[k] !== null) {
          node.setAttribute(k, String(attrs[k]));
        }
      }
    }
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function uiHelpers(ui) {
    var elFn = (ui && typeof ui.el === 'function') ? ui.el : makeEl;
    var svgFn = (ui && typeof ui.svg === 'function') ? ui.svg : makeSvg;
    var boardFn = (ui && typeof ui.board === 'function') ? ui.board : function (viewBox, cls) {
      var wrap = elFn('div', cls || 'pp-board');
      var svg = svgFn('svg', { viewBox: viewBox });
      wrap.appendChild(svg);
      return { wrap: wrap, svg: svg };
    };
    var textFn = (ui && typeof ui.text === 'function') ? ui.text : function (svg, x, y, str, cls, anchor) {
      var attrs = { x: x, y: y, class: cls || '' };
      if (anchor) attrs['text-anchor'] = anchor;
      var t = svgFn('text', attrs);
      t.textContent = str === undefined || str === null ? '' : String(str);
      svg.appendChild(t);
      return t;
    };
    var btnFn = (ui && typeof ui.button === 'function') ? ui.button : function (text, cls, fn) {
      var b = elFn('button', cls || 'mx-btn', text);
      b.type = 'button';
      if (typeof fn === 'function') b.addEventListener('click', fn);
      return b;
    };
    return { el: elFn, svg: svgFn, board: boardFn, text: textFn, button: btnFn };
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : (v > hi ? hi : v);
  }

  function polyPoints(points, idx) {
    return idx.map(function (i) {
      return points[i][0].toFixed(1) + ',' + points[i][1].toFixed(1);
    }).join(' ');
  }

  function ptsAttr(pts) {
    return pts.map(function (p) {
      return p[0].toFixed(1) + ',' + p[1].toFixed(1);
    }).join(' ');
  }

  function faceHasEdge(faceVerts, a, b) {
    var i, u, w, len = faceVerts.length;
    for (i = 0; i < len; i += 1) {
      u = faceVerts[i];
      w = faceVerts[(i + 1) % len];
      if ((u === a && w === b) || (u === b && w === a)) return true;
    }
    return false;
  }

  function computeEdgeVisibility(view) {
    var faces = view.solid.faces;
    var edges = view.solid.edges;
    var vis = [];
    var ei, fi, e, shown;
    for (ei = 0; ei < edges.length; ei += 1) {
      e = edges[ei];
      shown = false;
      for (fi = 0; fi < faces.length; fi += 1) {
        if (view.faceVisible[fi] && faceHasEdge(faces[fi].v, e.a, e.b)) {
          shown = true;
          break;
        }
      }
      vis.push(shown);
    }
    return vis;
  }

  function getBaseFaceIndices(view) {
    if (Array.isArray(view.baseFaces)) return view.baseFaces;
    var out = [];
    var faces = view.solid.faces;
    var i;
    for (i = 0; i < faces.length; i += 1) {
      if (faces[i].role === 'base') out.push(i);
    }
    return out;
  }

  function drawHeight(h, svg, kind, line) {
    if (!line || !line.a || !line.b) return;
    // PrismCore.viewSolid의 heightLine { a: [x, y], b: [x, y], mark } → 선 좌표
    var hlLine = { x1: line.a[0], y1: line.a[1], x2: line.b[0], y2: line.b[1], mark: line.mark };
    svg.classList.add('pp-soft-hidden');
    svg.appendChild(h.svg('line', {
      x1: hlLine.x1, y1: hlLine.y1, x2: hlLine.x2, y2: hlLine.y2, class: 'pp-height'
    }));
    if (kind === 'prism') {
      svg.appendChild(h.svg('line', {
        x1: hlLine.x1 - 5, y1: hlLine.y1, x2: hlLine.x1 + 5, y2: hlLine.y1, class: 'pp-height-tick'
      }));
      svg.appendChild(h.svg('line', {
        x1: hlLine.x2 - 5, y1: hlLine.y2, x2: hlLine.x2 + 5, y2: hlLine.y2, class: 'pp-height-tick'
      }));
    } else {
      var bx = hlLine.y2 >= hlLine.y1 ? hlLine.x2 : hlLine.x1;
      var by = hlLine.y2 >= hlLine.y1 ? hlLine.y2 : hlLine.y1;
      svg.appendChild(h.svg('circle', { cx: bx, cy: by, r: 4, class: 'pp-vertex-hl' }));
      if (Array.isArray(hlLine.mark) && hlLine.mark.length >= 2) {
        svg.appendChild(h.svg('polyline', {
          points: ptsAttr(hlLine.mark), class: 'pp-height-mark'
        }));
      }
    }
  }

  function drawDims(h, svg, view, edgeVis, dims) {
    var edges = view.solid.edges;
    var pts = view.points;
    var i, ei, e, p1, p2, mx, my;

    if (dims.base) {
      var baseList = (view.visible && Array.isArray(view.visible.baseEdges))
        ? view.visible.baseEdges
        : null;
      var bestB = null;
      for (i = 0; i < (baseList ? baseList.length : edges.length); i += 1) {
        ei = baseList ? baseList[i] : i;
        e = edges[ei];
        if (!e || !edgeVis[ei]) continue;
        if (!baseList && e.role !== 'base') continue;
        p1 = pts[e.a];
        p2 = pts[e.b];
        mx = (p1[0] + p2[0]) / 2;
        my = (p1[1] + p2[1]) / 2;
        if (!bestB || my > bestB.y) bestB = { x: mx, y: my };
      }
      if (bestB) {
        h.text(svg, clamp(bestB.x, 22, SOLID_W - 22), clamp(bestB.y + 14, 14, SOLID_H - 6), dims.base, 'pp-dim', 'middle');
      }
    }

    if (dims.side) {
      var sideList = (view.visible && Array.isArray(view.visible.sideEdges))
        ? view.visible.sideEdges
        : null;
      var bestS = null;
      for (i = 0; i < (sideList ? sideList.length : edges.length); i += 1) {
        ei = sideList ? sideList[i] : i;
        e = edges[ei];
        if (!e || !edgeVis[ei]) continue;
        if (!sideList && e.role !== 'side') continue;
        p1 = pts[e.a];
        p2 = pts[e.b];
        mx = (p1[0] + p2[0]) / 2;
        my = (p1[1] + p2[1]) / 2;
        if (!bestS || mx < bestS.x) bestS = { x: mx, y: my };
      }
      if (bestS) {
        h.text(svg, clamp(bestS.x - 16, 36, SOLID_W - 6), clamp(bestS.y, 14, SOLID_H - 10), dims.side, 'pp-dim', 'end');
      }
    }
  }

  function renderSolid(h, svg, kind, view, hl, dims, isTop) {
    clearNode(svg);
    svg.classList.remove('pp-soft-hidden');

    var faces = view.solid.faces;
    var edges = view.solid.edges;
    var pts = view.points;
    var edgeVis = computeEdgeVisibility(view);
    var baseMarked = {};
    var i, fi, e, p1, p2;

    // 1) 보이는 밑면 칠 (강조가 base일 때)
    var baseIdx = (!isTop && hl && hl.type === 'base') ? getBaseFaceIndices(view) : [];
    for (i = 0; i < baseIdx.length; i += 1) {
      fi = baseIdx[i];
      if (!faces[fi]) continue;
      baseMarked[fi] = true;
      if (view.faceVisible[fi]) {
        svg.appendChild(h.svg('polygon', { points: polyPoints(pts, faces[fi].v), class: 'pp-face-hl' }));
      }
    }

    // 2) 보이는 면 pp-face
    for (fi = 0; fi < faces.length; fi += 1) {
      if (!view.faceVisible[fi] || baseMarked[fi]) continue;
      svg.appendChild(h.svg('polygon', {
        points: polyPoints(pts, faces[fi].v),
        class: 'pp-face'
      }));
    }

    // 2-1) 안 보이는 밑면은 반투명 앞면 위에 옅은 주황으로 비쳐 보이게 (각뿔 밑면·각기둥 아래 밑면)
    for (i = 0; i < baseIdx.length; i += 1) {
      fi = baseIdx[i];
      if (!faces[fi] || view.faceVisible[fi]) continue;
      svg.appendChild(h.svg('polygon', { points: polyPoints(pts, faces[fi].v), class: 'pp-face-back' }));
    }

    // 3) 점선 모서리 pp-edge-hidden
    for (i = 0; i < edges.length; i += 1) {
      if (edgeVis[i]) continue;
      e = edges[i];
      p1 = pts[e.a];
      p2 = pts[e.b];
      svg.appendChild(h.svg('line', {
        x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: 'pp-edge-hidden'
      }));
    }

    // 4) 실선 모서리 pp-edge
    for (i = 0; i < edges.length; i += 1) {
      if (!edgeVis[i]) continue;
      e = edges[i];
      p1 = pts[e.a];
      p2 = pts[e.b];
      svg.appendChild(h.svg('line', {
        x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: 'pp-edge'
      }));
    }

    // 5) 강조 (위에서 보기에서는 생략)
    if (!isTop && hl) {
      if (hl.type === 'side' && typeof hl.face === 'number' && faces[hl.face]) {
        svg.appendChild(h.svg('polygon', {
          points: polyPoints(pts, faces[hl.face].v),
          class: 'pp-face-hl'
        }));
      } else if ((hl.type === 'edge' || hl.type === 'side-edge') && typeof hl.edge === 'number' && edges[hl.edge]) {
        e = edges[hl.edge];
        p1 = pts[e.a];
        p2 = pts[e.b];
        svg.appendChild(h.svg('line', {
          x1: p1[0], y1: p1[1], x2: p2[0], y2: p2[1], class: 'pp-edge-hl'
        }));
      } else if ((hl.type === 'vertex' || hl.type === 'apex') && typeof hl.vertex === 'number' && pts[hl.vertex]) {
        p1 = pts[hl.vertex];
        svg.appendChild(h.svg('circle', {
          cx: p1[0], cy: p1[1], r: 6, class: 'pp-vertex-hl'
        }));
      } else if (hl.type === 'height') {
        drawHeight(h, svg, kind, view.heightLine);
      }
    }

    // 6) dims 길이 글 (위에서 보기에서는 생략)
    if (!isTop && dims) {
      drawDims(h, svg, view, edgeVis, dims);
    }
  }

  // 1) 겨냥도 + 위에서 보기 전환
  function solid(ui, draw, rng) {
    var h = uiHelpers(ui);
    var d = draw || {};
    var core = global.PrismCore;
    var board = h.board('0 0 ' + SOLID_W + ' ' + SOLID_H, 'pp-board');

    if (!core || typeof core.viewSolid !== 'function') {
      return { el: board.wrap };
    }

    var kind = d.kind === 'pyramid' ? 'pyramid' : 'prism';
    var n = d.n || 3;
    var baseView = core.viewSolid(kind, n, { topView: false });
    var hlTarget = null;
    if (d.highlight && d.highlight.type && typeof core.highlightTarget === 'function') {
      hlTarget = core.highlightTarget(baseView, d.highlight.type, rng);
    }

    renderSolid(h, board.svg, kind, baseView, hlTarget, d.dims || null, false);

    if (!d.topView) {
      return { el: board.wrap };
    }

    var wrap = h.el('div', 'pp-wrap');
    var isTop = false;
    var toggleBtn = h.button('⬆ 위에서 보기', 'mx-btn pp-view-btn', function () {
      isTop = !isTop;
      toggleBtn.textContent = isTop ? '◢ 비스듬히 보기' : '⬆ 위에서 보기';
      var view = isTop ? core.viewSolid(kind, n, { topView: true }) : baseView;
      renderSolid(h, board.svg, kind, view, hlTarget, d.dims || null, isTop);
    });

    wrap.appendChild(board.wrap);
    wrap.appendChild(toggleBtn);
    return { el: wrap };
  }

  function outwardNormal(edge, polys, vbH) {
    var mx = (edge.p[0] + edge.q[0]) / 2;
    var my = (edge.p[1] + edge.q[1]) / 2;
    var dx = edge.q[0] - edge.p[0];
    var dy = edge.q[1] - edge.p[1];
    var len = Math.sqrt(dx * dx + dy * dy) || 1;
    var nx = -dy / len;
    var ny = dx / len;
    var cx = NET_W / 2;
    var cy = vbH / 2;
    var poly = (polys && typeof edge.poly === 'number') ? polys[edge.poly] : null;
    if (poly && Array.isArray(poly.pts) && poly.pts.length) {
      var sx = 0, sy = 0, i;
      for (i = 0; i < poly.pts.length; i += 1) {
        sx += poly.pts[i][0];
        sy += poly.pts[i][1];
      }
      cx = sx / poly.pts.length;
      cy = sy / poly.pts.length;
    }
    if (nx * (mx - cx) + ny * (my - cy) < 0) {
      nx = -nx;
      ny = -ny;
    }
    return { mx: mx, my: my, nx: nx, ny: ny };
  }

  // 2) 각기둥 전개도 + 접어 보기
  function net(ui, draw) {
    var h = uiHelpers(ui);
    var d = draw || {};
    var core = global.PrismCore;

    if (!core || typeof core.netLayout !== 'function') {
      return {
        el: h.board('0 0 ' + NET_W + ' ' + NET_MAX_H, 'pp-board pp-net').wrap,
        revealFold: function () {}
      };
    }

    var layout = core.netLayout(d.n || 3, d.a, d.h);
    var vbH = Math.min(NET_MAX_H, Math.max(80, Math.ceil(layout.height || NET_MAX_H)));
    var board = h.board('0 0 ' + NET_W + ' ' + vbH, 'pp-board pp-net');
    var svg = board.svg;
    var edgeById = {};
    var i, e;

    for (i = 0; i < layout.polys.length; i += 1) {
      svg.appendChild(h.svg('polygon', {
        points: ptsAttr(layout.polys[i].pts),
        class: layout.polys[i].role === 'base' ? 'pp-net-base' : 'pp-net-side'
      }));
    }

    for (i = 0; i < layout.edges.length; i += 1) {
      e = layout.edges[i];
      edgeById[e.id] = e;
      if (!e.outer) {
        svg.appendChild(h.svg('line', {
          x1: e.p[0], y1: e.p[1], x2: e.q[0], y2: e.q[1], class: 'pp-net-fold'
        }));
      }
    }

    for (i = 0; i < layout.edges.length; i += 1) {
      e = layout.edges[i];
      if (e.outer) {
        svg.appendChild(h.svg('line', {
          x1: e.p[0], y1: e.p[1], x2: e.q[0], y2: e.q[1], class: 'pp-net-edge'
        }));
      }
    }

    var hlEdge = (d.highlight !== undefined && d.highlight !== null) ? edgeById[d.highlight] : null;
    if (hlEdge) {
      svg.appendChild(h.svg('line', {
        x1: hlEdge.p[0], y1: hlEdge.p[1], x2: hlEdge.q[0], y2: hlEdge.q[1], class: 'pp-net-hl'
      }));
    }

    if (d.tags) {
      var placed = [];
      var keys = Object.keys(d.tags);
      var k, g, dist, tx, ty, tries, j, hit, ddx, ddy;
      for (i = 0; i < keys.length; i += 1) {
        k = keys[i];
        e = edgeById[d.tags[k]];
        if (!e) continue;
        g = outwardNormal(e, layout.polys, vbH);
        dist = 14;
        for (tries = 0; tries < 5; tries += 1) {
          tx = clamp(g.mx + g.nx * dist, 12, NET_W - 12);
          ty = clamp(g.my + g.ny * dist, 12, vbH - 12);
          hit = false;
          for (j = 0; j < placed.length; j += 1) {
            ddx = tx - placed[j][0];
            ddy = ty - placed[j][1];
            if (ddx * ddx + ddy * ddy < 23 * 23) {
              hit = true;
              break;
            }
          }
          if (!hit) break;
          dist += 7;
        }
        placed.push([tx, ty]);
        svg.appendChild(h.svg('line', { x1: g.mx, y1: g.my, x2: tx, y2: ty, class: 'pp-tag-line' }));
        svg.appendChild(h.svg('circle', { cx: tx, cy: ty, r: 10, class: 'pp-tag' }));
        h.text(svg, tx, ty, k, 'pp-tag-text', 'middle');
      }
    }

    if (Array.isArray(d.labels)) {
      var item, lg, lx, ly, anchor;
      for (i = 0; i < d.labels.length; i += 1) {
        item = d.labels[i];
        e = item ? edgeById[item.id] : null;
        if (!e) continue;
        lg = outwardNormal(e, layout.polys, vbH);
        lx = clamp(lg.mx + lg.nx * 12, 8, NET_W - 8);
        ly = clamp(lg.my + lg.ny * 12, 12, vbH - 10);
        anchor = lg.nx > 0.7 ? 'start' : (lg.nx < -0.7 ? 'end' : 'middle');
        // 바깥 자리가 좁으면(글 폭 약 40px) 선분 바로 안쪽에 쓴다
        if (anchor === 'end' && lg.mx < 48) { lx = lg.mx + 6; anchor = 'start'; }
        else if (anchor === 'start' && lg.mx > NET_W - 48) { lx = lg.mx - 6; anchor = 'end'; }
        h.text(svg, lx, ly, item.text, 'pp-net-label', anchor);
      }
    }

    var wrap = h.el('div', 'pp-wrap');
    var stage = h.el('div', 'pp-stage');
    stage.appendChild(board.wrap);
    wrap.appendChild(stage);

    var foldAdded = false;
    var foldUsed = false;

    function revealFold() {
      if (foldAdded) return;
      foldAdded = true;

      var foldBtn = h.button('접어 보기', 'mx-btn pp-fold-btn', function () {
        if (foldUsed || foldBtn.disabled) return;
        foldUsed = true;
        foldBtn.disabled = true;

        function swapToSolid() {
          var s = solid(ui, { kind: 'prism', n: d.n || 3 });
          clearNode(stage);
          stage.appendChild(s.el);
          stage.classList.remove('pp-fade');
          stage.classList.add('pp-fade');
        }

        var meetEdge = (hlEdge && hlEdge.meet !== undefined && hlEdge.meet !== null)
          ? edgeById[hlEdge.meet]
          : null;

        if (!hlEdge || !meetEdge || reducedMotion()) {
          swapToSolid();
          return;
        }

        svg.appendChild(h.svg('line', {
          x1: hlEdge.p[0], y1: hlEdge.p[1], x2: hlEdge.q[0], y2: hlEdge.q[1], class: 'pp-meet'
        }));
        svg.appendChild(h.svg('line', {
          x1: meetEdge.p[0], y1: meetEdge.p[1], x2: meetEdge.q[0], y2: meetEdge.q[1], class: 'pp-meet'
        }));
        global.setTimeout(swapToSolid, FOLD_BLINK_MS);
      });

      wrap.appendChild(foldBtn);
    }

    return { el: wrap, revealFold: revealFold };
  }

  global.PrismDraw = { solid: solid, net: net };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PrismDraw;
})(typeof window !== 'undefined' ? window : globalThis);
