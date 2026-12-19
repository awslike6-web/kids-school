// 3-1 수학 3단원 나눗셈: 연습 문제·보기·힌트 (DivConceptPractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_3-4_move_spec.md §4·§6. 싣는 순서: shell → ladder → practice-tab → choice-slots → practice → draw → labs
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, note?, pic?, order? }
// n = 나누어지는 수, d = 나누는 수, q = 몫, r = 나머지
(function (global) {
  'use strict';

  var S = global.MathSlots;
  var PREFIX = 'div3';
  var SLIP = 'count-slip'; // MathSlots가 메움으로 보는 이름: 정답에서 조금 벗어난 계산 실수

  var KINDS = {
    1: ['share', 'group', 'sub-count', 'sub-expr', 'story-op'],
    2: ['fact', 'to-div', 'to-mul', 'blank-d', 'blank-n', 'story'],
    3: ['rem', 'left', 'fits']
  };

  function ri(min, max, rng) { return min + Math.floor((typeof rng === 'function' ? rng : Math.random)() * (max - min + 1)); }
  function pick(list, rng) { return list[ri(0, list.length - 1, rng)]; }
  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function c(v, mistake) { return { v: v, mistake: mistake }; }
  function plain(v) { return String(v); }
  function divText(n, d) { return n + ' ÷ ' + d; }

  // 나누는 수 lo~hi, 몫 2~qMax, 전체는 max까지. same이면 나누는 수와 몫이 같아도 된다
  function numbers(lo, hi, qMax, max, same, rng) {
    for (;;) {
      var d = ri(lo, hi, rng);
      var q = ri(2, qMax, rng);
      if (d * q <= max && (same || d !== q)) return { d: d, q: q, n: d * q };
    }
  }

  // ───────── 보기: 정답 자리(작은·가운데·큰 값)를 먼저 고르게 정하고 실수를 찾는다 ─────────

  // cands: 실제로 하는 실수(앞쪽 이름이 먼저), steps: 모자랄 때 정답에서 벗어날 만큼들, first: 놓일 수 있으면 먼저 쓸 실수
  function wrongsOf(answer, cands, steps, textOf, rng, first) {
    var seen = {};
    seen[answer] = true;
    function fresh(x) {
      if (!(x.v > 0) || seen[x.v]) return false;
      seen[x.v] = true;
      return true;
    }
    var natural = cands.filter(fresh);
    var all = natural.concat(steps.map(function (k) { return c(answer + k, SLIP); }).filter(fresh));
    var got = S.bySlot(
      [S.pairs(natural, 2), S.pairs(all, 1), S.pairs(all, 0)],
      S.rankBy(function (x) { return x.v < answer; }), rng,
      first ? { prefer: function (p) { return p[0].mistake === first || p[1].mistake === first; } } : null
    );
    return got.pair.map(function (x) { return { token: textOf(x.v), mistake: x.mistake }; });
  }

  var NEAR = [1, -1, 2, -2];

  // 몫을 묻는 이야기의 실수: 나누는 수를 그대로 씀, 한 번 뺀 수를 씀
  function quotientWrongs(x, unit, rng) {
    return wrongsOf(x.q, [c(x.d, 'divisor'), c(x.n - x.d, 'sub')], NEAR, function (v) { return v + unit; }, rng, 'divisor');
  }

  // ───────── 1관 똑같이 나누기 ─────────

  // 「쿠키 12개를 접시 3개에」와 「쿠키 12개를 한 접시에 3개씩」: 같은 식인데 묻는 것이 다르다
  function makeShare(kind, rng, given) {
    var x = given || numbers(2, 6, 9, 36, false, rng);
    var share = kind === 'share';
    return {
      kind: kind,
      question: '쿠키 ' + x.n + '개를 ' + (share ? '접시 ' + x.d + '개에 똑같이 나누면 한 접시에 몇 개씩일까요?' : '한 접시에 ' + x.d + '개씩 담으면 접시는 몇 개 필요할까요?'),
      answerText: x.q + '개',
      wrongs: quotientWrongs(x, '개', rng),
      explain: divText(x.n, x.d) + ' = ' + x.q + '. ' + (share ? '한 접시에 ' + x.q + '개씩이에요.' : x.d + '개씩 ' + x.q + '번 담으니 접시는 ' + x.q + '개예요.'),
      pic: { type: 'rows', total: x.n, per: x.d, item: '🍪', note: share ? '접시마다 하나씩 놓은 것을 한 줄로 묶었어요' : x.d + '개씩 묶었어요' }
    };
  }

  function makeSub(kind, rng) {
    var x = numbers(2, 9, 7, 40, false, rng);
    if (kind === 'sub-count') {
      return {
        kind: kind,
        question: x.n + '에서 ' + x.d + '씩 몇 번 빼면 0이 될까요?',
        answerText: x.q + '번',
        wrongs: quotientWrongs(x, '번', rng),
        explain: x.d + '씩 ' + x.q + '번 빼면 0이 돼요. ' + divText(x.n, x.d) + ' = ' + josa(x.q, 'ieyo') + '.'
      };
    }
    var line = String(x.n);
    for (var i = 0; i < x.q; i += 1) line += ' − ' + x.d;
    return {
      kind: kind,
      note: line + ' = 0',
      question: '뺄셈식을 나눗셈식으로 바르게 쓴 것은?',
      answerText: divText(x.n, x.d) + ' = ' + x.q,
      wrongs: [{ token: divText(x.n, x.q) + ' = ' + x.d, mistake: 'swap' }, { token: divText(x.n, x.d) + ' = 0', mistake: 'zero' }],
      explain: josa(x.d, 'eul') + ' ' + x.q + '번 뺐으니 ' + divText(x.n, x.d) + ' = ' + josa(x.q, 'ieyo') + '.'
    };
  }

  // 이야기에 맞는 식: 같은 두 수에 기호만 다르다. ×와 −도 답이 된다
  var OP_STORIES = {
    '÷': [
      ['색종이 {n}장을 {d}명이 똑같이 나누어 가져요. 한 명은 몇 장일까요?', '똑같이 나누니까'],
      ['귤 {n}개를 한 봉지에 {d}개씩 담아요. 몇 봉지가 될까요?', '똑같은 수씩 묶으니까'],
      ['구슬 {n}개를 상자 {d}개에 똑같이 나누어 담아요. 한 상자에 몇 개일까요?', '똑같이 나누니까'],
      ['리본 {n}cm를 {d}cm씩 잘라요. 몇 도막이 될까요?', '똑같은 길이씩 자르니까']
    ],
    '×': [
      ['색종이가 {n}장씩 {d}묶음 있어요. 모두 몇 장일까요?', '똑같은 수가 여러 번이니까'],
      ['한 상자에 귤이 {n}개씩 들어 있어요. {d}상자에는 모두 몇 개일까요?', '똑같은 수가 여러 번이니까'],
      ['하루에 줄넘기를 {n}번씩 {d}일 동안 했어요. 모두 몇 번일까요?', '똑같은 수가 여러 번이니까']
    ],
    '−': [
      ['귤 {n}개에서 {d}개를 먹었어요. 남은 귤은 몇 개일까요?', '덜어 내고 남은 것이니까'],
      ['색종이 {n}장 가운데 {d}장을 썼어요. 남은 색종이는 몇 장일까요?', '덜어 내고 남은 것이니까'],
      ['버스에 {n}명이 탔는데 {d}명이 내렸어요. 남은 사람은 몇 명일까요?', '덜어 내고 남은 것이니까']
    ]
  };
  var OPS = ['÷', '×', '−'];
  var OP_NAMES = { '÷': 'op-div', '×': 'op-mul', '−': 'op-sub' };

  function makeStoryOp(rng) {
    var x = numbers(2, 9, 9, 45, false, rng);
    var op = pick(['÷', '÷', '×', '−'], rng);
    var story = pick(OP_STORIES[op], rng);
    function expr(o) { return x.n + ' ' + o + ' ' + x.d; }
    return {
      kind: 'story-op',
      note: story[0].replace('{n}', x.n).replace('{d}', x.d),
      question: '이야기에 맞는 식은?',
      answerText: expr(op),
      wrongs: OPS.filter(function (o) { return o !== op; }).map(function (o) { return { token: expr(o), mistake: OP_NAMES[o] }; }),
      order: OPS.map(expr),
      explain: story[1] + ' 식은 ' + expr(op) + (op === '÷' ? ' = ' + josa(x.q, 'ieyo') : op === '−' ? ' = ' + josa(x.n - x.d, 'ieyo') : ' = ' + josa(x.n * x.d, 'ieyo')) + '.'
    };
  }

  // ───────── 2관 곱셈구구 짝꿍 ─────────

  function makeFact(rng) {
    var x = numbers(2, 9, 9, 81, true, rng);
    return {
      kind: 'fact',
      question: divText(x.n, x.d) + '의 몫은?',
      answerText: plain(x.q),
      wrongs: wrongsOf(x.q, [c(x.d, 'divisor')], NEAR, plain, rng, 'divisor'),
      explain: x.d + ' × ' + x.q + ' = ' + x.n + ', 그래서 ' + divText(x.n, x.d) + ' = ' + josa(x.q, 'ieyo') + '.',
      pic: { type: 'table', d: x.d }
    };
  }

  function makePair(kind, rng, given) {
    var x = given || numbers(2, 9, 9, 81, false, rng);
    if (kind === 'to-div') {
      var by = ri(0, 1, rng) ? [x.d, x.q] : [x.q, x.d]; // 나눗셈식 둘 가운데 하나
      return {
        kind: kind,
        question: x.d + ' × ' + x.q + ' = ' + josa(x.n, 'ro') + ' 만들 수 있는 나눗셈식은?',
        answerText: divText(x.n, by[0]) + ' = ' + by[1],
        wrongs: [{ token: divText(x.n, by[0]) + ' = ' + by[0], mistake: 'twice' }, { token: divText(by[0], x.n) + ' = ' + by[1], mistake: 'flip' }],
        explain: divText(x.n, x.d) + ' = ' + x.q + ', ' + divText(x.n, x.q) + ' = ' + x.d + ' 이렇게 둘을 만들 수 있어요.'
      };
    }
    return {
      kind: kind,
      question: divText(x.n, x.d) + ' = ' + josa(x.q, 'eul') + ' 곱셈식으로 바꾸면?',
      answerText: x.d + ' × ' + x.q + ' = ' + x.n,
      wrongs: [{ token: x.d + ' × ' + x.d + ' = ' + x.n, mistake: 'twice' }, { token: x.n + ' × ' + x.d + ' = ' + x.q, mistake: 'flip' }],
      explain: '나누는 수와 몫을 곱하면 나누어지는 수가 돼요. ' + x.d + ' × ' + x.q + ' = ' + josa(x.n, 'ieyo') + '.'
    };
  }

  function makeBlank(kind, rng) {
    var x = numbers(2, 9, 9, 81, true, rng);
    var whole = divText(x.n, x.d) + ' = ' + josa(x.q, 'ieyo') + '.';
    if (kind === 'blank-d') {
      return {
        kind: kind,
        question: x.n + ' ÷ □ = ' + x.q + '에서 □에 알맞은 수는?',
        answerText: plain(x.d),
        wrongs: wrongsOf(x.d, [c(x.q, 'divisor'), c(x.n - x.q, 'sub')], NEAR, plain, rng),
        explain: x.q + ' × ' + x.d + ' = ' + x.n + ', 그래서 ' + whole,
        pic: { type: 'table', d: x.q }
      };
    }
    var cands = [c(x.d + x.q, 'add'), c(x.n + x.d, 'table'), c(x.n - x.d, 'table'), c(x.n + x.q, 'table'), c(x.n - x.q, 'table')];
    return {
      kind: kind,
      question: '□ ÷ ' + x.d + ' = ' + x.q + '에서 □에 알맞은 수는?',
      answerText: plain(x.n),
      wrongs: wrongsOf(x.n, cands, [1, -1], plain, rng),
      explain: x.d + ' × ' + x.q + ' = ' + x.n + ', 그래서 ' + whole
    };
  }

  // [글, 답의 단위, 묶어 세기인지, 풀이의 앞말]
  var STORIES = [
    ['연필 {n}자루를 {d}명에게 똑같이 나누면 한 명이 몇 자루씩 가질까요?', '자루', false, '한 명이'],
    ['색종이 {n}장을 {d}모둠에 똑같이 나누면 한 모둠은 몇 장씩일까요?', '장', false, '한 모둠은'],
    ['책 {n}권을 책꽂이 {d}칸에 똑같이 꽂으면 한 칸에 몇 권씩일까요?', '권', false, '한 칸에'],
    ['꽃 {n}송이를 꽃병 {d}개에 똑같이 꽂으면 한 꽃병에 몇 송이씩일까요?', '송이', false, '한 꽃병에'],
    ['학생 {n}명이 한 줄에 {d}명씩 서면 몇 줄이 될까요?', '줄', true, '모두'],
    ['귤 {n}개를 한 봉지에 {d}개씩 담으면 몇 봉지가 될까요?', '봉지', true, '모두'],
    ['책 {n}쪽을 하루에 {d}쪽씩 읽으면 며칠이 걸릴까요?', '일', true, '모두'],
    ['리본 {n}cm를 {d}cm씩 자르면 몇 도막이 될까요?', '도막', true, '모두']
  ];

  function makeStory(rng) {
    var x = numbers(2, 9, 9, 81, true, rng);
    var s = pick(STORIES, rng);
    return {
      kind: 'story',
      group: s[2],
      question: s[0].replace('{n}', x.n).replace('{d}', x.d),
      answerText: x.q + s[1],
      wrongs: quotientWrongs(x, s[1], rng),
      explain: divText(x.n, x.d) + ' = ' + x.q + ', ' + s[3] + ' ' + josa(x.q + s[1], 'ieyo') + '.',
      pic: { type: 'table', d: x.d }
    };
  }

  // ───────── 3관 몫과 나머지 (3-2 맛보기) ─────────

  function remText(q, r) { return '몫 ' + q + ', 나머지 ' + r; }
  // 몫과 나머지를 한 수로(몫 × 100 + 나머지) 놓고 자리를 정한다
  function quoOf(v) { return Math.floor(v / 100); }
  function remOf(v) { return v % 100; }

  function makeRem(rng, given) {
    var d = given ? given.d : ri(3, 9, rng);
    var q = given ? given.q : ri(2, 8, rng);
    var r = given ? given.r : ri(1, d - 1, rng);
    var n = d * q + r;
    var answer = q * 100 + r;
    function pair(a, b, mistake) { return c(a * 100 + b, mistake); }
    var seen = {};
    seen[answer] = true;
    function fresh(x) {
      if (quoOf(x.v) < 1 || remOf(x.v) < 1 || seen[x.v]) return false;
      seen[x.v] = true;
      return true;
    }
    var natural = [pair(q - 1, r + d, 'less'), pair(q + 1, d - r, 'over'), pair(r, q, 'swap')].filter(fresh);
    var near = [pair(q + 1, r, SLIP), pair(q - 1, r, SLIP)];
    [r + 1, r - 1, r + 2].forEach(function (v) { if (v > 0 && v < d) near.push(pair(q, v, SLIP)); });
    var all = natural.concat(near.filter(fresh));
    // 한 오답은 몫이, 다른 오답은 나머지가 정답과 같으면 둘이 겹치는 곳이 곧 정답이다
    function ok(p) {
      function half(a, b) { return quoOf(a.v) === q && remOf(b.v) === r; }
      return !half(p[0], p[1]) && !half(p[1], p[0]);
    }
    var got = S.bySlot([S.pairs(natural, 2).filter(ok), S.pairs(all, 1).filter(ok), S.pairs(all, 0).filter(ok)],
      S.rankBy(function (x) { return x.v < answer; }), rng,
      { prefer: function (p) { return p[0].mistake === 'less' || p[1].mistake === 'less'; } });
    return {
      kind: 'rem',
      question: divText(n, d) + '의 몫과 나머지는?',
      answerText: remText(q, r),
      wrongs: got.pair.map(function (x) { return { token: remText(quoOf(x.v), remOf(x.v)), mistake: x.mistake }; }),
      explain: d + ' × ' + q + ' = ' + d * q + '. ' + n + '에서 ' + josa(d * q, 'eul') + ' 빼면 ' + josa(r, 'i') + ' 남아요. ' + josa(remText(q, r), 'ieyo') + '.',
      pic: { type: 'table', d: d }
    };
  }

  function makeLeft(rng) {
    var d = ri(4, 9, rng);
    var q = ri(2, 8, rng);
    var r = ri(1, 10, rng) === 1 ? 1 : ri(2, d - 1, rng); // 답이 1이면 더 작은 보기가 없어 드물게
    var n = d * q + r;
    return {
      kind: 'left',
      question: '사탕 ' + n + '개를 ' + d + '명에게 똑같이 나누면 몇 개가 남을까요?',
      answerText: r + '개',
      wrongs: wrongsOf(r, [c(q, 'quotient'), c(d - r, 'short'), c(r + d, 'less')], NEAR, function (v) { return v + '개'; }, rng),
      explain: '한 명에게 ' + q + '개씩 주면 ' + d * q + '개예요. ' + n + '에서 ' + josa(d * q, 'eul') + ' 빼면 ' + r + '개가 남아요.',
      pic: { type: 'rows', total: n, per: d, item: '🍬', note: '모두에게 하나씩 준 것을 한 줄로 묶었어요' }
    };
  }

  function makeFits(rng) {
    var x = numbers(3, 9, 9, 81, true, rng);
    var cands = [];
    for (var v = x.n - 9; v <= x.n + 9; v += 1) if (v > x.d && v % x.d !== 0) cands.push(c(v, 'left'));
    return {
      kind: 'fits',
      question: '나머지 없이 똑같이 나눌 수 있는 것은?',
      answerText: divText(x.n, x.d),
      wrongs: wrongsOf(x.n, cands, [], function (t) { return divText(t, x.d); }, rng),
      explain: x.d + ' × ' + x.q + ' = ' + x.n + ', 그래서 ' + josa(divText(x.n, x.d), 'eun') + ' 남는 것이 없어요.',
      pic: { type: 'table', d: x.d }
    };
  }

  // ───────── 첫 힌트 (26자 안, 답을 말하지 않음). 이름이 없는 실수는 etc ─────────

  var SHARE_HINTS = { divisor: '똑같이 나눈 한쪽의 수를 물어요', sub: '빼지 말고 똑같이 나눠 봐요', etc: '하나씩 돌아가며 나눠 줘 봐요' };
  var GROUP_HINTS = { divisor: '몇 개씩이 아니라 몇 묶음인지 물어요', sub: '빼지 말고 묶음을 세어 봐요', etc: '같은 수씩 묶으면 몇 묶음인지 세어요' };
  var HINTS = {
    share: SHARE_HINTS,
    group: GROUP_HINTS,
    'sub-count': { divisor: '얼마씩이 아니라 몇 번인지 물어요', etc: '0이 될 때까지 몇 번 뺐는지 세어요' },
    'sub-expr': { swap: '한 번에 얼마씩 뺐는지 봐요', etc: '뺀 횟수가 몫이에요' },
    'story-op': { 'op-mul': '똑같은 수가 여러 번 있을 때 곱해요', 'op-sub': '덜어 내고 남은 것을 물을 때 빼요', etc: '똑같이 나누거나 묶을 때 나눠요' },
    fact: { divisor: '나누는 수 말고 몫을 찾아요', etc: '나누는 수의 단 곱셈구구에서 찾아요' },
    'to-div': { flip: '가장 큰 수를 나누어야 해요', etc: '곱셈식의 세 수가 다 들어가야 해요' },
    'to-mul': { flip: '나누는 수와 몫을 곱해 봐요', etc: '나눗셈식의 세 수가 다 들어가야 해요' },
    'blank-d': { divisor: '몫 말고 나누는 수를 찾아요', etc: '몫의 단 곱셈구구에서 찾아요' },
    'blank-n': { etc: '나누는 수와 몫을 곱해 봐요' },
    rem: { less: '나머지가 커서 한 번 더 나눌 수 있어요', over: '곱한 값이 넘으면 모자라요', swap: '몫과 나머지의 자리를 다시 봐요', etc: '나누는 수의 단에서 넘지 않게 찾아요' },
    left: { quotient: '나눠 준 수 말고 남은 수를 물어요', 'short': '모자란 수 말고 남은 수를 물어요', less: '남은 것으로 한 번 더 나눌 수 있어요', etc: '나누어 준 것을 모두 빼 봐요' },
    fits: { etc: '나누는 수의 단에 있는 수를 찾아요' }
  };

  function hintsOf(p) {
    var table = p.kind === 'story' ? (p.group ? GROUP_HINTS : SHARE_HINTS) : HINTS[p.kind];
    var out = {};
    p.wrongs.forEach(function (w) { out[w.mistake] = table[w.mistake] || table.etc; });
    return out;
  }

  // ───────── 문제와 한 판 ─────────

  // given(선택, 살펴보기용): 쓸 수를 정해 준다. share·group·to-div·to-mul은 { n, d, q }, rem은 { d, q, r }
  function makeProblem(kind, rng, given) {
    switch (kind) {
      case 'share': case 'group': return makeShare(kind, rng, given);
      case 'sub-count': case 'sub-expr': return makeSub(kind, rng);
      case 'story-op': return makeStoryOp(rng);
      case 'fact': return makeFact(rng);
      case 'to-div': case 'to-mul': return makePair(kind, rng, given);
      case 'blank-d': case 'blank-n': return makeBlank(kind, rng);
      case 'story': return makeStory(rng);
      case 'rem': return makeRem(rng, given);
      case 'left': return makeLeft(rng);
      case 'fits': return makeFits(rng);
      default: throw new Error('모르는 유형: ' + kind);
    }
  }

  // 1관은 「한 접시의 수」와 「접시의 수」의 차례를 섞고, 2관의 몫 문제 둘은 나누는 수가 다르다
  function makeRound(lab, rng) {
    function make(kind) { return makeProblem(kind, rng); }
    if (lab === 1) {
      var two = ri(0, 1, rng) ? ['share', 'group'] : ['group', 'share'];
      return two.concat([pick(['sub-count', 'sub-expr'], rng), 'story-op']).map(make);
    }
    if (lab === 2) {
      var first = make('fact');
      var second;
      do { second = make('fact'); } while (second.pic.d === first.pic.d);
      return [first, make(pick(['to-div', 'to-mul'], rng)), second, make(pick(['blank-d', 'blank-n'], rng)), make('story')];
    }
    return ['rem', 'left', 'fits'].map(make);
  }

  global.DivConceptPractice = { PREFIX: PREFIX, KINDS: KINDS, makeProblem: makeProblem, makeRound: makeRound, hintsOf: hintsOf, numbers: numbers };
})(typeof window !== 'undefined' ? window : globalThis);
