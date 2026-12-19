// 4-1 평면도형의 이동 탐험관 시험 (docs/math_3-4_move_spec.md §11): 움직이기 계산, 문제·보기·힌트, 보기 묶음의 고르기, 한 판의 짜임,
// 실제 화면(밀기·칠하기·채우기·누르기·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/shape_movement.html';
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

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'shape_movement-core', 'shape_movement-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const C = W.MoveCore;
const P = W.MovePractice;
const ALL = Object.values(P.KINDS).flatMap((k) => [...k]);
const choices = (p) => [p.answerText, ...p.wrongs.map((w) => w.token)];
const A = (pts, ...ops) => ops.reduce((p, op) => C.apply(p, op), pts);

// ── 부품의 셈을 쓰지 않고 다시 구하기: 도형을 잘게 나눈 점으로 본다 ──
const inside = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) { const [a, b] = pts[i]; const [d, e] = pts[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const inkMemo = new Map(); // 같은 도형은 한 번만 센다
const ink = (pts) => { const k = JSON.stringify(pts); if (!inkMemo.has(k)) inkMemo.set(k, inkOf(pts)); return inkMemo.get(k); };
const inkOf = (pts) => {
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]); const x0 = Math.min(...xs); const y0 = Math.min(...ys); const w = Math.max(...xs) - x0; const h = Math.max(...ys) - y0;
  // 빗변 위에 놓이는 점은 뒤집으면 안팎이 바뀔 수 있어, 조금씩 옮긴 네 자리가 모두 같은 점만 센다 (2 = 빗변 위)
  return Array.from({ length: h * 4 }, (_, j) => Array.from({ length: w * 4 }, (_, i) => { const s = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => inside(pts, x0 + i / 4 + 0.125 + a * 0.01, y0 + j / 4 + 0.125 + b * 0.01)); return s.every(Boolean) ? 1 : s.some(Boolean) ? 2 : 0; }));
};
const text = (rows) => rows.map((r) => r.join('')).join('/');
const turn1 = (rows) => rows[0].map((_, x) => rows.map((r) => r[x]).reverse()); // 시계 방향 90°
const turned = (rows, q) => { let r = rows; for (let i = 0; i < q; i += 1) r = turn1(r); return r; };
const lrOf = (rows) => rows.map((r) => [...r].reverse());
const tbOf = (rows) => [...rows].reverse();
// 글에서 움직임을 읽는다: 「시계 반대 방향으로 90°만큼」, 「위쪽으로 두 번 뒤집은」, 「오른쪽으로 밀기」
function readMove(t) {
  const m = t.match(/시계 (반대 )?방향으로 (\d+)°만큼( 다섯| 두| 세| 네)?/);
  if (m) { const q = Number(m[2]) / 90 * ({ ' 다섯': 5, ' 두': 2, ' 세': 3, ' 네': 4 }[m[3]] || 1); return (rows) => turned(rows, ((m[1] ? -q : q) % 4 + 4) % 4); }
  if (/두 번|밀기/.test(t)) return (rows) => rows;
  return /^(오른쪽|왼쪽)/.test(t) ? lrOf : tbOf;
}
const grid9 = (cells) => [0, 1, 2].map((y) => [0, 1, 2].map((x) => (cells.includes(y * 3 + x) ? 1 : 0)));

function checkWords(p) {
  const t = [p.question, p.explain, ...(p.wrongs ? choices(p) : [])].join(' | ');
  assert.doesNotMatch(t, /꼭짓점|합동|대칭|undefined|NaN|\(이\)|\d번째 보기/, t);
  assert.doesNotMatch(t, /뒤집고|돌리고|뒤집은 다음|돌린 다음/, `움직임은 한 가지만: ${t}`);
}
function checkHints(p) {
  const hints = P.hintsOf(p);
  for (const x of p.wrongs) { const h = hints[x.mistake]; assert.ok(h && h.length <= 26, `${p.kind} ${x.mistake} ${h}`); assert.ok(!W.MathDrill.tells(h, p.answerText), `${p.kind} 힌트 「${h}」`); }
}

test('도형 열셋과 칠하기 도형 다섯은 여덟 모습이 모두 다르고, 칠하기 도형은 세 줄과 세 칸을 모두 쓴다', () => {
  assert.equal(Object.keys(C.SHAPES).length, 13); assert.equal(C.CELLS.length, 5);
  for (const [name, pts] of Object.entries(C.SHAPES)) {
    const rows = ink(pts); const eight = [0, 1, 2, 3].flatMap((q) => [turned(rows, q), turned(lrOf(rows), q)]).map(text);
    assert.equal(new Set(eight).size, 8, name); assert.equal(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((k) => C.key(C.facing(pts, k)))).size, 8, name);
  }
  for (const cells of C.CELLS) {
    const g = grid9(cells); assert.equal(new Set([0, 1, 2, 3].flatMap((q) => [turned(g, q), turned(lrOf(g), q)]).map(text)).size, 8);
    assert.ok(g.every((r) => r.includes(1)) && turn1(g).every((r) => r.includes(1)));
    for (const [op, want] of [['lr', lrOf(g)], ['tb', tbOf(g)], ['r90', turned(g, 1)], ['r180', turned(g, 2)], ['r270', turned(g, 3)]]) assert.equal(text(grid9([...C.moveCells(cells, op)])), text(want), op);
  }
});

test('움직이기: 시계 방향 90°는 위쪽이 오른쪽으로 가고, 두 번 뒤집기와 네 번 돌리기는 처음 모양이다', () => {
  const S = C.SHAPES.F; const r = C.key(A(S, 'r90'));
  assert.deepEqual([C.bounds(A(S, 'r90')).w, C.bounds(A(S, 'r90')).h], [4, 3]); assert.ok(r.includes('4,0') && r.includes('4,3'), '오른쪽 끝 세로 변이 0~3');
  for (const op of ['lr', 'tb', 'r180']) assert.ok(C.same(A(S, op, op), S), op);
  assert.ok(C.same(A(S, 'r90', 'r90', 'r90', 'r90'), S) && C.same(A(S, 'r90', 'r90', 'r90'), A(S, 'r270')) && C.same(A(S, 'lr', 'tb'), A(S, 'r180')));
  assert.ok(!C.same(A(S, 'lr'), A(S, 'tb'))); assert.throws(() => C.apply(S, 'spin'));
});

test('점의 이동: 네 자리 가운데 하나만 맞고, 모서리 넷이 고르게 답이고, 글이 그림과 맞다', () => {
  const rng = seeded(1); const corner = {};
  const read2 = (t) => { const n = (w) => Number((t.match(new RegExp(`${w}으로 (\\d+)`)) || [0, 0])[1]); return [n('오른쪽') - n('왼쪽'), n('아래쪽') - n('위쪽')]; };
  for (let i = 0; i < N * 2; i += 1) {
    const p = P.makeProblem('point', rng); checkWords(p); const [dx, dy] = read2(p.question); const goal = [p.from[0] + dx, p.from[1] + dy];
    assert.deepEqual([...p.dots].filter((d) => d.at[0] === goal[0] && d.at[1] === goal[1]).map((d) => d.key), [p.answerText]); assert.equal(new Set(p.dots.map((d) => d.key)).size, 4);
    assert.ok(p.dots.every((d) => d.at[0] >= 0 && d.at[0] <= P.GX && d.at[1] >= 0 && d.at[1] <= P.GY && String(d.at) !== String(p.from)));
    const k = [...p.dots].map((d) => d.at).reduce((s, a) => [s[0] + Math.sign(goal[0] - a[0]), s[1] + Math.sign(goal[1] - a[1])], [0, 0]).map(Math.sign).join(); corner[k] = (corner[k] || 0) + 1;
    for (const d of p.dots) if (d.key !== p.answerText) assert.ok(P.tapHint(p, d.key).length <= 26);
    const q = P.makeProblem('pointSay', rng); checkWords(q); checkHints(q); assert.deepEqual(choices(q).map((c) => String(read2(c)) === String([q.show.dx, q.show.dy])), [true, false, false]); assert.equal(new Set(choices(q)).size, 3);
    const b = P.makeProblem('back', rng); checkWords(b); checkHints(b); const went = read2(b.question.split('밀었어요')[0]); assert.deepEqual(choices(b).map((c) => { const v = read2(c); return v[0] === -went[0] && v[1] === -went[1]; }), [true, false, false]);
  }
  assert.equal(Object.keys(corner).length, 4); assert.ok(Object.values(corner).every((v) => v / N / 2 > 0.15), JSON.stringify(corner));
});

test('밀기: 갈 자리가 판 안이고, 몇 칸 밀었는지는 두 도형이 겹치지 않고 정답 자리가 고르다', () => {
  const rng = seeded(2); const pos = [0, 0, 0];
  for (let i = 0; i < N; i += 1) {
    const s = P.makeProblem('slide', rng); checkWords(s); const p = P.makeProblem('howfar', rng); checkWords(p); checkHints(p);
    for (const x of [s, p.show]) { const b = C.bounds(x.home.pts); for (const [dx, dy] of [[0, 0], [x.dx, x.dy]]) assert.ok(x.home.x + dx >= 0 && x.home.y + dy >= 0 && x.home.x + dx + b.w <= x.cols && x.home.y + dy + b.h <= x.rows); }
    assert.equal(P.moveName(s.dx, s.dy), s.target); assert.equal(P.moveName(0, 0), 0);
    assert.equal(P.submitHint(s, P.moveName(s.dx, 0)), '두 번 밀어야 해요'); assert.match(P.submitHint(s, P.moveName(-s.dx, s.dy)), /어느 쪽/); assert.match(P.submitHint(s, P.moveName(s.dx + Math.sign(s.dx), s.dy)), /몇 칸/);
    const b = C.bounds(p.show.home.pts); const n = Math.abs(p.show.dx + p.show.dy); assert.ok(n > (p.show.dx ? b.w : b.h), '겹치지 않음');
    const v = choices(p).map((t) => parseInt(t, 10)); assert.equal(v[0], n); assert.equal(new Set(v).size, 3); assert.ok(v.every((x) => x > 0)); pos[v.filter((x) => x < n).length] += 1;
    assert.ok(p.question.includes(p.show.dx ? (p.show.dx > 0 ? '오른쪽' : '왼쪽') : p.show.dy > 0 ? '아래쪽' : '위쪽'));
  }
  assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `${pos}`);
});

// 같은 보기 묶음에서는 어느 것이나 답이 될 수 있어야 한다 (옛 화면의 「180° 돌리기는 늘 오답」을 막는다)
function count(sets, keys, right) { const s = (sets[[...keys].sort().join('|')] ||= {}); s[right] = (s[right] || 0) + 1; }
function checkFair(kind, sets, want) {
  assert.equal(Object.keys(sets).length, want, `${kind} 묶음 수 ${Object.keys(sets)}`);
  for (const [name, got] of Object.entries(sets)) { const all = Object.values(got).reduce((a, b) => a + b); assert.equal(Object.keys(got).length, 3, `${kind} ${name}`); for (const v of Object.values(got)) assert.ok(v / all >= 0.2 && v / all <= 0.47, `${kind} ${name} ${JSON.stringify(got)}`); }
}

for (const [kind, want] of [['flip', 1], ['flipBack', 1], ['turn', 4], ['turnBack', 4], ['slid', 0]]) {
  test(`${kind}: 그림으로 다시 구한 모양과 맞는 보기가 하나뿐이고, 보기가 고르게 답이 된다`, () => {
    const rng = seeded(kind.length * 7); const sets = {}; const shapes = new Set();
    for (let i = 0; i < 900; i += 1) {
      const p = P.makeProblem(kind, rng); checkWords(p); const base = ink(p.base); const back = /Back$/.test(kind); const move = kind === 'slid' ? (r) => r : readMove(p.question);
      const fits = [...p.figs].filter((f) => (back ? text(move(ink(f.pts))) === text(base) : text(ink(f.pts)) === text(move(base)))); assert.deepEqual(fits.map((f) => f.key), [p.answerText], p.question);
      assert.equal(new Set(p.figs.map((f) => text(ink(f.pts)))).size, 3); assert.equal(p.label, back ? '나중' : '처음'); shapes.add(text(base));
      for (const f of p.figs) if (f.key !== p.answerText) { const h = P.tapHint(p, f.key); assert.ok(h.length <= 26 && h.length > 5, h); }
      if (want) count(sets, [...p.figs].map((f) => f.key), p.answerText);
    }
    if (want) checkFair(kind, sets, want); assert.ok(shapes.size > 60, `서로 다른 처음 모양 ${shapes.size}`);
  });
}

for (const [kind, want] of [['flipName', 1], ['turnName', 4], ['mix', 1], ['sameTurn', 4], ['rule', 4]]) {
  test(`${kind}: 이름대로 움직여 본 것과 맞는 보기가 하나뿐이고, 보기가 고르게 답이 된다`, () => {
    const rng = seeded(kind.length * 11); const sets = {}; const tile = ink([[0, 0], [4, 0], [0, 2]]); const faces = new Set();
    const keyOf = (c) => text(readMove(c)(tile));
    for (let i = 0; i < 900; i += 1) {
      const p = P.makeProblem(kind, rng); checkWords(p); checkHints(p); assert.equal(new Set(choices(p)).size, 3); let fits;
      if (kind === 'rule') {
        const look2 = (t) => turned(t.flip ? lrOf(tile) : tile, t.q); const seen = [...p.show.tiles].map(look2); assert.equal(seen.length, 6); faces.add(text(seen[0]));
        fits = choices(p).filter((c) => seen.every((r, k) => !k || text(r) === text(readMove(c)(seen[k - 1]))));
      } else if (kind === 'sameTurn') fits = choices(p).filter((c) => keyOf(c) === keyOf(p.question));
      else { fits = choices(p).filter((c) => text(readMove(c)(ink(p.show.before))) === text(ink(p.show.after))); faces.add(text(ink(p.show.before))); }
      assert.deepEqual(fits, [p.answerText], `${p.question} ${choices(p)}`); count(sets, choices(p).map(keyOf), keyOf(p.answerText));
    }
    checkFair(kind, sets, want); if (kind !== 'sameTurn') assert.ok(faces.size >= 4);
  });
}

test('칠하기: 정답 칸이 다시 구한 것과 같고, 실수마다 힌트가 다르다', () => {
  const rng = seeded(4); const ops = {};
  for (const kind of ['flipDraw', 'turnDraw']) for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem(kind, rng); checkWords(p); const g = grid9([...p.cells]); ops[p.op] = (ops[p.op] || 0) + 1;
    assert.equal(text(grid9([...p.goal])), text(readMove(p.question)(g)), p.question); assert.equal(P.cellName(p.goal), p.target); assert.notEqual(P.cellName(p.cells), p.target);
    const got = (rows) => P.submitHint(p, P.cellName(rows.flat().flatMap((v, k) => (v ? [k] : []))));
    if (kind === 'flipDraw') { assert.equal(got(g), '밀기가 아니라 뒤집기예요'); assert.match(got(p.op === 'lr' ? tbOf(g) : lrOf(g)), /거울 줄이 어디/); assert.ok(p.mirror && p.question.startsWith(p.mirror)); }
    else { assert.match(got(lrOf(g)), /돌리기예요/); if (p.q !== 2) assert.match(got(turned(g, 4 - p.q)), /시계 방향인지/); assert.ok(p.question.includes(p.deg + '°') && p.question.includes('반대') === !p.cw); }
    assert.ok(P.submitHint(p, '칸 5').length <= 26);
  }
  assert.equal(P.cellName([]), 0); assert.ok(Object.keys(ops).length === 5 && Object.values(ops).every((v) => v > N * 0.2), JSON.stringify(ops));
});

test('수 카드: 전자시계 숫자를 다시 움직여 구한 수와 같고, 정답 자리가 고르다', () => {
  // 일곱 선: 위, 왼위, 오위, 가운데, 왼아래, 오아래, 아래. 1은 한가운데에 곧게 세운 것으로 따로 본다
  const SEG = { 0: '1110111', 2: '1011101', 5: '1101011', 6: '1101111', 8: '1111111', 9: '1111011' };
  const LR = [0, 2, 1, 3, 5, 4, 6]; const TB = [6, 4, 5, 3, 1, 2, 0]; const R180 = [6, 5, 4, 3, 2, 1, 0];
  const digit = (d, order) => (d === '1' ? '1' : Object.keys(SEG).find((k) => SEG[k] === order.map((i) => SEG[d][i]).join(''))); const rng = seeded(5);
  for (const kind of ['flipCard', 'turnCard']) {
    const pos = [0, 0, 0]; const seen = new Set();
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); checkWords(p); checkHints(p); const flat = /오른쪽|왼쪽/.test(p.question); const order = kind === 'turnCard' ? R180 : flat ? LR : TB;
      const ds = [...p.show.text].map((d) => digit(d, order)); if (kind === 'turnCard' || flat) ds.reverse(); assert.equal(p.answerText, ds.join(''), `${p.question} ${p.show.text}`);
      const v = choices(p).map(Number); assert.equal(new Set(v).size, 3); assert.ok(choices(p).every((x) => x[0] !== '0' && x.length === 3)); pos[v.filter((x) => x < v[0]).length] += 1; seen.add(p.show.text); assert.ok(!p.show.op && p.pic.op);
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `${kind} ${pos}`); assert.ok(seen.size >= 20);
  }
});

test('무늬: 예순 가지 모두 틀린 타일을 고치는 길과 빈자리 둘을 채우는 길이 하나뿐이다', () => {
  const all = [...C.PATTERNS].map((t) => [...t]); assert.equal(new Set(all.map(String)).size, 60);
  for (const t of all) {
    const row = (r) => [(t[r * 3 + 1] - t[r * 3] + 4) % 4, (t[r * 3 + 2] - t[r * 3 + 1] + 4) % 4]; assert.equal(new Set([row(0), row(1), row(2)].flat()).size, 1, '줄마다 똑같이 돈다');
    for (let k = 0; k < 9; k += 1) {
      for (let d = 1; d < 4; d += 1) { const bad = t.slice(); bad[k] = (bad[k] + d) % 4; assert.equal(all.filter((x) => x.filter((v, i) => v !== bad[i]).length <= 1).length, 1); }
      for (let j = 0; j < k; j += 1) assert.equal(all.filter((x) => x.every((v, i) => i === j || i === k || v === t[i])).length, 1);
    }
  }
  const rng = seeded(6); const sets = {};
  for (let i = 0; i < 900; i += 1) {
    const o = P.makeProblem('odd', rng); checkWords(o); assert.deepEqual([...o.turns].flatMap((v, k) => (v !== o.right[k] ? [k] : [])), [o.at]); assert.equal(o.answerText, `${o.at + 1}번째 타일`);
    const f = P.makeProblem('fill', rng); checkWords(f); assert.equal(f.holes.length, 2); assert.ok(f.holes.every((h, k) => f.start[k] !== f.right[h])); assert.equal(P.fillName(f.holes.map((h) => f.right[h])), f.target);
    const n = P.makeProblem('next', rng); const q = [...n.tiles].map((t) => t.q); const step = (q[1] - q[0] + 4) % 4; assert.ok(step && q.every((v, k) => !k || (v - q[k - 1] + 4) % 4 === step)); assert.ok(n.blank >= 3);
    assert.deepEqual([...n.figs].filter((g) => g.tile.q === q[n.blank]).map((g) => g.key), [n.answerText]); count(sets, [...n.figs].map((g) => g.key), n.answerText);
  }
  checkFair('next', sets, 4);
});

test('한 판: 5·5·5·4문제이고 스물두 유형이 모두 나오고, 한 판의 도형은 서로 다르다', () => {
  const rng = seeded(13); const kinds = new Set();
  for (let i = 0; i < 100; i += 1) {
    const r = [1, 2, 3, 4].map((l) => P.makeRound(l, rng)); r.forEach((x) => x.forEach((p) => kinds.add(p.kind))); assert.deepEqual(r.map((x) => x.length), [5, 5, 5, 4]);
    const first = (pts) => [0, 1, 2, 3, 4, 5, 6, 7].map((k) => C.key(C.facing(pts, k))).sort()[0]; const names = [...r[1]].filter((p) => p.base).map((p) => first(p.base)); assert.equal(new Set(names).size, names.length);
  }
  assert.equal(kinds.size, 22); assert.equal(ALL.length, 22);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
function open(lab, kinds, test2) {
  const pg = unitPage('shape_movement'); const Q = pg.win.MovePractice; pg.asks = [];
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); const box = ask(ui, o); pg.last = box; return box; };
  const make = Q.makeRound; const one = (k) => { for (;;) { const p = Q.makeProblem(k); if (!test2 || test2(p)) return p; } };
  Q.makeRound = (l) => { pg.round = kinds ? kinds.map(one) : make(l); return pg.round; };
  pg.box = pg.open(lab); return pg;
}
const choice = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && e.textContent === t).at(-1);
const answer = (pg) => choice(pg.last, pg.asks.at(-1).answer).click();
const all = (box, cls) => box.all((e) => e.cls.has(cls));
const has = (box, cls) => all(box, cls).length;
const fig = (box, key) => all(box, 'sm-fig').filter((b) => b.dataset.key === key).at(-1);
// 문제마다 새 그림이 뒤에 붙으므로 맨 나중 것을 쓴다
const cells = (box) => box.all((e) => e.tag === 'button' && e.cls.has('sm-cell')).slice(-9);
const tiles = (box) => all(all(box, 'sm-pattern').at(-1), 'sm-tile');
// 살펴보기의 화살표가 아니라 문제의 화살표: 아직 낼 수 있는 [다 밀었어요] 앞의 것
const arrows = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && e.textContent.includes(t)).at(-1);
const push = (pg, dx, dy) => { for (let i = 0; i < Math.abs(dx); i += 1) arrows(pg.box, dx > 0 ? '➡️ 오른쪽' : '⬅️ 왼쪽').click(); for (let i = 0; i < Math.abs(dy); i += 1) arrows(pg.box, dy > 0 ? '⬇️ 아래쪽' : '⬆️ 위쪽').click(); };
const fillRight = (pg, p) => p.holes.forEach((h, k) => { for (let i = 0; i < (p.right[h] - p.start[k] + 4) % 4; i += 1) tiles(pg.box)[h].click(); });
function solveNow(pg, p) {
  if (p.kind === 'slide') { push(pg, p.dx, p.dy); return live(pg.box, '다 밀었어요').click(); }
  if (p.cells) { p.goal.forEach((i) => cells(pg.box)[i].click()); return live(pg.box, '다 칠했어요').click(); }
  if (p.kind === 'fill') { fillRight(pg, p); return live(pg.box, '다 채웠어요').click(); }
  if (p.kind === 'odd') return tiles(pg.box)[p.at].click();
  if (p.figs) return fig(pg.box, p.answerText).click();
  if (p.dots) return all(pg.box, 'sm-hit')[p.dots.findIndex((d) => d.key === p.answerText)].on.click();
  return answer(pg);
}
const dones = (pg) => pg.calls.log.filter((x) => x[0] === 'done').length;

test('네 관 모두 연습이 먼저이고 접힌 살펴보기가 있으며, 첫 판을 끝내면 한 판 더가 나온다', () => {
  for (let lab = 0; lab < 4; lab += 1) for (const kinds of [null, [...P.KINDS[lab + 1]]]) {
    const pg = open(lab, kinds); assert.equal(pg.box.querySelector('.mx-peek').children.length, 1, '접혀 있음');
    for (const p of [...pg.round]) solveNow(pg, p);
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`); assert.deepEqual([...new Set(pg.calls.log.map((x) => x[0]))], ['done']);
  }
});

test('밀기: 맞는 자리에 가도 내야 넘어가고, 몇 칸인지 글로 알려 주지 않고, 두 번째 틀리면 점선 자리가 나온다', () => {
  const pg = open(0, ['slide', 'howfar'], (p) => p.kind !== 'slide' || (p.dx === 3 && p.dy === 1)); const L = look(pg.box); const send = () => live(pg.box, '다 밀었어요').click();
  send(); assert.match(L.hint(), /화살표/); assert.deepEqual(pg.calls.log, []);
  push(pg, 3, 0); assert.ok(!pg.box.textContent.includes('오른쪽 3칸')); send(); assert.match(L.hint(), /두 번 밀어야/); assert.equal(has(pg.box, 'is-goal'), 0);
  push(pg, 0, 1); assert.equal(pg.asks.length, 0, '맞는 자리에 가도 내야 넘어간다'); push(pg, -1, 0); send(); assert.equal(has(pg.box, 'is-goal'), 1); push(pg, 1, 0); send(); assert.equal(pg.asks.length, 1); answer(pg);
  assert.ok(live(pg.box, '다 밀었어요') && pg.box.textContent.includes('한 번 더'), '판 끝에 다시');
  assert.deepEqual(pg.calls.log.filter((x) => x[1] === 'g:mv4-slide'), [['wrong', 'g:mv4-slide', '오른쪽 3칸'], ['wrong', 'g:mv4-slide', '오른쪽 2칸·아래쪽 1칸'], ['hint', 'g:mv4-slide'], ['done', 'g:mv4-slide']]);
  // 판 밖으로는 나가지 않는다
  push(pg, -30, -30); const pts = all(pg.box, 'is-after').at(-1); if (pts) assert.ok(pts.attrs.points.split(/[ ,]/).every((v) => Number(v) >= 2));
});

test('칠하기: 다 맞게 칠해도 내야 넘어가고, 두 번째 틀리면 정답 칸에 점선이 나온다', () => {
  for (const [lab, kind] of [[1, 'flipDraw'], [2, 'turnDraw']]) {
    const pg = open(lab, [kind]); const p = pg.round[0]; const send = () => live(pg.box, '다 칠했어요').click(); const L = look(pg.box); const tap = (i) => cells(pg.box)[i].click();
    send(); assert.match(L.hint(), /눌러/); assert.equal(has(pg.box, 'sm-mirror'), kind === 'flipDraw' ? 1 : 0);
    p.cells.forEach(tap); send(); assert.ok(L.hint().includes(P.submitHint(p, P.cellName(p.cells)))); assert.equal(has(pg.box, 'is-goal'), 0);
    tap(p.cells[0]); send(); assert.equal(has(pg.box, 'is-goal'), p.goal.length); p.cells.slice(1).forEach(tap); assert.equal(has(pg.box, 'is-on'), 0);
    p.goal.forEach(tap); assert.equal(dones(pg), 0, '내기 전'); send(); assert.equal(dones(pg), 1);
  }
});

test('무늬 채우기: 빈자리만 돌고, 맞은 타일을 미리 알려 주지 않고, 두 번째 틀리면 맞는 방향이 나온다', () => {
  const pg = open(3, ['fill']); const p = pg.round[0]; const send = () => live(pg.box, '다 채웠어요').click(); const marks = () => tiles(pg.box).map((t) => [...t.cls].join(' ')).join('|');
  assert.equal(tiles(pg.box).filter((t) => t.tag === 'button').length, 2); const before = marks(); send(); assert.match(look(pg.box).hint(), /돌려/);
  fillRight(pg, p); assert.equal(marks(), before, '맞아도 표시가 같다'); assert.deepEqual(pg.calls.log, []);
  tiles(pg.box)[p.holes[0]].click(); send(); assert.equal(has(pg.box, 'sm-goal-tiles'), 0); tiles(pg.box)[p.holes[1]].click(); send(); assert.equal(has(pg.box, 'sm-goal-tiles'), 1);
  for (const h of p.holes) for (let i = 0; i < 3; i += 1) tiles(pg.box)[h].click();
  send(); assert.equal(dones(pg), 1);
});

test('누르기: 첫 오답에는 힌트만, 다음에는 정답이 반짝인다', () => {
  for (const [lab, kind] of [[0, 'slid'], [1, 'flip'], [1, 'flipBack'], [2, 'turn'], [2, 'turnBack'], [3, 'next']]) {
    const pg = open(lab, [kind]); const p = pg.round[0]; const wrong = [...p.figs].map((f) => f.key).filter((k) => k !== p.answerText); const glow = () => all(pg.box, 'mx-glow').map((b) => b.dataset.key);
    fig(pg.box, wrong[0]).click(); assert.ok(look(pg.box).hint().includes(P.tapHint(p, wrong[0])), kind); assert.deepEqual(glow(), []);
    fig(pg.box, wrong[1]).click(); assert.deepEqual(glow(), [p.answerText]); fig(pg.box, p.answerText).click(); assert.ok(pg.calls.log.some((x) => x[0] === 'hint') && dones(pg) === 1, kind);
  }
  const odd = open(3, ['odd']); const p = odd.round[0]; const go = (i) => tiles(odd.box)[i].click(); const wrong = [0, 1, 2].filter((i) => i !== p.at);
  go(wrong[0]); assert.match(look(odd.box).hint(), /줄마다/); assert.equal(has(odd.box, 'mx-glow'), 0); go(wrong[1]); assert.equal(has(odd.box, 'mx-glow'), 1); go(p.at); assert.equal(dones(odd), 1);
  const pt = open(0, ['point']); const q = pt.round[0]; const left = [...q.dots].map((d) => d.key); const tap = (k) => { all(pt.box, 'sm-hit')[left.indexOf(k)].on.click(); left.splice(left.indexOf(k), 1); }; const bad = left.filter((k) => k !== q.answerText);
  assert.equal(has(pt.box, 'sm-arrow-line'), 0); tap(bad[0]); assert.equal(has(pt.box, 'sm-ring'), 0); tap(bad[1]); assert.equal(has(pt.box, 'sm-ring'), 1); tap(q.answerText); assert.equal(dones(pt), 1);
});

test('틀리면 나오는 그림: 처음에는 없다가 한 번 틀리면 나오고, 수 카드는 나중 수를 보여 주지 않는다', () => {
  for (const [lab, kind] of [[0, 'pointSay'], [0, 'howfar'], [0, 'back'], [1, 'flipName'], [1, 'flipCard'], [2, 'turnName'], [2, 'mix'], [2, 'sameTurn'], [2, 'turnCard'], [3, 'rule']]) {
    const pg = open(lab, [kind]); const pic = pg.box.querySelector('.mx-later-pic'); assert.equal(pic.children.length, 0); choice(pg.last, pg.asks[0].wrongs[0].token).click(); assert.equal(pic.children.length, 1, kind);
    if (/Card/.test(kind)) { assert.equal(has(pic, 'sm-slot'), 3, '나중 카드는 빈칸'); assert.equal(has(pic, 'is-marked'), 2); }
  }
});

test('살펴보기: 네 관 모두 갖고 놀던 그림을 치우고 문제 하나를 묻고, 틀려도 연습에 적히지 않는다', () => {
  for (let lab = 0; lab < 4; lab += 1) {
    const pg = open(lab); const wrap = pg.box.querySelector('.mx-peek'); wrap.children[0].click(); const inner = wrap.children[1]; const go = (t) => live(inner, t).click(); const says = (t) => inner.textContent.includes(t);
    if (lab === 0) { go('오른쪽'); go('오른쪽'); go('아래쪽'); assert.ok(says('오른쪽 2칸·아래쪽 1칸')); go('다른 도형'); assert.ok(says('처음 자리예요')); }
    if (lab === 1) { go('위쪽'); assert.equal(has(inner, 'sm-mirror'), 1); assert.ok(!says('돌아왔어요')); go('위쪽'); assert.ok(says('처음 모양으로 돌아왔어요')); }
    if (lab === 2) { go('↻'); assert.ok(says('시계 방향으로 90°') && says('270°만큼 돌린 것과 같아요')); go('↺'); go('↺'); assert.ok(says('시계 방향으로 270°')); }
    if (lab === 3) { assert.equal(tiles(inner).filter((t) => t.tag === 'button').length, 9); tiles(inner)[4].click(); go('규칙 무늬'); assert.equal(has(inner, 'is-right'), 0); }
    go('한 문제 풀기'); assert.ok(!live(inner, '다른 도형') && !live(inner, '규칙 무늬'), '갖고 놀던 것은 치운다');
    inner.all((e) => e.cls.has('mx-choice')).forEach((b) => { if (!live(inner, '다른 수로') && !b.disabled) b.click(); });
    go('다른 수로'); assert.ok(live(inner, '한 문제 풀기')); assert.deepEqual(pg.calls.log, []);
  }
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'shape_movement-core', 'shape_movement-practice', 'shape_movement-draw', 'shape_movement-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'shape_movement');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_shape_movement.css'], 'shape_movement');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'shape_movement');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /<span id="mxTotal">4<\/span>/, '관 수 표시');
  for (const f of [...js.slice(6).map((j) => `${JS}${j}.js`), 'kids/css/math_shape_movement.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="shape_movement.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 관 4개·퀴즈 학년 단원, innerHTML·기계음·UTC 날짜·5학년 말·꼭짓점 설명 없음', () => {
  const src = read(`${JS}shape_movement-labs.js`);
  assert.match(src, /key: 'move4'/);
  assert.match(src, /labs: \[tab1, tab2, tab3, tab4\]/);
  for (const t of ['1관 밀기', '2관 뒤집기', '3관 돌리기', '4관 무늬 꾸미기']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(src.includes("grade: '4-1'") && src.includes("unit: '4. 평면도형의 이동'"));
  assert.ok(read('kids/css/math_shape_movement.css').includes('.mx-theme-move4 .mx-btn[hidden] { display: none; }'));
  for (const f of ['labs', 'practice', 'draw', 'core']) {
    const s = read(`${JS}shape_movement-${f}.js`);
    assert.doesNotMatch(s, /innerHTML|speechSynthesis|toISOString|toLocaleString/);
    assert.doesNotMatch(s.replace(/\/\/.*$/gm, ''), /합동|대칭|꼭짓점/, '5학년 말과 꼭짓점으로 설명하기는 쓰지 않음');
  }
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·보기 번호 표현 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_4-1_4.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '4-1');
  assert.equal(d.unit, '4. 평면도형의 이동');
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
    assert.match(it.usage, /^4-1 4단원 · /);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
