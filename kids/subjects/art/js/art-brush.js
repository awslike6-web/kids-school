// 🖌️ 미술 스튜디오 붓 — 전역 window.ArtBrush (명세: docs/art_studio_spec.md §4)
// 펜·마커·에어브러시·지우개 한 획을 그린다. 손떨림 보정, 필압·속도 굵기, 대칭을 맡고 종이와 레이어는 모른다.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtBrush = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const DEFAULT_SIZE = 12, DEFAULT_SMOOTHING = 4; // 2026-12 실측 기본값
  const MIN_SIZE = 1, MAX_SIZE = 120;
  const MARKER_ALPHA = 0.45;
  const TOOLS = ['pen', 'marker', 'air', 'eraser'];

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  // 손떨림 보정 0~9 → 지수이동평균 비율. 0이면 그대로, 9면 새 점을 10%만 따라간다.
  const smoothingAlpha = level => 1 - clamp(Math.round(level), 0, 9) / 10;

  // 정전식 펜·마우스는 pressure가 늘 0.5다. 그 밖의 값이 와야 진짜 필압으로 본다.
  const isRealPressure = (pointerType, pressure) => pointerType === 'pen' && pressure > 0 && pressure !== 0.5;

  const pressureFactor = pressure => 0.2 + 1.0 * Math.pow(clamp(pressure, 0, 1), 1.2);

  // 속도(종이 px/ms)가 빠를수록 조금 가늘게: 1.15배 → 0.75배
  const speedFactor = speed => clamp(1.15 - Math.max(0, speed) * 0.08, 0.75, 1.15);

  // 대칭: 점 하나를 종이 가운데 기준으로 비춘 점들로 바꾼다.
  function mirrors(mode, width, height) {
    const list = [p => p];
    if (mode === 'x' || mode === 'both') list.push(p => ({ x: width - p.x, y: p.y }));
    if (mode === 'y' || mode === 'both') list.push(p => ({ x: p.x, y: height - p.y }));
    if (mode === 'both') list.push(p => ({ x: width - p.x, y: height - p.y }));
    return list;
  }

  function airStamp(color, size, makeCanvas) {
    const d = Math.max(4, Math.ceil(size * 2)), canvas = makeCanvas(d, d), ctx = canvas.getContext('2d');
    const g = ctx.createRadialGradient(d / 2, d / 2, 0, d / 2, d / 2, d / 2);
    const rgb = `${color.r}, ${color.g}, ${color.b}`;
    g.addColorStop(0, `rgba(${rgb}, 0.16)`);
    g.addColorStop(0.5, `rgba(${rgb}, 0.06)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, d, d);
    return canvas;
  }

  /**
   * 한 획. ctx는 그릴 캔버스, onTouch(x1,y1,x2,y2)는 바뀐 범위 알림.
   * 점: { x, y, pressure, pointerType, time }
   */
  function createStroke({ ctx, tool, color, size, smoothing, symmetry, width, height, onTouch, makeCanvas }) {
    const alpha = smoothingAlpha(smoothing);
    const spots = mirrors(symmetry, width, height);
    const css = `rgb(${color.r}, ${color.g}, ${color.b})`;
    const stamp = tool === 'air' ? airStamp(color, size, makeCanvas) : null;
    const spacing = Math.max(1, size * 0.18);
    let realPressure = false, factor = 1, carry = 0;
    let last = null;      // 마지막 보정된 점
    let lastMid = null;   // 마지막으로 그린 곡선의 끝
    let lastWidth = size;
    let raw = null;       // 마지막 실제 점

    function nextWidth(point, distance, elapsed) {
      if (tool !== 'pen') return size;
      if (isRealPressure(point.pointerType, point.pressure)) realPressure = true;
      const target = realPressure ? pressureFactor(point.pressure) : speedFactor(distance / Math.max(1, elapsed));
      factor += (target - factor) * (realPressure ? 0.6 : 0.25); // 굵기가 톡톡 튀지 않게 천천히 따라간다
      return Math.max(0.6, size * factor);
    }
    function prepare() {
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = tool === 'eraser' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = css; ctx.fillStyle = css;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    }
    function touch(a, b, w) {
      const pad = w / 2 + 2;
      onTouch(Math.min(a.x, b.x) - pad, Math.min(a.y, b.y) - pad, Math.max(a.x, b.x) + pad, Math.max(a.y, b.y) + pad);
    }
    function dot(p, w) {
      for (const mirror of spots) {
        const q = mirror(p);
        if (stamp) ctx.drawImage(stamp, q.x - stamp.width / 2, q.y - stamp.height / 2);
        else { ctx.beginPath(); ctx.arc(q.x, q.y, w / 2, 0, Math.PI * 2); ctx.fill(); }
        touch(q, q, stamp ? stamp.width : w);
      }
    }
    // 곡선을 잘게 나눠 굵기를 이어 바꾸며 긋는다
    function curve(from, control, to, w1, w2) {
      const length = Math.hypot(control.x - from.x, control.y - from.y) + Math.hypot(to.x - control.x, to.y - control.y);
      if (length === 0) return;
      const at = t => {
        const u = 1 - t;
        return { x: u * u * from.x + 2 * u * t * control.x + t * t * to.x, y: u * u * from.y + 2 * u * t * control.y + t * t * to.y };
      };
      if (stamp) {
        let position = spacing - carry;
        while (position <= length) { dot(at(position / length), size); position += spacing; }
        carry = length - (position - spacing);
        return;
      }
      const steps = clamp(Math.ceil(length / 4), 1, 64);
      for (const mirror of spots) {
        let a = mirror(from);
        for (let i = 1; i <= steps; i++) {
          const b = mirror(at(i / steps)), w = w1 + (w2 - w1) * (i / steps);
          ctx.lineWidth = w;
          ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          touch(a, b, w);
          a = b;
        }
      }
    }
    function extend(point, elapsed) {
      const distance = Math.hypot(point.x - last.x, point.y - last.y);
      const w = nextWidth(point, distance, elapsed);
      const mid = { x: (last.x + point.x) / 2, y: (last.y + point.y) / 2 };
      curve(lastMid, last, mid, lastWidth, w);
      last = { ...point }; lastMid = mid; lastWidth = w;
    }

    return {
      begin(point) {
        prepare();
        raw = point;
        last = { ...point }; lastMid = { x: point.x, y: point.y };
        if (tool === 'pen' && isRealPressure(point.pointerType, point.pressure)) {
          realPressure = true; factor = pressureFactor(point.pressure);
        }
        lastWidth = tool === 'pen' ? Math.max(0.6, size * factor) : size;
        dot(point, lastWidth);
      },
      move(point) {
        if (!last) return;
        const elapsed = Math.max(1, point.time - raw.time);
        raw = point;
        prepare();
        extend({ ...point, x: last.x + (point.x - last.x) * alpha, y: last.y + (point.y - last.y) * alpha }, elapsed);
      },
      // 보정 때문에 뒤처진 선을 손을 뗀 자리까지 이어 준다
      end() {
        if (!last) return;
        prepare();
        curve(lastMid, last, { x: raw.x, y: raw.y }, lastWidth, lastWidth);
        ctx.globalCompositeOperation = 'source-over';
        last = null;
      },
      get usesPressure() { return realPressure; }
    };
  }

  return {
    DEFAULT_SIZE, DEFAULT_SMOOTHING, MIN_SIZE, MAX_SIZE, MARKER_ALPHA, TOOLS,
    smoothingAlpha, isRealPressure, pressureFactor, speedFactor, mirrors, createStroke
  };
});
