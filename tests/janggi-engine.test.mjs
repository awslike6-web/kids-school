import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { root, read, lineCount } from './split-rules.mjs';

const require = createRequire(import.meta.url);
const E = require(path.join(root, 'kids/playground/family/janggi-engine.js'));

const PLAYERS = [
  { id: 'p1', name: '민수', avatar: { type: 'emoji', value: '🐯' }, assist: 'helper' },
  { id: 'p2', name: '민서', avatar: { type: 'emoji', value: '🐰' }, assist: 'tactic' }
];

const emptyBoard = () => '..'.repeat(90);
function put(board, placements) {
  const cells = board.match(/../g);
  for (const [x, y, piece] of placements) cells[E.sqOf(x, y)] = piece;
  return cells.join('');
}
function withBoard(base, board, extra = {}) {
  return {
    ...base,
    publicBoard: { ...base.publicBoard, board, inCheck: false, bigjang: false, ...extra }
  };
}

test('1. 4×4 차림 16종 모두 32기물·절대 x좌표(1,2,6,7)·초한 선공/후공·초기 점수 검증', () => {
  const xs = [1, 2, 6, 7];
  for (const cho of E.FORMATIONS) {
    for (const han of E.FORMATIONS) {
      const g = E.createGame(PLAYERS, { cho, han });
      const b = g.publicBoard.board;
      assert.equal(b.length, 180);
      assert.equal(g.players[0].side, 'cho');
      assert.equal(g.players[1].side, 'han');
      const count = b.match(/../g).filter(c => c !== '..').length;
      assert.equal(count, 32);
      for (let i = 0; i < 4; i++) {
        assert.equal(E.getPiece(b, E.sqOf(xs[i], 9)), 'c' + (cho[i] === 'M' ? 'H' : 'E'));
        assert.equal(E.getPiece(b, E.sqOf(xs[i], 0)), 'h' + (han[i] === 'M' ? 'H' : 'E'));
      }
      const sc = E.scoreBoard(b);
      assert.equal(sc.choX2, 144);
      assert.equal(sc.hanX2, 147);
      assert.equal(sc.choScore, 72);
      assert.equal(sc.hanScore, 73.5);
      assert.equal(sc.winnerSide, 'han');
    }
  }
  assert.throws(() => E.createGame(PLAYERS, { cho: 'XXXX', han: 'MSMS' }));
});

test('2. 포(C): 직선·궁 사선(귀↔귀만)·포 넘기/잡기 금지·궁 넘기 공격', () => {
  // 직선: 포 넘기 금지, 포 잡기 금지, 궁 넘기 가능
  const b1 = put(emptyBoard(), [
    [1, 5, 'cC'],
    [3, 5, 'hK'], // 다리 역할(궁 포함)
    [5, 5, 'hP'], // 잡을 수 있음
    [1, 3, 'hC'], // 포는 넘을 수 없음
    [1, 1, 'hP'],
    [1, 7, 'cP'], // 다리
    [1, 9, 'hC']  // 포 잡기 금지
  ]);
  const moves1 = E.pseudoMovesOf(b1, E.sqOf(1, 5));
  assert.ok(moves1.includes(E.sqOf(4, 5)));
  assert.ok(moves1.includes(E.sqOf(5, 5)));
  assert.ok(!moves1.includes(E.sqOf(2, 5))); // 넘기 전 칸 불가
  assert.ok(!moves1.includes(E.sqOf(1, 2))); // 포 뒤 칸 불가
  assert.ok(!moves1.includes(E.sqOf(1, 1)));
  assert.ok(moves1.includes(E.sqOf(1, 8)));  // 빈 칸 가능
  assert.ok(!moves1.includes(E.sqOf(1, 9))); // 포 잡기 금지

  // 궁 사선: 귀(3,0) -> 중앙(4,1) 다리 -> 반대편 귀(5,2)만 가능, 중앙에서 사선 불가
  const b2 = put(emptyBoard(), [
    [3, 0, 'cC'], [4, 1, 'cP'], [5, 2, 'hR']
  ]);
  assert.ok(E.pseudoMovesOf(b2, E.sqOf(3, 0)).includes(E.sqOf(5, 2)));
  const b3 = put(emptyBoard(), [[4, 1, 'cC'], [5, 2, 'hR']]);
  assert.ok(!E.pseudoMovesOf(b3, E.sqOf(4, 1)).includes(E.sqOf(5, 2)));
  // 궁 중앙이 포면 사선으로 못 넘음
  const b4 = put(emptyBoard(), [[3, 0, 'cC'], [4, 1, 'hC'], [5, 2, 'hR']]);
  assert.ok(!E.pseudoMovesOf(b4, E.sqOf(3, 0)).includes(E.sqOf(5, 2)));
  // 포가 궁을 넘어 반대편 공격(isAttacked) 공유
  const b5 = put(emptyBoard(), [[0, 0, 'cC'], [3, 0, 'cK'], [6, 0, 'hK']]);
  assert.equal(E.isAttacked(b5, E.sqOf(6, 0), 'cho'), true);
});

test('3. 궁·사 사선(변 가운데 대각선 없음) 및 차 사선 중앙 막힘 검증', () => {
  const bMid = put(emptyBoard(), [[4, 7, 'hK'], [4, 9, 'cK'], [4, 0, 'hG']]);
  assert.ok(!E.pseudoMovesOf(bMid, E.sqOf(4, 0)).includes(E.sqOf(3, 1)));
  assert.ok(!E.pseudoMovesOf(bMid, E.sqOf(4, 0)).includes(E.sqOf(5, 1)));
  assert.ok(E.pseudoMovesOf(bMid, E.sqOf(4, 0)).includes(E.sqOf(4, 1)));

  // 변 가운데 (3,8) 초 사: (4,7)로 사선 불가
  const bSide = put(emptyBoard(), [[3, 8, 'cG']]);
  assert.ok(!E.pseudoMovesOf(bSide, E.sqOf(3, 8)).includes(E.sqOf(4, 7)));
  assert.ok(!E.pseudoMovesOf(bSide, E.sqOf(3, 8)).includes(E.sqOf(4, 9)));

  // 차 사선: 중앙 비어 있으면 반대편 귀 도달, 막히면 불가
  const bRookOpen = put(emptyBoard(), [[3, 0, 'cR']]);
  assert.ok(E.pseudoMovesOf(bRookOpen, E.sqOf(3, 0)).includes(E.sqOf(5, 2)));
  const bRookBlock = put(emptyBoard(), [[3, 0, 'cR'], [4, 1, 'cP']]);
  assert.ok(!E.pseudoMovesOf(bRookBlock, E.sqOf(3, 0)).includes(E.sqOf(5, 2)));
  assert.ok(!E.pseudoMovesOf(bRookBlock, E.sqOf(3, 0)).includes(E.sqOf(4, 1)));
});

test('4. 마(1멱)·상(2멱)·졸/병(상대 궁 앞 대각선만, 후퇴 불가) 검증', () => {
  const bH = put(emptyBoard(), [[4, 5, 'cH'], [4, 4, 'cP']]);
  const hMoves = E.pseudoMovesOf(bH, E.sqOf(4, 5));
  assert.ok(!hMoves.includes(E.sqOf(3, 3)));
  assert.ok(!hMoves.includes(E.sqOf(5, 3)));
  assert.ok(hMoves.includes(E.sqOf(6, 4)));

  const bE1 = put(emptyBoard(), [[4, 5, 'cE'], [4, 4, 'cP']]);
  assert.ok(!E.pseudoMovesOf(bE1, E.sqOf(4, 5)).includes(E.sqOf(2, 2)));
  const bE2 = put(emptyBoard(), [[4, 5, 'cE'], [3, 3, 'cP']]);
  assert.ok(!E.pseudoMovesOf(bE2, E.sqOf(4, 5)).includes(E.sqOf(2, 2)));
  const bE3 = put(emptyBoard(), [[4, 5, 'cE']]);
  assert.ok(E.pseudoMovesOf(bE3, E.sqOf(4, 5)).includes(E.sqOf(2, 2)));

  // 초 졸: 한 궁 귀(3,2)에서 앞 대각선(4,1) 가능, 후퇴 불가
  const bP1 = put(emptyBoard(), [[3, 2, 'cP']]);
  const pMoves1 = E.pseudoMovesOf(bP1, E.sqOf(3, 2));
  assert.ok(pMoves1.includes(E.sqOf(4, 1)));
  assert.ok(!pMoves1.includes(E.sqOf(3, 3)));
  // 초 졸: 한 궁 중앙(4,1)에서 (3,0),(5,0) 가능, (3,2),(5,2) 불가
  const bP2 = put(emptyBoard(), [[4, 1, 'cP']]);
  const pMoves2 = E.pseudoMovesOf(bP2, E.sqOf(4, 1));
  assert.ok(pMoves2.includes(E.sqOf(3, 0)));
  assert.ok(pMoves2.includes(E.sqOf(5, 0)));
  assert.ok(!pMoves2.includes(E.sqOf(3, 2)));
  assert.ok(!pMoves2.includes(E.sqOf(5, 2)));
  // 초 졸: 자기 궁 귀(3,9)에서는 대각선 불가
  const bP3 = put(emptyBoard(), [[3, 9, 'cP']]);
  assert.ok(!E.pseudoMovesOf(bP3, E.sqOf(3, 9)).includes(E.sqOf(4, 8)));
});

test('5. 핀(고정 기물)·장군 중 패스 금지 검증', () => {
  const base = E.createGame(PLAYERS);
  const pinnedBoard = put(emptyBoard(), [
    [4, 8, 'cK'],
    [4, 5, 'cP'], // 차에 의해 핀
    [4, 1, 'hR'],
    [0, 1, 'hK']
  ]);
  const stPinned = withBoard(base, pinnedBoard);
  const pMoves = E.legalMoves(stPinned, E.sqOf(4, 5));
  assert.ok(pMoves.every(m => E.xOf(m.to) === 4));

  const checkBoard = put(emptyBoard(), [
    [4, 8, 'cK'],
    [4, 1, 'hR'],
    [0, 1, 'hK']
  ]);
  const stCheck = withBoard(base, checkBoard, { inCheck: true });
  assert.equal(E.canPass(stCheck), false);
  assert.equal(E.pass(stCheck), stCheck);
});

test('6. 외통수(checkmate) 즉시 승리 판정', () => {
  const base = E.createGame(PLAYERS);
  // 초 차(3,5)가 (3,0)으로 올라가면 (3,9) 차가 방어하고 (0,1) 차가 1행을 막아 한 궁(4,0) 외통수
  const board = put(emptyBoard(), [
    [4, 8, 'cK'],
    [4, 0, 'hK'],
    [0, 1, 'cR'],
    [3, 9, 'cR'],
    [3, 5, 'cR']
  ]);
  const st = withBoard(base, board);
  const next = E.move(st, E.sqOf(3, 5), E.sqOf(3, 0));
  assert.equal(next.publicBoard.inCheck, true);
  assert.deepEqual(next.result, { type: 'checkmate', winner: 'p1' });
});

test('7. 빅장은 장군 아님·미해소 이동/패스 시 ×2 점수 승부 판정', () => {
  const base = E.createGame(PLAYERS);
  const board = put(emptyBoard(), [
    [4, 8, 'cK'],
    [4, 1, 'hK'],
    [0, 9, 'cR'] // 초 차 13점 → 초 13 vs 한 1.5
  ]);
  assert.equal(E.isFacingKings(board), true);
  assert.equal(E.isInCheck(board, 'cho'), false);
  assert.equal(E.isInCheck(board, 'han'), false);

  const st = withBoard(base, board, { bigjang: true });
  // 빅장 상태에서 다른 기물 이동(미해소) → 즉시 bigjang 점수승
  const afterMove = E.move(st, E.sqOf(0, 9), E.sqOf(0, 8));
  assert.equal(afterMove.result?.type, 'bigjang');
  assert.equal(afterMove.result?.winner, 'p1');
  assert.equal(afterMove.result?.choScore, 13);
  assert.equal(afterMove.result?.hanScore, 1.5);

  // 빅장 상태에서 패스(미해소) → 즉시 bigjang 점수승
  const afterPass = E.pass(st);
  assert.equal(afterPass.result?.type, 'bigjang');
  assert.equal(afterPass.result?.winner, 'p1');
});

test('8. 2연속 패스 점수 판정 및 200수 상한 종료 검증', () => {
  let g = E.createGame(PLAYERS);
  g = E.pass(g);
  assert.equal(g.result, null);
  g = E.pass(g);
  assert.deepEqual(g.result, { type: 'passes', winner: 'p2', choScore: 72, hanScore: 73.5 });

  let g200 = E.createGame(PLAYERS);
  for (let i = 0; i < E.MAX_MOVES - 1; i++) {
    const turn = i % 2;
    const from = turn === 0 ? (i % 4 < 2 ? E.sqOf(0, 9) : E.sqOf(0, 8)) : (i % 4 < 2 ? E.sqOf(0, 0) : E.sqOf(0, 1));
    const to = turn === 0 ? (i % 4 < 2 ? E.sqOf(0, 8) : E.sqOf(0, 9)) : (i % 4 < 2 ? E.sqOf(0, 1) : E.sqOf(0, 0));
    const next = E.move(g200, from, to);
    assert.notEqual(next, g200, `step ${i}`);
    g200 = next;
  }
  assert.equal(g200.publicBoard.moves.length, 199);
  assert.equal(g200.result, null);
  const last = E.pass(g200);
  assert.equal(last.publicBoard.moves.length, 200);
  assert.equal(last.result?.type, 'moveLimit');
  assert.equal(last.result?.winner, 'p2');
});

test('9. 무르기 리플레이·기권·리매치·isValidSaved 변조 방어', () => {
  let g = E.createGame(PLAYERS, { cho: 'SMMS', han: 'MSSM' });
  assert.equal(E.isValidSaved(g), true);

  g = E.move(g, E.sqOf(4, 6), E.sqOf(4, 5)); // 초 졸 전진
  assert.equal(E.isValidSaved(g), true);
  assert.deepEqual(E.lastMoveOf(g), { from: E.sqOf(4, 6), to: E.sqOf(4, 5) });

  const undone = E.undo(g);
  assert.equal(undone.publicBoard.moves.length, 0);
  assert.equal(undone.stateVersion, g.stateVersion + 1);
  assert.equal(undone.publicBoard.undoLeft.p1, 1);
  assert.equal(E.isValidSaved(undone), true);

  // 변조 방어
  const badBoard = structuredClone(g);
  badBoard.publicBoard.board = emptyBoard();
  assert.equal(E.isValidSaved(badBoard), false);

  const badMoves = structuredClone(g);
  badMoves.publicBoard.moves.push(E.PASS);
  assert.equal(E.isValidSaved(badMoves), false);

  const badFormation = structuredClone(g);
  badFormation.publicBoard.formations.cho = 'XXXX';
  assert.equal(E.isValidSaved(badFormation), false);

  const resigned = E.resign(g, 'p1');
  assert.deepEqual(resigned.result, { type: 'resign', winner: 'p2', loser: 'p1' });
  assert.equal(E.isValidSaved(resigned), true);
  // 종료 후 추가 수 거부
  assert.equal(E.move(resigned, E.sqOf(4, 3), E.sqOf(4, 4)), resigned);

  // 리매치: 초·한 교대, 차림 유지
  const rm = E.rematch(resigned);
  assert.equal(rm.players[0].id, 'p2');
  assert.equal(rm.players[0].side, 'cho');
  assert.equal(rm.players[1].id, 'p1');
  assert.equal(rm.players[1].side, 'han');
  assert.deepEqual(rm.publicBoard.formations, { cho: 'SMMS', han: 'MSSM' });
  assert.equal(E.isValidSaved(rm), true);
});

test('10. 리소스 계약: 크기 제한·금지 API·놀이터 및 로비 등록', () => {
  const limits = [
    ['kids/playground/family/janggi-engine.js', 520],
    ['kids/playground/family/janggi-ui.js', 580],
    ['kids/playground/family/janggi.html', 140],
    ['kids/playground/family/janggi.css', 320]
  ];
  for (const [rel, max] of limits) {
    const src = read(rel);
    assert.ok(lineCount(src) <= max, `${rel}: ${lineCount(src)} > ${max}`);
    assert.doesNotMatch(src, /\binnerHTML\b/, `${rel}: innerHTML 금지`);
    assert.doesNotMatch(src, /speechSynthesis/, `${rel}: speechSynthesis 금지`);
    assert.doesNotMatch(src, /Math\.random/, `${rel}: Math.random 금지`);
    assert.doesNotMatch(src, /http-equiv=["']Content-Security-Policy["']/i, `${rel}: CSP 메타 금지`);
  }
  const pgHtml = read('kids/playground/index.html');
  assert.match(pgHtml, /href="family\/janggi\.html"/);
  const lobbyCfg = read('kids/js/lobby_config.js');
  assert.equal((lobbyCfg.match(/kids\/playground\/family\/janggi\.html/g) || []).length, 2);
  assert.ok(fs.existsSync(path.join(root, 'docs/family_janggi_spec.md')));
});
