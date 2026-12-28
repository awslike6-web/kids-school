// 종이접기 접는 화면 (window.OrigamiFold): 엔진이 계산한 종이를 캔버스에 그리고, 손가락으로 끌어 접게 한다.
// 단추·글·음성·보상은 origami.js가 맡는다. 화면 계약은 docs/origami_spec.md §3.
(function () {
  'use strict';
  const PI = Math.PI, EYE = 7;            // EYE: 눈과 종이 사이 거리 (종이 반 변 = 1)
  const PLAIN = [252, 250, 244];          // 처음 위로 놓는 흰 면
  const COLORS = { red: [255, 90, 54], blue: [38, 104, 235], green: [24, 160, 98], purple: [138, 86, 226] };
  const SECOND = { red: 'blue', blue: 'red', green: 'purple', purple: 'green' }; // 두 장으로 접는 작품의 둘째 종이 색
  const INK = '#0f2a3d', DOT = '#ffd23e', TILT = .42, GRAB = 64, TAP = 10, GUIDE_MS = 8000, SIDE = 1.92; // SIDE: 옆모습(살짝 앞쪽)으로 도는 각도
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
  const mean = (list, value) => list.reduce((sum, x) => sum + value(x), 0) / list.length;
  const css = (rgb, k) => `rgb(${rgb.map(v => Math.round(clamp(v * k, 0, 255))).join()})`;

  /** onChange({ idx, s, busy, type })는 단계·진행(0~1)·움직이는 중인지가 바뀔 때마다 불린다. */
  function create(canvas, onChange) {
    const O = window.OrigamiEngine, ctx = canvas.getContext('2d'), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let W = 0, H = 0, dpr = 1, frame = 0, cam = {}, steps = [], states = [], cuts = [], idx = 0, s = 0;
    let play = null, fly = null, drag = null, toy = {}, orbit = [0, 0], facing = -1, color = COLORS.red, second = COLORS.blue, slow = false, guideFrom = null, standing = null;

    // ---------- 눈으로 보는 자리 ----------
    function project(p) {
      const x = p[0] - cam.c[0], y = p[1] - cam.c[1], z = p[2] - cam.c[2], cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw), ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
      const X = x * cy - y * sy, Q = x * sy + y * cy, Y = Q * ct + z * st, Z = z * ct - Q * st, k = cam.s * EYE / (EYE - Z);
      return [W / 2 + cam.x + X * k, H * .52 + cam.y - Y * k, Z];
    }
    function unproject([px, py]) { // 화면의 점 → 종이가 놓인 평면 (접는 단계에서만 쓴다)
      const a = px - W / 2, b = H * .52 - py, ct = Math.cos(cam.tilt), st = Math.sin(cam.tilt);
      const y = b * EYE / (cam.s * EYE * ct - b * st);
      return [a * (EYE + y * st) / (cam.s * EYE) + cam.c[0], y + cam.c[1]];
    }
    function box(state, more = []) {
      const P = [...state.faces.flatMap(O.placed), ...more], x = P.map(p => p[0]), y = P.map(p => p[1]), [l, r, b, t] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
      return { c: [(l + r) / 2, (b + t) / 2, 0], w: r - l, h: t - b };
    }
    /** 단계마다 보는 자리: 접기 전과 후의 종이가 다 들어오게 하고, 도중에 밖으로 나가는 접기는 그 자리까지 넣는다 */
    function frameOf(step, state, after, e) {
      const mix = (a, b, t) => ({ c: a.c.map((v, i) => lerp(v, b.c[i], t)), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });
      const ends = t => O.sides(O.partway(step, t)).map(way => way.to), view = mix(box(step.t === 'add' ? state.aside ?? state : state, step.t === 'petal' ? [step.to] : step.t === 'pull' ? ends(1) : step.t === 'add' ? state.faces.flatMap(O.placed).map(p => p.map((v, i) => v + step.from[i] - step.to[i])) : []), box(after), e);
      if (step.t !== 'tuck' && step.t !== 'pull') return view;
      const reach = [.2, .4, .6, .8].flatMap(ends); // 끝이 허리를 돌며 지나는 자리
      return mix(view, box(state, reach), ease(clamp(Math.sin(PI * s) * 1.7)));
    }
    function look(b) { cam = { c: b.c, s: Math.min(W * .78 / Math.max(b.w, .9), H * .8 / Math.max(b.h, .9)), yaw: 0, tilt: TILT, x: 0, y: 0 }; }

    // ---------- 종이 그리기 ----------
    const trace = P => { P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
    const ccw = P => O.area(P) < 0 ? [...P].reverse() : P;
    /** groups: [{ faces(아래→위), T(조각) }]를 순서대로 그린다. 뒤에서 보이는 묶음은 겹친 순서를 뒤집는다. */
    function drawPaper(groups, hinges, lift = 0) {
      const joined = new Set(hinges.filter(h => !h.ang).flatMap(h => [`${h.a}-${h.b}`, `${h.b}-${h.a}`]));
      groups.forEach((g, n) => {
        const lifted = n === groups.length - 1 ? lift : 0; // 들린 종이만 그림자가 길어진다
        const list = g.faces.map(f => {
          const T = g.T(f), P = f.poly.map(p => project(O.at3(T, p[0], p[1])));
          return { f, P, front: -O.area(P) * O.area(f.poly) > 0, light: .74 + .27 * Math.abs(.3 * T[5] - .25 * T[2] + .92 * T[8]) };
        });
        if (!list.length) return;
        const big = list.reduce((m, x) => Math.abs(O.area(x.P)) > Math.abs(O.area(m.P)) ? x : m);
        if (big.front !== big.f.up) list.reverse();
        for (let i = 0; i < list.length;) { // 접히지 않고 이어진 조각은 한 장으로 칠한다
          const part = [list[i++]];
          while (i < list.length && part.some(x => joined.has(`${x.f.id}-${list[i].f.id}`))) part.push(list[i++]);
          const fill = css(part[0].front ? PLAIN : part[0].f.tint ?? (part[0].f.sheet ? second : color), part[0].light);
          ctx.save();
          ctx.beginPath(); part.forEach(x => trace(ccw(x.P)));
          ctx.shadowColor = 'rgba(8,30,48,.34)'; ctx.shadowBlur = (5 + lifted * 22) * dpr; ctx.shadowOffsetY = (2 + lifted * 12) * dpr;
          ctx.fillStyle = fill; ctx.fill();
          ctx.restore();
          ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.strokeStyle = fill; ctx.stroke();
          ctx.strokeStyle = 'rgba(8,30,48,.2)';
          for (const x of part) { ctx.beginPath(); trace(x.P); ctx.stroke(); }
        }
      });
    }
    const whole = (state, R) => [{ faces: state.faces, T: f => R ? O.mul3(R, O.lift(f.m)) : O.lift(f.m) }];
    /** 접는 중: 가만히 있는 종이와 움직이는 묶음(좌우를 함께 접으면 둘). back이면 종이 뒤로 넘긴다. */
    function folding({ pre, parts }, angle, back) {
      const stay = { faces: pre.faces.filter(f => !parts.some(c => c.moving.has(f.id))), T: f => O.lift(f.m) };
      const go = parts.map(({ moving, line }) => { const R = O.spin(line.p, [line.n[1], -line.n[0]], back ? -angle : angle); return { faces: pre.faces.filter(f => moving.has(f.id)), T: f => O.mul3(R, O.lift(f.m)) }; });
      return back ? [...go, stay] : [stay, ...go];
    }
    /** 모아 접기·꽃잎 접기 중: 여섯 자리가 저마다 평면 하나다 */
    function gathering(cut, pose) {
      return inOrder(pose.map((T, z) => ({ faces: cut.pre.faces.filter(f => cut.zone.get(f.id) === z), T: f => O.mul3(T, O.lift(f.m)) })));
    }
    /** 서로 기울어진 평면들을 먼 것부터 늘어놓는다. 한쪽이 다른 쪽 평면에서 눈이 있는 편(또는 반대편)에 통째로 있으면 앞뒤가 정해진다. */
    function inOrder(groups) {
      const st = Math.sin(cam.tilt), eye = [cam.c[0] - EYE * st * Math.sin(cam.yaw), cam.c[1] - EYE * st * Math.cos(cam.yaw), cam.c[2] + EYE * Math.cos(cam.tilt)];
      const left = groups.filter(g => g.faces.length).map(g => {
        const T = g.T(g.faces[0]), o = O.at3(T, ...g.faces[0].poly[0]), height = p => T[2] * (p[0] - o[0]) + T[5] * (p[1] - o[1]) + T[8] * (p[2] - o[2]), sign = Math.sign(height(eye));
        return { g, side: p => height(p) * sign, pts: g.faces.flatMap(f => f.poly.map(p => O.at3(g.T(f), p[0], p[1]))) };
      });
      const whollyOn = (a, b, sign) => { const d = b.pts.map(p => a.side(p) * sign); return Math.min(...d) > -1e-6 && Math.max(...d) > 1e-6; };
      const under = (a, b) => whollyOn(a, b, 1) || whollyOn(b, a, -1), out = [];
      while (left.length) {
        const i = left.findIndex(b => !left.some(a => a !== b && under(a, b) && !under(b, a)));
        out.push(left.splice(Math.max(0, i), 1)[0].g);
      }
      return out;
    }

    // ---------- 안내 그림: 접는 선과 화살표 ----------
    function outlined(widths, path) { for (const [c, w] of widths) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); path(); ctx.stroke(); } }
    function foldMark({ line, marks }, alpha) {
      const u = [line.n[1], -line.n[0]], t = marks.map(m => (m[0] - line.p[0]) * u[0] + (m[1] - line.p[1]) * u[1]);
      if (!t.length) return;
      const [a, b] = [Math.min(...t) - .1, Math.max(...t) + .1].map(k => project([line.p[0] + u[0] * k, line.p[1] + u[1] * k, 0]));
      ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = 'round'; ctx.setLineDash([11, 9]);
      outlined([['#fff', 6], [INK, 3]], () => { ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); });
      ctx.restore();
    }
    function arrow(from, to, alpha, time) {
      const a = project([...from, 0]), b = project([...to, 0]), dx = b[0] - a[0], dy = b[1] - a[1], k = dx < 0 ? .22 : -.22, m = [(a[0] + b[0]) / 2 - dy * k, (a[1] + b[1]) / 2 + dx * k];
      const g = Math.atan2(b[1] - m[1], b[0] - m[0]), pulse = calm.matches ? .5 : (Math.sin(time / 320) + 1) / 2;
      const disc = r => { ctx.beginPath(); ctx.arc(a[0], a[1], r, 0, PI * 2); ctx.fillStyle = DOT; ctx.fill(); };
      ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = ctx.lineJoin = 'round';
      outlined([['#fff', 9], [INK, 4]], () => {
        ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(m[0], m[1], b[0], b[1]);
        ctx.moveTo(b[0] - 16 * Math.cos(g - .5), b[1] - 16 * Math.sin(g - .5)); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] - 16 * Math.cos(g + .5), b[1] - 16 * Math.sin(g + .5));
      });
      ctx.globalAlpha = alpha * (.5 - pulse * .4); disc(16 + pulse * 12);
      ctx.globalAlpha = alpha; disc(13); ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }

    const arrows = time => ways().forEach(way => arrow(way.from, way.to, 1, time));

    // ---------- 한 단계 그리기 ----------
    function drawStep(time) {
      const step = steps[idx], state = states[idx], after = O.done(steps, states, idx), e = ease(s);
      look(frameOf(step, state, after, e));
      if (step.t === 'pose' || step.play) { drawPose(state, step, e); if (step.from && s <= 0 && !drag) arrows(time); return; }
      if (s >= 1) return drawPaper(whole(after), after.hinges);
      if (step.t === 'flip') {
        drawPaper(whole(state, O.spin([0, 0], [0, 1], PI * s)), state.hinges, Math.sin(PI * s));
        if (s <= 0 && !drag) arrows(time);
        return;
      }
      if (step.t === 'add') { // 둘째 종이가 돌면서 와서 십자로 겹친다
        const k = (1 - Math.cos(PI * s)) / 2, a = (k - 1) * PI / 2, c = Math.cos(a), n = Math.sin(a), [tx, ty] = step.to, [x, y] = step.from.map((v, i) => lerp(v, step.to[i], k)), R = [c, -n, 0, n, c, 0, 0, 0, 1, x - c * tx + n * ty, y - n * tx - c * ty, 0], under = state.aside ?? state;
        drawPaper([...whole(under), { faces: after.faces.slice(under.faces.length), T: f => O.mul3(R, O.lift(f.m)) }], after.hinges, Math.sin(PI * s));
        if (s <= 0 && !drag) arrows(time);
        return;
      }
      const all = step.t === 'gather', weave = step.t === 'weave', petal = step.t === 'petal', opening = step.t === 'open', tuck = step.t === 'tuck' || step.t === 'pull';
      const cut = cuts[idx] ||= weave ? O.weaveCut(state, step, idx) : opening ? O.openCut(state, step, idx) : step.t === 'pull' ? { guides: [] } : all ? O.gatherCut(state, step, idx) : petal ? O.petalCut(state, step) : tuck ? { guides: [O.tuckCut(state, step, idx)] } : O.cut(state, step, idx), angle = PI * (step.crease ? (s < .5 ? 2 * s : 2 - 2 * s) : s), fade = clamp(1 - s * 4);
      if (s <= 0 || (tuck && s < .002)) drawPaper(whole(state), state.hinges); // 거의 안 돌았으면 접는 선이 등선과 겹친다
      else if (tuck) { const now = O.apply(state, O.partway(step, s), idx); drawPaper(whole(now), now.hinges); }
      else if (all || petal || opening || weave) drawPaper(gathering(cut, (weave ? O.weavePose : all ? O.gatherPose : petal ? O.petalPose : O.openPose)(cut, angle)), cut.pre.hinges);
      else drawPaper(folding(cut, angle, step.back), cut.pre.hinges, step.back ? 0 : Math.sin(angle)); // 뒤로 접을 때 맨 위는 가만히 있는 종이다
      if (fade > 0) { (cut.parts ?? cut.guides).forEach(mark => foldMark(mark, fade)); if (s <= 0 && !drag) arrows(time); }
    }
    /** 마지막 자세: 접힌 자리를 벌리며 몸통을 세운다. 다 편 뒤에는 orbit만큼 돌려 보고, fly 동안 앞으로 날아간다. */
    function drawPose(state, step, e) {
      if (step.play) return scene().draw(playView(), state, step, e);
      if (step.hop) return drawHopper(state, step, e);
      if (step.flap) return drawFlapper(state, step, e);
      const { T, group } = O.unfold(state, step.open, e), body = step.open[Object.keys(step.open)[0]];
      const stand = O.spin([0, 0], [0, 1], -(PI / 2 + (180 - body) / 2 * PI / 180 * standSide(state, step)) * e), sets = new Map();
      for (const f of state.faces) { const k = group.get(f.id); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(f); }
      const groups = [...sets.values()].map(faces => ({ faces, T: f => O.mul3(stand, T.get(f.id)) }));
      const P = groups.flatMap(g => g.faces.flatMap(f => f.poly.map(p => O.at3(g.T(f), p[0], p[1]))));
      const lo = [0, 1, 2].map(i => Math.min(...P.map(p => p[i]))), hi = [0, 1, 2].map(i => Math.max(...P.map(p => p[i])));
      cam.c = lo.map((v, i) => (v + hi[i]) / 2); cam.s = lerp(cam.s, Math.min(W, H * 1.1) * .43, e);
      cam.yaw = (orbit[0] - .75) * e; cam.tilt = lerp(TILT, .86 + orbit[1], e);
      if (fly) {
        const o = project(cam.c), n = project([cam.c[0], cam.c[1] + 1, cam.c[2]]), len = Math.hypot(n[0] - o[0], n[1] - o[1]) || 1;
        const k = (fly.t < .5 ? (fly.t * 2) ** 2 : -((2 - fly.t * 2) ** 2)) * Math.hypot(W, H) * 1.05 / len; // 앞으로 나갔다가 뒤에서 돌아온다
        cam.x = (n[0] - o[0]) * k; cam.y = (n[1] - o[1]) * k - Math.sin(fly.t * PI * 2) * 18;
      }
      const floor = lo[2] - .55;
      ctx.save(); ctx.beginPath(); // 바닥 그림자
      for (const g of groups) for (const f of g.faces) trace(ccw(f.poly.map(p => { const q = O.at3(g.T(f), p[0], p[1]); return project([q[0] + .15, q[1] - .1, floor]); })));
      ctx.globalAlpha = .13 * e; ctx.fillStyle = '#06263b'; ctx.fill(); ctx.restore();
      const order = new Map(state.faces.map((f, i) => [f.id, i]));
      for (const g of groups) g.z = mean(g.faces, f => mean(f.poly, p => project(O.at3(g.T(f), p[0], p[1]))[2])) + mean(g.faces, f => order.get(f.id)) * .02 * (1 - e);
      drawPaper(groups.sort((x, y) => x.z - y.z), state.hinges);
    }
    /** 폴짝 뛰는 작품: 몸 아래로 접힌 두 자리(open의 두 단계)가 벌어져 서고, 뛸 때는 납작해졌다가 튀어 오른다. 바닥은 z = 0. */
    function drawHopper(state, step, e) {
      const t = fly ? fly.t : 1, ramp = (a, b) => ease(clamp((t - a) / (b - a)));
      const press = ramp(0, .24) - ramp(.24, .3) + (ramp(.76, .82) - ramp(.84, 1)) * .6, air = clamp((t - .27) / .5), up = 4 * air * (1 - air), stretch = clamp(up * 3);
      const open = Object.fromEntries(Object.keys(step.open).map(k => [k, lerp(180, lerp(lerp(step.open[k], 177, press), step.hop[k], stretch), e)]));
      const { T, group } = O.unfold(state, open, 1), sets = new Map();
      for (const f of state.faces) { const k = group.get(f.id); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(f); }
      const points = place => state.faces.flatMap(f => { const M = place ? O.mul3(place, T.get(f.id)) : T.get(f.id); return f.poly.map(p => O.at3(M, p[0], p[1])); });
      const { c, h } = box(state), nose = c[1] + h / 2, low = points().reduce((m, p) => p[2] < m[2] ? p : m); // 코와 발이 함께 바닥에 닿게 기울인다
      const place = O.spin([c[0], nose], [1, 0], .5 * Math.cos(PI * air) * stretch - Math.atan2(-low[2], nose - low[1]));
      place[11] += up * .7 - Math.min(...points(place).map(p => p[2]));
      const groups = [...sets.values()].map(faces => ({ faces, T: f => O.mul3(place, T.get(f.id)) }));
      // 옆모습으로 선다. 뛸 때마다 보는 이 쪽으로 돌아 반대편으로 뛰므로 화면 밖으로 나가지 않는다
      const turn = fly ? ramp(0, .22) : 0, spot = facing * W * .16;
      cam.c = [c[0], c[1], lerp(0, .2, e)]; cam.s = lerp(cam.s, Math.min(W, H) * .6, e);
      cam.yaw = (orbit[0] - facing * lerp(SIDE, 2 * PI - SIDE, turn)) * e; cam.tilt = lerp(TILT, 1.02 + orbit[1], e);
      cam.x = lerp(spot, -spot, fly ? air : 0) * e; cam.y = H * .1 * e;
      ctx.save(); ctx.beginPath(); // 바닥 그림자: 높이 뜰수록 옅어진다
      for (const g of groups) for (const f of g.faces) trace(ccw(f.poly.map(p => { const q = O.at3(g.T(f), p[0], p[1]); return project([q[0], q[1], 0]); })));
      ctx.globalAlpha = (.22 - up * .12) * e; ctx.fillStyle = '#06263b'; ctx.fill(); ctx.restore();
      drawPaper(inOrder(groups), state.hinges);
      drawEyes(step.eyes ?? [], place, e);
    }
    /** 날갯짓하는 작품: 몸통을 세우고 두 날개(open의 두 단계)를 옆으로 편다. fly 동안 flap의 두 각도 사이를 오르내리며 살짝 떠오른다. */
    function drawFlapper(state, step, e) {
      const t = fly ? fly.t : 0, near = ease(clamp(Math.min(t, 1 - t) * 6)), beat = Math.sin(t * PI * 6), up = Math.sin(t * PI) ** 2 * .3 + beat * near * .03;
      const [high, low] = step.flap, open = Object.fromEntries(Object.entries(step.open).map(([k, rest]) => [k, lerp(180, lerp(rest, lerp(high, low, (1 - beat) / 2), near), e)]));
      const { T, group } = O.unfold(state, open, 1), sets = new Map(), { c, h } = box(state), place = O.spin([c[0], c[1] - h / 2], [1, 0], PI / 2 * e);
      for (const f of state.faces) { const k = group.get(f.id); if (!sets.has(k)) sets.set(k, []); sets.get(k).push(f); }
      place[11] += up;
      const groups = [...sets.values()].map(faces => ({ faces, T: f => O.mul3(place, T.get(f.id)) }));
      cam.c = [c[0], c[1] - h / 2 * e, h * .5 * e]; cam.s = lerp(cam.s, Math.min(W, H) * .62, e);
      cam.yaw = (orbit[0] + .62) * e; cam.tilt = lerp(TILT, 1.02 + orbit[1], e); cam.y = H * .03 * e;
      ctx.save(); ctx.beginPath(); // 바닥 그림자
      for (const g of groups) for (const f of g.faces) trace(ccw(f.poly.map(p => { const q = O.at3(g.T(f), p[0], p[1]); return project([q[0], q[1], -.12]); })));
      ctx.globalAlpha = (.18 - up * .2) * e; ctx.fillStyle = '#06263b'; ctx.fill(); ctx.restore();
      drawPaper(inOrder(groups), state.hinges);
    }
    /** 마지막 놀이(origami-play.js)에 넘기는 것들 */
    const scene = () => window.OrigamiPlay?.[steps[idx]?.play];
    const playView = () => ({ ctx, cam, W, H, orbit, fly, toy, project, unproject, box, drawPaper, inOrder, whole });
    function drawEyes(eyes, place, alpha) {
      const on = (x, y) => project(O.at3(place, x, y)), [a, b, d] = [on(0, 0), on(1, 0), on(0, 1)];
      if ((b[0] - a[0]) * (d[1] - a[1]) > (b[1] - a[1]) * (d[0] - a[0])) return; // 등이 안 보이는 쪽
      const dot = (x, y, r, color) => { ctx.beginPath(); trace(Array.from({ length: 24 }, (_, i) => on(x + r * Math.cos(i * PI / 12), y + r * Math.sin(i * PI / 12)))); ctx.fillStyle = color; ctx.fill(); };
      ctx.save(); ctx.globalAlpha = alpha;
      for (const [x, y] of eyes) { dot(x, y, .062, '#fff'); dot(x, y + .012, .034, INK); }
      ctx.restore();
    }
    function standSide(state, step) { // 고정된 몸통 반쪽이 위 겹인지 아래 겹인지에 따라 세우는 쪽이 다르다
      if (standing?.state !== state) {
        const { T, group } = O.unfold(state, step.open, .5), moved = state.faces.filter(f => group.get(f.id) !== 0);
        standing = { state, side: mean(moved, f => mean(f.poly, p => O.at3(T.get(f.id), p[0], p[1])[2])) > 0 ? -1 : 1 };
      }
      return standing.side;
    }

    // ---------- 그리기 반복 ----------
    const report = () => onChange({ idx, s, busy: !!play || !!fly, type: steps[idx]?.t, say: toy.say || '', said: toy.said || 0 });
    const wake = () => { if (steps.length && W) frame ||= requestAnimationFrame(draw); };
    function draw(time) {
      frame = 0;
      if (!steps.length || !W) return;
      let changed = false;
      if (play) { const t = clamp((time - (play.start ??= time)) / play.ms); s = lerp(play.from, play.to, ease(t)); if (t >= 1) { s = play.to; play = null; } changed = true; }
      if (fly) { fly.t = (time - (fly.start ??= time)) / fly.ms; if (fly.t >= 1) { fly = null; facing = -facing; scene()?.land?.(playView()); changed = true; } }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
      drawStep(time);
      if (changed) report();
      const guide = s <= 0 && steps[idx].t !== 'pose' && !calm.matches && time - (guideFrom ??= time) < GUIDE_MS; // 깜박임은 잠깐만
      if (play || fly || guide) wake();
    }
    function size() {
      const r = canvas.getBoundingClientRect();
      dpr = Math.min(3, window.devicePixelRatio || 1); W = r.width; H = r.height;
      canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
      wake();
    }
    function run(to) {
      const step = steps[idx], base = step.crease ? 2600 : step.t === 'pose' || step.play ? 2200 : step.t === 'weave' ? 2600 : 1500;
      play = { from: s, to, ms: Math.max(250, base * Math.abs(to - s) * (slow ? 2.4 : 1)) };
      report(); wake();
    }
    function go(i) { idx = clamp(i, 0, steps.length - 1); s = 0; play = fly = drag = guideFrom = null; toy = {}; orbit = [0, 0]; facing = -1; report(); wake(); }
    function act() { if (steps[idx]?.t !== 'pose' || s < 1 || play || fly || drag) return; orbit = [0, 0]; const ms = scene() ? scene().act(playView(), steps[idx]) : steps[idx].hop ? 1900 : steps[idx].flap ? 2800 : 2600; if (ms) fly = { t: 0, ms }; report(); wake(); }

    // ---------- 손으로 끌기 ----------
    /** 끌어서 할 수 있는 길: 시작점과 도착점 (좌우를 함께 접으면 둘 중 아무 점이나, 뒤집기는 종이 양옆) */
    function ways() {
      const step = steps[idx];
      if (step.from) return O.sides(step);
      if (step.t !== 'flip') return [];
      const { c, w } = box(states[idx]);
      const off = Math.min(.12, (W / 2 - 22) / cam.s - w / 2); // 노란 점이 화면 밖으로 나가지 않게
      return [{ from: [c[0] + w / 2 + off, c[1]], to: [c[0] - w / 2 - off, c[1]] }];
    }
    /** 손가락 가까이에 있는 노란 점의 길들. 두 점이 한곳에 모인 단계(발 만들기)는 어느 쪽으로 끌어도 접힌다. */
    const waysAt = q => ways().filter(way => { const p = project([...way.from, 0]); return Math.hypot(p[0] - q[0], p[1] - q[1]) < GRAB; });
    function canGrab(q) {
      if (!steps.length || !W || play || fly) return false;
      if (s >= 1) return steps[idx].t === 'pose' && (!scene()?.pen || onPaper(unproject(q)));
      return s <= 0 && waysAt(q).length > 0;
    }
    const onPaper = p => { const { c, w, h } = box(states[idx]); return Math.abs(p[0] - c[0]) < w / 2 && Math.abs(p[1] - c[1]) < h / 2; }; // 그리는 장면: 종이 밖을 밀면 화면이 움직인다
    const tappable = () => !!(steps[idx].hop || steps[idx].flap || steps[idx].play);
    const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => {
      const q = spot(e); if (drag || !canGrab(q)) return;
      drag = steps[idx].t !== 'pose' ? { id: e.pointerId, ways: waysAt(q) } : { id: e.pointerId, q, orbit: [...orbit], pen: scene()?.pen };
      if (drag.pen) scene().line(playView(), q, true);
      canvas.setPointerCapture(e.pointerId); wake();
    });
    // 종이를 잡았을 때만 화면 스크롤을 막는다. 빈 곳을 밀면 화면이 그대로 움직인다
    // (브라우저에 따라 touchstart가 pointerdown보다 먼저 올 수 있어 여기서도 자리를 본다)
    canvas.addEventListener('touchstart', e => { if (drag || canGrab(spot(e.changedTouches[0]))) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const q = spot(e);
      if (drag.ways) {
        const p = unproject(q), t = clamp(Math.max(...drag.ways.map(({ from, to }) => { const d = [to[0] - from[0], to[1] - from[1]]; return ((p[0] - from[0]) * d[0] + (p[1] - from[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2); })));
        const half = (steps[idx].hip && steps[idx].from ? Math.abs(O.swing(steps[idx])) : PI) / 2, turn = .5 - Math.asin(Math.sin(half) * (1 - 2 * t)) / half / 2; s = Math.min(.999, steps[idx].crease ? turn / 2 : turn); report();
      } else if (drag.pen) scene().line(playView(), q);
      else if (drag.turned ||= !tappable() || Math.hypot(q[0] - drag.q[0], q[1] - drag.q[1]) > TAP) orbit = [drag.orbit[0] + (q[0] - drag.q[0]) * .01, clamp(drag.orbit[1] + (q[1] - drag.q[1]) * .008, -.9, .5)];
      wake();
    });
    const drop = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const folded = drag.ways, tapped = e.type === 'pointerup' && !folded && !drag.pen && !drag.turned; drag = null;
      if (folded) run((steps[idx].crease ? s * 2 : s) > .35 ? 1 : 0); // 조금만 끌고 놓으면 되돌아간다
      if (tapped && tappable()) { if (scene()?.tap?.(playView(), steps[idx], spot(e))) report(); else act(); } // 톡 누르면 뛰거나 날갯짓하고, 밀면 돌려 본다
      wake();
    };
    canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);
    new ResizeObserver(size).observe(canvas);

    return {
      load(list) { steps = list; states = O.run(list); cuts = []; standing = null; go(0); },
      /** 그리기를 멈추고 비운다 (다른 작품으로 갈 때) */
      stop() { steps = []; play = fly = drag = null; },
      go,
      /** 끝까지 접는다. 이미 접었으면 처음부터 다시 */
      play() { if (!steps.length || play || fly || drag) return; if (s >= 1) s = 0; toy = {}; run(1); },
      /** 다 접은 뒤의 움직임: 날리기, 뛰기, 날갯짓 */
      act,
      scrub(t) { if (!steps.length) return; play = fly = drag = null; if (!scene()?.pen) toy = {}; s = clamp(t); report(); wake(); },
      setSlow(on) { slow = on; },
      setColor(name) { color = COLORS[name] || COLORS.red; second = COLORS[SECOND[name] ?? 'blue']; wake(); },
      /** 종이 위 자리가 캔버스의 어디인지 (화면 점검용) */
      where: p => project([...p, 0])
    };
  }

  window.OrigamiFold = { create, COLORS };
})();
