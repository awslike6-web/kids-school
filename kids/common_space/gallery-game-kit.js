/** 작품 놀이 공통 틀: 전체 화면 창·글쇠·초점, 그림 불러오기, 문제·카드 고르기 계산 (docs/gallery_games_spec.md §2) */
(() => {
    'use strict';
    let active = null;

    /* ── 순수 계산 ── */
    // rows×cols로 나눈 칸별 무늬 정도에서 무늬가 많은 칸 절반 중 하나를 고른다. 가장자리는 배경이기 쉬워 안쪽만 본다.
    function pickSpot(deviations, grid, roll) {
        const inner = deviations.map((value, i) => ({ value, col: i % grid.cols, row: Math.floor(i / grid.cols) }))
            .filter(c => c.col > 0 && c.row > 0 && c.col < grid.cols - 1 && c.row < grid.rows - 1).sort((a, b) => b.value - a.value);
        const best = inner.slice(0, Math.ceil(inner.length / 2));
        const c = best[Math.min(best.length - 1, Math.floor(roll * best.length))];
        return c ? { x: (c.col + .5) / grid.cols, y: (c.row + .5) / grid.rows } : { x: .5, y: .5 };
    }
    // 가운데(spot, 0~1)에서 짧은 변의 fraction만큼 잘라 낼 정사각형. 그림 밖으로 나가지 않는다. fraction이 0이면 그림 전체
    function cropRect(spot, width, height, fraction) {
        if (!fraction) {
            const side = Math.max(width, height);
            return { x: (width - side) / 2, y: (height - side) / 2, side };
        }
        const side = Math.min(width, height) * Math.min(1, fraction);
        const clamp = (v, max) => Math.min(max, Math.max(0, v));
        return { x: clamp(spot.x * width - side / 2, width - side), y: clamp(spot.y * height - side / 2, height - side), side };
    }
    const shuffle = (list, random = Math.random) => {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
        return out;
    };
    // 문제마다 정답 하나와 다른 작품들. 같은 분야를 먼저 섞으면(alike) 더 헷갈린다
    function makeRounds(items, count, choices, alike, random = Math.random) {
        if (items.length < choices) return [];
        return shuffle(items, random).slice(0, count).map(answer => {
            const others = shuffle(items.filter(i => i.id !== answer.id), random);
            if (alike) others.sort((a, b) => (b.category === answer.category) - (a.category === answer.category));
            return { answer, choices: shuffle([answer, ...others.slice(0, choices - 1)], random) };
        });
    }
    // 카드 n장이 가장 크게 놓이는 칸 나누기 (카드는 정사각형, 크기가 같으면 옆으로 넓게)
    function bestGrid(n, width, height, gap) {
        let best = { cols: 1, rows: n, size: 0 };
        for (let cols = 1; cols <= n; cols++) {
            const rows = Math.ceil(n / cols);
            const size = Math.floor(Math.min((width - gap * (cols - 1)) / cols, (height - gap * (rows - 1)) / rows));
            if (size >= best.size) best = { cols, rows, size };
        }
        return best;
    }

    /* ── 그림 ── */
    function loadImage(url, cors) {
        const load = withCors => new Promise((resolve, reject) => {
            const img = new Image();
            if (withCors) img.crossOrigin = 'anonymous';
            img.onload = () => (img.naturalWidth ? resolve(img) : reject(new Error('image')));
            img.onerror = () => reject(new Error('image')); img.src = url;
        });
        return cors ? load(true).catch(() => load(false)) : load(false);
    }

    /* ── 화면 틀 ── */
    const css = `
        .ggk{position:fixed;inset:0;height:100dvh;z-index:10000;background:#1a1033;color:#fff;--ring:#00ff9d;--soft:#ffffff1c;
          display:flex;flex-direction:column;font-family:'Jua',sans-serif;user-select:none;-webkit-user-select:none;
          padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
        .ggk *{box-sizing:border-box}.ggk [hidden]{display:none!important}
        .ggk.light{background:#fff1f5;color:#432c39;--ring:#ff5c8a;--soft:#ffffffc0}
        .ggk button{font:inherit;color:inherit;background:var(--soft);border:1px solid currentColor;border-radius:16px;min-height:44px;
          min-width:44px;padding:6px 14px;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent}
        .ggk button:focus-visible{outline:3px solid var(--ring);outline-offset:2px}
        .ggk-head{display:flex;align-items:center;gap:8px;padding:8px;flex:none}
        .ggk-title{margin:0;font-size:1.1rem;font-weight:400;flex:1;min-width:0}
        .ggk-progress{white-space:nowrap;font-size:1.1rem}
        /* 늘 한 줄: 글이 길어져도 카드 자리가 바뀌지 않게 */
        .ggk-message{margin:0;padding:0 8px;height:28px;line-height:28px;text-align:center;flex:none;font-size:1.05rem;
          white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        .ggk-body{position:relative;flex:1;min-height:0;display:flex;flex-direction:column}
        .ggk-panel{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:14px;padding:16px;text-align:center}
        .ggk-panel>:first-child{margin-top:auto}.ggk-panel>:last-child{margin-bottom:auto}
        .ggk-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
        .ggk-big button{min-width:104px;min-height:64px;font-size:1.15rem}
        .ggk button.ggk-best{border:3px solid var(--ring)}
    `;
    function node(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    function addStyle(id, text) {
        if (document.getElementById(id)) return;
        const style = node('style'); style.id = id; style.textContent = text; document.head.append(style);
    }
    function button(s, text, fn, className) {
        const el = node('button', className, text); el.type = 'button';
        el.addEventListener('click', fn, { signal: s.abort.signal }); return el;
    }
    const alive = s => active === s;

    function close() {
        const s = active;
        if (!s) return;
        active = null;
        s.abort.abort(); s.timers.forEach(clearTimeout); s.overlay.remove(); document.body.style.overflow = s.oldOverflow;
        if (s.previousFocus?.isConnected) s.previousFocus.focus({ preventScroll: true });
    }
    // child: son | daughter | parent. 돌려준 s의 body에 놀이를 그린다
    function open({ title, child }) {
        close(); addStyle('ggk-style', css);
        const s = active = { child, abort: new AbortController(), timers: new Set(), previousFocus: document.activeElement,
            oldOverflow: document.body.style.overflow, onResize: null };
        s.overlay = node('section', `ggk${child === 'daughter' ? ' light' : ''}`);
        s.overlay.setAttribute('role', 'dialog'); s.overlay.setAttribute('aria-modal', 'true'); s.overlay.setAttribute('aria-label', title);
        const head = node('header', 'ggk-head'), closeBtn = button(s, '✕ 닫기', close);
        s.progress = node('span', 'ggk-progress'); head.append(closeBtn, node('h2', 'ggk-title', title), s.progress);
        s.message = node('p', 'ggk-message'); s.message.setAttribute('role', 'status'); s.message.setAttribute('aria-live', 'polite');
        s.body = node('div', 'ggk-body'); s.overlay.append(head, s.message, s.body);
        document.body.append(s.overlay); document.body.style.overflow = 'hidden'; closeBtn.focus();
        s.overlay.addEventListener('keydown', ev => {
            ev.stopPropagation(); // 뒤에 있는 작품 창·전시관으로 넘기지 않는다
            if (ev.key === 'Escape') { ev.preventDefault(); close(); return; }
            if (ev.key !== 'Tab') return;
            const items = [...s.overlay.querySelectorAll('button')].filter(el => !el.disabled && el.getClientRects().length);
            const first = items[0], last = items.at(-1);
            if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
            else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
        }, { signal: s.abort.signal });
        const observer = new ResizeObserver(() => { if (alive(s)) s.onResize?.(); });
        observer.observe(s.body); s.abort.signal.addEventListener('abort', () => observer.disconnect());
        return s;
    }
    function later(s, fn, ms) {
        const id = setTimeout(() => { s.timers.delete(id); if (alive(s)) fn(); }, ms);
        s.timers.add(id); return id;
    }
    const cancel = (s, id) => { clearTimeout(id); s.timers.delete(id); };
    const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    window.GalleryGameKit = Object.freeze({ pickSpot, cropRect, shuffle, makeRounds, bestGrid, loadImage,
        node, addStyle, button, alive, open, close, later, cancel, calm });
})();
