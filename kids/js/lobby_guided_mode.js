/**
 * 🧭 lobby_guided_mode.js — 로비 「안내 모드」 (docs/today_path_spec.md §17)
 * - 켜면: 「오늘 할 일」 큰 버튼 하나 + 접힌 「더 공부하기」·「놀이 서랍」. 끄면 아무것도 그리지 않는다(기존 로비 그대로).
 * - 켜짐 판정은 TodayPath.guidedOn(아이 전용 설정 키), 진행 상태는 lobby_today_path.js가 update로 알려 준다.
 * - 구역을 접고 펴는 일은 html 클래스(guided-on·guided-more-open·guided-play-open)와 lobby-themes.css가 한다.
 * - 전역: LobbyGuidedMode.sync(userKey) · update(childKey, data) · holdPlay()
 */
(function () {
  'use strict';

  const SUBJECT_EMOJI = { korean: '📖', math: '🧮', english: '🔤', society: '🏛️', science: '🧪', haru: '🌱' };
  const LOADING_LIMIT_MS = 25000; // 노선 편성이 이보다 늦으면 실패로 보고 서랍을 연다
  const NUDGE_MS = 3200;

  let active = null;        // 'minseo' | 'minsu'
  let on = false;
  const latest = {};        // 아이별 마지막 상태 (꺼져 있을 때 온 것도 기억해 두었다가 켜지면 바로 그린다)
  let moreOpen = null;      // null = 자동
  let playOpen = null;
  let nudgeTimer = null;
  let quizHome = null;      // 가족 퀴즈 카드의 원래 자리

  const root = document.documentElement;
  const cap = key => (key === 'minseo' ? 'Minseo' : 'Minsu');
  const viewOf = key => document.getElementById(`${key}LobbyView`);
  const boxOf = key => document.getElementById(`guidedBox${cap(key)}`);
  const isParent = () => !!(window.TodayPath && window.TodayPath.isParentSession(localStorage));

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  /** { mode: loading|failed|before|doing|done, ... } */
  function current() {
    const data = latest[active];
    if (!window.TodayPath || !window.LobbyTodayPath || (data && data.failed)) return { mode: 'failed' };
    if (!data || data.loading) return { mode: 'loading' };
    const status = window.TodayPath.guidedStatus(data.route, data.done, data.bonus);
    return status ? { ...status, mode: status.state } : { mode: 'failed' };
  }

  const isFree = mode => mode === 'done' || mode === 'failed';

  function applyOpenState(mode) {
    const play = isFree(mode) ? playOpen !== false : (isParent() && playOpen === true);
    const more = moreOpen === null ? mode === 'failed' : moreOpen;
    root.classList.toggle('guided-play-open', on && play);
    root.classList.toggle('guided-more-open', on && more);
    return { play, more };
  }

  // ---------- 그리기 ----------
  function buildMain(st) {
    const goal = st.mode === 'before' || st.mode === 'doing';
    const main = el(goal ? 'a' : 'div', `gm-main is-${st.mode}`);
    if (goal) main.href = window.TodayPath.guidedHref(st.next, active);
    const subject = goal ? window.TodayPath.SUBJECTS[st.next.subject] || '' : '';
    const icon = goal ? SUBJECT_EMOJI[st.next.subject] || '⭐' : { done: '🎉', failed: '🌈', loading: '🌟' }[st.mode];
    const title = {
      loading: '오늘 할 일을 고르고 있어!', failed: '오늘은 마음껏 골라 볼까?', done: '오늘 할 일 끝!',
      before: '오늘 할 일 시작!', doing: `다음은 ${subject}!`
    }[st.mode];
    const sub = {
      loading: '조금만 기다려 줘', failed: '아래에서 하고 싶은 걸 골라 봐', done: '정말 멋져! 이제 신나게 놀자',
      before: `${subject}부터 해 볼까?`, doing: '하나씩 하면 금방이야'
    }[st.mode];
    const head = el('span', 'gm-head');
    const text = el('span', 'gm-text');
    const iconEl = el('span', 'gm-icon', icon);
    iconEl.setAttribute('aria-hidden', 'true');
    text.append(el('span', 'gm-title', title), el('span', 'gm-sub', sub));
    head.append(iconEl, text);
    if (goal) {
      const go = el('span', 'gm-go', '▶');
      go.setAttribute('aria-hidden', 'true');
      head.append(go);
    }
    main.append(head);
    if (st.marks) {
      const row = el('span', 'gm-steps');
      row.setAttribute('role', 'img');
      const gift = st.total === 4; // 완주 보너스 +3은 네 칸을 다 채웠을 때만 나간다 (lobby_today_path.js)
      row.setAttribute('aria-label', `${st.total}개 중 ${st.count}개 했어요.${gift ? ' 다 하면 선물 3개' : ''}`);
      const nextIndex = st.marks.findIndex(m => !m.done);
      st.marks.forEach((m, i) => row.append(el('span', `gm-step${m.done ? ' is-done' : ''}${i === nextIndex ? ' is-next' : ''}`, m.done ? '✓' : SUBJECT_EMOJI[m.subject] || '⭐')));
      if (gift) row.append(el('span', 'gm-gift', '🎁 +3'));
      row.append(el('span', 'gm-count', `${st.count}/${st.total}`));
      main.append(row);
    }
    return main;
  }

  function buildShortcuts() {
    const row = el('div', 'gm-shortcuts');
    const add = (text, onClick) => {
      const btn = el('button', 'gm-shortcut', text);
      btn.type = 'button';
      btn.addEventListener('click', onClick);
      row.append(btn);
    };
    const haru = typeof SUBJECT_META !== 'undefined' && SUBJECT_META.haru ? SUBJECT_META.haru.href : 'kids/subjects/haru/haru.html';
    const child = active;
    add('🌱 하루 체크인', () => { window.location.href = `${haru}?user=${child}`; });
    add('📅 시간표', () => window.navigateToHub('timetable', child));
    return row;
  }

  function buildHandle(kind, open, free) {
    const btn = el('button', `gm-handle gm-made is-${kind}`);
    btn.type = 'button';
    const text = kind === 'play'
      ? ['🧸 놀이 서랍', free ? '하고 싶은 걸 골라 봐!' : '오늘 할 일을 하면 활짝 열려']
      : ['📚 더 공부하기', '다른 공부도 고를 수 있어'];
    const label = el('span', 'gm-handle-text');
    label.append(el('strong', '', text[0]), el('span', 'gm-handle-sub', text[1]));
    btn.append(label, el('span', 'gm-arrow', open ? '▲' : '▼'));
    btn.setAttribute('aria-expanded', String(open));
    btn.addEventListener('click', () => {
      if (kind === 'more') moreOpen = !open;
      else if (holdPlay()) return;
      else playOpen = !open;
      paint();
    });
    return btn;
  }

  function clearMade() {
    document.querySelectorAll('.gm-made').forEach(node => node.remove());
    if (quizHome) {
      delete quizHome.card.dataset.guided;
      quizHome.parent.insertBefore(quizHome.card, quizHome.next && quizHome.next.parentNode === quizHome.parent ? quizHome.next : null);
      quizHome = null;
    }
  }

  /** 가족 퀴즈 카드는 놀이 서랍에 속한다. 민서 화면에서는 과목 지도 안에 있어 켜져 있는 동안만 서랍 쪽으로 옮긴다 */
  function placeQuizCard(playSection) {
    const card = document.getElementById(`familyQuizCard${cap(active)}`);
    if (!card || playSection.contains(card)) return;
    quizHome = { card, parent: card.parentElement, next: card.nextSibling || null };
    card.dataset.guided = 'play';
    playSection.after(card);
  }

  function paint() {
    clearMade();
    const box = active && boxOf(active);
    ['minseo', 'minsu'].forEach(key => { const b = boxOf(key); if (b && (!on || key !== active)) { b.hidden = true; b.replaceChildren(); } });
    root.classList.toggle('guided-on', on);
    if (!on || !box) {
      root.classList.remove('guided-play-open', 'guided-more-open');
      return;
    }
    const st = current();
    const open = applyOpenState(st.mode);
    const say = el('p', 'gm-say');
    say.setAttribute('role', 'status');
    box.replaceChildren(say, buildMain(st), buildShortcuts());
    box.hidden = false;
    const view = viewOf(active);
    const more = view.querySelector('[data-guided="more"]');
    const play = view.querySelector('section[data-guided="play"]');
    if (more) more.before(buildHandle('more', open.more));
    if (play) {
      play.before(buildHandle('play', open.play, isFree(st.mode)));
      placeQuizCard(play);
      const parent = el('a', 'gm-parent gm-made', '부모님 설정');
      parent.href = `monster_lab.html?user=${active}&parent=1`;
      play.parentElement.append(parent);
    }
  }

  // ---------- 바깥에서 부르는 것 ----------
  /** 아이를 바꾸거나 설정이 바뀌었을 때: 켜짐을 다시 읽고 그린다 */
  function sync(userKey) {
    const key = userKey === 'minseo' ? 'minseo' : 'minsu';
    if (key !== active) { moreOpen = null; playOpen = null; }
    active = key;
    on = !!(window.TodayPath && window.TodayPath.guidedOn(localStorage, key));
    if (on && !latest[key]) update(key, { loading: true }); // 상태가 끝내 안 와도 25초 뒤에는 서랍이 열리게
    else paint();
  }

  /** 오늘의 길 상태: { route, done, bonus } | { loading } | { failed } */
  function update(childKey, data) {
    latest[childKey] = data;
    if (data && data.loading) {
      setTimeout(() => { if (latest[childKey] === data) update(childKey, { failed: true }); }, LOADING_LIMIT_MS);
    }
    if (on && childKey === active) paint();
  }

  /** 놀이로 가려 할 때: 아직이면 막는 느낌 없이 큰 버튼을 가리키고 true. 꺼짐·완료·실패·부모 검수면 false */
  function holdPlay() {
    if (!on || isParent()) return false;
    const mode = current().mode;
    if (isFree(mode)) return false;
    nudge(mode === 'loading' ? '조금만 기다려 줘, 금방 준비할게!' : '이것만 하고 같이 놀자!');
    return true;
  }

  function nudge(text) {
    const box = boxOf(active);
    const say = box && box.querySelector('.gm-say');
    if (!say) return;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    say.textContent = text;
    box.classList.remove('is-nudge');
    void box.offsetWidth; // 같은 움직임을 처음부터 다시
    box.classList.add('is-nudge');
    clearTimeout(nudgeTimer);
    nudgeTimer = setTimeout(() => { say.textContent = ''; box.classList.remove('is-nudge'); }, NUDGE_MS);
  }

  window.addEventListener('pageshow', event => {
    if (event.persisted && window.__activeLobbyUser) sync(window.__activeLobbyUser);
  });

  window.LobbyGuidedMode = { sync, update, holdPlay };
})();
