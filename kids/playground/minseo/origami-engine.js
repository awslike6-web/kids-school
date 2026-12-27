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

  const sheet = () => ({ faces: [{ id: 1, poly: [[-1, -1], [1, -1], [1, 1], [-1, 1]], m: [1, 0, 0, 1, 0, 0], up: true }], hinges: [], next: 2 });

  /**
   * 접는 선으로 조각을 나누고 움직일 조각을 고른다. 아직 움직이지 않은 상태(pre)를 돌려준다.
   * 한 겹만 잡아도, 접는 쪽에서 붙어 있는 조각과 그 위를 덮은 조각은 찢어지지 않게 함께 움직인다.
   */
  function split(state, step, op) {
    const line = foldLine(step.from, step.to), F = state.faces, byId = new Map(F.map((f, i) => [f.id, i]));
    const D = F.map(f => placed(f).map(p => side(line, p)));
    const pos = F.map((f, i) => half(f.poly, D[i], 1)), neg = F.map((f, i) => half(f.poly, D[i], -1));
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
    let next = state.next; const faces = [], parts = new Map(), moving = new Set(), hinges = [], marks = [];
    F.forEach((f, i) => {
      if (!move.has(i)) { faces.push(f); return; }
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

  /** 좌우를 한 번에 접는 단계(pair = 가운데 선의 x)의 반대쪽. pair가 없으면 그 단계 하나뿐이다. */
  function sides(step) {
    if (step.pair == null) return [step];
    const flip = p => p && [2 * step.pair - p[0], p[1]];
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
      : h.ang ? { ...h, ang: 0, op } : { ...h, ang: upOf.get(moving.has(h.a) ? h.b : h.a) ? 1 : -1, op }); // 1 = 색 있는 면끼리 마주 봄
    return { faces: [...stay, ...gone], hinges, next: pre.next };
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

  function apply(state, step, op) {
    if (step.t === 'fold') return sides(step).reduce((s, one) => finish(split(s, one, op), one, op), state);
    if (step.t === 'gather') return gather(state, step, op);
    if (step.t === 'flip') return { ...state, faces: [...state.faces].reverse().map(f => ({ ...f, m: mul([-1, 0, 0, 1, 0, 0], f.m), up: !f.up })) };
    return state;
  }
  /** 단계마다의 상태: 결과[i] = i번째 단계를 하기 전 */
  function run(steps) { const out = [sheet()]; steps.forEach((s, i) => out.push(apply(out[i], s, i))); return out; }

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

  window.OrigamiEngine = { sheet, split, cut, sides, gatherCut, gatherPose, apply, run, placed, at, at3, mul3, lift, spin, unfold, area, dist };
})();
