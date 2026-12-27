// 💎 미술 미션 보상 — 전역 window.ArtReward (명세: docs/art_studio_spec.md §12-1)
// 완성마다 5개, 같은 미션은 하루 한 번, 하루 두 미션까지. 지급은 공용 reward-grant.js가 하고, 여기서는 하루 장부만 맡는다.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtReward = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const AMOUNT = 5, PER_DAY = 2;
  const QUEUE_KEY = 'MINMIN_REWARD_QUEUE_V1'; // reward-grant.js가 인터넷이 끊겼을 때 넣어 두는 곳
  const PARENTS = ['아빠', '엄마', '어른', 'admin']; // reward-grant.js와 같은 목록
  // 지급 코드가 민수·마인크래프트면 다이아몬드, 그 밖은 하리보 젤리 칸을 고른다
  const CHILDREN = {
    minsu: { childName: '민수', currentTheme: '마인크래프트', prize: '💎 다이아몬드' },
    minseo: { childName: '민서', currentTheme: '슬라임', prize: '🍬 하리보 젤리' }
  };

  const LEFT_MS = 60000; // 이만큼 지나도 끝이 안 적힌 지급은 화면을 나간 것으로 본다

  const parseOf = (storage, key) => { try { return JSON.parse(storage.getItem(key)) || {}; } catch { return {}; } };
  const isParent = storage => { try { return PARENTS.includes(storage.getItem('currentUserName')); } catch { return false; } };

  /** 보상 한 번 넣기: (번호, 개수, 덧붙일 값) → 'paid' | 'queued'(끊겨서 대기열에 있음) | 'failed'. 같은 번호가 대기열에 있으면 또 넣지 않는다. */
  function createGiver({ child, storage, grant, now = Date.now, subject = '미술' }) {
    const who = CHILDREN[child], queued = entryId => Boolean(parseOf(storage, QUEUE_KEY)[entryId]);
    return async (entryId, amount, extra = {}) => {
      if (queued(entryId)) return 'queued';
      try {
        if (await grant(amount, true, null, { ...extra, id: entryId, childName: who.childName, currentTheme: who.currentTheme, subject, createdAt: now() })) return 'paid';
      } catch { /* 아래에서 못 넣은 것으로 본다 */ }
      return queued(entryId) ? 'queued' : 'failed';
    };
  }

  /**
   * grant: MinminRewardGrant.grant · today(): 'YYYY-MM-DD' · now(): 밀리초
   * 장부 art_reward_{아이} = { day, ids: { 미션id: 시작한 시각(넣는 중) | 'done' } } — 이 기기의 오늘 것만 본다.
   */
  function create({ child, storage, today, grant, now = Date.now }) {
    const KEY = `art_reward_${child}`, who = CHILDREN[child], parse = key => parseOf(storage, key);
    const give = createGiver({ child, storage, grant, now });
    const idsOf = day => { const book = parse(KEY); return book.day === day && book.ids ? book.ids : {}; };
    const save = (day, ids) => { try { storage.setItem(KEY, JSON.stringify({ day, ids })); return true; } catch { return false; } };

    async function pay(day, id) {
      const result = await give(`art-${child}-${day}-${id}`, AMOUNT);
      const ids = idsOf(day);
      if (result !== 'failed') ids[id] = 'done'; else delete ids[id]; // 못 넣었으면 다시 받을 수 있다
      if (parse(KEY).day === day) save(day, ids); // 자정을 넘겨 끝난 지급이 새날 장부를 건드리지 않게
      if (result === 'paid') return `${who.prize} ${AMOUNT}개를 받았어요! (오늘 ${Object.keys(ids).length}/${PER_DAY})`;
      return result === 'queued' ? '인터넷이 연결되면 보상이 들어가요.' : '지금은 보상을 넣지 못했어요.';
    }
    return {
      /** 완성 창에 적을 글을 돌려준다. 기다리기 전에 장부부터 적어 잇달아 완성해도 한도를 넘지 않는다. */
      async give(id) {
        if (isParent(storage)) return '부모님 계정이라 보상은 넣지 않았어요.';
        const day = today(), ids = idsOf(day);
        if (ids[id]) return '이 미션의 보상은 오늘 이미 받았어요.';
        if (Object.keys(ids).length >= PER_DAY) return '오늘 미션 보상을 다 받았어요. 내일 또 받을 수 있어요.';
        // 장부를 못 적으면 거듭 받을 수 있으므로 지급하지 않는다
        if (!save(day, { ...ids, [id]: now() })) return '지금은 보상을 넣지 못했어요.';
        return pay(day, id);
      },
      /** 넣는 중에 화면을 나가 끝을 보지 못한 보상을 한 번만 다시 넣는다. 먼저 done으로 적어 두 번 되풀이하지 않는다. */
      async resume() {
        if (isParent(storage)) return;
        const day = today();
        for (const [id, state] of Object.entries(idsOf(day))) {
          if (state === 'done' || now() - state < LEFT_MS) continue; // 다른 탭이 지금 넣는 중일 수 있다
          if (save(day, { ...idsOf(day), [id]: 'done' })) await pay(day, id);
        }
      }
    };
  }

  return { AMOUNT, PER_DAY, LEFT_MS, CHILDREN, isParent, createGiver, create };
});
