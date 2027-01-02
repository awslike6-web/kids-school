// 🗓️ 방학 기록(VacationRecord)과 로비 방학 계획 카드(LobbyVacationPlan) 시험 (docs/vacation_plan_spec.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read } from './split-rules.mjs';
import { unitPage, MATH } from './explorer-page.mjs';

const plain = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.parse('2026-12-30T03:00:00Z');

function storageOf(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}
function load(files, extra = {}) {
  const window = { ...extra };
  vm.createContext(Object.assign(window, { window, console, setTimeout, clearTimeout, URL }));
  for (const f of files) vm.runInContext(read(f), window, { filename: f });
  return window;
}
const W = load(['kids/js/vacation_record.js', 'kids/js/lobby_vacation_plan.js']);
const V = W.VacationRecord;
const P = W.LobbyVacationPlan;

// 노션 칸 흉내
function cloudOf(text = '') {
  const c = { text, down: false, writes: 0, eat: 0 };
  c.note = () => ({
    read: async () => { if (c.down) throw new Error('끊김'); return { state: 'ok', text: c.text }; },
    write: async (t) => { if (c.down) throw new Error('끊김'); c.writes += 1; if (c.eat > 0) { c.eat -= 1; return; } c.text = t; }
  });
  return c;
}
const open = (cloud, { parent = false, storage = storageOf(), child = 'minsu' } = {}) =>
  Object.assign(V.create({ child, parent, storage, note: cloud.note(), now: () => NOW, locks: null }), { storage });
const pendingOf = (d) => JSON.parse(d.storage.getItem('vacation_record_pending_minsu') || '[]');
const W1 = { g: 'e', c: '5-2#11', i: 0 };
const S1 = { g: 'e', c: '5-2#11', i: 1 };

test('단원 열쇠: 단원 이름 세 가지는 같은 열쇠, 심화·구간·모르는 학기는 적지 않는다', () => {
  assert.equal(V.codeOf('5-2', 'L11'), '5-2#11');
  assert.equal(V.codeOf('5-2', '11단원'), '5-2#11');
  assert.equal(V.codeOf('5-1', '5단원(심화)'), '5-1#5');
  assert.equal(V.codeOf('기초', 'L1'), '기초#1');
  for (const [g, u] of [['5-2', 'L5_Adv'], ['5-2', '1일'], ['5-2', '1구간'], ['공통', 'L1'], ['', 'L1'], ['5-2', '']]) assert.equal(V.codeOf(g, u), '', `${g} ${u}`);
  assert.deepEqual(plain(V.roundOf('겨울방학 3회 (2. 낱말을 정확하게 읽어요)')), { n: 3, name: '2. 낱말을 정확하게 읽어요' });
  assert.equal(V.roundOf('3회 (2. 낱말)'), null);
});

test('영어 한 판: 단원이 모두 같을 때만, 학기는 고른 학기로', () => {
  const r = (grade, level, grades = [grade]) => ({ grade, grades, level });
  assert.deepEqual(plain(V.englishItem([r('5-2', 'L11'), r('5-2', 'L11')], 'voca_pool', '')), W1);
  assert.deepEqual(plain(V.englishItem([r('5-1', 'L11', ['5-1', '5-2']), r('5-2', 'L11')], 'stage2', '5-2')), S1);
  assert.equal(V.englishItem([r('5-2', 'L11'), r('5-2', 'L10')], 'voca_pool', '5-2'), null);
  assert.equal(V.englishItem([r('5-2', 'L11')], 'stage3', '5-2'), null);
  assert.equal(V.englishItem([], 'stage2', '5-2'), null);
  assert.equal(V.passageCode({ grades: ['5-2'], unit: '7단원' }), '5-2#7');
});

test('글 형식: 모르는 열쇠는 남기고, 깨진 글과 다른 판은 덮어쓰지 않는다', async () => {
  const cloud = cloudOf('{"v":1,"e":{},"z":{"나중":1}}');
  await open(cloud).mark([W1]);
  assert.deepEqual(JSON.parse(cloud.text), { v: 1, e: { '5-2#11': ['261230'] }, z: { 나중: 1 } });
  for (const bad of ['{깨짐', '{"v":2}', '{"v":1,"e":[]}', '3']) {
    const c = cloudOf(bad);
    const d = open(c);
    assert.equal((await d.mark([W1])).state, 'local');
    assert.equal(c.text, bad);
    assert.equal(pendingOf(d).length, 1, '못 올린 체크는 기기에 남는다');
  }
});

test('두 아이의 칸을 다 채워도 한 칸(1,900자)에 들어간다', () => {
  const day = '270126';
  const minsu = { v: 1, e: {}, m: {} };
  for (const g of ['5-1#', '5-2#']) for (let i = 1; i <= 12; i += 1) minsu.e[g + i] = [day, day, day, day];
  // 순서표에 없는 관도 마치면 적히므로 아홉 탐험관의 모든 관으로 잰다
  P.MATH_MINSU.forEach((m) => { minsu.m[m.key] = unitPage(m.file, { child: 'minsu' }).config.labs.map(() => day); });
  Object.entries(V.SOLO).forEach(([key, lab]) => { minsu.m['solo_' + key] = [...Array(lab - 1).fill(''), day]; });
  const minseo = { v: 1, e: {}, d: {}, m: {} };
  for (let i = 1; i <= 12; i += 1) minseo.e['기초#' + i] = [day, day];
  for (let i = 1; i <= 16; i += 1) minseo.d['1-2#' + i] = [day];
  P.MATH.forEach((m) => { minseo.m[m.key] = Array(m.labs).fill(day); });
  for (const rec of [minsu, minseo]) assert.ok(V.pack(rec).length < 1900, String(V.pack(rec).length));
});

test('아이가 마친 칸: 처음 날짜가 남고, 같은 칸을 다시 해도 쓰지 않는다', async () => {
  const cloud = cloudOf('{"v":1,"e":{"5-2#11":["261228"]}}');
  const d = open(cloud);
  await d.sync();
  assert.equal((await d.mark([W1])).state, 'ok');
  assert.equal(cloud.writes, 0);
  assert.equal(await d.mark([W1], true), null, '지난 일을 다시 알리면 묻지도 않는다');
  await d.mark([S1]);
  assert.deepEqual(JSON.parse(cloud.text).e['5-2#11'], ['261228', '261230']);
  assert.deepEqual(pendingOf(d), []);
});

test('부모가 다른 기기에서 끈 칸을 아이가 다시 마치면 다시 적힌다', async () => {
  const cloud = cloudOf();
  const d = open(cloud);
  await d.mark([W1]);
  await open(cloud, { parent: true }).set(W1, false);
  await d.mark([W1]);
  assert.deepEqual(JSON.parse(cloud.text).e['5-2#11'], ['261230']);
});

test('끊기면 기기에 남았다가 다음에 올라간다', async () => {
  const cloud = cloudOf();
  cloud.down = true;
  const d = open(cloud);
  assert.equal((await d.mark([W1])).state, 'fail');
  assert.equal(pendingOf(d).length, 1);
  assert.deepEqual(plain(d.local().e['5-2#11']), ['261230'], '카드에는 바로 보인다');
  cloud.down = false;
  assert.equal((await open(cloud, { storage: d.storage }).sync()).state, 'ok');
  assert.deepEqual(JSON.parse(cloud.text).e['5-2#11'], ['261230']);
  assert.deepEqual(pendingOf(d), []);
});

test('쓴 것이 다른 기기에 덮였으면 한 번 더 쓰고, 그래도 없으면 남겨 둔다', async () => {
  const once = cloudOf();
  once.eat = 1;
  const a = open(once);
  await a.mark([W1]);
  assert.deepEqual(JSON.parse(once.text).e['5-2#11'], ['261230']);
  assert.deepEqual(pendingOf(a), []);
  const always = cloudOf();
  always.eat = 9;
  const b = open(always);
  await b.mark([W1]);
  assert.equal(always.writes, 2);
  assert.equal(pendingOf(b).length, 1);
});

test('한꺼번에 여러 칸을 마쳐도 하나도 빠지지 않는다', async () => {
  const cloud = cloudOf();
  const d = open(cloud);
  await Promise.all([0, 1, 2, 3].map((i) => d.mark([{ g: 'e', c: '5-2#11', i }])));
  assert.deepEqual(JSON.parse(cloud.text).e['5-2#11'], ['261230', '261230', '261230', '261230']);
});

test('부모: 풀어도 적지 않고, 고치기로만 켜고 끈다. 연달아 눌러도 섞이지 않는다', async () => {
  const cloud = cloudOf('{"v":1,"e":{"5-2#11":["261228"]}}');
  const storage = storageOf({ vacation_record_pending_minsu: JSON.stringify([{ ...S1, d: '261229' }]) });
  const p = open(cloud, { parent: true, storage });
  assert.equal(await p.mark([S1]), null);
  await p.sync();
  assert.equal(cloud.writes, 0, '부모가 열어도 쓰지 않는다');
  await Promise.all([p.set(W1, false), p.set({ g: 'm', c: 'n9', i: 2 }, true), p.set(S1, false)]);
  const rec = JSON.parse(cloud.text);
  assert.equal(rec.e['5-2#11'][0], '');
  assert.deepEqual(rec.m.n9, ['', '', '261230']);
  assert.deepEqual(JSON.parse(storage.getItem('vacation_record_pending_minsu')), [], '끈 칸은 못 올린 목록에서도 빠진다');
  assert.equal(await open(cloud).set(W1, true), null, '아이는 고치기를 못 쓴다');
});

test('이 화면의 아이로 적는다: 민서 방학 받아쓰기만, 통과한 날짜로', async () => {
  const cloud = cloudOf();
  const win = (init) => load(['kids/js/vacation_record.js'], { localStorage: storageOf(init), InventoryNote: { open: (o) => { win.child = o.child; return cloud.note(); } } }).VacationRecord;
  const v = win({ currentUser: 'daughter', currentUserName: '민서' });
  await v.markDictation([{ unit: '겨울방학 1회 (1. 기분을 말해요)', grade: '1-2', day: '2026-12-28' }, { unit: '1회 (1. 기분)', grade: '1-2', day: '2026-12-01' }, { unit: '겨울방학 2회', day: '2026-12-28' }]);
  assert.equal(win.child, 'minseo');
  assert.deepEqual(JSON.parse(cloud.text), { v: 1, d: { '1-2#1': ['261228'] } });
  const before = cloud.text;
  await win({ currentUser: 'daughter', currentUserName: '엄마' }).markPassage({ grades: ['기초'], unit: 'L1' });
  assert.equal(cloud.text, before);
});

test('방학인가: 오늘이 기간에 드는 그 아이 행이 있을 때만', () => {
  const rows = [{ child: '민수', validFrom: '2026-12-24', validTo: '2027-01-08' }, { child: '민수', validFrom: '2026-12-24', validTo: '2027-01-26' }, { child: '민서', validFrom: null, validTo: null }];
  assert.equal(P.season(rows, '민수', '2026-12-30').left, 28);
  assert.equal(P.season(rows, '민수', '2027-01-26').left, 1);
  assert.equal(P.season(rows, '민수', '2027-01-27'), null);
  assert.equal(P.season(rows, '민서', '2026-12-30'), null);
  assert.equal(P.season(null, '민수', '2026-12-30'), undefined);
});

const voca = [];
const add = (subject, grade, level, wordType, target) => voca.push({ subject: [subject], grade, grades: [grade], level, wordType, target: [target] });
for (const u of ['L6', 'L5']) add('영어', '5-1', u, '단어', '민수');
add('영어', '5-1', 'L6', '문장', '민수');
for (const u of ['L11', 'L12']) { add('영어', '5-2', u, '단어', '민수'); add('영어', '5-2', u, '문장', '민수'); }
for (const u of ['L1', 'L2', 'L10']) add('영어', '기초', u, '단어', '민서');
for (const n of [2, 10, 1]) add('받아쓰기', '1-2', `겨울방학 ${n}회 (1. 기분을 말해요)`, '문장', '민서');
add('받아쓰기', '1-2', '3회 (2. 낱말)', '문장', '민서');
const passages = [{ grades: ['5-1'], unit: '6단원' }, { grades: ['5-2'], unit: '11단원' }];
const base = { rec: { v: 1 }, homework: {}, voca, passages, pick: '', today: '2026-12-30' };
const rowsOf = (over) => plain(P.rows({ ...base, ...over }));

test('영어 단원: 자료가 있는 칸만, 숫자 차례로. 지문을 모르면 완료를 막지 않는다', () => {
  const need = (p) => Object.fromEntries(plain(P.englishUnits(voca, p, '민수')).map((u) => [u.code, u.need]));
  assert.deepEqual(need(passages), { '5-1#5': [0, 1], '5-1#6': [0, 1, 2, 3], '5-2#11': [0, 1, 2, 3], '5-2#12': [0, 1, 2] });
  assert.deepEqual(Object.keys(need(passages)), ['5-1#5', '5-1#6', '5-2#11', '5-2#12']);
  assert.deepEqual(plain(P.englishUnits(voca, null, '민수'))[3], { code: '5-2#12', grade: '5-2', unit: 'L12', need: [0, 1, 2], maybe: [3], label: '5-2 12단원' });
  assert.deepEqual(plain(P.englishUnits(voca, passages, '민서')).map((u) => u.code), ['기초#1', '기초#2', '기초#10']);
});

test('민수 카드: 국어는 배우기와 숙제 책을 다 마친 회차, 영어는 하다 만 단원의 다음 단계, 수학은 13관 순서표', () => {
  const homework = { '5-1#1': { learn: '2026-12-27', paper: '2026-12-28' }, '5-1#2': { learn: '2026-12-30', paper: '' } };
  let [kor, eng, math] = rowsOf({ child: 'minsu', homework, rec: { v: 1, e: { '5-2#11': ['261230', ''] } } });
  assert.deepEqual([kor.mark, kor.done, kor.total], ['half', 1, 34]);
  assert.deepEqual([eng.mark, eng.done, eng.total, eng.text], ['half', 0, 4, '5-2 11단원']);
  assert.equal(eng.href, 'kids/subjects/english/english.html?grade=5-2&unit=L11&step=sound');
  assert.deepEqual(eng.cells.map((c) => c.on), [true, false, false, false]);
  assert.deepEqual([math.mark, math.done, math.total, math.unit, math.text, math.href], [
    'none', 0, 13, '관', '3-1 덧셈과 뺄셈 4관 · 받아내림 두 번', 'kids/subjects/math/add_sub_three.html?tab=4'
  ]);
  [kor, eng] = rowsOf({ child: 'minsu', homework: { '5-1#2': { learn: '2026-12-29', paper: '2026-12-30' } }, rec: { v: 1, e: { '5-2#11': ['261229', '261229', '261230', '261230'] } } });
  assert.equal(kor.mark, 'done');
  assert.deepEqual([eng.mark, eng.done, eng.text], ['done', 1, '다음은 5-2 12단원'], '끝낸 다음 단원으로');
});

test('민수 수학 13관: 같은 탐험관의 여러 관도 따로 세고 순서대로 넘어가며, 표에 없는 관은 세지 않는다', () => {
  // 표에 없는 관(add3 1관, frac32 3관)을 마쳐도 0/13·오늘 미완료 그대로
  let math = rowsOf({ child: 'minsu', rec: { v: 1, m: { add3: ['261230'], frac32: ['', '', '261230'] } } })[2];
  assert.deepEqual([math.done, math.total, math.mark, math.href], [0, 13, 'none', 'kids/subjects/math/add_sub_three.html?tab=4']);

  // 1번(add3 4관)을 오늘 마치면 1/13·오늘 완료, 다음은 2번(mul_by_one 6관)
  math = rowsOf({ child: 'minsu', rec: { v: 1, m: { add3: ['', '', '', '261230'] } } })[2];
  assert.deepEqual([math.done, math.mark, math.text, math.href], [1, 'done', '다음은 3-1 곱셈 6관 · 생활 속 곱셈', 'kids/subjects/math/mul_by_one.html?tab=6']);

  // 1~8번 완료(8번은 fractions_decimals 1관) → 9번은 같은 탐험관 2관
  const rec8 = {
    v: 1,
    m: {
      add3: ['', '', '', '261225'],
      mul3: ['', '', '', '', '', '261226'],
      divide3: ['261226'],
      time2: ['', '', '261227'],
      mul32: ['', '', '', '', '261227'],
      div32: ['', '', '', '261228'],
      muldiv: ['', '261228'],
      fracdec3: ['261229']
    }
  };
  math = rowsOf({ child: 'minsu', rec: rec8 })[2];
  assert.deepEqual([math.done, math.mark, math.text, math.href], [8, 'none', '3-1 분수와 소수 2관 · 분수의 이름', 'kids/subjects/math/fractions_decimals.html?tab=2']);

  // 9번까지 완료 → 10번(fraction_group 1관), 10~11번 완료 → 12번(4관, 3관은 건너뜀), 12번 완료 → 13번(5관)
  rec8.m.fracdec3.push('261230');
  math = rowsOf({ child: 'minsu', rec: rec8 })[2];
  assert.deepEqual([math.done, math.mark, math.text, math.href], [9, 'done', '다음은 3-2 분수 1관 · 묶음으로 분수 나타내기', 'kids/subjects/math/fraction_group.html?tab=1']);

  rec8.m.frac32 = ['261230', '261230'];
  math = rowsOf({ child: 'minsu', rec: rec8 })[2];
  assert.deepEqual([math.done, math.text, math.href], [11, '다음은 3-2 분수 4관 · 대분수', 'kids/subjects/math/fraction_group.html?tab=4']);

  rec8.m.frac32 = ['261230', '261230', '', '261230'];
  math = rowsOf({ child: 'minsu', rec: rec8 })[2];
  assert.deepEqual([math.done, math.text, math.href], [12, '다음은 3-2 분수 5관 · 대분수 ↔ 가분수', 'kids/subjects/math/fraction_group.html?tab=5']);

  rec8.m.frac32 = ['261230', '261230', '', '261230', '261230'];
  math = rowsOf({ child: 'minsu', rec: rec8 })[2];
  assert.deepEqual([math.done, math.text, math.href], [13, '모두 마쳤어요!', 'kids/subjects/math/math.html']);
});

test('혼자 풀기: 마친 것으로 보는 규칙 (예전 ✅는 그대로, 새 관은 통과까지)', () => {
  const of = (practice, solo, key = 'add3', i = 3) => {
    const m = {};
    if (practice) m[key] = [...Array(i).fill(''), practice];
    if (solo) m['solo_' + key] = [...Array(i).fill(''), solo];
    const s = V.soloOf({ v: 1, m }, key, i);
    return [s.need, s.done, s.owed];
  };
  assert.deepEqual(of('', ''), [true, false, false]);
  assert.deepEqual(of('270102', ''), [true, true, true], '예전 ✅는 남고 혼자 풀기만 남는다');
  assert.deepEqual(of('270103', ''), [true, false, true]);
  assert.deepEqual(of('270103', '270104'), [true, true, false]);
  assert.deepEqual(of('', '270104'), [true, false, false], '부모가 연습을 끄면 통과도 세지 않는다');
  assert.deepEqual(of('270105', '', 'add3', 2), [false, true, false], '표에 없는 관은 평소대로');
  assert.deepEqual(of('270105', '', 'div32', 3), [false, true, false]);
  assert.deepEqual(plain(V.soloOf({ v: 1 }, 'toString', 0)).need, false);
  for (const [key, lab] of Object.entries(V.SOLO)) assert.ok(P.MATH_MINSU.some((m) => m.key === key && m.lab === lab), key);
});

test('혼자 풀기: 연습만 한 날은 🌱이고 다음 할 것이 혼자 풀기, 통과한 날은 ✅', () => {
  const on = (m, today) => plain(P.rows({ child: 'minsu', rec: { v: 1, m }, homework: {}, voca: [], passages: [], pick: '', today }))[2];
  let math = on({ add3: ['', '', '', '270104'] }, '2027-01-04');
  assert.deepEqual([math.mark, math.done, math.text, math.href], ['half', 0, '3-1 덧셈과 뺄셈 4관 · 받아내림 두 번 · ✍️ 혼자 풀기', 'kids/subjects/math/add_sub_three.html?tab=4&solo=1']);
  math = on({ add3: ['', '', '', '270104'], solo_add3: ['', '', '', '270105'] }, '2027-01-05');
  assert.deepEqual([math.mark, math.done, math.href], ['done', 1, 'kids/subjects/math/mul_by_one.html?tab=6']);
  // 예전에 ✅가 켜진 관: 수는 그대로, 남은 줄로 따로. 오늘 통과하면 오늘 한 것
  const old = { add3: ['', '', '', '261231'], divide3: ['270101'] };
  assert.equal(on(old, '2027-01-04').done, 2);
  assert.deepEqual(plain(P.soloLeft('minsu', { v: 1, m: old })).map((x) => x.href), ['kids/subjects/math/add_sub_three.html?tab=4&solo=1', 'kids/subjects/math/division_concept.html?tab=1&solo=1']);
  assert.equal(on({ ...old, solo_divide3: ['270104'] }, '2027-01-04').mark, 'done');
  assert.equal(P.soloLeft('minseo', { v: 1, m: old }).length, 0);
});

test('혼자 풀기: 부모가 연습을 끄면 통과도 함께 꺼지고, 통과만 끄면 연습은 남는다', async () => {
  const text = JSON.stringify({ v: 1, m: { add3: ['', '', '', '270103'], solo_add3: ['', '', '', '270104'], mul3: ['', '', '', '', '', '270103'], solo_mul3: ['', '', '', '', '', '270104'] } });
  const cloud = cloudOf(text);
  const dad = open(cloud, { parent: true });
  await dad.set({ g: 'm', c: 'add3', i: 3 }, false);
  await dad.set({ g: 'm', c: 'solo_mul3', i: 5 }, false);
  const { m } = JSON.parse(cloud.text);
  assert.deepEqual([m.add3[3], m.solo_add3[3], m.mul3[5], m.solo_mul3[5]], ['', '', '270103', '']);
});

test('민수 수학: 건너뛰거나 부모가 체크를 끈 관이 있으면 안 끝난 관 중 맨 앞이 먼저', () => {
  const mathOf = (m) => rowsOf({ child: 'minsu', rec: { v: 1, m } })[2];
  // 8번(분수와 소수 1관)만 먼저 했다 → 9번이 아니라 1번
  let math = mathOf({ fracdec3: ['261229'] });
  assert.deepEqual([math.done, math.mark, math.text, math.href], [1, 'none', '3-1 덧셈과 뺄셈 4관 · 받아내림 두 번', 'kids/subjects/math/add_sub_three.html?tab=4']);
  math = mathOf({ fracdec3: ['261230'] });
  assert.deepEqual([math.mark, math.text], ['done', '다음은 3-1 덧셈과 뺄셈 4관 · 받아내림 두 번'], '오늘 건너뛰어 했어도');
  // 1~3번을 마친 뒤 부모가 1번을 껐다 → 4번이 아니라 1번, 다시 마치면 4번
  const m = { add3: ['', '', '', ''], mul3: ['', '', '', '', '', '261228'], divide3: ['261229'] };
  math = mathOf(m);
  assert.deepEqual([math.done, math.href], [2, 'kids/subjects/math/add_sub_three.html?tab=4']);
  m.add3[3] = '261230';
  math = mathOf(m);
  assert.deepEqual([math.done, math.href], [3, 'kids/subjects/math/time_clock.html?tab=3']);
});

test('민수 영어: 아무 기록이 없으면 골라 둔 단원, 그것도 없으면 안내', () => {
  assert.equal(rowsOf({ child: 'minsu', pick: '5-2#12' })[1].text, '5-2 12단원');
  const eng = rowsOf({ child: 'minsu' })[1];
  assert.deepEqual([eng.text, eng.href, eng.mark], ['단원을 골라 시작해요', 'kids/subjects/english/english.html', 'none']);
  assert.equal(rowsOf({ child: 'minsu', voca: [], homework: undefined })[1].total, 0, '어휘가 아직 안 왔어도 그려진다');
});

test('민서 카드: 받아쓰기·영어·수학 세 줄, 처음에는 첫째부터', () => {
  let [kor, eng, math] = rowsOf({ child: 'minseo' });
  assert.deepEqual([kor.text, kor.total, kor.mark], ['받아쓰기 1회', 3, 'none']);
  assert.equal(new URL(kor.href, 'https://x/').searchParams.get('dictation'), '겨울방학 1회 (1. 기분을 말해요)');
  assert.deepEqual([eng.text, eng.cells.map((c) => c.name)], ['기초 1단원', ['단어', '소리']]);
  assert.deepEqual([math.text, math.total, math.href], ['9까지의 수 · 0/7관', 9, 'kids/subjects/math/number9.html']);
  [kor, eng, math] = rowsOf({ child: 'minseo', rec: { v: 1, d: { '1-2#1': ['261228'], '1-2#2': ['261230'] }, e: { '기초#1': ['261229', '261230'] }, m: { clock: ['', '261230'] } } });
  assert.deepEqual([kor.text, kor.done, kor.mark], ['다음은 받아쓰기 10회', 2, 'done']);
  assert.deepEqual([eng.text, eng.done, eng.mark], ['다음은 기초 2단원', 1, 'done']);
  assert.deepEqual([math.text, math.done, math.mark], ['시계와 규칙 · 1/4관', 0, 'done']);
  assert.equal(rowsOf({ child: 'minseo', rec: { v: 1, d: { '1-2#1': ['261228'], '1-2#2': ['261228'], '1-2#10': ['261228'] } } })[0].text, '모두 마쳤어요!');
});

const G = load(['kids/subjects/math/js/arithmetic_goals.js']).ArithmeticGoals;
test('수학 표는 진짜 탐험관과 열쇠·관 수가 같고, 그 화면들은 방학 기록을 싣는다', () => {
  for (const m of P.MATH) {
    const cpa = { addition_concept: false, subtraction_concept: true }[m.file];
    const config = cpa === undefined ? unitPage(m.file, { child: 'minseo' }).config : { key: G.keyOf(cpa), labs: G.goalsOf(cpa) };
    assert.equal(config.key, m.key, m.file);
    assert.equal(config.labs.length, m.labs, m.file);
    const html = read(`${MATH}${m.file}.html`);
    assert.ok(html.indexOf('core/inventory-note.js') > 0 && html.indexOf('js/vacation_record.js') > html.indexOf('core/inventory-note.js'), m.file);
  }
});

test('민수 「남는 날에 하기」: 진짜 관과 맞고, 13관 수·오늘 표시·다음 할 것을 바꾸지 않는다', () => {
  const config = unitPage('ranges_estimation', { child: 'minsu' }).config;
  for (const m of P.MATH_EXTRA) {
    assert.equal(config.key, m.key);
    assert.equal(config.labs[m.lab - 1].title, `${m.lab}관 ${m.title}`);
    assert.ok(!P.MATH_MINSU.some((x) => x.key === m.key));
  }
  const html = read(`${MATH}ranges_estimation.html`);
  assert.ok(html.indexOf('core/inventory-note.js') > 0 && html.indexOf('js/vacation_record.js') > html.indexOf('core/inventory-note.js'));
  assert.ok(html.indexOf('js/vacation_record.js') < html.indexOf('math_explorer-shell.js'));
  const rec = { v: 1, m: { range52: ['', '261230'] } };
  const math = rowsOf({ child: 'minsu', rec })[2];
  assert.deepEqual([math.done, math.total, math.mark, math.text], [0, 13, 'none', '3-1 덧셈과 뺄셈 4관 · 받아내림 두 번']);
  assert.deepEqual(plain(P.extras('minsu', rec)).map((x) => [x.title, x.done, x.paper, x.href]), [
    ['올림', true, '1~2쪽', 'kids/subjects/math/ranges_estimation.html?tab=2'],
    ['버림', false, '3~4쪽', 'kids/subjects/math/ranges_estimation.html?tab=3']
  ]);
  assert.equal(P.extras('minseo', rec).length, 0);
});

test('민수 수학 13관 표는 진짜 탐험관과 열쇠·관 번호·관 이름이 같고, 9개 화면 모두 방학 기록을 싣는다', () => {
  assert.equal(P.MATH_MINSU.length, 13);
  const configs = new Map();
  for (const m of P.MATH_MINSU) {
    if (!configs.has(m.file)) configs.set(m.file, unitPage(m.file, { child: 'minsu' }).config);
    const config = configs.get(m.file);
    assert.equal(config.key, m.key, m.file);
    const lab = config.labs[m.lab - 1];
    assert.ok(lab, `${m.file} ${m.lab}관`);
    assert.equal(lab.title, `${m.lab}관 ${m.title}`, `${m.file} ${m.lab}관`);
    const html = read(`${MATH}${m.file}.html`);
    assert.ok(html.indexOf('core/inventory-note.js') > 0 && html.indexOf('js/vacation_record.js') > html.indexOf('core/inventory-note.js'), m.file);
    assert.ok(html.indexOf('js/vacation_record.js') < html.indexOf('math_explorer-shell.js'), m.file);
  }
});

test('탐험관 주소 ?tab=N: 카드에서 오면 정해진 관을 바로 열고 주소에서 지우며, 잘못된 값은 평소대로 연다', () => {
  const openAt = (search, { doneFirst = false, due = -1, rememberTab = false } = {}) => {
    const pg = unitPage('add_sub_three', { child: 'minsu' });
    const replaced = [];
    pg.win.URLSearchParams = URLSearchParams;
    pg.win.location = { pathname: '/kids/subjects/math/add_sub_three.html', search, hash: '#top' };
    pg.win.history = { replaceState: (_s, _t, url) => replaced.push(url) };
    if (doneFirst) {
      pg.win.localStorage.setItem('currentUser', 'son');
      pg.win.localStorage.setItem('currentUserName', '민수');
      pg.win.localStorage.setItem('math_add3_progress_minsu', JSON.stringify({
        v: 1, done: { '1관 받아올림 한 번': '2026-12-29' }, today: { d: '2026-12-30', labs: [], q: [], bonus: [] }, quiz: { solved: [], laps: 0 }
      }));
    }
    if (due >= 0) pg.win.MathDrill.dueTab = () => due;
    pg.mount({ ...pg.config, rememberTab });
    const active = pg.nodes.mxTabs.children.findIndex((b) => b.cls.has('active'));
    return { active, replaced };
  };
  // 카드에서 4관 요청 → 4관(인덱스 3)이 열리고 ?tab=4는 주소에서 지워진다
  assert.deepEqual(openAt('?tab=4', { doneFirst: true, due: 1 }), { active: 3, replaced: ['/kids/subjects/math/add_sub_three.html#top'] });
  // 다른 쿼리 파라미터가 있으면 tab만 지운다
  assert.deepEqual(openAt('?foo=1&tab=4'), { active: 3, replaced: ['/kids/subjects/math/add_sub_three.html?foo=1#top'] });
  // 그냥 열면 다시 만날 문제가 있는 관 → 없으면 안 마친 첫 관
  assert.deepEqual(openAt('', { doneFirst: true, due: 2 }), { active: 2, replaced: [] });
  assert.deepEqual(openAt('', { doneFirst: true }), { active: 1, replaced: [] });
  // 없는 관 번호·숫자 아닌 값이 와도 깨지지 않고 평소대로 열리며 주소에서 tab을 지운다
  for (const bad of ['?tab=0', '?tab=99', '?tab=-1', '?tab=abc', '?tab=1.5', '?tab=']) {
    assert.deepEqual(openAt(bad, { doneFirst: true, due: 2 }), { active: 2, replaced: ['/kids/subjects/math/add_sub_three.html#top'] }, bad);
  }
});

test('탐험관에서 관을 마치면 그 관이 적히고, 부모는 적히지 않는다', () => {
  const pg = unitPage('number9', { child: 'minseo' });
  const got = [];
  pg.win.VacationRecord = { mark: (items) => got.push(...plain(items)) };
  const labs = pg.config.labs;
  const finish = (name) => pg.win.MathExplorer.openProgress({ key: 'n9', labs, storage: storageOf({ currentUser: 'daughter', currentUserName: name }) }).markLab(2);
  finish('민서');
  assert.deepEqual(got, [{ g: 'm', c: 'n9', i: 2 }]);
  finish('엄마');
  assert.equal(got.length, 1);
});

test('덧셈·뺄셈 탐험대: 정한 횟수를 채워야 한 관, 한 번만 적고 보석은 주지 않는다', () => {
  const pg = unitPage('number9', { child: 'minseo' });
  const got = [];
  pg.win.VacationRecord = { mark: (items) => got.push(...plain(items)) };
  const storage = storageOf({ currentUser: 'daughter', currentUserName: '민서' });
  const tabs = {};
  const open = () => {
    const goals = G.goalsOf(true);
    goals.forEach((g) => { tabs[g.id] = { dataset: {}, textContent: g.name }; });
    const note = {};
    return Object.assign(G.create({ goals, note, tabOf: (id) => tabs[id], progress: pg.win.MathExplorer.openProgress({ key: G.keyOf(true), labs: goals, storage, reward: false }) }), { note });
  };
  const page = open();
  page.show('train');
  page.hit('train'); page.hit('train');
  assert.deepEqual(got, []);
  assert.match(page.note.textContent, /지금 2번/);
  for (let i = 0; i < 4; i += 1) page.hit('train');
  assert.deepEqual(got, [{ g: 'm', c: 'cpa_sub', i: 1 }]);
  assert.equal(tabs.train.textContent, '세 수 기차 ✅');
  assert.match(page.note.textContent, /마쳤어요/);
  page.hit('story');
  assert.equal(got.length, 1, '뺄셈에는 문장제가 없다');
  page.show('ten');
  assert.equal(page.note.hidden, true);
  assert.equal(pg.calls.grant, 0);
  open();
  assert.deepEqual([tabs.train.textContent, tabs.quiz.textContent], ['세 수 기차 ✅', '개념 퀴즈'], '다음에 열어도 ✅가 남는다');
});

test('덧셈·뺄셈 탐험대: 활동이 끝나는 자리마다 신호를 보낸다', () => {
  const js = ['cpa', 'lessons', 'bingo'].map((f) => read(`${MATH}js/arithmetic_${f}.js`)).join('\n');
  assert.match(read(`${MATH}js/math_bingo.js`), /ctx\.complete\(\);\s+if \(typeof ctx\.onRound === 'function'\) ctx\.onRound\(\);/, '오늘 이미 한 판 했어도 부른다');
  for (const g of G.goalsOf(false)) assert.match(js, new RegExp(`(goal|hit)\\('${g.id}'\\)`), g.id);
  for (const m of ['addition_concept', 'subtraction_concept']) {
    const html = read(`${MATH}${m}.html`);
    assert.ok(html.indexOf('js/arithmetic_goals.js') > html.indexOf('math_explorer-shell.js') && html.indexOf('js/arithmetic_goals.js') < html.indexOf('js/arithmetic_cpa.js'), m);
    G.goalsOf(m === 'subtraction_concept').forEach((g) => assert.ok(html.includes(`data-panel="panel-${g.id}"`), g.id));
  }
});

test('부르는 자리와 싣는 차례', () => {
  assert.match(read('kids/js/english_common.js'), /VacationRecord\?\.markEnglish\(activeSectionData, currentMissionType, selectedEnglishGrade\)/);
  assert.match(read('kids/js/english_chat.js'), /VacationRecord\?\.markPassage\(activePassage\)/);
  assert.match(read('kids/core/reading_engine.js'), /activeSubject === '영어'\) window\.VacationRecord\?\.markPassage\(activePassage\)/);
  for (const page of ['kids/subjects/english/english.html', 'kids/subjects/korean/korean.html', 'lobby.html']) {
    const html = read(page);
    assert.ok(html.indexOf('core/inventory-note.js') > 0 && html.indexOf('js/vacation_record.js') > html.indexOf('core/inventory-note.js'), page);
  }
  const lobby = read('lobby.html');
  assert.ok(lobby.indexOf('js/lobby_vacation_plan.js') < lobby.indexOf('js/lobby_controller.js'));
  for (const id of ['Minsu', 'Minseo']) assert.ok(lobby.indexOf(`vacationPlan${id}`) < lobby.indexOf(`todayPath${id}`), id);
});
