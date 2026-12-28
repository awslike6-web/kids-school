// 종이접기 엔진과 비행기·개구리·종이학 순서 자료: 종이가 찢어지거나 사라지지 않고, 순서대로 접으면 좌우가 같은 작품이 되는지 본다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const window = {};
const context = vm.createContext({ window });
for (const name of ['origami-engine.js', 'origami-folds.js', 'origami-play.js']) vm.runInContext(fs.readFileSync(new URL(`../kids/playground/minseo/${name}`, import.meta.url), 'utf8'), context);
const O = window.OrigamiEngine, steps = window.ORIGAMI_FOLDS.airplane, folds = steps.map(st => st.fold), states = O.run(folds);

const close = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
const only = (s, sheet) => ({ ...s, faces: s.faces.filter(f => f.sheet === sheet), hinges: s.hinges.filter(h => face(s, h.a).sheet === sheet) });
const paper = s => s.faces.reduce((sum, f) => sum + Math.abs(O.area(f.poly)), 0);
const face = (s, id) => s.faces.find(f => f.id === id);
const torn = s => s.hinges.filter(h => { const a = face(s, h.a), b = face(s, h.b); return !a || !b || ![h.p, h.q].every(p => close(O.at(a.m, p), O.at(b.m, p))); }).length;
function joined(s) {
  const seen = new Set([s.faces[0].id]);
  for (let more = true; more;) { more = false; for (const h of s.hinges) if (seen.has(h.a) !== seen.has(h.b)) { seen.add(h.a).add(h.b); more = true; } }
  return seen.size === s.faces.length;
}
const sound = (s, where, size = 4) => { assert.ok(Math.abs(paper(s) - size) < 1e-6, `${where} 넓이 ${paper(s)}`); assert.equal(torn(s), 0, `${where} 찢어짐`); assert.ok(joined(s), `${where} 떨어짐`); };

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

const [fortunes, dogs, boats, hats, hippos, ttakjis, stars, tops, balloons, hearts, tulips, boxes] = ['fortune', 'dog', 'boat', 'hat', 'hippo', 'ttakji', 'star', 'top', 'balloon', 'heart', 'tulip', 'box'].map(key => O.run(window.ORIGAMI_FOLDS[key].map(st => st.fold)));

for (const [name, list, made, count] of [['개구리', frog, frogs, 14], ['종이학', crane, cranes, 21], ['동서남북', window.ORIGAMI_FOLDS.fortune, fortunes, 11], ['강아지', window.ORIGAMI_FOLDS.dog, dogs, 8], ['종이배', window.ORIGAMI_FOLDS.boat, boats, 14], ['모자', window.ORIGAMI_FOLDS.hat, hats, 9], ['하마', window.ORIGAMI_FOLDS.hippo, hippos, 8], ['딱지', window.ORIGAMI_FOLDS.ttakji, ttakjis, 10], ['표창', window.ORIGAMI_FOLDS.star, stars, 15], ['팽이', window.ORIGAMI_FOLDS.top, tops, 13], ['풍선', window.ORIGAMI_FOLDS.balloon, balloons, 16], ['하트', window.ORIGAMI_FOLDS.heart, hearts, 9], ['튤립', window.ORIGAMI_FOLDS.tulip, tulips, 9], ['상자', window.ORIGAMI_FOLDS.box, boxes, 13]]) test(`${name}: 단계마다 넓이가 그대로이고 찢어지지 않으며, 설명이 있고 잡는 점이 종이 가장자리에 있다`, () => {
  assert.equal(made.length, count);
  made.forEach((s, i) => { for (const sheet of new Set(s.faces.map(f => f.sheet))) sound(only(s, sheet), `${i}단계 뒤`, paper(made[0])); }); // 두 장이면 장마다
  const edge = (s, p) => s.faces.map(O.placed).some(P => P.some((a, i) => { const b = P[(i + 1) % P.length]; return Math.abs(O.dist(a, p) + O.dist(p, b) - O.dist(a, b)) < 1e-6; }));
  list.forEach((st, i) => {
    for (const key of ['title', 'desc', 'tip']) assert.ok(st[key], `${i + 1}단계 ${key}`);
    if (st.fold.from && st.fold.t !== 'add') for (const one of O.sides(st.fold)) assert.ok(edge(made[i], one.from), `${i + 1}단계 잡는 점`);
  });
});

test('모든 작품: 어느 단계에서도 종이가 접힌 자리를 뚫고 지나가지 않는다', () => {
  for (const [name, list] of [['비행기', states], ['개구리', frogs], ['종이학', cranes], ['동서남북', fortunes], ['강아지', dogs], ['종이배', boats], ['모자', hats], ['하마', hippos], ['딱지', ttakjis], ['표창', stars], ['팽이', tops], ['풍선', balloons], ['하트', hearts], ['튤립', tulips], ['상자', boxes]]) [...list, ...list.flatMap(s => s.aside ?? [])].forEach((s, i) => assert.deepEqual(crossings(s), [], `${name} ${i}단계 뒤`));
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

test('양쪽을 함께 접는 단계: 화면이 움직이는 묶음이 접고 난 모습과 같고, 양쪽이 겹치지 않는다', () => {
  for (const [folds, made] of [[frogFolds, frogs], [craneFolds, cranes], ...[['fortune', fortunes], ['dog', dogs], ['boat', boats], ['hat', hats], ['hippo', hippos], ['ttakji', ttakjis], ['star', stars], ['top', tops], ['balloon', balloons], ['heart', hearts], ['tulip', tulips], ['box', boxes]].map(([key, made]) => [window.ORIGAMI_FOLDS[key].map(st => st.fold), made])]) folds.forEach((fold, i) => {
    if (fold.t !== 'fold' || ((fold.pair ?? fold.level) == null && !fold.turn && !fold.four)) return;
    const { pre, parts } = O.cut(made[i], fold, i), after = fold.crease ? null : O.done(folds, made, i);
    assert.equal(parts.length, fold.four ? 4 : 2);
    assert.equal(new Set(parts.flatMap(c => [...c.moving])).size, parts.reduce((sum, c) => sum + c.moving.size, 0), '겹치지 않는다');
    for (const c of parts) assert.equal(c.moving.size, parts[0].moving.size, `${i + 1}단계 쪽마다 겹 수`);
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

test('벌려 펴기: 벌리는 내내 이어진 자리가 붙어 있고, 처음과 끝은 접은 모습과 같다', () => {
  const folds = window.ORIGAMI_FOLDS.boat.map(st => st.fold), opens = folds.flatMap((fold, i) => fold.t === 'open' ? [i] : []);
  assert.equal(opens.length, 2);
  for (const i of opens) {
    const cut = O.openCut(boats[i], folds[i], i), flat = new Map(cut.pre.faces.map(f => [f.id, f]));
    assert.deepEqual([...new Set(cut.zone.values())].sort(), [0, 1, 2, 3]);
    for (const turn of [0, .01, .4, 1, Math.PI / 2, 2.2, 3, Math.PI]) {
      const pose = O.openPose(cut, turn), T = new Map(cut.pre.faces.map(f => [f.id, O.mul3(pose[cut.zone.get(f.id)], O.lift(f.m))])), same = turn === 0 ? cut.pre : turn === Math.PI ? boats[i + 1] : null;
      for (const h of cut.pre.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)), `${i + 1}단계 turn=${turn}`);
      if (same) for (const f of same.faces) for (const p of flat.get(f.id).poly) assert.ok(close(O.at3(T.get(f.id), ...p), [...O.at(f.m, p), 0]), `${i + 1}단계 turn=${turn}`);
    }
  }
});

test('양 끝 당기기: 도중 어느 순간에도 찢어지거나 뚫리지 않고, 두 끝이 손가락 자리에 있다', () => {
  const i = window.ORIGAMI_FOLDS.boat.findIndex(st => st.fold.t === 'pull'), fold = window.ORIGAMI_FOLDS.boat[i].fold, size = paper(boats[0]);
  for (const t of [.02, .2, .45, .7, .95, 1]) {
    const s = O.apply(boats[i], O.partway(fold, t), i), P = s.faces.flatMap(O.placed);
    sound(s, `${t}`, size); assert.deepEqual(crossings(s), [], `${t}`);
    for (const way of O.sides(O.partway(fold, t))) assert.ok(P.some(p => O.dist(p, way.to) < 1e-6), `끝 ${t}`);
  }
});

/** 묶음마다 놓인 자리에서 이어진 자리가 붙어 있고 조각이 늘어나지 않았는지 */
function whole(s, groups, name) {
  const T = new Map(groups.flatMap(g => g.faces.map(f => [f.id, O.mul3(g.place, O.lift(f.m))])));
  assert.equal(T.size, s.faces.length);
  for (const h of s.hinges) for (const p of [h.p, h.q]) assert.ok(close(O.at3(T.get(h.a), ...p), O.at3(T.get(h.b), ...p)), `${name} 이음매`);
  const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
  for (const f of s.faces) f.poly.forEach((p, i) => { const q = f.poly[(i + 1) % f.poly.length]; assert.ok(Math.abs(far(O.at3(T.get(f.id), ...p), O.at3(T.get(f.id), ...q)) - O.dist(p, q)) < 1e-6, `${name} 길이`); });
  return s.faces.flatMap(f => f.poly.map(p => O.at3(T.get(f.id), ...p)));
}

test('동서남북: 모으고 벌리는 내내 종이가 이어져 있고 늘어나지 않으며, 네 귀퉁이가 서로 넘어가지 않는다', () => {
  const s = fortunes.at(-1), { petals } = window.OrigamiPlay;
  for (let k = 0; k <= 10; k++) for (const [x, y] of [[.5 - .048 * k, .5 - .048 * k], [.02 + .041 * k, .02], [.02, .02 + .041 * k]]) {
    const groups = petals(s, x, y); assert.equal(groups.length, 16);
    whole(s, groups, `${x},${y}`);
    for (const g of groups) for (const f of g.faces) for (const p of f.poly) { const q = O.at3(g.T(f), ...p); assert.ok(q[0] * g.sx > -1e-9 && q[1] * g.sy > -1e-9, '귀퉁이를 넘음'); }
  }
  for (const g of petals(s, .5, .5)) for (const f of g.faces) for (const p of f.poly) assert.ok(close(O.at3(g.T(f), ...p), [...O.at(f.m, p), 0]), '모으기 전에는 납작한 그대로');
  assert.equal(window.ORIGAMI_FOLDS.fortune.at(-1).fold.missions.length, 8);
});

test('종이배: 밑을 벌려 세우는 내내 종이가 이어져 있고 늘어나지 않으며, 벌리기 전에는 납작한 그대로다', () => {
  const s = boats.at(-1), fold = window.ORIGAMI_FOLDS.boat.at(-1).fold, { boatParts } = window.OrigamiPlay;
  for (const w of [0, .05, .12, .24]) { const z = whole(s, boatParts(s, fold, w), `${w}`).map(p => p[2]); assert.ok(Math.abs(Math.max(...z) + Math.min(...z)) < 1e-6, '앞뒤가 같다'); }
  for (const g of boatParts(s, fold, 0)) for (const f of g.faces) for (const p of f.poly) assert.ok(close(O.at3(O.mul3(g.place, O.lift(f.m)), ...p), [...O.at(f.m, p), 0]));
});

test('모자: 벌리는 내내 종이가 이어져 있고 늘어나지 않으며, 앞판은 앞으로 뒤판은 뒤로 벌어진다', () => {
  const s = hats.at(-1), fold = window.ORIGAMI_FOLDS.hat.at(-1).fold, { hatParts } = window.OrigamiPlay;
  for (const turn of [0, .4, 1, 1.6, 2.4]) {
    const { groups, hinges } = hatParts(s, fold, turn), faces = groups.flatMap(g => g.faces);
    assert.ok(groups.every(g => g.faces.length));
    whole({ faces, hinges }, groups, `${turn}`);
    for (const g of groups) for (const f of g.faces) for (const p of f.poly) {
      const [x, y, z] = O.at3(O.mul3(g.place, O.lift(f.m)), ...p);
      if (!turn) assert.ok(close([x, y, z], [...O.at(f.m, p), 0]), '벌리기 전에는 납작한 그대로');
      else if (O.at(f.m, p)[1] < -.7) assert.ok(g.zone > 1 ? z > -1e-9 : z < 1e-9, '아래쪽 가장자리가 앞뒤로 벌어진다');
    }
  }
  const front = hatParts(s, fold, 1).groups.filter(g => g.zone > 1).flatMap(g => g.faces).length;
  assert.ok(front > s.faces.length / 2, '뿔과 챙은 앞판에 있다');
});

test('하마: 입을 벌리는 내내 종이가 이어져 있고, 위턱은 위로 아래턱은 아래로 간다', () => {
  const s = hippos.at(-1), { jaws } = window.OrigamiPlay;
  assert.equal(s.faces.length % 4, 0);
  for (const k of [0, .3, .7, 1]) {
    const plates = jaws(s, .42 * k, .57 * k, .85 * k), tip = i => O.at3(plates[i].place, 0, -.5)[2];
    whole(s, plates, `${k}`);
    if (k) assert.ok(tip(2) > .05 && tip(1) < -.05, '두 턱 끝이 벌어진다');
  }
  for (const g of jaws(s, 0, 0, 0)) for (const f of g.faces) for (const p of f.poly) assert.ok(close(O.at3(g.T(f), ...p), [...O.at(f.m, p), 0]), '벌리기 전에는 납작한 그대로');
  const color = i => new Set(s.faces.slice(i * s.faces.length / 4, (i + 1) * s.faces.length / 4).map(f => f.up)).size;
  assert.deepEqual([0, 1, 2, 3].map(color), [2, 2, 2, 2], '판마다 바탕 종이와 접은 문이 한 겹씩 있어 손가락 주머니가 된다');
  assert.equal(window.ORIGAMI_FOLDS.hippo.at(-1).fold.lines.length, 8);
});

test('딱지: 두 장이 십자로 겹치고, 네 세모가 돌아가며 서로를 누른다', () => {
  const s = ttakjis.at(-1), fold = window.ORIGAMI_FOLDS.ttakji[7].fold, top = (x, y) => s.faces.findLast(f => { const P = O.placed(f), a = Math.sign(O.area(P)); return P.every((p, i) => { const q = P[(i + 1) % P.length]; return ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * a > 0; }); });
  for (const f of s.faces) for (const p of O.placed(f)) assert.ok(Math.max(...p.map(Math.abs)) < 1 / 3 + 1e-6, '모두 가운데 네모 안에 들어온다');
  const seen = [[.2, .05], [-.05, .2], [-.2, -.05], [.05, -.2]].map(p => top(...p)); // 오른쪽·위·왼쪽·아래에 보이는 종이
  assert.deepEqual(seen.map(f => f.sheet ?? 1), [2, 1, 2, 1], '색이 번갈아 보인다');
  assert.ok(seen.every(f => !f.up), '색 있는 면이 보인다');
  const { zone, pre } = O.weaveCut(ttakjis[7], fold, 7), count = z => pre.faces.filter(f => zone.get(f.id) === z).length;
  assert.equal(count(1), 6); assert.equal(count(2), 6);
});

test('딱지 끼우기: 끝을 들고 접는 내내 이어져 있고, 접히는 세모가 든 끝을 뚫지 않는다', () => {
  const cut = O.weaveCut(ttakjis[7], window.ORIGAMI_FOLDS.ttakji[7].fold, 7), after = ttakjis[8];
  for (let i = 0; i <= 40; i++) {
    const pose = O.weavePose(cut, Math.PI * i / 40), groups = pose.map((place, z) => ({ place, faces: cut.pre.faces.filter(f => cut.zone.get(f.id) === z) }));
    whole(cut.pre, groups, `${i}`);
    const T = pose[2], n = [T[2], T[5], T[8]], under = groups[1].faces.flatMap(f => f.poly.map(p => O.at3(O.mul3(pose[1], O.lift(f.m)), ...p)));
    for (const p of under) { assert.ok(p[2] > -1e-9, '바닥 아래로 가지 않는다'); assert.ok(p[0] * n[0] + p[1] * n[1] + p[2] * n[2] < 1e-9, `${i}: 든 끝을 뚫음`); }
    if (i === 40) for (const g of groups) for (const f of g.faces) for (const p of f.poly) assert.ok(close(O.at3(O.mul3(g.place, O.lift(f.m)), ...p), [...O.at(face(after, f.id).m, p), 0]), '다 끼운 모습과 같다');
  }
});

test('표창: 둘째 짝은 첫째 짝을 뒤집은 것과 윤곽이 같고, 다 끼우면 뿔 네 개에 가운데 네모의 색이 번갈아 보인다', () => {
  const key = s => new Set(s.faces.flatMap(O.placed).map(p => p.map(v => Math.round(v * 1e6) / 1e6 + 0).join())), first = stars[5].aside, second = stars[9];
  assert.deepEqual([...key(first)].sort(), [...key(second)].sort());
  const s = stars.at(-1), inside = (f, x, y) => { const P = O.placed(f), a = Math.sign(O.area(P)); return P.every((p, i) => { const q = P[(i + 1) % P.length]; return ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * a > 0; }); };
  for (const list of [s.faces, [...s.faces].reverse()]) { // 앞과 뒤
    const seen = [[.05, .06], [-.06, .05], [-.05, -.06], [.06, -.05]].map(([x, y]) => list.findLast(f => inside(f, x - .25, y)).sheet ?? 1);
    assert.deepEqual(seen, [seen[0], 3 - seen[0], seen[0], 3 - seen[0]]);
  }
  for (const [x, y] of [[0, .5], [-.5, -.5], [-.75, .25], [.25, -.25]]) assert.ok([...key(s)].includes(`${x},${y}`), `뿔 ${x},${y}`);
});

test('하트: 다 접으면 앞에는 색만 보이고 좌우가 똑같으며, 가운데가 들어가고 아래가 뾰족하다', () => {
  const s = hearts.at(-1), at = (x, y) => s.faces.findLast(f => inside(O.placed(f), [x, y])), P = s.faces.flatMap(O.placed), top = Math.max(...P.map(p => p[1]));
  for (let x = .013; x < 1; x += .031) for (let y = -.5; y < 1; y += .0317) {
    assert.equal(!!at(x, y), !!at(-x, y), `좌우 ${x.toFixed(2)}, ${y.toFixed(2)}`);
    if (at(x, y)) assert.equal(at(x, y).up, false, '흰 면이 보임');
  }
  assert.ok(!at(.004, top - .05) && at(.35, top - .05), '윗변 가운데가 들어감'); assert.ok(Math.min(...P.map(p => p[1])) < -.35);
});

test('튤립: 꽃은 첫 종이로 끝이 세 개, 줄기는 고른 색과 상관없는 초록 종이로 접고, 앞 종이는 그대로 남는다', () => {
  const s = tulips.at(-1), flower = s.aside, top = x => Math.max(...flower.faces.map(O.placed).flat().filter(p => Math.abs(p[0] - x) < 1e-3).map(p => p[1])), D = Math.SQRT2;
  assert.ok(flower.faces.every(f => !f.sheet && !f.tint)); assert.ok(s.faces.every(f => f.sheet === 2 && f.tint?.length === 3));
  assert.deepEqual(flower.faces, O.done(window.ORIGAMI_FOLDS.tulip.map(st => st.fold), tulips, 1).faces);
  assert.ok(Math.abs(top(0) - D) < 1e-9); for (const x of [.2563 * D, -.2563 * D]) assert.ok(top(x) > D - Math.abs(x) + .1, '옆 꽃잎 끝이 가운데 꽃잎 밖으로 솟는다');
});

test('상자 벽 세우기: 세우는 내내 종이가 늘어나거나 찢어지지 않고, 다 세우면 안팎에 색만 보이는 상자가 된다', () => {
  const s = boxes.at(-1), { boxed } = window.OrigamiPlay, C = Math.SQRT2 / 4, long = (a, b) => Math.hypot(...a.map((n, i) => n - b[i])), whole = s.faces.reduce((sum, f) => sum + Math.abs(O.area(f.poly)), 0);
  for (const [side, ends] of [[0, [0, 0]], [.4, [0, 0]], [1, [0, 0]], [1, [.01, 0]], [1, [.5, 0]], [1, [1, 0]], [1, [1.3, 0]], [1, [1.8, 0]], [1, [2, 0]], [1, [2, .6]], [1, [2, 1.5]], [1, [2, 2]]]) {
    const groups = boxed(s, side, ends), name = `${side} ${ends}`, spots = new Map(); let sum = 0;
    for (const g of groups) for (const f of g.faces) {
      sum += Math.abs(O.area(f.poly));
      const M = O.mul3(g.place, O.lift(f.m)), P = f.poly.map(p => O.at3(M, ...p));
      f.poly.forEach((p, i) => {
        const k = (i + 1) % P.length; assert.ok(Math.abs(long(P[i], P[k]) - O.dist(p, f.poly[k])) < 1e-6, `${name} ${g.part} 길이`);
        const key = `${f.id}:${p.map(n => Math.round(n * 1e4))}`, old = spots.get(key); // 같은 조각의 같은 자리는 어느 묶음에서도 한곳에 있다(겹침을 보이려고 띄운 틈만큼만 다르다)
        if (old) assert.ok(long(old, P[i]) < .1 * C, `${name} ${g.part} 찢어짐 ${long(old, P[i]).toFixed(3)}`); else spots.set(key, P[i]);
        assert.ok(P[i][2] > -1e-6, `${name} ${g.part} 바닥 아래`);
      });
    }
    assert.ok(Math.abs(sum - whole) < 1e-4, `${name} 넓이 ${sum} ${whole}`);
  }
  // 벽을 세울 때 꺾이는 선은 모두 앞 단계에서 접어 둔 선이다: 자리를 나눠도 조각이 새로 잘리지 않는다
  assert.equal(boxed(s, 1, [2, 2]).reduce((sum, g) => sum + g.faces.length, 0), s.faces.length);
  const done = boxed(s, 1, [2, 2]);
  for (const g of done) for (const f of g.faces) for (const p of f.poly) { const [x, y, z] = O.at3(O.mul3(g.place, O.lift(f.m)), ...p); assert.ok(Math.abs(x) < C + 1e-6 && Math.abs(y) < C + 1e-6 && z < C + 1e-6, `${g.part} 상자 밖`); }
  for (const g of done.filter(g => ['wall', 'end', 'inner', 'tip'].includes(g.part))) { // 겉벽은 바깥, 안벽은 안쪽, 끝은 위쪽으로 색 면이 온다
    const list = g.part === 'wall' || g.part === 'end' ? g.faces.filter(f => f.up) : g.faces, n = [2, 5, 8].map(i => g.place[i]), way = { wall: [-g.x, 0, 0], end: [0, -g.y, 0], inner: [0, g.y, 0], tip: [0, 0, -1] }[g.part];
    assert.ok(list.length); for (const f of list) assert.ok(f.up && Math.abs(n[0] * way[0] + n[1] * way[1] + n[2] * way[2] - 1) < 1e-6, `${g.part} 색 면`);
  }
});

test('풍선: 다 접으면 앞뒤가 같은 육각형이고, 네 끝이 저마다 주머니의 두 겹 밑에 끼워진다', () => {
  const s = balloons.at(-1), P = s.faces.flatMap(O.placed); assert.ok(P.every(([x, y]) => Math.abs(x) < .25 + 1e-9 && y < 1e-9 && y > -1 - 1e-9 && Math.abs(x) <= Math.min(-y, 1 + y) + 1e-9));
  const inside = (f, x, y) => { const Q = O.placed(f), a = Math.sign(O.area(Q)); return Q.every((p, i) => { const q = Q[(i + 1) % Q.length]; return ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * a > 0; }); };
  const tip = f => f.poly.every(([x, y]) => Math.abs(x) + Math.abs(y) >= 1.5 - 1e-6 && Math.max(Math.abs(x), Math.abs(y)) > .75 - 1e-6) && f.poly.some(([x, y]) => Math.abs(x) > .95 || Math.abs(y) > .95);
  for (const list of [s.faces, [...s.faces].reverse()]) for (const x of [.2, -.2]) {
    const stack = list.filter(f => inside(f, x, -.42)).slice(-6).map(tip);
    assert.deepEqual([...stack], [true, true, true, true, false, false]); // 끼운 끝 네 겹 위를 주머니 두 겹이 덮는다
  }
});

test('풍선 튀기기: 말한 횟수만큼 튀고, 바닥에서 시작해 바닥에서 끝난다', () => {
  for (const n of [3, 5, 7]) {
    const H = Array.from({ length: 2001 }, (_, i) => window.OrigamiPlay.bounce(n, i / 2000)), up = H.map(h => h.up);
    assert.equal(up.filter((h, i) => i && i < 2000 && h > up[i - 1] && h >= up[i + 1]).length, n);
    assert.ok(up[0] < 1e-9 && up.at(-1) < 1e-9 && H.at(-1).hit === 0 && up.every(h => h >= 0 && h < .43));
  }
});

test('풍선 불기: 부푸는 내내 이어져 있고 앞뒤 면은 늘어나지 않으며, 다 불면 한 변이 1/2인 네모 상자가 된다', () => {
  const s = balloons.at(-1), long = (a, b) => Math.hypot(...a.map((n, i) => n - b[i])), { puff } = window.OrigamiPlay;
  for (const full of [0, .1, .3, .5, 2 / 3, .8, 1]) {
    const { groups, hinges } = puff(s, full), at = new Map(groups.flatMap(g => g.faces.map(f => [f.id, p => O.at3(O.mul3(g.place, O.lift(f.m)), ...p)])));
    for (const h of hinges) for (const p of [h.p, h.q]) assert.ok(long(at.get(h.a)(p), at.get(h.b)(p)) < 1e-6, `${full} 이음매`);
    const all = groups.flatMap(g => g.faces.flatMap(f => f.poly.map(at.get(f.id))));
    for (const g of groups) for (const f of g.faces) f.poly.forEach((p, i) => {
      const q = f.poly[(i + 1) % f.poly.length], now = long(at.get(f.id)(p), at.get(f.id)(q)), was = O.dist(p, q);
      assert.ok(g.side && full > 0 && full < 1 ? now < was + 1e-6 && now > was * .707 : Math.abs(now - was) < 1e-6, `${full} 길이 ${was} → ${now}`);
    });
    if (full === 0) for (const p of all) assert.ok(Math.abs(p[2]) < 1e-9);
    if (full === 1) for (const [x, y, z] of all) { const m = Math.max(Math.abs(x), Math.abs(y + .5), Math.abs(z)); assert.ok(Math.abs(m - .25) < 1e-6, '상자 겉면 위에 있다'); }
  }
});

test('표창 끼우기: 접히는 끝이 들린 입구를 뚫지 않고, 입구가 휘는 선 말고는 모두 이어져 있다', () => {
  for (const i of [10, 12]) {
    const fold = window.ORIGAMI_FOLDS.star[i].fold, cut = O.weaveCut(stars[i], fold, i), after = stars[i + 1], slits = O.sides(fold).map(one => one.lift.slit);
    for (let k = 0; k <= 30; k++) {
      const pose = O.weavePose(cut, Math.PI * k / 30), T = f => O.mul3(pose[cut.zone.get(f.id)], O.lift(f.m));
      for (const z of [1, 3]) {
        const [A, line] = [pose[z + 1], cut.holds[(z - 1) / 2]], n = [A[2], A[5], A[8]];
        for (const f of cut.pre.faces) if (cut.zone.get(f.id) === z) for (const p of f.poly) { const q = O.at3(T(f), ...p); assert.ok(q[2] > -1e-9); assert.ok((q[0] - line.p[0]) * n[0] + (q[1] - line.p[1]) * n[1] + q[2] * n[2] < 1e-9, `${i + 1}단계 ${k}: 입구를 뚫음`); }
      }
      for (const h of cut.pre.hinges) {
        const a = face(cut.pre, h.a), b = face(cut.pre, h.b), on = ({ from, to }) => [h.p, h.q].every(p => { const q = O.at(a.m, p); return Math.abs(O.dist(q, from) - O.dist(q, to)) < 1e-6; });
        if (slits.some(on)) continue;
        for (const p of [h.p, h.q]) assert.ok(close(O.at3(T(a), ...p), O.at3(T(b), ...p)), `${i + 1}단계 ${k} 이음매`);
      }
      if (k === 30) for (const f of cut.pre.faces) for (const p of f.poly) assert.ok(close(O.at3(T(f), ...p), [...O.at(face(after, f.id).m, p), 0]), '다 끼운 모습과 같다');
    }
  }
});

test('팽이 손잡이: 십자로 세우는 내내 이어져 있고 늘어나지 않으며, 다 세우면 날개가 몸통의 주머니 입구보다 길다', () => {
  const s = tops[10], { wings, pinch } = window.OrigamiPlay; let last = -1;
  for (const r of [.5, .499, .48, .45, .41, .38, .365]) {
    const { groups, hinges } = wings(s, r), faces = groups.flatMap(g => g.faces); assert.ok(groups.every(g => g.faces.length === groups[0].faces.length));
    whole({ faces, hinges }, groups, `${r}`);
    const { O: tip, M } = pinch(r); assert.ok(tip[2] > last); last = tip[2]; assert.ok(M[0] >= 0 && M[1] > -.25);
  }
  assert.ok(pinch(.365).K[0] > .25 + .1);
  const body = tops[7].aside, ears = body.hinges.filter(h => h.op === window.ORIGAMI_FOLDS.top.at(-1).fold.ears);
  assert.equal(ears.length, 12); // 네 귀에 세 조각씩: 바깥 한 겹, 가운데에서 만나는 속 두 조각
  for (const h of ears) for (const p of [h.p, h.q]) assert.ok(Math.abs(Math.max(...O.at(face(body, h.a).m, p).map(Math.abs)) - .25) < 1e-6, '주머니 입구는 가운데에서 1/4');
  const { O: tip, K } = pinch(.365), flap = window.OrigamiPlay.pocket(body, 6, 1), high = u => tip[2] * (1 - u / K[0]);
  assert.deepEqual([...flap.groups].map(g => g.faces.length), Array(8).fill(4)); // 귀마다 접어 넘긴 쪽과 밑에 남은 쪽이 두 겹씩, 가운데 줄에서 반씩
  for (const g of flap.groups) for (const f of g.faces) for (const p of f.poly) {
    const [x, y, z] = O.at3(O.mul3(g.place, O.lift(f.m)), ...p), [u, w] = [Math.abs(x), Math.abs(y)].sort((a, b) => b - a);
    assert.ok(z > -1e-9 && u > .25 - 1e-6 && u < .5 + 1e-6);
    if (w < 1e-6) assert.ok(z >= high(u) - 1e-6, '들린 귀가 날개를 덮는다');
    if (Math.abs(u + w - .5) < 1e-6) assert.ok(Math.abs(z) < 1e-6, '바깥 변은 몸통에 붙어 있다');
  }
});

test('뒤로 접으면 접힌 종이가 맨 아래로 가고 앞에서는 보이지 않는다', () => {
  const [before, after] = dogs.slice(5, 7), moved = after.faces.filter(f => { const old = face(before, f.id); return !old || !close(old.m, f.m); }), tops = after.faces.slice(0, moved.length);
  assert.ok(moved.length > 0); assert.deepEqual(tops.map(f => f.id).sort(), moved.map(f => f.id).sort());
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
