/**
 * ========================================================
 * 🚀 [시간표 연동 예·복습 데일리 부스트 엔진] timetable-boost.js
 * ========================================================
 * 오늘·내일 학교 시간표와 실시간 연동하여 아이들이 주도적으로
 * 예습과 복습을 즐길 수 있도록 혜택을 제공하는 스마트 보상 부스터.
 * 
 * 1) 🔥 [오늘 복습 부스트] (당일 시간표 과목)
 *    - 일일 보상 획득 상한선: 기본 100개 ➔ 150개 대폭 확장!
 *    - 과목 경험치(EXP): 1.2배 부스트 지급!
 * 
 * 2) ✨ [내일 예습 부스트] (익일 시간표 과목)
 *    - 10문제 완주 보너스: 기본 +5개 ➔ +7개 대량 보너스 (+2개 추가)!
 * 
 * 3) 🌱 [일반 탐험] (그 외 과목)
 *    - 기본 일일 상한선 100개, 완주 보너스 +5개 유지.
 */

(function () {
    // 로비(코어 로더)·자동 로더(notion-helper.js)·화면 태그가 함께 실어도 한 번만
    if (typeof window !== 'undefined' && window.TimetableBoost) return;
    const DAY_NAMES = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    const TARGET_SUBJECTS = ['국어', '수학', '영어', '사회', '과학'];

    // 💡 오프라인 및 기본 시간표 (timetable_controller.js 기반 단일 원천 SSOT)
    const DEFAULT_TIMETABLE = {
        '민수': {
            '월요일': ['영어', '수학', '국어'],
            '화요일': ['과학', '사회', '국어'],
            '수요일': ['사회', '영어', '국어', '수학'],
            '목요일': ['과학', '영어', '사회', '수학'],
            '금요일': ['국어']
        },
        // 민서: timetable_controller.js 「1학년 2학기 확정 시간표」의 교과만 (화요일 교과 없음, 2026-11-23 사용자 확정)
        '민서': {
            '월요일': ['국어', '수학'],
            '수요일': ['국어', '수학'],
            '목요일': ['국어', '수학'],
            '금요일': ['수학']
        }
    };

    /**
     * 오늘과 내일의 학교 요일 계산
     * (금요일이면 내일은 월요일, 토/일 주말은 월요일을 예습 타겟으로 지정)
     */
    function getTargetDays() {
        const now = new Date();
        const dayIdx = now.getDay(); // 0: 일, 1: 월, ..., 5: 금, 6: 토

        const todayName = DAY_NAMES[dayIdx];
        let tomorrowName = '월요일';

        if (dayIdx >= 1 && dayIdx <= 4) {
            // 월(1) -> 화(2), 화(2) -> 수(3), 수(3) -> 목(4), 목(4) -> 금(5)
            tomorrowName = DAY_NAMES[dayIdx + 1];
        } else {
            // 금(5), 토(6), 일(0)의 다음 등교일은 모두 월요일!
            tomorrowName = '월요일';
        }

        return {
            todayName,
            tomorrowName,
            isWeekend: (dayIdx === 0 || dayIdx === 6)
        };
    }

    const TIMETABLE_CACHE_KEY = 'MINMIN_TIMETABLE_CACHE_V11'; // notion-cache-manager.js가 시간표 화면에서 채움
    const STATIC_CACHE_KEY = 'MINMIN_TIMETABLE_STATIC_V1';   // 로비가 하루 한 번 고정 시간표만 받아 둠 { date, rows } (lobby_today_path.js)

    function resolveChildName(childName) {
        if (childName === '민수' || childName === '민서') return childName;
        return (localStorage.getItem('currentUser') === 'daughter' || localStorage.getItem('currentUserName') === '민서') ? '민서' : '민수';
    }

    /** 고정 시간표 행 출처들: 시간표 화면 캐시와 로비가 받아 둔 것 중 **더 최근에 받은 것 먼저** (없거나 깨진 것은 빠짐) */
    function readStaticRows() {
        const sources = [];
        try {
            const cached = JSON.parse(localStorage.getItem(TIMETABLE_CACHE_KEY) || 'null');
            if (cached && Array.isArray(cached.staticRows)) sources.push({ at: Number(cached.cachedAt) || 0, rows: cached.staticRows });
        } catch (_) {}
        try {
            const lobby = JSON.parse(localStorage.getItem(STATIC_CACHE_KEY) || 'null');
            if (lobby && Array.isArray(lobby.rows)) sources.push({ at: Number(lobby.savedAt) || 0, rows: lobby.rows });
        } catch (_) {}
        return sources.sort((a, b) => b.at - a.at).map(source => source.rows);
    }

    /** 그 요일이 가리키는 날짜 'YYYY-MM-DD' (오늘부터 6일 뒤까지 중 하루, 기기 현지 시각) */
    function dateForDay(dayName, now = new Date()) {
        const ahead = (DAY_NAMES.indexOf(dayName) - now.getDay() + 7) % 7;
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + ahead);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }

    /** 그 날짜에 적용되는 기간 행 전부(표시행 포함). 하나라도 있으면 그날은 방학 시간표 (아이 칸이 비면 두 아이 모두) */
    function seasonRows(rows, childName, dateStr) {
        return (Array.isArray(rows) ? rows : []).filter(row => row && row.validFrom
            && (!row.child || row.child === childName)
            && row.validFrom <= dateStr && dateStr <= (row.validTo || row.validFrom));
    }

    /** 요일·교시·과목이 다 비고 이름과 기간만 있는 「겨울방학」 같은 표시행 */
    function isSeasonMarker(row) {
        return !row.dayOfWeek && !row.subject && typeof row.periodNum !== 'number';
    }

    /**
     * 한 아이·한 요일의 방학 시간표. 방학이 아니면 null, 방학인데 수업이 없으면 빈 배열(학기 과목으로 되돌리지 않음).
     * 요일 칸이 빈 수업은 월~금 매일. docs/timetable_diary_spec.md §1-3
     */
    function getSeasonLessons(rows, childName, dayName, now = new Date()) {
        const active = seasonRows(rows, childName, dateForDay(dayName, now));
        if (!active.length) return null;
        return active.filter(row => !isSeasonMarker(row) && (row.dayOfWeek ? row.dayOfWeek === dayName : !['토요일', '일요일'].includes(dayName)));
    }

    /**
     * 한 요일의 5대 교과 (교시 순, 중복 없음). docs/today_path_spec.md §4-1·§15-5
     * - 그 요일의 날짜가 「적용 기간」 안이면 방학 시간표의 교과만(없으면 빈 배열).
     * - 출처를 차례로 보고, 그 학생 행이 있는 첫 출처만 쓴다(그날 교과가 없으면 빈 배열).
     * - 학생·요일·과목은 노션 select 원문과 정확히 같은 글자만 받는다(약속·상상 같은 통합교과는 버림).
     * - 어느 출처에도 그 학생 행이 없을 때만 코드 안 기본 시간표.
     * @param {Array[]} [sources] 행 배열들 (시험·여러 요일 한 번에 읽기용)
     */
    function getSubjectsForDay(childName, dayName, sources = readStaticRows()) {
        const name = resolveChildName(childName);
        let mine = [];
        for (const rows of sources || []) {
            const season = getSeasonLessons(rows, name, dayName);
            if (season) return pickSubjects(season);
            mine = Array.isArray(rows) ? rows.filter(row => row && row.child === name && !row.validFrom) : [];
            if (mine.length) break;
        }
        if (mine.length === 0) return [...((DEFAULT_TIMETABLE[name] || {})[dayName] || [])];
        return pickSubjects(mine.filter(row => row.dayOfWeek === dayName));
    }

    /** 5대 교과만 교시 순으로 한 번씩 */
    function pickSubjects(rows) {
        const order = row => (typeof row.periodNum === 'number' ? row.periodNum : 24); // 시간 안 정한 수업은 맨 뒤
        const ordered = rows
            .filter(row => TARGET_SUBJECTS.includes(row.subject))
            .sort((a, b) => order(a) - order(b));
        return [...new Set(ordered.map(row => row.subject))];
    }

    /**
     * 학생별 오늘/내일 시간표 과목 목록 조회
     * @param {string} childName - '민수' | '민서'
     * @returns {Object} { todaySubjects: string[], tomorrowSubjects: string[] }
     */
    function getTimetableSubjects(childName) {
        const name = resolveChildName(childName);
        const { todayName, tomorrowName, isWeekend } = getTargetDays();
        const rows = readStaticRows();
        return {
            todaySubjects: isWeekend ? [] : getSubjectsForDay(name, todayName, rows),
            tomorrowSubjects: getSubjectsForDay(name, tomorrowName, rows),
            todayName,
            tomorrowName,
            isWeekend
        };
    }

    /**
     * 특정 과목의 데일리 부스트 상태 판별
     * @param {string} subject - '국어', '수학', '영어', '사회', '과학'
     * @param {string} [childName]
     * @returns {Object} { type: 'review' | 'preview' | 'normal', limit: number, expMultiplier: number, completionBonus: number, badge: Object }
     */
    function getSubjectBoostInfo(subject, childName) {
        const { todaySubjects, tomorrowSubjects, isWeekend } = getTimetableSubjects(childName);
        const subj = String(subject || '').trim();

        // 1. 오늘 복습 과목 (주말이 아니고 오늘 시간표에 포함된 경우)
        if (!isWeekend && todaySubjects.includes(subj)) {
            return {
                type: 'review',
                label: '오늘 복습 부스트',
                limit: 150, // 일일 보상 상한선 150개 확장
                expMultiplier: 1.2, // 경험치 1.2배
                completionBonus: 5, // 기본 완주 보너스 5개
                badge: {
                    text: '🔥 오늘 복습',
                    subText: '한도 150개 · EXP 1.2배',
                    color: '#ff5722',
                    bgGradient: 'linear-gradient(135deg, #ffefe9 0%, #ffe0d6 100%)',
                    borderColor: '#ff7043'
                }
            };
        }

        // 2. 내일 예습 과목 (내일 등교일 시간표에 포함된 경우)
        if (tomorrowSubjects.includes(subj)) {
            return {
                type: 'preview',
                label: '내일 예습 부스트',
                limit: 100, // 기본 상한선
                expMultiplier: 1.0,
                completionBonus: 7, // 완주 보너스 +7개 (+2개 추가 보너스!)
                badge: {
                    text: '✨ 내일 예습',
                    subText: '10문제 완주 시 +7개!',
                    color: '#8b5cf6',
                    bgGradient: 'linear-gradient(135deg, #f5f3ff 0%, #ede9fe 100%)',
                    borderColor: '#a78bfa'
                }
            };
        }

        // 3. 일반 탐험 과목
        return {
            type: 'normal',
            label: '일반 탐험',
            limit: 100,
            expMultiplier: 1.0,
            completionBonus: 5,
            badge: null
        };
    }

    // 전역 노출
    window.TimetableBoost = {
        STATIC_CACHE_KEY,
        getTargetDays,
        dateForDay,
        seasonRows,
        isSeasonMarker,
        getSeasonLessons,
        getSubjectsForDay,
        getTimetableSubjects,
        getSubjectBoostInfo
    };

    console.log('🚀 [시간표 부스트 엔진 로드 완료] TimetableBoost 활성화');
})();
