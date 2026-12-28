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
  const net = { online }, clock = { now }, patches = [], alerts = [], errors = [], ids = new Map(), ready = [], frames = [];
  let time = 0;
  store.set('currentUser', user); store.set('currentUserName', name);
  const element = () => ({
    style: {}, dataset: {}, handlers: {}, children: [], disabled: false, paused: true, currentTime: 0, textContent: '', innerHTML: '',
    classList: { add() {}, remove() {}, toggle() {} }, parentElement: { classList: { toggle() {} } },
    addEventListener(type, fn) { this.handlers[type] = fn; },
    appendChild(child) { this.children.push(child); },
    getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 360, height: 360 }), setAttribute() {}, setPointerCapture() {}, scrollIntoView() {},
    load() {}, play() { this.paused = false; }, pause() { this.paused = true; }
  });
  // origami.html에 실제로 있는 id만 돌려준다: 칸이 빠지면 화면과 똑같이 멈춘다
  for (const [, id] of html.matchAll(/\bid="([^"]+)"/g)) ids.set(id, element());
  const modelBtns = [...html.matchAll(/data-model="(\w+)"( disabled)?/g)].filter(m => !m[2]).map(([, model]) => Object.assign(element(), { dataset: { model } }));
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return clock.now; }
  }
  const window = {
    location: { href: '' }, addEventListener() {}, matchMedia: () => ({ matches: false }), spoken: [], speakFairyTTS(text) { this.spoken.push(text); },
    StarrDropEngine: { trophies: 0, drops: 0, addTrophies(n) { this.trophies += n; }, addDrop(n) { this.drops += n; } }
  };
  const context = vm.createContext({
    window, Date: FakeDate, Intl, setTimeout, clearTimeout, URL,
    console: { log() {}, warn() {}, error: (...args) => errors.push(args.join(' ')) },
    alert: text => alerts.push(text),
    requestAnimationFrame: fn => frames.push(fn), ResizeObserver: class { constructor(fn) { this.fn = fn; } observe() { this.fn(); } },
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    document: {
      readyState: 'loading', getElementById: id => ids.get(id) ?? null, querySelectorAll: selector => selector === '.origami-model-btn' ? modelBtns : [], createElement: element,
      addEventListener: (type, fn) => type === 'DOMContentLoaded' && ready.push(fn)
    },
    calculateLevelInfo: () => ({ level: 1, remainingForNext: 1 }),
    fetch: async (url, options = {}) => {
      if (!net.online) throw new Error('끊김');
      if (options.method === 'PATCH') { patches.push(JSON.parse(options.body).properties); return { ok: true, json: async () => ({}) }; }
      return { ok: true, json: async () => ({ results: [{ id: 'page', properties: {} }] }) };
    }
  });
  const minseo = 'kids/playground/minseo/';
  for (const path of ['kids/core/reward-grant.js', 'kids/subjects/art/js/art-reward.js', `${minseo}origami-engine.js`, `${minseo}origami-folds.js`, `${minseo}origami-play.js`, `${minseo}origami-fold.js`]) vm.runInContext(read(path), context);
  vm.runInContext(js, context);
  ready.forEach(fn => fn());
  const claim = async () => { ids.get('claimOrigamiRewardBtn').handlers.click(); await settle(); };
  const pick = model => { const btn = modelBtns.find(b => b.dataset.model === model); btn.handlers.click({ currentTarget: btn }); };
  const wait = ms => { for (const end = time + ms; time < end;) { time += 50; frames.splice(0).forEach(fn => fn(time)); } }; // 화면 그리기를 시간만큼 돌린다
  return { pick, wait, ids, store, net, clock, patches, alerts, window, claim, drop: window.StarrDropEngine };
}

test('화면을 열면 멈추지 않고 하트를 접을 종이와 단계 단추 8개가 나오고, 갑자기 말하지 않는다', () => {
  const page = open();
  assert.equal(page.ids.get('stepButtonsContainer').children.length, 8);
  assert.match(page.ids.get('currentOrigamiTitle').textContent, /하트/);
  assert.equal(page.window.spoken.length, 0);
});

test('열다섯 작품을 모두 고를 수 있고, 도안 없는 인쇄 단추는 숨겨 둔다', () => {
  assert.deepEqual([...html.matchAll(/data-model="(\w+)"( disabled)?/g)].map(m => [m[1], !!m[2]]), ['heart', 'tulip', 'box', 'dog', 'fortune', 'ttakji', 'top', 'star', 'balloon', 'hippo', 'hat', 'boat', 'frog', 'airplane', 'crane'].map(key => [key, false]));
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

test('하루 세 작품까지만: 네 번째 작품은 안 주고, 실패한 것은 세지 않고, 다음 날과 다른 아이는 새로 센다', async () => {
  const day = '2026-12-27', now = Date.parse(`${day}T10:00:00+09:00`), book = ids => new Map([['origami_reward_minseo', JSON.stringify({ day, ids })]]);
  const third = open({ now, store: book({ crane: 'done', frog: 'done' }) });
  await third.claim();
  assert.equal(third.patches.length, 1);
  assert.deepEqual(JSON.parse(third.store.get('origami_reward_minseo')).ids, { crane: 'done', frog: 'done', heart: 'done' });

  const fourth = open({ now, store: book({ crane: 'done', frog: 'done', airplane: 'done' }) });
  await fourth.claim();
  assert.equal(fourth.patches.length, 0);
  assert.equal(fourth.drop.trophies + fourth.drop.drops, 0);
  assert.equal(fourth.window.location.href, '');
  assert.match(fourth.alerts[0], /보상 3번을 모두 받았어요/);
  assert.equal(JSON.parse(fourth.store.get('origami_reward_minseo')).ids.heart, undefined);

  const minsu = open({ now, user: 'son', name: '민수', store: fourth.store });
  await minsu.claim();
  assert.equal(minsu.patches.length, 1);
  fourth.clock.now += 24 * 3600000;
  await fourth.claim();
  assert.equal(fourth.patches.length, 1);

  // 지급이 실패하면 장부에서 지워져 자리를 차지하지 않는다
  const broken = open({ now, store: book({ crane: 'done', frog: 'done' }) });
  const grant = broken.window.MinminRewardGrant;
  broken.window.MinminRewardGrant = { ...grant, grant: async () => { throw new Error('실패'); } };
  await broken.claim();
  assert.equal(JSON.parse(broken.store.get('origami_reward_minseo')).ids.heart, undefined);
  broken.window.MinminRewardGrant = grant;
  await broken.claim();
  assert.equal(broken.patches.length, 1);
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

test('비행기를 고르면 접는 종이가 열리고, 마지막 날개를 펴야 보상 단추가 나온다', async () => {
  const page = open(), show = id => page.ids.get(id).style.display, press = id => page.ids.get(id).handlers.click();
  page.pick('airplane');
  assert.equal(show('videoPlayerSection'), 'none');
  assert.match(page.window.spoken[0], /반으로 접었다/);
  assert.match(page.ids.get('claimOrigamiRewardBtn').textContent, /비행기/);

  for (let i = 1; i < 10; i++) press('nextStepBtn');
  assert.equal(page.ids.get('stepProgressIndicator').textContent, '10 / 10 단계');
  assert.equal(show('origamiCompleteArea'), 'none');
  press('foldPlayBtn'); page.wait(3000);
  assert.equal(show('origamiCompleteArea'), 'block');
  assert.equal(page.ids.get('foldPlayBtn').textContent, '날려 보기');

  await page.claim();
  assert.equal(page.patches[0]['미술 경험치'].number, 2);
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.airplane, 'done');
});

test('개구리: 13단계를 접어 세우면 보상이 나오고, 톡 누르면 뛰고 밀면 돌려 본다. 비행기와 따로 센다', async () => {
  const page = open({ store: new Map([['origami_reward_minseo', JSON.stringify({ day: '2026-12-27', ids: { airplane: 'done' } })]]) });
  const canvas = page.ids.get('foldCanvas'), btn = page.ids.get('foldPlayBtn'), move = (...list) => list.forEach(([type, x, y]) => canvas.handlers[type]({ type, pointerId: 1, clientX: x, clientY: y }));
  page.pick('frog');
  assert.match(page.window.spoken[0], /반으로 접기/);
  for (let i = 1; i < 7; i++) page.ids.get('nextStepBtn').handlers.click();
  page.wait(100); // 앞발: 두 점이 한곳에 모여 있어 오른쪽으로 끌어도 접힌다
  move(['pointerdown', 180, 70], ['pointermove', 260, 90], ['pointerup', 260, 90]); page.wait(2500);
  assert.equal(page.ids.get('foldScrub').value, 1000);
  for (let i = 7; i < 13; i++) page.ids.get('nextStepBtn').handlers.click();
  assert.equal(page.ids.get('stepProgressIndicator').textContent, '13 / 13 단계');
  assert.equal(btn.textContent, '세워 보기');
  btn.handlers.click(); page.wait(3000);
  assert.equal(btn.textContent, '폴짝 뛰기');
  move(['pointerdown', 180, 200], ['pointermove', 230, 200], ['pointerup', 230, 200]);
  assert.equal(btn.disabled, false);
  move(['pointerdown', 180, 200], ['pointermove', 183, 202], ['pointerup', 183, 202]);
  assert.equal(btn.disabled, true);
  page.wait(2500); assert.equal(btn.disabled, false);
  await page.claim();
  assert.equal(page.patches.length, 1);
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.frog, 'done');
});

test('종이학: 20단계를 접어 날개를 펴면 보상이 나오고, 톡 누르면 날갯짓을 한다. 다른 작품과 따로 센다', async () => {
  const page = open({ store: new Map([['origami_reward_minseo', JSON.stringify({ day: '2026-12-27', ids: { airplane: 'done', frog: 'done' } })]]) });
  const canvas = page.ids.get('foldCanvas'), btn = page.ids.get('foldPlayBtn'), next = page.ids.get('nextStepBtn'), scrub = page.ids.get('foldScrub');
  page.pick('crane');
  assert.match(page.window.spoken[0], /반으로 접었다/);
  for (let i = 1; i < 20; i++) { btn.handlers.click(); page.wait(3500); assert.equal(scrub.value, 1000, `${i}단계`); next.handlers.click(); }
  assert.equal(page.ids.get('stepProgressIndicator').textContent, '20 / 20 단계');
  assert.equal(page.ids.get('origamiCompleteArea').style.display, 'none');
  assert.equal(btn.textContent, '날개 펴기');
  btn.handlers.click(); page.wait(3000);
  assert.equal(btn.textContent, '날갯짓하기');
  for (const [type, x] of [['pointerdown', 180], ['pointermove', 182], ['pointerup', 182]]) canvas.handlers[type]({ type, pointerId: 1, clientX: x, clientY: 200 });
  assert.equal(btn.disabled, true);
  page.wait(3500); assert.equal(btn.disabled, false);
  await page.claim();
  assert.equal(page.patches.length, 1);
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.crane, 'done');
});

/** 처음부터 단추로 끝까지 접는다. 마지막 단계는 세우기만 하고 보상은 받지 않는다. */
function foldAll(page, model, count) {
  const btn = page.ids.get('foldPlayBtn'), scrub = page.ids.get('foldScrub'), area = page.ids.get('origamiCompleteArea');
  page.pick(model);
  for (let i = 1; i < count; i++) { btn.handlers.click(); page.wait(3500); assert.equal(scrub.value, 1000, `${i}단계`); page.ids.get('nextStepBtn').handlers.click(); }
  assert.equal(page.ids.get('stepProgressIndicator').textContent, `${count} / ${count} 단계`);
  assert.equal(area.style.display, 'none');
  btn.handlers.click(); page.wait(3000);
  assert.equal(area.style.display, 'block');
  const canvas = page.ids.get('foldCanvas'), send = (type, x, y) => canvas.handlers[type]({ type, pointerId: 1, clientX: x, clientY: y });
  return { btn, desc: () => page.ids.get('stepDescText').textContent, send, tap(x, y) { send('pointerdown', x, y); send('pointerup', x, y); } };
}

test('동서남북: 10단계를 접으면 보상이 나오고, 톡 누르면 움직인 뒤 숫자를 골라 할 일을 듣는다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'fortune', 10), missions = page.window.ORIGAMI_FOLDS.fortune.at(-1).fold.missions;
  assert.equal(btn.textContent, '몇 번 움직일까?');
  tap(180, 180); assert.equal(btn.disabled, true, '움직이는 중');
  page.wait(5200); assert.equal(btn.disabled, false);
  assert.match(desc(), /^[3-8]번 움직였어요/);
  let told = ''; // 벌어진 입 안쪽을 훑어 숫자를 찾는다
  for (let y = 90; y < 260 && !told; y += 10) { tap(180, y); if (/^[1-8]번! /.test(desc())) { told = desc(); const before = page.window.spoken.length; tap(180, y); assert.equal(page.window.spoken.length, before + 1, '같은 숫자도 다시 읽는다'); } else page.wait(5200); }
  assert.equal(told.slice(4), missions[told[0] - 1]);
  assert.equal(page.window.spoken.at(-1), told);
  page.ids.get('prevStepBtn').handlers.click();
  assert.doesNotMatch(desc(), /번!/, '단계를 옮기면 원래 설명으로 돌아온다');
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.fortune, 'done');
});

test('강아지: 7단계를 접으면 종이 위에만 그림이 그려지고, 단추로 지운다', async () => {
  const page = open(), { btn, send, tap } = foldAll(page, 'dog', 7);
  assert.equal(btn.textContent, '지우고 다시 그리기');
  const touch = (x, y) => { let kept = true; page.ids.get('foldCanvas').handlers.touchstart({ changedTouches: [{ clientX: x, clientY: y }], preventDefault() { kept = false; } }); return !kept; };
  assert.equal(touch(180, 180), true, '종이 위에서는 화면이 밀리지 않는다');
  assert.equal(touch(180, 20), false, '종이 밖을 밀면 화면이 움직인다');
  tap(150, 170); send('pointerdown', 160, 200); send('pointermove', 180, 210); send('pointermove', 200, 200); send('pointerup', 200, 200); page.wait(100);
  assert.equal(btn.disabled, false);
  let lines; const { face } = page.window.OrigamiPlay, draw = face.draw; face.draw = (v, ...rest) => { lines = v.toy.lines?.length ?? 0; draw(v, ...rest); };
  for (const value of [700, 1000]) page.ids.get('foldScrub').handlers.input({ target: { value } });
  page.wait(100); assert.equal(lines, 2, '막대를 끌어도 그림이 남는다');
  btn.handlers.click(); page.wait(100); assert.equal(lines, 0);
  assert.equal(btn.disabled, false, '지우기는 기다리지 않는다');
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.dog, 'done');
});

test('딱지: 8단계를 접으면 보상이 나오고, 가장자리를 치면 뒤집혀 따고 가운데를 치면 그대로다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'ttakji', 9), hit = act => { const n = page.window.spoken.length; act(); assert.equal(btn.disabled, true); page.wait(2300); assert.equal(btn.disabled, false); assert.equal(page.window.spoken.length, n + 1, '한 번만 말한다'); return desc(); };
  assert.equal(btn.textContent, '내리치기');
  assert.match(hit(() => btn.handlers.click()), /가장자리를 노려/);
  const r = page.ids.get('foldCanvas').getBoundingClientRect(), s = Math.min(r.width, r.height) * .52, at = (dx, dy) => [r.left + r.width / 2 + dx * s, r.top + r.height * .52 - (.3 + dy) * s * Math.cos(.68)];
  assert.match(hit(() => tap(...at(0, 0))), /가장자리를 노려/, '가운데를 누르면 안 넘어간다');
  assert.match(hit(() => tap(...at(.28, 0))), /1장 땄어요/, '오른쪽 가장자리');
  assert.match(hit(() => tap(...at(0, 0))), /2장 땄어요/, '뒤집힌 딱지를 누르면 가운데여도 다음 딱지를 제대로 친다');
  assert.match(hit(() => btn.handlers.click()), /3장 땄어요/);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.ttakji, 'done');
});

test('표창: 14단계를 접으면 보상이 나오고, 날릴 때마다 풍선이 하나씩 줄고 다 터뜨리면 새로 나온다', async () => {
  const page = open(), { btn, desc } = foldAll(page, 'star', 14), go = () => { const n = page.window.spoken.length; btn.handlers.click(); assert.equal(btn.disabled, true); page.wait(2000); assert.equal(btn.disabled, false); assert.equal(page.window.spoken.length, n + 1); return desc(); };
  assert.equal(btn.textContent, '표창 날리기');
  for (const left of [4, 3, 2, 1]) assert.match(go(), new RegExp(`${left}개 남았어요`));
  assert.match(go(), /모두 터뜨렸어요/); assert.match(go(), /4개 남았어요/);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.star, 'done');
});

test('하트: 8단계를 접으면 보상이 나오고, 누를 때마다 다른 말로 마음을 전한다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'heart', 8), lines = page.window.ORIGAMI_FOLDS.heart.at(-1).fold.lines;
  assert.equal(btn.textContent, '마음 전하기');
  for (const [, say] of [...lines, lines[0]]) { tap(180, 180); assert.equal(btn.disabled, true); assert.equal(desc(), say); assert.equal(page.window.spoken.at(-1), say); page.wait(2600); assert.equal(btn.disabled, false); }
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.heart, 'done');
});

test('튤립: 8단계를 접으면 보상이 나오고, 다섯 송이까지 한 송이씩 피고 나면 함께 춤춘다', async () => {
  const page = open(), { btn, desc } = foldAll(page, 'tulip', 8), go = () => { btn.handlers.click(); page.wait(2800); assert.equal(btn.disabled, false); return desc(); };
  for (const word of [/두 송이/, /세 송이/, /네 송이/, /꽃밭 완성/, /춤을 춰요/, /춤을 춰요/]) assert.match(go(), word);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.tulip, 'done');
});

test('상자: 12단계를 접으면 보상이 나오고, 사탕을 세며 열 개를 채우면 쏟아지고 다시 담는다', async () => {
  const page = open(), { btn, desc } = foldAll(page, 'box', 12), go = () => { btn.handlers.click(); assert.equal(btn.disabled, true); page.wait(2100); assert.equal(btn.disabled, false); return desc(); };
  assert.equal(btn.textContent, '사탕 담기');
  assert.equal(go(), '사탕 한 개! 아홉 개 더 담으면 열 개예요.'); for (let i = 2; i < 9; i++) go();
  assert.equal(go(), '사탕 아홉 개! 한 개 더 담으면 열 개예요.'); assert.match(go(), /열 개! 상자가 가득/); assert.match(go(), /와르르/); assert.match(go(), /사탕 한 개!/);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.box, 'done');
});

test('상자: 벽은 노란 점을 끌어서도 세우고, 조금만 끌면 되돌아간다', () => {
  const page = open(), canvas = page.ids.get('foldCanvas'), scrub = page.ids.get('foldScrub'); page.pick('box');
  for (let i = 1; i < 10; i++) page.ids.get('nextStepBtn').handlers.click(); page.wait(100); // 10단계: 위쪽 끝을 한가운데로
  const drag = (from, to) => { for (const [type, y] of [['pointerdown', from], ['pointermove', to], ['pointerup', to]]) canvas.handlers[type]({ type, pointerId: 1, clientX: 180, clientY: y }); page.wait(2600); };
  const top = [...Array(36).keys()].map(i => i * 5).find(y => { drag(y, y + 90); return scrub.value > 0; });
  assert.ok(top != null, '잡히는 자리'); assert.equal(scrub.value, 1000);
  page.ids.get('nextStepBtn').handlers.click(); page.ids.get('prevStepBtn').handlers.click(); page.wait(100);
  drag(top + 5, top + 12); assert.equal(scrub.value, 0);
});

test('풍선: 15단계를 접으면 보상이 나오고, 누르면 튀긴 횟수를 말한다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'balloon', 15);
  assert.equal(btn.textContent, '통통 튀기기');
  tap(180, 200); assert.equal(btn.disabled, true); page.wait(2500); assert.equal(btn.disabled, false); assert.match(desc(), /3번 튀었어요!$/);
  btn.handlers.click(); page.wait(3300); assert.match(desc(), /5번 튀었어요! 신기록/);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.balloon, 'done');
});

test('팽이: 12단계를 접으면 보상이 나오고, 돌리면 몇 바퀴인지 말한다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'top', 12);
  assert.equal(btn.textContent, '팽이 돌리기');
  tap(180, 200); assert.equal(btn.disabled, true); page.wait(3800); assert.equal(btn.disabled, false); assert.match(desc(), /12바퀴 돌았어요!$/);
  btn.handlers.click(); page.wait(4500); assert.match(desc(), /18바퀴 돌았어요! 신기록/);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.top, 'done');
});

test('하마: 7단계를 접으면 보상이 나오고, 톡 누를 때마다 다른 말을 읽어 준다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'hippo', 7), heard = [];
  assert.equal(btn.textContent, '하마야, 말해 줘');
  for (let i = 0; i < 2; i++) {
    const before = page.window.spoken.length;
    tap(180, 200); assert.equal(btn.disabled, true);
    assert.equal(page.window.spoken.length, before + 1, '입을 움직이는 동안 한 번만 말한다');
    heard.push(desc()); page.wait(6000); assert.equal(btn.disabled, false);
    assert.equal(page.window.spoken.length, before + 1);
  }
  assert.match(heard[0], /수다쟁이 하마/); assert.notEqual(heard[0], heard[1]);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.hippo, 'done');
});

test('모자: 8단계를 접으면 보상이 나오고, 톡 누르면 다른 친구가 쓰고 말한다', async () => {
  const page = open(), { btn, desc, tap } = foldAll(page, 'hat', 8);
  assert.equal(btn.textContent, '다른 친구 씌우기');
  tap(180, 200); assert.equal(btn.disabled, true);
  page.wait(1900); assert.equal(btn.disabled, false);
  assert.match(desc(), /곰돌이/); assert.match(page.window.spoken.at(-1), /곰돌이/);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.hat, 'done');
});

test('종이배: 13단계를 접으면 보상이 나오고, 톡 누르면 한 바퀴 돌고 돌아온다', async () => {
  const page = open(), { btn, tap } = foldAll(page, 'boat', 13);
  assert.equal(btn.textContent, '한 바퀴 돌기');
  tap(180, 200); assert.equal(btn.disabled, true);
  page.wait(6600); assert.equal(btn.disabled, false);
  await page.claim();
  assert.equal(JSON.parse(page.store.get('origami_reward_minseo')).ids.boat, 'done');
});

test('노란 점을 끌면 접히고, 조금만 끌면 되돌아간다. 하트에서만 영상을 열고 닫을 수 있다', () => {
  const page = open(), canvas = page.ids.get('foldCanvas'), scrub = page.ids.get('foldScrub');
  page.pick('airplane'); page.ids.get('nextStepBtn').handlers.click(); page.wait(100);
  const drag = (x, y) => { for (const [type, px, py] of [['pointerdown', 316, 58], ['pointermove', x, y], ['pointerup', x, y]]) canvas.handlers[type]({ pointerId: 1, clientX: px, clientY: py }); page.wait(2500); };
  drag(305, 68); assert.equal(scrub.value, 0);
  drag(180, 187); assert.equal(scrub.value, 1000);
  assert.equal(page.ids.get('foldPlayBtn').textContent, '다시 보기');
  for (let i = 2; i < 8; i++) page.ids.get('nextStepBtn').handlers.click();
  assert.equal(page.ids.get('foldPlayBtn').textContent, '뒤집어 보기');
  page.wait(100); // 뒤집기도 노란 점을 끌어서 한다
  for (const [type, x] of [['pointerdown', 268], ['pointermove', 80], ['pointerup', 80]]) canvas.handlers[type]({ pointerId: 1, clientX: x, clientY: 187 });
  page.wait(2500); assert.equal(scrub.value, 1000);
  const video = page.ids.get('origamiMainVideo'), show = id => page.ids.get(id).style.display, press = () => page.ids.get('foldVideoBtn').handlers.click();
  assert.equal(show('foldVideoBtn'), 'none');
  page.pick('heart');
  assert.equal(show('foldVideoBtn'), 'block'); assert.equal(show('videoPlayerSection'), 'none'); assert.equal(video.src, undefined); // 누르기 전에는 영상을 받지 않는다
  press(); assert.equal(show('videoPlayerSection'), 'block'); assert.match(video.src, /heart_origami/); assert.equal(video.paused, false);
  press(); assert.equal(show('videoPlayerSection'), 'none'); assert.equal(video.paused, true);
  press(); page.ids.get('foldSpeakBtn').handlers.click(); assert.equal(video.paused, true); press(); // 설명을 들으면 영상이 멈춘다
  let hushed = 0; page.window.stopFairyTTS = () => hushed++; video.currentTime = 4;
  press(); assert.equal(hushed, 1); assert.equal(video.currentTime, 0); page.pick('airplane'); assert.equal(show('videoPlayerSection'), 'none'); assert.equal(video.paused, true);
  page.pick('heart');
  assert.match(page.ids.get('claimOrigamiRewardBtn').textContent, /하트/);
});
