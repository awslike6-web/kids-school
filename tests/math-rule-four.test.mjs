// 4-1 규칙 찾기 탐험관 시험 (docs/math_4-1_rule_spec.md): 계산 부품 RuleFourCore, 그리기 순수 함수 RuleFourDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}rule_four-core.js`, `${JS}rule_four-draw.js`]);
const C = W.RuleFourCore;
const D = W.RuleFourDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const num = (t) => { const m = /^(\d+)(개|씩 커져요|씩 작아져요)?$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
// 계산식 글 「a ○ b = c」가 계산으로 맞는지
function eqTrue(t) {
  const m = /^(\d+) ([+−×÷]) (\d+) = (\d+)$/.exec(String(t).trim());
  if (!m) return null;
  const a = +m[1]; const b = +m[3]; const c = +m[4];
  return { '+': a + b, '−': a - b, '×': a * b, '÷': a / b }[m[2]] === c;
}

test('순수 함수: 도형 개수·칸 좌표·코어와 그리기 같은 값', () => {
  const fams = ['ell', 'tee', 'plus', 'square', 'stair'];
  const expect = { ell: [1, 3, 5, 7, 9], tee: [1, 4, 7, 10, 13], plus: [1, 5, 9, 13, 17], square: [1, 4, 9, 16, 25], stair: [1, 3, 6, 10, 15] };
  for (const f of fams) {
    for (let n = 1; n <= 5; n += 1) {
      assert.equal(D.figCount(f, n), expect[f][n - 1], `${f} ${n}`);
      assert.equal(D.figCells(f, n).length, expect[f][n - 1], `${f} 칸 ${n}`);
      const keys = D.figCells(f, n).map((c) => c.join(','));
      assert.equal(new Set(keys).size, keys.length, `${f} 칸 겹침 ${n}`);
      assert.equal(C.FIG_FAMILIES[f](n), expect[f][n - 1], `코어 ${f} ${n}`);
    }
  }
  assert.equal(C.speakText('37 × □ = 555에서 □는?'), '37 곱하기 빈칸은 555에서 빈칸은?');
  assert.doesNotMatch(C.speakText('35 + 47 = 40 + □'), /[+=□]/);
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
});

test('수 배열 seed 300개: 다섯 자리 이하·걸음 다름·빈칸·칩', () => {
  for (let s = 1; s <= 300; s += 1) {
    const g = C.makeGrid(seeded(s * 11));
    const tag = `seed ${s}`;
    assert.notEqual(g.stepR, g.stepC, `${tag} 가로·세로 걸음 다름`);
    for (let r = 0; r < g.rows; r += 1) {
      for (let c = 0; c < g.cols; c += 1) {
        const v = g.cells[r][c];
        assert.ok(v >= 1 && v <= 99999, `${tag} 값 ${v}`);
        if (c > 0) assert.equal(v - g.cells[r][c - 1], g.stepC, `${tag} 가로 걸음`);
        if (r > 0) assert.equal(v - g.cells[r - 1][c], g.stepR, `${tag} 세로 걸음`);
      }
    }
    const p = C.makeProblem('grid-fill', seeded(s * 13));
    assert.equal(p.blanks.length, 3, `${tag} 빈칸 셋`);
    assert.equal(new Set(p.blanks.map((b) => b[0])).size, 3, `${tag} 빈칸 서로 다른 줄`);
    assert.equal(new Set(p.blanks.map((b) => b[1])).size, 3, `${tag} 빈칸 서로 다른 칸`);
    assert.equal(p.chips.length, 5, `${tag} 칩 다섯`);
    assert.equal(new Set(p.chips).size, 5, `${tag} 칩 다름`);
    for (const [r, c] of p.blanks) assert.ok(p.chips.includes(p.grid.cells[r][c]), `${tag} 정답 칩`);
  }
});

test('문제 seed 300개: 정답·글 길이·읽는 글·오답 다름·찍기 틈·계산식 꼴', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 25, `${tag} fact 길이 ${p.fact}`);
      assert.doesNotMatch(p.speak, /[×÷+−=□★↘↙→↓]/, `${tag} 읽는 글 ${p.speak}`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
      assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번/, `${tag} 숫자+번`);
      if (p.eq) for (const line of p.eq.lines) assert.ok(line.length <= 25, `${tag} 계산식 줄 길이 ${line}`);
      if (p.explain) {
        assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
        assert.doesNotMatch(p.explain, /\d\s*번/, `${tag} 해설 숫자+번`);
      }
      if (p.mode !== 'pick') continue;
      const wrongs = C.wrongChoices(p, rng);
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      if (all.some((t) => eqTrue(t) !== null)) {
        for (const t of all) assert.equal(eqTrue(t), true, `${tag} 보기 식은 모두 계산이 맞음 ${t}`);
        const lefts = all.map((t) => t.split(' = ')[0]);
        assert.equal(new Set(lefts).size, 3, `${tag} 왼쪽 식이 서로 다름 ${all}`);
        continue;
      }
      const vals = all.map(num);
      if (vals.every((v) => v !== null)) {
        assert.equal(new Set(vals).size, 3, `${tag} 같은 값 ${all}`);
        assert.ok(vals.every((v) => v >= 1), `${tag} 값 ≥ 1`);
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('달력 seed 300개: 칠한 칸이 1~말일·같은 주·대각선 짝', () => {
  for (const kind of ['cal-three', 'cal-cross']) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 19 + kind.length));
      const { firstDay, days, mark } = p.cal;
      const tag = `${kind} seed ${s}`;
      for (const d of mark) assert.ok(d >= 1 && d <= days, `${tag} 날짜 ${d}/${days}`);
      const col = (d) => (firstDay + d - 1) % 7;
      const row = (d) => Math.floor((firstDay + d - 1) / 7);
      const m = [...mark].sort((a, b) => a - b);
      if (kind === 'cal-cross') {
        assert.deepEqual(m, [m[0], m[0] + 1, m[0] + 7, m[0] + 8], `${tag} 2 × 2`);
        assert.equal(row(m[0]), row(m[0] + 1), `${tag} 같은 주`);
      } else {
        assert.equal(m.length, 3, tag);
        const step = m[1] - m[0];
        assert.ok([1, 7, 8].includes(step) && m[2] - m[1] === step, `${tag} 세 칸 ${m}`);
        if (step === 1) assert.equal(row(m[0]), row(m[2]), `${tag} 가로 같은 주`);
        if (step === 8) assert.ok(col(m[2]) === col(m[0]) + 2, `${tag} 대각선`);
        assert.equal(Number(p.answerText), m[1] * 3, `${tag} 가운데 × 3`);
      }
    }
  }
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 5; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.equal(round.length, 3, `관 ${lab}`);
      const keys = round.map((p) => `${p.fact}|${p.question}|${p.eq ? p.eq.lines.join() : ''}`);
      assert.equal(new Set(keys).size, 3, `관 ${lab} 한 판 겹침 ${keys}`);
      if (lab === 2) assert.equal(new Set(round.map((p) => p.fig.family)).size, 1, '2관 같은 모양');
      if (lab === 4) {
        assert.equal(new Set(round.map((p) => p.family)).size, 3, '4관 다른 가족');
        assert.equal(round.filter((p) => p.kind === 'div-next').length, 1, '4관 나눗셈 하나');
      }
      if (lab === 2) {
        const qs = round.map((p) => p.question);
        assert.equal(new Set(qs).size, 3, `2관 같은 질문 ${qs}`);
      }
    }
    const b = C.makeBingo(seeded(s * 3));
    assert.equal(b.length, 9);
    assert.equal(new Set(b.map((p) => p.answerText)).size, 9, `빙고 답 9개 다름 seed ${s}`);
    for (const p of b) assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 4-1', () => {
  const file = 'kids/subjects/math/rule_four.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'time_clock-draw', 'rule_four-draw', 'rule_four-core', 'rule_four-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'rule41');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_time_clock.css', '../../css/math_rule_four.css'], 'rule41');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'rule41');
  assert.match(html, /<body class="mx-theme-rule41">/);
  assert.match(html, /href="rule_find\.html"/);
  assert.match(html, /href="big_numbers\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="rule_four.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}rule_four-core.js`, `${JS}rule_four-draw.js`, `${JS}rule_four-labs.js`, 'kids/css/math_rule_four.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}rule_four-labs.js`);
  assert.match(labs, /grade:\s*'4-1'/);
  assert.match(labs, /'6\. 규칙 찾기'/);
  for (const f of [`${JS}rule_four-draw.js`, `${JS}rule_four-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('4-1 규칙 찾기 퀴즈 자료 12제: 3지선다·단원 원문·번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_4-1_6.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '4-1');
  assert.equal(data.unit, '6. 규칙 찾기');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 60, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
