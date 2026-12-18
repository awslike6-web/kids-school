// 5-2 수학 6단원 평균과 가능성: 자료·회전판·모의 실험 순수 모듈 (AverageCore, DOM 없음 · 시험 대상)
(function (global) {
  'use strict';

  function randInt(min, max, rng) {
    var rand = typeof rng === 'function' ? rng : Math.random;
    return min + Math.floor(rand() * (max - min + 1));
  }

  function sum(list) {
    return list.reduce(function (a, b) { return a + b; }, 0);
  }

  // 평균이 자연수일 때만 숫자, 아니면 null (5학년 2학기 평균은 자연수로 나누어떨어지는 자료만 쓴다)
  function mean(list) {
    if (!list.length) return null;
    var s = sum(list);
    return s % list.length === 0 ? s / list.length : null;
  }

  // 1관 고르게 하기 자료: count개, 1~maxV, 평균은 자연수, 모두 같은 값은 아님, 평균과 같은 값이 없도록 애쓴다
  function makeLevelData(count, maxV, rng) {
    var n = count || 4;
    var top = maxV || 8;
    for (var t = 0; t < 200; t += 1) {
      var list = [];
      for (var i = 0; i < n; i += 1) list.push(randInt(1, top, rng));
      var m = mean(list);
      if (m === null || m < 2) continue;
      if (Math.max.apply(null, list) - Math.min.apply(null, list) < 3) continue;
      if (t < 150 && list.indexOf(m) >= 0) continue;
      return list;
    }
    return [6, 1, 4, 5];
  }

  // 큰 칸에서 작은 칸으로 하나 옮기기. 옮길 수 없으면 null
  function move(list, from, to) {
    if (from === to || list[from] <= 0) return null;
    var out = list.slice();
    out[from] -= 1;
    out[to] += 1;
    return out;
  }

  function isLevel(list) {
    return list.every(function (v) { return v === list[0]; });
  }

  // 빠진 값: 목표 평균 × 자료 수 − 나머지 합
  function missingValue(known, avg, count) {
    return avg * count - sum(known);
  }

  var COLOR_NAMES = { red: '빨강', blue: '파랑', yellow: '노랑' };
  var COLORS = ['red', 'blue', 'yellow'];

  // 6관 회전판 일곱 모양: 한 색이 절반 셋 · 세 색이 같음 · 한 색이 없음 셋 (빨강·파랑·노랑의 비율)
  var SHAPES = {
    red: [1 / 2, 1 / 4, 1 / 4],
    blue: [1 / 4, 1 / 2, 1 / 4],
    yellow: [1 / 4, 1 / 4, 1 / 2],
    even: [1 / 3, 1 / 3, 1 / 3],
    'no-red': [0, 1 / 2, 1 / 2],
    'no-blue': [1 / 2, 0, 1 / 2],
    'no-yellow': [1 / 2, 1 / 2, 0]
  };

  function shapeParts(key) {
    return SHAPES[key].map(function (share, i) { return { color: COLORS[i], share: share }; });
  }

  // 나온 횟수와 회전판 모양의 차이 (색마다 기대 횟수와의 차이를 더함)
  function shapeGap(counts, key, n) {
    return sum(SHAPES[key].map(function (share, i) { return Math.abs(counts[i] - share * n); }));
  }

  // 아이가 헷갈리지 않을 결과인가: 정답 모양과의 차이가 나머지 모든 모양과의 차이의 절반 이하,
  // 한 색이 절반이면 그 색이 둘째보다 뚜렷이(50번에 8번) 많고, 세 색이 같으면 차이가 작다(50번에 5번)
  function clearResult(counts, key, n) {
    var mine = shapeGap(counts, key, n);
    var far = Object.keys(SHAPES).every(function (k) { return k === key || mine <= shapeGap(counts, k, n) / 2; });
    var sorted = counts.slice().sort(function (a, b) { return b - a; });
    var at = COLORS.indexOf(key);
    if (at >= 0 && (counts[at] !== sorted[0] || sorted[0] - sorted[1] < n * 0.16)) return false;
    if (key === 'even' && sorted[0] - sorted[2] > n * 0.1) return false;
    return far;
  }

  // 모의 실험: 기대 횟수에서 조금씩 흔들되, 헷갈리는 결과는 버리고 다시 만든다 → { red, blue, yellow }
  function simulate(key, times, rng) {
    var n = times || 50;
    var shape = SHAPES[key];
    var first = shape.indexOf(Math.max.apply(null, shape));
    var counts;
    for (var t = 0; t < 300; t += 1) {
      var wobble = t < 299 ? Math.round(n * 0.04) : 0;
      counts = shape.map(function (share) { return share ? Math.round(share * n) + randInt(-wobble, wobble, rng) : 0; });
      counts[first] += n - sum(counts);
      if (clearResult(counts, key, n)) break;
    }
    return { red: counts[0], blue: counts[1], yellow: counts[2] };
  }

  // 결과 순서대로 하나씩 보여 줄 때 쓰는 줄 (막대가 자라는 연출용)
  function sequenceOf(counts, rng) {
    var seq = [];
    Object.keys(counts).forEach(function (c) {
      for (var i = 0; i < counts[c]; i += 1) seq.push(c);
    });
    for (var j = seq.length - 1; j > 0; j -= 1) {
      var k = randInt(0, j, rng);
      var tmp = seq[j];
      seq[j] = seq[k];
      seq[k] = tmp;
    }
    return seq;
  }

  // 4관 가능성의 다섯 단계. 상황 문장은 average_probability-chance.js가 만든다
  var LEVEL_WORDS = ['불가능하다', '~아닐 것 같다', '반반이다', '~일 것 같다', '확실하다'];

  global.AverageCore = {
    randInt: randInt,
    sum: sum,
    mean: mean,
    makeLevelData: makeLevelData,
    move: move,
    isLevel: isLevel,
    missingValue: missingValue,
    COLORS: COLORS,
    SHAPES: SHAPES,
    shapeParts: shapeParts,
    clearResult: clearResult,
    COLOR_NAMES: COLOR_NAMES,
    simulate: simulate,
    sequenceOf: sequenceOf,
    LEVEL_WORDS: LEVEL_WORDS
  };
})(typeof window !== 'undefined' ? window : globalThis);
