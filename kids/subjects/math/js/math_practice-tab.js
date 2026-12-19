// 수학 탐험관 공용: 「연습 먼저, 활동은 접힌 살펴보기」 관 만들기 (MathPracticeTab)
// 쓰는 곳: 5-2 소수의 곱셈·평균과 가능성·직육면체·합동과 대칭, 3-1 길이와 시간·나눗셈·분수와 소수, 4-1 큰 수. 명세 docs/math_5-2_move_spec.md §3·§11-8·§13-6
// 싣는 순서: shell → ladder → practice-tab → 단원 문제 부품 → labs
// 단원 문제 부품 P = { PREFIX, makeRound(관 번호), hintsOf(문제), makeAgain?(문제) → 새 문제|null }
(function (global) {
  'use strict';

  var QUIET = { wrong: function () {}, hint: function () {}, done: function () {} };

  // 살펴보기: 교과서 문제 하나, 풀고 나면 [🎲 다른 수로]. 완료·보상과는 상관없다
  function explore(box, ctx, o) {
    var ui = ctx.ui;
    function run(p) {
      box.replaceChildren();
      o.solve(box, ctx, p, function () {
        var row = ui.el('div', 'mx-btn-row');
        row.appendChild(ui.button('🎲 다른 수로', 'mx-btn', function () { run(o.makeNext()); }));
        box.appendChild(row);
      });
    }
    run(o.first);
  }

  function create(P) {
    // 연습 문제 하나: 도움 식 → 안내 → 자료 그림 → 3지선다. 처음 틀리면 도움 그림을 아래에 한 번 편다
    // o.show(ui, 문제) → 문제 위에 놓을 자료(없으면 null), o.picture(ui, p.pic) → 도움 그림(p.pic.first면 처음부터 문제 위에)
    function renderPractice(ctx, o, box, p, next, extra, counter) {
      var ui = ctx.ui;
      if (p.note) box.appendChild(ui.guide(p.note));
      var shown = o.show ? o.show(ui, p) : null;
      if (shown) box.appendChild(shown);
      if (p.helper) {
        var line = ui.el('div', 'mx-formula');
        line.appendChild(ui.el('span', 'mx-chip', p.helper));
        box.appendChild(line);
      }
      if (p.pic && p.pic.first) box.appendChild(o.picture(ui, p.pic));
      var later = p.pic && !p.pic.first ? ui.el('div', 'mx-later-pic') : null;
      box.appendChild(global.MathDrill.ask(ui, {
        question: p.question,
        answer: p.answerText,
        wrongs: p.wrongs,
        order: p.order,
        hints: P.hintsOf(p),
        explain: p.explain,
        prefix: P.PREFIX,
        kind: p.kind,
        extra: extra,
        counter: counter,
        say: p.speak ? ctx.say : null,
        speak: p.speak,
        onWrong: function () {
          if (later && !later.firstChild) later.appendChild(o.picture(ui, p.pic));
        },
        onSolved: next
      }));
      if (later) box.appendChild(later);
    }

    // 관 하나의 모양: 순서 카드 → 접힌 까닭·살펴보기 → 연습 한 판
    // o: { num, title, icon, sub, say, steps, why:[제목, 글], head?(ui) → 순서 카드 아래 늘 보이는 것, peek?:{ label, render(box, ctx) },
    //      show?, picture?, render?(ctx, box, p, next, extra, counter) }
    function practiceTab(o) {
      return {
        title: o.title,
        icon: o.icon,
        sub: o.sub,
        render: function (container, ctx) {
          var ui = ctx.ui;
          var D = global.MathDrill;
          var card = ui.card(o.title);
          if (o.steps) card.appendChild(D.algo(ui, o.steps));
          if (o.head) card.appendChild(o.head(ui));
          card.appendChild(D.why(ui, o.why[0], o.why[1]));
          if (o.peek) card.appendChild(D.peek(ctx, o.peek.label, o.peek.render));
          var area = ui.el('div');
          card.appendChild(area);
          container.appendChild(card);
          function makeRound() { return P.makeRound(o.num); }
          var opts = {
            counterKey: P.PREFIX,
            makeRound: makeRound,
            renderProblem: function (box, p, next, extra, counter) {
              if (o.render && o.render(ctx, box, p, next, extra, counter) !== false) return;
              renderPractice(ctx, o, box, p, next, extra, counter);
            }
          };
          if (P.makeAgain) opts.makeAgain = function (p, used, entry) { return P.makeAgain(p) || D.sameKind(makeRound, entry, used); };
          D.rounds(area, ctx, opts);
          ctx.say(o.say);
        }
      };
    }

    // ───────── 누르기 문제의 틀 (docs/math_5-2_move_spec.md §12-6·§13-6): 바구니·모서리·칸·모눈점을 눌러 답한다 ─────────
    // 첫 오답은 고른 것만 끄고 힌트, [도와줘요]나 다음 오답에 정답이 반짝이고 풀이. 누를 것이 정답만 남으면 첫 오답에 바로 풀이
    // o: { wrongs: 틀린 자리 수, paint(상태 { off, glow, fixed }, 고르기 함수) → 그림, hint: 첫 힌트 글 또는 함수(고른 것), soft?(고른 것) → 틀린 것은 아닌 답에 할 말,
    //      picture?(), quiet: 살펴보기라서 기록하지 않음 }
    function tapStep(ctx, box, p, o, next) {
      var ui = ctx.ui;
      var D = global.MathDrill;
      var tracker = o.quiet ? QUIET : D.track(P.PREFIX, p.kind);
      var state = { off: {}, glow: null, fixed: false };
      box.appendChild(ui.el('p', 'mx-question', p.question));
      var holder = ui.el('div');
      box.appendChild(holder);
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var set = {
        hintEl: hintEl,
        wrongs: o.wrongs,
        solution: function () { return p.explain + (o.glowText || ''); },
        onSolution: function () {
          state.glow = p.answerText;
          tracker.hint();
          paint();
        }
      };
      var stage = D.hintStage(ui, set);
      box.appendChild(hintEl);
      box.appendChild(stage.btn);
      var later = ui.el('div', 'mx-later-pic');
      box.appendChild(later);

      function paint() { holder.replaceChildren(o.paint(state, pick)); }

      function pick(key) {
        if (state.fixed || state.off[key]) return;
        if (key === p.answerText) {
          state.fixed = true;
          state.glow = null;
          ctx.praise();
          stage.done();
          ui.hint(hintEl, '✨ ' + p.explain);
          tracker.done();
          paint();
          next();
          return;
        }
        state.off[key] = true;
        var soft = o.soft ? o.soft(key) : '';
        if (soft) {
          // 맞는 생각이라 틀렸다고 하지 않는다. 판 끝에 한 번 더 만나기만 한다
          set.wrongs -= 1;
          if (!o.quiet) D.missed();
          ui.hint(hintEl, soft);
          paint();
          return;
        }
        tracker.wrong(o.label ? o.label(key) : key);
        ctx.encourage();
        stage.wrong(typeof o.hint === 'function' ? o.hint(key) : o.hint);
        if (o.picture && !later.firstChild) later.appendChild(o.picture());
        paint();
      }

      paint();
    }

    // 살펴보기 안의 3지선다: 연습과 같은 문제를 묻되 기록·다시 만나기와 상관없다
    function askPlain(stage, ctx, p, done) {
      var hints = P.hintsOf(p);
      stage.appendChild(ctx.ui.choiceQuestion({
        question: p.question,
        choices: [p.answerText, p.wrongs[0].token, p.wrongs[1].token],
        answer: 0,
        hint: function (i) { return i > 0 ? hints[p.wrongs[i - 1].mistake] : ''; },
        explain: p.explain,
        onSolved: done
      }));
    }

    return { practiceTab: practiceTab, tapStep: tapStep, askPlain: askPlain };
  }

  global.MathPracticeTab = { create: create, explore: explore };
})(typeof window !== 'undefined' ? window : globalThis);
