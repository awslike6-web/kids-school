// 작품 퍼즐: 계산 부품과 저장 규칙 (docs/gallery_puzzle_spec.md §4·§5)
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const CORE = 'kids/common_space/gallery-puzzle-core.js', UI = 'kids/common_space/gallery-puzzle.js';
const { sandbox } = loadBrowserScripts([CORE]);
const core = sandbox.GalleryPuzzleCore;
const plain = v => JSON.parse(JSON.stringify(v));

test('칸 수: 세로·가로·정사각과 경계', () => {
    assert.deepEqual(plain(core.LEVELS.map(l => { const g = core.gridFor(l, 750, 1000); return g.cols * g.rows; })), [6, 12, 24, 35, 48]);
    assert.deepEqual(plain(core.gridFor('xs', 1000, 750)), { cols: 3, rows: 2 });
    for (const w of [900, 1100]) assert.deepEqual(plain(core.gridFor('s', w, 1000)), { cols: 3, rows: 3 });
    assert.deepEqual(plain(core.gridFor('s', 899, 1000)), { cols: 3, rows: 4 });
    assert.deepEqual(plain(core.gridFor('s', 1101, 1000)), { cols: 4, rows: 3 });
    for (const bad of [['s', 0, 10], ['s', 10, NaN], ['zz', 10, 10]]) assert.equal(core.gridFor(...bad), null);
});

test('잠금: 폰에서 35조각은 열리고 48조각은 잠기며 태블릿에서는 열린다', () => {
    assert.equal(core.levelFits('l', 750, 1000, 344, 540), true);
    assert.equal(core.levelFits('xl', 750, 1000, 344, 540), false);
    assert.equal(core.levelFits('xl', 750, 1000, 760, 800), true);
    assert.equal(core.levelFits('xs', 750, 1000, 0, 540), false);
});

test('변: 이웃 조각은 같은 선을 나눠 쓰고 바깥은 곧다', () => {
    const grid = { cols: 3, rows: 4 }, W = 90, H = 100, edges = core.makeEdges(3, 4, 77);
    assert.equal(edges.h.length, 9); assert.equal(edges.v.length, 8);
    assert.deepEqual(plain(core.makeEdges(3, 4, 77)), plain(edges));
    assert.ok([...edges.h, ...edges.v].every(n => n === 1 || n === -1));
    // 경로의 모든 점을 판 좌표로 옮기면, 맞닿은 두 조각이 볼록의 꼭대기 점을 함께 갖는다
    const points = i => new Set(core.piecePath(i, grid, edges, W, H).flatMap(([, ...n]) => {
        const out = [];
        for (let k = 0; k < n.length; k += 2) out.push(`${(n[k] + (i % 3) * W).toFixed(3)},${(n[k + 1] + Math.floor(i / 3) * H).toFixed(3)}`);
        return out;
    }));
    const shared = (a, b) => [...points(a)].filter(p => points(b).has(p)).length;
    for (let i = 0; i < 12; i++) {
        if (i % 3 < 2) assert.ok(shared(i, i + 1) >= 10, `${i}-${i + 1}`);
        if (i < 9) assert.ok(shared(i, i + 3) >= 10, `${i}-${i + 3}`);
    }
    const first = core.piecePath(0, grid, edges, W, H);
    assert.deepEqual(plain(first.slice(0, 2)), [['M', 0, 0], ['L', W, 0]]);
    assert.deepEqual(plain(first.at(-1)), ['L', 0, 0]);
    const reach = Math.max(...first.flatMap(([, ...n]) => n));
    assert.ok(reach <= H + 90 * core.TAB * 1.1 + 1e-9);
});

test('섞기: 빠지거나 겹치지 않고 seed로 다시 만들 수 있다', () => {
    const list = Array.from({ length: 35 }, (_, i) => i), a = plain(core.shuffled(9, list));
    assert.deepEqual([...a].sort((x, y) => x - y), list);
    assert.notDeepEqual(a, list);
    assert.deepEqual(plain(core.shuffled(9, list)), a);
});

test('밋밋한 조각: 문턱 8, 40% 상한, 같은 값은 번호 순', () => {
    assert.deepEqual(plain(core.flatPieces([7.9, 8, 30, 40, 50])), [0]);
    assert.deepEqual(plain(core.flatPieces(Array(12).fill(0))), [0, 1, 2, 3]);
    assert.deepEqual(plain(core.flatPieces([5, 5, 1, 90, 90, 90])), [0, 2]);
    // 왼쪽 칸은 단색, 오른쪽 칸은 흑백 줄무늬
    const data = new Uint8ClampedArray(4 * 2 * 4);
    [200, 200, 0, 255, 200, 200, 0, 255].forEach((v, i) => data.fill(v, i * 4, i * 4 + 4));
    const dev = core.cellDeviations(data, 4, 2, { cols: 2, rows: 1 });
    assert.ok(dev[0] < 1e-4); assert.ok(Math.abs(dev[1] - 127.5) < 1e-4);
});

test('판정: 제자리·이웃·판 밖, 민서는 더 너그럽다', () => {
    const g = { cols: 3, rows: 4 };
    assert.equal(core.nearestCell(150, 150, g, 100, 100), 4);
    assert.equal(core.nearestCell(300, 400, g, 100, 100), 11);
    assert.equal(core.nearestCell(-1, 50, g, 100, 100), -1);
    assert.equal(core.isHit(4, 150, 150, g, 100, 100, .5), true);
    assert.equal(core.isHit(4, 250, 150, g, 100, 100, .65), false);
    assert.equal(core.isHit(4, 208, 150, g, 100, 100, .5), false);
    assert.equal(core.isHit(4, 208, 150, g, 100, 100, .65), true);
    assert.equal(core.isHit(0, -5, 50, g, 100, 100, .65), false);
});

test('오늘의 퍼즐: 같은 날 같은 결과, 순서 무관, 후보가 없으면 null', () => {
    const ids = ['c', 'a', 'b', 'd', 'e'];
    assert.equal(core.pickDaily(ids, '2026-12-22', 'son'), core.pickDaily([...ids].reverse(), '2026-12-22', 'son'));
    assert.deepEqual(ids, ['c', 'a', 'b', 'd', 'e']);
    const month = Array.from({ length: 30 }, (_, i) => core.pickDaily(ids, `2026-12-${String(i + 1).padStart(2, '0')}`, 'son'));
    assert.equal(new Set(month).size, 5);
    assert.equal(core.pickDaily([], '2026-12-22', 'son'), null);
});

const current = (extra = {}) => ({ artId: 'x', level: 's', cols: 3, rows: 4, seed: 5, prefilled: [2], placed: [0, 1], ...extra });
test('저장값: 깨졌거나 앞뒤가 안 맞으면 그 부분만 버린다', () => {
    const empty = { v: 1, done: {}, current: null };
    for (const raw of [null, '', '{oops', '[]', '{"v":2}', 7]) assert.deepEqual(plain(core.cleanSave(raw)), empty);
    const ok = { v: 1, done: { x: { s: '2026-12-22' } }, current: current() };
    assert.deepEqual(plain(core.cleanSave(JSON.stringify(ok))), ok);
    const bad = [{ placed: [12] }, { placed: [1, 1] }, { placed: [2] }, { placed: [1.5] }, { cols: 5 }, { level: 'q' }, { seed: -1 },
        { prefilled: undefined }, { placed: [0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11] }];
    for (const extra of bad) {
        const got = plain(core.cleanSave({ ...ok, current: current(extra) }));
        assert.equal(got.current, null, JSON.stringify(extra));
        assert.deepEqual(got.done, ok.done);
    }
    assert.deepEqual(plain(core.cleanSave({ v: 1, done: { x: { s: 'soon', q: '2026-12-22' }, y: 3 } })).done, {});
});
