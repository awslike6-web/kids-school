// 💾 미술 스튜디오 기기 저장 — 전역 window.ArtStore (명세: docs/art_studio_spec.md §7·§8)
// 내가 넣은 밑그림(아이별 40장)과 그리던 그림(아이별 1장)을 이 기기의 IndexedDB에만 둔다. 서버로 보내지 않는다.
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtStore = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';

  const DB = 'minminArtStudio', VERSION = 1, MAX_OUTLINES = 40;
  const SAVE_DELAY = 3000;
  let opening = null;

  function open() {
    if (opening) return opening;
    opening = new Promise((resolve, reject) => {
      if (!root.indexedDB) { reject(new Error('이 브라우저에는 저장 공간이 없어요')); return; }
      const request = root.indexedDB.open(DB, VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('outlines', { keyPath: 'id' }).createIndex('child', 'child');
        db.createObjectStore('drafts', { keyPath: 'child' });
      };
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); opening = null; };
        resolve(request.result);
      };
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('다른 탭을 닫고 다시 해 주세요'));
    });
    opening.catch(() => { opening = null; }); // 다음에 다시 열어 본다
    return opening;
  }
  // 트랜잭션이 끝난 뒤에 답한다. 요청 성공만 보면 용량 초과로 되돌려진 저장을 성공으로 착각한다.
  async function run(storeName, mode, work) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, mode), request = work(tx.objectStore(storeName));
      tx.oncomplete = () => resolve(request ? request.result : undefined);
      tx.onabort = tx.onerror = () => reject(tx.error || new Error('저장하지 못했어요'));
    });
  }

  const listOutlines = child => run('outlines', 'readonly', store => store.index('child').getAll(child))
    .then(list => list.sort((a, b) => b.at - a.at));
  async function addOutline({ child, blob }) {
    const list = await listOutlines(child);
    if (list.length >= MAX_OUTLINES) throw Object.assign(new Error(`밑그림은 ${MAX_OUTLINES}장까지 넣을 수 있어요. 안 쓰는 것을 지워 주세요`), { friendly: true });
    const record = { id: root.crypto.randomUUID(), child, blob, at: Date.now() };
    await run('outlines', 'readwrite', store => store.put(record));
    root.navigator.storage?.persist?.().catch(() => {}); // 기기가 자동으로 비우지 않게 부탁한다
    return record;
  }
  const removeOutline = id => run('outlines', 'readwrite', store => store.delete(id));
  const loadDraft = child => run('drafts', 'readonly', store => store.get(child));
  const saveDraft = record => run('drafts', 'readwrite', store => store.put(record));

  const toBlob = canvas => new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('그림을 저장 파일로 바꾸지 못했어요')), 'image/png');
  });

  /**
   * 그리던 그림 자동 저장. 손을 멈추고 3초 뒤, 화면을 벗어날 때 저장한다.
   * toBlob은 부르는 순간의 그림을 찍으므로 모든 레이어를 한꺼번에 부르면 서로 어긋나지 않는다.
   */
  function createAutosave({ engine, child, onStatus = () => {}, delay = SAVE_DELAY, save = saveDraft, encode = toBlob }) {
    let timer = null, saved = engine.revision, queue = Promise.resolve(true);
    const cache = new WeakMap(); // 캔버스 → { revision, blob }: 안 바뀐 레이어는 다시 만들지 않는다

    function snapshotOf(canvas, revision) {
      const kept = cache.get(canvas);
      if (kept && kept.revision === revision) return kept.blob;
      const blob = encode(canvas);
      cache.set(canvas, { revision, blob });
      blob.catch(() => cache.delete(canvas));
      return blob;
    }
    async function write() {
      if (engine.revision === saved) return true;
      const revision = engine.revision, layers = engine.layers, outline = engine.outline;
      const blobs = layers.map(layer => layer.revision === 0 ? null : snapshotOf(layer.canvas, layer.revision));
      const outlineBlob = outline ? snapshotOf(outline.canvas, 0) : null;
      const record = {
        child, at: Date.now(), paper: engine.orientation,
        active: layers.findIndex(layer => layer.id === engine.activeId),
        outlineVisible: engine.outlineVisible,
        blank: !outline && layers.every(layer => layer.revision === 0),
        layers: layers.map(({ name, visible, opacity }) => ({ name, visible, opacity }))
      };
      try {
        const ready = await Promise.all(blobs);
        record.layers.forEach((layer, i) => { layer.blob = ready[i]; });
        record.outline = await outlineBlob;
        await save(record);
        saved = revision;
        onStatus(true);
        return true;
      } catch (error) {
        console.warn('[미술 스튜디오] 자동 저장 실패', error);
        onStatus(false);
        return false;
      }
    }
    // 저장은 한 줄로 세운다. 먼저 시작한 저장이 나중 그림을 덮지 않는다.
    function flush() {
      clearTimeout(timer); timer = null;
      if (engine.drawing) { schedule(); return queue; }
      queue = queue.then(write);
      return queue;
    }
    function schedule() {
      clearTimeout(timer);
      timer = setTimeout(flush, delay);
    }
    return { schedule, flush, markSaved() { saved = engine.revision; } };
  }

  return { MAX_OUTLINES, SAVE_DELAY, listOutlines, addOutline, removeOutline, loadDraft, saveDraft, toBlob, createAutosave };
});
