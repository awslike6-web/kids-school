// 하루방 보상 — 전역 window.HaruReward (명세: docs/haru_spec.md §8)
// 지급은 공용 reward-grant.js가 하고(ArtReward.createGiver 재사용), 여기서는 「종류마다 하루 몇 번」 장부만 맡는다.
(function (root) {
  'use strict';
  const PER_DAY = { stamp: 3 }; // 적지 않은 종류는 하루 1번
  const kstDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()); // YYYY-MM-DD
  const childOf = () => root.currentChild === 'minsu' ? 'minsu' : 'minseo';
  const isParent = () => !root.ArtReward || root.ArtReward.isParent(localStorage);
  const toast = (text, tone) => root.MinminRewardGrant?.toast?.(text, { tone: tone || 'reward' });

  /** 보상 한 번 넣는 함수를 만든다: (번호, 개수, { bonusTickets }) → 'paid' | 'queued' | 'failed' */
  const giverFor = child => root.ArtReward.createGiver({
    child, storage: localStorage, subject: '하루',
    grant: (...args) => root.MinminRewardGrant.grant(...args)
  });

  // 장부 haru_reward_{아이} = { day, ids: { '종류:번호': 1 } } — 이 기기의 오늘 것만 본다
  const keyOf = child => `haru_reward_${child}`;
  function idsOf(child, day) {
    try {
      const book = JSON.parse(localStorage.getItem(keyOf(child)));
      return book && book.day === day && book.ids ? book.ids : {};
    } catch { return {}; }
  }
  function save(child, day, ids) {
    try { localStorage.setItem(keyOf(child), JSON.stringify({ day, ids })); return true; } catch { return false; }
  }

  // 못 넣은 보상 haru_reward_retry_{아이} = { 지급 번호: 개수 또는 'ticket'(가족 소원권 1장) }. 도장·체크인은 다시 누를 수 없으므로 하루방을 다시 열 때 넣는다
  const retryKey = child => `haru_reward_retry_${child}`;
  const retriesOf = child => { try { return JSON.parse(localStorage.getItem(retryKey(child))) || {}; } catch { return {}; } };
  function setRetry(child, entryId, prize) {
    const all = retriesOf(child);
    if (prize) all[entryId] = prize; else delete all[entryId];
    try { localStorage.setItem(retryKey(child), JSON.stringify(all)); } catch { /* 다음 기회에 */ }
  }
  /** 남은 보상을 마저 넣는다. 표시부터 지워 두 탭이 함께 넣지 않게 한다 */
  async function retry(child = childOf()) {
    if (isParent()) return;
    for (const [entryId, prize] of Object.entries(retriesOf(child))) {
      setRetry(child, entryId, 0);
      await pay(child, entryId, prize);
    }
  }

  async function pay(child, entryId, prize) {
    const ticket = prize === 'ticket';
    const result = await giverFor(child)(entryId, ticket ? 0 : prize, ticket ? { bonusTickets: 1 } : {});
    if (result === 'paid') {
      root.updateCurrencyDisplay?.();
      return toast(ticket ? '가족 소원권 1장을 받았어요!' : `${root.ArtReward.CHILDREN[child].prize} +${prize}`);
    }
    if (result === 'queued') return toast('인터넷이 연결되면 보상이 들어가요.', 'info');
    setRetry(child, entryId, prize);
    toast('보상은 하루방을 다시 열 때 넣어 줄게요.', 'info');
  }

  /**
   * 보상을 줄 차례면 장부에 먼저 적고 true, 오늘 이미 받았거나 부모 계정이면 false를 바로 돌려준다.
   * 실제 지급은 뒤에서 하고 결과는 말풍선으로 알린다. prize: 개수 또는 'ticket'(가족 소원권 1장), kind: 종류(하루 몇 번을 세는 단위), detail: 같은 종류 안의 번호
   */
  function give(prize, kind, detail = '') {
    if (isParent()) return false;
    const child = childOf(), day = kstDay(), ids = idsOf(child, day), id = `${kind}:${detail}`;
    const used = Object.keys(ids).filter(key => key.startsWith(`${kind}:`)).length;
    if (ids[id] || used >= (PER_DAY[kind] || 1)) return false;
    if (!save(child, day, { ...ids, [id]: 1 })) return false; // 장부를 못 적으면 거듭 받을 수 있다
    pay(child, `haru-${child}-${day}-${id}`, prize);
    return true;
  }

  root.HaruReward = { give, retry, giverFor, isParent, kstDay };
})(window);
