// 가족 입문 바둑 화면. 한 기기 저장과 가족 방의 확정 스냅샷 경로를 구분합니다.
(() => {
  const E = window.BadukEngine, F = window.FamilyPlayers, KEY = 'familyBadukGame';
  const MODES = { helper: '도우미', tactic: '전술', classic: '클래식' };
  const STAR_POINTS = {
    9: new Set(['2,2', '6,2', '4,4', '2,6', '6,6']),
    13: new Set(['3,3', '9,3', '6,6', '3,9', '9,9'])
  };
  const $ = id => document.getElementById(id);
  let state = null, saved = null, setup = null, selected = null, muted = false, booted = false;
  let room = null, roomUI = null, roomSnapshot = null, roomLocked = false, roomInvalid = false;
  let effectGeneration = 0, roomSize = 9, pendingResignId = null, passConfirmOpen = false;

  function validSnapshot(s) {
    try {
      if (!window.FamilyRoomUI.validRoom(s, 'baduk') || s.room.maxSeats !== 2) return false;
      if (s.room.phase === 'lobby') return s.state === null;
      const v = s.state;
      return v?.gameType === 'baduk' && E.isValidSaved(v) && v.players.length === s.seats.length &&
        v.players.every(p => window.FamilyRoomUI.usableAvatar(p.avatar) && s.seats.some(seat => seat.id === p.id));
    } catch { return false; }
  }

  function inputFor(s, locked) {
    return !!s && !locked && s.room.phase === 'playing' && window.FamilyRoom.permissionsFor(s).turn && !s.state.result;
  }

  function effectsFor(previous, current, initial = false) {
    const rights = window.FamilyRoom.permissionsFor(current), v = current.state;
    const changed = !initial && !!previous && current.room.rev > previous.room.rev &&
      JSON.stringify(previous.state) !== JSON.stringify(v);
    const before = window.FamilyRoom.permissionsFor(previous).turn;
    const begun = changed && !v.result && (v.lastAction === null || v.lastAction.type === 'REMATCH');
    const acted = v.lastAction?.type === 'PLACE' || v.lastAction?.type === 'PASS';
    const turn = changed && !v.result && rights.turn && acted && !before;
    return {
      begun: begun && rights.turn,
      turn,
      end: changed && !!v.result,
      focus: !initial && rights.turn && !v.result && (!before || changed),
      host: rights.host,
      seated: rights.seated
    };
  }

  const myTurn = () => !room || window.FamilyRoom.permissionsFor(roomSnapshot).turn;
  const canInput = () => !!state && !roomInvalid && (room ? inputFor(roomSnapshot, roomLocked) : !state.result);
  const ownsPlayer = id => !room || roomSnapshot.seats.some(seat => seat.id === id && seat.owner === roomSnapshot.you);
  function submit(next) { if (!roomLocked && !roomInvalid) room.submit(next); }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action, className) {
    const node = element('button', text, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
  }

  function hideConfirms() {
    passConfirmOpen = false;
    pendingResignId = null;
    if ($('passConfirmBox')) $('passConfirmBox').hidden = true;
    if ($('resignConfirmBox')) $('resignConfirmBox').hidden = true;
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

  function removeSaved() {
    try { localStorage.removeItem(KEY); } catch { /* 저장이 막혀도 판은 계속됩니다. */ }
  }

  function persist() {
    if (room) return;
    try {
      if (state.result) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(state));
      $('saveStatus').textContent = '';
    } catch {
      $('saveStatus').textContent = '이 기기에 저장하지 못했어요. 창을 닫으면 이어서 할 수 없어요.';
    }
  }

  function readSaved() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return null;
      const value = JSON.parse(raw);
      if (!E.isValidSaved(value) || value.result) { removeSaved(); return null; }
      return value;
    } catch { removeSaved(); return null; }
  }

  function resignTargetPlayer() {
    if (!state || state.result) return null;
    if (!room) return state.players[state.turnPlayer];
    const current = state.players[state.turnPlayer];
    if (ownsPlayer(current.id)) return current;
    return state.players.find(p => ownsPlayer(p.id)) || null;
  }

  function selectCell(x, y) {
    if (!canInput()) return;
    const check = E.canPlace(state, x, y);
    if (!check.ok) {
      const msg = check.reason === 'ko'
        ? '패 모양이에요! 바로 되따낼 수 없으니 다른 곳에 두어요.'
        : check.reason === 'suicide'
          ? '숨길이 없는 자충수예요! 다른 칸을 골라 주세요.'
          : '그 칸에는 둘 수 없어요.';
      $('selectionText').textContent = msg;
      return;
    }
    hideConfirms();
    if (selected?.x === x && selected?.y === y) { commitPlace(); return; }
    selected = { x, y };
    renderBoard();
    renderSelection();
    $('board').children[y * state.publicBoard.size + x]?.focus({ preventScroll: true });
  }

  function renderSelection() {
    $('confirmPlace').disabled = !selected || !canInput();
    $('passBtn').disabled = !canInput();
    const target = resignTargetPlayer();
    $('resignBtn').disabled = !target || !!state.result || (room && (roomLocked || roomInvalid));
    $('selectionText').textContent = state.result
      ? '함께 한 판을 마쳤어요.'
      : !myTurn()
        ? '기다리는 동안 판을 살펴봐요.'
        : selected
          ? `가로 ${selected.x + 1} 세로 ${selected.y + 1}, 한 번 더 누르거나 「여기에 두기」를 눌러요.`
          : state.publicBoard.passes === 1
            ? '상대가 한 수 쉬었어요. 더 두거나 「한 수 쉬기」로 끝낼 수 있어요.'
            : '빈 칸을 골라 주세요.';
  }

  function renderBoard() {
    const board = E.boardOf(state), size = board.length, player = state.players[state.turnPlayer];
    const help = !state.result && myTurn() ? E.hints(state, player.assist) : {};
    const key = (x, y) => `${x},${y}`;
    const atari = new Set((help.atari || []).map(([x, y]) => key(x, y)));
    const capture = new Set((help.capture || []).map(([x, y]) => key(x, y)));
    const save = new Set((help.save || []).map(([x, y]) => key(x, y)));
    const terrB = new Set((state.result?.territory?.black || []).map(([x, y]) => key(x, y)));
    const terrW = new Set((state.result?.territory?.white || []).map(([x, y]) => key(x, y)));
    const stars = STAR_POINTS[size] || new Set();
    const last = E.lastStoneOf(state);
    const koIdx = state.publicBoard.koPoint;
    const host = $('board');

    host.replaceChildren();
    host.style.setProperty('--size', size);
    host.setAttribute('aria-label', `${size}줄 바둑판`);

    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const k = key(x, y), idx = y * size + x;
      const stone = board[y][x], preview = !stone && selected?.x === x && selected?.y === y;
      const isKo = !stone && koIdx === idx;
      const cell = button('', () => selectCell(x, y), 'intersection');
      if (x === 0) cell.classList.add('edge-left');
      if (x === size - 1) cell.classList.add('edge-right');
      if (y === 0) cell.classList.add('edge-top');
      if (y === size - 1) cell.classList.add('edge-bottom');
      if (stars.has(k)) cell.classList.add('star-point');
      if (stone && last?.x === x && last?.y === y) cell.classList.add('last-move');
      if (stone && atari.has(k)) cell.classList.add('hint-atari');
      if (isKo && !state.result) cell.classList.add('ko-blocked');

      let aria = `가로 ${x + 1} 세로 ${y + 1}, ${stone ? (stone === 'black' ? '흑돌' : '백돌') : '빈 칸'}`;
      if (preview) aria += ', 미리보기';
      if (stone && atari.has(k)) aria += ', 단수 위험';
      if (isKo) aria += ', 패 금지';
      cell.setAttribute('aria-label', aria);
      cell.setAttribute('aria-pressed', String(preview));
      cell.disabled = !!stone || !canInput();

      if (stone || preview) {
        cell.append(element('span', undefined, `stone ${stone || player.stone}${preview ? ' preview' : ''}`));
      } else if (state.result && (terrB.has(k) || terrW.has(k))) {
        const mark = element('span', undefined, `territory-mark ${terrB.has(k) ? 'territory-black' : 'territory-white'}`);
        mark.setAttribute('aria-hidden', 'true');
        cell.append(mark);
      } else if (capture.has(k) || save.has(k)) {
        const hint = element('span', undefined, capture.has(k) ? 'hint-capture' : 'hint-save');
        hint.setAttribute('aria-hidden', 'true');
        cell.append(hint);
        cell.setAttribute('aria-label', `${aria}, ${capture.has(k) ? '따내기' : '살리기'}`);
      }
      host.append(cell);
    }

    $('helpText').textContent = state.result || !myTurn() ? '' :
      help.capture?.length ? '초록 표시: 상대 돌을 따낼 수 있어요!' :
        help.save?.length ? '파랑 점선: 내 단수 돌을 살릴 수 있어요!' :
          help.atari?.length ? '빨간 테두리: 내 돌이 단수예요!' :
            player.assist === 'classic' ? '' : '상대 돌의 숨길을 막고 내 집을 지어요.';
  }

  function lastMoveOwnerId() {
    const { moves } = state.publicBoard;
    if (!moves.length) return null;
    return state.players[(moves.length - 1) % 2].id;
  }

  function canUndo(p) {
    return !state.result && ['PLACE', 'PASS'].includes(state.lastAction?.type) &&
      state.publicBoard.moves.length > 0 && lastMoveOwnerId() === p.id &&
      !!state.publicBoard.undoLeft[p.id] && ownsPlayer(p.id) && !(room && (roomLocked || roomInvalid));
  }

  function renderPlayers() {
    $('playersStatus').replaceChildren();
    state.players.forEach((p, i) => {
      const card = element('div', undefined, `player-status${state.turnPlayer === i && !state.result ? ' current' : ''}`);
      card.append(element('strong', `${p.stone === 'black' ? '⚫' : '⚪'} ${p.name}`));
      const cap = state.publicBoard.captures[p.stone] || 0;
      card.append(element('span', `따낸 돌 ${cap}개`, 'baduk-capture-count'));
      const undoBtn = button(`무르기 ${state.publicBoard.undoLeft[p.id]}회`, () => {
        if (!canUndo(p)) return;
        const next = E.undo(state);
        if (next === state) return;
        hideConfirms();
        if (room) { submit(next); return; }
        state = next; selected = null; persist(); renderGame(); $('turnBanner').focus();
      });
      undoBtn.setAttribute('aria-label', `${p.name} 무르기 ${state.publicBoard.undoLeft[p.id]}회 남음`);
      undoBtn.disabled = !canUndo(p);
      card.append(undoBtn);
      $('playersStatus').append(card);
    });
  }

  function renderEnd() {
    const res = state.result;
    $('endView').hidden = !res;
    if (!res) return;
    hideConfirms();
    const winner = res.winner ? state.players.find(p => p.id === res.winner) : null;
    const loser = res.loser ? state.players.find(p => p.id === res.loser) : null;
    if (res.type === 'resign') {
      $('endTitle').textContent = `🏆 ${winner.name}, 기권승!`;
      $('endSummary').textContent = `${loser.name}님이 기권했어요.`;
    } else if (res.type === 'draw') {
      $('endTitle').textContent = '🤝 무승부예요!';
      $('endSummary').textContent = `흑 ${res.blackScore} · 백 ${res.whiteScore} (덤 ${res.komi})`;
    } else {
      $('endTitle').textContent = `🏆 ${winner.name}, 이겼어요!`;
      $('endSummary').textContent = `흑 ${res.blackScore} (돌 ${res.blackStones} + 집 ${res.blackTerritory}) · 백 ${res.whiteScore} (돌 ${res.whiteStones} + 집 ${res.whiteTerritory} + 덤 ${res.komi})`;
    }
    $('winners').replaceChildren();
    const people = res.type === 'draw' ? state.players : [winner].filter(Boolean);
    people.forEach(p => {
      const avatar = element('span');
      F.playerAvatar(avatar, p, state.players);
      $('winners').append(avatar);
    });
  }

  function renderGame() {
    setView('gameView');
    const player = state.players[state.turnPlayer], stone = player.stone === 'black' ? '⚫' : '⚪';
    const over = !!state.result;
    ['turnHeading', 'assistLabel', 'playersStatus', 'capturesNote', 'helpText', 'selectionText', 'confirmPlace'].forEach(id => {
      $(id).hidden = over;
    });
    document.querySelector('.baduk-sub-actions').hidden = over;
    $('turnBanner').textContent = over ? '' : myTurn() ? `${stone} ${player.name} 차례!` : `${stone} ${player.name} 차례예요. 기다려요`;
    $('assistLabel').textContent = over ? '' : myTurn()
      ? `${MODES[player.assist]} · ${state.publicBoard.size}줄 · 덤 ${state.publicBoard.komi}`
      : `${state.publicBoard.size}줄 · 덤 ${state.publicBoard.komi}`;
    if (!over) F.playerAvatar($('turnAvatar'), player, state.players);
    renderBoard();
    renderPlayers();
    renderSelection();
    renderEnd();
  }

  function redraw() {
    const index = [...$('board').children].indexOf(document.activeElement);
    renderGame();
    if (index >= 0) $('board').children[index]?.focus({ preventScroll: true });
  }

  function announceStart() { say(`${state.players[0].name} 흑돌로 먼저 두어요!`); }

  function celebrate({ speak = true, reward = true } = {}) {
    stopAudio();
    const finished = JSON.stringify(state), token = effectGeneration;
    const give = () => {
      if (reward && !muted && JSON.stringify(state) === finished && token === effectGeneration &&
          typeof window.fairyReward === 'function') window.fairyReward();
    };
    if (!speak) { give(); return; }
    const res = state.result;
    const text = res.type === 'draw'
      ? '무승부예요! 함께 잘 두었어요!'
      : `${state.players.find(p => p.id === res.winner).name}, 이겼어요!`;
    say(text, give);
  }

  function applyLocalNext(next) {
    state = next;
    selected = null;
    hideConfirms();
    persist();
    renderGame();
    if (!state.result) { $('turnBanner').focus(); return; }
    $('endTitle').focus();
    celebrate();
  }

  function commitPlace() {
    if (!selected || !canInput()) return;
    const next = E.place(state, selected.x, selected.y);
    if (next === state) return;
    if (room) { hideConfirms(); submit(next); return; }
    applyLocalNext(next);
  }

  function commitPass() {
    if (!canInput()) return;
    const next = E.pass(state);
    if (next === state) return;
    if (room) { hideConfirms(); submit(next); return; }
    applyLocalNext(next);
  }

  function requestPass() {
    if (!canInput()) return;
    if (state.publicBoard.passes === 1) {
      pendingResignId = null;
      $('resignConfirmBox').hidden = true;
      const b = state.publicBoard;
      const est = E.scoreBoard(b.board, b.size, b.komi);
      $('passConfirmText').textContent =
        `지금 끝내면: 흑 ${est.blackScore} / 백 ${est.whiteScore} · 아직 잡을 수 있는 돌이 있으면 먼저 잡아요!`;
      passConfirmOpen = true;
      $('passConfirmBox').hidden = false;
      $('cancelPassBtn').focus();
      return;
    }
    commitPass();
  }

  function requestResign() {
    const target = resignTargetPlayer();
    if (!target || state.result || (room && (roomLocked || roomInvalid))) return;
    passConfirmOpen = false;
    $('passConfirmBox').hidden = true;
    pendingResignId = target.id;
    $('resignConfirmText').textContent = `${target.name}님이 기권할까요? 상대방이 이겨요.`;
    $('resignConfirmBox').hidden = false;
    $('cancelResignBtn').focus();
  }

  function commitResign() {
    if (!pendingResignId || state.result) return;
    if (!ownsPlayer(pendingResignId)) { hideConfirms(); return; }
    const next = E.resign(state, pendingResignId);
    if (next === state) { hideConfirms(); return; }
    if (room) { hideConfirms(); submit(next); return; }
    applyLocalNext(next);
  }

  function applySnapshot(s, previous, meta) {
    if (!validSnapshot(s)) { roomUI.invalid(); return; }
    try {
      const fx = effectsFor(previous, s, meta.initial);
      if (JSON.stringify(s.state) !== JSON.stringify(state) || !inputFor(s, false)) {
        selected = null;
        if (passConfirmOpen) hideConfirms();
      }
      roomSnapshot = s; state = s.state; roomLocked = false;
      redraw();
      $('playAgain').disabled = !fx.seated;
      $('backToSetup').textContent = fx.host ? '대기실로' : '방 나가기';
      if (fx.end) {
        if (fx.seated) $('endTitle').focus();
        celebrate({ speak: fx.host, reward: fx.seated });
        return;
      }
      if (fx.focus) $('turnBanner').focus();
      if (fx.begun) { stopAudio(); announceStart(); }
      else if (fx.turn) { stopAudio(); say(`${state.players[state.turnPlayer].name} 차례예요!`); }
    } catch { roomInvalid = true; roomUI.invalid(); }
  }

  function showSaved() {
    setView(saved ? 'resumeView' : 'setupView');
    if (saved) {
      $('resumeSummary').textContent =
        `${saved.players.map(p => p.name).join(' · ')} · ${saved.publicBoard.size}줄 · ${saved.publicBoard.moves.length}수`;
    }
  }

  function sizePicker() {
    const label = element('label', '판 크기', 'count-label');
    const select = element('select');
    select.setAttribute('aria-label', '판 크기');
    E.SIZES.forEach(size => {
      const option = element('option', size === 9 ? '9줄 (입문 추천)' : `${size}줄`);
      option.value = String(size);
      select.append(option);
    });
    select.value = String(roomSize);
    select.addEventListener('change', () => { roomSize = Number(select.value); });
    label.append(select);
    return label;
  }

  function boot() {
    if (booted) return;
    booted = true;
    setup = F.createSetup({ host: $('playerSetup'), count: 2, min: 2, max: 2, modes: MODES });
    saved = readSaved();
    if (saved) showSaved();

    $('startGame').addEventListener('click', () => {
      $('setupError').textContent = '';
      try { state = E.createGame(setup.getPlayers(), Number($('boardSize').value)); }
      catch (e) { $('setupError').textContent = e.message; return; }
      selected = null; saved = null; hideConfirms(); stopAudio(); persist(); renderGame();
      $('turnBanner').focus(); announceStart();
    });
    $('confirmPlace').addEventListener('click', commitPlace);
    $('passBtn').addEventListener('click', requestPass);
    $('confirmPassBtn').addEventListener('click', commitPass);
    $('cancelPassBtn').addEventListener('click', () => { hideConfirms(); renderSelection(); });
    $('resignBtn').addEventListener('click', requestResign);
    $('confirmResignBtn').addEventListener('click', commitResign);
    $('cancelResignBtn').addEventListener('click', () => { hideConfirms(); renderSelection(); });
    $('newGame').addEventListener('click', () => { removeSaved(); saved = null; setView('setupView'); });
    $('resumeGame').addEventListener('click', () => {
      state = saved; saved = null; selected = null; hideConfirms(); renderGame(); $('turnBanner').focus();
    });
    $('playAgain').addEventListener('click', () => {
      if (room) {
        if (state?.result && !roomLocked && window.FamilyRoom.permissionsFor(roomSnapshot).seated) submit(E.rematch(state));
        return;
      }
      stopAudio(); state = E.rematch(state); selected = null; hideConfirms(); persist(); renderGame();
      $('turnBanner').focus(); announceStart();
    });
    $('backToSetup').addEventListener('click', () => {
      if (room) { roomUI.back(); return; }
      stopAudio(); state = null; selected = null; hideConfirms(); setView('setupView'); setup.render();
    });

    window.FamilySound.bindToggle($('soundToggle'), value => { muted = value; if (muted) stopAudio(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
    window.addEventListener('pagehide', () => { effectGeneration++; stopAudio(); });

    if (window.FamilyRoomUI) {
      roomUI = window.FamilyRoomUI.mount({
        gameType: 'baduk', maxSeats: 2, title: '가족 입문 바둑', modes: MODES,
        createGame: seats => E.createGame(seats, roomSize), hostOptions: sizePicker, validate: validSnapshot,
        onRoom: value => {
          room = value; roomSnapshot = null; roomInvalid = false; roomLocked = !!value;
          selected = null; hideConfirms(); effectGeneration++; stopAudio();
        },
        onView: setView, onGame: applySnapshot,
        onLobby: () => { selected = null; hideConfirms(); effectGeneration++; stopAudio(); state = null; roomSnapshot = null; },
        onLock: locked => {
          roomLocked = locked;
          if (room && !roomInvalid && state && roomSnapshot) {
            try {
              redraw();
              $('playAgain').disabled = locked || !window.FamilyRoom.permissionsFor(roomSnapshot).seated;
            } catch { roomInvalid = true; roomUI.invalid(); }
          }
        },
        onLocal: value => {
          selected = null; hideConfirms(); effectGeneration++; stopAudio(); state = value;
          $('backToSetup').textContent = '처음으로'; $('playAgain').disabled = false;
          if (value) { persist(); renderGame(); }
          else { saved = readSaved(); showSaved(); }
        }
      });
      roomUI.boot();
    }
  }

  window.BadukUI = Object.freeze({ boot, validSnapshot, inputFor, effectsFor });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
