// 학습 능력치 계산 부품(kids/core/learning-stats.js): 레벨 비율, 민서 축, 숙련도, 한국 날짜 연속 학습일, 이어 읽기
process.env.TZ = 'Asia/Seoul';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const LS = require('../kids/core/learning-stats.js');
const QuestMastery = require('../kids/subjects/quest/quest-mastery.js');

const num = n => ({ type: 'number', number: n });
const text = s => ({ type: 'rich_text', rich_text: s ? [{ plain_text: s }] : [] });
const sel = s => ({ type: 'select', select: s ? { name: s } : null });
const multi = arr => ({ type: 'multi_select', multi_select: arr.map(name => ({ name })) });

function inventory(levels, setting) {
  const props = {};
  for (const [k, v] of Object.entries(levels)) props[`${k} 레벨`] = num(v);
  if (setting !== undefined) props['학습설정'] = text(setting);
  return props;
}
function log(child, subject, entered) {
  return { created_time: entered, properties: { 학생: sel(child), 과목: text(subject), 입장: { type: 'date', date: { start: entered } } } };
}
function voca(word, subjects, students, mastery, achieved = false) {
  return { last_edited_time: '2026-11-27T10:00:00.000Z', properties: {
    단어: { type: 'title', title: [{ plain_text: word }] }, 과목: multi(subjects), 학생: multi(students),
    숙련도: text(mastery), 달성: { type: 'checkbox', checkbox: achieved },
  } };
}
const NOW = new Date('2026-12-02T15:00:00+09:00');

test('민수 그래프: 레벨 과목 다섯 개, 자기 최고 레벨 = 100', () => {
  const r = LS.buildRadar(inventory({ 국어: 12, 수학: 21, 사회: 4, 과학: 3, 영어: 32 }), [], '민수', { now: NOW });
  assert.deepEqual(r.labels, ['국어', '수학', '사회', '과학', '영어']);
  assert.deepEqual(r.scores, [38, 66, 13, 9, 100]);
});

test('민서 그래프: 국어·수학·영어·하루(통합)·착한 습관 순서, 레벨 축끼리만 비교', () => {
  const props = inventory({ 국어: 9, 수학: 16, 영어: 9, 사회: 40 }, JSON.stringify({ piggyBank: { coins: 5 } }));
  const logs = [log('민서', '하루', '2026-12-01T23:00:00.000Z'), log('민서', '데일리 루틴', '2026-11-20T01:00:00.000Z')];
  const r = LS.buildRadar(props, logs, '민서', { now: NOW });
  assert.deepEqual(r.labels, ['국어', '수학', '영어', '하루(통합)', '착한 습관']);
  // 사회 레벨 40은 민서 그래프에 없으므로 최고 레벨 계산에 끼지 않는다
  // 하루: 60 + 오늘(12/2 08:00 KST) 20 + 기록 2건×5 = 90, 습관: 50 + 5/20×50 = 63
  assert.deepEqual(r.scores, [56, 100, 56, 90, 63]);
});

test('하루 일지는 과목 이름이 정확히 같을 때만 센다', () => {
  const logs = [log('민서', '하루살이 퀴즈', '2026-12-02T01:00:00.000Z'), log('민수', '하루', '2026-12-02T01:00:00.000Z')];
  const r = LS.buildRadar(inventory({ 국어: 1 }), logs, '민서', { now: NOW });
  assert.equal(r.scores[3], 60);
  assert.equal(LS.buildRadar(inventory({ 국어: 1 }), [], '민서', { now: NOW, haruDoneLocal: true }).scores[3], 80);
});

test('레벨이 하나도 없으면 레벨 축은 0 (가짜 점수 없음)', () => {
  assert.deepEqual(LS.buildRadar({}, [], '민수', { now: NOW }).scores, [0, 0, 0, 0, 0]);
});

test('숙련도 단계 해석은 quest-mastery.js와 같다', () => {
  assert.equal(LS.MASTERY_MAX, QuestMastery.GOLD);
  for (const t of ['', '1||2026-11-27', '6|2026-11-27|2026-11-27', '9|2026-11-20|2026-11-21', '12||', 'x|y', '-3||']) {
    assert.equal(LS.masteryCount(t, false), QuestMastery.parseMastery(t).c, t);
  }
  assert.equal(LS.masteryCount('', true), LS.MASTERY_MAX, '달성 체크는 금메달');
});

test('어휘 숙련도: 연습한 낱말 평균, 받아쓰기·센터는 국어로 묶고 부분 일치는 안 함', () => {
  const list = [
    voca('a', ['영어'], ['민수'], '6|2026-11-27|2026-11-27'),
    voca('b', ['영어'], ['민수'], '3||2026-11-27'),
    voca('c', ['영어'], ['민수'], ''),
    voca('d', ['센터'], ['민수'], '9||', false),
    voca('e', ['국어', '센터'], ['민수'], '', true),
    voca('f', ['미술'], ['민수'], '9||'),
    voca('g', ['받아쓰기'], ['민서'], '3||'),
    voca('h', ['수학'], ['민수', '민서'], '6||'),
  ].map(p => LS.parseVocaPage(p));
  const minsu = Object.fromEntries(LS.masterySummary(list, '민수').map(s => [s.subject, s]));
  assert.deepEqual(minsu['영어'], { subject: '영어', percent: 50, touched: 2 });
  assert.deepEqual(minsu['국어'], { subject: '국어', percent: 100, touched: 2 });
  assert.deepEqual(minsu['사회'], { subject: '사회', percent: null, touched: 0 });
  const minseo = LS.masterySummary(list, '민서');
  assert.deepEqual(minseo.map(s => s.subject), ['국어', '수학', '영어']);
  assert.equal(LS.formatMasteryText(minseo), '국어 33%(1개) · 수학 67%(1개) · 영어 없음');
});

test('연속 학습일: 오전 9시 전(UTC 전날) 기록도 한국 날짜로 센다', () => {
  const logs = [
    log('민서', '영어', '2026-12-01T22:50:00.000Z'), // 12/2 07:50
    log('민서', '수학', '2026-11-30T23:30:00.000Z'), // 12/1 08:30
    log('민서', '국어', '2026-11-30T05:00:00.000Z'), // 11/30 14:00
    log('민서', '국어', '2026-11-28T05:00:00.000Z'), // 하루 비어 끊김
    log('민수', '영어', '2026-11-29T05:00:00.000Z'),
  ];
  assert.equal(LS.calcStreak(logs, '민서', NOW), 3);
  assert.equal(LS.calcStreak(logs, '민수', NOW), 0);
  assert.equal(LS.toLocalDate('2026-12-01'), '2026-12-01');
  // 미래 날짜 일지가 섞여도 오늘부터 센다
  assert.equal(LS.calcStreak([...logs, log('민서', '영어', '2026-12-05T05:00:00.000Z')], '민서', NOW), 3);
});

test('최근 일지 조회 조건은 로컬 날짜 기준 31일 전부터', () => {
  const body = LS.recentLogsBody(31, NOW);
  assert.deepEqual(body.filter, { property: '입장', date: { on_or_after: '2026-11-01T00:00:00+09:00' } });
});

test('queryAll: 끝까지 이어 읽고 429는 기다렸다 다시 묻는다', async () => {
  const calls = [];
  let throttled = false;
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    calls.push(body.start_cursor || null);
    if (body.start_cursor === 'p2' && !throttled) { throttled = true; return { status: 429, ok: false }; }
    const page = body.start_cursor === 'p2'
      ? { results: [3], has_more: false }
      : { results: [1, 2], has_more: true, next_cursor: 'p2' };
    return { status: 200, ok: true, json: async () => page };
  };
  const out = await LS.queryAll('https://proxy', 'db', { filter: { x: 1 } }, { fetch, retryMs: 0 });
  assert.deepEqual(out, [1, 2, 3]);
  assert.deepEqual(calls, [null, 'p2', 'p2']);
  await assert.rejects(LS.queryAll('https://proxy', 'db', {}, { fetch: async () => ({ status: 500, ok: false }) }), /500/);
});

test('저금통 코인: 최상위·아이별 형식, 깨진 JSON은 null', () => {
  assert.equal(LS.extractPiggyCoins(text(JSON.stringify({ piggyBank: { coins: 7 } }))), 7);
  assert.equal(LS.extractPiggyCoins(text(JSON.stringify({ piggyBank: { minsu: { coins: 2 } } })), 'minsu'), 2);
  assert.equal(LS.extractPiggyCoins(text('{깨짐')), null);
  assert.equal(LS.extractPiggyCoins(undefined), null);
});

test('dateSlices: 구간이 빈틈·겹침 없이 이어지고 마지막은 끝이 열려 있다', () => {
  const s = LS.dateSlices('2026-11-01', '2026-12-03', 3);
  assert.equal(s[0].on_or_after, '2026-11-01T00:00:00+09:00');
  assert.equal(s[0].before, s[1].on_or_after);
  assert.equal(s[1].before, s[2].on_or_after);
  assert.equal(s[2].before, undefined, '오늘 뒤 기록도 빠지지 않게 끝은 열어 둔다');
  const open = LS.dateSlices('2026-06-01', '2026-12-03', 3, true);
  assert.deepEqual(Object.keys(open[0]), ['before'], '어휘는 시작일 이전 생성분도 첫 구간에');
});

test('loadRecentLogs: 구간마다 기본 조건과 함께 묻고, 중복을 빼 입장 최신순으로 합친다', async () => {
  const bodies = [];
  const page = (id, start) => ({ id, properties: { 입장: { date: { start } } } });
  const answers = [
    [page('a', '2026-11-03T01:00:00.000Z'), page('dup', '2026-11-20T01:00:00.000Z')],
    [page('dup', '2026-11-20T01:00:00.000Z'), page('b', '2026-11-15T01:00:00.000Z')],
    [page('c', '2026-12-01T23:00:00.000Z'), page('dateOnly', '2026-12-02')],
  ];
  const fetch = async (url, init) => {
    const body = JSON.parse(init.body);
    bodies.push(body);
    const i = bodies.length - 1;
    return { status: 200, ok: true, json: async () => ({ results: answers[i], has_more: false }) };
  };
  const out = await LS.loadRecentLogs('https://proxy', 'db', { fetch, now: NOW });
  // 날짜만 있는 12/2는 현지 자정(=12/1 15:00Z)으로 보아 12/2 08:00 KST(c)보다 뒤에 온다
  assert.deepEqual(out.map(p => p.id), ['c', 'dateOnly', 'dup', 'b', 'a']);
  assert.equal(bodies.length, 3);
  assert.deepEqual(bodies[0].filter.and[0], { property: '입장', date: { on_or_after: '2026-11-01T00:00:00+09:00' } });
  assert.deepEqual(bodies[2].filter, { property: '입장', date: { on_or_after: bodies[1].filter.and[1].date.before } });
});

test('loadVoca: 생성일 구간 3개를 동시에 묻는다', async () => {
  const filters = [];
  const fetch = async (url, init) => {
    const id = 'v' + filters.push(JSON.parse(init.body).filter);
    return { status: 200, ok: true, json: async () => ({ results: [{ id }], has_more: false }) };
  };
  const out = await LS.loadVoca('https://proxy', 'db', { fetch, now: NOW });
  assert.equal(out.length, 3);
  assert.deepEqual(Object.keys(filters[0].created_time), ['before']);
  assert.equal(filters[1].and[0].created_time.on_or_after, filters[0].created_time.before);
  assert.equal(filters[2].created_time.on_or_after, filters[1].and[1].created_time.before);
});


test('buildTrafficLights: 미학습 옛 단원(1구간)·빈 학생은 제외하고 3·3·3 단원 단위로 묶는다', () => {
  const pageWithUnit = (word, unit, subjects, students, mastery, achieved = false, edited = '2026-11-27T10:00:00.000Z') => ({
    last_edited_time: edited,
    properties: {
      단어: { type: 'title', title: [{ plain_text: word }] },
      단원: text(unit),
      과목: multi(subjects),
      학생: multi(students),
      숙련도: text(mastery),
      달성: { type: 'checkbox', checkbox: achieved },
    },
  });
  const list = [
    pageWithUnit('Nice to meet you.', '1구간', ['영어'], [], '', false, '2026-07-13T00:00:00.000Z'),
    pageWithUnit('old untouched', '1구간', ['영어'], ['민수'], '', false, '2026-07-13T00:00:00.000Z'),
    pageWithUnit('rusty1', 'L9', ['영어'], ['민수'], '9|2026-10-20|2026-10-28', true, '2026-10-28T00:00:00.000Z'),
    pageWithUnit('silver1', 'L11', ['영어'], ['민수'], '6|2026-11-27|2026-11-27', false, '2026-11-27T00:00:00.000Z'),
    pageWithUnit('sci1', '3. 열과 우리 생활', ['과학'], ['민수'], '3||2026-11-10', false, '2026-11-10T00:00:00.000Z'),
    pageWithUnit('kor1', '1. 작품에 대한 의견을 나누어요', ['국어'], ['민수'], '3||2026-12-02', false, '2026-12-02T00:00:00.000Z'),
    pageWithUnit('minseoEng', 'L2', ['영어'], ['민서'], '6|2026-11-30|2026-11-30', false, '2026-11-30T00:00:00.000Z'),
  ].map(p => LS.parseVocaPage(p));
  const settingProp = text(JSON.stringify({ questSettings: { minsu: { english: 'L11', science: ['3. 열과 우리 생활'] } } }));
  const ms = LS.buildTrafficLights(list, '민수', NOW, { settingProp });
  assert.ok(ms.every(t => !t.subject.includes('1구간')), '옛 미학습 1구간은 제외');
  assert.equal(ms[0].subject, '과학 [3. 열과 우리 생활]');
  assert.equal(ms[0].status, 'red');
  assert.equal(ms[1].subject, '영어 [L9]');
  assert.equal(ms[1].status, 'red');
  assert.ok(ms[1].days.includes('녹슨 왕관'));
  assert.ok(ms.some(t => t.subject === '영어 [L11]' && t.status === 'yellow' && t.days.includes('은메달')));
  assert.ok(ms.some(t => t.subject === '국어 [1. 작품에 대한 의견을 나누어요]' && t.status === 'green'));
  const ds = LS.buildTrafficLights(list, '민서', NOW);
  assert.equal(ds[0].subject, '영어 [L2]');
  assert.equal(ds[0].status, 'yellow');
});

test('calcDailyStudySummary: 오늘 활동측정 합집합 분·과목별 분·골고루 보너스를 계산한다', () => {
  const base = Date.parse('2026-12-02T10:00:00+09:00');
  const actLog = (child, subject, ranges, answers = []) => ({
    properties: {
      학생: sel(child),
      과목: text(subject),
      입장: { type: 'date', date: { start: new Date(base).toISOString() } },
      퇴장: { type: 'date', date: { start: new Date(base + 30 * 60000).toISOString() } },
      활동측정: text(JSON.stringify({
        v: 3, id: '11111111-1111-4111-8111-111111111111', kind: 'quiz',
        ranges, answers,
      })),
    },
  });
  const logs = [
    actLog('민수', '국어', [[base, base + 120000], [base + 120000, base + 240000]]),
    actLog('민수', '국어', [[base + 60000, base + 180000]]),
    actLog('민수', '영어', [[base + 300000, base + 360000]], [
      { id: 'q1', at: base + 310000 }, { id: 'q2', at: base + 320000 },
    ]),
    actLog('민수', '과학', [[base + 400000, base + 520000], [base + 520000, base + 580000]]),
  ];
  const s = LS.calcDailyStudySummary(logs, '민수', NOW);
  assert.equal(s.totalMinutes, 8);
  assert.equal(s.totalAnswers, 2);
  assert.deepEqual(s.qualifiedSubjects, ['국어', '영어', '과학']);
  assert.equal(s.diversityBonusMinutes, 20);
  assert.deepEqual(s.nextTier, { subjects: 4, minutes: 30, remaining: 1 });
  const kor = s.bySubject.find(x => x.subject === '국어');
  const soc = s.bySubject.find(x => x.subject === '사회');
  assert.equal(kor.minutes, 4);
  assert.equal(soc.minutes, 0);
  assert.equal(soc.qualified, false);
});
