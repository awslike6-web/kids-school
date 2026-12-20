// 3-1 길이와 시간 탐험관 시험 (docs/math_3-4_move_spec.md §5): 문제·보기·힌트, 한 판의 짜임,
// 실제 화면(틀린 유형 다시·초 멈추기·살펴보기), 화면 파일 규칙, 노션 퀴즈 자료.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';
import { page, look, unitPage } from './explorer-page.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/length_time.html';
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

const W = (() => { const pg = page(); for (const f of ['math_choice-slots', 'length_time-core', 'length_time-practice']) pg.run(`${JS}${f}.js`); return pg.win; })();
const C = W.LenTimeCore;
const P = W.LenTimePractice;

// 글 → 값: 「2cm 4mm」→24(mm), 「3km 70m」→3070(m), 「1분 40초」→100(초)
function mm(t) {
  const r = /^(?:(\d+)cm)? ?(?:(\d+)mm)?$/.exec(t);
  assert.ok(r && (r[1] || r[2]), `길이 글 아님: ${t}`);
  return Number(r[1] || 0) * 10 + Number(r[2] || 0);
}
function meters(t) {
  const r = /^(?:(\d+)km)? ?(?:(\d+)m)?$/.exec(t);
  assert.ok(r && (r[1] || r[2]), `km·m 글 아님: ${t}`);
  return Number(r[1] || 0) * 1000 + Number(r[2] || 0);
}
function secs(t) {
  const r = /^(?:(\d+)분)? ?(?:(\d+)초)?$/.exec(t);
  assert.ok(r && (r[1] || r[2]), `분·초 글 아님: ${t}`);
  return Number(r[1] || 0) * 60 + Number(r[2] || 0);
}

test('글 모양: mm·m·초 정수를 cm mm / km m / 분 초로', () => {
  assert.equal(C.fmtMm(24), '2cm 4mm');
  assert.equal(C.fmtMm(30), '3cm');
  assert.equal(C.fmtMm(7), '7mm');
  assert.equal(C.fmtM(2030), '2km 30m');
  assert.equal(C.fmtM(3000), '3km');
  assert.equal(C.fmtM(450), '450m');
  assert.equal(C.fmtSec(100), '1분 40초');
  assert.equal(C.fmtSec(120), '2분');
  assert.equal(C.fmtSec(45), '45초');
});

// ───────── 문제 ─────────

const num = (t, u) => { const r = new RegExp(`^(\\d+)${u}$`).exec(t); assert.ok(r, `${t} (${u})`); return Number(r[1]); };
const clock = t => { const r = /^(\d+)시 (.+)$/.exec(t); assert.ok(r, t); return [Number(r[1]), secs(r[2])]; };
const LEN = ['mm', 'cm', 'm', 'km'];
const TIME = ['초', '분', '시간'];
const cut = (q, tail) => { assert.ok(q.endsWith(tail), q); return q.slice(0, -tail.length); };
const calc = (text, value) => { const [a, op, b] = text.split(/ ([+−]) /); return op === '+' ? value(a) + value(b) : value(a) - value(b); };
const either = t => (/km|\dm(?!m)/.test(t) ? meters(t) : mm(t));

// 문제에 적힌 것으로 다시 계산한 정답과, 보기 글을 값으로 바꾸는 함수
function solve(p) {
  const q = p.question;
  switch (p.kind) {
    case 'read-zero': case 'read-off': return [p.show.bar.end - p.show.bar.start, mm];
    case 'len-fit': return [LEN.indexOf(P.LENGTHS.find(x => q.startsWith(x[0]))[2]), t => LEN.indexOf(t.replace(/\d/g, ''))];
    case 'time-fit': return [TIME.indexOf(P.TIMES.find(x => q.startsWith(x[0]))[2]), t => TIME.indexOf(t.replace(/\d/g, ''))];
    case 'to-mm': return [mm(cut(q, '는 몇 mm일까요?')), t => num(t, 'mm')];
    case 'to-cm': return [num(cut(q, '는 몇 cm 몇 mm일까요?'), 'mm'), mm];
    case 'to-m': return [meters(cut(q, '는 몇 m일까요?')), t => num(t, 'm')];
    case 'to-km': return [num(cut(q, '는 몇 km 몇 m일까요?'), 'm'), meters];
    case 'len-add': case 'len-sub': return [calc(cut(q, '는 얼마일까요?'), either), either];
    case 'hand-five': case 'hand-any': return [p.show.sec, t => num(t, '초')];
    case 'to-sec': return [secs(cut(q, '는 모두 몇 초일까요?')), t => num(t, '초')];
    case 'to-min': return [num(cut(q, '는 몇 분 몇 초일까요?'), '초'), secs];
    case 't-end': { const [, from, took] = /^(\d+시 .+?초)에 .+ 시작해서 (.+?) 동안 했어요\.$/.exec(p.note); const [h, s] = clock(from); return [s + secs(took), t => { const [x, v] = clock(t); assert.equal(x, h); return v; }]; }
    default: return [calc(cut(q, '는 몇 분 몇 초일까요?'), secs), secs];
  }
}
const UNIT = { 'read-zero': 10, 'read-off': 10, 'to-cm': 10, 'to-km': 1000, 'len-add': 0, 'len-sub': 0, 'to-min': 60, 't-add': 60, 't-add-up': 60, 't-sub': 60, 't-sub-down': 60, 't-end': 60 };
const FIRST = { 'read-off': 'end', 'to-sec': 'hundred', 'to-min': 'hundred' };

for (const kind of [1, 2, 3, 4].flatMap(l => [...P.KINDS[l]])) {
  test(`${kind}: 정답이 실제 계산과 같고, 보기 값이 다 다르고, 정답 자리가 고르고, 겹치는 곳이 정답이 아니고, 첫 힌트가 답을 말하지 않는다`, () => {
    const rng = seeded(kind.length * 31 + kind.charCodeAt(kind.length - 1));
    const pos = [0, 0, 0]; const seen = new Set(); let cross = 0; let first = 0;
    for (let i = 0; i < N; i += 1) {
      const p = P.makeProblem(kind, rng); const tag = `${kind} ${p.note || ''} 「${p.question}」 ${p.answerText} / ${p.wrongs.map(w => w.token)}`;
      const [want, value] = solve(p);
      const a = value(p.answerText); const w = p.wrongs.map(x => value(x.token));
      assert.equal(p.kind, kind);
      assert.equal(a, want, tag);
      assert.equal(p.wrongs.length, 2);
      assert.equal(new Set([a, ...w]).size, 3, tag);
      assert.ok(w.every(x => x >= 0), tag);
      pos[w.filter(x => x < a).length] += 1;
      const u = kind.startsWith('len-a') || kind.startsWith('len-s') ? (p.answerText.includes('k') ? 1000 : 10) : UNIT[kind];
      if (u) { const big = x => Math.floor(x / u) === Math.floor(a / u); const small = x => x % u === a % u; if ((big(w[0]) && small(w[1])) || (big(w[1]) && small(w[0]))) cross += 1; }
      if (p.wrongs.some(x => x.mistake === FIRST[kind])) first += 1;
      // 몇 분 몇 초는 초가 60보다 작은 꼴로만, 60초가 넘는 「1분 75초」는 없다
      for (const t of [p.answerText, ...p.wrongs.map(x => x.token)]) if (/분 \d+초/.test(t)) assert.ok(Number(/분 (\d+)초/.exec(t)[1]) < 60, t);
      if (/몇 분 몇 초일까요/.test(p.question)) assert.ok(w.every(x => x >= 60), `${tag} 분이 없는 보기`);
      const hints = P.hintsOf(p);
      for (const x of p.wrongs) {
        const h = hints[x.mistake];
        assert.ok(h && h.length <= 26, `${tag} ${x.mistake}`);
        assert.ok(!W.MathDrill.tells(h, p.answerText), `${tag} 힌트 「${h}」`);
      }
      assert.ok(p.explain.includes(p.answerText), `${tag} ${p.explain}`);
      assert.doesNotMatch(p.explain + p.question, /\(이\)|\(가\)|undefined|NaN|\d번째 보기/);
      seen.add(`${p.note || ''}${p.question}${JSON.stringify(p.show || '')}`);
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `정답 자리 ${pos}`);
    assert.ok(cross / N < 0.05, `겹침 ${cross}`);
    // 100초 착각이 「몇 분 몇 초」로 놓일 수 있는 초는 절반쯤이다(나머지가 60보다 작을 때)
    if (FIRST[kind]) assert.ok(first / N > (kind === 'to-min' ? 0.3 : 0.4), `${FIRST[kind]} ${first}`);
    assert.ok(seen.size >= ({ 'len-fit': 12, 'time-fit': 12, 'hand-five': 10, 'hand-any': 40, 'read-zero': 35, 'to-min': 35, 'to-sec': 40 }[kind] || 60), `${seen.size}가지`);
  });
}

test('받아올림·받아내림: up·down·len은 꼭 있고 t-add·t-sub는 없다, 끝난 시각은 분이 60을 넘지 않는다, 답의 분은 0이 아니다', () => {
  const rng = seeded(9);
  for (let i = 0; i < N; i += 1) {
    const at = kind => { const p = P.makeProblem(kind, rng); const [a, b] = p.question.split(/ [+−] /).map(t => t.replace(/는 .*/, '')); return [p, a, b]; };
    for (const [kind, add, over] of [['t-add', true, false], ['t-add-up', true, true], ['t-sub', false, false], ['t-sub-down', false, true]]) {
      const [p, a, b] = at(kind); const x = secs(a) % 60; const y = secs(b) % 60;
      assert.equal(add ? x + y >= 60 : x < y, over, p.question);
      assert.ok(secs(p.answerText) >= 60, p.answerText);
    }
    const [, a, b] = at('len-add'); const u = a.includes('k') ? 1000 : 10; assert.ok(either(a) % u + either(b) % u > u);
    const [, c, d] = at('len-sub'); const v = c.includes('k') ? 1000 : 10; assert.ok(either(c) % v < either(d) % v);
    assert.ok(clock(P.makeProblem('t-end', rng).answerText)[1] < 3600);
  }
});

test('힌트와 부딪히는 문제는 없다: 1분 40초를 초로, 초바늘이 1이나 12, 보기 셋의 수는 같고 단위만 다름', () => {
  const rng = seeded(11);
  for (let i = 0; i < N; i += 1) {
    assert.notEqual(P.makeProblem('to-sec', rng).answerText, '100초');
    assert.ok(![0, 5].includes(P.makeProblem('hand-five', rng).show.sec));
    for (const kind of ['len-fit', 'time-fit']) { const p = P.makeProblem(kind, rng); assert.equal(new Set([p.answerText, ...p.wrongs.map(w => w.token)].map(t => parseInt(t, 10))).size, 1); assert.ok(!['1cm', '1초'].includes(p.answerText)); }
  }
});

test('한 판: 3·3·3·4문제, 받아올림과 받아내림이 없는 것이 셋에 하나쯤', () => {
  const rng = seeded(13); const count = {};
  for (let i = 0; i < 1000; i += 1) for (const lab of [1, 2, 3, 4]) {
    const r = P.makeRound(lab, rng);
    assert.equal(r.length, lab === 4 ? 4 : 3);
    r.forEach(p => { count[p.kind] = (count[p.kind] || 0) + 1; });
  }
  for (const k of ['t-add', 't-sub']) assert.ok(count[k] > 250 && count[k] < 420, `${k} ${count[k]}`);
  for (const l of [1, 2, 3, 4]) for (const k of P.KINDS[l]) assert.ok(count[k] > 0, k);
  assert.equal(count.stop, 1000);
});

test('초 멈추기 판정: ±1초(0.1초 단위 반올림) 안이면 성공, 빠름·늦음', () => {
  assert.equal(C.judgeSense(10, 9000).ok, true);
  assert.equal(C.judgeSense(10, 11040).ok, true);
  assert.equal(C.judgeSense(10, 11060).ok, false);
  const j = C.judgeSense(10, 8740);
  assert.deepEqual([j.ok, j.early, j.shown, j.diffText], [false, true, '8.7초', '1.3초']);
  assert.equal(C.judgeSense(5, 6200).early, false);
});

// ───────── 화면 ─────────

const live = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
const exact = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent === t).at(-1);
function open(lab, kinds) {
  const pg = unitPage('length_time'); const Q = pg.win.LenTimePractice;
  pg.asks = []; pg.doneCount = 0;
  const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); return ask(ui, o); };
  if (kinds) Q.makeRound = () => kinds.map(k => Q.makeProblem(k));
  pg.now = 0; pg.win.Date = class extends Date { static now() { return pg.now; } };
  pg.box = pg.open(lab);
  return pg;
}
const answer = pg => { const o = pg.asks.at(-1); exact(pg.box, o.answer).click(); };
const stopAt = (pg, ms) => { live(pg.box, '시작').click(); pg.now += ms; live(pg.box, '멈춤').click(); };

test('네 관 모두 연습이 먼저, 2관만 살펴보기가 없고, 첫 판을 끝내면 한 판 더가 나온다', () => {
  for (let lab = 0; lab < 4; lab += 1) {
    const pg = open(lab);
    assert.equal(!!pg.box.querySelector('.mx-peek'), lab !== 1, `${lab + 1}관 살펴보기`);
    assert.equal(pg.asks.length, 1);
    const all = lab === 3 ? 4 : lab === 2 ? 2 : 3;
    for (let i = 0; i < all; i += 1) { assert.equal(pg.asks.length, i + 1); answer(pg); }
    if (lab === 2) { stopAt(pg, 1000); live(pg.box, '다음').click(); }
    assert.ok(pg.box.textContent.includes('한 판 끝!') && live(pg.box, '한 판 더'), `${lab + 1}관`);
  }
});

test('틀리면 힌트와 그림이 먼저, 정답 안내는 도와줘요 뒤, 판 끝에 같은 유형이 다시 나오고 기록이 남는다', () => {
  const pg = open(3, ['to-sec', 't-end']); const L = look(pg.box); const o = pg.asks[0];
  exact(pg.box, o.wrongs[0].token).click();
  assert.deepEqual(L.glow(), []);
  assert.ok(Object.values(o.hints).some(h => L.hint().includes(h)), L.hint());
  assert.ok(pg.box.querySelector('.lt-pack'), '60초 묶음 칸');
  L.help().click();
  assert.deepEqual(L.glow(), [o.answer]);
  answer(pg); answer(pg);
  assert.equal(pg.asks.length, 3); assert.equal(pg.asks[2].kind, 'to-sec');
  assert.ok(pg.box.textContent.includes('한 번 더!'));
  answer(pg);
  assert.ok(pg.box.textContent.includes('한 판 끝!'));
  assert.deepEqual([...new Set(pg.calls.log.map(x => x[1]))], ['g:lt3-to-sec', 'g:lt3-t-end', 'g:lt3-to-sec~2']);
});

test('초 멈추기: 많이 벗어나도 격려 소리·기록·다시 만나기 없이 판이 끝나고, 한 번 더 해 볼 수 있다', () => {
  const pg = open(2, ['stop']); const { target } = pg.box.textContent.match(/(?<target>\d+)초가 되면/).groups;
  assert.equal(live(pg.box, '다음'), undefined);
  stopAt(pg, (Number(target) - 3) * 1000);
  assert.ok(pg.box.textContent.includes('목표보다 3.0초 빨랐어요.'), pg.box.textContent);
  live(pg.box, '한 번 더').click(); pg.now += (Number(target) + 2) * 1000; live(pg.box, '멈춤').click();
  assert.ok(pg.box.textContent.includes('목표보다 2.0초 늦었어요.'));
  assert.equal(pg.box.all(e => e.tag === 'button' && e.textContent.includes('다음 ▶')).length, 1);
  live(pg.box, '다음').click();
  assert.ok(pg.box.textContent.includes('한 판 끝!'));
  assert.equal(pg.calls.encourage, 0); assert.deepEqual(pg.calls.log, []);
});

test('살펴보기: 100초를 60초씩 묶고, 거기서 틀려도 연습 문제에는 적히지 않는다', () => {
  const pg = open(3, ['t-add']); const wrap = pg.box.querySelector('.mx-peek'); wrap.children[0].click(); const inner = wrap.children[1];
  assert.ok(inner.textContent.includes('100초를 60초씩 묶어 볼까요?'));
  assert.ok(!inner.querySelector('.lt-pack').textContent.includes('60초'));
  live(inner, '60초 묶기').click();
  assert.ok(inner.querySelector('.lt-pack').textContent.includes('60초') && inner.textContent.includes('?초'));
  const wrong = inner.all(e => e.tag === 'button' && /분/.test(e.textContent) && e.textContent !== '1분 40초')[0]; wrong.click();
  exact(inner, '1분 40초').click();
  assert.ok(live(inner, '다른 수로'));
  answer(pg);
  assert.ok(pg.box.textContent.includes('한 판 끝!'), '틀린 것이 새지 않아 다시 만나기가 없다');
  assert.deepEqual(pg.calls.log.map(x => x[0]), ['done']);
});

test('1관 그림: 문제에는 자만, 처음 틀린 뒤에 크게 본 자. 0에서 시작하면 끝만, 아니면 시작과 끝', () => {
  for (const [kind, n] of [['read-zero', 1], ['read-off', 2]]) {
    const pg = open(0, [kind]);
    assert.ok(pg.box.querySelector('.lt-ruler-board')); assert.equal(pg.box.querySelector('.lt-zoom'), null);
    exact(pg.box, pg.asks[0].wrongs[0].token).click();
    assert.equal(pg.box.all(e => e.cls.has('lt-zoom-box')).length, n);
  }
});

test('화면 파일: 요정 엔진 → 공용 틀 → 단원 파일 순서, 상대 경로, 인라인 없음, 600줄 이하, 대문 카드 두 곳, 아래 계단', () => {
  const html = read(PAGE);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_practice-tab', 'math_choice-slots', 'length_time-core', 'length_time-practice', 'time_clock-draw', 'length_time-draw', 'length_time-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'length_time');
  const engine = assetTags(html, 'script').find((t) => t.url === '../../core/fairy-engine.js');
  assert.ok(engine && engine.start < html.indexOf('./js/math_explorer-shell.js'), '요정 엔진이 먼저');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_time_clock.css', '../../css/math_length_time.css'], 'length_time');
  assertRelativeAssets(PAGE, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(PAGE, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'length_time');
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, 'on* 속성 없음');
  for (const id of ['mxTabs', 'mxContainer', 'mxDoneCount', 'mxTotal', 'mxProgressFill', 'mxCompleteModal', 'mxCompleteReward', 'mxCompleteClose', 'mxGoQuiz']) {
    assert.ok(html.includes(`id="${id}"`), `#${id}`);
  }
  assert.match(html, /<span id="mxTotal">4<\/span>/, '관 수 표시');
  assert.match(html, /href="length_m\.html"/);
  assert.match(html, /href="time_clock\.html"/);
  for (const f of [...js.filter(j => j.startsWith('length_time')).map((j) => `${JS}${j}.js`), 'kids/css/math_length_time.css', PAGE]) {
    assert.ok(lineCount(read(f)) <= 600, `${f}: ${lineCount(read(f))}줄`);
  }
  const lobby = read('kids/subjects/math/math.html');
  assert.equal(lobby.split('href="length_time.html"').length - 1, 2, '수학 대문 학년별·영역별 두 곳');
});

test('관 파일: 관 4개·퀴즈 학년 단원, innerHTML·기계음·UTC 날짜 없음, 사실과 맞지 않던 행성 축척 없음', () => {
  const src = read(`${JS}length_time-labs.js`);
  assert.match(src, /key: 'lentime3'/);
  assert.match(src, /labs: \[tab1, tab2, tab3, tab4\]/);
  for (const t of ['1관 자로 재기', '2관 단위 바꾸기', '3관 1초 감각', '4관 시간 계산']) assert.ok(src.includes(`title: '${t}'`), '✅가 제목으로 저장됨');
  assert.ok(read('kids/css/math_length_time.css').includes('.mx-theme-lentime3 .mx-btn[hidden] { display: none; }'));
  assert.ok(src.includes("grade: '3-1'") && src.includes("unit: '5. 길이와 시간'"));
  assert.doesNotMatch(src, /innerHTML/);
  assert.doesNotMatch(src, /speechSynthesis/);
  assert.doesNotMatch(src, /toISOString/);
  assert.doesNotMatch(src, /행성|축척/);
});

test('퀴즈 자료: 12제·3지선다·화면과 같은 단원 원문·보기 번호 표현 없음·같은 값 보기 없음', () => {
  const d = JSON.parse(read('scripts/data/curriculum/math_3-1_5.json'));
  assert.equal(d.subject, '수학');
  assert.equal(d.grade, '3-1');
  assert.equal(d.unit, '5. 길이와 시간');
  assert.equal(d.items.length, 12);
  const answers = new Set();
  d.items.forEach((it, i) => {
    assert.equal(it.title.slice(0, 3), `Q${String(i + 1).padStart(2, '0')}`);
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3);
    assert.equal(new Set(it.choices).size, 3, `${it.title}: 보기 중복`);
    assert.ok([1, 2, 3].includes(it.answer), it.title);
    answers.add(it.answer);
    assert.doesNotMatch(it.explanation, /\d번|보기 \d|[①②③④]/, `${it.title}: 보기 번호 표현`);
    assert.match(it.usage, /^3-1 5단원 · /);
    // 「3km 1300m」·「66분 20초」처럼 정답과 값이 같은 다른 꼴 금지
    const parse = [mm, meters, secs].find((f) => { try { it.choices.forEach(f); return true; } catch { return false; } });
    if (parse) assert.equal(new Set(it.choices.map(parse)).size, 3, `${it.title}: 같은 값 보기`);
  });
  assert.equal(answers.size, 3, '정답 번호가 한쪽에 몰리지 않음');
});
