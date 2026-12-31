// 🎒 방학숙제 진행도 함께 보기(KoreanHomeworkSync·InventoryNote)와 부모님 폰(ParentDevice) 시험 (docs/homework_sync_spec.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read } from './split-rules.mjs';

const plain = (x) => JSON.parse(JSON.stringify(x));
const U1 = '[방학숙제 5-1] 1회. 공통된 한자가 쓰인 말 ①';
const U2 = '[방학숙제 5-1] 2회. 공통된 한자가 쓰인 말 ②';
const KEY = 'korean_homework_v1_minsu';
const NOW = Date.parse('2026-12-30T03:00:00Z');

function storageOf(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), map: m };
}
function load(files, extra = {}) {
  const window = { ...extra };
  const sandbox = { window, setTimeout, console, document: extra.document };
  vm.createContext(sandbox);
  for (const f of files) vm.runInContext(read(f), sandbox, { filename: f });
  return window;
}
const HOMEWORK = ['kids/core/inventory-note.js', 'kids/subjects/math/js/math_explorer-quiz.js', 'kids/subjects/math/js/math_explorer-ladder.js',
  'kids/js/korean_homework_sync.js', 'kids/js/korean_homework.js'];
const W = load(HOMEWORK);
const S = W.KoreanHomeworkSync;

// 노션 흉내: 줄 하나, 칸 하나
function notion({ prop = { type: 'rich_text', rich_text: [] } } = {}) {
  const n = { prop, down: false, noWrite: false, writes: [], gets: 0, bodies: [] };
  n.text = () => n.prop.rich_text.map((p) => p.plain_text).join('');
  n.fetch = async (url, init = {}) => {
    if (n.down) throw new TypeError('끊김');
    const ok = (data) => ({ ok: true, status: 200, json: async () => data });
    if (/\/databases\/.+\/query$/.test(url)) return ok({ results: [{ id: 'row' }] });
    if (init.method === 'PATCH') {
      if (n.noWrite) return { ok: false, status: 500 };
      const body = JSON.parse(init.body);
      n.bodies.push(body);
      n.prop = { type: 'rich_text', rich_text: [{ plain_text: body.properties['숙제기록'].rich_text[0].text.content }] };
      n.writes.push(n.text());
      return ok({});
    }
    n.gets += 1;
    if (!/\/v1\/pages\/row\?force=true$/.test(url)) return { ok: false, status: 404 };
    return ok({ properties: { ...(n.prop ? { 숙제기록: n.prop } : {}), 이름: { type: 'title' } } });
  };
  return n;
}
function device(cloud, init = { currentUser: 'son', currentUserName: '민수' }) {
  const storage = storageOf(init);
  const store = W.KoreanHomework.openStore({ storage, now: () => NOW });
  const note = W.InventoryNote.open({ child: store.child, prop: '숙제기록', storage, fetch: cloud.fetch });
  return { storage, store, sync: S.create({ store, note }) };
}

test('합치기: 순서를 바꿔도 같고, 이른 날짜와 「받음」이 남고, 빈 날짜가 이기지 않는다', () => {
  const a = { '5-1#1': { learn: '2026-12-28', paper: '', paid: true }, '5-1#2': { learn: '2026-12-29', paper: '', paid: false } };
  const b = { '5-1#1': { learn: '2026-12-27', paper: '2026-12-30', paid: false } };
  assert.deepEqual(plain(S.merge(a, b)), plain(S.merge(b, a)));
  assert.deepEqual(plain(S.merge(a, b)['5-1#1']), { learn: '2026-12-27', paper: '2026-12-30', paid: true, words: '' });
  assert.deepEqual(plain(S.merge(S.merge(a, b), b)), plain(S.merge(a, b)));
});

test('글 형식: 되돌려 읽으면 같고, 34회차를 다 채워도 한 칸에 들어가고, 모르는 글은 덮지 않는다', () => {
  const full = {};
  for (const g of ['5-1', '5-2']) for (let i = 1; i <= 17; i += 1) full[`${g}#${i}`] = { learn: '2026-12-27', paper: '2027-01-15', paid: true, words: '2026-12-28' };
  assert.ok(S.pack(full).length < 1800, String(S.pack(full).length));
  assert.deepEqual(plain(S.parse(S.pack(full))), full);
  assert.deepEqual(plain(S.parse('')), {});
  for (const bad of ['{깨진', '{"v":2,"r":{}}', '[]']) assert.equal(S.parse(bad), null, bad);
  assert.equal(S.codeOf(U2), '5-1#2');
});

test('두 기기: 한쪽에서 한 것이 다른 쪽에 보이고, 그 칸 하나만 쓴다', async () => {
  const cloud = notion();
  const a = device(cloud);
  a.store.markLearn(U1);
  a.store.markPaper(U1);
  assert.deepEqual(plain(await a.sync([U1, U2])), { state: 'ok', changed: false });
  assert.equal(cloud.text(), '{"v":1,"r":{"5-1#1":["261230","261230",0]}}');
  assert.deepEqual(Object.keys(cloud.bodies[0].properties), ['숙제기록']);
  const b = device(cloud);
  b.store.markLearn(U2);
  assert.deepEqual(plain(await b.sync([U1, U2])), { state: 'ok', changed: true });
  assert.equal(b.store.get(U1).paper, '2026-12-30', '기기에는 YYYY-MM-DD로 적는다');
  await b.sync([U1, U2]);
  assert.equal(cloud.writes.length, 2, '달라진 것이 없으면 쓰지 않는다');
});

test('부모: 읽기만 하고 기기에도 노션에도 쓰지 않는다. 고른 아이가 없으면 민수', async () => {
  const cloud = notion();
  const a = device(cloud);
  a.store.markLearn(U1);
  await a.sync([U1]);
  for (const init of [{ currentUser: 'son', currentUserName: '아빠' }, { currentUser: 'admin', currentUserName: '엄마' }]) {
    const p = device(cloud, init);
    assert.equal(p.store.child, 'minsu');
    assert.deepEqual(plain(await p.sync([U1])), { state: 'ok', changed: true });
    assert.equal(p.store.get(U1).learn, '2026-12-30');
    assert.equal(p.storage.getItem(KEY), null);
    assert.equal(cloud.writes.length, 1);
  }
});

test('칸이 없거나 모르는 글이면 기기에만, 끊기거나 못 쓰면 다음에 다시', async () => {
  for (const prop of [null, { type: 'number', number: 1 }, { type: 'rich_text', rich_text: [{ plain_text: '{깨진' }] }]) {
    const cloud = notion({ prop });
    const a = device(cloud);
    a.store.markLearn(U1);
    assert.equal((await a.sync([U1])).state, 'local');
    assert.equal(cloud.writes.length, 0);
  }
  const cloud = notion();
  const a = device(cloud);
  a.store.markLearn(U1);
  cloud.down = true;
  assert.equal((await a.sync([U1])).state, 'fail');
  cloud.down = false; cloud.noWrite = true;
  assert.equal((await a.sync([U1])).state, 'fail');
  cloud.noWrite = false;
  assert.equal((await a.sync([U1])).state, 'ok');
  assert.equal(cloud.writes.length, 1);
});

test('기억해 둔 줄이 없어졌으면 다시 찾아 읽는다', async () => {
  const cloud = notion();
  const a = device(cloud, { currentUser: 'son', currentUserName: '민수', MINMIN_INVENTORY_PAGE_ID_민수: 'gone' });
  a.store.markLearn(U1);
  assert.equal((await a.sync([U1])).state, 'ok');
  assert.equal(a.storage.getItem('MINMIN_INVENTORY_PAGE_ID_민수'), 'row');
});

test('보석을 주는 중에는 노션에 「받음」으로 올리지 않는다', async () => {
  const cloud = notion();
  const a = device(cloud);
  a.store.markLearn(U1);
  a.store.hold(U1, true);
  a.store.markPaid(U1);
  await a.sync([U1]);
  assert.match(cloud.text(), /\["261230","",0\]/);
  a.store.hold(U1, false);
  await a.sync([U1]);
  assert.match(cloud.text(), /\["261230","",1\]/);
});

// ---------- 화면까지: 문제를 끝내고 보석을 받는 흐름 ----------
function fakeDom() {
  const make = (tag, cls, text) => {
    const n = { tag, cls: cls || '', textContent: text || '', kids: [], hidden: false, onclick: null,
      classList: { add() {} }, setAttribute() {}, appendChild(k) { n.kids.push(k); return k; }, replaceChildren(...k) { n.kids = k; } };
    return n;
  };
  return make;
}
function screen(cloud, init, { grant } = {}) {
  const make = fakeDom();
  const storage = storageOf(init);
  const grants = [];
  const listeners = {};
  const document = { visibilityState: 'visible', addEventListener: (t, fn) => { listeners[t] = fn; } };
  const solve = [];
  const ui = {
    el: make, card: (t) => make('section', 'mx-card', t), guide: (t) => make('p', 'guide', t),
    button: (t, cls, fn) => Object.assign(make('button', cls, t), { onclick: fn }),
    choiceQuestion: (q) => { solve.push(q); return make('div', 'q'); }
  };
  const w = load(HOMEWORK, { document, localStorage: storage, fetch: cloud.fetch, MathExplorer: { makeUi: () => ui },
    grantRewardAndShowUI: async (n) => { grants.push(n); return grant ? grant() : true; } });
  const q = (id, unit, title) => ({ id, properties: { 제목: { type: 'title', title: [{ plain_text: title }] }, 단원: { type: 'rich_text', rich_text: [{ plain_text: unit }] },
    학년: { type: 'select', select: { name: '5-1' } }, '퀴즈 질문': { type: 'rich_text', rich_text: [{ plain_text: '물음' }] },
    '보기 1~4': { type: 'rich_text', rich_text: [{ plain_text: '가\n나\n다' }] }, 정답: { type: 'number', number: 1 } } });
  const cloudFetch = w.fetch;
  w.fetch = (url, i) => (url.includes('3e8a27115b68806d94bfc81e9b3435fa')
    ? Promise.resolve({ ok: true, json: async () => ({ results: [q('a', U1, 'Q01 하나'), q('b', U2, 'Q01 하나')] }) }) : cloudFetch(url, i));
  const root = make('main');
  const store = w.KoreanHomework.openStore({ storage, now: () => NOW });
  const nodes = (n = root) => [n, ...n.kids.flatMap(nodes)];
  const text = () => nodes().map((n) => n.textContent).join('|');
  const press = (t) => { const b = nodes().find((n) => n.tag === 'button' && (n.textContent.includes(t) || n.kids.some((k) => k.textContent.includes(t)))); assert.ok(b, `${t} 단추 없음: ${text()}`); b.onclick(); };
  const settle = () => new Promise((done) => setTimeout(done, 15));
  return { ready: w.KoreanHomework.mount(root, { store }), press, text, settle, grants, store, storage, listeners,
    learn(title) { press(title); press('▶ 시작'); solve.at(-1).onSolved(); press('다 했어요 🎉'); } };
}
const SON = { currentUser: 'son', currentUserName: '민수' };

test('보석은 어느 기기에서든 회차마다 한 번', async () => {
  const cloud = notion();
  const a = screen(cloud, SON);
  await a.ready; await a.settle();
  a.learn('1회.');
  await a.settle();
  assert.deepEqual(a.grants, [3]);
  assert.match(cloud.text(), /"5-1#1":\["\d{6}","",1\]/);
  const b = screen(cloud, SON); // 노션을 읽기 전에 벌써 다 푼 기기
  await b.ready;
  b.store.markLearn(U1);
  await b.settle();
  assert.equal(b.store.get(U1).paid, true);
  assert.deepEqual(b.grants, []);
});

test('끊겨 있으면 보석을 미뤘다가 다음에 목록에서 한 번 준다. 다른 기기가 받았으면 주지 않는다', async () => {
  const cloud = notion();
  const a = screen(cloud, SON);
  await a.ready; await a.settle();
  cloud.down = true;
  a.learn('1회.');
  await a.settle();
  assert.deepEqual(a.grants, []);
  assert.equal(a.store.get(U1).owe, true);
  cloud.down = false;
  const again = screen(cloud, Object.fromEntries(a.storage.map));
  await again.ready; await again.settle();
  assert.deepEqual(again.grants, [3]);
  assert.equal(again.store.get(U1).owe, undefined);
  const late = screen(cloud, Object.fromEntries(a.storage.map)); // 미룬 표시가 남은 다른 기기
  await late.ready; await late.settle();
  assert.deepEqual(late.grants, []);
  assert.equal(late.store.get(U1).owe, undefined);
});

test('미룬 보석이 둘일 때 하나를 다른 기기가 받았어도 나머지는 준다', async () => {
  const cloud = notion();
  const other = device(cloud);
  other.store.markLearn(U1); other.store.markPaid(U1);
  await other.sync([U1, U2]);
  const own = storageOf(SON);
  const store = W.KoreanHomework.openStore({ storage: own, now: () => NOW });
  for (const u of [U1, U2]) { store.markLearn(u); store.markOwe(u); }
  const a = screen(cloud, Object.fromEntries(own.map));
  await a.ready; await a.settle();
  assert.deepEqual(a.grants, [3]);
  assert.equal(a.store.get(U2).paid, true);
});

test('칸이 없으면 지금처럼 바로 주고, 지급에 실패하면 받음으로 적지 않는다', async () => {
  const a = screen(notion({ prop: null }), SON);
  await a.ready; await a.settle();
  a.learn('1회.');
  await a.settle();
  assert.deepEqual(a.grants, [3]);
  const cloud = notion();
  const b = screen(cloud, SON, { grant: () => false });
  await b.ready; await b.settle();
  b.learn('1회.');
  await b.settle();
  assert.equal(b.store.get(U1).paid, undefined);
  assert.equal(b.store.get(U1).owe, true);
  assert.match(cloud.text(), /,0\]/);
});

test('부모 화면: 아이가 한 데까지 보이고, 끝까지 풀어도 보석과 쓰기가 없다', async () => {
  const cloud = notion();
  const a = screen(cloud, SON);
  await a.ready; await a.settle();
  a.learn('1회.');
  await a.settle();
  const writes = cloud.writes.length;
  const p = screen(cloud, { currentUser: 'son', currentUserName: '아빠' });
  await p.ready; await p.settle();
  assert.match(p.text(), /민수가 한 데까지 보여요/);
  assert.match(p.text(), /✅⬜⬜/);
  p.learn('2회.');
  await p.settle();
  assert.deepEqual(p.grants, []);
  assert.equal(cloud.writes.length, writes);
  assert.equal(p.storage.getItem(KEY), null);
  const off = notion(); off.down = true;
  const q = screen(off, { currentUser: 'son', currentUserName: '아빠' });
  await q.ready; await q.settle();
  assert.match(q.text(), /불러오지 못했어요/);
});

test('문제를 푸는 중에는 늦게 온 진행도로 화면을 바꾸지 않고, 목록으로 오면 보인다', async () => {
  const cloud = notion();
  const a = screen(cloud, SON);
  await a.ready; await a.settle();
  a.press('1회.');
  a.press('▶ 시작');
  const before = a.text();
  const other = device(cloud);
  other.store.markLearn(U2);
  await other.sync([U1, U2]);
  a.listeners.visibilitychange();
  await a.settle();
  assert.equal(a.text(), before);
  a.press('그만하고');
  a.listeners.visibilitychange();
  await a.settle();
  a.press('다른 회차');
  assert.match(a.text(), /2회\.[^|]*\|📖 숙제 책을 펴요/);
});

// ---------- 부모님 폰 ----------
function parentDevice(init) {
  const els = {}; const on = {};
  const addEventListener = (type, fn) => { on[type] = fn; };
  const storage = storageOf(init);
  const w = load(['kids/js/parent_device.js'], { localStorage: storage, location: { replace: (u) => { w.went = u; } },
    addEventListener, document: { addEventListener, getElementById: (id) => (els[id] ||= { attrs: {}, textContent: '', setAttribute(k, v) { this.attrs[k] = v; }, classList: { set: new Set(), add(c) { this.set.add(c); }, remove(c) { this.set.delete(c); } } }) } });
  return { P: w.ParentDevice, storage, els, w, on };
}

test('부모님 폰: 켜고 끄기, 아이 얼굴을 누르면 묻고, 꺼진 기기는 묻지 않는다', () => {
  const d = parentDevice({});
  let looked = ''; let played = 0;
  assert.equal(d.P.ask('민수', () => {}, () => {}), false);
  d.P.toggle('아빠');
  assert.equal(d.els.parentDeviceBtn.attrs['aria-checked'], 'true');
  assert.equal(d.P.ask('민수', (name) => { looked = name; }, () => { played += 1; }), true);
  assert.match(d.els.parentAskChildBtn.textContent, /민수가 할 거예요/);
  d.P.pick('look');
  assert.equal(looked, '아빠');
  d.P.pick('play');
  assert.equal(played, 1);
  assert.ok(Number(d.storage.getItem('MINMIN_PARENT_DEVICE_CHILD_AT')) > 0);
  assert.equal(d.els.parentAskOverlay.classList.set.size, 0);
  assert.equal(d.storage.getItem('MINMIN_ADMIN_SESSION_AT'), null, '비밀번호 시각을 만들지 않는다');
  d.P.toggle('아빠');
  assert.equal(d.P.owner(), '');
});

test('부모 모드 상태: 아이면 빈 값, 시각이 없으면 풀림(이름은 그대로), 부모님 폰이면 유지', () => {
  assert.equal(parentDevice({ currentUserName: '민수' }).P.state(), '');
  assert.equal(parentDevice({ currentUserName: '민수', MINMIN_PARENT_DEVICE: '아빠', MINMIN_PARENT_DEVICE_CHILD_AT: String(Date.now()) }).P.state(), '');
  assert.equal(parentDevice({ currentUserName: '민수', MINMIN_PARENT_DEVICE: '아빠' }).P.state(), 'expired');
  const old = parentDevice({ currentUserName: '엄마' });
  assert.equal(old.P.leaveIfExpired(), true);
  assert.equal(old.w.went, 'index.html?who=1');
  assert.equal(old.storage.getItem('currentUserName'), '엄마');
  assert.equal(parentDevice({ currentUserName: '엄마', MINMIN_PARENT_DEVICE: '엄마' }).P.leaveIfExpired(), false);
  const back = parentDevice({ currentUserName: '민수', MINMIN_PARENT_DEVICE: '엄마' }); // 켜 둔 로비로 돌아왔을 때
  back.P.watch();
  back.w.document.visibilityState = 'visible';
  back.on.visibilitychange();
  assert.equal(back.w.went, 'index.html?who=1');
  assert.equal(back.storage.getItem('currentUserName'), '엄마');
  assert.equal(parentDevice({ currentUserName: '엄마', MINMIN_ADMIN_SESSION_AT: String(Date.now()) }).P.state(), 'on');
});

test('낱말 익힌 날: 이른 날이 남고, 넷째 값이 없는 옛 글도 읽으며, 없으면 쓰지 않는다', () => {
  const old = '{"v":1,"r":{"5-1#3":["261230","261231",1]}}';
  const read = S.parse(old);
  assert.equal(read['5-1#3'].words, '');
  assert.equal(S.pack(read), old, '낱말을 안 익힌 회차는 글이 그대로라 괜히 다시 올리지 않는다');
  const merged = S.merge(read, { '5-1#3': { learn: '', paper: '', paid: false, words: '2027-01-01' } });
  assert.equal(S.pack(merged), '{"v":1,"r":{"5-1#3":["261230","261231",1,"270101"]}}');
  assert.equal(S.merge(merged, { '5-1#3': { words: '2026-12-31' } })['5-1#3'].words, '2026-12-31');
  assert.deepEqual(plain(S.parse(S.pack(merged))), plain(merged));
});
