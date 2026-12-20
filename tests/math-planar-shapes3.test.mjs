// 3-1 평면도형 탐험관 시험 (docs/math_3-4_move_spec.md §10): 도형 만들기, 문제·보기·힌트, 그림이 답과 맞는지, 한 판의 짜임,
// 실제 화면(선 늘이기·모두 찾기·누르기·틀린 유형 다시·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/planar_shapes.html';
const N = 400;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'angles_concept-core', 'planar_shapes-core', 'planar_shapes-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const C = W.PlanarCore;
const P = W.PlanarPractice;
const ALL = Object.values(P.KINDS).flatMap((k) => [...k]);
const choices = (p) => [p.answerText, ...p.wrongs.map((w) => w.token)];

// 꼭짓점에서 바로 잰 값 (부품의 셈을 쓰지 않는다)
function measured(pts) {
  const n = pts.length; const at = (i) => pts[(i + n) % n];
  const angles = []; const sides = [];
  for (let i = 0; i < n; i += 1) {
    const [p, v, q] = [at(i - 1), at(i), at(i + 1)]; const a = [p[0] - v[0], p[1] - v[1]]; const b = [q[0] - v[0], q[1] - v[1]];
    angles.push(Math.acos((a[0] * b[0] + a[1] * b[1]) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI); sides.push(Math.hypot(...b));
  }
  const rights = angles.flatMap((x, i) => Math.abs(x - 90) < 0.01 ? [i] : []);
  return { angles, sides, rights, same: Math.max(...sides) / Math.min(...sides) < 1.001, ratio: Math.max(...sides) / Math.min(...sides) };
}
const isTri = (m) => m.angles.length === 3 && m.rights.length === 1;
const isRect = (m) => m.angles.length === 4 && m.rights.length === 4;
const isSquare = (m) => isRect(m) && m.same;

function checkWords(p) {
  const text = [p.question, p.explain, ...(p.wrongs ? choices(p) : [])].join(' | ');
  assert.doesNotMatch(text, /예각|둔각|평각|둘레|평행|사다리꼴|마름모|undefined|NaN|\(이\)|\d번째 보기|[013678]라서|[2459]이라서/, text);
}
function checkHints(p) {
  const hints = P.hintsOf(p);
  for (const x of p.wrongs) { const h = hints[x.mistake]; assert.ok(h && h.length <= 26, `${p.kind} ${x.mistake} ${h}`); assert.ok(!W.MathDrill.tells(h, p.answerText), `${p.kind} 힌트 「${h}」`); }
}

test('도형 만들기: 직각이 아닌 각은 15° 넘게 떨어지고, 꼭짓점은 시계 반대 방향이고, 이름이 맞다', () => {
  const rng = seeded(1);
  for (const kind of C.KINDS) for (let i = 0; i < 200; i += 1) {
    const pts = C.make(kind, rng); const m = measured(pts); const tag = `${kind} ${m.angles.map(Math.round)}`;
    assert.ok(pts.reduce((s, p, k) => { const q = pts[(k + 1) % pts.length]; return s + p[0] * q[1] - p[1] * q[0]; }, 0) > 0, tag);
    assert.ok(m.angles.every((a, k) => m.rights.includes(k) || Math.abs(a - 90) >= 14.99), tag); assert.deepEqual([...C.rightsOf(pts)], m.rights, tag);
    assert.equal(C.nameOf(pts), isSquare(m) ? 'square' : isRect(m) ? 'rect' : isTri(m) ? 'rt' : pts.length === 3 ? 'tri' : 'other', tag);
    if (kind === 'rect') assert.ok(m.ratio >= 1.4); if (kind === 'rhombus') assert.ok(m.same && !m.rights.length);
  }
});

// 선 그림 자료 → 맞는 이름들
function namesOf(kind, L, R) { return kind === 'lr' ? [`반직선 ${L}${R}`] : kind === 'rl' ? [`반직선 ${R}${L}`] : [`${kind === 'seg' ? '선분' : '직선'} ${L}${R}`, `${kind === 'seg' ? '선분' : '직선'} ${R}${L}`]; }
const lineOf = (name, L) => !name.startsWith('반직선') ? name.slice(0, 2) : name[4] === L ? '→' : '←';

// 같은 보기 묶음에서는 어느 것이나 답이 될 수 있어야 한다
function checkFair(kind, count, keyOf, check) {
  const rng = seeded(count + kind.length); const sets = {};
  for (let i = 0; i < count; i += 1) {
    const p = P.makeProblem(kind, rng); check(p); checkWords(p); checkHints(p); assert.equal(new Set(choices(p)).size, 3);
    const keys = choices(p).map((c) => keyOf(c, p)); const set = (sets[[...keys].sort().join('|')] ||= {}); set[keys[0]] = (set[keys[0]] || 0) + 1;
  }
  for (const [name, got] of Object.entries(sets)) { const all = Object.values(got).reduce((a, b) => a + b); assert.equal(Object.keys(got).length, 3, name); for (const v of Object.values(got)) assert.ok(v / all >= 0.2 && v / all <= 0.47, `${kind} ${name} ${Object.values(got)}`); }
  return Object.keys(sets).length;
}

test('선의 이름: 그림·설명과 맞는 이름이 하나뿐이고, 보기 묶음마다 세 보기가 고르게 답이 된다', () => {
  const key = (c, p) => lineOf(c, p.pic.left);
  const one = (p) => { const right = namesOf(p.pic.kind, p.pic.left, p.pic.right); assert.deepEqual(choices(p).map((c) => right.includes(c)), [true, false, false]); assert.ok(p.explain.includes(p.answerText)); };
  assert.equal(checkFair('name', 1200, key, (p) => { one(p); assert.equal(p.show.kind, p.pic.kind); assert.equal(p.show.tilt, p.pic.tilt); assert.ok(!p.show.marks && p.pic.marks); }), 4);
  assert.equal(checkFair('mean', 1200, key, (p) => {
    one(p); const [a, b] = p.question.match(/[ㄱ-ㅅ](?=[과에을 ])/g);
    assert.deepEqual(p.question.includes('시작해') ? [`반직선 ${a}${b}`] : namesOf(p.question.includes('양쪽') ? 'line' : 'seg', a, b), p.question.includes('시작해') ? [p.answerText] : namesOf(p.pic.kind, a, b));
  }), 4);
});

test('선 누르기: 물은 이름과 맞는 선이 하나뿐이고, 「반직선이 둘이면 반직선」 같은 치우침이 없다', () => {
  const rng = seeded(5); const two = { ray: 0, all: 0 };
  for (let i = 0; i < 1200; i += 1) {
    const p = P.makeProblem('pick', rng); const name = p.question.slice(0, p.question.indexOf('을')); checkWords(p);
    assert.deepEqual([...p.figs].filter((f) => namesOf(f.line, f.left, f.right).includes(name)).map((f) => f.key), [p.answerText]); assert.equal(new Set(p.figs.map((f) => f.key)).size, 3);
    if (p.figs.filter((f) => f.key.startsWith('반')).length === 2) { two.all += 1; if (name.startsWith('반')) two.ray += 1; }
    for (const f of p.figs) assert.ok(P.tapHint(p, f.key).length <= 26);
  }
  assert.ok(two.ray / two.all > 0.55 && two.ray / two.all < 0.78, JSON.stringify(two));
});

test('선 만들기: 늘인 쪽에서 나온 이름이 물은 것과 맞고, 힌트가 실수에 맞다', () => {
  const rng = seeded(6); const seen = {};
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('make', rng); checkWords(p); seen[p.line] = (seen[p.line] || 0) + 1; const name = p.question.slice(0, p.question.indexOf('을')); const right = [];
    assert.equal(P.builtName(p, { left: false, right: false }), 0);
    for (const [left, right2] of [[true, false], [false, true], [true, true]]) {
      const got = P.builtName(p, { left, right: right2 }); if (got === p.target) { right.push(namesOf(left && right2 ? 'line' : left ? 'rl' : 'lr', p.left, p.right).includes(name)); continue; }
      const h = P.submitHint(p, got); assert.ok(h.length <= 26 && !h.includes(name)); assert.match(h, p.line === 'line' ? /없어요/ : left && right2 ? /있어요/ : /먼저 읽은/);
    }
    assert.deepEqual(right, [true]);
  }
  assert.ok(Object.keys(seen).length === 3 && Object.values(seen).every((v) => v > N * 0.25), JSON.stringify(seen));
});

for (const [kind, solve] of Object.entries({
  segs: (p) => p.show.pts.length - p.show.curved.length,
  side: (p) => { const i = p.show.labels.indexOf('?'); return parseInt(p.show.labels[(i + 2) % 4], 10); },
  sum: (p) => { const [a, b] = p.show.labels.filter(Boolean).map((t) => parseInt(t, 10)); return 2 * (a + (b || a)); }
})) {
  test(`${kind}: 정답이 그림으로 다시 푼 값이고, 정답 자리가 고르고, 첫 힌트가 답을 말하지 않는다`, () => {
    const rng = seeded(kind.length * 41); const pos = [0, 0, 0]; const seen = new Set();
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const v = choices(p).map((t) => parseInt(t, 10)); const tag = `${kind} ${choices(p)}`;
      assert.equal(v[0], solve(p), tag); assert.equal(new Set(v).size, 3, tag); assert.ok(v.every((x) => x > 0), tag); assert.ok(p.explain.includes(p.answerText), tag); checkWords(p); checkHints(p);
      pos[v.filter((x) => x < v[0]).length] += 1; seen.add(String(p.show.labels || p.show.pts));
      if (p.show.labels) { const m = measured(p.show.pts); assert.ok(isRect(m)); p.show.labels.forEach((t, k) => { if (/\d/.test(t)) assert.ok(Math.abs(m.sides[k] - parseInt(t, 10)) < 0.01, '그린 길이의 비가 적힌 길이와 같다'); }); assert.equal(Boolean(p.square), m.same); }
      else assert.ok(v[0] >= 3 && p.show.pts.length <= 7);
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `정답 자리 ${pos}`); assert.ok(seen.size >= 15);
  });
}

test('각: 누르기의 답이 하나뿐이고, 이름과 꼭짓점은 가운데 글자이고, 그 글자가 치우치지 않는다', () => {
  const rng = seeded(8); const mids = {};
  for (let i = 0; i < N; i += 1) {
    const a = P.makeProblem('angle', rng); const ok = a.figs.filter((f) => (f.shape === 'angle') !== a.not); assert.deepEqual([...ok].map((f) => f.key), [a.answerText]);
    for (const f of a.figs) if (f.key !== a.answerText) assert.ok(P.tapHint(a, f.key).length <= 26); assert.equal(new Set(a.figs.map((f) => f.key)).size, 3);
    const n = P.makeProblem('angleName', rng); assert.deepEqual(choices(n).map((c) => c[3] === n.show.names[1]), [true, false, false]); assert.ok(choices(n).every((c) => [...c.slice(2)].sort().join('') === [...n.show.names].sort().join(''))); checkHints(n);
    const mid = [...n.show.names].sort().indexOf(n.show.names[1]); mids[mid] = (mids[mid] || 0) + 1;
    const v = P.makeProblem('vertex', rng); assert.equal(v.question[3], v.answerText); assert.equal(v.dots.length, 3); for (const p of [a, n, v]) checkWords(p);
  }
  assert.ok(Object.values(mids).every((x) => x > N * 0.25), JSON.stringify(mids));
});

test('직각 견주기·누르기: 직각이 아니면 15° 넘게 떨어져 있고, 세 답이 고르고, 직각이 늘 가운데 크기는 아니다', () => {
  assert.equal(checkFair('compare', N, (c) => c, (p) => { assert.ok(p.show.deg === 90 || Math.abs(p.show.deg - 90) >= 15); assert.equal(p.answerText, p.show.deg === 90 ? '직각이에요' : p.show.deg < 90 ? '직각보다 작아요' : '직각보다 커요'); assert.equal(p.order.length, 3); }), 1);
  const rng = seeded(9); let middle = 0; const turns = new Set();
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('pickRight', rng); const others = p.figs.filter((f) => f.deg !== 90); assert.equal(others.length, 2); assert.ok(others.every((f) => Math.abs(f.deg - 90) >= 15)); assert.equal(new Set(p.figs.map((f) => f.key)).size, 3);
    if (others[0].deg < 90 !== others[1].deg < 90) middle += 1; p.figs.forEach((f) => turns.add(f.turn)); checkWords(p); assert.ok(P.tapHint(p, others[0].key).length <= 26);
  }
  assert.ok(middle / N < 0.65 && turns.size === 24, `${middle}`);
});

test('직각 모두 찾기: 고를 모퉁이가 잰 것과 같고, 1~4개가 나오고, 힌트가 더 누른 것과 덜 누른 것을 가린다', () => {
  const rng = seeded(10); const counts = {};
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('rights', rng); const m = measured(p.pts); assert.deepEqual([...p.corners], m.rights); counts[m.rights.length] = (counts[m.rights.length] || 0) + 1; assert.equal(P.cornerName(m.rights), p.target); checkWords(p);
    const bad = m.angles.findIndex((x, k) => !m.rights.includes(k)); if (bad >= 0) assert.match(P.submitHint(p, P.cornerName([...m.rights, bad])), /아닌 곳/);
    if (m.rights.length > 1) assert.match(P.submitHint(p, P.cornerName(m.rights.slice(1))), /더 있어요/);
  }
  assert.deepEqual(Object.keys(counts), ['1', '2', '3', '4']); assert.equal(P.cornerName([]), 0); assert.equal(P.cornerName([2, 0]), '모퉁이 1·3');
});

test('도형 모두 찾기: 잰 것과 같고, 직사각형에는 정사각형이 들어가고, 비스듬한 것과 반듯한 것이 함께 있다', () => {
  const rng = seeded(11); const rule = { rt: isTri, rect: isRect, square: isSquare }; const goals = {};
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('all', rng); const fits = p.figs.filter((f) => rule[p.goal](measured(f.pts))); goals[p.goal] = (goals[p.goal] || 0) + 1; checkWords(p);
    assert.equal(p.figs.length, 6); assert.equal(new Set(p.figs.map((f) => f.key)).size, 6); assert.equal(fits.map((f) => f.key).join('·'), p.target); assert.ok(fits.length === 2 || fits.length === 3);
    assert.ok(fits.some((f) => f.slant) && fits.some((f) => !f.slant)); if (p.goal === 'rect') assert.equal(fits.filter((f) => isSquare(measured(f.pts))).length, 1);
    for (const f of p.figs) { const m = measured(f.pts); assert.ok(isSquare(m) || !isRect(m) || m.ratio >= 1.4); const h = P.submitHint(p, f.key); assert.ok(h.length <= 26); if (f.ok) assert.doesNotMatch(h, /맞는지|세어|길이/); }
    if (p.goal === 'rect') assert.equal(P.submitHint(p, P.figNames(p, fits.filter((f) => f.name !== 'square').map((f) => f.key))), '네 각이 모두 직각인 것을 봐요');
  }
  assert.ok(Object.values(goals).every((v) => v > N * 0.25), JSON.stringify(goals));
});

test('까닭 고르기: 꼭짓점으로 다시 가린 까닭과 같고, 맞는 까닭이 하나뿐이고, 세 까닭이 고르게 답이 된다', () => {
  const rules = {
    whyTri: { '네, 한 각이 직각이에요': isTri, '아니요, 직각이 없어요': (m) => !m.rights.length, '아니요, 변이 3개가 아니에요': (m) => m.angles.length !== 3 },
    rel: { '직사각형이지만 정사각형은 아니에요': (m) => isRect(m) && !m.same, '직사각형이면서 정사각형이에요': isSquare, '직사각형이 아니에요': (m) => !isRect(m) },
    whySquare: { '네, 네 각이 직각이고 네 변이 같아요': isSquare, '아니요, 네 변의 길이가 같지 않아요': (m) => !m.same, '아니요, 네 각이 직각이 아니에요': (m) => !m.rights.length }
  };
  for (const [kind, rule] of Object.entries(rules)) checkFair(kind, N, (c) => c, (p) => { const m = measured(p.show.pts); assert.deepEqual(choices(p).map((c) => rule[c](m)), [true, false, false], kind); assert.deepEqual([...p.pic.rights], m.rights); assert.equal(p.column, true); });
});

test('점 골라 완성하기: 네 점 가운데 하나만 맞고, 점이 모눈 안에서 서로 떨어져 있다', () => {
  const rng = seeded(12); let slant = 0; let far = 0;
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('dot', rng); const fits = p.dots.filter((d) => { const m = measured([...p.given, d.at]); return p.rect ? isRect(m) : m.angles.length === 3 && m.angles.some((a) => Math.abs(a - 90) < 1); }); checkWords(p);
    assert.deepEqual([...fits].map((d) => d.key), ['맞는 점']); assert.equal(p.dots.length, 4); const pts = [...p.dots.map((d) => d.at), ...p.given]; assert.ok(pts.every(([x, y]) => x >= 0 && x <= C.GX && y >= 0 && y <= C.GY));
    for (let a = 0; a < 4; a += 1) for (let b = a + 1; b < pts.length; b += 1) assert.ok(C.dist(pts[a], pts[b]) >= 1.4); if (p.given[0][0] !== p.given[1][0] && p.given[0][1] !== p.given[1][1]) slant += 1;
    const from = p.given[p.rect ? 1 : 0]; if (p.dots.every((d) => d.key === '맞는 점' || C.dist(d.at, from) < C.dist(fits[0].at, from))) far += 1;
  }
  assert.ok(slant / N > 0.2 && slant / N < 0.5 && far / N < 0.45, `${slant} ${far}`);
});

test('한 판: 5문제씩이고 열여덟 유형이 모두 나오고, 1관의 선은 서로 다르다', () => {
  const rng = seeded(13); const kinds = new Set();
  for (let i = 0; i < 100; i += 1) {
    const r = [1, 2, 3].map((l) => P.makeRound(l, rng)); r.flat().forEach((p) => kinds.add(p.kind)); assert.deepEqual(r.map((x) => x.length), [5, 5, 5]);
    const lines = r[0].filter((p) => ['name', 'pick', 'mean'].includes(p.kind)).map((p) => p.line); assert.equal(new Set(lines).size, 3);
  }
  assert.equal(kinds.size, 18); assert.equal(ALL.length, 18);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
function open(lab, kinds, test2) {
  const pg = unitPage('planar_shapes'); const Q = pg.win.PlanarPractice; pg.asks = [];
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); const box = ask(ui, o); pg.last = box; return box; };
  const make = Q.makeRound; const one = (k) => { for (;;) { const p = Q.makeProblem(k); if (!test2 || test2(p)) return p; } };
  Q.makeRound = (l) => { pg.round = kinds ? kinds.map(one) : make(l); return pg.round; };
  pg.box = pg.open(lab); return pg;
}
const choice = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && e.textContent === t).at(-1);
const answer = (pg) => choice(pg.last, pg.asks.at(-1).answer).click();
const figs = (box) => box.all((e) => e.tag === 'button' && e.cls.has('ps-fig'));
const fig = (box, key) => figs(box).filter((b) => b.dataset.key === key).at(-1);
const hits = (box) => box.all((e) => e.cls.has('ps-hit'));
const has = (box, cls) => box.all((e) => e.cls.has(cls)).length;
const press = (pg, i) => hits(pg.box)[i].on.click();
// 그린 자리로 누를 점을 찾는다
const dotOf = (pg, p, key) => { const open2 = p.dots.map((d) => d.key); const list = hits(pg.box); assert.equal(list.length, open2.length); return open2.indexOf(key); };
function extend(pg, p) { if (p.line !== 'lr') live(pg.box, '왼쪽으로').click(); if (p.line !== 'rl') live(pg.box, '오른쪽으로').click(); }
function solveNow(pg, p) {
  if (p.kind === 'make') { extend(pg, p); return live(pg.box, '다 만들었어요').click(); }
  if (p.kind === 'rights') { p.corners.forEach((i) => press(pg, i)); return live(pg.box, '다 찾았어요').click(); }
  if (p.kind === 'all') { p.target.split('·').forEach((k) => fig(pg.box, k).click()); return live(pg.box, '다 찾았어요').click(); }
  if (p.figs) return fig(pg.box, p.answerText).click();
  if (p.dots) return press(pg, dotOf(pg, p, p.answerText));
  return answer(pg);
}

test('세 관 모두 연습이 먼저이고 접힌 살펴보기가 있으며, 첫 판을 끝내면 한 판 더가 나온다', () => {
  for (let lab = 0; lab < 3; lab += 1) {
    const pg = open(lab); assert.equal(pg.box.querySelector('.mx-peek').children.length, 1, '접혀 있음'); assert.equal(pg.round.length, 5);
    for (const p of [...pg.round]) solveNow(pg, p);
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`); assert.deepEqual([...new Set(pg.calls.log.map((x) => x[0]))], ['done']);
  }
});

test('선 만들기: 내야 넘어가고, 이름을 글로 알려 주지 않고, 두 번째 틀리면 점선이 나오고, 판 끝에 다시 나온다', () => {
  const pg = open(0, ['make', 'name'], (p) => p.kind !== 'make' || p.line === 'lr'); const L = look(pg.box); const send = () => live(pg.box, '다 만들었어요').click(); const p = pg.round[0];
  send(); assert.match(L.hint(), /늘여/); assert.deepEqual(pg.calls.log, []);
  live(pg.box, '왼쪽으로').click(); assert.equal(pg.box.all((e) => e.tag === 'p' && e.textContent.includes(`반직선 ${p.right}${p.left}`)).length, 0); send(); assert.match(L.hint(), /먼저 읽은/); assert.equal(has(pg.box, 'ps-goal'), 0); send(); assert.equal(has(pg.box, 'ps-goal'), 0, '고치지 않고 또 내면 세지 않는다');
  live(pg.box, '오른쪽으로').click(); send(); assert.equal(has(pg.box, 'ps-goal'), 1); assert.equal(has(pg.box, 'ps-arrow'), 0);
  live(pg.box, '왼쪽으로').click(); assert.equal(pg.asks.length, 0, '맞게 늘여도 내야 넘어간다'); send(); assert.equal(pg.asks.length, 1); answer(pg);
  assert.ok(live(pg.box, '다 만들었어요') && pg.box.textContent.includes('한 번 더'), '판 끝에 다시');
  assert.deepEqual(pg.calls.log.filter((x) => x[1] === 'g:pl3-make'), [['wrong', 'g:pl3-make', `반직선 ${p.right}${p.left}`], ['wrong', 'g:pl3-make', `직선 ${p.left}${p.right}`], ['hint', 'g:pl3-make'], ['done', 'g:pl3-make']]);
});

test('모두 찾기: 덜 찾거나 더 누르면 넘어가지 않고, 두 번째 틀리면 정답이 모두 반짝인다', () => {
  const pg = open(1, ['rights'], (p) => p.corners.length === 2 && p.pts.length > 3); const p = pg.round[0]; const send = () => live(pg.box, '다 찾았어요').click(); const bad = p.pts.findIndex((x, i) => !p.corners.includes(i));
  send(); assert.deepEqual(pg.calls.log, []); press(pg, p.corners[0]); send(); assert.match(look(pg.box).hint(), /더 있어요/); assert.equal(has(pg.box, 'ps-ring'), 0); press(pg, bad); send(); assert.equal(has(pg.box, 'ps-ring'), 2);
  press(pg, bad); press(pg, p.corners[1]); send(); assert.equal(has(pg.box, 'ps-mark'), 2, '맞히면 직각 표시');
  const all = open(2, ['all'], (q) => q.goal === 'rect'); const q = all.round[0]; const go = () => live(all.box, '다 찾았어요').click(); const glow = () => figs(all.box).filter((b) => b.cls.has('mx-glow')).map((b) => b.dataset.key); const keys = q.target.split('·');
  keys.filter((k) => !k.startsWith('정')).forEach((k) => fig(all.box, k).click()); go(); assert.match(look(all.box).hint(), /네 각이 모두 직각/); assert.deepEqual(glow(), []);
  const extra = q.figs.find((f) => !f.ok).key; fig(all.box, extra).click(); go(); assert.deepEqual(glow().sort(), [...keys].sort()); fig(all.box, extra).click(); fig(all.box, keys.find((k) => k.startsWith('정'))).click(); go(); assert.ok(all.calls.log.some((x) => x[0] === 'done'));
});

test('누르기: 첫 오답에는 힌트만, 다음에는 정답이 반짝인다', () => {
  for (const [lab, kind] of [[0, 'pick'], [1, 'angle'], [1, 'pickRight']]) {
    const pg = open(lab, [kind]); const p = pg.round[0]; const wrong = p.figs.map((f) => f.key).filter((k) => k !== p.answerText); const glow = () => figs(pg.box).filter((b) => b.cls.has('mx-glow')).map((b) => b.dataset.key);
    fig(pg.box, wrong[0]).click(); assert.ok(look(pg.box).hint().includes(P.tapHint(p, wrong[0])), kind); assert.deepEqual(glow(), []); fig(pg.box, wrong[1]).click(); assert.deepEqual(glow(), [p.answerText]); fig(pg.box, p.answerText).click(); assert.equal(has(pg.box, 'is-right'), 1, kind);
  }
  for (const [lab, kind] of [[1, 'vertex'], [2, 'dot']]) {
    const pg = open(lab, [kind]); const p = pg.round[0]; const left = p.dots.map((d) => d.key); const go = (k) => { hits(pg.box)[left.indexOf(k)].on.click(); left.splice(left.indexOf(k), 1); }; const wrong = left.filter((k) => k !== p.answerText);
    go(wrong[0]); assert.equal(has(pg.box, 'ps-ring'), 0); assert.ok(look(pg.box).hint().includes(P.tapHint(p, wrong[0]))); go(wrong[1]); assert.equal(has(pg.box, 'ps-ring'), 1); go(p.answerText); assert.ok(pg.calls.log.some((x) => x[0] === 'done'));
  }
});

test('문제의 선에는 화살표와 빨간 시작점이 없고, 틀리면 나오는 그림에 있다', () => {
  const pg = open(0, ['name'], (p) => p.line === 'lr'); assert.equal(has(pg.box, 'ps-arrow') + has(pg.box, 'is-start'), 0); choice(pg.last, pg.asks[0].wrongs[0].token).click(); assert.ok(has(pg.box, 'ps-arrow') === 1 && has(pg.box, 'is-start') === 2);
  const pick = open(0, ['pick']); assert.equal(has(pick.box, 'ps-arrow') + has(pick.box, 'is-start'), 0);
  for (const [lab, kind] of [[0, 'mean'], [0, 'segs'], [1, 'angleName'], [1, 'compare'], [2, 'whyTri'], [2, 'rel'], [2, 'whySquare'], [2, 'side'], [2, 'sum']]) { const q = open(lab, [kind]); const pic = q.box.querySelector('.mx-later-pic'); assert.equal(pic.children.length, 0, kind); choice(q.last, q.asks[0].wrongs[0].token).click(); assert.equal(pic.children.length, 1, kind); }
});

test('살펴보기: 세 관 모두 갖고 놀던 그림을 치우고 문제 하나를 묻고, 틀려도 연습에 적히지 않는다', () => {
  for (let lab = 0; lab < 3; lab += 1) {
    const pg = open(lab); const wrap = pg.box.querySelector('.mx-peek'); wrap.children[0].click(); const inner = wrap.children[1];
    if (lab === 0) { live(inner, '직선 ㄱㄴ').click(); live(inner, '반직선 ㄴㄱ').click(); assert.equal(has(inner, 'ps-arrow'), 1); }
    if (lab === 1) { live(inner, '한 번 접기').click(); live(inner, '또 접기').click(); assert.equal(has(inner, 'ps-mark'), 1); live(inner, '펼치기').click(); assert.equal(has(inner, 'ps-mark'), 4); }
    if (lab === 2) { const s = inner.querySelector('.ps-slider'); s.value = '4'; s.on.input(); assert.ok(inner.textContent.includes('정사각형이에요. 직사각형이기도 해요.')); s.value = '6'; s.on.input(); assert.ok(!inner.textContent.includes('정사각형이에요')); }
    live(inner, '한 문제 풀기').click(); assert.ok(!inner.querySelector('.ps-slider')); assert.equal(inner.all((e) => e.tag === 'svg').length, 1, '그림은 문제의 것 하나');
    inner.all((e) => e.cls.has('mx-choice')).forEach((b) => { if (!live(inner, '다른 수로') && !b.disabled) b.click(); });
    live(inner, '다른 수로').click(); assert.ok(live(inner, '한 문제 풀기')); assert.deepEqual(pg.calls.log, []);
  }
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'angles_concept-core', 'planar_shapes-core', 'planar_shapes-practice', 'planar_shapes-draw', 'planar_shapes-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'planar_shapes');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_planar_shapes.css'], 'planar_shapes');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'planar_shapes');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /<span id="mxTotal">3<\/span>/, '관 수 표시');
  for (const f of [...js.filter((j) => j.startsWith('planar')).map((j) => `${JS}${j}.js`), 'kids/css/math_planar_shapes.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="planar_shapes.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 관 3개·퀴즈 학년 단원, innerHTML·기계음·UTC 날짜·뒤 학년 말 없음', () => {
  const src = read(`${JS}planar_shapes-labs.js`);
  assert.match(src, /key: 'planar3'/);
  assert.match(src, /labs: \[tab1, tab2, tab3\]/);
  for (const t of ['1관 선의 3총사', '2관 각과 직각', '3관 도형 3총사']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(src.includes("grade: '3-1'") && src.includes("unit: '2. 평면도형'"));
  assert.ok(read('kids/css/math_planar_shapes.css').includes('.mx-theme-planar3 .mx-btn[hidden] { display: none; }'));
  for (const f of ['labs', 'practice', 'draw', 'core']) {
    const s = read(`${JS}planar_shapes-${f}.js`);
    assert.doesNotMatch(s, /innerHTML|speechSynthesis|toISOString|toLocaleString/);
    assert.doesNotMatch(s, /예각|둔각|평각|둘레|평행사변형|사다리꼴|마름모/, '뒤 학년에서 배우는 말은 쓰지 않음');
  }
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·보기 번호 표현 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_3-1_2.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '3-1');
  assert.equal(d.unit, '2. 평면도형');
  assert.equal(d.items.length, 12);
  const answers = new Set();
  d.items.forEach((it, i) => {
    assert.equal(it.title.slice(0, 3), `Q${String(i + 1).padStart(2, '0')}`);
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3);
    assert.equal(new Set(it.choices).size, 3, `${it.title}: 보기 중복`);
    assert.ok([1, 2, 3].includes(it.answer), it.title);
    answers.add(it.answer);
    assert.doesNotMatch(it.explanation, /\d번|보기 \d|[①②③④]/, `${it.title}: 보기 번호 표현`);
    assert.match(it.usage, /^3-1 2단원 · /);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
