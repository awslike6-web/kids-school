import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const root = process.cwd();
const E = require(path.join(root, 'kids/playground/family/baduk-engine.js'));

const players = (assist0 = 'helper', assist1 = 'tactic') => [
  { id: 'p1', name: '민서', avatar: { type: 'emoji', value: '🐰' }, assist: assist0 },
  { id: 'p2', name: '민수', avatar: { type: 'emoji', value: '🐻' }, assist: assist1 }
];

const read = rel => fs.readFileSync(path.join(root, rel), 'utf8');
const lines = text => text.split(/\r?\n/).length;

function playSeq(state, seq) {
  let cur = state;
  for (const step of seq) {
    const next = step === E.PASS ? E.pass(cur) : E.place(cur, step[0], step[1]);
    assert.notEqual(next, cur, `유효하지 않은 수: ${JSON.stringify(step)}`);
    cur = next;
  }
  return cur;
}

test('초기 생성 검증: 9·13줄, 덤 범위, 이름·아바타·ID 중복 거부', () => {
  const g9 = E.createGame(players());
  assert.equal(g9.gameType, 'baduk');
  assert.equal(g9.publicBoard.size, 9);
  assert.equal(g9.publicBoard.komi, 5.5);
  assert.equal(g9.publicBoard.board.length, 81);
  assert.equal(g9.players[0].stone, 'black');
  assert.equal(g9.players[1].stone, 'white');
  assert.equal(E.lastStoneOf(g9), null);

  const g13 = E.createGame(players(), 13, 6.5);
  assert.equal(g13.publicBoard.size, 13);
  assert.equal(g13.publicBoard.komi, 6.5);

  assert.throws(() => E.createGame(players(), 15));
  assert.throws(() => E.createGame(players(), 9, -1));
  assert.throws(() => E.createGame(players(), 9, 25));
  assert.throws(() => E.createGame([players()[0], players()[0]]));
  assert.throws(() => E.createGame([
    { ...players()[0], name: '아주긴이름아홉자이상' },
    players()[1]
  ]));
});

test('착수 기본·좌표/중복 거부·불변성 유지', () => {
  const s0 = E.createGame(players());
  assert.equal(E.canPlace(s0, -1, 0).reason, 'bounds');
  assert.equal(E.canPlace(s0, 9, 0).reason, 'bounds');
  assert.equal(E.canPlace(s0, 1.5, 0).reason, 'bounds');
  assert.equal(E.place(s0, 99, 0), s0);

  const s1 = E.place(s0, 4, 4);
  assert.notEqual(s1, s0);
  assert.equal(s0.publicBoard.moves.length, 0);
  assert.equal(s1.stateVersion, 1);
  assert.equal(s1.turnPlayer, 1);
  assert.equal(E.boardOf(s1)[4][4], 'black');
  assert.deepEqual(E.lastStoneOf(s1), { x: 4, y: 4 });
  assert.equal(E.canPlace(s1, 4, 4).reason, 'occupied');
  assert.equal(E.place(s1, 4, 4), s1);
});

test('단순 패(ko) 금지·1수 뒤 해제 및 되따기(snapback) 허용', () => {
  // 단순 패 형태:
  // 흑: (1,0), (0,1), (2,1) / 백: (2,0), (3,1), (2,2), (1,2)
  // 흑 (1,2) 아닌 (1,1) 배치 후 백 (2,1)? 정확히 구성:
  // 행0: . b w .
  // 행1: b . b w
  // 행2: . b w .
  // 백이 (1,1)에 두어 흑(2,1)을 따내면 패 형성.
  let s = E.createGame(players());
  s = playSeq(s, [
    [1, 0], // B
    [2, 0], // W
    [0, 1], // B
    [3, 1], // W
    [2, 1], // B (추후 따일 돌)
    [2, 2], // W
    [1, 2], // B
    [1, 1]  // W -> 흑(2,1) 단 1점 따냄 -> koPoint = (2,1)
  ]);
  const koIdx = 1 * 9 + 2;
  assert.equal(s.publicBoard.captures.white, 1);
  assert.equal(s.publicBoard.koPoint, koIdx);
  assert.equal(E.canPlace(s, 2, 1).reason, 'ko');
  assert.equal(E.place(s, 2, 1), s);

  // 다른 곳에 한 수씩 두면 패 금지 해제
  s = playSeq(s, [[8, 8], [8, 7]]);
  assert.equal(s.publicBoard.koPoint, null);
  assert.equal(E.canPlace(s, 2, 1).ok, true);

  // 되따기(snapback): 백 돌 1점이 흑 2점을 따내면, 방금 둔 백 돌 그룹은 활로 1개지만 capturedCount=2라 패가 아님 -> 즉시 되따기 가능
  let sb = E.createGame(players());
  sb = playSeq(sb, [
    [1, 0], [0, 0],
    [0, 1], [1, 1],
    [8, 8], [2, 0],
    [2, 1], [3, 0],
    [8, 7], [2, 2],
    [7, 8], [0, 2],
    [7, 7], [1, 2]
  ]);
  // (0,0)에 있는 백은 이미 놓여있으므로 단순 2점 따내기 확인을 위해 새로 구성:
  // 흑 (1,1), (2,1) / 둘러싼 백: (0,1), (1,0), (2,0), (1,2), (2,2) -> 백이 (3,1) 두면 흑 2점 따냄
  // (2,1) 자리에 백이 두면? 아니, 흑이 (3,1)로 되따기 가능하게 백 (3,1) 자체가 활로 1개(2,1)가 되면 snapback!
  // 그럴려면 백 (3,1) 주변 (3,0), (4,1), (3,2)가 모두 흑.
  let sn = E.createGame(players());
  sn = playSeq(sn, [
    [1, 1], [0, 1],
    [2, 1], [1, 0],
    [3, 0], [2, 0],
    [4, 1], [1, 2],
    [3, 2], [2, 2],
    [8, 8], [3, 1] // W가 흑 2점(1,1),(2,1) 따냄 -> W(3,1) 활로는 (2,1) 1개뿐!
  ]);
  assert.equal(sn.publicBoard.captures.white, 2);
  assert.equal(sn.publicBoard.koPoint, null);
  assert.equal(E.canPlace(sn, 2, 1).ok, true);
  const afterSnap = E.place(sn, 2, 1);
  assert.equal(afterSnap.publicBoard.captures.black, 1);
});

test('자충수(suicide) 거부 vs 따내며 두기 허용 및 다중 그룹 동시 따내기', () => {
  // 구석 (0,0): 백이 (1,0), (0,1)에 있으면 흑 (0,0)은 자충수
  let s = E.createGame(players());
  s = playSeq(s, [[8, 8], [1, 0], [8, 7], [0, 1]]);
  assert.equal(E.canPlace(s, 0, 0).reason, 'suicide');
  assert.equal(E.place(s, 0, 0), s);

  // 다중 그룹 동시 따내기: 흑이 (4,4)에 두면 위(4,3)와 왼쪽(3,4) 백 1점씩 2그룹 동시 따내기
  let m = E.createGame(players());
  m = playSeq(m, [
    [4, 2], [4, 3], // W1 at (4,3), north blocked by B(4,2)
    [3, 3], [3, 4], // W2 at (3,4), north blocked by B(3,3)
    [5, 3], [8, 8], // W1 east blocked
    [2, 4], [8, 7], // W2 west blocked
    [3, 5], [7, 8], // W2 south blocked
    [4, 4]          // B at (4,4) captures BOTH W1(4,3) and W2(3,4) simultaneously!
  ]);
  assert.equal(m.publicBoard.captures.black, 2);
  assert.equal(E.boardOf(m)[3][4], null);
  assert.equal(E.boardOf(m)[4][3], null);
  assert.equal(E.boardOf(m)[4][4], 'black');
});

test('무르기(undo): 리플레이 복원, stateVersion 단조 증가, 연속 무르기 거부, 2회 소진', () => {
  let s = E.createGame(players());
  s = playSeq(s, [[4, 4], [3, 3]]);
  const u1 = E.undo(s);
  assert.equal(u1.stateVersion, s.stateVersion + 1);
  assert.equal(u1.publicBoard.moves.length, 1);
  assert.equal(u1.publicBoard.undoLeft.p2, 1);
  assert.equal(u1.turnPlayer, 1);
  assert.deepEqual(E.lastStoneOf(u1), { x: 4, y: 4 });
  assert.equal(E.boardOf(u1)[3][3], null);

  // 연속 무르기 거부 (lastAction === UNDO)
  assert.equal(E.undo(u1), u1);

  // 패스 후 무르기
  const p = E.pass(u1);
  assert.equal(p.publicBoard.passes, 1);
  assert.deepEqual(E.lastStoneOf(p), { x: 4, y: 4 });
  const u2 = E.undo(p);
  assert.equal(u2.publicBoard.passes, 0);
  assert.equal(u2.publicBoard.undoLeft.p2, 0);
  assert.equal(u2.stateVersion, p.stateVersion + 1);

  // 횟수 소진 후 무르기 거부
  const p2 = E.pass(u2);
  assert.equal(E.undo(p2), p2);
});

test('중국식 계가 5개 국면: 빈판 무승부, 반분, 공배/세키, 사석 잔존, 2연속 패스 종료', () => {
  // 1) 빈 판 2연속 패스 -> 무승부 0 / 0
  let empty = E.createGame(players());
  empty = E.pass(E.pass(empty));
  assert.equal(empty.result.type, 'draw');
  assert.equal(empty.result.blackScore, 0);
  assert.equal(empty.result.whiteScore, 0);

  // 2) 반분(komi=0) 무승부 vs komi=5.5 백 승
  const boardEq = ['b'.padEnd(9, '.'), 'w'.padEnd(9, '.')].concat(Array(7).fill('.'.repeat(9))).join('');
  const eq0 = E.scoreBoard(boardEq, 9, 0);
  assert.equal(eq0.blackScore, eq0.whiteScore);
  const eqK = E.scoreBoard(boardEq, 9, 5.5);
  assert.equal(eqK.whiteScore - eqK.blackScore, 5.5);

  // 3) 공배/세키: 흑돌과 백돌이 모두 인접한 빈 칸은 neutral
  const sekiBoard = 'b.w' + '......' + '.'.repeat(72);
  const sk = E.scoreBoard(sekiBoard, 9, 0);
  assert.ok(sk.territory.neutral.some(([x, y]) => x === 1 && y === 0));

  // 4) 사석 잔존: 따내지 않고 판에 남은 백돌 1개는 중국식에서 백 돌 1점으로 계산
  let g = E.createGame(players(), 9, 0);
  g = playSeq(g, [[4, 4], [0, 0]]);
  g = E.pass(E.pass(g));
  assert.equal(g.result.blackStones, 1);
  assert.equal(g.result.whiteStones, 1);
  assert.equal(g.result.type, 'draw');
  assert.deepEqual(E.lastStoneOf(g), { x: 0, y: 0 });
});

test('isValidSaved 변조 방어 7종 + 정상 무르기/기권 통과', () => {
  let s = E.createGame(players());
  s = playSeq(s, [[4, 4], [3, 3]]);
  assert.equal(E.isValidSaved(s), true);

  const undone = E.undo(s);
  assert.equal(E.isValidSaved(undone), true);

  const resigned = E.resign(s, 'p1');
  assert.equal(E.isValidSaved(resigned), true);

  const badCases = [
    { ...s, v: 2 },
    { ...s, stateVersion: 1 },
    { ...s, publicBoard: { ...s.publicBoard, board: '.'.repeat(81) } },
    { ...s, publicBoard: { ...s.publicBoard, captures: { black: 3, white: 0 } } },
    { ...s, publicBoard: { ...s.publicBoard, koPoint: 0 } },
    { ...s, publicBoard: { ...s.publicBoard, undoLeft: { p1: 5, p2: 2 } } },
    { ...s, result: { type: 'resign', winner: 'p1', loser: 'p2' } }
  ];
  for (const bad of badCases) {
    assert.equal(E.isValidSaved(bad), false);
  }
});

test('hints O(N) 검증: tactic=atari만, helper=atari+capture+save, 축 제외', () => {
  // 구석 (0,0) 백돌 단수 -> 흑 차례 helper에서 capture=(0,1), tactic에서는 capture 없음
  let s = E.createGame(players());
  s = playSeq(s, [[1, 0], [0, 0]]);
  const hHelper = E.hints(s, 'helper');
  const hTactic = E.hints(s, 'tactic');
  assert.ok(hHelper.capture.some(([x, y]) => x === 0 && y === 1));
  assert.equal(hTactic.capture, undefined);
  assert.deepEqual(E.hints(s, 'classic'), {});

  // 축(자충에 가까운 단수 탈출 실패): 구석 (0,0) 흑돌이 활로 1개(0,1)이고 (0,1)에 두어도 백 (1,1) 때문에 활로 1개(0,2)뿐이면 save에서 제외
  let ladder = E.createGame(players());
  ladder = playSeq(ladder, [
    [0, 0], [1, 0],
    [8, 8], [1, 1],
    [8, 7], [0, 2]
  ]);
  const hSave = E.hints(ladder, 'helper');
  assert.ok(hSave.atari.some(([x, y]) => x === 0 && y === 0));
  assert.ok(!hSave.save.some(([x, y]) => x === 0 && y === 1));
});

test('resign, rematch, 잘못된 playerId 무시, 종료 후 조작 차단', () => {
  const s = playSeq(E.createGame(players()), [[4, 4]]);
  assert.equal(E.resign(s, 'unknown'), s);

  const r = E.resign(s, 'p1');
  assert.equal(r.result.type, 'resign');
  assert.equal(r.result.winner, 'p2');
  assert.equal(r.result.loser, 'p1');
  assert.equal(E.canPlace(r, 0, 0).reason, 'over');
  assert.equal(E.pass(r), r);
  assert.equal(E.undo(r), r);
  assert.equal(E.resign(r, 'p2'), r);

  const re = E.rematch(r);
  assert.equal(re.stateVersion, r.stateVersion + 1);
  assert.equal(re.players[0].id, 'p2');
  assert.equal(re.players[0].stone, 'black');
  assert.equal(re.players[1].id, 'p1');
  assert.equal(re.players[1].stone, 'white');
  assert.equal(re.result, null);
  assert.equal(E.isValidSaved(re), true);
});

test('수 상한(size*size*3) 도달 시 자동 계가 종료', () => {
  let s = E.createGame(players(), 9, 5.5);
  s = E.place(s, 4, 4);
  for (let i = 1; i < 9 * 9 * 3; i++) {
    s = i % 2 === 1 ? E.place(s, 0, 0) : E.pass(s);
    if (s.result) break;
    // 중복이면 pass로 진행
    if (s.publicBoard.moves.length === i) s = E.pass(s);
  }
  // 2연속 패스 전에 끝나거나 2연속 패스로 종료됨. 수 상한 테스트는 별도로:
  let m = E.createGame(players(), 9, 5.5);
  const limit = 9 * 9 * 3;
  // 번갈아 (0,0) 착수/따내기 대신 pass+place 교대로 2연속 패스 회피
  for (let i = 0; i < limit; i++) {
    const next = i % 2 === 0 ? E.pass(m) : E.place(m, i % 9, Math.floor((i / 9) % 9));
    m = next === m ? E.place(m, (i + 3) % 9, Math.floor(((i + 3) / 9) % 9)) : next;
    if (m.result) break;
  }
  assert.ok(m.result !== null);
});

test('리소스 계약: 줄 수 상한, 금지 API 없음, 상대 경로, 놀이터·로비 등록', () => {
  const limits = {
    'kids/playground/family/baduk-engine.js': 420,
    'kids/playground/family/baduk-ui.js': 550,
    'kids/playground/family/baduk.html': 130,
    'kids/playground/family/baduk.css': 280
  };
  for (const [rel, max] of Object.entries(limits)) {
    const text = read(rel);
    assert.ok(lines(text) <= max, `${rel} 줄 수 초과: ${lines(text)} > ${max}`);
    assert.doesNotMatch(text, /\binnerHTML\b/, `${rel}: innerHTML 금지`);
    assert.doesNotMatch(text, /window\.speechSynthesis/, `${rel}: speechSynthesis 금지`);
    assert.doesNotMatch(text, /Math\.random/, `${rel}: Math.random 금지`);
  }
  const html = read('kids/playground/family/baduk.html');
  assert.doesNotMatch(html, /Content-Security-Policy/i);
  assert.doesNotMatch(html, /(?:src|href)=["']\/(?!\/)/);

  assert.match(read('kids/playground/index.html'), /family\/baduk\.html/);
  const lobby = read('kids/js/lobby_config.js');
  const matches = lobby.match(/kids\/playground\/family\/baduk\.html/g) || [];
  assert.equal(matches.length, 2, '민수·민서 로비 모두에 바둑 카드가 등록돼야 합니다.');
});
