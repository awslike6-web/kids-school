/* 🧸 촉감 공방 허브 (tactile-hub.js)
 * 시제품 장난감(vendor/*.html)을 원본 그대로 iframe 무대에 띄우고, 닫을 때 iframe을 지워
 * WebGL·오디오 자원을 돌려준다. 아이별로 연 횟수만 이 기기 localStorage에 센다(관찰용).
 * 계약: docs/tactile_toys_spec.md
 */
(function () {
  'use strict';

  var GROUPS = [
    { title: '🫧 말랑 촉감', toys: [
      { id: 'bapung-3d', icon: '🫧', title: '빅텐트 바풍', desc: '말랑 풍선을 크게 불고 톡!' },
      { id: 'slime-lab', icon: '🟣', title: '말랑 슬라임', desc: '쭉 늘리고 꾹 눌러요' },
      { id: 'slime-liquid', icon: '💧', title: '물 슬라임', desc: '흐물흐물 흘러내려요' },
      { id: 'clay-pudding', icon: '🍮', title: '점토 & 푸딩', desc: '꾹꾹 누르고 찰랑찰랑' }
    ] },
    { title: '⌨️ 키캡', toys: [
      { id: 'keycap-fidget', icon: '⌨️', title: '키캡 피젯 패드', desc: '딸깍딸깍 눌러 봐요' },
      { id: 'keycap-bingo', icon: '🎯', title: '키캡 빙고 3×3', desc: '키캡으로 빙고 한 줄!' }
    ] },
    { title: '🎵 포켓 악기', toys: [
      { id: 'kalimba', icon: '🎵', title: '포켓 칼림바', desc: '띵띵 맑은 소리 연주' },
      { id: 'beatpad', icon: '🥁', title: '포켓 비트패드', desc: '나만의 박자 찍기' },
      { id: 'synth', icon: '🎹', title: '포켓 신스', desc: '건반과 손잡이로 신기한 소리' }
    ] },
    { title: '🎨 만들기 공방', toys: [
      { id: 'pottery', icon: '🏺', title: '물레 도자기', desc: '빙글빙글 그릇 빚기' },
      { id: 'marbling', icon: '🌀', title: '수조 마블링', desc: '물 위에 물감 무늬' },
      { id: 'impasto', icon: '🖌️', title: '꾸덕 유화', desc: '나이프로 물감을 두껍게' },
      { id: 'reveal-lab', icon: '🦴', title: '발굴 & 유리 닦기', desc: '붓으로 털고 유리를 닦아요' }
    ] }
  ];

  var COUNT_KEY = 'tactile_open_counts_v1';
  var groupsEl = document.getElementById('tactileGroups');
  var stage = document.getElementById('tactileStage');
  var titleEl = document.getElementById('tactileTitle');
  var backBtn = document.getElementById('tactileBack');
  var frame = null;
  var openToyId = '';

  function storageGet(key) {
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }

  function storageSet(key, value) {
    try { localStorage.setItem(key, value); } catch (e) { /* 저장이 막혀도 놀이는 그대로 */ }
  }

  function currentUser() {
    var user = storageGet('currentUser') || 'son';
    var name = storageGet('currentUserName') || '';
    if (user === 'daughter' || name === '민서') return 'daughter';
    return 'son';
  }

  function localDate() {
    var d = new Date();
    var mm = String(d.getMonth() + 1).padStart(2, '0');
    var dd = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + mm + '-' + dd;
  }

  function readCounts() {
    try {
      var all = JSON.parse(storageGet(COUNT_KEY) || '{}');
      return (all && typeof all === 'object') ? all : {};
    } catch (e) { return {}; }
  }

  function bumpCount(toyId) {
    var all = readCounts();
    var user = currentUser();
    var mine = all[user] || {};
    var row = mine[toyId] || { n: 0, last: '' };
    row.n += 1;
    row.last = localDate();
    mine[toyId] = row;
    all[user] = mine;
    storageSet(COUNT_KEY, JSON.stringify(all));
  }

  function findToy(toyId) {
    for (var g = 0; g < GROUPS.length; g++) {
      for (var t = 0; t < GROUPS[g].toys.length; t++) {
        if (GROUPS[g].toys[t].id === toyId) return GROUPS[g].toys[t];
      }
    }
    return null;
  }

  function render() {
    var mine = readCounts()[currentUser()] || {};
    groupsEl.textContent = '';
    GROUPS.forEach(function (group) {
      var section = document.createElement('section');
      section.className = 'tc-group';
      var h = document.createElement('h2');
      h.className = 'tc-group-title';
      h.textContent = group.title;
      var grid = document.createElement('div');
      grid.className = 'tc-grid';
      group.toys.forEach(function (toy) {
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'tc-card';
        btn.dataset.toy = toy.id;
        var n = mine[toy.id] ? mine[toy.id].n : 0;
        btn.innerHTML =
          (n > 0 ? '<span class="tc-count">🔁 ' + n + '</span>' : '') +
          '<span class="tc-icon"></span><span class="tc-title"></span><span class="tc-desc"></span>';
        btn.querySelector('.tc-icon').textContent = toy.icon;
        btn.querySelector('.tc-title').textContent = toy.title;
        btn.querySelector('.tc-desc').textContent = toy.desc;
        btn.addEventListener('click', function () { openToy(toy.id, true); });
        grid.appendChild(btn);
      });
      section.appendChild(h);
      section.appendChild(grid);
      groupsEl.appendChild(section);
    });
  }

  function openToy(toyId, pushHistory) {
    var toy = findToy(toyId);
    if (!toy) return;
    closeToy();
    openToyId = toyId;
    bumpCount(toyId);
    titleEl.textContent = toy.icon + ' ' + toy.title;
    frame = document.createElement('iframe');
    frame.className = 'tc-frame';
    frame.title = toy.title;
    frame.setAttribute('allow', 'autoplay; fullscreen');
    frame.src = 'vendor/' + toy.id + '.html';
    stage.appendChild(frame);
    stage.hidden = false;
    document.body.classList.add('tc-open');
    if (pushHistory) {
      try { history.pushState({ tactileToy: toyId }, ''); } catch (e) { /* 기록이 막혀도 버튼으로 닫힌다 */ }
    }
  }

  function closeToy() {
    if (frame) {
      // about:blank로 먼저 비워 3D 문맥·소리를 끊고 요소를 지운다.
      try { frame.src = 'about:blank'; } catch (e) { /* 무시 */ }
      frame.remove();
      frame = null;
    }
    if (openToyId) {
      openToyId = '';
      stage.hidden = true;
      document.body.classList.remove('tc-open');
      render();
    }
  }

  backBtn.addEventListener('click', function () {
    if (history.state && history.state.tactileToy) history.back();
    else closeToy();
  });

  // 폰 뒤로 가기 버튼도 공방으로 돌아오게 한다.
  window.addEventListener('popstate', function () {
    if (openToyId) closeToy();
  });

  if (currentUser() === 'son') {
    document.body.className = 'theme--arcade';
    document.getElementById('tactileSubtitle').textContent = '딸깍 키캡, 비트패드, 물레 공방! 손맛 좋은 장난감을 골라 봐';
  }

  render();
})();
