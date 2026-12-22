// 5분 퀘스트 수학 단원 고르기 (QuestMathUnits) — docs/quest_math_units_spec.md §6
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { root, read } from './split-rules.mjs';

const require = createRequire(import.meta.url);
const QMU = require(path.join(root, 'kids/subjects/quest/quest-math-units.js'));
require(path.join(root, 'kids/subjects/math/js/math_explorer-quiz.js'));
const MEQ = globalThis.MathExplorerQuiz; // module.exports 없이 전역으로만 내보냄

// 시드 난수 (같은 결과 재현)
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function mkItems(grade, unit, n, prefix) {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${i}`, grade, unit, title: `Q${String(i + 1).padStart(2, '0')}`,
    q: `${grade} ${unit} 문제 ${i + 1}`, choices: ['가', '나', '다'], answerIndex: i % 3, explain: `해설 ${i + 1}`
  }));
}
const ITEMS = [
  ...mkItems('5-1', '1. 자연수의 혼합 계산', 12, 'e'),
  ...mkItems('4-2', '10. 열째', 12, 'c'),
  ...mkItems('4-2', '2. 삼각형', 4, 'b'),
  ...mkItems('4-2', '1. 분수의 덧셈과 뺄셈', 12, 'a'),
  ...mkItems('6-2', '6. 원기둥, 원뿔, 구', 12, 'f')
];
const K = (g, u) => QMU.makeKey(g, u);
const KA = K('4-2', '1. 분수의 덧셈과 뺄셈');
const KB = K('4-2', '2. 삼각형');
const KC = K('4-2', '10. 열째');
const KE = K('5-1', '1. 자연수의 혼합 계산');
const KF = K('6-2', '6. 원기둥, 원뿔, 구');

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    get size() { return m.size; }
  };
}

test('1. 열쇠 만들기·나누기·가리기', () => {
  assert.equal(KA, '4-2::1. 분수의 덧셈과 뺄셈');
  assert.deepEqual(QMU.parseKey(KF), { grade: '6-2', unit: '6. 원기둥, 원뿔, 구' });
  assert.equal(QMU.parseKey('division'), null);
  assert.equal(QMU.isKey(KA), true);
  for (const v of ['division', 'fraction', '', null, undefined, '4-2::', '4-2:: 가', '::1. 가', 'L9', '42::1. 가']) assert.equal(QMU.isKey(v), false, String(v));
  assert.deepEqual(QMU.toKeys([KA, 'division', KA, KB]), [KA, KB]);
  assert.deepEqual(QMU.toKeys(`${KA}|${KE}`), [KA, KE]);
  assert.deepEqual(QMU.toKeys('division'), []);
  assert.equal(QMU.MAX_UNITS, 6);
  assert.equal(QMU.unitLabel(KA), '4-2 1. 분수의 덧셈과 뺄셈');
});

test('2. 단원 목록: 학년 순, 같은 학년 안은 번호 순(2. < 10.), 문항 수', () => {
  const units = QMU.listUnits(ITEMS);
  assert.deepEqual(units.map(u => u.key), [KA, KB, KC, KE, KF]);
  assert.deepEqual(units.map(u => u.count), [12, 4, 12, 12, 12]);
  assert.deepEqual(units[0], { key: KA, grade: '4-2', unit: '1. 분수의 덧셈과 뺄셈', count: 12 });
});

test('3. 다음 단원: 학년 경계를 넘고, 마지막은 없음', () => {
  const units = QMU.listUnits(ITEMS);
  assert.equal(QMU.nextUnitKey(units, KA), KB);
  assert.equal(QMU.nextUnitKey(units, KC), KE);
  assert.equal(QMU.nextUnitKey(units, KF), null);
  assert.equal(QMU.nextUnitKey(units, '9-9::없음'), null);
});

test('4. 출제: 단원 3개면 1~3번이 단원마다 하나씩, 중복 없음, 5번은 다음 단원 맛보기', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const quest = QMU.buildQuest({ items: ITEMS, keys: [KA, KB, KE], queue: [], rng: seeded(seed) });
    assert.ok(quest, `seed ${seed}`);
    const qs = quest.questions;
    assert.equal(qs.length, 5);
    assert.deepEqual(new Set(qs.slice(0, 3).map(q => q.unitKey)), new Set([KA, KB, KE]), `seed ${seed}`);
    assert.equal(new Set(qs.map(q => q.id)).size, 5, `중복 seed ${seed}`);
    assert.ok(qs.slice(0, 4).every(q => !q.isPreview));
    // 담은 단원 중 차례가 가장 뒤 = 5-1 → 다음 = 6-2
    assert.equal(qs[4].isPreview, true);
    assert.equal(qs[4].unitKey, KF);
    for (const q of qs) {
      assert.equal(q.source, 'notion_math_unit');
      assert.equal(q.subject, 'math');
      assert.equal(q.targetChild, 'minsu');
      assert.ok(q.id.startsWith('mu_'));
      assert.ok(Array.isArray(q.options) && q.options.length === 3);
      assert.ok(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length);
      assert.ok(q.formula.includes(QMU.parseKey(q.unitKey).grade));
      assert.ok(q.hint.startsWith('해설'));
    }
  }
});

test('4-1. 단원 하나(4제뿐)·마지막 단원: 맛보기 없이도 5문항, 4제 단원은 다음 단원 맛보기', () => {
  const one = QMU.buildQuest({ items: ITEMS, keys: [KB], queue: [], rng: seeded(3) });
  assert.equal(one.questions.length, 5);
  assert.equal(one.questions.slice(0, 4).filter(q => q.unitKey === KB).length, 4);
  assert.equal(new Set(one.questions.slice(0, 4).map(q => q.id)).size, 4);
  assert.equal(one.questions[4].unitKey, KC);
  assert.equal(one.questions[4].isPreview, true);

  const last = QMU.buildQuest({ items: ITEMS, keys: [KF], queue: [], rng: seeded(5) });
  assert.equal(last.questions.length, 5);
  assert.ok(last.questions.every(q => q.unitKey === KF && !q.isPreview));
  assert.equal(new Set(last.questions.map(q => q.id)).size, 5);
});

test('4-2. 제목: 단원 하나면 단원 이름, 여럿이면 N개 섞기', () => {
  const one = QMU.buildQuest({ items: ITEMS, keys: [KA], queue: [], rng: seeded(1), brand: '수학 분쇄 던전' });
  assert.equal(one.title, '수학 분쇄 던전 · 4-2 1. 분수의 덧셈과 뺄셈');
  const many = QMU.buildQuest({ items: ITEMS, keys: [KA, KE], queue: [], rng: seeded(1), brand: '수학 분쇄 던전' });
  assert.equal(many.title, '수학 분쇄 던전 · 수학 단원 2개 섞기');
});

test('5. 4번: 오답 큐의 첫 유효 문항(1~3번과 같은 문제는 건너뜀)', () => {
  const wrong = { id: 'mu_zz', q: '큐에 있던 문제', options: ['1', '2', '3'], answer: 1, hint: 'h', source: 'notion_math_unit', subject: 'math', targetChild: 'minsu', unitKey: KA };
  const bad = { id: 'x', q: '다른 아이 문제', options: ['a', 'b'], answer: 0, source: 'notion_math_unit', subject: 'math', targetChild: 'minseo' };
  const isValid = q => q.targetChild !== 'minseo';
  const other = { ...wrong, id: 'mu_yy', q: '뺀 단원 문제', unitKey: KF };
  const stat = { id: 's1', q: '옛 정적 문제', options: ['1', '2'], answer: 0 };
  const quest = QMU.buildQuest({ items: ITEMS, keys: [KA, KE], queue: [bad, other, stat, wrong], rng: seeded(9), isValid });
  assert.equal(quest.questions[3].q, '큐에 있던 문제');
  const none = QMU.buildQuest({ items: ITEMS, keys: [KA, KE], queue: [other, stat], rng: seeded(9), isValid });
  assert.ok(none.questions.slice(0, 4).every(q => q.unitKey === KA || q.unitKey === KE));
  assert.equal(quest.questions.length, 5);
});

test('5-1. 맛보기에서 틀려 큐에 든 문항은 4번에서 보통 문항(하트·보너스 규칙), 같은 지문은 한 판에 한 번', () => {
  const wrongPreview = { id: 'mu_pv', q: '맛보기였던 문제', options: ['1', '2', '3'], answer: 1, source: 'notion_math_unit', subject: 'math', targetChild: 'minsu', unitKey: KA, isPreview: true };
  const quest = QMU.buildQuest({ items: ITEMS, keys: [KA], queue: [wrongPreview], rng: seeded(3) });
  assert.equal(quest.questions[3].q, '맛보기였던 문제');
  assert.equal(quest.questions[3].isPreview, undefined);
  assert.equal(wrongPreview.isPreview, true, '큐 원본은 건드리지 않음');
  // 노션에 지문이 같은 다른 행(id만 다름)이 있어도 한 판에 겹치지 않음
  const twins = [...mkItems('3-1', '1. 덧셈', 4, 't'), ...mkItems('3-1', '1. 덧셈', 4, 'u')];
  const q2 = QMU.buildQuest({ items: twins, keys: [K('3-1', '1. 덧셈')], rng: seeded(5), queue: [] });
  const firstFour = q2.questions.slice(0, 4).map(q => q.q);
  assert.equal(new Set(firstFour).size, 4);
});

test('5-2. 문항 검사: 빈 지문·id 없음·정답 번호가 보기 밖이면 빠지고, 단원 앞뒤 공백은 정리', () => {
  const base = mkItems('3-2', '2. 나눗셈', 1, 'v')[0];
  const bads = [{ ...base, q: '  ' }, { ...base, id: undefined }, { ...base, answerIndex: 3 }, { ...base, answerIndex: 1.5 }, { ...base, unit: 7 }];
  for (const b of bads) assert.equal(QMU.listUnits([b]).length, 0, JSON.stringify(b));
  assert.equal(QMU.listUnits([base]).length, 1);
});

test('6. 노션에서 사라진 단원은 빼고, 모두 없으면 null', () => {
  const gone = K('3-1', '9. 사라진 단원');
  const quest = QMU.buildQuest({ items: ITEMS, keys: [gone, KE], queue: [], rng: seeded(2) });
  assert.ok(quest.questions.slice(0, 4).every(q => q.unitKey === KE));
  assert.deepEqual(quest.keys, [KE]);
  assert.equal(QMU.buildQuest({ items: ITEMS, keys: [gone], queue: [], rng: seeded(2) }), null);
  assert.equal(QMU.buildQuest({ items: [], keys: [KA], queue: [], rng: seeded(2) }), null);
});

function notionPage(it) {
  const rt = s => [{ plain_text: s }];
  return {
    id: it.id,
    properties: {
      '이름': { type: 'title', title: rt(it.title) },
      '학년': { type: 'select', select: { name: it.grade } },
      '단원': { type: 'rich_text', rich_text: rt(it.unit) },
      '퀴즈 질문': { type: 'rich_text', rich_text: rt(it.q) },
      '보기 1~4': { type: 'rich_text', rich_text: rt(it.choices.join('\n')) },
      '정답': { type: 'number', number: it.answerIndex + 1 },
      '해설': { type: 'rich_text', rich_text: rt(it.explain) }
    }
  };
}

test('7·8. 보관본·조회: 오늘 보관본이면 조회 0번, 쪽 이어 받기, 실패면 지난 보관본, 둘 다 없으면 null', async () => {
  // 오늘 보관본 → 조회 안 함
  let calls = 0;
  const failFetch = () => { calls++; return Promise.reject(new Error('offline')); };
  const today = () => '2026-12-10';
  const s1 = memStorage({ [QMU.CACHE_KEY]: JSON.stringify({ date: '2026-12-10', items: ITEMS }) });
  const r1 = await QMU.loadItems({ storage: s1, fetchImpl: failFetch, today });
  assert.equal(calls, 0);
  assert.equal(r1.from, 'cache');
  assert.equal(r1.items.length, ITEMS.length);

  // 날짜 지난 보관본 + 조회 실패 → 지난 보관본
  const s2 = memStorage({ [QMU.CACHE_KEY]: JSON.stringify({ date: '2026-12-01', items: ITEMS }) });
  const r2 = await QMU.loadItems({ storage: s2, fetchImpl: failFetch, today });
  assert.equal(r2.from, 'stale');
  assert.equal(r2.items.length, ITEMS.length);

  // 아무것도 없음 + 실패 → null
  assert.equal(await QMU.loadItems({ storage: memStorage(), fetchImpl: failFetch, today }), null);

  // 두 쪽 이어 받기: 두 번째 요청에 start_cursor
  const bodies = [];
  const pages = [ITEMS.slice(0, 30).map(notionPage), ITEMS.slice(30).map(notionPage)];
  const okFetch = (url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    const i = body.start_cursor ? 1 : 0;
    return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: pages[i], has_more: i === 0, next_cursor: i === 0 ? 'CUR1' : null }) });
  };
  const s3 = memStorage();
  const r3 = await QMU.loadItems({ storage: s3, fetchImpl: okFetch, today, force: true });
  assert.equal(r3.from, 'notion');
  assert.equal(r3.items.length, ITEMS.length);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].start_cursor, 'CUR1');
  assert.equal(bodies[0].page_size, 100);
  const filt = JSON.stringify(bodies[0].filter);
  assert.ok(filt.includes('"수학"') && filt.includes('"탐구퀴즈"') && filt.includes('과목') && filt.includes('구역'));
  const saved = JSON.parse(s3.getItem(QMU.CACHE_KEY));
  assert.equal(saved.date, '2026-12-10');
  assert.equal(saved.items.length, ITEMS.length);
  assert.ok(saved.items.every(it => it.grade && it.unit));

  // 오늘 보관본이 있어도 force면 새로 조회
  calls = 0;
  const r4 = await QMU.loadItems({ storage: s1, fetchImpl: failFetch, today, force: true });
  assert.equal(calls, 1);
  assert.equal(r4.from, 'stale');
});

test('7-1. loadQuest: 열쇠가 아니면 조회 없이 null, 열쇠면 5문항', async () => {
  let calls = 0;
  const f = () => { calls++; return Promise.reject(new Error('x')); };
  const storage = memStorage({ [QMU.CACHE_KEY]: JSON.stringify({ date: '2026-12-10', items: ITEMS }) });
  assert.equal(await QMU.loadQuest('division', { storage, fetchImpl: f, today: () => '2026-12-10' }), null);
  assert.equal(calls, 0);
  const quest = await QMU.loadQuest(`${KA}|${KE}`, { storage, fetchImpl: f, today: () => '2026-12-10', rng: seeded(4), queue: [] });
  assert.equal(quest.questions.length, 5);
  assert.equal(calls, 0);
});

test('7-2. 중간 쪽 실패면 보관 안 함, 기다림 제한을 넘겨도 조회가 끝나면 보관', async () => {
  const today = () => '2026-12-10';
  const p0 = ITEMS.slice(0, 30).map(notionPage);
  const halfFail = (url, init) => (JSON.parse(init.body).start_cursor
    ? Promise.reject(new Error('2쪽 실패'))
    : Promise.resolve({ ok: true, json: () => Promise.resolve({ results: p0, has_more: true, next_cursor: 'C' }) }));
  const s1 = memStorage();
  assert.equal(await QMU.loadItems({ storage: s1, fetchImpl: halfFail, today, force: true }), null);
  assert.equal(s1.getItem(QMU.CACHE_KEY), null);

  const slow = () => new Promise(res => setTimeout(() => res({ ok: true,
    json: () => Promise.resolve({ results: ITEMS.map(notionPage), has_more: false, next_cursor: null }) }), 60));
  const s2 = memStorage();
  assert.equal(await QMU.loadItems({ storage: s2, fetchImpl: slow, today, budgetMs: 10 }), null);
  await new Promise(res => setTimeout(res, 150));
  const saved = JSON.parse(s2.getItem(QMU.CACHE_KEY));
  assert.equal(saved.items.length, ITEMS.length);
});

test('7-4. 노션 응답이 이상하면(results 없음·이어 받을 표시 없음) 반쪽 목록을 보관하지 않음', async () => {
  const today = () => '2026-12-10';
  const p0 = ITEMS.slice(0, 30).map(notionPage);
  const noResults = (url, init) => Promise.resolve({ ok: true, json: () => Promise.resolve(JSON.parse(init.body).start_cursor
    ? { object: 'error', message: '이상' } : { results: p0, has_more: true, next_cursor: 'C' }) });
  const s1 = memStorage();
  assert.equal(await QMU.loadItems({ storage: s1, fetchImpl: noResults, today, force: true }), null);
  assert.equal(s1.getItem(QMU.CACHE_KEY), null);
  let calls = 0;
  const noCursor = () => { calls += 1; return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: p0, has_more: true, next_cursor: null }) }); };
  const s2 = memStorage();
  assert.equal(await QMU.loadItems({ storage: s2, fetchImpl: noCursor, today, force: true }), null);
  assert.equal(calls, 1, '같은 1쪽을 되풀이해 받지 않음');
  assert.equal(s2.getItem(QMU.CACHE_KEY), null);
});

test('11. 부등호·& 글자 실체, 이상한 행은 목록·출제에서 빠짐', () => {
  const odd = [
    { id: 'z1', grade: '4-1', unit: '1. 큰 수', title: 'Q01', q: '9억 < 8억 9999만 맞나요? A&B', choices: ['>', '<', '='], answerIndex: 0, explain: '5조 > 4조' },
    { id: 'z2', grade: '공통', unit: '1. 이상', title: 'Q01', q: 'x', choices: ['a', 'b'], answerIndex: 0, explain: '' },
    { id: 'z3', grade: '4-1', unit: '  ', title: 'Q01', q: 'y', choices: ['a', 'b'], answerIndex: 0, explain: '' }
  ];
  assert.deepEqual(QMU.listUnits(odd).map(u => u.key), [QMU.makeKey('4-1', '1. 큰 수')]);
  const q = QMU.toQuestion(odd[0], false);
  assert.equal(q.q, '9억 &lt; 8억 9999만 맞나요? A&amp;B');
  assert.deepEqual(q.options, ['&gt;', '&lt;', '=']);
  assert.equal(q.hint, '5조 &gt; 4조');
  assert.ok(!q.formula.includes('<'));
  assert.equal(q.isPreview, undefined);
  assert.equal(QMU.toQuestion(odd[0], true).isPreview, true);
});

test('7-3. 담은 열쇠가 오늘 보관본에 없으면 한 번 새로 조회한다', async () => {
  const today = () => '2026-12-10';
  const fresh = [...ITEMS, ...mkItems('3-1', '1. 덧셈과 뺄셈', 12, 'n')];
  let calls = 0;
  const f = () => { calls++; return Promise.resolve({ ok: true, json: () => Promise.resolve({ results: fresh.map(notionPage), has_more: false, next_cursor: null }) }); };
  const storage = memStorage({ [QMU.CACHE_KEY]: JSON.stringify({ date: '2026-12-10', items: ITEMS }) });
  const NEW = K('3-1', '1. 덧셈과 뺄셈');
  const quest = await QMU.loadQuest(NEW, { storage, fetchImpl: f, today, rng: seeded(1), queue: [] });
  assert.equal(calls, 1);
  assert.ok(quest.questions.slice(0, 4).every(q => q.unitKey === NEW));
  calls = 0;
  await QMU.loadQuest(KA, { storage, fetchImpl: f, today, rng: seeded(1), queue: [] });
  assert.equal(calls, 0);
  // 노션에서 지워진 단원: 강제 조회는 하루 한 번만 (매 판 기다리지 않음)
  const GONE = K('2-1', '9. 지운 단원');
  calls = 0;
  await QMU.loadQuest(`${KA}|${GONE}`, { storage, fetchImpl: f, today, rng: seeded(1), queue: [] });
  await QMU.loadQuest(`${KA}|${GONE}`, { storage, fetchImpl: f, today, rng: seeded(1), queue: [] });
  assert.equal(calls, 0, '오늘 이미 한 번 강제 조회함');
  await QMU.loadQuest(`${KA}|${GONE}`, { storage, fetchImpl: f, today: () => '2026-12-11', rng: seeded(1), queue: [] });
  assert.ok(calls >= 1, '다음 날엔 다시 한 번');
});

test('10. buildQuizFromPages가 학년·단원을 채운다', () => {
  const out = MEQ.buildQuizFromPages(ITEMS.slice(0, 2).map(notionPage));
  assert.equal(out.length, 2);
  assert.equal(out[0].grade, '5-1');
  assert.equal(out[0].unit, '1. 자연수의 혼합 계산');
});

test('9. 엔진: notion_math_unit 문항이 오답 큐에 칸을 지닌 채 들어가고 유효성 검사를 통과', () => {
  const storage = memStorage();
  const win = { localStorage: storage, console };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage: storage, console, Date, Math, JSON });
  vm.runInContext(read('kids/subjects/quest/quest_engine.js'), ctx);
  const quest = QMU.buildQuest({ items: ITEMS, keys: [KA], queue: [], rng: seeded(7) });
  const q = win.withShuffledOptions(quest.questions[0]);
  assert.equal(q.options[q.answer], quest.questions[0].options[quest.questions[0].answer]);
  win.recordWrongItem('minsu', 'math', q);
  const queue = win.getAdaptiveQueue('minsu', 'math');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].source, 'notion_math_unit');
  assert.equal(queue[0].unitKey, KA);
  assert.equal(win.isValidQuestionForChild('minsu', 'math', queue[0]), true);
  assert.equal(win.isValidQuestionForChild('minseo', 'math', queue[0]), false);
  // 보관된 오답이 망가졌으면(보기 1개·정답 번호가 보기 밖) 4번에 내지 않음
  assert.equal(win.isValidQuestionForChild('minsu', 'math', { ...queue[0], options: ['하나'] }), false);
  assert.equal(win.isValidQuestionForChild('minsu', 'math', { ...queue[0], answer: queue[0].options.length }), false);
});

test('러너·화면 연결: 스크립트 로드와 bootQuest 분기', () => {
  for (const html of ['quest_runner.html', 'monster_lab.html']) {
    const src = read(html);
    assert.match(src, /kids\/subjects\/math\/js\/math_explorer-quiz\.js\?v=/, html);
    assert.match(src, /kids\/subjects\/quest\/quest-math-units\.js\?v=/, html);
  }
  assert.match(read('monster_lab.html'), /kids\/subjects\/quest\/quest-math-picker\.js\?v=/);
  const runner = read('kids/subjects/quest/quest-runner.js');
  assert.match(runner, /currentQuest = await global\.QuestMathUnits\.swapRunnerQuest\(\{[^}]*isMinseo,\s*subj: currentSubj,\s*unit: currentUnit,\s*mathMode:/);
});

test('13. 2단계 두루 복습(buildReviewQuest): maxGrade 이하 단원 분산·4번 오답 큐·5번 다음 학기 맛보기', () => {
  const wrong = { id: 'mu_rev1', q: '두루복습 오답', options: ['1', '2', '3'], answer: 0, hint: 'h', source: 'notion_math_unit', subject: 'math', targetChild: 'minsu', unitKey: KB };
  const overMax = { ...wrong, id: 'mu_over', q: '범위 밖 6-2 오답', unitKey: KF };
  for (let seed = 1; seed <= 20; seed++) {
    const q = QMU.buildReviewQuest({ items: ITEMS, maxGrade: '5-1', queue: [overMax, wrong], rng: seeded(seed), brand: '수학 분쇄 던전' });
    assert.ok(q, `seed ${seed}`);
    assert.equal(q.mode, 'review');
    assert.equal(q.maxGrade, '5-1');
    assert.equal(q.title, '수학 분쇄 던전 · 수학 두루 복습 (~5-1)');
    assert.equal(q.questions.length, 5);
    assert.equal(new Set(q.questions.map(x => x.id)).size, 5);
    // 1~3번은 서로 다른 단원, 모두 5-1 이하
    assert.equal(new Set(q.questions.slice(0, 3).map(x => x.unitKey)).size, 3);
    assert.ok(q.questions.slice(0, 3).every(x => QMU.parseKey(x.unitKey).grade <= '5-1'));
    // 4번은 범위 내 오답 큐(KB) — 6-2(overMax)는 무시됨
    assert.equal(q.questions[3].q, '두루복습 오답');
    // 5번은 5-1보다 위(6-2) 맛보기
    assert.equal(q.questions[4].isPreview, true);
    assert.equal(q.questions[4].unitKey, KF);
  }
  // maxGrade가 비어 있으면 전체 단원, 모든 문항보다 낮으면(안 배운 단원 방지) null 반환
  const all = QMU.buildReviewQuest({ items: ITEMS, maxGrade: '', queue: [], rng: seeded(2), brand: '수학' });
  assert.equal(all.title, '수학 · 수학 두루 복습');
  assert.equal(all.questions.length, 5);
  assert.equal(QMU.buildReviewQuest({ items: ITEMS, maxGrade: '1-1', queue: [], rng: seeded(2) }), null);
  assert.equal(QMU.buildReviewQuest({ items: [] }), null);
});

test('14. swapRunnerQuest: mathMode=review면 두루 복습 판, 민서·타과목은 그대로', async () => {
  const base = { title: '수학 분쇄 던전 · 두 자릿수 나눗셈', icon: '🧮', questions: [{ q: '정적' }] };
  const storage = memStorage({ [QMU.CACHE_KEY]: JSON.stringify({ date: '2026-12-10', items: ITEMS }) });
  const g = globalThis;
  const saved = { ls: g.localStorage, q: g.getAdaptiveQueue, v: g.isValidQuestionForChild, s: g.withShuffledOptions };
  let shuffled = 0;
  g.localStorage = storage;
  g.getAdaptiveQueue = () => [];
  g.isValidQuestionForChild = () => true;
  g.withShuffledOptions = q => { shuffled++; return q; };
  try {
    assert.equal(await QMU.swapRunnerQuest({ isMinseo: true, subj: 'math', unit: 'division', mathMode: 'review', quest: base }), base);
    const rev = await QMU.swapRunnerQuest({ isMinseo: false, subj: 'math', unit: 'division', mathMode: 'review', maxGrade: '5-1', quest: base });
    assert.equal(rev.title, '수학 분쇄 던전 · 수학 두루 복습 (~5-1)');
    assert.equal(rev.questions.length, 5);
    assert.equal(shuffled, 5);
  } finally {
    g.localStorage = saved.ls; g.getAdaptiveQueue = saved.q; g.isValidQuestionForChild = saved.v; g.withShuffledOptions = saved.s;
  }
});

test('swapRunnerQuest: 민수 수학 열쇠면 노션 판(보기 섞음), 그 밖엔 받은 판 그대로', async () => {
  const base = { title: '수학 분쇄 던전 · 두 자릿수 나눗셈', icon: '🧮', questions: [{ q: '정적' }] };
  const storage = memStorage({ [QMU.CACHE_KEY]: JSON.stringify({ date: '2026-12-10', items: ITEMS }) });
  const g = globalThis;
  const saved = { ls: g.localStorage, q: g.getAdaptiveQueue, v: g.isValidQuestionForChild, s: g.withShuffledOptions };
  let shuffled = 0;
  g.localStorage = storage;
  g.getAdaptiveQueue = () => [];
  g.isValidQuestionForChild = () => true;
  g.withShuffledOptions = q => { shuffled++; return q; };
  try {
    // 민서도 열쇠면 노션 판 (자세한 계약은 minseo-math-units.test.mjs), 옛 정적 값은 받은 판 그대로
    assert.equal(await QMU.swapRunnerQuest({ isMinseo: true, subj: 'math', unit: 'addsub', quest: base }), base);
    assert.equal(await QMU.swapRunnerQuest({ isMinseo: false, subj: 'english', unit: KA, quest: base }), base);
    assert.equal(await QMU.swapRunnerQuest({ isMinseo: false, subj: 'math', unit: 'division', quest: base }), base);
    const out = await QMU.swapRunnerQuest({ isMinseo: false, subj: 'math', unit: `${KA}|${KE}`, quest: base });
    assert.equal(out.title, '수학 분쇄 던전 · 수학 단원 2개 섞기');
    assert.equal(out.icon, '🧮');
    assert.equal(out.questions.length, 5);
    assert.equal(shuffled, 5);
  } finally {
    g.localStorage = saved.ls; g.getAdaptiveQueue = saved.q; g.isValidQuestionForChild = saved.v; g.withShuffledOptions = saved.s;
  }
});

test('실제 노션 등록 자료 단원명에 | 가 없다 (URL 이음 규칙)', async () => {
  const fs = await import('node:fs');
  const dir = path.join(root, 'scripts/data/curriculum');
  const files = fs.readdirSync(dir).filter(f => f.startsWith('math_') && f.endsWith('.json'));
  assert.ok(files.length >= 50);
  for (const f of files) {
    const d = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
    assert.ok(!String(d.unit).includes('|') && !String(d.unit).includes('::'), f);
    assert.ok(QMU.isKey(QMU.makeKey(d.grade, d.unit)), f);
  }
});
