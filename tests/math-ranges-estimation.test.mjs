// 5-2 수의 범위와 어림 탐험관 시험 (docs/math_5-2_ranges_spec.md): 문제 만들기, 다섯 관·살펴보기·교과서 보기를 실제로 눌러 보기. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { unitPage } from './explorer-page.mjs';
import { read, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/ranges_estimation.html';
const { win } = unitPage('ranges_estimation');
const C = win.RangeCore;
const num = t => Number(String(t).replace(/,/g, '').match(/[\d.]+/)[0]);
const UNIT = { '일의 자리까지': 1, '십의 자리까지': 10, '백의 자리까지': 100, '천의 자리까지': 1000, '소수 첫째 자리까지': 0.1, '소수 둘째 자리까지': 0.01 };
const unitOf = q => UNIT[Object.keys(UNIT).find(k => q.includes(k))];
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);
const FN = { 이상: (v, n) => v >= n, 이하: (v, n) => v <= n, 초과: (v, n) => v > n, 미만: (v, n) => v < n };
const fits = (text, v) => [...text.matchAll(/(\d+)(?: cm| kg| ℃|세)? (이상|이하|초과|미만)/g)].every(m => FN[m[2]](v, Number(m[1])));

function checkAnswer(p) {
  const q = p.question;
  const ans = p.answerText;
  if (/^(up|down)-/.test(p.kind)) {
    const f = p.kind.startsWith('up') ? Math.ceil : Math.floor;
    if (p.kind.endsWith('-back')) {
      const T = num(q.match(/나타내면 ([\d,]+)이 되는/)[1]);
      assert.equal(f(num(ans) / unitOf(q)) * unitOf(q), T);
      p.wrongs.forEach(w => assert.notEqual(f(num(w.token) / unitOf(q)) * unitOf(q), T));
    } else if (q.includes('몇 상자')) { const [n, k] = [...q.matchAll(/(\d+)개/g)].map(m => Number(m[1])); assert.equal(num(ans), f(n / k)); }
    else {
      const pack = q.match(/(\d+)(?:장|개)씩/);
      const n = num(pack ? q.match(/(\d+)(?:명|개를)/)[1] : q.match(/([\d,]+)(?:원|[을를])/)[1]);
      const u = pack ? Number(pack[1]) : unitOf(q) || 1000;
      assert.equal(num(ans), f(n / u) * u, q);
    }
    assert.doesNotMatch(q + ans, /\d\.\d/, '자연수만');
  } else if (p.kind.startsWith('set')) {
    const [from, to] = q.match(/^(\d+)부터 (\d+)까지/).slice(1).map(Number);
    const want = [];
    for (let v = from; v <= to; v += 1) if (fits(q, v)) want.push(v);
    assert.equal(ans, want.join(', '));
  } else if (p.kind === 'line') {
    assert.equal(ans, `${C.phrase(p.pic.range)}인 수`);
  } else if (p.kind === 'life') {
    assert.ok(fits(q, num(ans)), q + ans);
    p.wrongs.forEach(w => assert.ok(!fits(q, num(w.token)), q + w.token));
  } else if (p.kind === 'back') {
    const T = num(q.match(/나타내면 ([\d,]+)이 되는/)[1]);
    assert.equal(Math.round(num(ans) / unitOf(q)) * unitOf(q), T);
    p.wrongs.forEach(w => assert.notEqual(Math.round(num(w.token) / unitOf(q)) * unitOf(q), T));
  } else if (['int', 'dec', 'crowd'].includes(p.kind)) {
    const n = num(p.kind === 'crowd' ? q.match(/경기장에 ([\d,]+)명/)[1] : q);
    const u = unitOf(q);
    near(num(ans), Math.floor(n / u + 0.5 + 1e-9) * u);
  } else if (p.kind === 'up' || p.kind === 'down') {
    const f = p.kind === 'up' ? Math.ceil : Math.floor;
    if (q.includes('상자')) { const [n, k] = [...q.matchAll(/(\d+)개/g)].map(m => Number(m[1])); assert.equal(num(ans), f(n / k)); }
    else { const n = num(q.match(/([\d,]+)(?:원|[을를])/)[1]); const u = unitOf(q) || 1000; assert.equal(num(ans), f(n / u) * u); }
  } else assert.equal(p.kind, 'look');
}

test('문제: 정답이 맞고, 보기 셋이 서로 다르며, 첫 힌트가 있다', () => {
  const kinds = new Set();
  for (let i = 0; i < 700; i += 1) for (const n of [1, 2, 3, 4, 5]) for (const p of C.makeRound(n)) {
    kinds.add(p.kind);
    checkAnswer(p);
    const all = [p.answerText, ...p.wrongs.map(w => w.token)];
    assert.equal(new Set(all).size, 3, JSON.stringify(p));
    assert.doesNotMatch(JSON.stringify(p), /undefined|NaN|\d\.\d*0"/);
    p.wrongs.forEach(w => assert.ok(C.hintsOf(p)[w.mistake], `${p.kind} ${w.mistake}`));
    assert.doesNotMatch(p.explain, /미만예요|이하이에요|[2459]이라|[013678]라 /);
  }
  assert.deepEqual([...kinds].sort(), ['back', 'crowd', 'dec', 'down', 'down-back', 'down-life', 'down-num', 'int', 'life', 'line', 'look', 'set-ge', 'set-gt', 'set-le', 'set-lt', 'up', 'up-back', 'up-life', 'up-num']);
});

test('정답 자리: 크기 순서로 어느 한 자리에 몰리지 않는다', () => {
  const slot = {};
  for (let i = 0; i < 3000; i += 1) for (const n of [1, 2, 3, 4, 5]) for (const p of C.makeRound(n)) {
    if (/^(set|line|look)/.test(p.kind)) continue;
    const at = p.wrongs.filter(w => num(w.token) < num(p.answerText)).length;
    (slot[p.kind] ||= [0, 0, 0])[at] += 1;
  }
  for (const [kind, s] of Object.entries(slot)) {
    const sum = s[0] + s[1] + s[2];
    s.forEach(v => { assert.ok(v / sum > 0.15 && v / sum < 0.5, `${kind} ${s}`); });
  }
});

const btns = (box, t) => box.all(e => e.tag === 'button' && e.textContent === t);
const tap = (box, t) => { const b = btns(box, t).at(-1); assert.ok(b, t); b.click(); };
const has = (box, t) => box.all(e => e.textContent.includes(t)).length > 0;

// 만든 문제를 엿보며 화면에서 푼다
function open(i) {
  const pg = unitPage('ranges_estimation');
  const list = [];
  const make = pg.win.RangeCore.makeRound;
  pg.win.RangeCore.makeRound = n => { const r = make(n); list.push(...r); return r; };
  return { ...pg, list, box: pg.open(i) };
}

test('다섯 관: 문제 셋을 풀면 한 판이 끝나고 기록이 남는다', () => {
  for (const i of [0, 1, 2, 3, 4]) {
    const { box, list, calls } = open(i);
    list.slice(0, 3).forEach(p => tap(box, p.answerText));
    assert.ok(has(box, '한 판 끝!'), `${i + 1}관`);
    assert.deepEqual(calls.log.map(l => l[1]), list.slice(0, 3).map(p => `g:range-${p.kind}`));
  }
});

test('1관: 처음 틀리면 힌트와 수직선이 나오고, 같은 유형을 한 번 더 만난다', () => {
  const { box, list, calls } = open(0);
  const boards = () => box.all(e => e.cls.has('re-dot')).length;
  assert.equal(boards(), 0);
  tap(box, list[0].wrongs[0].token);
  assert.ok(has(box, '기준이 되는 수도 들어가는지'));
  assert.equal(boards(), 1);
  list.slice(0, 3).forEach(p => tap(box, p.answerText));
  assert.ok(has(box, '한 번 더!'));
  assert.equal(calls.log[0][1], `g:range-${list[0].kind}`);
});

test('수직선 그림: 들어가는 끝은 속이 찬 점, 빠지는 끝은 빈 점이다', () => {
  const pg = unitPage('ranges_estimation');
  const box = pg.open(0);
  tap(box, '🔍 수직선으로 살펴보기');
  for (const s of pg.win.RangeLabs.SCENES) {
    tap(box, `${s.icon} ${s.name}`);
    const peek = box.all(e => e.cls.has('mx-peek-box'))[0];
    const dots = peek.all(e => e.cls.has('re-dot')).map(e => e.cls.has('is-in'));
    assert.deepEqual(dots, [s.range.min, s.range.max].filter(Boolean).map(e => e.closed));
    for (const n of s.cards) {
      const b = peek.all(e => e.tag === 'button' && e.textContent === String(n))[0];
      b.click();
      assert.equal(b.cls.has('is-in'), fits(s.name, n), `${s.name} ${n}`);
    }
  }
  assert.ok(!pg.calls.log.length, '살펴보기는 기록하지 않는다');
});

test('4관 살펴보기: 자리마다 고른 숫자로 반올림한 수를 보여 준다', () => {
  const pg = unitPage('ranges_estimation');
  const box = pg.open(3);
  tap(box, '🔍 언덕에서 굴려 보기');
  const big = () => box.all(e => e.cls.has('re-big'))[0].textContent;
  const digit = d => box.all(e => e.cls.has('re-digits'))[0].all(e => e.textContent === String(d))[0].click();
  assert.equal(big(), '228 → 230');
  for (const [name, d, want] of [['십의 자리까지', 4, '224 → 220'], ['백의 자리까지', 5, '258 → 300'], ['천의 자리까지', 6, '24,682 → 25,000'], ['소수 첫째 자리까지', 4, '3.74 → 3.7'], ['소수 첫째 자리까지', 5, '3.75 → 3.8']]) {
    tap(box, name); digit(d);
    assert.equal(big(), want);
  }
});

test('5관 살펴보기: 상자는 올림, 지폐는 버림, 관중은 반올림. 틀린 입력은 안내만 한다', () => {
  const pg = unitPage('ranges_estimation');
  const box = pg.open(4);
  tap(box, '🔍 상자·지폐·관중 살펴보기');
  const bigs = () => box.all(e => e.cls.has('re-big')).map(e => e.textContent);
  assert.deepEqual(bigs(), ['📦 36상자가 있어야 해요', '💵 18,000원까지 바꿔요', '📰 약 25,000명이 왔어요']);
  tap(box, '100개씩'); tap(box, '10,000원 지폐'); tap(box, '백의 자리까지');
  assert.deepEqual(bigs(), ['📦 4상자가 있어야 해요', '💵 10,000원까지 바꿔요', '📰 약 24,700명이 왔어요']);
  const input = box.all(e => e.cls.has('re-input'))[0];
  input.value = '400'; input.on.input();
  assert.equal(bigs()[0], '📦 4상자가 있어야 해요');
  assert.ok(has(box, '남는 배지가 없어요.'));
  for (const bad of ['', '0', '99999']) { input.value = bad; input.on.input(); assert.match(bigs()[0], /1부터 9,999까지/); }
});

test('2·3관: 한 가지 방법만, 자연수만 나온다. 0이 든 수와 남는 수가 없는 수도 나온다', () => {
  for (const [n, way] of [[2, 'up'], [3, 'down']]) {
    let zero = 0; let exact = 0; let flat = 0;
    for (let i = 0; i < 1500; i += 1) {
      const round = C.makeRound(n);
      assert.equal(round.length, 3);
      for (const p of round) {
        assert.ok(p.kind.startsWith(way + '-'), p.kind);
        if (!p.pic) continue;
        if (/0[1-9]/.test(String(p.pic.n))) zero += 1;
        if (p.pic.n % p.pic.unit === 0) exact += 1;
        else if (C.round(p.pic.n, p.pic.unit) !== C[way](p.pic.n, p.pic.unit)) flat += 1;
      }
    }
    assert.ok(zero > 300 && exact > 60 && flat > 1500, `${way} ${zero} ${exact} ${flat}`);
  }
});

test('2·3관: 뜻이 늘 보이고, 틀리면 남는 수를 갈라 보여 주되 답은 적지 않는다', () => {
  for (const [i, word] of [[1, '올림'], [2, '버림']]) {
    const { box, list } = open(i);
    assert.ok(has(box, `${word}: 구하려는 자리 아래 수를`));
    tap(box, list[0].wrongs[0].token);
    const pic = box.all(e => e.cls.has('re-split')).at(-1);
    assert.match(pic.textContent, /아래에 .*(남아요|남는 수가 없어요)/);
  }
});

test('자리 아래 가르기 그림과 살펴보기', () => {
  const pg = unitPage('ranges_estimation');
  const box = pg.open(1);
  tap(box, '🔍 자리를 바꿔 살펴보기');
  const part = c => box.all(e => e.cls.has(c))[0].textContent;
  const seen = () => [part('re-split-keep'), part('re-split-rest'), part('re-split-talk'), part('re-big')];
  assert.deepEqual(seen(), ['2,0', '45', '백의 자리 아래에 45가 남아요', '2,045 → 2,100']);
  tap(box, '천의 자리까지');
  assert.deepEqual(seen(), ['2,', '045', '천의 자리 아래에 45가 남아요', '2,045 → 3,000']);
  tap(box, '십의 자리까지');
  assert.deepEqual(seen(), ['2,04', '5', '십의 자리 아래에 5가 남아요', '2,045 → 2,050']);
});

test('관을 끼워 넣어도 옛 2·3관의 ✅ 이름표가 그대로다', () => {
  const { config } = unitPage('ranges_estimation');
  assert.deepEqual([...config.labs.map(l => l.title)], ['1관 수의 범위', '2관 올림', '3관 버림', '4관 반올림 언덕', '5관 올림·버림·반올림']);
  assert.deepEqual([config.labs[3].id, config.labs[4].id], ['2관 반올림 언덕', '3관 올림·버림·반올림']);
  assert.match(read(PAGE), /id="mxTotal">5</);
});

test('교과서 보기: 쪽을 넘기고 닫는다. 사진 13장이 모두 있다', () => {
  const pg = unitPage('ranges_estimation');
  const n = pg.nodes;
  n.reBookOpen.click();
  assert.equal(n.reBook.hidden, false);
  assert.equal(n.reBookCount.textContent, '1 / 13');
  assert.equal(n.reBookPrev.disabled, true);
  for (let i = 0; i < 12; i += 1) n.reBookNext.click();
  assert.equal(n.reBookCount.textContent, '13 / 13');
  assert.equal(n.reBookNext.disabled, true);
  n.reBookClose.click();
  assert.equal(n.reBook.hidden, true);
  for (const [f] of pg.win.RangeLabs.PAGES) assert.ok(fs.existsSync(new URL(`../kids/subjects/math/images/minsu/5-2/1/${f}.jpg`, import.meta.url)), f);
});

test('화면 파일: 퀴즈 단원, 상대 경로, 싣는 차례, 동화책 연결, 옛 코드가 남지 않음', () => {
  assert.match(read(`${JS}ranges_estimation-labs.js`), /grade: '5-2',\s+unit: '1\. 수의 범위와 올림, 버림, 반올림'/);
  const html = read(PAGE);
  for (const kind of ['script', 'style']) assertRelativeAssets(PAGE, kind, assetTags(html, kind).map(t => t.src).filter(s => !/^https?:/.test(s)));
  assertNoInlineStyleOrScript(html);
  assertLoadsInOrder(html, 'script', ['math_explorer-shell.js', 'math_squishy.js', 'math_explorer-quiz.js', 'math_explorer-ladder.js', 'math_practice-tab.js', 'math_choice-slots.js', 'ranges_estimation-core.js', 'ranges_estimation-draw.js', 'ranges_estimation-labs.js'].map(f => './js/' + f));
  assert.match(html, /href="math_multiverse_storybook\.html"/);
  assert.match(read('kids/subjects/math/math_multiverse_storybook.html'), /href="ranges_estimation\.html"/);
  assert.equal(fs.existsSync(new URL(`../${JS}ranges_estimation-main.js`, import.meta.url)), false);
});
