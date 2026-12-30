// 낱말 빠르게 받기 (2026-12-30): 지난 저장분에 바뀐 것만 합쳐 먼저 보여 주고, 전체는 뒤에서 앞뒤로 동시에 새로 받는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const DB = '375a27115b688038b686d3994ee12919';
const FILES = ['kids/core/notion-cache-manager.js', 'kids/core/notion-api-client.js'];
const DAY = 86400000, MIN = 60000;
const kst = ms => { const d = new Date(ms + 9 * 3600000); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`; };
const keyOf = (name, ms) => `MINMIN_VOCA_CACHE_V13_${DB}_${name}_${kst(ms)}`;

function memoryStorage() {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => { m.set(k, String(v)); }, removeItem: k => { m.delete(k); }, key: i => [...m.keys()][i] ?? null, get length() { return m.size; }, _map: m };
}
// 가짜 노션: 행 { id, made(만든 시각 ms, 분 단위), edited, word, who }. seq는 같은 분 안의 진짜 순서.
function notion(rows) {
  const api = { rows, calls: [], fail: () => null };
  const iso = ms => new Date(Math.floor(ms / MIN) * MIN).toISOString();
  const cursors = new Map();
  api.fetch = async (url, options) => {
    const body = JSON.parse(options.body), kind = body.filter?.timestamp === 'last_edited_time' ? 'delta' : body.sorts[0].direction;
    api.calls.push({ url, kind, body });
    const status = api.fail(kind, api.calls);
    if (status === 'network') throw new TypeError('끊김');
    if (status) return { ok: false, status, json: async () => ({}) };
    let list = api.rows.map((r, seq) => ({ ...r, seq })).sort((a, b) => a.made - b.made || a.seq - b.seq);
    if (body.sorts[0].direction === 'descending') list.reverse();
    if (kind === 'delta') list = list.filter(r => r.edited >= Date.parse(body.filter.last_edited_time.on_or_after));
    const student = JSON.stringify(body.filter || {}).match(/민[수서]/)?.[0];
    if (student) list = list.filter(r => r.who.includes(student));
    const from = body.start_cursor ? cursors.get(body.start_cursor) : 0, to = from + body.page_size;
    const next = `c${cursors.size}`; cursors.set(next, to);
    const results = list.slice(from, to).map(r => ({ id: r.id, created_time: iso(r.made), last_edited_time: iso(r.edited), properties: {
      단어: { title: [{ plain_text: r.word }] }, 학생: { multi_select: r.who.map(name => ({ name })) }, 과목: { multi_select: [{ name: '영어' }] } } }));
    return { ok: true, status: 200, json: async () => ({ results, has_more: to < list.length, next_cursor: to < list.length ? next : null }) };
  };
  return api;
}
const NOW = Date.now();
const makeRows = (n, perMinute = 1) => Array.from({ length: n }, (_, i) => ({ id: `r${i}`, word: `w${i}`, who: i % 3 ? ['민수'] : ['민서'], made: NOW - 100 * DAY + Math.floor(i / perMinute) * MIN, edited: NOW - 50 * DAY }));
function open(api, storage = memoryStorage()) {
  const timers = [];
  const { sandbox } = loadBrowserScripts(FILES, { storage, fetch: api.fetch });
  // 3초 뒤로 미룬 전체 새로 받기만 붙잡아 두고, 쉬는 시간(60ms·재시도)은 바로 지나가게 한다
  sandbox.setTimeout = (fn, ms) => ms === 3000 ? timers.push(fn) : ms >= 6000 ? 0 : setTimeout(fn, 0);
  return { sandbox, storage, timers, saved: (name = 'ALL', ms = NOW) => JSON.parse(storage.getItem(keyOf(name, ms)) || 'null') };
}
/** 어제 받은 전체 저장분을 만든다. */
function yesterday(records, { ago = 1, fullAgo = ago, syncedAt = NOW - ago * DAY } = {}) {
  const storage = memoryStorage();
  storage.setItem(keyOf('ALL', NOW - ago * DAY), JSON.stringify({ syncedAt, fullDate: kst(NOW - fullAgo * DAY), records }));
  return storage;
}
const recordOf = r => ({ id: r.id, word: r.word, target: r.who, subject: ['영어'], createdTime: new Date(r.made).toISOString() });
const words = list => [...list].map(r => r.word);

for (const [n, perMinute] of [[0, 1], [100, 1], [101, 1], [250, 1], [777, 1], [777, 40], [777, 150], [500, 500]]) {
  test(`앞뒤 동시 받기: ${n}행(1분에 ${perMinute}행)을 빠짐·겹침 없이 만든 순서로`, async () => {
    const api = notion(makeRows(n, perMinute));
    const { sandbox } = open(api);
    const got = await sandbox.fetchVocaFromNotion({ filterByStudent: false });
    assert.deepEqual(words(got), makeRows(n, perMinute).map(r => r.word));
    assert.ok(api.calls.every(c => c.url.endsWith('/query?force=true')));
    if (n <= 100) assert.equal(api.calls.length, 1);
    if (perMinute === 1 && n > 100) assert.ok(api.calls.length <= Math.ceil(n / 100) + 3, `${api.calls.length}번`);
  });
}

test('받는 도중 한쪽이 막히면(재시도까지 실패) 일부를 저장하지 않고 못 받음으로 알린다', async () => {
  const api = notion(makeRows(700));
  api.fail = (kind, calls) => kind === 'descending' && calls.length > 4 ? 503 : null;
  const page = open(api);
  const got = await page.sandbox.fetchVocaFromNotion({ filterByStudent: false });
  assert.equal(got.length, 0);
  assert.equal(got.loadFailed, true);
  assert.equal(page.saved(), null);
});

test('잠깐 막힌 429는 다시 물어 끝까지 받는다. 400은 바로 실패', async () => {
  const api = notion(makeRows(450));
  let blocked = 2;
  api.fail = (kind, calls) => calls.length === 3 || (calls.length > 4 && blocked-- > 0) ? 429 : null;
  assert.equal((await open(api).sandbox.fetchVocaFromNotion({ filterByStudent: false })).length, 450);
  const bad = notion(makeRows(5));
  bad.fail = () => 400;
  assert.equal((await open(bad).sandbox.fetchVocaFromNotion({ filterByStudent: false })).loadFailed, true);
  assert.equal(bad.calls.length, 1);
});

test('어제 저장분이 있으면 바뀐 것만 받아 합친다: 고친 낱말은 제자리, 새 낱말은 끝에, 오늘 저장분으로', async () => {
  const rows = makeRows(300), storage = yesterday(rows.map(recordOf));
  rows[5] = { ...rows[5], word: '고침', edited: NOW - 2 * 3600000 };
  rows.push({ id: 'new', word: '새낱말', who: ['민수'], made: NOW - 3600000, edited: NOW - 3600000 });
  const api = notion(rows), page = open(api, storage);
  const minsu = await page.sandbox.fetchVocaFromNotion({ studentName: '민수', subject: '영어' });
  assert.deepEqual(words(minsu), rows.filter(r => r.who.includes('민수')).map(r => r.word));
  assert.deepEqual(api.calls.map(c => c.kind), ['delta']);
  assert.deepEqual(words(page.saved().records), rows.map(r => r.word));
  assert.equal(page.saved().fullDate, kst(NOW - DAY));
  assert.equal(page.storage.length, 1, '어제 저장분은 지운다');
  await page.sandbox.fetchVocaFromNotion({ studentName: '민서' });
  assert.equal(api.calls.length, 1, '두 번째부터는 오늘 저장분을 쓴다');
});

test('겹쳐 묻는 12시간: 어제 받는 동안 고친 낱말과 기기 시계 차이를 놓치지 않는다', async () => {
  const rows = makeRows(10), storage = yesterday(rows.map(recordOf));
  rows[2] = { ...rows[2], word: '받는중에고침', edited: NOW - DAY - 11 * 3600000 };
  const got = await open(notion(rows), storage).sandbox.fetchVocaFromNotion({ filterByStudent: false });
  assert.ok(words(got).includes('받는중에고침'));
});

for (const [label, make, fail] of [
  ['바뀐 것 받기가 실패하면', rows => yesterday(rows.map(recordOf)), kind => kind === 'delta' ? 'network' : null],
  ['전체를 받은 지 7일이 넘었으면', rows => yesterday(rows.map(recordOf), { fullAgo: 8 }), () => null],
  ['받은 시각 표시가 없는 옛 저장분이면', rows => yesterday(rows.map(recordOf), { syncedAt: null }), () => null],
  ['저장분이 깨졌으면', () => { const s = memoryStorage(); s.setItem(keyOf('ALL', NOW - DAY), '{깨짐'); return s; }, () => null]
]) {
  test(`${label} 전체를 받는다`, async () => {
    const rows = makeRows(150), api = notion(rows), page = open(api, make(rows));
    api.fail = fail;
    assert.equal((await page.sandbox.fetchVocaFromNotion({ filterByStudent: false })).length, 150);
    assert.ok(api.calls.some(c => c.kind === 'ascending'));
    assert.equal(page.saved().fullDate, kst(NOW));
  });
}

test('바뀐 것이 800행을 넘으면 그만두고 전체를 받는다', async () => {
  const rows = makeRows(950), storage = yesterday(rows.map(recordOf));
  rows.forEach(r => { r.edited = NOW - 3600000; });
  const api = notion(rows);
  assert.equal((await open(api, storage).sandbox.fetchVocaFromNotion({ filterByStudent: false })).length, 950);
  assert.equal(api.calls.filter(c => c.kind === 'delta').length, 8);
});

test('로비: 합친 것이 먼저 준비되고, 3초 뒤 전체를 새로 받아 지운 낱말이 사라진다. 같은 날 다시 열면 더 받지 않는다', async () => {
  const rows = makeRows(300), storage = yesterday(rows.map(recordOf));
  rows.splice(7, 1); // 노션에서 지움
  const api = notion(rows), page = open(api, storage);
  await page.sandbox.prefetchVocaData('민수');
  assert.equal(api.calls.length, 1);
  assert.equal(page.saved().records.length, 300);
  assert.equal(page.timers.length, 1);
  await page.sandbox.prefetchVocaData('민수');
  assert.equal(page.timers.length, 1, '이미 예약했으면 또 하지 않는다');
  await page.timers[0]();
  assert.deepEqual(words(page.saved().records), rows.map(r => r.word));
  assert.equal(page.saved().fullDate, kst(NOW));
  await page.sandbox.prefetchVocaData('민수');
  assert.equal(page.timers.length, 1);
});

test('로비: 뒤에서 새로 받기에 실패하면 합친 저장분이 남고, 다음에 열 때 다시 예약한다', async () => {
  const rows = makeRows(300), api = notion(rows), page = open(api, yesterday(rows.map(recordOf)));
  await page.sandbox.prefetchVocaData('민수');
  api.fail = () => 'network';
  await page.timers[0]();
  assert.equal(page.saved().records.length, 300);
  await page.sandbox.prefetchVocaData('민수');
  assert.equal(page.timers.length, 2);
});

test('동시에 두 곳에서 불러도 바뀐 것은 한 번만 받는다', async () => {
  const rows = makeRows(30), api = notion(rows), page = open(api, yesterday(rows.map(recordOf)));
  await Promise.all([page.sandbox.fetchVocaFromNotion({ studentName: '민수' }), page.sandbox.fetchVocaFromNotion({ filterByStudent: false }), page.sandbox.prefetchVocaData('민수')]);
  assert.equal(api.calls.length, 1);
});

test('바뀐 것을 기다리는 사이 다른 창이 전체를 새로 받았으면 덮어쓰지 않는다', async () => {
  const rows = makeRows(30), storage = yesterday(rows.map(recordOf)), api = notion(rows), page = open(api, storage);
  const fresh = rows.slice(1).map(recordOf);
  api.fail = kind => {
    if (kind === 'delta') { storage.removeItem(keyOf('ALL', NOW - DAY)); storage.setItem(keyOf('ALL', NOW), JSON.stringify({ syncedAt: NOW, fullDate: kst(NOW), records: fresh })); }
    return null;
  };
  assert.equal((await page.sandbox.fetchVocaFromNotion({ filterByStudent: false })).length, 29);
  assert.equal(page.saved().fullDate, kst(NOW));
  assert.equal(page.saved().records.length, 29);
});
