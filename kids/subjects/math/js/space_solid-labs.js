// 초등 6학년 2학기 '3. 공간과 입체' 탐험관 1~7관 및 마운트 (SpaceLabs, docs/math_6-2_space_spec.md)
(function (global) {
  'use strict';

  var KEY = 'space62';
  var UNIT = '3. 공간과 입체';
  var CORE = global.SpaceCore;
  var DRAW = global.SpaceDraw;
  var LADDER_LABEL = '🪜 기초 계단 보기';

  var LADDERS = {
    1: {
      title: '🪜 보는 쪽에서 가장 높은 층',
      body: '앞에서 보면 왼쪽부터 줄마다 가장 높은 층만 보여요. 옆은 오른쪽에서 봐요.',
      question: {
        question: '한 줄에 1층, 3층이 있으면 앞에서 몇 층?',
        choices: ['3층', '1층', '4층'],
        answer: 0,
        explain: '앞에서는 그 줄에서 가장 높은 3층이 보여요.'
      }
    },
    2: {
      title: '🪜 숨은 쌓기나무',
      body: '위에서 본 모양의 칸마다 쌓기나무가 있어요. 그림에서 안 보이는 칸에도 1개는 있어요.',
      question: {
        question: '보이는 것 5개, 숨은 칸 하나면?',
        choices: ['6개', '5개', '7개'],
        answer: 0,
        explain: '숨은 칸에 1개가 있어서 5 + 1 = 6, 6개예요.'
      }
    },
    3: {
      title: '🪜 꼭 정해지는 칸',
      body: '앞에서도 옆에서도 1층인 줄이 만나는 칸은 꼭 1개예요.',
      question: {
        question: '앞 1층·옆 3층인 칸에는 몇 개?',
        choices: ['1개', '3개', '4개'],
        answer: 0,
        explain: '앞에서 1층으로 보이는 줄이라 그 칸은 1개예요.'
      }
    },
    4: {
      title: '🪜 칸마다 수 쓰기',
      body: '위에서 본 모양의 칸마다 쌓인 개수를 써요. 앞에서 본 모양은 줄마다 가장 큰 수예요.',
      question: {
        question: '한 줄에 3, 1을 쓰면 앞에서 몇 층?',
        choices: ['3층', '4층', '1층'],
        answer: 0,
        explain: '줄에서 가장 큰 수가 3이라서 앞에서 3층으로 보여요.'
      }
    },
    5: {
      title: '🪜 층별로 나누기',
      body: '1층은 바닥 칸 모두, 2층은 2 이상인 칸, 3층은 3인 칸이에요.',
      question: {
        question: '칸의 수가 2, 1, 3이면 2층에는?',
        choices: ['2개', '1개', '3개'],
        answer: 0,
        explain: '2 이상인 칸은 2와 3, 두 칸이라서 2개예요.'
      }
    },
    6: {
      title: '🪜 가장 많을 때',
      body: '가장 많을 때는 칸마다 앞·옆 높이 중 낮은 층까지 채워요.',
      question: {
        question: '앞 3층·옆 2층인 칸은 가장 많을 때?',
        choices: ['2층', '3층', '5층'],
        answer: 0,
        explain: '옆에서 2층이라 그 칸은 2층까지만 쌓을 수 있어요.'
      }
    }
  };

  function toAskWrongs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) out.push({ token: list[i].text, mistake: list[i].mistake });
    return out;
  }

  function buildHints(wrongs, p) {
    var map = {};
    for (var i = 0; i < wrongs.length; i += 1) {
      var m = wrongs[i] && wrongs[i].mistake;
      if (m) map[m] = CORE.hintFor(m, p);
    }
    return map;
  }

  // 문제 그림. 돌려주는 top은 풀이 뒤 수·○를 써 넣을 위 그림(없으면 null)
  function drawFor(ui, p) {
    var d = p.draw || {}, h = p.h, out = { el: null, top: null }, row, res;
    var topSq = CORE.topView(h);
    if (d.views) {
      res = DRAW.threeViews(ui, {
        top: { squares: topSq, mark: d.views.mark || null },
        front: { squares: CORE.frontView(h) },
        side: { squares: CORE.sideView(h) }
      });
      out.el = res.el; out.top = res.top;
    } else if (d.layers) {
      out.el = DRAW.layers(ui, { h: h }).el;
    } else if (d.iso && d.top) {
      res = DRAW.isoWithTop(ui, {
        h: h,
        ghostBox: d.iso.ghostBox || null,
        top: { squares: topSq, numbers: d.top.numbers || null, mark: d.top.mark || null }
      });
      out.el = res.el; out.top = res.top;
    } else if (d.iso && d.view) {
      row = ui.el('div', 'ss-row ss-iso-top');
      row.appendChild(DRAW.iso(ui, { h: h }).el);
      row.appendChild(DRAW.view(ui, { squares: d.view, boxW: 90, boxH: 100 }).el);
      out.el = row;
    } else if (d.iso) {
      out.el = DRAW.iso(ui, { h: h }).el;
    } else if (d.top) {
      res = DRAW.view(ui, { squares: topSq, numbers: d.top.numbers || null, title: '위에서', front: true, boxW: 120, boxH: 110 });
      out.el = res.el; out.top = res;
    }
    return out;
  }

  // 그림 → 상황 → 질문·보기(그림 보기면 단추에 그림). 맞히면 위 그림에 수·숨은 칸 표시 후 다음 문제
  function renderProblem(ui, box, p, next, extra, counter) {
    var solved = false;
    var pic = drawFor(ui, p);
    if (pic.el) box.appendChild(pic.el);
    if (p.fact) box.appendChild(ui.el('div', 'ss-fact', p.fact));
    var wrongs = toAskWrongs(CORE.wrongChoices(p, Math.random));
    var ladder = LADDERS[p.lab] || null;
    var node = global.MathDrill.ask(ui, {
      question: p.question,
      answer: p.answerText,
      wrongs: wrongs,
      hints: buildHints(wrongs, p),
      hint: '다시 천천히 살펴봐요',
      explain: p.explain,
      prefix: KEY,
      kind: p.kind,
      extra: extra,
      counter: counter,
      ladder: ladder,
      ladderLabel: LADDER_LABEL,
      onSolved: function () {
        if (solved) return;
        solved = true;
        if (pic.top) {
          if (p.solvedNumbers) pic.top.showNumbers(p.solvedNumbers);
          if (p.solvedMarks) for (var i = 0; i < p.solvedMarks.length; i += 1) pic.top.showMark(p.solvedMarks[i]);
        }
        next();
      }
    });
    if (p.mode === 'pic') DRAW.pictureChoices(node, p.pics, { front: !!p.picFront });
    box.appendChild(node);
  }

  function buildLab(num, spec) {
    return {
      title: spec.title,
      icon: spec.icon,
      sub: spec.sub,
      render: function (container, ctx) {
        var ui = ctx.ui;
        var card = ui.card(spec.title);
        card.appendChild(ui.guide(spec.guide));
        card.appendChild(global.MathDrill.algo(ui, spec.steps));
        if (spec.whyBody) card.appendChild(global.MathDrill.why(ui, '왜 그럴까?', spec.whyBody));
        var area = ui.el('div', '');
        card.appendChild(area);
        container.appendChild(card);
        global.MathDrill.rounds(area, ctx, {
          counterKey: KEY,
          makeRound: function () { return CORE.makeRound(num, Math.random); },
          // 한 판을 만드는 데 오래 걸려 같은 유형 한 문제씩만 만들어 고른다
          makeAgain: function (p, used, entry) {
            return global.MathDrill.sameKind(function () { return [CORE.makeProblem(p.kind, Math.random)]; }, entry, used);
          },
          renderProblem: function (box, p, next, extra, counter) {
            renderProblem(ui, box, p, next, extra, counter);
          }
        });
      }
    };
  }

  var lab1 = buildLab(1, {
    title: '1관 어느 쪽에서 봤을까',
    icon: '🔭',
    sub: '위·앞·옆에서 본 모양',
    guide: '쌓기나무를 위, 앞, 옆(오른쪽)에서 본 모양을 찾아보아요.',
    steps: ['위에서 보면 바닥 칸 모양이에요', '앞에서 보면 왼쪽부터 줄마다 가장 높은 층', '옆에서 보면 앞 줄부터 줄마다 가장 높은 층'],
    whyBody: '쌓기나무를 한쪽에서만 보면 뒤에 있는 것은 앞의 것에 가려요. 그래서 앞에서 보면 줄마다 가장 높은 층만 보이고, 위에서 보면 쌓기나무가 놓인 바닥 칸 모양이 보여요. 옆은 오른쪽에서 본 모양이라 앞 줄이 왼쪽에 보여요.'
  });

  var lab2 = buildLab(2, {
    title: '2관 숨은 쌓기나무',
    icon: '🧱',
    sub: '겨냥도 + 위 그림',
    guide: '쌓은 모양과 위에서 본 모양을 함께 보고 쌓기나무의 개수를 구해 보아요.',
    steps: ['위 그림에서 바닥 칸을 찾아요', '칸마다 몇 층인지 겨냥도에서 세어요', '안 보이는 칸에도 1개, 모두 더해요'],
    whyBody: '쌓은 모양만 보면 뒤에 가려진 쌓기나무가 있는지 알 수 없어요. 위에서 본 모양을 보면 바닥 칸이 모두 보여서, 겨냥도에서 안 보이는 칸에도 쌓기나무가 있다는 걸 알 수 있어요. 2개였다면 위로 보였을 테니 그 칸에는 1개예요.'
  });

  var lab3 = buildLab(3, {
    title: '3관 위·앞·옆',
    icon: '👀',
    sub: '세 그림으로 개수',
    guide: '위, 앞, 옆에서 본 모양을 보고 쌓기나무의 개수를 구해 보아요.',
    steps: ['위 그림으로 바닥 칸을 알아요', '1층으로 보이는 줄의 칸부터 정해요', '앞·옆 높이에 맞게 칸마다 정해 더해요'],
    whyBody: '앞에서 본 모양은 줄마다 가장 높은 층, 옆에서 본 모양도 줄마다 가장 높은 층이에요. 한 칸에는 앞 높이와 옆 높이 중 낮은 쪽보다 많이 쌓을 수 없어요. 1층으로 보이는 줄의 칸은 꼭 1개라서 거기부터 정하면 나머지 칸도 정해져요.'
  });

  var lab4 = buildLab(4, {
    title: '4관 위 그림에 수 쓰기',
    icon: '🔢',
    sub: '칸마다 개수',
    guide: '위에서 본 모양의 칸에 쌓인 개수를 써서 나타내 보아요.',
    steps: ['칸마다 쌓인 개수를 써요', '앞에서 본 모양은 줄마다 가장 큰 수', '옆에서 본 모양은 앞 줄부터 줄마다 가장 큰 수'],
    whyBody: '위에서 본 모양의 칸에 쌓인 개수를 쓰면 쌓은 모양을 하나로 나타낼 수 있어요. 수를 모두 더하면 쌓기나무의 개수예요. 앞에서 보면 한 줄에서 가장 높은 층만 보이니까, 줄마다 가장 큰 수가 앞에서 본 높이예요.'
  });

  var lab5 = buildLab(5, {
    title: '5관 층별로 보기',
    icon: '🍰',
    sub: '1층·2층·3층',
    guide: '쌓기나무를 층별로 나누어 나타내 보아요. 수가 2 이상인 칸이 2층이에요.',
    steps: ['1층은 바닥 칸 모두예요', '2층은 수가 2 이상인 칸', '층마다 개수를 더하면 모두'],
    whyBody: '쌓은 모양을 한 층씩 잘라 위에서 보면 층별 모양이 돼요. 1층은 바닥 칸 모두, 2층은 2개 이상 쌓인 칸, 3층은 3개 쌓인 칸이에요. 층마다 칸 수를 더하면 쌓기나무의 개수예요.'
  });

  var lab6 = buildLab(6, {
    title: '6관 가장 많이·적게',
    icon: '🧩',
    sub: '여러 가지 모양',
    guide: '세 그림에 맞게 쌓을 때 가장 많이·가장 적게 쌓는 방법과 더 필요한 개수를 알아보아요.',
    steps: ['가장 많을 때: 칸마다 앞·옆 중 낮은 층', '가장 적을 때: 필요한 칸만 높이', '직육면체: 상자 개수 − 있는 개수'],
    whyBody: '같은 세 그림이 되도록 쌓는 방법이 여러 가지일 때가 있어요. 가장 많을 때는 칸마다 앞·옆 높이 중 낮은 층까지 모두 채우고, 가장 적을 때는 높이를 보여 줄 칸만 높게 쌓고 나머지는 1개씩 놓아요.'
  });

  var lab7 = buildLab(7, {
    title: '7관 ⚡ 연습 마당',
    icon: '⚡',
    sub: '섞어서 끝없이',
    guide: '1~6관 문제를 섞어서 10문제씩 끝없이 풀어 보아요.',
    steps: ['위 = 바닥 칸, 앞·옆 = 줄마다 가장 높은 층', '숨은 칸에도 1개', '칸마다 수를 써서 모두 더해요']
  });

  function mount() {
    global.MathExplorer.mount({
      key: KEY,
      rememberTab: true,
      labs: [lab1, lab2, lab3, lab4, lab5, lab6, lab7],
      quiz: global.MathExplorerQuiz.create({
        grade: '6-2',
        unit: UNIT,
        title: '퀴즈 배틀',
        intro: '퀴즈 배틀이에요. 천천히 읽고 골라 볼까요?'
      })
    });
  }

  global.SpaceLabs = { mount: mount, LADDERS: LADDERS };

  if (global.document && global.document.readyState === 'loading') {
    global.document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }
})(typeof window !== 'undefined' ? window : globalThis);
