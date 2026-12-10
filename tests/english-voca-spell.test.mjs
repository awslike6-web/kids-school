// 단어퐁당 「✍️ 뜻 보고 철자」 (🧩 블럭 고르기 / ⌨️ 직접 타이핑) 회귀 시험 — 2026-12-10
// 실제 kids/js/english_spell_tiles.js · english_qwerty.js · english_voca.js를 vm에 불러 시험한다 (노션 미접속).
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const base = new URL('../', import.meta.url);
const read = rel => readFileSync(new URL(rel, base), 'utf8');

function sandbox({ user = 'son' } = {}) {
  const store = { currentUser: user };
  const elements = {};
  const ctx = {
    console, Math, setTimeout, clearTimeout,
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
    },
    document: {
      getElementById: id => (elements[id] ||= { id, innerHTML: '', textContent: '' }),
      addEventListener() {}, removeEventListener() {},
    },
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const f of ['kids/js/english_qwerty.js', 'kids/js/english_spell_tiles.js', 'kids/js/english_voca.js']) {
    vm.runInContext(read(f), ctx, { filename: f });
  }
  return { ctx, store };
}

const inOrder = arr => arr.slice();

test('블럭 쪼개기: 이어 붙이면 원래 글자, 기호는 블럭에 넣지 않음', () => {
  const { EnglishSpellTiles: T } = sandbox().ctx;
  const strip = s => s.replace(/\s+/g, '');
  for (const en of ['season', 'colorful leaves', 'swim in the sea', "don't like", 'play with a beach ball']) {
    assert.equal(T.tokenize(en).join(''), strip(en), en);
  }
  assert.deepEqual([...T.tokenize('snowman')], ['s', 'n', 'o', 'w', 'm', 'a', 'n']);
  assert.equal(T.tokenize('go skiing').join('|'), 'go|ski|ing');
  assert.equal(T.tokenize('go straight {2} blocks').join('|'), 'go|straight|blocks');
  assert.equal(T.tokenize('next to ~').join('|'), 'next|to');
  assert.equal(T.tokenize('').length, 0);
});

test('블럭 판: 틀리면 맞은 앞부분만 남기고, 힌트는 다음 조각을 놓고, 다 맞으면 correct', () => {
  const { EnglishSpellTiles: T } = sandbox().ctx;
  const g = T.createGame('fall', inOrder);        // pool = f a l l (섞지 않음)
  assert.equal(T.place(g, 0), 'placed');           // f
  assert.equal(T.place(g, 2), 'placed');           // l (틀린 자리)
  assert.equal(T.place(g, 0), 'ignored', '이미 놓은 조각');
  assert.equal(T.place(g, 1), 'placed');           // a
  assert.equal(T.place(g, 3), 'wrong');            // f l a l
  T.keepMatched(g);
  assert.equal(g.placed.length, 1, '맞은 앞부분 f만 남음');
  const h = T.hintIndex(g);
  assert.equal(g.pool[h].text, 'a');
  assert.equal(T.place(g, h), 'placed');
  assert.equal(T.place(g, 2), 'placed');
  assert.equal(T.place(g, 3), 'correct');
  assert.equal(T.isComplete(g), true);
});

test('같은 글자 블럭(l·l)은 어느 쪽을 먼저 놓아도 정답', () => {
  const { EnglishSpellTiles: T } = sandbox().ctx;
  const g = T.createGame('fall', inOrder);
  [0, 1, 3, 2].forEach(i => T.place(g, i));
  assert.equal(T.isComplete(g), true);
});

test('기본 섞기는 조각이 2개 이상이면 정답 순서 그대로 내지 않는다', () => {
  const { EnglishSpellTiles: T } = sandbox().ctx;
  for (let n = 0; n < 300; n++) {
    const g = T.createGame('ride a bike');
    assert.notEqual(g.pool.map(t => t.text).join('|'), g.target.join('|'));
  }
});

test('12단원 등록 자료: 단어퐁당에 나오는 단어·숙어는 모두 블럭과 자판으로 칠 수 있다', () => {
  const { EnglishSpellTiles: T, EnglishQwerty: Q } = sandbox().ctx;
  const seed = JSON.parse(read('scripts/data/voca/english_5-2_L12.json'));
  const words = seed.voca.filter(v => v.type !== '문장').map(v => v.word);
  assert.equal(words.length, 21);
  for (const w of words) {
    assert.ok(T.tokenize(w).length >= 2, w);
    assert.ok(Q.buildSlots(w).filter(s => s.kind === 'key').length >= 2, w);
  }
});

function mountSpy(ctx) {
  const calls = { tiles: [], typing: [] };
  ctx.EnglishSpellTiles.mount = (host, opts) => { calls.tiles.push(opts); return { destroy() { calls.tilesDestroyed = (calls.tilesDestroyed || 0) + 1; } }; };
  ctx.EnglishQwerty.mount = (host, opts) => { calls.typing.push(opts); return { destroy() {} }; };
  return calls;
}

function helpersSpy() {
  const log = { advance: 0, wrong: [] };
  return {
    log,
    helpers: {
      currentIdx: 0, totalCount: 10, allRecords: [],
      advanceQuiz: () => { log.advance += 1; },
      recordWrong: (item, typed) => log.wrong.push(typed),
      promptWrong: () => { throw new Error('철자 모드는 다시하기 창을 띄우지 않는다 (에러리스)'); },
    },
  };
}

const item = { word: 'snowman', meaning: '눈사람' };

test('뜻 보고 철자: 기본은 블럭, 뜻을 보여 주고 정답은 한 번만 넘어가며 오답노트는 문항마다 한 번', () => {
  const { ctx } = sandbox();
  const calls = mountSpy(ctx);
  const { log, helpers } = helpersSpy();
  const container = { innerHTML: '' };
  ctx.EnglishVoca.setVocaPoolMode('spell', () => {});
  assert.equal(ctx.EnglishVoca.getVocaSpellMethod(), 'tiles');
  ctx.EnglishVoca.renderVocaPoolUI(container, item, helpers);
  assert.match(container.innerHTML, /눈사람/);
  assert.match(container.innerHTML, /🧩 블럭 고르기/);
  assert.match(container.innerHTML, /⌨️ 직접 타이핑/);
  assert.doesNotMatch(container.innerHTML, />\s*snowman\s*</, '정답 영어를 화면에 미리 보이지 않음');
  assert.equal(calls.tiles.length, 1);
  assert.equal(calls.tiles[0].answer, 'snowman');
  calls.tiles[0].onWrong('s n o m');
  calls.tiles[0].onWrong('s n o w m n');
  assert.deepEqual(log.wrong, ['s n o m']);
  calls.tiles[0].onComplete();
  calls.tiles[0].onComplete();
  assert.equal(log.advance, 1);
});

test('뜻 보고 철자: 타이핑을 고르면 폰 자판을 붙이고, 고른 방식은 아이별로 기억한다', () => {
  const { ctx, store } = sandbox();
  const calls = mountSpy(ctx);
  const { log, helpers } = helpersSpy();
  ctx.EnglishVoca.setVocaPoolMode('spell', () => {});
  ctx.EnglishVoca.setVocaSpellMethod('typing', () => {});
  assert.equal(store.english_voca_spell_method_son, 'typing');
  ctx.EnglishVoca.renderVocaPoolUI({ innerHTML: '' }, item, helpers);
  assert.equal(calls.typing.length, 1);
  assert.equal(calls.typing[0].guide, 'stuck');
  calls.typing[0].onWrong('space');
  assert.deepEqual(log.wrong, ['␣']);
  calls.typing[0].onComplete();
  assert.equal(log.advance, 1);

  ctx.EnglishVoca.setVocaSpellMethod('nope', () => {});
  assert.equal(ctx.EnglishVoca.getVocaSpellMethod(), 'typing', '모르는 값은 무시');

  const minseo = sandbox({ user: 'daughter' });
  assert.equal(minseo.ctx.EnglishVoca.getVocaSpellMethod(), 'tiles', '민서는 따로 (기본 블럭)');
});

test('뜻 보고 철자: 다음 문제를 그리면 앞 입력기를 떼고, 다른 방식으로 바꾸면 3지선다로 돌아간다', () => {
  const { ctx } = sandbox();
  const calls = mountSpy(ctx);
  const { helpers } = helpersSpy();
  ctx.EnglishVoca.setVocaPoolMode('spell', () => {});
  ctx.EnglishVoca.renderVocaPoolUI({ innerHTML: '' }, item, helpers);
  ctx.EnglishVoca.renderVocaPoolUI({ innerHTML: '' }, { word: 'winter', meaning: '겨울' }, helpers);
  assert.equal(calls.tilesDestroyed, 1);
  ctx.EnglishVoca.setVocaPoolMode('meaning', () => {});
  const box = { innerHTML: '' };
  ctx.EnglishVoca.renderVocaPoolUI(box, item, { ...helpers, allRecords: [item, { word: 'winter', meaning: '겨울' }, { word: 'fall', meaning: '가을' }] });
  assert.match(box.innerHTML, /quiz-choice-btn/);
  assert.equal(calls.tilesDestroyed, 2);
});

test('단어퐁당 화면이 자판·블럭 부품을 영어 모듈보다 먼저 싣는다', () => {
  const html = read('kids/subjects/english/english.html');
  const pos = ['english_qwerty.js', 'english_spell_tiles.js', 'english_voca.js'].map(n => html.indexOf('/' + n));
  assert.ok(pos.every(p => p > 0));
  assert.deepEqual(pos, [...pos].sort((a, b) => a - b));
  assert.match(html, /css\/english_qwerty\.css/);
  assert.match(html, /css\/english_spell_tiles\.css/);
});
