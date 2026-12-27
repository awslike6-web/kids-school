// 📄 kids/config.js (김s 공부방 가문별 환경변수 및 코어 엔진 통제소)

var APP_CONFIG = {
    // 🔄 [핵심] 순정/개조 하이브리드 제어 스위치
    // true: 아빠 PM의 최신 코어 엔진을 실시간으로 다운로드하여 구동합니다. (자동 업데이트 모드 - 코딩 초보자 권장)
    // false: 내 깃허브(로컬)에 있는 core 폴더의 파일을 직접 참조하여 구동합니다. (독립 커스텀 모드 - 얼리어답터 권장)
    useRemoteCore: false, 

    // 🌐 아빠 PM의 마스터 깃허브 주소 (useRemoteCore가 true일 때 여기서 코어를 가져옵니다)
    // 🚨 (아버님의 실제 깃허브 페이지 루트 주소로 변경해 주세요!)
    MASTER_REPO_URL: "https://minmin-papa.github.io/kids-school", 

    // 📡 노션 API 프록시 주소 (각 가정에서 구축한 클라우드플레어 워커 주소 입력)
    WORKER_PROXY_URL: "https://minmin-notion.awslike6.workers.dev",
    TTS_WORKER_URL: "https://minmin-notion.awslike6.workers.dev/api/tts", // ⚡ 실시간 Edge Neural AI 음성 프록시 주소
    EDGE_TTS_VOICE: "ko-KR-SunHiNeural", // 선희(기본) | 인준(ko-KR-InJoonNeural)
    DEFAULT_ENGLISH_VOICE: "en-US-JennyNeural", // 🇺🇸 미국 원어민 선생님 톤 (Jenny)

    // 🤖 Gemini AI 프록시 보안 (클라우드플레어 워커 시크릿으로만 안전 관리, 브라우저 하드코딩 금지)
    GEMINI_API_KEY: "",

    // 🎙️ 실시간 음성은 Worker /api/tts만 부른다 (OpenAI 대체도 Worker 비밀값으로 서버에서). 브라우저에 음성 키를 두지 않는다

    // 🗄️ 노션 데이터베이스 ID 세팅
    INVENTORY_DB_ID: "374a27115b688042bb61e6a102242e12", // 인벤토리(보상/경험치) 창고 ID
    STUDY_LOG_DB_ID: "37aa27115b688001b2ffe5e6c8f82ab2", // 학습현황(일지) DB ID
    VOCA_DB_ID: "375a27115b688038b686d3994ee12919",      // 용어사전/받아쓰기 데이터베이스 ID
    NOTION_CHAT_MEMORY_DB_ID: "373a27115b6880ba82cdfeaa1c825547", // AI 대화 기억 보관소 DB ID
    STATIC_TIMETABLE_DB_ID: "32ba27115b68828bbda201a1bdce12fc", // 🏛️ 아이들 고정 시간표 DB (학기 1회 입력)
    EVENT_OVERLAY_DB_ID: "e3f9b3917c2b48bfa3d47db4bd0545fd",    // 📢 학사일정 및 알림장 DB (동적 이벤트 오버레이)
    TIMETABLE_DB_ID: "e3f9b3917c2b48bfa3d47db4bd0545fd",        // 레거시 호환 ID
    DIARY_DB_ID: "3dfa27115b688010a85be385f91d64ee",            // 📖 신규 성장 갤러리 & 마음일기 실시간 노션 DB ID
    GALLERY_DB_ID: "3dfa27115b688010a85be385f91d64ee",          // 🎨 꿈나무 갤러리 & 마음일기 실시간 노션 DB ID (3dfa2711...)
    CURRICULUM_DB_ID: "3e8a27115b68806d94bfc81e9b3435fa",       // 🏛️ 공부방 교재·사료 마스터 DB ID (전 과목 공용)
    FAMILY_QUIZ_DB_ID: "41ca27115b68801daa15dcd2844b913e",      // 🧩 가족 출제 DB (오빠가 낸 문제, docs/family_quiz_spec.md)
    CLASSCARD_DB_ID: "426a27115b6880c38712d98cf367adb4",        // 🃏 영어 클래스카드 연습 카드 DB (docs/english_spec.md §2-3, 등록 scripts/register_classcard.py)
    THEATER_DB_ID: "436a27115b6881d482b3e870e56486d3",          // 🎬 미니 극장 DB (docs/mini_theater_spec.md)

    // 🏰 Master Tower 종합 관제탑 (아빠 프로필 전용)
    MASTER_TOWER_URL: "https://master-tower.awslike6.workers.dev/",

    // ⏱️ 스크린 가디언 서버 (로비 시간 저금통 조회 GET /api/kid/status, 가족 키로만 열림)
    GUARDIAN_API_URL: "https://kids-screen-guardian.awslike6.workers.dev",

    // 👦👧 자녀 프로필 세팅 (조카들에게 분양 시 아이 이름과 나이에 맞게 수정하세요!)
    CHILDREN: {
        first: { 
            name: '민수', 
            id: 'son', 
            age: 10,                 // 나이 추가 (향후 난이도 분배 등에 활용)
            schoolStartYear: 2022,   // 초등학교 1학년 3월의 연도 (학년은 아래 ChildGrade가 날짜로 계산)
            defaultTheme: '마인크래프트' // 기본 화면 테마
        },
        second: { 
            name: '민서', 
            id: 'daughter', 
            age: 8, 
            schoolStartYear: 2026,
            defaultTheme: '슬라임' 
        }
    },

    // 💎🍬 보상 재화 설정 (민수=다이아, 민서=하리보 젤리)
    REWARD: {
        son: {
            notionProperty: '다이아몬드 개수',
            label: '다이아몬드',
            icon: '💎',
            theme: '마인크래프트'
        },
        daughter: {
            // 노션 컬럼명: 새 이름으로 바꿔도 되고, 기존 '슬라임 파츠 개수' 그대로 둬도 동작함
            notionProperties: ['하리보 젤리 개수', '슬라임 파츠 개수'],
            label: '하리보 젤리',
            icon: '🍬',
            image: 'assets/images/haribo-pink.jpeg',
            theme: '슬라임'
        }
    }
};

// ============================================================================
// 🎒 아이 학년 계산 (window.ChildGrade, docs/homeschool_spec.md 「학년 계산」)
// 학년은 매년 3월 1일(한국 시각)에 저절로 오른다. 화면·코드에 「5학년」을 적지 말고 이 함수를 쓴다.
// 지난 작품처럼 날짜가 있는 기록은 그 날짜('YYYY-MM-DD')를 넘겨 그때의 학년을 얻는다.
// 퀘스트의 학기·단원은 여기서 자동으로 바꾸지 않는다 (부모 진도판에서 고른 값이 기준).
// ============================================================================
var ChildGrade = (function () {
    const SECOND_KEYS = ['minseo', 'daughter', 'second', '민서'];

    function yearMonth(date) {
        const m = typeof date === 'string' ? date.match(/^(\d{4})-(\d{2})-\d{2}$/) : null;
        if (m) return { year: Number(m[1]), month: Number(m[2]) };
        const t = date ? new Date(date).getTime() : NaN; // 시각까지 있는 값은 한국 시각으로 바꿔 본다
        const kst = new Date((Number.isNaN(t) ? Date.now() : t) + 9 * 60 * 60 * 1000);
        return { year: kst.getUTCFullYear(), month: kst.getUTCMonth() + 1 };
    }

    // { grade: 초1부터 센 햇수(중1 = 7), term: 1(3~8월)·2(9~2월) }
    function of(child, date) {
        const cfg = SECOND_KEYS.includes(child) ? APP_CONFIG.CHILDREN.second : APP_CONFIG.CHILDREN.first;
        const { year, month } = yearMonth(date);
        const schoolYear = month >= 3 ? year : year - 1;
        return { grade: schoolYear - cfg.schoolStartYear + 1, term: month >= 3 && month <= 8 ? 1 : 2 };
    }

    function parts(child, date) {
        const { grade } = of(child, date);
        if (grade > 9) return { school: '고등학교', short: '고', n: grade - 9 };
        if (grade > 6) return { school: '중학교', short: '중', n: grade - 6 };
        return { school: '초등학교', short: '초', n: Math.max(1, grade) };
    }

    const label = (child, date) => `${parts(child, date).n}학년`;                                       // 5학년
    const short = (child, date) => { const p = parts(child, date); return `${p.short}${p.n}`; };           // 초5
    const school = (child, date) => { const p = parts(child, date); return `${p.school} ${p.n}학년`; };    // 초등학교 5학년

    // 지금 학기 '5-2'. 초등 범위 밖이면 null
    function semester(child, date) {
        const { grade, term } = of(child, date);
        return grade >= 1 && grade <= 6 ? `${grade}-${term}` : null;
    }

    // 다음 학기 '5-2' → '6-1'. 6-2 다음은 null
    function nextSemester(sem) {
        const m = String(sem || '').match(/^([1-6])-([12])$/);
        if (!m) return null;
        if (m[2] === '1') return `${m[1]}-2`;
        return m[1] === '6' ? null : `${Number(m[1]) + 1}-1`;
    }

    // HTML 글자 채우기: <span data-child-grade="minsu" data-grade-text="민수 ({초5})">민수</span>
    // 채움말: {5학년} {초5} {초등학교 5학년} (글자 그대로가 아니라 지금 학년으로 바뀐다)
    function fill(root) {
        (root || document).querySelectorAll('[data-child-grade]').forEach(el => {
            const child = el.getAttribute('data-child-grade');
            el.textContent = (el.getAttribute('data-grade-text') || '{5학년}')
                .replace('{초등학교 5학년}', school(child)).replace('{5학년}', label(child)).replace('{초5}', short(child));
        });
    }

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('DOMContentLoaded', () => { if (document.querySelectorAll) fill(); });
    }
    return { of, label, short, school, semester, nextSemester, fill };
})();
if (typeof window !== 'undefined') window.ChildGrade = ChildGrade;

function getRewardConfigByTheme(theme) {
    return theme === APP_CONFIG.REWARD.son.theme ? APP_CONFIG.REWARD.son : APP_CONFIG.REWARD.daughter;
}

function getRewardConfigByProfile(profileKey) {
    return profileKey === 'son' || profileKey === APP_CONFIG.CHILDREN.first.id
        ? APP_CONFIG.REWARD.son
        : APP_CONFIG.REWARD.daughter;
}

function getDaughterRewardCount(props) {
    const propsList = APP_CONFIG.REWARD.daughter.notionProperties;
    for (let i = 0; i < propsList.length; i++) {
        const val = props[propsList[i]]?.number;
        if (val != null) return val;
    }
    return 0;
}

function getDaughterRewardPropertyName(props) {
    const propsList = APP_CONFIG.REWARD.daughter.notionProperties;
    if (props) {
        for (let i = 0; i < propsList.length; i++) {
            if (props[propsList[i]] !== undefined) return propsList[i];
        }
    }
    return propsList[propsList.length - 1];
}

function getRewardCount(props, theme) {
    if (theme === APP_CONFIG.REWARD.son.theme) {
        return props[APP_CONFIG.REWARD.son.notionProperty]?.number || 0;
    }
    return getDaughterRewardCount(props);
}

function getRewardPropertyForUpdate(props, theme) {
    if (theme === APP_CONFIG.REWARD.son.theme) return APP_CONFIG.REWARD.son.notionProperty;
    return getDaughterRewardPropertyName(props);
}

function getRewardDisplayLabel(theme) {
    const cfg = getRewardConfigByTheme(theme);
    return cfg.icon + ' ' + cfg.label;
}

function getRewardWealthHtml(theme, count, imageBasePath) {
    imageBasePath = imageBasePath || '';
    if (theme === APP_CONFIG.REWARD.son.theme) {
        return APP_CONFIG.REWARD.son.icon + ' <span>x' + count + '</span>';
    }
    const imgPath = imageBasePath + APP_CONFIG.REWARD.daughter.image;
    return '<img src="' + imgPath + '" alt="' + APP_CONFIG.REWARD.daughter.label + '" class="reward-currency-img"> <span style="color:#E84393;">x' + count + '</span>';
}

// ============================================================================
// 🧚 요정 묶음 공식 싣는 순서 (한 벌, 2026-11-27 리팩토링 묶음 C — docs/refactor_C_fairy_chain_spec.md)
// 화면 태그로 싣든 loadCoreScripts로 싣든 이 순서를 따른다. 동적 목록은 [...FAIRY_CORE_CHAIN, 덧붙일 파일] 으로 쓴다.
// 덧붙이는 파일: fairy-settings-engine.js(catalog 뒤), fairy-chatbot.js(engine 뒤). ?v= 는 stamp_versions.mjs가 찍는다.
// 시험: tests/fairy-chain.test.mjs
// ============================================================================
var FAIRY_CORE_CHAIN = [
    'fairy-config.js?v=3af94293',
    'fairy-tts.js?v=d1e81be5',
    'fairy-settings-catalog.js?v=f4d0bb98',
    'fairy-engine.js?v=f5ff3e27'
];

// ============================================================================
// 🚀 [시스템 로직] 코어 엔진 동적 로더 (수정 금지!)
// HTML 파일들이 이 함수를 호출하여 스위치(useRemoteCore) 상태에 따라 부품을 조립합니다.
// ============================================================================
function loadCoreScripts(localBasePath, scripts, onComplete) {
    let loadedCount = 0;
    
    // 스위치 판별: true면 마스터 레포에서, false면 현재 내 폴더(localBasePath)에서 가져옴
    const basePath = APP_CONFIG.useRemoteCore
        ? APP_CONFIG.MASTER_REPO_URL + "/kids/core/"
        : localBasePath;

    if (scripts.length === 0 && onComplete) {
        onComplete();
        return;
    }

    scripts.forEach(scriptName => {
        // 이미 로드된 스크립트 중복 추가 방지 — 쿼리(?v=)는 빼고 「그 폴더의 그 파일」 주소로 비교 (2026-11-24:
        // 버전이 파일 내용 해시라 같은 파일이면 버전도 같지만, 버전 글자가 다른 옛 캐시본과도 두 번 싣지 않게)
        const fileName = scriptName.split('?')[0];
        const target = new URL(basePath + fileName, window.location.href).href;
        const alreadyLoaded = Array.from(document.scripts).some(s => (s.src || '').split(/[?#]/)[0] === target);
        if (alreadyLoaded) {
            console.log(`[엔진 최적화] ${scriptName} 은(는) 이미 로드되어 건너뜁니다.`);
            loadedCount++;
            if (loadedCount === scripts.length && onComplete) onComplete();
            return;
        }

        const script = document.createElement('script');
        // 버전(?v=)이 이미 붙은 이름은 그대로, 없는 이름만 매번 새로 받게 시각을 붙인다
        const cacheBuster = scriptName.includes('?') ? '' : `?v=20260828_${Date.now()}`;
        script.src = basePath + scriptName + cacheBuster;
        script.async = false; // 부품이 순서대로 조립되도록 강제 보장 (매우 중요)
        
        script.onload = () => {
            loadedCount++;
            if (loadedCount === scripts.length && onComplete) {
                onComplete(); // 부품 조립이 다 끝나면 실행할 함수
            }
        };
        script.onerror = () => {
            console.error(`[엔진 오류] ${scriptName} 로드 실패. 경로를 확인하세요: ${script.src}`);
            // 오류가 나도 다음 스크립트 로드나 완료 콜백이 막히지 않도록 처리
            loadedCount++;
            if (loadedCount === scripts.length && onComplete) onComplete();
        };
        
        document.head.appendChild(script);
    });
}

// ============================================================================
// 🔐 가족 공용 인증 헬퍼 (X-Family-Key 자동 연동 · WebView 안전 인앱 모달)
// ============================================================================
(function (window) {
    'use strict';
    if (typeof window === 'undefined' || window.__minminFamilyFetchWrapped) return;
    const STORAGE_KEY = 'FAMILY_ACCESS_KEY';
    const PROXY_ORIGIN = (() => {
        try { return new URL(APP_CONFIG.WORKER_PROXY_URL).origin; }
        catch { return 'https://minmin-notion.awslike6.workers.dev'; }
    })();

    let activeModalPromise = null;
    let memKey = '';
    let authInvalid = false;
    const DISMISS_KEY = 'FAMILY_AUTH_DISMISSED';
    let sessionDismissed = (() => {
        try { return sessionStorage.getItem(DISMISS_KEY) === '1'; } catch { return false; }
    })();
    function markDismissed(flag) {
        sessionDismissed = Boolean(flag);
        try {
            if (sessionDismissed) sessionStorage.setItem(DISMISS_KEY, '1');
            else sessionStorage.removeItem(DISMISS_KEY);
        } catch {}
    }

    function getKey() {
        try {
            const v = (localStorage.getItem(STORAGE_KEY) || '').trim();
            if (v) return v;
        } catch {}
        return memKey;
    }
    function flushPendingQueues() {
        try { window.StudyActivity?.flush?.(); } catch {}
        try { window.MinminRewardGrant?.flushQueue?.(); } catch {}
        try { window.StudyLogStore?.flushQueue?.(); } catch {}
        try { window.LearningLog?.flush?.(); } catch {}
    }
    function setKey(val, options) {
        const trimmed = String(val || '').trim();
        const shouldFlush = !(options && options.flush === false);
        if (trimmed) {
            memKey = trimmed;
            authInvalid = false;
            markDismissed(false);
        }
        try {
            if (trimmed) localStorage.setItem(STORAGE_KEY, trimmed);
        } catch {}
        if (trimmed && shouldFlush) flushPendingQueues();
        return trimmed;
    }
    function clearKey() {
        memKey = '';
        authInvalid = false;
        try { localStorage.removeItem(STORAGE_KEY); } catch {}
    }
    function mergeHeaders(raw, key, forceSet) {
        if (typeof Headers === 'function') {
            const h = new Headers(raw || undefined);
            h.delete('X-Silent-Auth');
            if (key && (forceSet || !h.has('X-Family-Key'))) h.set('X-Family-Key', key);
            return h;
        }
        const obj = Array.isArray(raw)
            ? Object.fromEntries(raw)
            : (raw && typeof raw.entries === 'function' ? Object.fromEntries(raw.entries()) : { ...(raw || {}) });
        for (const k of Object.keys(obj)) {
            if (k.toLowerCase() === 'x-silent-auth') delete obj[k];
        }
        const existingKey = Object.keys(obj).find(k => k.toLowerCase() === 'x-family-key');
        if (key && (forceSet || !existingKey)) {
            if (existingKey && existingKey !== 'X-Family-Key') delete obj[existingKey];
            obj['X-Family-Key'] = key;
        }
        return obj;
    }
    function isBackgroundRequest(input, init) {
        if (init && init.familyAuthSilent === true) return true;
        const body = init && typeof init.body === 'string' ? init.body : '';
        if (body.includes('학습활동_') || body.includes('"활동측정"')) return true;
        const raw = (init && init.headers) || (typeof input !== 'string' && input && input.headers) || undefined;
        if (!raw) return false;
        if (typeof Headers === 'function') return new Headers(raw).get('X-Silent-Auth') === '1';
        if (Array.isArray(raw)) return raw.some(([k, v]) => String(k).toLowerCase() === 'x-silent-auth' && String(v) === '1');
        if (typeof raw === 'object') return Object.entries(raw).some(([k, v]) => k.toLowerCase() === 'x-silent-auth' && String(v) === '1');
        return false;
    }
    function openKeyModal(message, options) {
        const force = Boolean(options && options.force);
        const shouldFlush = !(options && options.flush === false);
        if (!force && sessionDismissed) return Promise.resolve('');
        if (activeModalPromise) return activeModalPromise;
        if (typeof document === 'undefined' || !document.body || typeof window.HTMLElement !== 'function') return Promise.resolve('');

        activeModalPromise = new Promise((resolve) => {
            const existing = document.getElementById('familyAuthModalBackdrop');
            if (existing) existing.remove();

            const backdrop = document.createElement('div');
            backdrop.id = 'familyAuthModalBackdrop';
            backdrop.setAttribute('role', 'dialog');
            backdrop.setAttribute('aria-modal', 'true');
            backdrop.style.cssText = 'position:fixed;inset:0;z-index:2147483001;background:rgba(15,23,42,0.58);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"Jua","Nanum Gothic",sans-serif;';
            backdrop.innerHTML = `
              <div style="width:100%;max-width:340px;background:#ffffff;color:#1e293b;border-radius:20px;padding:20px 18px;box-shadow:0 20px 50px rgba(0,0,0,0.3);box-sizing:border-box;">
                <div style="font-size:1.1rem;font-weight:700;margin-bottom:8px;">🔐 가족 인증 키 등록</div>
                <p style="margin:0 0 12px;font-size:0.86rem;line-height:1.45;color:#475569;word-break:keep-all;"></p>
                <input id="familyAuthModalInput" type="password" autocomplete="new-password" placeholder="가족 인증 키 입력" style="width:100%;box-sizing:border-box;padding:10px 12px;border:1.5px solid #cbd5e1;border-radius:12px;font-size:0.95rem;margin-bottom:12px;outline:none;">
                <div style="display:flex;gap:8px;justify-content:flex-end;">
                  <button type="button" id="familyAuthModalCancel" style="padding:9px 14px;border-radius:12px;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;font-family:inherit;font-size:0.9rem;cursor:pointer;">나중에</button>
                  <button type="button" id="familyAuthModalSave" style="padding:9px 16px;border-radius:12px;border:none;background:#0284c7;color:#ffffff;font-family:inherit;font-size:0.9rem;font-weight:700;cursor:pointer;">저장</button>
                </div>
              </div>`;
            backdrop.querySelector('p').textContent = message || '부모님이 설정한 가족 인증 키를 최초 1회 입력해 주세요. (설정창에서도 언제든 등록할 수 있어요)';
            document.body.appendChild(backdrop);

            const inputEl = backdrop.querySelector('#familyAuthModalInput');
            const finish = (val) => {
                backdrop.remove();
                activeModalPromise = null;
                resolve(val);
            };
            const submit = () => {
                const v = (inputEl.value || '').trim();
                if (!v) { inputEl.focus(); return; }
                setKey(v, { flush: shouldFlush });
                finish(v);
            };
            backdrop.querySelector('#familyAuthModalSave').addEventListener('click', submit);
            backdrop.querySelector('#familyAuthModalCancel').addEventListener('click', () => {
                markDismissed(true);
                finish('');
            });
            inputEl.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') submit();
                else if (e.key === 'Escape') { markDismissed(true); finish(''); }
            });
            setTimeout(() => { try { inputEl.focus(); } catch {} }, 30);
        });
        return activeModalPromise;
    }
    function needsFamilyAuth(urlStr, method) {
        let parsed;
        try { parsed = new URL(urlStr, window.location.href); } catch { return false; }
        if (parsed.origin !== PROXY_ORIGIN) return false;
        const p = parsed.pathname;
        const m = (method || 'GET').toUpperCase();
        if (p.startsWith('/v1/') && p !== '/v1/gemini' && p !== '/v1/chat/completions') {
            return m === 'POST' || m === 'PATCH' || m === 'DELETE';
        }
        if (p === '/api/upload-media' || p === '/api/pending-media') return true;
        return false;
    }
    function isTtsPath(urlStr) {
        try {
            const parsed = new URL(urlStr, window.location.href);
            return parsed.origin === PROXY_ORIGIN && (parsed.pathname === '/api/tts' || parsed.pathname === '/v1/audio/speech' || parsed.pathname.endsWith('/tts'));
        } catch { return false; }
    }

    if (typeof window.fetch === 'function') {
        const nativeFetch = window.fetch.bind(window);
        window.fetch = async function familyAuthFetch(input, init) {
            const urlStr = typeof input === 'string' ? input : (input && input.url) || '';
            const method = (init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET';
            const required = needsFamilyAuth(urlStr, method);
            const attachOptional = !required && isTtsPath(urlStr);

            if (!required && !attachOptional) return nativeFetch(input, init);

            const silent = isBackgroundRequest(input, init);
            const buildInit = (key, forceSet = false) => {
                const raw = (init && init.headers) || (typeof input !== 'string' && input && input.headers) || undefined;
                const cleanInit = { ...(init || {}) };
                delete cleanInit.familyAuthSilent;
                return { ...cleanInit, headers: mergeHeaders(raw, key, forceSet) };
            };

            let key = getKey();
            let prompted = false;
            if (required && !key && !silent) {
                key = await openKeyModal('부모님이 설정한 가족 인증 키를 최초 1회 입력해 주세요.', { flush: false });
                prompted = Boolean(key);
            }

            let response = await nativeFetch(input, buildInit(key));
            if (required && response.status === 401) {
                if (silent) {
                    authInvalid = true;
                } else {
                    const retryKey = await openKeyModal('가족 인증 키가 일치하지 않거나 비어 있습니다. 다시 입력해 주세요.', { flush: false });
                    if (retryKey) {
                        prompted = true;
                        response = await nativeFetch(input, buildInit(retryKey, true));
                    }
                }
            }
            if (required && response.ok) {
                authInvalid = false;
                if (prompted) setTimeout(flushPendingQueues, 0);
            }
            return response;
        };
    }

    function renderSettingsSection() {
        const registered = Boolean(getKey());
        const statusLabel = authInvalid ? '확인 필요' : (registered ? '등록됨 ✓' : '미등록');
        return `
            <div class="settings-section" id="familyKeySettingsSection">
                <div class="section-title">
                    <span>🔐 가족 기기 인증 키</span>
                    <span class="student-tag" id="familyKeyStatusBadge">${statusLabel}</span>
                </div>
                <div class="setting-row" style="flex-direction:column; align-items:stretch; gap:8px;">
                    <div class="setting-subtext" style="line-height:1.45; color:#64748b; font-size:0.84rem; word-break:keep-all;">
                        학습 시간·보상·일기가 노션에 안전하게 저장되도록 부모님이 기기마다 최초 1회 키를 등록해 주세요.
                    </div>
                    <div style="display:flex; gap:8px; align-items:center;">
                        <input type="password" id="familyAccessKeyInput" autocomplete="new-password" placeholder="가족 인증 키 입력" style="flex:1; min-width:0; padding:10px 12px; border:1.5px solid #cbd5e1; border-radius:12px; font-size:0.9rem; font-family:inherit; background:#fff; color:#1e293b;">
                        <button type="button" id="btnSaveFamilyKeyInSettings" onclick="window.FamilyAuth && window.FamilyAuth.saveFromSettings(this)" style="flex-shrink:0; padding:10px 16px; border:none; border-radius:12px; background:#0f766e; color:#fff; font-family:'Jua',sans-serif; font-size:0.9rem; cursor:pointer; white-space:nowrap;">저장</button>
                    </div>
                </div>
            </div>`;
    }

    function saveFromSettings(btnEl) {
        const inputEl = document.getElementById('familyAccessKeyInput');
        const badgeEl = document.getElementById('familyKeyStatusBadge');
        const val = inputEl ? inputEl.value.trim() : '';
        if (!val) { if (inputEl) inputEl.focus(); return; }
        setKey(val);
        if (inputEl) inputEl.value = '';
        if (badgeEl) badgeEl.textContent = '등록됨 ✓';
        if (btnEl) {
            const orig = btnEl.textContent;
            btnEl.textContent = '저장됨 ✓';
            setTimeout(() => { btnEl.textContent = orig; }, 1800);
        }
    }

    window.FamilyAuth = {
        getKey,
        setKey,
        clearKey,
        openKeyModal,
        promptForKey: (message) => openKeyModal(message, { force: true }),
        flushPendingQueues,
        renderSettingsSection,
        saveFromSettings
    };
    window.__minminFamilyFetchWrapped = true;
})(typeof window !== 'undefined' ? window : undefined);
