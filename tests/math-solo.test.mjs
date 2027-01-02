// ✍️ 수학 혼자 풀기 (docs/math_solo_spec.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { unitPage, read, MATH } from './explorer-page.mjs';

const SOLO = { add3: ['add_sub_three', 4], mul3: ['mul_by_one', 6], divide3: ['division_concept', 1], time2: ['time_clock', 3], mul32: ['mul_three_two', 5] };
const plain = x => JSON.parse(JSON.stringify(x));
const num = s => Number(s);
// 뜻으로 다시 셈한 답 (부품이 준 answer를 믿지 않는다)
function solved(key, at, p) {
  const words = (p.note + ' ' + p.question).replace(/,/g, '');
  const n = [...words.matchAll(/\d+/g)].map(m => num(m[0]));
  if (key === 'add3') return [n[0] - n[1]];
  if (key === 'mul3' || key === 'mul32') return [n[0] * n[1]];
  if (key === 'divide3') return at === 0 ? [n[0] / n[1]] : [n[0], n[1], n[0] / n[1]];
  if (at === 0) return [n[0] * 60 + n[1]];
  if (at === 1) return [Math.floor(n[0] / 60), n[0] % 60];
  const clock = [...words.matchAll(/(\d+)시(?: (\d+)분)?/g)].map(m => num(m[1]) * 60 + num(m[2] || 0));
  return [clock[1] - clock[0]];
}

test('문제: 다섯 관 모두 답이 글의 뜻과 맞고, 셋의 답이 다르고, 풀이의 계산이 맞다', () => {
  for (const [key, [file]] of Object.entries(SOLO)) {
    const { win } = unitPage(file);
    const kinds = [new Set(), new Set(), new Set()];
    for (let turn = 0; turn < 250; turn += 1) {
      const set = plain(win.MathSolo.makeSet(key, win.Math.random));
      assert.equal(set.length, 3);
      assert.equal(new Set(set.map(p => p.answerKey)).size, 3, key + ' 답이 겹침');
      set.forEach((p, at) => {
        kinds[at].add(p.kind);
        const right = p.fields.map(f => f.answer);
        assert.deepEqual(right, solved(key, at, p), JSON.stringify(p));
        assert.ok(right.every(v => Number.isInteger(v) && v > 0), JSON.stringify(p));
        assert.deepEqual(plain(win.MathSolo.check(p, right.map(String))), { empty: -1, ok: true });
        assert.equal(win.MathSolo.check(p, right.map(v => String(v + 1))).ok, false);
        assert.doesNotMatch(p.speak, /[−×÷=□]/);
        assert.ok(p.explain.length >= 2 && p.explain.length <= 4, p.explain.join(' / '));
        assert.doesNotMatch(p.explain.join(' ') + p.question + p.note, /undefined|NaN/);
        for (const line of p.explain) for (const m of line.matchAll(/(\d+) ([+−×÷]) (\d+) = (\d+)(?!\s*[+−×÷])/g)) {
          const [a, op, b, c] = [num(m[1]), m[2], num(m[3]), num(m[4])];
          assert.equal(op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b, c, line);
        }
        if (key === 'divide3' && at > 0) assert.notEqual(right[1], right[2], '나누는 수와 몫이 같으면 뒤바꾼 식을 못 가린다');
      });
      const again = win.MathSolo.makeOne(key, turn % 3, [set[turn % 3].answerKey], win.Math.random);
      assert.notEqual(again.answerKey, set[turn % 3].answerKey, '같은 답이 또 나옴');
    }
    if (key === 'add3') assert.ok(kinds[1].size === 2, '0이 있는 뺄셈 두 가지');
  }
});

test('답 보기: 빈 칸은 틀림이 아니고, 앞의 0과 다른 글자는 무시한다', () => {
  const { win } = unitPage('time_clock');
  const p = { fields: [{ answer: 1 }, { answer: 30 }] };
  const check = (...v) => plain(win.MathSolo.check(p, v));
  assert.equal(check('', '').empty, 0);
  assert.equal(check('1', ' ').empty, 1);
  assert.equal(check('1', '분').empty, 1);
  assert.deepEqual(check('01', '30분'), { empty: -1, ok: true });
  assert.deepEqual(check('1', '0'), { empty: -1, ok: false }, '0은 쓴 답');
  assert.equal(check('30', '1').ok, false);
});

// 진짜 틀에 그 관 탐험관을 통째로 띄운다
function open(key, { child = 'minsu', rec = null, search = '', storage = {}, parent = false, now = '2027-01-05' } = {}) {
  const [file, lab] = SOLO[key];
  const pg = unitPage(file, { child });
  const { win } = pg;
  const timers = [];
  win.setTimeout = f => timers.push(f);
  win.clearTimeout = id => { if (id) timers[id - 1] = null; };
  if (parent) win.localStorage.setItem('currentUserName', '아빠');
  if (rec) win.localStorage.setItem('vacation_record_cache_minsu', JSON.stringify({ v: 1, m: rec }));
  for (const [k, v] of Object.entries(storage)) win.localStorage.setItem(k, v);
  win.location = { search, pathname: '/x.html', hash: '' };
  win.history = { replaceState: (a, b, u) => { pg.url = u; win.location.search = u.includes('?') ? u.slice(u.indexOf('?')) : ''; } };
  win.URLSearchParams = URLSearchParams;
  win.Date = class extends Date { static now() { return Date.parse(now + 'T03:00:00Z'); } };
  pg.run('kids/js/vacation_record.js');
  const real = pg.config.labs[lab - 1];
  let ctx;
  const labs = pg.config.labs.map((l, i) => (i === lab - 1 ? { ...real, render: (b, c) => { ctx = c; real.render(b, c); } } : l));
  const app = pg.mount({ ...pg.config, labs, quiz: null, wishBox: false });
  if (!search) app.selectTab(lab - 1, false);
  const box = pg.nodes.mxContainer;
  const btn = t => box.all(e => e.tag === 'button' && !e.hidden && e.textContent.includes(t))[0];
  const inputs = () => box.all(e => e.tag === 'input');
  return { ...pg, app, box, btn, inputs, lab, get url() { return pg.url; }, get ctx() { return ctx; },
    flush: () => { timers.splice(0).forEach(f => f && f()); },
    badge: () => pg.nodes.mxTabs.children[lab - 1].querySelector('.mx-tab-badge').textContent,
    write: vals => { inputs().forEach((el, i) => { el.value = String(vals[i]); }); btn('다 풀었어요').click(); },
    pending: () => JSON.parse(win.localStorage.getItem('vacation_record_pending_minsu') || '[]') };
}
// 화면에 보이는 글만 읽고 푼다
function read3(pg, key) {
  const at = num(pg.box.querySelector('.ms-count').textContent.match(/(\d)\s*\/\s*3/)[1]) - 1;
  const note = pg.box.querySelector('.ms-note');
  return solved(key, at, { note: note && !note.hidden ? note.textContent : '', question: pg.box.querySelector('.ms-question').textContent });
}

test('연습 한 판을 마쳐야 열리고, 세 문제를 혼자 맞혀야 통과한다', () => {
  for (const key of Object.keys(SOLO)) {
    const pg = open(key);
    assert.equal(pg.btn('혼자 풀기 시작'), undefined, key);
    pg.ctx.complete();
    assert.equal(pg.badge(), '🌱');
    pg.btn('혼자 풀기 시작').click();
    for (let i = 0; i < 3; i += 1) {
      pg.write(read3(pg, key));
      if (i < 2) pg.flush(); // 마지막은 기다리는 사이 나가도 통과
    }
    const c = 'solo_' + key;
    assert.ok(pg.pending().some(x => x.c === c && x.i === pg.lab - 1), key + ' 통과가 안 적힘');
    assert.equal(pg.badge(), '✅');
    assert.equal(pg.calls.log.filter(x => x[0] === 'done').length >= 3, true);
  }
});

test('예전에 ✅가 켜진 관은 ✅가 남고 ✍️만 붙는다', () => {
  const pg = open('add3', { rec: { add3: ['', '', '', '261231'] } });
  pg.ctx.progress.markLab(3);
  pg.ctx.refresh();
  assert.equal(pg.badge(), '✅✍️');
});

test('틀리면: 처음에는 정답을 말하지 않고, 두 번째에는 풀이 뒤 답이 다른 새 문제', () => {
  const key = 'add3';
  const pg = open(key, { rec: { add3: ['', '', '', '261231'] } });
  assert.equal(pg.badge().includes('✅'), false, '이 기기에서 마친 적이 없으면 배지는 비어 있다');
  pg.btn('혼자 풀기 시작').click();
  const [ans] = read3(pg, key);
  const q = pg.box.querySelector('.ms-question').textContent;
  pg.calls.log.length = 0; pg.calls.say.length = 0;
  pg.write(['']);
  assert.equal(pg.calls.log.length, 0, '빈 칸은 틀림이 아니다');
  pg.write([ans + 1]);
  pg.write([ans + 1]);
  assert.equal(pg.calls.log.filter(x => x[0] === 'wrong').length, 1, '같은 답을 또 내도 한 번');
  assert.ok(pg.calls.log[0][2].includes('=' + (ans + 1)), pg.calls.log[0][2]);
  assert.equal(pg.box.textContent.includes(String(ans)), false, '정답을 말함');
  assert.equal(pg.calls.say.join(' ').includes(String(ans)), false);
  assert.equal(pg.inputs()[0].value, String(ans + 1), '쓴 답은 남는다');
  pg.write([ans + 2]);
  assert.ok(pg.box.querySelector('.ms-solve').textContent.includes(String(ans)));
  assert.deepEqual(pg.calls.log.map(x => x[0]), ['wrong', 'wrong', 'hint', 'done']);
  assert.equal(pg.inputs()[0].disabled, true);
  pg.btn('새 문제').click();
  assert.notEqual(pg.box.querySelector('.ms-question').textContent, q);
  assert.notEqual(read3(pg, key)[0], ans);
  assert.match(pg.box.querySelector('.ms-count').textContent, /1\s*\/\s*3/, '같은 번호');
  assert.equal(pg.pending().length, 0);
});

test('나갔다 오면 맞힌 번호 뒤부터, 틀리고 나가도 오답이 남는다', () => {
  const key = 'mul32';
  const pg = open(key);
  pg.ctx.complete();
  pg.btn('혼자 풀기 시작').click();
  pg.write(read3(pg, key));
  pg.flush();
  assert.match(pg.box.querySelector('.ms-count').textContent, /2\s*\/\s*3/);
  pg.calls.log.length = 0;
  pg.write([read3(pg, key)[0] + 1]);
  pg.btn('오늘은 여기까지').click();
  assert.deepEqual(pg.calls.log.map(x => x[0]), ['wrong', 'done']);
  pg.btn('혼자 풀기').click();
  assert.match(pg.box.querySelector('.ms-count').textContent, /2\s*\/\s*3/);
  // 맞힌 뒤 기다리는 동안 탭을 바꾸면 늦은 타이머가 화면을 덮지 않는다
  pg.write(read3(pg, key));
  pg.app.selectTab(0, false);
  pg.flush();
  assert.equal(pg.inputs().length, 0);
  assert.equal(pg.box.querySelector('.ms-card'), null, '표에 없는 관에는 카드가 없다');
});

test('로비에서 오면 바로 열고 주소에서 지운다. 연습 전이면 열지 않는다', () => {
  let pg = open('divide3', { rec: { divide3: ['261231'] }, search: '?tab=1&solo=1&a=1' });
  assert.equal(pg.inputs().length, 1);
  assert.doesNotMatch(pg.url, /solo|tab/);
  assert.match(pg.url, /a=1/);
  pg = open('divide3', { search: '?tab=1&solo=1' });
  assert.equal(pg.inputs().length, 0);
});

test('연습 칸이 비어 있어도 통과하면 연습까지 적는다', () => {
  const pg = open('add3');
  pg.ctx.progress.markLab(3);
  pg.win.localStorage.removeItem('vacation_record_pending_minsu'); // 이 기기에서만 마친 관
  pg.ctx.redraw();
  pg.btn('혼자 풀기 시작').click();
  for (let i = 0; i < 3; i += 1) { pg.write(read3(pg, 'add3')); pg.flush(); }
  assert.deepEqual(pg.pending().map(x => x.c), ['add3', 'solo_add3']);
});

test('막혔어요: 답을 알려 주지 않고 쉬운 관으로 보내며, 돌아올 자리를 적는다', () => {
  const pg = open('add3', { rec: { add3: ['', '', '', '261231'] } });
  const box = new Map();
  pg.win.sessionStorage = { getItem: k => box.get(k) ?? null, setItem: (k, v) => box.set(k, v), removeItem: k => box.delete(k) };
  pg.btn('혼자 풀기 시작').click();
  const [ans] = read3(pg, 'add3');
  pg.calls.log.length = 0;
  pg.btn('막혔어요').click();
  assert.deepEqual(pg.calls.log.map(x => x[0]), ['hint']);
  assert.equal(pg.box.querySelector('.ms-help').textContent.includes(String(ans)), false);
  pg.btn('받아내림 한 번 ▶').click();
  assert.equal(pg.win.location.href, 'add_sub_three.html?tab=3');
  assert.deepEqual(JSON.parse(box.get('math_solo_back')), { to: 'add_sub_three', href: 'x.html?tab=4&solo=1' });
  assert.equal(pg.url, 'x.html?tab=4&solo=1', '기기의 뒤로 가기로도 돌아온다');
});

test('막혔을 때 가는 관: 진짜 있는 관이고 이름이 같으며, 지금 막힌 관이 아니다', () => {
  const pages = {};
  const P = unitPage('add_sub_three').win.MathSoloProblems;
  for (const [key, [file, lab]] of Object.entries(SOLO)) for (let at = 0; at < 3; at += 1) {
    const list = plain(P.helpOf(key, at));
    assert.equal(list.length, 2);
    for (const x of list) {
      const labs = (pages[x.file] ||= unitPage(x.file).config.labs);
      assert.equal(labs[x.tab - 1].title, `${x.tab}관 ${x.title}`);
      assert.doesNotMatch(x.label, /undefined/);
      assert.match(read(`${MATH}${x.file}.html`), /mx-ladder-links[\s\S]*math_explorer-ladder\.js/, '돌아가기 단추 자리');
      if (key !== 'time2') assert.ok(x.file !== file || x.tab !== lab, key + ' 제자리로 보냄');
    }
  }
});

test('민서와 부품이 없는 화면은 그대로다. 부모는 풀 수 있지만 적히지 않는다', () => {
  const girl = open('time2', { child: 'minseo' });
  assert.equal(girl.box.querySelector('.ms-card'), null);
  girl.ctx.complete();
  assert.equal(girl.badge(), '✅');
  const dad = open('mul3', { parent: true });
  dad.ctx.complete();
  assert.equal(dad.badge(), '🌱');
  dad.btn('혼자 풀기 시작').click();
  for (let i = 0; i < 3; i += 1) { dad.write(read3(dad, 'mul3')); dad.flush(); }
  assert.equal(dad.pending().length, 0);
  assert.equal(dad.win.localStorage.getItem('math_solo_mul3_5_minsu'), null);
});

test('다섯 화면만 부품을 싣고, 표와 관이 맞는다', () => {
  for (const [key, [file, lab]] of Object.entries(SOLO)) {
    const html = read(`${MATH}${file}.html`);
    assert.match(html, /css\/math_solo\.css/);
    assert.ok(html.indexOf('js/math_solo.js') > html.indexOf('math_explorer-ladder.js'));
    assert.ok(html.indexOf('js/math_solo.js') < html.indexOf(`${file}-labs.js`));
    assert.equal(unitPage(file).config.key, key);
    assert.match(read('kids/js/vacation_record.js'), new RegExp(`${key}: ${lab}\\b`));
  }
});

test('인쇄방: 고른 종류만, 정한 수만큼, 겹치지 않게 뽑고 모든 종류의 답이 맞는다', () => {
  const file = `${MATH}print_math.html`;
  const ctx = { console, Math, URLSearchParams };
  ctx.window = ctx;
  vm.createContext(ctx);
  for (const m of read(file).matchAll(/<script src="\.\/(js\/[^?"]+)/g)) vm.runInContext(read(MATH + m[1]), ctx, { filename: m[1] });
  const { UNITS, makeSheet, answerText } = ctx.MathPrint;
  assert.deepEqual(plain(UNITS.map(u => u.key)).sort(), Object.keys(SOLO).sort(), '혼자 풀기 단원과 같다');
  assert.equal(makeSheet([], 8).length, 0);
  const pg = open('add3', { rec: { add3: ['', '', '', '261231'] } });
  assert.match(pg.box.textContent, /종이로 뽑기/);
  for (const unit of UNITS) unit.kinds.forEach((name, slot) => {
    if (!name) return;
    const list = makeSheet([{ key: unit.key, slot }], 24);
    assert.equal(list.length, 24);
    // 몇 분 → 몇 시간 몇 분은 낼 수 있는 문제가 일곱 가지다
    assert.equal(new Set(list.slice(0, 7).map(p => p.expr)).size, 7, unit.key + slot + ' 첫 장에서 겹침');
    for (const p of list) {
      assert.ok(ctx.MathSoloProblems.check(p, p.fields.map(f => String(f.answer))).ok);
      assert.doesNotMatch(answerText(p) + p.question, /undefined|NaN/);
    }
  });
});
