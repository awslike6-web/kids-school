// 📄 kids/core/bgm-player.js (김s 공부방 공간별 BGM 재생기 · 확장형 트랙 카탈로그 · TTS 자동 덕킹)
// - 상세 명세: docs/bgm_system_spec.md
// - 저장소: localStorage('KIDS_BGM_PREFS_{son|daughter}') / sessionStorage('KIDS_BGM_STATE')
//   (노션 학습설정 스키마는 변경하지 않는다)
(function (root) {
  'use strict';

  // =========================================================================
  // 1. 🎵 확장형 트랙 카탈로그 (새 MP3 배치 후 배열에 1줄만 추가)
  //    - src: 상대 파일명('minsu_default.mp3') → kids/assets/audio/bgm/ 기준
  //           또는 절대 URL('https://raw.githubusercontent.com/.../bgm.mp3')
  //    - available: false → MP3 미배치(준비중) 항목. 파일 배치 후 true(또는 생략)
  // =========================================================================
  const TRACK_CATALOG = [
    { id: 'minsu_default', title: 'Gentle Horizons', tag: '민수 기본', src: 'minsu_default.mp3', defaultFor: 'minsu' },
    { id: 'minsu_blocks', title: 'Peaceful Blocks', tag: '민수 추천', src: 'minsu_blocks.mp3' },
    { id: 'minseo_default', title: 'Cozy Lobby', tag: '민서 기본', src: 'minseo_default.mp3', defaultFor: 'minseo' },
    { id: 'common_default', title: 'Gentle Focus', tag: '공용 기본', src: 'common_default.mp3', defaultFor: 'common' }
  ];

  const PREFS_KEY_PREFIX = 'KIDS_BGM_PREFS_';
  const SESSION_STATE_KEY = 'KIDS_BGM_STATE';
  const RESUME_WINDOW_MS = 15000;
  const BASE_VOLUME = 0.18;
  const DUCK_VOLUME = 0.03;
  const FADE_START_MS = 600;
  const FADE_DUCK_MS = 250;
  const FADE_RECOVER_MS = 400;
  const TTS_UNDUCK_DEBOUNCE_MS = 350;
  const TTS_WATCHDOG_MS = 15000;
  const PREVIEW_DURATION_MS = 5000;

  // 최상위 실행 시점에 스크립트 경로 캡처 (이벤트 핸들러 안에서는 currentScript가 null)
  const CAPTURED_SCRIPT_SRC = (typeof document !== 'undefined' && document.currentScript && document.currentScript.src)
    ? document.currentScript.src : '';

  // =========================================================================
  // 2. 🧮 순수 로직 (Node 회귀 테스트에서 직접 import 검증)
  // =========================================================================

  /** 프로필 정규화 SSOT: 'son' | 'daughter' | null */
  function resolveProfile(storageUser, storageChild, search) {
    try {
      const u = (new URLSearchParams(search || '').get('user') || '').trim().toLowerCase();
      if (u === 'daughter' || u === 'minseo' || u === '민서') return 'daughter';
      if (u === 'son' || u === 'minsu' || u === '민수') return 'son';
    } catch (e) {}
    const uVal = String(storageUser || '').trim().toLowerCase();
    const cVal = String(storageChild || '').trim().toLowerCase();
    if (uVal === 'daughter' || cVal === 'minseo' || uVal === 'minseo') return 'daughter';
    if (uVal === 'son' || cVal === 'minsu' || uVal === 'minsu') return 'son';
    return null;
  }

  /** 페이지 채널 판별: 'profile' | 'common' | 'none' */
  function resolveChannel(bodyAttr, pathname) {
    const attr = String(bodyAttr || '').trim().toLowerCase();
    if (attr === 'profile' || attr === 'common' || attr === 'none') return attr;
    const path = String(pathname || '').toLowerCase().replace(/\\/g, '/');
    if (
      path.includes('/playground/theater/') || path.includes('quest_runner.html') ||
      path.includes('storybook') || path.includes('classcard') || path.includes('dictation')
    ) return 'none';
    if (
      path.includes('/subjects/art/art_studio.html') || path.includes('/common_space/family_mail.html') ||
      path.includes('/common_space/family_quiz.html') || path.includes('/common_space/gallery.html')
    ) return 'common';
    if (
      path.endsWith('/lobby.html') || path.endsWith('lobby.html') ||
      path.includes('/common_space/my-room.html') ||
      /\/subjects\/(korean|math|english|science|society|haru|art)\/(korean|math|english|science|society|haru|art)\.html$/.test(path)
    ) return 'profile';
    return 'none';
  }

  /** 채널 + 프로필 → 실제 공간 슬롯 ('minsu' | 'minseo' | 'common' | null) */
  function resolveSlot(channel, profile) {
    if (channel === 'common') return 'common';
    if (channel === 'profile') return profile === 'daughter' ? 'minseo' : 'minsu';
    return null;
  }

  /** 슬롯 → 사용자 prefs.slots 내부 키 ('self' | 'common') */
  function slotToPrefKey(slot) {
    return slot === 'common' ? 'common' : 'self';
  }

  /** 음원 경로 계산: 절대 URL은 그대로, 상대 파일명은 kids/assets/audio/bgm/ 기준 */
  function resolveAssetUrl(scriptSrc, trackSrc) {
    const src = String(trackSrc || '').trim();
    if (!src) return '';
    if (/^https?:\/\//i.test(src) || src.startsWith('data:') || src.startsWith('blob:')) return src;
    const cleanScript = String(scriptSrc || '').split('?')[0].split('#')[0];
    const idx = cleanScript.lastIndexOf('/core/');
    const rel = src.replace(/^\.?\//, '');
    return idx !== -1 ? `${cleanScript.slice(0, idx)}/assets/audio/bgm/${rel}` : `kids/assets/audio/bgm/${rel}`;
  }

  /** localStorage prefs 안전 파싱 및 기본값 병합 */
  function parsePrefs(raw) {
    const defaults = { enabled: true, slots: { self: null, common: null } };
    if (!raw) return defaults;
    try {
      const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      if (!parsed || typeof parsed !== 'object') return defaults;
      const s = parsed.slots && typeof parsed.slots === 'object' ? parsed.slots : {};
      return {
        enabled: parsed.enabled === undefined ? true : Boolean(parsed.enabled),
        slots: {
          self: typeof s.self === 'string' && s.self ? s.self : null,
          common: typeof s.common === 'string' && s.common ? s.common : null
        }
      };
    } catch (e) {
      return defaults;
    }
  }

  /** 트랙 결정 우선순위: 1) 사용자 지정곡 → 2) 슬롯 기본곡 → 3) null (루프·미배치·실패 방어) */
  function resolveTrack(prefs, slot, catalog, failedIds) {
    if (!slot || !Array.isArray(catalog)) return null;
    const failed = failedIds instanceof Set ? failedIds : new Set(failedIds || []);
    const isUsable = (t) => t && t.available !== false && !failed.has(t.id) && Boolean(t.src);
    const customId = prefs && prefs.slots ? prefs.slots[slotToPrefKey(slot)] : null;
    const customTrack = customId ? catalog.find((t) => t.id === customId) || null : null;
    if (isUsable(customTrack)) return customTrack;
    const defaultTrack = catalog.find((t) => t.defaultFor === slot) || null;
    return isUsable(defaultTrack) ? defaultTrack : null;
  }

  /** MPA 연속성 복원 여부 및 복원 시점 계산 */
  function shouldResumePlayback(rawState, trackId, now, duration) {
    if (!rawState || !trackId) return { resume: false, time: 0 };
    let state = rawState;
    if (typeof rawState === 'string') {
      try { state = JSON.parse(rawState); } catch (e) { return { resume: false, time: 0 }; }
    }
    if (!state || typeof state !== 'object' || state.trackId !== trackId) return { resume: false, time: 0 };
    const ts = Number(state.ts);
    const time = Number(state.time);
    const elapsed = Number(now) - ts;
    if (!isFinite(ts) || !isFinite(time) || time < 0 || elapsed < 0 || elapsed > RESUME_WINDOW_MS) {
      return { resume: false, time: 0 };
    }
    if (isFinite(duration) && duration > 0 && time >= duration) return { resume: false, time: 0 };
    return { resume: true, time };
  }

  /** 목표 볼륨 상태 함수 */
  function calcTargetVolume(opts) {
    if (!opts || !opts.enabled) return 0;
    if (opts.suspendReasons && opts.suspendReasons.size > 0) return 0;
    const base = typeof opts.baseVolume === 'number' ? opts.baseVolume : BASE_VOLUME;
    const duck = typeof opts.duckVolume === 'number' ? opts.duckVolume : DUCK_VOLUME;
    return (opts.duckReasons && opts.duckReasons.size > 0) ? duck : base;
  }

  /** MPA 이탈 시 sessionStorage 저장 여부 판단 (미재생·미리듣기·정지·실패 시 이월) */
  function shouldPersistState(flags) {
    return Boolean(flags && flags.hasStartedPlayback && !flags.isPreviewing && !flags.isFailed && (flags.suspendCount || 0) === 0);
  }

  // =========================================================================
  // 3. 🎧 브라우저 런타임 엔진
  // =========================================================================

  function createRuntime() {
    let audio = null;
    let previewAudio = null;
    let previewTimer = null;
    let previewTrackId = null;
    let channel = 'none';
    let profile = null;
    let slot = null;
    let activeTrack = null;
    let prefs = parsePrefs(null);
    let hasStartedPlayback = false;
    let pendingGesture = false;
    let isResetting = false;
    let isAudioFailed = false;
    let initialized = false;
    let volumeReadOnly = null;
    let fadeRafId = null;
    let unduckTtsTimer = null;
    let ttsWatchdogTimer = null;
    let dialogEl = null;
    let activeModalSlot = 'self';

    const failedIds = new Set();
    const duckReasons = new Set();
    const suspendReasons = new Set();

    function getScriptSrc() {
      if (CAPTURED_SCRIPT_SRC) return CAPTURED_SCRIPT_SRC;
      if (typeof document !== 'undefined') {
        const s = Array.from(document.getElementsByTagName('script')).find((el) => el.src && el.src.includes('bgm-player.js'));
        if (s) return s.src;
      }
      return '';
    }

    function detectVolumeReadOnly() {
      if (volumeReadOnly !== null) return volumeReadOnly;
      try {
        const probe = new Audio();
        probe.volume = 0.5;
        volumeReadOnly = Math.abs(probe.volume - 0.5) > 0.05;
      } catch (e) {
        volumeReadOnly = false;
      }
      return volumeReadOnly;
    }

    function readCurrentProfile() {
      try {
        return resolveProfile(localStorage.getItem('currentUser'), localStorage.getItem('currentChild'), window.location.search);
      } catch (e) { return null; }
    }

    function loadPrefsFor(prof) {
      if (!prof) return parsePrefs(null);
      try { return parsePrefs(localStorage.getItem(PREFS_KEY_PREFIX + prof)); } catch (e) { return parsePrefs(null); }
    }

    function savePrefsFor(prof, nextPrefs) {
      if (!prof) return;
      try { localStorage.setItem(PREFS_KEY_PREFIX + prof, JSON.stringify(nextPrefs)); } catch (e) {}
    }

    function cancelFade() {
      if (fadeRafId !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(fadeRafId);
        fadeRafId = null;
      }
    }

    function getTargetVol() {
      return calcTargetVolume({ enabled: prefs.enabled, duckReasons, suspendReasons, baseVolume: BASE_VOLUME, duckVolume: DUCK_VOLUME });
    }

    function fadeVolumeTo(target, durationMs, onDone) {
      cancelFade();
      if (!audio) { if (onDone) onDone(); return; }
      if (detectVolumeReadOnly() || document.hidden || durationMs <= 0 || typeof requestAnimationFrame !== 'function') {
        try { audio.volume = target; } catch (e) {}
        if (onDone) onDone();
        return;
      }
      const startVol = audio.volume;
      const delta = target - startVol;
      if (Math.abs(delta) < 0.002) {
        try { audio.volume = target; } catch (e) {}
        if (onDone) onDone();
        return;
      }
      const startTime = performance.now();
      const step = (now) => {
        if (!audio) { fadeRafId = null; return; }
        const p = Math.min(1, (now - startTime) / durationMs);
        try { audio.volume = Math.max(0, Math.min(1, startVol + delta * p)); } catch (e) {}
        if (p < 1) fadeRafId = requestAnimationFrame(step);
        else { fadeRafId = null; if (onDone) onDone(); }
      };
      fadeRafId = requestAnimationFrame(step);
    }

    function resetAudioElement() {
      cancelFade();
      if (!audio) return;
      isResetting = true;
      try { audio.pause(); audio.removeAttribute('src'); audio.load(); } catch (e) {}
      isResetting = false;
    }

    function ensureAudioElement() {
      if (audio) return audio;
      audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.addEventListener('error', () => {
        if (isResetting || !activeTrack) return;
        failedIds.add(activeTrack.id);
        isAudioFailed = true;
        handleTrackFallback();
      });
      return audio;
    }

    function handleTrackFallback() {
      const next = resolveTrack(prefs, slot, TRACK_CATALOG, failedIds);
      if (!next) { activeTrack = null; resetAudioElement(); syncUi(); return; }
      loadAndPlayTrack(next, { fadeMs: FADE_START_MS });
    }

    function attachGestureListener() {
      if (pendingGesture) return;
      pendingGesture = true;
      const onGesture = (ev) => {
        // 토글 버튼을 처음 누른 경우 토글 핸들러와 충돌하지 않도록 자동재생 트리거 생략
        const isToggle = ev && ev.target && ev.target.closest && ev.target.closest('[data-bgm-toggle]');
        pendingGesture = false;
        if (!isToggle && prefs.enabled && suspendReasons.size === 0 && activeTrack && !document.hidden) {
          attemptPlay(FADE_START_MS);
        }
      };
      document.addEventListener('pointerdown', onGesture, { once: true, passive: true });
      document.addEventListener('keydown', onGesture, { once: true, passive: true });
    }

    function applyAudioState(fadeMs) {
      if (!audio || !activeTrack) return;
      if (!prefs.enabled || suspendReasons.size > 0 || document.hidden) {
        cancelFade();
        try { audio.pause(); } catch (e) {}
        return;
      }
      // iOS Safari 등 볼륨 읽기 전용 환경에서는 덕킹 시 pause/play로 강등
      if (detectVolumeReadOnly()) {
        if (duckReasons.size > 0) { try { audio.pause(); } catch (e) {} }
        else if (audio.paused) attemptPlay(0);
        return;
      }
      if (audio.paused) attemptPlay(fadeMs);
      else fadeVolumeTo(getTargetVol(), fadeMs);
    }

    function handlePlayError(err) {
      const name = err && err.name ? err.name : '';
      if (name === 'NotAllowedError') { attachGestureListener(); return; }
      if (name === 'AbortError') return;
      if (name === 'NotSupportedError' && activeTrack) {
        failedIds.add(activeTrack.id);
        isAudioFailed = true;
        handleTrackFallback();
      }
    }

    function attemptPlay(fadeMs) {
      if (!audio || !activeTrack || !prefs.enabled || suspendReasons.size > 0 || document.hidden) return;
      if (detectVolumeReadOnly() && duckReasons.size > 0) return;
      const target = getTargetVol();
      if (!detectVolumeReadOnly()) {
        try { audio.volume = fadeMs > 0 ? 0.001 : target; } catch (e) {}
      }
      let p;
      try { p = audio.play(); } catch (err) { handlePlayError(err); return; }
      const onSuccess = () => {
        hasStartedPlayback = true;
        isAudioFailed = false;
        if (!detectVolumeReadOnly()) fadeVolumeTo(getTargetVol(), fadeMs);
        syncUi();
      };
      if (p && typeof p.then === 'function') p.then(onSuccess).catch(handlePlayError);
      else onSuccess();
    }

    function loadAndPlayTrack(track, opts) {
      const fadeMs = (opts && typeof opts.fadeMs === 'number') ? opts.fadeMs : FADE_START_MS;
      const forceRestart = Boolean(opts && opts.forceRestart);
      if (!track) { activeTrack = null; resetAudioElement(); syncUi(); return; }
      const el = ensureAudioElement();
      const nextUrl = resolveAssetUrl(getScriptSrc(), track.src);
      const sameTrack = activeTrack && activeTrack.id === track.id && el.src && el.src.endsWith(track.src);
      activeTrack = track;
      isAudioFailed = false;

      if (!sameTrack || forceRestart) {
        isResetting = true;
        try { el.pause(); el.src = nextUrl; el.load(); } catch (e) {}
        isResetting = false;
        if (!forceRestart) {
          try {
            const res = shouldResumePlayback(sessionStorage.getItem(SESSION_STATE_KEY), track.id, Date.now(), NaN);
            if (res.resume && res.time > 0) {
              const applySeek = () => {
                if (isFinite(el.duration) && res.time < el.duration) {
                  try { el.currentTime = res.time; } catch (e) {}
                }
              };
              if (el.readyState >= 1) applySeek();
              else el.addEventListener('loadedmetadata', applySeek, { once: true });
            }
          } catch (e) {}
        }
      }
      if (prefs.enabled && suspendReasons.size === 0 && !document.hidden) attemptPlay(fadeMs);
      else { try { el.pause(); } catch (e) {} }
      syncUi();
    }

    function persistSessionState() {
      if (!activeTrack || !audio) return;
      if (!shouldPersistState({ hasStartedPlayback, isPreviewing: Boolean(previewTrackId), isFailed: isAudioFailed, suspendCount: suspendReasons.size })) return;
      try {
        sessionStorage.setItem(SESSION_STATE_KEY, JSON.stringify({ trackId: activeTrack.id, time: Number(audio.currentTime) || 0, ts: Date.now() }));
      } catch (e) {}
    }

    // ── 덕킹 & 일시정지 제어 ──

    function clearTtsTimers() {
      if (unduckTtsTimer) { clearTimeout(unduckTtsTimer); unduckTtsTimer = null; }
      if (ttsWatchdogTimer) { clearTimeout(ttsWatchdogTimer); ttsWatchdogTimer = null; }
    }

    function releaseStaleTtsDuck() {
      const stillSpeaking = typeof window.speechSynthesis !== 'undefined' && window.speechSynthesis.speaking;
      if (!stillSpeaking && duckReasons.has('tts')) {
        duckReasons.delete('tts');
        clearTtsTimers();
        applyAudioState(FADE_RECOVER_MS);
      }
    }

    function duck(reason) {
      const key = String(reason || 'default');
      if (key === 'tts') {
        if (unduckTtsTimer) { clearTimeout(unduckTtsTimer); unduckTtsTimer = null; }
        if (ttsWatchdogTimer) clearTimeout(ttsWatchdogTimer);
        ttsWatchdogTimer = setTimeout(releaseStaleTtsDuck, TTS_WATCHDOG_MS);
      }
      const had = duckReasons.size > 0;
      duckReasons.add(key);
      if (!had) applyAudioState(FADE_DUCK_MS);
    }

    function unduck(reason, delayMs) {
      const key = String(reason || 'default');
      const doRelease = () => {
        if (!duckReasons.has(key)) return;
        duckReasons.delete(key);
        if (key === 'tts' && ttsWatchdogTimer) { clearTimeout(ttsWatchdogTimer); ttsWatchdogTimer = null; }
        if (duckReasons.size === 0) applyAudioState(FADE_RECOVER_MS);
      };
      if (key === 'tts' && delayMs > 0) {
        if (unduckTtsTimer) clearTimeout(unduckTtsTimer);
        unduckTtsTimer = setTimeout(() => { unduckTtsTimer = null; doRelease(); }, delayMs);
      } else {
        if (key === 'tts') clearTtsTimers();
        doRelease();
      }
    }

    function suspend(reason) {
      suspendReasons.add(String(reason || 'default'));
      applyAudioState(0);
    }

    function resume(reason) {
      suspendReasons.delete(String(reason || 'default'));
      if (suspendReasons.size === 0) applyAudioState(FADE_RECOVER_MS);
    }

    // ── 미리듣기 (별도 Audio 객체, 메인 BGM 일시정지) ──

    function stopPreview() {
      if (previewTimer) { clearTimeout(previewTimer); previewTimer = null; }
      if (previewAudio) {
        try { previewAudio.pause(); previewAudio.removeAttribute('src'); previewAudio.load(); } catch (e) {}
        previewAudio = null;
      }
      if (previewTrackId) {
        previewTrackId = null;
        resume('preview');
        renderModalContent();
      }
    }

    function previewTrack(trackId) {
      if (previewTrackId === trackId) { stopPreview(); return; }
      stopPreview();
      const track = TRACK_CATALOG.find((t) => t.id === trackId);
      if (!track || track.available === false || failedIds.has(track.id)) return;
      suspend('preview');
      previewTrackId = trackId;
      previewAudio = new Audio(resolveAssetUrl(getScriptSrc(), track.src));
      previewAudio.volume = Math.min(1, BASE_VOLUME * 1.4);
      const onFail = () => { failedIds.add(track.id); stopPreview(); };
      previewAudio.addEventListener('ended', stopPreview, { once: true });
      previewAudio.addEventListener('error', onFail, { once: true });
      const p = previewAudio.play();
      if (p && typeof p.catch === 'function') p.catch(onFail);
      previewTimer = setTimeout(stopPreview, PREVIEW_DURATION_MS);
      renderModalContent();
    }

    // ── 설정 변경 API ──

    function setEnabled(nextEnabled) {
      prefs = { ...prefs, enabled: Boolean(nextEnabled) };
      savePrefsFor(profile, prefs);
      if (prefs.enabled) loadAndPlayTrack(resolveTrack(prefs, slot, TRACK_CATALOG, failedIds), { fadeMs: FADE_START_MS });
      else { stopPreview(); applyAudioState(0); }
      syncUi();
      return prefs.enabled;
    }

    function setSlotTrack(targetSlot, trackId) {
      const prefKey = slotToPrefKey(targetSlot);
      prefs = { ...prefs, slots: { ...prefs.slots, [prefKey]: trackId || null } };
      savePrefsFor(profile, prefs);
      if (slotToPrefKey(slot) === prefKey) {
        loadAndPlayTrack(resolveTrack(prefs, slot, TRACK_CATALOG, failedIds), { fadeMs: FADE_START_MS, forceRestart: true });
      }
      renderModalContent();
      syncUi();
    }

    function resetAll() {
      prefs = { ...prefs, slots: { self: null, common: null } };
      savePrefsFor(profile, prefs);
      loadAndPlayTrack(resolveTrack(prefs, slot, TRACK_CATALOG, failedIds), { fadeMs: FADE_START_MS, forceRestart: true });
      renderModalContent();
      syncUi();
    }

    // ── UI 동기화 & 로비 곡 설정 모달 (<dialog closedby="any">) ──

    function syncUi() {
      if (typeof document === 'undefined') return;
      const on = Boolean(prefs.enabled);
      document.querySelectorAll('[data-bgm-toggle]').forEach((btn) => {
        btn.setAttribute('aria-pressed', on ? 'true' : 'false');
        btn.setAttribute('aria-label', on ? '배경음악 끄기' : '배경음악 켜기');
        btn.classList.toggle('is-bgm-on', on);
        btn.classList.toggle('is-bgm-off', !on);
        const iconEl = btn.querySelector('[data-bgm-icon]');
        const labelEl = btn.querySelector('[data-bgm-label]');
        if (iconEl) iconEl.textContent = on ? '🎵' : '🔇';
        if (labelEl) labelEl.textContent = on ? 'BGM' : 'OFF';
        if (!iconEl && !labelEl && !btn.dataset.bgmCustomIcon) btn.textContent = on ? '🎵' : '🔇';
      });
    }

    function modalTargetSlot() {
      return activeModalSlot === 'common' ? 'common' : (profile === 'daughter' ? 'minseo' : 'minsu');
    }

    function ensureDialog() {
      if (dialogEl) return dialogEl;
      const dlg = document.createElement('dialog');
      dlg.id = 'bgmSettingsDialog';
      dlg.className = 'bgm-dialog';
      dlg.setAttribute('closedby', 'any');
      dlg.setAttribute('aria-labelledby', 'bgmDialogTitle');
      dlg.innerHTML = [
        '<div class="bgm-dialog-head"><div><h2 id="bgmDialogTitle" class="bgm-dialog-title">🎵 배경음악 설정</h2><p id="bgmDialogSub" class="bgm-dialog-sub"></p></div>',
        '<button type="button" class="bgm-dialog-close" data-bgm-close aria-label="닫기">✕</button></div>',
        '<div class="bgm-dialog-tabs" role="tablist" aria-label="공간 선택">',
        '<button type="button" class="bgm-tab-btn" role="tab" data-bgm-tab="self">내 방</button>',
        '<button type="button" class="bgm-tab-btn" role="tab" data-bgm-tab="common">공용 공간</button></div>',
        '<div class="bgm-track-list" id="bgmTrackList"></div>',
        '<div class="bgm-dialog-foot"><button type="button" class="bgm-reset-btn" id="bgmResetBtn">↺ 기본값으로 되돌리기</button>',
        '<button type="button" class="bgm-done-btn" data-bgm-close>닫기</button></div>'
      ].join('');

      dlg.addEventListener('close', () => { stopPreview(); dlg.returnValue = ''; });
      dlg.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-bgm-close]')) { dlg.close(); return; }
        const tabBtn = ev.target.closest('[data-bgm-tab]');
        if (tabBtn) { activeModalSlot = tabBtn.dataset.bgmTab === 'common' ? 'common' : 'self'; stopPreview(); renderModalContent(); return; }
        const prevBtn = ev.target.closest('[data-bgm-preview]');
        if (prevBtn) { ev.stopPropagation(); previewTrack(prevBtn.dataset.bgmPreview); return; }
        const pickBtn = ev.target.closest('[data-bgm-pick]');
        if (pickBtn) { setSlotTrack(modalTargetSlot(), pickBtn.dataset.bgmPick); return; }
        if (ev.target.closest('#bgmResetBtn')) setSlotTrack(modalTargetSlot(), null);
      });

      // Safari 등 closedby 미지원 브라우저용 light-dismiss 폴백
      if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
        let pressedOutside = false;
        const isOutside = (e) => {
          const r = dlg.getBoundingClientRect();
          return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
        };
        dlg.addEventListener('pointerdown', (e) => { pressedOutside = isOutside(e); });
        dlg.addEventListener('pointerup', (e) => { if (pressedOutside && isOutside(e)) dlg.close(); });
      }
      document.body.appendChild(dlg);
      dialogEl = dlg;
      return dlg;
    }

    function renderModalContent() {
      if (!dialogEl) return;
      const isDaughter = profile === 'daughter';
      const childLabel = isDaughter ? '민서' : '민수';
      dialogEl.classList.toggle('bgm-theme-minseo', isDaughter);
      dialogEl.classList.toggle('bgm-theme-minsu', !isDaughter);
      const subEl = dialogEl.querySelector('#bgmDialogSub');
      if (subEl) subEl.textContent = `${childLabel} 프로필 전용 설정 (다른 프로필과 분리 저장)`;

      const tabs = [
        [dialogEl.querySelector('[data-bgm-tab="self"]'), `🏠 ${childLabel}의 방`, activeModalSlot === 'self'],
        [dialogEl.querySelector('[data-bgm-tab="common"]'), '🎨 공용 공간', activeModalSlot === 'common']
      ];
      tabs.forEach(([el, text, active]) => {
        if (!el) return;
        el.textContent = text;
        el.classList.toggle('is-active', active);
        el.setAttribute('aria-selected', active ? 'true' : 'false');
      });

      const targetSlot = modalTargetSlot();
      const defaultTrack = TRACK_CATALOG.find((t) => t.defaultFor === targetSlot);
      const selectedId = prefs.slots[activeModalSlot] || (defaultTrack ? defaultTrack.id : null);
      const listEl = dialogEl.querySelector('#bgmTrackList');
      if (!listEl) return;
      listEl.innerHTML = '';

      TRACK_CATALOG.forEach((track) => {
        const isReady = track.available !== false && !failedIds.has(track.id);
        const isSelected = selectedId === track.id;
        const isDefault = defaultTrack && defaultTrack.id === track.id;
        const isPreviewing = previewTrackId === track.id;
        const row = document.createElement('div');
        row.className = `bgm-track-item${isSelected ? ' is-selected' : ''}${!isReady ? ' is-unavailable' : ''}`;

        const pickBtn = document.createElement('button');
        pickBtn.type = 'button';
        pickBtn.className = 'bgm-track-pick';
        pickBtn.dataset.bgmPick = track.id;
        pickBtn.disabled = !isReady;
        const titleLine = document.createElement('span');
        titleLine.className = 'bgm-track-title';
        titleLine.textContent = `${isSelected ? '✓ ' : ''}${track.title}`;
        const metaLine = document.createElement('span');
        metaLine.className = 'bgm-track-meta';
        metaLine.textContent = [track.tag, isDefault ? '기본곡' : '', !isReady ? '음원 준비중' : ''].filter(Boolean).join(' · ');
        pickBtn.append(titleLine, metaLine);

        const prevBtn = document.createElement('button');
        prevBtn.type = 'button';
        prevBtn.className = `bgm-preview-btn${isPreviewing ? ' is-playing' : ''}`;
        prevBtn.dataset.bgmPreview = track.id;
        prevBtn.disabled = !isReady;
        prevBtn.setAttribute('aria-label', isPreviewing ? `${track.title} 미리듣기 정지` : `${track.title} 미리듣기`);
        prevBtn.textContent = isPreviewing ? '⏹' : '▶';

        row.append(pickBtn, prevBtn);
        listEl.appendChild(row);
      });
    }

    function openSettingsModal(initialTab) {
      const dlg = ensureDialog();
      activeModalSlot = initialTab === 'common' ? 'common' : 'self';
      renderModalContent();
      if (!dlg.open) {
        if (typeof dlg.showModal === 'function') dlg.showModal();
        else dlg.setAttribute('open', '');
      }
    }

    function closeSettingsModal() {
      if (dialogEl && dialogEl.open) dialogEl.close();
      stopPreview();
    }

    function refresh() {
      profile = readCurrentProfile();
      channel = resolveChannel(document.body ? document.body.getAttribute('data-bgm-channel') : '', window.location.pathname);
      slot = resolveSlot(channel, profile);
      prefs = loadPrefsFor(profile);
      if (channel === 'none' || !slot) { activeTrack = null; resetAudioElement(); syncUi(); return; }
      loadAndPlayTrack(resolveTrack(prefs, slot, TRACK_CATALOG, failedIds), { fadeMs: FADE_START_MS });
      if (dialogEl && dialogEl.open) renderModalContent();
    }

    function bindGlobalListeners() {
      document.addEventListener('click', (ev) => {
        if (ev.target && ev.target.closest && ev.target.closest('[data-bgm-toggle]')) {
          ev.stopPropagation();
          setEnabled(!prefs.enabled);
          return;
        }
        if (ev.target && ev.target.closest && ev.target.closest('[data-bgm-settings]')) {
          ev.stopPropagation();
          openSettingsModal();
        }
      });
      window.addEventListener('fairy-audio-start', () => duck('tts'));
      window.addEventListener('fairy-audio-end', () => unduck('tts', TTS_UNDUCK_DEBOUNCE_MS));
      window.addEventListener('fairy-audio-stop', () => unduck('tts', 0));
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) { stopPreview(); applyAudioState(0); }
        else { releaseStaleTtsDuck(); applyAudioState(FADE_RECOVER_MS); }
      });
      window.addEventListener('pagehide', persistSessionState);
      window.addEventListener('beforeunload', persistSessionState);
      window.addEventListener('pageshow', (ev) => {
        if (ev && ev.persisted) { releaseStaleTtsDuck(); applyAudioState(FADE_RECOVER_MS); }
      });
      window.addEventListener('storage', (ev) => {
        if (ev && ev.key && (ev.key === PREFS_KEY_PREFIX + profile || ev.key === 'currentUser' || ev.key === 'currentChild')) {
          refresh();
        }
      });
    }

    function init() {
      if (initialized) { refresh(); return; }
      initialized = true;
      bindGlobalListeners();
      refresh();
    }

    return {
      CATALOG: TRACK_CATALOG,
      init,
      refresh,
      syncUi,
      toggle: () => setEnabled(!prefs.enabled),
      setEnabled,
      getEnabled: () => prefs.enabled,
      getState: () => ({
        channel, profile, slot, enabled: prefs.enabled,
        trackId: activeTrack ? activeTrack.id : null,
        duckReasons: Array.from(duckReasons),
        suspendReasons: Array.from(suspendReasons),
        isPlaying: Boolean(audio && !audio.paused)
      }),
      setSlotTrack,
      resetSlotTrack: (s) => setSlotTrack(s, null),
      resetAll,
      openSettingsModal,
      closeSettingsModal,
      previewTrack,
      stopPreview,
      duck,
      unduck,
      suspend,
      resume,
      _internals: {
        TRACK_CATALOG, resolveProfile, resolveChannel, resolveSlot, slotToPrefKey,
        resolveAssetUrl, parsePrefs, resolveTrack, shouldResumePlayback, calcTargetVolume,
        shouldPersistState, BASE_VOLUME, DUCK_VOLUME, RESUME_WINDOW_MS
      }
    };
  }

  const BgmPlayer = createRuntime();
  if (typeof window !== 'undefined' && typeof document !== 'undefined') {
    window.BgmPlayer = BgmPlayer;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => BgmPlayer.init());
    else BgmPlayer.init();
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
      BgmPlayer, TRACK_CATALOG, resolveProfile, resolveChannel, resolveSlot, slotToPrefKey,
      resolveAssetUrl, parsePrefs, resolveTrack, shouldResumePlayback, calcTargetVolume,
      shouldPersistState, BASE_VOLUME, DUCK_VOLUME, RESUME_WINDOW_MS
    };
  }
})(typeof window !== 'undefined' ? window : globalThis);
