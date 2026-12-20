// 🎨 미술 스튜디오 색 — 전역 window.ArtColor (명세: docs/art_studio_spec.md §6)
// HSV 변환, 팔레트 4종, 명암 추천, 최근 색, 그리고 색 고르는 판(팔레트·HSV 네모)을 그린다.
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtColor = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';

  const RECENT_MAX = 8;
  const PALETTES = Object.freeze([
    { id: 'basic', title: '기본', colors: ['#222222', '#7f8c8d', '#ffffff', '#8d5524', '#e53935', '#ff7043', '#ffb300', '#fdd835', '#7cb342', '#2e7d32', '#26a69a', '#4fc3f7', '#1e88e5', '#3949ab', '#8e24aa', '#ec407a'] },
    { id: 'pastel', title: '파스텔', colors: ['#fff5f7', '#ffd6e0', '#ffb3c6', '#f8c8dc', '#ffd8be', '#ffe5b4', '#fff3b0', '#e2f0cb', '#c7ecd5', '#b5ead7', '#c1f0f6', '#bde0fe', '#a2d2ff', '#c7ceea', '#cdb4db', '#e4c1f9'] },
    { id: 'neon', title: '네온', colors: ['#0d0a1a', '#1b1464', '#3a0ca3', '#7209b7', '#b5179e', '#f72585', '#ff007f', '#ff3131', '#ff5f1f', '#ffea00', '#ccff00', '#39ff14', '#00ff9f', '#00f2fe', '#00b4ff', '#4361ee'] },
    { id: 'nature', title: '피부·자연', colors: ['#ffe8d6', '#ffdbac', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#5c3a21', '#3b2417', '#dad7cd', '#a3b18a', '#588157', '#344e41', '#8ecae6', '#457b9d', '#b08968', '#7f5539'] }
  ]);

  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  function hexToRgb(hex) {
    const n = parseInt(String(hex).replace('#', ''), 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  const rgbToHex = ({ r, g, b }) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');

  // h 0~360, s·v 0~1
  function rgbToHsv({ r, g, b }) {
    const R = r / 255, G = g / 255, B = b / 255, max = Math.max(R, G, B), d = max - Math.min(R, G, B);
    let h = 0;
    if (d > 0) {
      if (max === R) h = ((G - B) / d + 6) % 6;
      else if (max === G) h = (B - R) / d + 2;
      else h = (R - G) / d + 4;
    }
    return { h: h * 60, s: max === 0 ? 0 : d / max, v: max };
  }
  function hsvToRgb({ h, s, v }) {
    const f = n => {
      const k = (n + h / 60) % 6;
      return Math.round(255 * (v - v * s * Math.max(0, Math.min(k, 4 - k, 1))));
    };
    return { r: f(5), g: f(3), b: f(1) };
  }

  // 명암 추천: [밝은 톤, 기본, 어두운 톤]. 회색은 밝기만 바꾼다.
  function tones(hex) {
    const { h, s, v } = rgbToHsv(hexToRgb(hex));
    const light = { h, s: s * 0.55, v: clamp(v + (1 - v) * 0.6 + 0.04, 0, 1) };
    const dark = { h, s: s === 0 ? 0 : clamp(s * 1.1 + 0.06, 0, 1), v: v * 0.62 };
    return [rgbToHex(hsvToRgb(light)), rgbToHex(hexToRgb(hex)), rgbToHex(hsvToRgb(dark))];
  }

  const addRecent = (list, hex) => [hex, ...list.filter(item => item !== hex)].slice(0, RECENT_MAX);

  /** 색 상태와 판. child마다 최근 색·고른 팔레트를 따로 기억한다. */
  function create({ child, onChange = () => {} }) {
    const doc = root.document, store = root.localStorage;
    const RECENT_KEY = `art_recent_colors_${child}`, PALETTE_KEY = `art_palette_${child}`;
    const read = (key, fallback) => { try { return JSON.parse(store.getItem(key)) ?? fallback; } catch { return fallback; } };
    const write = (key, value) => { try { store.setItem(key, JSON.stringify(value)); } catch { /* 저장 못 해도 계속 */ } };

    let hex = '#e53935', hsv = rgbToHsv(hexToRgb(hex));
    let recent = read(RECENT_KEY, []);
    if (!Array.isArray(recent)) recent = [];
    recent = recent.filter(item => /^#[0-9a-f]{6}$/.test(item)).slice(0, RECENT_MAX);
    let paletteId = PALETTES.some(p => p.id === read(PALETTE_KEY, '')) ? read(PALETTE_KEY, '') : 'basic';
    const views = [];
    const refresh = () => views.forEach(view => view());

    function set(next, { keepHue = false } = {}) {
      hex = next.toLowerCase();
      if (!keepHue) {
        const value = rgbToHsv(hexToRgb(hex)), gray = value.s === 0 || value.v === 0;
        hsv = { ...value, h: gray ? hsv.h : value.h }; // 회색은 색상이 없으므로 막대를 그대로 둔다
      }
      refresh(); onChange(hex);
    }
    // 실제로 그린 색만 최근 색에 남긴다
    function use() {
      if (recent[0] === hex) return;
      recent = addRecent(recent, hex);
      write(RECENT_KEY, recent);
      refresh();
    }
    function chip(color, label) {
      const button = doc.createElement('button');
      button.type = 'button';
      button.className = 'art-chip';
      button.style.setProperty('--chip', color);
      button.setAttribute('aria-label', label || `색 ${color}`);
      button.dataset.color = color;
      button.addEventListener('click', () => set(color));
      return button;
    }
    const markChips = box => box.querySelectorAll('.art-chip').forEach(node => {
      node.setAttribute('aria-pressed', String(node.dataset.color === hex));
    });
    function row(className, label) {
      const box = doc.createElement('div');
      box.className = className;
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', label);
      return box;
    }

    // 팔레트 탭 + 16색
    function mountPalette(mount) {
      const tabs = row('art-palette-tabs', '팔레트 고르기'), chips = row('art-palette-chips', '팔레트 색');
      for (const palette of PALETTES) {
        const tab = doc.createElement('button');
        tab.type = 'button'; tab.className = 'art-palette-tab'; tab.textContent = palette.title;
        tab.dataset.palette = palette.id;
        tab.addEventListener('click', () => { paletteId = palette.id; write(PALETTE_KEY, paletteId); refresh(); });
        tabs.append(tab);
      }
      mount.append(tabs, chips);
      let shown = null;
      views.push(() => {
        if (shown !== paletteId) {
          shown = paletteId;
          chips.replaceChildren(...PALETTES.find(p => p.id === paletteId).colors.map(color => chip(color)));
          chips.scrollLeft = 0;
        }
        tabs.querySelectorAll('button').forEach(tab => tab.setAttribute('aria-pressed', String(tab.dataset.palette === paletteId)));
        markChips(chips);
      });
      refresh();
    }

    // HSV 네모 + 색상 막대 + 명암 3칸 + 최근 8칸
    function mountPicker(mount) {
      const square = doc.createElement('div'), knob = doc.createElement('span');
      square.className = 'art-sv'; square.tabIndex = 0;
      square.setAttribute('role', 'application'); square.setAttribute('aria-label', '진하기와 밝기 고르기. 화살표 키로 움직여요');
      knob.className = 'art-sv-knob';
      square.append(knob);
      const hue = doc.createElement('input');
      hue.type = 'range'; hue.min = '0'; hue.max = '359'; hue.className = 'art-hue'; hue.setAttribute('aria-label', '색상');
      const toneRow = row('art-tones', '명암 추천 색'), recentRow = row('art-recent', '최근 쓴 색');
      const caption = text => { const p = doc.createElement('p'); p.className = 'art-caption'; p.textContent = text; return p; };
      mount.append(square, hue, caption('명암 추천'), toneRow, caption('최근 쓴 색'), recentRow);

      const choose = (s, v) => {
        hsv = { h: hsv.h, s: clamp(s, 0, 1), v: clamp(v, 0, 1) };
        set(rgbToHex(hsvToRgb(hsv)), { keepHue: true });
      };
      const pick = event => {
        const box = square.getBoundingClientRect();
        choose((event.clientX - box.left) / box.width, 1 - (event.clientY - box.top) / box.height);
      };
      square.addEventListener('pointerdown', event => { event.preventDefault(); square.focus(); square.setPointerCapture(event.pointerId); pick(event); });
      square.addEventListener('pointermove', event => { if (square.hasPointerCapture(event.pointerId)) pick(event); });
      square.addEventListener('contextmenu', event => event.preventDefault());
      square.addEventListener('keydown', event => {
        const step = { ArrowLeft: [-0.04, 0], ArrowRight: [0.04, 0], ArrowUp: [0, 0.04], ArrowDown: [0, -0.04] }[event.key];
        if (!step) return;
        event.preventDefault(); event.stopPropagation();
        choose(hsv.s + step[0], hsv.v + step[1]);
      });
      hue.addEventListener('input', () => {
        hsv = { ...hsv, h: Number(hue.value) };
        set(rgbToHex(hsvToRgb(hsv)), { keepHue: true });
      });
      views.push(() => {
        square.style.setProperty('--hue', String(Math.round(hsv.h)));
        knob.style.left = `${hsv.s * 100}%`; knob.style.top = `${(1 - hsv.v) * 100}%`;
        knob.style.background = hex;
        if (doc.activeElement !== hue) hue.value = String(Math.round(hsv.h) % 360);
        const names = ['밝은 톤', '지금 색', '어두운 톤'];
        toneRow.replaceChildren(...tones(hex).map((color, i) => chip(color, `${names[i]} ${color}`)));
        recentRow.replaceChildren(...recent.map(color => chip(color, `최근 색 ${color}`)));
        markChips(recentRow);
      });
      refresh();
    }

    return { set, use, mountPalette, mountPicker, get hex() { return hex; }, get rgb() { return hexToRgb(hex); }, get recent() { return recent.slice(); } };
  }

  return { PALETTES, RECENT_MAX, hexToRgb, rgbToHex, rgbToHsv, hsvToRgb, tones, addRecent, create };
});
