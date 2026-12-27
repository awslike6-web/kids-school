// 나만의 이야기책 화면 (책장 → 만들기 → 읽기) — 전역 window.MyStory (명세: docs/english_spec.md §10)
(function (root) {
  'use strict';
  const DATA = root.MY_STORY_L8, text = root.MyStoryText.create(DATA), { NAMES, HEAD, PRIZE } = root.MyStoryStore;
  const $ = id => document.getElementById(id);
  const PROXY = root.APP_CONFIG?.WORKER_PROXY_URL || 'https://minmin-notion.awslike6.workers.dev';
  const LOG_DB = root.APP_CONFIG?.STUDY_LOG_DB_ID || '37aa27115b688001b2ffe5e6c8f82ab2';
  const user = new URLSearchParams(location.search).get('user') || localStorage.getItem('currentChild') || localStorage.getItem('currentUser');
  const child = user === 'minseo' || user === 'daughter' ? 'minseo' : 'minsu';
  const parent = root.ArtReward.isParent(localStorage);
  let choice = { ...DATA.first }, step = 0, reading = null;

  async function notion(path, body) {
    const res = await fetch(`${PROXY}/v1/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) throw new Error(`노션 응답 ${res.status}`);
    return res.json();
  }
  async function query(prefix) {
    const titles = [];
    let cursor;
    do {
      const data = await notion(`databases/${LOG_DB}/query?force=true`, {
        page_size: 100, filter: { property: 'ID', title: { starts_with: prefix } }, ...(cursor && { start_cursor: cursor })
      });
      if (!Array.isArray(data.results)) throw new Error('노션 응답에 목록이 없습니다');
      titles.push(...data.results.map(row => (row.properties?.ID?.title || []).map(part => part.plain_text).join('')));
      cursor = data.has_more ? data.next_cursor : null;
    } while (cursor);
    return titles;
  }
  function append(title, code) {
    const at = new Date().toISOString(), memo = text.pages(text.decode(code)).map(text.script).join(' ');
    return notion('pages', {
      parent: { database_id: LOG_DB },
      properties: {
        ID: { title: [{ text: { content: title } }] },
        학생: { select: { name: NAMES[child] } },
        과목: { rich_text: [{ text: { content: '영어' } }] },
        입장: { date: { start: at } }, 퇴장: { date: { start: at } },
        오답리포트: { rich_text: [{ text: { content: `[나만의 이야기책] ${memo}` } }] },
        소요시간: { number: 1 }, 단어요정: { number: 0 }
      }
    });
  }
  const store = root.MyStoryStore.create({
    child, unit: DATA.unit, storage: localStorage, valid: code => Boolean(text.decode(code)), query, append,
    stamp: () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).replace(' ', 'T'),
    give: root.ArtReward.createGiver({ child, storage: localStorage, subject: '영어', grant: (...args) => root.MinminRewardGrant.grant(...args) })
  });

  const el = (tag, className, content) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  };
  const button = (className, content, onClick) => {
    const node = el('button', className, content);
    node.type = 'button';
    node.addEventListener('click', onClick);
    return node;
  };
  const figure = (one, className = '') => {
    const box = el('div', `story-pic ${className}`);
    box.innerHTML = root.MyStoryFigure.svg(one, text, text.item(one, 'name').en); // 블록 자료로만 만든 SVG
    return box;
  };
  /** 영어 한 줄: 고른 낱말에 색을 입힌다 */
  function english(parts) {
    const line = el('p', 'story-en');
    line.append(...parts.map(part => typeof part === 'string' ? part : el('mark', '', part.t)));
    return line;
  }
  const say = words => { if (typeof root.speakEnglish === 'function') root.speakEnglish(words); };
  const hush = () => { if (typeof root.stopFairyTTS === 'function') root.stopFairyTTS(); };

  function show(view) {
    hush();
    for (const id of ['storyShelf', 'storyMake', 'storyRead']) $(id).hidden = id !== view;
    root.scrollTo(0, 0);
  }
  function notice(message) {
    $('storyNotice').textContent = message;
    $('storyNotice').hidden = !message;
  }

  // ---------- 책장 ----------
  function openShelf() {
    const books = store.books();
    $('storyCount').textContent = books.length ? `${books.length}권` : '';
    $('storyEmpty').hidden = books.length > 0;
    $('storyBooks').replaceChildren(...books.map(book => {
      const one = text.decode(book.code), card = button('story-book', '', () => openBook(one));
      card.append(figure(one), el('strong', '', `Find ${text.item(one, 'name').en}!`),
        el('span', '', book.unsent ? '이 기기에만 있어요' : `${Number(book.at.slice(5, 7))}월 ${Number(book.at.slice(8, 10))}일`));
      return card;
    }));
    show('storyShelf');
  }

  // ---------- 만들기 ----------
  const stepLines = () => [
    () => text.pages(choice)[0].lines, () => [text.looks(choice)], () => [text.clothes(choice)],
    () => [text.extras(choice) || { en: ['No glasses, no cap.'], ko: '안경도 모자도 안 썼어요.' }]
  ][step]();
  function renderMake() {
    const { title, keys } = DATA.steps[step], last = step === DATA.steps.length - 1;
    $('makeStep').textContent = `${step + 1} / ${DATA.steps.length}  ${title}`;
    $('makeFigure').replaceChildren(figure(choice));
    $('makeLines').replaceChildren(...stepLines().flatMap(line => [english(line.en), el('p', 'story-ko', line.ko)]));
    $('makeBlocks').replaceChildren(...keys.filter(key => text.asked(choice, key)).map(key => {
      const group = el('div', 'story-group'), row = el('div', 'story-blocks');
      group.setAttribute('role', 'group');
      group.setAttribute('aria-label', DATA.parts[key].ko);
      row.append(...DATA.parts[key].items.map(item => {
        const block = button('story-block', '', () => pick(key, item));
        block.setAttribute('aria-pressed', String(choice[key] === item.id));
        block.dataset.pick = `${key}.${item.id}`;
        if (item.hex) { const dot = el('i', 'story-dot'); dot.style.background = item.hex; block.append(dot); }
        block.append(el('b', '', item.en), el('small', '', item.ko));
        return block;
      }));
      group.append(el('h3', '', DATA.parts[key].ko), row);
      return group;
    }));
    $('makePrev').textContent = step ? '이전' : '책장으로';
    $('makeNext').textContent = last ? '책 완성!' : '다음';
  }
  function pick(key, item) {
    choice = { ...choice, [key]: item.id };
    renderMake();
    $('makeBlocks').querySelector(`[data-pick="${key}.${item.id}"]`)?.focus({ preventScroll: true });
    say(item.en);
  }
  function openMake() {
    choice = { ...DATA.first };
    step = 0;
    show('storyMake');
    renderMake();
  }
  function moveStep(by) {
    if (step + by < 0) return openShelf();
    if (step + by >= DATA.steps.length) return finish();
    hush();
    step += by;
    renderMake();
    root.scrollTo(0, 0);
  }

  /** 완성: 책은 바로 펼치고, 저장 결과는 책 위에 한 줄로 알린다 */
  async function finish() {
    const code = text.encode(choice);
    openBook(text.decode(code));
    const opened = reading, tell = message => { if (reading === opened) $('readMessage').textContent = message; };
    if (parent) return tell('부모님 계정이라 책장에는 넣지 않았어요.');
    tell('책장에 넣고 있어요…');
    try {
      const { same, saved, prize } = await store.add(code);
      if (same) return tell('똑같은 책이 책장에 이미 있어요. 다른 친구도 만들어 봐요!');
      if (!saved) return tell('인터넷이 연결되면 책장에 올릴게요. 책은 이 기기에 있어요.');
      tell(`책장에 넣었어요! ${prizeText(prize)}`.trim());
      if (typeof root.fairyPraise === 'function' && prize === 'paid') root.fairyPraise();
    } catch (error) {
      console.warn('[이야기책] 저장 실패', error);
      tell('이 기기에 책을 저장하지 못했어요. 저장 공간을 확인해 주세요.');
    } finally {
      if (!$('storyShelf').hidden) openShelf(); // 기다리는 사이 책장으로 돌아갔으면 새 책이 보이게
    }
  }
  const prizeText = prize => prize === 'paid' ? `${root.ArtReward.CHILDREN[child].prize} ${PRIZE}개를 받았어요.`
    : prize === 'queued' ? '보상은 인터넷이 연결되면 들어가요.' : prize === 'failed' ? '보상은 다음에 열 때 다시 넣을게요.' : '';

  // ---------- 읽기 ----------
  function openBook(one) {
    reading = { choice: one, pages: text.pages(one), at: 0, lineup: text.lineup(one), found: false };
    $('readMessage').textContent = '';
    show('storyRead');
    renderPage();
  }
  function renderPage() {
    const { pages, at, lineup, found } = reading, page = pages[at], find = page.kind === 'find';
    const lines = find && found ? [page.yes] : page.lines;
    $('readTitle').textContent = page.title;
    $('readPic').className = find ? 'story-lineup' : `story-scene is-${page.kind}`;
    $('readPic').replaceChildren(...(find ? lineup.map((one, index) => {
      const card = button('story-suspect', '', () => guess(one, card));
      card.append(figure(one.choice), el('span', '', String(index + 1)));
      card.setAttribute('aria-label', `${index + 1}번 친구`);
      if (found) { card.disabled = true; card.classList.toggle('is-right', one.right); }
      return card;
    }) : [figure(reading.choice)]));
    $('readLines').replaceChildren(...lines.flatMap(line => [english(line.en), el('p', 'story-ko', line.ko)]),
      ...(find && !found ? [text.looks(reading.choice), text.clothes(reading.choice), text.extras(reading.choice)].filter(Boolean).map(line => english(line.en)) : []));
    $('readPage').textContent = `${at + 1} / ${pages.length}`;
    $('readPrev').disabled = at === 0;
    $('readNext').textContent = at === pages.length - 1 ? '책장으로' : '다음 쪽';
  }
  function guess(one, card) {
    if (one.right) {
      reading.found = true;
      $('readMessage').textContent = '';
      renderPage();
      return say(text.plain(reading.pages[reading.at].yes.en));
    }
    // 틀려도 경고 없이, 어디가 다른지 말해 준다
    card.classList.add('is-wrong');
    $('readMessage').textContent = `${root.MyStoryText.josa(DATA.parts[one.spot].ko, '이', '가')} 달라요. 문장을 다시 읽어 볼까요?`;
  }
  const readAloud = () => say([...$('readLines').querySelectorAll('.story-en')].map(line => line.textContent).join(' '));
  function turn(by) {
    if (reading.at + by >= reading.pages.length) return openShelf();
    hush();
    reading.at += by;
    $('readMessage').textContent = '';
    renderPage();
    root.scrollTo(0, 0);
  }

  async function start() {
    $('storyOwner').textContent = `${NAMES[child]}의 책장`;
    for (const [id, run] of [['storyNew', openMake], ['makePrev', () => moveStep(-1)], ['makeNext', () => moveStep(1)],
      ['makeListen', () => say(stepLines().map(line => text.plain(line.en)).join(' '))], ['readListen', readAloud],
      ['readPrev', () => turn(-1)], ['readNext', () => turn(1)], ['readShelf', openShelf]]) $(id).addEventListener('click', run);
    openShelf();
    notice('책장을 불러오고 있어요…');
    try {
      const prize = parent ? await store.load() : await store.sync();
      notice(prizeText(prize));
    } catch (error) {
      console.warn('[이야기책] 책장 읽기 실패', error);
      notice('책장을 다 불러오지 못했어요. 새 책은 만들 수 있어요.');
    }
    if (!$('storyShelf').hidden) openShelf();
  }
  root.MyStory = { start, HEAD };
  document.addEventListener('DOMContentLoaded', start);
})(window);
