// 🏅 낸 작품 장부와 부모 도장 받기 — 전역 window.ArtStamp (명세: docs/art_studio_spec.md §12-2)
// 미술방과 스튜디오를 열 때 부모 도장을 확인해 보너스를 한 번 넣는다. 내는 일은 art-submit.js, 찍는 화면은 common_space/art_stamp.html.
(function (root, factory) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const api = factory(root, isNode ? require('./art-reward.js') : root.ArtReward);
  if (isNode) module.exports = api;
  if (root) root.ArtStamp = api;
})(typeof window !== 'undefined' ? window : null, function (root, ArtReward) {
  'use strict';

  const BONUS = 10, KEEP = 30;
  const QUEUE_MS = 7 * 86400000; // Worker 임시 보관소가 사진을 두는 기간
  const WAIT_MS = 20000;          // 응답이 없는 연결이 다른 탭의 차례까지 막지 않게
  const SENDING_MS = 120000; // 전송은 60초에 끊긴다. 그 두 배가 지난 'send'는 끝을 못 본 것이다
  const PROP = '부모 도장', WAITING = '기다림', STAMPERS = ['엄마', '아빠'];

  /**
   * 장부 art_submit_{아이} = [{ id, file, day, at, title, page, state, by, mail, told }] (새것이 앞)
   * state: 'send' 보내는 중 → 'card' 올라감 → 'wait' 도장 기다림 → 숫자(보너스를 넣기 시작한 시각) → 'done'
   * 고칠 때마다 다시 읽어 그 줄만 바꾼다(두 탭이 서로 덮어쓰지 않게).
   */
  function createLog({ child, storage }) {
    const KEY = `art_submit_${child}`;
    const all = () => { try { const list = JSON.parse(storage.getItem(KEY)); return Array.isArray(list) ? list.filter(item => item && item.id) : []; } catch { return []; } };
    const save = list => { try { storage.setItem(KEY, JSON.stringify(list.slice(0, KEEP))); return true; } catch { return false; } };
    return {
      all,
      get: id => all().find(item => item.id === id) || null,
      put: entry => save([entry, ...all().filter(item => item.id !== entry.id)]),
      set: (id, change) => save(all().map(item => item.id === id ? { ...item, ...change } : item)),
      remove: id => save(all().filter(item => item.id !== id))
    };
  }

  /** 노션 카드 읽기·쓰기. 못 읽었으면 undefined, 없으면 null */
  function createApi({ fetch, base }) {
    const call = async (path, options = {}) => {
      // familyAuthSilent: 화면을 열 때 저절로 부르므로 가족 키 창을 띄우지 않는다 (config.js)
      const response = await fetch(base + path, { familyAuthSilent: true, signal: AbortSignal.timeout(WAIT_MS), ...options, headers: { 'Content-Type': 'application/json' } });
      if (response.status === 404) return null;
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response.json();
    };
    const quiet = promise => promise.catch(() => undefined);
    return {
      // '' = 칸이 비어 있음
      async stamp(page) {
        const card = await quiet(call(`/v1/pages/${page}?force=true`));
        if (!card) return card;
        if (card.archived || card.in_trash) return null;
        const prop = card.properties && card.properties[PROP];
        return prop ? (prop.select ? prop.select.name : '') : undefined;
      },
      async setStamp(page, name) {
        const card = await quiet(call(`/v1/pages/${page}`, { method: 'PATCH', body: JSON.stringify({ properties: { [PROP]: { select: { name } } } }) }));
        return Boolean(card && card.id);
      },
      pending: id => quiet(call(`/api/pending-media?id=${encodeURIComponent(id)}`))
    };
  }

  /** 낸 작품을 하나씩 살펴 도장이 찍힌 것의 보너스를 넣고, 알릴 것 [{ title, by, result }]을 돌려준다. */
  function createCollector({ child, storage, log, api, grant, now = Date.now, locks = null }) {
    const give = ArtReward.createGiver({ child, storage, grant, now });

    // 카드에 「기다림」을 적어 부모 화면에 보이게 한다. 이미 찍힌 도장은 덮지 않는다
    async function open(entry) {
      const stamp = await api.stamp(entry.page);
      if (stamp === '' && !await api.setStamp(entry.page, WAITING)) return undefined;
      // 기다리는 사이 다른 탭이 보너스를 넣기 시작했으면 그 표시를 덮지 않는다
      const latest = log.get(entry.id);
      if (stamp !== undefined && latest && ['card', 'wait'].includes(latest.state)) log.set(entry.id, { state: stamp === null ? 'done' : 'wait' });
      return stamp;
    }
    async function award(entry, by, again) {
      // 기다리는 사이 다른 탭이 받았거나 부모 계정으로 바뀌었으면 그만둔다
      const latest = log.get(entry.id);
      if (!latest || latest.state !== entry.state || ArtReward.isParent(storage)) return null;
      if (!log.set(entry.id, { state: again ? 'done' : now(), by })) return null;
      const result = await give(`art-stamp-${entry.id}`, BONUS);
      log.set(entry.id, { state: result === 'failed' ? 'wait' : 'done' });
      return result === 'failed' ? null : { title: entry.title, by, result };
    }
    async function check(entry) {
      if (entry.state === 'done') return null;
      if (typeof entry.state === 'number') return now() - entry.state < ArtReward.LEFT_MS ? null : award(entry, entry.by, true);
      if (entry.state === 'send') {
        if (now() - entry.at < SENDING_MS) return null;
        const item = await api.pending(entry.id);
        const latest = log.get(entry.id);
        if (!latest || latest.state !== 'send' || latest.at !== entry.at) return null; // 그사이 다시 내고 있다
        // 도착하지 않았거나 다른 지역으로 접속해 안 보이는 것이다. 보관 기간이 지나면 지운다(그동안에도 다시 낼 수 있다)
        if (item === null && now() - entry.at > QUEUE_MS) log.remove(entry.id);
        if (!item || !item.notionPageId) return null;
        log.set(entry.id, { page: item.notionPageId, state: 'card' });
      }
      const ready = log.get(entry.id);
      if (!ready) return null;
      const stamp = await open(ready);
      const fresh = log.get(entry.id);
      return STAMPERS.includes(stamp) && fresh && fresh.state === 'wait' ? award(fresh, stamp, false) : null;
    }
    async function run() {
      const got = [];
      for (const entry of log.all()) {
        if (ArtReward.isParent(storage)) break;
        const item = await check(entry);
        if (item) got.push(item);
      }
      return got;
    }
    return { open, collect: () => locks ? locks.request(`art-stamp-${child}`, run) : run() };
  }

  // ---------- 축하 창 (미술방에는 스튜디오 CSS가 없어 모양을 함께 둔다) ----------
  const CSS = `
.art-stamp { width: min(400px, calc(100vw - 24px)); padding: 22px 18px 18px; border: 0; border-radius: 20px; background: #fff; color: #23262d; text-align: center; word-break: keep-all; font-family: 'Pretendard', 'Nanum Gothic', 'Malgun Gothic', sans-serif; }
.art-stamp::backdrop { background: rgb(20 24 40 / 45%); }
.art-stamp-mark { display: inline-grid; place-items: center; width: 104px; height: 104px; margin: 4px auto 10px; border: 5px double #d32f2f; border-radius: 50%; color: #d32f2f; font-size: 22px; font-weight: 800; line-height: 1.2; white-space: pre-line; transform: rotate(-10deg); }
.art-stamp p { margin: 8px 0; font-size: 17px; line-height: 1.5; }
.art-stamp .art-stamp-prize { font-weight: 800; color: #c2185b; }
.art-stamp button { width: 100%; min-height: 52px; margin-top: 10px; border: 0; border-radius: 14px; background: #2f6fed; color: #fff; font: inherit; font-size: 17px; font-weight: 700; cursor: pointer; }
@media (prefers-reduced-motion: no-preference) { .art-stamp-mark { animation: art-stamp-in .35s ease-out; } @keyframes art-stamp-in { from { opacity: 0; transform: rotate(-10deg) scale(1.8); } } }`;

  // 열린 창(미션 설명 등)이 있으면 닫힐 때까지 기다린다
  async function untilClear(doc) {
    for (let open; (open = doc.querySelector('dialog[open]'));) {
      await new Promise(resolve => open.addEventListener('close', resolve, { once: true }));
      await new Promise(resolve => setTimeout(resolve, 400));
    }
  }
  async function celebrate(got, child, doc = root.document) {
    if (!got.length) return;
    await untilClear(doc);
    const make = (tag, className, text) => Object.assign(doc.createElement(tag), { className, textContent: text });
    if (!doc.getElementById('artStampStyle')) doc.head.append(Object.assign(doc.createElement('style'), { id: 'artStampStyle', textContent: CSS }));
    const dialog = make('dialog', 'art-stamp', ''), ok = make('button', '', '고마워요!');
    const names = [...new Set(got.map(item => item.by))].join('·');
    dialog.setAttribute('aria-label', '부모님 도장');
    dialog.append(make('div', 'art-stamp-mark', `${names}\n꾹!`));
    for (const { title, by } of got) dialog.append(make('p', '', `${by}가 「${title}」에 도장을 찍었어요!`));
    dialog.append(make('p', 'art-stamp-prize', got.every(item => item.result === 'paid')
      ? `${ArtReward.CHILDREN[child].prize} ${BONUS * got.length}개를 받았어요!`
      : `${ArtReward.CHILDREN[child].prize} ${BONUS * got.length}개! 인터넷이 연결되면 다 들어가요.`));
    ok.type = 'button'; ok.autofocus = true;
    ok.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => dialog.remove());
    dialog.append(ok);
    doc.body.append(dialog);
    dialog.showModal();
  }

  /** 화면에서 쓰는 한 벌: 장부·카드·도장 확인 */
  function connect(child) {
    const storage = root.localStorage, log = createLog({ child, storage });
    const base = (root.APP_CONFIG && root.APP_CONFIG.WORKER_PROXY_URL) || 'https://minmin-notion.awslike6.workers.dev';
    const api = createApi({ fetch: (...args) => root.fetch(...args), base });
    const collector = createCollector({
      child, storage, log, api, locks: root.navigator.locks || null,
      grant: (...args) => root.MinminRewardGrant.grant(...args)
    });
    return { log, open: entry => collector.open(entry), check: async () => celebrate(await collector.collect(), child) };
  }

  return { BONUS, PROP, WAITING, STAMPERS, createLog, createApi, createCollector, celebrate, connect };
});
