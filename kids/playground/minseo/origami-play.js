// 종이접기 마지막 놀이 (window.OrigamiPlay): 동서남북 벌리기, 강아지 얼굴 그리기, 종이배 띄우기, 모자 쓰기, 하마 말하기, 딱지치기, 표창 날리기, 팽이 돌리기, 풍선 불기, 하트로 마음 전하기, 튤립 꽃밭, 상자 벽 세우기와 사탕 담기.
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

  // ---------- 모자 쓰기 ----------
  // 다 접은 모자는 앞판과 뒤판이 비스듬한 두 변으로만 이어진 세모라서, 벌려 펴기의 네 자리(openPose)를 그대로 써서 벌린다.
  const ROUND = 1.6, HEAD = [0, 0, -.8], SIZE = .42; // ROUND: 아래가 둥글게 벌어진 각도, HEAD·SIZE: 머리의 가운데와 반지름
  const WEARERS = [
    { say: '내 머리에 딱 맞아! 나는 용감한 장군이다!', skin: '#ffdcc0', ear: '#ffdcc0', hair: '#4a3328' },
    { say: '곰돌이가 썼어요. 꿀 찾으러 출발!', skin: '#b97a45', ear: '#8f5a30', muzzle: '#f0d3ab' },
    { say: '판다가 썼어요. 대나무 숲을 지키자!', skin: '#ffffff', ear: '#26323a', patch: '#26323a' },
    { say: '원숭이가 썼어요. 우끼끼! 바나나 모자다!', skin: '#8a5a3c', ear: '#f3c79b', muzzle: '#f3c79b' }
  ];
  function hatParts(state, { apex, end }, turn) {
    const O = window.OrigamiEngine, cut = O.openCut(state, { apex }, -1), face = O.spin(apex, [0, 1], turn / 2); // openPose가 옆으로 돌려 놓은 것을 앞으로 되돌린다
    return { hinges: cut.pre.hinges, groups: O.openPose({ step: { apex, from: end } }, turn).map((T, z) => ({ zone: z, faces: cut.pre.faces.filter(f => cut.zone.get(f.id) === z), place: O.mul3(face, T) })) };
  }
  const hat = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H } = v, t = fly ? fly.t : 0, { c: mid } = v.box(state);
      const stand = O.spin([0, 0], [1, 0], PI / 2 * e); stand[11] += Math.sin(t * PI) * .3;
      const { groups, hinges } = hatParts(state, step, ROUND * e), panels = groups.map(g => ({ faces: g.faces, T: f => O.mul3(stand, O.mul3(g.place, O.lift(f.m))) }));
      cam.c = [mid[0] * (1 - e), mid[1] * (1 - e), -.48 * e]; cam.s = lerp(cam.s, Math.min(W, H) * .6, e); cam.yaw = (.24 + v.orbit[0]) * e; cam.tilt = lerp(TILT, 1.36 + v.orbit[1] * .5, e);
      const who = WEARERS[((toy.who ?? 0) + (t > .5 ? 1 : 0)) % WEARERS.length], o = v.project(HEAD);
      const depth = g => { const P = g.faces.flatMap(f => f.poly.map(p => v.project(O.at3(g.T(f), p[0], p[1]))[2])); return P.reduce((a, b) => a + b, 0) / P.length; };
      const order = v.inOrder(panels), behind = order.filter(g => depth(g) < o[2]);
      v.drawPaper(behind, hinges);
      ctx.save(); ctx.globalAlpha = clamp(e * 2.5 - 1.5); head(v, who, o, fly ? Math.abs(Math.cos(t * PI)) : 1); ctx.restore(); // 모자가 떠 있는 동안 작아졌다가 다른 친구로 바뀐다
      v.drawPaper(order.filter(g => !behind.includes(g)), hinges);
    },
    act({ toy }) { toy.say = ''; return 1700; },
    land({ toy }) { toy.who = ((toy.who ?? 0) + 1) % WEARERS.length; toy.say = WEARERS[toy.who].say; toy.said = (toy.said || 0) + 1; }
  };
  /** 동그란 머리. 눈·코·입은 공 위의 자리(옆 각도, 위 각도)라서 돌려 보면 함께 돈다. */
  function head({ ctx, cam, project }, { skin, ear, muzzle, patch, hair }, o, grow) {
    if (grow < .02) return;
    const r = SIZE * grow, k = cam.s * 7 / (7 - o[2]), on = (az, el, far = 1) => project([HEAD[0] + r * far * Math.sin(az) * Math.cos(el), HEAD[1] - r * far * Math.cos(az) * Math.cos(el), HEAD[2] + r * far * Math.sin(el)]);
    const disc = (p, size, color) => { ctx.beginPath(); ctx.arc(p[0], p[1], size * grow * k, 0, PI * 2); ctx.fillStyle = color; ctx.fill(); }, seen = p => p[2] > o[2];
    const ears = [-1, 1].map(x => on(x * 1.5, .12, 1.02)); ears.filter(p => !seen(p)).forEach(p => disc(p, .1, ear)); // 먼 쪽 귀는 머리 뒤에
    disc(o, SIZE, hair ?? skin); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(8,30,48,.25)'; ctx.stroke();
    ctx.save(); ctx.clip();
    if (hair && seen(on(0, -.3))) disc(on(0, -.3, .34), .37, skin);
    if (muzzle && seen(on(0, -.35))) disc(on(0, -.4), .19, muzzle);
    for (const x of [-1, 1]) {
      const eye = on(x * .4, -.02), cheek = on(x * .62, -.36); if (patch && seen(eye)) disc(eye, .092, patch);
      if (seen(eye)) { disc(eye, .048, patch ? '#fff' : INK); if (patch) disc(eye, .03, INK); }
      if (seen(cheek)) disc(cheek, .05, 'rgba(255,120,120,.45)');
    }
    if (seen(on(0, -.3))) {
      if (muzzle || patch) disc(on(0, -.24), .042, INK);
      ctx.beginPath(); for (let i = -6; i <= 6; i++) { const p = on(i * .04, -.5 + i * i * .0035); if (i > -6) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); }
      ctx.lineWidth = .028 * k * grow; ctx.lineCap = 'round'; ctx.strokeStyle = INK; ctx.stroke();
    }
    ctx.restore();
    ears.filter(seen).forEach(p => { disc(p, .1, ear); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(8,30,48,.25)'; ctx.stroke(); }); // 돌려서 앞으로 온 귀
  }

  // ---------- 하마 말하기 ----------
  /** 지그재그로 접은 네 판(아래→위: 아래턱 바깥·아래턱 안·위턱 안·위턱 바깥)을 입(up·down)과 손가락 주머니(thick)만큼 벌린다. 입 안쪽 접힌 자리가 y = 0이다. */
  function jaws(state, up, down, thick) {
    const O = window.OrigamiEngine, n = state.faces.length / 4, turn = (y, a) => O.spin([0, y], [1, 0], a), top = turn(0, -up), low = turn(0, down);
    return [O.mul3(low, turn(-.5, -thick * .6)), low, top, O.mul3(top, turn(-.5, thick))].map((place, i) => ({ faces: state.faces.slice(i * n, i * n + n), place, T: f => O.mul3(place, O.lift(f.m)) }));
  }
  const hippo = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, W, H } = v, { c: mid } = v.box(state), t = fly ? fly.t : 0;
      const talk = fly ? Math.abs(Math.sin(t * fly.ms / 1000 * PI * 2.6)) * ease(clamp(Math.min(t, 1 - t) * 8)) : 0, wide = lerp(.08, .42, fly ? talk : .4) * e;
      const plates = jaws(state, wide, wide * 1.35, .85 * e);
      cam.c = [mid[0] * (1 - e), lerp(mid[1], -.22, e), .08 * e]; cam.s = lerp(cam.s, Math.min(W, H) * .74, e); cam.yaw = (.36 + v.orbit[0]) * e; cam.tilt = lerp(TILT, 1.12 + v.orbit[1] * .6, e);
      ctx.save(); ctx.beginPath(); // 바닥 그림자
      for (const g of plates) { const P = [[-.5, 0], [.5, 0], [.5, -.5], [-.5, -.5]].map(p => { const q = O.at3(g.place, ...p); return v.project([q[0], q[1], -.5]); }); trace(ctx, O.area(P) < 0 ? P.reverse() : P); }
      ctx.globalAlpha = .15 * e; ctx.fillStyle = '#06263b'; ctx.fill(); ctx.restore();
      for (const g of v.inOrder(plates)) {
        v.drawPaper([g], state.hinges);
        const at = plates.indexOf(g), on = (x, y) => v.project(O.at3(g.place, x, y)), above = O.area([on(0, 0), on(1, 0), on(0, 1)]) < 0; // 판의 윗면이 보이는지
        const oval = (x, y, a, b, color) => { ctx.beginPath(); trace(ctx, Array.from({ length: 28 }, (_, i) => on(x + a * Math.cos(i * PI / 14), y + b * Math.sin(i * PI / 14)))); ctx.fillStyle = color; ctx.fill(); };
        const tooth = x => { ctx.beginPath(); trace(ctx, [[x - .05, -.49], [x + .05, -.49], [x + .04, -.39], [x - .04, -.39]].map(p => on(...p))); ctx.fillStyle = '#fff'; ctx.fill(); };
        ctx.save(); ctx.globalAlpha = e;
        if (at === 3 && above) for (const x of [-1, 1]) { oval(x * .24, -.14, .105, .105, '#fff'); oval(x * .22, -.17, .055, .055, INK); oval(x * .15, -.41, .035, .045, INK); }
        if (at === 1 && above) { oval(0, -.25, .2, .2, '#ff8fa8'); [-.36, .36].forEach(tooth); }
        if (at === 2 && !above) [-.3, .3].forEach(tooth);
        ctx.restore();
      }
    },
    act({ toy }, { lines }) { toy.n = ((toy.n ?? -1) + 1) % lines.length; toy.say = lines[toy.n]; toy.said = (toy.said || 0) + 1; return 700 + toy.say.length * 130; }
  };

  // ---------- 딱지치기 ----------
  // 앞에 놓인 딱지(THERE)의 가장자리를 치면 뒤집히고, 가운데를 치면 꿈쩍하지 않는다. 바닥은 z = 0, 딱지의 반 변은 1/3이다.
  const THERE = [0, .42], HOME = [0, -.52], HALF = 1 / 3, RIM = .15, HIT = .4, AUTO = [[0, .02], [.27, -.12], [-.25, .2], [.05, -.28]];
  const RIVALS = [[[255, 196, 38], [24, 160, 98]], [[255, 128, 171], [64, 186, 213]], [[138, 86, 226], [255, 150, 40]], [[70, 80, 95], [200, 208, 216]]];
  const ttakji = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H } = v, t = fly ? fly.t : 0, part = (a, b) => ease(clamp((t - a) / (b - a))), aim = toy.hit ?? AUTO[0];
      cam.c = [0, lerp(0, .12, e), 0]; cam.s = lerp(cam.s, Math.min(W, H) * .52, e); cam.yaw = v.orbit[0] * e; cam.tilt = lerp(TILT, .68 + v.orbit[1] * .6, e);
      const put = (faces, [x, y], z, turn, axis) => { const M = O.spin([0, 0], axis ?? [1, 0], turn); M[9] += x; M[10] += y; M[11] += z; return { faces, z, M, T: f => O.mul3(M, O.lift(f.m)) }; };
      const rival = (who, x, z, turn, axis) => put(state.faces.map(f => ({ ...f, tint: RIVALS[who % RIVALS.length][f.sheet ? 1 : 0] })), [THERE[0] + x, THERE[1]], z, turn, axis);
      // 내 딱지: 들어 올려(~.28) 내리치고(HIT) 튕겨 돌아온다
      const spot = [THERE[0] + aim[0], THERE[1] + aim[1]], go = part(0, .28) - part(HIT, .72), z = t < HIT ? .72 * part(0, .28) * (1 - clamp((t - .28) / (HIT - .28)) ** 2) : Math.sin(PI * clamp((t - HIT) / .32)) * .35;
      const mine = put(state.faces, HOME.map((p, i) => lerp(p * e, spot[i], go)), z + (t >= HIT && t < .72 ? .02 : 0), -.5 * Math.sin(PI * clamp(t / HIT)));
      const k = clamp((t - HIT) / .42), hop = Math.sin(PI * k), next = fly && toy.gone ? 1 - part(.02, .26) : 0, rivals = [];
      if (next && t < .2) rivals.push(rival(toy.gone.who, -1.7 * part(0, .2), 0, PI, toy.gone.axis));
      rivals.push(toy.over ? rival(toy.who ?? 0, 0, 0, PI, toy.over) : rival(toy.who ?? 0, 1.7 * next, hop * (toy.win ? .62 : .05), toy.win ? PI * ease(k) : 0, axisOf(aim)));
      ctx.save(); ctx.globalAlpha = e;
      const floor = ({ M, z }) => { const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const q = O.at3(M, x * HALF, y * HALF); return v.project([q[0] + z * .12, q[1] - z * .08, 0]); }); ctx.beginPath(); trace(ctx, P); ctx.globalAlpha = e * lerp(.28, .1, clamp(z)); ctx.fillStyle = '#06263b'; ctx.fill(); };
      [...rivals, mine].forEach(floor); ctx.globalAlpha = e;
      const drawn = v.inOrder([...rivals, mine]);
      for (const g of drawn) { ctx.globalAlpha = g === mine ? 1 : e; v.drawPaper([g], state.hinges); }
      if (!fly && !toy.over) { // 노릴 곳
        ctx.beginPath(); trace(ctx, [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => v.project([THERE[0] + x * .38, THERE[1] + y * .38, 0])));
        ctx.globalAlpha = e; ctx.setLineDash([8, 8]); ctx.lineWidth = 3.5; ctx.strokeStyle = '#ffd23e'; ctx.stroke(); ctx.setLineDash([]);
      }
      const boom = (t - HIT) / .14; // 부딪친 자국
      if (boom > 0 && boom < 1) {
        const o = v.project([...spot, .05]); ctx.beginPath(); ctx.globalAlpha = 1 - boom; ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#ffd23e';
        for (let i = 0; i < 10; i++) { const a = i * PI / 5 + .2, r = cam.s * (.3 + .3 * boom); ctx.moveTo(o[0] + Math.cos(a) * r, o[1] + Math.sin(a) * r * .8); ctx.lineTo(o[0] + Math.cos(a) * (r + 16), o[1] + Math.sin(a) * (r + 16) * .8); }
        ctx.stroke();
      }
      ctx.restore();
    },
    /** 누른 곳을 겨눌 자리로 기억한다. 딱지 밖이나 이미 뒤집힌 딱지를 누르면 단추와 같다. 내리치는 것은 act가 한다. */
    tap(v, step, q) {
      const { cam, toy } = v, [X, Y] = v.unproject(q).map((n, i) => n - cam.c[i]), c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), p = [X * c + Y * s + cam.c[0] - THERE[0], Y * c - X * s + cam.c[1] - THERE[1]];
      if (!toy.over && Math.max(...p.map(Math.abs)) < HALF + .1) toy.aim = p.map(n => Math.max(-HALF, Math.min(HALF, n)));
      return false;
    },
    act({ toy }) {
      toy.hit = toy.aim ?? AUTO[(toy.auto = (toy.auto ?? (toy.wins ? 0 : -1)) + 1) && 1 + (toy.auto - 1) % 3]; toy.aim = null; toy.say = '';
      toy.gone = toy.over ? { who: toy.who ?? 0, axis: toy.over } : null; if (toy.over) { toy.who = (toy.who ?? 0) + 1; toy.over = null; }
      toy.win = Math.max(...toy.hit.map(Math.abs)) > RIM;
      return 2100;
    },
    land({ toy }) {
      if (toy.win) { toy.over = axisOf(toy.hit); toy.wins = (toy.wins ?? 0) + 1; }
      toy.say = toy.win ? `탁! 뒤집혔다! 딱지를 ${toy.wins}장 땄어요.` : '가운데를 치면 꿈쩍도 안 해요. 가장자리를 노려 보세요!'; toy.said = (toy.said || 0) + 1;
    }
  };
  /** 친 자리의 반대쪽으로 넘어가는 축 */
  const axisOf = ([x, y]) => { const d = Math.hypot(x, y) || 1; return [-y / d, x / d]; };

  // ---------- 표창 날리기 ----------
  const BALLOONS = [[-.62, .7, .62], [.02, .8, .78], [.62, .7, .58], [-.34, .8, 1.2], [.38, .8, 1.16]], SKINS = ['#ff6b6b', '#ffd23e', '#4cc38a', '#b388ff', '#ff9f43'], REST = [0, -.5, 0], ROUND_BALLOON = .17;
  const circle = (ctx, x, y, r, color) => { ctx.beginPath(); ctx.arc(x, y, r, 0, PI * 2); ctx.fillStyle = color; ctx.fill(); };
  const big = (cam, z) => cam.s * 7 / (7 - z); // 깊이 z에서 길이 1이 화면에 보이는 크기
  const star = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H } = v, t = fly ? fly.t : 0, c0 = v.box(state).c, popped = toy.popped ?? [], hit = t >= .5;
      cam.c = [lerp(c0[0], 0, e), .1 * e, .42 * e]; cam.s = lerp(cam.s, Math.min(W, H) * .44, e); cam.yaw = v.orbit[0] * .5 * e; cam.tilt = lerp(TILT, 1.02 + v.orbit[1] * .4, e);
      ctx.save(); ctx.globalAlpha = clamp(e * 2 - 1);
      BALLOONS.forEach((p, i) => {
        const o = v.project(p), r = ROUND_BALLOON * big(cam, o[2]);
        if (popped.includes(i)) return;
        if (fly && hit && i === toy.goal) { // 터지는 순간
          const k = clamp((t - .5) / .16); if (k >= 1) return;
          ctx.save(); ctx.globalAlpha *= 1 - k; ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = SKINS[i]; ctx.beginPath();
          for (let j = 0; j < 9; j++) { const a = j * PI * 2 / 9, s = r * (.7 + k); ctx.moveTo(o[0] + Math.cos(a) * s, o[1] + Math.sin(a) * s); ctx.lineTo(o[0] + Math.cos(a) * (s + 13), o[1] + Math.sin(a) * (s + 13)); }
          ctx.stroke(); ctx.restore(); return;
        }
        ctx.beginPath(); ctx.moveTo(o[0], o[1] + r); ctx.quadraticCurveTo(o[0] + r * .3, o[1] + r * 1.6, o[0], o[1] + r * 2.1); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(8,30,48,.45)'; ctx.stroke();
        ctx.beginPath(); trace(ctx, [[o[0], o[1] + r * .95], [o[0] - r * .16, o[1] + r * 1.18], [o[0] + r * .16, o[1] + r * 1.18]]); ctx.fillStyle = SKINS[i]; ctx.fill();
        circle(ctx, o[0], o[1], r, SKINS[i]); circle(ctx, o[0] - r * .35, o[1] - r * .38, r * .2, 'rgba(255,255,255,.65)');
      });
      ctx.restore();
      // 표창: 곧게 날아가 맞히고, 옆으로 둥글게 돌아온다
      const goal = BALLOONS[toy.goal ?? 0], k = hit ? 1 - ease((t - .5) * 2) : t * 2, bend = hit ? Math.sin((t - .5) * PI * 2) * (goal[0] > 0 ? -.45 : .45) : 0;
      const at = REST.map((n, i) => lerp(n, goal[i], fly ? k : 0)), a = ease(t) * PI * 12, c = Math.cos(a), s = Math.sin(a), M = [c, -s, 0, s, c, 0, 0, 0, 1, lerp(c0[0], at[0] + bend, e) - c * c0[0] + s * c0[1], lerp(c0[1], at[1], e) - s * c0[0] - c * c0[1], at[2] * e];
      ctx.save(); ctx.globalAlpha = .16 * e * (1 - at[2] * .5); ctx.fillStyle = '#06263b'; ctx.beginPath();
      trace(ctx, Array.from({ length: 24 }, (_, i) => v.project([lerp(c0[0], at[0] + bend, e) + .3 * Math.cos(i * PI / 12), lerp(c0[1], at[1], e) + .3 * Math.sin(i * PI / 12), -.05]))); ctx.fill(); ctx.restore();
      v.drawPaper([{ faces: state.faces, T: f => O.mul3(M, O.lift(f.m)) }], state.hinges);
    },
    /** 누른 곳에 가까운 풍선을 겨눈다. 아무 풍선도 아니면 단추처럼 차례대로 맞힌다. */
    tap({ project, cam, toy }, step, q) {
      const near = BALLOONS.map((p, i) => { const o = project(p); return { i, d: Math.hypot(o[0] - q[0], o[1] - q[1]) / (ROUND_BALLOON * big(cam, o[2])) }; }).filter(b => b.d < 1.5 && !toy.popped?.includes(b.i)).sort((a, b) => a.d - b.d)[0];
      toy.aim = near?.i;
      return false;
    },
    act({ toy }) {
      if (!toy.popped || toy.popped.length === BALLOONS.length) toy.popped = [];
      toy.goal = toy.aim ?? BALLOONS.findIndex((_, i) => !toy.popped.includes(i)); toy.aim = null; toy.say = '';
      return 1800;
    },
    land({ toy }) {
      toy.popped.push(toy.goal); const left = BALLOONS.length - toy.popped.length;
      toy.say = left ? `펑! 풍선이 ${left}개 남았어요.` : '모두 터뜨렸어요! 다시 날리면 새 풍선이 나와요.'; toy.said = (toy.said || 0) + 1;
    }
  };

  // ---------- 팽이 ----------
  // 손잡이: 세 번 방석 접기한 네모(귀퉁이 K가 상하좌우 1/2)를 가운데 O, 변의 가운데 M, 귀퉁이 K로 여덟 칸으로 보고, M을 안으로 모아 십자로 세운다.
  const FLAT = .5, STOOD = .365, MOUTH = .25; // K까지의 거리(납작할 때·세웠을 때), 몸통 귀 밑 주머니의 입구
  /** K가 r까지 모였을 때의 입체 자리. 세 변의 길이가 그대로다. */
  function pinch(r) {
    const h = Math.sqrt(Math.max(0, .25 - r * r)); if (h < 1e-6) return { O: [0, 0, 0], M: [.25, 0], K: [.5, 0] };
    const low = (h * h - r * r) / (2 * h), k = r / h, a = 2 + k * k, b = -2 * k * (h - low), c = (h - low) ** 2 - .125, m = (-b - Math.sqrt(Math.max(0, b * b - 4 * a * c))) / (2 * a);
    return { O: [0, 0, h], M: [m, low + k * m], K: [r, 0] };
  }
  const eighths = new WeakMap();
  function cross(state, r) {
    const O = window.OrigamiEngine, to = pinch(r), dir = (i, d) => [Math.round(Math.cos(i * PI / 4) * 1e9) / 1e9 * d, Math.round(Math.sin(i * PI / 4) * 1e9) / 1e9 * d], sign = i => [Math.sign(dir(i, 1)[0]), Math.sign(dir(i, 1)[1])];
    if (!eighths.has(state)) {
      let pre = state; for (const i of [0, 1, 2, 3]) pre = O.split(pre, { from: dir(i, 1), to: dir(i, -1), all: true }, -1).pre;
      const sets = Array.from({ length: 8 }, () => []); for (const f of pre.faces) { const [x, y] = middle(f); sets[Math.floor((Math.atan2(y, x) + PI * 2) / (PI / 4)) % 8].push(f); }
      eighths.set(state, { hinges: pre.hinges, sets });
    }
    const { hinges, sets } = eighths.get(state);
    return { hinges, groups: sets.map((faces, i) => {
      const k = i % 2 ? i + 1 : i, m = i % 2 ? i : i + 1, M = sign(m).map(n => n * to.M[0]), K = dir(k, to.K[0]), solid = [to.O, [...M, to.M[1]], [...K, to.K[1]]];
      return { faces, solid, place: O.carry([[0, 0], sign(m).map(n => n * .25), dir(k, FLAT)], solid) };
    }) };
  }
  /** 날개 끝이 들어간 몸통의 귀: 가운데 줄에서 반으로 나눠, 입구 한가운데가 날개 높이만큼 볼록하게 들린다(k: 0 납작 → 1 다 들림). 종이가 살짝 휘는 것을 납작한 조각으로 흉내 낸다. */
  const lifted = new WeakMap();
  function pocket(state, op, k) {
    const O = window.OrigamiEngine;
    if (!lifted.has(state)) {
      let pre = state; for (const from of [[1, 0], [0, 1]]) pre = O.split(pre, { from, to: from.map(n => -n), all: true }, -1).pre;
      const ids = new Set(pre.hinges.filter(h => h.op === op).flatMap(h => [h.a, h.b]));
      const sets = Array.from({ length: 8 }, () => []); for (const f of pre.faces) if (ids.has(f.id)) { const [x, y] = middle(f); sets[Math.floor((Math.atan2(y, x) + PI * 2) / (PI / 4)) % 8].push(f); }
      lifted.set(state, { hinges: pre.hinges, sets });
    }
    const { O: tip, K } = pinch(STOOD), high = tip[2] * (1 - MOUTH / K[0]) * k, { hinges, sets } = lifted.get(state);
    return { hinges, groups: sets.map(faces => { const [x, y] = middle(faces[0]); return { faces, place: [1, 0, 0, 0, 1, 0, -Math.sign(x) * high / MOUTH, -Math.sign(y) * high / MOUTH, 1, 0, 0, 2 * high] }; }) };
  }
  const LOW = 1.0, topView = ({ cam, W, H, orbit }, e) => { cam.c = [0, 0, .1 * e]; cam.s = lerp(cam.s, Math.min(W, H) * .68, e); cam.yaw = (.42 + orbit[0]) * e; cam.tilt = lerp(TILT, LOW + orbit[1] * .7, e); };
  const stand = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { groups, hinges } = cross(state, lerp(FLAT, STOOD, e));
      topView(v, e);
      v.drawPaper(v.inOrder(groups.map(g => ({ faces: g.faces, T: f => O.mul3(g.place, O.lift(f.m)) }))), hinges);
    }
  };
  const top = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, fly, toy } = v, t = fly ? fly.t : 0, speed = fly ? (1 - t) * Math.min(1, t * 12) : 0, angle = fly ? toy.n * PI * 2 * (1 - (1 - t) ** 2) : 0;
      topView(v, 1);
      const sway = O.spin([0, 0], [Math.cos(angle * .13), Math.sin(angle * .13)], fly ? .09 * Math.sin(t * PI) ** .5 * (.35 + t) : 0), c = Math.cos(angle), s = Math.sin(angle), M = O.mul3(sway, [c, -s, 0, s, c, 0, 0, 0, 1, 0, 0, 0]);
      const down = O.mul3(M, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, .42 * (e < .3 ? ease(e / .3) : 1 - ease(clamp((e - .4) / .45)))]), body = state.aside, ears = new Set(body.hinges.filter(h => h.op === step.ears).flatMap(h => [h.a, h.b]));
      const ring = (r, z) => Array.from({ length: 40 }, (_, i) => v.project([r * Math.cos(i * PI / 20), r * Math.sin(i * PI / 20), z])), paper = list => [{ faces: list, T: f => O.mul3(M, O.lift(f.m)) }];
      const { groups, hinges } = cross(state, STOOD), wings = () => v.drawPaper(v.inOrder(groups.map(g => ({ faces: g.faces, T: f => O.mul3(down, O.mul3(g.place, O.lift(f.m))) }))), hinges);
      ctx.save(); const seen = clamp((e - .12) / .2), under = clamp((e - .85) / .15);
      ctx.globalAlpha = .16 * seen; ctx.beginPath(); trace(ctx, ring(.46, -.09)); ctx.fillStyle = '#06263b'; ctx.fill();
      ctx.globalAlpha = seen; v.drawPaper(paper(body.faces.filter(f => !under || !ears.has(f.id))), body.hinges); ctx.globalAlpha = 1;
      wings();
      if (under) { // 날개 끝은 귀 밑으로 들어가 있다: 귀를 덮어 그리고, 가운데에 선 부분만 다시 그린다
        const flap = pocket(body, step.ears, under); v.drawPaper(v.inOrder(flap.groups.map(g => ({ faces: g.faces, T: f => O.mul3(M, O.mul3(g.place, O.lift(f.m))) }))), flap.hinges);
        ctx.beginPath();
        for (const { solid: [A, B, C] } of groups) { const mix = (p, q, k) => p.map((n, i) => lerp(n, q[i], k)), far = MOUTH / Math.hypot(C[0], C[1]), P = [A, B, mix(B, C, far), mix(A, C, far)].map(p => v.project(O.at3(down, ...p))); trace(ctx, O.area(P) < 0 ? P.reverse() : P); }
        ctx.clip(); wings();
      }
      ctx.restore();
      if (speed > .05) { ctx.save(); ctx.lineCap = 'round'; for (const [r, w] of [[.5, 4], [.42, 3], [.34, 2]]) { ctx.globalAlpha = speed * .5; ctx.lineWidth = w; ctx.strokeStyle = '#fff'; ctx.beginPath(); trace(ctx, ring(r, .01)); ctx.stroke(); } ctx.restore(); }
    },
    act({ toy }) { toy.turn = ((toy.turn ?? -1) + 1) % SPINS.length; toy.n = SPINS[toy.turn]; toy.say = ''; return 2200 + toy.n * 110; },
    land({ toy }) { toy.say = `빙글빙글, ${toy.n}바퀴 돌았어요!${toy.best && toy.n > toy.best ? ' 신기록이에요!' : ''}`; toy.best = Math.max(toy.best ?? 0, toy.n); toy.said = (toy.said || 0) + 1; }
  };
  const SPINS = [12, 18, 9, 24, 15];

  // ---------- 풍선 ----------
  // 다 접은 육각형(꼭대기 (0, 0), 구멍 (0, -1), 폭 1/2)을 한 변 1/2인 네모 풍선으로 부풀린다. 앞뒤 면에는 날개와 주머니가 함께 붙고, 속에 접혀 있던 양옆 면은 밖으로 펴진다.
  const EDGE = .25, puffed = new WeakMap();
  /** full: 0 납작 → 1 다 부풂. 위아래 한 겹씩을 묶음(윗면·옆면·아랫면 × 앞뒤 × 양옆)으로 나눠 놓일 자리를 정한다. 앞뒤 면은 크기가 그대로이고, 옆면의 위아래 세모만 부푸는 도중 많게는 29% 줄었다 돌아온다(진짜 종이가 우그러지는 것을 흉내). */
  function puff(state, full) {
    const O = window.OrigamiEngine;
    if (!puffed.has(state)) {
      let pre = state; for (const y of [-EDGE, -3 * EDGE]) pre = O.split(pre, { from: [0, y + EDGE], to: [0, y - EDGE], all: true }, -1).pre;
      const sets = new Map(), sums = f => [0, 1].map(k => f.poly.reduce((sum, p) => sum + p[k], 0)), head = Math.sign(sums(state.faces.at(-1))[1]); // 종이의 위쪽 절반과 아래쪽 절반이 앞뒤로 나뉜다
      for (const f of pre.faces) {
        const [x, y] = middle(f), [u, w] = sums(f), front = Math.sign(w) === head ? 1 : -1, band = y > -EDGE ? 1 : y < -3 * EDGE ? -1 : 0;
        const inner = Math.abs(u) > Math.abs(w) && f.poly.every(p => Math.abs(p[1]) <= EDGE + 1e-6 && Math.abs(p[0]) + Math.abs(p[1]) <= 1 + 1e-6), side = inner ? Math.sign(x) : 0, key = [front, band, side].join();
        if (!sets.has(key)) sets.set(key, { front, band, side, faces: [] });
        sets.get(key).faces.push(f);
      }
      puffed.set(state, { hinges: pre.hinges, sets: [...sets.values()] });
    }
    const { hinges, sets } = puffed.get(state), a = full * PI / 2, deep = EDGE * Math.sin(a), peak = EDGE * Math.cos(a), out = EDGE - peak;
    return { hinges, groups: sets.map(({ front, band, side, faces }) => {
      const rim = band < 0 ? -3 * EDGE : -EDGE, sx = side || 1, corner = [sx * EDGE, rim], flat = [corner, side ? [0, rim] : [-EDGE, rim], band ? [0, band > 0 ? 0 : -1] : [sx * EDGE, -3 * EDGE]];
      const solid = [[...corner, front * deep], side ? [sx * out, rim, 0] : [-EDGE, rim, front * deep], band ? [0, rim + band * peak, 0] : [sx * EDGE, -3 * EDGE, front * deep]];
      return { faces, side, place: O.carry(flat, solid) };
    }) };
  }
  const BOUNCES = [3, 5, 4, 7, 6], FLOOR = -.95;
  /** n번 튀는 동안의 높이(한 번마다 조금씩 낮아진다)와, 바닥에 닿은 정도 */
  function bounce(n, t) {
    const tall = Array.from({ length: n }, (_, i) => .42 * .76 ** i), long = tall.map(Math.sqrt), all = long.reduce((x, y) => x + y); let at = t * all;
    for (let i = 0; i < n; i++) { if (at <= long[i] || i === n - 1) { const k = clamp(at / long[i]); return { up: tall[i] * 4 * k * (1 - k), hit: clamp(1 - Math.min(i ? k : 1, i < n - 1 ? 1 - k : 1) * 9) }; } at -= long[i]; }
  }
  const balloon = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H, orbit } = v, t = fly ? fly.t : 0, { up, hit } = fly ? bounce(toy.n, t) : { up: 0, hit: 0 }, blow = ease(clamp((e - .15) / .85)), c0 = v.box(state).c;
      cam.c = [c0[0] * (1 - e), lerp(c0[1], -.38, e), 0]; cam.s = lerp(cam.s, Math.min(W, H) * .74, e);
      const turn = O.mul3(O.spin([0, -.5], [1, 0], (.95 + orbit[1] * .8) * ease(clamp(e * 1.6 - .6))), O.spin([0, -.5], [0, 1], (.6 + orbit[0]) * blow + ease(t) * PI * 2)), q = hit * .1;
      const M = O.mul3([1 + q, 0, 0, 0, 1 - q, 0, 0, 0, 1 + q, 0, up * e + FLOOR * q, 0], turn), { groups, hinges } = puff(state, blow);
      const spot = v.project([0, FLOOR, 0]), wide = .34 * cam.s * (1 - up * .5);
      ctx.save(); ctx.globalAlpha = .17 * blow * (1 - up * .8); ctx.fillStyle = '#06263b'; ctx.beginPath(); ctx.ellipse(spot[0], spot[1], wide, wide * .26, 0, 0, PI * 2); ctx.fill(); ctx.restore();
      v.drawPaper(v.inOrder(groups.map(g => ({ faces: g.faces, T: f => O.mul3(M, O.mul3(g.place, O.lift(f.m))) }))), hinges);
      if (e > 0 && e < 1) { // 구멍으로 들어가는 바람
        const hole = v.project(O.at3(M, 0, -1 + .25 * blow, 0)); ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 5; ctx.strokeStyle = '#fff'; const z = cam.s / 260; ctx.globalAlpha = Math.sin(e * PI) * .9;
        for (let i = -1; i <= 1; i++) { const k = (e * 5 + (i + 1) / 3) % 1, y = hole[1] + (42 - k * 32) * z, x = hole[0] + i * 20 * (1.3 - k) * z; ctx.beginPath(); ctx.moveTo(x + i * 5 * z, y + 20 * z); ctx.quadraticCurveTo(x + (i * 5 + 6) * z, y + 10 * z, x, y); ctx.stroke(); }
        ctx.restore();
      }
    },
    act({ toy }) { toy.turn = ((toy.turn ?? -1) + 1) % BOUNCES.length; toy.n = BOUNCES[toy.turn]; toy.say = ''; return 900 + toy.n * 420; },
    land({ toy }) { toy.say = `통통! ${toy.n}번 튀었어요!${toy.best && toy.n > toy.best ? ' 신기록이에요!' : ''}`; toy.best = Math.max(toy.best ?? 0, toy.n); toy.said = (toy.said || 0) + 1; }
  };

  // ---------- 하트 ----------
  const thump = t => [.06, .15, .48, .57].reduce((sum, at) => sum + Math.exp(-(((t - at) / .03) ** 2)), 0); // 두근두근, 두 번
  const love = (ctx, x, y, r, color) => { ctx.beginPath(); ctx.moveTo(x, y + r * .9); ctx.bezierCurveTo(x - r * 1.7, y - r * .2, x - r * .8, y - r * 1.3, x, y - r * .45); ctx.bezierCurveTo(x + r * .8, y - r * 1.3, x + r * 1.7, y - r * .2, x, y + r * .9); ctx.fillStyle = color; ctx.fill(); };
  const heart = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H, orbit } = v, t = fly ? fly.t : 0, { c, w, h } = v.box(state), big = 1 + (fly ? thump(t) * .1 : 0), z = Math.min(W, H) / 360;
      cam.s = lerp(cam.s, Math.min(W * .66 / w, H * .58 / h), e); cam.tilt = lerp(TILT, .05, e);
      const M = O.mul3(O.spin(c, [0, 1], (.22 + orbit[0]) * e), O.spin(c, [1, 0], orbit[1] * e)), place = [...M.slice(0, 9).map(n => n * big), ...c.map((n, i) => n - (n - M[9 + i]) * big)];
      const on = p => v.project(O.at3(place, ...p)), foot = v.project([c[0], c[1] - h * .72, 0]);
      ctx.save(); ctx.globalAlpha = .15 * e; ctx.fillStyle = '#06263b'; ctx.beginPath(); ctx.ellipse(foot[0], foot[1], w * .33 * cam.s * big, 9 * z, 0, 0, PI * 2); ctx.fill(); ctx.restore();
      if (fly) for (let i = 0; i < 10; i++) { // 하트 뒤에서 떠오르는 작은 하트
        const k = clamp((t - .05 - i * .045) / .5), side = i % 2 ? 1 : -1; if (!k || k === 1) continue;
        ctx.save(); ctx.globalAlpha = Math.sin(k * PI); love(ctx, W / 2 + side * (W * (.16 + i % 5 * .055) + Math.sin(k * 7 + i) * 7 * z), H * (.8 - k * .68), (9 + i % 3 * 4) * z, i % 3 ? '#ff6f91' : '#fff'); ctx.restore();
      }
      v.drawPaper(v.whole(state, place), state.hinges);
      if (toy.word && faces([on([0, 0]), on([1, 0]), on([0, 1])])) { ctx.save(); ctx.globalAlpha = fly ? ease(clamp(t * 8)) : 1; ctx.fillStyle = '#fff'; write(v, on, [c[0], c[1] + h * .08], [0, 1], .3, toy.word); ctx.restore(); }
    },
    act({ toy }, { lines }) { toy.n = ((toy.n ?? -1) + 1) % lines.length; [toy.word, toy.say] = lines[toy.n]; toy.said = (toy.said || 0) + 1; return 2400; }
  };

  // ---------- 튤립 ----------
  // 꽃은 옆에 둔 첫 종이(aside), 줄기는 둘째 종이다. 꽃 밑을 줄기 끝에 겹쳐 달고, 누를 때마다 둘레에 한 송이씩 더 핀다.
  const PLOTS = [{ x: 0, y: -.55, k: .85 }, { x: -1.12, y: -.36, k: .62, tint: [255, 122, 162] }, { x: 1.14, y: -.36, k: .62, tint: [255, 196, 37] }, { x: -.7, y: -1.05, k: .44, tint: [255, 90, 54] }, { x: .66, y: -1.05, k: .44, tint: [138, 86, 226] }], COUNT = ['한', '두', '세', '네', '다섯'];
  const garden = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H, orbit } = v, t = fly ? fly.t : 0, count = toy.count ?? 1, flower = state.aside, stem = v.box(state), low = stem.c[1] - stem.h / 2, bloom = v.box(flower);
      cam.c = [lerp(stem.c[0], .04, e), lerp(stem.c[1], .42, e), 0]; cam.s = lerp(cam.s, Math.min(W / 3.45, H / 3.45), e); cam.tilt = lerp(TILT, .04, e);
      const land = v.project([0, -.2, 0]);
      ctx.save(); ctx.globalAlpha = e; ctx.fillStyle = '#8fce7e'; ctx.beginPath(); ctx.ellipse(W / 2, land[1] + cam.s * 1.4, Math.max(W * .8, cam.s * 2.8), cam.s * 1.4, 0, 0, PI * 2); ctx.fill(); ctx.restore();
      for (const plot of PLOTS.slice(0, count).sort((a, b) => b.y - a.y)) { // 먼 꽃부터
        const { x, y, k, tint } = plot, i = PLOTS.indexOf(plot), born = fly && toy.fresh && i === count - 1 ? clamp(t * 1.5) : 1, grow = k * (1 - (1 - born) ** 3) * (1 + Math.sin(born * PI) * .1); if (grow < .01) continue;
        const sway = (fly ? Math.sin(t * PI * (toy.fresh ? 4 : 6) + i) * Math.sin(t * PI) * (toy.fresh ? .05 : .16) : 0) * e, c = Math.cos(sway), s = Math.sin(sway), size = lerp(1, grow, e), turn = O.spin([0, 0], [0, 1], Math.sin(orbit[0]) * 1.1 * e);
        const M = O.mul3([size * c, size * s, 0, -size * s, size * c, 0, 0, 0, size, x * e - size * s * low, lerp(0, y, e) - size * c * low + low * (1 - e), 0], turn), drop = (1 - ease(clamp(e / .75))) * 2.6;
        const up = O.mul3(M, [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, stem.c[1] + stem.h / 2 - .32 - (bloom.c[1] - bloom.h / 2) + drop, 0]);
        v.drawPaper([{ faces: state.faces, T: f => O.mul3(M, O.lift(f.m)) }], state.hinges);
        if (e > 0) v.drawPaper([{ faces: tint ? flower.faces.map(f => ({ ...f, tint })) : flower.faces, T: f => O.mul3(up, O.lift(f.m)) }], flower.hinges);
      }
    },
    act({ toy }) { toy.fresh = (toy.count ?? 1) < PLOTS.length; if (toy.fresh) toy.count = (toy.count ?? 1) + 1; toy.say = ''; return toy.fresh ? 1700 : 2600; },
    land({ toy }) { toy.say = !toy.fresh ? '살랑살랑, 튤립 다섯 송이가 춤을 춰요!' : toy.count === PLOTS.length ? '다섯 송이가 모두 피었어요! 꽃밭 완성!' : `튤립이 ${COUNT[toy.count - 1]} 송이가 되었어요!`; toy.said = (toy.said || 0) + 1; }
  };

  // ---------- 상자 ----------
  // 양옆 귀퉁이만 접은 종이를 한 칸(√2/4)짜리 자리로 나눠, 종이를 늘리지 않고 벽을 세운다. 바닥은 -1~1칸, 벽 높이는 한 칸이다.
  // 끝 하나에는 겉벽(end) → 안벽(inner) → 바닥에 눕는 끝(tip)이 이어지고, 양 모서리는 세모 세 장(lean·tuck·tail)으로 접혀 겉벽과 안벽 사이에 들어간다.
  const CELL = Math.SQRT2 / 4, laid = new WeakMap();
  const CORNER = { lean: [[1, 1], [2, 1], [2, 2]], tuck: [[1, 1], [2, 2], [1, 2]], tail: [[1, 2], [2, 2], [1, 3]] }, END = { end: [[-1, 1], [1, 1], [1, 2], [-1, 2]], inner: [[-1, 2], [1, 2], [1, 3], [-1, 3]], tip: [[-1, 3], [1, 3], [0, 4]] };
  /** 볼록한 자리 R 안에 든 조각만 남긴다 */
  function clip(P, R) {
    const way = Math.sign(window.OrigamiEngine.area(R));
    return R.reduce((list, a, i) => {
      const b = R[(i + 1) % R.length], far = p => ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * way;
      return list.flatMap((p, k) => { const q = list[(k + 1) % list.length], u = far(p), w = far(q), cross = u * w < -1e-12 ? [p.map((n, j) => n + (q[j] - n) * u / (u - w))] : []; return u >= -1e-9 ? [p, ...cross] : cross; });
    }, P);
  }
  /** 자리마다 조각을 나눠 담는다. 아직 누워 있는 끝(ends가 0)은 나누지 않고 바닥·옆벽과 한 장으로 둔다. */
  function panels(state, ends) {
    if (!laid.has(state)) laid.set(state, new Map());
    const known = laid.get(state), [north, south] = ends.map(end => !end), key = `${north},${south}`; if (known.has(key)) return known.get(key);
    const O = window.OrigamiEngine, floor = [...(south ? [[-1, -3], [0, -4], [1, -3]] : [[-1, -1], [1, -1]]), ...(north ? [[1, 3], [0, 4], [-1, 3]] : [[1, 1], [-1, 1]])], wall = [...(south ? [[1, -3], [2, -2]] : [[1, -1], [2, -1]]), ...(north ? [[2, 2], [1, 3]] : [[2, 1], [1, 1]])];
    const spots = [{ part: 'floor', x: 1, y: 1, flat: floor }], add = (set, x, y) => Object.entries(set).forEach(([part, flat]) => spots.push({ part, x, y, flat }));
    for (const x of [1, -1]) { add({ wall }, x, 1); for (const y of [1, -1]) if (!(y > 0 ? north : south)) add(CORNER, x, y); }
    for (const y of [1, -1]) if (!(y > 0 ? north : south)) add(END, 1, y);
    for (const spot of spots) {
      const R = spot.flat.map(([x, y]) => [x * spot.x * CELL, y * spot.y * CELL]);
      spot.faces = state.faces.flatMap(f => { const P = clip(O.placed(f), R), [a, b, c, d, e, g] = f.m; return P.length > 2 && Math.abs(O.area(P)) > 1e-6 ? [{ ...f, poly: P.map(([x, y]) => [a * (x - e) + b * (y - g), c * (x - e) + d * (y - g)]) }] : []; });
    }
    known.set(key, spots); return spots;
  }
  /** side: 옆벽이 선 정도(0~1). ends: 위쪽·아래쪽 끝(0 눕기 → 1 겉벽이 서고 모서리가 접힘 → 2 안으로 넘겨 바닥에 눕힘). 끝은 옆벽이 다 선 뒤에만 움직인다. */
  function boxed(state, side, ends) {
    const O = window.OrigamiEngine, plus = (...list) => [0, 1, 2].map(i => list.reduce((sum, v) => sum + v[i], 0)), by = (v, k) => v.map(n => n * k);
    const a = side * PI / 2, A = [Math.cos(a), 0, Math.sin(a)], P = [1, 1, 0], left = v => plus(v, [-2, 0, 0]);
    return panels(state, ends).filter(spot => spot.faces.length).map(({ part, x, y, flat, faces }) => {
      const end = y > 0 ? ends[0] : ends[1], up = Math.min(end, 1), over = Math.max(0, end - 1), b = up * PI / 2, g = over * PI, B = [0, Math.cos(b), Math.sin(b)], half = (PI / 2 - b) / 2, k = Math.SQRT1_2 / Math.cos(half);
      const ridge = end ? plus(by(plus(A, B), k * Math.SQRT2 / Math.hypot(...plus(A, B))), [-Math.SQRT2 * Math.sqrt(Math.max(0, 1 - k * k)), 0, 0]) : plus(A, B); // 모서리 대각선: 두 벽과 늘 45도
      const Q = plus(P, B), R = plus(P, ridge), I = over ? [0, -Math.sin(g), Math.cos(g)] : B, C = over ? [0, -Math.sin(g / 2), Math.cos(g / 2)] : B, E = plus(Q, I);
      const thick = { lean: [.024 * up, 0], tuck: [.012 * up, 0], tail: [.048 * over + .012 * up * Math.cos(g), -.012 * up * Math.sin(g)], inner: [.048 * over, 0], tip: [.048 * over, .03 * over] }[part] ?? [0, 0]; // 겹친 순서가 보이게 하는 얇은 틈
      const solid = { floor: [[-1, -1, 0], [1, -1, 0], [1, 1, 0]], wall: [[1, -1, 0], plus([1, -1, 0], A), plus(P, A)], lean: [P, plus(P, A), R], tuck: [P, R, Q], tail: [Q, R, E], end: [left(P), P, Q], inner: [left(Q), Q, E], tip: [left(E), E, plus(E, [-1, 0, 0], C)] }[part];
      const base = { floor: [[-1, -1], [1, -1], [1, 1]], wall: [[1, -1], [2, -1], [2, 1]] }[part] ?? flat;
      const place = O.carry(base.slice(0, 3).map(p => [p[0] * x * CELL, p[1] * y * CELL]), solid.map(p => [p[0] * x * CELL, (p[1] - thick[0]) * y * CELL, (p[2] + thick[1]) * CELL]));
      return { part, x, y, faces, place, wall: part === 'floor' || part === 'tip' ? null : part === 'wall' ? [x, 0] : [0, y] };
    });
  }
  const NUM = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉', '열'], CANDY = ['#ff5d7d', '#ffc22e', '#3fbf6f', '#4a90ff', '#b06cff'], SWEET = .092; // 사탕 반지름
  const PILE = [[.2, .2, 0], [-.2, .2, 0], [0, 0, 0], [.2, -.2, 0], [-.2, -.2, 0], [0, .2, 1], [.2, 0, 1], [-.2, 0, 1], [0, -.2, 1], [0, 0, 2]].map(([x, y, floor]) => [x, y, .1 + floor * .135]);
  function sweet({ ctx, cam, project }, p, i, alpha) {
    const [x, y] = project(p), r = SWEET * cam.s, turn = i * 1.3;
    ctx.save(); ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(turn); ctx.fillStyle = CANDY[i % CANDY.length]; ctx.strokeStyle = 'rgba(8,30,48,.25)'; ctx.lineWidth = 1;
    for (const s of [1, -1]) { ctx.beginPath(); trace(ctx, [[s * r * .8, 0], [s * r * 1.5, -r * .5], [s * r * 1.5, r * .5]]); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, PI * 2); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = r * .2; ctx.lineCap = 'round'; // 소용돌이 줄무늬
    for (let k = 0; k < 4; k++) { const a = k * PI / 2; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(r * .55 * Math.cos(a), r * .55 * Math.sin(a), r * .82 * Math.cos(a + .8), r * .82 * Math.sin(a + .8)); ctx.stroke(); }
    ctx.restore();
  }
  const VIEW = [{ s: .42, y: 0 }, { s: .5, y: -.36 }, { s: .64, y: 0 }]; // 벽 하나를 세울 때마다 조금씩 다가간다
  const box = {
    draw(v, state, step, e) {
      const O = window.OrigamiEngine, { ctx, cam, fly, toy, W, H, orbit } = v, t = fly ? fly.t : 0, stage = step.stage ?? 3, size = Math.min(W, H), from = stage ? VIEW[stage - 1] : null, to = VIEW[stage] ?? { s: .74, y: 0 };
      const groups = boxed(state, stage ? 1 : e, [stage > 1 ? 2 : stage ? e * 2 : 0, stage > 2 ? 2 : stage === 2 ? e * 2 : 0]), pose = stage === 3 ? e : 0;
      cam.c = [0, from ? lerp(from.y, to.y, e) : lerp(cam.c[1], 0, e), .16 * pose]; cam.s = lerp(from ? from.s * size : cam.s, to.s * size, e) * (stage === 1 || stage === 2 ? 1 - Math.sin(e * PI) * .2 : 1); cam.yaw = (.5 + orbit[0]) * pose; cam.tilt = lerp(stage ? .95 : TILT, stage === 3 ? .74 + orbit[1] * .7 : .95, e);
      const hop = toy.spill ? Math.abs(Math.sin(t * PI * 4)) * .12 * (1 - t) : 0, lifted = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, hop], put = list => v.inOrder(list.map(g => ({ faces: g.faces, T: f => O.mul3(lifted, O.mul3(g.place, O.lift(f.m))) })));
      const foot = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(p => v.project([p[0] * CELL * 1.1, p[1] * CELL * 1.1, -.02]));
      ctx.save(); ctx.beginPath(); trace(ctx, foot); ctx.globalAlpha = .16 * (stage ? 1 : e); ctx.fillStyle = '#06263b'; ctx.shadowColor = '#06263b'; ctx.shadowBlur = 14; ctx.fill(); ctx.restore();
      const count = toy.count ?? 0;
      if (stage < 3 || !count) return v.drawPaper(put(groups), state.hinges);
      // 사탕은 안쪽이 보이는 벽 앞에, 등을 돌린 벽 뒤에 그린다. 벽보다 높이 뜬 사탕은 맨 앞이다
      const seen = ([x, y]) => faces([[x - y, y + x, 0], [x + y, y - x, 0], [x + y, y - x, 1]].map(p => v.project(p.map(n => n * CELL)))), near = groups.filter(g => g.wall && !seen(g.wall));
      const sweets = PILE.slice(0, count).map((p, i) => {
        if (toy.spill) { const k = clamp((t - i * .035) / .62), far = 1 + k * 3.4; return { i, p: k ? [p[0] * far + Math.cos(i * 2.4) * .3 * k, p[1] * far + Math.sin(i * 2.4) * .3 * k, lerp(p[2] + hop, CELL, k) + 2.6 * k * (1 - k)] : [p[0], p[1], p[2] + hop], alpha: 1 - ease(clamp((k - .6) / .4)) }; }
        const k = fly && i === count - 1 ? clamp(t * 1.3) : 1, bounce = k < .7 ? (1 - (k / .7) ** 2) * 1.1 : Math.sin((k - .7) / .3 * PI) * .06; return { i, p: [p[0], p[1], p[2] + bounce], alpha: 1 };
      }).sort((a, b) => v.project(a.p)[2] - v.project(b.p)[2]), high = c => c.p[2] > CELL + hop, show = list => list.forEach(c => sweet(v, c.p, c.i, c.alpha));
      v.drawPaper(put(groups.filter(g => !near.includes(g))), state.hinges); show(sweets.filter(c => !high(c)));
      v.drawPaper(put(near), state.hinges); show(sweets.filter(high));
    },
    act({ toy }) { toy.say = ''; toy.spill = toy.count === PILE.length; if (toy.spill) return 1900; toy.count = (toy.count ?? 0) + 1; return 950; },
    land({ toy }) {
      if (toy.spill) { toy.spill = false; toy.count = 0; toy.say = '와르르! 상자가 비었어요. 다시 담아 봐요!'; } else toy.say = toy.count === PILE.length ? '사탕 열 개! 상자가 가득 찼어요!' : `사탕 ${NUM[toy.count]} 개! ${NUM[PILE.length - toy.count]} 개 더 담으면 열 개예요.`;
      toy.said = (toy.said || 0) + 1;
    }
  };

  window.OrigamiPlay = { box, boxed, heart, garden, balloon, puff, bounce, star, top, cross: stand, pinch, wings: cross, pocket, ttakji, fortune, face, boat, hat, hippo, mouth, petals, hull, boatParts, hatParts, jaws };
})();
