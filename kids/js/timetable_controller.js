// kids/js/timetable_controller.js - timetable_controller.js 분리 1/3: 상수·상태·보기 설정·공통 헬퍼·격자 매핑 (순서대로 로드)
const KOREAN_DAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
const KOREAN_DAYS_SHORT = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS = ['월요일', '화요일', '수요일', '목요일', '금요일'];
const DAY_CSS_CLASS = {
  '월요일': 'day-mon',
  '화요일': 'day-tue',
  '수요일': 'day-wed',
  '목요일': 'day-thu',
  '금요일': 'day-fri'
};

const DEFAULT_PERIODS = [
  { num: 1, display: '1교시(09:00~09:40)', label: '1교시', timeRange: '09:00~09:40' },
  { num: 2, display: '2교시(10:00~10:40)', label: '2교시', timeRange: '10:00~10:40' },
  { num: 3, display: '3교시(11:00~11:40)', label: '3교시', timeRange: '11:00~11:40' },
  { num: 4, display: '4교시(13:00~13:40)', label: '4교시', timeRange: '13:00~13:40' },
  { num: 5, display: '5교시(14:00~14:40)', label: '5교시', timeRange: '14:00~14:40' },
  { num: 6, display: '6교시(15:00~15:40)', label: '6교시', timeRange: '15:00~15:40' }
];

const ALL_SPECIAL_PERIODS = {
  0: { num: 0, display: '🌅 0교시(아침)', label: '0교시(아침)', timeRange: '08:20~08:50' },
  7: { num: 7, display: '🎒 방과후', label: '방과후', timeRange: '14:40~15:30' },
  8: { num: 8, display: '🚗 하교 후', label: '하교 후', timeRange: '15:30~' },
  24: { num: 24, display: '시간 안 정함', label: '시간 안 정함', timeRange: '' } // 방학 수업인데 교시 칸이 빈 행
};

const SUBJECT_COLORS = {
  '국어': '#FF6B9D', '수학': '#6EC6F5', '영어': '#A78BFA', '과학': '#6BCB77',
  '사회': '#FFD93D', '기타': '#8b949e', '도덕': '#4ECDC4', '음악': '#FF9F43',
  '체육': '#44A08D', '미술': '#ff758c', '실과': '#c084fc',
  '수영장': '#00f2fe', '수영': '#00f2fe', '센터': '#f39c12', '피구': '#ff7675',
  '난타': '#ff9f43', '하루': '#2ed573', '도서관': '#10ac84'
};

// 🏛️ [기본 정적 시간표 (베이스)] - 학기 중 매주 반복되는 고정 시간표
const DEFAULT_BASE_TIMETABLE = {
  '민수': [
    // 👦 5학년 2학기 확정 시간표
    { dayOfWeek: '월요일', periodNum: 1, subject: '도덕', title: '도덕' },
    { dayOfWeek: '월요일', periodNum: 2, subject: '음악', title: '음악' },
    { dayOfWeek: '월요일', periodNum: 3, subject: '영어', title: '영어' },
    { dayOfWeek: '월요일', periodNum: 4, subject: '체육', title: '체육' },
    { dayOfWeek: '월요일', periodNum: 5, subject: '수학', title: '수학' },
    { dayOfWeek: '월요일', periodNum: 6, subject: '국어', title: '국어' },

    { dayOfWeek: '화요일', periodNum: 1, subject: '과학', title: '과학' },
    { dayOfWeek: '화요일', periodNum: 2, subject: '과학', title: '과학' },
    { dayOfWeek: '화요일', periodNum: 3, subject: '사회', title: '사회' },
    { dayOfWeek: '화요일', periodNum: 4, subject: '국어', title: '국어' },
    { dayOfWeek: '화요일', periodNum: 5, subject: '미술', title: '미술' },
    { dayOfWeek: '화요일', periodNum: 6, subject: '미술', title: '미술' },

    { dayOfWeek: '수요일', periodNum: 0, subject: '체육', title: '피구(아침활동)' },
    { dayOfWeek: '수요일', periodNum: 1, subject: '사회', title: '사회' },
    { dayOfWeek: '수요일', periodNum: 2, subject: '영어', title: '영어' },
    { dayOfWeek: '수요일', periodNum: 3, subject: '체육', title: '창체(체육)' },
    { dayOfWeek: '수요일', periodNum: 4, subject: '국어', title: '국어' },
    { dayOfWeek: '수요일', periodNum: 5, subject: '수학', title: '수학' },
    { dayOfWeek: '수요일', periodNum: 8, subject: '센터', title: '센터' },

    { dayOfWeek: '목요일', periodNum: 1, subject: '과학', title: '과학' },
    { dayOfWeek: '목요일', periodNum: 2, subject: '영어', title: '영어' },
    { dayOfWeek: '목요일', periodNum: 3, subject: '체육', title: '체육' },
    { dayOfWeek: '목요일', periodNum: 4, subject: '음악', title: '음악' },
    { dayOfWeek: '목요일', periodNum: 5, subject: '사회', title: '사회' },
    { dayOfWeek: '목요일', periodNum: 6, subject: '수학', title: '수학' },

    { dayOfWeek: '금요일', periodNum: 0, subject: '체육', title: '피구(아침활동)' },
    { dayOfWeek: '금요일', periodNum: 1, subject: '실과', title: '실과' },
    { dayOfWeek: '금요일', periodNum: 2, subject: '실과', title: '실과' },
    { dayOfWeek: '금요일', periodNum: 3, subject: '국어', title: '국어' },
    { dayOfWeek: '금요일', periodNum: 4, subject: '국어', title: '국어' },
    { dayOfWeek: '금요일', periodNum: 5, subject: '체육', title: '체육' },
    { dayOfWeek: '금요일', periodNum: 6, subject: '기타', title: '창체' },
    { dayOfWeek: '금요일', periodNum: 8, subject: '센터', title: '센터' }
  ],
  '민서': [
    // 👧 1학년 2학기 확정 시간표
    { dayOfWeek: '월요일', periodNum: 1, subject: '난타', title: '난타' },
    { dayOfWeek: '월요일', periodNum: 2, subject: '도서관', title: '도서관' },
    { dayOfWeek: '월요일', periodNum: 3, subject: '국어', title: '국어' },
    { dayOfWeek: '월요일', periodNum: 4, subject: '수학', title: '수학' },
    { dayOfWeek: '월요일', periodNum: 5, subject: '하루', title: '하루' },
    { dayOfWeek: '월요일', periodNum: 8, subject: '수영장', title: '수영장' },

    { dayOfWeek: '수요일', periodNum: 1, subject: '체육', title: '체육' },
    { dayOfWeek: '수요일', periodNum: 2, subject: '체육', title: '체육' },
    { dayOfWeek: '수요일', periodNum: 3, subject: '국어', title: '국어' },
    { dayOfWeek: '수요일', periodNum: 4, subject: '수학', title: '수학' },
    { dayOfWeek: '수요일', periodNum: 5, subject: '하루', title: '하루' },

    { dayOfWeek: '목요일', periodNum: 1, subject: '난타', title: '난타' },
    { dayOfWeek: '목요일', periodNum: 2, subject: '국어', title: '국어' },
    { dayOfWeek: '목요일', periodNum: 3, subject: '수학', title: '수학' },
    { dayOfWeek: '목요일', periodNum: 4, subject: '하루', title: '하루' },
    { dayOfWeek: '목요일', periodNum: 8, subject: '수영장', title: '수영장' },

    { dayOfWeek: '금요일', periodNum: 1, subject: '체육', title: '체육' },
    { dayOfWeek: '금요일', periodNum: 2, subject: '체육', title: '체육' },
    { dayOfWeek: '금요일', periodNum: 3, subject: '수학', title: '수학' },
    { dayOfWeek: '금요일', periodNum: 4, subject: '하루', title: '하루' }
  ]
};

let allTimetableRows = [];
let staticTimetableRows = [];
let overlayTimetableRows = [];
let activeChildFilter = 'all';
let viewerContext = { mode: 'monitor', childFilter: 'all', childName: null, lobbyUser: 'minsu' };

function getChildDisplayName(userKey) {
  if (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.CHILDREN) {
    if (userKey === 'daughter') return APP_CONFIG.CHILDREN.second?.name || '민서';
    return APP_CONFIG.CHILDREN.first?.name || '민수';
  }
  return userKey === 'daughter' ? '민서' : '민수';
}

function getTimetableViewerContext() {
  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('view') === 'monitor') {
    return { mode: 'monitor', childFilter: 'all', childName: null, lobbyUser: 'minsu' };
  }

  const userName = (localStorage.getItem('currentUserName') || '').trim();
  const userKey = localStorage.getItem('currentUser') || 'son';
  const isParent = userName === '아빠' || userName === '엄마' || userName === '어른';
  const isAdminProfile = userKey === 'admin';

  if (isParent || isAdminProfile) {
    return { mode: 'monitor', childFilter: 'all', childName: null, lobbyUser: 'minsu' };
  }

  if (userKey === 'daughter' || userName === '민서') {
    return { mode: 'personal', childFilter: '민서', childName: getChildDisplayName('daughter'), lobbyUser: 'minseo' };
  }

  return { mode: 'personal', childFilter: getChildDisplayName('son'), childName: getChildDisplayName('son'), lobbyUser: 'minsu' };
}

function applyViewerUi() {
  viewerContext = getTimetableViewerContext();
  activeChildFilter = viewerContext.childFilter;
  document.body.classList.toggle('mode-personal', viewerContext.mode === 'personal');

  const brandSub = document.getElementById('brandSubtitle');
  const viewerBadge = document.getElementById('viewerBadge');
  const backLink = document.getElementById('backToLobby');
  const noticeTitle = document.getElementById('noticeTitle');
  const noticeSub = document.getElementById('noticeSubtitle');
  const gridTitle = document.getElementById('gridTitle');
  const statusHint = document.getElementById('statusHint');

  if (viewerContext.mode === 'personal') {
    const icon = viewerContext.childName === '민서' ? '👧' : '👦';
    brandSub.textContent = `${icon} ${viewerContext.childName}의 주간 시간표`;
    viewerBadge.textContent = `${icon} ${viewerContext.childName}만 보는 중`;
    viewerBadge.className = `viewer-badge ${viewerContext.childName === '민서' ? 'daughter' : 'son'}`;
    backLink.href = `lobby.html?user=${viewerContext.lobbyUser}`;
    gridTitle.textContent = `${viewerContext.childName} 주간 시간표`;
    noticeTitle.textContent = `${viewerContext.childName} 공지 · 메모`;
    noticeSub.textContent = '준비물 · 행사 · 수업 메모';
    statusHint.textContent = '5분마다 자동 새로고침';
    document.title = `김s 공부방 · ${viewerContext.childName} 시간표`;
  } else {
    brandSub.textContent = '📺 로비 모니터 · 주간 학교 시간표';
    viewerBadge.className = 'viewer-badge';
    gridTitle.textContent = '주간 시간표';
    noticeTitle.textContent = '전체 행정 공지판';
    noticeSub.textContent = '결석계 · 행사 · 준비물 · 수업 메모';
    statusHint.textContent = '5분마다 자동 새로고침 · F11 전체화면 권장';
    document.title = '김s 공부방 · 주간 시간표';

    const activeBtn = document.querySelector(`.filter-btn[data-filter="${activeChildFilter}"]`)
      || document.querySelector('.filter-btn[data-filter="all"]');
    if (activeBtn) {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      activeBtn.classList.add('active');
    }
  }

  // 💡 [부모 모드 전용] 알림장 등록 가이드 버튼 노출 제어
  const noticeGuideBtn = document.getElementById('noticeGuideBtn');
  if (noticeGuideBtn) {
    const userName = (localStorage.getItem('currentUserName') || '').trim();
    const userKey = localStorage.getItem('currentUser') || 'son';
    const isParent = userName === '아빠' || userName === '엄마' || userName === '어른' || userKey === 'admin';
    const isMonitor = viewerContext.mode === 'monitor';
    noticeGuideBtn.style.display = (isParent || isMonitor) ? 'inline-flex' : 'none';
  }
}

function pad2(n) { return String(n).padStart(2, '0'); }

function formatDateLabel(date) {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const day = date.getDate();
  const dow = KOREAN_DAYS[date.getDay()];
  return `${y}년 ${m}월 ${day}일 (${dow})`;
}

function formatAlertLabel(isoStr) {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return '';
  return `🔔 ${d.getMonth() + 1}월 ${d.getDate()}일 ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function shortDay(dayName) {
  const idx = KOREAN_DAYS.indexOf(dayName);
  return idx >= 0 ? KOREAN_DAYS_SHORT[idx] : dayName;
}

function updateClock() {
  const now = new Date();
  document.getElementById('clockTime').textContent =
    `${pad2(now.getHours())}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}`;
  document.getElementById('clockDate').textContent = formatDateLabel(now);
}

function matchesChildFilter(row) {
  if (activeChildFilter === 'all') return true;
  return row.child === activeChildFilter || row.child === '공통' || !row.child || row.child.trim() === '';
}

function isClassRow(row) {
  const num = typeof row.periodNum === 'number' ? row.periodNum : (typeof row.periodSlot?.num === 'number' ? row.periodSlot.num : null);
  return num !== null && !isNaN(num) && num >= 0;
}

function isNoticeRow(row) {
  if (isClassRow(row)) return false;
  const hasMemo = !!(row.memo && String(row.memo).trim());
  if (hasMemo) return true;
  return !!(row.title && String(row.title).trim());
}

function getDayCssClass(dayName) {
  return DAY_CSS_CLASS[dayName] || '';
}

function getClassDisplayName(row) {
  // 방학 수업은 노션 「수업」 칸에 적은 이름 그대로 (과목은 색깔·보상에만)
  if (row.validFrom && String(row.title || '').trim()) return String(row.title).trim();
  // 🎒 초등학생 시간표이므로 무조건 직관적이고 큼직한 [과목명] (국어, 수학, 체육 등)을 대표로 표시
  if (row.subject && String(row.subject).trim()) {
    return String(row.subject).trim();
  }
  return (row.title && String(row.title).trim()) || '수업';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 카드 본문(메모) vs 툴팁(본문 전체) 분리 */
function getNoticeBodyText(row) {
  const pageContent = (row.pageContent || row.body || '').trim();
  const memo = row.memo ? String(row.memo).trim() : '';
  if (pageContent) {
    if (memo && pageContent !== memo && !pageContent.includes(memo)) {
      return `${memo}\n\n${pageContent}`;
    }
    return pageContent;
  }
  return memo;
}

function shouldShowNoticeTooltip(row, bodyText) {
  if (!bodyText) return false;
  const memo = row.memo ? String(row.memo).trim() : '';
  const pageContent = (row.pageContent || row.body || '').trim();
  if (pageContent && pageContent !== memo) return true;
  if (!memo && pageContent) return true;
  return memo.length > 100;
}

function renderNoticeTooltipHtml(label, bodyText) {
  return `
    <div class="notice-tooltip" role="tooltip">
      <div style="font-weight: bold; margin-bottom: 6px; border-bottom: 1px dashed rgba(255,255,255,0.2); padding-bottom: 4px;">${label}</div>
      <div>${escapeHtml(bodyText)}</div>
    </div>`;
}

/** 날짜에서 요일명 추출 헬퍼 */
function getRowDayOfWeek(row) {
  if (row.targetDate) {
    const d = new Date(row.targetDate);
    if (!isNaN(d.getTime())) return KOREAN_DAYS[d.getDay()];
  }
  return row.dayOfWeek || '';
}

/**
 * 🕒 [스마트 알림장/이벤트 만료 필터]
 * 1. 종료일(또는 지정 날짜)이 적힌 항목:
 *    - 종료일(targetDateEnd || targetDate)이 오늘보다 이전이면 자동 숨김
 *    - 종료일이 아직 남아있다면 등록일이 한 달을 넘었더라도 계속 유지
 * 2. 종료일/날짜가 없는 상시 알림:
 *    - 등록일(createdAt) 기준 30일(한 달)이 지나면 자동 숨김
 */
function isNoticeRowExpired(row) {
  const now = new Date();
  const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

  const effectiveEndDate = row.targetDateEnd || row.targetDate;
  if (effectiveEndDate) {
    const datePart = String(effectiveEndDate).split('T')[0];
    return datePart < todayStr;
  }

  if (row.createdAt) {
    const createdTime = new Date(row.createdAt).getTime();
    if (!isNaN(createdTime)) {
      const diffDays = (now.getTime() - createdTime) / (1000 * 60 * 60 * 24);
      return diffDays > 30;
    }
  }

  return false;
}

/** 🌟 [이벤트 오버레이 ①] 상단 배너 대상 여부 확인 */
function isTopBannerNotice(row) {
  if (!matchesChildFilter(row)) return false;
  if (isNoticeRowExpired(row)) return false;
  if (row.scope === '전체 공지') return true;
  const hasValidPeriod = typeof row.periodNum === 'number' && row.periodNum >= 0;
  // 교시 없고 요일도 없이 전체 알림/공지인 레거시 항목 호환
  if (!hasValidPeriod && !row.dayOfWeek && !row.subject && (row.title || row.memo)) {
    return true;
  }
  return false;
}

/** 요일 칸에 붙일 만큼 가까운 날짜인지: 오늘부터 6일 뒤까지(요일마다 하루씩만 맞음). 날짜가 없으면 요일만 본다 */
function isWithinHeaderWeek(row) {
  if (!row.targetDate) return true;
  const limit = new Date();
  limit.setDate(limit.getDate() + 6);
  const limitStr = `${limit.getFullYear()}-${pad2(limit.getMonth() + 1)}-${pad2(limit.getDate())}`;
  return String(row.targetDate).split('T')[0] <= limitStr;
}

/** 🌟 [이벤트 오버레이 ②] 요일 헤더 일일 전체 일정 여부 확인 */
function isDayEventNotice(row, dayName) {
  if (!matchesChildFilter(row)) return false;
  if (isNoticeRowExpired(row)) return false;
  if (!isWithinHeaderWeek(row)) return false;
  const dow = getRowDayOfWeek(row);
  if (row.scope === '일일 전체') {
    return dow === dayName || dow === '매일' || (!dow && !row.subject);
  }
  const hasValidPeriod = typeof row.periodNum === 'number' && row.periodNum >= 0;
  if (!hasValidPeriod && !row.subject && dow === dayName) {
    return true;
  }
  return false;
}

/** 🌟 [이벤트 오버레이 ③] 과목별 준비물/숙제 항목 수집 */
function getSubjectOverlayItems(dayName, subjectName, childName) {
  return allTimetableRows.filter(row => {
    if (!matchesChildFilter(row)) return false;
    if (isNoticeRowExpired(row)) return false;
    if (childName && row.child && row.child !== childName && row.child !== '공통') return false;

    const hasValidPeriod = typeof row.periodNum === 'number' && row.periodNum >= 0;
    const isSubjectScope = row.scope === '과목별' || (row.subject && !hasValidPeriod);
    if (!isSubjectScope) return false;

    if (row.subject !== subjectName) return false;

    const dow = getRowDayOfWeek(row);
    if (dow && dow !== dayName && dow !== '매일') return false;

    return true;
  });
}

function getPeriodDefinitions(gridMap) {
  // 방학 칸이 섞이면 빈 1~6교시 줄은 빼고 수업이 있는 줄만
  const map = new Map((gridMap?.season ? [] : DEFAULT_PERIODS).map(p => [p.num, { ...p }]));

  const sourceRows = gridMap ? [...gridMap.values()].flat() : allTimetableRows;
  for (const row of sourceRows) {
    if (!isClassRow(row)) continue;
    const slot = row.periodSlot || {};
    const num = typeof row.periodNum === 'number' ? row.periodNum : (typeof slot.num === 'number' ? slot.num : null);
    if (num === null || isNaN(num) || num < 0) continue;
    if (!map.has(num)) {
      const spec = ALL_SPECIAL_PERIODS[num] || {};
      map.set(num, {
        num,
        label: slot.label || spec.label || `${num}교시`,
        timeRange: slot.timeRange || spec.timeRange || '',
        display: slot.display || spec.display || `${num}교시`
      });
    } else if (slot.display && slot.timeRange) {
      map.set(num, { num, label: slot.label || `${num}교시`, timeRange: slot.timeRange, display: slot.display });
    }
  }

  // 방학 수업만 있는 줄에는 학기 시각(방과후 14:40 등)을 붙이지 않는다
  if (gridMap?.season) {
    for (const period of map.values()) {
      if (sourceRows.every(row => row.periodNum !== period.num || row.validFrom)) period.timeRange = '';
    }
  }
  return [...map.values()].sort((a, b) => a.num - b.num);
}

function getGridChildren() {
  return activeChildFilter === 'all' ? ['민수', '민서'] : [activeChildFilter];
}

/** 'YYYY-MM-DD' → '1/26' */
function shortDate(dateStr) {
  const [, m, d] = String(dateStr).split('-').map(Number);
  return `${m}/${d}`;
}

/** 격자 부제에 쓸 방학 안내. 이번에 보이는 요일 중 방학이 없으면 빈 글자. 예: '민수 겨울방학 시간표 (12/24~1/26)' */
function getSeasonSummary() {
  const TB = window.TimetableBoost;
  if (!TB?.seasonRows) return '';
  return getGridChildren().map(child => {
    const active = WEEKDAYS.flatMap(day => TB.seasonRows(staticTimetableRows, child, TB.dateForDay(day)));
    if (!active.length) return '';
    // 표시행(겨울방학)이 있으면 그 이름과 기간, 없으면 수업들이 걸친 전체 기간
    const marker = active.find(TB.isSeasonMarker);
    const span = marker ? [marker] : active;
    const from = span.map(r => r.validFrom).sort()[0];
    const to = span.map(r => r.validTo || r.validFrom).sort().pop();
    return `${child} ${marker?.title || '방학'} 시간표 (${from === to ? `${shortDate(from)} 하루` : `${shortDate(from)}~${shortDate(to)}`})`;
  }).filter(Boolean).join(' · ');
}

/** 방학이 보이는 주에만: 요일 칸의 날짜와 방학/학기 (두 아이가 다르면 방학인 아이 이름) */
function getSeasonDayLabel(dayName) {
  const TB = window.TimetableBoost;
  if (!TB?.seasonRows) return '';
  const date = TB.dateForDay(dayName);
  const children = getGridChildren();
  const off = children.filter(child => TB.seasonRows(staticTimetableRows, child, date).length);
  const mode = !off.length ? '학기' : (off.length === children.length ? '방학' : `${off.join('·')} 방학`);
  return `${shortDate(date)} ${mode}`;
}

/**
 * 🗺️ [하이브리드 격자 매핑] 기본 정적 베이스 + 노션 수업 오버라이드 + 과목별 준비물 오버레이 바인딩
 */
function buildGridMap() {
  const map = new Map();
  const childrenToInclude = getGridChildren();
  const classCandidateRows = staticTimetableRows.length > 0 ? staticTimetableRows : allTimetableRows;

  // 0. 방학(「적용 기간」이 그 요일 날짜를 포함)인 아이·요일은 기본·학기 수업 대신 기간 수업만 (같은 칸 2개면 둘 다)
  const seasonDays = new Set();
  for (const child of childrenToInclude) {
    for (const day of WEEKDAYS) {
      const lessons = window.TimetableBoost?.getSeasonLessons?.(classCandidateRows, child, day);
      if (!lessons) continue;
      seasonDays.add(`${child}:${day}`);
      for (const row of lessons) {
        const periodNum = typeof row.periodNum === 'number' ? row.periodNum : 24;
        const key = `${day}:${periodNum}`;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push({ ...row, child, dayOfWeek: day, periodNum, overlays: [] });
      }
    }
  }
  map.season = seasonDays.size > 0;

  // 1. 기본 정적 시간표(베이스) 탑재
  childrenToInclude.forEach(child => {
    const baseList = DEFAULT_BASE_TIMETABLE[child] || [];
    baseList.forEach(item => {
      if (seasonDays.has(`${child}:${item.dayOfWeek}`)) return;
      const key = `${item.dayOfWeek}:${item.periodNum}`;
      if (!map.has(key)) map.set(key, []);
      map.get(key).push({
        id: `base_${child}_${item.dayOfWeek}_${item.periodNum}`,
        child: child,
        dayOfWeek: item.dayOfWeek,
        periodNum: item.periodNum,
        subject: item.subject,
        title: item.title,
        memo: '',
        overlays: []
      });
    });
  });

  // 2. 노션 고정 시간표 DB(또는 전체 DB)에 등록된 정규 수업 반영 및 덮어쓰기
  for (const row of classCandidateRows) {
    if (!isClassRow(row) || !matchesChildFilter(row)) continue;
    if (row.validFrom || (row.child ? [row.child] : childrenToInclude).every(child => seasonDays.has(`${child}:${row.dayOfWeek}`))) continue;
    if (!WEEKDAYS.includes(row.dayOfWeek)) continue;
    const periodNum = typeof row.periodNum === 'number' ? row.periodNum : (typeof row.periodSlot?.num === 'number' ? row.periodSlot.num : null);
    if (periodNum === null || isNaN(periodNum) || periodNum < 0) continue;

    const key = `${row.dayOfWeek}:${periodNum}`;
    if (!map.has(key)) map.set(key, []);
    const existingList = map.get(key);

    const existingIndex = existingList.findIndex(e => e.child === row.child);
    const rowObj = { ...row, overlays: [] };
    if (existingIndex >= 0) {
      existingList[existingIndex] = rowObj;
    } else {
      existingList.push(rowObj);
    }
  }

  // 3. 🌟 [이벤트 오버레이 ③] 과목별 준비물/숙제를 해당 요일/과목 셀에 결합
  for (const [key, rows] of map) {
    const [dayName] = key.split(':');
    rows.forEach(lesson => {
      lesson.overlays = getSubjectOverlayItems(dayName, lesson.subject, lesson.child);
    });
    rows.sort((a, b) => String(a.child).localeCompare(String(b.child), 'ko'));
  }

  return map;
}

/**
 * 📦 개별 수업 칸 렌더링 (과목명 + 🎒 준비물 인디케이터 뱃지)
 */
function renderLessonCell(rows) {
  if (!rows.length) return '<span class="cell-empty">—</span>';

  return rows.map(row => {
    const className = getClassDisplayName(row);
    const color = SUBJECT_COLORS[row.subject] || '#A78BFA';
    const showChild = activeChildFilter === 'all' && row.child;
    const childClass = row.child === '민서' ? 'minseo' : 'minsu';
    const memoText = String(row.memo || '').trim();
    // 방학 수업의 짧은 메모(10:00~11:00 등)는 과목 아래에 바로, 긴 메모는 지금처럼 ✉️
    const inlineMemo = row.validFrom && memoText && memoText.length <= 14 ? memoText : '';
    const hasMemo = memoText && !inlineMemo;

    const memoHtml = hasMemo ? `
      <span class="lesson-memo-container" onclick="event.stopPropagation(); toggleLessonTooltip(event, this);">
        <span class="lesson-memo-icon">✉️</span>
        <span class="lesson-tooltip">${escapeHtml(row.memo)}</span>
      </span>
    ` : '';

    // 🌟 [이벤트 오버레이 ③] 과목 칸 내부 준비물/숙제 뱃지
    const overlaysHtml = (row.overlays || []).map(overlay => {
      const isDone = overlay.isCompleted;
      const icon = isDone ? '✅' : '🎒';
      return `
        <div class="lesson-overlay-badge ${isDone ? 'completed' : ''}" 
             onclick="event.stopPropagation(); window.openOverlayItemModal('${overlay.id}')"
             title="터치하여 상세 보기 및 완료 체크">
          <span>${icon}</span>
          <span>${escapeHtml(overlay.title)}</span>
        </div>
      `;
    }).join('');

    return `
      <div class="cell-lesson">
        <div class="lesson-name" style="color:${color}">
          ${escapeHtml(className)}${memoHtml}
        </div>
        ${inlineMemo ? `<div class="lesson-time-note">${escapeHtml(inlineMemo)}</div>` : ''}
        ${showChild ? `<span class="lesson-child ${childClass}">${escapeHtml(row.child)}</span>` : ''}
        ${overlaysHtml}
      </div>`;
  }).join('');
}

