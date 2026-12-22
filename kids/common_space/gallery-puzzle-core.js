/** 작품 퍼즐 계산 부품: 칸 수, 맞물리는 변, 섞기, 밋밋한 조각, 판정, 저장값 확인. DOM을 쓰지 않는다. (docs/gallery_puzzle_spec.md) */
(() => {
    'use strict';
    const LEVELS = ['xs', 's', 'm', 'l', 'xl'];
    const PORTRAIT = { xs: [2, 3], s: [3, 4], m: [4, 6], l: [5, 7], xl: [6, 8] };
    const SQUARE = { xs: [2, 3], s: [3, 3], m: [5, 5], l: [6, 6], xl: [7, 7] };
    const FLAT_LIMIT = 8, FLAT_SHARE = .4, TAB = .2;
    const MIN_CELL = 48, MIN_CELL_XL = 64;

    const isCount = n => Number.isInteger(n) && n >= 0;
    const positive = (...list) => list.every(n => Number.isFinite(n) && n > 0);

    function gridFor(level, imgW, imgH) {
        if (!LEVELS.includes(level) || !positive(imgW, imgH)) return null;
        const ratio = imgW / imgH;
        if (ratio >= .9 && ratio <= 1.1) return { cols: SQUARE[level][0], rows: SQUARE[level][1] };
        const [short, long] = PORTRAIT[level];
        return ratio > 1 ? { cols: long, rows: short } : { cols: short, rows: long };
    }

    // 고정 난수(mulberry32): 같은 seed면 언제나 같은 순서
    function randomFrom(seed) {
        let a = seed >>> 0;
        return () => {
            a = (a + 0x6D2B79F5) >>> 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    // h: 위아래 조각 사이 (+1이면 아래로 볼록), v: 좌우 조각 사이 (+1이면 오른쪽으로 볼록)
    function makeEdges(cols, rows, seed) {
        const rand = randomFrom(seed);
        const list = n => Array.from({ length: Math.max(0, n) }, () => (rand() < .5 ? -1 : 1));
        return { h: list((rows - 1) * cols), v: list(rows * (cols - 1)) };
    }

    // 한 변을 시작점→끝점으로 그린다. bump는 볼록이 나가는 방향과 높이(px, 0이면 곧은 변)
    function side(out, x0, y0, x1, y1, nx, ny, bump) {
        if (!bump) { out.push(['L', x1, y1]); return; }
        const at = (t, d) => [x0 + (x1 - x0) * t + nx * bump * d, y0 + (y1 - y0) * t + ny * bump * d];
        out.push(['L', ...at(.42, 0)]);
        out.push(['C', ...at(.46, .3), ...at(.34, .45), ...at(.36, .7)]);
        out.push(['C', ...at(.38, 1.1), ...at(.62, 1.1), ...at(.64, .7)]);
        out.push(['C', ...at(.66, .45), ...at(.54, .3), ...at(.58, 0)]);
        out.push(['L', x1, y1]);
    }

    // 원점은 칸의 왼쪽 위. 볼록이 나가는 만큼의 여백은 그리는 쪽이 더한다.
    function piecePath(index, grid, edges, cellW, cellH) {
        const { cols, rows } = grid, col = index % cols, row = Math.floor(index / cols);
        const size = Math.min(cellW, cellH) * TAB;
        const top = row > 0 ? edges.h[(row - 1) * cols + col] : 0;
        const bottom = row < rows - 1 ? edges.h[row * cols + col] : 0;
        const left = col > 0 ? edges.v[row * (cols - 1) + col - 1] : 0;
        const right = col < cols - 1 ? edges.v[row * (cols - 1) + col] : 0;
        const out = [['M', 0, 0]];
        side(out, 0, 0, cellW, 0, 0, 1, top * size);
        side(out, cellW, 0, cellW, cellH, 1, 0, right * size);
        side(out, cellW, cellH, 0, cellH, 0, 1, bottom * size);
        side(out, 0, cellH, 0, 0, 1, 0, left * size);
        return out;
    }

    function shuffled(seed, indexes) {
        const rand = randomFrom((seed ^ 0x9E3779B9) >>> 0), list = [...indexes];
        for (let i = list.length - 1; i > 0; i--) {
            const j = Math.floor(rand() * (i + 1));
            [list[i], list[j]] = [list[j], list[i]];
        }
        return list;
    }

    // 그림 픽셀(RGBA)에서 칸마다 밝기의 모표준편차를 잰다
    function cellDeviations(data, width, height, grid) {
        const out = [];
        for (let row = 0; row < grid.rows; row++) {
            const y0 = Math.floor(row * height / grid.rows), y1 = Math.floor((row + 1) * height / grid.rows);
            for (let col = 0; col < grid.cols; col++) {
                const x0 = Math.floor(col * width / grid.cols), x1 = Math.floor((col + 1) * width / grid.cols);
                let n = 0, sum = 0, square = 0;
                for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
                    const p = (y * width + x) * 4, v = .299 * data[p] + .587 * data[p + 1] + .114 * data[p + 2];
                    n++; sum += v; square += v * v;
                }
                out.push(n ? Math.sqrt(Math.max(0, square / n - (sum / n) ** 2)) : 0);
            }
        }
        return out;
    }

    function flatPieces(deviations) {
        return deviations.map((value, index) => ({ value, index }))
            .filter(p => p.value < FLAT_LIMIT)
            .sort((a, b) => a.value - b.value || a.index - b.index)
            .slice(0, Math.floor(deviations.length * FLAT_SHARE))
            .map(p => p.index).sort((a, b) => a - b);
    }

    function nearestCell(x, y, grid, cellW, cellH) {
        if (!(x >= 0 && y >= 0 && x <= cellW * grid.cols && y <= cellH * grid.rows)) return -1;
        const col = Math.min(grid.cols - 1, Math.floor(x / cellW));
        const row = Math.min(grid.rows - 1, Math.floor(y / cellH));
        return row * grid.cols + col;
    }

    // x, y는 떠 있는 조각의 가운데(판 왼쪽 위 기준). 어린이용으로 넓힌 거리(ratio > .5)는 이웃 칸으로 조금 넘어가도 봐준다.
    function isHit(index, x, y, grid, cellW, cellH, ratio = .5) {
        if (nearestCell(x, y, grid, cellW, cellH) < 0) return false;
        const cx = (index % grid.cols + .5) * cellW, cy = (Math.floor(index / grid.cols) + .5) * cellH;
        return Math.hypot(x - cx, y - cy) <= Math.min(cellW, cellH) * ratio;
    }

    function levelFits(level, imgW, imgH, boxW, boxH) {
        const grid = gridFor(level, imgW, imgH);
        if (!grid || !positive(boxW, boxH)) return false;
        const scale = Math.min(boxW / imgW, boxH / imgH);
        const cell = Math.min(imgW * scale / grid.cols, imgH * scale / grid.rows);
        return cell >= (level === 'xl' ? MIN_CELL_XL : MIN_CELL);
    }

    function pickDaily(ids, dateKey, child) {
        const list = [...ids].sort();
        if (!list.length) return null;
        let hash = 0x811C9DC5;
        for (const ch of `${dateKey}|${child}`) hash = Math.imul(hash ^ ch.codePointAt(0), 0x01000193) >>> 0;
        return list[hash % list.length];
    }

    function cleanCurrent(c) {
        if (!c || typeof c !== 'object' || typeof c.artId !== 'string' || !c.artId || !LEVELS.includes(c.level)) return null;
        const known = [SQUARE[c.level], PORTRAIT[c.level], [...PORTRAIT[c.level]].reverse()]
            .some(([cols, rows]) => cols === c.cols && rows === c.rows);
        if (!known || !isCount(c.seed) || c.seed > 0xFFFFFFFF || !Array.isArray(c.prefilled) || !Array.isArray(c.placed)) return null;
        const all = [...c.prefilled, ...c.placed], total = c.cols * c.rows;
        if (!all.every(n => isCount(n) && n < total) || new Set(all).size !== all.length || all.length >= total) return null;
        return { artId: c.artId, level: c.level, cols: c.cols, rows: c.rows, seed: c.seed,
            prefilled: [...c.prefilled], placed: [...c.placed] };
    }

    function cleanSave(raw) {
        let value = raw;
        if (typeof raw === 'string') { try { value = JSON.parse(raw); } catch (e) { value = null; } }
        const save = { v: 1, done: {}, current: null };
        if (!value || typeof value !== 'object' || value.v !== 1) return save;
        if (value.done && typeof value.done === 'object') {
            for (const [id, levels] of Object.entries(value.done)) {
                if (!levels || typeof levels !== 'object') continue;
                const kept = LEVELS.filter(k => /^\d{4}-\d{2}-\d{2}$/.test(levels[k])).map(k => [k, levels[k]]);
                if (kept.length) save.done[id] = Object.fromEntries(kept);
            }
        }
        save.current = cleanCurrent(value.current);
        return save;
    }

    window.GalleryPuzzleCore = Object.freeze({ LEVELS, TAB, gridFor, makeEdges, piecePath, shuffled, cellDeviations, flatPieces,
        nearestCell, isHit, levelFits, pickDaily, cleanSave });
})();
