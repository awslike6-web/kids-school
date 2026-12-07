// 6-1 분수의 나눗셈 탐험관 시험 (docs/math_6-1_fracdiv_spec.md): 계산 부품 FracDivCore, 그리기 순수 함수 FracDivDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}fraction_add-core.js`, `${JS}fraction_reduce-core.js`, `${JS}fraction_div-core.js`, `${JS}fraction_div-draw.js`]);
const C = W.FracDivCore;
const D = W.FracDivDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 시험 쪽에서 따로 하는 분수 셈 (코어를 믿지 않음): 분수 = [분자, 분모]
const g = (a, b) => (b ? g(b, a % b) : a);
const red = ([n, d]) => { const k = g(n, d); return [n / k, d / k]; };
const eq = (x, y) => x[0] * y[1] === y[0] * x[1];
const num = (x) => x[0] / x[1];
const batchim = (k) => k % 10 === 0 || [1, 3, 6, 7, 8].includes(k % 10);
const wa = (w) => (batchim(w) ? '과' : '와');
// 기약 대분수 글(정답 꼴)
function canon(q) {
  const [n, d] = red(q);
  if (n % d === 0) return String(n / d);
  if (n < d) return `${n}/${d}`;
  const w = Math.floor(n / d);
  return `${w}${wa(w)} ${n % d}/${d}`;
}
// 보기 글 → [분자, 분모] (자연수·진분수·가분수·대분수), 모양 → {w, n, d}
function parse(t) {
  t = String(t).trim();
  let m = /^(\d+)$/.exec(t);
  if (m) return { v: [Number(m[1]), 1], w: Number(m[1]), n: 0, d: 1, kind: 'whole' };
  m = /^(\d+)\/(\d+)$/.exec(t);
  if (m) { const n = Number(m[1]); const d = Number(m[2]); return { v: [n, d], w: 0, n, d, kind: n > d ? 'improper' : 'proper' }; }
  m = /^(\d+)[과와] (\d+)\/(\d+)$/.exec(t);
  if (m) {
    const w = Number(m[1]); const n = Number(m[2]); const d = Number(m[3]);
    assert.equal(t.includes(`${w}${wa(w)} `), true, `대분수 조사 ${t}`);
    return { v: [w * d + n, d], w, n, d, kind: 'mixed' };
  }
  return null;
}
const fv = (f) => [f.w * f.d + f.n, f.d];
const KINDS = [...new Set([...Object.values(C.LAB_KINDS).flat(), ...C.PRACTICE_KINDS].flatMap((k) => k.split('|')))];
const LAB_OF = {};
for (const [lab, list] of Object.entries(C.LAB_KINDS)) for (const k of list.flatMap((x) => x.split('|'))) LAB_OF[k] ??= Number(lab);
LAB_OF['fn-improper'] ??= 5;
const FORM_KINDS = { 'nat-improper-frac': 'improper', 'mixed-to-improper': 'improper', 'nat-improper': 'mixed', 'nat-improper-pic': 'mixed' };

// 종류마다 정답 값과 수 범위 (명세 §2·§4)
function expectOf(p) {
  const k = p.kind;
  if (k.startsWith('nat-')) {
    const { a, b } = p;
    assert.equal(g(a, b), 1, `${k} 서로소 ${a}, ${b}`);
    assert.ok(b >= 2 && b <= 9, `${k} 나누는 수 ${b}`);
    if (k === 'nat-unit-pic') assert.equal(a, 1);
    if (k === 'nat-proper-pic') assert.ok(a >= 2 && a <= 4 && a < b, `${k} ${a}`);
    if (k === 'nat-proper') assert.ok(a >= 2 && a < b, `${k} ${a}`);
    if (k === 'nat-improper-pic') assert.ok(b <= 4 && a > b && a <= 10, `${k} ${a}÷${b}`);
    if (k === 'nat-improper-frac') assert.ok(a > b && a <= 4 * b, `${k} ${a}`);
    if (k === 'nat-improper') { const q = Math.floor(a / b); assert.ok(q >= 1 && q <= 4 && a % b !== 0, `${k} 몫 ${q}`); }
    return k === 'nat-improper-frac' ? `${a}/${b}` : canon([a, b]);
  }
  const f = p.f;
  const n = p.n;
  assert.ok(n >= 2 && n <= 9, `${k} 나누는 수 ${n}`);
  if (k === 'mixed-to-improper') { assert.ok(f.w >= 1 && f.w <= 3); return `${f.w * f.d + f.n}/${f.d}`; }
  if (k === 'fn-to-mul') return `1/${n}`;
  if (k.startsWith('mixed-')) {
    assert.ok(f.w >= 1 && f.w <= 3 && f.d >= 2 && f.d <= 6 && n <= 6, `${k} 범위`);
    assert.ok(f.d * n <= 36, `${k} 약분 전 분모 ${f.d * n}`);
    assert.ok(f.w * f.d + f.n <= 40, `${k} 가분수 분자`);
  }
  if (k.startsWith('fn-')) {
    assert.equal(f.w, 0, `${k} 자연수 부분 없음`);
    assert.equal(g(f.n, f.d), 1, `${k} 입력 기약 ${f.n}/${f.d}`);
    if (k === 'fn-improper') assert.ok(f.n > f.d && f.d <= 6 && f.n <= 3 * f.d, `${k} 가분수 ${f.n}/${f.d}`);
    else assert.ok(f.n < f.d, `${k} 진분수 ${f.n}/${f.d}`);
    if (k.startsWith('fn-divisible')) assert.ok(f.n % n === 0 && n <= 4, `${k} 분자 배수`);
    if (k === 'fn-divisible') assert.ok(f.d >= 3 && f.d <= 12 && f.n / n <= 4, `${k} 범위`);
    if (k === 'fn-split-pic') assert.ok(f.n % n !== 0 && g(f.n, n) === 1, `${k} gcd(a, n)`);
    if (k.endsWith('-pic')) assert.ok(f.d * (k === 'fn-split-pic' ? n : 1) <= 18, `${k} 칸 수`);
    if (k === 'fn-mul-plain') assert.equal(g(f.n, n), 1, `${k} 약분 없음`);
    if (k === 'fn-mul-reduce') assert.ok(g(f.n, n) > 1, `${k} 약분 필요`);
    if (['fn-mul-plain', 'fn-mul-reduce', 'fn-improper'].includes(k)) assert.ok(f.d * n <= 36, `${k} 약분 전 분모`);
  }
  return canon([fv(f)[0], fv(f)[1] * n]);
}

function endsWithJosa(explain, tag) {
  assert.match(explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${explain}`);
  const m = /(\d+)(?:\/(\d+))?\s?(이에요|예요)\.?$/.exec(explain);
  if (!m) return;
  const want = batchim(Number(m[1])) ? '이에요' : '예요';
  assert.equal(m[3], want, `${tag} 조사(분자·수 끝소리) ${explain}`);
}

test('순수 함수', () => {
  assert.deepEqual({ ...D.shareLayout(3, 4) }, { whole: 0, left: 3, pieces: 3 });
  const s = D.shareLayout(7, 3);
  assert.equal(s.whole, 2);
  assert.equal(s.left, 1);
  const g1 = D.groupLayout(5, 4, 2, false);
  assert.equal(g1.cells, 5); assert.equal(g1.shaded, 4); assert.equal(g1.perGroup, 2);
  const g2 = D.groupLayout(5, 3, 2, true);
  assert.equal(g2.cells, 10); assert.equal(g2.shaded, 6); assert.equal(g2.perGroup, 3);
  assert.equal(D.groupLayout(5, 3, 2, false).perGroup, null);
  assert.equal(W.FractionCore.token(C.divNat(7, 3)), '2와 1/3');
  assert.equal(W.FractionCore.token(C.divFracNat({ w: 0, n: 4, d: 9 }, 6).answer), '2/27');
  assert.equal(C.josaFrac({ w: 0, n: 3, d: 5 }, 'ieyo'), '3/5이에요');
  assert.equal(C.josaFrac({ w: 0, n: 2, d: 5 }, 'ieyo'), '2/5예요');
  for (const [m, h] of Object.entries(C.HINTS)) {
    assert.ok(h.pic && h.plain, `힌트 둘 ${m}`);
    for (const t of [h.pic, h.plain]) assert.ok(t.length <= 20, `힌트 길이 ${m} ${t}`);
  }
  assert.match(C.hintFor('mul-whole', { kind: 'fn-to-mul', n: 6, f: { w: 0, n: 3, d: 5 } }), /6/, 'mul-whole 힌트에 실제 수');
});

test('문제 seed 300개: 정답 검산·범위·꼴·글 길이·해설', () => {
  for (const kind of KINDS) {
    const seen = new Set();
    let bigM = 0, cnt = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.answerText, expectOf(p), `${tag} 정답 ${p.expr}`);
      assert.equal(W.FractionCore.token(p.answer), p.answerText, `${tag} answer와 글`);
      assert.ok(p.question.length <= 30, `${tag} 질문 ${p.question.length}자 ${p.question}`);
      assert.ok((p.fact || '').length <= 40, `${tag} fact ${p.fact}`);
      endsWithJosa(p.explain, tag);
      assert.doesNotMatch(p.question + p.explain + (p.fact || ''), /\d\s*번(?!째)|역수/, `${tag} 숫자+번·역수`);
      assert.equal(p.mode, kind.endsWith('-pic') ? 'play' : 'pick', `${tag} mode`);
      assert.equal(Boolean(p.draw), kind.endsWith('-pic'), `${tag} 그림`);
      if (p.draw && p.draw.type === 'share') assert.ok(p.draw.a <= (p.draw.a < p.draw.b ? 4 : 10), `${tag} 막대 수`);
      if (p.draw && p.draw.type === 'group') assert.ok(p.draw.d * (p.draw.divisible ? 1 : p.draw.n) <= 18, `${tag} 칸 수`);
      if (p.draw && p.draw.type === 'group') assert.equal(p.draw.divisible, p.draw.a % p.draw.n === 0, `${tag} divisible`);
      if (FORM_KINDS[kind]) assert.equal(parse(p.answerText).kind, FORM_KINDS[kind], `${tag} 정답 꼴`);
      seen.add(p.expr);
      if (kind === 'fn-divisible') { cnt += 1; if (p.f.n / p.n >= 2) bigM += 1; }
    }
    assert.ok(seen.size >= Math.min(8, KINDS.length), `${kind} 서로 다른 문제 ${seen.size}`);
    if (kind === 'fn-divisible') assert.ok(bigM / cnt >= 0.6, `fn-divisible 분자÷n ≥ 2 비율 ${bigM}/${cnt}`);
  }
});

test('오답 seed 300개: 2개·다름·값·꼴·정답 자리·다수결·메움·디딤돌', () => {
  for (const kind of KINDS) {
    const pos = [0, 0, 0];
    let n = 0, maj = 0, majN = 0, slip = 0, nr = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = Array.from(C.wrongChoices(p, rng));
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      const P = all.map(parse);
      for (let i = 0; i < 3; i += 1) assert.ok(P[i] && P[i].v[0] > 0, `${tag} 분수 글 ${all[i]}`);
      for (let i = 0; i < 3; i += 1) assert.ok(P[i].d <= 100, `${tag} 분모가 너무 큼 ${all[i]}`);
      assert.ok(!eq(P[1].v, P[2].v), `${tag} 오답끼리 같은 값 ${all}`);
      for (let i = 1; i < 3; i += 1) {
        const w = wrongs[i - 1];
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 없는 오개념 ${w.mistake}`);
        assert.ok(C.hintFor(w.mistake, p).length <= 20, `${tag} 힌트 길이 ${w.mistake}`);
        if (w.mistake === 'count-slip') slip += 1;
        if (eq(P[i].v, P[0].v)) {
          assert.equal(w.mistake, 'not-reduced', `${tag} 정답과 같은 값 ${w.text}`);
          assert.ok(w.value && g(w.value.n, w.value.d) > 1, `${tag} 디딤돌 분수`);
          let x = g(w.value.n, w.value.d); for (const q of [2, 3, 5, 7]) while (x % q === 0) x /= q;
          assert.equal(x, 1, `${tag} 디딤돌 소인수 2·3·5·7만`);
        }
        if (FORM_KINDS[kind]) assert.equal(P[i].kind, FORM_KINDS[kind], `${tag} 오답 꼴 ${w.text}`);
      }
      const hasNR = wrongs.some((w) => w.mistake === 'not-reduced');
      if (hasNR) nr += 1;
      if (!hasNR) {
        const vals = P.map((x) => num(x.v));
        const sorted = [...vals].sort((a, b) => a - b);
        pos[sorted.indexOf(vals[0])] += 1;
        n += 1;
      }
      // 다수결: (자연수, 분자, 분모) 세 칸이 다른 보기와 가장 많이 겹치는 보기
      const parts = P.map((x) => [x.w, x.n, x.d]);
      const score = parts.map((a, i) => parts.reduce((acc, b, j) => acc + (i === j ? 0 : a.filter((v, t) => v === b[t]).length), 0));
      const top = Math.max(...score);
      if (score.filter((x) => x === top).length === 1) { majN += 1; if (score[0] === top) maj += 1; }
    }
    if (n >= 50) {
      for (let i = 0; i < 3; i += 1) assert.ok(pos[i] / n < 0.7, `${kind} 정답 자리 ${i} 쏠림 ${pos}`);
      for (let i = 0; i < 3; i += 1) assert.ok(pos[i] / n >= 0.1, `${kind} 정답 자리 ${i} 드묾 ${pos}`);
    }
    if (majN >= 50) assert.ok(maj / majN < 0.75, `${kind} 다수결이 정답 ${maj}/${majN}`);
    // nat-unit은 작은 쪽 후보가 메움(1/(b+1)·1/(b+2))뿐인 설계(명세 §4)
    if (kind !== 'nat-unit-pic') assert.ok(slip / 600 <= 1 / 3, `${kind} 메움 비율 ${slip}/600`);
    if (LAB_OF[kind] >= 5) assert.ok(nr / 300 <= 0.34, `${kind} 약분 안 한 답 비율 ${nr}/300`);
  }
});

test('한 판·연습 마당', () => {
  const pic = (k) => k.endsWith('-pic');
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => p.expr)).size, 3, `관 ${lab} 중복 없음`);
      const kinds = round.map((p) => p.kind);
      if (lab === 4) {
        assert.equal(kinds.filter((k) => k === 'fn-divisible-pic').length, 1, `4관 나누어떨어지는 문제 ${kinds}`);
        assert.equal(kinds.filter((k) => k === 'fn-split-pic').length, 2, `4관 ${kinds}`);
      } else if (lab === 5) {
        assert.deepEqual(kinds.slice(0, 2), ['fn-to-mul', 'fn-mul-plain']);
        assert.ok(['fn-mul-reduce', 'fn-improper'].includes(kinds[2]), `5관 셋째 ${kinds[2]}`);
      } else {
        assert.deepEqual(kinds, Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
      }
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.deepEqual(r7.map((p) => p.kind), Array.from(C.PRACTICE_KINDS), '연습 마당 배분·차례');
    assert.ok(!r7.some((p) => pic(p.kind) || p.draw), '연습 마당에 그림 없음');
    assert.equal(new Set(r7.map((p) => p.expr)).size, 10, '연습 마당 중복 없음');
  }
  assert.deepEqual(Array.from(C.PRACTICE_KINDS), ['nat-proper', 'nat-improper', 'fn-divisible', 'fn-divisible', 'fn-mul-plain', 'fn-mul-plain', 'fn-mul-reduce', 'fn-improper', 'mixed-div', 'mixed-div']);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-1·계단 칩', () => {
  const file = 'kids/subjects/math/fraction_div.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'fraction_add-core', 'fraction_reduce-core', 'fraction5-draw', 'fraction_div-draw', 'fraction_div-core', 'fraction_div-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'fdiv61');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_fraction5.css', '../../css/math_fraction_div.css'], 'fdiv61');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'fdiv61');
  assert.match(html, /<body class="mx-theme-fdiv61">/);
  for (const h of ['fraction_reduce.html', 'fractions_multiplication.html']) assert.match(html, new RegExp(`href="${h.replace('.', '\\.')}"`), h);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="fraction_div.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}fraction_div-core.js`, `${JS}fraction_div-draw.js`, `${JS}fraction_div-labs.js`, 'kids/css/math_fraction_div.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}fraction_div-labs.js`);
  assert.match(labs, /grade:\s*'6-1'/);
  assert.match(labs, /'1\. 분수의 나눗셈'/);
  for (const f of [`${JS}fraction_div-draw.js`, `${JS}fraction_div-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('6-1 분수의 나눗셈 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-1_1.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-1');
  assert.equal(data.unit, '1. 분수의 나눗셈');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)|역수/, `${it.title} 숫자+번·역수`);
    assert.ok(it.question.length <= 50, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    endsWithJosa(it.explanation, it.title);
    assert.doesNotMatch(it.explanation, /는 거예요/, `${it.title} 「는 거예요」`);
    const vals = it.choices.map((c) => parse(c.replace(/\s*(kg|L|m|개|명)$/, '')));
    if (vals.every(Boolean)) {
      assert.ok(!eq(vals[0].v, vals[1].v) && !eq(vals[0].v, vals[2].v) && !eq(vals[1].v, vals[2].v), `${it.title} 같은 값 보기`);
    }
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
