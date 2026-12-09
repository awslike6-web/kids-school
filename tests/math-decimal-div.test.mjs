// 6-1 소수의 나눗셈 탐험관 시험 (docs/math_6-1_decdiv_spec.md): 계산 부품 DecDivCore(세로셈 칸 배치 포함), 화면 파일, 퀴즈 자료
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
const C = load([`${JS}math_choice-slots.js`, `${JS}decimal_div-core.js`]).DecDivCore;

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
const dp = (t) => (String(t).split('.')[1] || '').length;
const digitStr = (t) => String(t).replace('.', '').replace(/^0+/, '');
const aText = (p) => C.fmt(p.a);
const aUnits = (p) => units(aText(p));

const KINDS = [...new Set([...Object.values(C.LAB_KINDS).flat(), ...C.PRACTICE_KINDS])];
const BOARD_KINDS = ['div-easy', 'div-tenth', 'div-hundredth', 'small-tenth', 'small-hundredth', 'zero-append', 'nat-dec', 'zero-quotient', 'zero-both'];
const MIXED = [...BOARD_KINDS, 'story'];
const LAB3 = ['small-tenth', 'small-hundredth'];

// 시험 쪽 세로셈 (명세 §5·코어 머리 주석의 규칙을 따로 구현)
function myLongDiv(aT, b) {
  const [ip, fp = ''] = aT.split('.');
  const q = units(aT) / b;
  const qT = fmtUnits(q);
  const appended = Math.max(0, dp(qT) - fp.length);
  const digits = (ip + fp + '0'.repeat(appended)).split('').map(Number);
  const onesCol = ip.length - 1;
  const quotient = [];
  const steps = [];
  let cur = 0, last = null;
  digits.forEach((d, i) => {
    cur = cur * 10 + d;
    const qd = Math.floor(cur / b);
    if (last) last.bring.push(i);
    if (qd === 0) {
      if (i >= onesCol) quotient.push({ col: i, digit: 0, zero: true });
    } else {
      if (last) last.show = cur;
      quotient.push({ col: i, digit: qd, zero: false });
      last = { col: i, product: qd * b, remain: cur - qd * b, bring: [], show: 0 };
      steps.push(last);
      cur -= qd * b;
    }
  });
  return { digits, pointAfter: ip.length, origLen: digits.length - appended, appended, hasPoint: fp.length > 0, quotient, steps, qPointAfter: ip.length };
}
function fmtUnits(u) {
  const ip = Math.floor(u / SCALE);
  const fp = String(u % SCALE).padStart(4, '0').replace(/0+$/, '');
  return fp ? `${ip}.${fp}` : String(ip);
}

// 숫자 받침: 0·1·3·6·7·8 있음, 으로/로는 1·7·8(ㄹ)도 로
const HAS = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 };
const RIEUL = { 1: 1, 7: 1, 8: 1 };
function checkJosa(text, tag) {
  assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const pairs = [['이에요', '예요'], ['은', '는'], ['을', '를'], ['이라', '라']];  // 「이고」는 받침과 상관없이 씀
  for (const [withB, noB] of pairs) {
    for (const m of text.matchAll(new RegExp(`(\\d)(${withB}|${noB})(?=[ .서]|$)`, 'g'))) {
      assert.equal(m[2], HAS[m[1]] ? withB : noB, `${tag} 조사 ${m[0]} — ${text}`);
    }
  }
  for (const m of text.matchAll(/(\d)(으로|로)(?= )/g)) {
    assert.equal(m[2], HAS[m[1]] && !RIEUL[m[1]] ? '으로' : '로', `${tag} 으로/로 ${m[0]} — ${text}`);
  }
  assert.doesNotMatch(text, /\d\s*번(?!째)/, `${tag} 숫자+번`);
}

test('순수 함수: fmt·div·조사·세로셈 칸 배치', () => {
  assert.equal(C.fmt({ n: 850, p: 3 }), '0.85');
  assert.equal(C.fmt({ n: 7, p: 0 }), '7');
  assert.equal(C.fmt({ n: 105, p: 2 }), '1.05');
  assert.equal(C.digitsOf({ n: 85, p: 2 }), '85');
  assert.equal(C.places({ n: 150, p: 2 }), 1);
  assert.equal(C.fmt(C.div({ n: 34, p: 1 }, 4)), '0.85');
  assert.equal(C.div({ n: 1, p: 0 }, 3), null);
  assert.equal(C.div({ n: 1, p: 0 }, 8), null, '0.125는 둘째 자리를 넘음');
  assert.equal(C.josa('7', '으로'), '7로');
  assert.equal(C.josa('3', '으로'), '3으로');
  assert.equal(C.josa('6', '으로'), '6으로');
  assert.equal(C.josa('5', '으로'), '5로');
  assert.equal(C.josa('3.40', '으로'), '3.40으로');
  assert.equal(C.josa('1.6', '이에요'), '1.6이에요');
  assert.equal(C.josa('0.85', '이에요'), '0.85예요');
  assert.equal(C.josa('243', '은'), '243은');
  const ex = (aT, b) => JSON.parse(JSON.stringify(C.longDiv({ n: Number(aT.replace('.', '')), p: dp(aT) }, b)));
  assert.deepEqual(ex('2.4', 3), myLongDiv('2.4', 3));
  assert.deepEqual(ex('13.5', 5).steps, [{ col: 1, product: 10, remain: 3, bring: [2], show: 35 }, { col: 2, product: 35, remain: 0, bring: [], show: 0 }]);
  assert.deepEqual(ex('6.24', 6).quotient, [{ col: 0, digit: 1, zero: false }, { col: 1, digit: 0, zero: true }, { col: 2, digit: 4, zero: false }]);
  assert.deepEqual(ex('6.24', 6).steps[0], { col: 0, product: 6, remain: 0, bring: [1, 2], show: 24 });
  const seven = ex('7', 4);
  assert.deepEqual([seven.digits, seven.appended, seven.hasPoint, seven.origLen], [[7, 0, 0], 2, false, 1]);
  assert.deepEqual(seven.steps.map((s) => s.show), [30, 20, 0]);
});

test('문제 seed 300개: 정답 검산·종류 조건·세로셈·길이·해설 조사', () => {
  const storyCount = {};
  for (const kind of KINDS) {
    const pairs = new Set();
    const kCount = {};
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 17 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.mode, 'pick', tag);
      const aT = aText(p);
      const b = p.b;
      pairs.add(`${aT}/${b}`);
      assert.ok(p.question.length <= 30, `${tag} 질문 길이 ${p.question}`);
      if (p.fact) assert.ok(p.fact.length <= 40, `${tag} 상황 길이 ${p.fact}`);
      checkJosa(p.explain, tag);
      assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번(?!째)/, `${tag} 질문 숫자+번`);
      const qU = aUnits(p) / b;
      if (kind.startsWith('scale')) {
        const m = /^(\d{3}) ÷ (\d) = (\d+)$/.exec(p.helper);
        assert.ok(m, `${tag} 도움 식 ${p.helper}`);
        const [N, hb, M] = [Number(m[1]), Number(m[2]), Number(m[3])];
        assert.equal(hb, b, tag);
        assert.equal(M * b, N, `${tag} 도움 식 검산`);
        assert.ok(N % 10 !== 0 && M % 10 !== 0, `${tag} 끝 0 없음 ${p.helper}`);
        const sp = dp(aT);
        assert.equal(aUnits(p), N * SCALE / 10 ** sp, `${tag} 나누어지는 수가 N의 1/10·1/100배`);
        assert.ok(p.explain.includes(String(M)), `${tag} 해설에 도움 식 몫`);
        if (kind === 'scale-tenth') assert.equal(sp, 1, tag);
        if (kind === 'scale-hundredth') assert.equal(sp, 2, tag);
        if (kind === 'scale-times') {
          const fwd = p.question.startsWith(aT);
          const want = fwd ? (sp === 1 ? '1/10배' : '1/100배') : (sp === 1 ? '10배' : '100배');
          assert.equal(p.answerText, want, `${tag} 몇 배 ${p.question}`);
          kCount[p.answerText] = (kCount[p.answerText] || 0) + 1;
        } else {
          assert.equal(units(p.answerText), qU, `${tag} 검산`);
        }
        continue;
      }
      const [ip, fp = ''] = aT.split('.');
      const I = Number(ip);
      assert.ok(b >= 2 && b <= 9, `${tag} 나누는 수 ${b}`);
      assert.ok(I <= 19, `${tag} 정수 부분 ${aT}`);
      if (fp) assert.notEqual(fp.at(-1), '0', `${tag} 소수 끝 0`);
      if (kind === 'estimate') {
        const k = Number(p.answerText);
        assert.ok(k >= 3 && k <= 9, `${tag} k ${k}`);
        assert.ok(Math.abs(aUnits(p) - b * k * SCALE) * 2 < b * SCALE && aUnits(p) !== b * k * SCALE, `${tag} 어림 ${aT} ÷ ${b} ≈ ${k}`);
        assert.equal(dp(aT), 1, tag);
        assert.ok(Number.isInteger(qU), `${tag} 나누어떨어짐`);
        kCount[k] = (kCount[k] || 0) + 1;
        assert.equal(p.expr, null, tag);
        continue;
      }
      assert.equal(units(p.answerText), qU, `${tag} 검산 ${aT} ÷ ${b} = ${p.answerText}`);
      assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답`);
      const qT = p.answerText;
      const ld = myLongDiv(aT, b);
      const core = JSON.parse(JSON.stringify(C.longDiv(p.a, b)));
      assert.deepEqual(core, ld, `${tag} 세로셈 칸 배치`);
      assert.ok(ld.digits.length <= 4, `${tag} 숫자 4자리 이하`);
      assert.ok(2 + 2 * ld.steps.length <= 9, `${tag} 줄 9 이하`);
      for (const st of ld.steps) assert.ok(st.remain < b, `${tag} 뺀 값 < 나누는 수`);
      assert.ok(dp(qT) <= 2 && qU > 0, tag);
      const firstDec = (qT.split('.')[1] || '')[0];
      const zeros = ld.quotient.filter((q) => q.zero && q.col > ld.pointAfter - 1);
      if (kind === 'estimate-point') {
        assert.equal(dp(aT), 1, tag);
        assert.equal(p.expr, null, tag);
      }
      if (kind === 'story') {
        assert.ok(b <= 6 && I >= 1 && dp(aT) >= 1, `${tag} 이야기 수 ${aT} ÷ ${b}`);
        assert.equal(p.expr, null, `${tag} 이야기는 식 숨김`);
        const idx = C.STORIES.findIndex((st) => p.question === st.question);
        assert.ok(idx >= 0, `${tag} STORIES 질문`);
        storyCount[idx] = (storyCount[idx] || 0) + 1;
        continue;
      }
      if (BOARD_KINDS.includes(kind)) {
        assert.equal(p.board, true, tag);
        assert.equal(p.expr, `${aT} ÷ ${b}`, tag);
      }
      if (kind === 'div-easy') assert.ok(aT.replace('.', '').split('').every((d) => d !== '0' && Number(d) % b === 0) && ip.length === 1, `${tag} 각 자리 나누어떨어짐`);
      if (kind === 'div-tenth' || kind === 'div-hundredth') {
        const want = kind === 'div-tenth' ? 1 : 2;
        assert.ok(dp(aT) === want && dp(qT) === want && I >= b && I % b !== 0 && ld.appended === 0 && !ld.quotient.some((q) => q.zero), `${tag} 조건 ${aT} ÷ ${b}`);
      }
      if (LAB3.includes(kind)) {
        const want = kind === 'small-tenth' ? 1 : 2;
        assert.ok(qU >= SCALE / 10 && qU < SCALE && dp(aT) === want && dp(qT) === want && zeros.length === 0, `${tag} 0.1 ≤ 몫 < 1 ${aT} ÷ ${b}`);
      }
      if (kind === 'zero-append') assert.ok(dp(aT) === 1 && dp(qT) === 2 && ld.appended === 1 && firstDec !== '0', `${tag} 조건 ${aT} ÷ ${b} = ${qT}`);
      if (kind === 'nat-dec') assert.ok(dp(aT) === 0 && units(aT) % (b * SCALE) !== 0 && dp(qT) >= 1, `${tag} 조건 ${aT} ÷ ${b}`);
      if (kind === 'zero-quotient') assert.ok(qU >= SCALE && firstDec === '0' && dp(qT) === 2 && ld.appended === 0 && fp[0] !== '0', `${tag} 조건 ${aT} ÷ ${b} = ${qT}`);
      if (kind === 'zero-both') assert.ok(qU >= SCALE && firstDec === '0' && ld.appended >= 1, `${tag} 조건 ${aT} ÷ ${b} = ${qT}`);
    }
    assert.ok(pairs.size >= 15, `${kind} 서로 다른 (a, b) ${pairs.size}`);
    if (kind === 'estimate') for (let k = 3; k <= 9; k += 1) assert.ok((kCount[k] || 0) >= 20, `estimate k=${k} ${kCount[k]}`);
    if (kind === 'scale-times') for (const t of ['1/10배', '1/100배', '10배', '100배']) assert.ok((kCount[t] || 0) >= 45, `scale-times ${t} ${kCount[t]}`);
  }
  for (let i = 0; i < C.STORIES.length; i += 1) assert.ok((storyCount[i] || 0) >= 20, `이야기 ${i} ${storyCount[i]}`);
  assert.ok(C.STORIES.length >= 6);
});

test('오답 seed 300개: 2개·다름·끝 0·자리·메움·두 칸 다수결·3관 0. 단서', () => {
  for (const kind of KINDS) {
    const pos = [0, 0, 0];
    let slip = 0, maj = 0, majN = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = Array.from(C.wrongChoices(p, rng));
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      for (const w of wrongs) {
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 없는 오개념 ${w.mistake}`);
        assert.ok(C.hintFor(w.mistake, p).length <= 26, `${tag} 힌트 길이`);
        if (w.mistake === 'count-slip') slip += 1;
      }
      if (kind === 'scale-times') {
        assert.ok(all.every((t) => ['1/10배', '1/100배', '10배', '100배'].includes(t)), `${tag} 배 보기 ${all}`);
        const up = (t) => !t.startsWith('1/');
        assert.equal(all.filter((t) => up(t) === up(p.answerText)).length, 2, `${tag} 같은 방향 하나 + 반대 방향 하나 ${all}`);
        continue;
      }
      const v = all.map(units);
      assert.ok(v.every((x) => x !== null && x > 0), `${tag} 수 보기 ${all}`);
      assert.equal(new Set(v).size, 3, `${tag} 값 겹침 ${all}`);
      assert.ok(all.every((t) => !/\.\d*0$/.test(t)), `${tag} 끝 0 ${all}`);
      const sorted = [...v].sort((a, b) => a - b);
      pos[sorted.indexOf(v[0])] += 1;
      if (['scale-tenth', 'scale-hundredth', 'estimate-point'].includes(kind)) {
        const core = (t) => digitStr(t).replace(/0+$/, '');
        assert.ok(all.every((t) => core(t) === core(p.answerText)), `${tag} 소수점 자리만 다름 ${all}`);
      }
      if (MIXED.includes(kind)) {
        // 두 칸 다수결: 숫자열이 같은 보기 + 소수 자리 수가 같은 보기를 센 점수가 혼자 가장 높은 보기
        const score = all.map((a, i) => all.reduce((t, b, j) => t + (i === j ? 0 : (digitStr(a) === digitStr(b)) + (dp(a) === dp(b))), 0));
        const top = Math.max(...score);
        majN += 1;
        if (score.filter((x) => x === top).length === 1 && score[0] === top) maj += 1;
      }
    }
    for (let i = 0; i < 3; i += 1) {
      if (kind === 'scale-times' || kind === 'estimate') continue;
      assert.ok(pos[i] / 300 < 0.7, `${kind} 정답 자리 ${i} 쏠림 ${pos}`);
      // scale-hundredth는 ÷ 100이 소수 넷째 자리라 정답이 가장 큰 자리는 없음(작은·가운데 반반, 명세 §3)
      if (kind === 'scale-hundredth' && i === 2) { assert.equal(pos[2], 0); continue; }
      assert.ok(pos[i] / 300 >= 0.1, `${kind} 정답 자리 ${i} 드묾 ${pos}`);
    }
    assert.ok(slip / 600 <= 1 / 3, `${kind} 메움 ${slip}/600`);
    if (majN) assert.ok(maj / majN < 0.6, `${kind} 두 칸 다수결 ${maj}/${majN}`);
  }
  // 3관: 「0.으로 시작하는 보기가 하나뿐이면 그것이 정답」 찍기
  let lone = 0, n3 = 0;
  for (let s = 1; s <= 300; s += 1) {
    const rng = seeded(s * 97);
    for (const p of C.makeRound(3, rng)) {
      const all = [p.answerText, ...Array.from(C.wrongChoices(p, rng)).map((w) => w.text)];
      const zs = all.filter((t) => t.startsWith('0.'));
      n3 += 1;
      if (zs.length === 1 && zs[0] === p.answerText) lone += 1;
    }
  }
  assert.ok(lone / n3 < 0.6, `3관 0. 하나뿐 ${lone}/${n3}`);
});

test('한 판·연습 마당', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => `${aText(p)}/${p.b}`)).size, 3, `관 ${lab} 같은 (a, b)`);
      const kinds = round.map((p) => p.kind);
      if (lab === 3) {
        assert.deepEqual(kinds.filter((k) => LAB3.includes(k)).sort(), [...LAB3].sort(), `3관 ${kinds}`);
        const big = round.filter((p) => !LAB3.includes(p.kind));
        assert.equal(big.length, 1, `3관 몫 ≥ 1 하나 ${kinds}`);
        assert.ok(['div-tenth', 'div-hundredth'].includes(big[0].kind) && units(big[0].answerText) >= SCALE, `3관 섞는 문제 ${big[0].kind}`);
      } else {
        assert.deepEqual(kinds, Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
      }
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.deepEqual(r7.map((p) => p.kind).sort(), [...C.PRACTICE_KINDS].sort(), '연습 마당 배분');
    for (let i = 1; i < 10; i += 1) assert.notEqual(r7[i].kind, r7[i - 1].kind, `7관 이웃 같은 종류 ${i}`);
    assert.equal(new Set(r7.map((p) => `${aText(p)}/${p.b}`)).size, 10, '연습 마당 같은 (a, b)');
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-1·계단 칩', () => {
  const file = 'kids/subjects/math/decimal_div.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'decimal_div-core', 'decimal_div-draw', 'decimal_div-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'ddiv61');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_decimal_div.css'], 'ddiv61');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'ddiv61');
  assert.match(html, /<body class="mx-theme-ddiv61">/);
  assert.match(html, /href="decimal_multiplication\.html"/);
  assert.match(html, /href="multiply_divide\.html"/);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="decimal_div.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}decimal_div-core.js`, `${JS}decimal_div-draw.js`, `${JS}decimal_div-labs.js`, 'kids/css/math_decimal_div.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}decimal_div-labs.js`);
  assert.match(labs, /grade:\s*'6-1'/);
  assert.match(labs, /'3\. 소수의 나눗셈'/);
  for (const f of [`${JS}decimal_div-core.js`, `${JS}decimal_div-draw.js`, `${JS}decimal_div-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
  assert.doesNotMatch(read(`${JS}decimal_div-core.js`), /Math\.random/, '코어에 Math.random 없음');
});

test('6-1 소수의 나눗셈 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게·검산', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-1_3.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-1');
  assert.equal(data.unit, '3. 소수의 나눗셈');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  let checked = 0;
  for (const it of data.items) {
    const tag = it.title;
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, tag);
    assert.equal(new Set(it.choices).size, 3, tag);
    cnt[it.answer] += 1;
    assert.ok(it.question.length <= 40, `${tag} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서|분수로/);
    assert.doesNotMatch(it.explanation, /는 거예요|\d\s*번(?!째)/, tag);
    checkJosa(it.explanation.replace(/ (m|L)예요\.$/, '예요.'), tag);
    for (const c of it.choices) assert.doesNotMatch(c, /\.\d*0( |$)/, `${tag} 끝 0 ${c}`);
    const exprs = [...it.question.matchAll(/(\d+(?:\.\d+)?) ÷ (\d)/g)];
    const story = /^(?:리본|주스) (\d+\.\d+) (?:m|L)를 (\d)/.exec(it.question);
    const ans = it.choices[it.answer - 1].replace(/ (m|L)$/, '');
    if (exprs.length && units(ans) !== null) {
      const [, x, y] = exprs.at(-1);
      assert.equal(units(ans), units(x) / Number(y), `${tag} 검산 ${x} ÷ ${y} = ${ans}`);
      checked += 1;
    } else if (story) {
      assert.equal(units(ans), units(story[1]) / Number(story[2]), `${tag} 이야기 검산`);
      checked += 1;
    }
  }
  assert.ok(checked >= 10, `검산한 문항 ${checked}`);
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
