// kids/js/english_spell_tiles.js
// 🧩 영어 철자 「글자 블럭」 입력기 (window.EnglishSpellTiles) — 2026-12-10
// - 단어퐁당 「✍️ 뜻 보고 철자」의 🧩 블럭 고르기에서 쓰고, 클래스카드 2단계 철자 문제도 블럭 쪼개기(tokenize)·맞은 앞부분 계산을 같이 쓴다.
// - 블럭 쪼개기: 한 낱말은 글자 단위, 두 낱말은 2~3글자 덩어리, 세 낱말 이상은 낱말 단위. 알파벳·'·띄어쓰기 말고 기호는 블럭에 넣지 않는다.
// - 에러리스: 다 놓았는데 틀리면 맞은 앞부분만 남기고 다시 고르게 한다(감점·빨간 X 없음). 💡 한 조각 힌트 · ↺ 지우기.
// - 계약: mount(host, { answer, onComplete, onWrong(typed), onHint, shuffle }) → { hint, clear, isDone, destroy }.
//   자판 입력기 EnglishQwerty.mount와 같은 모양이라 화면은 두 입력기를 바꿔 끼우기만 한다.
//   불러올 때 document를 건드리지 않는다(노드 시험이 tokenize·createGame·place를 바로 시험).
(function () {
    'use strict';

    // 블럭으로 쪼갤 글자만 남긴다 (클래스카드 {2}·/·~·.·? 같은 기호는 블럭에 넣지 않음)
    function cleanAnswer(en) {
        return String(en == null ? '' : en).replace(/[^A-Za-z' ]+/g, ' ').trim();
    }

    function tokenize(en) {
        const cleaned = cleanAnswer(en);
        if (!cleaned) return [];
        const words = cleaned.split(/\s+/);
        if (words.length === 1) return words[0].split('');
        if (words.length >= 3) return words;
        const chunks = [];
        words.forEach(w => {
            if (w.length <= 4) chunks.push(w);
            else { const mid = Math.ceil(w.length / 2); chunks.push(w.slice(0, mid), w.slice(mid)); }
        });
        return chunks;
    }

    const norm = s => String(s).toLowerCase().replace(/[^a-z0-9']/g, '');

    function shuffleDefault(arr) {
        const a = arr.slice();
        for (let i = a.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [a[i], a[j]] = [a[j], a[i]];
        }
        // 섞었는데 정답 순서 그대로면 한 칸 돌린다 (조각이 2개 이상이고 글자가 서로 다를 때)
        const same = a.every((t, k) => t.text === arr[k].text);
        if (same && a.length > 1 && new Set(a.map(t => t.text)).size > 1) a.push(a.shift());
        return a;
    }

    // ---------------- 판 계산 (DOM 없음) ----------------
    // 상태 모양 { target: [조각], pool: [{text, i}], placed: [pool 번호] } — 클래스카드 c.tile과 같다
    function createGame(answer, shuffle) {
        const target = tokenize(answer);
        const mix = typeof shuffle === 'function' ? shuffle : shuffleDefault;
        return { target, pool: mix(target.map((text, i) => ({ text, i }))), placed: [] };
    }

    function matchedPrefix(g) {
        let n = 0;
        while (n < g.placed.length && g.pool[g.placed[n]].text === g.target[n]) n++;
        return n;
    }

    function typedOf(g) {
        return g.placed.map(i => g.pool[i].text).join('');
    }

    function isComplete(g) {
        return g.target.length > 0 && g.placed.length === g.target.length && norm(typedOf(g)) === norm(g.target.join(''));
    }

    // 조각 하나 놓기 → 'ignored' | 'placed' | 'correct' | 'wrong'
    function place(g, poolIdx) {
        if (poolIdx < 0 || poolIdx >= g.pool.length || g.placed.includes(poolIdx)) return 'ignored';
        if (g.placed.length >= g.target.length) return 'ignored';
        g.placed.push(poolIdx);
        if (g.placed.length < g.target.length) return 'placed';
        return isComplete(g) ? 'correct' : 'wrong';
    }

    // 틀린 뒤: 맞은 앞부분만 남긴다
    function keepMatched(g) {
        g.placed = g.placed.slice(0, matchedPrefix(g));
    }

    // 힌트: 맞은 앞부분만 남기고 다음에 놓을 조각의 pool 번호 (없으면 -1)
    function hintIndex(g) {
        keepMatched(g);
        const need = g.target[g.placed.length];
        return g.pool.findIndex((tok, i) => tok.text === need && !g.placed.includes(i));
    }

    // ---------------- 화면 ----------------
    function esc(s) {
        return String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }

    function mount(host, opts) {
        opts = opts || {};
        const g = createGame(opts.answer, opts.shuffle);
        let done = false;
        let destroyed = false;
        let wrongTimer = null;

        function render(state) {
            if (destroyed) return;
            const placed = g.placed.length
                ? g.placed.map((p, pos) => `<button type="button" class="st-tile placed" data-st="unplace" data-pos="${pos}">${esc(g.pool[p].text)}</button>`).join('')
                : '<span class="st-guide">아래 블럭을 순서대로 눌러요</span>';
            const pool = g.pool.map((tok, i) =>
                `<button type="button" class="st-tile${g.placed.includes(i) ? ' used' : ''}" data-st="place" data-pool="${i}">${esc(tok.text)}</button>`).join('');
            host.innerHTML = `
                <div class="st-root">
                    <div class="st-answer${done ? ' st-done' : ''}${state === 'wrong' ? ' st-retry' : ''}">${placed}</div>
                    <div class="st-pool">${pool}</div>
                    <div class="st-actions">
                        <button type="button" class="st-act" data-st="hint">💡 한 조각 힌트</button>
                        <button type="button" class="st-act" data-st="clear">↺ 지우기</button>
                    </div>
                </div>`;
        }

        function afterPlace(result) {
            if (result === 'correct') {
                done = true;
                render();
                if (typeof opts.onComplete === 'function') opts.onComplete();
            } else if (result === 'wrong') {
                if (typeof opts.onWrong === 'function') opts.onWrong(g.placed.map(i => g.pool[i].text).join(' '));
                render('wrong');
                clearTimeout(wrongTimer);
                wrongTimer = setTimeout(() => { if (!done && !destroyed) { keepMatched(g); render(); } }, 650);
            } else if (result === 'placed') {
                render();
            }
        }

        function hint() {
            if (done || destroyed) return;
            clearTimeout(wrongTimer);
            const idx = hintIndex(g);
            if (typeof opts.onHint === 'function') opts.onHint();
            if (idx >= 0) afterPlace(place(g, idx));
            else render();
        }

        function clear() {
            if (done || destroyed) return;
            clearTimeout(wrongTimer);
            g.placed = [];
            render();
        }

        function onClick(e) {
            const el = e.target && e.target.closest ? e.target.closest('[data-st]') : null;
            if (!el || !host.contains(el) || done) return;
            const act = el.dataset.st;
            if (act === 'place') { clearTimeout(wrongTimer); afterPlace(place(g, Number(el.dataset.pool))); }
            else if (act === 'unplace') { clearTimeout(wrongTimer); g.placed.splice(Number(el.dataset.pos), 1); render(); }
            else if (act === 'hint') hint();
            else if (act === 'clear') clear();
        }

        host.addEventListener('click', onClick);
        render();

        return {
            hint,
            clear,
            isDone: () => done,
            destroy() {
                if (destroyed) return;
                destroyed = true;
                clearTimeout(wrongTimer);
                host.removeEventListener('click', onClick);
                host.innerHTML = '';
            }
        };
    }

    window.EnglishSpellTiles = { tokenize, createGame, matchedPrefix, place, keepMatched, hintIndex, isComplete, mount };
})();
