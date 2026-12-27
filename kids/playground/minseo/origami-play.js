// 종이접기 마지막 놀이 (window.OrigamiPlay): 동서남북 벌리기, 강아지 얼굴 그리기, 종이배 띄우기.
// 다 접은 종이를 입체로 세워 그리는 장면만 맡는다. 손가락·시간·단추는 origami-fold.js가 넘겨 준다. 약속은 docs/origami_spec.md §3.
// 장면 하나 = { draw(v, state, step, e), act(v, step) → 움직이는 시간(ms), land(v), tap(v, step, q) → 처리했는지, pen: 손가락으로 그리는 장면인지 }
// v = { ctx, cam, W, H, orbit, fly, toy(장면이 쓰는 기억. 단계를 옮기면 비워진다), project, unproject, drawPaper, inOrder, whole }
(function () {
  'use strict';
  const PI = Math.PI, INK = '#0f2a3d', TILT = .42;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = v => Math.max(0, Math.min(1, v)), ease = t => t * t * (3 - 2 * t);
  const trace = (ctx, P) => { P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  const middle = f => { const P = window.OrigamiEngine.placed(f); return [0, 1].map(k => P.reduce((sum, p) => sum + p[k], 0) / P.length); };
  /** 보는 이 쪽으로 색종이 앞면이 보이는지 (화면은 y가 아래로 커진다) */
  const faces = ([a, b, c]) => (b[0] - a[0]) * (c[1] - a[1]) < (b[1] - a[1]) * (c[0] - a[0]);
  const within = (P, q) => { let hit = false; P.forEach((a, i) => { const b = P[(i + 1) % P.length]; if (a[1] > q[1] !== b[1] > q[1] && q[0] < a[0] + (b[0] - a[0]) * (q[1] - a[1]) / (b[1] - a[1])) hit = !hit; }); return hit; };

  // ---------- 동서남북 ----------
  // 다 접은 네모(반 변 .5)를 가운데 C, 변의 가운데 M, 모서리 K로 여덟 칸으로 본다. 칸마다 안쪽(숫자)과 바깥쪽 주머니(동서남북) 두 겹이 있다.
  const SHUT = .02, WIDE = .43, NAMES = { '1,1': '북', '1,-1': '동', '-1,-1': '남', '-1,1': '서' };
  /** 모서리 K가 (x, y)만큼 벌어졌을 때의 입체 자리. 칸의 크기는 그대로다. 바깥 주머니 끝 P는 C를 비춘 자리다. */
  function mouth(x, y) {
    const z = Math.sqrt(.5 - x * x - y * y), lean = k => Math.asin(.5 / Math.hypot(k, z)) - Math.atan2(k, z), a = lean(x), b = lean(y);
    const K = [x, y, z], E = [Math.cos(a) / 2, 0, Math.sin(a) / 2], N = [0, Math.cos(b) / 2, Math.sin(b) / 2], u = E.map((v, i) => v - K[i]), w = N.map((v, i) => v - K[i]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], d = 2 * (n[0] * K[0] + n[1] * K[1] + n[2] * K[2]) / (n[0] ** 2 + n[1] ** 2 + n[2] ** 2);
    return { K, E, N, P: n.map(v => v * d) };
  }
  /** 조각들을 열여섯 묶음(여덟 칸 × 안팎)으로 나누고 묶음마다 놓일 자리를 정한다 */
  function petals(state, x, y) {
    const spot = mouth(x, y), sets = new Map(), O = window.OrigamiEngine;
    for (const f of state.faces) {
      const [cx, cy] = middle(f), sx = cx > 0 ? 1 : -1, sy = cy > 0 ? 1 : -1, wide = Math.abs(cx) > Math.abs(cy), key = `${sx},${sy},${wide}`; // 맨 아래 겹이 바깥 주머니다
      const inner = sets.has(key), name = inner ? `${key},안` : key;
      if (!sets.has(name)) {
        const put = p => [p[0] * sx, p[1] * sy, p[2]], flat = [[0, 0], wide ? [sx / 2, 0] : [0, sy / 2], [sx / 2, sy / 2]];
        const T = O.carry(flat, [inner ? [0, 0, 0] : put(spot.P), put(wide ? spot.E : spot.N), put(spot.K)]);
        sets.set(name, { faces: [], T: f => O.mul3(T, O.lift(f.m)), place: T, flat, sx, sy, wide, inner });
      }
      sets.get(name).faces.push(f);
    }
    return [...sets.values()];
  }
  /** 종이 위 자리 c에 글자를 쓴다. up은 글자의 위쪽, back이면 종이 뒷면에 쓴 글자다. */
  function write(v, on, c, up, size, text, back) {
    const right = back ? [-up[1], up[0]] : [up[1], -up[0]], o = on(c), step = d => { const p = on([c[0] + d[0] * .05, c[1] + d[1] * .05]), k = size / 100 / .05; return [(p[0] - o[0]) * k, (p[1] - o[1]) * k]; };
    const r = step(right), d = step([-up[0], -up[1]]);
    v.ctx.transform(r[0], r[1], d[0], d[1], o[0], o[1]);
    v.ctx.font = '900 100px "Nanum Gothic", "Malgun Gothic", sans-serif'; v.ctx.textAlign = 'center'; v.ctx.textBaseline = 'middle';
    v.ctx.fillText(text, 0, 6);
  }
  const fortune = {
    draw(v, state, step, e) {
      const { ctx, cam, toy, fly, W, H } = v, O = window.OrigamiEngine;
      let m = toy.axis ?? 0; // 1이면 좌우로, -1이면 위아래로 벌어진 입
      if (fly) { const k = Math.min(toy.count - 1, Math.floor(fly.t * toy.count)), way = i => (toy.first * (i % 2 ? -1 : 1)); m = lerp(k ? way(k - 1) : m, way(k), ease(clamp((fly.t * toy.count - k) * 1.35))); toy.beat = k + 1; }
      const gap = side => lerp(.5, lerp(SHUT, WIDE, Math.max(0, m * side)), e);
      const groups = petals(state, gap(1), gap(-1));
      cam.c = [0, 0, .28 * e]; cam.s = lerp(cam.s, Math.min(W, H) * (.6 + .12 * Math.abs(m)), e); cam.yaw = (PI / 4 + v.orbit[0]) * e; cam.tilt = lerp(TILT, .5 + v.orbit[1], e);
      ctx.save(); ctx.beginPath(); // 바닥 그림자
      for (const g of groups) if (!g.inner) { const P = g.flat.map(p => { const q = O.at3(g.place, p[0], p[1]); return v.project([q[0], q[1], -.12]); }); trace(ctx, O.area(P) < 0 ? P.reverse() : P); }
      ctx.globalAlpha = .16 * e; ctx.fillStyle = '#06263b'; ctx.fill(); ctx.restore();
      toy.spots = [];
      // 네 귀퉁이는 서로의 자리를 넘지 않으므로 눈에서 먼 귀퉁이부터 그린다
      const near = g => (g.sx * Math.sin(cam.yaw) < 0) + (g.sy * Math.cos(cam.yaw) < 0), corner = (x, y) => groups.filter(g => g.sx === x && g.sy === y);
      const order = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([x, y]) => corner(x, y)).sort((a, b) => near(a[0]) - near(b[0]));
      for (const g of order.flatMap(list => v.inOrder(list))) {
        v.drawPaper([g], state.hinges);
        const on = p => v.project(O.at3(g.place, p[0], p[1])), tri = g.flat.map(on), seen = faces([on([0, 0]), on([.5, 0]), on([0, .5])]);
        if (seen !== g.inner || Math.abs(O.area(tri)) < 60) continue;
        ctx.save(); ctx.beginPath(); trace(ctx, tri); ctx.clip(); ctx.globalAlpha = e;
        if (g.inner) {
          const n = [[1, 1, true], [1, 1, false], [-1, 1, false], [-1, 1, true], [-1, -1, true], [-1, -1, false], [1, -1, false], [1, -1, true]].findIndex(([x, y, w]) => x === g.sx && y === g.sy && w === g.wide) + 1;
          if (m && g.wide === m < 0) toy.spots.push({ n, tri });
          if (toy.pick === n) { ctx.fillStyle = '#ffd23e'; ctx.fill(); }
          ctx.fillStyle = toy.pick === n ? INK : '#fff';
          write(v, on, g.wide ? [g.sx * .35, g.sy * .15] : [g.sx * .15, g.sy * .35], g.wide ? [g.sx, 0] : [0, g.sy], .19, String(n));
        } else {
          ctx.fillStyle = '#fff';
          write(v, on, [g.sx * .27, g.sy * .27], [g.sx * Math.SQRT1_2, g.sy * Math.SQRT1_2], .25, NAMES[`${g.sx},${g.sy}`], true);
        }
        ctx.restore();
      }
      if (fly) { // 몇 번째인지 크게 센다
        ctx.save(); ctx.beginPath(); ctx.arc(46, 46, 30, 0, PI * 2); ctx.fillStyle = '#ffd23e'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = INK; ctx.font = '900 34px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(toy.beat), 46, 48); ctx.restore();
      }
    },
    act({ toy }) { toy.count = 3 + Math.floor(Math.random() * 6); toy.first = toy.axis ? -toy.axis : 1; toy.pick = 0; toy.say = ''; return toy.count * 620; },
    land({ toy }) { toy.axis = toy.first * (toy.count % 2 ? 1 : -1); toy.say = `${toy.count}번 움직였어요! 안에 보이는 숫자를 하나 골라 눌러요.`; toy.said = (toy.said || 0) + 1; },
    tap({ toy }, step, q) {
      const hit = toy.axis && toy.spots?.findLast(s => within(s.tri, q)); if (!hit) return false;
      toy.pick = hit.n; toy.say = `${hit.n}번! ${step.missions[hit.n - 1]}`;
      toy.said++; // 같은 숫자를 다시 눌러도 다시 읽어 준다
      return true;
    }
  };

  // ---------- 강아지 얼굴 그리기 ----------
  const face = {
    pen: true,
    draw(v, state, step, e) {
      const { ctx, cam, toy } = v, dot = ([x, y], r) => { const p = v.project([x, y, 0]); ctx.moveTo(p[0] + r * cam.s, p[1]); ctx.arc(p[0], p[1], r * cam.s, 0, PI * 2); };
      cam.tilt = lerp(TILT, 0, e);
      v.drawPaper(v.whole(state), state.hinges);
      ctx.save(); ctx.lineCap = ctx.lineJoin = 'round';
      if (!toy.lines?.length) { ctx.globalAlpha = e; ctx.setLineDash([7, 7]); ctx.lineWidth = 3; ctx.strokeStyle = '#ffd23e'; ctx.beginPath(); step.eyes.forEach(p => dot(p, .1)); trace(ctx, step.nose.map(p => v.project([...p, 0]))); ctx.stroke(); }
      ctx.beginPath(); for (const f of state.faces) { const P = window.OrigamiEngine.placed(f).map(p => v.project([...p, 0])); trace(ctx, window.OrigamiEngine.area(P) < 0 ? P.reverse() : P); }
      ctx.clip(); ctx.globalAlpha = e; ctx.setLineDash([]); ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = .05 * cam.s; // 그림은 종이 밖으로 나가지 않는다
      for (const line of toy.lines ?? []) {
        ctx.beginPath();
        if (line.length < 2) { dot(line[0], .065); ctx.fill(); continue; }
        line.forEach((p, i) => { const q = v.project([...p, 0]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }); ctx.stroke();
      }
      ctx.restore();
    },
    /** 손가락이 닿은 자리(first)와 지나간 자리를 선으로 모은다. 살짝 떨린 것은 점으로 둔다. */
    line(v, q, first) {
      const p = v.unproject(q), lines = v.toy.lines ??= [];
      if (first) { lines.push([p]); return; }
      const line = lines.at(-1), last = line.at(-1);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) > (line.length < 2 ? .05 : .012)) line.push(p);
    },
    act({ toy }) { toy.lines = []; return 0; }
  };

  // ---------- 종이배 띄우기 ----------
  const SEA = .15, LOOP = .5; // SEA: 배 밑에서 물 높이까지, LOOP: 도는 길의 반지름
  /** 배 밑을 w만큼 벌린 입체 자리. 돛(A)·밑(B)·접은 점(P)·끝(E) 사이의 길이가 그대로다. */
  function hull({ hip, top, bow }, w) {
    const turn = Math.atan2(bow[1] - hip[1], bow[0] - hip[0]) / 2, bp = top / (Math.cos(turn) + Math.sin(turn)), P = [bp * Math.cos(turn), bp * Math.sin(turn)], ap = Math.hypot(P[0], top - P[1]), pe = Math.hypot(bow[0] - hip[0] - P[0], bow[1] - hip[1] - P[1]);
    const za = Math.sqrt(top * top - w * w), z = (bp * bp - ap * ap + za * za - w * w) / (2 * za), x = Math.sqrt(ap * ap - (z - za) ** 2), far = Math.hypot(x, z);
    const angle = Math.atan2(z, x) + Math.acos(Math.min(1, (za * za + far * far - pe * pe) / (2 * za * far)));
    return { flat: { A: [0, top], B: [0, 0], P, E: [bow[0] - hip[0], bow[1] - hip[1]] }, solid: { A: [0, za, 0], P: [x, z, 0], E: [za * Math.cos(angle), za * Math.sin(angle), 0] } };
  }
  function boatParts(state, step, w) {
    const O = window.OrigamiEngine, { flat, solid } = hull(step, w), [hx, hy] = step.hip, sets = new Map();
    for (const f of state.faces) {
      const k = state.parts.get(f.id);
      if (!sets.has(k)) {
        const side = k & 1 ? 1 : -1, names = k & 2 ? ['B', 'P', 'E'] : ['A', 'B', 'P'], front = k & 4 ? w : -w;
        const T = O.carry(names.map(n => [hx + flat[n][0] * side, hy + flat[n][1]]), names.map(n => { const p = solid[n] ?? [0, 0, front]; return [hx + p[0] * side, hy + p[1], p[2]]; }));
        sets.set(k, { faces: [], place: T });
      }
      sets.get(k).faces.push(f);
    }
    return [...sets.values()];
  }
  const boat = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, W, H } = v, [hx, hy] = step.hip, t = fly ? fly.t : 0, turn = ease(t) * PI * 2, away = fly ? ease(clamp(Math.min(t, 1 - t) * 5)) : 0;
      const stand = O.spin([hx, hy], [1, 0], PI / 2 * e), c = Math.cos(turn), s = Math.sin(turn), rock = O.spin([hx, hy], [1, 0], Math.sin(t * PI * 10) * .07 * away);
      const sail = O.mul3([c, -s, 0, s, c, 0, 0, 0, 1, hx - c * hx + s * hy + LOOP * s, hy - s * hx - c * hy + LOOP * (1 - c), Math.sin(t * PI * 14) * .025 * away], O.mul3(rock, stand));
      const groups = boatParts(state, step, .24 * e).map(g => ({ faces: g.faces, T: f => O.mul3(sail, O.mul3(g.place, O.lift(f.m))) }));
      const { c: mid } = v.box(state);
      cam.c = [hx, lerp(mid[1], hy + LOOP * away, e), .34 * e]; cam.s = lerp(cam.s, Math.min(W, H) * lerp(.55, .4, away), e); cam.yaw = (.38 + v.orbit[0]) * e; cam.tilt = lerp(TILT, 1.12 + v.orbit[1] * .5, e);
      const ring = r => Array.from({ length: 48 }, (_, i) => v.project([hx + r * Math.cos(i * PI / 24), hy + LOOP * away + r * Math.sin(i * PI / 24), SEA]));
      ctx.save(); ctx.globalAlpha = e; ctx.beginPath(); trace(ctx, ring(1.25)); ctx.fillStyle = '#6cc7f2'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.8)';
      for (const r of [1.25, .95, .66]) { ctx.beginPath(); trace(ctx, ring(r)); ctx.stroke(); ctx.lineWidth = 1.5; }
      ctx.restore();
      for (const g of v.inOrder(groups)) { v.drawPaper([g], state.hinges); wet(v, g, e); }
    },
    act: () => 6400
  };
  /** 묶음 하나에서 물에 잠긴 곳을 물빛으로 덮고, 물과 만나는 선을 하얗게 긋는다 */
  function wet(v, g, e) {
    const O = window.OrigamiEngine, { ctx } = v, edge = [];
    ctx.save(); ctx.beginPath();
    for (const f of g.faces) {
      const P = f.poly.map(p => O.at3(g.T(f), p[0], p[1])), low = [], cross = [];
      P.forEach((p, i) => { const q = P[(i + 1) % P.length]; if (p[2] <= SEA) low.push(p); if (p[2] <= SEA !== q[2] <= SEA) { const k = (SEA - p[2]) / (q[2] - p[2]), r = p.map((n, j) => lerp(n, q[j], k)); low.push(r); cross.push(r); } });
      if (low.length > 2) { const L = low.map(v.project); trace(ctx, O.area(L) < 0 ? L.reverse() : L); }
      if (cross.length > 1) edge.push(cross.map(v.project));
    }
    ctx.globalAlpha = .72 * e; ctx.fillStyle = '#4fb2e6'; ctx.fill();
    ctx.beginPath(); for (const [a, b] of edge) { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); }
    ctx.globalAlpha = .8 * e; ctx.lineWidth = 2; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.restore();
  }

  window.OrigamiPlay = { fortune, face, boat, mouth, petals, hull, boatParts };
})();
