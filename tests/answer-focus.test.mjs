// ⌨️ 답 칸 커서 유지 부품(kids/core/answer-focus.js) 회귀 시험 + 새 화면이 속성을 빠뜨리지 않게 하는 지킴이
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

/** 답 칸 하나짜리 화면을 흉내 낸 작은 문서 */
function room({ mouse = false } = {}) {
  const listeners = {}, timers = new Map();
  let seq = 0, observer = null, now = 100000;
  const doc = { activeElement: null, inputs: [], overlay: null, retryClicks: 0 };
  const make = (attr) => {
    const el = {
      tagName: 'INPUT', type: 'text', value: '', style: {}, isConnected: true, shown: true, attr,
      matches(sel) { return attr !== null && !(sel.includes(':not') && attr === 'manual'); },
      getClientRects() { return this.shown ? [1] : []; },
      getBoundingClientRect: () => ({ top: 10 }),
      setAttribute() {},
      focus(opts) { this.focusOpts = opts; doc.activeElement = this; (listeners.focusin || []).forEach((f) => f({ target: this })); },
      blur() { if (doc.activeElement === this) doc.activeElement = null; },
    };
    return el;
  };
  const document = {
    get activeElement() { return doc.activeElement; },
    documentElement: {},
    body: { appendChild(el) { el.isConnected = true; } },
    createElement: () => make(null),
    querySelectorAll: () => doc.inputs.filter((el) => el.isConnected && el.attr !== 'manual'),
    getElementById: (id) => (id === 'quizWrongChoiceOverlay' ? doc.overlay
      : id === 'quizWrongChoiceRetryBtn' ? { click() { doc.retryClicks++; doc.overlay.style.display = 'none'; } } : null),
    addEventListener: (name, fn) => { (listeners[name] ||= []).push(fn); },
  };
  const window = { matchMedia: () => ({ matches: mouse }) };
  vm.runInContext(read('kids/core/answer-focus.js'), vm.createContext({
    window, document, Array, Math, Date: { now: () => now },
    MutationObserver: class { constructor(fn) { observer = fn; } observe() {} },
    setTimeout: (fn) => { timers.set(++seq, fn); return seq; },
    clearTimeout: (id) => timers.delete(id),
  }));
  return {
    doc, api: window.AnswerFocus,
    wait: (ms) => { now += ms; },
    /** 문제를 새로 그린다: 옛 칸은 사라지고 새 칸이 생긴다 (attr가 null이면 답 칸 없는 화면) */
    render(attr = '', { keepOld = false } = {}) {
      if (!keepOld) { doc.inputs.forEach((el) => { el.isConnected = false; el.blur(); }); doc.inputs = []; }
      if (attr !== null) doc.inputs.push(make(attr));
      observer();
      return doc.inputs.at(-1);
    },
    runTimers() { const fns = [...timers.values()]; timers.clear(); fns.forEach((f) => f()); },
    enter(target, repeat = false) {
      const ev = { key: 'Enter', repeat, target, stopped: false, preventDefault() {}, stopImmediatePropagation() { this.stopped = true; } };
      listeners.keydown.forEach((f) => f(ev));
      return ev.stopped;
    },
    other: () => make(null),
  };
}

test('PC는 첫 문제부터, 폰은 아이가 칸을 누른 뒤부터 새 답 칸에 커서가 들어간다', () => {
  const pc = room({ mouse: true });
  const a = pc.render();
  assert.equal(pc.doc.activeElement, a);
  assert.equal(a.focusOpts.preventScroll, true);
  const b = pc.render();
  assert.equal(pc.doc.activeElement, b);

  const phone = room();
  const first = phone.render();
  assert.equal(phone.doc.activeElement, null, '폰 첫 문제는 자판을 띄우지 않는다');
  first.focus();
  const second = phone.render();
  assert.equal(phone.doc.activeElement, second);
});

test('정답 뒤에는 보이지 않는 칸이 커서를 맡았다가 다음 답 칸에 넘긴다', () => {
  const r = room();
  r.render().focus();
  r.api.hold();
  const holder = r.doc.activeElement;
  assert.notEqual(holder, r.doc.inputs[0]);
  assert.ok(holder, '커서가 비는 순간이 없어야 폰 자판이 남는다');
  const next = r.render();
  assert.equal(r.doc.activeElement, next);
});

test('답 칸 없는 화면이 이어지면 커서를 놓고, 폰에서는 다시 누를 때까지 자판을 띄우지 않는다', () => {
  const r = room();
  r.render().focus();
  r.api.hold();
  r.render(null);
  assert.ok(r.doc.activeElement, '화면이 바뀌는 짧은 틈에는 그대로 맡아 둔다');
  r.runTimers();
  assert.equal(r.doc.activeElement, null);
  r.render();
  assert.equal(r.doc.activeElement, null);
});

test('옛 답 칸이 지워지지 않고 숨겨지기만 해도 새 답 칸으로 옮겨 간다', () => {
  const r = room({ mouse: true });
  const old = r.render();
  old.shown = false;
  const next = r.render('', { keepOld: true });
  assert.equal(old.isConnected, true);
  assert.equal(r.doc.activeElement, next);
});

test('타자로 풀지 않던 아이에게는 hold가 아무 일도 하지 않는다', () => {
  const r = room();
  r.render();
  r.api.hold();
  assert.equal(r.doc.activeElement, null);
});

test('다른 칸(설정·요정 대화)에 쓰는 중이면 커서를 빼앗지 않는다', () => {
  const r = room({ mouse: true });
  r.render();
  const chat = r.other();
  chat.focus();
  r.render();
  assert.equal(r.doc.activeElement, chat);
});

test('계속 쓰는 칸(manual)은 저절로 잡지 않고 to()로만 잡는다', () => {
  const r = room({ mouse: true });
  const input = r.render('manual');
  assert.equal(r.doc.activeElement, null);
  r.api.to(input);
  assert.equal(r.doc.activeElement, input);
});

test('앞 문제의 엔터가 새 빈 칸에서 채점되지 않는다', () => {
  const r = room({ mouse: true });
  const input = r.render();
  assert.equal(r.enter(input), true, '커서를 막 넣은 빈 칸');
  input.value = '사과';
  assert.equal(r.enter(input), false, '답을 썼으면 바로 채점');
  assert.equal(r.enter(input, true), true, '꾹 누른 엔터');
  input.value = '';
  r.wait(1000);
  assert.equal(r.enter(input), false, '시간이 지난 빈 엔터는 화면이 정한 대로');
});

test('오답 창이 떠 있으면 엔터는 [다시 풀기]가 되고 다시 채점되지 않는다', () => {
  const r = room({ mouse: true });
  const input = r.render();
  input.value = '틀린 답';
  r.doc.overlay = { style: { display: 'flex' } };
  assert.equal(r.enter(input), true);
  assert.equal(r.doc.retryClicks, 1);
  assert.equal(r.enter(input), false, '창이 닫히면 다시 채점');
});

test('과목방 공통 코어가 부품을 싣는다', () => {
  assert.match(read('kids/core/core.js'), /"answer-focus\.js\?v=[0-9a-f]{8}"/);
});

// 엔터로 채점하는 글자 칸은 data-answer-input이 있거나, 아래 목록에 사유와 함께 있어야 한다.
const ALLOW = {
  'kids/common_space/gallery.html': '댓글 쓰기 (문제 풀이 아님)',
  'kids/core/fairy-chatbot.js': '요정 대화창 (칸을 새로 그리지 않음)',
  'kids/js/admin_image_changer-core.js': '부모 관리 화면',
  'kids/subjects/english/english_voca.html': '답 칸 하나를 계속 쓰고 loadQuestion이 직접 커서를 넣음',
  'kids/subjects/haru/haru.html': '생활 기록 (문제 풀이 아님)',
  'kids/subjects/haru/js/haru-special-days.js': '생활 기록 (문제 풀이 아님)',
};

test('엔터로 답하는 칸에는 data-answer-input이 있다', () => {
  const missing = [];
  const walk = (dir) => {
    for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, d.name);
      if (d.isDirectory()) { if (!['vendor', 'node_modules', 'data'].includes(d.name)) walk(full); continue; }
      if (!/\.(js|html)$/.test(d.name)) continue;
      const rel = path.relative(ROOT, full).split(path.sep).join('/');
      if (ALLOW[rel]) continue;
      for (const tag of fs.readFileSync(full, 'utf8').match(/<input\b[^\n]*/g) || []) {
        if (/onkey(?:press|down|up)="[^"]*Enter/.test(tag) && !/data-answer-input/.test(tag)) missing.push(`${rel}: ${tag.slice(0, 80)}`);
      }
    }
  };
  walk(path.join(ROOT, 'kids'));
  assert.deepEqual(missing, []);
});

test('지도 탐방: 두 번 제출해도 한 번만 넘어가고, 기다리는 사이 건너뛰면 또 넘기지 않는다', async () => {
  const play = async (during) => {
    const input = { value: '바다가 참 넓다', dataset: {}, offsetParent: {}, focus() {} };
    const msg = { textContent: '', className: '' };
    const count = { rewards: 0, skips: 0 };
    const win = {
      activeQuizIdx: 0,
      rewardQuizCorrect: async () => { count.rewards++; },
      skipToNextQuiz: () => { count.skips++; },
    };
    const box = { window: win, setTimeout: (fn) => setTimeout(fn, 5), console, Promise,
      document: { getElementById: (id) => ({ mapJourneyInput: input, mapJourneyMsg: msg }[id] || null) } };
    vm.runInNewContext(read('kids/js/society_map.js'), box);
    const waits = [win.submitMapJourney(), win.submitMapJourney()];
    during(input);
    await Promise.all(waits);
    assert.match(msg.textContent, /기록 완료/);
    return count;
  };
  assert.deepEqual(await play(() => {}), { rewards: 1, skips: 1 });
  assert.deepEqual(await play((input) => { input.offsetParent = null; }), { rewards: 1, skips: 0 });
});

test('답을 치는 화면은 alert 창을 쓰지 않는다 (폰 자판이 내려감)', () => {
  for (const rel of ['kids/js/science_voca.js', 'kids/js/society_map.js']) assert.doesNotMatch(read(rel), /\balert\(/, rel);
});
