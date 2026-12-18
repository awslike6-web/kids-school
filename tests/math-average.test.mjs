// 5-2 평균과 가능성 탐험관을 새 부품으로 (docs/math_5-2_move_spec.md §11): 문제·보기·힌트, 상황과 카드, 실험, 살펴보기
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { page, look, unitPage, read, JS } from './explorer-page.mjs';

const seeded = seed => { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const core = () => { const pg = page(); for (const f of ['math_choice-slots', 'average_probability-core', 'average_probability-chance', 'average_probability-practice']) pg.run(`${JS}${f}.js`); return pg.win; };
const plain = v => JSON.parse(JSON.stringify(v));
const sum = l => l.reduce((a, b) => a + b, 0);
const mean = l => sum(l) / l.length;
const num = t => parseFloat(t);
const N = 400;

// 문제에 적힌 자료로 다시 계산한 정답
function solve(p) {
  const v = p.show && p.show.values;
  if (p.kind === 'lv-give') { const who = p.show.labels.findIndex(n => p.question.includes(n)); const d = v[who] - mean(v); assert.equal(p.question.includes('주어야'), d > 0); return Math.abs(d); }
  if (p.kind === 'av-story') return mean(p.note.match(/\d+(?=분|번|쪽)/g).map(Number));
  if (p.kind === 'us-total') { const [n, m] = p.note.match(/\d+/g).map(Number); return n * m; }
  if (p.kind === 'us-miss') { const [n, m] = p.question.match(/\d+/g).map(Number); assert.equal(v.length, n); return n * m - sum(v.filter(x => x !== null)); }
  return mean(v);
}

test('1~3관 수로 답하는 문제: 정답이 실제 계산과 같고, 보기 셋의 값이 다르고, 정답 자리가 고르다', () => {
  const W = core(); const P = W.AveragePractice; const T = W.MathDrill.tells;
  const kinds = [...P.KINDS[1], ...P.KINDS[2], 'us-total', 'us-miss'];
  for (const kind of kinds) {
    const pos = [0, 0, 0]; const seen = new Set(); let inside = 0;
    for (let s = 1; s <= N; s += 1) {
      const p = P.makeProblem(kind, seeded(s)); const tag = `${kind} ${p.note} 「${p.question}」`;
      assert.equal(p.kind, kind);
      const a = num(p.answerText); const w = p.wrongs.map(x => num(x.token));
      assert.equal(a, solve(p), tag);
      assert.ok(Number.isInteger(a) && a >= 2, tag);
      assert.equal(new Set([a, ...w]).size, 3, tag);
      assert.ok(w.every(x => Number.isInteger(x) && x > 0), tag);
      pos[w.filter(x => x < a).length] += 1;
      const data = p.show && p.show.values;
      if (data && /^(lv-mean|av-)/.test(kind)) {
        if (data.includes(a)) inside += 1;
        assert.ok(!w.every(x => data.includes(x)), `${tag} 오답 둘이 모두 자료 안`);
      }
      const hints = P.hintsOf(p);
      for (const x of p.wrongs) { assert.ok(hints[x.mistake] && hints[x.mistake].length <= 26, `${kind} ${x.mistake}`); assert.ok(!T(hints[x.mistake], p.answerText), tag); }
      assert.ok(p.explain.includes(String(a)), tag);
      seen.add(JSON.stringify([p.show, p.note, p.question]));
    }
    assert.ok(Math.min(...pos) / N >= 0.15 && Math.max(...pos) / N <= 0.5, `${kind} 정답 자리 ${pos}`);
    assert.ok(seen.size >= (kind === 'lv-two' ? 60 : 100), `${kind} ${seen.size}가지`);
    if (/^(lv-mean|av-help|av-calc|av-zero)$/.test(kind)) assert.ok(inside / N >= 0.1 && inside / N <= 0.5, `${kind} 자료 안 ${inside}`);
  }
});

test('av-zero: 자료에 0이 하나, 열에 일곱쯤은 0을 빼고 센 몫이 보기에 있다', () => {
  const P = core().AveragePractice; let skip = 0;
  for (let s = 1; s <= N; s += 1) {
    const p = P.makeProblem('av-zero', seeded(s)); const v = p.show.values;
    assert.equal(v.filter(x => x === 0).length, 1);
    assert.ok(p.note.includes(p.show.labels[v.indexOf(0)]));
    if (p.wrongs.some(w => num(w.token) === sum(v) / (v.length - 1))) skip += 1;
  }
  assert.ok(skip / N > 0.6 && skip / N < 0.8, String(skip));
});

test('모둠 비교: 이름대로 합계·평균·사람 수가 맞고, 사람 수나 합계만 보고는 다 맞힐 수 없다', () => {
  const P = core().AveragePractice; let left = 0;
  for (const kind of ['us-trap', 'us-both', 'us-same']) for (let s = 1; s <= N; s += 1) {
    const p = P.makeProblem(kind, seeded(s)); const g = p.show.groups.map(x => ({ name: x.name, n: x.values.length, sum: sum(x.values), mean: mean(x.values) }));
    const [many, few] = g[0].n > g[1].n ? g : [g[1], g[0]];
    assert.ok(g.every(x => Number.isInteger(x.mean)) && many.n === few.n + 1 && many.sum > few.sum && g[0].name !== g[1].name);
    const want = kind === 'us-trap' ? few : kind === 'us-both' ? many : null;
    assert.equal(p.answerText, want ? want.name : '똑같아요', p.explain);
    if (want) assert.ok(want.mean > (want === few ? many : few).mean); else assert.equal(many.mean, few.mean);
    assert.deepEqual(plain(p.order), [g[0].name, g[1].name, '똑같아요']);
    assert.ok(!p.note.includes('합'), '합계는 적지 않는다');
    if (p.answerText === p.order[0]) left += 1;
  }
  assert.ok(left > N * 0.8 && left < N * 1.2, String(left));
  const count = {};
  for (let s = 1; s <= 1000; s += 1) { const k = P.makeRound(3, seeded(s))[0].kind; count[k] = (count[k] || 0) + 1; }
  assert.ok(count['us-trap'] > 330 && count['us-both'] > 230 && count['us-same'] > 230, JSON.stringify(count));
});

// 문장에서 실제로 맞는 것을 세어 단계를 구한다
function fits(text, top) {
  const m = text.match(/(\d+) (초과|이상|미만|이하)(일|인)/);
  const ok = /1 이상 \d+ 이하/.test(text) ? () => true : m ? { 초과: n => n > +m[1], 이상: n => n >= +m[1], 미만: n => n < +m[1], 이하: n => n <= +m[1] }[m[2]]
    : /짝수/.test(text) ? n => n % 2 === 0 : /홀수/.test(text) ? n => n % 2 === 1 : (k => n => n % k === 0)(+text.match(/(\d)의 배수/)[1]);
  return Array.from({ length: top }, (_, i) => i + 1).filter(ok).length / top;
}
const levelOf = r => (r === 0 ? 0 : r === 1 ? 4 : r === 0.5 ? 2 : r <= 0.25 ? 1 : r >= 0.75 ? 3 : NaN);

test('4·5관 상황: 만들어진 문장을 실제로 세어 본 단계가 정답과 같다', () => {
  const W = core(); const P = W.AveragePractice; const words = plain(W.AverageCore.LEVEL_WORDS); const src = {};
  const ratio = p => {
    const t = p.show.text;
    if (p.src === 'bag') { const me = t.match(/꺼내면 (.+ 구슬)일/)[1]; const m = t.match(new RegExp(`${me}(만)? (\\d+)개`)); return m ? +m[2] / 10 : 0; }
    if (p.src === 'dice') return fits(t, 6);
    if (p.src === 'card') return fits(t.slice(t.indexOf('뽑으면')), 10);
    if (p.src === 'spin') { const c = { 빨강: 'red', 파랑: 'blue', 노랑: 'yellow' }[p.color]; return Math.round(sum(p.show.spinner.filter(x => x.color === c).map(x => x.share)) * 1000) / 1000; }
    return null;
  };
  for (let level = 0; level < 5; level += 1) for (let s = 1; s <= N; s += 1) {
    const p = P.makeProblem(`say-${level}`, seeded(s)); const r = ratio(p);
    (src[p.src] = src[p.src] || new Set()).add(level);
    if (r !== null) assert.equal(levelOf(r), level, p.show.text + r);
    assert.equal(p.answerText, words[level]); assert.equal(p.wrongs.length, 4);
    assert.ok(p.explain.includes(words[level]));
  }
  assert.deepEqual(Object.fromEntries(Object.entries(src).map(([k, v]) => [k, [...v].sort().join('')])), { bag: '01234', dice: '01234', card: '01234', spin: '01234', coin: '024', life: '04' });
  ['num-0', 'num-half', 'num-1'].forEach((kind, i) => { for (let s = 1; s <= N; s += 1) { const p = P.makeProblem(kind, seeded(s)); const r = ratio(p); if (r !== null) assert.equal(r, i / 2, p.show.text); assert.equal(p.answerText, ['0', '2분의 1', '1'][i]); } });
  ['num-low', 'num-mid', 'num-high'].forEach((kind, i) => { for (let s = 1; s <= N; s += 1) { const p = P.makeProblem(kind, seeded(s)); const r = ratio(p); assert.equal(r < 0.5 ? 0 : r > 0.5 ? 2 : 1, i, p.show.text); const [t, c] = p.show.text.match(/\d+/g).map(Number); assert.ok(Math.abs(c / t - r) < 0.002); } });
  const T = W.MathDrill.tells;
  for (const kind of [...P.KINDS[4], ...P.KINDS[5], ...P.KINDS[6]]) for (let s = 1; s <= 60; s += 1) { const p = P.makeProblem(kind, seeded(s)); for (const [m, h] of Object.entries(P.hintsOf(p))) assert.ok(h && h.length <= 26 && !T(h, p.answerText), `${kind} ${m} ${h}`); }
});

test('4관 한 판: 다섯 문제에 단계가 셋 이상, 같은 단계는 둘까지, 생활 문장과 동전은 하나까지', () => {
  const P = core().AveragePractice;
  for (let s = 1; s <= N; s += 1) {
    const r = P.makeRound(4, seeded(s)); const tally = k => Object.values(r.reduce((o, p) => ({ ...o, [p[k]]: (o[p[k]] || 0) + 1 }), {}));
    assert.equal(r.length, 5); assert.ok(tally('level').length >= 3 && Math.max(...tally('level')) <= 2 && Math.max(...tally('src')) <= 2);
    for (const one of ['life', 'coin']) assert.ok(r.filter(p => p.src === one).length <= 1);
  }
});

test('다시 낼 문제: 답이 굳은 유형은 같은 유형 둘에 옆 유형 하나꼴, 소재나 문장이 바뀐다', () => {
  const P = core().AveragePractice;
  const near = { 'say-0': ['say-1'], 'say-2': ['say-1', 'say-3'], 'num-0': ['num-half'], 'num-half': ['num-0', 'num-1'], 'num-mid': ['num-low', 'num-high'], 'us-same': ['us-trap', 'us-both'] };
  for (const [kind, side] of Object.entries(near)) {
    let same = 0;
    for (let s = 1; s <= N; s += 1) {
      const p = P.makeProblem(kind, seeded(s)); const q = P.makeAgain(p, seeded(s + 5000));
      if (q.kind === kind) same += 1; else assert.ok(side.includes(q.kind), `${kind} → ${q.kind}`);
      assert.notDeepEqual(plain(q.show), plain(p.show));
    }
    assert.ok(same / N > 0.55 && same / N < 0.8, `${kind} ${same}`);
  }
  assert.equal(P.makeAgain(P.makeProblem('us-trap', seeded(1)), seeded(2)), null, '나머지는 공용 부품이 고른다');
  assert.equal(P.makeAgain(P.makeProblem('ex-big', seeded(1)), seeded(2)).kind, 'ex-big');
});

test('주사위 카드: 넷의 맞는 눈의 수가 서로 다르고 낮은 것부터, 개수마다 카드가 둘 이상', () => {
  const W = core(); const H = W.AverageChance;
  for (const d of H.DICE) assert.equal(Math.round(fits(`${d.text}일`, 6) * 6), d.count, d.text);
  for (let c = 0; c <= 6; c += 1) assert.ok(H.DICE.filter(d => d.count === c).length >= 2, `${c}개`);
  const seen = new Set();
  for (let s = 1; s <= N; s += 1) { const p = W.AveragePractice.makeProblem('order', seeded(s)); const c = p.cards.map(x => x.count); assert.equal(c.length, 4); assert.ok(c.every((x, i) => !i || x > c[i - 1])); seen.add(p.answerText); }
  assert.ok(seen.size > 300);
});

test('6관 실험: 결과가 정답 모양과 뚜렷이 가깝고, 답이 가·나·다에 고르게 온다', () => {
  const W = core(); const A = W.AverageCore;
  for (const key of Object.keys(A.SHAPES)) for (const n of [50, 100]) for (let s = 1; s <= 500; s += 1) {
    const r = A.simulate(key, n, seeded(s)); const v = [r.red, r.blue, r.yellow];
    assert.equal(sum(v), n); assert.ok(A.clearResult(v, key, n), `${key} ${v}`);
    const sorted = [...v].sort((a, b) => b - a);
    if (['red', 'blue', 'yellow'].includes(key)) assert.ok(r[key] === sorted[0] && sorted[0] - sorted[1] >= n * 0.16);
    if (key === 'even') assert.ok(sorted[0] - sorted[2] <= n * 0.1);
    if (key.startsWith('no-')) assert.equal(r[key.slice(3)], 0);
  }
  for (const kind of ['ex-big', 'ex-even', 'ex-none']) {
    const at = [0, 0, 0];
    for (let s = 1; s <= N; s += 1) { const p = W.AveragePractice.makeProblem(kind, seeded(s)); assert.equal(new Set(p.wheels).size, 3); const i = p.wheels.indexOf(p.shape); assert.equal(p.answerText, `회전판 ${'가나다'[i]}`); at[i] += 1; }
    assert.ok(Math.min(...at) > N / 4, `${kind} ${at}`);
  }
});

// ───────── 화면 ─────────

const pageOf = opt => { const pg = unitPage('average_probability', opt); pg.asks = []; const ask = pg.win.MathDrill.ask; pg.win.MathDrill.ask = (ui, o) => { pg.asks.push(o); return ask(ui, o); }; return pg; };
const live = (box, t) => box.all(e => e.tag === 'button' && !e.disabled && !e.hidden && e.textContent.includes(t))[0];
const press = (box, t) => { const b = live(box, t); assert.ok(b, `버튼 「${t}」`); b.click(); return b; };

test('여섯 관 모두 연습 문제가 먼저 나오고, 1·2·3·5관만 접힌 살펴보기가 있다', () => {
  for (let lab = 0; lab < 6; lab += 1) {
    const pg = pageOf(); const box = pg.open(lab); const peek = box.querySelector('.mx-peek');
    assert.equal(!!peek, [0, 1, 2, 4].includes(lab), `${lab + 1}관`);
    if (peek) { assert.equal(peek.children.length, 1, '접혀 있음'); peek.children[0].click(); assert.ok(peek.children.length === 2 && peek.children[1].children.length > 0); }
    if (lab === 5) assert.ok(live(box, '50번 돌리기')); else assert.equal(pg.asks.length, 1, `${lab + 1}관`);
  }
});

test('2관 종이띠 살펴보기: 평균을 맞히기 전에는 그림과 음성에 평균이 없다', () => {
  const pg = pageOf(); const box = pg.open(1); const wrap = box.querySelector('.mx-peek'); wrap.children[0].click(); const inner = wrap.children[1];
  const before = pg.calls.say.length;
  const svg = () => inner.all(e => e.tag === 'svg').map(e => e.textContent).join(' ');
  const said = () => pg.calls.say.slice(before).join(' ');
  for (let i = 0; i < 12 && !svg().includes('?'); i += 1) {
    const go = inner.all(e => e.tag === 'button' && !e.disabled && !e.hidden && /붙|접/.test(e.textContent))[0];
    if (go) go.click(); else break;
  }
  assert.ok(svg().includes('?'), svg());
  assert.ok(!svg().includes('4장') && !/4장|네 장|16/.test(said()), said());
  assert.equal(live(inner, '다른 수로'), undefined);
});

test('카드 줄 세우기: 첫 오답은 힌트만, 다음 오답에 반짝임, 맞히면 다시 켜짐, 둘 남으면 바로 풀이, 틀린 문제는 다시 나온다', () => {
  let pg; let box; let p;
  const hook = () => { pg = unitPage('average_probability'); const H = pg.win.AverageChance; const P = pg.win.AveragePractice; p = H.makeProblem('order', seeded(5)); let s = 5; P.makeRound = () => { const r = [s === 5 ? p : H.makeProblem('order', seeded(s)), P.makeProblem('num-0', seeded(s))]; s += 1; return r; }; box = pg.open(4); };
  hook();
  const L = look(box); const names = p.cards.map(c => `🎲 ${c.text}`);
  const card = i => box.all(e => e.tag === 'button' && e.textContent === names[i])[0];
  assert.equal(L.hint(), '');
  card(3).click();
  assert.ok(card(3).disabled); assert.deepEqual(L.glow(), []); assert.ok(L.hint().includes('맞는 눈이 몇 개인지'));
  assert.equal(pg.calls.encourage, 1);
  card(2).click();
  assert.deepEqual(L.glow(), [names[0]]);
  card(0).click();
  assert.ok(!card(3).disabled && !card(2).disabled && card(0).hidden); assert.equal(L.hint(), ''); assert.deepEqual(L.glow(), []);
  card(1).click(); // 둘 남음
  card(3).click();
  assert.deepEqual(L.glow(), [names[2]], '둘 남으면 바로 풀이');
  card(2).click();
  const chips = box.all(e => e.cls.has('ap-order-chip')).map(e => e.textContent);
  assert.deepEqual(plain(chips), plain(p.cards.map(c => `${c.text} · 6개 중 ${c.count}개`)));
  const log = pg.calls.log.filter(l => l[1] === 'g:avg-order');
  assert.equal(log.filter(l => l[0] === 'done').length, 1); assert.equal(log.filter(l => l[0] === 'wrong').length, 3);
  // 판 끝에 카드 문제가 새 카드로 다시 나온다
  press(box, '0');
  const again = box.all(e => e.tag === 'button' && e.cls.has('ap-card') && !e.hidden).map(e => e.textContent);
  assert.ok(again.length === 4 && plain(again).sort().join() !== plain(names).sort().join(), again.join());
  // 한 번 틀린 뒤 [도와줘요]를 누르면 풀이
  hook(); const M = look(box); assert.ok(M.help().hidden);
  box.all(e => e.tag === 'button' && e.textContent === names[2])[0].click(); assert.deepEqual(M.glow(), []);
  M.help().click(); assert.deepEqual(M.glow(), [names[0]]);
});

test('6관: 50번 결과가 다 나온 뒤에 묻고, 100번 돌려 보기는 푼 뒤에만 나온다', () => {
  const pg = pageOf(); const ticks = []; pg.win.setInterval = f => { ticks.push(f); return ticks.length; }; pg.win.clearInterval = i => { ticks[i - 1] = null; };
  const run = () => { for (let n = 0; n < 400 && ticks.some(Boolean); n += 1) ticks.filter(Boolean).forEach(f => f()); };
  const box = pg.open(5);
  press(box, '50번 돌리기'); assert.equal(pg.asks.length, 0); run(); assert.equal(pg.asks.length, 1);
  assert.equal(live(box, '100번'), undefined);
  press(box, pg.asks[0].answer);
  press(box, '100번'); run();
  assert.ok(box.textContent.includes('많이 돌릴수록 칸의 넓이와 결과가 더 비슷해져요.'));
});

test('문제 그림에는 답이 없다: 3관 빠진 값은 물음표, 5관 도움 수직선에는 점이 없다', () => {
  const at = (lab, kind) => { const pg = pageOf(); const P = pg.win.AveragePractice; P.makeRound = () => [P.makeProblem(kind, seeded(3))]; return { pg, box: pg.open(lab) }; };
  const miss = at(2, 'us-miss'); assert.ok(miss.box.querySelector('.ap-cell-missing').textContent.includes('?'));
  const { pg, box } = at(4, 'num-half'); press(box, pg.asks[0].wrongs[0].token);
  const pic = box.querySelector('.mx-later-pic'); assert.ok(pic.textContent.includes('반반이다') && !pic.textContent.includes('여기'));
});

test('다 쓴 버튼은 정말로 사라진다: .mx-btn의 display가 hidden을 덮지 않는다', () => {
  for (const [css, theme] of [['math_average_probability', 'average'], ['math_decimal_multiplication', 'decimal']]) assert.ok(read(`kids/css/${css}.css`).includes(`.mx-theme-${theme} .mx-btn[hidden] { display: none; }`));
});
