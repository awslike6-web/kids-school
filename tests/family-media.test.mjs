// ========================================================
// 🔒 가족 사진함 화면 모듈 시험 (node --test)
// - 실제 kids/core/family-media.js와 gallery-data-sync.js를 불러, 키 유무·오류·저장 내용을 확인한다.
// ========================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const ITEM = { id: 'evt_a', author: '민서', title: '지어낸 소풍', desc: '비밀 글', date: '2026-09-01',
  imageUrl: 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1/sig/media/minseo/activities/a.png', videoUrl: '' };
const reply = (status, body = {}) => async () => ({ ok: status === 200, status, json: async () => body });
const plain = (v) => JSON.parse(JSON.stringify(v));

function open({ key = 'k', fetch = reply(200, { items: [ITEM], expiresAt: Date.now() + 8e7 }), saved = {}, files = [] } = {}) {
  const store = { ...saved };
  const storage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
  const seen = [];
  const { sandbox } = loadBrowserScripts(['kids/core/family-media.js', ...files], {
    storage, fetch: (url, init) => { seen.push({ url, init }); return fetch(url, init); },
  });
  sandbox.FamilyAuth = { getKey: () => key };
  return { sandbox, media: sandbox.FamilyMedia, seen, store };
}

test('가족 키가 없으면 서버에 묻지 않고 no-key, 목록은 비어 있다', async () => {
  const { media, seen } = open({ key: '' });
  assert.equal(await media.load(), 'no-key');
  assert.deepEqual(plain(media.items()), []);
  assert.equal(seen.length, 0);
});

test('CHANGE를 받은 화면이 다시 load를 불러도 되풀이하지 않는다 (키가 없을 때 한 해 책, 2026-12-27)', async () => {
  const { sandbox, media, seen } = open({ key: '' });
  let signals = 0;
  const inner = [];
  sandbox.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init.detail; } };
  sandbox.dispatchEvent = () => { signals += 1; if (signals < 50) inner.push(media.load()); };
  assert.equal(await media.load(), 'no-key');
  assert.deepEqual(await Promise.all(inner), ['no-key']);
  assert.equal(signals, 1);
  assert.equal(await media.load(), 'no-key', '끝난 뒤에는 다시 부를 수 있다');
  assert.equal(signals, 2);
  assert.equal(seen.length, 0);
});

test('가족 키를 머리말로 보내고, 동시에 불러도 요청은 하나다', async () => {
  const { media, seen } = open();
  assert.deepEqual(await Promise.all([media.load(), media.load()]), ['ready', 'ready']);
  assert.equal(seen.length, 1);
  assert.equal(seen[0].init.headers['X-Family-Key'], 'k');
  assert.ok(!seen[0].url.includes('?'), '키를 주소에 넣지 않는다');
  assert.equal(media.items()[0].id, 'evt_a');
});

test('다른 목록(한 해 책)도 같은 서버·같은 머리말로 청한다', async () => {
  const { media, seen } = open();
  await media.load();
  const res = await media.request('book/2026');
  assert.equal(res.status, 200);
  assert.equal(seen[1].url, seen[0].url.replace('special-days', 'book/2026'));
  assert.deepEqual(plain(seen[1].init), plain(seen[0].init));
});

test('틀린 키는 bad-key, 서버 오류는 error, 받은 목록이 있으면 다음 실패에도 보여 준다', async () => {
  assert.equal(await open({ fetch: reply(401) }).media.load(), 'bad-key');
  assert.equal(await open({ fetch: reply(503) }).media.load(), 'error');
  let ok = true;
  const { media } = open({ fetch: () => reply(ok ? 200 : 503, { items: [ITEM] })() });
  await media.load();
  ok = false;
  assert.equal(await media.load(), 'ready');
  assert.equal(media.items().length, 1);
});

test('갤러리는 반응과 직접 쓴 추억만 저장하고, 목록을 못 받은 때에도 전에 남긴 반응을 지우지 않는다', async () => {
  const KEY = 'MY_STUDY_ROOM_SPECIAL_DAYS_DATA';
  const before = [
    { id: 'evt_custom_1', title: '내가 쓴 추억', desc: '내 글' },
    { ...ITEM, desc: '예전에 저장된 글', likes: 3, stickers: { heart: 1 }, comments: [{ text: '좋아' }] },
  ];
  const reaction = { id: 'evt_a', likes: 3, stickers: { heart: 1 }, comments: [{ text: '좋아' }] };
  for (const key of ['k', '']) {
    const { sandbox, media, store } = open({ key, saved: { [KEY]: JSON.stringify(before) }, files: ['kids/common_space/gallery-data-sync.js'] });
    await media.load();
    sandbox.loadSpecialDaysData();
    const shown = plain(sandbox.specialDaysData);
    assert.deepEqual(shown.map(s => s.id), key ? ['evt_a', 'evt_custom_1'] : ['evt_custom_1']);
    if (key) assert.deepEqual([shown[0].likes, shown[0].desc], [3, '비밀 글']);
    const saved = JSON.parse(store[KEY]);
    assert.deepEqual(saved.find(s => s.id === 'evt_a'), reaction);
    assert.equal(saved.find(s => s.id === 'evt_custom_1').desc, '내 글');
    assert.doesNotMatch(store[KEY], /family-media|비밀 글|예전에 저장된 글|지어낸 소풍/);
  }
});

test('받은 목록이 있을 때의 실패는 화면에 알리지 않는다 (사진 오류 → 다시 그리기 되풀이 방지)', async () => {
  let ok = true;
  const { sandbox, media } = open({ fetch: () => reply(ok ? 200 : 503, { items: [ITEM] })() });
  const signals = [];
  sandbox.dispatchEvent = (e) => signals.push(e.detail.state);
  sandbox.CustomEvent = class { constructor(type, init) { this.type = type; this.detail = init.detail; } };
  await media.load();
  ok = false;
  await media.load();
  assert.deepEqual(signals, ['ready']);
});

test('목록 모양이 아닌 응답은 오류로 본다', async () => {
  assert.equal(await open({ fetch: reply(200, { items: null }) }).media.load(), 'error');
});

test('하루방은 예전에 기기에 남은 가족 사진 주소·글을 지우고, 직접 쓴 이야기와 고친 제목은 남긴다', () => {
  const KEY = 'haru_special_stories_minseo';
  const { store } = open({ files: ['kids/subjects/haru/js/haru-special-days.js'], saved: { [KEY]: JSON.stringify([
    { id: 'evt_custom_1', title: '내 이야기', desc: '내 글' }, { ...ITEM, title: '고친 제목', _userEditedTitle: true }, { ...ITEM, id: 'evt_b' },
  ]) } });
  assert.deepEqual(JSON.parse(store[KEY]), [
    { id: 'evt_custom_1', title: '내 이야기', desc: '내 글' }, { id: 'evt_a', title: '고친 제목', _userEditedTitle: true },
  ]);
});
