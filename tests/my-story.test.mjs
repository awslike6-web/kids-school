// 나만의 이야기책: 실제 자료·문장·그림·책장 코드를 불러 시험한다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const data = require('../kids/subjects/english/data/my_story_l8.js');
const text = require('../kids/js/english_my_story_text.js').create(data);
const { svg } = require('../kids/js/english_my_story_figure.js');
const { create, parse } = require('../kids/js/english_my_story_store.js');
const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const words = line => text.plain(line.en);

/** keys에 든 칸의 모든 조합 */
const combos = keys => keys.reduce((list, key) => list.flatMap(one => data.parts[key].items.map(item => ({ ...one, [key]: item.id }))), [{ ...data.first }]);

test('생김새 문장은 모든 조합에서 he/she has + 길이·모양·색 순서를 지킨다', () => {
  for (const one of combos(['who', 'length', 'shape', 'hair', 'eyes'])) {
    const { en, ko } = text.looks(one);
    assert.equal(text.plain(en), `${one.who === 'he' ? 'He' : 'She'} has ${one.length} ${one.shape} ${one.hair} hair and ${one.eyes} eyes.`);
    assert.match(ko, /^(짧은|긴) .+(생머리|곱슬머리)에 .+ 눈이에요\.$/);
  }
});

test('옷 문장은 모든 조합에서 관사와 조사가 맞다', () => {
  for (const one of combos(['who', 'top', 'topColor', 'bottom', 'bottomColor'])) {
    const en = words(text.clothes(one)), { ko } = text.clothes(one);
    assert.match(en, one.top === 'dress' ? /^(He|She) is wearing a \w+ dress\.$/
      : one.bottom === 'pants' ? /^(He|She) is wearing a \w+ [\w-]+ and \w+ pants\.$/ : /^(He|She) is wearing a \w+ [\w-]+ and a \w+ skirt\.$/);
    assert.doesNotMatch(en, /\ba [aeiou]/);
    assert.match(ko, one.top === 'dress' ? /원피스를 입고/ : /(티셔츠|셔츠|후드티)와 .+(바지|치마)를 입고/);
  }
  for (const one of combos(['who', 'glasses', 'cap'])) {
    const extra = text.extras(one);
    if (one.glasses === 'none' && one.cap === 'none') { assert.equal(extra, null); continue; }
    assert.match(words(extra), /^(He|She) is wearing (glasses|a \w+ cap|glasses and a \w+ cap)\.$/);
    assert.match(extra.ko, /^(안경을|\S+ 모자를|안경과 \S+ 모자를) 쓰고 있어요\.$/);
  }
});

test('책은 네 쪽이고 이름·him/her가 맞으며 저장 글자는 그대로 되돌아온다', () => {
  for (const one of combos(['name', 'who', 'top', 'cap'])) {
    const pages = text.pages(one), name = text.item(one, 'name').en;
    assert.deepEqual(pages.map(page => page.kind), ['cover', 'looks', 'clothes', 'find']);
    assert.equal(text.script(pages[0]), `This is my friend, ${name}.`);
    assert.equal(words(pages[3].yes), one.who === 'he' ? 'You found him! He looks cool!' : 'You found her! She looks cool!');
    const code = text.encode(one);
    assert.doesNotMatch(code, /::/);
    assert.equal(text.encode(text.decode(code)), code);
    assert.match(svg(one, text, name), /^<svg [\s\S]+<\/svg>$/);
    assert.doesNotMatch(svg(one, text, name), /undefined|NaN/);
  }
  for (const bad of ['', 'sam', text.encode(data.first).replace('sam', 'zzz')]) assert.equal(text.decode(bad), null);
});

test('친구 찾기: 정답은 하나, 나머지 셋은 한 군데씩만 다르고 그림이 모두 다르다', () => {
  let seed = 7; const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (const one of combos(['length', 'shape', 'hair', 'eyes', 'top', 'glasses', 'cap'])) {
    const list = text.lineup(one, random);
    assert.equal(list.length, 4);
    assert.equal(list.filter(item => item.right).length, 1);
    assert.equal(new Set(list.map(item => svg(item.choice, text))).size, 4);
    for (const item of list.filter(row => !row.right)) {
      assert.deepEqual(text.keys.filter(key => item.choice[key] !== one[key]), [item.spot]);
      assert.ok(text.item(item.choice, item.spot), item.spot);
    }
  }
});

// ---------- 책장 ----------
const A = text.encode(data.first), B = text.encode({ ...data.first, name: 'mia' }), C = text.encode({ ...data.first, name: 'leo' });
const cloud = () => ({ rows: [], hidden: [], lag: false, down: false, saveFail: false, lostReply: false, paid: [], pay: 'paid' });
function device(net, { child = 'minsu', unit = 'L8', memory = new Map() } = {}) {
  const clock = { now: Date.parse('2026-12-27T10:00:00+09:00') };
  let seq = 0;
  const store = create({
    child, unit, valid: code => Boolean(text.decode(code)), now: () => clock.now, random: () => (++seq * 0.0137 + memory.size * 0.31 + net.rows.length * 0.0071) % 1,
    storage: { getItem: key => memory.get(key) ?? null, setItem: (key, value) => memory.set(key, value) },
    stamp: () => new Date(clock.now + 9 * 3600e3).toISOString().slice(0, 19),
    query: async prefix => { if (net.down) throw new Error('끊김'); return net.rows.filter(row => row.startsWith(prefix) && !net.hidden.includes(row)); },
    append: async title => {
      if (net.down || net.saveFail) throw new Error('못 씀');
      net.rows.push(title);
      if (net.lag) net.hidden.push(title);
      if (net.lostReply) throw new Error('답을 못 받음');
    },
    give: async (id, amount) => { if (net.pay !== 'failed') net.paid.push([id, amount]); return net.pay; }
  });
  return { store, memory, minute: n => { clock.now += n * 60000; } };
}

test('하루 첫 책에만 +3, 똑같은 책은 다시 넣지 않고, 다음 날은 또 받는다', async () => {
  const net = cloud(), { store, minute } = device(net);
  assert.deepEqual(await store.add(A), { saved: true, prize: 'paid' });
  assert.deepEqual(await store.add(A), { same: true });
  minute(5);
  assert.deepEqual(await store.add(B), { saved: true, prize: null });
  assert.deepEqual(net.paid, [['english-story-minsu-2026-12-27', 3]]);
  minute(24 * 60);
  assert.equal((await store.add(C)).prize, 'paid');
  assert.deepEqual(store.books().map(book => book.code), [C, B, A]);
  assert.deepEqual(Object.keys(parse(net.rows[0])), ['title', 'name', 'unit', 'at', 'code', 'mark']);
});

test('인터넷이 없을 때 만든 책은 기기에 남고, 다시 열면 한 번만 올라가며 보상도 한 번이다', async () => {
  const net = cloud(), phone = device(net);
  net.down = true;
  assert.deepEqual(await phone.store.add(A), { saved: false, prize: null });
  await phone.store.add(B);
  assert.deepEqual(phone.store.books().map(book => book.unsent), [true, true]);
  net.down = false;
  const again = device(net, { memory: phone.memory });
  await Promise.all([again.store.sync(), again.store.sync()]);
  assert.deepEqual([net.rows.length, net.paid.length, again.store.books().some(book => book.unsent)], [2, 1, false]);
});

test('저장은 됐는데 답을 못 받은 책은 다시 쓰지 않는다', async () => {
  const net = cloud(), { store } = device(net);
  net.lostReply = true;
  assert.equal((await store.add(A)).saved, false);
  net.lostReply = false;
  assert.equal(await store.sync(), 'paid');
  assert.deepEqual([net.rows.length, store.books().length], [1, 1]);
});

test('방금 올린 책이 조회에 늦게 보여도 책장에 있고, 노션에서 지운 책은 나중에 사라진다', async () => {
  const net = cloud(), { store, minute } = device(net);
  net.lag = true;
  assert.equal((await store.add(A)).prize, 'paid');
  await store.sync();
  assert.equal(store.books().length, 1);
  net.rows.length = 0; minute(11); await store.sync();
  assert.equal(store.books().length, 0);
});

test('다른 기기에서 그날 먼저 만든 책이 있으면 보상은 거듭 나가지 않는다', async () => {
  const net = cloud(), one = device(net), two = device(net);
  await one.store.add(A);
  two.minute(3);
  assert.equal((await two.store.add(B)).prize, null);
  assert.equal(net.paid.length, 1);
});

test('오프라인에서 먼저 만든 책이 나중에 올라가도, 단원이 달라도 하루 보상은 한 번이다', async () => {
  const net = cloud(), one = device(net), two = device(net), other = device(net, { unit: 'L9' });
  net.down = true; await one.store.add(A); net.down = false;
  two.minute(5);
  assert.equal((await two.store.add(B)).prize, 'paid');
  assert.equal(await one.store.sync(), null);
  other.minute(9);
  assert.equal((await other.store.add(C)).prize, null);
  assert.deepEqual([net.paid.length, net.rows.length, other.store.books().length, one.store.books().length], [1, 3, 1, 2]);
});

test('첫 책 보상이 끝나지 않은 채 둘째 책을 만들어도 첫 책 보상은 남아 한 번 들어간다', async () => {
  const net = cloud(), { store, minute } = device(net);
  net.pay = 'failed'; await store.add(A); minute(2);
  net.pay = 'paid';
  assert.equal((await store.add(B)).prize, 'paid');
  net.rows.length = 0; minute(20); await store.sync();
  assert.equal((await store.add(C)).prize, null); // 책을 지워도 그날 보상을 또 받지 않는다
  assert.equal(net.paid.length, 1);
});

test('보상을 못 넣었으면 다음에 열 때 넣고, 아이끼리 책장이 섞이지 않는다', async () => {
  const net = cloud(), { store } = device(net);
  net.pay = 'failed';
  assert.equal((await store.add(A)).prize, 'failed');
  net.pay = 'paid';
  assert.equal(await store.sync(), 'paid');
  assert.equal(await store.sync(), null);
  const sister = device(net, { child: 'minseo' });
  await sister.store.load();
  assert.equal(sister.store.books().length, 0);
});

test('화면이 쓰는 id가 모두 있고, 8단원 동화와 영어 방에서 이어진다', () => {
  const html = read('kids/subjects/english/my_story.html'), js = read('kids/js/english_my_story.js');
  for (const [, id] of js.matchAll(/\$\('(\w+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
  for (const [, id] of js.matchAll(/\['(\w+)', (?:\(|open|read)/g)) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(read('kids/subjects/english/data/story_eng_5_2_l8.js'), /makeLink: \{ url: "my_story\.html"/);
  assert.match(read('kids/js/english_storybook.js'), /my_story\.html/);
});
