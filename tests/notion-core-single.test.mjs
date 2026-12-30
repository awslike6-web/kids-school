// 노션 공용 코드는 한 벌 (2026-12-30): 5분 퀘스트·미술·동화가 쓰던 옛 사본(notion-voca.js, notion-reward*.js)을 지우고 공용 파일을 쓴다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { root, read } from './split-rules.mjs';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const plain = value => JSON.parse(JSON.stringify(value));
const scriptsOf = html => [...html.matchAll(/<script[^>]+src="([^"?]+)/g)].map(m => m[1]);

test('옛 사본 파일이 없고 어느 화면·스크립트도 싣지 않는다', () => {
  const walk = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).flatMap(entry => {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(file);
    return /\.(?:html|js)$/.test(entry.name) ? [file] : [];
  });
  const files = [...fs.readdirSync(root).filter(f => /\.(?:html|js)$/.test(f)), ...walk('kids')];
  assert.ok(files.length > 300);
  for (const file of files) {
    assert.doesNotMatch(path.basename(file), /^notion-(?:voca|reward(?:-quiz|-discussion)?)\.js$/, file);
    assert.doesNotMatch(read(file), /notion-(?:voca|reward(?:-quiz|-discussion)?)\.js/, file);
  }
});

test('퀘스트 화면: 공용 부품을 정해진 순서로 한 번씩 싣고, 퀘스트가 부르는 노션 함수가 모두 있다', () => {
  const names = ['notion-cache-manager', 'notion-api-client', 'study-activity', 'timetable-boost', 'study-log-store', 'learning-log', 'reward-grant', 'notion-study-logger'];
  const all = scriptsOf(read('quest_runner.html'));
  const at = names.map(name => all.indexOf(`./kids/core/${name}.js`));
  assert.ok(at.every(i => i > 0), names[at.indexOf(-1)]);
  assert.deepEqual([...at].sort((a, b) => a - b), at);
  assert.equal(new Set(all).size, all.length, '같은 파일을 두 번 싣지 않는다');
  assert.ok(at.at(-1) < all.indexOf('./kids/subjects/quest/quest_notion_synth.js'));
  // study-activity는 화면 시계를 돌리므로 뺀다(이 시험은 노션 함수 이름만 본다)
  const { sandbox } = loadBrowserScripts(names.filter(n => n !== 'study-activity').map(n => `kids/core/${n}.js`));
  for (const fn of ['fetchVocaUnitFresh', 'fetchVocaMastery', 'updateVocaMasteryProgress', '_loadVocaFromCache', 'sendStudyLogToNotion', 'grantRewardAndShowUI']) {
    assert.equal(typeof sandbox[fn], 'function', fn);
  }
});

test('여러 단원 받기: units는 or로 묶어 한 번에, unit은 하나만, 둘 다 없으면 과목 전체. 정렬은 늘 만든 시각', async () => {
  const { sandbox, calls } = loadBrowserScripts(['kids/core/notion-api-client.js']);
  const has = (property, type, value) => ({ property, [type]: { contains: value } });
  const base = [has('학생', 'multi_select', '민수'), has('과목', 'multi_select', '사회')];
  const unit = value => has('단원', 'rich_text', value);
  await sandbox.fetchVocaUnitFresh({ studentName: '민수', subject: '사회', units: ['06번 - 나폴레옹, 1', '07번'] });
  await sandbox.fetchVocaUnitFresh({ studentName: '민수', subject: '사회', unit: '06번' });
  await sandbox.fetchVocaUnitFresh({ studentName: '민수', subject: '사회', units: [] });
  assert.deepEqual(calls.map(c => plain(c.body.filter)), [
    { and: [...base, { or: [unit('06번 - 나폴레옹, 1'), unit('07번')] }] },
    { and: [...base, unit('06번')] },
    { and: base }
  ]);
  for (const c of calls) assert.deepEqual(plain(c.body.sorts), [{ timestamp: 'created_time', direction: 'ascending' }]);
});

test('여러 단원 받기: 쪽을 끝까지 넘기고, 중간에 실패하면 일부가 아니라 null을 준다', async () => {
  const page = id => ({ id, properties: { 단어: { title: [{ plain_text: id }] } } });
  let n = 0, fail = false;
  const fetch = async () => (++n % 2 ? { ok: true, json: async () => ({ results: [page('a')], has_more: true, next_cursor: 'c' }) }
    : { ok: !fail, status: 503, json: async () => ({ results: [page('b')], has_more: false }) });
  const { sandbox, calls } = loadBrowserScripts(['kids/core/notion-api-client.js'], { fetch });
  assert.deepEqual(plain((await sandbox.fetchVocaUnitFresh({ units: ['1'] })).map(r => r.word)), ['a', 'b']);
  assert.equal(calls[1].body.start_cursor, 'c');
  fail = true;
  assert.equal(await sandbox.fetchVocaUnitFresh({ units: ['1'] }), null);
});
