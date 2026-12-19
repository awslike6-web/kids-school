import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { browser, players, plain, read } from './family-browser.mjs';

const root = new URL('../', import.meta.url);
const customMapPath = new URL('kids/playground/family/yut-custom-map.js', root);
const enginePath = new URL('kids/playground/family/yut-engine.js', root);

function loadEngineWithCustomMap() {
  const ctx = {};
  ctx.window = ctx;
  ctx.globalThis = ctx;
  vm.runInNewContext(readFileSync(customMapPath, 'utf8'), ctx, { filename: 'yut-custom-map.js' });
  vm.runInNewContext(readFileSync(enginePath, 'utf8'), ctx, { filename: 'yut-engine.js' });
  return { CM: ctx.YutCustomMap, E: ctx.YutEngine };
}

const { CM, E } = loadEngineWithCustomMap();
const makePlayers = (n = 2) => [
  { id: 'p1', name: '민서', avatar: { type: 'emoji', value: '🐰' }, assist: 'helper' },
  { id: 'p2', name: '민수', avatar: { type: 'emoji', value: '🐻' }, assist: 'tactic' },
  { id: 'p3', name: '아빠', avatar: { type: 'emoji', value: '🦊' }, assist: 'classic' }
].slice(0, n);

test('1. 기본판(classic·null)은 publicBoard에 map 키가 없어 기존 상태와 동일', () => {
  const s1 = E.createGame(makePlayers(2), 4);
  const s2 = E.createGame(makePlayers(2), 4, null);
  const s3 = E.createGame(makePlayers(2), 4, CM.getPreset('classic'));
  assert.equal(Object.hasOwn(s1.publicBoard, 'map'), false);
  assert.equal(Object.hasOwn(s2.publicBoard, 'map'), false);
  assert.equal(Object.hasOwn(s3.publicBoard, 'map'), false);
  assert.deepEqual(plain(s1), plain(s2));
  assert.deepEqual(plain(s1), plain(s3));
});

test('2. normalizeMap / isValidMap: 프리셋 3종, 20번 금지, warp 1/3 거부, 12칸 초과 거부, 잘못된 타입 거부', () => {
  assert.equal(CM.normalizeMap(CM.getPreset('classic')), null);
  const adv = CM.normalizeMap(CM.getPreset('adventure'));
  const turbo = CM.normalizeMap(CM.getPreset('turbo'));
  assert.equal(CM.isValidMap(adv), true);
  assert.equal(CM.isValidMap(turbo), true);
  assert.equal(Object.keys(adv.events).length, 8);
  assert.equal(Object.keys(turbo.events).length, 9);

  // 20번 칸 금지
  assert.throws(() => CM.normalizeMap({ id: 'bad', name: '오류', events: { 20: 'boost' } }));
  // warp 1개·3개 거부
  assert.throws(() => CM.normalizeMap({ id: 'w1', name: '워프1', events: { 3: 'warp' } }));
  assert.throws(() => CM.normalizeMap({ id: 'w3', name: '워프3', events: { 3: 'warp', 6: 'warp', 9: 'warp' } }));
  // 12칸 초과 거부
  const tooMany = {};
  for (let i = 1; i <= 13; i++) tooMany[i] = 'boost';
  assert.throws(() => CM.normalizeMap({ id: 'big', name: '과다', events: tooMany }));
  // 잘못된 타입·키 거부
  assert.throws(() => CM.normalizeMap({ id: 'badt', name: '오류', events: { 3: 'jump' } }));
  assert.throws(() => CM.normalizeMap({ id: 'badk', name: '오류', events: { 30: 'boost' } }));
  assert.throws(() => CM.normalizeMap({ id: 'badk0', name: '오류', events: { 0: 'boost' } }));

  // isValidMap은 추가 필드나 비정규 입력 거부
  assert.equal(CM.isValidMap({ ...adv, extra: 1 }), false);
  assert.equal(CM.isValidMap({ id: 'bad', name: '오류', events: { 20: 'boost' } }), false);
  assert.equal(CM.isValidMap(null), false);
});

test('3. boost (+2칸): 일반 칸 전진, 모서리/지름길 전진, 19→20→30 부스트 즉시 완주 승리', () => {
  // 일반 칸 3 -> 5
  const m1 = { id: 'b1', name: '부스트1', events: { 3: 'boost', 5: 'boost' } };
  let s = E.createGame(makePlayers(2), 2, m1);
  s = E.applyMove(E.applyThrow(s, 'geol'), 'p1-0', 0);
  assert.equal(s.publicBoard.pieces[0].pos, 5);
  assert.deepEqual(plain(s.lastAction.event), { pos: 3, type: 'boost', from: 3, to: 5 });

  // 모서리/지름길 5 -> 21 -> 22
  s = E.applyMove(E.applyThrow(s, 'do'), 'p2-0', 0); // p2: 1
  s = E.applyMove(E.applyThrow(s, 'backdo'), 'p1-0', 0); // p1: 5->4
  s = E.applyMove(E.applyThrow(s, 'do'), 'p2-0', 0); // p2: 2
  s = E.applyMove(E.applyThrow(s, 'do'), 'p1-0', 0); // p1: 4->5 (boost -> 22)
  assert.equal(s.publicBoard.pieces[0].pos, 22);
  assert.deepEqual(plain(s.lastAction.event), { pos: 5, type: 'boost', from: 5, to: 22 });

  // 19번 칸 boost -> 20 -> 30(DONE) 즉시 완주 승리 (말 2개 모두 19→boost→30)
  const mWin = { id: 'bwin', name: '부스트승', events: { 19: 'boost' } };
  let w = E.createGame(makePlayers(2), 2, mWin);
  // p1-0을 1->20->19로 이동해 boost로 30 완주
  w = E.applyMove(E.applyThrow(w, 'do'), 'p1-0', 0); // 1
  w = E.applyThrow(w, 'backdo'); // p2 skip
  w = E.applyMove(E.applyThrow(w, 'backdo'), 'p1-0', 0); // 20
  w = E.applyThrow(w, 'backdo'); // p2 skip
  w = E.applyMove(E.applyThrow(w, 'backdo'), 'p1-0', 0); // 19 -> boost -> 30
  assert.equal(w.publicBoard.pieces[0].pos, 30);
  assert.deepEqual(plain(w.lastAction.event), { pos: 19, type: 'boost', from: 19, to: 30 });
  assert.equal(CM.eventMessage(w.lastAction.event), '🚀 부스트 완주!');
  // p1-1도 동일하게 완주해 즉시 승리 확인
  w = E.applyThrow(w, 'backdo'); // p2 skip
  w = E.applyMove(E.applyThrow(w, 'do'), 'p1-1', 0); // 1
  w = E.applyThrow(w, 'backdo'); // p2 skip
  w = E.applyMove(E.applyThrow(w, 'backdo'), 'p1-1', 0); // 20
  w = E.applyThrow(w, 'backdo'); // p2 skip
  w = E.applyMove(E.applyThrow(w, 'backdo'), 'p1-1', 0); // 19 -> boost -> 30 WIN!
  assert.deepEqual(plain(w.result), { type: 'win', winner: 'p1' });
  assert.equal(w.publicBoard.phase, 'over');
});

test('4. back (-2칸): trail 따라 2칸 후퇴 및 빈 trail 경계 처리', () => {
  const m = { id: 'bk', name: '뒤로', events: { 4: 'back' } };
  let s = E.createGame(makePlayers(2), 2, m);
  s = E.applyThrow(E.applyThrow(s, 'yut'), 'do'); // pending: ['yut', 'do'] -> move phase
  s = E.applyMove(s, 'p1-0', 0); // 대기 -> 4 -> back -> 2
  assert.equal(s.publicBoard.pieces[0].pos, 2);
  assert.deepEqual(plain(s.publicBoard.pieces[0].trail), [1]);
  assert.deepEqual(plain(s.lastAction.event), { pos: 4, type: 'back', from: 4, to: 2 });

  // 빈 trail 경계 테스트 (resolveLanding 직접 호출)
  const edge = CM.resolveLanding({ to: 1, nextTrail: [], map: { id: 'e', name: '경계', events: { 1: 'back' } }, routeOf: E.routeOf, DONE: E.DONE });
  assert.equal(edge.finalPos, 19); // 1 -> 20 -> 19
  assert.deepEqual(plain(edge.finalTrail), []);
});

test('5. bonus (한 번 더): phase === throw, 남은 pending 보존, 추가 던지기 가능', () => {
  const m = { id: 'bn', name: '보너스', events: { 2: 'bonus' } };
  let s = E.createGame(makePlayers(2), 2, m);
  s = E.applyThrow(E.applyThrow(s, 'yut'), 'gae'); // pending: ['yut', 'gae']
  s = E.applyMove(s, 'p1-0', 1); // gae로 2번 칸(bonus)
  assert.equal(s.turnPlayer, 0);
  assert.equal(s.publicBoard.phase, 'throw');
  assert.deepEqual(plain(s.publicBoard.pending), ['yut']);
  assert.deepEqual(plain(s.lastAction.event), { pos: 2, type: 'bonus', from: 2, to: 2 });
  // 추가 던지기 가능
  s = E.applyThrow(s, 'do');
  assert.equal(s.publicBoard.phase, 'move');
  assert.deepEqual(plain(s.publicBoard.pending), ['yut', 'do']);
});

test('6. warp (짝꿍 순간이동): 양방향 이동, 도착 칸 상대 말 잡기·아군 말 합류', () => {
  const m = { id: 'wp', name: '워프', events: { 3: 'warp', 12: 'warp' } };
  let s = E.createGame(makePlayers(2), 2, m);
  // p1-0: 걸(3) -> warp 12
  s = E.applyMove(E.applyThrow(s, 'geol'), 'p1-0', 0);
  assert.equal(s.publicBoard.pieces[0].pos, 12);
  assert.deepEqual(plain(s.lastAction.event), { pos: 3, type: 'warp', from: 3, to: 12 });

  // p2-0: 걸(3) -> warp 12 -> p1-0 잡기 + 추가 던지기!
  s = E.applyMove(E.applyThrow(s, 'geol'), 'p2-0', 0);
  assert.equal(s.publicBoard.pieces[2].pos, 12);
  assert.equal(s.publicBoard.pieces[0].pos, -1); // 잡힘
  assert.deepEqual(plain(s.lastAction.captured), ['p1-0']);
  assert.equal(s.turnPlayer, 1);
  assert.equal(s.publicBoard.phase, 'throw');

  // p2가 12에서 11로 걸어가기 전, 역방향 워프(12 -> 3) 확인: p2-0은 trail 끝이 3이므로 backdo하면 3으로 돌아감
  // 대신 10 -> 12(개)로 직접 12를 밟아 역방향 워프 확인
  const mRev = { id: 'wpr', name: '역워프', events: { 1: 'warp', 3: 'warp' } };
  let r = E.createGame(makePlayers(2), 2, mRev);
  r = E.applyMove(E.applyThrow(r, 'gae'), 'p1-0', 0); // p1-0: 2
  r = E.applyThrow(r, 'backdo'); // p2 skip
  r = E.applyMove(E.applyThrow(r, 'do'), 'p1-0', 0); // p1-0: 3 -> warp -> 1
  assert.equal(r.publicBoard.pieces[0].pos, 1);
  assert.deepEqual(plain(r.lastAction.event), { pos: 3, type: 'warp', from: 3, to: 1 });

  // 아군 합류 확인: 4 -> warp -> 2, 두 말이 모두 4를 밟아 2에서 업힘
  const mJoin = { id: 'wj', name: '워프합류', events: { 2: 'warp', 4: 'warp' } };
  let j = E.createGame(makePlayers(2), 2, mJoin);
  j = E.applyMove(E.applyThrow(j, 'geol'), 'p1-0', 0); // p1-0: 3
  j = E.applyThrow(j, 'backdo'); // p2 skip
  j = E.applyMove(E.applyThrow(j, 'do'), 'p1-0', 0); // p1-0: 4 -> warp -> 2
  j = E.applyThrow(j, 'backdo'); // p2 skip
  j = E.applyThrow(E.applyThrow(j, 'yut'), 'do'); // pending: ['yut', 'do']
  j = E.applyMove(j, 'p1-1', 0); // p1-1: 4 -> warp -> 2 (p1-0과 합류!)
  assert.equal(j.publicBoard.pieces[0].pos, 2);
  assert.equal(j.publicBoard.pieces[1].pos, 2);
  assert.deepEqual(plain(j.publicBoard.pieces[0].trail), plain(j.publicBoard.pieces[1].trail));
});

test('7. 연쇄 무한루프 차단: boost 도착 칸이 back/warp여도 1이동당 이벤트 최대 1회 발동', () => {
  const m = { id: 'nc', name: '연쇄차단', events: { 2: 'boost', 4: 'back', 6: 'warp', 10: 'warp' } };
  let s = E.createGame(makePlayers(2), 2, m);
  s = E.applyMove(E.applyThrow(s, 'gae'), 'p1-0', 0); // 2(boost) -> 4(back은 발동 안 함!)
  assert.equal(s.publicBoard.pieces[0].pos, 4);
  assert.equal(s.lastAction.event.type, 'boost');

  const m2 = { id: 'nc2', name: '연쇄차단2', events: { 4: 'boost', 6: 'warp', 10: 'warp' } };
  let s2 = E.createGame(makePlayers(2), 2, m2);
  s2 = E.applyThrow(E.applyThrow(s2, 'yut'), 'do'); // pending: ['yut', 'do']
  s2 = E.applyMove(s2, 'p1-0', 0); // 4(boost) -> 6(warp은 발동 안 함!)
  assert.equal(s2.publicBoard.pieces[0].pos, 6);
  assert.equal(s2.lastAction.event.type, 'boost');
});

test('8. rematch: 커스텀 맵 유지하며 참가자 순서 회전', () => {
  const adv = CM.getPreset('adventure');
  let s = E.createGame(makePlayers(3), 2, adv);
  s = { ...s, result: { type: 'win', winner: 'p1' }, publicBoard: { ...s.publicBoard, phase: 'over' } };
  const next = E.rematch(s);
  assert.deepEqual(plain(next.players.map(p => p.id)), ['p2', 'p3', 'p1']);
  assert.deepEqual(plain(next.publicBoard.map), plain(CM.normalizeMap(adv)));
  assert.equal(next.stateVersion, s.stateVersion + 1);
  assert.equal(E.isValidSaved(plain(next)), true);
});

test('9. isValidSaved: 커스텀 맵 리플레이 통과 + 맵 변조/불법 이벤트 거부', () => {
  const adv = CM.getPreset('adventure');
  let s = E.createGame(makePlayers(2), 2, adv);
  s = E.applyMove(E.applyThrow(s, 'geol'), 'p1-0', 0); // 3 -> boost -> 5
  assert.equal(E.isValidSaved(plain(s)), true);

  const tampered1 = plain(s);
  tampered1.publicBoard.map.events['3'] = 'bonus';
  assert.equal(E.isValidSaved(tampered1), false);

  const tampered2 = plain(s);
  tampered2.publicBoard.map.events['20'] = 'boost';
  assert.equal(E.isValidSaved(tampered2), false);

  const tampered3 = plain(s);
  delete tampered3.publicBoard.map;
  assert.equal(E.isValidSaved(tampered3), false);

  const tampered4 = plain(s);
  tampered4.publicBoard.map.extra = true;
  assert.equal(E.isValidSaved(tampered4), false);
});

test('10. 리소스 계약: 줄 수 한도 및 금지 API 없음 + UI 프리셋 연동 확인', () => {
  for (const [file, limit] of [['yut-engine.js', 300], ['yut-ui.js', 600], ['yut.html', 150], ['yut.css', 300]]) {
    const src = read(file);
    const lines = src.trimEnd().split('\n').length;
    assert.ok(lines <= limit, `${file} 줄 수 초과: ${lines}/${limit}`);
  }
  for (const file of ['yut-custom-map.js', 'yut-map-editor.js', 'yut-ui.js']) {
    const src = read(file);
    assert.doesNotMatch(src, /innerHTML/);
    assert.doesNotMatch(src, /speechSynthesis/);
    assert.doesNotMatch(src, /Math\.random/);
  }
  const html = read('yut.html');
  assert.ok(html.includes('href="yut-custom.css'));
  assert.ok(html.indexOf('src="yut-custom-map.js') < html.indexOf('src="yut-engine.js'));
  assert.ok(html.indexOf('src="yut-map-editor.js') < html.indexOf('src="yut-ui.js'));

  // 모의 브라우저에서 모험판 선택 -> 시작 -> 보드 이벤트 배지 확인
  const b = browser({ game: 'yut' });
  b.boot();
  const advBtn = b.$('mapPickerHost').querySelectorAll('.map-preset-btn').find(n => n.dataset.preset === 'adventure');
  assert.ok(advBtn);
  advBtn.click();
  const advBtnAfter = b.$('mapPickerHost').querySelectorAll('.map-preset-btn').find(n => n.dataset.preset === 'adventure');
  assert.equal(advBtnAfter.getAttribute('aria-pressed'), 'true');
  b.$('startGame').click();
  const cell3 = b.$('board').querySelectorAll('.yut-cell').find(n => n.dataset.pos === '3');
  assert.ok(cell3.className.includes('has-event'));
  assert.ok(cell3.className.includes('event-boost'));
  assert.match(cell3.getAttribute('aria-label'), /부스트 \+2 이벤트 칸/);
});
