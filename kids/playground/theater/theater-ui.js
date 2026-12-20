// kids/playground/theater/theater-ui.js — 🎬 미니 극장 화면 (목록·탭·어른 미리보기)
// 명세: docs/mini_theater_spec.md. 노션에서 온 글자는 모두 textContent로만 넣는다.
(function () {
  'use strict';

  var Core = window.MiniTheater.Core;
  var VIEW_KEY = 'MINMIN_THEATER_VIEW';
  var ALL = '전체';
  var APP_ROOT = new URL('../../../', location.href).href;
  var $ = function (id) { return document.getElementById(id); };

  var viewer = Core.resolveViewer(localStorage);
  var child = viewer.child;
  var tab = ALL;
  var items = [];
  var status = 'loading'; // loading | ready | none
  var memoryBlocked = Core.readBlocked(sessionStorage);

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function currentList() {
    return Core.pick(items, child, memoryBlocked);
  }

  function shownList() {
    return currentList().filter(function (item) { return tab === ALL || item.category === tab; });
  }

  function toast(message) {
    var box = $('thToast');
    box.textContent = message;
    box.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { box.hidden = true; }, 3500);
  }

  var player = window.MiniTheater.createPlayer({
    stage: $('thStage'), frame: $('thFrame'), cover: $('thCover'),
    title: $('thNow'), info: $('thInfo'), close: $('thClose'), full: $('thFull'),
    shield: $('thShield'), seek: $('thSeek'), back10: $('thBack10'), skip10: $('thSkip10'),
    episodes: $('thEpisodes')
  }, {
    next: function (item) { return Core.nextOf(shownList(), item.id); },
    quizHref: function (item) { return Core.safeLink(item.link, APP_ROOT); },
    onBlocked: function (item) {
      memoryBlocked = Core.addBlocked(sessionStorage, item.id);
      toast(item.list ? '이 재생목록은 열 수 없어. 비공개 목록이면 어른이 「일부 공개」로 바꿔야 해!'
        : '이 영상은 공부방에서 재생할 수 없어. 다음 영상으로 넘어갈게!');
      render();
    },
    startAt: function (item) { return (Core.readProgress(localStorage, child)[item.list] || {}).v || ''; },
    onEpisode: function (item, spot) { Core.saveProgress(localStorage, child, item.list, spot); },
    onClosed: function () { render(); }
  });

  function chip(label, pressed, onClick) {
    var b = el('button', 'th-tab', label);
    b.type = 'button';
    b.setAttribute('aria-pressed', String(pressed));
    b.addEventListener('click', onClick);
    return b;
  }

  function renderPreview() {
    var box = $('thPreview');
    box.hidden = !viewer.adult;
    if (!viewer.adult) return;
    box.textContent = '';
    box.appendChild(el('span', '', '👀 미리보기'));
    Object.keys(Core.CHILDREN).forEach(function (key) {
      box.appendChild(chip(Core.CHILDREN[key].name, key === child, function () {
        child = key;
        tab = ALL;
        render();
      }));
    });
  }

  function renderTabs(list) {
    var box = $('thTabs');
    var tabs = Core.tabsFor(list, child);
    if (tab !== ALL && !tabs.some(function (t) { return t.key === tab; })) tab = ALL;
    box.textContent = '';
    box.hidden = tabs.length < 2;
    [{ key: ALL, label: '🍿 전체' }].concat(tabs.map(function (t) {
      return { key: t.key, label: t.icon + ' ' + t.label };
    })).forEach(function (t) {
      box.appendChild(chip(t.label, t.key === tab, function () { tab = t.key; render(); }));
    });
  }

  function iconOf(category) {
    var found = null;
    Object.keys(Core.CHILDREN).forEach(function (key) {
      Core.CHILDREN[key].tabs.forEach(function (t) { if (t.key === category) found = t; });
    });
    return found ? found.icon : '🎬';
  }

  // playlist?list=… 주소에는 영상 번호가 없어, 유튜브 공개 안내(oEmbed)에서 첫 영상 번호를 찾는다. 못 찾으면 종류 그림만 남는다.
  var listThumbs = {};
  function thumbVideo(item) {
    if (!item.list) return Promise.resolve(item.id);
    if (item.first) return Promise.resolve(item.first);
    if (!listThumbs[item.list]) {
      var page = 'https://www.youtube.com/playlist?list=' + item.list;
      listThumbs[item.list] = fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(page))
        .then(function (res) { return res.ok ? res.json() : {}; })
        .then(function (info) { return (/\/vi\/([\w-]{11})\//.exec(info.thumbnail_url) || [])[1] || ''; })
        .catch(function () { return ''; });
    }
    return listThumbs[item.list];
  }

  function listBadge(item) {
    var spot = Core.readProgress(localStorage, child)[item.list];
    return el('span', 'th-badge', spot ? '📚 ' + spot.n + ' / ' + spot.of + '편' : '📚 이어보기');
  }

  function card(item) {
    var b = el('button', 'th-card');
    b.type = 'button';
    var thumb = el('span', 'th-thumb');
    thumb.appendChild(el('span', 'th-thumb-icon', iconOf(item.category)));
    var img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.addEventListener('error', function () { img.remove(); }); // 사진이 막히면 종류 그림만 남는다
    // 지워졌거나 비공개인 영상은 유튜브가 폭 120짜리 회색 그림을 준다: 누르기 전에 조용히 숨긴다
    img.addEventListener('load', function () {
      if (img.naturalWidth > 120) return;
      if (item.list) { img.remove(); return; } // 한 편이 지워졌을 뿐, 목록은 볼 수 있다
      memoryBlocked = Core.addBlocked(sessionStorage, item.id);
      render();
    });
    thumbVideo(item).then(function (id) {
      if (id) img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
      else img.remove();
    });
    thumb.appendChild(img);
    if (item.list) thumb.appendChild(listBadge(item));
    thumb.appendChild(el('span', 'th-play', '▶'));
    b.appendChild(thumb);
    var body = el('span', 'th-body');
    body.appendChild(el('span', 'th-title', item.title));
    if (item.intro) body.appendChild(el('span', 'th-intro', item.intro));
    if (item.channel) body.appendChild(el('span', 'th-channel', item.channel));
    b.appendChild(body);
    b.addEventListener('click', function () { player.open(item); });
    return b;
  }

  function renderView() {
    var box = $('thView');
    box.hidden = child !== 'minsu';
    var rows = child === 'minsu' && localStorage.getItem(VIEW_KEY) === 'rows';
    $('thList').classList.toggle('is-rows', rows);
    box.textContent = rows ? '▦ 바둑판' : '☰ 목록';
    box.onclick = function () {
      try { localStorage.setItem(VIEW_KEY, rows ? 'grid' : 'rows'); } catch (e) { return; }
      renderView();
    };
  }

  function message(icon, text, retry) {
    var box = el('div', 'th-empty');
    box.appendChild(el('span', 'th-empty-icon', icon));
    box.appendChild(el('p', '', text));
    if (retry) {
      var b = el('button', 'th-btn th-btn-main', '🔄 다시 불러오기');
      b.type = 'button';
      b.addEventListener('click', start);
      box.appendChild(b);
    }
    return box;
  }

  function render() {
    document.body.className = Core.CHILDREN[child].theme + ($('thStage').hidden ? '' : ' th-open');
    renderPreview();
    renderTabs(currentList());
    renderView();
    var box = $('thList');
    box.textContent = '';
    var list = shownList();
    if (list.length) list.forEach(function (item) { box.appendChild(card(item)); });
    else if (status === 'loading') box.appendChild(message('🍿', '영상을 고르고 있어…'));
    else if (status === 'none') box.appendChild(message('📡', '영상 목록을 불러오지 못했어.', true));
    else box.appendChild(message('🎬', '아빠가 새 영상을 준비 중이야!'));
  }

  // 화면 확인용 예시 자료: 내 컴퓨터에서 ?sample=1 일 때만 (노션을 읽지 않는다)
  function sampleFetch() {
    var local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    var kind = local && new URLSearchParams(location.search).get('sample');
    if (!kind) return null;
    return function () {
      if (kind === 'empty') return Promise.resolve(new Response('{"results":[]}'));
      if (kind === 'fail') return Promise.reject(new Error('예시: 연결 실패'));
      return fetch(APP_ROOT + 'tests/fixtures/mini-theater/rows.json');
    };
  }

  function start() {
    var config = typeof APP_CONFIG !== 'undefined' ? APP_CONFIG : {};
    var sample = sampleFetch();
    status = 'loading';
    render();
    Core.load({
      storage: sample ? { getItem: function () { return null; }, setItem: function () {}, removeItem: function () {} } : localStorage,
      databaseId: sample ? 'sample' : config.THEATER_DB_ID,
      workerUrl: config.WORKER_PROXY_URL || 'https://minmin-notion.awslike6.workers.dev',
      fetch: sample || function (url, init) { return fetch(url, init); },
      onItems: function (fresh) { items = fresh; render(); }
    }).then(function (source) {
      status = source === 'none' ? 'none' : 'ready';
      render();
    });
  }

  $('thBack').href = '../../../lobby.html?user=' + child;
  start();
})();
