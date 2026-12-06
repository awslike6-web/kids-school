// kids/js/parent_dashboard.js - parent_dashboard.js 분리 1/2: 설정·상태·권한·소원권·통계·레이더 차트 (순서대로 로드)
const PROXY_URL = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.WORKER_PROXY_URL ? APP_CONFIG.WORKER_PROXY_URL : "https://minmin-notion.awslike6.workers.dev";
const INVENTORY_DB_ID = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.INVENTORY_DB_ID ? APP_CONFIG.INVENTORY_DB_ID : "374a27115b688042bb61e6a102242e12";
const STUDY_LOG_DB_ID = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.STUDY_LOG_DB_ID ? APP_CONFIG.STUDY_LOG_DB_ID : "37aa27115b688001b2ffe5e6c8f82ab2";
const VOCA_DB_ID = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.VOCA_DB_ID ? APP_CONFIG.VOCA_DB_ID : "375a27115b688038b686d3994ee12919";
const DIARY_DB_ID = typeof APP_CONFIG !== 'undefined' && APP_CONFIG.DIARY_DB_ID ? APP_CONFIG.DIARY_DB_ID : "3dfa27115b688010a85be385f91d64ee";

// 그래프 축은 kids/core/learning-stats.js 한 곳에서 정한다 (부품이 안 실렸어도 소원권 등 나머지 화면은 돌게 빈 목록)
const SUBJECTS_MINSU = typeof LearningStats !== 'undefined' ? LearningStats.AXES['민수'] : [];
const SUBJECTS_MINSEO = typeof LearningStats !== 'undefined' ? LearningStats.AXES['민서'] : [];
const SUBJECTS_5 = SUBJECTS_MINSU;

// 로컬 동시성 통제용 임시 상태 저장소
const memoryState = {
  "민수": { pageId: null, ticketCount: 0 },
  "민서": { pageId: null, ticketCount: 0 }
};

let radarCharts = {
  minsu: null,
  minseo: null
};

// 📅 로컬 타임존(한국 KST) 기준 날짜 생성 헬퍼 (YYYY-MM-DD)
function getTodayDateStr() {
  const d = new Date();
  const kst = new Date(d.getTime() + (9 * 60 + d.getTimezoneOffset()) * 60000);
  return `${kst.getFullYear()}-${String(kst.getMonth() + 1).padStart(2, '0')}-${String(kst.getDate()).padStart(2, '0')}`;
}

// 배경 버블 생성기
function makeBgFloats() {
  const container = document.getElementById('bgFloats');
  if (!container) return;
  const count = 15;
  for(let i=0; i<count; i++){
    const item = document.createElement('div');
    item.className = 'float-item';
    const size = Math.random() * 60 + 20;
    item.style.width = size + 'px';
    item.style.height = size + 'px';
    item.style.left = Math.random() * 100 + 'vw';
    item.style.animationDelay = Math.random() * 8 + 's';
    item.style.animationDuration = Math.random() * 6 + 10 + 's';
    container.appendChild(item);
  }
}

// 사용자 권한 확인 및 뷰 설정
function getUserAuth() {
  const urlParams = new URLSearchParams(window.location.search);
  const userParam = (urlParams.get('user') || '').toLowerCase(); // 'minsu', 'minseo', 'admin', 'parent', 'dad', 'mom'
  const roleParam = (urlParams.get('role') || '').toLowerCase(); // 'parent', 'admin'
  const nameParam = urlParams.get('name') || '';
  const savedName = localStorage.getItem('currentUserName') || '';
  const savedUser = localStorage.getItem('currentUser') || '';
  const savedChild = localStorage.getItem('currentChild') || '';

  const isMom = (
    savedName === '엄마' || 
    userParam === 'mom' || 
    nameParam === 'mom' || 
    nameParam === '엄마'
  );

  const isDad = !isMom && (
    savedName === '아빠' || 
    userParam === 'dad' || 
    nameParam === 'dad' || 
    nameParam === '아빠' ||
    // 만약 엄마가 아닌 상태에서 관리자(admin/parent)로 진입한 경우 기본 아빠 권한 부여
    ((savedUser === 'admin' || savedUser === 'parent' || userParam === 'admin' || userParam === 'parent' || roleParam === 'admin' || roleParam === 'parent') && savedName !== '엄마')
  );

  const isAdmin = (
    isDad || 
    isMom || 
    savedUser === 'admin' || 
    savedUser === 'parent' ||
    userParam === 'admin' || 
    userParam === 'parent' ||
    roleParam === 'parent' ||
    roleParam === 'admin'
  );
  
  let targetChild = null;
  if (!isAdmin) {
    if (userParam === 'minsu' || savedChild === 'minsu' || savedName === '민수' || savedUser === 'son') {
      targetChild = 'minsu';
    } else if (userParam === 'minseo' || savedChild === 'minseo' || savedName === '민서' || savedUser === 'daughter') {
      targetChild = 'minseo';
    }
  }

  return { isAdmin, isDad, isMom, targetChild, userParam, roleParam, savedName };
}

// 뷰 스위칭 (전체 / 민수 / 민서)
function switchView(viewName) {
  const cardMinsu = document.getElementById('card-minsu');
  const cardMinseo = document.getElementById('card-minseo');
  const tabAll = document.getElementById('tab-all');
  const tabMinsu = document.getElementById('tab-minsu');
  const tabMinseo = document.getElementById('tab-minseo');
  const lobbyBtn = document.getElementById('btnBackLobby');

  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));

  if (viewName === 'minsu') {
    cardMinsu.style.display = 'flex';
    cardMinseo.style.display = 'none';
    if (tabMinsu) tabMinsu.classList.add('active');
    document.getElementById('cardsGrid').style.gridTemplateColumns = '1fr';
    if (lobbyBtn) lobbyBtn.href = "lobby.html?user=minsu";
    localStorage.setItem('currentChild', 'minsu');
    localStorage.setItem('currentUser', 'son');
  } else if (viewName === 'minseo') {
    cardMinsu.style.display = 'none';
    cardMinseo.style.display = 'flex';
    if (tabMinseo) tabMinseo.classList.add('active');
    document.getElementById('cardsGrid').style.gridTemplateColumns = '1fr';
    if (lobbyBtn) lobbyBtn.href = "lobby.html?user=minseo";
    localStorage.setItem('currentChild', 'minseo');
    localStorage.setItem('currentUser', 'daughter');
  } else {
    cardMinsu.style.display = 'flex';
    cardMinseo.style.display = 'flex';
    if (tabAll) tabAll.classList.add('active');
    document.getElementById('cardsGrid').style.gridTemplateColumns = '';
    const activeChild = localStorage.getItem('currentChild') || (localStorage.getItem('currentUser') === 'daughter' ? 'minseo' : 'minsu');
    if (lobbyBtn) lobbyBtn.href = "lobby.html?user=" + activeChild;
  }
}

// 권한에 따른 소원권 버튼 노출 처리
function setupAuthUI() {
  const { isAdmin, isDad, isMom, targetChild } = getUserAuth();
  
  const msParent = document.getElementById('ms-parent-actions');
  const msChild = document.getElementById('ms-child-actions');
  const dsParent = document.getElementById('ds-parent-actions');
  const dsChild = document.getElementById('ds-child-actions');

  if (isAdmin) {
    if (msParent) msParent.style.display = 'block';
    if (msChild) msChild.style.display = 'none';
    if (dsParent) dsParent.style.display = 'block';
    if (dsChild) dsChild.style.display = 'none';
    if (isMom) {
      document.getElementById('pageTitle').textContent = '김s 실시간 대시보드 👩‍👧‍👦 (엄마 모드)';
      document.getElementById('pageSubtitle').textContent = '아이들의 학습 성장과 습관을 따뜻하게 살펴보고 칭찬해 주세요.';
    } else {
      document.getElementById('pageTitle').textContent = '김s 실시간 대시보드 👨‍👧‍👦 (아빠 관제)';
      document.getElementById('pageSubtitle').textContent = '아이들의 학습 성장과 스크린타임, 인벤토리를 통합 관리합니다.';
    }
    switchView('all');
  } else {
    // 아이 접속 시: 소원권 결제 버튼 숨김 & 아이 뷰에 최적화
    if (msParent) msParent.style.display = 'none';
    if (msChild) msChild.style.display = 'flex';
    if (dsParent) dsParent.style.display = 'none';
    if (dsChild) dsChild.style.display = 'flex';

    if (targetChild === 'minsu') {
      document.getElementById('pageTitle').textContent = '👦 민수의 성장 퀘스트 대시보드 ✨';
      document.getElementById('pageSubtitle').textContent = '오늘의 퀘스트와 과목 능력치 밸런스를 확인하고 레벨업하자!';
      switchView('minsu');
    } else if (targetChild === 'minseo') {
      document.getElementById('pageTitle').textContent = '👧 민서의 성장 퀘스트 대시보드 🌸';
      document.getElementById('pageSubtitle').textContent = '오늘의 퀘스트와 과목 능력치 밸런스를 확인하고 레벨업하자!';
      switchView('minseo');
    } else {
      switchView('all');
    }
  }

  // 로비 이동 링크 파라미터 세팅
  const lobbyBtn = document.getElementById('btnBackLobby');
  if (lobbyBtn) {
    const activeChild = targetChild || localStorage.getItem('currentChild') || (localStorage.getItem('currentUser') === 'daughter' ? 'minseo' : 'minsu');
    lobbyBtn.href = "lobby.html?user=" + activeChild;
  }
}

// 소원권 차감 자동화 엔진 (동시성 보호 프록시 전사)
async function consumeWishTicket(childName) {
  const { isAdmin } = getUserAuth();
  if (!isAdmin) {
    alert("🔒 소원권 사용 승인은 부모님만 처리할 수 있습니다.");
    return;
  }

  const targetBtn = childName === '민수' ? document.getElementById('btn-pay-minsu') : document.getElementById('btn-pay-minseo');
  const displayEl = childName === '민수' ? document.getElementById('ms-ticket') : document.getElementById('ds-ticket');
  const childData = memoryState[childName];

  if (!childData.pageId) {
    alert("❌ 아직 노션 백엔드 인프라가 로드되지 않았습니다. 잠시 후 다시 시도해 주세요.");
    return;
  }

  const originalTicketCount = childData.ticketCount;
  if (originalTicketCount <= 0) {
    alert("❌ 보유한 소원권이 없습니다! 미션을 완료하여 소원권을 획득하세요.");
    return;
  }

  if (!confirm("🔥 정말로 " + childName + "의 소원권 1장을 사용 승인하시겠습니까?\n(노션 DB 값이 즉시 -1 차감됩니다.)")) {
    return;
  }

  // 낙관적 UI 업데이트 적용
  const newCount = originalTicketCount - 1;
  childData.ticketCount = newCount;
  displayEl.textContent = newCount + "장";

  const originalHtml = targetBtn.innerHTML;
  targetBtn.disabled = true;
  targetBtn.innerHTML = "<span>⏳ 노션 인프라 동기화 중...</span>";

  try {
    const response = await fetch(PROXY_URL + "/v1/pages/" + childData.pageId, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        properties: {
          "소원권 개수": { number: newCount }
        }
      })
    });

    if (!response.ok) throw new Error("노션 서버 통신 에러 발생");
    
    setTimeout(() => {
      alert("🎉 [" + childName + "] 소원권 결제가 정상 처리되었습니다! 아이와 행복한 시간 보내세요! ❤️");
    }, 50);

  } catch (error) {
    console.error(error);
    alert("❌ 소원권 결제 통신 중 에러가 발생했습니다.\n데이터 동시성 보호를 위해 이전 상태로 롤백합니다.");
    childData.ticketCount = originalTicketCount;
    displayEl.textContent = originalTicketCount + "장";
  } finally {
    targetBtn.innerHTML = originalHtml;
    targetBtn.disabled = false;
  }
}

// ── 통계 계산: kids/core/learning-stats.js(window.LearningStats) 한 벌을 관제탑과 함께 쓴다 ──
// 분리 계약(parent-dashboard-split)이 확인하는 전역 이름 localDateStr·calcStreak는 얇은 연결로 남긴다.
function localDateStr(d = new Date()) {
  return LearningStats.localDateStr(d);
}

function calcStreak(logPages, childName) {
  return LearningStats.calcStreak(logPages, childName);
}

// 브라우저 로컬 폴백(노션에 아직 안 올라간 오늘 하루 체크인·저금통 코인)을 붙여 능력치 그래프 계산
function buildRadarForChild(props, studyLogs, childName) {
  const childKey = childName === '민수' ? 'minsu' : 'minseo';
  return LearningStats.buildRadar(props, studyLogs, childName, {
    haruDoneLocal: localStorage.getItem("haru_checkin_done_" + getTodayDateStr() + "_" + childKey) === "true",
    piggyCoinsLocal: parseInt(localStorage.getItem("haru_piggy_coins_" + childKey) || "0", 10),
  });
}

function renderTrafficUI(listElId, trafficItems) {
  const el = document.getElementById(listElId);
  if (!el) return;
  el.innerHTML = '';
  trafficItems.forEach(item => {
    const div = document.createElement('div');
    div.className = 'traffic-item';
    div.innerHTML = '<div class="traffic-left"><div class="traffic-dot ' + item.status + '"></div><span class="traffic-name" title="' + item.subject + '">' + item.subject + '</span></div><span class="traffic-badge ' + item.status + '">' + item.days + '</span>';
    el.appendChild(div);
  });
}

function renderRadarChart(canvasId, label, scores, isPink, customLabels) {
  const ctx = document.getElementById(canvasId);
  if (!ctx) return;

  const labels = customLabels || (isPink ? SUBJECTS_MINSEO : SUBJECTS_MINSU);
  const colorPrimary = isPink ? 'rgba(255, 107, 157, 0.85)' : 'rgba(110, 198, 245, 0.85)';
  const colorBg = isPink ? 'rgba(255, 107, 157, 0.22)' : 'rgba(110, 198, 245, 0.22)';
  const colorBorder = isPink ? '#FF6B9D' : '#6EC6F5';

  const chartKey = isPink ? 'minseo' : 'minsu';
  if (radarCharts[chartKey]) {
    radarCharts[chartKey].destroy();
  }

  radarCharts[chartKey] = new Chart(ctx, {
    type: 'radar',
    data: {
      labels: labels,
      datasets: [{
        label: label,
        data: scores,
        backgroundColor: colorBg,
        borderColor: colorBorder,
        borderWidth: 2.5,
        pointBackgroundColor: colorPrimary,
        pointBorderColor: '#fff',
        pointHoverBackgroundColor: '#fff',
        pointHoverBorderColor: colorPrimary,
        pointRadius: 4,
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          min: 0,
          max: 100,
          ticks: { stepSize: 25, display: false },
          pointLabels: {
            font: { family: "'Jua', sans-serif", size: 12 },
            color: '#4A4A77'
          },
          grid: { color: 'rgba(0, 0, 0, 0.06)' },
          angleLines: { color: 'rgba(0, 0, 0, 0.08)' }
        }
      },
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => context.label + ": " + context.raw + "점"
          }
        }
      }
    }
  });
}


const STUDY_SUBJECT_EMOJI = { 국어: "📖", 수학: "🧮", 영어: "🔤", 사회: "🏛️", 과학: "🧪", 하루: "🌱" };

function renderTodayStudyUI(prefix, summary) {
  const totalEl = document.getElementById(prefix + "-today-study-total");
  const chipsEl = document.getElementById(prefix + "-today-study-chips");
  const bonusEl = document.getElementById(prefix + "-today-study-bonus");
  if (!totalEl || !chipsEl) return;
  if (!summary || !Array.isArray(summary.bySubject)) {
    totalEl.textContent = "기록 없음";
    chipsEl.innerHTML = "";
    if (bonusEl) { bonusEl.textContent = ""; bonusEl.style.display = "none"; }
    return;
  }
  const ansText = summary.totalAnswers > 0 ? ` · 정답 ${summary.totalAnswers}문제` : "";
  totalEl.textContent = `총 ${summary.totalMinutes}분${ansText}`;
  chipsEl.innerHTML = summary.bySubject.map(item => {
    const emoji = STUDY_SUBJECT_EMOJI[item.subject] || "📘";
    const active = item.minutes > 0 || item.answers > 0 || item.qualified;
    const cls = ["today-study-chip", active ? "is-active" : "", item.qualified ? "is-qualified" : ""].filter(Boolean).join(" ");
    const minLabel = item.minutes > 0 ? `${item.minutes}분` : (item.answers > 0 ? `${item.answers}문제` : "0분");
    const check = item.qualified ? " ✓" : "";
    return `<div class="${cls}"><span class="chip-subj">${emoji} ${item.subject}${check}</span><span class="chip-min">${minLabel}</span></div>`;
  }).join("");
  if (bonusEl) {
    bonusEl.style.display = "";
    const qCnt = (summary.qualifiedSubjects || []).length;
    if (summary.diversityBonusMinutes > 0 && summary.nextTier) {
      bonusEl.className = "today-study-bonus";
      bonusEl.textContent = `🌈 ${qCnt}과목 골고루 보너스 +${summary.diversityBonusMinutes}분 달성! (${summary.nextTier.remaining}과목 더 하면 +${summary.nextTier.minutes}분)`;
    } else if (summary.diversityBonusMinutes > 0) {
      bonusEl.className = "today-study-bonus";
      bonusEl.textContent = `🏆 ${qCnt}과목 골고루 보너스 최고 단계(+${summary.diversityBonusMinutes}분) 달성!`;
    } else if (summary.nextTier) {
      bonusEl.className = "today-study-bonus is-idle";
      bonusEl.textContent = `🎯 오늘 ${summary.nextTier.subjects}과목 이상 공부(과목당 3분↑ 또는 문제 풀이)하면 보너스 +${summary.nextTier.minutes}분!`;
    } else {
      bonusEl.style.display = "none";
    }
  }
}
