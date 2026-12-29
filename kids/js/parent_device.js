// 📱 부모 모드 판단과 「이 기기는 부모님 폰」 — 전역 window.ParentDevice (docs/homework_sync_spec.md §B)
// 첫 화면(index.html)과 로비(lobby_controller.js)가 함께 쓴다.
(function (root) {
  'use strict';
  const SESSION_KEY = 'MINMIN_ADMIN_SESSION_AT'; // 비밀번호를 넣은 시각. art-stamp-page.js와 같은 키·같은 1시간
  const SESSION_MS = 60 * 60 * 1000;
  const DEVICE_KEY = 'MINMIN_PARENT_DEVICE'; // 켠 사람 이름(아빠·엄마). 이 기기에만 둔다
  const CHILD_KEY = 'MINMIN_PARENT_DEVICE_CHILD_AT'; // 부모님 폰에서 「○○가 할 거예요」를 고른 시각
  const isParentName = name => name === '아빠' || name === '엄마';
  const el = id => root.document.getElementById(id);

  function owner() {
    const name = root.localStorage.getItem(DEVICE_KEY);
    return isParentName(name) ? name : '';
  }
  function fresh(key) {
    const at = Number(root.localStorage.getItem(key));
    const age = Date.now() - at;
    return at > 0 && age >= 0 && age < SESSION_MS;
  }
  // '' 부모 아님 | 'on' 부모 모드 | 'expired' 1시간이 지났거나 시각이 없어 누구인지 다시 골라야 함.
  // 부모님 폰은 거꾸로 부모가 기본이고, 아이로 쓰는 쪽이 1시간이다
  function state() {
    const parent = isParentName(root.localStorage.getItem('currentUserName'));
    if (owner()) return parent ? 'on' : fresh(CHILD_KEY) ? '' : 'expired';
    if (!parent) return '';
    return fresh(SESSION_KEY) ? 'on' : 'expired';
  }
  // 풀렸으면 아이로 몰래 바꾸지 않고 첫 화면에서 누구인지 고르게 한다 → 보냈으면 true.
  // 고를 때까지 이름은 부모로 둔다 (비우면 core.js가 민수로 쳐서 기록이 아이 것으로 남는다)
  function leaveIfExpired() {
    if (state() !== 'expired') return false;
    root.localStorage.removeItem(SESSION_KEY);
    root.localStorage.removeItem(CHILD_KEY);
    if (owner()) root.localStorage.setItem('currentUserName', owner());
    root.location.replace('index.html?who=1');
    return true;
  }

  // 로비를 켜 둔 채 화면을 껐다 오거나 뒤로 가기로 돌아온 때에도 본다
  function watch() {
    root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'visible') leaveIfExpired(); });
    root.addEventListener('pageshow', event => { if (event.persisted) leaveIfExpired(); });
  }

  // ----- 첫 화면: 부모 메뉴의 켜고 끄는 단추 -----
  function renderSwitch() {
    const on = Boolean(owner());
    el('parentDeviceBtn').setAttribute('aria-checked', String(on));
    el('parentDeviceBtn').textContent = on ? '✅ 이 기기는 부모님 폰이에요 (누르면 끄기)' : '⬜ 이 기기는 부모님 폰이에요 (누르면 켜기)';
  }
  function toggle(name) {
    if (owner()) root.localStorage.removeItem(DEVICE_KEY);
    else if (isParentName(name)) root.localStorage.setItem(DEVICE_KEY, name);
    renderSwitch();
  }

  // ----- 첫 화면: 부모님 폰에서 아이 얼굴을 눌렀을 때 → 물었으면 true -----
  let picks = null;
  function ask(childName, onLook, onPlay) {
    if (!owner()) return false;
    picks = { look: () => onLook(owner()), play: () => { root.localStorage.setItem(CHILD_KEY, String(Date.now())); onPlay(); } };
    el('parentAskTitle').textContent = `${childName} 화면으로 들어갈까요?`;
    el('parentAskChildBtn').textContent = `✏️ ${childName}가 할 거예요`;
    el('parentAskOverlay').classList.add('active');
    return true;
  }
  function closeAsk(event) {
    if (event) event.stopPropagation();
    el('parentAskOverlay').classList.remove('active');
  }
  function pick(kind) {
    closeAsk();
    if (picks) picks[kind]();
  }

  root.ParentDevice = Object.freeze({ SESSION_KEY, SESSION_MS, DEVICE_KEY, owner, state, leaveIfExpired, watch, renderSwitch, toggle, ask, closeAsk, pick });
})(typeof window !== 'undefined' ? window : globalThis);
