// 방학 시간표(노션 「적용 기간」): 기간 판정, 학기·기본 수업 숨김, 섞이는 주, 보상 과목, 공지로 새지 않음. docs/timetable_diary_spec.md §1-3
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read } from './split-rules.mjs';

const BOOST = 'kids/core/timetable-boost.js';
const NOTION = 'kids/core/notion-timetable.js';
const CONTROLLER = 'kids/js/timetable_controller.js';
const plain = v => JSON.parse(JSON.stringify(v));

/** 오늘을 고정한 샌드박스 (now: '2026-12-29' 같은 현지 날짜, 정오) */
function sandbox(now, files, { storage = {}, pages = {} } = {}) {
  const [y, m, d] = now.split('-').map(Number);
  class FixedDate extends Date {
    constructor(...args) { if (args.length) super(...args); else super(y, m - 1, d, 12); }
    static now() { return new Date(y, m - 1, d, 12).getTime(); }
  }
  const store = { ...storage };
  const sb = {
    Date: FixedDate, console: { log() {}, warn() {}, error() {} },
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    fetch: async url => ({ ok: true, json: async () => ({ results: pages[url.match(/databases\/([^/]+)/)[1]] || [], has_more: false }) })
  };
  sb.window = sb;
  vm.createContext(sb);
  for (const file of files) vm.runInContext(read(file), sb, { filename: file });
  return sb;
}

const lesson = (child, dayOfWeek, periodNum, subject, extra = {}) => ({ child, dayOfWeek, periodNum, subject, title: subject, memo: '', validFrom: null, validTo: null, ...extra });
const WINTER = { validFrom: '2026-12-24', validTo: '2027-01-26' };
const marker = child => lesson(child, '', null, '', { title: '겨울방학', ...WINTER });

const MINSU = [
  lesson('민수', '월요일', 1, '도덕'), lesson('민수', '수요일', 1, '사회'), lesson('민수', '금요일', 3, '국어'),
  marker('민수'),
  lesson('민수', '월요일', 0.5, '수학', { title: '수학 숙제', memo: '10:00~11:00', ...WINTER }),
  lesson('민수', '수요일', 8, '센터', WINTER)
];

function grid(now, rows, filter = '민수') {
  const sb = sandbox(now, [BOOST, CONTROLLER]);
  sb.__rows = rows;
  vm.runInContext(`staticTimetableRows = __rows; activeChildFilter = '${filter}';`, sb);
  const map = sb.buildGridMap();
  const cells = Object.fromEntries([...map].map(([key, list]) => [key, [...list].map(r => `${r.child}:${r.title}`)]));
  return { sb, map, cells, periods: plain(sb.getPeriodDefinitions(map)).map(p => p.label) };
}

test('요일이 가리키는 날짜는 오늘부터 6일 뒤까지, 해를 넘겨도 맞다', () => {
  const { TimetableBoost: TB } = sandbox('2026-12-29', [BOOST]); // 화요일
  assert.equal(TB.dateForDay('화요일'), '2026-12-29');
  assert.equal(TB.dateForDay('금요일'), '2027-01-01');
  assert.equal(TB.dateForDay('월요일'), '2027-01-04');
});

test('기간 경계: 시작일·끝날은 방학, 전날·다음 날은 아님, 끝이 비면 하루만', () => {
  const { TimetableBoost: TB } = sandbox('2026-12-29', [BOOST]);
  const on = (row, date) => TB.seasonRows([row], '민수', date).length === 1;
  for (const [date, want] of [['2026-12-23', false], ['2026-12-24', true], ['2027-01-26', true], ['2027-01-27', false]]) {
    assert.equal(on(marker('민수'), date), want, date);
  }
  const oneDay = { ...marker('민수'), validTo: null };
  assert.equal(on(oneDay, '2026-12-24'), true);
  assert.equal(on(oneDay, '2026-12-25'), false);
  assert.equal(on(marker('민서'), '2026-12-29'), false, '다른 아이');
  assert.equal(on(marker(''), '2026-12-29'), true, '아이 칸이 비면 두 아이 모두');
});

test('방학 중 격자: 기본·학기 수업은 사라지고 방학 수업과 쓰는 줄만 남는다', () => {
  const { sb, cells, periods, map } = grid('2026-12-29', MINSU);
  assert.deepEqual(cells, { '월요일:0.5': ['민수:수학 숙제'], '수요일:8': ['민수:센터'] });
  assert.equal(map.season, true);
  assert.equal(periods.length, 2);
  const after = plain(sb.getPeriodDefinitions(map)).find(p => p.num === 8);
  assert.equal(after.timeRange, '', '방학 줄에 학기 시각을 붙이지 않음');
});

test('방학이 아니면 방학 행은 안 보이고 1~6교시 줄이 그대로 있다', () => {
  for (const now of ['2026-12-14', '2027-01-27']) {
    const { cells, periods, map } = grid(now, MINSU);
    assert.equal(map.season, false, now);
    assert.deepEqual(cells['월요일:1'], ['민수:도덕']);
    assert.equal(cells['월요일:0.5'], undefined);
    assert.ok(['1교시', '6교시'].every(label => periods.includes(label)));
  }
});

test('개학하는 주: 월·화 칸은 방학, 개학일 수요일 칸부터 학기 (칸마다 날짜와 방학/학기 표시)', () => {
  const { sb, cells } = grid('2027-01-25', MINSU);
  assert.deepEqual(cells['월요일:0.5'], ['민수:수학 숙제']);
  assert.equal(cells['월요일:1'], undefined);
  assert.deepEqual(cells['수요일:1'], ['민수:사회']);
  assert.equal(sb.getSeasonDayLabel('화요일'), '1/26 방학');
  assert.equal(sb.getSeasonDayLabel('수요일'), '1/27 학기');
  assert.equal(sb.getSeasonSummary(), '민수 겨울방학 시간표 (12/24~1/26)');
});

test('두 아이의 기간이 다르면 방학인 아이만 바뀐다', () => {
  const { sb, cells } = grid('2026-12-29', [...MINSU, lesson('민서', '월요일', 1, '난타')], 'all');
  assert.deepEqual(cells['월요일:1'], ['민서:난타']);
  assert.deepEqual(cells['월요일:0.5'], ['민수:수학 숙제']);
  assert.equal(sb.getSeasonDayLabel('월요일'), '1/4 민수 방학');
});

test('덜 적은 방학 행도 사라지지 않는다: 교시 없음·요일 없음(매일)·같은 칸 2개·표시행만', () => {
  const { cells } = grid('2026-12-29', [
    lesson('민수', '월요일', null, '체육', { title: '축구', ...WINTER }),
    lesson('민수', '', 0.5, '국어', { title: '아침 책 읽기', ...WINTER }),
    lesson('민수', '화요일', 0.5, '센터', WINTER)
  ]);
  assert.deepEqual(cells['월요일:24'], ['민수:축구']);
  assert.deepEqual(cells['금요일:0.5'], ['민수:아침 책 읽기']);
  assert.deepEqual(cells['화요일:0.5'], ['민수:아침 책 읽기', '민수:센터']);
  assert.deepEqual(grid('2026-12-29', [marker('민수')]).cells, {}, '표시행만 있으면 빈 격자(학기로 되돌리지 않음)');
});

test('아이 칸이 빈 학기 수업도 방학 칸에는 안 섞인다', () => {
  const { cells } = grid('2026-12-29', [marker(''), lesson('', '월요일', 1, '체육')], 'all');
  assert.deepEqual(cells, {});
});

test('방학 수업의 짧은 메모는 바로, 긴 메모는 ✉️로 보인다', () => {
  const { sb, map } = grid('2026-12-29', MINSU);
  assert.match(sb.renderLessonCell(map.get('월요일:0.5')), /lesson-time-note">10:00~11:00</);
  const long = { ...map.get('월요일:0.5')[0], memo: '준비물을 잊지 말고 가방에 넣어 두기' };
  assert.doesNotMatch(sb.renderLessonCell([long]), /lesson-time-note/);
  assert.match(sb.renderLessonCell([long]), /lesson-memo-icon/);
});

test('보상 과목: 방학에는 방학 교과만, 교과가 없으면 빈 배열, 개학하면 학기 과목', () => {
  const cache = { MINMIN_TIMETABLE_STATIC_V1: JSON.stringify({ date: 'x', savedAt: 1, rows: MINSU }) };
  const subjects = (now, day) => plain(sandbox(now, [BOOST], { storage: cache }).TimetableBoost.getSubjectsForDay('민수', day));
  assert.deepEqual(subjects('2026-12-29', '월요일'), ['수학']);
  assert.deepEqual(subjects('2026-12-29', '수요일'), [], '센터만 있는 날');
  assert.deepEqual(subjects('2026-12-29', '금요일'), [], '표시행 덕분에 기본 시간표로 안 돌아감');
  assert.deepEqual(subjects('2027-01-26', '수요일'), ['사회'], '개학 전날의 「내일」');
  const daily = [lesson('민수', '', null, '국어', WINTER), lesson('민수', '', 1, '영어', WINTER)];
  const TB = sandbox('2026-12-29', [BOOST]).TimetableBoost;
  assert.deepEqual(plain(TB.getSubjectsForDay('민수', '월요일', [daily])), ['영어', '국어'], '시간 안 정한 수업은 뒤');
  assert.deepEqual(plain(TB.getSubjectsForDay('민수', '토요일', [daily])), [], '「매일」은 월~금');
  const info = sandbox('2027-01-04', [BOOST], { storage: cache }).TimetableBoost.getSubjectBoostInfo('수학', '민수');
  assert.equal(info.type, 'review');
});

test('노션 행 읽기: 기간은 앞 10자리만, 새 줄 이름, 기간 행은 공지 목록(allRows)에 안 들어감', async () => {
  const STATIC = '32ba27115b68828bbda201a1bdce12fc';
  const page = (title, props) => ({ id: title, created_time: '2026-12-29T00:00:00Z', properties: { '수업': { title: [{ plain_text: title }] }, ...props } });
  const select = name => ({ select: { name } });
  const sb = sandbox('2026-12-29', [NOTION], { pages: { [STATIC]: [
    page('겨울방학', { '아이': select('민수'), '적용 기간': { date: { start: '2026-12-24T09:00:00.000+09:00', end: '2027-01-26' } } }),
    page('학기 국어', { '아이': select('민수'), '요일': select('월요일'), '교시': select('1교시'), '과목': select('국어'), '적용 기간': { date: null } })
  ] } });
  const { staticRows, allRows } = await sb.fetchDualTimetableFromNotion();
  assert.deepEqual(plain(staticRows).map(r => [r.title, r.validFrom, r.validTo]), [['겨울방학', '2026-12-24', '2027-01-26'], ['학기 국어', null, null]]);
  assert.deepEqual(plain(allRows).map(r => r.title), ['학기 국어']);
  assert.deepEqual(['오전', '점심', '오후', '저녁', '1교시', '하교 후'].map(t => sb.parseTimetablePeriodSlot(t).num), [0.5, 3.5, 6.5, 9, 1, 8]);
});

test('시간표 화면은 규칙 파일을 격자보다 먼저 싣는다', () => {
  const html = read('timetable.html');
  assert.ok(html.indexOf('kids/core/timetable-boost.js') > 0 && html.indexOf('kids/core/timetable-boost.js') < html.indexOf('kids/js/timetable_controller.js'));
});
