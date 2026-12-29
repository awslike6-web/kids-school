// 🗒️ 인벤토리 글자 칸 하나 읽고 쓰기 — 전역 window.InventoryNote (docs/homework_sync_spec.md §A)
// 아이 줄(INVENTORY_DB)의 rich_text 칸 하나만 읽고 그 칸 하나만 PATCH한다. 합치기·형식은 부르는 쪽이 정한다.
(function (root) {
  'use strict';
  var DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  var DEFAULT_DB_ID = '374a27115b688042bb61e6a102242e12';
  var NAMES = { minsu: '민수', minseo: '민서' };
  var HEADERS = { 'Content-Type': 'application/json', 'Notion-Version': '2022-06-28' };
  var MAX_TEXT = 1900; // 노션 글 조각 하나의 상한(2,000)보다 조금 작게

  // open({ child: 'minsu'|'minseo', prop, storage?, fetch? }) → { read, write }
  function open(o) {
    var name = NAMES[o.child];
    var cfg = (typeof root.APP_CONFIG === 'object' && root.APP_CONFIG) || {};
    var proxy = String(cfg.WORKER_PROXY_URL || DEFAULT_PROXY).replace(/\/$/, '');
    var db = cfg.INVENTORY_DB_ID || DEFAULT_DB_ID;
    var cacheKey = 'MINMIN_INVENTORY_PAGE_ID_' + name; // reward-grant.js·world-save.js와 같은 열쇠
    var storage = o.storage || null;
    if (!storage) { try { storage = root.localStorage || null; } catch (e) { storage = null; } }
    var pageUrl = '';
    function cached(value) {
      try {
        if (value === undefined) return storage ? storage.getItem(cacheKey) : null;
        if (storage) { if (value) storage.setItem(cacheKey, value); else storage.removeItem(cacheKey); }
      } catch (e) { /* 캐시 없이 */ }
      return null;
    }
    async function call(url, init) {
      var res = await (o.fetch || root.fetch)(url, Object.assign({ headers: HEADERS }, init));
      if (!res.ok) throw Object.assign(new Error('인벤토리 ' + res.status), { status: res.status });
      return res.json();
    }
    async function pageId() {
      var data = await call(proxy + '/v1/databases/' + db + '/query', { method: 'POST',
        body: JSON.stringify({ filter: { property: '이름', title: { equals: name } } }) });
      var id = data.results && data.results[0] && data.results[0].id;
      if (id) cached(id);
      return id;
    }

    // → { state: 'ok', text } | { state: 'none' }(아이 줄이나 글자 칸이 없음). 끊김·서버 오류는 던진다
    async function read() {
      pageUrl = '';
      if (!name) return { state: 'none' };
      var known = cached();
      var id = known || await pageId();
      if (!id) return { state: 'none' };
      var page;
      try {
        page = await call(proxy + '/v1/pages/' + encodeURIComponent(id) + '?force=true');
      } catch (err) {
        if (!known || err.status !== 404) throw err;
        cached(''); // 기억해 둔 줄이 없어졌으면 한 번만 다시 찾는다
        id = await pageId();
        if (!id) return { state: 'none' };
        page = await call(proxy + '/v1/pages/' + encodeURIComponent(id) + '?force=true');
      }
      var prop = page.properties && page.properties[o.prop];
      if (!prop || prop.type !== 'rich_text' || !Array.isArray(prop.rich_text)) return { state: 'none' };
      pageUrl = proxy + '/v1/pages/' + encodeURIComponent(id);
      return { state: 'ok', text: prop.rich_text.map(function (p) { return p.plain_text || (p.text && p.text.content) || ''; }).join('') };
    }

    // read()가 'ok'였을 때만 쓴다
    async function write(text) {
      if (!pageUrl) throw new Error('먼저 읽어야 쓸 수 있다');
      if (text.length > MAX_TEXT) throw new Error(o.prop + ' 글이 너무 길다: ' + text.length);
      var properties = {};
      properties[o.prop] = { rich_text: [{ text: { content: text } }] };
      await call(pageUrl, { method: 'PATCH', body: JSON.stringify({ properties: properties }) });
    }
    return { read: read, write: write };
  }

  root.InventoryNote = Object.freeze({ open: open });
})(typeof window !== 'undefined' ? window : globalThis);
