// 6-2 원의 둘레와 넓이 탐험관 시험 (docs/math_6-2_carea_spec.md): 계산 부품 CAreaCore(문제·보기·판), 그리기 순수 함수 CAreaDraw, 화면 파일, 퀴즈 자료
// 정답은 문제 글(질문·fact·원주율 칩)에서 수를 다시 읽어 시험 쪽에서 0.01 단위 정수로 따로 계산한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const require = createRequire(import.meta.url);
const C = require(`../${JS}circle_area-core.js`);
const D = require(`../${JS}circle_area-draw.js`);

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
  for (const mm of text.matchAll(/(\d)(이라서|라서)/g)) assert.equal(mm[2], HAS[mm[1]] ? '이라서' : '라서', `${tag} 라서 ${text}`);
}

// 「31.4」·「1,256」 → 0.01 단위 정수
function toC(s) {
  const t = String(s).replace(/,/g, '');
  assert.match(t, /^\d+(\.\d{1,2})?$/, `수 글 ${s}`);
  const [i, f = ''] = t.split('.');
  assert.ok(!f.endsWith('0'), `끝 0 ${s}`);
  return Number(i) * 100 + Number((f + '00').slice(0, 2));
}
const nums = (s) => (String(s).match(/\d+(\.\d+)?/g) || []).map(Number);
const PI = (p) => {
  const m = /원주율 (3\.14|3\.1)$/.exec(p.chip || '');
  assert.ok(m, `${p.kind} 원주율 칩 ${p.chip}`);
  return m[1] === '3.14' ? 314 : 310;
};

const KINDS = [].concat(...Object.values(C.LAB_KINDS));
const PI_KINDS = new Set(['circ-d', 'circ-r', 'dia-from-c', 'cut-side', 'area-r', 'area-d', 'half-area', 'ring-area', 'sq-minus']);
const NO_PI_SMALL = new Set(['hexa-peri', 'square-peri', 'circ-range', 'pi-div', 'est-dia']);
const FORMS = { 'est-circ': ['d', 'r'], 'dia-from-c': ['d', 'r'], 'cut-side': ['w', 'h'], 'half-area': ['d', 'r'], 'sq-out': ['d', 'r'], 'sq-in': ['d', 'r'], 'area-range': ['d', 'r'] };
const SEEDS = 300;

// 질문 「반지름 5 cm」/「지름 10 cm」 → 지름
function diaOf(q) {
  const m = /(반지름|지름) (\d+) cm/.exec(q);
  assert.ok(m, q);
  return m[1] === '반지름' ? 2 * Number(m[2]) : Number(m[2]);
}

function expected(p) {
  const q = p.question;
  switch (p.kind) {
    case 'hexa-peri': return 3 * diaOf(q) * 100;
    case 'square-peri': return 4 * diaOf(q) * 100;
    case 'pi-div': { const [c, d] = nums(p.fact); return Math.round((toC(c) / d)); }
    case 'est-circ': assert.equal(p.chip, '원주율을 3으로 어림'); return 3 * diaOf(q) * 100;
    case 'est-dia': assert.equal(p.chip, '원주율을 3으로 어림'); return (nums(q)[0] / 3) * 100;
    case 'circ-d': case 'circ-r': return diaOf(q) * PI(p);
    case 'dia-from-c': { const d = (toC(/원주가 ([\d.]+) cm/.exec(q)[1]) / PI(p)) * 100; return q.includes('반지름') ? d / 2 : d; }
    case 'sq-out': { const d = diaOf(q); return d * d * 100; }
    case 'sq-in': { const d = diaOf(q); return d * d * 50; }
    case 'cut-side': { const r = nums(p.fact)[0]; return q.includes('가로') ? r * PI(p) : r * 100; }
    case 'area-r': case 'area-d': case 'half-area': { const r = diaOf(q) / 2; const a = r * r * PI(p); return p.kind === 'half-area' ? a / 2 : a; }
    case 'ring-area': { const [B, s] = nums(p.fact); return (B * B - s * s) * PI(p); }
    case 'sq-minus': { const a = nums(p.fact)[0]; return a * a * 100 - (a / 2) * (a / 2) * PI(p); }
    default: return null;
  }
}

test('종류 18개·관 6개·연습 마당에서 pi-div 빠짐', () => {
  assert.equal(KINDS.length, 18);
  assert.equal(new Set(KINDS).size, 18);
  for (const k of KINDS) assert.ok(C.KIND_LAB[k] >= 1 && C.KIND_LAB[k] <= 6, k);
  const practice = [].concat(...Object.values(C.PRACTICE_KINDS));
  assert.equal(practice.length, 17);
  assert.ok(!practice.includes('pi-div'));
});

test('문제 seed 300 × 종류: 정답 검산·수 범위·글·원주율 판', () => {
  for (const kind of KINDS) {
    const keys = new Set(), forms = {};
    let pi31 = 0, n = 0;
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
      assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답`);
      if (p.form) forms[p.form] = (forms[p.form] || 0) + 1;
      if (PI_KINDS.has(kind)) { if (PI(p) === 310) pi31++; } else assert.ok(!p.chip || p.chip === '원주율을 3으로 어림', `${tag} 칩`);
      if (p.mode === 'num') {
        assert.equal(toC(p.answerText), p.answerValue, `${tag} 답 글`);
        assert.equal(p.answerValue, expected(p), `${tag} 검산`);
        assert.ok(p.answerValue > 0 && Number.isInteger(p.answerValue));
      } else {
        const d = diaOf(p.question);
        const want = kind === 'circ-range' ? `${3 * d} cm보다 길고 ${4 * d} cm보다 짧아요` : `${d * d / 2} cm²보다 넓고 ${d * d} cm²보다 좁아요`;
        assert.equal(p.answerText, want, tag);
      }
      if (/^(circ-r|area-r|cut-side|half-area)$/.test(kind)) assert.ok(diaOf(p.question + (p.fact || '')) <= 16, `${tag} 반지름 ≤ 8`);
      if (/^(circ-d|area-d)$/.test(kind)) assert.ok(diaOf(p.question) <= 16, `${tag} 지름 ≤ 16`);
      if (kind === 'ring-area') { const [B, sm] = nums(p.fact); assert.ok(B <= 8 && sm >= 1 && sm < B, tag); }
      if (kind === 'sq-minus') assert.ok(nums(p.fact)[0] <= 16, tag);
      if (kind === 'dia-from-c') assert.ok(expected(p) <= 1200, tag);
      if (p.draw) assert.ok(['circle', 'poly', 'squares', 'cut', 'shaded'].includes(p.draw.type), `${tag} 그림`);
      if (p.draw) assert.ok(p.solved && (p.solved.text || p.solved.width), `${tag} 풀이 뒤`);
    }
    assert.ok(keys.size >= (NO_PI_SMALL.has(kind) || /^(hexa|square)/.test(kind) ? 8 : 12), `${kind} 서로 다른 문제 ${keys.size}`);
    if (PI_KINDS.has(kind)) assert.ok(pi31 >= 0.2 * n && pi31 <= 0.4 * n, `${kind} 원주율 3.1 ${pi31}/${n}`);
    if (FORMS[kind]) for (const f of FORMS[kind]) assert.ok((forms[f] || 0) >= 0.3 * n, `${kind} 꼴 ${f} ${JSON.stringify(forms)}`);
  }
});

function majority(cells) {
  const score = [0, 0, 0];
  for (let c = 0; c < 2; c++) {
    const cnt = {};
    cells.forEach((x) => { cnt[x[c]] = (cnt[x[c]] || 0) + 1; });
    cells.forEach((x, i) => { if (cnt[x[c]] >= 2) score[i]++; });
  }
  return score[0] > score[1] && score[0] > score[2];
}
const rangeCells = (t) => { const m = /^([\d,.]+) cm²?보다 (?:길고|넓고) ([\d,.]+) cm²?보다 (?:짧아요|좁아요)$/.exec(t); assert.ok(m, t); return [toC(m[1]), toC(m[2])]; };

test('보기 seed 300 × 종류: 2개·다름·힌트·정답 자리·메움·다수결·자연수 단서', () => {
  for (const kind of KINDS) {
    const slot = { small: 0, middle: 0, big: 0 };
    let fill = 0, n = 0, maj = 0, intUniq = 0, piSmall = 0;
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
      }
      let vals;
      if (p.mode === 'num') {
        vals = texts.map(toC);
        for (const v of vals) assert.ok(v > 0, `${tag} 0보다 큼 ${texts}`);
        const isInt = texts.map((t) => !t.includes('.'));
        if (isInt[0] !== isInt[1] && isInt[0] !== isInt[2]) intUniq++;
        if (kind === 'pi-div' && vals[0] < vals[1] && vals[0] < vals[2]) piSmall++;
      } else {
        const cells = texts.map(rangeCells);
        if (majority(cells)) maj++;
        vals = cells.map((c) => c[0]);
      }
      slot[['small', 'middle', 'big'][vals.slice(1).filter((v) => v < vals[0]).length]]++;
    }
    if (kind !== 'pi-div') {
      for (const k of ['small', 'middle', 'big']) {
        assert.ok(slot[k] < 0.7 * n, `${kind} 정답 자리 ${k} 70% 미만 ${JSON.stringify(slot)}`);
        assert.ok(slot[k] >= 0.1 * n, `${kind} 정답 자리 ${k} 10% 이상 ${JSON.stringify(slot)}`);
      }
    } else assert.ok(piSmall < 0.6 * n, `pi-div 3.14가 가장 작은 보기 ${piSmall}/${n}`);
    if (C.makeProblem(kind, seeded(1)).mode === 'range') assert.ok(maj < 0.6 * n, `${kind} 다수결 ${maj}/${n}`);
    assert.ok(intUniq < 0.6 * n, `${kind} 정답만 자연수(또는 소수) ${intUniq}/${n}`);
    assert.ok(fill <= (2 * n) / 3 && fill <= 0.34 * 2 * n, `${kind} 메움 1/3 이하 ${fill}/${2 * n}`);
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
    for (const p of r7) { seen7.add(p.kind); assert.notEqual(p.kind, 'pi-div'); }
  }
  assert.equal(seen7.size, 17, '연습 마당에 pi-div 말고 모든 종류');
});

test('그리기 순수 함수·계단 카드', () => {
  const pts = D.hexPoints(130, 100, 80);
  assert.equal(pts.length, 6);
  for (let i = 0; i < 6; i++) {
    const a = pts[i], b = pts[(i + 1) % 6];
    assert.ok(Math.abs(Math.hypot(a.x - 130, a.y - 100) - 80) <= 0.5, '꼭짓점이 원 위');
    assert.ok(Math.abs(Math.hypot(a.x - b.x, a.y - b.y) - 80) <= 0.5, '한 변 = 반지름');
  }
  const w = D.wedges(16, 220);
  assert.equal(w.length, 16);
  assert.ok(w.every((x) => x.x >= 0 && x.x <= 220), '조각 폭 220 안');
  for (let i = 1; i < 16; i++) { assert.ok(w[i].x > w[i - 1].x); assert.notEqual(w[i].up, w[i - 1].up, '위·아래 번갈아'); }
  const ctx = { window: { document: { readyState: 'complete' }, CAreaCore: C, CAreaDraw: D, MathExplorer: { mount() {} }, MathExplorerQuiz: { create() { return {}; } }, MathDrill: {} } };
  vm.createContext(ctx);
  vm.runInContext(read(`${JS}circle_area-labs.js`), ctx);
  const LD = ctx.window.CAreaLabs.LADDERS;
  assert.deepEqual(Object.keys(LD).sort(), ['1', '3', '4', '5', '6']);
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
  assert.equal(titles.size, 5);
  assert.equal(qs.size, 5);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-2·계단 칩', () => {
  const file = 'kids/subjects/math/circle_area.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'ratio-core', 'circle_area-core', 'circle_area-draw', 'circle_area-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'carea62');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_circle_area.css'], 'carea62');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'carea62');
  assert.match(html, /<body class="mx-theme-carea62">/);
  for (const h of ['circle.html', 'polygon_area.html', 'decimal_multiplication.html']) assert.ok(html.includes(`href="${h}"`), h);
  assert.match(read('kids/subjects/math/circle.html'), /href="circle_area\.html">⬆/, '3-2 원 화면 ⬆ 칩');
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="circle_area.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(lineCount(mathHtml) <= 599, `math.html 598줄 이하 (${lineCount(mathHtml) - 1})`);
  for (const f of [`${JS}circle_area-core.js`, `${JS}circle_area-draw.js`, `${JS}circle_area-labs.js`, 'kids/css/math_circle_area.css', file]) {
    assert.ok(lineCount(read(f)) < 800, `${f} 800줄 미만 (${lineCount(read(f))})`);
  }
  const labs = read(`${JS}circle_area-labs.js`);
  assert.match(labs, /grade:\s*'6-2'/);
  assert.match(labs, /'5\. 원의 둘레와 넓이'/);
  assert.match(labs, /'carea62'/);
  assert.match(labs, /fractions:\s*true/);
  assert.doesNotMatch(read(`${JS}circle_area-core.js`), /Math\.random/, '코어에 Math.random 없음');
  for (const f of [`${JS}circle_area-draw.js`, `${JS}circle_area-labs.js`]) {
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(|speechSynthesis|\.style\./, `${f} 인라인 색·style·음성 직접 호출 없음`);
  }
});

// 퀴즈 검산 (0.01 단위): 시험 쪽에서 따로 계산
const CHECK = { Q05: 6 * 314, Q06: 10 * 310, Q07: (2198 / 314) * 100, Q08: (8 * 8 / 2) * 100, Q09: 9 * 314, Q10: 25 * 310, Q11: (4 * 314) / 2, Q12: (9 - 1) * 300 };

test('6-2 원의 둘레와 넓이 퀴즈 자료 12제: 3지선다·검산·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-2_5.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-2');
  assert.equal(data.unit, '5. 원의 둘레와 넓이');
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
    assert.ok(it.explanation.includes(ans.replace(/ ?(cm²|cm)$/, '')), `${it.title} 해설에 정답`);
    if (CHECK[it.title.slice(0, 3)] !== undefined) assert.equal(toC(ans.replace(/ ?(cm²|cm)$/, '')), CHECK[it.title.slice(0, 3)], `${it.title} 검산`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
