/**
 * 🛤️ lobby_today_path.js — 로비 「오늘의 길」 카드 (docs/today_path_spec.md §4·§7)
 * - 입력 모으기: 시간표(TimetableBoost.getSubjectsForDay), 학습일지 하루 한 번 읽기(노션 쓰기 없음), VOCA 캐시
 * - 편성은 kids/core/today-path.js(TodayPath.plan), 이 파일은 조회·그리기만
 * - 전역: LobbyTodayPath.mount(userKey) — 여러 번 불려도 된다(번호표로 늦은 결과는 버림)
 */
(function () {
  'use strict';

  const QUERY_BUDGET_MS = 6000;   // 학습일지·어휘 캐시 기다림 (spec §4-2)
  const CORE_WAIT_MS = 10000;     // notion-helper가 비동기로 싣는 코어 기다림
  const MAX_PAGES = 5;
  const EMOJI = { today: '🎒', tomorrow: '🔭', review: '🔁', rotate: '🎡' };
  const SUBJECT_EMOJI = { korean: '📖', math: '🧮', english: '🔤', society: '🏛️', science: '🧪', haru: '🌱' };
  const CLOUD_SUBJECT_MAP = {
    국어: 'korean', 받아쓰기: 'korean', 센터: 'korean',
    수학: 'math', 영어: 'english', 사회: 'society', 과학: 'science',
    하루: 'haru', '데일리 루틴': 'haru'
  };
  const CLOUD_SYNC_TTL_MS = 60000;
  let token = 0;
  const inflight = {};
  const bonusInflight = {};
  const cloudTodayCache = {};
  const cloudTodayInflight = {};
  const BONUS = 3;

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const config = () => (typeof APP_CONFIG !== 'undefined' ? APP_CONFIG : {});

  function childOf(userKey) {
    const isMinseo = userKey === 'minseo';
    const cfg = config();
    const name = cfg.CHILDREN ? (isMinseo ? cfg.CHILDREN.second.name : cfg.CHILDREN.first.name) : (isMinseo ? '민서' : '민수');
    return { key: isMinseo ? 'minseo' : 'minsu', name, isMinseo };
  }

  async function waitFor(check, until) {
    while (!check() && Date.now() < until) await sleep(100);
    return check();
  }

  /** 학습일지: 이 아이 · 입장 ≥ 오늘−8일 · 입장 내림차순 · 최대 5쪽. 시간 초과·실패면 null (부분 자료로 하루를 고정하지 않음) */
  async function queryStudyLog(childName, today, until) {
    const cfg = config();
    const proxy = cfg.WORKER_PROXY_URL || 'https://minmin-notion.awslike6.workers.dev';
    const db = cfg.STUDY_LOG_DB_ID || '37aa27115b688001b2ffe5e6c8f82ab2';
    const pages = [];
    let cursor;
    for (let i = 0; i < MAX_PAGES; i++) {
      const left = until - Date.now();
      if (left <= 0) return null;
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), left) : null;
      try {
        const body = {
          filter: { and: [
            { property: '학생', select: { equals: childName } },
            { property: '입장', date: { on_or_after: window.TodayPath.shiftDate(today, -8) } }
          ] },
          sorts: [{ property: '입장', direction: 'descending' }],
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {})
        };
        const res = await fetch(`${proxy}/v1/databases/${db}/query`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
          // 읽기 전용 조회: 키가 없거나 틀려도 로비에서 가족 인증 모달을 띄우지 않는다(config.js FamilyAuth)
          familyAuthSilent: true,
          ...(controller ? { signal: controller.signal } : {})
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || !Array.isArray(data.results)) return null;
        pages.push(...data.results);
        if (!data.has_more || !data.next_cursor) break;
        cursor = data.next_cursor;
      } catch (e) {
        return null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return pages;
  }

  function loadVoca(childName) {
    if (typeof window._loadVocaFromCache !== 'function') return [];
    const db = config().VOCA_DB_ID || '375a27115b688038b686d3994ee12919';
    const all = window._loadVocaFromCache('ALL', db);
    if (Array.isArray(all) && all.length) return all;
    const mine = window._loadVocaFromCache(childName, db);
    return Array.isArray(mine) ? mine : [];
  }

  function rooms() {
    const meta = typeof SUBJECT_META !== 'undefined' ? SUBJECT_META : {};
    return Object.fromEntries(Object.entries(meta).map(([key, m]) => [key, m.href]));
  }

  function eligibleOf(child) {
    const cfg = typeof USER_CONFIGS !== 'undefined' ? USER_CONFIGS[child.key] : null;
    return cfg && Array.isArray(cfg.subjects) ? cfg.subjects : [];
  }

  function haruDone(child, today) {
    return window.TodayPath.haruDoneOn(localStorage, child.name, today);
  }

  /** 방학 모드: 아이 전용 설정 키에서 직접 (설정 엔진이 늦게 실려도, 다른 아이 값이 번지지 않게 — spec §15-3) */
  function vacationOf(child) {
    try {
      const raw = localStorage.getItem(`MINMIN_APP_SETTINGS_${child.isMinseo ? 'daughter' : 'son'}`);
      return !!raw && JSON.parse(raw).vacation_mode === true;
    } catch (e) { return false; }
  }

  /** 고정 시간표를 하루 한 번 로비 전용 키로 (시간표 화면 캐시 V11은 건드리지 않음, 실패면 []라 1행 이상일 때만 저장 — spec §15-5) */
  let timetableJob = null;
  /** 같은 날 한 번만 동시에 (아이를 바꿔도 요청 하나) */
  function refreshTimetableOnce(today) {
    if (!timetableJob) timetableJob = refreshStaticTimetable(today).catch(() => false).finally(() => { timetableJob = null; });
    return timetableJob;
  }

  async function refreshStaticTimetable(today) {
    const TB = window.TimetableBoost;
    if (!TB || !TB.STATIC_CACHE_KEY || typeof window.fetchTimetableFromNotion !== 'function') return false;
    try {
      const saved = JSON.parse(localStorage.getItem(TB.STATIC_CACHE_KEY) || 'null');
      if (saved && saved.date === today) return false;
    } catch (e) {}
    const rows = await window.fetchTimetableFromNotion({ dbId: config().STATIC_TIMETABLE_DB_ID || '32ba27115b68828bbda201a1bdce12fc', fetchPageContent: false });
    if (!Array.isArray(rows) || !rows.length) return false;
    const slim = rows.map(r => ({ child: r.child, dayOfWeek: r.dayOfWeek, subject: r.subject, periodNum: r.periodNum }));
    try { localStorage.setItem(TB.STATIC_CACHE_KEY, JSON.stringify({ date: today, savedAt: Date.now(), rows: slim })); } catch (e) { return false; }
    if (typeof window.__lobbyRefreshBoosts === 'function') window.__lobbyRefreshBoosts(); // 버프 배지도 새 시간표로
    return true;
  }

  async function build(child, today, previous, now, vacation) {
    const TP = window.TodayPath;
    await waitFor(() => window.TimetableBoost && window.LearningLog && typeof window._loadVocaFromCache === 'function'
      && typeof window.fetchTimetableFromNotion === 'function', Date.now() + CORE_WAIT_MS);
    const until = Date.now() + QUERY_BUDGET_MS;
    const vocaReady = Promise.race([Promise.resolve(window.__lobbyVocaPrefetch).catch(() => {}), sleep(QUERY_BUDGET_MS)]);
    // 시간표는 늦게 와도 저장은 하고(다음 편성·버프부터), 이번 편성은 예산 안에 온 것만 쓴다
    const timetableReady = Promise.race([refreshTimetableOnce(today), sleep(QUERY_BUDGET_MS)]);
    const [pages] = await Promise.all([queryStudyLog(child.name, today, until), vocaReady, timetableReady]);
    const decode = window.LearningLog && window.LearningLog.decode;
    const history = pages ? TP.historyFromPages(pages, today, decode) : null;
    if (previous && history === null) return { ...previous, retried: true }; // 보정도 실패 → 그날은 그대로
    const days = TP.schoolDays(now); // mount 때 시각 하나로 — 조회 중 자정을 넘겨도 history 기준일과 노선 날짜가 같다
    const getDay = window.TimetableBoost && window.TimetableBoost.getSubjectsForDay;
    const timetable = getDay ? {
      [days.todayName]: getDay(child.name, days.todayName),
      [days.nextName]: getDay(child.name, days.nextName)
    } : {};
    const route = TP.plan({ child: child.name, childKey: child.key, now, timetable, eligible: eligibleOf(child), history, voca: loadVoca(child.name), rooms: rooms(), vacation });
    if (previous) route.retried = true;
    return route;
  }

  // ---------- 그리기 ----------
  function ensureStyle() {
    if (document.getElementById('today-path-style')) return;
    const style = document.createElement('style');
    style.id = 'today-path-style';
    style.textContent = `
      .tp-card{border-radius:24px;padding:14px;margin-bottom:4px}
      .tp-head{display:flex;align-items:center;gap:8px;margin-bottom:10px}
      .tp-head h2{font-size:1.1rem;font-weight:800;margin:0}
      .tp-count{margin-left:auto;font-size:.8rem;font-weight:800;padding:2px 10px;border-radius:999px}
      .tp-all{font-size:.8rem;font-weight:800}
      .tp-subjs{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:10px;font-size:.74rem;font-weight:700}
      .tp-chip{padding:3px 8px;border-radius:999px;border:1px solid transparent;opacity:.62}
      .tp-chip.is-lit{opacity:1;font-weight:800}
      .tp-hint{margin-left:auto;font-size:.72rem;opacity:.9}
      .tp-minsu .tp-chip{background:rgba(30,41,59,.7);border-color:rgba(148,163,184,.25);color:#cbd5e1}
      .tp-minsu .tp-chip.is-lit{background:rgba(34,211,238,.2);border-color:#22d3ee;color:#67e8f9}
      .tp-minseo .tp-chip{background:#fff;border-color:#fbcfe8;color:#9ca3af}
      .tp-minseo .tp-chip.is-lit{background:#dcfce7;border-color:#4ade80;color:#15803d}
      .tp-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
      @media (min-width:560px){.tp-grid{grid-template-columns:repeat(4,minmax(0,1fr))}}
      .tp-stop{position:relative;display:flex;flex-direction:column;gap:2px;min-height:96px;padding:10px 10px 8px;border-radius:16px;text-decoration:none;overflow:hidden;transition:transform .15s}
      .tp-stop:active{transform:scale(.97)}
      .tp-top{display:flex;align-items:center;gap:6px}
      .tp-emoji{font-size:1.35rem;line-height:1}
      .tp-title{font-size:.78rem;font-weight:800;opacity:.8}
      .tp-subj{font-size:1rem;font-weight:900}
      .tp-detail{font-size:.72rem;line-height:1.25;opacity:.85;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;word-break:keep-all}
      .tp-check{position:absolute;top:6px;right:8px;font-size:1.1rem}
      .tp-badge{position:absolute;top:0;right:0;font-size:.62rem;font-weight:900;padding:2px 8px;border-bottom-left-radius:10px}
      .tp-loading{font-size:.85rem;font-weight:700;opacity:.8;padding:6px 2px}
      .tp-minsu{background:rgba(15,23,42,.72);border:1px solid rgba(34,211,238,.35);color:#e2e8f0;box-shadow:0 0 18px rgba(34,211,238,.12)}
      .tp-minsu .tp-count{background:rgba(34,211,238,.15);color:#67e8f9}
      .tp-minsu .tp-stop{background:rgba(30,41,59,.85);border:1px solid rgba(148,163,184,.25);color:#e2e8f0}
      .tp-minsu .tp-stop.is-next{border-color:#22d3ee;box-shadow:0 0 12px rgba(34,211,238,.45)}
      .tp-minsu .tp-badge{background:#22d3ee;color:#0f172a}
      .tp-minsu .tp-stop.is-done{opacity:.6}
      .tp-minseo{background:rgba(255,255,255,.9);border:4px solid rgba(255,255,255,.95);color:#4b5563;box-shadow:0 10px 24px rgba(236,72,153,.12)}
      .tp-minseo .tp-count{background:#fce7f3;color:#db2777}
      .tp-minseo .tp-stop{background:#fdf2f8;border:2px solid #fbcfe8;color:#4b5563}
      .tp-minseo .tp-stop.is-next{border-color:#ec4899;background:#fff;box-shadow:0 6px 16px rgba(236,72,153,.25)}
      .tp-minseo .tp-badge{background:#ec4899;color:#fff}
      .tp-minseo .tp-stop.is-done{background:#f0fdf4;border-color:#bbf7d0}
    `;
    document.head.appendChild(style);
  }

  function plainProp(prop) {
    if (!prop) return '';
    const arr = prop.title || prop.rich_text || [];
    return Array.isArray(arr) ? arr.map(t => t.plain_text ?? t.text?.content ?? '').join('') : '';
  }

  function mergeRanges(ranges) {
    if (!ranges.length) return [];
    const sorted = ranges.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const out = [sorted[0].slice()];
    for (let i = 1; i < sorted.length; i++) {
      const [s, e] = sorted[i], prev = out[out.length - 1];
      if (s <= prev[1]) prev[1] = Math.max(prev[1], e);
      else out.push([s, e]);
    }
    return out;
  }

  /** 노션 오늘 학습일지 행 → 과목별 분·유효 완료 과목 키(가디언 골고루 보너스와 동일 기준) */
  function extractTodayCloudSubjects(pages, today, nowMs = Date.now()) {
    const dayStart = Date.parse(`${today}T00:00:00+09:00`);
    const dayEnd = Math.min(dayStart + 86400000, nowMs);
    const byRanges = new Map(), byAnswers = new Map(), byLessons = new Map();
    const haruDoneCloud = new Set();
    for (const page of pages || []) {
      const p = page && page.properties || {};
      const subjRaw = (plainProp(p['과목']) || p['과목']?.select?.name || '').trim();
      const key = CLOUD_SUBJECT_MAP[subjRaw];
      if (!key) continue;
      if (key === 'haru') {
        const st = p['입장']?.date?.start || '';
        const ms = Date.parse(st);
        if (Number.isFinite(ms) && ms >= dayStart && ms < dayStart + 86400000) haruDoneCloud.add('haru');
      }
      const actText = plainProp(p['활동측정']);
      if (!actText) continue;
      let rec;
      try { rec = JSON.parse(actText); } catch (_) { continue; }
      if (![2, 3].includes(rec?.v) || !Array.isArray(rec.ranges) || rec.ranges.length > 256) continue;
      const entered = Date.parse(p['입장']?.date?.start), exited = Date.parse(p['퇴장']?.date?.start);
      if (!Number.isFinite(entered) || !Number.isFinite(exited) || exited < entered) continue;
      const exitBound = exited + (exited % 60000 === 0 ? 59999 : 0);
      if (rec.ranges.some(r => !Array.isArray(r) || r.length !== 2 || !r.every(Number.isSafeInteger)
        || r[1] <= r[0] || r[1] - r[0] > 120000 || r[0] < entered || r[1] > exitBound || r[1] > nowMs)) continue;
      for (const [s, e] of rec.ranges) {
        const a = Math.max(dayStart, s), b = Math.min(dayEnd, e);
        if (b > a) {
          if (!byRanges.has(key)) byRanges.set(key, []);
          byRanges.get(key).push([a, b]);
        }
      }
      const events = rec.v === 3 && Array.isArray(rec.answers) ? rec.answers : [];
      for (const a of events) {
        if (a && typeof a.id === 'string' && a.id && Number.isSafeInteger(a.at) && a.at >= dayStart && a.at < dayStart + 86400000 && a.at <= nowMs) {
          if (!byAnswers.has(key)) byAnswers.set(key, new Set());
          byAnswers.get(key).add(a.id);
        }
      }
      if (rec.kind === 'quiz' && Array.isArray(rec.lessons)) {
        for (const l of rec.lessons) {
          if (l && typeof l.id === 'string' && Number.isSafeInteger(l.at) && l.at >= dayStart && l.at < dayStart + 86400000 && l.at <= nowMs) {
            if (!byLessons.has(key)) byLessons.set(key, new Set());
            byLessons.get(key).add(l.id);
          }
        }
      }
    }
    const minutes = {}, qualified = [];
    const allKeys = new Set([...byRanges.keys(), ...byAnswers.keys(), ...byLessons.keys(), ...haruDoneCloud]);
    for (const key of allKeys) {
      const ms = mergeRanges(byRanges.get(key) || []).reduce((n, [a, b]) => n + (b - a), 0);
      const mins = Math.min(1440, Math.floor(ms / 60000));
      if (mins > 0) minutes[key] = mins;
      if (ms >= 180000 || (byAnswers.get(key)?.size || 0) >= 1 || (byLessons.get(key)?.size || 0) >= 1 || haruDoneCloud.has(key)) {
        qualified.push(key);
      }
    }
    return { qualified, minutes };
  }

  /** 오늘 학습일지만 가볍게 읽어 다른 기기 학습도 로비 과목 불빛에 동기화(읽기 전용·실패 무시) */
  async function queryTodayStudyLog(childName, today) {
    if (typeof fetch !== 'function') return null;
    const cfg = config();
    const proxy = cfg.WORKER_PROXY_URL || 'https://minmin-notion.awslike6.workers.dev';
    const db = cfg.STUDY_LOG_DB_ID || '37aa27115b688001b2ffe5e6c8f82ab2';
    const until = Date.now() + 5000;
    const pages = [];
    let cursor;
    for (let i = 0; i < 3; i++) {
      const left = until - Date.now();
      if (left <= 0) return null;
      const controller = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = controller ? setTimeout(() => controller.abort(), left) : null;
      try {
        const body = {
          filter: { and: [
            { property: '학생', select: { equals: childName } },
            { property: '입장', date: { on_or_after: `${today}T00:00:00+09:00` } }
          ] },
          sorts: [{ property: '입장', direction: 'descending' }],
          page_size: 100,
          ...(cursor ? { start_cursor: cursor } : {})
        };
        const res = await fetch(`${proxy}/v1/databases/${db}/query`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
          // 읽기 전용 조회: 키가 없거나 틀려도 로비에서 가족 인증 모달을 띄우지 않는다(config.js FamilyAuth)
          familyAuthSilent: true,
          ...(controller ? { signal: controller.signal } : {})
        });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || !Array.isArray(data.results)) return null;
        pages.push(...data.results);
        if (!data.has_more || !data.next_cursor) break;
        cursor = data.next_cursor;
      } catch (_) {
        return null;
      } finally {
        if (timer) clearTimeout(timer);
      }
    }
    return pages;
  }

  function syncTodayCloudSubjects(child, today, container, my, force = false) {
    const cacheKey = `${child.name}:${today}`;
    const cached = cloudTodayCache[cacheKey];
    if (!force && cached && Date.now() - cached.at < CLOUD_SYNC_TTL_MS) return;
    if (cloudTodayInflight[cacheKey]) return;
    cloudTodayInflight[cacheKey] = queryTodayStudyLog(child.name, today)
      .then(pages => {
        if (!pages) return;
        cloudTodayCache[cacheKey] = { at: Date.now(), data: extractTodayCloudSubjects(pages, today) };
        if (my !== token) return;
        const route = window.TodayPath && window.TodayPath.loadRoute(localStorage, child.name, today);
        if (route) render(container, route, child, today);
      })
      .catch(() => {})
      .finally(() => { delete cloudTodayInflight[cacheKey]; });
  }

  function renderSubjectLights(child, route, ledger, done, today) {
    const TP = window.TodayPath;
    const keys = eligibleOf(child);
    if (!keys.length) return '';
    const lit = new Set();
    // 1. 기기 장부(localStorage) 기록
    for (const kind of ['lesson', 'quiz', 'story', 'reading']) {
      for (const s of (ledger && Array.isArray(ledger[kind]) ? ledger[kind] : [])) lit.add(s);
    }
    if (haruDone(child, today)) lit.add('haru');
    (route.stops || []).forEach((stop, i) => { if (done[i] && stop.subject) lit.add(stop.subject); });
    // 2. 노션 오늘 학습일지(다른 기기 학습 포함) 동기화 합집합
    const cloud = cloudTodayCache[`${child.name}:${today}`]?.data;
    if (cloud && Array.isArray(cloud.qualified)) cloud.qualified.forEach(k => lit.add(k));
    const mins = (cloud && cloud.minutes) || {};
    const count = keys.filter(k => lit.has(k)).length;
    const tiers = child.isMinseo ? [{ n: 3, m: 20 }, { n: 2, m: 10 }] : [{ n: 4, m: 30 }, { n: 3, m: 20 }, { n: 2, m: 10 }];
    const cur = tiers.find(t => count >= t.n);
    const next = tiers.slice().reverse().find(t => t.n > count);
    const hint = cur && next ? `🌈 보너스 +${cur.m}분! (${next.n - count}과목 더→+${next.m}분)`
      : cur ? `🏆 골고루 최고 보너스 +${cur.m}분!`
      : next ? `🎯 ${next.n}과목 골고루 하면 +${next.m}분!` : '';
    const chips = keys.map(k => {
      const on = lit.has(k);
      const mText = mins[k] > 0 ? ` ${mins[k]}분` : '';
      return `<span class="tp-chip${on ? ' is-lit' : ''}">${SUBJECT_EMOJI[k] || '⭐'} ${esc(TP.SUBJECTS[k] || k)}${on ? '✓' : ''}${mText}</span>`;
    }).join('');
    return `<div class="tp-subjs" aria-label="오늘의 과목 불빛">${chips}${hint ? `<span class="tp-hint">${esc(hint)}</span>` : ''}</div>`;
  }

  function render(container, route, child, today) {
    const TP = window.TodayPath;
    ensureStyle();
    const ledger = TP.readLedger(localStorage, child.name, today);
    const done = TP.doneState(route, ledger, haruDone(child, today));
    const count = done.filter(Boolean).length;
    const next = done.findIndex(d => !d);
    const theme = child.isMinseo ? 'tp-minseo' : 'tp-minsu';
    const lightsHtml = renderSubjectLights(child, route, ledger, done, today);
    const stops = route.stops.map((stop, i) => {
      const subjectName = TP.SUBJECTS[stop.subject] || '';
      const cls = ['tp-stop', done[i] ? 'is-done' : '', i === next ? 'is-next' : ''].filter(Boolean).join(' ');
      const label = `${stop.n}번 ${stop.title} ${subjectName}${done[i] ? ' 완료' : ''}`;
      return `<a class="${cls}" href="${esc(stop.href || '#')}" data-stop="${stop.n}" aria-label="${esc(label)}">
          ${i === next ? '<span class="tp-badge">추천</span>' : ''}${done[i] ? '<span class="tp-check" aria-hidden="true">✅</span>' : ''}
          <span class="tp-top"><span class="tp-emoji" aria-hidden="true">${EMOJI[stop.kind] || '⭐'}</span><span class="tp-title">${esc(stop.title)}</span></span>
          <span class="tp-subj">${SUBJECT_EMOJI[stop.subject] || ''} ${esc(subjectName)}</span>
          <span class="tp-detail">${esc(stop.detail)}</span>
        </a>`;
    }).join('');
    container.innerHTML = `<section class="tp-card ${theme}" aria-label="오늘의 길" data-date="${esc(route.date)}">
        <div class="tp-head"><h2>🛤️ 오늘의 길</h2>${count === 4 ? `<span class="tp-all">🎉 오늘의 길 완주! +${BONUS}</span>` : ''}<span class="tp-count">${count}/4</span></div>
        ${lightsHtml}
        <div class="tp-grid">${stops}</div>
      </section>`;
    container.hidden = false;
    tellGuided(child, { route, done, bonus: !!ledger.bonus });
    if (count === 4) maybeGrantBonus(child, today, route);
  }

  /**
   * 네 정거장 완주 보너스 +3, 하루 한 번 (spec §15-2). 기존 보상 엔진(reward-grant.js)만 쓴다.
   * 부팅 때 두 번 그려도 한 번: 아이별 잠금 + 모듈을 기다린 뒤 장부를 다시 읽고 bonus를 먼저 저장.
   */
  async function maybeGrantBonus(child, today, route) {
    const TP = window.TodayPath;
    if (bonusInflight[child.name] || TP.isParentSession(localStorage) || TP.readLedger(localStorage, child.name, today).bonus) return false;
    bonusInflight[child.name] = true;
    try {
      const ready = await waitFor(() => window.MinminRewardGrant && typeof window.MinminRewardGrant.grant === 'function', Date.now() + 10000);
      if (!ready || (window.__activeLobbyUser && window.__activeLobbyUser !== child.key) || TP.kstDate(Date.now()) !== today
        || TP.isParentSession(localStorage)) return false;
      // 기다리는 동안 노선(방학 모드 등)이나 장부가 바뀌었을 수 있으니 둘 다 다시 읽는다
      const current = TP.loadRoute(localStorage, child.name, today) || route;
      const ledger = TP.readLedger(localStorage, child.name, today);
      if (ledger.bonus || !TP.doneState(current, ledger, haruDone(child, today)).every(Boolean)) return false;
      ledger.bonus = true;
      localStorage.setItem(TP.DONE_PREFIX + child.name, JSON.stringify(ledger));
      // 재화 칸은 currentTheme으로 정해지므로 아이별로 명시, 과목은 1번(로비엔 currentSubject가 없어 기본 '사회'로 가는 것을 막음)
      window.MinminRewardGrant.grant(BONUS, false, null, {
        childName: child.name, currentTheme: child.isMinseo ? '슬라임' : '마인크래프트',
        subject: TP.SUBJECTS[current.stops[0].subject] || '국어'
      });
      return true;
    } catch (e) {
      console.warn('[오늘의 길] 완주 보너스 실패:', e);
      return false;
    } finally {
      delete bonusInflight[child.name];
    }
  }

  /** 안내 모드의 큰 버튼에 지금 상태를 알린다 (꺼져 있으면 받은 쪽이 아무것도 그리지 않음, spec §17) */
  function tellGuided(child, data) {
    if (window.LobbyGuidedMode) window.LobbyGuidedMode.update(child.key, data);
  }

  function renderLoading(container, child) {
    ensureStyle();
    tellGuided(child, { loading: true });
    container.innerHTML = `<section class="tp-card ${child.isMinseo ? 'tp-minseo' : 'tp-minsu'}" aria-label="오늘의 길" aria-busy="true">
        <p class="tp-loading">🛤️ 오늘의 길을 준비하고 있어요…</p></section>`;
    container.hidden = false;
  }

  /** 3번만 어휘 캐시가 채워진 뒤 한 번 다시 고른다(1·2·4번 그대로, 3번을 아직 안 했을 때만) — spec §6-1 */
  function refreshReviewWhenReady(child, today, container, my) {
    const TP = window.TodayPath;
    const tryNow = () => {
      if (my !== token) return false;
      const route = TP.loadRoute(localStorage, child.name, today);
      if (!route || !route.reviewPending) return true;
      const done = TP.doneState(route, TP.readLedger(localStorage, child.name, today), haruDone(child, today));
      const voca = loadVoca(child.name);
      if (done[2] || !voca.length) return false;
      const next = TP.refreshReview(route, { childKey: child.key, eligible: eligibleOf(child), rooms: rooms(), voca });
      if (!next) return false;
      if (!TP.isParentSession(localStorage)) TP.saveRoute(localStorage, child.name, next);
      render(container, next, child, today);
      return true;
    };
    if (!tryNow()) Promise.resolve(window.__lobbyVocaPrefetch).catch(() => {}).then(tryNow);
  }

  async function mount(userKey) {
    const TP = window.TodayPath;
    const child = childOf(userKey);
    const container = document.getElementById(child.isMinseo ? 'todayPathMinseo' : 'todayPathMinsu');
    if (!TP || !container) return;
    const my = ++token;
    const now = Date.now();
    const today = TP.kstDate(now);
    const parent = TP.isParentSession(localStorage);
    const vacation = vacationOf(child);
    let route = TP.loadRoute(localStorage, child.name, today);
    if (TP.vacationChanged(route, vacation)) {
      // 방학 모드를 바꿨다: 그날이라도 새로 편성(보정 대상 아님), 옛 정거장 번호 완료는 지운다 (spec §15-3)
      if (!parent) TP.clearStopMarks(localStorage, child.name, today);
      route = null;
    }
    const done = route ? TP.doneState(route, TP.readLedger(localStorage, child.name, today), haruDone(child, today)) : [];
    if (route) {
      render(container, route, child, today);
      syncTodayCloudSubjects(child, today, container, my);
    }
    // 노선이 이미 있어도 고정 시간표는 하루 한 번 받아 둔다(버프 배지·다음 편성용, 코어가 실린 뒤에만)
    if (route && typeof window.fetchTimetableFromNotion === 'function') refreshTimetableOnce(today);
    if (route && !TP.shouldReplan(route, done)) {
      if (route.reviewPending && !parent) refreshReviewWhenReady(child, today, container, my);
      return;
    }
    if (!route) renderLoading(container, child);
    const jobKey = `${child.name}:${vacation}`;
    const job = inflight[jobKey] || (inflight[jobKey] = build(child, today, route, now, vacation).finally(() => { delete inflight[jobKey]; }));
    try {
      route = await job;
    } catch (e) {
      console.warn('[오늘의 길] 편성 실패:', e);
      if (my === token && !route) tellGuided(child, { failed: true });
      return;
    }
    if (my !== token) return;
    if (!route) return tellGuided(child, { failed: true });
    if (!parent) TP.saveRoute(localStorage, child.name, route); // 부모 시뮬레이터는 아이 기기 노선을 바꾸지 않음
    render(container, route, child, today);
    syncTodayCloudSubjects(child, today, container, my);
    if (route.reviewPending && !parent) refreshReviewWhenReady(child, today, container, my);
  }

  // 뒤로 가기로 돌아오면 완료 상태를 다시 읽고, 날짜가 바뀌었으면 새로 편성한다.
  // (처음 열릴 때의 pageshow는 무시 — 그때는 로비 컨트롤러가 mount를 부른다)
  window.addEventListener('pageshow', event => {
    if (event.persisted && window.__activeLobbyUser) mount(window.__activeLobbyUser);
  });

  window.LobbyTodayPath = { mount, queryStudyLog, extractTodayCloudSubjects, refreshStaticTimetable, maybeGrantBonus };
})();
