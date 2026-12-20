// 1-1 수학 「비교하기」 계산 부품 (window.CompareCore) — docs/math_1-1_compare_spec.md §5. 화면 없이 문제·오답·힌트만 만든다.
// 초안: 안티그래비티 Hydrogen, 검토·수정: Claude
(function (global) {
  "use strict";

  // 관(1~6)별 문제 종류 순서
  var LAB_KINDS = {
    1: ["len-two", "len-align", "len-three"],
    2: ["tall-two", "high-two", "high-three"],
    3: ["wt-two", "wt-trap", "wt-three"],
    4: ["area-two", "area-cells", "area-three"],
    5: ["cap-two", "cap-level", "cap-wide"],
    6: ["word-what", "word-opposite", "word-fill"]
  };

  var TONES = [
    { key: "red", adj: "빨간" },
    { key: "blue", adj: "파란" },
    { key: "yellow", adj: "노란" }
  ];

  var WEIGHTS = [
    { emoji: "🎈", label: "풍선", rank: 1, big: true },
    { emoji: "🍃", label: "나뭇잎", rank: 1, big: false },
    { emoji: "🍓", label: "딸기", rank: 2, big: false },
    { emoji: "🍎", label: "사과", rank: 3, big: false },
    { emoji: "📕", label: "책", rank: 4, big: false },
    { emoji: "🍉", label: "수박", rank: 6, big: false },
    { emoji: "🪨", label: "돌", rank: 7, big: false },
    { emoji: "🚲", label: "자전거", rank: 8, big: false },
    { emoji: "🐘", label: "코끼리", rank: 9, big: true }
  ];

  var WORDS = [
    ["길다", "짧다"],
    ["무겁다", "가볍다"],
    ["넓다", "좁다"],
    ["높다", "낮다"],
    ["많다", "적다"],
    ["크다", "작다"]
  ];

  var WHAT = [
    { topic: "길이", question: "연필 두 자루의 길이를 비교하는 말은?", answer: "길다, 짧다" },
    { topic: "무게", question: "가방 두 개의 무게를 비교하는 말은?", answer: "무겁다, 가볍다" },
    { topic: "넓이", question: "종이 두 장의 넓이를 비교하는 말은?", answer: "넓다, 좁다" },
    { topic: "높이", question: "산 두 개의 높이를 비교하는 말은?", answer: "높다, 낮다" },
    { topic: "담긴 양", question: "컵 두 개에 담긴 물의 양을 비교하는 말은?", answer: "많다, 적다" }
  ];

  var FILLS = [
    { sentence: "코끼리는 토끼보다 더 □.", answer: "무거워요", wrongs: ["좁아요", "짧아요"] },
    { sentence: "깃털은 돌보다 더 □.", answer: "가벼워요", wrongs: ["높아요", "많아요"] },
    { sentence: "기차는 버스보다 더 □.", answer: "길어요", wrongs: ["적어요", "낮아요"] },
    { sentence: "크레파스는 우산보다 더 □.", answer: "짧아요", wrongs: ["많아요", "높아요"] },
    { sentence: "운동장은 교실보다 더 □.", answer: "넓어요", wrongs: ["가벼워요", "짧아요"] },
    { sentence: "손수건은 이불보다 더 □.", answer: "좁아요", wrongs: ["높아요", "많아요"] },
    { sentence: "산은 집보다 더 □.", answer: "높아요", wrongs: ["적어요", "좁아요"] },
    { sentence: "욕조는 컵보다 물을 더 □ 담아요.", answer: "많이", wrongs: ["길게", "높게"] },
    { sentence: "숟가락은 냄비보다 물을 더 □ 담아요.", answer: "적게", wrongs: ["무겁게", "넓게"] }
  ];

  var BINGO_CALLS = {
    "길다": ["'짧다'의 반대말", "기차와 버스의 길이, 기차는?"],
    "짧다": ["'길다'의 반대말", "우산과 크레파스의 길이, 크레파스는?"],
    "무겁다": ["'가볍다'의 반대말", "시소에서 내려간 쪽은?"],
    "가볍다": ["'무겁다'의 반대말", "시소에서 올라간 쪽은?"],
    "넓다": ["'좁다'의 반대말", "운동장과 교실의 넓이, 운동장은?"],
    "좁다": ["'넓다'의 반대말", "이불과 손수건의 넓이, 손수건은?"],
    "높다": ["'낮다'의 반대말", "산과 집의 높이, 산은?"],
    "낮다": ["'높다'의 반대말", "산과 집의 높이, 집은?"],
    "적다": ["'많다'의 반대말", "욕조와 컵에 담는 물의 양, 컵은?"]
  };

  var HINTS = {
    "reverse": "무엇을 묻는지 다시 봐요",
    "middle": "가장 끝에 있는 것을 찾아요",
    "start-slip": "맞춘 끝에서부터 봐요",
    "size-trap": "시소가 내려간 쪽을 봐요",
    "height-only": "컵의 너비도 봐요",
    "wrong-quantity": "무엇을 비교하는지 봐요",
    "not-opposite": "거꾸로 된 말을 찾아요"
  };

  // --- 기본 보조 함수 ---

  function getRand(rng) {
    return typeof rng === "function" ? rng : Math.random;
  }

  function randInt(min, max, rand) {
    return Math.floor(rand() * (max - min + 1)) + min;
  }

  function pick(arr, rand) {
    return arr[Math.floor(rand() * arr.length)];
  }

  function shuffle(arr, rand) {
    var out = arr.slice();
    var i, j, tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(rand() * (i + 1));
      tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  function retry(fn, fallback) {
    var i, res;
    for (i = 0; i < 200; i++) {
      res = fn();
      if (res) return res;
    }
    return fallback();
  }

  function clearDiff(a, b) {
    var big = a > b ? a : b;
    var small = a > b ? b : a;
    return big > 0 && (big - small) / big >= 0.18;
  }

  // 조사 맞추기
  function josa(word, pair) {
    var parts = pair.split("/");
    var s = String(word || "").trim();
    var code = s ? s.charCodeAt(s.length - 1) : 0;
    var jong;
    if (code >= 0xac00 && code <= 0xd7a3) {
      jong = (code - 0xac00) % 28;
      if (pair === "으로/로" && jong === 8) return word + parts[1];
      return word + (jong !== 0 ? parts[0] : parts[1]);
    }
    return word + parts[0];
  }

  // 이모지 제거 및 □ -> 빈칸 치환
  function speakText(text) {
    return String(text || "")
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, "")
      .replace(/[\u2600-\u27BF\uFE0F\u200D]/g, "")
      .replace(/□/g, "빈칸")
      .replace(/\s+/g, " ")
      .trim();
  }

  function toneItems(count, suffix, rand) {
    var tones = shuffle(TONES, rand).slice(0, count);
    var out = [];
    var i;
    for (i = 0; i < count; i++) {
      out.push({ tone: tones[i].key, label: tones[i].adj + " " + suffix });
    }
    return out;
  }

  function labelsOf(items) {
    var out = [];
    var i;
    for (i = 0; i < items.length; i++) out.push(items[i].label);
    return out;
  }

  function pickThreeDistinct(min, max, rand) {
    return retry(function () {
      var a = randInt(min, max, rand);
      var b = randInt(min, max, rand);
      var c = randInt(min, max, rand);
      var arr = [a, b, c].sort(function (x, y) { return y - x; });
      if (clearDiff(arr[0], arr[1]) && clearDiff(arr[1], arr[2])) return arr;
      return null;
    }, function () {
      return [max, Math.round(max * 0.72), Math.round(max * 0.45)];
    });
  }

  function pickTwoDistinct(min, max, rand) {
    return retry(function () {
      var a = randInt(min, max, rand);
      var b = randInt(min, max, rand);
      if (clearDiff(a, b)) return a > b ? [a, b] : [b, a];
      return null;
    }, function () {
      return [max, Math.round(max * 0.65)];
    });
  }

  function extremeOf(items, key, ask) {
    var best = items[0];
    var i;
    for (i = 1; i < items.length; i++) {
      if (ask === "more" ? items[i][key] > best[key] : items[i][key] < best[key]) {
        best = items[i];
      }
    }
    return best;
  }

  // --- 문제 생성기 ---

  function makeLenTwo(ask, rand) {
    var vals = shuffle(pickTwoDistinct(30, 100, rand), rand);
    var items = toneItems(2, "연필", rand);
    items[0].value = vals[0];
    items[0].shape = "pencil";
    items[1].value = vals[1];
    items[1].shape = "pencil";
    var ans = extremeOf(items, "value", ask).label;
    var q = ask === "more" ? "더 긴 것은?" : "더 짧은 것은?";
    return {
      kind: "len-two",
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: josa(ans, "이/가") + (ask === "more" ? " 더 길어요." : " 더 짧아요."),
      order: labelsOf(items),
      items: items
    };
  }

  function makeLenAlign(ask, rand) {
    var trap = rand() < 0.5;
    var pair = retry(function () {
      var v = pickTwoDistinct(35, 95, rand);
      var oLong = trap ? randInt(0, 12, rand) : randInt(0, 35, rand);
      var oShort = trap ? randInt(25, 40, rand) : randInt(0, 35, rand);
      if (trap && v[1] + oShort <= v[0] + oLong + 5) return null;
      if (!trap && v[0] + oLong <= v[1] + oShort) return null;
      if (oLong === oShort) return null;
      return { vLong: v[0], vShort: v[1], oLong: oLong, oShort: oShort };
    }, function () {
      return trap
        ? { vLong: 72, vShort: 50, oLong: 4, oShort: 38 }
        : { vLong: 82, vShort: 52, oLong: 18, oShort: 6 };
    });
    var items = toneItems(2, "리본", rand);
    var longFirst = rand() < 0.5;
    items[0].value = longFirst ? pair.vLong : pair.vShort;
    items[1].value = longFirst ? pair.vShort : pair.vLong;
    items[0].shape = "ribbon";
    items[1].shape = "ribbon";
    var offsets = longFirst ? [pair.oLong, pair.oShort] : [pair.oShort, pair.oLong];
    var ans = extremeOf(items, "value", ask).label;
    var q = ask === "more" ? "더 긴 것은?" : "더 짧은 것은?";
    return {
      kind: "len-align",
      ask: ask,
      trap: trap,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: "한쪽 끝을 맞추면 " + josa(ans, "이/가") + (ask === "more" ? " 더 길어요." : " 더 짧아요."),
      order: labelsOf(items),
      items: items,
      offsets: offsets
    };
  }

  function makeLenThree(ask, rand) {
    var shape = rand() < 0.5 ? "pencil" : "ribbon";
    var items = toneItems(3, shape === "pencil" ? "연필" : "리본", rand);
    var vals = shuffle(pickThreeDistinct(30, 100, rand), rand);
    var i;
    for (i = 0; i < 3; i++) {
      items[i].value = vals[i];
      items[i].shape = shape;
    }
    var ans = extremeOf(items, "value", ask).label;
    var q = ask === "more" ? "가장 긴 것은?" : "가장 짧은 것은?";
    return {
      kind: "len-three",
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: "세 개 가운데 " + josa(ans, "이/가") + (ask === "more" ? " 가장 길어요." : " 가장 짧아요."),
      order: labelsOf(items),
      items: items
    };
  }

  function makeHeight(kind, ask, rand) {
    var isThree = kind === "high-three";
    var look = kind === "tall-two" ? "person" : "tower";
    var items = toneItems(isThree ? 3 : 2, look === "person" ? "옷 친구" : "탑", rand);
    var vals = shuffle(isThree ? pickThreeDistinct(35, 100, rand) : pickTwoDistinct(40, 100, rand), rand);
    var i;
    for (i = 0; i < items.length; i++) items[i].value = vals[i];
    var ans = extremeOf(items, "value", ask).label;
    var q = kind === "tall-two"
      ? (ask === "more" ? "키가 더 큰 친구는?" : "키가 더 작은 친구는?")
      : (isThree
        ? (ask === "more" ? "가장 높은 탑은?" : "가장 낮은 탑은?")
        : (ask === "more" ? "더 높은 탑은?" : "더 낮은 탑은?"));
    var exp = kind === "tall-two"
      ? josa(ans, "이/가") + (ask === "more" ? " 키가 더 커요." : " 키가 더 작아요.")
      : (isThree ? "세 탑 가운데 " : "") + josa(ans, "이/가") + (ask === "more" ? (isThree ? " 가장 높아요." : " 더 높아요.") : (isThree ? " 가장 낮아요." : " 더 낮아요."));
    return {
      kind: kind,
      ask: ask,
      look: look,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: exp,
      order: labelsOf(items),
      items: items
    };
  }

  function makeWtPair(kind, ask, rand) {
    var pair = kind === "wt-trap"
      ? [WEIGHTS[0], WEIGHTS[rand() < 0.5 ? 6 : 4]]
      : retry(function () {
          var a = pick(WEIGHTS, rand);
          var b = pick(WEIGHTS, rand);
          return Math.abs(a.rank - b.rank) >= 2 ? [a, b] : null;
        }, function () {
          return [WEIGHTS[6], WEIGHTS[2]];
        });
    var ordered = shuffle(pair, rand);
    var left = ordered[0];
    var right = ordered[1];
    var tilt = left.rank > right.rank ? "left" : "right";
    var heavy = left.rank > right.rank ? left : right;
    var light = left.rank > right.rank ? right : left;
    var ans = ask === "more" ? heavy.label : light.label;
    var q = ask === "more" ? "더 무거운 것은?" : "더 가벼운 것은?";
    return {
      kind: kind,
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: (ask === "more" ? "시소에서 내려간 " : "시소에서 올라간 ") + josa(ans, "이/가") + (ask === "more" ? " 더 무거워요." : " 더 가벼워요."),
      order: [left.label, right.label],
      left: left,
      right: right,
      tilt: tilt
    };
  }

  function makeWtThree(ask, rand) {
    var picked = retry(function () {
      var s = shuffle(WEIGHTS, rand).slice(0, 3).sort(function (a, b) { return b.rank - a.rank; });
      if (s[0].rank - s[1].rank >= 2 && s[1].rank - s[2].rank >= 2) return s;
      return null;
    }, function () {
      return [WEIGHTS[8], WEIGHTS[5], WEIGHTS[2]];
    });
    // 무거운 쪽이 늘 왼쪽·윗줄에 오지 않게 좌우와 줄 차례를 섞는다
    var pairs = shuffle([[picked[0], picked[1]], [picked[1], picked[2]]], rand).map(function (two) {
      return rand() < 0.5
        ? { left: two[0], right: two[1], tilt: "left" }
        : { left: two[1], right: two[0], tilt: "right" };
    });
    var orderItems = shuffle(picked, rand);
    var ans = ask === "more" ? picked[0].label : picked[2].label;
    var q = ask === "more" ? "가장 무거운 것은?" : "가장 가벼운 것은?";
    return {
      kind: "wt-three",
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: "두 시소를 이어 보면 " + josa(ans, "이/가") + (ask === "more" ? " 가장 무거워요." : " 가장 가벼워요."),
      order: labelsOf(orderItems),
      pairs: pairs
    };
  }

  function makeAreaPaper(kind, ask, rand) {
    var isThree = kind === "area-three";
    var items = toneItems(isThree ? 3 : 2, "종이", rand);
    var ws = isThree ? pickThreeDistinct(60, 120, rand) : pickTwoDistinct(60, 120, rand);
    var hs = isThree ? pickThreeDistinct(40, 90, rand) : pickTwoDistinct(40, 90, rand);
    var idx = shuffle(isThree ? [0, 1, 2] : [0, 1], rand);
    var i;
    for (i = 0; i < items.length; i++) {
      items[i].w = ws[idx[i]];
      items[i].h = hs[idx[i]];
      items[i]._area = items[i].w * items[i].h;
    }
    var ans = extremeOf(items, "_area", ask).label;
    for (i = 0; i < items.length; i++) delete items[i]._area;
    var q = isThree
      ? (ask === "more" ? "가장 넓은 것은?" : "가장 좁은 것은?")
      : (ask === "more" ? "더 넓은 것은?" : "더 좁은 것은?");
    return {
      kind: kind,
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: (isThree ? "세 종이 가운데 " : "겹쳐 보면 ") + josa(ans, "이/가") + (ask === "more" ? (isThree ? " 가장 넓어요." : " 더 넓어요.") : (isThree ? " 가장 좁아요." : " 더 좁아요.")),
      order: labelsOf(items),
      items: items
    };
  }

  function makeAreaCells(ask, rand) {
    var items = toneItems(2, "판", rand);
    var pair = retry(function () {
      var a = randInt(4, 9, rand);
      var b = randInt(4, 9, rand);
      return Math.abs(a - b) >= 2 ? [a, b] : null;
    }, function () {
      return [8, 5];
    });
    items[0].n = pair[0];
    items[1].n = pair[1];
    var ans = extremeOf(items, "n", ask).label;
    var q = ask === "more" ? "색칠한 부분이 더 넓은 것은?" : "색칠한 부분이 더 좁은 것은?";
    return {
      kind: "area-cells",
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: "색칠한 칸을 세어 보면 " + josa(ans, "이/가") + (ask === "more" ? " 더 넓어요." : " 더 좁아요."),
      order: labelsOf(items),
      items: items
    };
  }

  function makeCap(kind, ask, rand) {
    var isLevel = kind === "cap-level";
    var items = toneItems(isLevel ? 3 : 2, kind === "cap-two" ? "그릇" : "컵", rand);
    var i, ws, hs, idx, fills;
    if (kind === "cap-two") {
      ws = pickTwoDistinct(36, 80, rand);
      hs = pickTwoDistinct(50, 110, rand);
      idx = shuffle([0, 1], rand);
      for (i = 0; i < 2; i++) {
        items[i].w = ws[idx[i]];
        items[i].h = hs[idx[i]];
        items[i].fill = 0;
        items[i]._vol = items[i].w * items[i].h;
      }
    } else if (isLevel) {
      fills = shuffle(pickThreeDistinct(25, 90, rand), rand);
      for (i = 0; i < 3; i++) {
        items[i].w = 56;
        items[i].h = 90;
        items[i].fill = fills[i] / 100;
        items[i]._vol = items[i].fill;
      }
    } else {
      ws = shuffle(pickTwoDistinct(36, 80, rand), rand);
      for (i = 0; i < 2; i++) {
        items[i].w = ws[i];
        items[i].h = 88;
        items[i].fill = 0.6;
        items[i]._vol = items[i].w;
      }
    }
    var ans = extremeOf(items, "_vol", ask).label;
    for (i = 0; i < items.length; i++) delete items[i]._vol;
    var q = kind === "cap-two"
      ? (ask === "more" ? "담을 수 있는 양이 더 많은 것은?" : "담을 수 있는 양이 더 적은 것은?")
      : (isLevel
        ? (ask === "more" ? "물이 가장 많은 컵은?" : "물이 가장 적은 컵은?")
        : (ask === "more" ? "물이 더 많은 컵은?" : "물이 더 적은 컵은?"));
    var exp = kind === "cap-two"
      ? josa(ans, "이/가") + (ask === "more" ? " 더 커서 많이 담아요." : " 더 작아서 적게 담아요.")
      : (isLevel
        ? "물 높이를 보면 " + ans + (ask === "more" ? "에 물이 가장 많아요." : "에 물이 가장 적어요.")
        : "물 높이가 같으면 더 " + (ask === "more" ? "넓은 " : "좁은 ") + ans + (ask === "more" ? "에 물이 더 많아요." : "에 물이 더 적어요."));
    return {
      kind: kind,
      ask: ask,
      question: q,
      speak: speakText(q),
      answerText: ans,
      explain: exp,
      order: labelsOf(items),
      items: items
    };
  }

  function makeWord(kind, rand) {
    var item, pair, side, word, ans, q;
    if (kind === "word-what") {
      item = pick(WHAT, rand);
      return {
        kind: kind,
        topic: item.topic,
        question: item.question,
        speak: speakText(item.question),
        answerText: item.answer,
        explain: josa(item.topic, "을/를") + " 비교할 때는 '" + item.answer + "'라고 해요."
      };
    }
    if (kind === "word-opposite") {
      pair = pick(WORDS, rand);
      side = rand() < 0.5 ? 0 : 1;
      word = pair[side];
      ans = pair[1 - side];
      q = "'" + word + "'의 반대말은?";
      return {
        kind: kind,
        word: word,
        question: q,
        speak: speakText(q),
        answerText: ans,
        explain: "'" + word + "'의 반대말은 '" + ans + "'예요."
      };
    }
    item = pick(FILLS, rand);
    return {
      kind: "word-fill",
      sentence: item.sentence,
      question: item.sentence,
      speak: speakText(item.sentence),
      answerText: item.answer,
      explain: item.sentence.replace("□", item.answer)
    };
  }

  function makeProblem(kind, rng) {
    var rand = getRand(rng);
    var ask = rand() < 0.5 ? "more" : "less";
    if (kind === "len-two") return makeLenTwo(ask, rand);
    if (kind === "len-align") return makeLenAlign(ask, rand);
    if (kind === "len-three") return makeLenThree(ask, rand);
    if (kind === "tall-two" || kind === "high-two" || kind === "high-three") return makeHeight(kind, ask, rand);
    if (kind === "wt-two" || kind === "wt-trap") return makeWtPair(kind, ask, rand);
    if (kind === "wt-three") return makeWtThree(ask, rand);
    if (kind === "area-two" || kind === "area-three") return makeAreaPaper(kind, ask, rand);
    if (kind === "area-cells") return makeAreaCells(ask, rand);
    if (kind === "cap-two" || kind === "cap-level" || kind === "cap-wide") return makeCap(kind, ask, rand);
    return makeWord(kind, rand);
  }

  // --- 오답 보기 생성 ---

  // 그림 자료 하나의 크기 (길이·높이 값, 넓이, 담긴 물)
  function sizeOf(it) {
    if (it.value !== undefined) return it.value;
    return it.w * it.h * (it.fill ? it.fill : 1);
  }

  function wrongChoices(p, rng) {
    var rand = getRand(rng);
    var k = p.kind;
    var others, i, pool, out, fillItem;

    if (k === "word-what") {
      pool = [];
      for (i = 0; i < WHAT.length; i++) {
        if (WHAT[i].answer !== p.answerText) pool.push(WHAT[i].answer);
      }
      pool = shuffle(pool, rand).slice(0, 2);
      return [
        { text: pool[0], mistake: "wrong-quantity" },
        { text: pool[1], mistake: "wrong-quantity" }
      ];
    }
    if (k === "word-opposite") {
      pool = [];
      for (i = 0; i < WORDS.length; i++) {
        if (WORDS[i][0] !== p.word && WORDS[i][1] !== p.word) {
          pool.push(WORDS[i][0], WORDS[i][1]);
        }
      }
      pool = shuffle(pool, rand).slice(0, 2);
      return [
        { text: pool[0], mistake: "not-opposite" },
        { text: pool[1], mistake: "not-opposite" }
      ];
    }
    if (k === "word-fill") {
      for (i = 0; i < FILLS.length; i++) {
        if (FILLS[i].sentence === p.sentence) {
          fillItem = FILLS[i];
          break;
        }
      }
      out = fillItem ? shuffle(fillItem.wrongs, rand) : ["짧아요", "높아요"];
      return [
        { text: out[0], mistake: "wrong-quantity" },
        { text: out[1], mistake: "wrong-quantity" }
      ];
    }

    others = [];
    for (i = 0; i < p.order.length; i++) {
      if (p.order[i] !== p.answerText) others.push(p.order[i]);
    }
    if (others.length === 1) {
      var m = "reverse";
      if (k === "len-align" && p.trap) m = "start-slip";
      else if (k === "wt-trap") m = "size-trap";
      else if (k === "cap-wide") m = "height-only";
      return [{ text: others[0], mistake: m }];
    }

    // 3개 비교: 가운데 것과 반대 극단
    var midLabel = others[0];
    var oppLabel = others[1];
    if (k === "wt-three") {
      // 두 시소에 모두 나온 것이 가운데 무게
      var top = [p.pairs[0].left.label, p.pairs[0].right.label];
      midLabel = top.indexOf(p.pairs[1].left.label) >= 0 ? p.pairs[1].left.label : p.pairs[1].right.label;
      oppLabel = others[0] === midLabel ? others[1] : others[0];
    } else if (p.items && p.items.length === 3) {
      var sorted = p.items.slice().sort(function (a, b) {
        return sizeOf(a) - sizeOf(b);
      });
      midLabel = sorted[1].label;
      oppLabel = p.ask === "more" ? sorted[0].label : sorted[2].label;
    }
    return shuffle([
      { text: midLabel, mistake: "middle" },
      { text: oppLabel, mistake: "reverse" }
    ], rand);
  }

  function makeRound(lab, rng) {
    var rand = getRand(rng);
    var kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    var out = [];
    var i;
    for (i = 0; i < kinds.length; i++) {
      out.push(makeProblem(kinds[i], rand));
    }
    return out;
  }

  // 빙고 9문제: 낱말 9개가 하나씩 답이 된다
  function makeBingo(rng) {
    var rand = getRand(rng);
    return shuffle(Object.keys(BINGO_CALLS), rand).map(function (ans) {
      var call = pick(BINGO_CALLS[ans], rand);
      return { kind: call.charAt(0) === "'" ? "call-opposite" : "call-scene", call: call, speak: speakText(call), answerText: ans };
    });
  }

  global.CompareCore = {
    LAB_KINDS: LAB_KINDS,
    TONES: TONES,
    WEIGHTS: WEIGHTS,
    WORDS: WORDS,
    WHAT: WHAT,
    FILLS: FILLS,
    BINGO_CALLS: BINGO_CALLS,
    HINTS: HINTS,
    josa: josa,
    speakText: speakText,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    makeRound: makeRound,
    makeBingo: makeBingo
  };
  if (typeof module !== "undefined" && module.exports) module.exports = global.CompareCore;
})(typeof window !== "undefined" ? window : globalThis);
