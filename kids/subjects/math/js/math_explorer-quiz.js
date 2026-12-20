// 수학 단원 탐험관 공용 노션 퀴즈 배틀 (MathExplorerQuiz)
// 문제·보기·정답·해설은 노션 CURRICULUM_DB에서만 읽는다. 하드코딩한 대체 문제는 두지 않는다.
// 식별: 과목=수학 · 학년 · 단원 원문 equals · 구역=탐구퀴즈 (자연어 파싱 없음)
// 보기는 MathExplorer 틀의 choiceQuestion이 window.QuizChoices.arrange로 섞고 원래 번호로 채점한다.
(function (global) {
  'use strict';

  var DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  var DEFAULT_DB_ID = '3e8a27115b68806d94bfc81e9b3435fa';

  function joinPlainText(arr) {
    if (!Array.isArray(arr)) return '';
    return arr.map(function (r) { return r && typeof r.plain_text === 'string' ? r.plain_text : ''; }).join('');
  }

  function titleOf(props) {
    var keys = Object.keys(props);
    for (var i = 0; i < keys.length; i += 1) {
      var prop = props[keys[i]];
      if (prop && prop.type === 'title') return joinPlainText(prop.title).trim();
    }
    return '';
  }

  function richOf(props, name) {
    var prop = props[name];
    return prop && prop.type === 'rich_text' ? joinPlainText(prop.rich_text).trim() : '';
  }

  function selectOf(props, name) {
    var prop = props[name];
    return prop && prop.type === 'select' && prop.select && typeof prop.select.name === 'string' ? prop.select.name.trim() : '';
  }

  // 노션 페이지 목록 → 문항 배열 (DOM 없음, 시험 대상). 보기는 '보기 1~4' 칸의 줄 단위 배열 계약.
  // grade·unit(학년·단원 원문)은 5분 퀘스트 수학 단원 고르기가 단원별로 묶을 때 쓴다 (docs/quest_math_units_spec.md)
  function buildQuizFromPages(results) {
    if (!Array.isArray(results)) return [];
    var items = [];
    results.forEach(function (page) {
      var props = page && page.properties;
      if (!props) return;
      var q = richOf(props, '퀴즈 질문');
      var lines = richOf(props, '보기 1~4').split('\n')
        .map(function (line) { return line.trim(); })
        .filter(function (line) { return line.length > 0; });
      var ansProp = props['정답'];
      var ansNum = ansProp && typeof ansProp.number === 'number' ? ansProp.number : NaN;
      if (!q || lines.length < 2 || !Number.isInteger(ansNum) || ansNum < 1 || ansNum > lines.length) return;
      items.push({ id: page.id || '', title: titleOf(props), q: q, choices: lines, answerIndex: ansNum - 1, explain: richOf(props, '해설'), hint: richOf(props, '힌트'),
        grade: selectOf(props, '학년'), unit: richOf(props, '단원') });
    });
    items.sort(function (a, b) { return a.title.localeCompare(b.title, 'ko'); });
    return items;
  }

  // unit: 글자 하나 또는 배열(한 탐험관에 여러 단원 — 4-2 삼각형·사각형·다각형). 배열이면 단원 equals를 or로 묶는다.
  function unitFilter(unit) {
    if (!Array.isArray(unit)) return { property: '단원', rich_text: { equals: unit } };
    var any = [];
    for (var i = 0; i < unit.length; i += 1) any.push({ property: '단원', rich_text: { equals: unit[i] } });
    return any.length === 1 ? any[0] : { or: any };
  }

  function oneSource(grade, unitCond) {
    return {
      and: [
        { property: '과목', select: { equals: '수학' } },
        { property: '학년', select: { equals: grade } },
        unitCond,
        { property: '구역', select: { equals: '탐구퀴즈' } }
      ]
    };
  }

  // unit 배열의 원소가 { grade, unit } 객체면 학년이 섞인 조회(4-1 막대그래프 + 4-2 꺾은선그래프):
  // 출처마다 and 하나씩을 or로 묶는다(노션 중첩 두 단계 안). 글자·글자 배열은 지금 그대로.
  function buildQueryBody(grade, unit) {
    if (Array.isArray(unit) && unit.length && typeof unit[0] === 'object') {
      var any = [];
      for (var i = 0; i < unit.length; i += 1) {
        any.push(oneSource(unit[i].grade, { property: '단원', rich_text: { equals: unit[i].unit } }));
      }
      return { page_size: 100, filter: any.length === 1 ? any[0] : { or: any } };
    }
    return { page_size: 100, filter: oneSource(grade, unitFilter(unit)) };
  }

  function fetchQuiz(grade, unit) {
    var cfg = (typeof global.APP_CONFIG !== 'undefined' && global.APP_CONFIG) || {};
    var url = (cfg.WORKER_PROXY_URL || DEFAULT_PROXY) + '/v1/databases/' + (cfg.CURRICULUM_DB_ID || DEFAULT_DB_ID) + '/query';
    return fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildQueryBody(grade, unit)) })
      .then(function (res) {
        if (!res.ok) {
          var err = new Error('HTTP ' + res.status);
          err.status = res.status;
          throw err;
        }
        return res.json();
      })
      .then(function (data) { return buildQuizFromPages(data && data.results); });
  }

  // 노션 구간이 잠깐 끊기면 스스로 다시 시도한다(2026-12-18 「400 Bad origin」 사고). 기다리는 시간 수 = 다시 시도 횟수
  var RETRY_WAITS = [1500, 3500];
  // 화면 안내: 연결 끊김·가족 키 없음·등록된 문항 없음은 할 일이 서로 달라서 문구를 나눈다
  var FAIL_TEXT = {
    offline: '연결이 잠시 끊겼어요. 조금 뒤에 다시 눌러 주세요.',
    key: '가족 인증 키가 필요해요. 부모님께 키를 넣어 달라고 말해 주세요.',
    empty: '아직 준비된 퀴즈가 없어요. 다른 관을 먼저 해 볼까요?'
  };

  function failText(fail) { return FAIL_TEXT[fail] || FAIL_TEXT.offline; }
  function retryText(n, total) { return '연결이 잠깐 끊겨서 다시 불러오고 있어요… (' + n + '/' + total + ')'; }

  // → Promise<{ list, fail }> (fail: '' | 'offline' | 'key' | 'empty'). 거절(reject)하지 않는다.
  // opts(시험용·안내용): onRetry(지금 몇 번째, 모두 몇 번), wait(밀리초 → Promise)
  function loadQuiz(grade, unit, opts) {
    var o = opts || {};
    var total = RETRY_WAITS.length + 1;
    var wait = o.wait || function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };
    function attempt(n) {
      return fetchQuiz(grade, unit).then(function (list) {
        return { list: list, fail: list.length ? '' : 'empty' };
      }, function (err) {
        // 키 문제는 다시 시도해도 같고, 시도마다 키 입력 창이 또 뜬다
        if (err && (err.status === 401 || err.status === 403)) return { list: [], fail: 'key' };
        if (n >= total) return { list: [], fail: 'offline' };
        if (o.onRetry) o.onRetry(n + 1, total);
        return wait(RETRY_WAITS[n - 1]).then(function () { return attempt(n + 1); });
      });
    }
    return attempt(1);
  }

  // 한 판 = 안 푼 문항을 목록 순서대로 4개. 남은 것이 5개 이하면 전부 (1문제짜리 판을 만들지 않음)
  var ROUND = 4;
  function idOf(item, idx) { return item.id || item.title || String(idx); }
  function leftOf(list, solved) {
    return (list || []).filter(function (item, i) { return solved.indexOf(idOf(item, i)) === -1; });
  }
  function nextRound(list, solved) {
    var left = leftOf(list, solved);
    return left.length <= ROUND + 1 ? left : left.slice(0, ROUND);
  }

  // 판 진행 한 벌 (탐험관 공용 퀴즈와 합동과 대칭 퀴즈가 함께 씀). progress = MathExplorer.openProgress(...)
  // state.round는 판을 시작할 때만 정한다. 다시 그릴 때마다 계산하면 방금 푼 문제가 빠져 다음 문제를 건너뛴다.
  function startRound(state, progress) {
    state.round = nextRound(state.questions, progress.solved());
    state.idx = 0;
    state.session = {}; // 문항기록 회차: 판마다 새로 센다
    state.cheered = !state.round.length; // 이미 다 푼 퀴즈를 다시 열면 소리 없이
  }
  function keyOf(state, item) { return idOf(item, state.questions.indexOf(item)); }
  function totalText(state, progress) {
    var total = state.questions.length;
    return '모두 ' + total + '문제 중 ' + (total - leftOf(state.questions, progress.solved()).length) + '문제 풀었어요';
  }
  function roundView(state, progress) {
    var total = state.questions.length;
    var solved = progress.solved();
    var next = nextRound(state.questions, solved).length;
    // 맞히고 [다음 문제]를 누르지 않은 채 탭을 다녀왔으면 푼 문제는 건너뛴다
    while (state.idx < state.round.length && solved.indexOf(keyOf(state, state.round[state.idx])) !== -1) state.idx += 1;
    var over = state.idx >= state.round.length;
    return {
      over: over,
      item: over ? null : state.round[state.idx],
      counter: '문제 ' + (state.idx + 1) + ' / ' + state.round.length,
      totalText: totalText(state, progress),
      nextLabel: state.idx + 1 < state.round.length ? '다음 문제 ▶' : '한 판 끝내기 ▶',
      overText: next ? state.round.length + '문제 끝! 여기서 쉬어도 좋아요.' : total + '문제를 모두 풀었어요! 정말 멋져요!',
      againLabel: next ? '다음 ' + next + '문제 ▶' : '처음부터 다시',
      again: function () {
        if (!nextRound(state.questions, progress.solved()).length) progress.newLap(); // 다른 탭이 새 바퀴를 시작했을 수 있어 다시 본다
        startRound(state, progress);
      }
    };
  }

  // opts: { grade: '5-2', unit: '4. 소수의 곱셈'(또는 단원 글자 배열, 또는 { grade, unit } 배열), title: '🏆 소수의 곱셈 퀴즈 배틀', intro: '...', sayQuestion?: true(저학년: 질문 자동 읽기), speakText?: 함수(질문 → 읽는 글, 길이 단원의 m·cm) }
  function create(opts) {
    var o = opts || {};
    var grade = o.grade || '5-2';
    var unit = o.unit || '';
    // 페이지가 살아 있는 동안 불러온 문항과 지금 판을 유지한다. 푼 문항은 기기에 남는다 (ctx.progress)
    var state = { questions: null, loading: false, retry: '', fail: '', round: [], idx: 0, cheered: false, redraw: null, session: {} };

    function render(container, ctx) {
      var ui = ctx.ui;
      var el = ui.el;
      container.replaceChildren();
      var card = ui.card(o.title || '🏆 퀴즈 배틀');
      var body = el('div', 'mx-quiz-body');
      card.appendChild(body);
      container.appendChild(card);

      function load() {
        state.loading = true;
        state.retry = '';
        state.fail = '';
        draw();
        loadQuiz(grade, unit, {
          onRetry: function (n, total) {
            state.retry = retryText(n, total);
            if (typeof state.redraw === 'function') state.redraw();
          }
        }).then(function (got) {
          state.questions = got.fail ? null : got.list;
          state.fail = got.fail;
          if (state.questions) startRound(state, ctx.progress);
          state.loading = false;
          // 불러오는 사이 탭을 옮겼다 돌아왔으면 지금 보이는 화면을 그린다
          if (typeof state.redraw === 'function') state.redraw();
        });
      }

      function draw() {
        body.replaceChildren();
        if (state.loading) {
          body.appendChild(ui.guide(state.retry || '퀴즈를 불러오는 중이에요…'));
          return;
        }
        if (state.fail || !state.questions) {
          body.appendChild(ui.guide(failText(state.fail)));
          var row = el('div', 'mx-btn-row');
          row.appendChild(ui.button('다시 불러오기', 'mx-btn primary', load));
          body.appendChild(row);
          return;
        }
        var view = roundView(state, ctx.progress);
        if (view.over) {
          body.appendChild(ui.guide(view.overText));
          body.appendChild(el('div', 'mx-quiz-total', view.totalText));
          // 탭을 다시 열 때마다 축하음이 반복되지 않게 한 판에 한 번만
          if (!state.cheered) {
            state.cheered = true;
            ctx.finale();
          }
          var again = el('div', 'mx-btn-row');
          again.appendChild(ui.button(view.againLabel, 'mx-btn primary', function () {
            view.again();
            draw();
          }));
          body.appendChild(again);
          return;
        }

        var item = view.item;
        var twoSteps = ui.hintSteps === 2; // 첫 오답에는 노션 '힌트' 칸만 (docs/interactive_phase2_spec.md §3-4)
        // 📒 문항 단위 학습 기록 (docs/learning_record_spec.md §5 3차): 노션 교재 문항 'c:' + page_id
        var LL = global.LearningLog;
        var track = (LL && LL.itemTracker && item.id)
          ? LL.itemTracker({ subject: '수학', list: state.round, idx: state.idx, session: state.session, key: LL.keyFor('c', item.id) }) : null;
        var totalEl = el('div', 'mx-quiz-total', view.totalText);
        body.appendChild(el('div', 'mx-quiz-counter', view.counter));
        var nextRow = el('div', 'mx-btn-row');
        nextRow.hidden = true;
        nextRow.appendChild(ui.button(view.nextLabel, 'mx-btn primary', function () {
          state.idx += 1;
          draw();
        }));
        body.appendChild(ui.choiceQuestion({
          question: item.q,
          choices: item.choices,
          answer: item.answerIndex,
          column: true,
          sayQuestion: Boolean(o.sayQuestion),
          speak: typeof o.speakText === 'function' ? o.speakText(item.q) : '',
          hint: twoSteps ? item.hint : (item.explain ? '힌트: ' + item.explain : ''),
          explain: item.explain,
          sayHint: !o.sayQuestion ? null : function (t) { ctx.say(typeof o.speakText === 'function' ? o.speakText(t) : t); },
          onHelp: function () { if (track) track.hint(); },
          onWrong: function (text) { if (track) track.wrong(text); },
          onSolved: function () {
            if (track) track.done();
            ctx.progress.markQuestion(keyOf(state, item)); // 푼 문항 저장 + 보석은 문항마다 하루 한 번
            totalEl.textContent = totalText(state, ctx.progress);
            nextRow.hidden = false;
          }
        }));
        body.appendChild(totalEl);
        body.appendChild(nextRow);
      }

      state.redraw = function () {
        if (body.isConnected) draw();
      };
      ctx.say(o.intro || '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?');
      if (!state.questions && !state.loading) load();
      else draw();
    }

    return { title: '퀴즈 배틀', icon: '🏆', sub: '단원 마무리', unit: unit, render: render };
  }

  global.MathExplorerQuiz = {
    create: create,
    buildQuizFromPages: buildQuizFromPages,
    buildQueryBody: buildQueryBody,
    loadQuiz: loadQuiz,
    nextRound: nextRound,
    startRound: startRound,
    roundView: roundView,
    totalText: totalText,
    keyOf: keyOf,
    failText: failText,
    retryText: retryText
  };
})(typeof window !== 'undefined' ? window : globalThis);
