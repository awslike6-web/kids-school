/** 확대 퀴즈: 작품 한 곳을 크게 보고 어느 작품인지 사진으로 고른다. 틀리면 더 넓게 보여 준다 (docs/gallery_games_spec.md §3) */
(() => {
    'use strict';
    const kit = window.GalleryGameKit, { node, button } = kit;
    const ROUNDS = 5, GRID = { cols: 7, rows: 7 };
    // steps: 짧은 변에서 보여 줄 만큼. 틀리거나 「더 넓게」를 누르면 다음 칸으로
    const KIDS = {
        son: { choices: 4, alike: true, steps: [.16, .28, .45, .7] },
        daughter: { choices: 3, alike: false, steps: [.3, .48, .7, 1] },
        parent: { choices: 4, alike: true, steps: [.14, .28, .45, .7] }
    };
    const css = `
        .gzq{flex:1;min-height:0;display:flex;flex-direction:column;align-items:center;gap:10px;padding:8px}
        .gzq-view{flex:1;min-height:0;width:100%;display:grid;place-items:center}
        .gzq-view canvas{border-radius:20px;box-shadow:0 4px 18px #0006;background:#fff8f0}
        .gzq-side{flex:none;display:flex;flex-direction:column;align-items:center;gap:10px;max-width:100%}
        .gzq-choices{display:grid;gap:8px;justify-content:center}
        .ggk .gzq-choice{padding:0;overflow:hidden;border:3px solid transparent;background:#fff8f0;position:relative}
        .gzq-choice img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}
        .gzq-choice:disabled{cursor:default}.gzq-choice.off img{opacity:.25}
        .ggk .gzq-choice.right{border-color:var(--ring)}
        .gzq-choice.right::after{content:'✓';position:absolute;right:4px;top:4px;width:28px;height:28px;border-radius:50%;
          background:var(--ring);color:#1a1033;display:grid;place-items:center}
        .gzq.side{flex-direction:row}.gzq.side .gzq-view{height:100%}
        .gzq-found img{width:88px;height:88px;object-fit:cover;border-radius:14px;background:#fff8f0}
    `;

    function open(items, { child }) {
        const kid = KIDS[child] || KIDS.parent, rounds = kit.makeRounds(items, ROUNDS, kid.choices, kid.alike);
        if (!rounds.length) return;
        kit.addStyle('gzq-style', css);
        const s = kit.open({ title: '🔎 확대 퀴즈', child });
        const q = { s, kid, items, rounds, at: 0, round: null };
        q.root = node('div', 'gzq'); q.view = node('div', 'gzq-view'); q.canvas = node('canvas');
        q.canvas.setAttribute('role', 'img'); q.canvas.setAttribute('aria-label', '크게 본 작품 한 부분');
        q.side = node('div', 'gzq-side'); q.choices = node('div', 'gzq-choices'); q.tools = node('div', 'ggk-row');
        q.view.append(q.canvas); q.side.append(q.choices, q.tools); q.root.append(q.view, q.side); s.body.append(q.root);
        s.onResize = () => layout(q);
        ask(q);
    }

    async function ask(q) {
        const { s } = q, spec = q.rounds[q.at];
        q.round = null; q.choices.replaceChildren(); q.tools.replaceChildren();
        q.canvas.getContext('2d').clearRect(0, 0, q.canvas.width, q.canvas.height);
        s.progress.textContent = `${q.at + 1} / ${q.rounds.length}`; s.message.textContent = '그림을 불러오는 중이에요';
        // 보기 사진까지 다 온 뒤에 시작한다. 하나라도 안 열리면 이 문제는 건너뛴다
        let img;
        try {
            [img] = await Promise.all([kit.loadImage(spec.answer.imageUrl, true),
                ...spec.choices.filter(c => c !== spec.answer).map(c => kit.loadImage(c.imageUrl))]);
        } catch (e) {
            if (!kit.alive(s)) return;
            q.rounds.splice(q.at, 1);
            if (q.at < q.rounds.length) ask(q); else finish(q);
            return;
        }
        if (!kit.alive(s)) return;
        const r = q.round = { spec, img, step: 0, spot: findSpot(img), rect: null, done: false };
        r.rect = rectOf(q, r);
        q.choices.replaceChildren(...spec.choices.map((item, i) => {
            const b = button(s, '', () => choose(q, item, b), 'gzq-choice'), pic = node('img');
            pic.src = item.imageUrl; pic.alt = ''; b.setAttribute('aria-label', `작품 ${i + 1}`); b.append(pic); return b;
        }));
        q.wider = button(s, '🔭 더 넓게 보기', () => widen(q)); q.tools.replaceChildren(q.wider);
        s.message.textContent = '어느 작품을 크게 본 걸까요?';
        layout(q); q.choices.querySelector('button').focus({ preventScroll: true });
    }
    // 밋밋한 벽만 크게 보이지 않게 무늬가 많은 곳을 고른다. 픽셀을 못 읽으면 가운데
    function findSpot(img) {
        try {
            const scale = Math.min(1, 280 / Math.max(img.naturalWidth, img.naturalHeight)), c = node('canvas');
            c.width = Math.max(1, Math.round(img.naturalWidth * scale)); c.height = Math.max(1, Math.round(img.naturalHeight * scale));
            const ctx = c.getContext('2d', { willReadFrequently: true });
            ctx.fillStyle = '#fff8f0'; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(img, 0, 0, c.width, c.height);
            const data = ctx.getImageData(0, 0, c.width, c.height).data;
            return kit.pickSpot(window.GalleryPuzzleCore.cellDeviations(data, c.width, c.height, GRID), GRID, Math.random());
        } catch (e) { return { x: .5, y: .5 }; }
    }
    const rectOf = (q, r) => kit.cropRect(r.spot, r.img.naturalWidth, r.img.naturalHeight, r.done ? 0 : q.kid.steps[r.step]);

    function layout(q) {
        const box = q.s.body.getBoundingClientRect(), side = box.width > box.height, n = q.kid.choices;
        q.root.classList.toggle('side', side);
        const cols = side || n === 4 ? 2 : n;
        const size = side ? Math.min(150, (box.width * .4 - 8) / 2, (box.height - 90) / 2) : Math.min(180, (box.width - 32) / cols, box.height * .2);
        q.choices.style.gridTemplateColumns = `repeat(${cols}, ${size}px)`; q.choices.style.gridAutoRows = `${size}px`;
        const room = q.view.getBoundingClientRect(), edge = Math.max(1, Math.floor(Math.min(room.width, room.height)));
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        q.canvas.width = q.canvas.height = Math.round(edge * dpr); q.canvas.style.width = q.canvas.style.height = `${edge}px`;
        draw(q);
    }
    function draw(q) {
        const r = q.round;
        if (!r) return;
        const ctx = q.canvas.getContext('2d'), scale = q.canvas.width / r.rect.side;
        ctx.fillStyle = '#fff8f0'; ctx.fillRect(0, 0, q.canvas.width, q.canvas.height);
        ctx.drawImage(r.img, -r.rect.x * scale, -r.rect.y * scale, r.img.naturalWidth * scale, r.img.naturalHeight * scale);
    }
    function moveTo(q, r) {
        const from = r.rect, to = rectOf(q, r), began = performance.now(), ms = kit.calm() ? 0 : 500;
        const move = r.move = {};
        const tick = now => {
            if (!kit.alive(q.s) || q.round !== r || r.move !== move) return;
            const t = ms ? Math.min(1, Math.max(0, (now - began) / ms)) : 1, k = t * (2 - t), mix = key => from[key] + (to[key] - from[key]) * k;
            r.rect = { x: mix('x'), y: mix('y'), side: mix('side') }; draw(q);
            if (t < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
    }
    function widen(q) {
        const r = q.round;
        if (!r || r.done || r.step >= q.kid.steps.length - 1) return;
        r.step++; q.wider.disabled = r.step >= q.kid.steps.length - 1; moveTo(q, r);
    }
    function choose(q, item, b) {
        const r = q.round, { s } = q;
        if (!r || r.done) return;
        if (item !== r.spec.answer) {
            b.disabled = true; b.classList.add('off');
            s.message.textContent = '더 넓게 보여 줄게요. 다시 찾아봐요'; widen(q);
            q.choices.querySelector('button:not(:disabled)')?.focus({ preventScroll: true }); return;
        }
        r.done = true; b.classList.add('right');
        q.choices.querySelectorAll('button').forEach(el => { el.disabled = true; if (el !== b) el.classList.add('off'); });
        s.message.textContent = `찾았어요! ${String(item.title || '').replace(/ \(\d+\)$/, '')}`; moveTo(q, r);
        const last = q.at === q.rounds.length - 1;
        const next = button(s, last ? '🎉 다 찾았어요' : '다음 ▶', () => { q.at++; if (last) finish(q); else ask(q); }, 'ggk-best');
        q.tools.replaceChildren(next); next.focus({ preventScroll: true });
        if (!last && typeof window.fairyPraise === 'function') window.fairyPraise();
    }
    function finish(q) {
        const { s } = q, panel = node('div', 'ggk-panel'), found = node('div', 'ggk-row gzq-found'), row = node('div', 'ggk-row ggk-big');
        q.round = null; s.onResize = null; s.progress.textContent = '';
        for (const { answer } of q.rounds) { const pic = node('img'); pic.src = answer.imageUrl; pic.alt = answer.title || ''; found.append(pic); }
        const count = q.rounds.length;
        s.message.textContent = count ? `작품 ${count}개를 다 찾았어요! 🎉` : '그림이 안 열려요. 조금 뒤에 다시 해요';
        const again = button(s, '🔎 한 번 더', () => open(q.items, { child: s.child }), 'ggk-best');
        row.append(again, button(s, '닫기', kit.close)); panel.append(found, row); s.body.replaceChildren(panel); again.focus();
        if (count && typeof window.fairyReward === 'function') window.fairyReward('finish');
    }

    window.GalleryZoomQuiz = Object.freeze({ open });
})();
