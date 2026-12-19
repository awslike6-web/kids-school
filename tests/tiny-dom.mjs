// 탐험관 화면 시험용 가짜 화면과 저장소 (math-explorer-progress, math-hint-steps)
// 아주 작은 화면: 만들고 붙이고 누르는 것만
export class El {
  constructor(tag) { this.tag = tag; this.children = []; this.style = { setProperty() {} }; this.on = {}; this.hidden = false; this.disabled = false; this._t = ''; this.cls = new Set(); this.parent = null; }
  set className(v) { this.cls = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this.cls].join(' '); }
  get classList() { return { add: c => this.cls.add(c), remove: c => this.cls.delete(c), contains: c => this.cls.has(c), toggle: (c, on) => (on ? this.cls.add(c) : this.cls.delete(c)) }; }
  set textContent(v) { this._t = String(v); this.children = []; }
  get textContent() { return this._t + this.children.map(c => c.textContent).join(''); }
  setAttribute(k, v) { if (k === 'class') this.className = v; else (this.attrs ||= {})[k] = String(v); } // 적힌 자리는 attrs로 본다
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  replaceChildren(...nodes) { this.children.forEach(c => { c.parent = null; }); this.children = []; this._t = ''; nodes.forEach(n => this.appendChild(n)); }
  addEventListener(t, f) { this.on[t] = f; }
  all(test, out = []) { for (const c of this.children) { if (test(c)) out.push(c); c.all(test, out); } return out; }
  querySelector(sel) { return this.all(c => c.cls.has(sel.slice(1)))[0] || null; }
  get isConnected() { return Boolean(this.root || (this.parent && this.parent.isConnected)); }
  scrollIntoView() {}
  click() { if (!this.disabled) this.on.click(); }
}

export function store(init = {}) {
  const map = new Map(Object.entries({ currentUser: 'son', currentUserName: '민수', ...init }).filter(([, v]) => v !== null));
  return { map, getItem: k => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k) };
}
