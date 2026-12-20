// 로비 「🏦 시간 저금통」(kids/js/lobby_guardian_bank.js, 2026-12-07): 가디언 아이용 조회를 가족 키로 부르고,
// 알약·정산 창에 진짜 값(남은 분·도장·다음 도장·쿠폰·교환)을 그리는지, 키가 없거나 실패하면 지어낸 숫자 없이
// 중립 문구만 쓰는지 본다. 실제 파일을 작은 가짜 DOM과 함께 VM에 싣는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
const SOURCE = read('kids/js/lobby_guardian_bank.js');
const BASE = 'https://kids-screen-guardian.awslike6.workers.dev';

class FakeNode {
  constructor(tag) { this.tag = tag; this.children = []; this.className = ''; this._text = ''; this.style = {}; this.parent = null; this.id = ''; }
  get textContent() { return this._text + this.children.map(c => c.textContent).join(' '); }
  set textContent(v) { this._text = String(v); this.children = []; }
  get isConnected() { let n = this; while (n.parent) n = n.parent; return n.root === true; }
  get firstElementChild() { return this.children[0] || null; }
  append(...nodes) { for (const n of nodes) { n.parent = this; this.children.push(n); } }
  appendChild(n) { this.append(n); return n; }
  replaceChildren(...nodes) { this.children = []; this._text = ''; this.append(...nodes); }
  insertBefore(n, ref) { n.parent = this; const i = this.children.indexOf(ref); this.children.splice(i < 0 ? this.children.length : i, 0, n); }
  remove() { if (this.parent) this.parent.children = this.parent.children.filter(c => c !== this); this.parent = null; }
  all() { return this.children.flatMap(c => [c, ...c.all()]); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  querySelectorAll(sel) {
    if (sel === ':scope > button') return this.children.filter(c => c.tag === 'button');
    if (sel === 'span') return this.all().filter(c => c.tag === 'span');
    if (sel.startsWith('.')) return this.all().filter(c => c.className.split(' ').includes(sel.slice(1)));
    return [];
  }
}

function setup({ key = 'family-key', respond } = {}) {
  const auth = { key };
  const ids = {};
  const make = (id, tag = 'span') => { const n = new FakeNode(tag); n.id = id; ids[id] = n; return n; };
  make('minseoGuardianText'); make('minseoGuardianBar', 'div'); make('minsuGuardianText');
  const bars = make('minsuGuardianBars', 'div');
  for (let i = 0; i < 4; i++) bars.append(new FakeNode('span'));
  const body = new FakeNode('body'); body.root = true;
  const head = new FakeNode('head'); head.root = true;
  let card = null;
  const document = {
    head, body,
    getElementById: id => ids[id] || head.all().find(n => n.id === id) || null,
    createElement: tag => new FakeNode(tag),
    querySelector: sel => sel === '#screenTimeReceiptModal .screentime-modal-card' ? card : null,
  };
  const openModal = () => {
    card = new FakeNode('div'); card.className = 'screentime-modal-card';
    card.append(new FakeNode('button'));
    const p = new FakeNode('p'); p.textContent = '오늘 기록한 학습 시간'; card.append(p);
    card.append(new FakeNode('button'));
    body.append(card);
    return card;
  };
  const calls = [];
  const fetch = async (url, options = {}) => {
    calls.push({ url, headers: options.headers || {} });
    return respond ? respond(url, options) : { ok: false, status: 503, json: async () => ({}) };
  };
  const sandbox = {
    document, fetch, Date, Math, JSON, Number, String, Array, Map, Promise, AbortSignal, encodeURIComponent,
    APP_CONFIG: { GUARDIAN_API_URL: BASE + '/' },
    FamilyAuth: { getKey: () => auth.key },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(SOURCE, sandbox, { filename: 'lobby_guardian_bank.js' });
  return { bank: sandbox.GuardianBank, ids, calls, openModal, setKey: k => { auth.key = k; } };
}

const MINSU = {
  status: 'ok', child: 'minsu', date: '2026-12-07', remainingMinutes: 1255, isLocked: false,
  todayEarnedMinutes: 40, dailyEarnCapMinutes: 360, exchangedMinutes: 60,
  savingMilestone: { availableMinutes: 1255, current: { minutes: 1200, badge: '👑 전설의 시간 은행장 (20시간)' },
    next: { minutes: 1500, badge: '💎 시간 은행 수호자 (25시간)' } },
  milestones: [120, 300, 600, 1200, 1500].map((minutes, i) => ({ minutes, badge: ['🥉 a', '🥈 b', '🥇 c', '👑 전설의 시간 은행장 (20시간)', '💎 시간 은행 수호자 (25시간)'][i] })),
  coupons: [{ text: '<b>[2026-12-06] 🎟️ 가족 약속 쿠폰 (-60분)</b>', createdAt: null }],
  recentExchanges: [{ date: '2026-12-06', label: '🎫 소원권 +1장', minutes: 60 }],
};
const ok = data => async () => ({ ok: true, status: 200, json: async () => data });
const flush = () => new Promise(r => setTimeout(r, 0));

test('가족 키로 아이용 조회를 부르고 알약에 진짜 남은 분과 도장을 그린다', async () => {
  const { bank, ids, calls } = setup({ respond: ok(MINSU) });
  assert.equal(bank.updatePill('민수'), false); // 처음에는 받은 값이 없다
  await flush(); await flush();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, `${BASE}/api/kid/status?child=minsu`);
  assert.equal(calls[0].headers['X-Family-Key'], 'family-key');
  assert.equal(ids.minsuGuardianText.textContent, 'GUARDIAN: 1255m 👑');
  const lit = ids.minsuGuardianBars.children.filter(s => s.className.includes('bg-secondary')).length;
  assert.equal(lit, 4); // 1255/1500 → 4칸 중 4칸
  // 1분 안에는 다시 부르지 않고 받은 값으로 바로 그린다
  assert.equal(bank.updatePill('son'), true);
  await flush();
  assert.equal(calls.length, 1);
});

test('민서 알약: 남은 분·다음 도장까지 막대, 잠기면 잠김 문구', async () => {
  const minseo = { ...MINSU, child: 'minseo', remainingMinutes: 30,
    savingMilestone: { availableMinutes: 30, current: null, next: { minutes: 120, badge: '🥉 a' } } };
  const { bank, ids } = setup({ respond: ok(minseo) });
  bank.updatePill('민서'); await flush(); await flush();
  assert.equal(ids.minseoGuardianText.textContent, '30분 남음');
  assert.equal(ids.minseoGuardianBar.style.width, '25%');
  const locked = setup({ respond: ok({ ...minseo, isLocked: true, remainingMinutes: 0 }) });
  locked.bank.updatePill('민서'); await flush(); await flush();
  assert.equal(locked.ids.minseoGuardianText.textContent, '🔒 잠겨 있어요');
});

test('정산 창에 시간 저금통: 현재 도장·다음 도장까지 남은 분·도장 사다리·쿠폰·교환', async () => {
  const { bank, openModal } = setup({ respond: ok(MINSU) });
  const card = openModal();
  bank.attachToModal('민수');
  await flush(); await flush();
  const section = card.querySelector('.gbank');
  assert.ok(section, '저금통 칸이 붙는다');
  assert.equal(card.children.indexOf(section), card.children.length - 2, '마지막 확인 버튼 바로 앞');
  const text = section.textContent;
  assert.match(text, /👑 전설의 시간 은행장 \(20시간\)/);
  assert.match(text, /저금통에 모은 시간 1255분/);
  assert.match(text, /다음 도장 💎 시간 은행 수호자 \(25시간\)까지 245분 남았어요/);
  assert.match(text, /🎫 소원권 \+1장 \(−60분\)/);
  const steps = section.querySelectorAll('.gbank-step');
  assert.equal(steps.length, 5);
  assert.equal(steps.filter(s => s.className.includes('is-reached')).length, 4);
  assert.equal(steps.filter(s => s.className.includes('is-now')).length, 1);
  // 쿠폰 글자는 HTML로 해석하지 않고 글자 그대로 넣는다
  assert.ok(section.all().some(n => n._text === MINSU.coupons[0].text));
  assert.doesNotMatch(SOURCE, /innerHTML/);
});

test('키가 없으면 부르지 않고, 401·오류면 지어낸 숫자 없이 안내 문구만', async () => {
  const none = setup({ key: '' });
  const card = none.openModal();
  none.bank.attachToModal('민수');
  await flush(); await flush();
  assert.equal(none.calls.length, 0);
  assert.match(card.querySelector('.gbank').textContent, /가족 인증 키가 없어서/);
  assert.doesNotMatch(card.querySelector('.gbank').textContent, /\d+분/);

  const bad = setup({ respond: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  const card2 = bad.openModal();
  bad.bank.attachToModal('민서');
  await flush(); await flush();
  assert.match(card2.querySelector('.gbank').textContent, /키가 맞지 않아/);

  const down = setup({ respond: async () => { throw new Error('offline'); } });
  down.bank.updatePill('민수'); await flush(); await flush();
  assert.equal(down.ids.minsuGuardianText.textContent, 'GUARDIAN: --', '실패하고 받은 값도 없으면 「확인 중」에 멈추지 않는다');
  down.bank.updatePill('민서'); await flush(); await flush();
  assert.equal(down.ids.minseoGuardianText.textContent, '⏳ 저금통 연결 안 됨');
  // 실패 뒤 30초 안에는 알약 갱신으로 다시 부르지 않는다
  const before = down.calls.length;
  down.bank.updatePill('민수'); await flush(); await flush();
  assert.equal(down.calls.length, before);

  // 헤더에 못 싣는 글자가 섞인 키는 보내지 않고 「키가 맞지 않음」
  const hangul = setup({ key: 'ㄱfamily' });
  const card3 = hangul.openModal();
  hangul.bank.attachToModal('민수'); await flush(); await flush();
  assert.equal(hangul.calls.length, 0);
  assert.match(card3.querySelector('.gbank').textContent, /키가 맞지 않아/);
});

test('키가 지워지거나 틀려지면 앞서 받은 저금통 값을 더 보여 주지 않는다', async () => {
  let status = 200;
  const s = setup({ respond: async () => status === 200
    ? { ok: true, status: 200, json: async () => MINSU }
    : { ok: false, status, json: async () => ({}) } });
  s.bank.updatePill('민수'); await flush(); await flush();
  assert.equal(s.ids.minsuGuardianText.textContent, 'GUARDIAN: 1255m 👑');
  // 키를 지우면 캐시를 쓰지 않는다
  s.setKey('');
  assert.equal(s.bank.updatePill('민수'), false);
  await flush(); await flush();
  assert.equal(s.ids.minsuGuardianText.textContent, 'GUARDIAN: --');
  // 키를 되돌린 뒤 서버가 401이면 정산 창도 옛 값 대신 안내
  s.setKey('family-key'); status = 401;
  const card = s.openModal();
  s.bank.attachToModal('민수'); await flush(); await flush();
  const text = card.querySelector('.gbank').textContent;
  assert.match(text, /키가 맞지 않아/);
  assert.doesNotMatch(text, /1255/);
  // 일시 오류(503)면 앞서 받은 값을 그대로 둔다
  status = 200; s.bank.attachToModal('민수'); await flush(); await flush();
  status = 503;
  const card2 = s.openModal();
  s.bank.attachToModal('민수'); await flush(); await flush();
  assert.match(card2.querySelector('.gbank').textContent, /1255분/);
});

test('로비 연결: 설정 주소, 스크립트 순서, 가짜 기본 분 제거', () => {
  const html = read('lobby.html');
  assert.match(read('kids/config.js'), /GUARDIAN_API_URL: "https:\/\/kids-screen-guardian\.awslike6\.workers\.dev"/);
  const at = name => html.indexOf(`./kids/js/${name}`);
  assert.ok(at('lobby_guardian_bank.js') > 0 && at('lobby_guardian_bank.js') < at('lobby_subject_hud.js'));
  assert.doesNotMatch(html, /45분 남음|GUARDIAN: 100m/);
  for (const file of ['kids/js/lobby_config.js', 'kids/js/lobby_subject_hud.js'])
    assert.doesNotMatch(read(file), /defaultGuardianMins/, file);
  assert.match(read('kids/js/lobby_subject_hud.js'), /window\.GuardianBank\.updatePill\(childName\)/);
  assert.match(read('kids/js/lobby_controller.js'), /window\.GuardianBank\.attachToModal\(targetName\)/);
});
