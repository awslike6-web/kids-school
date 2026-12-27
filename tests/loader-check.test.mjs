// 묶음 L: 부품을 중간에 끼워 넣는 곳의 계약 (docs/refactor_batches.md §L)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = rel => fs.readFileSync(new URL('../' + rel, import.meta.url), 'utf8');

/** 끼워 넣은 스크립트를 모아 두는 가짜 화면. 언제 실리는지는 시험이 정한다. */
function page(src, extra = {}) {
  const added = [], notices = [];
  const self = { src, dataset: {} };
  const document = {
    currentScript: self, scripts: [self], readyState: 'loading',
    getElementsByTagName: () => document.scripts,
    getElementById: id => notices.find(n => n.id === id) || null,
    createElement: tag => ({ tag, dataset: {}, style: {}, setAttribute() {}, remove() {}, addEventListener() {} }),
    addEventListener() {}, querySelectorAll: () => [],
    head: { appendChild: el => { added.push(el); document.scripts.push(el); extra.onAdd?.(el); } },
    body: { appendChild: el => notices.push(el) }
  };
  const store = {};
  const win = {
    document, console: { log() {}, warn() {}, error() {} }, URL, URLSearchParams, setTimeout, clearTimeout, setInterval, clearInterval,
    localStorage: { getItem: k => store[k] ?? null, setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } },
    location: { pathname: '/kids/subjects/english/a.html', search: '', href: src }, addEventListener() {}, ...extra.globals
  };
  win.window = win;
  return { win: vm.createContext(win), added, notices };
}
const file = el => el.src.split('/').pop().split('?')[0];
const later = ms => new Promise(r => setTimeout(r, ms));

const HELPER = 'https://x.test/kids/core/notion-helper.js';
function helper() {
  const p = page(HELPER);
  vm.runInContext(read('kids/core/notion-helper.js'), p.win);
  p.part = name => p.added.find(el => file(el) === name);
  return p;
}

test('노션 대문: 부품이 1.5초보다 늦게 와도 기다렸다가 진짜 결과를 준다', async () => {
  const p = helper();
  const asked = p.win.fetchVocaFromNotion({ subject: '영어' });
  await later(1900);
  p.win.NotionApiClient = { fetchVocaFromNotion: async o => [{ word: 'apple', s: o.subject }] };
  p.part('notion-api-client.js').onload?.();
  assert.equal(JSON.stringify(await asked), '[{"word":"apple","s":"영어"}]');
  assert.equal(p.notices.length, 0);
});

test('노션 대문: 부품을 못 실으면 바로 끝내고, 빈 목록에 실패 표시를 달고, 안내는 한 번만 띄운다', async () => {
  const p = helper();
  const t = Date.now();
  const asked = [p.win.fetchVocaFromNotion({}), p.win.fetchReadingPassagesFromNotion({}), p.win.fetchLibraryBooksFromNotion({})];
  p.part('notion-api-client.js').onerror();
  const lists = await Promise.all(asked);
  assert.ok(Date.now() - t < 1000, '실패를 알았으면 더 기다리지 않는다');
  for (const list of lists) { assert.equal(list.length, 0); assert.equal(list.loadFailed, true); }
  assert.equal(p.notices.length, 1);
  assert.match(p.notices[0].textContent, /불러오지 못했어요/);
});

test('노션 대문: 뒤에서 미리 받아 두는 일이 실패해도 안내를 띄우지 않는다', async () => {
  const p = helper();
  const asked = p.win.prefetchVocaData('민수');
  p.part('notion-cache-manager.js').onerror();
  await asked;
  assert.equal(p.notices.length, 0);
});

test('노션 대문: 한 부품이 실패해도 다른 부품을 기다리는 쪽은 그대로 받는다', async () => {
  const p = helper();
  const asked = p.win.grantRewardAndShowUI(3);
  p.part('notion-api-client.js').onerror();
  await later(60);
  p.win.NotionStudyLogger = { grantRewardAndShowUI: async n => n === 3 };
  assert.equal(await asked, true);
});

test('노션 대문: HTML 태그로 먼저 실은 부품이 실패해도 화면이 다 열리면 기다림을 끝낸다', async () => {
  const onLoad = [];
  const p = page(HELPER, { globals: { addEventListener: (type, fn) => { if (type === 'load') onLoad.push(fn); } } });
  p.win.document.scripts.push({ src: 'https://x.test/kids/core/notion-api-client.js?v=1', addEventListener() {} });
  vm.runInContext(read('kids/core/notion-helper.js'), p.win);
  const t = Date.now(), asked = p.win.fetchVocaFromNotion({});
  onLoad.forEach(fn => fn());
  assert.equal((await asked).loadFailed, true);
  assert.ok(Date.now() - t < 1000);
});

const STORY = 'https://x.test/kids/js/storybook_engine.js';
function story({ boost }) {
  const grants = [];
  const p = page(STORY, {
    globals: {
      APP_CONFIG: {}, getDaughterRewardCount() {}, calculateLevelInfo() {},
      MinminRewardGrant: { grant: async (...a) => { grants.push([a[0], !!p.win.TimetableBoost]); return true; } }
    },
    onAdd: el => {
      if (file(el) !== 'timetable-boost.js') return;
      if (boost === 'ok') setTimeout(() => { p.win.TimetableBoost = {}; el.onload(); }, 20);
      if (boost === 'fail') setTimeout(() => el.onerror(), 20);
    }
  });
  vm.runInContext(read('kids/js/storybook_engine.js'), p.win);
  return { p, grants };
}

test('동화 보상: 시간표 부스트를 실은 뒤에 지급한다', async () => {
  const { p, grants } = story({ boost: 'ok' });
  assert.equal(await p.win.dispenseStorybookReward('민수', '영어', 3), true);
  await p.win.dispenseStorybookReward('민수', '영어', 3);
  assert.deepEqual(grants, [[3, true], [3, true]]);
  assert.equal(p.added.filter(el => file(el) === 'timetable-boost.js').length, 1);
});

test('동화 보상: 부스트가 실패하거나 응답이 없어도 보상은 준다', async () => {
  for (const boost of ['fail', 'hang']) {
    const { p, grants } = story({ boost });
    assert.equal(await p.win.dispenseStorybookReward('민수', '영어', 3), true, boost);
    assert.deepEqual(grants, [[3, false]], boost);
  }
});

test('동화: 부스트 파일이 한 번 실패하면 다음 보상 때 다시 실어 본다', async () => {
  let tries = 0;
  const p = page(STORY, {
    globals: { APP_CONFIG: {}, getDaughterRewardCount() {}, calculateLevelInfo() {}, MinminRewardGrant: { grant: async () => true } },
    onAdd: el => {
      if (file(el) !== 'timetable-boost.js') return;
      tries += 1;
      el.remove = () => { p.win.document.scripts.splice(p.win.document.scripts.indexOf(el), 1); };
      setTimeout(() => { if (tries === 1) return el.onerror(); p.win.TimetableBoost = {}; el.onload(); }, 10);
    }
  });
  vm.runInContext(read('kids/js/storybook_engine.js'), p.win);
  await p.win.dispenseStorybookReward('민수', '영어', 3);
  await p.win.dispenseStorybookReward('민수', '영어', 3);
  assert.equal(tries, 2);
  assert.ok(p.win.TimetableBoost);
});

test('공용 로더에 넘기는 목록: 우리 부품 이름에는 모두 버전이 붙는다 (들어갈 때마다 새로 받지 않게)', () => {
  const lists = [
    ['kids/core/core.js', /var requiredCores = \[([\s\S]*?)\n\];/], ['kids/js/lobby_controller.js', /const lobbyCores = \[([\s\S]*?)\n {2}\];/],
    ['kids/common_space/my-room-main.js', /const requiredCores = \[([\s\S]*?)\];/], ['kids/subjects/math/gugudan.html', /const requiredCores = \[([\s\S]*?)\];/],
    ['kids/subjects/english/print_cards.html', /const requiredCores = \[([\s\S]*?)\];/], ['kids/subjects/english/print_english.html', /const requiredCores = \[([\s\S]*?)\];/],
    ['kids/js/vertical_math_logic.js', /loadCoreScripts\("[^"]*", \[([\s\S]*?)\]/]
  ];
  for (const [rel, re] of lists) {
    const body = (read(rel).match(re) || [])[1];
    assert.ok(body, `${rel}: 목록을 찾지 못함`);
    // core.js의 옛 config.js 캐시용 갈음 목록만 예외 (tests/fairy-chain.test.mjs가 따로 지킴)
    const names = [...body.replace(/\.\.\.\(typeof[^\n]*/g, '').replace(/\/\/[^\n]*/g, '').matchAll(/['"]([^'"]+\.js[^'"]*)['"]/g)].map(m => m[1]);
    assert.ok(names.length, rel);
    for (const name of names) assert.match(name, /\?v=[0-9a-f]{8}$/, `${rel}: ${name}`);
  }
});

test('영어 인쇄 화면 2곳: 공용 로더를 쓰고 「없음」과 「불러오지 못함」을 나눠 말한다', () => {
  for (const rel of ['kids/subjects/english/print_cards.html', 'kids/subjects/english/print_english.html']) {
    const html = read(rel);
    assert.doesNotMatch(html, /function loadCoreScripts/, rel);
    assert.match(html, /allWords\.loadFailed/, rel);
  }
});
