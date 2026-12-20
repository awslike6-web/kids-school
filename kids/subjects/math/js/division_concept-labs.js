// 초등 3학년 나눗셈 탐험관: 1~3관 + 노션 퀴즈 배틀
// 관마다 연습 문제가 먼저(MathPracticeTab), 활동은 접힌 [살펴보기] 안에 있다 (docs/math_3-4_move_spec.md §6)
// 싣는 순서: shell → ladder → practice-tab → choice-slots → practice → draw → labs
(function (global) {
  'use strict';

  var P = global.DivConceptPractice;
  var D = global.DivConceptDraw;
  var T = global.MathPracticeTab.create(P);
  var practiceTab = T.practiceTab;
  var askPlain = T.askPlain;
  var explore = global.MathPracticeTab.explore;

  function helpPicture(ui, pic) {
    return pic.type === 'table' ? D.table(ui, pic.d) : D.rows(ui, pic);
  }

  // 누를 때마다 나눠 담는 활동. o: { n, d, item, name, label, cls?, button, share: 접시마다 하나씩(아니면 한 접시에 d개씩) }
  // 더 담을 수 없으면 onEnd(남은 수)
  function dealBoard(stage, ctx, o, onEnd) {
    var ui = ctx.ui;
    var left = o.n;
    var times = 0;
    var pile = ui.el('p', 'dv-pile', '');
    stage.appendChild(pile);
    var board = D.plates(ui, o.share ? o.d : Math.floor(o.n / o.d), o.label, o.item, o.cls);
    stage.appendChild(board.el);
    function paint() { pile.textContent = '남은 ' + o.name + ' ' + left + '개 ' + D.repeat(o.item, left); }
    var btn = ui.button(o.button, 'mx-btn primary', function () {
      if (left < o.d) return;
      left -= o.d;
      times += 1;
      if (o.share) for (var i = 0; i < o.d; i += 1) board.set(i, times);
      else board.set(times - 1, o.d);
      paint();
      if (left >= o.d) return;
      btn.hidden = true;
      onEnd(left);
    });
    stage.appendChild(btn);
    paint();
  }

  // ── 1관 똑같이 나누기 ──

  function cookie(kind, given) {
    var x = given || P.numbers(2, 5, 6, 24, false);
    return { x: x, p: P.makeProblem(kind, Math.random, x) };
  }

  var nextKind = 'group'; // 다른 수로 넘어갈 때마다 묶어 담기와 나눠 놓기를 번갈아

  var tab1 = practiceTab({
    num: 1,
    title: '1관 똑같이 나누기',
    icon: '🍪',
    sub: '쿠키 접시',
    say: '1관이에요. 한 접시의 수를 묻는지, 접시의 수를 묻는지 먼저 볼까요?',
    steps: ['한쪽의 수인지 묶음의 수인지 봐요', '전체를 똑같이 나눠요 (12 ÷ 3)', '나눈 결과를 몫이라고 해요 (4)'],
    why: ['🍪 나눗셈식', '쿠키 12개를 접시 3개에 똑같이 나누면 한 접시에 4개씩이에요. 쿠키 12개를 3개씩 담으면 접시가 4개 필요해요. 둘 다 12 ÷ 3 = 4라고 쓰고, 4를 몫이라고 해요.'],
    picture: helpPicture,
    peek: {
      label: '🔍 쿠키 나눠 담아 보기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: cookie('share', { n: 12, d: 3, q: 4 }),
          makeNext: function () {
            var made = cookie(nextKind);
            nextKind = nextKind === 'group' ? 'share' : 'group';
            return made;
          },
          solve: function (stage, c, it, done) {
            var share = it.p.kind === 'share';
            stage.appendChild(c.ui.guide(share ? '쿠키 ' + it.x.n + '개를 접시 ' + it.x.d + '개에 똑같이 나눠요.' : '쿠키 ' + it.x.n + '개를 한 접시에 ' + it.x.d + '개씩 담아요.'));
            dealBoard(stage, c, {
              n: it.x.n, d: it.x.d, share: share, item: '🍪', name: '쿠키', label: '접시',
              button: share ? '🍪 접시마다 하나씩 놓기' : '🍪 ' + it.x.d + '개 담기'
            }, function () { askPlain(stage, c, it.p, done); });
          }
        });
      }
    }
  });

  // ── 2관 곱셈구구 짝꿍 ──

  // 점을 가로와 세로로 한 번씩 묶어 본 다음 나눗셈식을 묻는다
  function pairProblem(stage, ctx, it, done) {
    var ui = ctx.ui;
    var x = it.x;
    var seen = {};
    var asked = false;
    stage.appendChild(ui.guide('점 ' + x.n + '개를 두 가지로 묶어 볼까요?'));
    var holder = ui.el('div');
    stage.appendChild(holder);
    var line = ui.el('p', 'dv-pair-line', '');
    stage.appendChild(line);
    var row = ui.el('div', 'mx-btn-row');
    stage.appendChild(row);
    function group(side) {
      holder.replaceChildren(D.dots(ui, x.d, x.q, side));
      line.textContent = !side ? x.d + ' × ' + x.q + ' = ' + x.n
        : side === 'row' ? x.q + '개씩 ' + x.d + '묶음' : x.d + '개씩 ' + x.q + '묶음';
      if (side) seen[side] = true;
      if (asked || !seen.row || !seen.col) return;
      asked = true;
      askPlain(stage, ctx, it.p, done);
    }
    row.appendChild(ui.button('↔️ 가로로 묶기', 'mx-btn', function () { group('row'); }));
    row.appendChild(ui.button('↕️ 세로로 묶기', 'mx-btn', function () { group('col'); }));
    group('');
  }

  function dotPair(given) {
    var x = given || P.numbers(2, 5, 6, 30, false);
    return { x: x, p: P.makeProblem('to-div', Math.random, x) };
  }

  var tab2 = practiceTab({
    num: 2,
    title: '2관 곱셈구구 짝꿍',
    icon: '✖️',
    sub: '곱셈으로 몫 찾기',
    say: '2관이에요. 나누는 수의 단 곱셈구구를 떠올려 볼까요?',
    steps: ['12 ÷ 3은 3단을 떠올려요', '3단에서 12를 찾아요 (3 × 4 = 12)', '곱한 수가 몫이에요 (4)'],
    why: ['✖️ 곱셈과 나눗셈은 짝꿍', '3 × 4 = 12이면 12 ÷ 3 = 4이고 12 ÷ 4 = 3이에요. 나누는 수의 단 곱셈구구에서 나누어지는 수를 찾으면 몫이 보여요.'],
    picture: helpPicture,
    peek: {
      label: '🔍 가로세로로 묶어 보기',
      render: function (box, ctx) {
        explore(box, ctx, { first: dotPair({ n: 12, d: 3, q: 4 }), makeNext: function () { return dotPair(); }, solve: pairProblem });
      }
    }
  });

  // ── 3관 몫과 나머지 (3-2 맛보기) ──

  function candy(given) {
    var x = given;
    if (!x) {
      x = P.numbers(3, 6, 4, 24, true);
      x.r = 1 + Math.floor(Math.random() * (x.d - 1));
    }
    return { x: x, p: P.makeProblem('rem', Math.random, x) };
  }

  var tab3 = practiceTab({
    num: 3,
    title: '3관 몫과 나머지',
    icon: '🍬',
    sub: '3-2 맛보기',
    say: '3관이에요. 똑같이 나누고 남는 수를 찾아 볼까요?',
    steps: ['나누는 수의 단에서 넘지 않는 가장 큰 수를 찾아요 (17 ÷ 5 → 15)', '곱한 수가 몫이에요 (3)', '빼고 남은 수가 나머지예요 (2)'],
    why: ['🍬 나머지의 약속', '사탕 17개를 5명에게 똑같이 나누면 3개씩 주고 2개가 남아요. 17 ÷ 5 = 3 … 2라고 쓰고, 3은 몫, 2는 나머지예요. 나머지는 언제나 나누는 수보다 작아요.'],
    picture: helpPicture,
    peek: {
      label: '🔍 남을 때까지 나눠 주기',
      render: function (box, ctx) {
        explore(box, ctx, {
          first: candy({ d: 5, q: 3, r: 2 }),
          makeNext: function () { return candy(); },
          solve: function (stage, c, it, done) {
            var n = it.x.d * it.x.q + it.x.r;
            stage.appendChild(c.ui.guide('사탕 ' + n + '개를 ' + it.x.d + '명에게 똑같이 나눠 줘요.'));
            dealBoard(stage, c, { n: n, d: it.x.d, share: true, item: '🍬', name: '사탕', label: '친구', cls: 'pink', button: '🍬 한 명에게 하나씩 주기' }, function () {
              stage.appendChild(c.ui.guide('이제 모두에게 하나씩 줄 수 없어요.'));
              askPlain(stage, c, it.p, done);
            });
          }
        });
      }
    }
  });

  function mount() {
    global.MathExplorer.mount({
      key: 'divide3',
      rememberTab: true,
      labs: [tab1, tab2, tab3],
      quiz: global.MathExplorerQuiz.create({
        grade: '3-1',
        unit: '3. 나눗셈',
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.DivConceptLabs = { mount: mount };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
