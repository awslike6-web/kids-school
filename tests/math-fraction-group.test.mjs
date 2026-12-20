// 3-2 분수 탐험관 시험 (docs/math_3-2_fraction_spec.md): 계산 부품 FracGroupCore, 그리기 순수 함수 FracGroupDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}fraction_add-core.js`, `${JS}fraction_group-core.js`, `${JS}fraction_group-draw.js`]);
const C = W.FracGroupCore;
const D = W.FracGroupDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];

// 보기 글 → 값(분자 ÷ 분모 — 나눗셈은 정확히 반올림되므로 같은 분수는 늘 같은 수, 분모가 작아 다른 분수가 같은 수가 되지 않음). 분수 '7/4'·'1과 3/4', 수 '8', 길이 '12cm'
const BIG = 1;
function parseVal(t) {
  const s = String(t).trim();
  let m = /^(\d+)[과와] (\d+)\/(\d+)$/.exec(s);
  if (m) return (Number(m[1]) * Number(m[3]) + Number(m[2])) * BIG / Number(m[3]);
  m = /^(\d+)\/(\d+)$/.exec(s);
  if (m) return Number(m[1]) * BIG / Number(m[2]);
  m = /^(\d+)(cm)?$/.exec(s);
  if (m) return Number(m[1]) * BIG;
  return null;
}
function parseFrac(t) {
  let m = /^(\d+)[과와] (\d+)\/(\d+)$/.exec(String(t));
  if (m) return { w: +m[1], n: +m[2], d: +m[3] };
  m = /^(\d+)\/(\d+)$/.exec(String(t));
  if (m) return { w: 0, n: +m[1], d: +m[2] };
  return null;
}
const isProper = (t) => { const f = parseFrac(t); return f && f.w === 0 && f.n >= 1 && f.n < f.d; };
const isMixed = (t) => { const f = parseFrac(t); return f && f.w >= 1 && f.n >= 1 && f.n < f.d; };
const gwa = (w) => ([2, 4, 5, 9].includes(w % 10) ? '와' : '과');
const mixedText = (w, n, d) => `${w}${gwa(w)} ${n}/${d}`;

// 문제의 정답을 문제 자료에서 다시 계산
function expected(p) {
  const pic = p.picture || {};
  switch (p.kind) {
    case 'group-frac': return `${pic.shaded / pic.per}/${pic.total / pic.per}`;
    case 'amount-of': case 'amount-paint': case 'length-of': return null;
    case 'bar-name': return `${pic.n}/${pic.d}`;
    case 'mixed-name': return mixedText(Math.floor(pic.n / pic.d), pic.n % pic.d, pic.d);
    default: return null;
  }
}

test('표기: 조사·읽는 글·힌트·순수 그리기 함수', () => {
  assert.equal(C.josaFrac('8/4', 'eun'), '8/4은');
  assert.equal(C.josaFrac('2/3', 'eun'), '2/3는');
  assert.equal(C.josaFrac('7/4', 'eul'), '7/4을');
  assert.equal(C.josaFrac('1과 3/5', 'gwa'), '1과 3/5과');
  assert.equal(C.josaFrac('2/4', 'ieyo'), '2/4예요');
  assert.equal(C.josaFrac('7/3', 'ieyo'), '7/3이에요');
  assert.equal(C.token({ w: 2, n: 1, d: 3 }), '2와 1/3');
  assert.equal(C.token({ w: 0, n: 7, d: 4 }), '7/4');
  assert.doesNotMatch(C.speakText('16cm의 3/4은 몇 cm일까요?'), /cm/);
  assert.equal(C.speakText('쿠키 12개를 4묶음으로, 3개씩 2칸, 20개'), '쿠키 열두 개를 네 묶음으로, 세 개씩 두 칸, 스무 개');
  assert.equal(C.josaNum(3, 'ro'), '3으로');
  assert.equal(C.josaFrac('2/5', 'ira'), '2/5라');
  assert.ok(C.sameValue('6/12', '2/4') && C.sameValue('1과 1/2', '6/4') && C.sameValue('8/4', '2'), '교차곱 같은 값');
  assert.ok(!C.sameValue('7/4', '1과 2/4'), '교차곱 다른 값');
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k}`);
  }
  assert.deepEqual(Array.from(D.groupLayout(12, 3)), [3, 3, 3, 3]);
  assert.deepEqual(Array.from(D.groupLayout(7, 0)), [7]);
  for (const [T, per] of [[12, 3], [12, 4], [18, 6], [20, 5], [24, 4], [24, 6]]) {
    const ds = Array.from(D.divisorsFor(T, per));
    assert.ok(ds.includes(per), `divisorsFor(${T}, ${per}) ${ds}`);
    assert.ok(ds.length >= 2 && ds.length <= 4, `divisorsFor 개수 ${ds}`);
    for (const x of ds) assert.ok(T % x === 0 && x >= 2 && x <= 6, `약수 ${x}`);
  }
  assert.deepEqual(Array.from(D.barCells(4, 7, 2)), [4, 3]);
  assert.deepEqual(Array.from(D.barCells(3, 2, 2)), [2, 0]);
  assert.equal(D.lineX(0, 4, 3), 10);
  assert.equal(D.lineX(12, 4, 3), 290);
});

test('문제 seed 300개: 수 범위·정답 = 그림·막대 3개 이하', () => {
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(typeof p.answerText === 'string' && p.answerText, `${tag} 정답 글`);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 25, `${tag} fact 길이 ${p.fact}`);
      const pic = p.picture;
      if (pic && pic.type === 'bars') {
        const count = pic.count || Math.max(1, Math.ceil(pic.n / pic.d));
        assert.ok(count <= 3 && pic.n <= count * pic.d, `${tag} 막대 ${count}`);
        assert.ok([2, 3, 4, 5, 6, 8].includes(pic.d), `${tag} 막대 분모 ${pic.d}`);
      }
      if (pic && pic.type === 'objects') {
        assert.ok(pic.total <= 24 && pic.total % pic.per === 0, `${tag} 묶음 ${pic.total}/${pic.per}`);
        const g = pic.total / pic.per;
        assert.ok(g >= 2 && g <= 6 && pic.per >= 2 && pic.per <= 6, `${tag} 묶음 수 ${g}`);
        assert.equal(pic.shaded % pic.per, 0, `${tag} 색칠은 묶음 단위`);
      }
      const ex = expected(p);
      if (ex) assert.equal(parseVal(p.answerText), parseVal(ex), `${tag} 정답 ${p.answerText} ≠ ${ex}`);
      const f = parseFrac(p.answerText);
      if (f) {
        assert.ok(f.d >= 2 && f.d <= 9, `${tag} 분모 ${f.d}`);
        if (f.w > 0) assert.ok(f.n >= 1 && f.n < f.d, `${tag} 대분수 부분`);
      }
      if (/^(mixed-name|to-mixed|conv-mixed|kind-pick|cmp-mixed|build-mixed|conv-improper)$/.test(kind) && f) assert.ok(f.d >= 3, `${tag} 대분수 단원 분모 ≥ 3`);
      if (p.mode === 'build') assert.ok(p.d >= 2 && p.d <= 6 && p.target >= 1, `${tag} 색칠 놀이 분모`);
      if (p.explain) {
        assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
        assert.doesNotMatch(p.explain, /\d\s*번/, `${tag} 숫자+번`);
      }
      assert.doesNotMatch(p.speak, /[=]/, `${tag} 읽는 글 =`);
      assert.doesNotMatch(p.speak, /cm/, `${tag} 읽는 글 cm`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
    }
  }
});

test('오답 seed 300개: 2개·값 모두 다름·꼴 규칙·찍기 틈 통계', () => {
  const NO_POS = new Set(['cmp-improper', 'cmp-mixed', 'cmp-cross', 'kind-pick']);
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      if (p.mode === 'build') continue;
      const ans = p.mode === 'group' || p.mode === 'paint' ? p.after.answerText : p.answerText;
      const wrongs = p.mode === 'pick'
        ? C.wrongChoices(p, rng).map((w) => w.text)
        : p.mode === 'convert' ? null : C.stepChoices(p, 0, rng).slice(1);
      if (!wrongs) continue;
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [ans, ...wrongs];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      const vals = all.map(parseVal);
      const sameOk = kind === 'cmp-cross';
      if (!sameOk || !all.includes('크기가 같아요')) {
        if (vals.every((v) => v !== null)) assert.equal(new Set(vals).size, 3, `${tag} 같은 값 보기 ${all}`);
      }
      for (const w of wrongs) {
        const f = parseFrac(w);
        if (f) {
          assert.ok(f.n >= 1, `${tag} 분자 ${w}`);
          if (f.w > 0) assert.ok(f.n < f.d, `${tag} 대분수 부분 ${w}`);
        } else if (parseVal(w) !== null) {
          assert.ok(parseVal(w) >= BIG, `${tag} 수 ≥ 1 ${w}`);
        }
      }
      if (kind === 'group-frac' || kind === 'group-make') for (const t of all) assert.ok(isProper(t), `${tag} 1관 진분수만 ${t}`);
      if (kind === 'mixed-name' || kind === 'to-mixed') for (const t of all) assert.ok(isMixed(t), `${tag} 대분수 보기 ${t}`);
      if (!NO_POS.has(kind) && vals.every((v) => v !== null)) {
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('판 놀이·단계 보기·한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    const rng = seeded(s);
    for (const kind of ['conv-improper', 'conv-mixed']) {
      const p = C.makeProblem(kind, rng);
      assert.equal(p.steps.length, 2, kind);
      for (let i = 0; i < 2; i += 1) {
        const ch = C.stepChoices(p, i, rng);
        assert.equal(ch.length, 3, `${kind} 단계 ${i}`);
        assert.equal(ch[0], p.steps[i].answerText, `${kind} 단계 정답 먼저`);
        const vals = ch.map(parseVal);
        assert.equal(new Set(vals).size, 3, `${kind} 단계 ${i} 값 겹침 ${ch}`);
      }
    }
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.equal(round.length, 3, `관 ${lab}`);
      const keys = round.map((p) => `${p.fact}|${p.question}`);
      assert.equal(new Set(keys).size, 3, `관 ${lab} 한 판 겹침 ${keys}`);
      if (lab === 1) {
        const [, a, b] = round;
        assert.equal(a.kind, 'group-frac');
        assert.equal(b.kind, 'group-frac');
        assert.equal(a.picture.total, b.picture.total, '같은 전체');
        assert.equal(a.picture.shaded, b.picture.shaded, '같은 색칠 개수');
        assert.notEqual(a.picture.per, b.picture.per, '다른 묶음');
      }
    }
    const bingo = C.makeBingo(seeded(s * 3));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => parseVal(p.answerText))).size, 9, `빙고 값 9개 다름 seed ${s}`);
    for (const p of bingo) {
      assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
      assert.match(p.speak, /나타내면\?$/, `빙고 읽는 글 ${p.speak}`);
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-2', () => {
  const file = 'kids/subjects/math/fraction_group.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'fraction_add-core', 'fraction_group-draw', 'fraction_group-core', 'fraction_group-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'frac32');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_fraction_group.css'], 'frac32');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'frac32');
  assert.match(html, /<body class="mx-theme-frac32">/);
  assert.match(html, /href="fractions_decimals\.html"/);
  assert.match(html, /href="fraction_add\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="fraction_group.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}fraction_group-core.js`, `${JS}fraction_group-draw.js`, `${JS}fraction_group-labs.js`, 'kids/css/math_fraction_group.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  // 빙고 칸도 세로 분수로 그리게 ui.fill (세로 분수를 켜지 않은 화면은 글 그대로)
  assert.doesNotMatch(read(`${JS}math_bingo.js`), /cellBtns\[idx\]\.textContent\s*=/, '빙고 칸 글은 ui.fill');
  const labs = read(`${JS}fraction_group-labs.js`);
  assert.match(labs, /grade:\s*'3-2'/);
  assert.match(labs, /'4\. 분수'/);
  assert.match(labs, /fractions:\s*true/);
  for (const f of [`${JS}fraction_group-draw.js`, `${JS}fraction_group-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('3-2 분수 퀴즈 자료 12제: 3지선다·단원 원문·번호 표현 없음·같은 값 보기 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-2_4.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-2');
  assert.equal(data.unit, '4. 분수');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    const vals = it.choices.map(parseVal).filter((v) => v !== null);
    if (!it.choices.includes('크기가 같아요')) assert.equal(new Set(vals).size, vals.length, `${it.title} 같은 값 보기`);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation, /\d번/, `${it.title} 숫자+번`);
    assert.doesNotMatch(it.question, /\d번/, `${it.title} 질문 숫자+번`);
    assert.ok(it.question.length <= 45, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
