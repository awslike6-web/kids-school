// 3-2 들이와 무게 탐험관 시험 (docs/math_3-2_capweight_spec.md): 계산 부품 CapWeightCore, 그리기 순수 함수 CapWeightDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}capacity_weight-core.js`, `${JS}capacity_weight-draw.js`]);
const C = W.CapWeightCore;
const D = W.CapWeightDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const UNIT_TEXT = /(\d+)\s*(mL|L|kg|g|t)\b/;
// 비교·이름 고르기처럼 값이 없는 보기는 찍기 틈 통계에서 뺌
const NO_POS = new Set(['jar-height', 'cup-count', 'balance-cmp', 'balance-order', 'unit-pick']);

test('표기: fmt·toSmall·읽는 글·조사·힌트·순수 그리기 함수', () => {
  const cap = C.UNITS.cap;
  const wt = C.UNITS.wt;
  assert.equal(C.fmt(2300, cap), '2L 300mL');
  assert.equal(C.fmt(2000, cap), '2L');
  assert.equal(C.fmt(300, cap), '300mL');
  assert.equal(C.fmt(1005, wt), '1kg 5g');
  assert.equal(C.fmtSmall(2030, cap), '2030mL');
  assert.equal(C.toSmall('2L 30mL'), 2030);
  assert.equal(C.toSmall('약 500mL'), 500);
  assert.equal(C.toSmall('1kg 400g'), 1400);
  assert.equal(C.toSmall('3t'), 3000000);
  assert.equal(C.toSmall('3000kg'), 3000000);
  assert.equal(C.speakText('2L 300mL + 1kg 5g − 3t'), '2리터 300밀리리터 더하기 1킬로그램 5그램 빼기 3톤');
  assert.equal(C.speakText('컵 6잔, 클립 12개'), '컵 여섯 잔, 클립 열두 개');
  assert.equal(C.josaUnit('2300mL', 'ieyo'), '2300mL예요');
  assert.equal(C.josaUnit('1kg 400g', 'ieyo'), '1kg 400g이에요');
  assert.equal(C.josaUnit('2L', 'eun'), '2L는');
  assert.equal(C.josaUnit('3t', 'eun'), '3t은');
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
  assert.ok(Math.abs(D.beakerY(0, 1000) - D.beakerY(1000, 1000)) > 100, 'beakerY 높이 차');
  assert.ok(D.beakerY(1000, 1000) < D.beakerY(500, 1000), '많을수록 위');
  assert.equal(D.dialAngle(0, 3), 0);
  assert.equal(D.dialAngle(1500, 3), 180);
  assert.ok(D.dialAngle(2900, 3) < 360, 'dialAngle');
  assert.equal(D.tiltOf(500, 300), -1);
  assert.equal(D.tiltOf(300, 500), 1);
  assert.equal(D.tiltOf(400, 400), 0);
  assert.equal(D.pressPlan(1300, [1000, 100]), 4);
  assert.equal(D.pressPlan(2600, [1000, 500, 100]), 4);
});

test('문제 seed 300개: 값 범위·정답 = 계산·글 길이·읽는 글', () => {
  for (const kind of KINDS) {
    let zeroInside = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(typeof p.answerText === 'string' && p.answerText, `${tag} 정답 글`);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 25, `${tag} fact 길이 ${p.fact}`);
      if (p.explain) {
        assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
        assert.doesNotMatch(p.explain, /\d\s*번/, `${tag} 숫자+번`);
      }
      assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번/, `${tag} 숫자+번`);
      assert.doesNotMatch(p.speak, /\d\s*(mL|L|kg|g|t)\b|[+−=]/, `${tag} 읽는 글 ${p.speak}`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
      const v = C.toSmall(p.answerText);
      if (/^(cap|wt)-(add|sub)/.test(kind)) {
        assert.ok(v >= 1000 && v < 10000, `${tag} 답 큰 단위 1~9 ${p.answerText}`);
        assert.equal(v, C.toSmall(p.a) + (/sub/.test(kind) ? -1 : 1) * C.toSmall(p.b), `${tag} 계산`);
        const as = C.toSmall(p.a) % 1000;
        const bs = C.toSmall(p.b) % 1000;
        if (/carry/.test(kind)) assert.ok(as + bs >= 1000, `${tag} 받아올림`);
        if (kind === 'cap-add' || kind === 'wt-add') assert.ok(as + bs < 1000, `${tag} 받아올림 없음`);
        if (/borrow/.test(kind)) assert.ok(as < bs, `${tag} 받아내림`);
      }
      if (kind === 'l-ml-to-ml' || kind === 'kg-g-to-g') {
        assert.equal(v, C.toSmall(p.from), `${tag} 바꾸기`);
        if (v % 1000 < 100) zeroInside += 1;
      }
      if (kind === 'ml-to-l-ml' || kind === 'g-to-kg-g') assert.equal(v, C.toSmall(p.from), `${tag} 바꾸기`);
      if (p.mode === 'fill' || p.mode === 'weigh') assert.ok(p.target >= 100 && p.target % 100 === 0, `${tag} 놀이 목표 ${p.target}`);
    }
    if (kind === 'l-ml-to-ml' || kind === 'kg-g-to-g') assert.ok(zeroInside >= 60, `${kind} 0이 낀 수 ${zeroInside}/300`);
  }
});

test('오답 seed 300개: 2개·값 모두 다름·찍기 틈 통계', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      if (p.mode === 'fill') continue;
      const ans = p.mode === 'weigh' ? p.after.answerText : p.answerText;
      const wrongs = C.wrongChoices(p, rng).map((w) => w.text);
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [ans, ...wrongs];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      const vals = all.map((t) => C.toSmall(t));
      if (vals.every((x) => x !== null)) {
        assert.equal(new Set(vals).size, 3, `${tag} 같은 값 보기 ${all}`);
        for (const t of all) {
          const m = /(\d+)\s*(mL|g)\b/.exec(t.replace(/^약 /, ''));
          if (m && /L |kg /.test(t)) assert.ok(+m[1] <= 999, `${tag} 작은 단위 부분 ${t}`);
        }
        assert.ok(vals.every((x) => x >= 1), `${tag} 값 ≥ 1`);
        if (!NO_POS.has(kind)) {
          const sorted = [...vals].sort((a, b) => a - b);
          const i = sorted.indexOf(vals[0]);
          pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
          n += 1;
        }
      }
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('한 판·빙고·단위 표', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.equal(round.length, 3, `관 ${lab}`);
      const keys = round.map((p) => `${p.fact}|${p.question}`);
      assert.equal(new Set(keys).size, 3, `관 ${lab} 한 판 겹침 ${keys}`);
    }
    const bingo = C.makeBingo(seeded(s * 3));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => C.toSmall(p.answerText))).size, 9, `빙고 값 9개 다름 seed ${s}`);
    assert.equal(new Set(bingo.map((p) => p.answerText)).size, 9);
    for (const p of bingo) {
      assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
      assert.ok(p.answerText.length <= 9, `빙고 답 길이 ${p.answerText}`);
      assert.doesNotMatch(p.speak, /\d\s*(mL|L|kg|g|t)\b|[+−=]/, `빙고 읽는 글 ${p.speak}`);
    }
  }
  for (const it of C.UNIT_ITEMS) {
    const vals = [it.answer, ...it.wrongs.map((w) => w.text)].map((t) => C.toSmall(t));
    assert.equal(new Set(vals).size, 3, `단위 표 값 ${it.name}`);
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-2', () => {
  const file = 'kids/subjects/math/capacity_weight.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'capacity_weight-draw', 'capacity_weight-core', 'capacity_weight-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'capwt32');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_capacity_weight.css'], 'capwt32');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'capwt32');
  assert.match(html, /<body class="mx-theme-capwt32">/);
  assert.match(html, /href="length_time\.html"/);
  assert.match(html, /href="length_m\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="capacity_weight.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}capacity_weight-core.js`, `${JS}capacity_weight-draw.js`, `${JS}capacity_weight-labs.js`, 'kids/css/math_capacity_weight.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}capacity_weight-labs.js`);
  assert.match(labs, /grade:\s*'3-2'/);
  assert.match(labs, /'5\. 들이와 무게'/);
  for (const f of [`${JS}capacity_weight-draw.js`, `${JS}capacity_weight-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('3-2 들이와 무게 퀴즈 자료 12제: 3지선다·단원 원문·번호 표현 없음·같은 값 보기 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-2_5.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-2');
  assert.equal(data.unit, '5. 들이와 무게');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    const vals = it.choices.map((t) => (UNIT_TEXT.test(t) ? C.toSmall(t) : null)).filter((v) => v !== null);
    assert.equal(new Set(vals).size, vals.length, `${it.title} 같은 값 보기`);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 45, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
