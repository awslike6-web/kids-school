// ✏️ 미술 스튜디오 밑그림 — 전역 window.ArtOutline (명세: docs/art_studio_spec.md §7)
// 사진을 선 그림으로 바꾸는 계산과, 밑그림 고르기·넣기·지우기 창을 맡는다. 저장은 ArtStore, 목록은 ART_OUTLINES.
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtOutline = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';

  const MAX_EDGE = 1240;      // 넣는 그림의 긴 변
  const DEFAULT_AMOUNT = 5;   // 선 양 1~9

  // ---------- 사진 → 선 (순수 계산) ----------
  function blur(source, width, height, sigma) {
    const radius = Math.max(1, Math.ceil(sigma * 2.5)), kernel = new Float32Array(radius * 2 + 1);
    let sum = 0;
    for (let i = -radius; i <= radius; i++) sum += kernel[i + radius] = Math.exp(-(i * i) / (2 * sigma * sigma));
    for (let i = 0; i < kernel.length; i++) kernel[i] /= sum;
    const middle = new Float32Array(source.length), out = new Float32Array(source.length);
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let v = 0;
        for (let k = -radius; k <= radius; k++) v += source[y * width + Math.min(width - 1, Math.max(0, x + k))] * kernel[k + radius];
        middle[y * width + x] = v;
      }
    }
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        let v = 0;
        for (let k = -radius; k <= radius; k++) v += middle[Math.min(height - 1, Math.max(0, y + k)) * width + x] * kernel[k + radius];
        out[y * width + x] = v;
      }
    }
    return out;
  }

  // 점처럼 흩어진 작은 얼룩을 지운다
  function removeSpecks(lines, width, height, minArea) {
    const seen = new Uint8Array(lines.length), stack = [], group = [];
    for (let start = 0; start < lines.length; start++) {
      if (seen[start] || lines[start] >= 200) continue;
      stack.push(start); seen[start] = 1; group.length = 0;
      while (stack.length) {
        const p = stack.pop(), x = p % width, y = (p / width) | 0;
        group.push(p);
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            const nx = x + dx, ny = y + dy, q = ny * width + nx;
            if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[q] || lines[q] >= 200) continue;
            seen[q] = 1; stack.push(q);
          }
        }
      }
      if (group.length < minArea) for (const p of group) lines[p] = 255;
    }
  }

  // rgba → 흰 바탕의 검은 선(한 칸 1바이트, 0=선 255=바탕). 밝기가 바뀌는 곳의 어두운 쪽만 선으로 남긴다.
  function toLines(rgba, width, height, amount = DEFAULT_AMOUNT) {
    const gray = new Float32Array(width * height);
    for (let p = 0, i = 0; p < gray.length; p++, i += 4) {
      const a = rgba[i + 3] / 255; // 투명한 곳은 흰 종이로 본다
      gray[p] = ((0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2]) * a + 255 * (1 - a)) / 255;
    }
    const sigma = Math.max(0.9, Math.max(width, height) / 800);
    const fine = blur(gray, width, height, sigma), wide = blur(gray, width, height, sigma * 1.8);
    const threshold = 0.05 * Math.pow(0.72, amount), softness = threshold * 0.9 + 0.003;
    const lines = new Uint8ClampedArray(gray.length);
    for (let p = 0; p < lines.length; p++) {
      const depth = (wide[p] - fine[p] - threshold) / softness;
      lines[p] = depth <= 0 ? 255 : depth >= 1 ? 25 : 255 - depth * 230;
    }
    removeSpecks(lines, width, height, Math.round(Math.max(width, height) / 22));
    return lines;
  }

  // ---------- 그림 파일 다루기 ----------
  function loadImage(url) {
    return new Promise((resolve, reject) => {
      const image = new root.Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(Object.assign(new Error('이 그림을 열지 못했어요. 다른 그림을 골라 주세요'), { friendly: true }));
      image.src = url;
    });
  }
  async function loadBlob(blob) {
    const url = URL.createObjectURL(blob);
    try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
  }
  function shrink(image, makeCanvas) {
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height, ratio = Math.min(1, MAX_EDGE / Math.max(w, h));
    const canvas = makeCanvas(Math.max(1, Math.round(w * ratio)), Math.max(1, Math.round(h * ratio)));
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height); // 폰 사진의 회전 정보는 브라우저가 맞춰 그린다
    return canvas;
  }
  function drawLines(target, source, amount) {
    const { width, height } = source;
    const lines = toLines(source.getContext('2d').getImageData(0, 0, width, height).data, width, height, amount);
    target.width = width; target.height = height;
    const ctx = target.getContext('2d'), image = ctx.createImageData(width, height);
    for (let p = 0, i = 0; p < lines.length; p++, i += 4) {
      image.data[i] = image.data[i + 1] = image.data[i + 2] = lines[p];
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
  }

  // ---------- 밑그림 창 ----------
  /**
   * el: { library, grid, tidy, restore, photoInput, imageInput, fromDrawing, photo, preview, amount, photoOk, photoCancel }
   * use(source|null, meta): 종이에 밑그림을 깐다. confirm(글): 예/아니요. notify(글): 짧은 알림.
   */
  function createLibrary({ el, child, builtins, store, makeCanvas, use, flatten, confirm, notify }) {
    const doc = root.document, HIDDEN_KEY = `art_hidden_outlines_${child}`;
    let tidying = false, mine = [], urls = [], photoSource = null, drawTimer = null;

    function hidden() {
      try { const list = JSON.parse(root.localStorage.getItem(HIDDEN_KEY)); return Array.isArray(list) ? list : []; } catch { return []; }
    }
    function setHidden(list) { try { root.localStorage.setItem(HIDDEN_KEY, JSON.stringify(list)); } catch { /* 저장 못 해도 계속 */ } }
    const fail = (error, text) => { console.warn('[밑그림]', error); notify(error.friendly ? error.message : text); };

    function card({ title, src, onUse, onRemove, removeLabel }) {
      const box = doc.createElement('div'), button = doc.createElement('button');
      box.className = 'art-outline-card';
      button.type = 'button'; button.className = 'art-outline-pick';
      const picture = doc.createElement(src ? 'img' : 'span');
      picture.className = 'art-outline-thumb';
      if (src) { picture.src = src; picture.alt = ''; picture.loading = 'lazy'; }
      const label = doc.createElement('span');
      label.className = 'art-outline-title'; label.textContent = title;
      button.append(picture, label);
      button.addEventListener('click', onUse);
      button.disabled = tidying;
      box.append(button);
      if (tidying && onRemove) {
        const remove = doc.createElement('button');
        remove.type = 'button'; remove.className = 'art-outline-remove'; remove.textContent = '✕';
        remove.setAttribute('aria-label', `${title} ${removeLabel}`);
        remove.addEventListener('click', onRemove);
        box.append(remove);
      }
      return box;
    }
    async function pick(load, meta) {
      try { use(await load(), meta); el.library.close(); } catch (error) { fail(error, '밑그림을 깔지 못했어요'); }
    }
    function render() {
      urls.forEach(url => URL.revokeObjectURL(url)); urls = [];
      const gone = hidden(), cards = [];
      if (!tidying) cards.push(card({ title: '빈 종이', src: '', onUse: () => { use(null, null); el.library.close(); } }));
      mine.forEach((item, i) => {
        const src = URL.createObjectURL(item.blob); urls.push(src);
        cards.push(card({
          title: `내 밑그림 ${mine.length - i}`, src, removeLabel: '지우기',
          onUse: () => pick(() => loadBlob(item.blob), { id: item.id }),
          onRemove: async () => {
            if (!await confirm('이 밑그림을 지울까요? 지우면 되돌릴 수 없어요.', '지우기')) return;
            try { await store.removeOutline(item.id); await reload(); } catch (error) { fail(error, '지우지 못했어요. 다시 해 주세요'); }
          }
        }));
      });
      for (const item of builtins) {
        if (gone.includes(item.id)) continue;
        cards.push(card({
          title: item.title, src: item.file, removeLabel: '숨기기',
          onUse: () => pick(() => loadImage(item.file), { id: item.id }),
          onRemove: () => { setHidden([...hidden(), item.id]); render(); }
        }));
      }
      el.grid.replaceChildren(...cards);
      el.tidy.textContent = tidying ? '✅ 정리 끝' : '🧹 정리하기';
      el.tidy.setAttribute('aria-pressed', String(tidying));
      el.restore.hidden = gone.length === 0;
      el.restore.textContent = `숨긴 도안 ${gone.length}개 되돌리기`;
    }
    async function reload() {
      try { mine = await store.listOutlines(child); } catch (error) { mine = []; fail(error, '내 밑그림을 불러오지 못했어요'); }
      render();
    }
    async function add(canvas) {
      const record = await store.addOutline({ child, blob: await store.toBlob(canvas) });
      use(canvas, { id: record.id });
      el.library.close();
      notify('밑그림 보관함에 넣었어요');
    }

    // 사진 → 선 미리보기
    function drawPreview() { if (photoSource) drawLines(el.preview, photoSource, Number(el.amount.value)); }
    el.amount.addEventListener('input', () => { clearTimeout(drawTimer); drawTimer = setTimeout(drawPreview, 120); });
    async function openPhoto(getBlob) {
      try {
        photoSource = shrink(await loadBlob(await getBlob()), makeCanvas);
        el.amount.value = String(DEFAULT_AMOUNT);
        drawPreview();
        el.photo.showModal();
        return true;
      } catch (error) { fail(error, '사진을 선 그림으로 바꾸지 못했어요'); return false; }
    }
    el.photoInput.addEventListener('change', () => {
      const file = el.photoInput.files[0];
      el.photoInput.value = '';
      if (file) openPhoto(() => file);
    });
    el.photoCancel.addEventListener('click', () => el.photo.close());
    el.photoOk.addEventListener('click', async () => {
      el.photoOk.disabled = true;
      clearTimeout(drawTimer);
      try { drawPreview(); await add(el.preview); el.photo.close(); } catch (error) { fail(error, '밑그림을 저장하지 못했어요'); }
      el.photoOk.disabled = false;
    });
    el.photo.addEventListener('close', () => { photoSource = null; });

    el.imageInput.addEventListener('change', async () => {
      const file = el.imageInput.files[0];
      el.imageInput.value = '';
      if (!file) return;
      try { await add(shrink(await loadBlob(file), makeCanvas)); } catch (error) { fail(error, '밑그림을 저장하지 못했어요'); }
    });
    el.fromDrawing.addEventListener('click', async () => {
      try {
        const canvas = flatten();
        await store.addOutline({ child, blob: await store.toBlob(canvas) });
        canvas.width = 0;
        notify('지금 그림을 밑그림 보관함에 넣었어요');
        await reload();
      } catch (error) { fail(error, '밑그림을 저장하지 못했어요'); }
    });
    el.tidy.addEventListener('click', () => { tidying = !tidying; render(); });
    el.restore.addEventListener('click', () => { setHidden([]); render(); });

    return {
      // 갤러리 작품 사진 주소로 「사진을 선 그림으로」 창을 바로 연다
      showPhoto: url => openPhoto(async () => {
        const response = await root.fetch(url);
        if (!response.ok) throw new Error(`photo ${response.status}`);
        return response.blob();
      }),
      async show() { tidying = false; await reload(); el.library.showModal(); }
    };
  }

  return { DEFAULT_AMOUNT, toLines, loadImage, loadBlob, createLibrary };
});
