import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const base = new URL('../kids/playground/family/', import.meta.url);
const read = name => readFileSync(new URL(name, base), 'utf8');
const forbidden = () => { throw Error('순수 엔진에서 DOM·저장소·통신 사용'); };
const context = { fetch: forbidden };
Object.defineProperties(context, { document: { get: forbidden }, localStorage: { get: forbidden } });
context.window = context;
vm.runInNewContext(read('bingo-engine.js'), context);
const E = context.BingoEngine, plain = v => JSON.parse(JSON.stringify(v));
const themes = (() => { const c = {}; c.window = c; vm.runInNewContext(read('bingo-themes.js'), c); return c.BingoThemes; })();

// 씨앗 고정 난수 (mulberry32)
function seeded(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const EMOJI = ['🐰', '🐻', '🦊', '🐯'];
const people = (n = 2) => ['민서', '민수', '아빠', '엄마'].slice(0, n)
  .map((name, i) => ({ id: `p${i + 1}`, name, avatar: { type: 'emoji', value: EMOJI[i] }, assist: 'classic' }));
const words = n => Array.from({ length: n }, (_, i) => `낱말${i}`);
const game = (size = 3, target, n = 2) => E.createGame(people(n), { size, target, themeId: 'food' });
function ready(state, boards) {
  return Object.entries(boards).reduce((s, [id, board]) => E.setBoard(s, id, board), state);
}

test('엔진은 전역 하나만 두고, 3×3은 8줄·5×5는 12줄을 가로·세로·대각선으로 센다', () => {
  assert.deepEqual(Object.keys(context).sort(), ['BingoEngine', 'fetch', 'window']);
  assert.deepEqual(plain(E.lines(3)), [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]);
  const five = E.lines(5);
  assert.equal(five.length, 12);
  assert.deepEqual(plain(five[0]), [0, 1, 2, 3, 4]); assert.deepEqual(plain(five[5]), [0, 5, 10, 15, 20]);
  assert.deepEqual(plain(five[10]), [0, 6, 12, 18, 24]); assert.deepEqual(plain(five[11]), [4, 8, 12, 16, 20]);
  assert.throws(() => E.lines(4));
  for (const size of [3, 5]) {
    const board = words(size * size);
    E.lines(size).forEach(line => {
      assert.equal(E.countLines(board, line.map(i => board[i])), 1, `${size}줄 ${line}`);
      assert.equal(E.countLines(board, line.slice(1).map(i => board[i])), 0);
    });
    assert.equal(E.countLines(board, board), size * 2 + 2);
  }
});

test('한 칸 남은 줄과 완성 줄 칸을 알려 준다', () => {
  const board = words(9);
  assert.deepEqual(plain(E.nearLines(board, [board[0], board[1]])), [2]);
  assert.deepEqual(plain(E.nearLines(board, [board[0], board[4]])), [8]);
  assert.deepEqual(plain(E.nearLines(board, [board[0], board[1], board[4]])), [2, 7, 8]);
  assert.deepEqual(plain(E.lineCells(board, [board[2], board[4], board[6]])), [2, 4, 6]);
});

test('직접 쓰기는 빈 값·너무 긴 낱말·이미 있는 낱말을 거른다', () => {
  assert.equal(E.checkWord('  ', [], 3).ok, false);
  assert.equal(E.checkWord('일곱글자낱말이', [], 3).ok, false);
  assert.equal(E.checkWord('여섯글자낱말', [], 3).ok, true);
  assert.equal(E.checkWord('다섯글자요', [], 5).ok, false);
  assert.equal(E.checkWord('네글자요', [], 5).ok, true);
  assert.equal(E.checkWord(' 라면 ', ['라면'], 5).ok, false);
  assert.equal(E.checkWord('가', ['가'.normalize('NFD')], 5).ok, false);
  assert.deepEqual(plain(E.checkWord(' 김밥', ['라면'], 5)), { ok: true, word: '김밥', reason: '' });
});

test('판 검사·자동 채우기는 빈 칸만 겹치지 않게 채우고 씨앗이 같으면 같다', () => {
  assert.equal(E.isValidBoard(words(9), 3), true);
  assert.equal(E.isValidBoard([...words(8), '낱말0'], 3), false);
  assert.equal(E.isValidBoard([...words(8), ''], 3), false);
  assert.equal(E.isValidBoard(words(25).map(w => `${w}길어`), 5), false);
  const pool = themes.list[0].words, start = ['라면', '', '', '', '김밥', '', '', '', ''];
  const a = E.autoFill(start, pool, 3, { rng: seeded(7) }), b = E.autoFill(start, pool, 3, { rng: seeded(7) });
  assert.deepEqual(a, b); assert.equal(a[0], '라면'); assert.equal(a[4], '김밥'); assert.equal(E.isValidBoard(a, 3), true);
  assert.throws(() => E.autoFill([], words(8), 3), /모자라요/);
});

test('주제는 넷 이상, 주제마다 4글자 이하 낱말 40개 이상이고 겹치지 않는다', () => {
  assert.ok(themes.list.length >= 4);
  for (const t of themes.list) {
    const list = E.wordsFor(t.id, { themes });
    assert.equal(list.length, t.words.length, `${t.id} 겹침`);
    assert.ok(list.length >= 40, `${t.id} ${list.length}개`);
    assert.ok(list.every(w => Array.from(w).length <= 4), t.id);
  }
  assert.deepEqual(plain(E.wordsFor('food', { loadWords: () => ['가', ' 가', '나'] })), ['가', '나']);
  assert.deepEqual(plain(E.wordsFor('none')), []);
});

test('모두 준비하면 부르기로 넘어가고, 차례·내 판·불린 낱말을 확인한다', () => {
  let s = game();
  assert.equal(s.stage, 'build'); assert.equal(E.isValidState(s), true);
  assert.throws(() => E.setBoard(s, 'p1', words(8)));
  s = E.setBoard(s, 'p1', words(9)); assert.equal(s.stage, 'build'); assert.equal(E.isValidState(s), true);
  assert.throws(() => E.setBoard(s, 'p1', words(9)), /이미/);
  s = E.unready(s, 'p1'); assert.deepEqual(plain(s.boards.p1), []);
  s = ready(s, { p1: words(9), p2: words(9).reverse() });
  assert.equal(s.stage, 'play'); assert.throws(() => E.unready(s, 'p1'));
  assert.throws(() => E.call(s, 'p2', '낱말0'), /차례/);
  assert.throws(() => E.call(s, 'p1', '없는말'), /내 판/);
  s = E.call(s, 'p1', '낱말0');
  assert.deepEqual(plain(s.lastCall), { by: 'p1', word: '낱말0' }); assert.equal(s.turnPlayer, 1);
  assert.throws(() => E.call(s, 'p2', '낱말0'), /이미/);
  assert.equal(E.isValidState(s), true);
});

test('한 번 부를 때 둘이 함께 목표에 닿으면 공동 우승, 한 명이면 한 명', () => {
  // 두 판의 맨 윗줄이 같은 낱말이면 셋째 낱말에서 함께 1줄을 만듭니다.
  const p1 = words(9), p2 = [p1[0], p1[1], p1[2], '가', '나', '다', '라', '마', '바'];
  let s = ready(game(3, 1), { p1, p2 });
  s = E.call(E.call(E.call(s, 'p1', p1[0]), 'p2', p1[1]), 'p1', p1[2]);
  assert.equal(s.stage, 'result'); assert.deepEqual(plain(s.result.winners), ['p1', 'p2']);
  assert.equal(E.isValidState(s), true); assert.throws(() => E.call(s, 'p2', '가'));
  let t = ready(game(3, 1), { p1, p2: ['가', '나', '다', '라', '마', '바', '사', '아', '자'] });
  t = E.call(E.call(E.call(E.call(E.call(t, 'p1', p1[0]), 'p2', '가'), 'p1', p1[1]), 'p2', '라'), 'p1', p1[2]);
  assert.deepEqual(plain(t.result), { winners: ['p1'], lines: { p1: 1, p2: 0 } });
  assert.deepEqual(plain(E.summary(t)), { topic: 'food', winners: ['민서'], lastWord: p1[2], size: 3, target: 1 });
});

test('같은 씨앗이면 요정 선택이 같고, 보통 난이도는 한 칸 남은 줄을 고른다', () => {
  const board = words(25), called = [board[0], board[1], board[2], board[3]];
  const a = E.fairyPick(board, called, 'easy', { rng: seeded(3) }), b = E.fairyPick(board, called, 'easy', { rng: seeded(3) });
  assert.equal(a, b); assert.ok(!called.includes(a));
  // 첫 난수가 0.7보다 작은 씨앗이면 반드시 4번 칸(맨 윗줄의 남은 칸)
  let seed = 1; while (seeded(seed)() >= 0.7) seed++;
  assert.equal(E.fairyPick(board, called, 'normal', { rng: seeded(seed) }), board[4]);
  assert.throws(() => E.fairyPick(words(9), words(9), 'easy'));
});

test('무작위 300판(2~4명, 3×3·5×5)이 모두 끝나고 검사를 통과하며 64KB보다 작다', () => {
  const rng = seeded(42);
  for (let n = 0; n < 300; n++) {
    const size = n % 2 ? 5 : 3, count = 2 + (n % 3), target = 1 + Math.floor(rng() * size);
    let s = E.createGame(people(count), { size, target, themeId: 'animal' }, n);
    const pool = themes.list[1].words;
    s.players.forEach(p => { s = E.setBoard(s, p.id, E.autoFill([], pool, size, { rng })); });
    let guard = 0;
    while (s.stage === 'play') {
      const p = s.players[s.turnPlayer];
      s = E.call(s, p.id, E.fairyPick(s.boards[p.id], s.calledWords, n % 4 ? 'normal' : 'easy', { rng }));
      assert.ok(++guard <= size * size * count);
    }
    assert.equal(s.stage, 'result'); assert.ok(s.result.winners.length >= 1);
    assert.equal(E.isValidState(s), true, `판 ${n}`);
    assert.ok(new TextEncoder().encode(JSON.stringify(s)).length < 64 * 1024);
  }
});

test('다시 하기는 먼저 부르는 사람을 돌리고 판·준비·불린 목록을 비운다', () => {
  let s = ready(game(3, 1), { p1: words(9), p2: words(9) });
  s = E.call(E.call(E.call(s, 'p1', '낱말0'), 'p2', '낱말1'), 'p1', '낱말2');
  const r = E.rematch(s);
  assert.equal(r.stage, 'build'); assert.equal(r.firstPlayer, 1); assert.equal(r.turnPlayer, 1); assert.equal(r.round, 1);
  assert.deepEqual(plain(r.calledWords), []); assert.deepEqual(plain(r.boards), { p1: [], p2: [] });
  assert.equal(E.isValidState(r), true);
  const played = ready(r, { p1: words(9), p2: words(9) });
  assert.equal(played.turnPlayer, 1); assert.throws(() => E.call(played, 'p1', '낱말0'), /차례/);
});

test('고쳐진 상태(순서가 틀린 부르기·다른 결과·남는 자리)는 거절한다', () => {
  let s = ready(game(3, 2), { p1: words(9), p2: words(9) });
  s = E.call(s, 'p1', '낱말0');
  assert.equal(E.isValidState({ ...s, turnPlayer: 0 }), false);
  assert.equal(E.isValidState({ ...s, calledWords: ['낱말0', '낱말0'] }), false);
  assert.equal(E.isValidState({ ...s, result: { winners: ['p1'], lines: { p1: 2, p2: 2 } } }), false);
  assert.equal(E.isValidState({ ...s, boards: { ...s.boards, p3: [] } }), false);
  assert.equal(E.isValidState({ ...s, v: 2 }), false);
  assert.equal(E.isValidState({ ...s, lastCall: { by: 'p2', word: '낱말0' } }), false);
  assert.equal(E.isValidState({ ...game(), stage: 'play' }), false);
  assert.throws(() => E.createGame(people(1), { size: 3, themeId: 'food' }));
  assert.throws(() => E.createGame(people(2), { size: 3, target: 4, themeId: 'food' }));
  assert.equal(E.createGame(people(2), { size: 5, themeId: 'food' }).config.target, 3);
});
