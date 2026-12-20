// 3-1 분수와 소수 첫걸음 탐험관 시험 (docs/math_3-4_move_spec.md §8): 소수·분수 글자, 문제·보기·힌트, 한 판의 짜임,
// 실제 화면(칠하기·맞추기·그림 누르기·틀린 유형 다시·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/fractions_decimals.html';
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

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'fractions_decimals-core', 'fractions_decimals-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const C = W.FracDec3Core;
const P = W.FracDec3Practice;
const ALL = Object.values(P.KINDS).flatMap(k => [...k]);

// 글 → [분자, 분모] (화면 코드와 따로 계산). 소수는 0.1 단위, 길이는 mm로
const tenths = t => { assert.match(t, /^\d+(\.[1-9])?$/, t); const [a, b = '0'] = t.split('.'); return a * 10 + Number(b); };
function size(text) {
  let m = /^(\d+)\/(\d+)$/.exec(text); if (m) return [Number(m[1]), Number(m[2])];
  if ((m = /^(\d+) cm (\d) mm$/.exec(text))) return [m[1] * 10 + Number(m[2]), 10];
  if ((m = /^(\d+) mm$/.exec(text))) return [Number(m[1]), 10];
  return [tenths(text.replace(/ cm$/, '')), 10];
}
const cmp = (a, b) => Math.sign(a[0] * b[1] - b[0] * a[1]);
const same = (a, b, msg) => assert.equal(cmp(size(a), size(b)), 0, msg || `${a} ≠ ${b}`);
const sum = a => a.reduce((x, y) => x + y, 0);

test('소수·분수 글자: 0.1 단위 정수로 만든다 (1은 1.0이 아니라 1)', () => {
  assert.deepEqual([1, 7, 10, 14, 20].map(t => C.decimalText(t)), ['0.1', '0.7', '1', '1.4', '2']);
  assert.deepEqual([1, 7, 10, 14, 23, 20].map(t => C.tenthsToken(t)), ['1/10', '7/10', '10/10', '1과 4/10', '2와 3/10', '20/10']);
  assert.throws(() => C.decimalText(-1)); assert.throws(() => C.tenthsToken(0));
});

// 글과 그림 자료만 보고 다시 푼 정답
const inAll = q => [...q.matchAll(/(\d+)조각/g)].map(m => Number(m[1]));
const ANSWER = {
  read: p => `${p.show.on.length}/${p.show.d}`,
  rest: p => `${p.show.d - p.show.on.length}/${p.show.d}`,
  eat: p => { const [d, n] = inAll(p.question); return `${d - n}/${d}`; },
  count: p => { let m = /^1\/(\d+)[이가] (\d+)개인 수는/.exec(p.question); if (m) return `${m[2]}/${m[1]}`; m = /^(\d+)\/(\d+)[은는] 1\/(\d+)[이가] 몇 개/.exec(p.question); assert.equal(m[2], m[3]); return m[1]; },
  dec: p => { let m = /^(\d)\/10[을를] 소수로/.exec(p.question); if (m) return `0.${m[1]}`; m = /^0\.(\d)[을를] 분수로/.exec(p.question); return `${m[1]}/10`; },
  tenth: p => { let m = /^0\.1이 (\d+)개인/.exec(p.question); if (m) return C.decimalText(Number(m[1])); m = /^([\d.]+)[은는] 0\.1이 몇 개/.exec(p.question); return String(tenths(m[1])); },
  and: p => { const m = /^(\d)[와과] 0\.(\d)만큼/.exec(p.question); return `${m[1]}.${m[2]}`; },
  bar: p => C.decimalText(p.show.len),
  cm: p => { const t = /^(.+)는 몇 cm/.exec(p.question)[1]; const [v] = size(/cm/.test(t) ? t : t); return `${C.decimalText(v)} cm`; },
  mm: p => `${size(/^(.+)는 몇 mm/.exec(p.question)[1])[0]} mm`
};

function checkHints(p, tag) {
  const hints = P.hintsOf(p);
  for (const x of p.wrongs) {
    const h = hints[x.mistake];
    assert.ok(h && h.length <= 26, `${tag} ${x.mistake}`);
    assert.ok(!W.MathDrill.tells(h, p.answerText), `${tag} 힌트 「${h}」`);
  }
}
// 배우지 않은 것: 소수 둘째 자리, 1.0, 이름들
function checkWords(p, tag) {
  const all = [p.question, p.explain, p.answerText, ...(p.wrongs || []).map(w => w.token)].join(' | ');
  assert.doesNotMatch(all, /\d\.\d\d|\d\.0|진분수|가분수|대분수|\(이\)|undefined|NaN|[{}]|\d분의/, `${tag} ${all}`);
  assert.doesNotMatch(p.explain, /\d번째 보기|\d번은/);
}

const FIRST = { rest: 'other', eat: 'other', and: 'swap', cm: 'unit' };
for (const kind of Object.keys(ANSWER)) {
  test(`${kind}: 정답이 글과 그림으로 다시 푼 값이고, 보기 셋의 크기가 다르고, 정답 자리가 고르고, 첫 힌트가 답을 말하지 않는다`, () => {
    const rng = seeded(kind.length * 31 + kind.charCodeAt(1)); const pos = [0, 0, 0]; const seen = new Set(); let first = 0;
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const tag = `${kind} 「${p.question}」 ${p.answerText} / ${p.wrongs.map(w => w.token)}`;
      assert.equal(p.kind, kind); assert.equal(p.answerText, ANSWER[kind](p), tag); assert.ok(p.explain.includes(p.answerText), tag);
      const a = size(p.answerText); const w = p.wrongs.map(x => size(x.token));
      assert.ok(w.length === 2 && cmp(a, w[0]) && cmp(a, w[1]) && cmp(w[0], w[1]), tag); assert.ok(w.every(x => x[0] > 0), tag);
      pos[w.filter(x => cmp(x, a) < 0).length] += 1;
      if (p.wrongs.some(x => x.mistake === FIRST[kind])) first += 1;
      checkHints(p, tag); checkWords(p, tag); seen.add(JSON.stringify(p.show || '') + p.question);
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `정답 자리 ${pos}`);
    if (FIRST[kind]) assert.ok(first / N > 0.4, `${FIRST[kind]} ${first}`);
    assert.ok(seen.size >= (kind === 'dec' ? 14 : 30), `${seen.size}가지`);
  });
}

test('equal: 맞는 그림만 똑같이 나뉘고 n/d이며, 똑같지 않은 그림은 눈에 띄게 다르다', () => {
  const rng = seeded(51); const at = [0, 0, 0];
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('equal', rng); const [, n, d] = /^(\d)\/(\d)만큼/.exec(p.question).map(Number); checkWords(p, 'equal');
    const ok = p.figs.filter(f => new Set(f.sizes).size === 1 && f.on.length * d === n * f.sizes.length);
    assert.deepEqual([...ok].map(f => f.key), [p.answerText]); at[p.figs.indexOf(ok[0])] += 1; assert.equal(new Set(p.figs.map(f => f.form)).size, 1);
    const bad = p.figs.find(f => f.key === '똑같지 않은 그림'); assert.ok(Math.max(...bad.sizes) > 2 * Math.min(...bad.sizes)); assert.equal(bad.on.length, n);
    assert.ok(Math.abs(sum(bad.on.map(k => bad.sizes[k])) / sum([...bad.sizes]) - n / d) > 0.06, '우연히 같은 크기가 되지 않는다');
    for (const f of p.figs) if (f.key !== p.answerText) assert.ok(P.tapHint(f.key).length <= 26);
  }
  assert.ok(Math.min(...at) > N * 0.25, String(at));
});

test('paint·mark: 목표가 범위 안이고, 힌트는 덜·더·반대쪽에 따라 다르며 답을 말하지 않는다', () => {
  const rng = seeded(52); const marks = new Set();
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('paint', rng); assert.equal(p.question, `${p.target}/${p.d}만큼 칠해 봐요`); assert.ok(p.target > 0 && p.target < p.d && p.d <= (p.form === 'pie' ? 8 : 6));
    const m = P.makeProblem('mark', rng); assert.ok(m.target >= 2 && m.target <= 19 && m.target !== 10); marks.add(m.target); checkWords(m, 'mark'); checkWords(p, 'paint');
    const ask = /막대를 (.+?)(개인 수)?만큼/.exec(m.question)[1]; assert.equal(/^0\.1이 /.test(ask) ? Number(ask.slice(5)) : size(ask)[0], m.target, m.question);
    for (const [q, max] of [[p, p.d], [m, 20]]) for (let got = 1; got <= max; got += 1) if (got !== q.target) { const h = P.submitHint(q, got); assert.ok(h.length <= 26 && !W.MathDrill.tells(h, q.answerText), h); }
  }
  assert.ok(marks.size >= 16);
  const p = { kind: 'paint', d: 8, target: 3 }; assert.match(P.submitHint(p, 5), /바꿔/); assert.match(P.submitHint(p, 2), /남았어요/); assert.match(P.submitHint(p, 7), /많이/);
  assert.match(P.submitHint({ kind: 'mark', target: 3 }, 13), /1보다/);
});

test('unit·same·big·long: 정답이 정말 가장 크거나 작고, 어림짐작으로는 다 맞지 않는다', () => {
  for (const kind of ['unit', 'same', 'big', 'long']) {
    const rng = seeded(kind.length + kind.charCodeAt(0)); let big = 0; let trick = 0;
    for (let i = 0; i < 1000; i += 1) {
      const p = P.makeProblem(kind, rng); const texts = [p.answerText, ...p.wrongs.map(w => w.token)]; const v = texts.map(size); const up = /큰|긴/.test(p.question); if (up) big += 1;
      assert.ok(v.slice(1).every(x => cmp(v[0], x) === (up ? 1 : -1)), `${p.question} ${texts}`); assert.ok(cmp(v[1], v[2]));
      checkHints(p, texts.join()); checkWords(p, kind); assert.ok(p.explain.includes(p.answerText));
      if (kind === 'unit') assert.ok(v.every(x => x[0] === 1)); if (kind === 'same') assert.equal(new Set(v.map(x => x[1])).size, 1);
      if (kind === 'long') assert.deepEqual(texts.map(t => (/cm \d/.test(t) ? 'c' : / mm$/.test(t) ? 'b' : 'a')).sort(), ['a', 'b', 'c'], '세 꼴이 하나씩');
      const raw = kind === 'big' ? v.map(x => x[0] % 10) : kind === 'long' ? texts.map(parseFloat) : null;
      if (raw && raw[0] === Math[up ? 'max' : 'min'](...raw) && raw.filter(x => x === raw[0]).length === 1) trick += 1;
    }
    assert.ok(big > 400 && big < 600); assert.ok(trick < (kind === 'big' ? 450 : 600), `${kind} ${trick}`);
  }
});

test('gap: 1부터 12까지 다 넣어 보면 정답이 들어갈 수 있는 끝 수다', () => {
  const rng = seeded(53); const pos = [0, 0, 0]; const ops = new Set();
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('gap', rng); const { left, op, right } = p.show; const fill = x => (x === '□' ? null : x); const up = p.question.includes('큰');
    const ok = [...Array(12).keys()].map(k => k + 1).filter(k => (op === '<' ? -1 : 1) === cmp([fill(left.n) ?? k, fill(left.d) ?? k], [right.n, right.d]));
    assert.equal(Number(p.answerText), Math[up ? 'max' : 'min'](...ok), JSON.stringify(p.show)); if (left.n === '□' && !up) assert.ok(p.answerText < left.d);
    p.wrongs.forEach(w => assert.equal(w.mistake === 'more', ok.includes(Number(w.token)), JSON.stringify(p))); ops.add((left.n === '□' ? 'n' : 'd') + op);
    pos[p.wrongs.filter(w => Number(w.token) < Number(p.answerText)).length] += 1; checkHints(p, JSON.stringify(p.show)); checkWords(p, 'gap');
  }
  assert.equal(ops.size, 4); assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, String(pos));
});

test('한 판: 4·4·5·4문제, 1관은 남은 쪽을 묻는 문제가 하나, 2관은 차례가 섞인다', () => {
  const rng = seeded(54); const kinds = new Set(); const orders = new Set();
  for (let i = 0; i < 200; i += 1) {
    const r = [1, 2, 3, 4].map(l => P.makeRound(l, rng).map(p => p.kind)); r.flat().forEach(k => kinds.add(k)); assert.deepEqual(r.map(x => x.length), [4, 4, 5, 4]);
    assert.ok(['rest', 'eat'].includes(r[0][3])); assert.deepEqual([...r[1]].sort(), ['count', 'gap', 'same', 'unit']); orders.add(r[1].join());
  }
  assert.equal(kinds.size, 18); assert.equal(ALL.length, 18); assert.ok(orders.size > 15);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
function open(lab, kinds) {
  const pg = unitPage('fractions_decimals'); const Q = pg.win.FracDec3Practice; pg.asks = []; pg.round = null;
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); const box = ask(ui, o); pg.last = box; return box; };
  const make = Q.makeRound; Q.makeRound = l => { pg.round = kinds ? kinds.map(k => Q.makeProblem(k)) : make(l); return pg.round; };
  pg.box = pg.open(lab); return pg;
}
// 세로 분수는 화면에서 분자·분모가 따로라 글자만 이어 견준다
const bare = t => t.replace(/[/\s]/g, '');
const choice = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && bare(e.textContent) === bare(t)).at(-1);
const answer = pg => choice(pg.last, pg.asks.at(-1).answer).click();
const pieces = box => box.all(e => e.cls.has('is-tap'));
const figs = box => box.all(e => e.tag === 'button' && e.cls.has('fd-fig'));
const peekOf = pg => { const wrap = pg.box.querySelector('.mx-peek'); assert.equal(wrap.children.length, 1, '접혀 있음'); wrap.children[0].click(); return wrap.children[1]; };
function solveNow(pg, p) {
  if (p.kind === 'equal') return figs(pg.box).find(b => b.dataset.key === p.answerText).click();
  if (p.kind === 'paint') { for (let i = 0; i < p.target; i += 1) pieces(pg.box)[i].click(); return live(pg.box, '다 칠했어요').click(); }
  if (p.kind === 'mark') { for (let i = 0; i < p.target; i += 1) live(pg.box, '➕ 0.1').click(); return live(pg.box, '다 맞췄어요').click(); }
  return answer(pg);
}

test('네 관 모두 연습이 먼저이고 접힌 살펴보기가 있으며, 첫 판을 끝내면 한 판 더가 나온다', () => {
  [4, 4, 5, 4].forEach((all, lab) => {
    const pg = open(lab); assert.ok(pg.box.querySelector('.mx-peek')); assert.equal(pg.round.length, all);
    for (const p of [...pg.round]) solveNow(pg, p);
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`);
    assert.deepEqual([...new Set(pg.calls.log.map(x => x[0]))], ['done']);
  });
});

test('칠하기: 맞게 칠해도 내기 전에는 넘어가지 않고, 두 번째 틀리면 칠할 만큼 반짝이며, 판 끝에 다시 나온다', () => {
  const pg = open(0, ['paint', 'read']); const p = pg.round[0]; const L = look(pg.box); const before = pg.box.textContent; const glow = () => pg.box.all(e => e.cls.has('is-glow')).length;
  live(pg.box, '다 칠했어요').click(); assert.match(L.hint(), /조각을 눌러서/); assert.deepEqual(pg.calls.log, []);
  for (let i = 0; i < p.d; i += 1) pieces(pg.box)[i].click(); assert.equal(pg.box.textContent.replace(L.hint(), ''), before.replace(L.hint(), ''), '지금 몇 조각인지 글로 보이지 않는다');
  live(pg.box, '다 칠했어요').click(); assert.ok(L.hint().length > 5 && L.help()); assert.equal(glow(), 0);
  live(pg.box, '다 칠했어요').click(); assert.equal(glow(), 0, '고치지 않고 또 내면 세지 않는다');
  pieces(pg.box)[p.d - 1].click(); if (p.target === p.d - 1) pieces(pg.box)[0].click();
  live(pg.box, '다 칠했어요').click(); assert.equal(glow(), p.target);
  const on = () => pieces(pg.box).map((e, i) => (e.cls.has('is-on') ? i : -1)).filter(i => i >= 0); const want = pieces(pg.box).map((e, i) => (e.cls.has('is-glow') ? i : -1)).filter(i => i >= 0);
  for (let i = 0; i < p.d; i += 1) if (on().includes(i) !== want.includes(i)) pieces(pg.box)[i].click();
  assert.equal(pg.asks.length, 0, '내야 넘어간다'); live(pg.box, '다 칠했어요').click(); assert.equal(pg.asks.length, 1); answer(pg);
  assert.ok(pieces(pg.box).length > 0 && pg.box.textContent.includes('한 번 더'), '판 끝에 칠하기가 다시');
  assert.deepEqual([...new Set(pg.calls.log.map(x => x[1]))], ['g:fd3-paint', 'g:fd3-read']);
  assert.deepEqual(pg.calls.log.filter(x => x[1] === 'g:fd3-paint').map(x => x[0]), ['wrong', 'wrong', 'hint', 'done']);
});

test('맞추기: 지금 값을 글로 알려 주지 않고, 도와줘요를 누르면 점선이 나온다', () => {
  const pg = open(2, ['mark']); const p = pg.round[0]; const goal = () => pg.box.all(e => e.cls.has('fd-goal')).length;
  live(pg.box, '➕ 0.1').click(); assert.doesNotMatch(pg.box.querySelector('.mx-drill-round').textContent.replace(p.question, ''), /\d칸|0\.1 *=|1\/10/);
  live(pg.box, '다 맞췄어요').click(); assert.equal(goal(), 0); look(pg.box).help().click(); assert.equal(goal(), 1);
  for (let i = 1; i < p.target; i += 1) live(pg.box, '➕ 0.1').click(); live(pg.box, '다 맞췄어요').click(); assert.deepEqual(pg.calls.log.map(x => x[0]), ['wrong', 'hint', 'done']);
});

test('그림 누르기: 첫 오답에는 힌트만, 둘째에는 정답이 반짝인다', () => {
  const pg = open(0, ['equal']); const p = pg.round[0]; const wrong = figs(pg.box).map(b => b.dataset.key).filter(k => k !== p.answerText);
  const by = k => figs(pg.box).find(b => b.dataset.key === k); const glow = () => figs(pg.box).filter(b => b.cls.has('mx-glow')).map(b => b.dataset.key);
  by(wrong[0]).click(); assert.ok(look(pg.box).hint().includes(P.tapHint(wrong[0]))); assert.deepEqual(glow(), []); by(wrong[1]).click(); assert.deepEqual(glow(), [p.answerText]);
  by(p.answerText).click(); assert.ok(by(p.answerText).cls.has('is-right'));
});

test('도움 그림: 처음에는 없고, 개수나 답을 글로 말하지 않는다', () => {
  for (const [lab, kind] of [[0, 'eat'], [1, 'count'], [1, 'unit'], [1, 'same'], [1, 'gap'], [2, 'dec'], [2, 'tenth'], [2, 'and'], [2, 'big'], [3, 'cm'], [3, 'mm']]) {
    const pg = open(lab, [kind]); const pic = () => pg.box.querySelector('.mx-later-pic'); const o = pg.asks[0]; const p = pg.round[0]; assert.equal(pic().children.length, 0, kind); choice(pg.last, o.wrongs[0].token).click(); assert.equal(pic().children.length, 1, kind);
    if (['eat', 'count', 'dec', 'tenth'].includes(kind)) assert.equal(pic().textContent, '', kind);
    if (kind === 'tenth') assert.equal(pic().all(e => e.cls.has('fd-tile')).length, p.pic.count);
    if (['count', 'dec'].includes(kind)) assert.equal(pic().all(e => e.cls.has('is-on')).length, 0);
    if (['and', 'cm', 'mm'].includes(kind)) assert.equal(pic().all(e => e.cls.has('fd-tick')).length, 11);
  }
});

test('살펴보기: 네 관 모두 끝에 문제 하나를 묻고, 틀려도 연습에 적히지 않는다', () => {
  const cases = [[0, '한 문제 풀기', 1], [1, '더 잘게 나누기', 6], [2, '0.1 더하기', 12], [3, '1 mm 늘리기', 5]];
  for (const [lab, label, times] of cases) {
    const pg = open(lab); const inner = peekOf(pg); let n = 0; while (live(inner, label)) { live(inner, label).click(); n += 1; } assert.equal(n, times, label); assert.doesNotMatch(inner.textContent, /\d[와과] ?\d+10/, '1과 2/10 꼴은 3-2에서');
    if (lab === 0) assert.equal(inner.all(e => e.cls.has('is-tap')).length, 0, '갖고 놀던 피자를 치운다');
    const box = inner.all(e => e.cls.has('mx-choice')); assert.equal(box.length, 3); box[1].click(); box.forEach(b => { if (!live(inner, '다른 수로') && !b.disabled) b.click(); });
    assert.ok(live(inner, '다른 수로'), label); live(inner, '다른 수로').click(); assert.ok(live(inner, label)); assert.deepEqual(pg.calls.log, []);
  }
  const two = peekOf(open(1)); for (const t of ['진분수', '가분수', '대분수']) assert.ok(two.textContent.includes(t));
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'fractions_decimals-core', 'fractions_decimals-practice', 'fractions_decimals-draw', 'fractions_decimals-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'fractions_decimals');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_fractions_decimals.css'], 'fractions_decimals');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'fractions_decimals');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /href="fraction_group\.html"/, '3-2 분수로 가는 칩');
  assert.match(html, /<span id="mxTotal">4<\/span>/, '관 수 표시');
  for (const f of [...js.filter(j => j.startsWith('fractions')).map((j) => `${JS}${j}.js`), 'kids/css/math_fractions_decimals.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="fractions_decimals.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 세로 분수 옵션·관 4개·퀴즈 학년 단원, 글자 분수·innerHTML·기계음 없음', () => {
  const src = read(`${JS}fractions_decimals-labs.js`);
  assert.match(src, /key: 'fracdec3'/);
  assert.match(src, /fractions: true/);
  assert.match(src, /labs: \[tab1, tab2, tab3, tab4\]/);
  for (const t of ['1관 피자 분수', '2관 분수의 이름', '3관 0.1 수직선', '4관 소수 막대 재기']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(read('kids/css/math_fractions_decimals.css').includes('.mx-theme-fracdec3 .mx-btn[hidden] { display: none; }'));
  assert.ok(src.includes("grade: '3-1'") && src.includes("unit: '6. 분수와 소수'"));
  for (const f of ['labs', 'practice', 'draw']) {
    const s = read(`${JS}fractions_decimals-${f}.js`);
    assert.doesNotMatch(s, /\d분의 \d|\+ *'분의 '/, '글자 분수');
    assert.doesNotMatch(s, /innerHTML|speechSynthesis|toISOString|toLocaleString/);
  }
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·분수 표기 계약·보기 번호 표현 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_3-1_6.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '3-1');
  assert.equal(d.unit, '6. 분수와 소수');
  assert.equal(d.items.length, 12);
  const answers = new Set();
  d.items.forEach((it, i) => {
    assert.equal(it.title.slice(0, 3), `Q${String(i + 1).padStart(2, '0')}`);
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3);
    assert.equal(new Set(it.choices).size, 3, `${it.title}: 보기 중복`);
    assert.ok([1, 2, 3].includes(it.answer), it.title);
    answers.add(it.answer);
    const all = [it.question, ...it.choices, it.explanation].join(' ');
    assert.doesNotMatch(all, /\d분의 \d/, `${it.title}: 글자 분수`);
    assert.doesNotMatch(it.explanation, /\d번은|보기 \d|[①②③④]/, `${it.title}: 보기 번호 표현`);
    assert.match(it.usage, /^3-1 6단원 · /);
    assert.ok(!all.includes('\n'), `${it.title}: 줄바꿈`);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
