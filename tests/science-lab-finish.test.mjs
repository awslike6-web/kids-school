// 과학 실험실 마침 부품: 지급 한 번·열쇠·기록·에러리스 (docs/interactive_phase1_spec.md §2·§5)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const SRC = read('kids/subjects/science/js/science_lab_finish.js');
const ENGINE = read('kids/js/science_u3_engine.js');
const DIR = 'kids/subjects/science/';

function setup({ user = 'son', name = '민수', saved = {}, grant, hasModule = true, log = true } = {}) {
  const store = new Map(Object.entries({ currentUser: user, currentUserName: name, ...saved }).filter(([, v]) => v !== null));
  const calls = { grant: [], sound: [], q: [], flush: 0, waits: 0 };
  const win = {
    localStorage: {
      getItem: k => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: k => store.delete(k)
    },
    setTimeout: fn => { calls.waits += 1; if (win.onWait) win.onWait(calls.waits); queueMicrotask(fn); },
    fairyPraise: () => calls.sound.push('praise'),
    fairyReward: () => calls.sound.push('reward'),
    fairyEncourage: () => calls.sound.push('encourage'),
    console
  };
  const LearningLog = {
    question: base => { calls.q.push(['open', base.subject, base.key]); return { wrong: t => calls.q.push(['wrong', t]), done: () => calls.q.push(['done']) }; },
    flush: async () => { calls.flush += 1; }
  };
  if (log) win.LearningLog = LearningLog;
  if (hasModule) win.MinminRewardGrant = {};
  const pay = async (...args) => { calls.grant.push([...args, win.currentSubject]); return grant ? grant() : true; };
  if (grant !== null) win.grantRewardAndShowUI = pay;
  win.window = win;
  vm.runInContext(SRC, vm.createContext(win));
  return { win, F: win.ScienceLabFinish, store, calls, pay, LearningLog };
}

test('첫 정답: 열쇠를 남기고 과목 「과학」으로 한 번 지급, 다시 풀면 again', async () => {
  const { F, store, calls } = setup();
  assert.equal(await F.finish({ labId: 'conduction', gems: 5 }), 'first');
  assert.deepEqual(calls.grant, [[5, false, '과학']]);
  assert.equal(store.get('minmin_sci_u3_conduction_cleared'), 'true');
  assert.equal(await F.finish({ labId: 'conduction', gems: 5 }), 'again');
  assert.equal(calls.grant.length, 1);
  assert.deepEqual(calls.sound, ['reward']);
});

test('열쇠는 지급을 부르기 전에 쓰고, 두 번 눌러도 지급은 한 번', async () => {
  let seen;
  const s = setup({ grant: () => { seen = s.store.get('minmin_sci_u4_lab1_cleared'); return true; } });
  const [a, b] = await Promise.all([s.F.finish({ labId: 'u4_lab1', gems: 5 }), s.F.finish({ labId: 'u4_lab1', gems: 5 })]);
  assert.equal(seen, 'true');
  assert.deepEqual([a, b, s.calls.grant.length], ['first', 'first', 1]);
});

test('예전에 잠긴 실험실은 소급하지 않고 기록도 하지 않는다', async () => {
  const { F, calls } = setup({ saved: { minmin_sci_u3_thermometer_cleared: 'true' } });
  const q = F.open({ labId: 'thermometer' });
  q.wrong('가'); q.right();
  assert.equal(await F.finish({ labId: 'thermometer', gems: 5 }), 'again');
  assert.deepEqual([calls.grant, calls.q], [[], []]);
});

test('부모·로그인 없음은 열쇠도 지급도 없다', async () => {
  for (const name of ['아빠', '엄마', '어른', 'admin']) {
    const p = setup({ name });
    assert.equal(await p.F.finish({ labId: 'u2_wind', gems: 1 }), 'parent');
    assert.deepEqual([p.calls.grant.length, p.store.has('minmin_sci_u2_wind_cleared')], [0, false]);
  }
  const g = setup({ user: null, name: null });
  assert.equal(await g.F.finish({ labId: 'u2_wind', gems: 1 }), 'guest');
  assert.deepEqual([g.calls.grant.length, g.store.size], [0, 0]);
});

test('민서가 풀어도 민수 열쇠는 잠기지 않는다', async () => {
  const { F, store } = setup({ user: 'daughter', name: '민서' });
  assert.equal(await F.finish({ labId: 'u2_cloud', gems: 1 }), 'first');
  assert.deepEqual([store.has('minmin_sci_u2_cloud_cleared'), store.get('minmin_sci_u2_cloud_cleared_daughter')], [false, 'true']);
});

test('상한·대기열로 인한 거짓은 열쇠를 남기고, 지급 모듈이 없으면 되돌린다', async () => {
  const limit = setup({ grant: () => false });
  assert.equal(await limit.F.finish({ labId: 'u2_wind', gems: 1 }), 'first');
  assert.equal(limit.store.get('minmin_sci_u2_wind_cleared'), 'true');
  for (const grant of [() => false, () => { throw new Error('x'); }]) {
    const none = setup({ grant, hasModule: false });
    assert.equal(await none.F.finish({ labId: 'u2_wind', gems: 1 }), 'retry');
    assert.equal(none.store.has('minmin_sci_u2_wind_cleared'), false);
    assert.deepEqual(none.calls.sound, []);
  }
});

test('보상 함수가 늦게 실리면 기다리고, 5초 안에 안 실리면 retry', async () => {
  const late = setup({ grant: null });
  late.win.onWait = n => { if (n === 20) late.win.grantRewardAndShowUI = late.pay; };
  assert.equal(await late.F.finish({ labId: 'u2_wind', gems: 1 }), 'first');
  const never = setup({ grant: null });
  assert.equal(await never.F.finish({ labId: 'u2_wind', gems: 1 }), 'retry');
  assert.equal(never.calls.waits, 50);
  assert.equal(never.store.has('minmin_sci_u2_wind_cleared'), false);
});

test('기다리는 사이 다른 탭에서 마쳤거나 사람이 바뀌면 지급하지 않는다', async () => {
  const other = setup({ grant: null });
  other.win.onWait = () => { other.store.set('minmin_sci_u2_wind_cleared', 'true'); other.win.grantRewardAndShowUI = other.pay; };
  assert.equal(await other.F.finish({ labId: 'u2_wind', gems: 1 }), 'again');
  const parent = setup({ grant: null });
  parent.win.onWait = () => { parent.store.set('currentUserName', '아빠'); parent.win.grantRewardAndShowUI = parent.pay; };
  assert.equal(await parent.F.finish({ labId: 'u2_wind', gems: 1 }), 'parent');
  assert.equal(other.calls.grant.length + parent.calls.grant.length, 0);
});

test('문항 기록: 키 꼴·오답·정답, LearningLog가 문항을 연 뒤 실려도 기록', () => {
  const { win, F, calls, LearningLog } = setup({ log: false });
  const q = F.open({ labId: 'u2_airmass', part: 3 });
  win.LearningLog = LearningLog;
  q.wrong('이슬'); q.right();
  assert.deepEqual(calls.q, [['open', '과학', 's:sci-lab-u2_airmass:3'], ['wrong', '이슬'], ['done']]);
  assert.deepEqual(calls.sound, ['encourage']);
});

function fakeEl(attrs = {}) {
  const set = new Set();
  return {
    attrs, style: {}, textContent: '', disabled: false, children: [], handlers: {},
    _html: '',
    get innerHTML() { return this._html; },
    set innerHTML(v) { this._html = v; this.children = []; },
    set className(v) { set.clear(); v.split(' ').forEach(c => set.add(c)); },
    classList: { add: c => set.add(c), remove: c => set.delete(c), contains: c => set.has(c) },
    getAttribute: k => attrs[k] ?? null,
    setAttribute: (k, v) => { attrs[k] = v; },
    appendChild(n) { this.children.push(n); },
    querySelectorAll: () => [], querySelector: () => null,
    addEventListener(type, fn) { this.handlers[type] = fn; }
  };
}
const tick = () => new Promise(r => setTimeout(r, 0));

test('3·4단원 퀴즈: 오답은 그 보기만 끄고, 정답은 지급을 기다리지 않고 잠근다', async () => {
  let release;
  const s = setup({ grant: () => new Promise(r => { release = r; }) });
  const btns = ['1', '2', '3', '4'].map(n => Object.assign(fakeEl({ 'data-ans': n }), { textContent: '보기' + n }));
  const box = fakeEl(), slot = fakeEl();
  s.win.document = { getElementById: id => ({ slot, box }[id] || null), querySelectorAll: () => btns, createElement: () => fakeEl(), addEventListener() {} };
  s.win.AudioContext = class { constructor() { throw new Error('무음'); } };
  vm.runInContext(ENGINE, s.win);
  s.win.ScienceLabEngine.setupQuiz({ labId: 'insulation', slotId: 'slot', feedbackId: 'box', answer: '1', explanation: '풀이', gemAmount: 5 });
  btns[2].handlers.click();
  assert.deepEqual(btns.map(b => b.disabled), [false, false, true, false]);
  assert.match(box.innerHTML, /다시 한번/);
  btns[0].handlers.click();
  assert.ok(btns.every(b => b.disabled));
  assert.match(box.innerHTML, /정답이에요/);
  assert.doesNotMatch(box.innerHTML, /💎/);
  assert.equal(box.children.length, 0);
  await tick(); release(true); await tick();
  assert.equal(box.children[0].textContent, '이 실험실을 마쳤어요 ✅');
  assert.deepEqual(s.calls.sound, ['encourage', 'praise', 'reward']);
  assert.deepEqual(s.calls.q, [['open', '과학', 's:sci-lab-insulation:0'], ['wrong', '보기3'], ['done']]);
});

test('2단원 한 문장 퀴즈: 오답 보기만 끄고, 맞힌 뒤에는 지워지지 않는다', async () => {
  const s = setup();
  const chips = ['낮아져서', '높아져서'].map(t => fakeEl({ onclick: `selectAnswer('${t}')` }));
  const slot = fakeEl(), msg = fakeEl();
  s.win.document = { getElementById: id => ({ blank1: slot, quizMsg: msg }[id]), querySelectorAll: () => chips, createElement: () => fakeEl() };
  const q = s.F.blankQuiz({ labId: 'u2_cloud', gems: 1, answer: '낮아져서', slot: '낮아져서 ❄️', explain: '풀이', hint: '힌트' });
  q.select('높아져서');
  assert.deepEqual(chips.map(c => c.style.pointerEvents), [undefined, 'none']);
  q.clear();
  assert.equal(slot.textContent, '[ ❓ 선택 ]');
  q.select('낮아져서'); q.clear(); q.select('높아져서');
  assert.equal(slot.textContent, '낮아져서 ❄️');
  await tick();
  assert.deepEqual(s.calls.grant, [[1, false, '과학']]);
  assert.equal(msg.children[0].textContent, '이 실험실을 마쳤어요 ✅');
});

test('실험실 15곳: 싣는 순서·가짜 보석 없음·science.html의 마침 열쇠와 일치', () => {
  const pages = fs.readdirSync(new URL('../' + DIR, import.meta.url)).filter(f => /_lab\.html$/.test(f) && f !== 'science_virtual_lab.html');
  assert.equal(pages.length, 15);
  const list = read(DIR + 'science.html');
  const { F } = setup();
  const ids = new Set();
  for (const page of pages) {
    const html = read(DIR + page);
    const srcs = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
    const want = ['../../config.js', './js/science_lab_finish.js', '../../core/notion-helper.js', '../../core/fairy-config.js',
      '../../core/fairy-tts.js', '../../core/fairy-settings-catalog.js', '../../core/fairy-engine.js'];
    assert.deepEqual(srcs.slice(0, want.length), want, page);
    assert.ok(html.indexOf('fairy-engine.js') < html.search(/<script>|science_u3_engine\.js|\.\/js\/science_(cloud|wind|season_airmass)_lab\.js/), page);
    const own = srcs.filter(x => /^\.\/js\/science_.*_lab\.js$/.test(x)).map(x => read(DIR + x.slice(2))).join('\n');
    const all = html + own;
    assert.doesNotMatch(all, /study-activity\.js|gemCount|min_science_gems|minmin_gems|playWrongBuzzer|playTone\(220/, page);
    const id = all.match(/labId: '([^']+)'/)[1];
    ids.add(id);
    assert.ok(list.includes(`href: '${page}', doneKey: '${F.lockKey(id)}'`), `${page} ↔ ${F.lockKey(id)}`);
  }
  assert.equal(ids.size, 15);
  assert.doesNotMatch(ENGINE, /min_science_gems|minmin_gems|sawtooth/);
});
