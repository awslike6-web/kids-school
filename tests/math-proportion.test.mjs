// 6-2 비례식과 비례배분 탐험관 시험 (docs/math_6-2_prop_spec.md): 계산 부품 PropCore(문제·보기·판), 그리기 순수 함수 PropDraw, 화면 파일, 퀴즈 자료
// 정답은 문제 글(질문·상황)에서 수를 다시 읽어 시험 쪽에서 정수·분수로 따로 계산한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const require = createRequire(import.meta.url);
const C = require(`../${JS}proportion-core.js`);
const D = require(`../${JS}proportion-draw.js`);

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HAS = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
function checkEnd(text, tag) {
  assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const m = /(\d)(이에요|예요)\.$/.exec(text);
  if (m) assert.equal(m[2], HAS[m[1]] ? '이에요' : '예요', `${tag} 조사 ${text}`);
}

// ---------- 시험 쪽 계산 ----------
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
// 「3」·「0.25」·「1/4」 → 분수 [n, d]
function num(s) {
  s = String(s).trim();
  if (s.includes('/')) { const [n, d] = s.split('/').map(Number); return [n, d]; }
  if (s.includes('.')) { const p = s.split('.')[1].length; return [Math.round(Number(s) * 10 ** p), 10 ** p]; }
  return [Number(s), 1];
}
// 두 수의 비를 간단한 자연수의 비로
function simplest(x, y) {
  const [a, b] = num(x), [c, d] = num(y);
  let p = a * d, q = c * b; const g = gcd(p, q);
  return [p / g, q / g];
}
const ratioOf = (s) => s.split(' : ').map((v) => v.trim());
// 「a : b = c : d」 (□ 가능)
function eqOf(s) {
  const m = /^(\S+) : (\S+) (=|→) (\S+) : (\S+?)(?:에서|$)/.exec(s);
  return m ? [m[1], m[2], m[4], m[5]] : null;
}
function solveBox(t) {
  const at = t.indexOf('□'), v = t.map(Number);
  if (at === 0) return (v[1] * v[2]) / v[3];
  if (at === 3) return (v[1] * v[2]) / v[0];
  if (at === 1) return (v[0] * v[3]) / v[2];
  return (v[0] * v[3]) / v[1];
}
const sameRatio = (t) => Number(t[0]) * Number(t[3]) === Number(t[1]) * Number(t[2]);

const KINDS = [].concat(...Object.values(C.LAB_KINDS));
const MODE = (k) => C.makeProblem(k, seeded(1)).mode;
const SEEDS = 300;

test('종류 18개·관 6개·연습 풀이 모든 종류', () => {
  assert.equal(KINDS.length, 18);
  assert.equal(new Set(KINDS).size, 18);
  for (const k of KINDS) assert.ok(C.HINTS && C.KIND_LAB[k] >= 1 && C.KIND_LAB[k] <= 6, k);
});

test('문제 seed 300 × 종류: 정답 검산·수 범위·글', () => {
  for (const kind of KINDS) {
    const keys = new Set();
    const forms = {};
    let fracScale = 0, n = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 101 + kind.length));
      const tag = `${kind} ${p.question} ${p.fact || ''}`;
      n++;
      keys.add(p.key);
      assert.equal(p.kind, kind);
      assert.equal(p.lab, C.KIND_LAB[kind]);
      assert.ok(p.question.length <= 30, `${tag} 질문 30자 (${p.question.length})`);
      if (p.fact) assert.ok(p.fact.length <= 40, `${tag} fact 40자 (${p.fact.length})`);
      assert.doesNotMatch(p.question + p.explain + (p.fact || ''), /\d\s*번(?!째)/, `${tag} 숫자+번`);
      checkEnd(p.explain, tag);
      if (p.mode === 'num') {
        assert.equal(p.answerText, String(p.answerValue));
        assert.ok(Number.isInteger(p.answerValue) && p.answerValue > 0, `${tag} 자연수 답`);
        assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답`);
      }
      if (p.mode === 'ratio') {
        const [a, b] = ratioOf(p.answerText).map(Number);
        if (kind !== 'prop-same') assert.equal(gcd(a, b), 1, `${tag} 서로소`);
        assert.notEqual(a, b, `${tag} 두 항 다름`);
        assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답`);
      }
      const q = p.question;
      if (kind === 'term-name') {
        const m = /^(\d+) : (\d+)에서 (전항|후항)은\?$/.exec(q);
        assert.ok(m, tag);
        assert.equal(p.answerValue, Number(m[3] === '전항' ? m[1] : m[2]));
      }
      if (kind === 'prop-scale') {
        const t = eqOf(q);
        assert.ok(t && q.includes(' → '), `${tag} 화살표 꼴`);
        assert.equal(p.answerValue, solveBox(t), `${tag} □`);
        const known = t.filter((v) => v !== '□').map(Number);
        const k = Math.max(...known) / Math.min(...known);
        forms[p.form] = (forms[p.form] || 0) + 1;
        assert.ok(t.every((v) => v === '□' || Number(v) <= 60), `${tag} 항 ≤ 60`);
        assert.ok(k >= 1, tag);
      }
      if (kind === 'prop-same') {
        const m = /^비율이 (\d+) : (\d+)[와과] 같은 비는\?$/.exec(q);
        assert.ok(m, tag);
        const [a, b] = ratioOf(p.answerText).map(Number);
        assert.equal(a * Number(m[2]), b * Number(m[1]), `${tag} 비율 같음`);
        assert.ok(a > Number(m[1]), `${tag} 곱한 비`);
      }
      if (/^simp-/.test(kind)) {
        const m = /^(\S+) : (\S+?)[을를] 간단한 자연수의 비로\?$/.exec(q);
        assert.ok(m, tag);
        const want = simplest(m[1], m[2]);
        assert.equal(p.answerText, `${want[0]} : ${want[1]}`, `${tag} 간단한 비`);
        assert.notEqual(`${m[1]} : ${m[2]}`, p.answerText, `${tag} 처음 비가 더 간단해짐`);
        if (kind === 'simp-nat') assert.ok(Number(m[1]) <= 99 && Number(m[2]) <= 99 && !m[1].includes('.'), tag);
        if (kind === 'simp-dec1') for (const v of [m[1], m[2]]) assert.match(v, /^\d+\.\d$/, `${tag} 소수 한 자리`);
        if (kind === 'simp-dec2') {
          assert.ok([m[1], m[2]].some((v) => /^\d+\.\d\d$/.test(v)) && [m[1], m[2]].every((v) => /^\d+\.\d{1,2}$/.test(v)), `${tag} 소수 두 자리`);
          assert.ok([m[1], m[2]].every((v) => Math.round(Number(v) * 100) <= 100), `${tag} 100배 ≤ 100`);
        }
        if (kind === 'simp-unit') assert.match(q, /^1\/\d : 1\/\d/, tag);
        if (kind === 'simp-frac') assert.ok([m[1], m[2]].every((v) => /^\d\/\d$/.test(v) && num(v)[0] < num(v)[1]), `${tag} 진분수`);
        if (kind === 'simp-mixed') assert.ok([m[1], m[2]].some((v) => v.includes('.')) && [m[1], m[2]].some((v) => v.includes('/')), `${tag} 소수와 분수`);
        assert.ok(p.solved && p.solved.type === 'chain' && p.solved.steps.at(-1) === p.answerText, `${tag} 풀이 줄 끝 = 답`);
      }
      if (kind === 'pf-terms') {
        const t = eqOf(q);
        assert.ok(t && sameRatio(t) && new Set(t).size === 4, tag);
        const outer = q.endsWith('외항은?');
        const [x, y] = outer ? [t[0], t[3]] : [t[1], t[2]];
        assert.match(p.answerText, new RegExp(`^${x}[와과] ${y}$`), `${tag} 쌍`);
      }
      if (kind === 'pf-pick') {
        const ws = Array.from(C.wrongChoices(p, seeded(s)));
        const all = [p.answerText, ...ws.map((w) => w.text)];
        assert.equal(all.filter((e) => sameRatio(eqOf(e))).length, 1, `${tag} 비례식은 정답 하나 ${all}`);
        assert.ok(sameRatio(eqOf(p.answerText)), tag);
        assert.equal(new Set(all.map((e) => e.split(' = ')[0])).size, 1, `${tag} 왼쪽 비 같음`);
      }
      if (kind === 'pf-product') {
        const t = eqOf(q).map(Number);
        assert.ok(sameRatio(t), tag);
        assert.equal(p.answerValue, t[0] * t[3]);
        assert.ok(p.answerValue <= 200);
      }
      if (kind === 'solve-outer' || kind === 'solve-inner') {
        const t = eqOf(q);
        const at = t.indexOf('□');
        assert.ok(kind === 'solve-outer' ? at === 0 || at === 3 : at === 1 || at === 2, `${tag} □ 자리`);
        assert.equal(p.answerValue, solveBox(t), `${tag} □`);
        const partner = Number(t[3 - at]);
        assert.ok(partner <= 12, `${tag} 나누는 항 ≤ 12`);
        const full = t.map((v) => (v === '□' ? p.answerValue : Number(v)));
        if (!Number.isInteger(full[2] / full[0]) && !Number.isInteger(full[0] / full[2])) fracScale++;
      }
      if (kind === 'pf-story') {
        const a = (p.fact.match(/\d+/g) || []).map(Number), c = Number(q.match(/\d+/)[0]);
        assert.equal(a.length, 2, tag);
        assert.equal(p.answerValue * a[0], a[1] * c, `${tag} 비례`);
      }
      if (/^share-/.test(kind)) {
        const src = kind === 'share-num' ? q : p.fact;
        const m = /(\d+)\S* .*?(\d+) : (\d+)/.exec(src);
        assert.ok(m, tag);
        const T = Number(m[1]), a = Number(m[2]), b = Number(m[3]);
        assert.ok(a >= 2 && b >= 2 && a + b <= 12 && T <= 120 && T % (a + b) === 0, `${tag} 수 범위`);
        let front;
        if (kind === 'share-story') {
          const ctx = C.SHARE_CONTEXTS.find((c) => p.fact.includes(c.item));
          front = q.startsWith(ctx.names[0]);
        } else front = q.includes('앞');
        const want = (T * (front ? a : b)) / (a + b);
        if (kind === 'share-expr') assert.equal(p.answerText, `${T} × ${front ? a : b}/${a + b}`, tag);
        else assert.equal(p.answerValue, want, `${tag} 몫`);
        assert.ok(p.explain.includes(String(want)), `${tag} 해설 몫`);
      }
    }
    assert.ok(keys.size >= 15, `${kind} 서로 다른 문제 ${keys.size}`);
    if (kind === 'prop-scale') for (const f of ['mul-back', 'mul-front', 'div-back', 'div-front']) assert.ok((forms[f] || 0) >= 0.15 * n, `prop-scale ${f} ${forms[f]}`);
    if (kind === 'solve-outer' || kind === 'solve-inner') assert.ok(fracScale >= 0.3 * n, `${kind} 같은 수 곱하기로 안 보임 ${fracScale}/${n}`);
  }
});

// 두 칸 다수결: 정답이 혼자 가장 높은 점수
function majority(cells) {
  const score = [0, 0, 0];
  for (let c = 0; c < 2; c++) {
    const cnt = {};
    cells.forEach((x) => { cnt[x[c]] = (cnt[x[c]] || 0) + 1; });
    cells.forEach((x, i) => { if (cnt[x[c]] >= 2) score[i]++; });
  }
  return score[0] > score[1] && score[0] > score[2];
}
const cellsOfText = (kind, s) => {
  if (kind === 'pf-terms') return s.split(/[와과] /);
  if (kind === 'pf-pick') return ratioOf(s.split(' = ')[1]);
  if (kind === 'share-expr') return s.split(' × ')[1].split('/');
  return ratioOf(s);
};

test('보기 seed 300 × 종류: 2개·다름·힌트·정답 자리·메움·다수결·크기 단서', () => {
  for (const kind of KINDS) {
    const slot = { small: 0, middle: 0, big: 0 };
    let fill = 0, n = 0, maj = 0, smallest = 0, swap = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 31 + 7));
      const ws = Array.from(C.wrongChoices(p, seeded(s * 13 + 1)));
      const tag = `${kind} ${p.question}`;
      n++;
      assert.equal(ws.length, 2, tag);
      const texts = [p.answerText, ws[0].text, ws[1].text];
      assert.equal(new Set(texts).size, 3, `${tag} 보기 다름 ${texts}`);
      for (const w of ws) {
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 ${w.mistake}`);
        const h = C.hintFor(w.mistake, p);
        assert.ok(h.length <= 26, `${tag} 힌트 26자 ${h}`);
        if (w.mistake === 'count-slip') fill++;
        if (w.mistake === 'swap') swap++;
        if (/\.\d*0\b/.test(w.text)) assert.fail(`${tag} 끝 0 ${w.text}`);
      }
      if (p.mode === 'num') {
        for (const t of texts) assert.match(t, /^[1-9]\d*$/, `${tag} 자연수 ${t}`);
        const a = p.answerValue, below = ws.filter((w) => Number(w.text) < a).length;
        slot[['small', 'middle', 'big'][below]]++;
      } else {
        const cells = texts.map((t) => cellsOfText(kind, t));
        if (majority(cells)) maj++;
        if (p.mode === 'ratio') {
          for (const c of cells) assert.ok(c.every((v) => /^[1-9]\d*$/.test(v)), `${tag} 자연수 비 ${c}`);
          const sums = cells.map((c) => Number(c[0]) + Number(c[1]));
          if (sums[0] < sums[1] && sums[0] < sums[2]) smallest++;
        }
      }
      // 식 보기에서 0이나 1이 분모인 분수가 나오지 않음
      if (kind === 'share-expr') for (const t of texts) assert.doesNotMatch(t, /\/(0|1)$/, `${tag} 분모 ${t}`);
    }
    if (MODE(kind) === 'num') {
      for (const k of ['small', 'middle', 'big']) {
        assert.ok(slot[k] < 0.7 * n, `${kind} 정답 자리 ${k} 70% 미만 ${JSON.stringify(slot)}`);
        assert.ok(slot[k] >= 0.1 * n, `${kind} 정답 자리 ${k} 10% 이상 ${JSON.stringify(slot)}`);
      }
    } else {
      assert.ok(maj < 0.6 * n, `${kind} 다수결 ${maj}/${n}`);
    }
    if (MODE(kind) === 'ratio') {
      assert.ok(smallest < 0.6 * n, `${kind} 가장 작은 비가 정답 ${smallest}/${n}`);
      assert.ok(swap <= 0.7 * n, `${kind} 차례 바꾸기 ${swap}/${n}`);
    }
    assert.ok(fill <= (2 * n) / 3, `${kind} 메움 1/3 이하 ${fill}/${2 * n}`);
  }
});

test('한 판·연습 마당', () => {
  const seen7 = new Set();
  for (let s = 1; s <= 200; s++) {
    for (let lab = 1; lab <= 6; lab++) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.deepEqual(round.map((p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
      assert.equal(new Set(round.map((p) => p.key)).size, 3, `관 ${lab} 같은 문제 없음`);
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10);
    assert.equal(new Set(r7.map((p) => p.kind)).size, 10, '종류 겹침 없음');
    for (let lab = 1; lab <= 6; lab++) assert.ok(r7.some((p) => p.lab === lab), `연습 마당 ${lab}관`);
    for (let i = 1; i < 10; i++) assert.notEqual(r7[i].lab, r7[i - 1].lab, '이웃 같은 관');
    for (const p of r7) seen7.add(p.kind);
  }
  assert.deepEqual([...seen7].sort(), KINDS.slice().sort(), '연습 마당에 모든 종류');
});

test('그리기 순수 함수·계단 카드', () => {
  for (let n = 4; n <= 12; n++) {
    for (let a = 2; a < n - 1; a++) {
      const w = D.barLayout(a, n - a, 280);
      assert.equal(w.reduce((x, y) => x + y, 0), 280);
      assert.ok(Math.min(...w) >= 23, `띠 칸 폭 ${n}`);
    }
  }
  const L = D.lineLayout();
  assert.ok(L.total <= D.LINE_W && L.terms.every((x, i) => i === 0 || x > L.terms[i - 1]), '비례식 줄 칸');
  const ctx = { window: { document: { readyState: 'complete' }, PropCore: C, PropDraw: D, MathExplorer: { mount() {} }, MathExplorerQuiz: { create() { return {}; } }, MathDrill: {} } };
  vm.createContext(ctx);
  vm.runInContext(read(`${JS}proportion-labs.js`), ctx);
  const LD = ctx.window.PropLabs.LADDERS;
  const titles = new Set(), qs = new Set();
  for (const k of Object.keys(LD)) {
    const c = LD[k];
    titles.add(c.title); qs.add(c.question.question);
    assert.ok(c.question.question.length <= 30, `계단 ${k} 질문`);
    assert.equal(new Set(c.question.choices).size, 3);
    assert.equal(c.question.answer, 0);
    checkEnd(c.question.explain, `계단 ${k}`);
    assert.doesNotMatch(c.body + c.question.question + c.question.explain, /\d\s*번(?!째)/);
  }
  assert.equal(titles.size, 5, '계단 카드 다섯 장');
  assert.equal(qs.size, 5);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-2·계단 칩', () => {
  const file = 'kids/subjects/math/proportion.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'ratio-core', 'proportion-core', 'proportion-draw', 'proportion-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'prop62');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_proportion.css'], 'prop62');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'prop62');
  assert.match(html, /<body class="mx-theme-prop62">/);
  for (const h of ['ratio.html', 'fraction_reduce.html']) assert.ok(html.includes(`href="${h}"`), h);
  assert.match(read('kids/subjects/math/ratio.html'), /href="proportion\.html">⬆/, '6-1 화면 ⬆ 칩');
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="proportion.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(lineCount(mathHtml) <= 599, `math.html 598줄 이하 (${lineCount(mathHtml) - 1})`);
  for (const f of [`${JS}proportion-core.js`, `${JS}proportion-draw.js`, `${JS}proportion-labs.js`, 'kids/css/math_proportion.css', file]) {
    assert.ok(lineCount(read(f)) < 800, `${f} 800줄 미만 (${lineCount(read(f))})`);
  }
  const labs = read(`${JS}proportion-labs.js`);
  assert.match(labs, /grade:\s*'6-2'/);
  assert.match(labs, /'4\. 비례식과 비례배분'/);
  assert.match(labs, /'prop62'/);
  assert.match(labs, /fractions:\s*true/);
  assert.doesNotMatch(read(`${JS}proportion-core.js`), /Math\.random/, '코어에 Math.random 없음');
  for (const f of [`${JS}proportion-draw.js`, `${JS}proportion-labs.js`]) {
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(|speechSynthesis/, `${f} 인라인 색·음성 직접 호출 없음`);
  }
});

test('6-2 비례식과 비례배분 퀴즈 자료 12제: 3지선다·검산·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-2_4.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-2');
  assert.equal(data.unit, '4. 비례식과 비례배분');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 60, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    checkEnd(it.explanation, it.title);
    const ans = it.choices[it.answer - 1];
    assert.ok(it.explanation.includes(ans.replace(/(개|장|컵|원)$/, '')), `${it.title} 해설에 정답`);
    // 「a : b = c : □」 꼴은 시험 쪽에서 다시 풂
    const t = eqOf(it.question.replace(/^.*?(\d+ : )/, '$1'));
    if (t && t.includes('□')) assert.equal(ans, String(solveBox(t)), `${it.title} 검산`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
