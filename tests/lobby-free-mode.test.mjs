// 자유 모드 로비 정리(docs/today_path_spec.md §18): 필수 ID 유지, 걷어 낸 배지·문구가 되살아나지 않음, 안내 모드 격리 (노션 미접속)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const TP = createRequire(import.meta.url)('../kids/core/today-path.js');
const read = file => fs.readFileSync(new URL(`../${file}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const html = read('lobby.html'), hud = read('kids/js/lobby_subject_hud.js'), css = read('kids/css/lobby-themes.css');
const MINSU = ['english', 'korean', 'math', 'society', 'science'], MINSEO = ['korean', 'math', 'english', 'haru'];

test('맵·하단의 기존 DOM ID가 한 번씩 그대로 있다', () => {
  const ids = ['minseoStageBadge', 'minseoQuestCtaBtn', 'minseoQuestCtaText', 'minsuQuestCtaBtn', 'minsuQuestCtaText', 'minsuBoostSummaryText',
    'minsu-node-haru', 'minsu-sub-haru', 'minsu-node-art', 'minsu-orb-art', 'minsu-badge-art', 'minsu-sub-art',
    'card-eng', 'card-kor', 'card-math', 'card-soc', 'card-sci',
    'minseo-pop-korean', 'minseo-math-tooltip', 'minseo-pop-english', 'minseo-pop-haru',
    ...MINSU.flatMap(k => ['node', 'boost', 'orb', 'dot', 'badge', 'sub'].map(p => `minsu-${p}-${k}`)),
    ...MINSEO.flatMap(k => ['node', 'boost', 'card', 'corner', 'status'].map(p => `minseo-${p}-${k}`))];
  for (const id of ids) assert.equal(html.split(`id="${id}"`).length - 1, 1, id);
});

test('걷어 낸 문구가 화면과 HUD에 다시 나타나지 않는다', () => {
  for (const word of ['SECTOR-07 MAP', '구름 섬을', '보물 열림', 'ENG (영어)', 'MATH (수학)', '미션 보상 0/2', 'LAUNCH<']) assert.ok(!html.includes(word), word);
  for (const word of ['보물 열림', '채굴가능', '복습 1.2x', '예습 +2\'', '냉각 (오늘완료)', '미션 보상 ${']) assert.ok(!hud.includes(word), word);
});

test('민수 맵: 여섯 과목 원은 같은 크기이고 과목끼리 잇는 선이 없다', () => {
  const sizes = [...MINSU, 'art'].map(k => html.match(new RegExp(`id="minsu-orb-${k}" class="relative (w-\\S+ h-\\S+)`))[1]);
  assert.equal(new Set(sizes).size, 1, sizes.join());
  assert.ok(!html.includes('flight-path'));
});

// HUD를 가짜 화면에서 돌려 상태별 표시를 본다
function renderHud(user, { earned = 0, boost = { type: 'normal', limit: 100 }, art = 0 } = {}) {
  const els = new Map();
  const el = id => {
    if (!els.has(id)) {
      const e = { id, className: '', textContent: '', querySelector: () => null };
      const edit = fn => (...names) => { const set = new Set(e.className.split(/\s+/).filter(Boolean)); names.forEach(n => set[fn](n)); e.className = [...set].join(' '); };
      e.classList = { add: edit('add'), remove: edit('delete') };
      els.set(id, e);
    }
    return els.get(id);
  };
  const child = user === 'minseo' ? '민서' : '민수';
  const store = { [`last_play_date_${child}_수학`]: '2026-12-22', [`today_earned_${child}_수학`]: String(earned),
    art_reward_minsu: JSON.stringify({ day: '2026-12-22', ids: Object.fromEntries(Array.from({ length: art }, (_, i) => [i, 1])) }) };
  const meta = Object.fromEntries([['korean', '국어', 'kor'], ['math', '수학', 'math'], ['english', '영어', 'eng'], ['society', '사회', 'soc'], ['science', '과학', 'sci'], ['haru', '하루', 'haru']]
    .map(([key, ko, shortId]) => [key, { key, ko, shortId, code: shortId.toUpperCase() }]));
  const sb = { SUBJECT_META: meta, USER_CONFIGS: { minseo: { subjects: MINSEO } }, localStorage: { getItem: k => store[k] ?? null },
    document: { getElementById: el }, TimetableBoost: { getSubjectBoostInfo: ko => (ko === '수학' ? boost : null) } };
  sb.window = sb;
  vm.runInNewContext(hud, sb);
  sb.LobbySubjectHud.create({ getRealChildName: () => child, getTodayKstString: () => '2026-12-22', getActiveUserKey: () => user, runtimeDailyEarned: {} }).renderSubjectCapStates(user);
  return el;
}

for (const [user, orb, dot, sub] of [['minsu', 'minsu-orb-math', 'minsu-dot-math', 'minsu-sub-math'], ['minseo', 'minseo-card-math', 'minseo-corner-math', 'minseo-status-math']]) {
  test(`${user}: 보통·예습은 표시 없음, 복습은 테두리, 마지막 1판은 점, 완료는 흐리게`, () => {
    const look = opts => { const el = renderHud(user, opts); return [/ring-4/.test(el(orb).className), el(dot).className !== 'hidden', /grayscale/.test(el(orb).className), el(sub).className, el(sub).textContent]; };
    assert.deepEqual(look({}), [false, false, false, 'sr-only', '']);
    assert.deepEqual(look({ boost: { type: 'preview', limit: 100 } }), [false, false, false, 'sr-only', '내일 예습 보너스']);
    assert.deepEqual(look({ boost: { type: 'review', limit: 150 } }), [true, false, false, 'sr-only', '오늘 복습 보너스']);
    assert.deepEqual(look({ earned: 70 }), [true, true, false, 'sr-only', '마지막 1판']);
    assert.deepEqual(look({ earned: 100 }), [false, false, true, 'sr-only', '오늘 완료']);
  });
}

test('미술: 보상을 받은 뒤에만 숫자 하나', () => {
  assert.equal(renderHud('minsu')('minsu-sub-art').className, 'hidden');
  const one = renderHud('minsu', { art: 1 })('minsu-sub-art');
  assert.deepEqual([one.className === 'hidden', one.textContent], [false, '1/2']);
});

test('오늘의 길: 행동명·과목명 두 줄, 추천 표시는 한 칸, 추천 칸이 뒤면 그 자리로 민다', () => {
  const today = TP.kstDate(Date.now());
  const stops = ['korean', 'english', 'math', 'haru'].map((subject, i) => ({ n: i + 1, kind: 'today', subject, title: `할 일${i + 1}`, detail: '설명 문구', href: `go${i + 1}.html` }));
  const store = new Map([[TP.DONE_PREFIX + '민수', JSON.stringify({ date: today, lesson: ['korean'], stops: [1, 2] })]]);
  const row = { scrollLeft: 0, children: stops.map((_, i) => ({ offsetLeft: 8 + i * 150 })) };
  const box = { hidden: true, innerHTML: '', querySelector: () => row };
  const route = { date: today, stops };
  const sb = { console, URL, URLSearchParams, setTimeout, clearTimeout, addEventListener() {}, __activeLobbyUser: 'minsu', location: { search: '' },
    localStorage: { getItem: k => store.get(k) ?? null, setItem() {}, removeItem() {} },
    TodayPath: { ...TP, loadRoute: () => route, vacationChanged: () => false, shouldReplan: () => false, doneState: () => [true, true, false, false] },
    document: { getElementById: id => (id === 'todayPathMinsu' ? box : null), createElement: () => ({}), head: { appendChild() {} } } };
  sb.window = sb;
  vm.runInNewContext(read('kids/js/lobby_today_path.js'), sb);
  sb.LobbyTodayPath.mount('minsu');
  const out = box.innerHTML;
  assert.deepEqual([...out.matchAll(/href="(go\d\.html)"/g)].map(m => m[1]), ['go1.html', 'go2.html', 'go3.html', 'go4.html']);
  assert.equal((out.match(/class="tp-(?:title|subj)"/g) || []).length, 8);
  assert.equal((out.match(/is-next/g) || []).length, 1);
  assert.doesNotMatch(out, /설명 문구|골고루|tp-chip/);
  assert.equal(row.scrollLeft, 300);
});

test('요정 위치·용어사전 강조는 자유 모드에만 건다', () => {
  const lines = css.split('\n').filter(l => /#fairy-|\.lobby-nav-voca/.test(l));
  assert.ok(lines.length >= 4);
  for (const line of lines) assert.match(line, /^html[.\w-]*:not\(\.guided-on\)/);
});
