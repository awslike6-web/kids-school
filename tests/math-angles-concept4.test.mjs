// 4-1 각도 탐험관 시험 (docs/math_3-4_move_spec.md §9): 각 계산, 문제·보기·힌트, 그림이 적힌 각과 맞는지, 한 판의 짜임,
// 실제 화면(각 만들기·그림 누르기·틀린 유형 다시·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/angles_concept.html';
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

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'angles_concept-core', 'angles_concept-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const C = W.AngleCore;
const P = W.AnglePractice;
const ALL = Object.values(P.KINDS).flatMap((k) => [...k]);
const near = (a, b) => Math.abs(a - b) < 1e-6;
const sum = (a) => [...a].reduce((x, y) => x + y, 0);
const num = (t) => { assert.match(t, /^\d+°$/, t); return parseInt(t, 10); };
const total = (t) => sum(t.split(', ').map(num));

test('각의 종류: 0°<예각<90°=직각<둔각<180°, 0°·180°는 이름 없음', () => {
  assert.equal(C.kind(1), 'acute');
  assert.equal(C.kind(89), 'acute');
  assert.equal(C.kind(90), 'right');
  assert.equal(C.kind(91), 'obtuse');
  assert.equal(C.kind(179), 'obtuse');
  assert.equal(C.kind(0), null);
  assert.equal(C.kind(180), null);
});

test('그림 도우미: 부채꼴은 시계 반대 방향, 큰 호 표시, 화면 맞춤은 y를 뒤집고 상자 안에', () => {
  assert.equal(JSON.stringify(C.polar(100, 100, 10, 90)), '[100,90]');
  assert.match(C.wedgePath(0, 0, 10, 0, 90), / 0 0 0 /);
  assert.match(C.wedgePath(0, 0, 10, 0, 270), / 0 1 0 /);
  const f = C.fit([[0, 0], [2, 0], [1, 1]], 300, 200, 20);
  f.forEach((p) => assert.ok(p[0] >= 20 - 1e-9 && p[0] <= 280 + 1e-9 && p[1] >= 20 - 1e-9 && p[1] <= 180 + 1e-9));
  assert.ok(f[2][1] < f[0][1], '위쪽 꼭짓점이 화면 위에');
  assert.equal(C.quadPoints([90, 90, 0, 180], 0.7), null);
});

// 글과 그림 자료만 보고 다시 푼 정답
const opening = (p) => Math.abs(p.show.ray - p.show.base);
const shown = (p) => p.show.labels.filter((t) => /\d/.test(t)).map(num);
const all = (p) => p.show.angles.length === 3 ? 180 : 360;
const rest = (p) => all(p) - sum(shown(p)) - 90 * p.show.rights.filter(Boolean).length;
const ANSWER = {
  read: opening, five: opening, between: opening, guess: (p) => p.show.deg,
  add: (p) => sum(p.question.match(/\d+/g).map(Number)), sub: (p) => { const [a, b] = p.question.match(/\d+/g).map(Number); return a - b; },
  tri: rest, triTwo: rest, quad: rest, quadTwo: rest, corner: rest,
  line: (p) => 180 - sum(shown(p)), triOut: (p) => 180 - rest(p), quadOut: (p) => 180 - rest(p)
};

function checkHints(p, tag) {
  const hints = P.hintsOf(p);
  for (const x of p.wrongs) {
    const h = hints[x.mistake];
    assert.ok(h && h.length <= 26, `${tag} ${x.mistake} ${h}`);
    assert.ok(!W.MathDrill.tells(h, p.answerText), `${tag} 힌트 「${h}」`);
  }
}
function checkWords(p, tag) {
  const text = [p.question, p.explain, p.answerText, ...(p.wrongs || []).map((w) => w.token)].join(' | ');
  assert.doesNotMatch(text, /\d5이라|\d0라서|평각|undefined|NaN|-\d|\(이\)|\d번째 보기/, `${tag} ${text}`);
}
// 그린 꼭짓점에서 잰 각이 적힌 각과 같고, 글자가 그 각에 붙어 있다
function checkShape(p, tag) {
  const s = p.show; if (!s || s.type !== 'shape') return;
  assert.equal(sum(s.angles), all(p), tag);
  s.angles.forEach((a, k) => {
    assert.ok(near(C.measure(s.pts, k), a), `${tag} ${s.angles} @${k}`);
    if (/\d/.test(s.labels[k])) assert.equal(num(s.labels[k]), a, tag);
    if (s.rights[k]) { assert.equal(a, 90); assert.equal(s.labels[k], '', '직각에는 수를 적지 않는다'); }
    assert.ok(a >= (s.angles.length === 3 ? 30 : 50) && a <= 130, `${tag} ${a}`);
  });
  assert.ok(s.ext <= 1); if (s.ext >= 0) { assert.equal(s.labels[s.ext], ''); assert.equal(s.pts[0][1], s.pts[1][1], '늘인 변은 밑변'); }
}

const FIRST = { read: 'other', five: 'other', between: 'end', guess: 'side', sub: 'borrow', triOut: 'inside', quadOut: 'inside' };
for (const kind of Object.keys(ANSWER)) {
  test(`${kind}: 정답이 글과 그림으로 다시 푼 값이고, 보기가 모두 다르고, 정답 자리가 고르고, 첫 힌트가 답을 말하지 않는다`, () => {
    const rng = seeded(kind.length * 37 + kind.charCodeAt(0)); const pos = [0, 0, 0]; const seen = new Set(); let first = 0;
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const tag = `${kind} 「${p.question}」 ${p.answerText} / ${p.wrongs.map((w) => w.token)}`;
      const a = num(p.answerText); const w = p.wrongs.map((x) => num(x.token));
      assert.equal(a, ANSWER[kind](p), tag); assert.ok(p.explain.includes(p.answerText), tag);
      assert.equal(new Set([a, ...w]).size, 3, tag); assert.ok([a, ...w].every((v) => v >= 10 && v % 5 === 0 && v <= (/Two/.test(kind) ? 340 : 180)), tag);
      pos[w.filter((v) => v < a).length] += 1;
      if (p.wrongs.some((x) => x.mistake === FIRST[kind])) first += 1;
      checkHints(p, tag); checkWords(p, tag); checkShape(p, tag); seen.add(JSON.stringify(p.show || '') + p.question);
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `정답 자리 ${pos}`);
    if (FIRST[kind]) assert.ok(first / N > 0.55, `${FIRST[kind]} ${first}`);
    assert.ok(seen.size >= 20, `${seen.size}가지`);
  });
}

test('각도기 읽기: 10° 단위와 5° 단위가 나뉘고, 밑금이 양쪽으로 나오고, 도움 그림은 읽을 줄만 남긴다', () => {
  const rng = seeded(61);
  for (const kind of ['read', 'five']) {
    const sides = { 0: 0, 180: 0 };
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); assert.equal(num(p.answerText) % 10, kind === 'read' ? 0 : 5); sides[p.show.base] += 1;
      assert.equal(p.pic.scale, p.show.base ? 'out' : 'in'); assert.ok(p.explain.includes(p.show.base ? '바깥쪽' : '안쪽'));
    }
    assert.ok(sides[0] > N * 0.4 && sides[180] > N * 0.4);
  }
  for (let i = 0; i < N; i += 1) { const { show } = P.makeProblem('between', rng); assert.ok(show.base >= 20 && show.ray <= 160, '두 변 모두 0°가 아닌 곳'); }
});

test('wide·place: 답이 하나뿐이고, 답의 변이 가장 길지 않고, 어긋난 각도기는 눈에 띄게 어긋난다', () => {
  const rng = seeded(62); const at = [0, 0, 0];
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('wide', rng); const up = p.question.includes('크게'); const right = p.figs.find((f) => f.key === p.answerText); const others = p.figs.filter((f) => f !== right);
    assert.ok(others.every((f) => (up ? right.deg - f.deg : f.deg - right.deg) >= 25 && right.arm < f.arm + 7)); assert.ok(right.arm < Math.max(...others.map((f) => f.arm)));
    assert.equal(new Set(p.figs.map((f) => f.key)).size, 3); assert.ok(p.figs.every((f) => f.deg < 180)); at[p.figs.indexOf(right)] += 1; checkWords(p, 'wide');
    const q = P.makeProblem('place', rng); const ok = q.figs.filter((f) => f.dx === 0 && f.tilt === 0); assert.deepEqual([...ok].map((f) => f.key), [q.answerText]);
    q.figs.filter((f) => f !== ok[0]).forEach((f) => assert.ok(Math.abs(f.dx) >= 0.25 || Math.abs(f.tilt) >= 20));
    for (const f of [...p.figs, ...q.figs]) if (f.key !== p.answerText) assert.ok(P.tapHint(f.key).length <= 26);
  }
  assert.ok(Math.min(...at) > N * 0.25, String(at));
});

test('make: 5° 단위이고 시작 자리가 정답에서 멀며, 힌트는 반대 눈금·덜·더에 따라 다르다', () => {
  const rng = seeded(63); const starts = new Set();
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('make', rng); starts.add(p.start); checkWords(p, 'make'); assert.ok(p.target % 5 === 0 && p.target >= 25 && p.target <= 155 && p.target !== 90); assert.ok(Math.abs(p.start - p.target) >= 30 && p.start !== 180 - p.target);
    for (let got = 5; got <= 175; got += 5) if (got !== p.target) { const h = P.submitHint(p, got); assert.ok(h.length <= 26 && !W.MathDrill.tells(h, p.answerText)); assert.match(h, got === 180 - p.target ? /0°부터/ : got < p.target ? /벌려/ : /좁혀/); }
  }
  assert.ok(starts.size > 15);
});

test('name·clock·guess: 직각이 아니면 눈으로 가를 만큼 떨어져 있고, 이름이 그 각과 맞는다', () => {
  const rng = seeded(64); const names = {};
  for (let i = 0; i < N; i += 1) {
    const n = P.makeProblem('name', rng); const k = P.makeProblem('clock', rng); const g = P.makeProblem('guess', rng);
    assert.ok(n.show.deg === 90 || Math.abs(n.show.deg - 90) >= 15); assert.equal(n.answerText, C.KIND_NAMES[C.kind(n.show.deg)]);
    const h = k.show.hour; assert.ok(h >= 1 && h <= 11 && h !== 6); assert.equal(k.answerText, C.KIND_NAMES[C.kind(Math.min(h, 12 - h) * 30)]);
    for (const p of [n, k]) { assert.deepEqual([...p.order], ['예각', '직각', '둔각']); checkHints(p, p.kind); checkWords(p, p.kind); names[p.answerText] = (names[p.answerText] || 0) + 1; }
    const v = [g.answerText, ...g.wrongs.map((x) => x.token)].map(num).sort((a, b) => a - b); assert.ok(v[1] - v[0] >= 30 && v[2] - v[1] >= 30, String(v)); assert.ok(g.show.deg < 80 || g.show.deg > 100);
  }
  assert.ok(Object.values(names).every((x) => x > N * 0.25), JSON.stringify(names));
});

test('triCan·quadCan: 합이 맞는 묶음이 하나뿐이고, 정답의 합이 가운데로 몰리지 않는다', () => {
  for (const [kind, goal, len] of [['triCan', 180, 3], ['quadCan', 360, 4]]) {
    const rng = seeded(goal); const pos = [0, 0, 0];
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const sets = [p.answerText, ...p.wrongs.map((w) => w.token)]; assert.equal(total(p.answerText), goal); assert.ok(p.wrongs.every((w) => total(w.token) !== goal)); assert.ok(sets.every((t) => t.split(', ').length === len)); assert.equal(p.column, true);
      assert.equal(new Set(sets).size, 3); pos[p.wrongs.filter((w) => total(w.token) < goal).length] += 1; checkHints(p, kind); checkWords(p, kind);
    }
    assert.ok(Math.min(...pos) / N > 0.15 && Math.max(...pos) / N < 0.5, String(pos));
  }
});

test('한 판: 5·5·4·4문제이고 스물한 유형이 모두 나온다', () => {
  const rng = seeded(65); const kinds = new Set();
  for (let i = 0; i < 100; i += 1) { const r = [1, 2, 3, 4].map((l) => P.makeRound(l, rng).map((p) => p.kind)); r.flat().forEach((k) => kinds.add(k)); assert.deepEqual(r.map((x) => x.length), [5, 5, 4, 4]); }
  assert.equal(kinds.size, 21); assert.equal(ALL.length, 21);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
function open(lab, kinds) {
  const pg = unitPage('angles_concept'); const Q = pg.win.AnglePractice; pg.asks = [];
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); const box = ask(ui, o); pg.last = box; return box; };
  const make = Q.makeRound; Q.makeRound = (l) => { pg.round = kinds ? kinds.map((k) => Q.makeProblem(k)) : make(l); return pg.round; };
  pg.box = pg.open(lab); return pg;
}
const choice = (box, t) => box.all((e) => e.tag === 'button' && !e.disabled && e.textContent === t).at(-1);
const answer = (pg) => choice(pg.last, pg.asks.at(-1).answer).click();
const figs = (box) => box.all((e) => e.tag === 'button' && e.cls.has('ac-fig'));
const goals = (box) => box.all((e) => e.cls.has('ac-goal')).length;
const round = (box) => box.querySelector('.mx-drill-round');
function turnTo(pg, from, to) { for (let v = from; v !== to; v += v < to ? 5 : -5) live(pg.box, v < to ? '조금 벌리기' : '조금 좁히기').click(); }
function solveNow(pg, p) {
  if (p.figs) return figs(pg.box).filter((b) => b.dataset.key === p.answerText).at(-1).click();
  if (p.kind === 'make') { turnTo(pg, p.start, p.target); return live(pg.box, '다 만들었어요').click(); }
  return answer(pg);
}

test('네 관 모두 연습이 먼저이고 접힌 살펴보기가 있으며, 첫 판을 끝내면 한 판 더가 나온다', () => {
  [5, 5, 4, 4].forEach((count, lab) => {
    const pg = open(lab); assert.equal(pg.box.querySelector('.mx-peek').children.length, 1, '접혀 있음'); assert.equal(pg.round.length, count);
    for (const p of [...pg.round]) solveNow(pg, p);
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`); assert.deepEqual([...new Set(pg.calls.log.map((x) => x[0]))], ['done']);
  });
});

test('각 만들기: 지금 몇 도인지 글로 알려 주지 않고, 내야 넘어가고, 두 번째 틀리면 점선이 나오고, 판 끝에 다시 나온다', () => {
  const pg = open(1, ['make', 'guess']); const p = pg.round[0]; const L = look(pg.box); const send = () => live(pg.box, '다 만들었어요');
  send().click(); assert.match(L.hint(), /움직여/); assert.deepEqual(pg.calls.log, [], '움직이기 전에는 세지 않는다');
  const far = p.target < 90 ? p.target + 20 : p.target - 20; turnTo(pg, p.start, far);
  const said = round(pg.box).all((e) => e.tag === 'p' || e.tag === 'button' || e.cls.has('mx-hint')).map((e) => e.textContent).join(' '); assert.ok(!said.includes(`${far}°`), said);
  send().click(); assert.match(L.hint(), far > p.target ? /좁혀/ : /벌려/); assert.ok(!L.hint().includes(String(far))); assert.equal(goals(pg.box), 0);
  send().click(); assert.equal(goals(pg.box), 0, '고치지 않고 또 내면 세지 않는다');
  const near5 = far > p.target ? far - 5 : far + 5; turnTo(pg, far, near5); send().click(); assert.equal(goals(pg.box), 1);
  turnTo(pg, near5, p.target); assert.equal(pg.asks.length, 0, '맞게 벌려도 내야 넘어간다'); send().click(); assert.equal(pg.asks.length, 1); answer(pg);
  assert.ok(send() && pg.box.textContent.includes('한 번 더'), '판 끝에 각 만들기가 다시');
  assert.deepEqual(pg.calls.log.filter((x) => x[1] === 'g:ang4-make').map((x) => x[0]), ['wrong', 'wrong', 'hint', 'done']);
});

test('그림 누르기: 첫 오답에는 힌트만, 둘째에는 정답이 반짝인다', () => {
  for (const kind of ['wide', 'place']) {
    const pg = open(0, [kind]); const p = pg.round[0]; const wrong = figs(pg.box).map((b) => b.dataset.key).filter((k) => k !== p.answerText);
    const by = (k) => figs(pg.box).find((b) => b.dataset.key === k); const glow = () => figs(pg.box).filter((b) => b.cls.has('mx-glow')).map((b) => b.dataset.key);
    by(wrong[0]).click(); assert.ok(look(pg.box).hint().includes(P.tapHint(wrong[0]))); assert.deepEqual(glow(), []); by(wrong[1]).click(); assert.deepEqual(glow(), [p.answerText]);
    by(p.answerText).click(); assert.ok(by(p.answerText).cls.has('is-right'));
  }
});

test('도움 그림: 처음에는 없고 틀리면 펴지며, 물은 각을 글로 말하지 않는다', () => {
  for (const [lab, kind] of [[0, 'read'], [0, 'five'], [0, 'between'], [1, 'name'], [1, 'clock'], [1, 'guess'], [1, 'add'], [1, 'sub'], [2, 'tri'], [2, 'triTwo'], [2, 'triOut'], [3, 'quad'], [3, 'quadTwo'], [3, 'corner'], [3, 'quadOut']]) {
    const pg = open(lab, [kind]); const pic = pg.box.querySelector('.mx-later-pic'); const o = pg.asks[0]; assert.equal(pic.children.length, 0, kind); choice(pg.last, o.wrongs[0].token).click(); assert.equal(pic.children.length, 1, kind);
    const texts = pic.all((e) => e.tag === 'text').map((e) => e.textContent); if (lab > 1 || kind === 'sub') assert.ok(!texts.includes(o.answer) || pg.round[0].show.labels.includes(o.answer), `${kind} ${texts} ${o.answer}`);
    if (kind === 'add') assert.ok(!texts.includes(o.answer)); if (['name', 'clock', 'guess'].includes(kind)) assert.equal(pic.all((e) => e.cls.has('ac-goal')).length, 1);
  }
});

test('살펴보기: 네 관 모두 갖고 놀던 그림을 치우고 문제 하나를 묻고, 틀려도 연습에 적히지 않는다', () => {
  for (let lab = 0; lab < 4; lab += 1) {
    const pg = open(lab); const wrap = pg.box.querySelector('.mx-peek'); wrap.children[0].click(); const inner = wrap.children[1];
    if (lab < 2) { const s = inner.querySelector('.ac-slider'); s.value = '90'; s.on.input(); assert.ok(inner.querySelector('.ac-show').textContent.includes('90°')); }
    if (lab === 0) live(inner, '밑금 왼쪽').click(); if (lab > 1) { live(inner, '모퉁이 모으기').click(); assert.ok(inner.all((e) => e.cls.has('ac-gathered')).length >= 3); } if (lab === 3) { live(inner, '대각선 긋기').click(); assert.equal(inner.all((e) => e.cls.has('ac-diagonal')).length, 1); }
    live(inner, '한 문제 풀기').click(); assert.equal(inner.querySelector('.ac-slider') || null, null); assert.equal(inner.all((e) => e.tag === 'svg').length, 1, '그림은 문제의 것 하나');
    const box = inner.all((e) => e.cls.has('mx-choice')); assert.equal(box.length, 3); box.forEach((b) => { if (!live(inner, '다른 수로') && !b.disabled) b.click(); });
    live(inner, '다른 수로').click(); assert.ok(live(inner, '한 문제 풀기')); assert.deepEqual(pg.calls.log, []);
  }
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'angles_concept-core', 'angles_concept-practice', 'angles_concept-draw', 'angles_concept-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'angles_concept');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_angles_concept.css'], 'angles_concept');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'angles_concept');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /<span id="mxTotal">4<\/span>/, '관 수 표시');
  for (const f of [...js.filter((j) => j.startsWith('angles')).map((j) => `${JS}${j}.js`), 'kids/css/math_angles_concept.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="angles_concept.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 관 4개·퀴즈 학년 단원, innerHTML·기계음·UTC 날짜 없음', () => {
  const src = read(`${JS}angles_concept-labs.js`);
  assert.match(src, /key: 'angles4'/);
  assert.match(src, /labs: \[tab1, tab2, tab3, tab4\]/);
  for (const t of ['1관 각도기 읽기', '2관 각 만들기', '3관 삼각형 세 각', '4관 사각형 네 각']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(src.includes("grade: '4-1'") && src.includes("unit: '2. 각도'"));
  assert.ok(read('kids/css/math_angles_concept.css').includes('.mx-theme-angles4 .mx-btn[hidden] { display: none; }'));
  for (const f of ['labs', 'practice', 'draw', 'core']) {
    const s = read(`${JS}angles_concept-${f}.js`);
    assert.doesNotMatch(s, /innerHTML|speechSynthesis|toISOString|toLocaleString/);
    assert.doesNotMatch(s, /평각/, '평각은 중학교 말이라 쓰지 않음');
  }
});

test('내고 확인하는 틀은 공용 한 벌만 쓴다', () => {
  assert.match(read(`${JS}math_practice-tab.js`), /function submitStep\(/);
  for (const f of ['angles_concept', 'fractions_decimals']) assert.doesNotMatch(read(`${JS}${f}-labs.js`), /function submitStep\(/);
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·보기 번호 표현 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_4-1_2.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '4-1');
  assert.equal(d.unit, '2. 각도');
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
    assert.doesNotMatch(`${it.question} ${it.explanation}`, /평각/);
    assert.match(it.usage, /^4-1 2단원 · /);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
