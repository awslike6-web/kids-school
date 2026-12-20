// kids/playground/theater/theater-player.js — 🎬 미니 극장 재생 무대 (전역 window.MiniTheater.createPlayer)
// 명세: docs/mini_theater_spec.md §4. 유튜브 추천·바깥 이동을 막으려고
//  ① 끝나거나 멈추면 우리 덮개로 가리고 ② 유튜브 조작 단추를 끄고(추천 묶음 단추가 그 안에 있다) 우리 단추를 쓰고
//  ③ 영상이 흐르는 동안 투명 막(shield)을 씌우고 ④ 전체 화면도 무대째 키우고(덮개·막이 그대로 남음)
//  ⑤ iframe sandbox에서 새 창·바깥 이동 허가를 뺀다.
(function (root) {
  'use strict';

  var READY_LIMIT_MS = 10000;
  var PAUSE_COVER_MS = 600; // 재생 위치를 옮길 때도 잠깐 '멈춤' 신호가 와서 조금 기다린다
  var POLL_MS = 500;
  var ENDED = 0, PLAYING = 1, PAUSED = 2;

  // els: {stage, frame, shield, cover, title, info, close, full, seek, back10, skip10, episodes}
  // hooks: {next(item) → item|null, quizHref(item) → 주소|'', onBlocked(item), onClosed(),
  //         startAt(item) → 이어 볼 영상 번호|'', onEpisode(item, {v, n, of}|null)}
  // item.list가 있으면 재생목록이다: 한 재생기 안에서 유튜브가 다음 편으로 넘기고, 끝 신호(0)는 마지막 편에서만 온다.
  root.MiniTheater.createPlayer = function (els, hooks) {
    var turn = 0;          // 영상을 바꿀 때마다 늘려, 지난 영상의 늦은 신호를 버린다
    var player = null;
    var current = null;
    var readyTimer = 0;
    var pauseTimer = 0;
    var pollTimer = 0;
    var lastTime = 0;
    var episodes = [];     // 재생목록의 영상 번호들 (낱개 영상이면 빈 배열)
    var at = 0;            // 지금 몇 번째 편인지 (0부터)
    var played = false;    // 이번에 연 목록에서 한 편이라도 나왔는지

    function button(label, primary, onClick) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'th-btn' + (primary ? ' th-btn-main' : '');
      b.textContent = label;
      b.addEventListener('click', onClick);
      return b;
    }

    function cover(message, buttons) {
      els.cover.textContent = '';
      var p = document.createElement('p');
      p.textContent = message;
      els.cover.appendChild(p);
      buttons.filter(Boolean).forEach(function (b) { els.cover.appendChild(b); });
      els.cover.hidden = false;
    }

    function nextButton(primary) {
      var next = hooks.next(current);
      return next && button('📺 다음 영상', primary, function () { play(next); });
    }

    function homeButton() {
      return button('🏠 목록으로', false, requestClose);
    }

    function nextEpisodeButton() {
      return at + 1 < episodes.length && button('⏭ 다음 편', false, function () { goEpisode(at + 1); });
    }

    // 어느 편이든 눌러서 볼 수 있는 편 목록
    function renderEpisodes() {
      els.episodes.textContent = '';
      episodes.forEach(function (id, i) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'th-episode';
        b.setAttribute('aria-label', (i + 1) + '편 보기');
        var img = document.createElement('img');
        img.alt = '';
        img.loading = 'lazy';
        img.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg';
        var number = document.createElement('span');
        number.textContent = i + 1;
        b.append(img, number);
        b.addEventListener('click', function () { goEpisode(i); });
        els.episodes.appendChild(b);
      });
      els.episodes.hidden = episodes.length < 2;
      markEpisode('');
    }

    function markEpisode(title) {
      els.info.textContent = [(at + 1) + ' / ' + episodes.length + '편', title].filter(Boolean).join(' · ');
      Array.from(els.episodes.children).forEach(function (b, i) {
        if (i === at) b.setAttribute('aria-current', 'true');
        else b.removeAttribute('aria-current');
      });
    }

    function goEpisode(i) {
      at = i;
      markEpisode('');
      els.cover.hidden = true;
      els.stage.scrollTop = 0; // 아래쪽 편을 눌러도 영상이 보이게
      player.playVideoAt(i);
    }

    function playingIndex() {
      var i = player.getPlaylistIndex ? player.getPlaylistIndex() : -1;
      return Number.isInteger(i) && i >= 0 && i < episodes.length ? i : at;
    }

    function startList(item) {
      episodes = (player.getPlaylist && player.getPlaylist()) || [];
      if (!episodes.length) return; // 없거나 비공개인 목록: 곧 오류 신호가 온다
      at = Math.max(0, episodes.indexOf(hooks.startAt(item)));
      renderEpisodes();
      if (at) player.playVideoAt(at);
    }

    function onEpisodePlaying() {
      played = true;
      at = playingIndex();
      var data = player.getVideoData ? player.getVideoData() : null;
      markEpisode((data && data.title) || '');
      hooks.onEpisode(current, { v: episodes[at], n: at + 1, of: episodes.length });
    }

    function showEnded() {
      var item = current;
      if (item.list) hooks.onEpisode(item, null);
      var href = hooks.quizHref(item);
      var quiz = null;
      if (href) {
        quiz = document.createElement('a');
        quiz.className = 'th-btn';
        quiz.href = href;
        quiz.textContent = '✨ 관련 퀴즈 풀어볼래?';
      }
      cover(item.list ? '끝까지 다 봤어요! 🎉' : '다 봤어요! 🎉', [button(item.list ? '🔁 1편부터 다시' : '🔁 다시 보기', false, function () { play(item); }), nextButton(true), homeButton(), quiz]);
    }

    function showPaused() {
      cover('잠깐 쉬는 중 ⏸️', [button('▶ 이어서 보기', true, function () {
        els.cover.hidden = true;
        try { player.playVideo(); } catch (e) { play(current); }
      }), current.list ? nextEpisodeButton() : nextButton(false), homeButton(),
      document.fullscreenElement && button('⛶ 작게 보기', false, toggleFull)]);
    }

    // 접속이 안 되는 경우: 인터넷이 끊겼거나, 자유 시간이 다 되어 가디언이 유튜브 접속을 막은 때
    function showUnavailable() {
      var item = current;
      stopPlayer();
      cover('지금은 영상을 볼 수 없어. 자유 시간이 남았는지, 인터넷이 되는지 확인해 봐!', [
        button('🔄 다시 해보기', true, function () { play(item); }), homeButton()]);
    }

    function stopPlayer() {
      turn += 1;
      clearTimeout(readyTimer);
      clearTimeout(pauseTimer);
      clearInterval(pollTimer);
      els.shield.hidden = true;
      els.seek.value = els.seek.max = 0;
      lastTime = 0;
      if (player) {
        try { player.destroy(); } catch (e) { /* 이미 사라진 플레이어 */ }
      }
      player = null;
      episodes = [];
      at = 0;
      played = false;
      els.episodes.hidden = true;
      els.episodes.textContent = '';
      els.frame.textContent = '';
    }

    // 영상이 실제로 흐를 때만 막을 씌운다. 광고가 나오거나 ▶를 기다릴 때는 시간이 멈춰 있어
    // 막이 걷히고, 아이가 '광고 건너뛰기'나 ▶를 누를 수 있다.
    function poll() {
      var time = 0, length = 0;
      try { time = player.getCurrentTime() || 0; length = player.getDuration() || 0; } catch (e) { return; }
      els.shield.hidden = time <= lastTime;
      lastTime = time;
      if (document.activeElement === els.seek && els.seek.matches(':active')) return; // 끄는 중에는 건드리지 않는다
      els.seek.max = Math.floor(length);
      els.seek.value = Math.floor(time);
    }

    function seekTo(seconds) {
      if (!player || !player.seekTo || !Number(els.seek.max)) return;
      var to = Math.max(0, Math.min(Number(els.seek.max), seconds));
      lastTime = to;
      els.seek.value = to;
      player.seekTo(to, true);
      player.playVideo();
    }

    function onState(state) {
      clearTimeout(pauseTimer);
      if (state === PLAYING) {
        els.cover.hidden = true;
        if (episodes.length) onEpisodePlaying();
      } else if (state === ENDED) showEnded();
      else if (state === PAUSED) pauseTimer = setTimeout(showPaused, PAUSE_COVER_MS);
    }

    function onError(code) {
      if (root.MiniTheater.Core.errorAction(code) === 'stop') { showUnavailable(); return; }
      var bad = current;
      if (episodes.length) { // 목록에서 못 트는 편 하나는 건너뛰고 계속 본다
        at = playingIndex();
        els.episodes.children[at].disabled = true;
        if (at + 1 < episodes.length) { goEpisode(at + 1); return; }
        if (played) { showEnded(); return; }
        hooks.onEpisode(bad, null);
      }
      var next = hooks.next(bad);
      hooks.onBlocked(bad);
      if (next) play(next);
      else requestClose();
    }

    function buildFrame(item) {
      var frame = document.createElement('iframe');
      var query = new URLSearchParams(item.list ? { list: item.list } : {});
      Object.entries({
        enablejsapi: '1', rel: '0', playsinline: '1', autoplay: '1', controls: '0', disablekb: '1', fs: '0',
        origin: location.origin
      }).forEach(function (pair) { query.set(pair[0], pair[1]); });
      frame.src = 'https://www.youtube-nocookie.com/embed/' + (item.list ? 'videoseries' : item.id) + '?' + query;
      frame.title = item.title;
      frame.allow = 'autoplay; encrypted-media';
      frame.referrerPolicy = 'strict-origin-when-cross-origin';
      frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation');
      return frame;
    }

    function play(item) {
      stopPlayer();
      current = item;
      var mine = turn;
      var alive = function (fn) {
        return function (event) { if (mine === turn) fn(event); };
      };
      els.title.textContent = item.title;
      els.info.textContent = [item.channel, item.intro].filter(Boolean).join(' · ');
      cover('영상을 준비하고 있어 🍿', []);
      root.VideoUnit.loadYouTubeApi().then(alive(function () {
        var frame = buildFrame(item);
        els.frame.appendChild(frame);
        readyTimer = setTimeout(alive(showUnavailable), READY_LIMIT_MS);
        player = new root.YT.Player(frame, {
          events: {
            onReady: alive(function (event) {
              clearTimeout(readyTimer);
              pollTimer = setInterval(poll, POLL_MS);
              els.cover.hidden = true; // 소리 있는 자동 재생이 막힌 기기는 유튜브 ▶를 한 번 더 누른다
              try {
                if (item.list) startList(item);
                if (!at) event.target.playVideo();
              } catch (e) { /* ▶를 직접 누르면 된다 */ }
            }),
            onStateChange: alive(function (event) { onState(event.data); }),
            onError: alive(function (event) { clearTimeout(readyTimer); onError(event.data); })
          }
        });
      })).catch(alive(showUnavailable));
    }

    function teardown() {
      stopPlayer();
      current = null;
      els.stage.hidden = true;
      document.body.classList.remove('th-open');
      if (document.fullscreenElement) document.exitFullscreen().catch(function () {});
      hooks.onClosed();
    }

    // 폰의 뒤로 가기로도 무대만 닫히게, 열 때 방문 기록을 한 칸 쌓고 닫을 때 되돌린다
    function requestClose() {
      if (els.stage.hidden) return;
      if (history.state && history.state.theaterStage) history.back();
      else teardown();
    }

    function open(item) {
      els.stage.hidden = false;
      document.body.classList.add('th-open');
      if (!(history.state && history.state.theaterStage)) history.pushState({ theaterStage: true }, '');
      play(item);
      els.close.focus();
    }

    // 무대째 키우고, 폰은 가로로 눕힌다 (못 하는 기기는 조용히 넘어간다)
    function toggleFull() {
      if (document.fullscreenElement) { document.exitFullscreen().catch(function () {}); return; }
      els.stage.requestFullscreen().then(function () {
        return screen.orientation.lock('landscape');
      }).catch(function () {});
    }

    els.full.hidden = !els.stage.requestFullscreen;
    els.full.addEventListener('click', toggleFull);
    els.shield.addEventListener('click', function () { if (player) player.pauseVideo(); });
    els.seek.addEventListener('change', function () { seekTo(Number(els.seek.value)); });
    els.back10.addEventListener('click', function () { seekTo(lastTime - 10); });
    els.skip10.addEventListener('click', function () { seekTo(lastTime + 10); });
    document.addEventListener('fullscreenchange', function () {
      els.full.textContent = document.fullscreenElement ? '⛶ 작게 보기' : '⛶ 크게 보기';
    });
    els.close.addEventListener('click', requestClose);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && !document.fullscreenElement) requestClose();
    });
    window.addEventListener('popstate', function () {
      if (!els.stage.hidden) teardown();
    });

    return { open: open };
  };
})(window);
