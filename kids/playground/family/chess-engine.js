// 가족 체스 규칙 엔진(8×8 정식 규칙). DOM·저장소·통신 없이 불변 상태를 반환합니다.
(function (root) {
  'use strict';

  const START_FEN = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
  const MAX_MOVES = 300;
  const PROMOS = Object.freeze(['q', 'r', 'b', 'n']);
  const PIECE_VALUE = Object.freeze({ p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 });
  const FILES = 'abcdefgh';
  const EMOJI = ['🐰', '🐻', '🦊', '🐯', '🐸'];
  const TOP_KEYS = ['v', 'gameType', 'stateVersion', 'turnPlayer', 'players', 'publicBoard', 'result', 'lastAction'];
  const UCI_RE = /^[a-h][1-8][a-h][1-8][qrbn]?$/;
  const PIECE_RE = /^[pnbrqkPNBRQK.]$/;
  const CASTLE_ORDER = 'KQkq';
  const KNIGHT_DIRS = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
  const KING_DIRS = [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]];
  const ORTHO_DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const DIAG_DIRS = [[1, 1], [1, -1], [-1, 1], [-1, -1]];

  const sqOf = (x, y) => y * 8 + x;
  const xOf = sq => sq & 7;
  const yOf = sq => sq >> 3;
  const inside = (x, y) => x >= 0 && y >= 0 && x < 8 && y < 8;
  const oppSide = side => (side === 'white' ? 'black' : 'white');
  const pieceSide = ch => (!ch || ch === '.' ? null : (ch >= 'A' && ch <= 'Z' ? 'white' : 'black'));
  const pieceType = ch => (!ch || ch === '.' ? null : ch.toLowerCase());
  const sqToUci = sq => (Number.isInteger(sq) && sq >= 0 && sq < 64 ? FILES[xOf(sq)] + String(8 - yOf(sq)) : '');
  const uciToSq = s => {
    if (typeof s !== 'string' || s.length !== 2) return -1;
    const x = FILES.indexOf(s[0]), r = Number(s[1]);
    return (x < 0 || !Number.isInteger(r) || r < 1 || r > 8) ? -1 : sqOf(x, 8 - r);
  };
  const withBaseFen = (state, baseFen) => {
    if (baseFen && baseFen !== START_FEN) Object.defineProperty(state, '_baseFen', { value: baseFen, enumerable: false });
    return state;
  };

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

  function normalizePlayers(players) {
    if (!Array.isArray(players) || players.length !== 2) throw Error('두 사람이 필요해요.');
    const ids = new Set(), avatars = new Set();
    return players.map((p, i) => {
      const name = typeof p?.name === 'string' ? p.name.trim() : '', key = avatarKey(p?.avatar);
      if (!p || typeof p.id !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(p.id) || ids.has(p.id) ||
          !name || Array.from(name).length > 8 || !key || avatars.has(key) ||
          !['helper', 'tactic', 'classic'].includes(p.assist)) {
        throw Error('이름은 1~8자, 말은 서로 다르게 골라 주세요.');
      }
      ids.add(p.id); avatars.add(key);
      return { id: p.id, name, avatar: JSON.parse(JSON.stringify(p.avatar)), assist: p.assist, side: i === 0 ? 'white' : 'black' };
    });
  }

  const defaultPlayers = () => [
    { id: 'p1', name: '백', avatar: { type: 'emoji', value: '🐰' }, assist: 'helper' },
    { id: 'p2', name: '흑', avatar: { type: 'emoji', value: '🐻' }, assist: 'helper' }
  ];

  function normalizeCastling(str) {
    if (!str || str === '-') return '';
    return [...CASTLE_ORDER].filter(c => str.includes(c)).join('');
  }

  function parseFen(fen) {
    if (typeof fen !== 'string') throw Error('올바른 FEN 문자열이 필요해요.');
    const parts = fen.trim().split(/\s+/);
    if (parts.length < 4) throw Error('FEN 형식이 올바르지 않아요.');
    const [placement, turnStr, castleStr, epStr, halfStr = '0'] = parts;
    const ranks = placement.split('/');
    if (ranks.length !== 8) throw Error('FEN 보드는 8줄이어야 해요.');
    let board = '';
    for (const rank of ranks) {
      let count = 0;
      for (const ch of rank) {
        if (ch >= '1' && ch <= '8') { const n = Number(ch); board += '.'.repeat(n); count += n; }
        else if (PIECE_RE.test(ch) && ch !== '.') { board += ch; count++; }
        else throw Error(`알 수 없는 FEN 문자: ${ch}`);
      }
      if (count !== 8) throw Error('FEN 각 줄은 8칸이어야 해요.');
    }
    if (turnStr !== 'w' && turnStr !== 'b') throw Error('FEN 차례는 w 또는 b여야 해요.');
    const epSq = epStr === '-' ? null : uciToSq(epStr);
    if (epStr !== '-' && epSq < 0) throw Error('FEN 앙파상 칸이 올바르지 않아요.');
    const halfmoveClock = Number(halfStr);
    if (!Number.isInteger(halfmoveClock) || halfmoveClock < 0) throw Error('FEN 반수 시계가 올바르지 않아요.');
    return { board, turnSide: turnStr === 'w' ? 'white' : 'black', castling: normalizeCastling(castleStr), epSq, halfmoveClock };
  }

  function isAttacked(board, targetSq, bySide) {
    const tx = xOf(targetSq), ty = yOf(targetSq), isW = bySide === 'white';
    // 폰 공격 방향: 백 폰은 targetSq보다 아래(y+1), 흑 폰은 위(y-1)
    const py = isW ? ty + 1 : ty - 1;
    if (py >= 0 && py < 8) {
      const pawn = isW ? 'P' : 'p';
      if ((tx > 0 && board[sqOf(tx - 1, py)] === pawn) || (tx < 7 && board[sqOf(tx + 1, py)] === pawn)) return true;
    }
    const knight = isW ? 'N' : 'n', king = isW ? 'K' : 'k';
    for (const [dx, dy] of KNIGHT_DIRS) if (inside(tx + dx, ty + dy) && board[sqOf(tx + dx, ty + dy)] === knight) return true;
    for (const [dx, dy] of KING_DIRS) if (inside(tx + dx, ty + dy) && board[sqOf(tx + dx, ty + dy)] === king) return true;
    const hitRay = (dirs, a, b) => dirs.some(([dx, dy]) => {
      for (let nx = tx + dx, ny = ty + dy; inside(nx, ny); nx += dx, ny += dy) {
        const ch = board[sqOf(nx, ny)];
        if (ch !== '.') return ch === a || ch === b;
      }
      return false;
    });
    return hitRay(ORTHO_DIRS, isW ? 'R' : 'r', isW ? 'Q' : 'q') || hitRay(DIAG_DIRS, isW ? 'B' : 'b', isW ? 'Q' : 'q');
  }

  const isInCheck = (board, side) => {
    const kSq = board.indexOf(side === 'white' ? 'K' : 'k');
    return kSq >= 0 && isAttacked(board, kSq, oppSide(side));
  };

  function applyToBoard(board, m) {
    const arr = board.split(''), piece = arr[m.from], w = pieceSide(piece) === 'white';
    arr[m.from] = '.';
    if (m.special === 'ep') arr[m.to + (w ? 8 : -8)] = '.';
    else if (m.special === 'castleK') { arr[m.from + 1] = arr[m.from + 3]; arr[m.from + 3] = '.'; }
    else if (m.special === 'castleQ') { arr[m.from - 1] = arr[m.from - 4]; arr[m.from - 4] = '.'; }
    arr[m.to] = m.promo ? (w ? m.promo.toUpperCase() : m.promo) : piece;
    return arr.join('');
  }

  function updateCastling(castling, piece, from, to) {
    if (!castling) return '';
    let c = castling;
    if (piece === 'K') c = c.replace(/[KQ]/g, '');
    else if (piece === 'k') c = c.replace(/[kq]/g, '');
    if (from === 63 || to === 63) c = c.replace('K', '');
    if (from === 56 || to === 56) c = c.replace('Q', '');
    if (from === 7 || to === 7) c = c.replace('k', '');
    if (from === 0 || to === 0) c = c.replace('q', '');
    return c;
  }

  function legalMovesRaw(board, turnSide, castling, epSq, fromSq) {
    const res = [], opp = oppSide(turnSide), isW = turnSide === 'white';
    const start = fromSq === undefined ? 0 : fromSq, end = fromSq === undefined ? 63 : fromSq;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end >= 64) return res;
    const pushIfLegal = m => { if (!isInCheck(applyToBoard(board, m), turnSide)) res.push(m); };
    const addPawn = (from, to, capture, special, promo) => {
      if (promo) for (const pr of PROMOS) pushIfLegal({ from, to, promo: pr, capture, special });
      else pushIfLegal({ from, to, promo: null, capture, special });
    };

    for (let from = start; from <= end; from++) {
      const ch = board[from];
      if (pieceSide(ch) !== turnSide) continue;
      const type = ch.toLowerCase(), x = xOf(from), y = yOf(from);
      if (type === 'p') {
        const dy = isW ? -1 : 1, startY = isW ? 6 : 1, promoY = isW ? 0 : 7, ny = y + dy;
        if (ny < 0 || ny > 7) continue;
        const one = sqOf(x, ny);
        if (board[one] === '.') {
          addPawn(from, one, null, null, ny === promoY);
          if (y === startY && board[sqOf(x, y + dy * 2)] === '.') {
            pushIfLegal({ from, to: sqOf(x, y + dy * 2), promo: null, capture: null, special: 'double' });
          }
        }
        for (const dx of [-1, 1]) {
          const nx = x + dx;
          if (nx < 0 || nx > 7) continue;
          const to = sqOf(nx, ny), t = board[to];
          if (t !== '.' && pieceSide(t) === opp) addPawn(from, to, t, null, ny === promoY);
          else if (epSq === to && pieceSide(board[sqOf(nx, y)]) === opp && board[sqOf(nx, y)].toLowerCase() === 'p') {
            pushIfLegal({ from, to, promo: null, capture: board[sqOf(nx, y)], special: 'ep' });
          }
        }
      } else if (type === 'n' || type === 'k') {
        for (const [dx, dy] of (type === 'n' ? KNIGHT_DIRS : KING_DIRS)) {
          const nx = x + dx, ny = y + dy;
          if (!inside(nx, ny)) continue;
          const to = sqOf(nx, ny), t = board[to];
          if (pieceSide(t) !== turnSide) pushIfLegal({ from, to, promo: null, capture: t === '.' ? null : t, special: null });
        }
        // 캐슬링: 현재 체크 아님, 통과·도착 칸 공격 없음(b1/b8은 비어 있기만 하면 합법)
        if (type === 'k' && !isAttacked(board, from, opp)) {
          const kFrom = isW ? 60 : 4, r = isW ? 'R' : 'r';
          if (from === kFrom) {
            if (castling.includes(isW ? 'K' : 'k') && board[kFrom + 3] === r && board[kFrom + 1] === '.' &&
                board[kFrom + 2] === '.' && !isAttacked(board, kFrom + 1, opp) && !isAttacked(board, kFrom + 2, opp)) {
              res.push({ from: kFrom, to: kFrom + 2, promo: null, capture: null, special: 'castleK' });
            }
            if (castling.includes(isW ? 'Q' : 'q') && board[kFrom - 4] === r && board[kFrom - 1] === '.' &&
                board[kFrom - 2] === '.' && board[kFrom - 3] === '.' &&
                !isAttacked(board, kFrom - 1, opp) && !isAttacked(board, kFrom - 2, opp)) {
              res.push({ from: kFrom, to: kFrom - 2, promo: null, capture: null, special: 'castleQ' });
            }
          }
        }
      } else {
        const dirs = type === 'b' ? DIAG_DIRS : type === 'r' ? ORTHO_DIRS : [...ORTHO_DIRS, ...DIAG_DIRS];
        for (const [dx, dy] of dirs) {
          for (let nx = x + dx, ny = y + dy; inside(nx, ny); nx += dx, ny += dy) {
            const to = sqOf(nx, ny), t = board[to];
            if (t === '.') pushIfLegal({ from, to, promo: null, capture: null, special: null });
            else { if (pieceSide(t) === opp) pushIfLegal({ from, to, promo: null, capture: t, special: null }); break; }
          }
        }
      }
    }
    return res;
  }

  function hasLegalEnPassant(board, turnSide, epSq) {
    if (epSq === null || epSq === undefined) return false;
    const isW = turnSide === 'white', pawn = isW ? 'P' : 'p', oppPawn = isW ? 'p' : 'P';
    const ex = xOf(epSq), fromY = yOf(epSq) + (isW ? 1 : -1);
    if (fromY < 0 || fromY > 7 || board[sqOf(ex, fromY)] !== oppPawn) return false;
    return [-1, 1].some(dx => {
      const fx = ex + dx;
      if (fx < 0 || fx > 7 || board[sqOf(fx, fromY)] !== pawn) return false;
      return !isInCheck(applyToBoard(board, { from: sqOf(fx, fromY), to: epSq, promo: null, capture: oppPawn, special: 'ep' }), turnSide);
    });
  }

  const positionKey = (board, turnSide, castling, epSq) =>
    `${board} ${turnSide === 'white' ? 'w' : 'b'} ${castling || '-'} ${hasLegalEnPassant(board, turnSide, epSq) ? sqToUci(epSq) : '-'}`;

  function isInsufficientMaterial(board) {
    let knights = 0;
    const bColors = [];
    for (let sq = 0; sq < 64; sq++) {
      const ch = board[sq];
      if (ch === '.') continue;
      const t = ch.toLowerCase();
      if (t === 'p' || t === 'r' || t === 'q') return false;
      if (t === 'n') knights++;
      else if (t === 'b') bColors.push((xOf(sq) + yOf(sq)) & 1);
    }
    return knights + bColors.length <= 1 || (knights === 0 && bColors.every(c => c === bColors[0]));
  }

  function materialDiff(board) {
    let white = 0, black = 0;
    for (let sq = 0; sq < 64; sq++) {
      const ch = board[sq];
      if (ch === '.') continue;
      const val = PIECE_VALUE[ch.toLowerCase()] || 0;
      if (ch >= 'A' && ch <= 'Z') white += val; else black += val;
    }
    return { white, black, diff: white - black };
  }

  function buildStateFromFen(fen, players) {
    const f = parseFen(fen), people = normalizePlayers(players || defaultPlayers());
    const state = {
      v: 1, gameType: 'chess', stateVersion: 0, turnPlayer: f.turnSide === 'white' ? 0 : 1, players: people,
      publicBoard: {
        board: f.board, moves: [], castling: f.castling, epSq: f.epSq, halfmoveClock: f.halfmoveClock,
        inCheck: isInCheck(f.board, f.turnSide) ? f.turnSide : null,
        captured: { white: [], black: [] }, undoLeft: Object.fromEntries(people.map(p => [p.id, 2]))
      },
      result: null, lastAction: null
    };
    return withBaseFen(state, fen.trim());
  }

  const createGame = players => buildStateFromFen(START_FEN, players);
  const fromFen = (fen, players) => buildStateFromFen(fen, players);
  const legalMoves = (state, fromSq) => (!state || state.result) ? [] :
    legalMovesRaw(state.publicBoard.board, state.players[state.turnPlayer].side, state.publicBoard.castling, state.publicBoard.epSq, fromSq);

  function countOccurrences(baseFen, moves, targetKey) {
    let f = parseFen(baseFen), count = positionKey(f.board, f.turnSide, f.castling, f.epSq) === targetKey ? 1 : 0;
    for (const uci of moves) {
      const from = uciToSq(uci.slice(0, 2)), to = uciToSq(uci.slice(2, 4)), promo = uci.length === 5 ? uci[4] : null;
      const hit = legalMovesRaw(f.board, f.turnSide, f.castling, f.epSq, from).find(m => m.to === to && m.promo === promo);
      if (!hit) break;
      f = {
        board: applyToBoard(f.board, hit), turnSide: oppSide(f.turnSide),
        castling: updateCastling(f.castling, f.board[from], from, to),
        epSq: hit.special === 'double' ? (from + to) >> 1 : null, halfmoveClock: 0
      };
      if (positionKey(f.board, f.turnSide, f.castling, f.epSq) === targetKey) count++;
    }
    return count;
  }

  function move(state, fromSq, toSq, promo) {
    if (!state || state.result || !Number.isInteger(fromSq) || !Number.isInteger(toSq) ||
        fromSq < 0 || fromSq >= 64 || toSq < 0 || toSq >= 64) return state;
    const normPromo = promo === undefined || promo === null || promo === '' ? null : String(promo).toLowerCase();
    if (normPromo !== null && !PROMOS.includes(normPromo)) return state;
    const b = state.publicBoard, player = state.players[state.turnPlayer], opp = state.players[1 - state.turnPlayer];
    const hit = legalMovesRaw(b.board, player.side, b.castling, b.epSq, fromSq).find(m => m.to === toSq && m.promo === normPromo);
    if (!hit) return state;

    const piece = b.board[fromSq], nextBoard = applyToBoard(b.board, hit);
    const nextCastling = updateCastling(b.castling, piece, fromSq, toSq);
    const nextEp = hit.special === 'double' ? (fromSq + toSq) >> 1 : null;
    const nextHalf = (piece.toLowerCase() === 'p' || hit.capture) ? 0 : b.halfmoveClock + 1;
    const uci = sqToUci(fromSq) + sqToUci(toSq) + (hit.promo || '');
    const moves = [...b.moves, uci];
    const captured = {
      white: player.side === 'white' && hit.capture ? [...b.captured.white, hit.capture] : [...b.captured.white],
      black: player.side === 'black' && hit.capture ? [...b.captured.black, hit.capture] : [...b.captured.black]
    };
    const nextInCheck = isInCheck(nextBoard, opp.side) ? opp.side : null;
    const oppHasMoves = legalMovesRaw(nextBoard, opp.side, nextCastling, nextEp).length > 0;
    let result = null;
    if (!oppHasMoves) result = nextInCheck ? { type: 'checkmate', winner: player.id } : { type: 'stalemate' };
    else if (isInsufficientMaterial(nextBoard)) result = { type: 'insufficient' };
    else if (nextHalf >= 8 && countOccurrences(state._baseFen || START_FEN, moves, positionKey(nextBoard, opp.side, nextCastling, nextEp)) >= 3) {
      result = { type: 'threefold' };
    }
    if (!result && nextHalf >= 100) result = { type: 'fiftyMove' };
    if (!result && moves.length >= MAX_MOVES) result = { type: 'moveLimit' };

    return withBaseFen({
      ...state, stateVersion: state.stateVersion + 1, turnPlayer: 1 - state.turnPlayer,
      publicBoard: { ...b, board: nextBoard, moves, castling: nextCastling, epSq: nextEp, halfmoveClock: nextHalf, inCheck: nextInCheck, captured },
      result,
      lastAction: { type: 'MOVE', uci, from: fromSq, to: toSq, promo: hit.promo, by: player.id, captured: hit.capture, special: hit.special }
    }, state._baseFen);
  }

  const moveUci = (state, uci) => (typeof uci !== 'string' || !UCI_RE.test(uci)) ? state :
    move(state, uciToSq(uci.slice(0, 2)), uciToSq(uci.slice(2, 4)), uci.length === 5 ? uci[4] : null);

  function resign(state, playerId) {
    if (!state || state.result) return state;
    const idx = state.players.findIndex(p => p.id === playerId);
    if (idx < 0) return state;
    return withBaseFen({
      ...state, stateVersion: state.stateVersion + 1,
      result: { type: 'resign', winner: state.players[1 - idx].id, loser: playerId },
      lastAction: { type: 'RESIGN', by: playerId }
    }, state._baseFen);
  }

  function replayMoves(players, moves, baseFen = START_FEN) {
    let cur = buildStateFromFen(baseFen, players);
    for (const uci of moves) {
      if (typeof uci !== 'string' || !UCI_RE.test(uci) || cur.result) return null;
      const next = moveUci(cur, uci);
      if (next === cur) return null;
      cur = next;
    }
    return cur;
  }

  function undo(state) {
    const b = state?.publicBoard;
    if (!state || state.result || !b || b.moves.length === 0 || state.lastAction?.type !== 'MOVE') return state;
    const baseFen = state._baseFen || START_FEN;
    const baseTurn = baseFen === START_FEN ? 0 : (parseFen(baseFen).turnSide === 'white' ? 0 : 1);
    const lastBy = state.players[(baseTurn + b.moves.length - 1) % 2].id;
    if (!b.undoLeft || b.undoLeft[lastBy] <= 0) return state;
    const replayed = replayMoves(state.players, b.moves.slice(0, -1), baseFen);
    if (!replayed) return state;
    return withBaseFen({
      ...state, stateVersion: state.stateVersion + 1, turnPlayer: replayed.turnPlayer,
      publicBoard: { ...replayed.publicBoard, undoLeft: { ...b.undoLeft, [lastBy]: b.undoLeft[lastBy] - 1 } },
      result: null, lastAction: { type: 'UNDO', by: lastBy }
    }, state._baseFen);
  }

  const rematch = state => ({ ...createGame([...state.players].reverse()), stateVersion: state.stateVersion + 1, lastAction: { type: 'REMATCH' } });

  function lastMoveOf(state) {
    const uci = state?.publicBoard?.moves?.at(-1);
    return (typeof uci === 'string' && UCI_RE.test(uci)) ?
      { from: uciToSq(uci.slice(0, 2)), to: uciToSq(uci.slice(2, 4)), promo: uci.length === 5 ? uci[4] : null } : null;
  }

  function perftRaw(board, turnSide, castling, epSq, depth) {
    if (depth <= 0) return 1;
    const moves = legalMovesRaw(board, turnSide, castling, epSq);
    if (depth === 1) return moves.length;
    let total = 0;
    const nextSide = oppSide(turnSide);
    for (const m of moves) {
      total += perftRaw(applyToBoard(board, m), nextSide, updateCastling(castling, board[m.from], m.from, m.to),
        m.special === 'double' ? (m.from + m.to) >> 1 : null, depth - 1);
    }
    return total;
  }

  const perft = (state, depth) => perftRaw(state.publicBoard.board, state.players[state.turnPlayer].side,
    state.publicBoard.castling, state.publicBoard.epSq, depth);

  function isValidSaved(state) {
    try {
      if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
      const keys = Object.keys(state);
      if (keys.length !== TOP_KEYS.length || !TOP_KEYS.every(k => Object.prototype.hasOwnProperty.call(state, k))) return false;
      const b = state.publicBoard;
      if (state.v !== 1 || state.gameType !== 'chess' || !Number.isSafeInteger(state.stateVersion) || state.stateVersion < 0) return false;
      if (!b || typeof b !== 'object' || typeof b.board !== 'string' || b.board.length !== 64 || !/^[pnbrqkPNBRQK.]{64}$/.test(b.board) ||
          !Array.isArray(b.moves) || b.moves.length > MAX_MOVES || state.stateVersion < b.moves.length) return false;

      const base = createGame(state.players);
      if (state.players.some((p, i) => p.side !== base.players[i].side || p.name !== base.players[i].name)) return false;
      if (!b.undoLeft || Object.keys(b.undoLeft).length !== 2) return false;
      const used = state.players.map(p => 2 - b.undoLeft[p.id]);
      if (used.some(n => !Number.isInteger(n) || n < 0 || n > 2)) return false;

      const replay = replayMoves(state.players, b.moves, START_FEN);
      if (!replay) return false;
      const rb = replay.publicBoard;
      if (b.board !== rb.board || b.castling !== rb.castling || b.epSq !== rb.epSq ||
          b.halfmoveClock !== rb.halfmoveClock || b.inCheck !== rb.inCheck ||
          state.turnPlayer !== replay.turnPlayer || JSON.stringify(b.captured) !== JSON.stringify(rb.captured)) return false;

      const actual = state.result, expected = replay.result;
      if (actual?.type === 'resign') {
        const ids = state.players.map(p => p.id);
        if (expected !== null || Object.keys(actual).length !== 3 ||
            !ids.includes(actual.winner) || !ids.includes(actual.loser) || actual.winner === actual.loser) return false;
      } else if (JSON.stringify(actual) !== JSON.stringify(expected)) return false;

      const actions = b.moves.length + 2 * (used[0] + used[1]);
      if (state.stateVersion < actions) return false;
      const a = state.lastAction;
      if (actual?.type === 'resign' && (!a || a.type !== 'RESIGN' || a.by !== actual.loser)) return false;
      if (a === null) return actions === 0 && state.stateVersion === 0;
      if (!a || !['MOVE', 'RESIGN', 'UNDO', 'REMATCH'].includes(a.type)) return false;
      if (a.type === 'REMATCH') return actions === 0 && state.stateVersion > 0 && actual === null;
      if (a.type === 'RESIGN') return actual?.type === 'resign' && a.by === actual.loser;
      if (a.type === 'UNDO') return actual === null && used[0] + used[1] > 0 && state.players.some(p => p.id === a.by);
      const last = b.moves.at(-1), lastBy = b.moves.length ? state.players[(b.moves.length - 1) % 2].id : null;
      return typeof last === 'string' && a.uci === last && a.by === lastBy &&
        a.from === uciToSq(last.slice(0, 2)) && a.to === uciToSq(last.slice(2, 4)) &&
        (a.promo || null) === (last.length === 5 ? last[4] : null);
    } catch { return false; }
  }

  const api = Object.freeze({
    START_FEN, MAX_MOVES, PROMOS, PIECE_VALUE,
    sqOf, xOf, yOf, sqToUci, uciToSq, pieceSide, pieceType,
    createGame, fromFen, isAttacked, isInCheck, positionKey, isInsufficientMaterial,
    materialDiff, legalMoves, move, moveUci, resign, undo, rematch, lastMoveOf,
    perft, isValidSaved
  });
  root.ChessEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
