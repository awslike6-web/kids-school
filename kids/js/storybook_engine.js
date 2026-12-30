// 🕒 한국 시간(KST) 기준 YYYY-MM-DD (toISOString 슬라이싱은 오전 9시 전에 전날 날짜가 됨)
function getKstTodayYMD(date = new Date()) {
    const kst = new Date(date.getTime() + 9 * 3600000);
    return `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}-${String(kst.getUTCDate()).padStart(2, '0')}`;
}


// Load the shared active-study meter once, including pages without core.js.
(function() {
    if (window.StudyActivity || Array.from(document.scripts).some(s => (s.src || '').includes('study-activity.js'))) return;
    const source=document.currentScript?.src || Array.from(document.scripts).find(s => (s.src || '').includes('storybook_engine.js'))?.src;
    if (!source) return;
    const script=document.createElement('script');
    script.src=new URL('../core/study-activity.js?v=8832ec91',source).href; script.async=false;
    document.head.appendChild(script);
})();
// 🛤️ 오늘의 길 완료 장부도 한 번만 싣는다 (동화 완독 신호, docs/today_path_spec.md §5-2)
(function() {
    if (window.TodayPath || Array.from(document.scripts).some(s => (s.src || '').includes('today-path.js'))) return;
    const source=document.currentScript?.src || Array.from(document.scripts).find(s => (s.src || '').includes('storybook_engine.js'))?.src;
    if (!source) return;
    const script=document.createElement('script');
    script.src=new URL('../core/today-path.js?v=edfa3cab',source).href; script.async=false;
    document.head.appendChild(script);
})();
/* ========================================================
   📖 김s 공부방 스토리북 공통 뷰어 엔진 (storybook_engine.js)
   ======================================================== */
(function() {
  let STORY_BOOK = null;
  let STORY_DATA = [];
  let currentMode = 'ebook';
  let currentPageIndex = 0;
  let isContinuousPlaying = false;
  let webtoonPlayIdx = 0;
  let audio = null;
  let currentLang = 'eng'; // 'eng' or 'kor'
  let activeFallbackAudio = '';
  let activePageNo = null;
  let activePlayOnStarted = null;
  let activePlayOnFinalFail = null;

  function isBilingualBook() {
    if (STORY_BOOK && (STORY_BOOK.bilingual || STORY_BOOK.isBilingual)) return true;
    return STORY_DATA.some(p => !!p.korAudio);
  }

  function initStorybook(bookData) {
    ensureTimetableBoost(); // 완독 때 기다리지 않게 책을 펼칠 때 미리 싣는다
    if (!bookData) {
      console.error('[Storybook] 도서 데이터(STORY_BOOK)가 제공되지 않았습니다.');
      return;
    }
    STORY_BOOK = bookData;
    STORY_DATA = bookData.pages || [];

    // 1. 페이지 메타데이터 & 타이틀 설정
    if (STORY_BOOK.title) {
      document.title = `${STORY_BOOK.title} 📖 | 김s 공부방`;
      const titleEl = document.getElementById('storyTitleText');
      if (titleEl) titleEl.textContent = STORY_BOOK.title;
      const titleIconEl = document.getElementById('storyTitleIcon');
      if (titleIconEl && STORY_BOOK.icon) titleIconEl.textContent = STORY_BOOK.icon;
      const webtoonTitleEl = document.getElementById('webtoonStickyTitle');
      if (webtoonTitleEl) webtoonTitleEl.textContent = `${STORY_BOOK.icon || '📖'} ${STORY_BOOK.title} (전체 ${STORY_DATA.length}장)`;
    }

    // 2. 뒤로가기 버튼 링크 설정
    const backBtn = document.getElementById('storyBackBtn');
    if (backBtn && STORY_BOOK.backUrl) {
      backBtn.href = STORY_BOOK.backUrl;
      if (STORY_BOOK.backLabel) {
        backBtn.innerHTML = STORY_BOOK.backLabel;
      }
    }

    // 3. 테마 컬러 동적 적용
    if (STORY_BOOK.themeColor) {
      document.documentElement.style.setProperty('--primary', STORY_BOOK.themeColor);
      const darkColor = STORY_BOOK.themeColorDark || adjustColorBrightness(STORY_BOOK.themeColor, -20);
      document.documentElement.style.setProperty('--primary-dark', darkColor);
    }

    // 4. 오디오 엘리먼트 초기화
    audio = document.getElementById('mainAudio');
    if (!audio) {
      audio = document.createElement('audio');
      audio.id = 'mainAudio';
      audio.preload = 'auto';
      document.body.appendChild(audio);
    }

    // 5. 이중 언어 선택 UI 초기화 (영어 도서 지원)
    initLanguageToggleUi();

    bindAudioEvents();

    // 5-2. 아빠 목소리 전환 모듈 연결 (탑재된 책에서만 동작)
    if (window.StorybookVoice && typeof window.StorybookVoice.attach === 'function') {
      window.StorybookVoice.attach(STORY_BOOK, {
        onReady: () => handleVoiceReady(),
        onVoiceChange: () => handleVoiceChanged(),
      });
    }

    // 6. URL 파라미터 기반 모드 초기화 (예: ?mode=webtoon)
    const urlParams = new URLSearchParams(window.location.search);
    const initialMode = urlParams.get('mode');
    if (initialMode === 'webtoon') {
      setViewerMode('webtoon');
    } else {
      renderEbook();
    }
  }

  function initLanguageToggleUi() {
    const existing = document.getElementById('langToggleGroup');
    if (existing) existing.remove();

    if (!isBilingualBook()) return;

    const topBar = document.querySelector('.top-bar');
    const viewTabs = document.querySelector('.view-mode-tabs');
    if (!topBar || !viewTabs) return;

    const langGroup = document.createElement('div');
    langGroup.id = 'langToggleGroup';
    langGroup.className = 'lang-toggle-group';
    langGroup.innerHTML = `
      <button id="btnLangEng" class="lang-toggle-btn ${currentLang === 'eng' ? 'active' : ''}" onclick="window.setBookLang('eng')">
        🇺🇸 영어로 듣기
      </button>
      <button id="btnLangKor" class="lang-toggle-btn ${currentLang === 'kor' ? 'active' : ''}" onclick="window.setBookLang('kor')">
        🇰🇷 한국어로 듣기
      </button>
    `;
    topBar.insertBefore(langGroup, viewTabs);
  }

  window.setBookLang = function(lang) {
    currentLang = lang;
    if (audio) audio.pause();

    const btnEng = document.getElementById('btnLangEng');
    const btnKor = document.getElementById('btnLangKor');
    if (btnEng && btnKor) {
      if (lang === 'eng') {
        btnEng.classList.add('active');
        btnKor.classList.remove('active');
      } else {
        btnKor.classList.add('active');
        btnEng.classList.remove('active');
      }
    }

    if (currentMode === 'ebook') {
      renderEbook();
    }
  };

  function adjustColorBrightness(hex, percent) {
    let num = parseInt(hex.replace('#', ''), 16);
    let r = (num >> 16) + percent;
    let g = ((num >> 8) & 0x00FF) + percent;
    let b = (num & 0x0000FF) + percent;
    r = Math.min(255, Math.max(0, r));
    g = Math.min(255, Math.max(0, g));
    b = Math.min(255, Math.max(0, b));
    return `#${(g | (b << 8) | (r << 16)).toString(16).padStart(6, '0')}`;
  }

  function bindAudioEvents() {
    if (!audio) return;

    audio.onended = () => {
      if (currentMode === 'ebook') {
        updateEbookAudioUI(false);
        const autoPlayEl = document.getElementById('autoPlayCheckbox');
        const autoPlay = autoPlayEl ? autoPlayEl.checked : false;
        if (autoPlay && currentPageIndex < STORY_DATA.length - 1) {
          setTimeout(() => changePage(1), 1000);
        } else if (autoPlay && currentPageIndex === STORY_DATA.length - 1) {
          setTimeout(() => showCompletionModal(), 1200);
        }
      } else {
        if (isContinuousPlaying) {
          const currentCard = document.getElementById(`webtoonCard_${webtoonPlayIdx}`);
          if (currentCard) currentCard.style.borderColor = '#334155';

          if (webtoonPlayIdx < STORY_DATA.length - 1) {
            webtoonPlayIdx++;
            setTimeout(() => playWebtoonIndex(webtoonPlayIdx), 800);
          } else {
            updateContinuousUI(false);
            isContinuousPlaying = false;
            setTimeout(() => showCompletionModal(), 1000);
          }
        }
      }
    };

    audio.onerror = () => {
      if (tryFallbackToDefaultAudio()) return;
      updateEbookAudioUI(false);
      updateContinuousUI(false);
    };
  }

  function resolveAudioWithVoice(item, lang) {
    const baseSrc = resolveAudioPath(item, lang);
    if (window.StorybookVoice && typeof window.StorybookVoice.resolveAudio === 'function') {
      const voiceLang = isBilingualBook() ? (lang || currentLang) : 'kor';
      return window.StorybookVoice.resolveAudio(item, baseSrc, voiceLang);
    }
    return { src: baseSrc, isDad: false, fallback: '' };
  }

  function tryFallbackToDefaultAudio() {
    if (!audio || !activeFallbackAudio) return false;
    const nextSrc = activeFallbackAudio;
    const failedPage = activePageNo;
    const onStarted = activePlayOnStarted;
    const onFinalFail = activePlayOnFinalFail;
    activeFallbackAudio = '';
    if (window.StorybookVoice && typeof window.StorybookVoice.markFailed === 'function') {
      window.StorybookVoice.markFailed(failedPage);
    }
    audio.src = nextSrc;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => { if (onStarted) onStarted(); }).catch(() => { if (onFinalFail) onFinalFail(); });
    }
    return true;
  }

  function playItemAudio(item, lang, onStarted, onFinalFail) {
    const resolved = resolveAudioWithVoice(item, lang);
    if (!audio || !resolved.src) {
      if (onFinalFail) onFinalFail();
      return;
    }
    activeFallbackAudio = resolved.isDad ? resolved.fallback : '';
    activePageNo = item ? item.page : null;
    activePlayOnStarted = onStarted || null;
    activePlayOnFinalFail = onFinalFail || null;
    audio.src = resolved.src;
    const p = audio.play();
    if (p && typeof p.then === 'function') {
      p.then(() => {
        if (onStarted) onStarted();
      }).catch(() => {
        if (!tryFallbackToDefaultAudio() && onFinalFail) onFinalFail();
      });
    }
  }

  function syncEbookAudioSrc(item) {
    const resolved = resolveAudioWithVoice(item);
    activeFallbackAudio = resolved.isDad ? resolved.fallback : '';
    activePageNo = item ? item.page : null;
    if (audio) audio.src = resolved.src || '';
    return resolved;
  }

  function handleVoiceReady() {
    if (audio && audio.paused && STORY_DATA.length && currentMode === 'ebook') {
      syncEbookAudioSrc(STORY_DATA[currentPageIndex]);
    }
  }

  function handleVoiceChanged() {
    if (!audio || !STORY_DATA.length) return;
    const wasPlaying = !audio.paused && !audio.ended;
    if (currentMode === 'ebook') {
      const item = STORY_DATA[currentPageIndex];
      if (wasPlaying) {
        playItemAudio(item, undefined, () => updateEbookAudioUI(true), () => updateEbookAudioUI(false));
      } else {
        syncEbookAudioSrc(item);
      }
    } else if (wasPlaying || isContinuousPlaying) {
      playWebtoonIndex(webtoonPlayIdx);
    }
  }

  function setViewerMode(mode) {
    currentMode = mode;
    if (audio) audio.pause();
    updateEbookAudioUI(false);
    updateContinuousUI(false);
    isContinuousPlaying = false;

    const tabEbook = document.getElementById('tabEbook');
    const tabWebtoon = document.getElementById('tabWebtoon');
    const ebookView = document.getElementById('ebookView');
    const webtoonView = document.getElementById('webtoonView');

    if (mode === 'ebook') {
      if (tabEbook) tabEbook.classList.add('active');
      if (tabWebtoon) tabWebtoon.classList.remove('active');
      if (ebookView) ebookView.style.display = 'flex';
      if (webtoonView) webtoonView.style.display = 'none';
      renderEbook();
    } else {
      if (tabWebtoon) tabWebtoon.classList.add('active');
      if (tabEbook) tabEbook.classList.remove('active');
      if (ebookView) ebookView.style.display = 'none';
      if (webtoonView) webtoonView.style.display = 'flex';
      renderWebtoonList();
    }
  }

  function resolveAudioPath(item, lang) {
    const l = lang || currentLang;
    if (l === 'kor') {
      return item.korAudio || item.audio || '';
    }
    return item.engAudio || item.audio || '';
  }

  function resolveImagePath(item, isWebtoon) {
    const base = (STORY_BOOK && STORY_BOOK.imgBase) || '';
    if (isWebtoon && item.illImg) {
      return `${base}${item.illImg}`;
    }
    if (!isWebtoon && currentLang === 'kor' && item.korSpreadImg) {
      return `${base}${item.korSpreadImg}`;
    }
    if (item.spreadImg) {
      return `${base}${item.spreadImg}`;
    }
    if (item.img) {
      return item.img;
    }
    return '';
  }

  function renderEbook() {
    if (!STORY_DATA.length) return;
    const item = STORY_DATA[currentPageIndex];
    const img = document.getElementById('ebookImg');
    const version = STORY_BOOK.version || '20260904';
    const imgSrc = resolveImagePath(item, false);
    if (img && imgSrc) {
      img.src = `${imgSrc}?v=${version}`;
      img.alt = item.tag || `페이지 ${item.page}`;
    }

    const indicator = document.getElementById('pageIndicator');
    if (indicator) {
      const langNotice = isBilingualBook() ? (currentLang === 'eng' ? ' [🇺🇸 영어]' : ' [🇰🇷 한국어]') : '';
      indicator.textContent = `${item.page} / ${STORY_DATA.length} 쪽${langNotice}`;
    }

    const prevBtn = document.getElementById('prevBtn');
    if (prevBtn) prevBtn.disabled = (currentPageIndex === 0);

    const nextBtn = document.getElementById('nextBtn');
    if (nextBtn) {
      nextBtn.textContent = (currentPageIndex === STORY_DATA.length - 1) ? '🎉 완독 축하 & 보상!' : '다음 장 ▶';
    }

    const resolved = syncEbookAudioSrc(item);
    if (audio) audio.pause();
    updateEbookAudioUI(false);

    const autoPlayEl = document.getElementById('autoPlayCheckbox');
    const autoPlay = autoPlayEl ? autoPlayEl.checked : false;
    const pageIdxAtRender = currentPageIndex;
    if (autoPlay && resolved.src) {
      setTimeout(() => {
        if (audio && currentMode === 'ebook' && currentPageIndex === pageIdxAtRender) {
          playItemAudio(item, undefined, () => updateEbookAudioUI(true), () => updateEbookAudioUI(false));
        }
      }, 250);
    }
  }

  function changePage(dir) {
    if (audio) audio.pause();
    activeFallbackAudio = '';
    if (currentPageIndex === STORY_DATA.length - 1 && dir === 1) {
      showCompletionModal();
      return;
    } else {
      currentPageIndex = Math.max(0, Math.min(STORY_DATA.length - 1, currentPageIndex + dir));
    }
    renderEbook();
  }

  function toggleEbookAudio() {
    if (!audio || !STORY_DATA.length) return;
    if (audio.paused) {
      const item = STORY_DATA[currentPageIndex];
      playItemAudio(item, undefined, () => updateEbookAudioUI(true), () => updateEbookAudioUI(false));
    } else {
      audio.pause();
      updateEbookAudioUI(false);
    }
  }

  function updateEbookAudioUI(isPlaying) {
    const btn = document.getElementById('playBtn');
    const icon = document.getElementById('playIcon');
    const text = document.getElementById('playText');
    if (!btn) return;
    const defaultPlayLabel = (isBilingualBook() && currentLang === 'kor') ? '한국어 구연 듣기' : '동화 듣기';
    if (isPlaying) {
      btn.classList.add('playing');
      if (icon) icon.textContent = '⏸️';
      if (text) text.textContent = '일시 정지';
    } else {
      btn.classList.remove('playing');
      if (icon) icon.textContent = '🔊';
      if (text) text.textContent = defaultPlayLabel;
    }
  }

  function renderWebtoonList() {
    const container = document.getElementById('webtoonCardsList');
    if (!container) return;
    const version = STORY_BOOK.version || '20260904';
    const isBilingual = isBilingualBook();

    const cardsHtml = STORY_DATA.map((item, idx) => {
      const imgSrc = resolveImagePath(item, true);
      let audioBtnsHtml = '';
      if (isBilingual) {
        audioBtnsHtml = `
          <div style="display:flex; gap:6px;">
            <button class="lang-btn-mini" id="btnWebtoonEng_${idx}" onclick="window.playWebtoonCardAudio(${idx}, 'eng')">
              🇺🇸 영어 듣기
            </button>
            <button class="lang-btn-mini" id="btnWebtoonKor_${idx}" onclick="window.playWebtoonCardAudio(${idx}, 'kor')">
              🇰🇷 한국어
            </button>
          </div>
        `;
      } else if (item.audio) {
        audioBtnsHtml = `
          <button class="btn-card-read" id="btnWebtoonCard_${idx}" onclick="window.playWebtoonCardAudio(${idx})">
            🔊 이 장면 듣기
          </button>
        `;
      }

      return `
        <div class="webtoon-card" id="webtoonCard_${idx}">
          <div class="webtoon-header">
            <div class="webtoon-tag">${item.tag || `${item.page}장`}</div>
            ${audioBtnsHtml}
          </div>
          ${imgSrc ? `<img class="webtoon-img" src="${imgSrc}?v=${version}" alt="${item.tag || ''}" loading="lazy">` : ''}
          <div class="webtoon-body">
            ${item.textHtml || ''}
          </div>
        </div>
      `;
    }).join('');

    const finishCardHtml = `
      <div class="webtoon-finish-card">
        <div style="font-size: 3rem;">🎉</div>
        <h3>모든 이야기를 재미있게 읽었나요?</h3>
        <p>단원 동화를 끝까지 탐험한 친구에게 완독 축하 보상을 드려요!</p>
        <button type="button" class="btn-claim-reward" onclick="window.showCompletionModal()">
          🎁 완독 축하 보상 받기 (+3💎/🍬 &amp; +10 EXP)
        </button>
      </div>
    `;

    container.innerHTML = cardsHtml + finishCardHtml;
    const questButton = createQuestLinkButton();
    if (questButton) container.querySelector('.webtoon-finish-card').append(questButton);
    const makeButton = createMakeLinkButton();
    if (makeButton) container.querySelector('.webtoon-finish-card').append(makeButton);
  }

  // 읽은 표현으로 직접 책을 만드는 화면이 있으면 완독 카드·완독 창에 단추를 붙인다. makeLink: { url, label }
  function createMakeLinkButton() {
    const link = STORY_BOOK.makeLink;
    if (!link?.url) return null;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'btn-claim-reward';
    button.textContent = link.label;
    button.onclick = () => { location.href = link.url + location.search; };
    return button;
  }

  // 연결이 확인된 책만 완독 카드·완독 창에 한입 레슨 버튼을 붙인다.
  function createQuestLinkButton() {
    const link = STORY_BOOK.questLink;
    if (!link?.subject || !link?.unit) return null;
    const button = document.createElement('button');
    button.type = 'button'; button.className = 'btn-claim-reward';
    button.textContent = '🌟 이 이야기로 3문제!';
    button.onclick = () => {
      const user = new URLSearchParams(location.search).get('user') || (getCurrentReaderInfo().isMinsu ? 'minsu' : 'minseo');
      const query = new URLSearchParams({ user, lesson: 'bite', subject: link.subject, unit: link.unit, from: 'storybook' });
      const target = new URL('../../../quest_runner.html', document.baseURI);
      target.search = query.toString(); location.href = target.href;
    };
    return button;
  }

  window.playWebtoonCardAudio = function(idx, lang) {
    isContinuousPlaying = false;
    updateContinuousUI(false);
    playWebtoonIndex(idx, lang);
  };

  function playWebtoonIndex(idx, lang) {
    webtoonPlayIdx = idx;
    const item = STORY_DATA[idx];
    if (!item) return;

    const card = document.getElementById(`webtoonCard_${idx}`);
    if (card) {
      card.scrollIntoView({ behavior: 'smooth', block: 'center' });
      card.style.borderColor = getComputedStyle(document.documentElement).getPropertyValue('--primary').trim() || '#ec4899';
    }

    resetAllWebtoonCardAudioButtons();
    const playLang = lang || currentLang;
    const targetBtn = document.getElementById(
      isBilingualBook()
        ? (playLang === 'kor' ? `btnWebtoonKor_${idx}` : `btnWebtoonEng_${idx}`)
        : `btnWebtoonCard_${idx}`
    );
    if (targetBtn) targetBtn.classList.add('playing');

    playItemAudio(
      item,
      playLang,
      null,
      () => {
        if (targetBtn) targetBtn.classList.remove('playing');
        if (isContinuousPlaying) updateContinuousUI(false);
      }
    );
  }

  function resetAllWebtoonCardAudioButtons() {
    STORY_DATA.forEach((_, idx) => {
      const bEng = document.getElementById(`btnWebtoonEng_${idx}`);
      const bKor = document.getElementById(`btnWebtoonKor_${idx}`);
      const bCard = document.getElementById(`btnWebtoonCard_${idx}`);
      if (bEng) bEng.classList.remove('playing');
      if (bKor) bKor.classList.remove('playing');
      if (bCard) bCard.classList.remove('playing');
    });
  }

  function toggleContinuousPlay() {
    if (isContinuousPlaying) {
      if (audio) audio.pause();
      updateContinuousUI(false);
    } else {
      updateContinuousUI(true);
      playWebtoonIndex(0);
    }
  }

  function updateContinuousUI(playing) {
    isContinuousPlaying = playing;
    const btn = document.getElementById('continuousPlayBtn');
    const icon = document.getElementById('continuousIcon');
    const text = document.getElementById('continuousText');
    if (!btn) return;
    if (playing) {
      btn.classList.add('playing');
      if (icon) icon.textContent = '⏸️';
      if (text) text.textContent = '연속 낭독 중지';
    } else {
      btn.classList.remove('playing');
      if (icon) icon.textContent = '▶';
      if (text) text.textContent = '처음부터 연속 낭독';
    }
  }

  // ========================================================
  // 🎁 스토리북 완독 보상 및 축하 모달 엔진
  // ========================================================
  function getCurrentReaderInfo() {
    const savedName = localStorage.getItem('currentUserName') || '';
    const userParam = new URLSearchParams(window.location.search).get('user');
    const currentChild = localStorage.getItem('currentChild') || '';
    const currentUser = localStorage.getItem('currentUser') || '';

    let isMinsu = true;
    if (userParam === 'daughter' || userParam === 'minseo' || currentChild === 'minseo' || currentUser === 'daughter' || savedName === '민서') {
      isMinsu = false;
    } else if (userParam === 'son' || userParam === 'minsu' || currentChild === 'minsu' || currentUser === 'son' || savedName === '민수') {
      isMinsu = true;
    }

    const childName = isMinsu ? '민수' : '민서';
    const isAdmin = (savedName === '아빠' || savedName === '엄마' || savedName === '어른' || savedName === 'admin');

    let subject = (STORY_BOOK && STORY_BOOK.subject) || '';
    if (!subject) {
      const path = window.location.pathname.toLowerCase();
      if (path.includes('korean')) subject = '국어';
      else if (path.includes('math')) subject = '수학';
      else if (path.includes('english')) subject = '영어';
      else if (path.includes('science')) subject = '과학';
      else if (path.includes('society')) subject = '사회';
      else subject = '공부';
    }

    return { childName, isMinsu, isAdmin, subject };
  }

  const STORYBOOK_ENGINE_SRC = (typeof document !== 'undefined' && (
    document.currentScript?.src ||
    Array.from(document.scripts || []).find(s => (s.src || '').includes('storybook_engine.js'))?.src
  )) || null;

  function loadScriptOnce(relPath, matchToken) {
    if (typeof document === 'undefined' || !STORYBOOK_ENGINE_SRC) return Promise.resolve(false);
    const existing = Array.from(document.scripts || []).find(s => (s.src || '').includes(matchToken));
    if (existing) {
      if (existing.dataset?.loaded === '1') return Promise.resolve(true);
      return new Promise(resolve => {
        existing.addEventListener('load', () => resolve(true), { once: true });
        existing.addEventListener('error', () => resolve(false), { once: true });
        setTimeout(() => resolve(true), 1500);
      });
    }
    return new Promise(resolve => {
      const script = document.createElement('script');
      script.src = new URL(relPath, STORYBOOK_ENGINE_SRC).href;
      script.async = false;
      script.onload = () => { script.dataset.loaded = '1'; resolve(true); };
      script.onerror = () => { script.remove?.(); resolve(false); }; // 실패한 태그를 남기면 다음에 다시 실어 볼 수 없다
      document.head.appendChild(script);
    });
  }

  /** 시간표 부스트(오늘 배운 과목 경험치 1.2배·한도 150). 지급 부품이 있으면 스스로 쓴다. 못 실어도 보상은 막지 않는다. */
  async function ensureTimetableBoost() {
    if (window.TimetableBoost) return;
    await Promise.race([
      loadScriptOnce('../core/timetable-boost.js?v=fd371bba', 'timetable-boost.js'),
      new Promise(resolve => setTimeout(resolve, 3000))
    ]);
  }

  async function ensureRewardGrant() {
    if (window.MinminRewardGrant && typeof window.MinminRewardGrant.grant === 'function') {
      return window.MinminRewardGrant;
    }
    if (typeof APP_CONFIG === 'undefined' || typeof getDaughterRewardCount !== 'function') {
      await loadScriptOnce('../config.js?v=7a8f746e', '/config.js');
    }
    if (typeof window.calculateLevelInfo !== 'function') {
      await loadScriptOnce('../core/notion-study-logger.js?v=0dcf420e', 'notion-study-logger.js');
    }
    if (!window.MinminRewardGrant) {
      await loadScriptOnce('../core/reward-grant.js?v=15fb604c', 'reward-grant.js');
    }
    return window.MinminRewardGrant || null;
  }

  async function dispenseStorybookReward(childName, subject, currencyAmount = 3) {
    try {
      const [grantMod] = await Promise.all([ensureRewardGrant(), ensureTimetableBoost()]);
      if (!grantMod || typeof grantMod.grant !== 'function') {
        console.warn('[Storybook Reward] MinminRewardGrant를 불러오지 못했습니다.');
        return false;
      }
      const currentTheme = childName === '민서' ? '슬라임' : '마인크래프트';
      return await grantMod.grant(currencyAmount, true, null, {
        childName,
        currentTheme,
        subject,
        createdAt: Date.now()
      });
    } catch (err) {
      console.warn('[Storybook Reward Error]', err);
      return false;
    }
  }

  function showCompletionModal() {
    const { childName, isMinsu, isAdmin, subject } = getCurrentReaderInfo();
    window.TodayPath?.markDone({ child: childName, subject, kind: 'story' }); // 🛤️ 오늘의 길 (부모 검수면 장부가 스스로 거름)
    const bookId = (STORY_BOOK && STORY_BOOK.id) || window.location.pathname.split('/').pop().replace('.html', '');
    const todayStr = getKstTodayYMD();
    const rewardKey = `mimi_storybook_reward_${bookId}_${childName}_${todayStr}`;
    const alreadyClaimed = localStorage.getItem(rewardKey) === 'true';

    let modal = document.getElementById('storybookCompletionModal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'storybookCompletionModal';
      modal.className = 'storybook-completion-overlay';
      document.body.appendChild(modal);
    }

    const currencyUnit = isMinsu ? '💎 다이아몬드 +3개' : '🍬 하리보 젤리 +3개';
    const expUnit = `⭐ ${subject} 경험치 +3 EXP`;

    let bodyHtml = '';
    if (isAdmin) {
      bodyHtml = `
        <div class="completion-modal-icon">🛠️</div>
        <div class="completion-modal-title">완독 시뮬레이션 완료!</div>
        <div class="completion-modal-desc">
          <strong>[관리자 모드]</strong> 데이터 오염 방지막이 가동 중입니다.<br>
          정상 환경에서는 아이에게 <strong>${currencyUnit}</strong> 및 <strong>${expUnit}</strong>가 자동 적립됩니다.
        </div>
        <div class="reward-highlight-badge">🎟️ 무한 패스 검수 완료</div>
      `;
    } else if (alreadyClaimed) {
      bodyHtml = `
        <div class="completion-modal-icon">🌟</div>
        <div class="completion-modal-title">또 한 번 멋지게 완독했어요!</div>
        <div class="completion-modal-desc">
          이야기를 다시 읽으며 지식을 쑥쑥 다졌네요!<br>
          오늘의 완독 보상은 이미 받았지만, 반복해서 탐구하는 ${childName}의 모습이 최고예요! 👍
        </div>
        <div class="reward-highlight-badge">✨ 오늘도 완독 마스터!</div>
      `;
    } else {
      bodyHtml = `
        <div class="completion-modal-icon">🎉</div>
        <div class="completion-modal-title">축하합니다! 완독 달성!</div>
        <div class="completion-modal-desc">
          동화를 끝까지 훌륭하게 읽었어요!<br>
          멋진 탐험가 ${childName}에게 완독 보상을 지급합니다.
        </div>
        <div class="reward-highlight-badge">${currencyUnit} &amp; ${expUnit}</div>
      `;
      localStorage.setItem(rewardKey, 'true');
      dispenseStorybookReward(childName, subject, 3).then(success => {
        console.log(`[스토리북 보상 결과] ${childName} 완독 보상 지급:`, success);
      });
    }

    const backUrl = (STORY_BOOK && STORY_BOOK.backUrl) || 'javascript:history.back()';
    const backLabel = (STORY_BOOK && STORY_BOOK.backLabel) || '과목방으로 돌아가기';

    modal.innerHTML = `
      <div class="completion-modal-box">
        ${bodyHtml}
        <div class="completion-btn-row">
          <button type="button" class="btn-re-read" onclick="window.closeCompletionModal(true)">🔄 다시 읽기</button>
          <a href="${backUrl}" class="btn-back-room">🚪 ${backLabel}</a>
        </div>
      </div>
    `;
    const questButton = createQuestLinkButton();
    if (questButton) modal.querySelector('.completion-btn-row').before(questButton);
    const makeButton = createMakeLinkButton();
    if (makeButton) modal.querySelector('.completion-btn-row').before(makeButton);
    modal.style.display = 'flex';
  }

  function closeCompletionModal(reRead = false) {
    const modal = document.getElementById('storybookCompletionModal');
    if (modal) modal.style.display = 'none';
    if (reRead) {
      currentPageIndex = 0;
      if (currentMode === 'ebook') {
        renderEbook();
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }

  // 전역 노출 바인딩
  window.initStorybook = initStorybook;
  window.setViewerMode = setViewerMode;
  window.changePage = changePage;
  window.toggleEbookAudio = toggleEbookAudio;
  window.toggleContinuousPlay = toggleContinuousPlay;
  window.playWebtoonCardAudio = playWebtoonCardAudio;
  window.showCompletionModal = showCompletionModal;
  window.closeCompletionModal = closeCompletionModal;
  window.dispenseStorybookReward = dispenseStorybookReward;

  function bootStorybook() {
    if (window.STORY_BOOK) {
      initStorybook(window.STORY_BOOK);
    } else {
      setTimeout(() => {
        if (window.STORY_BOOK) initStorybook(window.STORY_BOOK);
      }, 50);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootStorybook);
  } else {
    bootStorybook();
  }
})();
