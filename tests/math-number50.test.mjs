// 1-1 50까지의 수 탐험관 시험 (docs/math_1-1_number50_spec.md): 문제 만들기, 관 네 개를 실제로 눌러 보기. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { unitPage } from './explorer-page.mjs';
import { read, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/number50.html';
const sb = { window: {} };
vm.createContext(sb);
for (const f of ['number100-core', 'number50-core']) vm.runInContext(read(`${JS}${f}.js`), sb, { filename: f });
const C = sb.window.Number50Core;
const plain = v => JSON.parse(JSON.stringify(v));

function checkStep(s, lo, hi) {
  const all = [s.answer, ...s.wrongs.map(w => w.token)];
  assert.equal(new Set(all).size, all.length, JSON.stringify(s));
  for (const v of all) assert.ok(Number(v) >= lo && Number(v) <= hi, JSON.stringify(s));
  assert.doesNotMatch(s.explain, /undefined|NaN/);
  assert.ok(!(s.hint.replace(/10개씩|1만큼/g, '').match(/\d+/g) || []).includes(s.answer), '첫 힌트에 정답이 없다');
}

test('문제: 정답이 맞고 보기가 겹치지 않으며 50까지의 수를 벗어나지 않는다', () => {
  for (let i = 0; i < 400; i += 1) {
    for (const p of C.makeRound(1)) { assert.equal(p.n + Number(p.answerText), 10); assert.ok(p.n >= 1 && p.n <= 9); }
    for (const p of C.makeRound(2)) {
      assert.equal(p.n, p.t * 10 + p.o); assert.ok(p.n >= 11 && p.n <= 49);
      const s = C.gridSteps(p);
      assert.deepEqual(plain(s.map(x => x.answer)), [p.t, p.o, p.n].map(String));
      s.forEach(x => { checkStep(x, 0, 99); assert.equal(x.wrongs.length, 2); });
    }
    const [t, big, small] = C.makeRound(4);
    assert.ok(t.start >= 1 && t.start + C.CARS - 1 <= 50);
    assert.equal(new Set(t.blanks).size, 3);
    t.blanks.forEach((at, k) => {
      const s = C.trainStep(t, at);
      checkStep(s, 1, 50); assert.equal(s.wrongs.length, 2);
      assert.equal(s.answer, String(t.start + at)); assert.equal(t.steps[k].answerText, s.answer);
      if (at === 0 && t.blanks.includes(1)) assert.match(s.hint, /거꾸로/);
    });
    assert.notEqual(big.a, big.b);
    for (const p of [big, small]) checkStep(C.compareStep(p), 1, 50);
    assert.equal(Number(big.answerText), Math.max(big.a, big.b));
    assert.equal(Number(small.answerText), Math.min(small.a, small.b));
  }
});

test('선 잇기 판: 네 줄에 같은 네 수가 있고, 옆 줄의 같은 수만 이어진다', () => {
  for (let i = 0; i < 100; i += 1) {
    const b = plain(C.makeBoard());
    assert.equal(new Set(b.nums).size, 4);
    for (const col of b.cols) assert.deepEqual([...col].sort(), [...b.nums].sort());
  }
  const at = (col, n) => ({ col, n });
  assert.equal(C.link(at(0, 23), at(1, 23)), 'ok');
  assert.equal(C.link(at(2, 23), at(1, 23)), 'ok');
  assert.equal(C.link(at(0, 23), at(1, 32)), 'wrong');
  assert.equal(C.link(at(0, 23), at(2, 23)), 'far');
  assert.equal(C.link(at(1, 23), at(1, 32)), 'same');
});

const btns = (box, t) => box.all(e => e.tag === 'button' && e.textContent === t);
const tap = (box, t) => { const b = btns(box, t).at(-1); assert.ok(b, t); b.click(); };
const has = (box, t) => box.all(e => e.textContent.includes(t)).length > 0;
const lastQ = box => box.all(e => e.cls.has('mx-question')).at(-1).textContent;
function open(i) { const pg = unitPage('number50', { child: 'minseo' }); return { ...pg, box: pg.open(i) }; }

test('1관: 틀리면 빈칸을 세게 하고, 맞히면 열 칸이 다 찬다. 틀린 문제는 다시 나온 뒤 한 판이 끝난다', () => {
  const { box, calls } = open(0);
  const ans = () => 10 - Number(lastQ(box).match(/낱개가 (\d)개/)[1]);
  const n = 10 - ans();
  assert.equal(box.all(e => e.cls.has('is-empty')).length, 10 - n);
  if (n !== 5) { tap(box, String(n)); assert.ok(has(box, '빈칸을 세어 봐요.')); }
  for (let i = 0; i < 6 && !has(box, '한 판 끝!'); i += 1) tap(box, String(ans()));
  assert.ok(has(box, '한 판 끝!'));
  assert.equal(box.all(e => e.cls.has('is-empty')).length, 0);
  assert.equal(calls.log[0][1], `g:n50-ten-${n}`);
});

test('1관 살펴보기: 10개가 모이면 묶음 1개, 20개 모으기는 묶음 2개가 된다', () => {
  const pg = unitPage('number50', { child: 'minseo' });
  pg.win.matchMedia = () => ({ matches: true, addEventListener() {} });
  const box = pg.open(0);
  tap(box, '🧊 낱개 모아 보기');
  const put = () => tap(box, '➕ 낱개 1개 넣기');
  tap(box, '8개부터'); put(); put();
  assert.ok(has(box, '10은 십 또는 열이라고 읽어요.'));
  put(); assert.ok(!has(box, '지금 11개'), '다 모으면 더 넣지 않는다');
  tap(box, '20개 모으기');
  for (let i = 0; i < 20; i += 1) put();
  assert.ok(has(box, '20은 이십 또는 스물이라고 읽어요.'));
  assert.equal(box.all(e => e.cls.has('bt-ten')).length, 2);
});

test('2관: 묶음 → 낱개 → 모두 차례로 표가 채워진다', () => {
  const { box, calls } = open(1);
  for (let k = 0; k < 3; k += 1) {
    const pic = box.all(e => e.cls.has('bt-board')).at(-1);
    const t = pic.all(e => e.cls.has('bt-ten')).length; const o = pic.all(e => e.cls.has('bt-one')).length;
    for (const v of [t, o, t * 10 + o]) tap(box, String(v));
    assert.deepEqual(box.all(e => e.cls.has('n50-cell-num')).slice(k * 3, k * 3 + 3).map(e => e.textContent), [t, o, t * 10 + o].map(String));
  }
  assert.ok(has(box, '한 판 끝!'));
  assert.deepEqual(calls.log.slice(0, 3).map(l => l[1]), ['g:n50-grid-tens', 'g:n50-grid-ones', 'g:n50-grid-all']);
});

const cardsOf = box => { const cols = box.all(e => e.cls.has('n50-col')); return cols.map(c => c.all(e => e.cls.has('n50-card'))); };
const lineCount = box => box.all(e => e.tag === 'line').length;
const valueOf = (card, col) => {
  if (col === 0) return card.all(e => e.cls.has('bt-ten')).length * 10 + card.all(e => e.cls.has('bt-one')).length;
  if (col === 2) return Number(card.textContent);
  return C.POOL.find(n => [C.readSino(n), C.readNative(n)][col === 1 ? 0 : 1] === card.textContent);
};

test('3관: 다른 수·떨어진 줄은 이어지지 않고, 열두 줄을 이으면 마친다', () => {
  const { box, calls } = open(2);
  const cols = cardsOf(box);
  const find = (col, n) => cols[col].find(c => valueOf(c, col) === n);
  const nums = cols[2].map(c => valueOf(c, 2));
  find(0, nums[0]).click(); find(1, nums[1]).click();
  assert.ok(has(box, '같은 수를 나타내는 것끼리 이어요.'));
  find(0, nums[0]).click(); find(2, nums[0]).click();
  assert.ok(has(box, '바로 옆 줄끼리 이어요.'));
  assert.equal(lineCount(box), 0);
  for (const n of nums) for (const col of [0, 1, 2]) { find(col + 1, n).click(); find(col, n).click(); }
  assert.equal(lineCount(box), 12);
  assert.ok(has(box, '같은 수끼리 모두 이었어요!'));
  assert.deepEqual(calls.log.map(l => l[0]), ['wrong', 'done']);
  tap(box, '🔀 새 문제'); assert.equal(lineCount(box), 0);
});

test('3관 풀이 보기: 다 이어 보여 주지만 마친 것으로 세지 않고, 새 문제를 열면 멈춘다', () => {
  const pg = unitPage('number50', { child: 'minseo' });
  const q = []; pg.win.setTimeout = f => q.push(f);
  const box = pg.open(2);
  tap(box, '🎬 풀이 보기'); q.shift()(); tap(box, '🔀 새 문제');
  while (q.length) q.shift()();
  assert.equal(lineCount(box), 0);
  tap(box, '🎬 풀이 보기'); while (q.length) q.shift()();
  assert.equal(lineCount(box), 12);
  assert.ok(!has(box, '모두 이었어요!'));
  assert.ok(!pg.calls.log.some(l => l[0] === 'done'));
});

test('4관: 기차 빈칸 셋을 왼쪽부터 채우고, 두 수를 비교하면 한 판이 끝난다', () => {
  const { box, calls } = open(3);
  const cars = () => box.all(e => e.cls.has('n50-car'));
  const start = cars().findIndex(c => c.textContent !== '?');
  const first = Number(cars()[start].textContent) - start;
  for (let k = 0; k < 3; k += 1) { const at = cars().findIndex(c => c.cls.has('is-asking')); assert.equal(at, cars().findIndex(c => c.textContent === '?')); tap(box, String(first + at)); }
  assert.deepEqual(cars().map(c => c.textContent), [0, 1, 2, 3, 4, 5, 6].map(i => String(first + i)));
  for (const pick of [Math.max, Math.min]) {
    assert.match(lastQ(box), pick === Math.max ? /더 큰 수/ : /더 작은 수/);
    const nums = box.all(e => e.tag === 'button' && /^\d+$/.test(e.textContent)).slice(-2).map(e => Number(e.textContent));
    tap(box, String(pick(...nums)));
  }
  assert.ok(has(box, '한 판 끝!'));
  assert.deepEqual([...new Set(calls.log.map(l => l[1]))], ['g:n50-train', 'g:n50-bigger', 'g:n50-smaller']);
});

test('화면 파일: 퀴즈 단원, 상대 경로, 싣는 차례, 위아래 계단, 옛 코드가 남지 않음', () => {
  const pg = unitPage('number50');
  assert.equal(pg.config.key, 'n50');
  assert.equal(pg.config.labs.length, 4);
  assert.match(read(`${JS}number50-labs.js`), /grade: '1-1',\s+unit: '5\. 50까지의 수'/);
  const html = read(PAGE);
  for (const kind of ['script', 'style']) assertRelativeAssets(PAGE, kind, assetTags(html, kind).map(t => t.src).filter(s => !/^https?:/.test(s)));
  assertNoInlineStyleOrScript(html);
  assertLoadsInOrder(html, 'script', ['math_explorer-shell.js', 'math_squishy.js', 'math_explorer-quiz.js', 'math_explorer-ladder.js', 'base_ten-draw.js', 'number100-core.js', 'number50-core.js', 'number50-labs.js'].map(f => './js/' + f));
  assert.match(html, /href="number9\.html"/);
  assert.match(html, /href="number100\.html"/);
  assert.match(html, /mx-theme-n50 mx-grade1/);
  for (const f of ['js/math_number50.js', 'js/math_number50_stages.js', 'css/math_number50_stages.css']) assert.equal(fs.existsSync(new URL(`../kids/${f}`, import.meta.url)), false, f);
});
