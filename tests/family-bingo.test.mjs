import test from 'node:test';
import assert from 'node:assert/strict';
import { browser, snapshot, players, CLIENT, OTHER, plain, read } from './family-browser.mjs';

const words = n => Array.from({ length: n }, (_, i) => `낱말${i}`);
const room = options => snapshot({ gameType: 'bingo', maxSeats: 4, ...options });
const cells = b => b.$('board').children;
const texts = b => cells(b).map(n => n.textContent);
const chips = b => b.$('tray').children;

function local() {
  const b = browser({ game: 'bingo' }); b.boot();
  b.$('startGame').click();
  return { ...b, E: b.context.BingoEngine, saved: () => JSON.parse(b.store.get('familyBingoGame')) };
}
// 가족 방: 내 자리는 p1(민서), 상대는 p2(민수). value가 없으면 판 채우기 단계에서 시작합니다.
function game({ value, mine = true, host = true, spectator = false, size = 3, target = 1 } = {}) {
  const b = browser({ game: 'bingo', search: '?room=4821' }); b.boot(); b.find('코드 넣기').click();
  const E = b.context.BingoEngine, state = value || E.createGame(players(), { size, target, themeId: 'food' });
  const seats = players().map((p, i) => ({ ...p, owner: spectator ? OTHER : (i === 0) === mine ? CLIENT : OTHER }));
  const s = room({ phase: 'playing', state, seats, hostId: host ? CLIENT : OTHER });
  const ws = b.connect(s); return { ...b, ws, E, s };
}
const emit = (b, value, rev = b.s.room.rev + 1) => {
  b.s = { ...b.s, room: { ...b.s.room, rev }, state: value }; b.ws.message(b.s);
};
function playing(E, p1 = words(9), p2 = [...words(9)].reverse(), target = 1) {
  const s = E.createGame(players(), { size: 3, target, themeId: 'food' });
  return E.setBoard(E.setBoard(s, 'p1', p1), 'p2', p2);
}

test('요정 대결: 칩으로 채우고, 칸을 눌러 빼고, 준비하면 요정과 번갈아 부른다', () => {
  const b = local();
  assert.equal(b.$('gameView').hidden, false); assert.equal(cells(b).length, 9);
  assert.equal(b.$('readyButton').disabled, true); assert.ok(chips(b).length >= 40);
  const first = chips(b)[0].textContent; chips(b)[0].click();
  assert.equal(texts(b)[0], first); assert.ok(!chips(b).some(n => n.textContent === first));
  cells(b)[0].click(); assert.equal(texts(b)[0], '');
  b.$('autoFill').click();
  assert.ok(texts(b).every(Boolean)); assert.equal(b.$('readyButton').disabled, false);
  assert.equal(b.saved().stage, 'build'); assert.ok(b.store.has('familyBingoDraft'));
  b.$('readyButton').click();
  assert.equal(b.saved().stage, 'play'); assert.equal(b.$('turnBanner').textContent, '민서 차례! 부를 낱말을 골라요');
  const word = texts(b)[4]; b.speech.length = 0;
  cells(b)[4].click();
  assert.match(b.$('helpText').textContent, /부를까요/); assert.equal(b.speech.at(-1).text, word);
  assert.deepEqual(b.saved().calledWords, []);
  cells(b)[4].click();
  assert.deepEqual(b.saved().calledWords, [word]); assert.match(b.$('callBanner').textContent, /^내가 /);
  assert.equal(b.$('turnBanner').textContent, '🧚 요정이 고르는 중…');
  assert.ok(cells(b).every(n => n.disabled));
  b.tick(1600);
  assert.equal(b.saved().calledWords.length, 2); assert.match(b.$('callBanner').textContent, /^요정이 /);
  assert.equal(b.$('turnBanner').textContent, '민서 차례! 부를 낱말을 골라요');
});

test('요정 대결은 끝까지 가면 모든 판을 공개하고 한 판 더로 판 채우기부터 다시 한다', () => {
  const b = local(); b.$('autoFill').click(); b.$('readyButton').click();
  for (let n = 0; n < 40 && b.$('endView').hidden; n++) {
    const open = cells(b).find(c => !c.disabled);
    if (open) { open.click(); open.click(); } else b.tick(1600);
  }
  assert.equal(b.$('endView').hidden, false); assert.equal(b.$('board').hidden, true);
  assert.equal(b.$('allBoards').children.length, 2);
  assert.equal(b.store.has('familyBingoGame'), false);
  b.$('playAgain').click();
  assert.equal(b.saved().stage, 'build'); assert.equal(b.saved().round, 1); assert.ok(texts(b).every(t => t === ''));
});

test('직접 쓰기는 긴 낱말·판에 있는 낱말을 거르고, 새 낱말은 판과 칩에 넣는다', () => {
  const b = local(); b.$('customToggle').click(); assert.equal(b.$('customRow').hidden, false);
  b.$('customInput').value = '일곱글자낱말이'; b.$('customAdd').click();
  assert.match(b.$('helpText').textContent, /6글자까지/); assert.equal(texts(b)[0], '');
  b.$('customInput').value = '우리집'; b.$('customAdd').click(); assert.equal(texts(b)[0], '우리집');
  b.$('customInput').value = ' 우리집 '; b.$('customAdd').click(); assert.match(b.$('helpText').textContent, /이미 있는/);
  cells(b)[0].click();
  assert.ok(chips(b).some(n => n.textContent === '우리집' && /custom/.test(n.className)));
});

test('판 검사: 다른 게임·버전·요정 자리·자리와 다른 사람·아무 판에도 없는 낱말을 거절한다', () => {
  const b = browser({ game: 'bingo' }), E = b.context.BingoEngine, U = b.context.BingoUI;
  const seats = players().map((p, i) => ({ ...p, owner: i ? OTHER : CLIENT }));
  const ok = playing(E), s = v => room({ phase: 'playing', seats, state: v });
  assert.equal(U.validSnapshot(s(ok)), true);
  assert.equal(U.validSnapshot(room({ phase: 'lobby', seats })), true);
  assert.equal(U.validSnapshot({ ...s(ok), room: { ...s(ok).room, gameType: 'omok' } }), false);
  assert.equal(U.validSnapshot(s({ ...ok, v: 2 })), false);
  assert.equal(U.validSnapshot(s({ ...ok, calledWords: ['없는말'] })), false);
  assert.equal(U.validSnapshot(s({ ...ok, players: ok.players.map((p, i) => i ? { ...p, fairy: 'easy' } : p) })), false);
  assert.equal(U.validSnapshot(room({ phase: 'playing', seats: seats.slice(0, 1), state: ok })), false);
  assert.equal(U.validSnapshot({ ...s(ok), room: { ...s(ok).room, maxSeats: 2 } }), false);
});

test('입력은 내 차례의 부르기 단계에서만, 잠금·구경·결과 뒤에는 막는다', () => {
  const b = browser({ game: 'bingo' }), E = b.context.BingoEngine, U = b.context.BingoUI;
  const own = owner => players().map((p, i) => ({ ...p, owner: i ? OTHER : owner }));
  const s = (state, owner = CLIENT) => room({ phase: 'playing', seats: own(owner), state });
  const play = playing(E);
  assert.equal(U.inputFor(s(play), false), true);
  assert.equal(U.inputFor(s(play), true), false);
  assert.equal(U.inputFor(s(play, OTHER), false), false);
  assert.equal(U.inputFor(s(E.call(play, 'p1', '낱말0')), false), false);
  assert.equal(U.inputFor(s(E.createGame(players(), { size: 3, themeId: 'food' })), false), false);
  let done = E.call(E.call(play, 'p1', '낱말0'), 'p2', '낱말8');
  done = E.call(done, 'p1', '낱말1'); done = E.call(done, 'p2', '낱말7'); done = E.call(done, 'p1', '낱말2');
  assert.equal(done.stage, 'result'); assert.equal(U.inputFor(s(done), false), false);
});

test('효과: 첫 접속·같은 rev 재수신에는 없고, 남이 부르면 읽고 내가 부르면 읽지 않는다', () => {
  const b = browser({ game: 'bingo' }), E = b.context.BingoEngine, U = b.context.BingoUI;
  const seats = players().map((p, i) => ({ ...p, owner: i ? OTHER : CLIENT }));
  const s = (state, rev) => room({ phase: 'playing', seats, state, rev });
  const play = playing(E), mine = E.call(play, 'p1', '낱말0'), theirs = E.call(mine, 'p2', '낱말8');
  assert.equal(U.effectsFor(null, s(mine, 2), true).read, false);
  assert.equal(U.effectsFor(s(mine, 2), s(mine, 2)).read, false);
  assert.equal(U.effectsFor(s(play, 1), s(mine, 2)).read, false);
  const fx = U.effectsFor(s(mine, 2), s(theirs, 3));
  assert.equal(fx.read, true); assert.equal(fx.word, '낱말8');
  const build = E.createGame(players(), { size: 3, themeId: 'food' });
  assert.equal(U.effectsFor(room({ seats }), s(build, 1)).build, true);
});

test('여러 기기: 판 채우기는 보내지 않고, 준비 완료 때 판 하나만 보낸다. 거절되면 판을 지키고 다시 누르게 한다', () => {
  const b = game(); assert.equal(b.ws.actions().length, 0);
  b.$('autoFill').click(); chips(b)[0]?.click(); cells(b)[0].click();
  assert.equal(b.ws.actions().length, 0);
  b.$('autoFill').click(); const board = texts(b);
  b.$('readyButton').click(); b.$('readyButton').fire('click');
  const sent = b.ws.actions(); assert.equal(sent.length, 1); assert.equal(sent[0].type, 'act');
  assert.deepEqual(sent[0].state.boards.p1, board); assert.equal(sent[0].state.ready.p1, true);
  // 상대가 먼저 준비해 내 요청이 거절된 경우: 최신 판(상대만 준비)이 옵니다.
  b.ws.message({ type: 'rejected', reason: 'rev' });
  emit(b, b.E.setBoard(b.s.state, 'p2', words(9)));
  assert.deepEqual(texts(b), board); assert.match(b.$('helpText').textContent, /한 번 더/);
  assert.equal(b.$('readyButton').disabled, false);
  b.$('readyButton').click(); assert.equal(b.ws.actions().length, 2);
  emit(b, b.ws.actions()[1].state);
  assert.equal(b.$('turnBanner').textContent, '민서 차례! 부를 낱말을 골라요');
});

test('준비한 사람은 기다리는 동안 다시 고칠 수 있다', () => {
  const b = game(), ready = b.E.setBoard(b.s.state, 'p1', words(9)); emit(b, ready);
  assert.equal(b.$('readyButton').hidden, true); assert.equal(b.$('unreadyButton').hidden, false);
  assert.ok(cells(b).every(n => n.disabled));
  b.$('unreadyButton').click(); assert.equal(b.ws.actions()[0].state.ready.p1, false);
});

test('여러 기기: 내 판만 그리고, 상대 판 낱말은 결과 전까지 화면에 없다. 구경은 판이 없다', () => {
  const theirs = ['사과', '포도', '참외', '자두', '앵두', '살구', '오이', '당근', '호박'];
  const b = game({ value: playing(browser({ game: 'bingo' }).context.BingoEngine, words(9), theirs) });
  assert.deepEqual(texts(b), words(9));
  assert.ok(theirs.every(w => !b.body.textContent.includes(w)));
  cells(b)[0].click(); assert.equal(b.ws.actions().length, 0); cells(b)[0].click();
  assert.equal(b.ws.actions().length, 1); assert.deepEqual(b.ws.actions()[0].state.calledWords, ['낱말0']);
  emit(b, b.E.call(b.E.call(b.s.state, 'p1', '낱말0'), 'p2', '사과'));
  assert.equal(b.$('callBanner').textContent, "민수가 '사과'를 불렀어요 — 내 판에는 없어요");
  assert.equal(b.speech.at(-1).text, '사과');
  const watch = game({ spectator: true, value: playing(b.E, words(9), theirs) });
  assert.equal(watch.$('board').hidden, true); assert.match(watch.$('helpText').textContent, /구경/);
});

test('여러 기기 결과: 모든 판을 공개하고, 공동 우승을 보이며, 한 판 더는 rematch를 보낸다', () => {
  const E = browser({ game: 'bingo' }).context.BingoEngine;
  const p1 = words(9), p2 = [p1[0], p1[1], p1[2], '사과', '포도', '참외', '자두', '앵두', '호박'];
  let v = playing(E, p1, p2); v = E.call(E.call(E.call(v, 'p1', p1[0]), 'p2', p1[1]), 'p1', p1[2]);
  const b = game({ value: playing(E, p1, p2) }); emit(b, v);
  assert.equal(b.$('endView').hidden, false); assert.match(b.$('endTitle').textContent, /함께 우승/);
  assert.equal(b.$('allBoards').children.length, 2); assert.ok(b.body.textContent.includes('호박'));
  b.$('playAgain').click();
  const sent = b.ws.actions().at(-1); assert.equal(sent.state.stage, 'build'); assert.equal(sent.state.round, 1);
});

test('패 숨기기: 빙고 대기실에는 한 명 더가 없고, 끊겨도 이 기기 하나로 이어서 하기가 없다', () => {
  const lobby = browser({ game: 'bingo', search: '?room=4821' }); lobby.boot(); lobby.find('코드 넣기').click();
  lobby.connect(room({ seats: [{ ...players()[0], owner: CLIENT }] }));
  assert.equal(lobby.find('+ 이 기기에서 한 명 더').hidden, true);
  const off = room({ seats: players().map((p, i) => ({ ...p, owner: i ? OTHER : CLIENT })) }); off.members[1].online = false;
  const claim = browser({ game: 'bingo', search: '?room=4821' }); claim.boot(); claim.find('코드 넣기').click(); claim.connect(off);
  assert.equal(claim.find('민수 내가 대신 하기'), undefined);
  for (const expired of [false, true]) {
    const b = game({ value: playing(lobby.context.BingoEngine) }); b.ws.end(expired ? 4404 : 1006);
    if (!expired) b.tick(30000);
    assert.equal(b.find('이 기기 하나로 이어서 하기'), undefined);
  }
  const omok = browser({ game: 'omok', search: '?room=4821' }); omok.boot(); omok.find('코드 넣기').click();
  omok.connect(snapshot({ gameType: 'omok', maxSeats: 2, seats: [{ ...players()[0], owner: CLIENT }] }));
  assert.equal(omok.find('+ 이 기기에서 한 명 더').hidden, false);
});

test('bingo.html·파일: 소리 순서, 상대 경로, 금지 API 없음, 줄 상한, 놀이터 카드', () => {
  const html = read('bingo.html'), scripts = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
  const order = ['fairy-config.js', 'fairy-tts.js', 'fairy-settings-catalog.js', 'fairy-engine.js'].map(f => scripts.findIndex(s => s.endsWith(f)));
  assert.ok(order.every((n, i) => n >= 0 && (i === 0 || n > order[i - 1])));
  assert.ok(scripts.indexOf('bingo-themes.js') < scripts.indexOf('bingo-engine.js'));
  assert.ok(scripts.indexOf('family-room-ui.js') < scripts.indexOf('bingo-ui.js'));
  assert.ok(![...html.matchAll(/(?:src|href)="([^"]+)"/g)].some(m => m[1].startsWith('/') || /^https?:/.test(m[1])));
  for (const [file, limit] of [['bingo-engine.js', 300], ['bingo-ui.js', 600], ['bingo.html', 150], ['bingo.css', 200], ['family-room-ui.js', 325]]) {
    const source = read(file);
    assert.ok(source.trimEnd().split('\n').length <= limit, `${file} 줄 수 초과`);
    assert.ok(!/speechSynthesis/.test(source), `${file} speechSynthesis`);
  }
  assert.match(read('../index.html'), /href="family\/bingo\.html"/);
  assert.equal(plain(players()).length, 2);
});
