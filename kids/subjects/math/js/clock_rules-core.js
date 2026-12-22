// 1-2 「시계와 규칙」 탐험관 계산 부품 (window.ClockRulesCore, 화면 없음) — docs/math_1-2_clock_rules_spec.md
(function (global) {
  'use strict';

  var PALETTES = {
    fruit: { name: '과일', items: ['🍓', '🍌', '🍇'] },
    color: { name: '색깔', items: ['🔴', '🔵', '🟡'] },
    shape: { name: '모양', items: ['△', '□', '○'] }
  };
  var FAMILIES = ['fruit', 'color', 'shape'];
  var EXTRA = '⭐';
  var NAMES = {
    '🍓': '딸기', '🍌': '바나나', '🍇': '포도', '🔴': '빨강', '🔵': '파랑', '🟡': '노랑',
    '△': '세모', '□': '네모', '○': '동그라미', '⭐': '별'
  };
  var MAX_BEADS = 24;

  var HINTS = {
    'next-hour': '짧은바늘이 어느 숫자를 지났는지 봐요',
    'swap-min': '긴바늘이 12면 정각, 6이면 30분이에요',
    'other-bead': '반복되는 마디를 찾아 봐요'
  };

  function mod(n, d) { return ((n % d) + d) % d; }
  function int(lo, hi, rng) { return lo + Math.floor(rng() * (hi - lo + 1)); }
  function shuffle(list, rng) {
    var out = list.slice();
    for (var i = out.length - 1; i > 0; i -= 1) {
      var j = int(0, i, rng);
      var t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out;
  }

  // 처음 시각에서 흐른 분 → 12시간 시계의 시·분
  function timeParts(total) {
    var t = mod(Math.round(total), 720);
    return { h: Math.floor(t / 60) || 12, m: t % 60 };
  }
  // 긴바늘이 m분 자리로 옮겨 왔을 때 새 total. 가까운 쪽으로 돈 것으로 보아 12를 넘으면 시가 바뀐다
  function turn(total, m) {
    return total + mod(m - mod(total, 60) + 30, 60) - 30;
  }
  function timeText(h, m) { return h + '시 ' + (m === 0 ? '정각' : m + '분'); }
  function zoneText(h, m) {
    return m === 0 ? '짧은바늘이 ' + h + '에 도착했어요!'
      : '아직 ' + (h % 12 + 1) + '시에 도착 못 했어요! 여기는 ' + h + '시 동네!';
  }

  // 처음부터 끝까지 되풀이되는 가장 짧은 마디 → { unit, next } | null (두 번째 마디는 중간에 끝나도 된다)
  function findRepeat(items) {
    function same(size) {
      return items.every(function (item, i) { return item === items[i % size]; });
    }
    for (var size = 1; size <= Math.floor(items.length / 2); size += 1) {
      if (same(size)) return { unit: items.slice(0, size), next: items[items.length % size] };
    }
    return null;
  }

  // 그림 글자를 이름으로 바꿔 읽는다: 「🍓 · 🍌가」 → 「딸기, 바나나가」
  function speakText(text) {
    var s = String(text === undefined || text === null ? '' : text);
    Object.keys(NAMES).forEach(function (k) { s = s.split(k).join(NAMES[k]); });
    return s.replace(/[\uD83C-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0F]/g, '')
      .replace(/ · /g, ', ').replace(/ → /g, ', ').replace(/\s+/g, ' ').trim();
  }
  function subject(item) { // 마지막 구슬 이름의 받침에 맞춘 「이/가」
    var name = NAMES[item];
    return (name.charCodeAt(name.length - 1) - 0xac00) % 28 ? '이' : '가';
  }

  function clockProblem(half, rng) {
    var h = int(1, 12, rng);
    var m = half ? 30 : 0;
    return {
      kind: half ? 'half' : 'hour', log: h + '-' + (half ? '30' : '00'), h: h, m: m,
      question: '몇 시일까요?', answerText: timeText(h, m),
      explain: half
        ? '짧은바늘이 ' + h + ([2, 4, 5, 9, 12].indexOf(h) >= 0 ? '를' : '을') + ' 지났고 긴바늘이 6이라 ' + h + '시 30분이에요.'
        : '짧은바늘이 ' + h + ', 긴바늘이 12라 ' + h + '시 정각이에요.'
    };
  }

  function patternProblem(kind, rng) {
    var family = FAMILIES[int(0, 2, rng)];
    var beads = shuffle(PALETTES[family].items, rng);
    var unit = kind === 'ab' ? beads.slice(0, 2) : kind === 'abb' ? [beads[0], beads[1], beads[1]] : beads;
    var shown = unit.concat(unit.slice(0, -1));
    var last = unit[unit.length - 1];
    return {
      kind: kind, log: kind, family: family, unit: unit, shown: shown,
      question: '다음에 올 것은 무엇일까요?', answerText: last,
      explain: unit.join(' · ') + subject(last) + ' 반복돼요.'
    };
  }

  function skipProblem(step, rng) {
    var start = step * int(1, step === 2 ? 20 : step === 5 ? 12 : 6, rng);
    var shown = [0, 1, 2, 3].map(function (i) { return start + i * step; });
    var answer = start + 4 * step;
    return {
      kind: 'skip' + step, log: String(step), step: step, shown: shown, answer: answer, answerText: String(answer),
      question: step + '씩 뛰어 세어 다음 수를 눌러요',
      hint: shown[3] + '에서 ' + step + '칸 더 가 봐요', explain: answer + '! ' + step + '씩 커지는 규칙이에요.'
    };
  }

  function makeRound(lab, rng) {
    var r = rng || Math.random;
    if (lab === 1) return [clockProblem(false, r), clockProblem(true, r), clockProblem(r() < 0.5, r)];
    if (lab === 3) return shuffle(['ab', 'abb', 'abc'], r).map(function (k) { return patternProblem(k, r); });
    if (lab === 4) return shuffle([2, 5, 10], r).map(function (s) { return skipProblem(s, r); });
    return [];
  }

  // → [{ token, mistake }] (MathDrill.ask의 wrongs)
  function wrongChoices(p) {
    if (p.kind === 'hour' || p.kind === 'half') {
      return [
        { token: timeText(p.h % 12 + 1, p.m), mistake: 'next-hour' },
        { token: timeText(p.h, p.m ? 0 : 30), mistake: 'swap-min' }
      ];
    }
    if (p.family) {
      return PALETTES[p.family].items.concat(EXTRA)
        .filter(function (b) { return b !== p.answerText; })
        .map(function (b) { return { token: b, mistake: 'other-bead' }; });
    }
    return [];
  }

  global.ClockRulesCore = {
    PALETTES: PALETTES, FAMILIES: FAMILIES, NAMES: NAMES, HINTS: HINTS, MAX_BEADS: MAX_BEADS,
    timeParts: timeParts, turn: turn, timeText: timeText, zoneText: zoneText, findRepeat: findRepeat,
    speakText: speakText, makeRound: makeRound, wrongChoices: wrongChoices
  };
})(typeof window !== 'undefined' ? window : globalThis);
