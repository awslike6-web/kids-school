/**
 * ==============================================================================
 * ⚙️ 부모 진도 관리판 2.0 전용 독립 컨트롤러 (parent_progress_controller.js)
 * ------------------------------------------------------------------------------
 * - 단일 원천(SSOT): 노션 용어사전(VOCA DB) 및 교과 마스터 뱅크 기반 동적 단원 송출
 * - Zero Hardcoding: HTML 내 정적 칩 완전 제거 및 100% 런타임 동적 빌드
 * - 계층형 듀얼 셀렉터: 학기/과정 알약 필터(5-2/5-1/지혜반/전체, 1-2/1-1/기초/전체)
 * - 4번 망각곡선 복습 풀 확장 옵션(토글 스위치) 및 노션 클라우드 동기화
 * ==============================================================================
 */

(function(window) {
  'use strict';

  // 1. 정적 문제은행 단원 표시명 (민서 정적 칩·수학만. 노션 단원은 노션 단원명을 그대로 쓴다)
  const UNIT_META_MAP = {
    minseo: {
      korean: {
        dictation: '받아쓰기 100문장',
        voca: '그림 낱말 탐험'
      },
      math: {
        '100num': '100까지의 수 ⭐',
        addsub: '한자리 덧뺄셈',
        shapes: '여러가지 모양'
      },
      english: {
        phonics: '파닉스 첫단어 ⭐',
        greetings: '기초 인사말',
        abc: '알파벳 소리'
      }
    },
    minsu: {
      math: {
        division: '두 자릿수 나눗셈 ⭐',
        fraction: '5-2 분수의 곱셈'
      }
      // 영어·국어·과학·사회 단원 이름은 노션 단원명에서 가져온다 (ParentUnitChips.labelOf)
    }
  };

  // 2. 기본값 규격 (2학기 집중 및 복습 옵션 기본값)
  const DEFAULT_PARENT_SETTINGS = {
    minseo: {
      semester: '1-2',
      korean: '1단원 (1. 기분을 말해요)', // 노션 단원명 그대로 ('1'은 1-1 받아쓰기 단원 "1"과 겹친다)
      unitSchema: 2,
      math: '100num',
      english: 'L1',      // 노션 VOCA 영어 L1~L10 (학년 '기초')
      includeReviewSem1: false
    },
    minsu: {
      semester: '5-2',
      math: 'division',
      english: 'L9',
      korean: '1',
      science: '3',
      society: '1',
      includeReviewSem1: false,
      includeJihye: false
    }
  };

  // 3. 단원 번호 정규화 및 동일 단원 판별기 (L9 == 9단원 단일화)
  function getUnitNumber(unitStr) {
    if (!unitStr) return '';
    const match = String(unitStr).match(/\d+/);
    return match ? match[0] : String(unitStr).trim();
  }

  // 단원명 맨 앞 번호만 추출 ("3. 온도와 열"·"L9" → "3"·"9", "[센터 5-2] 14번" → '')
  // 첫 숫자를 쓰면 센터 지문이 전부 "5"(학년)로 묶여 칩이 1개만 남던 문제를 막는다.
  function getLeadingUnitNumber(unitStr) {
    const match = String(unitStr || '').trim().match(/^L?(\d+)/i);
    return match ? match[1] : '';
  }

  // 단원 설정값 → 목록 (배열 = 다중 단원 묶음, 문자열 = 기존 단일 단원)
  function toUnitList(value) {
    if (Array.isArray(value)) return value.filter(Boolean);
    return value ? [value] : [];
  }

  function isUnitSelected(setting, unit) {
    return Array.isArray(setting) ? setting.includes(unit) : isSameUnit(setting, unit);
  }

  function isSameUnit(u1, u2) {
    if (u1 === u2) return true;
    if (!u1 || !u2) return false;
    // 번호 비교는 짧은 단원 키("1"·"L9"·"9단원")가 한쪽에 있을 때만 ("L9" == "9" == "9단원").
    // 노션 전체 단원명끼리("1단원 (1. 기분을 말해요)" vs "1회 (1. 기분을 말해요)")는 정확히 같아야 같은 단원
    const isBareKey = u => /^\s*L?\d+\s*(단원)?\s*$/i.test(String(u));
    const n1 = getLeadingUnitNumber(u1);
    const n2 = getLeadingUnitNumber(u2);
    if ((isBareKey(u1) || isBareKey(u2)) && n1 && n2 && n1 === n2) return true;
    const s1 = String(u1).trim().toLowerCase().replace(/^l/i, '').replace(/단원$/, '');
    const s2 = String(u2).trim().toLowerCase().replace(/^l/i, '').replace(/단원$/, '');
    return s1 === s2;
  }

  // 4. 부모 진도 설정값 로드 및 병합 (로컬 + 노션 클라우드 캐시)
  let currentParentSettings = (function() {
    try {
      const raw = localStorage.getItem('MINMIN_QUEST_SETTINGS');
      let parsed = raw ? JSON.parse(raw) : {};

      // 노션에서 받아 둔 학습설정과 합치는 규칙은 quest_engine.js mergeParentQuestSettings 하나 (퀘스트가 내는 단원과 같게)
      let savedAll = {};
      try { savedAll = JSON.parse(localStorage.getItem('MINMIN_QUEST_SETTINGS_SAVED_AT') || 'null') || {}; } catch (e) {}
      ['minsu', 'minseo'].forEach((k) => {
        let row = null;
        try { row = JSON.parse(localStorage.getItem(`MINMIN_CLOUD_SETTINGS_${k === 'minseo' ? '민서' : '민수'}`) || 'null'); } catch (e) {}
        if (typeof window.mergeParentQuestSettings === 'function') {
          const merged = window.mergeParentQuestSettings(k, parsed[k], row, savedAll[k]);
          if (merged) parsed[k] = merged;
        } else if (row && row.questSettings && row.questSettings[k]) {
          parsed[k] = { ...(parsed[k] || {}), ...row.questSettings[k] };
        }
      });

      // 1회 이전: 민서 국어 '1'은 "1단원"을 뜻했다. 받아쓰기 1-1 단원 "1"과 겹치므로 정확한 단원명으로 옮긴다
      if (parsed.minseo && parsed.minseo.unitSchema !== 2) {
        if (parsed.minseo.korean === '1') parsed.minseo.korean = '1단원 (1. 기분을 말해요)';
        parsed.minseo.unitSchema = 2;
      }
      return {
        minseo: { ...DEFAULT_PARENT_SETTINGS.minseo, ...(parsed.minseo || {}) },
        minsu: { ...DEFAULT_PARENT_SETTINGS.minsu, ...(parsed.minsu || {}) }
      };
    } catch (e) {}
    return JSON.parse(JSON.stringify(DEFAULT_PARENT_SETTINGS));
  })();

  const isCurrentMinseo = (typeof isMinseo !== 'undefined') ? isMinseo : false;
  let currentParentTab = isCurrentMinseo ? 'minseo' : 'minsu';

  function playUiPop() {
    if (typeof pokeSound === 'function') pokeSound('pop');
  }

  // 5. 🎯 학기/과정 선택기
  function setParentSemester(child, sem) {
    if (!currentParentSettings[child]) currentParentSettings[child] = {};
    currentParentSettings[child].semester = sem;
    playUiPop();
    renderParentProgressChips();
  }

  // 6. 🔄 4번 망각곡선 복습 풀 확장 옵션 토글
  function toggleReviewOption(child, optionKey, isChecked) {
    if (!currentParentSettings[child]) currentParentSettings[child] = {};
    currentParentSettings[child][optionKey] = !!isChecked;
    playUiPop();
  }

  // 7. 단원 선택기
  function setParentUnit(child, subject, unit) {
    if (!currentParentSettings[child]) currentParentSettings[child] = {};
    currentParentSettings[child][subject] = unit;
    playUiPop();
    renderParentProgressChips();
  }

  // 7-1. 다중 단원 묶음 토글 (노션 단원명과 정확히 일치하는 칩만, 민수 최대 4개 · 민서 최대 10개)
  // 묶을 수 없는 칩(번호형 기본 단원·정적 문제은행)이 선택돼 있으면 새 칩 하나로 바꾸고, 1개만 남으면 기존처럼 문자열로 저장한다.
  // 민서는 받아쓰기를 한 단원씩 끝내지 않고 여러 단원을 돌아가며 복습하므로 묶음 상한을 넉넉히 둔다.
  const MAX_BUNDLE_UNITS = { minsu: 4, minseo: 10 };
  let unitWordCounts = { minsu: {}, minseo: {} };

  function toggleParentUnit(child, subject, unit, combinable) {
    if (!currentParentSettings[child]) currentParentSettings[child] = {};
    const current = currentParentSettings[child][subject];
    const currentList = toUnitList(current);
    // 수학 단원 열쇠(「학년::단원」)는 그려진 칩 목록이 아니라 열쇠 꼴로 묶음을 판별한다 (안 그려진 학년 탭·노션에서 사라진 단원이 있어도 묶음 유지)
    const QMU = window.QuestMathUnits;
    const canBundle = u => (subject === 'math' && QMU) ? QMU.isKey(u) : combinableUnits.has(`${child}::${subject}::${u}`);
    const currentCombinable = currentList.length > 0 && currentList.every(canBundle);
    if (!combinable || !currentCombinable) return setParentUnit(child, subject, unit);

    let next = currentList.includes(unit) ? currentList.filter(u => u !== unit) : [...currentList, unit];
    if (next.length === 0) next = [unit];
    const maxUnits = (subject === 'math' && QMU) ? QMU.MAX_UNITS : MAX_BUNDLE_UNITS[child];
    if (next.length > maxUnits) {
      alert(`단원은 최대 ${maxUnits}개까지 묶을 수 있어요.`);
      return;
    }
    currentParentSettings[child][subject] = next.length === 1 ? next[0] : next;
    playUiPop();
    renderParentProgressChips();
  }
  const combinableUnits = new Set();

  // 7-2. 🚀 오늘의 큰 버튼 과목: 부모가 고른 과목·단원으로 메인 젤리 버튼이 출격한다 (기본 수학 = 이전 동작)
  const MAIN_SUBJECTS = { minsu: ['math', 'english', 'korean', 'science', 'society'], minseo: ['math', 'korean', 'english'] };
  const SUBJECT_INFO = { math: ['🧮', '수학'], english: ['🔤', '영어'], korean: ['📖', '국어'], science: ['🔬', '과학'], society: ['🗺️', '사회'] };

  function getMainQuestSubject(child) {
    const subj = (currentParentSettings[child] || {}).mainSubject;
    return MAIN_SUBJECTS[child] && MAIN_SUBJECTS[child].includes(subj) ? subj : 'math';
  }

  function setMainSubject(child, subj) {
    if (!MAIN_SUBJECTS[child] || !MAIN_SUBJECTS[child].includes(subj)) return;
    if (!currentParentSettings[child]) currentParentSettings[child] = {};
    currentParentSettings[child].mainSubject = subj;
    playUiPop();
    renderParentProgressChips();
    updateMainQuestSubText();
  }

  // 8. 🔄 단원 칩 빌드 (칩 DOM·노션 캐시 탐색은 parent_unit_chips.js, 여기서는 선택 규칙만 연결)
  function syncDynamicUnitChips() {
    try {
      const Chips = window.ParentUnitChips;
      if (!Chips) return;
      const found = Chips.collectNotionUnits();
      unitWordCounts = { minsu: found.counts.minsu || {}, minseo: found.counts.minseo || {} };
      ['minseo', 'minsu'].forEach(child => {
        const prefix = child === 'minsu' ? 'parentMinsu' : 'parentMinseo';
        Object.keys(Chips.BASE_UNITS[child]).forEach(subj => {
          const container = document.getElementById(`${prefix}${subj.charAt(0).toUpperCase() + subj.slice(1)}Chips`);
          if (!container) return;
          Chips.renderSubjectChips({
            child, subj, container, found,
            metaMap: UNIT_META_MAP[child] && UNIT_META_MAP[child][subj],
            onPick: (unit, isNotion) => {
              // 노션 단원끼리는 여러 개 묶음 (수학·정적 문제은행 칩은 한 개만)
              const combinable = subj !== 'math' && isNotion;
              if (combinable) combinableUnits.add(`${child}::${subj}::${unit}`);
              return () => toggleParentUnit(child, subj, unit, combinable);
            }
          });
        });
      });

      // 백그라운드 노션 최신화 (논블로킹)
      if (typeof window.fetchVocaFromNotion === 'function' && !window._hasSyncedNotionUnits) {
        window._hasSyncedNotionUnits = true;
        window.fetchVocaFromNotion({ filterByStudent: false }).then(records => {
          if (records && records.length > 0) {
            syncDynamicUnitChips();
            renderParentProgressChips();
          }
        }).catch(e => console.warn('[fetchVocaFromNotion background sync]', e));
      }
    } catch (err) {
      console.warn('[syncDynamicUnitChips] 동적 단원 동기화 알림:', err);
    }
  }

  // 단원 표시명: 노션 단원명(칩 라벨·캐시) → 정적 문제은행 이름 → 저장값 정리
  function unitDisplayName(child, subj, unit) {
    if (subj === 'math' && window.QuestMathUnits && window.QuestMathUnits.isKey(unit)) return window.QuestMathUnits.unitLabel(unit);
    const Chips = window.ParentUnitChips;
    return (Chips && Chips.labelOf(child, subj, unit))
      || (UNIT_META_MAP[child][subj] && UNIT_META_MAP[child][subj][unit])
      || (Chips ? Chips.prettyStage(unit) : String(unit));
  }
  const minseoUnitName = (subj, unit) => unitDisplayName('minseo', subj, unit);
  const minsuUnitName = (subj, unit) => unitDisplayName('minsu', subj, Array.isArray(unit) ? unit[0] : unit);

  // 9. 단원 칩 가시성 및 배지 렌더링 (아이별 공통)
  function renderChildProgressSection(cfg) {
    const Chips = window.ParentUnitChips;
    const sets = currentParentSettings[cfg.child] || DEFAULT_PARENT_SETTINGS[cfg.child];
    const savedSem = sets.semester || cfg.defaultSem;
    const chipNodes = [...document.querySelectorAll(`#parent${cfg.cap}Settings .parent-chip`)];
    const ownLists = chipNodes.map(b => b.getAttribute('data-sem-own') || '');
    // 민서는 새 학기 어휘가 등록되기 전에도 2-1을 고를 수 있게 수학 단원의 학기로도 버튼을 만든다
    if (cfg.child === 'minseo') mathUnitsOf('minseo').forEach(u => ownLists.push(u.grade));
    const tabs = Chips ? Chips.semesterTabs(cfg.child, ownLists, savedSem) : [];
    const activeSem = Chips ? Chips.effectiveSemester(tabs, savedSem) : savedSem;

    const tabBox = document.getElementById(`${cfg.child}SemesterTabGroup`);
    if (Chips && tabBox) {
      Chips.renderSemesterTabs({
        container: tabBox, child: cfg.child, tabs, current: activeSem,
        onPick: sem => setParentSemester(cfg.child, sem)
      });
    }
    const semDesc = document.getElementById(`badge${cfg.cap}SemesterDesc`);
    if (semDesc) semDesc.textContent = Chips ? Chips.semesterDesc(activeSem) : activeSem;

    const baseCls = 'parent-chip py-1.5 px-2 rounded-xl text-xs font-bold text-center border transition-all ';
    chipNodes.forEach(btn => {
      const subj = btn.getAttribute('data-subject');
      const unit = btn.getAttribute('data-unit');
      const visible = Chips ? Chips.isChipVisible(btn.getAttribute('data-sem'), activeSem) : true;
      btn.style.display = visible ? '' : 'none';
      btn.className = baseCls + (cfg.isSelected(sets[subj], unit) ? cfg.onCls : cfg.offCls);
    });

    renderBundleSummary(cfg.child, `parent${cfg.cap}`, sets, cfg.bundleSubjs);
    cfg.badges.forEach(([sCap, subj]) => {
      const badge = document.getElementById(`badge${cfg.cap}${sCap}`);
      if (badge) badge.textContent = bundleBadge(sets[subj], cfg.unitName(subj, sets[subj]));
    });

    const revInfo = Chips ? Chips.reviewSwitchText(cfg.child, activeSem) : null;
    const chkRev = document.getElementById(`chk${cfg.cap}ReviewSem1`);
    const lblRev = document.getElementById(`label${cfg.cap}ReviewSem1`);
    const descRev = document.getElementById(`desc${cfg.cap}ReviewSem1`);
    if (revInfo) {
      if (lblRev) lblRev.textContent = revInfo.label;
      if (descRev) descRev.textContent = revInfo.desc;
      if (chkRev) {
        chkRev.disabled = !revInfo.enabled;
        chkRev.checked = revInfo.enabled && !!sets.includeReviewSem1;
      }
    } else if (chkRev) {
      chkRev.checked = !!sets.includeReviewSem1;
    }
  }

  function renderParentProgressChips() {
    // 0) 🚀 오늘의 큰 버튼 과목 강조
    [['minseo', 'bg-[#ff85a2] text-white border-[#ff85a2] shadow-sm'], ['minsu', 'bg-neon-green text-[#023300] border-neon-green shadow-sm']].forEach(([child, onClass]) => {
      const main = getMainQuestSubject(child);
      document.querySelectorAll(`#${child}MainSubjectGroup button[data-main-subj]`).forEach(btn => {
        const on = btn.getAttribute('data-main-subj') === main;
        btn.className = `py-1.5 px-1 rounded-xl text-xs font-bold text-center border transition-all ${on ? onClass : 'bg-lab-bg/80 text-gray-400 border-lab-card-border hover:text-white'}`;
      });
    });

    renderChildProgressSection({
      child: 'minseo', cap: 'Minseo', defaultSem: '1-2',
      // 민서 설정값은 노션 단원명·정적 키 그대로라 정확히 일치할 때만 선택
      isSelected: (setting, unit) => toUnitList(setting).includes(unit),
      onCls: 'bg-[#ff85a2] text-white border-[#ff85a2] shadow-sm',
      offCls: 'bg-lab-card/80 text-gray-300 border-lab-card-border hover:border-pink-300',
      bundleSubjs: ['korean', 'english'],
      badges: [['Korean', 'korean'], ['Math', 'math'], ['English', 'english']],
      unitName: minseoUnitName
    });

    renderChildProgressSection({
      child: 'minsu', cap: 'Minsu', defaultSem: '5-2',
      isSelected: isUnitSelected,
      onCls: 'bg-neon-green text-[#023300] border-neon-green shadow-sm',
      offCls: 'bg-lab-card/80 text-gray-300 border-lab-card-border hover:border-neon-green/40',
      bundleSubjs: ['english', 'korean', 'science', 'society'],
      badges: [['Math', 'math'], ['English', 'english'], ['Korean', 'korean'], ['Science', 'science'], ['Society', 'society']],
      unitName: minsuUnitName
    });

    const minsuSets = currentParentSettings.minsu || DEFAULT_PARENT_SETTINGS.minsu;
    const chkMinsuJihye = document.getElementById('chkMinsuJihye');
    if (chkMinsuJihye) chkMinsuJihye.checked = !!minsuSets.includeJihye;
    ['minseo', 'minsu'].forEach(renderMathPicker);
  }

  // 9-0. 🧮 수학 학년 단원 골라 담기 (두 아이 공용, docs/quest_math_units_spec.md §4)
  // 목록은 노션 수학 탐구퀴즈 보관본(QuestMathUnits)에서 만든다. 고른 학년 탭은 화면 상태일 뿐 저장하지 않는다.
  const mathPicker = { items: null, status: 'loading', activeGrade: { minsu: null, minseo: null } };
  function mathUnitsOf(child) {
    const QMU = window.QuestMathUnits;
    if (!QMU) return [];
    if (!mathPicker.items) {
      const cached = QMU.readCache(localStorage);
      if (cached && cached.items) mathPicker.items = cached.items;
    }
    return QMU.unitsForChild(QMU.listUnits(mathPicker.items || []), child);
  }

  function renderMathPicker(child) {
    const QMU = window.QuestMathUnits, Chips = window.ParentUnitChips;
    const container = document.getElementById(child === 'minseo' ? 'parentMinseoMathUnits' : 'parentMinsuMathUnits');
    if (!QMU || !Chips || !Chips.renderMathUnitPicker || !container) return;
    const units = mathUnitsOf(child);
    const sets = currentParentSettings[child] || {};
    const selectedKeys = QMU.toKeys(sets.math);
    const grades = [...new Set(units.map(u => u.grade))];
    if (!grades.includes(mathPicker.activeGrade[child])) {
      const first = selectedKeys.map(k => QMU.parseKey(k).grade).find(g => grades.includes(g));
      mathPicker.activeGrade[child] = first || (grades.includes(sets.semester) ? sets.semester : grades[0]) || null;
    }
    const QUM = window.QuestUnitMastery;
    const masteryStatusMap = (QUM && typeof QUM.readSubject === 'function' && typeof QUM.buildStatusMap === 'function')
      ? QUM.buildStatusMap(
          units.map(u => u.key),
          QUM.readSubject(child, 'math'),
          { queue: typeof window.getAdaptiveQueue === 'function' ? window.getAdaptiveQueue(child, 'math') : [] }
        )
      : null;
    Chips.renderMathUnitPicker({
      child, container, units, selectedKeys, activeGrade: mathPicker.activeGrade[child], status: mathPicker.status, max: QMU.MAX_UNITS,
      masteryStatusMap,
      onToggle: key => toggleParentUnit(child, 'math', key, true),
      onGrade: grade => { mathPicker.activeGrade[child] = grade; playUiPop(); renderMathPicker(child); }
    });
  }

  // 진도판을 열 때 1회: 보관본으로 먼저 그리고 노션에서 새로 받아 다시 그린다 (실패하면 보관본 그대로)
  let mathUnitsRefreshed = false;
  function refreshMathUnitsOnce() {
    const QMU = window.QuestMathUnits;
    if (mathUnitsRefreshed || !QMU) return;
    mathUnitsRefreshed = true;
    mathPicker.status = 'loading';
    ['minseo', 'minsu'].forEach(renderMathPicker);
    QMU.loadItems({ force: true, budgetMs: 20000 }).then(res => {
      if (res && res.items) mathPicker.items = res.items;
      // 노션을 못 받아도 보관본이 있으면 그것으로 고르게 하고, 다음에 진도판을 열 때 다시 받는다
      if (!res || res.from !== 'notion') mathUnitsRefreshed = false;
      mathPicker.status = mathPicker.items && mathPicker.items.length ? 'ready' : 'error';
    }).catch(() => { mathUnitsRefreshed = false; mathPicker.status = mathPicker.items ? 'ready' : 'error'; })
      .then(() => renderParentProgressChips()); // 민서 학기 버튼도 수학 학기로 늘어난다
  }

  // 과목별 묶음 요약 줄: 선택 단원 수 · 어휘 합계 · 묶음 안내
  function renderBundleSummary(child, prefix, sets, subjects) {
    subjects.forEach(subj => {
      const container = document.getElementById(`${prefix}${subj.charAt(0).toUpperCase() + subj.slice(1)}Chips`);
      if (!container) return;
      let summary = document.getElementById(`${container.id}Summary`);
      if (!summary) {
        summary = document.createElement('p');
        summary.id = `${container.id}Summary`;
        summary.className = 'text-[11px] text-gray-400 mt-1.5 leading-snug';
        container.insertAdjacentElement('afterend', summary);
      }
      const list = toUnitList(sets[subj]);
      const words = list.reduce((sum, u) => sum + ((unitWordCounts[child] || {})[`${subj}::${u}`] || 0), 0);
      const hasBundleChips = [...combinableUnits].some(k => k.startsWith(`${child}::${subj}::`));
      const head = list.length > 1 ? `📚 ${list.length}개 단원 묶음` : '선택 1개 단원';
      const count = words ? ` · 어휘 ${words}개` : '';
      const hint = hasBundleChips ? ` · 노션 단원은 최대 ${MAX_BUNDLE_UNITS[child]}개까지 눌러서 묶을 수 있어요` : '';
      summary.textContent = head + count + hint;
    });
  }

  function bundleBadge(value, fallback) {
    const list = toUnitList(value);
    if (list.length <= 1) return fallback;
    const QMU = window.QuestMathUnits;
    const short = u => (QMU && QMU.isKey(u)) ? QMU.unitLabel(u) : u.replace(/^\[[^\]]*\]\s*/, '').split(' - ')[0];
    return `📚 ${list.length}개 묶음: ${list.map(short).join('·')}`;
  }

  // 9-1. 진도판을 열 때 노션 단원 목록을 1회 강제 최신화
  // 칩은 기기의 하루 VOCA 캐시에서만 만들어지므로, 오늘 노션에 새로 등록한 단원(예: 민서 3단원)은
  // 캐시를 새로 받기 전까지 보이지 않는다. 아이의 5분방 진입마다 받지 않도록 부모가 진도판을 열 때 한 번만 받는다.
  let notionUnitsRefreshed = false;
  function refreshNotionUnitsOnce() {
    if (notionUnitsRefreshed || typeof window.fetchVocaFromNotion !== 'function') return;
    notionUnitsRefreshed = true;
    const status = ['parentMinseoSettings', 'parentMinsuSettings'].map(id => {
      const box = document.getElementById(id);
      if (!box) return null;
      const el = document.createElement('p');
      el.className = 'parent-sync-status text-[11px] text-neon-cyan text-center';
      el.textContent = '🔄 노션에서 새로 등록한 단원을 불러오는 중이에요 (10초 안팎)';
      box.prepend(el);
      return el;
    }).filter(Boolean);
    const done = text => status.forEach(el => { el.textContent = text; setTimeout(() => el.remove(), 2500); });
    window.fetchVocaFromNotion({ filterByStudent: false, forceRefresh: true }).then(records => {
      if (!records || records.length === 0) return done('⚠️ 노션 단원을 불러오지 못해 저장된 목록을 보여 줘요');
      syncDynamicUnitChips();
      renderParentProgressChips();
      done('✅ 노션 최신 단원을 반영했어요');
    }).catch(e => {
      console.warn('[진도판 노션 단원 최신화]', e);
      done('⚠️ 노션 단원을 불러오지 못해 저장된 목록을 보여 줘요');
    });
  }

  // 10. 모달 열기/닫기/탭 전환
  function openParentProgressModal(initialTab = '') {
    playUiPop();
    const isCurrentMinseoLocal = (typeof window.isMinseo !== 'undefined') ? window.isMinseo : false;
    currentParentTab = initialTab || (isCurrentMinseoLocal ? 'minseo' : 'minsu');
    switchParentTab(currentParentTab);
    syncDynamicUnitChips();
    mathPicker.activeGrade = { minsu: null, minseo: null }; // 열 때마다 담은 단원(없으면 설정 학기) 탭부터
    renderParentProgressChips();
    refreshNotionUnitsOnce();
    refreshMathUnitsOnce();
    if (window.ParentGuidedToggle) window.ParentGuidedToggle.open(); // 🧭 아이별 안내 모드 스위치

    const modal = document.getElementById('parentProgressModal');
    if (modal) {
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }
  }

  function closeParentProgressModal(event) {
    if (event && event.target !== event.currentTarget) return;
    playUiPop();
    const modal = document.getElementById('parentProgressModal');
    if (modal) {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    }
  }

  function switchParentTab(tab = 'minseo') {
    currentParentTab = tab;
    playUiPop();

    const btnMinseo = document.getElementById('parentTabMinseo');
    const btnMinsu = document.getElementById('parentTabMinsu');
    const btnGuide = document.getElementById('parentTabGuide');
    const secMinseo = document.getElementById('parentMinseoSettings');
    const secMinsu = document.getElementById('parentMinsuSettings');
    const secGuide = document.getElementById('parentGuideSettings');
    const banner = document.getElementById('parentProgressBanner');
    const btnSave = document.getElementById('btnParentSaveSettings');
    const title = document.getElementById('parentModalTitle');

    const inactiveClass = 'flex-1 py-2 text-xs font-bold rounded-xl text-gray-400 hover:text-white transition-all flex items-center justify-center gap-1';
    if (btnMinseo) btnMinseo.className = inactiveClass;
    if (btnMinsu) btnMinsu.className = inactiveClass;
    if (btnGuide) btnGuide.className = inactiveClass;

    if (secMinseo) secMinseo.classList.add('hidden');
    if (secMinsu) secMinsu.classList.add('hidden');
    if (secGuide) secGuide.classList.add('hidden');

    const isCurrentMinseoLocal = (typeof window.isMinseo !== 'undefined') ? window.isMinseo : false;

    if (tab === 'minseo') {
      if (btnMinseo) btnMinseo.className = 'flex-1 py-2 text-xs font-bold rounded-xl bg-[#ff85a2] text-white shadow transition-all flex items-center justify-center gap-1 font-black';
      if (secMinseo) secMinseo.classList.remove('hidden');
      if (banner) banner.classList.remove('hidden');
      if (btnSave) {
        btnSave.classList.remove('hidden');
        btnSave.textContent = '💾 민서 설정 저장';
      }
      if (title) title.textContent = '부모 진도 관리판 (민서)';
    } else if (tab === 'minsu') {
      if (btnMinsu) btnMinsu.className = 'flex-1 py-2 text-xs font-bold rounded-xl bg-neon-cyan text-lab-bg shadow transition-all flex items-center justify-center gap-1 font-black';
      if (secMinsu) secMinsu.classList.remove('hidden');
      if (banner) banner.classList.remove('hidden');
      if (btnSave) {
        btnSave.classList.remove('hidden');
        btnSave.textContent = '💾 민수 설정 저장';
      }
      if (title) title.textContent = '부모 진도 관리판 (민수)';
    } else if (tab === 'guide') {
      if (btnGuide) btnGuide.className = 'flex-1 py-2 text-xs font-bold rounded-xl bg-amber-400 text-amber-950 shadow transition-all flex items-center justify-center gap-1 font-black';
      if (secGuide) secGuide.classList.remove('hidden');
      if (banner) banner.classList.add('hidden');
      if (btnSave) {
        btnSave.classList.remove('hidden');
        btnSave.textContent = '🎯 진도 설정하러 가기';
        btnSave.onclick = () => switchParentTab(isCurrentMinseoLocal ? 'minseo' : 'minsu');
      }
      if (title) title.textContent = '5분 퀘스트 원리·활용 가이드';
    }

    if (tab !== 'guide' && btnSave) {
      btnSave.onclick = saveParentProgressSettings;
    }

    syncDynamicUnitChips();
    renderParentProgressChips();
  }

  // 11. 클라우드 노션 동기화 (2026-11-28 묶음 G: 아이마다 자기 줄에 자기 몫만)
  // 예전에는 「지금 프로필 아이」 줄에 두 아이 몫을 통째로 써서, 민서 프로필에서 고친 민수 진도가 민수 줄에 닿지 않았다.
  // 이제는 이번에 바뀐 아이(아무도 안 바뀌었으면 지금 프로필 아이)를 각자 자기 줄에 `questSettings: { 그 아이 키: 값 }`으로 쓴다.
  const CHILD_NAMES = { minsu: '민수', minseo: '민서' };
  const cloneSettings = v => JSON.parse(JSON.stringify(v || {}));
  // 마지막으로 노션과 맞춘 값 (화면을 연 때 값 → 저장에 성공할 때마다 갱신). 바뀐 과목을 가려내는 기준
  const lastSynced = {
    minsu: cloneSettings(currentParentSettings.minsu),
    minseo: cloneSettings(currentParentSettings.minseo)
  };

  // 이 기기에서 바뀐 칸만 { 칸: 새 값 }
  function changedFields(childKey) {
    const now = currentParentSettings[childKey] || {};
    const before = lastSynced[childKey] || {};
    const out = {};
    Object.keys(now).forEach(k => {
      if (JSON.stringify(now[k]) !== JSON.stringify(before[k])) out[k] = cloneSettings({ v: now[k] }).v;
    });
    return out;
  }

  // 캐시에 쓸 만한 설정이 있는지 (없으면 노션을 먼저 읽어 다른 칸이 지워지지 않게)
  function hasUsableSettings(obj) {
    return Object.keys(obj).some(k => k !== 'updatedAt' && k !== 'quizFlow');
  }

  // value: 저장 시점에 떠 둔 그 아이 진도, changes: 이 기기에서 바뀐 칸
  async function syncChildQuestSettings(childKey, isOwnProfile, value, changes) {
    const childName = CHILD_NAMES[childKey];
    const proxyUrl = "https://minmin-notion.awslike6.workers.dev";
    const invDbId = "374a27115b688042bb61e6a102242e12";
    try {
      let pageId = localStorage.getItem(`MINMIN_INVENTORY_PAGE_ID_${childName}`);
      if (!pageId) {
        const qRes = await fetch(`${proxyUrl}/v1/databases/${invDbId}/query`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ filter: { property: "이름", title: { equals: childName } } })
        });
        if (qRes.ok) {
          const qData = await qRes.json();
          if (qData.results && qData.results.length > 0) {
            pageId = qData.results[0].id;
            localStorage.setItem(`MINMIN_INVENTORY_PAGE_ID_${childName}`, pageId);
          }
        }
      }
      if (!pageId) return false;

      if (typeof saveLearningSettingsPatch !== 'function') {
        console.warn('⚠️ [학습설정 저장 중단] 공용 함수(saveLearningSettingsPatch)가 로드되지 않았습니다 (로컬만 저장됨).');
        return false;
      }

      // 다른 아이 줄은 이 기기 캐시가 낡았을 수 있어 늘 노션을 새로 읽는다. 내 줄도 캐시가 비었으면 읽는다.
      let nextValue = value;
      const result = await saveLearningSettingsPatch({
        childName,
        pageId,
        proxyUrl,
        ownKey: 'questSettings',
        forceRemoteRead: !isOwnProfile,
        requirePropArray: true,
        cacheTiming: 'after',
        logTag: '5분 퀘스트 진도',
        merge: (currentCloud, { readFromRemote }) => {
          nextValue = value;
          if (readFromRemote) {
            // 노션에 그 아이 진도가 있으면 그 위에 이 기기에서 바꾼 과목만 얹는다 (안 고친 과목을 이 기기의 기본값·옛 값으로 되돌리지 않게)
            const remote = currentCloud.questSettings && currentCloud.questSettings[childKey];
            if (remote && typeof remote === 'object' && !Array.isArray(remote)) nextValue = { ...remote, ...changes };
          }
          currentCloud.questSettings = { [childKey]: nextValue };
          return currentCloud;
        }
      });

      if (!result.ok) return false;

      // 노션에 들어간 뒤에만 화면 값을 맞춘다 (실패하면 다음 저장 때 다시 보낼 수 있게)
      currentParentSettings[childKey] = cloneSettings(nextValue);
      lastSynced[childKey] = cloneSettings(nextValue);
      try { localStorage.setItem('MINMIN_QUEST_SETTINGS', JSON.stringify(currentParentSettings)); } catch (e) {}
      console.log(`☁️ [5분 퀘스트 진도 노션 저장 성공] ${childName}:`, nextValue);
      return true;
    } catch (err) {
      console.warn("⚠️ [5분 퀘스트 진도 노션 저장 통신 에러]:", err);
    }
    return false;
  }

  // 바뀐 아이만 (안 고친 아이 값을 이 기기의 낡은 값으로 되돌리지 않게). 아무것도 안 바뀌었으면 지금 프로필 아이만.
  async function syncParentProgressToCloud() {
    const isCurrentMinseoLocal = (typeof window.isMinseo !== 'undefined') ? window.isMinseo : false;
    const ownKey = isCurrentMinseoLocal ? 'minseo' : 'minsu';
    const jobs = ['minsu', 'minseo']
      .map(k => ({ childKey: k, changes: changedFields(k), value: cloneSettings(currentParentSettings[k]) }))
      .filter(j => Object.keys(j.changes).length > 0);
    if (jobs.length === 0) jobs.push({ childKey: ownKey, changes: {}, value: cloneSettings(currentParentSettings[ownKey]) });
    jobs.sort((a, b) => (a.childKey === ownKey ? -1 : 0) - (b.childKey === ownKey ? -1 : 0));
    for (const j of jobs) {
      await syncChildQuestSettings(j.childKey, j.childKey === ownKey, j.value, j.changes);
    }
  }

  // 12. 설정 저장
  function saveParentProgressSettings() {
    try {
      localStorage.setItem('MINMIN_QUEST_SETTINGS', JSON.stringify(currentParentSettings));
      // 이 기기에서 바꾼 아이만 저장 시각을 남긴다: 노션에 못 올라가도 이 기기 퀘스트는 방금 고른 단원을 쓴다 (quest_engine.js 합치기 규칙)
      const ownKey = ((typeof window.isMinseo !== 'undefined') ? window.isMinseo : false) ? 'minseo' : 'minsu';
      let touched = ['minsu', 'minseo'].filter(k => Object.keys(changedFields(k)).length > 0);
      if (touched.length === 0) touched = [ownKey];
      let savedAll = null;
      try { savedAll = JSON.parse(localStorage.getItem('MINMIN_QUEST_SETTINGS_SAVED_AT') || 'null'); } catch (e) {}
      if (!savedAll || typeof savedAll !== 'object' || Array.isArray(savedAll)) savedAll = {};
      const now = new Date().toISOString();
      touched.forEach(k => { savedAll[k] = now; });
      localStorage.setItem('MINMIN_QUEST_SETTINGS_SAVED_AT', JSON.stringify(savedAll));
    } catch (e) {}
    if (typeof pokeSound === 'function') pokeSound('launch');
    if (typeof triggerHaptic === 'function') triggerHaptic([40, 80, 40]);
    updateMainQuestSubText();
    closeParentProgressModal();
    // 안내 모드는 진도 다음 차례로 (같은 노션 줄이라 겹쳐 쓰지 않게). 결과는 스위치 쪽이 따로 알린다
    const guidedJobs = window.ParentGuidedToggle ? window.ParentGuidedToggle.take() : [];
    syncParentProgressToCloud().catch(e => console.warn('[진도판] 진도 저장 실패:', e))
      .then(() => guidedJobs.length && window.ParentGuidedToggle.save(guidedJobs));
    alert('🎉 부모 진도 설정이 저장되었습니다!\n다음 퀘스트부터 반영됩니다. (영어·국어·과학·사회는 3·3·3 마스터리, 수학은 4+1) ✨'
      + (guidedJobs.length ? '\n\n안내 모드는 지금 저장하는 중이에요. 다음 알림이 뜰 때까지 이 화면을 닫지 마세요.' : ''));
  }

  // 13. 메인 젤리 버튼 서브텍스트 갱신: 오늘의 큰 버튼 과목 + 그 과목에 저장된 단원 이름
  function updateMainQuestSubText() {
    const qSub = document.getElementById('mainQuestSub');
    const rec = document.getElementById('modalRecommend');
    const child = ((typeof window.isMinseo !== 'undefined') ? window.isMinseo : false) ? 'minseo' : 'minsu';
    const sets = currentParentSettings[child] || DEFAULT_PARENT_SETTINGS[child];
    const subj = getMainQuestSubject(child);
    const [icon, subjKo] = SUBJECT_INFO[subj];
    const unit = sets[subj];
    const name = Array.isArray(unit) && unit.length > 1 ? `📚 ${unit.length}개 단원 묶음` : unitDisplayName(child, subj, Array.isArray(unit) ? unit[0] : unit);
    if (qSub) qSub.textContent = `${icon} ${subjKo} · ${name}`;
    if (rec) rec.textContent = `💡 오늘의 큰 버튼: ${icon} ${subjKo} · ${name}`;
  }

  // 전역 인터페이스 노출
  window.UNIT_META_MAP = UNIT_META_MAP;
  window.DEFAULT_PARENT_SETTINGS = DEFAULT_PARENT_SETTINGS;
  window.getUnitNumber = getUnitNumber;
  window.isSameUnit = isSameUnit;
  window.currentParentSettings = currentParentSettings;
  window.setParentSemester = setParentSemester;
  window.toggleReviewOption = toggleReviewOption;
  window.setParentUnit = setParentUnit;
  window.toggleParentUnit = toggleParentUnit;
  window.syncDynamicUnitChips = syncDynamicUnitChips;
  window.renderParentProgressChips = renderParentProgressChips;
  window.openParentProgressModal = openParentProgressModal;
  window.closeParentProgressModal = closeParentProgressModal;
  window.switchParentTab = switchParentTab;
  window.saveParentProgressSettings = saveParentProgressSettings;
  window.updateMainQuestSubText = updateMainQuestSubText;
  window.getMainQuestSubject = getMainQuestSubject;
  window.setMainSubject = setMainSubject;

  // DOMContentLoaded 시 자동 동기화 1회 실행
  document.addEventListener('DOMContentLoaded', () => {
    syncDynamicUnitChips();
    updateMainQuestSubText();
  });

})(window);
