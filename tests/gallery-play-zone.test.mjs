// 갤러리 놀이 구역: 종류 세기, 함께 고르기, 오늘의 퍼즐 후보, 저장, 놀이터 입구 (docs/gallery_puzzle_spec.md §3·§5·§7)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { loadBrowserScripts } from './browser-sandbox.mjs';
import { read, root, assetTags } from './split-rules.mjs';

const G = 'kids/common_space/';
const PARTS = ['gallery-spot-diff.js', 'gallery-puzzle-core.js', 'gallery-puzzle.js', 'gallery-play-zone.js'].map(f => G + f);
function load(store = {}) {
    const writes = [];
    const { sandbox } = loadBrowserScripts([], { storage: {
        getItem: k => store[k] ?? null, setItem: (k, v) => { writes.push(k); store[k] = v; }, removeItem: k => { delete store[k]; } } });
    sandbox.document = { getElementById: () => null, createElement: () => ({ children: [], append(...e) { this.children.push(...e); } }) };
    for (const file of ['kids/subjects/quest/monster_roster.js', ...PARTS]) vm.runInContext(read(file), sandbox, { filename: file });
    return { sandbox, zone: sandbox.GalleryPlayZone, puzzle: sandbox.GalleryPuzzle, writes };
}
const works = vm.runInNewContext(`${read('kids/data/gallery-data.js')};DEFAULT_GALLERY_DATA`);

test('실제 작품에서 종류를 찾는다', () => {
    const { zone, puzzle } = load();
    const count = key => works.filter(w => zone.kindsOf(w).includes(key)).length;
    assert.equal(count('video'), works.filter(w => w.videoUrl).length);
    assert.equal(count('spot'), works.filter(w => w.spotDiff).length);
    assert.equal(count('runner'), works.filter(w => w.characters).length);
    const out = works.filter(w => !puzzle.canPlay(w));
    assert.ok(out.length && out.every(w => w.category === '상장/기념'));
});

test('고르기: 0개가 되면 전체로, 특별한 날에는 풀린다', () => {
    const { sandbox, zone } = load();
    const made = [];
    const el = () => { const e = { children: [], classList: { toggle() {} }, setAttribute() {}, append() {}, hidden: false,
        addEventListener(_, fn) { e.click = fn; }, replaceChildren(...c) { e.children = c; } }; made.push(e); return e; };
    const host = el(); let draws = 0;
    sandbox.document = { getElementById: id => (id === 'playZone' ? host : null), createElement: el };
    sandbox.renderGallery = () => { draws++; };
    const video = { id: 'v', videoUrl: 'a.mp4' }, plain = { id: 'p' };
    zone.render([video, plain]);
    assert.equal(zone.matches(plain), true);
    const pill = host.children.find(b => b.textContent === '🎬 움직이는 작품 1');
    pill.click(); assert.equal(draws, 1);
    assert.equal(zone.matches(plain), false); assert.equal(zone.matches(video), true);
    zone.render([plain]);
    assert.equal(zone.matches(plain), true); assert.equal(pill.disabled, true);
    zone.render([video]); pill.click(); zone.render(null);
    assert.equal(host.hidden, true); assert.equal(zone.matches(plain), true);
});

test('카드 표시: 해당하는 것만, 완성 도장은 그 아이에게만', () => {
    const { zone } = load({ gallery_puzzle_v1_son: JSON.stringify({ v: 1, done: { a: { s: '2026-12-22' } }, current: null }) });
    const labels = (item, child) => zone.badges(item, child)?.children.map(c => c.textContent) ?? null;
    assert.deepEqual(labels({ id: 'a', videoUrl: 'x' }, 'son'), ['🎬 동영상 포함', '🧩 완성']);
    assert.equal(labels({ id: 'a' }, 'daughter'), null);
    assert.equal(labels({ id: 'a' }, 'parent'), null);
});

test('저장: 아이 키만 읽고, 불러오기만으로는 쓰지 않는다', () => {
    const current = { artId: 'a', level: 's', cols: 3, rows: 4, seed: 1, prefilled: [], placed: [3] };
    const { puzzle, writes } = load({ gallery_puzzle_v1_daughter: JSON.stringify({ v: 1, done: {}, current }) });
    assert.equal(puzzle.currentOf('daughter').artId, 'a');
    for (const who of ['son', 'parent', undefined]) assert.equal(puzzle.currentOf(who), null);
    assert.deepEqual(writes, []);
});

test('새 부품은 노션·보상·학습시간을 부르지 않고 innerHTML을 쓰지 않는다', () => {
    for (const file of PARTS.slice(1)) {
        assert.doesNotMatch(read(file), /fetch\(|notion|XMLHttpRequest|sendBeacon|rewardGrant|studyActivity|innerHTML|speechSynthesis/i, file);
    }
});

test('갤러리 화면: 부품을 순서대로 싣고 자리가 있다', () => {
    const html = read(G + 'gallery.html'), urls = assetTags(html, 'script').map(t => t.url);
    const order = ['gallery-spot-diff.js', 'monster_roster.js', 'gallery-puzzle-core.js', 'gallery-puzzle.js', 'gallery-play-zone.js',
        'gallery-modal-manager.js', 'gallery_controller.js'].map(name => urls.findIndex(u => u.endsWith('/' + name)));
    assert.ok(order.every(i => i >= 0)); assert.deepEqual(order, [...order].sort((a, b) => a - b));
    for (const id of ['playZone', 'modalPuzzleBtn']) assert.match(html, new RegExp(`id="${id}"`));
});

test('두 아이의 놀이터 목록에 퍼즐과 빙고가 있고 모든 카드가 실제 파일로 이어진다', () => {
    const items = vm.runInNewContext(`${read('kids/js/lobby_config.js')};PLAYGROUND_ITEMS`, { window: {}, document: {}, localStorage: { getItem: () => null } });
    for (const child of ['minsu', 'minseo']) {
        const links = items[child].map(i => i.href);
        assert.ok(links.includes('kids/common_space/gallery.html?play=puzzle'), child);
        assert.ok(links.includes('kids/playground/family/bingo.html'), child);
        for (const href of links) assert.ok(fs.existsSync(path.join(root, href.split('?')[0])), href);
    }
    assert.match(read('kids/playground/index.html'), /href="\.\.\/common_space\/gallery\.html\?play=puzzle"/);
});
