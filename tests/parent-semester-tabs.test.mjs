// 부모 진도판 학기 버튼을 노션 자료에서 만들기 — docs/quest_semester_tabs_spec.md §4
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read } from './split-rules.mjs';

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    key: i => Array.from(m.keys())[i] ?? null,
    get length() { return m.size; }
  };
}

// 아주 작은 가짜 DOM (칩·버튼 그리기 시험용)
function fakeDocument() {
  const mk = tag => ({
    tag, attrs: {}, children: [], className: '', textContent: '', onclick: null, type: '',
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
    appendChild(c) { this.children.push(c); return c; },
    set innerHTML(v) { this.children = []; this._html = v; },
    get innerHTML() { return this._html || ''; }
  });
  return { createElement: mk, createTextNode: t => ({ textContent: t }), mk };
}

// 엔진 → 합성기 → 칩 모듈 (monster_lab.html 싣는 순서와 같게)
function load({ records = [], settings = {}, withEngine = true } = {}) {
  const storage = memStorage({
    MINMIN_QUEST_SETTINGS: JSON.stringify(settings),
    MINMIN_VOCA_CACHE_V13_ALL_test: JSON.stringify({ records })
  });
  const doc = fakeDocument();
  const win = { localStorage: storage, console, document: doc };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage: storage, console, document: doc, Date, Math, JSON });
  if (withEngine) {
    vm.runInContext(read('kids/subjects/quest/quest_engine.js'), ctx);
    vm.runInContext(read('kids/subjects/quest/quest_notion_synth.js'), ctx);
  }
  vm.runInContext(read('kids/subjects/quest/parent_unit_chips.js'), ctx);
  return { win, Chips: win.ParentUnitChips, doc };
}
const { win: W, Chips } = load();

const rec = (word, grades, extra = {}) => ({
  id: word, word, meaning: `${word}의 뜻`, target: ['민수'], subject: ['영어'], grades, stage: 'L3', ...extra
});

test('1. semTypeOf: 학년 칸 원소만 본다 (단원 이름·어휘유형 해석 없음)', () => {
  const s = (grades, extra = {}, child = 'minsu', stage = '') => Chips.semTypeOf(child, { grades, ...extra }, stage);
  assert.equal(s(['5-1', '지혜']), '5-1,jihye');
  assert.equal(s(['5-1', '5-2']), '5-1,5-2');
  assert.equal(s(['기초'], {}, 'minseo'), 'basic,*');
  assert.equal(s(['기초']), 'basic', '아이1 판에서는 기초 칩을 상시 노출하지 않음');
  assert.equal(s(['6-1']), '6-1');
  assert.equal(s([]), '');
  assert.equal(s(['공통']), '');
  assert.equal(s([' 5-2 ']), '5-2');
  assert.equal(s(['지혜', '지혜반']), 'jihye');
  assert.equal(s(['5-2'], { wordType: '지혜반 낱말' }), '5-2', '어휘유형은 보지 않음');
  assert.equal(s(['5-2'], {}, 'minsu', '[센터 5-1] 05번 - 자기만 알던 거인'), '5-2');
  assert.equal(s([], {}, 'minsu', '3. 온도와 열'), '');
  assert.equal(s(['7-1', '0-2', '5-3']), '', '학기 꼴 밖');
  assert.equal(Chips.semTypeOf('minsu', { grade: '5-1' }, ''), '5-1', 'grades 대신 grade 하나');
  assert.equal(Chips.semTypeOf('minsu', {}, ''), '');
});

test('2. isChipVisible', () => {
  const v = Chips.isChipVisible;
  assert.equal(v('6-1', 'all'), true);
  assert.equal(v('', '5-2'), true);
  assert.equal(v(null, '5-2'), true);
  assert.equal(v(' , ', '5-2'), true);
  assert.equal(v('5-1,jihye', '5-1'), true);
  assert.equal(v('5-1,jihye', 'jihye'), true);
  assert.equal(v('5-1,jihye', '5-2'), false);
  assert.equal(v('basic,*', '1-2'), true);
  assert.equal(v('15-1', '5-1'), false);
});

test('3. semesterTabs·effectiveSemester', () => {
  const t = (child, lists, cur) => Array.from(Chips.semesterTabs(child, lists, cur), x => x.label); // vm 쪽 배열 → 이쪽 배열
  const own = ['5-2', '5-1,jihye', '5-1,5-2', ''];
  assert.deepEqual(t('minsu', own, '5-2'), ['5-1', '5-2', '지혜반', '전체']);
  assert.deepEqual(t('minsu', own, '6-1'), ['5-1', '5-2', '6-1', '지혜반', '전체']);
  assert.deepEqual(t('minsu', ['5-2', '5-1'], '5-2'), ['5-1', '5-2', '전체'], '지혜 칩 없으면 지혜반 버튼 없음');
  assert.deepEqual(t('minsu', ['5-2'], 'jihye'), ['5-2', '지혜반', '전체'], '현재가 지혜반이면 버튼 유지');
  assert.deepEqual(t('minseo', ['1-2', 'basic,*', '1-1'], '1-2'), ['1-1', '1-2', '기초', '전체']);
  assert.deepEqual(t('minseo', ['1-2', 'jihye'], '1-2'), ['1-2', '전체'], '아이2에게 지혜반 버튼 없음');
  assert.deepEqual(t('minsu', ['5-2', 'basic,*'], '5-2'), ['5-2', '전체'], '아이1에게 기초 버튼 없음');
  assert.deepEqual(t('minsu', ['5-2'], 'xx'), ['5-2', '전체'], '이상한 현재값은 무시');
  assert.deepEqual(t('minsu', [null, undefined], undefined), ['전체']);
  const tabs = Chips.semesterTabs('minsu', own, '5-2');
  assert.deepEqual(Array.from(tabs, x => x.sem), ['5-1', '5-2', 'jihye', 'all']);
  assert.equal(Chips.effectiveSemester(tabs, '5-2'), '5-2');
  assert.equal(Chips.effectiveSemester(tabs, 'basic'), 'all');
  assert.equal(Chips.effectiveSemester(tabs, undefined), 'all');
});

test('4. prevQuestSemester는 엔진에 한 벌, 칩 모듈은 위임', () => {
  const cases = { '5-2': '5-1', '6-1': '5-2', '1-2': '1-1', '2-1': '1-2', '1-1': null, all: null, jihye: null, basic: null, '': null, '0-2': null, '5-3': null, '7-1': null };
  for (const [inp, out] of Object.entries(cases)) {
    assert.equal(W.prevQuestSemester(inp), out, `엔진 ${inp}`);
    assert.equal(Chips.prevSemester(inp), out, `칩 ${inp}`);
  }
  assert.equal(W.prevQuestSemester(null), null);
  assert.equal(W.prevQuestSemester(' 5-2 '), '5-1');
  const { Chips: lone } = load({ withEngine: false });
  assert.equal(lone.prevSemester('5-2'), null, '엔진 없으면 null');
  assert.ok(!/function\s+prevSemester[\s\S]{0,200}\[12\]/.test(read('kids/subjects/quest/parent_unit_chips.js')), '칩 모듈에 규칙 사본 없음');
});

test('5. semesterDesc·reviewSwitchText', () => {
  assert.equal(Chips.semesterDesc('6-1'), '6-1학기 집중');
  assert.equal(Chips.semesterDesc('jihye'), '지혜반(특수학급) 집중');
  assert.equal(Chips.semesterDesc('basic'), '기초·파닉스 집중');
  assert.equal(Chips.semesterDesc('all'), '전체 단원 펼침');
  const a = Chips.reviewSwitchText('minsu', '6-1');
  assert.equal(a.enabled, true);
  assert.equal(a.label, '직전 학기(5-2) 복습 단어 함께 섞기');
  assert.ok(a.desc.includes('5-2학기'));
  assert.equal(Chips.reviewSwitchText('minseo', '1-2').label, '직전 학기(1-1) 낱말 복습 함께 섞기');
  const off = Chips.reviewSwitchText('minseo', '1-1');
  assert.equal(off.enabled, false);
  assert.equal(off.label, '직전 학기 복습 없음');
  assert.ok(off.desc.length > 0);
  assert.equal(Chips.reviewSwitchText('minsu', 'all').enabled, false);
});

test('6. 칩: 아이 몫 학년만 data-sem-own, 같은 단원은 합치고, 빈 학년은 덮어쓰지 않음', () => {
  const records = [
    { id: 'a', word: 'a', target: ['민수'], subject: ['영어'], grades: ['5-1'], stage: 'L7' },
    { id: 'b', word: 'b', target: ['민수'], subject: ['영어'], grades: ['5-2'], stage: 'L7' },
    { id: 'c', word: 'c', target: [], subject: ['영어'], grades: ['5-1'], stage: '1구간' },
    { id: 'd', word: 'd', target: ['공통'], subject: ['사회'], grades: ['5-2'], stage: '2-1. 조선' },
    { id: 'e', word: 'e', target: ['민수'], subject: ['국어'], grades: [], stage: '0. 중학 생존 지시어' },
    { id: 'f', word: 'f', target: ['민서'], subject: ['영어'], grades: ['기초'], stage: 'L1' },
    { id: 'g', word: 'g', target: ['민수'], subject: ['수학'], grades: ['3-1', '3-2'], stage: '2단계. 사칙연산과 측정 단위' }
  ];
  const { Chips: C, doc } = load({ records });
  const found = C.collectNotionUnits();
  const chips = (child, subj) => {
    const container = doc.mk('div');
    C.renderSubjectChips({ child, subj, container, found, onPick: () => () => {} });
    return Object.fromEntries(container.children.map(b => [b.attrs['data-unit'], [b.attrs['data-sem'], b.attrs['data-sem-own'] ?? null]]));
  };
  const en = chips('minsu', 'english');
  assert.deepEqual(en.L7, ['5-1,5-2', '5-1,5-2'], '같은 단원 두 행이 칩 하나로');
  assert.deepEqual(en['1구간'], ['5-1', ''], '학생칸 빈 행은 버튼을 못 만듦');
  assert.deepEqual(chips('minsu', 'society')['2-1. 조선'], ['5-2', ''], '공통 행도');
  assert.deepEqual(chips('minsu', 'korean')['0. 중학 생존 지시어'], ['', ''], '학년 없는 행은 5-2로 덮지 않음');
  const enSeo = chips('minseo', 'english');
  assert.equal(enSeo['1구간'][1], '', '아이2 판의 5학년 빈 학생 행은 버튼을 못 만듦');
  assert.equal(enSeo.L1[1], 'basic,*');
  // 뼈대 칩은 자기 몫(아이2 1-1 버튼 유지), 아이1 수학 칩은 버튼을 못 만듦
  const seoKo = chips('minseo', 'korean');
  assert.equal(seoKo.voca[1], '1-1,basic', '아이2 그림 낱말 뼈대 칩');
  const suMath = chips('minsu', 'math');
  assert.equal(suMath.division[1], '', '아이1 수학 정적 칩');
  const { Chips: C0, doc: d0 } = load();
  const empty = d0.mk('div');
  C0.renderSubjectChips({ child: 'minsu', subj: 'science', container: empty, found: C0.collectNotionUnits(), onPick: () => () => {} });
  assert.ok(empty.children.length > 0 && empty.children.every(b => b.attrs['data-sem-own'] === ''), '아이1 비상 뼈대 칩(5-2 고정)은 버튼을 못 만듦');
  assert.equal(suMath['2단계. 사칙연산과 측정 단위'][1], '', '아이1 노션 수학 개념 칩');
  assert.ok(!/item\.semType\s*\|\|\s*'5-2'/.test(read('kids/subjects/quest/parent_unit_chips.js')), '5-2 덮어쓰기 없음');
});

test('7. 출제쪽 학기 거르기: 학년 원소 일치, 0개면 strictScope만 빈 배열', () => {
  const records = [
    rec('apple', ['5-1']), rec('banana', ['5-2']), rec('cherry', ['6-1']), rec('grape', [' 6-1 ']),
    rec('melon', ['5-1', '지혜']), rec('lemon', ['15-1']), rec('kiwi', ['기초'])
  ];
  const { win } = load({ records, settings: { minsu: { semester: '6-1' } } });
  const words = (scope, extra = {}) => {
    const seen = new Set();
    for (let i = 0; i < 30; i += 1) win.buildVocaQuestionsFromNotion('minsu', 'english', '', { semesterScope: scope, ...extra }).forEach(q => seen.add(q.word));
    return [...seen].sort();
  };
  assert.deepEqual(words('6-1'), ['cherry', 'grape']);
  assert.deepEqual(words('5-1'), ['apple', 'melon'], '15-1은 안 걸리고, 단원 L3 숫자로 학기 추정 안 함');
  assert.deepEqual(words('jihye'), ['melon']);
  assert.deepEqual(words('basic'), ['kiwi']);
  assert.equal(words('4-2').length, 7, '0개면 거르지 않음');
  assert.deepEqual(words('4-2', { strictScope: true }), [], 'strictScope면 빈 배열');
});

test('8. 엔진 소스: 고정 학기 호출 없음, 복습 분기는 includeReviewSem1 && prev', () => {
  const src = read('kids/subjects/quest/quest_engine.js');
  assert.ok(!/semesterScope:\s*'5-1'/.test(src) && !/semesterScope:\s*'1-1'/.test(src));
  assert.ok((src.match(/includeReviewSem1\s*&&\s*\w+/g) || []).length >= 2, '아이1·아이2 둘 다');
  assert.ok((src.match(/strictScope:\s*true/g) || []).length >= 2);
  assert.ok(/prevQuestSemester\(parentSettings\.semester \|\| '1-2'\)/.test(src) && /prevQuestSemester\(parentSettings\.semester \|\| '5-2'\)/.test(src), '저장 학기 없으면 화면과 같은 기본 학기');
});

test('9. HTML·컨트롤러: 박힌 학기 버튼 없음, 복습 스위치 id, 줄 수, 숫자 추정 없음', () => {
  const html = read('monster_lab.html');
  for (const id of ['minsuSemesterTabGroup', 'minseoSemesterTabGroup']) {
    const m = html.match(new RegExp(`<div[^>]*id="${id}"[^>]*>([\\s\\S]*?)</div>`));
    assert.ok(m, id);
    assert.ok(!/data-sem=/.test(m[1]), `${id} 안에 박힌 버튼 없음`);
    assert.ok(/flex-wrap/.test(m[0]), `${id} 그릇은 flex-wrap`);
  }
  for (const id of ['labelMinsuReviewSem1', 'descMinsuReviewSem1', 'labelMinseoReviewSem1', 'descMinseoReviewSem1']) {
    assert.ok(html.includes(`id="${id}"`), id);
  }
  const order = ['quest_engine.js', 'quest_notion_synth.js', 'parent_unit_chips.js'].map(f => html.indexOf(`kids/subjects/quest/${f}`));
  assert.ok(order.every(i => i > 0) && order[0] < order[1] && order[1] < order[2], '엔진 → 합성기 → 칩 모듈 순서');
  const ctrl = read('kids/subjects/quest/parent_progress_controller.js');
  assert.ok(ctrl.split('\n').length <= 757, `컨트롤러 ${ctrl.split('\n').length}줄`);
  assert.ok(!/'5-2학기 집중 \(기본/.test(ctrl) && !/'1-2학기 집중 \(기본/.test(ctrl), '학기 설명 표가 컨트롤러에 남지 않음');
  const chipsSrc = read('kids/subjects/quest/parent_unit_chips.js');
  assert.ok(!/<=\s*6\s*\?\s*'5-1'/.test(chipsSrc), '단원 숫자로 학기 추정 삭제');
  const synth = read('kids/subjects/quest/quest_notion_synth.js');
  assert.ok(!/>=\s*7\s*&&\s*subj\s*===\s*'english'/.test(synth), '영어 숫자 추정 삭제');
});

test('2-6. renderSemesterTabs: 버튼·켜짐 표시(✓·aria-pressed)·누르면 onPick', () => {
  const { Chips: C, doc } = load();
  const container = doc.mk('div');
  container.innerHTML = 'old';
  let picked = null;
  const tabs = C.semesterTabs('minsu', ['5-1', '5-2'], '5-2');
  C.renderSemesterTabs({ container, child: 'minsu', tabs, current: '5-2', onPick: s => { picked = s; } });
  const btns = container.children;
  assert.deepEqual(Array.from(btns, b => b.attrs['data-sem']), ['5-1', '5-2', 'all']);
  assert.deepEqual(Array.from(btns, b => b.attrs['aria-pressed']), ['false', 'true', 'false']);
  assert.equal(btns[1].textContent, '✓ 5-2');
  assert.equal(btns[0].textContent, '5-1');
  assert.ok(btns[1].className.includes('bg-neon-cyan') && btns[1].className.includes('flex-1'));
  btns[0].onclick();
  assert.equal(picked, '5-1');
  const c2 = doc.mk('div');
  C.renderSemesterTabs({ container: c2, child: 'minseo', tabs: C.semesterTabs('minseo', ['1-2'], '1-2'), current: '1-2', onPick: () => {} });
  assert.ok(c2.children[0].className.includes('bg-pink-500'));
});
