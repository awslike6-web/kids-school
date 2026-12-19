// 5-2 합동과 대칭 탐험관을 새 부품으로 (docs/math_5-2_move_spec.md §13): 문제·보기·힌트, 대칭 판정, 누르기·점 찍기, 살펴보기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page, look, unitPage, read, JS } from './explorer-page.mjs';

const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const FILES = ['geo', 'shapes', 'draw', 'points', 'practice'];
const core = (() => { const pg = page(); for (const f of ['math_choice-slots', ...FILES.map(x => `congruence_symmetry-${x}`)]) pg.run(`${JS}${f}.js`); return pg.win; })();
const { SymPractice: P, SymPoints: Pt, SymShapes: H, SymDraw: W, CongruenceGeo: G } = core;
const plain = v => JSON.parse(JSON.stringify(v));
const uniq = l => new Set(l).size;
const sum = l => l.reduce((a, b) => a + b, 0);
const num = t => parseFloat(t);
const N = 300;
const KINDS = Object.values(P.KINDS).flatMap(k => [...k]);
const many = (kind, fn, n = N) => { for (let s = 1; s <= n; s += 1) { const p = plain(P.makeProblem(kind, seeded(s))); fn(p, `${kind} #${s} 「${p.question}」 ${JSON.stringify(p.show)}`); } };
const TRIO = ['가', '나', '다'];
const MARKS = ['①', '②', '③', '④'];

// ───────── 좌표로 다시 센다 (문제를 만든 부품을 거치지 않음) ─────────

const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
// 두 다각형을 겹치게 하는 꼭짓점 짝 모두: 모든 꼭짓점 사이의 거리가 같은가
function matches(a, b) {
  const n = a.length; const out = [];
  if (n !== b.length) return out;
  for (const s of [1, -1]) for (let o = 0; o < n; o += 1) {
    const m = a.map((_, i) => (((s * i + o) % n) + n) % n);
    if (a.every((p, i) => a.every((q, j) => Math.abs(dist(p, q) - dist(b[m[i]], b[m[j]])) < 1e-6))) out.push(m);
  }
  return out;
}
const segs = f => f.strokes || f.pts.map((p, i) => [p, f.pts[(i + 1) % f.pts.length]]);
const same = (f, move) => { const all = segs(f); return all.every(([a, b]) => { const x = move(a); const y = move(b); return all.some(([c, d]) => (near(x, c) && near(y, d)) || (near(x, d) && near(y, c))); }); };
const reflect = (p, c, deg) => { const t = deg * Math.PI / 90; const [x, y] = [p[0] - c[0], p[1] - c[1]]; return [c[0] + x * Math.cos(t) + y * Math.sin(t), c[1] + x * Math.sin(t) - y * Math.cos(t)]; };
const centerOf = f => { const s = segs(f); const w = s.map(([a, b]) => dist(a, b)); return [0, 1].map(k => sum(s.map(([a, b], i) => w[i] * (a[k] + b[k]) / 2)) / sum(w)); };
const axes = f => { const c = centerOf(f); let n = 0; const tilt = f.pts ? f.pts.map(p => Math.atan2(p[1] - c[1], p[0] - c[0]) * 180 / Math.PI) : [];
  const seen = []; for (const d of [...Array(180).keys(), ...tilt].map(x => ((x % 180) + 180) % 180)) if (same(f, p => reflect(p, c, d)) && !seen.some(e => Math.abs(e - d) < 0.01 || Math.abs(Math.abs(e - d) - 180) < 0.01)) { seen.push(d); n += 1; } return n; };
const isPoint = f => { const c = centerOf(f); return same(f, p => [2 * c[0] - p[0], 2 * c[1] - p[1]]); };
// 선대칭·점대칭 도형의 값 채우기: 변(각) i의 짝
const moveOf = s => p => (s.center ? [2 * s.center[0] - p[0], 2 * s.center[1] - p[1]] : s.axis[0][0] === s.axis[1][0] ? [2 * s.axis[0][0] - p[0], p[1]] : [p[0], 2 * s.axis[0][1] - p[1]]);
const matePt = (s, i) => s.pts.findIndex(q => near(q, moveOf(s)(s.pts[i])));
const mateSide = (s, i) => { const n = s.pts.length; const a = matePt(s, i); const b = matePt(s, (i + 1) % n); return (a + 1) % n === b ? a : b; };
const letters = t => [...t.match(/[변각선분점] ?([ㄱ-ㅇ]+)/)[1]];

function solve(p) {
  const s = p.show; const val = o => Object.fromEntries(Object.entries(o || {}).map(([k, v]) => [k, num(v)]));
  switch (p.kind) {
    case 'cg-pick': case 'cg-not': return TRIO[s.figs.map(f => matches(s.base.pts, f.pts).length > 0).indexOf(p.kind === 'cg-pick')];
    case 'cg-cut': return TRIO[s.figs.map(f => { const [a, b] = plain(H.split(f.pts, f.cut)); return matches(a, b).length > 0; }).indexOf(true)];
    case 'co-pt': case 'co-ang': case 'co-edge': {
      const [m] = matches(s.a.pts, s.b.pts); const n = m.length;
      if (p.kind !== 'co-edge') return '점 ' + s.b.labels[m[p.kind === 'co-pt' ? s.a.askPt : s.a.askAngle]];
      const [u, v] = [m[s.a.askSide], m[(s.a.askSide + 1) % n]]; return H.sideName(s.b.labels, (u + 1) % n === v ? u : v);
    }
    case 'co-len': { const [m] = matches(s.b.pts, s.a.pts); const n = m.length; const [u, v] = [m[s.b.askSide], m[(s.b.askSide + 1) % n]]; return s.a.sides[(u + 1) % n === v ? u : v]; }
    case 'co-deg': { const [m] = matches(s.b.pts, s.a.pts); return s.a.angles[m[s.b.askAngle]]; }
    case 'co-sum': return Math.round(G.angleAt(s.b.pts, s.b.askAngle)) + '°';
    case 'co-peri': {
      const [m] = matches(s.a.pts, s.b.pts); const n = m.length; const all = val(s.b.sides);
      for (const [i, v] of Object.entries(val(s.a.sides))) { const [u, w] = [m[+i], m[(+i + 1) % n]]; const k = (u + 1) % n === w ? u : w; assert.ok(all[k] === undefined || all[k] === v); all[k] = v; }
      assert.equal(Object.keys(all).length, n); return sum(Object.values(all)) + ' cm';
    }
    case 'lx-tap': { const good = s.lines.map(l => same(s.fig, q => reflect(q, l.p, l.deg))); assert.equal(good.filter(Boolean).length, 1); return MARKS[good.indexOf(true)]; }
    case 'lx-count': return axes(s.fig) + '개';
    case 'lx-pick': return TRIO[s.figs.map(f => axes(f) > 0).indexOf(true)];
    case 'lx-not': return TRIO[s.figs.map(f => axes(f) > 0).indexOf(false)];
    case 'pt-yes': case 'pt-no': return isPoint(s.fig) ? '네, 점대칭도형이에요' : '아니에요';
    case 'pt-mid': { const good = s.dots.map(d => same(s.fig, q => [2 * d[0] - q[0], 2 * d[1] - q[1]])); assert.equal(good.filter(Boolean).length, 1); return MARKS[good.indexOf(true)]; }
    case 'pt-pick': return TRIO[s.figs.map(isPoint).indexOf(true)];
    case 'pt-not': return TRIO[s.figs.map(isPoint).indexOf(false)];
    case 'pt-both': return TRIO[s.figs.map(f => isPoint(f) && axes(f) > 0).indexOf(true)];
    case 'pt-only': return TRIO[s.figs.map(f => isPoint(f) && axes(f) === 0).indexOf(true)];
    case 'ld-v': case 'ld-h': { const q = s.pts[s.src]; const at = s.axis.at; return (s.axis.kind === 'v' ? [2 * at - q[0], q[1]] : [q[0], 2 * at - q[1]]).join(); }
    case 'pd-one': case 'pd-two': return s.pts[s.src].map((x, k) => 2 * s.center[k] - x).join();
    case 'ld-len': case 'pd-len': return s.sides[mateSide(s, s.askSide)];
    case 'ld-deg': case 'pd-deg': return s.angles[matePt(s, s.askAngle)];
    case 'ld-half': case 'pd-half': return s.link.half ? num(s.link.half) * 2 + ' cm' : num(s.link.whole) / 2 + ' cm';
    case 'ld-peri': case 'pd-peri': {
      const all = val(s.sides); for (const i of Object.keys(all)) { const j = mateSide(s, +i); assert.ok(all[j] === undefined || all[j] === all[i]); all[j] = all[i]; }
      if (s.askSide === undefined) { assert.equal(Object.keys(all).length, s.pts.length); return sum(Object.values(all)) + ' cm'; }
      const peri = num(p.question.match(/둘레는 (\d+) cm예요/)[1]); assert.equal(Object.keys(all).length, 4); return (peri - sum(Object.values(all))) / 2 + ' cm';
    }
    case 'ld-tri': { assert.equal(matePt(s, 1), 2); return Math.round(G.angleAt(s.pts, s.askAngle)) + '°'; }
    default: return null;
  }
}

for (const tab of [1, 2, 3, 4, 5, 6]) {
  test(`${tab}관 모든 유형: 보기가 서로 다르고, 첫 힌트가 26자 안이며 답을 말하지 않고, 정답이 다시 구한 값과 같다`, () => {
    for (const kind of P.KINDS[tab]) many(kind, (p, tag) => {
      assert.equal(p.kind, kind);
      const w = p.wrongs.map(x => x.token);
      assert.equal(uniq([p.answerText, ...w]), 1 + w.length, tag);
      assert.ok(w.length === 0 || w.length === 2 || ['cg-yes', 'cg-no', 'pt-yes', 'pt-no'].includes(kind), tag);
      if (/\d( cm|개|°)$/.test(p.answerText)) for (const t of [p.answerText, ...w]) assert.match(t, /^\d+( cm|개|°)$/, tag);
      if (p.order) assert.deepEqual([...p.order].sort(), [p.answerText, ...w].sort(), tag);
      const hints = P.hintsOf(p);
      for (const x of p.wrongs) { const h = hints[x.mistake]; assert.ok(h && h.length <= 26, `${kind} ${x.mistake}`); if (w.length > 1) assert.ok(!core.MathDrill.tells(h, p.answerText), `${h} ← ${p.answerText}`); }
      if (!w.length) { const h = P.tapHint(p, '0,0'); assert.ok(h.length > 5 && h.length <= 26, kind); }
      assert.ok(p.explain && !/undefined|NaN|null/.test(p.explain + p.question), tag);
      const a = solve(p);
      if (a !== null) assert.equal(p.answerText, a, tag);
    });
  });
}

test('유형은 36가지, 한 판의 짜임이 명세와 같다', () => {
  assert.equal(KINDS.length, 36);
  const heads = { 1: 3, 2: 4, 3: 3, 4: 4, 5: 4, 6: 4 };
  for (let s = 1; s <= 200; s += 1) for (const n of [1, 2, 3, 4, 5, 6]) {
    const k = plain(P.makeRound(n, seeded(s))).map(p => p.kind);
    assert.equal(k.length, heads[n]); assert.ok(k.every(x => P.KINDS[n].includes(x)));
    if (n === 2) assert.ok(k[0] !== k[1]);
    if (n === 4) assert.deepEqual(k.slice(0, 2), ['ld-v', 'ld-h']);
    if (n === 6) { assert.equal(k[0], 'pd-two'); assert.match(k[1], /^pd-(one|two)$/); }
  }
});

test('정답 자리: 수로 답하는 유형은 작은 쪽·가운데·큰 쪽이 15~50%, 자리로 답하는 유형은 고르다', () => {
  const at = {};
  const numeric = ['co-len', 'co-deg', 'co-sum', 'co-peri', 'lx-count', 'ld-len', 'ld-deg', 'ld-half', 'ld-peri', 'ld-tri', 'pd-len', 'pd-deg', 'pd-half', 'pd-peri'];
  for (const kind of KINDS) {
    const pos = [0, 0, 0, 0]; let n = 3;
    many(kind, p => {
      if (numeric.includes(kind)) pos[p.wrongs.filter(w => num(w.token) < num(p.answerText)).length] += 1;
      else if (p.order && p.order.length === 3) pos[p.order.indexOf(p.answerText)] += 1;
      else if (MARKS.includes(p.answerText)) { n = 4; pos[MARKS.indexOf(p.answerText)] += 1; } else n = 0;
    }, 400);
    if (n) at[kind] = pos.slice(0, n).map(x => Math.round(x / 4));
  }
  for (const [kind, pos] of Object.entries(at)) assert.ok(Math.min(...pos) >= 15 && Math.max(...pos) <= 50, `${kind} ${pos}`);
});

const inGrid = pts => pts.every(p => p.every(x => Number.isInteger(x) && x >= 0 && x <= 6));

test('1관: 모두 6칸 안의 모눈점이고, 합동인 것은 놓인 모습이 기준과 다르며, 뒤집은 것이 반쯤이다', () => {
  let flips = 0; let all = 0;
  for (const kind of ['cg-pick', 'cg-not']) many(kind, (p, tag) => {
    assert.ok(inGrid(p.show.base.pts) && p.show.figs.every(f => inGrid(f.pts)), tag);
    const good = p.show.figs.filter(f => matches(p.show.base.pts, f.pts).length);
    assert.equal(good.length, kind === 'cg-pick' ? 1 : 2);
    for (const f of good) { assert.ok(!G.samePointSet(G.normalize(f.pts), G.normalize(p.show.base.pts)), `${tag} 기준과 똑같이 놓임`); all += 1; if (![0, 1, 2, 3].some(r => G.samePointSet(G.transform(p.show.base.pts, r, false), G.normalize(f.pts)))) flips += 1; }
  });
  assert.ok(flips / all > 0.3 && flips / all < 0.7, String(flips / all));
  const cuts = new Set();
  many('cg-cut', (p, tag) => { assert.ok(p.show.figs.every(f => inGrid(f.pts) && f.cut.every(c => c.every(x => x >= 0 && x <= 6))), tag); cuts.add(JSON.stringify(p.show.figs[TRIO.indexOf(p.answerText)].pts.length)); });
  // 선대칭이 아닌데도 합동으로 잘리는 것이 섞인다 (평행사변형)
  assert.ok(plain(H.CUTS).some(c => c.good && axes({ pts: c.pts }) === 0));
  assert.equal(uniq([...Array(200)].map((_, s) => P.makeProblem('cg-yes', seeded(s)).question)), 6);
  assert.equal(uniq([...Array(200)].map((_, s) => P.makeProblem('cg-no', seeded(s)).question)), 6);
});

test('2관: 짝이 하나로 정해지고, 기호 순서로는 답을 알 수 없으며, 묻는 이름을 대응하는 차례로 읽는다', () => {
  let order = 0; let count = 0; let direct = 0;
  for (const kind of P.KINDS[2]) many(kind, (p, tag) => {
    const { a, b } = p.show; const ms = matches(a.pts, b.pts);
    assert.equal(ms.length, 1, `${tag} 짝이 ${ms.length}가지`); const [m] = ms;
    assert.ok(H.apart(a.pts) >= 0.18, tag);
    count += 1; if (m.every((x, i) => x === i)) order += 1;
    const mate = l => b.labels[m[a.labels.indexOf(l)]];
    if (['co-len', 'co-deg', 'co-sum'].includes(kind)) { // 물은 이름의 글자를 하나씩 짝으로 바꾸면 풀이의 이름
      const ask = letters(p.question).join('');
      const from = (p.explain.match(/(?:대응변|대응각)은 [변각] ([ㄱ-ㅇ]+)/) || [])[1];
      if (from) assert.equal([...from].map(mate).join(''), ask, tag); else assert.equal(kind, 'co-sum');
      if (kind === 'co-sum' && from) direct += 1;
    }
    if (kind === 'co-peri') assert.notEqual(sum([...Object.values(a.sides), ...Object.values(b.sides)].map(num)), num(p.answerText), tag);
    if (kind === 'co-len') assert.deepEqual([p.answerText, ...p.wrongs.map(w => w.token)].sort(), Object.values(a.sides).sort(), tag);
    if (p.pic) for (const [i, j] of p.pic.sidePairs) assert.ok(Math.abs(dist(a.pts[i], a.pts[(i + 1) % m.length]) - dist(b.pts[j], b.pts[(j + 1) % m.length])) < 1e-6, tag);
  });
  assert.ok(order / count < 0.25, String(order / count));
  assert.ok(direct / N > 0.2 && direct / N < 0.4, String(direct));
});

test('3·5관: 번호끼리 44px 넘게 떨어지고 그림 안에 들어온다. 이름과 그림이 맞고, 오해를 만나는 문제가 반 넘게 나온다', () => {
  const px = p => W.bigAt(p);
  for (const [kind, key] of [['lx-tap', 'lines'], ['pt-mid', 'dots']]) many(kind, (p, tag) => {
    const at = p.show[key].map(x => px(x.tag || x));
    for (const q of at) assert.ok(q.every(v => v >= 8 && v <= 312), `${tag} ${q}`);
    at.forEach((a, i) => at.forEach((b, j) => assert.ok(i === j || dist(a, b) >= 44, `${tag} ${dist(a, b)}`)));
    const body = p.show.fig.strokes ? p.show.fig.strokes.flat() : p.show.fig.pts;
    assert.ok(body.map(px).flat().every(v => v >= 5 && v <= 315), tag);
  });
  const seen = {};
  many('lx-count', p => { const name = p.question.match(/이 (\S+)의/)[1]; (seen[name] = seen[name] || new Set()).add(p.answerText); }, 600);
  assert.ok(Object.values(seen).every(v => v.size === 1) && Object.keys(seen).length === 10, Object.keys(seen).join());
  let half = 0; many('lx-not', p => { if (isPoint(p.show.figs[TRIO.indexOf(p.answerText)])) half += 1; }); assert.ok(half / N > 0.5, String(half));
  half = 0; many('pt-no', p => { if (axes(p.show.fig) > 0) half += 1; }); assert.ok(half / N > 0.35 && half / N < 0.65, String(half));
  for (const kind of ['pt-both', 'pt-only']) many(kind, (p, tag) => assert.deepEqual(p.show.figs.map(f => `${axes(f) > 0}${isPoint(f)}`).sort(), ['falsetrue', 'truefalse', 'truetrue'], tag));
});

test('4·6관 점 찍기: 판 가운데만 쓰지 않고, 힌트가 잘못 찍은 자리에 맞으며, 놓인 점·축·중심은 무시한다', () => {
  const mids = new Set();
  for (const kind of ['ld-v', 'ld-h', 'pd-one', 'pd-two']) many(kind, (p, tag) => {
    const s = p.show; assert.ok(inGrid(s.pts) && s.pts.length >= 4, tag);
    assert.equal(s.mirror[s.miss], s.src); assert.ok(s.miss !== s.src);
    for (const [i, j] of s.mirror.entries()) { const q = s.pts[i]; const want = s.mode === 'point' ? q.map((x, k) => 2 * s.center[k] - x) : s.axis.kind === 'v' ? [2 * s.axis.at - q[0], q[1]] : [q[0], 2 * s.axis.at - q[1]]; assert.deepEqual(s.pts[j], want, tag); }
    mids.add(kind[0] + (s.center ? s.center.join() : s.axis.at));
    if (kind[0] === 'p') assert.equal(s.center.some((c, k) => c === s.pts[s.src][k]), kind === 'pd-one', tag);
    const want = s.pts[s.miss]; const src = s.pts[s.src];
    assert.ok(W.ignored(s, src) && !W.ignored(s, want), tag);
    assert.ok(W.ignored(s, s.center || (s.axis.kind === 'v' ? [s.axis.at, 0] : [0, s.axis.at])));
    assert.ok(s.pts.every((q, i) => W.ignored(s, q) === (i !== s.miss)), tag);
    assert.ok(p.explain.includes('칸'));
  });
  assert.ok(mids.size >= 8, [...mids].join(' '));
  const v = plain(P.makeProblem('ld-v', seeded(3))); const [x, y] = v.answerText.split(',').map(Number);
  assert.equal(P.tapHint(v, `${x},${(y + 1) % 7}`), '대칭축과 수직으로 건너가 봐요');
  assert.equal(P.tapHint(v, `${(x + 1) % 7},${y}`), '대칭축까지 몇 칸인지 세어 봐요');
  const d = plain(P.makeProblem('pd-two', seeded(3))); const src = d.show.pts[d.show.src]; const got = d.answerText.split(',').map(Number);
  assert.equal(P.tapHint(d, `${got[0]},${src[1]}`), '접지 말고 중심을 지나가 봐요');
  assert.equal(P.tapHint(d, `${src[0]},${got[1]}`), '접지 말고 중심을 지나가 봐요');
  // 누른 곳에서 가장 가까운 모눈점, 반 칸 넘게 벗어나면 없음
  assert.deepEqual(plain(W.nearest([34 + 42 * 2 + 15, 34 + 42 * 5 - 15])), [2, 5]);
  assert.deepEqual(plain(W.nearest([20, 34])), [0, 0]);
  assert.equal(W.nearest([5, 34]), null);
});

test('4·6관 수 문제: 2배 요령이 통하지 않고, 적은 길이가 그림의 길이에 맞으며, 축이 지나는 변이 있는 둘레가 나온다', () => {
  for (const kind of ['ld-half', 'pd-half']) { let up = 0; many(kind, p => { if (p.show.link.half) up += 1; assert.ok(num(p.show.link.half || p.show.link.whole) >= 2); }); assert.ok(up / N > 0.4 && up / N < 0.6); }
  let cross = 0; let back = 0;
  for (const kind of ['ld-len', 'pd-len', 'ld-peri', 'pd-peri']) many(kind, (p, tag) => {
    const s = p.show; const k = Object.entries(s.sides).map(([i, t]) => [num(t), dist(s.pts[+i], s.pts[(+i + 1) % s.pts.length])]);
    assert.ok([1.5, 2, 2.5, 3].some(r => k.every(([v, d]) => Math.abs(v - d * r) <= 0.5 + 1e-9)), tag);
    if (kind === 'ld-peri' && s.pts.some((_, i) => mateSide(s, i) === i)) cross += 1;
    if (kind === 'pd-peri') { if (s.askSide !== undefined) back += 1; else { const v = Object.values(s.sides).map(num); assert.equal(v.length, 4); assert.notEqual(sum(v) * 2, num(p.answerText), tag); } }
    for (const [i, j] of p.pic.sidePairs) assert.equal(mateSide(s, i), j, tag);
  });
  assert.ok(cross / N > 0.5 && cross / N < 0.7, String(cross)); assert.ok(back / N > 0.4 && back / N < 0.6, String(back));
  for (const kind of ['ld-deg', 'pd-deg']) many(kind, (p, tag) => { for (const [i, t] of Object.entries(p.show.angles)) assert.ok(Math.abs(num(t) - G.angleAt(p.show.pts, +i)) <= 0.51, tag); });
  many('ld-tri', (p, tag) => { const s = p.show; const [[i, t]] = Object.entries(s.angles); assert.ok(Math.abs(num(t) - G.angleAt(s.pts, +i)) <= 0.51, tag); assert.notEqual(t, '60°'); });
});

test('다시 만나기: 답이 굳은 유형은 새 그림과 짝 유형으로, 대칭축 개수는 다른 도형으로 낸다', () => {
  const kinds = {};
  for (const kind of ['cg-yes', 'pt-no', 'lx-count']) many(kind, (p, tag) => {
    const q = plain(P.makeAgain(p, seeded(p.question.length + JSON.stringify(p.show || '').length)));
    assert.notDeepEqual([q.question, q.show], [p.question, p.show], tag);
    if (kind === 'lx-count') assert.notEqual(q.question, p.question);
    (kinds[kind] = kinds[kind] || {})[q.kind] = (kinds[kind][q.kind] || 0) + 1;
  });
  assert.ok(kinds['pt-no']['pt-no'] > kinds['pt-no']['pt-yes'] && kinds['pt-no']['pt-yes'] > N * 0.15, JSON.stringify(kinds));
  assert.deepEqual(Object.keys(kinds['lx-count']), ['lx-count']);
  assert.equal(P.makeAgain(P.makeProblem('co-len', seeded(1))), null);
});

// ───────── 화면 ─────────

const btns = (box, t) => box.all(e => e.tag === 'button' && e.textContent.includes(t));
const cls = (box, c) => box.all(e => e.cls.has(c));
function open(tabNo, p) {
  const pg = unitPage('congruence_symmetry'); const D = pg.win.MathDrill; const rounds = D.rounds; let first = true; let area;
  D.rounds = (box, ctx, o) => { area = box; const make = o.makeRound; return rounds(box, ctx, { ...o, makeRound: () => (first && p ? (first = false, [p]) : make()) }); };
  const root = pg.open(tabNo - 1);
  return { pg, root, box: () => area, v: look(area) };
}

test('여섯 관 모두 연습이 먼저 나오고 접힌 살펴보기가 열린다. 퀴즈 이름은 그대로다', () => {
  for (let n = 1; n <= 6; n += 1) {
    const { pg, root, box } = open(n);
    assert.ok(cls(box(), 'mx-question').length >= 1, `${n}관`);
    const peek = cls(root, 'mx-peek-btn')[0]; peek.click();
    const inner = cls(root, 'mx-peek-box')[0];
    assert.ok(cls(inner, 'cs-board').length >= 1, `${n}관 살펴보기`);
    for (let i = 0; i < 8; i += 1) btns(inner, '다른 도형')[0].click();
    assert.equal(pg.calls.log.length, 0, '살펴보기는 기록하지 않는다');
  }
  const src = read(`${JS}congruence_symmetry-labs-b.js`);
  assert.match(src, /unit: '3\. 합동과 대칭'/); assert.match(src, /key: 'cs'/);
  const pg = unitPage('congruence_symmetry');
  assert.deepEqual(plain(pg.config.labs.map(l => l.title)), ['1관 합동 포개기', '2관 대응 찾기', '3관 선대칭 접기', '4관 선대칭 완성', '5관 점대칭 돌리기', '6관 점대칭 완성']);
});

test('누르기 문제: 첫 오답은 힌트만, 도와줘요에 정답이 반짝이고, 맞히면 다시 만나기와 ~2 기록', () => {
  for (const [tabNo, kind] of [[2, 'co-pt'], [2, 'co-edge'], [2, 'co-ang'], [3, 'lx-tap'], [5, 'pt-mid']]) {
    const p = plain(P.makeProblem(kind, seeded(11))); const { pg, box } = open(tabNo, p);
    const hit = kind === 'co-edge' ? 'cs-hit-line' : 'cs-hit';
    const holder = () => cls(box(), 'mx-question')[0].parent;
    const keys = kind === 'co-edge' ? p.show.b.labels.map((_, i) => H.sideName(p.show.b.labels, i)) : kind.startsWith('co-') ? p.show.b.labels.map(l => '점 ' + l) : MARKS;
    const spot = key => cls(holder(), hit)[keys.indexOf(key)];
    spot(keys.find(k => k !== p.answerText)).click();
    assert.equal(cls(holder(), 'cs-glow').length, 0, kind);
    assert.ok(holder().textContent.includes(P.tapHint(p)), kind);
    btns(box(), '도와줘요').find(b => !b.hidden).click();
    assert.ok(cls(holder(), 'cs-glow').length >= 1, kind);
    spot(p.answerText).click();
    assert.ok(cls(holder(), 'cs-right').length >= 1, kind);
    assert.equal(cls(holder(), hit).length, 0, `${kind} 맞힌 뒤에는 눌리지 않는다`);
    assert.ok(box().textContent.includes('🔁 한 번 더!'), kind);
    assert.deepEqual(pg.calls.log.map(x => `${x[0]} ${x[1]}`), [`wrong g:sym-${kind}`, `hint g:sym-${kind}`, `done g:sym-${kind}`]);
  }
});

// 가짜 화면에는 좌표 변환이 없으므로 그림 좌표를 그대로 돌려주는 것을 붙인다
function tapGrid(holder, [x, y], off = 0) {
  const svg = cls(holder, 'cs-board').at(-1).svg;
  svg.getScreenCTM = () => ({ inverse: () => null });
  svg.createSVGPoint = () => ({ matrixTransform() { return { x: this.x, y: this.y }; } });
  svg.on.click({ clientX: 34 + 42 * x + off, clientY: 34 + 42 * y + off });
}

test('점 찍기: 놓인 점은 무시하고, 틀리면 힌트, 맞히면 도형이 닫히고 같은 거리 표시가 나온다', () => {
  for (const [tabNo, kind] of [[4, 'ld-v'], [4, 'ld-h'], [6, 'pd-one'], [6, 'pd-two']]) {
    const p = plain(P.makeProblem(kind, seeded(5))); const { pg, box } = open(tabNo, p);
    const holder = () => cls(box(), 'mx-question')[0].parent;
    tapGrid(holder(), p.show.pts[p.show.src]);
    assert.equal(pg.calls.log.length, 0, `${kind} 이미 찍힌 점`);
    const all = []; for (let x = 0; x <= 6; x += 1) for (let y = 0; y <= 6; y += 1) all.push([x, y]);
    const bad = all.find(q => q.join() !== p.answerText && !W.ignored(p.show, q));
    tapGrid(holder(), bad, 8);
    assert.deepEqual(pg.calls.log.map(x => x[0]), ['wrong'], kind);
    assert.ok(holder().textContent.includes(P.tapHint(p, bad.join())), kind);
    assert.equal(cls(holder(), 'cs-shape-ok').length, 0);
    tapGrid(holder(), p.answerText.split(',').map(Number), -8);
    assert.equal(cls(holder(), 'cs-shape-ok').length, 1, kind);
    assert.ok(cls(holder(), 'cs-aux').length >= 1 && holder().textContent.includes('●'), kind);
  }
});

test('4·6관 살펴보기: 빠진 점을 차례로 모두 찍으면 완성되고, 공방은 바로 열리며 짝 칸이 함께 칠해진다', () => {
  for (const tabNo of [4, 6]) {
    const { pg, root } = open(tabNo); cls(root, 'mx-peek-btn')[0].click();
    const inner = cls(root, 'mx-peek-box')[0]; const N2 = pg.win.SymPoints; const made = []; const real = N2.dotProblem;
    N2.dotProblem = (...a) => { const p = real(...a); made.push(p); return p; };
    btns(inner, '다른 도형')[0].click();
    for (let i = 0; i < 6 && !inner.textContent.includes('🎉 완성!'); i += 1) {
      tapGrid(inner, made.at(-1).answerText.split(',').map(Number));
      const more = btns(inner, '다음 점')[0]; if (more) more.click();
    }
    assert.ok(inner.textContent.includes('🎉 완성!') && made.length >= 2, `${tabNo}관`);
    btns(inner, '공방')[0].click();
    const cells = cls(inner, 'cs-cell'); assert.equal(cells.length, 64);
    cells[1 * 8 + 2].click();
    const painted = cells.map((c, i) => (c.cls.has('paint-blue') ? i : -1)).filter(i => i >= 0);
    assert.deepEqual(painted, [1 * 8 + 2, 6 * 8 + (tabNo === 4 ? 2 : 5)]);
    assert.equal(pg.calls.log.length, 0);
  }
});

test('움직임: 화면에서 사라지면 멈추고, 움직임을 줄인 기기에서는 끝 모습으로 바로 간다', () => {
  const pg = unitPage('congruence_symmetry'); const D = pg.win.SymDraw; const frames = [];
  pg.win.requestAnimationFrame = f => { frames.push(f); return 1; };
  const node = { isConnected: true }; const seen = []; let done = 0;
  D.animate(node, 100, t => seen.push(t), () => { done += 1; });
  frames.shift()(0); frames.shift()(100);
  assert.equal(seen.at(-1), 1); assert.equal(done, 1); assert.equal(frames.length, 0);
  D.animate(node, 100, t => seen.push(t), () => { done += 1; });
  frames.shift()(0); node.isConnected = false; const n = seen.length; frames.shift()(50);
  assert.deepEqual([seen.length, done, frames.length], [n, 1, 0]);
  pg.win.matchMedia = () => ({ matches: true });
  D.animate(node, 100, t => seen.push(t), () => { done += 1; });
  assert.deepEqual([seen.at(-1), done, frames.length], [1, 2, 0]);
});

test('5관: 답하기 전에는 돌린 그림이 없고, 풀고 나면 나온다', () => {
  for (const kind of ['pt-yes', 'pt-no']) {
    const p = plain(P.makeProblem(kind, seeded(4))); const { box } = open(5, p);
    assert.equal(cls(box(), 'cs-ghost').length, 0);
    btns(box(), p.answerText)[0].click();
    assert.equal(cls(box(), 'cs-ghost').length, 1, kind);
  }
});

test('그림의 글자: 값·이름·물음표가 서로 포개지지 않고 판 안에 들어온다', () => {
  const tabOf = k => +Object.keys(P.KINDS).find(n => [...P.KINDS[n]].includes(k));
  for (const kind of KINDS.filter(k => /^(co|ld|pd)-/.test(k))) {
    let bad = 0;
    for (let s = 1; s <= 25; s += 1) {
      const { box } = open(tabOf(kind), plain(P.makeProblem(kind, seeded(s))));
      const at = cls(box(), 'mx-label').map(e => [+e.attrs.x, +e.attrs.y]);
      assert.ok(at.length > 2 && at.every(([x, y]) => x > 4 && x < 360 && y > 4 && y < 316), `${kind} #${s} ${JSON.stringify(at)}`);
      if (at.some((a, i) => at.some((b, j) => i < j && Math.abs(a[0] - b[0]) < 12 && Math.abs(a[1] - b[1]) < 9))) bad += 1;
    }
    assert.ok(bad === 0, `${kind}: 글자가 포개진 그림 ${bad}개`);
  }
});

test('다 쓴 버튼은 정말로 사라지고, 나눈 파일은 600줄 안이며 문제 부품에는 화면 코드가 없다', () => {
  assert.match(read('kids/css/math_congruence_symmetry.css'), /\.mx-theme-symmetry \.mx-btn\[hidden\] \{ display: none; \}/);
  for (const f of [...FILES, 'labs-a', 'labs-b']) assert.ok(read(`${JS}congruence_symmetry-${f}.js`).split('\n').length <= 600, f);
  for (const f of ['geo', 'shapes', 'points', 'practice']) assert.doesNotMatch(read(`${JS}congruence_symmetry-${f}.js`), /\bdocument\b|innerHTML/, f);
});

test('도형 계산: 오목한 도형의 안쪽 각, 돌리고 뒤집은 여덟 모습의 합동', () => {
  const ell = [[1, 1], [7, 1], [7, 3], [3, 3], [3, 6], [1, 6]]; // ㄱ자 육각형
  const angles = ell.map((_, i) => G.angleAt(ell, i));
  assert.ok(angles.includes(270)); assert.equal(sum(angles), 720);
  for (const flip of [false, true]) for (let rot = 0; rot < 4; rot += 1) {
    const moved = plain(G.transform(ell, rot, flip)).map(([x, y]) => [x + 2, y + 3]);
    assert.ok(G.isCongruent(ell, moved)); assert.ok(matches(ell, moved).length > 0);
  }
  assert.equal(G.findCongruence(ell, ell.map(([x, y]) => [x * 2, y * 2])), null);
});
