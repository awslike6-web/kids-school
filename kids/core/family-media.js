/**
 * 🔒 family-media.js — 가족만 보는 사진함 (특별한 날 사진·글)
 * - 사람이 나온 사진과 글은 공개 저장소에 두지 않고, 가족 키가 있는 기기만 Worker에서 받는다.
 *   서버·보관 방식 명세는 비공개인 관제탑 docs/family_media_spec.md, 화면 쪽은 docs/gallery_archive_spec.md §5.
 * - 사진 주소는 하루 안에 끝나는 서명 주소라 localStorage·노션에 저장하지 않는다.
 * - 목록이 바뀌면 window에 'family-media:change'를 보낸다. 화면은 이 신호에 다시 그린다.
 */
(() => {
  const DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  const CHANGE = 'family-media:change';
  // 서명 주소와, 비공개로 옮기기 전의 공개 사진 주소. 기기에 남은 옛 값을 걸러 낼 때 쓴다.
  const PRIVATE_URL_RE = /\/api\/family-media\/|\/kids-archive\/main\/assets\/media\/[^/]+\/activities\//;
  const NOTICE = {
    loading: ['📸 추억을 불러오는 중이에요…', ''],
    'no-key': ['🔒 가족 키를 넣으면 추억이 보여요', '🔑 가족 키 넣기'],
    'bad-key': ['🔒 가족 키가 맞지 않아요. 부모님과 다시 넣어 주세요', '🔑 가족 키 넣기'],
    error: ['😢 추억을 불러오지 못했어요', '🔄 다시 불러오기'],
  };

  let list = [];
  let state = 'loading'; // loading | ready | no-key | bad-key | error
  let expiresAt = 0;
  let triedAt = 0; // 마지막으로 받아 본 때 (실패해도 적는다)
  let pending = null;
  let keyWatch = null;

  const familyKey = () => (window.FamilyAuth && window.FamilyAuth.getKey && window.FamilyAuth.getKey()) || '';

  function finish(nextState, items) {
    state = nextState;
    if (items) list = items;
    if (typeof window.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
      window.dispatchEvent(new CustomEvent(CHANGE, { detail: { state } }));
    }
    if (keyWatch) clearInterval(keyWatch);
    keyWatch = null;
    watchKey();
  }

  // 설정 창 등 다른 곳에서 가족 키를 넣으면 새로 고침 없이 불러온다 (키가 없거나 틀렸을 때만 확인)
  function watchKey() {
    if ((state !== 'no-key' && state !== 'bad-key') || typeof setInterval !== 'function') return;
    const tried = familyKey();
    keyWatch = setInterval(() => {
      if (familyKey() !== tried) load();
    }, 2000);
  }

  /** 가족 키를 붙여 사진함의 목록 하나를 청한다 (special-days, book/2026). 응답을 그대로 돌려준다. */
  function request(path) {
    const base = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.WORKER_PROXY_URL) || DEFAULT_PROXY;
    return fetch(`${base}/api/family-media/${path}`, { headers: { 'X-Family-Key': familyKey() }, cache: 'no-store' });
  }

  async function fetchList() {
    if (!familyKey()) return finish('no-key', []);
    triedAt = Date.now();
    try {
      const res = await request('special-days');
      if (res.status === 401) return finish('bad-key', []);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data.items)) throw new Error('목록 모양이 아님');
      expiresAt = data.expiresAt || 0;
      return finish('ready', data.items);
    } catch (e) {
      console.warn('[가족 사진함 불러오기 실패]', e);
      // 이미 받은 목록이 있으면 그대로 둔다. 신호를 보내면 화면이 다시 그려져 같은 사진 오류가 되풀이된다.
      if (!list.length) finish('error');
    }
  }

  /** 목록을 받는다. 동시에 여러 번 불러도 요청은 하나다. 끝나면 상태 글자를 돌려준다. */
  function load() {
    // 키가 없으면 fetchList가 기다림 없이 CHANGE를 보내고, 그 신호를 받은 화면이 다시 load를 부른다.
    // pending을 먼저 채워 두어야 그 부름이 새 요청이 되지 않는다 (안 그러면 끝없이 서로 부름)
    if (!pending) pending = Promise.resolve().then(fetchList).then(() => { pending = null; return state; });
    return pending;
  }

  // 오래 열어 둔 화면: 사진 주소가 곧 끝나거나(1시간 전) 사진이 안 열리면 목록을 다시 받는다 (10분에 한 번까지)
  function refreshIfStale(failed) {
    if (state !== 'ready' || Date.now() - triedAt < 600000) return;
    if (failed || expiresAt - Date.now() < 3600000) load();
  }
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshIfStale(false); });
    document.addEventListener('error', (e) => {
      if (e.target && /\/api\/family-media\//.test(e.target.src || '')) refreshIfStale(true);
    }, true);
  }

  async function onNoticeButton() {
    if (state !== 'error' && window.FamilyAuth) {
      const key = await window.FamilyAuth.promptForKey('가족 사진과 이야기를 보려면 가족 인증 키를 입력해 주세요.');
      if (!key) return;
    }
    load();
  }

  /** 목록을 못 보여 줄 때의 안내 상자. 보여 줄 것이 있으면 null. */
  function createNotice() {
    if (!NOTICE[state]) return null;
    const [text, buttonText] = NOTICE[state];
    const box = document.createElement('div');
    box.className = 'family-media-notice';
    box.style.cssText = 'grid-column:1/-1; padding:28px 18px; border-radius:20px; text-align:center; background:rgba(255,255,255,0.92); color:#334155; font-family:"Jua",sans-serif; font-size:1.05rem; line-height:1.5; word-break:keep-all;';
    const message = document.createElement('p');
    message.style.margin = '0';
    message.textContent = text;
    box.appendChild(message);
    if (buttonText) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = buttonText;
      button.style.cssText = 'margin-top:14px; min-height:44px; padding:10px 20px; border:none; border-radius:14px; background:#0f766e; color:#fff; font-family:inherit; font-size:1rem; cursor:pointer;';
      button.addEventListener('click', onNoticeButton);
      box.appendChild(button);
    }
    return box;
  }

  /** 기기에 저장된 고친 내용에서, 더는 쓰지 않는 사진함 영상 주소를 뺀다 (원본 주소를 쓰게) */
  function cleanMeta(meta) {
    if (!meta || !PRIVATE_URL_RE.test(String(meta.videoUrl || ''))) return meta;
    const { videoUrl, ...rest } = meta;
    return rest;
  }

  window.FamilyMedia = {
    CHANGE,
    load,
    request,
    createNotice,
    cleanMeta,
    items: () => list,
    state: () => state,
  };
})();
