// 🎯 미술 미션 — 전역 window.ArtMission (명세: docs/art_studio_spec.md §12)
// 그린 양(획·색·시간)을 세고, 미션 고르기·진행 띠·완성 창을 맡는다. 완성 기록은 이 기기에만 두고, 보상은 art-reward.js가 넣는다.
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtMission = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';

  const REST_MS = 15000; // 이보다 오래 쉰 시간은 그린 시간에 넣지 않는다
  const MINUTE = 60000;

  const pad = n => String(n).padStart(2, '0');
  const dayOf = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`; // 기기 날짜(KST)
  // 하루에 하나, 차례로 돌아간다
  const todayOf = (list, date) => list[Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) % list.length];
  const needOf = (group, mission) => ({ ...group.need, ...mission.need });

  /**
   * 그린 양 세기. 지운 획은 빠지고 다시 하면 돌아온다.
   * 지우개와 종이·레이어 바꾸기는 세지 않지만, 되돌리기 순서가 어긋나지 않게 자리는 남긴다.
   */
  function createTracker({ need, saved = {}, now = Date.now }) {
    const list = value => Array.isArray(value) ? value.filter(item => typeof item === 'string') : [];
    const count = value => Number.isFinite(value) && value > 0 ? value : 0;
    let base = { strokes: count(saved.strokes), colors: list(saved.colors) };
    let time = count(saved.ms), last = null, done = [], undone = [];
    const drawn = () => done.filter(Boolean);
    const strokes = () => base.strokes + drawn().length;
    const colors = () => [...new Set([...base.colors, ...drawn()])];
    return {
      // color: 그린 색('#rrggbb'). 세지 않을 일이면 null
      push(color) { done.push(color); undone = []; },
      undo() { if (done.length) undone.push(done.pop()); },
      redo() { if (undone.length) done.push(undone.pop()); },
      tick() {
        const at = now(), gap = last === null ? 0 : at - last;
        if (gap > 0 && gap <= REST_MS) time += gap;
        last = at;
      },
      clear() { base = { strokes: 0, colors: [] }; done = []; undone = []; }, // 새 종이. 그린 시간은 남긴다
      get progress() {
        const now_ = { strokes: strokes(), colors: colors().length, minutes: Math.floor(time / MINUTE) };
        return { ...now_, met: Object.keys(need).every(key => now_[key] >= need[key]) };
      },
      get snapshot() { return { strokes: strokes(), colors: colors(), ms: time }; }
    };
  }

  // ---------- 기기 기록 ----------
  function createBook({ child, storage }) {
    const NOW = `art_mission_now_${child}`, DONE = `art_mission_done_${child}`;
    const read = key => {
      try { const value = JSON.parse(storage.getItem(key)); return value && typeof value === 'object' ? value : null; } catch { return null; }
    };
    const write = (key, value) => { try { storage.setItem(key, JSON.stringify(value)); } catch { /* 이번만 기억 */ } };
    return {
      get current() { return read(NOW); },
      keep(id, snapshot) { write(NOW, { id, ...snapshot }); },
      drop() { try { storage.removeItem(NOW); } catch { /* 없으면 그만 */ } },
      done(id) { const item = (read(DONE) || {})[id]; return item && item.n > 0 ? item : null; },
      finish(id, day) {
        const all = read(DONE) || {}, old = all[id];
        all[id] = { n: (old && old.n > 0 ? old.n : 0) + 1, last: day };
        write(DONE, all);
      }
    };
  }

  // ---------- 화면 ----------
  /**
   * el: { bar, name, count, finish, picker, grid, hint, hintTitle, hintText, hintNeed, quit, party, partyText, partyReward, more }
   * reward(id): 보상을 넣고 알릴 글을 주는 약속 · phase('study'|'paused'): 공부 시간을 셀지
   * newPaper(): 새 종이로 바꾼다 · blank(): 종이가 비었는가 · settle(): 긋던 획을 끝낸다
   */
  function mount({ el, child, missions, storage, blank, newPaper, settle, confirm, notify, reward, phase }) {
    const group = missions[child], book = createBook({ child, storage }), doc = root.document;
    let mission = null, tracker = null, shown = '', cheered = false, parties = 0, finished = '';

    const needText = need => `${need.strokes}획 · ${need.colors}색 · ${need.minutes}분`;
    function render() {
      el.bar.hidden = !mission;
      if (!mission) { shown = ''; return; }
      const need = needOf(group, mission), { progress } = tracker, cap = key => Math.min(progress[key], need[key]);
      const text = `✏️ ${cap('strokes')}/${need.strokes}  🎨 ${cap('colors')}/${need.colors}  ⏱️ ${cap('minutes')}/${need.minutes}분`;
      el.name.textContent = `${mission.icon} ${mission.title}`;
      if (text !== shown) { el.count.textContent = text; shown = text; }
      el.count.hidden = progress.met;
      el.finish.hidden = !progress.met;
      if (progress.met && !cheered) { cheered = true; notify('미션을 다 채웠어요! 마음에 들면 「완성」을 눌러요'); }
      if (!progress.met) cheered = false;
    }
    const keep = () => book.keep(mission.id, tracker.snapshot);
    function begin(next, saved) {
      mission = next; cheered = false;
      tracker = createTracker({ need: needOf(group, next), saved });
      keep(); render();
      phase('study');
    }
    function end() { mission = null; tracker = null; book.drop(); render(); phase('paused'); }

    async function start(next) {
      el.picker.close();
      if (mission && mission.id === next.id) return showHint();
      settle();
      if (!blank() && await confirm('미션을 어디에 그릴까요? 새 종이를 고르면 지금 그림은 사라져요.', '새 종이', '지금 그림에 이어서')) newPaper();
      begin(next);
      showHint();
    }
    function showHint() {
      el.hintTitle.textContent = `${mission.icon} ${mission.title}`;
      el.hintText.textContent = mission.hint;
      el.hintNeed.textContent = `완성하려면: ${needText(needOf(group, mission))}`;
      el.hint.showModal();
    }
    function showPicker() {
      const today = todayOf(group.list, new Date());
      const cards = [today, ...group.list.filter(item => item !== today)].map(item => {
        const card = doc.createElement('button'), made = book.done(item.id);
        const line = (name, text) => Object.assign(doc.createElement('span'), { className: name, textContent: text });
        card.type = 'button'; card.className = 'art-mission-card';
        card.classList.toggle('is-today', item === today);
        card.append(line('art-mission-icon', item.icon), line('art-mission-title', item.title));
        const note = [item === today ? '오늘의 미션' : '', mission && mission.id === item.id ? '그리는 중' : '', made ? `완성 ${made.n}번` : ''].filter(Boolean).join(' · ');
        card.append(line('art-mission-note', note || needText(needOf(group, item))));
        card.addEventListener('click', () => start(item));
        return card;
      });
      el.grid.replaceChildren(...cards);
      el.picker.showModal();
    }
    function finish() {
      settle();
      if (!mission || !tracker.progress.met) return;
      const { id } = mission, party = ++parties;
      finished = mission.title;
      book.finish(id, dayOf(new Date()));
      const { n } = book.done(id);
      el.partyText.textContent = n > 1 ? `「${mission.title}」 미션을 벌써 ${n}번 완성했어요.` : `「${mission.title}」 미션을 처음 완성했어요.`;
      el.partyReward.textContent = '보상을 넣는 중이에요…';
      end();
      el.party.showModal();
      // 그사이 다른 미션을 완성했으면 앞 결과로 글을 덮지 않는다
      reward(id).then(text => { if (party === parties) el.partyReward.textContent = text; });
    }

    el.name.addEventListener('click', () => { if (mission) showHint(); });
    el.finish.addEventListener('click', finish);
    el.quit.addEventListener('click', () => { el.hint.close(); end(); notify('미션을 그만뒀어요. 그림은 그대로 있어요'); });
    el.more.addEventListener('click', () => { el.party.close(); showPicker(); });

    const saved = book.current, going = saved && group.list.find(item => item.id === saved.id);
    if (going) begin(going, saved);
    let savedAt = 0;
    return {
      showPicker,
      openToday() { return start(todayOf(group.list, new Date())); },
      // 되돌리기 장부가 바뀔 때마다 부른다. color는 방금 그린 색, 세지 않을 일이면 null
      history(how, color) {
        if (!tracker || !['push', 'undo', 'redo'].includes(how)) return;
        tracker[how](color);
        keep(); render();
      },
      tick() {
        if (!tracker) return;
        tracker.tick();
        const { ms } = tracker.snapshot;
        if (Math.abs(ms - savedAt) >= 5000) { savedAt = ms; keep(); render(); }
      },
      newPaper() { finished = ''; if (tracker) { tracker.clear(); keep(); render(); } },
      get id() { return mission ? mission.id : null; },
      /** 이 종이에 그린 미션 이름(없으면 빈 글). 작품 내기의 처음 제목 */
      get title() { return mission ? mission.title : finished; }
    };
  }

  return { REST_MS, dayOf, todayOf, needOf, createTracker, createBook, mount };
});
