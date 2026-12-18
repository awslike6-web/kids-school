// 탐험관 화면을 가짜 화면(tiny-dom)에 띄우는 시험 도우미 (math-hint-steps, math-retry-kind)
import fs from 'node:fs';
import vm from 'node:vm';
import { El, store } from './tiny-dom.mjs';

export const read = f => fs.readFileSync(new URL('../' + f, import.meta.url), 'utf8');
export const JS = 'kids/subjects/math/js/';

export function page({ log = true, quizItems = [], ladder = true } = {}) {
  const calls = { say: [], encourage: 0, log: [], grant: 0 };
  const nodes = {};
  const track = key => ({ wrong: t => calls.log.push(['wrong', key, String(t)]), hint: () => calls.log.push(['hint', key]), done: () => calls.log.push(['done', key]) });
  const win = {
    localStorage: store(), console, setTimeout, Math,
    speakFairyTTS: t => calls.say.push(t), fairyPraise() {}, fairyReward() {}, fairyEncourage: () => { calls.encourage += 1; },
    grantRewardAndShowUI: async () => { calls.grant += 1; return true; }, MinminRewardGrant: {},
    fetch: async () => ({ ok: true, json: async () => ({ results: quizItems }) }),
    document: {
      readyState: 'complete', head: new El('head'),
      createElement: t => new El(t), createElementNS: (n, t) => new El(t),
      createTextNode: t => { const e = new El('#text'); e._t = t; return e; },
      querySelector: () => null,
      getElementById: id => { if (id === 'mx-ladder-style') return null; if (!nodes[id]) { nodes[id] = new El('div'); nodes[id].root = true; } return nodes[id]; }
    }
  };
  if (log) win.LearningLog = { keyFor: (p, id) => p + ':' + id, question: o => track(o.key), itemTracker: o => track(o.key) };
  win.window = win;
  vm.createContext(win);
  const run = f => vm.runInContext(read(f), win, { filename: f });
  for (const f of ['shell', 'quiz', ...(ladder ? ['ladder'] : [])]) run(`${JS}math_explorer-${f}.js`);
  return { win, calls, nodes, run };
}

export function look(box) {
  const btn = t => box.all(e => e.tag === 'button' && e.textContent.includes(t))[0];
  return {
    box, btn, help: () => btn('도와줘요'),
    hint: () => { const h = box.querySelector('.mx-hint'); return h.hidden ? '' : h.textContent; },
    glow: () => box.all(e => e.cls.has('mx-glow')).map(e => e.textContent)
  };
}

// 시각과 시간 화면: 그림은 가짜, 문제 만들기와 화면 코드는 진짜
export function clockPage(opt) {
  const pg = page(opt);
  const clocks = [];
  const made = () => ({ el: new El('div') });
  pg.win.ClockDraw = { clock: o => { const p = { h: o.h, m: o.m }; const c = { el: new El('div'), get: () => p, set: (h, m) => { p.h = h; p.m = m; }, lock() {} }; if (o.draggable) clocks.push(c); return c; }, timeBar: made, dayBar: made, calendar: made };
  pg.run(`${JS}time_clock-core.js`);
  const mount = pg.win.MathExplorer.mount;
  pg.win.MathExplorer.mount = c => { pg.config = c; };
  pg.run(`${JS}time_clock-labs.js`);
  pg.win.MathExplorer.mount = mount;
  return { ...pg, clocks, C: pg.win.TimeClockCore, L: pg.win.TimeClockLabs };
}

// 수학 탐험관 화면 하나를 실제 부품 그대로 띄운다 (그림은 가짜 화면에 그려지기만 한다). 난수는 seed로 고정
const MORE = {
  setAttributeNS() {}, getAttribute: () => null, removeAttribute() {}, remove() {}, removeEventListener() {}, focus() {}, blur() {}, prepend() {},
  setPointerCapture() {}, releasePointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 300, height: 300 }), contains: () => true,
  append(...a) { a.forEach(x => this.appendChild(x)); },
  insertBefore(a, b) { const i = this.children.indexOf(b); this.appendChild(a); if (i >= 0) { this.children.pop(); this.children.splice(i, 0, a); } return a; },
  removeChild(c) { this.children = this.children.filter(x => x !== c); c.parent = null; return c; },
  querySelectorAll(sel) { return this.all(c => c.cls.has(sel.slice(1))); }
};
const GETS = { firstChild() { return this.children[0] || null; }, lastChild() { return this.children.at(-1) || null; }, parentNode() { return this.parent; }, nextSibling() { const c = this.parent ? this.parent.children : []; return c[c.indexOf(this) + 1] || null; }, dataset() { return (this._d = this._d || {}); } };

export const MATH = 'kids/subjects/math/';
const scriptsOf = html => [...read(html).matchAll(/<script src="\.\/js\/([\w-]+)\.js/g)].map(m => m[1]);
export const helpUnits = () => fs.readdirSync(new URL('../' + MATH, import.meta.url)).filter(f => f.endsWith('.html'))
  .filter(f => { const s = scriptsOf(MATH + f); return s.includes('math_explorer-shell') && s.includes('math_explorer-ladder'); }).map(f => f.slice(0, -5));

export function unitPage(unit, { child = 'minsu', seed = 7 } = {}) {
  for (const [k, f] of Object.entries(MORE)) if (!(k in El.prototype)) El.prototype[k] = f;
  for (const [k, get] of Object.entries(GETS)) if (!(k in El.prototype)) Object.defineProperty(El.prototype, k, { get });
  const pg = page(); const { win } = pg;
  let s = seed;
  const math = Object.create(Math, { random: { value: () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; } } });
  Object.assign(win, { Math: math, currentChild: child, setTimeout: () => 0, clearTimeout() {}, requestAnimationFrame: () => 0, cancelAnimationFrame() {}, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) });
  Object.assign(win.document, { body: new El('body'), documentElement: new El('html'), addEventListener() {}, querySelectorAll: () => [], createDocumentFragment: () => new El('f') });
  const mount = win.MathExplorer.mount;
  win.MathExplorer.mount = c => { pg.config = c; };
  for (const f of scriptsOf(`${MATH}${unit}.html`)) if (!/^math_explorer-/.test(f)) pg.run(`${JS}${f}.js`);
  const inline = [...read(`${MATH}${unit}.html`).matchAll(/<script>(\w+)\.mount\(\);?<\/script>/g)][0];
  if (!pg.config && inline) win[inline[1]].mount();
  // 관 하나만 실제 틀로 연다
  const open = i => { const lab = pg.config.labs[i]; let box; mount({ ...pg.config, key: 'x' + i, quiz: null, rememberTab: false, labs: [{ ...lab, render: (b, ctx) => { box = b; lab.render(b, ctx); } }] }); return box; };
  return { ...pg, open, mount };
}
