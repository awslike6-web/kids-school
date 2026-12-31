import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// 정밀 독해 단답 채점(ReadingEngine.checkShortAnswer)의 계약:
// 띄어쓰기·영어 대소문자·끝의 문장 부호는 보지 않고, 대문자를 빠뜨리면 맞게 하되 바른 표기를 알려 준다.
// (2026-12-31 제보: 5-1 1단원 3번 「I'm from _____ .」에 korea라고 쓰면 오답이었다)
const sandbox = {
  console, setTimeout, clearTimeout, addEventListener() {},
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  sessionStorage: { getItem: () => null, setItem() {} },
};
sandbox.window = sandbox;
vm.createContext(sandbox);
vm.runInContext(readFileSync(new URL('../kids/core/reading_engine.js', import.meta.url), 'utf8'), sandbox);
const check = (answer, text) => sandbox.ReadingEngine.checkShortAnswer({ answer }, text);

test('대소문자·띄어쓰기·끝의 문장 부호가 달라도 맞는다', () => {
  for (const text of ['Korea', 'korea', 'KOREA', ' Korea. ', 'korea!']) assert.equal(check('Korea', text).ok, true, text);
  for (const text of ['name', 'Name', 'name?']) assert.equal(check('name', text).ok, true, text);
  assert.equal(check('재활용 쓰레기', '재활용쓰레기').ok, true);
  assert.equal(check('떡볶이', '떡볶이.').ok, true);
});

test('대문자로 시작하는 정답을 소문자로 썼을 때만 바른 표기를 알려 준다', () => {
  assert.match(check('Korea', 'korea').note, /대문자.*「Korea」/);
  assert.match(check('Sure', 'sure.').note, /「Sure」/);
  for (const [answer, text] of [['Korea', 'Korea'], ['Korea', 'KOREA'], ['name', 'Name'], ['편견', '편견']]) {
    assert.equal(check(answer, text).note, '', text);
  }
});

test('다른 낱말·빈 답·정답 없는 문항은 틀리다', () => {
  for (const text of ['Korean', 'Kore', '한국', '', '   ', '...']) assert.equal(check('Korea', text).ok, false, text);
  assert.equal(check('', 'a').ok, false);
  assert.equal(check(undefined, 'undefined').ok, false);
  assert.equal(check(null, '').ok, false);
});

test('정답이 여러 개면 그중 하나와 맞으면 되고, 맞은 표기로 알려 준다', () => {
  assert.equal(check(['Korea', 'South Korea'], 'southkorea').ok, true);
  assert.match(check(['Korea', 'South Korea'], 'south korea').note, /「South Korea」/);
  assert.equal(check([3, '셋'], '3').ok, true);
});
