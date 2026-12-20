// ↩️ 미술 스튜디오 실행 취소 장부 — 전역 window.ArtHistory (명세: docs/art_studio_spec.md §3-1)
// 한 단계 = { bytes, undo(), redo(), drop?() }. 무엇을 되돌리는지는 모르고 개수와 메모리만 지킨다.
// 그림 조각은 바뀐 128px 타일만 담는다. 한 색으로 찬 타일은 색 하나(4바이트)만 남긴다.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtHistory = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const MAX_STEPS = 20;
  const MAX_BYTES = 64 * 1024 * 1024; // 태블릿 메모리 보호
  const TILE = 128;

  function create({ maxSteps = MAX_STEPS, maxBytes = MAX_BYTES, onChange = () => {} } = {}) {
    let past = [], future = [];
    const bytesOf = list => list.reduce((sum, step) => sum + step.bytes, 0);

    function trim() {
      while (past.length > maxSteps) past.shift();
      // 메모리 상한: 오래된 것부터 버리되 방금 한 일 하나는 언제나 되돌릴 수 있게 남긴다
      while (past.length > 1 && bytesOf(past) + bytesOf(future) > maxBytes) past.shift();
    }
    return {
      push(step) { past.push(step); future = []; trim(); onChange('push', step); },
      undo() {
        const step = past.pop();
        if (!step) return false;
        step.undo(); future.push(step); onChange('undo', step);
        return true;
      },
      redo() {
        const step = future.pop();
        if (!step) return false;
        step.redo(); past.push(step); trim(); onChange('redo', step);
        return true;
      },
      clear() { past = []; future = []; onChange('clear', null); },
      get canUndo() { return past.length > 0; },
      get canRedo() { return future.length > 0; },
      get size() { return past.length; },
      get bytes() { return bytesOf(past) + bytesOf(future); }
    };
  }

  // 닿은 타일 번호 모음. 획이 지나갈 때마다 mark로 넓힌다.
  function createTileSet(width, height) {
    const cols = Math.ceil(width / TILE), rows = Math.ceil(height / TILE), touched = new Set();
    return {
      mark(x1, y1, x2, y2) {
        const c1 = Math.max(0, Math.floor(Math.min(x1, x2) / TILE)), c2 = Math.min(cols - 1, Math.floor(Math.max(x1, x2) / TILE));
        const r1 = Math.max(0, Math.floor(Math.min(y1, y2) / TILE)), r2 = Math.min(rows - 1, Math.floor(Math.max(y1, y2) / TILE));
        for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) touched.add(r * cols + c);
      },
      get empty() { return touched.size === 0; },
      list() {
        return [...touched].map(n => {
          const x = (n % cols) * TILE, y = Math.floor(n / cols) * TILE;
          return { x, y, w: Math.min(TILE, width - x), h: Math.min(TILE, height - y) };
        });
      }
    };
  }

  function boundsOf(tiles) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    for (const t of tiles) {
      x1 = Math.min(x1, t.x); y1 = Math.min(y1, t.y);
      x2 = Math.max(x2, t.x + t.w); y2 = Math.max(y2, t.y + t.h);
    }
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }

  // image(RGBA, 왼쪽 위가 box.x·box.y)에서 타일을 잘라 담는다. 한 색이면 color만 둔다.
  function packTiles(image, box, tiles) {
    const source = new Uint32Array(image.data.buffer, image.data.byteOffset, image.data.length / 4);
    return tiles.map(t => {
      const start = (t.y - box.y) * box.w + (t.x - box.x), first = source[start];
      let uniform = true;
      for (let y = 0; y < t.h && uniform; y++) {
        for (let p = start + y * box.w, end = p + t.w; p < end; p++) {
          if (source[p] !== first) { uniform = false; break; }
        }
      }
      if (uniform) return { ...t, color: first, pixels: null };
      const pixels = new Uint32Array(t.w * t.h);
      for (let y = 0; y < t.h; y++) {
        const p = start + y * box.w;
        pixels.set(source.subarray(p, p + t.w), y * t.w);
      }
      return { ...t, color: 0, pixels };
    });
  }

  function unpackTiles(packed, image, box) {
    const target = new Uint32Array(image.data.buffer, image.data.byteOffset, image.data.length / 4);
    for (const t of packed) {
      const start = (t.y - box.y) * box.w + (t.x - box.x);
      for (let y = 0; y < t.h; y++) {
        const p = start + y * box.w;
        if (t.pixels) target.set(t.pixels.subarray(y * t.w, (y + 1) * t.w), p);
        else target.fill(t.color, p, p + t.w);
      }
    }
  }

  const packedBytes = packed => packed.reduce((sum, t) => sum + (t.pixels ? t.pixels.byteLength : 4), 0);

  return { MAX_STEPS, MAX_BYTES, TILE, create, createTileSet, boundsOf, packTiles, unpackTiles, packedBytes };
});
