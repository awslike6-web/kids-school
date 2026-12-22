// 확대 퀴즈·짝 맞추기·다시 색칠하기 (docs/gallery_games_spec.md)
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { loadBrowserScripts } from './browser-sandbox.mjs';
import { read, assetTags } from './split-rules.mjs';

const G = 'kids/common_space/', GAMES = ['gallery-game-kit.js', 'gallery-zoom-quiz.js', 'gallery-memory.js'].map(f => G + f);
const { sandbox } = loadBrowserScripts([], {});
sandbox.URLSearchParams = URLSearchParams;
for (const file of [...GAMES, G + 'gallery-play-zone.js']) vm.runInContext(read(file), sandbox, { filename: file });
const kit = sandbox.GalleryGameKit, plain = v => JSON.parse(JSON.stringify(v));

test('확대할 자리: 가장자리는 빼고 무늬 많은 칸, 없으면 가운데', () => {
    const grid = { cols: 5, rows: 5 }, values = Array(25).fill(1);
    values[0] = 99; values[12] = 50; // 0은 모서리, 12는 한가운데
    assert.deepEqual(plain(kit.pickSpot(values, grid, 0)), { x: .5, y: .5 });
    for (const roll of [0, .3, .6, .999]) {
        const spot = kit.pickSpot(values, grid, roll);
        assert.ok(spot.x > .2 && spot.x < .8 && spot.y > .2 && spot.y < .8);
    }
    assert.deepEqual(plain(kit.pickSpot([1], { cols: 1, rows: 1 }, .5)), { x: .5, y: .5 });
});

test('자를 네모: 그림 밖으로 안 나가고, 0이면 그림 전체', () => {
    for (const [w, h] of [[400, 300], [300, 400], [200, 200]]) for (const f of [.16, .5, 1]) for (const p of [0, .5, 1]) {
        const r = kit.cropRect({ x: p, y: p }, w, h, f);
        assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.side <= w + 1e-9 && r.y + r.side <= h + 1e-9);
        assert.ok(Math.abs(r.side - Math.min(w, h) * f) < 1e-9);
    }
    assert.deepEqual(plain(kit.cropRect({ x: 0, y: 0 }, 400, 300, 0)), { x: 0, y: -50, side: 400 });
});

test('문제: 정답이 보기에 한 번만 있고 보기가 겹치지 않으며, 헷갈리게는 같은 분야 먼저', () => {
    const items = Array.from({ length: 12 }, (_, i) => ({ id: `a${i}`, category: i % 2 ? '그림' : '공예' }));
    const rounds = kit.makeRounds(items, 5, 4, true);
    assert.equal(rounds.length, 5);
    assert.equal(new Set(rounds.map(r => r.answer.id)).size, 5);
    for (const { answer, choices } of rounds) {
        assert.equal(new Set(choices.map(c => c.id)).size, 4);
        assert.equal(choices.filter(c => c === answer).length, 1);
        assert.ok(choices.every(c => c.category === answer.category));
    }
    assert.equal(kit.makeRounds(items.slice(0, 3), 5, 4, false).length, 0);
});

test('카드 칸: 모두 들어가고 폰에서도 48px 이상', () => {
    for (const [w, h] of [[344, 690], [784, 280], [784, 1180]]) for (const n of [6, 8, 12, 16, 20]) {
        const g = kit.bestGrid(n, w, h, 8);
        assert.ok(g.cols * g.rows >= n && g.size >= 48, `${n} ${w}x${h}`);
        assert.ok(g.cols * g.size + (g.cols - 1) * 8 <= w && g.rows * g.size + (g.rows - 1) * 8 <= h);
    }
});

test('다시 색칠하기 주소: 아카이브 작품만, 부모는 없음', () => {
    const zone = sandbox.GalleryPlayZone, base = 'https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/';
    const works = vm.runInNewContext(`${read('kids/data/gallery-data.js')};DEFAULT_GALLERY_DATA`);
    const ui = read('kids/subjects/art/js/art-studio-ui.js');
    const source = ui.slice(ui.indexOf('  const photoUrl ='), ui.indexOf('  async function openGalleryPhoto'));
    const photoUrl = new Function('ARCHIVE', `${source}; return photoUrl;`)(base);
    for (const item of works) { // 갤러리가 만든 주소를 스튜디오가 같은 사진으로 되돌린다
        const query = new URLSearchParams(zone.recolorHref(item, 'daughter').split('?')[1]);
        assert.equal(query.get('user'), 'minseo');
        assert.equal(decodeURIComponent(photoUrl(query.get('photo'))), decodeURIComponent(item.imageUrl), item.id);
    }
    assert.equal(zone.recolorHref(works[0], 'parent'), '');
    assert.equal(zone.recolorHref({ imageUrl: 'https://example.com/a.png' }, 'son'), '');
    for (const bad of ['', '../x.png', 'a/../../x.png', '/x.png', 'https://example.com/x.png', 'a//b.png', 'a.svg', 'a.png?x=1', 'a\\b.png']) {
        assert.equal(photoUrl(bad), '', bad);
    }
});

test('놀이는 저장·노션·보상·innerHTML을 쓰지 않고, 갤러리가 순서대로 싣는다', () => {
    for (const file of GAMES) {
        assert.doesNotMatch(read(file), /fetch\(|notion|XMLHttpRequest|sendBeacon|localStorage|rewardGrant|studyActivity|innerHTML|speechSynthesis/i, file);
    }
    const urls = assetTags(read(G + 'gallery.html'), 'script').map(t => t.url);
    const order = ['gallery-puzzle-core.js', ...GAMES, 'gallery-play-zone.js'].map(f => urls.findIndex(u => u.endsWith('/' + f.split('/').pop())));
    assert.ok(order.every(i => i >= 0)); assert.deepEqual(order, [...order].sort((a, b) => a - b));
});
