// 2단계 힌트·틀린 유형 다시 만나기를 탐험관 50곳에 (docs/math_help_all_spec.md, 5-2는 docs/math_5-2_move_spec.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './tiny-dom.mjs';
import { page, look, helpUnits, unitPage, read, MATH } from './explorer-page.mjs';

const nz = s => String(s).replace(/\s/g, '');
const FULL = process.env.KIDS_TEST_FULL === '1';
const drill = child => { const pg = page(); pg.win.currentChild = child; return pg.win.MathDrill; };

test('아이별 표: 민수 2단계·둘, 민서 2단계·하나, 표에 없으면 민수와 같음', () => {
  const of = c => { const h = drill(c).help(); return [h.steps, h.again]; };
  assert.deepEqual([of('minsu'), of('minseo'), of('parent'), of(undefined)], [[2, 2], [2, 1], [2, 2], [2, 2]]);
});

test('tells: 정답이 홀로 서 있을 때만 답을 말한 것으로 본다', () => {
  const { tells } = drill();
  const yes = [['구는 꼭짓점이 없어요', '없어요'], ['1t은 1000 kg이에요', '1000kg'], ['반원을 돌리면 구예요', '구'], ['답은 나', '나'], ['× 1/2이에요', '1/2'], ['60분이 아니라 100분', '100분'], ['0은 그대로', '0'], ['가 + 나', '나'], ['1m 자', '1m'], ['가는 변', '가']];
  const no = [['원의 중심을 지나는지 봐요', '나'], ['기준량으로 나눠요', '나'], ['가장 긴 것', '가'], ['100을 더해요', '10'], ['110분', '10분'], ['3.5를 봐요', '3'], ['1/3을 봐요', '1'], ['1/3을 봐요', '3'], ['', '3'], ['글', ''], ['글', undefined], ['(x) [y]', '(z)'], ['1mm예요', '1m'], ['3kg', 'g'], ['10,000', '10'], ['1,000', '000'], ['가로 길이', '가']];
  for (const [t, a] of yes) assert.ok(tells(t, a), `${t} ← ${a}`);
  for (const [t, a] of no) assert.ok(!tells(t, a), `${t} ← ${a}`);
});

test('sameKind: ① 새 정답 → ② 정답만 같은 새 문제 → ③ 같은 문제, 잘못 고른 답이 정답인 문제는 내지 않는다', () => {
  const { sameKind } = drill();
  const P = (n, answerText, more) => ({ kind: 'k', n, answerText, ...more });
  const p = P(1, '3 개'); const other = { kind: 'o', n: 9, answerText: '9' };
  const pick = (pool, entry = {}, used = [p, other]) => sameKind(() => pool, { p, ...entry }, used);
  assert.equal(pick([other, P(2, '3개'), P(3, '5개'), P(4, '7개')], { picked: '5 개', answer: '3개' }).n, 4);
  assert.equal(pick([P(7, '3개'), P(8, '6개')], { picked: '2', answer: '1' }).n, 8, '첫 질문을 틀려도 마지막 정답까지 다르게');
  assert.equal(pick([P(3, '5개'), P(2, '3개')], { picked: '5개', answer: '3개' }).n, 2);
  const same = pick([P(3, '5개'), P(1, '3 개')], { picked: '5개', answer: '3개' });
  assert.ok(same !== p && same.n === 1, '③은 복사한 같은 문제');
  assert.equal(sameKind(() => [], { p }, [other, p]), null, '바로 앞에서 푼 문제는 그대로 또 내지 않는다');
  assert.equal(sameKind(() => [{ n: 2 }], { p: { n: 1 } }, []), null, 'kind 없음');
  const zero = { kind: 'k', answer: 0 };
  assert.equal(sameKind(() => [{ kind: 'k', answer: 0, n: 1 }, { kind: 'k', answer: 2 }], { p: zero }, [zero]).answer, 2, '0도 정답');
  const steps = P(5, undefined, { steps: [{ answerText: '4' }, { answerText: '1' }] });
  assert.equal(pick([steps, P(6, '8')], { picked: '1', answer: '3개' }).n, 6, '질문이 여럿이면 어느 답과도 겹치지 않게');
  let calls = 0;
  sameKind(() => { calls += 1; return []; }, { p }, [p]);
  assert.equal(calls, 40);
  const t0 = Date.now();
  sameKind(() => { const t = Date.now(); while (Date.now() - t < 60); return []; }, { p }, [p, other]);
  assert.ok(Date.now() - t0 < 400, '오래 걸리는 판은 0.2초쯤에서 멈춘다');
});

test('풀이 없는 문제: 첫 힌트가 답을 말하면 가리고, 두 번째에 그 힌트를 되살린다', () => {
  const open = hint => { const pg = page(); let box; pg.win.MathExplorer.mount({ key: 'k', labs: [{ title: '관', render: (c, ctx) => { box = ctx.ui.choiceQuestion({ question: 'q', choices: ['구', '원뿔', '원기둥'], answer: 0, hint }); c.appendChild(box); } }] }); return look(box); };
  const v = open('반원을 돌리면 구예요');
  v.btn('원뿔').click();
  assert.deepEqual([v.hint(), v.glow()], ['💡 고른 보기를 하나 뺐어요. 남은 것에서 다시 골라 봐요.', []]);
  v.help().click();
  assert.deepEqual([v.hint(), v.glow()], ['💡 반원을 돌리면 구예요. 반짝이는 보기를 눌러 봐요.', ['구']]);
  const w = open(i => ['', '첫 글이에요.', '둘째 글이에요.'][i]);
  w.btn('원뿔').click(); w.btn('원기둥').click();
  assert.equal(w.hint(), '💡 둘째 글이에요. 반짝이는 보기를 눌러 봐요.');
});

test('판 밖의 오답은 앞 문제에 적히지 않는다: 관을 옮기면 비우고, 기록에 ~2도 붙지 않는다', () => {
  const pg = page(); const D = pg.win.MathDrill; let ctx, tabs = [];
  const asked = [];
  const round = (box, c) => { ctx = c; D.rounds(box, c, { counterKey: 'k', makeRound: () => [{ kind: 'a', n: pg.win.Math.random() }], renderProblem: (b, p, next) => { asked.push(D.track('k', p.kind)); b.appendChild(c.ui.button('틀림', '', () => c.encourage())); b.appendChild(c.ui.button('맞힘', '', next)); } }); };
  pg.win.MathExplorer.mount({ key: 'k', labs: [{ title: '하나', render: (b, c) => { tabs[0] = b; round(b, c); } }, { title: '놀이', render: (b, c) => { D.track('k', 'bingo').wrong('x'); c.encourage(); } }] });
  const press = t => tabs[0].all(e => e.tag === 'button' && e.textContent === t).at(-1).click();
  press('틀림'); press('맞힘'); // 다시 만난 문제가 열림
  assert.equal(asked.length, 2);
  asked[1].wrong('y');
  ctx.goNext();
  assert.deepEqual(pg.calls.log.map(x => x[1]), ['g:k-a~2', 'g:k-bingo']);
});

// 첫 힌트가 답을 말해 가려지는 자리. 새로 늘면 힌트가 없어진 것이니 글을 고치거나, 우연이면 여기에 더한다
const MASKED = `circle_area est-dia/mul, circle_area est-dia/sub3, cylinder cyl-len/count-slip, cylinder cyl-len/r-double,
  cylinder sph-len/count-slip, cylinder sph-len/sr-double, cylinder sph-len/sr-same, cylinder turn-sph/ts-quarter,
  decimal_div2 round-0/ceil, decimal_div2 round-0/trunc, fraction_add sum-one/keep-improper, fraction_group conv-mixed/rem-instead,
  fraction_group to-whole/den-only, number_three see-read/read-one-prefix, shape_kinds tan-piece/tan-piece, space_solid dir-view/as-side,
  space_solid layer-at/exactly, space_solid layer-at/floor-only, space_solid layer-at/sum-up, table_graph which-easy/mix-tool:1,
  various_graph pie-ticks/pct-as-ticks`.split(/,\s+/);

const units = helpUnits();
// 부품은 실었지만 아직 rounds로 옮기지 않은 화면: 3지선다 2단계 힌트만 켜짐 (자기 차례에 뺀다)
const NO_ROUNDS = ['cuboid_cube'];
test('켜지는 화면은 50곳이고, 옛 탐험관은 부품이 없어 1단계 그대로', () => {
  assert.equal(units.length, 50);
  assert.ok(NO_ROUNDS.every(u => units.includes(u)));
  for (const u of ['congruence_symmetry']) assert.ok(!read(`${MATH}${u}.html`).includes('src="./js/math_explorer-ladder'));
});

const NEAR = ['average_probability']; // 답이 굳은 유형은 옆 유형도 다시 낸다 (math-average.test.mjs)
const seenMasked = new Set();
for (const unit of units) {
  test(`${unit}: 관마다 문제와 다시 낼 문제가 오류 없이 그려지고, 첫 힌트에 답이 없다`, () => {
    const pg = unitPage(unit); const D = pg.win.MathDrill;
    const rounds = D.rounds; const ask = D.ask; let asks = null; let opts = null; let ctx = null;
    D.ask = (ui, o) => { if (asks) asks.push(o); return ask(ui, o); };
    D.rounds = (box, c, o) => { opts = o; ctx = c; return rounds(box, c, o); };
    let again = 0;
    let found = 0;
    const draw = p => { asks = []; opts.renderProblem(new El('div'), p, () => {}, false, { add() {}, view: () => new El('span') }); const a = asks; asks = null; return a; };
    pg.config.labs.forEach((_, i) => {
      opts = null; pg.open(i);
      if (!opts) return;
      found += 1;
      for (let n = 0; n < (FULL ? 8 : 2); n += 1) {
        const list = opts.makeRound();
        for (const p of list) {
          const tag = `${unit} ${i + 1}관 ${p.kind}`;
          const [a] = draw(p);
          const entry = { p, missed: true };
          if (a) { entry.picked = a.wrongs[0].token; entry.answer = a.answer; }
          const q = opts.makeAgain ? opts.makeAgain(p, list, entry) : D.sameKind(opts.makeRound, entry, list);
          if (!q) { assert.equal(list.at(-1), p, `${tag} 다시 낼 문제 없음`); continue; }
          again += 1;
          if (!NEAR.includes(unit)) assert.equal(q.kind, p.kind, tag);
          if (a && !opts.makeAgain) assert.notEqual(nz(q.answerText), nz(entry.picked), `${tag} 잘못 고른 답이 정답`);
          for (const o of [a, draw(q)[0]]) {
            if (!o) continue;
            for (const w of o.wrongs) if (D.tells((o.hints && o.hints[w.mistake]) || o.hint, o.answer)) seenMasked.add(`${unit} ${o.kind}/${w.mistake}`);
          }
        }
      }
    });
    if (NO_ROUNDS.includes(unit)) assert.equal(found, 0, `${unit}: rounds로 옮겼으면 NO_ROUNDS에서 뺀다`);
    else assert.ok(again > 0, unit);
  });
}

test('가려지는 첫 힌트가 새로 늘지 않았다', () => {
  assert.deepEqual([...seenMasked].filter(k => !MASKED.includes(k)).sort(), []);
});
