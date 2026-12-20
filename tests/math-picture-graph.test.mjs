// 3-2 그림그래프 탐험관 시험 (docs/math_3-2_picgraph_spec.md): 계산 부품 PicGraphCore, 그리기 순수 함수 PicGraphDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}picture_graph-core.js`, `${JS}picture_graph-draw.js`]);
const C = W.PicGraphCore;
const D = W.PicGraphDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const num = (t) => { const m = /^(\d+)\s*(명|개|상자|마리|그루)$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
const NO_POS = new Set(['pg-most', 'pg-decide', 'pg-why', 'pg-draw-pick']);

test('표기·순수 함수: split·valueOf·judge·코어와 그리기 같은 값', () => {
  assert.deepEqual(Array.from(D.split(34, [10, 1])), [3, 4]);
  assert.deepEqual(Array.from(D.split(340, [100, 10])), [3, 4]);
  assert.deepEqual(Array.from(C.split(26, [10, 1])), [2, 6]);
  for (const v of [11, 19, 23, 40, 46]) assert.deepEqual(Array.from(C.split(v, [10, 1])), Array.from(D.split(v, [10, 1])), `split ${v}`);
  assert.equal(D.valueOf([3, 4], [10, 1]), 34);
  assert.equal(D.judge([3, 4], 34, [10, 1]), 'ok');
  assert.equal(D.judge([2, 4], 34, [10, 1]), 'big-under');
  assert.equal(D.judge([4, 4], 34, [10, 1]), 'big-over');
  assert.equal(D.judge([3, 2], 34, [10, 1]), 'small-under');
  assert.equal(D.judge([3, 6], 34, [10, 1]), 'small-over');
  assert.equal(D.judge([2, 14], 34, [10, 1]), 'small-ten');
  assert.equal(D.judge([1, 10], 20, [10, 1]), 'small-ten', '값이 같아도 작은 그림 10개면 small-ten');
  assert.equal(C.speakText("🧒 해님 마을은 34명"), "해님 마을은 서른네 명");
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
});

test('자료 seed 300개: 항목 4·값 모두 다름·가장 큰/작은 하나·한 행 그림 10개 이하', () => {
  for (const units of [[10, 1], [100, 10]]) {
    for (let s = 1; s <= 300; s += 1) {
      const d = C.makeData(seeded(s * 11 + units[0]), { units });
      const vals = d.rows.map((r) => r.value);
      const tag = `${units} seed ${s}`;
      assert.equal(d.rows.length, 4, tag);
      assert.equal(new Set(vals).size, 4, `${tag} 값 다름 ${vals}`);
      const mx = Math.max(...vals); const mn = Math.min(...vals);
      assert.equal(vals.filter((v) => v === mx).length, 1, tag);
      assert.equal(vals.filter((v) => v === mn).length, 1, tag);
      assert.equal(new Set(d.rows.map((r) => r.name)).size, 4, `${tag} 이름 다름`);
      let zeroSmall = 0;
      for (const v of vals) {
        const [n, m] = C.split(v, units);
        assert.ok(n >= 1 && m >= 0 && m <= 6 && n + m <= 10, `${tag} 그림 수 ${v}`);
        assert.equal(v % units[1], 0, `${tag} 단위 ${v}`);
        if (m === 0) zeroSmall += 1;
      }
      assert.ok(zeroSmall <= 1, `${tag} 작은 그림 0인 행 하나까지`);
      const sum = vals.reduce((a, b) => a + b, 0);
      assert.ok(units[0] === 100 ? sum < 1000 : sum <= 200, `${tag} 합계 상한 ${sum}`);
    }
  }
});

test('문제 seed 300개: 정답·글 길이·읽는 글·오답 값 다름·찍기 틈', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    let iconTrap = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 25, `${tag} fact 길이 ${p.fact}`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
      assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번/, `${tag} 숫자+번`);
      if (p.explain) {
        assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
        assert.doesNotMatch(p.explain, /\d\s*번/, `${tag} 해설 숫자+번`);
      }
      if (p.mode === 'draw') {
        assert.ok(p.target >= 0 && p.target < p.graph.rows.length, `${tag} 빈 행`);
        continue;
      }
      if (kind === 'pg-most') {
        const rows = p.graph.rows;
        const units = p.graph.units;
        const icons = rows.map((r) => C.split(r.value, units).reduce((a, b) => a + b, 0));
        const least = /적은/.test(p.question);
        const byIcons = rows[icons.indexOf(least ? Math.min(...icons) : Math.max(...icons))].name;
        if (byIcons !== p.answerText) iconTrap += 1;
      }
      const wrongs = C.wrongChoices(p, rng).map((w) => w.text);
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      const vals = all.map(num);
      if (vals.every((v) => v !== null)) {
        assert.equal(new Set(vals).size, 3, `${tag} 같은 값 ${all}`);
        assert.ok(vals.every((v) => v >= 1), `${tag} 값 ≥ 1`);
        if (!NO_POS.has(kind)) {
          const sorted = [...vals].sort((a, b) => a - b);
          const i = sorted.indexOf(vals[0]);
          pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
          n += 1;
        }
      }
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
    if (kind === 'pg-most') assert.ok(iconTrap >= 100, `pg-most 그림 수로 세면 틀리는 자료 ${iconTrap}/300`);
  }
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 5; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.equal(round.length, 3, `관 ${lab}`);
      const keys = round.map((p) => `${p.fact}|${p.question}`);
      assert.equal(new Set(keys).size, 3, `관 ${lab} 한 판 겹침 ${keys}`);
      if (lab === 2) {
        const names = round.map((p) => p.graph.rows.map((r) => `${r.name}${r.value}`).join());
        assert.equal(new Set(names).size, 1, '2관 세 문제가 같은 자료');
      }
      for (const p of round) {
        if (/pg-(total|missing|compare-sum)/.test(p.kind)) assert.deepEqual(Array.from(p.graph.units), [10, 1], `${p.kind} 10·1 짝만`);
        if (p.table) assert.ok(p.table.noTotal, `${p.kind} 표 합계 칸 없음`);
      }
    }
    const b = C.makeBingo(seeded(s * 3));
    assert.equal(b.problems.length, 9);
    assert.equal(new Set(b.problems.map((p) => p.answerText)).size, 9, `빙고 답 9개 다름 seed ${s}`);
    for (const p of b.problems) assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-2', () => {
  const file = 'kids/subjects/math/picture_graph.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'table_graph-draw', 'picture_graph-draw', 'picture_graph-core', 'picture_graph-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'pgraph32');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_table_graph.css', '../../css/math_picture_graph.css'], 'pgraph32');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'pgraph32');
  assert.match(html, /<body class="mx-theme-pgraph32">/);
  assert.match(html, /href="table_graph\.html"/);
  assert.match(html, /href="bar_line\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="picture_graph.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}picture_graph-core.js`, `${JS}picture_graph-draw.js`, `${JS}picture_graph-labs.js`, 'kids/css/math_picture_graph.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}picture_graph-labs.js`);
  assert.match(labs, /grade:\s*'3-2'/);
  assert.match(labs, /'6\. 그림그래프'/);
  for (const f of [`${JS}picture_graph-draw.js`, `${JS}picture_graph-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('3-2 그림그래프 퀴즈 자료 12제: 3지선다·단원 원문·번호 표현 없음·같은 값 보기 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-2_6.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-2');
  assert.equal(data.unit, '6. 그림그래프');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    const vals = it.choices.map(num).filter((v) => v !== null);
    assert.equal(new Set(vals).size, vals.length, `${it.title} 같은 값 보기`);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 60, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
