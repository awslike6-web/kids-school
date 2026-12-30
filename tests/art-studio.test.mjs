// 미술 드로잉 스튜디오 핵심 로직: 페인트통, 실행 취소, 레이어 상한, 붓 판정, 색, 입구·로드 순서 (docs/art_studio_spec.md §13)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { root, read, lineCount } from './split-rules.mjs';

const require = createRequire(import.meta.url);
const load = name => require(path.join(root, 'kids/subjects/art/js', `${name}.js`));
const ArtFill = load('art-fill'), ArtHistory = load('art-history'), ArtBrush = load('art-brush');
const ArtEngine = load('art-engine'), ArtColor = load('art-color'), ArtOutline = load('art-outline');
const ArtOutput = load('art-output'), ArtStore = load('art-store'), ArtCanvasView = load('art-canvas-view');
const ArtMission = load('art-mission');
const ArtReward = load('art-reward');

// '#'은 검은 선, '.'은 흰 바탕
function sheet(rows) {
    const height = rows.length, width = rows[0].length, data = new Uint8ClampedArray(width * height * 4).fill(255);
    rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === '#') data.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3); }));
    return { width, height, data };
}
const RED = { r: 255, g: 0, b: 0 };
const pixel = (data, width, x, y) => [...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4)];

// ---------- 페인트통 ----------
test('페인트통: 닫힌 선 안만 칠하고 선 밑으로 1px만 들어간다', () => {
    const { width, height, data } = sheet(['.........', '.#######.', '.#.....#.', '.#.....#.', '.#######.', '.........']);
    const layer = new Uint8ClampedArray(width * height * 4); // 빈 새 레이어(선화는 아래 장에 있다)
    const bounds = ArtFill.fill({ ref: data, layer, width, height, x: 3, y: 2, color: RED });
    assert.deepEqual(bounds, { x: 1, y: 1, w: 7, h: 4 });
    assert.deepEqual(pixel(layer, width, 2, 2), [255, 0, 0, 255]);
    assert.deepEqual(pixel(layer, width, 1, 1), [255, 0, 0, 255], '선 밑 1px');
    assert.equal(pixel(layer, width, 0, 0)[3], 0, '바깥은 그대로');
});

test('페인트통: 선이 같은 레이어에 있으면 선을 지우지 않는다', () => {
    const { width, height, data } = sheet(['#####', '#...#', '#...#', '#####']);
    const layer = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < data.length; i += 4) if (data[i] === 0) layer[i + 3] = 255; // 검은 선만 있는 레이어
    layer[3 * 4 + 3] = 128; // 선 가장자리의 반투명 칸
    ArtFill.fill({ ref: data, layer, width, height, x: 2, y: 1, color: RED });
    assert.deepEqual(pixel(layer, width, 0, 1), [0, 0, 0, 255], '불투명한 선은 그대로');
    const edge = pixel(layer, width, 3, 0);
    assert.ok(edge[0] > 100 && edge[0] < 150 && edge[3] === 255, `반투명 칸은 밑에 깐 색과 섞인다: ${edge}`);
});

test('페인트통: 이미 칠한 곳을 다른 색으로 다시 칠하면 테두리가 남지 않는다', () => {
    const { width, height, data } = sheet(['.......', '.#####.', '.#...#.', '.#####.', '.......']);
    const layer = new Uint8ClampedArray(width * height * 4);
    ArtFill.fill({ ref: data, layer, width, height, x: 3, y: 2, color: RED });
    const merged = data.slice();
    for (let p = 0; p < width * height; p++) if (data[p * 4] === 255 && layer[p * 4 + 3]) merged.set(layer.subarray(p * 4, p * 4 + 4), p * 4);
    ArtFill.fill({ ref: merged, layer, width, height, x: 3, y: 2, color: { r: 0, g: 0, b: 255 } });
    for (let p = 0; p < width * height; p++) if (layer[p * 4 + 3]) assert.deepEqual([...layer.slice(p * 4, p * 4 + 3)], [0, 0, 255]);
});

test('페인트통: 종이 밖·구석·같은 색에서도 안전하다', () => {
    const { width, height, data } = sheet(['...', '...']);
    for (const [x, y] of [[-1, 0], [0, -1], [3, 0], [0, 2]]) {
        assert.equal(ArtFill.fill({ ref: data, layer: new Uint8ClampedArray(24), width, height, x, y, color: RED }), null);
    }
    const layer = new Uint8ClampedArray(24);
    assert.deepEqual(ArtFill.fill({ ref: data, layer, width, height, x: 2, y: 1, color: RED }), { x: 0, y: 0, w: 3, h: 2 });
    assert.deepEqual(ArtFill.fill({ ref: layer, layer, width, height, x: 0, y: 0, color: RED }), { x: 0, y: 0, w: 3, h: 2 });
});

test('페인트통: A4 전체와 구불구불한 미로에서도 끝난다(재귀·무한 반복 없음)', () => {
    const width = 1240, height = 1754;
    const maze = new Uint8ClampedArray(width * height * 4).fill(255);
    let open = 0;
    for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
            const wall = y % 4 === 0 && y > 0 && !((y / 4) % 2 ? x > width - 4 : x < 3);
            if (wall) maze.fill(0, (y * width + x) * 4, (y * width + x) * 4 + 3); else open++;
        }
    }
    assert.equal(ArtFill.regionMask(maze, width, height, 0, 0).count, open, '이어진 칸을 하나도 빠뜨리지 않는다');
    const blank = new Uint8ClampedArray(width * height * 4).fill(255);
    assert.equal(ArtFill.regionMask(blank, width, height, 600, 900).count, width * height);
});

// ---------- 실행 취소 ----------
const step = (log, name, bytes = 1) => ({ bytes, undo: () => log.push(`-${name}`), redo: () => log.push(`+${name}`) });

test('실행 취소: 20단계까지만 남고 새 일을 하면 다시 하기가 사라진다', () => {
    const log = [], history = ArtHistory.create();
    for (let i = 1; i <= 25; i++) history.push(step(log, i));
    assert.equal(history.size, 20);
    let undone = 0;
    while (history.undo()) undone++;
    assert.equal(undone, 20);
    assert.equal(log.at(-1), '-6', '가장 오래된 5개는 버려졌다');
    assert.equal(history.redo(), true);
    assert.equal(log.at(-1), '+6');
    history.push(step(log, 'new'));
    assert.equal(history.canRedo, false);
});

test('실행 취소: 메모리 상한을 넘으면 오래된 것부터 버리되 방금 한 일은 남긴다', () => {
    const history = ArtHistory.create({ maxBytes: 100 });
    for (let i = 0; i < 5; i++) history.push(step([], i, 40));
    assert.equal(history.size, 2);
    history.push(step([], 'big', 500));
    assert.equal(history.size, 1);
    assert.equal(history.canUndo, true);
});

test('그림 조각: 한 색 타일은 색 하나로 줄이고 그대로 되살린다', () => {
    const width = 300, height = 200, data = new Uint8ClampedArray(width * height * 4);
    data.set([1, 2, 3, 255], (150 * width + 280) * 4); // 오른쪽 아래 타일에만 점
    const set = ArtHistory.createTileSet(width, height);
    set.mark(-50, -50, 999, 999); // 종이 밖으로 나간 획
    const tiles = set.list(), box = ArtHistory.boundsOf(tiles);
    assert.equal(tiles.length, 6);
    assert.deepEqual(box, { x: 0, y: 0, w: width, h: height });
    const packed = ArtHistory.packTiles({ data }, box, tiles);
    assert.equal(packed.filter(tile => tile.pixels).length, 1);
    assert.ok(ArtHistory.packedBytes(packed) < 20000);
    const target = new Uint8ClampedArray(width * height * 4).fill(9);
    ArtHistory.unpackTiles(packed, { data: target }, box);
    assert.deepEqual(target, data);
});

// ---------- 레이어 (그리기는 흉내만 내는 캔버스) ----------
function fakeEngine() {
    const makeCanvas = (width, height) => ({
        width, height, style: {}, className: '',
        getContext: () => ({ clearRect() {}, fillRect() {}, drawImage() {}, getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {}, beginPath() {}, arc() {}, fill() {}, moveTo() {}, lineTo() {}, stroke() {} })
    });
    const stage = {
        children: [],
        removeChild(node) { this.children.splice(this.children.indexOf(node), 1); },
        insertBefore(node, before) {
            const old = this.children.indexOf(node);
            if (old >= 0) this.children.splice(old, 1);
            const at = before ? this.children.indexOf(before) : -1;
            this.children.splice(at < 0 ? this.children.length : at, 0, node);
        }
    };
    return { stage, engine: ArtEngine.create({ stage, makeCanvas, deps: { ArtHistory, ArtBrush, ArtFill } }) };
}
const ids = engine => engine.layers.map(layer => layer.id);

test('레이어: 5장까지만 늘고 마지막 한 장은 지울 수 없다', () => {
    const { engine, stage } = fakeEngine();
    for (let i = 0; i < 4; i++) assert.equal(engine.addLayer(), true);
    assert.equal(engine.addLayer(), false);
    assert.equal(engine.layers.length, ArtEngine.MAX_LAYERS);
    assert.deepEqual(stage.children, engine.layers.map(layer => layer.canvas), '화면 순서와 목록 순서가 같다');
    engine.setOutline({ width: 800, height: 600 }, { id: 'cat' });
    assert.equal(engine.layers.length, 5, '밑그림은 5장에 들지 않는다');
    assert.equal(stage.children.at(-1), engine.outline.canvas, '밑그림은 맨 위');
    for (const id of ids(engine).slice(1)) assert.equal(engine.removeLayer(id), true);
    assert.equal(engine.removeLayer(ids(engine)[0]), false);
});

test('레이어: 지우기·순서·투명도를 되돌리고 다시 할 수 있다', () => {
    const { engine } = fakeEngine();
    engine.addLayer(); engine.addLayer();
    const start = ids(engine), [, middle] = start, canvas = engine.layers[1].canvas;
    engine.moveLayer(middle, 1);
    assert.deepEqual(ids(engine), [start[0], start[2], middle]);
    engine.removeLayer(middle);
    assert.equal(engine.layers.length, 2);
    engine.undo();
    assert.equal(engine.layers[2].canvas, canvas, '지운 그림이 그대로 돌아온다');
    engine.undo();
    assert.deepEqual(ids(engine), start);
    engine.redo(); engine.redo();
    assert.equal(engine.layers.length, 2);
    engine.undo(); engine.undo();
    engine.setOpacity(middle, 0.3, { from: 1 });
    assert.equal(engine.layers[1].opacity, 0.3);
    engine.undo();
    assert.equal(engine.layers[1].opacity, 1);
});

test('획: 끝내면 한 단계가 남고 취소하면 남지 않으며, 숨긴 레이어에는 그릴 수 없다', () => {
    const { engine } = fakeEngine();
    const brush = { tool: 'pen', color: RED, size: 12, smoothing: 4, symmetry: 'both' };
    const at = (x, time) => ({ x, y: 100, pressure: 0.5, pointerType: 'touch', time });
    assert.equal(engine.beginStroke(brush, at(100, 0)), true);
    assert.equal(engine.beginStroke(brush, at(100, 0)), false, '두 획을 같이 그리지 않는다');
    assert.equal(engine.undo(), false, '그리는 중에는 되돌리지 않는다');
    engine.moveStroke(at(200, 16)); engine.endStroke();
    assert.equal(engine.historySize, 1);
    engine.beginStroke(brush, at(100, 0)); engine.cancelStroke();
    assert.equal(engine.historySize, 1);
    assert.equal(engine.drawing, false);
    engine.setVisible(engine.activeId, false);
    assert.equal(engine.beginStroke(brush, at(100, 0)), false);
});

test('종이 방향: 들어가는 그림은 줄이지 않고, 되돌리면 원래 종이와 그림으로 돌아온다', () => {
    const { width, height, data } = sheet(['....', '.##.', '...#']);
    assert.deepEqual(ArtEngine.inkBounds(data, width, height, true), { x: 1, y: 1, w: 3, h: 2 });
    assert.equal(ArtEngine.inkBounds(new Uint8ClampedArray(48), 4, 3, false), null);
    const wide = ArtEngine.PAPER.landscape;
    assert.deepEqual(ArtEngine.placeBox({ x: 100, y: 200, w: 400, h: 600 }, wide), { scale: 1, dx: 577, dy: 120 });
    const big = ArtEngine.placeBox({ x: 0, y: 0, w: 1240, h: 1754 }, wide);
    assert.ok(Math.abs(big.scale - 1240 / 1754) < 1e-9 && Math.abs(big.dy) < 1e-6);

    const { engine } = fakeEngine();
    engine.addLayer();
    engine.setOutline({ width: 800, height: 600 }, { id: 'cat' });
    const canvases = engine.layers.map(layer => layer.canvas), outline = engine.outline;
    assert.equal(engine.turnPaper(), true);
    assert.deepEqual([engine.width, engine.height, engine.orientation], [1754, 1240, 'landscape']);
    assert.ok([...engine.layers, engine.outline].every(item => item.canvas.width === 1754));
    engine.undo();
    assert.equal(engine.orientation, 'portrait');
    assert.deepEqual(engine.layers.map(layer => layer.canvas), canvases);
    assert.equal(engine.outline, outline);
    engine.redo();
    engine.setOutline({ width: 800, height: 600 }, { id: 'dino' }); // 방향을 바꾼 뒤 밑그림도 바꿨다
    engine.undo();
    assert.equal(engine.outline.meta.id, 'dino');
    assert.equal(engine.outline.canvas.width, 1240);
});

// ---------- 붓·입력 ----------
test('필압: 진짜 펜 값만 쓰고 0.5와 손가락은 속도로 굵기를 정한다', () => {
    assert.equal(ArtBrush.isRealPressure('pen', 0.31), true);
    for (const [type, value] of [['pen', 0.5], ['pen', 0], ['touch', 0.31], ['mouse', 0.8]]) assert.equal(ArtBrush.isRealPressure(type, value), false);
    assert.ok(ArtBrush.pressureFactor(0.1) < ArtBrush.pressureFactor(0.5) && ArtBrush.pressureFactor(0.5) < ArtBrush.pressureFactor(1));
    assert.ok(ArtBrush.speedFactor(0) > ArtBrush.speedFactor(3));
    assert.equal(ArtBrush.speedFactor(1000), 0.75);
});

test('붓 기본값과 손떨림 보정', () => {
    assert.equal(ArtBrush.DEFAULT_SIZE, 12);
    assert.equal(ArtBrush.DEFAULT_SMOOTHING, 4);
    assert.equal(ArtBrush.smoothingAlpha(0), 1);
    assert.equal(ArtBrush.smoothingAlpha(4), 0.6);
    assert.ok(Math.abs(ArtBrush.smoothingAlpha(99) - 0.1) < 1e-9);
});

test('대칭: 좌우·상하·네 방향으로 비춘다', () => {
    const spots = mode => ArtBrush.mirrors(mode, 100, 200).map(f => f({ x: 10, y: 20 })).map(p => `${p.x},${p.y}`);
    assert.deepEqual(spots('none'), ['10,20']);
    assert.deepEqual(spots('x'), ['10,20', '90,20']);
    assert.deepEqual(spots('y'), ['10,20', '10,180']);
    assert.deepEqual(spots('both'), ['10,20', '90,20', '10,180', '90,180']);
});

// 화면 없이 손가락·펜 신호만 흘려 본다. clock으로 시간을 직접 움직인다.
function fakeView() {
    const handlers = {}, log = [], timers = [];
    let clock = 10000;
    const viewport = { addEventListener: (type, run) => { (handlers[type] ||= []).push(run); }, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1256, height: 1770 }) };
    const view = ArtCanvasView.create({
        viewport, paper: { style: {} }, now: () => clock,
        later: run => { const timer = { run, at: clock + ArtCanvasView.JOIN_MS }; timers.push(timer); return timer; }, forget: timer => { if (timer) timer.run = null; },
        on: { start: p => { log.push(`start ${p.pointerType}`); }, move: () => log.push('move'), end: p => log.push(p.rested ? 'cancel' : 'end'), cancel: () => log.push('cancel'), zoom() {} }
    });
    view.setPaper(1240, 1754);
    const send = (type, id, pointerType, x, y, extra = {}) => handlers[type].forEach(run => run({ type, pointerId: id, pointerType, clientX: x, clientY: y, button: type === 'pointermove' ? -1 : 0, buttons: 1, width: 20, height: 20, pressure: 0.4, timeStamp: clock, preventDefault() {}, ...extra }));
    const wait = ms => { clock += ms; for (const timer of timers) if (timer.run && timer.at <= clock) { const run = timer.run; timer.run = null; run(); } };
    // 5ms마다 8px씩 긋는다
    const draw = (id, pointerType, x, y, steps) => { for (let i = 1; i <= steps; i++) { wait(5); send('pointermove', id, pointerType, x + i * 8, y); } return x + steps * 8; };
    const count = name => log.filter(item => item.startsWith(name)).length;
    return { view, send, wait, draw, log, count };
}

test('끊김: 펜이 아주 잠깐 떨어졌다 닿으면 한 획으로 잇는다', () => {
    for (const type of ['pen', 'touch', 'mouse']) {
        const { send, wait, draw, count } = fakeView();
        send('pointerdown', 1, type, 100, 100);
        let x = 100;
        for (let id = 1; id <= 5; id++) {
            x = draw(id, type, x, 100, 10);
            send('pointerup', id, type, x, 100);
            wait(20); x += 30;
            send('pointerdown', id + 1, type, x, 100);
        }
        send('pointerup', 6, type, x, 100); wait(200);
        assert.equal(count('start'), 1, type);
        assert.equal(count('end'), 1, type);
    }
});

test('끊김: 점을 빠르게 찍거나, 점 찍고 바로 긋거나, 되돌아 그으면 잇지 않는다', () => {
    const { send, wait, draw, count } = fakeView();
    for (let i = 0; i < 6; i++) { // 10px씩 옆으로, 20ms만 떼며 점 찍기. 닿은 채 조금 미끄러진다
        send('pointerdown', i, 'touch', 100 + i * 10, 100); wait(15);
        send('pointermove', i, 'touch', 104 + i * 10, 100); send('pointerup', i, 'touch', 104 + i * 10, 100); wait(20);
    }
    send('pointerdown', 10, 'touch', 170, 100); // 점 찍고 바로 긋기
    let x = draw(10, 'touch', 170, 100, 20); send('pointerup', 10, 'touch', x, 100); wait(20);
    send('pointerdown', 11, 'touch', x - 30, 110); send('pointerup', 11, 'touch', x - 30, 110); wait(100); // 반대쪽으로 되돌아 긋기
    assert.equal(count('start'), 8);
    assert.equal(count('end'), 8);
});

test('끊김: 일부러 뗀 획은 잇지 않는다', () => {
    const { send, wait, draw, count } = fakeView();
    send('pointerdown', 1, 'pen', 100, 100); let x = draw(1, 'pen', 100, 100, 10); send('pointerup', 1, 'pen', x, 100);
    wait(25); send('pointerdown', 2, 'pen', x, 400); send('pointerup', 2, 'pen', x, 400); // 멀리
    wait(45); send('pointerdown', 3, 'pen', x, 400); send('pointerup', 3, 'pen', x, 400); wait(150); // 빠른 점선만큼 늦게
    assert.equal(count('start'), 3);
    assert.equal(count('end'), 3);
});

test('손바닥: 두 군데가 닿아 있어도 진짜 펜은 그려지고 획이 지워지지 않는다', () => {
    const { send, wait, draw, count } = fakeView();
    send('pointerdown', 11, 'touch', 600, 900); wait(20); send('pointerdown', 12, 'touch', 640, 940); wait(300);
    const before = count('start');
    send('pointerdown', 1, 'pen', 100, 100); draw(1, 'pen', 100, 100, 5);
    assert.equal(count('start'), before + 1, '확대로 잠기지 않는다');
    const cancels = count('cancel');
    send('pointerup', 11, 'touch', 600, 900); send('pointerdown', 13, 'touch', 600, 900); send('pointerdown', 14, 'touch', 650, 950);
    assert.equal(count('cancel'), cancels, '펜으로 긋는 동안 닿은 손이 획을 지우지 않는다');
});

test('손바닥: 정전식 펜보다 손이 먼저 닿아 쉬고 있으면 펜이 그림을 이어받는다', () => {
    const { view, send, wait, draw, log } = fakeView();
    send('pointerdown', 1, 'touch', 600, 900); wait(500);
    for (const id of [2, 3]) {
        log.length = 0;
        send('pointerdown', id, 'touch', 100, 100); const x = draw(id, 'touch', 100, 100, 5); send('pointerup', id, 'touch', x, 100); wait(200);
        assert.deepEqual(log.filter(item => item !== 'move'), id === 2 ? ['cancel', 'start touch', 'end'] : ['start touch', 'end']);
        assert.equal(view.zoom, 1);
    }
});

test('손 대고 그리기: 확대하지 않고, 위에 닿은 펜이 그리며, 얹었다 뗀 손의 점은 지운다', () => {
    const { view, send, wait, draw, log } = fakeView();
    view.setHand(true);
    const marks = () => log.filter(item => item !== 'move');
    // 손이 먼저, 곧바로 펜
    send('pointerdown', 1, 'touch', 600, 900); wait(50);
    send('pointerdown', 2, 'touch', 500, 700); draw(2, 'touch', 500, 700, 8);
    send('pointerdown', 3, 'touch', 640, 950); send('pointermove', 1, 'touch', 620, 910); // 긋는 중에 손이 더 닿고 밀린다
    send('pointerup', 2, 'touch', 564, 700); wait(100);
    assert.deepEqual(marks(), ['start touch', 'cancel', 'start touch', 'end']);
    assert.equal(view.zoom, 1);
    // 펜이 먼저, 곧바로 손
    log.length = 0;
    send('pointerdown', 4, 'touch', 500, 700); wait(20); send('pointerdown', 5, 'touch', 600, 900);
    const x = draw(4, 'touch', 500, 700, 8); send('pointerup', 4, 'touch', x, 700); wait(100);
    assert.deepEqual(marks(), ['start touch', 'end']);
    // 손만 얹었다 뗌 → 지움, 짧게 톡 → 점으로 남김
    log.length = 0;
    send('pointerdown', 6, 'touch', 600, 900); wait(800); send('pointerup', 6, 'touch', 601, 900); wait(100);
    send('pointerdown', 7, 'touch', 600, 900); wait(80); send('pointerup', 7, 'touch', 600, 900); wait(100);
    assert.deepEqual(marks(), ['start touch', 'cancel', 'start touch', 'end']);
});

test('두 손가락 확대는 그대로 되고, 펜 획이 시스템에 끊겨도 그린 만큼 남는다', () => {
    const { view, send, wait, draw, log, count } = fakeView();
    send('pointerdown', 1, 'touch', 600, 900); wait(60); send('pointerdown', 2, 'touch', 700, 900);
    send('pointermove', 2, 'touch', 900, 900);
    assert.ok(view.zoom > 2);
    assert.deepEqual(log, ['start touch', 'cancel']);
    send('pointerup', 1, 'touch', 600, 900); send('pointerup', 2, 'touch', 900, 900); wait(200);
    send('pointerdown', 3, 'pen', 100, 100); draw(3, 'pen', 100, 100, 5); send('pointercancel', 3, 'pen', 140, 100); wait(200);
    assert.equal(count('end'), 1);
});

// ---------- 색·밑그림·저장 ----------
test('색: HSV로 갔다 와도 같고, 팔레트 4종 16색·명암 3칸·최근 8칸', () => {
    assert.equal(ArtColor.PALETTES.length, 4);
    for (const palette of ArtColor.PALETTES) {
        assert.equal(new Set(palette.colors).size, 16, palette.title);
        for (const hex of palette.colors) assert.equal(ArtColor.rgbToHex(ArtColor.hsvToRgb(ArtColor.rgbToHsv(ArtColor.hexToRgb(hex)))), hex);
    }
    const value = hex => ArtColor.rgbToHsv(ArtColor.hexToRgb(hex)).v;
    const [light, same, dark] = ArtColor.tones('#c68642');
    assert.equal(same, '#c68642');
    assert.ok(value(light) > value(same) && value(same) > value(dark));
    let recent = [];
    for (let i = 0; i < 12; i++) recent = ArtColor.addRecent(recent, `#0000${String(i).padStart(2, '0')}`);
    assert.equal(recent.length, 8);
    assert.deepEqual(ArtColor.addRecent(['#a', '#b'], '#b'), ['#b', '#a']);
});

test('사진→선: 색이 바뀌는 자리에만 선이 생기고 빈 종이는 빈 종이다', () => {
    const size = 120, blank = new Uint8ClampedArray(size * size * 4).fill(255);
    assert.ok(ArtOutline.toLines(blank, size, size).every(v => v === 255));
    const square = blank.slice();
    for (let y = 30; y < 90; y++) for (let x = 30; x < 90; x++) square.set([90, 120, 200, 255], (y * size + x) * 4);
    const lines = ArtOutline.toLines(square, size, size), dark = (x, y) => lines[y * size + x] < 120;
    assert.ok([29, 30, 31, 32].some(x => dark(x, 60)), '왼쪽 테두리');
    assert.ok(!dark(60, 60) && !dark(10, 60), '안쪽과 바깥은 하얗다');
});

test('자동 저장: 그대로면 쓰지 않고, 실패하면 알린 뒤 다음에 다시 쓴다', async () => {
    const engine = { revision: 1, drawing: false, orientation: 'portrait', activeId: 1, outline: null, outlineVisible: true, layers: [{ id: 1, name: 'a', visible: true, opacity: 1, canvas: {}, revision: 1 }] };
    const saved = [], status = [];
    let broken = true;
    const autosave = ArtStore.createAutosave({
        engine, child: 'minseo', encode: async () => 'blob', onStatus: ok => status.push(ok),
        save: async record => { if (broken) throw new Error('가득 참'); saved.push(record); }
    });
    const warn = console.warn;
    console.warn = () => {};
    assert.equal(await autosave.flush(), true);
    assert.equal(saved.length, 0);
    engine.revision = 2;
    assert.equal(await autosave.flush(), false);
    broken = false;
    assert.equal(await autosave.flush(), true);
    console.warn = warn;
    assert.deepEqual(status, [false, true]);
    assert.equal(saved[0].child, 'minseo');
    assert.equal(saved[0].layers[0].blob, 'blob');
});

test('파일 이름은 기기 날짜로 짓는다', () => {
    assert.equal(ArtOutput.fileName('민수', new Date(2026, 11, 14, 0, 5)), '미술_민수_20261214_0005.png');
});

// ---------- 미션 ----------
const loadMissions = () => { const box = {}; new Function('window', read('kids/subjects/art/data/art-missions.js'))(box); return box.ART_MISSIONS; };

test('미션: 획·색·시간이 모두 차야 완성이고, 지운 획과 지우개는 세지 않는다', () => {
    let at = 0;
    const tracker = ArtMission.createTracker({ need: { strokes: 3, colors: 2, minutes: 1 }, now: () => at });
    tracker.push('#ff0000'); tracker.push('#ff0000'); tracker.push(null); tracker.push('#0000ff');
    assert.deepEqual(tracker.progress, { strokes: 3, colors: 2, minutes: 0, met: false });
    for (let i = 0; i <= 6; i++) { tracker.tick(); at += 10000; }
    assert.equal(tracker.progress.met, true);
    tracker.undo();
    assert.deepEqual(tracker.progress, { strokes: 2, colors: 1, minutes: 1, met: false });
    tracker.undo(); // 지우개를 되돌려도 획 수는 그대로
    assert.equal(tracker.progress.strokes, 2);
    tracker.redo(); tracker.redo();
    assert.equal(tracker.progress.met, true);
    tracker.undo(); tracker.push('#ff0000'); tracker.redo(); // 새로 그으면 다시 할 것이 없다
    assert.equal(tracker.progress.colors, 1);
});

test('미션: 오래 쉰 시간은 빼고, 다시 열면 이어지며, 새 종이는 그린 시간만 남긴다', () => {
    let at = 0;
    const need = { strokes: 1, colors: 1, minutes: 1 }, now = () => at;
    const tracker = ArtMission.createTracker({ need, now });
    tracker.tick(); at = 10000; tracker.tick(); at = 10 * 60000; tracker.tick();
    tracker.push('#111111');
    assert.deepEqual(tracker.snapshot, { strokes: 1, colors: ['#111111'], ms: 10000 });
    const again = ArtMission.createTracker({ need, saved: JSON.parse(JSON.stringify(tracker.snapshot)), now });
    again.push('#111111'); again.push('#222222');
    assert.deepEqual(again.snapshot, { strokes: 3, colors: ['#111111', '#222222'], ms: 10000 });
    again.clear();
    assert.deepEqual(again.snapshot, { strokes: 0, colors: [], ms: 10000 });
    assert.deepEqual(ArtMission.createTracker({ need, saved: { strokes: 'x', colors: 5, ms: -1 }, now }).snapshot, { strokes: 0, colors: [], ms: 0 });
});

test('미션: 엔진의 되돌리기와 짝이 맞는다(획 표시, 레이어 추가는 세지 않음)', () => {
    const seen = [], history = ArtHistory.create({ onChange: (how, step) => seen.push([how, !!(step && step.pixels)]) });
    const step = pixels => ({ bytes: 1, pixels, undo() {}, redo() {} });
    history.push(step(true)); history.push(step(false)); history.undo(); history.undo(); history.redo(); history.clear();
    assert.deepEqual(seen, [['push', true], ['push', false], ['undo', false], ['undo', true], ['redo', true], ['clear', false]]);
});

test('미션: 목록의 id가 겹치지 않고 오늘의 미션은 하루마다 하나씩 돈다. 완성 기록은 쌓인다', () => {
    for (const [child, group] of Object.entries(loadMissions())) {
        assert.equal(new Set(group.list.map(item => item.id)).size, group.list.length, child);
        for (const item of group.list) {
            const need = ArtMission.needOf(group, item);
            assert.ok(item.icon && item.title && item.hint && need.strokes > 0 && need.colors > 0 && need.minutes > 0, item.id);
        }
        const days = group.list.map((_, i) => ArtMission.todayOf(group.list, new Date(2026, 11, 14 + i, 23, 59)).id);
        assert.equal(new Set(days).size, group.list.length);
    }
    const kept = new Map(), storage = { getItem: key => kept.has(key) ? kept.get(key) : null, setItem: (key, value) => kept.set(key, value), removeItem: key => kept.delete(key) };
    const book = ArtMission.createBook({ child: 'minsu', storage });
    book.finish('hero', '2026-12-14'); book.finish('hero', '2026-12-15');
    assert.deepEqual(book.done('hero'), { n: 2, last: '2026-12-15' });
    kept.set('art_mission_now_minsu', '{깨짐');
    assert.equal(book.current, null);
    assert.equal(ArtMission.dayOf(new Date(2026, 0, 5, 0, 30)), '2026-01-05');
});

// ---------- 보상과 공부 시간 ----------
function rewardBox({ child = 'minsu', grant } = {}) {
    const kept = new Map(), calls = [], box = { day: '2026-12-14', at: 1000, kept, calls };
    box.storage = { getItem: key => kept.has(key) ? kept.get(key) : null, setItem: (key, value) => kept.set(key, value) };
    box.make = () => ArtReward.create({ child, storage: box.storage, today: () => box.day, now: () => box.at, grant: async (...args) => { calls.push(args); return grant ? grant(args, box) : true; } });
    box.ids = () => JSON.parse(kept.get(`art_reward_${child}`)).ids;
    return box;
}
test('보상: 완성마다 5개, 같은 미션은 하루 한 번, 하루 두 미션까지. 다음 날 다시 받는다', async () => {
    const box = rewardBox(), reward = box.make();
    assert.match(await reward.give('hero'), /다이아몬드 5개를 받았어요! \(오늘 1\/2\)/);
    assert.match(await reward.give('hero'), /오늘 이미 받았어요/);
    assert.match(await reward.give('room'), /2\/2/);
    assert.match(await reward.give('maze'), /다 받았어요/);
    assert.equal(box.calls.length, 2);
    const [amount, silent, type, context] = box.calls[0];
    assert.deepEqual([amount, silent, type], [5, true, null]);
    assert.deepEqual([context.childName, context.currentTheme, context.subject], ['민수', '마인크래프트', '미술']);
    box.day = '2026-12-15';
    assert.match(await reward.give('hero'), /1\/2/);
});
test('보상: 앞 지급이 끝나기 전에 잇달아 완성해도 두 개까지만 지급한다. 민서는 젤리', async () => {
    const box = rewardBox({ child: 'minseo' }), reward = box.make();
    const texts = await Promise.all(['a', 'b', 'c', 'a'].map(id => reward.give(id)));
    assert.equal(box.calls.length, 2);
    assert.match(texts[0], /하리보 젤리/);
    assert.equal(box.calls[0][3].childName, '민서');
});
test('보상: 끊기면 대기열에 맡기고, 못 넣으면 장부에서 빼 다시 받을 수 있다. 부모 계정은 건너뛴다', async () => {
    const offline = rewardBox({ grant: (args, box) => { box.kept.set('MINMIN_REWARD_QUEUE_V1', JSON.stringify({ [args[3].id]: {} })); return false; } });
    assert.match(await offline.make().give('hero'), /인터넷이 연결되면/);
    assert.deepEqual(offline.ids(), { hero: 'done' });
    const broken = rewardBox({ grant: () => { throw new Error('지급 부품 없음'); } });
    assert.match(await broken.make().give('hero'), /넣지 못했어요/);
    assert.deepEqual(broken.ids(), {});
    const parent = rewardBox(); parent.kept.set('currentUserName', '엄마');
    assert.match(await parent.make().give('hero'), /부모님 계정/);
    assert.equal(parent.calls.length, 0);
    const full = rewardBox(); full.storage.setItem = () => { throw new Error('저장 공간 없음'); };
    assert.match(await full.make().give('hero'), /넣지 못했어요/);
    assert.equal(full.calls.length, 0);
});
test('보상: 넣는 중에 나가면 1분 뒤 한 번만 같은 번호로 다시 넣고, 대기열에 있으면 겹쳐 넣지 않는다', async () => {
    const box = rewardBox({ grant: (args, { calls }) => calls.length === 1 ? new Promise(() => {}) : true });
    box.make().give('hero');
    assert.deepEqual(box.ids(), { hero: 1000 });
    await box.make().resume(); // 방금 시작한 것은 다른 탭이 넣는 중일 수 있다
    assert.equal(box.calls.length, 1);
    box.at += 60000;
    box.kept.set('currentUserName', '아빠');
    await box.make().resume(); // 부모 계정에서 열어도 아이 보상이 사라지지 않는다
    assert.deepEqual(box.ids(), { hero: 1000 });
    box.kept.delete('currentUserName');
    await Promise.all([box.make().resume(), box.make().resume()]);
    assert.equal(box.calls.length, 2);
    assert.equal(box.calls[1][3].id, box.calls[0][3].id);
    assert.deepEqual(box.ids(), { hero: 'done' });
    box.kept.set('art_reward_minsu', JSON.stringify({ day: box.day, ids: { room: 1000 } }));
    box.kept.set('MINMIN_REWARD_QUEUE_V1', JSON.stringify({ [`art-minsu-${box.day}-room`]: {} }));
    await box.make().resume();
    assert.equal(box.calls.length, 2);
    assert.deepEqual(box.ids(), { room: 'done' });
});
test('보상: 자정을 넘겨 끝난 지급은 새날 한도를 쓰지 않는다', async () => {
    let finish;
    const box = rewardBox({ grant: (args, { calls }) => calls.length === 1 ? new Promise(resolve => { finish = resolve; }) : true }), reward = box.make();
    const late = reward.give('hero');
    await null;
    box.day = '2026-12-15';
    await reward.give('room');
    finish(true);
    await late;
    assert.deepEqual(box.ids(), { room: 'done' });
});
test('공부 시간: 스튜디오는 미션 중일 때만, 주소의 아이로 센다. 미술방 첫 화면은 세지 않는다', () => {
    const { pageContext } = require('../kids/core/study-activity.js');
    const at = (pathname, search, phase, saved = {}) => pageContext({
        localStorage: { getItem: key => saved[key] ?? null }, __guardianStudyPhase: phase,
        document: { getElementById: () => null }, location: { pathname, search }
    });
    const studio = '/kids-school/kids/subjects/art/art_studio.html';
    assert.equal(at(studio, '?user=minsu', 'paused'), null);
    assert.deepEqual(at(studio, '?user=minsu', 'study', { currentUser: 'daughter' }), { child: '민수', subject: '미술', kind: 'study' });
    assert.equal(at(studio, '?user=minseo', 'study').child, '민서');
    assert.equal(at('/kids/subjects/art/art.html', '?user=minsu'), null);
});

// ---------- 입구와 파일 ----------
test('화면: 부품을 쓰는 순서대로 싣고 모든 파일이 있으며 800줄을 넘지 않는다', () => {
    const page = 'kids/subjects/art/art_studio.html', html = read(page);
    const scripts = [...html.matchAll(/<script src="([^"?]+)/g)].map(match => match[1]);
    const core = ['config', 'core/reward-grant', 'core/study-log-store', 'core/notion-study-logger', 'core/study-activity', 'core/quick-uploader', 'core/family-mail', 'core/bgm-player'].map(name => `../../${name}.js`);
    assert.deepEqual(scripts, [...core, 'data/art-outlines.js', 'data/art-missions.js', ...['history', 'brush', 'fill', 'engine', 'color', 'store', 'outline', 'output', 'canvas-view', 'reward', 'mission', 'stamp', 'submit', 'studio-ui'].map(name => `js/art-${name}.js`)]);
    assert.ok(html.indexOf("__guardianStudyPhase = 'paused'") < html.indexOf('core/study-activity.js')); // 자유 그리기는 공부 시간이 아니다
    const files = [...scripts.filter(file => !core.includes(file)), '../../css/art_studio.css', '../../css/art_studio-panels.css'].map(file => path.posix.join('kids/subjects/art', file));
    for (const file of [...files, page]) {
        assert.ok(fs.existsSync(path.join(root, file)), file);
        assert.ok(lineCount(read(file)) < 800, file);
        assert.doesNotMatch(read(file), /speechSynthesis|toISOString|innerHTML/, file);
    }
});

test('밑그림 목록의 그림 파일이 모두 있고 id가 겹치지 않는다', () => {
    const sandbox = {};
    new Function('window', read('kids/subjects/art/data/art-outlines.js'))(sandbox);
    assert.equal(new Set(sandbox.ART_OUTLINES.map(item => item.id)).size, sandbox.ART_OUTLINES.length);
    for (const item of sandbox.ART_OUTLINES) assert.ok(fs.existsSync(path.join(root, 'kids/subjects/art', item.file)), item.file);
});

test('입구: 민서는 하루방 자연·예술, 민수는 로비 미술방. 민서 로비에는 미술을 늘리지 않는다', () => {
    const haru = read('kids/subjects/haru/haru.html'), tab = haru.slice(haru.indexOf('id="tab_art"'));
    assert.ok(tab.includes('href="../art/art_studio.html?user=minseo"'));
    const { SUBJECT_META, USER_CONFIGS } = new Function('window', `${read('kids/js/lobby_config.js')}\nreturn { SUBJECT_META, USER_CONFIGS };`)({});
    assert.equal(SUBJECT_META.art.href, 'kids/subjects/art/art.html');
    for (const child of Object.values(USER_CONFIGS)) assert.ok(!child.subjects.includes('art')); // 오늘의 길 후보가 아니다
    const lobby = read('lobby.html');
    assert.equal(lobby.split("handleSubjectNodeClick('art')").length - 1, 1);
    assert.ok(lobby.includes('id="minsu-node-art"'));
    const room = read('kids/subjects/art/art.html');
    assert.ok(room.includes("window.location.replace('../haru/haru.html?user=minseo')"));
    assert.ok(room.includes('art_studio.html?user=minsu&mission=today'));
});
