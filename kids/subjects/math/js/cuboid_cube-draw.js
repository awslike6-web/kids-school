// 5-2 수학 5단원 직육면체와 정육면체: 그림 부품 (CuboidDraw). 입체·겨냥도·평평한 전개도·접는 전개도·상자 전개도
// 문제 자료(show·pic)를 받아 그림 하나를 돌려주는 figure()가 입구다. 명세 docs/math_5-2_move_spec.md §12
// 싣는 순서: cuboid_cube-geo → draw → nets → practice → labs-a → net
(function (global) {
  'use strict';

  var G = global.CuboidGeo;
  var STD_YAW = -30;
  var STD_PITCH = 22;
  var S = 64;

  // ───────── 화면 없이 셈만 하는 것 (문제 부품도 쓴다) ─────────

  // 입체를 너비 maxW·높이 maxH 안에 꽉 차게 놓을 배율과 자리
  function frame(solid, yaw, pitch, maxW, maxH, cx, cy) {
    var v = G.view(solid, yaw, pitch, 1, 0, 0);
    var xs = v.points.map(function (p) { return p[0]; });
    var ys = v.points.map(function (p) { return p[1]; });
    var x0 = Math.min.apply(null, xs);
    var x1 = Math.max.apply(null, xs);
    var y0 = Math.min.apply(null, ys);
    var y1 = Math.max.apply(null, ys);
    var scale = Math.min(maxW / (x1 - x0), maxH / (y1 - y0));
    return { scale: scale, ox: cx - ((x0 + x1) / 2) * scale, oy: cy - ((y0 + y1) / 2) * scale };
  }

  function distToSegment(p, a, b) {
    var dx = b[0] - a[0];
    var dy = b[1] - a[1];
    var t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1);
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }

  // 겨냥도의 선이 겹쳐 보이지 않는 크기인가: 꼭짓점마다 자기와 상관없는 모서리에서 9 이상 떨어져 있다
  function clear(dims, yaw) {
    var solid = G.cuboid(dims[0], dims[1], dims[2]);
    var f = frame(solid, yaw, STD_PITCH, 220, 160, 0, 0);
    var v = G.view(solid, yaw, STD_PITCH, f.scale, f.ox, f.oy);
    return v.edges.every(function (e) {
      return v.points.every(function (p, i) {
        return i === e.a || i === e.b || distToSegment(p, v.points[e.a], v.points[e.b]) >= 9;
      });
    });
  }

  // 꼭짓점 기호: start는 ㄱ이 놓이는 윗면 자리. 아랫면은 언제나 그 아래에 ㅁㅂㅅㅇ
  function labelsFor(start) {
    return G.LABELS.map(function (l, i) { return G.LABELS[(i < 4 ? 0 : 4) + (((i % 4) + (start || 0)) % 4)]; });
  }

  // 면 이름은 교과서처럼 테두리를 따라 읽는다: 윗면·아랫면은 차례대로, 옆면은 앞선 기호에서 아래로 내려가 돈다
  function faceName(id, start) {
    if (id === 'top') return 'ㄱㄴㄷㄹ';
    if (id === 'bottom') return 'ㅁㅂㅅㅇ';
    var labels = labelsFor(start);
    var top = G.faceById(id).v.filter(function (n) { return n < 4; }).map(function (n) { return G.LABELS.indexOf(labels[n]); });
    top.sort();
    return G.LABELS[top[0]] + G.LABELS[top[0] + 4] + G.LABELS[top[1] + 4] + G.LABELS[top[1]];
  }

  // 누른 곳에서 가장 가까운 모서리 (선이 모이는 곳에서 엉뚱한 선이 눌리지 않게)
  function nearestEdge(v, pt) {
    var best = null;
    var min = Infinity;
    v.edges.forEach(function (e) {
      var d = distToSegment(pt, v.points[e.a], v.points[e.b]);
      if (d < min) { min = d; best = e; }
    });
    return best;
  }

  // ───────── 입체 ─────────

  function poly(points, idx) {
    return idx.map(function (i) { return points[i][0].toFixed(1) + ',' + points[i][1].toFixed(1); }).join(' ');
  }

  // 화면에서 누른 자리를 그림 좌표로. 크기를 알 수 없으면 null
  function pointOf(svg, ev) {
    var r = ev && svg.getBoundingClientRect ? svg.getBoundingClientRect() : null;
    var box = String(svg.getAttribute('viewBox') || '').split(' ').map(Number);
    if (!r || !r.width || box.length !== 4 || typeof ev.clientX !== 'number') return null;
    return [box[0] + ((ev.clientX - r.left) / r.width) * box[2], box[1] + ((ev.clientY - r.top) / r.height) * box[3]];
  }

  // opts: { yaw, pitch, scale, ox, oy, faceClass(fi, visible), edgeClass(e)(null이면 안 그림), labels(꼭짓점 기호), vertexClass(vi, visible),
  //   sizes:[[a, b, 글자]], onFace(fi), onEdge(e), onVertex(vi) }
  function drawSolid(svg, ui, solid, opts) {
    var o = opts || {};
    var v = G.view(solid, o.yaw === undefined ? STD_YAW : o.yaw, o.pitch === undefined ? STD_PITCH : o.pitch, o.scale || 40, o.ox || 150, o.oy || 110);
    var mid = [0, 0];
    v.points.forEach(function (pt) { mid[0] += pt[0] / v.points.length; mid[1] += pt[1] / v.points.length; });
    function outward(pt, gap) {
      var dx = pt[0] - mid[0];
      var dy = pt[1] - mid[1];
      var len = Math.hypot(dx, dy) || 1;
      return [pt[0] + (dx / len) * gap, pt[1] + (dy / len) * gap];
    }
    var order = solid.faces.map(function (f, i) { return i; });
    // 안 보이는 면 → 보이는 면 순서로 (보이는 면이 위에 그려지게)
    order.sort(function (a, b) { return (v.faceVisible[a] ? 1 : 0) - (v.faceVisible[b] ? 1 : 0); });
    order.forEach(function (fi) {
      var visible = v.faceVisible[fi];
      var cls = typeof o.faceClass === 'function' ? o.faceClass(fi, visible) : (visible ? 'cc-face' : '');
      if (!cls) return;
      var p = ui.svg('polygon', { points: poly(v.points, solid.faces[fi].v), class: cls });
      if (typeof o.onFace === 'function' && visible) {
        p.addEventListener('click', function () { o.onFace(fi); });
        p.classList.add('cc-tap');
      }
      svg.appendChild(p);
    });
    v.edges.forEach(function (e) {
      var a = v.points[e.a];
      var b = v.points[e.b];
      var extra = typeof o.edgeClass === 'function' ? o.edgeClass(e) : '';
      if (extra === null) return;
      svg.appendChild(ui.svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1], class: (e.visible ? 'cc-edge' : 'cc-edge-hidden') + (extra ? ' ' + extra : '') }));
    });
    if (typeof o.onEdge === 'function') {
      v.edges.forEach(function (e) {
        var hit = ui.svg('line', { x1: v.points[e.a][0], y1: v.points[e.a][1], x2: v.points[e.b][0], y2: v.points[e.b][1], class: 'cc-hit-edge' });
        hit.addEventListener('click', function (ev) {
          var pt = pointOf(svg, ev);
          o.onEdge(pt ? nearestEdge(v, pt) : e);
        });
        svg.appendChild(hit);
      });
    }
    if (typeof o.onVertex === 'function' || typeof o.vertexClass === 'function') {
      v.points.forEach(function (pt, vi) {
        var vis = v.vertexVisible[vi];
        var cls = typeof o.vertexClass === 'function' ? o.vertexClass(vi, vis) : 'cc-vertex';
        if (!cls) return;
        svg.appendChild(ui.svg('circle', { cx: pt[0], cy: pt[1], r: 6, class: cls + (vis ? '' : ' cc-vertex-hidden') }));
        if (typeof o.onVertex === 'function') {
          var hitV = ui.svg('circle', { cx: pt[0], cy: pt[1], r: 18, class: 'cc-hit-vertex' });
          hitV.addEventListener('click', function () { o.onVertex(vi); });
          svg.appendChild(hitV);
        }
      });
    }
    if (o.labels) {
      v.points.forEach(function (pt, vi) {
        var at = outward(pt, 14);
        ui.text(svg, at[0], at[1], o.labels[vi], 'mx-label cc-vlabel' + (v.vertexVisible[vi] ? '' : ' cc-vlabel-hidden'));
      });
    }
    (o.sizes || []).forEach(function (z) {
      var a = v.points[z[0]];
      var b = v.points[z[1]];
      // 선에서 바깥쪽으로 곧게 떨어뜨린다 (가로로 긴 글자라 옆으로 갈수록 더)
      var m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      var len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      var nx = (b[1] - a[1]) / len;
      var ny = -(b[0] - a[0]) / len;
      if (nx * (m[0] - mid[0]) + ny * (m[1] - mid[1]) < 0) { nx = -nx; ny = -ny; }
      ui.text(svg, m[0] + nx * (12 + 12 * Math.abs(nx)), m[1] + ny * 14, z[2], 'mx-label cc-size');
    });
    return v;
  }

  // 길이를 적을 모서리: 바깥 테두리에 있는 것만. 가로·세로는 아래쪽, 높이는 왼쪽
  function sizeEdges(solid, yaw, groups) {
    var v = G.view(solid, yaw, STD_PITCH, 1, 0, 0);
    function rim(a, b) {
      return solid.faces.filter(function (f, i) { return v.faceVisible[i] && f.v.indexOf(a) >= 0 && f.v.indexOf(b) >= 0; }).length === 1;
    }
    return groups.map(function (g) {
      var list = g.edges.filter(function (e) { return rim(e[0], e[1]); });
      list.sort(function (p, q) {
        var i = g.up ? 0 : 1;
        var a = v.points[p[0]][i] + v.points[p[1]][i];
        var b = v.points[q[0]][i] + v.points[q[1]][i];
        return g.up ? a - b : b - a;
      });
      return [list[0][0], list[0][1], g.text];
    });
  }

  var AXES = [[[0, 3], [1, 2], [4, 7], [5, 6]], [[0, 4], [1, 5], [2, 6], [3, 7]], [[0, 1], [2, 3], [4, 5], [6, 7]]];

  function axisOf(a, b) {
    for (var i = 0; i < 3; i += 1) if (AXES[i].some(function (e) { return e[0] === a && e[1] === b; })) return i;
    return -1;
  }

  function cm(n) { return n + ' cm'; }

  // 1관의 다른 도형. 길이 자료: 삼각기둥 [밑변, 옆변, 깊이] · 사다리꼴 기둥 [아랫변, 윗변, 깊이]
  function otherShape(kind, sizes) {
    var z = sizes || (kind === 'triPrism' ? [5, 5, 4] : [6, 3, 4]);
    if (kind === 'triPrism') {
      return {
        solid: G.triangularPrism(z[0], Math.sqrt(z[1] * z[1] - (z[0] * z[0]) / 4), z[2]),
        groups: [{ edges: [[0, 1], [3, 4]] }, { edges: [[0, 2], [3, 5], [1, 2], [4, 5]], up: true }, { edges: [[0, 3], [1, 4], [2, 5]] }]
      };
    }
    if (kind === 'trapPrism') {
      var gap = (z[0] - z[1]) / 2;
      var h = z[0] * 0.6;
      return {
        solid: {
          vertices: [[gap, h, 0], [gap, h, z[2]], [gap + z[1], h, z[2]], [gap + z[1], h, 0], [0, 0, 0], [0, 0, z[2]], [z[0], 0, z[2]], [z[0], 0, 0]],
          faces: G.FACES.map(function (f) { return { v: f.v, id: f.id }; })
        },
        groups: [{ edges: [[5, 6], [4, 7]] }, { edges: [[1, 2], [0, 3]], top: true }, { edges: [[4, 5], [6, 7]] }]
      };
    }
    return { solid: G.squarePyramid(4, 4), groups: [] };
  }

  function cylinder(svg, ui) {
    svg.appendChild(ui.svg('path', { d: 'M110 55 L110 165 A50 17 0 0 0 210 165 L210 55', class: 'cc-face-side' }));
    svg.appendChild(ui.svg('ellipse', { cx: 160, cy: 55, rx: 50, ry: 17, class: 'cc-face cc-face-top' }));
    svg.appendChild(ui.svg('path', { d: 'M110 165 A50 17 0 0 1 210 165', class: 'cc-edge-hidden' }));
  }

  // 겨냥도 하나. s: { dims, yaw, sizes, start, mark, flip, drop, bold, groups }, o: { onPick(모서리 이름), off, glow, fixed }
  function solidInto(svg, ui, s, o, box) {
    var solid = G.cuboid(s.dims[0], s.dims[1], s.dims[2]);
    var f = frame(solid, s.yaw, STD_PITCH, box[0], box[1], box[2], box[3]);
    var mark = s.mark || {};
    var kinds = s.dims.filter(function (d, i) { return s.dims.indexOf(d) === i; });
    drawSolid(svg, ui, solid, {
      yaw: s.yaw, scale: f.scale, ox: f.ox, oy: f.oy,
      labels: s.start === undefined ? null : labelsFor(s.start),
      sizes: s.sizes ? sizeEdges(solid, s.yaw, AXES.map(function (edges, i) { return { edges: edges, up: i === 1, text: cm(s.dims[i]) }; })) : null,
      faceClass: function (fi, visible) {
        if (solid.faces[fi].id === mark.face) return visible ? 'cc-face-chosen' : 'cc-face-chosen cc-face-behind';
        return visible && !s.flip && !s.bold && !s.groups && !s.drop ? 'cc-face' + (s.start === undefined ? '' : ' cc-face-soft') : '';
      },
      edgeClass: function (e) {
        var key = e.a + '-' + e.b;
        var cls = [];
        if (s.drop && s.drop.indexOf(key) >= 0) return null;
        if (s.flip && s.flip.indexOf(key) >= 0 && !o.fixed) cls.push(e.visible ? 'cc-force-dashed' : 'cc-force-solid');
        if (mark.edge === key) cls.push('cc-edge-found');
        if (s.bold) cls.push((s.bold === 'visible') === e.visible ? 'cc-edge-bold' : 'cc-edge-faint');
        if (s.groups) cls.push('cc-len-' + 'abc'.charAt(kinds.indexOf(s.dims[axisOf(e.a, e.b)])));
        if (o.off && o.off[key]) cls.push('cc-edge-off');
        if (o.glow === key) cls.push('cc-edge-glow');
        return cls.join(' ');
      },
      vertexClass: mark.vertex === undefined ? null : function (vi) { return vi === mark.vertex ? 'cc-vertex cc-vertex-found' : ''; },
      onEdge: o.onPick && s.tap === 'edge' ? function (e) { o.onPick(e.a + '-' + e.b); } : null
    });
  }

  function solidFigure(ui, s, o) {
    var b = ui.board('0 0 320 230');
    solidInto(b.svg, ui, s, o, [220, 160, 160, 112]);
    return b.wrap;
  }

  function shapeFigure(ui, s) {
    var b = ui.board('0 0 320 230');
    if (s.shape === 'cylinder') {
      cylinder(b.svg, ui);
      return b.wrap;
    }
    var x = otherShape(s.shape, s.sizes);
    var f = frame(x.solid, s.yaw, STD_PITCH, 200, 150, 160, 112);
    drawSolid(b.svg, ui, x.solid, {
      yaw: s.yaw, scale: f.scale, ox: f.ox, oy: f.oy,
      sizes: s.sizes ? x.groups.map(function (g, i) {
        if (g.top) return [g.edges[1][0], g.edges[1][1], cm(s.sizes[i])]; // 윗변은 뒤쪽 선이 바깥 테두리
        return sizeEdges(x.solid, s.yaw, [{ edges: g.edges, up: g.up, text: cm(s.sizes[i]) }])[0];
      }) : null
    });
    return b.wrap;
  }

  // 가·나·다 세 그림을 나란히 (겨냥도는 폰에서 두 칸씩, 전개도는 세 칸)
  function trio(ui, cls, list, draw) {
    var row = ui.el('div', 'cc-trio ' + cls);
    list.forEach(function (item, i) {
      var cell = ui.el('div', 'cc-trio-cell');
      cell.appendChild(ui.el('div', 'cc-trio-name', ['가', '나', '다'][i]));
      cell.appendChild(draw(item));
      row.appendChild(cell);
    });
    return row;
  }

  function threeFigure(ui, s) {
    return trio(ui, 'cc-trio-solid', s.figs, function (g) {
      var b = ui.board('0 0 200 150');
      solidInto(b.svg, ui, { dims: s.dims, yaw: s.yaw, flip: g.flip, drop: g.drop }, {}, [180, 130, 100, 75]);
      return b.wrap;
    });
  }

  // ── CSS 3D 접기: 첫 칸을 바닥에 두고 이웃 칸을 경첩(붙은 모서리)으로 90° 접는다 ──
  // faceContent(i) → 칸 안에 넣을 노드(선택). 반환: { wrap, fold(), unfold() }
  function foldView(el, cells, faceContent) {
    var info = G.foldNet(cells);
    var wrap = el('div', 'cc-fold-wrap');
    var scene = el('div', 'cc-fold-scene');
    wrap.appendChild(scene);
    var minC = Math.min.apply(null, cells.map(function (c) { return c[0]; }));
    var maxC = Math.max.apply(null, cells.map(function (c) { return c[0]; }));
    var minR = Math.min.apply(null, cells.map(function (c) { return c[1]; }));
    var maxR = Math.max.apply(null, cells.map(function (c) { return c[1]; }));
    scene.style.width = (maxC - minC + 1) * S + 'px';
    scene.style.height = (maxR - minR + 1) * S + 'px';
    // 접으면 상자가 첫 칸 자리에 생기므로, 그 칸이 판 가운데로 오게 옮길 거리
    scene.style.setProperty('--cc-dx', (((maxC - minC + 1) * S) / 2 - ((cells[0][0] - minC) * S + S / 2)) + 'px');
    scene.style.setProperty('--cc-dy', (((maxR - minR + 1) * S) / 2 - ((cells[0][1] - minR) * S + S / 2)) + 'px');
    var nodes = cells.map(function (c, i) {
      var d = el('div', 'cc-fold-face');
      d.style.width = S + 'px';
      d.style.height = S + 'px';
      if (typeof faceContent === 'function') {
        var inner = faceContent(i);
        if (inner) d.appendChild(inner);
      }
      return d;
    });
    var ROT = {
      right: { origin: 'left center', pos: [S, 0], tf: function (a) { return 'rotateY(' + (-a) + 'deg)'; } },
      left: { origin: 'right center', pos: [-S, 0], tf: function (a) { return 'rotateY(' + a + 'deg)'; } },
      down: { origin: 'center top', pos: [0, S], tf: function (a) { return 'rotateX(' + a + 'deg)'; } },
      up: { origin: 'center bottom', pos: [0, -S], tf: function (a) { return 'rotateX(' + (-a) + 'deg)'; } }
    };
    nodes.forEach(function (d, i) {
      if (i === 0) {
        d.style.left = (cells[0][0] - minC) * S + 'px';
        d.style.top = (cells[0][1] - minR) * S + 'px';
        scene.appendChild(d);
        return;
      }
      var r = ROT[info.hinge[i].dir];
      d.style.left = r.pos[0] + 'px';
      d.style.top = r.pos[1] + 'px';
      d.style.transformOrigin = r.origin;
      nodes[info.parent[i]].appendChild(d);
    });

    function setAngle(a) {
      nodes.forEach(function (d, i) {
        if (i === 0) return;
        d.style.transform = ROT[info.hinge[i].dir].tf(a);
      });
      wrap.classList.toggle('is-folded', a > 0);
    }

    setAngle(0);
    return {
      wrap: wrap,
      fold: function () { setAngle(90); },
      unfold: function () { setAngle(0); },
      isFolded: function () { return wrap.classList.contains('is-folded'); }
    };
  }

  // ───────── 평평한 전개도 ─────────

  // 정사각형 칸 전개도. opts: { cellClass(i), onCell(i), label(i), points: [[x, y, 글자]] }
  function drawNet(ui, cells, opts) {
    var o = opts || {};
    var U = 40;
    var cols = Math.max.apply(null, cells.map(function (c) { return c[0]; })) + 1;
    var rows = Math.max.apply(null, cells.map(function (c) { return c[1]; })) + 1;
    var b = ui.board('-16 -16 ' + (cols * U + 32) + ' ' + (rows * U + 32), 'cc-net-board');
    b.wrap.style.maxWidth = cols * 56 + 60 + 'px'; // 모양이 달라도 칸 크기가 비슷하게
    cells.forEach(function (c, i) {
      var r = ui.svg('rect', { x: c[0] * U, y: c[1] * U, width: U, height: U, class: 'cc-net-cell ' + (typeof o.cellClass === 'function' ? o.cellClass(i) : '') });
      if (typeof o.onCell === 'function') {
        r.classList.add('cc-tap');
        r.addEventListener('click', function () { o.onCell(i); });
      }
      b.svg.appendChild(r);
      var lab = typeof o.label === 'function' ? o.label(i) : '';
      if (lab) ui.text(b.svg, c[0] * U + U / 2, c[1] * U + U / 2, lab, 'mx-label mx-label-lg');
    });
    (o.points || []).forEach(function (p) {
      b.svg.appendChild(ui.svg('circle', { cx: p[0] * U, cy: p[1] * U, r: 3.5, class: 'cc-net-point' }));
      ui.text(b.svg, p[0] * U + 9, p[1] * U - 9, p[2], 'mx-label mx-label-sm mx-label-purple');
    });
    return b.wrap;
  }

  // 칠한 칸·끈 칸·반짝이는 칸
  function pickClass(s, o, i) {
    if (i === s.color) return 'cc-net-selected';
    if (o.glow === String(i)) return 'cc-net-mate';
    return o.off && o.off[i] ? 'cc-net-off' : '';
  }

  function netFigure(ui, s, o) {
    var values = s.values || {};
    return drawNet(ui, s.cells, {
      cellClass: function (i) { return s.ask === i ? 'cc-net-ask' : values[i] !== undefined ? 'cc-net-filled' : s.values ? 'cc-net-blank' : pickClass(s, o, i); },
      label: function (i) { return s.ask === i ? '?' : values[i] !== undefined ? String(values[i]) : ''; },
      onCell: o.onPick && s.tap === 'cell' ? function (i) { if (i !== s.color) o.onPick(String(i)); } : null,
      points: s.points
    });
  }

  function netsFigure(ui, s) {
    return trio(ui, 'cc-trio-net', s.figs, function (cells) {
      var b = ui.board('-2 -2 204 204');
      var cols = Math.max.apply(null, cells.map(function (c) { return c[0]; })) + 1;
      var rows = Math.max.apply(null, cells.map(function (c) { return c[1]; })) + 1;
      var u = Math.min(44, 200 / Math.max(cols, rows));
      cells.forEach(function (c) {
        b.svg.appendChild(ui.svg('rect', { x: 100 + (c[0] - cols / 2) * u, y: 100 + (c[1] - rows / 2) * u, width: u, height: u, class: 'cc-net-cell cc-net-thick' }));
      });
      return b.wrap;
    });
  }

  // 변의 두 끝점
  function sideLine(r, side) {
    if (side === 'top') return [r.x, r.y, r.x + r.w, r.y];
    if (side === 'bottom') return [r.x, r.y + r.h, r.x + r.w, r.y + r.h];
    if (side === 'left') return [r.x, r.y, r.x, r.y + r.h];
    return [r.x + r.w, r.y, r.x + r.w, r.y + r.h];
  }

  // 상자 전개도. 길이와 ?는 그 변의 안쪽에 적는다
  function boxFigure(ui, s, o) {
    var W = Math.max.apply(null, s.rects.map(function (r) { return r.x + r.w; }));
    var H = Math.max.apply(null, s.rects.map(function (r) { return r.y + r.h; }));
    var u = Math.min(300 / W, 300 / H);
    var b = ui.board([(W * u - 320) / 2, -10, 320, H * u + 20].join(' '));
    s.rects.forEach(function (r, i) {
      var node = ui.svg('rect', { x: r.x * u, y: r.y * u, width: r.w * u, height: r.h * u, class: 'cc-net-cell ' + (s.colors ? s.colors[i] || '' : pickClass(s, o, i)) });
      if (o.onPick && s.tap === 'rect' && i !== s.color) {
        node.classList.add('cc-tap');
        node.addEventListener('click', function () { o.onPick(String(i)); });
      }
      b.svg.appendChild(node);
    });
    function mark(at, cls) { // 어느 변의 길이인지 선으로 짚는다
      var l = sideLine(s.rects[at.rect], at.side);
      b.svg.appendChild(ui.svg('line', { x1: l[0] * u, y1: l[1] * u, x2: l[2] * u, y2: l[3] * u, class: cls }));
    }
    (s.sizes || []).forEach(function (z) { mark(z, 'cc-size-line'); });
    if (s.ask) mark(s.ask, 'cc-ask-line');
    (s.meet || []).forEach(function (m) { mark(m, 'cc-meet-line'); });
    function write(at, text, cls) {
      var l = sideLine(s.rects[at.rect], at.side);
      var gap = Math.min(text === '?' ? 14 : 27, s.rects[at.rect].w * u / 2);
      var dx = at.side === 'left' ? gap : at.side === 'right' ? -gap : 0;
      var dy = at.side === 'top' ? 13 : at.side === 'bottom' ? -13 : 0;
      ui.text(b.svg, ((l[0] + l[2]) / 2) * u + dx, ((l[1] + l[3]) / 2) * u + dy, text, cls);
    }
    (s.sizes || []).forEach(function (z) { write(z, z.text, 'mx-label cc-size'); });
    if (s.ask) write(s.ask, '?', 'mx-label mx-label-lg mx-label-purple');
    (s.names || []).forEach(function (n, i) {
      var r = s.rects[i];
      ui.text(b.svg, (r.x + r.w / 2) * u, (r.y + r.h / 2) * u, n, 'mx-label mx-label-sm');
    });
    return b.wrap;
  }

  // 접기·펼치기 버튼. 글자는 지금 접힌 상태를 보고 정한다 (다른 곳에서 접어도 맞게).
  function foldButton(ui, fv) {
    function label() {
      return fv.isFolded() ? '📄 다시 펼치기' : '📦 접어 보기';
    }
    var btn = ui.button(label(), 'mx-btn', function () {
      if (fv.isFolded()) fv.unfold();
      else fv.fold();
      btn.textContent = label();
    });
    btn.syncLabel = function () { btn.textContent = label(); };
    return btn;
  }

  var PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };

  function pipFace(el, n) {
    var g = el('div', 'cc-pips');
    for (var i = 0; i < 9; i += 1) g.appendChild(el('span', PIPS[n] && PIPS[n].indexOf(i) >= 0 ? 'cc-pip on' : 'cc-pip'));
    return g;
  }

  // 접어 보는 전개도: 칠한 칸·적힌 눈·? 를 그대로 달고 접힌다
  function foldFigure(ui, s) {
    var wrap = ui.el('div');
    var fv = foldView(ui.el, s.cells, function (i) {
      if (s.values && s.values[i] !== undefined) return pipFace(ui.el, s.values[i]);
      if (s.ask === i) return ui.el('span', 'cc-fold-ask', '?');
      return i === s.color ? ui.el('span', 'cc-fold-color') : null;
    });
    wrap.appendChild(fv.wrap);
    var row = ui.el('div', 'mx-btn-row');
    row.appendChild(foldButton(ui, fv));
    wrap.appendChild(row);
    wrap.fold = function () { fv.fold(); row.firstChild.syncLabel(); };
    return wrap;
  }

  function rectFigure(ui, s) {
    var b = ui.board('0 0 320 170');
    var u = Math.min(200 / s.w, 120 / s.h);
    var w = s.w * u;
    var h = s.h * u;
    b.svg.appendChild(ui.svg('rect', { x: 160 - w / 2, y: 80 - h / 2, width: w, height: h, class: 'cc-face-chosen' }));
    ui.text(b.svg, 160, 80 + h / 2 + 14, cm(s.w), 'mx-label cc-size');
    ui.text(b.svg, 160 - w / 2 - 26, 80, cm(s.h), 'mx-label cc-size');
    return b.wrap;
  }

  // 직육면체 바구니 안에 정육면체 바구니가 들어 있는 그림
  function vennFigure(ui) {
    var outer = ui.el('div', 'cc-basket cc-basket-outer');
    outer.appendChild(ui.el('div', 'cc-basket-title', '📦 직육면체'));
    var inner = ui.el('div', 'cc-basket cc-basket-inner');
    inner.appendChild(ui.el('div', 'cc-basket-title', '🎲 정육면체'));
    outer.appendChild(inner);
    return outer;
  }

  var FIGURES = {
    solid: solidFigure, shape: shapeFigure, three: threeFigure, net: netFigure, dice: netFigure, points: netFigure,
    nets: netsFigure, box: boxFigure, fold: foldFigure, rect: rectFigure, venn: vennFigure
  };

  // 문제 자료 하나 → 그림 하나
  function figure(ui, s, o) { return FIGURES[s.type](ui, s, o || {}); }

  global.CuboidDraw = {
    STD_YAW: STD_YAW,
    STD_PITCH: STD_PITCH,
    frame: frame,
    clear: clear,
    labelsFor: labelsFor,
    faceName: faceName,
    nearestEdge: nearestEdge,
    drawSolid: drawSolid,
    drawNet: drawNet,
    foldView: foldView,
    foldButton: foldButton,
    pipFace: pipFace,
    figure: figure
  };
})(typeof window !== 'undefined' ? window : globalThis);
