// 초등 6학년 2학기 '6. 원기둥, 원뿔, 구' 순수 계산 (CylCore, docs/math_6-2_cyl_spec.md)
// 원기둥 · 원기둥의 전개도 · 원뿔 · 구 · 돌려 만들기 · 비교. 수 값은 0.01 단위 정수(c)로만 셈
(function (global) {
  'use strict';

  var R = global.RatioCore || (typeof require === 'function' ? require('./ratio-core.js') : null);
  var josa = R.josa;
  var MAX_TRIES = 400;

  var LAB_KINDS = {
    1: ['cyl-part', 'cyl-part', 'cyl-len'],
    2: ['net-side', 'net-from-w', 'net-peri'],
    3: ['cone-part', 'cone-part', 'cone-len'],
    4: ['sph-part', 'sph-len', 'turn-which'],
    5: ['turn-cyl', 'turn-cone', 'turn-sph'],
    6: ['cmp-count', 'cmp-view', 'vs-prism']
  };
  // 7관: 그림이 있어야 하는 용어 문제(*-part)는 뺌
  var PRACTICE_KINDS = {
    1: ['cyl-len'], 2: LAB_KINDS[2], 3: ['cone-len'], 4: ['sph-len', 'turn-which'], 5: LAB_KINDS[5], 6: LAB_KINDS[6]
  };
  var KIND_LAB = {};
  (function () { for (var lab in LAB_KINDS) LAB_KINDS[lab].forEach(function (k) { KIND_LAB[k] = Number(lab); }); })();
  var WORD_KINDS = { 'cyl-part': true, 'cone-part': true, 'sph-part': true, 'turn-which': true, 'cmp-count': true, 'cmp-view': true, 'vs-prism': true };

  var HINTS = {
    // 용어·이름 보기 (실제 글은 hintFor가 정답에 맞춰 고름)
    'pair': '표시한 곳을 다시 봐요', 'other': '표시한 곳을 다시 봐요',
    // 1관
    'h-diam': '두 밑면 사이의 길이가 높이예요', 'h-radius': '두 밑면 사이의 길이가 높이예요',
    'h-add': '높이 하나만 읽어요', 'h-double': '높이 하나만 읽어요',
    'r-diam': '반지름은 지름의 반이에요', 'r-height': '밑면의 지름을 봐요', 'r-double': '반지름은 지름 ÷ 2예요',
    // 2관
    'w-r-only': '반지름이면 × 2로 지름부터', 'w-double': '가로 = 밑면의 둘레예요', 'w-height': '가로 = 밑면의 둘레예요',
    'w-add': '지름 × 원주율이에요',
    's-width': '세로는 원기둥의 높이예요', 's-diam': '세로는 원기둥의 높이예요', 's-double': '세로는 원기둥의 높이예요', 's-radius': '세로는 원기둥의 높이예요',
    'f-sub': '가로 ÷ 원주율이 지름이에요', 'f-half': '가로 ÷ 원주율이 지름이에요', 'f-diam': '지름을 반으로 나눠요',
    'f-double': '가로 ÷ 원주율이 지름이에요', 'f-quarter': '지름을 한 번만 반으로 나눠요',
    'p-half': '(가로 + 세로) × 2예요', 'p-no-pi': '가로는 지름 × 원주율이에요', 'p-area': '둘레는 네 변의 합이에요', 'p-width2': '세로도 두 번 더해요',
    // 3관
    'c-slant': '꼭짓점에서 수직으로 잰 길이예요', 'c-height': '꼭짓점과 밑면 둘레를 이은 선분이에요', 'c-diam': '반지름은 지름의 반이에요',
    'c-radius': '밑면의 지름을 반으로 나눠요', 'c-base': '꼭짓점과 밑면 둘레를 이은 선분이에요',
    // 4관
    'sd-same': '지름 = 반지름 × 2예요', 'sd-square': '지름 = 반지름 × 2예요', 'sd-add': '지름 = 반지름 × 2예요',
    'sr-same': '반지름 = 지름 ÷ 2예요', 'sr-double': '반지름 = 지름 ÷ 2예요', 'sr-sub': '반지름 = 지름 ÷ 2예요',
    // 5관
    'tc-no-double': '다른 변이 반지름, 지름은 × 2', 'tc-axis': '기준 변은 높이가 돼요', 'tc-axis-double': '다른 변이 밑면의 반지름이에요',
    'tc-other': '기준 변이 높이가 돼요', 'tc-double': '기준 변이 높이가 돼요', 'tc-diam': '기준 변이 높이가 돼요',
    'tn-no-double': '밑변이 반지름, 지름은 × 2', 'tn-axis': '기준 변은 높이가 돼요', 'tn-hyp': '가장 긴 변은 모선이에요',
    'tn-height': '가장 긴 변이 모선이에요', 'tn-base': '가장 긴 변이 모선이에요', 'tn-diam': '가장 긴 변이 모선이에요',
    'tn-slant': '기준 변이 높이가 돼요', 'tn-base-h': '기준 변이 높이가 돼요', 'tn-diam-h': '기준 변이 높이가 돼요',
    'ts-same': '반원의 지름이 구의 지름이에요', 'ts-double': '반원의 지름이 구의 지름이에요', 'ts-quarter': '지름 ÷ 2를 한 번만 해요',
    'ts-half': '반원의 지름이 구의 지름이에요', 'ts-double-d': '반원의 지름이 구의 지름이에요',
    'count-slip': '다시 천천히 계산해 봐요'
  };

  // ---------- 난수·작은 도우미 ----------
  var fallbackState = 975318642;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var v = Math.min(Math.max(pickRng(rng)(), 0), 0.999999999999);
    return lo + Math.floor(v * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }
  function coin(rng, p) { return pickRng(rng)() < (p === undefined ? 0.5 : p); }
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, t;
    for (i = out.length - 1; i > 0; i--) { j = randInt(0, i, rng); t = out[i]; out[i] = out[j]; out[j] = t; }
    return out;
  }
  function randEven(lo, hi, r) { return 2 * randInt(Math.ceil(lo / 2), Math.floor(hi / 2), r); }
  function fmtC(c) {
    var neg = c < 0, a = Math.abs(c), ip = Math.floor(a / 100), fp = a % 100, s = String(ip), out;
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    if (fp === 0) out = s;
    else if (fp % 10 === 0) out = s + '.' + (fp / 10);
    else out = s + '.' + (fp < 10 ? '0' : '') + fp;
    return (neg ? '-' : '') + out;
  }
  function piOf(r) { return pickRng(r)() < 0.7 ? 314 : 310; }
  function cm(c) { return fmtC(c) + ' cm'; }
  function endWith(c) { return josa(fmtC(c), '이에요') + '.'; }
  function rase(n) { return josa(String(n), '이라') + '서'; }
  function wordEnd(w) { return josa(w, '이에요') + '.'; }

  // 직각삼각형 세 변 (밑면 반지름 r, 높이 h, 모선 c)
  var TRIPLES = [[3, 4, 5], [4, 3, 5], [6, 8, 10], [8, 6, 10], [5, 12, 13], [12, 5, 13], [9, 12, 15], [12, 9, 15], [8, 15, 17], [15, 8, 17]];

  // ---------- 문제 꼴 ----------
  function base(kind, question, answerC, explain, key) {
    var p = { kind: kind, lab: KIND_LAB[kind], mode: WORD_KINDS[kind] ? 'word' : 'num', question: question, explain: explain, key: kind + ':' + key, cands: [] };
    if (answerC !== null) { p.answerValue = answerC; p.answerText = fmtC(answerC); }
    return p;
  }
  function word(kind, question, answer, explain, key, hint) {
    var p = base(kind, question, null, explain, key);
    p.answerText = answer;
    p.solved = { text: answer };
    p.hint = hint;
    return p;
  }
  function numCand(p, c, mistake) { p.cands.push({ value: c, text: fmtC(c), mistake: mistake }); }
  function setPi(p, pi) { p.pi = pi; p.chip = '원주율 ' + fmtC(pi); }

  // ---------- 용어 문제 (그림의 강조 → 이름) ----------
  var TERM = {
    base: '밑면', side: '옆면', height: '높이', apex: '원뿔의 꼭짓점', slant: '모선', center: '구의 중심', radius: '구의 반지름'
  };
  var TERM_HINT = {
    '밑면': { cyl: '마주 보는 두 원이 밑면이에요', cone: '바닥의 평평한 원이 밑면이에요' },
    '옆면': { cyl: '굽은 면이 옆면이에요', cone: '굽은 면이 옆면이에요' },
    '높이': { cyl: '두 밑면 사이를 수직으로 잰 길이예요', cone: '꼭짓점에서 수직으로 잰 길이예요', sph: '' },
    '원뿔의 꼭짓점': { cone: '꼭대기 점이 원뿔의 꼭짓점이에요' },
    '모선': { cone: '비스듬한 선분이 모선이에요' },
    '구의 중심': { sph: '구의 가운데 점이 구의 중심이에요' },
    '구의 반지름': { sph: '중심과 겉면을 이은 선분이에요' }
  };
  // 정답 → [헷갈리는 짝, 셋째 후보들]. 「꼭짓점」(원뿔의 꼭짓점이 아닌)은 보기에 쓰지 않음
  var TERM_WRONGS = {
    cyl: { base: ['옆면', ['높이', '모선']], side: ['밑면', ['높이', '모선']], height: ['모선', ['밑면', '옆면']] },
    cone: {
      base: ['옆면', ['높이', '모선', '원뿔의 꼭짓점']], side: ['밑면', ['높이', '모선', '원뿔의 꼭짓점']],
      apex: ['모선', ['높이']], slant: ['높이', ['밑면', '옆면', '원뿔의 꼭짓점']], height: ['모선', ['밑면', '옆면', '원뿔의 꼭짓점']]
    },
    sph: { center: ['구의 반지름', ['구의 지름']], radius: ['구의 중심', ['구의 지름']] }
  };
  var PARTS = { cyl: ['base', 'side', 'height'], cone: ['base', 'side', 'apex', 'slant', 'height'], sph: ['center', 'radius'] };
  var SHAPE_KO = { cyl: '원기둥', cone: '원뿔', sph: '구' };
  function makePart(kind, shape, r) {
    var hl = pickOne(PARTS[shape], r), ans = TERM[hl], w = TERM_WRONGS[shape][hl], p;
    p = word(kind, '표시한 부분의 이름은?', ans, '표시한 부분은 ' + SHAPE_KO[shape] + '의 ' + wordEnd(ans), hl, TERM_HINT[ans][shape]);
    p.draw = { type: 'solid', shape: shape, highlight: hl };
    p.solved = { text: ans };
    p.pair = w[0]; p.thirds = w[1];
    return p;
  }

  // ---------- 1관 원기둥 ----------
  function makeCylLen(r, plain) {
    var askR = plain || coin(r), a = randEven(4, 16, r), h, rr = a / 2, p;
    do { h = randInt(3, 15, r); } while (h === a || h === rr);
    if (askR) {
      p = base('cyl-len', (plain ? '' : '이 ') + '원기둥의 밑면의 반지름은 몇 cm?', rr * 100,
        '밑면의 지름이 ' + a + ' cm라서 반지름은 ' + a + ' ÷ 2 = ' + endWith(rr * 100), 'r' + a + '/' + h);
      p.step = 100;
      numCand(p, a * 100, 'r-diam');
      numCand(p, h * 100, 'r-height');
      numCand(p, a * 200, 'r-double');
    } else {
      p = base('cyl-len', '이 원기둥의 높이는 몇 cm?', h * 100, '두 밑면 사이의 길이가 높이라서 ' + endWith(h * 100), 'h' + a + '/' + h);
      p.step = 100;
      numCand(p, a * 100, 'h-diam');
      numCand(p, rr * 100, 'h-radius');
      numCand(p, (a + h) * 100, 'h-add');
      numCand(p, 2 * h * 100, 'h-double');
    }
    p.form = askR ? 'r' : 'h';
    if (plain) p.fact = '밑면의 지름이 ' + a + ' cm, 높이가 ' + h + ' cm인 원기둥이에요.';
    else p.draw = { type: 'solid', shape: 'cyl', tags: [{ at: 'diam', text: a + ' cm' }, { at: 'height', text: h + ' cm' }] };
    p.solved = { text: askR ? '밑면의 반지름 ' + rr + ' cm' : '높이 ' + h + ' cm' };
    return p;
  }

  // ---------- 2관 원기둥의 전개도 ----------
  function netFact(byD, n, h) { return '밑면 ' + (byD ? '지름 ' : '반지름 ') + n + ' cm, 높이 ' + h + ' cm인 원기둥의 전개도예요.'; }
  function makeNetSide(r, plain) {
    var byD = coin(r), rr = randInt(2, 8, r), d = 2 * rr, h = randInt(3, 15, r), pi = piOf(r), W = d * pi, askW = coin(r, 0.6), p;
    if (askW) {
      p = base('net-side', '옆면의 가로는 몇 cm?', W,
        '가로는 밑면의 둘레라서 ' + (byD ? '' : '지름 ' + rr + ' × 2 = ' + d + ', ') + d + ' × ' + fmtC(pi) + ' = ' + endWith(W), 'w' + (byD ? 'd' : 'r') + rr + '/' + h + '/' + pi);
      p.step = pi;
      if (!byD) numCand(p, rr * pi, 'w-r-only');
      numCand(p, 2 * W, 'w-double');
      numCand(p, h * 100, 'w-height');
      numCand(p, d * 100 + pi, 'w-add');
    } else {
      p = base('net-side', '옆면의 세로는 몇 cm?', h * 100, '옆면의 세로는 원기둥의 높이라서 ' + endWith(h * 100), 'h' + (byD ? 'd' : 'r') + rr + '/' + h + '/' + pi);
      p.step = 100;
      numCand(p, W, 's-width');
      numCand(p, d * 100, 's-diam');
      numCand(p, 2 * h * 100, 's-double');
      numCand(p, rr * 100, 's-radius');
    }
    p.form = askW ? 'w' : 'h';
    p.fact = netFact(byD, byD ? d : rr, h);
    setPi(p, pi);
    if (!plain) p.draw = { type: 'net', width: askW ? '?' : '', height: askW ? '' : '?' };
    p.solved = { text: askW ? '옆면의 가로 ' + cm(W) : '옆면의 세로 ' + h + ' cm' };
    return p;
  }
  function makeNetFromW(r) {
    var askR = coin(r), d = askR ? randEven(4, 12, r) : randInt(3, 12, r), h = d / 2, pi = piOf(r), W = d * pi, ans = (askR ? h : d) * 100, p;
    p = base('net-from-w', '밑면의 ' + (askR ? '반지름' : '지름') + '은 몇 cm?', ans,
      fmtC(W) + ' ÷ ' + fmtC(pi) + ' = ' + rase(d) + ' ' + (askR ? '지름 ' + d + ' cm, 반지름은 ' + d + ' ÷ 2 = ' + endWith(ans) : '지름은 ' + endWith(ans)), (askR ? 'r' : 'd') + d + '/' + pi);
    p.form = askR ? 'r' : 'd';
    p.solved = { text: '밑면의 ' + (askR ? '반지름 ' : '지름 ') + cm(ans) };
    p.fact = '원기둥 전개도에서 옆면의 가로가 ' + fmtC(W) + ' cm예요.';
    setPi(p, pi);
    p.step = 100;
    numCand(p, W - pi, 'f-sub');
    if (askR) {
      numCand(p, d * 100, 'f-diam');
      if (h % 2 === 0) numCand(p, h * 50, 'f-quarter');
      numCand(p, d * 200, 'f-double');
    } else {
      if (d % 2 === 0) numCand(p, h * 100, 'f-half');
      numCand(p, 2 * d * 100, 'f-double');
    }
    return p;
  }
  function makeNetPeri(r, plain) {
    var d = randInt(2, 6, r), h = randInt(2, 8, r), pi = piOf(r), W = d * pi, ans = 2 * (W + h * 100), p;
    p = base('net-peri', '옆면의 둘레는 몇 cm?', ans,
      '가로 ' + d + ' × ' + fmtC(pi) + ' = ' + fmtC(W) + ', (' + fmtC(W) + ' + ' + h + ') × 2 = ' + endWith(ans), d + '/' + h + '/' + pi);
    p.fact = netFact(true, d, h);
    setPi(p, pi);
    if (!plain) p.draw = { type: 'net', width: '가로', height: '세로' };
    p.solved = { text: '옆면의 둘레 ' + cm(ans) };
    p.step = pi;
    numCand(p, W + h * 100, 'p-half');
    numCand(p, 2 * (d + h) * 100, 'p-no-pi');
    numCand(p, W * h, 'p-area');
    numCand(p, 2 * W, 'p-width2');
    return p;
  }

  // ---------- 3관 원뿔 ----------
  function makeConeLen(r, plain) {
    var t = pickOne(TRIPLES, r), rr = t[0], h = t[1], c = t[2], d = 2 * rr, ask = plain ? 'r' : pickOne(['h', 's', 'r'], r), p;
    if (ask === 'h') {
      p = base('cone-len', '이 원뿔의 높이는 몇 cm?', h * 100, '원뿔의 꼭짓점에서 밑면에 수직인 선분의 길이라서 ' + endWith(h * 100), 'h' + rr + '/' + h);
      numCand(p, c * 100, 'c-slant');
      numCand(p, d * 100, 'c-diam');
      numCand(p, rr * 100, 'c-radius');
    } else if (ask === 's') {
      p = base('cone-len', '이 원뿔의 모선의 길이는 몇 cm?', c * 100, '꼭짓점과 밑면 둘레를 이은 선분이 모선이라서 ' + endWith(c * 100), 's' + rr + '/' + h);
      numCand(p, h * 100, 'c-height');
      numCand(p, d * 100, 'c-base');
      numCand(p, rr * 100, 'c-base');
    } else {
      p = base('cone-len', (plain ? '' : '이 ') + '원뿔의 밑면의 반지름은 몇 cm?', rr * 100,
        '밑면의 지름이 ' + d + ' cm라서 반지름은 ' + d + ' ÷ 2 = ' + endWith(rr * 100), 'r' + rr + '/' + h);
      numCand(p, d * 100, 'c-diam');
      numCand(p, h * 100, 'c-radius');
      numCand(p, c * 100, 'c-radius');
    }
    p.step = 100;
    p.form = ask;
    if (plain) p.fact = '모선 ' + c + ' cm, 높이 ' + h + ' cm, 밑면 지름 ' + d + ' cm인 원뿔이에요.';
    else p.draw = { type: 'solid', shape: 'cone', tags: [{ at: 'slant', text: c + ' cm' }, { at: 'height', text: h + ' cm' }, { at: 'diam', text: d + ' cm' }] };
    p.solved = { text: (ask === 'h' ? '높이 ' + h : ask === 's' ? '모선 ' + c : '밑면의 반지름 ' + rr) + ' cm' };
    return p;
  }

  // ---------- 4관 구 ----------
  function makeSphLen(r, plain) {
    var askD = coin(r), rr = randInt(2, 15, r), d = 2 * rr, p;
    if (askD) {
      p = base('sph-len', '구의 반지름이 ' + rr + ' cm예요. 지름은 몇 cm?', d * 100, '지름은 반지름의 2배라서 ' + rr + ' × 2 = ' + endWith(d * 100), 'd' + rr);
      numCand(p, rr * 100, 'sd-same');
      if (rr >= 3) numCand(p, rr * rr * 100, 'sd-square');
      numCand(p, (rr + 2) * 100, 'sd-add');
      p.step = 100;
    } else {
      p = base('sph-len', '구의 지름이 ' + d + ' cm예요. 반지름은 몇 cm?', rr * 100, '반지름은 지름의 반이라서 ' + d + ' ÷ 2 = ' + endWith(rr * 100), 'r' + rr);
      numCand(p, d * 100, 'sr-same');
      numCand(p, d * 200, 'sr-double');
      numCand(p, (d - 2) * 100, 'sr-sub');
      p.step = 100;
    }
    p.form = askD ? 'd' : 'r';
    if (!plain) p.draw = { type: 'solid', shape: 'sph', tags: [{ at: askD ? 'radius' : 'diam', text: (askD ? rr : d) + ' cm' }] };
    p.solved = { text: askD ? '지름 ' + d + ' cm' : '반지름 ' + rr + ' cm' };
    return p;
  }
  var FLAT = {
    rect: { ko: '직사각형', solid: '원기둥', axis: '한 변' },
    tri: { ko: '직각삼각형', solid: '원뿔', axis: '직각을 낀 한 변' },
    semi: { ko: '반원', solid: '구', axis: '지름' }
  };
  var TURN_HINT = { '원기둥': '직사각형을 돌리면 원기둥이에요', '원뿔': '직각삼각형을 돌리면 원뿔이에요', '구': '반원을 돌리면 구예요' };
  function makeTurnWhich(r, plain) {
    var shape = pickOne(['rect', 'tri', 'semi'], r), f = FLAT[shape], ans = f.solid, p;
    p = word('turn-which', '한 바퀴 돌리면 어떤 입체도형이 될까요?', ans, f.ko + '을 ' + f.axis + '을 기준으로 돌리면 ' + wordEnd(ans), shape, TURN_HINT[ans]);
    p.explain = josa(f.ko, '을') + ' ' + josa(f.axis, '을') + ' 기준으로 돌리면 ' + wordEnd(ans);
    if (plain) p.fact = josa(f.ko, '을') + ' ' + josa(f.axis, '을') + ' 기준으로 한 바퀴 돌려요.';
    else p.draw = { type: 'flat', shape: shape };
    p.solved = { text: ans };
    p.fixed = ['원기둥', '원뿔', '구'];
    return p;
  }

  // ---------- 5관 돌려 만들기 ----------
  function makeTurnCyl(r, plain) {
    var a = randInt(2, 9, r), b, askD = coin(r, 0.6), p;
    do { b = randInt(3, 15, r); } while (b === a || b === 2 * a);
    if (askD) {
      p = base('turn-cyl', '만든 원기둥의 밑면의 지름은 몇 cm?', 2 * a * 100,
        '다른 변 ' + a + ' cm가 밑면의 반지름이라서 지름은 ' + a + ' × 2 = ' + endWith(2 * a * 100), 'd' + a + '/' + b);
      numCand(p, a * 100, 'tc-no-double');
      numCand(p, b * 100, 'tc-axis');
      numCand(p, 2 * b * 100, 'tc-axis-double');
    } else {
      p = base('turn-cyl', '만든 원기둥의 높이는 몇 cm?', b * 100, '기준이 된 변이 높이라서 ' + endWith(b * 100), 'h' + a + '/' + b);
      numCand(p, a * 100, 'tc-other');
      numCand(p, 2 * b * 100, 'tc-double');
      numCand(p, 2 * a * 100, 'tc-diam');
    }
    p.step = 100;
    p.form = askD ? 'd' : 'h';
    if (plain) p.fact = '가로 ' + a + ' cm, 세로 ' + b + ' cm인 직사각형을 세로를 기준으로 돌려요.';
    else p.draw = { type: 'flat', shape: 'rect', labels: { axis: b + ' cm', other: a + ' cm' } };
    p.solved = { text: askD ? '밑면의 지름 ' + (2 * a) + ' cm' : '높이 ' + b + ' cm' };
    return p;
  }
  function makeTurnCone(r, plain) {
    var t = pickOne(TRIPLES, r), rr = t[0], h = t[1], c = t[2], ask = pickOne(['d', 's', 'h'], r), p;
    if (ask === 'd') {
      p = base('turn-cone', '만든 원뿔의 밑면의 지름은 몇 cm?', 2 * rr * 100,
        '밑변 ' + rr + ' cm가 밑면의 반지름이라서 지름은 ' + rr + ' × 2 = ' + endWith(2 * rr * 100), 'd' + rr + '/' + h);
      numCand(p, rr * 100, 'tn-no-double');
      numCand(p, h * 100, 'tn-axis');
      numCand(p, c * 100, 'tn-hyp');
    } else if (ask === 's') {
      p = base('turn-cone', '만든 원뿔의 모선의 길이는 몇 cm?', c * 100, '가장 긴 변이 모선이 되어서 ' + endWith(c * 100), 's' + rr + '/' + h);
      numCand(p, h * 100, 'tn-height');
      numCand(p, rr * 100, 'tn-base');
      numCand(p, 2 * rr * 100, 'tn-diam');
    } else {
      p = base('turn-cone', '만든 원뿔의 높이는 몇 cm?', h * 100, '기준이 된 변이 높이라서 ' + endWith(h * 100), 'h' + rr + '/' + h);
      numCand(p, c * 100, 'tn-slant');
      numCand(p, rr * 100, 'tn-base-h');
      numCand(p, 2 * rr * 100, 'tn-diam-h');
    }
    p.step = 100;
    p.form = ask;
    if (plain) p.fact = '세 변 ' + rr + '·' + h + '·' + c + ' cm인 직각삼각형을 직각을 낀 ' + h + ' cm 변을 기준으로 돌려요.';
    else p.draw = { type: 'flat', shape: 'tri', labels: { axis: h + ' cm', base: rr + ' cm', hyp: c + ' cm' } };
    p.solved = { text: (ask === 'd' ? '밑면의 지름 ' + (2 * rr) : ask === 's' ? '모선 ' + c : '높이 ' + h) + ' cm' };
    return p;
  }
  function makeTurnSph(r, plain) {
    var d = randEven(4, 30, r), rr = d / 2, askR = coin(r, 0.6), p;
    if (askR) {
      p = base('turn-sph', '만든 구의 반지름은 몇 cm?', rr * 100, '반원의 지름 ' + d + ' cm가 구의 지름이라서 반지름은 ' + d + ' ÷ 2 = ' + endWith(rr * 100), 'r' + d);
      numCand(p, d * 100, 'ts-same');
      numCand(p, d * 200, 'ts-double');
      if (rr % 2 === 0) numCand(p, rr * 50, 'ts-quarter');
    } else {
      p = base('turn-sph', '만든 구의 지름은 몇 cm?', d * 100, '반원의 지름이 구의 지름이 되어서 ' + endWith(d * 100), 'd' + d);
      numCand(p, rr * 100, 'ts-half');
      numCand(p, d * 200, 'ts-double-d');
    }
    p.step = 100;
    p.form = askR ? 'r' : 'd';
    if (plain) p.fact = '지름 ' + d + ' cm인 반원을 지름을 기준으로 돌려요.';
    else p.draw = { type: 'flat', shape: 'semi', labels: { diam: d + ' cm' } };
    p.solved = { text: askR ? '구의 반지름 ' + rr + ' cm' : '구의 지름 ' + d + ' cm' };
    return p;
  }

  // ---------- 6관 비교하기 ----------
  // 정답 「없어요」·「1개」·「2개」가 고르게 되도록 가중
  var COUNT_BANK = [
    ['cyl', 'base', '2개', 6], ['cone', 'base', '1개', 3], ['cone', 'vertex', '1개', 3],
    ['sph', 'base', '없어요', 2], ['cyl', 'vertex', '없어요', 2], ['sph', 'vertex', '없어요', 2]
  ];
  var COUNT_HINT = {
    cyl: { base: '원기둥은 밑면이 2개예요', vertex: '원기둥은 꼭짓점이 없어요' },
    cone: { base: '원뿔은 밑면이 1개예요', vertex: '원뿔은 꼭짓점이 1개예요' },
    sph: { base: '구는 밑면이 없어요', vertex: '구는 꼭짓점이 없어요' }
  };
  function weighted(bank, r) {
    var total = bank.reduce(function (s, b) { return s + b[b.length - 1]; }, 0), x = pickRng(r)() * total, i;
    for (i = 0; i < bank.length; i++) { x -= bank[i][bank[i].length - 1]; if (x < 0) return bank[i]; }
    return bank[bank.length - 1];
  }
  function makeCmpCount(r) {
    var b = weighted(COUNT_BANK, r), s = SHAPE_KO[b[0]], what = b[1] === 'base' ? '밑면' : '꼭짓점', ans = b[2], p;
    p = word('cmp-count', josa(s, '은') + ' ' + what + '이 몇 개일까요?', ans,
      ans === '없어요' ? josa(s, '은') + ' ' + what + '이 없어요.' : josa(s, '은') + ' ' + what + '이 ' + ans + '예요.', b[0] + b[1], COUNT_HINT[b[0]][b[1]]);
    p.fixed = ['없어요', '1개', '2개'];
    return p;
  }
  var VIEW_BANK = [
    ['cyl', '앞', '직사각형', 2], ['cyl', '옆', '직사각형', 1], ['cone', '앞', '삼각형', 2], ['cone', '옆', '삼각형', 1],
    ['sph', '앞', '원', 1], ['cyl', '위', '원', 1], ['cone', '위', '원', 1], ['sph', '위', '원', 1]
  ];
  var VIEW_HINT = {
    '직사각형': '원기둥을 앞·옆에서 보면 직사각형', '삼각형': '원뿔을 앞·옆에서 보면 삼각형이에요',
    '원': '위에서 보면 밑면 모양 원이에요', sph: '구는 어디서 봐도 원이에요'
  };
  function makeCmpView(r) {
    var b = weighted(VIEW_BANK, r), s = SHAPE_KO[b[0]], ans = b[2], p;
    p = word('cmp-view', josa(s, '을') + ' ' + b[1] + '에서 본 모양은?', ans,
      josa(s, '을') + ' ' + b[1] + '에서 보면 ' + wordEnd(ans), b[0] + b[1], b[0] === 'sph' ? VIEW_HINT.sph : VIEW_HINT[ans]);
    p.fixed = ['원', '직사각형', '삼각형'];
    return p;
  }
  // [글, 정답, 헷갈리는 짝] — 셋째는 남은 입체 중 하나
  var VS_BANK = [
    ['옆면이 굽은 면이고 밑면이 2개인', '원기둥', '각기둥'],
    ['밑면이 원이고 2개인', '원기둥', '원뿔'],
    ['밑면이 다각형이고 2개인', '각기둥', '원기둥'],
    ['옆면이 모두 직사각형인', '각기둥', '원기둥'],
    ['꼭짓점이 1개이고 밑면이 원인', '원뿔', '각뿔'],
    ['옆면이 모두 삼각형인', '각뿔', '원뿔'],
    ['모서리가 없고 밑면이 1개인', '원뿔', '원기둥'],
    ['모서리가 있고 밑면이 1개인', '각뿔', '각기둥'],
    ['밑면이 없는', '구', '원뿔'],
    ['어느 쪽에서 봐도 원인', '구', '원기둥']
  ];
  var VS_HINT = {
    '원기둥': '원기둥은 밑면이 원, 2개예요', '각기둥': '각기둥은 밑면이 다각형, 2개예요',
    '원뿔': '원뿔은 밑면이 원, 1개예요', '각뿔': '각뿔은 밑면이 다각형, 1개예요', '구': '구는 밑면이 없어요'
  };
  var SOLIDS = ['원기둥', '원뿔', '구', '각기둥', '각뿔'];
  function makeVsPrism(r) {
    var b = pickOne(VS_BANK, r), p;
    p = word('vs-prism', b[0] + ' 입체도형은?', b[1], b[0] + ' 입체도형은 ' + wordEnd(b[1]), b[0], VS_HINT[b[1]]);
    p.pair = b[2];
    p.thirds = SOLIDS.filter(function (s) { return s !== b[1] && s !== b[2]; });
    return p;
  }

  var MAKERS = {
    'cyl-part': function (r) { return makePart('cyl-part', 'cyl', r); }, 'cyl-len': makeCylLen,
    'net-side': makeNetSide, 'net-from-w': makeNetFromW, 'net-peri': makeNetPeri,
    'cone-part': function (r) { return makePart('cone-part', 'cone', r); }, 'cone-len': makeConeLen,
    'sph-part': function (r) { return makePart('sph-part', 'sph', r); }, 'sph-len': makeSphLen, 'turn-which': makeTurnWhich,
    'turn-cyl': makeTurnCyl, 'turn-cone': makeTurnCone, 'turn-sph': makeTurnSph,
    'cmp-count': makeCmpCount, 'cmp-view': makeCmpView, 'vs-prism': makeVsPrism
  };

  function cleanCands(p) {
    var seen = {}, out = [];
    seen[p.answerText] = true;
    p.cands.forEach(function (c) {
      if (seen[c.text]) return;
      if (!(c.value > 0) || c.value !== Math.floor(c.value) || c.value === p.answerValue) return;
      seen[c.text] = true;
      out.push(c);
    });
    p.cands = out;
    return p;
  }
  // opts.plain: 7관 — 그림 대신 fact 글
  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), plain = !!(opts && opts.plain), t, p;
    if (!MAKERS[kind]) throw new Error('unknown kind ' + kind);
    for (t = 0; t < MAX_TRIES; t++) {
      p = MAKERS[kind](r, plain);
      if (p) {
        if (plain) { delete p.draw; p.plain = true; }
        return p.mode === 'num' ? cleanCands(p) : p;
      }
    }
    throw new Error('cannot make ' + kind);
  }

  // ---------- 보기 ----------
  var SLOTS = ['small', 'middle', 'big'];
  // 정답 자리를 먼저 고르고 자연 오답으로 채움 → 모자라면 메움(± step) — CAreaCore와 같은 방식
  function pickNum(p, r) {
    var ans = p.answerValue, step = p.step || 100, small = [], big = [], i, order, want, got;
    p.cands.forEach(function (c) { (c.value < ans ? small : big).push(c); });
    small = shuffle(small, r); big = shuffle(big, r);
    function slips(dir) {
      var out = [], k, v;
      for (k = 1; k <= 3; k++) {
        v = ans + dir * k * step;
        if (v > 0 && !p.cands.some(function (c) { return c.value === v; })) out.push({ value: v, text: fmtC(v), mistake: 'count-slip' });
      }
      return out;
    }
    function tryTake(slot, maxFill) {
      var nS = SLOTS.indexOf(slot), nB = 2 - nS, s = small.slice(0, nS), b = big.slice(0, nB), out;
      if (maxFill) { s = s.concat(slips(-1)).slice(0, nS); b = b.concat(slips(1)).slice(0, nB); }
      out = s.concat(b);
      if (out.length !== 2 || out.filter(function (c) { return c.mistake === 'count-slip'; }).length > maxFill) return null;
      return out;
    }
    want = pickOne(SLOTS, r);
    order = shuffle(SLOTS.filter(function (s) { return s !== want; }), r);
    if ((got = tryTake(want, 0)) || (got = tryTake(want, 1))) return got;
    for (i = 0; i < order.length; i++) if ((got = tryTake(order[i], 0))) return got;
    for (i = 0; i < order.length; i++) if ((got = tryTake(order[i], 2))) return got;
    return slips(1).slice(0, 2);
  }
  function pickWord(p, r) {
    if (p.fixed) return p.fixed.filter(function (w) { return w !== p.answerText; }).map(function (w) { return { text: w, mistake: 'other' }; });
    return [{ text: p.pair, mistake: 'pair' }, { text: pickOne(p.thirds, r), mistake: 'other' }];
  }
  function wrongChoices(p, rng) {
    var r = pickRng(rng), list = p.mode === 'word' ? pickWord(p, r) : pickNum(p, r);
    return list.map(function (c) { return { text: c.text, mistake: c.mistake }; });
  }

  function hintFor(mistake, p) {
    if (p && p.mode === 'word' && p.hint) return p.hint;
    if (p && mistake === 'count-slip') {
      if (/^net-/.test(p.kind)) return p.kind === 'net-peri' ? '(가로 + 세로) × 2예요' : '지름 × 원주율을 다시 해 봐요';
      if (/r$/.test(p.form || '') || p.form === 'd') return '× 2, ÷ 2를 다시 봐요';
    }
    return HINTS[mistake] || HINTS['count-slip'];
  }

  // ---------- 판 ----------
  function makeUnique(kind, seen, r, opts) {
    var t, p;
    for (t = 0; t < 40; t++) {
      p = makeProblem(kind, r, opts);
      if (!seen[p.key]) { seen[p.key] = true; return p; }
    }
    return p;
  }
  function makeRound(lab, rng) {
    var r = pickRng(rng), seen = {}, kinds, picks, rest, i, t, ok;
    if (lab >= 1 && lab <= 6) return LAB_KINDS[lab].map(function (k) { return makeUnique(k, seen, r); });
    picks = [];
    for (i = 1; i <= 6; i++) picks.push(pickOne(PRACTICE_KINDS[i], r));
    rest = shuffle([].concat.apply([], [1, 2, 3, 4, 5, 6].map(function (l) { return PRACTICE_KINDS[l]; })).filter(function (k) { return picks.indexOf(k) < 0; }), r);
    picks = picks.concat(rest.slice(0, 4));
    for (t = 0; t < 400; t++) {
      kinds = shuffle(picks, r); ok = true;
      for (i = 1; i < kinds.length; i++) if (KIND_LAB[kinds[i]] === KIND_LAB[kinds[i - 1]]) { ok = false; break; }
      if (ok) break;
    }
    return kinds.map(function (k) { return makeUnique(k, seen, r, { plain: true }); });
  }

  global.CylCore = {
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, KIND_LAB: KIND_LAB, HINTS: HINTS, TRIPLES: TRIPLES,
    randInt: randInt, josa: josa, fmtC: fmtC,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CylCore;
})(typeof window !== 'undefined' ? window : globalThis);
