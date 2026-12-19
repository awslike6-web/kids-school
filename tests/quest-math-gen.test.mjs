// 5분 퀘스트 수학 단원별 무한 문제 생성기 어댑터 (QuestMathGen) 테스트
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { root, read } from './split-rules.mjs';

const require = createRequire(import.meta.url);
const QMU = require(path.join(root, 'kids/subjects/quest/quest-math-units.js'));
const QMG_PATH = path.join(root, 'kids/subjects/quest/quest-math-gen.js');

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function loadGenInVm() {
  const win = { console, Math, Date, JSON, Object, Array, Set, Map, Number, String, Boolean, RegExp, Error };
  win.window = win;
  win.globalThis = win;
  const ctx = vm.createContext(win);
  const src = fs.readFileSync(QMG_PATH, 'utf8');
  vm.runInContext(src, ctx, { filename: 'quest-math-gen.js' });
  const files = win.QuestMathGen.UNIT_FILES;
  for (const f of files) {
    const full = path.join(root, 'kids/subjects/math/js', f);
    vm.runInContext(fs.readFileSync(full, 'utf8'), ctx, { filename: f });
  }
  return { win, ctx, QMG: win.QuestMathGen };
}

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); }
  };
}

function mkItems(grade, unit, n, prefix) {
  return Array.from({ length: n }, (_, i) => ({
    id: `${prefix}${i}`,
    grade,
    unit,
    title: `Q${String(i + 1).padStart(2, '0')}`,
    q: `${grade} ${unit} 노션 문제 ${i + 1}`,
    choices: ['가', '나', '다'],
    answerIndex: i % 3,
    explain: `노션 해설 ${i + 1}`
  }));
}

test('1. 13개 core 스크립트 동시 로드 후 전역 이름 충돌 0건 및 11개 지원 단원 활성 확인', () => {
  const { win, QMG } = loadGenInVm();
  assert.equal(QMG.UNIT_FILES.length, 13);
  assert.equal(QMG.SUPPORTED_KEYS.length, 11);

  const expectedGlobals = [
    'MathSlots', 'ThreeDigitCore', 'MulBigCore', 'DivOneCore',
    'FractionCore', 'FracReduceCore', 'MixCalcCore', 'FactorMultCore',
    'FracUnlikeCore', 'FracDivCore', 'DecDivCore', 'FracDiv2Core', 'DecDiv2Core'
  ];
  for (const name of expectedGlobals) {
    assert.ok(win[name] && typeof win[name] === 'object', `전역 ${name} 누락`);
  }
  for (const key of QMG.SUPPORTED_KEYS) {
    assert.equal(QMG.hasGenerator(key), true, `생성기 비활성: ${key}`);
  }
  assert.equal(QMG.hasGenerator('4-2::2. 삼각형'), false);
});

test('2. 11개 지원 단원 각각 시드 300회 생성 속성 테스트', () => {
  const { QMG } = loadGenInVm();
  for (const key of QMG.SUPPORTED_KEYS) {
    let okCount = 0;
    for (let seed = 1; seed <= 300; seed += 1) {
      const q = QMG.generateOne(key, { rng: seeded(seed), usedQs: new Set() });
      assert.ok(q, `${key} seed=${seed} 생성 실패`);
      assert.ok(q.id.startsWith('mg_'), `${key} id 형식 오류: ${q.id}`);
      assert.equal(q.source, 'core_math_gen');
      assert.equal(q.subject, 'math');
      assert.equal(q.targetChild, 'minsu');
      assert.equal(q.unitKey, key);
      assert.equal(q.answer, 0);
      assert.equal(q.options.length, 3);
      assert.ok(q.q.trim().length > 0, `${key} 빈 질문`);
      const rawSet = new Set();
      const valSet = new Set();
      for (const opt of q.options) {
        assert.ok(typeof opt === 'string' && opt.trim().length > 0, `${key} 빈 보기`);
        const unesc = opt.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
        assert.equal(rawSet.has(opt), false, `${key} seed=${seed} 문자열 중복: ${JSON.stringify(q.options)}`);
        const cv = QMG.canonicalValue(unesc);
        assert.equal(valSet.has(cv), false, `${key} seed=${seed} 값 중복(${cv}): ${JSON.stringify(q.options)}`);
        rawSet.add(opt);
        valSet.add(cv);
      }
      okCount += 1;
    }
    assert.equal(okCount, 300, `${key} 300회 미만`);
  }
});

test('3. canonicalValue 경계 사례 검증', () => {
  const { QMG } = loadGenInVm();
  assert.equal(QMG.canonicalValue('1/2'), QMG.canonicalValue('2/4'));
  assert.equal(QMG.canonicalValue('3/1'), QMG.canonicalValue('3'));
  assert.equal(QMG.canonicalValue('1과 2/5'), QMG.canonicalValue('7/5'));
  assert.equal(QMG.canonicalValue('0.5'), QMG.canonicalValue('0.50'));
  assert.equal(QMG.canonicalValue('0과 2/5'), QMG.canonicalValue('2/5'));
  assert.equal(QMG.canonicalValue('2와 1/5'), QMG.canonicalValue('11/5'));
  assert.equal(QMG.canonicalValue('0/5'), '0');
  assert.equal(QMG.canonicalValue('  12  '), '12');
});

test('4. 하이브리드 출제: 생성기+노션 모두 있는 단원에서 1·2번 core_math_gen, 3번 notion_math_unit', () => {
  const { QMG } = loadGenInVm();
  const key = '5-1::2. 약수와 배수';
  const items = mkItems('5-1', '2. 약수와 배수', 10, 'fm');
  for (let seed = 1; seed <= 20; seed += 1) {
    const quest = QMU.buildQuest({ items, keys: [key], queue: [], rng: seeded(seed), gen: QMG });
    assert.ok(quest);
    assert.equal(quest.questions.length, 5);
    assert.equal(quest.questions[0].source, 'core_math_gen', `seed ${seed} 1번`);
    assert.equal(quest.questions[1].source, 'core_math_gen', `seed ${seed} 2번`);
    assert.equal(quest.questions[2].source, 'notion_math_unit', `seed ${seed} 3번`);
  }
});

test('5. 오프라인 출제: items가 비어 있어도 지원 단원이면 5문항 생성, 미지원(도형) 단원만 있으면 null', async () => {
  const { QMG } = loadGenInVm();
  const supported = QMU.buildQuest({ items: [], keys: ['3-1::1. 덧셈과 뺄셈'], queue: [], rng: seeded(7), gen: QMG });
  assert.ok(supported);
  assert.equal(supported.questions.length, 5);
  assert.ok(supported.questions.every(q => q.source === 'core_math_gen'));

  const unsupported = QMU.buildQuest({ items: [], keys: ['4-2::2. 삼각형'], queue: [], rng: seeded(7), gen: QMG });
  assert.equal(unsupported, null);

  const failFetch = () => Promise.reject(new Error('offline'));
  const loaded = await QMU.loadQuest('5-1::1. 자연수의 혼합 계산', {
    storage: memStorage(), fetchImpl: failFetch, rng: seeded(11), gen: QMG, today: () => '2026-12-19'
  });
  assert.ok(loaded);
  assert.equal(loaded.questions.length, 5);

  const loadedNull = await QMU.loadQuest('4-2::2. 삼각형', {
    storage: memStorage(), fetchImpl: failFetch, rng: seeded(11), gen: QMG, today: () => '2026-12-19'
  });
  assert.equal(loadedNull, null);

  const rev = await QMU.loadReviewQuest({
    storage: memStorage(), fetchImpl: failFetch, maxGrade: '5-1', rng: seeded(13), gen: QMG, today: () => '2026-12-19'
  });
  assert.ok(rev);
  assert.equal(rev.questions.length, 5);
  assert.equal(rev.questions[4].isPreview, true);
});

test('6. 오답 큐 왕복: core_math_gen 문항이 recordWrongItem -> isValidQuestionForChild -> 다음 판 4번 슬롯 출제', () => {
  const { QMG } = loadGenInVm();
  const storage = memStorage();
  const win = { localStorage: storage, console };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage: storage, console, Date, Math, JSON });
  vm.runInContext(read('kids/subjects/quest/quest_engine.js'), ctx);

  const key = '6-1::1. 분수의 나눗셈';
  const genQ = QMG.generateOne(key, { rng: seeded(5), usedQs: new Set() });
  assert.ok(genQ);
  const shuffled = win.withShuffledOptions(genQ);
  win.recordWrongItem('minsu', 'math', shuffled);
  const queue = win.getAdaptiveQueue('minsu', 'math');
  assert.equal(queue.length, 1);
  assert.equal(queue[0].source, 'core_math_gen');
  assert.equal(queue[0].unitKey, key);
  assert.equal(win.isValidQuestionForChild('minsu', 'math', queue[0]), true);
  assert.equal(win.isValidQuestionForChild('minseo', 'math', queue[0]), false);

  const nextQuest = QMU.buildQuest({
    items: [],
    keys: [key],
    queue,
    rng: seeded(99),
    isValid: q => win.isValidQuestionForChild('minsu', 'math', q),
    gen: QMG
  });
  assert.ok(nextQuest);
  assert.equal(nextQuest.questions[3].id, genQ.id);
  assert.equal(nextQuest.questions[3].source, 'core_math_gen');
});

test('7. 정적 <script> 일치 가드: quest_runner.html에 13개 core + quest-math-gen.js가 올바른 순서로 로드됨', () => {
  const { QMG } = loadGenInVm();
  const html = read('quest_runner.html');
  let prevIdx = -1;
  for (const f of QMG.UNIT_FILES) {
    const marker = `kids/subjects/math/js/${f}?v=`;
    const idx = html.indexOf(marker);
    assert.ok(idx > -1, `quest_runner.html에 ${f} 누락`);
    assert.ok(idx > prevIdx, `로드 순서 오류: ${f}`);
    prevIdx = idx;
  }
  const genIdx = html.indexOf('kids/subjects/quest/quest-math-gen.js?v=');
  const unitsIdx = html.indexOf('kids/subjects/quest/quest-math-units.js?v=');
  assert.ok(genIdx > prevIdx, 'quest-math-gen.js가 13개 core 뒤에 와야 함');
  assert.ok(unitsIdx > genIdx, 'quest-math-units.js가 quest-math-gen.js 뒤에 와야 함');
});

test('8. quest-runner.js 702줄 이하 가드', () => {
  const lines = read('kids/subjects/quest/quest-runner.js').split(/\r?\n/).length;
  assert.ok(lines <= 702, `quest-runner.js 줄 수 초과: ${lines}`);
});

test('9. 고정 질문(q) 단원에서도 수식(formula) 기준 중복 판정으로 서로 다른 5문항·5개 ID를 생성한다', () => {
  const { QMG } = loadGenInVm();
  for (const key of ['4-2::1. 분수의 덧셈과 뺄셈', '5-1::5. 분수의 덧셈과 뺄셈']) {
    const q = QMU.buildQuest({ items: [], keys: [key], queue: [], rng: seeded(77), gen: QMG });
    assert.ok(q, key);
    assert.equal(q.questions.length, 5, key);
    assert.equal(new Set(q.questions.map(x => x.id)).size, 5, `${key}: 서로 다른 ID 5개`);
    assert.equal(new Set(q.questions.map(x => x.formula)).size, 5, `${key}: 서로 다른 수식 5개`);
  }
});
