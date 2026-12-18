// 5-2 소수의 곱셈 탐험관을 새 부품으로 (docs/math_5-2_move_spec.md): 문제·보기·힌트, 접힌 살펴보기, 6관 소수점 찍기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El, store } from './tiny-dom.mjs';
import { page, look, unitPage, read, JS } from './explorer-page.mjs';

const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const core = () => { const pg = page(); for (const f of ['math_choice-slots', 'decimal_multiplication-core', 'decimal_multiplication-practice']) pg.run(`${JS}${f}.js`); return pg.win; };
const num = t => parseFloat(t);
const btns = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && e.textContent.includes(t));
const press = (box, t) => btns(box, t).at(-1).click();

test('연습 문제: 정답은 실제 곱, 보기 셋은 값도 다르고, 정답 자리가 고르고, 첫 힌트는 짧고 답이 없다', () => {
  const W = core(); const P = W.DecimalPractice; const C = W.DecimalCore; const T = W.MathDrill.tells;
  const least = { 'cmp-eq': 8, 'll-zero': 20, 'gg-zero': 20, 'll-cell': 45, 'll-calc': 45 };
  for (const kinds of Object.values(P.KINDS)) for (const kind of kinds) {
    const pos = [0, 0, 0]; const seen = new Set();
    for (let s = 1; s <= 600; s += 1) {
      const p = P.makeProblem(kind, seeded(s)); const tag = `${kind} 「${p.question}」`;
      const all = [p.answerText, ...p.wrongs.map(w => w.token)];
      seen.add(`${p.a.int}/${p.a.places} ${p.b.int}/${p.b.places}`);
      assert.equal(p.kind, kind);
      assert.equal(new Set(all).size, 3, `${tag} ${all}`);
      if (p.order) {
        assert.deepEqual([...p.order].sort(), [...all].sort(), tag);
        pos[p.order.indexOf(p.answerText)] += 1;
      } else {
        const v = all.map(num);
        assert.equal(new Set(v).size, 3, `${tag} 값이 같은 보기 ${all}`);
        pos[v.filter(x => x < v[0]).length] += 1;
        assert.ok(all.every(t => !/\.\d*0(?!\d)/.test(t)), `${tag} 끝자리 0 ${all}`);
        const real = C.mul(p.a, p.b);
        if (kind === 'gg-est') assert.equal(v[0], Math.round(p.a.int / 10) * Math.round(p.b.int / 10), tag);
        else if (kind !== 'mv-find') assert.equal(v[0], num(C.format(real)), tag);
        else assert.ok(Math.abs((p.a.int / 10 ** p.a.places) * v[0] - p.b.int / 10 ** p.b.places) < 1e-9, tag);
      }
      if (kind === 'gt1-est') { const [lo, hi] = p.answerText.match(/\d+/g).map(Number); const r = (p.a.int * p.b.int) / 10; assert.ok(lo < r && r < hi, tag); }
      if (p.helper) { const [a, b, c] = p.helper.match(/\d+/g).map(Number); assert.equal(a * b, c, tag); }
      if (/-story$/.test(kind)) assert.ok(!p.helper && !/×/.test(p.question) && /×/.test(p.explain), tag);
      if (kind === 'gg-zero') assert.ok(p.wrongs.some(w => w.mistake === 'zero-first' && Math.abs(num(w.token) * 10 - num(p.answerText)) < 1e-9), tag);
      for (const w of p.wrongs) {
        const h = P.hintFor(w.mistake, p);
        assert.ok(h.length <= 26 && !T(h, p.answerText), `${tag} 힌트 「${h}」`);
        assert.equal(P.hintsOf(p)[w.mistake], h);
        if (w.mistake === 'too-big') assert.ok(num(w.token) >= Math.max(p.a.int / 10 ** p.a.places, p.b.int / 10 ** p.b.places), tag);
      }
      assert.ok(p.explain && !/undefined|NaN/.test(JSON.stringify(p)), tag);
    }
    assert.ok(seen.size >= (least[kind] || 50), `${kind} 가짓수 ${seen.size}`);
    const pct = pos.map(x => x / 6);
    if (/^cmp-/.test(kind)) continue;
    if (kind === 'gg-zero') assert.ok(pct[0] === 0 && pct[1] > 40 && pct[2] > 40, `${kind} ${pct}`);
    else assert.ok(Math.max(...pct) <= 50 && Math.min(...pct) >= 15, `${kind} 정답 자리 ${pct}`);
  }
});

test('한 판: 유형 구성, 1·2관은 한쪽이 (소수) × (자연수), 다시 낼 문제는 같은 유형(크기 비교는 같은 쪽)', () => {
  const W = core(); const P = W.DecimalPractice; const C = W.DecimalCore;
  const shape = { 1: /^cmp-(lt|gt|eq),lt1-calc,lt1-story$/, 2: /^gt1-est,gt1-calc,gt1-story$/, 3: /^ll-cell,ll-calc,ll-zero$/, 4: /^gg-est,gg-calc,gg-zero$/, 5: /^mv-up,mv-down,mv-(find|fact)$/ };
  for (let s = 1; s <= 60; s += 1) {
    const rng = seeded(s);
    for (let lab = 1; lab <= 6; lab += 1) {
      const list = P.makeRound(lab, rng);
      if (shape[lab]) assert.match(list.map(p => p.kind).join(), shape[lab]);
      else assert.ok(list.length === 5 && list.every(p => p.answerText === C.format(C.mul(p.a, p.b))));
      if (lab < 3) assert.equal(list.slice(1).filter(p => p.b.places === 0).length, 1, '하나만 (소수) × (자연수)');
      if (s > 12) continue;
      for (const p of list) {
        const q = W.MathDrill.sameKind(() => P.makeRound(lab, rng), { p, picked: (p.wrongs || [{}])[0].token, answer: p.answerText }, list);
        assert.ok(q && q !== p && q.kind === p.kind, p.kind);
        assert.equal(q.answerText === p.answerText, /^cmp-/.test(p.kind), `${p.kind} 정답`);
      }
    }
  }
});

test('6관 문제: 찍을 칸은 늘 둘 이상, 자리 수 보기는 1자리 이상이고 정답이 늘 같은 자리에 오지 않는다', () => {
  const W = core(); const P = W.DecimalPractice; const C = W.DecimalCore;
  for (const kind of C.DRILL_KINDS) {
    const seen = new Set();
    for (let s = 1; s <= 500; s += 1) {
      const p = C.makeDrill(kind, seeded(s)); const prod = C.mul(p.a, p.b);
      assert.equal(p.kind, kind);
      assert.ok(C.pointSlots(prod).digits.length >= 3, `${kind} ${C.format(p.a)} × ${C.format(p.b)}`);
      assert.equal(prod.int % 10 === 0, kind === 'trailing-zero');
      seen.add(p.a.int + 'x' + p.b.int);
    }
    assert.ok(seen.size >= 50, `${kind} ${seen.size}`);
  }
  for (const total of [1, 2, 3]) {
    const below = new Set();
    for (let s = 1; s <= 80; s += 1) {
      const v = P.placeWrongs(total, seeded(s)).map(w => num(w.token));
      assert.ok(v[0] !== v[1] && v.every(x => x >= 1 && x !== total));
      below.add(v.filter(x => x < total).length);
    }
    assert.equal(below.size, total, `${total}자리`);
  }
});

const pageOf = opt => { const pg = unitPage('decimal_multiplication', opt); pg.asks = []; const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); return ask(ui, o); }; return pg; };

test('살펴보기: 처음 열 때 한 번만 그리고, 안에서 틀려도 연습 문제에 적히지 않고, 완료·기록이 없다', () => {
  for (let lab = 0; lab < 5; lab += 1) {
    const pg = pageOf(); const box = pg.open(lab);
    const wrap = box.querySelector('.mx-peek'); const toggle = wrap.children[0];
    assert.equal(wrap.children.length, 1, '접혀 있음');
    toggle.click();
    const inner = wrap.children[1]; const before = inner.children.length;
    toggle.click(); assert.equal(inner.hidden, true);
    toggle.click(); assert.equal(inner.hidden, false);
    assert.equal(wrap.children.length, 2); assert.equal(inner.children.length, before);
    // 활동 속 조작을 틀리게
    const missed = pg.calls.encourage;
    if (lab === 0) { for (let i = 0; i < 4; i += 1) press(inner, '0.1배'); press(inner, '8보다 커요'); }
    if (lab === 1) for (let i = 0; i < 3; i += 1) press(inner, '➕ 1배');
    if (lab === 2) {
      const pick = v => inner.all(e => e.tag === 'button' && e.textContent === v);
      pick('0.1')[0].click(); pick('0.6')[1].click();
      assert.equal(inner.querySelector('.mx-hint').textContent, '💡 가로를 다시 봐요. 한 칸은 0.1 m예요');
      pick('0.2')[0].click();
      assert.equal(inner.querySelector('.mx-hint').textContent, '💡 가로를 다시 봐요. 0.8 m는 8칸이에요.');
    }
    if (lab === 3) { for (let i = 0; i < 4; i += 1) press(inner, '다음 조각'); press(inner, '36 m²'); }
    if (lab === 4) { for (const m of ['× 1', '× 10', '× 100', '× 1000']) inner.all(e => e.tag === 'button' && e.textContent === `3.5 ${m}`)[0].click(); press(inner, '옮기지 않아요'); }
    assert.ok(pg.calls.encourage > missed, `${lab + 1}관 격려 소리`);
    assert.equal(pg.calls.log.length, 0, '문항기록 없음');
    // 연습 셋을 한 번에 맞히면 다시 만나기가 없다
    for (let i = 0; i < 3; i += 1) { const o = pg.asks.at(-1); assert.equal(pg.asks.length, i + 1); btns(box, o.answer).filter(b => b.textContent === o.answer).at(-1).click(); }
    assert.equal(pg.asks.length, 3, `${lab + 1}관`);
    assert.ok(box.all(e => e.textContent === '🔁 한 판 더').length);
  }
});

test('살펴보기 1관을 끝까지: 다른 수로 다시, 관은 완료되지 않는다', () => {
  const pg = pageOf(); const box = pg.open(0); const toggle = box.querySelector('.mx-peek').children[0]; toggle.click();
  const inner = box.querySelector('.mx-peek-box');
  for (let i = 0; i < 4; i += 1) press(inner, '0.1배');
  press(inner, '8보다 커요');
  assert.equal(inner.all(e => e.cls.has('mx-hint')).at(-1).textContent, '💡 칠한 끝이 1배 눈금의 어느 쪽인지 봐요');
  press(inner, '8보다 작아요');
  inner.all(e => e.tag === 'button' && e.textContent === '10배')[0].click();
  assert.equal(inner.all(e => e.cls.has('mx-hint')).at(-1).textContent, '💡 0.4를 10배 하면 4예요. 그럼 거꾸로는요?');
  press(inner, '10분의 1배');
  inner.all(e => e.tag === 'button' && e.textContent === '3.2')[0].click();
  assert.equal(pg.nodes.mxDoneCount.textContent, '0');
  press(inner, '다른 수로');
  assert.ok(btns(inner, '0.1배').length);
});

test('연습: 첫 오답에 힌트와 그림이 한 번, 판 끝에 다시 만나고, 관이 완료되어 옛 ✅ 열쇠에 남는다', () => {
  const pg = pageOf(); const { win } = pg;
  win.localStorage = store({ math_decimal_progress_minsu: JSON.stringify({ v: 1, done: Object.fromEntries(pg.config.labs.slice(1).map(l => [l.title, '2026-11-20'])) }) });
  assert.deepEqual([...pg.config.labs.map(l => l.title)], ['1관 1보다 작은 소수', '2관 1보다 큰 소수', '3관 모눈 넓이', '4관 넓이 4조각', '5관 소수점 이동', '6관 소수점 찍기']);
  assert.equal(pg.config.key, 'decimal');
  pg.mount({ ...pg.config, quiz: null });
  assert.equal(pg.nodes.mxDoneCount.textContent, '5');
  const box = pg.nodes.mxContainer; // 안 마친 첫 관(1관)이 열린다
  const tap = t => box.all(e => e.tag === 'button' && e.textContent === t && !e.disabled).at(-1).click();
  tap(pg.asks[0].answer);
  const o = pg.asks[1];
  tap(o.wrongs[0].token);
  const pics = () => box.all(e => e.cls.has('dm-pic')).map(e => e.children.length);
  assert.deepEqual(pics(), [0, 1]);
  assert.ok(btns(box, '도와줘요').some(b => !b.hidden));
  tap(o.wrongs[1].token);
  assert.deepEqual(pics(), [0, 1], '그림은 한 번만');
  tap(o.answer); tap(pg.asks[2].answer);
  assert.equal(pg.asks.length, 4); assert.equal(pg.asks[3].kind, 'lt1-calc');
  assert.equal(pg.nodes.mxDoneCount.textContent, '5');
  tap(pg.asks[3].answer);
  assert.equal(pg.nodes.mxDoneCount.textContent, '6');
  assert.deepEqual([...new Set(pg.calls.log.filter(x => x[0] === 'done').map(x => x[1].replace(/cmp-\w+/, 'cmp')))], ['g:dmul-cmp', 'g:dmul-lt1-calc', 'g:dmul-lt1-story', 'g:dmul-lt1-calc~2']);
});

// 6관에 정한 문제 하나만 내기
function drillPage(p) {
  const pg = pageOf(); const D = pg.win.MathDrill; const rounds = D.rounds; const made = [];
  D.rounds = (b, c, o) => rounds(b, c, { ...o, makeRound: () => { const q = made.length ? { ...p, a: { ...p.a, int: p.a.int + 2 * made.length }, answerText: 'x' + made.length } : p; made.push(q); return [q]; } });
  const box = pg.open(5);
  const slots = () => box.all(e => e.cls.has('dm-slot-strip')).at(-1).all(e => e.cls.has('dm-slot'));
  const tap = t => box.all(e => e.tag === 'button' && e.textContent === t && !e.disabled).at(-1).click();
  return { pg, box, slots, tap, hint: () => box.all(e => e.cls.has('mx-hint')).at(-1).textContent, glow: () => slots().map(b => b.cls.has('mx-glow')).indexOf(true) };
}
const dec = (int, places) => ({ int, places });

test('6관 찍기: 첫 오답은 힌트만, [도와줘요]에 반짝임, 찍기만 틀려도 다시 나오고 기록은 단계마다', () => {
  const v = drillPage({ kind: 'dec1-dec2', a: dec(7, 1), b: dec(23, 2), answerText: '0.161' }); // 0161, 정답 칸 0
  assert.ok(!v.box.textContent.includes('0을 지우기 전에'), '끝자리 0이 없으면 0 이야기를 하지 않음');
  v.tap('3자리');
  assert.equal(v.slots().length, 3);
  v.slots()[1].click();
  assert.deepEqual([v.hint(), v.glow()], ['💡 맨 오른쪽 숫자부터 왼쪽으로 세어 봐요', -1]);
  btns(v.box, '도와줘요').filter(b => !b.hidden).at(-1).click();
  assert.deepEqual([v.hint(), v.glow()], ['💡 오른쪽 끝에서 3칸 왼쪽이에요. 반짝이는 자리를 눌러 봐요.', 0]);
  const solvedRow = v.slots(); solvedRow[0].click();
  assert.deepEqual(solvedRow.map(b => !!b.disabled), [false, true, true], '맞힌 뒤 남은 칸은 끔');
  assert.equal(v.box.all(e => e.cls.has('mx-again')).length, 1, '찍기만 틀려도 다시 만남');
  v.tap('3자리'); v.slots()[0].click();
  assert.deepEqual(v.pg.calls.log.map(x => x.slice(0, 2).join(' ')), ['done g:dmul-count', 'wrong g:dmul-pt-dec1-dec2', 'hint g:dmul-pt-dec1-dec2', 'done g:dmul-pt-dec1-dec2', 'done g:dmul-count~2', 'done g:dmul-pt-dec1-dec2~2']);
});

test('6관 찍기: 칸이 둘뿐이면 첫 오답에 바로 풀이', () => {
  const v = drillPage({ kind: 'dec-nat', a: dec(59, 1), b: dec(3, 0), answerText: '17.7' });
  v.tap('1자리');
  assert.equal(v.slots().length, 2);
  v.slots()[0].click();
  assert.equal(v.glow(), 1);
  assert.ok(btns(v.box, '도와줘요').every(b => b.hidden));
});

test('6관: 끝자리가 0일 때만 「0을 지우기 전에」, 어림은 답과 가까울 때만', () => {
  const v = drillPage({ kind: 'trailing-zero', a: dec(25, 1), b: dec(14, 1), answerText: '3.5' });
  assert.ok(v.box.textContent.includes('0을 지우기 전에, 소수점 아래는'));
  const w = drillPage({ kind: 'dec-nat', a: dec(15, 1), b: dec(15, 1), answerText: '2.25' });
  w.tap('2자리'); w.slots()[0].click();
  assert.ok(!w.box.textContent.split('2.25')[1].includes('어림'), '2.25를 4쯤이라고 하지 않음');
  const x = drillPage({ kind: 'dec-nat', a: dec(29, 1), b: dec(31, 1), answerText: '8.99' });
  x.tap('2자리'); x.slots()[0].click();
  assert.ok(x.box.textContent.includes('곱은 약 9쯤'));
});

test('평균·직육면체: 답을 돌려 말하던 첫 힌트를 바꾸고, 회전판 풀이에는 까닭이 남는다', () => {
  const src = f => read(JS + f + '.js');
  const pairs = [
    ['cuboid_cube-labs-a', '앞·뒤 면도 눌러서 살펴봐요', '모두 밑면이 될 수 있어요.\','],
    ['cuboid_cube-labs-a', '실선으로만 둘러싸인 면을 세어 봐요', '앞, 위, 옆이 보여요'],
    ['average_probability-labs-a', '괄호 안의 수를 먼저 더해 봐요', '에서 빼 봐요'],
    ['average_probability-labs-b', '언제나, 가끔, 전혀 중 어느 쪽일까요?', 'hint: item.why'],
    ['average_probability-labs-b', '빨강이 얼마나 넓은지 봐요', 'hint: c.why'],
    ['average_probability-labs-b', '3칸은 절반보다 넓을까요, 좁을까요?', '반보다 넓지만']
  ];
  for (const [f, now, old] of pairs) { assert.ok(src(f).includes(now) && now.length <= 26, now); assert.ok(!src(f).includes(old), old); }
  const pg = unitPage('average_probability'); const v = look(pg.open(4));
  v.btn('1').click(); // 「2분의 1」이나 「1」: 회전판 가의 정답은 0
  assert.deepEqual([v.hint(), v.glow()], ['💡 빨강이 얼마나 넓은지 봐요', []]);
  v.help().click();
  assert.equal(v.hint(), '💡 회전판에 빨강이 없어요. 빨강에 멈추는 것은 불가능해요. 그래서 0이에요.');
});
