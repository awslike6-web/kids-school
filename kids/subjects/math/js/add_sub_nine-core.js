// 1-1 수학 「덧셈과 뺄셈」 계산 부품 (window.AddSubNineCore) — docs/math_1-1_addsub_spec.md §5. 화면 없이 문제·오답·힌트만 만든다.
// 초안: 안티그래비티 Hydrogen, 검토·수정: Claude

(function (global) {
  'use strict';

  var Nine = global.NineCore;
  var josa = Nine.josa;
  var countWord = Nine.countWord;
  var FRUITS = Nine.FRUITS;

  var LAB_KINDS = {
    1: ['gather-basket', 'gather-tree', 'gather-pair'],
    2: ['split-pocket', 'split-tree', 'split-pair'],
    3: ['add-join', 'add-eq', 'add-calc'],
    4: ['sub-take', 'sub-eq', 'sub-compare'],
    5: ['zero-add', 'zero-sub', 'zero-pick'],
    6: ['story-op', 'story-eq', 'story-solve']
  };

  var JOIN = [
    { emoji: '🐦', name: '새', unit: '마리', come: '더 날아와요', tap: '하나 더 부르기' },
    { emoji: '🐟', name: '물고기', unit: '마리', come: '더 헤엄쳐 와요', tap: '하나 더 부르기' },
    { emoji: '🚗', name: '자동차', unit: '대', come: '더 들어와요', tap: '하나 더 부르기' }
  ];

  var TAKE = [
    { emoji: '🎈', name: '풍선', unit: '개', gone: '터져요', tap: '하나 터뜨리기' },
    { emoji: '🍪', name: '과자', unit: '개', gone: '먹어요', josa: 'eul', tap: '하나 먹기' },
    { emoji: '🐦', name: '새', unit: '마리', gone: '날아가요', tap: '하나 보내기' }
  ];

  var HINTS = {
    'off-by-one': '하나씩 짚으며 세어요',
    'only-one': '두 쪽을 모두 봐요',
    'whole-again': '전체 말고 빈 곳을 봐요',
    'add-instead': '남은 것만 세어 봐요',
    'sub-instead': '모두 모아 세어 봐요',
    'pair-less': '모으면 조금 모자라요',
    'pair-more': '모으면 너무 많아요',
    'wrong-count': '그림을 다시 세어 봐요',
    'wrong-sign': '더하기인지 빼기인지 봐요',
    'take-left': '없어진 수를 세어 봐요',
    'count-row': '짝이 없는 것만 세어요',
    'zero-wipes': '0은 아무것도 없는 거예요',
    'zero-keeps': '모두 빼면 하나도 없어요',
    'not-all': '모두 빼야 0이 돼요',
    'op-swap-join': '새로 와서 늘었어요',
    'op-swap-combine': '두 무리를 한데 모아요',
    'op-swap-take': '없어져서 줄었어요',
    'op-swap-compare': '짝 짓고 남은 것을 세어요',
    'wrong-number': '이야기 속 수를 다시 봐요'
  };

  // --- 기본 무작위 도우미 ---
  function getRng(rng) { return typeof rng === 'function' ? rng : Math.random; }
  function randInt(rng, min, max) { return min + Math.floor(rng() * (max - min + 1)); }
  function pick(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

  function shuffle(rng, arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = copy[i]; copy[i] = copy[j]; copy[j] = tmp;
    }
    return copy;
  }

  function pickTwoFruits(rng) {
    var first = pick(rng, FRUITS);
    var rest = FRUITS.filter(function (f) { return f.name !== first.name; });
    return [first, pick(rng, rest)];
  }

  // 합이 n이고 서로 다른 두 수 (1~9) 고르기
  function pickAddPair(rng, n, maxPart) {
    var hi = Math.min(maxPart || 8, n - 1);
    var lo = Math.max(1, n - hi);
    var candidates = [];
    for (var a = lo; a <= hi; a++) {
      if (a !== n - a) candidates.push(a);
    }
    var picked = candidates.length ? pick(rng, candidates) : randInt(rng, lo, hi);
    return [picked, n - picked];
  }

  // --- 읽기 글 변환 ---
  function speakText(text) {
    var s = String(text || '');
    s = s.replace(/(\d+)\s*=\s*□/g, function (_, n) { return josa(n, 'eun') + ' 얼마예요?'; });
    s = s.replace(/(\d+)\s*=\s*/g, function (_, n) { return josa(n, 'eun') + ' '; });
    s = s.replace(/□/g, '얼마');
    s = s.replace(/\s*\+\s*/g, ' 더하기 ');
    s = s.replace(/\s*[−-]\s*/g, ' 빼기 ');
    s = s.replace(/(\d+)\s*(대|송이)/g, function (_, n, unit) {
      var w = countWord(Number(n));
      return (w || n) + ' ' + unit;
    });
    return Nine.speakText(s);
  }

  // --- 이야기 소재 (종류마다 3가지 이상) ---
  var STORY_THEMES = {
    join: [
      { item: '오리', unit: '마리', emoji: '🦆', make: function (a, b) {
        return '연못에 ' + josa(this.item, 'i') + ' ' + a + '마리 있어요. ' + b + '마리가 더 왔어요. ' + josa(this.item, 'eun') + ' 몇 마리가 되었을까요?';
      }},
      { item: '참새', unit: '마리', emoji: '🐦', make: function (a, b) {
        return '나뭇가지에 ' + josa(this.item, 'i') + ' ' + a + '마리 앉아 있어요. ' + b + '마리가 더 날아왔어요. ' + josa(this.item, 'eun') + ' 몇 마리가 되었을까요?';
      }},
      { item: '토끼', unit: '마리', emoji: '🐰', make: function (a, b) {
        return '풀밭에 ' + josa(this.item, 'i') + ' ' + a + '마리 놀고 있어요. ' + b + '마리가 더 뛰어왔어요. ' + josa(this.item, 'eun') + ' 몇 마리가 되었을까요?';
      }}
    ],
    combine: [
      { item: '구슬', unit: '개', e1: '🔴', e2: '🔵', make: function (a, b) {
        return '빨간 ' + this.item + ' ' + a + '개와 파란 ' + this.item + ' ' + b + '개를 한 통에 담아요. 통에는 ' + josa(this.item, 'i') + ' 몇 개일까요?';
      }},
      { item: '꽃', unit: '송이', e1: '🌷', e2: '🌼', make: function (a, b) {
        return '빨간 ' + this.item + ' ' + a + '송이와 노란 ' + this.item + ' ' + b + '송이를 꽃병에 꽂아요. 꽃병에는 ' + josa(this.item, 'i') + ' 몇 송이일까요?';
      }},
      { item: '과일', unit: '개', e1: '🍊', e2: '🍎', make: function (a, b) {
        return '귤 ' + a + '개와 사과 ' + b + '개를 한 상자에 담아요. 상자에는 ' + josa(this.item, 'i') + ' 몇 개일까요?';
      }}
    ],
    take: [
      { item: '과자', unit: '개', emoji: '🍪', make: function (a, b) {
        return josa(this.item, 'i') + ' ' + a + '개 있어요. ' + b + '개를 먹었어요. 접시에는 ' + josa(this.item, 'i') + ' 몇 개 있을까요?';
      }},
      { item: '사탕', unit: '개', emoji: '🍬', make: function (a, b) {
        return josa(this.item, 'i') + ' ' + a + '개 있어요. 친구에게 ' + b + '개를 주었어요. 내 손에는 ' + josa(this.item, 'i') + ' 몇 개 있을까요?';
      }},
      { item: '풍선', unit: '개', emoji: '🎈', make: function (a, b) {
        return josa(this.item, 'i') + ' ' + a + '개 있어요. ' + b + '개가 날아갔어요. 손에 쥔 ' + josa(this.item, 'eun') + ' 몇 개 있을까요?';
      }}
    ],
    compare: [
      { item: '사과', unit: '개', e1: '🍎', e2: '🍊', other: '귤', make: function (a, b) {
        return josa(this.item, 'i') + ' ' + a + '개, ' + josa(this.other, 'i') + ' ' + b + '개 있어요. ' + josa(this.item, 'eun') + ' ' + this.other + '보다 몇 개 더 많을까요?';
      }},
      { item: '딸기', unit: '개', e1: '🍓', e2: '🍌', other: '바나나', make: function (a, b) {
        return josa(this.item, 'i') + ' ' + a + '개, ' + josa(this.other, 'i') + ' ' + b + '개 있어요. ' + josa(this.item, 'eun') + ' ' + this.other + '보다 몇 개 더 많을까요?';
      }},
      { item: '강아지', unit: '마리', e1: '🐶', e2: '🐱', other: '고양이', make: function (a, b) {
        return josa(this.item, 'i') + ' ' + a + '마리, ' + josa(this.other, 'i') + ' ' + b + '마리 있어요. ' + josa(this.item, 'eun') + ' ' + this.other + '보다 몇 마리 더 많을까요?';
      }}
    ]
  };

  function makeStoryData(rng) {
    var type = pick(rng, ['join', 'combine', 'take', 'compare']);
    var theme = pick(rng, STORY_THEMES[type]);
    var op = (type === 'join' || type === 'combine') ? '+' : '−';
    var a, b, n, pics;
    if (op === '+') {
      n = randInt(rng, 3, 9);
      var pair = pickAddPair(rng, n, 8);
      a = pair[0]; b = pair[1];
    } else {
      a = randInt(rng, 3, 9);
      b = randInt(rng, 1, a - 1);
      n = a - b;
    }
    if (type === 'combine' || type === 'compare') {
      pics = [{ emoji: theme.e1, n: a }, { emoji: theme.e2, n: b }];
    } else {
      // 늘고 주는 이야기는 처음 수만 보여 준다(빼는 수를 따로 그리면 더한 것처럼 보임)
      pics = [{ emoji: theme.emoji, n: a }];
    }
    return {
      story: theme.make(a, b),
      type: type,
      op: op,
      a: a,
      b: b,
      n: n,
      item: theme.item,
      unit: theme.unit,
      pics: pics
    };
  }

  // --- 문제 생성기 (BUILDERS) ---
  var BUILDERS = {
    'gather-basket': function (rng) {
      var n = randInt(rng, 3, 9);
      var pair = pickAddPair(rng, n, 7);
      var a = pair[0], b = pair[1];
      var fruit = pick(rng, FRUITS);
      var question = josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' 모으면?';
      return {
        kind: 'gather-basket', a: a, b: b, n: n, fruit: fruit,
        question: question,
        speak: speakText(question),
        answerText: String(n),
        explain: josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' 모으면 ' + josa(n, 'ieyo') + '.'
      };
    },
    'gather-tree': function (rng) {
      var n = randInt(rng, 3, 9);
      var pair = pickAddPair(rng, n, 7);
      var a = pair[0], b = pair[1];
      var fruit = pick(rng, FRUITS);
      return {
        kind: 'gather-tree', a: a, b: b, n: n, fruit: fruit,
        question: '두 수를 모으면?',
        speak: speakText(josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' 모으면 얼마예요?'),
        answerText: String(n),
        explain: josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' 모으면 ' + josa(n, 'ieyo') + '.'
      };
    },
    'gather-pair': function (rng) {
      var n = randInt(rng, 4, 9);
      var a = randInt(rng, 1, n - 1);
      var b = n - a;
      var question = '모아서 ' + josa(n, 'i') + ' 되는 두 수는?';
      return {
        kind: 'gather-pair', n: n, a: a, b: b,
        question: question,
        speak: speakText(question),
        answerText: josa(a, 'gwa') + ' ' + b,
        explain: josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' 모으면 ' + josa(n, 'ieyo') + '.'
      };
    },
    'split-pocket': function (rng) {
      var n = randInt(rng, 3, 9);
      var a = randInt(rng, 1, Math.min(4, n - 1));
      var b = n - a;
      var intro = '구슬 ' + n + '개 중 ' + a + '개를 왼쪽 주머니에 담아요.';
      var question = josa(n, 'eun') + ' ' + josa(a, 'gwa') + ' 몇으로 가를까요?';
      return {
        kind: 'split-pocket', n: n, a: a, b: b,
        intro: intro,
        introSpeak: speakText(intro),
        question: question,
        speak: speakText(question),
        answerText: String(b),
        explain: josa(n, 'eul') + ' 가르면 ' + josa(a, 'gwa') + ' ' + josa(b, 'ieyo') + '.'
      };
    },
    'split-tree': function (rng) {
      var n = randInt(rng, 3, 9);
      var a = randInt(rng, 1, n - 1);
      var b = n - a;
      return {
        kind: 'split-tree', n: n, a: a, b: b,
        question: '빈 곳에 들어갈 수는?',
        speak: speakText(josa(n, 'eun') + ' ' + josa(a, 'gwa') + ' 몇으로 가를까요?'),
        answerText: String(b),
        explain: josa(n, 'eul') + ' 가르면 ' + josa(a, 'gwa') + ' ' + josa(b, 'ieyo') + '.'
      };
    },
    'split-pair': function (rng) {
      var n = randInt(rng, 4, 9);
      var a = randInt(rng, 1, n - 1);
      var b = n - a;
      var question = josa(n, 'eul') + ' 바르게 가른 것은?';
      return {
        kind: 'split-pair', n: n, a: a, b: b,
        question: question,
        speak: speakText(question),
        answerText: josa(a, 'gwa') + ' ' + b,
        explain: josa(n, 'eul') + ' 가르면 ' + josa(a, 'gwa') + ' ' + josa(b, 'ieyo') + '.'
      };
    },
    'add-join': function (rng) {
      var scene = pick(rng, JOIN);
      var b = randInt(rng, 1, 4);
      var n = randInt(rng, Math.max(3, b + 1), 9);
      var a = n - b;
      var intro = scene.name + ' ' + josa(a + scene.unit, 'i') + ' 있어요. ' + josa(b + scene.unit, 'i') + ' ' + scene.come + '.';
      var question = '모두 몇 ' + scene.unit + '예요?';
      return {
        kind: 'add-join', scene: scene, a: a, b: b, n: n,
        intro: intro,
        introSpeak: speakText(intro),
        question: question,
        speak: speakText(question),
        answerText: String(n),
        explain: a + scene.unit + '에 ' + josa(b + scene.unit, 'eul') + ' 더하면 ' + josa(n, 'ieyo') + '.'
      };
    },
    'add-eq': function (rng) {
      var n = randInt(rng, 3, 9);
      var pair = pickAddPair(rng, n, 8);
      var a = pair[0], b = pair[1];
      var fruits = pickTwoFruits(rng);
      var question = '그림에 맞는 덧셈식은?';
      return {
        kind: 'add-eq', a: a, b: b, n: n, fruit: fruits[0], other: fruits[1],
        question: question,
        speak: speakText(question),
        answerText: a + ' + ' + b + ' = ' + n,
        explain: a + '에 ' + josa(b, 'eul') + ' 더하면 ' + josa(n, 'ieyo') + '.'
      };
    },
    'add-calc': function (rng) {
      var n = randInt(rng, 2, 9);
      var a = randInt(rng, 1, n - 1);
      var b = n - a;
      var question = a + ' + ' + b + ' = □';
      return {
        kind: 'add-calc', a: a, b: b, n: n,
        question: question,
        speak: speakText(question),
        answerText: String(n),
        explain: a + ' 더하기 ' + josa(b, 'eun') + ' ' + josa(n, 'ieyo') + '.'
      };
    },
    'sub-take': function (rng) {
      var scene = pick(rng, TAKE);
      var b = randInt(rng, 1, 4);
      var n = randInt(rng, Math.max(3, b + 1), 9);
      var a = n - b;
      var intro = scene.name + ' ' + josa(n + scene.unit, 'i') + ' 있어요. ' + josa(b + scene.unit, scene.josa || 'i') + ' ' + scene.gone + '.';
      var question = '남은 것은 몇 ' + scene.unit + '예요?';
      return {
        kind: 'sub-take', scene: scene, n: n, b: b, a: a,
        intro: intro,
        introSpeak: speakText(intro),
        question: question,
        speak: speakText(question),
        answerText: String(a),
        explain: n + '에서 ' + josa(b, 'eul') + ' 빼면 ' + josa(a, 'ieyo') + '.'
      };
    },
    'sub-eq': function (rng) {
      var n = randInt(rng, 3, 9);
      var candidates = [];
      for (var b = 1; b < n; b++) {
        if (b !== n - b) candidates.push(b);
      }
      var pickedB = pick(rng, candidates);
      var a = n - pickedB;
      var fruit = pick(rng, FRUITS);
      var question = '그림에 맞는 뺄셈식은?';
      return {
        kind: 'sub-eq', n: n, b: pickedB, a: a, fruit: fruit,
        question: question,
        speak: speakText(question),
        answerText: n + ' − ' + pickedB + ' = ' + a,
        explain: n + '에서 ' + josa(pickedB, 'eul') + ' 빼면 ' + josa(a, 'ieyo') + '.'
      };
    },
    'sub-compare': function (rng) {
      var a = randInt(rng, 3, 7);
      var b = randInt(rng, 1, a - 1);
      var n = a - b;
      var fruits = pickTwoFruits(rng);
      var question = josa(fruits[0].name, 'eun') + ' ' + fruits[1].name + '보다 몇 개 더 많아요?';
      return {
        kind: 'sub-compare', a: a, b: b, n: n, fruit: fruits[0], other: fruits[1],
        question: question,
        speak: speakText(question),
        answerText: String(n),
        explain: a + '에서 ' + josa(b, 'eul') + ' 빼면 ' + josa(n, 'ieyo') + '.'
      };
    },
    'zero-add': function (rng) {
      var num = randInt(rng, 2, 7);
      var zeroFirst = rng() < 0.5;
      var a = zeroFirst ? 0 : num;
      var b = zeroFirst ? num : 0;
      var fruit = pick(rng, FRUITS);
      var question = a + ' + ' + b + ' = □';
      return {
        kind: 'zero-add', a: a, b: b, n: num, fruit: fruit,
        question: question,
        speak: speakText(question),
        answerText: String(num),
        explain: '0을 더해도 그대로 ' + josa(num, 'ieyo') + '.'
      };
    },
    'zero-sub': function (rng) {
      var n = randInt(rng, 2, 7);
      var subAll = rng() < 0.5;
      var b = subAll ? n : 0;
      var a = n - b;
      var fruit = pick(rng, FRUITS);
      var question = n + ' − ' + b + ' = □';
      return {
        kind: 'zero-sub', n: n, b: b, a: a, fruit: fruit,
        question: question,
        speak: speakText(question),
        answerText: String(a),
        explain: subAll ? '같은 수를 빼면 0이에요.' : '0을 빼면 그대로 ' + josa(a, 'ieyo') + '.'
      };
    },
    'zero-pick': function (rng) {
      var n = randInt(rng, 2, 9);
      return {
        kind: 'zero-pick', n: n,
        question: '답이 0인 식은?',
        speak: speakText('답이 0인 식은 무엇일까요?'),
        answerText: n + ' − ' + n,
        explain: n + '에서 ' + josa(n, 'eul') + ' 모두 빼면 0이에요.'
      };
    },
    'story-op': function (rng) {
      var d = makeStoryData(rng);
      var question = '더할까요, 뺄까요?';
      return {
        kind: 'story-op', story: d.story, type: d.type, op: d.op,
        a: d.a, b: d.b, n: d.n, item: d.item, unit: d.unit, pics: d.pics,
        order: ['더하기', '빼기'],
        question: question,
        speak: speakText(d.story + ' ' + question),
        answerText: d.op === '+' ? '더하기' : '빼기',
        explain: d.op === '+' ? d.a + '에 ' + josa(d.b, 'eul') + ' 더하면 ' + josa(d.n, 'ieyo') + '.' : d.a + '에서 ' + josa(d.b, 'eul') + ' 빼면 ' + josa(d.n, 'ieyo') + '.'
      };
    },
    'story-eq': function (rng) {
      var d = makeStoryData(rng);
      var question = '알맞은 식은?';
      return {
        kind: 'story-eq', story: d.story, type: d.type, op: d.op,
        a: d.a, b: d.b, n: d.n, item: d.item, unit: d.unit, pics: d.pics,
        question: question,
        speak: speakText(d.story + ' ' + question),
        answerText: d.a + ' ' + d.op + ' ' + d.b,
        explain: d.a + ' ' + d.op + ' ' + d.b + ' = ' + josa(d.n, 'ieyo') + '.'
      };
    },
    'story-solve': function (rng) {
      var d = makeStoryData(rng);
      var opQuestion = '더할까요, 뺄까요?';
      return {
        kind: 'story-solve', story: d.story, type: d.type, op: d.op,
        a: d.a, b: d.b, n: d.n, item: d.item, unit: d.unit, pics: d.pics,
        opQuestion: opQuestion,
        question: d.a + ' ' + d.op + ' ' + d.b + ' = □',
        speak: speakText(d.story + ' ' + opQuestion),
        answerText: String(d.n),
        explain: d.a + ' ' + d.op + ' ' + d.b + ' = ' + josa(d.n, 'ieyo') + '.'
      };
    }
  };

  function makeProblem(kind, rng) {
    var r = getRng(rng);
    var builder = BUILDERS[kind];
    if (!builder) throw new Error('Unknown kind: ' + kind);
    return builder(r);
  }

  // --- 오답 생성 ---
  // 수(0~9)를 고르는 문제에서 정답 위치(가장 작음/가운데/가장 큼)가 치우치지 않게 고른다.
  function pickNumberDistractors(ans, misconception, rng) {
    var ranks = [];
    if (ans <= 7) ranks.push(0); // 정답이 가장 작음 (둘 다 > ans)
    if (ans >= 1 && ans <= 8) ranks.push(1); // 정답이 가운데 (하나는 <, 하나는 >)
    if (ans >= 2) ranks.push(2); // 정답이 가장 큼 (둘 다 < ans)
    var rank = pick(rng, ranks);

    var belowPool = [];
    var abovePool = [];
    var d;
    for (d = 1; d <= 3; d++) {
      if (ans - d >= 0) belowPool.push(ans - d);
      if (ans + d <= 9) abovePool.push(ans + d);
    }
    for (d = 4; d <= 9; d++) {
      if (ans - d >= 0) belowPool.push(ans - d);
      if (ans + d <= 9) abovePool.push(ans + d);
    }

    var out = [];
    var used = {};
    used[ans] = true;

    function addChoice(val, tag) {
      if (val < 0 || val > 9 || used[val]) return false;
      used[val] = true;
      out.push({ text: String(val), mistake: tag });
      return true;
    }

    function takeFromPool(pool, tag) {
      var avail = pool.filter(function (v) { return !used[v]; });
      var near = avail.filter(function (v) { return Math.abs(v - ans) <= 3; });
      var chosen = near.length ? pick(rng, near) : pick(rng, avail);
      // 무작위로 고른 수가 오개념 값과 같으면 그 힌트를 준다
      return addChoice(chosen, misconception && misconception.val === chosen ? misconception.mistake : tag);
    }

    // 오개념 후보가 고른 자리(rank)와 맞으면 절반 확률로 먼저 넣는다.
    if (misconception && rng() < 0.55) {
      var mv = misconception.val;
      var fits = (rank === 0 && mv > ans) || (rank === 2 && mv < ans) || (rank === 1 && mv !== ans);
      if (fits) addChoice(mv, misconception.mistake);
    }

    if (rank === 0) {
      while (out.length < 2) takeFromPool(abovePool, 'off-by-one');
    } else if (rank === 2) {
      while (out.length < 2) takeFromPool(belowPool, 'off-by-one');
    } else {
      var hasBelow = out.some(function (c) { return Number(c.text) < ans; });
      var hasAbove = out.some(function (c) { return Number(c.text) > ans; });
      if (!hasBelow) takeFromPool(belowPool, 'off-by-one');
      if (!hasAbove && out.length < 2) takeFromPool(abovePool, 'off-by-one');
    }
    return out;
  }

  function getMisconception(p, rng) {
    var k = p.kind;
    if (k === 'gather-basket' || k === 'gather-tree' || k === 'add-join' || k === 'add-calc') {
      var candidates = [];
      if (p.a !== p.n) candidates.push({ val: p.a, mistake: 'only-one' });
      if (p.b !== p.n) candidates.push({ val: p.b, mistake: 'only-one' });
      if (p.a > p.b && p.a - p.b >= 0) candidates.push({ val: p.a - p.b, mistake: 'sub-instead' });
      return candidates.length ? pick(rng, candidates) : null;
    }
    if (k === 'split-pocket' || k === 'split-tree') {
      return rng() < 0.5
        ? { val: p.n, mistake: 'whole-again' }
        : (p.a !== p.b ? { val: p.a, mistake: 'whole-again' } : null);
    }
    if (k === 'sub-take') {
      if (p.n + p.b <= 9) return { val: p.n + p.b, mistake: 'add-instead' };
      return p.b !== p.a ? { val: p.b, mistake: 'add-instead' } : null;
    }
    if (k === 'sub-compare') {
      return rng() < 0.5
        ? { val: p.a, mistake: 'count-row' }
        : (p.a + p.b <= 9 ? { val: p.a + p.b, mistake: 'add-instead' } : { val: p.b, mistake: 'count-row' });
    }
    if (k === 'story-solve') {
      if (p.op === '+' && p.a > p.b) return { val: p.a - p.b, mistake: 'sub-instead' };
      if (p.op === '−' && p.a + p.b <= 9) return { val: p.a + p.b, mistake: 'add-instead' };
    }
    return null;
  }

  function makePairChoice(sum, rng) {
    var lo = Math.max(1, sum - 8);
    var hi = Math.min(8, sum - 1);
    var x = randInt(rng, lo, hi);
    return josa(x, 'gwa') + ' ' + (sum - x);
  }

  function wrongPairChoices(p, rng) {
    var out = [];
    var used = {};
    used[p.answerText] = true;
    var specs = p.n === 9
      ? [{ sum: 8, mistake: 'pair-less' }, { sum: 7, mistake: 'pair-less' }]
      : [{ sum: p.n - 1, mistake: 'pair-less' }, { sum: Math.min(9, p.n + 1), mistake: 'pair-more' }];
    for (var i = 0; i < specs.length; i++) {
      var text = makePairChoice(specs[i].sum, rng);
      for (var tries = 0; tries < 10 && used[text]; tries++) {
        var altSum = Math.max(2, Math.min(9, specs[i].sum + (tries % 2 === 0 ? -1 : 1)));
        if (altSum !== p.n) text = makePairChoice(altSum, rng);
      }
      if (!used[text]) {
        used[text] = true;
        out.push({ text: text, mistake: specs[i].mistake });
      }
    }
    for (var s = 2; out.length < 2 && s <= 9; s++) {
      if (s === p.n) continue;
      var fallback = makePairChoice(s, rng);
      if (!used[fallback]) {
        used[fallback] = true;
        out.push({ text: fallback, mistake: s < p.n ? 'pair-less' : 'pair-more' });
      }
    }
    return out;
  }

  function wrongAddEqChoices(p, rng) {
    var out = [];
    var used = {};
    used[p.answerText] = true;
    used[p.b + ' + ' + p.a + ' = ' + p.n] = true; // 순서만 바꾼 식도 그림에 맞으므로 오답으로 쓰지 않는다
    if (rng() < 0.5) {
      var hi = Math.max(p.a, p.b), lo = Math.min(p.a, p.b);
      var signEq = hi + ' − ' + lo + ' = ' + (hi - lo);
      used[signEq] = true;
      out.push({ text: signEq, mistake: 'wrong-sign' });
    }
    var deltas = shuffle(rng, [[1, 0], [0, 1], [-1, 0], [0, -1], [1, -1], [-1, 1]]);
    for (var i = 0; i < deltas.length && out.length < 2; i++) {
      var na = p.a + deltas[i][0];
      var nb = p.b + deltas[i][1];
      if (na >= 1 && nb >= 1 && na + nb <= 9) {
        var eq = na + ' + ' + nb + ' = ' + (na + nb);
        if (!used[eq]) {
          used[eq] = true;
          out.push({ text: eq, mistake: 'wrong-count' });
        }
      }
    }
    for (var x = 1; out.length < 2 && x <= 8; x++) {
      for (var y = 1; out.length < 2 && x + y <= 9; y++) {
        var fb = x + ' + ' + y + ' = ' + (x + y);
        if (!used[fb]) {
          used[fb] = true;
          out.push({ text: fb, mistake: 'wrong-count' });
        }
      }
    }
    return out;
  }

  function wrongSubEqChoices(p, rng) {
    var out = [];
    var used = {};
    used[p.answerText] = true;
    var leftEq = p.n + ' − ' + p.a + ' = ' + p.b;
    used[leftEq] = true;
    out.push({ text: leftEq, mistake: 'take-left' });

    if (rng() < 0.5) {
      var signEq = p.b + ' + ' + p.a + ' = ' + p.n;
      if (!used[signEq]) {
        used[signEq] = true;
        out.push({ text: signEq, mistake: 'wrong-sign' });
        return out;
      }
    }
    var deltas = shuffle(rng, [[0, 1], [0, -1], [1, 0], [-1, 0]]);
    for (var i = 0; i < deltas.length && out.length < 2; i++) {
      var nn = p.n + deltas[i][0];
      var nb = p.b + deltas[i][1];
      if (nn >= 2 && nn <= 9 && nb >= 1 && nb < nn) {
        var eq = nn + ' − ' + nb + ' = ' + (nn - nb);
        if (!used[eq]) {
          used[eq] = true;
          out.push({ text: eq, mistake: 'wrong-count' });
        }
      }
    }
    return out;
  }

  function wrongStoryEqChoices(p, rng) {
    var out = [];
    var used = {};
    used[p.answerText] = true;
    if (p.op === '+') used[p.b + ' + ' + p.a] = true;
    if (p.op === '+' && p.a > p.b) {
      var subEq = p.a + ' − ' + p.b;
      used[subEq] = true;
      out.push({ text: subEq, mistake: 'op-swap-' + p.type });
    } else if (p.op === '−' && p.a + p.b <= 9) {
      var addEq = p.a + ' + ' + p.b;
      used[addEq] = true;
      out.push({ text: addEq, mistake: 'op-swap-' + p.type });
    }
    var deltas = shuffle(rng, [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1]]);
    for (var i = 0; i < deltas.length && out.length < 2; i++) {
      var na = p.a + deltas[i][0];
      var nb = p.b + deltas[i][1];
      var ok = na >= 1 && nb >= 1 && na !== nb && (p.op === '+' ? na + nb <= 9 : na > nb && na <= 9);
      if (ok) {
        var text = na + ' ' + p.op + ' ' + nb;
        if (!used[text]) {
          used[text] = true;
          out.push({ text: text, mistake: 'wrong-number' });
        }
      }
    }
    for (var x = 2; out.length < 2 && x <= 9; x++) {
      for (var y = 1; out.length < 2 && y < x; y++) {
        var fb = p.op === '+' && x + y <= 9 ? x + ' + ' + y : x + ' − ' + y;
        if (!used[fb]) {
          used[fb] = true;
          out.push({ text: fb, mistake: 'wrong-number' });
        }
      }
    }
    return out;
  }

  function wrongChoices(p, rng) {
    var r = getRng(rng);
    var k = p.kind;
    if (k === 'story-op') {
      return [{ text: p.op === '+' ? '빼기' : '더하기', mistake: 'op-swap-' + p.type }];
    }
    if (k === 'gather-pair' || k === 'split-pair') return wrongPairChoices(p, r);
    if (k === 'add-eq') return wrongAddEqChoices(p, r);
    if (k === 'sub-eq') return wrongSubEqChoices(p, r);
    if (k === 'story-eq') return wrongStoryEqChoices(p, r);

    if (k === 'zero-add') {
      var offAdd = p.n + (p.n < 9 && r() < 0.5 ? 1 : -1);
      return [
        { text: '0', mistake: 'zero-wipes' },
        { text: String(offAdd), mistake: 'off-by-one' }
      ];
    }
    if (k === 'zero-sub') {
      if (p.b === 0) {
        var offSub = p.a + (p.a < 9 && r() < 0.5 ? 1 : -1);
        return [
          { text: '0', mistake: 'zero-wipes' },
          { text: String(offSub), mistake: 'off-by-one' }
        ];
      }
      return [
        { text: String(p.n), mistake: 'zero-keeps' },
        { text: '1', mistake: 'off-by-one' }
      ];
    }
    if (k === 'zero-pick') {
      var wipe = r() < 0.5 ? p.n + ' − 0' : '0 + ' + p.n;
      var part = randInt(r, 1, p.n - 1);
      return [
        { text: wipe, mistake: 'zero-wipes' },
        { text: p.n + ' − ' + part, mistake: 'not-all' }
      ];
    }

    var ans = Number(p.answerText);
    return pickNumberDistractors(ans, getMisconception(p, r), r);
  }

  // --- 판 · 빙고 ---
  function makeRound(lab, rng) {
    var r = getRng(rng);
    var kinds = LAB_KINDS[lab];
    if (!kinds) throw new Error('Unknown lab: ' + lab);
    return kinds.map(function (kind) { return makeProblem(kind, r); });
  }

  function makeBingoItem(kind, n, rng) {
    var a, b, call;
    if (kind === 'call-add' || kind === 'call-gather') {
      a = randInt(rng, 1, n - 1);
      b = n - a;
      call = kind === 'call-add' ? a + ' + ' + b : josa(a, 'gwa') + ' ' + josa(b, 'eul') + ' 모으면?';
    } else {
      // 빼는 수가 답과 같으면(8 − 4) 부르는 말에 답이 들리므로 다시 고른다
      do { a = randInt(rng, n + 1, 9); b = a - n; } while (b === n);
      call = kind === 'call-sub' ? a + ' − ' + b : josa(a, 'eun') + ' ' + josa(b, 'gwa') + ' 몇?';
    }
    return {
      kind: kind,
      n: n,
      call: call,
      speak: speakText(call),
      answerText: String(n)
    };
  }

  function makeBingo(rng) {
    var r = getRng(rng);
    var nums = shuffle(r, [1, 2, 3, 4, 5, 6, 7, 8, 9]);
    var kindByNum = {};
    kindByNum[1] = r() < 0.5 ? 'call-sub' : 'call-split';
    kindByNum[9] = r() < 0.5 ? 'call-add' : 'call-gather';

    var need = ['call-add', 'call-sub', 'call-gather', 'call-split'].filter(function (k) {
      return k !== kindByNum[1] && k !== kindByNum[9];
    });
    var mid = shuffle(r, [2, 3, 4, 5, 6, 7, 8]);
    var allKinds = ['call-add', 'call-sub', 'call-gather', 'call-split'];

    for (var i = 0; i < mid.length; i++) {
      kindByNum[mid[i]] = i < need.length ? need[i] : pick(r, allKinds);
    }

    return nums.map(function (n) {
      return makeBingoItem(kindByNum[n], n, r);
    });
  }

  global.AddSubNineCore = {
    LAB_KINDS: LAB_KINDS,
    HINTS: HINTS,
    JOIN: JOIN,
    TAKE: TAKE,
    speakText: speakText,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    makeRound: makeRound,
    makeBingo: makeBingo
  };
})(typeof window !== 'undefined' ? window : globalThis);
