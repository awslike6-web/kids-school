// 종이접기 접는 화면 (window.OrigamiFold): 엔진이 계산한 종이를 캔버스에 그리고, 손가락으로 끌어 접게 한다.
// 단추·글·음성·보상은 origami.js가 맡는다. 화면 계약은 docs/origami_spec.md §3.
(function () {
  'use strict';
  const PI = Math.PI, EYE = 7;            // EYE: 눈과 종이 사이 거리 (종이 반 변 = 1)
  const PLAIN = [252, 250, 244];          // 처음 위로 놓는 흰 면
  const COLORS = { red: [255, 90, 54], blue: [38, 104, 235], green: [24, 160, 98], purple: [138, 86, 226] };
  const INK = '#0f2a3d', DOT = '#ffd23e', TILT = .42, GRAB = 64, GUIDE_MS = 8000;
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t);
  const mean = (list, value) => list.reduce((sum, x) => sum + value(x), 0) / list.length;
  const css = (rgb, k) => `rgb(${rgb.map(v => Math.round(clamp(v * k, 0, 255))).join()})`;

  /** onChange({ idx, s, busy, type })는 단계·진행(0~1)·움직이는 중인지가 바뀔 때마다 불린다. */
  function create(canvas, onChange) {
    const O = window.OrigamiEngine, ctx = canvas.getContext('2d'), calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    let W = 0, H = 0, dpr = 1, frame = 0, cam = {}, steps = [], states = [], cuts = [], idx = 0, s = 0;
    let play = null, fly = null, drag = null, orbit = [0, 0], color = COLORS.red, slow = false, guideFrom = null, standing = null;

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
    function box(state) {
      const P = state.faces.flatMap(O.placed), x = P.map(p => p[0]), y = P.map(p => p[1]), [l, r, b, t] = [Math.min(...x), Math.max(...x), Math.min(...y), Math.max(...y)];
      return { c: [(l + r) / 2, (b + t) / 2, 0], w: r - l, h: t - b };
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
          const fill = css(part[0].front ? PLAIN : color, part[0].light);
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
    function folding({ pre, moving, line }, angle) {
      const R = O.spin(line.p, [line.n[1], -line.n[0]], angle);
      return [{ faces: pre.faces.filter(f => !moving.has(f.id)), T: f => O.lift(f.m) }, { faces: pre.faces.filter(f => moving.has(f.id)), T: f => O.mul3(R, O.lift(f.m)) }];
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

    // ---------- 한 단계 그리기 ----------
    function drawStep(time) {
      const step = steps[idx], state = states[idx], after = states[idx + 1], a = box(state), b = box(after), e = ease(s);
      look({ c: a.c.map((v, i) => lerp(v, b.c[i], e)), w: lerp(a.w, b.w, e), h: lerp(a.h, b.h, e) });
      if (step.t === 'pose') return drawPose(state, step, e);
      if (s >= 1) return drawPaper(whole(after), after.hinges);
      if (step.t === 'flip') {
        drawPaper(whole(state, O.spin([0, 0], [0, 1], PI * s)), state.hinges, Math.sin(PI * s));
        if (s <= 0 && !drag) { const way = path(); arrow(way.from, way.to, 1, time); }
        return;
      }
      const cut = cuts[idx] ||= O.split(state, step, idx), angle = PI * (step.crease ? (s < .5 ? 2 * s : 2 - 2 * s) : s), fade = clamp(1 - s * 4);
      if (s <= 0) drawPaper(whole(state), state.hinges); else drawPaper(folding(cut, angle), cut.pre.hinges, Math.sin(angle));
      if (fade > 0) { foldMark(cut, fade); if (s <= 0 && !drag) arrow(step.from, step.to, 1, time); }
    }
    /** 마지막 자세: 접힌 자리를 벌리며 몸통을 세운다. 다 편 뒤에는 orbit만큼 돌려 보고, fly 동안 앞으로 날아간다. */
    function drawPose(state, step, e) {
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
    function standSide(state, step) { // 고정된 몸통 반쪽이 위 겹인지 아래 겹인지에 따라 세우는 쪽이 다르다
      if (standing?.state !== state) {
        const { T, group } = O.unfold(state, step.open, .5), moved = state.faces.filter(f => group.get(f.id) !== 0);
        standing = { state, side: mean(moved, f => mean(f.poly, p => O.at3(T.get(f.id), p[0], p[1])[2])) > 0 ? -1 : 1 };
      }
      return standing.side;
    }

    // ---------- 그리기 반복 ----------
    const report = () => onChange({ idx, s, busy: !!play || !!fly, type: steps[idx]?.t });
    const wake = () => { if (steps.length && W) frame ||= requestAnimationFrame(draw); };
    function draw(time) {
      frame = 0;
      if (!steps.length || !W) return;
      let changed = false;
      if (play) { const t = clamp((time - (play.start ??= time)) / play.ms); s = lerp(play.from, play.to, ease(t)); if (t >= 1) { s = play.to; play = null; } changed = true; }
      if (fly) { fly.t = (time - (fly.start ??= time)) / 2600; if (fly.t >= 1) { fly = null; changed = true; } }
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
      const step = steps[idx], base = step.crease ? 2600 : step.t === 'pose' ? 2200 : 1500;
      play = { from: s, to, ms: Math.max(250, base * Math.abs(to - s) * (slow ? 2.4 : 1)) };
      report(); wake();
    }
    function go(i) { idx = clamp(i, 0, steps.length - 1); s = 0; play = fly = drag = guideFrom = null; orbit = [0, 0]; report(); wake(); }

    // ---------- 손으로 끌기 ----------
    /** 끌어서 할 수 있는 단계의 시작점과 도착점 (뒤집기는 종이 양옆) */
    function path() {
      const step = steps[idx];
      if (step.t === 'fold') return step;
      if (step.t !== 'flip') return null;
      const { c, w } = box(states[idx]);
      return { from: [c[0] + w / 2 + .12, c[1]], to: [c[0] - w / 2 - .12, c[1]] };
    }
    function canGrab(q) {
      if (!steps.length || !W || play || fly) return false;
      if (s >= 1) return steps[idx].t === 'pose';
      const way = s <= 0 && path(); if (!way) return false;
      const p = project([...way.from, 0]);
      return Math.hypot(p[0] - q[0], p[1] - q[1]) < GRAB;
    }
    const spot = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', e => {
      const q = spot(e); if (drag || !canGrab(q)) return;
      drag = steps[idx].t === 'pose' ? { id: e.pointerId, q, orbit: [...orbit] } : { id: e.pointerId, way: path() };
      canvas.setPointerCapture(e.pointerId); wake();
    });
    // 종이를 잡았을 때만 화면 스크롤을 막는다. 빈 곳을 밀면 화면이 그대로 움직인다
    // (브라우저에 따라 touchstart가 pointerdown보다 먼저 올 수 있어 여기서도 자리를 본다)
    canvas.addEventListener('touchstart', e => { if (drag || canGrab(spot(e.changedTouches[0]))) e.preventDefault(); }, { passive: false });
    canvas.addEventListener('pointermove', e => {
      if (!drag || e.pointerId !== drag.id) return;
      const q = spot(e);
      if (drag.way) {
        const { from, to } = drag.way, p = unproject(q), d = [to[0] - from[0], to[1] - from[1]], t = clamp(((p[0] - from[0]) * d[0] + (p[1] - from[1]) * d[1]) / (d[0] ** 2 + d[1] ** 2));
        const turn = Math.acos(1 - 2 * t) / PI; s = Math.min(.999, steps[idx].crease ? turn / 2 : turn); report();
      } else orbit = [drag.orbit[0] + (q[0] - drag.q[0]) * .01, clamp(drag.orbit[1] + (q[1] - drag.q[1]) * .008, -.9, .5)];
      wake();
    });
    const drop = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const folded = drag.way; drag = null;
      if (folded) run((steps[idx].crease ? s * 2 : s) > .35 ? 1 : 0); // 조금만 끌고 놓으면 되돌아간다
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
      play() { if (!steps.length || play || fly || drag) return; if (s >= 1) s = 0; run(1); },
      fly() { if (steps[idx]?.t !== 'pose' || s < 1 || play || fly || drag) return; orbit = [0, 0]; fly = { t: 0 }; report(); wake(); },
      scrub(t) { if (!steps.length) return; play = fly = drag = null; s = clamp(t); report(); wake(); },
      setSlow(on) { slow = on; },
      setColor(name) { color = COLORS[name] || COLORS.red; wake(); },
      /** 종이 위 자리가 캔버스의 어디인지 (화면 점검용) */
      where: p => project([...p, 0])
    };
  }

  window.OrigamiFold = { create, COLORS };
})();
