// 🪣 미술 스튜디오 페인트통 — 전역 window.ArtFill (명세: docs/art_studio_spec.md §5)
// 캔버스를 모르는 순수 배열 함수만 둔다. 스택 기반 스캔라인이라 재귀가 없고, 칠한 칸은 다시 넣지 않아 반드시 끝난다.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtFill = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const TOLERANCE = 56; // 채널 하나의 차이 한도. 선 가장자리의 옅은 회색까지는 바탕으로 본다

  function near(data, i, r, g, b, tolerance) {
    return Math.abs(data[i] - r) <= tolerance
      && Math.abs(data[i + 1] - g) <= tolerance
      && Math.abs(data[i + 2] - b) <= tolerance;
  }

  // ref: 보이는 그림을 흰 종이에 합친 RGBA. 시작점과 같은 색으로 이어진 칸을 1로 표시한 mask를 돌려준다.
  function regionMask(ref, width, height, startX, startY, tolerance = TOLERANCE) {
    const mask = new Uint8Array(width * height);
    const x0 = Math.floor(startX), y0 = Math.floor(startY);
    if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return { mask, count: 0, bounds: null };
    const s = (y0 * width + x0) * 4;
    const r = ref[s], g = ref[s + 1], b = ref[s + 2];
    const open = p => mask[p] === 0 && near(ref, p * 4, r, g, b, tolerance);

    let stack = new Int32Array(4096), top = 0;
    const push = p => {
      if (top === stack.length) {
        const bigger = new Int32Array(stack.length * 2);
        bigger.set(stack);
        stack = bigger;
      }
      stack[top++] = p;
    };
    let count = 0, minX = x0, maxX = x0, minY = y0, maxY = y0;
    push(y0 * width + x0);

    while (top > 0) {
      const p = stack[--top];
      if (mask[p] !== 0) continue; // 다른 줄에서 먼저 칠했다
      const y = (p / width) | 0, rowStart = y * width, rowEnd = rowStart + width;
      let left = p, right = p + 1;
      while (left > rowStart && open(left - 1)) left--;
      while (right < rowEnd && open(right)) right++;
      mask.fill(1, left, right);
      count += right - left;
      if (left - rowStart < minX) minX = left - rowStart;
      if (right - 1 - rowStart > maxX) maxX = right - 1 - rowStart;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      // 위아래 줄에서 이어진 칸마다 시작점 하나씩만 넣는다
      for (const step of [-width, width]) {
        if ((step < 0 && y === 0) || (step > 0 && y === height - 1)) continue;
        let inRun = false;
        for (let q = left + step, end = right + step; q < end; q++) {
          if (open(q)) {
            if (!inRun) { push(q); inRun = true; }
          } else inRun = false;
        }
      }
    }
    return { mask, count, bounds: { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 } };
  }

  // 칠한 곳을 1px 넓힌다. 넓힌 칸은 2로 표시해 안쪽(1)과 구별한다.
  function expandMask(mask, width, height, bounds) {
    if (!bounds) return null;
    const x1 = Math.max(0, bounds.x - 1), y1 = Math.max(0, bounds.y - 1);
    const x2 = Math.min(width - 1, bounds.x + bounds.w), y2 = Math.min(height - 1, bounds.y + bounds.h);
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const p = y * width + x;
        if (mask[p] !== 0) continue;
        let touch = false;
        for (let dy = -1; dy <= 1 && !touch; dy++) {
          const ny = y + dy;
          if (ny < 0 || ny >= height) continue;
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx;
            if (nx >= 0 && nx < width && mask[ny * width + nx] === 1) { touch = true; break; }
          }
        }
        if (touch) mask[p] = 2;
      }
    }
    return { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
  }

  // layer: 지금 고른 레이어의 RGBA(제자리에서 고친다). color: {r,g,b}
  // 안쪽(1)은 새 색으로 바꾼다. 넓힌 칸(2)은 레이어의 원래 바탕이면 바꾸고, 선이 있으면 선 밑에 깐다.
  function paint(layer, width, mask, bounds, seed, color, tolerance = TOLERANCE) {
    if (!bounds) return;
    const base = [layer[seed * 4], layer[seed * 4 + 1], layer[seed * 4 + 2], layer[seed * 4 + 3]];
    for (let y = bounds.y; y < bounds.y + bounds.h; y++) {
      for (let x = bounds.x; x < bounds.x + bounds.w; x++) {
        const p = y * width + x, kind = mask[p];
        if (kind === 0) continue;
        const i = p * 4, alpha = layer[i + 3];
        const sameBase = Math.abs(alpha - base[3]) <= tolerance
          && (base[3] === 0 || near(layer, i, base[0], base[1], base[2], tolerance));
        if (kind === 1 || sameBase || alpha === 0) {
          layer[i] = color.r; layer[i + 1] = color.g; layer[i + 2] = color.b; layer[i + 3] = 255;
        } else if (alpha < 255) {
          const a = alpha / 255;
          layer[i] = Math.round(layer[i] * a + color.r * (1 - a));
          layer[i + 1] = Math.round(layer[i + 1] * a + color.g * (1 - a));
          layer[i + 2] = Math.round(layer[i + 2] * a + color.b * (1 - a));
          layer[i + 3] = 255;
        }
      }
    }
  }

  // 한 번에 칠하기. 바뀐 범위를 돌려주고, 칠할 것이 없으면 null.
  function fill({ ref, layer, width, height, x, y, color, tolerance = TOLERANCE }) {
    const region = regionMask(ref, width, height, x, y, tolerance);
    if (!region.count) return null;
    const bounds = expandMask(region.mask, width, height, region.bounds);
    const seed = Math.floor(y) * width + Math.floor(x);
    paint(layer, width, region.mask, bounds, seed, color, tolerance);
    return bounds;
  }

  return { TOLERANCE, regionMask, expandMask, paint, fill };
});
