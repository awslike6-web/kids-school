// 3-1 나눗셈 탐험관 시험 (docs/math_3-4_move_spec.md §6): 문제·보기·힌트, 한 판의 짜임,
// 실제 화면(틀린 유형 다시·그림·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/division_concept.html';
const N = 400;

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

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'division_concept-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const P = W.DivConceptPractice;
const ints = t => t.match(/\d+/g).map(Number);
const one = t => { assert.equal(ints(t).length, 1, t); return ints(t)[0]; };
const run = t => { const [a, b] = ints(t); return t.includes('÷') ? a / b : t.includes('×') ? a * b : a - b; };

// ───────── 수로 답하는 문제 ─────────

// 문제에 적힌 수로 다시 계산한 정답
const ANSWER = {
  share: p => { const [n, d] = ints(p.question); return n / d; },
  group: p => { const [n, d] = ints(p.question); return n / d; },
  story: p => { const [n, d] = ints(p.question); return n / d; },
  'sub-count': p => { const [n, d] = ints(p.question); return n / d; },
  fact: p => { const [n, d] = ints(p.question); return n / d; },
  'blank-d': p => { const [n, q] = ints(p.question); return n / q; },
  'blank-n': p => { const [d, q] = ints(p.question); return d * q; },
  left: p => { const [n, d] = ints(p.question); return n % d; },
  rem: p => { const [n, d] = ints(p.question); return Math.floor(n / d) * 100 + (n % d); }
};
const valueOf = kind => (kind === 'rem' ? t => { const [q, r] = ints(t); return q * 100 + r; } : one);

function checkHints(p, tag) {
  const hints = P.hintsOf(p);
  for (const x of p.wrongs) {
    const h = hints[x.mistake];
    assert.ok(h && h.length <= 26, `${tag} ${x.mistake}`);
    assert.ok(!W.MathDrill.tells(h, p.answerText), `${tag} 힌트 「${h}」`);
  }
  assert.doesNotMatch(p.explain + p.question + (p.note || ''), /\(이\)|\(가\)|undefined|NaN|[{}]|\d번째 보기/, tag);
}

for (const kind of [...Object.keys(ANSWER), 'fits']) {
  test(`${kind}: 정답이 실제 계산과 같고, 보기 값이 다 다르고, 정답 자리가 고르고, 첫 힌트가 답을 말하지 않는다`, () => {
    const rng = seeded(kind.length * 17 + kind.charCodeAt(0)); const value = kind === 'fits' ? t => ints(t)[0] : valueOf(kind);
    const pos = [0, 0, 0]; const seen = new Set(); let cross = 0; let divisor = 0; let first = 0; let ones = 0;
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const tag = `${kind} 「${p.question}」 ${p.answerText} / ${p.wrongs.map(w => w.token)}`;
      const a = value(p.answerText); const w = p.wrongs.map(x => value(x.token));
      assert.equal(p.kind, kind);
      if (kind === 'fits') {
        const all = [p.answerText, ...p.wrongs.map(x => x.token)]; const d = ints(all[0])[1];
        assert.ok(all.every(t => ints(t)[1] === d), '나누는 수는 셋 다 같다');
        assert.deepEqual(all.map(t => ints(t)[0] % d === 0), [true, false, false], tag);
      } else assert.equal(a, ANSWER[kind](p), tag);
      assert.ok(Number.isInteger(a) && a > 0, tag);
      assert.equal(new Set([a, ...w]).size, 3, tag);
      assert.ok(w.every(x => x > 0), tag);
      pos[w.filter(x => x < a).length] += 1;
      if (kind === 'rem') {
        const q = x => Math.floor(x / 100) === Math.floor(a / 100); const r = x => x % 100 === a % 100;
        if ((q(w[0]) && r(w[1])) || (q(w[1]) && r(w[0]))) cross += 1;
        assert.ok(ints(p.answerText)[1] >= 1, '나머지 0은 내지 않는다');
      }
      if (p.wrongs.some(x => x.mistake === 'divisor')) divisor += 1;
      if (p.wrongs.some(x => x.mistake === 'less')) first += 1;
      if (a === 1) ones += 1;
      checkHints(p, tag);
      assert.ok(p.explain.includes(p.answerText), `${tag} ${p.explain}`);
      seen.add(p.question + (kind === 'fits' ? p.answerText : ''));
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `정답 자리 ${pos}`);
    assert.equal(cross, 0);
    if (['share', 'group', 'story', 'sub-count', 'fact', 'blank-d'].includes(kind)) assert.ok(divisor / N > 0.45, `나누는 수를 그대로 쓴 보기 ${divisor}`);
    if (kind === 'rem') assert.ok(first / N > 0.55, `한 번 덜 나눈 보기 ${first}`);
    if (kind === 'left') assert.ok(ones / N < 0.16, `답이 1 ${ones}`);
    assert.ok(seen.size >= ({ share: 25, group: 25, 'sub-count': 28 }[kind] || 40), `${seen.size}가지`);
  });
}

// ───────── 식으로 답하는 문제 ─────────

test('sub-expr: 뺄셈식과 같은 나눗셈식, 오답은 빼는 수와 횟수를 바꾼 것과 0', () => {
  const rng = seeded(21);
  for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem('sub-expr', rng); const [n, ...rest] = ints(p.note); const subs = rest.slice(0, -1);
    assert.equal(rest.at(-1), 0); assert.equal(n - subs.reduce((a, b) => a + b, 0), 0); assert.equal(new Set(subs).size, 1);
    assert.equal(p.answerText, `${n} ÷ ${subs[0]} = ${subs.length}`);
    assert.deepEqual([...p.wrongs.map(w => w.token)], [`${n} ÷ ${subs.length} = ${subs[0]}`, `${n} ÷ ${subs[0]} = 0`]);
    assert.notEqual(subs[0], subs.length); checkHints(p, p.note);
  }
});

test('to-div·to-mul: 정답 식만 계산이 맞고, 오답 하나는 정답처럼 시작한다', () => {
  const rng = seeded(22); const first = { 'to-div': new Set() };
  for (const kind of ['to-div', 'to-mul']) for (let i = 0; i < N; i += 1) {
    const p = P.makeProblem(kind, rng); const good = t => run(t) === ints(t)[2];
    assert.ok(good(p.answerText), p.answerText);
    for (const w of p.wrongs) assert.ok(!good(w.token), w.token);
    assert.equal(p.wrongs.filter(w => w.token.split(' ').slice(0, 2).join() === p.answerText.split(' ').slice(0, 2).join()).length, 1);
    assert.deepEqual([...new Set(ints(p.answerText))].sort(), [...new Set(ints(p.question))].sort(), '질문과 같은 세 수');
    if (kind === 'to-div') first[kind].add(ints(p.answerText)[1] === ints(p.question)[0]);
    assert.ok(p.explain.includes(p.answerText)); checkHints(p, p.question);
  }
  assert.equal(first['to-div'].size, 2, '나눗셈식 둘이 다 정답으로 나온다');
});

test('story-op: 보기 셋은 같은 두 수에 기호만 다르고, ÷가 절반·×와 −가 4분의 1씩, 이야기와 맞는다', () => {
  const rng = seeded(23); const count = {};
  for (let i = 0; i < 2000; i += 1) {
    const p = P.makeProblem('story-op', rng); const op = p.answerText.split(' ')[1];
    const all = [p.answerText, ...p.wrongs.map(w => w.token)];
    assert.deepEqual(all.map(t => t.split(' ')[1]).sort(), ['×', '÷', '−'].sort());
    assert.equal(new Set(all.map(t => ints(t).join())).size, 1);
    assert.deepEqual(ints(p.note).slice(0, 2), ints(p.answerText).slice(0, 2));
    assert.equal(op, /남은/.test(p.note) ? '−' : /모두/.test(p.note) ? '×' : '÷', p.note);
    assert.ok(Number.isInteger(run(p.answerText)) && p.explain.includes(`${p.answerText} = ${run(p.answerText)}`));
    checkHints(p, p.note); count[op] = (count[op] || 0) + 1;
  }
  assert.ok(count['÷'] > 900 && count['÷'] < 1100 && count['×'] > 400 && count['×'] < 600 && count['−'] > 400 && count['−'] < 600, JSON.stringify(count));
});

test('한 판: 4·5·3문제, 1관은 두 물음의 차례가 섞이고 2관의 몫 문제 둘은 나누는 수가 다르다', () => {
  const rng = seeded(24); const kinds = new Set(); let share = 0;
  for (let i = 0; i < N; i += 1) {
    const [a, b, c] = [1, 2, 3].map(l => [...P.makeRound(l, rng)]);
    [...a, ...b, ...c].forEach(p => kinds.add(p.kind));
    assert.deepEqual([a.length, b.length, c.length], [4, 5, 3]);
    assert.deepEqual(a.slice(0, 2).map(p => p.kind).sort(), ['group', 'share']); if (a[0].kind === 'share') share += 1;
    const facts = b.filter(p => p.kind === 'fact'); assert.equal(facts.length, 2); assert.notEqual(ints(facts[0].question)[1], ints(facts[1].question)[1]);
  }
  assert.ok(share > N * 0.4 && share < N * 0.6, String(share));
  assert.equal(kinds.size, 14);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
const exact = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent === t).at(-1);
function open(lab, kinds) {
  const pg = unitPage('division_concept'); const Q = pg.win.DivConceptPractice;
  pg.asks = [];
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); return ask(ui, o); };
  if (kinds) Q.makeRound = () => kinds.map(k => Q.makeProblem(k));
  pg.box = pg.open(lab);
  return pg;
}
const answer = pg => exact(pg.box, pg.asks.at(-1).answer).click();
const peekOf = pg => { const wrap = pg.box.querySelector('.mx-peek'); assert.equal(wrap.children.length, 1, '접혀 있음'); wrap.children[0].click(); return wrap.children[1]; };

test('세 관 모두 연습이 먼저이고 접힌 살펴보기가 있으며, 첫 판을 끝내면 한 판 더가 나온다', () => {
  [4, 5, 3].forEach((all, lab) => {
    const pg = open(lab);
    assert.ok(pg.box.querySelector('.mx-peek'));
    for (let i = 0; i < all; i += 1) { assert.equal(pg.asks.length, i + 1); answer(pg); }
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`);
  });
});

test('틀리면 힌트와 그림이 먼저, 정답 안내는 도와줘요 뒤, 판 끝에 같은 유형이 다시 나오고 기록이 남는다', () => {
  const pg = open(1, ['fact', 'to-mul']); const L = look(pg.box); const o = pg.asks[0]; const d = ints(o.question)[1];
  assert.equal(pg.box.querySelector('.dv-table'), null);
  exact(pg.box, o.wrongs[0].token).click();
  assert.deepEqual(L.glow(), []);
  assert.ok(Object.values(o.hints).some(h => L.hint().includes(h)), L.hint());
  assert.deepEqual([...pg.box.all(e => e.cls.has('dv-table-cell')).map(e => Number(e.textContent))], Array.from({ length: 9 }, (_, i) => d * (i + 1)));
  L.help().click();
  assert.deepEqual(L.glow(), [o.answer]);
  answer(pg); answer(pg);
  assert.equal(pg.asks.length, 3); assert.equal(pg.asks[2].kind, 'fact');
  answer(pg);
  assert.ok(pg.box.textContent.includes('한 판 끝!'));
  assert.deepEqual([...new Set(pg.calls.log.map(x => x[1]))], ['g:div3-fact', 'g:div3-to-mul', 'g:div3-fact~2']);
});

test('묶음 줄 그림: 줄의 수가 몫, 테두리 없는 것이 나머지이고 글에는 답이 없다', () => {
  for (const [lab, kind] of [[0, 'share'], [0, 'group'], [2, 'left']]) {
    const pg = open(lab, [kind]); const o = pg.asks[0]; const [n, d] = ints(o.question);
    exact(pg.box, o.wrongs[0].token).click();
    const rows = pg.box.all(e => e.cls.has('dv-row')); const rest = rows.filter(e => e.cls.has('is-rest'));
    const len = e => [...e.textContent].length;
    assert.equal(rows.length - rest.length, Math.floor(n / d)); assert.ok(rows.filter(e => !e.cls.has('is-rest')).every(e => len(e) === d));
    assert.equal(rest.length ? len(rest[0]) : 0, n % d);
    const note = pg.box.querySelector('.dv-rows-note').textContent; assert.ok(!/\d/.test(note) || ints(note)[0] === d, note);
  }
});

test('1관 살펴보기: 나눠 놓기 다음에는 묶어 담기, 거기서 틀려도 연습 문제에는 적히지 않는다', () => {
  const pg = open(0, ['sub-count']); const inner = peekOf(pg);
  assert.ok(inner.textContent.includes('쿠키 12개를 접시 3개에 똑같이'));
  for (let i = 0; i < 4; i += 1) live(inner, '하나씩 놓기').click();
  assert.equal(live(inner, '하나씩 놓기'), undefined);
  inner.all(e => e.tag === 'button' && /^\d+개$/.test(e.textContent) && e.textContent !== '4개')[0].click();
  exact(inner, '4개').click();
  live(inner, '다른 수로').click();
  const text = /쿠키 (\d+)개를 한 접시에 (\d+)개씩 담아요/.exec(inner.textContent); assert.ok(text, inner.textContent);
  const q = text[1] / text[2]; assert.equal(inner.all(e => e.cls.has('dv-plate')).length, q);
  for (let i = 0; i < q; i += 1) live(inner, '개 담기').click();
  exact(inner, `${q}개`).click();
  answer(pg);
  assert.ok(pg.box.textContent.includes('한 판 끝!')); assert.deepEqual(pg.calls.log.map(x => x[0]), ['done']);
});

test('2관 살펴보기: 가로와 세로로 다 묶어 본 뒤에 나눗셈식을 묻고, 3관은 다 줄 수 없을 때 멈춘다', () => {
  const pg = open(1); const inner = peekOf(pg); const asks = () => inner.all(e => e.cls.has('mx-question')).length;
  assert.ok(inner.textContent.includes('3 × 4 = 12')); assert.equal(inner.all(e => e.cls.has('dv-dot')).length, 12);
  live(inner, '가로로').click(); assert.ok(inner.textContent.includes('4개씩 3묶음')); assert.equal(asks(), 0);
  live(inner, '가로로').click(); assert.equal(asks(), 0);
  live(inner, '세로로').click(); assert.ok(inner.textContent.includes('3개씩 4묶음')); assert.equal(asks(), 1);
  live(inner, '가로로').click(); assert.equal(asks(), 1);
  const three = open(2); const box = peekOf(three);
  for (let i = 0; i < 3; i += 1) live(box, '하나씩 주기').click();
  assert.equal(live(box, '하나씩 주기'), undefined); assert.ok(box.textContent.includes('남은 사탕 2개'));
  exact(box, '몫 3, 나머지 2').click(); assert.ok(live(box, '다른 수로'));
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'division_concept-practice', 'division_concept-draw', 'math_solo-problems', 'math_solo', 'division_concept-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'division_concept');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_division_concept.css'], 'division_concept');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'division_concept');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /<span id="mxTotal">3<\/span>/, '관 수 표시');
  for (const f of [...js.filter(j => j.startsWith('division_concept')).map((j) => `${JS}${j}.js`), 'kids/css/math_division_concept.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  assert.match(html, /href="div_by_one\.html"/, '위 계단은 3-2 나눗셈');
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="division_concept.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 관 3개·퀴즈 학년 단원, innerHTML·기계음·UTC 날짜 없음', () => {
  const src = read(`${JS}division_concept-labs.js`);
  assert.match(src, /key: 'divide3'/);
  assert.match(src, /labs: \[tab1, tab2, tab3\]/);
  for (const t of ['1관 똑같이 나누기', '2관 곱셈구구 짝꿍', '3관 몫과 나머지']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(read('kids/css/math_division_concept.css').includes('.mx-theme-divide3 .mx-btn[hidden] { display: none; }'));
  assert.ok(src.includes("grade: '3-1'") && src.includes("unit: '3. 나눗셈'"));
  assert.doesNotMatch(src, /innerHTML/);
  assert.doesNotMatch(src, /speechSynthesis/);
  assert.doesNotMatch(src, /toISOString/);
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·보기 번호 표현 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_3-1_3.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '3-1');
  assert.equal(d.unit, '3. 나눗셈');
  assert.equal(d.items.length, 12);
  const answers = new Set();
  d.items.forEach((it, i) => {
    assert.equal(it.title.slice(0, 3), `Q${String(i + 1).padStart(2, '0')}`);
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3);
    assert.equal(new Set(it.choices).size, 3, `${it.title}: 보기 중복`);
    assert.ok([1, 2, 3].includes(it.answer), it.title);
    answers.add(it.answer);
    assert.doesNotMatch(it.explanation, /\d번은|보기 \d|[①②③④]/, `${it.title}: 보기 번호 표현`);
    assert.match(it.usage, /^3-1 3단원 · /);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
