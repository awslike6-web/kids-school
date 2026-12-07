// 📄 kids/js/lobby_guardian_bank.js — 로비 「🏦 시간 저금통」 (2026-12-07)
// 스크린 가디언 서버의 아이용 조회(GET /api/kid/status, 가족 키 X-Family-Key)로
// 진짜 남은 시간·저금 도장(🥉~💎)·다음 도장까지 남은 분·쓰지 않은 가족 쿠폰·최근 교환을 보여 준다.
// 읽기 전용이다(교환·쿠폰 사용은 부모 화면). 값을 못 받으면 지어낸 숫자 없이 중립 문구만 쓴다.
// 도장 목록·이름은 서버(guardian exchange.js SAVING_MILESTONES)가 단일 원천이고 여기서는 받은 대로 그린다.
// 명세: docs/homeschool_spec.md 「로비 시간 저금통」, 서버 계약: kids-screen-guardian/docs/guardian_spec.md
(function () {
  'use strict';

  const CHILD_KEY = { '민수': 'minsu', minsu: 'minsu', son: 'minsu', '민서': 'minseo', minseo: 'minseo', daughter: 'minseo' };
  const FRESH_MS = 60 * 1000;
  const RETRY_MS = 30 * 1000; // 실패 뒤 다시 부르기까지 기다리는 시간(정산 창을 열 때는 예외)
  const TIMEOUT_MS = 8000;
  const AUTH_FAIL = new Set(['nokey', 'badkey', 'config']);
  const cache = new Map(); // child → { key, at, result, pending, pendingKey, failedAt, failure }

  const apiBase = () => String(window.APP_CONFIG?.GUARDIAN_API_URL || '').replace(/\/+$/, '');
  function familyKey() {
    try { return String(window.FamilyAuth?.getKey?.() || '').trim(); } catch { return ''; }
  }

  // 결과: { ok: true, data } 또는 { ok: false, reason: 'nokey'|'badkey'|'config'|'error' }
  async function request(child) {
    const key = familyKey();
    if (!key) return { ok: false, reason: 'nokey' };
    // 헤더에 못 싣는 글자(한글 등)가 섞인 키는 보내기 전에 「키가 맞지 않음」으로 본다
    if (key.length > 256 || /[^\x20-\x7E]/.test(key)) return { ok: false, reason: 'badkey' };
    const base = apiBase();
    if (!base) return { ok: false, reason: 'config' };
    try {
      const res = await fetch(`${base}/api/kid/status?child=${encodeURIComponent(child)}`, {
        headers: { 'X-Family-Key': key }, cache: 'no-store', signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (res.status === 401) return { ok: false, reason: 'badkey' };
      if (!res.ok) return { ok: false, reason: 'error' };
      const data = await res.json();
      if (!data || data.status !== 'ok' || !Number.isFinite(data.remainingMinutes)) return { ok: false, reason: 'error' };
      return { ok: true, data };
    } catch {
      return { ok: false, reason: 'error' };
    }
  }

  // 받은 값은 그때 쓴 가족 키와 함께 둔다. 키가 바뀌거나 지워지면 옛 값을 쓰지 않는다.
  function entryFor(child) {
    const entry = cache.get(child);
    if (entry && entry.key !== familyKey()) { cache.delete(child); return {}; }
    return entry || {};
  }

  function load(childName, { force = false } = {}) {
    const child = CHILD_KEY[childName];
    if (!child) return Promise.resolve({ ok: false, reason: 'error' });
    const key = familyKey();
    const entry = entryFor(child);
    if (entry.pending && entry.pendingKey === key) return entry.pending;
    if (!force && entry.result && Date.now() - entry.at < FRESH_MS) return Promise.resolve(entry.result);
    if (!force && entry.failure && Date.now() - entry.failedAt < RETRY_MS) return Promise.resolve(entry.failure);
    const pending = request(child).then(result => {
      const now = entryFor(child);
      if (result.ok) cache.set(child, { key, at: Date.now(), result });
      // 키 문제면 옛 값을 지운다. 일시 오류면 앞서 받은 값은 남겨 두고(잠깐 끊겨도 숫자가 사라지지 않게) 실패만 적는다.
      else if (AUTH_FAIL.has(result.reason)) cache.set(child, { key, failedAt: Date.now(), failure: result });
      else cache.set(child, { ...now, key, pending: null, pendingKey: null, failedAt: Date.now(), failure: result });
      return result;
    });
    cache.set(child, { ...entry, key, pending, pendingKey: key });
    return pending;
  }

  const cachedData = childName => {
    const child = CHILD_KEY[childName];
    const result = child ? entryFor(child).result : null;
    return result?.ok ? result.data : null;
  };

  // ── 로비 알약(가디언 칸) ──────────────────────────────
  function paintPill(child, data) {
    const ms = data.savingMilestone || {};
    const emoji = ms.current?.badge ? `${Array.from(ms.current.badge)[0]} ` : '';
    const next = ms.next?.minutes || 0;
    const ratio = next ? Math.min(1, (ms.availableMinutes || 0) / next) : 1;
    if (child === 'minseo') {
      const text = document.getElementById('minseoGuardianText');
      const bar = document.getElementById('minseoGuardianBar');
      if (text) text.textContent = data.isLocked ? '🔒 잠겨 있어요' : `${emoji}${data.remainingMinutes}분 남음`;
      if (bar) bar.style.width = `${Math.round(ratio * 100)}%`;
    } else {
      const text = document.getElementById('minsuGuardianText');
      const bars = document.getElementById('minsuGuardianBars');
      if (text) text.textContent = data.isLocked ? 'GUARDIAN: LOCK' : `GUARDIAN: ${data.remainingMinutes}m ${emoji}`.trim();
      if (bars) {
        const active = Math.ceil(ratio * 4);
        bars.querySelectorAll('span').forEach((sp, idx) => {
          sp.className = idx < active
            ? 'w-2 h-1.5 bg-secondary rounded-[1px] shadow-[0_0_3px_#10B981]'
            : 'w-2 h-1.5 bg-slate-700 rounded-[1px]';
        });
      }
    }
  }

  // 저금통 값을 못 받았을 때 알약: 지어낸 숫자 없이 「연결 안 됨」만.
  function paintUnlinked(child) {
    if (child === 'minseo') {
      const text = document.getElementById('minseoGuardianText');
      const bar = document.getElementById('minseoGuardianBar');
      if (text) text.textContent = '⏳ 저금통 연결 안 됨';
      if (bar) bar.style.width = '0%';
    } else {
      const text = document.getElementById('minsuGuardianText');
      const bars = document.getElementById('minsuGuardianBars');
      if (text) text.textContent = 'GUARDIAN: --';
      if (bars) bars.querySelectorAll('span').forEach(sp => { sp.className = 'w-2 h-1.5 bg-slate-700 rounded-[1px]'; });
    }
  }

  // 받은 값이 있으면 바로 그리고 true. 없거나 오래됐으면 새로 받아 오고, 오면 다시 그린다.
  // 실패했는데 보여 줄 값도 없으면 「연결 안 됨」으로 바꿔 「확인 중」에 멈추지 않게 한다.
  function updatePill(childName) {
    const child = CHILD_KEY[childName];
    if (!child) return false;
    const data = cachedData(childName);
    if (data) paintPill(child, data);
    load(childName).then(result => {
      if (result.ok) paintPill(child, result.data);
      else if (!cachedData(childName)) paintUnlinked(child);
    });
    return !!data;
  }

  // ── 정산 창 안 「🏦 시간 저금통」 칸 ──────────────────
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  const REASON_TEXT = {
    nokey: '이 기기에 가족 인증 키가 없어서 저금통을 볼 수 없어요. 부모님께 설정을 부탁해 주세요.',
    badkey: '가족 인증 키가 맞지 않아 저금통을 열지 못했어요. 부모님께 알려 주세요.',
    config: '저금통 주소가 설정되지 않았어요.',
    error: '지금은 저금통을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.',
  };

  function renderBank(section, data) {
    section.replaceChildren(el('h3', 'gbank-title', '🏦 시간 저금통'));
    const ms = data.savingMilestone || {};
    const hero = el('div', 'gbank-hero');
    hero.append(el('div', 'gbank-badge', ms.current?.badge || '🌱 아직 첫 도장 전이에요'));
    hero.append(el('div', 'gbank-amount', `저금통에 모은 시간 ${ms.availableMinutes || 0}분`));
    hero.append(el('div', 'gbank-next', ms.next
      ? `다음 도장 ${ms.next.badge}까지 ${Math.max(0, ms.next.minutes - (ms.availableMinutes || 0))}분 남았어요`
      : '모든 도장을 다 모았어요! 🎉'));
    if (data.isLocked) hero.append(el('div', 'gbank-next', '🔒 지금은 부모님이 잠가 두었어요.'));
    section.append(hero);

    const ladder = el('ol', 'gbank-ladder');
    for (const m of Array.isArray(data.milestones) ? data.milestones : []) {
      const reached = (ms.availableMinutes || 0) >= m.minutes;
      const isNow = ms.current?.minutes === m.minutes;
      const li = el('li', `gbank-step${reached ? ' is-reached' : ''}${isNow ? ' is-now' : ''}`);
      li.append(el('span', 'gbank-step-mark', reached ? '✅' : '⬜'), el('span', '', m.badge));
      ladder.append(li);
    }
    section.append(ladder);

    section.append(el('h4', 'gbank-sub', '🎟️ 아직 쓰지 않은 가족 약속 쿠폰'));
    if (data.coupons === null || data.coupons === undefined) section.append(el('p', 'gbank-muted', '쿠폰은 지금 확인하지 못했어요.'));
    else if (!data.coupons.length) section.append(el('p', 'gbank-muted', '아직 없어요.'));
    else {
      const ul = el('ul', 'gbank-list');
      data.coupons.forEach(c => ul.append(el('li', '', c.text)));
      section.append(ul);
    }

    section.append(el('h4', 'gbank-sub', '🔁 최근 시간 교환'));
    const exchanges = Array.isArray(data.recentExchanges) ? data.recentExchanges : [];
    if (!exchanges.length) section.append(el('p', 'gbank-muted', '아직 교환한 적이 없어요.'));
    else {
      const ul = el('ul', 'gbank-list');
      exchanges.forEach(e => ul.append(el('li', '', `${e.date || ''} · ${e.label} (−${e.minutes}분)`)));
      section.append(ul);
    }
    section.append(el('p', 'gbank-muted', '시간 교환은 부모님 화면에서 해요.'));
  }

  function attachToModal(childName) {
    const card = document.querySelector('#screenTimeReceiptModal .screentime-modal-card');
    if (!card || !CHILD_KEY[childName]) return;
    injectStyles();
    card.querySelector('.gbank')?.remove();
    const section = el('section', 'gbank');
    section.append(el('h3', 'gbank-title', '🏦 시간 저금통'), el('p', 'gbank-muted', '불러오는 중…'));
    const buttons = card.querySelectorAll(':scope > button');
    const anchor = buttons[buttons.length - 1];
    if (anchor && anchor !== card.firstElementChild) card.insertBefore(section, anchor);
    else card.append(section);
    const cached = cachedData(childName);
    if (cached) renderBank(section, cached);
    load(childName, { force: true }).then(result => {
      if (!section.isConnected) return;
      if (result.ok) { renderBank(section, result.data); paintPill(CHILD_KEY[childName], result.data); return; }
      // 키 문제면 옛 값이 있어도 안내로 바꾼다. 일시 오류면 앞서 받은 값을 그대로 둔다.
      if (AUTH_FAIL.has(result.reason)) paintUnlinked(CHILD_KEY[childName]);
      if (!cached || AUTH_FAIL.has(result.reason)) section.replaceChildren(el('h3', 'gbank-title', '🏦 시간 저금통'), el('p', 'gbank-muted', REASON_TEXT[result.reason] || REASON_TEXT.error));
    });
  }

  function injectStyles() {
    if (document.getElementById('gbank-styles')) return;
    const style = document.createElement('style');
    style.id = 'gbank-styles';
    style.textContent = `
      .gbank { margin: 16px 0; padding: 14px 16px; border-radius: 18px; background: #fffbeb; border: 2px solid #fde68a; color: #1e293b; }
      .gbank-title { margin: 0 0 8px; font-family: 'Jua', sans-serif; font-size: 1.15rem; }
      .gbank-hero { background: #ffffff; border-radius: 14px; padding: 10px 12px; margin-bottom: 10px; }
      .gbank-badge { font-family: 'Jua', sans-serif; font-size: 1.1rem; color: #b45309; }
      .gbank-amount { font-weight: 800; margin-top: 4px; }
      .gbank-next { font-size: 0.88rem; color: #475569; margin-top: 2px; }
      .gbank-ladder { list-style: none; margin: 0 0 10px; padding: 0; display: grid; gap: 4px; }
      .gbank-step { display: flex; gap: 6px; align-items: center; font-size: 0.85rem; color: #94a3b8; overflow-wrap: anywhere; }
      .gbank-step.is-reached { color: #334155; }
      .gbank-step.is-now { font-weight: 800; color: #b45309; }
      .gbank-step-mark { flex: none; }
      .gbank-sub { margin: 10px 0 4px; font-size: 0.92rem; }
      .gbank-list { margin: 0; padding-left: 18px; font-size: 0.85rem; display: grid; gap: 2px; overflow-wrap: anywhere; }
      .gbank-muted { margin: 4px 0 0; font-size: 0.82rem; color: #64748b; }
    `;
    document.head.appendChild(style);
  }

  window.GuardianBank = { load, updatePill, attachToModal };
})();
