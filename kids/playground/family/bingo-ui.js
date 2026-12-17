// 가족 낱말 빙고 화면. 요정 대결(한 기기 저장)과 가족 방의 확정 스냅샷 경로를 나눕니다 (docs/family_bingo_spec.md §5·§6).
(() => {
  const E = window.BingoEngine, F = window.FamilyPlayers, KEY = 'familyBingoGame', DRAFT = 'familyBingoDraft';
  const MODES = { helper: '도우미', tactic: '전술', classic: '클래식' };
  const LEVELS = { easy: '쉬움', normal: '보통' };
  const FAIRY = { id: 'p2', name: '요정', avatar: { type: 'emoji', value: '🧚' }, assist: 'classic' };
  const config = { size: 3, target: 2, themeId: 'food' };
  const $ = id => document.getElementById(id);
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  let state = null, saved = null, setup = null, muted = false, booted = false, level = 'normal', levelTouched = false;
  let room = null, roomUI = null, roomSnapshot = null, roomLocked = false, roomInvalid = false;
  let effectGeneration = 0, fairyTimer = null, selected = null, draft = null, sentReady = false, notice = '', finished = '';

  // 받침이 있으면 「이·을」, 없으면 「가·를」을 붙입니다.
  const batchim = text => { const c = text.charCodeAt(text.length - 1) - 0xAC00; return c >= 0 && c <= 11171 && c % 28 !== 0; };
  const subject = name => `${name}${batchim(name) ? '이' : '가'}`;
  const object = word => `'${word}'${batchim(word) ? '을' : '를'}`;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }
  function button(text, action, className) {
    const node = element('button', text, className);
    node.type = 'button'; node.addEventListener('click', action);
    return node;
  }
  function choice(text, entries, value, onChange) {
    const label = element('label', text), select = element('select');
    select.setAttribute('aria-label', text);
    const fill = (list, current) => {
      select.replaceChildren(...list.map(([v, name]) => { const o = element('option', name); o.value = v; return o; }));
      select.value = current;
    };
    fill(entries, value);
    select.addEventListener('change', () => onChange(select.value));
    label.append(select);
    return { label, select, fill };
  }

  function setView(id) {
    ['setupView', 'resumeView', 'gameView', 'roomView'].forEach(view => { if ($(view)) $(view).hidden = view !== id; });
    if (!room && id === 'gameView' && $('roomStatus')) $('roomStatus').hidden = true;
  }
  function stopAudio() { if (typeof window.stopFairyTTS === 'function') window.stopFairyTTS(); }
  function say(text, after) {
    if (muted || typeof window.speakFairyTTS !== 'function') { if (after) after(); return; }
    let done = false;
    const finish = () => { if (!done) { done = true; if (after) after(); } };
    try { Promise.resolve(window.speakFairyTTS(text, finish, { skipPreset: true })).catch(finish); }
    catch { finish(); }
  }
  const praise = () => { if (!muted && typeof window.fairyPraise === 'function') window.fairyPraise(); };
  function quiet() { effectGeneration++; clearTimeout(fairyTimer); fairyTimer = null; stopAudio(); }

  // ── 판 검사 (가족 방) ─────────────────────────────────────────────
  function validSnapshot(s) {
    try {
      if (!window.FamilyRoomUI.validRoom(s, 'bingo') || s.room.maxSeats !== 4) return false;
      if (s.room.phase === 'lobby') return s.state === null;
      const v = s.state;
      return v?.gameType === 'bingo' && v.v === 1 && E.isValidState(v) && v.players.length === s.seats.length &&
        v.players.every(p => !p.fairy && window.FamilyRoomUI.usableAvatar(p.avatar) && s.seats.some(seat => seat.id === p.id));
    } catch { return false; }
  }
  function inputFor(s, locked) {
    return !!s && !locked && s.room.phase === 'playing' && s.state?.stage === 'play' && !s.state.result &&
      window.FamilyRoom.permissionsFor(s).turn;
  }
  function effectsFor(previous, current, initial = false) {
    const v = current.state, p = previous?.state || null, rights = window.FamilyRoom.permissionsFor(current);
    const mine = window.FamilyRoom.ownSeats(current).map(seat => seat.id);
    const changed = !initial && !!previous && current.room.rev > previous.room.rev && !same(p, v);
    const called = changed && v.calledWords.length > (p?.round === v.round ? p.calledWords.length : 0);
    const lines = (state, id) => state?.boards[id]?.length ? E.countLines(state.boards[id], state.calledWords) : 0;
    const before = p?.round === v.round ? p : null;
    return { read: called && !mine.includes(v.lastCall.by), word: called ? v.lastCall.word : '',
      praise: called && !v.result && mine.some(id => lines(v, id) > lines(before, id)),
      build: changed && v.stage === 'build' && (p?.stage !== 'build' || p.round !== v.round),
      begun: changed && v.stage === 'play' && p?.stage === 'build', end: changed && v.stage === 'result',
      winner: !!v.result && v.result.winners.some(id => mine.includes(id)),
      focus: !initial && rights.turn && v.stage === 'play' && (!previous || !window.FamilyRoom.permissionsFor(previous).turn || changed),
      host: rights.host, seated: rights.seated };
  }

  // ── 누가 이 기기의 사람인가 ───────────────────────────────────────
  function owned() {
    if (!state) return [];
    if (room) return roomSnapshot ? window.FamilyRoom.ownSeats(roomSnapshot).map(p => p.id) : [];
    return state.players.filter(p => !p.fairy).map(p => p.id);
  }
  function meId() {
    const ids = owned();
    if (!ids.length) return null;
    if (state.stage === 'build') return ids.find(id => !state.ready[id]) || ids[0];
    const turn = state.players[state.turnPlayer]?.id;
    return ids.includes(turn) ? turn : ids[0];
  }
  const person = id => state.players.find(p => p.id === id);
  const current = () => state.players[state.turnPlayer];
  const canCall = () => !!state && state.stage === 'play' && !roomInvalid &&
    (room ? inputFor(roomSnapshot, roomLocked) : !current().fairy);

  // ── 판 채우기 초안 (이 기기에만, 새로고침 대비 저장) ──────────────────
  function ensureDraft() {
    const me = meId(), size = state.config.size;
    const key = { code: room ? roomSnapshot?.room.code : 'local', seat: me, round: state.round, size };
    if (draft && same(draft.key, key)) return;
    let stored = null;
    try { stored = JSON.parse(localStorage.getItem(DRAFT)); } catch { stored = null; }
    const ok = stored && same(stored.key, key) && Array.isArray(stored.board) && stored.board.length === size * size &&
      stored.board.every(w => typeof w === 'string') && Array.isArray(stored.custom) && stored.custom.every(w => typeof w === 'string');
    draft = ok ? { key, board: stored.board, custom: stored.custom } : { key, board: Array(size * size).fill(''), custom: [] };
  }
  function saveDraft() { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch { /* 저장이 막혀도 이 화면에서는 계속합니다. */ } }
  const pool = () => [...new Set([...E.wordsFor(state.config.themeId), ...draft.custom])];
  const building = () => state.stage === 'build' && !!meId() && !state.ready[meId()];
  const editable = () => building() && !roomInvalid && !(room && roomLocked);

  function placeWord(word) {
    if (!editable()) return;
    const index = draft.board.indexOf('');
    if (index < 0) { notice = '판이 다 찼어요. 판의 낱말을 누르면 빠져요.'; renderGame(); return; }
    if (draft.board.includes(word)) return;
    draft.board[index] = word; notice = ''; saveDraft(); renderGame();
  }
  function autoFill() {
    if (!editable()) return;
    try { draft.board = E.autoFill(draft.board, pool(), state.config.size); notice = ''; }
    catch (e) { notice = e.message; }
    saveDraft(); renderGame();
  }
  function clearBoard() {
    if (!editable()) return;
    draft.board = draft.board.map(() => ''); notice = ''; saveDraft(); renderGame();
  }
  function addCustom() {
    if (!editable()) return;
    const result = E.checkWord($('customInput').value, draft.board.filter(Boolean), state.config.size);
    if (!result.ok) { notice = result.reason; renderGame(); return; }
    $('customInput').value = '';
    if (!pool().includes(result.word)) draft.custom.push(result.word);
    saveDraft();
    if (draft.board.includes('')) placeWord(result.word);
    else { notice = `${object(result.word)} 칩에 넣었어요.`; renderGame(); }
  }
  function sendReady() {
    if (!editable() || draft.board.includes('')) return;
    const me = meId();
    try {
      if (room) {
        if (!room.submit(E.setBoard(roomSnapshot.state, me, draft.board))) return;
        sentReady = true; notice = ''; return;
      }
      state = E.setBoard(state, me, draft.board); notice = ''; persist(); renderGame(); announcePlay();
    } catch (e) { notice = e.message; renderGame(); }
  }
  function sendUnready() {
    if (!room || roomLocked || roomInvalid || state.stage !== 'build') return;
    const me = owned().find(id => state.ready[id]);
    if (me) room.submit(E.unready(roomSnapshot.state, me));
  }

  // ── 부르기 ───────────────────────────────────────────────────────
  function tapCell(index) {
    if (building()) {
      if (!editable() || !draft.board[index]) return;
      draft.board[index] = ''; notice = ''; saveDraft(); renderGame(); return;
    }
    if (!canCall()) return;
    const me = meId(), word = state.boards[me][index];
    if (state.calledWords.includes(word)) return;
    if (selected === index) { callWord(me, word); return; }
    selected = index; renderGame();
    if (person(me).assist === 'helper') { stopAudio(); say(word); }
    $('board').children[index]?.focus({ preventScroll: true });
  }
  function callWord(id, word) {
    let next;
    try { next = E.call(room ? roomSnapshot.state : state, id, word); } catch { return; }
    selected = null;
    if (room) { if (!roomLocked && !roomInvalid) room.submit(next); return; }
    const before = state; state = next; persist(); renderGame(); localEffects(before);
  }
  function localEffects(before) {
    const human = owned()[0], token = effectGeneration;
    if (state.result) { $('endTitle').focus(); celebrate({ reward: state.result.winners.includes(human) }); return; }
    const gained = E.countLines(state.boards[human], state.calledWords) > E.countLines(before.boards[human], before.calledWords);
    stopAudio();
    say(state.lastCall.word, () => { if (gained && token === effectGeneration) praise(); });
  }
  function scheduleFairy() {
    if (room || !state || state.stage !== 'play' || !current().fairy || fairyTimer) return;
    const token = effectGeneration;
    fairyTimer = setTimeout(() => {
      fairyTimer = null;
      if (room || token !== effectGeneration || !state || state.stage !== 'play' || !current().fairy) return;
      const fairy = current();
      callWord(fairy.id, E.fairyPick(state.boards[fairy.id], state.calledWords, fairy.fairy));
    }, 1600);
  }

  // ── 그리기 ───────────────────────────────────────────────────────
  function renderBoard(words, mode) {
    const host = $('board'), size = state.config.size, me = meId();
    const called = new Set(state.calledWords), lines = new Set(mode === 'play' ? E.lineCells(words, state.calledWords) : []);
    const near = new Set(mode === 'play' && person(me)?.assist === 'helper' ? E.nearLines(words, state.calledWords) : []);
    host.replaceChildren(); host.style.setProperty('--size', size); host.className = `bingo-board size-${size}`;
    host.hidden = !words.length;
    words.forEach((word, i) => {
      const checked = mode === 'play' && called.has(word), cell = button(word, () => tapCell(i), 'bingo-cell');
      if (!word) cell.classList.add('empty');
      if (checked) cell.classList.add('checked');
      if (lines.has(i)) cell.classList.add('line');
      if (near.has(i) && !checked) cell.classList.add('near');
      if (selected === i && mode === 'play') cell.classList.add('selected');
      if (mode === 'play' && state.lastCall?.word === word) cell.classList.add('last');
      cell.setAttribute('aria-label', `${Math.floor(i / size) + 1}째 줄 ${i % size + 1}번 칸, ${word || '빈 칸'}${checked ? ', 불렸어요' : ''}`);
      cell.disabled = mode === 'build' ? !word || !editable() : mode !== 'play' || checked || !canCall();
      host.append(cell);
    });
  }
  function renderTray(show) {
    const tray = $('tray');
    tray.hidden = !show; tray.replaceChildren();
    if (!show) return;
    const onBoard = new Set(draft.board);
    pool().filter(w => !onBoard.has(w)).forEach(w => {
      const chip = button(w, () => placeWord(w), `bingo-chip${draft.custom.includes(w) ? ' custom' : ''}`);
      chip.disabled = !editable(); tray.append(chip);
    });
  }
  function renderPlayers() {
    const host = $('playersStatus');
    host.replaceChildren();
    state.players.forEach((p, i) => {
      const card = element('div', undefined, `bingo-player${state.stage === 'play' && state.turnPlayer === i ? ' current' : ''}`);
      const avatar = element('span'); F.playerAvatar(avatar, p, state.players);
      const status = state.stage === 'build' ? (state.ready[p.id] ? '✅ 준비' : '✏️ 채우는 중') :
        `${E.countLines(state.boards[p.id], state.calledWords)}줄`;
      const info = element('div'); info.append(element('strong', p.name), element('span', status));
      card.append(avatar, info);
      host.append(card);
    });
  }
  function renderBanner() {
    const banner = $('callBanner'), call = state.lastCall, me = meId();
    banner.hidden = !call || state.stage === 'build';
    if (banner.hidden) return;
    const who = owned().includes(call.by) ? '내가' : subject(person(call.by).name);
    const missing = me && !owned().includes(call.by) && !state.boards[me].includes(call.word) ? ' — 내 판에는 없어요' : '';
    banner.textContent = `${who} ${object(call.word)} 불렀어요${missing}`;
  }
  function renderEnd() {
    const result = state.result, names = result.winners.map(id => person(id).name);
    $('endTitle').textContent = names.length > 1 ? `🤝 함께 우승! ${names.join(' · ')}` :
      `🏆 ${subject(names[0])} 먼저 ${state.config.target}줄을 만들었어요!`;
    $('winners').replaceChildren(...result.winners.map(id => {
      const avatar = element('span'); F.playerAvatar(avatar, person(id), state.players); return avatar;
    }));
    $('allBoards').replaceChildren(...state.players.map(p => {
      const board = state.boards[p.id], called = new Set(state.calledWords), lines = new Set(E.lineCells(board, state.calledWords));
      const figure = element('figure', undefined, `bingo-mini${result.winners.includes(p.id) ? ' winner' : ''}`);
      const grid = element('div', undefined, 'bingo-mini-grid'); grid.style.setProperty('--size', state.config.size);
      board.forEach((w, i) => grid.append(element('span', w, lines.has(i) ? 'line' : called.has(w) ? 'checked' : '')));
      figure.append(element('figcaption', `${result.winners.includes(p.id) ? '👑 ' : ''}${p.name} · ${result.lines[p.id]}줄`), grid);
      return figure;
    }));
    const seated = !room || window.FamilyRoom.permissionsFor(roomSnapshot).seated;
    $('playAgain').disabled = !seated || (room && (roomLocked || roomInvalid));
    $('backToSetup').textContent = !room ? '처음으로' : window.FamilyRoom.permissionsFor(roomSnapshot).host ? '대기실로' : '방 나가기';
    const key = `${room ? roomSnapshot.room.code : 'local'}:${state.round}:${state.calledWords.length}`;
    if (finished !== key) {
      finished = key;
      if (typeof document.dispatchEvent === 'function' && typeof CustomEvent === 'function')
        document.dispatchEvent(new CustomEvent('bingo:finish', { detail: E.summary(state) }));
    }
  }
  function renderGame() {
    setView('gameView');
    const stage = state.stage, me = meId(), build = building(), end = stage === 'result';
    if (build) ensureDraft();
    const words = build ? draft.board : me && state.boards[me].length ? state.boards[me] : [];
    const turn = current(), mine = me && state.boards[me].length ? E.countLines(state.boards[me], state.calledWords) : 0;
    renderBanner();
    ['turnHeading', 'progressText', 'board', 'helpText', 'playersStatus', 'calledList'].forEach(id => { $(id).hidden = end; });
    $('endView').hidden = !end;
    $('buildTools').hidden = !build; $('readyButton').hidden = !build;
    if (!build) $('customRow').hidden = true;
    $('unreadyButton').hidden = !(room && stage === 'build' && owned().some(id => state.ready[id]) && !build);
    $('unreadyButton').disabled = roomLocked || roomInvalid;
    ['autoFill', 'clearBoard', 'customToggle', 'customAdd'].forEach(id => { $(id).disabled = !editable(); });
    $('readyButton').disabled = !editable() || draft?.board.includes('') !== false;
    if (end) { renderEnd(); return; }
    renderBoard(words, build ? 'build' : stage === 'play' && me ? 'play' : 'wait');
    renderTray(build);
    renderPlayers();
    const heading = build ? person(me) : stage === 'build' ? person(me) || turn : turn;
    F.playerAvatar($('turnAvatar'), heading, state.players);
    if (build) {
      const filled = draft.board.filter(Boolean).length, total = draft.board.length;
      $('turnBanner').textContent = `${person(me).name}, 판을 채워요`;
      $('progressText').textContent = `${filled} / ${total}칸 · 목표 ${state.config.target}줄`;
      $('helpText').textContent = notice || (filled < total ? '아래 칩을 누르면 빈 칸에 들어가요.' : '다 채웠어요! 「준비 완료」를 눌러요.');
    } else if (stage === 'build') {
      $('turnBanner').textContent = me ? '다른 사람이 판을 채우고 있어요' : '모두 판을 채우고 있어요';
      $('progressText').textContent = `목표 ${state.config.target}줄`;
      $('helpText').textContent = notice || (me ? '모두 준비하면 시작해요.' : '구경 중이에요. 판은 끝나면 모두 보여요.');
    } else {
      $('turnBanner').textContent = canCall() ? `${turn.name} 차례! 부를 낱말을 골라요` :
        turn.fairy ? '🧚 요정이 고르는 중…' : `${turn.name} 차례예요. 기다려요`;
      $('progressText').textContent = me ? `나 ${mine}줄 · 목표 ${state.config.target}줄` : `목표 ${state.config.target}줄`;
      const near = me && person(me).assist !== 'classic' ? E.nearLines(state.boards[me], state.calledWords).length : 0;
      $('helpText').textContent = !me ? '구경 중이에요. 판은 끝나면 모두 보여요.' : selected !== null && canCall() ?
        `${object(state.boards[me][selected])} 부를까요? 한 번 더 누르면 불러요.` :
        near && person(me).assist === 'helper' ? '반짝이는 칸이 불리면 한 줄이 돼요!' :
        near ? `한 칸 남은 줄 ${near}개` : '';
    }
    $('calledList').textContent = state.calledWords.length ? `불린 낱말 ${state.calledWords.length}개: ${state.calledWords.join(' · ')}` : '';
    scheduleFairy();
  }
  function redraw() {
    const index = [...$('board').children].indexOf(document.activeElement);
    renderGame();
    if (index >= 0) $('board').children[index]?.focus({ preventScroll: true });
  }

  // ── 소리·결과 ────────────────────────────────────────────────────
  function announceBuild() { say('판을 채워요! 낱말 칩을 눌러 빈 칸에 넣어요.'); }
  function announcePlay() { say(`모두 준비됐어요! ${current().name} 먼저 불러요.`); }
  function celebrate({ speak = true, reward = true } = {}) {
    stopAudio();
    const done = JSON.stringify(state), token = effectGeneration;
    const give = () => {
      if (reward && !muted && JSON.stringify(state) === done && token === effectGeneration &&
          typeof window.fairyReward === 'function') window.fairyReward();
    };
    if (!speak) { give(); return; }
    const names = state.result.winners.map(id => person(id).name);
    say(names.length > 1 ? `함께 우승이에요! ${names.join(', ')}` : `${subject(names[0])} 먼저 ${state.config.target}줄을 만들었어요!`, give);
  }

  // ── 한 기기 저장 (요정 대결) ──────────────────────────────────────
  function removeSaved() { try { localStorage.removeItem(KEY); } catch { /* 저장이 막혀도 판은 계속됩니다. */ } }
  function persist() {
    if (room) return;
    try {
      if (state.result) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(state));
      $('saveStatus').textContent = '';
    } catch { $('saveStatus').textContent = '이 기기에 저장하지 못했어요. 창을 닫으면 이어서 할 수 없어요.'; }
  }
  function readSaved() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const value = JSON.parse(raw);
      if (!E.isValidState(value) || value.result || value.players.length !== 2 || !value.players[1].fairy) { removeSaved(); return null; }
      return value;
    } catch { removeSaved(); return null; }
  }
  function optionsPanel(withFairy) {
    const box = element('div', undefined, 'bingo-options');
    const targets = () => Array.from({ length: config.size }, (_, i) => [String(i + 1), `${i + 1}줄`]);
    const target = choice('목표 줄', targets(), String(config.target), v => { config.target = Number(v); });
    const size = choice('판 크기', E.SIZES.map(n => [String(n), `${n}×${n}`]), String(config.size), v => {
      config.size = Number(v); config.target = E.DEFAULT_TARGET[config.size]; target.fill(targets(), String(config.target));
    });
    const themes = (window.BingoThemes?.list || []).map(t => [t.id, t.title]);
    const theme = choice('주제', themes, config.themeId, v => { config.themeId = v; });
    box.append(size.label, target.label, theme.label);
    if (withFairy) {
      const fairy = choice('요정 난이도', Object.entries(LEVELS), level, v => { level = v; levelTouched = true; });
      fairy.select.id = 'fairyLevel'; box.append(fairy.label);
    }
    return box;
  }
  function showSetup() {
    setView('setupView'); setup.render(); $('gameOptions').replaceChildren(optionsPanel(true));
  }
  function showSaved() {
    if (!saved) { showSetup(); return; }
    setView('resumeView');
    $('resumeSummary').textContent = `${saved.players.map(p => p.name).join(' · ')} · ${saved.config.size}×${saved.config.size} · ` +
      (saved.stage === 'build' ? '판 채우는 중' : `불린 낱말 ${saved.calledWords.length}개`);
  }
  function startLocal() {
    $('setupError').textContent = '';
    try {
      const human = setup.getPlayers()[0];
      let next = E.createGame([human, { ...FAIRY, fairy: level }], config);
      next = E.setBoard(next, FAIRY.id, E.autoFill([], E.wordsFor(config.themeId), config.size));
      quiet(); state = next; draft = null; selected = null; notice = ''; saved = null;
      persist(); renderGame(); $('turnBanner').focus(); announceBuild();
    } catch (e) { $('setupError').textContent = e.message; }
  }
  function playAgain() {
    if (!state?.result) return;
    if (room) {
      if (!roomLocked && !roomInvalid && window.FamilyRoom.permissionsFor(roomSnapshot).seated) room.submit(E.rematch(state));
      return;
    }
    quiet(); const fairy = state.players.find(p => p.fairy);
    let next = E.rematch(state);
    next = E.setBoard(next, fairy.id, E.autoFill([], E.wordsFor(next.config.themeId), next.config.size));
    state = next; draft = null; selected = null; notice = ''; persist(); renderGame(); $('turnBanner').focus(); announceBuild();
  }

  // ── 가족 방 스냅샷 ───────────────────────────────────────────────
  function applySnapshot(s, previous, meta) {
    if (!validSnapshot(s)) { roomUI.invalid(); return; }
    try {
      const fx = effectsFor(previous, s, meta.initial);
      if (!same(s.state, state) || !inputFor(s, false)) selected = null;
      roomSnapshot = s; state = s.state; roomLocked = false;
      if (fx.build) { notice = ''; draft = null; }
      // 동시에 준비하면 늦은 쪽이 거절됩니다. 자동으로 다시 보내지 않고 한 번 더 누르게 합니다 (family_room_spec §13).
      if (sentReady && !room.getStatus().locked) {
        sentReady = false;
        if (state.stage === 'build' && owned().some(id => !state.ready[id])) notice = '다른 사람과 동시에 눌렀어요. 한 번 더 눌러 줘요.';
      }
      redraw();
      if (fx.end) {
        if (fx.seated) $('endTitle').focus();
        celebrate({ speak: fx.host, reward: fx.winner }); return;
      }
      if (fx.focus) $('turnBanner').focus();
      const token = effectGeneration;
      if (fx.build && fx.seated) { stopAudio(); announceBuild(); }
      else if (fx.begun) { stopAudio(); announcePlay(); }
      else if (fx.read) { stopAudio(); say(fx.word, () => { if (fx.praise && token === effectGeneration) praise(); }); }
      else if (fx.praise) praise();
    } catch { roomInvalid = true; roomUI.invalid(); }
  }

  function boot() {
    if (booted) return;
    booted = true;
    setup = F.createSetup({ host: $('playerSetup'), count: 1, min: 1, max: 1, modes: MODES, onChange: players => {
      if (levelTouched) return;
      level = players[0]?.assist === 'helper' ? 'easy' : 'normal';
      if ($('fairyLevel')) $('fairyLevel').value = level;
    } });
    level = setup.getPlayers()[0].assist === 'helper' ? 'easy' : 'normal';
    $('gameOptions').replaceChildren(optionsPanel(true));
    saved = readSaved(); showSaved();
    $('startGame').addEventListener('click', startLocal);
    $('resumeGame').addEventListener('click', () => {
      quiet(); state = saved; saved = null; draft = null; selected = null; notice = ''; renderGame(); $('turnBanner').focus();
    });
    $('newGame').addEventListener('click', () => { removeSaved(); saved = null; showSetup(); });
    $('autoFill').addEventListener('click', autoFill);
    $('clearBoard').addEventListener('click', clearBoard);
    $('customToggle').addEventListener('click', () => {
      const open = $('customRow').hidden; $('customRow').hidden = !open;
      $('customToggle').setAttribute('aria-expanded', String(open)); if (open) $('customInput').focus();
    });
    $('customAdd').addEventListener('click', addCustom);
    $('customInput').addEventListener('keydown', event => { if (event.key === 'Enter') addCustom(); });
    $('readyButton').addEventListener('click', sendReady);
    $('unreadyButton').addEventListener('click', sendUnready);
    $('playAgain').addEventListener('click', playAgain);
    $('backToSetup').addEventListener('click', () => {
      if (room) { roomUI.back(); return; }
      quiet(); state = null; selected = null; saved = readSaved(); showSaved();
    });
    window.FamilySound.bindToggle($('soundToggle'), value => { muted = value; if (muted) stopAudio(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
    window.addEventListener('pagehide', quiet);
    if (window.FamilyRoomUI) {
      roomUI = window.FamilyRoomUI.mount({ gameType: 'bingo', maxSeats: 4, title: '가족 낱말 빙고', modes: MODES, hiddenHands: true,
        createGame: seats => E.createGame(seats.map(({ id, name, avatar, assist }) => ({ id, name, avatar, assist })), config),
        hostOptions: () => optionsPanel(false), validate: validSnapshot,
        onRoom: value => {
          room = value; roomSnapshot = null; roomInvalid = false; roomLocked = !!value;
          selected = null; draft = null; sentReady = false; notice = ''; quiet();
        }, onView: setView, onGame: applySnapshot,
        onLobby: () => { selected = null; draft = null; notice = ''; quiet(); state = null; roomSnapshot = null; },
        onLock: locked => {
          roomLocked = locked;
          if (room && !roomInvalid && state && roomSnapshot) {
            try { redraw(); } catch { roomInvalid = true; roomUI.invalid(); }
          }
        },
        // 패를 숨기는 게임이라 끊긴 판을 이 기기로 넘겨받지 않습니다. 언제나 처음 화면으로 돌아갑니다.
        onLocal: () => {
          selected = null; draft = null; notice = ''; quiet(); state = null;
          saved = readSaved(); showSaved();
        } });
      roomUI.boot();
    }
  }

  window.BingoUI = Object.freeze({ boot, validSnapshot, inputFor, effectsFor });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
