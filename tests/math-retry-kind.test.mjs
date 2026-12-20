// 틀린 유형 다시 만나기 (docs/math_retry_kind_spec.md): 처음에 틀린 유형을 판 끝에 다른 숫자로, 많아야 두 문제
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './tiny-dom.mjs';
import { page, look, clockPage } from './explorer-page.mjs';

const nz = s => String(s).replace(/\s/g, '');
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

test('pickAgain: 틀린 순서대로 정한 수까지, 낼 것이 없으면 건너뛰고, 이미 고른 문제도 겹치지 않게 넘긴다', () => {
  const { pickAgain } = page().win.MathDrill;
  const run = (missed, none = [], max = 2) => {
    const list = ['a', 'b', 'c'].map(id => ({ p: { id }, missed: missed.includes(id) || undefined }));
    const usedLens = [];
    const out = pickAgain(list, ({ p }, used) => { usedLens.push(used.length); if (none === 'throw') throw Error('x'); return none.includes(p.id) ? null : { id: p.id + '2' }; }, max);
    return [[...out].map(p => p.id).join(), usedLens.join()];
  };
  assert.deepEqual(run(''), ['', '']);
  assert.deepEqual(run('a'), ['a2', '3']);
  assert.deepEqual(run('b'), ['b2', '3']);
  assert.deepEqual(run('c'), ['c2', '3']);
  assert.deepEqual(run('ac'), ['a2,c2', '3,4']);
  assert.deepEqual(run('abc'), ['a2,b2', '3,4']);
  assert.deepEqual(run('abc', ['a']), ['b2,c2', '3,3,4']);
  assert.deepEqual(run('a', ['a']), ['', '3']);
  assert.deepEqual([run('abc', [], 1), run('abc', [], 0)[0], run('a', 'throw')[0]], [['a2', '3'], '', '']);
});

test('makeAgain: 15개 유형 모두 같은 것을 배우는 새 문제, 정답도 다르고, 첫 힌트에 정답이 없다', () => {
  const { C, L } = clockPage();
  const count = {};
  const key = p => JSON.stringify([p.kind, p.question, p.fact, p.h, p.m, p.answerText]);
  for (let lab = 1; lab <= 5; lab += 1) {
    for (let i = 0; i < 400; i += 1) {
      const list = C.makeRound(lab, Math.random);
      for (const p of list) {
        const q = C.makeAgain(p, list, Math.random);
        const tag = `${p.kind} 「${p.question}」 → `;
        assert.ok(q, tag + '없음');
        count[p.kind] = (count[p.kind] || 0) + 1;
        assert.ok(q !== p && q.kind === p.kind, tag);
        const asIs = p.kind === 'month-days' && (p.month === 0 || p.month === 2);
        if (asIs) assert.equal(key(q), key(p));
        else assert.ok(!list.some(x => key(x) === key(q)), tag + '이번 판에 나온 문제');
        if (p.kind !== 'month-days') assert.notEqual(q.answerText, p.answerText, tag);
        if (p.kind === 'before') assert.equal(q.dir, p.dir);
        if (p.kind === 'cal-week') assert.equal(q.dir === 'before', p.dir === 'before');
        if (p.kind === 'min-to-h') assert.equal(q.min >= 100, p.min >= 100);
        if (p.kind === 'day-hours') assert.equal(q.d, 1);
        if (p.kind === 'month-days' && !asIs) assert.ok(q.month !== p.month && MONTH_DAYS[q.month - 1] === MONTH_DAYS[p.month - 1], tag + q.question);
        const wrongs = C.wrongChoices(q);
        assert.equal(new Set([q.answerText, ...wrongs.map(w => w.text)]).size, 3, tag + '보기 셋');
        // 첫 힌트에 정답 없음(2단계 힌트 시험과 같은 규칙), 틀린 생각 그대로면 다시 만난 문제도 틀린다
        const hints = L.hintsFor(q);
        for (const w of wrongs) assert.ok(hints[w.mistake] && !nz(hints[w.mistake]).includes(nz(q.answerText)), tag + w.mistake);
        const has = m => wrongs.some(w => w.mistake === m);
        for (const m of ['hundred-hour', 'hundred-split', 'ampm-swap']) if (C.wrongChoices(p).some(w => w.mistake === m)) assert.ok(has(m), tag + m);
        if (p.answerText === '30일' && p.kind === 'month-days') assert.equal(q.answerText, '30일'); // 늘 31일이라고 해도 또 틀린다
      }
    }
  }
  assert.equal(Object.keys(count).length, 15);
  for (const [k, n] of Object.entries(count)) assert.ok(n >= 300, `${k} ${n}`);
});

test('makeAgain: 맞는 문제를 못 찾으면 null (화면은 그 유형을 건너뜀)', () => {
  const { C } = clockPage();
  const all = [1, 2, 3, 4].map(n => ({ kind: 'week-days', n, answerText: n * 7 + '일' }));
  assert.equal(C.makeAgain(all[0], all, Math.random), null);
});

// 공용 진행기: 문제마다 [맞힘]·[틀림] 버튼만 있는 화면
function roundsPage(opt = {}) {
  const pg = page(); const c = { complete: 0 }; const asked = [];
  const box = new El('div'); box.root = true; let done = false;
  const ui = pg.win.MathExplorer.makeUi(() => {}, () => {}, () => {}, {});
  pg.win.currentChild = opt.child;
  pg.win.MathDrill.rounds(box, { ui, complete: () => { c.complete += 1; done = true; }, isDone: () => done || Boolean(opt.done) }, {
    counterKey: 'k', perReward: 6, makeRound: () => ['a', 'b', 'c'].map(id => ({ id })),
    again: opt.off ? 0 : undefined, makeAgain: p => ({ id: p.id + '2' }),
    renderProblem: (b, p, next, extra, counter) => {
      asked.push(p.id);
      b.appendChild(ui.button('틀림', '', () => pg.win.MathDrill.missed()));
      b.appendChild(ui.button('맞힘', '', () => { if (extra) counter.add(); next(); }));
    }
  });
  const last = t => box.all(e => e.tag === 'button' && e.textContent === t).at(-1);
  const play = plan => { for (const ch of plan) { if (ch === 'x') last('틀림').click(); last('맞힘').click(); } };
  return { box, asked, c, play, text: () => box.textContent, last, again: () => box.all(e => e.cls.has('mx-again')).map(e => e.textContent) };
}

test('rounds: 다 맞히면 3문제, 틀리면 이어서 나오고 완료와 「한 판 끝!」은 맨 끝에 한 번, 또 틀려도 더 없음', () => {
  let r = roundsPage(); r.play('ooo');
  assert.deepEqual([r.asked.join(), r.c.complete, r.again()], ['a,b,c', 1, []]);
  r = roundsPage(); r.play('xox');
  assert.deepEqual([r.asked.join(), r.c.complete, r.text().includes('한 판 끝!')], ['a,b,c,a2', 0, false]);
  r.play('ox');
  assert.deepEqual([r.asked.join(), r.c.complete, r.text().split('한 판 끝!').length - 1], ['a,b,c,a2,c2', 1, 1]);
  assert.deepEqual(r.again(), ['🔁 한 번 더!', '🌱 이번에는 한 번에!', '🔁 한 번 더!']); // 또 틀린 문제에는 말을 더하지 않는다
  r.last('🔁 한 판 더').click(); r.play('oox'); r.play('o');
  assert.deepEqual([r.asked.slice(5).join(), r.c.complete], ['a,b,c,c2', 1]);
  assert.ok(r.text().includes('오늘 더 푼 문제 4개'), r.text());
});

test('rounds: 민서는 하나만, again 0인 화면은 틀려도 예전처럼 3문제', () => {
  const m = roundsPage({ child: 'minseo' }); m.play('xxxo');
  assert.deepEqual([m.asked.join(), m.c.complete], ['a,b,c,a2', 1]);
  const r = roundsPage({ off: true }); r.play('xxx');
  assert.deepEqual([r.asked.join(), r.c.complete, r.again()], ['a,b,c', 1, []]);
});

// 실제 시각과 시간 화면
function openLab(num, first, log = true) {
  const pg = clockPage({ log });
  const round = pg.C.makeRound;
  const list = [];
  pg.C.makeRound = () => { let l; do { l = round(num, Math.random); } while (!first(l)); list.push(...l); return l; };
  const again = pg.C.makeAgain;
  pg.C.makeAgain = (...a) => { const q = again(...a); if (q) list.push(q); return q; };
  let c;
  pg.win.MathExplorer.mount({ key: 'time2', labs: [{ title: '관', render: (b, ctx) => { c = b; pg.config.labs[num - 1].render(b, ctx); } }] });
  const steps = () => c.all(e => e.cls.has('mx-step-box'));
  const solve = (i, miss) => {
    const p = list[i]; const v = look(steps()[i]);
    if (p.kind === 'set5' || p.kind === 'set1') {
      const clk = pg.clocks.at(-1);
      if (miss) v.btn('다 됐어요').click();
      clk.set(p.h, p.m); v.btn('다 됐어요').click();
      return;
    }
    const pick = t => steps()[i].all(e => e.tag === 'button' && e.textContent === t)[0].click();
    if (miss) pick(pg.C.wrongChoices(p)[0].text);
    pick(p.answerText);
  };
  return { pg, list, steps, solve, text: () => c.textContent, log: () => pg.calls.log.map(x => x[0] + ' ' + x[1].replace(/^.*time2-/, '')) };
}

test('시각과 시간 3관: 첫째를 틀리면 같은 유형이 다시 나오고 기록은 ~2로 따로', () => {
  const r = openLab(3, () => true);
  r.solve(0, true); r.solve(1); r.solve(2);
  assert.equal(r.steps().length, 4);
  assert.equal(r.list[3].kind, 'h-to-min');
  assert.ok(r.steps()[3].textContent.startsWith('🔁 한 번 더!'));
  assert.ok(!r.text().includes('한 판 끝!'));
  r.solve(3);
  assert.ok(r.steps()[3].textContent.endsWith('🌱 이번에는 한 번에!') && r.text().includes('한 판 끝!'));
  assert.deepEqual(r.log(), ['wrong h-to-min', 'done h-to-min', 'done min-to-h', 'done elapsed', 'done h-to-min~2']);
});

test('시각과 시간 1관: 시계 맞추기를 틀려도 다시 나온다 (학습기록이 없는 화면에서도)', () => {
  for (const log of [true, false]) {
    const r = openLab(1, l => l[2].m >= 10, log);
    r.solve(0); r.solve(1); r.solve(2, true);
    assert.equal(r.steps().length, 4);
    assert.equal(r.list[3].kind, 'set5');
    r.solve(3, true);
    assert.ok(!r.steps()[3].textContent.includes('🌱'));
    assert.ok(r.text().includes('한 판 끝!'));
    assert.deepEqual(r.log().slice(-4), log ? ['wrong set5', 'done set5', 'wrong set5~2', 'done set5~2'] : []);
  }
});
