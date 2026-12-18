// 수학 탐험관 공용: 「연습 먼저, 활동은 접힌 살펴보기」 관 만들기 (MathPracticeTab)
// 쓰는 곳: 5-2 소수의 곱셈·평균과 가능성. 명세 docs/math_5-2_move_spec.md §3·§11-8
// 싣는 순서: shell → ladder → practice-tab → 단원 문제 부품 → labs
// 단원 문제 부품 P = { PREFIX, makeRound(관 번호), hintsOf(문제), makeAgain?(문제) → 새 문제|null }
(function (global) {
  'use strict';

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

    return { practiceTab: practiceTab };
  }

  global.MathPracticeTab = { create: create, explore: explore };
})(typeof window !== 'undefined' ? window : globalThis);
