// 1-1 수학 「9까지의 수」 계산 부품 (window.NineCore) — docs/math_1-1_number9_spec.md §5. 화면 없이 문제·오답·힌트만 만든다.
// 초안: 안티그래비티 Hydrogen, 검토·수정: Claude
(function (global) {
  "use strict";

  // 관별 문제 종류
  var LAB_KINDS = {
    1: ["count-picture", "put-count", "count-mixed"],
    2: ["read-native", "read-sino", "listen-number"],
    3: ["which-order", "pick-order", "order-or-count"],
    4: ["fill-strip", "one-more", "one-less"],
    5: ["eat-cookies", "zero-plate", "zero-step"],
    6: ["compare-picture", "compare-number", "compare-three"]
  };

  var FRUITS = [
    { emoji: "🍓", name: "딸기" },
    { emoji: "🍌", name: "바나나" },
    { emoji: "🍎", name: "사과" },
    { emoji: "🍊", name: "귤" },
    { emoji: "🍇", name: "포도" }
  ];

  var ANIMALS = [
    { emoji: "🐶", name: "강아지" },
    { emoji: "🐱", name: "고양이" },
    { emoji: "🐰", name: "토끼" },
    { emoji: "🐻", name: "곰" },
    { emoji: "🐼", name: "판다" },
    { emoji: "🐯", name: "호랑이" },
    { emoji: "🦁", name: "사자" },
    { emoji: "🐷", name: "돼지" },
    { emoji: "🐸", name: "개구리" }
  ];

  // 오답 유형별 힌트(20자 안)
  var HINTS = {
    "off-by-one": "하나씩 짚으며 세어요",
    "other-kind": "어떤 과일인지 다시 봐요",
    "count-all": "한 가지만 세어 봐요",
    "neighbor": "손가락으로 세며 읽어요",
    "other-way": "세는 말을 다시 봐요",
    "other-side": "어느 쪽부터 세는지 봐요",
    "order-slip": "첫째부터 짚어 봐요",
    "count-order-swap": "하나인지 여러 개인지 봐요",
    "wrong-direction": "커지는지 작아지는지 봐요",
    "same-number": "한 칸 움직여 봐요",
    "count-eaten": "접시에 남은 것을 봐요",
    "count-start": "먹고 난 뒤를 봐요",
    "too-few": "조금 더 담아요",
    "too-many": "너무 많아요, 빼 봐요",
    "not-empty": "아무것도 없는 접시예요",
    "reverse": "무엇을 묻는지 다시 봐요",
    "middle": "더 큰 수나 작은 수가 있어요"
  };

  var NATIVE_WORDS = ["", "하나", "둘", "셋", "넷", "다섯", "여섯", "일곱", "여덟", "아홉"];
  var SINO_WORDS = ["영", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구"];
  var COUNT_WORDS = ["", "한", "두", "세", "네", "다섯", "여섯", "일곱", "여덟", "아홉"];
  var ORDER_WORDS = ["", "첫째", "둘째", "셋째", "넷째", "다섯째", "여섯째", "일곱째", "여덟째", "아홉째"];

  function getRng(rng) {
    return typeof rng === "function" ? rng : Math.random;
  }

  function randInt(min, max, r) {
    return Math.floor(r() * (max - min + 1)) + min;
  }

  function shuffle(arr, r) {
    var out = arr.slice();
    var i, j, tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = Math.floor(r() * (i + 1));
      tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // 조건이 맞을 때까지 최대 200번 다시 뽑기
  function retry(fn, fallback) {
    var i, res;
    for (i = 0; i < 200; i++) {
      res = fn();
      if (res) return res;
    }
    return fallback();
  }

  function readNative(n) {
    return n >= 0 && n <= 9 ? NATIVE_WORDS[n] : "";
  }

  function readSino(n) {
    return n >= 0 && n <= 9 ? SINO_WORDS[n] : "";
  }

  function countWord(n) {
    return n >= 1 && n <= 9 ? COUNT_WORDS[n] : "";
  }

  function orderWord(n) {
    return n >= 1 && n <= 9 ? ORDER_WORDS[n] : "";
  }

  function hasBatchim(word) {
    var s = String(word || "");
    var ch, code;
    if (!s) return false;
    ch = s.charAt(s.length - 1);
    if (ch >= "0" && ch <= "9") {
      return ch === "0" || ch === "1" || ch === "3" || ch === "6" || ch === "7" || ch === "8";
    }
    code = ch.charCodeAt(0);
    if (code >= 0xAC00 && code <= 0xD7A3) {
      return (code - 0xAC00) % 28 !== 0;
    }
    return false;
  }

  function josa(word, type) {
    var b = hasBatchim(word);
    var map = {
      eun: b ? "은" : "는",
      i: b ? "이" : "가",
      gwa: b ? "과" : "와",
      eul: b ? "을" : "를",
      ieyo: b ? "이에요" : "예요"
    };
    return String(word) + (map[type] || "");
  }

  function speakText(text) {
    var s = String(text || "");
    // 이모지·변형 선택자 지우기
    s = s.replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]/g, "");
    s = s.replace(/[\u2600-\u27BF\uFE0F]/g, "");
    // n개·n마리·n명 → 세는 말
    s = s.replace(/(\d+)(개|마리|명)/g, function (_, num, unit) {
      var n = parseInt(num, 10);
      if (n === 0) return "영 " + unit;
      if (n >= 1 && n <= 9) return countWord(n) + " " + unit;
      return num + unit;
    });
    return s.replace(/\s+/g, " ").trim();
  }

  // 정답이 보기 셋의 가운데에만 오지 않게 이웃 수를 고르는 차례 (작은 쪽 둘 · 양옆 · 큰 쪽 둘)
  function aroundDeltas(r) {
    var first = [[-1, 1], [1, 2], [-1, -2]][randInt(0, 2, r)];
    return first.concat([-1, 1, -2, 2]);
  }

  function makeProblem(kind, rng) {
    var r = getRng(rng);
    var fruit, other, fruits, n, m, items, i, q, ans, exp;
    var way, reading, animals, side, k, idx, mode;
    var start, strip, blankIndex, count, eat, plates, emptyIdx, nums, ask, a, b;

    if (kind === "count-picture") {
      fruit = FRUITS[randInt(0, FRUITS.length - 1, r)];
      n = randInt(3, 9, r);
      q = josa(fruit.name, "eun") + " 몇 개예요?";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: fruit.name + " " + countWord(n) + " 개이므로 " + josa(n, "ieyo") + ".",
        fruit: fruit,
        n: n
      };
    }

    if (kind === "put-count") {
      fruit = FRUITS[randInt(0, FRUITS.length - 1, r)];
      n = randInt(3, 7, r);
      q = josa(fruit.name, "eul") + " " + n + "개 담아요";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: josa(fruit.name, "eul") + " " + countWord(n) + " 개 담으면 " + josa(n, "ieyo") + ".",
        fruit: fruit,
        n: n
      };
    }

    if (kind === "count-mixed") {
      fruits = shuffle(FRUITS, r);
      fruit = fruits[0];
      other = fruits[1];
      m = retry(function () {
        var x = randInt(2, 5, r);
        var y = randInt(2, 5, r);
        return x !== y && x + y <= 9 ? { n: x, m: y } : null;
      }, function () {
        return { n: 3, m: 4 };
      });
      n = m.n;
      m = m.m;
      items = [];
      for (i = 0; i < n; i++) items.push(fruit);
      for (i = 0; i < m; i++) items.push(other);
      items = shuffle(items, r);
      q = josa(fruit.name, "eun") + " 몇 개예요?";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: fruit.name + "만 세면 " + countWord(n) + " 개예요.",
        items: items,
        fruit: fruit,
        other: other,
        n: n,
        m: m
      };
    }

    if (kind === "read-native" || kind === "read-sino") {
      n = randInt(1, 9, r);
      q = kind === "read-native" ? "물건을 셀 때처럼 읽으면?" : "날짜를 말할 때처럼 읽으면?";
      ans = kind === "read-native" ? readNative(n) : readSino(n);
      exp = josa(n, "eun") + (kind === "read-native" ? " 물건을 셀 때 " : " 날짜를 말할 때 ") + josa(ans, "ieyo") + ".";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: ans,
        explain: exp,
        n: n
      };
    }

    if (kind === "listen-number") {
      n = randInt(1, 9, r);
      way = r() < 0.5 ? "native" : "sino";
      reading = way === "native" ? readNative(n) : readSino(n);
      q = "들려주는 수에 맞는 숫자는?";
      return {
        kind: kind,
        question: q,
        speak: reading,
        answerText: String(n),
        explain: josa(reading, "eun") + " 숫자 " + josa(n, "ieyo") + ".",
        n: n,
        reading: reading,
        way: way
      };
    }

    if (kind === "which-order" || kind === "pick-order") {
      animals = shuffle(ANIMALS, r).slice(0, 6);
      side = r() < 0.5 ? "left" : "right";
      k = randInt(2, 5, r);
      idx = side === "left" ? k - 1 : 6 - k;
      if (kind === "which-order") {
        q = (side === "left" ? "왼쪽" : "오른쪽") + "에서 몇째예요?";
        ans = orderWord(k);
        exp = (side === "left" ? "왼쪽" : "오른쪽") + "에서 세면 " + josa(ans, "ieyo") + ".";
      } else {
        q = (side === "left" ? "왼쪽" : "오른쪽") + "에서 " + orderWord(k) + " 동물을 눌러요";
        ans = animals[idx].name;
        exp = (side === "left" ? "왼쪽" : "오른쪽") + "에서 " + orderWord(k) + " 동물은 " + josa(ans, "ieyo") + ".";
      }
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: ans,
        explain: exp,
        animals: animals,
        index: idx,
        side: side,
        k: k
      };
    }

    if (kind === "order-or-count") {
      k = randInt(2, 5, r);
      mode = r() < 0.5 ? "count" : "order";
      q = "색칠한 것을 바르게 말하면?";
      ans = mode === "count" ? "왼쪽부터 " + countWord(k) + " 개" : "왼쪽에서 " + orderWord(k);
      exp = mode === "count"
        ? "모두 칠했으니 왼쪽부터 " + countWord(k) + " 개예요."
        : "하나만 칠했으니 왼쪽에서 " + josa(orderWord(k), "ieyo") + ".";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: ans,
        explain: exp,
        total: 7,
        k: k,
        mode: mode
      };
    }

    if (kind === "fill-strip") {
      start = randInt(1, 5, r);
      strip = [start, start + 1, start + 2, start + 3, start + 4];
      blankIndex = randInt(0, 4, r);
      n = strip[blankIndex];
      q = "빈칸에 들어갈 수는?";
      exp = n === 1
        ? "2보다 1만큼 더 작은 수는 1이에요."
        : (n - 1) + "보다 1만큼 더 큰 수는 " + josa(n, "ieyo") + ".";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: exp,
        strip: strip,
        blankIndex: blankIndex,
        n: n
      };
    }

    if (kind === "one-more" || kind === "one-less") {
      start = kind === "one-more" ? randInt(1, 8, r) : randInt(2, 9, r);
      n = kind === "one-more" ? start + 1 : start - 1;
      q = start + "보다 1만큼 더 " + (kind === "one-more" ? "큰" : "작은") + " 수는?";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: q.slice(0, -1) + " " + josa(n, "ieyo") + ".",
        start: start,
        n: n
      };
    }

    if (kind === "eat-cookies") {
      count = randInt(3, 5, r);
      if (r() < 0.5) {
        n = 0;
        eat = count;
      } else {
        n = randInt(1, 2, r);
        eat = count - n;
      }
      q = "남은 과자는 몇 개예요?";
      exp = n === 0
        ? "과자를 모두 먹어서 남은 과자는 0개예요."
        : countWord(count) + " 개에서 " + countWord(eat) + " 개를 먹으면 " + countWord(n) + " 개가 남아요.";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: exp,
        count: count,
        eat: eat,
        n: n
      };
    }

    if (kind === "zero-plate") {
      emptyIdx = randInt(0, 2, r);
      nums = shuffle([1, 2, 3, 4, 5], r).slice(0, 2);
      plates = [
        { label: "빨간 접시", tone: "red", n: emptyIdx === 0 ? 0 : nums.pop() },
        { label: "노란 접시", tone: "yellow", n: emptyIdx === 1 ? 0 : nums.pop() },
        { label: "파란 접시", tone: "blue", n: emptyIdx === 2 ? 0 : nums.pop() }
      ];
      q = "0개인 접시는?";
      ans = plates[emptyIdx].label;
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: ans,
        explain: "아무것도 없는 접시는 " + josa(ans, "ieyo") + ".",
        plates: plates,
        order: ["빨간 접시", "노란 접시", "파란 접시"]
      };
    }

    if (kind === "zero-step") {
      start = r() < 0.5 ? 1 : 0;
      n = start === 1 ? 0 : 1;
      q = start === 1 ? "1보다 1만큼 더 작은 수는?" : "0보다 1만큼 더 큰 수는?";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(n),
        explain: q.slice(0, -1) + " " + josa(n, "ieyo") + ".",
        start: start,
        n: n
      };
    }

    if (kind === "compare-picture") {
      m = retry(function () {
        var x = randInt(1, 7, r);
        var y = randInt(1, 7, r);
        var diff = Math.abs(x - y);
        return x !== y && diff >= 1 && diff <= 4 ? { a: x, b: y } : null;
      }, function () {
        return { a: 5, b: 3 };
      });
      a = m.a;
      b = m.b;
      ask = r() < 0.5 ? "more" : "less";
      q = ask === "more" ? "어느 것이 더 많아요?" : "어느 것이 더 적어요?";
      ans = ask === "more" ? (a > b ? "토끼" : "당근") : (a < b ? "토끼" : "당근");
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: ans,
        explain: "토끼는 " + countWord(a) + " 마리, 당근은 " + countWord(b) + " 개여서 " + josa(ans, "ieyo") + ".",
        a: a,
        b: b,
        ask: ask,
        order: ["토끼", "당근"]
      };
    }

    if (kind === "compare-number") {
      nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r);
      a = nums[0];
      b = nums[1];
      ask = r() < 0.5 ? "big" : "small";
      ans = ask === "big" ? Math.max(a, b) : Math.min(a, b);
      q = josa(a, "gwa") + " " + b + " 중 더 " + (ask === "big" ? "큰" : "작은") + " 수는?";
      return {
        kind: kind,
        question: q,
        speak: speakText(q),
        answerText: String(ans),
        explain: q.slice(0, -1) + " " + josa(ans, "ieyo") + ".",
        a: a,
        b: b,
        ask: ask
      };
    }

    // compare-three
    nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], r).slice(0, 3);
    ask = r() < 0.5 ? "big" : "small";
    ans = ask === "big" ? Math.max(nums[0], nums[1], nums[2]) : Math.min(nums[0], nums[1], nums[2]);
    q = nums[0] + ", " + nums[1] + ", " + nums[2] + " 중 가장 " + (ask === "big" ? "큰" : "작은") + " 수는?";
    return {
      kind: "compare-three",
      question: q,
      speak: speakText(q),
      answerText: String(ans),
      explain: "세 수 중 가장 " + (ask === "big" ? "큰" : "작은") + " 수는 " + josa(ans, "ieyo") + ".",
      nums: nums,
      ask: ask
    };
  }

  function addUnique(list, seen, text, mistake) {
    var t = String(text);
    if (!seen[t]) {
      seen[t] = true;
      list.push({ text: t, mistake: mistake });
    }
  }

  function pickRangeNums(target, min, max, deltas, mistake, seen, out, count) {
    var i, val;
    for (i = 0; i < deltas.length && out.length < count; i++) {
      val = target + deltas[i];
      if (val >= min && val <= max) {
        addUnique(out, seen, String(val), mistake);
      }
    }
  }

  function wrongChoices(p, rng) {
    var r = getRng(rng);
    var out = [];
    var seen = {};
    var deltas, cand, k2, sameForm, sorted, i;
    seen[String(p.answerText)] = true;

    if (p.kind === "put-count" || p.kind === "pick-order") {
      return out;
    }

    if (p.kind === "count-picture") {
      pickRangeNums(p.n, 1, 9, aroundDeltas(r), "off-by-one", seen, out, 2);
      return out;
    }

    if (p.kind === "count-mixed") {
      addUnique(out, seen, String(p.m), "other-kind");
      if (p.n + p.m <= 9) addUnique(out, seen, String(p.n + p.m), "count-all");
      pickRangeNums(p.n, 1, 9, [-1, 1, -2, 2], "off-by-one", seen, out, 2);
      return out;
    }

    if (p.kind === "read-native" || p.kind === "read-sino") {
      deltas = shuffle([-1, 1], r).concat([-2, 2]);
      for (i = 0; i < deltas.length && out.length < 1; i++) {
        cand = p.n + deltas[i];
        if (cand >= 1 && cand <= 9) {
          addUnique(out, seen, p.kind === "read-native" ? readNative(cand) : readSino(cand), "neighbor");
        }
      }
      addUnique(out, seen, p.kind === "read-native" ? readSino(p.n) : readNative(p.n), "other-way");
      return out;
    }

    if (p.kind === "listen-number") {
      deltas = shuffle([-1, 1, -2, 2], r);
      pickRangeNums(p.n, 1, 9, deltas, "neighbor", seen, out, 2);
      return out;
    }

    if (p.kind === "which-order") {
      if (7 - p.k !== p.k) {
        addUnique(out, seen, orderWord(7 - p.k), "other-side");
      }
      deltas = shuffle([-1, 1], r).concat([-2, 2]);
      for (i = 0; i < deltas.length && out.length < 2; i++) {
        cand = p.k + deltas[i];
        if (cand >= 1 && cand <= 6) {
          addUnique(out, seen, orderWord(cand), "order-slip");
        }
      }
      return out;
    }

    if (p.kind === "order-or-count") {
      addUnique(
        out,
        seen,
        p.mode === "count" ? "왼쪽에서 " + orderWord(p.k) : "왼쪽부터 " + countWord(p.k) + " 개",
        "count-order-swap"
      );
      k2 = p.k === 2 ? 3 : p.k === 5 ? 4 : p.k + (r() < 0.5 ? -1 : 1);
      sameForm = r() < 0.5;
      cand = (sameForm ? p.mode === "count" : p.mode === "order")
        ? "왼쪽부터 " + countWord(k2) + " 개"
        : "왼쪽에서 " + orderWord(k2);
      addUnique(out, seen, cand, "order-slip");
      return out;
    }

    if (p.kind === "fill-strip") {
      pickRangeNums(p.n, 1, 9, aroundDeltas(r), "off-by-one", seen, out, 2);
      return out;
    }

    if (p.kind === "one-more" || p.kind === "one-less") {
      cand = p.kind === "one-more" ? p.start - 1 : p.start + 1;
      // 늘 「가장 큰(작은) 보기」가 답이 되지 않게 절반은 한 칸 더 간 수를 낸다
      if (r() < 0.5) pickRangeNums(p.n, 1, 9, [p.kind === "one-more" ? 1 : -1], "off-by-one", seen, out, 1);
      else if (cand >= 1 && cand <= 9) addUnique(out, seen, String(cand), "wrong-direction");
      addUnique(out, seen, String(p.start), "same-number");
      pickRangeNums(p.n, 1, 9, [-1, 1, -2, 2], "off-by-one", seen, out, 2);
      return out;
    }

    if (p.kind === "eat-cookies") {
      cand = shuffle([
        { v: p.n + 1, m: "off-by-one" },
        { v: p.n - 1, m: "off-by-one" },
        { v: p.count, m: "count-start" },
        { v: p.eat, m: "count-eaten" }
      ], r);
      for (i = 0; i < cand.length && out.length < 2; i++) {
        if (cand[i].v >= 0 && cand[i].v <= 9) {
          addUnique(out, seen, String(cand[i].v), cand[i].m);
        }
      }
      pickRangeNums(p.n, 0, 9, [1, 2, -1], "off-by-one", seen, out, 2);
      return out;
    }

    if (p.kind === "zero-plate") {
      for (i = 0; i < p.plates.length; i++) {
        addUnique(out, seen, p.plates[i].label, "not-empty");
      }
      return out;
    }

    if (p.kind === "zero-step") {
      if (p.start === 1) {
        addUnique(out, seen, "2", "wrong-direction");
        addUnique(out, seen, "1", "same-number");
      } else {
        addUnique(out, seen, "0", "same-number");
        addUnique(out, seen, "2", "off-by-one");
      }
      return out;
    }

    if (p.kind === "compare-picture") {
      addUnique(out, seen, p.answerText === "토끼" ? "당근" : "토끼", "reverse");
      return out;
    }

    if (p.kind === "compare-number") {
      cand = p.ask === "big" ? Math.min(p.a, p.b) : Math.max(p.a, p.b);
      addUnique(out, seen, String(cand), "reverse");
      return out;
    }

    // compare-three
    sorted = p.nums.slice().sort(function (x, y) { return x - y; });
    addUnique(out, seen, String(p.ask === "big" ? sorted[0] : sorted[2]), "reverse");
    addUnique(out, seen, String(sorted[1]), "middle");
    return out;
  }

  function makeRound(lab, rng) {
    var kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    return [
      makeProblem(kinds[0], rng),
      makeProblem(kinds[1], rng),
      makeProblem(kinds[2], rng)
    ];
  }

  function makeBingo(rng) {
    var r = getRng(rng);
    var allKinds = ["call-native", "call-sino", "call-more", "call-less"];
    var plan = retry(function () {
      var arr = [];
      var has = {};
      var n, k, c = 0;
      for (n = 1; n <= 9; n++) {
        var pool = allKinds.filter(function (kind) {
          return !(n === 1 && kind === "call-more") && !(n === 9 && kind === "call-less");
        });
        k = pool[randInt(0, pool.length - 1, r)];
        if (!has[k]) {
          has[k] = true;
          c++;
        }
        arr.push({ n: n, kind: k });
      }
      return c === 4 ? arr : null;
    }, function () {
      return [
        { n: 1, kind: "call-less" },
        { n: 2, kind: "call-more" },
        { n: 3, kind: "call-native" },
        { n: 4, kind: "call-sino" },
        { n: 5, kind: "call-more" },
        { n: 6, kind: "call-less" },
        { n: 7, kind: "call-native" },
        { n: 8, kind: "call-sino" },
        { n: 9, kind: "call-more" }
      ];
    });

    return shuffle(plan, r).map(function (item) {
      var n = item.n;
      var call;
      if (item.kind === "call-native") call = readNative(n);
      else if (item.kind === "call-sino") call = readSino(n);
      else if (item.kind === "call-more") call = (n - 1) + "보다 1만큼 더 큰 수";
      else call = (n + 1) + "보다 1만큼 더 작은 수";
      return {
        kind: item.kind,
        n: n,
        call: call,
        speak: call,
        answerText: String(n)
      };
    });
  }

  global.NineCore = {
    LAB_KINDS: LAB_KINDS,
    FRUITS: FRUITS,
    ANIMALS: ANIMALS,
    HINTS: HINTS,
    readNative: readNative,
    readSino: readSino,
    countWord: countWord,
    orderWord: orderWord,
    josa: josa,
    speakText: speakText,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    makeRound: makeRound,
    makeBingo: makeBingo
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = global.NineCore;
  }
})(typeof window !== "undefined" ? window : globalThis);
