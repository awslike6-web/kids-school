// 5-1 규칙과 대응 탐험관 시험 (docs/math_5-1_corr_spec.md): 계산 부품 RuleCorrCore, 그리기 순수 함수 RuleCorrDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}rule_corr-core.js`, `${JS}rule_corr-draw.js`]);
const C = W.RuleCorrCore;
const D = W.RuleCorrDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 시험 쪽에서 따로 하는 셈
const ap = (r, x) => (r.op === '×' ? x * r.k : r.op === '+' ? x + r.k : r.op === '−' ? x - r.k : x / r.k);
const parseExpr = (t) => { const m = /^△ = □ ([×+−÷]) (\d+)$/.exec(t); return m ? { op: m[1], k: Number(m[2]) } : null; };
const inRange = (r) => (r.op === '×' && r.k >= 2 && r.k <= 9) || (r.op === '+' && r.k >= 1 && r.k <= 20) || (r.op === '−' && r.k >= 1 && r.k <= 5) || (r.op === '÷' && r.k >= 2 && r.k <= 9);
const fits = (r, pairs) => pairs.every(([x, y]) => ap(r, x) === y);
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const num = (t) => { const m = /^(\d+)$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };

test('순수 함수', () => {
  for (const op of ['×', '+', '−', '÷']) for (let k = 1; k <= 9; k += 1) for (const x of [k * 6, k * 10]) { // ÷는 나누어떨어지는 수만(그리기 부품은 아니면 null)
    const r = { op, k };
    assert.equal(D.applyRule(r, x), ap(r, x));
    assert.equal(C.applyRule(r, x), ap(r, x));
  }
  assert.equal(D.ruleText({ op: '×', k: 4 }), '△ = □ × 4');
  assert.equal(C.ruleText({ op: '÷', k: 3 }), '△ = □ ÷ 3');
  assert.equal(C.fitsAll({ op: '+', k: 3 }, [[1, 4], [2, 5]]), true);
  const fp = Array.from(C.firstPairRules(1, 4));
  assert.ok(fp.some((r) => r.op === '+' && r.k === 3), '1→4: +3');
  for (const r of fp) { assert.ok(inRange(r), `범위 ${JSON.stringify(r)}`); assert.equal(ap(r, 1), 4); }
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
});

test('문제 seed 300개: 규칙 범위·표·식·글 길이', () => {
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 30, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 40, `${tag} fact 길이 ${p.fact}`);
      assert.ok((p.label || '').length <= 24, `${tag} 이름표 길이 ${p.label}`);
      if (p.explain) assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
      assert.doesNotMatch(p.question + (p.fact || '') + (p.explain || ''), /\d\s*번/, `${tag} 숫자+번`);
      const r = p.rule;
      assert.ok(r && inRange(r), `${tag} 규칙 범위 ${JSON.stringify(r)}`);
      if (p.table) {
        const xs = Array.from(p.table.top.values); const ys = Array.from(p.table.bottom.values);
        assert.equal(new Set(xs).size, xs.length, `${tag} □ 겹침`);
        assert.ok(xs.length <= 4, `${tag} 칸 수`);
        xs.forEach((x, i) => { if (!Array.from(p.table.blanks).includes(i)) assert.equal(ys[i], ap(r, x), `${tag} 표 칸 ${i}`); });
        for (const x of xs) { if (r.op !== '÷') assert.ok(x >= 1 && x <= 12, `${tag} □ ${x}`); assert.ok(ap(r, x) >= 1 && ap(r, x) <= 100 && Number.isInteger(ap(r, x)), `${tag} △ ${ap(r, x)}`); }
        if (p.table.ask) assert.ok(p.table.ask >= Math.max(...xs) + 2, `${tag} 표 밖 질문 □ ${p.table.ask}`);
        if (kind === 'table-blank') assert.ok(xs.length - p.table.blanks.length >= 2, `${tag} 보이는 칸 둘 이상`);
      }
      if (/^expr|life-expr/.test(kind)) {
        const e = parseExpr(p.answerText);
        assert.deepEqual(e, { op: r.op, k: r.k }, `${tag} 정답 식`);
      }
      if (kind === 'table-blank' || kind === 'table-far' || kind === 'value-fwd' || kind === 'pic-total' || kind === 'pic-far') assert.ok(num(p.answerText) <= 100, `${tag} 값 ${p.answerText}`);
      if (kind === 'value-back') assert.ok(r.op === '×' || r.op === '+', `${tag} 거꾸로는 ×·+만`);
      if (kind === 'pic-total' || kind === 'pic-step') assert.ok(p.pics.n >= 2 && p.pics.n <= 4, `${tag} 그림 수`);
    }
  }
});

test('오답 seed 300개: 2개·다름·식 하나만 맞음·다수결·찍기 틈', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0; let slip = 0; let wrongs2 = 0; let majOp = 0; let majK = 0; let exprN = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = Array.from(C.wrongChoices(p, rng));
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      for (const w of wrongs) { wrongs2 += 1; if (w.mistake === 'count-slip') slip += 1; }
      const exprs = all.map(parseExpr);
      if (exprs.every(Boolean)) {
        exprN += 1;
        const pairs = p.table ? Array.from(p.table.top.values).map((x) => [x, ap(p.rule, x)]) : [1, 2, 3, 4, 5].map((x) => [x, ap(p.rule, x)]);
        assert.equal(exprs.filter((e) => fits(e, pairs)).length, 1, `${tag} 표에 맞는 식이 하나가 아님 ${all}`);
        const cnt = (key) => { const m = {}; exprs.forEach((e) => { m[e[key]] = (m[e[key]] || 0) + 1; }); return m; };
        const ops = cnt('op'); const ks = cnt('k');
        if (ops[exprs[0].op] === 2) majOp += 1;
        if (ks[exprs[0].k] === 2) majK += 1;
      }
      if (all.some((t) => /^△|^□ =/.test(t))) for (const t of all) assert.match(t, /^△ = /, `${tag} △가 왼쪽 ${t}`);
      const vals = all.map(num);
      if (vals.every((x) => x !== null)) {
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
      for (const w of wrongs) assert.ok(C.hintFor(w.mistake, p).length <= 20, `${tag} 힌트 ${w.mistake}`);
    }
    if (n >= 50) for (const k of Object.keys(pos)) { assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k}`); assert.ok(pos[k] / n >= 0.1, `${kind} 정답이 ${k} 자리에 거의 없음 (${pos[k]}/${n})`); }
    // 명세가 count-slip을 원래 후보로 둔 종류(그림·표·값)는 빼고, 글·식 보기 종류만 메움 비율을 봄
    if (!/^(pic|table-blank|table-far|value|life-value)/.test(kind)) assert.ok(slip / wrongs2 <= 0.3, `${kind} count-slip 메움 비율 ${slip}/${wrongs2}`);
    // 「셈이 두 번 나온 보기」·「수가 두 번 나온 보기」 쪽에 정답이 있는 비율이 한쪽으로 쏠리지 않게(반반 근처)
    if (exprN >= 50) { assert.ok(majOp / exprN < 0.75, `${kind} 셈 다수결이 정답 ${majOp}/${exprN}`); assert.ok(majK / exprN < 0.75, `${kind} 수 다수결이 정답 ${majK}/${exprN}`); }
  }
});

test('요술 상자: 칩마다 함정 규칙·모든 순서 쌍', () => {
  for (let s = 1; s <= 200; s += 1) {
    const box = C.makeBox(seeded(s * 5));
    const ins = Array.from(box.inputs);
    assert.equal(ins.length, 4);
    assert.equal(new Set(ins).size, 4, '칩 겹침');
    for (const x of ins) {
      const y = ap(box.rule, x);
      assert.ok(Number.isInteger(y) && y >= 1 && y <= 100, `상자 값 ${x}→${y}`);
      assert.ok(Array.from(C.firstPairRules(x, y)).length >= 1, `칩 ${x}에 함정 규칙 없음 ${JSON.stringify(box.rule)}`);
    }
    for (const a of ins) for (const b of ins) {
      if (a === b) continue;
      const tried = [[a, ap(box.rule, a)], [b, ap(box.rule, b)]];
      const w = Array.from(C.boxChoices(box.rule, tried, seeded(s + a * 7 + b)));
      assert.equal(w.length, 2);
      const all = [C.ruleText(box.rule), ...w.map((x) => x.text)];
      assert.equal(new Set(all).size, 3, `상자 보기 겹침 ${all}`);
      for (const t of w.map((x) => x.text)) assert.ok(!fits(parseExpr(t), tried), `상자 오답이 넣어 본 짝 모두에 맞음 ${t}`);
    }
  }
});

test('한 판·연습 마당', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 5; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.deepEqual(Array.from(round, (p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10);
    const labOf = (k) => Number(Object.keys(C.LAB_KINDS).find((lab) => lab !== '7' && C.LAB_KINDS[lab].includes(k)));
    assert.deepEqual(r7.map((p) => labOf(p.kind)), [1, 1, 2, 2, 3, 3, 4, 4, 5, 5], '배분');
    assert.equal(new Set(r7.map((p) => p.question + '|' + p.fact)).size, 10, '판 안 중복');
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 5-1', () => {
  const file = 'kids/subjects/math/rule_corr.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'rule_corr-draw', 'rule_corr-core', 'rule_corr-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'corr51');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_rule_corr.css'], 'corr51');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'corr51');
  assert.match(html, /<body class="mx-theme-corr51">/);
  assert.match(html, /href="rule_four\.html"/);
  assert.match(html, /href="factor_multiple\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="rule_corr.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}rule_corr-core.js`, `${JS}rule_corr-draw.js`, `${JS}rule_corr-labs.js`, 'kids/css/math_rule_corr.css', file]) assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  const labs = read(`${JS}rule_corr-labs.js`);
  assert.match(labs, /grade:\s*'5-1'/);
  assert.match(labs, /'3\. 규칙과 대응'/);
  for (const f of [`${JS}rule_corr-draw.js`, `${JS}rule_corr-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('5-1 규칙과 대응 퀴즈 자료 12제', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_5-1_3.json'));
  assert.equal(data.grade, '5-1');
  assert.equal(data.unit, '3. 규칙과 대응');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 50, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝`);
    for (const c of it.choices) if (/ = /.test(c)) assert.match(c, /^△ = /, `${it.title} △가 왼쪽 ${c}`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
