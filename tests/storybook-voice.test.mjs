// ========================================================
// 🎙️ 동화 아빠 목소리 전환(storybook_voice.js + storybook_engine.js) 시험
// ========================================================
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function makeElement(tag = 'div', id = '') {
  const classes = new Set();
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: tag.toUpperCase(),
    id,
    className: '',
    textContent: '',
    innerHTML: '',
    src: '',
    alt: '',
    href: '',
    disabled: false,
    checked: false,
    style: { setProperty() {} },
    children: [],
    parentNode: null,
    dataset: {},
    classList: {
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
      toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
      contains: (c) => classes.has(c),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    addEventListener: (ev, fn) => {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    click() {
      for (const fn of listeners.get('click') || []) fn();
    },
    appendChild(child) {
      child.parentNode = this;
      this.children.push(child);
      return child;
    },
    insertBefore(child, ref) {
      child.parentNode = this;
      const idx = this.children.indexOf(ref);
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    },
    remove() {
      if (!this.parentNode) return;
      const idx = this.parentNode.children.indexOf(this);
      if (idx >= 0) this.parentNode.children.splice(idx, 1);
      this.parentNode = null;
    },
    querySelector(sel) {
      if (sel.startsWith('.')) {
        const cls = sel.slice(1);
        return this.children.find((c) => (c.className || '').split(/\s+/).includes(cls)) || null;
      }
      return null;
    },
    scrollIntoView() {},
  };
  return el;
}

function findById(root, id) {
  if (!root) return null;
  if (root.id === id) return root;
  for (const child of root.children || []) {
    const hit = findById(child, id);
    if (hit) return hit;
  }
  return null;
}

function createStorybookEnv({ familyKey = 'fake-family-key', pref = '', fetchImpl, includeVoice = true, failSrcs = new Set() } = {}) {
  const store = {};
  if (familyKey) store.FAMILY_ACCESS_KEY = familyKey;
  if (pref) store.storybook_voice_pref = pref;

  const body = makeElement('body');
  const topBar = makeElement('div');
  topBar.className = 'top-bar';
  const viewTabs = makeElement('div');
  viewTabs.className = 'view-mode-tabs';
  topBar.appendChild(viewTabs);
  body.appendChild(topBar);

  const staticIds = [
    'storyTitleText', 'storyTitleIcon', 'webtoonStickyTitle', 'storyBackBtn',
    'ebookImg', 'pageIndicator', 'prevBtn', 'nextBtn', 'playBtn', 'playIcon', 'playText',
    'autoPlayCheckbox', 'tabEbook', 'tabWebtoon', 'ebookView', 'webtoonView',
    'webtoonCardsList', 'continuousPlayBtn', 'continuousIcon', 'continuousText',
  ];
  for (const id of staticIds) body.appendChild(makeElement('div', id));

  const playLog = [];
  const audio = makeElement('audio', 'mainAudio');
  audio.paused = true;
  audio.ended = false;
  audio.pause = () => { audio.paused = true; };
  audio.play = () => {
    playLog.push(audio.src);
    if (failSrcs.has(audio.src)) {
      audio.paused = true;
      return Promise.reject(new Error('load failed'));
    }
    audio.paused = false;
    audio.ended = false;
    return Promise.resolve();
  };
  body.appendChild(audio);

  const document = {
    readyState: 'complete',
    title: '',
    scripts: [],
    documentElement: { style: { setProperty() {} } },
    head: makeElement('head'),
    body,
    createElement: (tag) => makeElement(tag),
    getElementById: (id) => findById(body, id),
    querySelector: (sel) => (sel === '.top-bar' ? topBar : sel === '.view-mode-tabs' ? viewTabs : null),
    addEventListener() {},
  };

  const fetchCalls = [];
  const fetch = async (url, init) => {
    fetchCalls.push({ url, init });
    if (fetchImpl) return fetchImpl(url, init);
    return { ok: false, status: 404, json: async () => ({}) };
  };

  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    document,
    location: { search: '', pathname: '/kids/subjects/korean/korean_1_2_4_storybook.html', href: 'http://localhost/' },
    URLSearchParams,
    URL,
    Date, Math, JSON, Set, Map, Promise,
    setTimeout: (fn) => { fn(); return 0; },
    clearTimeout() {},
    getComputedStyle: () => ({ getPropertyValue: () => '#0284c7' }),
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    fetch,
    StudyActivity: { flush() {} },
    TodayPath: { markDone() {} },
    TimetableBoost: {},
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);

  const files = includeVoice ? ['kids/js/storybook_voice.js', 'kids/js/storybook_engine.js'] : ['kids/js/storybook_engine.js'];
  for (const f of files) {
    vm.runInContext(readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), sandbox, { filename: f });
  }
  return { sandbox, document, audio, playLog, fetchCalls, store };
}

const SAMPLE_BOOK = {
  id: 'korean_1_2_4_b1',
  title: '소금을 만드는 맷돌',
  pages: [
    { page: 1, tag: '1쪽', spreadImg: 'p1.png', audio: 'default_p1.mp3' },
    { page: 2, tag: '2쪽', spreadImg: 'p2.png', audio: 'default_p2.mp3' },
    { page: 3, tag: '3쪽', spreadImg: 'p3.png', audio: 'default_p3.mp3' },
  ],
};

const flush = () => new Promise((r) => setTimeout(r, 0));

test('가족 키가 없으면 서버에 묻지 않고 단추도 안 보이며 원래 음성이 나온다', async () => {
  const { sandbox, document, audio, fetchCalls } = createStorybookEnv({ familyKey: '' });
  sandbox.initStorybook(SAMPLE_BOOK);
  await flush();
  assert.equal(fetchCalls.length, 0);
  assert.equal(document.getElementById('voiceToggleGroup'), null);
  assert.equal(audio.src, 'default_p1.mp3');
});

test('음성이 일부 쪽(1쪽)에만 있는 책: 1쪽은 아빠 음성, 2쪽은 원래 음성이 나온다', async () => {
  const dadP1 = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1999999999/sig/media/story-voice/korean_1_2_4_b1/p01-aaaaaaaaaa.mp3';
  const { sandbox, document, audio, playLog, store } = createStorybookEnv({
    pref: 'dad',
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ bookId: 'korean_1_2_4_b1', voice: 'dad', pages: { '1': dadP1 } }) }),
  });
  sandbox.initStorybook(SAMPLE_BOOK);
  await flush();

  assert.ok(document.getElementById('voiceToggleGroup'), '아빠 목소리 단추가 보여야 합니다');
  assert.equal(document.getElementById('btnVoiceDad').getAttribute('aria-pressed'), 'true');
  assert.equal(audio.src, dadP1);

  sandbox.toggleEbookAudio();
  await flush();
  assert.equal(playLog[0], dadP1);

  // 2쪽은 아빠 음성이 없으므로 원래 음성으로 재생
  sandbox.changePage(1);
  sandbox.toggleEbookAudio();
  await flush();
  assert.equal(audio.src, 'default_p2.mp3');
  assert.equal(playLog[1], 'default_p2.mp3');

  // 서명 주소는 기기 저장소에 절대 저장하지 않는다
  assert.doesNotMatch(JSON.stringify(store), /api\/family-media/);
});

test('재생에 실패한 쪽은 오류 창 없이 즉시 원래 음성으로 이어지고 연속 낭독도 멈추지 않는다', async () => {
  const badDadP1 = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1999999999/sig/media/story-voice/korean_1_2_4_b1/p01-bbbbbbbbbb.mp3';
  const goodDadP2 = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1999999999/sig/media/story-voice/korean_1_2_4_b1/p02-cccccccccc.mp3';
  const { sandbox, audio, playLog } = createStorybookEnv({
    pref: 'dad',
    failSrcs: new Set([badDadP1]),
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ bookId: 'korean_1_2_4_b1', voice: 'dad', pages: { '1': badDadP1, '2': goodDadP2 } }) }),
  });
  sandbox.initStorybook(SAMPLE_BOOK);
  await flush();

  // 웹툰 연속 낭독 시작: 1쪽 아빠 음성 실패 → 즉시 default_p1.mp3 폴백
  sandbox.setViewerMode('webtoon');
  sandbox.toggleContinuousPlay();
  await flush();
  assert.deepEqual(playLog.slice(0, 2), [badDadP1, 'default_p1.mp3']);
  assert.equal(audio.paused, false);

  // 1쪽 끝나면 2쪽 아빠 음성으로 정상 이어짐
  audio.onended();
  await flush();
  assert.equal(playLog[2], goodDadP2);
});

test('음성 목록이 늦게 도착해도 단추가 나타나고 대기 중인 오디오에 반영된다', async () => {
  let resolveFetch;
  const dadP1 = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1999999999/sig/media/story-voice/korean_1_2_4_b1/p01-dddddddddd.mp3';
  const { sandbox, document, audio } = createStorybookEnv({
    pref: 'dad',
    fetchImpl: () => new Promise((r) => { resolveFetch = r; }),
  });
  sandbox.initStorybook(SAMPLE_BOOK);
  assert.equal(document.getElementById('voiceToggleGroup'), null);
  assert.equal(audio.src, 'default_p1.mp3');

  resolveFetch({ ok: true, status: 200, json: async () => ({ bookId: 'korean_1_2_4_b1', voice: 'dad', pages: { '1': dadP1 } }) });
  await flush();
  assert.ok(document.getElementById('voiceToggleGroup'));
  assert.equal(audio.src, dadP1);
});

test('재생 중에 목소리를 바꾸면 즉시 새 목소리로 다시 재생하고 선택을 기기에 저장한다', async () => {
  const dadP1 = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1999999999/sig/media/story-voice/korean_1_2_4_b1/p01-eeeeeeeeee.mp3';
  const { sandbox, document, playLog, store } = createStorybookEnv({
    pref: 'default',
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ bookId: 'korean_1_2_4_b1', voice: 'dad', pages: { '1': dadP1 } }) }),
  });
  sandbox.initStorybook(SAMPLE_BOOK);
  await flush();

  sandbox.toggleEbookAudio();
  await flush();
  assert.equal(playLog[0], 'default_p1.mp3');

  document.getElementById('btnVoiceDad').click();
  await flush();
  assert.equal(playLog[1], dadP1);
  assert.equal(store.storybook_voice_pref, 'dad');
});

test('StorybookVoice가 없는 다른 책과 영어 이중언어 책은 기존과 똑같이 동작한다', async () => {
  const { sandbox, audio, playLog } = createStorybookEnv({ includeVoice: false });
  const engBook = {
    id: 'english_5_2_l8',
    title: '영어 책',
    bilingual: true,
    pages: [{ page: 1, tag: '1쪽', engAudio: 'eng_p1.mp3', korAudio: 'kor_p1.mp3' }],
  };
  sandbox.initStorybook(engBook);
  assert.equal(audio.src, 'eng_p1.mp3');
  sandbox.toggleEbookAudio();
  await flush();
  assert.equal(playLog[0], 'eng_p1.mp3');

  sandbox.setBookLang('kor');
  assert.equal(audio.src, 'kor_p1.mp3');
});
