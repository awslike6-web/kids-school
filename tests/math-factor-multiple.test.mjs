// 5-1 약수와 배수 탐험관 시험 (docs/math_5-1_factor_spec.md): 계산 부품 FactorMultCore, 그리기 순수 함수 FactorMultDraw, 화면 파일, 퀴즈 자료
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';

function load(files) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  for (const f of files) vm.runInContext(read(f), sandbox, { filename: f });
  return sandbox.window;
}
const W = load([`${JS}factor_multiple-core.js`, `${JS}factor_multiple-draw.js`]);
const C = W.FactorMultCore;
const D = W.FactorMultDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 시험 쪽에서 따로 세는 셈 (코어를 믿지 않음)
const facs = (n) => { const r = []; for (let d = 1; d <= n; d += 1) if (n % d === 0) r.push(d); return r; };
const g = (a, b) => (b ? g(b, a % b) : a);
const l = (a, b) => (a * b) / g(a, b);
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const num = (t) => { const m = /^(\d+)(개|명|분|일)?$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
const pairOf = (t) => { const m = /^(\d+)[과와] (\d+)$/.exec(t); return m ? [Number(m[1]), Number(m[2])] : null; };
const listOf = (t) => (/^\d+(, \d+)+$/.test(t) ? t.split(', ').map(Number) : null);
const isPrime = (n) => facs(n).length === 2;

test('순수 함수', () => {
  for (let n = 1; n <= 100; n += 1) {
    assert.deepEqual(Array.from(D.factorsOf(n)), facs(n), `factorsOf ${n}`);
    assert.deepEqual(Array.from(C.factorsOf(n)), facs(n), `core factorsOf ${n}`);
  }
  for (let a = 2; a <= 60; a += 1) for (let b = 2; b <= 24; b += 1) {
    assert.equal(D.gcd(a, b), g(a, b));
    assert.equal(C.gcd(a, b) * C.lcm(a, b), a * b, `gcd × lcm = 곱 ${a},${b}`);
  }
  assert.deepEqual(Array.from(D.multiplesOf(7, 4)), [7, 14, 21, 28]);
  assert.deepEqual(Array.from(D.smallPairs(12), (p) => Array.from(p)), [[1, 12], [2, 6], [3, 4]]);
  const lay = D.divideLayout(14, 4);
  assert.equal(lay.groups, 3);
  assert.equal(lay.left, 2);
  assert.equal(D.isFactor(4, 12), true);
  assert.equal(D.isMultiple(12, 5), false);
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
  assert.match(C.hintFor('upper-include', { upper: 50 }), /50/, 'upper-include 힌트에 실제 상한');
});

test('문제 seed 300개: 정답 검산·범위·글 길이', () => {
  const seen = { relNone: 0, sayNone: 0, tools: new Set() };
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 30, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 40, `${tag} fact 길이 ${p.fact}`);
      if (p.explain) assert.match(p.explain, /(이에요|예요|아니에요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
      assert.doesNotMatch(p.question + (p.fact || '') + (p.explain || ''), /\d\s*번(?!째)/, `${tag} 숫자+번`);
      const v = num(p.answerText);
      if (kind === 'factor-divide') {
        assert.equal(p.mode, 'play', tag);
        assert.ok(p.n >= 12 && p.n <= 36 && !isPrime(p.n) && Math.sqrt(p.n) % 1 !== 0 && facs(p.n).length >= 4, `${tag} n ${p.n}`);
        assert.equal(v, facs(p.n).length, tag);
      }
      if (kind === 'factor-pick') { assert.ok(p.n % v === 0, `${tag} 정답이 약수`); assert.ok(!isPrime(p.n), `${tag} 합성수`); }
      if (kind === 'factor-list') assert.deepEqual(listOf(p.answerText), facs(p.n), `${tag} 줄`);
      if (kind === 'multiple-nth' || kind === 'multiple-pick' || kind === 'multiple-count') assert.ok(p.a >= 3 && p.a <= 12, `${tag} 기준 ${p.a}`);
      if (kind === 'multiple-nth') assert.ok(v % p.a === 0 && v <= 100, `${tag} ${v}`);
      if (kind === 'multiple-pick') assert.ok(v % p.a === 0, `${tag} 정답이 배수`);
      if (kind === 'multiple-count') {
        assert.ok(p.upper % p.a !== 0, `${tag} 상한이 나누어떨어짐`);
        assert.equal(v, Math.floor(p.upper / p.a), tag);
      }
      if (kind === 'relation-mul' && p.answerText === '둘 다 아니에요') seen.relNone += 1;
      if (kind === 'relation-say' && /사이가 아니에요/.test(p.answerText)) seen.sayNone += 1;
      if (kind === 'relation-pair') { const [x, y] = pairOf(p.answerText); assert.ok(y % x === 0 || x % y === 0, `${tag} 관계`); }
      if (kind === 'cf-count') assert.equal(v, facs(g(p.a, p.b)).length, tag);
      if (kind === 'gcd-find' || kind === 'gcd-plain' || kind === 'gcd-story') assert.equal(v, g(p.a, p.b), tag);
      if (kind === 'gcd-find' || kind === 'cf-count') assert.ok(facs(g(p.a, p.b)).length >= 3, `${tag} 공약수 3개 이상`);
      if (kind === 'gcd-plain') assert.ok(p.a <= 24 && p.b <= 24, `${tag} 작은 쌍`);
      if (kind === 'lcm-find' || kind === 'cm-first' || kind === 'lcm-story') { assert.equal(v, l(p.a, p.b), tag); assert.ok(v <= 72, tag); }
      if (kind === 'cm-first') {
        const big = Math.max(p.a, p.b);
        assert.ok(v <= big * 8, `${tag} 배수 줄 8개 안`);
        assert.equal(p.rows.length, 1, `${tag} 큰 수 배수 줄 하나`);
      }
      if (kind === 'cm-nth') assert.ok(l(p.a, p.b) <= 24 && v % l(p.a, p.b) === 0, tag);
      if (kind === 'which-tool') seen.tools.add(p.answerText);
      if (p.order) assert.ok(p.order.includes(p.answerText), `${tag} 고정 보기에 정답`);
    }
  }
  assert.ok(seen.relNone > 0, 'relation-mul: 둘 다 아니에요 정답도 나옴');
  assert.ok(seen.sayNone > 0, 'relation-say: 사이가 아니에요 정답도 나옴');
  assert.equal(seen.tools.size, 3, 'which-tool: 셋이 모두 정답');
});

test('오답 seed 300개: 2개·다름·뜻·찍기 틈', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = C.wrongChoices(p, rng);
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      for (const w of wrongs) assert.ok(w.mistake, `${tag} 오개념 이름`);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      if (p.order) for (const t of all) assert.ok(p.order.includes(t), `${tag} 고정 보기 밖 ${t}`);
      if (kind === 'factor-pick') for (const w of wrongs) assert.ok(p.n % num(w.text) !== 0, `${tag} 오답이 약수 ${w.text}`);
      if (kind === 'multiple-pick') for (const w of wrongs) assert.ok(num(w.text) % p.a !== 0, `${tag} 오답이 배수 ${w.text}`);
      if (kind === 'factor-list') {
        const k = listOf(p.answerText).length;
        for (const w of wrongs) { const li = listOf(w.text); assert.equal(li.length, k, `${tag} 줄 길이`); assert.notDeepEqual(li, facs(p.n)); }
      }
      if (kind === 'relation-pair') for (const w of wrongs) { const [x, y] = pairOf(w.text); assert.ok(y % x !== 0 && x % y !== 0, `${tag} 오답이 관계 ${w.text}`); }
      if (kind === 'gcd-story') for (const w of wrongs) assert.ok(num(w.text) < Math.max(p.a, p.b), `${tag} 큰 오답 ${w.text}`);
      if ((kind === 'lcm-find' || kind === 'lcm-story') && g(p.a, p.b) === 1) for (const w of wrongs) assert.notEqual(w.mistake, 'product', tag);
      const vals = all.map(num);
      if (vals.every((x) => x !== null) && kind !== 'factor-pick' && kind !== 'multiple-pick') {
        for (const x of vals) assert.ok(x >= 1 && x <= 300, `${tag} 수 보기 범위 ${x}`);
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
      for (const w of wrongs) assert.ok(C.hintFor(w.mistake, p).length <= 20, `${tag} 힌트 ${w.mistake}`);
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('한 판·연습 마당', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.deepEqual(Array.from(round, (p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.ok(!r7.some((p) => p.kind === 'factor-divide'), '연습 마당에 놀이 없음');
    const labOf = (k) => Number(Object.keys(C.LAB_KINDS).find((lab) => lab !== '7' && C.LAB_KINDS[lab].includes(k)));
    const labs = r7.map((p) => labOf(p.kind));
    assert.deepEqual(labs, [...labs].sort((a, b) => a - b), '관 차례');
    assert.deepEqual(labs, [1, 1, 2, 2, 3, 3, 4, 4, 5, 6], `배분 ${labs}`);
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 5-1·계단 칩', () => {
  const file = 'kids/subjects/math/factor_multiple.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'factor_multiple-draw', 'factor_multiple-core', 'factor_multiple-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'fm51');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_factor_multiple.css'], 'fm51');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'fm51');
  assert.match(html, /<body class="mx-theme-fm51">/);
  for (const h of ['multiply_divide.html', 'division_factors.html', 'fraction_reduce.html']) assert.match(html, new RegExp(`href="${h.replace('.', '\\.')}"`), h);
  assert.match(read('kids/subjects/math/fraction_reduce.html'), /href="factor_multiple\.html"/, '약분과 통분 화면의 아래 계단 칩');
  assert.equal(read('kids/subjects/math/math.html').split('href="factor_multiple.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}factor_multiple-core.js`, `${JS}factor_multiple-draw.js`, `${JS}factor_multiple-labs.js`, 'kids/css/math_factor_multiple.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}factor_multiple-labs.js`);
  assert.match(labs, /grade:\s*'5-1'/);
  assert.match(labs, /'2\. 약수와 배수'/);
  for (const f of [`${JS}factor_multiple-draw.js`, `${JS}factor_multiple-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('5-1 약수와 배수 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_5-1_2.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '5-1');
  assert.equal(data.unit, '2. 약수와 배수');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 50, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
    assert.doesNotMatch(it.explanation, /는 거예요/, `${it.title} 「는 거예요」`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
