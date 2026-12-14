// 📮 작품 내기 — 전역 window.ArtSubmit (명세: docs/art_studio_spec.md §12-2)
// 그림을 퀵업로드 길로 보내 노션 갤러리 카드를 만들고, 부모님께 우체통으로 알린다. 장부와 도장 확인은 art-stamp.js.
(function (root, factory) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const api = factory(root, isNode ? require('./art-mission.js') : root.ArtMission);
  if (isNode) module.exports = api;
  if (root) root.ArtSubmit = api;
})(typeof window !== 'undefined' ? window : null, function (root, ArtMission) {
  'use strict';

  const TITLE_MAX = 30, PARENTS = ['mom', 'dad'];
  const friendly = message => Object.assign(new Error(message), { friendly: true });
  const pad = n => String(n).padStart(2, '0');
  const cleanTitle = (text, fallback) => [...String(text || '').replace(/\s+/g, ' ').trim()].slice(0, TITLE_MAX).join('') || fallback;

  /**
   * 내는 일(화면 없음). log: ArtStamp 장부 · send(payload): window.sendQuickUpload · open(entry): 카드에 「기다림」 적기
   * 하루 한 작품. 끊긴 것은 같은 번호로 다시 보내 카드가 두 장 생기지 않게 한다(Worker가 같은 번호면 처음 것을 돌려준다).
   */
  function createSubmitter({ childName, log, send, open, now = () => new Date() }) {
    let busy = false;
    const ofToday = () => log.all().find(item => item.day === ArtMission.dayOf(now())) || null;
    function ticket(title) {
      const at = now(), day = ArtMission.dayOf(at);
      const file = `${day.replace(/-/g, '')}_${pad(at.getHours())}${pad(at.getMinutes())}${pad(at.getSeconds())}.jpg`;
      return { id: `up_${at.getTime()}_${Math.random().toString(36).slice(2, 7)}`, file, day, at: at.getTime(), title, page: null, state: 'send' };
    }
    async function run(title, image) {
      const old = ofToday();
      if (old && (old.state !== 'send' || old.arrived)) throw friendly('오늘 작품은 이미 냈어요.');
      const entry = old ? { ...old, title, at: now().getTime() } : ticket(title);
      // 장부를 못 적으면 도장을 확인할 수 없고 거듭 낼 수 있으므로 보내지 않는다
      if (!log.put(entry)) throw friendly('이 기기에 적어 둘 자리가 없어요. 부모님께 알려 주세요.');
      const data = await send({ id: entry.id, filename: entry.file, date: entry.day, author: childName, category: '작품', memo: title, image, createNotionPage: true });
      if (data.duplicate && data.memo) log.set(entry.id, { title: data.memo }); // 먼저 보낸 그림이 이미 가 있었다
      if (data.notionPageId) {
        log.set(entry.id, { page: data.notionPageId, state: 'card' });
        await open(log.get(entry.id)); // 실패하면 'card'로 남아 다음에 열 때 다시 한다
      } else if (data.duplicate) {
        log.set(entry.id, { arrived: true }); // 카드를 만드는 중일 수 있다. 다음에 열 때 번호를 찾는다
      } else {
        log.set(entry.id, { state: 'done', noCard: true });
      }
      return log.get(entry.id);
    }
    return {
      get busy() { return busy; },
      /** 오늘 낸 작품. 보내다 끊긴 것은 아직 안 낸 것으로 본다 */
      get today() { const item = ofToday(); return item && (item.state !== 'send' || item.arrived) ? item : null; },
      async submit(title, image) {
        if (busy) throw friendly('지금 보내는 중이에요.');
        busy = true;
        try { return await run(title, image); } finally { busy = false; }
      }
    };
  }

  /** 우체통으로 엄마·아빠에게 한 통씩. 번호를 장부에 적어 다시 보내도 두 통이 되지 않는다. 다 갔으면 true */
  async function tell({ mail, child, log, id }) {
    const entry = log.get(id);
    if (!entry || !mail || !mail.canSendAs(child)) return false;
    if (entry.told) return true;
    if (entry.state !== 'wait') return false; // 도장 화면에 아직 안 보이는 작품은 알리지 않는다
    const ids = entry.mail || Object.fromEntries(PARENTS.map(to => [to, mail.newClientId()]));
    log.set(id, { mail: ids });
    const text = `🎨 새 작품을 냈어요: 「${entry.title}」\n공부방 첫 화면 → 부모님 → 작품 도장에서 볼 수 있어요.`;
    const sent = await Promise.allSettled(PARENTS.map(to => mail.sendAs(child, { to, text, clientId: ids[to] })));
    const told = sent.every(item => item.status === 'fulfilled');
    if (told) log.set(id, { told });
    else console.warn('[작품 내기] 우체통 알림 실패', sent.filter(item => item.reason).map(item => item.reason.code || item.reason.message));
    return told;
  }

  /**
   * 화면. el: { ask, preview, who, title, note, ok, done, doneTitle, doneText, doneMail, connect, code, codeText, codeNote, codeOk, codeBox }
   * picture(): 보낼 그림(dataURL) · blank(): 아직 아무것도 안 그렸는가 · settle(): 긋던 획을 끝낸다 · titleNow(): 처음 적어 둘 제목
   */
  function mount({ el, child, childName, prize, bonus, log, submitter, mail, picture, blank, settle, titleNow, notify }) {
    let image = '', draft = '', sending = false;

    function showDone(entry, told) {
      el.doneTitle.textContent = `📮 「${entry.title}」`;
      el.doneText.textContent = entry.noCard ? '그림은 잘 갔어요. 도장 카드는 만들지 못해서, 부모님께 직접 보여 주세요.'
        : entry.by ? `${entry.by}가 도장을 찍었어요. 내일 또 낼 수 있어요.`
        : `작품을 냈어요! 부모님이 도장을 찍으면, 이 기기에서 미술을 다시 열 때 ${prize} ${bonus}개를 받아요.`;
      const linked = Boolean(mail && mail.canSendAs(child));
      el.doneMail.textContent = entry.noCard || entry.by ? '' : told ? '🔔 부모님 우체통으로 알렸어요.'
        : linked ? '부모님께 알림은 보내지 못했어요. 직접 말해 주세요.' : '부모님 폰에는 알림이 가지 않아요. 직접 말해 주세요.';
      el.connect.hidden = linked || !mail || Boolean(entry.noCard || entry.by);
      el.done.showModal();
    }

    function show() {
      if (sending) return notify('지금 보내는 중이에요. 잠깐만 기다려 주세요');
      const sent = submitter.today;
      if (sent) return showDone(sent, sent.told);
      settle();
      if (blank()) return notify('아직 빈 종이예요. 그림을 그린 다음에 내 주세요');
      image = picture();
      el.preview.src = image;
      el.who.textContent = `${childName} 작품으로 낼까요?`;
      el.title.value = draft || titleNow();
      el.note.textContent = '하루에 한 작품만 낼 수 있어요.';
      el.ask.showModal();
    }

    async function send() {
      if (sending) return;
      sending = true; // 알림까지 끝나야 다시 누를 수 있다
      const title = cleanTitle(el.title.value, titleNow());
      el.ask.close(); // 가족 키를 묻는 창이 이 창 뒤에 가려지지 않게
      notify('그림을 보내는 중이에요…', 180000);
      try {
        const entry = await submitter.submit(title, image);
        const told = await tell({ mail, child, log, id: entry.id });
        draft = '';
        notify('');
        showDone(log.get(entry.id) || entry, told);
      } catch (error) {
        console.warn('[작품 내기]', error);
        draft = title;
        notify('');
        el.note.textContent = error.friendly ? error.message : '작품을 보내지 못했어요. 다시 해 주세요.';
        if (!root.document.querySelector('dialog[open]')) { el.title.value = title; el.ask.showModal(); } else notify(el.note.textContent);
      } finally {
        sending = false;
      }
    }

    // ---------- 알림 연결: 부모님이 이 기기에서 아이마다 한 번 ----------
    el.connect.addEventListener('click', () => {
      el.done.close();
      el.codeText.textContent = `부모님이 해 주세요. 가족 코드를 한 번 넣으면, ${childName} 작품이 올 때 부모님 우체통으로 알려요.`;
      el.codeNote.textContent = ''; el.code.value = '';
      el.codeBox.showModal();
    });
    async function connect() {
      if (el.codeOk.disabled) return; // 엔터를 거듭 눌러 시도 횟수가 깎이지 않게
      const familyCode = el.code.value.trim();
      if (!familyCode) return el.code.focus();
      el.codeOk.disabled = true;
      try {
        await mail.registerSender({ familyCode, member: child, label: '그림 그리는 기기' });
        el.codeBox.close();
        const sent = submitter.today, told = sent && await tell({ mail, child, log, id: sent.id });
        notify(told ? '연결했어요. 오늘 작품도 부모님께 알렸어요' : '연결했어요. 다음 작품부터 부모님께 알려요');
      } catch (error) {
        el.codeNote.textContent = error.remaining === undefined ? error.message : `${error.message} (${error.remaining}번 더 해 볼 수 있어요)`;
      } finally {
        el.code.value = ''; el.codeOk.disabled = false;
      }
    }
    const onEnter = (input, run) => input.addEventListener('keydown', event => { if (event.key === 'Enter' && !event.isComposing) { event.preventDefault(); run(); } });
    el.ok.addEventListener('click', send);
    el.codeOk.addEventListener('click', connect);
    onEnter(el.title, send); onEnter(el.code, connect);
    return {
      show,
      /** 기다리는 작품 가운데 아직 못 알린 것을 알린다(스튜디오를 열 때) */
      async tellLate() { for (const entry of log.all()) if (entry.state === 'wait' && !entry.told) await tell({ mail, child, log, id: entry.id }); }
    };
  }

  return { TITLE_MAX, cleanTitle, createSubmitter, tell, mount };
});
