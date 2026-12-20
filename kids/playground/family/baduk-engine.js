// 가족 입문 바둑 규칙 엔진. DOM·저장소·통신 없이 불변 상태를 반환합니다.
(function (root) {
  'use strict';

  const SIZES = Object.freeze([9, 13]);
  const KOMI = 5.5;
  const PASS = -1;
  const EMOJI = ['🐰', '🐻', '🦊', '🐯', '🐸'];
  const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const TOP_KEYS = ['v', 'gameType', 'stateVersion', 'turnPlayer', 'players', 'publicBoard', 'result', 'lastAction'];

  const inside = (n, x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < n && y < n;
  const validKomi = k => typeof k === 'number' && Number.isFinite(k) && k >= 0 && k <= 20;
  const stoneChar = stone => (stone === 'black' ? 'b' : 'w');
  const charStone = ch => (ch === 'b' ? 'black' : ch === 'w' ? 'white' : null);

  function avatarKey(a) {
    if (a?.type === 'emoji' && EMOJI.includes(a.value)) return a.value;
    const v = a?.value;
    if (a?.type !== 'gallery' || !v || typeof v.artId !== 'string' || !v.artId.trim() ||
        typeof v.charKey !== 'string' || !/^[a-z0-9_-]{1,32}$/.test(v.charKey) ||
        typeof v.name !== 'string' || !v.name.trim() || Array.from(v.name.trim()).length > 12 ||
        typeof v.spriteUrl !== 'string' || !v.spriteUrl || /[\s\\\u0000-\u001f]/.test(v.spriteUrl)) return null;
    if (!/^https:\/\/[^/@?#]+(?:\/[^\s]*)?$/i.test(v.spriteUrl) &&
        (v.spriteUrl.startsWith('//') || v.spriteUrl.startsWith('#') || /^[^/?#]*:/.test(v.spriteUrl))) return null;
    return JSON.stringify([v.artId, v.charKey]);
  }

  function createGame(players, size = 9, komi = KOMI) {
    if (!SIZES.includes(size) || !Array.isArray(players) || players.length !== 2)
      throw Error('두 사람과 9·13줄 판을 골라 주세요.');
    if (!validKomi(komi)) throw Error('덤은 0 이상 20 이하 숫자여야 해요.');
    const ids = new Set(), avatars = new Set();
    const people = players.map((p, i) => {
      const name = typeof p?.name === 'string' ? p.name.trim() : '', key = avatarKey(p?.avatar);
      if (!p || typeof p.id !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(p.id) || ids.has(p.id) ||
          !name || Array.from(name).length > 8 || !key || avatars.has(key) ||
          !['helper', 'tactic', 'classic'].includes(p.assist))
        throw Error('이름은 1~8자, 말은 서로 다르게 골라 주세요.');
      ids.add(p.id); avatars.add(key);
      return { id: p.id, name, avatar: JSON.parse(JSON.stringify(p.avatar)), assist: p.assist, stone: i ? 'white' : 'black' };
    });
    return {
      v: 1, gameType: 'baduk', stateVersion: 0, turnPlayer: 0, players: people,
      publicBoard: {
        size, komi, board: '.'.repeat(size * size), moves: [],
        captures: { black: 0, white: 0 }, koPoint: null, passes: 0,
        undoLeft: Object.fromEntries(people.map(p => [p.id, 2]))
      },
      result: null, lastAction: null
    };
  }

  function boardOf(state) {
    const { size, board } = state.publicBoard;
    const grid = [];
    for (let y = 0; y < size; y++) {
      const row = [];
      for (let x = 0; x < size; x++) row.push(charStone(board[y * size + x]));
      grid.push(row);
    }
    return grid;
  }

  function lastStoneOf(state) {
    const { size, moves } = state.publicBoard;
    for (let i = moves.length - 1; i >= 0; i--) {
      const idx = moves[i];
      if (idx >= 0) return { x: idx % size, y: Math.floor(idx / size) };
    }
    return null;
  }

  function collectGroup(board, size, startIdx, visited) {
    const ch = board[startIdx];
    const stones = [], liberties = new Set(), stack = [startIdx];
    const seen = visited || new Uint8Array(size * size);
    seen[startIdx] = 1;
    while (stack.length) {
      const cur = stack.pop();
      stones.push(cur);
      const cx = cur % size, cy = Math.floor(cur / size);
      for (let i = 0; i < 4; i++) {
        const nx = cx + ORTHO[i][0], ny = cy + ORTHO[i][1];
        if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
        const nIdx = ny * size + nx;
        const nCh = board[nIdx];
        if (nCh === '.') liberties.add(nIdx);
        else if (nCh === ch && !seen[nIdx]) {
          seen[nIdx] = 1;
          stack.push(nIdx);
        }
      }
    }
    return { stones, liberties, ch };
  }

  function canPlace(state, x, y) {
    if (state.result) return { ok: false, reason: 'over' };
    const { size, board, koPoint } = state.publicBoard;
    if (!inside(size, x, y)) return { ok: false, reason: 'bounds' };
    const idx = y * size + x;
    if (board[idx] !== '.') return { ok: false, reason: 'occupied' };
    if (koPoint !== null && idx === koPoint) return { ok: false, reason: 'ko' };

    const myCh = stoneChar(state.players[state.turnPlayer].stone);
    const oppCh = myCh === 'b' ? 'w' : 'b';
    const chars = board.split('');
    chars[idx] = myCh;

    let capturedCount = 0, lastCapturedIdx = -1;
    const checkedOpp = new Set();
    for (let i = 0; i < 4; i++) {
      const nx = x + ORTHO[i][0], ny = y + ORTHO[i][1];
      if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
      const nIdx = ny * size + nx;
      if (chars[nIdx] !== oppCh || checkedOpp.has(nIdx)) continue;
      const group = collectGroup(chars, size, nIdx);
      for (let j = 0; j < group.stones.length; j++) checkedOpp.add(group.stones[j]);
      if (group.liberties.size === 0) {
        for (let j = 0; j < group.stones.length; j++) {
          const s = group.stones[j];
          chars[s] = '.';
          lastCapturedIdx = s;
        }
        capturedCount += group.stones.length;
      }
    }

    const ownGroup = collectGroup(chars, size, idx);
    if (ownGroup.liberties.size === 0) return { ok: false, reason: 'suicide' };

    const nextKoPoint = (capturedCount === 1 && ownGroup.stones.length === 1 &&
      ownGroup.liberties.size === 1 && ownGroup.liberties.has(lastCapturedIdx))
      ? lastCapturedIdx : null;

    return { ok: true, capturedCount, nextBoard: chars.join(''), nextKoPoint };
  }

  function scoreBoard(boardStrOr2d, sizeOrKomi, maybeKomi) {
    let board, size, komi;
    if (Array.isArray(boardStrOr2d)) {
      size = boardStrOr2d.length;
      komi = sizeOrKomi === undefined ? KOMI : sizeOrKomi;
      let s = '';
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const c = boardStrOr2d[y][x];
          s += c === 'black' || c === 'b' ? 'b' : c === 'white' || c === 'w' ? 'w' : '.';
        }
      }
      board = s;
    } else {
      board = boardStrOr2d;
      size = sizeOrKomi;
      komi = maybeKomi === undefined ? KOMI : maybeKomi;
    }

    let blackStones = 0, whiteStones = 0;
    const visited = new Uint8Array(size * size);
    const territory = { black: [], white: [], neutral: [] };

    for (let i = 0; i < size * size; i++) {
      const ch = board[i];
      if (ch === 'b') { blackStones++; continue; }
      if (ch === 'w') { whiteStones++; continue; }
      if (visited[i]) continue;

      const region = [], stack = [i];
      let touchB = false, touchW = false;
      visited[i] = 1;
      while (stack.length) {
        const cur = stack.pop();
        const cx = cur % size, cy = Math.floor(cur / size);
        region.push([cx, cy]);
        for (let d = 0; d < 4; d++) {
          const nx = cx + ORTHO[d][0], ny = cy + ORTHO[d][1];
          if (nx < 0 || ny < 0 || nx >= size || ny >= size) continue;
          const nIdx = ny * size + nx;
          const nCh = board[nIdx];
          if (nCh === 'b') touchB = true;
          else if (nCh === 'w') touchW = true;
          else if (!visited[nIdx]) {
            visited[nIdx] = 1;
            stack.push(nIdx);
          }
        }
      }
      const target = touchB && !touchW ? territory.black : touchW && !touchB ? territory.white : territory.neutral;
      for (let j = 0; j < region.length; j++) target.push(region[j]);
    }

    const blackTerritory = territory.black.length;
    const whiteTerritory = territory.white.length;
    const blackScore = blackStones + blackTerritory;
    const whiteScore = whiteStones + whiteTerritory + komi;
    return {
      blackStones, whiteStones, blackTerritory, whiteTerritory,
      blackScore, whiteScore, komi, margin: Math.abs(blackScore - whiteScore), territory
    };
  }

  function finishByScore(board, size, komi, moves, players) {
    if (!moves.some(m => m >= 0)) {
      return {
        type: 'draw', blackScore: 0, whiteScore: 0, komi,
        territory: { black: [], white: [], neutral: [] }
      };
    }
    const s = scoreBoard(board, size, komi);
    if (s.blackScore === s.whiteScore) {
      return { type: 'draw', ...s };
    }
    return {
      type: 'score',
      winner: s.blackScore > s.whiteScore ? players[0].id : players[1].id,
      ...s
    };
  }

  function place(state, x, y) {
    const check = canPlace(state, x, y);
    if (!check.ok) return state;
    const b = state.publicBoard, player = state.players[state.turnPlayer];
    const moves = [...b.moves, y * b.size + x];
    const captures = { ...b.captures, [player.stone]: b.captures[player.stone] + check.capturedCount };
    const result = moves.length >= b.size * b.size * 3
      ? finishByScore(check.nextBoard, b.size, b.komi, moves, state.players) : null;
    return {
      ...state, stateVersion: state.stateVersion + 1, turnPlayer: 1 - state.turnPlayer,
      publicBoard: { ...b, board: check.nextBoard, moves, captures, koPoint: check.nextKoPoint, passes: 0 },
      result, lastAction: { type: 'PLACE', x, y, by: player.id, captured: check.capturedCount }
    };
  }

  function pass(state) {
    if (state.result) return state;
    const b = state.publicBoard, player = state.players[state.turnPlayer];
    const moves = [...b.moves, PASS];
    const passes = b.passes + 1;
    const shouldEnd = passes >= 2 || moves.length >= b.size * b.size * 3;
    const result = shouldEnd ? finishByScore(b.board, b.size, b.komi, moves, state.players) : null;
    return {
      ...state, stateVersion: state.stateVersion + 1, turnPlayer: 1 - state.turnPlayer,
      publicBoard: { ...b, moves, koPoint: null, passes },
      result, lastAction: { type: 'PASS', by: player.id }
    };
  }

  function resign(state, playerId) {
    if (state.result) return state;
    const idx = state.players.findIndex(p => p.id === playerId);
    if (idx < 0) return state;
    const other = state.players[1 - idx];
    return {
      ...state, stateVersion: state.stateVersion + 1,
      result: { type: 'resign', winner: other.id, loser: playerId },
      lastAction: { type: 'RESIGN', by: playerId }
    };
  }

  function replayMoves(players, size, komi, moves) {
    let cur = createGame(players, size, komi);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (!Number.isInteger(m)) return null;
      const next = m === PASS ? pass(cur) : (m >= 0 && m < size * size ? place(cur, m % size, Math.floor(m / size)) : cur);
      if (next === cur) return null;
      cur = next;
    }
    return cur;
  }

  function undo(state) {
    const b = state.publicBoard;
    if (state.result || b.moves.length === 0 || !['PLACE', 'PASS'].includes(state.lastAction?.type)) return state;
    const lastBy = state.players[(b.moves.length - 1) % 2].id;
    if (!b.undoLeft || b.undoLeft[lastBy] <= 0) return state;
    const replayed = replayMoves(state.players, b.size, b.komi, b.moves.slice(0, -1));
    if (!replayed) return state;
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      turnPlayer: replayed.turnPlayer,
      publicBoard: {
        ...replayed.publicBoard,
        undoLeft: { ...b.undoLeft, [lastBy]: b.undoLeft[lastBy] - 1 }
      },
      result: null,
      lastAction: { type: 'UNDO', by: lastBy }
    };
  }

  function rematch(state) {
    const next = createGame([...state.players].reverse(), state.publicBoard.size, state.publicBoard.komi);
    return { ...next, stateVersion: state.stateVersion + 1, lastAction: { type: 'REMATCH' } };
  }

  function hints(state, mode) {
    if (state.result || !['helper', 'tactic'].includes(mode)) return {};
    const { size, board, koPoint } = state.publicBoard;
    const myCh = stoneChar(state.players[state.turnPlayer].stone);
    const oppCh = myCh === 'b' ? 'w' : 'b';
    const visited = new Uint8Array(size * size);
    const atari = [], captureSet = new Set(), saveCandidates = new Set();
    const myAtariStones = new Set(), oppAtariGroups = [];

    for (let i = 0; i < size * size; i++) {
      if (board[i] === '.' || visited[i]) continue;
      const g = collectGroup(board, size, i, visited);
      if (g.liberties.size !== 1) continue;
      const [lib] = g.liberties;
      if (g.ch === myCh) {
        for (let j = 0; j < g.stones.length; j++) {
          const s = g.stones[j];
          atari.push([s % size, Math.floor(s / size)]);
          myAtariStones.add(s);
        }
        if (mode === 'helper') saveCandidates.add(lib);
      } else if (g.ch === oppCh && mode === 'helper') {
        if (lib !== koPoint) captureSet.add(lib);
        oppAtariGroups.push(g);
      }
    }

    if (mode === 'tactic') return { atari };

    for (let i = 0; i < oppAtariGroups.length; i++) {
      const g = oppAtariGroups[i];
      const [lib] = g.liberties;
      if (lib === koPoint) continue;
      let adjacentToMyAtari = false;
      for (let j = 0; j < g.stones.length && !adjacentToMyAtari; j++) {
        const s = g.stones[j], sx = s % size, sy = Math.floor(s / size);
        for (let d = 0; d < 4; d++) {
          const nx = sx + ORTHO[d][0], ny = sy + ORTHO[d][1];
          if (nx >= 0 && ny >= 0 && nx < size && ny < size && myAtariStones.has(ny * size + nx)) {
            adjacentToMyAtari = true; break;
          }
        }
      }
      if (adjacentToMyAtari) saveCandidates.add(lib);
    }

    const save = [];
    for (const idx of saveCandidates) {
      const x = idx % size, y = Math.floor(idx / size);
      const next = place(state, x, y);
      if (next !== state && collectGroup(next.publicBoard.board, size, idx).liberties.size >= 2) {
        save.push([x, y]);
      }
    }
    const capture = [...captureSet].map(idx => [idx % size, Math.floor(idx / size)]);
    return { atari, capture, save };
  }

  function isValidSaved(state) {
    try {
      if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
      const keys = Object.keys(state);
      if (keys.length !== TOP_KEYS.length || !TOP_KEYS.every(k => Object.prototype.hasOwnProperty.call(state, k))) return false;
      const b = state.publicBoard;
      if (state.v !== 1 || state.gameType !== 'baduk' || !Number.isSafeInteger(state.stateVersion) || state.stateVersion < 0) return false;
      if (!b || typeof b !== 'object' || !SIZES.includes(b.size) || !validKomi(b.komi)) return false;
      if (typeof b.board !== 'string' || b.board.length !== b.size * b.size || !/^[.bw]+$/.test(b.board)) return false;
      if (!Array.isArray(b.moves) || b.moves.length > b.size * b.size * 3 || state.stateVersion < b.moves.length) return false;

      const base = createGame(state.players, b.size, b.komi);
      if (state.players.some((p, i) => p.stone !== base.players[i].stone || p.name !== base.players[i].name)) return false;
      if (!b.undoLeft || Object.keys(b.undoLeft).length !== 2) return false;
      const used = state.players.map(p => 2 - b.undoLeft[p.id]);
      if (used.some(n => !Number.isInteger(n) || n < 0 || n > 2)) return false;

      const replay = replayMoves(state.players, b.size, b.komi, b.moves);
      if (!replay) return false;
      if (b.board !== replay.publicBoard.board || b.koPoint !== replay.publicBoard.koPoint || b.passes !== replay.publicBoard.passes ||
          !b.captures || b.captures.black !== replay.publicBoard.captures.black || b.captures.white !== replay.publicBoard.captures.white ||
          state.turnPlayer !== replay.turnPlayer) return false;

      const actual = state.result, expected = replay.result;
      if (actual?.type === 'resign') {
        const ids = state.players.map(p => p.id);
        if (expected !== null || Object.keys(actual).length !== 3 ||
            !ids.includes(actual.winner) || !ids.includes(actual.loser) || actual.winner === actual.loser) return false;
      } else if (JSON.stringify(actual) !== JSON.stringify(expected)) {
        return false;
      }

      const actions = b.moves.length + 2 * (used[0] + used[1]);
      if (state.stateVersion < actions) return false;
      const a = state.lastAction;
      if (actual?.type === 'resign' && (!a || a.type !== 'RESIGN' || a.by !== actual.loser)) return false;
      if (a === null) return actions === 0 && state.stateVersion === 0;
      if (!a || !['PLACE', 'PASS', 'RESIGN', 'UNDO', 'REMATCH'].includes(a.type)) return false;
      if (a.type === 'REMATCH') return actions === 0 && state.stateVersion > 0 && actual === null;
      if (a.type === 'RESIGN') return actual?.type === 'resign' && a.by === actual.loser;
      if (a.type === 'UNDO') return actual === null && used[0] + used[1] > 0 && state.players.some(p => p.id === a.by);
      const lastIdx = b.moves.at(-1);
      const lastBy = b.moves.length ? state.players[(b.moves.length - 1) % 2].id : null;
      if (a.type === 'PASS') return lastIdx === PASS && a.by === lastBy;
      return lastIdx >= 0 && a.by === lastBy && a.x === lastIdx % b.size && a.y === Math.floor(lastIdx / b.size);
    } catch {
      return false;
    }
  }

  const api = Object.freeze({
    SIZES, KOMI, PASS,
    createGame, boardOf, lastStoneOf, canPlace, place, pass, resign, undo, rematch, scoreBoard, hints, isValidSaved
  });
  root.BadukEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
