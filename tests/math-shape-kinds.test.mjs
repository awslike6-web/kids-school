// 2-1 여러 가지 도형 탐험관 시험 (docs/math_2-1_shapes_spec.md): 계산 부품 ShapeKindsCore, 그리기 순수 함수 ShapeKindsDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}shape_kinds-core.js`, `${JS}shape_kinds-draw.js`]);
const C = W.ShapeKindsCore;
const D = W.ShapeKindsDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const num = (t) => { const m = /^(\d+)개$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
const NAMES = { 3: '삼각형', 4: '사각형', 5: '오각형', 6: '육각형' };
// 다각형 넓이(신발끈) — 칠교 조각 넓이 합 확인
const area = (pts) => Math.abs(pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

test('순수 함수: 꼭짓점 수·볼록·칠교 조각', () => {
  assert.equal(D.polyCount([[0, 0], [10, 0], [5, 8]]), 3);
  assert.equal(D.isConvex([[0, 0], [10, 0], [10, 10], [0, 10]]), true);
  assert.equal(D.isConvex([[0, 0], [10, 0], [5, 3], [10, 10], [0, 10]]), false);
  const T = D.TANGRAM;
  assert.equal(T.length, 7, '칠교 조각 7');
  assert.equal(T.filter((p) => p.kind === 'tri').length, 5, '삼각형 조각 5');
  assert.equal(T.filter((p) => p.kind !== 'tri').length, 2, '사각형 조각 2');
  const total = T.reduce((s, p) => s + area(p.pts), 0);
  assert.ok(Math.abs(total - 200 * 200) < 1, `칠교 넓이 합 ${total}`);
  for (const p of T) assert.equal(p.pts.length, p.kind === 'tri' ? 3 : 4, `조각 꼭짓점 ${p.id}`);
  assert.equal(C.speakText('🔺 꼭짓점 3개'), '꼭짓점 세 개');
  assert.equal(C.speakText('꼭짓점은 0개예요'), '꼭짓점은 영 개예요');
  assert.equal(C.speakText('1층에 3개, 2층에 1개'), '일 층에 세 개, 이 층에 한 개');
  assert.ok(D.minGap([[0, 0], [120, 0], [60, 100]], 1) >= 100, 'minGap');
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
});

test('문제 seed 300개: 도형·찾기 판·쌓기나무·글 길이·읽는 글', () => {
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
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
      if (p.shape && p.shape.kind === 'poly') {
        const n = p.shape.pts.length;
        assert.ok(n >= 3 && n <= 6, `${tag} 꼭짓점 ${n}`);
        assert.ok(D.isConvex(p.shape.pts), `${tag} 볼록`);
        for (const [x, y] of p.shape.pts) assert.ok(x >= 0 && x <= 120 && y >= 0 && y <= 120, `${tag} 판 안`);
        if (kind === 'name-pick') assert.equal(p.answerText, NAMES[n], `${tag} 이름`);
        if (p.mode === 'tap') assert.ok(D.minGap(p.shape.pts, 260 / 120) >= 52, `${tag} 꼭짓점 간격`);
        if (kind === 'count-side' || kind === 'tap-vertex') assert.equal(p.mode === 'tap' ? p.after.answerText : p.answerText, `${n}개`, `${tag} 수`);
      }
      if (p.mode === 'find') {
        const items = p.board.items;
        assert.equal(items.length, 6, `${tag} 칸 6`);
        const t = items.filter((it) => it.isTarget).length;
        assert.ok(t >= 2 && t <= 3, `${tag} 정답 ${t}`);
        assert.ok(items.some((it) => !it.isTarget && it.trap), `${tag} 함정`);
      }
      if (p.cubes) {
        const cells = p.cubes.cells;
        assert.ok(cells.length >= 3 && cells.length <= 8, `${tag} 쌓기나무 ${cells.length}`);
        const key = (c) => `${c.x},${c.y},${c.z}`;
        const set = new Set(cells.map(key));
        assert.equal(set.size, cells.length, `${tag} 겹침`);
        for (const c of cells) {
          if (c.z > 0) assert.ok(set.has(`${c.x},${c.y},${c.z - 1}`), `${tag} 공중에 뜸`);
          // 보이는 면(위·앞·오른쪽) 하나 이상
          const vis = !set.has(`${c.x},${c.y},${c.z + 1}`) || !set.has(`${c.x},${c.y - 1},${c.z}`) || !set.has(`${c.x + 1},${c.y},${c.z}`);
          assert.ok(vis, `${tag} 가려진 쌓기나무 ${c.x},${c.y},${c.z}`);
          if (c.y >= 1) assert.ok(!set.has(`${c.x},${c.y - 1},0`), `${tag} 뒤 줄 앞이 막힘 ${c.x},${c.y},${c.z}`);
        }
        if (kind === 'cube-count' || kind === 'cube-describe') assert.ok(cells.some((c) => c.z >= 1), `${tag} 2층 이상`);
        if (kind === 'cube-count') assert.equal(num(p.answerText), cells.length, `${tag} 개수`);
      }
    }
  }
});

test('오답 seed 300개: 2개·다름·찍기 틈', () => {
  for (const kind of KINDS) {
    const pos = { small: 0, mid: 0, big: 0 };
    let n = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      if (p.mode === 'find' || p.mode === 'riddle') continue;
      const ans = p.mode === 'tap' ? p.after.answerText : p.answerText;
      const wrongs = C.wrongChoices(p, rng).map((w) => w.text);
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [ans, ...wrongs];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      const vals = all.map(num);
      if (vals.every((v) => v !== null)) {
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
    }
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('스무고개: 칩 둘씩으로 네 번 안에 하나', () => {
  for (let s = 1; s <= 300; s += 1) {
    const rng = seeded(s * 7);
    const g = C.makeRiddle(rng);
    assert.equal(g.cards.length, 5, `카드 5 seed ${s}`);
    assert.equal(new Set(g.cards.map((c) => c.kind)).size, 5, '다섯 종류');
    let remaining = g.cards.slice();
    let asked = 0;
    while (remaining.length > 1 && asked < 6) {
      const chips = C.riddleChips(remaining, rng);
      assert.ok(chips.length >= 1 && chips.length <= 2, `칩 수 ${chips.length}`);
      // 아이가 가장 잘 가르는 칩을 누른다고 보고, 비밀 카드 대답으로 남은 후보를 줄임
      let best = chips[0]; let bestSize = Infinity;
      for (const c of chips) {
        const yes = remaining.filter((card) => C.riddleAnswer(card, c));
        const keep = Math.max(yes.length, remaining.length - yes.length);
        if (keep < bestSize) { bestSize = keep; best = c; }
      }
      const ansSecret = C.riddleAnswer(g.secret, best);
      remaining = remaining.filter((card) => C.riddleAnswer(card, best) === ansSecret);
      asked += 1;
    }
    assert.ok(remaining.length === 1, `네 번 안에 하나 seed ${s} (${asked})`);
    assert.ok(asked <= 4, `질문 ${asked}`);
  }
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 4; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.equal(round.length, 3, `관 ${lab}`);
      const keys = round.map((p) => `${p.fact}|${p.question}|${JSON.stringify(p.shape || p.cubes || p.tangram || '')}`);
      assert.equal(new Set(keys).size, 3, `관 ${lab} 한 판 겹침`);
    }
    const b = C.makeBingo(seeded(s * 3));
    assert.equal(b.length, 9);
    assert.deepEqual(Array.from(b, (p) => num(p.answerText)).sort((x, y) => x - y), [0, 2, 3, 4, 5, 6, 7, 8, 10], `빙고 슬롯 seed ${s}`);
    for (const p of b) assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 2-1', () => {
  const file = 'kids/subjects/math/shape_kinds.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'shape_kinds-draw', 'shape_kinds-core', 'shape_kinds-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'shape21');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_shape_kinds.css'], 'shape21');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'shape21');
  assert.match(html, /<body class="mx-theme-shape21 mx-grade2">/);
  assert.match(html, /href="shapes\.html"/);
  assert.match(html, /href="planar_shapes\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="shape_kinds.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}shape_kinds-core.js`, `${JS}shape_kinds-draw.js`, `${JS}shape_kinds-labs.js`, 'kids/css/math_shape_kinds.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}shape_kinds-labs.js`);
  assert.match(labs, /grade:\s*'2-1'/);
  assert.match(labs, /'2\. 여러 가지 도형'/);
  for (const f of [`${JS}shape_kinds-draw.js`, `${JS}shape_kinds-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('2-1 여러 가지 도형 퀴즈 자료 12제: 3지선다·단원 원문·번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_2-1_2.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '2-1');
  assert.equal(data.unit, '2. 여러 가지 도형');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
