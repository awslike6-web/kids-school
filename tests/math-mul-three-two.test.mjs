// 3-2 곱셈 탐험관 시험 (docs/math_3-2_mul_spec.md): 계산 부품 MulBigCore, 세 자리로 넓힌 MulOneDraw.carry 순수 함수, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}mul_three_two-core.js`, `${JS}mul_by_one-draw.js`]);
const C = W.MulBigCore;
const D = W.MulOneDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const H = ['h-none', 'h-carry-o', 'h-carry-t', 'h-carry-two', 'h-carry-th', 'h-carry-all'];
const ALL = [...H, 'tens-tens', 'two-tens', 'two-tens-big', 'one-two', 'two-two', 'story'];
const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
// 세 자리 × 한 자리 자리마다 올림 [일→십, 십→백, 백→천]
function carries3(a, b) {
  const o = a % 10; const t = Math.floor(a / 10) % 10; const h = Math.floor(a / 100);
  const c1 = Math.floor((o * b) / 10);
  const c2 = Math.floor((t * b + c1) / 10);
  const top = h * b + c2;
  return [c1 > 0, c2 > 0, top >= 10];
}
const CARRY = {
  'h-none': [false, false, false], 'h-carry-o': [true, false, false], 'h-carry-t': [false, true, false],
  'h-carry-two': [true, true, false], 'h-carry-th': [false, false, true], 'h-carry-all': [true, true, true],
};
const PRIMARY = {
  'h-none': 'over-carry', 'h-carry-o': 'no-carry', 'h-carry-t': 'no-carry', 'h-carry-two': 'no-carry', 'h-carry-all': 'no-carry',
  'h-carry-th': 'no-thousand', 'one-two': 'no-shift', 'two-two': 'no-shift',
};

test('표기·흉내 계산: noCarryValue·carryFirstValue·exprText·speakText·boardSpeak·힌트', () => {
  assert.equal(C.noCarryValue(216, 3), 638);
  assert.equal(C.carryFirstValue(216, 3), 668);
  assert.equal(C.noCarryValue(376, 5), 1550);
  assert.equal(C.noCarryValue(16, 4), 44);
  assert.equal(C.exprText({ kind: 'two-two', a: 24, b: 36 }), '24 × 36');
  assert.equal(C.speakText({ kind: 'two-two', a: 24, b: 36 }), '24 곱하기 36');
  const p = { kind: 'one-two', a: 6, b: 24, answer: 144 };
  assert.equal(C.boardSpeak(p, 'ones'), '일의 자리 곱, 6 곱하기 4');
  assert.equal(C.boardSpeak(p, 'tens'), '십의 자리 곱, 6 곱하기 20');
  assert.equal(C.boardSpeak(p, 'sum'), '두 줄을 더해요, 24 더하기 120');
  for (const k of Object.keys(C.HINTS)) assert.ok(C.HINTS[k].length <= 20, `힌트 길이 ${k}`);
  assert.equal(C.hintFor('없는-이름'), '다시 계산해 봐요');
  assert.equal(C.STORIES_BIG.length, 3);
  assert.equal(C.STORIES_TWO.length, 3);
});

test('종류별 제약 seed 300개: 자리마다 올림·범위·문장제', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 7 + kind.length));
      const tag = `${kind} seed ${s} ${p.a}×${p.b}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.answer, p.a * p.b, tag);
      const k = kind === 'story' ? p.calcKind : kind;
      if (H.includes(k)) {
        assert.ok(p.a >= 100 && p.a <= 999 && p.a % 100 !== 0 && p.b >= 2 && p.b <= 9, `${tag} 범위`);
        assert.equal(JSON.stringify(carries3(p.a, p.b)), JSON.stringify(CARRY[k]), `${tag} 올림`);
      } else if (k === 'tens-tens') {
        assert.ok(p.a % 10 === 0 && p.b % 10 === 0 && p.a >= 20 && p.a <= 90 && p.b >= 20 && p.b <= 90, tag);
      } else if (k === 'two-tens' || k === 'two-tens-big') {
        assert.ok(p.a >= 11 && p.a <= 99 && p.a % 10 !== 0 && p.b % 10 === 0 && p.b >= 20 && p.b <= 90, tag);
        const m = p.a * (p.b / 10);
        if (k === 'two-tens') assert.ok(m <= 99, tag); else assert.ok(m >= 100, tag);
      } else if (k === 'one-two') {
        assert.ok(p.a >= 2 && p.a <= 9 && p.b >= 11 && p.b <= 99 && p.b % 10 !== 0, tag);
      } else if (k === 'two-two') {
        assert.ok(p.a % 10 !== 0 && p.b % 10 !== 0 && p.a >= 11 && p.b >= 11 && p.a <= 99 && p.b <= 99, tag);
      } else {
        assert.fail(`${tag} 모르는 계산 종류 ${k}`);
      }
      if (kind === 'story') {
        assert.match(p.answerText, /^\d+(원|m|회|명|쪽|장)$/, tag);
        assert.equal(Number(p.answerText.replace(/\D/g, '')), p.answer, tag);
        assert.ok(p.fact.length <= 25 && p.question.length <= 25, `${tag} 글 길이`);
        if (k === 'two-two') assert.ok(p.a <= 39 && p.b <= 29, `${tag} 문장제는 작은 수`);
      } else {
        assert.equal(p.answerText, String(p.answer), tag);
      }
    }
  }
  for (let s = 1; s <= 300; s += 1) {
    const p = C.makeProblem('two-two', seeded(s), { small: true });
    assert.ok(p.a <= 39 && p.b <= 29, `small two-two ${p.a}×${p.b}`);
  }
});

test('오답 seed 300개: 2개·다름·값 ≥ 1·대표 오답·찍기 틈 통계', () => {
  for (const kind of ALL) {
    let smallest = 0; let middle = 0; let largest = 0; let n4 = 0; let lone4 = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + 5));
      const ws = C.wrongChoices(p, seeded(s * 31 + 3));
      const tag = `${kind} seed ${s} ${C.exprText(p)}`;
      assert.equal(ws.length, 2, tag);
      assert.equal(new Set([p.answerText, ...ws.map((w) => w.text)]).size, 3, tag);
      for (const w of ws) {
        assert.ok(w.value >= 1, `${tag} 값 ${w.value}`);
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 이름 ${w.mistake}`);
      }
      if (PRIMARY[kind]) assert.equal(ws[0].mistake, PRIMARY[kind], `${tag} 대표 오답`);
      if (['h-carry-o', 'h-carry-t', 'h-carry-two', 'h-carry-all'].includes(kind)) assert.equal(ws[0].value, C.noCarryValue(p.a, p.b), tag);
      if (kind === 'one-two' || kind === 'two-two') assert.equal(ws[0].value, p.a * (p.b % 10) + p.a * Math.floor(p.b / 10), tag);
      if (kind.startsWith('tens-tens') || kind.startsWith('two-tens')) {
        const names = ws.map((w) => w.mistake).sort().join(',');
        assert.ok(names === 'drop-zero,table-slip' || names === 'extra-zero,table-slip', `${tag} 0 짝 ${names}`);
      }
      const vals = [p.answer, ...ws.map((w) => w.value)].sort((x, y) => x - y);
      if (vals[0] === p.answer) smallest += 1;
      if (vals[1] === p.answer) middle += 1;
      if (vals[2] === p.answer) largest += 1;
      if (p.answer >= 1000) { n4 += 1; if (ws.every((w) => w.value < 1000)) lone4 += 1; }
    }
    assert.ok(smallest < 270, `${kind} 정답이 가장 작음 ${smallest}/300`);
    assert.ok(middle < 270, `${kind} 정답이 가운데 ${middle}/300`);
    assert.ok(largest < 270, `${kind} 정답이 가장 큼 ${largest}/300`);
    if (n4 >= 30) assert.ok(lone4 / n4 < 0.6, `${kind} 네 자리 보기가 정답뿐 ${lone4}/${n4}`);
  }
});

test('board 단계 보기 slotChoices: 셋 다름·1 이상·정답 첫째', () => {
  for (const kind of ['one-two', 'two-two']) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 5 + 2));
      const b1 = p.b % 10; const b2 = Math.floor(p.b / 10);
      const want = { ones: p.a * b1, tens: p.a * b2 * 10, sum: p.answer };
      for (const slot of ['ones', 'tens', 'sum']) {
        const ch = [...C.slotChoices(p, slot, seeded(s * 17 + slot.length))];
        const tag = `${kind} ${p.a}×${p.b} ${slot} ${ch}`;
        assert.equal(ch.length, 3, tag);
        assert.equal(new Set(ch).size, 3, tag);
        assert.equal(ch[0], String(want[slot]), tag);
        for (const c of ch) assert.ok(Number(c) >= 1, tag);
      }
    }
  }
});

test('세 자리 한 줄 세로셈: carryPlan·carryChoices (두 자리 값은 그대로)', () => {
  assert.equal(JSON.stringify(D.carryPlan(376, 5)), JSON.stringify({ onesDigit: 0, carry: 3, tensDigit: 8, carry2: 3, hundredsValue: 18, answer: 1880 }));
  assert.equal(JSON.stringify(D.carryPlan(16, 4)), JSON.stringify({ onesDigit: 4, carry: 2, tensValue: 6, answer: 64 }));
  for (const kind of H) {
    for (let s = 1; s <= 200; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 9 + 1));
      const plan = D.carryPlan(p.a, p.b);
      assert.equal(plan.answer, p.answer);
      assert.equal(plan.hundredsValue * 100 + plan.tensDigit * 10 + plan.onesDigit, p.answer, `${p.a}×${p.b} 자리 합`);
      for (const step of ['ones', 'tensDigit', 'hundreds']) {
        const ch = [...D.carryChoices(p.a, p.b, step, seeded(s * 3 + step.length))];
        const tag = `${kind} ${p.a}×${p.b} ${step} ${ch}`;
        assert.equal(new Set(ch).size, 3, tag);
        const want = step === 'ones' ? plan.onesDigit : step === 'tensDigit' ? plan.tensDigit : plan.hundredsValue;
        assert.equal(ch[0], String(want), tag);
        if (step === 'hundreds') for (const c of ch) assert.ok(Number(c) >= 1, tag);
        else for (const c of ch) assert.match(c, /^\d$/, tag);
      }
    }
  }
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    const modes = { 1: 'carry,carry,pick', 2: 'carry,carry,pick', 3: 'pick,pick,pick', 4: 'board,board,pick', 5: 'board,board,pick', 6: 'pick,pick,pick' };
    for (const lab of [1, 2, 3, 4, 5, 6]) {
      const r = C.makeRound(lab, seeded(s * 11 + lab));
      assert.equal(r.length, 3);
      assert.equal(new Set(r.map((p) => C.exprText(p))).size, 3, `관 ${lab} 식 겹침`);
      assert.equal(r.map((p) => p.mode).join(','), modes[lab], `관 ${lab}`);
      if (lab === 5) assert.ok(r[2].a <= 39 && r[2].b <= 29, '5관 고르기는 작은 수');
      if (lab === 6) assert.equal(new Set(r.map((p) => p.story)).size, 3, '장면 겹침');
    }
    const bingo = C.makeBingo(seeded(s * 17));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => p.answerText)).size, 9, `빙고 답 겹침 seed ${s}`);
    for (const p of bingo) {
      assert.ok(C.BINGO_KINDS.includes(p.kind), p.kind);
      if (p.kind === 'two-two') assert.ok(p.a <= 39 && p.b <= 29, '빙고 두 자리 × 두 자리는 작은 수');
      assert.equal(p.call, C.exprText(p));
      assert.equal(p.speak, C.speakText(p));
      assert.doesNotMatch(p.speak, /[×=□①②:?+]/);
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-2', () => {
  const file = 'kids/subjects/math/mul_three_two.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'base_ten-draw', 'math_bingo', 'mul_by_one-draw', 'mul_div-draw', 'mul_three_two-core', 'math_solo-problems', 'math_solo', 'mul_three_two-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'mul_three_two');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_muldiv.css', '../../css/math_mul_by_one.css', '../../css/math_mul_three_two.css'], 'mul_three_two');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'mul_three_two');
  assert.match(html, /<body class="mx-theme-mul32">/);
  assert.match(html, /href="mul_by_one\.html"/);
  assert.match(html, /href="multiply_divide\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="mul_three_two.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}mul_three_two-core.js`, `${JS}mul_three_two-labs.js`, `${JS}mul_by_one-draw.js`, 'kids/css/math_mul_three_two.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}mul_three_two-labs.js`);
  assert.match(labs, /grade:\s*'3-2'/);
  assert.match(labs, /'1\. 곱셈'/);
  assert.match(labs, /sayQuestion:\s*true/);
  assert.doesNotMatch(labs, /speechSynthesis/);
  assert.doesNotMatch(labs, /#[0-9a-fA-F]{3,6}\b|rgba?\(/, '관 파일 인라인 색 없음');
});

test('3-2 곱셈 퀴즈 자료 12제: 3지선다·단원 원문·검산·번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-2_1.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-2');
  assert.equal(data.unit, '1. 곱셈');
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
    const m = /^(\d+) × (\d+)(은|는|을|를) /.exec(it.question);
    if (m) assert.equal(it.choices[it.answer - 1], String(Number(m[1]) * Number(m[2])), `${it.title} 검산`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
