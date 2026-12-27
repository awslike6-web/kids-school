// 종이접기 스튜디오: 화면 칸 짝맞춤과 완성 보상(미술 경험치·작품마다 하루 한 번) 회귀 시험.
// 실제 origami.js·art-reward.js·reward-grant.js를 가짜 화면과 가짜 노션 위에서 그대로 돌린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('kids/playground/minseo/origami.html');
const js = read('kids/playground/minseo/origami.js');
const settle = async () => { for (let i = 0; i < 30; i++) await new Promise(r => setImmediate(r)); };

function open({ user = 'daughter', name = '민서', store = new Map(), online = true, now = Date.parse('2026-12-27T10:00:00+09:00') } = {}) {
  const net = { online }, clock = { now }, patches = [], alerts = [], errors = [], ids = new Map(), ready = [];
  store.set('currentUser', user); store.set('currentUserName', name);
  const element = () => ({
    style: {}, dataset: {}, handlers: {}, children: [], disabled: false, paused: true, currentTime: 0, textContent: '', innerHTML: '',
    classList: { add() {}, remove() {}, toggle() {} },
    addEventListener(type, fn) { this.handlers[type] = fn; },
    appendChild(child) { this.children.push(child); },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
    load() {}, play() { this.paused = false; }, pause() { this.paused = true; }
  });
  // origami.html에 실제로 있는 id만 돌려준다: 칸이 빠지면 화면과 똑같이 멈춘다
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) ids.set(id, element());
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return clock.now; }
  }
  const window = {
    location: { href: '' }, addEventListener() {},
    StarrDropEngine: { trophies: 0, drops: 0, addTrophies(n) { this.trophies += n; }, addDrop(n) { this.drops += n; } }
  };
  const context = vm.createContext({
    window, Date: FakeDate, Intl, setTimeout, clearTimeout, URL,
    console: { log() {}, warn() {}, error: (...args) => errors.push(args.join(' ')) },
    alert: text => alerts.push(text),
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    document: {
      readyState: 'loading', getElementById: id => ids.get(id) ?? null, querySelectorAll: () => [], createElement: element,
      addEventListener: (type, fn) => type === 'DOMContentLoaded' && ready.push(fn)
    },
    calculateLevelInfo: () => ({ level: 1, remainingForNext: 1 }),
    fetch: async (url, options = {}) => {
      if (!net.online) throw new Error('끊김');
      if (options.method === 'PATCH') { patches.push(JSON.parse(options.body).properties); return { ok: true, json: async () => ({}) }; }
      return { ok: true, json: async () => ({ results: [{ id: 'page', properties: {} }] }) };
    }
  });
  for (const path of ['kids/core/reward-grant.js', 'kids/subjects/art/js/art-reward.js']) vm.runInContext(read(path), context);
  vm.runInContext(js, context);
  ready.forEach(fn => fn());
  const claim = async () => { ids.get('claimOrigamiRewardBtn').handlers.click(); await settle(); };
  return { ids, store, net, clock, patches, alerts, window, claim, drop: window.StarrDropEngine };
}

test('화면을 열면 멈추지 않고 하트 단계 단추 5개와 제목이 나온다', () => {
  const page = open();
  assert.equal(page.ids.get('stepButtonsContainer').children.length, 5);
  assert.match(page.ids.get('currentOrigamiTitle').textContent, /하트/);
});

test('접는 그림이 없는 작품은 고를 수 없고, 도안 없는 인쇄 단추는 숨겨 둔다', () => {
  for (const key of ['frog', 'airplane', 'crane']) assert.match(html, new RegExp(`data-model="${key}" disabled`));
  assert.match(html, /id="printPatternBtn"[^>]*display: none/);
});

test('보상은 사회가 아니라 미술 경험치로 2개 들어간다 (민서 젤리, 민수 다이아몬드)', async () => {
  const minseo = open();
  await minseo.claim();
  assert.equal(minseo.patches.length, 1);
  assert.equal(minseo.patches[0]['미술 경험치'].number, 2);
  assert.equal(minseo.patches[0]['오늘 획득_미술'].number, 2);
  assert.ok(!Object.keys(minseo.patches[0]).some(key => key.includes('사회')));
  assert.equal(minseo.drop.trophies, 50);
  assert.equal(minseo.drop.drops, 1);
  assert.match(minseo.window.location.href, /starr_drop/);

  const minsu = open({ user: 'son', name: '민수' });
  await minsu.claim();
  assert.equal(minsu.patches[0]['다이아몬드 개수'].number, 2);
});

test('같은 작품은 하루 한 번만: 잇달아 누르거나 다시 들어와도 안 주고, 다음 날에는 준다', async () => {
  const first = open();
  first.claim(); await first.claim();
  assert.equal(first.patches.length, 1);

  const again = open({ store: first.store });
  await again.claim();
  assert.equal(again.patches.length, 0);
  assert.equal(again.drop.drops, 0);
  assert.equal(again.window.location.href, '');
  assert.match(again.alerts[0], /오늘 이미/);

  again.clock.now += 24 * 3600000;
  await again.claim();
  assert.equal(again.patches.length, 1);
});

test('아이마다 따로 세고, 부모님 계정에는 아무것도 주지 않는다', async () => {
  const first = open();
  await first.claim();
  const minsu = open({ user: 'son', name: '민수', store: first.store });
  await minsu.claim();
  assert.equal(minsu.patches.length, 1);

  const dad = open({ name: '아빠' });
  await dad.claim();
  assert.equal(dad.patches.length, 0);
  assert.equal(dad.drop.trophies, 0);
  assert.match(dad.alerts[0], /부모님 계정/);
});

test('인터넷이 끊기면 대기열에 한 번만 넣고, 다시 눌러도 늘지 않는다', async () => {
  const page = open({ online: false });
  await page.claim(); await page.claim();
  const queue = Object.values(JSON.parse(page.store.get('MINMIN_REWARD_QUEUE_V1')));
  assert.equal(queue.length, 1);
  assert.equal(queue[0].subject, '미술');
  assert.match(page.alerts[0], /인터넷이 연결되면/);
});

test('넣는 중에 화면을 나가 끝을 못 봤으면 1분 뒤 다시 받을 수 있다', async () => {
  const now = Date.parse('2026-12-27T10:00:00+09:00');
  const store = new Map([['origami_reward_minseo', JSON.stringify({ day: '2026-12-27', ids: { heart: now - 30000 } })]]);
  const page = open({ store, now });
  await page.claim();
  assert.equal(page.patches.length, 0);
  page.clock.now += 60000;
  await page.claim();
  assert.equal(page.patches.length, 1);
});
