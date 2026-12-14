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
  const JOIN_MS = 35;                   // 이보다 짧게 떨어졌다 닿으면 접촉이 튄 것으로 보고 획을 잇는다. 60은 빠른 점선까지 이었다(2026-12-14 태블릿)

  // 첫 손가락이 닿아 있을 때 두 번째 손이 닿은 뜻을 정한다.
  // pinch: 확대 · palm: 그리는 중에 닿은 손바닥(무시) · takeover: 쉬던 손은 손바닥이었고 새로 닿은 것이 펜
  function secondTouch({ elapsed, moved }) {
    if (moved >= 14) return elapsed <= 120 ? 'pinch' : 'palm';
    return elapsed <= 300 ? 'pinch' : 'takeover';
  }
  // 「손 대고 그리기」: 확대는 없다. 손바닥은 펜 끝보다 아래에 있으므로, 긋기 전이면 더 위에 닿은 쪽을 펜으로 본다.
  const handTouch = ({ moved, rise }) => moved < 14 && rise > 20 ? 'takeover' : 'palm';
  const isResting = ({ elapsed, moved }) => elapsed > 700 && moved < 6; // 가만히 얹었다 뗀 손

  // 긋던 선이 가던 쪽으로, 떼기 직전 속도로 갈 만한 거리에 다시 닿았는가 (CSS px, ms).
  // 점처럼 거의 안 움직인 획은 잇지 않는다. 빠르게 찍은 점이 선이 되었다(2026-12-14 태블릿)
  function joinsStroke({ gap, moved, dx, dy, vx, vy }) {
    if (gap > JOIN_MS || moved < 14) return false;
    const distance = Math.hypot(dx, dy), speed = Math.hypot(vx, vy);
    if (distance > 12 + speed * gap * 1.3) return false;
    return distance < 6 || dx * vx + dy * vy > 0.5 * distance * speed; // 60도 넘게 꺾이면 새 획
  }

  /**
   * viewport: 입력을 받는 네모, paper: 그 안에서 움직이는 종이(캔버스 겹침)
   * on: { start(point), move(point), end(point), cancel(), zoom(배율) }
   */
  function create({ viewport, paper, on, now = () => performance.now(), later = run => setTimeout(run, JOIN_MS), forget: drop = clearTimeout }) {
    let paperW = 1240, paperH = 1754;
    let fit = 1, zoom = 1, panX = 0, panY = 0;
    let drawing = null;          // { id, type, startedAt, x, y, moved, last, vx, vy }
    let lifted = null;           // 방금 뗀 획 { stroke, point, at, timer } — 곧 다시 닿으면 잇는다
    let handDown = false;        // 손 대고 그리기
    const stats = { pen: 0, touch: 0, mouse: 0, joined: 0, palm: 0, pinch: 0, cancel: 0, lag: 0, gaps: [] }; // 주소에 check=1을 붙이면 화면에 보인다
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
      stats.pinch++;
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

    // ---------- 획 시작과 끝 ----------
    // 뗀 획을 정말로 끝낸다
    function settle() {
      if (!lifted) return;
      const { stroke, point, timer } = lifted;
      lifted = null;
      drop(timer);
      on.end({ ...point, moved: stroke.moved });
    }
    // 펜 끝이 튀거나 힘이 약해 잠깐 떨어진 것이면 같은 획으로 잇는다
    function join(event) {
      if (!lifted) return false;
      const { stroke, at, timer } = lifted;
      const gap = now() - at, dx = event.clientX - stroke.last.x, dy = event.clientY - stroke.last.y;
      if (stats.gaps.push(`${Math.round(gap)}ms ${Math.round(Math.hypot(dx, dy))}px`) > 5) stats.gaps.shift();
      if (stroke.type !== event.pointerType || !joinsStroke({ gap, dx, dy, moved: stroke.moved, vx: stroke.vx, vy: stroke.vy })) { settle(); return false; }
      drop(timer);
      lifted = null;
      stats.joined++;
      drawing = { ...stroke, id: event.pointerId };
      viewport.setPointerCapture?.(event.pointerId);
      follow(event);
      on.move(toPoint(event));
      return true;
    }
    function follow(event) {
      const { last } = drawing, time = event.timeStamp, elapsed = time - last.time;
      if (elapsed > 0) { // 속도는 앞 값과 섞어 한 칸 떨림에 흔들리지 않게
        drawing.vx = (drawing.vx + (event.clientX - last.x) / elapsed) / 2;
        drawing.vy = (drawing.vy + (event.clientY - last.y) / elapsed) / 2;
      }
      drawing.last = { x: event.clientX, y: event.clientY, time };
      drawing.moved = Math.max(drawing.moved, Math.hypot(event.clientX - drawing.x, event.clientY - drawing.y));
    }

    // ---------- 이벤트 ----------
    function down(event) {
      event.preventDefault();
      const type = event.pointerType;
      stats[type]++;
      if (type === 'pen') {
        lastPenAt = now();
        // 진짜 펜이 언제나 먼저다. 손바닥이 확대로 잡혀 있었으면 푼다
        pinch = null; locked = false; touches.clear();
        if (drawing && drawing.type === 'touch') { drawing = null; on.cancel(); }
      }
      if (type === 'touch') {
        if (Math.max(event.width || 0, event.height || 0) > PALM_SIZE || (drawing && drawing.type === 'pen')) { stats.palm++; return; }
        if (touches.size >= 2) return;
        touches.set(event.pointerId, { x: event.clientX, y: event.clientY });
        if (touches.size === 2) {
          const moved = drawing ? drawing.moved : 0;
          const meaning = handDown ? (drawing ? handTouch({ moved, rise: drawing.last.y - event.clientY }) : 'palm')
            : drawing ? secondTouch({ elapsed: now() - drawing.startedAt, moved }) : 'pinch';
          if (meaning === 'pinch') { beginPinch(); return; }
          stats.palm++;
          if (meaning === 'palm') { touches.delete(event.pointerId); return; }
          touches.delete(drawing.id); // 쉬던 손이 찍은 점을 지우고 새로 닿은 쪽으로 그린다
          drawing = null;
          on.cancel();
        }
        if (now() - lastPenAt < PEN_GUARD_MS) return; // 펜을 쥔 손이 스친 것
      }
      if (drawing || locked || panning) return;
      if (join(event)) return;
      if (spaceDown || event.button === 1) {
        panning = { id: event.pointerId, x: event.clientX - panX, y: event.clientY - panY };
        viewport.setPointerCapture?.(event.pointerId);
        return;
      }
      if (event.button !== 0 && event.button !== 5) return;
      viewport.setPointerCapture?.(event.pointerId);
      drawing = { id: event.pointerId, type, startedAt: now(), x: event.clientX, y: event.clientY, moved: 0, vx: 0, vy: 0, last: { x: event.clientX, y: event.clientY, time: event.timeStamp } };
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
      follow(event);
      stats.lag = Math.max(stats.lag, Math.round(now() - event.timeStamp));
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
        settle();
        if (handDown && drawing.type === 'touch' && isResting({ elapsed: now() - drawing.startedAt, moved: drawing.moved })) {
          const { moved } = drawing;
          drawing = null; stats.palm++;
          on.end({ ...toPoint(event), moved, rested: true });
          forget(event);
          return;
        }
        lifted = { stroke: drawing, point: toPoint(event), at: now(), timer: later(settle) };
        drawing = null;
      }
      forget(event);
    }
    function cancel(event) {
      if (drawing && drawing.id === event.pointerId) {
        const { type, moved } = drawing;
        stats.cancel++;
        drawing = null;
        if (type === 'pen') on.end({ ...toPoint(event), moved }); else on.cancel(); // 펜으로 그은 만큼은 남긴다
      }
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
      refit, zoomBy, toPoint, settle, stats,
      setHand(on_) { handDown = on_; if (on_) { pinch = null; locked = false; } },
      setSpace(down_) { spaceDown = down_; },
      get zoom() { return zoom; },
      get busy() { return !!(drawing || lifted || pinch || panning); }
    };
  }

  return { MIN_ZOOM, MAX_ZOOM, PALM_SIZE, PEN_GUARD_MS, JOIN_MS, secondTouch, handTouch, joinsStroke, create };
});
