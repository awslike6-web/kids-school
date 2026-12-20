// 초등 3학년 2학기 '4. 분수' 순수 계산 (FracGroupCore, docs/math_3-2_fraction_spec.md)
(function (global) {
  'use strict';

  var FC = global.FractionCore;
  if (!FC) throw new Error('FractionCore가 먼저 로드되어야 합니다');

  var MAX_TRIES = 200;
  var LAB_KINDS = {
    1: ['group-make', 'group-frac'],
    2: ['amount-paint', 'amount-of', 'length-of'],
    3: ['build-frac', 'bar-name', 'to-whole'],
    4: ['mixed-name', 'kind-pick', 'build-mixed'],
    5: ['conv-improper', 'conv-mixed', 'to-improper', 'to-mixed'],
    6: ['cmp-improper', 'cmp-mixed', 'cmp-cross']
  };
  var KIND_ORDER = (function () {
    var out = [], lab, list, i;
    for (lab = 1; lab <= 6; lab++) {
      list = LAB_KINDS[lab];
      for (i = 0; i < list.length; i++) out.push(list[i]);
    }
    return out;
  })();

  // 1관 짝 후보 표: [전체 T, 색칠 S, [한 묶음 개수 per…]] — 묶음 수 3 이상(2묶음은 진분수 오답이 모자람)
  var GROUP_PAIRS = [
    [12, 6, [2, 3]],
    [12, 4, [2, 4]],
    [12, 8, [2, 4]],
    [18, 6, [3, 6]],
    [18, 12, [3, 6]],
    [24, 12, [4, 6]]
  ];

  var HINTS = {
    'groups-over-items': '분모는 전체 묶음 수예요',
    'rest-groups': '색칠한 묶음을 세요',
    'unit-only': '분자만큼 묶음을 모아요',
    'swap-nd': '분모만큼 똑같이 나눠요',
    'rest-amount': '색칠한 쪽을 세요',
    'count-slip': '하나씩 다시 세어 봐요',
    'all-pieces': '막대 하나가 1이에요',
    'rest-part': '색칠한 조각을 세요',
    'den-only': '1이 몇 개인지 세요',
    'numer-only': '1이 몇 개인지 세요',
    'whole-slip': '꽉 찬 막대를 다시 세요',
    'w-plus-n': '자연수를 조각으로 바꿔요',
    'forget-part': '남은 조각도 더해요',
    'extra-whole': '자연수를 다시 봐요',
    'add-denoms': '분모는 그대로예요',
    'swap': '자연수와 분자 자리를 봐요',
    'whole-as-num': '1은 조각 몇 개인지 봐요',
    'rem-instead': '1이 몇 개인지 세요',
    'one-less': '1을 모두 빼요',
    'cmp-improper': '분자를 비교해요',
    'cmp-mixed': '자연수부터 비교해요',
    'cmp-cross': '같은 꼴로 바꿔 비교해요',
    'kind-proper': '분자와 분모를 비교해요',
    'kind-improper': '분자와 분모를 비교해요',
    'kind-improper-eq': '분자와 분모가 같아도 가분수',
    'kind-mixed': '자연수와 진분수가 함께 있어요',
    'group': '묶음 수를 다시 봐요',
    'under': '조금 더 색칠해요',
    'over': '조금 덜 색칠해요'
  };

  var ICONS = [
    { icon: '🍪', name: '쿠키' },
    { icon: '🍬', name: '사탕' },
    { icon: '🍓', name: '딸기' },
    { icon: '🍊', name: '귤' }
  ];
  var BAR_DENS = [3, 4, 5, 6, 8];

  var fallbackState = 246813579;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = pickRng(rng)();
    if (r < 0) r = 0;
    if (r >= 1) r = 0.999999999999;
    return lo + Math.floor(r * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var UNIT_BATCHIM = { cm: false, '개': false, '묶음': true, '칸': true };
  var JOSA = { eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'], eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], ira: ['이라', '라'] };

  function hasBatchim(word) {
    var s = String(word).trim(), parts = s.split(/\s+/), last = parts[parts.length - 1], ch, code;
    if (Object.prototype.hasOwnProperty.call(UNIT_BATCHIM, last)) return UNIT_BATCHIM[last];
    ch = s.charAt(s.length - 1);
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return code >= 0x3131 && code <= 0x314e;
  }
  function josa(word, type) {
    var pair = JOSA[type] || JOSA.eul, s = String(word), b = hasBatchim(s);
    if (type === 'ro' && /[178]$/.test(s.trim())) b = false;
    return s + (b ? pair[0] : pair[1]);
  }
  function josaFrac(text, type) {
    var s = String(text), m = /(\d+)\/\d+\s*$/.exec(s), spoken = m ? m[1] : s;
    return s + josa(spoken, type).slice(String(spoken).length);
  }
  function josaNum(n, type) {
    var t = type === 'iga' ? 'i' : (type === 'eunneun' ? 'eun' : type);
    return josa(String(Math.abs(n | 0)), t);
  }

  var NATIVE_ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  var NATIVE_TENS = ['', '열', '스물', '서른', '마흔'];
  function nativeCount(n) {
    if (n === 20) return '스무';
    return NATIVE_TENS[Math.floor(n / 10)] + NATIVE_ONES[n % 10];
  }
  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0F]/g, '');
    s = s.replace(/(\d+(?:[와과]\s*\d+\/\d+|\/\d+)?)\s*=\s*/g, function (_, lhs) {
      return josaFrac(lhs, 'eun') + ' ';
    });
    s = s.replace(/=/g, '').replace(/cm/gi, '센티미터');
    s = s.replace(/(^|[^0-9/])([1-9]|[1-4][0-9])(개|묶음|칸)/g, function (_, pre, num, unit) {
      return pre + nativeCount(Number(num)) + ' ' + unit;
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function token(f) { return FC.token(f); }
  function valueOf(f) { return (f.w || 0) * f.d + (f.n || 0); }
  function parseText(text) {
    var s = String(text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, ''), m;
    m = /^(\d+)[와과]\s+(\d+)\/(\d+)$/.exec(s);
    if (m && Number(m[3]) > 0) return { num: Number(m[1]) * Number(m[3]) + Number(m[2]), den: Number(m[3]) };
    m = /^(\d+)\/(\d+)$/.exec(s);
    if (m && Number(m[2]) > 0) return { num: Number(m[1]), den: Number(m[2]) };
    m = /^(\d+)(?:cm)?$/i.exec(s);
    if (m) return { num: Number(m[1]), den: 1 };
    return null;
  }
  function toRat(x) {
    if (typeof x === 'string') return parseText(x);
    if (x && typeof x === 'object') {
      if (typeof x.num === 'number' && typeof x.den === 'number' && x.den > 0) return x;
      if (typeof x.d === 'number' && x.d > 0) return { num: valueOf(x), den: x.d };
    }
    return null;
  }
  function compareValue(a, b) {
    var ra = toRat(a), rb = toRat(b);
    if (!ra || !rb) return null;
    return ra.num * rb.den - rb.num * ra.den;
  }
  function sameValue(a, b) {
    if (a === b) return true;
    var ra = toRat(a), rb = toRat(b);
    return Boolean(ra && rb && ra.num * rb.den === rb.num * ra.den);
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function makeGroupMake(rng) {
    var totals = [12, 18, 24], T = pickOne(totals, rng), valid = [], g, per, k, item;
    for (g = 3; g <= 6; g++) {
      if (T % g === 0 && T / g >= 2 && T / g <= 6) valid.push(g);
    }
    g = pickOne(valid, rng);
    per = T / g;
    k = randInt(1, g - 1, rng);
    item = pickOne(ICONS, rng);
    return finishProblem({
      kind: 'group-make', mode: 'group', total: T, groups: g, per: per, k: k,
      fact: item.name + ' ' + T + '개를 똑같이 ' + g + '묶음으로',
      question: '몇 개씩 묶을까요?',
      answerText: per + '개씩',
      picture: { type: 'objects', total: T, per: per, shaded: k * per, icon: item.icon },
      after: {
        question: '색칠한 ' + (k * per) + '개는 ' + T + '의 몇 분의 몇?',
        answerText: k + '/' + g
      },
      explain: josaNum(T, 'eul') + ' ' + per + '개씩 묶으면 ' + g + '묶음, 색칠한 ' + k + '묶음이라 ' + josaFrac(k + '/' + g, 'ieyo') + '.'
    });
  }

  function buildGroupFrac(T, S, per, item) {
    var g = T / per, k = S / per, ans = k + '/' + g;
    return finishProblem({
      kind: 'group-frac', mode: 'pick', total: T, groups: g, per: per, k: k,
      fact: item.name + ' ' + T + '개를 ' + per + '개씩 묶었어요',
      question: '색칠한 ' + S + '개는 ' + T + '의 몇 분의 몇?',
      answerText: ans,
      picture: { type: 'objects', total: T, per: per, shaded: S, icon: item.icon },
      explain: josaNum(T, 'eul') + ' ' + per + '개씩 묶으면 ' + g + '묶음, 색칠한 ' + k + '묶음이라 ' + josaFrac(ans, 'ieyo') + '.'
    });
  }
  function makeGroupFrac(rng) {
    var pair = pickOne(GROUP_PAIRS, rng), per = pickOne(pair[2], rng);
    return buildGroupFrac(pair[0], pair[1], per, pickOne(ICONS, rng));
  }

  function makeAmountPaint(rng) {
    var d = randInt(3, 6, rng), u = randInt(2, Math.min(6, Math.floor(24 / d)), rng), T = d * u, n = randInt(2, d - 1, rng);
    var frac = n + '/' + d, ans = String(n * u);
    return finishProblem({
      kind: 'amount-paint', mode: 'paint', total: T, per: u, d: d, n: n, u: u, target: n,
      fact: '사탕 ' + T + '개를 ' + d + '묶음으로 나눴어요',
      question: T + '의 ' + frac + '만큼 색칠해요',
      answerText: ans,
      picture: { type: 'objects', total: T, per: u, shaded: n * u, icon: '🍬' },
      after: { question: T + '의 ' + josaFrac(frac, 'eun') + ' 얼마일까요?', answerText: ans },
      explain: josaNum(T, 'eul') + ' ' + d + '묶음으로 나눈 한 묶음은 ' + u + ', ' + n + '묶음이라 ' + josaNum(n * u, 'ieyo') + '.'
    });
  }
  function makeAmountOf(rng) {
    var d = randInt(2, 9, rng), u = randInt(2, Math.min(6, Math.floor(48 / d)), rng), T = d * u;
    var n = (d === 2 || randInt(0, 3, rng) === 0) ? 1 : randInt(2, d - 1, rng);
    var frac = n + '/' + d, ans = n * u;
    return finishProblem({
      kind: 'amount-of', mode: 'pick', total: T, d: d, n: n, u: u,
      fact: '',
      question: T + '의 ' + josaFrac(frac, 'eun') + ' 얼마일까요?',
      answerText: String(ans),
      explain: n === 1
        ? josaNum(T, 'eul') + ' 똑같이 ' + josaNum(d, 'ro') + ' 나눈 1묶음이라 ' + josaNum(u, 'ieyo') + '.'
        : josaNum(T, 'eul') + ' ' + josaNum(d, 'ro') + ' 나눈 하나는 ' + u + ', ' + n + '개라 ' + josaNum(ans, 'ieyo') + '.'
    });
  }
  function makeLengthOf(rng) {
    var d = randInt(3, 6, rng), u = randInt(2, Math.min(6, Math.floor(24 / d)), rng), T = d * u, n = randInt(2, d - 1, rng);
    var ans = (n * u) + 'cm';
    return finishProblem({
      kind: 'length-of', mode: 'pick', total: T, d: d, n: n, u: u,
      fact: '띠 ' + T + 'cm를 ' + d + '칸으로 똑같이',
      question: T + 'cm의 ' + josaFrac(n + '/' + d, 'eun') + ' 몇 cm일까요?',
      answerText: ans,
      picture: { type: 'length', total: T, d: d, n: n },
      explain: '1칸이 ' + u + 'cm이고 ' + n + '칸이라 ' + ans + '예요.'
    });
  }

  function makeBuildFrac(rng) {
    var d = randInt(2, 6, rng), bucket = randInt(0, 5, rng), n;
    if (bucket < 2) n = randInt(1, d - 1, rng);
    else if (bucket < 5) n = randInt(d + 1, 2 * d - 1, rng);
    else n = d;
    var ans = n + '/' + d;
    return finishProblem({
      kind: 'build-frac', mode: 'build', d: d, n: n, count: 2, target: n,
      fact: '', question: ans + '만큼 색칠해요', answerText: ans,
      picture: { type: 'bars', d: d, n: n, count: 2, solid: false },
      explain: '1칸이 1/' + d + '이고 ' + n + '칸이라 ' + josaFrac(ans, 'ieyo') + '.'
    });
  }
  function makeBarName(rng) {
    var d = randInt(2, 6, rng), n = randInt(1, 3 * d - 1, rng), count;
    if (n % d === 0) return null;
    count = Math.max(1, Math.ceil(n / d));
    var ans = n + '/' + d;
    return finishProblem({
      kind: 'bar-name', mode: 'pick', d: d, n: n, count: count,
      fact: '', question: '색칠한 부분을 분수로 나타내면?', answerText: ans,
      picture: { type: 'bars', d: d, n: n, count: count, solid: false },
      explain: '1칸이 1/' + d + '이고 ' + n + '칸이라 ' + josaFrac(ans, 'ieyo') + '.'
    });
  }
  function makeToWhole(rng) {
    var d = randInt(2, 9, rng), k = randInt(0, 5, rng) === 0 ? 1 : randInt(2, 4, rng), n = k * d;
    return finishProblem({
      kind: 'to-whole', mode: 'pick', d: d, n: n, k: k,
      fact: '', question: josaFrac(n + '/' + d, 'eun') + ' 자연수 몇일까요?', answerText: String(k),
      explain: '1/' + d + '이 ' + d + '개면 1, ' + n + '개라 ' + josaNum(k, 'ieyo') + '.'
    });
  }

  function makeMixedName(rng) {
    var d = pickOne(BAR_DENS, rng), w = randInt(1, 2, rng), p = randInt(1, d - 1, rng);
    var ans = token({ w: w, n: p, d: d });
    return finishProblem({
      kind: 'mixed-name', mode: 'pick', d: d, w: w, p: p,
      fact: '', question: '색칠한 부분을 대분수로 나타내면?', answerText: ans,
      picture: { type: 'bars', d: d, n: w * d + p, count: w + 1, solid: false },
      explain: '꽉 찬 막대 ' + w + '개와 ' + josaFrac(p + '/' + d, 'ira') + ' ' + josaFrac(ans, 'ieyo') + '.'
    });
  }
  function makeKindPick(rng) {
    var ask = pickOne(['proper', 'improper', 'mixed'], rng);
    var d = randInt(3, 9, rng), p1 = randInt(1, d - 1, rng), w = randInt(1, 3, rng), p2 = randInt(1, d - 1, rng);
    var isEqual = randInt(0, 2, rng) === 0;
    var nImp = isEqual ? d : randInt(d + 1, 3 * d - 1, rng);
    if (nImp === w * d + p2) return null;
    var map = {
      proper: token({ w: 0, n: p1, d: d }),
      improper: token({ w: 0, n: nImp, d: d }),
      mixed: token({ w: w, n: p2, d: d })
    };
    var qMap = { proper: '진분수는 어느 것일까요?', improper: '가분수는 어느 것일까요?', mixed: '대분수는 어느 것일까요?' };
    var ans = map[ask];
    var ex = ask === 'proper'
      ? '분자가 분모보다 작아 ' + josaFrac(ans, 'ieyo') + '.'
      : (ask === 'mixed'
        ? '자연수와 진분수라 ' + josaFrac(ans, 'ieyo') + '.'
        : (isEqual ? '분자와 분모가 같아 ' : '분자가 분모보다 커서 ') + josaFrac(ans, 'ieyo') + '.');
    return finishProblem({
      kind: 'kind-pick', mode: 'pick', ask: ask, isEqual: isEqual,
      otherChoices: [
        ask !== 'proper' ? map.proper : map.improper,
        ask !== 'mixed' ? map.mixed : map.improper
      ],
      fact: '', question: qMap[ask], answerText: ans, explain: ex
    });
  }
  function makeBuildMixed(rng) {
    var d = randInt(3, 6, rng), w = randInt(1, 2, rng), p = randInt(1, d - 1, rng), ans = token({ w: w, n: p, d: d });
    return finishProblem({
      kind: 'build-mixed', mode: 'build', d: d, w: w, p: p, count: 3, target: w * d + p,
      fact: '', question: ans + '만큼 색칠해요', answerText: ans,
      picture: { type: 'bars', d: d, n: w * d + p, count: 3, solid: false },
      explain: '꽉 찬 막대 ' + w + '개와 ' + p + '칸이라 ' + josaFrac(ans, 'ieyo') + '.'
    });
  }

  function makeConvImproper(rng) {
    var d = pickOne(BAR_DENS, rng), w = randInt(1, 2, rng), p = randInt(1, d - 1, rng);
    var mixed = token({ w: w, n: p, d: d }), imp = (w * d + p) + '/' + d, wdStr = (w * d) + '/' + d;
    return finishProblem({
      kind: 'conv-improper', mode: 'convert', d: d, w: w, p: p,
      fact: '', question: josaFrac(mixed, 'eul') + ' 가분수로 나타내면?', answerText: imp,
      guide: mixed + ' = ' + imp,
      picture: { type: 'bars', d: d, n: w * d + p, count: w + 1, solid: true },
      steps: [
        { question: josaNum(w, 'eun') + ' ' + d + '분의 몇일까요?', answerText: wdStr },
        { question: josaFrac(wdStr, 'gwa') + ' ' + josaFrac(p + '/' + d, 'eul') + ' 합치면?', answerText: imp }
      ],
      explain: josaNum(w, 'eun') + ' ' + wdStr + ', 합쳐서 ' + josaFrac(imp, 'ieyo') + '.'
    });
  }
  function makeConvMixed(rng) {
    var d = pickOne(BAR_DENS, rng), w = randInt(1, 2, rng), p = randInt(1, d - 1, rng);
    var m = w * d + p, imp = m + '/' + d, mixed = token({ w: w, n: p, d: d });
    return finishProblem({
      kind: 'conv-mixed', mode: 'convert', d: d, w: w, p: p, m: m,
      fact: '', question: josaFrac(imp, 'eul') + ' 대분수로 나타내면?', answerText: mixed,
      guide: imp + ' = ' + mixed,
      picture: { type: 'bars', d: d, n: m, count: w + 1, solid: false },
      steps: [
        { question: imp + ' 안에 1이 몇 개 있을까요?', answerText: String(w) },
        { question: '남은 부분은 어떤 분수일까요?', answerText: p + '/' + d }
      ],
      explain: josaFrac(d + '/' + d, 'i') + ' ' + w + '개와 ' + josaFrac(p + '/' + d, 'ira') + ' ' + josaFrac(mixed, 'ieyo') + '.'
    });
  }
  function makeToImproper(rng) {
    var d = randInt(3, 9, rng), w = randInt(1, 3, rng), p = randInt(1, d - 1, rng);
    var f = { w: w, n: p, d: d }, mixed = token(f), imp = token(FC.toImproper(f));
    return finishProblem({
      kind: 'to-improper', mode: 'pick', d: d, w: w, p: p,
      fact: '', question: josaFrac(mixed, 'eul') + ' 가분수로 나타내면?', answerText: imp,
      explain: josaNum(w, 'eun') + ' ' + (w * d) + '/' + d + ', 합쳐서 ' + josaFrac(imp, 'ieyo') + '.'
    });
  }
  function makeToMixed(rng) {
    var d = randInt(3, 9, rng), w = randInt(1, 3, rng), p = randInt(1, d - 1, rng), m = w * d + p;
    var imp = m + '/' + d, mixed = token(FC.toMixed({ w: 0, n: m, d: d }));
    return finishProblem({
      kind: 'to-mixed', mode: 'pick', d: d, w: w, p: p, m: m,
      fact: '', question: josaFrac(imp, 'eul') + ' 대분수로 나타내면?', answerText: mixed,
      explain: josaFrac(d + '/' + d, 'i') + ' ' + w + '개와 ' + josaFrac(p + '/' + d, 'ira') + ' ' + josaFrac(mixed, 'ieyo') + '.'
    });
  }

  function makeCmpImproper(rng) {
    var d = randInt(3, 6, rng), nums = [], n, ask = randInt(0, 1, rng) === 0 ? 'big' : 'small', i, ans;
    while (nums.length < 3) {
      n = randInt(d, 3 * d - 1, rng);
      if (nums.indexOf(n) === -1) nums.push(n);
    }
    ans = ask === 'big' ? Math.max.apply(null, nums) : Math.min.apply(null, nums);
    var ansText = ans + '/' + d, marks = [], others = [];
    for (i = 0; i < 3; i++) {
      marks.push({ at: nums[i], text: nums[i] + '/' + d });
      if (nums[i] !== ans) others.push(nums[i] + '/' + d);
    }
    return finishProblem({
      kind: 'cmp-improper', mode: 'pick', d: d, ask: ask, otherChoices: others,
      fact: '', question: ask === 'big' ? '가장 큰 분수는?' : '가장 작은 분수는?',
      answerText: ansText,
      line: { d: d, max: 3, marks: marks },
      explain: '분모가 ' + josaNum(d, 'ro') + ' 같아 분자가 ' + (ask === 'big' ? '가장 큰 ' : '가장 작은 ') + josaFrac(ansText, 'ieyo') + '.'
    });
  }
  function makeCmpMixed(rng) {
    var d = randInt(4, 6, rng), pMax = randInt(3, d - 1, rng), p1 = randInt(1, pMax - 1, rng), p2 = randInt(1, pMax - 1, rng);
    if (p1 === p2) return null;
    var ask = randInt(0, 1, rng) === 0 ? 'big' : 'small';
    var list = [{ w: 1, n: pMax, d: d }, { w: 2, n: p1, d: d }, { w: 2, n: p2, d: d }];
    var sorted = list.slice().sort(function (a, b) { return valueOf(a) - valueOf(b); });
    var ansObj = ask === 'big' ? sorted[2] : sorted[0], ansText = token(ansObj);
    var marks = [], others = [], i, t;
    for (i = 0; i < list.length; i++) {
      t = token(list[i]);
      marks.push({ at: valueOf(list[i]), text: t });
      if (t !== ansText) others.push(t);
    }
    return finishProblem({
      kind: 'cmp-mixed', mode: 'pick', d: d, ask: ask, otherChoices: others,
      fact: '', question: ask === 'big' ? '가장 큰 분수는?' : '가장 작은 분수는?',
      answerText: ansText,
      line: { d: d, max: 3, marks: marks },
      explain: '자연수부터 비교하면 ' + (ask === 'big' ? '가장 큰 ' : '가장 작은 ') + josaFrac(ansText, 'ieyo') + '.'
    });
  }
  function makeCmpCross(rng) {
    var d = randInt(3, 6, rng), w = randInt(1, 2, rng), p = randInt(1, d - 1, rng);
    var mixedVal = w * d + p, bucket = randInt(0, 7, rng), impN;
    if (bucket < 3) impN = randInt(d, mixedVal - 1, rng);
    else if (bucket < 6) impN = randInt(mixedVal + 1, 3 * d - 1, rng);
    else impN = mixedVal;
    var mixedStr = token({ w: w, n: p, d: d }), impStr = impN + '/' + d;
    var ans = mixedVal === impN ? '크기가 같아요' : (mixedVal > impN ? mixedStr : impStr);
    var all = [mixedStr, impStr, '크기가 같아요'], others = [], i;
    for (i = 0; i < all.length; i++) if (all[i] !== ans) others.push(all[i]);
    var marks = mixedVal === impN
      ? [{ at: mixedVal, text: mixedStr }]
      : [{ at: mixedVal, text: mixedStr }, { at: impN, text: impStr }];
    return finishProblem({
      kind: 'cmp-cross', mode: 'pick', d: d, column: true, otherChoices: others,
      fact: '', question: josaFrac(mixedStr, 'gwa') + ' ' + impStr + ' 중 더 큰 것은?',
      answerText: ans,
      line: { d: d, max: 3, marks: marks },
      explain: mixedVal === impN
        ? josaFrac(mixedStr, 'eun') + ' ' + josaFrac(impStr, 'ira') + ' ' + josa('크기가 같은 수', 'ieyo') + '.'
        : josaFrac(mixedStr, 'eun') + ' ' + mixedVal + '/' + d + ', 더 큰 것은 ' + josaFrac(ans, 'ieyo') + '.'
    });
  }

  var MAKERS = {
    'group-make': makeGroupMake, 'group-frac': makeGroupFrac,
    'amount-paint': makeAmountPaint, 'amount-of': makeAmountOf, 'length-of': makeLengthOf,
    'build-frac': makeBuildFrac, 'bar-name': makeBarName, 'to-whole': makeToWhole,
    'mixed-name': makeMixedName, 'kind-pick': makeKindPick, 'build-mixed': makeBuildMixed,
    'conv-improper': makeConvImproper, 'conv-mixed': makeConvMixed,
    'to-improper': makeToImproper, 'to-mixed': makeToMixed,
    'cmp-improper': makeCmpImproper, 'cmp-mixed': makeCmpMixed, 'cmp-cross': makeCmpCross
  };

  function fixedFallback(kind) {
    if (kind === 'group-frac') return buildGroupFrac(12, 6, 3, ICONS[0]);
    if (kind === 'amount-of') {
      return finishProblem({
        kind: 'amount-of', mode: 'pick', total: 20, d: 4, n: 3, u: 5, fact: '',
        question: '20의 ' + josaFrac('3/4', 'eun') + ' 얼마일까요?', answerText: '15',
        explain: '20을 4로 나눈 하나는 5, 3개라 15예요.'
      });
    }
    if (kind === 'length-of') {
      return finishProblem({
        kind: 'length-of', mode: 'pick', total: 16, d: 4, n: 3, u: 4,
        fact: '띠 16cm를 4칸으로 똑같이', question: '16cm의 3/4은 몇 cm일까요?', answerText: '12cm',
        picture: { type: 'length', total: 16, d: 4, n: 3 },
        explain: '1칸이 4cm이고 3칸이라 12cm예요.'
      });
    }
    if (kind === 'bar-name') {
      return finishProblem({
        kind: 'bar-name', mode: 'pick', d: 4, n: 7, count: 2, fact: '',
        question: '색칠한 부분을 분수로 나타내면?', answerText: '7/4',
        picture: { type: 'bars', d: 4, n: 7, count: 2, solid: false },
        explain: '1칸이 1/4이고 7칸이라 7/4이에요.'
      });
    }
    if (kind === 'to-whole') {
      return finishProblem({
        kind: 'to-whole', mode: 'pick', d: 4, n: 8, k: 2, fact: '',
        question: '8/4은 자연수 몇일까요?', answerText: '2',
        explain: '1/4이 4개면 1, 8개라 2예요.'
      });
    }
    if (kind === 'mixed-name') {
      return finishProblem({
        kind: 'mixed-name', mode: 'pick', d: 4, w: 1, p: 3, fact: '',
        question: '색칠한 부분을 대분수로 나타내면?', answerText: '1과 3/4',
        picture: { type: 'bars', d: 4, n: 7, count: 2, solid: false },
        explain: '꽉 찬 막대 1개와 3/4이라 1과 3/4이에요.'
      });
    }
    if (kind === 'to-improper') {
      return finishProblem({
        kind: 'to-improper', mode: 'pick', d: 3, w: 2, p: 1, fact: '',
        question: '2와 1/3을 가분수로 나타내면?', answerText: '7/3',
        explain: '2는 6/3, 합쳐서 7/3이에요.'
      });
    }
    if (kind === 'to-mixed') {
      return finishProblem({
        kind: 'to-mixed', mode: 'pick', d: 4, w: 2, p: 3, m: 11, fact: '',
        question: '11/4을 대분수로 나타내면?', answerText: '2와 3/4',
        explain: '4/4가 2개와 3/4이라 2와 3/4이에요.'
      });
    }
    if (kind === 'cmp-cross') {
      return finishProblem({
        kind: 'cmp-cross', mode: 'pick', d: 5, column: true, otherChoices: ['1과 3/5', '크기가 같아요'],
        fact: '', question: '1과 3/5과 9/5 중 더 큰 것은?', answerText: '9/5',
        line: { d: 5, max: 3, marks: [{ at: 8, text: '1과 3/5' }, { at: 9, text: '9/5' }] },
        explain: '1과 3/5은 8/5, 더 큰 것은 9/5예요.'
      });
    }
    return MAKERS[kind] ? MAKERS[kind](fallbackRng) : makeGroupFrac(fallbackRng);
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), maker = MAKERS[kind], i, p;
    if (!maker) throw new Error('알 수 없는 문제 종류: ' + kind);
    for (i = 0; i < MAX_TRIES; i++) {
      p = maker(r);
      if (p) return p;
    }
    return fixedFallback(kind);
  }

  function validChoiceText(text, properOnly) {
    var r = parseText(text), m;
    if (!r) return text === '크기가 같아요';
    if (r.num < 1 || r.den < 1) return false;
    if (properOnly && r.num >= r.den) return false;
    m = /^(\d+)[와과]\s+(\d+)\/(\d+)$/.exec(String(text));
    if (m && (Number(m[1]) < 1 || Number(m[2]) < 1 || Number(m[2]) >= Number(m[3]))) return false;
    return true;
  }

  function makeCollector(ansText, properOnly) {
    var out = [];
    function push(text, mistake) {
      var i;
      if (out.length >= 2 || !text || !validChoiceText(text, properOnly)) return;
      if (sameValue(ansText, text)) return;
      for (i = 0; i < out.length; i++) if (sameValue(out[i].text, text)) return;
      out.push({ text: text, mistake: mistake });
    }
    function fillFrac(w, n, d) {
      var delta, up, dn;
      for (delta = 1; out.length < 2 && delta <= 12; delta++) {
        up = n + delta;
        if (w > 0 ? up < d : up >= 1) push(token({ w: w, n: up, d: d }), 'count-slip');
        dn = n - delta;
        if (dn >= 1) push(token({ w: w, n: dn, d: d }), 'count-slip');
      }
      if (w > 0) {
        for (delta = 1; out.length < 2 && delta <= 5; delta++) {
          push(token({ w: w + delta, n: n, d: d }), 'count-slip');
          if (w - delta >= 1) push(token({ w: w - delta, n: n, d: d }), 'count-slip');
        }
      }
    }
    function fillNum(ansNum, step, maxVal, suffix) {
      var s = step || 1, sf = suffix || '', i, cap = maxVal || 99;
      for (i = 1; out.length < 2 && i <= 12; i++) {
        if (ansNum + i * s <= cap) push((ansNum + i * s) + sf, 'count-slip');
        if (ansNum - i * s >= 1) push((ansNum - i * s) + sf, 'count-slip');
      }
      for (i = 1; out.length < 2 && i <= 24; i++) {
        if (ansNum + i <= cap) push((ansNum + i) + sf, 'count-slip');
        if (ansNum - i >= 1) push((ansNum - i) + sf, 'count-slip');
      }
    }
    return { out: out, push: push, fillFrac: fillFrac, fillNum: fillNum };
  }

  function groupWrongs(p, half) {
    var col = makeCollector(p.after ? p.after.answerText : p.answerText, true);
    var k = p.k, g = p.groups, T = p.total;
    col.push(k + '/' + T, 'groups-over-items');
    if (half && 2 * k !== g) col.push((g - k) + '/' + g, 'rest-groups');
    else col.push((k + 1 < g ? k + 1 : k - 1) + '/' + g, 'count-slip');
    col.fillFrac(0, k, g);
    return col.out;
  }

  // 수 보기 오답: 단위분수는 표 그대로. n ≥ 2는 반반 짝 — (가) 한 묶음만 + 색칠 안 한 쪽/하나 더(정답이 가운데·가장 큼)
  // (나) 하나 더 + 분자로 나누고 분모를 곱함 swap-nd(정답이 가장 작음) — 정답이 늘 가운데가 되지 않게
  function amountWrongs(p, r, suffix) {
    var sf = suffix || '', ansNum = p.n * p.u, col = makeCollector(ansNum + sf, false);
    var half = randInt(0, 1, r) === 0, pairB = randInt(0, 2, r) === 0;
    if (p.n >= 2 && pairB) {
      col.push(((p.n + 1 <= p.d ? p.n + 1 : p.n - 1) * p.u) + sf, 'count-slip');
      if (p.total % p.n === 0) col.push((p.total / p.n * p.d) + sf, 'swap-nd');
      col.fillNum(ansNum, p.u, p.total * 3, sf);
      return col.out;
    }
    if (p.n === 1) {
      col.push(p.d + sf, 'den-only');
      if (half) col.push((p.total - p.u) + sf, 'rest-amount');
      else col.push((2 * p.u) + sf, 'count-slip');
    } else {
      col.push(p.u + sf, 'unit-only');
      if (half && p.n !== p.d - 1) col.push(((p.d - p.n) * p.u) + sf, 'rest-amount');
      else col.push(((p.n + 1 <= p.d ? p.n + 1 : p.n - 1) * p.u) + sf, 'count-slip');
    }
    col.fillNum(ansNum, p.u, p.total, sf);
    return col.out;
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, k = p.kind, col, i, m;
    if (k === 'group-frac' || k === 'group-make') return groupWrongs(p, half);
    if (k === 'amount-of' || k === 'amount-paint') return amountWrongs(p, r, '');
    if (k === 'length-of') return amountWrongs(p, r, 'cm');

    col = makeCollector(p.answerText, false);
    if (k === 'bar-name' || k === 'build-frac') {
      if (p.count >= 2) col.push(p.n + '/' + (p.count * p.d), 'all-pieces');
      else col.push((p.d - p.n) + '/' + p.d, 'rest-part');
      col.push((half || p.n <= 1 ? p.n + 1 : p.n - 1) + '/' + p.d, 'count-slip');
      col.fillFrac(0, p.n, p.d);
    } else if (k === 'to-whole') {
      col.push(p.d !== p.k ? String(p.d) : String(p.n), p.d !== p.k ? 'den-only' : 'numer-only');
      col.push(String(half && p.k >= 2 ? p.k - 1 : p.k + 1), 'count-slip');
      col.fillNum(p.k, 1, 20, '');
    } else if (k === 'mixed-name' || k === 'build-mixed') {
      if (p.d - p.p !== p.p) col.push(token({ w: p.w, n: p.d - p.p, d: p.d }), 'rest-part');
      if (half) col.push(token({ w: p.w + 1, n: p.p, d: p.d }), 'whole-slip');
      else col.push(token({ w: p.w, n: p.p >= 2 ? p.p - 1 : p.p + 1, d: p.d }), 'count-slip');
      col.fillFrac(p.w, p.p, p.d);
    } else if (k === 'to-improper' || k === 'conv-improper') {
      col.push((p.w + p.p) + '/' + p.d, 'w-plus-n');
      if (half) col.push((p.w * p.d) + '/' + p.d, 'forget-part');
      else col.push(((p.w + 1) * p.d + p.p) + '/' + p.d, 'extra-whole');
      col.fillFrac(0, p.w * p.d + p.p, p.d);
    } else if (k === 'to-mixed' || k === 'conv-mixed') {
      if (p.w < p.d && p.p !== p.w) col.push(token({ w: p.p, n: p.w, d: p.d }), 'swap');
      else col.push(token({ w: p.w, n: p.p + 1 < p.d ? p.p + 1 : p.p - 1, d: p.d }), 'count-slip');
      col.push(token({ w: half && p.w >= 2 ? p.w - 1 : p.w + 1, n: p.p, d: p.d }), 'whole-slip');
      col.fillFrac(p.w, p.p, p.d);
    } else if (k === 'kind-pick') {
      m = p.ask === 'mixed' ? 'kind-mixed' : (p.ask === 'improper' ? (p.isEqual ? 'kind-improper-eq' : 'kind-improper') : 'kind-proper');
      for (i = 0; i < p.otherChoices.length; i++) col.push(p.otherChoices[i], m);
    } else if (k === 'cmp-improper' || k === 'cmp-mixed' || k === 'cmp-cross') {
      // 크기 비교 보기는 문제의 분수 그대로(「크기가 같아요」 문제는 두 분수가 같은 값이라 겹침 검사를 거치지 않음)
      return p.otherChoices.map(function (t) { return { text: t, mistake: k }; });
    }
    return col.out;
  }

  // 판 놀이 뒤 질문·바꾸기 단계의 오답 2개 [{ text, mistake }] (화면 힌트용), stepChoices는 [정답 글, 오답 글, 오답 글]
  function stepWrongs(p, i, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, ans, col, w = p.w, d = p.d, pr = p.p;
    if (p.kind === 'group-make') return groupWrongs(p, half);
    if (p.kind === 'amount-paint') return amountWrongs(p, r, '');
    ans = p.steps[i].answerText;
    col = makeCollector(ans, false);
    if (p.kind === 'conv-improper') {
      if (i === 0) {
        col.push(w + '/' + d, 'whole-as-num');
        col.push(((half && w >= 2 ? w - 1 : w + 1) * d) + '/' + d, 'whole-slip');
        col.fillFrac(0, w * d, d);
      } else {
        col.push((w * d + pr) + '/' + (2 * d), 'add-denoms');
        if (half) col.push((w + pr) + '/' + d, 'w-plus-n');
        else col.push((w * d + pr + 1) + '/' + d, 'count-slip');
        col.fillFrac(0, w * d + pr, d);
      }
    } else if (p.kind === 'conv-mixed') {
      if (i === 0) {
        col.push(String(pr), 'rem-instead');
        col.push(String(half && w >= 2 ? w - 1 : w + 1), 'count-slip');
        col.fillNum(w, 1, 10, '');
      } else {
        if (d - pr !== pr) col.push((d - pr) + '/' + d, 'rest-part');
        else col.push((pr + 1 < d ? pr + 1 : pr - 1) + '/' + d, 'count-slip');
        col.push((pr + d) + '/' + d, 'one-less');
        col.fillFrac(0, pr, d);
      }
    }
    return col.out;
  }
  function stepChoices(p, i, rng) {
    var wr = stepWrongs(p, i, rng);
    return [p.after ? p.after.answerText : p.steps[i].answerText, wr[0].text, wr[1].text];
  }

  function hintFor(mistake, p) {
    if (mistake === 'group' && p && p.groups) return p.groups + '묶음이 되게 묶어요';
    if (p && p.kind === 'kind-pick' && (!mistake || !HINTS[mistake])) {
      if (p.ask === 'mixed') return HINTS['kind-mixed'];
      if (p.ask === 'improper' && p.isEqual) return HINTS['kind-improper-eq'];
      return HINTS['kind-improper'];
    }
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function keyOf(p) { return (p.question || '') + '|' + (p.fact || ''); }
  function makeUnique(kind, seen, r) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r);
      k = keyOf(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r);
    seen[keyOf(p)] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, pair, pers, idx1, idx2, item, p1, p2, kinds, i;
    if (lab === 1) {
      out.push(makeUnique('group-make', seen, r));
      pair = pickOne(GROUP_PAIRS, r);
      pers = pair[2];
      idx1 = randInt(0, pers.length - 1, r);
      idx2 = (idx1 + randInt(1, pers.length - 1, r)) % pers.length;
      item = pickOne(ICONS, r);
      p1 = buildGroupFrac(pair[0], pair[1], pers[idx1], item);
      p2 = buildGroupFrac(pair[0], pair[1], pers[idx2], item);
      if (randInt(0, 1, r) === 0) { out.push(p1, p2); } else { out.push(p2, p1); }
      return out;
    }
    if (lab === 5) {
      out.push(makeUnique('conv-improper', seen, r));
      out.push(makeUnique('conv-mixed', seen, r));
      out.push(makeUnique(randInt(0, 1, r) === 0 ? 'to-improper' : 'to-mixed', seen, r));
      return out;
    }
    kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  function makeBingoCall(rng) {
    var d = randInt(3, 9, rng), w = randInt(1, 3, rng), p = randInt(1, d - 1, rng);
    var f = { w: w, n: p, d: d }, imp = FC.toImproper(f), call, ans;
    if (randInt(0, 1, rng) === 0) {
      call = josaFrac(token(f), 'eul') + ' 가분수로';
      ans = token(imp);
      return { kind: 'to-improper', call: call, speak: speakText(call + ' 나타내면?'), answerText: ans };
    }
    call = josaFrac(token(imp), 'eul') + ' 대분수로';
    ans = token(f);
    return { kind: 'to-mixed', call: call, speak: speakText(call + ' 나타내면?'), answerText: ans };
  }

  function makeBingo(rng) {
    var r = pickRng(rng), out = [], i, t, j, cand, dup, d, f, call, ans;
    function hasSame(ansText) {
      for (j = 0; j < out.length; j++) if (sameValue(out[j].answerText, ansText)) return true;
      return false;
    }
    for (i = 0; i < 9; i++) {
      cand = null;
      for (t = 0; t < MAX_TRIES; t++) {
        dup = makeBingoCall(r);
        if (!hasSame(dup.answerText)) { cand = dup; break; }
      }
      if (!cand) {
        d = 4 + (i % 6);
        f = { w: 1 + Math.floor(i / 3), n: 1 + (i % (d - 1)), d: d };
        while (hasSame(token(f))) { f.w += 1; }
        call = josaFrac(token(f), 'eul') + ' 가분수로';
        ans = token(FC.toImproper(f));
        cand = { kind: 'to-improper', call: call, speak: speakText(call + ' 나타내면?'), answerText: ans };
      }
      out.push(cand);
    }
    return out;
  }

  global.FracGroupCore = {
    LAB_KINDS: LAB_KINDS, KIND_ORDER: KIND_ORDER, HINTS: HINTS, GROUP_PAIRS: GROUP_PAIRS,
    randInt: randInt, valueOf: valueOf, sameValue: sameValue, compareValue: compareValue,
    parseText: parseText, token: token, josa: josa, josaFrac: josaFrac, josaNum: josaNum,
    speakText: speakText, makeProblem: makeProblem, wrongChoices: wrongChoices,
    stepChoices: stepChoices,
    stepWrongs: stepWrongs, hintFor: hintFor, makeRound: makeRound, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FracGroupCore;
})(typeof window !== 'undefined' ? window : globalThis);
