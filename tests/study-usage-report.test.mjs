import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

import {
  kstDate,
  parseArgs,
  subjectGroup,
  splitLogRows,
  usageSummary,
  decodeItems,
  mergeItemRecords,
  itemSummary,
  stuckItems,
  mathTypeTable,
  masterySummary,
  splitUnits,
  unitStudySummary,
  unassignedStudy,
  fieldUsage,
  renderMarkdown,
  resolveKeyNames,
} from '../scripts/study_usage_report.mjs';

const require = createRequire(import.meta.url);
const { measuredMinutes } = require('../kids/core/study-activity.js');
const QM = require('../kids/subjects/quest/quest-mastery.js');

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHILDREN = ['민수', '민서'];
const SUBJECTS = {
  [CHILDREN[0]]: ['국어', '수학', '영어', '사회', '과학', '하루', '용어사전'],
  [CHILDREN[1]]: ['국어', '수학', '영어', '하루', '용어사전'],
};

// KST 시각 문자열을 epoch ms로 변환
const kstMs = (isoKst) => new Date(`${isoKst}+09:00`).getTime();

// 리치 텍스트 조각 배열 생성
const rt = (...parts) => ({
  rich_text: parts.map((text) => ({ plain_text: text })),
});

const titleProp = (text) => ({ title: [{ plain_text: text }] });

// 가짜 학습일지 페이지 생성
function makeLogPage({ id = 'p1', logId, student, subject, enter, exit, act = '', items = '' }) {
  return {
    id,
    properties: {
      ID: titleProp(logId),
      학생: { select: student ? { name: student } : null },
      과목: rt(subject),
      입장: { date: enter ? { start: `${enter}+09:00` } : null },
      퇴장: { date: exit ? { start: `${exit}+09:00` } : null },
      활동측정: act ? rt(act) : { rich_text: [] },
      문항기록: Array.isArray(items) ? rt(...items) : (items ? rt(items) : { rich_text: [] }),
    },
  };
}

// 가짜 어휘 페이지 생성
function makeVocaPage({ id, word, subjects, students, mastery = '', grades = [], unit = '' }) {
  return {
    id,
    properties: {
      단어: titleProp(word),
      과목: { multi_select: subjects.map((name) => ({ name })) },
      학생: { multi_select: students.map((name) => ({ name })) },
      학년: { multi_select: grades.map((name) => ({ name })) },
      단원: unit ? rt(unit) : { rich_text: [] },
      숙련도: rt(mastery),
    },
  };
}

// 가짜 인벤토리 페이지 생성
function makeInvPage(child, fields) {
  return {
    id: `inv-${child}`,
    properties: {
      이름: titleProp(child),
      학습설정: rt(...fields.학습설정),
      월드기록: rt(...fields.월드기록),
      런너기록: rt(...fields.런너기록),
    },
  };
}

// 실제 앱 learning-log.js를 vm 샌드박스에 적재
function loadAppDecode() {
  const filePath = path.resolve(__dirname, '../kids/core/learning-log.js');
  const code = fs.readFileSync(filePath, 'utf8');
  const sandbox = {
    window: null,
    localStorage: { getItem: () => null, setItem: () => {} },
    console,
    setTimeout,
    Date,
    Math,
    JSON,
  };
  sandbox.window = sandbox;
  vm.runInNewContext(code, sandbox, { filename: filePath });
  return sandbox.LearningLog.decode;
}

test('1. parseArgs: 기본값, 옵션 파싱, 잘못된 입력 오류', () => {
  const def = parseArgs([], '2026-11-22');
  assert.equal(def.until, '2026-11-22');
  assert.equal(def.days, 30);
  assert.match(def.since, /^\d{4}-\d{2}-\d{2}$/);
  assert.equal(def.fast, false);
  assert.equal(def.save, false);
  assert.equal(def.top, 10);

  const opts = parseArgs(
    ['--since', '2026-11-01', '--until', '2026-11-20', '--child', CHILDREN[0], '--fast', '--save', '--top', '5'],
    '2026-11-22',
  );
  assert.equal(opts.since, '2026-11-01');
  assert.equal(opts.until, '2026-11-20');
  assert.deepEqual(opts.children, [CHILDREN[0]]);
  assert.equal(opts.fast, true);
  assert.equal(opts.save, true);
  assert.equal(opts.top, 5);

  assert.throws(() => parseArgs(['--since', '2026-13-40'], '2026-11-22'));
  assert.throws(() => parseArgs(['--child', '없는아이'], '2026-11-22'));
});

test('2. splitLogRows: 측정/일지 분류, 관리자 제외, KST 기간 필터', () => {
  const actJson = JSON.stringify({ v: 3, id: 'u1', kind: 'quiz', ranges: [[1000, 61000]] });
  const pages = [
    // ID가 학습활동_이면 활동측정이 비어도 측정 행
    makeLogPage({ id: 'a1', logId: '학습활동_1', student: CHILDREN[0], subject: '국어', enter: '2026-11-20T00:10:00' }),
    // 활동측정 칸이 채워진 측정 행
    makeLogPage({ id: 'a2', logId: '국어_1', student: CHILDREN[0], subject: '국어', enter: '2026-11-20T10:00:00', act: actJson }),
    // 일지 행
    makeLogPage({ id: 'd1', logId: '수학_1', student: CHILDREN[1], subject: '수학(연산)', enter: '2026-11-20T23:50:00' }),
    // 관리자 행 제외
    makeLogPage({ id: 'adm', logId: '국어_adm', student: '부모관리자', subject: '국어', enter: '2026-11-20T12:00:00' }),
    // KST 기준 기간 밖 행 제외 (하루 앞뒤 여유분)
    makeLogPage({ id: 'out1', logId: '학습활동_0', student: CHILDREN[0], subject: '국어', enter: '2026-11-18T23:59:00' }),
    makeLogPage({ id: 'out2', logId: '국어_2', student: CHILDREN[0], subject: '국어', enter: '2026-11-22T00:01:00' }),
  ];

  assert.equal(kstDate(kstMs('2026-11-20T00:30:00')), '2026-11-20');
  assert.equal(subjectGroup('국어(미니독해_01)'), '국어');

  const res = splitLogRows(pages, '2026-11-19', '2026-11-21');
  assert.equal(res.activity.length, 2);
  assert.equal(res.daily.length, 1);
  assert.equal(res.daily[0].id, 'd1');
});

test('3. usageSummary: 전체·과목별 측정 시간, 공부한 날, 0분 과목', () => {
  const t0 = kstMs('2026-11-20T10:00:00');
  const t1 = kstMs('2026-11-21T10:00:00');
  const actKor = JSON.stringify({
    v: 3,
    id: 'k1',
    kind: 'quiz',
    ranges: [[t0, t0 + 90000], [t0 + 90000, t0 + 180000]],
  });
  // 국어와 일부 겹치는 수학 구간
  const actMath = JSON.stringify({
    v: 3,
    id: 'm1',
    kind: 'quiz',
    ranges: [[t0 + 60000, t0 + 150000], [t1, t1 + 60000]],
  });

  const activityPages = [
    makeLogPage({
      id: 'p1',
      logId: '학습활동_k',
      student: CHILDREN[0],
      subject: '국어(독해)',
      enter: '2026-11-20T09:59:00',
      exit: '2026-11-20T10:10:00',
      act: actKor,
    }),
    makeLogPage({
      id: 'p2',
      logId: '학습활동_m',
      student: CHILDREN[0],
      subject: '수학(연산)',
      enter: '2026-11-20T09:59:00',
      exit: '2026-11-21T10:05:00',
      act: actMath,
    }),
  ];

  const dates = ['2026-11-20', '2026-11-21'];
  const summary = usageSummary(activityPages, CHILDREN, dates, measuredMinutes);
  const c1 = summary[CHILDREN[0]];
  const c2 = summary[CHILDREN[1]];

  assert.equal(c1.days, 2);
  assert.equal(c1.totalMin, 4);
  assert.equal(c1.subjects['국어'].min, 3);
  assert.equal(c1.subjects['수학'].min, 2); // 날짜마다 분 단위로 버림: 20일 90초 → 1분, 21일 60초 → 1분
  assert.equal(c1.subjects['국어'].rows, 1);
  assert.ok(c1.zeroSubjects.includes('사회'));
  assert.ok(c1.zeroSubjects.includes('과학'));
  // 민서는 사회·과학을 보관함에 두므로 0분 과목에서 제외
  assert.equal(c2.days, 0);
  assert.deepEqual(c2.zeroSubjects, SUBJECTS[CHILDREN[1]]);
});

test('4. decodeItems·mergeItemRecords·itemSummary: 앱 대조 및 합산', () => {
  const appDecode = loadAppDecode();
  const samples = [
    '',
    '   ',
    '{broken',
    '[]',
    '{"v":2,"i":{}}',
    '{"v":1,"i":"bad"}',
    '{"v":1,"i":{"v:w1":[2,1,1,"오답"]},"b":[1]}',
  ];
  for (const s of samples) {
    // 앱 decode는 vm 샌드박스 객체라 원형이 달라 JSON 왕복으로 비교한다
    assert.deepEqual(JSON.parse(JSON.stringify(decodeItems(s))), JSON.parse(JSON.stringify(appDecode(s))));
  }

  const dailyPages = [
    makeLogPage({
      id: 'd1',
      logId: '국어_1',
      student: CHILDREN[0],
      subject: '국어(어휘)',
      enter: '2026-11-19T15:00:00',
      items: JSON.stringify({ v: 1, i: { 'v:w1': [2, 1, 1, '오답A'], 'c:p1': [1, 0, 0] } }),
    }),
    makeLogPage({
      id: 'd2',
      logId: '국어_2',
      student: CHILDREN[0],
      subject: '국어(독해)',
      enter: '2026-11-20T15:00:00',
      items: JSON.stringify({ v: 1, i: { 'v:w1': [1, 1, 0, '오답B|오답C'], 'r:u1 #1': [1, 0, 1] } }),
    }),
    makeLogPage({
      id: 'd3',
      logId: '국어_3',
      student: CHILDREN[0],
      subject: '국어',
      enter: '2026-11-20T16:00:00',
      items: '{broken_json',
    }),
  ];

  const { merged, broken } = mergeItemRecords(dailyPages, decodeItems);
  assert.equal(broken, 1);
  assert.deepEqual(merged[CHILDREN[0]]['국어']['v:w1'], [3, 2, 1, ['오답B', '오답C']]);

  const sum = itemSummary(merged);
  const kor = sum[CHILDREN[0]]['국어'];
  assert.equal(kor.items, 3);
  assert.equal(kor.tries, 5);
  assert.equal(kor.wrong, 2);
  assert.equal(kor.hints, 2);
  assert.ok(Math.abs(kor.firstTryRate - 0.6) < 1e-9);
  assert.ok(Math.abs(kor.hintRate - 0.4) < 1e-9);
  assert.equal(kor.prefixes.v, 1);
  assert.equal(kor.prefixes.c, 1);
  assert.equal(kor.prefixes.r, 1);
});

test('5. stuckItems·mathTypeTable: 정렬, Top N, g: 유형별 정답률', () => {
  const merged = {
    [CHILDREN[0]]: {
      수학: {
        'g:add-2x2': [4, 1, 0, ['12']],
        'g:mul-3x1': [3, 2, 1, ['99']],
        's:book-1': [5, 2, 0, ['A']],
        's:easy-1': [1, 0, 0, []],
      },
    },
  };

  const stuck = stuckItems(merged, 2);
  const list = stuck[CHILDREN[0]]['수학'];
  assert.equal(list.length, 2);
  // 틀림 수 2 동률이면 틀림 비율(2/3 > 2/5) 우선
  assert.equal(list[0].key, 'g:mul-3x1');
  assert.equal(list[1].key, 's:book-1');
  assert.ok(!list.some((x) => x.key === 's:easy-1'));

  const table = mathTypeTable(merged)[CHILDREN[0]];
  assert.equal(table.length, 2);
  const mul = table.find((r) => r.type === 'mul-3x1');
  assert.equal(mul.tries, 3);
  assert.equal(mul.wrong, 2);
  assert.ok(Math.abs(mul.rate - 1 / 3) < 1e-9);
});

test('6. masterySummary: 은·금·녹슨 왕관, 기간 필터, 공통 묶음', () => {
  const today = '2026-11-22';
  const vocaPages = [
    // 민수 단독: 은메달(6), 최근 학습
    makeVocaPage({ id: 'v1', word: '단어1', subjects: ['국어'], students: [CHILDREN[0]], mastery: '6|2026-11-10|2026-11-20' }),
    // 민수 단독: 금메달(9) + 오래돼 녹슨 왕관
    makeVocaPage({ id: 'v2', word: '단어2', subjects: ['국어'], students: [CHILDREN[0]], mastery: '9|2026-10-01|2026-11-05' }),
    // 공통 행: 공통 묶음으로만 집계
    makeVocaPage({ id: 'v3', word: '단어3', subjects: ['영어'], students: ['공통'], mastery: '6|2026-11-15|2026-11-19' }),
    // 두 아이 모두 지정: 공통 묶음으로만 집계
    makeVocaPage({ id: 'v4', word: '단어4', subjects: ['영어'], students: CHILDREN, mastery: '3||2026-11-18' }),
    // 기간 밖 lastReviewed 제외
    makeVocaPage({ id: 'v5', word: '단어5', subjects: ['국어'], students: [CHILDREN[1]], mastery: '9|2026-09-01|2026-10-01' }),
  ];

  const res = masterySummary(vocaPages, '2026-11-01', '2026-11-22', today, QM);
  assert.equal(res[CHILDREN[0]]['국어'].n, 2);
  assert.equal(res[CHILDREN[0]]['국어'].silver, 2);
  assert.equal(res[CHILDREN[0]]['국어'].gold, 1);
  assert.equal(res[CHILDREN[0]]['국어'].rusty, 1);
  assert.equal(res['공통']['영어'].n, 2);
  assert.equal(res[CHILDREN[0]]['영어'], undefined);
  assert.equal(res[CHILDREN[1]]?.['국어'], undefined); // 기간 밖 행뿐이라 민서 묶음 자체가 없다
});

test('7. fieldUsage: UTF-16 길이·조각 수, 60% 경고, 최장 문항기록', () => {
  const invPages = [
    makeInvPage(CHILDREN[0], {
      학습설정: ['a'.repeat(800), 'b'.repeat(500)],
      월드기록: ['w'.repeat(900)],
      런너기록: ['r'.repeat(1200)],
    }),
  ];
  const dailyPages = [
    makeLogPage({ id: 'd1', logId: '국어_1', student: CHILDREN[0], subject: '국어', enter: '2026-11-20T10:00:00', items: ['x'.repeat(1900), 'y'.repeat(100)] }),
    makeLogPage({ id: 'd2', logId: '수학_1', student: CHILDREN[0], subject: '수학', enter: '2026-11-20T11:00:00', items: 'z'.repeat(300) }),
  ];

  const fu = fieldUsage(invPages, dailyPages);
  const c1 = fu.inventory[CHILDREN[0]];
  assert.equal(c1.학습설정.len, 1300);
  assert.equal(c1.학습설정.chunks, 2);
  assert.equal(c1.학습설정.limit, 2000);
  assert.equal(c1.학습설정.warn, true);
  assert.equal(c1.월드기록.limit, 1800);
  assert.equal(c1.월드기록.warn, false);
  assert.equal(c1.런너기록.warn, true);
  assert.equal(fu.longestItemLog.len, 2000);
  assert.equal(fu.longestItemLog.chunks, 2);
});

test('8. renderMarkdown: 섹션 머리 포함 및 원문 미노출 확인', () => {
  const md = renderMarkdown({
    since: '2026-11-01',
    until: '2026-11-22',
    children: CHILDREN,
    adminSkipped: 1,
    usage: {
      [CHILDREN[0]]: { days: 1, totalMin: 10, perDay: 10, weekday: {}, subjects: { 국어: { min: 10, rows: 1 } }, zeroSubjects: ['수학'] },
      [CHILDREN[1]]: { days: 0, totalMin: 0, perDay: 0, weekday: {}, subjects: {}, zeroSubjects: SUBJECTS[CHILDREN[1]] },
    },
    items: {},
    stuck: {},
    mathTypes: {},
    mastery: null,
    fields: { inventory: {}, longestItemLog: { len: 0, chunks: 0 } },
    errors: [],
  });

  for (const heading of ['사용 시간', '문항 기록', '막힌 문항', '저장 칸 점유율']) {
    assert.ok(md.includes(heading), `누락된 섹션: ${heading}`);
  }
  assert.ok(!md.includes('문항 본문'));
  assert.ok(!md.includes('오답리포트'));
});

test('9. 출력부(study_usage_report_render.mjs)의 아이 목록이 본 파일과 같다', async () => {
  const render = await import('../scripts/study_usage_report_render.mjs');
  assert.deepEqual(render.CHILDREN, CHILDREN);
});

test('10. 실제 실행에서 고친 것: 한 번도 안 틀린 문항은 막힌 문항이 아니고, 오답은 「」로 묶고, 문항 없는 과목은 표에서 뺀다', () => {
  const merged = { [CHILDREN[0]]: { 영어: { 'v:a': [2, 0, 0, []], 'v:b': [1, 1, 0, ['일찍, 이른', '내일']] }, 사회: {} } };
  const stuck = stuckItems(merged, 10);
  assert.deepEqual(stuck[CHILDREN[0]]['영어'].map((x) => x.key), ['v:b']);
  const md = renderMarkdown({
    meta: { since: '2026-11-01', until: '2026-11-23' }, items: itemSummary(merged), stuck, usage: {}, math: {}, mastery: {}, fields: {}, errors: {},
  });
  assert.match(md, /「일찍, 이른」 「내일」/);
  assert.doesNotMatch(md, /\| 사회 \| 0 \|/);
});

test('11. 막힌 문항 이름: 하이픈 있는 노션 page.id와 하이픈 없는 문항키를 맞추고, c: 키는 받아 온 제목, 실패하면 키 그대로', async () => {
  const stuck = { [CHILDREN[0]]: { 영어: [{ key: 'v:3fea27115b68817f8f6dd9a9d65fe042' }], 과학: [{ key: 'c:aaaa' }, { key: 'c:bbbb' }] } };
  const voca = [{ id: '3fea2711-5b68-817f-8f6d-d9a9d65fe042', properties: { 단어: { title: [{ plain_text: 'kitchen' }] } } }];
  const getPage = async (id) => {
    if (id === 'aaaa') return { properties: { 제목: { title: [{ plain_text: '[실험] 증발' }] } } };
    throw new Error('없음');
  };
  const names = await resolveKeyNames(stuck, voca, false, getPage);
  assert.equal(names['v:3fea27115b68817f8f6dd9a9d65fe042'], 'kitchen');
  assert.equal(names['c:aaaa'], '[실험] 증발');
  assert.equal(names['c:bbbb'], undefined);
  const fastNames = await resolveKeyNames(stuck, voca, true, getPage);
  assert.equal(fastNames['v:3fea27115b68817f8f6dd9a9d65fe042'], undefined, '--fast면 어휘 이름 없이 키 그대로');
});

test('12. splitUnits·unitStudySummary: v:↔VOCA 연결, | 다중 단원, 쉼표 미분할, 숙련도 분포·받아쓰기 단계 분리', () => {
  assert.deepEqual(splitUnits('Lesson 10 | Lesson 11'), ['Lesson 10', 'Lesson 11']);
  assert.deepEqual(splitUnits('3단원, 4단원 묶음'), ['3단원, 4단원 묶음']);
  assert.deepEqual(splitUnits('1단원 | 1단원'), ['1단원']);
  assert.deepEqual(splitUnits(''), ['(단원 미지정)']);

  const vocaPages = [
    // 민수 영어: Lesson 10 (숙련도 0, 2) + 다중 단원 'Lesson 10 | Lesson 11' (숙련도 4) + Lesson 11 (숙련도 7, 9)
    makeVocaPage({ id: 'aaaa1111-0000-0000-0000-000000000001', word: 'apple', subjects: ['영어'], students: [CHILDREN[0]], grades: ['5-2'], unit: 'Lesson 10', mastery: '' }),
    makeVocaPage({ id: 'aaaa1111-0000-0000-0000-000000000002', word: 'banana', subjects: ['영어'], students: [CHILDREN[0]], grades: ['5-2'], unit: 'Lesson 10', mastery: '2||2026-12-10' }),
    makeVocaPage({ id: 'aaaa1111-0000-0000-0000-000000000003', word: 'both', subjects: ['영어'], students: [CHILDREN[0]], grades: ['5-2'], unit: 'Lesson 10 | Lesson 11', mastery: '4||2026-12-12' }),
    makeVocaPage({ id: 'aaaa1111-0000-0000-0000-000000000004', word: 'cherry', subjects: ['영어'], students: [CHILDREN[0]], grades: ['5-2'], unit: 'Lesson 11', mastery: '7|2026-12-01|2026-12-05' }),
    makeVocaPage({ id: 'aaaa1111-0000-0000-0000-000000000005', word: 'date', subjects: ['영어'], students: [CHILDREN[0]], grades: ['5-2'], unit: 'Lesson 11', mastery: '9|2026-11-20|2026-11-25' }),
    // 민수 국어: 단원명에 쉼표 포함 (쪼개면 안 됨)
    makeVocaPage({ id: 'bbbb1111-0000-0000-0000-000000000001', word: '낱말', subjects: ['국어'], students: [CHILDREN[0]], grades: ['5-2'], unit: '1단원, 2단원 정리', mastery: '6|2026-12-01|2026-12-02' }),
    // 민서 받아쓰기: 과목에 국어+받아쓰기가 함께 있어도 받아쓰기 통과 단계(0~3)로만 집계
    makeVocaPage({ id: 'cccc1111-0000-0000-0000-000000000001', word: '받아쓰기 문장1', subjects: ['국어', '받아쓰기'], students: [CHILDREN[1]], grades: ['1-2'], unit: '3회', mastery: '0||' }),
    makeVocaPage({ id: 'cccc1111-0000-0000-0000-000000000002', word: '받아쓰기 문장2', subjects: ['받아쓰기'], students: [CHILDREN[1]], grades: ['1-2'], unit: '3회', mastery: '2|2026-12-15|2026-12-16' }),
    makeVocaPage({ id: 'cccc1111-0000-0000-0000-000000000003', word: '받아쓰기 문장3', subjects: ['받아쓰기'], students: [CHILDREN[1]], grades: ['1-2'], unit: '3회', mastery: '3|2026-12-17|2026-12-18' }),
  ];

  const dailyPages = [
    makeLogPage({
      id: 'd1', logId: '영어_1', student: CHILDREN[0], subject: '영어(5분퀘스트)', enter: '2026-12-11T15:00:00',
      items: JSON.stringify({ v: 1, i: { 'v:aaaa1111000000000000000000000002': [2, 1, 0], 'v:aaaa1111000000000000000000000003': [1, 0, 0], 'g:ignored': [3, 1, 0] } }),
    }),
    makeLogPage({
      id: 'd2', logId: '영어_2', student: CHILDREN[0], subject: '영어(5분퀘스트)', enter: '2026-12-14T16:00:00',
      items: JSON.stringify({ v: 1, i: { 'v:aaaa1111000000000000000000000003': [2, 1, 0] } }),
    }),
    makeLogPage({
      id: 'd3', logId: '국어_1', student: CHILDREN[1], subject: '국어(받아쓰기_3회)', enter: '2026-12-18T17:00:00',
      items: JSON.stringify({ v: 1, i: { 'v:cccc1111000000000000000000000002': [1, 0, 0], 'v:cccc1111000000000000000000000003': [2, 1, 0] } }),
    }),
  ];

  const res = unitStudySummary(dailyPages, vocaPages, CHILDREN, decodeItems, QM);

  // 민수 영어 Lesson 10: 등록 3(apple, banana, both), 푼 2(banana, both), 시도 5, 틀림 2 → 첫 시도 정답률 60%, 공부일 2일(11일·14일)
  const eng = res[CHILDREN[0]]['영어'];
  assert.equal(eng.length, 2);
  const l10 = eng.find((r) => r.unit === 'Lesson 10');
  const l11 = eng.find((r) => r.unit === 'Lesson 11');
  assert.equal(l10.label, '5-2 · Lesson 10');
  assert.equal(l10.registered, 3);
  assert.equal(l10.solved, 2);
  assert.equal(l10.tries, 5);
  assert.ok(Math.abs(l10.firstTryRate - 0.6) < 1e-9);
  assert.equal(l10.studyDays, 2);
  assert.deepEqual(l10.dist, { b0: 1, b1_2: 1, b3_5: 1, b6_8: 0, b9: 0 });
  assert.equal(l10.lastDay, '2026-12-14');

  // 민수 영어 Lesson 11: 등록 3(both, cherry, date), 푼 1(both), 시도 3, 틀림 1, 공부일 2일
  assert.equal(l11.registered, 3);
  assert.equal(l11.solved, 1);
  assert.equal(l11.tries, 3);
  assert.deepEqual(l11.dist, { b0: 0, b1_2: 0, b3_5: 1, b6_8: 1, b9: 1 });
  assert.equal(l11.lastDay, '2026-12-14');

  // 쉼표 단원 미분할 + 기간 내 풀이 없어도 VOCA lastReviewed 반영
  const kor = res[CHILDREN[0]]['국어'];
  assert.equal(kor.length, 1);
  assert.equal(kor[0].unit, '1단원, 2단원 정리');
  assert.equal(kor[0].solved, 0);
  assert.equal(kor[0].tries, 0);
  assert.equal(kor[0].lastDay, '2026-12-02');

  // 민서 받아쓰기: 국어에 섞이지 않고 받아쓰기 통과 단계(0~3)로 집계
  assert.equal(res[CHILDREN[1]]['국어'], undefined);
  const dict = res[CHILDREN[1]]['받아쓰기'];
  assert.equal(dict.length, 1);
  assert.equal(dict[0].dictation, true);
  assert.equal(dict[0].registered, 3);
  assert.equal(dict[0].solved, 2);
  assert.equal(dict[0].tries, 3);
  assert.equal(dict[0].studyDays, 1);
  assert.deepEqual(dict[0].dist, { s0: 1, s1: 0, s2: 1, s3: 1 });
  assert.equal(dict[0].lastDay, '2026-12-18');

  // 마크다운 출력 검증 (일반 분포 열 vs 받아쓰기 통과 단계 열 + 시도 0이면 '-')
  const md = renderMarkdown({
    meta: { since: '2026-12-01', until: '2026-12-20' },
    unitStudy: res,
    errors: {},
  });
  assert.ok(md.includes('## 단원별 공부량'));
  assert.ok(md.includes('숙련도 분포(0 / 1~2 / 3~5 / 6~8 / 9)'));
  assert.ok(md.includes('| 5-2 · Lesson 10 | 3 | 2 | 5 | 60% | 2 | 1 / 1 / 1 / 0 / 0 | 2026-12-14 |'));
  assert.ok(md.includes('| 5-2 · 1단원, 2단원 정리 | 1 | 0 | 0 | - | 0 | 0 / 0 / 0 / 1 / 0 | 2026-12-02 |'));
  assert.ok(md.includes('통과 단계 분포(0 / 1 / 2 / 3)'));
  assert.ok(md.includes('| 1-2 · 3회 | 3 | 2 | 3 | 66.7% | 1 | 1 / 0 / 1 / 1 | 2026-12-18 |'));
  assert.ok(md.includes('받아쓰기 숙련도는 통과 단계'));

  // --fast 생략 표시
  const mdFast = renderMarkdown({ meta: { since: '2026-12-01', until: '2026-12-20', fast: true }, errors: {} });
  assert.match(mdFast, /## 단원별 공부량\n`--fast` 옵션으로 생략됨/);
});

test('13. 단원별 공부량: 센터 겹침 없음, 쉬는 단원은 한 줄, 지정되지 않은 낱말 알림, --child 전용 판정', () => {
  const [a, b] = CHILDREN;
  const voca = (n, extra) => makeVocaPage({ id: `dddd1111-0000-0000-0000-00000000000${n}`, word: `w${n}`, grades: ['5-2'], subjects: ['영어'], students: [a], ...extra });
  const vocaPages = [
    voca(1, { subjects: ['국어', '센터'], unit: '[센터 5-2] 40번 - 감자' }),
    voca(2, { unit: 'L11' }),
    voca(3, { unit: 'L7', mastery: '4||2026-10-01' }),
    voca(4, { students: [a, b], unit: 'L12', mastery: '2||2026-12-10' }),
    voca(5, { subjects: ['수학'], unit: '1. 분수' }),
  ];
  const key = (n) => `v:dddd111100000000000000000000000${n}`;
  const dailyPages = [
    makeLogPage({ id: 'x1', logId: '1', student: a, subject: '영어', enter: '2026-12-05T15:00:00', items: JSON.stringify({ v: 1, i: { [key(1)]: [2, 1, 0], [key(2)]: [3, 1, 0] } }) }),
    makeLogPage({ id: 'x2', logId: '2', student: b, subject: '영어', enter: '2026-12-06T15:00:00', items: JSON.stringify({ v: 1, i: { [key(2)]: [4, 2, 0], 'v:eeee1111000000000000000000000009': [1, 0, 0] } }) }),
  ];
  const res = unitStudySummary(dailyPages, vocaPages);
  assert.equal(res[a]['국어'], undefined, '센터 낱말은 국어 표에 겹치지 않는다');
  assert.equal(res[a]['센터'][0].tries, 2);
  assert.equal(res[a]['영어'].find((r) => r.unit === 'L11').tries, 3, '다른 아이 풀이는 섞이지 않는다');

  const only = unitStudySummary(dailyPages, vocaPages, [a]);
  assert.equal(only[a]['영어'].find((r) => r.unit === 'L12').lastDay, '', '함께 쓰는 낱말의 복습 날짜는 한 아이 것으로 치지 않는다');
  assert.deepEqual(only[a], res[a]);

  const extra = unassignedStudy(dailyPages, vocaPages);
  assert.deepEqual(extra[a], { tries: 0, units: [] });
  assert.deepEqual(extra[b], { tries: 5, units: [[`${a} 영어 L11`, 4], ['지워진 낱말', 1]] });

  const md = renderMarkdown({ meta: { since: '2026-12-01', until: '2026-12-20' }, unitStudy: res, unassigned: extra, errors: {} });
  assert.ok(md.includes('| 5-2 · L11 | 1 | 1 | 3 |'));
  assert.ok(!md.includes('| 5-2 · L7 |'));
  assert.ok(md.includes('- 기간 안에 낱말 기록이 없는 단원 2개: 5-2 · L7, 5-2 · L12'));
  assert.match(md, /#### 수학\n- 기간 안에 낱말 기록이 없는 단원 1개: 5-2 · 1\. 분수/);
  assert.ok(md.includes(`⚠️ 표에 넣지 않은 풀이 5번 (${b}에게 지정되지 않은 낱말): ${a} 영어 L11 4번, 지워진 낱말 1번`));
});
