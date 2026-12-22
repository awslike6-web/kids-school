/**
 * 🧭 parent_guided_toggle.js — 부모 진도판의 아이별 「안내 모드」 스위치 (docs/today_path_spec.md §17)
 * - 열 때 노션 값을 새로 읽어 보여 주고, 「설정 저장」을 누르면 바뀐 아이만 appSettings.guidedMode 하나를 저장한다.
 * - 노션에 저장된 뒤에만 이 기기 값(MINMIN_APP_SETTINGS_{아이})을 바꾼다. 실패하면 알리고 스위치를 되돌린다.
 * - 로비 「부모님 설정」(?parent=1)으로 들어오면 비밀번호를 묻고 진도판을 연다. 그만두면 로비로 돌려보낸다.
 * - 전역: ParentGuidedToggle.open() · take() · save(jobs)
 */
(function (window) {
  'use strict';

  const CHILDREN = {
    minseo: { name: '민서', store: 'MINMIN_APP_SETTINGS_daughter', box: 'parentMinseoSettings', accent: 'accent-pink-400' },
    minsu: { name: '민수', store: 'MINMIN_APP_SETTINGS_son', box: 'parentMinsuSettings', accent: 'accent-neon-cyan' }
  };
  const PROXY = () => (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.WORKER_PROXY_URL) || 'https://minmin-notion.awslike6.workers.dev';
  const INVENTORY = () => (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.INVENTORY_DB_ID) || '374a27115b688042bb61e6a102242e12';
  const touched = {}; // 부모가 이번에 건드린 아이만 { minseo: true|false }
  const turn = { minseo: 0, minsu: 0 }; // 다시 열거나 저장하면 올린다: 그 전에 시작한 조회가 늦게 와서 새 값을 덮지 않게

  function readLocal(key) {
    try {
      const data = JSON.parse(localStorage.getItem(CHILDREN[key].store) || 'null');
      return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
    } catch (e) { return {}; }
  }
  const savedValue = key => readLocal(key).guidedMode === true;
  function writeLocal(key, value, cloudApp) {
    // 이 기기에 아이 전용 설정이 아직 없으면 꺼짐을 적으려고 새로 만들지 않는다 (만들면 공용 옛 키의 말 빠르기 등을 못 읽게 된다)
    if (!value && !cloudApp && !localStorage.getItem(CHILDREN[key].store)) return;
    try { localStorage.setItem(CHILDREN[key].store, JSON.stringify({ ...(cloudApp || {}), ...readLocal(key), guidedMode: value })); } catch (e) {}
  }

  /** 이 기기에서 바꿨지만 노션에 아직 못 올린 아이 설정 (있으면 스위치 저장 때 함께 올려 잃지 않게) */
  function unsentApp(key) {
    try {
      const dirty = JSON.parse(localStorage.getItem(`MINMIN_CLOUD_SETTINGS_DIRTY_${CHILDREN[key].name}`) || '[]');
      if (!Array.isArray(dirty) || !dirty.includes('appSettings')) return {};
      return JSON.parse(localStorage.getItem(`MINMIN_CLOUD_SETTINGS_${CHILDREN[key].name}`) || '{}').appSettings || {};
    } catch (e) { return {}; }
  }

  const boxId = key => `chkGuided_${key}`;
  function show(key, note) {
    const chk = document.getElementById(boxId(key));
    if (!chk) return;
    chk.checked = key in touched ? touched[key] : savedValue(key);
    const desc = document.getElementById(`${boxId(key)}_note`);
    if (desc && note !== undefined) desc.textContent = note;
  }

  function ensureRow(key) {
    const child = CHILDREN[key];
    const box = document.getElementById(child.box);
    if (!box || document.getElementById(boxId(key))) return;
    const row = document.createElement('label');
    // 두 아이 테마가 회색·흰색 글자를 서로 다르게 덮어써 읽기 어려워지므로 색은 여기서 직접 정한다
    row.className = 'flex items-center justify-between gap-3 p-3 rounded-2xl cursor-pointer';
    row.style.cssText = 'background:#fff7fa;color:#4a2e2b;border:2px solid #f9a8c4';
    const text = document.createElement('span');
    const title = document.createElement('span');
    title.className = 'block font-bold text-sm';
    title.textContent = '🧭 안내 모드';
    const desc = document.createElement('span');
    desc.className = 'block text-xs mt-0.5 leading-snug';
    desc.textContent = '로비에 「오늘 할 일」 큰 버튼 하나만 크게 보여 줍니다. 다 하면 놀이 서랍이 열려요.';
    const note = document.createElement('span');
    note.id = `${boxId(key)}_note`;
    note.className = 'block text-xs font-bold mt-0.5';
    note.style.color = '#0f766e';
    note.setAttribute('role', 'status');
    text.append(title, desc, note);
    const chk = document.createElement('input');
    chk.type = 'checkbox';
    chk.id = boxId(key);
    chk.className = `w-6 h-6 shrink-0 rounded cursor-pointer ${child.accent}`;
    chk.setAttribute('aria-label', `${child.name} 안내 모드`);
    chk.addEventListener('change', () => {
      if (chk.checked === savedValue(key)) delete touched[key]; else touched[key] = chk.checked;
      show(key, key in touched ? '아래 「설정 저장」을 눌러야 바뀝니다.' : '');
    });
    row.append(text, chk);
    box.prepend(row);
  }

  async function findPageId(key) {
    const name = CHILDREN[key].name;
    const cached = localStorage.getItem(`MINMIN_INVENTORY_PAGE_ID_${name}`);
    if (cached) return cached;
    const res = await fetch(`${PROXY()}/v1/databases/${INVENTORY()}/query`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filter: { property: '이름', title: { equals: name } } })
    });
    const data = res.ok ? await res.json() : null;
    const id = data && data.results && data.results[0] && data.results[0].id;
    if (id) localStorage.setItem(`MINMIN_INVENTORY_PAGE_ID_${name}`, id);
    return id || null;
  }

  /** 노션의 지금 값으로 맞춘다 (다른 기기에서 켠 것이 보이게). 못 읽으면 이 기기에 저장된 값 그대로 */
  async function refresh(key) {
    const mine = ++turn[key];
    try {
      const id = await findPageId(key);
      if (!id) throw new Error('인벤토리 페이지 없음');
      const res = await fetch(`${PROXY()}/v1/pages/${id}?force=true`, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const prop = (await res.json()).properties?.['학습설정'];
      if (!prop || !Array.isArray(prop.rich_text)) throw new Error('학습설정 없음');
      const raw = prop.rich_text.map(t => t.plain_text || t.text?.content || '').join('');
      const app = raw ? JSON.parse(raw).appSettings : null;
      if (mine !== turn[key]) return;
      const value = app?.guidedMode === true;
      writeLocal(key, value, value ? app : null);
      if (touched[key] === savedValue(key)) delete touched[key];
      show(key, key in touched ? undefined : '');
    } catch (e) {
      if (mine !== turn[key]) return;
      console.warn(`[안내 모드] ${CHILDREN[key].name} 노션 값 읽기 실패:`, e);
      show(key, '노션에서 지금 값을 확인하지 못했어요. 이 기기에 저장된 값입니다.');
    }
  }

  function open() {
    Object.keys(CHILDREN).forEach(key => {
      delete touched[key]; // 저장하지 않고 닫았던 것은 버린다
      ensureRow(key);
      show(key, '');
      refresh(key);
    });
  }

  async function saveOne(key, value) {
    if (typeof saveLearningSettingsPatch !== 'function') return false;
    try {
      const pageId = await findPageId(key);
      if (!pageId) return false;
      const result = await saveLearningSettingsPatch({
        childName: CHILDREN[key].name, pageId, proxyUrl: PROXY(), ownKey: 'appSettings',
        forceRemoteRead: true, requirePropArray: true, cacheTiming: 'after', logTag: '안내 모드',
        merge: cloud => {
          cloud.appSettings = { ...(cloud.appSettings || {}), ...unsentApp(key), guidedMode: value };
          return cloud;
        }
      });
      if (!result.ok) return false;
      turn[key]++;
      writeLocal(key, value, result.data.appSettings);
      return true;
    } catch (e) {
      console.warn('[안내 모드] 저장 실패:', e);
      return false;
    }
  }

  /** 「설정 저장」을 누른 순간의 바뀐 것을 떼어 준다 (진도를 먼저 저장하는 사이 진도판을 다시 열어도 사라지지 않게) */
  function take() {
    const jobs = Object.entries(touched);
    jobs.forEach(([key]) => delete touched[key]);
    return jobs;
  }

  /** 바뀐 아이만 저장하고 결과를 알린다. 바뀐 것이 없으면 조용히 끝 */
  async function save(jobs = take()) {
    const lines = [];
    for (const [key, value] of jobs) {
      const ok = await saveOne(key, value);
      show(key, '');
      lines.push(ok
        ? `${CHILDREN[key].name} 안내 모드를 ${value ? '켰어요' : '껐어요'}. 로비에 다시 들어오거나 새로고침하면 바뀝니다.`
        : `${CHILDREN[key].name} 안내 모드는 저장하지 못했어요. 인터넷을 확인하고 다시 저장해 주세요.`);
    }
    if (lines.length) window.alert(lines.join('\n'));
    return lines.length;
  }

  function openFromLobby() {
    const url = new URL(window.location.href);
    if (url.searchParams.get('parent') !== '1') return;
    url.searchParams.delete('parent'); // 새로고침 때 다시 묻지 않게
    window.history.replaceState(null, '', url);
    if (['아빠', '엄마'].includes(localStorage.getItem('currentUserName'))) { window.openParentProgressModal(); return; }
    setTimeout(() => window.openParentPanelWithPassword(() => {
      window.location.href = `lobby.html?user=${window.isMinseo ? 'minseo' : 'minsu'}`;
    }), 300); // 화면이 먼저 그려진 뒤에 묻는다
  }
  if (typeof document !== 'undefined') document.addEventListener('DOMContentLoaded', openFromLobby);

  window.ParentGuidedToggle = { open, take, save };
})(window);
