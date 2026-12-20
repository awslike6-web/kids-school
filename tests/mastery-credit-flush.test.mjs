// 3·3·3 숙련도가 실제로 오르고 남는지: 한입 레슨 낱말 6개 자리 · 받침 빙고 반영 · 밀린 숙련도 다시 보내기
// (docs/quest_lesson_spec.md §5-3, docs/korean_spec.md §5-4-1)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const QUEST = ['kids/subjects/quest/quest-questions.js', 'kids/subjects/quest/quest-mastery.js', 'kids/subjects/quest/quest-lesson.js'];
const plain = (v) => JSON.parse(JSON.stringify(v));
const setup = (files = QUEST, opts = { userName: '민서' }) => loadBrowserScripts(files, opts).sandbox;
const makeItems = (n) => Array.from({ length: n }, (_, i) => ({
  id: `item${i}`, word: `낱말${i}`, meaning: `뜻${i}`, detail: `설명${i}`, kind: i % 5 === 0 ? 'sentence' : 'word' }));
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}
const biteIds = (L, opts) => L.buildLesson({ child: 'minseo', subj: 'korean', mode: 'bite', today: '2026-12-20', ...opts })
  .steps[0].questions.flatMap((q) => plain(q.itemIds));

// ---------- ① 한입 레슨 ----------
test('한입 레슨은 이미 맞히기 시작한 낱말을 먼저 내고, 2단계에 오른 낱말은 자리를 비운다', () => {
  const { QuestLesson: L } = setup();
  const items = makeItems(30);
  const store = { items: {}, dirty: {}, pushedAt: {} };
  for (let i = 0; i < 6; i++) store.items[`item${i}`] = { c: 1 + (i % 2), s: '', r: '2026-12-12' };
  for (let i = 6; i < 12; i++) store.items[`item${i}`] = { c: 3, s: '', r: '2026-12-12' };
  for (let seed = 1; seed <= 100; seed++) {
    const ids = biteIds(L, { items, store, rng: seeded(seed) });
    assert.equal(new Set(ids).size, 3);
    assert.ok(ids.every((id) => Number(id.slice(4)) < 6), `seed ${seed}: ${ids}`);
  }
});

test('「한 입 더!」에서 방금 나온 낱말 3개가 바로 되풀이되지 않는다(키우는 낱말 6개를 번갈아)', () => {
  for (let seed = 1; seed <= 50; seed++) {
    const { QuestLesson: L, QuestMastery: M } = setup();
    const items = makeItems(50), rng = seeded(seed);
    const play = () => {
      const lesson = L.buildLesson({ child: 'minseo', subj: 'korean', mode: 'bite', today: '2026-12-20', items, rng });
      lesson.steps[0].questions.forEach((q) => M.applyResult('minseo', q, q.itemIds.map((id) => ({ id, firstTry: true })), '2026-12-20'));
      return lesson.steps[0].questions.flatMap((q) => plain(q.itemIds));
    };
    const first = play(), second = play();
    assert.ok(second.every((id) => !first.includes(id)), `seed ${seed}`);
  }
});

test('낱말 50개 묶음에서 첫 2단계가 평균 8판 안에 온다(고치기 전 약 42판), 모든 낱말도 결국 오른다', () => {
  let firstSum = 0;
  const RUNS = 10;
  for (let seed = 1; seed <= RUNS; seed++) {
    const { QuestLesson: L, QuestMastery: M } = setup();
    const items = makeItems(50), rng = seeded(seed);
    let first = 0, n = 0, up = 0;
    while (up < items.length && n < 200) {
      n++;
      const lesson = L.buildLesson({ child: 'minseo', subj: 'korean', mode: 'bite', today: '2026-12-20', items, rng });
      assert.equal(L.validateLesson(lesson), true);
      lesson.steps[0].questions.forEach((q) => M.applyResult('minseo', q, q.itemIds.map((id) => ({ id, firstTry: rng() < 0.8 })), '2026-12-20'));
      const st = M.loadStore('minseo').items;
      up = items.filter((it) => (st[it.id]?.c || 0) >= 3).length;
      if (!first && up) first = n;
    }
    assert.equal(up, items.length, `seed ${seed}: ${n}판까지 ${up}개`);
    firstSum += first;
  }
  assert.ok(firstSum / RUNS <= 8, `평균 ${firstSum / RUNS}판`);
});

test('낱말이 모자라거나 모두 2단계 이상이어도 한입 레슨 3문제가 나온다', () => {
  const { QuestLesson: L } = setup();
  for (const [n, c] of [[3, 0], [4, 2], [5, 3], [20, 4], [20, 9]]) {
    const items = makeItems(n), store = { items: {}, dirty: {}, pushedAt: {} };
    items.forEach((it) => { store.items[it.id] = { c, s: c >= 6 ? '2026-12-01' : '', r: '2026-12-19' }; });
    const lesson = L.buildLesson({ child: 'minseo', subj: 'korean', mode: 'bite', today: '2026-12-20', items, store, rng: seeded(n) });
    assert.equal(L.validateLesson(lesson), true, `${n}개 c=${c}`);
  }
});

test('「다시 보기」로 받은 낱말은 그대로 맨 앞에 나온다', () => {
  const { QuestLesson: L } = setup();
  const items = makeItems(30).map((it, i) => ({ ...it, id: String(i).padStart(32, '0') }));
  const store = { items: {}, dirty: {}, pushedAt: {} };
  for (let i = 0; i < 6; i++) store.items[items[i].id] = { c: 2, s: '', r: '2026-12-12' };
  const ids = biteIds(L, { items, store, rng: seeded(3), focus: [items[20].id, items[2].id] });
  assert.deepEqual(plain(ids.slice(0, 2)), [items[20].id, items[2].id]);
  assert.equal(new Set(ids).size, 3);
});

// ---------- ② 받침 빙고 → 숙련도 ----------
const record = (over = {}) => ({ pageId: 'w1', id: 'w1', word: '닭', subject: ['국어'], mastery: '', isAchieved: false, ...over });
const credit = (M, rec, today = '2026-12-20', firstTry = true) => plain(M.creditPractice('minseo', rec, { firstTry, today }));

test('밖에서 맞힌 낱말은 하루 한 번 +1, 2단계 입구(3)까지만 오른다', () => {
  const { QuestMastery: M } = setup();
  assert.equal(credit(M, record()).after.c, 1);
  assert.equal(credit(M, record()), null, '같은 날 두 번째');
  assert.equal(credit(M, record(), '2026-12-21').after.c, 2);
  const third = credit(M, record(), '2026-12-22');
  assert.equal(M.formatMastery(third.after), '3||2026-12-22');
  assert.equal(credit(M, record(), '2026-12-23'), null, '2단계부터는 5분방에서만');
  assert.equal(M.loadStore('minseo').dirty.w1, true);
});

test('틀린 낱말·받아쓰기 행·노션에서 더 오른 낱말은 올리지 않는다', () => {
  const { QuestMastery: M } = setup();
  assert.equal(credit(M, record(), '2026-12-20', false), null);
  assert.equal(credit(M, record({ subject: ['국어', '받아쓰기'], mastery: '2|2026-12-02|2026-12-02' })), null);
  assert.equal(credit(M, record({ mastery: '5||2026-12-12' })), null);
  assert.equal(credit(M, record({ isAchieved: true })), null);
  assert.deepEqual(plain(M.loadStore('minseo').items), {}, '올리지 않은 낱말은 저장소도 그대로');
  assert.equal(credit(M, record({ mastery: '1||2026-12-12' })).after.c, 2, '노션 값에서 이어 올린다');
});

test('하루 한 번은 기기와 노션 어느 쪽이든 오늘 했으면 지킨다', () => {
  const { QuestMastery: M } = setup();
  stuck(M, [['w1', '1||2026-12-10']]);
  assert.equal(credit(M, record({ mastery: '1||2026-12-20' })), null, '다른 기기에서 오늘 함');
  stuck(M, [['w1', '1||2026-12-20']]);
  assert.equal(credit(M, record({ mastery: '2||2026-12-10' })), null, '이 기기에서 오늘 함');
});

function bingo(userName) {
  const sandbox = setup([...QUEST, 'kids/js/korean_batchim_bingo.js'], { userName });
  const logged = [], patched = [];
  sandbox.LearningLog = {
    keyFor: (p, id) => `${p}:${id}`,
    question: () => ({ wrong: (x) => logged.push(['wrong', x]), done: () => logged.push(['done']) }),
  };
  sandbox.fetchVocaMastery = async () => ({ mastery: '', isAchieved: false });
  sandbox.updateVocaMasteryProgress = async (id, text) => { patched.push([id, text]); return true; };
  return { sandbox, logged, patched };
}

test('받침 빙고: 첫 시도에 찾으면 숙련도가 노션까지 가고, 틀린 뒤 찾으면 문항기록만 남는다', async () => {
  const { sandbox, logged, patched } = bingo('민서');
  const today = sandbox.QuestMastery.todayStr();
  const good = sandbox.BatchimBingo.makeTracker({ pageId: 'w1' }, record());
  good.done(); good.done();
  const missed = sandbox.BatchimBingo.makeTracker({ pageId: 'w2' }, record({ pageId: 'w2', id: 'w2' }));
  missed.wrong('닥'); missed.done();
  await new Promise((r) => setTimeout(r, 20));
  assert.deepEqual(patched, [['w1', `1||${today}`]]);
  assert.deepEqual(logged, [['done'], ['wrong', '닥'], ['done']]);
  assert.deepEqual(plain(sandbox.QuestMastery.loadStore('minseo').dirty), {});
});

test('받침 빙고: 부모 로그인이면 숙련도를 건드리지 않는다', async () => {
  for (const name of ['아빠', '엄마', '어른', 'admin']) {
    const { sandbox, patched } = bingo(name);
    sandbox.BatchimBingo.makeTracker({ pageId: 'w1' }, record()).done();
    await new Promise((r) => setTimeout(r, 5));
    assert.deepEqual(patched, []);
    assert.deepEqual(plain(sandbox.QuestMastery.loadStore('minseo').items), {});
  }
});

// ---------- ③ 밀린 숙련도 다시 보내기 ----------
function stuck(M, items) {
  const store = M.loadStore('minseo');
  for (const [id, state, mark = true] of items) { store.items[id] = M.parseMastery(state); store.dirty[id] = mark; }
  M.saveStore('minseo', store);
}

test('밀린 숙련도는 노션 값을 먼저 읽고 더 높은 쪽만 남긴다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, [['up', '2||2026-12-06'], ['old', '1||2026-12-06'], ['same', '1||2026-12-06']]);
  const remote = { up: '1||2026-12-05', old: '4||2026-12-12', same: '1||2026-12-06' };
  const patched = [];
  const res = await M.flushPending('minseo', {
    readFn: async (id) => ({ mastery: remote[id], isAchieved: false }),
    patchFn: async (id, text) => { patched.push([id, text]); return true; } });
  assert.deepEqual(patched, [['up', '2||2026-12-06']]);
  assert.equal(res.sent, 1);
  const after = plain(M.loadStore('minseo'));
  assert.deepEqual(after.dirty, {});
  assert.equal(after.items.old.c, 4);
});

test('밀린 왕관 내리기는 노션에 더 새로운 복습이 없을 때만 보낸다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, [['a', '5|2026-11-01|2026-12-06', 'demote'], ['b', '5|2026-11-01|2026-12-06', 'demote']]);
  const patched = [];
  await M.flushPending('minseo', {
    readFn: async (id) => ({ mastery: id === 'a' ? '9|2026-11-01|2026-11-20' : '9|2026-11-01|2026-12-10', isAchieved: true }),
    patchFn: async (...args) => { patched.push(args); return true; } });
  assert.deepEqual(patched, [['a', '5|2026-11-01|2026-12-06', false]]);
  assert.equal(M.loadStore('minseo').items.b.c, 9);
});

test('지운 낱말 하나가 실패해도 나머지는 보내고, 연달아 3번 실패하면 멈추며 표시는 남는다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, ['gone', 'b', 'c'].map((id) => [id, '1||2026-12-06']));
  const res = await M.flushPending('minseo', {
    readFn: async (id) => (id === 'gone' ? null : { mastery: '', isAchieved: false }), patchFn: async () => true });
  assert.deepEqual(plain(res), { sent: 2, failed: 1 });
  assert.deepEqual(Object.keys(plain(M.loadStore('minseo').dirty)), ['gone']);
  stuck(M, ['d', 'e', 'f', 'g'].map((id) => [id, '1||2026-12-06']));
  let reads = 0;
  await M.flushPending('minseo', { readFn: async () => { reads++; return null; }, patchFn: async () => true });
  assert.equal(reads, 3);
  assert.equal(Object.keys(plain(M.loadStore('minseo').dirty)).length, 5);
});

test('노션에서 지운 행이 앞에 여러 개 쌓여도 뒤의 낱말은 보낸다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, ['g1', 'g2', 'g3', 'g4', 'ok'].map((id) => [id, '1||2026-12-06']));
  const res = await M.flushPending('minseo', {
    readFn: async (id) => (id === 'ok' ? { mastery: '', isAchieved: false } : { gone: true }), patchFn: async () => true });
  assert.deepEqual(plain(res), { sent: 1, failed: 0 });
});

test('보내는 중 부모로 바뀌면 멈추고 아이의 밀린 표시는 남는다', async () => {
  const { sandbox, patched } = bingo('민서');
  const M = sandbox.QuestMastery;
  stuck(M, [['a', '1||2026-12-06'], ['b', '1||2026-12-06']]);
  sandbox.updateVocaMasteryProgress = async (id) => { patched.push(id); sandbox.localStorage.setItem('currentUserName', '아빠'); return true; };
  await M.flushPending('minseo');
  assert.deepEqual(patched, ['a']);
  assert.deepEqual(Object.keys(plain(M.loadStore('minseo').dirty)), ['b']);
});

test('다른 탭이 새 값을 보낸 뒤 옛 값이 늦게 도착하면 다시 보낼 표시를 남긴다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, [['w1', '2||2026-12-19']]);
  await M.pushChanges('minseo', async () => {
    const other = M.loadStore('minseo'); // 다른 탭: 3으로 올려 보내고 표시를 지움
    other.items.w1 = M.parseMastery('3||2026-12-20'); delete other.dirty.w1; M.saveStore('minseo', other);
    return true;
  });
  assert.equal(M.loadStore('minseo').dirty.w1, true);
  assert.equal(M.loadStore('minseo').items.w1.c, 3);
});

test('다시 보내기와 레슨 저장이 겹쳐도 노션에는 마지막 값이 남는다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, [['w1', '1||2026-12-19']]);
  let notion = '';
  let slow = true;
  const patchFn = async (id, text) => {
    if (slow) { slow = false; await new Promise((r) => setTimeout(r, 30)); }
    notion = text; return true;
  };
  const flushing = M.flushPending('minseo', { readFn: async () => ({ mastery: '', isAchieved: false }), patchFn });
  await new Promise((r) => setTimeout(r, 5));
  M.applyResult('minseo', { level: 1 }, [{ id: 'w1', firstTry: true }], '2026-12-20');
  await Promise.all([flushing, M.pushChanges('minseo', patchFn)]);
  assert.equal(notion, '2||2026-12-20');
  assert.deepEqual(plain(M.loadStore('minseo').dirty), {});
});

test('노션 읽기가 끝나지 않아도 레슨 저장을 막지 않는다', async () => {
  const { QuestMastery: M } = setup();
  stuck(M, [['w1', '1||2026-12-19']]);
  const flushing = M.flushPending('minseo', { readFn: () => new Promise(() => {}), patchFn: async () => true, waitMs: 20 });
  const saved = await M.pushChanges('minseo', async () => true);
  assert.deepEqual(plain(saved), { sent: 1, failed: 0 });
  assert.equal((await flushing).failed, 1);
});

test('화면을 열면 로그인한 아이의 밀린 숙련도만 보내고, 부모 로그인이면 보내지 않는다', async () => {
  for (const [user, expected] of [['민서', ['minseo']], ['민수', ['minsu']], ['아빠', []], ['admin', []]]) {
    const { sandbox } = loadBrowserScripts([], { userName: user });
    const on = {}, patched = [];
    sandbox.document = { getElementsByTagName: () => [] };
    sandbox.addEventListener = (type, fn) => { on[type] = fn; };
    sandbox.setTimeout = (fn, ms) => (ms === 3000 ? fn() : setTimeout(fn, ms)); // 화면을 연 뒤 3초 기다림만 건너뛴다
    for (const f of QUEST) vm.runInContext(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), sandbox, { filename: f });
    const M = sandbox.QuestMastery;
    for (const child of ['minsu', 'minseo']) {
      M.saveStore(child, { items: { [child]: { c: 1, s: '', r: '2026-12-06' } }, dirty: { [child]: true }, pushedAt: {} });
    }
    sandbox.fetchVocaMastery = async () => ({ mastery: '', isAchieved: false });
    sandbox.updateVocaMasteryProgress = async (id) => { patched.push(id); return true; };
    on.load();
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(patched, expected, user);
  }
});

test('숙련도 읽기(fetchVocaMastery)는 캐시를 건너뛰고, 실패하면 null — 노션 파일 두 벌이 같은 계약', async () => {
  for (const file of ['kids/core/notion-voca.js', 'kids/core/notion-api-client.js']) {
    const src = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
    const body = src.match(/^( *)async function fetchVocaMastery\(pageId\) \{[\s\S]*?\n\1\}\n/m)[0];
    const run = async (res) => {
      const urls = [];
      const ctx = vm.createContext({ PROXY_URL: 'https://x', fetch: async (u) => { urls.push(u); if (!res) throw new Error('끊김'); return res; },
        parseVocaPage: (p) => ({ mastery: p.m, isAchieved: p.a }) });
      const out = await vm.runInContext(`(${body.trim()})`, ctx)('p1');
      return { out: out && plain(out), urls };
    };
    const ok = await run({ ok: true, json: async () => ({ m: '2||2026-12-06', a: false }) });
    assert.deepEqual(ok, { out: { mastery: '2||2026-12-06', isAchieved: false }, urls: ['https://x/v1/pages/p1?force=true'] }, file);
    assert.deepEqual((await run({ ok: false, status: 404 })).out, { gone: true });
    assert.deepEqual((await run({ ok: true, json: async () => ({ archived: true }) })).out, { gone: true });
    assert.equal((await run({ ok: false, status: 503 })).out, null);
    assert.equal((await run(null)).out, null);
    assert.match(src, /window\.fetchVocaMastery = fetchVocaMastery/);
  }
});
