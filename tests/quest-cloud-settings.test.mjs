// 5분 퀘스트가 다른 기기에서 정한 부모 진도(노션 학습설정)를 따르는지 (2026-12-22)
// 예전: quest_engine.getParentQuestSettings가 이 기기 MINMIN_QUEST_SETTINGS만 읽어,
// 아빠 폰에서 민서 국어 5~8단원을 정해도 민서 폰 퀘스트는 기본값 1단원을 냈다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENGINE = fs.readFileSync(path.join(ROOT, 'kids/subjects/quest/quest_engine.js'), 'utf8');

function load(store = {}) {
  const kv = new Map(Object.entries(store));
  const localStorage = {
    getItem: (k) => (kv.has(k) ? kv.get(k) : null),
    setItem: (k, v) => { kv.set(k, String(v)); },
    removeItem: (k) => { kv.delete(k); }
  };
  const win = { localStorage, console };
  win.window = win;
  const ctx = vm.createContext({ window: win, localStorage, console, Date, Math, JSON });
  vm.runInContext(ENGINE, ctx);
  return win.getParentQuestSettings;
}

const KOREAN_5_8 = ['5단원 (가)', '6단원 (나)', '7단원 (다)', '8단원 (라)'];
const cloud = (child, sets, extra = {}) => JSON.stringify({ questSettings: { [child]: sets }, piggyBank: { coins: 3 }, ...extra });

test('1. 이 기기 저장값이 없어도 노션에서 받아 둔 진도를 쓴다 (민서 폰 문제 재현)', () => {
  const get = load({ MINMIN_CLOUD_SETTINGS_민서: cloud('minseo', { semester: '1-2', korean: KOREAN_5_8, unitSchema: 2 }) });
  assert.deepEqual([...get('minseo').korean], KOREAN_5_8);
});

test('2. 둘 다 있으면 노션 값이 이기고, 노션에 없는 과목은 이 기기 값이 남는다 (진도판과 같은 규칙)', () => {
  const get = load({
    MINMIN_QUEST_SETTINGS: JSON.stringify({ minseo: { korean: '1단원 (1. 기분을 말해요)', math: 'addsub', unitSchema: 2 } }),
    MINMIN_CLOUD_SETTINGS_민서: cloud('minseo', { korean: KOREAN_5_8, unitSchema: 2 })
  });
  const s = get('minseo');
  assert.deepEqual([...s.korean], KOREAN_5_8);
  assert.equal(s.math, 'addsub');
});

test('3. 노션 캐시가 없거나 깨졌으면 지금처럼 이 기기 값, 그것도 없으면 기본값', () => {
  const local = JSON.stringify({ minsu: { english: 'L11' } });
  assert.equal(load({ MINMIN_QUEST_SETTINGS: local })('minsu').english, 'L11');
  assert.equal(load({ MINMIN_QUEST_SETTINGS: local, MINMIN_CLOUD_SETTINGS_민수: '{깨짐' })('minsu').english, 'L11');
  assert.equal(load({ MINMIN_CLOUD_SETTINGS_민수: JSON.stringify({ questSettings: { minsu: ['L1'] } }) })('minsu').english, 'L9');
  assert.equal(load({})('minseo').korean, '1단원 (1. 기분을 말해요)');
});

test('4. 아이 몫만 읽는다: 민서 줄에 섞여 있는 민수 몫은 민서 퀘스트에 들어오지 않는다', () => {
  const mixed = JSON.stringify({ questSettings: { minsu: { english: 'L11' }, minseo: { korean: KOREAN_5_8, unitSchema: 2 } } });
  const get = load({ MINMIN_CLOUD_SETTINGS_민서: mixed });
  assert.equal(get('minsu').english, 'L9', '민수는 민수 줄(MINMIN_CLOUD_SETTINGS_민수)에서만 읽는다');
  assert.equal(get('minseo').english, undefined);
});

test('5. 옛 노션 값의 민서 국어 "1"은 1단원 전체 이름으로 바뀐다', () => {
  const get = load({ MINMIN_CLOUD_SETTINGS_민서: cloud('minseo', { korean: '1' }) });
  assert.equal(get('minseo').korean, '1단원 (1. 기분을 말해요)');
});

test('6. 이 기기에서 노션 마지막 변경보다 뒤에 저장했으면(노션에 못 올라감) 이 기기 값이 이긴다', () => {
  const local = JSON.stringify({ minseo: { korean: ['7단원 (다)'], unitSchema: 2 } });
  const row = cloud('minseo', { korean: KOREAN_5_8, unitSchema: 2 }, { updatedAt: '2026-12-20T10:00:00.000Z' });
  const at = (iso) => JSON.stringify({ minseo: iso });
  const newer = load({ MINMIN_QUEST_SETTINGS: local, MINMIN_CLOUD_SETTINGS_민서: row, MINMIN_QUEST_SETTINGS_SAVED_AT: at('2026-12-21T10:00:00.000Z') });
  assert.deepEqual([...newer('minseo').korean], ['7단원 (다)']);
  const older = load({ MINMIN_QUEST_SETTINGS: local, MINMIN_CLOUD_SETTINGS_민서: row, MINMIN_QUEST_SETTINGS_SAVED_AT: at('2026-12-19T10:00:00.000Z') });
  assert.deepEqual([...older('minseo').korean], KOREAN_5_8, '다른 기기가 나중에 노션을 고쳤으면 노션 값');
});

test('7. 출처마다 따로 정리: 옛 "1"·빈 값·배열은 섞이지 않는다', () => {
  const get = load({
    MINMIN_QUEST_SETTINGS: JSON.stringify({ minseo: { korean: '1단원 (1. 기분을 말해요)', math: 'addsub', unitSchema: 2 }, minsu: ['L1'] }),
    MINMIN_CLOUD_SETTINGS_민서: cloud('minseo', { korean: '1', math: '' })
  });
  const s = get('minseo');
  assert.equal(s.korean, '1단원 (1. 기분을 말해요)', '옛 노션 "1"은 합치기 전에 바뀜');
  assert.equal(s.math, 'addsub', '노션의 빈 값은 이 기기 값을 지우지 않음');
  assert.equal(get('minsu').english, 'L9', '배열로 깨진 이 기기 값은 버리고 기본값');
});

test('8. 노션 변경 시각을 모르면 노션 값, 빈 단원 목록은 이 기기 값을 지우지 않음', () => {
  const local = JSON.stringify({ minseo: { korean: ['7단원 (다)'], english: ['L2'], unitSchema: 2 } });
  const saved = JSON.stringify({ minseo: '2026-12-21T10:00:00.000Z' });
  const get = load({ MINMIN_QUEST_SETTINGS: local, MINMIN_QUEST_SETTINGS_SAVED_AT: saved,
    MINMIN_CLOUD_SETTINGS_민서: cloud('minseo', { korean: KOREAN_5_8, english: [], unitSchema: 2 }) });
  assert.deepEqual([...get('minseo').korean], KOREAN_5_8);
  assert.deepEqual([...get('minseo').english], ['L2']);
});
