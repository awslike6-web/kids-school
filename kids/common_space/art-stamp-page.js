// 🏅 작품 도장 화면 — 전역 window.ArtStampPage (명세: docs/art_studio_spec.md §12-2)
// 도장을 기다리는 작품을 보여 주고 「부모 도장」 칸에 엄마·아빠를 적는다. 보너스는 아이 기기가 art-stamp.js로 받는다.
(function (root, factory) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const api = factory(root, isNode ? require('../subjects/art/js/art-stamp.js') : root.ArtStamp);
  if (isNode) { module.exports = api; return; }
  root.ArtStampPage = api;
  api.start();
})(typeof window !== 'undefined' ? window : null, function (root, ArtStamp) {
  'use strict';

  const SESSION_KEY = 'MINMIN_ADMIN_SESSION_AT', SESSION_MS = 60 * 60 * 1000; // index.html·lobby_controller.js와 같은 값

  /** 비밀번호를 넣은 부모님 이름(엄마|아빠). 1시간이 지났거나 아이로 바뀌었으면 빈 글 */
  function parentOf(storage, now = Date.now()) {
    try {
      const name = storage.getItem('currentUserName'), at = Number(storage.getItem(SESSION_KEY));
      return ArtStamp.STAMPERS.includes(name) && at > 0 && now - at < SESSION_MS ? name : '';
    } catch { return ''; }
  }

  const textOf = prop => ((prop && (prop.title || prop.rich_text)) || []).map(item => item.plain_text || '').join('').trim();
  function cardOf(page) {
    const props = page.properties || {}, date = props['날짜'] && props['날짜'].date;
    const [, month, day] = ((date && date.start) || '').split('-').map(Number);
    return {
      page: page.id,
      title: textOf(props['작가의 한마디/일기본문']) || '제목 없는 작품',
      child: (props['주인공'] && props['주인공'].select && props['주인공'].select.name) || '',
      date: month && day ? `${month}월 ${day}일` : ''
    };
  }
  const sameId = (a, b) => String(a || '').replace(/-/g, '') === String(b || '').replace(/-/g, '');

  function createApi({ fetch, base, databaseId }) {
    const stamps = ArtStamp.createApi({ fetch, base });
    async function call(path, options = {}) {
      const response = await fetch(base + path, { signal: AbortSignal.timeout(60000), ...options, headers: { 'Content-Type': 'application/json' } });
      if (!response.ok) throw Object.assign(new Error(`HTTP ${response.status}`), { status: response.status });
      return response.json();
    }
    return {
      async waiting() {
        const data = await call(`/v1/databases/${databaseId}/query?force=true`, {
          method: 'POST',
          body: JSON.stringify({ filter: { property: ArtStamp.PROP, select: { equals: ArtStamp.WAITING } }, sorts: [{ timestamp: 'created_time', direction: 'ascending' }], page_size: 50 })
        });
        if (!Array.isArray(data.results)) throw new Error('목록 모양이 다름');
        return data.results.map(cardOf);
      },
      async uploads() {
        const data = await call('/api/pending-media').catch(() => null);
        return (data && data.items) || [];
      },
      /** 사진 주소. 임시 보관소 → 노션 카드에 붙은 사진(갤러리에 등록한 뒤) 차례로 찾고, 없으면 빈 글 */
      async photo(page, uploads) {
        const item = uploads.find(upload => sameId(upload.notionPageId, page));
        const kept = item && await stamps.pending(item.id);
        if (kept && /^data:image\//.test(kept.image || '')) return kept.image;
        const blocks = await call(`/v1/blocks/${page}/children?page_size=50`).catch(() => null);
        const image = ((blocks && blocks.results) || []).find(block => block.type === 'image');
        return image ? (image.image.external || image.image.file || {}).url || '' : '';
      },
      /** 'ok' | 'fail' | 다른 부모님이 먼저 찍었으면 그 이름. 이미 찍힌 도장은 덮지 않는다 */
      async stamp(page, name) {
        const now = await stamps.stamp(page);
        if (ArtStamp.STAMPERS.includes(now)) return now;
        return now !== undefined && now !== null && await stamps.setStamp(page, name) ? 'ok' : 'fail';
      }
    };
  }

  function start() {
    const doc = root.document, $ = id => doc.getElementById(id), storage = root.localStorage;
    const make = (tag, className, text = '') => Object.assign(doc.createElement(tag), { className, textContent: text });
    const config = root.APP_CONFIG;
    const api = createApi({ fetch: (...args) => root.fetch(...args), base: config.WORKER_PROXY_URL, databaseId: config.GALLERY_DB_ID });
    let left = 0;

    const say = text => { $('asStatus').textContent = text; };
    const leave = () => { $('asList').replaceChildren(); $('asAgain').hidden = true; say('첫 화면에서 「부모님」을 누르고 비밀번호를 넣은 다음 「작품 도장」으로 들어와 주세요.'); };
    const count = () => say(left ? `도장을 기다리는 작품이 ${left}개 있어요.` : '도장을 다 찍었어요! 아이가 미술을 다시 열면 보너스를 받아요.');

    function cardNode(card) {
      const node = make('article', 'as-card'), photo = make('div', 'as-photo', '그림을 불러오는 중…');
      const button = make('button', 'as-stamp', '🔴 도장 꾹'), note = make('p', 'as-note');
      button.type = 'button';
      button.setAttribute('aria-label', `「${card.title}」에 도장 찍기`);
      note.setAttribute('role', 'status'); note.hidden = true;
      button.addEventListener('click', async () => {
        const name = parentOf(storage); // 열어 둔 사이 아이로 바뀌었거나 시간이 지났을 수 있다
        if (!name) return leave();
        button.disabled = true; button.textContent = '찍는 중…'; note.hidden = true;
        const result = await api.stamp(card.page, name).catch(() => 'fail');
        if (!node.isConnected) return; // 그사이 화면이 바뀌었다
        if (result === 'fail') {
          button.disabled = false; button.textContent = '🔴 도장 꾹';
          note.textContent = '도장을 찍지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.'; note.hidden = false;
          return;
        }
        const by = result === 'ok' ? name : result;
        node.append(make('div', 'as-mark', `${by}\n꾹!`));
        button.remove();
        note.textContent = result === 'ok' ? `${card.child}가 미술을 다시 열면 보너스 ${ArtStamp.BONUS}개를 받아요.` : `${by}가 먼저 찍었어요.`;
        note.hidden = false;
        left--; count();
      });
      node.append(photo, make('h2', 'as-title', card.title), make('p', 'as-meta', [card.child, card.date].filter(Boolean).join(' · ')), button, note);
      return { node, photo };
    }
    function showPhoto(box, url, title) {
      const missing = () => { box.className = 'as-photo'; box.textContent = '그림을 불러오지 못했어요. 집 와이파이에서 다시 열거나, 아이 화면에서 직접 봐 주세요.'; };
      if (!url) return missing();
      const image = doc.createElement('img');
      image.alt = title; image.src = url;
      image.addEventListener('error', missing);
      box.className = 'as-photo is-image';
      box.replaceChildren(image);
    }

    let round = 0;
    async function load() {
      if (!parentOf(storage)) return leave();
      const mine = ++round;
      $('asAgain').hidden = true; say('작품을 불러오는 중이에요…');
      try {
        const [cards, uploads] = await Promise.all([api.waiting(), api.uploads()]);
        if (mine !== round) return;
        const nodes = cards.map(card => ({ card, ...cardNode(card) }));
        $('asList').replaceChildren(...nodes.map(item => item.node));
        left = cards.length;
        say(left ? `도장을 기다리는 작품이 ${left}개 있어요.` : '도장을 기다리는 작품이 없어요.');
        for (const { card, photo } of nodes) { // 하나씩. 한꺼번에 부르면 노션이 요청을 막는다
          const url = await api.photo(card.page, uploads);
          if (mine !== round) return;
          showPhoto(photo, url, card.title);
        }
      } catch (error) {
        console.warn('[작품 도장]', error);
        say(error.status === 401 ? '가족 인증 키가 있어야 볼 수 있어요.' : '작품을 불러오지 못했어요. 인터넷을 확인해 주세요.');
        $('asAgain').hidden = false;
      }
    }
    $('asAgain').addEventListener('click', load);
    // 아이와 같이 쓰는 컴퓨터일 수 있어, 나갈 때 부모님 상태를 끝낸다
    $('asExit').addEventListener('click', () => ['currentUser', 'currentUserName', SESSION_KEY].forEach(key => storage.removeItem(key)));
    load();
  }

  return { parentOf, cardOf, createApi, start };
});
