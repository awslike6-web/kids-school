// 1-2 시계와 규칙 탐험관 시험 (docs/math_1-2_clock_rules_spec.md): 계산 부품, 관 네 개를 실제로 눌러 보기, 옛 기록 열쇠. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { unitPage } from './explorer-page.mjs';
import { read, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/clock_rules.html';
const sb = { window: {} };
vm.createContext(sb);
vm.runInContext(read(`${JS}clock_rules-core.js`), sb, { filename: 'clock_rules-core.js' });
const C = sb.window.ClockRulesCore;
const plain = v => JSON.parse(JSON.stringify(v));

test('돌리기: 12시 경계와 거꾸로 돌리기에서 시가 이어진다', () => {
  const at = t => { const p = C.timeParts(t); return C.timeText(p.h, p.m); };
  assert.equal(at(630), '10시 30분');
  assert.equal(at(C.turn(C.turn(690, 50), 5)), '12시 5분', '11시 30분에서 앞으로');
  assert.equal(at(C.turn(0, 55)), '11시 55분', '12시에서 거꾸로');
  assert.equal(at(C.turn(65, 58)), '12시 58분', '1시 5분에서 거꾸로');
  assert.equal(at(-1), '11시 59분');
  assert.equal(C.zoneText(12, 30), '아직 1시에 도착 못 했어요! 여기는 12시 동네!');
  assert.equal(C.zoneText(3, 0), '짧은바늘이 3에 도착했어요!');
});

test('반복 마디 찾기', () => {
  const f = s => { const r = C.findRepeat([...s]); return r && plain([r.unit.join(''), r.next]); };
  assert.deepEqual([f('abab'), f('ababa'), f('abbabb'), f('aa'), f('abc'), f('aba'), f('')], [['ab', 'a'], ['ab', 'b'], ['abb', 'a'], ['a', 'a'], null, null, null]);
});

test('읽는 글: 그림 글자는 이름으로, 남는 그림 글자가 없다', () => {
  assert.equal(C.speakText('🍓 · 🍌가 반복돼요.'), '딸기, 바나나가 반복돼요.');
  assert.equal(C.speakText('✨ △ · □'), '세모, 네모');
});

test('문제: 답을 자료에서 다시 셈해도 같고, 보기는 겹치지 않으며, 범위 안이다', () => {
  for (let n = 0; n < 400; n += 1) {
    const one = C.makeRound(1);
    assert.deepEqual(plain(one.slice(0, 2).map(p => p.kind)), ['hour', 'half']);
    for (const p of one) {
      assert.ok(p.h >= 1 && p.h <= 12 && [0, 30].includes(p.m));
      assert.equal(p.answerText, `${p.h}시 ${p.m ? '30분' : '정각'}`);
      assert.equal(p.log, `${p.h}-${p.m ? '30' : '00'}`);
    }
    const three = C.makeRound(3);
    assert.deepEqual(plain(three.map(p => p.kind)).sort(), ['ab', 'abb', 'abc']);
    for (const p of three) {
      assert.equal(p.answerText, C.findRepeat([...p.shown, p.answerText]).next === p.shown[0] ? p.unit.at(-1) : '');
      assert.ok(!/[^가-힣 .,]/.test(C.speakText(p.explain)), C.speakText(p.explain));
    }
    const four = C.makeRound(4);
    assert.deepEqual(plain(four.map(p => p.step)).sort((a, b) => a - b), [2, 5, 10]);
    for (const p of four) {
      assert.equal(p.answer, p.shown[3] + p.step);
      assert.ok(p.answer <= 100 && p.shown[0] % p.step === 0);
    }
    for (const p of [...one, ...three]) {
      const all = [p.answerText, ...C.wrongChoices(p).map(w => { assert.ok(C.HINTS[w.mistake]); return w.token; })];
      assert.equal(new Set(all).size, p.family ? 4 : 3);
    }
  }
});

// 실제 화면 코드를 가짜 화면에 띄워 눌러 본다
const buttons = (box, t) => box.all(e => e.tag === 'button' && e.textContent === t);
const has = (box, t) => box.all(e => e.textContent.includes(t)).length > 0;

function playChoices(lab, prefix, wrongFirst) {
  const pg = unitPage('clock_rules', { child: 'minseo' });
  const D = pg.win.MathDrill; const ask = D.ask; const asked = [];
  D.ask = (ui, o) => { asked.push(o); return ask(ui, o); };
  const box = pg.open(lab);
  for (let i = 0; i < asked.length; i += 1) {
    if (wrongFirst && i === 0) buttons(box, asked[i].wrongs[0].token).at(-1).click();
    buttons(box, asked[i].answer).at(-1).click();
  }
  assert.ok(has(box, '한 판 끝!'), `${prefix} 한 판 끝`);
  return { pg, asked, log: pg.calls.log };
}

test('1관: 기록 열쇠는 옛 화면과 같은 clock-시-00|30, 틀리면 한 문제 더, 자리 색칠은 푼 뒤에', () => {
  const { asked, log } = playChoices(0, 'clock', true);
  assert.equal(asked.length, 4);
  assert.deepEqual(log[0], ['wrong', `g:clock-${asked[0].kind}`, asked[0].wrongs[0].token]);
  for (const [, key] of log) assert.match(key, /^g:clock-(1[0-2]|[1-9])-(00|30)(~2)?$/);
  assert.match(log.at(-1)[1], /~2$/);
});

test('3관: 기록 열쇠는 pattern-ab|abb|abc', () => {
  const { log } = playChoices(2, 'pattern', false);
  assert.deepEqual(log.map(x => x[1]).sort(), ['g:pattern-ab', 'g:pattern-abb', 'g:pattern-abc']);
});

test('4관: 첫 오답은 힌트만, 두 번째에 정답 칸이 반짝이고, 기록 열쇠는 skipcount-2|5|10', () => {
  const pg = unitPage('clock_rules', { child: 'minseo' });
  const D = pg.win.MathDrill; const rounds = D.rounds; const seen = [];
  D.rounds = (b, c, o) => rounds(b, c, { ...o, renderProblem: (bx, p, ...r) => { seen.push([bx, p]); o.renderProblem(bx, p, ...r); } });
  const box = pg.open(3);
  const glow = b => b.all(e => e.cls.has('mx-glow')).map(e => e.textContent);
  for (let i = 0; i < seen.length; i += 1) {
    const [b, p] = seen[i];
    if (i === 0) {
      buttons(b, '1')[0].click();
      assert.deepEqual(glow(b), []);
      assert.ok(has(b, p.hint));
      buttons(b, '3')[0].click();
      assert.deepEqual(glow(b), [p.answerText]);
    }
    buttons(b, p.answerText)[0].click();
  }
  assert.equal(seen.length, 4);
  assert.ok(has(box, '한 판 끝!'));
  assert.deepEqual(pg.calls.log.filter(x => x[0] === 'done').map(x => x[1].replace('~2', '')).sort().filter((k, i, a) => a.indexOf(k) === i),
    ['g:skipcount-10', 'g:skipcount-2', 'g:skipcount-5']);
});

test('2관: 서로 다른 규칙 3개면 마침, 같은 규칙은 세지 않고, 24개에서 멈추며, 기록하지 않는다', () => {
  const pg = unitPage('clock_rules', { child: 'minseo' });
  const box = pg.open(1);
  const pal = t => box.querySelector('.cr-palette').all(e => e.tag === 'button' && e.textContent === t)[0];
  const put = s => { buttons(box, '새로 만들기')[0].click(); [...s].forEach(c => pal({ a: '🍓', b: '🍌', c: '🍇' }[c]).click()); buttons(box, '코코야, 규칙을 찾아줘!')[0].click(); };
  const count = () => box.querySelector('.cr-beads').children.length;
  const next = () => buttons(box, '다음 구슬 이어 붙이기')[0];
  put('abc'); assert.ok(has(box, '찾은 규칙 0 / 3')); assert.equal(next().disabled, true);
  put('abab'); put('abab'); assert.ok(has(box, '찾은 규칙 1 / 3'));
  next().click(); assert.equal(count(), 5); assert.equal(next().disabled, true, '구슬이 바뀌면 다시 찾아야 한다');
  put('abbabb'); assert.ok(!has(box, '규칙 3개를 찾았어요!'));
  put('abcabc'); assert.ok(has(box, '규칙 3개를 찾았어요!'));
  for (let i = 0; i < 30; i += 1) pal('🍓').click();
  assert.equal(count(), 24);
  buttons(box, '모양')[0].click(); assert.equal(count(), 0);
  assert.deepEqual(pg.calls.log, []);
});

test('탭 기억 열쇠는 옛 화면과 같고, 퀴즈는 두 단원을 묶어 묻는다', () => {
  const pg = unitPage('clock_rules');
  assert.equal(pg.config.key, 'clock');
  assert.equal(pg.config.rememberTab, true);
  assert.equal(pg.config.labs.length, 4);
  assert.deepEqual(plain(pg.config.quiz.unit), [{ grade: '1-2', unit: '3. 모양과 시각' }, { grade: '1-2', unit: '5. 규칙 찾기' }]);
});

test('화면 파일: 상대 경로, 싣는 차례, 위 계단 칩, 옛 코드가 남지 않음', () => {
  const html = read(PAGE);
  for (const kind of ['script', 'style']) assertRelativeAssets(PAGE, kind, assetTags(html, kind).map(t => t.src).filter(s => !/^https?:/.test(s)));
  assertNoInlineStyleOrScript(html);
  assertLoadsInOrder(html, 'script', ['math_explorer-shell.js', 'math_squishy.js', 'math_explorer-quiz.js', 'math_explorer-ladder.js', 'clock_rules-core.js', 'time_clock-draw.js', 'clock_rules-labs.js'].map(f => './js/' + f));
  assert.match(html, /href="time_clock\.html"/); assert.match(html, /href="rule_find\.html"/);
  assert.match(html, /mx-theme-clock1 mx-grade1/);
  assert.equal(fs.existsSync(new URL(`../${JS}clock_rules_logic.js`, import.meta.url)), false);
});
