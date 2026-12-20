// 가족 한국 장기 규칙 엔진(9×10 교차점). DOM·저장소·통신 없이 불변 상태를 반환합니다.
(function (root) {
  'use strict';

  const COLS = 9;
  const ROWS = 10;
  const BOARD_LEN = 90;
  const PASS = -1;
  const MAX_MOVES = 200;
  const HAN_KOMI_X2 = 3;
  const FORMATIONS = Object.freeze(['MSMS', 'SMMS', 'MSSM', 'SMSM']);
  const PIECE_SCORE_X2 = Object.freeze({ R: 26, C: 14, H: 10, E: 6, G: 6, P: 4, K: 0 });
  const EMOJI = ['🐰', '🐻', '🦊', '🐯', '🐸'];
  const TOP_KEYS = ['v', 'gameType', 'stateVersion', 'turnPlayer', 'players', 'publicBoard', 'result', 'lastAction'];
  const TOKEN_RE = /^(?:\.\.|[ch][KRCHEGP])$/;
  const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const HORSE_STEPS = [
    [0, -1, -1, -2], [0, -1, 1, -2], [0, 1, -1, 2], [0, 1, 1, 2],
    [-1, 0, -2, -1], [-1, 0, -2, 1], [1, 0, 2, -1], [1, 0, 2, 1]
  ];
  const ELEPHANT_STEPS = [
    [0, -1, -1, -2, -2, -3], [0, -1, 1, -2, 2, -3],
    [0, 1, -1, 2, -2, 3], [0, 1, 1, 2, 2, 3],
    [-1, 0, -2, -1, -3, -2], [-1, 0, -2, 1, -3, 2],
    [1, 0, 2, -1, 3, -2], [1, 0, 2, 1, 3, 2]
  ];

  const sqOf = (x, y) => y * COLS + x;
  const xOf = sq => sq % COLS;
  const yOf = sq => Math.floor(sq / COLS);
  const inside = (x, y) => Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < COLS && y < ROWS;
  const oppSide = side => (side === 'cho' ? 'han' : 'cho');
  const getPiece = (board, sq) => board.slice(sq * 2, sq * 2 + 2);
  const pieceSide = p => (p[0] === 'c' ? 'cho' : p[0] === 'h' ? 'han' : null);
  const pieceType = p => (p === '..' ? null : p[1]);
  const inPalace = (x, y, side) => x >= 3 && x <= 5 && (side === 'han' ? y >= 0 && y <= 2 : y >= 7 && y <= 9);

  // 궁 사선: 귀 ↔ 중앙만 연결 (변 가운데 좌표는 대각선 없음)
  const PALACE_LINES = [
    [sqOf(3, 0), sqOf(4, 1), sqOf(5, 2)],
    [sqOf(5, 0), sqOf(4, 1), sqOf(3, 2)],
    [sqOf(3, 7), sqOf(4, 8), sqOf(5, 9)],
    [sqOf(5, 7), sqOf(4, 8), sqOf(3, 9)]
  ];
  const PALACE_DIAG = (() => {
    const map = {};
    for (const [a, c, b] of PALACE_LINES) {
      (map[a] ||= []).push(c);
      (map[b] ||= []).push(c);
      (map[c] ||= []).push(a, b);
    }
    return map;
  })();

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

  function buildInitialBoard(formations) {
    const cells = Array(BOARD_LEN).fill('..');
    const placeSide = (side, formation) => {
      const ch = side === 'cho' ? 'c' : 'h';
      const backY = side === 'cho' ? 9 : 0;
      const kingY = side === 'cho' ? 8 : 1;
      const canY = side === 'cho' ? 7 : 2;
      const pawnY = side === 'cho' ? 6 : 3;
      cells[sqOf(0, backY)] = ch + 'R';
      cells[sqOf(8, backY)] = ch + 'R';
      cells[sqOf(3, backY)] = ch + 'G';
      cells[sqOf(5, backY)] = ch + 'G';
      const xs = [1, 2, 6, 7];
      for (let i = 0; i < 4; i++) cells[sqOf(xs[i], backY)] = ch + (formation[i] === 'M' ? 'H' : 'E');
      cells[sqOf(4, kingY)] = ch + 'K';
      cells[sqOf(1, canY)] = ch + 'C';
      cells[sqOf(7, canY)] = ch + 'C';
      for (let x = 0; x <= 8; x += 2) cells[sqOf(x, pawnY)] = ch + 'P';
    };
    placeSide('han', formations.han);
    placeSide('cho', formations.cho);
    return cells.join('');
  }

  function normalizeFormations(raw) {
    const cho = raw?.cho ?? 'MSMS';
    const han = raw?.han ?? 'MSMS';
    if (!FORMATIONS.includes(cho) || !FORMATIONS.includes(han)) {
      throw Error('차림은 마상마상·상마마상·마상상마·상마상마 중에서 골라 주세요.');
    }
    return { cho, han };
  }

  function createGame(players, formations = {}) {
    if (!Array.isArray(players) || players.length !== 2) throw Error('두 사람이 필요해요.');
    const form = normalizeFormations(formations);
    const ids = new Set(), avatars = new Set();
    const people = players.map((p, i) => {
      const name = typeof p?.name === 'string' ? p.name.trim() : '', key = avatarKey(p?.avatar);
      if (!p || typeof p.id !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(p.id) || ids.has(p.id) ||
          !name || Array.from(name).length > 8 || !key || avatars.has(key) ||
          !['helper', 'tactic', 'classic'].includes(p.assist)) {
        throw Error('이름은 1~8자, 말은 서로 다르게 골라 주세요.');
      }
      ids.add(p.id); avatars.add(key);
      return {
        id: p.id, name, avatar: JSON.parse(JSON.stringify(p.avatar)),
        assist: p.assist, side: i === 0 ? 'cho' : 'han'
      };
    });
    return {
      v: 1, gameType: 'janggi', stateVersion: 0, turnPlayer: 0, players: people,
      publicBoard: {
        cols: COLS, rows: ROWS, formations: form,
        board: buildInitialBoard(form), moves: [],
        captured: { cho: [], han: [] }, passes: 0,
        inCheck: false, bigjang: false,
        undoLeft: Object.fromEntries(people.map(p => [p.id, 2]))
      },
      result: null, lastAction: null
    };
  }

  function moveOnBoard(board, fromSq, toSq) {
    const p = getPiece(board, fromSq);
    const out = board.match(/../g);
    out[fromSq] = '..';
    out[toSq] = p;
    return out.join('');
  }

  function kingSq(board, side) {
    const target = (side === 'cho' ? 'c' : 'h') + 'K';
    for (let i = 0; i < BOARD_LEN; i++) {
      if (board[i * 2] === target[0] && board[i * 2 + 1] === target[1]) return i;
    }
    return -1;
  }

  function isFacingKings(board) {
    const cSq = kingSq(board, 'cho'), hSq = kingSq(board, 'han');
    if (cSq < 0 || hSq < 0) return false;
    const cx = xOf(cSq), hx = xOf(hSq);
    if (cx !== hx) return false;
    const y0 = Math.min(yOf(cSq), yOf(hSq)) + 1;
    const y1 = Math.max(yOf(cSq), yOf(hSq));
    for (let y = y0; y < y1; y++) {
      if (getPiece(board, sqOf(cx, y)) !== '..') return false;
    }
    return true;
  }

  function pseudoMovesOf(board, sq) {
    const p = getPiece(board, sq);
    const side = pieceSide(p);
    if (!side) return [];
    const type = p[1], x = xOf(sq), y = yOf(sq);
    const res = [];
    const addIfOk = to => {
      const target = getPiece(board, to);
      if (pieceSide(target) !== side) res.push(to);
    };

    if (type === 'K' || type === 'G') {
      for (const [dx, dy] of ORTHO) {
        const nx = x + dx, ny = y + dy;
        if (inPalace(nx, ny, side)) addIfOk(sqOf(nx, ny));
      }
      for (const to of (PALACE_DIAG[sq] || [])) {
        if (inPalace(xOf(to), yOf(to), side)) addIfOk(to);
      }
    } else if (type === 'R') {
      for (const [dx, dy] of ORTHO) {
        let nx = x + dx, ny = y + dy;
        while (inside(nx, ny)) {
          const to = sqOf(nx, ny), tp = getPiece(board, to);
          if (tp === '..') res.push(to);
          else { if (pieceSide(tp) !== side) res.push(to); break; }
          nx += dx; ny += dy;
        }
      }
      for (const line of PALACE_LINES) {
        const idx = line.indexOf(sq);
        if (idx < 0) continue;
        for (const step of [-1, 1]) {
          for (let i = idx + step; i >= 0 && i < 3; i += step) {
            const to = line[i], tp = getPiece(board, to);
            if (tp === '..') res.push(to);
            else { if (pieceSide(tp) !== side) res.push(to); break; }
          }
        }
      }
    } else if (type === 'C') {
      for (const [dx, dy] of ORTHO) {
        let nx = x + dx, ny = y + dy, jumped = false;
        while (inside(nx, ny)) {
          const to = sqOf(nx, ny), tp = getPiece(board, to);
          if (!jumped) {
            if (tp !== '..') {
              if (tp[1] === 'C') break;
              jumped = true;
            }
          } else {
            if (tp === '..') res.push(to);
            else {
              if (pieceSide(tp) !== side && tp[1] !== 'C') res.push(to);
              break;
            }
          }
          nx += dx; ny += dy;
        }
      }
      for (const line of PALACE_LINES) {
        const idx = line.indexOf(sq);
        if (idx !== 0 && idx !== 2) continue;
        const mid = getPiece(board, line[1]);
        if (mid === '..' || mid[1] === 'C') continue;
        const to = line[2 - idx], tp = getPiece(board, to);
        if (tp === '..' || (pieceSide(tp) !== side && tp[1] !== 'C')) res.push(to);
      }
    } else if (type === 'H') {
      for (const [bx, by, dx, dy] of HORSE_STEPS) {
        const mx = x + bx, my = y + by, nx = x + dx, ny = y + dy;
        if (inside(mx, my) && inside(nx, ny) && getPiece(board, sqOf(mx, my)) === '..') {
          addIfOk(sqOf(nx, ny));
        }
      }
    } else if (type === 'E') {
      for (const [b1x, b1y, b2x, b2y, dx, dy] of ELEPHANT_STEPS) {
        const m1x = x + b1x, m1y = y + b1y, m2x = x + b2x, m2y = y + b2y, nx = x + dx, ny = y + dy;
        if (inside(m1x, m1y) && inside(m2x, m2y) && inside(nx, ny) &&
            getPiece(board, sqOf(m1x, m1y)) === '..' && getPiece(board, sqOf(m2x, m2y)) === '..') {
          addIfOk(sqOf(nx, ny));
        }
      }
    } else if (type === 'P') {
      const dy = side === 'cho' ? -1 : 1;
      for (const [dx, sy] of [[0, dy], [-1, 0], [1, 0]]) {
        const nx = x + dx, ny = y + sy;
        if (inside(nx, ny)) addIfOk(sqOf(nx, ny));
      }
      if (inPalace(x, y, oppSide(side))) {
        for (const to of (PALACE_DIAG[sq] || [])) {
          if (yOf(to) === y + dy) addIfOk(to);
        }
      }
    }
    return res;
  }

  function isAttacked(board, targetSq, bySide) {
    for (let sq = 0; sq < BOARD_LEN; sq++) {
      const ch = board[sq * 2];
      if ((bySide === 'cho' && ch !== 'c') || (bySide === 'han' && ch !== 'h')) continue;
      if (pseudoMovesOf(board, sq).includes(targetSq)) return true;
    }
    return false;
  }

  function isInCheck(board, side) {
    const kSq = kingSq(board, side);
    return kSq >= 0 && isAttacked(board, kSq, oppSide(side));
  }

  function legalMovesForBoard(board, side, fromSq) {
    const list = [];
    const start = fromSq === undefined ? 0 : fromSq;
    const end = fromSq === undefined ? BOARD_LEN - 1 : fromSq;
    if (start < 0 || end >= BOARD_LEN || !Number.isInteger(start) || !Number.isInteger(end)) return list;
    for (let from = start; from <= end; from++) {
      const p = getPiece(board, from);
      if (pieceSide(p) !== side) continue;
      for (const to of pseudoMovesOf(board, from)) {
        const nextBoard = moveOnBoard(board, from, to);
        if (!isInCheck(nextBoard, side)) {
          const cap = getPiece(board, to);
          list.push({ from, to, capture: cap === '..' ? null : cap });
        }
      }
    }
    return list;
  }

  function legalMoves(state, fromSq) {
    if (!state || state.result) return [];
    const side = state.players[state.turnPlayer].side;
    return legalMovesForBoard(state.publicBoard.board, side, fromSq);
  }

  function hasAnyLegalMove(board, side) {
    for (let from = 0; from < BOARD_LEN; from++) {
      const p = getPiece(board, from);
      if (pieceSide(p) !== side) continue;
      for (const to of pseudoMovesOf(board, from)) {
        if (!isInCheck(moveOnBoard(board, from, to), side)) return true;
      }
    }
    return false;
  }

  function canPass(state) {
    return !!state && !state.result && !state.publicBoard.inCheck;
  }

  function scoreBoard(board) {
    let choX2 = 0, rawHanX2 = 0;
    for (let sq = 0; sq < BOARD_LEN; sq++) {
      const p = getPiece(board, sq);
      if (p === '..') continue;
      const pts = PIECE_SCORE_X2[p[1]] || 0;
      if (p[0] === 'c') choX2 += pts;
      else rawHanX2 += pts;
    }
    const hanX2 = rawHanX2 + HAN_KOMI_X2;
    return {
      choX2, hanX2, choScore: choX2 / 2, hanScore: hanX2 / 2,
      komiX2: HAN_KOMI_X2, winnerSide: choX2 > hanX2 ? 'cho' : 'han'
    };
  }

  function scoreResult(type, board, players) {
    const sc = scoreBoard(board);
    const winner = players.find(p => p.side === sc.winnerSide).id;
    return { type, winner, choScore: sc.choScore, hanScore: sc.hanScore };
  }

  function move(state, fromSq, toSq) {
    if (!state || state.result) return state;
    if (!Number.isInteger(fromSq) || !Number.isInteger(toSq) ||
        fromSq < 0 || fromSq >= BOARD_LEN || toSq < 0 || toSq >= BOARD_LEN || fromSq === toSq) return state;
    const b = state.publicBoard;
    const player = state.players[state.turnPlayer];
    const opp = state.players[1 - state.turnPlayer];
    const allowed = legalMovesForBoard(b.board, player.side, fromSq);
    const hit = allowed.find(m => m.to === toSq);
    if (!hit) return state;

    const wasBigjang = Boolean(b.bigjang);
    const nextBoard = moveOnBoard(b.board, fromSq, toSq);
    const moves = [...b.moves, fromSq * BOARD_LEN + toSq];
    const captured = {
      cho: player.side === 'cho' && hit.capture ? [...b.captured.cho, hit.capture] : [...b.captured.cho],
      han: player.side === 'han' && hit.capture ? [...b.captured.han, hit.capture] : [...b.captured.han]
    };
    const nextInCheck = isInCheck(nextBoard, opp.side);
    const nextBigjang = isFacingKings(nextBoard);
    let result = null;
    if (nextInCheck && !hasAnyLegalMove(nextBoard, opp.side)) {
      result = { type: 'checkmate', winner: player.id };
    } else if (wasBigjang && nextBigjang) {
      result = scoreResult('bigjang', nextBoard, state.players);
    } else if (moves.length >= MAX_MOVES) {
      result = scoreResult('moveLimit', nextBoard, state.players);
    }
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      turnPlayer: 1 - state.turnPlayer,
      publicBoard: { ...b, board: nextBoard, moves, captured, passes: 0, inCheck: nextInCheck, bigjang: nextBigjang },
      result,
      lastAction: { type: 'MOVE', from: fromSq, to: toSq, by: player.id, captured: hit.capture }
    };
  }

  function pass(state) {
    if (!canPass(state)) return state;
    const b = state.publicBoard;
    const player = state.players[state.turnPlayer];
    const wasBigjang = Boolean(b.bigjang);
    const moves = [...b.moves, PASS];
    const passes = b.passes + 1;
    let result = null;
    if (wasBigjang) result = scoreResult('bigjang', b.board, state.players);
    else if (passes >= 2) result = scoreResult('passes', b.board, state.players);
    else if (moves.length >= MAX_MOVES) result = scoreResult('moveLimit', b.board, state.players);
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      turnPlayer: 1 - state.turnPlayer,
      publicBoard: { ...b, moves, passes, inCheck: false, bigjang: isFacingKings(b.board) },
      result,
      lastAction: { type: 'PASS', by: player.id }
    };
  }

  function resign(state, playerId) {
    if (!state || state.result) return state;
    const idx = state.players.findIndex(p => p.id === playerId);
    if (idx < 0) return state;
    return {
      ...state,
      stateVersion: state.stateVersion + 1,
      result: { type: 'resign', winner: state.players[1 - idx].id, loser: playerId },
      lastAction: { type: 'RESIGN', by: playerId }
    };
  }

  function replayMoves(players, formations, moves) {
    let cur = createGame(players, formations);
    for (let i = 0; i < moves.length; i++) {
      const m = moves[i];
      if (!Number.isInteger(m) || cur.result) return null;
      const next = m === PASS ? pass(cur)
        : (m >= 0 && m < BOARD_LEN * BOARD_LEN ? move(cur, Math.floor(m / BOARD_LEN), m % BOARD_LEN) : cur);
      if (next === cur) return null;
      cur = next;
    }
    return cur;
  }

  function undo(state) {
    const b = state?.publicBoard;
    if (!state || state.result || !b || b.moves.length === 0 ||
        !['MOVE', 'PASS'].includes(state.lastAction?.type)) return state;
    const lastBy = state.players[(b.moves.length - 1) % 2].id;
    if (!b.undoLeft || b.undoLeft[lastBy] <= 0) return state;
    const replayed = replayMoves(state.players, b.formations, b.moves.slice(0, -1));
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
    const next = createGame([...state.players].reverse(), state.publicBoard.formations);
    return { ...next, stateVersion: state.stateVersion + 1, lastAction: { type: 'REMATCH' } };
  }

  function lastMoveOf(state) {
    const moves = state?.publicBoard?.moves || [];
    for (let i = moves.length - 1; i >= 0; i--) {
      if (moves[i] >= 0) return { from: Math.floor(moves[i] / BOARD_LEN), to: moves[i] % BOARD_LEN };
    }
    return null;
  }

  function isValidBoardStr(board) {
    if (typeof board !== 'string' || board.length !== BOARD_LEN * 2) return false;
    for (let i = 0; i < BOARD_LEN; i++) {
      if (!TOKEN_RE.test(board.slice(i * 2, i * 2 + 2))) return false;
    }
    return true;
  }

  function isValidSaved(state) {
    try {
      if (!state || typeof state !== 'object' || Array.isArray(state)) return false;
      const keys = Object.keys(state);
      if (keys.length !== TOP_KEYS.length || !TOP_KEYS.every(k => Object.prototype.hasOwnProperty.call(state, k))) return false;
      const b = state.publicBoard;
      if (state.v !== 1 || state.gameType !== 'janggi' || !Number.isSafeInteger(state.stateVersion) || state.stateVersion < 0) return false;
      if (!b || typeof b !== 'object' || b.cols !== COLS || b.rows !== ROWS) return false;
      if (!b.formations || !FORMATIONS.includes(b.formations.cho) || !FORMATIONS.includes(b.formations.han)) return false;
      if (!isValidBoardStr(b.board) || !Array.isArray(b.moves) || b.moves.length > MAX_MOVES || state.stateVersion < b.moves.length) return false;

      const base = createGame(state.players, b.formations);
      if (state.players.some((p, i) => p.side !== base.players[i].side || p.name !== base.players[i].name)) return false;
      if (!b.undoLeft || Object.keys(b.undoLeft).length !== 2) return false;
      const used = state.players.map(p => 2 - b.undoLeft[p.id]);
      if (used.some(n => !Number.isInteger(n) || n < 0 || n > 2)) return false;

      const replay = replayMoves(state.players, b.formations, b.moves);
      if (!replay) return false;
      const rb = replay.publicBoard;
      if (b.board !== rb.board || b.passes !== rb.passes || b.inCheck !== rb.inCheck ||
          b.bigjang !== rb.bigjang || state.turnPlayer !== replay.turnPlayer ||
          JSON.stringify(b.captured) !== JSON.stringify(rb.captured)) return false;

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
      if (!a || !['MOVE', 'PASS', 'RESIGN', 'UNDO', 'REMATCH'].includes(a.type)) return false;
      if (a.type === 'REMATCH') return actions === 0 && state.stateVersion > 0 && actual === null;
      if (a.type === 'RESIGN') return actual?.type === 'resign' && a.by === actual.loser;
      if (a.type === 'UNDO') return actual === null && used[0] + used[1] > 0 && state.players.some(p => p.id === a.by);
      const last = b.moves.at(-1);
      const lastBy = b.moves.length ? state.players[(b.moves.length - 1) % 2].id : null;
      if (a.type === 'PASS') return last === PASS && a.by === lastBy;
      return last >= 0 && a.by === lastBy && a.from === Math.floor(last / BOARD_LEN) && a.to === last % BOARD_LEN;
    } catch { return false; }
  }

  const api = Object.freeze({
    COLS, ROWS, PASS, MAX_MOVES, HAN_KOMI_X2, FORMATIONS, PIECE_SCORE_X2,
    sqOf, xOf, yOf, getPiece, pieceSide, pieceType,
    createGame, pseudoMovesOf, isAttacked, isFacingKings, isInCheck, legalMoves,
    canPass, scoreBoard, move, pass, resign, undo, rematch, lastMoveOf, isValidSaved
  });
  root.JanggiEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
