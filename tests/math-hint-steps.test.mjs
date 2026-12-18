// 탐험관 2단계 힌트 (docs/interactive_phase2_spec.md): 첫 오답 = 힌트만, [도와줘요]나 다음 오답 = 정답 반짝임 + 풀이
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { El, store } from './tiny-dom.mjs';

const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const JS = 'kids/subjects/math/js/';
const tick = () => new Promise(r => setTimeout(r, 0));
const nz = s => String(s).replace(/\s/g, '');
const BASE = '고른 보기를 하나 뺐어요. 남은 것에서 다시 골라 봐요.';

function page({ log = true, quizItems = [], ladder = true } = {}) {
  const calls = { say: [], encourage: 0, log: [], grant: 0 };
  const nodes = {};
  const track = key => ({ wrong: t => calls.log.push(['wrong', key, String(t)]), hint: () => calls.log.push(['hint', key]), done: () => calls.log.push(['done', key]) });
  const win = {
    localStorage: store(), console, setTimeout, Math,
    speakFairyTTS: t => calls.say.push(t), fairyPraise() {}, fairyReward() {}, fairyEncourage: () => { calls.encourage += 1; },
    grantRewardAndShowUI: async () => { calls.grant += 1; return true; }, MinminRewardGrant: {},
    fetch: async () => ({ ok: true, json: async () => ({ results: quizItems }) }),
    document: {
      readyState: 'complete', head: new El('head'),
      createElement: t => new El(t), createElementNS: (n, t) => new El(t),
      createTextNode: t => { const e = new El('#text'); e._t = t; return e; },
      querySelector: () => null,
      getElementById: id => { if (id === 'mx-ladder-style') return null; if (!nodes[id]) { nodes[id] = new El('div'); nodes[id].root = true; } return nodes[id]; }
    }
  };
  if (log) win.LearningLog = { keyFor: (p, id) => p + ':' + id, question: o => track(o.key), itemTracker: o => track(o.key) };
  win.window = win;
  vm.createContext(win);
  const run = f => vm.runInContext(read(f), win, { filename: f });
  for (const f of ['shell', 'quiz', ...(ladder ? ['ladder'] : [])]) run(`${JS}math_explorer-${f}.js`);
  return { win, calls, nodes, run };
}

// 관 하나짜리 화면을 열고 그 관의 ctx로 상자를 만든다
function open(pg, hintSteps, make) {
  let box;
  pg.win.MathExplorer.mount({ key: 'k', hintSteps, labs: [{ title: '관', render: (c, ctx) => { box = make(ctx); c.appendChild(box); } }] });
  return look(box);
}
function look(box) {
  const btn = t => box.all(e => e.tag === 'button' && e.textContent.includes(t))[0];
  return {
    box, btn, help: () => btn('도와줘요'),
    hint: () => { const h = box.querySelector('.mx-hint'); return h.hidden ? '' : h.textContent; },
    glow: () => box.all(e => e.cls.has('mx-glow')).map(e => e.textContent)
  };
}
const Q = (over = {}) => ({ question: '1시간 15분은 몇 분?', choices: ['75분', '115분', '16분'], answer: 0, hint: '1시간은 60분이에요', explain: '60분에 15분을 더해 75분이에요.', ...over });

test('첫 오답은 힌트와 [도와줘요]만, 버튼을 누르면 반짝임·풀이가 한 번 열린다', () => {
  const pg = page(); let helped = 0, solved = 0;
  const said = [];
  const v = open(pg, 2, ctx => ctx.ui.choiceQuestion(Q({ sayHint: t => said.push(t), onHelp: () => { helped += 1; }, onSolved: () => { solved += 1; } })));
  assert.equal(v.help().hidden, true);
  v.btn('115분').click();
  assert.deepEqual([v.hint(), v.glow(), v.help().hidden, helped], ['💡 1시간은 60분이에요', [], false, 0]);
  v.btn('115분').click(); // 꺼진 보기는 다시 눌러도 다음 단계로 가지 않는다
  assert.deepEqual([v.glow(), pg.calls.encourage], [[], 1]);
  v.help().click(); v.help().click();
  assert.deepEqual([v.hint(), v.glow(), v.help().hidden, helped], ['💡 60분에 15분을 더해 75분이에요.', ['75분'], true, 1]);
  assert.equal(pg.calls.encourage, 1, '도움을 청한 것은 오답이 아니다');
  v.btn('75분').click();
  assert.deepEqual([solved, v.glow(), v.hint()], [1, [], '✨ 60분에 15분을 더해 75분이에요.']);
  assert.deepEqual(said, ['1시간은 60분이에요', '60분에 15분을 더해 75분이에요.']);
});

test('두 번째 오답도 풀이로, 스스로 고치면 버튼이 사라지고 반짝임 없이 끝난다', () => {
  let helped = 0;
  const make = ctx => ctx.ui.choiceQuestion(Q({ onHelp: () => { helped += 1; } }));
  const a = open(page(), 2, make);
  a.btn('115분').click(); a.btn('16분').click();
  assert.deepEqual([a.glow(), helped, a.help().hidden], [['75분'], 1, true]);
  const b = open(page(), 2, make);
  b.btn('16분').click(); b.btn('75분').click();
  assert.deepEqual([b.help().hidden, b.glow(), helped], [true, [], 1]);
  b.help().click();
  assert.equal(b.hint(), '✨ 60분에 15분을 더해 75분이에요.');
  const c = open(page(), 2, make);
  c.btn('75분').click();
  assert.deepEqual([c.help().hidden, helped], [true, 1]);
});

test('보기가 둘이면 바로 풀이, 힌트나 풀이가 비면 기본 글', () => {
  const a = open(page(), 2, ctx => ctx.ui.choiceQuestion(Q({ choices: ['75분', '115분'] })));
  a.btn('115분').click();
  assert.deepEqual([a.glow(), a.help().hidden], [['75분'], true]);
  const b = open(page(), 2, ctx => ctx.ui.choiceQuestion(Q({ hint: '', explain: '' })));
  b.btn('115분').click();
  assert.equal(b.hint(), '💡 ' + BASE);
  b.help().click();
  assert.equal(b.hint(), '💡 반짝이는 보기를 눌러 볼까요?');
});

test('켜지 않은 화면은 지금 그대로: 첫 오답에 힌트와 반짝임, [도와줘요] 없음, 새로 읽지 않음', () => {
  for (const [steps, ladder] of [[undefined, true], [1, true], [2, false]]) { // 계단 부품이 없는 화면도 1단계로
    const said = [];
    const v = open(page({ ladder }), steps, ctx => ctx.ui.choiceQuestion(Q({ sayHint: t => said.push(t) })));
    v.btn('115분').click();
    assert.deepEqual([v.hint(), v.glow(), v.help(), said.length], ['💡 1시간은 60분이에요', ['75분'], undefined, 0]);
    const w = open(page({ ladder }), steps, ctx => ctx.ui.choiceQuestion(Q({ hint: '' })));
    w.btn('115분').click();
    assert.equal(w.hint(), '💡 반짝이는 보기를 다시 살펴볼까요?');
  }
});

const ASK = say => ({
  question: '문제', answer: '75분', wrongs: [{ token: '115분', mistake: 'h' }, { token: '16분', mistake: 'x' }], hints: { h: '1시간은 60분이에요' },
  explain: '풀이예요', prefix: 'k', kind: 'a', say, sayHint: true, ladder: { title: '계단', body: '본문', question: Q() }
});

test('MathDrill.ask: 단계마다 한 번씩만 읽고, 힌트 기록은 풀이까지 갔을 때 한 번, 계단 버튼은 [도와줘요] 뒤', () => {
  for (const log of [true, false]) {
    const pg = page({ log }); const said = [];
    const v = open(pg, 2, ctx => pg.win.MathDrill.ask(ctx.ui, ASK(t => said.push(t))));
    v.btn('16분').click(); // 유형 힌트가 없는 오답 → 기본 글
    assert.equal(v.hint(), '💡 ' + BASE);
    const order = v.box.children.map(c => c.textContent);
    assert.ok(order.findIndex(t => t.includes('도와줘요')) < order.findIndex(t => t.includes('계단 다시 보기')));
    v.btn('115분').click(); v.btn('75분').click();
    assert.deepEqual(said, ['문제', BASE, '풀이예요']);
    if (log) assert.deepEqual(pg.calls.log.map(x => x[0]), ['wrong', 'wrong', 'hint', 'done']);
  }
  const pg = page(); const said = [];
  const old = open(pg, 1, ctx => pg.win.MathDrill.ask(ctx.ui, ASK(t => said.push(t))));
  old.btn('115분').click();
  assert.deepEqual([said, old.glow()], [['문제', '1시간은 60분이에요'], ['75분']]);
});

const rt = t => ({ type: 'rich_text', rich_text: [{ plain_text: t }] });
const notion = over => [{ id: '0'.repeat(32), properties: { 제목: { type: 'title', title: [{ plain_text: 'Q01' }] }, '퀴즈 질문': rt('1시간 15분은 몇 분?'), '보기 1~4': rt('75분\n115분\n16분'), 정답: { number: 1 }, 해설: rt('75분이에요'), ...over } }];

test('퀴즈: 노션 힌트 칸은 2단계 화면만 쓰고, 칸이 없거나 비어도 해설을 먼저 보이지 않는다', async () => {
  const run = async (hintSteps, over, sayQuestion, more) => {
    const pg = page({ quizItems: notion(over) });
    let ctx;
    pg.win.MathExplorer.mount({ key: 'k', hintSteps, labs: [{ title: '관', render: (c, x) => { ctx = x; } }] });
    const box = new El('div'); box.root = true;
    pg.win.MathExplorerQuiz.create({ grade: '2-2', unit: 'u', sayQuestion, ...more }).render(box, ctx);
    await tick(); await tick(); await tick();
    const v = look(box);
    v.btn('115분').click();
    return { v, pg };
  };
  let r = await run(2, { 힌트: rt('1시간을 먼저 바꿔요') }, true);
  assert.deepEqual([r.v.hint(), r.v.glow()], ['💡 1시간을 먼저 바꿔요', []]);
  r.v.help().click(); r.v.btn('75분').click();
  assert.deepEqual(r.pg.calls.log.map(x => x[0]), ['wrong', 'hint', 'done']);
  assert.deepEqual(r.pg.calls.say.slice(-3), ['1시간 15분은 몇 분?', '1시간을 먼저 바꿔요', '75분이에요']);
  for (const over of [{}, { 힌트: rt('') }]) {
    r = await run(2, over, false); // 읽는 것은 퀴즈 첫인사 하나뿐
    assert.deepEqual([r.v.hint(), r.v.glow(), r.pg.calls.say.length], ['💡 ' + BASE, [], 1]);
  }
  r = await run(2, { 힌트: rt('3 + 5를 봐요') }, true, { speakText: t => t.replace('+', '더하기') });
  assert.equal(r.pg.calls.say.at(-1), '3 더하기 5를 봐요', '읽기용 글 변환은 힌트에도');
  r = await run(undefined, { 힌트: rt('1시간을 먼저 바꿔요') }, true);
  assert.deepEqual([r.v.hint(), r.v.glow(), r.v.help()], ['💡 힌트: 75분이에요', ['75분'], undefined]);
  assert.deepEqual(r.pg.calls.say.slice(-1), ['1시간 15분은 몇 분?']);
});

test('5분 퀘스트에는 노션 힌트 칸이 넘어가지 않는다(해설 그대로)', () => {
  assert.doesNotMatch(read('kids/subjects/quest/quest-math-units.js'), /\.hint\b/);
});

// ── 시각과 시간 ──
function clockPage() {
  const pg = page();
  const clocks = [];
  const made = () => ({ el: new El('div') });
  pg.win.ClockDraw = { clock: o => { const p = { h: o.h, m: o.m }; const c = { el: new El('div'), get: () => p, set: (h, m) => { p.h = h; p.m = m; }, lock() {} }; if (o.draggable) clocks.push(c); return c; }, timeBar: made, dayBar: made, calendar: made };
  pg.run(`${JS}time_clock-core.js`);
  const mount = pg.win.MathExplorer.mount;
  pg.win.MathExplorer.mount = c => { pg.config = c; };
  pg.run(`${JS}time_clock-labs.js`);
  pg.win.MathExplorer.mount = mount;
  return { ...pg, clocks, C: pg.win.TimeClockCore, L: pg.win.TimeClockLabs };
}

test('시각과 시간: 첫 힌트에 정답이 없다 (1~5관 유형마다 300문제 이상, 계단 카드 포함)', () => {
  const pg = clockPage();
  assert.equal(pg.config.hintSteps, 2);
  const count = {};
  for (let lab = 1; lab <= 5; lab += 1) {
    for (let i = 0; i < 400; i += 1) {
      for (const p of pg.C.makeRound(lab, Math.random)) {
        count[p.kind] = (count[p.kind] || 0) + 1;
        const hints = pg.L.hintsFor(p);
        for (const w of pg.C.wrongChoices(p)) {
          const h = hints[w.mistake];
          assert.ok(h, `${p.kind} ${w.mistake}: 유형 힌트 없음`);
          assert.ok(!nz(h).includes(nz(p.answerText)), `${p.kind} 「${p.question}」 답 ${p.answerText} ← ${h}`);
        }
      }
    }
  }
  for (const [k, n] of Object.entries(count)) assert.ok(n >= 300, `${k} ${n}`);
  for (const { question: q } of pg.L.ladders) assert.ok(!nz(q.hint || '').includes(nz(q.choices[q.answer])));
  const quiz = JSON.parse(read('scripts/data/curriculum/math_2-2_4.json')).items; // 힌트는 노션 칸을 만든 뒤 채운다
  for (const q of quiz) assert.ok(!nz(q.hint || '').includes(nz(q.choices[q.answer - 1])), q.title);
});

test('긴바늘 맞추기(set5): 첫 오답은 세는 법, 같은 자리에서 또 누르면 그대로, 다음 오답은 바늘 자리', () => {
  const pg = clockPage();
  const round = pg.C.makeRound;
  pg.C.makeRound = () => { let l; do { l = round(1, Math.random).filter(p => p.kind === 'set5'); } while (!l.length || l[0].m < 15); return l; };
  let c;
  pg.win.MathExplorer.mount({ key: 'time2', hintSteps: 2, labs: [{ title: '관', render: (box, ctx) => { c = box; pg.config.labs[0].render(box, ctx); } }] });
  const v = look(c); const clk = pg.clocks[0];
  const m = pg.C.makeRound && Number(/(\d+)분/.exec(c.querySelector('.mx-question').textContent)[1]);
  const done = () => v.btn('다 됐어요').click();
  const log = () => pg.calls.log.map(x => x[0]);
  done(); done();
  assert.deepEqual([v.hint(), v.help().hidden, log()], ['💡 숫자 한 칸이 5분이에요. 5씩 세어 봐요', false, ['wrong']]);
  clk.set(1, 5); done();
  assert.match(v.hint(), new RegExp(`긴바늘이 ${m / 5}[을를] 가리켜야 해요`));
  assert.deepEqual([v.help().hidden, log()], [true, ['wrong', 'wrong', 'hint']]);
  clk.set(1, m); done();
  assert.deepEqual([log().slice(-1), v.hint().startsWith('✨')], [['done'], true]);
});
