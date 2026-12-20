// 2-1 곱셈 탐험관 시험 (docs/math_2-1_mul_spec.md): 계산 부품 MulGroupCore, 그리기 순수 함수 MulGroupDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}mul_group-core.js`, `${JS}mul_group-draw.js`]);
const C = W.MulGroupCore;
const D = W.MulGroupDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
// '12개'·'4묶음'·'4배'·'12' → 수, 아니면 null
const num = (t) => { const m = /^(\d+)(개|묶음|배)?$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
// 식 보기 '3 × 4 = 12'·'3 + 4 = 7'이 계산이 맞는지
const eqOk = (t) => {
  const m = /^(\d+) ([×+]) (\d+) = (\d+)$/.exec(t);
  if (!m) return null;
  const a = Number(m[1]); const b = Number(m[3]);
  return (m[2] === '×' ? a * b : a + b) === Number(m[4]);
};

test('순수 함수·소리', () => {
  assert.equal(D.hopMax(3, 4), 15);
  assert.equal(D.hopMax(2, 3), 10);
  assert.equal(D.hopMax(5, 6), 30);
  for (const [per, hops] of [[2, 3], [3, 4], [4, 6], [5, 6]]) {
    const max = D.hopMax(per, hops);
    assert.equal(max % 5, 0);
    assert.ok(max >= per * hops);
    assert.ok(D.hopX(0, max) >= 20 && D.hopX(max, max) <= 280, `수직선 여백 ${max}`);
  }
  for (const base of [2, 3, 4]) for (const times of [2, 3]) {
    if (base * times > 12) continue;
    assert.ok(D.cellSize(base, times) * base * times <= 280, `막대 폭 ${base}×${times}`);
    assert.ok(D.cellSize(base, times) >= 20, '막대 칸 20 이상');
  }
  assert.deepEqual(Array.from(D.skipSeq(3, 4)), [3, 6, 9, 12]);
  assert.equal(C.speakText('3 × 4 = 12'), '3 곱하기 4는 12');
  assert.equal(C.speakText('3 × 3 = 9'), '3 곱하기 3은 9');
  assert.equal(C.speakText('3씩 4묶음은 3의 4배예요'), '삼씩 네 묶음은 3의 사배예요');
  assert.equal(C.speakText('2 + 2 + 2'), '2 더하기 2 더하기 2');
  assert.equal(C.fmtMul(3, 4), '3 × 4 = 12');
  assert.equal(C.fmtAdd(3, 3), '3 + 3 + 3');
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
});

test('문제 seed 300개: 범위·정답·글 길이·읽는 글', () => {
  let sameAB = 0;
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 30, `${tag} fact 길이 ${p.fact}`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
      assert.doesNotMatch(p.speak, /[×=]|\d+\s*(개|묶음|봉지|씩|배)/, `${tag} 읽는 글 ${p.speak}`);
      if (p.explain) assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
      assert.doesNotMatch(p.explain || '', /\d번(은|이|을|에)/, `${tag} 보기 번호 뜻`);
      if (p.a !== undefined && p.b !== undefined && kind !== 'skip-next') { // 다음 수는 시작 per × 1~3에서 3~4개 뒤라 b가 7까지
        assert.ok(p.a >= 2 && p.a <= 5 && p.b >= 2 && p.b <= 6, `${tag} 수 범위 ${p.a}×${p.b}`);
        assert.ok(p.a * p.b <= 30, `${tag} 곱 ${p.a * p.b}`);
        assert.ok(!(p.a === 2 && p.b === 2), `${tag} 2 × 2`);
      }
      if (p.groups) assert.ok(p.groups.per >= 2, `${tag} 묶음 그림 per`);
      const v = num(p.answerText);
      if (kind === 'times-value') assert.ok(v <= 20, `${tag} 그림 없는 문제 곱 ${v}`);
      if (kind === 'count-play' || kind === 'group-total') assert.equal(v, p.a * p.b, `${tag} 정답`);
      if (kind === 'skip-hop') assert.equal(v, p.hop.per * p.hop.hops, `${tag} 정답`);
      if (kind === 'times-read') assert.ok(p.bars.base * p.bars.times <= 12, `${tag} 모형 수`);
      if (kind === 'times-of') { if (p.a === p.b) sameAB += 1; assert.doesNotMatch(p.question, new RegExp(`${p.b}묶음`), `${tag} 질문에 묶음 수`); }
      if (kind === 'add-to-mul') {
        assert.doesNotMatch(p.fact, /=/, `${tag} fact에 합`);
        const n = p.fact.split('+').length;
        assert.ok(n >= 3 && n <= 5, `${tag} 더하는 수 개수 ${n}`);
        assert.notEqual(Number(p.fact.split('+')[0]), n, `${tag} 더하는 수 = 개수`);
      }
      if (kind === 'mul-read') assert.doesNotMatch(p.speak, /곱하기|더하기/, `${tag} 질문이 식을 읽음`);
      if (p.column) assert.ok(true);
    }
  }
  assert.ok(sameAB > 0, 'times-of: a = b 문제도 나옴');
});

test('오답 seed 300개: 2개·다름·범위·식이 맞음·찍기 틈', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = C.wrongChoices(p, rng);
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      for (const w of wrongs) assert.ok(w.mistake, `${tag} 오개념 이름`);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      for (const t of all) { const ok = eqOk(t); if (ok !== null) assert.ok(ok, `${tag} 계산이 틀린 식 보기 ${t}`); }
      if (kind === 'same-total') {
        const tot = (t) => { const m = /^(\d+)씩 (\d+)묶음$/.exec(t); return m ? Number(m[1]) * Number(m[2]) : null; };
        assert.equal(tot(p.answerText), p.a * p.b, `${tag} 정답 전체`);
        for (const w of wrongs) assert.notEqual(tot(w.text), p.a * p.b, `${tag} 오답 전체가 같음 ${w.text}`);
      }
      const vals = all.map(num);
      if (vals.every((x) => x !== null)) {
        for (const x of vals) assert.ok(x >= 1 && x <= 30, `${tag} 수 보기 범위 ${x}`);
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
      for (const w of wrongs) assert.ok(C.hintFor(w.mistake, p).length <= 20, `${tag} 힌트 ${w.mistake}`);
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('사탕 봉지: 한 판 같은 per·이어서·안내', () => {
  for (let s = 1; s <= 200; s += 1) {
    const rng = seeded(s * 5);
    const first = C.makeBagOrder(rng, 0);
    assert.ok(first.per >= 2 && first.per <= 5);
    assert.ok(first.bags >= 2 && first.bags <= 4, `첫 손님 ${first.bags}`);
    let cur = first.bags;
    for (let k = 0; k < 2; k += 1) {
      const o = C.makeBagOrder(rng, cur, first.per);
      assert.equal(o.per, first.per, '한 판 같은 per');
      assert.ok(o.bags >= 2 && o.bags <= 6 && o.per * o.bags <= 30, `봉지 ${o.bags}`);
      assert.ok(Math.abs(o.bags - cur) >= 1 && Math.abs(o.bags - cur) <= 3, `이어서 ${cur} → ${o.bags}`);
      assert.doesNotMatch(o.speak, EMOJI);
      cur = o.bags;
    }
  }
  assert.equal(C.bagFeedback(5, 4).text, '4봉지보다 1봉지 많아요');
  assert.equal(C.bagFeedback(2, 4).text, '4봉지보다 2봉지 적어요');
  assert.equal(C.bagFeedback(4, 4).ok, true);
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 4; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.deepEqual(Array.from(round, (p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
    }
    const b = C.makeBingo(seeded(s * 3));
    assert.equal(b.length, 9);
    const ans = Array.from(b, (p) => num(p.answerText));
    assert.equal(new Set(ans).size, 9, `빙고 답 겹침 seed ${s}`);
    for (const p of b) {
      const v = num(p.answerText);
      assert.ok(v >= 6 && v <= 20, `빙고 답 ${v}`);
      assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
      assert.doesNotMatch(p.speak, /[×=+]|\d+\s*(개|묶음|씩|배|번)/, `빙고 읽는 글 ${p.speak}`);
      const plus = p.call.split('+').length - 1;
      if (plus) assert.ok(plus >= 2 && plus <= 3, `더하는 수 3~4개 ${p.call}`);
    }
    const kinds = Array.from(b, (p) => p.kind);
    for (const k of new Set(kinds)) assert.ok(kinds.filter((x) => x === k).length <= 4, `빙고 틀 쏠림 ${kinds}`);
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 2-1', () => {
  const file = 'kids/subjects/math/mul_group.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'fraction_group-draw', 'mul_group-draw', 'mul_group-core', 'mul_group-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'mul21');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_fraction_group.css', '../../css/math_mul_group.css'], 'mul21');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'mul21');
  assert.match(html, /<body class="mx-theme-mul21 mx-grade2">/);
  assert.match(html, /href="gugudan\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="mul_group.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}mul_group-core.js`, `${JS}mul_group-draw.js`, `${JS}mul_group-labs.js`, 'kids/css/math_mul_group.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}mul_group-labs.js`);
  assert.match(labs, /grade:\s*'2-1'/);
  assert.match(labs, /'6\. 곱셈'/);
  for (const f of [`${JS}mul_group-draw.js`, `${JS}mul_group-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('2-1 곱셈 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_2-1_6.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '2-1');
  assert.equal(data.unit, '6. 곱셈');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    for (const c of it.choices) { const ok = eqOk(c); if (ok !== null) assert.ok(ok, `${it.title} 틀린 식 보기 ${c}`); }
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
    assert.doesNotMatch(it.explanation, /는 거예요/, `${it.title} 「는 거예요」`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
