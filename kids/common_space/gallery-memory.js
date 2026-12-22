/** 작품 짝 맞추기: 우리 작품 카드로 하는 기억력 놀이. 혼자 또는 한 기기에서 둘이 번갈아 (docs/gallery_games_spec.md §4) */
(() => {
    'use strict';
    const kit = window.GalleryGameKit, { node, button } = kit;
    const KIDS = {
        son: { pairs: [6, 8, 10], best: 8, wait: 1000 },
        daughter: { pairs: [3, 4, 6], best: 4, wait: 1600 },
        parent: { pairs: [6, 8, 10], best: 8, wait: 1000 }
    };
    const TEAMS = ['🔵 파랑', '🟠 주황'], GAP = 8;
    const css = `
        .gmm{flex:1;min-height:0;display:grid;place-content:center;gap:${GAP}px;padding:0}
        .ggk .gmm-card{padding:0;min-width:0;min-height:0;border:none;background:none;border-radius:14px}
        .gmm-in{position:relative;display:block;width:100%;height:100%}
        .gmm-in>*{position:absolute;inset:0;width:100%;height:100%;border-radius:14px;transition:transform .15s}
        .gmm-back{display:grid;place-items:center;font-size:1.8rem;background:linear-gradient(135deg,#7c3aed,#4f46e5);border:2px solid #ffffff55;transition-delay:.15s}
        .gmm-in img{transform:scaleX(0);object-fit:cover;background:#fff8f0;border:3px solid #fff}
        .gmm-card.up .gmm-back{transform:scaleX(0);transition-delay:0s}.gmm-card.up img{transform:none;transition-delay:.15s}
        .gmm-card.team0 img{border-color:#3b9dff}.gmm-card.team1 img{border-color:#ff9f2e}.gmm-card.solo img{border-color:var(--ring)}
        .gmm-card.won{cursor:default}.gmm-card.won img{opacity:.72}
        .ggk button[aria-pressed=true]{background:var(--ring);color:#1a1033}
        @media(prefers-reduced-motion:reduce){.gmm-in>*{transition:none!important}}
    `;

    function open(items, { child }) {
        const kid = KIDS[child] || KIDS.parent;
        if (items.length < kid.pairs[0]) return;
        kit.addStyle('gmm-style', css);
        const s = kit.open({ title: '🃏 작품 짝 맞추기', child });
        showPicker({ s, kid, items, two: false, game: null });
    }

    function showPicker(m) {
        const { s, kid } = m, panel = node('div', 'ggk-panel'), who = node('div', 'ggk-row'), sizes = node('div', 'ggk-row ggk-big');
        m.game = null; s.onResize = null; s.progress.textContent = ''; s.message.textContent = '';
        const modes = [false, true].map(two => button(s, two ? '👫 둘이서 번갈아' : '🙂 혼자서', () => { m.two = two; mark(); }));
        const mark = () => modes.forEach((b, i) => b.setAttribute('aria-pressed', String(m.two === !!i)));
        mark(); who.append(...modes);
        for (const pairs of kid.pairs) {
            if (pairs <= m.items.length) sizes.append(button(s, `${pairs * 2}장`, () => start(m, pairs), pairs === kid.best ? 'ggk-best' : ''));
        }
        panel.append(node('p', '', '누구랑 할까요?'), who, node('p', '', '카드 몇 장으로 할까요?'), sizes);
        s.body.replaceChildren(panel);
    }

    async function start(m, pairs) {
        const { s } = m, game = m.game = { pairs, cards: [], open: [], score: [0, 0], turn: 0, tries: 0, timer: 0 };
        s.body.replaceChildren(); s.message.textContent = '카드를 섞는 중이에요';
        // 안 열리는 사진은 다른 작품으로 바꾼다
        const pool = kit.shuffle(m.items), picked = [];
        while (picked.length < pairs && pool.length) {
            const some = pool.splice(0, pairs - picked.length);
            const loaded = await Promise.allSettled(some.map(item => kit.loadImage(item.imageUrl)));
            if (!kit.alive(s) || m.game !== game) return;
            some.forEach((item, i) => { if (loaded[i].status === 'fulfilled') picked.push(item); });
        }
        if (picked.length < pairs) { showPicker(m); s.message.textContent = '그림이 안 열려요. 조금 뒤에 다시 해요'; return; }
        const board = game.board = node('div', 'gmm');
        game.cards = kit.shuffle([...picked, ...picked]).map((item, i) => {
            const el = button(s, '', () => flip(m, card), 'gmm-card'), inner = node('span', 'gmm-in'), pic = node('img');
            pic.src = item.imageUrl; pic.alt = ''; pic.draggable = false; inner.append(node('span', 'gmm-back', '🎨'), pic); el.append(inner);
            const card = { item, el, won: false, no: i + 1 }; label(card, false); return card;
        });
        board.append(...game.cards.map(c => c.el)); s.body.replaceChildren(board);
        s.onResize = () => layout(m); layout(m); tell(m, m.two ? '' : '같은 작품 두 장을 찾아요');
        game.cards[0].el.focus({ preventScroll: true });
    }
    function layout(m) {
        const box = m.s.body.getBoundingClientRect(), { board, cards } = m.game;
        const g = kit.bestGrid(cards.length, box.width - 16, box.height - 16, GAP), size = Math.min(190, g.size);
        board.style.gridTemplateColumns = `repeat(${g.cols}, ${size}px)`; board.style.gridAutoRows = `${size}px`;
    }
    const label = (card, up) => card.el.setAttribute('aria-label', up ? `카드 ${card.no}: ${card.item.title || '작품'}` : `카드 ${card.no}, 뒤집혀 있음`);
    function turnCard(card, up) { card.el.classList.toggle('up', up); label(card, up); }

    function flip(m, card) {
        const g = m.game;
        if (card.won) return;
        if (g.open.length === 2) hideOpen(m); // 기다리지 않고 바로 다음 카드를 눌러도 된다
        if (g.open.includes(card)) return;
        turnCard(card, true); g.open.push(card);
        if (g.open.length < 2) return;
        g.tries++;
        const [a, b] = g.open;
        if (a.item.id === b.item.id) {
            g.open = []; g.score[g.turn]++;
            for (const c of [a, b]) { c.won = true; c.el.classList.add('won', m.two ? `team${g.turn}` : 'solo'); }
            if (g.score[0] + g.score[1] === g.pairs) { tell(m, '모두 찾았어요! 🎉'); kit.later(m.s, () => finish(m), 1000); }
            else tell(m, m.two ? '찾았어요! 한 번 더 해요' : '짝을 찾았어요!');
            return;
        }
        tell(m, m.two ? '다른 작품이네요' : '다른 작품이네요. 자리를 기억해 둬요');
        g.timer = kit.later(m.s, () => { if (m.game === g) hideOpen(m); }, m.kid.wait);
    }
    function hideOpen(m) {
        const g = m.game;
        kit.cancel(m.s, g.timer); g.open.forEach(c => turnCard(c, false)); g.open = [];
        if (m.two) g.turn = 1 - g.turn;
        tell(m, '');
    }
    function tell(m, text) {
        const g = m.game, { s } = m;
        s.progress.textContent = m.two ? `🔵 ${g.score[0]} · 🟠 ${g.score[1]}` : `${g.score[0]} / ${g.pairs}`;
        s.message.textContent = m.two ? `${TEAMS[g.turn]} 차례${text ? ` · ${text}` : '예요'}` : text || '같은 작품 두 장을 찾아요';
    }
    function finish(m) {
        const g = m.game, { s } = m, panel = node('div', 'ggk-panel'), row = node('div', 'ggk-row ggk-big');
        s.onResize = null; s.progress.textContent = '';
        const [a, b] = g.score;
        s.message.textContent = '모든 짝을 찾았어요! 🎉';
        panel.append(node('p', '', !m.two ? `${g.tries}번 만에 ${g.pairs}쌍을 찾았어요`
            : a === b ? `${a}쌍씩 똑같이 찾았어요! 멋진 승부예요` : `${TEAMS[a > b ? 0 : 1]}이 ${Math.max(a, b)}쌍, ${TEAMS[a > b ? 1 : 0]}이 ${Math.min(a, b)}쌍 찾았어요`));
        const again = button(s, '🃏 한 번 더', () => start(m, g.pairs), 'ggk-best');
        row.append(again, button(s, '장수 바꾸기', () => showPicker(m)), button(s, '닫기', kit.close));
        panel.append(row); s.body.replaceChildren(panel); again.focus();
        if (typeof window.fairyReward === 'function') window.fairyReward('finish');
    }

    window.GalleryMemory = Object.freeze({ open });
})();
