// 온가족 놀이 도장판 화면 — 전역 window.HaruPlay (명세: docs/haru_spec.md §9)
(function (root) {
  'use strict';
  const PLAYS = root.HARU_PLAYS, { NAMES, HEAD } = root.HaruPlayStore;
  const PLACE = { in: '집 안', out: '밖', both: '집 안·밖' };
  const $ = id => document.getElementById(id);
  const PROXY = root.APP_CONFIG?.WORKER_PROXY_URL || 'https://minmin-notion.awslike6.workers.dev';
  const LOG_DB = root.APP_CONFIG?.STUDY_LOG_DB_ID || '37aa27115b688001b2ffe5e6c8f82ab2';
  const user = new URLSearchParams(location.search).get('user') || localStorage.getItem('currentChild');
  const child = user === 'minsu' || user === 'son' ? 'minsu' : 'minseo';
  root.currentChild = child;
  const stores = {};
  let place = 'all', opened = null, busy = false;

  async function notion(path, body) {
    const res = await fetch(`${PROXY}/v1/${path}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal: AbortSignal.timeout(15000)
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

  function append(who, title, id) {
    const play = PLAYS.find(item => item.id === id), at = new Date().toISOString();
    const memo = play ? `[온가족 놀이] ${play.name} (하루 ${play.page})을 함께 했어요.` : '[온가족 놀이] 여덟 가지를 다 모아 가족 소원권 1장을 받았어요.';
    return notion('pages', {
      parent: { database_id: LOG_DB },
      properties: {
        ID: { title: [{ text: { content: title } }] },
        학생: { select: { name: NAMES[who] } },
        과목: { rich_text: [{ text: { content: '하루' } }] },
        입장: { date: { start: at } }, 퇴장: { date: { start: at } },
        오답리포트: { rich_text: [{ text: { content: memo } }] },
        소요시간: { number: 1 }, 단어요정: { number: 0 }
      }
    });
  }

  const kstStamp = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'medium' }).format(new Date()).replace(' ', 'T');
  const storeOf = who => stores[who] ||= root.HaruPlayStore.create({
    child: who, playIds: PLAYS.map(play => play.id), storage: localStorage, stamp: kstStamp,
    query, append: (title, id) => append(who, title, id), give: root.HaruReward.giverFor(who)
  });

  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };
  const dayText = day => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8, 10))}일`;

  function renderBoard() {
    const board = storeOf(child).board();
    $('playCount').textContent = `${board.count} / ${board.total}`;
    $('playBar').style.width = `${board.count / board.total * 100}%`;
    $('playGoal').textContent = board.wish ? '여덟 가지를 다 모아서 가족 소원권을 받았어요!' : '여덟 가지를 다 모으면 가족 소원권 1장!';
    $('playGrid').replaceChildren(...PLAYS.filter(play => place === 'all' || play.place === place || play.place === 'both').map(play => {
      const { times } = board.plays[play.id];
      const card = el('button', `play-card${times ? ' is-done' : ''}`);
      card.type = 'button';
      card.dataset.id = play.id;
      card.append(el('span', 'play-icon', play.icon), el('strong', 'play-name', play.name), el('span', 'play-place', PLACE[play.place]));
      if (times) card.append(el('span', 'play-stamp', times > 1 ? `${times}번` : '참 잘했어요'));
      card.addEventListener('click', () => openPlay(play));
      return card;
    }));
  }

  function say(text, isError) {
    $('playMessage').textContent = text;
    $('playMessage').classList.toggle('is-error', Boolean(isError));
  }

  function openPlay(play) {
    opened = play;
    const { times, last } = storeOf(child).board().plays[play.id];
    $('playTitle').textContent = `${play.icon} ${play.name}`;
    $('playInfo').replaceChildren(...[['어디서', PLACE[play.place]], ['몇 명', play.people], ['준비물', play.items], ['책', `하루 ${play.page}`]]
      .flatMap(([key, value]) => [el('dt', '', key), el('dd', '', value)]));
    $('playSteps').replaceChildren(...play.steps.map(step => el('li', '', step)));
    $('playMore').textContent = play.more || '';
    $('playMore').hidden = !play.more;
    $('playCare').textContent = play.care;
    document.querySelectorAll('[data-who]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.who === child)));
    say(times ? `지금까지 ${times}번 놀았어요. 마지막은 ${dayText(last)}이에요.` : '');
    if (root.HaruReward.isParent()) say('부모님 계정에서는 놀이 방법만 볼 수 있어요. 도장은 아이 계정에서 찍어 주세요.');
    $('playDialog').showModal();
    $('playDialog').scrollTop = 0;
  }

  function closePlay() {
    if (typeof root.stopFairyTTS === 'function') root.stopFairyTTS();
    if ($('playDialog').open) $('playDialog').close();
  }

  function readAloud() {
    if (!opened || typeof root.speakFairyTTS !== 'function') return;
    root.speakFairyTTS([opened.name, ...opened.steps, opened.more, opened.care].filter(Boolean).join(' '));
  }

  /** 한 아이의 결과를 아이에게 보일 한 줄로 바꾼다 */
  function resultText(who, { fresh, prize, wish }) {
    const lines = [fresh ? `${NAMES[who]} 도장 쾅!` : `${NAMES[who]}는 이 놀이 도장을 오늘 이미 찍었어요.`];
    if (prize === 'paid') lines.push(`${root.ArtReward.CHILDREN[who].prize} ${root.HaruPlayStore.FIRST_PRIZE}개를 받았어요.`);
    if (wish === 'paid') lines.push('여덟 가지를 다 모아 가족 소원권 1장을 받았어요!');
    if (prize === 'queued' || wish === 'queued') lines.push('보상은 인터넷이 연결되면 들어가요.');
    if (prize === 'failed' || wish === 'failed') lines.push('보상은 다음에 이 화면을 열 때 다시 넣을게요.');
    return lines.join(' ');
  }

  async function stampNow() {
    if (busy || !opened || root.HaruReward.isParent()) return;
    const who = [...document.querySelectorAll('[data-who][aria-pressed="true"]')].map(button => button.dataset.who);
    if (!who.length) return say('같이 논 사람을 먼저 눌러 주세요.');
    const play = opened;
    busy = true;
    $('playStampBtn').disabled = true;
    say('도장을 찍고 있어요…');
    const lines = [], missed = [];
    let fresh = false;
    for (const name of who) {
      try {
        const result = await storeOf(name).stampPlay(play.id);
        fresh ||= result.fresh;
        lines.push(resultText(name, result));
      } catch (error) {
        console.warn('[놀이 도장] 저장 실패', error);
        missed.push(NAMES[name]);
      }
    }
    if (missed.length) lines.push(`${missed.join('·')} 도장은 아직 못 찍었어요. 인터넷을 확인하고 한 번 더 눌러 주세요.`);
    busy = false;
    $('playStampBtn').disabled = false;
    renderBoard();
    if (opened === play) say(lines.join('\n'), missed.length > 0);
    if (fresh && typeof root.fairyPraise === 'function') root.fairyPraise();
  }

  async function start() {
    $('playBack').href = `haru.html?user=${child}`;
    $('playOwner').textContent = `${NAMES[child]}의 도장판`;
    document.querySelectorAll('[data-place]').forEach(button => button.addEventListener('click', () => {
      place = button.dataset.place;
      document.querySelectorAll('[data-place]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
      renderBoard();
    }));
    document.querySelectorAll('[data-who]').forEach(button => button.addEventListener('click', () =>
      button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'))));
    $('playReadBtn').addEventListener('click', readAloud);
    $('playStampBtn').addEventListener('click', stampNow);
    $('playCloseBtn').addEventListener('click', closePlay);
    $('playDialog').addEventListener('cancel', closePlay);
    if (root.HaruReward.isParent()) $('playStampBtn').disabled = true;
    renderBoard();
    try {
      await storeOf(child).load();
      renderBoard();
      $('playNotice').hidden = true;
      if (root.HaruReward.isParent() || busy) return;
      busy = true; // 마저 넣는 동안 도장 단추와 겹치지 않게
      try {
        const { wish } = await storeOf(child).resume();
        if (wish === 'paid') root.MinminRewardGrant.toast('가족 소원권 1장을 받았어요!', { duration: 4000 });
        renderBoard();
        // 이 화면에서 같이 찍어 준 다른 아이의 남은 보상도 챙긴다
        const other = storeOf(child === 'minsu' ? 'minseo' : 'minsu');
        if (other.hasPending()) { await other.load(); await other.resume(); }
      } catch (error) { console.warn('[놀이 도장] 남은 보상은 다음에 다시 넣습니다.', error); } finally { busy = false; }
    } catch (error) {
      console.warn('[놀이 도장] 불러오기 실패', error);
      $('playNotice').textContent = '도장판을 불러오지 못했어요. 놀이 방법은 볼 수 있어요. 인터넷을 확인하고 화면을 새로 열어 주세요.';
      $('playNotice').hidden = false;
    }
  }

  root.HaruPlay = { start };
  document.addEventListener('DOMContentLoaded', start);
})(window);
