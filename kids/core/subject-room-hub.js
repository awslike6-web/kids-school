// ============================================================================
// 🏛️ 전 과목 공통 대기실 2x2 ~ 2x3 가변 그리드 엔진 (subject-room-hub.js)
// - 단일 책임: 상단 1줄 미니 헤더, {과목명} 방 타이틀, 단원 선택 알약,
//              파스텔/네온 SVG 카드 그리드, 설정·선택 시트 렌더링
// ============================================================================
(function (window, document) {
  'use strict';

  const ICONS = {
    back: '<svg viewBox="0 0 24 24"><path d="M19 12H5"/><path d="M12 19l-7-7 7-7"/></svg>',
    soundOn: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>',
    soundOff: '<svg viewBox="0 0 24 24"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>',
    music: '<svg viewBox="0 0 24 24"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>',
    settings: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    chevron: '<svg viewBox="0 0 24 24"><polyline points="6 9 12 15 18 9"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M2 4h7a4 4 0 0 1 4 4v12a3 3 0 0 0-3-3H2z"/><path d="M22 4h-7a4 4 0 0 0-4 4v12a3 3 0 0 1 3-3h8z"/></svg>',
    pencil: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18l4-4-2-2-4 4v2h2z"/></svg>',
    search: '<svg viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h7"/><circle cx="16.5" cy="15.5" r="3.5"/><line x1="21" y1="20" x2="19" y2="18"/></svg>',
    grid: '<svg viewBox="0 0 24 24"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>',
    bulb: '<svg viewBox="0 0 24 24"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7V17h8v-2.3A7 7 0 0 0 12 2z"/></svg>',
    chat: '<svg viewBox="0 0 24 24"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
    calc: '<svg viewBox="0 0 24 24"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="10" y2="11"/><line x1="14" y1="11" x2="16" y2="11"/><line x1="8" y1="15" x2="10" y2="15"/><line x1="14" y1="15" x2="16" y2="15"/></svg>',
    compass: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"/></svg>',
    bolt: '<svg viewBox="0 0 24 24"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    headphones: '<svg viewBox="0 0 24 24"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3z"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
    puzzle: '<svg viewBox="0 0 24 24"><path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 2c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02z"/></svg>',
    flask: '<svg viewBox="0 0 24 24"><path d="M9 3h6"/><path d="M10 3v6l-5.5 9.5A2 2 0 0 0 6.2 21h11.6a2 2 0 0 0 1.7-2.5L14 9V3"/><path d="M8.5 14h7"/></svg>',
    shield: '<svg viewBox="0 0 24 24"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="M9 12l2 2 4-4"/></svg>',
    map: '<svg viewBox="0 0 24 24"><polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/></svg>',
    chart: '<svg viewBox="0 0 24 24"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
    clock: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>',
    palette: '<svg viewBox="0 0 24 24"><circle cx="13.5" cy="6.5" r=".8"/><circle cx="17.5" cy="10.5" r=".8"/><circle cx="8.5" cy="7.5" r=".8"/><circle cx="6.5" cy="12.5" r=".8"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.12-.29-.29-.44-.65-.44-1.12a1.64 1.64 0 0 1 1.67-1.67h2c3.05 0 5.56-2.5 5.56-5.55C22 6.01 17.5 2 12 2z"/></svg>',
    star: '<svg viewBox="0 0 24 24"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
    heart: '<svg viewBox="0 0 24 24"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="10"/><path d="M9 12l2 2 4-4"/></svg>'
  };

  function getActiveChild() {
    try {
      const u = new URLSearchParams(window.location.search).get('user');
      if (u === 'minseo' || u === 'daughter') return 'minseo';
      if (u === 'minsu' || u === 'son') return 'minsu';
    } catch {}
    const curUser = localStorage.getItem('currentUser');
    const curChild = localStorage.getItem('currentChild');
    if (curUser === 'daughter' || curChild === 'minseo') return 'minseo';
    return 'minsu';
  }

  function isTtsEnabled() {
    try {
      if (typeof window.isFairyTtsEnabled === 'function') return window.isFairyTtsEnabled();
      return localStorage.getItem('minmin_fairy_tts_enabled') !== 'false'
        && localStorage.getItem('haru_tts_enabled') !== 'false';
    } catch { return true; }
  }

  function applyThemeClass(child) {
    document.documentElement.classList.add('sr-hub-root');
    document.body.classList.add('sr-hub-active');
    document.body.classList.toggle('sr-theme-minseo', child === 'minseo');
    document.body.classList.toggle('sr-theme-minsu', child === 'minsu');
  }

  function ensureSheet() {
    let backdrop = document.getElementById('srSheetBackdrop');
    if (backdrop) return backdrop;
    backdrop = document.createElement('div');
    backdrop.id = 'srSheetBackdrop';
    backdrop.className = 'sr-sheet-backdrop';
    backdrop.innerHTML = `
      <div class="sr-sheet" role="dialog" aria-modal="true">
        <div class="sr-sheet-head">
          <h3 class="sr-sheet-title" id="srSheetTitle"></h3>
          <button type="button" class="sr-sheet-close" id="srSheetClose" aria-label="닫기">✕</button>
        </div>
        <div class="sr-sheet-body" id="srSheetBody"></div>
      </div>`;
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeSheet();
    });
    backdrop.querySelector('#srSheetClose').addEventListener('click', closeSheet);
    document.body.appendChild(backdrop);
    return backdrop;
  }

  function openSheet(title, renderFn) {
    const backdrop = ensureSheet();
    backdrop.querySelector('#srSheetTitle').textContent = title;
    const body = backdrop.querySelector('#srSheetBody');
    body.innerHTML = '';
    if (typeof renderFn === 'function') renderFn(body, closeSheet);
    backdrop.classList.add('is-open');
  }

  function closeSheet() {
    const backdrop = document.getElementById('srSheetBackdrop');
    if (backdrop) backdrop.classList.remove('is-open');
  }

  function switchChildProfile() {
    const next = getActiveChild() === 'minseo' ? 'minsu' : 'minseo';
    const isDaughter = next === 'minseo';
    const savedName = localStorage.getItem('currentUserName');
    const isAdmin = ['아빠', '엄마', '어른', 'admin'].includes(savedName);
    localStorage.setItem('currentUser', isDaughter ? 'daughter' : 'son');
    localStorage.setItem('currentChild', next);
    localStorage.setItem('currentTheme', isDaughter ? 'theme--slime' : 'theme--minecraft');
    if (!isAdmin) localStorage.setItem('currentUserName', isDaughter ? '민서' : '민수');
    const url = new URL(window.location.href);
    url.searchParams.set('user', next);
    window.location.href = url.toString();
  }

  function syncTtsButton(btn) {
    if (!btn) return;
    const on = isTtsEnabled();
    btn.classList.toggle('is-tts-on', on);
    btn.classList.toggle('is-tts-off', !on);
    btn.setAttribute('aria-label', on ? '음성 끄기' : '음성 켜기');
    btn.innerHTML = on ? ICONS.soundOn : ICONS.soundOff;
  }

  function render(config) {
    const mount = document.getElementById(config.mountId || 'subjectRoomHub');
    if (!mount) return null;

    const child = config.forceChild || getActiveChild();
    applyThemeClass(child);

    const cards = typeof config.cards === 'function' ? config.cards(child) : (config.cards || []);
    const isCompact = cards.length >= 5;
    const backHref = config.backHref || `../../../lobby.html?user=${child}`;

    const shell = document.createElement('div');
    shell.className = `sr-shell${isCompact ? ' sr-compact-6' : ''}`;
    shell.dataset.count = String(cards.length);

    shell.innerHTML = `
      <header class="sr-mini-header">
        <a class="sr-icon-btn" id="srBackBtn" href="${backHref}" aria-label="로비로 돌아가기">${ICONS.back}</a>
        <div class="sr-header-right">
          <button type="button" class="sr-icon-btn" id="srBgmBtn" data-bgm-toggle data-bgm-custom-icon="1" aria-label="배경음악 전환">${ICONS.music}</button>
          <button type="button" class="sr-icon-btn" id="srTtsBtn" aria-label="음성 전환"></button>
          <button type="button" class="sr-icon-btn" id="srSettingsBtn" aria-label="설정">${ICONS.settings}</button>
        </div>
      </header>
      <section class="sr-hero">
        <h1 class="sr-title">${config.title}</h1>
        <div class="sr-unit-pill-wrap" id="srUnitPillWrap" style="display:none;"></div>
      </section>
      <main class="sr-grid" id="srGrid"></main>
    `;

    mount.innerHTML = '';
    mount.appendChild(shell);

    const bgmBtn = shell.querySelector('#srBgmBtn');
    if (bgmBtn) {
      if (window.BgmPlayer && typeof window.BgmPlayer.syncUi === 'function') {
        window.BgmPlayer.syncUi();
      } else {
        bgmBtn.hidden = true;
      }
    }

    const ttsBtn = shell.querySelector('#srTtsBtn');
    syncTtsButton(ttsBtn);
    ttsBtn.addEventListener('click', () => {
      if (typeof config.onToggleTts === 'function') {
        config.onToggleTts();
      } else if (typeof window.toggleFairyTtsSetting === 'function') {
        window.toggleFairyTtsSetting();
      } else {
        const next = !isTtsEnabled();
        localStorage.setItem('minmin_fairy_tts_enabled', String(next));
      }
      setTimeout(() => syncTtsButton(ttsBtn), 30);
    });

    const settingsBtn = shell.querySelector('#srSettingsBtn');
    settingsBtn.addEventListener('click', () => {
      const extras = typeof config.settingsItems === 'function' ? config.settingsItems(child) : (config.settingsItems || []);
      openSheet('설정 및 도구', (body, close) => {
        const list = document.createElement('div');
        list.className = 'sr-sheet-list';

        if (typeof window.SettingsManager !== 'undefined' && typeof window.SettingsManager.openModal === 'function') {
          const item = document.createElement('button');
          item.type = 'button';
          item.className = 'sr-sheet-item';
          item.innerHTML = '<span>공부방 맞춤 설정</span><span>›</span>';
          item.onclick = () => { close(); window.SettingsManager.openModal(); };
          list.appendChild(item);
        }

        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = 'sr-sheet-item';
        sw.innerHTML = `<span>프로필 전환 (${child === 'minseo' ? '민수로 보기' : '민서로 보기'})</span><span>›</span>`;
        sw.onclick = () => { close(); switchChildProfile(); };
        list.appendChild(sw);

        extras.forEach((ex) => {
          const el = document.createElement(ex.href ? 'a' : 'button');
          el.className = 'sr-sheet-item';
          if (ex.href) {
            el.href = ex.href;
          } else {
            el.type = 'button';
            el.onclick = () => { close(); if (typeof ex.onClick === 'function') ex.onClick(); };
          }
          el.innerHTML = `<span>${ex.label}</span><span>›</span>`;
          list.appendChild(el);
        });
        body.appendChild(list);
      });
    });

    if (config.unitPill) {
      const wrap = shell.querySelector('#srUnitPillWrap');
      wrap.style.display = 'flex';
      const pill = document.createElement('button');
      pill.type = 'button';
      pill.className = 'sr-unit-pill';
      pill.id = 'srUnitPillBtn';
      pill.innerHTML = `<span id="srUnitPillLabel">${config.unitPill.label}</span>${ICONS.chevron}`;
      pill.addEventListener('click', () => {
        if (typeof config.unitPill.onClick === 'function') config.unitPill.onClick(pill);
      });
      wrap.appendChild(pill);
    }

    const grid = shell.querySelector('#srGrid');
    cards.forEach((card) => {
      const el = document.createElement(card.href ? 'a' : 'button');
      el.className = 'sr-card';
      el.dataset.tone = card.tone || 'sky';
      if (card.id) el.id = card.id;
      if (card.href) {
        el.href = card.href;
      } else {
        el.type = 'button';
        if (typeof card.onClick === 'function') el.addEventListener('click', card.onClick);
      }
      el.innerHTML = `
        ${card.done ? '<span class="sr-card-done" aria-label="완료">✓</span>' : ''}
        <div class="sr-card-icon">${ICONS[card.icon] || ICONS.book}</div>
        <span class="sr-card-label">${card.label}</span>
      `;
      grid.appendChild(el);
    });

    return {
      child,
      shell,
      setUnitLabel(text) {
        const el = shell.querySelector('#srUnitPillLabel');
        if (el) el.textContent = text;
      }
    };
  }

  function initMathHubAuto() {
    const hubMount = document.getElementById('subjectRoomHub');
    if (!hubMount || hubMount.dataset.autoHub !== 'math') return;
    const appWrap = document.querySelector('.app-container');
    const origOpen = typeof window.openMathSection === 'function' ? window.openMathSection : null;

    window.openMathSection = function (section) {
      if (section === 'gateway') {
        hubMount.style.display = '';
        if (appWrap) appWrap.classList.add('sr-legacy-hidden');
        document.body.classList.add('sr-hub-active');
      } else {
        hubMount.style.display = 'none';
        if (appWrap) appWrap.classList.remove('sr-legacy-hidden');
        document.body.classList.remove('sr-hub-active');
      }
      if (origOpen) origOpen(section);
    };

    render({
      title: '수학 방',
      cards: (child) => child === 'minseo'
        ? [
            { label: '단원 동화', icon: 'book', tone: 'pink', href: 'math_storybook_library.html' },
            { label: '개념 탐험', icon: 'compass', tone: 'mint', onClick: () => window.openMathSection('concepts') },
            { label: '연산 놀이', icon: 'calc', tone: 'lavender', href: 'math_operator_studio.html' },
            { label: '실전 훈련', icon: 'bolt', tone: 'lemon', onClick: () => window.openMathSection('workout') }
          ]
        : [
            { label: '단원 동화', icon: 'book', tone: 'sky', href: 'math_storybook_library.html' },
            { label: '개념 탐험', icon: 'compass', tone: 'mint', onClick: () => window.openMathSection('concepts') },
            { label: '실전 훈련', icon: 'bolt', tone: 'lavender', onClick: () => window.openMathSection('workout') },
            { label: '연산 스튜디오', icon: 'calc', tone: 'lemon', href: 'math_operator_studio.html' }
          ]
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initMathHubAuto);
  } else {
    initMathHubAuto();
  }

  window.SubjectRoomHub = {
    render,
    openSheet,
    closeSheet,
    getActiveChild,
    switchChildProfile,
    ICONS
  };
})(window, document);
