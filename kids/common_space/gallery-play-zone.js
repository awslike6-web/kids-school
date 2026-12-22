/** 갤러리 놀이 구역: 놀 수 있는 작품 고르기, 카드 표시, 오늘의 퍼즐·확대 퀴즈·짝 맞추기 입구, ?play=puzzle 바로가기
 * (docs/gallery_puzzle_spec.md §3, docs/gallery_games_spec.md) */
(() => {
    'use strict';
    const KINDS = Object.freeze([
        { key: 'video', label: '🎬 움직이는 작품', badge: '🎬 동영상 포함', test: item => !!item.videoUrl },
        { key: 'spot', label: '🔍 틀린그림찾기', badge: '🔍 틀린그림찾기', test: item => !!window.GallerySpotDiff?.isValid(item.spotDiff) },
        { key: 'runner', label: '🏃 달리기', badge: '🏃 달리기', test: item => !!window.MonsterRoster?.charactersOf(item).length }
    ]);
    const ARCHIVE = 'https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/';
    let kind = 'all', ui = null;

    const kindsOf = item => KINDS.filter(k => k.test(item)).map(k => k.key);
    const matches = item => kind === 'all' || kindsOf(item).includes(kind);
    const reset = () => { kind = 'all'; };
    const redraw = () => { if (typeof window.renderGallery === 'function') window.renderGallery(); };

    function build(host) {
        const make = (className, text, fn) => {
            const b = document.createElement('button');
            b.type = 'button'; b.className = className; b.textContent = text; b.addEventListener('click', fn); return b;
        };
        const title = document.createElement('span');
        title.className = 'play-zone-title'; title.textContent = '🎮 놀 수 있는 작품';
        const daily = make('play-zone-daily', '🧩 오늘의 퍼즐', () => openDaily());
        daily.id = 'playZoneDaily';
        const games = [make('play-zone-daily', '🔎 확대 퀴즈', () => window.GalleryZoomQuiz.open(candidates(), { child: childNow() })),
            make('play-zone-daily', '🃏 짝 맞추기', () => window.GalleryMemory.open(candidates(), { child: childNow() }))];
        const buttons = new Map([{ key: 'all', label: '전체' }, ...KINDS].map(k =>
            [k.key, make('category-pill play-zone-pill', k.label, () => { kind = k.key; redraw(); })]));
        host.replaceChildren(title, daily, ...games, ...buttons.values());
        return { host, starts: [daily, ...games], buttons };
    }

    // items: 작가·분야까지만 고른 성장 작품. null이면(특별한 날 보기) 줄을 숨긴다. 고른 종류가 0개가 되면 여기서 「전체」로 돌린다.
    function render(items) {
        const host = document.getElementById('playZone');
        if (!items) reset();
        const counts = Object.fromEntries(KINDS.map(k => [k.key, (items || []).filter(k.test).length]));
        if (kind !== 'all' && !counts[kind]) reset();
        if (!host) return;
        host.hidden = !items;
        if (ui?.host !== host) ui = build(host);
        for (const [key, b] of ui.buttons) {
            const k = KINDS.find(one => one.key === key), on = key === kind;
            if (k) { b.textContent = `${k.label} ${counts[key]}`; b.disabled = !counts[key]; }
            b.classList.toggle('active', on); b.setAttribute('aria-pressed', String(on));
        }
        const none = !candidates().length;
        for (const b of ui.starts) b.disabled = none;
    }

    const isParent = () => ['아빠', '엄마'].includes(window.currentUserName);
    function childNow() {
        if (isParent()) return 'parent';
        try { return localStorage.getItem('currentUser') === 'daughter' ? 'daughter' : 'son'; } catch (e) { return 'son'; }
    }

    // 카드 왼쪽 아래 표시 묶음. 보일 것이 없으면 null
    function badges(item, child = childNow()) {
        const labels = KINDS.filter(k => k.test(item)).map(k => k.badge);
        if (window.GalleryPuzzle?.doneLevels(item.id, child).length) labels.push('🧩 완성');
        if (!labels.length) return null;
        const box = document.createElement('div'); box.className = 'card-play-badges';
        for (const label of labels) { const el = document.createElement('span'); el.textContent = label; box.append(el); }
        return box;
    }

    const candidates = () => (window.GalleryPuzzle ? (window.galleryData || []).filter(window.GalleryPuzzle.canPlay) : []);
    // 창 안에서 틀 수 있는 영상 파일일 때만 완성 뒤에 보여 준다
    const videoFor = item => (typeof window.isInlinePlayableVideo === 'function' && window.isInlinePlayableVideo(item.videoUrl) ? item.videoUrl : '');

    function openPuzzle(item, daily) {
        const options = { videoUrl: videoFor(item), onClose: redraw };
        if (daily) {
            const others = candidates().filter(one => one.id !== item.id);
            if (others.length) options.onNext = () => openPuzzle(others[Math.floor(Math.random() * others.length)], true);
            const saved = window.GalleryPuzzle.currentOf(childNow()), going = saved && others.find(one => one.id === saved.artId);
            if (going) options.resume = { title: going.title, go: () => openPuzzle(going, true) };
        }
        window.GalleryPuzzle.open(item, options);
    }
    function openDaily() {
        const list = candidates();
        const id = window.GalleryPuzzleCore?.pickDaily(list.map(item => item.id), window.getKstTodayYMD(), childNow());
        const item = list.find(one => one.id === id);
        if (item) openPuzzle(item, true);
    }
    function handleDeepLink() {
        const url = new URL(window.location.href);
        if (url.searchParams.get('play') !== 'puzzle') return;
        url.searchParams.delete('play'); window.history.replaceState(window.history.state, '', url);
        openDaily();
    }
    // 미술 스튜디오가 받는 작품 사진 주소(성장 아카이브 안의 경로만). 그리던 그림이 아이 것이므로 부모에게는 안 보인다
    function recolorHref(item, child = childNow()) {
        if (child === 'parent' || !String(item.imageUrl).startsWith(ARCHIVE)) return '';
        const query = new URLSearchParams({ user: child === 'daughter' ? 'minseo' : 'minsu', photo: item.imageUrl.slice(ARCHIVE.length) });
        return `../subjects/art/art_studio.html?${query}`;
    }
    // 작품 창의 「퍼즐로 맞추기」·「다시 색칠하기」 버튼
    function bindModal(item, available) {
        const b = document.getElementById('modalPuzzleBtn'), paint = document.getElementById('modalRecolorBtn');
        const on = !!available && !!window.GalleryPuzzle?.canPlay(item);
        if (b) { b.hidden = !on; b.onclick = on ? () => openPuzzle(item, false) : null; }
        const href = on ? recolorHref(item) : '';
        if (paint) { paint.hidden = !href; if (href) paint.href = href; else paint.removeAttribute('href'); }
    }

    window.GalleryPlayZone = Object.freeze({ KINDS, kindsOf, render, matches, reset, badges, openDaily, handleDeepLink, recolorHref, bindModal });
})();
