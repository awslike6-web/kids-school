// 4-1 큰 수 탐험관 시험 (docs/math_3-4_move_spec.md §7): 쉼표·한글 단위 읽기, 문제·보기·힌트, 한 판의 짜임,
// 실제 화면(자리 누르기·틀린 유형 다시·그림·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/big_numbers.html';
const N = 400;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'big_numbers-core', 'big_numbers-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const C = W.BigNumCore;
const P = W.BigNumPractice;
const digitAt = (n, exp) => Math.floor(n / 10 ** exp) % 10;

// 글 → 수 (화면 코드와 따로 만든 거꾸로 읽기): 「25억 300만」·「2,503,000,000」·「35만 원」·「1만씩」
function num(text) {
  const t = text.replace(/씩|원|개|명/g, '').trim();
  if (/^[\d,]+$/.test(t)) { assert.match(t, /^\d{1,3}(,\d{3})*$|^\d{1,4}$/, text); return Number(t.replaceAll(',', '')); }
  const unit = { 조: 1e12, 억: 1e8, 만: 1e4, '': 1 }; let last = Infinity; let sum = 0;
  for (const part of t.split(' ')) { const [, d, u] = /^(\d{1,4})([조억만]?)$/.exec(part) || assert.fail(text); assert.ok(unit[u] < last, text); last = unit[u]; sum += d * last; }
  return sum;
}

test('쉼표와 한글 단위 읽기 (교과서 표기: 5억 4000만)', () => {
  assert.equal(C.comma(0), '0');
  assert.equal(C.comma(999), '999');
  assert.equal(C.comma(34000), '34,000');
  assert.equal(C.comma(1000000000000000), '1,000,000,000,000,000');
  assert.equal(C.korean(85000), '8만 5000');
  assert.equal(C.korean(540000000), '5억 4000만');
  assert.equal(C.korean(2300000000000), '2조 3000억');
  assert.equal(C.korean(2503000000), '25억 300만');
  assert.equal(C.korean(100000000), '1억');
  assert.equal(C.korean(7), '7');
  assert.throws(() => C.korean(10 ** 16));
});

test('자리 이름: 일의 자리부터 천조의 자리까지', () => {
  assert.equal(C.PLACES.length, 16);
  C.PLACES.forEach((p, i) => assert.equal(p.exp, 15 - i));
  assert.deepEqual([0, 4, 7, 8, 12].map(C.placeName), ['일의 자리', '만의 자리', '천만의 자리', '억의 자리', '조의 자리']);
});

// ───────── 값으로 답하는 문제 ─────────

// 문제에 적힌 글로 다시 계산한 정답
const ANSWER = {
  read: p => num(p.show.text),
  write: p => num(p.show.text),
  value: p => { const d = /숫자 (\d)/.exec(p.question)[1]; const s = String(num(p.show.text)); assert.equal(s.split(d).length, 2, '한 번만 나오는 숫자'); return d * 10 ** (s.length - 1 - s.indexOf(d)); },
  make: p => [...p.question.matchAll(/(\d+)이 (\d)개/g)].reduce((a, m) => a + m[1] * m[2], 0),
  tens: p => { const m = /^(.+?)[이가] (\d+)개인/.exec(p.question); return num(m[1]) * m[2]; },
  next: p => jump(p, 1),
  back: p => jump(p, -1),
  step: p => num(p.show.values[1]) - num(p.show.values[0]),
  story: p => { const m = /(\d[\d만억 ]*?) ?[원개명]/g; const [st, mo] = [...p.question.matchAll(m)].map(x => num(x[1])); return st + mo * /(\d)[달일] 더/.exec(p.question)[1]; }
};
function jump(p, dir) {
  const { values, blank } = p.show; const all = values.map((v, i) => (i === blank ? num(p.answerText) : num(v)));
  const gap = all[1] - all[0]; assert.ok(blank >= 2 && gap * dir > 0);
  all.slice(1).forEach((v, i) => assert.equal(v - all[i], gap, values.join(' ')));
  p.wrongs.forEach(w => assert.ok(!values.includes(w.token), '띠에 보이는 수는 보기에 없다'));
  const exp = Math.round(Math.log10(Math.abs(gap))); assert.equal(digitAt(all[blank - 1], exp) === (dir > 0 ? 9 : 0), p.crossed);
  return all[blank - 1] + gap;
}

function checkHints(p, tag) {
  const hints = P.hintsOf(p);
  for (const x of p.wrongs) {
    const h = hints[x.mistake];
    assert.ok(h && h.length <= 26, `${tag} ${x.mistake}`);
    assert.ok(!W.MathDrill.tells(h, p.answerText), `${tag} 힌트 「${h}」`);
  }
  assert.doesNotMatch(p.explain + p.question, /\(이\)|undefined|NaN|[{}]|\d번째 보기/, tag);
}

const FIRST = { read: 'gap', write: 'pad', value: 'unit', make: 'skip', next: 'drop' };
for (const kind of Object.keys(ANSWER)) {
  test(`${kind}: 정답이 글로 다시 계산한 값과 같고, 보기 값이 다 다르고, 정답 자리가 고르고, 첫 힌트가 답을 말하지 않는다`, () => {
    const rng = seeded(kind.length * 31 + kind.charCodeAt(1)); const pos = [0, 0, 0]; const seen = new Set(); let first = 0; let crossed = 0;
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const tag = `${kind} 「${p.question}」 ${p.answerText} / ${p.wrongs.map(w => w.token)}`;
      const a = num(p.answerText); const w = p.wrongs.map(x => num(x.token));
      assert.equal(p.kind, kind); assert.equal(a, ANSWER[kind](p), tag);
      assert.equal(new Set([a, ...w]).size, 3, tag); assert.ok([a, ...w].every(v => v > 0 && v < 1e16), tag);
      pos[w.filter(x => x < a).length] += 1;
      if (p.wrongs.some(x => x.mistake === FIRST[kind])) first += 1;
      if (p.crossed) crossed += 1;
      checkHints(p, tag); assert.ok(p.explain.includes(p.answerText), `${tag} ${p.explain}`);
      seen.add((p.show ? JSON.stringify(p.show) : '') + p.question);
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `정답 자리 ${pos}`);
    if (FIRST[kind]) assert.ok(first / N > 0.25, `${FIRST[kind]} ${first}`);
    if (kind === 'next' || kind === 'back') assert.ok(crossed / N > 0.4 && crossed / N < 0.6, `넘어감 ${crossed}`);
    assert.ok(seen.size >= (kind === 'tens' ? 25 : 100), `${seen.size}가지`);
  });
}

test('read·write: 절반쯤은 뒤 묶음이 네 자리를 다 채우지 않고, 조까지 나온다', () => {
  const rng = seeded(41); let short = 0; const units = new Set();
  for (let i = 0; i < 1000; i += 1) { const t = P.makeProblem('read', rng).answerText; const [a, b] = t.split(' '); units.add(a.at(-1)); if (parseInt(b, 10) < 1000) short += 1; }
  assert.ok(short > 400 && short < 600, String(short)); assert.deepEqual([...units].sort(), ['만', '억', '조']);
});

// ───────── 자리 누르기·크기 비교 ─────────

test('place: 물은 자리가 수 안에 있고, 힌트는 같은 묶음인지에 따라 다르다', () => {
  const rng = seeded(42); const places = new Set();
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('place', rng); const exp = [...Array(16).keys()].find(e => C.placeName(e) === p.answerText); const s = String(p.n);
    assert.ok(exp >= 3 && exp < s.length); assert.ok(p.question.startsWith(p.answerText) && p.explain.includes(`숫자는 ${s.at(-1 - exp)}`), p.explain);
    for (let e = 0; e < s.length; e += 1) if (e !== exp) { const h = P.tapHint(p, C.placeName(e)); assert.ok(h.length <= 26); assert.equal(h.startsWith('묶음은 맞아요'), Math.floor(e / 4) === Math.floor(exp / 4)); }
    places.add(exp);
  }
  assert.ok(places.size >= 9);
});

test('sign: 한쪽은 숫자·한쪽은 한글 단위, 기호가 맞고 셋이 고르게 답이 된다', () => {
  const rng = seeded(43); const count = { '>': 0, '<': 0, '=': 0 };
  for (let i = 0; i < 1200; i += 1) {
    const p = P.makeProblem('sign', rng); const { a, b } = p.show; assert.equal([a, b].filter(t => /^[\d,]+$/.test(t) && t.length > 4).length, 1, `${a} ${b}`);
    assert.equal(p.answerText, num(a) > num(b) ? '>' : num(a) < num(b) ? '<' : '='); assert.deepEqual([...p.order], ['>', '<', '=']);
    assert.ok(a.length + b.length <= 28, `${a} ${b}`); count[p.answerText] += 1; checkHints(p, a + b);
  }
  for (const n of Object.values(count)) assert.ok(n > 300 && n < 500, JSON.stringify(count));
});

test('most: 정답이 정말 가장 크거나 작고, 앞 숫자만 보거나 자릿수만 세어서는 다 맞지 않는다', () => {
  const rng = seeded(44); let lead = 0; let sameLen = 0; let big = 0;
  for (let i = 0; i < 1000; i += 1) {
    const p = P.makeProblem('most', rng); const all = [p.answerText, ...p.wrongs.map(w => w.token)]; const v = all.map(num); const f = p.question.includes('큰') ? Math.max : Math.min;
    assert.equal(new Set(v).size, 3); assert.equal(v[0], f(...v)); assert.deepEqual([...p.list].sort((x, y) => x - y), [...v].sort((x, y) => x - y));
    const heads = v.map(n => +String(n)[0]); if (heads[0] === f(...heads) && heads.filter(h => h === heads[0]).length === 1) lead += 1;
    if (new Set(v.map(n => String(n).length)).size === 1) sameLen += 1; if (p.question.includes('큰')) big += 1;
    checkHints(p, all.join()); assert.ok(p.explain.includes(p.answerText));
  }
  assert.ok(lead < 50, `앞 숫자 ${lead}`); assert.ok(sameLen > 180 && sameLen < 320, `자릿수 같음 ${sameLen}`); assert.ok(big > 400 && big < 600);
});

test('digit: 0부터 9까지 다 넣어 보면 정답이 들어갈 수 있는 끝 수이고, 아랫자리에 따라 갈린다', () => {
  const rng = seeded(45); const pos = [0, 0, 0]; let same = 0;
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('digit', rng); const [l, op, r] = p.show.text.split(' '); const right = num(r); assert.equal(l.length, r.length);
    const ok = [...Array(10).keys()].filter(d => { const v = num(l.replace('□', d)); assert.notEqual(v, right); return op === '<' ? v < right : v > right; });
    assert.equal(p.question.includes('큰'), op === '<'); assert.equal(Number(p.answerText), op === '<' ? Math.max(...ok) : Math.min(...ok), p.show.text);
    p.wrongs.forEach(w => assert.equal(w.mistake, ok.includes(Number(w.token)) ? 'more' : 'over'));
    if (r[l.indexOf('□')] === p.answerText) same += 1;
    pos[p.wrongs.filter(w => Number(w.token) < Number(p.answerText)).length] += 1; checkHints(p, p.show.text);
  }
  assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, String(pos)); assert.ok(same > N * 0.35 && same < N * 0.65, String(same));
});

test('한 판: 5·4·4문제, 2관은 앞으로와 거꾸로 가운데 하나만 자리가 넘어간다', () => {
  const rng = seeded(46); const kinds = new Set(); let up = 0;
  for (let i = 0; i < N; i += 1) {
    const [a, b, c] = [1, 2, 3].map(l => [...P.makeRound(l, rng)]); [...a, ...b, ...c].forEach(p => kinds.add(p.kind));
    assert.deepEqual([a.length, b.length, c.length], [5, 4, 4]);
    assert.notEqual(b[0].crossed, b[1].crossed); if (b[0].crossed) up += 1;
  }
  assert.ok(up > N * 0.4 && up < N * 0.6); assert.equal(kinds.size, 13);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
const exact = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent === t).at(-1);
function open(lab, kinds) {
  const pg = unitPage('big_numbers'); const Q = pg.win.BigNumPractice;
  pg.asks = []; pg.round = null;
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); return ask(ui, o); };
  const make = Q.makeRound; Q.makeRound = l => { pg.round = kinds ? kinds.map(k => Q.makeProblem(k)) : make(l); return pg.round; };
  pg.box = pg.open(lab);
  return pg;
}
const answer = pg => exact(pg.box, pg.asks.at(-1).answer).click();
const places = box => box.all(e => e.tag === 'button' && e.cls.has('bn-cell'));
const tap = (box, name) => places(box).find(b => b.dataset.place === name);
const names = box => box.all(e => e.cls.has('bn-group-name')).map(e => e.textContent).filter(Boolean);
const peekOf = pg => { const wrap = pg.box.querySelector('.mx-peek'); assert.equal(wrap.children.length, 1, '접혀 있음'); wrap.children[0].click(); return wrap.children[1]; };

test('세 관 모두 연습이 먼저이고 접힌 살펴보기가 있으며, 첫 판을 끝내면 한 판 더가 나온다', () => {
  [5, 4, 4].forEach((all, lab) => {
    const pg = open(lab); assert.ok(pg.box.querySelector('.mx-peek'));
    if (lab === 0) tap(pg.box, pg.round[0].answerText).click();
    for (let i = lab === 0 ? 1 : 0; i < all; i += 1) { assert.equal(pg.asks.length, lab === 0 ? i : i + 1); answer(pg); }
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`);
  });
});

test('자리 누르기: 묶음 이름은 첫 오답 뒤에만 보이고, 도와줘요 뒤에 반짝이며, 틀리면 판 끝에 다시 나온다', () => {
  const pg = open(0, ['place', 'read']); const p = pg.round[0]; const L = look(pg.box);
  assert.equal(places(pg.box).length, String(p.n).length); assert.deepEqual(names(pg.box), []);
  const other = places(pg.box).find(b => b.dataset.place !== p.answerText).dataset.place; tap(pg.box, other).click();
  assert.ok(names(pg.box).includes('일')); assert.ok(L.hint().includes(pg.win.BigNumPractice.tapHint(p, other))); assert.equal(places(pg.box).filter(b => b.cls.has('mx-glow')).length, 0);
  assert.equal(tap(pg.box, other).disabled, true);
  L.help().click(); assert.deepEqual(places(pg.box).filter(b => b.cls.has('mx-glow')).map(b => b.dataset.place), [p.answerText]);
  tap(pg.box, p.answerText).click(); answer(pg);
  const again = places(pg.box).filter(b => !b.disabled); assert.ok(again.length > 0, '판 끝에 자리 누르기가 다시');
  assert.deepEqual([...new Set(pg.calls.log.map(x => x[1]))], ['g:big4-place', 'g:big4-read']);
  assert.ok(pg.calls.log.some(x => x[0] === 'wrong' && x[2] === other));
});

test('도움 그림: 쓰기의 빈칸에는 숫자가 없고, 읽기와 비교는 문제의 수 그대로다', () => {
  const wrongPick = pg => { assert.ok(!pg.box.querySelector('.bn-cells') && !pg.box.querySelector('.bn-slots'), '처음에는 그림이 없다'); const o = pg.asks[0]; exact(pg.box, o.wrongs[0].token).click(); return pg.box.querySelector('.mx-later-pic'); };
  for (const kind of ['write', 'make']) { const pic = wrongPick(open(0, [kind])); assert.ok(pic.all(e => e.cls.has('is-empty')).length >= 5); assert.doesNotMatch(pic.textContent, /\d/); }
  const pg = open(0, ['read']); const digits = wrongPick(pg).all(e => e.cls.has('bn-cell')).map(e => e.textContent).join('');
  assert.equal(Number(digits), num(pg.round[0].show.text));
  const cmp = open(2, ['sign']); const rows = wrongPick(cmp).all(e => e.cls.has('bn-stack-row')); assert.deepEqual(rows.map(r => num(r.textContent.length > 4 ? r.textContent.replace(/(\d)(?=(\d{3})+$)/g, '$1,') : r.textContent)), [num(cmp.round[0].show.a), num(cmp.round[0].show.b)]);
  assert.equal(new Set(rows.map(r => r.children.length)).size, 1, '오른쪽 끝이 맞는다');
});

test('1관 살펴보기: 1만에서 네 번 모으면 1억, 다음은 1억에서 1조, 틀려도 연습에 적히지 않는다', () => {
  const pg = open(0, ['read']); const inner = peekOf(pg); assert.ok(inner.textContent.includes('1만 (0이 4개)'));
  for (let i = 0; i < 4; i += 1) live(inner, '10개 모으기').click();
  assert.ok(inner.textContent.includes('1억 (0이 8개)') && inner.textContent.includes('1000만이 10개인 수는?')); assert.equal(live(inner, '10개 모으기'), undefined);
  inner.all(e => e.tag === 'button' && /^\d+[만억조]$/.test(e.textContent) && e.textContent !== '1억')[0].click(); exact(inner, '1억').click();
  live(inner, '다른 수로').click(); assert.ok(inner.textContent.includes('1억 (0이 8개)'));
  for (let i = 0; i < 4; i += 1) live(inner, '10개 모으기').click(); assert.ok(inner.textContent.includes('1조 (0이 12개)'));
  answer(pg); assert.deepEqual(pg.calls.log.map(x => x[0]), ['done']);
});

test('2관 살펴보기: 99만에서 100만으로 갈 때 세 칸이 바뀌고, 3관은 답이 정해지면 멈춘다', () => {
  const inner = peekOf(open(1)); const marks = () => inner.all(e => e.cls.has('bn-cell') && e.cls.has('is-mark')).length;
  assert.ok(inner.textContent.includes('97만')); live(inner, '뛰기').click(); assert.equal(marks(), 1); live(inner, '뛰기').click();
  live(inner, '뛰기').click(); assert.equal(marks(), 3); live(inner, '뛰기').click(); assert.equal(live(inner, '뛰기'), undefined);
  const right = inner.all(e => e.tag === 'button' && ['100만', '1,000,000'].includes(e.textContent))[0]; right.click(); assert.ok(live(inner, '다른 수로'));
  const box = peekOf(open(2)); let n = 0; while (live(box, '다음 자리 견주기')) { live(box, '다음 자리 견주기').click(); n += 1; }
  assert.equal(n, 3, '524만·528만은 셋째 자리에서 갈린다');
  box.all(e => e.tag === 'button' && ['528만', '5,280,000'].includes(e.textContent))[0].click(); assert.ok(live(box, '다른 수로'));
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'big_numbers-core', 'big_numbers-practice', 'big_numbers-draw', 'big_numbers-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'big_numbers');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_big_numbers.css'], 'big_numbers');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'big_numbers');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /<span id="mxTotal">3<\/span>/, '관 수 표시');
  for (const f of [...js.filter(j => j.startsWith('big_numbers')).map((j) => `${JS}${j}.js`), 'kids/css/math_big_numbers.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="big_numbers.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 관 3개·퀴즈 학년 단원, innerHTML·기계음·UTC 날짜 없음', () => {
  const src = read(`${JS}big_numbers-labs.js`);
  assert.match(src, /key: 'bignum4'/);
  assert.match(src, /labs: \[tab1, tab2, tab3\]/);
  for (const t of ['1관 자릿값 계수기', '2관 뛰어 세기', '3관 크기 비교']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(read('kids/css/math_big_numbers.css').includes('.mx-theme-bignum4 .mx-btn[hidden] { display: none; }'));
  assert.ok(src.includes("grade: '4-1'") && src.includes("unit: '1. 큰 수'"));
  assert.doesNotMatch(src, /innerHTML/);
  assert.doesNotMatch(src, /speechSynthesis/);
  assert.doesNotMatch(src, /toISOString|toLocaleString/);
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·보기 번호 표현 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_4-1_1.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '4-1');
  assert.equal(d.unit, '1. 큰 수');
  assert.equal(d.items.length, 12);
  const answers = new Set();
  d.items.forEach((it, i) => {
    assert.equal(it.title.slice(0, 3), `Q${String(i + 1).padStart(2, '0')}`);
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3);
    assert.equal(new Set(it.choices).size, 3, `${it.title}: 보기 중복`);
    assert.ok([1, 2, 3].includes(it.answer), it.title);
    answers.add(it.answer);
    assert.doesNotMatch(it.explanation, /\d번은|보기 \d|[①②③④]/, `${it.title}: 보기 번호 표현`);
    assert.match(it.usage, /^4-1 1단원 · /);
    assert.ok(![it.question, ...it.choices, it.explanation].join(' ').includes('\n'), `${it.title}: 줄바꿈`);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
