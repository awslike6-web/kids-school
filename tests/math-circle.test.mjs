// 3-2 원 탐험관 시험 (docs/math_3-2_circle_spec.md): 계산 부품 CircleCore(그림 자료 기하 검사), 그리기 순수 함수 CircleDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}circle-core.js`, `${JS}circle-draw.js`]);
const C = W.CircleCore;
const D = W.CircleDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const NUM = ['center-same', 'r-to-d', 'd-to-r', 'compass-pick', 'chain-row', 'chain-center'];
const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const cm = (t) => Number(String(t).replace(/cm$/, ''));
// 각도 차(0~180)
const angDiff = (a, b) => { const d = Math.abs(((a - b) % 360 + 360) % 360); return d > 180 ? 360 - d : d; };
function endpoint(fig, ref) {
  return typeof ref === 'number' ? fig.points[ref] : fig.points.find((pt) => pt.name === ref);
}
// 선분 종류 판정
function segKind(fig, seg) {
  const a = endpoint(fig, seg.from); const b = endpoint(fig, seg.to);
  const at = [a.at, b.at].sort().join('-');
  if (at === 'center-circle') return 'radius';
  if (at === 'center-inside') return 'inner';
  if (at === 'circle-circle') {
    const d = angDiff(a.angle, b.angle);
    if (d === 180) return 'diameter';
    if (d >= 60 && d <= 145) return 'chord';
    return `bad-chord-${d}`;
  }
  return `bad-${at}`;
}

test('표기: 자모 이름·speakText·힌트·순수 그리기 함수', () => {
  assert.equal([...'ㄱㄴㄷㄹㅁㅂㅇ'].map((j) => C.jamoName(j)).join(','), '기역,니은,디귿,리을,미음,비읍,이응');
  assert.equal(C.speakText('선분 ㅇㄱ은 몇 cm일까요?'), '선분 이응 기역은 몇 센티미터일까요?');
  assert.equal(C.speakText('반지름이 4cm인 원을 그려요'), '반지름이 4센티미터인 원을 그려요');
  for (const k of Object.keys(C.HINTS)) assert.ok(C.HINTS[k].length <= 20, `힌트 길이 ${k}`);
  assert.equal(C.chainLength(3, 2, 'row'), 12);
  assert.equal(C.chainLength(3, 2, 'centers'), 8);
  assert.equal(D.chainLength(4, 3, 'row'), 24);
  const p = D.pointXY(90, 1);
  assert.ok(Math.abs(p.x - 150) < 0.5 && Math.abs(p.y - 30) < 0.5, `pointXY ${JSON.stringify(p)}`);
  assert.equal(D.snapCm(60, 10), 2);
  assert.equal(D.snapCm(-20, 10), 0);
  assert.equal(D.snapCm(9999, 10), 10);
  for (const n of [3, 4, 5]) {
    const lay = D.chainLayout(n, 3, 'row');
    assert.ok(lay.x1 >= 0 && lay.x2 <= 300 && lay.width <= 300, `chainLayout ${n}`);
  }
});

test('그림 자료 seed 300개: 선분 종류·점 거리·각도·정답이 그림과 맞음', () => {
  for (const kind of ['center-find', 'center-same', 'name-radius', 'name-diameter', 'longest', 'r-to-d', 'd-to-r']) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 7 + kind.length));
      const tag = `${kind} seed ${s}`;
      const fig = p.figure;
      assert.ok(fig && Array.isArray(fig.points), tag);
      for (const pt of fig.points) {
        if (pt.at === 'inside') assert.ok(pt.dist >= 0.35 && pt.dist <= 0.65, `${tag} 안쪽 점 거리 ${pt.dist}`);
      }
      const onCircle = fig.points.filter((pt) => pt.at === 'circle');
      for (let i = 0; i < onCircle.length; i += 1) {
        for (let j = i + 1; j < onCircle.length; j += 1) {
          assert.ok(angDiff(onCircle[i].angle, onCircle[j].angle) >= 40, `${tag} 원 위 점 각도 ${onCircle[i].angle}·${onCircle[j].angle}`);
        }
      }
      if (kind === 'center-find') {
        assert.ok(!fig.points.some((pt) => pt.name === 'ㅇ'), `${tag} ㅇ 없음`);
        const center = fig.points.find((pt) => pt.at === 'center');
        assert.equal(p.answerText, center.name, tag);
        assert.equal(fig.points.filter((pt) => pt.at === 'inside').length, 2, tag);
      }
      if (['name-radius', 'name-diameter', 'longest'].includes(kind)) {
        const kinds = {};
        for (const seg of fig.segments) kinds[seg.badge] = segKind(fig, seg);
        for (const v of Object.values(kinds)) assert.doesNotMatch(v, /^bad/, `${tag} 선분 ${JSON.stringify(kinds)}`);
        const want = kind === 'name-radius' ? 'radius' : 'diameter';
        assert.equal(kinds[p.answerText], want, `${tag} 정답 배지 ${JSON.stringify(kinds)}`);
        assert.equal(Object.values(kinds).filter((v) => v === want).length, 1, `${tag} 정답 선분 하나`);
        assert.deepEqual(new Set(fig.segments.map((sg) => sg.badge)), new Set(['가', '나', '다']), tag);
        for (const pt of fig.points) assert.equal(pt.name, '', `${tag} 2관은 점 이름 없음`);
        if (kind === 'name-radius') {
          const touchCenter = fig.segments.filter((sg) => [endpoint(fig, sg.from), endpoint(fig, sg.to)].some((e) => e.at === 'center')).length;
          assert.ok(touchCenter >= 2, `${tag} 중심에 닿는 선분 둘 이상`);
        }
        if (kind === 'longest') assert.deepEqual(Object.values(kinds).sort(), ['chord', 'chord', 'diameter'], tag);
      }
      if (kind === 'r-to-d') { const r = fig.segments[0].label; assert.equal(cm(p.answerText), cm(r) * 2, tag); }
      if (kind === 'd-to-r') { const d = fig.segments.find((sg) => sg.label).label; assert.equal(cm(p.answerText) * 2, cm(d), tag); assert.equal(cm(d) % 2, 0, tag); }
      if (kind === 'center-same') { const l = fig.segments.find((sg) => sg.label).label; assert.equal(p.answerText, l, tag); }
    }
  }
});

test('종류별 값 seed 300개: compare·compass·chain·pattern', () => {
  let bigAnswerIsD = 0; let compareN = 0;
  const rules = {};
  for (let s = 1; s <= 300; s += 1) {
    const cp = C.makeProblem('compare', seeded(s * 3));
    compareN += 1;
    const size = (it) => (it.kind === 'r' ? it.len * 2 : it.len);
    const sizes = cp.items.map(size);
    assert.equal(new Set(sizes).size, 3, `compare 크기 다름 ${JSON.stringify(cp.items)}`);
    const pick = cp.ask === 'big' ? Math.max(...sizes) : Math.min(...sizes);
    const right = cp.items.find((it) => size(it) === pick);
    assert.equal(cp.answerText, right.name, `compare 정답 ${JSON.stringify(cp)}`);
    const lens = cp.items.map((it) => it.len);
    const numPick = cp.ask === 'big' ? Math.max(...lens) : Math.min(...lens);
    assert.notEqual(cp.items.find((it) => it.len === numPick).name, cp.answerText, `숫자만 견주면 틀려야 ${JSON.stringify(cp.items)} ${cp.ask}`);
    if (cp.ask === 'big' && right.kind === 'd') bigAnswerIsD += 1;
    assert.ok(cp.fact.length <= 30, `compare fact ${cp.fact}`);

    for (const kind of ['compass-r', 'compass-d']) {
      const p = C.makeProblem(kind, seeded(s * 5 + kind.length));
      assert.ok(p.max === 10 && p.target >= 1 && p.target <= p.max, `${kind} ${JSON.stringify(p)}`);
      if (kind === 'compass-d') { assert.ok([4, 6, 8, 10].includes(p.len), kind); assert.equal(p.target * 2, p.len); }
      else { assert.ok(p.target >= 2 && p.target <= 8, kind); }
      assert.equal(p.answerText, `${p.target}cm`);
    }
    for (const kind of ['chain-row', 'chain-center']) {
      const p = C.makeProblem(kind, seeded(s * 11 + kind.length));
      assert.ok(p.n >= 3 && p.n <= 5 && p.r >= 1 && p.r <= 6, `${kind} ${p.n} ${p.r}`);
      assert.equal(p.chainMode, kind === 'chain-row' ? 'row' : 'centers');
      assert.equal(cm(p.answerText), C.chainLength(p.n, p.r, p.chainMode), kind);
    }
    const pt = C.makeProblem('pattern', seeded(s * 13));
    rules[pt.rule] = (rules[pt.rule] || 0) + 1;
    assert.equal(pt.list.length, 3);
    for (const c of pt.list) assert.ok(c.cx - c.r >= 0 && c.cx + c.r <= 14 && c.cy - c.r >= 0 && c.cy + c.r <= 9, `pattern 판 안 ${JSON.stringify(pt.list)}`);
    const [a, b, c] = pt.list;
    if (pt.rule === 'grow') assert.ok(a.cx === b.cx && b.cx === c.cx && a.cy === c.cy && b.r - a.r === pt.k && c.r - b.r === pt.k, `grow ${JSON.stringify(pt)}`);
    if (pt.rule === 'move') assert.ok(a.r === b.r && b.r === c.r && (b.cx - a.cx === pt.k || b.cy - a.cy === pt.k), `move ${JSON.stringify(pt)}`);
    if (pt.rule === 'both') assert.ok(b.cx - a.cx === pt.k && b.r - a.r === 1, `both ${JSON.stringify(pt)}`);
    const ws = C.wrongChoices(pt, seeded(s));
    for (const w of ws) assert.ok(w.text.includes(String(pt.k)), `규칙 보기도 같은 수 ${w.text}`);
  }
  assert.ok(bigAnswerIsD === 0, `가장 큰 원 정답이 지름 표기 ${bigAnswerIsD}`);
  for (const r of ['grow', 'move', 'both']) assert.ok((rules[r] || 0) > 50, `규칙 고르게 ${JSON.stringify(rules)}`);
});

test('오답 seed 300개: 2개·다름·정수·찍기 틈 통계', () => {
  for (const kind of KINDS) {
    let smallest = 0; let middle = 0; let largest = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + 5));
      const ws = C.wrongChoices(p, seeded(s * 31 + 3));
      const tag = `${kind} seed ${s} ${p.answerText} ${ws.map((w) => w.text)}`;
      assert.equal(ws.length, 2, tag);
      assert.equal(new Set([p.answerText, ...ws.map((w) => w.text)]).size, 3, tag);
      for (const w of ws) assert.ok(C.HINTS[w.mistake], `${tag} 힌트 이름 ${w.mistake}`);
      if (NUM.includes(kind)) {
        const vals = [p.answerText, ...ws.map((w) => w.text)].map(cm);
        for (const v of vals) assert.ok(Number.isInteger(v) && v >= 1, `${tag} 정수`);
        const ans = vals[0]; const sorted = [...vals].sort((x, y) => x - y);
        if (sorted[0] === ans) smallest += 1;
        if (sorted[1] === ans) middle += 1;
        if (sorted[2] === ans) largest += 1;
      }
    }
    if (NUM.includes(kind)) {
      assert.ok(smallest < 270 && middle < 270 && largest < 270, `${kind} 찍기 틈 ${smallest}/${middle}/${largest}`);
    }
  }
});

test('질문·읽는 글·한 판·빙고', () => {
  for (const kind of KINDS) {
    for (let s = 1; s <= 100; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 3 + 1));
      assert.ok(p.question.length <= 25, `${kind} 질문 ${p.question}`);
      assert.ok((p.fact || '').length <= (kind === 'compare' ? 30 : 25), `${kind} fact ${p.fact}`);
      assert.equal(p.speak, C.speakText(p.fact ? `${p.fact}. ${p.question}` : p.question), kind);
      assert.doesNotMatch(p.speak, /[ㄱ-ㅎ]|cm|[×÷=]/, `${kind} 읽는 글 ${p.speak}`);
      assert.doesNotMatch(p.speak, EMOJI, kind);
    }
  }
  for (let s = 1; s <= 200; s += 1) {
    for (const lab of [1, 2, 3, 4, 5]) {
      const r = C.makeRound(lab, seeded(s * 11 + lab));
      assert.equal(r.length, 3);
      assert.equal(r.map((p) => p.mode).join(','), lab === 4 ? 'compass,compass,pick' : 'pick,pick,pick', `관 ${lab}`);
      assert.equal(r.map((p) => p.kind).join(','), C.LAB_KINDS[lab].join(','), `관 ${lab} 종류`);
    }
    const bingo = C.makeBingo(seeded(s * 17));
    assert.equal(bingo.length, 9);
    assert.equal(new Set(bingo.map((p) => p.answerText)).size, 9, `빙고 답 겹침 seed ${s}`);
    for (const p of bingo) {
      assert.match(p.answerText, /^\d+$/);
      assert.ok(p.call.length <= 25, p.call);
      assert.doesNotMatch(p.speak, /[ㄱ-ㅎ]|cm/, p.speak);
      const m = /반지름 (\d+)cm/.exec(p.call);
      if (m) assert.ok(+m[1] >= 1 && +m[1] <= 9, `빙고 반지름 범위 ${p.call}`);
      const n = /원 (\d)개/.exec(p.call);
      if (n) assert.ok(+n[1] >= 3 && +n[1] <= 5, `빙고 원 개수 ${p.call}`);
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 3-2', () => {
  const file = 'kids/subjects/math/circle.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'circle-draw', 'circle-core', 'circle-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'circle');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_circle.css'], 'circle');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'circle');
  assert.match(html, /<body class="mx-theme-circle32">/);
  assert.match(html, /href="planar_shapes\.html"/);
  assert.match(html, /href="length_m\.html"/);
  assert.equal(read('kids/subjects/math/math.html').split('href="circle.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}circle-core.js`, `${JS}circle-draw.js`, `${JS}circle-labs.js`, 'kids/css/math_circle.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  // 2관 선분은 끝점을 점 번호로 넘긴다 — 그리기 부품이 번호도 받아야 선분·배지가 그려짐(2026-11-30 화면 확인에서 찾은 빈 그림)
  assert.match(read(`${JS}circle-draw.js`), /typeof seg\.from === 'number'/, 'figure가 번호 끝점을 받음');
  for (let s = 1; s <= 50; s += 1) {
    for (const kind of ['name-radius', 'name-diameter', 'longest', 'center-same', 'r-to-d']) {
      const fig = C.makeProblem(kind, seeded(s)).figure;
      for (const sg of fig.segments) {
        for (const end of [sg.from, sg.to]) {
          assert.ok(typeof end === 'number' ? end >= 0 && end < fig.points.length : fig.points.some((pt) => pt.name === end) || end === 'ㅇ', `${kind} 끝점 ${end}`);
        }
      }
    }
  }
  const labs = read(`${JS}circle-labs.js`);
  assert.match(labs, /grade:\s*'3-2'/);
  assert.match(labs, /'3\. 원'/);
  assert.match(labs, /sayQuestion:\s*true/);
  for (const f of [`${JS}circle-draw.js`, `${JS}circle-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('3-2 원 퀴즈 자료 12제: 3지선다·단원 원문·번호 표현 없음·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_3-2_3.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '3-2');
  assert.equal(data.unit, '3. 원');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.explanation, /\d번/, `${it.title} 숫자+번`);
    assert.doesNotMatch(it.question, /\d번/, `${it.title} 질문 숫자+번`);
    assert.ok(it.question.length <= 45, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서|[ㄱ-ㅎ]/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
