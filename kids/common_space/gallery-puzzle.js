/** 작품 퍼즐 화면: 조각 수 고르기, 끌기·톡톡 놓기, 완성 후 영상, 이 기기 저장. 계산은 gallery-puzzle-core.js (docs/gallery_puzzle_spec.md) */
(() => {
    'use strict';
    const core = window.GalleryPuzzleCore;
    const KIDS = {
        son: { levels: ['s', 'm', 'l', 'xl'], best: 'm', reach: .5, ghost: false },
        daughter: { levels: ['xs', 's', 'm'], best: 'xs', reach: .65, ghost: true },
        parent: { levels: core.LEVELS, best: 's', reach: .5, ghost: false }
    };
    const PAPER = '#fff8f0', DRAG_START = 10, SLOT_MIN = 56, GAP = 4;
    let active = null;

    const css = `
        .gpz{position:fixed;inset:0;height:100dvh;z-index:10000;background:#1a1033;color:#fff;--ring:#00ff9d;--soft:#ffffff1c;
          display:flex;flex-direction:column;font-family:'Jua',sans-serif;isolation:isolate;user-select:none;-webkit-user-select:none;
          padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)}
        .gpz *{box-sizing:border-box}.gpz [hidden]{display:none!important}
        .gpz.light{background:#fff1f5;color:#432c39;--ring:#ff5c8a;--soft:#ffffffc0}
        .gpz button{font:inherit;color:inherit;background:var(--soft);border:1px solid currentColor;border-radius:16px;min-height:44px;
          min-width:44px;padding:6px 12px;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .gpz button:disabled{opacity:.4;cursor:default}
        .gpz button:focus-visible,.gpz canvas:focus-visible{outline:3px solid var(--ring);outline-offset:2px}
        .gpz button[aria-pressed=true]{background:var(--ring);color:#1a1033}
        .gpz-head{display:flex;align-items:center;gap:8px;padding:8px;flex:none;flex-wrap:wrap}
        .gpz-title{margin:0;font-size:1.05rem;font-weight:400;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .gpz-progress{white-space:nowrap;font-size:1.1rem;margin-left:auto}
        .gpz-message{margin:0;padding:0 12px;min-height:24px;text-align:center;flex:none}
        .gpz-body{position:relative;flex:1;min-height:0}
        .gpz-play{position:absolute;inset:0;display:flex;flex-direction:column}
        .gpz-play.side{flex-direction:row}
        .gpz-stage{position:relative;flex:1;min-width:0;min-height:0;touch-action:none}
        .gpz-stage canvas,.gpz-stage video,.gpz-glow{position:absolute;display:block}
        .gpz-stage canvas{border-radius:6px;box-shadow:0 4px 18px #0006;touch-action:none}
        .gpz-stage video{object-fit:contain;background:#000;border-radius:6px;opacity:0;transition:opacity .4s}
        .gpz-stage video.on{opacity:1}
        .gpz-glow{border:4px solid #ffd43b;background:#ffd43b55;border-radius:8px;pointer-events:none;animation:gpz-blink .5s ease-in-out infinite alternate}
        .gpz-glow.cursor{border-color:var(--ring);background:none;animation:none}
        @keyframes gpz-blink{to{opacity:.25}}
        .gpz-tray{flex:none;display:grid;grid-template:"prev box next" auto "page page page" 20px / 44px 1fr 44px;gap:0 4px;padding:6px 4px;
          align-items:center;touch-action:none;background:var(--soft)}
        .gpz-play.side .gpz-tray{width:148px;grid-template:"box box" 1fr "prev next" 44px "page page" 20px / 1fr 1fr}
        .gpz-tray>[data-to="-1"]{grid-area:prev;padding:0}.gpz-tray>[data-to="1"]{grid-area:next;padding:0}
        .gpz-page{grid-area:page;text-align:center;font-size:.85rem}
        .gpz-box{grid-area:box;display:grid;gap:${GAP}px;justify-content:center;align-content:center;height:100%}
        .gpz .gpz-piece{padding:0;min-width:0;min-height:0;border:2px solid transparent;border-radius:12px;background:none;
          display:grid;place-items:center;touch-action:none}
        .gpz .gpz-piece[aria-pressed=true]{border-color:#ffd43b;background:#ffd43b55}
        .gpz-piece canvas{pointer-events:none}.gpz-piece.away{opacity:.15}
        .gpz-float{position:fixed;left:0;top:0;z-index:2;pointer-events:none;filter:drop-shadow(0 8px 8px #0008)}
        .gpz-panel{position:absolute;inset:0;overflow:auto;display:flex;flex-direction:column;align-items:center;gap:12px;padding:12px;
          background:#1a1033;text-align:center}
        .gpz.light .gpz-panel{background:#fff1f5}
        .gpz-panel>*{flex:none}.gpz-panel img{max-width:min(80%,420px);max-height:34vh;border-radius:12px;object-fit:contain;background:${PAPER}}
        .gpz-levels{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}
        .gpz-levels button{min-width:104px;min-height:64px;font-size:1.15rem}.gpz-levels small{display:block;font-size:.8rem}
        .gpz .gpz-best{border:3px solid var(--ring)}
        .gpz-done{flex:none;display:flex;flex-wrap:wrap;gap:8px;justify-content:center;align-content:center;padding:12px}
        .gpz-play.side .gpz-done{width:170px;flex-direction:column}
        @media(max-width:480px){.gpz-title{order:5;flex-basis:100%;text-align:center}.gpz-word{display:none}}
        @media(prefers-reduced-motion:reduce){.gpz-glow{animation:none;border-width:6px}.gpz-stage video{transition:none}}
    `;

    function node(tag, className, text) {
        const el = document.createElement(tag);
        if (className) el.className = className;
        if (text !== undefined) el.textContent = text;
        return el;
    }
    const listen = (s, el, name, fn) => el.addEventListener(name, fn, { signal: s.abort.signal });
    function button(s, text, fn, className) {
        const el = node('button', className, text); el.type = 'button';
        listen(s, el, 'click', fn); return el;
    }
    // 폰에서는 그림만 보이는 버튼
    function iconButton(s, icon, word, fn) {
        const el = button(s, `${icon} `, fn);
        el.append(node('span', 'gpz-word', word)); el.setAttribute('aria-label', word); return el;
    }

    /* ── 저장 (이 기기만, 아이만) ── */
    const keyOf = child => (child === 'son' || child === 'daughter' ? `gallery_puzzle_v1_${child}` : null);
    function viewerOf(viewer) {
        if (viewer) return KIDS[viewer] ? viewer : 'parent';
        if (['아빠', '엄마'].includes(window.currentUserName)) return 'parent';
        try { return localStorage.getItem('currentUser') === 'daughter' ? 'daughter' : 'son'; } catch (e) { return 'son'; }
    }
    function readSave(child) {
        const key = keyOf(child);
        if (!key) return core.cleanSave(null);
        try { return core.cleanSave(localStorage.getItem(key)); } catch (e) { return core.cleanSave(null); }
    }
    function updateSave(child, change) {
        const key = keyOf(child);
        if (!key) return;
        const save = readSave(child);
        change(save);
        try { localStorage.setItem(key, JSON.stringify(save)); } catch (e) { /* 저장이 안 돼도 놀이는 계속한다 */ }
    }
    const doneLevels = (artId, child) => Object.keys(readSave(child).done[artId] || {});
    const currentOf = child => readSave(child).current;
    const canPlay = item => !!item && !!item.imageUrl && item.category !== '상장/기념';

    /* ── 열고 닫기 ── */
    function close() {
        const s = active;
        if (!s) return;
        active = null;
        cancelDrag(s); s.abort.abort(); s.observer?.disconnect(); clearTimeout(s.glowTimer);
        if (s.video) dropVideo(s);
        s.img = null; s.overlay.remove(); document.body.style.overflow = s.oldOverflow;
        const back = s.previousFocus?.isConnected && s.previousFocus !== document.body && s.previousFocus.getClientRects().length
            ? s.previousFocus : document.getElementById('playZoneDaily');
        back?.focus({ preventScroll: true });
        if (typeof s.onClose === 'function') s.onClose();
    }

    function open(item, { viewer, videoUrl, onNext, onClose, resume } = {}) {
        close();
        if (!canPlay(item)) return;
        if (!document.getElementById('gpz-style')) {
            const style = node('style'); style.id = 'gpz-style'; style.textContent = css; document.head.append(style);
        }
        const who = viewerOf(viewer);
        const s = active = { abort: new AbortController(), item, who, kid: KIDS[who], videoUrl, onNext, onClose, resume,
            img: null, game: null, board: { w: 0, h: 0 }, ghost: KIDS[who].ghost, page: 0, selected: -1, cursor: 0,
            previousFocus: document.activeElement, oldOverflow: document.body.style.overflow };
        s.overlay = node('section', `gpz${who === 'daughter' ? ' light' : ''}`);
        s.overlay.setAttribute('role', 'dialog'); s.overlay.setAttribute('aria-modal', 'true'); s.overlay.setAttribute('aria-label', '작품 퍼즐');
        const head = node('header', 'gpz-head'), closeBtn = button(s, '✕ 닫기', close);
        s.progress = node('span', 'gpz-progress');
        s.ghostBtn = iconButton(s, '👁', '그림 보기', () => { s.ghost = !s.ghost; syncGhost(s); drawBoard(s); });
        s.hintBtn = iconButton(s, '💡', '힌트', () => hint(s));
        head.append(closeBtn, node('h2', 'gpz-title', item.title || '작품 퍼즐'), s.progress, s.ghostBtn, s.hintBtn);
        s.message = node('p', 'gpz-message', '그림을 불러오는 중이에요');
        s.message.setAttribute('role', 'status'); s.message.setAttribute('aria-live', 'polite');
        s.body = node('div', 'gpz-body'); s.play = node('div', 'gpz-play'); s.stage = node('div', 'gpz-stage');
        s.canvas = node('canvas'); s.canvas.tabIndex = -1; s.canvas.setAttribute('role', 'application');
        s.canvas.setAttribute('aria-label', '퍼즐 판. 화살표로 칸을 옮기고 Enter로 놓아요');
        s.stage.append(s.canvas);
        s.tray = node('div', 'gpz-tray'); s.box = node('div', 'gpz-box'); s.pageLabel = node('span', 'gpz-page');
        s.turns = [-1, 1].map(to => {
            const b = button(s, to < 0 ? '◀' : '▶', () => turn(s, to));
            b.dataset.to = to; b.setAttribute('aria-label', to < 0 ? '앞 조각들' : '다음 조각들'); return b;
        });
        s.tray.append(s.turns[0], s.box, s.turns[1], s.pageLabel);
        s.finish = node('div', 'gpz-done'); s.finish.hidden = true;
        s.panel = node('div', 'gpz-panel');
        s.play.append(s.stage, s.tray, s.finish); s.body.append(s.play, s.panel);
        s.overlay.append(head, s.message, s.body);
        document.body.append(s.overlay); document.body.style.overflow = 'hidden'; closeBtn.focus();
        syncGhost(s); showTools(s, false);
        listen(s, s.overlay, 'keydown', ev => onKey(s, ev));
        listen(s, s.canvas, 'pointerdown', ev => tapBoard(s, ev));
        listen(s, window, 'blur', () => cancelDrag(s));
        loadImage(item.imageUrl).then(img => {
            if (active !== s) return;
            s.img = img; s.message.textContent = '';
            s.observer = new ResizeObserver(() => { if (active === s) layout(s); });
            s.observer.observe(s.body); layout(s); showPicker(s);
        }).catch(() => { if (active === s) s.message.textContent = '그림을 불러오지 못했어요'; });
    }

    // 픽셀을 읽을 수 있게 먼저 CORS로 받고, 안 되면 그냥 받는다(그때는 밋밋한 조각을 미리 놓지 않는다)
    function loadImage(url) {
        const load = cors => new Promise((resolve, reject) => {
            const img = new Image();
            if (cors) img.crossOrigin = 'anonymous';
            img.onload = () => (img.naturalWidth ? resolve(img) : reject(new Error('image')));
            img.onerror = () => reject(new Error('image')); img.src = url;
        });
        return load(true).catch(() => load(false));
    }
    function syncGhost(s) { s.ghostBtn.setAttribute('aria-pressed', String(s.ghost)); }
    function showTools(s, on) { s.ghostBtn.hidden = s.hintBtn.hidden = s.progress.hidden = !on; }

    /* ── 조각 수 고르기 ── */
    const fits = (s, level) => core.levelFits(level, s.img.naturalWidth, s.img.naturalHeight, s.room.w, s.room.h);
    function savedGame(s) {
        const c = currentOf(s.who), grid = c && core.gridFor(c.level, s.img.naturalWidth, s.img.naturalHeight);
        return c && c.artId === s.item.id && grid.cols === c.cols && grid.rows === c.rows ? c : null;
    }
    function showPicker(s) {
        const focused = s.panel.contains(document.activeElement);
        s.panel.hidden = false; s.panel.replaceChildren();
        const picture = node('img'); picture.src = s.img.src; picture.alt = '';
        s.panel.append(picture, node('p', '', '몇 조각으로 맞춰 볼까요?'));
        const saved = savedGame(s);
        if (saved) s.panel.append(button(s, `▶ 이어서 맞추기 (${saved.cols * saved.rows}조각)`, () => start(s, saved.level, saved), 'gpz-best'));
        else if (s.resume) s.panel.append(button(s, `▶ 하던 퍼즐 이어서: ${s.resume.title}`, () => s.resume.go()));
        const done = doneLevels(s.item.id, s.who), row = node('div', 'gpz-levels');
        let locked = false;
        for (const level of s.kid.levels) {
            const grid = core.gridFor(level, s.img.naturalWidth, s.img.naturalHeight), ok = fits(s, level);
            const b = button(s, `${done.includes(level) ? '✅ ' : ''}${grid.cols * grid.rows}조각`, () => start(s, level),
                level === s.kid.best ? 'gpz-best' : '');
            if (level === s.kid.best) b.append(node('small', '', '추천'));
            if (!ok) { b.disabled = true; locked = true; b.append(node('small', '', '🔒 큰 화면에서')); }
            row.append(b);
        }
        s.panel.append(row);
        if (locked) s.panel.append(node('small', '', '잠긴 퍼즐은 더 큰 화면에서 할 수 있어요'));
        if (s.onNext) s.panel.append(button(s, '🎲 다른 작품', () => s.onNext()));
        if (focused) row.querySelector('button:not(:disabled)')?.focus();
    }

    /* ── 판 시작 ── */
    function findFlat(s, grid) {
        try {
            const { naturalWidth: iw, naturalHeight: ih } = s.img, scale = Math.min(1, 480 / Math.max(iw, ih));
            const c = node('canvas'); c.width = Math.max(1, Math.round(iw * scale)); c.height = Math.max(1, Math.round(ih * scale));
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.fillStyle = PAPER; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(s.img, 0, 0, c.width, c.height);
            return core.flatPieces(core.cellDeviations(ctx.getImageData(0, 0, c.width, c.height).data, c.width, c.height, grid));
        } catch (e) { return []; }
    }
    function start(s, level, saved) {
        const grid = core.gridFor(level, s.img.naturalWidth, s.img.naturalHeight);
        const seed = saved ? saved.seed : Math.floor(Math.random() * 4294967296);
        const prefilled = saved ? saved.prefilled : findFlat(s, grid);
        const goal = Array.from({ length: grid.cols * grid.rows }, (_, i) => i).filter(i => !prefilled.includes(i));
        s.game = { level, grid, seed, prefilled, placed: saved ? [...saved.placed] : [], order: core.shuffled(seed, goal),
            edges: core.makeEdges(grid.cols, grid.rows, seed), misses: new Map(), done: false };
        if (s.video) dropVideo(s);
        s.page = 0; s.selected = -1; s.cursor = 0;
        s.panel.hidden = true; s.finish.hidden = true; s.tray.hidden = false; s.canvas.tabIndex = 0; showTools(s, true);
        s.message.textContent = '조각을 끌거나, 조각과 자리를 차례로 눌러요';
        layout(s); settlePage(s); renderTray(s);
        s.box.querySelector('button')?.focus({ preventScroll: true });
    }

    /* ── 배치와 그리기 ── */
    function layout(s) {
        if (!s.img) return;
        cancelDrag(s);
        const body = s.body.getBoundingClientRect(), side = body.width > body.height;
        const few = s.game && s.game.order.length <= 8; // 조각이 적으면 상자 속 조각을 크게 보여 준다
        s.play.classList.toggle('side', side); s.side = side;
        // 조각 상자의 칸 크기를 먼저 정해야 판 자리가 정해진다
        if (side) {
            s.slot = { cols: 2, rows: Math.max(1, Math.floor((body.height - 84) / (64 + GAP))), size: 64 };
        } else {
            const width = body.width - 112, cols = few ? Math.max(3, Math.ceil(s.game.order.length / 2)) : Math.max(3, Math.floor((width + GAP) / (SLOT_MIN + GAP + (body.width > 600 ? 24 : 0))));
            s.slot = { cols, rows: 2, size: Math.floor(Math.min(88, (width + GAP) / cols - GAP)) };
        }
        s.box.style.gridTemplateColumns = `repeat(${s.slot.cols}, ${s.slot.size}px)`;
        s.box.style.gridTemplateRows = `repeat(${s.slot.rows}, ${s.slot.size}px)`;
        const stage = s.stage.getBoundingClientRect(), iw = s.img.naturalWidth, ih = s.img.naturalHeight;
        s.room = { w: Math.max(1, stage.width - 16), h: Math.max(1, stage.height - 16) };
        const scale = Math.min(s.room.w / iw, s.room.h / ih);
        const w = iw * scale, h = ih * scale, left = (stage.width - w) / 2, top = (stage.height - h) / 2;
        s.board = { w, h, left, top }; s.dpr = Math.min(window.devicePixelRatio || 1, 2);
        s.canvas.width = Math.max(1, Math.round(w * s.dpr)); s.canvas.height = Math.max(1, Math.round(h * s.dpr));
        place(s.canvas, left, top, w, h);
        if (s.video) place(s.video, left, top, w, h);
        clearGlow(s);
        if (!s.game) { if (!s.panel.hidden && s.panel.childElementCount) showPicker(s); return; }
        s.cell = { w: w / s.game.grid.cols, h: h / s.game.grid.rows };
        drawBoard(s);
        if (!s.game.done) {
            settlePage(s); renderTray(s);
            if (Math.min(s.cell.w, s.cell.h) < 48) s.message.textContent = '화면을 돌리면 더 커져요';
        }
    }
    function place(el, left, top, w, h) {
        Object.assign(el.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` });
    }
    function pathOf(s, index, cw, ch) {
        const path = new Path2D();
        for (const [op, ...n] of core.piecePath(index, s.game.grid, s.game.edges, cw, ch)) {
            if (op === 'M') path.moveTo(...n); else if (op === 'L') path.lineTo(...n); else path.bezierCurveTo(...n);
        }
        path.closePath(); return path;
    }
    // ctx의 원점이 칸의 왼쪽 위일 때 조각 하나를 그린다
    function drawPiece(s, ctx, index, cw, ch) {
        const { cols, rows } = s.game.grid, path = pathOf(s, index, cw, ch);
        ctx.save(); ctx.clip(path); ctx.fillStyle = PAPER; ctx.fillRect(-cw, -ch, cw * 3, ch * 3);
        ctx.drawImage(s.img, -(index % cols) * cw, -Math.floor(index / cols) * ch, cw * cols, ch * rows);
        ctx.restore();
        ctx.lineWidth = 2; ctx.strokeStyle = '#0005'; ctx.stroke(path);
        ctx.lineWidth = 1; ctx.strokeStyle = '#fff9'; ctx.stroke(path);
    }
    function pieceCanvas(s, index, cw, ch) {
        const pad = Math.min(cw, ch) * core.TAB * 1.1 + 2, c = node('canvas'), w = cw + pad * 2, h = ch + pad * 2;
        c.width = Math.ceil(w * s.dpr); c.height = Math.ceil(h * s.dpr); c.style.width = `${w}px`; c.style.height = `${h}px`;
        const ctx = c.getContext('2d'); ctx.scale(s.dpr, s.dpr); ctx.translate(pad, pad);
        drawPiece(s, ctx, index, cw, ch); return c;
    }
    function drawBoard(s) {
        if (!s.game || !s.cell) return;
        const ctx = s.canvas.getContext('2d'), { w, h } = s.board, { cols } = s.game.grid;
        ctx.setTransform(s.dpr, 0, 0, s.dpr, 0, 0);
        ctx.fillStyle = PAPER; ctx.fillRect(0, 0, w, h);
        if (s.game.done) { ctx.drawImage(s.img, 0, 0, w, h); return; }
        if (s.ghost) { ctx.globalAlpha = .25; ctx.drawImage(s.img, 0, 0, w, h); ctx.globalAlpha = 1; }
        const at = (i, fn) => { ctx.save(); ctx.translate(i % cols * s.cell.w, Math.floor(i / cols) * s.cell.h); fn(); ctx.restore(); };
        ctx.lineWidth = 1; ctx.strokeStyle = '#0003';
        for (const i of s.game.order) if (!s.game.placed.includes(i)) at(i, () => ctx.stroke(pathOf(s, i, s.cell.w, s.cell.h)));
        for (const i of [...s.game.prefilled, ...s.game.placed]) at(i, () => drawPiece(s, ctx, i, s.cell.w, s.cell.h));
    }

    /* ── 조각 상자 ── */
    const perPage = s => s.slot.cols * s.slot.rows;
    const pageItems = (s, page) => s.game.order.slice(page * perPage(s), (page + 1) * perPage(s));
    const livePages = s => {
        const count = Math.ceil(s.game.order.length / perPage(s));
        return Array.from({ length: count }, (_, p) => p).filter(p => pageItems(s, p).some(i => !s.game.placed.includes(i)));
    };
    function settlePage(s) {
        const pages = livePages(s);
        if (!pages.includes(s.page)) s.page = pages.find(p => p > s.page) ?? pages.at(-1) ?? 0;
    }
    function turn(s, to) {
        const pages = livePages(s), next = pages[pages.indexOf(s.page) + to];
        if (next === undefined) return;
        s.page = next; s.selected = -1; clearGlow(s); renderTray(s);
    }
    function renderTray(s) {
        const g = s.game, hadFocus = s.box.contains(document.activeElement), pages = livePages(s), at = pages.indexOf(s.page);
        const inner = s.slot.size - 4, ratio = s.cell.w / s.cell.h, room = inner - 4;
        const ch = room / Math.max(ratio + Math.min(ratio, 1) * core.TAB * 2.2, 1 + Math.min(ratio, 1) * core.TAB * 2.2), cw = ch * ratio;
        s.box.replaceChildren(...pageItems(s, s.page).map(index => {
            if (g.placed.includes(index)) return node('span');
            const b = node('button', 'gpz-piece'); b.type = 'button'; b.dataset.piece = index;
            b.style.width = b.style.height = `${s.slot.size}px`;
            b.setAttribute('aria-label', `조각 ${g.order.indexOf(index) + 1}`);
            b.setAttribute('aria-pressed', String(s.selected === index));
            b.append(pieceCanvas(s, index, cw, ch));
            listen(s, b, 'pointerdown', ev => grab(s, b, index, ev));
            listen(s, b, 'pointermove', ev => drag(s, ev));
            listen(s, b, 'pointerup', ev => release(s, ev));
            listen(s, b, 'pointercancel', () => cancelDrag(s));
            listen(s, b, 'lostpointercapture', () => cancelDrag(s));
            listen(s, b, 'contextmenu', ev => ev.preventDefault());
            // 손가락·마우스는 위에서 처리했으므로 키보드로 누른 것만 받는다
            listen(s, b, 'click', ev => { if (ev.detail === 0) { select(s, index); if (s.selected >= 0) focusBoard(s); } });
            return b;
        }));
        s.turns[0].disabled = at <= 0; s.turns[1].disabled = at < 0 || at >= pages.length - 1;
        s.pageLabel.textContent = pages.length > 1 ? `조각 상자 ${at + 1} / ${pages.length}` : '';
        s.progress.textContent = `${g.placed.length} / ${g.order.length}`;
        if (hadFocus && !s.box.contains(document.activeElement)) s.box.querySelector('button')?.focus({ preventScroll: true });
    }
    function select(s, index) {
        s.selected = s.selected === index ? -1 : index;
        clearGlow(s);
        s.box.querySelectorAll('.gpz-piece').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.piece === s.selected)));
    }

    /* ── 끌기 ── */
    function grab(s, el, index, ev) {
        if (s.drag || !ev.isPrimary || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
        s.drag = { id: ev.pointerId, el, index, x: ev.clientX, y: ev.clientY, float: null, lift: ev.pointerType === 'mouse' ? 0 : s.cell.h * .5 };
        try { el.setPointerCapture(ev.pointerId); } catch (e) { /* 이미 뗀 손가락 */ }
    }
    function drag(s, ev) {
        const d = s.drag;
        if (!d || ev.pointerId !== d.id) return;
        if (!d.float) {
            if (Math.hypot(ev.clientX - d.x, ev.clientY - d.y) <= DRAG_START) return;
            d.float = pieceCanvas(s, d.index, s.cell.w, s.cell.h); d.float.classList.add('gpz-float');
            s.overlay.append(d.float); d.el.classList.add('away'); clearGlow(s);
        }
        d.cx = ev.clientX; d.cy = ev.clientY - d.lift;
        d.float.style.transform = `translate(${d.cx}px, ${d.cy}px) translate(-50%, -50%)`;
    }
    function release(s, ev) {
        const d = s.drag;
        if (!d || ev.pointerId !== d.id) return;
        drag(s, ev);
        const moved = !!d.float; cancelDrag(s);
        if (!moved) { select(s, d.index); return; }
        const box = s.canvas.getBoundingClientRect(), x = d.cx - box.left, y = d.cy - box.top, g = s.game.grid;
        if (core.nearestCell(x, y, g, s.cell.w, s.cell.h) < 0) return; // 판 밖에 놓으면 그냥 돌아간다
        drop(s, d.index, core.isHit(d.index, x, y, g, s.cell.w, s.cell.h, s.kid.reach));
    }
    function cancelDrag(s) {
        const d = s.drag;
        if (!d) return;
        s.drag = null; d.float?.remove(); d.el.classList.remove('away');
        try { d.el.releasePointerCapture(d.id); } catch (e) { /* 이미 풀림 */ }
    }

    /* ── 놓기 ── */
    function tapBoard(s, ev) {
        if (!s.game || s.game.done || s.selected < 0 || !ev.isPrimary) return;
        const box = s.canvas.getBoundingClientRect();
        const cell = core.nearestCell(ev.clientX - box.left, ev.clientY - box.top, s.game.grid, s.cell.w, s.cell.h);
        if (cell >= 0) drop(s, s.selected, cell === s.selected);
    }
    function drop(s, index, hit) {
        const g = s.game;
        if (g.done || g.placed.includes(index)) return;
        if (!hit) {
            const misses = (g.misses.get(index) || 0) + 1; g.misses.set(index, misses);
            if (misses >= 2) { s.message.textContent = '반짝이는 자리에 놓아 봐요'; glow(s, index, 2000); }
            else s.message.textContent = '다른 자리에 놓아 볼까요?';
            return;
        }
        g.placed.push(index); s.selected = -1;
        const left = g.order.length - g.placed.length;
        if (!left) { complete(s); return; }
        updateSave(s.who, save => { save.current = { artId: s.item.id, level: g.level, cols: g.grid.cols, rows: g.grid.rows, seed: g.seed,
            prefilled: g.prefilled, placed: g.placed }; });
        s.message.textContent = `딱 맞았어요! ${left}조각 남았어요`;
        drawBoard(s); settlePage(s); renderTray(s); glow(s, index, 350);
    }
    function glow(s, index, ms, className = '') {
        clearGlow(s);
        const el = s.glow = node('div', `gpz-glow ${className}`), { cols } = s.game.grid;
        place(el, s.board.left + index % cols * s.cell.w, s.board.top + Math.floor(index / cols) * s.cell.h, s.cell.w, s.cell.h);
        s.stage.append(el);
        if (ms) s.glowTimer = setTimeout(() => clearGlow(s), ms);
    }
    function clearGlow(s) { clearTimeout(s.glowTimer); s.glow?.remove(); s.glow = null; }
    function hint(s) {
        if (!s.game || s.game.done) return;
        const index = s.selected >= 0 ? s.selected : pageItems(s, s.page).find(i => !s.game.placed.includes(i));
        if (index === undefined) return;
        if (s.selected !== index) select(s, index);
        s.message.textContent = '노란 조각은 반짝이는 자리예요'; glow(s, index, 2000);
    }

    /* ── 키보드 ── */
    function focusBoard(s) { s.canvas.focus({ preventScroll: true }); glow(s, s.cursor, 0, 'cursor'); }
    function onKey(s, ev) {
        ev.stopPropagation(); // 뒤에 있는 작품 창·전시관으로 넘기지 않는다
        if (ev.key === 'Escape') {
            ev.preventDefault();
            if (s.drag) cancelDrag(s);
            else if (s.selected >= 0) select(s, s.selected);
            else close();
            return;
        }
        if (ev.key === 'Tab') {
            const items = [...s.overlay.querySelectorAll('button,canvas[tabindex="0"]')].filter(el => !el.disabled && el.getClientRects().length);
            const first = items[0], last = items.at(-1);
            if (ev.shiftKey && document.activeElement === first) { ev.preventDefault(); last.focus(); }
            else if (!ev.shiftKey && document.activeElement === last) { ev.preventDefault(); first.focus(); }
            return;
        }
        if (document.activeElement !== s.canvas || !s.game || s.game.done) return;
        const { cols, rows } = s.game.grid, col = s.cursor % cols, row = Math.floor(s.cursor / cols);
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[ev.key];
        if (step) {
            ev.preventDefault();
            s.cursor = Math.min(rows - 1, Math.max(0, row + step[1])) * cols + Math.min(cols - 1, Math.max(0, col + step[0]));
            glow(s, s.cursor, 0, 'cursor');
        } else if (ev.key === 'Enter' && s.selected >= 0) {
            ev.preventDefault();
            const hit = s.cursor === s.selected; drop(s, s.selected, hit);
            if (hit && !s.game.done) s.box.querySelector('button')?.focus({ preventScroll: true });
        }
    }

    /* ── 완성 ── */
    function complete(s) {
        const g = s.game, today = typeof window.getKstTodayYMD === 'function' ? window.getKstTodayYMD() : '';
        g.done = true; s.selected = -1; clearGlow(s);
        updateSave(s.who, save => {
            save.current = null;
            if (!today) return;
            const levels = save.done[s.item.id] ||= {};
            levels[g.level] ||= today;
        });
        s.tray.hidden = true; showTools(s, false); s.canvas.tabIndex = -1;
        s.message.textContent = '다 맞췄어요! 🎉';
        const next = s.kid.levels.slice(s.kid.levels.indexOf(g.level) + 1).find(level => fits(s, level));
        const actions = [];
        if (next) actions.push(button(s, '🧩 더 많은 조각으로', () => start(s, next)));
        if (s.onNext) actions.push(button(s, '🎲 다른 작품', () => s.onNext()));
        actions.push(button(s, '닫기', close));
        s.finish.replaceChildren(...actions); s.finish.hidden = false;
        layout(s); actions[0].focus({ preventScroll: true });
        if (typeof window.fairyReward === 'function') window.fairyReward('finish');
        if (s.videoUrl) showVideo(s);
    }
    function showVideo(s) {
        const v = s.video = node('video');
        v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('aria-label', '움직이는 작품');
        place(v, s.board.left, s.board.top, s.board.w, s.board.h);
        v.addEventListener('canplay', () => {
            if (s.video !== v) return;
            Promise.resolve(v.play()).then(() => {
                if (s.video !== v) return;
                v.classList.add('on'); s.message.textContent = '다 맞췄어요! 작품이 움직여요 🎉';
            }).catch(() => { if (s.video === v) dropVideo(s); });
        }, { once: true });
        v.addEventListener('error', () => { if (s.video === v) dropVideo(s); }, { once: true });
        s.stage.append(v); v.src = s.videoUrl;
    }
    function dropVideo(s) {
        const v = s.video; s.video = null;
        v.pause(); v.removeAttribute('src'); v.load(); v.remove();
    }

    window.GalleryPuzzle = Object.freeze({ canPlay, open, close, doneLevels, currentOf });
})();
