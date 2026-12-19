// 5-2 직육면체와 정육면체 탐험관을 새 부품으로 (docs/math_5-2_move_spec.md §12): 문제·보기·힌트, 겨냥도, 전개도, 누르기 문제, 살펴보기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page, look, unitPage, read, JS } from './explorer-page.mjs';

const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const core = (() => { const pg = page(); for (const f of ['math_choice-slots', 'cuboid_cube-geo', 'cuboid_cube-draw', 'cuboid_cube-nets', 'cuboid_cube-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const { CuboidPractice: P, CuboidNets: Net, CuboidDraw: D, CuboidGeo: G } = core;
const plain = v => JSON.parse(JSON.stringify(v));
const uniq = l => new Set(l).size;
const sum = l => l.reduce((a, b) => a + b, 0);
const num = t => parseFloat(t);
const N = 300;
const KINDS = Object.values(P.KINDS).flatMap(k => [...k]);
const many = (kind, fn, n = N) => { for (let s = 1; s <= n; s += 1) { const p = P.makeProblem(kind, seeded(s)); fn(p, `${kind} #${s} 「${p.question}」 ${JSON.stringify(p.show)}`); } };

// 상자의 좌표로 다시 센다 (그리기 부품을 거치지 않음)
const viewOf = s => G.view(G.cuboid(...s.dims), s.yaw, 22, 1, 0, 0);
const edgesOf = (s, visible) => viewOf(s).edges.filter(e => e.visible === visible).map(e => `${e.a}-${e.b}`);
const lengthOf = (s, key) => { const v = G.cuboidVertices(...s.dims); const [a, b] = key.split('-').map(Number); return Math.hypot(...v[a].map((x, i) => x - v[b][i])); };
const allEdges = s => [...edgesOf(s, true), ...edgesOf(s, false)];

// 정답 다시 구하기
function solve(p) {
  const s = p.show;
  const [, n] = p.question.match(/(\d+) cm/) || [];
  switch (p.kind) {
    case 'so-box': case 'so-sq': case 'so-cube': return uniq(s.dims) === 1 ? '정육면체' : '직육면체';
    case 'so-none': assert.equal(s.type, 'shape'); return '둘 다 아니에요';
    case 'nm-face': case 'nm-edge': case 'nm-vertex': return { face: '면', edge: '모서리', vertex: '꼭짓점' }[Object.keys(s.mark)[0]];
    case 'ct-face': case 'ct-edge': case 'ct-vertex': return p.question.includes('꼭짓점') ? '8개' : p.question.includes('모서리') ? '12개' : '6개';
    case 'ln-4': case 'ln-8': case 'ln-12': return allEdges(s).filter(k => lengthOf(s, k) === +n).length + '개';
    case 'ln-sum': case 'ln-cube': return sum(allEdges(s).map(k => lengthOf(s, k))) + ' cm';
    case 'ln-back': assert.ok(!s.sizes); return +n / 12 + ' cm';
    case 'fa-peri': { const f = G.faceById(G.parallelFace(s.mark.face)).v; return sum(f.map((a, i) => lengthOf(s, `${a}-${f[(i + 1) % 4]}`))) + ' cm'; }
    case 'sk-hsum': return sum(edgesOf(s, false).map(k => lengthOf(s, k))) + ' cm';
    case 'sk-vsum': return sum(edgesOf(s, true).map(k => lengthOf(s, k))) + ' cm';
    case 'sk-one': case 'sk-two': {
      const v = viewOf(s); const list = { 면: v.faceVisible, 모서리: v.edges.map(e => e.visible), 꼭짓점: v.vertexVisible };
      const parts = [...p.question.matchAll(/보이(는|지 않는) (면|모서리|꼭짓점)/g)].map(m => list[m[2]].filter(x => x === (m[1] === '는')).length);
      assert.equal(parts.length, p.kind === 'sk-one' ? 1 : 2);
      return sum(parts) + (p.kind === 'sk-one' ? '개' : '');
    }
    default: return null;
  }
}

test('모든 유형: 보기가 서로 다르고, 첫 힌트가 26자 안이며 답을 말하지 않고, 정답이 다시 구한 값과 같다', () => {
  assert.equal(KINDS.length, 41);
  for (const kind of KINDS) many(kind, (p, tag) => {
    assert.equal(p.kind, kind);
    const w = p.wrongs.map(x => x.token);
    assert.equal(uniq([p.answerText, ...w]), 1 + w.length, tag);
    if (/\d (cm|개)$|^\d+$/.test(p.answerText) && w.length) assert.equal(uniq([p.answerText, ...w].map(num)), 3, tag);
    if (p.order) assert.deepEqual([...p.order].sort(), [p.answerText, ...w].sort(), tag);
    const hints = P.hintsOf(p);
    for (const x of p.wrongs) { const h = hints[x.mistake]; assert.ok(h && h.length <= 26, `${kind} ${x.mistake}`); assert.ok(!core.MathDrill.tells(h, p.answerText), `${h} ← ${p.answerText}`); }
    if (!w.length) assert.ok(P.tapHint(p).length > 5 && P.tapHint(p).length <= 26, kind);
    assert.ok(p.explain && !/undefined|NaN/.test(p.explain + p.question), tag);
    const a = solve(p);
    if (a !== null) assert.equal(p.answerText, a, tag);
  });
});

test('정답 자리: 수로 답하는 유형은 작은 쪽·가운데·큰 쪽이 15~50%, 자리로 답하는 유형은 고르다', () => {
  const at = {};
  for (const kind of ['ln-sum', 'ln-cube', 'ln-back', 'fa-peri', 'sk-two', 'sk-hsum', 'sk-vsum', 'nb-len', 'dc-fill']) {
    const pos = [0, 0, 0];
    many(kind, p => { pos[p.wrongs.filter(w => num(w.token) < num(p.answerText)).length] += 1; }, 600);
    at[kind] = pos.map(n => Math.round(n / 6));
  }
  for (const kind of ['sk-pick', 'nt-in', 'nt-out', 'dc-meet']) {
    const pos = [0, 0, 0];
    many(kind, p => { pos[p.order.indexOf(p.answerText)] += 1; }, 600);
    at[kind] = pos.map(n => Math.round(n / 6));
  }
  for (const [kind, pos] of Object.entries(at)) assert.ok(Math.min(...pos) >= 15 && Math.max(...pos) <= 50, `${kind} ${pos}`);
});

test('1관: 길이가 적혀 있는지만 보고는 답을 알 수 없고, 다른 도형의 길이는 만들 수 있는 것', () => {
  const seen = { true: {}, false: {} };
  for (let s = 1; s <= 2000; s += 1) {
    const round = P.makeRound(1, seeded(s));
    assert.equal(round.length, 4);
    const so = round.slice(0, 3);
    assert.ok(uniq(so.map(p => p.answerText)) > 1);
    assert.match(round[3].kind, /^is-/);
    for (const p of so) { const m = seen[Boolean(p.show.sizes)]; m[p.answerText] = (m[p.answerText] || 0) + 1; }
  }
  for (const m of Object.values(seen)) assert.ok(Math.max(...Object.values(m)) / sum(Object.values(m)) <= 0.6, JSON.stringify(seen));
  many('so-none', (p, tag) => {
    const z = p.show.sizes; if (!z) return;
    if (p.show.shape === 'triPrism') assert.ok(z[1] * 2 > z[0] * 1.3, tag); else { assert.equal(p.show.shape, 'trapPrism'); assert.ok(z[1] < z[0], tag); }
  });
  many('so-sq', p => assert.ok(p.show.sizes && uniq(p.show.dims) === 2));
  assert.equal(uniq([...Array(200)].map((_, s) => P.makeProblem('is-yes', seeded(s)).question)), 6);
  assert.equal(uniq([...Array(200)].map((_, s) => P.makeProblem('is-no', seeded(s)).question)), 6);
});

test('ln-back: 정답이 가장 큰 보기일 때는 절반(두 번씩 센 값)이 보기에 있다', () => {
  many('ln-back', (p, tag) => { const a = num(p.answerText); const w = p.wrongs.map(x => num(x.token)); if (w.every(x => x < a)) assert.ok(w.includes(a / 2), tag); });
});

test('3관: 면 이름이 그 면의 꼭짓점을 테두리 차례로 읽은 것이고, 평행·수직이 실제와 맞다', () => {
  const faceOf = (name, start) => {
    const labels = D.labelsFor(start); const v = [...name].map(c => labels.indexOf(c));
    const f = G.FACES.find(x => v.every(n => x.v.includes(n)));
    assert.ok(f, name);
    for (let i = 0; i < 4; i += 1) assert.ok([1, 3].includes(Math.abs(f.v.indexOf(v[i]) - f.v.indexOf(v[(i + 1) % 4]))), name);
    return f;
  };
  const dot = (a, b) => sum(a.n.map((x, i) => x * b.n[i]));
  for (const kind of ['fa-par', 'fa-base', 'fa-other', 'fa-ppair', 'fa-vpair']) many(kind, (p, tag) => {
    const faces = t => [...t.matchAll(/면 ([ㄱ-ㅇ]{4})/g)].map(m => faceOf(m[1], p.show.start));
    if (/pair$/.test(kind)) {
      const want = kind === 'fa-ppair' ? -1 : 0;
      assert.equal(dot(...faces(p.answerText)), want, tag);
      for (const w of p.wrongs) assert.equal(dot(...faces(w.token)), want ? 0 : -1, tag);
      return;
    }
    const asked = faces(p.question)[0];
    assert.equal(asked.id, p.show.mark.face);
    assert.equal(dot(asked, faces(p.answerText)[0]), -1, tag);
    for (const w of p.wrongs) assert.equal(dot(asked, faces(w.token)[0]), 0, tag);
  });
});

test('4관: 겨냥도는 언제나 보이는 면 3·숨은 모서리 3이고 선이 겹치지 않으며, 잘못 그린 곳이 이름대로다', () => {
  for (const kind of KINDS) many(kind, (p, tag) => {
    const s = p.show; if (!s || !s.dims) return;
    const v = viewOf(s);
    assert.deepEqual([v.faceVisible.filter(Boolean).length, edgesOf(s, false).length], [3, 3], tag);
    assert.ok(D.clear(s.dims, s.yaw), `${tag} 겹침`);
  }, 60);
  many('sk-solid', p => { assert.deepEqual(plain(p.show.flip), [p.answerText]); assert.ok(edgesOf(p.show, false).includes(p.answerText)); });
  many('sk-dash', p => assert.ok(edgesOf(p.show, true).includes(p.answerText)));
  assert.equal(P.makeProblem('sk-solid', seeded(1)).question, P.makeProblem('sk-dash', seeded(1)).question, '어떤 잘못인지 먼저 말하지 않는다');
  many('sk-pick', (p, tag) => {
    const hid = edgesOf(p.show, false);
    // 그림에 실제로 점선으로 그려질 모서리
    const dashed = p.show.figs.map(g => allEdges(p.show).filter(k => !g.drop.includes(k) && hid.includes(k) !== g.flip.includes(k)));
    const good = p.show.figs.map((g, i) => !g.drop.length && dashed[i].length === 3 && dashed[i].every(k => hid.includes(k)));
    assert.equal(good.filter(Boolean).length, 1, tag);
    assert.equal(p.answerText, ['가', '나', '다'][good.indexOf(true)]);
    assert.ok(dashed.some((d, i) => !good[i] && d.length === 3), `${tag} 점선이 3개인 틀린 그림`);
  });
});

test('모서리 누르기: 누른 곳에서 가장 가까운 모서리를 고른다', () => {
  const v = G.view(G.cuboid(3, 2, 2), -30, 22, 44, 150, 112);
  for (const e of v.edges) {
    const a = v.points[e.a]; const b = v.points[e.b];
    const got = D.nearestEdge(v, [(a[0] + b[0]) / 2 + 1, (a[1] + b[1]) / 2 + 1]);
    assert.equal(`${got.a}-${got.b}`, `${e.a}-${e.b}`);
  }
});

const shapeKey = cells => { const all = []; for (let k = 0; k < 8; k += 1) all.push(Net.turn(cells, k).map(c => c.join()).sort().join(';')); return all.sort()[0]; };

test('5관 정육면체 전개도: 안 되는 모양 24가지가 서로 다르고, 되는지 안 되는지가 정답과 맞다', () => {
  const bad = [...Net.BAD_NETS.hard, ...Net.BAD_NETS.block, ...Net.BAD_NETS.line];
  assert.deepEqual([Net.BAD_NETS.hard.length, Net.BAD_NETS.block.length, Net.BAD_NETS.line.length], [12, 8, 4]);
  assert.equal(uniq(bad.map(shapeKey)), 24);
  assert.ok(bad.every(c => c.length === 6 && !G.foldNet(c).isCube));
  assert.ok(G.CUBE_NETS.every(c => [...Array(8)].every((_, k) => G.foldNet(Net.turn(c, k)).isCube)));
  const hard = new Set(Net.BAD_NETS.hard.map(shapeKey)); let h = 0;
  many('nt-yes', p => assert.ok(G.foldNet(p.show.cells).isCube && p.answerText === '정육면체가 돼요'));
  many('nt-no', p => { assert.ok(!G.foldNet(p.show.cells).isCube && p.answerText === '정육면체가 안 돼요'); if (hard.has(shapeKey(p.show.cells))) h += 1; });
  assert.ok(h / N > 0.5 && h / N < 0.7, String(h));
  for (const [kind, want] of [['nt-in', true], ['nt-out', false]]) many(kind, (p, tag) => {
    const ok = p.show.figs.map(c => G.foldNet(c).isCube);
    assert.equal(ok.filter(x => x === want).length, 1, tag);
    assert.equal(p.answerText, ['가', '나', '다'][ok.indexOf(want)]);
    assert.deepEqual(plain(p.fold), plain(p.show.figs[ok.indexOf(want)]));
    assert.equal(uniq(p.show.figs.map(shapeKey)), 3);
  });
});

// 상자 전개도를 실제로 접는다: 첫 면을 바닥에 두고 붙은 변을 따라 90°씩 세워 면마다 네 꼭짓점의 자리를 구한다
function foldBox(rects) {
  const pts = r => [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
  const pos = [pts(rects[0]).map(p => [...p, 0])]; const base = [{ o: [0, 0, 0], u: [1, 0, 0], v: [0, 1, 0], n: [0, 0, 1], r: rects[0] }];
  base[0].o = [rects[0].x, rects[0].y, 0];
  const add = (a, b, k = 1) => a.map((x, i) => x + b[i] * k); const neg = a => a.map(x => -x);
  const queue = [0]; const seen = new Set([0]);
  while (queue.length) {
    const i = queue.shift(); const A = base[i]; const a = rects[i];
    rects.forEach((b, j) => {
      if (seen.has(j)) return;
      let f = null;
      if (b.y === a.y && b.h === a.h && b.x === a.x + a.w) f = { o: add(A.o, A.u, a.w), u: A.n, v: A.v, n: neg(A.u) };
      else if (b.y === a.y && b.h === a.h && b.x + b.w === a.x) f = { o: add(A.o, A.n, b.w), u: neg(A.n), v: A.v, n: A.u };
      else if (b.x === a.x && b.w === a.w && b.y === a.y + a.h) f = { o: add(A.o, A.v, a.h), u: A.u, v: A.n, n: neg(A.v) };
      else if (b.x === a.x && b.w === a.w && b.y + b.h === a.y) f = { o: add(A.o, A.n, b.h), u: A.u, v: neg(A.n), n: A.v };
      if (!f) return;
      base[j] = { ...f, r: b }; seen.add(j); queue.push(j);
      pos[j] = [f.o, add(f.o, f.u, b.w), add(add(f.o, f.u, b.w), f.v, b.h), add(f.o, f.v, b.h)];
    });
  }
  return { pos, normals: base.map(b => b.n) };
}
const SIDES = { top: [0, 1], right: [1, 2], bottom: [2, 3], left: [3, 0] };
const ends = (f, at) => SIDES[at.side].map(k => f.pos[at.rect][k].join()).sort().join('|');

test('5관 상자 전개도: 실제로 접으면 꼭짓점 8개에 세 겹씩 모이고, 마주 보는 면과 ?의 길이가 맞다', () => {
  for (let i = 0; i < 4; i += 1) for (let j = 0; j < 4; j += 1) for (const lay of [false, true]) {
    const net = Net.boxNet(3, 4, 6, i, j, lay); const f = foldBox(net.rects);
    const at = {}; f.pos.flat().forEach(p => { at[p] = (at[p] || 0) + 1; });
    assert.deepEqual(Object.values(at), Array(8).fill(3), `${i}${j}${lay}`);
    const edges = Net.boxEdges(net); const by = {};
    edges.forEach(e => { (by[ends(f, e)] = by[ends(f, e)] || []).push(e); });
    assert.equal(Object.keys(by).length, 12);
    for (const pair of Object.values(by)) { assert.equal(pair.length, 2); assert.equal(pair[0].key, pair[1].key); assert.equal(pair[0].len, pair[1].len); }
    assert.equal(Object.values(by).filter(p => p[0].at !== p[1].at).length, 7);
  }
  let same = 0;
  many('nb-opp', (p, tag) => {
    const f = foldBox(p.show.rects); const c = p.show.color; const a = Number(p.answerText);
    assert.ok(f.normals[c].every((x, i) => x + f.normals[a][i] === 0), tag);
    const size = r => [r.w, r.h].sort().join();
    const twins = p.show.rects.filter(r => size(r) === size(p.show.rects[c])).length;
    assert.ok(twins === 2 || twins === 4); if (twins === 4) same += 1;
  });
  assert.ok(same / N > 0.4 && same / N < 0.6, String(same));
  many('nb-len', (p, tag) => {
    const { rects, sizes, ask } = p.show; const f = foldBox(rects);
    const len = at => (/top|bottom/.test(at.side) ? rects[at.rect].w : rects[at.rect].h);
    const k = num(sizes[0].text) / len(sizes[0]);
    for (const z of sizes) assert.equal(num(z.text), len(z) * k, tag);
    assert.equal(num(p.answerText), len(ask) * k, tag);
    assert.equal(uniq(sizes.map(z => z.text)), 3);
    assert.equal(uniq([ask, ...sizes].map(z => z.rect)), 4, `${tag} 한 면에 글자가 몰리지 않는다`);
    const given = sizes.filter(z => ends(f, z) === ends(f, ask));
    assert.equal(given.length, 1, `${tag} ?와 맞닿는 변에 길이가 적혀 있다`);
    assert.equal(given[0].text, p.answerText);
    assert.ok(!sizes.some(z => z.rect === ask.rect && z.side === ask.side));
    assert.deepEqual(plain(p.pic.meet), [plain(ask), { rect: given[0].rect, side: given[0].side }]);
  });
});

test('6관: 마주 보는 면·눈의 합 7·만나는 점 하나, 점의 거리로는 정답을 짐작할 수 없다', () => {
  for (const kind of ['dc-line', 'dc-turn']) many(kind, (p, tag) => {
    const { cells, color } = p.show; const a = Number(p.answerText);
    assert.equal(G.oppositeCells(cells)[color], a, tag);
    const [x, y] = [0, 1].map(i => Math.abs(cells[color][i] - cells[a][i]));
    const mid = cells.some(c => c[0] * 2 === cells[color][0] + cells[a][0] && c[1] * 2 === cells[color][1] + cells[a][1]);
    assert.equal((x + y === 2 && x * y === 0 && mid), kind === 'dc-line', tag);
  });
  many('dc-fill', (p, tag) => {
    const { cells, values, ask } = p.show; const opp = G.oppositeCells(cells);
    const empty = plain(cells).map((_, i) => i).filter(i => values[i] === undefined);
    assert.equal(empty.length, 3);
    assert.equal(num(p.answerText) + values[opp[ask]], 7, tag);
    assert.deepEqual([p.answerText, ...plain(p.wrongs).map(w => w.token)].map(Number).sort(), empty.map(i => 7 - values[opp[i]]).sort(), tag);
  });
  const rank = [0, 0, 0];
  many('dc-meet', (p, tag) => {
    const at = Object.fromEntries(p.show.points.map(q => [`점 ${q[2]}`, [q[0], q[1]]])); const o = at['점 ㄱ'];
    const meet = G.meetingPoints(p.show.cells, plain(o)).map(String);
    assert.deepEqual(Object.keys(at).filter(k => meet.includes(String(at[k]))), [p.answerText], tag);
    const d = k => Math.hypot(at[k][0] - o[0], at[k][1] - o[1]);
    rank[p.wrongs.filter(w => d(w.token) < d(p.answerText)).length] += 1;
  }, 600);
  assert.ok(rank.every(n => n / 600 > 0.25 && n / 600 < 0.42), String(rank));
});

test('한 판의 짜임과 다시 낼 문제: 답이 굳은 유형은 같은 유형 둘에 같은 묶음의 다른 유형 하나꼴', () => {
  const shape = { 1: /^so so so is$/, 2: /^(nm|ct) ln ln$/, 3: /^fa fa fa$/, 4: /^sk sk sk sk$/, 5: /^nt nt nb nb$/, 6: /^dc dc dc$/ };
  for (const n of [1, 2, 3, 4, 5, 6]) for (let s = 1; s <= 100; s += 1) assert.match(P.makeRound(n, seeded(s)).map(p => p.kind.slice(0, 2)).join(' '), shape[n]);
  const groups = [['so-box', 'so-sq', 'so-cube', 'so-none'], ['is-yes', 'is-no'], ['nm-face', 'nm-edge', 'nm-vertex'], ['ct-face', 'ct-edge', 'ct-vertex'], ['ln-4', 'ln-8', 'ln-12'], ['nt-yes', 'nt-no']];
  for (const g of groups) for (const kind of g) {
    let same = 0;
    many(kind, (p, tag) => {
      const q = P.makeAgain(p, Math.random);
      assert.ok(q && g.includes(q.kind), tag);
      assert.notDeepEqual([plain(q.show || null), q.question], [plain(p.show || null), p.question], tag);
      if (q.kind === kind) same += 1;
    });
    assert.ok(same / N > 0.55 && same / N < 0.8, `${kind} ${same}`);
  }
  for (const kind of KINDS.filter(k => !groups.flat().includes(k))) assert.equal(P.makeAgain(P.makeProblem(kind, seeded(1)), Math.random), null, kind);
});

// ───────── 화면 ─────────

const btns = (box, text) => box.all(e => e.tag === 'button' && e.textContent.includes(text));
const shown = e => { for (let x = e; x; x = x.parent) if (x.hidden) return false; return true; };

// 관을 열고 첫 문제를 p로 바꿔치기한다
function open(tabNo, p) {
  const pg = unitPage('cuboid_cube'); const D2 = pg.win.MathDrill; const rounds = D2.rounds; let first = true; let area;
  D2.rounds = (box, ctx, o) => { area = box; const make = o.makeRound; return rounds(box, ctx, { ...o, makeRound: () => (first && p ? (first = false, [p]) : make()) }); };
  const root = pg.open(tabNo - 1);
  return { pg, root, box: () => area, v: look(area) };
}

test('여섯 관 모두 연습이 먼저 나오고 접힌 살펴보기가 열린다', () => {
  for (let n = 1; n <= 6; n += 1) {
    const { pg, box } = open(n);
    assert.ok(box().all(e => e.cls.has('mx-question')).length >= 1, `${n}관`);
    const card = box().parent; const peek = card.all(e => e.cls.has('mx-peek-btn'));
    assert.equal(peek.length, 1, `${n}관`);
    peek[0].click();
    const inside = card.all(e => e.cls.has('mx-peek-box'))[0];
    assert.ok(inside.children.length > 1);
    assert.equal(pg.calls.log.length, 0);
  }
});

test('1관: 정육면체를 직육면체에 담으면 틀렸다고 하지 않고, 다음 오답은 바로 풀이, 판 끝에 다시 만난다', () => {
  const p = P.makeProblem('so-cube', seeded(3));
  const { pg, box } = open(1, plain(p)); const before = pg.calls.encourage;
  btns(box(), '직육면체 바구니')[0].click();
  assert.ok(box().textContent.includes('직육면체이기도 해요'));
  assert.deepEqual([pg.calls.encourage - before, pg.calls.log.length, box().all(e => e.cls.has('mx-glow')).length], [0, 0, 0]);
  assert.ok(btns(box(), '직육면체 바구니')[0].disabled);
  btns(box(), '둘 다 아니에요')[0].click();
  assert.equal(box().all(e => e.cls.has('mx-glow')).map(e => e.textContent)[0], '🎲 정육면체 바구니');
  btns(box(), '정육면체 바구니')[0].click();
  assert.ok(box().textContent.includes('🔁 한 번 더!'));
  assert.deepEqual(pg.calls.log.map(x => x[0]), ['wrong', 'hint', 'done']);
  const soft = open(1, plain(p));
  btns(soft.box(), '직육면체 바구니')[0].click(); btns(soft.box(), '정육면체 바구니').find(b => !b.disabled).click();
  assert.ok(soft.box().textContent.includes('🔁 한 번 더!'), '직육면체부터 누르는 것이 요령이 되지 않게');
  assert.deepEqual(soft.pg.calls.log.map(x => x[0]), ['done']);
});

test('누르기 문제: 첫 오답은 힌트만, [도와줘요]에 반짝임, 틀린 문제는 ~2로 다시 나온다', () => {
  const cases = [[4, 'sk-dash', 'cc-hit-edge', 'cc-edge-glow'], [5, 'nb-opp', 'cc-net-cell', 'cc-net-mate'], [6, 'dc-turn', 'cc-net-cell', 'cc-net-mate']];
  for (const [tabNo, kind, hit, glow] of cases) {
    const p = plain(P.makeProblem(kind, seeded(5))); const { pg, box } = open(tabNo, p);
    const holder = () => box().all(e => e.cls.has('mx-question'))[0].parent;
    const spot = key => { const list = holder().all(e => e.cls.has(hit)); if (hit !== 'cc-hit-edge') return list[Number(key)]; return list[viewOf(p.show).edges.findIndex(e => `${e.a}-${e.b}` === key)]; };
    const keys = hit === 'cc-hit-edge' ? allEdges(p.show) : ['0', '1', '2', '3', '4', '5'];
    const wrong = keys.filter(k => k !== p.answerText && Number(k) !== p.show.color);
    // 가짜 화면은 누른 자리를 모르므로 선 자체로 고르게 한다
    spot(wrong[0]).click();
    assert.equal(holder().all(e => e.cls.has(glow)).length, 0, kind);
    assert.ok(holder().textContent.includes(P.tapHint(p)), kind);
    const help = btns(box(), '도와줘요').find(shown);
    help.click();
    assert.equal(holder().all(e => e.cls.has(glow)).length, 1, kind);
    spot(p.answerText).click();
    assert.ok(box().textContent.includes('🔁 한 번 더!'), kind);
    assert.deepEqual(pg.calls.log.map(x => `${x[0]} ${x[1]}`), [`wrong g:cub-${kind}`, `hint g:cub-${kind}`, `done g:cub-${kind}`]);
    const again = box().all(e => e.cls.has('mx-question')).at(-1).parent;
    again.all(e => e.cls.has(hit) && e.on.click)[0].click();
    assert.equal(pg.calls.log.at(-1)[1], `g:cub-${kind}~2`);
  }
});

test('6관: 답하기 전 화면에는 마주 보는 칸 표시가 없고, 접어 보는 그림은 틀린 뒤에만 나온다', () => {
  for (const kind of ['dc-fill', 'dc-turn', 'dc-meet']) {
    const p = plain(P.makeProblem(kind, seeded(9))); const { box } = open(6, p);
    assert.equal(box().all(e => e.cls.has('cc-net-mate')).length + box().all(e => e.cls.has('cc-fold-wrap')).length, 0, kind);
    if (kind === 'dc-turn') continue;
    btns(box(), p.wrongs[0].token).at(-1).click();
    assert.equal(box().all(e => e.cls.has('cc-fold-wrap')).length, 1, kind);
  }
});

test('5관: 풀고 나면 정답 전개도를 접어서 보여 준다', () => {
  for (const kind of ['nt-yes', 'nt-no', 'nt-in', 'nt-out']) {
    const p = plain(P.makeProblem(kind, seeded(4))); const { box } = open(5, p);
    assert.equal(box().all(e => e.cls.has('cc-fold-wrap')).length, 0);
    btns(box(), p.answerText)[0].click();
    assert.equal(box().all(e => e.cls.has('cc-fold-wrap')).length, 1, kind);
  }
});

test('다 쓴 버튼은 정말로 사라지고, 나눈 파일은 600줄 안이다', () => {
  assert.match(read('kids/css/math_cuboid_cube.css'), /\.mx-theme-cuboid \.mx-btn\[hidden\] \{ display: none; \}/);
  for (const f of ['draw', 'nets', 'practice', 'labs-a', 'net']) assert.ok(read(`${JS}cuboid_cube-${f}.js`).split('\n').length <= 600, f);
  for (const f of ['nets', 'practice']) assert.doesNotMatch(read(`${JS}cuboid_cube-${f}.js`), /\bdocument\b|innerHTML/, f);
});
