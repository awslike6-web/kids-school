// 1-1 9까지의 수 탐험관 시험 (docs/math_1-1_number9_spec.md): 계산 부품 NineCore, 화면 파일, 퀴즈 자료. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const sandbox = { window: {} };
vm.createContext(sandbox);
vm.runInContext(read(`${JS}number9-core.js`), sandbox, { filename: 'number9-core.js' });
const C = sandbox.window.NineCore;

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
const ORDERS = ['첫째', '둘째', '셋째', '넷째', '다섯째', '여섯째', '일곱째', '여덟째', '아홉째'];
const COUNTS = ['한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
const NATIVE = ['하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const SINO = ['일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const KINDS = {
  1: ['count-picture', 'put-count', 'count-mixed'], 2: ['read-native', 'read-sino', 'listen-number'],
  3: ['which-order', 'pick-order', 'order-or-count'], 4: ['fill-strip', 'one-more', 'one-less'],
  5: ['eat-cookies', 'zero-plate', 'zero-step'], 6: ['compare-picture', 'compare-number', 'compare-three']
};
const int = (n, lo, hi) => Number.isInteger(n) && n >= lo && n <= hi;

test('읽는 말·관 차례·힌트 길이', () => {
  for (let n = 1; n <= 9; n += 1) {
    assert.equal(C.readNative(n), NATIVE[n - 1]);
    assert.equal(C.readSino(n), SINO[n - 1]);
    assert.equal(C.countWord(n), COUNTS[n - 1]);
    assert.equal(C.orderWord(n), ORDERS[n - 1]);
  }
  assert.equal(C.readSino(0), '영');
  assert.equal(C.speakText('딸기를 6개 담아요'), '딸기를 여섯 개 담아요');
  assert.equal(C.speakText('0개인 접시는?'), '영 개인 접시는?');
  for (const lab of Object.keys(KINDS)) assert.deepEqual([...C.LAB_KINDS[lab]], KINDS[lab], `관 ${lab}`);
  for (const [k, h] of Object.entries(C.HINTS)) assert.ok(h.length <= 20, `힌트 길이 ${k} ${h}`);
});

// 문제 자료에서 답을 다시 계산한다 (계산 부품의 answerText를 믿지 않음)
function solve(p) {
  switch (p.kind) {
    case 'count-picture': case 'put-count': return String(p.n);
    case 'count-mixed': return String([...p.items].filter((it) => (it.fruit || it).name === p.fruit.name).length);
    case 'read-native': return NATIVE[p.n - 1];
    case 'read-sino': return SINO[p.n - 1];
    case 'listen-number': return String((p.way === 'native' ? NATIVE : SINO).indexOf(p.reading) + 1);
    case 'which-order': return ORDERS[p.side === 'left' ? p.index : p.animals.length - 1 - p.index];
    case 'pick-order': return p.animals[p.side === 'left' ? p.k - 1 : p.animals.length - p.k].name;
    case 'order-or-count': return p.mode === 'count' ? `왼쪽부터 ${COUNTS[p.k - 1]} 개` : `왼쪽에서 ${ORDERS[p.k - 1]}`;
    case 'fill-strip': return String(p.blankIndex === 0 ? p.strip[1] - 1 : p.strip[p.blankIndex - 1] + 1);
    case 'one-more': return String(p.start + 1);
    case 'one-less': return String(p.start - 1);
    case 'eat-cookies': return String(p.count - p.eat);
    case 'zero-plate': return [...p.plates].find((x) => x.n === 0).label;
    case 'zero-step': return p.start === 1 ? '0' : '1';
    case 'compare-picture': return (p.a > p.b) === (p.ask === 'more') ? '토끼' : '당근';
    case 'compare-number': return String(p.ask === 'big' ? Math.max(p.a, p.b) : Math.min(p.a, p.b));
    case 'compare-three': return String(p.ask === 'big' ? Math.max(...p.nums) : Math.min(...p.nums));
    default: throw new Error(p.kind);
  }
}

test('문제 seed 300개: 답 다시 계산·범위·보기 겹침·글·읽는 글', () => {
  for (const kind of Object.values(KINDS).flat()) {
    const seen = {};
    const bump = (k) => { seen[k] = (seen[k] || 0) + 1; };
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const at = `${kind} seed ${s}`;
      assert.equal(p.kind, kind);
      assert.equal(p.answerText, solve(p), `${at} 답`);
      const w = [...C.wrongChoices(p, rng)];
      const want = ['put-count', 'pick-order'].includes(kind) ? 0 : ['compare-picture', 'compare-number'].includes(kind) ? 1 : 2;
      assert.equal(w.length, want, `${at} 오답 수`);
      const texts = [p.answerText, ...w.map((x) => x.text)];
      assert.equal(new Set(texts).size, texts.length, `${at} 보기 겹침 ${texts}`);
      for (const x of w) {
        assert.ok(C.HINTS[x.mistake], `${at} 힌트 없는 오개념 ${x.mistake}`);
        if (/^\d+$/.test(x.text)) {
          const lo = kind === 'fill-strip' || kind.startsWith('one-') || kind.startsWith('compare') ? 1 : 0;
          assert.ok(int(Number(x.text), lo, 9), `${at} 오답 범위 ${x.text}`);
        }
      }
      if (p.order) assert.deepEqual([...p.order].sort(), [...texts].sort(), `${at} 고정 순서 = 보기`);
      assert.ok(p.question.length <= 25, `${at} 질문 길이 ${p.question}`);
      assert.doesNotMatch(p.question + p.speak + p.explain, EMOJI, `${at} 이모지`);
      assert.doesNotMatch(p.speak, /\d(개|마리|명)/, `${at} 읽는 글 ${p.speak}`);
      assert.match(p.explain, /요\.?$/, `${at} 해설 끝 ${p.explain}`);
      assert.doesNotMatch(p.question + p.explain + p.speak, /[<>=]|undefined|NaN/, `${at} 글 ${p.question} / ${p.explain}`);
      if (w.length === 2 && texts.every((t) => /^\d+$/.test(t))) bump(`slot${[...texts].sort((a, b) => a - b).indexOf(p.answerText)}`);

      if (kind === 'count-picture') assert.ok(int(p.n, 3, 9));
      if (kind === 'put-count') assert.ok(int(p.n, 3, 7));
      if (kind === 'count-mixed') { assert.ok(int(p.n, 2, 5) && int(p.m, 2, 5) && p.n !== p.m && p.items.length <= 9); }
      if (kind.startsWith('read-')) assert.ok(!p.speak.includes(p.answerText) && !/\d/.test(p.speak), `${at} 읽는 글에 답 ${p.speak}`);
      if (kind === 'listen-number') { assert.equal(p.speak, p.reading); bump(p.way); }
      if (kind === 'which-order' || kind === 'pick-order') {
        assert.equal(p.animals.length, 6);
        assert.equal(new Set([...p.animals].map((x) => x.emoji)).size, 6);
        assert.ok(p.question.includes(p.side === 'left' ? '왼쪽' : '오른쪽'), p.question);
        bump(p.side);
      }
      if (kind === 'order-or-count') bump(p.mode);
      if (kind === 'fill-strip') {
        assert.equal(p.strip.length, 5);
        for (let i = 1; i < 5; i += 1) assert.equal(p.strip[i], p.strip[i - 1] + 1);
        assert.ok(p.strip[0] >= 1 && p.strip[4] <= 9 && int(p.blankIndex, 0, 4));
      }
      if (kind === 'eat-cookies') { assert.ok(int(p.count, 3, 5) && p.eat >= 1 && p.count - p.eat <= 2 && p.eat <= p.count); bump(p.eat === p.count ? 'all' : 'some'); }
      if (kind === 'zero-plate') assert.equal([...p.plates].filter((x) => x.n === 0).length, 1);
      if (kind === 'compare-picture') { assert.ok(int(p.a, 1, 7) && int(p.b, 1, 7) && Math.abs(p.a - p.b) >= 1 && Math.abs(p.a - p.b) <= 4); bump(p.ask); }
      if (kind === 'compare-number' || kind === 'compare-three') bump(p.ask);
      if (kind === 'compare-three') assert.equal(new Set(p.nums).size, 3);
    }
    for (const [k, v] of Object.entries(seen)) {
      if (/^slot/.test(k)) { if (!/compare-three|zero-step|eat/.test(kind)) assert.ok(v < 270, `${kind} 정답 자리 쏠림 ${k} ${v}/300`); }
      else assert.ok(v >= 90 && v <= 210, `${kind} 반반 ${k} ${v}/300`);
    }
  }
});

test('한 판·빙고: 답 1~9 하나씩, 부르기 4종', () => {
  const kinds = new Set();
  for (let s = 1; s <= 300; s += 1) {
    for (const lab of Object.keys(KINDS)) assert.deepEqual([...C.makeRound(Number(lab), seeded(s))].map((p) => p.kind), KINDS[lab]);
    const b = [...C.makeBingo(seeded(s))];
    assert.deepEqual(b.map((p) => p.answerText).sort(), ['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    for (const p of b) {
      kinds.add(p.kind);
      assert.ok(!p.call.replace('1만큼', '').includes(p.answerText), `부르기에 답 ${p.call}`);
      const m = /^(\d)보다 1만큼 더 (큰|작은) 수/.exec(p.call);
      const got = m ? Number(m[1]) + (m[2] === '큰' ? 1 : -1) : (NATIVE.indexOf(p.call) + 1 || SINO.indexOf(p.call) + 1);
      assert.equal(String(got), p.answerText, p.call);
    }
  }
  assert.deepEqual([...kinds].sort(), ['call-less', 'call-more', 'call-native', 'call-sino']);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·대문 카드 두 곳·계단 칩·퀴즈 1-1', () => {
  const file = 'kids/subjects/math/number9.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'number9-core', 'number9-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'n9');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_number9.css'], 'n9');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'n9');
  assert.match(html, /<body class="mx-theme-n9 mx-grade1">/);
  assert.match(html, /href="number50\.html"/);
  assert.match(read('kids/subjects/math/number50.html'), /href="number9\.html"/, '50까지의 수에 아래 계단');
  assert.equal(read('kids/subjects/math/math.html').split('href="number9.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}number9-core.js`, `${JS}number9-labs.js`, 'kids/css/math_number9.css', file]) assert.ok(lineCount(f) < 800, f);
  const labs = read(`${JS}number9-labs.js`);
  assert.match(labs, /grade:\s*['"]1-1['"]/);
  assert.match(labs, /['"]1\. 9까지의 수['"]/);
  assert.doesNotMatch(labs, /speechSynthesis|innerHTML|#[0-9a-fA-F]{3,6}\b|rgba?\(/);
});

test('1-1 9까지의 수 퀴즈 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_1-1_1.json'));
  assert.deepEqual([data.subject, data.grade, data.unit, data.items.length], ['수학', '1-1', '1. 9까지의 수', 12]);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이 ${it.question.length}`);
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, it.title);
    assert.doesNotMatch(JSON.stringify(it), EMOJI);
    assert.match(it.explanation, /(이에요|예요)\.$/, it.title);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
