// 가족 윷놀이 커스텀 맵 선택기·29칸 편집기 UI 모듈.
(() => {
  'use strict';

  const CM = () => window.YutCustomMap;
  const STORAGE_KEY = 'familyYutCustomMapV1';
  const CELL_COORDS = {
    1: [100, 80], 2: [100, 60], 3: [100, 40], 4: [100, 20], 5: [100, 0],
    6: [80, 0], 7: [60, 0], 8: [40, 0], 9: [20, 0], 10: [0, 0],
    11: [0, 20], 12: [0, 40], 13: [0, 60], 14: [0, 80], 15: [0, 100],
    16: [20, 100], 17: [40, 100], 18: [60, 100], 19: [80, 100], 20: [100, 100],
    21: [83.3, 16.7], 22: [66.7, 33.3], 23: [50, 50], 24: [33.3, 66.7], 25: [16.7, 83.3],
    26: [16.7, 16.7], 27: [33.3, 33.3], 28: [66.7, 66.7], 29: [83.3, 83.3]
  };
  const PRESET_LABELS = [
    { id: 'classic', label: '🎯 기본판' },
    { id: 'adventure', label: '🗺️ 모험판' },
    { id: 'turbo', label: '⚡ 스피드판' },
    { id: 'custom', label: '✏️ 우리 가족 맵' }
  ];
  const BRUSHES = [
    { id: 'boost', label: '🚀 부스트' },
    { id: 'back', label: '🌪️ 뒤로' },
    { id: 'bonus', label: '🎁 한 번 더' },
    { id: 'warp', label: '🌀 순간이동' },
    { id: 'erase', label: '🧹 지우기' }
  ];

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function btn(text, onClick, className) {
    const node = el('button', text, className);
    node.type = 'button';
    if (onClick) node.addEventListener('click', onClick);
    return node;
  }

  function loadCustomEvents() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
      const cm = CM();
      const out = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (/^(?:[1-9]|1[0-9]|2[0-9])$/.test(k) && k !== '20' && cm && cm.EVENT_TYPES.includes(v)) {
          out[k] = v;
        }
      }
      return out;
    } catch {
      return {};
    }
  }

  function saveCustomEvents(events) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(events)); } catch { /* 저장 차단 대응 */ }
  }

  function summarizeEvents(events) {
    const cm = CM();
    const counts = { boost: 0, back: 0, bonus: 0, warp: 0 };
    for (const type of Object.values(events || {})) {
      if (Object.hasOwn(counts, type)) counts[type]++;
    }
    const parts = [];
    if (counts.boost) parts.push(`부스트 ${counts.boost}`);
    if (counts.back) parts.push(`뒤로 ${counts.back}`);
    if (counts.bonus) parts.push(`한 번 더 ${counts.bonus}`);
    if (counts.warp) parts.push(`순간이동 ${counts.warp}`);
    return parts.length ? parts.join(' · ') : (cm ? '전통 규칙 그대로 (이벤트 없음)' : '');
  }

  function eventMessage(ev) {
    const cm = CM();
    return cm ? cm.eventMessage(ev) : '';
  }

  function decorateCell(cell, pos, map, hasPieces) {
    if (!map || !map.events) return '';
    const type = map.events[String(pos)];
    const cm = CM();
    if (!type || !cm || !cm.EVENT_META[type]) return '';
    const meta = cm.EVENT_META[type];
    cell.classList.add('has-event');
    cell.classList.add(`event-${type}`);
    const badge = el('span', meta.icon, `cell-event-badge${hasPieces ? ' with-piece' : ''}`);
    badge.setAttribute('aria-hidden', 'true');
    cell.append(badge);
    return `, ${meta.label} 이벤트 칸`;
  }

  function mount({ host, onChange } = {}) {
    let selectedPreset = 'classic';
    let brush = 'boost';
    let customEvents = loadCustomEvents();
    let warpOrder = Object.keys(customEvents).filter(k => customEvents[k] === 'warp');
    let hintText = '';

    function getRawSelected() {
      if (selectedPreset === 'classic') return null;
      if (selectedPreset === 'custom') {
        return Object.keys(customEvents).length ? { id: 'custom', name: '우리 가족 맵', events: { ...customEvents } } : null;
      }
      const cm = CM();
      const preset = cm ? cm.getPreset(selectedPreset) : null;
      return preset && Object.keys(preset.events).length ? { id: preset.id, name: preset.name, events: preset.events } : null;
    }

    function getSelectedMap() {
      const raw = getRawSelected();
      if (!raw) return null;
      const cm = CM();
      return cm ? cm.normalizeMap(raw) : raw;
    }

    function applyBrush(pos) {
      const cm = CM();
      if (!cm || cm.FORBIDDEN_CELLS.includes(pos)) return;
      const key = String(pos);
      hintText = '';
      if (brush === 'erase') {
        delete customEvents[key];
        warpOrder = warpOrder.filter(k => k !== key);
      } else if (brush === 'warp') {
        if (customEvents[key] === 'warp') {
          delete customEvents[key];
          warpOrder = warpOrder.filter(k => k !== key);
        } else {
          if (!Object.hasOwn(customEvents, key) && Object.keys(customEvents).length >= cm.MAX_EVENTS) {
            hintText = `이벤트 칸은 최대 ${cm.MAX_EVENTS}칸까지 놓을 수 있어요.`;
            render();
            return;
          }
          if (warpOrder.length >= 2) {
            const oldest = warpOrder.shift();
            if (oldest !== key) delete customEvents[oldest];
          }
          customEvents[key] = 'warp';
          warpOrder = [...warpOrder.filter(k => k !== key), key];
        }
      } else {
        if (!Object.hasOwn(customEvents, key) && Object.keys(customEvents).length >= cm.MAX_EVENTS) {
          hintText = `이벤트 칸은 최대 ${cm.MAX_EVENTS}칸까지 놓을 수 있어요.`;
          render();
          return;
        }
        customEvents[key] = brush;
        warpOrder = warpOrder.filter(k => k !== key);
      }
      saveCustomEvents(customEvents);
      if (onChange) onChange(getRawSelected());
      render();
    }

    function render() {
      if (!host) return;
      host.replaceChildren();
      const cm = CM();
      host.append(el('p', '윷판 고르기', 'map-picker-title'));

      const presetRow = el('div', undefined, 'map-preset-row');
      PRESET_LABELS.forEach(({ id, label }) => {
        const b = btn(label, () => {
          selectedPreset = id;
          hintText = '';
          if (onChange) onChange(getRawSelected());
          render();
        }, 'map-preset-btn');
        b.dataset.preset = id;
        b.setAttribute('aria-pressed', String(selectedPreset === id));
        presetRow.append(b);
      });
      host.append(presetRow);

      const raw = getRawSelected();
      const activeEvents = raw ? raw.events : {};
      host.append(el('p', summarizeEvents(activeEvents), 'map-summary'));

      if (selectedPreset === 'custom') {
        const editor = el('div', undefined, 'map-editor');
        const brushRow = el('div', undefined, 'brush-row');
        BRUSHES.forEach(item => {
          const b = btn(item.label, () => { brush = item.id; render(); }, 'brush-btn');
          b.dataset.brush = item.id;
          b.setAttribute('aria-pressed', String(brush === item.id));
          brushRow.append(b);
        });
        editor.append(brushRow);

        const mini = el('div', undefined, 'mini-board');
        mini.setAttribute('role', 'group');
        mini.setAttribute('aria-label', '커스텀 맵 29칸 편집기');
        for (let pos = 1; pos <= 29; pos++) {
          const [x, y] = CELL_COORDS[pos];
          const type = customEvents[String(pos)];
          const isLocked = cm ? cm.FORBIDDEN_CELLS.includes(pos) : pos === 20;
          const text = isLocked ? '참' : type && cm ? cm.EVENT_META[type].icon : String(pos);
          const cell = btn(text, () => applyBrush(pos), `mini-cell${type ? ` event-${type}` : ''}${isLocked ? ' locked' : ''}`);
          cell.dataset.pos = String(pos);
          cell.style.setProperty('--x', x);
          cell.style.setProperty('--y', y);
          cell.disabled = isLocked;
          cell.setAttribute('aria-label', isLocked ? '20번 칸(출발·도착, 잠금)' : `${pos}번 칸${type && cm ? `, ${cm.EVENT_META[type].label}` : ''}`);
          mini.append(cell);
        }
        editor.append(mini);

        const warpCount = Object.values(customEvents).filter(v => v === 'warp').length;
        const msg = hintText || (warpCount === 1 ? '순간이동 칸을 1칸 더 골라 짝꿍을 만들어 주세요!' : `칸을 눌러 꾸며 보세요. (${Object.keys(customEvents).length}/${cm ? cm.MAX_EVENTS : 12}칸)`);
        const footer = el('div', undefined, 'map-editor-footer');
        footer.append(el('span', msg, `map-editor-hint${warpCount === 1 || hintText ? ' warn' : ''}`));
        footer.append(btn('초기화', () => {
          customEvents = {};
          warpOrder = [];
          hintText = '';
          saveCustomEvents(customEvents);
          if (onChange) onChange(getRawSelected());
          render();
        }, 'map-reset-btn'));
        editor.append(footer);
        host.append(editor);
      }
    }

    render();
    return { getSelectedMap, render };
  }

  window.YutMapEditor = Object.freeze({ mount, decorateCell, eventMessage, loadCustomEvents });
})();
