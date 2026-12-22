// 5-2 분수의 곱셈 탐험관 시험 (docs/math_5-2_fracmul_spec.md): 문제 만들기, 여섯 관·살펴보기를 실제로 눌러 보기. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unitPage } from './explorer-page.mjs';
import { read, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/fractions_multiplication.html';
const { win } = unitPage('fractions_multiplication');
const C = win.FracMulCore;
const RE = /(\d+)[와과] (\d+)\/(\d+)|(\d+)\/(\d+)|(\d+)/;
const val = t => { const m = String(t).match(RE); return m[1] ? +m[1] + m[2] / m[3] : m[4] ? m[4] / m[5] : +m[6]; };
const all = t => [...String(t).matchAll(new RegExp(RE, 'g'))].map(m => val(m[0]));
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} ≠ ${b}`);

// 문제 글(그림 문제는 그림 자료)에서 답을 따로 계산한다
function expected(p) {
  const v = all(p.question);
  if (p.kind === 'out' || p.kind === 'helmet') return v[0];
  if (p.kind === 'window') return p.pic.x * p.pic.y / (p.pic.a * p.pic.b);
  if (p.kind === 'natcut') return v[0] / Number(p.question.match(/분모 (\d+)/)[1]);
  if (p.kind === 'cut') { const [, a, g] = p.question.match(/분모 (\d+)[과와] 분자 \d+[을를] (\d+)/); return a / g; }
  return v[0] * v[1];
}

test('문제: 정답이 맞고, 보기 셋의 크기가 서로 다르며, 첫 힌트가 있다', () => {
  const kinds = new Set();
  for (let i = 0; i < 500; i += 1) for (let n = 1; n <= 6; n += 1) for (const p of C.makeRound(n)) {
    kinds.add(p.kind);
    near(val(p.answerText), expected(p), p.question);
    const sizes = [p.answerText, ...p.wrongs.map(w => w.token)].map(val);
    for (const [a, b] of [[0, 1], [0, 2], [1, 2]]) assert.ok(Math.abs(sizes[a] - sizes[b]) > 1e-9, JSON.stringify(p));
    assert.doesNotMatch(JSON.stringify(p), /undefined|NaN|\d\.\d/);
    p.wrongs.forEach(w => assert.ok(C.hintsOf(p)[w.mistake], `${p.kind} ${w.mistake}`));
    assert.doesNotMatch(p.explain, /[013678]예요|[2459]이에요/);
    // 답은 기약분수·대분수 (가분수로 바꾸는 문제만 가분수)
    const m = p.answerText.match(/(\d+)\/(\d+)/);
    if (m && p.kind !== 'helmet') { assert.equal(C.gcd(+m[1], +m[2]), 1, p.answerText); assert.ok(+m[1] < +m[2], p.answerText); }
  }
  assert.deepEqual([...kinds].sort(), ['bottle', 'cross', 'cup', 'cut', 'helmet', 'mixed', 'mixnat', 'nat', 'natcut', 'natfrac', 'natred', 'out', 'over', 'overred', 'piece', 'unit', 'window', 'yarn']);
});

test('관마다 다른 문제: 1관은 1보다 작은 답, 2관은 1보다 큰 답, 약분 문제는 약분이 된다', () => {
  for (let i = 0; i < 300; i += 1) {
    C.makeRound(1).forEach(p => assert.ok(val(p.answerText) < 1, p.question));
    C.makeRound(2).forEach(p => assert.ok(val(p.answerText) > 1, p.question));
    for (const p of [C.makeRound(1)[1], C.makeRound(2)[2]]) assert.ok(C.gcd(p.pic.m, p.pic.d) > 1, p.question);
    for (const p of [C.makeRound(1)[0], C.makeRound(2)[1]]) assert.equal(C.gcd(p.pic.m, p.pic.d), 1, p.question);
  }
});

test('정답 자리: 크기 순서로 어느 한 자리에 몰리지 않는다', () => {
  const slot = {};
  for (let i = 0; i < 3000; i += 1) for (let n = 1; n <= 6; n += 1) for (const p of C.makeRound(n)) {
    const at = p.wrongs.filter(w => val(w.token) < val(p.answerText)).length;
    (slot[p.kind] ||= [0, 0, 0])[at] += 1;
  }
  for (const [kind, s] of Object.entries(slot)) s.forEach(v => assert.ok(v / 3000 > 0.1 && v / 3000 < 0.5, `${kind} ${s}`));
});

// 세로 분수는 글자가 붙어 보인다(2와 1/3 → 213). 화면 글자로 바꿔 찾는다
const seen = t => win.MathExplorer.makeUi(() => {}, () => {}, () => {}, { fractions: true }).fracNode(String(t)).textContent;
const btns = (box, t) => box.all(e => e.tag === 'button' && e.textContent === seen(t));
const tap = (box, t) => { const b = btns(box, t).at(-1); assert.ok(b, t); b.click(); };
const has = (box, t) => box.all(e => e.textContent.includes(seen(t))).length > 0;

// 만든 문제를 엿보며 화면에서 푼다
function open(i) {
  const pg = unitPage('fractions_multiplication');
  const list = [];
  const make = pg.win.FracMulCore.makeRound;
  pg.win.FracMulCore.makeRound = n => { const r = make(n); list.push(...r); return r; };
  return { ...pg, list, box: pg.open(i) };
}

test('여섯 관: 문제 셋을 풀면 한 판이 끝나고 기록이 남는다', () => {
  for (let i = 0; i < 6; i += 1) {
    const { box, list, calls } = open(i);
    list.slice(0, 3).forEach(p => tap(box, p.answerText));
    assert.ok(has(box, '한 판 끝!'), `${i + 1}관`);
    assert.deepEqual(calls.log.map(l => l[1]), list.slice(0, 3).map(p => `g:fracmul-${p.kind}`));
  }
});

test('처음 틀리면 힌트와 도움 그림이 나오고, 같은 유형을 한 번 더 만난다', () => {
  const { box, list } = open(0);
  const slices = () => box.all(e => e.cls.has('fm-slice'));
  assert.equal(slices().length, 0);
  const p = list[0];
  tap(box, p.wrongs[0].token);
  assert.ok(has(box, C.hintsOf(p)[p.wrongs[0].mistake]));
  assert.equal(slices().length, p.pic.d);
  assert.equal(slices().filter(e => e.cls.has('is-on')).length, p.pic.n * p.pic.m);
  list.slice(0, 3).forEach(q => tap(box, q.answerText));
  assert.ok(has(box, '한 번 더!'));
});

const peek = (i, label) => {
  const pg = unitPage('fractions_multiplication');
  const box = pg.open(i);
  tap(box, label);
  return { ...pg, box: box.all(e => e.cls.has('mx-peek-box'))[0], talk() { return this.box.all(e => e.cls.has('fm-talk'))[0].textContent; }, count(c) { return this.box.all(e => e.cls.has(c)).length; } };
};

test('살펴보기: 피자는 늘리고 줄일 수 있다', () => {
  const p = peek(0, '🔍 피자로 살펴보기');
  assert.equal(p.talk(), seen('1/3 × 2 = 2/3'));
  tap(p.box, '➕ 한 번 더'); tap(p.box, '➕ 한 번 더');
  assert.equal(p.talk(), seen('1/3 × 4 = 4/3 = 1과 1/3'));
  assert.equal(p.count('is-on'), 4);
  for (let i = 0; i < 9; i += 1) tap(p.box, '➖ 줄이기');
  assert.equal(p.talk(), seen('1/3 × 1 = 1/3'));
  tap(p.box, '🍄 2/5');
  assert.equal(p.talk(), seen('2/5 × 2 = 4/5'));
  assert.equal(p.calls.log.length, 0, '살펴보기는 기록하지 않는다');
});

test('살펴보기: 개구리·투구·털실·창문은 끝까지 갔다가 처음으로 돌아온다', () => {
  const runs = [
    [1, '🔍 개구리와 뛰어 보기', ['🐸 점프!', '🐸 점프!', '🐸 점프!'], '6/5 = 1과 1/5'],
    [2, '🔍 병과 잔으로 살펴보기', ['🪖 가분수 투구 씌우기', '✖️ 2배로 만들기', '🏺 병에 다시 담기'], '10/3 = 3과 1/3'],
    [3, '🔍 털실로 살펴보기', ['✂️ 3도막으로 나누기', '🎁 2도막 가져오기'], '6 × 2/3 = 4'],
    [4, '🔍 창문에 빛 비춰 보기', ['✨ 겹친 칸 보기'], '1/2 × 1/3 = 1/6']
  ];
  for (const [i, label, steps, end] of runs) {
    const p = peek(i, label);
    const first = p.talk();
    steps.forEach(s => tap(p.box, s));
    assert.ok(p.talk().includes(seen(end)), label);
    tap(p.box, '🔄 처음으로');
    assert.equal(p.talk(), first);
  }
});

test('살펴보기: 창문의 겹친 칸은 하나, 가위는 빨간 수를 누르면 자른다', () => {
  const g = peek(4, '🔍 창문에 빛 비춰 보기');
  tap(g.box, '1/3 × 1/4'); tap(g.box, '✨ 겹친 칸 보기');
  assert.equal(g.count('is-both'), 1);
  assert.equal(g.count('fm-glass'), 12);
  const c = peek(5, '🔍 가위로 잘라 보기');
  assert.equal(c.count('fm-cut-btn'), 2);
  tap(c.box, '4');
  assert.deepEqual(c.box.all(e => e.tag === 'strong').map(e => e.textContent), ['2', '1']);
  tap(c.box, '2와 1/3 × 1과 1/5');
  assert.equal(c.count('fm-cut-btn'), 2, '예제를 바꾸면 자르기 전으로');
  tap(c.box, '6');
  assert.ok(c.talk().includes(seen('14/5 = 2와 4/5')));
});

test('화면 파일: 퀴즈 단원, 상대 경로, 싣는 차례, 옛 코드와 가짜 보석이 남지 않음', () => {
  const labs = read(`${JS}fractions_multiplication-labs.js`);
  assert.match(labs, /grade: '5-2',\s+unit: '2\. 분수의 곱셈'/);
  assert.match(labs, /fractions: true/);
  const html = read(PAGE);
  for (const kind of ['script', 'style']) assertRelativeAssets(PAGE, kind, assetTags(html, kind).map(t => t.src).filter(s => !/^https?:/.test(s)));
  assertNoInlineStyleOrScript(html);
  assertLoadsInOrder(html, 'script', ['math_explorer-shell.js', 'math_squishy.js', 'math_explorer-quiz.js', 'math_explorer-ladder.js', 'math_practice-tab.js', 'math_choice-slots.js', 'fraction_add-core.js', 'fraction_reduce-core.js', 'fractions_multiplication-core.js', 'fractions_multiplication-draw.js', 'fractions_multiplication-labs.js'].map(f => './js/' + f));
  for (const h of ['math_minsu_bakery_storybook.html', 'fraction_reduce.html', 'fraction_div.html']) assert.ok(html.includes(`href="${h}"`), h);
  assert.doesNotMatch(read('kids/subjects/math/math.html'), /fractions_training/);
  for (const f of ['fractions_multiplication-main.js', 'fractions_training-core.js', 'fractions_training-main.js']) assert.equal(fs.existsSync(new URL(`../${JS}${f}`, import.meta.url)), false, f);
  for (const f of ['core', 'draw', 'labs']) assert.doesNotMatch(read(`${JS}fractions_multiplication-${f}.js`), /minmin_gems|math_gem_count|speechSynthesis/);
});
