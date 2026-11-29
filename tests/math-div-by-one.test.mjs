// 3-2 나눗셈 탐험관 시험 (docs/math_3-2_div_spec.md): 계산 부품 DivOneCore(4-1 longDivide 대조), 화면 파일, 퀴즈 자료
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
const W = load([`${JS}div_by_one-core.js`, `${JS}mul_div-core.js`]);
const C = W.DivOneCore;
const M = W.MulDivCore;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const CALC = ['tens-div', 'tens-div-carry', 'nn-even', 'nn-rem', 'nn-carry', 'nn-carry-rem', 'hhh', 'hhh-rem'];
const SIX = ['check-value', 'check-find', 'story'];
const ALL = [...CALC, ...SIX];
const REM = ['nn-rem', 'nn-carry-rem', 'hhh-rem', 'check-find', 'story'];
const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const dg = (n) => ({ h: Math.floor(n / 100) % 10, t: Math.floor(n / 10) % 10, o: n % 10 });
// 보기 글에서 (몫, 나머지) 읽기
function parseQR(text) {
  let m = /^몫 (\d+), 나머지 (\d+)$/.exec(text); if (m) return [+m[1], +m[2]];
  m = /^(\d+)\D*씩, (\d+)\D* 남아요$/.exec(text); if (m) return [+m[1], +m[2]];
  m = /^(\d+)$/.exec(text); if (m) return [+m[1], 0];
  return null;
}

test('표기: token·label·exprText·speakText·stepSpeak·remSpeak·힌트·후보 표', () => {
  assert.equal(C.token(24, 1), '24…1');
  assert.equal(C.token(24, 0), '24');
  assert.equal(C.label(24, 1), '몫 24, 나머지 1');
  assert.equal(C.label(24, 0), '24');
  assert.equal(C.exprText({ kind: 'nn-carry-rem', a: 73, b: 3 }), '73 ÷ 3');
  assert.equal(C.speakText({ kind: 'nn-carry-rem', a: 73, b: 3 }), '73 나누기 3');
  const p = { kind: 'hhh-rem', a: 457, b: 3, q: 152, r: 1 };
  assert.equal(C.stepSpeak(p, 0), '몫의 백의 자리, 4 나누기 3');
  assert.equal(C.stepSpeak(p, 2), '몫의 일의 자리, 7 나누기 3');
  assert.equal(C.remSpeak(p), '나머지, 7 빼기 6');
  for (const k of Object.keys(C.HINTS)) assert.ok(C.HINTS[k].length <= 20, `힌트 길이 ${k}`);
  assert.doesNotMatch(JSON.stringify(C.HINTS), /검산/);
  assert.equal(C.hintFor('없는-이름'), '다시 계산해 봐요');
  for (const [a, b] of C.TENS_CARRY_PAIRS) {
    const at = a / 10;
    assert.ok(a % 10 === 0 && at >= b && at % b !== 0 && a % b === 0 && a / b >= 10, `후보 ${a}÷${b}`);
  }
  assert.equal(C.TENS_CARRY_PAIRS.length, 10);
});

test('종류별 제약 seed 300개: 내림·나머지·몫의 0·longDivide 대조', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 7 + kind.length));
      const tag = `${kind} seed ${s} ${p.a}÷${p.b}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.b >= 2 && p.b <= 9, tag);
      assert.equal(p.q, Math.floor(p.a / p.b), tag);
      assert.equal(p.r, p.a % p.b, tag);
      assert.ok(p.q >= 10, `${tag} 몫 ≥ 10`);
      assert.equal(p.token, C.token(p.q, p.r), tag);
      assert.equal(p.bingoAnswer, String(p.q), tag);
      assert.equal('answer' in p, false, `${tag} answer 필드 없음`);
      assert.equal(JSON.stringify(C.steps(p)), JSON.stringify(M.longDivide(p.a, p.b).steps), `${tag} longDivide 대조`);
      const { h, t, o } = dg(p.a);
      if (REM.includes(kind)) assert.ok(p.r > 0, `${tag} 나머지 있음`);
      if (kind === 'check-value') assert.ok(p.r > 0 && p.a <= 99, tag);
      if (['tens-div', 'tens-div-carry', 'nn-even', 'nn-carry', 'hhh'].includes(kind)) assert.equal(p.r, 0, `${tag} 나누어떨어짐`);
      if (kind !== 'tens-div') for (const st of C.steps(p)) assert.ok(st.q >= 1, `${tag} 몫 숫자에 0 없음`);
      if (kind === 'tens-div') { assert.equal(o, 0, tag); assert.equal(t % p.b, 0, tag); }
      if (kind === 'tens-div-carry') assert.ok(C.TENS_CARRY_PAIRS.some(([a, b]) => a === p.a && b === p.b), tag);
      if (kind === 'nn-even') { assert.ok(p.b <= 4 && t % p.b === 0 && o % p.b === 0 && t >= p.b && o >= 1, tag); }
      if (kind === 'nn-rem') { assert.ok(p.b <= 5 && t >= p.b && t % p.b === 0 && o % p.b !== 0 && o >= p.b, tag); }
      if (kind === 'nn-carry') { assert.ok(p.a <= 99 && t >= p.b && t % p.b !== 0, tag); }
      if (kind === 'nn-carry-rem' || kind === 'story') { assert.ok(p.a <= 99 && t >= p.b && t % p.b !== 0, tag); }
      if (kind === 'hhh' || kind === 'hhh-rem') { assert.ok(p.a >= 100 && p.a <= 999, tag); assert.equal(String(p.q).length, h < p.b ? 2 : 3, `${tag} 몫 자릿수`); }
      if (SIX.includes(kind)) {
        assert.ok(p.question.length <= 25, `${tag} 질문 ${p.question}`);
        if (p.fact) assert.ok(p.fact.length <= 25, `${tag} fact ${p.fact}`);
      }
      if (kind === 'check-value') assert.equal(p.answerText, `${p.b} × ${p.q} + ${p.r} = ${p.a}`, tag);
      else if (kind === 'story') assert.deepEqual(parseQR(p.answerText), [p.q, p.r], tag);
      else assert.equal(p.answerText, C.label(p.q, p.r), tag);
    }
  }
});

test('오답 seed 300개: 2개·다름·대표 오답·약속·검산 불일치·찍기 틈 통계', () => {
  for (const kind of ALL) {
    let smallest = 0; let middle = 0; let largest = 0; let sameQ = 0; let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + 5));
      const ws = C.wrongChoices(p, seeded(s * 31 + 3));
      const tag = `${kind} seed ${s} ${C.exprText(p)}`;
      assert.equal(ws.length, 2, tag);
      assert.equal(new Set([p.answerText, ...ws.map((w) => w.text)]).size, 3, `${tag} ${ws.map((w) => w.text)}`);
      for (const w of ws) assert.ok(C.HINTS[w.mistake], `${tag} 힌트 이름 ${w.mistake}`);
      if (kind === 'check-value') continue;
      const qs = [];
      for (const w of ws) {
        const qr = parseQR(w.text);
        assert.ok(qr, `${tag} 보기 글 ${w.text}`);
        const [q, r] = qr;
        assert.ok(q >= 1, `${tag} 몫 ${q}`);
        if (w.mistake !== 'rem-too-big') {
          assert.notEqual(p.b * q + r, p.a, `${tag} ${w.text} 검산이 맞으면 안 됨`);
          if (REM.includes(kind)) assert.ok(r >= 1 && r < p.b, `${tag} ${w.text} 나머지 약속`);
        } else {
          assert.ok(r >= p.b, `${tag} rem-too-big`);
        }
        qs.push(q);
      }
      if (REM.includes(kind)) { n += 1; if (qs.includes(p.q)) sameQ += 1; assert.equal(ws[0].mistake, 'rem-too-big', `${tag} 대표`); }
      if (['tens-div-carry', 'nn-carry'].includes(kind)) assert.equal(ws[0].mistake, 'no-carry-down', `${tag} 대표`);
      const vals = [p.q, ...qs].sort((x, y) => x - y);
      if (vals[0] === p.q) smallest += 1;
      if (vals[1] === p.q) middle += 1;
      if (vals[2] === p.q) largest += 1;
    }
    if (kind === 'check-value') continue;
    assert.ok(smallest < 270, `${kind} 정답 몫이 가장 작음 ${smallest}/300`);
    assert.ok(middle < 270, `${kind} 정답 몫이 가운데 ${middle}/300`);
    assert.ok(largest < 270, `${kind} 정답 몫이 가장 큼 ${largest}/300`);
    if (n) assert.ok(sameQ / n < 0.5, `${kind} 정답과 몫이 같은 보기 ${sameQ}/${n}`);
  }
  for (let s = 1; s <= 200; s += 1) {
    const p = C.makeProblem('check-value', seeded(s));
    const ws = C.wrongChoices(p, seeded(s + 1));
    for (const w of ws) {
      assert.match(w.text, /^\d+ × \d+ \+ \d+ = \d+$/, `확인 식 모양 ${w.text}`);
      const m = /^(\d+) × (\d+) \+ (\d+) = (\d+)$/.exec(w.text);
      assert.notEqual(+m[1] * +m[2] + +m[3], +m[4], `확인 식 오답은 맞지 않아야 ${w.text}`);
    }
  }
});

test('판 단계 보기: stepChoices·remChoices 셋 다름·범위·정답 첫째', () => {
  for (const kind of ['tens-div-carry', 'nn-even', 'nn-rem', 'nn-carry', 'nn-carry-rem', 'hhh', 'hhh-rem']) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 5 + 2));
      const st = C.steps(p);
      st.forEach((step, i) => {
        const ch = [...C.stepChoices(p, i, seeded(s * 17 + i))];
        const tag = `${kind} ${p.a}÷${p.b} 단계 ${i} ${ch}`;
        assert.equal(new Set(ch).size, 3, tag);
        assert.equal(ch[0], String(step.q), tag);
        for (const c of ch) assert.ok(/^[1-9]$/.test(c), tag);
      });
      if (p.r > 0) {
        const rc = [...C.remChoices(p, seeded(s * 19))];
        const tag = `${kind} ${p.a}÷${p.b} 나머지 ${rc}`;
        assert.equal(new Set(rc).size, 3, tag);
        assert.equal(rc[0], String(p.r), tag);
        for (const c of rc) assert.ok(Number(c) >= 1, tag);
      }
    }
  }
});

test('질문·읽는 글: 기호 없음·이모지 없음', () => {
  for (const kind of ALL) {
    for (let s = 1; s <= 100; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 3 + 1));
      const sp = C.speakText(p);
      const body = kind === 'story' ? sp.replace(/\?$/, '') : sp;
      assert.doesNotMatch(body, /[÷×=+−\-…□]/, `${kind} 읽는 글 ${sp}`);
      assert.doesNotMatch(sp, EMOJI, kind);
      if (!SIX.includes(kind)) assert.ok(`${C.exprText(p)}의 몫과 나머지는?`.length <= 25, kind);
      for (let i = 0; i < C.steps(p).length; i += 1) assert.doesNotMatch(C.stepSpeak(p, i), /[÷×=+−\-…]/);
      if (p.r > 0) assert.doesNotMatch(C.remSpeak(p), /[÷×=+−\-…]/);
    }
  }
});

test('한 판·빙고', () => {
  const modes = { 1: 'pick,pick,board', 2: 'board,board,pick', 3: 'board,board,pick', 4: 'board,board,pick', 5: 'board,board,pick', 6: 'pick,pick,pick' };
  for (let s = 1; s <= 200; s += 1) {
    for (const lab of [1, 2, 3, 4, 5, 6]) {
      const r = C.makeRound(lab, seeded(s * 11 + lab));
      assert.equal(r.length, 3);
      assert.equal(new Set(r.map((p) => C.exprText(p))).size, 3, `관 ${lab} 식 겹침`);
      assert.equal(r.map((p) => p.mode).join(','), modes[lab], `관 ${lab}`);
    }
    assert.equal(C.makeRound(6, seeded(s)).map((p) => p.kind).join(','), 'check-value,check-find,story');
    const bingo = C.makeBingo(seeded(s * 17));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => p.bingoAnswer)).size, 9, `빙고 몫 겹침 seed ${s}`);
    for (const p of bingo) {
      assert.ok(C.BINGO_KINDS.includes(p.kind), p.kind);
      assert.equal(p.r, 0);
      assert.equal(p.call, C.exprText(p));
      assert.equal(p.speak, C.speakText(p));
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-2', () => {
  const file = 'kids/subjects/math/div_by_one.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'mul_div-draw', 'div_by_one-core', 'div_by_one-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'div_by_one');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_muldiv.css', '../../css/math_div_by_one.css'], 'div_by_one');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'div_by_one');
  assert.match(html, /<body class="mx-theme-div32">/);
  assert.match(html, /href="division_concept\.html"/);
  assert.match(html, /href="multiply_divide\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="div_by_one.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}div_by_one-core.js`, `${JS}div_by_one-labs.js`, 'kids/css/math_div_by_one.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}div_by_one-labs.js`);
  assert.match(labs, /grade:\s*'3-2'/);
  assert.match(labs, /'2\. 나눗셈'/);
  assert.match(labs, /sayQuestion:\s*true/);
  assert.doesNotMatch(labs, /speechSynthesis/);
  assert.doesNotMatch(labs, /검산/);
  assert.doesNotMatch(labs, /#[0-9a-fA-F]{3,6}\b|rgba?\(/, '관 파일 인라인 색 없음');
});

test('3-2 나눗셈 퀴즈 자료 12제: 3지선다·단원 원문·검산·번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-2_2.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-2');
  assert.equal(data.unit, '2. 나눗셈');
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
    assert.doesNotMatch(JSON.stringify(it), /민수|민서|검산/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
    const m = /^(\d+) ÷ (\d)(은|는|의) /.exec(it.question);
    if (m) {
      const a = +m[1]; const b = +m[2];
      const want = a % b ? `몫 ${Math.floor(a / b)}, 나머지 ${a % b}` : String(a / b);
      assert.equal(it.choices[it.answer - 1], want, `${it.title} 검산`);
    }
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
