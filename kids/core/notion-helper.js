// ==============================================================================
// 🏰 [Notion Helper Facade] 노션 통합 대문 파사드 엔진 (notion-helper.js)
// - 역할: 6대 전문 서브모듈 자동 로드 및 기존 전역 API 100% 하위 호환성 브리지
// - 골디락스 응집도: 1,551줄 ➔ ~280줄 초경량 대문 파사드로 다이어트 완료
// ==============================================================================

// ----------------------------------------------------
// 0. 전사 공통 환경 변수 및 DB ID (SSOT)
// ----------------------------------------------------
var PROXY_URL = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.WORKER_PROXY_URL) ? APP_CONFIG.WORKER_PROXY_URL : "https://minmin-notion.awslike6.workers.dev";
var STUDY_LOG_DB_ID = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.STUDY_LOG_DB_ID) ? APP_CONFIG.STUDY_LOG_DB_ID : "37aa27115b688001b2ffe5e6c8f82ab2";
var INVENTORY_DB_ID = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.INVENTORY_DB_ID) ? APP_CONFIG.INVENTORY_DB_ID : "374a27115b688042bb61e6a102242e12";
var VOCA_DB_ID = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.VOCA_DB_ID) ? APP_CONFIG.VOCA_DB_ID : "375a27115b688038b686d3994ee12919";
var NOTION_CHAT_MEMORY_DB_ID = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.NOTION_CHAT_MEMORY_DB_ID) ? APP_CONFIG.NOTION_CHAT_MEMORY_DB_ID : "373a27115b6880ba82cdfeaa1c825547";
var TIMETABLE_DB_ID = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.TIMETABLE_DB_ID) ? APP_CONFIG.TIMETABLE_DB_ID : "e3f9b3917c2b48bfa3d47db4bd0545fd";

// 🕒 전역 학습 시작 시간 자동 기록
window.roomStartTime = window.roomStartTime || new Date();

// ----------------------------------------------------
// 1. 6대 전문 서브모듈 자동 동적 로더 (Auto Module Loader)
// ----------------------------------------------------
(function _initNotionFacade() {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const submodules = [
        'study-activity.js?v=8832ec91', // foreground, idle, interval ledger
        'notion-cache-manager.js?v=4fa80582', // ⚡ 캐시 & 프리패치 & syncAllNotionData
        'notion-api-client.js?v=60ec4032',      // 🌐 Worker 통신 & VOCA/독해 쿼리·파서, 노션 페이지 본문 읽기
        'notion-timetable.js?v=66d2fab3',      // ⏰ 시간표 파서·조회·캐시 (한 벌, 2026-11-27 묶음 D — 예전엔 api-client 안에 사본이 있었음)
        'study-log-store.js?v=a70f7aaa', // 📒 학습일지 일일 Upsert & 연속 학습 스트릭 단일 원천
        'learning-log.js?v=5bd6036a', // 📒 문항 단위 학습 기록 (학습일지 행의 '문항기록' 칸)
        'timetable-boost.js?v=fd371bba', // 🚀 시간표 부스트(오늘 복습 1.2배·한도 150, 내일 예습 완주 +7) — 과목방에서도 적용 (2026-11-23)
        'today-path.js?v=edfa3cab', // 🛤️ 오늘의 길 완료 장부 (과목방·독해 완료 신호, lobby.html과 같은 버전 문자열)
        'notion-study-logger.js?v=0dcf420e', // 📝 학습일지 & 보상/레벨업 전송 엔진
        'stt-debouncer.js?v=11e203dd',      // 🎙️ STT 음성인식 디바운서
        'mission-reward-engine.js?v=ce6ba87e',  // 💎 미션 보상 및 축하 모달
        'quiz-feedback-overlay.js?v=37cb3099',  // 🛡️ 오답 피드백 오버레이 & 이탈 방지 가드
        'gemini-chat.js?v=d68ecb1a',        // 🧚 AI 요정 대화 (Worker 프록시 호출·재시도·안내 문구)
        'chat-memory.js?v=ffe980a6' // 🧠 AI 대화 기억 보관소 저장 (창 닫을 때 요약 1줄)
    ];

    // 실렸거나 실패한 파일 이름 — _waitForModule이 더 기다릴지 정한다 (2026-12-27 묶음 L)
    const settled = window.__notionPartsSettled = window.__notionPartsSettled || new Set();

    let basePath = '';
    const scripts = document.getElementsByTagName('script');
    for (let i = scripts.length - 1; i >= 0; i--) {
        const src = scripts[i].src || '';
        if (src.includes('notion-helper.js')) {
            basePath = src.substring(0, src.lastIndexOf('/') + 1);
            break;
        }
    }

    if (basePath) {
        submodules.forEach(mod => {
            // 같은 파일이면 버전(내용 해시, scripts/stamp_versions.mjs)도 같으므로 쿼리는 빼고 「이 폴더의 그 파일」인지만 본다 —
            // 로비 코어 로더처럼 다른 버전 글자로 먼저 실린 경우에도 두 번 싣지 않게, 다른 폴더의 같은 이름 파일과는 구분 (2026-11-24)
            const target = basePath + mod.split('?')[0];
            const existing = Array.from(document.scripts).find(s => (s.src || '').split(/[?#]/)[0] === target);
            const settle = () => settled.add(mod.split('?')[0]);
            if (existing) {
                // 다른 태그가 먼저 실었으면 그 태그의 결과를 본다. 이미 끝난 태그는 신호를 못 받으므로 화면이 다 열렸을 때 끝난 것으로 친다
                existing.addEventListener?.('load', settle);
                existing.addEventListener?.('error', settle);
                if (document.readyState !== 'complete') window.addEventListener?.('load', settle);
            } else {
                const s = document.createElement('script');
                s.src = basePath + mod;
                s.async = false; // 실행 순서 보장
                s.onload = s.onerror = settle;
                document.head.appendChild(s);
            }
        });
    }
})();

// ----------------------------------------------------
// 2. 투명한 프록시 브리지 (서브모듈 지연 로딩 대응 Safe Wrapper)
// ----------------------------------------------------

// ⚡ VOCA 쿼리
async function fetchVocaFromNotion(options = {}) {
    if (window.NotionApiClient && typeof window.NotionApiClient.fetchVocaFromNotion === 'function') {
        return window.NotionApiClient.fetchVocaFromNotion(options);
    }
    await _waitForModule('NotionApiClient');
    if (window.NotionApiClient?.fetchVocaFromNotion) {
        return window.NotionApiClient.fetchVocaFromNotion(options);
    }
    return _loadFailed([]);
}

// ⚡ 백그라운드 프리패치
async function prefetchVocaData(studentName = null) {
    if (window.NotionCacheManager && typeof window.NotionCacheManager.prefetchVocaData === 'function') {
        return window.NotionCacheManager.prefetchVocaData(studentName);
    }
    await _waitForModule('NotionCacheManager');
    if (window.NotionCacheManager?.prefetchVocaData) {
        return window.NotionCacheManager.prefetchVocaData(studentName);
    }
}

async function prefetchReadingData(options = {}) {
    if (window.NotionCacheManager && typeof window.NotionCacheManager.prefetchReadingData === 'function') {
        return window.NotionCacheManager.prefetchReadingData(options);
    }
    await _waitForModule('NotionCacheManager');
    if (window.NotionCacheManager?.prefetchReadingData) {
        return window.NotionCacheManager.prefetchReadingData(options);
    }
}

// 🔄 전사 통합 마스터 동기화
async function syncAllNotionData(options = {}) {
    if (window.NotionCacheManager && typeof window.NotionCacheManager.syncAllNotionData === 'function') {
        return window.NotionCacheManager.syncAllNotionData(options);
    }
    await _waitForModule('NotionCacheManager');
    if (window.NotionCacheManager?.syncAllNotionData) {
        return window.NotionCacheManager.syncAllNotionData(options);
    }
}

// 🍞 동기화 토스트
function showNotionSyncToast(msg) {
    if (window.NotionCacheManager && typeof window.NotionCacheManager.showNotionSyncToast === 'function') {
        return window.NotionCacheManager.showNotionSyncToast(msg);
    }
}

// 📖 독해 및 도서관
async function fetchLibraryBooksFromNotion(options = {}) {
    if (window.NotionApiClient && typeof window.NotionApiClient.fetchLibraryBooksFromNotion === 'function') {
        return window.NotionApiClient.fetchLibraryBooksFromNotion(options);
    }
    await _waitForModule('NotionApiClient');
    if (!window.NotionApiClient) return _loadFailed([]);
    return window.NotionApiClient.fetchLibraryBooksFromNotion?.(options) || [];
}

async function fetchReadingPassagesFromNotion(options = {}) {
    if (window.NotionApiClient && typeof window.NotionApiClient.fetchReadingPassagesFromNotion === 'function') {
        return window.NotionApiClient.fetchReadingPassagesFromNotion(options);
    }
    await _waitForModule('NotionApiClient');
    if (!window.NotionApiClient) return _loadFailed([]);
    return window.NotionApiClient.fetchReadingPassagesFromNotion?.(options) || [];
}

// ⏰ 시간표
async function fetchTimetableFromNotion(options = {}) {
    if (window.NotionTimetable && typeof window.NotionTimetable.fetchTimetableFromNotion === 'function') {
        return window.NotionTimetable.fetchTimetableFromNotion(options);
    }
    await _waitForModule('NotionTimetable');
    if (!window.NotionTimetable) return _loadFailed([]);
    return window.NotionTimetable.fetchTimetableFromNotion?.(options) || [];
}

async function fetchDualTimetableFromNotion() {
    if (window.NotionTimetable && typeof window.NotionTimetable.fetchDualTimetableFromNotion === 'function') {
        return window.NotionTimetable.fetchDualTimetableFromNotion();
    }
    await _waitForModule('NotionTimetable');
    if (!window.NotionTimetable) return _loadFailed({ staticRows: [], overlayRows: [], allRows: [] });
    return window.NotionTimetable.fetchDualTimetableFromNotion?.() || { staticRows: [], overlayRows: [], allRows: [] };
}

async function updateTimetableItemComplete(pageId, isCompleted) {
    if (window.NotionTimetable && typeof window.NotionTimetable.updateTimetableItemComplete === 'function') {
        return window.NotionTimetable.updateTimetableItemComplete(pageId, isCompleted);
    }
    await _waitForModule('NotionTimetable');
    return window.NotionTimetable?.updateTimetableItemComplete?.(pageId, isCompleted) || false;
}

// 📝 학습일지 & 보상
async function sendStudyLogToNotion(options = {}) {
    if (window.NotionStudyLogger && typeof window.NotionStudyLogger.sendStudyLogToNotion === 'function') {
        return window.NotionStudyLogger.sendStudyLogToNotion(options);
    }
    await _waitForModule('NotionStudyLogger');
    return window.NotionStudyLogger?.sendStudyLogToNotion?.(options) || false;
}

async function grantRewardAndShowUI(earned, isSilent = false, customExpType = null) {
    if (window.NotionStudyLogger && typeof window.NotionStudyLogger.grantRewardAndShowUI === 'function') {
        return window.NotionStudyLogger.grantRewardAndShowUI(earned, isSilent, customExpType);
    }
    await _waitForModule('NotionStudyLogger');
    return window.NotionStudyLogger?.grantRewardAndShowUI?.(earned, isSilent, customExpType) || false;
}

function calculateLevelInfo(totalRewards) {
    if (window.NotionStudyLogger && typeof window.NotionStudyLogger.calculateLevelInfo === 'function') {
        return window.NotionStudyLogger.calculateLevelInfo(totalRewards);
    }
    let level = 1; let requiredForNext = 20; let accumulatedForCurrentLevel = 0; 
    while (totalRewards >= accumulatedForCurrentLevel + requiredForNext) {
        accumulatedForCurrentLevel += requiredForNext; level++; requiredForNext = 20 + (level - 1) * 5; 
    }
    return { level, requiredForNext, remainingForNext: requiredForNext - (totalRewards - accumulatedForCurrentLevel), currentLevelProgress: totalRewards - accumulatedForCurrentLevel };
}

async function updateVocaMasteryStatus(pageId, isMastered) {
    if (window.NotionApiClient && typeof window.NotionApiClient.updateVocaMasteryStatus === 'function') {
        return window.NotionApiClient.updateVocaMasteryStatus(pageId, isMastered);
    }
    await _waitForModule('NotionApiClient');
    return window.NotionApiClient?.updateVocaMasteryStatus?.(pageId, isMastered) || false;
}

// 헬퍼: 부품이 실릴 때까지 기다린다. 파일이 실렸거나 실패한 것이 확인되면 바로 끝내고, 응답이 없을 때만 15초까지 기다린다.
// (예전엔 1.5초만 기다려, 느린 통신에서 노션에 묻지도 않고 「자료 없음」이 되었다 — 2026-12-27 묶음 L)
function _waitForModule(moduleName, maxTimeout = 15000) {
    // NotionApiClient → notion-api-client.js
    const file = moduleName.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase() + '.js';
    return new Promise(resolve => {
        if (window[moduleName]) return resolve();
        const start = Date.now();
        const timer = setInterval(() => {
            if (window[moduleName] || window.__notionPartsSettled?.has(file) || (Date.now() - start > maxTimeout)) {
                clearInterval(timer);
                resolve();
            }
        }, 30);
    });
}

// 헬퍼: 부품을 못 실어 자료를 못 받았을 때 — 빈 결과에 loadFailed 표시를 달고 화면 위에 한 번만 알린다
function _loadFailed(empty) {
    console.error('[notion-helper] 노션 부품을 싣지 못해 자료를 받지 못했습니다.');
    const id = 'notionLoadFailedNotice';
    if (document.body && !document.getElementById(id)) {
        const box = document.createElement('div');
        box.id = id;
        box.setAttribute('role', 'alert');
        box.textContent = '자료를 불러오지 못했어요. 인터넷을 확인하고 새로 고침해 주세요. (누르면 닫혀요)';
        box.style.cssText = 'position:fixed;left:12px;right:12px;top:12px;z-index:99999;padding:12px 16px;border-radius:12px;'
            + 'background:#7f1d1d;color:#fff;font-size:1rem;line-height:1.5;text-align:center;box-shadow:0 4px 16px rgba(0,0,0,.3);cursor:pointer';
        box.onclick = () => box.remove();
        document.body.appendChild(box);
    }
    empty.loadFailed = true;
    return empty;
}

// ----------------------------------------------------
// 3. 전역 네임스페이스 및 하위 호환성 100% 바인딩
// ----------------------------------------------------
window.fetchVocaFromNotion = fetchVocaFromNotion;
window.prefetchVocaData = prefetchVocaData;
window.prefetchReadingData = prefetchReadingData;
window.syncAllNotionData = syncAllNotionData;
window.showNotionSyncToast = showNotionSyncToast;
window.fetchLibraryBooksFromNotion = fetchLibraryBooksFromNotion;
window.fetchReadingPassagesFromNotion = fetchReadingPassagesFromNotion;
window.fetchTimetableFromNotion = fetchTimetableFromNotion;
window.fetchDualTimetableFromNotion = fetchDualTimetableFromNotion;
window.updateTimetableItemComplete = updateTimetableItemComplete;
window.sendStudyLogToNotion = sendStudyLogToNotion;
window.grantRewardAndShowUI = grantRewardAndShowUI;
window.calculateLevelInfo = calculateLevelInfo;
window.updateVocaMasteryStatus = updateVocaMasteryStatus;
