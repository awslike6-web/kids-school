// ========================================================
// 📊 학습 능력치 계산 부품 (learning-stats.js, 전역 window.LearningStats)
// - 역할: 부모 대시보드(공부방 parent_dashboard)와 관제탑 대시보드가 같은 노션 데이터로
//         같은 능력치 그래프·연속 학습일·어휘 숙련도를 내도록 계산을 한 벌로 모은다.
// - 관제탑은 공부방 배포 주소에서 이 파일을 불러 쓴다 (사본 금지).
// - DOM·차트 조작 없음, 노션 쓰기 없음 (읽기 조회 도우미 queryAll만 있음)
// - 레벨 점수: 그래프에 있는 레벨 과목 중 그 아이의 최고 레벨 = 100 (자기 안의 균형)
// - 어휘 숙련도: VOCA_DB '숙련도'("count|silverDate|lastReviewed") 단계 0~9 평균. 그래프에 섞지 않고 따로 보여 준다.
// ========================================================
(function (root) {
  'use strict';

  // 그래프 축 (순서가 곧 화면 순서). 레벨 축은 인벤토리 "{과목} 레벨" 값을 쓴다.
  const AXES = {
    민수: ['국어', '수학', '사회', '과학', '영어'],
    민서: ['국어', '수학', '영어', '하루(통합)', '착한 습관'],
  };
  const LEVEL_SUBJECTS = ['국어', '수학', '사회', '과학', '영어'];
  // 숙련도 줄에 보여 줄 과목
  const MASTERY_SUBJECTS = {
    민수: ['국어', '수학', '사회', '과학', '영어'],
    민서: ['국어', '수학', '영어'],
  };
  // VOCA_DB '과목' 값 → 능력치 과목 (정확히 같은 이름만 묶는다. 부분 일치 금지)
  const SUBJECT_ALIAS = { 받아쓰기: '국어', 센터: '국어' };
  // STUDY_LOG_DB '과목' 값 중 하루 루틴 기록
  const HARU_SUBJECTS = ['하루', '데일리 루틴'];
  // quest-mastery.js의 GOLD와 같아야 한다 (tests/learning-stats.test.mjs가 대조)
  const MASTERY_MAX = 9;
  const PIGGY_SLOTS = 20;
  const LOG_DAYS = 31;

  // ---------- 날짜 (로컬 기준) ----------
  function localDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  // 노션 날짜 값 → 로컬 날짜. 날짜만 있는 값은 그대로, 시각이 있는 값은 현지 날짜로 바꾼다
  // ('입장'은 UTC로 저장돼 앞 10글자를 자르면 오전 9시 전 학습이 전날로 빠진다)
  function toLocalDate(value) {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    const d = new Date(value);
    return isNaN(d.getTime()) ? '' : localDateStr(d);
  }
  function daysAgoStr(days, now = new Date()) {
    const d = new Date(now.getTime());
    d.setDate(d.getDate() - days);
    return localDateStr(d);
  }

  // ---------- 노션 속성 읽기 ----------
  function plain(prop) {
    if (!prop) return '';
    const arr = prop.title || prop.rich_text || [];
    return Array.isArray(arr) ? arr.map(t => t.plain_text || t.text?.content || '').join('') : '';
  }
  function names(prop) {
    if (!prop) return [];
    if (Array.isArray(prop.multi_select)) return prop.multi_select.map(s => s.name);
    return prop.select?.name ? [prop.select.name] : [];
  }
  function logHasChild(log, childName) { return names(log.properties?.['학생']).includes(childName); }
  function logDate(log) {
    const p = log.properties || {};
    return toLocalDate(p['입장']?.date?.start || p['날짜']?.date?.start || log.created_time);
  }
  function logSubject(log) {
    const p = log.properties?.['과목'];
    return (plain(p) || p?.select?.name || '').trim();
  }

  // ---------- 어휘 ----------
  function masteryCount(text, achieved) {
    if (achieved) return MASTERY_MAX;
    const c = parseInt(String(text || '').split('|')[0], 10);
    return isNaN(c) ? 0 : Math.max(0, Math.min(MASTERY_MAX, c));
  }
  function parseVocaPage(page) {
    const p = page.properties || {};
    const subjects = names(p['과목']);
    const masteryText = plain(p['숙련도']).trim();
    const achieved = p['달성']?.checkbox || false;
    return {
      word: plain(p['단어']) || plain(p['이름']) || '어휘',
      unit: plain(p['단원']) || p['단원']?.select?.name || '',
      subjects,
      axisSubjects: [...new Set(subjects.map(s => SUBJECT_ALIAS[s] || s))],
      targets: names(p['학생']),
      achieved,
      mastery: masteryCount(masteryText, achieved),
      touched: achieved || masteryText !== '',
      examScope: p['시험범위']?.checkbox || false,
      lastEdited: page.last_edited_time,
    };
  }
  function forChild(v, childName) { return v.targets.length === 0 || v.targets.includes(childName); }

  // 과목별 숙련도: 연습한(숙련도 기록이 있는) 낱말의 단계 평균 %. 연습한 낱말이 없으면 percent=null
  function masterySummary(vocaList, childName) {
    return (MASTERY_SUBJECTS[childName] || LEVEL_SUBJECTS).map(subject => {
      const touched = vocaList.filter(v => forChild(v, childName) && v.axisSubjects.includes(subject) && v.touched);
      const percent = touched.length
        ? Math.round(touched.reduce((s, v) => s + v.mastery, 0) / (touched.length * MASTERY_MAX) * 100)
        : null;
      return { subject, percent, touched: touched.length };
    });
  }
  function formatMasteryText(summary) {
    return summary.map(s => (s.percent === null ? `${s.subject} 없음` : `${s.subject} ${s.percent}%(${s.touched}개)`)).join(' · ');
  }

  // ---------- 저금통 ----------
  function extractPiggyCoins(settingProp, childKey = 'minseo') {
    try {
      const raw = settingProp?.rich_text || settingProp;
      let jsonText = '';
      if (typeof raw === 'string') jsonText = raw;
      else if (Array.isArray(raw)) jsonText = raw.map(t => t.plain_text || t.text?.content || '').join('');
      if (!jsonText.trim()) return null;
      const bank = JSON.parse(jsonText)?.piggyBank;
      if (typeof bank?.coins === 'number') return bank.coins;
      if (typeof bank?.[childKey]?.coins === 'number') return bank[childKey].coins;
    } catch (_) { /* 깨진 JSON은 없는 것으로 */ }
    return null;
  }

  // ---------- 능력치 그래프 ----------
  // 레벨 축: 그래프에 있는 레벨 과목 중 최고 레벨 = 100
  function levelScores(props, subjects) {
    const levels = subjects.map(s => Math.max(0, props?.[`${s} 레벨`]?.number || 0));
    const top = Math.max(0, ...levels);
    return levels.map(l => (top > 0 ? Math.round(l / top * 100) : 0));
  }
  // 하루(통합): 하루 레벨이 노션에 있으면 그 레벨 점수, 없으면 하루 일지 활동 점수 (60 + 오늘 20 + 기록 수×5 최대 20)
  function haruScore(props, studyLogs, childName, today, localDone) {
    const haruLogs = (studyLogs || []).filter(l => logHasChild(l, childName) && HARU_SUBJECTS.includes(logSubject(l)));
    const doneToday = localDone || haruLogs.some(l => logDate(l) === today);
    const activity = Math.min(60 + (doneToday ? 20 : 0) + Math.min(haruLogs.length * 5, 20), 100);
    const level = props?.['하루 레벨']?.number || 0;
    return Math.max(Math.min(level * 10, 100), activity);
  }
  function habitScore(props, childName, fallbackCoins) {
    const key = childName === '민수' ? 'minsu' : 'minseo';
    let coins = extractPiggyCoins(props?.['학습설정'], key);
    if (coins === null) coins = fallbackCoins || 0;
    return Math.min(50 + Math.round((coins / PIGGY_SLOTS) * 50), 100);
  }
  /**
   * @param {object} props 인벤토리 페이지 properties
   * @param {Array} studyLogs STUDY_LOG_DB 페이지 (최근 LOG_DAYS일이면 충분)
   * @param {string} childName '민수' | '민서'
   * @param {object} [opts] { now, haruDoneLocal, piggyCoinsLocal } — 브라우저 로컬 폴백 값
   * @returns {{labels: string[], scores: number[]}}
   */
  function buildRadar(props, studyLogs, childName, opts = {}) {
    const labels = AXES[childName] || AXES['민수'];
    const levelAxes = labels.filter(l => LEVEL_SUBJECTS.includes(l));
    const lv = levelScores(props, levelAxes);
    const today = localDateStr(opts.now || new Date());
    const scores = labels.map(label => {
      if (LEVEL_SUBJECTS.includes(label)) return lv[levelAxes.indexOf(label)];
      if (label === '하루(통합)') return haruScore(props, studyLogs, childName, today, !!opts.haruDoneLocal);
      if (label === '착한 습관') return habitScore(props, childName, opts.piggyCoinsLocal);
      return 0;
    });
    return { labels: [...labels], scores };
  }

  // ---------- 연속 학습·완공률·신호등 ----------
  function calcStreak(logPages, childName, now = new Date()) {
    const today = localDateStr(now);
    // 오늘보다 뒤 날짜(잘못 입력·기기 시계 차이)는 빼야 오늘·어제 학습이 0일로 깎이지 않는다
    const unique = [...new Set((logPages || []).filter(p => logHasChild(p, childName))
      .map(logDate).filter(d => d && d <= today))].sort().reverse();
    if (!unique.length) return 0;
    if (unique[0] !== today && unique[0] !== daysAgoStr(1, now)) return 0;
    let streak = 1;
    const cursor = new Date(`${unique[0]}T12:00:00`);
    for (let i = 1; i < unique.length; i++) {
      cursor.setDate(cursor.getDate() - 1);
      if (unique[i] === localDateStr(cursor)) streak++;
      else break;
    }
    return streak;
  }
  function calcCompletion(vocaList, childName) {
    const items = vocaList.filter(v => forChild(v, childName));
    if (!items.length) return 0;
    return Math.round(items.filter(v => v.achieved).length / items.length * 100);
  }
  function buildTrafficLights(vocaList, childName, now = Date.now()) {
    const items = vocaList
      .filter(v => {
        // 민서(초1) 신호등에서는 사회·과학·영어 어휘를 뺀다 (기존 동작 유지)
        if (childName === '민서' && ['사회', '과학', '영어'].includes(v.subjects[0] || '')) return false;
        return forChild(v, childName);
      })
      .map(v => {
        const days = v.lastEdited ? Math.floor((now - new Date(v.lastEdited).getTime()) / 86400000) : 99;
        let status, daysLabel;
        if (!v.achieved) { status = 'red'; daysLabel = '미달성 · 학습 필요'; }
        else if (days <= 3) { status = 'green'; daysLabel = `D+${days} 복습 완료`; }
        else if (days <= 7) { status = 'yellow'; daysLabel = `D+${days} 복습 필요`; }
        else { status = 'red'; daysLabel = `D+${days} 긴급 복습!`; }
        const subject = v.subjects[0] || '어휘';
        const label = v.unit ? `${subject} [${v.unit}] ${v.word}` : `${subject} ${v.word}`;
        return { subject: label, status, days: daysLabel, priority: status === 'red' ? 0 : status === 'yellow' ? 1 : 2, daysNum: days };
      })
      .sort((a, b) => a.priority - b.priority || b.daysNum - a.daysNum)
      .slice(0, 5);
    return items.length ? items : [{ subject: '복습 항목 없음', status: 'green', days: '오늘 퀘스트 완료!' }];
  }

  // ---------- 노션 읽기 (Worker 프록시, 끝까지 이어 읽기 + 429 재시도) ----------
  // 날짜만 넘기면 노션이 UTC 자정(KST 09:00)으로 잘라 첫날 아침 기록이 빠지므로 KST 자정 시각으로 넘긴다.
  // 연속 학습일은 이 창(LOG_DAYS일) 안에서만 센다.
  function recentLogsBody(days = LOG_DAYS, now = new Date()) {
    return {
      filter: { property: '입장', date: { on_or_after: `${daysAgoStr(days, now)}T00:00:00+09:00` } },
      sorts: [{ property: '입장', direction: 'descending' }],
    };
  }
  async function queryAll(proxyUrl, dbId, body = {}, opts = {}) {
    const fetchImpl = opts.fetch || root.fetch.bind(root);
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const results = [];
    let cursor;
    do {
      const payload = { ...body, page_size: 100 };
      if (cursor) payload.start_cursor = cursor;
      let res;
      for (let attempt = 0; ; attempt++) {
        res = await fetchImpl(`${proxyUrl}/v1/databases/${dbId}/query`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          ...(opts.cache ? { cache: opts.cache } : {}),
          body: JSON.stringify(payload),
        });
        if (res.status !== 429 || attempt >= 4) break;
        await wait((opts.retryMs ?? 1500) * (attempt + 1));
      }
      if (!res.ok) throw new Error(`Notion 오류 (${res.status})`);
      const data = await res.json();
      results.push(...(data.results || []));
      cursor = data.has_more ? data.next_cursor : null;
    } while (cursor);
    return results;
  }

  // ---------- 구간 나눠 동시에 읽기 ----------
  // 노션은 100건씩 차례로만 이어 읽을 수 있어 요청 수 × 약 0.4초가 걸린다. 겹치지 않는 날짜 구간으로 나눠
  // 동시에 읽으면 2026-12-02 측정 43번 요청 9.7초 → 5.3초 (429 없음). 구간은 빠짐없이 이어지게 만든다.
  const VOCA_START = '2026-06-01';
  const SPLIT_PARTS = 3;
  function addDays(dateStr, n) {
    const d = new Date(`${dateStr}T12:00:00`);
    d.setDate(d.getDate() + n);
    return localDateStr(d);
  }
  function daysBetweenStr(a, b) {
    return Math.round((new Date(`${b}T12:00:00`) - new Date(`${a}T12:00:00`)) / 86400000);
  }
  // [start, end)를 parts개 연속 구간으로. openStart면 첫 구간에 start 이전도 넣고, 마지막 구간은 끝을 열어 둔다
  function dateSlices(start, end, parts, openStart = false) {
    const total = Math.max(daysBetweenStr(start, end), parts);
    const cuts = [];
    for (let k = 1; k < parts; k++) cuts.push(addDays(start, Math.round(total * k / parts)));
    const kst = s => `${s}T00:00:00+09:00`;
    return Array.from({ length: parts }, (_, i) => {
      const range = {};
      if (i > 0) range.on_or_after = kst(cuts[i - 1]);
      else if (!openStart) range.on_or_after = kst(start);
      if (i < parts - 1) range.before = kst(cuts[i]);
      return range;
    });
  }
  // 구간 → 노션 필터. make는 조건 하나를 받아 created_time/날짜 속성 필터로 감싼다
  function rangeFilter(range, make) {
    const conds = Object.entries(range).map(([op, v]) => make({ [op]: v }));
    if (!conds.length) return null;
    return conds.length === 1 ? conds[0] : { and: conds };
  }
  const createdCond = cond => ({ timestamp: 'created_time', created_time: cond });
  const enteredCond = cond => ({ property: '입장', date: cond });

  async function queryAllSplit(proxyUrl, dbId, body, filters, opts = {}) {
    const parts = await Promise.all(filters.map(f => {
      const filter = f && body.filter ? { and: [body.filter, f] } : (f || body.filter);
      return queryAll(proxyUrl, dbId, filter ? { ...body, filter } : body, opts);
    }));
    const seen = new Set();
    return parts.flat().filter(p => {
      if (!p?.id) return true;
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    });
  }
  // 어휘 전부: 생성일을 VOCA_START~내일 사이 같은 길이 구간으로 (데이터가 늘어도 구간이 같이 넓어짐)
  function loadVoca(proxyUrl, dbId, opts = {}) {
    const today = localDateStr(opts.now || new Date());
    const filters = dateSlices(VOCA_START, addDays(today, 1), SPLIT_PARTS, true).map(r => rangeFilter(r, createdCond));
    return queryAllSplit(proxyUrl, dbId, {}, filters, opts);
  }
  // 최근 LOG_DAYS일 학습일지: 구간별로 읽은 뒤 입장 최신순으로 다시 정렬 (오늘 일지를 찾는 위젯이 최신순을 기대)
  async function loadRecentLogs(proxyUrl, dbId, opts = {}) {
    const now = opts.now || new Date();
    const filters = dateSlices(daysAgoStr(LOG_DAYS, now), addDays(localDateStr(now), 1), SPLIT_PARTS)
      .map(r => rangeFilter(r, enteredCond));
    const logs = await queryAllSplit(proxyUrl, dbId, { sorts: [{ property: '입장', direction: 'descending' }] }, filters, opts);
    // 날짜만 있는 값은 Date.parse가 UTC 자정으로 읽으므로 현지 자정으로 맞춘다
    const at = l => {
      const v = l.properties?.['입장']?.date?.start || '';
      return Date.parse(v.length === 10 ? `${v}T00:00:00` : v) || 0;
    };
    return logs.sort((a, b) => at(b) - at(a));
  }

  const api = {
    AXES, LEVEL_SUBJECTS, MASTERY_SUBJECTS, SUBJECT_ALIAS, HARU_SUBJECTS, MASTERY_MAX, LOG_DAYS,
    localDateStr, toLocalDate, daysAgoStr,
    masteryCount, parseVocaPage, masterySummary, formatMasteryText,
    extractPiggyCoins, levelScores, buildRadar,
    calcStreak, calcCompletion, buildTrafficLights,
    recentLogsBody, queryAll,
    dateSlices, queryAllSplit, loadVoca, loadRecentLogs,
  };
  root.LearningStats = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
