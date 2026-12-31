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

function createStorybookEnv({ familyKey = 'fake-family-key', oldPref = '', fetchImpl, includeVoice = true, failSrcs = new Set() } = {}) {
  const store = {};
  if (familyKey) store.FAMILY_ACCESS_KEY = familyKey;
  if (oldPref) store.storybook_voice_pref = oldPref; // 2026-12-31 이전에 기기에 남은 선택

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
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ bookId: 'korean_1_2_4_b1', voice: 'dad', pages: { '1': dadP1 } }) }),
  });
  sandbox.initStorybook(SAMPLE_BOOK);
  await flush();

  assert.ok(document.getElementById('voiceToggleGroup'), '아빠 목소리 단추가 보여야 합니다');
  document.getElementById('btnVoiceDad').click();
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
    failSrcs: new Set([badDadP1]),
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => ({ bookId: 'korean_1_2_4_b1', voice: 'dad', pages: { '1': badDadP1, '2': goodDadP2 } }) }),
  });
  sandbox.initStorybook(SAMPLE_BOOK);
  await flush();

  sandbox.StorybookVoice.setMode('dad');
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

test('책을 열면 예전에 아빠 목소리를 골랐던 기기에서도 원래 목소리로 시작하고, 단추 표시와 소리가 같다', async () => {
  let resolveFetch;
  const dad = (n) => `https://example.test/story-voice/p0${n}.mp3`;
  const { sandbox, document, audio, playLog } = createStorybookEnv({ oldPref: 'dad', fetchImpl: () => new Promise((r) => { resolveFetch = r; }) });
  const pressed = () => document.getElementById('btnVoiceDad').getAttribute('aria-pressed');
  sandbox.initStorybook(SAMPLE_BOOK);
  assert.equal(document.getElementById('voiceToggleGroup'), null);
  sandbox.toggleEbookAudio(); // 목록이 오기 전에 이미 원래 목소리가 나오는 중

  resolveFetch({ ok: true, status: 200, json: async () => ({ pages: { 1: dad(1), 2: dad(2) } }) });
  await flush();
  assert.equal(pressed(), 'false');
  sandbox.changePage(1);
  sandbox.toggleEbookAudio();
  await flush();
  assert.deepEqual(playLog, ['default_p1.mp3', 'default_p2.mp3']);

  document.getElementById('btnVoiceDad').click();
  assert.equal(pressed(), 'true');
  assert.equal(audio.src, dad(2));
  sandbox.changePage(-1);
  assert.equal(audio.src, dad(1), '고른 뒤에는 쪽을 넘겨도 아빠 목소리');
  sandbox.initStorybook(SAMPLE_BOOK);
  assert.equal(audio.src, 'default_p1.mp3', '책을 다시 열면 원래 목소리');
});

test('재생 중에 목소리를 바꾸면 즉시 새 목소리로 다시 재생하고 선택을 기기에 저장하지 않는다', async () => {
  const dadP1 = 'https://minmin-notion.awslike6.workers.dev/api/family-media/s/1999999999/sig/media/story-voice/korean_1_2_4_b1/p01-eeeeeeeeee.mp3';
  const { sandbox, document, playLog, store } = createStorybookEnv({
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
  assert.equal('storybook_voice_pref' in store, false);
});

test('아빠와 민서 목소리가 함께 있으면 각각 골라 듣고, 한 목소리만 있으면 그 단추만 나온다', async () => {
  const url = (who, n) => `https://example.test/${who}/p0${n}.mp3`;
  const reply = (body) => async () => ({ ok: true, status: 200, json: async () => body });
  const { sandbox, document, audio } = createStorybookEnv({
    failSrcs: new Set([url('dad', 2)]),
    fetchImpl: reply({ voices: { dad: { 1: url('dad', 1), 2: url('dad', 2) }, minseo: { 1: url('minseo', 1), 2: url('minseo', 2) }, mom: { 1: 'x' } }, pages: { 1: url('dad', 1) } }),
  });
  const buttons = (doc) => doc.getElementById('voiceToggleGroup').children.map((b) => b.id);
  sandbox.initStorybook(SAMPLE_BOOK); await flush();
  assert.deepEqual(buttons(document), ['btnVoiceDad', 'btnVoiceMinseo', 'btnVoiceDefault']);
  assert.equal(audio.src, 'default_p1.mp3');
  document.getElementById('btnVoiceMinseo').click();
  assert.equal(audio.src, url('minseo', 1));
  document.getElementById('btnVoiceDad').click();
  assert.equal(audio.src, url('dad', 1));
  assert.equal(document.getElementById('btnVoiceMinseo').getAttribute('aria-pressed'), 'false');
  sandbox.changePage(1); sandbox.toggleEbookAudio(); await flush();
  assert.equal(audio.src, 'default_p2.mp3', '아빠 음성이 실패한 쪽은 원래 목소리');
  document.getElementById('btnVoiceMinseo').click(); await flush();
  assert.equal(audio.src, url('minseo', 2), '아빠 음성의 실패가 민서 음성을 막지 않는다');

  const only = createStorybookEnv({ fetchImpl: reply({ voices: { minseo: { 1: url('minseo', 1) } }, pages: {} }) });
  only.sandbox.initStorybook(SAMPLE_BOOK); await flush();
  assert.deepEqual(buttons(only.document), ['btnVoiceMinseo', 'btnVoiceDefault']);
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

// ---- 실제 브라우저처럼 play()가 늦게 끝나는 경우 (2026-12-31 검토에서 화면으로 재현한 것) ----
const dadUrl = (n) => `https://example.test/story-voice/p0${n}.mp3`;
const dadFetch = async () => ({ ok: true, status: 200, json: async () => ({ pages: { 1: dadUrl(1), 2: dadUrl(2), 3: dadUrl(3) } }) });
const named = (name) => Object.assign(new Error(name), { name });

async function openDadBook(includeVoice = true) {
  const env = createStorybookEnv({ fetchImpl: dadFetch, includeVoice });
  env.srcSets = [];
  let src = '';
  Object.defineProperty(env.audio, 'src', { get: () => src, set: (v) => { src = v; env.srcSets.push(v); } });
  env.pending = [];
  env.audio.play = () => {
    env.playLog.push(src); env.audio.paused = false;
    return new Promise((resolve, reject) => env.pending.push({ resolve, reject }));
  };
  env.sandbox.initStorybook(SAMPLE_BOOK);
  await flush();
  env.sandbox.StorybookVoice?.setMode('dad');
  return env;
}

test('멈췄다가 다시 누르면 소리를 새로 넣지 않고 멈춘 곳부터 잇는다 (목소리 부품이 없는 책도)', async () => {
  for (const includeVoice of [true, false]) {
    const { sandbox, srcSets, pending, playLog } = await openDadBook(includeVoice);
    sandbox.toggleEbookAudio(); pending[0].resolve(); await flush();
    const before = srcSets.length;
    sandbox.toggleEbookAudio(); // 멈춤
    sandbox.toggleEbookAudio(); // 다시
    assert.equal(playLog.length, 2);
    assert.equal(srcSets.length, before);
  }
});

test('읽어 오는 중에 쪽을 넘기면 옛 쪽의 중단이 새 쪽을 실패로 만들거나 저절로 틀지 않는다', async () => {
  const { sandbox, audio, pending, playLog } = await openDadBook();
  sandbox.toggleEbookAudio();
  sandbox.changePage(1);
  pending[0].reject(named('AbortError')); await flush();
  assert.equal(audio.src, dadUrl(2));
  assert.equal(playLog.length, 1);
  sandbox.changePage(-1);
  assert.equal(audio.src, dadUrl(1));
});

test('누르지 않은 쪽의 음성을 못 읽어도 저절로 재생하지 않고, 누르면 원래 음성이 나온다', async () => {
  const { sandbox, audio, pending, playLog } = await openDadBook();
  audio.onerror(); await flush();
  assert.equal(playLog.length, 0);
  sandbox.toggleEbookAudio(); pending[0].reject(named('NotSupportedError')); await flush();
  assert.deepEqual(playLog, [dadUrl(1), 'default_p1.mp3']);
});

test('실패가 오류 신호와 재생 거부로 두 번 와도 연속 낭독은 원래 음성으로 계속된다', async () => {
  const { sandbox, document, audio, pending, playLog } = await openDadBook();
  sandbox.setViewerMode('webtoon');
  sandbox.toggleContinuousPlay();
  audio.onerror();
  pending[0].reject(named('NotSupportedError')); await flush();
  pending[1].resolve(); await flush();
  assert.deepEqual(playLog, [dadUrl(1), 'default_p1.mp3']);
  assert.equal(document.getElementById('continuousText').textContent, '연속 낭독 중지');
  audio.onended();
  assert.equal(playLog[2], dadUrl(2));
});

test('브라우저가 자동 재생을 막은 것은 음성 실패로 치지 않는다', async () => {
  const { sandbox, audio, pending, playLog } = await openDadBook();
  sandbox.toggleEbookAudio(); audio.paused = true;
  pending[0].reject(named('NotAllowedError')); await flush();
  sandbox.toggleEbookAudio();
  assert.deepEqual(playLog, [dadUrl(1), dadUrl(1)]);
});

test('목소리 단추가 없는 책의 폰 화면 배치는 바꾸지 않는다', () => {
  const css = readFileSync(new URL('../kids/css/storybook_viewer.css', import.meta.url), 'utf8');
  assert.doesNotMatch(css, /^\s*\.webtoon-sticky-bar\s*\{[^}]*position:\s*static/m);
  assert.match(css, /\.has-voice \.webtoon-sticky-bar/);
});

test('동화 목록: 책 번호가 실제 동화 자료의 책ID와 모두 맞고, 음성이 있는 책만 표시한다', async () => {
  const read = (rel) => readFileSync(new URL(`../kids/${rel}`, import.meta.url), 'utf8');
  const make = async (familyKey, fetchImpl) => {
    const env = createStorybookEnv({ familyKey, fetchImpl });
    vm.runInContext(read('js/korean_storybook.js'), env.sandbox);
    const root = { innerHTML: '', marks: [], querySelectorAll() {
      this.marks = [...this.innerHTML.matchAll(/data-voice-book="([^"]+)" hidden/g)].map((m) => ({ dataset: { voiceBook: m[1] }, hidden: true }));
      return this.marks;
    } };
    const before = env.fetchCalls.length;
    env.sandbox.KoreanStorybook.setTab('all');
    env.sandbox.KoreanStorybook.renderLibrary(root);
    await new Promise((r) => setTimeout(r, 0));
    return { env, root, calls: env.fetchCalls.slice(before), shown: root.marks.filter((m) => !m.hidden).map((m) => m.dataset.voiceBook) };
  };
  const ok = async () => ({ ok: true, json: async () => ({ books: { korean_1_2_4_b1: ['dad'], korean_1_2_1_b1: ['minseo'], korean_1_2_1_b2: ['other'] } }) });
  const { env, root, calls, shown } = await make('fake-family-key', ok);
  const realIds = env.sandbox.KoreanStorybook.catalog.map((book) => {
    const file = read(`subjects/korean/${book.link}`).match(/data\/(story_[\w]+\.js)/)[1];
    return read(`subjects/korean/data/${file}`).match(/\bid:\s*"([^"]+)"/)[1];
  });
  assert.deepEqual(root.marks.map((m) => m.dataset.voiceBook).sort(), [...realIds].sort());
  assert.deepEqual(shown, ['korean_1_2_1_b1', 'korean_1_2_4_b1']);
  assert.match(root.marks.find((m) => m.dataset.voiceBook === 'korean_1_2_1_b1').textContent, /민서 목소리$/);
  assert.match(calls[0].url, /\/api\/family-media\/story-voice$/);

  const noKey = await make('', ok);
  assert.equal(noKey.calls.length, 0, '키가 없으면 묻지 않는다');
  assert.deepEqual(noKey.shown, []);
  assert.deepEqual((await make('fake-family-key', async () => { throw new Error('offline'); })).shown, []);
});
