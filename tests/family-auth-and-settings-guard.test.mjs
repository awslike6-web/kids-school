// 가족 인증(X-Family-Key) 3대 단독 모듈 + config.js + 설정창 CSS 누락 방지 가드 (2026-12-03)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

function read(rel) {
  return fs.readFileSync(path.join(ROOT, rel), 'utf8');
}

function makeStorage(initial = {}) {
  const obj = Object.assign(Object.create(null), initial);
  Object.defineProperties(obj, {
    length: { get() { return Object.keys(obj).length; }, enumerable: false },
    key: { value(i) { return Object.keys(obj)[i] ?? null; }, enumerable: false },
    getItem: { value(k) { return Object.prototype.hasOwnProperty.call(obj, k) ? obj[k] : null; }, enumerable: false },
    setItem: { value(k, v) { obj[String(k)] = String(v); }, enumerable: false },
    removeItem: { value(k) { delete obj[String(k)]; }, enumerable: false },
    clear: { value() { for (const k of Object.keys(obj)) delete obj[k]; }, enumerable: false }
  });
  return obj;
}

function headerGet(raw, name) {
  return new Headers(raw || undefined).get(name);
}

function walkHtml(dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name.startsWith('.') || ['node_modules', 'archive', 'scratch'].includes(entry.name)) continue;
      if (full.endsWith(path.join('tests', 'fixtures'))) continue;
      walkHtml(full, out);
    } else if (entry.name.endsWith('.html')) {
      out.push(path.relative(ROOT, full).replace(/\\/g, '/'));
    }
  }
  return out;
}

test('설정창(SettingsManager.openModal) 진입 HTML은 fairy-settings-modal.css를 정적으로 로드한다', () => {
  const htmlFiles = walkHtml(ROOT);
  const missingCss = [];
  const checked = [];

  for (const rel of htmlFiles) {
    const html = read(rel);
    const opensModal = /subject-room-hub\.js|lobby_controller\.js|SettingsManager\.openModal/.test(html);
    if (!opensModal) continue;
    checked.push(rel);
    if (!/fairy-settings-modal\.css/.test(html)) {
      missingCss.push(rel);
    }
  }

  // 화면 수는 고정하지 않는다(화면을 합치면 깨지는 숫자 고정, 2026-12-06 삭제). 탐지가 아예 안 되는 것만 막는다.
  assert.ok(checked.length > 0, '설정창 진입 HTML을 하나도 찾지 못했습니다(탐지 정규식 확인)');
  assert.deepEqual(missingCss, [], `fairy-settings-modal.css 누락 HTML: ${missingCss.join(', ')}`);
});

test('kids/config.js FamilyAuth: 빈 저장소에서 #family_key= 해시 미처리 및 prompt/alert 0회 보장', async () => {
  const emptyStore = makeStorage({});
  const nativeCalls = { prompt: 0, alert: 0, confirm: 0 };
  const calls = [];
  const fakeWindow = {
    location: { href: 'https://awslike6-web.github.io/kids-school/lobby.html#family_key=leaked-hash', hash: '#family_key=leaked-hash' },
    localStorage: emptyStore,
    prompt: () => { nativeCalls.prompt++; return null; },
    alert: () => { nativeCalls.alert++; },
    confirm: () => { nativeCalls.confirm++; return false; },
    URL,
    console,
    setTimeout,
    clearTimeout,
    fetch: async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      calls.push({
        url,
        method: init?.method || 'GET',
        key: headerGet(init?.headers, 'x-family-key'),
        silentHdr: headerGet(init?.headers, 'x-silent-auth'),
        hasSilentProp: Boolean(init && 'familyAuthSilent' in init)
      });
      return { ok: false, status: 401, json: async () => ({ error: 'Unauthorized' }) };
    }
  };
  fakeWindow.window = fakeWindow;
  // Headers 미정의 환경에서도 동작하는지 함께 검증
  const ctx = vm.createContext(fakeWindow);
  vm.runInContext(read('kids/config.js'), ctx);

  // 1) 빈 저장소에서도 URL 해시(#family_key=...)는 자동 등록하지 않는다
  assert.equal(emptyStore.getItem('FAMILY_ACCESS_KEY'), null);
  assert.equal(fakeWindow.FamilyAuth.getKey(), '');

  // 2) 백그라운드 요청(familyAuthSilent / 학습활동_ 본문 / X-Silent-Auth) 모두 prompt 0회 + 401 시 확인 필요 표시
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/pages', {
    method: 'POST',
    familyAuthSilent: true,
    body: '{}'
  });
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/pages', {
    method: 'POST',
    body: JSON.stringify({ title: '학습활동_123' })
  });
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/pages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Silent-Auth': '1' },
    body: '{}'
  });

  assert.deepEqual(nativeCalls, { prompt: 0, alert: 0, confirm: 0 });
  assert.equal(calls[0].hasSilentProp, false);
  assert.equal(calls[2].silentHdr, null);
  assert.ok(fakeWindow.FamilyAuth.renderSettingsSection().includes('확인 필요'));

  // 3) localStorage가 throw해도 memKey 폴백으로 키 유지
  const throwingStore = {
    getItem() { throw new Error('QuotaExceeded'); },
    setItem() { throw new Error('QuotaExceeded'); },
    removeItem() { throw new Error('QuotaExceeded'); }
  };
  fakeWindow.localStorage = throwingStore;
  fakeWindow.FamilyAuth.setKey('mem-only-key', { flush: false });
  assert.equal(fakeWindow.FamilyAuth.getKey(), 'mem-only-key');
});

test('kids/config.js FamilyAuth: X-Family-Key 자동 부착 범위 및 설정창 렌더', async () => {
  const store = makeStorage({ FAMILY_ACCESS_KEY: 'fam-secret-01' });
  const calls = [];
  const fakeWindow = {
    location: { href: 'https://awslike6-web.github.io/kids-school/lobby.html' },
    localStorage: store,
    Headers,
    URL,
    console,
    setTimeout,
    clearTimeout,
    fetch: async (input, init) => {
      const url = typeof input === 'string' ? input : input.url;
      calls.push({ url, method: init?.method || 'GET', key: headerGet(init?.headers, 'x-family-key') });
      return { ok: true, status: 200, json: async () => ({ results: [] }) };
    }
  };
  fakeWindow.window = fakeWindow;

  const ctx = vm.createContext(fakeWindow);
  vm.runInContext(read('kids/config.js'), ctx);

  assert.ok(fakeWindow.FamilyAuth.renderSettingsSection().includes('id="familyAccessKeyInput"'));
  assert.ok(fakeWindow.FamilyAuth.renderSettingsSection().includes('autocomplete="new-password"'));

  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/databases/abc/query', { method: 'POST', body: '{}' });
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/pages/1', { method: 'PATCH', body: '{}' });
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/api/tts?text=hi', { method: 'GET' });
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/pages/1', { method: 'GET' });
  await fakeWindow.fetch('https://minmin-notion.awslike6.workers.dev/v1/gemini', { method: 'POST', body: '{}' });
  await fakeWindow.fetch('https://example.com/v1/pages', { method: 'POST', body: '{}' });

  assert.equal(calls[0].key, 'fam-secret-01');
  assert.equal(calls[1].key, 'fam-secret-01');
  assert.equal(calls[2].key, 'fam-secret-01');
  assert.equal(calls[3].key, null);
  assert.equal(calls[4].key, null);
  assert.equal(calls[5].key, null);

  // 키 저장 시 4대 오프라인 대기열(StudyActivity · MinminRewardGrant · StudyLogStore · LearningLog) 모두 즉시 플러시
  const flushed = [];
  fakeWindow.StudyActivity = { flush: () => flushed.push('StudyActivity') };
  fakeWindow.MinminRewardGrant = { flushQueue: () => flushed.push('MinminRewardGrant') };
  fakeWindow.StudyLogStore = { flushQueue: () => flushed.push('StudyLogStore') };
  fakeWindow.LearningLog = { flush: () => flushed.push('LearningLog') };
  fakeWindow.FamilyAuth.setKey('fam-secret-02');
  assert.deepEqual(flushed, ['StudyActivity', 'MinminRewardGrant', 'StudyLogStore', 'LearningLog']);
});

test('kids/core/reward-grant.js: config.js 없이도 localStorage 키로 X-Family-Key 전송', async () => {
  const store = makeStorage({
    FAMILY_ACCESS_KEY: 'fam-reward-key',
    currentUser: 'daughter',
    currentTheme: '슬라임'
  });
  const calls = [];
  const fakeWindow = {
    location: { pathname: '/kids-school/kids/subjects/korean/korean.html' },
    currentSubject: '국어',
    localStorage: store,
    addEventListener: () => {},
    console,
    Date,
    Math,
    Number,
    JSON,
    setTimeout,
    clearTimeout,
    calculateLevelInfo: () => ({ level: 1, exp: 0, nextLevelExp: 100 }),
    fetch: async (url, init) => {
      calls.push({ url, method: init?.method, key: headerGet(init?.headers, 'x-family-key') });
      if (url.includes('/query')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{
              id: 'page-1',
              properties: {
                '하리보 젤리 개수': { number: 10 },
                '국어 경험치': { number: 20 },
                '오늘 획득_국어': { number: 0 }
              }
            }]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ id: 'page-1' }) };
    }
  };
  fakeWindow.window = fakeWindow;

  const ctx = vm.createContext(fakeWindow);
  vm.runInContext(read('kids/core/reward-grant.js'), ctx);

  const ok = await fakeWindow.MinminRewardGrant.grant(3, true, null, {
    childName: '민서',
    currentTheme: '슬라임',
    subject: '국어',
    createdAt: Date.now()
  });

  assert.equal(ok, true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].key, 'fam-reward-key');
  assert.equal(calls[1].key, 'fam-reward-key');
});

test('kids/core/study-activity.js: config.js 없이도 localStorage 키로 X-Family-Key 전송', async () => {
  const queueKey = 'GUARDIAN_STUDY_V2_QUEUE_minseo_test_batch';
  const store = makeStorage({
    FAMILY_ACCESS_KEY: 'fam-study-key',
    currentUser: 'daughter',
    [queueKey]: JSON.stringify({
      v: 3,
      id: 'batch_01',
      kind: 'study',
      child: '민서',
      subject: '국어',
      day: '2026-12-03',
      ranges: [[1796256000000, 1796256060000]],
      answers: []
    })
  });
  const calls = [];
  const doc = {
    visibilityState: 'visible',
    hidden: false,
    hasFocus: () => true,
    getElementById: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {}
  };
  const fakeWindow = {
    location: { pathname: '/kids-school/quest_runner.html', search: '?user=minseo' },
    document: doc,
    localStorage: store,
    performance: { now: () => 1000 },
    navigator: { onLine: true },
    crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000001' },
    addEventListener: () => {},
    setInterval: () => 1,
    clearInterval: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
    console,
    Date,
    Math,
    JSON,
    URLSearchParams,
    AbortSignal: { timeout: () => undefined },
    fetch: async (url, init) => {
      calls.push({ url, method: init?.method, key: headerGet(init?.headers, 'x-family-key'), silent: init?.familyAuthSilent });
      if (url.includes('/query')) {
        return { ok: true, status: 200, json: async () => ({ results: [] }) };
      }
      return { ok: true, status: 200, json: async () => ({ id: 'created-1' }) };
    }
  };
  fakeWindow.window = fakeWindow;

  const ctx = vm.createContext(fakeWindow);
  vm.runInContext(read('kids/core/study-activity.js'), ctx);

  await fakeWindow.StudyActivity.flush();
  assert.equal(calls.length, 2);
  assert.equal(calls[0].key, 'fam-study-key');
  assert.equal(calls[1].key, 'fam-study-key');
  assert.equal(calls[0].silent, true);
});

test('kids/js/storybook_engine.js: MinminRewardGrant 경유로 ?force=true 최신 조회 및 X-Family-Key 전송', async () => {
  const store = makeStorage({ FAMILY_ACCESS_KEY: 'fam-story-key', currentUser: 'daughter', currentTheme: '슬라임' });
  const calls = [];
  const doc = {
    readyState: 'loading',
    scripts: [],
    head: { appendChild: () => {} },
    createElement: () => ({}),
    addEventListener: () => {},
    getElementById: () => null,
    querySelectorAll: () => []
  };
  const fakeWindow = {
    location: { pathname: '/kids-school/kids/subjects/korean/story.html', search: '' },
    document: doc,
    localStorage: store,
    addEventListener: () => {},
    console,
    Date,
    Math,
    Number,
    JSON,
    URLSearchParams,
    setTimeout,
    clearTimeout,
    calculateLevelInfo: () => ({ level: 1, exp: 0, nextLevelExp: 100 }),
    fetch: async (url, init) => {
      calls.push({ url, method: init?.method, key: headerGet(init?.headers, 'x-family-key'), ua: headerGet(init?.headers, 'user-agent') });
      if (url.includes('/query')) {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            results: [{
              id: 'story-inv-1',
              properties: {
                '하리보 젤리 개수': { number: 5 },
                '국어 경험치': { number: 10 },
                '오늘 획득_국어': { number: 0 }
              }
            }]
          })
        };
      }
      return { ok: true, status: 200, json: async () => ({ id: 'story-inv-1' }) };
    }
  };
  fakeWindow.window = fakeWindow;

  const ctx = vm.createContext(fakeWindow);
  vm.runInContext(read('kids/core/reward-grant.js'), ctx);
  vm.runInContext(read('kids/js/storybook_engine.js'), ctx);

  const ok = await fakeWindow.dispenseStorybookReward('민서', '국어', 3);
  assert.equal(ok, true);
  assert.equal(calls.length, 2);
  assert.ok(calls[0].url.includes('?force=true'), `묵은 캐시 방지를 위해 ?force=true 필요: ${calls[0].url}`);
  assert.equal(calls[0].key, 'fam-story-key');
  assert.equal(calls[1].key, 'fam-story-key');
  assert.equal(calls[0].ua, null);
});
