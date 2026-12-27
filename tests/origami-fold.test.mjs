// 종이접기 엔진과 비행기 순서 자료: 종이가 찢어지거나 사라지지 않고, 순서대로 접으면 양 날개가 같은 비행기가 되는지 본다.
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
