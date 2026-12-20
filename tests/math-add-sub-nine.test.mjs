// 1-1 덧셈과 뺄셈 탐험관 시험 (docs/math_1-1_addsub_spec.md): 계산 부품 AddSubNineCore, 화면 파일, 퀴즈 자료. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const sandbox = { window: {} };
vm.createContext(sandbox);
for (const f of ['number9-core.js', 'add_sub_nine-core.js']) vm.runInContext(read(JS + f), sandbox, { filename: f });
const C = sandbox.window.AddSubNineCore;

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
  1: ['gather-basket', 'gather-tree', 'gather-pair'], 2: ['split-pocket', 'split-tree', 'split-pair'],
  3: ['add-join', 'add-eq', 'add-calc'], 4: ['sub-take', 'sub-eq', 'sub-compare'],
  5: ['zero-add', 'zero-sub', 'zero-pick'], 6: ['story-op', 'story-eq', 'story-solve']
};
const EQ_KINDS = ['add-eq', 'sub-eq', 'zero-pick', 'story-eq'];
const PAIR_KINDS = ['gather-pair', 'split-pair'];
const digits = (t) => (String(t).match(/\d+/g) || []).map(Number);
const calc = (t) => { const m = /^(\d) ([+−]) (\d)/.exec(t); return m[2] === '+' ? +m[1] + +m[3] : +m[1] - +m[3]; };

// 보이는 글과 그림 자료에서 답을 다시 구한다 (answerText·n을 믿지 않음)
function solve(p) {
  switch (p.kind) {
    case 'gather-basket': case 'gather-tree': case 'add-join': return String(p.a + p.b);
    case 'split-pocket': case 'split-tree': return String(p.n - p.a);
    case 'add-calc': case 'zero-add': case 'zero-sub': return String(calc(p.question));
    case 'sub-take': return String(p.n - p.b);
    case 'sub-compare': return String(p.a - p.b);
    case 'add-eq': return `${p.a} + ${p.b} = ${p.a + p.b}`;
    case 'sub-eq': return `${p.n} − ${p.b} = ${p.n - p.b}`;
    case 'zero-pick': return `${p.n} − ${p.n}`;
    case 'story-op': return ['join', 'combine'].includes(p.type) ? '더하기' : '빼기';
    case 'story-eq': { const [x, y] = digits(p.story); return `${x} ${['join', 'combine'].includes(p.type) ? '+' : '−'} ${y}`; }
    case 'story-solve': { const [x, y] = digits(p.story); return String(['join', 'combine'].includes(p.type) ? x + y : x - y); }
    default: return p.answerText;
  }
}

test('관 차례·힌트 길이·읽는 글', () => {
  for (const lab of Object.keys(KINDS)) assert.deepEqual([...C.LAB_KINDS[lab]], KINDS[lab], `관 ${lab}`);
  for (const [k, h] of Object.entries(C.HINTS)) assert.ok(h.length <= 20, `힌트 길이 ${k} ${h}`);
  assert.equal(C.speakText('3 + 2 = □'), '3 더하기 2는 얼마예요?');
  assert.equal(C.speakText('4 + 3 = □'), '4 더하기 3은 얼마예요?');
  assert.equal(C.speakText('3 + 2 = 5'), '3 더하기 2는 5');
  assert.equal(C.speakText('5 − 2'), '5 빼기 2');
  assert.equal(C.speakText('자동차 3대와 꽃 2송이, 새 4마리'), '자동차 세 대와 꽃 두 송이, 새 네 마리');
});

test('문제 seed 300개: 답 다시 계산·범위·보기 겹침·정답 자리·글·읽는 글', () => {
  for (const [lab, kinds] of Object.entries(KINDS)) for (const kind of kinds) {
    const seen = {};
    const bump = (k) => { seen[k] = (seen[k] || 0) + 1; };
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 37 + kind.length);
      const p = C.makeProblem(kind, rng);
      const at = `${kind} seed ${s}`;
      assert.equal(p.kind, kind);
      assert.equal(p.answerText, solve(p), `${at} 답`);
      const w = [...C.wrongChoices(p, rng)];
      assert.equal(w.length, kind === 'story-op' ? 1 : 2, `${at} 오답 수`);
      const texts = [p.answerText, ...w.map((x) => x.text)];
      assert.equal(new Set(texts).size, texts.length, `${at} 보기 겹침 ${texts}`);
      for (const x of w) assert.ok(C.HINTS[x.mistake], `${at} 힌트 없는 오개념 ${x.mistake}`);
      if (p.order) assert.deepEqual([...p.order].sort(), [...texts].sort(), `${at} 고정 순서 = 보기`);

      const shown = [p.question, p.intro || '', p.story || '', p.explain, ...texts];
      for (const t of shown) for (const n of digits(t)) assert.ok(n >= 0 && n <= 9, `${at} 10 이상 ${t}`);
      if (lab !== '5') for (const n of digits([p.question, p.intro, p.story, p.answerText].join(' '))) assert.ok(n >= 1, `${at} 5관 밖의 0`);
      if (EQ_KINDS.includes(kind)) for (const t of texts) {
        const v = calc(t);
        assert.ok(v >= 0 && v <= 9, `${at} 식 범위 ${t}`);
        if (t.includes('=')) assert.equal(v, Number(t.split('= ')[1]), `${at} 틀린 식 ${t}`);
        if (lab !== '5') assert.ok(digits(t).every((n) => n >= 1), `${at} 5관 밖의 0 ${t}`);
      }
      if (kind === 'add-eq') assert.ok(!texts.includes(`${p.b} + ${p.a} = ${p.n}`), `${at} 순서만 바꾼 식`);
      if (kind === 'story-eq' && p.op === '+') assert.ok(!texts.includes(`${p.b} + ${p.a}`), `${at} 순서만 바꾼 식`);
      if (kind === 'zero-pick') assert.equal(texts.filter((t) => calc(t) === 0).length, 1, `${at} 답이 0인 식 하나`);
      if (PAIR_KINDS.includes(kind)) {
        for (const t of texts) {
          const [x, y] = digits(t);
          assert.ok(x >= 1 && y >= 1 && x + y <= 9, `${at} ${t}`);
          assert.equal(x + y === p.n, t === p.answerText, `${at} 맞는 짝은 하나 ${t}`);
        }
        for (const x of w) assert.equal(x.mistake, digits(x.text)[0] + digits(x.text)[1] < p.n ? 'pair-less' : 'pair-more', at);
      }

      assert.ok(p.question.length <= 25, `${at} 질문 길이 ${p.question}`);
      assert.ok((p.story || '').length <= 70, `${at} 이야기 길이 ${p.story}`);
      assert.doesNotMatch(shown.join(' '), /undefined|NaN/, at);
      assert.doesNotMatch([p.question, p.speak, p.explain, p.story || ''].join(' '), EMOJI, `${at} 이모지`);
      for (const t of [p.speak, p.introSpeak || '']) assert.doesNotMatch(t, /[+−=□]|\d\s*(개|마리|명|대|송이)/, `${at} 읽는 글 ${t}`);
      assert.match(p.explain, /(예요|이에요)\.$/, `${at} 해설 끝 ${p.explain}`);
      if (lab <= '2') assert.doesNotMatch(p.question + p.explain + w.map((x) => C.HINTS[x.mistake]).join(), /더하|빼/, `${at} 아직 안 배운 말`);

      if (kind === 'split-pocket' || kind === 'add-join' || kind === 'sub-take') {
        const taps = kind === 'split-pocket' ? p.a : p.b;
        assert.ok(taps >= 1 && taps <= 4, `${at} 누르는 수 ${taps}`);
        assert.ok(digits(p.intro).includes(taps), `${at} 안내에 누르는 수 ${p.intro}`);
      }
      for (const x of w) if (/^\d$/.test(x.text)) {
        if (x.mistake === 'whole-again') assert.ok([p.n, p.a].includes(Number(x.text)), `${at} 전체 힌트`);

      }
      if (kind === 'sub-compare') assert.ok(p.a <= 7 && p.a > p.b);
      if (p.type) {
        bump(`type-${p.type}`);
        assert.equal(p.pics.length, ['combine', 'compare'].includes(p.type) ? 2 : 1, `${at} 그림 줄`);
        assert.equal(p.pics[0].n, p.a);
      }
      if (kind === 'zero-add') bump(p.a === 0 ? 'half-앞' : 'half-뒤');
      if (kind === 'zero-sub') bump(p.b === 0 ? 'half-0' : 'half-모두');
      if (texts.length === 3 && texts.every((t) => /^\d$/.test(t))) bump(`slot${[...texts].sort().indexOf(p.answerText)}`);
    }
    for (const [k, v] of Object.entries(seen)) {
      if (k.startsWith('slot')) assert.ok(v <= 240, `${kind} 정답 자리 쏠림 ${k} ${v}/300`);
      if (k.startsWith('half')) assert.ok(v >= 100 && v <= 200, `${kind} 반반 ${k} ${v}/300`);
      if (k.startsWith('type')) assert.ok(v >= 45 && v <= 105, `${kind} 이야기 종류 ${k} ${v}/300`);
    }
  }
});

test('한 판·빙고: 답 1~9 하나씩, 부르기 4종, 부르는 말에 답 없음', () => {
  const kinds = new Set();
  for (let s = 1; s <= 300; s += 1) {
    for (const lab of Object.keys(KINDS)) assert.deepEqual([...C.makeRound(Number(lab), seeded(s))].map((p) => p.kind), KINDS[lab]);
    const b = [...C.makeBingo(seeded(s))];
    assert.deepEqual(b.map((p) => p.answerText).sort(), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    const here = new Set(b.map((p) => p.kind));
    assert.equal(here.size, 4, `seed ${s} 부르기 4종`);
    for (const p of b) {
      kinds.add(p.kind);
      const [x, y] = digits(p.call);
      assert.ok(![x, y].includes(Number(p.answerText)), `부르기에 답 ${p.call}`);
      assert.ok(x >= 1 && x <= 9 && y >= 1 && y <= 9, p.call);
      const got = ['call-add', 'call-gather'].includes(p.kind) ? x + y : x - y;
      assert.equal(String(got), p.answerText, p.call);
      assert.doesNotMatch(p.speak, /[+−=□]/, p.speak);
    }
  }
  assert.deepEqual([...kinds].sort(), ['call-add', 'call-gather', 'call-split', 'call-sub']);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·대문 카드 두 곳·계단 칩·퀴즈 1-1', () => {
  const file = 'kids/subjects/math/add_sub_nine.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'number9-core', 'add_sub_nine-core', 'add_sub_nine-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'as9');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_add_sub_nine.css'], 'as9');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'as9');
  assert.match(html, /<body class="mx-theme-as9 mx-grade1">/);
  assert.match(html, /href="number9\.html"/);
  assert.match(html, /href="addition_concept\.html"/);
  for (const f of ['number9.html', 'addition_concept.html']) assert.match(read(`kids/subjects/math/${f}`), /href="add_sub_nine\.html"/, f);
  assert.equal(read('kids/subjects/math/math.html').split('href="add_sub_nine.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}add_sub_nine-core.js`, `${JS}add_sub_nine-labs.js`, 'kids/css/math_add_sub_nine.css', file]) assert.ok(lineCount(read(f)) < 800, f);
  const labs = read(`${JS}add_sub_nine-labs.js`);
  assert.match(labs, /grade:\s*['"]1-1['"]/);
  assert.match(labs, /['"]3\. 덧셈과 뺄셈['"]/);
  assert.doesNotMatch(labs, /speechSynthesis|innerHTML|#[0-9a-fA-F]{3,6}\b|rgba?\(/);
  const css = read('kids/css/math_add_sub_nine.css');
  for (const c of new Set(labs.match(/as9-[a-z-]+/g))) assert.ok(css.includes(`.${c}`), `CSS 없는 클래스 ${c}`);
});

test('1-1 덧셈과 뺄셈 퀴즈 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_1-1_3.json'));
  assert.deepEqual([data.subject, data.grade, data.unit, data.items.length], ['수학', '1-1', '3. 덧셈과 뺄셈', 12]);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이 ${it.question.length}`);
    for (const n of digits([it.question, ...it.choices, it.explanation].join(' '))) assert.ok(n <= 9, `${it.title} 10 이상`);
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, it.title);
    assert.doesNotMatch(JSON.stringify(it), EMOJI);
    assert.match(it.explanation, /(이에요|예요)\.$/, it.title);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
