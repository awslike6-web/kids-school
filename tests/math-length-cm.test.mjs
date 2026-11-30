// 2-1 길이 재기(cm) 탐험관 시험 (docs/math_2-1_length_spec.md): 계산 부품 LengthCmCore, 그리기 순수 함수 CmRulerDraw, 화면 파일, 퀴즈 자료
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
const W = load([`${JS}length_cm-core.js`, `${JS}length_cm-draw.js`]);
const C = W.LengthCmCore;
const D = W.CmRulerDraw;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const EMOJI = /[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿⬀-⯿]|️/;
const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
// '7cm'·'약 7cm'·'5개' → 7·7·5, 아니면 null
const num = (t) => { const m = /^(?:약 )?(\d+)(?:cm|개)$/.exec(String(t).trim()); return m ? Number(m[1]) : null; };
const NUM_KINDS = new Set(['unit-count', 'cm-count', 'cm-times', 'ruler-zero', 'ruler-shift', 'about-read']);

test('순수 함수·소리·조사', () => {
  assert.ok(D.cmPx(11) * 11 + 36 <= 300, `자 폭 ${D.cmPx(11)}`);
  assert.ok(D.cmPx(11) >= 22, '1cm 폭 22 이상');
  assert.equal(D.aboutCm(6.3), 6);
  assert.equal(D.aboutCm(6.7), 7);
  const rows = D.pinRows([{ at: 4, side: 'bottom' }, { at: 5, side: 'bottom' }, { at: 9, side: 'bottom' }, { at: 7, side: 'top' }]);
  assert.notEqual(rows[0], rows[1], '1cm 이웃 깃발은 다른 줄');
  assert.equal(rows[3], 0, '위 깃발은 0줄');
  assert.ok(rows.every((r) => r === 0 || r === 1), '최대 두 줄');
  assert.equal(C.fmt(7), '7cm');
  assert.equal(C.fmtAbout(7), '약 7cm');
  assert.equal(C.speakText('연필은 7cm예요'), '연필은 칠 센티미터예요');
  assert.equal(C.speakText('약 12cm'), '약 십이 센티미터');
  assert.equal(C.speakText('몇 cm예요?'), '몇 센티미터예요?');
  assert.equal(C.speakText('🐰 토끼는 6뼘'), '토끼는 여섯 뼘');
  assert.equal(C.speakText('1cm가 11번이면?'), '일 센티미터가 열한 번이면?');
  assert.equal(C.speakText('클립 3개'), '클립 세 개');
  for (const n of [1, 3, 6, 7, 8, 10]) assert.equal(C.josa(`${n}cm`, 'ieyo'), `${n}cm예요`, `조사 ${n}cm`);
  for (const k of Object.keys(C.HINTS)) {
    const h = C.HINTS[k];
    for (const t of (typeof h === 'string' ? [h] : Object.values(h))) assert.ok(t.length <= 20, `힌트 길이 ${k} ${t}`);
  }
  assert.equal(C.THINGS.length, 6);
  assert.equal(C.RULER_FACTS.right.length, 3);
  assert.equal(C.RULER_FACTS.wrong.length, 3);
});

test('문제 seed 300개: 범위·자 안·갈래·글 길이·읽는 글', () => {
  const branch = { trap: 0, same: 0, plain: 0 };
  let whoSame = 0;
  for (const kind of KINDS) {
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.ok(p.question.length <= 25, `${tag} 질문 길이 ${p.question}`);
      assert.ok((p.fact || '').length <= 30, `${tag} fact 길이 ${p.fact}`);
      assert.doesNotMatch(p.speak, EMOJI, `${tag} 읽는 글 이모지`);
      assert.doesNotMatch(p.speak, /cm|\d+\s*(번|개|뼘|칸|마리)/, `${tag} 읽는 글 cm·숫자 단위 ${p.speak}`);
      if (p.explain) assert.match(p.explain, /(이에요|예요)\.?$/, `${tag} 해설 끝 ${p.explain}`);
      assert.doesNotMatch(p.explain || '', /cm이에요/, `${tag} 조사`);
      const v = num(p.answerText);
      if (v !== null && kind !== 'guess-thing') assert.ok(v >= 1 && v <= 12, `${tag} 길이 ${v}`);
      if (p.ruler) {
        const r = p.ruler;
        assert.ok(r.max >= 6 && r.max <= 11, `${tag} 자 ${r.max}`);
        if (r.obj) {
          assert.ok(r.obj.start >= 0 && r.obj.start < r.obj.end, `${tag} 시작 < 끝`);
          assert.ok(r.obj.end < r.max, `${tag} 물건이 자 안 ${r.obj.end}/${r.max}`);
        }
        for (const pin of r.pins || []) assert.ok(pin.at >= 0 && pin.at < r.max, `${tag} 깃발 자 안 ${pin.at}`);
      }
      if (kind === 'ruler-zero') assert.equal(v, p.ruler.obj.end - p.ruler.obj.start, tag);
      if (kind === 'ruler-shift' || kind === 'ruler-slide') {
        assert.ok(p.ruler.obj.start >= 1 && p.ruler.obj.end <= 10, `${tag} 범위`);
        assert.equal(v, p.ruler.obj.end - p.ruler.obj.start, `${tag} 길이`);
      }
      if (kind === 'ruler-slide') assert.equal(p.mode, 'slide', tag);
      if (kind === 'about-read') {
        const e = p.ruler.obj.end;
        const f = e - Math.floor(e);
        assert.ok(Math.abs(f - 0.5) >= 0.149 && f >= 0.199 && f <= 0.801, `${tag} 끝 위치 ${e}`);
        assert.equal(v, Math.round(e), `${tag} 약`);
      }
      if (kind === 'compare-shift') {
        const [a, b] = p.grid.bars;
        assert.equal(p.grid.cols, 12);
        for (const bar of [a, b]) assert.ok(bar.start >= 0 && bar.start + bar.len <= 12, `${tag} 모눈 안`);
        if (a.len === b.len) { branch.same += 1; assert.equal(p.answerText, '같아요', tag); assert.notEqual(a.start, b.start, `${tag} 같음은 시작이 다름`); }
        else {
          const long = a.len > b.len ? a : b; const short = long === a ? b : a;
          assert.equal(p.answerText, long.label, `${tag} 정답`);
          if (short.start + short.len > long.start + long.len) branch.trap += 1; else branch.plain += 1;
        }
      }
      if (kind === 'unit-who') {
        const [r1, r2] = p.hands.rows;
        if (r1.count === r2.count) { whoSame += 1; assert.equal(p.answerText, '같아요', tag); }
        else {
          assert.ok(Math.abs(r1.count - r2.count) >= 2, `${tag} 차이`);
          const longer = /길까요/.test(p.question);
          const pick = longer ? (r1.count < r2.count ? r1 : r2) : (r1.count > r2.count ? r1 : r2);
          assert.equal(p.answerText, pick.label, `${tag} 정답`);
        }
      }
      if (kind === 'guess-closest') {
        const real = p.ruler.pins.find((x) => x.side === 'top').at;
        const g = p.ruler.pins.filter((x) => x.side === 'bottom');
        assert.equal(g.length, 3, tag);
        assert.ok(real >= 4 && real <= 8, `${tag} 잰 길이`);
        const d = g.map((x) => Math.abs(x.at - real)).sort((x, y) => x - y);
        assert.ok(d[0] >= 1 && d[0] <= 2 && d[1] >= d[0] + 2 && d[2] >= d[1] + 1, `${tag} 차이 ${d}`);
        assert.equal(new Set(g.map((x) => x.at)).size, 3, `${tag} 어림 겹침`);
      }
      if (p.order) assert.ok(p.order.includes(p.answerText), `${tag} 고정 순서 보기에 정답`);
    }
  }
  assert.ok(branch.trap > 0 && branch.same > 0 && branch.plain > 0, `세 갈래 ${JSON.stringify(branch)}`);
  assert.ok(branch.trap > branch.same, '함정이 가장 많음');
  assert.ok(whoSame > 0, '같은 횟수 문제도 나옴');
});

test('오답 seed 300개: 2개·다름·찍기 틈', () => {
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
      if (p.order) for (const t of all) assert.ok(p.order.includes(t), `${tag} 고정 보기 밖 ${t}`);
      const vals = all.map(num);
      if (vals.every((x) => x !== null)) {
        assert.equal(new Set(vals).size, 3, `${tag} 값 겹침`);
        for (const x of vals) assert.ok(x >= 1, `${tag} 0 이하 보기`);
        if (kind === 'about-read') {
          const sv = [...vals].sort((a, b) => a - b);
          assert.ok(sv[1] - sv[0] === 1 && sv[2] - sv[1] === 1, `${tag} 이웃한 세 눈금 ${sv}`);
          assert.ok(sv[2] <= p.ruler.max, `${tag} 자 밖 보기`);
        }
        const sorted = [...vals].sort((a, b) => a - b);
        const i = sorted.indexOf(vals[0]);
        pos[i === 0 ? 'small' : i === 1 ? 'mid' : 'big'] += 1;
        n += 1;
      }
      for (const w of wrongs) assert.ok(C.hintFor(w.mistake, p).length <= 20, `${tag} 힌트 ${w.mistake}`);
    }
    if (NUM_KINDS.has(kind)) assert.ok(n >= 250, `${kind} 수 보기`);
    if (n >= 50) for (const k of Object.keys(pos)) assert.ok(pos[k] / n < 0.9, `${kind} 정답이 늘 ${k} (${pos[k]}/${n})`);
  }
});

test('애벌레 놀이: 새 길이·누르기·안내', () => {
  let cur = 0;
  const rng = seeded(5);
  for (let i = 0; i < 300; i += 1) {
    const o = C.makeBugOrder(rng, cur);
    assert.ok(o.target >= 2 && o.target <= 9, `길이 ${o.target}`);
    if (i > 0) assert.ok(Math.abs(o.target - cur) >= 1 && Math.abs(o.target - cur) <= 4, `차이 ${cur} → ${o.target}`);
    assert.doesNotMatch(o.speak, /cm|\d|[\uD83C-\uD83E]/, o.speak);
    cur = o.target;
  }
  assert.equal(C.bugPress(0, '-'), 0);
  assert.equal(C.bugPress(10, '+'), 10);
  assert.equal(C.bugPress(4, '+'), 5);
  assert.equal(C.bugFeedback(7, 5).text, '5cm보다 2cm 길어요');
  assert.equal(C.bugFeedback(4, 5).text, '5cm보다 1cm 짧아요');
  assert.equal(C.bugFeedback(5, 5).ok, true);
});

test('한 판·빙고', () => {
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 4; lab += 1) {
      const round = C.makeRound(lab, seeded(s * 7 + lab));
      assert.equal(round.length, 3, `관 ${lab}`);
      assert.deepEqual(Array.from(round, (p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
    }
    const b = C.makeBingo(seeded(s * 3));
    assert.equal(b.length, 9);
    const ans = Array.from(b, (p) => num(p.answerText));
    assert.equal(new Set(ans).size, 9, `빙고 답 겹침 seed ${s}`);
    assert.ok(Array.from(b).filter((p) => /번이면/.test(p.call)).length <= 4, `빙고 틀이 한쪽으로 쏠림 seed ${s}`);
    for (const p of b) {
      const v = num(p.answerText);
      assert.ok(v >= 2 && v <= 12, `빙고 답 ${v}`);
      assert.ok(p.call.length <= 25, `빙고 부르기 길이 ${p.call}`);
      assert.doesNotMatch(p.speak, /cm|\dcm|[\uD83C-\uD83E]/, `빙고 읽는 글 ${p.speak}`);
      const nums = (p.call.match(/\d+/g) || []).map(Number);
      if (/이으면/.test(p.call)) assert.ok(nums[0] + nums[1] <= 9 && nums[0] + nums[1] === v, `덧셈 ${p.call}`);
      if (/자르면/.test(p.call)) assert.ok(nums[0] <= 9 && nums[0] - nums[1] === v, `뺄셈 ${p.call}`);
      if (/눈금/.test(p.call)) assert.ok(nums[1] <= 9 && nums[1] - nums[0] === v, `눈금 ${p.call}`);
      if (/번이면/.test(p.call)) assert.equal(nums[nums.length - 1], v, `번 ${p.call}`);
    }
  }
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 2-1·계단 칩', () => {
  const file = 'kids/subjects/math/length_cm.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_bingo', 'length_cm-draw', 'length_cm-core', 'length_cm-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'cm21');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_length_cm.css'], 'cm21');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'cm21');
  assert.match(html, /<body class="mx-theme-cm21 mx-grade2">/);
  assert.match(html, /href="length_m\.html"/);
  assert.match(read('kids/subjects/math/length_m.html'), /href="length_cm\.html"/, '2-2 화면에 아래 계단 칩');
  assert.equal(read('kids/subjects/math/math.html').split('href="length_cm.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  for (const f of [`${JS}length_cm-core.js`, `${JS}length_cm-draw.js`, `${JS}length_cm-labs.js`, 'kids/css/math_length_cm.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}length_cm-labs.js`);
  assert.match(labs, /grade:\s*'2-1'/);
  assert.match(labs, /'4\. 길이 재기'/);
  for (const f of [`${JS}length_cm-draw.js`, `${JS}length_cm-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('2-1 길이 재기 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_2-1_4.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '2-1');
  assert.equal(data.unit, '4. 길이 재기');
  assert.equal(data.items.length, 12);
  const counts = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    counts[it.answer] += 1;
    assert.doesNotMatch(it.choices.join('|'), /\d\s*번/, `${it.title} 보기 숫자+번`);
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), EMOJI, `${it.title} 이모지`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.match(it.explanation, /(이에요|예요)\.?$/, `${it.title} 해설 끝맺음`);
    assert.doesNotMatch(it.explanation, /cm이에요/, `${it.title} 조사`);
  }
  assert.deepEqual(counts, { 1: 4, 2: 4, 3: 4 });
});
