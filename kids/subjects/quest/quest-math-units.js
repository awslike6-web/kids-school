// 5분 퀘스트 수학 단원 고르기 (QuestMathUnits) — docs/quest_math_units_spec.md
// 노션 CURRICULUM_DB 수학 탐구퀴즈를 불러와 단원 목록을 만들고 4+1 문제를 출제한다.
// DOM 조작 없음(순수 자료·출제 모듈). 문항 해석은 MathExplorerQuiz.buildQuizFromPages를 쓴다.
// 초안: 안티그래비티 Neon, 검토·시험·러너 연결: Claude (tests/quest-math-units.test.mjs)
(function (root) {
  'use strict';

  const CACHE_KEY = 'MINMIN_MATH_QUIZ_CACHE_V1';
  const MAX_UNITS = 6;
  const DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  const DEFAULT_DB_ID = '3e8a27115b68806d94bfc81e9b3435fa';
  const KEY_RE = /^\d-\d::\S/;
  const GRADE_RE = /^\d-\d$/;
  // 아이별로 보여 줄 학기 범위(목록·두루 복습·맛보기). 이미 저장된 범위 밖 열쇠의 출제는 막지 않는다
  const CHILD_GRADES = { minsu: { min: '2-1', max: '6-2' }, minseo: { min: '1-1', max: '2-2' } };

  // 저장소 쓰기가 실패했을 때 같은 storage 객체에 한해 메모리로 대신 들고 있는다
  let memCache = null;

  // KST 기준 오늘 날짜(YYYY-MM-DD)
  function kstToday() {
    const d = new Date(Date.now() + 9 * 3600000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function quizParser() {
    if (root.MathExplorerQuiz) return root.MathExplorerQuiz;
    if (typeof require === 'function' && typeof module !== 'undefined' && module.exports) {
      const m = require('../math/js/math_explorer-quiz.js');
      return (m && m.buildQuizFromPages ? m : root.MathExplorerQuiz) || null;
    }
    return null;
  }

  function pickFields(it) {
    return {
      id: it.id, grade: String(it.grade == null ? '' : it.grade).trim(),
      unit: String(it.unit == null ? '' : it.unit).replace(/\s+/g, ' ').trim(), title: it.title,
      q: it.q, choices: it.choices, answerIndex: it.answerIndex, explain: it.explain
    };
  }

  // ---------- 단원 열쇠 ----------
  function makeKey(grade, unit) {
    return `${grade}::${unit}`;
  }

  function isKey(v) {
    return typeof v === 'string' && KEY_RE.test(v);
  }

  function parseKey(key) {
    if (!isKey(key)) return null;
    const idx = key.indexOf('::');
    return { grade: key.slice(0, idx), unit: key.slice(idx + 2) };
  }

  function toKeys(value) {
    const raw = Array.isArray(value) ? value : (typeof value === 'string' ? value.split('|') : []);
    const out = [];
    const seen = new Set();
    for (let i = 0; i < raw.length; i += 1) {
      const k = typeof raw[i] === 'string' ? raw[i].trim() : '';
      if (isKey(k) && !seen.has(k)) {
        seen.add(k);
        out.push(k);
      }
    }
    return out;
  }

  function unitLabel(key) {
    const p = parseKey(key);
    return p ? `${p.grade} ${p.unit}` : String(key);
  }

  // ---------- 문항 검증·단원 목록 ----------
  function validItem(it) {
    return Boolean(
      it && it.id != null && String(it.id).length > 0 &&
      typeof it.grade === 'string' && GRADE_RE.test(it.grade) &&
      typeof it.unit === 'string' && it.unit.trim().length > 0 &&
      typeof it.q === 'string' && it.q.trim().length > 0 &&
      Array.isArray(it.choices) && it.choices.length >= 2 &&
      Number.isInteger(it.answerIndex) && it.answerIndex >= 0 && it.answerIndex < it.choices.length
    );
  }

  function listUnits(items) {
    const map = new Map();
    const list = Array.isArray(items) ? items : [];
    for (let i = 0; i < list.length; i += 1) {
      const it = list[i];
      if (!validItem(it)) continue;
      const key = makeKey(it.grade, it.unit);
      const cur = map.get(key);
      if (cur) cur.count += 1;
      else map.set(key, { key, grade: it.grade, unit: it.unit, count: 1 });
    }
    return Array.from(map.values()).sort((a, b) => (
      a.grade !== b.grade
        ? (a.grade < b.grade ? -1 : 1)
        : a.unit.localeCompare(b.unit, 'ko', { numeric: true })
    ));
  }

  function gradeInRange(grade, child) {
    const r = CHILD_GRADES[child] || CHILD_GRADES.minsu;
    return grade >= r.min && grade <= r.max;
  }

  function unitsForChild(units, child) {
    return (Array.isArray(units) ? units : []).filter(u => u && gradeInRange(u.grade, child));
  }

  function nextUnitKey(units, key) {
    if (!Array.isArray(units)) return null;
    const idx = units.findIndex(u => u && u.key === key);
    return idx >= 0 && idx + 1 < units.length ? units[idx + 1].key : null;
  }

  // ---------- 문항 변환·출제 ----------
  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  // 민서(초1)는 질문을 소리로 읽어 준다: 화면용 글자 실체로 바꾸기 전 원문을 말로 바꿔 싣는다.
  // 음성 쪽 cleanTextForTTS가 + = 를 지우므로 말로 바꾸고, 기호 읽는 법을 묻는 문제는 답이 들리지 않게 「기호」라고만 읽는다
  const SIGN_WORDS = { '+': '더하기', '−': '빼기', '×': '곱하기', '=': '은', '□': '네모', '○': '동그라미' };
  function speechText(raw) {
    const text = String(raw == null ? '' : raw);
    const asksReading = text.includes('읽');
    return text
      .replace(/[+−×=]/g, s => ` ${asksReading ? '기호' : SIGN_WORDS[s]} `)
      .replace(/[□○]/g, s => SIGN_WORDS[s])
      .replace(/ +/g, ' ').replace(/기호 를/g, '기호를').trim();
  }

  function withReadAloud(q, audioText) {
    return { ...q, audioText, audioLang: 'ko', autoRead: true };
  }

  function toQuestion(item, isPreview, child) {
    const unitKey = makeKey(item.grade, item.unit);
    const q = {
      id: 'mu_' + item.id,
      q: escapeHtml(item.q),
      formula: escapeHtml('📐 ' + item.grade + ' · ' + item.unit),
      options: item.choices.map(escapeHtml),
      answer: item.answerIndex,
      hint: escapeHtml(item.explain || ''),
      source: 'notion_math_unit',
      subject: 'math',
      targetChild: child === 'minseo' ? 'minseo' : 'minsu',
      unitKey
    };
    if (isPreview) q.isPreview = true;
    return child === 'minseo' ? withReadAloud(q, speechText(item.q)) : q;
  }

  function shuffle(list, rand) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function cloneQuestion(q) {
    return { ...q, options: Array.isArray(q.options) ? q.options.slice() : q.options };
  }

  function resolveGen(o) {
    if (o && o.gen !== undefined) return o.gen;
    return root.QuestMathGen || null;
  }

  function resolveMasteryMod(o) {
    if (o && o.masteryMod !== undefined) return o.masteryMod;
    return root.QuestUnitMastery || null;
  }

  function isMathUnitSource(src) {
    return src === 'notion_math_unit' || src === 'core_math_gen';
  }

  function buildQuest(opts) {
    const o = opts || {};
    const valid = (Array.isArray(o.items) ? o.items : []).filter(validItem);
    const byKey = new Map();
    for (let i = 0; i < valid.length; i += 1) {
      const it = valid[i];
      const k = makeKey(it.grade, it.unit);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(it);
    }
    const child = o.child === 'minseo' ? 'minseo' : 'minsu';
    const gen = child === 'minseo' ? null : resolveGen(o); // 무한 생성기는 3학년 이상 단원·민수 전용
    const hasGenFn = Boolean(gen && typeof gen.hasGenerator === 'function');
    const activeKeys = toKeys(o.keys).filter(k => byKey.has(k) || (hasGenFn && gen.hasGenerator(k)));
    if (!activeKeys.length) return null;
    const usesGen = hasGenFn && activeKeys.some(k => gen.hasGenerator(k));

    const rand = typeof o.rng === 'function' ? o.rng : Math.random;
    const isValid = typeof o.isValid === 'function' ? o.isValid : () => true;
    const brand = o.brand || '수학';
    const queue = Array.isArray(o.queue) ? o.queue : [];

    const pools = new Map();
    for (let i = 0; i < activeKeys.length; i += 1) {
      const k = activeKeys[i];
      pools.set(k, shuffle(byKey.get(k) || [], rand));
    }
    const order = shuffle(activeKeys, rand);
    const usedIds = new Set();
    const usedQs = new Set();
    let turn = 0;

    function pickFromNotion(k) {
      const pool = pools.get(k);
      while (pool && pool.length) {
        const it = pool.pop();
        const qid = 'mu_' + it.id;
        if (!usedIds.has(qid) && !usedQs.has(escapeHtml(it.q))) {
          const qObj = toQuestion(it, false, child);
          usedIds.add(qid);
          usedQs.add(qObj.q);
          return qObj;
        }
      }
      return null;
    }

    function genDedupKey(q) {
      return q && q.formula ? (q.q + '|' + q.formula) : (q ? q.q : '');
    }

    function pickFromGen(k, isPreview) {
      if (!usesGen || !gen.hasGenerator(k)) return null;
      const gq = gen.generateOne(k, { rng: rand, usedQs, isPreview: Boolean(isPreview) });
      const dkey = genDedupKey(gq);
      if (gq && !usedIds.has(gq.id) && !usedQs.has(dkey)) {
        usedIds.add(gq.id);
        usedQs.add(dkey);
        return gq;
      }
      return null;
    }

    function pickNext() {
      for (let tries = 0; tries < order.length; tries += 1) {
        const k = order[turn % order.length];
        turn += 1;
        const fromNotion = pickFromNotion(k);
        if (fromNotion) return fromNotion;
        if (usesGen) {
          const fromGen = pickFromGen(k, false);
          if (fromGen) return fromGen;
        }
      }
      return null;
    }

    const questions = [];
    // 1~3번: 생성기가 없는 경우 기존 경로와 동일, 있는 경우 1·2번 생성기 우선 / 3번 노션 우선
    if (!usesGen) {
      for (let i = 0; i < 3; i += 1) {
        const q = pickNext();
        if (q) questions.push(q);
      }
    } else {
      for (let i = 0; i < 3; i += 1) {
        const k = order[turn % order.length];
        turn += 1;
        const q = i < 2
          ? (pickFromGen(k, false) || pickFromNotion(k) || pickNext())
          : (pickFromNotion(k) || pickFromGen(k, false) || pickNext());
        if (q) questions.push(q);
      }
    }

    // 4번: 오답 큐의 유효 문항(없으면 안 낸 문항)
    const activeSet = new Set(activeKeys);
    let q4 = null;
    for (let i = 0; i < queue.length; i += 1) {
      const entry = queue[i];
      if (!entry || !isMathUnitSource(entry.source)) continue;
      if (!activeSet.has(entry.unitKey) || !isValid(entry)) continue;
      const entryKey = entry.source === 'core_math_gen' ? genDedupKey(entry) : entry.q;
      if (usedIds.has(entry.id) || usedQs.has(entryKey)) continue;
      q4 = cloneQuestion(entry);
      delete q4.isPreview; // 맛보기에서 틀려 큐에 들어온 문항도 4번에서는 보통 문항
      if (child === 'minseo' && q4.audioText) q4 = withReadAloud(q4, q4.audioText); // 큐에는 audioText만 남는다
      usedIds.add(q4.id);
      usedQs.add(entryKey);
      break;
    }
    if (!q4) q4 = pickNext();
    if (q4) questions.push(q4);

    // 5번: 차례가 가장 뒤인 단원의 다음 단원 맛보기(없으면 안 낸 문항)
    const units = unitsForChild(listUnits(valid), child);
    const unitIndex = new Map(units.map((u, idx) => [u.key, idx]));
    let lastKey = activeKeys[0];
    let maxIdx = unitIndex.has(lastKey) ? unitIndex.get(lastKey) : -1;
    for (let i = 1; i < activeKeys.length; i += 1) {
      const idx = unitIndex.has(activeKeys[i]) ? unitIndex.get(activeKeys[i]) : -1;
      if (idx > maxIdx) {
        maxIdx = idx;
        lastKey = activeKeys[i];
      }
    }
    const nextKey = nextUnitKey(units, lastKey);
    let q5 = null;
    if (nextKey && byKey.has(nextKey)) {
      const nextPool = shuffle(byKey.get(nextKey), rand);
      for (let i = 0; i < nextPool.length; i += 1) {
        const qid = 'mu_' + nextPool[i].id;
        if (!usedIds.has(qid) && !usedQs.has(escapeHtml(nextPool[i].q))) {
          q5 = toQuestion(nextPool[i], true, child);
          usedIds.add(qid);
          usedQs.add(q5.q);
          break;
        }
      }
    }
    if (!q5 && usesGen && nextKey && gen.hasGenerator(nextKey)) {
      q5 = pickFromGen(nextKey, true);
    }
    if (!q5) q5 = pickNext();
    if (q5) questions.push(q5);

    // 5개가 안 되면 안 낸 문항 → 이미 낸 문항 복사 순으로 채움
    while (questions.length < 5) {
      const extra = pickNext();
      if (!extra) break;
      questions.push(extra);
    }
    let dupIdx = 0;
    while (questions.length < 5 && questions.length > 0) {
      questions.push(cloneQuestion(questions[dupIdx % questions.length]));
      dupIdx += 1;
    }

    const title = activeKeys.length === 1
      ? `${brand} · ${unitLabel(activeKeys[0])}`
      : `${brand} · 수학 단원 ${activeKeys.length}개 섞기`;
    return { title, keys: activeKeys, questions };
  }

  // ---------- 보관·노션 조회 ----------
  function resolveStorage(s) {
    if (s !== undefined) return s;
    try { return root.localStorage || null; } catch (e) { return null; }
  }

  function readCache(storage) {
    const st = resolveStorage(storage);
    if (st) {
      try {
        const raw = st.getItem(CACHE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed.date === 'string' && Array.isArray(parsed.items)) {
            memCache = { storage: st, date: parsed.date, items: parsed.items, failed: false };
            return { date: parsed.date, items: parsed.items };
          }
        }
      } catch (e) {}
    }
    if (memCache && memCache.storage === st && memCache.failed) {
      return { date: memCache.date, items: memCache.items };
    }
    return null;
  }

  function writeCache(storage, date, items) {
    const st = resolveStorage(storage);
    let failed = !st;
    if (st) {
      try { st.setItem(CACHE_KEY, JSON.stringify({ date, items })); } catch (e) {
        failed = true;
        try { st.removeItem(CACHE_KEY); } catch (e2) {} // 옛 보관본이 새 목록(memCache)을 가리지 않게
      }
    }
    memCache = { storage: st, date, items, failed };
  }

  async function fetchAll(opts) {
    const o = opts || {};
    const fetchFn = o.fetchImpl || (typeof root.fetch === 'function' ? root.fetch.bind(root) : null);
    const maxPages = o.maxPages || 15;
    if (typeof fetchFn !== 'function') throw new Error('fetch 없음');
    const parser = quizParser();
    if (!parser || typeof parser.buildQuizFromPages !== 'function') {
      throw new Error('MathExplorerQuiz 없음');
    }
    const cfg = (root.APP_CONFIG && typeof root.APP_CONFIG === 'object') ? root.APP_CONFIG : {};
    const url = (cfg.WORKER_PROXY_URL || DEFAULT_PROXY) +
      '/v1/databases/' + (cfg.CURRICULUM_DB_ID || DEFAULT_DB_ID) + '/query';

    const allPages = [];
    let cursor = null;
    let pageCount = 0;
    while (true) {
      pageCount += 1;
      if (pageCount > maxPages) throw new Error('최대 쪽 수 초과');
      const body = {
        page_size: 100,
        filter: {
          and: [
            { property: '과목', select: { equals: '수학' } },
            { property: '구역', select: { equals: '탐구퀴즈' } }
          ]
        }
      };
      if (cursor) body.start_cursor = cursor;
      const res = await fetchFn(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'err'));
      const data = await res.json();
      // 반쪽 목록을 하루 동안 보관하지 않도록 이상한 응답은 실패로 본다
      if (!data || !Array.isArray(data.results)) throw new Error('노션 응답에 results 없음');
      for (let i = 0; i < data.results.length; i += 1) allPages.push(data.results[i]);
      if (!data.has_more) break;
      if (!data.next_cursor) throw new Error('노션 응답에 next_cursor 없음');
      cursor = data.next_cursor;
    }
    return parser.buildQuizFromPages(allPages).map(pickFields);
  }

  async function refresh(opts) {
    const o = opts || {};
    const todayFn = typeof o.today === 'function' ? o.today : kstToday;
    try {
      const items = await fetchAll({ fetchImpl: o.fetchImpl });
      if (Array.isArray(items) && items.length > 0) {
        writeCache(o.storage, todayFn(), items);
        return items;
      }
      return null;
    } catch (e) {
      return null;
    }
  }

  async function loadItems(opts) {
    const o = opts || {};
    const force = Boolean(o.force);
    const budgetMs = o.budgetMs !== undefined ? o.budgetMs : 8000;
    const todayFn = typeof o.today === 'function' ? o.today : kstToday;
    const cached = readCache(o.storage);
    const nowDate = todayFn();

    if (!force && cached && cached.date === nowDate) {
      return { items: cached.items, from: 'cache' };
    }
    if (!force && cached) {
      refresh({ fetchImpl: o.fetchImpl, storage: o.storage, today: todayFn });
      return { items: cached.items, from: 'stale' };
    }

    let timer = null;
    const job = refresh({ fetchImpl: o.fetchImpl, storage: o.storage, today: todayFn });
    const timeout = new Promise(resolve => {
      timer = setTimeout(() => resolve(null), budgetMs);
    });
    const fresh = await Promise.race([job, timeout]);
    if (timer !== null) clearTimeout(timer);
    if (fresh && fresh.length) return { items: fresh, from: 'notion' };
    if (cached && cached.items) return { items: cached.items, from: 'stale' };
    return null;
  }

  function hasMissingKey(items, keys) {
    const present = new Set();
    for (let i = 0; i < items.length; i += 1) {
      if (validItem(items[i])) present.add(makeKey(items[i].grade, items[i].unit));
    }
    return keys.some(k => !present.has(k));
  }

  async function loadQuest(unitValue, opts) {
    const keys = toKeys(unitValue);
    if (!keys.length) return null;
    const o = opts || {};
    let loaded = await loadItems({
      force: false, budgetMs: o.budgetMs,
      fetchImpl: o.fetchImpl, storage: o.storage, today: o.today
    });
    // 담은 단원이 보관본에 없으면(오늘 새로 등록·담음) 한 번 새로 받는다. 노션에서 지운 단원 때문에
    // 매 판 기다리지 않게 강제 조회는 하루 한 번만 (CACHE_KEY + '_RETRY' = 그 날짜)
    const st = resolveStorage(o.storage);
    const todayFn = typeof o.today === 'function' ? o.today : kstToday;
    let retriedToday = false;
    try { retriedToday = !!st && st.getItem(CACHE_KEY + '_RETRY') === todayFn(); } catch (e) {}
    if (loaded && loaded.from !== 'notion' && !retriedToday && hasMissingKey(loaded.items, keys)) {
      try { if (st) st.setItem(CACHE_KEY + '_RETRY', todayFn()); } catch (e) {}
      const retried = await loadItems({
        force: true, budgetMs: o.budgetMs,
        fetchImpl: o.fetchImpl, storage: o.storage, today: o.today
      });
      if (retried && retried.items) loaded = retried;
    }
    const gen = o.child === 'minseo' ? null : resolveGen(o);
    const items = (loaded && Array.isArray(loaded.items)) ? loaded.items : [];
    const hasGenMatch = Boolean(gen && typeof gen.hasGenerator === 'function' && keys.some(k => gen.hasGenerator(k)));
    if (!items.length && !hasGenMatch) return null;
    return buildQuest({
      items, keys, queue: o.queue,
      rng: o.rng, isValid: o.isValid, brand: o.brand, gen, child: o.child
    });
  }

  // ---------- 두루 복습 출제 (2단계: 2-1 ~ 현재 학기 전체에서 골고루 5문제) ----------
  function buildReviewQuest(opts) {
    const o = opts || {};
    const valid = (Array.isArray(o.items) ? o.items : []).filter(validItem);
    const child = 'minsu'; // 두루 복습은 민수 화면에만 있다
    const gen = resolveGen(o);
    const hasGenFn = Boolean(gen && typeof gen.hasGenerator === 'function');

    const rawMax = typeof o.maxGrade === 'string' ? o.maxGrade.trim() : '';
    const hasMax = GRADE_RE.test(rawMax);
    const scoped = valid.filter(it => gradeInRange(it.grade, child) && (!hasMax || it.grade <= rawMax));
    const appliedMax = hasMax ? rawMax : null;

    const allGenKeys = (hasGenFn && Array.isArray(gen.SUPPORTED_KEYS))
      ? gen.SUPPORTED_KEYS.filter(k => gen.hasGenerator(k))
      : [];
    const scopedGenKeys = allGenKeys.filter(k => {
      const p = parseKey(k);
      return p && (!hasMax || p.grade <= rawMax);
    });
    if (!scoped.length && !scopedGenKeys.length) return null;
    const usesGen = scopedGenKeys.length > 0;

    const byKey = new Map();
    for (let i = 0; i < scoped.length; i += 1) {
      const it = scoped[i];
      const k = makeKey(it.grade, it.unit);
      if (!byKey.has(k)) byKey.set(k, []);
      byKey.get(k).push(it);
    }
    const notionKeys = listUnits(scoped).map(u => u.key);
    const reviewKeys = usesGen
      ? Array.from(new Set(notionKeys.concat(scopedGenKeys))).sort((a, b) => {
          const pa = parseKey(a);
          const pb = parseKey(b);
          if (!pa || !pb) return a < b ? -1 : 1;
          return pa.grade !== pb.grade
            ? (pa.grade < pb.grade ? -1 : 1)
            : pa.unit.localeCompare(pb.unit, 'ko', { numeric: true });
        })
      : notionKeys;
    if (!reviewKeys.length) return null;

    const rand = typeof o.rng === 'function' ? o.rng : Math.random;
    const isValid = typeof o.isValid === 'function' ? o.isValid : () => true;
    const brand = o.brand || '수학';
    const queue = Array.isArray(o.queue) ? o.queue : [];

    const pools = new Map();
    for (let i = 0; i < reviewKeys.length; i += 1) {
      pools.set(reviewKeys[i], shuffle(byKey.get(reviewKeys[i]) || [], rand));
    }
    const activeSet = new Set(reviewKeys);
    const q4Candidate = queue.find(entry => entry && isMathUnitSource(entry.source) && activeSet.has(entry.unitKey) && isValid(entry)) || null;
    const masteryMod = resolveMasteryMod(o);
    const mastery = (o.mastery && typeof o.mastery === 'object') ? o.mastery : null;
    const hasMastery = Boolean(mastery && Object.keys(mastery).length > 0);
    const excludeFirstKey = (q4Candidate && reviewKeys.length > 3) ? q4Candidate.unitKey : null;
    const orderedKeys = (masteryMod && typeof masteryMod.orderReviewKeys === 'function' && (hasMastery || q4Candidate))
      ? masteryMod.orderReviewKeys(reviewKeys, { mastery, queue, today: o.today || kstToday(), rng: rand, excludeFirstKey })
      : null;
    const order = Array.isArray(orderedKeys) ? orderedKeys : shuffle(reviewKeys, rand);
    const usedIds = new Set();
    const usedQs = new Set();
    let turn = 0;

    function pickFromNotion(k) {
      const pool = pools.get(k);
      while (pool && pool.length) {
        const it = pool.pop();
        const qid = 'mu_' + it.id;
        if (!usedIds.has(qid) && !usedQs.has(escapeHtml(it.q))) {
          const qObj = toQuestion(it, false, child);
          usedIds.add(qid);
          usedQs.add(qObj.q);
          return qObj;
        }
      }
      return null;
    }

    function genDedupKey(q) {
      return q && q.formula ? (q.q + '|' + q.formula) : (q ? q.q : '');
    }

    function pickFromGen(k, isPreview) {
      if (!usesGen || !gen.hasGenerator(k)) return null;
      const gq = gen.generateOne(k, { rng: rand, usedQs, isPreview: Boolean(isPreview) });
      const dkey = genDedupKey(gq);
      if (gq && !usedIds.has(gq.id) && !usedQs.has(dkey)) {
        usedIds.add(gq.id);
        usedQs.add(dkey);
        return gq;
      }
      return null;
    }

    function pickNext() {
      for (let tries = 0; tries < order.length; tries += 1) {
        const k = order[turn % order.length];
        turn += 1;
        const fromNotion = pickFromNotion(k);
        if (fromNotion) return fromNotion;
        if (usesGen) {
          const fromGen = pickFromGen(k, false);
          if (fromGen) return fromGen;
        }
      }
      return null;
    }

    const questions = [];
    // 1~3번: 생성기 없으면 기존 경로 그대로, 있으면 1·2번 생성기 우선 / 3번 노션 우선
    if (!usesGen) {
      for (let i = 0; i < 3; i += 1) {
        const q = pickNext();
        if (q) questions.push(q);
      }
    } else {
      for (let i = 0; i < 3; i += 1) {
        const k = order[turn % order.length];
        turn += 1;
        const q = i < 2
          ? (pickFromGen(k, false) || pickFromNotion(k) || pickNext())
          : (pickFromNotion(k) || pickFromGen(k, false) || pickNext());
        if (q) questions.push(q);
      }
    }

    // 4번: 범위 내 오답 큐 우선 (없으면 안 나온 단원에서 1문항)
    let q4 = null;
    for (let i = 0; i < queue.length; i += 1) {
      const entry = queue[i];
      if (!entry || !isMathUnitSource(entry.source)) continue;
      if (!activeSet.has(entry.unitKey) || !isValid(entry)) continue;
      const entryKey = entry.source === 'core_math_gen' ? genDedupKey(entry) : entry.q;
      if (usedIds.has(entry.id) || usedQs.has(entryKey)) continue;
      q4 = cloneQuestion(entry);
      delete q4.isPreview;
      usedIds.add(q4.id);
      usedQs.add(entryKey);
      break;
    }
    if (!q4) q4 = pickNext();
    if (q4) questions.push(q4);

    // 5번: maxGrade 초과 단원이 있으면 다음 학기 맛보기 1문항, 없으면 범위 내 안 낸 단원
    let q5 = null;
    if (appliedMax) {
      const allUnits = listUnits(valid);
      const nextUnit = allUnits.find(u => u.grade > appliedMax);
      if (nextUnit) {
        const nextItems = shuffle(valid.filter(it => makeKey(it.grade, it.unit) === nextUnit.key), rand);
        for (let i = 0; i < nextItems.length; i += 1) {
          const qid = 'mu_' + nextItems[i].id;
          if (!usedIds.has(qid) && !usedQs.has(escapeHtml(nextItems[i].q))) {
            q5 = toQuestion(nextItems[i], true, child);
            usedIds.add(qid);
            usedQs.add(q5.q);
            break;
          }
        }
      } else if (usesGen) {
        const nextGenKey = allGenKeys.find(k => {
          const p = parseKey(k);
          return p && p.grade > appliedMax;
        });
        if (nextGenKey) q5 = pickFromGen(nextGenKey, true);
      }
    }
    if (!q5) q5 = pickNext();
    if (q5) questions.push(q5);

    while (questions.length < 5) {
      const extra = pickNext();
      if (!extra) break;
      questions.push(extra);
    }
    let dupIdx = 0;
    while (questions.length < 5 && questions.length > 0) {
      questions.push(cloneQuestion(questions[dupIdx % questions.length]));
      dupIdx += 1;
    }

    const title = appliedMax
      ? `${brand} · 수학 두루 복습 (~${appliedMax})`
      : `${brand} · 수학 두루 복습`;
    return { title, keys: reviewKeys, questions, mode: 'review', maxGrade: appliedMax };
  }

  async function loadReviewQuest(opts) {
    const o = opts || {};
    const loaded = await loadItems({
      force: false, budgetMs: o.budgetMs,
      fetchImpl: o.fetchImpl, storage: o.storage, today: o.today
    });
    const gen = resolveGen(o);
    const items = (loaded && Array.isArray(loaded.items)) ? loaded.items : [];
    const hasGenKeys = Boolean(gen && Array.isArray(gen.SUPPORTED_KEYS) && gen.SUPPORTED_KEYS.length > 0);
    if (!items.length && !hasGenKeys) return null;
    return buildReviewQuest({
      items, maxGrade: o.maxGrade, queue: o.queue,
      rng: o.rng, isValid: o.isValid, brand: o.brand, gen,
      mastery: o.mastery, today: o.today, masteryMod: o.masteryMod
    });
  }

  // 러너용(quest-runner.js bootQuest): 수학 설정값이 열쇠이거나(두 아이) 민수 두루 복습(mathMode=review)일 때 노션 퀴즈 4+1 판으로 바꾼다.
  // 보관본이 있으면 바로, 없으면 최대 8초. 못 받으면 받은 quest(정적 출제)를 그대로 돌려준다
  async function swapRunnerQuest(ctx) {
    const c = ctx || {};
    const child = c.isMinseo ? 'minseo' : 'minsu';
    const isReview = child === 'minsu' && c.mathMode === 'review';
    if (c.subj !== 'math' || !c.quest) return c.quest;
    if (!isReview && !toKeys(c.unit).length) return c.quest;
    try {
      const commonOpts = {
        queue: typeof root.getAdaptiveQueue === 'function' ? root.getAdaptiveQueue(child, 'math') : [],
        child,
        isValid: q => (typeof root.isValidQuestionForChild === 'function' ? root.isValidQuestionForChild(child, 'math', q) : true),
        brand: String(c.quest.title || '').split(' · ')[0]
      };
      const mq = isReview
        ? await loadReviewQuest({
            ...commonOpts,
            maxGrade: c.maxGrade,
            mastery: (root.QuestUnitMastery && typeof root.QuestUnitMastery.readSubject === 'function')
              ? root.QuestUnitMastery.readSubject('minsu', 'math') // 두루 복습은 민수·수학만
              : undefined
          })
        : await loadQuest(c.unit, commonOpts);
      if (!mq || !mq.questions.length) return c.quest;
      const shuffleFn = typeof root.withShuffledOptions === 'function' ? root.withShuffledOptions : q => q;
      return { title: mq.title, icon: c.quest.icon, questions: mq.questions.map(shuffleFn) };
    } catch (e) {
      if (root.console) root.console.warn('[수학 단원 고르기] 노션 퀴즈를 못 받아 기본 수학 퀘스트로 출제합니다:', e && e.message);
      return c.quest;
    }
  }

  const api = {
    CACHE_KEY, MAX_UNITS,
    makeKey, parseKey, isKey, toKeys, unitLabel,
    CHILD_GRADES, unitsForChild, validItem, listUnits, nextUnitKey,
    escapeHtml, speechText, toQuestion, buildQuest, buildReviewQuest,
    readCache, fetchAll, refresh, loadItems, loadQuest, loadReviewQuest, swapRunnerQuest
  };
  root.QuestMathUnits = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
