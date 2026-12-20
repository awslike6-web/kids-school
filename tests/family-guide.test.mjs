import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const FAMILY_DIR = path.join(ROOT, 'kids', 'playground', 'family');
const GUIDE_JS_PATH = path.join(FAMILY_DIR, 'family-guide.js');
const GUIDE_CSS_PATH = path.join(FAMILY_DIR, 'family-guide.css');

const GAME_IDS = ['chess', 'janggi', 'baduk', 'yut', 'omok', 'yacht', 'bingo'];
const HTML_LIMITS = {
  yacht: 150,
  bingo: 150,
  omok: 150,
  yut: 150,
  baduk: 130,
  janggi: 140,
  chess: 135
};

function createFakeDom() {
  const byId = new Map();
  const docListeners = new Map();

  function makeClassList(node) {
    const set = new Set();
    return {
      add: (...names) => names.forEach(n => set.add(n)),
      remove: (...names) => names.forEach(n => set.delete(n)),
      toggle: (name, force) => {
        const next = force === undefined ? !set.has(name) : Boolean(force);
        if (next) set.add(name); else set.delete(name);
        return next;
      },
      contains: name => set.has(name)
    };
  }

  function makeElement(tagName) {
    const attrs = new Map();
    const listeners = new Map();
    const el = {
      tagName: tagName.toUpperCase(),
      children: [],
      parentNode: null,
      hidden: false,
      textContent: '',
      className: '',
      type: '',
      focused: false,
      classList: null,
      get id() { return attrs.get('id') || ''; },
      set id(val) {
        const prev = attrs.get('id');
        if (prev && byId.get(prev) === el) byId.delete(prev);
        attrs.set('id', String(val));
        if (val) byId.set(String(val), el);
      },
      get firstChild() { return el.children[0] || null; },
      setAttribute(name, val) {
        attrs.set(name, String(val));
        if (name === 'id') byId.set(String(val), el);
      },
      getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
      appendChild(child) {
        if (child.parentNode) {
          const idx = child.parentNode.children.indexOf(child);
          if (idx >= 0) child.parentNode.children.splice(idx, 1);
        }
        child.parentNode = el;
        el.children.push(child);
        if (child.id) byId.set(child.id, child);
        return child;
      },
      insertBefore(child, ref) {
        const idx = el.children.indexOf(ref);
        child.parentNode = el;
        if (idx >= 0) el.children.splice(idx, 0, child);
        else el.children.push(child);
        if (child.id) byId.set(child.id, child);
        return child;
      },
      removeChild(child) {
        const idx = el.children.indexOf(child);
        if (idx >= 0) el.children.splice(idx, 1);
        child.parentNode = null;
        return child;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      dispatch(type, event = {}) {
        const ev = { target: el, ...event };
        (listeners.get(type) || []).forEach(fn => fn(ev));
      },
      focus() { el.focused = true; },
      click() { el.dispatch('click', { target: el }); }
    };
    el.classList = makeClassList(el);
    return el;
  }

  const body = makeElement('body');
  const header = makeElement('header');
  header.className = 'page-header';
  const soundToggle = makeElement('button');
  soundToggle.id = 'soundToggle';
  header.appendChild(soundToggle);
  body.appendChild(header);

  const rulesDetails = makeElement('details');
  rulesDetails.className = 'rules';
  body.appendChild(rulesDetails);

  const document = {
    body,
    readyState: 'complete',
    currentScript: null,
    createElement: makeElement,
    getElementById: id => byId.get(id) || null,
    querySelector(sel) {
      if (sel === '.page-header') return header;
      if (sel === '#setupView details.rules') return rulesDetails;
      return null;
    },
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    dispatchKey(key) {
      (docListeners.get('keydown') || []).forEach(fn => fn({ key }));
    }
  };

  return { document, header, soundToggle, rulesDetails };
}

test('GUIDES contains all 7 family games with required fields', () => {
  const guide = require(GUIDE_JS_PATH);
  assert.ok(guide && guide.GUIDES);
  for (const id of GAME_IDS) {
    const entry = guide.GUIDES[id];
    assert.ok(entry, `missing guide for ${id}`);
    assert.equal(typeof entry.title, 'string');
    assert.ok(entry.title.length > 0);
    assert.equal(typeof entry.goal, 'string');
    assert.ok(entry.goal.length > 0);
    assert.ok(Array.isArray(entry.steps) && entry.steps.length === 3, `${id} steps must have 3 items`);
    assert.ok(Array.isArray(entry.cards) && entry.cards.length >= 3, `${id} cards missing`);
    assert.equal(typeof entry.voiceText, 'string');
    assert.ok(entry.voiceText.length > 10, `${id} voiceText too short`);
  }
});

test('chess, janggi, yut, and baduk card contents match spec', () => {
  const { GUIDES } = require(GUIDE_JS_PATH);

  const chessNames = GUIDES.chess.cards.map(c => c.name);
  for (const label of ['킹', '퀸', '룩', '비숍', '나이트', '폰', '캐슬링', '앙파상']) {
    assert.ok(chessNames.some(n => n.includes(label)), `chess missing ${label}`);
  }

  const janggiNames = GUIDES.janggi.cards.map(c => c.name);
  for (const label of ['궁', '차', '포', '마', '상', '사', '졸·병', '빅장']) {
    assert.ok(janggiNames.some(n => n.includes(label)), `janggi missing ${label}`);
  }

  const yutNames = GUIDES.yut.cards.map(c => c.name);
  for (const label of ['도', '개', '걸', '윷', '모', '빽도', '업기·잡기', '커스텀 이벤트']) {
    assert.ok(yutNames.some(n => n.includes(label)), `yut missing ${label}`);
  }

  const badukDiagrams = GUIDES.baduk.cards.filter(c => c.diagram);
  assert.equal(badukDiagrams.length, 3);
  for (const card of badukDiagrams) {
    assert.match(card.diagram, /^[bwx.]{9}$/);
  }
});

test('mount(chess) injects header button, opens modal, speaks and stops TTS', () => {
  const dom = createFakeDom();
  const ttsCalls = [];
  let stopCount = 0;

  const sandbox = {
    window: null,
    document: dom.document,
    console,
    speakFairyTTS(text, onEnd, opts) {
      ttsCalls.push({ text, onEnd, opts });
    },
    stopFairyTTS() {
      stopCount += 1;
    }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const code = fs.readFileSync(GUIDE_JS_PATH, 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'family-guide.js' });

  const fg = sandbox.window.FamilyGuide;
  assert.ok(fg);
  assert.equal(fg.mount('chess'), true);

  const btn = dom.document.getElementById('familyGuideBtn');
  assert.ok(btn, '#familyGuideBtn should be inserted');
  assert.equal(dom.header.children[0], btn, '#familyGuideBtn should appear before #soundToggle');
  assert.equal(dom.header.children[1], dom.soundToggle);

  const rulesBtn = dom.document.getElementById('familyGuideRulesBtn');
  assert.ok(rulesBtn, 'rules helper button should be appended to details.rules');

  const overlay = dom.document.getElementById('familyGuideOverlay');
  assert.ok(overlay);
  assert.equal(overlay.hidden, true);

  btn.click();
  assert.equal(overlay.hidden, false);

  const speakBtn = dom.document.getElementById('familyGuideSpeakBtn');
  assert.ok(speakBtn);
  speakBtn.click();
  assert.equal(ttsCalls.length, 1);
  assert.equal(ttsCalls[0].text, fg.GUIDES.chess.voiceText);
  assert.deepEqual({ ...ttsCalls[0].opts }, { skipPreset: true });

  const closeBtn = dom.document.getElementById('familyGuideCloseBtn');
  closeBtn.click();
  assert.equal(overlay.hidden, true);
  assert.equal(stopCount, 1);
});

test('all 7 HTML files link family-guide.css and family-guide.js within line limits', () => {
  for (const id of GAME_IDS) {
    const htmlPath = path.join(FAMILY_DIR, `${id}.html`);
    const text = fs.readFileSync(htmlPath, 'utf8');
    const lines = text.trimEnd().split(/\r?\n/).length;
    assert.ok(lines <= HTML_LIMITS[id], `${id}.html has ${lines} lines > ${HTML_LIMITS[id]}`);
    assert.match(text, /<link\s+rel="stylesheet"\s+href="family-guide\.css(?:\?v=[0-9a-f]+)?">/);
    assert.match(text, new RegExp(`<script\\s+src="family-guide\\.js(?:\\?v=[0-9a-f]+)?"\\s+data-game="${id}"><\\/script>`));
  }
});

test('family-guide.js and family-guide.css forbid innerHTML, speechSynthesis, and Math.random', () => {
  const js = fs.readFileSync(GUIDE_JS_PATH, 'utf8');
  const css = fs.readFileSync(GUIDE_CSS_PATH, 'utf8');
  const forbidden = ['innerHTML', 'speechSynthesis', 'Math.random'];
  for (const token of forbidden) {
    assert.equal(js.includes(token), false, `family-guide.js must not contain ${token}`);
    assert.equal(css.includes(token), false, `family-guide.css must not contain ${token}`);
  }
  assert.ok(js.trimEnd().split(/\r?\n/).length <= 450, 'family-guide.js must be <= 450 lines');
  assert.ok(css.trimEnd().split(/\r?\n/).length <= 200, 'family-guide.css must be <= 200 lines');
});

test('Escape key closes an open guide dialog and stops TTS', () => {
  const dom = createFakeDom();
  let stopCount = 0;

  const sandbox = {
    window: null,
    document: dom.document,
    console,
    stopFairyTTS() { stopCount += 1; }
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;

  const code = fs.readFileSync(GUIDE_JS_PATH, 'utf8');
  vm.runInNewContext(code, sandbox, { filename: 'family-guide.js' });

  sandbox.window.FamilyGuide.mount('baduk');
  sandbox.window.FamilyGuide.open('baduk');

  const overlay = dom.document.getElementById('familyGuideOverlay');
  assert.equal(overlay.hidden, false);

  dom.document.dispatchKey('Escape');
  assert.equal(overlay.hidden, true);
  assert.equal(stopCount, 1);
});
