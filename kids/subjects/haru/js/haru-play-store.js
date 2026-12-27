// 온가족 놀이 도장 저장 — 전역 window.HaruPlayStore (명세: docs/haru_spec.md §9)
// 도장은 노션 학습일지 DB에 한 줄씩 쌓기만 한다. 줄 이름(ID) = 놀이도장::{아이}::{놀이id}::{KST 시각}::{표}
// 여덟 가지를 다 모은 소원권도 놀이id 자리에 wish를 쓴 한 줄이라 한 번만 나간다.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.HaruPlayStore = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';
  const HEAD = '놀이도장', WISH = 'wish', FIRST_PRIZE = 2, LEFT_MS = 60000, LATE_MS = 10 * 60000;
  const NAMES = { minseo: '민서', minsu: '민수' };

  /** 줄 이름을 읽는다. 정해진 다섯 칸이 아니면 null */
  function parse(title) {
    const [head, name, id, at, mark, ...rest] = String(title).split('::');
    if (head !== HEAD || rest.length || !mark || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(at)) return null;
    return { title, name, id, at, mark };
  }

  /**
   * child: minseo|minsu · playIds: 놀이 id 목록 · storage: localStorage
   * query(머리글) → 그 머리글로 시작하는 줄 이름 배열 · append(줄 이름, 놀이id) → 저장. 둘 다 실패하면 예외
   * give(번호, 개수, 덧붙일 값) → 'paid'|'queued'|'failed' · stamp() → KST 'YYYY-MM-DDTHH:mm:ss'
   */
  function create({ child, playIds, storage, query, append, give, stamp, now = Date.now, random = Math.random }) {
    const name = NAMES[child], prefix = `${HEAD}::${name}::`;
    const MINE = `haru_play_mine_${child}`; // { 줄 이름: 저장한 때 } 방금 저장한 줄이 노션 조회에 늦게 보이는 동안(10분)만 쓴다
    const WAIT = `haru_play_wait_${child}`; // { 놀이id: { title, paying? } } 저장이나 보상이 아직 안 끝난 것
    const read = (key, empty) => { try { return JSON.parse(storage.getItem(key)) || empty; } catch { return empty; } };
    const write = (key, value) => storage.setItem(key, JSON.stringify(value));
    const setWait = (id, value) => {
      const all = read(WAIT, {});
      if (value) all[id] = value; else delete all[id];
      write(WAIT, all);
    };
    let rows = [];

    /** 방금 저장한 줄. 오래된 것은 빼서, 노션에서 지운 도장이 이 기기에 남지 않게 한다 */
    function recent() {
      const saved = read(MINE, {});
      // 2026-12-27까지는 때 없이 줄 이름만 배열로 적었다. 줄 이름 속 시각으로 읽는다
      const list = Array.isArray(saved) ? saved.map(title => [title, Date.parse(`${parse(title)?.at}+09:00`)]) : Object.entries(saved);
      return Object.fromEntries(list.filter(([, at]) => now() - at < LATE_MS));
    }

    /** 같은 이름은 하나로 세고 시각 순서로 늘어놓는다 */
    function use(titles) {
      rows = [...new Set([...titles, ...Object.keys(recent())])].map(parse)
        .filter(row => row && row.name === name && (row.id === WISH || playIds.includes(row.id)))
        .sort((a, b) => (a.at + a.mark < b.at + b.mark ? -1 : 1));
    }
    const firstOf = id => rows.find(row => row.id === id);
    const kinds = () => playIds.filter(firstOf).length;
    const board = () => ({
      count: kinds(), total: playIds.length, wish: Boolean(firstOf(WISH)),
      plays: Object.fromEntries(playIds.map(id => {
        const days = [...new Set(rows.filter(row => row.id === id).map(row => row.at.slice(0, 10)))];
        return [id, { times: days.length, first: days[0] || '', last: days[days.length - 1] || '' }];
      }))
    });

    async function save(id) {
      const add = async title => {
        await append(title, id);
        write(MINE, { ...recent(), [title]: now() });
        use(rows.map(row => row.title));
      };
      const fresh = () => `${prefix}${id}::${stamp()}::${random().toString(36).slice(2, 8).padEnd(6, '0')}`;
      if (firstOf(id)) return add(fresh()); // 처음이 아니면 보상이 없다. 첫 도장의 남은 보상 표시(WAIT)를 덮지 않는다
      // 지난번에 저장됐는지 모르는 줄이 있으면 같은 이름으로 다시 쓴다. 이름이 같으면 두 줄이어도 한 번으로 센다
      const old = read(WAIT, {})[id], today = stamp().slice(0, 10);
      const reuse = old && !old.paying && parse(old.title)?.at.slice(0, 10) === today;
      const title = reuse ? old.title : fresh();
      setWait(id, { title }); // 못 적으면 여기서 예외: 보상을 잃거나 거듭 받지 않게 저장도 하지 않는다
      await add(title);
    }

    /** 내가 적은 줄이 그 놀이의 첫 줄이면 보상을 넣는다. 돌려주는 값: null(줄 것 없음) | 'paid' | 'queued' | 'failed' */
    async function settle(id) {
      const wait = read(WAIT, {})[id], first = firstOf(id);
      if (!wait || !rows.some(row => row.title === wait.title)) return null; // 저장됐는지 아직 모른다
      if (first.title !== wait.title) { setWait(id, null); return null; } // 처음이 아니다
      if (wait.paying && now() - wait.paying < LEFT_MS) return null; // 다른 탭이 넣는 중일 수 있다
      // 화면을 나가 끝을 못 본 지급은 한 번만 다시 넣는다. 그때는 표시부터 지워 되풀이하지 않는다
      setWait(id, wait.paying ? null : { ...wait, paying: now() });
      const result = id === WISH
        ? await give(`haru-play-${child}-${WISH}`, 0, { bonusTickets: 1 })
        : await give(`haru-play-${child}-${id}`, FIRST_PRIZE);
      setWait(id, result === 'failed' ? { title: wait.title } : null);
      return result;
    }

    /** 다 모았는데 소원권 줄이 없으면 적고 소원권을 넣는다 */
    async function claimWish() {
      if (kinds() < playIds.length) return null;
      if (!firstOf(WISH)) await save(WISH);
      return settle(WISH);
    }

    async function load() {
      use(await query(prefix));
      return board();
    }

    return {
      board, load,
      /** 이 기기에 아직 안 끝난 저장·보상이 있는지 */
      hasPending: () => Object.keys(read(WAIT, {})).length > 0,
      /** 끝나지 않은 보상과 소원권을 마저 넣는다. load 뒤에 부른다. */
      async resume() {
        for (const id of playIds) await settle(id);
        const wish = await claimWish();
        return { wish, board: board() };
      },
      /** 도장 찍기. 못 읽거나 못 저장하면 예외. → { fresh: 새로 찍었는지, prize, wish, board } */
      async stampPlay(id) {
        await load();
        const today = stamp().slice(0, 10);
        const fresh = !rows.some(row => row.id === id && row.at.slice(0, 10) === today);
        if (fresh) await save(id);
        const prize = await settle(id);
        let wish = null;
        // 도장은 이미 저장됐다. 소원권 줄만 못 적었으면 다음에 열 때 resume가 마저 한다
        try { wish = await claimWish(); } catch (error) { console.warn('[놀이 도장] 소원권은 다음에 다시 넣습니다.', error); }
        return { fresh, prize, wish, board: board() };
      }
    };
  }

  return { HEAD, WISH, NAMES, FIRST_PRIZE, parse, create };
});
