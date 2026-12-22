// 민서 수학 단원 골라 담기 — docs/quest_math_units_spec.md §10
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import vm from 'node:vm';
import { root, read } from './split-rules.mjs';

const require = createRequire(import.meta.url);
const QMU = require(path.join(root, 'kids/subjects/quest/quest-math-units.js'));
const GEN = { SUPPORTED_KEYS: ['3-1::1. 덧셈과 뺄셈'], hasGenerator: () => true, generateOne: () => { throw new Error('민서에게 생성기를 쓰면 안 됨'); } };

const mk = (grade, unit, n = 12) => Array.from({ length: n }, (_, i) => ({
  id: `${grade}${unit}${i}`, grade, unit, title: `Q${i}`, q: `${grade} ${unit} 문제 ${i}`, choices: ['가', '나', '다'], answerIndex: i % 3, explain: '해설'
}));
const ITEMS = [
  ...mk('1-1', '1. 9까지의 수'), ...mk('1-1', '4. 비교하기'), ...mk('2-1', '1. 세 자리 수'), ...mk('2-1', '6. 곱셈'),
  ...mk('2-2', '6. 규칙 찾기'), ...mk('3-1', '1. 덧셈과 뺄셈'), ...mk('5-2', '4. 소수의 곱셈')
];
const [K11, K14, K21, K26, K31] = ['1-1::1. 9까지의 수', '1-1::4. 비교하기', '2-1::1. 세 자리 수', '2-2::6. 규칙 찾기', '3-1::1. 덧셈과 뺄셈'];
const plain = v => JSON.parse(JSON.stringify(v));

test('학기 범위: 민서 1-1~2-2, 민수 2-1~6-2', () => {
  const all = QMU.listUnits(ITEMS);
  assert.deepEqual([...new Set(QMU.unitsForChild(all, 'minseo').map(u => u.grade))], ['1-1', '2-1', '2-2']);
  assert.deepEqual([...new Set(QMU.unitsForChild(all, 'minsu').map(u => u.grade))], ['2-1', '2-2', '3-1', '5-2']);
  const review = QMU.buildReviewQuest({ items: ITEMS, maxGrade: '5-2', gen: null });
  assert.ok(review.keys.every(k => k >= '2-1'), '민수 두루 복습에 1학년 없음');
});

test('민서 출제: 아이 표시·읽어 주기, 생성기 안 씀, 맛보기는 2-2까지', () => {
  const quest = QMU.buildQuest({ child: 'minseo', items: ITEMS, keys: [K11, K14], gen: GEN });
  assert.equal(quest.questions.length, 5);
  quest.questions.forEach(q => {
    assert.equal(q.targetChild, 'minseo');
    assert.equal(q.audioLang, 'ko');
    assert.equal(q.autoRead, true);
    assert.ok(q.audioText);
  });
  assert.equal(quest.questions[4].isPreview, true);
  assert.equal(quest.questions[4].unitKey, K21);
  const last = QMU.buildQuest({ child: 'minseo', items: ITEMS, keys: [K26], gen: GEN });
  assert.ok(last.questions.every(q => q.unitKey === K26 && !q.isPreview), '3-1 맛보기 없음');
});

test('민수 문항에는 읽어 주기 칸이 생기지 않고 맛보기는 예전대로', () => {
  const quest = QMU.buildQuest({ items: ITEMS, keys: [K26], gen: null });
  assert.equal(quest.questions[4].unitKey, K31);
  quest.questions.forEach(q => {
    assert.equal(q.targetChild, 'minsu');
    assert.ok(!('audioText' in q) && !('autoRead' in q));
  });
});

test('읽는 말: 기호를 말로, 기호 읽는 법을 묻는 문제는 답을 들려주지 않음', () => {
  assert.equal(QMU.speechText('5000 + 300 + 9는 얼마예요?'), '5000 더하기 300 더하기 9는 얼마예요?');
  assert.equal(QMU.speechText('5m 68cm − 2m 23cm는 얼마일까요?'), '5m 68cm 빼기 2m 23cm는 얼마일까요?');
  assert.equal(QMU.speechText('□는?'), '네모는?');
  assert.equal(QMU.speechText('×를 무엇이라고 읽어요?'), '기호를 무엇이라고 읽어요?');
  assert.ok(!QMU.speechText('3 + 5를 바르게 읽은 것은?').includes('더하기'));
  const [q] = QMU.buildQuest({ child: 'minseo', items: [{ ...ITEMS[0], q: '3 < 5 맞아요?' }], keys: [K11], gen: null }).questions;
  assert.equal(q.audioText, '3 < 5 맞아요?');
  assert.equal(q.q, '3 &lt; 5 맞아요?');
});

function engine() {
  const m = new Map();
  const storage = { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
  const win = { localStorage: storage, console, location: { search: '' } };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage: storage, console, Date, Math, JSON, URLSearchParams });
  vm.runInContext(read('kids/subjects/quest/quest_data_minseo.js'), ctx);
  vm.runInContext(read('kids/subjects/quest/quest_engine.js'), ctx);
  return win;
}

test('오답 큐 왕복: 민서 큐에만 쌓이고, 4번에서 다시 나올 때도 읽어 준다', () => {
  const win = engine();
  const first = QMU.buildQuest({ child: 'minseo', items: ITEMS, keys: [K11], gen: null }).questions[0];
  win.recordWrongItem('minseo', 'math', first);
  assert.equal(win.getAdaptiveQueue('minsu', 'math').length, 0);
  const queue = plain(win.getAdaptiveQueue('minseo', 'math'));
  assert.equal(win.isValidQuestionForChild('minseo', 'math', queue[0]), true);
  assert.equal(win.isValidQuestionForChild('minsu', 'math', queue[0]), false);
  // 1~3번에 우연히 뽑히지 않게 그 문항은 목록에서 뺀다
  const items = ITEMS.filter(it => `mu_${it.id}` !== first.id);
  const q4 = QMU.buildQuest({ child: 'minseo', items, keys: [K11], queue, gen: null, isValid: q => win.isValidQuestionForChild('minseo', 'math', q) }).questions[3];
  assert.equal(q4.id, first.id);
  assert.equal(q4.autoRead, true);
  assert.equal(q4.audioLang, 'ko');
});

test('swapRunnerQuest: 민서 묶음은 노션 판, 옛 저장값과 노션 실패는 받은 판 그대로', async () => {
  const g = globalThis;
  const saved = { ls: g.localStorage, q: g.getAdaptiveQueue, v: g.isValidQuestionForChild, s: g.withShuffledOptions, f: g.fetch };
  const base = engine().getSubjectQuest('math', 'addsub', 'speed', 'minseo');
  const cache = JSON.stringify({ date: '2026-12-01', items: ITEMS });
  const asked = [];
  g.localStorage = { getItem: k => (k === QMU.CACHE_KEY ? cache : null), setItem() {}, removeItem() {} };
  g.getAdaptiveQueue = child => { asked.push(child); return []; };
  g.isValidQuestionForChild = () => true;
  g.withShuffledOptions = q => q;
  g.fetch = async () => ({ ok: false, status: 500 });
  try {
    for (const old of ['addsub', '100num', 'shapes']) assert.equal(await QMU.swapRunnerQuest({ isMinseo: true, subj: 'math', unit: old, quest: base }), base);
    assert.equal(await QMU.swapRunnerQuest({ isMinseo: true, subj: 'math', unit: 'addsub', mathMode: 'review', quest: base }), base);
    const out = await QMU.swapRunnerQuest({ isMinseo: true, subj: 'math', unit: `${K11}|${K21}`, quest: base });
    assert.equal(out.title, '캔디 수학 놀이터 · 수학 단원 2개 섞기');
    assert.ok(out.questions.every(q => q.targetChild === 'minseo'));
    assert.deepEqual([...new Set(asked)], ['minseo']);
    assert.equal(await QMU.swapRunnerQuest({ isMinseo: true, subj: 'math', unit: '1-2::없는 단원', quest: base }), base);
  } finally {
    g.localStorage = saved.ls; g.getAdaptiveQueue = saved.q; g.isValidQuestionForChild = saved.v; g.withShuffledOptions = saved.s; g.fetch = saved.f;
  }
});

// 실제 진도판 컨트롤러를 가짜 화면에서 돌린다
function board(settings) {
  const mkEl = () => ({
    children: [], attrs: {}, style: {}, className: '', textContent: '',
    classList: { add() {}, remove() {} },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    appendChild(c) { this.children.push(c); return c; }, insertAdjacentElement() {}, prepend() {}, remove() {},
    set innerHTML(v) { this.children = []; }
  });
  const els = {};
  ['parentMinseoMathUnits', 'parentMinsuMathUnits', 'minseoSemesterTabGroup', 'minsuSemesterTabGroup', 'badgeMinseoMath'].forEach(id => {
    els[id] = mkEl();
    Object.defineProperty(els[id], 'textContent', { set(v) { this.children = []; this._t = v; }, get() { return this._t || ''; } });
  });
  const m = new Map([['MINMIN_QUEST_SETTINGS', JSON.stringify(settings)], [QMU.CACHE_KEY, JSON.stringify({ date: '2026-12-01', items: ITEMS })]]);
  const win = {
    console, Date, Math, JSON, URLSearchParams, setTimeout, alert() {},
    localStorage: { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), key: i => [...m.keys()][i], get length() { return m.size; } },
    location: { search: '' },
    document: { addEventListener() {}, getElementById: id => els[id] || null, querySelectorAll: () => [], createElement: mkEl }
  };
  win.window = win; win.globalThis = win;
  vm.createContext(win);
  for (const f of ['quest_data_minseo.js', 'quest_engine.js', 'quest-math-units.js', 'parent_unit_chips.js', 'parent_progress_controller.js']) vm.runInContext(read(`kids/subjects/quest/${f}`), win);
  win.renderParentProgressChips();
  const all = (el, attr, out = []) => { if (el.attrs && attr in el.attrs) out.push(el); (el.children || []).forEach(c => all(c, attr, out)); return out; };
  return { win, find: (id, attr) => all(els[id], attr), badge: () => els.badgeMinseoMath.textContent };
}

test('진도판: 민서가 학기별로 여러 단원을 담고, 고정 칩과 옛 값도 그대로 동작', () => {
  const b = board({ minseo: { semester: '1-2', math: 'addsub', unitSchema: 2 }, minsu: { semester: '5-2', math: 'division' } });
  assert.deepEqual(b.find('parentMinseoMathUnits', 'data-math-grade').map(e => e.attrs['data-math-grade']), ['1-1', '2-1', '2-2']);
  assert.deepEqual(b.find('parentMinsuMathUnits', 'data-math-grade').map(e => e.attrs['data-math-grade']), ['2-1', '2-2', '3-1', '5-2']);
  assert.ok(b.find('minseoSemesterTabGroup', 'data-sem').some(e => e.attrs['data-sem'] === '2-1'), '2-1 학기 버튼');
  const pick = key => b.find('parentMinseoMathUnits', 'data-math-unit').find(e => e.attrs['data-math-unit'] === key).onclick();
  pick(K11);
  assert.equal(b.win.currentParentSettings.minseo.math, K11, '옛 고정 값은 새 단원으로 바뀜');
  pick(K14);
  b.find('parentMinseoMathUnits', 'data-math-grade').find(e => e.attrs['data-math-grade'] === '2-1').onclick();
  pick(K21);
  assert.deepEqual(plain(b.win.currentParentSettings.minseo.math), [K11, K14, K21]);
  assert.match(b.badge(), /3개 묶음/);
  assert.equal(b.win.currentParentSettings.minsu.math, 'division', '민수 값은 그대로');
  b.win.toggleParentUnit('minseo', 'math', 'addsub', false);
  assert.equal(b.win.currentParentSettings.minseo.math, 'addsub', '고정 칩을 누르면 그 칩 하나로');
});
