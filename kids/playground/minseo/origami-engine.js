// 종이접기 엔진 (window.OrigamiEngine): 「어디를 잡아 어디로 옮겼는지」만 받아 종이 조각·겹친 순서·접힌 자리를 계산한다.
// 화면·저장·보상을 모르는 순수 계산이다. 순서 자료는 origami-folds.js, 그리기는 origami-fold.js, 형식 설명은 docs/origami_spec.md.
// 좌표: 색종이는 [-1,1] 정사각형, y가 위쪽. 조각(face)은 종이 좌표 poly와 지금 자리로 옮기는 m을 갖고, faces 배열 순서가 아래→위 겹침 순서다.
(function () {
  'use strict';
  const EPS = 1e-6;
  const at = (m, p) => [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
  const mul = (n, m) => [n[0] * m[0] + n[2] * m[1], n[1] * m[0] + n[3] * m[1], n[0] * m[2] + n[2] * m[3], n[1] * m[2] + n[3] * m[3], n[0] * m[4] + n[2] * m[5] + n[4], n[1] * m[4] + n[3] * m[5] + n[5]];
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const area = P => { let s = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - a[1] * b[0]; } return s / 2; };
  const side = (l, p) => (p[0] - l.p[0]) * l.n[0] + (p[1] - l.p[1]) * l.n[1];
  const placed = f => f.poly.map(p => at(f.m, p));

  /** 잡은 점이 놓은 점에 겹치게 하는 접는 선. n은 움직이는 쪽을 가리킨다. */
  function foldLine(from, to) {
    const d = dist(from, to);
    return { p: mid(from, to), n: [(from[0] - to[0]) / d, (from[1] - to[1]) / d] };
  }
  function mirror(l) {
    const [x, y] = l.n, k = 2 * (x * l.p[0] + y * l.p[1]);
    return [1 - 2 * x * x, -2 * x * y, -2 * x * y, 1 - 2 * y * y, x * k, y * k];
  }
  /** 볼록한 조각을 선의 한쪽(sign)만 남긴다. d는 꼭짓점마다 선까지의 거리. */
  function half(poly, d, sign) {
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const j = (i + 1) % poly.length, a = d[i] * sign, b = d[j] * sign;
      if (a >= -EPS) out.push(poly[i]);
      if ((a > EPS && b < -EPS) || (a < -EPS && b > EPS)) { const t = a / (a - b); out.push([poly[i][0] + (poly[j][0] - poly[i][0]) * t, poly[i][1] + (poly[j][1] - poly[i][1]) * t]); }
    }
    const clean = out.filter((p, i) => dist(p, out[(i + 1) % out.length]) > EPS);
    return clean.length > 2 && Math.abs(area(clean)) > 1e-11 ? clean : null;
  }
  function overlap(A, B) {
    if (area(B) < 0) B = [...B].reverse();
    let P = A;
    for (let i = 0; i < B.length && P; i++) {
      const a = B[i], b = B[(i + 1) % B.length], n = [a[1] - b[1], b[0] - a[0]], k = Math.hypot(...n), l = { p: a, n: [n[0] / k, n[1] / k] };
      P = half(P, P.map(p => side(l, p)), 1);
    }
    return P ? Math.abs(area(P)) > 1e-4 : false;
  }
  function near(P, p) { // 점과 조각 사이 거리 (안이면 0)
    const s = Math.sign(area(P)); let inside = true, best = Infinity;
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ab = [b[0] - a[0], b[1] - a[1]], ap = [p[0] - a[0], p[1] - a[1]];
      if ((ab[0] * ap[1] - ab[1] * ap[0]) * s < 0) inside = false;
      const t = Math.max(0, Math.min(1, (ab[0] * ap[0] + ab[1] * ap[1]) / (ab[0] ** 2 + ab[1] ** 2)));
      best = Math.min(best, dist(p, [a[0] + ab[0] * t, a[1] + ab[1] * t]));
    }
    return inside ? 0 : best;
  }

  /** 새 종이. diamond면 꼭짓점이 위로 오게 마름모로 놓는다. half는 가로·세로 길이의 절반(긴 종이). */
  function sheet(diamond, [w, h] = [1, 1]) {
    const k = Math.SQRT1_2;
    return { faces: [{ id: 1, poly: [[-w, -h], [w, -h], [w, h], [-w, h]], m: diamond ? [k, k, -k, k, 0, 0] : [1, 0, 0, 1, 0, 0], up: true }], hinges: [], next: 2 };
  }

  /**
   * 접는 선으로 조각을 나누고 움직일 조각을 고른다. 아직 움직이지 않은 상태(pre)를 돌려준다.
   * 한 겹만 잡아도, 접는 쪽에서 붙어 있는 조각과 그 위를 덮은 조각은 찢어지지 않게 함께 움직인다.
   */
  function split(state, step, op) {
    const line = foldLine(step.from, step.to), F = state.faces, byId = new Map(F.map((f, i) => [f.id, i]));
    const pos = F.map(f => half(f.poly, placed(f).map(p => side(line, p)), 1));
    const posNow = F.map((f, i) => pos[i] && pos[i].map(p => at(f.m, p)));
    const move = new Set();
    if (step.all) F.forEach((f, i) => pos[i] && move.add(i));
    else {
      const grab = step.grab ?? step.from, gap = posNow.map(P => P ? near(P, grab) : Infinity), best = Math.min(...gap), todo = [];
      for (let i = F.length - 1; i >= 0 && todo.length < (step.ply ?? 1); i--) if (gap[i] <= best + 1e-4) todo.push(i); // 맨 위에서 ply겹
      while (todo.length) {
        const i = todo.pop(); if (move.has(i) || !pos[i]) continue; move.add(i);
        for (const h of state.hinges) {
          const other = h.a === F[i].id ? h.b : h.b === F[i].id ? h.a : 0;
          if (other && Math.max(side(line, at(F[i].m, h.p)), side(line, at(F[i].m, h.q))) > EPS) todo.push(byId.get(other));
        }
        for (let j = i + 1; j < F.length; j++) if (!move.has(j) && pos[j] && overlap(posNow[i], posNow[j])) todo.push(j);
      }
    }
    return divide(state, line, move, op);
  }
  /** 고른 조각(move: faces의 자리 번호)만 선에서 나눈다. n 쪽 조각이 움직이는 묶음이 된다. */
  function divide(state, line, move, op) {
    const F = state.faces, byId = new Map(F.map((f, i) => [f.id, i])), D = F.map(f => placed(f).map(p => side(line, p)));
    const pos = F.map((f, i) => half(f.poly, D[i], 1)), neg = F.map((f, i) => half(f.poly, D[i], -1));
    let next = state.next; const faces = [], parts = new Map(), moving = new Set(), hinges = [], marks = [];
    F.forEach((f, i) => {
      if (!move.has(i) || !pos[i]) { faces.push(f); return; }
      if (!neg[i]) { faces.push(f); moving.add(f.id); return; }
      const a = { ...f, poly: neg[i] }, b = { ...f, id: next++, poly: pos[i] };
      faces.push(a, b); moving.add(b.id); parts.set(f.id, [a.id, b.id]);
      const cut = pos[i].filter(p => Math.abs(side(line, at(f.m, p))) < 1e-5);
      if (cut.length > 1) { hinges.push({ a: a.id, b: b.id, p: cut[0], q: cut[cut.length - 1], ang: 0, op }); marks.push(...cut.map(p => at(f.m, p))); }
    });
    for (const h of state.hinges) {
      if (!parts.has(h.a) && !parts.has(h.b)) {
        hinges.push({ ...h });
        if (moving.has(h.a) !== moving.has(h.b)) { const m = F[byId.get(h.a)].m; marks.push(at(m, h.p), at(m, h.q)); }
        continue;
      }
      const m = F[byId.get(h.a)].m, dp = side(line, at(m, h.p)), dq = side(line, at(m, h.q)), segs = [];
      if (dp * dq < -EPS * EPS && Math.min(Math.abs(dp), Math.abs(dq)) > EPS) {
        const t = dp / (dp - dq), c = [h.p[0] + (h.q[0] - h.p[0]) * t, h.p[1] + (h.q[1] - h.p[1]) * t];
        segs.push([h.p, c, dp], [c, h.q, dq]);
      } else segs.push([h.p, h.q, Math.abs(dp) > Math.abs(dq) ? dp : dq]);
      for (const [p, q, d] of segs) { const part = id => parts.has(id) ? parts.get(id)[d > 0 ? 1 : 0] : id; hinges.push({ ...h, a: part(h.a), b: part(h.b), p, q }); }
    }
    return { pre: { faces, hinges, next }, moving, line, marks };
  }

  /** 양쪽을 한 번에 접는 단계의 반대쪽 (pair = 세로 가운데 선의 x, level = 가로 가운데 선의 y, turn = 한가운데 점을 돌아 마주 보는 귀퉁이, four = 네 귀퉁이). 모두 없으면 그 단계 하나뿐이다. */
  function sides(step) {
    const around = go => { const way = one => ({ ...one, from: go(one.from), to: go(one.to), grab: one.grab && go(one.grab), ...(one.lift && { lift: way(one.lift) }), ...(one.slit && { slit: way(one.slit) }) }); return way(step); };
    if (step.four) return [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([c, s]) => around(([x, y]) => [x * c - y * s, x * s + y * c]));
    if (step.turn) { const [cx, cy] = step.turn; return [step, around(([x, y]) => [2 * cx - x, 2 * cy - y])]; }
    if (step.pair == null && step.level == null) return [step];
    const flip = p => p && (step.pair != null ? [2 * step.pair - p[0], p[1]] : [p[0], 2 * step.level - p[1]]);
    return [step, { ...step, from: flip(step.from), to: flip(step.to), grab: flip(step.grab) }];
  }
  /** 접는 화면용: 나눠 놓은 종이(pre)와 함께 움직일 묶음들(parts) */
  function cut(state, step, op) {
    const parts = []; let pre = state;
    for (const one of sides(step)) { const c = split(pre, one, op); pre = c.pre; parts.push({ moving: c.moving, line: c.line, marks: c.marks }); }
    return { pre, parts };
  }

  /** 접고 난 상태. crease면 접은 자국만 남긴다. */
  function finish({ pre, moving, line }, step, op) {
    if (step.crease) return pre;
    const R = mirror(line), stay = pre.faces.filter(f => !moving.has(f.id));
    const gone = pre.faces.filter(f => moving.has(f.id)).map(f => ({ ...f, m: mul(R, f.m), up: !f.up })).reverse();
    const upOf = new Map(pre.faces.map(f => [f.id, f.up]));
    const hinges = pre.hinges.map(h => moving.has(h.a) === moving.has(h.b) ? h
      : h.ang ? { ...h, ang: 0, op } : { ...h, ang: upOf.get(moving.has(h.a) ? h.b : h.a) === !step.back ? 1 : -1, op }); // 1 = 색 있는 면끼리 마주 봄
    return { faces: step.back ? [...gone, ...stay] : [...stay, ...gone], hinges, next: pre.next };
  }

  // ---------- 모아 접기: 위쪽을 끌어내리면 양옆이 안으로 오므라들어 주머니가 된다 ----------
  // from·to의 가운데 c에서 종이를 여섯 부채꼴로 본다. 0 아래(그대로) · 1,2 아래 옆(왼·오) · 3,4 위 옆(왼·오) · 5 위(내려오는 쪽).
  // 번호 순서가 접고 난 뒤의 아래→위 순서다. 아래쪽 부채꼴 밖으로 나온 종이가 없는 자리에서만 쓴다.
  function gatherCut(state, step, op) {
    const { p: c, n } = foldLine(step.from, step.to), u = [n[1], -n[0]], k = Math.SQRT1_2, side3 = v => [n[0] * k + u[0] * k * v, n[1] * k + u[1] * k * v];
    let pre = state;
    for (const l of [n, side3(1), side3(-1)]) pre = split(pre, { from: [c[0] + l[0], c[1] + l[1]], to: [c[0] - l[0], c[1] - l[1]], all: true }, op).pre;
    const zone = new Map(pre.faces.map(f => {
      const P = placed(f), g = [0, 1].map(i => P.reduce((sum, p) => sum + p[i], 0) / P.length - c[i]), a = g[0] * n[0] + g[1] * n[1], b = g[0] * u[0] + g[1] * u[1], r = b > 0 ? 1 : 0;
      return [f.id, a >= Math.abs(b) ? 5 : -a >= Math.abs(b) ? 0 : (a > 0 ? 3 : 1) + r];
    }));
    const byId = new Map(pre.faces.map(f => [f.id, f])), lines = new Map();
    for (const h of pre.hinges) {
      const [a, b] = [zone.get(h.a), zone.get(h.b)].sort(); if (a === b) continue;
      const name = a && b < 5 ? '가로' : (a + b) % 2 ? '왼쪽 아래' : '오른쪽 아래', m = byId.get(h.a).m; // 접는 선 셋: 가로, 두 대각선
      if (!lines.has(name)) lines.set(name, []);
      lines.get(name).push(at(m, h.p), at(m, h.q));
    }
    const guides = [...lines.values()].map(marks => { const far = marks.reduce((x, y) => dist(y, marks[0]) > dist(x, marks[0]) ? y : x), d = dist(far, marks[0]); return { marks, line: { p: marks[0], n: [(marks[0][1] - far[1]) / d, (far[0] - marks[0][0]) / d] } }; });
    return { pre, zone, c, n, u, guides };
  }
  function gather(state, step, op) {
    const { pre, zone, c, n, u } = gatherCut(state, step, op), k = Math.SQRT1_2, flat = v => mirror({ p: c, n: [(n[0] + v * u[0]) * k, (n[1] + v * u[1]) * k] });
    const top = mirror({ p: c, n }), move = [null, flat(-1), flat(1), mul(top, flat(1)), mul(top, flat(-1)), top], stack = [[], [], [], [], [], []];
    for (const f of pre.faces) { const z = zone.get(f.id); stack[z].push(move[z] ? { ...f, m: mul(move[z], f.m), up: z === 3 || z === 4 ? f.up : !f.up } : f); }
    for (const z of [1, 2, 5]) stack[z].reverse();
    const upOf = new Map(pre.faces.map(f => [f.id, f.up]));
    const hinges = pre.hinges.map(h => {
      const a = zone.get(h.a), b = zone.get(h.b); if (a === b) return h;
      const valley = !a || !b || a === 5 || b === 5; // 대각선은 골, 가로선은 산
      return { ...h, ang: upOf.get(h.a) === valley ? 1 : -1, op };
    });
    return { faces: stack.flat(), hinges, next: pre.next };
  }
  /** 모아 접는 도중(turn: 0~π) 여섯 부채꼴이 놓이는 자리. 종이가 늘어나거나 휘지 않는 움직임이다. */
  function gatherPose({ c, n, u }, turn) {
    const s2 = Math.sin(turn / 2) ** 2, phi = Math.atan2(Math.SQRT2 * Math.sin(turn), 1 - 3 * s2), top = spin(c, u, turn);
    const low = v => spin(c, [v * u[0] - n[0], v * u[1] - n[1]], v * phi), high = v => mul3(top, spin(c, [v * u[0] + n[0], v * u[1] + n[1]], -v * phi));
    return [spin(c, u, 0), low(-1), low(1), high(-1), high(1), top];
  }

  /** 겹친 순서로 산·골을 다시 정한다: 어긋나 있으면 아래에 깔린 조각의 어느 면이 맞닿는지가 방향이다. */
  function refold(faces, hinges, op) {
    const place = new Map(faces.map((f, i) => [f.id, i]));
    return hinges.map(h => {
      const a = place.get(h.a), b = place.get(h.b), ang = faces[a].up === faces[b].up ? 0 : faces[Math.min(a, b)].up ? 1 : -1;
      return ang === h.ang ? h : { ...h, ang, op };
    });
  }

  // ---------- 꽃잎 접기: 맨 앞 한 겹의 끝을 들어 올리면 양옆이 가운데로 모인다 ----------
  // from(끝)을 to로 올린다. side는 왼쪽 옆 모서리, 오른쪽은 거울로 구한다. 옆 모서리를 가운데로 접은 선과 가로선은 앞 단계에서 접어 둔 것을 쓴다.
  // 움직이는 곳: 1,2 아래 겹의 옆 세모(왼·오) · 3 가운데 세모 · 4,5 앞 겹의 옆 세모(왼·오, 들린 끝의 앞을 덮는다). 0은 그대로. 번호 순서가 접고 난 뒤의 아래→위 순서다.
  function petalCut(state, step) {
    const { p: c, n } = foldLine(step.from, step.to), corners = [step.side, at(mirror({ p: c, n: [n[1], -n[0]] }), step.side)], kites = corners.map(p => foldLine(p, c));
    const spot = new Map(state.faces.map(f => {
      const P = placed(f), g = [0, 1].map(i => P.reduce((sum, p) => sum + p[i], 0) / P.length);
      return [f.id, side({ p: c, n }, g) < 0 ? 0 : side(kites[0], g) > 0 ? 1 : side(kites[1], g) > 0 ? 2 : 3];
    }));
    const zone = new Map(state.faces.map(f => [f.id, 0])), first = state.faces.findLast(f => spot.get(f.id) === 3), todo = [[first.id, 3]];
    while (todo.length) {
      const [id, z] = todo.pop(); if (zone.get(id)) continue; zone.set(id, z);
      for (const h of state.hinges) {
        const other = h.a === id ? h.b : h.b === id ? h.a : 0, s = spot.get(other); if (!s) continue;
        if (z === 3) { if (!h.ang) todo.push([other, s === 3 ? 3 : s + 3]); }
        else if (s === spot.get(id)) todo.push([other, h.ang && z > 3 ? z - 3 : z]);
      }
    }
    const pivots = kites.map(k => { const t = -side({ p: c, n }, step.from) / (k.n[1] * n[0] - k.n[0] * n[1]); return [step.from[0] + k.n[1] * t, step.from[1] - k.n[0] * t]; }); // 옆 접는 선과 가로선이 만나는 곳
    const guides = [[pivots[0], pivots[1]], [step.from, pivots[0]], [step.from, pivots[1]]].map(([a, b]) => { const d = dist(a, b); return { marks: [a, b], line: { p: a, n: [(a[1] - b[1]) / d, (b[0] - a[0]) / d] } }; });
    return { pre: state, zone, c, n, kites, pivots, corners, tip: step.from, guides };
  }
  function petal(state, step, op) {
    const { zone, c, n, kites } = petalCut(state, step), top = mirror({ p: c, n }), low = kites.map(mirror), move = [null, ...low, top, ...low.map(m => mul(top, m))], stack = [[], [], [], [], [], []];
    for (const f of state.faces) { const z = zone.get(f.id); stack[z].push(z ? { ...f, m: mul(move[z], f.m), up: z > 3 ? f.up : !f.up } : f); }
    for (const z of [1, 2, 3]) stack[z].reverse();
    const faces = stack.flat();
    return { faces, hinges: refold(faces, state.hinges, op), next: state.next };
  }
  /** 꽃잎을 올리는 도중(turn: 0~π) 여섯 자리. 옆 세모 둘은 옆 모서리 선에서 늘 붙어 있고 종이가 휘지 않는다. */
  function petalPose({ c, n, pivots, corners, tip }, turn) {
    const top = spin(c, [n[1], -n[0]], turn), h = turn / 2, out = [spin(c, n, 0), 0, 0, top, 0, 0];
    corners.forEach((corner, i) => {
      const A = pivots[i], unit = p => { const d = dist(p, A); return [(p[0] - A[0]) / d, (p[1] - A[1]) / d]; }, inward = unit(c), a = unit(tip), e = unit(corner);
      const cb = a[0] * inward[0] + a[1] * inward[1], sb = a[0] * n[0] + a[1] * n[1], N = [sb * Math.cos(h), -cb * Math.cos(h), -cb * Math.sin(h)], k = 2 * N[0] / (N[0] ** 2 + N[1] ** 2 + N[2] ** 2);
      const edge = [1 - k * N[0], -k * N[1], -k * N[2]], ea = e[0] * a[0] + e[1] * a[1], q = [e[0] - ea * a[0], e[1] - ea * a[1]], flat = [edge[0] * inward[0] + edge[1] * n[0], edge[0] * inward[1] + edge[1] * n[1]];
      const phi = Math.atan2(edge[2] * Math.hypot(...q), flat[0] * q[0] + flat[1] * q[1]) * Math.sign(a[0] * e[1] - a[1] * e[0]);
      out[1 + i] = spin(A, a, phi); out[4 + i] = mul3(top, spin(A, a, -phi));
    });
    return out;
  }

  // ---------- 안으로 넣어 접기: 두 겹 사이로 끝을 밀어 넣어 다른 쪽으로 뺀다 (목·꼬리·머리) ----------
  // hip을 축으로 끝을 from에서 to까지 돌린다. 도중에 멈춘 모습도 접는 선만 다른 같은 접기라서, 어느 순간이나 진짜로 접히는 모양이다.
  const turned = ([x, y], [cx, cy], a) => [cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a), cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a)];
  function swing({ from, to, hip }) { const a = [from[0] - hip[0], from[1] - hip[1]], b = [to[0] - hip[0], to[1] - hip[1]]; return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]); }
  /** 끝을 t(0~1)만큼만 돌린 단계 */
  const partway = (step, t) => ({ ...step, to: turned(step.from, step.hip, swing(step) * t) });
  function tuckCut(state, step, op) {
    const { from, hip } = step, a = swing(step), mid = [(from[0] + hip[0]) / 2, (from[1] + hip[1]) / 2];
    const grab = turned(mid, hip, Math.sign(a) * Math.min(Math.abs(a) / 4, .026)); // 등선 바로 안쪽: 끝의 모든 겹이 있는 자리
    const cut = split(state, { ...step, grab, ply: Infinity }, op), order = cut.pre.faces.map(f => f.id), leg = order.filter(id => cut.moving.has(id)), half = leg.length / 2;
    const back = new Set(leg.slice(0, half)), rest = order.filter(id => !cut.moving.has(id));
    // 끼울 자리: 끝이 붙어 있던 뒤쪽 종이(접히지 않고 이어진 조각까지) 바로 위
    const behind = new Set(), todo = [...back];
    while (todo.length) {
      const id = todo.pop();
      for (const h of cut.pre.hinges) { const other = h.a === id ? h.b : h.b === id ? h.a : 0; if (other && !h.ang && !cut.moving.has(other) && !behind.has(other)) { behind.add(other); todo.push(other); } }
    }
    const slot = Math.max(...[...behind].map(id => rest.indexOf(id))) + 1;
    return { ...cut, below: new Set(rest.slice(0, slot)), back };
  }
  function tuck(state, step, op) {
    const { pre, moving, line, below, back } = tuckCut(state, step, op), R = mirror(line), fold = f => ({ ...f, m: mul(R, f.m), up: !f.up });
    const pick = test => pre.faces.filter(test), faces = [...pick(f => below.has(f.id)), ...pick(f => back.has(f.id)).map(fold).reverse(), ...pick(f => moving.has(f.id) && !back.has(f.id)).map(fold).reverse(), ...pick(f => !moving.has(f.id) && !below.has(f.id))];
    return { faces, hinges: refold(faces, pre.hinges, op), next: pre.next };
  }

  // ---------- 벌려 펴기: 아래가 벌어진 세모(모자)의 앞뒤를 벌리고 양 끝을 모아 네모로 눕힌다 ----------
  // apex가 막힌 꼭대기, from이 오른쪽 끝, to가 두 끝이 만나는 자리. 접고 나면 보는 쪽이 옆으로 90도 돌아 오른쪽 반이 앞면이 된다.
  /** 앞 주머니와 뒤 주머니의 경계: 꼭대기에서 비스듬히 내려오는 두 변으로만 이어진 자리 */
  function pocket(state, apex) {
    const byId = new Map(state.faces.map((f, i) => [f.id, i])), n = state.faces.length, open = new Array(n + 1).fill(true);
    for (const h of state.hinges) {
      const i = byId.get(h.a), j = byId.get(h.b), m = state.faces[i].m;
      if ([h.p, h.q].every(p => { const [x, y] = at(m, p); return Math.abs(Math.abs(x - apex[0]) - (apex[1] - y)) < 1e-5; })) continue;
      for (let k = Math.min(i, j) + 1; k <= Math.max(i, j); k++) open[k] = false;
    }
    let best = 0;
    for (let k = 1; k < n; k++) if (open[k] && Math.abs(k - n / 2) < Math.abs(best - n / 2)) best = k;
    return best;
  }
  const middleX = f => { const P = placed(f); return P.reduce((sum, p) => sum + p[0], 0) / P.length; };
  /** 자리 넷: 0 뒤 왼쪽 · 1 뒤 오른쪽 · 2 앞 왼쪽 · 3 앞 오른쪽. 가운데 세로선이 새로 접힌다. */
  function openCut(state, step, op) {
    const { apex } = step, pre = split(state, { from: [apex[0] + 1, apex[1]], to: [apex[0] - 1, apex[1]], all: true }, op).pre, k = pocket(pre, apex);
    return { pre, step, guides: [], zone: new Map(pre.faces.map((f, i) => [f.id, (i < k ? 0 : 2) + (middleX(f) > apex[0] ? 1 : 0)])) };
  }
  function open(state, step, op) {
    const { pre, zone } = openCut(state, step, op), [x, y] = step.apex, k = Math.SQRT1_2, flip = [-1, 0, 0, 1, 2 * x, 0];
    const turn = [k, -k, k, k, x - k * x - k * y, y + k * x - k * y], move = [mul(flip, mul(turn, flip)), mul(flip, turn), mul(turn, flip), turn];
    const group = z => pre.faces.filter(f => zone.get(f.id) === z).map(f => ({ ...f, m: mul(move[z], f.m), up: z === 0 || z === 3 ? f.up : !f.up }));
    const over = f => { const X = placed(f).map(p => p[0] - x); return Math.min(...X) < -EPS && Math.max(...X) > EPS; }; // 반대쪽으로 넘어온 겉자락은 맨 바깥
    const stack = list => [...list.filter(f => !over(f)), ...list.filter(over)]; // 안쪽 → 바깥쪽
    const faces = [...stack([...group(2), ...group(0).reverse()]).reverse(), ...stack([...group(3), ...group(1).reverse()])];
    return { faces, hinges: refold(faces, pre.hinges, op), next: pre.next };
  }
  /** 벌리는 도중(turn: 0~π) 네 자리. 꼭대기에서 만나는 네 변의 길이와 각도가 그대로라 종이가 휘지 않는다. */
  function openPose({ step: { apex: [x, y], from } }, turn) {
    const t = turn / 2, s = Math.sin(t), r = y - from[1], sp = Math.SQRT1_2 * s, cp = Math.sqrt(1 - sp * sp), sq = Math.SQRT1_2 * Math.cos(t) / cp, cq = Math.sqrt(1 - sq * sq);
    const view = spin([x, y], [0, 1], -t), long = r * Math.SQRT2;
    return [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([side, front]) => mul3(view, carry([[x, y], [x, y - r], [x + side * r, y - r]], [[x, y, 0], [x, y - r * cp, front * r * sp], [x + side * long * sq, y - long * cq, 0]])));
  }

  // ---------- 양 끝 당기기: 꼭대기에 모인 두 끝을 양옆으로 끌어내려 뱃머리와 뱃꼬리를 만든다 ----------
  // hip이 배 밑바닥 가운데, from이 두 끝이 모인 꼭대기, to가 오른쪽 끝이 갈 자리. 끝을 다 편 모양(모자)을 구한 뒤 hip을 지나는 선에서 바깥으로 접어 올린다.
  // 돌려주는 parts는 조각마다 자리 번호: 앞이면 +4, 끝자락이면 +2, 오른쪽이면 +1 (마지막 자세에서 배를 세울 때 쓴다)
  function pull(state, step, op) {
    const { from, to, hip } = step, [x, y] = hip, r = from[1] - y, k = pocket(state, from), byId = new Map(state.faces.map(f => [f.id, f]));
    const crease = h => h.ang && [h.p, h.q].every(p => { const q = at(byId.get(h.a).m, p); return Math.abs(Math.abs(q[0] - x) - (q[1] - y)) < 1e-5; });
    const tip = new Map(), body = state.faces.find(f => f.poly.some(p => Math.hypot(...p) < 1e-5)), todo = [[body.id, false]]; // 종이 한가운데가 돛의 꼭대기다
    while (todo.length) {
      const [id, out] = todo.pop(); if (tip.has(id)) continue; tip.set(id, out);
      for (const h of state.hinges) if (h.a === id || h.b === id) todo.push([h.a === id ? h.b : h.a, crease(h) ? !out : out]);
    }
    const down = [-1, 1].map(v => mirror({ p: hip, n: [Math.SQRT1_2 * v, -Math.SQRT1_2] })), right = f => middleX(f) > x ? 1 : 0;
    const flat = list => [list.filter(f => !tip.get(f.id)), list.filter(f => tip.get(f.id)).map(f => ({ ...f, m: mul(down[right(f)], f.m), up: !f.up })).reverse()];
    const [backBody, backTips] = flat(state.faces.slice(0, k)), [frontBody, frontTips] = flat(state.faces.slice(k)), front = (frontBody[0] ?? frontTips[0]).id;
    let pre = { faces: [...backTips, ...backBody, ...frontBody, ...frontTips], hinges: state.hinges, next: state.next };
    const parts = new Map();
    for (const v of [-1, 1]) {
      const cut = split(pre, { from: [x + v * r, y], to: [x + v * Math.abs(to[0] - x), to[1]], all: true }, op), R = mirror(cut.line); pre = cut.pre;
      for (const id of cut.moving) parts.set(id, R);
    }
    const first = pre.faces.findIndex(f => f.id === front), raise = f => ({ ...f, m: mul(parts.get(f.id), f.m), up: !f.up });
    const [back, fore] = [pre.faces.slice(0, first), pre.faces.slice(first)], stay = f => !parts.has(f.id), go = f => parts.has(f.id);
    const faces = [...back.filter(go).map(raise).reverse(), ...back.filter(stay), ...fore.filter(stay), ...fore.filter(go).map(raise).reverse()], half = back.length;
    return { faces, hinges: refold(faces, pre.hinges, op), next: pre.next, parts: new Map(faces.map((f, i) => [f.id, (i < half ? 0 : 4) + (parts.has(f.id) ? 2 : 0) + right(f)])) };
  }

  // ---------- 두 장 끼우기 (딱지) ----------
  /** 둘째 종이(sheet: 2)를 to를 가운데로 90도 돌려 맨 위에 겹친다. 옆에 둔 종이(aside)가 있으면 그 위에, 없으면 지금 종이를 똑같이 하나 더 만들어 겹친다. */
  function add(state, { to: [x, y] }) {
    const under = state.aside ?? state, k = state.aside ? 0 : state.next;
    const over = state.faces.map(f => ({ ...f, id: f.id + k, sheet: 2, m: mul([0, 1, -1, 0, x + y, y - x], f.m) }));
    return { faces: [...under.faces, ...over], hinges: [...under.hinges, ...state.hinges.map(h => ({ ...h, a: h.a + k, b: h.b + k }))], next: state.next + k };
  }
  /** 지금까지 접은 종이를 옆에 두고(aside) 둘째 종이를 새로 꺼낸다 */
  const fresh = state => ({ faces: sheet().faces.map(f => ({ ...f, id: state.next, sheet: 2 })), hinges: [], next: state.next + 1, aside: state });
  /** 들어 올릴 끝. slit이 있으면 붙어 있는 겹의 한쪽만 휘어 드는 것이라, 그 선에서 나눈 n 쪽만 고른다(진짜 종이가 휘는 것을 납작한 조각으로 흉내 낸다). */
  function liftCut(state, lift, op) {
    if (!lift.slit) return split(state, lift, op);
    const top = []; for (let i = state.faces.length - 1; i >= 0 && top.length < lift.ply; i--) if (near(placed(state.faces[i]), lift.grab) < EPS) top.push(i);
    const first = divide(state, foldLine(lift.slit.from, lift.slit.to), new Set(top), op), F = first.pre.faces;
    return divide(first.pre, foldLine(lift.from, lift.to), new Set(F.map((_, i) => i).filter(i => first.moving.has(F[i].id))), op);
  }
  /** 밑으로 끼워 접기: lift로 고른 끝을 살짝 든 채 접고, 그 끝을 접은 종이 위에 다시 덮는다. 자리는 0 그대로 · 1, 3 접는 종이 · 2, 4 들었다 덮는 끝(두 곳을 함께 끼우면 3, 4까지). */
  function weaveCut(state, step, op) {
    let pre = state; const folds = [], holds = [], zone = new Map();
    for (const one of sides(step)) {
      const tip = liftCut(pre, one.lift, op), fold = split(tip.pre, one.ply ? one : { ...one, all: true }, op); pre = fold.pre;
      for (const id of fold.moving) zone.set(id, 2 * folds.length + 1);
      for (const id of tip.moving) zone.set(id, 2 * folds.length + 2);
      folds.push(fold); holds.push(tip.line);
    }
    for (const f of pre.faces) if (!zone.has(f.id)) zone.set(f.id, 0);
    return { pre, folds, holds, guides: folds, zone };
  }
  function weave(state, step, op) {
    const { pre, folds, zone } = weaveCut(state, step, op), after = folds.reduce((s, { moving, line }) => finish({ pre: s, moving, line }, step, op), pre), tip = f => zone.get(f.id) && zone.get(f.id) % 2 === 0;
    return { ...after, faces: [...after.faces.filter(f => !tip(f)), ...after.faces.filter(tip)] };
  }
  /** 끼우는 도중(turn: 0~π) 자리마다의 움직임. 4분의 3까지 접고 나머지에서 끝을 덮는다. 든 각도는 접히는 종이에 늘 닿지 않는 만큼이다. */
  function weavePose({ folds, holds }, turn) {
    const t = turn / Math.PI, a = Math.PI * Math.min(1, t / .75), up = 1.15 * Math.atan2(Math.SQRT2 * Math.sin(a / 2), Math.cos(a / 2)), down = Math.max(0, t / .25 - 3);
    const about = (l, angle) => spin(l.p, [l.n[1], -l.n[0]], angle);
    return [spin([0, 0], [1, 0], 0), ...folds.flatMap((fold, i) => [about(fold.line, a), about(holds[i], up * (1 - down))])];
  }

  function apply(state, step, op) {
    const after = act(state, step, op);
    return state.aside && step.t !== 'add' ? { ...after, aside: state.aside } : after;
  }
  function act(state, step, op) {
    if (step.t === 'fold') return sides(step).reduce((s, one) => finish(split(s, one, op), one, op), state);
    if (step.t === 'gather') return gather(state, step, op);
    if (step.t === 'petal') return petal(state, step, op);
    if (step.t === 'tuck') return tuck(state, step, op);
    if (step.t === 'open') return open(state, step, op);
    if (step.t === 'pull') return pull(state, step, op);
    if (step.t === 'add') return add(state, step);
    if (step.t === 'weave') return weave(state, step, op);
    if (step.t === 'flip') return { ...state, faces: [...state.faces].reverse().map(f => ({ ...f, m: mul([-1, 0, 0, 1, 0, 0], f.m), up: !f.up })) };
    return state;
  }
  /** 단계마다의 상태: 결과[i] = i번째 단계를 하기 전. fresh인 단계는 새 종이로 시작하고, 앞 단계를 마친 모습은 그 aside에 있다(done으로 꺼낸다). */
  function run(steps) { const out = [sheet(steps[0]?.diamond, steps[0]?.half)]; steps.forEach((s, i) => { if (s.fresh) out[i] = fresh(out[i]); out.push(apply(out[i], s, i)); }); return out; }
  const done = (steps, states, i) => steps[i + 1]?.fresh ? states[i + 1].aside : states[i + 1];

  // ---------- 3차원 (12칸: 회전 9 + 이동 3, 행 우선) ----------
  const at3 = (T, x, y, z = 0) => [T[0] * x + T[1] * y + T[2] * z + T[9], T[3] * x + T[4] * y + T[5] * z + T[10], T[6] * x + T[7] * y + T[8] * z + T[11]];
  function mul3(A, B) {
    const C = new Array(12);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) C[r * 3 + c] = A[r * 3] * B[c] + A[r * 3 + 1] * B[3 + c] + A[r * 3 + 2] * B[6 + c];
    [C[9], C[10], C[11]] = at3(A, B[9], B[10], B[11]);
    return C;
  }
  const lift = m => [m[0], m[2], 0, m[1], m[3], 0, 0, 0, m[0] * m[3] - m[1] * m[2], m[4], m[5], 0];
  function spin(p, u, a) { // p를 지나고 평면 위 방향 u를 축으로 a만큼 돌리기
    const k = Math.hypot(u[0], u[1]), x = u[0] / k, y = u[1] / k, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
    const R = [t * x * x + c, t * x * y, s * y, t * x * y, t * y * y + c, -s * x, -s * y, s * x, c, 0, 0, 0];
    const q = at3(R, p[0], p[1]); R[9] = p[0] - q[0]; R[10] = p[1] - q[1]; R[11] = -q[2];
    return R;
  }
  /** 납작한 세모(점 셋)를 공간의 세모로 옮기는 자리. 두 세모는 크기와 모양이 같아야 한다. */
  function carry([a, b, c], [A, B, C]) {
    const u = [b[0] - a[0], b[1] - a[1]], v = [c[0] - a[0], c[1] - a[1]], d = u[0] * v[1] - u[1] * v[0], U = B.map((q, i) => q - A[i]), V = C.map((q, i) => q - A[i]);
    const X = U.map((q, i) => (q * v[1] - V[i] * u[1]) / d), Y = V.map((q, i) => (q * u[0] - U[i] * v[0]) / d), Z = [X[1] * Y[2] - X[2] * Y[1], X[2] * Y[0] - X[0] * Y[2], X[0] * Y[1] - X[1] * Y[0]];
    return [X[0], Y[0], Z[0], X[1], Y[1], Z[1], X[2], Y[2], Z[2], ...A.map((q, i) => q - X[i] * a[0] - Y[i] * a[1])];
  }
  /** 접힌 자리를 open[단계] 각도(180 = 다 접힘)로 벌린 모습. 조각마다 놓이는 자리와, 함께 움직이는 묶음 번호를 돌려준다. */
  function unfold(state, open, t) {
    const T = new Map(), group = new Map(), byId = new Map(state.faces.map(f => [f.id, f]));
    const body = Object.keys(open).map(Number)[0], first = state.hinges.find(h => h.op === body && h.ang);
    const start = byId.get(first ? first.a : state.faces[0].id), todo = [start.id];
    T.set(start.id, lift(start.m));
    while (todo.length) {
      const id = todo.shift(), f = byId.get(id);
      for (const h of state.hinges.filter(h => h.a === id || h.b === id)) {
        const g = byId.get(h.a === id ? h.b : h.a); if (T.has(g.id)) continue;
        const deg = h.ang ? 180 + ((open[h.op] ?? 180) - 180) * t : 0, u = [h.q[0] - h.p[0], h.q[1] - h.p[1]];
        const c = g.poly.reduce((s, p) => [s[0] + p[0] / g.poly.length, s[1] + p[1] / g.poly.length], [0, 0]);
        const z = Math.sign(u[0] * (c[1] - h.p[1]) - u[1] * (c[0] - h.p[0]));
        T.set(g.id, mul3(T.get(id), spin(h.p, u, z * h.ang * deg * Math.PI / 180)));
        todo.push(g.id);
      }
    }
    // 접힌 종이에서 똑같이 옮겨진 조각끼리 한 묶음이다 (접힌 평면의 세 점이 같은 곳으로 가는지로 본다)
    const moves = [];
    for (const [id, place] of T) {
      const m = byId.get(id).m, spot = [[0, 0], [1, 0], [0, 1]].flatMap(([x, y]) => { const dx = x - m[4], dy = y - m[5]; return at3(place, m[0] * dx + m[1] * dy, m[2] * dx + m[3] * dy); });
      const k = moves.findIndex(other => other.every((v, i) => Math.abs(v - spot[i]) < EPS));
      group.set(id, k < 0 ? moves.push(spot) - 1 : k);
    }
    return { T, group };
  }

  window.OrigamiEngine = { sheet, split, cut, sides, gatherCut, gatherPose, petalCut, petalPose, tuckCut, openCut, openPose, weaveCut, weavePose, swing, partway, apply, run, done, placed, at, at3, mul3, lift, spin, carry, unfold, area, dist };
})();
