/**
 * ==============================================================================
 * 🧩 부모 진도 관리판 단원 칩 빌더 (parent_unit_chips.js · window.ParentUnitChips)
 * ------------------------------------------------------------------------------
 * - 노션 VOCA 캐시(localStorage `*_VOCA_CACHE_*`)에서 학생별·과목별 실제 단원을 찾아 칩으로 그린다.
 * - 학생 구분: `학생`이 비었거나 본인·`공통`인 항목만 그 학생 칩에 넣는다 (민서 단원이 민수 판에 새지 않게).
 * - 받아쓰기 회차(과목 `받아쓰기` 포함)도 칩으로 낸다 (정상 뜻풀이가 있으면 3·3·3 출제, 라벨 `📝 받아쓰기 N회`).
 * - 민수: 영어·국어·과학·사회는 노션 단원 칩만 (라벨 = 노션 단원명, ⭐ = 그 단원에 `시험범위` 체크 항목이 있음).
 *   노션 캐시가 비었을 때만 기본 뼈대 칩(BASE_UNITS)을 비상용으로 그린다. 수학은 정적 문제은행 칩.
 * - 민서: 노션 단원 칩을 앞에, 정적 문제은행 칩(phonics 등)을 뒤에 둔다.
 * - 수학 학년 단원 골라 담기(두 아이)(renderMathUnitPicker)도 여기서 그린다 (노션 수학 탐구퀴즈, docs/quest_math_units_spec.md).
 * - 선택·저장·묶음 규칙은 parent_progress_controller.js가 맡고, 여기서는 칩 DOM과 학기 탭 순수 함수를 맡는다.
 * ==============================================================================
 */

(function(window) {
  'use strict';

  const CHILD_NAME = { minsu: '민수', minseo: '민서' };
  const SUBJECT_KEYS = [['영어', 'english'], ['과학', 'science'], ['사회', 'society'], ['국어', 'korean'], ['수학', 'math']];
  const CHIP_CLASS = 'parent-chip py-1.5 px-2 rounded-xl text-xs font-bold text-center border transition-all';
  const SEM_RE = /^[1-6]-[12]$/;
  const cleanStr = v => String(v == null ? '' : v).trim();

  // 기본 교과 뼈대 칩: 민서·수학은 정적 문제은행(quest_data_*.js)과 짝, 민수 노션 과목은 노션 캐시가 빌 때만 쓰는 비상용
  const BASE_UNITS = {
    minseo: {
      korean: [
        { unit: 'dictation', label: '받아쓰기 100 (기본 문제)', sem: '1-2' },
        { unit: 'voca', label: '그림 낱말 탐험 (기본 문제)', sem: '1-1,basic' }
      ],
      math: [
        { unit: '100num', label: '100까지 수 ⭐', sem: '1-2,basic' },
        { unit: 'addsub', label: '한자리 덧뺄셈', sem: '1-2' },
        { unit: 'shapes', label: '여러가지 모양', sem: '1-1' }
      ],
      english: [
        { unit: 'phonics', label: '파닉스 첫단어 (기본 문제)', sem: 'basic,1-2' },
        { unit: 'greetings', label: '기초 인사말 (기본 문제)', sem: '1-2,basic' },
        { unit: 'abc', label: '알파벳 소리 (기본 문제)', sem: '1-1,basic' }
      ]
    },
    minsu: {
      science: [
        { unit: '1', label: '1단원 혼합물의 분리', sem: '5-2' },
        { unit: '2', label: '2단원 상태변화·지시약', sem: '5-2' },
        { unit: '3', label: '3단원 열과 우리 생활 (열의 이동) ⭐', sem: '5-2' }
      ],
      math: [
        { unit: 'division', label: '두 자릿수 나눗셈 ⭐', sem: '5-2' },
        { unit: 'fraction', label: '5-2 분수의 곱셈', sem: '5-2' }
      ],
      english: [
        { unit: 'L9', label: '9단원 집·방 묘사 ⭐', sem: '5-2' },
        { unit: 'L8', label: '8단원 외모 묘사', sem: '5-2' },
        { unit: 'L7', label: '7단원 길찾기', sem: '5-2' }
      ],
      korean: [
        { unit: '1', label: '1단원 어휘·속담 ⭐', sem: '5-2' },
        { unit: '2', label: '2단원 문맥·독해', sem: '5-2' }
      ],
      society: [
        { unit: '1', label: '1단원 조선 건국·한양 ⭐', sem: '5-2' },
        { unit: '2', label: '2단원 문화발전·이순신', sem: '5-2' },
        { unit: '3', label: '3단원 유교문화·민족의 시련', sem: '5-2' }
      ]
    }
  };

  // 칩 라벨 기억 (배지·메인 버튼 안내 문구에서 재사용)
  const labelBook = { minsu: {}, minseo: {} };

  function leadingNumber(unitStr) {
    const match = String(unitStr || '').trim().match(/^L?(\d+)/i);
    return match ? match[1] : '';
  }

  function subjectKeyOf(subjectKo) {
    const s = String(subjectKo).trim();
    const hit = SUBJECT_KEYS.find(([ko]) => s.includes(ko));
    return hit ? hit[1] : '';
  }

  // 학년 칸 원소만으로 칩 분류(data-sem) 산출 (단원명·어휘유형 해석 없음)
  function semTypeOf(child, r) {
    const rec = r || {};
    const gList = (Array.isArray(rec.grades) ? rec.grades : [rec.grade])
      .map(cleanStr).filter(g => g && g !== '공통');
    const out = [];
    const add = v => { if (v && !out.includes(v)) out.push(v); };
    gList.forEach(g => {
      if (SEM_RE.test(g)) add(g);
      else if (g === '지혜' || g === '지혜반') add('jihye');
      else if (g === '기초') { add('basic'); if (child === 'minseo') add('*'); } // 상시 노출은 아이2 판에서만
    });
    return out.join(',');
  }

  // 칩 보임 판정
  function isChipVisible(dataSem, sem) {
    const s = cleanStr(sem);
    if (s === 'all') return true;
    const list = cleanStr(dataSem).split(',').map(x => x.trim()).filter(Boolean);
    if (list.length === 0) return true;
    return list.includes(s) || list.includes('*');
  }

  // 아이 몫 학년(data-sem-own) 배열로 학기 버튼 목록 생성
  function semesterTabs(child, ownLists, current) {
    const cur = cleanStr(current);
    const tokens = new Set();
    (Array.isArray(ownLists) ? ownLists : []).forEach(raw => {
      cleanStr(raw).split(',').map(x => x.trim()).filter(Boolean).forEach(t => tokens.add(t));
    });
    const semSet = new Set();
    tokens.forEach(t => { if (SEM_RE.test(t)) semSet.add(t); });
    if (SEM_RE.test(cur)) semSet.add(cur);

    const tabs = [...semSet].sort().map(sem => ({ sem, label: sem }));
    if (child === 'minsu' && (tokens.has('jihye') || cur === 'jihye')) {
      tabs.push({ sem: 'jihye', label: '지혜반' });
    } else if (child === 'minseo' && (tokens.has('basic') || cur === 'basic')) {
      tabs.push({ sem: 'basic', label: '기초' });
    }
    tabs.push({ sem: 'all', label: '전체' });
    return tabs;
  }

  // 실제 화면 적용 학기 (버튼 목록에 없으면 'all')
  function effectiveSemester(tabs, current) {
    const cur = cleanStr(current);
    return Array.isArray(tabs) && tabs.some(t => t && t.sem === cur) ? cur : 'all';
  }

  // 직전 학기 (엔진 단일 함수에 위임)
  function prevSemester(sem) {
    return typeof window.prevQuestSemester === 'function' ? window.prevQuestSemester(sem) : null;
  }

  // 학기 설명 줄
  function semesterDesc(sem) {
    const s = cleanStr(sem);
    if (SEM_RE.test(s)) return `${s}학기 집중`;
    if (s === 'jihye') return '지혜반 집중';
    if (s === 'basic') return '기초·파닉스 집중';
    if (s === 'all') return '전체 단원 펼침';
    return s;
  }

  // 복습 스위치 문구 및 활성 여부
  function reviewSwitchText(child, sem) {
    const prev = prevSemester(sem);
    if (!prev) {
      return {
        enabled: false,
        label: '직전 학기 복습 없음',
        desc: '5-2처럼 2학기나 6-1처럼 새 학년 학기를 고르면 켤 수 있어요.'
      };
    }
    const label = child === 'minseo'
      ? `직전 학기(${prev}) 낱말 복습 함께 섞기`
      : `직전 학기(${prev}) 복습 단어 함께 섞기`;
    return {
      enabled: true,
      label,
      desc: `4번 오답/복습 문제에 ${prev}학기 어휘를 함께 불러옵니다.`
    };
  }

  // 학기 버튼 그리기
  function renderSemesterTabs(o) {
    if (!o || !o.container) return;
    const { container, child, current, onPick } = o;
    const tabs = Array.isArray(o.tabs) ? o.tabs : [];
    const cur = cleanStr(current);
    const onCls = child === 'minseo'
      ? 'bg-pink-500 text-white border-pink-400 shadow-sm font-black'
      : 'bg-neon-cyan text-lab-bg border-neon-cyan shadow-sm font-black';
    const offCls = 'bg-lab-bg/80 text-gray-400 border-lab-card-border hover:text-white';
    container.innerHTML = '';
    tabs.forEach(tab => {
      const active = tab.sem === cur;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `py-1.5 px-1.5 rounded-xl text-xs font-bold text-center border transition-all flex-1 min-w-[22%] ${active ? onCls : offCls}`;
      btn.setAttribute('data-sem', tab.sem);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.textContent = active ? `✓ ${tab.label}` : tab.label;
      btn.onclick = () => onPick && onPick(tab.sem);
      container.appendChild(btn);
    });
  }

  function isForChild(r, child) {
    const targets = (Array.isArray(r.target) ? r.target : (r.target ? [r.target] : [])).map(cleanStr).filter(Boolean);
    return targets.length === 0 || targets.includes(CHILD_NAME[child]) || targets.includes('공통');
  }

  function isOwnForChild(r, child) {
    const targets = (Array.isArray(r.target) ? r.target : (r.target ? [r.target] : [])).map(cleanStr).filter(Boolean);
    return targets.includes(CHILD_NAME[child]);
  }

  /**
   * 노션 VOCA 캐시 전수 탐색 → { units: {child: {subj: [{stage, semType, own, isDictation}]}}, counts, stars }
   */
  function collectNotionUnits() {
    const units = {}, idSets = {}, stars = {};
    Object.keys(CHILD_NAME).forEach(child => {
      units[child] = { english: [], science: [], society: [], korean: [], math: [] };
      idSets[child] = {};
      stars[child] = {};
    });
    const seenRecord = new Set();
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k || !k.includes('_VOCA_CACHE_')) continue;
      let data = null;
      try { data = JSON.parse(localStorage.getItem(k)); } catch (e) {}
      if (!data || !Array.isArray(data.records)) continue;
      data.records.forEach(r => {
        const stages = String(r.stage || r.level || '').split('|').map(s => s.trim()).filter(s => s && s !== '기본 단원');
        if (stages.length === 0) return;
        const subjs = Array.isArray(r.subject) ? r.subject : [r.subject];
        const isDictation = subjs.some(s => String(s).includes('받아쓰기'));
        Object.keys(CHILD_NAME).forEach(child => {
          if (!isForChild(r, child)) return;
          const own = isOwnForChild(r, child);
          subjs.forEach(s => {
            const subjKey = subjectKeyOf(s);
            if (!subjKey) return;
            stages.forEach(stage => {
              const dupKey = `${child}::${subjKey}::${stage}::${r.id || r.word}`;
              if (seenRecord.has(dupKey)) return;
              seenRecord.add(dupKey);
              units[child][subjKey].push({ stage, semType: semTypeOf(child, r, stage), own, isDictation });
              const key = `${subjKey}::${stage}`;
              if (r.id) (idSets[child][key] = idSets[child][key] || new Set()).add(r.id);
              if (r.examScope) stars[child][key] = true; // 노션 `시험범위` 체크 → 칩 ⭐
            });
          });
        });
      });
    }
    const counts = {};
    Object.keys(idSets).forEach(child => {
      counts[child] = Object.fromEntries(Object.entries(idSets[child]).map(([key, ids]) => [key, ids.size]));
    });
    return { units, counts, stars };
  }

  // 같은 단원의 여러 행 semType 합집합 (중복 제거)
  function mergeSem(list) {
    const out = [];
    list.forEach(raw => {
      cleanStr(raw).split(',').map(x => x.trim()).filter(Boolean).forEach(t => {
        if (!out.includes(t)) out.push(t);
      });
    });
    return out.join(',');
  }

  function groupByStage(list) {
    const map = new Map();
    list.forEach(item => {
      let entry = map.get(item.stage);
      if (!entry) {
        entry = { stage: item.stage, sems: [], ownSems: [], isDictation: false };
        map.set(item.stage, entry);
      }
      if (item.semType) entry.sems.push(item.semType);
      if (item.own && item.semType) entry.ownSems.push(item.semType);
      if (item.isDictation) entry.isDictation = true;
    });
    return [...map.values()].map(e => ({
      stage: e.stage,
      sem: mergeSem(e.sems),
      ownSem: mergeSem(e.ownSems),
      isDictation: e.isDictation
    }));
  }

  // "1단원 (1. 기분을 말해요)" → "1단원 기분을 말해요", "[센터 5-2] 14번 - …" → "14번 - …" (quest-mastery.js stageLabel과 같은 규칙)
  function prettyStage(stage) {
    return String(stage).replace(/^\[[^\]]*\]\s*/, '').replace(/\s*\(\d+\.\s*([^)]*)\)\s*$/, ' $1').trim();
  }

  function makeChip(child, subj, unit, sem, label, onClick, ownSem) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = CHIP_CLASS;
    btn.setAttribute('data-subject', subj);
    btn.setAttribute('data-unit', unit);
    btn.setAttribute('data-sem', sem);
    if (typeof ownSem === 'string') btn.setAttribute('data-sem-own', ownSem);
    btn.textContent = label;
    btn.onclick = onClick;
    labelBook[child][`${subj}::${unit}`] = label;
    return btn;
  }

  /**
   * 한 과목 칩 줄을 다시 그린다.
   * @param {object} o { child, subj, container, found(collectNotionUnits 결과), metaMap, onPick(unit, isNotion) → 클릭 핸들러 }
   */
  function renderSubjectChips(o) {
    const { child, subj, container, found } = o;
    const baseUnits = (BASE_UNITS[child] && BASE_UNITS[child][subj]) || [];
    const counts = (found && found.counts[child]) || {};
    const isNotion = unit => counts[`${subj}::${unit}`] !== undefined;
    const discovered = groupByStage([...((found && found.units[child][subj]) || [])]
      .sort((a, b) => a.stage.localeCompare(b.stage, 'ko', { numeric: true })));
    container.innerHTML = '';

    if (child === 'minseo') {
      // 노션 단원 먼저 (단원당 칩 1개), 정적 문제은행 칩은 뒤에
      // 수학 칩은 정적 문제은행만 (노션 수학 개념 카드는 내지 않음). 학년 단원은 아래 renderMathUnitPicker가 따로 그린다
      const seen = new Set();
      (subj === 'math' ? [] : discovered).forEach(item => {
        seen.add(item.stage);
        const n = counts[`${subj}::${item.stage}`];
        const pretty = prettyStage(item.stage);
        // 1-1 받아쓰기 단원명은 숫자뿐("1")이라 "받아쓰기 1회"로 풀어 쓴다
        const name = item.isDictation ? `받아쓰기 ${/^\d+$/.test(pretty) ? `${pretty}회` : pretty}` : pretty;
        const label = `${item.isDictation ? '📝' : '📒'} ${name}${n ? ` · ${n}개` : ''}`;
        container.appendChild(makeChip(child, subj, item.stage, item.sem, label, o.onPick(item.stage, true), item.ownSem));
      });
      let minseoMathStatus = null;
      if (child === 'minseo' && subj === 'math' && window.QuestUnitMastery &&
          typeof window.QuestUnitMastery.readSubject === 'function' && typeof window.QuestUnitMastery.buildStatusMap === 'function') {
        try {
          minseoMathStatus = window.QuestUnitMastery.buildStatusMap(
            baseUnits.map(b => b.unit),
            window.QuestUnitMastery.readSubject('minseo', 'math') || {},
            { queue: (typeof window.getAdaptiveQueue === 'function' ? window.getAdaptiveQueue('minseo', 'math') : null) || [] }
          );
        } catch (e) {
          minseoMathStatus = null;
        }
      }
      baseUnits.forEach(item => {
        if (seen.has(item.unit)) return;
        const baseLabel = String(item.label || '');
        const st = minseoMathStatus ? minseoMathStatus[item.unit] : '';
        const badge = st === 'weak' ? ' 💪' : (st === 'strong' && !baseLabel.includes('⭐') ? ' ⭐' : '');
        container.appendChild(makeChip(child, subj, item.unit, item.sem, `${baseLabel}${badge}`, o.onPick(item.unit, isNotion(item.unit)), item.sem));
      });
      return;
    }

    // 민수 노션 과목: 노션 단원 칩만 (라벨·⭐·어휘 수 모두 노션에서). 캐시가 비면 아래 비상용 뼈대 칩으로
    const stars = (found && found.stars && found.stars[child]) || {};
    if (subj !== 'math' && discovered.length > 0) {
      discovered.forEach(item => {
        const key = `${subj}::${item.stage}`;
        const label = `${prettyStage(item.stage)}${stars[key] ? ' ⭐' : ''}${counts[key] ? ` · ${counts[key]}개` : ''}`;
        container.appendChild(makeChip(child, subj, item.stage, item.sem, label, o.onPick(item.stage, true), item.ownSem));
      });
      return;
    }

    // 민수 수학(정적 문제은행) 또는 노션 캐시가 빈 경우: 기본 뼈대 → 노션에서 추가로 발견된 단원 (맨 앞 번호 기준 중복 제거)
    // 여기 칩은 학기 버튼을 만들지 않는다: 수학은 학년 피커가 따로 있고(노션 수학 개념 행이 1~6학년), 비상용 뼈대 칩은 5-2 고정값이라 진급 뒤 낡은 버튼을 붙잡는다
    const seenUnitNumbers = new Set();
    baseUnits.forEach(item => {
      const uNum = leadingNumber(item.unit) || String(item.unit).trim();
      seenUnitNumbers.add(uNum);
      container.appendChild(makeChip(child, subj, item.unit, item.sem, item.label, o.onPick(item.unit, isNotion(item.unit)), ''));
    });
    discovered.forEach(item => {
      const cleanKey = item.stage;
      const uNum = leadingNumber(cleanKey);
      if (seenUnitNumbers.has(uNum || cleanKey)) return;
      seenUnitNumbers.add(uNum || cleanKey);
      const metaMap = o.metaMap;
      const metaLabel = metaMap && (metaMap[cleanKey] || metaMap[uNum] || metaMap['L' + uNum]);
      const label = metaLabel || (uNum ? `${uNum}단원 (${cleanKey})` : prettyStage(cleanKey));
      container.appendChild(makeChip(child, subj, cleanKey, item.sem, label, o.onPick(cleanKey, isNotion(cleanKey)), ''));
    });
  }

  // 저장된 단원값 → 표시 이름 ('📒 ' 머리표·'· N개' 꼬리 제거).
  // 칩을 아직 안 그렸으면 노션 캐시에서 단원명을 찾는다. 번호로 저장된 값("3", "L9")은 맨 앞 번호가 같은 단원 중 어휘가 가장 많은 단원.
  function labelOf(child, subj, unit) {
    const book = labelBook[child] || {};
    const clean = label => label.replace(/^(📒|📝)\s*/, '').replace(/\s·\s\d+개$/, '');
    const num = leadingNumber(unit);
    const isBare = num && /^\s*L?\d+\s*(단원)?\s*$/i.test(String(unit));
    // 번호 키 "3"은 "3. 온도와 열"처럼 그 번호로 바로 시작하는 단원을 "3-1. …"(하위 차시)보다 먼저 고른다
    const rank = st => {
      const s = String(st).trim().replace(/^L/i, '');
      return (s === num || [`${num}.`, `${num} `, `${num}단원`].some(p => s.startsWith(p))) ? 0 : 1;
    };
    let label = book[`${subj}::${unit}`];
    if (!label && isBare) {
      const hit = Object.keys(book).filter(k => k.startsWith(`${subj}::`) && leadingNumber(k.slice(subj.length + 2)) === num)
        .sort((a, b) => rank(a.slice(subj.length + 2)) - rank(b.slice(subj.length + 2)))[0];
      label = hit && book[hit];
    }
    if (label) return clean(label);
    const found = collectNotionUnits();
    const counts = found.counts[child] || {};
    const stages = [...new Set(((found.units[child] || {})[subj] || []).map(it => it.stage))];
    const match = stages.includes(String(unit)) ? String(unit)
      : (isBare ? stages.filter(st => leadingNumber(st) === num)
        .sort((a, b) => (rank(a) - rank(b)) || ((counts[`${subj}::${b}`] || 0) - (counts[`${subj}::${a}`] || 0)))[0] : null);
    if (!match) return null;
    return `${prettyStage(match)}${(found.stars[child] || {})[`${subj}::${match}`] ? ' ⭐' : ''}`;
  }

  // 🧮 수학 학년 단원 골라 담기 (두 아이 공용, docs/quest_math_units_spec.md §4) — 담은 단원 요약(×)·학년 탭·단원 칩·요약 줄
  // 초안: 안티그래비티 Hydrogen, 검토: Claude. 선택·저장은 parent_progress_controller.js(renderMathPicker)가 맡는다
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function renderMathUnitPicker(o) {
    const { container, onToggle, onGrade } = o || {};
    if (!container) return;
    const units = Array.isArray(o.units) ? o.units : [];
    const selected = Array.isArray(o.selectedKeys) ? o.selectedKeys : [];
    const max = o.max || 6;
    const pink = o.child === 'minseo'; // 민서 탭은 분홍 계열
    container.textContent = '';

    container.appendChild(el('p', 'text-[11px] text-gray-400 text-center', `── 학년 단원에서 골라 담기 (최대 ${max}개) ──`));
    if (units.length === 0 && (o.status === 'loading' || o.status === 'error')) {
      const msg = o.status === 'loading'
        ? '🔄 노션 수학 퀴즈를 불러오는 중이에요'
        : '⚠️ 노션 수학 퀴즈를 불러오지 못했어요. 인터넷을 확인해 주세요';
      container.appendChild(el('p', 'text-[11px] text-gray-400 text-center py-1.5', msg));
      return;
    }

    const unitMap = new Map(units.map(u => [u.key, u]));
    const selectedSet = new Set(selected);

    if (selected.length > 0) {
      const pickedWrap = el('div', 'flex flex-wrap gap-1');
      selected.forEach(key => {
        const found = unitMap.get(key);
        const idx = key.indexOf('::');
        const fallback = idx >= 0 ? `${key.slice(0, idx)} ${key.slice(idx + 2)}` : key;
        const label = found ? `${found.grade} ${found.unit} ×` : `${fallback} (노션에 없음) ×`;
        const btn = el('button', `py-1 px-2 rounded-full text-[11px] font-bold border ${pink ? 'bg-[#ff85a2]/15 text-pink-200 border-[#ff85a2]/40' : 'bg-neon-green/15 text-neon-green border-neon-green/40'}`, label);
        btn.type = 'button';
        btn.setAttribute('data-math-picked', key);
        btn.onclick = () => onToggle && onToggle(key);
        pickedWrap.appendChild(btn);
      });
      container.appendChild(pickedWrap);
    }

    const grades = [...new Set(units.map(u => u.grade))];
    const activeGrade = grades.includes(o.activeGrade) ? o.activeGrade : grades[0];
    const gradeCounts = {};
    units.forEach(u => {
      if (selectedSet.has(u.key)) gradeCounts[u.grade] = (gradeCounts[u.grade] || 0) + 1;
    });

    const tabWrap = el('div', 'grid grid-cols-5 gap-1');
    grades.forEach(grade => {
      const n = gradeCounts[grade] || 0;
      const stateCls = grade === activeGrade
        ? (pink ? 'bg-[#ff85a2] text-white border-[#ff85a2] font-black' : 'bg-neon-cyan text-lab-bg border-neon-cyan font-black')
        : 'bg-lab-bg/80 text-gray-400 border-lab-card-border';
      const btn = el('button', `py-1.5 px-1 rounded-xl text-xs font-bold text-center border transition-all ${stateCls}`, n > 0 ? `${grade} •${n}` : grade);
      btn.type = 'button';
      btn.setAttribute('data-math-grade', grade);
      btn.onclick = () => onGrade && onGrade(grade);
      tabWrap.appendChild(btn);
    });
    container.appendChild(tabWrap);

    const statusMap = (o && o.masteryStatusMap && typeof o.masteryStatusMap === 'object') ? o.masteryStatusMap : null;
    const unitWrap = el('div', 'grid grid-cols-1 gap-1.5');
    units.filter(u => u.grade === activeGrade).forEach(u => {
      const picked = selectedSet.has(u.key);
      const stateCls = picked
        ? (pink ? 'bg-[#ff85a2] text-white border-[#ff85a2] shadow-sm' : 'bg-neon-green text-[#023300] border-neon-green shadow-sm')
        : 'bg-lab-card/80 text-gray-300 border-lab-card-border hover:border-neon-green/40';
      const stBadge = statusMap ? (statusMap[u.key] === 'weak' ? ' 💪' : (statusMap[u.key] === 'strong' ? ' ⭐' : '')) : '';
      const btn = el('button', `py-1.5 px-2 rounded-xl text-xs font-bold text-left border transition-all whitespace-normal break-keep ${stateCls}`, `${u.unit} · ${u.count}제${stBadge}${picked ? ' ✓' : ''}`);
      btn.type = 'button';
      btn.setAttribute('data-math-unit', u.key);
      btn.setAttribute('aria-pressed', picked ? 'true' : 'false');
      btn.onclick = () => onToggle && onToggle(u.key);
      unitWrap.appendChild(btn);
    });
    container.appendChild(unitWrap);

    const totalCount = selected.reduce((sum, k) => sum + ((unitMap.get(k) && unitMap.get(k).count) || 0), 0);
    const baseSummary = selected.length === 0
      ? `노션 수학 퀴즈 ${units.length}단원 · 칩을 눌러 담아요`
      : `📚 ${selected.length}개 단원 · 퀴즈 ${totalCount}제 · 노션 수학 퀴즈 ${units.length}단원`;
    const summary = o.status === 'loading' ? `${baseSummary} · 🔄 최신화 중` : baseSummary;
    container.appendChild(el('p', 'text-[11px] text-gray-400 mt-1.5 leading-snug', summary));
  }

  window.ParentUnitChips = {
    BASE_UNITS, collectNotionUnits, renderSubjectChips, labelOf, prettyStage, renderMathUnitPicker,
    semTypeOf, isChipVisible, semesterTabs, effectiveSemester, prevSemester, semesterDesc, reviewSwitchText, renderSemesterTabs
  };
})(window);
