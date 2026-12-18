// 낱말 빙고 규칙만 담당합니다. DOM·저장소·통신 없이 새 상태를 돌려줍니다 (docs/family_bingo_spec.md §4).
(() => {
  const SIZES = Object.freeze([3, 5]);
  const DEFAULT_TARGET = Object.freeze({ 3: 2, 5: 3 });
  const ASSISTS = ['helper', 'tactic', 'classic'];
  const LEVELS = ['easy', 'normal'];
  const STAGES = ['build', 'play', 'result'];
  const cache = {};
  const word = value => typeof value === 'string' ? value.normalize('NFC').trim() : '';
  const length = value => Array.from(value).length;
  const copy = value => JSON.parse(JSON.stringify(value));
  const pick = (list, rng) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))];

  function lines(size) {
    if (!SIZES.includes(size)) throw Error('3×3이나 5×5 판을 골라 주세요.');
    if (cache[size]) return cache[size];
    const all = [], range = [...Array(size).keys()];
    range.forEach(r => all.push(range.map(c => r * size + c)));
    range.forEach(c => all.push(range.map(r => r * size + c)));
    all.push(range.map(i => i * size + i), range.map(i => i * size + size - 1 - i));
    cache[size] = Object.freeze(all.map(line => Object.freeze(line)));
    return cache[size];
  }
  const sizeOf = board => Math.round(Math.sqrt(board.length));
  const maxLen = size => size === 3 ? 6 : 4;

  function countLines(board, calledWords) {
    const called = new Set(calledWords);
    return lines(sizeOf(board)).filter(line => line.every(i => called.has(board[i]))).length;
  }
  // 완성된 줄에 든 칸 번호들 (선 긋기·결과 판 표시용)
  function lineCells(board, calledWords) {
    const called = new Set(calledWords), cells = new Set();
    lines(sizeOf(board)).forEach(line => { if (line.every(i => called.has(board[i]))) line.forEach(i => cells.add(i)); });
    return [...cells].sort((a, b) => a - b);
  }
  // 한 칸만 남은 줄의 그 남은 칸 번호들
  function nearLines(board, calledWords) {
    const called = new Set(calledWords), cells = new Set();
    lines(sizeOf(board)).forEach(line => {
      const open = line.filter(i => !called.has(board[i]));
      if (open.length === 1) cells.add(open[0]);
    });
    return [...cells].sort((a, b) => a - b);
  }

  function checkWord(value, used, size) {
    const w = word(value), seen = new Set((used || []).map(word));
    if (!w) return { ok: false, word: w, reason: '낱말을 써 주세요.' };
    if (length(w) > maxLen(size)) return { ok: false, word: w, reason: `${size}×${size} 판은 ${maxLen(size)}글자까지 쓸 수 있어요.` };
    if (seen.has(w)) return { ok: false, word: w, reason: '이미 있는 낱말이에요.' };
    return { ok: true, word: w, reason: '' };
  }

  function isValidBoard(board, size) {
    if (!SIZES.includes(size) || !Array.isArray(board) || board.length !== size * size) return false;
    const seen = new Set();
    return board.every(value => {
      const w = word(value);
      if (!w || w !== value || length(w) > maxLen(size) || seen.has(w)) return false;
      seen.add(w); return true;
    });
  }

  // 빈 칸('')만 풀에서 겹치지 않게 채웁니다. 이미 놓은 낱말은 그대로 둡니다.
  function autoFill(board, pool, size, deps = {}) {
    const rng = deps.rng || Math.random, cells = Array.from({ length: size * size }, (_, i) => word(board?.[i]));
    const used = new Set(cells.filter(Boolean));
    const free = [...new Set((pool || []).map(word))].filter(w => w && length(w) <= maxLen(size) && !used.has(w));
    const empty = cells.map((w, i) => w ? -1 : i).filter(i => i >= 0);
    if (free.length < empty.length) throw Error('판을 채울 낱말이 모자라요.');
    for (const i of empty) {
      const index = Math.min(free.length - 1, Math.floor(rng() * free.length));
      cells[i] = free.splice(index, 1)[0];
    }
    return cells;
  }

  function wordsFor(themeId, deps = {}) {
    let list = [];
    if (typeof deps.loadWords === 'function') list = deps.loadWords(themeId) || [];
    else list = ((deps.themes || window.BingoThemes)?.list || []).find(t => t.id === themeId)?.words || [];
    return [...new Set(list.map(word))].filter(Boolean);
  }

  function checkConfig(config) {
    const size = config?.size, target = config?.target ?? DEFAULT_TARGET[size], themeId = config?.themeId;
    if (!SIZES.includes(size) || !Number.isInteger(target) || target < 1 || target > size ||
        typeof themeId !== 'string' || !/^[a-z0-9_-]{1,32}$/.test(themeId))
      throw Error('판 크기·목표 줄·주제를 확인해 주세요.');
    return { size, target, themeId };
  }

  function avatarKey(a) {
    if (a?.type === 'emoji' && typeof a.value === 'string' && a.value && length(a.value) <= 8) return `e:${a.value}`;
    const v = a?.value;
    if (a?.type === 'gallery' && typeof v?.artId === 'string' && v.artId && typeof v.charKey === 'string' && v.charKey &&
        typeof v.name === 'string' && typeof v.spriteUrl === 'string') return `g:${v.artId}:${v.charKey}`;
    return null;
  }

  function checkPlayers(players) {
    if (!Array.isArray(players) || players.length < 2 || players.length > 4) throw Error('2~4명이 함께해요.');
    const ids = new Set(), avatars = new Set();
    return players.map(p => {
      const name = typeof p?.name === 'string' ? p.name.trim() : '', key = avatarKey(p?.avatar);
      if (!p || typeof p.id !== 'string' || !/^[a-zA-Z0-9_-]{1,32}$/.test(p.id) || ids.has(p.id) ||
          !name || length(name) > 8 || !key || avatars.has(key) || !ASSISTS.includes(p.assist) ||
          (p.fairy !== undefined && !LEVELS.includes(p.fairy)))
        throw Error('이름은 1~8자, 말은 서로 다르게 골라 주세요.');
      ids.add(p.id); avatars.add(key);
      const person = { id: p.id, name, avatar: copy(p.avatar), assist: p.assist };
      if (p.fairy) person.fairy = p.fairy;
      return person;
    });
  }

  function createGame(players, config, firstPlayer = 0, round = 0) {
    const people = checkPlayers(players), settings = checkConfig(config);
    const first = Number.isInteger(firstPlayer) ? ((firstPlayer % people.length) + people.length) % people.length : 0;
    return { gameType: 'bingo', v: 1, config: settings, stage: 'build', round,
      players: people, boards: Object.fromEntries(people.map(p => [p.id, []])),
      ready: Object.fromEntries(people.map(p => [p.id, false])),
      turnPlayer: first, firstPlayer: first, calledWords: [], lastCall: null, result: null };
  }

  const has = (state, id) => state.players.some(p => p.id === id);

  function setBoard(state, id, board) {
    if (state.stage !== 'build' || !has(state, id)) throw Error('지금은 판을 낼 수 없어요.');
    if (state.ready[id]) throw Error('이미 준비했어요.');
    if (!isValidBoard(board, state.config.size)) throw Error('판을 겹치지 않는 낱말로 모두 채워 주세요.');
    const boards = { ...state.boards, [id]: [...board] }, ready = { ...state.ready, [id]: true };
    const all = state.players.every(p => ready[p.id]);
    return { ...state, boards, ready, stage: all ? 'play' : 'build', turnPlayer: state.firstPlayer };
  }

  function unready(state, id) {
    if (state.stage !== 'build' || !has(state, id) || !state.ready[id]) throw Error('지금은 판을 고칠 수 없어요.');
    return { ...state, boards: { ...state.boards, [id]: [] }, ready: { ...state.ready, [id]: false } };
  }

  function call(state, id, value) {
    const w = word(value), player = state.players[state.turnPlayer];
    if (state.stage !== 'play' || state.result) throw Error('지금은 부를 수 없어요.');
    if (player?.id !== id) throw Error('내 차례에 불러요.');
    if (!state.boards[id].includes(w)) throw Error('내 판에 있는 낱말만 불러요.');
    if (state.calledWords.includes(w)) throw Error('이미 불린 낱말이에요.');
    const calledWords = [...state.calledWords, w];
    const counts = Object.fromEntries(state.players.map(p => [p.id, countLines(state.boards[p.id], calledWords)]));
    const winners = state.players.filter(p => counts[p.id] >= state.config.target).map(p => p.id);
    const result = winners.length ? { winners, lines: counts } : null;
    return { ...state, calledWords, lastCall: { by: id, word: w }, result, stage: result ? 'result' : 'play',
      turnPlayer: result ? state.turnPlayer : (state.turnPlayer + 1) % state.players.length };
  }

  // 요정은 자기 판만 봅니다. 쉬움은 무작위, 보통은 70%로 완성에 가장 가까운 줄의 칸을 고릅니다.
  function fairyPick(board, calledWords, level = 'easy', deps = {}) {
    const rng = deps.rng || Math.random, called = new Set(calledWords);
    const open = board.map((w, i) => called.has(w) ? -1 : i).filter(i => i >= 0);
    if (!open.length) throw Error('부를 낱말이 없어요.');
    if (level !== 'normal' || rng() >= 0.7) return board[pick(open, rng)];
    const all = lines(sizeOf(board));
    const score = i => Math.max(...all.filter(line => line.includes(i)).map(line => line.filter(c => called.has(board[c])).length));
    const best = Math.max(...open.map(score));
    return board[pick(open.filter(i => score(i) === best), rng)];
  }

  function rematch(state) {
    const n = state.players.length;
    return createGame(state.players, state.config, (state.firstPlayer + 1) % n, (state.round || 0) + 1);
  }

  function summary(state) {
    const names = id => state.players.find(p => p.id === id)?.name;
    return { topic: state.config.themeId, winners: (state.result?.winners || []).map(names),
      lastWord: state.lastCall?.word || null, size: state.config.size, target: state.config.target };
  }

  const sameKeys = (object, ids) => !!object && typeof object === 'object' && !Array.isArray(object) &&
    Object.keys(object).length === ids.length && ids.every(id => Object.prototype.hasOwnProperty.call(object, id));

  function isValidState(state) {
    try {
      if (!state || state.gameType !== 'bingo' || state.v !== 1 || !STAGES.includes(state.stage) ||
          !Number.isSafeInteger(state.round) || state.round < 0) return false;
      const base = createGame(state.players, state.config, state.firstPlayer, state.round), ids = base.players.map(p => p.id);
      if (JSON.stringify(base.players) !== JSON.stringify(state.players) || JSON.stringify(base.config) !== JSON.stringify(state.config) ||
          base.firstPlayer !== state.firstPlayer || !sameKeys(state.boards, ids) || !sameKeys(state.ready, ids) ||
          !Array.isArray(state.calledWords)) return false;
      const size = state.config.size;
      if (state.stage === 'build') {
        return state.turnPlayer === state.firstPlayer && state.calledWords.length === 0 && state.lastCall === null &&
          state.result === null && ids.some(id => !state.ready[id]) &&
          ids.every(id => state.ready[id] === true ? isValidBoard(state.boards[id], size) :
            state.ready[id] === false && Array.isArray(state.boards[id]) && state.boards[id].length === 0);
      }
      if (!ids.every(id => state.ready[id] === true && isValidBoard(state.boards[id], size))) return false;
      let replay = { ...base, stage: 'play', boards: copy(state.boards), ready: copy(state.ready) };
      for (const w of state.calledWords) {
        if (replay.result) return false;
        replay = call(replay, replay.players[replay.turnPlayer].id, w);
      }
      return replay.stage === state.stage && replay.turnPlayer === state.turnPlayer &&
        JSON.stringify(replay.lastCall) === JSON.stringify(state.lastCall) &&
        JSON.stringify(replay.result) === JSON.stringify(state.result);
    } catch { return false; }
  }

  window.BingoEngine = Object.freeze({ SIZES, DEFAULT_TARGET, LEVELS, lines, maxLen, countLines, lineCells, nearLines,
    checkWord, isValidBoard, autoFill, wordsFor, createGame, setBoard, unready, call, fairyPick, rematch, summary,
    isValidState });
})();
