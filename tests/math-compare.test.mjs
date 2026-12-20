// 1-1 비교하기 탐험관 시험 (docs/math_1-1_compare_spec.md): 계산 부품 CompareCore, 화면 파일, 퀴즈 자료. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(read(`${JS}compare-core.js`), sandbox, { filename: 'compare-core.js' });
const C = sandbox.window.CompareCore;

function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = {
  1: ['len-two', 'len-align', 'len-three'], 2: ['tall-two', 'high-two', 'high-three'], 3: ['wt-two', 'wt-trap', 'wt-three'],
  4: ['area-two', 'area-cells', 'area-three'], 5: ['cap-two', 'cap-level', 'cap-wide'], 6: ['word-what', 'word-opposite', 'word-fill']
};
// 질문 글이 묻는 쪽: 「더 긴」이면 큰 쪽, 「더 짧은」이면 작은 쪽
const ASK_MORE = /긴|큰|높은|무거운|넓은|많은/;
const ASK_LESS = /짧은|작은|낮은|가벼운|좁은|적은/;
const rankOf = (it) => [...C.WEIGHTS].find((x) => x.label === it.label).rank;

// 그림 값에서 크기를 다시 잰다
function sizes(p) {
  if (p.kind === 'wt-two' || p.kind === 'wt-trap') return [p.left, p.right].map((x) => [x.label, rankOf(x)]);
  if (p.kind === 'wt-three') {
    const m = new Map();
    for (const q of p.pairs) for (const x of [q.left, q.right]) m.set(x.label, rankOf(x));
    return [...m];
  }
  return [...p.items].map((it) => {
    if (p.kind.startsWith('area-') && p.kind !== 'area-cells') return [it.label, it.w * it.h];
    if (p.kind === 'area-cells') return [it.label, it.n];
    if (p.kind === 'cap-two') return [it.label, it.w * it.h];
    if (p.kind.startsWith('cap-')) return [it.label, it.w * it.h * it.fill];
    return [it.label, it.value];
  });
}

test('문제 seed 300개: 그림 값으로 다시 잰 답·차이·보기·글', () => {
  for (const kind of Object.values(KINDS).flat()) {
    const seen = {};
    const bump = (k) => { seen[k] = (seen[k] || 0) + 1; };
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const at = `${kind} seed ${s}`;
      assert.equal(p.kind, kind);
      const w = [...C.wrongChoices(p, rng)];
      const texts = [p.answerText, ...w.map((x) => x.text)];
      assert.equal(new Set(texts).size, texts.length, `${at} 보기 겹침 ${texts}`);
      for (const x of w) assert.ok(C.HINTS[x.mistake] && C.HINTS[x.mistake].length <= 20, `${at} 힌트 ${x.mistake}`);
      assert.ok(p.question.length <= 30, `${at} 질문 길이 ${p.question}`);
      assert.doesNotMatch(p.question + p.speak + p.explain, EMOJI, at);
      assert.doesNotMatch(p.question + p.speak + p.explain, /undefined|NaN|cm|kg/, at);
      assert.match(p.explain, /요\.?$/, `${at} 해설 끝 ${p.explain}`);
      if (p.order) assert.deepEqual([...p.order].sort(), [...texts].sort(), `${at} 고정 순서 = 보기`);

      if (kind.startsWith('word-')) {
        assert.equal(w.length, 2, at);
        continue;
      }
      const sz = sizes(p);
      const three = /three|level/.test(kind);
      assert.equal(sz.length, three ? 3 : 2, at);
      assert.equal(w.length, sz.length - 1, `${at} 오답 수`);
      assert.deepEqual([...texts].sort(), sz.map((x) => x[0]).sort(), `${at} 보기 = 그림 이름`);
      const more = p.ask === 'more';
      assert.equal(ASK_MORE.test(p.question), more, `${at} 질문 ${p.question}`);
      assert.equal(ASK_LESS.test(p.question), !more, `${at} 질문 ${p.question}`);
      assert.match(p.question, three ? /가장/ : /더/, `${at} 둘은 더, 셋은 가장`);
      const sorted = [...sz].sort((a, b) => b[1] - a[1]);
      assert.equal(p.answerText, (more ? sorted[0] : sorted[sorted.length - 1])[0], `${at} 답`);
      if (!kind.startsWith('wt-')) {
        for (let i = 1; i < sorted.length; i += 1) assert.ok(sorted[i][1] <= sorted[i - 1][1] * 0.82 + 1e-9, `${at} 눈으로 갈리는 차이 ${sorted}`);
      }
      bump(p.ask);
      if (!three) bump(`pos${sz.findIndex((x) => x[0] === p.answerText)}`);

      if (kind === 'len-align') {
        const ends = [...p.items].map((it, i) => it.value + p.offsets[i]);
        const longer = p.items[0].value > p.items[1].value ? 0 : 1;
        const trap = ends[1 - longer] > ends[longer];
        assert.equal(Boolean(p.trap), trap, `${at} 눈속임 표시`);
        assert.ok(Math.max(...ends) <= 140 && p.offsets[0] !== p.offsets[1], `${at} 눈금 ${ends}`);
        bump(trap ? 'trap' : 'plain');
      }
      if (kind === 'wt-two' || kind === 'wt-trap') {
        assert.equal(p.tilt, rankOf(p.left) > rankOf(p.right) ? 'left' : 'right', `${at} 기울기`);
        assert.ok(Math.abs(rankOf(p.left) - rankOf(p.right)) >= 2, at);
      }
      if (kind === 'wt-trap') assert.ok([p.left.label, p.right.label].includes('풍선'), at);
      if (kind === 'wt-three') for (const q of p.pairs) assert.equal(q.tilt, rankOf(q.left) > rankOf(q.right) ? 'left' : 'right', at);
      if (kind === 'area-two' || kind === 'area-three') {
        const by = [...p.items].sort((a, b) => b.w * b.h - a.w * a.h);
        for (let i = 1; i < by.length; i += 1) assert.ok(by[i].w < by[i - 1].w && by[i].h < by[i - 1].h, `${at} 겹치면 쏙 들어감`);
      }
      if (kind === 'area-cells') for (const it of p.items) assert.ok(it.n >= 4 && it.n <= 9);
      if (kind === 'cap-two') for (const it of p.items) assert.equal(it.fill, 0, `${at} 빈 그릇`);
      if (kind === 'cap-level') assert.ok(new Set([...p.items].map((i) => `${i.w},${i.h}`)).size === 1, `${at} 같은 컵`);
      if (kind === 'cap-wide') assert.ok(p.items[0].fill === p.items[1].fill && p.items[0].h === p.items[1].h, `${at} 물 높이 같음`);
    }
    for (const [k, v] of Object.entries(seen)) assert.ok(v >= 90 && v <= 210, `${kind} 반반 ${k} ${v}/300`);
  }
});

test('낱말 자료: 반대말 짝·문장·빙고 부르기', () => {
  const pairs = new Map();
  for (const w of C.WORDS) { const [a, b] = Array.isArray(w) ? w : Object.values(w); pairs.set(a, b); pairs.set(b, a); }
  for (const [a, b] of [['길다', '짧다'], ['무겁다', '가볍다'], ['넓다', '좁다'], ['높다', '낮다'], ['많다', '적다'], ['크다', '작다']]) assert.equal(pairs.get(a), b);
  for (let s = 1; s <= 200; s += 1) {
    const p = C.makeProblem('word-opposite', seeded(s));
    assert.equal(p.answerText, pairs.get(p.word));
    for (const x of C.wrongChoices(p, seeded(s + 7))) assert.notEqual(x.text, p.word, '물어본 말이 보기에 없음');
    const b = [...C.makeBingo(seeded(s))];
    assert.deepEqual(b.map((q) => q.answerText).sort(), ['가볍다', '길다', '낮다', '넓다', '높다', '무겁다', '적다', '좁다', '짧다'].sort());
    for (const q of b) {
      assert.ok(q.call.length <= 25 && !q.call.includes(q.answerText), q.call);
      const m = /^'(.+)'의 반대말/.exec(q.call);
      if (m) assert.equal(q.answerText, pairs.get(m[1]), q.call);
    }
  }
  for (const lab of Object.keys(KINDS)) assert.deepEqual([...C.makeRound(Number(lab), seeded(3))].map((p) => p.kind), KINDS[lab]);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·대문 카드 두 곳·계단 칩·퀴즈 1-1', () => {
  const file = 'kids/subjects/math/compare.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'compare-draw', 'compare-core', 'compare-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'cmp11');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_compare.css'], 'cmp11');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'cmp11');
  assert.match(html, /<body class="mx-theme-cmp11 mx-grade1">/);
  assert.match(html, /href="length_cm\.html"/);
  assert.match(read('kids/subjects/math/length_cm.html'), /href="compare\.html"/, '2-1 길이 재기에 아래 계단');
  assert.equal(read('kids/subjects/math/math.html').split('href="compare.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of ['compare-core', 'compare-draw', 'compare-labs'].map((x) => `${JS}${x}.js`).concat('kids/css/math_compare.css', file)) assert.ok(lineCount(f) < 800, f);
  const labs = read(`${JS}compare-labs.js`);
  assert.match(labs, /grade:\s*['"]1-1['"]/);
  assert.match(labs, /['"]4\. 비교하기['"]/);
  // 2026-12-13: 빈 칸 바탕이 칠한 칸까지 덮어 넓이 문제를 풀 수 없던 일 — 흰 바탕은 빈 칸에만
  assert.match(read('kids/css/math_compare.css'), /\.cp-cell:not\(\.is-filled\) \{ fill:/);
  assert.doesNotMatch(read('kids/css/math_compare.css'), /\.cp-cell \{[^}]*fill:/);
  for (const f of ['compare-draw', 'compare-labs']) assert.doesNotMatch(read(`${JS}${f}.js`), /speechSynthesis|innerHTML|#[0-9a-fA-F]{3,6}\b|rgba?\(/, f);
});

test('1-1 비교하기 퀴즈 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_1-1_4.json'));
  assert.deepEqual([data.subject, data.grade, data.unit, data.items.length], ['수학', '1-1', '4. 비교하기', 12]);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이 ${it.question.length}`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI);
    assert.match(it.explanation, /(이에요|예요)\.$/, it.title);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
