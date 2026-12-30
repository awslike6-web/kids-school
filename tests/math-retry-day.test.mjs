// 다른 날 다시 만나기 (docs/math_retry_day_spec.md): 처음에 틀린 유형을 다른 날 그 관의 첫 문제로
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { El } from './tiny-dom.mjs';
import { page, helpUnits, unitPage } from './explorer-page.mjs';

const FULL = process.env.KIDS_TEST_FULL === '1';
const KEY = 'math_k_revisit_minsu';

// 관 둘짜리 화면. 문제마다 [틀림]·[맞힘]만 있다. open()은 같은 기기에서 그날 새로 여는 것
function device({ user = 'son', name = '민수', remember = false } = {}) {
  const saved = {};
  const d = { saved, kinds: ['a', 'b', 'c'] };
  d.open = (day, over = {}) => {
    const pg = page(); const { win } = pg;
    Object.assign(saved, { currentUser: over.user || user, currentUserName: over.name || name });
    win.localStorage = { getItem: k => (k in saved ? saved[k] : null), setItem: (k, v) => { saved[k] = String(v); }, removeItem: k => { delete saved[k]; } };
    win.currentChild = saved.currentUser === 'daughter' ? 'minseo' : 'minsu';
    const [y, m, dd] = day.split('-').map(Number);
    d.at = [y, m - 1, dd, 0, 5]; // 자정 5분 뒤: UTC로 세면 전날이 된다
    win.Date = class extends Date { constructor(...a) { super(...(a.length ? a : d.at)); } };
    if (over.days !== undefined) win.MathDrill.help().days = over.days;
    const asked = []; const boxes = {}; const grants = [];
    win.grantRewardAndShowUI = async (...a) => { grants.push(a); return true; };
    const lab = title => ({ title, render: (box, ctx) => {
      boxes.now = box; box.root = true; asked.length = 0;
      win.MathDrill.rounds(box, ctx, {
        counterKey: 'k', makeRound: () => d.kinds.map(kind => ({ kind, n: Math.random() })),
        renderProblem: (b, p, next) => {
          asked.push(p.kind); win.MathDrill.track('k', p.kind).done();
          b.appendChild(ctx.ui.button('틀림', '', () => ctx.encourage())); b.appendChild(ctx.ui.button('맞힘', '', next));
        }
      });
    } });
    const view = win.MathExplorer.mount({ key: 'k', rememberTab: remember, labs: [lab('1관'), lab('2관')] });
    const tab = () => pg.nodes.mxTabs.children.findIndex(b => b.cls.has('active'));
    const last = t => boxes.now.all(e => e.tag === 'button' && e.textContent === t).at(-1);
    return {
      pg, view, asked, tab, last, grants,
      go: i => pg.nodes.mxTabs.children[i].click(),
      play: plan => { for (const ch of plan) { if (ch === 'x') last('틀림').click(); last('맞힘').click(); } },
      notes: () => boxes.now.all(e => e.cls.has('mx-again')).map(e => e.textContent)
    };
  };
  d.items = (key = KEY) => (saved[key] ? JSON.parse(saved[key]).items.map(x => x.join(' ')) : []);
  return d;
}
const HI = '👋 또 만났네!'; const WELL = '🌱 이번에는 한 번에!';

test('다음 날 첫 문제로 나오고, 한 번에 맞히면 지워지고, 판의 문제 수와 보상은 그대로', () => {
  const d = device();
  let r = d.open('2026-12-23');
  r.play('oxo'); assert.deepEqual([r.asked.join(), d.items()], ['a,b,c,b', ['1관 b 2026-12-23']]);
  r.play('o'); // 판 끝에 다시 맞힌 것으로는 지우지 않는다
  r.last('🔁 한 판 더').click(); r.play('ooo'); // 같은 날 한 번에 맞혀도 마찬가지
  assert.deepEqual([d.items(), r.notes().includes(HI)], [['1관 b 2026-12-23'], false]);
  r = d.open('2026-12-24');
  assert.deepEqual([r.tab(), r.asked.join(), r.notes()], [0, 'b', [HI]], '마친 관이어도 먼저 열린다');
  r.play('ooo');
  assert.deepEqual([r.asked.join(), r.notes(), d.items(), r.grants.length], ['b,a,c', [HI, WELL], [], 1]);
  assert.deepEqual(r.pg.calls.log.map(x => x[1]), ['g:k-b', 'g:k-a', 'g:k-c'], '기록 이름은 보통 문제와 같다');
  assert.equal(d.open('2026-12-25').tab(), 1, '다시 만날 것이 없으면 아직 안 마친 첫 관');
});

test('또 틀리면 판 끝에 한 번 더 만나고, 그다음 날 다시 나온다', () => {
  const d = device();
  d.open('2026-12-23').play('xooo');
  const r = d.open('2026-12-24'); r.play('xooo');
  assert.deepEqual([r.asked.join(), r.notes(), d.items()], ['a,b,c,a', [HI, '🔁 한 번 더!', WELL], ['1관 a 2026-12-24']]);
  assert.deepEqual(d.open('2026-12-24').notes(), [], '같은 날에는 더 내지 않는다');
  assert.deepEqual(d.open('2026-12-25').notes(), [HI]);
  const e = device(); e.open('2026-12-23').play('xxoxo'); // 판 끝에 다시 만난 a를 또 틀려도 적은 순서는 그대로
  assert.deepEqual(e.items(), ['1관 a 2026-12-23', '1관 b 2026-12-23']);
});

test('여럿이면 나중에 적은 것부터 관마다 하루 하나, 판 중간에 한 번에 맞힌 것도 지운다', () => {
  const d = device();
  let r = d.open('2026-12-23'); r.play('xxxoo');
  r.go(1); r.play('xooo');
  assert.deepEqual(d.items().map(x => x.slice(0, 4)), ['1관 a', '1관 b', '1관 c', '2관 a']);
  r = d.open('2026-12-24');
  assert.deepEqual([r.tab(), r.asked[0]], [1, 'a'], '같은 날 적었어도 나중에 적은 관');
  r.go(0); assert.equal(r.asked[0], 'c');
  r.play('oxoo'); // c 맞힘, a 틀림, b 맞힘, 다시 만난 a
  assert.deepEqual([r.asked.join(), d.items()], ['c,a,b,a', ['2관 a 2026-12-23', '1관 a 2026-12-24']]);
  r.last('🔁 한 판 더').click(); assert.ok(r.notes().indexOf(HI) < 0, '오늘 하나를 마쳤으면 더 내지 않는다');
  d.open('2026-12-24').play('o');
  assert.deepEqual([d.open('2026-12-24').tab(), d.items()], [0, ['1관 a 2026-12-24']], '2관도 오늘 마쳤으면 먼저 여는 관이 없다');
});

test('보기만 하고 닫으면 다시 나오고, 풀어 마치면 그날은 그만', () => {
  const d = device(); d.kinds = ['a', 'b'];
  d.open('2026-12-23').play('xxoo');
  assert.deepEqual([d.open('2026-12-24').notes(), d.open('2026-12-24').notes()], [[HI], [HI]]);
  d.open('2026-12-24').play('o'); // b만 맞히고 닫음, a가 남음
  assert.deepEqual([d.items(), d.open('2026-12-24').notes()], [['1관 a 2026-12-23'], []]);
  assert.deepEqual(d.open('2026-12-25').asked, ['a']);
});

test('30일째까지 나오고 31일째에는 나오지 않는다 (달·해가 바뀌어도, 자정 직후에도)', () => {
  const at = day => { const d = device(); d.open('2026-12-23').play('xooo'); return d.open(day); };
  assert.deepEqual(at('2027-01-22').notes(), [HI]);
  const late = at('2027-01-23');
  assert.deepEqual([late.notes(), late.tab()], [[], 1]);
});

test('두 아이는 따로, 부모 이름과 로그인 없음은 읽지도 쓰지도 않는다', () => {
  const d = device();
  d.open('2026-12-23').play('xooo');
  let r = d.open('2026-12-24', { user: 'daughter', name: '민서' });
  assert.deepEqual([r.tab(), r.notes()], [0, []]);
  r.play('oxoo');
  assert.deepEqual([d.items(), d.items('math_k_revisit_minseo')], [['1관 a 2026-12-23'], ['1관 b 2026-12-24']]);
  const before = JSON.stringify(d.saved[KEY]);
  for (const who of [{ name: '아빠' }, { name: '엄마' }, { user: 'x', name: 'x' }]) {
    r = d.open('2026-12-25', who); assert.deepEqual(r.notes(), []); r.play('xooo');
  }
  assert.equal(JSON.stringify(d.saved[KEY]), before);
  assert.equal(Object.keys(d.saved).filter(k => k.includes('_revisit_')).length, 2);
});

test('표의 days가 0이면 끔, 저장이 깨졌거나 막혀도 평소 판', () => {
  const d = device();
  d.open('2026-12-23').play('xooo');
  const off = d.open('2026-12-24', { days: 0 });
  assert.deepEqual([off.tab(), off.notes()], [1, []]);
  off.go(0); off.play('oxoo'); assert.deepEqual(d.items(), ['1관 a 2026-12-23']);
  for (const bad of ['{', 'null', '[]', '{"v":2,"items":[["1관","a","2026-12-23"]]}', '{"v":1,"items":7,"met":3}', '{"v":1,"items":[null,3,["1관"]]}']) {
    d.saved[KEY] = bad; const r = d.open('2026-12-24'); assert.deepEqual(r.notes(), [], bad); r.go(0); r.play('xooo');
    assert.deepEqual(d.items(), ['1관 a 2026-12-24'], bad);
  }
  const r = d.open('2026-12-25');
  r.pg.win.localStorage.setItem = () => { throw Error('꽉 참'); };
  r.play('xooo'); assert.ok(r.last('🔁 한 판 더'));
});

test('없어진 유형은 건너뛰고 다음 것을 낸다. 지우지 않고 30일 뒤에 저절로 빠진다', () => {
  const d = device();
  d.open('2026-12-23').play('xxooo');
  d.kinds = ['a', 'c', 'd'];
  const r = d.open('2026-12-24');
  assert.deepEqual([r.asked[0], r.notes()], ['a', [HI]]);
  assert.deepEqual(d.items(), ['1관 a 2026-12-23', '1관 b 2026-12-23']);
  d.kinds = ['z']; const z = d.open('2026-12-25'); z.play('o');
  assert.deepEqual([z.asked, z.notes()], [['z'], []]);
});

test('저절로 연 관은 마지막에 보던 관으로 기억하지 않고, 직접 누른 관은 기억한다', () => {
  const d = device({ remember: true });
  let r = d.open('2026-12-23'); r.play('xooo'); r.go(1);
  r = d.open('2026-12-24'); assert.equal(r.tab(), 0);
  r.play('ooo');
  assert.equal(d.open('2026-12-24').tab(), 1);
  assert.equal(d.saved.math_k_tab_minsu, '1');
});

test('주소 ?tab=N이 오면 다시 만날 문제가 있어도 그 관을 먼저 열고 기억하지 않는다', () => {
  const d = device({ remember: true });
  d.open('2026-12-23').play('xooo'); // 1관에 다시 만날 문제 생성
  const pg = page();
  const replaced = [];
  pg.win.URLSearchParams = URLSearchParams;
  pg.win.location = { pathname: '/k.html', search: '?tab=2', hash: '' };
  pg.win.history = { replaceState: (_s, _t, u) => replaced.push(u) };
  pg.win.localStorage = { getItem: k => (k in d.saved ? d.saved[k] : null), setItem: (k, v) => { d.saved[k] = String(v); }, removeItem: k => { delete d.saved[k]; } };
  pg.win.Date = class extends Date { constructor(...a) { super(...(a.length ? a : [2026, 11, 24, 0, 5])); } };
  pg.win.MathExplorer.mount({ key: 'k', rememberTab: true, labs: [{ title: '1관', render() {} }, { title: '2관', render() {} }] });
  assert.equal(pg.nodes.mxTabs.children.findIndex(b => b.cls.has('active')), 1);
  assert.deepEqual(replaced, ['/k.html']);
  assert.equal(d.saved.math_k_tab_minsu, undefined, '주소로 연 관은 마지막에 보던 관으로 기억하지 않는다');
});

test('살펴보기 안의 오답은 적지 않는다', () => {
  const pg = page(); let inner;
  pg.win.localStorage.setItem('currentUser', 'son');
  pg.win.MathExplorer.mount({ key: 'k', labs: [{ title: '관', render: (b, ctx) => { assert.ok(ctx.revisit); b.appendChild(pg.win.MathDrill.peek(ctx, '보기', (x, c) => { inner = c; })); b.all(e => e.tag === 'button')[0].click(); } }] });
  assert.equal(inner.revisit, null);
});

test('withFirst: 앞의 유형이 먼저, 안 나오면 다음 것, 모두 합쳐 40번·0.2초까지', () => {
  const { withFirst } = page().win.MathDrill;
  const make = kinds => kinds.map((kind, n) => ({ kind, n }));
  let calls = 0;
  const run = (pools, kinds) => { calls = 0; const l = withFirst(() => make(pools[Math.min(calls++, pools.length - 1)]), kinds); return [l && l.map(p => p.kind).join(''), calls]; };
  assert.deepEqual(run([['a', 'b', 'c']], ['c']), ['cab', 1]);
  assert.deepEqual(run([['a', 'b'], ['b', 'c']], ['c', 'a']), ['cb', 2]);
  assert.deepEqual(run([['a', 'b'], ['b', 'a']], ['z', 'b']), ['ba', 40]);
  assert.deepEqual(run([['a']], ['z']), [null, 40]);
  assert.deepEqual(run([['a']], []), [null, 0]);
  const t0 = Date.now();
  assert.equal(withFirst(() => { const t = Date.now(); while (Date.now() - t < 60); return make(['a']); }, ['x', 'y', 'z']), null);
  assert.ok(Date.now() - t0 < 500);
});

// 실제 화면: 관마다 어느 유형이든 첫 문제로 옮겨 그려진다
const units = helpUnits();
for (const unit of units) {
  test(`${unit}: 관마다 유형을 첫 문제로 낼 수 있고 문제 수가 같다`, () => {
    const pg = unitPage(unit); const D = pg.win.MathDrill;
    pg.win.Date = class extends Date { static now() { return 0; } }; // 0.2초 제한은 아래에서 따로 본다 (느린 PC에서도 같은 결과)
    const rounds = D.rounds; let opts = null; let ctx = null;
    D.rounds = (box, c, o) => { opts = o; ctx = c; return rounds(box, c, o); };
    let found = 0;
    pg.config.labs.forEach((_, i) => {
      opts = null; pg.open(i);
      if (!opts) return;
      const kinds = new Set();
      for (let n = 0; n < (FULL ? 10 : 2); n += 1) opts.makeRound().forEach(p => kinds.add(p.kind));
      const size = opts.makeRound().length;
      for (const kind of [...kinds].slice(0, FULL ? 99 : 5)) {
        const tag = `${unit} ${i + 1}관 ${kind}`;
        assert.ok(kind, tag);
        const list = D.withFirst(opts.makeRound, [kind]);
        assert.ok(list, tag);
        assert.deepEqual([list[0].kind, list.length], [kind, size], tag);
        found += 1;
        // 실제 진행기로: 첫 문제만 그려진다
        const box = new El('div'); box.root = true;
        rounds(box, { ...ctx, revisit: { kinds: () => [kind], end() {} } }, opts);
        const step = box.children[0].children; // 판 하나 → 지금 열린 문제만
        assert.equal(step.length, 1, tag);
        assert.ok(step[0].textContent.startsWith(HI) && step[0].textContent.length > HI.length, tag);
      }
    });
    assert.ok(found > 0, unit);
  });
}
