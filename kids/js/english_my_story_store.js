// 나만의 이야기책 책장 — 전역 window.MyStoryStore (명세: docs/english_spec.md §10)
// 책 한 권은 노션 학습일지 DB의 한 줄이다. 줄 이름(ID) = 이야기책::{아이}::{단원}::{KST 시각}::{고른 블록}::{표}
// 완성하면 이 기기에 먼저 적고 노션에 올린다. 하루의 첫 책에만 보상을 넣는다.
(function (root) {
  'use strict';
  const HEAD = '이야기책', PRIZE = 3, LEFT_MS = 60000, LATE_MS = 10 * 60000;
  const NAMES = { minseo: '민서', minsu: '민수' };

  function parse(title) {
    const [head, name, unit, at, code, mark, ...rest] = String(title).split('::');
    if (head !== HEAD || rest.length || !mark || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(at)) return null;
    return { title, name, unit, at, code, mark };
  }

  /**
   * child: minseo|minsu · storage: localStorage · valid(저장 글자) → 읽을 수 있는 책인지
   * query(머리글) → 줄 이름 배열 · append(줄 이름, 저장 글자) → 노션에 쓰기. 둘 다 실패하면 예외
   * give(번호, 개수) → 'paid'|'queued'|'failed' · stamp() → KST 'YYYY-MM-DDTHH:mm:ss'
   */
  function create({ child, unit, storage, valid, query, append, give, stamp, now = Date.now, random = Math.random }) {
    const name = NAMES[child], prefix = `${HEAD}::${name}::`; // 보상이 단원과 상관없이 하루 한 번이라 모든 단원을 함께 읽는다
    // unsent: 노션에 올렸는지 확인 못 한 책 · mine: 방금 올린 책과 그 시각(조회에 늦게 보이는 동안만 쓴다) · pay: { 날짜: { title, paying? } } · done: 마지막으로 보상을 받은 날
    const KEY = `my_story_${child}`;
    const book = () => { try { return { unsent: [], mine: {}, pay: {}, ...JSON.parse(storage.getItem(KEY)) }; } catch { return { unsent: [], mine: {}, pay: {} }; } };
    const edit = change => { const all = book(); change(all); storage.setItem(KEY, JSON.stringify(all)); };
    let known = [], running = null;

    /** 노션에 올라간 줄: 조회한 것 + 방금 올려서 아직 안 보일 수 있는 것 */
    const sent = () => { const { mine } = book(); return [...new Set([...known, ...Object.keys(mine).filter(title => now() - mine[title] < LATE_MS)])]; };
    /** 이 단원 책장 (새 책이 앞). 올라간 줄 + 아직 못 올린 줄 */
    function books() {
      const { unsent } = book();
      return [...new Set([...sent(), ...unsent])].map(parse)
        .filter(row => row && row.name === name && row.unit === unit && valid(row.code))
        .map(row => ({ ...row, unsent: unsent.includes(row.title) }))
        .sort((a, b) => (a.at + a.mark < b.at + b.mark ? 1 : -1));
    }

    /** 올리기 직전: 다른 책이 그날 먼저 올라가 있으면 이 책은 첫 책이 아니므로 보상 표시를 지운다 */
    function claim(title) {
      const day = parse(title).at.slice(0, 10), rows = sent();
      if (book().pay[day]?.title !== title || rows.includes(title)) return;
      if (rows.some(row => parse(row)?.at.startsWith(day))) edit(all => { delete all.pay[day]; });
    }
    async function settle(day) {
      const wait = book().pay[day];
      if (!wait || book().unsent.includes(wait.title)) return null;
      if (wait.paying && now() - wait.paying < LEFT_MS) return null; // 다른 탭이 넣는 중일 수 있다
      const set = value => edit(all => { if (value) all.pay[day] = value; else delete all.pay[day]; });
      set(wait.paying ? null : { ...wait, paying: now() }); // 끝을 못 본 지급은 한 번만 다시 넣는다
      const result = await give(`english-story-${child}-${day}`, PRIZE);
      set(result === 'failed' ? { title: wait.title } : null);
      if (result !== 'failed') edit(all => { all.done = day; });
      return result;
    }

    async function run() {
      known = await query(prefix);
      for (const title of book().unsent) {
        claim(title);
        if (!known.includes(title)) await append(title, parse(title).code); // 답만 못 받았던 책이면 다시 쓰지 않는다
        edit(all => { all.unsent = all.unsent.filter(one => one !== title); all.mine[title] = now(); });
      }
      edit(all => { for (const title of Object.keys(all.mine)) if (now() - all.mine[title] >= LATE_MS) delete all.mine[title]; });
      let prize = null;
      for (const day of Object.keys(book().pay)) prize = await settle(day) || prize;
      return prize;
    }
    /** 책장을 새로 읽고, 못 올린 책과 못 넣은 보상을 마저 한다. 실패하면 예외. → 보상 결과 또는 null */
    async function sync() {
      while (running) await running.catch(() => {}); // 한 번에 하나씩. 겹치면 같은 책을 두 번 올린다
      running = run();
      try { return await running; } finally { running = null; }
    }

    return {
      books, sync,
      /** 책만 읽기 (부모 계정: 아무것도 쓰지 않는다) */
      async load() { known = await query(prefix); },
      /** 책 완성. → { same } 똑같은 책이 있음 | { saved, prize }. 이 기기에도 못 적으면 예외 */
      async add(code) {
        if (books().some(row => row.code === code)) return { same: true };
        const at = stamp(), title = `${prefix}${unit}::${at}::${code}::${random().toString(36).slice(2, 8).padEnd(6, '0')}`, day = at.slice(0, 10);
        edit(all => { all.unsent.push(title); if (all.done !== day) all.pay[day] ||= { title }; });
        try { return { saved: true, prize: await sync() }; } catch (error) {
          console.warn('[이야기책] 노션에는 다음에 다시 올립니다.', error);
          return { saved: false, prize: null };
        }
      }
    };
  }
  root.MyStoryStore = { HEAD, NAMES, PRIZE, parse, create };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MyStoryStore;
})(typeof window !== 'undefined' ? window : globalThis);
