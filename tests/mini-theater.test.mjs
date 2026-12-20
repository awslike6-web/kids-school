// 미니 극장 계약 시험 (docs/mini_theater_spec.md §7)
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
const plain = (v) => JSON.parse(JSON.stringify(v));
const SAMPLE = JSON.parse(read('tests/fixtures/mini-theater/rows.json')).results;
const DIR = 'kids/playground/theater/';

function memory(seed = {}) {
  const map = new Map(Object.entries(seed));
  return { map, getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k) };
}

function core() {
  const sb = { console, setTimeout, clearTimeout, Date, Math, JSON, Promise, URL, localStorage: memory() };
  sb.window = sb;
  vm.createContext(sb);
  for (const f of ['kids/core/video-unit.js', `${DIR}theater-core.js`]) vm.runInContext(read(f), sb, { filename: f });
  return sb.MiniTheater.Core;
}

const Core = core();
const item = (id, category, date, targets = ['민서'], created = '') => ({ id, category, date, targets, created });

test('유튜브 주소: 일반·짧은·쇼츠·embed는 읽고, 엉뚱한 주소 행은 건너뛴다', () => {
  const row = (url) => ({ properties: { '노출': { checkbox: true }, '영상URL': { url } } });
  const ids = ['https://www.youtube.com/watch?v=nigzeqE0NvY&t=3', 'https://youtu.be/nigzeqE0NvY?si=x',
    'https://www.youtube.com/shorts/nigzeqE0NvY', 'https://www.youtube.com/embed/nigzeqE0NvY']
    .map((u) => Core.rowsToItems([row(u)])[0]?.id);
  assert.deepEqual(ids, Array(4).fill('nigzeqE0NvY'));
  for (const bad of ['https://example.com/watch?v=nigzeqE0NvY', 'https://youtu.be/short', 'javascript:alert(1)', '', null]) {
    assert.equal(Core.rowsToItems([row(bad)]).length, 0, String(bad));
  }
  assert.equal(Core.rowsToItems(undefined).length, 0);
});

const PL = 'PLBCF2DAC6FFB574DE';

test('재생목록 주소는 카드 하나로 읽고, 추천을 섞은 목록·혼자 보는 목록은 받지 않는다', () => {
  const row = (url) => ({ properties: { '노출': { checkbox: true }, '영상URL': { url } } });
  const one = (url) => plain(Core.rowsToItems([row(url)]))[0];
  for (const [url, first] of [[`https://www.youtube.com/playlist?list=${PL}`, ''], [`https://youtube.com/playlist?list=${PL}&si=x`, ''],
    [`https://m.youtube.com/watch?v=nigzeqE0NvY&list=${PL}&index=3`, 'nigzeqE0NvY'], [`https://youtu.be/nigzeqE0NvY?list=${PL}`, 'nigzeqE0NvY']]) {
    const got = one(url);
    assert.deepEqual([got.id, got.list, got.first], [PL, PL, first], url);
  }
  // 낱개 영상 주소에 추천 목록이 붙어 있으면 그 영상만 튼다
  const mix = one('https://www.youtube.com/watch?v=nigzeqE0NvY&list=RDnigzeqE0NvY&start_radio=1');
  assert.deepEqual([mix.id, 'list' in mix], ['nigzeqE0NvY', false]);
  for (const bad of ['https://www.youtube.com/playlist?list=WL', 'https://www.youtube.com/playlist', `https://example.com/playlist?list=${PL}`,
    `https://notyoutube.com/playlist?list=${PL}`, 'https://www.youtube.com/playlist?list=PL"onload=x12345']) {
    assert.equal(one(bad), undefined, bad);
  }
});

test('재생목록은 새 낱개 영상에 밀리지 않고 맨 앞에, 카테고리당 3개까지', () => {
  const videos = [9, 8, 7, 6, 5, 4].map((d) => item(`v${d}`, '영어', `2026-12-0${d}`));
  const lists = [1, 2, 3, 4].map((d) => ({ ...item(`L${d}`, '영어', `2026-11-0${d}`), list: `L${d}` }));
  assert.deepEqual(plain(Core.pick([...videos, ...lists], 'minseo')).map((i) => i.id), ['L4', 'L3', 'L2', 'v9', 'v8', 'v7', 'v6', 'v5']);
});

test('이어보기 자리: 아이마다 따로 저장하고, 끝까지 보면 지운다', () => {
  const storage = memory();
  assert.deepEqual(plain(Core.readProgress(storage, 'minseo')), {});
  Core.saveProgress(storage, 'minseo', PL, { v: 'vid', n: 3, of: 15 });
  Core.saveProgress(storage, 'minsu', PL, { v: 'other', n: 1, of: 15 });
  assert.deepEqual(plain(Core.readProgress(storage, 'minseo')), { [PL]: { v: 'vid', n: 3, of: 15 } });
  Core.saveProgress(storage, 'minseo', PL, null);
  assert.deepEqual([plain(Core.readProgress(storage, 'minseo')), plain(Core.readProgress(storage, 'minsu'))[PL].n], [{}, 1]);
  assert.deepEqual(plain(Core.readProgress(memory({ MINMIN_THEATER_PROGRESS: '깨진 값' }), 'minseo')), {});
});

test('「노출」을 켠 행만 읽고, 등록일이 비면 생성일(한국 날짜)을 쓴다', () => {
  const items = plain(Core.rowsToItems(SAMPLE));
  assert.equal(items.some((i) => i.title.includes('아직 공개 안 함')), false);
  const row = structuredClone(SAMPLE[0]);
  row.properties['등록일'].date = null;
  row.created_time = '2026-12-14T16:00:00.000Z'; // 한국은 이미 15일
  assert.equal(Core.rowsToItems([row])[0].date, '2026-12-15');
  row.properties['등록일'].date = { start: '2026-12-01T23:30:00.000+09:00' };
  assert.equal(Core.rowsToItems([row])[0].date, '2026-12-01');
});

test('아이별 격리: 자기 대상만, 민수에게는 댄스·만들기가 절대 나오지 않는다', () => {
  const items = Core.rowsToItems(SAMPLE);
  const seo = plain(Core.pick(items, 'minseo'));
  const su = plain(Core.pick(items, 'minsu'));
  assert.ok(seo.length > 0 && seo.every((i) => i.targets.includes('민서')));
  assert.ok(su.length > 0 && su.every((i) => i.targets.includes('민수')));
  const both = ['민서', '민수'];
  const mixed = [item('a', '댄스', '2026-12-01', both), item('b', '만들기', '2026-12-01', both),
    item('c', '자연', '2026-12-01', both), item('d', '', '2026-12-01', both), item('e', '예능', '2026-12-01', both)];
  assert.deepEqual(plain(Core.pick(mixed, 'minsu')).map((i) => i.id), ['c']);
  assert.deepEqual(plain(Core.pick(mixed, 'minseo')).map((i) => i.id), ['a', 'b', 'c']);
  assert.equal(Core.pick(mixed, 'someone').length, 0);
});

test('쌓이지 않는 목록: 최신순으로 카테고리당 5개, 전체 20개, 같은 영상은 한 번', () => {
  const many = [];
  const cats = ['댄스', '만들기', '자연', '생활', '과학', '사회']; // 6종 × 5개 = 30개라 전체 제한까지 걸린다
  for (const cat of cats) {
    for (let d = 1; d <= 9; d++) many.push(item(`${cat}${d}`, cat, `2026-12-0${d}`));
  }
  many.push(item('댄스9', '댄스', '2026-12-08'));
  const list = plain(Core.pick(many, 'minseo'));
  assert.equal(list.length, 20);
  for (const cat of cats) assert.ok(list.filter((i) => i.category === cat).length <= 5);
  assert.deepEqual(plain(Core.pick(many.filter((i) => i.category === '댄스'), 'minseo')).map((i) => i.id), ['댄스9', '댄스8', '댄스7', '댄스6', '댄스5']);
  assert.equal(new Set(list.map((i) => i.id)).size, list.length);
  assert.deepEqual(list.map((i) => i.date), list.map((i) => i.date).toSorted().reverse());
  // 같은 날이면 나중에 만든 행이 먼저
  const tie = [item('x', '댄스', '2026-12-01', ['민서'], '2026-12-01T01:00:00Z'), item('y', '댄스', '2026-12-01', ['민서'], '2026-12-01T02:00:00Z')];
  assert.deepEqual(plain(Core.pick(tie, 'minseo')).map((i) => i.id), ['y', 'x']);
});

test('못 트는 영상은 빠지고 그 자리를 다음 영상이 채운다', () => {
  const six = [6, 5, 4, 3, 2, 1].map((d) => item(`v${d}`, '자연', `2026-12-0${d}`));
  assert.deepEqual(plain(Core.pick(six, 'minseo')).map((i) => i.id), ['v6', 'v5', 'v4', 'v3', 'v2']);
  assert.deepEqual(plain(Core.pick(six, 'minseo', ['v6'])).map((i) => i.id), ['v5', 'v4', 'v3', 'v2', 'v1']);
  const session = memory();
  Core.addBlocked(session, 'v4');
  Core.addBlocked(session, 'v4');
  assert.deepEqual(plain(Core.readBlocked(session)), ['v4']);
  assert.deepEqual([2, 100, 101, 150, 5, 153].map(Core.errorAction), ['skip', 'skip', 'skip', 'skip', 'stop', 'stop']);
});

test('다음 영상: 끝에서 처음으로 돌고, 하나뿐이면 없다', () => {
  const list = [{ id: 'a' }, { id: 'b' }];
  assert.equal(Core.nextOf(list, 'a').id, 'b');
  assert.equal(Core.nextOf(list, 'b').id, 'a');
  assert.equal(Core.nextOf([{ id: 'a' }], 'a'), null);
  assert.equal(Core.nextOf([], 'a'), null);
  assert.equal(Core.nextOf(list, '숨겨진 영상').id, 'a');
});

test('탭은 영상이 있는 카테고리만', () => {
  const tabs = plain(Core.tabsFor([item('a', '자연', ''), item('b', '과학', '')], 'minseo')).map((t) => t.key);
  assert.deepEqual(tabs, ['자연']);
  // 영어는 두 아이 모두 탭이 있다
  for (const kid of ['minseo', 'minsu']) assert.deepEqual(plain(Core.tabsFor([item('e', '영어', '')], kid)).map((t) => t.key), ['영어']);
});

test('지금 보는 사람: 아이는 고정, 어른만 바꿔 보기', () => {
  const who = (seed) => plain(Core.resolveViewer(memory(seed)));
  assert.deepEqual(who({ currentUser: 'daughter', currentUserName: '민서' }), { child: 'minseo', adult: false });
  assert.deepEqual(who({ currentUser: 'son', currentUserName: '민수', currentChild: 'minseo' }), { child: 'minsu', adult: false });
  assert.deepEqual(who({ currentUser: 'daughter', currentUserName: '엄마' }), { child: 'minseo', adult: true });
  assert.equal(who({ currentUser: 'admin', currentUserName: '아빠' }).adult, true);
  assert.deepEqual(who({}), { child: 'minsu', adult: false });
});

test('연계링크는 공부방 안 주소만', () => {
  const root = 'http://127.0.0.1:8767/';
  assert.equal(Core.safeLink('kids/subjects/haru/haru.html?user=minseo', root), `${root}kids/subjects/haru/haru.html?user=minseo`);
  assert.equal(Core.safeLink('https://awslike6-web.github.io/kids-school/quest_runner.html', root), `${root}quest_runner.html`);
  for (const bad of ['', '  ', 'https://evil.test/a', '//evil.test/a', '\\\\evil.test/a', 'javascript:alert(1)', 'data:text/html,x']) {
    assert.equal(Core.safeLink(bad, root), '', bad);
  }
  assert.equal(Core.safeLink('../other/x.html', 'https://awslike6-web.github.io/kids-school/'), '');
});

async function run({ rows, status = 200, cache, databaseId = 'db' }) {
  const storage = memory(cache ? { MINMIN_THEATER_V1: JSON.stringify({ items: cache }) } : {});
  const calls = [], shown = [];
  const source = await Core.load({
    storage, databaseId, workerUrl: 'https://worker.test', onItems: (items) => shown.push(plain(items)),
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (status === 0) throw new Error('offline');
      return { ok: status === 200, status, json: async () => ({ results: rows }) };
    },
  });
  return { source, calls, shown, storage };
}

test('불러오기: 저장본 먼저, 바뀌었을 때만 다시 그림, 실패하면 저장본 유지', async () => {
  const items = plain(Core.rowsToItems(SAMPLE));
  const first = await run({ rows: SAMPLE });
  assert.equal(first.source, 'notion');
  assert.equal(first.shown.length, 1);
  assert.ok(first.storage.map.has('MINMIN_THEATER_V1'));
  assert.equal(first.calls[0].url, 'https://worker.test/v1/databases/db/query?force=true');
  assert.equal(first.calls[0].init.familyAuthSilent, true);
  assert.deepEqual(Object.keys(first.calls[0].init.headers), ['Content-Type']); // Pragma 금지

  assert.equal((await run({ rows: SAMPLE, cache: items })).shown.length, 1);
  assert.equal((await run({ rows: SAMPLE, cache: items.slice(1) })).shown.length, 2);
  for (const status of [0, 401, 500]) {
    const kept = await run({ status, cache: items });
    assert.deepEqual([kept.source, kept.shown.length, kept.storage.map.size], ['cache', 1, 1]);
    const none = await run({ status });
    assert.deepEqual([none.source, none.shown.length], ['none', 0]);
  }
});

test('0건이면 저장본을 지우고 빈 목록을 그린다, DB가 없으면 요청하지 않는다', async () => {
  const gone = await run({ rows: [], cache: [item('a', '자연', '2026-12-01')] });
  assert.deepEqual([gone.source, gone.shown.length, gone.shown[1].length, gone.storage.map.size], ['notion', 2, 0, 0]);
  const unset = await run({ rows: SAMPLE, databaseId: '' });
  assert.deepEqual([unset.source, unset.calls.length], ['notion', 0]);
});

test('시간·보상 중립: 계측 경로에서 빠지고, 계측·보상·기록 부품을 싣거나 부르지 않는다', () => {
  const { pageContext } = createRequire(import.meta.url)('../kids/core/study-activity.js');
  for (const user of ['son', 'daughter']) {
    const win = {
      localStorage: memory({ currentUser: user }), location: { pathname: `/kids-school/${DIR}index.html`, search: '?subject=math' },
      document: { getElementById: () => null }, __guardianStudyPhase: 'quiz', __quizRewardSession: {},
    };
    assert.equal(pageContext(win), null, user);
  }
  const html = read(`${DIR}index.html`);
  const scripts = [...html.matchAll(/<script[^>]+src="([^"?]+)/g)].map((m) => m[1]);
  assert.deepEqual(scripts, ['../../config.js', '../../core/video-unit.js', './theater-core.js', './theater-player.js', './theater-ui.js']);
  const own = ['index.html', 'theater-core.js', 'theater-player.js', 'theater-ui.js'].map((f) => read(DIR + f)).join('\n');
  assert.doesNotMatch(own, /StudyActivity|ScreenTimeTracker|screentime|FamilyLedger|RewardGrant|grantReward|LearningLog|TodayPath|loadCoreScripts|speechSynthesis/i);
});

test('로비 놀이터: 민서는 맨 위, 민수도 들어갈 수 있다', () => {
  const sb = {};
  vm.createContext(sb);
  const src = read('kids/js/lobby_config.js').match(/const PLAYGROUND_ITEMS = [\s\S]*?\n};/)[0];
  const items = plain(vm.runInContext(`${src} PLAYGROUND_ITEMS`, sb));
  const href = `${DIR}index.html`;
  assert.equal(items.minseo[0].href, href);
  assert.ok(items.minsu.findIndex((i) => i.href === href) > 0);
});
