// 안내 모드(docs/today_path_spec.md §17): 켜짐 판정·3단계 상태·바로가기·설정 보존·진도판 스위치·놀이 안내 (노션 미접속)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const TP = createRequire(import.meta.url)('../kids/core/today-path.js');
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const plain = value => JSON.parse(JSON.stringify(value));
const settle = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 0)); };
function storage(init = {}) {
  const map = new Map(Object.entries(init));
  return { getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
}
const GIRL = 'MINMIN_APP_SETTINGS_daughter', BOY = 'MINMIN_APP_SETTINGS_son';
const stop = (n, subject, href = `room-${subject}.html?user=minseo&tp=${n}`) => ({ n, subject, href });
const route = () => ({ stops: [stop(1, 'korean', 'quest_runner.html?subject=korean&tp=1'), stop(2, 'english'), stop(3, 'korean'), stop(4, 'haru')] });

test('켜짐 판정: 그 아이 키의 true만, 값 없음·문자열·깨짐은 꺼짐', () => {
  assert.equal(TP.guidedOn(storage({ [GIRL]: '{"guidedMode":true}' }), 'minseo'), true);
  assert.equal(TP.guidedOn(storage({ [GIRL]: '{"guidedMode":true}' }), 'minsu'), false);
  for (const bad of ['{"guidedMode":"false"}', '{"guidedMode":1}', '{}', 'null', '{깨짐', '[]']) {
    assert.equal(TP.guidedOn(storage({ [GIRL]: bad }), 'minseo'), false, bad);
  }
  assert.equal(TP.guidedOn(storage({ MINMIN_APP_SETTINGS: '{"guidedMode":true}' }), 'minseo'), false); // 공용 옛 키는 안 봄
});

test('상태: 0개 완료 전 → 1~3개 진행 중 → 4개 완료, 보너스를 받았으면 완료 유지', () => {
  const r = route();
  const at = (...done) => { const s = TP.guidedStatus(r, done, false); return [s.state, s.count, s.total, s.next && s.next.n]; };
  assert.deepEqual(at(false, false, false, false), ['before', 0, 4, 1]);
  assert.deepEqual(at(true, false, true, false), ['doing', 2, 4, 2]);
  assert.deepEqual(at(true, true, true, true), ['done', 4, 4, null]);
  const paid = TP.guidedStatus(r, [false, false, false, false], true);
  assert.deepEqual([paid.state, paid.count, paid.marks.every(m => m.done)], ['done', 4, true]);
});

test('상태: 갈 곳 없는 칸은 목표에서 빼고, 하나도 없으면 null(서랍을 열어 둠)', () => {
  const r = route();
  r.stops[1] = { n: 2, subject: null, href: '' };
  const s = TP.guidedStatus(r, [true, false, true, true], false);
  assert.deepEqual([s.state, s.total], ['done', 3]);
  assert.equal(TP.guidedStatus({ stops: [] }, [], false), null);
  assert.equal(TP.guidedStatus(null, [], false), null);
});

test('바로가기: 2·4번은 과목방 대신 바로 시작, 1·3번과 하루는 그대로, tp 유지', () => {
  const q = href => Object.fromEntries(new URLSearchParams(href.split('?')[1]));
  assert.deepEqual(q(TP.guidedHref(stop(2, 'english'), 'minseo')), { subject: 'english', user: 'minseo', lesson: 'bite', tp: '2' });
  assert.deepEqual(q(TP.guidedHref(stop(4, 'math'), 'minseo')), { subject: 'math', user: 'minseo', tp: '4' });
  assert.deepEqual(q(TP.guidedHref(stop(4, 'science'), 'minsu')), { subject: 'science', user: 'minsu', tp: '4' });
  for (const s of [stop(1, 'korean'), stop(3, 'korean'), stop(4, 'haru')]) assert.equal(TP.guidedHref(s, 'minseo'), s.href);
  assert.equal(TP.guidedHref({ n: 2, subject: 'math', href: '' }, 'minseo'), '');
});

// ---------- 설정 저장·동기화 ----------
function cloudSandbox({ store = {}, cloud = {}, failRead = false, failPatch = false } = {}) {
  const st = storage({ currentUserName: '민서', currentUser: 'daughter', MINMIN_INVENTORY_PAGE_ID_민서: 'p-girl', MINMIN_INVENTORY_PAGE_ID_민수: 'p-boy', ...store });
  const pages = { 'p-girl': cloud.girl || {}, 'p-boy': cloud.boy || {} };
  const calls = [], alerts = [], synced = [];
  const sb = {
    console: { log() {}, info() {}, warn() {}, error() {} }, setTimeout, clearTimeout, URLSearchParams, URL, AbortController, TextEncoder,
    localStorage: st, location: { search: '', pathname: '/x.html', href: 'https://school.invalid/x.html' },
    alert: text => alerts.push(text),
    document: { addEventListener() {}, getElementById: () => null, querySelector: () => null, body: { classList: { add() {}, remove() {} } } },
    fetch: async (url, opts = {}) => {
      const id = /pages\/([\w-]+)/.exec(url)[1], method = opts.method || 'GET';
      calls.push(`${method} ${id}`);
      const asked = JSON.stringify(pages[id]); // 요청한 순간의 값 (늦게 읽어도 옛 답 그대로)
      if (method === 'GET') return failRead ? { ok: false, status: 500 }
        : { ok: true, json: async () => ({ properties: { 학습설정: { rich_text: [{ plain_text: asked }] } } }) };
      if (failPatch) return { ok: false, status: 500 };
      pages[id] = JSON.parse(JSON.parse(opts.body).properties.학습설정.rich_text.map(t => t.text.content).join(''));
      return { ok: true, json: async () => ({}) };
    }
  };
  sb.window = sb; sb.globalThis = sb;
  sb.__activeLobbyUser = 'minseo';
  sb.LobbyGuidedMode = { sync: key => synced.push(key) };
  vm.createContext(sb);
  for (const f of ['kids/core/fairy-settings-catalog.js', 'kids/core/fairy-settings-engine.js']) vm.runInContext(read(f), sb, { filename: f });
  sb.SM = vm.runInContext('SettingsManager', sb);
  return { sb, st, pages, calls, alerts, synced };
}

test('아이 기기 저장: 옛 값(꺼짐)이 든 기기가 말 빠르기를 바꿔도 부모가 켠 안내 모드는 노션 값 그대로', async () => {
  const { sb, pages } = cloudSandbox({
    store: { [GIRL]: '{"guidedMode":false}', MINMIN_CLOUD_SETTINGS_민서: JSON.stringify({ questSettings: { a: 1 }, appSettings: { guidedMode: false } }) },
    cloud: { girl: { questSettings: { a: 2 }, appSettings: { guidedMode: true, voice_persona: 'default' } } }
  });
  sb.SM.set('korean_speech_rate', 0.8);
  await sb.SM._saving;
  assert.deepEqual([pages['p-girl'].appSettings.guidedMode, pages['p-girl'].appSettings.korean_speech_rate, pages['p-girl'].questSettings.a], [true, 0.8, 2]);
});

test('아이 기기 저장: 노션에 키가 없으면 새로 만들지 않고, 설정 창 set으로는 못 바꾼다', async () => {
  const { sb, st, pages } = cloudSandbox({ store: { [GIRL]: '{"guidedMode":true}' }, cloud: { girl: { questSettings: {}, appSettings: {} } } });
  sb.SM.set('sfx_enabled', false);
  await sb.SM._saving;
  assert.equal('guidedMode' in pages['p-girl'].appSettings, false);
  st.setItem(GIRL, '{}');
  sb.SM.set('guidedMode', true);
  assert.equal(TP.guidedOn(st, 'minseo'), false);
});

test('아이 기기 저장: 노션을 못 읽으면 예전처럼 기기 보관본을 바탕으로 저장한다', async () => {
  const { sb, pages, calls } = cloudSandbox({ failRead: true, store: { MINMIN_CLOUD_SETTINGS_민서: JSON.stringify({ questSettings: { keep: 1 } }) } });
  sb.SM.set('sfx_enabled', false);
  await sb.SM._saving;
  assert.deepEqual(calls, ['GET p-girl', 'PATCH p-girl']);
  assert.deepEqual([pages['p-girl'].questSettings.keep, pages['p-girl'].appSettings.sfx_enabled], [1, false]);
});

test('동기화: 노션 값을 따라 켜지고, 키가 빠지거나 깨지면 꺼진다. 바뀔 때만 로비에 알린다', () => {
  const { sb, st, synced } = cloudSandbox();
  sb.SM.syncFromCloud(JSON.stringify({ appSettings: { guidedMode: true } }), '민서');
  assert.equal(TP.guidedOn(st, 'minseo'), true);
  sb.SM.syncFromCloud(JSON.stringify({ appSettings: { guidedMode: true } }), '민서');
  assert.deepEqual(synced, ['minseo']);
  sb.SM.syncFromCloud(JSON.stringify({ appSettings: { guidedMode: 'true' } }), '민서');
  assert.equal(TP.guidedOn(st, 'minseo'), false);
  assert.equal(synced.length, 2);
  // 다른 아이 응답은 그 아이 칸에만, 화면에는 알리지 않는다
  sb.SM.syncFromCloud(JSON.stringify({ appSettings: { guidedMode: true } }), '민수');
  assert.deepEqual([TP.guidedOn(st, 'minsu'), TP.guidedOn(st, 'minseo'), synced.length], [true, false, 2]);
});

test('공용 옛 키에 남은 안내 모드는 다른 아이에게 번지지 않는다', () => {
  const { sb } = cloudSandbox({ store: { MINMIN_APP_SETTINGS: '{"guidedMode":true,"sfx_enabled":false}' } });
  assert.deepEqual([sb.SM.get('guidedMode'), sb.SM.get('sfx_enabled')], [false, false]);
});

// ---------- 진도판 스위치 ----------
function fakeEl(tag, byId) {
  const node = {
    tag, children: [], dataset: {}, style: {}, listeners: {}, className: '', textContent: '', attrs: {}, hidden: false, checked: false, parentElement: null,
    set id(v) { this._id = v; byId.set(v, this); }, get id() { return this._id; },
    setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, fn) { this.listeners[k] = fn; },
    append(...list) { list.forEach(c => { c.remove?.(); c.parentElement = this; this.children.push(c); }); },
    prepend(c) { c.parentElement = this; this.children.unshift(c); },
    replaceChildren(...list) { this.children = []; this.append(...list); },
    remove() { const p = this.parentElement; if (p) p.children = p.children.filter(c => c !== this); this.parentElement = null; },
    before(c) { c.remove(); c.parentElement = this.parentElement; this.parentElement.children.splice(this.parentElement.children.indexOf(this), 0, c); },
    insertBefore(c, next) { c.remove(); c.parentElement = this; this.children.splice(next ? this.children.indexOf(next) : this.children.length, 0, c); },
    after(c) { c.remove(); c.parentElement = this.parentElement; this.parentElement.children.splice(this.parentElement.children.indexOf(this) + 1, 0, c); },
    walk() { return this.children.flatMap(c => [c, ...c.walk()]); },
    contains(x) { return this === x || this.walk().includes(x); },
    get text() { return this.textContent + this.children.map(c => c.text).join(' '); }
  };
  const set = () => new Set(node.className.split(' ').filter(Boolean));
  node.classList = {
    add: (...c) => { const s = set(); c.forEach(x => s.add(x)); node.className = [...s].join(' '); },
    remove: (...c) => { const s = set(); c.forEach(x => s.delete(x)); node.className = [...s].join(' '); },
    toggle: (c, on) => (on ? node.classList.add(c) : node.classList.remove(c)), contains: c => set().has(c)
  };
  return node;
}

async function openToggle(opts) {
  const env = cloudSandbox(opts), byId = new Map();
  for (const id of ['parentMinseoSettings', 'parentMinsuSettings']) fakeEl('div', byId).id = id;
  env.sb.document.createElement = tag => fakeEl(tag, byId);
  env.sb.document.getElementById = id => byId.get(id) || null;
  vm.runInContext(read('kids/subjects/quest/parent_guided_toggle.js'), env.sb);
  env.sb.ParentGuidedToggle.open();
  await settle();
  const flip = (key, value) => { const c = byId.get(`chkGuided_${key}`); c.checked = value; c.listeners.change(); };
  return { ...env, byId, flip };
}

test('진도판: 부모 이름이어도 노션에 저장되고, 바꾼 아이의 guidedMode 하나만 바뀐다', async () => {
  const t = await openToggle({ store: { currentUserName: '아빠' }, cloud: { girl: { questSettings: { a: 1 }, appSettings: { vacation_mode: true } }, boy: { piggyBank: { coins: 3 } } } });
  const boyBefore = plain(t.pages['p-boy']);
  t.flip('minseo', true);
  assert.equal(TP.guidedOn(t.st, 'minseo'), false); // 저장 전에는 그대로
  await t.sb.ParentGuidedToggle.save();
  assert.deepEqual(plain(t.pages['p-girl'].appSettings), { vacation_mode: true, guidedMode: true });
  assert.deepEqual(plain(t.pages['p-girl'].questSettings), { a: 1 });
  assert.deepEqual(plain(t.pages['p-boy']), boyBefore);
  assert.deepEqual([TP.guidedOn(t.st, 'minseo'), TP.guidedOn(t.st, 'minsu')], [true, false]);
  assert.match(t.alerts.join(), /민서 안내 모드를 켰어요/);
  // 끄기, 바뀐 것이 없으면 조용히
  t.flip('minseo', false);
  await t.sb.ParentGuidedToggle.save();
  assert.equal(TP.guidedOn(t.st, 'minseo'), false);
  const n = t.calls.length;
  assert.equal(await t.sb.ParentGuidedToggle.save(), 0);
  assert.equal(t.calls.length, n);
});

test('진도판: 저장에 실패하면 알리고 스위치와 기기 값을 되돌린다', async () => {
  const t = await openToggle({ failPatch: true });
  t.flip('minseo', true);
  await t.sb.ParentGuidedToggle.save();
  assert.match(t.alerts.join(), /저장하지 못했어요/);
  assert.deepEqual([t.byId.get('chkGuided_minseo').checked, TP.guidedOn(t.st, 'minseo')], [false, false]);
});

test('진도판: 열 때 다른 기기에서 켠 값이 보이고, 저장하지 않고 닫은 것은 버린다', async () => {
  const t = await openToggle({ cloud: { girl: { appSettings: { guidedMode: true } } } });
  assert.equal(t.byId.get('chkGuided_minseo').checked, true);
  t.flip('minsu', true);
  t.sb.ParentGuidedToggle.open();
  await settle();
  assert.equal(t.byId.get('chkGuided_minsu').checked, false);
  assert.equal(t.st.getItem(BOY), null); // 여는 것만으로 아이 전용 설정을 새로 만들지 않는다
  assert.equal(await t.sb.ParentGuidedToggle.save(), 0);
});

test('진도판: 저장을 누른 뒤 바로 다시 열어도 저장되고, 늦게 온 옛 조회가 새 값을 덮지 않는다', async () => {
  const t = await openToggle({});
  t.flip('minseo', true);
  const jobs = t.sb.ParentGuidedToggle.take();
  t.sb.ParentGuidedToggle.open();
  await settle();
  // 옛 값으로 답하는 느린 조회 하나를 붙잡아 둔다
  const real = t.sb.fetch;
  let release;
  t.sb.fetch = (url, o) => {
    if ((o?.method || 'GET') !== 'GET' || !String(url).includes('p-girl')) return real(url, o);
    t.sb.fetch = real;
    const old = real(url, o);
    return new Promise(done => { release = () => done(old); });
  };
  t.sb.ParentGuidedToggle.open();
  await settle();
  assert.equal(typeof release, 'function');
  assert.equal(await t.sb.ParentGuidedToggle.save(jobs), 1);
  assert.equal(t.pages['p-girl'].appSettings.guidedMode, true);
  release();
  await settle();
  assert.equal(TP.guidedOn(t.st, 'minseo'), true);
  assert.equal(t.byId.get('chkGuided_minseo').checked, true);
});

test('진도판: 노션에 못 올라간 아이 설정이 있어도 여는 것·저장하는 것으로 잃지 않는다', async () => {
  const unsent = { theme_skin: 'space', guidedMode: true };
  const t = await openToggle({
    store: { [GIRL]: JSON.stringify(unsent), MINMIN_CLOUD_SETTINGS_민서: JSON.stringify({ appSettings: unsent }), MINMIN_CLOUD_SETTINGS_DIRTY_민서: '["appSettings"]' },
    cloud: { girl: { questSettings: { a: 1 }, appSettings: { theme_skin: 'default', guidedMode: true } } }
  });
  assert.equal(JSON.parse(t.st.getItem(GIRL)).theme_skin, 'space'); // 열기만 했을 때
  t.flip('minseo', false);
  await t.sb.ParentGuidedToggle.save();
  assert.deepEqual(plain(t.pages['p-girl']).appSettings, { theme_skin: 'space', guidedMode: false });
  assert.deepEqual(plain(t.pages['p-girl']).questSettings, { a: 1 });
  assert.equal(JSON.parse(t.st.getItem(GIRL)).theme_skin, 'space');
});

test('로비 「부모님 설정」: 부모면 바로 열고, 아이면 비밀번호를 묻고 그만두면 로비로 돌려보낸다', () => {
  const enter = (name, search) => {
    const env = cloudSandbox({ store: { currentUserName: name } }), log = [], ready = [];
    Object.assign(env.sb, { isMinseo: true, setTimeout: fn => fn(), history: { replaceState: (a, b, url) => log.push(String(url)) },
      openParentProgressModal: () => log.push('열림'), openParentPanelWithPassword: cancel => { log.push('비밀번호'); cancel(); } });
    env.sb.location.href = `https://school.invalid/monster_lab.html${search}`;
    env.sb.document.addEventListener = (type, fn) => ready.push(fn);
    vm.runInContext(read('kids/subjects/quest/parent_guided_toggle.js'), env.sb);
    ready.forEach(fn => fn());
    return [...log, env.sb.location.href];
  };
  const clean = 'https://school.invalid/monster_lab.html?user=minseo';
  assert.deepEqual(enter('아빠', '?user=minseo&parent=1').slice(0, 2), [clean, '열림']);
  assert.deepEqual(enter('민서', '?user=minseo&parent=1'), [clean, '비밀번호', 'lobby.html?user=minseo']);
  assert.deepEqual(enter('민서', '?user=minseo'), [clean]);
});

test('퀘스트를 마친 뒤: 안내 모드에서 tp로 시작했을 때만 로비로, 아니면 예전처럼 연구실로', () => {
  const url = (search, on) => {
    const sb = { console, URLSearchParams, location: { search }, TodayPath: TP, localStorage: storage({ currentUserName: '민서', ...(on ? { [GIRL]: '{"guidedMode":true}' } : {}) }),
      document: { getElementById: () => null, addEventListener() {}, querySelectorAll: () => [] }, addEventListener() {} };
    sb.window = sb;
    vm.runInNewContext(read('kids/subjects/quest/quest-runner-ui.js'), sb);
    return sb.QuestRunnerUI.labReturnUrl('minseo');
  };
  assert.equal(url('?subject=math&tp=4', true), 'lobby.html?user=minseo');
  assert.equal(url('?subject=math', true), 'monster_lab.html?user=minseo');
  assert.equal(url('?subject=math&tp=4', false), 'monster_lab.html?user=minseo');
});

// ---------- 로비 화면 ----------
function lobby({ guided = true, name = '민서' } = {}) {
  const byId = new Map(), listeners = {}, scrolled = [];
  const make = (tag, id) => { const n = fakeEl(tag, byId); if (id) n.id = id; return n; };
  const views = {};
  for (const key of ['minseo', 'minsu']) {
    const Cap = key === 'minseo' ? 'Minseo' : 'Minsu';
    const view = make('div', `${key}LobbyView`), main = make('main');
    const box = make('div', `guidedBox${Cap}`), path = make('div', `todayPath${Cap}`), map = make('section'), play = make('section'), quiz = make('div', `familyQuizCard${Cap}`);
    path.dataset.guided = map.dataset.guided = 'more'; play.dataset.guided = 'play'; box.hidden = true;
    main.append(box, path, map, play); (key === 'minseo' ? map : play).append(quiz); view.append(main);
    view.querySelector = sel => view.walk().find(n => n.dataset.guided === (sel.includes('"more"') ? 'more' : 'play') && (!sel.startsWith('section') || n.tag === 'section'));
    box.querySelector = () => box.walk().find(n => n.className === 'gm-say');
    views[key] = { view, main, box, map, play, quiz };
  }
  const st = storage({ currentUserName: name, ...(guided ? { [GIRL]: '{"guidedMode":true}' } : {}) });
  const root = fakeEl('html', byId);
  const timers = [];
  const sb = { console, setTimeout: fn => timers.push(fn), clearTimeout() {}, localStorage: st, TodayPath: TP, LobbyTodayPath: {}, location: {}, scrollTo: x => scrolled.push(x),
    addEventListener: (k, fn) => { listeners[k] = fn; }, __activeLobbyUser: 'minseo',
    document: { documentElement: root, createElement: tag => make(tag), getElementById: id => byId.get(id) || null,
      querySelectorAll: () => Object.values(views).flatMap(v => v.view.walk()).filter(n => n.classList.contains('gm-made')) } };
  sb.window = sb;
  vm.runInNewContext(read('kids/js/lobby_guided_mode.js'), sb);
  const main = () => views.minseo.box.walk().find(n => n.classList.contains('gm-main'));
  const handle = kind => views.minseo.main.children.find(n => n.classList.contains(`is-${kind}`));
  return { sb, st, root, views, main, handle, scrolled, listeners, timers, G: sb.LobbyGuidedMode };
}
const four = (...d) => ({ route: route(), done: d, bonus: false });

test('로비 꺼짐: 표시도 요소도 하나도 늘지 않고 놀이를 붙잡지 않는다', () => {
  const l = lobby({ guided: false });
  const before = l.views.minseo.view.walk().length;
  l.G.sync('minseo'); l.G.update('minseo', four(false, false, false, false));
  assert.equal(l.views.minseo.view.walk().length, before);
  assert.deepEqual([l.root.className, l.views.minseo.box.hidden, l.G.holdPlay()], ['', true, false]);
});

test('로비 켜짐: 준비 → 완료 전 → 진행 중 → 완료로 바뀌고 완료 때만 서랍이 열린다', () => {
  const l = lobby();
  l.G.sync('minseo');
  assert.match(l.main().className, /is-loading/);
  assert.equal(l.G.holdPlay(), true);
  l.G.update('minseo', four(false, false, false, false));
  assert.match(l.main().text, /오늘 할 일 시작!.*0\/4/s);
  assert.equal(l.main().href, 'quest_runner.html?subject=korean&tp=1');
  assert.equal(l.G.holdPlay(), true);
  assert.match(l.views.minseo.box.querySelector().textContent, /이것만 하고 같이 놀자!/);
  l.G.update('minseo', four(true, false, false, false));
  assert.match(l.main().text, /다음은 영어!.*1\/4/s);
  assert.match(l.main().href, /^quest_runner\.html\?subject=english.*lesson=bite&tp=2$/);
  assert.doesNotMatch(l.root.className, /guided-play-open/);
  l.G.update('minseo', four(true, true, true, true));
  assert.match(l.main().text, /오늘 할 일 끝!.*4\/4/s);
  assert.match(l.root.className, /guided-play-open/);
  assert.equal(l.G.holdPlay(), false);
});

test('로비 켜짐: 접힌 서랍을 누르면 안내만, 더 공부하기는 언제든 열리고, 완료 뒤 서랍은 접었다 펼 수 있다', () => {
  const l = lobby();
  l.G.sync('minseo'); l.G.update('minseo', four(false, false, false, false));
  l.handle('play').listeners.click();
  assert.doesNotMatch(l.root.className, /guided-play-open/);
  assert.equal(l.scrolled.length, 1);
  l.handle('more').listeners.click();
  assert.match(l.root.className, /guided-more-open/);
  l.G.update('minseo', four(true, true, true, true));
  l.handle('play').listeners.click();
  assert.doesNotMatch(l.root.className, /guided-play-open/);
  l.handle('play').listeners.click();
  assert.match(l.root.className, /guided-play-open/);
});

test('로비: 노선 실패면 서랍을 열고, 부모 검수는 붙잡지 않는다', () => {
  const l = lobby();
  l.G.sync('minseo'); l.G.update('minseo', { failed: true });
  assert.match(l.root.className, /guided-play-open/);
  assert.equal(l.G.holdPlay(), false);
  const p = lobby({ name: '아빠' });
  p.G.sync('minseo'); p.G.update('minseo', four(false, false, false, false));
  assert.equal(p.G.holdPlay(), false);
  p.handle('play').listeners.click();
  assert.match(p.root.className, /guided-play-open/);
});

test('로비: 상태가 끝내 안 오면 시간 제한 뒤 서랍을 열고, 칸이 넷보다 적으면 없는 선물을 보이지 않는다', () => {
  const l = lobby();
  l.G.sync('minseo');
  assert.equal(l.G.holdPlay(), true);
  l.timers[0]();
  assert.equal(l.G.holdPlay(), false);
  l.G.update('minseo', four(true, false, false, false));
  assert.match(l.main().text, /🎁 \+3/);
  const short = four(true, false, false, false);
  short.route.stops[1] = { n: 2, subject: null, href: '' };
  l.G.update('minseo', short);
  assert.doesNotMatch(l.main().text, /🎁/);
});

test('로비: 늦게 온 다른 아이 상태는 화면을 바꾸지 않고, 끄거나 아이를 바꾸면 퀴즈 카드까지 원래대로', () => {
  const l = lobby();
  l.G.sync('minseo'); l.G.update('minseo', four(false, false, false, false));
  const { map, main, quiz, view } = l.views.minseo;
  assert.equal(quiz.parentElement, main);
  const text = l.main().text;
  l.G.update('minsu', { failed: true });
  assert.equal(l.main().text, text);
  l.G.sync('minsu'); // 민수는 꺼짐
  assert.equal(quiz.parentElement, map);
  assert.deepEqual([l.root.className, 'guided' in quiz.dataset, view.walk().some(n => n.classList.contains('gm-made'))], ['', false, false]);
  // 뒤로 가기로 돌아오면 켜짐을 다시 읽는다
  l.G.sync('minseo');
  l.st.setItem(GIRL, '{}');
  l.listeners.pageshow({ persisted: true });
  assert.equal(l.root.className, '');
});

test('연결: 놀이 진입 두 곳만 붙잡고, 첫 화면·진도판·스타일이 이어져 있다', () => {
  const ctrl = read('kids/js/lobby_controller.js');
  assert.equal((ctrl.match(/LobbyGuidedMode\.holdPlay\(\)/g) || []).length, 2);
  assert.match(ctrl, /hubType !== 'timetable' && window\.LobbyGuidedMode/);
  const html = read('lobby.html');
  assert.ok(html.indexOf('lobby_guided_mode.js') < html.indexOf('lobby_controller.js'));
  assert.equal((html.match(/data-guided="more"/g) || []).length, 4);
  assert.equal((html.match(/data-guided="play"/g) || []).length, 2);
  const lab = read('monster_lab.html');
  assert.ok(lab.indexOf('parent_guided_toggle.js') > lab.indexOf('fairy-settings-catalog.js'));
  // 기존 구역을 접는 규칙은 모두 html.guided-on 아래에만 있다
  for (const line of read('kids/css/lobby-themes.css').split('\n').filter(x => x.includes('[data-guided'))) assert.match(line, /^html\.guided-on/);
});
