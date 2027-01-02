// 3-1 곱셈 탐험관 시험 (docs/math_3-1_mul_spec.md): 계산 부품 MulOneCore, 그리기 순수 함수 MulOneDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}mul_by_one-core.js`, `${JS}mul_by_one-draw.js`]);
const C = W.MulOneCore;
const D = W.MulOneDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const CALC = ['tens-x-pic', 'tens-x', 'tens-x-big', 'no-carry', 'carry-tens', 'carry-ones', 'carry-both'];
const ALL = [...CALC, 'story'];
const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const PRIMARY = {
  'tens-x-pic': 'drop-zero', 'tens-x': 'drop-zero', 'tens-x-big': 'drop-zero', 'no-carry': 'ones-only',
  'carry-ones': 'no-carry', 'carry-both': 'no-carry', story: 'add-instead',
};
const parts = (a, b) => {
  const at = Math.floor(a / 10); const ao = a % 10; const c = Math.floor((ao * b) / 10);
  return { at, ao, c, onesProd: ao * b, tensProd: at * b };
};

test('표기: josaNum·nativeCount·exprText·speakText·힌트·장면 표', () => {
  for (const [n, j] of [[3, '은'], [6, '은'], [2, '는'], [9, '는'], [40, '은'], [126, '은'], [72, '는']]) assert.equal(C.josaNum(n, 'eunneun'), j, `josaNum ${n}`);
  assert.equal([2, 3, 4, 5, 6, 7, 8, 9].map((n) => C.nativeCount(n)).join(','), '두,세,네,다섯,여섯,일곱,여덟,아홉');
  assert.equal(C.exprText({ kind: 'no-carry', a: 24, b: 3 }), '24 × 3');
  assert.equal(C.speakText({ kind: 'no-carry', a: 24, b: 3 }), '24 곱하기 3');
  assert.equal(C.STORIES.length, 6);
  assert.equal(new Set(C.STORIES.map((s) => s.id)).size, 6);
  for (const k of Object.keys(C.HINTS)) assert.ok(C.HINTS[k].length <= 20, `힌트 길이 ${k}`);
  assert.equal(C.hintFor('없는-이름'), '다시 계산해 봐요');
  assert.equal(C.hintFor('carry-first'), '먼저 곱하고 올림을 더해요');
});

test('종류별 자리 제약 seed 300개: 올림 위치·답 범위·문장제', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 7 + kind.length));
      const tag = `${kind} seed ${s} ${p.a}×${p.b}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.a >= 10 && p.a <= 99 && p.b >= 2 && p.b <= 9, `${tag} 범위`);
      assert.equal(p.answer, p.a * p.b, tag);
      const { at, ao, c, onesProd, tensProd } = parts(p.a, p.b);
      const k = kind === 'story' ? p.calcKind : kind;
      if (kind.startsWith('tens-x')) {
        assert.equal(ao, 0, `${tag} 몇십`);
        if (kind === 'tens-x-big') assert.ok(tensProd >= 10, tag); else assert.ok(tensProd <= 9, tag);
        if (kind === 'tens-x-pic') assert.ok(p.b <= 4, `${tag} 그림 문제 b ≤ 4`);
      } else {
        assert.ok(['no-carry', 'carry-tens', 'carry-ones', 'carry-both'].includes(k), tag);
        if (k === 'no-carry') { assert.ok(ao !== 0 && onesProd <= 9 && tensProd <= 9, tag); }
        if (k === 'carry-tens') { assert.ok(ao !== 0 && onesProd <= 9 && tensProd >= 10, tag); assert.ok(p.answer >= 100, tag); }
        if (k === 'carry-ones') { assert.ok(onesProd >= 10 && tensProd + c <= 9, tag); }
        if (k === 'carry-both') { assert.ok(onesProd >= 10 && tensProd + c >= 10, tag); }
      }
      if (kind === 'story') {
        assert.ok(C.STORIES.some((st) => st.id === p.story), tag);
        assert.match(p.answerText, /^\d+(개|장|권)$/, tag);
        assert.equal(Number(p.answerText.replace(/\D/g, '')), p.answer, tag);
        assert.ok(p.question.includes(C.nativeCount(p.b)), `${tag} 고유어 ${p.question}`);
        assert.ok(p.question.length <= 25 && p.fact.length <= 25, `${tag} 글 길이`);
        assert.ok(p.fact.includes(String(p.a)), tag);
      } else {
        assert.equal(p.answerText, String(p.answer), tag);
      }
    }
  }
});

test('오답 seed 300개: 2개·다름·값 ≥ 1·대표 오답·찍기 틈 통계(가장 작은/가운데/가장 큰)', () => {
  for (const kind of ALL) {
    let smallest = 0; let middle = 0; let largest = 0; let n3 = 0; let lone3 = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + 5));
      const ws = C.wrongChoices(p, seeded(s * 31 + 3));
      const tag = `${kind} seed ${s} ${C.exprText(p)}`;
      assert.equal(ws.length, 2, tag);
      assert.equal(new Set([p.answerText, ...ws.map((w) => w.text)]).size, 3, tag);
      for (const w of ws) {
        assert.ok(w.value >= 1, `${tag} 값 ${w.value}`);
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 이름 ${w.mistake}`);
        assert.equal(w.text, kind === 'story' ? String(w.value) + p.answerText.replace(/\d/g, '') : String(w.value), tag);
      }
      if (PRIMARY[kind]) assert.equal(ws[0].mistake, PRIMARY[kind], `${tag} 대표 오답`);
      const { at, ao, onesProd, tensProd } = parts(p.a, p.b);
      if (kind.startsWith('tens-x')) assert.equal(ws[0].value, tensProd, tag);
      if (kind === 'no-carry') assert.equal(ws[0].value, at * 10 + onesProd, tag);
      if (kind === 'carry-ones' || kind === 'carry-both') assert.equal(ws[0].value, tensProd * 10 + (onesProd % 10), tag);
      if (kind === 'story') assert.equal(ws[0].value, p.a + p.b, tag);
      const vals = [p.answer, ...ws.map((w) => w.value)].sort((x, y) => x - y);
      if (vals[0] === p.answer) smallest += 1;
      if (vals[1] === p.answer) middle += 1;
      if (vals[2] === p.answer) largest += 1;
      if (p.answer >= 100) { n3 += 1; if (ws.every((w) => w.value < 100)) lone3 += 1; }
    }
    assert.ok(smallest < 270, `${kind} 정답이 가장 작음 ${smallest}/300`);
    assert.ok(middle < 270, `${kind} 정답이 가운데 ${middle}/300`);
    assert.ok(largest < 270, `${kind} 정답이 가장 큼 ${largest}/300`);
    if (n3 >= 30) assert.ok(lone3 / n3 < 0.6, `${kind} 세 자리 보기가 정답뿐 ${lone3}/${n3}`);
  }
});

test('질문·읽는 글: 25자·기호 없음·이모지 없음', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 100; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 3 + 1));
      const q = kind === 'story' ? p.question : `${C.exprText(p)} = ?`;
      assert.ok(q.length <= 25, `${kind} 질문 ${q}`);
      const sp = C.speakText(p);
      assert.doesNotMatch(sp, /[×=□]/, `${kind} 읽는 글 ${sp}`);
      assert.doesNotMatch(sp, EMOJI, kind);
    }
  }
});

test('그리기 순수 함수: splitPlan·carryPlan 표본, 단계 보기(다름·1 이상·정답 첫째·통계)', () => {
  assert.equal(JSON.stringify(D.splitPlan(42, 3)), JSON.stringify({ ones: 6, tens: 120, sum: 126 }));
  assert.equal(JSON.stringify(D.splitPlan(32, 3)), JSON.stringify({ ones: 6, tens: 90, sum: 96 }));
  assert.equal(JSON.stringify(D.carryPlan(16, 4)), JSON.stringify({ onesDigit: 4, carry: 2, tensValue: 6, answer: 64 }));
  assert.equal(JSON.stringify(D.carryPlan(47, 6)), JSON.stringify({ onesDigit: 2, carry: 4, tensValue: 28, answer: 282 }));
  const stats = {};
  const note = (key, list) => {
    const v = list.map(Number); const ans = v[0]; const sorted = [...v].sort((x, y) => x - y);
    stats[key] = stats[key] || { n: 0, mid: 0, low: 0, high: 0 };
    stats[key].n += 1;
    if (sorted[1] === ans) stats[key].mid += 1;
    if (sorted[0] === ans) stats[key].low += 1;
    if (sorted[2] === ans) stats[key].high += 1;
  };
  for (let s = 1; s <= 300; s += 1) {
    for (const kind of ['no-carry', 'carry-tens']) {
      const p = C.makeProblem(kind, seeded(s * 5 + 2));
      const plan = D.splitPlan(p.a, p.b);
      for (const step of ['ones', 'tens', 'sum']) {
        const ch = [...D.splitChoices(p.a, p.b, step, seeded(s * 17 + step.length))];
        assert.equal(ch.length, 3);
        assert.equal(new Set(ch).size, 3, `split ${p.a}×${p.b} ${step} ${ch}`);
        assert.equal(ch[0], String(plan[step]), `split 정답 첫째 ${step}`);
        for (const c of ch) assert.ok(Number(c) >= 1, `split ${step} ${c}`);
        note(`split-${step}`, ch);
      }
    }
    for (const kind of ['carry-ones', 'carry-both']) {
      const p = C.makeProblem(kind, seeded(s * 5 + 3));
      const plan = D.carryPlan(p.a, p.b);
      const ones = [...D.carryChoices(p.a, p.b, 'ones', seeded(s * 19))];
      assert.equal(new Set(ones).size, 3, `carry ones ${p.a}×${p.b} ${ones}`);
      assert.equal(ones[0], String(plan.onesDigit));
      for (const c of ones) assert.ok(/^\d$/.test(c), `carry ones 한 자리 ${c}`);
      const tens = [...D.carryChoices(p.a, p.b, 'tens', seeded(s * 23))];
      assert.equal(new Set(tens).size, 3, `carry tens ${p.a}×${p.b} ${tens}`);
      assert.equal(tens[0], String(plan.tensValue));
      for (const c of tens) assert.ok(Number(c) >= 1, `carry tens ${c}`);
      note('carry-tens', tens);
    }
  }
  for (const [k, v] of Object.entries(stats)) {
    if (k === 'split-ones') continue; // ① 곱셈구구 보기는 ± b라 정답이 가운데여도 값으로 찍기 어렵지 않게 볼 수 있음
    assert.ok(v.mid / v.n < 0.9, `${k} 정답 가운데 ${v.mid}/${v.n}`);
    assert.ok(v.low / v.n < 0.9 && v.high / v.n < 0.9, `${k} 끝 쏠림 ${v.low}/${v.high}/${v.n}`);
  }
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (const lab of [1, 2, 3, 4, 5, 6]) {
      const r = C.makeRound(lab, seeded(s * 11 + lab));
      assert.equal(r.length, 3);
      assert.equal(new Set(r.map((p) => C.exprText(p))).size, 3, `관 ${lab} 식 겹침`);
      assert.equal(r.map((p) => p.mode).join(','), [1, 6].includes(lab) ? 'pick,pick,pick' : 'column,column,pick', `관 ${lab}`);
      if (lab === 6) assert.equal(new Set(r.map((p) => p.story)).size, 3, '장면 겹침');
    }
    assert.equal(C.makeRound(1, seeded(s)).map((p) => p.kind).join(','), 'tens-x-pic,tens-x,tens-x-big');
    const bingo = C.makeBingo(seeded(s * 17));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => p.answerText)).size, 9, `빙고 답 겹침 seed ${s}`);
    for (const p of bingo) {
      assert.ok(C.BINGO_KINDS.includes(p.kind), p.kind);
      assert.equal(p.call, C.exprText(p));
      assert.equal(p.speak, C.speakText(p));
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-1', () => {
  const file = 'kids/subjects/math/mul_by_one.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'base_ten-draw', 'math_bingo', 'mul_by_one-core', 'mul_by_one-draw', 'math_solo-problems', 'math_solo', 'mul_by_one-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'mul_by_one');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_mul_by_one.css'], 'mul_by_one');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'mul_by_one');
  assert.match(html, /<body class="mx-theme-mul3">/);
  assert.match(html, /href="gugudan\.html"/, '아래 계단 칩');
  assert.match(html, /href="multiply_divide\.html"/, '위 계단 칩');
  assert.equal(read('kids/subjects/math/math.html').split('href="mul_by_one.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}mul_by_one-core.js`, `${JS}mul_by_one-draw.js`, `${JS}mul_by_one-labs.js`, 'kids/css/math_mul_by_one.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}mul_by_one-labs.js`);
  assert.match(labs, /grade:\s*'3-1'/);
  assert.match(labs, /'4\. 곱셈'/);
  assert.match(labs, /sayQuestion:\s*true/);
  assert.match(labs, /rememberTab:\s*true/);
  for (const f of [`${JS}mul_by_one-draw.js`, `${JS}mul_by_one-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('3-1 곱셈 퀴즈 자료 12제: 3지선다·단원 원문·검산·번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-1_4.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-1');
  assert.equal(data.unit, '4. 곱셈');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation, /\d번/, `${it.title} 숫자+번`);
    assert.doesNotMatch(it.question, /\d번/, `${it.title} 질문 숫자+번`);
    assert.ok(it.question.length <= 45, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
    const m = /^(\d+) × (\d)(은|는|을|를) /.exec(it.question);
    if (m) assert.equal(it.choices[it.answer - 1], String(Number(m[1]) * Number(m[2])), `${it.title} 검산`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
