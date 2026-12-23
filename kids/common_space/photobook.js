/**
 * photobook.js — 한 해 책을 화면에서 넘겨 보기 (photobook.html?year=2026)
 * - 쪽 그림과 안내는 서버 /api/family-media/book/{연도}에서 가족 키로 받는다. 기기에 저장하지 않는다.
 *   만들기·올리기·형식은 비공개인 관제탑 docs/family_media_spec.md §8, 화면은 docs/gallery_archive_spec.md §5-5.
 * - 영상 주소는 책에 없다. 특별한 날 목록(FamilyMedia.items)에서 찾으므로 링크가 바뀌어도 책을 다시 만들지 않는다.
 */
(() => {
  const NEAR = 2; // 앞뒤로 이만큼은 미리 받고, 두 배보다 멀어지면 그림을 놓아 기억 장치를 비운다
  const ZOOM = 2.2;

  /** 쪽 수 → 화면 한 칸에 놓을 쪽 번호들. 0번은 앞표지, 마지막은 뒤표지, 내지 1쪽은 오른쪽 면이다. null은 빈 면. */
  function slidesOf(count, two) {
    if (!two) return Array.from({ length: count }, (_, i) => [i]);
    const slides = [[0]];
    for (let left = 0; left < count - 1; left += 2) {
      const faces = [left || null, left + 1 < count - 1 ? left + 1 : null];
      if (faces.some((n) => n !== null)) slides.push(faces);
    }
    slides.push([count - 1]);
    return slides;
  }

  /** 지금 칸의 이름: 앞표지 · 12쪽 제목 · 12–13쪽 제목 · 뒤표지 */
  function labelOf(slide, pages) {
    const shown = slide.filter((n) => n !== null);
    if (shown[0] === 0) return '앞표지';
    if (shown[0] === pages.length - 1) return '뒤표지';
    const titles = [...new Set(shown.map((n) => pages[n].title).filter(Boolean))];
    return `${shown.join('–')}쪽${titles.length ? ` · ${titles.join(' / ')}` : ''}`;
  }

  /** 책의 영상 자리 → 특별한 날 목록에 지금 적힌 주소. 순서가 바뀌었을 수 있어 버튼 글로 먼저 찾는다. */
  function videoUrl(link, days) {
    const day = days.find((d) => d.id === link.event);
    if (!day) return '';
    const all = day.videos && day.videos.length ? day.videos : [{ url: day.videoUrl, text: day.videoBtnText }];
    const open = all.filter((v) => /^https?:\/\//.test((v && v.url) || ''));
    const hit = open.find((v) => link.text && v.text === link.text) || open[link.index];
    return hit ? hit.url : '';
  }

  window.PhotobookView = { slidesOf, labelOf, videoUrl };
  if (typeof document === 'undefined' || !document.getElementById('pbStage')) return;

  const $ = (id) => document.getElementById(id);
  const make = (tag, className) => Object.assign(document.createElement(tag), { className });
  const stage = $('pbStage');
  const wide = window.matchMedia('(min-aspect-ratio: 6/5)'); // 두 면이 나란히 들어가는 가로 화면
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const year = (/^\d{4}$/.exec(new URLSearchParams(location.search).get('year') || '') || [''])[0];

  let pages = [];
  let slides = [];
  let track = null;
  let at = 0; // 보고 있는 칸
  let expiresAt = 0;
  let pending = null;
  let opening = null;
  let settle = 0;

  function message(text) {
    const box = make('p', 'pb-message');
    box.textContent = text;
    stage.replaceChildren(box);
    $('pbBar').hidden = true;
  }

  // ── 받기 ──
  async function fetchBook() {
    const res = await window.FamilyMedia.request(`book/${year}`);
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    expiresAt = data.expiresAt || 0;
    return data.book;
  }

  /** 첫 목록을 받는 동안에도 CHANGE가 오므로 한 번만 연다 */
  function open() {
    if (!opening) opening = openBook().finally(() => { opening = null; });
    return opening;
  }

  async function openBook() {
    const state = await window.FamilyMedia.load();
    if (state !== 'ready') { // 가족 키가 바뀌었으면 펼쳐 둔 책도 거둔다
      const notice = window.FamilyMedia.createNotice();
      if (!notice) return;
      pages = [];
      track = null;
      if (zoom.open) closeZoom();
      stage.replaceChildren(notice);
      $('pbBar').hidden = true;
      return;
    }
    if (pages.length) return;
    try {
      const book = year ? await fetchBook() : null;
      if (!book || !book.pages.length) return message('이 해의 책은 아직 없어요.');
      pages = book.pages;
      document.title = `${book.title} ${book.subtitle || ''}`.trim();
      $('pbTitle').textContent = document.title;
      const wanted = Number((/^#p(\d{1,3})$/.exec(location.hash) || [])[1] || 0);
      build(Math.min(wanted, pages.length - 1));
    } catch (error) {
      console.warn('[책 불러오기 실패]', error);
      message('책을 불러오지 못했어요. 인터넷을 확인하고 새로 고침해 주세요.');
    }
  }

  /** 주소가 닫혔거나 그림이 안 열릴 때 주소만 새로 받는다. 여러 그림이 함께 실패해도 요청은 하나다. */
  function renew() {
    if (!pending) {
      pending = fetchBook().then((book) => {
        if (!book) return;
        if (book.pages.length !== pages.length) return location.reload();
        pages = book.pages;
        track.querySelectorAll('.pb-page.failed').forEach((box) => box.classList.remove('failed'));
        track.querySelectorAll('img').forEach((img) => img.removeAttribute('src'));
        loadNear();
      }).catch((error) => console.warn('[책 주소 새로 받기 실패]', error)).finally(() => { pending = null; });
    }
    return pending;
  }

  // ── 그리기 ──
  function pageBox(n, side) {
    const box = make('div', `pb-page ${side}${n === null ? ' blank' : ''}`);
    if (n === null) return box;
    const button = make('button', 'pb-open');
    button.type = 'button';
    const img = document.createElement('img');
    img.alt = pages[n].alt || pages[n].title || '';
    img.dataset.page = n;
    img.addEventListener('error', () => box.classList.add('failed'));
    button.append(img);
    button.addEventListener('click', (e) => (box.classList.contains('failed') ? renew() : openZoom(n, box, e)));
    box.append(button);
    for (const link of pages[n].links || []) {
      const url = videoUrl(link, window.FamilyMedia.items());
      if (!url) continue;
      const a = make('a', 'pb-video');
      Object.assign(a, { href: url, target: '_blank', rel: 'noopener noreferrer', title: '영상 보기' });
      a.setAttribute('aria-label', `${link.label} 영상 보기`);
      Object.assign(a.style, { left: `${link.x * 100}%`, top: `${link.y * 100}%`, width: `${link.w * 100}%`, height: `${link.h * 100}%` });
      box.append(a);
    }
    return box;
  }

  function build(page) {
    slides = slidesOf(pages.length, wide.matches);
    track = make('div', `pb-track${wide.matches ? ' two' : ''}`);
    for (const slide of slides) {
      const cell = make('div', 'pb-slide');
      slide.forEach((n, i) => cell.append(pageBox(n, slide.length === 2 ? ['left', 'right'][i] : '')));
      track.append(cell);
    }
    track.addEventListener('scroll', onScroll, { passive: true });
    stage.replaceChildren(track);
    $('pbRange').max = slides.length - 1;
    $('pbBar').hidden = false;
    at = slides.findIndex((s) => s.includes(page));
    new ResizeObserver(() => { if (track.isConnected) track.scrollLeft = at * track.clientWidth; }).observe(track);
    show();
    loadNear();
  }

  function loadNear() {
    track.querySelectorAll('.pb-slide').forEach((cell, i) => {
      const far = Math.abs(i - at);
      cell.inert = far > 0; // 안 보이는 쪽의 버튼에 초점이 가지 않게
      cell.querySelectorAll('img').forEach((img) => {
        if (far <= NEAR && !img.hasAttribute('src')) img.src = pages[img.dataset.page].image;
        if (far > NEAR * 2) img.removeAttribute('src');
      });
    });
  }

  function show() {
    $('pbLabel').textContent = labelOf(slides[at], pages);
    $('pbRange').value = at;
    $('pbRange').setAttribute('aria-valuetext', $('pbLabel').textContent);
    $('pbPrev').disabled = at === 0;
    $('pbNext').disabled = at === slides.length - 1;
  }

  function onScroll() {
    const now = Math.round(track.scrollLeft / track.clientWidth);
    if (now !== at && slides[now]) { at = now; show(); }
    clearTimeout(settle);
    settle = setTimeout(() => { // 넘기기가 멈춘 뒤에만 그림을 받고 주소를 고친다
      loadNear();
      const page = slides[at].find((n) => n !== null);
      history.replaceState(history.state, '', page ? `#p${page}` : location.pathname + location.search);
    }, 120);
  }

  function go(to, jump) {
    if (!track || !slides[to]) return;
    track.scrollTo({ left: to * track.clientWidth, behavior: jump || calm.matches ? 'instant' : 'smooth' });
  }

  // ── 크게 보기 ── 뒤로 가기로도 닫히게 기록을 하나 쌓는다
  const zoom = $('pbZoom');
  const area = $('pbZoomArea');

  function openZoom(n, box, event) {
    const rect = box.getBoundingClientRect();
    const touched = event.detail > 0; // 키보드로 열면 자리가 없어 위쪽 가운데부터 보여 준다
    const x = touched ? (event.clientX - rect.left) / rect.width : 0.5;
    const y = touched ? (event.clientY - rect.top) / rect.height : 0;
    const width = Math.round(rect.width * ZOOM);
    const img = $('pbZoomImage');
    img.onerror = () => { img.onerror = null; renew().then(() => { if (zoom.open) img.src = pages[n].image; }); };
    img.src = pages[n].image;
    img.alt = pages[n].alt || '';
    img.style.width = `${width}px`;
    img.style.height = `${Math.round(width * 297 / 210)}px`;
    history.pushState({ zoom: true }, '');
    zoom.showModal();
    area.scrollTo(width * x - area.clientWidth / 2, width * 297 / 210 * y - area.clientHeight / 2);
  }

  function closeZoom() { // 먼저 닫아, 빠르게 두 번 눌러도 뒤로 한 번만 간다
    if (!zoom.open) return;
    zoom.close();
    if (history.state && history.state.zoom) history.back();
  }
  $('pbZoomClose').addEventListener('click', closeZoom);
  zoom.addEventListener('cancel', (e) => { e.preventDefault(); closeZoom(); });
  window.addEventListener('popstate', () => { if (zoom.open) zoom.close(); });
  // 손가락은 원래 끌어서 움직인다. 마우스로도 끌 수 있게 한다
  area.addEventListener('pointerdown', (down) => {
    if (down.pointerType !== 'mouse' || down.button !== 0) return;
    const from = [area.scrollLeft + down.clientX, area.scrollTop + down.clientY];
    const move = (e) => {
      if (e.buttons) area.scrollTo(from[0] - e.clientX, from[1] - e.clientY);
      else window.removeEventListener('pointermove', move);
    };
    window.addEventListener('pointermove', move);
  });

  // ── 조작 ──
  $('pbPrev').addEventListener('click', () => go(at - 1));
  $('pbNext').addEventListener('click', () => go(at + 1));
  $('pbRange').addEventListener('input', (e) => go(Number(e.target.value), true));
  document.addEventListener('keydown', (e) => {
    if (zoom.open || e.target.id === 'pbRange' || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); go(at + (e.key === 'ArrowRight' ? 1 : -1)); }
  });
  wide.addEventListener('change', () => { if (track) build(slides[at].find((n) => n !== null)); });
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && track && expiresAt - Date.now() < 3600000) renew();
  });
  window.addEventListener(window.FamilyMedia.CHANGE, () => { if (!pages.length || window.FamilyMedia.state() !== 'ready') open(); });
  open();
})();
