// 5-2 수학 3단원 합동과 대칭: 노션 퀴즈 배틀 (CSQuiz)
// 문제·보기·정답·해설은 노션 CURRICULUM_DB에서만 읽는다. 하드코딩한 대체 문제는 두지 않는다.
// 노션 조회·문항 변환·자동 재시도·실패 문구·네 문제 한 판은 공용 MathExplorerQuiz(math_explorer-quiz.js, 먼저 실음)를 쓴다. 여기는 화면만 그린다.
(function (global) {
  'use strict';

  var GRADE = '5-2';
  var UNIT = '3. 합동과 대칭';

  // 페이지가 살아 있는 동안 불러온 문항과 지금 판을 유지한다. 푼 문항은 기기에 남는다 (ctx.progress)
  var state = { questions: null, loading: false, retry: '', fail: '', round: [], idx: 0, session: {} };

  function render(container, ctx) {
    var ui = ctx.ui;
    var el = ui.el;
    container.replaceChildren();
    var card = el('section', 'cs-card cs-quiz-card');
    card.appendChild(el('h2', 'cs-title', '🏆 합동과 대칭 퀴즈 배틀'));
    var body = el('div', 'cs-quiz-body');
    card.appendChild(body);
    container.appendChild(card);

    function load() {
      state.loading = true;
      state.retry = '';
      state.fail = '';
      draw();
      global.MathExplorerQuiz.loadQuiz(GRADE, UNIT, {
        onRetry: function (n, total) {
          state.retry = global.MathExplorerQuiz.retryText(n, total);
          if (typeof state.redraw === 'function') state.redraw();
        }
      }).then(function (got) {
        state.questions = got.fail ? null : got.list;
        state.fail = got.fail;
        if (state.questions) global.MathExplorerQuiz.startRound(state, ctx.progress);
        state.loading = false;
        // 불러오는 사이 탭을 옮겼다 돌아왔으면 지금 보이는 화면을 그린다
        if (typeof state.redraw === 'function') state.redraw();
      });
    }

    function button(text, cls, onClick) {
      var b = el('button', cls || 'cs-btn', text);
      b.type = 'button';
      b.addEventListener('click', onClick);
      return b;
    }

    function draw() {
      body.replaceChildren();
      if (state.loading) {
        body.appendChild(el('p', 'cs-guide', state.retry || '퀴즈를 불러오는 중이에요…'));
        return;
      }
      if (state.fail || !state.questions) {
        body.appendChild(el('p', 'cs-guide', global.MathExplorerQuiz.failText(state.fail)));
        var row = el('div', 'cs-btn-row');
        row.appendChild(button('다시 불러오기', 'cs-btn primary', load));
        body.appendChild(row);
        return;
      }
      var view = global.MathExplorerQuiz.roundView(state, ctx.progress);
      if (view.over) {
        body.appendChild(el('p', 'cs-guide', view.overText));
        body.appendChild(el('div', 'cs-quiz-total', view.totalText));
        // 탭을 다시 열 때마다 축하음이 반복되지 않게 한 판에 한 번만
        if (!state.cheered) {
          state.cheered = true;
          ctx.finale();
        }
        var again = el('div', 'cs-btn-row');
        again.appendChild(button(view.againLabel, 'cs-btn primary', function () {
          view.again();
          draw();
        }));
        body.appendChild(again);
        return;
      }

      var item = view.item;
      var totalEl = el('div', 'cs-quiz-total', view.totalText);
      body.appendChild(el('div', 'cs-quiz-counter', view.counter));
      body.appendChild(el('p', 'cs-guide cs-quiz-question', item.q));
      var hintEl = el('div', 'cs-hint');
      hintEl.hidden = true;
      var choiceRow = el('div', 'cs-choice-row cs-quiz-choices');
      var nextRow = el('div', 'cs-btn-row');
      nextRow.hidden = true;
      nextRow.appendChild(button(view.nextLabel, 'cs-btn primary', function () {
        state.idx += 1;
        draw();
      }));
      body.appendChild(choiceRow);
      body.appendChild(hintEl);
      body.appendChild(totalEl);
      body.appendChild(nextRow);

      var solved = false;
      var answerBtn = null;
      var choices = ui.shuffle(item.choices.map(function (text, i) { return { text: text, isAnswer: i === item.answerIndex }; }));
      choices.forEach(function (ch) {
        var btn = el('button', 'cs-btn cs-quiz-choice', ch.text);
        btn.type = 'button';
        if (ch.isAnswer) answerBtn = btn;
        btn.addEventListener('click', function () {
          if (solved || btn.disabled) return;
          if (ch.isAnswer) {
            solved = true;
            btn.classList.remove('cs-choice-glow');
            btn.classList.add('is-correct');
            ctx.praise();
            ui.hint(hintEl, item.explain ? '✨ ' + item.explain : '');
            // 푼 문항 저장 + 보석은 문항마다 하루 한 번
            ctx.progress.markQuestion(global.MathExplorerQuiz.keyOf(state, item));
            totalEl.textContent = global.MathExplorerQuiz.totalText(state, ctx.progress);
            nextRow.hidden = false;
            return;
          }
          // 에러리스: 고른 보기만 조용히 비활성, 해설 힌트와 정답 보기 반짝임
          btn.disabled = true;
          btn.classList.add('is-off');
          ctx.encourage();
          ui.hint(hintEl, '💡 힌트: ' + (item.explain || '반짝이는 보기를 다시 살펴볼까요?'));
          if (answerBtn) answerBtn.classList.add('cs-choice-glow');
        });
        choiceRow.appendChild(btn);
      });
    }

    state.redraw = function () {
      if (body.isConnected) draw();
    };
    ctx.say('합동과 대칭 퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?');
    if (!state.questions && !state.loading) load();
    else draw();
  }

  global.CSQuiz = {
    UNIT: UNIT,
    tab: { title: '퀴즈 배틀', icon: '🏆', sub: '단원 마무리', render: render }
  };
})(typeof window !== 'undefined' ? window : globalThis);
