// ========================================================
// ✅ 하루방 특별한 날 원천·아이별 거르기 시험 (node --test)
// - 하루방과 갤러리는 가족 사진함(kids/core/family-media.js) 하나만 원천으로 읽는다. 시험에는 지어낸 행사만 쓴다.
// - 지금 아이의 행사 + 공동·공통·아빠·엄마 행사만 보이고, 예전 localStorage 이야기·제목 수정은 그대로 산다.
// ========================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const read = (rel) => readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const SCRIPTS = ['kids/subjects/haru/data/haru_data.js', 'kids/subjects/haru/js/haru-special-days.js'];
const SHARED = ['공동', '공통', '아빠', '엄마'];
const PRIVATE_VIDEO = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1/x/media/together/activities/v.mp4';
const EVENTS = [
  { id: 'evt_minseo_peanut', author: '민서', title: '민서 땅콩', date: '2026-09-10', desc: '땅콩' },
  { id: 'evt_minseo_horse', author: '민서', title: '민서 말타기', date: '2026-09-22', desc: '말' },
  { id: 'evt_minsu_park', author: '민수', title: '민수 공원', date: '2026-10-30', desc: '공원' },
  { id: 'evt_family_opening', author: '공동', title: '가족 나들이', date: '2026-10-18', desc: '나들이', videoUrl: PRIVATE_VIDEO },
  { id: 'evt_together_dad', author: '아빠', title: '아빠 행사', date: '2026-10-29', desc: '아빠' },
];

function openHaru(child, saved = {}, events = EVENTS) {
  const store = { ...saved };
  const storage = {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => { store[k] = String(v); },
    removeItem: (k) => { delete store[k]; },
  };
  const { sandbox } = loadBrowserScripts(['kids/core/family-media.js', ...SCRIPTS], { storage });
  sandbox.currentChild = child;
  sandbox.FamilyMedia.items = () => events;
  const stories = JSON.parse(JSON.stringify(sandbox.getSpecialStories()));
  return { master: events, stories, store, sandbox };
}

test('갤러리·하루방은 사진함 모듈을 먼저 싣고, 공개 행사 목록 파일을 싣지 않는다', () => {
  for (const [page, module, user] of [
    ['kids/subjects/haru/haru.html', '../../core/family-media.js', 'js/haru-special-days.js'],
    ['kids/common_space/gallery.html', '../core/family-media.js', './gallery-data-sync.js'],
  ]) {
    const html = read(page);
    const at = html.indexOf(`<script src="${module}?v=`);
    assert.ok(at > html.indexOf('config.js?v='), `${page}: 가족 키(config.js) 다음에 ${module}를 실어야 합니다`);
    assert.ok(at < html.indexOf(`<script src="${user}?v=`), `${page}: ${module}는 ${user}보다 먼저 실려야 합니다`);
    assert.ok(!html.includes('special-days-data.js'), `${page}가 공개 행사 목록을 다시 싣습니다`);
  }
  const { sandbox } = loadBrowserScripts(['kids/subjects/haru/data/haru_data.js']);
  const specialDays = vm.runInContext('window.HARU_DATA.specialDays', sandbox);
  assert.ok(specialDays.title, 'specialDays.title은 유지합니다');
  assert.equal(specialDays.defaultEvents, undefined, 'haru_data.js에 defaultEvents가 다시 생겼습니다');
});

test('민서 방: 민서 행사 + 공동·부모 행사만, 민수 개인 행사와 예시 3건은 없다', () => {
  const { master, stories } = openHaru('minseo');
  const expected = master.filter(e => e.author === '민서' || SHARED.includes(e.author)).map(e => e.id).sort();
  assert.deepEqual(stories.map(s => s.id).sort(), expected);
  assert.ok(stories.every(s => s.author !== '민수'), '민서 방에 민수 개인 행사가 보입니다');
  for (const id of ['evt_children', 'evt_picnic', 'evt_christmas']) {
    assert.ok(!stories.some(s => s.id === id), `예시 ${id}가 다시 보입니다`);
  }
  const dates = stories.map(s => s.date);
  assert.deepEqual(dates, [...dates].sort().reverse(), '최근 행사가 위에 오지 않습니다');
});

test('민수 방: 민수 행사 + 공동·부모 행사만, 민서 개인 행사는 없다', () => {
  const { stories } = openHaru('minsu');
  assert.ok(stories.some(s => s.id === 'evt_minsu_park'));
  assert.ok(stories.some(s => s.id === 'evt_family_opening'), '공동 행사가 민수 방에 없습니다');
  assert.ok(stories.some(s => s.id === 'evt_together_dad'), '아빠 행사가 민수 방에 없습니다');
  assert.ok(stories.every(s => s.author !== '민서'), '민수 방에 민서 개인 행사가 보입니다');
});

test('예전 localStorage 이야기·제목 수정·갤러리 메타는 그대로 살고 예시 3건은 사라진다', () => {
  const saved = {
    haru_special_stories_minseo: JSON.stringify([
      { id: 'evt_custom_1730000000000', title: '✨ 민서가 쓴 이야기', date: '2026-10-01', desc: '직접 썼어요' },
      { id: 'evt_minseo_peanut', title: '땅콩 캤어요', _userEditedTitle: true },
      { id: 'evt_children', title: '🎈 놀이동산과 선물 가득 어린이날' },
    ]),
    SPECIAL_DAYS_CUSTOM_META: JSON.stringify({ evt_minseo_horse: { desc: '갤러리에서 고친 설명' } }),
  };
  const { stories } = openHaru('minseo', saved);
  assert.equal(stories[0].id, 'evt_custom_1730000000000', '아이가 쓴 이야기가 맨 위에 없습니다');
  assert.equal(stories.find(s => s.id === 'evt_minseo_peanut').title, '땅콩 캤어요');
  assert.equal(stories.find(s => s.id === 'evt_minseo_horse').desc, '갤러리에서 고친 설명');
  assert.ok(!stories.some(s => s.id === 'evt_children'));
});

test('직접 쓴 이야기를 저장해도 가족 사진 주소·글은 기기에 남지 않고, 고친 제목은 산다', () => {
  const inputs = { newStoryTitle: { value: '새 이야기' }, newStoryDesc: { value: '재밌었다' } };
  const add = (events, saved) => {
    const opened = openHaru('minseo', saved, events);
    opened.sandbox.document = { getElementById: (id) => inputs[id] || null };
    opened.sandbox.alert = () => {};
    inputs.newStoryTitle.value = '새 이야기';
    inputs.newStoryDesc.value = '재밌었다';
    opened.sandbox.addNewSpecialStory();
    return opened.store.haru_special_stories_minseo;
  };
  const edited = { haru_special_stories_minseo: JSON.stringify([{ id: 'evt_minseo_peanut', title: '내가 고친 제목', _userEditedTitle: true, desc: '옛 글' }]) };
  for (const events of [EVENTS, []]) { // 목록을 받은 때와 못 받은 때
    const raw = add(events, edited);
    const saved = JSON.parse(raw);
    assert.equal(saved.length, 2);
    assert.match(saved[0].title, /새 이야기/);
    assert.deepEqual(saved[1], { id: 'evt_minseo_peanut', title: '내가 고친 제목', _userEditedTitle: true });
    assert.doesNotMatch(raw, /family-media|말타기|나들이/);
  }
});

test('기기에 저장된 끝난 사진함 주소·옛 공개 주소는 새 주소를 덮지 않는다', () => {
  for (const videoUrl of [
    'https://minmin-notion.awslike6.workers.dev/api/family-media/s/0/old/media/together/activities/v.mp4',
    'https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/v.mp4',
  ]) {
    const { stories } = openHaru('minseo', { SPECIAL_DAYS_CUSTOM_META: JSON.stringify({ evt_family_opening: { title: '고친 제목', videoUrl } }) });
    const story = stories.find(s => s.id === 'evt_family_opening');
    assert.equal(story.title, '고친 제목');
    assert.equal(story.videoUrl, PRIVATE_VIDEO);
  }
});
