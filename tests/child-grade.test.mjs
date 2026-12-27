// 아이 학년 계산(window.ChildGrade)과 새 학기 단원 섞임 방지 — docs/homeschool_spec.md §3 「학년 계산」
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { spawnSync } from 'node:child_process';
import { read } from './split-rules.mjs';

const plain = v => JSON.parse(JSON.stringify(v));

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k),
    key: i => [...m.keys()][i] ?? null, get length() { return m.size; }
  };
}

function loadConfig(now) {
  const RealDate = Date;
  class FakeDate extends RealDate {
    constructor(...a) { super(...(a.length ? a : [now ? RealDate.parse(now) : RealDate.now()])); }
    static now() { return now ? RealDate.parse(now) : RealDate.now(); }
  }
  const els = [];
  const listeners = {};
  const document = { addEventListener: (n, f) => { listeners[n] = f; }, querySelectorAll: () => els, scripts: [], head: {} };
  const win = { document, localStorage: memStorage(), sessionStorage: memStorage(), location: { href: 'https://school.test/' } };
  const ctx = vm.createContext({ window: win, document, localStorage: win.localStorage, sessionStorage: win.sessionStorage, console, URL, setTimeout, Date: FakeDate });
  vm.runInContext(read('kids/config.js'), ctx);
  return { CG: win.ChildGrade, els, listeners };
}
const { CG } = loadConfig();

test('학년은 3월 1일에 오르고, 이름·프로필 어느 표기로 불러도 같다', () => {
  assert.equal(CG.label('minsu', '2026-12-27'), '5학년');
  assert.equal(CG.label('민서', '2026-12-27'), '1학년');
  for (const c of ['minsu', 'son', '민수', 'first']) assert.equal(CG.label(c, '2027-02-28'), '5학년', c);
  for (const c of ['minsu', 'son', '민수', 'first']) assert.equal(CG.label(c, '2027-03-01'), '6학년', c);
  for (const c of ['minseo', 'daughter', '민서', 'second']) assert.equal(CG.label(c, '2027-03-01'), '2학년', c);
  assert.equal(CG.short('minsu', '2027-03-01'), '초6');
  assert.equal(CG.school('minseo', '2027-03-01'), '초등학교 2학년');
  assert.equal(CG.school('minsu', '2028-03-01'), '중학교 1학년');
  assert.equal(CG.short('minsu', '2031-03-01'), '고1');
  assert.equal(CG.label('minsu', '2027-02-28T15:00:00Z'), '6학년', '시각이 붙은 값도 한국 날짜로');
});

test('경계는 한국 시각: 2월 28일 23시 59분은 5학년, 3월 1일 0시는 6학년', () => {
  assert.equal(loadConfig('2027-02-28T14:59:59Z').CG.label('minsu'), '5학년');
  assert.equal(loadConfig('2027-02-28T15:00:00Z').CG.label('minsu'), '6학년');
});

test('학기: 지금 학기와 다음 학기', () => {
  assert.equal(CG.semester('minsu', '2026-12-27'), '5-2');
  assert.equal(CG.semester('minsu', '2027-02-28'), '5-2');
  assert.equal(CG.semester('minseo', '2027-03-01'), '2-1');
  assert.equal(CG.semester('minsu', '2027-09-01'), '6-2');
  assert.equal(CG.semester('minsu', '2028-03-01'), null, '중학생은 초등 학기 없음');
  assert.deepEqual(['1-1', '1-2', '5-2', '6-2', 'all', ''].map(CG.nextSemester), ['1-2', '2-1', '6-1', null, null, null]);
});

test('HTML 채움말: 화면이 열릴 때 지금 학년으로 바뀐다', () => {
  const mk = (child, text) => ({ a: { 'data-child-grade': child, 'data-grade-text': text }, textContent: '', getAttribute(k) { return this.a[k] ?? null; } });
  const { els, listeners } = loadConfig('2027-03-02T00:00:00Z');
  els.push(mk('minsu', '첫째 · {5학년}'), mk('minseo', '📚 {초5} 교과방'), mk('minseo', '{초등학교 5학년}'), mk('minsu', undefined));
  listeners.DOMContentLoaded();
  assert.deepEqual(els.map(e => e.textContent), ['첫째 · 6학년', '📚 초2 교과방', '초등학교 2학년', '6학년']);
});

test('화면 파일에 지금 학년을 글자로 박지 않는다', () => {
  const strip = s => s.replace(/data-grade-text="[^"]*"/g, '');
  for (const f of ['parent_dashboard.html', 'index.html', 'monster_lab.html', 'manifest.json', 'kids/common_space/gallery.html',
    'kids/common_space/gallery_controller.js', 'kids/common_space/voca_modal.js', 'kids/core/fairy-config.js', 'kids/subjects/haru/js/haru_common.js',
    'kids/js/parent_dashboard_render.js', 'kids/subjects/quest/monster_lab_controller.js']) {
    const lines = strip(read(f)).split('\n').filter(l => !/^\s*(\/\/|\*|<!--)/.test(l) && /[1-6]학년|초[1-6](?![0-9가-힣])/.test(l));
    assert.deepEqual(lines.map(l => l.trim().slice(0, 80)).filter(l => !l.includes('민서(초1)')), [], f);
  }
});

test('갤러리 도구와 화면이 같은 날짜에 같은 학년을 낸다', () => {
  const dates = ['2026-08-31', '2026-12-27', '2027-02-28', '2027-03-01', '2028-02-29', '2028-03-01', '2031-03-01'];
  const code = `import sys,json\nsys.path.insert(0,'scripts')\nimport build_gallery as b\nprint(json.dumps([[b.school_info(c,d)['stage_name'] for c in ('minsu','minseo')] for d in ${JSON.stringify(dates)}]))\nprint(json.dumps([b.school_info('minsu','2026-12-27')['sub_path'],b.school_info('minseo','2027-01-05')['sub_path'],b.school_info('minsu','2027-03-01')['sub_path'],b.school_info('together','2027-02-01')['sub_path'],b.registered_sub_path({'imageUrl':'https://x/assets/media/minsu/2026_elem_5/a.jpg'},'minsu'),b.registered_sub_path(None,'minsu')]))`;
  const run = spawnSync('python', ['-X', 'utf8', '-c', code], { encoding: 'utf8', env: { ...process.env, PYTHONDONTWRITEBYTECODE: '1' } });
  assert.equal(run.status, 0, run.stderr);
  const [names, paths] = run.stdout.trim().split(/\r?\n/).map(l => JSON.parse(l));
  assert.deepEqual(names, dates.map(d => [CG.school('minsu', d), CG.school('minseo', d)]));
  assert.deepEqual(paths, ['2026_elem_5', '2026_elem_1', '2027_elem_6', '2026_elem', '2026_elem_5', null]);
});

// ---------- 6-1 L1과 5-1 L1이 섞이지 않게 ----------
const word = (w, stage, grades) => ({ id: w, word: w, meaning: `${w}의 뜻`, target: ['민수'], subject: ['영어'], grades, stage });
const RECORDS = [
  ...['a1', 'a2', 'a3'].map(w => word(w, 'L1', ['5-1'])), ...['a4', 'a5', 'a6'].map(w => word(w, 'L2', ['5-1'])),
  ...['b1', 'b2', 'b3'].map(w => word(w, 'L1', ['6-1'])), ...['c1', 'c2', 'c3'].map(w => word(w, 'L9', ['5-2']))
];

function loadQuest(settings, extraGlobals = {}) {
  const storage = memStorage({ MINMIN_QUEST_SETTINGS: JSON.stringify(settings), MINMIN_VOCA_CACHE_V13_ALL_test: JSON.stringify({ records: RECORDS }) });
  const win = { localStorage: storage, console };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage: storage, console, Date, Math, JSON, ...extraGlobals });
  for (const f of ['quest_engine', 'quest_notion_synth', 'quest-questions', 'quest-mastery']) vm.runInContext(read(`kids/subjects/quest/${f}.js`), ctx);
  return win;
}

test('여러 단원 묶음: 고른 학기에 있는 단원은 그 학기 것만, 없는 단원은 그대로', () => {
  const pick = (unit, semester) => loadQuest({}).QuestMastery.selectUnitItems(RECORDS, { childName: '민수', subjectKo: '영어', unit, semester }).map(i => i.word).sort();
  assert.deepEqual(plain(pick(['L1', 'L2'], '6-1')), ['a4', 'a5', 'a6', 'b1', 'b2', 'b3'], 'L1은 6-1만, L2는 6-1에 없어 5-1 유지');
  assert.deepEqual(plain(pick(['L1', 'L9'], '5-2')), ['a1', 'a2', 'a3', 'b1', 'b2', 'b3', 'c1', 'c2', 'c3'], '5-2에 L1이 없으면 예전처럼 모두');
  assert.deepEqual(plain(pick('L1', '6-1')), ['b1', 'b2', 'b3']);
});

test('4+1 판 어휘 문제: 같은 단원 번호면 고른 학기 낱말만', () => {
  const win = loadQuest({ minsu: { semester: '6-1' } });
  for (let i = 0; i < 20; i++) {
    const words = win.QuestNotionSynth.buildVocaQuestionsFromNotion('minsu', 'english', 'L1').map(q => q.word);
    assert.ok(words.length > 0 && words.every(w => w.startsWith('b')), words.join());
  }
});

test('사회 사료 문제: 진도판 학기의 자료만 쓰고, 없으면 지난 학년 것을 내지 않는다', () => {
  const SOCIETY_CURRICULUM_DATA = { '5학년 2학기': { a: { history: [1, 2, 3, 4].map(n => ({ name: `옛 ${n}`, desc: `옛 설명 ${n}` })) } } };
  const names = sem => loadQuest({ minsu: { semester: sem } }, { SOCIETY_CURRICULUM_DATA }).QuestNotionSynth.buildCurriculumQuestionsFromNotion('minsu', 'society', '1').length;
  assert.ok(names('5-2') > 0);
  assert.equal(names('6-1'), 0);
  assert.ok(names('') > 0, '옛 저장값에 학기가 없으면 기본 학기');
});

test('기본 학기·단원은 한 벌: 진도판이 엔진 값을 쓰고, 받은 쪽이 고쳐도 원본이 안 바뀐다', () => {
  const win = loadQuest({});
  const got = win.getParentQuestSettings('minsu');
  assert.equal(got.semester, '5-2');
  got.semester = '6-1';
  assert.equal(win.getParentQuestSettings('minsu').semester, '5-2');
  assert.match(read('kids/subjects/quest/parent_progress_controller.js'), /DEFAULT_PARENT_SETTINGS = window\.QUEST_DEFAULT_SETTINGS/);
});

test('과학 용어방: 6-1 학기도 이름이 나오고, 「학년 다시 고르기」는 받아 둔 용어의 학년으로 만든다', () => {
  const src = read('kids/js/science_voca.js');
  const win = { allFetchedRecords: [{ grade: '5-2', grades: ['5-2'], level: '1. 혼합물의 분리' }, { grade: '6학년 1학기', grades: [], level: '1. 산과 염기' }] };
  win.window = win;
  const body = { innerHTML: '' };
  vm.runInContext(src, vm.createContext({ window: win, document: { getElementById: () => body }, console }));
  const V = win.ScienceVoca;
  assert.deepEqual(plain(V.currentGrades()), ['5-2', '6-1']);
  V.renderGradeUI(['5-2', '5학년 2학기', '6-1'], body);
  assert.equal((body.innerHTML.match(/5학년 2학기 \(5-2\)/g) || []).length, 1, '같은 학기 버튼은 한 번만');
  assert.match(body.innerHTML, /6학년 1학기 \(6-1\)/);
  win.allFetchedRecords.push({ grade: '5학년', grades: ['5학년'], level: '3. 옛 용어' });
  assert.deepEqual(plain(V.currentGrades()), ['5-1', '5-2', '6-1'], '학기 없는 「5학년」은 5-1');
  V.selectGrade('5-1');
  assert.match(body.innerHTML, /3\. 옛 용어/);
  V.selectGrade('6-1');
  assert.match(body.innerHTML, /1\. 산과 염기/);
  assert.doesNotMatch(body.innerHTML, /혼합물/);
});
