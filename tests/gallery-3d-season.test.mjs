// tests/gallery-3d-season.test.mjs — 3D 전시관 달별 전시실·시즌 장식 계약 시험
// 명세: docs/gallery_3d_hall_spec.md §8-7
'use strict';

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const EPS = 1e-9;
const MAX_LINES = 800;

const root = new URL('../', import.meta.url);
const layoutPath = new URL('kids/common_space/gallery-3d-layout.js', root);
const scenePath = new URL('kids/common_space/gallery-3d-scene.js', root);
const seasonPath = new URL('kids/common_space/gallery-3d-season.js', root);
const hallPath = new URL('kids/common_space/gallery-3d-hall.js', root);
const htmlPath = new URL('kids/common_space/gallery.html', root);

function loadInCleanVm(fileUrl, filename) {
  const source = readFileSync(fileUrl, 'utf8');
  const forbidden = () => {
    throw new Error('DOM·저장소·네트워크 접근 금지 위반');
  };
  const context = { fetch: forbidden };
  Object.defineProperties(context, {
    document: { get: forbidden },
    localStorage: { get: forbidden },
  });
  context.window = context;
  vm.runInNewContext(source, context, { filename });
  return context;
}

function stripComments(source) {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function assertNear(actual, expected, msg) {
  assert.ok(
    Math.abs(actual - expected) < EPS,
    `${msg || '실수 불일치'}: actual=${actual}, expected=${expected}`
  );
}

function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

function makeItem(id, date) {
  return {
    id,
    title: `작품 ${id}`,
    caption: `설명 ${id}`,
    date,
    imageUrl: `https://example.com/${id}.jpg`,
    hasCutout: false,
    characterUrl: '',
  };
}

const layoutCtx = loadInCleanVm(layoutPath, 'gallery-3d-layout.js');
const L = layoutCtx.Gallery3DLayout;
const seasonCtx = loadInCleanVm(seasonPath, 'gallery-3d-season.js');
const S = seasonCtx.Gallery3DSeason;

const layoutSource = readFileSync(layoutPath, 'utf8');
const sceneSource = readFileSync(scenePath, 'utf8');
const seasonSource = readFileSync(seasonPath, 'utf8');
const hallSource = readFileSync(hallPath, 'utf8');
const htmlSource = readFileSync(htmlPath, 'utf8');

const seasonCodeOnly = stripComments(seasonSource);
const hallCodeOnly = stripComments(hallSource);

test('1. 시즌 모듈이 DOM·fetch·localStorage 없이 로드되고 Gallery3DSeason 하나만 공개한다', () => {
  assert.ok(S && typeof S === 'object');
  assert.equal(Object.isFrozen(S), true);
  assert.equal(Object.isFrozen(S.SEASON_DECOR), true);
  const exposed = Object.keys(seasonCtx).filter((k) => k !== 'fetch' && k !== 'window');
  assert.deepEqual(exposed, ['Gallery3DSeason']);
});

test('2. 달별 묶기 표본(12월 3점 → 11월 12점 → 날짜 없음 1점)의 방·번호·라벨·경계가 맞다', () => {
  const items = [];
  for (let i = 1; i <= 3; i += 1) items.push(makeItem(`dec-${i}`, `2026-12-0${i}`));
  for (let i = 1; i <= 12; i += 1) {
    items.push(makeItem(`nov-${i}`, `2026-11-${String(i).padStart(2, '0')}`));
  }
  items.push(makeItem('none-1', ''));

  const layout = L.buildLayout(items, { groupBy: 'month' });
  assert.equal(layout.rooms.length, 4);
  assert.deepEqual(toPlain(layout.rooms.map((r) => r.monthNum)), [12, 11, 11, 0]);
  assert.deepEqual(toPlain(layout.rooms.map((r) => r.month)), ['2026-12', '2026-11', '2026-11', '']);
  assert.deepEqual(toPlain(layout.rooms.map((r) => [r.part, r.parts])), [[1, 1], [1, 2], [2, 2], [1, 1]]);
  assert.deepEqual(toPlain(layout.rooms.map((r) => r.label)), [
    '2026년 12월',
    '2026년 11월 · 1',
    '2026년 11월 · 2',
    '',
  ]);
  assert.deepEqual(toPlain(layout.rooms.map((r) => [r.firstIndex, r.lastIndex])), [
    [0, 2],
    [3, 12],
    [13, 14],
    [15, 15],
  ]);

  for (const r of layout.rooms) {
    for (let idx = r.firstIndex; idx <= r.lastIndex; idx += 1) {
      assert.equal(layout.frames[idx].roomIndex, r.index);
      assert.equal(layout.frames[idx].index, idx);
    }
  }

  const lastFrame = layout.frames[layout.frames.length - 1];
  assertNear(layout.bounds.minZ, lastFrame.z - L.CONST.END_GAP + 0.7, 'bounds.minZ');
});

test('3. 서로 다른 방의 액자가 같은 z를 쓰지 않고 인접 방 간격이 4.8m다', () => {
  const items = [
    makeItem('d1', '2026-12-03'),
    makeItem('d2', '2026-12-02'),
    makeItem('d3', '2026-12-01'),
    makeItem('n1', '2026-11-10'),
    makeItem('n2', '2026-11-05'),
  ];
  const layout = L.buildLayout(items, { groupBy: 'month' });

  // 12월 방(3점): 마지막 줄은 왼쪽만
  assert.equal(layout.frames[2].side, 'left');
  assertNear(layout.frames[2].z, -7.2, '12월 마지막 줄 z');

  // 11월 방 첫 액자: 왼쪽, z = -12
  assert.equal(layout.frames[3].side, 'left');
  assertNear(layout.frames[3].z, -12, '11월 첫 줄 z');
  assertNear(layout.frames[2].z - layout.frames[3].z, 4.8, '인접 방 간격');

  // 다른 방 액자 z 비중복
  const roomZSets = layout.rooms.map(() => new Set());
  for (const f of layout.frames) roomZSets[f.roomIndex].add(f.z);
  for (let a = 0; a < roomZSets.length; a += 1) {
    for (let b = a + 1; b < roomZSets.length; b += 1) {
      for (const z of roomZSets[a]) {
        assert.equal(roomZSets[b].has(z), false, `방 ${a}과 방 ${b}이 같은 z=${z}를 씀`);
      }
    }
  }
});

test('4. 방 경계가 이어지고 모든 액자가 자기 방 구간 안에 있으며 끝벽까지 덮는다', () => {
  const items = [
    makeItem('d1', '2026-12-03'),
    makeItem('d2', '2026-12-02'),
    makeItem('d3', '2026-12-01'),
    makeItem('n1', '2026-11-10'),
    makeItem('o1', '2026-10-01'),
  ];
  const layout = L.buildLayout(items, { groupBy: 'month' });
  const { rooms, frames } = layout;

  assertNear(rooms[0].zStart, 0, '첫 방 zStart');
  assertNear(rooms[0].zEnd, -9.6, '방 0~1 경계 중점');
  assertNear(rooms[1].zStart, -9.6, '방 1 zStart');

  for (let k = 0; k < rooms.length - 1; k += 1) {
    assertNear(rooms[k].zEnd, rooms[k + 1].zStart, `방 ${k}~${k + 1} 연속`);
  }
  const endWallZ = frames[frames.length - 1].z - L.CONST.END_GAP;
  assertNear(rooms[rooms.length - 1].zEnd, endWallZ, '마지막 방 zEnd');

  for (const f of frames) {
    const rm = rooms[f.roomIndex];
    assert.ok(f.z <= rm.zStart && f.z >= rm.zEnd, `액자 ${f.id}가 방 ${rm.index} 구간 밖`);
  }
});

test('5. groupBy 없이 부르면 출력이 기존과 같고 새 칸을 더하지 않는다', () => {
  const items = [
    makeItem('a', '2026-12-01'),
    makeItem('b', '2026-11-01'),
  ];
  const layout = L.buildLayout(items);
  assert.equal(layout.rooms.length, 1);
  assert.equal('month' in layout.rooms[0], false);
  assert.equal('monthNum' in layout.rooms[0], false);
  assert.equal('part' in layout.rooms[0], false);
  assert.equal('parts' in layout.rooms[0], false);
  assertNear(layout.frames[0].z, -4);
  assertNear(layout.frames[1].z, -4);
});

test('5-1. 경계 입력: 빈 배열, 다른 해 같은 달, 날짜 없음 11점, 홀수 perRoom, 비정규 날짜', () => {
  const empty = L.buildLayout([], { groupBy: 'month' });
  assert.deepEqual(toPlain(empty.frames), []);
  assert.deepEqual(toPlain(empty.rooms), []);

  const diffYears = L.buildLayout(
    [makeItem('y26', '2026-12-01'), makeItem('y25', '2025-12-01')],
    { groupBy: 'month' }
  );
  assert.equal(diffYears.rooms.length, 2);
  assert.equal(diffYears.rooms[0].parts, 1);
  assert.equal(diffYears.rooms[1].parts, 1);
  assert.equal(diffYears.rooms[0].label, '2026년 12월');
  assert.equal(diffYears.rooms[1].label, '2025년 12월');

  const noDates = Array.from({ length: 11 }, (_, i) => makeItem(`u${i}`, ''));
  const noDateLayout = L.buildLayout(noDates, { groupBy: 'month' });
  assert.equal(noDateLayout.rooms.length, 2);
  assert.deepEqual(toPlain(noDateLayout.rooms.map((r) => [r.label, r.part, r.parts, r.monthNum])), [
    ['', 1, 1, 0],
    ['', 1, 1, 0],
  ]);

  const fiveDec = Array.from({ length: 5 }, (_, i) => makeItem(`m${i}`, '2026-12-01'));
  const oddPerRoom = L.buildLayout(fiveDec, { groupBy: 'month', perRoom: 3 });
  assert.equal(oddPerRoom.rooms.length, 2);
  assert.equal(oddPerRoom.rooms[0].lastIndex, 3); // 3 → 4로 올림
  assert.equal(oddPerRoom.rooms[1].firstIndex, 4);

  const badDates = L.buildLayout(
    [
      makeItem('b1', '2026-13-01'),
      makeItem('b2', '2026-12'),
      makeItem('b3', '2026-12-01T00:00'),
      makeItem('b4', '2026-00-10'),
    ],
    { groupBy: 'month' }
  );
  assert.equal(badDates.rooms.length, 1);
  assert.equal(badDates.rooms[0].month, '');
  assert.equal(badDates.rooms[0].monthNum, 0);
  assert.equal(badDates.rooms[0].label, '');
});

test('5-2. sortByDateDesc: 내림차순, 안정 정렬, 비정규·빈 날짜 맨 뒤, 원본 불변', () => {
  const input = [
    makeItem('bad1', '2026-13-01'),
    makeItem('oct1', '2026-10-05'),
    makeItem('dec1', '2026-12-01'),
    makeItem('empty', ''),
    makeItem('dec2', '2026-12-01'),
    makeItem('dec3', '2026-12-20'),
    makeItem('iso', '2026-12-25T09:00'),
  ];
  const snap = toPlain(input);
  const sorted = L.sortByDateDesc(input);

  assert.deepEqual(toPlain(sorted.map((x) => x.id)), [
    'dec3', 'dec1', 'dec2', 'oct1', 'bad1', 'empty', 'iso',
  ]);
  assert.deepEqual(toPlain(input), snap, '원본 배열이 변경되지 않아야 한다');
  assert.notEqual(sorted, input);
});

test('6. decorFor와 labelFor가 12월 장식과 폴백을 올바르게 처리한다', () => {
  const decRoom = { monthNum: 12, label: '2026년 12월' };
  const novRoom = { monthNum: 11, label: '2026년 11월' };
  const noneRoom = { monthNum: 0, label: '' };

  assert.equal(S.decorFor(decRoom)?.key, 'xmas');
  assert.equal(S.decorFor(novRoom), null);
  assert.equal(S.decorFor(noneRoom), null);
  assert.equal(S.decorFor({}), null);

  assert.equal(S.labelFor(decRoom, '전시실 1'), '🎄 2026년 12월');
  assert.equal(S.labelFor({ monthNum: 12, label: '' }, '전시실 1'), '🎄 전시실 1');
  assert.equal(S.labelFor(novRoom, '전시실 2'), '2026년 11월');
  assert.equal(S.labelFor(noneRoom, '전시실 3'), '전시실 3');
});

test('7. snowPositions: 개수×3, 상자 내부, 시드 결정성', () => {
  const box = { minX: -3.5, maxX: 3.5, minY: 0.2, maxY: 3.8, minZ: -12, maxZ: 0 };
  const a = S.snowPositions(60, box, 0);
  const b = S.snowPositions(60, box, 0);
  const c = S.snowPositions(60, box, 1);

  assert.equal(Array.isArray(a), true);
  assert.equal(a.length, 60 * 3);
  assert.deepEqual(toPlain(a), toPlain(b), '같은 seed는 같은 결과여야 한다');
  assert.notDeepEqual(toPlain(a), toPlain(c), '다른 seed는 다른 결과여야 한다');

  for (let i = 0; i < a.length; i += 3) {
    assert.ok(a[i] >= box.minX && a[i] <= box.maxX, 'x 범위');
    assert.ok(a[i + 1] >= box.minY && a[i + 1] <= box.maxY, 'y 범위');
    assert.ok(a[i + 2] >= box.minZ && a[i + 2] <= box.maxZ, 'z 범위');
  }
});

test('8. 정적 검사: 시즌 모듈 금지어·필수 API, 엔진 연결, 4개 파일 모두 800줄 미만', () => {
  const forbidden = [
    'PointLight',
    'SpotLight',
    'castShadow',
    'Math.random',
    'localStorage',
    'innerHTML',
    'speechSynthesis',
  ];
  for (const word of forbidden) {
    assert.equal(seasonCodeOnly.includes(word), false, `시즌 모듈 금지어 ${word}`);
  }
  assert.ok(seasonCodeOnly.includes('InstancedMesh'), 'InstancedMesh 사용');
  assert.ok(seasonCodeOnly.includes('Points'), 'Points 사용');
  assert.ok(hallCodeOnly.includes('Gallery3DSeason'), '엔진에 Gallery3DSeason 연결');
  assert.ok(hallCodeOnly.includes('groupBy'), '엔진에 groupBy 전달');

  for (const [name, src] of [
    ['gallery-3d-layout.js', layoutSource],
    ['gallery-3d-scene.js', sceneSource],
    ['gallery-3d-season.js', seasonSource],
    ['gallery-3d-hall.js', hallSource],
  ]) {
    const lines = src.split(/\r?\n/).length;
    assert.ok(lines < MAX_LINES, `${name} 줄 수(${lines})가 ${MAX_LINES} 미만이어야 한다`);
  }
});

test('9. gallery.html 스크립트 순서: layout < scene < season < hall < gallery_controller.js (상대 경로)', () => {
  const layoutM = htmlSource.match(/<script\b[^>]*src="\.\/gallery-3d-layout\.js(?:\?[^"]*)?"/);
  const sceneM = htmlSource.match(/<script\b[^>]*src="\.\/gallery-3d-scene\.js(?:\?[^"]*)?"/);
  const seasonM = htmlSource.match(/<script\b[^>]*src="\.\/gallery-3d-season\.js(?:\?[^"]*)?"/);
  const hallM = htmlSource.match(/<script\b[^>]*src="\.\/gallery-3d-hall\.js(?:\?[^"]*)?"/);
  const ctrlM = htmlSource.match(/<script\b[^>]*src="\.\/gallery_controller\.js(?:\?[^"]*)?"/);

  assert.ok(layoutM && sceneM && seasonM && hallM && ctrlM, '5개 상대 경로 스크립트 모두 필요');
  assert.ok(layoutM.index < sceneM.index, 'layout < scene');
  assert.ok(sceneM.index < seasonM.index, 'scene < season');
  assert.ok(seasonM.index < hallM.index, 'season < hall');
  assert.ok(hallM.index < ctrlM.index, 'hall < gallery_controller');
});
