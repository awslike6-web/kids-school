import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const E = require('../kids/playground/family/chess-engine.js');
const ROOT = path.resolve(import.meta.dirname, '..');

const PLAYERS = [
  { id: 'p1', name: '민서', avatar: { type: 'emoji', value: '🐰' }, assist: 'helper' },
  { id: 'p2', name: '민수', avatar: { type: 'emoji', value: '🐻' }, assist: 'tactic' }
];

function play(state, ucis) {
  let cur = state;
  for (const uci of ucis) {
    const next = E.moveUci(cur, uci);
    assert.notEqual(next, cur, `불법 수로 거부됨: ${uci}`);
    cur = next;
  }
  return cur;
}

test('1. Perft: 시작 국면 depth 1~3', () => {
  const s = E.createGame(PLAYERS);
  assert.equal(E.perft(s, 1), 20);
  assert.equal(E.perft(s, 2), 400);
  assert.equal(E.perft(s, 3), 8902);
});

test('2. Perft: Kiwipete depth 1~2 & Position 3 depth 1~3', () => {
  const kiwipete = E.fromFen('r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1', PLAYERS);
  assert.equal(E.perft(kiwipete, 1), 48);
  assert.equal(E.perft(kiwipete, 2), 2039);

  const pos3 = E.fromFen('8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1', PLAYERS);
  assert.equal(E.perft(pos3, 1), 14);
  assert.equal(E.perft(pos3, 2), 191);
  assert.equal(E.perft(pos3, 3), 2812);
});

test('3. 종국 판정: 바보의 메이트(checkmate)와 스테일메이트(stalemate)', () => {
  const s = play(E.createGame(PLAYERS), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  assert.deepEqual(s.result, { type: 'checkmate', winner: 'p2' });
  assert.equal(s.publicBoard.inCheck, 'white');
  assert.equal(E.legalMoves(s).length, 0);

  const stale = E.fromFen('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1', PLAYERS);
  assert.equal(E.legalMoves(stale).length, 0);
  const preStale = E.fromFen('7k/5Q2/5K2/8/8/8/8/8 w - - 0 1', PLAYERS);
  const afterStale = E.moveUci(preStale, 'f6g6');
  assert.deepEqual(afterStale.result, { type: 'stalemate' });
});

test('4. 종국 우선순위: 100반수째 체크메이트는 50수 무승부보다 우선', () => {
  const s = E.fromFen('6k1/5Q2/6K1/8/8/8/8/8 w - - 99 50', PLAYERS);
  const next = E.moveUci(s, 'f7g7');
  assert.deepEqual(next.result, { type: 'checkmate', winner: 'p1' });
});

test('5. 캐슬링: 킹/퀸사이드 합법, 체크·통과칸 공격 거부, b1 공격 허용, h8 룩 프로모션 잡기 시 권한 소멸', () => {
  const s = E.fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', PLAYERS);
  const kingMoves = E.legalMoves(s, E.uciToSq('e1')).map(m => E.sqToUci(m.to));
  assert.ok(kingMoves.includes('g1'));
  assert.ok(kingMoves.includes('c1'));

  // 체크 중 캐슬링 거부
  const inCheck = E.fromFen('r3k2r/8/8/8/8/8/4r3/R3K2R w KQkq - 0 1', PLAYERS);
  assert.equal(E.moveUci(inCheck, 'e1g1'), inCheck);
  assert.equal(E.moveUci(inCheck, 'e1c1'), inCheck);

  // 통과칸(f1/d1) 공격 거부
  const passAtk = E.fromFen('r3k2r/8/8/8/8/8/5r2/R3K2R w KQkq - 0 1', PLAYERS);
  assert.equal(E.moveUci(passAtk, 'e1g1'), passAtk);

  // b1(57) 공격은 허용(비어 있기만 하면 퀸사이드 캐슬링 합법)
  const b1Atk = E.fromFen('1r2k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1', PLAYERS);
  const b1Castled = E.moveUci(b1Atk, 'e1c1');
  assert.notEqual(b1Castled, b1Atk);
  assert.equal(b1Castled.publicBoard.board[E.uciToSq('c1')], 'K');
  assert.equal(b1Castled.publicBoard.board[E.uciToSq('d1')], 'R');

  // h8 룩을 폰 프로모션으로 잡으면 흑 'k' 권한 즉시 소멸
  const promoCap = E.fromFen('4k2r/6P1/8/8/8/8/8/4K3 w k - 0 1', PLAYERS);
  const afterCap = E.moveUci(promoCap, 'g7h8q');
  assert.equal(afterCap.publicBoard.castling, '');
});

test('6. 앙파상: 정상 잡기, 한 수 뒤 소멸, 가로 핀 앙파상 거부', () => {
  const s = play(E.createGame(PLAYERS), ['e2e4', 'a7a6', 'e4e5', 'd7d5']);
  assert.equal(s.publicBoard.epSq, E.uciToSq('d6'));
  const epDone = E.moveUci(s, 'e5d6');
  assert.notEqual(epDone, s);
  assert.equal(epDone.publicBoard.board[E.uciToSq('d5')], '.');
  assert.equal(epDone.publicBoard.board[E.uciToSq('d6')], 'P');

  // 한 수 지나면 앙파상 소멸
  const skipped = play(s, ['a2a3', 'h7h6']);
  assert.equal(skipped.publicBoard.epSq, null);
  assert.equal(E.moveUci(skipped, 'e5d6'), skipped);

  // 가로 핀 앙파상 거부 (4행/5행에 룩-백폰-흑폰-백킹 배치)
  const pinned = E.fromFen('4k3/8/8/r2pP2K/8/8/8/8 w - d6 0 1', PLAYERS);
  assert.equal(E.moveUci(pinned, 'e5d6'), pinned);
});

test('7. 무승부: 3회 반복(합법 앙파상 없는 epSq 차이 무시), 기물 부족, 50수 규칙', () => {
  // 나이트 왕복 3회 반복
  const rep = play(E.createGame(PLAYERS), [
    'g1f3', 'g8f6', 'f3g1', 'f6g8',
    'g1f3', 'g8f6', 'f3g1', 'f6g8'
  ]);
  assert.deepEqual(rep.result, { type: 'threefold' });

  // 합법 앙파상 수가 없는 epSq는 positionKey에서 '-'로 무시됨
  const k1 = E.positionKey('4k3/8/8/3p4/8/8/8/4K3 w - d6 0 1'.split(' ')[0].replace(/8/g, '........').replace(/\//g, '').replace(/4/g, '....').replace(/3/g, '...'), 'white', '', E.uciToSq('d6'));
  const k2 = E.positionKey('4k3/8/8/3p4/8/8/8/4K3 w - - 0 1'.split(' ')[0].replace(/8/g, '........').replace(/\//g, '').replace(/4/g, '....').replace(/3/g, '...'), 'white', '', null);
  assert.equal(k1, k2);

  // 기물 부족: K+B vs K+B 같은 색(f1·d3 밝은 칸) 무승부, 다른 색(f1·c3) 진행, K+N vs K+N 진행
  const sameColorB = E.fromFen('4k3/8/8/8/8/3b4/8/4KB2 w - - 0 1', PLAYERS);
  const diffColorB = E.fromFen('4k3/8/8/8/8/2b5/8/4KB2 w - - 0 1', PLAYERS);
  const twoKnights = E.fromFen('4k3/8/8/8/8/3n4/8/4KN2 w - - 0 1', PLAYERS);
  assert.equal(E.isInsufficientMaterial(sameColorB.publicBoard.board), true);
  assert.equal(E.isInsufficientMaterial(diffColorB.publicBoard.board), false);
  assert.equal(E.isInsufficientMaterial(twoKnights.publicBoard.board), false);

  // 50수 규칙
  const fifty = E.fromFen('4k3/8/8/8/8/8/4R3/4K3 w - - 99 50', PLAYERS);
  assert.deepEqual(E.moveUci(fifty, 'e2d2').result, { type: 'fiftyMove' });
});

test('8. 프로모션 4종 + 접미사 누락/남용 거부', () => {
  const base = E.fromFen('4k3/P7/8/8/8/8/8/4K3 w - - 0 1', PLAYERS);
  for (const pr of ['q', 'r', 'b', 'n']) {
    const next = E.moveUci(base, `a7a8${pr}`);
    assert.equal(next.publicBoard.board[E.uciToSq('a8')], pr.toUpperCase());
  }
  assert.equal(E.moveUci(base, 'a7a8'), base);
  assert.equal(E.move(base, E.uciToSq('a7'), E.uciToSq('a8')), base);

  // 비승진 이동에 프로모션 접미사 남용 거부
  const normal = E.createGame(PLAYERS);
  assert.equal(E.moveUci(normal, 'e2e4q'), normal);
});

test('9. undo 리플레이 일치, resign, rematch 백·흑 교대', () => {
  const s1 = play(E.createGame(PLAYERS), ['e2e4', 'e7e5', 'g1f3']);
  assert.equal(s1.stateVersion, 3);
  const u1 = E.undo(s1);
  assert.equal(u1.stateVersion, 4);
  assert.equal(u1.publicBoard.moves.length, 2);
  assert.equal(u1.publicBoard.undoLeft.p1, 1);
  assert.equal(u1.turnPlayer, 0);
  assert.equal(E.isValidSaved(u1), true);

  const res = E.resign(u1, 'p1');
  assert.deepEqual(res.result, { type: 'resign', winner: 'p2', loser: 'p1' });
  assert.equal(E.isValidSaved(res), true);

  const rm = E.rematch(res);
  assert.equal(rm.players[0].id, 'p2');
  assert.equal(rm.players[0].side, 'white');
  assert.equal(rm.players[1].id, 'p1');
  assert.equal(rm.players[1].side, 'black');
  assert.equal(rm.stateVersion, res.stateVersion + 1);
  assert.equal(E.isValidSaved(rm), true);
});

test('10. isValidSaved 변조 방어(불법 수, 메이트 뒤 꼬리 수, 보드 변조)', () => {
  const valid = play(E.createGame(PLAYERS), ['e2e4', 'e7e5']);
  assert.equal(E.isValidSaved(valid), true);

  const badMove = structuredClone(valid);
  badMove.publicBoard.moves[1] = 'e7e1';
  assert.equal(E.isValidSaved(badMove), false);

  const badBoard = structuredClone(valid);
  badBoard.publicBoard.board = '.' + badBoard.publicBoard.board.slice(1);
  assert.equal(E.isValidSaved(badBoard), false);

  const mate = play(E.createGame(PLAYERS), ['f2f3', 'e7e5', 'g2g4', 'd8h4']);
  const trailing = structuredClone(mate);
  trailing.publicBoard.moves.push('a2a3');
  assert.equal(E.isValidSaved(trailing), false);

  const badPromo = structuredClone(valid);
  badPromo.publicBoard.moves.push('a2a3q');
  assert.equal(E.isValidSaved(badPromo), false);
});

test('11. 리소스 계약(줄 수·금지 API·로비/놀이터 등록)', () => {
  const limits = {
    'kids/playground/family/chess-engine.js': 520,
    'kids/playground/family/chess-ui.js': 560,
    'kids/playground/family/chess.html': 135,
    'kids/playground/family/chess.css': 280
  };
  for (const [rel, max] of Object.entries(limits)) {
    const src = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const lines = src.trimEnd().split(/\r?\n/).length;
    assert.ok(lines <= max, `${rel}: ${lines}줄 > ${max}줄`);
    assert.doesNotMatch(src, /innerHTML|speechSynthesis|Math\.random/, `${rel}: 금지 API 사용`);
    assert.doesNotMatch(src, /Content-Security-Policy/i, `${rel}: CSP 메타 태그 금지`);
  }
  const pg = fs.readFileSync(path.join(ROOT, 'kids/playground/index.html'), 'utf8');
  assert.match(pg, /family\/chess\.html/);
  const lobby = fs.readFileSync(path.join(ROOT, 'kids/js/lobby_config.js'), 'utf8');
  const matches = lobby.match(/kids\/playground\/family\/chess\.html/g) || [];
  assert.equal(matches.length, 2, '로비 민수·민서 양쪽에 체스 카드 필요');
});
