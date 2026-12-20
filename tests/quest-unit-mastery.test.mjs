import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');

const QUM = require(path.join(ROOT, 'kids/subjects/quest/quest-unit-mastery.js'));
const QMU = require(path.join(ROOT, 'kids/subjects/quest/quest-math-units.js'));

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: k => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: k => map.delete(k),
    dump: () => Object.fromEntries(map.entries())
  };
}

function makeSeededRng(seed = 42) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeItems() {
  const units = [
    ['2-1', '1. 세 자리 수'],
    ['3-1', '1. 덧셈과 뺄셈'],
    ['3-2', '1. 곱셈'],
    ['4-1', '1. 큰 수'],
    ['4-2', '1. 분수의 덧셈과 뺄셈'],
    ['5-1', '1. 자연수의 혼합 계산'],
    ['5-2', '1. 수의 범위와 어림하기'],
    ['6-1', '1. 분수의 나눗셈']
  ];
  const items = [];
  let id = 1;
  for (const [grade, unit] of units) {
    for (let i = 1; i <= 3; i += 1) {
      items.push({
        id: `n${id++}`,
        grade,
        unit,
        title: `${grade} ${unit}`,
        q: `${grade} ${unit} 문항 ${i}`,
        choices: ['1', '2', '3'],
        answerIndex: 0,
        explain: '풀이'
      });
    }
  }
  return items;
}

function loadQuestEngineWithMocks(storage, masteryMod) {
  const code = fs.readFileSync(path.join(ROOT, 'kids/subjects/quest/quest_engine.js'), 'utf8');
  const ctx = {
    console,
    Math,
    Date,
    Array,
    Object,
    String,
    Number,
    Boolean,
    JSON,
    RegExp,
    Set,
    Map,
    URLSearchParams,
    localStorage: storage,
    minsuMasterBank: {},
    minseoMasterBank: {},
    location: { search: '' }
  };
  ctx.window = ctx;
  ctx.globalThis = ctx;
  if (masteryMod) ctx.QuestUnitMastery = masteryMod;
  vm.runInNewContext(code, ctx, { filename: 'quest_engine.js' });
  return ctx;
}

test('1. 기록·오답 큐가 없을 때 buildReviewQuest가 기존 셔플 결과와 완전히 동일함', () => {
  const items = makeItems();
  const base = QMU.buildReviewQuest({
    items,
    maxGrade: '5-2',
    queue: [],
    rng: makeSeededRng(12345),
    gen: null,
    masteryMod: null
  });
  const withModNoData = QMU.buildReviewQuest({
    items,
    maxGrade: '5-2',
    queue: [],
    rng: makeSeededRng(12345),
    gen: null,
    masteryMod: QUM,
    mastery: {}
  });
  assert.ok(base);
  assert.ok(withModNoData);
  assert.deepEqual(
    withModNoData.questions.map(q => q.id),
    base.questions.map(q => q.id)
  );
  assert.deepEqual(
    withModNoData.questions.map(q => q.unitKey),
    base.questions.map(q => q.unitKey)
  );
});

test('2. recordOutcome 기본 정답/오답·최근 5회 슬라이딩 윈도우·streak 갱신', () => {
  const st = makeStorage();
  const uk = '4-2::1. 분수의 덧셈과 뺄셈';
  QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-10' });
  QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-11' });
  QUM.recordOutcome('minsu', 'math', uk, false, { storage: st, today: '2026-12-12' });
  QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-13' });
  QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-14' });
  const r6 = QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-15' });

  assert.equal(r6.recorded, true);
  assert.equal(r6.record.ok, 5);
  assert.equal(r6.record.ng, 1);
  assert.equal(r6.record.s, 3);
  assert.equal(r6.record.d, '2026-12-15');
  assert.equal(r6.record.r, '10111');
});

test('3. 리벤지 중복 방지: 같은 날 같은 itemId 재기록 무시, 다른 날/다른 itemId 정상 기록', () => {
  const st = makeStorage();
  const uk = '3-2::1. 곱셈';
  const a1 = QUM.recordOutcome('minsu', 'math', uk, false, { storage: st, today: '2026-12-19', itemId: 'mu_1' });
  const a2 = QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-19', itemId: 'mu_1' });
  const a3 = QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-19', itemId: 'mu_2' });
  const a4 = QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-20', itemId: 'mu_1' });

  assert.equal(a1.recorded, true);
  assert.equal(a2.recorded, false);
  assert.equal(a2.reason, 'duplicate_today');
  assert.equal(a3.recorded, true);
  assert.equal(a4.recorded, true);
  assert.equal(a4.record.ok, 2);
  assert.equal(a4.record.ng, 1);
});

test('4. isPreview: true 문항은 정답·오답 모두 기록에서 제외됨', () => {
  const st = makeStorage();
  const uk = '6-1::1. 분수의 나눗셈';
  const r1 = QUM.recordOutcome('minsu', 'math', uk, true, { storage: st, today: '2026-12-19', isPreview: true });
  const r2 = QUM.recordOutcome('minsu', 'math', uk, false, { storage: st, today: '2026-12-19', isPreview: true });

  assert.deepEqual(r1, { recorded: false, reason: 'preview' });
  assert.deepEqual(r2, { recorded: false, reason: 'preview' });
  assert.deepEqual(QUM.readSubject('minsu', 'math', { storage: st }), {});
});

test('5. classify 우선순위: weak > stale > strong, 1회 정답 stale, 회복 strong, 14일 감쇠', () => {
  const today = '2026-12-19';
  // 기록 없음 → stale
  assert.equal(QUM.classify(null, { today }), 'stale');
  // 1회 정답만 → stale
  assert.equal(QUM.classify({ ok: 1, ng: 0, s: 1, d: today, r: '1' }, { today }), 'stale');
  // 큐가 있으면 최근 전적 좋아도 weak
  assert.equal(QUM.classify({ ok: 5, ng: 0, s: 5, d: today, r: '11111' }, { queueCount: 1, today }), 'weak');
  // 오답 후 s < 2 → weak
  assert.equal(QUM.classify({ ok: 3, ng: 1, s: 1, d: today, r: '1101' }, { today }), 'weak');
  // 과거 오답 있어도 최근 5회 회복(4/5=80% >= 70%) + streak >= 2 → strong
  assert.equal(QUM.classify({ ok: 4, ng: 1, s: 2, d: '2026-12-15', r: '11011' }, { today }), 'strong');
  // 14일 경과 → stale 감쇠
  assert.equal(QUM.classify({ ok: 5, ng: 0, s: 5, d: '2026-12-05', r: '11111' }, { today }), 'stale');
});

test('6. orderReviewKeys: weak 우선 배치, 3번 분산, 당일 풀이 점수 절반, excludeFirstKey 뒤로 미룸', () => {
  const today = '2026-12-19';
  const keys = ['2-1::a', '3-1::b', '4-1::c', '5-1::d', '5-2::e'];
  const mastery = {
    '2-1::a': { ok: 1, ng: 3, s: 0, d: '2026-12-18', r: '0010' }, // weak
    '3-1::b': { ok: 1, ng: 2, s: 0, d: '2026-12-18', r: '010' },  // weak
    '4-1::c': { ok: 0, ng: 0, s: 0, d: '', r: '' },               // stale
    '5-1::d': { ok: 4, ng: 0, s: 4, d: '2026-12-18', r: '1111' }, // strong
    '5-2::e': { ok: 1, ng: 3, s: 0, d: '2026-12-18', r: '0001' }  // weak (but excluded as q4)
  };

  const ordered = QUM.orderReviewKeys(keys, {
    mastery,
    today,
    rng: makeSeededRng(7),
    excludeFirstKey: '5-2::e'
  });
  assert.equal(ordered.length, keys.length);
  assert.deepEqual(new Set(ordered), new Set(keys));
  assert.ok(['2-1::a', '3-1::b'].includes(ordered[0]));
  assert.ok(['2-1::a', '3-1::b'].includes(ordered[1]));
  assert.ok(['4-1::c', '5-1::d'].includes(ordered[2]));
  assert.equal(ordered[ordered.length - 1], '5-2::e');

  const scorePrev = QUM.weakScore({ ok: 1, ng: 2, s: 0, d: '2026-12-18', r: '001' }, { today });
  const scoreToday = QUM.weakScore({ ok: 1, ng: 2, s: 0, d: today, r: '001' }, { today });
  assert.equal(scoreToday, scorePrev * 0.5);
});

test('7. buildReviewQuest 통합: 약한 단원 우선 + 4번 오답 단원 중복 회피 + 5번 다음 학기 맛보기', () => {
  const items = makeItems();
  const today = '2026-12-19';
  const mastery = {
    '3-1::1. 덧셈과 뺄셈': { ok: 0, ng: 2, s: 0, d: '2026-12-18', r: '00' },
    '4-2::1. 분수의 덧셈과 뺄셈': { ok: 1, ng: 2, s: 0, d: '2026-12-18', r: '100' },
    '5-1::1. 자연수의 혼합 계산': { ok: 4, ng: 0, s: 4, d: '2026-12-18', r: '1111' }
  };
  const queue = [
    {
      id: 'mu_q4',
      q: '큐 오답 문항',
      formula: '📐 5-2 · 1. 수의 범위와 어림하기',
      options: ['1', '2', '3'],
      answer: 0,
      hint: '',
      source: 'notion_math_unit',
      subject: 'math',
      targetChild: 'minsu',
      unitKey: '5-2::1. 수의 범위와 어림하기'
    }
  ];

  const quest = QMU.buildReviewQuest({
    items,
    maxGrade: '5-2',
    queue,
    mastery,
    today,
    rng: makeSeededRng(99),
    gen: null,
    masteryMod: QUM
  });
  assert.ok(quest);
  assert.equal(quest.questions.length, 5);
  const firstTwoUnits = [quest.questions[0].unitKey, quest.questions[1].unitKey];
  assert.ok(firstTwoUnits.includes('3-1::1. 덧셈과 뺄셈'));
  assert.ok(firstTwoUnits.includes('4-2::1. 분수의 덧셈과 뺄셈'));
  assert.ok(!quest.questions.slice(0, 3).some(q => q.unitKey === '5-2::1. 수의 범위와 어림하기'));
  assert.equal(quest.questions[3].id, 'mu_q4');
  assert.equal(quest.questions[4].isPreview, true);
  assert.equal(quest.questions[4].unitKey, '6-1::1. 분수의 나눗셈');
});

test('8. 클라우드 동기화: MINMIN_CLOUD_SETTINGS 병합, dirty 보호, pushChanges 성공/실패', async () => {
  const uk1 = '4-2::1. 분수의 덧셈과 뺄셈';
  const uk2 = '3-1::1. 덧셈과 뺄셈';
  const st = makeStorage({
    MINMIN_CLOUD_SETTINGS_민수: JSON.stringify({
      unitMastery: {
        math: {
          [uk1]: { ok: 3, ng: 0, s: 3, d: '2026-12-18', r: '111' },
          [uk2]: { ok: 1, ng: 1, s: 0, d: '2026-12-17', r: '10' }
        }
      }
    })
  });

  // 로컬에 uk1 더 오래된 날짜로 기록 (dirty = true)
  QUM.recordOutcome('minsu', 'math', uk1, true, { storage: st, today: '2026-12-15' });
  const merged = QUM.readSubject('minsu', 'math', { storage: st });
  // 원격 날짜가 더 최신(12-18 > 12-15)이므로 원격 s/d/r 반영, ok는 max
  assert.equal(merged[uk1].ok, 3);
  assert.equal(merged[uk1].s, 3);
  assert.equal(merged[uk1].d, '2026-12-18');
  assert.equal(merged[uk2].ok, 1);

  // syncFromCloud: rich_text 배열 형태도 허용
  const syncRes = QUM.syncFromCloud('minsu', {
    rich_text: [{
      plain_text: JSON.stringify({
        unitMastery: { math: { [uk1]: { ok: 4, ng: 0, s: 4, d: '2026-12-19', r: '1111' } } }
      })
    }]
  }, { storage: st });
  assert.equal(syncRes.synced, 1);

  // pushChanges 실패 시 dirty 유지
  let callCount = 0;
  const failRes = await QUM.pushChanges('minsu', {
    storage: st,
    savePatchFn: async () => { callCount += 1; return { ok: false }; }
  });
  assert.equal(failRes.ok, false);
  assert.equal(callCount, 1);
  assert.ok(JSON.parse(st.getItem(QUM.STORAGE_KEY))._dirty.minsu[`math::${uk1}`]);

  // pushChanges 성공 시 merge 호출 및 dirty 해제
  let mergedCloud = null;
  const okRes = await QUM.pushChanges('minsu', {
    storage: st,
    savePatchFn: async (opts) => {
      assert.equal(opts.childName, '민수');
      assert.equal(opts.ownKey, 'unitMastery');
      mergedCloud = opts.merge({ questSettings: { minsu: {} } });
      return { ok: true };
    }
  });
  assert.equal(okRes.ok, true);
  assert.equal(okRes.sent, 1);
  assert.ok(mergedCloud.unitMastery.math[uk1]);
  assert.ok(!JSON.parse(st.getItem(QUM.STORAGE_KEY))._dirty.minsu[`math::${uk1}`]);
});

test('9. 다중 아이·타 과목 확장: minseo + math, minsu + science 독립 격리', () => {
  const st = makeStorage();
  QUM.recordOutcome('minsu', 'math', '4-2::1. 분수의 덧셈과 뺄셈', true, { storage: st, today: '2026-12-19' });
  QUM.recordOutcome('minsu', 'science', '5-2::3. 날씨와 우리 생활', false, { storage: st, today: '2026-12-19' });
  QUM.recordOutcome('민서', 'math', '1-2::1. 100까지의 수', true, { storage: st, today: '2026-12-19' });

  assert.deepEqual(Object.keys(QUM.readSubject('minsu', 'math', { storage: st })), ['4-2::1. 분수의 덧셈과 뺄셈']);
  assert.deepEqual(Object.keys(QUM.readSubject('minsu', 'science', { storage: st })), ['5-2::3. 날씨와 우리 생활']);
  assert.deepEqual(Object.keys(QUM.readSubject('minseo', 'math', { storage: st })), ['1-2::1. 100까지의 수']);
  assert.deepEqual(QUM.readSubject('minseo', 'science', { storage: st }), {});
});

test('10. 깨진 localStorage JSON·잘못된 unitKey 방어 및 quest_engine 연동 확인', () => {
  const broken = makeStorage({
    [QUM.STORAGE_KEY]: '{not-json!!!',
    MINMIN_CLOUD_SETTINGS_민수: '{broken'
  });
  assert.deepEqual(QUM.readSubject('minsu', 'math', { storage: broken }), {});
  assert.equal(QUM.recordOutcome('minsu', 'math', '', true, { storage: broken }).recorded, false);
  assert.equal(QUM.recordOutcome('minsu', '', '4-2::a', true, { storage: broken }).recorded, false);

  const st = makeStorage();
  const calls = [];
  const mockMastery = {
    recordOutcome: (...args) => calls.push(args)
  };
  const eng = loadQuestEngineWithMocks(st, mockMastery);
  const qObj = {
    id: 'mu_99',
    q: '1/2 + 1/2 = ?',
    options: ['1', '2'],
    answer: 0,
    source: 'notion_math_unit',
    subject: 'math',
    targetChild: 'minsu',
    unitKey: '4-2::1. 분수의 덧셈과 뺄셈'
  };
  eng.recordWrongItem('minsu', 'math', qObj);
  eng.recordCorrectItem('minsu', 'math', qObj);

  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], 'minsu');
  assert.equal(calls[0][1], 'math');
  assert.equal(calls[0][2], '4-2::1. 분수의 덧셈과 뺄셈');
  assert.equal(calls[0][3], false);
  assert.equal(calls[1][3], true);
});

test('11. 교차 검토 반영: 과목 키 정규화, 중첩 rich_text 캐시, push 도중 추가 기록 시 dirty 유지, currentCloud 비변이', async () => {
  const st = makeStorage();
  QUM.recordOutcome('minsu', '수학', '4-2::1. 분수의 덧셈과 뺄셈', true, {
    storage: st, today: 'bad-date-format', itemId: 'norm_1'
  });
  const readMath = QUM.readSubject('minsu', 'MATH', { storage: st, skipCloud: true });
  assert.equal(readMath['4-2::1. 분수의 덧셈과 뺄셈'].ok, 1);
  assert.match(readMath['4-2::1. 분수의 덧셈과 뺄셈'].d, /^\d{4}-\d{2}-\d{2}$/);

  // 중첩 Notion 프로퍼티 문자열 캐시 파싱
  const innerJson = JSON.stringify({
    unitMastery: { math: { '3-1::1. 덧셈과 뺄셈': { ok: 3, ng: 0, s: 3, d: '2026-12-19', r: '111' } } }
  });
  st.setItem('MINMIN_CLOUD_SETTINGS_민수', JSON.stringify({
    rich_text: [{ plain_text: innerJson }]
  }));
  const withCloud = QUM.readSubject('minsu', 'math', { storage: st });
  assert.equal(withCloud['3-1::1. 덧셈과 뺄셈'].ok, 3);

  // pushChanges 도중 같은 단원에 새 기록이 들어오면 dirty 유지 + currentCloud 원본 비변이
  const origCloud = Object.freeze({ questSettings: { minsu: { math: 'division' } } });
  const pushRes = await QUM.pushChanges('minsu', {
    storage: st,
    savePatchFn: async ({ merge }) => {
      const merged = merge(origCloud);
      assert.ok(merged.unitMastery.math['4-2::1. 분수의 덧셈과 뺄셈']);
      assert.equal(origCloud.unitMastery, undefined);
      QUM.recordOutcome('minsu', 'math', '4-2::1. 분수의 덧셈과 뺄셈', false, {
        storage: st, today: '2026-12-19', itemId: 'inflight_2'
      });
      return { ok: true, data: merged };
    }
  });
  assert.equal(pushRes.ok, true);
  const rawAfter = JSON.parse(st.getItem(QUM.STORAGE_KEY));
  assert.equal(rawAfter._dirty.minsu['math::4-2::1. 분수의 덧셈과 뺄셈'], true);
});

test('12. 민서 수학 5분 퀘스트: unitKey 부착, 원본 뱅크 비변이, 정오답 기록 시 minseo.math 누적', () => {
  const st = makeStorage();
  const qumCode = fs.readFileSync(path.join(ROOT, 'kids/subjects/quest/quest-unit-mastery.js'), 'utf8');
  const minseoDataCode = fs.readFileSync(path.join(ROOT, 'kids/subjects/quest/quest_data_minseo.js'), 'utf8');
  const eng = loadQuestEngineWithMocks(st, null);
  vm.runInContext(qumCode, eng);
  vm.runInContext(minseoDataCode, eng);

  const origFirst = eng.minseoMasterBank.math['100num'][0];
  assert.equal(origFirst.unitKey, undefined);

  const quest = eng.getSubjectQuest('math', '100num', 'mixed', 'minseo');
  assert.equal(quest.questions.length, 5);
  assert.equal(quest.questions[0].unitKey, '100num');
  assert.equal(quest.questions[1].unitKey, '100num');
  assert.equal(quest.questions[2].unitKey, '100num');
  assert.equal(quest.questions[4].isPreview, true);
  assert.equal(quest.questions[4].unitKey, 'addsub');
  assert.equal(origFirst.unitKey, undefined);

  eng.recordCorrectItem('minseo', 'math', quest.questions[0]);
  eng.recordWrongItem('minseo', 'math', quest.questions[1]);
  // 5번 맛보기는 기록에서 제외
  eng.recordWrongItem('minseo', 'math', quest.questions[4]);

  const saved = eng.QuestUnitMastery.readSubject('minseo', 'math', { skipCloud: true });
  assert.equal(saved['100num'].ok, 1);
  assert.equal(saved['100num'].ng, 1);
  assert.equal(saved.addsub, undefined);
});

test('13. 민서 수학 4번 슬롯: 오답 큐가 비었을 때 다른 약한 단원(weak) 우선 복습, 약한 단원 없으면 현재 단원 유지', () => {
  const st = makeStorage();
  const qumCode = fs.readFileSync(path.join(ROOT, 'kids/subjects/quest/quest-unit-mastery.js'), 'utf8');
  const minseoDataCode = fs.readFileSync(path.join(ROOT, 'kids/subjects/quest/quest_data_minseo.js'), 'utf8');
  const eng = loadQuestEngineWithMocks(st, null);
  vm.runInContext(qumCode, eng);
  vm.runInContext(minseoDataCode, eng);

  // 기록 없음 → 4번(인덱스 3)도 현재 단원 100num
  const qBefore = eng.getSubjectQuest('math', '100num', 'mixed', 'minseo');
  assert.equal(qBefore.questions[3].unitKey, '100num');

  // shapes 단원에 오답 기록 → weak 상태
  eng.QuestUnitMastery.recordOutcome('minseo', 'math', 'shapes', false, { today: '2026-12-19', itemId: 's_ng_1' });
  const qAfter = eng.getSubjectQuest('math', '100num', 'mixed', 'minseo');
  assert.equal(qAfter.questions[3].unitKey, 'shapes');
  assert.ok(eng.minseoMasterBank.math.shapes.some(it => it.id === qAfter.questions[3].id));
});
