// 가족 한국 장기 화면. 한 기기 저장과 가족 방(gameType: 'janggi') 경로를 구분합니다.
(() => {
  const E = window.JanggiEngine, F = window.FamilyPlayers, KEY = 'familyJanggiGame';
  const MODES = { helper: '도우미', tactic: '전술', classic: '클래식' };
  const FORM_LABELS = { MSMS: '마상마상', SMMS: '상마마상', MSSM: '마상상마', SMSM: '상마상마' };
  const HANJA = {
    cK: '楚', cR: '車', cC: '包', cH: '馬', cE: '象', cG: '士', cP: '卒',
    hK: '漢', hR: '車', hC: '包', hH: '馬', hE: '象', hG: '士', hP: '兵'
  };
  const HANGUL = {
    cK: '초', cR: '차', cC: '포', cH: '마', cE: '상', cG: '사', cP: '졸',
    hK: '한', hR: '차', hC: '포', hH: '마', hE: '상', hG: '사', hP: '병'
  };
  const SIZE_CLASS = { K: 'size-lg', R: 'size-md', C: 'size-md', H: 'size-md', E: 'size-md', G: 'size-sm', P: 'size-sm' };
  const SVG_NS = 'http://www.w3.org/2000/svg';
  const $ = id => document.getElementById(id);

  let state = null, saved = null, setup = null, selectedSq = null, muted = false, booted = false;
  let room = null, roomUI = null, roomSnapshot = null, roomLocked = false, roomInvalid = false;
  let effectGeneration = 0, roomFormations = { cho: 'MSMS', han: 'MSMS' };
  let pendingResignId = null, hangulPref = true;

  function validSnapshot(s) {
    try {
      if (!window.FamilyRoomUI.validRoom(s, 'janggi') || s.room.maxSeats !== 2) return false;
      if (s.room.phase === 'lobby') return s.state === null;
      const v = s.state;
      return v?.gameType === 'janggi' && E.isValidSaved(v) && v.players.length === s.seats.length &&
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
    const acted = v.lastAction?.type === 'MOVE' || v.lastAction?.type === 'PASS';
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
  const isFlipped = () => {
    if (!room || !roomSnapshot || !state) return false;
    const mine = state.players.find(p => ownsPlayer(p.id));
    return mine?.side === 'han' && !state.players.every(p => ownsPlayer(p.id));
  };
  function submit(next) { if (!roomLocked && !roomInvalid) room.submit(next); }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function svgEl(tag, attrs) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  function button(text, action, className) {
    const node = element('button', text, className);
    node.type = 'button';
    node.addEventListener('click', action);
    return node;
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

  function sideName(side) { return side === 'cho' ? '초(파랑)' : '한(빨강)'; }

  function showHangul() {
    if (hangulPref) return true;
    const p = state?.players[state.turnPlayer];
    return p?.assist === 'helper' || p?.assist === 'tactic';
  }

  function buildBoardSvg() {
    const svg = svgEl('svg', { viewBox: '0 0 90 100', class: 'jg-grid-svg', 'aria-hidden': 'true' });
    const lineAttrs = { stroke: '#6b4720', 'stroke-width': '0.45', 'stroke-linecap': 'square' };
    for (let y = 0; y < 10; y++) svg.append(svgEl('line', { ...lineAttrs, x1: 5, y1: 5 + y * 10, x2: 85, y2: 5 + y * 10 }));
    for (let x = 0; x < 9; x++) svg.append(svgEl('line', { ...lineAttrs, x1: 5 + x * 10, y1: 5, x2: 5 + x * 10, y2: 95 }));
    const diags = [
      [35, 5, 55, 25], [55, 5, 35, 25],
      [35, 75, 55, 95], [55, 75, 35, 95]
    ];
    for (const [x1, y1, x2, y2] of diags) svg.append(svgEl('line', { ...lineAttrs, x1, y1, x2, y2 }));
    return svg;
  }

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
    hideConfirms();
    persist();
    renderGame();
    if (!state.result) { $('turnBanner').focus(); return; }
    $('endTitle').focus();
    celebrate();
  }

  function handleCellClick(sq) {
    if (!canInput()) return;
    const player = state.players[state.turnPlayer];
    const piece = E.getPiece(state.publicBoard.board, sq);
    const pSide = E.pieceSide(piece);

    if (selectedSq !== null) {
      const legal = E.legalMoves(state, selectedSq);
      if (legal.some(m => m.to === sq)) {
        const next = E.move(state, selectedSq, sq);
        if (next === state) return;
        if (room) { selectedSq = null; hideConfirms(); submit(next); return; }
        applyLocalNext(next);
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
    el.className = 'jg-alert';
    if (state.result) {
      el.textContent = '';
      return;
    }
    if (b.inCheck) {
      el.classList.add('is-check');
      el.textContent = '⚠️ 장군! 궁을 피하거나 막아 주세요.';
    } else if (b.bigjang) {
      el.classList.add('is-bigjang');
      el.textContent = '🤝 빅장! 이 차례에 피하지 않으면 점수로 승부가 나요.';
    } else if (b.passes === 1) {
      el.classList.add('is-pass');
      el.textContent = '상대가 한 수 쉬었어요. 한 번 더 쉬면 점수로 끝나요.';
    } else {
      el.textContent = '';
    }
  }

  function renderSelection() {
    const passAllowed = canInput() && E.canPass(state);
    $('passBtn').disabled = !passAllowed;
    const target = resignTargetPlayer();
    $('resignBtn').disabled = !target || !!state.result || (room && (roomLocked || roomInvalid));
    $('hangulToggle').setAttribute('aria-pressed', String(hangulPref));

    if (state.result) {
      $('selectionText').textContent = '함께 한 판을 마쳤어요.';
    } else if (!myTurn()) {
      $('selectionText').textContent = '상대 차례예요. 기다리며 판을 살펴봐요.';
    } else if (selectedSq !== null) {
      const p = E.getPiece(state.publicBoard.board, selectedSq);
      const count = E.legalMoves(state, selectedSq).length;
      $('selectionText').textContent = `${HANGUL[p]}(${HANJA[p]}) 선택 · 갈 수 있는 칸 ${count}곳`;
    } else if (state.publicBoard.inCheck) {
      $('selectionText').textContent = '장군이에요! 궁을 지킬 기물을 골라 주세요.';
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
    const withHangul = showHangul();
    const checkedKingSide = b.inCheck && !state.result ? player.side : null;

    host.replaceChildren(buildBoardSvg());
    const grid = element('div', undefined, 'jg-cells');

    for (let dSq = 0; dSq < 90; dSq++) {
      const sq = flip ? 89 - dSq : dSq;
      const piece = E.getPiece(b.board, sq);
      const type = E.pieceType(piece);
      const side = E.pieceSide(piece);
      const cell = button('', () => handleCellClick(sq), 'jg-cell');

      if (last && (last.from === sq || last.to === sq)) cell.classList.add('last-move');
      if (selectedSq === sq) cell.classList.add('selected');
      if (moveTargets.has(sq)) cell.classList.add('legal-move');
      if (capTargets.has(sq)) cell.classList.add('legal-capture');
      if (checkedKingSide && type === 'K' && side === checkedKingSide) cell.classList.add('in-check');

      const x = E.xOf(sq) + 1, y = E.yOf(sq) + 1;
      let aria = `${x}열 ${y}행, ${piece === '..' ? '빈 칸' : `${sideName(side)} ${HANGUL[piece]}`}`;
      if (selectedSq === sq) aria += ', 선택됨';
      if (moveTargets.has(sq)) aria += ', 이동 가능';
      if (capTargets.has(sq)) aria += ', 잡기 가능';
      cell.setAttribute('aria-label', aria);
      cell.setAttribute('aria-pressed', String(selectedSq === sq));
      cell.disabled = !canInput();

      if (piece !== '..') {
        const outer = element('span', undefined, `jg-piece side-${side} ${SIZE_CLASS[type]}`);
        const inner = element('span', undefined, 'jg-piece-inner');
        inner.append(element('span', HANJA[piece], 'jg-piece-hanja'));
        if (withHangul) inner.append(element('span', HANGUL[piece], 'jg-piece-ko'));
        outer.append(inner);
        cell.append(outer);
      }
      grid.append(cell);
    }
    host.append(grid);
  }

  function lastMoveOwnerId() {
    const { moves } = state.publicBoard;
    return moves.length ? state.players[(moves.length - 1) % 2].id : null;
  }

  function canUndo(p) {
    return !state.result && ['MOVE', 'PASS'].includes(state.lastAction?.type) &&
      state.publicBoard.moves.length > 0 && lastMoveOwnerId() === p.id &&
      !!state.publicBoard.undoLeft[p.id] && ownsPlayer(p.id) && !(room && (roomLocked || roomInvalid));
  }

  function renderPlayers() {
    const sc = E.scoreBoard(state.publicBoard.board);
    const host = $('playersStatus');
    host.replaceChildren();
    state.players.forEach((p, i) => {
      const isCho = p.side === 'cho';
      const card = element('div', undefined, `player-status${state.turnPlayer === i && !state.result ? ' current' : ''}`);
      const nameEl = element('strong');
      nameEl.append(element('span', isCho ? '🔵 ' : '🔴 ', isCho ? 'side-dot-cho' : 'side-dot-han'));
      nameEl.append(document.createTextNode(`${p.name} (${isCho ? '초' : '한'})`));
      card.append(nameEl);
      const pts = isCho ? `${sc.choScore}점` : `${sc.hanScore}점 (덤 1.5)`;
      card.append(element('span', `기물 점수 ${pts}`, 'jg-score-line'));
      const caps = state.publicBoard.captured[p.side] || [];
      const capText = caps.length ? `잡은 기물: ${caps.map(c => HANGUL[c]).join('·')}` : '잡은 기물 없음';
      card.append(element('span', capText, 'jg-captured'));
      const undoBtn = button(`무르기 ${state.publicBoard.undoLeft[p.id]}회`, () => {
        if (!canUndo(p)) return;
        const next = E.undo(state);
        if (next === state) return;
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
    hideConfirms();
    const winner = state.players.find(p => p.id === res.winner);
    const loser = res.loser ? state.players.find(p => p.id === res.loser) : null;
    if (res.type === 'checkmate') {
      $('endTitle').textContent = `🏆 ${winner.name}, 외통수 승리!`;
      $('endSummary').textContent = `${sideName(winner.side)}의 장군을 막을 수 없었어요.`;
    } else if (res.type === 'resign') {
      $('endTitle').textContent = `🏆 ${winner.name}, 기권승!`;
      $('endSummary').textContent = `${loser.name}님이 기권했어요.`;
    } else if (res.type === 'bigjang') {
      $('endTitle').textContent = `🏆 ${winner.name}, 빅장 점수승!`;
      $('endSummary').textContent = `초 ${res.choScore}점 · 한 ${res.hanScore}점 (덤 1.5 포함)`;
    } else if (res.type === 'passes') {
      $('endTitle').textContent = `🏆 ${winner.name}, 점수승!`;
      $('endSummary').textContent = `2연속 패스 · 초 ${res.choScore}점 · 한 ${res.hanScore}점 (덤 1.5 포함)`;
    } else {
      $('endTitle').textContent = `🏆 ${winner.name}, 200수 점수승!`;
      $('endSummary').textContent = `초 ${res.choScore}점 · 한 ${res.hanScore}점 (덤 1.5 포함)`;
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
    document.querySelector('.jg-actions').hidden = over;
    const dot = player.side === 'cho' ? '🔵' : '🔴';
    $('turnBanner').textContent = over ? '' : myTurn() ? `${dot} ${player.name} 차례!` : `${dot} ${player.name} 차례예요`;
    $('assistLabel').textContent = over ? '' : `${MODES[player.assist]} · ${state.publicBoard.moves.length}/${E.MAX_MOVES}수`;
    if (!over) F.playerAvatar($('turnAvatar'), player, state.players);
    renderAlert();
    renderBoard();
    renderPlayers();
    renderSelection();
    renderEnd();
  }

  function announceStart() { say(`${state.players[0].name}, 초나라로 먼저 두어요!`); }

  function celebrate({ speak = true, reward = true } = {}) {
    stopAudio();
    const finished = JSON.stringify(state), token = effectGeneration;
    const give = () => {
      if (reward && !muted && JSON.stringify(state) === finished && token === effectGeneration &&
          typeof window.fairyReward === 'function') window.fairyReward();
    };
    if (!speak) { give(); return; }
    const winner = state.players.find(p => p.id === state.result.winner);
    say(`${winner.name}, 이겼어요!`, give);
  }

  function commitPass() {
    if (!canInput() || !E.canPass(state)) return;
    const next = E.pass(state);
    if (next === state) return;
    if (room) { selectedSq = null; hideConfirms(); submit(next); return; }
    applyLocalNext(next);
  }

  function requestResign() {
    const target = resignTargetPlayer();
    if (!target || state.result || (room && (roomLocked || roomInvalid))) return;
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
      if (JSON.stringify(s.state) !== JSON.stringify(state) || !inputFor(s, false)) selectedSq = null;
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
        `${saved.players.map(p => p.name).join(' · ')} · ${saved.publicBoard.moves.length}수`;
    }
  }

  function formationPicker() {
    const wrap = element('div', undefined, 'jg-formations');
    const makeSelect = (side, title) => {
      const label = element('label', title, 'count-label');
      const select = element('select');
      select.setAttribute('aria-label', title);
      E.FORMATIONS.forEach(code => {
        const opt = element('option', FORM_LABELS[code]);
        opt.value = code;
        select.append(opt);
      });
      select.value = roomFormations[side];
      select.addEventListener('change', () => { roomFormations = { ...roomFormations, [side]: select.value }; });
      label.append(select);
      return label;
    };
    wrap.append(makeSelect('cho', '초(파랑) 차림'), makeSelect('han', '한(빨강) 차림'));
    return wrap;
  }

  function boot() {
    if (booted) return;
    booted = true;
    setup = F.createSetup({ host: $('playerSetup'), count: 2, min: 2, max: 2, modes: MODES });
    saved = readSaved();
    if (saved) showSaved();

    $('startGame').addEventListener('click', () => {
      $('setupError').textContent = '';
      try {
        state = E.createGame(setup.getPlayers(), { cho: $('choFormation').value, han: $('hanFormation').value });
      } catch (e) { $('setupError').textContent = e.message; return; }
      selectedSq = null; saved = null; hideConfirms(); stopAudio(); persist(); renderGame();
      $('turnBanner').focus(); announceStart();
    });
    $('hangulToggle').addEventListener('click', () => { hangulPref = !hangulPref; renderBoard(); renderSelection(); });
    $('passBtn').addEventListener('click', commitPass);
    $('resignBtn').addEventListener('click', requestResign);
    $('confirmResignBtn').addEventListener('click', commitResign);
    $('cancelResignBtn').addEventListener('click', () => { hideConfirms(); renderSelection(); });
    $('newGame').addEventListener('click', () => { removeSaved(); saved = null; setView('setupView'); });
    $('resumeGame').addEventListener('click', () => {
      state = saved; saved = null; selectedSq = null; hideConfirms(); renderGame(); $('turnBanner').focus();
    });
    $('playAgain').addEventListener('click', () => {
      if (room) {
        if (state?.result && !roomLocked && window.FamilyRoom.permissionsFor(roomSnapshot).seated) submit(E.rematch(state));
        return;
      }
      stopAudio(); state = E.rematch(state); selectedSq = null; hideConfirms(); persist(); renderGame();
      $('turnBanner').focus(); announceStart();
    });
    $('backToSetup').addEventListener('click', () => {
      if (room) { roomUI.back(); return; }
      stopAudio(); state = null; selectedSq = null; hideConfirms(); setView('setupView'); setup.render();
    });

    window.FamilySound.bindToggle($('soundToggle'), value => { muted = value; if (muted) stopAudio(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) stopAudio(); });
    window.addEventListener('pagehide', () => { effectGeneration++; stopAudio(); });

    if (window.FamilyRoomUI) {
      roomUI = window.FamilyRoomUI.mount({
        gameType: 'janggi', maxSeats: 2, title: '가족 한국 장기', modes: MODES,
        createGame: seats => E.createGame(seats, roomFormations), hostOptions: formationPicker, validate: validSnapshot,
        onRoom: value => {
          room = value; roomSnapshot = null; roomInvalid = false; roomLocked = !!value;
          selectedSq = null; hideConfirms(); effectGeneration++; stopAudio();
        },
        onView: setView, onGame: applySnapshot,
        onLobby: () => { selectedSq = null; hideConfirms(); effectGeneration++; stopAudio(); state = null; roomSnapshot = null; },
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
          selectedSq = null; hideConfirms(); effectGeneration++; stopAudio(); state = value;
          $('backToSetup').textContent = '처음으로'; $('playAgain').disabled = false;
          if (value) { persist(); renderGame(); }
          else { saved = readSaved(); showSaved(); }
        }
      });
      roomUI.boot();
    }
  }

  window.JanggiUI = Object.freeze({ boot, validSnapshot, inputFor, effectsFor });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
