// 5분 퀘스트 단원별 숙련도 모듈 (QuestUnitMastery) — docs/quest_math_units_spec.md §9
// 아이×과목×단원별 최근 정답/오답 이력을 localStorage에 기록하고
// weak(약함) > stale(오래됨) > strong(튼튼함)으로 분류·우선 복습 배치·노션 학습설정 동기화를 담당한다.
// 타 모듈 의존성 없음(독립 동작, node require 가능).
(function (root) {
  'use strict';

  const STORAGE_KEY = 'MINMIN_UNIT_MASTERY_V1';
  const RECENT_MAX = 5;
  const STALE_DAYS = 14;
  const MAX_SEEN_IDS = 200;
  const CHILD_KO = { minsu: '민수', minseo: '민서' };
  const SUBJ_KO_MAP = { '수학': 'math', '국어': 'korean', '영어': 'english', '과학': 'science', '사회': 'society', '도덕': 'moral', '미술': 'art', '보건': 'health', '하루': 'haru' };
  const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
  const RECENT_RE = /^[01]{0,5}$/;

  function resolveStorage(s) {
    if (s !== undefined) return s;
    try { return root.localStorage || null; } catch (e) { return null; }
  }

  function kstToday() {
    const d = new Date(Date.now() + 9 * 3600000);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, '0');
    const day = String(d.getUTCDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function daysBetween(fromStr, toStr) {
    if (typeof fromStr !== 'string' || typeof toStr !== 'string') return Infinity;
    if (!DATE_RE.test(fromStr) || !DATE_RE.test(toStr)) return Infinity;
    const fromMs = Date.parse(fromStr + 'T00:00:00Z');
    const toMs = Date.parse(toStr + 'T00:00:00Z');
    if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return Infinity;
    return Math.floor((toMs - fromMs) / 86400000);
  }

  function normChild(child) {
    if (!child) return 'minsu';
    const c = String(child).trim().toLowerCase();
    if (c === 'minseo' || c === 'daughter' || c === '민서') return 'minseo';
    return 'minsu';
  }

  function normSubj(subj) {
    if (!subj) return '';
    const s = String(subj).trim();
    if (SUBJ_KO_MAP[s]) return SUBJ_KO_MAP[s];
    return s.toLowerCase();
  }

  function emptyStore() {
    return { _dirty: {}, _seen: { date: '', ids: [] } };
  }

  function readStore(storage) {
    const st = resolveStorage(storage);
    if (!st) return emptyStore();
    try {
      const raw = st.getItem(STORAGE_KEY);
      if (!raw) return emptyStore();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return emptyStore();
      if (!parsed._dirty || typeof parsed._dirty !== 'object' || Array.isArray(parsed._dirty)) {
        parsed._dirty = {};
      }
      if (!parsed._seen || typeof parsed._seen !== 'object' || !Array.isArray(parsed._seen.ids)) {
        parsed._seen = { date: '', ids: [] };
      }
      return parsed;
    } catch (e) {
      return emptyStore();
    }
  }

  function writeStore(store, storage) {
    const st = resolveStorage(storage);
    if (!st) return false;
    try {
      st.setItem(STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch (e) {
      return false;
    }
  }

  function toNonNegInt(v) {
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0) return 0;
    return Math.floor(n);
  }

  function sanitizeRecord(rec) {
    if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return null;
    const ok = toNonNegInt(rec.ok);
    const ng = toNonNegInt(rec.ng);
    const s = toNonNegInt(rec.s);
    const d = (typeof rec.d === 'string' && DATE_RE.test(rec.d)) ? rec.d : '';
    const r = (typeof rec.r === 'string' && RECENT_RE.test(rec.r)) ? rec.r : '';
    return { ok, ng, s, d, r };
  }

  function mergeRecord(local, remote, isDirty) {
    const l = sanitizeRecord(local);
    const r = sanitizeRecord(remote);
    if (!l) return r;
    if (!r) return l;

    const ok = Math.max(l.ok, r.ok);
    const ng = Math.max(l.ng, r.ng);
    let pickRemote = false;
    if (isDirty) {
      pickRemote = r.d > l.d;
    } else {
      pickRemote = (r.d > l.d) || (r.d === l.d && (r.ok + r.ng) >= (l.ok + l.ng));
    }
    const chosen = pickRemote ? r : l;
    return { ok, ng, s: chosen.s, d: chosen.d, r: chosen.r };
  }

  function extractUnitMastery(cloudRawOrObj) {
    if (!cloudRawOrObj) return null;
    let obj = cloudRawOrObj;
    if (typeof obj === 'string') {
      try { obj = JSON.parse(obj); } catch (e) { return null; }
    }
    if (obj && Array.isArray(obj.rich_text)) {
      const text = obj.rich_text
        .map(t => (t && (t.plain_text || (t.text && t.text.content))) || '')
        .join('');
      if (!text) return null;
      try { obj = JSON.parse(text); } catch (e) { return null; }
    } else if (Array.isArray(obj)) {
      const text = obj
        .map(t => (t && (t.plain_text || (t.text && t.text.content))) || '')
        .join('');
      if (!text) return null;
      try { obj = JSON.parse(text); } catch (e) { return null; }
    }
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return null;
    if (!obj.unitMastery || typeof obj.unitMastery !== 'object' || Array.isArray(obj.unitMastery)) return null;
    return obj.unitMastery;
  }

  function readCloudSubject(child, subj, storage) {
    const u = normChild(child);
    const sKey = normSubj(subj);
    const st = resolveStorage(storage);
    if (!st || !sKey) return {};
    try {
      const raw = st.getItem('MINMIN_CLOUD_SETTINGS_' + CHILD_KO[u]);
      if (!raw) return {};
      const um = extractUnitMastery(raw);
      if (!um || !um[sKey] || typeof um[sKey] !== 'object' || Array.isArray(um[sKey])) return {};
      const out = {};
      const keys = Object.keys(um[sKey]);
      for (let i = 0; i < keys.length; i += 1) {
        const clean = sanitizeRecord(um[sKey][keys[i]]);
        if (clean) out[keys[i]] = clean;
      }
      return out;
    } catch (e) {
      return {};
    }
  }

  function readSubject(child, subj, opts) {
    const o = opts || {};
    const u = normChild(child);
    const sKey = normSubj(subj);
    if (!sKey) return {};
    const store = readStore(o.storage);
    const localMap = (store[u] && store[u][sKey] && typeof store[u][sKey] === 'object') ? store[u][sKey] : {};
    const dirtyMap = (store._dirty && store._dirty[u] && typeof store._dirty[u] === 'object') ? store._dirty[u] : {};
    const cloudMap = o.skipCloud ? {} : readCloudSubject(u, sKey, o.storage);

    const out = {};
    const allKeys = new Set(Object.keys(localMap).concat(Object.keys(cloudMap)));
    allKeys.forEach(k => {
      const isDirty = Boolean(dirtyMap[`${sKey}::${k}`]);
      const merged = mergeRecord(localMap[k], cloudMap[k], isDirty);
      if (merged) out[k] = merged;
    });
    return out;
  }

  function syncFromCloud(child, cloudRawOrObj, opts) {
    const o = opts || {};
    const u = normChild(child);
    const remoteUm = extractUnitMastery(cloudRawOrObj);
    if (!remoteUm) return { synced: 0 };

    const store = readStore(o.storage);
    if (!store[u] || typeof store[u] !== 'object') store[u] = {};
    if (!store._dirty[u] || typeof store._dirty[u] !== 'object') store._dirty[u] = {};

    let synced = 0;
    const subjs = Object.keys(remoteUm);
    for (let i = 0; i < subjs.length; i += 1) {
      const subj = normSubj(subjs[i]);
      const rSubj = remoteUm[subjs[i]];
      if (!subj || !rSubj || typeof rSubj !== 'object' || Array.isArray(rSubj)) continue;
      if (!store[u][subj] || typeof store[u][subj] !== 'object') store[u][subj] = {};

      const unitKeys = Object.keys(rSubj);
      for (let j = 0; j < unitKeys.length; j += 1) {
        const uk = unitKeys[j];
        const rRec = sanitizeRecord(rSubj[uk]);
        if (!rRec) continue;
        const isDirty = Boolean(store._dirty[u][`${subj}::${uk}`]);
        const merged = mergeRecord(store[u][subj][uk], rRec, isDirty);
        if (merged) {
          store[u][subj][uk] = merged;
          synced += 1;
        }
      }
    }
    if (synced > 0) writeStore(store, o.storage);
    return { synced };
  }

  function recordOutcome(child, subj, unitKey, isCorrect, opts) {
    const o = opts || {};
    if (o.isPreview === true) return { recorded: false, reason: 'preview' };
    const sKey = normSubj(subj);
    if (!sKey || typeof unitKey !== 'string' || !unitKey.trim()) {
      return { recorded: false, reason: 'invalid' };
    }
    const u = normChild(child);
    const uk = unitKey.trim();
    const rawToday = typeof o.today === 'function' ? o.today() : o.today;
    const todayStr = (typeof rawToday === 'string' && DATE_RE.test(rawToday)) ? rawToday : kstToday();
    const store = readStore(o.storage);

    if (o.itemId !== undefined && o.itemId !== null && String(o.itemId).trim() !== '') {
      const seenKey = `${u}:${sKey}:${String(o.itemId).trim()}`;
      if (store._seen.date !== todayStr) {
        store._seen = { date: todayStr, ids: [] };
      }
      if (store._seen.ids.includes(seenKey)) {
        return { recorded: false, reason: 'duplicate_today' };
      }
      store._seen.ids.push(seenKey);
      if (store._seen.ids.length > MAX_SEEN_IDS) {
        store._seen.ids = store._seen.ids.slice(-MAX_SEEN_IDS);
      }
    }

    if (!store[u] || typeof store[u] !== 'object') store[u] = {};
    if (!store[u][sKey] || typeof store[u][sKey] !== 'object') store[u][sKey] = {};
    if (!store._dirty[u] || typeof store._dirty[u] !== 'object') store._dirty[u] = {};

    const rec = sanitizeRecord(store[u][sKey][uk]) || { ok: 0, ng: 0, s: 0, d: '', r: '' };
    if (isCorrect) {
      rec.ok += 1;
      rec.s += 1;
      rec.r = (rec.r + '1').slice(-RECENT_MAX);
    } else {
      rec.ng += 1;
      rec.s = 0;
      rec.r = (rec.r + '0').slice(-RECENT_MAX);
    }
    rec.d = todayStr;

    store[u][sKey][uk] = rec;
    store._dirty[u][`${sKey}::${uk}`] = true;
    writeStore(store, o.storage);
    return { recorded: true, record: { ...rec } };
  }

  function countOnes(r) {
    let ones = 0;
    for (let i = 0; i < r.length; i += 1) {
      if (r[i] === '1') ones += 1;
    }
    return ones;
  }

  function classify(rec, opts) {
    const o = opts || {};
    const queueCount = toNonNegInt(o.queueCount);
    const today = o.today || kstToday();
    const r = sanitizeRecord(rec);

    // 1. weak
    if (queueCount > 0) return 'weak';
    if (r) {
      if (r.r.includes('0') && r.s < 2) return 'weak';
      if (r.r.length >= 2 && (countOnes(r.r) / r.r.length) < 0.7) return 'weak';
    }

    // 2. stale
    if (!r || (r.ok + r.ng) === 0 || !r.d || daysBetween(r.d, today) >= STALE_DAYS || r.ok < 2 || r.s < 2) {
      return 'stale';
    }

    // 3. strong
    return 'strong';
  }

  function weakScore(rec, opts) {
    const o = opts || {};
    const queueCount = toNonNegInt(o.queueCount);
    const today = o.today || kstToday();
    const r = sanitizeRecord(rec);

    let score = 1 + queueCount * 4;
    if (r) {
      if (r.r.length > 0) {
        const wrongRate = 1 - (countOnes(r.r) / r.r.length);
        score += wrongRate * 5;
      }
      if (r.s === 0 && r.ng > 0) score += 2;
      if (r.d && r.d === today) score *= 0.5;
    }
    return score;
  }

  function countQueueByUnit(keys, queue) {
    const keySet = new Set(Array.isArray(keys) ? keys : []);
    const counts = {};
    if (!Array.isArray(queue)) return counts;
    for (let i = 0; i < queue.length; i += 1) {
      const entry = queue[i];
      if (!entry || !entry.unitKey || !keySet.has(entry.unitKey)) continue;
      counts[entry.unitKey] = (counts[entry.unitKey] || 0) + 1;
    }
    return counts;
  }

  function buildStatusMap(keys, masteryMap, opts) {
    const o = opts || {};
    const today = o.today || kstToday();
    const qCounts = countQueueByUnit(keys, o.queue);
    const m = (masteryMap && typeof masteryMap === 'object') ? masteryMap : {};
    const out = {};
    const list = Array.isArray(keys) ? keys : [];
    for (let i = 0; i < list.length; i += 1) {
      const k = list[i];
      out[k] = classify(m[k], { queueCount: qCounts[k] || 0, today });
    }
    return out;
  }

  function shuffle(list, rng) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  function weightedSample(items, rng) {
    const pool = items.slice();
    const out = [];
    while (pool.length > 0) {
      let total = 0;
      for (let i = 0; i < pool.length; i += 1) total += pool[i].weight;
      let target = rng() * total;
      let pickIdx = pool.length - 1;
      for (let i = 0; i < pool.length; i += 1) {
        target -= pool[i].weight;
        if (target < 0) {
          pickIdx = i;
          break;
        }
      }
      out.push(pool[pickIdx].key);
      pool.splice(pickIdx, 1);
    }
    return out;
  }

  function orderReviewKeys(reviewKeys, opts) {
    if (!Array.isArray(reviewKeys) || reviewKeys.length === 0) return null;
    const o = opts || {};
    const mastery = (o.mastery && typeof o.mastery === 'object') ? o.mastery : {};
    const qCounts = countQueueByUnit(reviewKeys, o.queue);
    const hasMastery = reviewKeys.some(k => mastery[k] != null);
    const hasQueue = Object.keys(qCounts).length > 0;
    if (!hasMastery && !hasQueue) return null;

    const today = o.today || kstToday();
    const rng = typeof o.rng === 'function' ? o.rng : Math.random;
    const deferKey = (o.excludeFirstKey && reviewKeys.length > 3 && reviewKeys.includes(o.excludeFirstKey))
      ? o.excludeFirstKey
      : null;

    const weakItems = [];
    const staleKeys = [];
    const strongKeys = [];
    for (let i = 0; i < reviewKeys.length; i += 1) {
      const k = reviewKeys[i];
      if (k === deferKey) continue;
      const rec = mastery[k];
      const qc = qCounts[k] || 0;
      const status = classify(rec, { queueCount: qc, today });
      if (status === 'weak') weakItems.push({ key: k, weight: weakScore(rec, { queueCount: qc, today }) });
      else if (status === 'stale') staleKeys.push(k);
      else strongKeys.push(k);
    }

    const weakOrder = weightedSample(weakItems, rng);
    const staleOrder = shuffle(staleKeys, rng);
    const strongOrder = shuffle(strongKeys, rng);

    const out = [];
    const takeFirst = (buckets) => {
      for (let i = 0; i < buckets.length; i += 1) {
        if (buckets[i].length > 0) return buckets[i].shift();
      }
      return null;
    };

    // 1~2번: weak 우선(부족하면 stale → strong)
    for (let slot = 0; slot < 2; slot += 1) {
      const k = takeFirst([weakOrder, staleOrder, strongOrder]);
      if (k !== null) out.push(k);
    }
    // 3번: stale → strong 우선(없으면 남은 weak)
    const k3 = takeFirst([staleOrder, strongOrder, weakOrder]);
    if (k3 !== null) out.push(k3);

    // 나머지: weak → stale → strong
    out.push(...weakOrder, ...staleOrder, ...strongOrder);
    if (deferKey !== null) out.push(deferKey);
    return out;
  }

  async function pushChanges(child, opts) {
    const o = opts || {};
    const u = normChild(child);
    const store = readStore(o.storage);
    const dirtyMap = (store._dirty && store._dirty[u] && typeof store._dirty[u] === 'object') ? store._dirty[u] : {};
    const dirtyEntries = Object.keys(dirtyMap).filter(k => dirtyMap[k] && k.includes('::'));
    if (dirtyEntries.length === 0) return { sent: 0, skipped: true };

    const savePatchFn = o.savePatchFn || (typeof root.saveLearningSettingsPatch === 'function' ? root.saveLearningSettingsPatch : null);
    if (typeof savePatchFn !== 'function') return { sent: 0, skipped: true };

    const snapshot = [];
    for (let i = 0; i < dirtyEntries.length; i += 1) {
      const entry = dirtyEntries[i];
      const idx = entry.indexOf('::');
      const subj = entry.slice(0, idx);
      const uk = entry.slice(idx + 2);
      const localRec = store[u] && store[u][subj] && sanitizeRecord(store[u][subj][uk]);
      if (localRec) snapshot.push({ entry, subj, uk, localRec });
    }
    if (snapshot.length === 0) return { sent: 0, skipped: true };

    const res = await savePatchFn({
      childName: CHILD_KO[u],
      ownKey: 'unitMastery',
      cacheTiming: 'after',
      logTag: '단원숙련도',
      merge: (currentCloud) => {
        const base = (currentCloud && typeof currentCloud === 'object' && !Array.isArray(currentCloud))
          ? { ...currentCloud }
          : {};
        const prevUm = (base.unitMastery && typeof base.unitMastery === 'object' && !Array.isArray(base.unitMastery))
          ? { ...base.unitMastery }
          : {};
        for (let i = 0; i < snapshot.length; i += 1) {
          const { subj, uk, localRec } = snapshot[i];
          const prevSubj = (prevUm[subj] && typeof prevUm[subj] === 'object' && !Array.isArray(prevUm[subj]))
            ? { ...prevUm[subj] }
            : {};
          const remoteRec = prevSubj[uk];
          prevSubj[uk] = mergeRecord(localRec, remoteRec, true);
          prevUm[subj] = prevSubj;
        }
        base.unitMastery = prevUm;
        return base;
      }
    });

    if (res && res.ok) {
      const freshStore = readStore(o.storage);
      if (freshStore._dirty && freshStore._dirty[u]) {
        for (let i = 0; i < snapshot.length; i += 1) {
          const { entry, subj, uk, localRec } = snapshot[i];
          const curRec = freshStore[u] && freshStore[u][subj] && sanitizeRecord(freshStore[u][subj][uk]);
          if (!curRec || (curRec.ok === localRec.ok && curRec.ng === localRec.ng && curRec.d === localRec.d && curRec.r === localRec.r)) {
            delete freshStore._dirty[u][entry];
          }
        }
        writeStore(freshStore, o.storage);
      }
      return { sent: snapshot.length, ok: true };
    }
    return { sent: 0, ok: false };
  }

  const api = {
    STORAGE_KEY,
    RECENT_MAX,
    STALE_DAYS,
    MAX_SEEN_IDS,
    CHILD_KO,
    kstToday,
    daysBetween,
    normChild,
    normSubj,
    sanitizeRecord,
    mergeRecord,
    readCloudSubject,
    readSubject,
    syncFromCloud,
    recordOutcome,
    classify,
    weakScore,
    buildStatusMap,
    orderReviewKeys,
    pushChanges
  };

  root.QuestUnitMastery = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
