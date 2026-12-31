/**
 * 🎙️ storybook_voice.js — 동화책 가족 목소리(아빠·민서) / 원래 목소리 전환 모듈
 * - 명세: docs/korean_spec.md §3
 * - 가족 키가 있는 기기에서만 백그라운드로 이 책의 가족 음성 목록을 받는다.
 * - 키가 없거나 오프라인이거나 음성이 없는 책이면 조용히 숨고 원래 동화를 그대로 재생한다.
 * - 책을 열면 늘 원래 목소리로 시작하고, 누르면 그 책을 보는 동안만 바뀐다. 목소리 선택과 서명 주소는 기기에 저장하지 않는다.
 */
(function () {
  'use strict';

  const DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  const FAMILY_KEY_STORAGE = 'FAMILY_ACCESS_KEY';
  const BOOK_ID_RE = /^[a-z0-9_-]{1,64}$/;

  let currentBookId = '';
  const LABELS = { dad: '🎙️ 아빠 목소리', minseo: '🎀 민서 목소리' }; // 단추·표시 순서
  let voices = {}; // { dad: { "1": "https://.../p01-....mp3" }, minseo: {...} } (메모리 전용)
  let failedPages = new Set(); // "목소리:쪽"
  let currentMode = 'default';
  let activeHooks = null;
  let attachSeq = 0;

  function safeStorageGet(key) {
    try { return (typeof localStorage !== 'undefined' && localStorage.getItem(key)) || ''; }
    catch { return ''; }
  }

  function getFamilyKey() {
    if (window.FamilyAuth && typeof window.FamilyAuth.getKey === 'function') {
      const k = window.FamilyAuth.getKey();
      if (k) return String(k).trim();
    }
    return safeStorageGet(FAMILY_KEY_STORAGE).trim();
  }

  function getProxyBase() {
    const base = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG && APP_CONFIG.WORKER_PROXY_URL) || DEFAULT_PROXY;
    return String(base).replace(/\/+$/, '');
  }

  function isAvailable() {
    return Object.keys(voices).length > 0;
  }

  function getMode() {
    return isAvailable() ? currentMode : 'default';
  }

  // 이 책에 있는 가족 목소리 + 원래 목소리
  const shownModes = () => [...Object.keys(LABELS).filter((v) => voices[v]), 'default'];
  const buttonId = (mode) => `btnVoice${mode[0].toUpperCase()}${mode.slice(1)}`;

  function renderToggleUi() {
    if (typeof document === 'undefined') return;
    const existing = document.getElementById('voiceToggleGroup');
    if (existing) existing.remove();
    document.body.classList.toggle('has-voice', isAvailable()); // 폰에서 이 책만 상단바 배치를 바꾼다
    if (!isAvailable()) return;

    const topBar = document.querySelector('.top-bar');
    if (!topBar) return;

    const group = document.createElement('div');
    group.id = 'voiceToggleGroup';
    group.className = 'voice-toggle-group';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', '읽어 주는 목소리 선택');

    for (const mode of shownModes()) {
      const btn = document.createElement('button');
      btn.id = buttonId(mode);
      btn.type = 'button';
      btn.className = 'voice-toggle-btn';
      btn.textContent = LABELS[mode] || '🔊 원래 목소리';
      btn.addEventListener('click', () => setMode(mode));
      group.appendChild(btn);
    }

    const viewTabs = topBar.querySelector('.view-mode-tabs');
    if (viewTabs) topBar.insertBefore(group, viewTabs);
    else topBar.appendChild(group);

    syncToggleUi();
  }

  function syncToggleUi() {
    if (typeof document === 'undefined') return;
    for (const mode of shownModes()) {
      const btn = document.getElementById(buttonId(mode));
      if (!btn) continue;
      btn.classList.toggle('active', mode === currentMode);
      btn.setAttribute('aria-pressed', mode === currentMode ? 'true' : 'false');
    }
  }

  function setMode(mode) {
    const next = voices[mode] ? mode : 'default';
    const changed = next !== currentMode;
    currentMode = next;
    if (next !== 'default') failedPages.clear();
    syncToggleUi();
    if (changed && activeHooks && typeof activeHooks.onVoiceChange === 'function') {
      activeHooks.onVoiceChange(next);
    }
  }

  // isDad: 엔진과 맺은 이름. 「가족 목소리라서 실패하면 fallback으로 이어야 한다」는 뜻이며 민서 목소리도 true다
  function resolveAudio(item, fallbackSrc, lang) {
    const fallback = fallbackSrc || '';
    if (!item || !voices[currentMode] || lang === 'eng') {
      return { src: fallback, isDad: false, fallback: '' };
    }
    const pageKey = String(item.page);
    const familySrc = voices[currentMode][pageKey];
    if (familySrc && !failedPages.has(`${currentMode}:${pageKey}`)) {
      return { src: familySrc, isDad: true, fallback };
    }
    return { src: fallback, isDad: false, fallback: '' };
  }

  function markFailed(pageNo) {
    if (pageNo != null) failedPages.add(`${currentMode}:${pageNo}`);
  }

  function cleanPages(pages) {
    if (!pages || typeof pages !== 'object' || Array.isArray(pages)) return {};
    return Object.fromEntries(Object.entries(pages)
      .filter(([k, v]) => /^\d{1,3}$/.test(k) && typeof v === 'string' && v.trim())
      .map(([k, v]) => [k, v.trim()]));
  }

  async function fetchBookVoice(bookId, seq) {
    const key = getFamilyKey();
    if (!key || typeof fetch !== 'function') return;
    try {
      const res = await fetch(`${getProxyBase()}/api/family-media/story-voice/${encodeURIComponent(bookId)}`, {
        headers: { 'X-Family-Key': key },
        cache: 'no-store',
      });
      if (seq !== attachSeq || !res || !res.ok) return;
      const data = await res.json();
      if (seq !== attachSeq || !data) return;
      const found = {};
      for (const voice of Object.keys(LABELS)) {
        const pages = cleanPages(data.voices ? data.voices[voice] : (voice === 'dad' && data.pages));
        if (Object.keys(pages).length) found[voice] = pages;
      }
      if (!Object.keys(found).length) return;
      voices = found;
      failedPages.clear();
      renderToggleUi();
      if (activeHooks && typeof activeHooks.onReady === 'function') {
        activeHooks.onReady(currentMode);
      }
    } catch {
      // 네트워크 오류·시간 초과는 아이에게 알리지 않고 원래 목소리로 조용히 이어간다
    }
  }

  // 가족 음성이 있는 책 목록 { 책ID: ['dad', 'minseo'] }. 키가 없거나 받지 못하면 빈 목록이고, 아이에게 알리지 않는다.
  async function listBooks() {
    const key = getFamilyKey();
    if (!key || typeof fetch !== 'function') return {};
    try {
      const res = await fetch(`${getProxyBase()}/api/family-media/story-voice`, {
        headers: { 'X-Family-Key': key }, cache: 'no-store', familyAuthSilent: true,
      });
      const data = res && res.ok ? await res.json() : null;
      return (data && data.books && typeof data.books === 'object') ? data.books : {};
    } catch { return {}; }
  }

  function attach(book, hooks) {
    attachSeq += 1;
    const seq = attachSeq;
    voices = {};
    failedPages = new Set();
    currentMode = 'default';
    activeHooks = hooks || null;
    currentBookId = (book && typeof book.id === 'string') ? book.id.trim() : '';

    renderToggleUi();
    if (!BOOK_ID_RE.test(currentBookId)) return Promise.resolve();
    return fetchBookVoice(currentBookId, seq);
  }

  window.StorybookVoice = {
    LABELS,
    attach,
    listBooks,
    resolveAudio,
    markFailed,
    getMode,
    setMode,
    isAvailable,
  };
})();
