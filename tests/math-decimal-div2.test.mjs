// 6-2 소수의 나눗셈(소수 ÷ 소수) 탐험관 시험 (docs/math_6-2_decdiv_spec.md): 계산 부품 DecDiv2Core, 그리기 순수 함수 DecDiv2Draw, 6-1 보기 고르기 꺼내기, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}math_choice-slots.js`, `${JS}decimal_div-core.js`, `${JS}decimal_div2-core.js`, `${JS}decimal_div2-draw.js`]);
const DD = W.DecDivCore;
const C = W.DecDiv2Core;
const D = W.DecDiv2Draw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 시험 쪽 소수: 글 → 만분의 1 단위 정수 (코어를 믿지 않음)
const SCALE = 10000;
function units(t) {
  const m = /^(\d+)(?:\.(\d{1,4}))?$/.exec(String(t));
  if (!m) return null;
  return Number(m[1]) * SCALE + Number((m[2] || '').padEnd(4, '0'));
}
function fmtUnits(u) {
  const ip = Math.floor(u / SCALE);
  const fp = String(u % SCALE).padStart(4, '0').replace(/0+$/, '');
  return fp ? `${ip}.${fp}` : String(ip);
}
const dp = (t) => (String(t).split('.')[1] || '').length;
const digitStr = (t) => String(t).replace('.', '').replace(/^0+/, '');
const times10 = (t, k) => fmtUnits(units(t) * 10 ** k);

const KINDS = [...new Set([...Object.values(C.LAB_KINDS).flat(), ...C.PRACTICE_KINDS])];
const POINT_KINDS = ['scale-tenth', 'scale-hundredth', 'diff-shift'];
const SHIFT_BOARD = ['same-tenth', 'same-hundredth', 'diff-more', 'diff-less', 'nat-tenth', 'nat-hundredth'];
const WHOLE_ANS = ['same-tenth', 'same-hundredth', 'nat-tenth', 'nat-hundredth', 'nat-story', 'rest-count', 'round-0'];

function readExpr(p) {
  const m = /^(\d+(?:\.\d+)?) ÷ (\d+(?:\.\d+)?)$/.exec(p.expr);
  assert.ok(m, `${p.kind} 식 꼴 ${p.expr}`);
  return [m[1], m[2]];
}

// 종류마다 정답(글)과 수 범위 (명세 §2-1)
function expectOf(p) {
  const k = p.kind;
  const [aT, bT] = readExpr(p);
  const aU = units(aT), bU = units(bT);
  const tag = `${k} ${p.expr}`;
  assert.notEqual(aU, bU, `${tag} a ≠ b`);
  assert.doesNotMatch(aT + bT, /\.\d*0$/, `${tag} 끝자리 0`);
  if (k.startsWith('round-')) {
    const P = Number(k.slice(-1));
    const b = Number(bT);
    assert.ok([3, 6, 7, 9, 11].includes(b), `${tag} 나누는 수`);
    assert.ok(dp(aT) <= 1 && aU >= SCALE && aU <= 29 * SCALE, `${tag} 나누어지는 수`);
    if (P === 0) assert.ok(aU > bU, `${tag} a > b`);
    const T = Math.floor((aU * 10 ** (P + 2)) / (b * SCALE));  // 구하려는 자리 + 2까지 내림
    assert.notEqual((aU * 10 ** (P + 2)) % (b * SCALE), 0, `${tag} 나누어떨어짐`);
    const t1 = Math.floor(T / 10);
    const up = t1 % 10 >= 5;
    const ans = Math.floor(t1 / 10) + (up ? 1 : 0);
    assert.notEqual(ans % 10 === 0 && P > 0, true, `${tag} 답 끝자리 0`);
    assert.equal(p.round.up, up, `${tag} 올림/버림`);
    const downT = Math.floor(T / 10) + (T % 10 >= 5 ? 1 : 0);
    assert.equal(DD.fmt(p.round.down), fmtUnits((downT * SCALE) / 10 ** (P + 1)), `${tag} place-down 값`);
    const vs = String(Math.floor(T / 10)).padStart(P + 2, '0');
    assert.equal(p.round.text, `${vs.slice(0, -(P + 1))}.${vs.slice(-(P + 1))}…`, `${tag} 띠 글 ${p.round.text}`);
    const out = fmtUnits((ans * SCALE) / 10 ** P);
    if (P > 0) assert.equal(dp(out), P, `${tag} 자리 수 ${out}`);
    if (P === 0) assert.ok(ans >= 1, `${tag} 일의 자리 답 ≥ 1`);
    return out;
  }
  if (k.startsWith('rest-')) {
    const b = Number(bT);
    assert.ok(b >= 2 && b <= 9 && dp(aT) === 1, `${tag} 범위`);
    assert.ok(aU >= 51000 && aU <= 499000, `${tag} 나누어지는 수`);
    const q = Math.floor(aU / (b * SCALE));
    const r = aU - q * b * SCALE;
    assert.ok(q >= 3 && q <= 9, `${tag} 몫 ${q}`);
    assert.ok(r >= 3000 && r % 1000 === 0 && r % 10000 !== 0, `${tag} 남는 양 ${fmtUnits(r)}`);
    assert.equal(p.rest.q, q, tag);
    assert.equal(DD.fmt(p.rest.r), fmtUnits(r), tag);
    return k === 'rest-count' ? String(q) : fmtUnits(r);
  }
  const kk = dp(bT);
  const A = times10(aT, kk), B = Number(times10(bT, kk));
  assert.ok(B <= 99 && B % 10 !== 0, `${tag} 옮긴 나누는 수 ${B}`);
  assert.equal(p.shift.k, kk, `${tag} 옮길 칸`);
  assert.equal(DD.fmt(p.shift.A), A, `${tag} 옮긴 나누어지는 수`);
  assert.equal(p.shift.B, B, `${tag} 옮긴 나누는 수`);
  assert.equal(p.shift.appended, Math.max(0, kk - dp(aT)), `${tag} 붙인 0`);
  if (k === 'scale-same') return `${A} ÷ ${B}`;
  if (k === 'diff-shift') {
    assert.ok(p.question.includes(`□ ÷ ${B}`), `${tag} 질문 꼴 ${p.question}`);
    return A;
  }
  assert.equal((aU * SCALE) % bU, 0, `${tag} 나누어떨어짐`);
  const qU = (aU * SCALE) / bU;
  assert.ok(dp(fmtUnits(qU)) <= 2, `${tag} 몫 소수 둘째 자리까지`);
  assert.notEqual(qU, SCALE, `${tag} 몫 1`);
  const ld = DD.longDiv(DD.norm({ n: Number(A.replace('.', '')), p: dp(A) }), B);
  assert.ok(ld && ld.digits.length <= 4 && ld.steps.length <= 4, `${tag} 옮긴 세로셈 칸·단계`);
  if (k.startsWith('scale-')) {
    assert.ok(Number(bT) < 1 && B <= 9 && qU % SCALE === 0 && qU / SCALE >= 12 && qU / SCALE <= 99, `${tag} 범위`);
    assert.equal(dp(aT), kk, `${tag} 자리 수 같음`);
    assert.equal(p.helper, `${A} ÷ ${B} = ${fmtUnits(qU)}`, `${tag} 도움 식`);
  }
  if (k.startsWith('same-')) {
    assert.equal(dp(aT), kk, `${tag} 자릿수 같음`);
    assert.equal(qU % SCALE, 0, `${tag} 자연수 몫`);
  }
  if (k === 'diff-more') { assert.ok(dp(aT) === 2 && kk === 1 && bU > SCALE, `${tag} 자릿수·b > 1`); assert.equal(dp(fmtUnits(qU)), 1, `${tag} 몫 소수 한 자리`); }
  if (k === 'diff-less') assert.ok(dp(aT) === 1 && kk === 2 && aU >= 11000 && aU <= 99000, `${tag} 자릿수·a 범위`);
  if (k.startsWith('nat-')) { assert.equal(dp(aT), 0, `${tag} 자연수`); assert.equal(qU % SCALE, 0, `${tag} 자연수 몫`); }
  if (k === 'nat-tenth') assert.ok(kk === 1 && bU > SCALE, `${tag} b > 1`);
  if (k === 'nat-hundredth') assert.ok(kk === 2 && bU < SCALE, `${tag} b < 1`);
  if (qU % SCALE === 0) assert.ok(qU / SCALE >= 3, `${tag} 자연수 몫 ≥ 3`);
  return fmtUnits(qU);
}

// 숫자 받침: 0·1·3·6·7·8 있음
const HAS = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 };
function checkEnd(text, tag) {
  assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const m = /(\d)(이에요|예요)\.$/.exec(text);
  if (m) assert.equal(m[2], HAS[m[1]] ? '이에요' : '예요', `${tag} 조사 ${text}`);
  for (const mm of text.matchAll(/(\d)(이라|라)(?= )/g)) assert.equal(mm[2], HAS[mm[1]] ? '이라' : '라', `${tag} 조사 ${mm[0]}`);
}

test('순수 함수·6-1 보기 고르기 꺼내기', () => {
  for (const f of ['arrangeChoices', 'pickPosChoices', 'dec', 'cmpDec', 'shiftDec', 'pow10', 'isValidCand']) assert.equal(typeof DD[f], 'function', `6-1 내보내기 ${f}`);
  const sh = C.shift({ n: 78, p: 1 }, { n: 26, p: 2 });
  assert.equal(sh.k, 2); assert.equal(DD.fmt(sh.A), '780'); assert.equal(sh.B, 26); assert.equal(sh.appended, 1);
  assert.equal(DD.fmt(C.divDec({ n: 504, p: 2 }, { n: 14, p: 1 })), '3.6');
  const r1 = C.roundQ({ n: 2, p: 0 }, 3, 1);
  assert.equal(DD.fmt(r1.answer), '0.7'); assert.equal(r1.up, true); assert.equal(r1.text, '0.66…'); assert.equal(DD.fmt(r1.down), '0.67');
  assert.equal(DD.fmt(C.roundQ({ n: 17, p: 0 }, 6, 0).answer), '3');
  assert.equal(DD.fmt(C.roundQ({ n: 53, p: 1 }, 7, 2).answer), '0.76');
  const rd = C.restDiv({ n: 153, p: 1 }, 4);
  assert.equal(rd.q, 3); assert.equal(DD.fmt(rd.r), '3.3');
  for (const [m, h] of Object.entries(C.HINTS)) assert.ok(h.length <= 26, `힌트 길이 ${m} ${h}`);
  for (const [a, b, q, r] of [[15.3, 4, 3, 3.3], [48.7, 8, 6, 0.7], [29.3, 3, 9, 2.3], [5.3, 1, 5, 0.3]]) {
    const w = Array.from(D.restLayout(a, b, q, r, 300));
    assert.equal(w.length, q + 1);
    assert.ok(Math.abs(w.reduce((x, y) => x + y, 0) - 300) < 0.01, `조각 합 ${w}`);
    assert.ok(w[w.length - 1] >= 20, `남은 조각 ${w}`);
    if (b > 1) for (const x of w.slice(0, -1)) assert.ok(x >= 24, `조각 폭 ${a}÷${b} ${w}`);
  }
});

test('문제 seed 300개: 정답 검산·범위·판·글 길이·해설', () => {
  for (const kind of KINDS) {
    const pairs = new Set();
    let up = 0, big = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.mode, 'pick', tag);
      assert.equal(p.answerText, expectOf(p), `${tag} 정답 ${p.expr} ${p.question}`);
      if (p.answer) assert.equal(DD.fmt(p.answer), p.answerText, `${tag} answer와 글`);
      assert.doesNotMatch(p.answerText, /\.\d*0$/, `${tag} 끝 0`);
      assert.ok([...p.question].length <= 30, `${tag} 질문 ${p.question}`);
      assert.ok([...(p.fact || '')].length <= 40, `${tag} fact ${p.fact}`);
      if (kind === 'nat-story' || kind.startsWith('rest-')) assert.ok(p.fact && p.story && p.story.count, `${tag} 이야기`);
      checkEnd(p.explain, tag);
      assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답 ${p.explain}`);
      assert.doesNotMatch(p.question + p.explain + (p.fact || '') + (p.helper || ''), /\d\s*번(?!째)|역수|자연수까지/, `${tag} 숫자+번·역수·「자연수까지」`);
      assert.equal(p.board, SHIFT_BOARD.includes(kind) ? 'shift' : (kind.startsWith('rest-') ? 'rest' : null), `${tag} 판`);
      if (kind.startsWith('round-')) { if (p.round.up) up += 1; }
      if (kind.startsWith('rest-') && units(DD.fmt(p.rest.r)) >= SCALE) big += 1;
      if (kind.startsWith('rest-')) {
        const w = Array.from(D.restLayout(units(DD.fmt(p.a)) / SCALE, p.rest.q === 0 ? 1 : Number(DD.fmt(p.b)), p.rest.q, units(DD.fmt(p.rest.r)) / SCALE, 300));
        for (const x of w.slice(0, -1)) assert.ok(x >= 24, `${tag} 조각 폭 ${w}`);
        assert.ok(w[w.length - 1] >= 20, `${tag} 남은 조각 ${w}`);
      }
      pairs.add(p.expr);
    }
    assert.ok(pairs.size >= 15, `${kind} 서로 다른 (a, b) ${pairs.size}`);
    if (kind.startsWith('round-')) assert.ok(up >= 105 && up <= 195, `${kind} 올림/버림 반반 ${up}/300`);
    if (kind.startsWith('rest-')) assert.ok(big >= 150, `${kind} 남는 양 ≥ 1 반 이상 ${big}/300`);
  }
});

test('오답 seed 300개: 2개·다름·값·정답 자리·다수결·메움·힌트', () => {
  for (const kind of KINDS) {
    const pos = [0, 0, 0];
    let maj = 0, majN = 0, slip = 0, sameCnt = 0, noPointOnly = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = Array.from(C.wrongChoices(p, rng));
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      for (const w of wrongs) {
        const h = C.hintFor(w.mistake, p);
        assert.ok(h && h !== '다시 생각해 봐요' && [...h].length <= 26, `${tag} 힌트 ${w.mistake} ${h}`);
        if (w.mistake === 'count-slip') slip += 1;
        if (p.round || kind.startsWith('rest-')) assert.doesNotMatch(h, /옮긴/, `${tag} 옮기기 없는 문제에 옮기기 힌트 ${h}`);
      }
      if (kind === 'scale-same') {
        const parts = all.map((t) => t.split(' ÷ '));
        for (const t of all) assert.match(t, /^\d+(\.\d+)? ÷ \d+(\.\d+)?$/, `${tag} 식 보기 ${t}`);
        const vals = all.map((t) => { const [x, y] = t.split(' ÷ '); return units(x) / units(y); });
        assert.equal(new Set(vals).size, 3, `${tag} 몫 다름 ${all}`);
        const sameFirst = parts.every((x) => x[0] === parts[0][0]);
        const sameSecond = parts.every((x) => x[1] === parts[0][1]);
        assert.ok(sameFirst || sameSecond, `${tag} 한쪽 수가 같음 ${all}`);
        if (sameFirst) sameCnt += 1;
        if (all.filter((t) => !t.includes('.')).length === 1 && !p.answerText.includes('.') === true) noPointOnly += 1;
        continue;
      }
      const U = all.map(units);
      for (let i = 0; i < 3; i += 1) assert.ok(U[i] > 0, `${tag} 0 이하 ${all}`);
      assert.equal(new Set(U).size, 3, `${tag} 값 겹침 ${all}`);
      for (const t of all) assert.doesNotMatch(t, /\.\d*0$/, `${tag} 끝 0 ${t}`);
      if (kind === 'rest-count') for (const t of all) assert.match(t, /^\d+$/, `${tag} 봉지 수는 자연수 ${all}`);
      const sorted = [...U].sort((a, b) => a - b);
      pos[sorted.indexOf(U[0])] += 1;
      if (!POINT_KINDS.includes(kind)) {
        const key = all.map((t) => [digitStr(t), dp(t)]);
        const score = key.map((a, i) => key.reduce((acc, b, j) => acc + (i === j ? 0 : (a[0] === b[0]) + (a[1] === b[1])), 0));
        const top = Math.max(...score);
        if (score.filter((x) => x === top).length === 1) { majN += 1; if (score[0] === top) maj += 1; }
      }
    }
    if (kind === 'scale-same') {
      assert.ok(sameCnt >= 100 && sameCnt <= 200, `${kind} 앞 수 같음/뒤 수 같음 반반 ${sameCnt}`);
      assert.ok(noPointOnly / 300 < 0.5, `${kind} 소수점 없는 식이 정답 하나뿐 ${noPointOnly}`);
      continue;
    }
    for (let i = 0; i < 3; i += 1) assert.ok(pos[i] / 300 < 0.7, `${kind} 정답 자리 ${i} 쏠림 ${pos}`);
    const skipSlot = kind === 'scale-hundredth';
    if (!skipSlot) for (let i = 0; i < 3; i += 1) assert.ok(pos[i] / 300 >= 0.1, `${kind} 정답 자리 ${i} 드묾 ${pos}`);
    if (majN >= 50) assert.ok(maj / majN < 0.6, `${kind} 두 칸 다수결이 정답 ${maj}/${majN}`);
    assert.ok(slip / 600 <= 1 / 3, `${kind} 메움 비율 ${slip}/600`);
  }
});

test('한 판·연습 마당', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => p.expr)).size, 3, `관 ${lab} 중복 없음`);
      assert.deepEqual(round.map((p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
      if (lab === 2) {
        assert.ok(units(DD.fmt(round[0].b)) < SCALE && units(DD.fmt(round[2].b)) > SCALE, `2관 b < 1·b > 1 ${round.map((p) => p.expr)}`);
      }
      if (lab === 6) assert.equal(new Set(round.map((p) => p.story.thing)).size, 3, '6관 이야기 겹침 없음');
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.deepEqual(r7.map((p) => p.kind).sort(), Array.from(C.PRACTICE_KINDS).sort(), '연습 마당 배분');
    for (let i = 1; i < 10; i += 1) assert.notEqual(r7[i].kind, r7[i - 1].kind, '이웃한 두 문제가 같은 종류');
    assert.equal(new Set(r7.map((p) => p.expr)).size, 10, '연습 마당 중복 없음');
  }
  assert.deepEqual(Array.from(C.PRACTICE_KINDS).sort(), ['diff-less', 'diff-more', 'nat-hundredth', 'nat-tenth', 'rest-amount', 'rest-count', 'round-1', 'round-2', 'same-hundredth', 'same-tenth']);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-2·계단 칩', () => {
  const file = 'kids/subjects/math/decimal_div2.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'decimal_div-core', 'decimal_div-draw', 'decimal_div2-core', 'decimal_div2-draw', 'decimal_div2-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'ddiv62');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_decimal_div.css', '../../css/math_decimal_div2.css'], 'ddiv62');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'ddiv62');
  assert.match(html, /<body class="mx-theme-ddiv62">/);
  for (const h of ['decimal_div.html', 'decimal_multiplication.html']) assert.match(html, new RegExp(`href="${h.replace('.', '\\.')}"`), h);
  assert.match(read('kids/subjects/math/decimal_div.html'), /href="decimal_div2\.html">⬆/, '6-1 화면 ⬆ 칩');
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="decimal_div2.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}decimal_div2-core.js`, `${JS}decimal_div2-draw.js`, `${JS}decimal_div2-labs.js`, `${JS}decimal_div-core.js`, 'kids/css/math_decimal_div2.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}decimal_div2-labs.js`);
  assert.match(labs, /grade:\s*'6-2'/);
  assert.match(labs, /'2\. 소수의 나눗셈'/);
  assert.match(labs, /'ddiv62'/);
  for (const f of [`${JS}decimal_div2-draw.js`, `${JS}decimal_div2-labs.js`, `${JS}decimal_div2-core.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis|Math\.random\(\)\s*[<>*]/, f);
  }
  assert.doesNotMatch(read(`${JS}decimal_div2-core.js`), /Math\.random/, '코어에 Math.random 없음');
  for (const f of [`${JS}decimal_div2-draw.js`, `${JS}decimal_div2-labs.js`]) {
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('6-2 소수의 나눗셈 퀴즈 자료 12제: 3지선다·검산·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-2_2.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-2');
  assert.equal(data.unit, '2. 소수의 나눗셈');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)|역수/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 60, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    checkEnd(it.explanation, it.title);
    const ans = it.choices[it.answer - 1];
    assert.ok(it.explanation.includes(ans.replace(/\s*(kg|L|m)$/, '')), `${it.title} 해설에 정답`);
    // 「a ÷ b를 계산하면?」 문항은 시험 쪽에서 다시 계산
    const m = /^(\d+(?:\.\d+)?) ÷ (\d+(?:\.\d+)?)[을를] 계산하면\?$/.exec(it.question);
    if (m) assert.equal(ans, fmtUnits((units(m[1]) * SCALE) / units(m[2])), `${it.title} 검산`);
    for (const c of it.choices) assert.doesNotMatch(c, /\.\d*0(\D|$)/, `${it.title} 끝 0 ${c}`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
