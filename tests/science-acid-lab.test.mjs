// 6-1 과학 「산과 염기」: 실험 결과·화면 조작·과학방 단원 자리·5-2 퀘스트와 섞이지 않기 (docs/science_spec.md §3)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const plain = v => JSON.parse(JSON.stringify(v));
const PAGES = ['indicator', 'reaction', 'mix'].map(k => `kids/subjects/science/science_acid_${k}_lab.html`);
const VOCA = JSON.parse(read('scripts/data/voca/science_6-1_1.json'));

class El {
  constructor(tag) {
    this.tag = tag; this.children = []; this.dataset = {}; this.attrs = {}; this.on = {}; this._t = ''; this.hidden = false; this.disabled = false;
    this.cls = new Set();
    this.style = { setProperty(k, v) { this[k] = v; } };
    this.classList = { toggle: (c, v) => (v ? this.cls.add(c) : this.cls.delete(c)), contains: c => this.cls.has(c) };
  }
  set className(v) { this.cls = new Set(v.split(' ')); }
  get textContent() { return this._t + this.children.map(c => c.textContent).join(' '); }
  set textContent(v) { this._t = String(v); this.children = []; }
  get firstChild() { return this.children[0] || null; }
  appendChild(n) { this.children.push(n); return n; }
  append(...n) { this.children.push(...n); }
  removeChild(n) { this.children.splice(this.children.indexOf(n), 1); }
  setAttribute(k, v) { this.attrs[k] = v; }
  addEventListener(t, fn) { this.on[t] = fn; }
  all(f) { return this.children.flatMap(c => [...(f(c) ? [c] : []), ...c.all(f)]); }
  one(cls) { return this.all(c => c.cls.has(cls))[0]; }
  tap(text) {
    const b = this.all(c => c.tag === 'button' && c.textContent.includes(text))[0];
    assert.ok(b, `단추 없음: ${text}`);
    if (!b.disabled) b.on.click();
    return b;
  }
}

function load(lab) {
  const win = { document: { createElement: t => new El(t), addEventListener() {} } };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(read('kids/data/science_acid_data.js'), win);
  vm.runInContext(read('kids/js/science_acid_lab.js'), win);
  const root = new El('div');
  root.dataset.lab = lab;
  if (lab) win.ScienceAcidLab.init(root);
  return { D: win.SCIENCE_ACID_DATA, L: win.ScienceAcidLab, root };
}

test('지시약 결과: 산성은 푸른 종이만, 염기성은 붉은 종이와 페놀프탈레인만 변한다', () => {
  const { D, L } = load();
  assert.deepEqual(plain(D.solutions.map(s => s.kind)), [...Array(4).fill('acid'), ...Array(4).fill('base')]);
  for (const s of D.solutions) {
    const changed = plain(D.indicators.filter(i => L.indicatorResult(s.id, i.id).changed).map(i => i.id));
    assert.deepEqual(changed, s.kind === 'acid' ? ['blueLitmus', 'cabbage'] : ['redLitmus', 'phenol', 'cabbage'], s.name);
    assert.equal(L.indicatorResult(s.id, 'cabbage').color, s.cabbage);
  }
});

test('성질 결과: 탄산 칼슘은 산성에서, 단백질은 염기성에서 하루 뒤에 변한다', () => {
  const { D, L } = load();
  for (const m of D.materials) {
    const other = m.reactsWith === 'acid' ? 'base' : 'acid';
    assert.equal(L.reactionResult(other, m.id, true).changed, false);
    assert.equal(L.reactionResult(m.reactsWith, m.id, true).text, m.later);
    assert.equal(L.reactionResult(m.reactsWith, m.id, false).changed, m.reactsWith === 'acid');
  }
});

test('섞기 결과: 양쪽 색 차례가 서로 거꾸로다', () => {
  const { D, L } = load();
  const names = start => [0, 1, 2, 3, 4, 5, 6].map(n => L.mixState(start, n).name);
  assert.deepEqual(names('acid'), plain(D.mixSteps.map(s => s.name)));
  assert.deepEqual(names('base'), names('acid').reverse());
  assert.equal(L.mixState('acid', 99).index, 6);
});

test('지시약 화면: 써 본 용액만 나눌 수 있고, 틀리면 그 단추만 꺼지고, 8개를 나누면 정리 글', () => {
  const { D, root } = load('indicator');
  assert.equal(root.one('acid-paper').hidden, true);
  assert.equal(root.tap('염기성 용액').disabled, true);
  root.tap('푸른색 리트머스');
  assert.equal(root.one('acid-paper').hidden, false);
  assert.equal(root.tap('염기성 용액').disabled, true);
  assert.match(root.one('acid-result').textContent, /하나 더 써 보고/);
  assert.match(root.one('acid-count').textContent, /0 \/ 8/);
  for (const s of D.solutions) {
    root.tap(s.name);
    assert.ok(root.one('acid-result').textContent.includes(s.look));
    root.tap('페놀프탈레인');
    root.all(c => c.cls.has('acid-action'))[s.kind === 'acid' ? 0 : 1].on.click();
    assert.match(root.one('acid-result').textContent, /맞아요/);
  }
  assert.match(root.one('acid-count').textContent, /8 \/ 8/);
  assert.equal(root.one('acid-done').hidden, false);
});

test('성질 화면: 물질을 바꾸면 넣은 직후부터, 하루 뒤를 모두 보면 표가 찬다', () => {
  const { D, root } = load('reaction');
  assert.ok(root.one('acid-material').cls.has('is-bubbling'));
  for (const kind of ['묽은 염산', '묽은 수산화']) for (const m of D.materials) {
    root.tap(kind); root.tap(m.name);
    assert.equal(root.one('acid-material').cls.has('is-dissolved'), false);
    assert.equal(root.one('acid-done').hidden, true);
    root.tap('하루 뒤');
  }
  assert.equal(root.one('acid-done').hidden, false);
  assert.doesNotMatch(root.one('acid-table').textContent, /\?/);
});

test('섞기 화면: 넣은 용액을 말하고, 여섯 칸이면 멈추고, 처음부터 하면 비운다', () => {
  const { root } = load('mix');
  root.tap('한 칸 넣기');
  assert.match(root.one('acid-result').textContent, /^염기성 용액 1칸: 분홍색/);
  for (let i = 0; i < 5; i++) root.tap('한 칸 넣기');
  assert.equal(root.tap('한 칸 넣기').disabled, true);
  assert.equal(root.one('acid-done').hidden, false);
  assert.equal(root.one('acid-steps').children.length, 7);
  root.tap('처음부터');
  assert.equal(root.one('acid-steps').children.length, 1);
  root.tap('묽은 수산화'); root.tap('한 칸 넣기');
  assert.match(root.one('acid-result').textContent, /^산성 용액 1칸: 연두색/);
});

test('화면·낱말에 초등에서 다루지 않는 말이 없다', () => {
  const D = load().D;
  const texts = [...PAGES.map(p => read(p).replace(/<script[\s\S]*?<\/script>/g, '')), JSON.stringify(D), JSON.stringify(VOCA.voca)];
  for (const t of texts) assert.doesNotMatch(t, /중성|중화|\bpH\b/);
});

test('과학방: 6-1은 맨 뒤, 동화·보고서 카드는 숨기고 용어방은 그 단원 학기로 연다', () => {
  const html = read('kids/subjects/science/science.html');
  const units = vm.runInNewContext(html.match(/const SCIENCE_UNITS = (\[[\s\S]*?\n  \]);/)[1]);
  assert.deepEqual(plain(units.map(u => u.grade || '5-2')), ['5-2', '5-2', '5-2', '5-2', '6-1']);
  assert.deepEqual(plain(units.slice(0, 4).map(u => [Boolean(u.storybook), u.report !== false])), Array(4).fill([true, true]));
  assert.deepEqual([units[4].storybook, units[4].report, units[4].labs.length], [undefined, false, 3]);
  assert.match(html, /openScienceVocaDirect\(unit\.grade \|\| '5-2', unit\.key\)/);
  assert.match(html, /filter\(\(card\) => card\.show !== false\)/);
});

test('낱말 자료: 12개, 겹치지 않고 6-1·시험 범위 아님', () => {
  assert.equal(new Set(VOCA.voca.map(v => v.word)).size, 12);
  assert.deepEqual([VOCA.subject, VOCA.grade, VOCA.unit, VOCA.test_scope], ['과학', '6-1', '1. 산과 염기', false]);
  for (const v of VOCA.voca) assert.ok(v.meaning && v.detail && !v.meaning.includes(v.word), v.word);
});

test('6-1 낱말이 등록돼도 5-2 단원 5분 퀘스트에는 섞이지 않는다', () => {
  const store = new Map();
  const localStorage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) };
  const win = { localStorage, console };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage, console, Date, Math, JSON });
  for (const f of ['quest_engine', 'quest_notion_synth', 'quest-questions', 'quest-mastery']) vm.runInContext(read(`kids/subjects/quest/${f}.js`), ctx);
  const rec = (word, stage, grade) => ({ id: word, word, meaning: `${word}의 뜻`, target: ['민수'], subject: ['과학'], grades: [grade], stage });
  const now = ['거름', '증발', '혼합물', '용해'].map(w => rec(w, '1. 혼합물의 분리', '5-2'));
  const other = ['자원', '단열', '태양 에너지'].map(w => rec(w, '4. 자원과 에너지', '5-2'));
  const next = VOCA.voca.map(v => rec(v.word, VOCA.unit, VOCA.grade));
  const pick = (unit, semester) => win.QuestMastery.selectUnitItems([...next, ...now, ...other], { childName: '민수', subjectKo: '과학', unit, semester }).map(i => i.word).sort();
  const words = list => list.map(r => r.word).sort();
  for (const unit of ['1. 혼합물의 분리', '1', '1단원']) assert.deepEqual(plain(pick(unit, '5-2')), words(now), unit);
  assert.deepEqual(plain(pick(['1. 혼합물의 분리', '4. 자원과 에너지'], '5-2')), words([...now, ...other]));
  assert.deepEqual(plain(pick('1. 산과 염기', '6-1')), words(next));
});
