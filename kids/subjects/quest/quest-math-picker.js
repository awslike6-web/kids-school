// 🧮 5분 퀘스트 수학 단원 고르기 2단계 — 아이 직접 선택 바텀시트 (QuestMathPicker)
// docs/quest_math_units_spec.md §1 (2단계: 📌 지금 진도 · 🧺 골라 담기 · 🎲 두루 복습)
// - 아이가 골라 담은 선택은 이 기기 임시 저장(MINMIN_MATH_KID_PICK_V1)에만 보관하고
//   부모 진도 설정(MINMIN_QUEST_SETTINGS / 노션 학습설정)은 절대 덮어쓰지 않는다.
// - 단원 칩 그리기는 ParentUnitChips.renderMathUnitPicker를 그대로 재사용한다.
(function (root) {
  'use strict';

  const KID_PICK_KEY = 'MINMIN_MATH_KID_PICK_V1';
  const STATIC_LABELS = {
    division: '두 자릿수 나눗셈 (기초 필수)',
    fraction: '5-2 분수의 곱셈'
  };

  // 저장된 학기가 없을 때의 학기: quest_engine.js 기본값 한 벌
  const defaultSemester = () => (root.QUEST_DEFAULT_SETTINGS ? root.QUEST_DEFAULT_SETTINGS.minsu.semester : '5-2');

  let overlayEl = null;
  let state = {
    units: [],
    selectedKeys: [],
    activeGrade: '',
    status: 'idle',
    pickOpen: false,
    parentUnit: '',
    semester: '',
    onLaunch: null
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function readKidPick() {
    try {
      const raw = root.localStorage.getItem(KID_PICK_KEY);
      if (!raw) return [];
      const arr = JSON.parse(raw);
      if (!Array.isArray(arr)) return [];
      const qmu = root.QuestMathUnits;
      return qmu ? qmu.toKeys(arr).slice(0, qmu.MAX_UNITS || 6) : arr;
    } catch (e) {
      return [];
    }
  }

  function saveKidPick(keys) {
    try {
      root.localStorage.setItem(KID_PICK_KEY, JSON.stringify(keys));
    } catch (e) {}
  }

  function describeParentUnit(rawUnit) {
    const qmu = root.QuestMathUnits;
    const keys = qmu ? qmu.toKeys(rawUnit) : [];
    if (keys.length === 1) return qmu.unitLabel(keys[0]);
    if (keys.length > 1) return `${qmu.unitLabel(keys[0])} 외 ${keys.length - 1}개 단원`;
    const first = Array.isArray(rawUnit) ? rawUnit[0] : String(rawUnit || '').split('|')[0];
    if (first && STATIC_LABELS[first]) return STATIC_LABELS[first];
    return '오늘의 추천 진도';
  }

  function playPop() {
    if (typeof root.pokeSound === 'function') root.pokeSound('pop');
  }

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    const wrap = el('div', 'fixed inset-0 bg-black/75 backdrop-blur-sm z-50 hidden items-end justify-center');
    wrap.id = 'mathKidPickerOverlay';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-labelledby', 'mathKidPickerTitle');
    wrap.addEventListener('click', (ev) => {
      if (ev.target === wrap) close();
    });

    const sheet = el('div', 'bg-lab-card border-t-2 border-neon-green/60 w-full max-w-md rounded-t-3xl p-4 pb-5 shadow-2xl animate-sheet-up max-h-[88dvh] flex flex-col gap-3');
    sheet.addEventListener('click', (ev) => ev.stopPropagation());

    // 핸들바
    sheet.appendChild(el('div', 'w-12 h-1 bg-gray-600 rounded-full mx-auto shrink-0'));

    // 헤더
    const header = el('div', 'flex items-center justify-between shrink-0');
    const title = el('h3', 'text-base font-bold text-white flex items-center gap-1.5', '🧮 수학 5분 퀘스트 고르기');
    title.id = 'mathKidPickerTitle';
    const closeBtn = el('button', 'text-gray-400 hover:text-white p-1 rounded-lg', '✕');
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '닫기');
    closeBtn.addEventListener('click', close);
    header.append(title, closeBtn);
    sheet.appendChild(header);

    // 스크롤 본문
    const body = el('div', 'overflow-y-auto space-y-2.5 pr-0.5 min-h-0 flex-1');
    body.id = 'mathKidPickerBody';

    // 1) 📌 지금 진도 (기본 강조 원터치)
    const btnParent = el('button', 'jelly-btn w-full bg-neon-green hover:bg-[#45ff22] text-[#023300] py-3.5 px-4 rounded-2xl text-left shadow-[0_5px_0_0_#045300] active:translate-y-1 transition-all border-2 border-[#55ff35] flex items-center justify-between gap-2');
    btnParent.id = 'mathPickParentBtn';
    btnParent.type = 'button';
    const pLeft = el('div', 'min-w-0');
    pLeft.appendChild(el('div', 'text-base font-black tracking-wide', '📌 지금 진도 바로 출격!'));
    const pSub = el('div', 'text-xs font-bold text-[#034400]/85 truncate mt-0.5', '');
    pSub.id = 'mathPickParentSub';
    pLeft.appendChild(pSub);
    btnParent.append(pLeft, el('span', 'text-xl shrink-0', '🚀'));
    btnParent.addEventListener('click', () => triggerLaunch({ mode: 'parent' }));
    body.appendChild(btnParent);

    // 2) 2열 보조 모드: 🎲 두루 복습 · 🧺 골라 담기
    const row = el('div', 'grid grid-cols-2 gap-2');

    const btnReview = el('button', 'jelly-btn bg-lab-bg/95 border-2 border-neon-cyan/50 hover:border-neon-cyan p-3 rounded-2xl text-left text-white shadow-md active:translate-y-1 transition-all flex flex-col gap-1');
    btnReview.id = 'mathPickReviewBtn';
    btnReview.type = 'button';
    btnReview.appendChild(el('div', 'text-sm font-black text-neon-cyan', '🎲 두루 복습'));
    const rSub = el('div', 'text-[11px] text-gray-300 leading-snug', '배운 단원 골고루 5문제');
    rSub.id = 'mathPickReviewSub';
    btnReview.appendChild(rSub);
    btnReview.addEventListener('click', () => triggerLaunch({ mode: 'review', maxGrade: state.semester }));

    const btnTogglePick = el('button', 'jelly-btn bg-lab-bg/95 border-2 border-amber-400/50 hover:border-amber-400 p-3 rounded-2xl text-left text-white shadow-md active:translate-y-1 transition-all flex flex-col gap-1');
    btnTogglePick.id = 'mathPickCustomToggleBtn';
    btnTogglePick.type = 'button';
    btnTogglePick.setAttribute('aria-expanded', 'false');
    btnTogglePick.appendChild(el('div', 'text-sm font-black text-amber-300', '🧺 골라 담기'));
    btnTogglePick.appendChild(el('div', 'text-[11px] text-gray-300 leading-snug', '풀고 싶은 단원 직접 고르기'));
    btnTogglePick.addEventListener('click', () => {
      playPop();
      state.pickOpen = !state.pickOpen;
      renderPickerArea();
    });

    row.append(btnReview, btnTogglePick);
    body.appendChild(row);

    // 3) 🧺 골라 담기 펼침 영역
    const pickPanel = el('div', 'hidden bg-lab-bg/90 border border-amber-400/40 rounded-2xl p-3 space-y-2.5');
    pickPanel.id = 'mathKidCustomPanel';

    const chipsBox = el('div', 'space-y-2');
    chipsBox.id = 'mathKidChipsMount';
    pickPanel.appendChild(chipsBox);

    const launchPickBtn = el('button', 'jelly-btn w-full py-3 px-4 rounded-xl font-black text-sm transition-all border', '');
    launchPickBtn.id = 'mathKidLaunchPickBtn';
    launchPickBtn.type = 'button';
    launchPickBtn.addEventListener('click', () => {
      if (!state.selectedKeys.length) return;
      saveKidPick(state.selectedKeys);
      triggerLaunch({ mode: 'pick', unit: state.selectedKeys.join('|') });
    });
    pickPanel.appendChild(launchPickBtn);
    body.appendChild(pickPanel);

    sheet.appendChild(body);
    wrap.appendChild(sheet);
    root.document.body.appendChild(wrap);
    overlayEl = wrap;
    return wrap;
  }

  function getMathStatusMap(units) {
    const mod = root.QuestUnitMastery;
    if (!mod || typeof mod.readSubject !== 'function' || typeof mod.buildStatusMap !== 'function') return null;
    const keys = (Array.isArray(units) ? units : []).map(u => u && u.key).filter(Boolean);
    const mastery = mod.readSubject('minsu', 'math');
    const queue = typeof root.getAdaptiveQueue === 'function' ? root.getAdaptiveQueue('minsu', 'math') : [];
    return mod.buildStatusMap(keys, mastery, { queue });
  }

  function renderHeaderCards() {
    const pSub = root.document.getElementById('mathPickParentSub');
    if (pSub) pSub.textContent = describeParentUnit(state.parentUnit);

    const rSub = root.document.getElementById('mathPickReviewSub');
    if (rSub) {
      const sem = /^\d-\d$/.test(state.semester) ? state.semester : '';
      const scopedUnits = sem ? state.units.filter(u => u && u.grade <= sem) : state.units;
      const statusMap = getMathStatusMap(scopedUnits);
      const weakCount = statusMap ? scopedUnits.filter(u => statusMap[u.key] === 'weak').length : 0;
      if (weakCount > 0) {
        rSub.textContent = sem ? `💪 다시 볼 단원 ${weakCount}개 우선 · 2-1~${sem}` : `💪 다시 볼 단원 ${weakCount}개 우선 복습`;
      } else {
        rSub.textContent = sem ? `2-1~${sem} 골고루 5문제` : '전체 단원 골고루 5문제';
      }
    }
  }

  function renderPickerArea() {
    const toggleBtn = root.document.getElementById('mathPickCustomToggleBtn');
    const panel = root.document.getElementById('mathKidCustomPanel');
    const mount = root.document.getElementById('mathKidChipsMount');
    const launchBtn = root.document.getElementById('mathKidLaunchPickBtn');
    if (!panel || !mount || !launchBtn) return;

    if (toggleBtn) {
      toggleBtn.setAttribute('aria-expanded', state.pickOpen ? 'true' : 'false');
      toggleBtn.classList.toggle('border-amber-300', state.pickOpen);
      toggleBtn.classList.toggle('bg-amber-400/15', state.pickOpen);
    }
    panel.classList.toggle('hidden', !state.pickOpen);
    if (!state.pickOpen) return;

    const max = (root.QuestMathUnits && root.QuestMathUnits.MAX_UNITS) || 6;
    if (root.ParentUnitChips && typeof root.ParentUnitChips.renderMathUnitPicker === 'function') {
      root.ParentUnitChips.renderMathUnitPicker({
        container: mount,
        units: state.units,
        selectedKeys: state.selectedKeys,
        activeGrade: state.activeGrade,
        max,
        status: state.status,
        masteryStatusMap: getMathStatusMap(state.units),
        onGrade: (grade) => {
          playPop();
          state.activeGrade = grade;
          renderPickerArea();
        },
        onToggle: (key) => {
          playPop();
          const idx = state.selectedKeys.indexOf(key);
          if (idx >= 0) {
            state.selectedKeys.splice(idx, 1);
          } else {
            if (state.selectedKeys.length >= max) {
              root.alert(`최대 ${max}개 단원까지 담을 수 있어요!`);
              return;
            }
            state.selectedKeys.push(key);
          }
          saveKidPick(state.selectedKeys);
          renderPickerArea();
        }
      });
    }

    const n = state.selectedKeys.length;
    if (n > 0) {
      launchBtn.disabled = false;
      launchBtn.textContent = `🚀 고른 단원 ${n}개로 출격!`;
      launchBtn.className = 'jelly-btn w-full py-3 px-4 rounded-xl font-black text-sm transition-all border bg-amber-400 hover:bg-amber-300 text-[#2b1700] border-amber-200 shadow-[0_4px_0_0_#92400e]';
    } else {
      launchBtn.disabled = true;
      launchBtn.textContent = '위에서 풀고 싶은 단원을 1개 이상 눌러줘!';
      launchBtn.className = 'w-full py-3 px-4 rounded-xl font-bold text-xs border bg-lab-card/60 text-gray-400 border-lab-card-border cursor-not-allowed';
    }
  }

  function pickDefaultGrade(units) {
    const qmu = root.QuestMathUnits;
    const grades = [...new Set(units.map(u => u.grade))];
    if (!grades.length) return '';
    if (state.selectedKeys.length && qmu) {
      const p = qmu.parseKey(state.selectedKeys[0]);
      if (p && grades.includes(p.grade)) return p.grade;
    }
    if (grades.includes(state.semester)) return state.semester;
    return grades[0];
  }

  function pruneSelectedKeys() {
    if (!state.units.length || !state.selectedKeys.length) return;
    const validSet = new Set(state.units.map(u => u.key));
    const filtered = state.selectedKeys.filter(k => validSet.has(k));
    if (filtered.length !== state.selectedKeys.length) {
      state.selectedKeys = filtered;
      saveKidPick(filtered);
    }
  }

  async function loadUnitsAsync() {
    const qmu = root.QuestMathUnits;
    if (!qmu || typeof qmu.loadItems !== 'function') return;

    // 1) 보관본이 있으면 즉시 표시
    const cached = typeof qmu.readCache === 'function' ? qmu.readCache() : null;
    if (cached && Array.isArray(cached.items) && cached.items.length > 0) {
      state.units = qmu.unitsForChild(qmu.listUnits(cached.items), 'minsu');
      pruneSelectedKeys();
      if (!state.activeGrade) state.activeGrade = pickDefaultGrade(state.units);
      state.status = 'ready';
      renderHeaderCards();
      renderPickerArea();
    } else {
      state.status = 'loading';
      renderPickerArea();
    }

    // 2) 오늘 보관본이 아니거나 없으면 최신화
    try {
      const res = await qmu.loadItems({ force: false, budgetMs: 8000 });
      if (res && Array.isArray(res.items) && res.items.length > 0) {
        state.units = qmu.unitsForChild(qmu.listUnits(res.items), 'minsu');
        pruneSelectedKeys();
        if (!state.activeGrade) state.activeGrade = pickDefaultGrade(state.units);
        state.status = 'ready';
      } else if (!state.units.length) {
        state.status = 'error';
      }
    } catch (e) {
      if (!state.units.length) state.status = 'error';
    }
    renderHeaderCards();
    renderPickerArea();
  }

  function triggerLaunch(payload) {
    const cb = state.onLaunch;
    close();
    if (typeof cb === 'function') cb(payload);
  }

  function open(opts) {
    const o = opts || {};
    ensureOverlay();
    state.parentUnit = o.parentUnit || '';
    state.semester = (typeof o.semester === 'string' && /^\d-\d$/.test(o.semester)) ? o.semester : defaultSemester();
    state.onLaunch = typeof o.onLaunch === 'function' ? o.onLaunch : null;
    state.pickOpen = Boolean(o.expandPick);

    // 아이 임시 선택 복원(비어 있으면 부모 설정의 열쇠를 초기값으로 복사, 부모 설정 자체는 건드리지 않음)
    const kidSaved = readKidPick();
    const qmu = root.QuestMathUnits;
    state.selectedKeys = kidSaved.length
      ? kidSaved
      : (qmu ? qmu.toKeys(state.parentUnit).slice(0, qmu.MAX_UNITS || 6) : []);
    state.activeGrade = state.units.length ? pickDefaultGrade(state.units) : '';

    renderHeaderCards();
    renderPickerArea();
    overlayEl.classList.remove('hidden');
    overlayEl.classList.add('flex');
    playPop();
    loadUnitsAsync();
    if (root.QuestUnitMastery && typeof root.QuestUnitMastery.pushChanges === 'function') {
      root.QuestUnitMastery.pushChanges('minsu').catch(() => {});
    }
  }

  function close() {
    if (!overlayEl) return;
    overlayEl.classList.add('hidden');
    overlayEl.classList.remove('flex');
  }

  function buildLaunchUrl(subj, currentChild, rawUnit, override) {
    const isReview = Boolean(override && override.mode === 'review');
    const pickedUnit = override && override.mode === 'pick' ? override.unit : '';
    const chosenUnit = isReview ? '' : (pickedUnit || (Array.isArray(rawUnit) ? rawUnit.join('|') : rawUnit));
    const unitParam = chosenUnit ? `&unit=${encodeURIComponent(chosenUnit)}` : '';
    const maxParam = isReview && override.maxGrade && /^\d-\d$/.test(override.maxGrade)
      ? `&maxGrade=${encodeURIComponent(override.maxGrade)}` : '';
    const modeParam = isReview ? `&mathMode=review${maxParam}` : '';
    return `quest_runner.html?subject=${encodeURIComponent(subj)}&user=${encodeURIComponent(currentChild)}${unitParam}${modeParam}`;
  }

  function interceptSubject(isMinseo, subj, parentSettings, onLaunch) {
    if (isMinseo || subj !== 'math') return false;
    const minsu = (parentSettings && parentSettings.minsu) || {};
    open({ parentUnit: minsu.math || '', semester: minsu.semester || defaultSemester(), onLaunch });
    return true;
  }

  root.QuestMathPicker = {
    KID_PICK_KEY,
    open,
    close,
    describeParentUnit,
    buildLaunchUrl,
    interceptSubject
  };
})(typeof window !== 'undefined' ? window : globalThis);
