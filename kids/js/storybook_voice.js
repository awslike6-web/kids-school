/**
 * 🎙️ storybook_voice.js — 동화책 아빠 목소리 / 원래 목소리 전환 모듈
 * - 명세: docs/korean_spec.md §3
 * - 가족 키가 있는 기기에서만 백그라운드로 이 책의 아빠 음성 목록을 받는다.
 * - 키가 없거나 오프라인이거나 음성이 없는 책이면 조용히 숨고 원래 동화를 그대로 재생한다.
 * - 서명 주소는 기기(localStorage)에 저장하지 않고, 목소리 선택('dad' | 'default')만 기억한다.
 */
(function () {
  'use strict';

  const DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  const PREF_KEY = 'storybook_voice_pref';
  const FAMILY_KEY_STORAGE = 'FAMILY_ACCESS_KEY';
  const BOOK_ID_RE = /^[a-z0-9_-]{1,64}$/;

  let currentBookId = '';
  let voicePages = null; // { "1": "https://.../s/.../p01-....mp3", ... } (메모리 전용)
  let failedPages = new Set();
  let currentMode = readSavedMode();
  let activeHooks = null;
  let attachSeq = 0;

  function safeStorageGet(key) {
    try { return (typeof localStorage !== 'undefined' && localStorage.getItem(key)) || ''; }
    catch { return ''; }
  }

  function safeStorageSet(key, val) {
    try { if (typeof localStorage !== 'undefined') localStorage.setItem(key, val); }
    catch { /* 저장소 제한 환경 무시 */ }
  }

  function readSavedMode() {
    return safeStorageGet(PREF_KEY) === 'dad' ? 'dad' : 'default';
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
    return Boolean(voicePages && Object.keys(voicePages).length > 0);
  }

  function getMode() {
    return isAvailable() ? currentMode : 'default';
  }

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

    const btnDad = document.createElement('button');
    btnDad.id = 'btnVoiceDad';
    btnDad.type = 'button';
    btnDad.className = 'voice-toggle-btn';
    btnDad.textContent = '🎙️ 아빠 목소리';
    btnDad.addEventListener('click', () => setMode('dad'));

    const btnDef = document.createElement('button');
    btnDef.id = 'btnVoiceDefault';
    btnDef.type = 'button';
    btnDef.className = 'voice-toggle-btn';
    btnDef.textContent = '🔊 원래 목소리';
    btnDef.addEventListener('click', () => setMode('default'));

    group.appendChild(btnDad);
    group.appendChild(btnDef);

    const viewTabs = topBar.querySelector('.view-mode-tabs');
    if (viewTabs) topBar.insertBefore(group, viewTabs);
    else topBar.appendChild(group);

    syncToggleUi();
  }

  function syncToggleUi() {
    if (typeof document === 'undefined') return;
    const btnDad = document.getElementById('btnVoiceDad');
    const btnDef = document.getElementById('btnVoiceDefault');
    if (!btnDad || !btnDef) return;
    const dadOn = currentMode === 'dad';
    btnDad.classList.toggle('active', dadOn);
    btnDef.classList.toggle('active', !dadOn);
    btnDad.setAttribute('aria-pressed', dadOn ? 'true' : 'false');
    btnDef.setAttribute('aria-pressed', dadOn ? 'false' : 'true');
  }

  function setMode(mode) {
    const next = mode === 'dad' ? 'dad' : 'default';
    const changed = next !== currentMode;
    currentMode = next;
    safeStorageSet(PREF_KEY, next);
    if (next === 'dad') failedPages.clear();
    syncToggleUi();
    if (changed && activeHooks && typeof activeHooks.onVoiceChange === 'function') {
      activeHooks.onVoiceChange(next);
    }
  }

  function resolveAudio(item, fallbackSrc, lang) {
    const fallback = fallbackSrc || '';
    if (!item || !isAvailable() || currentMode !== 'dad' || lang === 'eng') {
      return { src: fallback, isDad: false, fallback: '' };
    }
    const pageKey = String(item.page);
    const dadSrc = voicePages[pageKey];
    if (typeof dadSrc === 'string' && dadSrc && !failedPages.has(pageKey)) {
      return { src: dadSrc, isDad: true, fallback };
    }
    return { src: fallback, isDad: false, fallback: '' };
  }

  function markFailed(pageNo) {
    if (pageNo != null) failedPages.add(String(pageNo));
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
      if (seq !== attachSeq || !data || !data.pages || typeof data.pages !== 'object' || Array.isArray(data.pages)) return;
      const clean = {};
      for (const [k, v] of Object.entries(data.pages)) {
        if (/^\d{1,3}$/.test(k) && typeof v === 'string' && v.trim()) {
          clean[k] = v.trim();
        }
      }
      if (Object.keys(clean).length === 0) return;
      voicePages = clean;
      failedPages.clear();
      renderToggleUi();
      if (activeHooks && typeof activeHooks.onReady === 'function') {
        activeHooks.onReady(currentMode);
      }
    } catch {
      // 네트워크 오류·시간 초과는 아이에게 알리지 않고 원래 목소리로 조용히 이어간다
    }
  }

  // 가족 음성이 있는 책 목록 { 책ID: ['dad'] }. 키가 없거나 받지 못하면 빈 목록이고, 아이에게 알리지 않는다.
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
    voicePages = null;
    failedPages = new Set();
    currentMode = readSavedMode();
    activeHooks = hooks || null;
    currentBookId = (book && typeof book.id === 'string') ? book.id.trim() : '';

    renderToggleUi();
    if (!BOOK_ID_RE.test(currentBookId)) return Promise.resolve();
    return fetchBookVoice(currentBookId, seq);
  }

  window.StorybookVoice = {
    attach,
    listBooks,
    resolveAudio,
    markFailed,
    getMode,
    setMode,
    isAvailable,
  };
})();
