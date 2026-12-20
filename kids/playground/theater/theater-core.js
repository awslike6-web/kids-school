// kids/playground/theater/theater-core.js — 🎬 미니 극장 목록 부품 (화면 없음, 전역 window.MiniTheater.Core)
// 명세: docs/mini_theater_spec.md. 노션 「미니 극장」 행을 읽어 아이별 상영 목록을 고른다.
// 주소 해석은 단원 영상 부품(VideoUnit.parseYouTubeId)을 그대로 쓴다: video-unit.js를 먼저 싣는다.
(function (root) {
  'use strict';

  var PER_CATEGORY = 5;
  var LISTS_PER_CATEGORY = 3; // 재생목록은 며칠에 걸쳐 보므로 낱개 영상과 따로 센다
  var TOTAL = 20;
  var CACHE_KEY = 'MINMIN_THEATER_V1';
  var BLOCKED_KEY = 'MINMIN_THEATER_BLOCKED';
  var PROGRESS_KEY = 'MINMIN_THEATER_PROGRESS';
  var ADULTS = ['아빠', '엄마', '어른', 'admin'];

  // key = 노션 「카테고리」 선택지 원문. tabs = 아이 화면의 탭, also = 탭 없이 「전체」에만 나와도 되는 공통 영상.
  // 둘 다 아니면 「대상」에 아이가 적혀 있어도 보이지 않는다 (민수 화면에 댄스·만들기가 섞이는 실수 방지).
  var CHILDREN = {
    minseo: {
      name: '민서',
      theme: 'theme--slime',
      tabs: [
        { key: '댄스', icon: '💃', label: '댄스' },
        { key: '만들기', icon: '🫧', label: '만들기' },
        { key: '자연', icon: '🐙', label: '자연·동물' },
        { key: '생활', icon: '💛', label: '생활·마음' },
        { key: '영어', icon: '🌐', label: '영어' }
      ],
      also: ['과학', '사회', '수학']
    },
    minsu: {
      name: '민수',
      theme: 'theme--arcade',
      tabs: [
        { key: '과학', icon: '🔬', label: '과학·실험' },
        { key: '사회', icon: '🏛️', label: '사회·역사' },
        { key: '수학', icon: '📐', label: '수학·원리' },
        { key: '영어', icon: '🌐', label: '영어·상식' }
      ],
      also: ['자연', '생활']
    }
  };

  // 지금 아이와 어른 여부. 아이는 자기 목록만, 어른(관리자·검수)만 두 목록을 바꿔 볼 수 있다.
  function resolveViewer(storage) {
    var get = function (key) {
      try { return storage.getItem(key) || ''; } catch (e) { return ''; }
    };
    var user = get('currentUser');
    var name = get('currentUserName');
    var adult = user === 'admin' || ADULTS.indexOf(name) >= 0;
    var child = user === 'daughter' || (user !== 'son' && (name === '민서' || get('currentChild') === 'minseo'))
      ? 'minseo' : 'minsu';
    return { child: child, adult: adult };
  }

  function text(prop, kind) {
    var list = prop && prop[kind];
    if (!Array.isArray(list)) return '';
    return list.map(function (t) { return t.plain_text || ''; }).join('').trim();
  }

  function kstDate(iso) {
    var ms = Date.parse(iso || '');
    if (!isFinite(ms)) return '';
    var d = new Date(ms + 9 * 3600000);
    var p2 = function (n) { return String(n).padStart(2, '0'); };
    return d.getUTCFullYear() + '-' + p2(d.getUTCMonth() + 1) + '-' + p2(d.getUTCDate());
  }

  // 등록일이 비면 노션 생성일(KST)로 본다
  function readDate(prop, createdTime) {
    var start = prop && prop.date && prop.date.start;
    if (/^\d{4}-\d{2}-\d{2}$/.test(start || '')) return start;
    return kstDate(start) || kstDate(createdTime);
  }

  // 「대상」은 multi_select, 손으로 바꿔 select가 되어도 읽는다
  function readTargets(prop) {
    if (prop && Array.isArray(prop.multi_select)) return prop.multi_select.map(function (o) { return o.name; });
    return prop && prop.select ? [prop.select.name] : [];
  }

  // 재생목록 주소(playlist?list=…, watch?v=…&list=…)의 목록 번호. 채널이 만든 목록만 받는다.
  // 유튜브가 그때그때 추천을 섞어 만드는 목록(RD…)과 혼자만 보는 목록(WL·LL)은 받지 않는다.
  function parsePlaylistId(url) {
    var u;
    try { u = new URL(String(url || '').trim()); } catch (e) { return ''; }
    if (!/^((www|m|music)\.)?youtube(-nocookie)?\.com$|^youtu\.be$/.test(u.hostname)) return '';
    var list = u.searchParams.get('list') || '';
    return /^(PL|UU|OLAK5uy_)[\w-]{10,}$/.test(list) ? list : '';
  }

  function rowsToItems(results) {
    if (!Array.isArray(results)) return [];
    var items = [];
    results.forEach(function (row) {
      var p = row && row.properties;
      if (!p || !p['노출'] || p['노출'].checkbox !== true) return;
      var url = p['영상URL'] && p['영상URL'].url;
      var video = root.VideoUnit.parseYouTubeId(url);
      var list = parsePlaylistId(url);
      if (!video && !list) return;
      var item = {
        id: list || video,
        title: text(p['제목'], 'title') || '제목 없는 영상',
        targets: readTargets(p['대상']),
        category: (p['카테고리'] && p['카테고리'].select && p['카테고리'].select.name) || '',
        channel: text(p['채널명'], 'rich_text'),
        intro: text(p['한줄소개'], 'rich_text'),
        link: text(p['연계링크'], 'rich_text') || (p['연계링크'] && p['연계링크'].url) || '',
        date: readDate(p['등록일'], row.created_time),
        created: row.created_time || ''
      };
      if (list) { item.list = list; item.first = video || ''; } // first = 카드 사진으로 쓸 영상 (없으면 화면이 찾는다)
      items.push(item);
    });
    return items;
  }

  function byNewest(a, b) {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1;
    if (a.created !== b.created) return a.created < b.created ? 1 : -1;
    return 0;
  }

  // 아이에게 보일 목록: 대상·카테고리로 거르고, 최신순으로 카테고리당 5개·전체 20개만 남긴다.
  // 재생목록은 카테고리당 3개까지 맨 앞에 둔다 (새 낱개 영상에 밀려 보던 목록이 사라지지 않게).
  // 못 트는 영상(blocked)은 개수를 세기 전에 빼서 그 자리를 다음 영상이 채운다.
  function pick(items, childKey, blocked) {
    var child = CHILDREN[childKey];
    if (!child || !Array.isArray(items)) return [];
    var allowed = child.tabs.map(function (t) { return t.key; }).concat(child.also);
    var count = {};
    var seen = {};
    (blocked || []).forEach(function (id) { seen[id] = true; });
    return items.filter(function (item) {
      return item.targets.indexOf(child.name) >= 0 && allowed.indexOf(item.category) >= 0;
    }).sort(function (a, b) {
      return (b.list ? 1 : 0) - (a.list ? 1 : 0) || byNewest(a, b);
    }).filter(function (item) {
      var slot = (item.list ? '목록:' : '') + item.category;
      if (seen[item.id] || (count[slot] || 0) >= (item.list ? LISTS_PER_CATEGORY : PER_CATEGORY)) return false;
      seen[item.id] = true;
      count[slot] = (count[slot] || 0) + 1;
      return true;
    }).slice(0, TOTAL);
  }

  // 영상이 있는 탭만 보인다 (눌렀는데 텅 빈 칸이 나오지 않게)
  function tabsFor(list, childKey) {
    return CHILDREN[childKey].tabs.filter(function (tab) {
      return list.some(function (item) { return item.category === tab.key; });
    });
  }

  // 연계링크는 공부방 안 주소만 받는다. appRoot = 이 화면이 놓인 공부방 맨 위 주소(끝 '/').
  function safeLink(link, appRoot) {
    var raw = String(link || '').trim();
    if (!raw) return '';
    var deploy = 'https://awslike6-web.github.io/kids-school/';
    if (raw.indexOf(deploy) === 0) raw = raw.slice(deploy.length);
    try {
      var url = new URL(raw, appRoot);
      return url.href.indexOf(appRoot) === 0 && url.href !== appRoot ? url.href : '';
    } catch (e) {
      return '';
    }
  }

  function buildQuery() {
    return {
      page_size: 100,
      filter: { property: '노출', checkbox: { equals: true } },
      sorts: [
        { property: '등록일', direction: 'descending' },
        { timestamp: 'created_time', direction: 'descending' }
      ]
    };
  }

  function readCache(storage) {
    try {
      var data = JSON.parse(storage.getItem(CACHE_KEY));
      return data && Array.isArray(data.items) && data.items.length ? data.items : null;
    } catch (e) {
      return null;
    }
  }

  function writeCache(storage, items) {
    try {
      if (items.length) storage.setItem(CACHE_KEY, JSON.stringify({ savedAt: root.VideoUnit.kstNow(), items: items }));
      else storage.removeItem(CACHE_KEY);
    } catch (e) { /* 저장이 막혀도 이번 화면은 그대로 보인다 */ }
  }

  // 저장해 둔 목록을 먼저 넘기고(onItems) 노션을 새로 읽는다.
  // 돌려주는 값: 'notion'(새로 읽음) | 'cache'(못 읽어 저장본 유지) | 'none'(보일 것이 없음)
  function load(options) {
    var storage = options.storage;
    var cached = readCache(storage);
    if (cached) options.onItems(cached);
    if (!options.databaseId) return Promise.resolve(cached ? 'cache' : 'notion');
    // force: 부모가 폰에서 「노출」을 바꾸면 바로 보이게 Worker 캐시를 건너뛴다 (Worker가 지우고 노션에 넘긴다)
    var url = options.workerUrl + '/v1/databases/' + options.databaseId + '/query?force=true';
    return options.fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(buildQuery()),
      familyAuthSilent: true // 아이 화면에 가족 키 입력창을 띄우지 않는다
    }).then(function (res) {
      if (!res || !res.ok) throw new Error('HTTP ' + (res ? res.status : 'ERR'));
      return res.json();
    }).then(function (json) {
      if (!json || !Array.isArray(json.results)) throw new Error('목록 형식이 다릅니다');
      var fresh = rowsToItems(json.results);
      writeCache(storage, fresh);
      if (!cached || JSON.stringify(cached) !== JSON.stringify(fresh)) options.onItems(fresh);
      return 'notion';
    }).catch(function () {
      return cached ? 'cache' : 'none';
    });
  }

  // 유튜브 오류 번호: 영상 자체의 문제면 'skip'(숨기고 다음 영상), 화면·연결 문제면 'stop'(안내)
  function errorAction(code) {
    return [2, 100, 101, 150].indexOf(Number(code)) >= 0 ? 'skip' : 'stop';
  }

  function readBlocked(session) {
    try {
      var list = JSON.parse(session.getItem(BLOCKED_KEY));
      return Array.isArray(list) ? list : [];
    } catch (e) {
      return [];
    }
  }

  function addBlocked(session, id) {
    var list = readBlocked(session);
    if (list.indexOf(id) < 0) list.push(id);
    try { session.setItem(BLOCKED_KEY, JSON.stringify(list)); } catch (e) { /* 이번 화면에서만 숨긴다 */ }
    return list;
  }

  // 재생목록을 어디까지 봤는지: {아이: {목록 번호: {v: 영상 번호, n: 몇 편째, of: 전체 편수}}}
  function readProgress(storage, childKey) {
    try {
      var mine = JSON.parse(storage.getItem(PROGRESS_KEY))[childKey];
      return mine && typeof mine === 'object' ? mine : {};
    } catch (e) {
      return {};
    }
  }

  // spot이 null이면 지운다 (끝까지 봤으니 다음에는 1편부터)
  function saveProgress(storage, childKey, list, spot) {
    try {
      var all = {};
      Object.keys(CHILDREN).forEach(function (key) { all[key] = readProgress(storage, key); });
      if (spot) all[childKey][list] = spot;
      else delete all[childKey][list];
      storage.setItem(PROGRESS_KEY, JSON.stringify(all));
    } catch (e) { /* 저장이 막히면 다음에 1편부터 본다 */ }
  }

  // 지금 영상 다음 것 (끝이면 처음으로, 하나뿐이면 null)
  function nextOf(list, id) {
    var at = list.findIndex(function (item) { return item.id === id; });
    var next = list[(at + 1) % (list.length || 1)];
    return next && next.id !== id ? next : null;
  }

  root.MiniTheater = root.MiniTheater || {};
  root.MiniTheater.Core = {
    PER_CATEGORY: PER_CATEGORY,
    LISTS_PER_CATEGORY: LISTS_PER_CATEGORY,
    TOTAL: TOTAL,
    CHILDREN: CHILDREN,
    resolveViewer: resolveViewer,
    parsePlaylistId: parsePlaylistId,
    rowsToItems: rowsToItems,
    pick: pick,
    tabsFor: tabsFor,
    safeLink: safeLink,
    buildQuery: buildQuery,
    load: load,
    errorAction: errorAction,
    readBlocked: readBlocked,
    addBlocked: addBlocked,
    readProgress: readProgress,
    saveProgress: saveProgress,
    nextOf: nextOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
