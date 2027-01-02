// 3-1 덧셈과 뺄셈 탐험관 시험 (docs/math_3-1_addsub_spec.md): 계산 부품 ThreeDigitCore, 화면 파일, 퀴즈 자료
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
const C = load([`${JS}add_sub_three-core.js`]).ThreeDigitCore;
const MINUS = '−';

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const CALC = ['add-none', 'add-one-o', 'add-one-h', 'add-one-t', 'add-two', 'add-two-th', 'add-three',
  'sub-none', 'sub-one-t', 'sub-one-h', 'sub-two', 'sub-zero', 'sub-hundred'];
const ALL = [...CALC, 'est-add', 'est-sub', 'box-find'];
const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const dg = (n) => ({ h: Math.floor(n / 100) % 10, t: Math.floor(n / 10) % 10, o: n % 10 });

// 자리마다 받아올림 여부 [일→십, 십→백, 백→천]
function carries(a, b) {
  const x = dg(a); const y = dg(b);
  const c1 = x.o + y.o >= 10;
  const c2 = x.t + y.t + (c1 ? 1 : 0) >= 10;
  const c3 = x.h + y.h + (c2 ? 1 : 0) >= 10;
  return [c1, c2, c3];
}
// 자리마다 받아내림 여부 [십→일, 백→십]
function borrows(a, b) {
  const x = dg(a); const y = dg(b);
  const b1 = x.o < y.o;
  const b2 = x.t - (b1 ? 1 : 0) < y.t;
  return [b1, b2];
}
const CARRY = {
  'add-none': [false, false, false], 'add-one-o': [true, false, false], 'add-one-h': [false, false, true],
  'add-one-t': [false, true, false], 'add-two': [true, true, false], 'add-two-th': [false, true, true], 'add-three': [true, true, true],
};
const BORROW = {
  'sub-none': [false, false], 'sub-one-t': [true, false], 'sub-one-h': [false, true], 'sub-two': [true, true],
  'sub-zero': [true, true], 'sub-hundred': [true, true],
};
const PRIMARY = {
  'add-none': 'over-carry', 'add-one-o': 'no-carry', 'add-one-t': 'no-carry', 'add-one-h': 'no-thousand', 'add-two': 'no-carry',
  'add-two-th': 'lost-carry', 'add-three': 'lost-carry', 'sub-none': 'over-borrow', 'sub-one-t': 'no-borrow-mark',
  'sub-one-h': 'no-borrow-mark', 'sub-two': 'no-borrow-mark', 'sub-zero': 'zero-passthrough', 'sub-hundred': 'zero-passthrough',
};
const PRIMARY_DELTA = {
  'add-none': 10, 'add-one-o': -10, 'add-one-t': -100, 'add-one-h': -1000, 'add-two': -110, 'add-two-th': -100, 'add-three': -10,
  'sub-none': -10, 'sub-one-t': 10, 'sub-one-h': 100, 'sub-two': 110, 'sub-zero': 100, 'sub-hundred': 100,
};

test('표기: digits·josaNum·exprText·speakText·estQuestion·힌트', () => {
  assert.equal(JSON.stringify(C.digits(1237)), JSON.stringify({ th: 1, h: 2, t: 3, o: 7 }));
  for (const [n, j] of [[411, '은'], [245, '는'], [246, '은'], [700, '은'], [1000, '은'], [612, '는'], [503, '은'], [99, '는'], [10, '은']]) {
    assert.equal(C.josaNum(n, 'eunneun'), j, `josaNum ${n}`);
  }
  assert.equal(C.josaNum(245, 'iga'), '가');
  assert.equal(C.josaNum(246, 'eul'), '을');
  assert.equal(C.exprText({ kind: 'sub-two', op: MINUS, a: 503, b: 278 }), `503 ${MINUS} 278`);
  assert.equal(C.exprText({ kind: 'box-find', form: 'plus', b: 245, c: 612 }), '□ + 245 = 612');
  assert.equal(C.exprText({ kind: 'box-find', form: 'minus', b: 128, c: 455 }), `□ ${MINUS} 128 = 455`);
  assert.equal(C.speakText({ kind: 'box-find', form: 'plus', b: 245, c: 612 }), '네모 더하기 245는 612');
  assert.equal(C.speakText({ kind: 'box-find', form: 'minus', b: 126, c: 455 }), '네모 빼기 126은 455');
  assert.equal(C.speakText({ kind: 'add-two', op: '+', a: 356, b: 278 }), '356 더하기 278');
  assert.equal(C.estQuestion({ kind: 'est-add', op: '+', a: 298, b: 411 }), '298 + 411은 약 몇백?');
  assert.equal(C.estQuestion({ kind: 'est-sub', op: MINUS, a: 612, b: 289 }), `612 ${MINUS} 289는 약 몇백?`);
  for (const k of Object.keys(C.HINTS)) assert.ok(C.HINTS[k].length <= 20, `힌트 길이 ${k}`);
  assert.equal(C.hintFor('없는-이름'), '다시 계산해 봐요');
  assert.equal(C.hintFor('no-borrow-mark'), '받아내림한 자리는 1 작아져요');
});

test('종류별 자리 제약 seed 300개: 받아올림·받아내림 횟수·답 범위·어림·□', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 7 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      if (kind === 'box-find') {
        assert.ok(p.b >= 100 && p.b <= 999 && p.c >= 100 && p.c <= 999, `${tag} 세 자리`);
        assert.ok(p.answer >= 100 && p.answer <= 999, `${tag} □ 세 자리`);
        if (p.form === 'plus') { assert.equal(p.answer + p.b, p.c, tag); assert.ok(p.c + p.b <= 999, tag); }
        else { assert.equal(p.form, 'minus', tag); assert.equal(p.answer - p.b, p.c, tag); assert.ok(p.c - p.b >= 100, tag); }
        continue;
      }
      assert.ok(p.a >= 100 && p.a <= 999 && p.b >= 100 && p.b <= 999, `${tag} 두 수 세 자리`);
      if (kind.startsWith('est-')) {
        for (const [n, r] of [[p.a, p.ra], [p.b, p.rb]]) {
          assert.ok(r % 100 === 0 && r >= 200 && r <= 800, `${tag} 몇백 ${r}`);
          const d = Math.abs(n - r);
          assert.ok(d >= 1 && d <= 15, `${tag} 몇백과의 차 ${n}`);
        }
        if (kind === 'est-add') {
          assert.equal(p.answer, p.ra + p.rb, tag); assert.equal(p.exact, p.a + p.b, tag); assert.ok(p.answer <= 900, tag);
        } else {
          assert.equal(p.answer, p.ra - p.rb, tag); assert.equal(p.exact, p.a - p.b, tag); assert.ok(p.answer >= 200, tag);
        }
        assert.equal(Math.round(p.exact / 100) * 100, p.answer, `${tag} 어림이 가장 가까운 몇백`);
        assert.equal(p.answerText, `약 ${p.answer}`, tag);
        continue;
      }
      assert.equal(p.answerText, String(p.answer), tag);
      if (kind.startsWith('add-')) {
        assert.equal(p.op, '+', tag);
        assert.equal(p.answer, p.a + p.b, tag);
        assert.equal(JSON.stringify(carries(p.a, p.b)), JSON.stringify(CARRY[kind]), `${tag} 받아올림 ${p.a}+${p.b}`);
      } else {
        assert.equal(p.op, MINUS, tag);
        assert.equal(p.answer, p.a - p.b, tag);
        assert.equal(JSON.stringify(borrows(p.a, p.b)), JSON.stringify(BORROW[kind]), `${tag} 받아내림 ${p.a}-${p.b}`);
        if (['sub-none', 'sub-one-t', 'sub-one-h'].includes(kind)) assert.ok(p.answer >= 100, `${tag} 3관 답 ≥ 100`);
        else assert.ok(p.answer >= 10, `${tag} 4관 답 ≥ 10`);
        if (kind === 'sub-zero') { assert.equal(dg(p.a).t, 0, tag); assert.notEqual(dg(p.a).o, 0, tag); }
        if (kind === 'sub-hundred') { assert.equal(p.a % 100, 0, tag); assert.notEqual(dg(p.b).o, 0, tag); }
      }
    }
  }
  // 200 − 1xx 도 나온다(4관 ah−1 ≥ bh)
  let has200 = false;
  for (let s = 1; s <= 3000 && !has200; s += 1) has200 = C.makeProblem('sub-hundred', seeded(s)).a === 200;
  assert.ok(has200, 'sub-hundred에 200 − 1xx');
});

test('오답 seed 300개: 정확히 2개·정답·서로와 다름·값 ≥ 1·대표 오답·찍기 틈 통계', () => {
  for (const kind of ALL) {
    let smallest = 0; let middle = 0; let lone4 = 0; let n4 = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + 5));
      const ws = C.wrongChoices(p, seeded(s * 31 + 3));
      const tag = `${kind} seed ${s} ${C.exprText(p)}`;
      assert.equal(ws.length, 2, tag);
      const texts = [p.answerText, ...ws.map((w) => w.text)];
      assert.equal(new Set(texts).size, 3, `${tag} ${texts}`);
      for (const w of ws) {
        assert.ok(w.value >= 1, `${tag} 값 ${w.value}`);
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 이름 ${w.mistake}`);
        if (kind.startsWith('est-')) {
          assert.equal(w.text, `약 ${w.value}`, tag);
          assert.ok(w.value % 100 === 0 && w.value >= 100 && w.value <= 900, `${tag} 어림 오답 ${w.value}`);
        } else {
          assert.equal(w.text, String(w.value), tag);
        }
      }
      if (PRIMARY[kind]) {
        const want = p.answer + PRIMARY_DELTA[kind];
        if (want >= 1) {
          assert.equal(ws[0].mistake, PRIMARY[kind], `${tag} 대표 오답`);
          assert.equal(ws[0].value, want, `${tag} 대표 오답 값`);
        }
      }
      if (kind === 'box-find') assert.equal(ws[0].mistake, 'wrong-op', tag);
      const vals = [p.answer, ...ws.map((w) => w.value)].sort((x, y) => x - y);
      if (vals[0] === p.answer) smallest += 1;
      if (vals[1] === p.answer) middle += 1;
      if (p.answer >= 1000) {
        n4 += 1;
        if (ws.every((w) => w.value < 1000)) lone4 += 1;
      }
    }
    assert.ok(smallest < 270, `${kind} 정답이 가장 작은 보기 ${smallest}/300`);
    assert.ok(middle < 270, `${kind} 정답이 가운데 ${middle}/300`);
    if (n4) assert.ok(lone4 / n4 < 0.6, `${kind} 네 자리 보기가 정답뿐 ${lone4}/${n4}`);
  }
});

test('질문·읽는 글: 25자·기호 없음·이모지 없음', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 100; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 3 + 1));
      const q = kind.startsWith('est-') ? C.estQuestion(p) : `${C.exprText(p)} = ?`;
      assert.ok(q.length <= 25, `${kind} 질문 길이 ${q}`);
      const sp = C.speakText(p);
      assert.doesNotMatch(sp, /[+=□−]/, `${kind} 읽는 글 ${sp}`);
      assert.doesNotMatch(sp, EMOJI, kind);
    }
  }
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (const lab of [1, 2, 3, 4, 5]) {
      const r = C.makeRound(lab, seeded(s * 11 + lab));
      assert.equal(r.length, 3);
      assert.equal(new Set(r.map((p) => C.exprText(p))).size, 3, `관 ${lab} 식 겹침`);
      const modes = r.map((p) => p.mode).join(',');
      assert.equal(modes, lab === 5 ? 'pick,pick,pick' : 'column,column,pick', `관 ${lab}`);
    }
    const r1 = C.makeRound(1, seeded(s));
    assert.equal(r1[0].kind, 'add-none');
    assert.ok(['add-one-o', 'add-one-h'].includes(r1[1].kind), r1[1].kind);
    assert.equal(r1[2].kind, 'add-one-t');
    assert.equal(JSON.stringify(C.makeRound(2, seeded(s)).map((p) => p.kind)), JSON.stringify(['add-two', 'add-two-th', 'add-three']));
    assert.equal(JSON.stringify(C.makeRound(3, seeded(s)).map((p) => p.kind)), JSON.stringify(['sub-none', 'sub-one-t', 'sub-one-h']));
    assert.equal(JSON.stringify(C.makeRound(4, seeded(s)).map((p) => p.kind)), JSON.stringify(['sub-two', 'sub-zero', 'sub-hundred']));
    assert.equal(JSON.stringify(C.makeRound(5, seeded(s)).map((p) => p.kind)), JSON.stringify(['est-add', 'est-sub', 'box-find']));

    const bingo = C.makeBingo(seeded(s * 17));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => p.answerText)).size, 9, `빙고 답 겹침 seed ${s}`);
    for (const p of bingo) {
      assert.ok(C.BINGO_KINDS.includes(p.kind), p.kind);
      assert.ok(p.answer >= 100 && p.answer <= 999, `빙고 답 ${p.answer}`);
      assert.equal(p.call, C.exprText(p));
      assert.equal(p.speak, C.speakText(p));
    }
  }
  let seenH = false; let seenO = false;
  for (let s = 1; s <= 200; s += 1) { const k = C.makeRound(1, seeded(s * 5))[1].kind; if (k === 'add-one-h') seenH = true; else seenO = true; }
  assert.ok(seenH && seenO, '1관 둘째 문제 반반');
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-1', () => {
  const file = 'kids/subjects/math/add_sub_three.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'base_ten-draw', 'math_column-draw', 'math_bingo', 'add_sub_three-core', 'math_solo-problems', 'math_solo', 'add_sub_three-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'add_sub_three');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_add_sub_three.css'], 'add_sub_three');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'add_sub_three');
  assert.match(html, /<body class="mx-theme-add3">/);
  assert.match(html, /href="add_sub_two\.html"/, '아래 계단 칩');
  assert.match(html, /href="number_three\.html"/, '세 자리 수 칩');
  assert.equal(read('kids/subjects/math/math.html').split('href="add_sub_three.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}add_sub_three-core.js`, `${JS}add_sub_three-labs.js`, 'kids/css/math_add_sub_three.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}add_sub_three-labs.js`);
  assert.match(labs, /grade:\s*'3-1'/);
  assert.match(labs, /'1\. 덧셈과 뺄셈'/);
  assert.match(labs, /sayQuestion:\s*true/);
  assert.match(labs, /rememberTab:\s*true/);
  assert.doesNotMatch(labs, /speechSynthesis/);
  assert.doesNotMatch(labs, /#[0-9a-fA-F]{3,6}\b|rgba?\(/, '관 파일 인라인 색 없음');
});

test('3-1 덧셈과 뺄셈 퀴즈 자료 12제: 3지선다·단원 원문·검산·보기 번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-1_1.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-1');
  assert.equal(data.unit, '1. 덧셈과 뺄셈');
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
    // 식 문제는 정답 검산
    const m = /(\d{3}) ([+−]) (\d{3})(?!은 약)/.exec(it.question);
    if (m && !/약/.test(it.question)) {
      const v = m[2] === '+' ? Number(m[1]) + Number(m[3]) : Number(m[1]) - Number(m[3]);
      assert.equal(it.choices[it.answer - 1].replace(/[^\d]/g, ''), String(v), `${it.title} 검산`);
    }
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
