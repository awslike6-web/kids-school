// 📄 미술 스튜디오 종이와 레이어 — 전역 window.ArtEngine (명세: docs/art_studio_spec.md §3)
// 레이어마다 캔버스를 겹쳐 두고 투명도·보이기는 CSS로 한다. 밑그림은 맨 위에 multiply로 따로 있다.
// 쓰는 부품: ArtHistory(되돌리기) · ArtBrush(붓) · ArtFill(페인트통). 화면 버튼은 모른다.
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtEngine = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';

  const PAPER = { portrait: { width: 1240, height: 1754 }, landscape: { width: 1754, height: 1240 } };
  const MAX_LAYERS = 5;

  // 그림이 있는 네모. 밑그림(opaque)은 흰 바탕이라 흰색이 아닌 칸을, 레이어는 투명하지 않은 칸을 센다.
  function inkBounds(data, width, height, opaque) {
    let x1 = width, y1 = height, x2 = -1, y2 = -1;
    for (let y = 0, i = 0; y < height; y++) {
      for (let x = 0; x < width; x++, i += 4) {
        if (opaque ? Math.min(data[i], data[i + 1], data[i + 2]) > 240 : data[i + 3] === 0) continue;
        if (x < x1) x1 = x;
        if (x > x2) x2 = x;
        if (y < y1) y1 = y;
        y2 = y;
      }
    }
    return x2 < 0 ? null : { x: x1, y: y1, w: x2 - x1 + 1, h: y2 - y1 + 1 };
  }
  function unionBox(a, b) {
    if (!a || !b) return a || b;
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y);
    return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y };
  }
  // 네모를 새 종이 가운데에 놓을 배율과 자리. 들어가면 크기를 그대로 둔다.
  function placeBox(box, size) {
    if (!box) return { scale: 1, dx: 0, dy: 0 };
    const scale = Math.min(1, size.width / box.w, size.height / box.h);
    return { scale, dx: size.width / 2 - (box.x + box.w / 2) * scale, dy: size.height / 2 - (box.y + box.h / 2) * scale };
  }

  function create({ stage, makeCanvas, deps = root, historyOptions = {}, onChange = () => {} }) {
    const { ArtHistory, ArtBrush, ArtFill } = deps;
    let width = PAPER.portrait.width, height = PAPER.portrait.height, orientation = 'portrait';
    let layers = [], activeId = null, nextId = 1, revision = 0;
    let outline = null;          // { canvas, meta } 또는 null
    let outlineVisible = true;
    let before = null;           // 획을 긋기 전 레이어 사본(취소·되돌리기용)
    let live = null;             // 마커 획을 잠깐 담는 캔버스
    let stroke = null;
    const history = ArtHistory.create({ ...historyOptions, onChange: (how, step) => onChange('history', how, step) });

    const context = canvas => canvas.getContext('2d');
    const find = id => layers.find(layer => layer.id === id) || null;
    const active = () => find(activeId);

    function changed(layer) {
      revision++;
      if (layer) layer.revision = revision;
      onChange('paper');
    }
    function release(canvas) {
      if (!canvas) return;
      canvas.width = 0; canvas.height = 0; // 태블릿에서 그림 메모리를 바로 돌려준다
    }

    // ---------- 화면 순서 ----------
    function arrange() {
      const order = layers.map(layer => layer.canvas);
      if (live) order.splice(layers.findIndex(layer => layer.id === activeId) + 1, 0, live);
      if (outline) order.push(outline.canvas);
      for (const node of [...stage.children]) if (!order.includes(node)) stage.removeChild(node);
      order.forEach((node, i) => { if (stage.children[i] !== node) stage.insertBefore(node, stage.children[i] || null); });
      for (const layer of layers) {
        layer.canvas.style.display = layer.visible ? 'block' : 'none';
        layer.canvas.style.opacity = String(layer.opacity);
      }
      if (outline) {
        outline.canvas.style.display = outlineVisible ? 'block' : 'none';
        outline.canvas.style.mixBlendMode = 'multiply';
      }
    }

    function blankLayer(name) {
      const id = nextId++;
      const canvas = makeCanvas(width, height);
      canvas.className = 'art-layer';
      return { id, name: name || `레이어 ${id}`, visible: true, opacity: 1, canvas, revision: 0 };
    }

    // ---------- 새 종이 ----------
    function newPaper({ paper = 'portrait' } = {}) {
      cancelStroke();
      history.clear();
      for (const layer of layers) release(layer.canvas);
      release(before); before = null;
      orientation = PAPER[paper] ? paper : 'portrait';
      ({ width, height } = PAPER[orientation]);
      nextId = 1;
      layers = [blankLayer()];
      activeId = layers[0].id;
      if (outline) { release(outline.canvas); outline = null; }
      arrange();
      changed(null); // 빈 레이어의 revision은 0으로 둔다(아무것도 안 그린 종이 표시)
      onChange('layers');
    }

    // ---------- 레이어 ----------
    // 레이어 일은 앞뒤 목록을 통째로 바꿔 끼운다. 뺀 레이어는 장부가 들고 있다가 되살린다.
    function layerStep(apply, bytes = 0) {
      const from = { layers: layers.slice(), activeId };
      apply();
      const to = { layers: layers.slice(), activeId };
      const use = state => {
        layers = state.layers.slice(); activeId = state.activeId;
        arrange(); changed(null); onChange('layers');
      };
      history.push({ bytes, undo: () => use(from), redo: () => use(to) });
      arrange(); changed(null); onChange('layers');
    }
    function addLayer() {
      if (layers.length >= MAX_LAYERS) return false;
      layerStep(() => {
        const layer = blankLayer();
        layers.splice(layers.findIndex(item => item.id === activeId) + 1, 0, layer);
        activeId = layer.id;
      });
      return true;
    }
    function removeLayer(id) {
      const index = layers.findIndex(layer => layer.id === id);
      if (index < 0 || layers.length <= 1) return false;
      layerStep(() => {
        layers.splice(index, 1);
        if (activeId === id) activeId = layers[Math.min(index, layers.length - 1)].id;
      }, width * height * 4);
      return true;
    }
    function moveLayer(id, direction) {
      const index = layers.findIndex(layer => layer.id === id), target = index + (direction > 0 ? 1 : -1);
      if (index < 0 || target < 0 || target >= layers.length) return false;
      layerStep(() => { [layers[index], layers[target]] = [layers[target], layers[index]]; });
      return true;
    }
    function setActive(id) {
      if (!find(id) || stroke) return false;
      activeId = id; onChange('layers');
      return true;
    }
    function setVisible(id, visible) {
      const layer = find(id);
      if (!layer) return false;
      layer.visible = !!visible;
      arrange(); changed(null); onChange('layers');
      return true;
    }
    // commit이 false면 미리 보기만. 손을 떼는 순간 처음 값과 함께 장부에 남긴다.
    function setOpacity(id, value, { commit = true, from } = {}) {
      const layer = find(id);
      if (!layer) return false;
      const next = Math.min(1, Math.max(0, value));
      layer.opacity = next; arrange();
      if (!commit) return true;
      const start = from === undefined ? next : from;
      const use = v => { layer.opacity = v; arrange(); changed(null); onChange('layers'); };
      if (start !== next) history.push({ bytes: 0, undo: () => use(start), redo: () => use(next) });
      changed(null); onChange('layers');
      return true;
    }
    function selectTopVisible() {
      const top = [...layers].reverse().find(layer => layer.visible);
      if (top) { activeId = top.id; onChange('layers'); }
    }

    // ---------- 그림 조각 되돌리기 ----------
    function pushPixels(layer, tiles, packed) {
      const box = ArtHistory.boundsOf(tiles);
      const step = {
        pixels: true, // 획·채우기. 미션이 그린 양으로 센다
        bytes: ArtHistory.packedBytes(packed),
        undo: swap, redo: swap
      };
      function swap() {
        const ctx = context(layer.canvas);
        const image = ctx.getImageData(box.x, box.y, box.w, box.h);
        const current = ArtHistory.packTiles(image, box, tiles);
        ArtHistory.unpackTiles(packed, image, box);
        ctx.putImageData(image, box.x, box.y);
        packed = current;
        step.bytes = ArtHistory.packedBytes(packed);
        changed(layer);
      }
      history.push(step);
    }

    // ---------- 획 ----------
    function beginStroke({ tool, color, size, smoothing, symmetry }, point) {
      const layer = active();
      if (!layer || stroke) return false;
      if (!layer.visible) return false;
      if (!before) before = makeCanvas(width, height);
      const keep = context(before);
      keep.clearRect(0, 0, width, height);
      keep.drawImage(layer.canvas, 0, 0);
      const marker = tool === 'marker';
      if (marker) {
        live = makeCanvas(width, height);
        live.className = 'art-layer';
        live.style.opacity = String(ArtBrush.MARKER_ALPHA * layer.opacity);
        arrange();
      }
      const tiles = ArtHistory.createTileSet(width, height);
      const brush = ArtBrush.createStroke({
        ctx: context(marker ? live : layer.canvas), tool, color, size, smoothing, symmetry, width, height, makeCanvas,
        onTouch: (x1, y1, x2, y2) => tiles.mark(x1, y1, x2, y2)
      });
      stroke = { layer, marker, tiles, brush };
      brush.begin(point);
      return true;
    }
    const moveStroke = point => { if (stroke) stroke.brush.move(point); };
    function dropLive() {
      if (!live) return;
      release(live); live = null; arrange();
    }
    function endStroke() {
      if (!stroke) return false;
      const { layer, marker, tiles, brush } = stroke;
      brush.end();
      stroke = null;
      if (marker) {
        const ctx = context(layer.canvas);
        ctx.globalAlpha = ArtBrush.MARKER_ALPHA;
        ctx.drawImage(live, 0, 0);
        ctx.globalAlpha = 1;
        dropLive();
      }
      const list = tiles.list();
      if (!list.length) return false;
      const box = ArtHistory.boundsOf(list);
      pushPixels(layer, list, ArtHistory.packTiles(context(before).getImageData(box.x, box.y, box.w, box.h), box, list));
      changed(layer);
      return true;
    }
    // 두 손가락 확대나 시스템 제스처가 끼어들면 긋기 전으로 되돌린다
    function cancelStroke() {
      if (!stroke) return;
      const { layer, marker } = stroke;
      stroke = null;
      if (marker) { dropLive(); return; }
      const ctx = context(layer.canvas);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(before, 0, 0);
    }

    // ---------- 합치기 · 스포이드 · 페인트통 ----------
    function flatten({ withOutline = true, background = '#ffffff' } = {}) {
      const canvas = makeCanvas(width, height), ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, width, height); }
      for (const layer of layers) {
        if (!layer.visible) continue;
        ctx.globalAlpha = layer.opacity;
        ctx.drawImage(layer.canvas, 0, 0);
      }
      ctx.globalAlpha = 1;
      if (withOutline && outline && outlineVisible) {
        ctx.globalCompositeOperation = 'multiply';
        ctx.drawImage(outline.canvas, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
      }
      return canvas;
    }
    const inside = (x, y) => x >= 0 && y >= 0 && x < width && y < height;

    function pickColor(x, y) {
      if (!inside(x, y)) return null;
      const merged = flatten(), pixel = context(merged).getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
      const color = { r: pixel[0], g: pixel[1], b: pixel[2] };
      release(merged);
      return color;
    }
    function fillAt(x, y, color) {
      const layer = active();
      if (!layer || !layer.visible || stroke || !inside(x, y)) return false;
      const merged = flatten(), ref = context(merged).getImageData(0, 0, width, height).data;
      release(merged);
      const region = ArtFill.regionMask(ref, width, height, x, y);
      if (!region.count) return false;
      const bounds = ArtFill.expandMask(region.mask, width, height, region.bounds);
      const ctx = context(layer.canvas), image = ctx.getImageData(0, 0, width, height);
      const tiles = ArtHistory.createTileSet(width, height);
      tiles.mark(bounds.x, bounds.y, bounds.x + bounds.w - 1, bounds.y + bounds.h - 1);
      const list = tiles.list();
      const packed = ArtHistory.packTiles(image, { x: 0, y: 0, w: width, h: height }, list);
      ArtFill.paint(image.data, width, region.mask, bounds, Math.floor(y) * width + Math.floor(x), color);
      ctx.putImageData(image, 0, 0, bounds.x, bounds.y, bounds.w, bounds.h);
      pushPixels(layer, list, packed);
      changed(layer);
      return true;
    }

    // ---------- 밑그림 ----------
    function outlineCanvas(source) {
      const sw = source.naturalWidth || source.width, sh = source.naturalHeight || source.height;
      const canvas = makeCanvas(width, height), ctx = context(canvas);
      canvas.className = 'art-layer art-outline';
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, width, height);
      const full = Math.abs(sw / sh - width / height) < 0.01; // 종이와 같은 모양이면 꽉 채운다
      const scale = Math.min(width / sw, height / sh) * (full ? 1 : 0.94);
      ctx.drawImage(source, (width - sw * scale) / 2, (height - sh * scale) / 2, sw * scale, sh * scale);
      return canvas;
    }
    // source: 그릴 수 있는 그림(이미지·캔버스). 종이 가운데에 비율을 지켜 넣는다.
    function setOutline(source, meta = null) {
      if (outline) { release(outline.canvas); outline = null; }
      if (source) {
        outline = { canvas: outlineCanvas(source), meta };
        outlineVisible = true;
      }
      arrange(); changed(null); onChange('outline');
    }
    function setOutlineVisible(visible) { outlineVisible = !!visible; arrange(); changed(null); onChange('outline'); }

    // ---------- 종이 가로·세로 바꾸기 ----------
    // 그린 것과 밑그림을 함께 가운데로 옮긴다. 새 종이보다 클 때만 줄이고, 되돌리기로 원래 종이로 돌아간다.
    function turnPaper() {
      if (stroke) return false;
      const next = orientation === 'portrait' ? 'landscape' : 'portrait', size = PAPER[next];
      const data = canvas => context(canvas).getImageData(0, 0, width, height).data;
      let box = null;
      for (const layer of layers) if (layer.revision > 0) box = unionBox(box, inkBounds(data(layer.canvas), width, height, false));
      if (outline) box = unionBox(box, inkBounds(data(outline.canvas), width, height, true));
      const { scale, dx, dy } = placeBox(box, size);
      const redraw = (canvas, background) => {
        const turned = makeCanvas(size.width, size.height), ctx = context(turned);
        turned.className = canvas.className;
        if (background) { ctx.fillStyle = background; ctx.fillRect(0, 0, size.width, size.height); }
        ctx.drawImage(canvas, dx, dy, width * scale, height * scale);
        return turned;
      };
      const from = { orientation, canvases: layers.map(layer => [layer, layer.canvas]), outline };
      const to = {
        orientation: next, canvases: layers.map(layer => [layer, redraw(layer.canvas)]),
        outline: outline && { canvas: redraw(outline.canvas, '#ffffff'), meta: outline.meta }
      };
      const use = (state, other) => {
        orientation = state.orientation;
        ({ width, height } = PAPER[orientation]);
        for (const [layer, canvas] of state.canvases) layer.canvas = canvas;
        // 그 사이 밑그림을 바꿨으면 지금 밑그림을 이 종이에 맞춘다(밑그림은 되돌리기 대상이 아니다)
        if (outline === other.outline) outline = state.outline;
        else if (outline) outline = { canvas: outlineCanvas(outline.canvas), meta: outline.meta };
        release(before); before = null;
        arrange(); changed(null);
        onChange('size'); onChange('layers'); onChange('outline');
      };
      use(to, from);
      history.push({ bytes: (from.canvases.length + (from.outline ? 1 : 0)) * width * height * 4, undo: () => use(from, to), redo: () => use(to, from) });
      return true;
    }

    // ---------- 그리던 그림 되살리기 ----------
    // items: [{ name, visible, opacity, image }] 아래부터 차례로
    function restore({ paper, items, active: activeIndex = 0 }) {
      newPaper({ paper });
      layers = items.slice(0, MAX_LAYERS).map(item => {
        const layer = blankLayer(item.name);
        layer.visible = item.visible !== false;
        layer.opacity = Number.isFinite(item.opacity) ? item.opacity : 1;
        if (item.image) { context(layer.canvas).drawImage(item.image, 0, 0); layer.revision = ++revision; }
        return layer;
      });
      if (!layers.length) layers = [blankLayer()];
      activeId = (layers[activeIndex] || layers[layers.length - 1]).id;
      arrange(); changed(null); onChange('layers');
    }

    newPaper();

    return {
      newPaper, addLayer, removeLayer, moveLayer, setActive, setVisible, setOpacity, selectTopVisible,
      beginStroke, moveStroke, endStroke, cancelStroke, fillAt, pickColor, flatten, setOutline, setOutlineVisible, turnPaper, restore,
      undo: () => !stroke && history.undo(),
      redo: () => !stroke && history.redo(),
      get canUndo() { return history.canUndo; },
      get canRedo() { return history.canRedo; },
      get historySize() { return history.size; },
      get historyBytes() { return history.bytes; },
      get width() { return width; },
      get height() { return height; },
      get orientation() { return orientation; },
      get layers() { return layers.slice(); },
      get activeId() { return activeId; },
      get outline() { return outline; },
      get outlineVisible() { return outlineVisible; },
      get revision() { return revision; },
      get drawing() { return !!stroke; }
    };
  }

  return { PAPER, MAX_LAYERS, inkBounds, placeBox, create };
});
