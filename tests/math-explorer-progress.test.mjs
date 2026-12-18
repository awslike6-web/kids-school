// 수학 탐험관 진도 저장·하루 한 번 보석·네 문제 한 판 (docs/interactive_phase1_spec.md §3·§5)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const JS = '../kids/subjects/math/js/';
const read = f => fs.readFileSync(new URL(JS + f, import.meta.url), 'utf8');
const SRC = Object.fromEntries(['math_explorer-shell.js', 'math_explorer-quiz.js', 'congruence_symmetry-quiz.js', 'congruence_symmetry-main.js'].map(f => [f, read(f)]));
const plain = x => JSON.parse(JSON.stringify(x));
const tick = () => new Promise(r => setTimeout(r, 0));
const LABS = ['1관', '2관', '3관'].map(title => ({ title }));

// 아주 작은 화면: 만들고 붙이고 누르는 것만
class El {
  constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.on = {}; this.hidden = false; this.disabled = false; this._t = ''; this.cls = new Set(); this.parent = null; }
  set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this.cls].join(' '); }
  get classList() { return { add: c => this.cls.add(c), remove: c => this.cls.delete(c), contains: c => this.cls.has(c), toggle: (c, on) => (on ? this.cls.add(c) : this.cls.delete(c)) }; }
  set textContent(v) { this._t = String(v); this.children = []; }
  get textContent() { return this._t + this.children.map(c => c.textContent).join(''); }
  setAttribute() {}
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  replaceChildren() { this.children.forEach(c => { c.parent = null; }); this.children = []; this._t = ''; }
  addEventListener(t, f) { this.on[t] = f; }
  all(test, out = []) { for (const c of this.children) { if (test(c)) out.push(c); c.all(test, out); } return out; }
  querySelector(sel) { return this.all(c => c.cls.has(sel.slice(1)))[0] || null; }
  get isConnected() { return Boolean(this.root || (this.parent && this.parent.isConnected)); }
  scrollIntoView() {}
  click() { if (!this.disabled) this.on.click(); }
}

function store(init = {}) {
  const map = new Map(Object.entries({ currentUser: 'son', currentUserName: '민수', ...init }).filter(([, v]) => v !== null));
  return { map, getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
}

// 페이지 하나 열기. storage를 다시 넘기면 새로고침
function page({ storage = store(), grant = true, hasModule = true, quizItems } = {}) {
  const calls = { grant: [], sound: [], q: [] };
  const nodes = {};
  const win = {
    localStorage: storage, console, setTimeout,
    fairyPraise: () => {}, fairyEncourage: () => {}, speakFairyTTS: () => {},
    fairyReward: () => calls.sound.push('reward'),
    LearningLog: {
      keyFor: (p, id) => p + ':' + id,
      itemTracker: o => { calls.q.push({ size: o.list.length, idx: o.idx, session: o.session, key: o.key }); return { wrong() {}, done() {} }; }
    },
    document: {
      readyState: 'complete',
      createElement: t => new El(t), createElementNS: (n, t) => new El(t),
      createTextNode: t => { const e = new El('#text'); e._t = t; return e; },
      querySelector: () => null,
      getElementById: id => { if (!nodes[id]) { nodes[id] = new El('div'); nodes[id].root = true; } return nodes[id]; }
    }
  };
  if (grant !== null) win.grantRewardAndShowUI = async (n, silent, type) => { calls.grant.push(n); assert.deepEqual([silent, type], [false, 'math']); return grant; };
  if (hasModule) win.MinminRewardGrant = {};
  win.window = win;
  vm.createContext(win);
  vm.runInContext(SRC['math_explorer-shell.js'], win);
  vm.runInContext(SRC['math_explorer-quiz.js'], win);
  if (quizItems) {
    win.fetch = async () => ({ ok: true, json: async () => ({ results: quizItems }) });
  }
  return { win, M: win.MathExplorer, Q: win.MathExplorerQuiz, storage, calls, nodes, sum: () => calls.grant.reduce((a, b) => a + b, 0) };
}
const saved = (s, key = 'math_k_progress_minsu') => JSON.parse(s.getItem(key));
const day = (y, m, d) => () => new Date(y, m - 1, d, 9, 0);

test('마친 관은 새로고침해도 남고, 보석은 관마다 하루 한 번, 날이 바뀌면 다시', () => {
  const s = store();
  const a = page({ storage: s });
  const p = a.M.openProgress({ key: 'k', labs: LABS, now: day(2026, 12, 18) });
  assert.equal(p.markLab(0), false);
  assert.deepEqual(saved(s).done, { '1관': '2026-12-18' });
  const b = page({ storage: s });
  const again = b.M.openProgress({ key: 'k', labs: LABS, now: day(2026, 12, 18) });
  assert.deepEqual([again.doneCount(), again.isLabDone(0), again.isLabDone(1), again.firstOpen()], [1, true, false, 1]);
  again.markLab(0);
  assert.equal(b.sum(), 0);
  const next = b.M.openProgress({ key: 'k', labs: LABS, now: day(2026, 12, 19) });
  next.markLab(0);
  assert.equal(b.sum(), 1);
  assert.deepEqual([saved(s).done['1관'], saved(s).today.d], ['2026-12-18', '2026-12-19']);
});

test('완주: 여러 날에 나눠 마쳐도, 다 마친 뒤 하루에 모두 다시 풀어도. +5는 하루 한 번', () => {
  const s = store();
  const { M, sum } = page({ storage: s });
  const d1 = M.openProgress({ key: 'k', labs: LABS, now: day(2026, 12, 18) });
  assert.deepEqual([d1.markLab(0), d1.markLab(1)], [false, false]);
  const d2 = M.openProgress({ key: 'k', labs: LABS, now: day(2026, 12, 19) });
  assert.equal(d2.markLab(2), true);
  assert.deepEqual([d2.payBonus(), d2.payBonus()], ['paid', 'already']);
  const d3 = M.openProgress({ key: 'k', labs: LABS, now: day(2026, 12, 20) });
  assert.deepEqual([d3.markLab(0), d3.markLab(1), d3.markLab(2)], [false, false, true]);
  assert.equal(d3.payBonus(), 'paid');
  assert.equal(sum(), 3 + 5 + 3 + 5);
});

test('옛 제목이 남아 있어도 지금 관이 다 차야 완주, 같은 제목은 번호로 구분, 첫 관 고르기', () => {
  const s = store({ math_k_progress_minsu: JSON.stringify({ v: 1, done: { 옛관: '2026-01-01', '1관': '2026-01-01' } }) });
  const { M } = page({ storage: s });
  const p = M.openProgress({ key: 'k', labs: LABS });
  assert.equal(p.doneCount(), 1);
  assert.equal(p.markLab(1), false);
  assert.equal(p.firstOpen(), 2);
  assert.equal(p.markLab(2), true);
  assert.equal(p.firstOpen(), 0);
  assert.deepEqual(plain(M.openProgress({ key: 'x', labs: [{ title: '가' }, { title: '가' }, null] }).tags), ['가', '가#2', '2']);
});

test('깨진 값·모르는 판은 빈 값으로, 저장이 막혀도 화면 안에서는 센다', () => {
  for (const raw of ['{', '[]', '7', JSON.stringify({ v: 9, done: { '1관': 'x' } }), JSON.stringify({ v: 1, done: 3, today: { labs: 'x' }, quiz: { solved: 5, laps: 'a' } })]) {
    const p = page({ storage: store({ math_k_progress_minsu: raw }) }).M.openProgress({ key: 'k', labs: LABS });
    assert.deepEqual([p.doneCount(), plain(p.solved())], [0, []]);
    p.markLab(0); p.markQuestion('a');
    assert.deepEqual([p.doneCount(), plain(p.solved())], [1, ['a']]);
  }
  const full = store();
  full.setItem = () => { throw new Error('가득 참'); };
  const a = page({ storage: full });
  const p = a.M.openProgress({ key: 'k', labs: LABS });
  p.markLab(0); p.markLab(1); p.markLab(1);
  assert.deepEqual([p.doneCount(), a.sum()], [2, 2]);
});

test('부모는 저장·지급 없이 화면 안에서만, 로그인이 없으면 어느 아이에게도 넣지 않는다', () => {
  const s = store({ currentUserName: '아빠', math_k_progress_minsu: JSON.stringify({ v: 1, done: { '1관': '2026-12-01' } }) });
  const before = s.getItem('math_k_progress_minsu');
  const a = page({ storage: s });
  const p = a.M.openProgress({ key: 'k', labs: LABS });
  assert.equal(p.doneCount(), 1);
  p.markLab(1); p.markQuestion('q1');
  assert.deepEqual([p.doneCount(), plain(p.solved()), p.payBonus()], [2, ['q1'], 'skip']);
  p.newLap();
  assert.deepEqual(plain(p.solved()), []);
  assert.deepEqual([s.getItem('math_k_progress_minsu'), a.sum()], [before, 0]);
  const g = page({ storage: store({ currentUser: null, currentUserName: null }) });
  const gp = g.M.openProgress({ key: 'k', labs: LABS });
  gp.markLab(0);
  assert.deepEqual([gp.doneCount(), g.sum(), g.storage.map.size], [1, 0, 0]);
});

test('민서 진도는 민서 열쇠에', () => {
  const s = store({ currentUser: 'daughter', currentUserName: '민서' });
  page({ storage: s }).M.openProgress({ key: 'k', labs: LABS }).markLab(0);
  assert.deepEqual([s.map.has('math_k_progress_minseo'), s.map.has('math_k_progress_minsu')], [true, false]);
});

test('보상 엔진이 없으면 오늘 표시를 남기지 않고, 지급 모듈이 없으면 되돌린다. 상한·대기열은 그대로', async () => {
  const none = page({ grant: null });
  none.M.openProgress({ key: 'k', labs: LABS }).markLab(0);
  assert.deepEqual([saved(none.storage).today.labs, Object.keys(saved(none.storage).done)], [[], ['1관']]);
  const lost = page({ grant: false, hasModule: false });
  const p = lost.M.openProgress({ key: 'k', labs: LABS });
  p.markLab(0); p.payBonus();
  await tick();
  assert.deepEqual([saved(lost.storage).today.labs, saved(lost.storage).today.bonus, p.isLabDone(0)], [[], [], true]);
  const limit = page({ grant: false });
  limit.M.openProgress({ key: 'k', labs: LABS }).markLab(0);
  await tick();
  assert.deepEqual(saved(limit.storage).today.labs, ['1관']);
});

test('두 탭: 서로 지우지 않고, 다른 탭이 새 바퀴를 시작하면 지난 바퀴 문항을 섞지 않는다', () => {
  const s = store();
  const A = page({ storage: s }).M.openProgress({ key: 'k', labs: LABS });
  const B = page({ storage: s }).M.openProgress({ key: 'k', labs: LABS });
  A.markLab(0); B.markLab(1); A.markQuestion('a'); B.markQuestion('b');
  assert.deepEqual([Object.keys(saved(s).done), saved(s).quiz.solved], [['1관', '2관'], ['a', 'b']]);
  A.newLap();
  B.markQuestion('c');
  assert.deepEqual(saved(s).quiz, { solved: [], laps: 1 });
  assert.deepEqual(plain(B.solved()), []);
  B.markQuestion('c');
  assert.deepEqual(saved(s).quiz.solved, ['c']);
});

test('두 탭: 다른 탭에서 다 마친 뒤 이 탭에서 한 관을 마쳐도 완주 창을 또 띄우지 않고, 새 바퀴를 두 번 열지 않는다', () => {
  const s = store();
  const a = page({ storage: s }).M.openProgress({ key: 'k', labs: LABS });
  const pb = page({ storage: s });
  const b = pb.M.openProgress({ key: 'k', labs: LABS });
  assert.deepEqual([0, 1, 2].map(i => a.markLab(i)), [false, false, true]);
  assert.equal(b.markLab(0), false);

  const state = { questions: [{ id: 'x' }, { id: 'y' }] };
  a.markQuestion('x'); a.markQuestion('y');
  pb.Q.startRound(state, b);
  const over = pb.Q.roundView(state, b);
  assert.equal(over.againLabel, '처음부터 다시');
  a.newLap(); a.markQuestion('x'); // 다른 탭이 먼저 새 바퀴를 시작함
  over.again();
  assert.deepEqual(plain(b.solved()), ['x']);
  assert.equal(JSON.parse(s.getItem('math_k_progress_minsu')).quiz.laps, 1);
});

test('한 판 나누기: 네 문제씩, 남은 것이 다섯 이하면 전부', () => {
  const { Q } = page();
  const items = n => Array.from({ length: n }, (_, i) => ({ id: 'q' + i }));
  const split = n => {
    const list = items(n); const solved = []; const out = [];
    for (let r = Q.nextRound(list, solved); r.length; r = Q.nextRound(list, solved)) { out.push(r.length); r.forEach(x => solved.push(x.id)); }
    assert.equal(solved.length, n);
    return out;
  };
  assert.deepEqual([0, 1, 4, 5, 6, 9, 12, 13, 24].map(split), [[], [1], [4], [5], [4, 2], [4, 5], [4, 4, 4], [4, 4, 5], [4, 4, 4, 4, 4, 4]]);
  assert.deepEqual(plain(Q.nextRound(items(6), ['q1', 'q4', '사라진문항'])).map(x => x.id), ['q0', 'q2', 'q3', 'q5']);
  assert.deepEqual(plain(Q.nextRound([{ title: '가' }, {}], ['가'])), [{}]);
});

test('탐험관 화면: ✅·완주 창·isDone 뜻·다시 열 때 첫 관', () => {
  const s = store();
  const open = extra => {
    const pg = page({ storage: s });
    const seen = [];
    const labs = LABS.map((l, i) => ({ title: l.title, render: (c, ctx) => seen.push([i, ctx]) }));
    pg.view = pg.M.mount({ key: 'k', labs, ...extra });
    pg.seen = seen;
    return pg;
  };
  const a = open();
  const [idx, ctx] = a.seen[0];
  assert.deepEqual([idx, ctx.isDone()], [0, false]);
  ctx.complete(); ctx.complete();
  assert.deepEqual([ctx.isDone(), a.sum(), a.nodes.mxDoneCount.textContent], [true, 1, '1']);
  const b = open();
  assert.deepEqual([b.seen[0][0], b.nodes.mxDoneCount.textContent, b.nodes.mxProgressFill.style.width], [1, '1', '33%']);
  b.view.selectTab(0);
  assert.equal(b.seen[1][1].isDone(), false); // 저장된 ✅여도 이번 화면에서는 처음부터
  b.nodes.mxCompleteModal.hidden = true;
  b.view.markDone(1); b.view.markDone(2);
  assert.deepEqual([b.nodes.mxCompleteModal.hidden, b.nodes.mxCompleteReward.textContent, b.calls.sound.length], [false, '보석 +5💎 보너스를 받았어요!', 1]);
  assert.equal(open({ rememberTab: true }).seen[0][0], 0);
});

const rt = t => ({ type: 'rich_text', rich_text: [{ plain_text: t }] });
const notionPages = n => Array.from({ length: n }, (_, i) => ({
  id: String(i).padStart(32, '0'),
  properties: { 제목: { type: 'title', title: [{ plain_text: 'Q' + String(i).padStart(2, '0') }] }, '퀴즈 질문': rt('질문' + i), '보기 1~4': rt('맞음\n아님\n다름'), 정답: { number: 1 }, 해설: rt('풀이') }
}));

// 공용 퀴즈와 합동과 대칭 퀴즈를 같은 시나리오로
function quizTab(pg, kind) {
  const progress = pg.M.openProgress({ key: 'k', labs: [] });
  const box = new El('div'); box.root = true;
  let tab, ctx;
  if (kind === 'mx') {
    tab = pg.Q.create({ grade: '5-2', unit: 'u' });
    pg.M.mount({ key: 'k', labs: [{ title: '관', render: (c, x) => { ctx = x; } }] });
    ctx = { ...ctx, progress };
  } else {
    vm.runInContext(SRC['congruence_symmetry-quiz.js'], pg.win);
    vm.runInContext(SRC['congruence_symmetry-main.js'], pg.win);
    tab = pg.win.CSQuiz.tab;
    const say = () => {};
    ctx = { ui: pg.win.CSMain.makeUi(say), say, praise: say, encourage: say, finale: () => pg.win.fairyReward(), progress };
  }
  const btn = text => box.all(e => e.tag === 'button' && e.textContent.includes(text))[0];
  return { box, btn, open: () => tab.render(box, ctx), has: t => box.textContent.includes(t), solve: () => { btn('맞음').click(); } };
}

for (const kind of ['mx', 'cs']) {
  test(`퀴즈 화면(${kind}): 네 문제 한 판, 나갔다 와도 이어지고, 다 푼 뒤 다시 열면 소리 없음`, async () => {
    const s = store();
    const a = page({ storage: s, quizItems: notionPages(6) });
    const t = quizTab(a, kind);
    t.open(); await tick(); await tick();
    assert.ok(t.has('문제 1 / 4') && t.has('모두 6문제 중 0문제'), t.box.textContent);
    t.solve();
    assert.ok(t.has('6문제 중 1문제')); // 맞히면 바로 센다
    t.open(); // [다음 문제]를 누르지 않고 다른 관을 다녀와도 푼 문제를 또 풀지 않고, 판도 밀리지 않는다
    assert.ok(t.has('질문1') && t.has('문제 2 / 4') && t.has('6문제 중 1문제'));
    t.open();
    assert.ok(t.has('질문1') && t.has('문제 2 / 4'));
    assert.equal(a.sum(), 1);

    const b = page({ storage: s, quizItems: notionPages(6) }); // 새로고침
    const u = quizTab(b, kind);
    u.open(); await tick(); await tick();
    assert.ok(u.has('질문1') && u.has('문제 1 / 5'), u.box.textContent);
    for (let i = 0; i < 5; i += 1) { u.solve(); u.btn(i < 4 ? '다음 문제' : '한 판 끝내기').click(); }
    assert.ok(u.has('6문제를 모두 풀었어요') && u.btn('처음부터 다시'));
    u.open();
    assert.deepEqual([b.sum(), b.calls.sound.length], [5, 1]);
    if (kind === 'mx') {
      assert.deepEqual(b.calls.q.map(q => [q.size, q.idx]), [0, 1, 2, 3, 4].map(i => [5, i]));
      assert.equal(new Set(b.calls.q.map(q => q.session)).size, 1);
    }

    const c = page({ storage: s, quizItems: notionPages(6) });
    const v = quizTab(c, kind);
    v.open(); await tick(); await tick();
    assert.ok(v.has('6문제를 모두 풀었어요'));
    assert.equal(c.calls.sound.length, 0);
    v.btn('처음부터 다시').click();
    assert.ok(v.has('문제 1 / 4') && v.has('6문제 중 0문제'));
    for (let i = 0; i < 4; i += 1) { v.solve(); v.btn(i < 3 ? '다음 문제' : '한 판 끝내기').click(); }
    assert.ok(v.has('4문제 끝!') && v.btn('다음 2문제'));
    assert.deepEqual([c.sum(), c.calls.sound.length], [0, 1]);
    v.btn('다음 2문제').click();
    assert.ok(v.has('질문4') && v.has('문제 1 / 2'));
  });
}
