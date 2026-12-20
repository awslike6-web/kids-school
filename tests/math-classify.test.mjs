// 2-1 분류하기 탐험관 시험 (docs/math_2-1_classify_spec.md): 계산 부품 ClassifyCore, 그리기 순수 함수 ClassifyDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}classify-core.js`, `${JS}classify-draw.js`]);
const C = W.ClassifyCore;
const D = W.ClassifyDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const num = (t) => { const m = /^(\d+)(개|묶음)$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
const CRIT = ['color', 'shape', 'holes'];
const VALS = { color: ['red', 'yellow', 'blue'], shape: ['circle', 'tri', 'square'], holes: [2, 4] };
const okItem = (it) => VALS.color.includes(it.color) && VALS.shape.includes(it.shape) && VALS.holes.includes(it.holes);
const counts = (items, c) => { const m = new Map(); for (const it of items) m.set(it[c], (m.get(it[c]) || 0) + 1); return m; };
const uniqueMax = (m) => { const v = [...m.values()].sort((a, b) => b - a); return v.length === 1 || v[0] > v[1]; };

test('그리기 순수 함수: 구멍이 모양 안·겹치지 않음·지름 8 이상', () => {
  for (const shape of VALS.shape) {
    for (const holes of VALS.holes) {
      const pts = Array.from(D.holePts(holes, shape));
      assert.equal(pts.length, holes, `${shape} 구멍 ${holes}`);
      for (const [x, y] of pts) assert.ok(D.inShape(shape, x, y, 4), `${shape}·${holes} 구멍이 모양 밖 ${x},${y}`);
      for (let i = 0; i < pts.length; i += 1) for (let j = i + 1; j < pts.length; j += 1) {
        assert.ok(Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]) >= 9, `${shape}·${holes} 구멍 겹침`);
      }
    }
  }
  assert.equal(Array.from(D.shapePts('tri')).length, 3);
  assert.equal(Array.from(D.shapePts('square')).length, 4);
  assert.equal(C.speakText('빨간 단추 2개, 3묶음'), '빨간 단추 두 개, 세 묶음');
  assert.equal(C.speakText('□에 알맞은 수는?'), '빈칸에 알맞은 수는?');
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
  assert.equal(C.CRITERION_POOL.clear.length, 5);
  assert.equal(C.CRITERION_POOL.feeling.length, 4);
  for (const t of [...C.CRITERION_POOL.clear, ...C.CRITERION_POOL.feeling]) assert.match(t, /것끼리$/, `기준 짜임 ${t}`);
});

test('문제 seed 300개: 단추·범위·기준·글 길이·읽는 글', () => {
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 30, `${tag} fact 길이 ${p.fact}`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
      assert.doesNotMatch(p.speak, /\d+\s*(개|묶음|마리)|□/, `${tag} 읽는 글 숫자·빈칸 ${p.speak}`);
      assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번/, `${tag} 숫자+번`);
      if (p.explain) {
        assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
        assert.doesNotMatch(p.explain, /\d\s*번/, `${tag} 해설 숫자+번`);
      }
      const all = [...(p.board || []), ...(p.baskets || []).flatMap((b) => Array.from(b.items)), ...(p.newItem ? [p.newItem] : [])];
      for (const it of all) assert.ok(okItem(it), `${tag} 단추 속성 ${JSON.stringify(it)}`);
      if (p.board) {
        const n = p.board.length;
        assert.ok(n >= 7 && n <= 9, `${tag} 단추판 ${n}`);
        for (const c of CRIT) assert.equal(counts(p.board, c).size, VALS[c].length, `${tag} ${c} 값 모두 1개 이상`);
      }
      const v = num(p.answerText);
      if (kind === 'sort-count' || kind === 'count-table') assert.ok(v >= 2 && v <= 6, `${tag} 세는 대상 ${v}`);
      if (kind === 'count-total') assert.ok(v <= 9, `${tag} 합 ${v}`);
      if (kind === 'result-diff') assert.ok(v >= 2 && v <= 4, `${tag} 차 ${v}`);
      if (kind === 'criterion-of') {
        const crit = { 색깔: 'color', 모양: 'shape', '구멍 수': 'holes' }[p.answerText];
        assert.ok(crit, `${tag} 정답 ${p.answerText}`);
        const bs = p.baskets.map((b) => Array.from(b.items));
        for (const b of bs) assert.ok(b.length >= 2, `${tag} 바구니 2개 이상`);
        for (const b of bs) assert.equal(new Set(b.map((it) => it[crit])).size, 1, `${tag} 바구니 안 기준 값 하나`);
        for (const c of CRIT.filter((x) => x !== crit)) {
          assert.ok(bs.some((b) => new Set(b.map((it) => it[c])).size >= 2), `${tag} ${c}: 한 바구니 안에 값 둘`);
          const shared = VALS[c].some((val) => bs.filter((b) => b.some((it) => it[c] === val)).length >= 2);
          assert.ok(shared, `${tag} ${c}: 같은 값이 두 바구니에`);
        }
      }
      if (kind === 'which-basket' || kind === 'result-most' || kind === 'result-diff') {
        assert.equal(p.baskets.length, 3, `${tag} 3바구니(색깔·모양만)`);
      }
      if (kind === 'result-most') {
        const ns = p.baskets.map((b) => Array.from(b.items).length);
        assert.equal(new Set(ns).size, 3, `${tag} 개수 모두 다름`);
      }
      if (kind === 'sort-count') assert.ok(v !== null, tag);
      if (p.order) assert.ok(p.order.includes(p.answerText), `${tag} 고정 순서 보기에 정답`);
    }
  }
});

test('오답 seed 300개: 2개·다름·1~10·찍기 틈', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    const ans = new Map();
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = C.wrongChoices(p, rng);
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      for (const w of wrongs) assert.ok(w.mistake, `${tag} 오개념 이름`);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      if (p.order) for (const t of all) assert.ok(p.order.includes(t), `${tag} 고정 보기 밖 ${t}`);
      ans.set(p.answerText, (ans.get(p.answerText) || 0) + 1);
      const vals = all.map(num);
      if (vals.every((x) => x !== null)) {
        for (const x of vals) assert.ok(x >= 1 && x <= 10, `${tag} 수 보기 범위 ${x}`);
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
      for (const w of wrongs) assert.ok(C.hintFor(w.mistake, p).length <= 20, `${tag} 힌트 ${w.mistake}`);
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
    if (kind === 'criterion-of' || kind === 'which-basket') assert.ok(ans.size >= 3, `${kind} 정답이 고르게 ${[...ans.keys()]}`);
  }
});

test('놀이: 바구니 나누기 판·내 기준 판', () => {
  {
    const f = Array.from(C.FREE_FALLBACK);
    for (const c of CRIT) assert.ok(uniqueMax(counts(f, c)) && counts(f, c).size === VALS[c].length, `손으로 정한 판 ${c}`);
  }
  for (let s = 1; s <= 300; s += 1) {
    for (const crit of CRIT) {
      const r = C.makeSortRound(seeded(s * 5 + crit.length), crit);
      const items = Array.from(r.items);
      assert.ok(items.length >= 6 && items.length <= 8, `나누기 판 ${items.length}`);
      for (const it of items) assert.ok(okItem(it));
      const keys = Array.from(r.values, (x) => x.key);
      assert.equal(keys.length, VALS[crit].length, `${crit} 바구니 수`);
      for (const k of keys) assert.ok(items.some((it) => C.keyOf(it, crit) === k), `${crit} 빈 바구니 ${k}`);
      assert.doesNotMatch(r.speak, EMOJI);
    }
    const f = Array.from(C.makeFreeSort(seeded(s * 9)).items);
    assert.ok(f.length >= 7 && f.length <= 8, `내 기준 판 ${f.length}`);
    for (const c of CRIT) {
      const m = counts(f, c);
      assert.equal(m.size, VALS[c].length, `내 기준 ${c} 값마다 1개 이상`);
      assert.ok(uniqueMax(m), `내 기준 ${c} 가장 많은 값 하나뿐`);
      assert.equal(C.mostOf(f, c).n, Math.max(...m.values()));
    }
    const shapeOf = (c) => [...counts(f, c).values()].sort((x, y) => y - x).join(',');
    assert.notEqual(shapeOf('color'), shapeOf('shape'), `내 기준: 색깔·모양 개수 모양이 달라야 seed ${s}`);
  }
});

test('한 판·빙고', () => {
  const slots = ['빨강', '노랑', '초록', '하늘', '땅', '물', '다리 없음', '다리 2개', '다리 4개'];
  for (let s = 1; s <= 200; s += 1) {
    for (const lab of [1, 3, 4]) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.deepEqual(Array.from(round, (p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
    }
    const b = C.makeBingo(seeded(s * 3));
    assert.equal(b.length, 9);
    assert.deepEqual(Array.from(b, (p) => p.answerText).sort(), [...slots].sort(), `빙고 슬롯 seed ${s}`);
    for (const p of b) {
      assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
      assert.doesNotMatch(p.speak, EMOJI, `빙고 읽는 글 ${p.speak}`);
      assert.match(p.call, /색|어디로|다리 수/, `빙고 부르기에 기준 ${p.call}`);
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 2-1·계단 칩', () => {
  const file = 'kids/subjects/math/classify.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'table_graph-draw', 'classify-draw', 'classify-core', 'classify-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'sort21');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_table_graph.css', '../../css/math_classify.css'], 'sort21');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'sort21');
  assert.match(html, /<body class="mx-theme-sort21 mx-grade2">/);
  assert.match(html, /href="table_graph\.html"/);
  assert.match(read('kids/subjects/math/table_graph.html'), /href="classify\.html"/, '2-2 화면에 아래 계단 칩');
  assert.equal(read('kids/subjects/math/math.html').split('href="classify.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}classify-core.js`, `${JS}classify-draw.js`, `${JS}classify-labs.js`, 'kids/css/math_classify.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}classify-labs.js`);
  assert.match(labs, /grade:\s*'2-1'/);
  assert.match(labs, /'5\. 분류하기'/);
  for (const f of [`${JS}classify-draw.js`, `${JS}classify-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('2-1 분류하기 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_2-1_5.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '2-1');
  assert.equal(data.unit, '5. 분류하기');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
    assert.doesNotMatch(it.explanation, /는 거예요/, `${it.title} 「는 거예요」`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
