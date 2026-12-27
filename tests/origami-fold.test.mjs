// 종이접기 엔진과 비행기·개구리·종이학 순서 자료: 종이가 찢어지거나 사라지지 않고, 순서대로 접으면 좌우가 같은 작품이 되는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const window = {};
const context = vm.createContext({ window });
for (const name of ['origami-engine.js', 'origami-folds.js']) vm.runInContext(fs.readFileSync(new URL(`../kids/playground/minseo/${name}`, import.meta.url), 'utf8'), context);
const O = window.OrigamiEngine, steps = window.ORIGAMI_FOLDS.airplane, folds = steps.map(st => st.fold), states = O.run(folds);

const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
const paper = s => s.faces.reduce((sum, f) => sum + Math.abs(O.area(f.poly)), 0);
const face = (s, id) => s.faces.find(f => f.id === id);
const torn = s => s.hinges.filter(h => { const a = face(s, h.a), b = face(s, h.b); return !a || !b || ![h.p, h.q].every(p => close(O.at(a.m, p), O.at(b.m, p))); }).length;
function joined(s) {
  const seen = new Set([s.faces[0].id]);
  for (let more = true; more;) { more = false; for (const h of s.hinges) if (seen.has(h.a) !== seen.has(h.b)) { seen.add(h.a).add(h.b); more = true; } }
  return seen.size === s.faces.length;
}
const sound = (s, where) => { assert.ok(Math.abs(paper(s) - 4) < 1e-6, `${where} 넓이 ${paper(s)}`); assert.equal(torn(s), 0, `${where} 찢어짐`); assert.ok(joined(s), `${where} 떨어짐`); };

/** 뚫고 지나가는 겹: 접힌 자리(두 조각) 사이에 그 자리를 가로지르는 종이가 끼거나, 같은 선에 접힌 두 자리가 엇갈리면 진짜 종이로는 만들 수 없다 */
function crossings(s) {
  const at = new Map(s.faces.map((f, i) => [f.id, i])), get = id => s.faces[at.get(id)], bad = [], E = 1e-6;
  const middle = f => { const P = O.placed(f); return [0, 1].map(k => P.reduce((sum, p) => sum + p[k], 0) / P.length); };
  const seams = s.hinges.map(h => { const [i, j] = [at.get(h.a), at.get(h.b)].sort((x, y) => x - y); return { h, i, j, a: O.at(get(h.a).m, h.p), b: O.at(get(h.a).m, h.q) }; });
  for (const g of seams) {
    const len = O.dist(g.a, g.b); if (!g.h.ang || len < 1e-4) continue;
    const u = [(g.b[0] - g.a[0]) / len, (g.b[1] - g.a[1]) / len], off = p => (p[1] - g.a[1]) * u[0] - (p[0] - g.a[0]) * u[1], along = p => (p[0] - g.a[0]) * u[0] + (p[1] - g.a[1]) * u[1];
    const body = Math.sign(off(middle(get(g.h.a)))), between = k => k > g.i && k < g.j, overlap = list => Math.min(len, Math.max(...list)) - Math.max(0, Math.min(...list)) > 1e-4, name = `${g.h.a}|${g.h.b}`;
    if (Math.sign(off(middle(get(g.h.b)))) !== body) bad.push(`${name} 접힌 쪽`);
    s.faces.forEach((f, k) => {
      const P = O.placed(f), d = P.map(off); if (!between(k) || Math.min(...d) > -E || Math.max(...d) < E) return;
      const cut = P.flatMap((p, n) => { const m = (n + 1) % P.length, r = d[n] / (d[n] - d[m]); return d[n] > 0 !== d[m] > 0 ? [along(p) + (along(P[m]) - along(p)) * r] : []; });
      if (overlap(cut)) bad.push(`${f.id} → ${name}`);
    });
    for (const o of seams) {
      if (o === g || Math.abs(off(o.a)) > E || Math.abs(off(o.b)) > E || !overlap([along(o.a), along(o.b)])) continue;
      const here = id => Math.sign(off(middle(get(id)))) === body;
      if (!o.h.ang) { if ([o.h.a, o.h.b].some(id => here(id) && between(at.get(id)))) bad.push(`${o.h.a}-${o.h.b} → ${name}`); }
      else if (here(o.h.a) && between(o.i) !== between(o.j) && ![o.i, o.j].some(k => k === g.i || k === g.j)) bad.push(`${o.h.a}|${o.h.b} × ${name}`);
    }
  }
  return bad;
}

test('비행기: 단계마다 종이 넓이가 그대로이고 찢어지거나 떨어진 조각이 없다', () => {
  assert.equal(states.length, 11);
  states.forEach((s, i) => sound(s, `${i}단계 뒤`));
});

test('비행기: 단계마다 제목·설명·도움말이 있고, 잡는 점은 그때의 종이 모서리에 있다', () => {
  steps.forEach((st, i) => {
    for (const key of ['title', 'desc', 'tip']) assert.ok(st[key], `${i + 1}단계 ${key}`);
    if (st.fold.t === 'fold') assert.ok(states[i].faces.flatMap(O.placed).some(p => O.dist(p, st.fold.from) < 1e-3), `${i + 1}단계 잡는 점`);
  });
});

test('접었다 펴면 자국만 남고, 모서리를 접으면 뒷면이 위로 온다', () => {
  assert.equal(states[1].hinges[0].ang, 0);
  assert.ok(states[1].faces.every(f => f.up));
  assert.deepEqual([...states[3].faces].map(f => f.up), [true, true, false, false]);
  assert.ok(states[3].faces.flatMap(O.placed).every(([x, y]) => Math.abs(x) + y <= 1 + 1e-6), '뾰족한 지붕 모양');
});

test('날개는 한 겹만 접히고 두 날개 넓이가 같다', () => {
  const wing = i => { const { pre, moving } = O.split(states[i], folds[i], i); assert.ok(moving.size < states[i].faces.length); return pre.faces.filter(f => moving.has(f.id)).reduce((sum, f) => sum + Math.abs(O.area(f.poly)), 0); };
  assert.ok(Math.abs(wing(6) - wing(8)) < 1e-6);
});

test('날개를 펼치는 동안에도 이어진 자리가 붙어 있고, 0이면 접힌 모습 그대로다', () => {
  const s = states[9], open = folds[9].open;
  for (const t of [0, .3, .7, 1]) {
    const { T, group } = O.unfold(s, open, t);
    assert.equal(T.size, s.faces.length);
    assert.equal(new Set(group.values()).size, t ? 4 : 1, '몸통 두 쪽과 날개 두 쪽');
    for (const h of s.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)), `t=${t}`);
  }
  const { T } = O.unfold(s, open, 0);
  for (const f of s.faces) for (const p of f.poly) assert.ok(close(O.at3(T.get(f.id), ...p), [...O.at(f.m, p), 0]));
});

const frog = window.ORIGAMI_FOLDS.frog, frogFolds = frog.map(st => st.fold), frogs = O.run(frogFolds);
const inside = (P, p) => { const sign = Math.sign(O.area(P)); return P.every((a, i) => { const b = P[(i + 1) % P.length]; return ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) * sign > 1e-9; }); };

const crane = window.ORIGAMI_FOLDS.crane, craneFolds = crane.map(st => st.fold), cranes = O.run(craneFolds);

for (const [name, list, made, count] of [['개구리', frog, frogs, 14], ['종이학', crane, cranes, 21]]) test(`${name}: 단계마다 넓이가 그대로이고 찢어지지 않으며, 설명이 있고 잡는 점이 종이 가장자리에 있다`, () => {
  assert.equal(made.length, count);
  made.forEach((s, i) => sound(s, `${i}단계 뒤`));
  const edge = (s, p) => s.faces.map(O.placed).some(P => P.some((a, i) => { const b = P[(i + 1) % P.length]; return Math.abs(O.dist(a, p) + O.dist(p, b) - O.dist(a, b)) < 1e-6; }));
  list.forEach((st, i) => {
    for (const key of ['title', 'desc', 'tip']) assert.ok(st[key], `${i + 1}단계 ${key}`);
    if (st.fold.from) for (const one of O.sides(st.fold)) assert.ok(edge(made[i], one.from), `${i + 1}단계 잡는 점`);
  });
});

test('모든 작품: 어느 단계에서도 종이가 접힌 자리를 뚫고 지나가지 않는다', () => {
  for (const [name, list] of [['비행기', states], ['개구리', frogs], ['종이학', cranes]]) list.forEach((s, i) => assert.deepEqual(crossings(s), [], `${name} ${i}단계 뒤`));
  const s = cranes[7], swapped = [...s.faces.slice(0, -3), ...s.faces.slice(-2), s.faces.at(-3)]; // 들린 세모를 옆 세모 앞으로 옮기면 뚫린다
  assert.ok(crossings({ ...s, faces: swapped }).length, '잘못된 겹침을 잡아낸다');
});

for (const [name, folded] of [['개구리: 반으로 접은', frogs.slice(1)], ['종이학: 네모로 모아 접은', cranes.slice(4)]]) test(`${name} 뒤로는 앞뒤 어디에도 흰 면이 보이지 않는다`, () => {
  folded.forEach((s, i) => {
    for (const [stack, white] of [[[...s.faces].reverse(), true], [s.faces, false]]) for (let x = -1.2; x < 1.2; x += .0613) for (let y = -1.1; y < 1.1; y += .0617) {
      const seen = stack.find(f => inside(O.placed(f), [x, y]));
      if (seen) assert.notEqual(seen.up, white, `${i + 1}단계 뒤 (${x.toFixed(2)}, ${y.toFixed(2)})`);
    }
  });
});

test('다 접은 개구리와 머리를 접기 전 종이학은 좌우가 같다', () => {
  const twin = cranes[15], has = p => twin.faces.some(f => inside(O.placed(f), p));
  for (let x = .0137; x < .8; x += .0313) for (let y = -.7; y < .7; y += .0317) assert.equal(has([x, y]), has([-x, y]), `종이학 ${x.toFixed(2)}, ${y.toFixed(2)}`);
  const last = frogs.at(-1), covered = p => last.faces.some(f => inside(O.placed(f), p));
  for (let x = .0137; x < .5; x += .0313) for (let y = -.6; y < .6; y += .0317) assert.equal(covered([.5 + x, y]), covered([.5 - x, y]), `좌우 ${x.toFixed(2)}, ${y.toFixed(2)}`);
});

test('모아 접기: 움직이는 내내 이어진 자리가 붙어 있고 양옆이 서로 뚫지 않으며, 처음과 끝은 접은 모습과 같다', () => {
  const i = frogFolds.findIndex(f => f.t === 'gather'), cut = O.gatherCut(frogs[i], frogFolds[i], i), after = frogs[i + 1];
  assert.deepEqual([...new Set(cut.zone.values())].sort(), [0, 1, 2, 3, 4, 5]);
  assert.equal(cut.guides.length, 3);
  const spots = turn => { const pose = O.gatherPose(cut, turn); return new Map(cut.pre.faces.map(f => [f.id, O.mul3(pose[cut.zone.get(f.id)], O.lift(f.m))])); };
  for (const turn of [0, .01, .4, 1, Math.PI / 2, 2.2, 3, Math.PI]) {
    const T = spots(turn);
    for (const h of cut.pre.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)), `turn=${turn}`);
    for (const f of cut.pre.faces) for (const p of f.poly) {
      const [x, , z] = O.at3(T.get(f.id), ...p), zone = cut.zone.get(f.id);
      assert.ok(z > -1e-9, '바닥 아래로 내려감');
      if (zone === 1 || zone === 3) assert.ok(x < -.5 + 1e-9, '왼쪽이 가운데를 넘음');
      if (zone === 2 || zone === 4) assert.ok(x > -.5 - 1e-9, '오른쪽이 가운데를 넘음');
    }
  }
  const start = spots(0), end = spots(Math.PI);
  for (const f of cut.pre.faces) for (const p of f.poly) assert.ok(close(O.at3(start.get(f.id), ...p), [...O.at(f.m, p), 0]));
  for (const f of after.faces) for (const p of f.poly) assert.ok(close(O.at3(end.get(f.id), ...p), [...O.at(f.m, p), 0]));
});

test('꽃잎 접기: 움직이는 내내 이어진 자리가 붙어 있고 바닥을 뚫지 않으며, 처음과 끝은 접은 모습과 같다', () => {
  craneFolds.forEach((fold, i) => {
    if (fold.t !== 'petal') return;
    const cut = O.petalCut(cranes[i], fold);
    assert.deepEqual([...new Set(cut.zone.values())].sort(), [0, 1, 2, 3, 4, 5]);
    for (const turn of [0, .01, .4, 1, Math.PI / 2, 2.2, 3, Math.PI]) {
      const pose = O.petalPose(cut, turn), T = new Map(cut.pre.faces.map(f => [f.id, O.mul3(pose[cut.zone.get(f.id)], O.lift(f.m))])), same = turn === 0 ? cranes[i] : turn === Math.PI ? cranes[i + 1] : null;
      for (const h of cut.pre.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)), `${i + 1}단계 turn=${turn}`);
      for (const f of cut.pre.faces) for (const p of f.poly) assert.ok(O.at3(T.get(f.id), ...p)[2] > -1e-9, '바닥 아래로 내려감');
      if (same) for (const f of same.faces) for (const p of f.poly) assert.ok(close(O.at3(T.get(f.id), ...p), [...O.at(f.m, p), 0]), `${i + 1}단계 turn=${turn}`);
    }
  });
});

test('안으로 넣어 접기: 끝이 돌아가는 어느 순간에도 찢어지거나 뚫리지 않고, 다 돌면 접은 모습과 같다', () => {
  const tucks = craneFolds.flatMap((fold, i) => fold.t === 'tuck' ? [i] : []);
  assert.equal(tucks.length, 3);
  for (const i of tucks) {
    for (const t of [.02, .2, .45, .7, .95]) {
      const s = O.apply(cranes[i], O.partway(craneFolds[i], t), i);
      sound(s, `${i + 1}단계 ${t}`); assert.deepEqual(crossings(s), [], `${i + 1}단계 ${t}`);
      assert.ok(s.faces.flatMap(O.placed).some(p => O.dist(p, O.partway(craneFolds[i], t).to) < 1e-6), '끝이 손가락 자리에 있다');
    }
    const end = O.apply(cranes[i], O.partway(craneFolds[i], 1), i);
    for (const f of end.faces) assert.ok(close(f.m, face(cranes[i + 1], f.id).m));
  }
});

test('종이학 날개: 두 날개만 움직이고 몸통 양쪽으로 똑같이 펴진다', () => {
  const s = cranes[19], { open, flap } = craneFolds[19];
  for (const angle of [open[16], ...flap]) {
    const { T, group } = O.unfold(s, Object.fromEntries(Object.keys(open).map(k => [k, angle])), 1);
    assert.equal(new Set(group.values()).size, 3);
    for (const h of s.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)));
    const P = s.faces.flatMap(f => f.poly.map(p => O.at3(T.get(f.id), ...p))), z = P.map(p => p[2]);
    assert.ok(Math.max(...z) > .3 && Math.abs(Math.max(...z) + Math.min(...z)) < 1e-6, `${angle}도`);
  }
});

test('좌우를 함께 접는 단계: 화면이 움직이는 묶음이 접고 난 모습과 같고, 양쪽이 겹치지 않는다', () => {
  for (const [folds, made] of [[frogFolds, frogs], [craneFolds, cranes]]) folds.forEach((fold, i) => {
    if (fold.pair == null) return;
    const { pre, parts } = O.cut(made[i], fold, i), after = fold.crease ? null : made[i + 1];
    assert.equal(parts.length, 2);
    assert.ok([...parts[0].moving].every(id => !parts[1].moving.has(id)));
    assert.equal(parts[0].moving.size, parts[1].moving.size, `${i + 1}단계 좌우 겹 수`);
    if (after) for (const f of pre.faces) {
      const part = parts.find(c => c.moving.has(f.id)), R = part ? O.spin(part.line.p, [part.line.n[1], -part.line.n[0]], Math.PI) : O.spin([0, 0], [1, 0], 0);
      for (const p of f.poly) assert.ok(close(O.at3(O.mul3(R, O.lift(f.m)), ...p), [...O.at(face(after, f.id).m, p), 0]), `${i + 1}단계`);
    }
  });
});

test('개구리를 세우면 몸통·허벅지·발 세 부분이 이어진 채 벌어지고, 접힌 두 자리가 몸 아래로 간다', () => {
  const s = frogs[12], { open, hop } = frogFolds[12];
  assert.deepEqual(Object.keys(open), Object.keys(hop));
  for (const angles of [open, hop]) {
    const { T, group } = O.unfold(s, angles, 1);
    assert.equal(new Set(group.values()).size, 3);
    for (const h of s.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)));
    const z = s.faces.flatMap(f => f.poly.map(p => O.at3(T.get(f.id), ...p)[2]));
    assert.ok(Math.max(...z) < 1e-9 && Math.min(...z) < -.1);
  }
});

test('아무 데나 여러 번 접어도 찢어지지 않는다 (무작위 500장)', () => {
  let seed = 7; const r = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let n = 0; n < 500; n++) {
    let s = O.sheet();
    for (let k = 0; k < 5; k++) {
      const corners = s.faces.flatMap(O.placed), from = corners[Math.floor(r() * corners.length)], to = [r() * 2 - 1, r() * 2 - 1];
      if (O.dist(from, to) < .1) continue;
      s = O.apply(s, r() < .2 ? { t: 'flip' } : { t: 'fold', from, to, all: r() < .3, crease: r() < .2 }, k);
      sound(s, `${n}장 ${k}번`);
    }
  }
});
