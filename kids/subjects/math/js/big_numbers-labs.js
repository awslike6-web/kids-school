// 초등 4학년 1학기 큰 수 탐험관: 1~3관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §7)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → core → practice → draw → labs
(function (global) {
  'use strict';

  var C = global.BigNumCore;
  var P = global.BigNumPractice;
  var D = global.BigNumDraw;
  var T = global.MathPracticeTab.create(P);
  var practiceTab = T.practiceTab;
  var askPlain = T.askPlain;
  var explore = global.MathPracticeTab.explore;

  // 문제 위에 놓는 자료
  function showData(ui, p) {
    var s = p.show;
    if (!s) return null;
    if (s.type === 'strip') return D.strip(ui, s.values, s.blank);
    if (s.type === 'line') return ui.el('p', 'bn-line', s.text);
    var duel = ui.el('div', 'bn-duel');
    duel.appendChild(ui.el('span', 'bn-duel-num', s.a));
    duel.appendChild(ui.el('span', 'bn-duel-sign', '○'));
    duel.appendChild(ui.el('span', 'bn-duel-num', s.b));
    return duel;
  }

  // 처음 틀리면 펴지는 그림
  function helpPicture(ui, pic) {
    if (pic.type === 'cells') return D.cells(ui, pic.n, { names: true, mark: pic.mark });
    if (pic.type === 'slots') return D.slots(ui, pic.names, pic.lead);
    return D.stack(ui, pic.list);
  }

  // 자리 누르기: 묶음 이름은 첫 오답 뒤에 보인다
  function tapPlace(ctx, box, p, next, extra, counter) {
    if (p.kind !== 'place') return false;
    T.tapStep(ctx, box, p, {
      wrongs: String(p.n).length - 1,
      hint: function (key) { return P.tapHint(p, key); },
      paint: function (state, pick) {
        return D.cells(ctx.ui, p.n, { names: state.fixed || Object.keys(state.off).length > 0, state: state, right: p.answerText, onTap: pick });
      }
    }, function () {
      if (extra) counter.add();
      next();
    });
    return true;
  }

  // ── 1관 자릿값 계수기 ──

  // 10개씩 네 번 모으면 묶음 이름이 바뀐다 (1만 → 1억, 1억 → 1조)
  function gather(from) {
    return { from: from, p: P.makeProblem('tens', Math.random, { exp: from + 3, count: 10 }) };
  }

  function gatherSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var exp = it.from;
    stage.appendChild(ui.guide(C.korean(C.pow10(it.from)) + '에서 시작해 10개씩 모아요. 0이 몇 개가 되는지 봐요.'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() {
      var place = C.PLACES[15 - exp];
      holder.replaceChildren(
        ui.el('p', 'bn-line', C.korean(C.pow10(exp)) + ' (0이 ' + exp + '개)'),
        D.cells(ui, C.pow10(exp), { names: true, mark: exp }),
        ui.el('p', 'bn-desc', place.desc)
      );
    }
    var btn = ui.button('🔟 10개 모으기', 'mx-btn primary', function () {
      if (exp >= it.from + 4) return;
      exp += 1;
      paint();
      if (exp < it.from + 4) return;
      btn.hidden = true;
      askPlain(stage, ctx, it.p, done);
    });
    stage.appendChild(btn);
    paint();
  }

  var nextFrom = 8;

  var tab1 = practiceTab({
    num: 1,
    title: '1관 자릿값 계수기',
    icon: '🌌',
    sub: '만·억·조',
    say: '1관이에요. 큰 수를 오른쪽부터 네 자리씩 끊어 볼까요?',
    steps: ['오른쪽부터 네 자리씩 끊어요', '일, 만, 억, 조를 붙여요', '빈 자리는 0으로 채워 써요'],
    why: ['🌌 네 자리씩 끊어 읽기', '1000이 10개면 1만, 1000만이 10개면 1억, 1000억이 10개면 1조예요. 큰 수는 오른쪽부터 네 자리씩 끊어 일, 만, 억, 조로 읽어요.'],
    show: showData,
    picture: helpPicture,
    render: tapPlace,
    peek: {
      label: '🔍 10개씩 모아 보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: gather(4),
          makeNext: function () {
            var made = gather(nextFrom);
            nextFrom = nextFrom === 8 ? 4 : 8;
            return made;
          },
          solve: gatherSolve
        });
      }
    }
  });

  // ── 2관 뛰어 세기 ──

  // 99에서 100으로 넘어가는 다섯 수
  function crossing(exp) {
    var one = C.pow10(exp);
    var values = [97, 98, 99, 100, 101].map(function (k) { return k * one; });
    return { one: one, values: values, p: P.makeProblem('next', Math.random, { values: values, blank: 3 }) };
  }

  function jumpSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var at = 0;
    var step = C.korean(it.one);
    stage.appendChild(ui.guide(C.korean(it.values[0]) + '에서 ' + step + '씩 뛰어요. 바뀐 칸에 색이 들어요.'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() {
      var now = String(it.values[at]);
      var was = at ? String(it.values[at - 1]) : now;
      var mark = [];
      for (var e = 0; e < now.length; e += 1) if (now.charAt(now.length - 1 - e) !== was.charAt(was.length - 1 - e)) mark.push(e);
      holder.replaceChildren(ui.el('p', 'bn-line', C.korean(it.values[at])), D.cells(ui, it.values[at], { names: true, mark: mark }));
    }
    var btn = ui.button('🦘 ' + step + ' 뛰기', 'mx-btn primary', function () {
      if (at >= 4) return;
      at += 1;
      paint();
      if (at < 4) return;
      btn.hidden = true;
      stage.appendChild(D.strip(ui, it.p.show.values, it.p.show.blank));
      askPlain(stage, ctx, it.p, done);
    });
    stage.appendChild(btn);
    paint();
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 뛰어 세기',
    icon: '📈',
    sub: '바뀌는 자리',
    say: '2관이에요. 어느 자리 숫자가 바뀌는지 먼저 볼까요?',
    steps: ['어느 자리가 바뀌는지 봐요', '그 자리를 1씩 키워요', '99만 다음은 윗자리가 커져 100만'],
    why: ['📈 뛰어 세기의 비밀', '1000씩 뛰어 세면 천의 자리 숫자가 1씩 커지고, 1만씩이면 만의 자리, 1억씩이면 억의 자리 숫자가 1씩 커져요. 그 숫자가 9이면 다음은 0이 되고 윗자리가 1 커져요.'],
    show: showData,
    picture: helpPicture,
    peek: {
      label: '🔍 넘어가는 자리 보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: crossing(4),
          makeNext: function () { return crossing(3 + Math.floor(Math.random() * 7)); },
          solve: jumpSolve
        });
      }
    }
  });

  // ── 3관 크기 비교 ──

  function contest(given) { return { p: P.makeProblem('most', Math.random, given) }; }

  // 높은 자리부터 한 칸씩 견주다가 답이 정해지면 멈춘다
  function matchSolve(stage, ctx, it, done) {
    var ui = ctx.ui;
    var list = it.p.list.map(String);
    var len = Math.max.apply(null, list.map(function (s) { return s.length; }));
    var padded = list.map(function (s) { return new Array(len - s.length + 1).join(' ') + s; });
    var upto = 0;
    stage.appendChild(ui.guide('세 수를 오른쪽 끝에 맞췄어요. 높은 자리부터 견줘요.'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    function paint() { holder.replaceChildren(D.stack(ui, list, upto)); }
    function decided() {
      var heads = padded.map(function (s) { return s.slice(0, upto); }).sort();
      return it.p.big ? heads[2] !== heads[1] : heads[0] !== heads[1];
    }
    var btn = ui.button('👉 다음 자리 견주기', 'mx-btn primary', function () {
      if (btn.hidden) return;
      upto += 1;
      paint();
      if (!decided()) return;
      btn.hidden = true;
      askPlain(stage, ctx, it.p, done);
    });
    stage.appendChild(btn);
    paint();
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 크기 비교',
    icon: '⚖️',
    sub: '자릿수 → 높은 자리',
    say: '3관이에요. 몇 자리 수인지부터 세어 볼까요?',
    steps: ['자릿수부터 세어요', '같으면 높은 자리부터 견줘요', '처음 다른 자리가 정해요'],
    why: ['⚖️ 비교하는 순서', '자릿수가 많은 수가 더 커요. 85,000은 다섯 자리, 120,000은 여섯 자리라서 120,000이 더 커요. 자릿수가 같으면 가장 높은 자리부터 차례로 견줘요. 5억 4000만은 5억 2000만보다 커요.'],
    show: showData,
    picture: helpPicture,
    peek: {
      label: '🔍 자리 맞춰 견주기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: contest({ list: [5240000, 5280000, 980000], big: true }),
          makeNext: function () { return contest(); },
          solve: matchSolve
        });
      }
    }
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'bignum4',
      rememberTab: true,
      labs: [tab1, tab2, tab3],
      quiz: global.MathExplorerQuiz.create({
        grade: '4-1',
        unit: '1. 큰 수',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.BigNumLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
