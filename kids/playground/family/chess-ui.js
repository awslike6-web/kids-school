// 가족 체스 화면. 한 기기 저장과 가족 방(gameType: 'chess') 경로를 구분합니다.
(() => {
  const E = window.ChessEngine, F = window.FamilyPlayers, KEY = 'familyChessGame';
  const MODES = { helper: '도우미', tactic: '전술', classic: '클래식' };
  const VS = '\uFE0E';
  const GLYPH = {
    k: '♚' + VS, q: '♛' + VS, r: '♜' + VS, b: '♝' + VS, n: '♞' + VS, p: '♟' + VS
  };
  const PIECE_KO = { k: '킹', q: '퀸', r: '룩', b: '비숍', n: '나이트', p: '폰' };
  const FILES = 'abcdefgh';
  const $ = id => document.getElementById(id);

  let state = null, saved = null, setup = null, selectedSq = null, pendingPromo = null;
  let muted = false, booted = false, room = null, roomUI = null, roomSnapshot = null;
  let roomLocked = false, roomInvalid = false, effectGeneration = 0, pendingResignId = null;

  function validSnapshot(s) {
    try {
      if (!window.FamilyRoomUI.validRoom(s, 'chess') || s.room.maxSeats !== 2) return false;
      if (s.room.phase === 'lobby') return s.state === null;
      const v = s.state;
      return v?.gameType === 'chess' && E.isValidSaved(v) && v.players.length === s.seats.length &&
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
    const acted = v.lastAction?.type === 'MOVE';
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
  const canInput = () => !!state && !roomInvalid && !pendingPromo && (room ? inputFor(roomSnapshot, roomLocked) : !state.result);
  const ownsPlayer = id => !room || roomSnapshot.seats.some(seat => seat.id === id && seat.owner === roomSnapshot.you);
  const isFlipped = () => {
    if (!room || !roomSnapshot || !state) return false;
    const mine = state.players.find(p => ownsPlayer(p.id));
    return mine?.side === 'black' && !state.players.every(p => ownsPlayer(p.id));
  };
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

  function hidePromo() {
    pendingPromo = null;
    const bar = $('promoBar');
    if (bar) { bar.hidden = true; bar.replaceChildren(); }
  }

  function hideConfirms() {
    pendingResignId = null;
    if ($('resignConfirmBox')) $('resignConfirmBox').hidden = true;
  }

  function setView(id) {
    ['setupView', 'resumeView', 'gameView', 'roomView'].forEach(v => { if ($(v)) $(v).hidden = v !== id; });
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

  function removeSaved() { try { localStorage.removeItem(KEY); } catch { /* 저장이 막혀도 판은 계속됩니다. */ } }

  function persist() {
    if (room) return;
    try {
      if (state.result) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(state));
      $('saveStatus').textContent = '';
    } catch { $('saveStatus').textContent = '이 기기에 저장하지 못했어요. 창을 닫으면 이어서 할 수 없어요.'; }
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

  function sideName(side) { return side === 'white' ? '백' : '흑'; }

  function resignTargetPlayer() {
    if (!state || state.result) return null;
    if (!room) return state.players[state.turnPlayer];
    const current = state.players[state.turnPlayer];
    if (ownsPlayer(current.id)) return current;
    return state.players.find(p => ownsPlayer(p.id)) || null;
  }

  function applyLocalNext(next) {
    state = next;
    selectedSq = null;
    hidePromo();
    hideConfirms();
    persist();
    renderGame();
    if (!state.result) { $('turnBanner').focus(); return; }
    $('endTitle').focus();
    celebrate();
  }

  function commitMove(fromSq, toSq, promo) {
    const next = E.move(state, fromSq, toSq, promo);
    if (next === state) return;
    if (room) { selectedSq = null; hidePromo(); hideConfirms(); submit(next); return; }
    applyLocalNext(next);
  }

  function openPromoBar(fromSq, toSq) {
    pendingPromo = { fromSq, toSq };
    const bar = $('promoBar');
    bar.replaceChildren(element('span', '승진할 기물 선택:', 'ch-promo-label'));
    for (const pr of E.PROMOS) {
      bar.append(button(`${GLYPH[pr]} ${PIECE_KO[pr]}`, () => {
        const cur = pendingPromo;
        hidePromo();
        if (cur) commitMove(cur.fromSq, cur.toSq, pr);
      }, 'ch-promo-btn'));
    }
    bar.append(button('취소', () => {
      hidePromo();
      renderBoard();
      renderSelection();
    }, 'ch-promo-btn ch-promo-cancel'));
    bar.hidden = false;
    renderBoard();
    renderSelection();
    const firstBtn = bar.querySelector('button');
    if (firstBtn) firstBtn.focus();
  }

  function handleCellClick(sq) {
    if (!canInput()) return;
    const player = state.players[state.turnPlayer];
    const ch = state.publicBoard.board[sq];
    const pSide = E.pieceSide(ch);

    if (selectedSq !== null) {
      const legal = E.legalMoves(state, selectedSq).filter(m => m.to === sq);
      if (legal.length > 0) {
        if (legal.some(m => m.promo !== null)) {
          openPromoBar(selectedSq, sq);
          return;
        }
        commitMove(selectedSq, sq, null);
        return;
      }
      if (sq === selectedSq) {
        selectedSq = null;
        renderBoard();
        renderSelection();
        return;
      }
    }

    if (pSide === player.side) {
      hideConfirms();
      selectedSq = sq;
      renderBoard();
      renderSelection();
      return;
    }
    selectedSq = null;
    renderBoard();
    renderSelection();
  }

  function renderAlert() {
    const el = $('alertBanner');
    const b = state.publicBoard;
    el.className = 'ch-alert';
    if (state.result) { el.textContent = ''; return; }
    if (pendingPromo) {
      el.classList.add('is-info');
      el.textContent = '폰이 끝 줄에 도착했어요! 승진할 기물을 골라 주세요.';
    } else if (b.inCheck) {
      el.classList.add('is-check');
      el.textContent = '⚠️ 체크! 킹을 피하거나 막아 주세요.';
    } else if (b.halfmoveClock >= 80) {
      el.classList.add('is-info');
      el.textContent = `50수 규칙까지 ${Math.ceil((100 - b.halfmoveClock) / 2)}수 남았어요.`;
    } else {
      el.textContent = '';
    }
  }

  function renderSelection() {
    const target = resignTargetPlayer();
    $('resignBtn').disabled = !target || !!state.result || !!pendingPromo || (room && (roomLocked || roomInvalid));

    if (state.result) {
      $('selectionText').textContent = '함께 한 판을 마쳤어요.';
    } else if (pendingPromo) {
      $('selectionText').textContent = '위 선택 바에서 승진할 기물을 골라 주세요.';
    } else if (!myTurn()) {
      $('selectionText').textContent = '상대 차례예요. 기다리며 판을 살펴봐요.';
    } else if (selectedSq !== null) {
      const ch = state.publicBoard.board[selectedSq];
      const t = E.pieceType(ch);
      const uniqueTargets = new Set(E.legalMoves(state, selectedSq).map(m => m.to));
      const hint = state.players[state.turnPlayer].assist === 'helper' && t === 'p' ? ' (끝 줄에서 승진)' : '';
      $('selectionText').textContent = `${GLYPH[t]} ${PIECE_KO[t]} 선택 · 갈 수 있는 칸 ${uniqueTargets.size}곳${hint}`;
    } else if (state.publicBoard.inCheck) {
      $('selectionText').textContent = '체크예요! 킹을 지킬 기물을 골라 주세요.';
    } else {
      $('selectionText').textContent = '움직일 내 기물을 골라 주세요.';
    }
  }

  function renderBoard() {
    const host = $('board');
    const b = state.publicBoard;
    const player = state.players[state.turnPlayer];
    const flip = isFlipped();
    const last = E.lastMoveOf(state);
    const legal = selectedSq !== null && !state.result && myTurn() ? E.legalMoves(state, selectedSq) : [];
    const showHints = player.assist !== 'classic';
    const moveTargets = new Set(showHints ? legal.filter(m => !m.capture).map(m => m.to) : []);
    const capTargets = new Set(showHints ? legal.filter(m => m.capture).map(m => m.to) : []);
    const checkedKingSide = !state.result ? b.inCheck : null;

    host.replaceChildren();
    for (let dSq = 0; dSq < 64; dSq++) {
      const sq = flip ? 63 - dSq : dSq;
      const x = E.xOf(sq), y = E.yOf(sq);
      const dCol = dSq & 7, dRow = dSq >> 3;
      const isLight = ((x + y) & 1) === 0;
      const ch = b.board[sq];
      const type = E.pieceType(ch);
      const side = E.pieceSide(ch);
      const cell = button('', () => handleCellClick(sq), `ch-cell ${isLight ? 'is-light' : 'is-dark'}`);

      if (last && (last.from === sq || last.to === sq)) cell.classList.add('last-move');
      if (selectedSq === sq) cell.classList.add('selected');
      if (moveTargets.has(sq)) cell.classList.add('legal-move');
      if (capTargets.has(sq)) cell.classList.add('legal-capture');
      if (checkedKingSide && type === 'k' && side === checkedKingSide) cell.classList.add('in-check');

      const uci = E.sqToUci(sq);
      let aria = `${uci}, ${ch === '.' ? '빈 칸' : `${sideName(side)} ${PIECE_KO[type]}`}`;
      if (selectedSq === sq) aria += ', 선택됨';
      if (moveTargets.has(sq)) aria += ', 이동 가능';
      if (capTargets.has(sq)) aria += ', 잡기 가능';
      cell.setAttribute('aria-label', aria);
      cell.setAttribute('aria-pressed', String(selectedSq === sq));
      cell.disabled = !canInput();

      if (dCol === 0) cell.append(element('span', String(8 - y), 'ch-coord ch-coord-rank'));
      if (dRow === 7) cell.append(element('span', FILES[x], 'ch-coord ch-coord-file'));
      if (ch !== '.') cell.append(element('span', GLYPH[type], `ch-piece side-${side}`));
      host.append(cell);
    }
  }

  function lastMoveOwnerId() {
    const { moves } = state.publicBoard;
    return moves.length ? state.players[(moves.length - 1) % 2].id : null;
  }

  function canUndo(p) {
    return !state.result && !pendingPromo && state.lastAction?.type === 'MOVE' &&
      state.publicBoard.moves.length > 0 && lastMoveOwnerId() === p.id &&
      !!state.publicBoard.undoLeft[p.id] && ownsPlayer(p.id) && !(room && (roomLocked || roomInvalid));
  }

  function renderPlayers() {
    const mat = E.materialDiff(state.publicBoard.board);
    const host = $('playersStatus');
    host.replaceChildren();
    state.players.forEach((p, i) => {
      const isW = p.side === 'white';
      const card = element('div', undefined, `player-status${state.turnPlayer === i && !state.result ? ' current' : ''}`);
      const nameEl = element('strong');
      nameEl.append(element('span', isW ? '♔ ' : '♚ ', isW ? 'side-dot-white' : 'side-dot-black'));
      nameEl.append(document.createTextNode(`${p.name} (${sideName(p.side)})`));
      card.append(nameEl);
      const advantage = isW ? mat.diff : -mat.diff;
      const scoreText = advantage > 0 ? `기물 우세 +${advantage}` : advantage < 0 ? `기물 차이 ${advantage}` : '기물 균형';
      card.append(element('span', scoreText, 'ch-score-line'));
      const caps = state.publicBoard.captured[p.side] || [];
      const capText = caps.length ? caps.map(c => GLYPH[c.toLowerCase()]).join('') : '잡은 기물 없음';
      card.append(element('span', capText, 'ch-captured'));
      const undoBtn = button(`무르기 ${state.publicBoard.undoLeft[p.id]}회`, () => {
        if (!canUndo(p)) return;
        const next = E.undo(state);
        if (next === state) return;
        hidePromo();
        hideConfirms();
        if (room) { submit(next); return; }
        state = next; selectedSq = null; persist(); renderGame(); $('turnBanner').focus();
      });
      undoBtn.disabled = !canUndo(p);
      card.append(undoBtn);
      host.append(card);
    });
  }

  function renderEnd() {
    const res = state.result;
    $('endView').hidden = !res;
    if (!res) return;
    hidePromo();
    hideConfirms();
    const winner = res.winner ? state.players.find(p => p.id === res.winner) : null;
    const loser = res.loser ? state.players.find(p => p.id === res.loser) : null;
    if (res.type === 'checkmate') {
      $('endTitle').textContent = `🏆 ${winner.name}, 체크메이트 승리!`;
      $('endSummary').textContent = `${sideName(winner.side)}의 공격을 막을 수 없었어요.`;
    } else if (res.type === 'resign') {
      $('endTitle').textContent = `🏆 ${winner.name}, 기권승!`;
      $('endSummary').textContent = `${loser.name}님이 기권했어요.`;
    } else {
      const reasons = {
        stalemate: '스테일메이트(둘 수 있는 수가 없음)',
        insufficient: '기물 부족(메이트 불가)',
        threefold: '같은 국면 3회 반복',
        fiftyMove: '50수 규칙',
        moveLimit: '최대 수(150수) 도달'
      };
      $('endTitle').textContent = '🤝 무승부!';
      $('endSummary').textContent = reasons[res.type] || '무승부로 끝났어요.';
    }
    $('winners').replaceChildren();
    if (winner) {
      const av = element('span');
      F.playerAvatar(av, winner, state.players);
      $('winners').append(av);
    }
  }

  function renderGame() {
    setView('gameView');
    const player = state.players[state.turnPlayer];
    const over = !!state.result;
    ['turnHeading', 'assistLabel', 'playersStatus', 'selectionText'].forEach(id => { $(id).hidden = over; });
    document.querySelector('.ch-actions').hidden = over;
    const dot = player.side === 'white' ? '♔' : '♚';
    $('turnBanner').textContent = over ? '' : myTurn() ? `${dot} ${player.name} 차례!` : `${dot} ${player.name} 차례예요`;
    $('assistLabel').textContent = over ? '' : `${MODES[player.assist]} · ${Math.ceil(state.publicBoard.moves.length / 2)}/${E.MAX_MOVES / 2}수`;
    if (!over) F.playerAvatar($('turnAvatar'), player, state.players);
    renderAlert();
    renderBoard();
    renderPlayers();
    renderSelection();
    renderEnd();
  }

  function announceStart() { say(`${state.players[0].name}, 백으로 먼저 두어요!`); }

  function celebrate({ speak = true, reward = true } = {}) {
    stopAudio();
    const finished = JSON.stringify(state), token = effectGeneration;
    const give = () => {
      if (reward && !muted && JSON.stringify(state) === finished && token === effectGeneration &&
          typeof window.fairyReward === 'function') window.fairyReward();
    };
    if (!speak) { give(); return; }
    const winner = state.result.winner ? state.players.find(p => p.id === state.result.winner) : null;
    say(winner ? `${winner.name}, 이겼어요!` : '무승부로 끝났어요!', give);
  }

  function requestResign() {
    const target = resignTargetPlayer();
    if (!target || state.result || pendingPromo || (room && (roomLocked || roomInvalid))) return;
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
        selectedSq = null;
        hidePromo();
      }
      roomSnapshot = s; state = s.state; roomLocked = false;
      renderGame();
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
        `${saved.players.map(p => p.name).join(' · ')} · ${Math.ceil(saved.publicBoard.moves.length / 2)}수`;
    }
  }

  function boot() {
    if (booted) return;
    booted = true;
    setup = F.createSetup({ host: $('playerSetup'), count: 2, min: 2, max: 2, modes: MODES });
    saved = readSaved();
    if (saved) showSaved();

    $('startGame').addEventListener('click', () => {
      $('setupError').textContent = '';
      try { state = E.createGame(setup.getPlayers()); }
      catch (e) { $('setupError').textContent = e.message; return; }
      selectedSq = null; saved = null; hidePromo(); hideConfirms(); stopAudio(); persist(); renderGame();
      $('turnBanner').focus(); announceStart();
    });
    $('resignBtn').addEventListener('click', requestResign);
    $('confirmResignBtn').addEventListener('click', commitResign);
    $('cancelResignBtn').addEventListener('click', () => { hideConfirms(); renderSelection(); });
    $('newGame').addEventListener('click', () => { removeSaved(); saved = null; setView('setupView'); });
    $('resumeGame').addEventListener('click', () => {
      state = saved; saved = null; selectedSq = null; hidePromo(); hideConfirms(); renderGame(); $('turnBanner').focus();
    });
    $('playAgain').addEventListener('click', () => {
      if (room) {
        if (state?.result && !roomLocked && window.FamilyRoom.permissionsFor(roomSnapshot).seated) submit(E.rematch(state));
        return;
      }
      stopAudio(); state = E.rematch(state); selectedSq = null; hidePromo(); hideConfirms(); persist(); renderGame();
      $('turnBanner').focus(); announceStart();
    });
    $('backToSetup').addEventListener('click', () => {
      if (room) { roomUI.back(); return; }
      stopAudio(); state = null; selectedSq = null; hidePromo(); hideConfirms(); setView('setupView'); setup.render();
    });

    window.FamilySound.bindToggle($('soundToggle'), value => { muted = value; if (muted) stopAudio(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
    window.addEventListener('pagehide', () => { effectGeneration++; stopAudio(); });

    if (window.FamilyRoomUI) {
      roomUI = window.FamilyRoomUI.mount({
        gameType: 'chess', maxSeats: 2, title: '가족 체스', modes: MODES,
        createGame: seats => E.createGame(seats), validate: validSnapshot,
        onRoom: value => {
          room = value; roomSnapshot = null; roomInvalid = false; roomLocked = !!value;
          selectedSq = null; hidePromo(); hideConfirms(); effectGeneration++; stopAudio();
        },
        onView: setView, onGame: applySnapshot,
        onLobby: () => { selectedSq = null; hidePromo(); hideConfirms(); effectGeneration++; stopAudio(); state = null; roomSnapshot = null; },
        onLock: locked => {
          roomLocked = locked;
          if (room && !roomInvalid && state && roomSnapshot) {
            try {
              renderGame();
              $('playAgain').disabled = locked || !window.FamilyRoom.permissionsFor(roomSnapshot).seated;
            } catch { roomInvalid = true; roomUI.invalid(); }
          }
        },
        onLocal: value => {
          selectedSq = null; hidePromo(); hideConfirms(); effectGeneration++; stopAudio(); state = value;
          $('backToSetup').textContent = '처음으로'; $('playAgain').disabled = false;
          if (value) { persist(); renderGame(); }
          else { saved = readSaved(); showSaved(); }
        }
      });
      roomUI.boot();
    }
  }

  window.ChessUI = Object.freeze({ boot, validSnapshot, inputFor, effectsFor });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
