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
