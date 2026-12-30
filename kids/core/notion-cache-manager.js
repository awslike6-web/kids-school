// ==============================================================================
// ⚡ [Notion Cache Manager] 노션 데이터 전사 캐시 & 프리패치 매니저 (notion-cache-manager.js)
// - 단일 책임: LocalStorage 1일 캐시 관리, 백그라운드 프리패치, 전사 마스터 동기화, 캐시 무효화
// - 골디락스 응집도: ~300줄 컴팩트 독립 모듈
// ==============================================================================

(function(window) {
    'use strict';

    // ----------------------------------------------------
    // 1. VOCA 단어 캐시 관리
    // ----------------------------------------------------
    // 🕒 캐시 날짜는 한국 시간 기준 (UTC로 자르면 오전 9시 전에는 전날 캐시를 씀)
    function kstTodayStr() {
        const kst = new Date(Date.now() + 9 * 3600000);
        return `${kst.getUTCFullYear()}-${String(kst.getUTCMonth() + 1).padStart(2, '0')}-${String(kst.getUTCDate()).padStart(2, '0')}`;
    }

    const VOCA_CACHE_PREFIX = "MINMIN_VOCA_CACHE_V13_";

    function _getVocaCacheKey(studentName, dbId) {
        const todayStr = kstTodayStr(); // YYYY-MM-DD
        const name = (studentName || 'ALL').trim();
        return `${VOCA_CACHE_PREFIX}${dbId}_${name}_${todayStr}`;
    }

    function _loadVocaFromCache(studentName, dbId) {
        try {
            const key = _getVocaCacheKey(studentName, dbId);
            const cachedStr = localStorage.getItem(key);
            if (!cachedStr) return null;
            const parsed = JSON.parse(cachedStr);
            if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
                return parsed.records;
            }
        } catch (e) {
            console.warn("[VOCA Cache] 캐시 로드 오류:", e);
        }
        return null;
    }

    // 가장 최근의 전체(ALL) 저장분 { date, records, syncedAt, fullDate }. 날짜가 지난 것도 돌려준다 — 바뀐 낱말만 받아 합칠 바탕 (2026-12-30).
    // 전체를 새로 받은 지(fullDate) 7일이 넘었거나 그 표시가 없는 옛 저장분은 쓰지 않는다.
    const SNAPSHOT_MAX_DAYS = 7;
    function _loadVocaSnapshot(dbId) {
        try {
            const prefix = `${VOCA_CACHE_PREFIX}${dbId}_ALL_`;
            let latest = null;
            for (let i = 0; i < localStorage.length; i++) {
                const k = localStorage.key(i);
                if (k && k.startsWith(prefix) && (!latest || k > latest)) latest = k;
            }
            if (!latest) return null;
            const { records, syncedAt, fullDate } = JSON.parse(localStorage.getItem(latest));
            const age = (Date.parse(kstTodayStr()) - Date.parse(fullDate)) / 86400000;
            if (!Array.isArray(records) || records.length === 0 || !Number.isFinite(syncedAt) || !(age >= 0 && age <= SNAPSHOT_MAX_DAYS)) return null;
            return { date: latest.slice(prefix.length), records, syncedAt, fullDate };
        } catch (e) {
            console.warn("[VOCA Cache] 지난 저장분 로드 오류:", e);
            return null;
        }
    }

    // meta: { syncedAt: 받기 시작한 시각(ms), fullDate: 전체를 새로 받은 날 } — 다음 날 바뀐 것만 받을 때 쓴다
    function _saveVocaToCache(studentName, dbId, records, meta = {}) {
        try {
            if (!Array.isArray(records) || records.length === 0) return;
            const todayStr = kstTodayStr();
            const key = _getVocaCacheKey(studentName, dbId);
            
            // 이전 날짜 및 구버전 캐시 전수 정리
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && k.includes("_VOCA_CACHE_") && (!k.startsWith(VOCA_CACHE_PREFIX) || !k.endsWith(todayStr))) {
                    localStorage.removeItem(k);
                }
            }
            
            // 💡 localStorage 용량(5MB) 방어를 위해 핵심 필드만 슬림화하여 저장
            const slimRecords = records.map(r => ({
                id: r.id,
                word: r.word,
                meaning: r.meaning,
                detailContext: r.detailContext || "",
                imageUrl: r.imageUrl || null,
                audioUrl: r.audioUrl || null,
                interactiveUrl: r.interactiveUrl || null,
                pos: r.pos || "",
                wordType: r.wordType || r.type || "",
                type: r.type || r.wordType || "",
                stage: r.stage || "기본 단원",
                level: r.level || "기본 단원",
                grades: r.grades || [],
                grade: r.grade || "공통",
                subject: r.subject || [],
                target: r.target || [],
                isAchieved: !!r.isAchieved,
                examScope: !!r.examScope,
                mastery: r.mastery || "",
                createdTime: r.createdTime || null,
                hint: r.hint || "",
                areaZone: r.areaZone || ""
            }));

            localStorage.setItem(key, JSON.stringify({
                date: todayStr,
                timestamp: Date.now(),
                syncedAt: meta.syncedAt,
                fullDate: meta.fullDate,
                records: slimRecords
            }));
        } catch (e) {
            console.warn("[VOCA Cache] 캐시 저장 실패 (용량 초과 등):", e);
        }
    }

    function clearVocaCache(studentName = null) {
        try {
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && k.includes("_VOCA_CACHE_")) {
                    if (!studentName || k.includes(`_${studentName.trim()}_`)) {
                        localStorage.removeItem(k);
                    }
                }
            }
            console.log("⚡ [VOCA Cache] 단어 캐시가 성공적으로 초기화되었습니다.");
        } catch (e) {
            console.warn("[VOCA Cache] 캐시 초기화 실패:", e);
        }
    }

    // ----------------------------------------------------
    // 2. 독해 & 도서관 지문 캐시 관리
    // ----------------------------------------------------
    const READING_CACHE_PREFIX = "MINMIN_READING_CACHE_V1_";
    const LIBRARY_CACHE_PREFIX = "MINMIN_LIBRARY_CACHE_V1_";

    function _getReadingCacheKey(subject, track, studentName) {
        const todayStr = kstTodayStr();
        const sName = (studentName || 'ALL').trim();
        const tr = (track || 'ALL').replace(/\s+/g, '_');
        return `${READING_CACHE_PREFIX}${subject}_${tr}_${sName}_${todayStr}`;
    }

    function _loadReadingFromCache(subject, track, studentName) {
        try {
            const key = _getReadingCacheKey(subject, track, studentName);
            const cachedStr = localStorage.getItem(key);
            if (!cachedStr) return null;
            const parsed = JSON.parse(cachedStr);
            if (parsed && Array.isArray(parsed.records) && parsed.records.length > 0) {
                return parsed.records;
            }
        } catch (e) {
            console.warn("[Reading Cache] 캐시 로드 오류:", e);
        }
        return null;
    }

    function _saveReadingToCache(subject, track, studentName, records) {
        try {
            if (!Array.isArray(records) || records.length === 0) return;
            const todayStr = kstTodayStr();
            const key = _getReadingCacheKey(subject, track, studentName);
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && k.includes("_READING_CACHE_") && (!k.startsWith(READING_CACHE_PREFIX) || !k.endsWith(todayStr))) {
                    localStorage.removeItem(k);
                }
            }
            localStorage.setItem(key, JSON.stringify({
                date: todayStr,
                timestamp: Date.now(),
                records
            }));
        } catch (e) {
            console.warn("[Reading Cache] 캐시 저장 실패:", e);
        }
    }

    // ----------------------------------------------------
    // 3. 시간표 캐시 관리 (SWR 지원)
    // ----------------------------------------------------
    const TIMETABLE_CACHE_KEY = "MINMIN_TIMETABLE_CACHE_V11";

    function loadTimetableFromCache() {
        try {
            const str = localStorage.getItem(TIMETABLE_CACHE_KEY);
            if (!str) return null;
            return JSON.parse(str);
        } catch (e) {
            console.warn("[Timetable Cache] 로드 오류:", e);
            return null;
        }
    }

    function saveTimetableToCache(data) {
        try {
            localStorage.setItem(TIMETABLE_CACHE_KEY, JSON.stringify({
                staticRows: data.staticRows || [],
                overlayRows: data.overlayRows || [],
                allRows: data.allRows || [],
                cachedAt: Date.now()
            }));
        } catch (e) {
            console.warn("[Timetable Cache] 저장 실패:", e);
        }
    }

    function clearTimetableCache() {
        try {
            localStorage.removeItem(TIMETABLE_CACHE_KEY);
            console.log("⚡ [Timetable Cache] 시간표 캐시가 초기화되었습니다.");
        } catch (e) {}
    }

    // ----------------------------------------------------
    // 4. 백그라운드 프리패치 엔진 (논블로킹)
    // ----------------------------------------------------
    // 오늘 저장분이 「지난 것 + 바뀐 것」이면 화면이 먼저 뜬 뒤(3초) 전체를 새로 받아 바꾼다: 노션에서 지운 낱말이 이때 사라진다.
    // 받는 중에 화면을 나가면 다음에 로비·과목방을 열 때 다시 한다. 실패해도 오늘 저장분은 그대로 남는다.
    const FULL_REFRESH_DELAY_MS = 3000;
    let fullRefreshTimer = null;
    function scheduleFullVocaRefresh(target, dbId) {
        if (fullRefreshTimer || typeof window.fetchVocaFromNotion !== 'function') return;
        const snapshot = _loadVocaSnapshot(dbId);
        if (!snapshot || snapshot.date !== kstTodayStr() || snapshot.fullDate === snapshot.date) return;
        fullRefreshTimer = setTimeout(async () => {
            try { await window.fetchVocaFromNotion({ dbId, studentName: target, filterByStudent: false, forceRefresh: true }); }
            catch (e) { console.warn('[VOCA Prefetch] 전체 새로 받기 지연:', e); }
            fullRefreshTimer = null;
        }, FULL_REFRESH_DELAY_MS);
    }

    async function prefetchVocaData(studentName = null) {
        try {
            let target = (studentName || window.currentUserName || '민수').trim();
            if (['아빠', '엄마', '어른', 'admin'].includes(target)) {
                const profile = window.currentProfile || localStorage.getItem('currentUser') || 'son';
                target = profile === 'daughter' ? '민서' : '민수';
            }

            const dbId = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.VOCA_DB_ID) || "375a27115b688038b686d3994ee12919";
            // 전체(ALL)를 한 번 받아 두면 용어사전방(전체)과 과목방·퀘스트(아이별, ALL을 걸러 씀)가 모두 이 캐시를 쓴다 (2026-11-19).
            // 예전엔 아이 캐시만 받아서 용어사전방이 매일 첫 방문마다 2천여 행을 다시 받았다(약 15초).
            const existing = _loadVocaFromCache('ALL', dbId);
            if (existing && existing.length > 0) {
                console.log(`⚡ [VOCA Prefetch] 전체 단어 캐시가 이미 준비되어 있습니다 (${existing.length}건).`);
                scheduleFullVocaRefresh(target, dbId);
                return;
            }

            console.log(`🚀 [VOCA Prefetch] 전체 단어 데이터를 백그라운드에서 사전 동기화합니다... (${target} 접속)`);
            if (typeof window.fetchVocaFromNotion === 'function') {
                await window.fetchVocaFromNotion({ studentName: target, filterByStudent: false, forceRefresh: false });
                console.log(`✅ [VOCA Prefetch] ${target} 백그라운드 프리패치 완료!`);
                scheduleFullVocaRefresh(target, dbId);
            }
        } catch (e) {
            console.warn(`⚠️ [VOCA Prefetch] 사전 동기화 지연:`, e);
        }
    }

    async function prefetchReadingData(options = {}) {
        try {
            const student = options.student || (window.currentUserName === '민서' ? '민서' : '민수');
            const subject = options.subject || "국어";
            if (typeof window.fetchReadingPassagesFromNotion === 'function') {
                await Promise.allSettled([
                    window.fetchReadingPassagesFromNotion({ subject, track: "🏥 센터 독해", student, forceRefresh: false }),
                    window.fetchReadingPassagesFromNotion({ subject, track: "🏫 교과서 독해", student, forceRefresh: false })
                ]);
            }
        } catch (e) {}
    }

    // ----------------------------------------------------
    // 5. 전사 공통 마스터 동기화 & 토스트 알림
    // ----------------------------------------------------
    async function syncAllNotionData(options = {}) {
        const student = options.student || (window.currentUserName === '민서' ? '민서' : '민수');
        console.log(`🔄 [syncAllNotionData] 노션 전체 데이터 동기화 시작 (학생: ${student})...`);

        // 1) 모든 노션 로컬 캐시 일괄 삭제
        try {
            for (let i = localStorage.length - 1; i >= 0; i--) {
                const k = localStorage.key(i);
                if (k && (k.includes("_VOCA_CACHE_") || k.includes("_READING_CACHE_") || k.includes("_LIBRARY_CACHE_") || k.includes("_CURRICULUM_CACHE_"))) {
                    localStorage.removeItem(k);
                }
            }
        } catch (e) {}

        // 2) 전체 핵심 데이터 일괄 재수급 (강제 새로고침)
        try {
            const tasks = [];
            if (typeof window.fetchVocaFromNotion === 'function') {
                tasks.push(window.fetchVocaFromNotion({ studentName: student, forceRefresh: true }));
            }
            if (typeof window.fetchReadingPassagesFromNotion === 'function') {
                tasks.push(window.fetchReadingPassagesFromNotion({ subject: "국어", track: "🏥 센터 독해", student, forceRefresh: true }));
                tasks.push(window.fetchReadingPassagesFromNotion({ subject: "국어", track: "🏫 교과서 독해", student, forceRefresh: true }));
            }
            if (typeof window.fetchLibraryBooksFromNotion === 'function') {
                tasks.push(window.fetchLibraryBooksFromNotion({ forceRefresh: true }));
            }
            await Promise.allSettled(tasks);
        } catch (e) {
            console.warn("일부 동기화 실패:", e);
        }

        // 3) 토스트 알림
        showNotionSyncToast("✅ 노션 전체 데이터가 최신 상태로 동기화되었습니다!");
        return true;
    }

    function showNotionSyncToast(msg) {
        let toast = document.getElementById('notionSyncToast');
        if (!toast) {
            toast = document.createElement('div');
            toast.id = 'notionSyncToast';
            toast.style.cssText = `
                position: fixed; top: 20px; left: 50%; transform: translateX(-50%) translateY(-100px);
                background: linear-gradient(135deg, #10b981 0%, #059669 100%);
                color: #fff; font-family: 'Jua', sans-serif; font-size: 1.05rem;
                padding: 12px 24px; border-radius: 30px; box-shadow: 0 8px 25px rgba(0,0,0,0.3);
                z-index: 99999; transition: transform 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
                pointer-events: none; border: 2px solid rgba(255,255,255,0.3);
            `;
            document.body.appendChild(toast);
        }
        toast.textContent = msg;
        toast.style.transform = "translateX(-50%) translateY(0)";
        setTimeout(() => {
            if (toast) toast.style.transform = "translateX(-50%) translateY(-100px)";
        }, 2800);
    }

    // ----------------------------------------------------
    // 6. 전역 노출 및 네임스페이스 바인딩 (하위 호환 100%)
    // ----------------------------------------------------
    window.NotionCacheManager = {
        _getVocaCacheKey,
        _loadVocaFromCache,
        _loadVocaSnapshot,
        _saveVocaToCache,
        clearVocaCache,
        _getReadingCacheKey,
        _loadReadingFromCache,
        _saveReadingToCache,
        loadTimetableFromCache,
        saveTimetableToCache,
        clearTimetableCache,
        prefetchVocaData,
        prefetchReadingData,
        syncAllNotionData,
        showNotionSyncToast
    };

    // 기존 단독 전역 바인딩 보존
    window._loadVocaFromCache = _loadVocaFromCache;
    window._loadVocaSnapshot = _loadVocaSnapshot;
    window._saveVocaToCache = _saveVocaToCache;
    window.clearVocaCache = clearVocaCache;
    window._loadReadingFromCache = _loadReadingFromCache;
    window._saveReadingToCache = _saveReadingToCache;
    window.loadTimetableFromCache = loadTimetableFromCache;
    window.saveTimetableToCache = saveTimetableToCache;
    window.clearTimetableCache = clearTimetableCache;
    window.prefetchVocaData = prefetchVocaData;
    window.prefetchReadingData = prefetchReadingData;
    window.syncAllNotionData = syncAllNotionData;
    window.showNotionSyncToast = showNotionSyncToast;

})(typeof window !== 'undefined' ? window : this);
