// 6-2 원기둥, 원뿔, 구 탐험관 시험 (docs/math_6-2_cyl_spec.md): 계산 부품 CylCore(문제·보기·판), 그리기 순수 함수 CylDraw, 화면 파일, 퀴즈 자료
// 수 답은 문제 글(질문·fact·꼬리표·원주율 칩)에서 수를 다시 읽어 시험 쪽에서 0.01 단위 정수로 따로 계산한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const require = createRequire(import.meta.url);
const C = require(`../${JS}cylinder-core.js`);
const D = require(`../${JS}cylinder-draw.js`);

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
  assert.match(text, /(이에요|예요|어요)\.$/, `${tag} 해설 끝 ${text}`);
  const m = /(\d)(이에요|예요)\.$/.exec(text);
  if (m) assert.equal(m[2], HAS[m[1]] ? '이에요' : '예요', `${tag} 조사 ${text}`);
  for (const mm of text.matchAll(/(\d)(이라서|라서)/g)) assert.equal(mm[2], HAS[mm[1]] ? '이라서' : '라서', `${tag} 라서 ${text}`);
  const w = /([가-힣])(이에요|예요)\.$/.exec(text);
  if (w) {
    const b = (w[1].charCodeAt(0) - 0xac00) % 28 !== 0;
    assert.equal(w[2], b ? '이에요' : '예요', `${tag} 낱말 조사 ${text}`);
  }
}

function toC(s) {
  const t = String(s).replace(/,/g, '');
  assert.match(t, /^\d+(\.\d{1,2})?$/, `수 글 ${s}`);
  const [i, f = ''] = t.split('.');
  assert.ok(!f.endsWith('0'), `끝 0 ${s}`);
  return Number(i) * 100 + Number((f + '00').slice(0, 2));
}
const nums = (s) => (String(s).match(/\d+(\.\d+)?/g) || []).map(Number);
const PI = (p) => {
  const m = /^원주율 (3\.14|3\.1)$/.exec(p.chip || '');
  assert.ok(m, `${p.kind} 원주율 칩 ${p.chip}`);
  return m[1] === '3.14' ? 314 : 310;
};
const tag = (p, at) => {
  const t = (p.draw.tags || []).find((x) => x.at === at);
  assert.ok(t, `${p.kind} 꼬리표 ${at}`);
  return nums(t.text)[0];
};

const KINDS = [...new Set([].concat(...Object.values(C.LAB_KINDS)))];
const PRACTICE = [].concat(...Object.values(C.PRACTICE_KINDS));
const NUM_KINDS = ['cyl-len', 'net-side', 'net-from-w', 'net-peri', 'cone-len', 'sph-len', 'turn-cyl', 'turn-cone', 'turn-sph'];
const PI_KINDS = new Set(['net-side', 'net-from-w', 'net-peri']);
const FORMS = { 'cyl-len': ['r', 'h'], 'net-side': ['w', 'h'], 'net-from-w': ['d', 'r'], 'cone-len': ['h', 's', 'r'], 'sph-len': ['d', 'r'], 'turn-cyl': ['d', 'h'], 'turn-cone': ['d', 's', 'h'], 'turn-sph': ['r', 'd'] };
const MIN_UNIQ = { 'cyl-part': 3, 'cone-part': 5, 'sph-part': 2, 'turn-which': 3, 'cmp-count': 6, 'cmp-view': 8, 'vs-prism': 10, 'net-from-w': 12, 'cone-len': 12, 'sph-len': 12, 'turn-cone': 12, 'turn-sph': 12 };
const TRIPLE_OK = (a, b, c) => a * a + b * b === c * c;
const SEEDS = 300;

// fact·질문·꼬리표에서 수를 다시 읽어 따로 계산 (0.01 단위)
function expected(p) {
  const q = p.question, f = p.fact || '';
  switch (p.kind) {
    case 'cyl-len': {
      const [a, h] = p.plain ? nums(f) : [tag(p, 'diam'), tag(p, 'height')];
      return q.includes('반지름') ? a * 50 : h * 100;
    }
    case 'net-side': {
      const [n, h] = nums(f), d = f.includes('반지름') ? 2 * n : n;
      return q.includes('가로') ? d * PI(p) : h * 100;
    }
    case 'net-from-w': { const d = toC(/가로가 ([\d.]+) cm/.exec(f)[1]) / PI(p); return q.includes('반지름') ? d * 50 : d * 100; }
    case 'net-peri': { const [d, h] = nums(f); return 2 * (d * PI(p) + h * 100); }
    case 'cone-len': {
      const [c, h, d] = p.plain ? nums(f) : [tag(p, 'slant'), tag(p, 'height'), tag(p, 'diam')];
      assert.ok(TRIPLE_OK(d / 2, h, c), `${p.kind} 직각삼각형 ${c},${h},${d}`);
      return q.includes('높이') ? h * 100 : q.includes('모선') ? c * 100 : d * 50;
    }
    case 'sph-len': { const v = nums(q)[0]; return q.includes('반지름은') ? v * 50 : v * 200; }
    case 'turn-cyl': {
      const [a, b] = p.plain ? nums(f) : [nums(p.draw.labels.other)[0], nums(p.draw.labels.axis)[0]];
      return q.includes('지름') ? 2 * a * 100 : b * 100;
    }
    case 'turn-cone': {
      let r, h, c;
      if (p.plain) { const v = nums(f); [r, h, c] = v; assert.equal(v[3], h, `${p.kind} 기준 변`); } else { r = nums(p.draw.labels.base)[0]; h = nums(p.draw.labels.axis)[0]; c = nums(p.draw.labels.hyp)[0]; }
      assert.ok(TRIPLE_OK(r, h, c), `${p.kind} 직각삼각형 ${r},${h},${c}`);
      return q.includes('지름') ? 2 * r * 100 : q.includes('모선') ? c * 100 : h * 100;
    }
    case 'turn-sph': { const d = p.plain ? nums(f)[0] : nums(p.draw.labels.diam)[0]; return q.includes('반지름') ? d * 50 : d * 100; }
    default: return null;
  }
}

const WORD_ANSWER = {
  'turn-which': { rect: '원기둥', tri: '원뿔', semi: '구' }
};
const ALL_TERMS = ['밑면', '옆면', '높이', '모선', '원뿔의 꼭짓점', '구의 중심', '구의 반지름', '구의 지름'];

test('종류 16개·판 차례·연습 마당 13종(그림 용어 문제 뺌)', () => {
  assert.equal(KINDS.length, 16);
  for (const k of KINDS) assert.ok(C.KIND_LAB[k] >= 1 && C.KIND_LAB[k] <= 6, k);
  assert.equal(PRACTICE.length, 13);
  for (const k of ['cyl-part', 'cone-part', 'sph-part']) assert.ok(!PRACTICE.includes(k), k);
});

function checkProblem(p, kind, tagText) {
  assert.equal(p.kind, kind);
  assert.equal(p.lab, C.KIND_LAB[kind]);
  assert.ok(p.question.length <= 30, `${tagText} 질문 30자 (${p.question.length})`);
  if (p.fact) assert.ok(p.fact.length <= (p.kind === 'turn-cone' ? 48 : 40), `${tagText} fact 길이 (${p.fact.length})`);
  assert.doesNotMatch(p.question + p.explain + (p.fact || ''), /\d\s*번(?!째)/, `${tagText} 숫자+번`);
  checkEnd(p.explain, tagText);
  assert.ok(p.explain.includes(p.answerText), `${tagText} 해설에 정답`);
  if (PI_KINDS.has(kind)) PI(p); else assert.ok(!p.chip, `${tagText} 칩 없음`);
  if (p.mode === 'num') {
    assert.equal(toC(p.answerText), p.answerValue, `${tagText} 답 글`);
    assert.equal(p.answerValue, expected(p), `${tagText} 검산`);
  }
  if (p.draw) {
    assert.ok(['solid', 'net', 'flat'].includes(p.draw.type), `${tagText} 그림`);
    const shown = JSON.stringify(p.draw);
    assert.doesNotMatch(shown, /밑면|옆면|높이|모선|꼭짓점|중심|반지름|지름|원기둥|원뿔|구\b/, `${tagText} 그림에 이름 글 없음 ${shown}`);
  }
  // 7관 글: 묻는 길이의 값이 fact에 이름과 함께 그대로 있으면 안 됨 (검토 #4)
  if (p.plain && p.mode === 'num' && /^(cyl-len|cone-len)$/.test(kind)) assert.ok(p.question.includes('반지름'), `${tagText} 7관은 반지름 계산만`);
  assert.ok(p.solved && p.solved.text, `${tagText} 풀이 뒤 글`);
}

test('문제 seed 300 × 종류: 검산·글·원주율 판·그림 이름 없음·꼴 반반', () => {
  for (const kind of KINDS) {
    const keys = new Set(), forms = {}, answers = {};
    let pi31 = 0, n = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 101 + kind.length));
      const tagText = `${kind} ${p.question} ${p.fact || ''}`;
      n++;
      keys.add(p.key);
      checkProblem(p, kind, tagText);
      if (p.form) forms[p.form] = (forms[p.form] || 0) + 1;
      if (PI_KINDS.has(kind) && PI(p) === 310) pi31++;
      if (p.mode === 'word') {
        answers[p.answerText] = (answers[p.answerText] || 0) + 1;
        if (kind === 'turn-which') assert.equal(p.answerText, WORD_ANSWER[kind][p.draw.shape]);
        if (/-part$/.test(kind)) assert.ok(ALL_TERMS.includes(p.answerText), tagText);
      }
      if (kind === 'net-peri') { const [d, h] = nums(p.fact); assert.ok(d <= 6 && h <= 8, `${tagText} 둘레 수 범위`); }
    }
    assert.ok(keys.size >= (MIN_UNIQ[kind] || 20), `${kind} 서로 다른 문제 ${keys.size}`);
    if (PI_KINDS.has(kind)) assert.ok(pi31 >= 0.2 * n && pi31 <= 0.4 * n, `${kind} 원주율 3.1 ${pi31}/${n}`);
    if (FORMS[kind]) for (const f of FORMS[kind]) assert.ok((forms[f] || 0) >= (FORMS[kind].length === 3 ? 0.2 : 0.3) * n, `${kind} 꼴 ${f} ${JSON.stringify(forms)}`);
    const shares = Object.values(answers);
    if (shares.length) {
      const cap = kind === 'vs-prism' ? 0.4 : kind === 'sph-part' ? 0.6 : 0.5;
      for (const v of shares) assert.ok(v <= cap * n, `${kind} 한 답 ${Math.round(cap * 100)}% 이하 ${JSON.stringify(answers)}`);
    }
  }
});

test('7관 글 문제 seed 300 × 연습 13종: 그림 없음·검산·글 길이', () => {
  for (const kind of PRACTICE) {
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 17 + 3), { plain: true });
      assert.equal(p.draw, undefined, `${kind} 그림 없음`);
      if (!/^(cmp-|vs-)/.test(kind) && kind !== 'sph-len') assert.ok(p.fact, `${kind} 7관 fact`);
      checkProblem(p, kind, `${kind} 7관 ${p.question} ${p.fact || ''}`);
    }
  }
});

test('보기 seed 300 × 종류: 2개·다름·힌트·정답 자리·메움·자연수 단서·용어 보기', () => {
  for (const kind of KINDS) {
    const slot = { small: 0, middle: 0, big: 0 };
    let fill = 0, n = 0, intUniq = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 31 + 7));
      const ws = Array.from(C.wrongChoices(p, seeded(s * 13 + 1)));
      const tagText = `${kind} ${p.question}`;
      n++;
      assert.equal(ws.length, 2, tagText);
      const texts = [p.answerText, ws[0].text, ws[1].text];
      assert.equal(new Set(texts).size, 3, `${tagText} 보기 다름 ${texts}`);
      for (const w of ws) {
        assert.ok(C.HINTS[w.mistake], `${tagText} 힌트 ${w.mistake}`);
        const h = C.hintFor(w.mistake, p);
        assert.ok(h && h.length <= 26, `${tagText} 힌트 26자 ${h}`);
        if (w.mistake === 'count-slip') fill++;
      }
      if (p.mode === 'num') {
        const vals = texts.map(toC);
        for (const v of vals) assert.ok(v > 0, `${tagText} 0보다 큼 ${texts}`);
        slot[['small', 'middle', 'big'][vals.slice(1).filter((v) => v < vals[0]).length]]++;
        const isInt = texts.map((t) => !t.includes('.'));
        if (isInt[0] !== isInt[1] && isInt[0] !== isInt[2]) intUniq++;
      } else {
        assert.ok(!texts.includes('꼭짓점'), `${tagText} 그냥 「꼭짓점」 보기 없음`);
        if (kind === 'sph-part') for (const t of texts) assert.match(t, /^구의 /, `${tagText} 구 용어끼리`);
        if (kind === 'vs-prism') assert.ok(!(p.answerText === '원기둥' && texts.includes('원뿔') && /굽은 면/.test(p.question) && !/2개/.test(p.question)), `${tagText} 둘 다 맞는 보기`);
      }
    }
    if (C.makeProblem(kind, seeded(1)).mode === 'num') {
      for (const k of ['small', 'middle', 'big']) {
        assert.ok(slot[k] < 0.7 * n, `${kind} 정답 자리 ${k} 70% 미만 ${JSON.stringify(slot)}`);
        assert.ok(slot[k] >= 0.1 * n, `${kind} 정답 자리 ${k} 10% 이상 ${JSON.stringify(slot)}`);
      }
      assert.ok(intUniq < 0.6 * n, `${kind} 정답만 자연수(또는 소수) ${intUniq}/${n}`);
      assert.ok(fill <= 0.34 * 2 * n, `${kind} 메움 1/3 이하 ${fill}/${2 * n}`);
    }
  }
});

test('한 판·연습 마당', () => {
  const seen7 = new Set();
  for (let s = 1; s <= 200; s++) {
    for (let lab = 1; lab <= 6; lab++) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.deepEqual(round.map((p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
      assert.equal(new Set(round.map((p) => p.key)).size, 3, `관 ${lab} 같은 문제 없음(용어 둘은 강조가 다름)`);
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10);
    assert.equal(new Set(r7.map((p) => p.kind)).size, 10, '종류 겹침 없음');
    for (let lab = 1; lab <= 6; lab++) assert.ok(r7.some((p) => p.lab === lab), `연습 마당 ${lab}관`);
    for (let i = 1; i < 10; i++) assert.notEqual(r7[i].lab, r7[i - 1].lab, '이웃 같은 관');
    for (const p of r7) { seen7.add(p.kind); assert.ok(p.plain && !p.draw, '7관 그림 없음'); }
  }
  assert.equal(seen7.size, 13, '연습 마당에 13종 모두');
});

test('그리기 순수 함수·계단 카드', () => {
  for (const half of ['front', 'back', 'full']) {
    const d = D.ellipsePath(130, 180, 70, 18, half);
    assert.equal(typeof d, 'string');
    const pts = nums(d);
    assert.ok(pts.length >= 4, half);
    if (half !== 'full') {
      assert.equal(pts[0], 60, `${half} 시작 x 왼쪽 끝`);
      assert.equal(pts[1], 180);
      assert.ok(d.includes('200') && d.includes('180'), `${half} 오른쪽 끝`);
    }
  }
  const L = D.netLayout();
  assert.ok(L.rect.w <= 190 && L.rect.x >= 0 && L.rect.x + L.rect.w <= 260, '전개도 폭');
  assert.ok(L.bottom.cy + L.bottom.r <= 260, '전개도 높이');
  assert.equal(L.top.cy + L.top.r, L.rect.y, '위 원이 직사각형 위 변에 닿음');
  assert.equal(L.bottom.cy - L.bottom.r, L.rect.y + L.rect.h, '아래 원이 직사각형 아래 변에 닿음');
  const ctx = { window: { document: { readyState: 'complete' }, CylCore: C, CylDraw: D, MathExplorer: { mount() {} }, MathExplorerQuiz: { create() { return {}; } }, MathDrill: {} } };
  vm.createContext(ctx);
  vm.runInContext(read(`${JS}cylinder-labs.js`), ctx);
  const LD = ctx.window.CylLabs.LADDERS;
  assert.deepEqual(Object.keys(LD).sort(), ['1', '2', '3', '5', '6']);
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
  const file = 'kids/subjects/math/cylinder.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'ratio-core', 'cylinder-core', 'cylinder-draw', 'cylinder-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'cyl62');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_cylinder.css'], 'cyl62');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'cyl62');
  assert.match(html, /<body class="mx-theme-cyl62">/);
  for (const h of ['prism_pyramid.html', 'circle_area.html']) assert.ok(html.includes(`href="${h}"`), h);
  for (const f of ['kids/subjects/math/prism_pyramid.html', 'kids/subjects/math/circle_area.html']) assert.match(read(f), /href="cylinder\.html">⬆/, `${f} ⬆ 칩`);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="cylinder.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(lineCount(mathHtml) <= 599, `math.html 598줄 이하 (${lineCount(mathHtml) - 1})`);
  for (const f of [`${JS}cylinder-core.js`, `${JS}cylinder-draw.js`, `${JS}cylinder-labs.js`, 'kids/css/math_cylinder.css', file]) {
    assert.ok(lineCount(read(f)) < 800, `${f} 800줄 미만 (${lineCount(read(f))})`);
  }
  const labs = read(`${JS}cylinder-labs.js`);
  assert.match(labs, /grade:\s*'6-2'/);
  assert.match(labs, /'6\. 원기둥, 원뿔, 구'/);
  assert.match(labs, /'cyl62'/);
  assert.doesNotMatch(read(`${JS}cylinder-core.js`), /Math\.random/, '코어에 Math.random 없음');
  for (const f of [`${JS}cylinder-draw.js`, `${JS}cylinder-labs.js`]) {
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(|speechSynthesis|\.style\./, `${f} 인라인 색·style·음성 직접 호출 없음`);
  }
});

// 퀴즈 검산 (0.01 단위): 시험 쪽에서 따로 계산
const CHECK = { Q05: 8 * 314, Q06: 10 * 100, Q07: 3 * 100, Q08: 2 * 6 * 100, Q09: 5 * 100 };

test('6-2 원기둥, 원뿔, 구 퀴즈 자료 12제: 3지선다·검산·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-2_6.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-2');
  assert.equal(data.unit, '6. 원기둥, 원뿔, 구');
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
    assert.ok(it.explanation.includes(ans.replace(/ ?cm$/, '')), `${it.title} 해설에 정답`);
    const key = it.title.slice(0, 3);
    if (CHECK[key] !== undefined) assert.equal(toC(ans.replace(/ ?cm$/, '')), CHECK[key], `${it.title} 검산`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
