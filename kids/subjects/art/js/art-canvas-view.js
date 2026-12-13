// 👆 미술 스튜디오 입력과 화면 — 전역 window.ArtCanvasView (명세: docs/art_studio_spec.md §9)
// 펜·손가락·마우스를 종이 좌표로 바꿔 넘기고, 확대·이동을 맡는다. 무엇을 그리는지는 모른다.
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtCanvasView = api;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  const MIN_ZOOM = 0.5, MAX_ZOOM = 8;   // 화면 맞춤 크기의 배수
  const PALM_SIZE = 70;                 // 접촉 폭이 이보다 크면 손바닥으로 본다(CSS px)
  const PEN_GUARD_MS = 1000;            // 진짜 펜을 뗀 뒤 손가락 그리기를 막는 시간
  const PINCH_MS = 250, PINCH_MOVE = 14; // 첫 손가락이 이만큼 그린 뒤에 닿은 손은 확대가 아니라 손바닥이다

  // 두 번째 손가락이 닿았을 때 확대로 볼지. 이미 그리는 중이면 그리기를 지킨다.
  const startsPinch = ({ elapsed, moved }) => elapsed <= PINCH_MS || moved < PINCH_MOVE;

  /**
   * viewport: 입력을 받는 네모, paper: 그 안에서 움직이는 종이(캔버스 겹침)
   * on: { start(point), move(point), end(point), cancel(), zoom(배율) }
   */
  function create({ viewport, paper, on, now = () => performance.now() }) {
    let paperW = 1240, paperH = 1754;
    let fit = 1, zoom = 1, panX = 0, panY = 0;
    let drawing = null;          // { id, startedAt, x, y, moved }
    let pinch = null;            // { distance, zoom, cx, cy, panX, panY }
    let locked = false;          // 확대가 끝나고 모든 손가락이 떨어질 때까지 그리기를 막는다
    let panning = null;          // 빈칸 + 끌기
    let spaceDown = false, lastPenAt = -Infinity;
    const touches = new Map();

    // ---------- 화면 ----------
    function apply() {
      const scale = fit * zoom;
      paper.style.width = `${paperW}px`;
      paper.style.height = `${paperH}px`;
      paper.style.transform = `translate(${panX}px, ${panY}px) scale(${scale})`;
      on.zoom(zoom);
    }
    function keepInside() {
      const box = viewport.getBoundingClientRect(), w = paperW * fit * zoom, h = paperH * fit * zoom;
      const limit = (size, room, pan) => size <= room ? (room - size) / 2 : Math.min(40, Math.max(room - size - 40, pan));
      panX = limit(w, box.width, panX);
      panY = limit(h, box.height, panY);
    }
    function refit(keepZoom = false) {
      const box = viewport.getBoundingClientRect();
      if (!box.width || !box.height) return;
      fit = Math.min((box.width - 16) / paperW, (box.height - 16) / paperH);
      if (!keepZoom) { zoom = 1; panX = panY = 0; }
      keepInside(); apply();
    }
    function zoomAt(next, clientX, clientY) {
      const box = viewport.getBoundingClientRect(), x = clientX - box.left, y = clientY - box.top;
      const limited = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, next)), ratio = limited / zoom;
      panX = x - (x - panX) * ratio;
      panY = y - (y - panY) * ratio;
      zoom = limited;
      keepInside(); apply();
    }
    function zoomBy(ratio) {
      const box = viewport.getBoundingClientRect();
      zoomAt(zoom * ratio, box.left + box.width / 2, box.top + box.height / 2);
    }

    // ---------- 좌표 ----------
    function toPoint(event) {
      const box = viewport.getBoundingClientRect(), scale = fit * zoom;
      return {
        x: (event.clientX - box.left - panX) / scale,
        y: (event.clientY - box.top - panY) / scale,
        pressure: event.pressure, pointerType: event.pointerType, time: event.timeStamp,
        eraser: event.button === 5 // 펜 꼬리 지우개
      };
    }

    // ---------- 손가락 둘 ----------
    function pinchState() {
      const [a, b] = [...touches.values()];
      return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    }
    function beginPinch() {
      if (drawing) { drawing = null; on.cancel(); }
      locked = true;
      pinch = { ...pinchState(), zoom, panX, panY };
    }
    function movePinch() {
      const state = pinchState(), box = viewport.getBoundingClientRect();
      const next = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, pinch.zoom * state.distance / pinch.distance)), ratio = next / pinch.zoom;
      panX = (state.cx - box.left) - (pinch.cx - box.left - pinch.panX) * ratio;
      panY = (state.cy - box.top) - (pinch.cy - box.top - pinch.panY) * ratio;
      zoom = next;
      keepInside(); apply();
    }

    // ---------- 이벤트 ----------
    function down(event) {
      event.preventDefault();
      const touch = event.pointerType === 'touch';
      if (event.pointerType === 'pen') lastPenAt = now();
      if (touch) {
        if (Math.max(event.width || 0, event.height || 0) > PALM_SIZE) return; // 손바닥
        if (touches.size >= 2) return;
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size === 2) {
          const palm = drawing && !startsPinch({ elapsed: now() - drawing.startedAt, moved: drawing.moved });
          if (palm) touches.delete(event.pointerId); else beginPinch();
          return;
        }
        if (now() - lastPenAt < PEN_GUARD_MS) return; // 펜을 쥔 손이 스친 것
      }
      if (drawing || locked || panning) return;
      if (spaceDown || event.button === 1) {
        panning = { id: event.pointerId, x: event.clientX - panX, y: event.clientY - panY };
        viewport.setPointerCapture?.(event.pointerId);
        return;
      }
      if (event.button !== 0 && event.button !== 5) return;
      viewport.setPointerCapture?.(event.pointerId);
      drawing = { id: event.pointerId, startedAt: now(), x: event.clientX, y: event.clientY, moved: 0 };
      if (on.start(toPoint(event)) === false) drawing = null;
    }
    function move(event) {
      if (event.pointerType === 'pen' && event.buttons) lastPenAt = now();
      if (touches.has(event.pointerId)) touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (pinch) { if (touches.size === 2) movePinch(); return; }
      if (panning && panning.id === event.pointerId) {
        panX = event.clientX - panning.x; panY = event.clientY - panning.y;
        keepInside(); apply();
        return;
      }
      if (!drawing || drawing.id !== event.pointerId) return;
      event.preventDefault();
      drawing.moved = Math.max(drawing.moved, Math.hypot(event.clientX - drawing.x, event.clientY - drawing.y));
      const list = event.getCoalescedEvents ? event.getCoalescedEvents() : [];
      for (const item of list.length ? list : [event]) on.move(toPoint(item));
    }
    function forget(event) {
      touches.delete(event.pointerId);
      if (touches.size < 2) pinch = null;
      if (touches.size === 0) locked = false;
      if (panning && panning.id === event.pointerId) panning = null;
    }
    function up(event) {
      if (event.pointerType === 'pen') lastPenAt = now();
      if (drawing && drawing.id === event.pointerId) {
        const { moved } = drawing;
        drawing = null;
        on.end({ ...toPoint(event), moved });
      }
      forget(event);
    }
    function cancel(event) {
      if (drawing && drawing.id === event.pointerId) { drawing = null; on.cancel(); }
      forget(event);
    }
    function wheel(event) {
      event.preventDefault();
      if (!drawing) zoomAt(zoom * Math.exp(-event.deltaY * 0.0015), event.clientX, event.clientY);
    }

    viewport.addEventListener('pointerdown', down);
    viewport.addEventListener('pointermove', move);
    viewport.addEventListener('pointerup', up);
    viewport.addEventListener('pointercancel', cancel);
    viewport.addEventListener('wheel', wheel, { passive: false });
    // 펜을 오래 대고 있으면 뜨던 메뉴와 글자 선택을 막는다 (2026-12 실측)
    for (const type of ['contextmenu', 'selectstart', 'dragstart']) viewport.addEventListener(type, event => event.preventDefault());

    return {
      setPaper(width, height) { paperW = width; paperH = height; refit(); },
      refit, zoomBy, toPoint,
      setSpace(down_) { spaceDown = down_; },
      get zoom() { return zoom; },
      get busy() { return !!(drawing || pinch || panning); }
    };
  }

  return { MIN_ZOOM, MAX_ZOOM, PALM_SIZE, PEN_GUARD_MS, startsPinch, create };
});
