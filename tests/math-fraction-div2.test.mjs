// 6-2 분수의 나눗셈(분수 ÷ 분수) 탐험관 시험 (docs/math_6-2_fracdiv_spec.md): 계산 부품 FracDiv2Core, 그리기 순수 함수 FracDiv2Draw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}fraction_add-core.js`, `${JS}fraction_reduce-core.js`, `${JS}fraction_div-core.js`, `${JS}fraction_div2-core.js`, `${JS}fraction_div2-draw.js`]);
const C = W.FracDiv2Core;
const D = W.FracDiv2Draw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 시험 쪽에서 따로 하는 분수 셈 (코어를 믿지 않음): 분수 = [분자, 분모]
const g = (a, b) => (b ? g(b, a % b) : a);
const lcm = (a, b) => (a / g(a, b)) * b;
const red = ([n, d]) => { const k = g(n, d); return [n / k, d / k]; };
const eq = (x, y) => x[0] * y[1] === y[0] * x[1];
const num = (x) => x[0] / x[1];
const div = (x, y) => red([x[0] * y[1], x[1] * y[0]]);
const batchim = (k) => k % 10 === 0 || [1, 3, 6, 7, 8].includes(k % 10);
const wa = (w) => (batchim(w) ? '과' : '와');
function canon(q) {
  const [n, d] = red(q);
  if (n % d === 0) return String(n / d);
  if (n < d) return `${n}/${d}`;
  const w = Math.floor(n / d);
  return `${w}${wa(w)} ${n % d}/${d}`;
}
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
const KINDS = [...new Set([...Object.values(C.LAB_KINDS).flat(), ...C.PRACTICE_KINDS])];
const LAB_OF = {};
for (const [lab, list] of Object.entries(C.LAB_KINDS)) for (const k of list) LAB_OF[k] ??= Number(lab);
const UNIT_DIV_LABS = [1, 3, 4];

// 질문 글에서 「A ÷ B」를 읽음 (A, B는 자연수·분수·대분수)
const TOK = String.raw`(\d+[과와] \d+\/\d+|\d+\/\d+|\d+)`;
function readExpr(text) {
  const m = new RegExp(`${TOK} ÷ ${TOK}`).exec(text);
  assert.ok(m, `식이 없음 ${text}`);
  return [parse(m[1]), parse(m[2])];
}

// 종류마다 정답·수 범위 (명세 §2·§4)
function expectOf(p) {
  const k = p.kind;
  const src = k.endsWith('-story') ? p.expr : p.question;
  if (k === 'ff-to-mul') {
    const [A, B] = readExpr(p.question);
    assert.ok(B.kind === 'proper' && B.n >= 2, `${k} 나누는 분수 분자 ≥ 2 ${B.n}/${B.d}`);
    assert.ok(A.kind === 'proper' && g(A.n, A.d) === 1 && g(B.n, B.d) === 1, `${k} 기약 진분수`);
    return `${B.d}/${B.n}`;
  }
  const [A, B] = readExpr(src);
  assert.ok(!eq(A.v, B.v), `${k} 몫 1 ${p.question}`);
  if (k.startsWith('same-')) {
    assert.ok(A.kind === 'proper' && B.kind === 'proper' && A.d === B.d, `${k} 분모 같은 진분수`);
    assert.ok(A.d >= 3 && A.d <= 12, `${k} 분모 ${A.d}`);
    if (k.startsWith('same-div')) { assert.equal(A.n % B.n, 0, `${k} 나누어떨어짐`); assert.ok(A.n / B.n >= 2 && A.n / B.n <= 6, `${k} 몫`); }
    if (k === 'same-story') assert.equal(A.n % B.n, 0, `${k} 나누어떨어짐`);
    if (k === 'same-frac' || k === 'same-frac-pic') { assert.ok(A.n > B.n && A.n % B.n !== 0, `${k} 몫 대분수`); assert.ok(Math.floor(A.n / B.n) <= 4, `${k} 자연수 부분`); }
    if (k === 'same-frac-small') assert.ok(A.n < B.n, `${k} 몫 진분수`);
  }
  if (k.startsWith('diff-')) {
    assert.ok(A.kind === 'proper' && B.kind === 'proper' && A.d !== B.d, `${k} 분모 다른 진분수`);
    assert.ok(g(A.n, A.d) === 1 && g(B.n, B.d) === 1, `${k} 기약`);
    assert.ok(lcm(A.d, B.d) <= 24, `${k} 최소공배수`);
    if (k !== 'diff-div') { assert.ok(B.d % A.d === 0 && [2, 3].includes(B.d / A.d), `${k} 뒤 분모가 앞 분모의 2·3배`); }
    if (k === 'diff-to-same') {
      assert.ok(p.question.includes(`□/${B.d} ÷ ${B.n}/${B.d}`), `${k} 질문 꼴 ${p.question}`);
      return String(A.n * (B.d / A.d));
    }
  }
  if (k.startsWith('nf-')) {
    assert.equal(A.kind, 'whole', `${k} 자연수`);
    assert.ok(B.kind === 'proper' && g(B.n, B.d) === 1 && B.d <= 9, `${k} 나누는 분수`);
    if (k === 'nf-story') assert.equal(A.w % B.n, 0, `${k} 자연수가 분자의 배수`);
    if (k === 'nf-pic') assert.ok(A.w <= 4 && B.d <= 6 && A.w * B.d <= 12, `${k} 칸 수`);
  }
  if (k === 'ff-mul' || k === 'ff-mul-reduce') {
    assert.ok(A.kind === 'proper' && B.kind === 'proper' && A.d <= 9 && B.d <= 9, `${k} 진분수 분모 ≤ 9`);
    assert.ok(A.n * B.d <= 54 && A.d * B.n <= 54, `${k} 곱하기 전 수`);
    const gg = g(A.n * B.d, A.d * B.n);
    if (k === 'ff-mul') assert.equal(gg, 1, `${k} 약분 없음`);
    else assert.ok(gg > 1, `${k} 약분 필요`);
  }
  if (k === 'imp-div' || k === 'mixed-div' || k === 'ff-story') {
    assert.ok(A.kind === 'improper' || A.kind === 'mixed', `${k} 나누어지는 수 꼴 ${A.kind}`);
    if (k === 'imp-div') assert.equal(A.kind, 'improper');
    if (k !== 'imp-div') assert.equal(A.kind, 'mixed');
    assert.ok(A.d <= 6 && B.d <= 6, `${k} 분모 ≤ 6`);
    if (A.kind === 'mixed') assert.ok(A.w >= 1 && A.w <= 3, `${k} 자연수 부분`);
    assert.ok(A.v[0] * B.v[1] <= 60 && A.v[1] * B.v[0] <= 60, `${k} 곱하기 전 수`);
    if (k === 'imp-div') assert.ok(A.n * B.n !== A.d * B.d, `${k} 앞과 뒤를 바꾼 것이 같음`);
  }
  return canon(div(A.v, B.v));
}

function endsWithJosa(explain, tag) {
  assert.match(explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${explain}`);
  const m = /(\d+)(?:\/(\d+))?\s?(이에요|예요)\.?$/.exec(explain);
  if (!m) return;
  const want = batchim(Number(m[1])) ? '이에요' : '예요';
  assert.equal(m[3], want, `${tag} 조사(분자·수 끝소리) ${explain}`);
}

test('순수 함수', () => {
  assert.deepEqual({ ...D.measureLayout(7, 6, 2) }, { full: 3, left: 0, span: 7 });
  assert.deepEqual({ ...D.measureLayout(8, 7, 3) }, { full: 2, left: 1, span: 9 });
  assert.deepEqual({ ...D.measureLayout(9, 7, 2) }, { full: 3, left: 1, span: 9 });
  assert.equal(C.lcm(4, 6), 12);
  assert.equal(W.FractionCore.token(C.divFrac({ w: 0, n: 3, d: 4 }, { w: 0, n: 2, d: 5 }).answer), '1과 7/8');
  for (const [m, h] of Object.entries(C.HINTS)) {
    assert.ok(h.pic && h.plain, `힌트 둘 ${m}`);
    for (const t of [h.pic, h.plain]) assert.ok(t.length <= 20, `힌트 길이 ${m} ${t}`);
  }
});

test('문제 seed 300개: 정답 검산·범위·그림·글 길이·해설', () => {
  const unitDiv = { 1: [0, 0], 3: [0, 0], 4: [0, 0] };
  for (const kind of KINDS) {
    const seen = new Set();
    const picAns = new Set();
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.answerText, expectOf(p), `${tag} 정답 ${p.question}`);
      assert.equal(W.FractionCore.token(p.answer), p.answerText, `${tag} answer와 글`);
      assert.ok(p.question.length <= 30, `${tag} 질문 ${p.question.length}자 ${p.question}`);
      assert.ok((p.fact || '').length <= 40, `${tag} fact ${p.fact}`);
      if (kind.endsWith('-story')) assert.ok(p.fact, `${tag} 이야기 fact`);
      endsWithJosa(p.explain, tag);
      assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답 ${p.explain}`);
      assert.doesNotMatch(p.question + p.explain + (p.fact || ''), /\d\s*번(?!째)|역수/, `${tag} 숫자+번·역수`);
      assert.equal(p.mode, kind.endsWith('-pic') ? 'play' : 'pick', `${tag} mode`);
      assert.equal(Boolean(p.draw), kind.endsWith('-pic'), `${tag} 그림`);
      if (p.draw) {
        const dr = p.draw;
        assert.equal(dr.type, 'measure', tag);
        assert.ok(dr.cells <= 12, `${tag} 칸 수 ${dr.cells}`);
        const lay = D.measureLayout(dr.cells, dr.shaded, dr.group);
        assert.ok(lay.span <= 16, `${tag} 그림 폭 기준 칸 ${lay.span}`);
        assert.ok(dr.unitAfter, `${tag} 단위 글`);
        // 그림에서 센 몫 = 정답
        assert.equal(canon([dr.shaded, dr.group]), p.answerText, `${tag} 그림 몫 ${dr.shaded}칸 ÷ ${dr.group}칸`);
        const [A, B] = readExpr(p.question);
        if (kind === 'diff-pic') {
          assert.equal(dr.cells % dr.split, 0, `${tag} split`);
          assert.equal(dr.cells, B.d, `${tag} 쪼갠 칸 = 뒤 분모`);
          assert.equal(dr.cells / dr.split, A.d, `${tag} 쪼개기 전 칸 = 앞 분모`);
          assert.equal(dr.unitBefore, `1/${A.d}`, tag);
        } else if (kind === 'nf-pic') {
          assert.equal(dr.major, B.d, `${tag} 1이 몇 개 표`);
          assert.equal(dr.cells, A.w * B.d, `${tag} 칸 수`);
          assert.equal(dr.shaded, dr.cells, `${tag} 모두 칠함`);
        } else {
          assert.equal(dr.cells, A.d, `${tag} 칸 = 분모`);
          assert.equal(dr.shaded, A.n, tag);
          assert.equal(dr.group, B.n, tag);
        }
        assert.equal(dr.unitAfter, `1/${kind === 'same-div-pic' || kind === 'same-frac-pic' ? A.d : B.d}`, `${tag} 단위 글`);
        picAns.add(p.answerText);
      }
      const lab = LAB_OF[kind];
      if (UNIT_DIV_LABS.includes(lab) && kind !== 'diff-to-same') {
        const B = kind === 'ff-to-mul' ? null : readExpr(kind.endsWith('-story') ? p.expr : p.question)[1];
        unitDiv[lab][1] += 1;
        if (B && B.n === 1 && B.kind === 'proper') unitDiv[lab][0] += 1;
      }
      seen.add(p.question + (p.fact || ''));
    }
    assert.ok(seen.size >= 12, `${kind} 서로 다른 문제 ${seen.size}`);
    if (kind.endsWith('-pic')) assert.ok(picAns.size >= 4, `${kind} 그림 답이 몇 개로 쏠림 ${[...picAns]}`);
  }
  for (const lab of UNIT_DIV_LABS) assert.ok(unitDiv[lab][0] / unitDiv[lab][1] <= 0.25, `${lab}관 단위분수로 나누기 ${unitDiv[lab]}`);
});

test('오답 seed 300개: 2개·다름·값·정답 자리·다수결·메움·디딤돌·꼴', () => {
  for (const kind of KINDS) {
    const pos = [0, 0, 0];
    let n = 0, maj = 0, majN = 0, slip = 0, nr = 0, wholeAns = 0, onlyWhole = 0;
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
      if (kind === 'ff-to-mul') {
        for (const x of P) assert.ok(x.kind === 'proper' || x.kind === 'improper', `${tag} 분자/분모 꼴 ${all}`);
        for (const x of P) assert.ok(x.n !== x.d && g(x.n, x.d) === 1, `${tag} 기약·1 아님 ${all}`);
      }
      for (let i = 1; i < 3; i += 1) {
        const w = wrongs[i - 1];
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 없는 오개념 ${w.mistake}`);
        const h = C.hintFor(w.mistake, p);
        assert.ok(h && h.length <= 20, `${tag} 힌트 길이 ${w.mistake} ${h}`);
        assert.doesNotMatch(h, /역수/, tag);
        if (w.mistake === 'count-slip') slip += 1;
        if (eq(P[i].v, P[0].v)) {
          assert.equal(w.mistake, 'not-reduced', `${tag} 정답과 같은 값 ${w.text}`);
          assert.ok(LAB_OF[kind] >= 5, `${tag} 디딤돌은 5·6관만`);
          assert.ok(w.value && g(w.value.n, w.value.d) > 1, `${tag} 디딤돌 분수`);
          let x = g(w.value.n, w.value.d); for (const q of [2, 3, 5, 7]) while (x % q === 0) x /= q;
          assert.equal(x, 1, `${tag} 디딤돌 소인수 2·3·5·7만`);
        }
      }
      if (P[0].kind === 'whole') {
        wholeAns += 1;
        // 자연수 답 문제에 분수 메움(3과 1/2 같은)이 나오지 않음
        for (let i = 1; i < 3; i += 1) if (wrongs[i - 1].mistake === 'count-slip') assert.equal(P[i].kind, 'whole', `${tag} 자연수 메움 ${all}`);
        if (P.filter((x) => x.kind === 'whole').length === 1) onlyWhole += 1;
      }
      const hasNR = wrongs.some((w) => w.mistake === 'not-reduced');
      if (hasNR) nr += 1;
      if (!hasNR) {
        const vals = P.map((x) => num(x.v));
        const sorted = [...vals].sort((a, b) => a - b);
        pos[sorted.indexOf(vals[0])] += 1;
        n += 1;
      }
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
    assert.ok(slip / 600 <= 1 / 3, `${kind} 메움 비율 ${slip}/600`);
    if (LAB_OF[kind] >= 5) assert.ok(nr / 300 <= 0.34, `${kind} 약분 안 한 답 비율 ${nr}/300`);
    if (wholeAns >= 50) assert.ok(onlyWhole / wholeAns < 0.5, `${kind} 보기 중 유일한 자연수가 정답 ${onlyWhole}/${wholeAns}`);
  }
});

test('힌트 문맥', () => {
  const p1 = C.makeProblem('same-div', seeded(3));
  const p2 = C.makeProblem('same-frac', seeded(3));
  const p1p = C.makeProblem('same-div-pic', seeded(3));
  assert.notEqual(C.hintFor('keep-den', p1), C.hintFor('keep-den', p2), 'keep-den 1관과 2관 말이 다름');
  assert.match(C.hintFor('keep-den', p1p), /묶음/, 'keep-den 그림 힌트');
  assert.doesNotMatch(C.hintFor('keep-den', p2), /쓰지 않아요/, '2관 keep-den에 「분모를 쓰지 않아요」 없음');
  assert.doesNotMatch(C.hintFor('rem-over-den', C.makeProblem('same-frac-small', seeded(3))), /나머지/, '몫이 1보다 작으면 「나머지」 힌트 없음');
  assert.match(C.hintFor('whole-plus', C.makeProblem('ff-mul', seeded(3))), /대분수/, '5관 whole-plus는 대분수 바꾸기 힌트');
  assert.match(C.hintFor('whole-plus', p2), /자연수 부분/, '2관 whole-plus는 몫이 자연수 부분');
  for (const k of ['ff-mul', 'imp-div', 'mixed-div', 'ff-story']) {
    for (let s = 1; s <= 60; s += 1) assert.doesNotMatch(C.makeProblem(k, seeded(s)).explain, /× \d+\/1(?!\d)/, `${k} 해설에 「6/1」 꼴 없음`);
  }
});

test('한 판·연습 마당', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => p.question + (p.fact || ''))).size, 3, `관 ${lab} 중복 없음`);
      assert.deepEqual(round.map((p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.deepEqual(r7.map((p) => p.kind), Array.from(C.PRACTICE_KINDS), '연습 마당 배분·차례');
    assert.ok(!r7.some((p) => p.draw), '연습 마당에 그림 없음');
    assert.equal(new Set(r7.map((p) => p.question)).size, 10, '연습 마당 중복 없음');
  }
  assert.deepEqual(Array.from(C.PRACTICE_KINDS), ['same-div', 'same-frac', 'same-frac-small', 'diff-div', 'diff-div', 'nf-div', 'ff-mul', 'ff-mul-reduce', 'imp-div', 'mixed-div']);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-2·계단 칩', () => {
  const file = 'kids/subjects/math/fraction_div2.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'fraction_add-core', 'fraction_reduce-core', 'fraction5-draw', 'fraction_div-core', 'fraction_div2-draw', 'fraction_div2-core', 'fraction_div2-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'fdiv62');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_fraction5.css', '../../css/math_fraction_div2.css'], 'fdiv62');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'fdiv62');
  assert.match(html, /<body class="mx-theme-fdiv62">/);
  for (const h of ['fraction_div.html', 'fractions_multiplication.html']) assert.match(html, new RegExp(`href="${h.replace('.', '\\.')}"`), h);
  assert.match(read('kids/subjects/math/fraction_div.html'), /href="fraction_div2\.html">⬆/, '6-1 화면 ⬆ 칩');
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="fraction_div2.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}fraction_div2-core.js`, `${JS}fraction_div2-draw.js`, `${JS}fraction_div2-labs.js`, 'kids/css/math_fraction_div2.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}fraction_div2-labs.js`);
  assert.match(labs, /grade:\s*'6-2'/);
  assert.match(labs, /'1\. 분수의 나눗셈'/);
  assert.match(labs, /'fdiv62'/);
  for (const f of [`${JS}fraction_div2-draw.js`, `${JS}fraction_div2-labs.js`, `${JS}fraction_div2-core.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis|역수/, f);
  }
  for (const f of [`${JS}fraction_div2-draw.js`, `${JS}fraction_div2-labs.js`]) {
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('6-2 분수의 나눗셈 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-2_1.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-2');
  assert.equal(data.unit, '1. 분수의 나눗셈');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)|역수/, `${it.title} 숫자+번·역수`);
    assert.ok(it.question.length <= 60, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    endsWithJosa(it.explanation, it.title);
    const vals = it.choices.map((c) => parse(c.replace(/\s*(kg|L|m|개|명|도막|병)$/, '')));
    if (vals.every(Boolean)) {
      assert.ok(!eq(vals[0].v, vals[1].v) && !eq(vals[0].v, vals[2].v) && !eq(vals[1].v, vals[2].v), `${it.title} 같은 값 보기`);
      assert.ok(it.explanation.includes(it.choices[it.answer - 1].replace(/\s*(kg|L|m|개|명|도막|병)$/, '')), `${it.title} 해설에 정답`);
    }
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
