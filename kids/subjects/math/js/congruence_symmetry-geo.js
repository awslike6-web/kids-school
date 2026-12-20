// 5-2 수학 3단원 합동과 대칭: 화면 없는 도형 계산 (CongruenceGeo)
(function (global) {
  'use strict';

  const LABELS = ['ㄱ', 'ㄴ', 'ㄷ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅅ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ'];

  function cleanZero(n) {
    return n === 0 ? 0 : n;
  }

  function key(p) {
    return cleanZero(p[0]) + ',' + cleanZero(p[1]);
  }

  function samePointSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) {
      return false;
    }
    const ka = a.map(key).sort();
    const kb = b.map(key).sort();
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] !== kb[i]) return false;
    }
    return true;
  }

  function normalize(poly) {
    if (!poly || poly.length === 0) return [];
    let minX = Infinity;
    let minY = Infinity;
    for (let i = 0; i < poly.length; i++) {
      if (poly[i][0] < minX) minX = poly[i][0];
      if (poly[i][1] < minY) minY = poly[i][1];
    }
    return poly.map(function (p) {
      return [cleanZero(p[0] - minX), cleanZero(p[1] - minY)];
    });
  }

  function transform(poly, rot, flip) {
    const r = ((rot % 4) + 4) % 4;
    const pts = poly.map(function (p) {
      let x = flip ? -p[0] : p[0];
      let y = p[1];
      if (r === 1) {
        const nx = -y;
        const ny = x;
        x = nx;
        y = ny;
      } else if (r === 2) {
        x = -x;
        y = -y;
      } else if (r === 3) {
        const nx = y;
        const ny = -x;
        x = nx;
        y = ny;
      }
      return [cleanZero(x), cleanZero(y)];
    });
    return normalize(pts);
  }

  function findCongruence(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length || a.length === 0) {
      return null;
    }
    const nb = normalize(b);
    const bMap = new Map();
    for (let j = 0; j < nb.length; j++) {
      const k = key(nb[j]);
      if (!bMap.has(k)) {
        bMap.set(k, j);
      }
    }
    if (bMap.size !== nb.length) return null;

    const flips = [false, true];
    for (let fi = 0; fi < flips.length; fi++) {
      const flip = flips[fi];
      for (let rot = 0; rot < 4; rot++) {
        const ta = transform(a, rot, flip);
        const map = new Array(ta.length);
        const used = new Set();
        let ok = true;
        for (let i = 0; i < ta.length; i++) {
          const idx = bMap.get(key(ta[i]));
          if (idx === undefined || used.has(idx)) {
            ok = false;
            break;
          }
          used.add(idx);
          map[i] = idx;
        }
        if (ok) {
          return { rot: rot, flip: flip, map: map };
        }
      }
    }
    return null;
  }

  function isCongruent(a, b) {
    return findCongruence(a, b) !== null;
  }

  function signedArea2(poly) {
    let sum = 0;
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % n];
      sum += a[0] * b[1] - b[0] * a[1];
    }
    return sum;
  }

  function angleAt(poly, i) {
    const n = poly.length;
    const idx = ((i % n) + n) % n;
    const prev = poly[(idx - 1 + n) % n];
    const curr = poly[idx];
    const next = poly[(idx + 1) % n];

    const ux = prev[0] - curr[0];
    const uy = prev[1] - curr[1];
    const vx = next[0] - curr[0];
    const vy = next[1] - curr[1];

    const mag = Math.hypot(ux, uy) * Math.hypot(vx, vy);
    if (mag === 0) return 0;

    const cosVal = Math.max(-1, Math.min(1, (ux * vx + uy * vy) / mag));
    let deg = (Math.acos(cosVal) * 180) / Math.PI;

    const e1x = curr[0] - prev[0];
    const e1y = curr[1] - prev[1];
    const cross = e1x * vy - e1y * vx;
    const area2 = signedArea2(poly);

    if (area2 * cross < 0) {
      deg = 360 - deg;
    }
    return Math.round(deg * 10) / 10;
  }

  global.CongruenceGeo = {
    LABELS: LABELS,
    samePointSet: samePointSet,
    normalize: normalize,
    transform: transform,
    findCongruence: findCongruence,
    isCongruent: isCongruent,
    angleAt: angleAt
  };
})(typeof window !== 'undefined' ? window : globalThis);
