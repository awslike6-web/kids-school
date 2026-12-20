// 초등 3학년 2학기 '5. 들이와 무게' 순수 계산 (CapWeightCore, docs/math_3-2_capweight_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;
  var UNITS = {
    cap: { big: 'L', small: 'mL', bigWord: '리터', smallWord: '밀리리터' },
    wt: { big: 'kg', small: 'g', bigWord: '킬로그램', smallWord: '그램' },
    ton: { big: 't', small: 'kg', bigWord: '톤', smallWord: '킬로그램' }
  };
  var LAB_KINDS = {
    1: ['jar-height', 'cup-count', 'cup-diff'],
    2: ['fill', 'l-ml-to-ml', 'ml-to-l-ml', 'beaker-read'],
    3: ['cap-add', 'cap-sub', 'cap-add-carry', 'cap-sub-borrow'],
    4: ['balance-cmp', 'clip-diff', 'balance-order'],
    5: ['weigh', 'dial-read', 'kg-g-to-g', 'g-to-kg-g', 't-to-kg', 'kg-to-t'],
    6: ['wt-add-carry', 'wt-sub-borrow', 'unit-pick', 'estimate']
  };
  var KIND_ORDER = (function () {
    var out = [], lab, list, i;
    for (lab = 1; lab <= 6; lab++) {
      list = LAB_KINDS[lab];
      for (i = 0; i < list.length; i++) out.push(list[i]);
    }
    return out;
  })();

  var UNIT_ITEMS = [
    { name: '수박 무게', kind: 'wt', q: '수박의 무게로 알맞은 것은?', answer: '약 5kg', wrongs: [{ text: '약 5g', mistake: 'unit-swap' }, { text: '약 500g', mistake: 'scale-off' }] },
    { name: '사과 무게', kind: 'wt', q: '사과의 무게로 알맞은 것은?', answer: '약 300g', wrongs: [{ text: '약 300kg', mistake: 'unit-swap' }, { text: '약 3g', mistake: 'scale-off' }] },
    { name: '책가방 무게', kind: 'wt', q: '책가방의 무게로 알맞은 것은?', answer: '약 2kg', wrongs: [{ text: '약 2g', mistake: 'unit-swap' }, { text: '약 200g', mistake: 'scale-off' }] },
    { name: '공책 무게', kind: 'wt', q: '공책의 무게로 알맞은 것은?', answer: '약 100g', wrongs: [{ text: '약 100kg', mistake: 'unit-swap' }, { text: '약 10g', mistake: 'scale-off' }] },
    { name: '코끼리 무게', kind: 'wt', q: '코끼리의 무게로 알맞은 것은?', answer: '약 5t', wrongs: [{ text: '약 5kg', mistake: 'unit-swap' }, { text: '약 500kg', mistake: 'scale-off' }] },
    { name: '트럭 무게', kind: 'wt', q: '트럭의 무게로 알맞은 것은?', answer: '약 3t', wrongs: [{ text: '약 3kg', mistake: 'unit-swap' }, { text: '약 30t', mistake: 'scale-off' }] },
    { name: '욕조 들이', kind: 'cap', q: '욕조의 들이로 알맞은 것은?', answer: '약 200L', wrongs: [{ text: '약 200mL', mistake: 'unit-swap' }, { text: '약 2L', mistake: 'scale-off' }] },
    { name: '우유갑 들이', kind: 'cap', q: '우유갑의 들이로 알맞은 것은?', answer: '약 200mL', wrongs: [{ text: '약 200L', mistake: 'unit-swap' }, { text: '약 2L', mistake: 'scale-off' }] },
    { name: '물병 들이', kind: 'cap', q: '물병의 들이로 알맞은 것은?', answer: '약 500mL', wrongs: [{ text: '약 500L', mistake: 'unit-swap' }, { text: '약 5mL', mistake: 'scale-off' }] },
    { name: '주전자 들이', kind: 'cap', q: '주전자의 들이로 알맞은 것은?', answer: '약 2L', wrongs: [{ text: '약 2mL', mistake: 'unit-swap' }, { text: '약 200mL', mistake: 'scale-off' }] },
    { name: '숟가락 들이', kind: 'cap', q: '숟가락의 들이로 알맞은 것은?', answer: '약 5mL', wrongs: [{ text: '약 5L', mistake: 'unit-swap' }, { text: '약 500mL', mistake: 'scale-off' }] }
  ];

  var EST_ITEMS = [
    { name: '우유', counter: '갑', base: 200, unit: UNITS.cap },
    { name: '요구르트', counter: '병', base: 100, unit: UNITS.cap },
    { name: '물', counter: '컵', base: 250, unit: UNITS.cap },
    { name: '사과', counter: '개', base: 300, unit: UNITS.wt },
    { name: '귤', counter: '개', base: 100, unit: UNITS.wt },
    { name: '달걀', counter: '개', base: 50, unit: UNITS.wt }
  ];

  var HINTS = {
    'zero-drop': '빈 자리에 0을 써요',
    'zero-shift': '빈 자리에 0을 써요',
    'zero-extra': '빈 자리 0을 지워요',
    'big-as-hundred': '1L는 1000mL예요',
    'split-wrong': '1000mL가 1L예요',
    'big-ignore': '큰 단위도 써요',
    't-as-ten': '1t은 1000kg이에요',
    'zero-slip': '1t은 1000kg이에요',
    'tick-off': '작은 눈금을 세어 봐요',
    'mid-tick': '긴 눈금부터 읽어요',
    'borrow-extra': '한 번만 받아내려요',
    'carry-lost': '1000mL를 1L로 올려요',
    'carry-extra': '받아올림은 한 번만',
    'reverse-sub': '1L를 1000mL로 내려요',
    'borrow-kept': '받아내린 L를 빼요',
    'big-slip': '다시 세어 봐요',
    'count-slip': '다시 세어 봐요',
    'add-instead': '차이를 구해요',
    'unit-swap': '단위를 다시 봐요',
    'scale-off': '물건 크기를 떠올려요',
    'cmp-height': '높이를 비교해요',
    'cmp-cups': '잔 수를 비교해요',
    'cmp-balance': '내려간 쪽이 무거워요',
    'cmp-order': '내려간 쪽이 무거워요',
    under: '조금 더 부어요',
    over: '조금 넘쳤어요',
    'weigh-under': '물건 쪽이 더 무거워요',
    'weigh-over': '추 쪽이 더 무거워요'
  };

  var WT_HINTS = {
    'big-as-hundred': '1kg은 1000g이에요',
    'split-wrong': '1000g이 1kg이에요',
    'carry-lost': '1000g을 1kg으로 올려요',
    'reverse-sub': '1kg을 1000g으로 내려요',
    'borrow-kept': '받아내린 kg을 빼요'
  };

  var JARS = ['물병', '주전자', '냄비', '그릇'];
  var WEIGHT_OBJS = [
    { icon: '🍎', name: '사과' }, { icon: '🍐', name: '배' },
    { icon: '🍊', name: '귤' }, { icon: '🍌', name: '바나나' },
    { icon: '🍇', name: '포도' }, { icon: '🍓', name: '딸기' }
  ];
  var WEIGH_ICONS = ['📦', '🍉', '🎃', '🎒'];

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
  function pickTwo(arr, rng) {
    var i = randInt(0, arr.length - 1, rng), j = (i + randInt(1, arr.length - 1, rng)) % arr.length;
    return [arr[i], arr[j]];
  }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var UNIT_SUFFIXES = [
    ['mL', false], ['kg', true], ['L', false], ['g', true], ['t', true], ['잔', true], ['개', false]
  ];
  var JOSA = {
    eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'],
    eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], ira: ['이라', '라']
  };
  var NATIVE_ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  var NATIVE_TENS = ['', '열', '스물', '서른', '마흔'];

  function nativeCount(n) {
    if (n === 20) return '스무';
    return NATIVE_TENS[Math.floor(n / 10)] + NATIVE_ONES[n % 10];
  }
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), i, suf, ch, code;
    for (i = 0; i < UNIT_SUFFIXES.length; i++) {
      suf = UNIT_SUFFIXES[i][0];
      if (s.length >= suf.length && s.slice(-suf.length) === suf) return UNIT_SUFFIXES[i][1];
    }
    ch = s.charAt(s.length - 1);
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return code >= 0x3131 && code <= 0x314e;
  }
  function josa(word, type) {
    var pair = JOSA[type] || JOSA.eul, s = String(word), b = hasBatchim(s);
    if (type === 'ro' && /[178]$/.test(s.replace(/^\s+|\s+$/g, ''))) b = false;
    return s + (b ? pair[0] : pair[1]);
  }
  function josaUnit(text, type) { return josa(text, type); }
  function josaNum(n, type) {
    var t = type === 'iga' ? 'i' : (type === 'eunneun' ? 'eun' : type);
    return josa(String(Math.abs(n | 0)), t);
  }

  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\uFE0F]/g, '');
    s = s.replace(/\s*=\s*\?/g, '').replace(/=/g, '');
    s = s.replace(/\s*\+\s*/g, ' 더하기 ').replace(/\s*−\s*/g, ' 빼기 ');
    s = s.replace(/(\d|[Lgmt])\s*-\s*(\d)/g, '$1 빼기 $2');
    s = s.replace(/(^|[^A-Za-z])mL(?![A-Za-z])/g, '$1밀리리터');
    s = s.replace(/(^|[^A-Za-z])kg(?![A-Za-z])/g, '$1킬로그램');
    s = s.replace(/(^|[^A-Za-z])L(?![A-Za-z])/g, '$1리터');
    s = s.replace(/(^|[^A-Za-z])g(?![A-Za-z])/g, '$1그램');
    s = s.replace(/(\d)\s*t(?![A-Za-z])/g, '$1톤');
    s = s.replace(/(^|[^0-9])([1-9]|[1-4][0-9])(잔|개)/g, function (_, pre, num, u) {
      return pre + nativeCount(Number(num)) + ' ' + u;
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function fmt(v, u) {
    var unit = u || UNITS.cap, n = Math.floor(v), big = Math.floor(n / 1000), small = n % 1000;
    if (big === 0) return small + unit.small;
    if (small === 0) return big + unit.big;
    return big + unit.big + ' ' + small + unit.small;
  }
  function fmtSmall(v, u) { return Math.floor(v) + (u || UNITS.cap).small; }

  function toSmall(text) {
    var s = String(text || '').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '').replace(/^약\s+/, ''), m;
    m = /^(\d+)\s*L\s+(\d+)\s*mL$/.exec(s);
    if (m) return Number(m[1]) * 1000 + Number(m[2]);
    m = /^(\d+)\s*L$/.exec(s);
    if (m) return Number(m[1]) * 1000;
    m = /^(\d+)\s*mL$/.exec(s);
    if (m) return Number(m[1]);
    m = /^(\d+)\s*kg\s+(\d+)\s*g$/.exec(s);
    if (m) return Number(m[1]) * 1000 + Number(m[2]);
    m = /^(\d+)\s*kg$/.exec(s);
    if (m) return Number(m[1]) * 1000;
    m = /^(\d+)\s*g$/.exec(s);
    if (m) return Number(m[1]);
    m = /^(\d+)\s*t\s+(\d+)\s*kg$/.exec(s);
    if (m) return Number(m[1]) * 1000000 + Number(m[2]) * 1000;
    m = /^(\d+)\s*t$/.exec(s);
    if (m) return Number(m[1]) * 1000000;
    m = /^(\d+)\s*(?:잔|개)$/.exec(s);
    if (m) return Number(m[1]);
    return null;
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function makeJarHeight(r) {
    var eq = randInt(0, 4, r) === 0, left, right, ans, others = [], all = ['가', '나', '같아요'], i;
    if (eq) {
      left = right = randInt(40, 80, r);
      ans = '같아요';
    } else {
      left = randInt(25, 85, r);
      right = randInt(25, 85, r);
      if (Math.abs(left - right) < 18) return null;
      ans = left > right ? '가' : '나';
    }
    for (i = 0; i < all.length; i++) if (all[i] !== ans) others.push(all[i]);
    return finishProblem({
      kind: 'jar-height', mode: 'pick', unit: UNITS.cap, otherChoices: others,
      fact: '가득 채운 물을 같은 통에 옮겼어요', question: '들이가 더 많은 것은?', answerText: ans,
      picture: { type: 'twoJars', left: left / 100, right: right / 100, names: ['가', '나'] },
      explain: eq ? '물 높이가 같아 ' + josa('같은 들이', 'ieyo') + '.' : '물이 더 높이 올라간 ' + josa(ans, 'ieyo') + '.'
    });
  }

  function makeCupCount(r) {
    var pair = pickTwo(JARS, r), eq = randInt(0, 4, r) === 0, n1, n2, ans, all, others = [], i;
    if (eq) {
      n1 = n2 = randInt(3, 10, r);
      ans = '같아요';
    } else {
      n1 = randInt(3, 12, r);
      n2 = randInt(3, 12, r);
      if (n1 === n2 || Math.abs(n1 - n2) > 5) return null;
      ans = n1 > n2 ? pair[0] : pair[1];
    }
    all = [pair[0], pair[1], '같아요'];
    for (i = 0; i < all.length; i++) if (all[i] !== ans) others.push(all[i]);
    return finishProblem({
      kind: 'cup-count', mode: 'pick', unit: UNITS.cap, otherChoices: others,
      fact: '', question: '어느 것에 물이 더 많이 들어갈까요?', answerText: ans,
      picture: { type: 'cups', items: [{ name: pair[0], icon: '🥤', n: n1 }, { name: pair[1], icon: '🥤', n: n2 }] },
      explain: eq ? '둘 다 ' + n1 + '잔이라 ' + josa('같은 들이', 'ieyo') + '.' : '컵으로 더 여러 잔 들어가는 ' + josa(ans, 'ieyo') + '.'
    });
  }

  function makeDiffProblem(kind, u, names, icon, suffix, qTail, r) {
    var pair = pickTwo(names, r), smallN = randInt(3, 7, r), diff = randInt(2, 5, r), bigN = smallN + diff;
    var bigFirst = randInt(0, 1, r) === 0;
    var nA = typeof pair[0] === 'string' ? pair[0] : pair[0].name;
    var nB = typeof pair[1] === 'string' ? pair[1] : pair[1].name;
    var items = bigFirst ? [{ name: nA, icon: icon, n: bigN }, { name: nB, icon: icon, n: smallN }]
      : [{ name: nB, icon: icon, n: smallN }, { name: nA, icon: icon, n: bigN }];
    var ans = diff + suffix;
    return finishProblem({
      kind: kind, mode: 'pick', unit: u, smallN: smallN, bigN: bigN, diff: diff, suffix: suffix,
      fact: '', question: josa(nA, 'i') + ' ' + qTail, answerText: ans,
      picture: { type: 'cups', items: items },
      explain: bigN + suffix + '에서 ' + josa(smallN + suffix, 'eul') + ' 빼면 ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeFill(r) {
    var b = randInt(1, 2, r), s = randInt(1, 9, r) * 100, target = b * 1000 + s, ans = fmt(target, UNITS.cap);
    return finishProblem({
      kind: 'fill', mode: 'fill', unit: UNITS.cap, target: target, max: 4000, buttons: [1000, 500, 100],
      fact: '', question: '물 ' + josaUnit(ans, 'eul') + ' 부어요', answerText: ans,
      explain: '1L는 1000mL라 ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeConvToSmall(kind, u, r) {
    var b = randInt(1, 9, r), s;
    if (randInt(0, 2, r) === 0) s = randInt(0, 1, r) === 0 ? randInt(1, 9, r) : randInt(10, 99, r);
    else s = randInt(0, 1, r) === 0 ? randInt(10, 99, r) * 10 : randInt(100, 999, r);
    var v = b * 1000 + s, from = fmt(v, u), ans = fmtSmall(v, u);
    return finishProblem({
      kind: kind, mode: 'pick', unit: u, val: v, big: b, small: s, from: from,
      fact: '', question: josaUnit(from, 'eun') + ' 몇 ' + u.small + '?', answerText: ans,
      explain: josaUnit('1' + u.big, 'eun') + ' ' + josaUnit('1000' + u.small, 'ira') + ' ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeConvToBig(kind, u, r) {
    var b = randInt(1, 9, r), s;
    if (randInt(0, 2, r) === 0) s = randInt(0, 1, r) === 0 ? randInt(1, 9, r) : randInt(10, 99, r);
    else s = randInt(0, 1, r) === 0 ? randInt(10, 99, r) * 10 : randInt(100, 999, r);
    var v = b * 1000 + s, from = fmtSmall(v, u), ans = fmt(v, u);
    return finishProblem({
      kind: kind, mode: 'pick', unit: u, val: v, big: b, small: s, from: from,
      fact: '', question: josaUnit(from, 'eun') + ' 몇 ' + u.big + ' 몇 ' + u.small + '?', answerText: ans,
      explain: josaUnit('1000' + u.small, 'i') + ' ' + josaUnit('1' + u.big, 'ira') + ' ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeTonConv(kind, r) {
    var n = randInt(1, 9, r), v = n * 1000;
    if (kind === 't-to-kg') {
      return finishProblem({
        kind: kind, mode: 'pick', unit: UNITS.ton, n: n, val: v, from: n + 't',
        fact: '', question: josaUnit(n + 't', 'eun') + ' 몇 kg?', answerText: v + 'kg',
        explain: '1t은 1000kg이라 ' + josaUnit(v + 'kg', 'ieyo') + '.'
      });
    }
    return finishProblem({
      kind: kind, mode: 'pick', unit: UNITS.ton, n: n, val: v, from: v + 'kg',
      fact: '', question: josaUnit(v + 'kg', 'eun') + ' 몇 t?', answerText: n + 't',
      explain: '1000kg이 1t이라 ' + josaUnit(n + 't', 'ieyo') + '.'
    });
  }

  function makeBeakerRead(r) {
    var v = randInt(1, 9, r) * 100, ans = v + 'mL';
    return finishProblem({
      kind: 'beaker-read', mode: 'pick', unit: UNITS.cap, val: v,
      fact: '', question: '물은 몇 mL일까요?', answerText: ans,
      picture: { type: 'beaker', max: 1000, value: v, step: 100 },
      explain: '눈금 한 칸이 100mL라 ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeArith(kind, u, op, modeType, story, r) {
    var b1, b2, s1, s2, va, vb, ans, aStr, bStr, ansText, fact = '', q, ex;
    if (modeType === 'plain-add') {
      b1 = randInt(1, 7, r); b2 = randInt(1, 9 - b1, r);
      s1 = randInt(1, 18, r) * 50; s2 = randInt(1, Math.floor((950 - s1) / 50), r) * 50;
    } else if (modeType === 'plain-sub') {
      b1 = randInt(2, 9, r); b2 = randInt(1, b1 - 1, r);
      s1 = randInt(2, 9, r) * 100; s2 = randInt(1, Math.floor(s1 / 100) - 1, r) * 100;
    } else if (modeType === 'carry') {
      b1 = randInt(1, 7, r); b2 = randInt(1, 8 - b1, r);
      s1 = randInt(2, 9, r) * 100; s2 = randInt(Math.max(2, 11 - s1 / 100), 9, r) * 100;
    } else {
      b1 = randInt(3, 9, r); b2 = randInt(1, b1 - 2, r);
      s1 = randInt(1, 8, r) * 100; s2 = randInt(s1 / 100 + 1, 9, r) * 100;
    }
    va = b1 * 1000 + s1; vb = b2 * 1000 + s2;
    ans = op === '+' ? va + vb : va - vb;
    aStr = fmt(va, u); bStr = fmt(vb, u); ansText = fmt(ans, u);
    if (story) {
      fact = '물 ' + aStr + ' 중 ' + bStr + ' 마심';
      q = '남은 물은 몇 L 몇 mL?';
    } else {
      q = josaUnit(aStr + ' ' + op + ' ' + bStr, 'eun') + '?';
    }
    if (modeType === 'carry') ex = josaUnit('1000' + u.small, 'eul') + ' ' + josaUnit('1' + u.big, 'ro') + ' 올리면 ' + josaUnit(ansText, 'ieyo') + '.';
    else if (modeType === 'borrow') ex = josaUnit('1' + u.big, 'eul') + ' ' + josaUnit('1000' + u.small, 'ro') + ' 내려 빼면 ' + josaUnit(ansText, 'ieyo') + '.';
    else ex = '같은 단위끼리 ' + (op === '+' ? '더하면 ' : '빼면 ') + josaUnit(ansText, 'ieyo') + '.';
    return finishProblem({
      kind: kind, mode: 'pick', unit: u, a: aStr, b: bStr, op: op,
      b1: b1, b2: b2, s1: s1, s2: s2, val: ans,
      fact: fact, question: q, answerText: ansText,
      picture: { type: 'table', big: u.big, small: u.small, rows: [[b1, s1], [b2, s2]], op: op },
      explain: ex
    });
  }

  function makeBalanceCmp(r) {
    var pair = pickTwo(WEIGHT_OBJS, r), roll = randInt(0, 4, r), tilt = roll === 0 ? 0 : (roll <= 2 ? -1 : 1);
    var ans = tilt === 0 ? '같아요' : (tilt === -1 ? pair[0].name : pair[1].name);
    var all = [pair[0].name, pair[1].name, '같아요'], others = [], i;
    for (i = 0; i < all.length; i++) if (all[i] !== ans) others.push(all[i]);
    return finishProblem({
      kind: 'balance-cmp', mode: 'pick', unit: UNITS.wt, otherChoices: others,
      fact: '', question: '어느 것이 더 무거울까요?', answerText: ans,
      picture: { type: 'balance', left: pair[0], right: pair[1], tilt: tilt },
      explain: tilt === 0 ? '저울이 수평이라 ' + josa('같은 무게', 'ieyo') + '.' : '접시가 내려간 ' + josa(ans, 'ieyo') + '.'
    });
  }

  function makeBalanceOrder(r) {
    var i0 = randInt(0, WEIGHT_OBJS.length - 1, r);
    var i1 = (i0 + randInt(1, 2, r)) % WEIGHT_OBJS.length;
    var i2 = (i1 + randInt(1, 2, r)) % WEIGHT_OBJS.length;
    var a = WEIGHT_OBJS[i0], b = WEIGHT_OBJS[i1], c = WEIGHT_OBJS[i2];
    var s1 = randInt(0, 1, r) === 0, s2 = randInt(0, 1, r) === 0, topFirst = randInt(0, 1, r) === 0;
    var bal1 = s1 ? { left: b, right: a, tilt: 1 } : { left: a, right: b, tilt: -1 };
    var bal2 = s2 ? { left: c, right: b, tilt: 1 } : { left: b, right: c, tilt: -1 };
    var askHeavy = randInt(0, 1, r) === 0, ans = askHeavy ? a.name : c.name;
    var others = askHeavy ? [b.name, c.name] : [a.name, b.name];
    return finishProblem({
      kind: 'balance-order', mode: 'pick', unit: UNITS.wt, otherChoices: others,
      fact: '', question: askHeavy ? '가장 무거운 것은?' : '가장 가벼운 것은?', answerText: ans,
      picture: { type: 'balances', list: topFirst ? [bal1, bal2] : [bal2, bal1] },
      explain: a.name + ' > ' + b.name + ' > ' + c.name + ' 순이라 ' + josa(ans, 'ieyo') + '.'
    });
  }

  function makeWeigh(r) {
    var b = randInt(1, 3, r), s = randInt(1, 9, r) * 100, target = b * 1000 + s, ans = fmt(target, UNITS.wt);
    return finishProblem({
      kind: 'weigh', mode: 'weigh', unit: UNITS.wt, target: target, val: target,
      buttons: [1000, 500, 100], max: 5000, object: pickOne(WEIGH_ICONS, r),
      fact: '', question: '상자의 무게를 재요', answerText: ans,
      after: { question: '상자의 무게는 몇 kg 몇 g?', answerText: ans },
      explain: '추를 모두 더하면 ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeDialRead(r) {
    var b = randInt(1, 2, r), s = randInt(1, 9, r) * 100, v = b * 1000 + s, ans = fmt(v, UNITS.wt);
    return finishProblem({
      kind: 'dial-read', mode: 'pick', unit: UNITS.wt, val: v,
      fact: '', question: '저울이 가리키는 무게는?', answerText: ans,
      picture: { type: 'dial', max: 3, value: v },
      explain: '눈금 한 칸이 100g이라 ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  function makeUnitPick(r) {
    var want = randInt(0, 1, r) === 0 ? 'cap' : 'wt', pool = [], i, item;
    for (i = 0; i < UNIT_ITEMS.length; i++) if (UNIT_ITEMS[i].kind === want) pool.push(UNIT_ITEMS[i]);
    item = pickOne(pool, r);
    return finishProblem({
      kind: 'unit-pick', mode: 'pick', unit: want === 'cap' ? UNITS.cap : UNITS.wt, item: item,
      fact: '', question: item.q, answerText: item.answer,
      explain: '알맞은 단위는 ' + josaUnit(item.answer, 'ieyo') + '.'
    });
  }

  function makeEstimate(r) {
    var item = pickOne(EST_ITEMS, r), maxN = Math.min(5, Math.floor(999 / item.base));
    var n = randInt(2, maxN, r), total = item.base * n, ans = '약 ' + total + item.unit.small;
    return finishProblem({
      kind: 'estimate', mode: 'pick', unit: item.unit, estItem: item, n: n, val: total,
      fact: josa(item.name + ' 한 ' + item.counter, 'eun') + ' ' + josaUnit('약 ' + item.base + item.unit.small, 'ieyo'),
      question: item.name + ' ' + nativeCount(n) + ' ' + josa(item.counter, 'eun') + ' 약 얼마일까요?',
      answerText: ans,
      explain: item.base + item.unit.small + '씩 ' + nativeCount(n) + ' ' + josa(item.counter, 'ira') + ' ' + josaUnit(ans, 'ieyo') + '.'
    });
  }

  var MAKERS = {
    'jar-height': makeJarHeight,
    'cup-count': makeCupCount,
    'cup-diff': function (r) { return makeDiffProblem('cup-diff', UNITS.cap, JARS, '🥤', '잔', '컵 몇 잔만큼 더 들어갈까요?', r); },
    fill: makeFill,
    'l-ml-to-ml': function (r) { return makeConvToSmall('l-ml-to-ml', UNITS.cap, r); },
    'ml-to-l-ml': function (r) { return makeConvToBig('ml-to-l-ml', UNITS.cap, r); },
    'beaker-read': makeBeakerRead,
    'cap-add': function (r) { return makeArith('cap-add', UNITS.cap, '+', 'plain-add', false, r); },
    'cap-sub': function (r) { return makeArith('cap-sub', UNITS.cap, '−', 'plain-sub', false, r); },
    'cap-add-carry': function (r) { return makeArith('cap-add-carry', UNITS.cap, '+', 'carry', false, r); },
    'cap-sub-borrow': function (r) { return makeArith('cap-sub-borrow', UNITS.cap, '−', 'borrow', false, r); },
    'balance-cmp': makeBalanceCmp,
    'clip-diff': function (r) { return makeDiffProblem('clip-diff', UNITS.wt, WEIGHT_OBJS, '📎', '개', '클립 몇 개만큼 더 무거울까요?', r); },
    'balance-order': makeBalanceOrder,
    weigh: makeWeigh,
    'dial-read': makeDialRead,
    'kg-g-to-g': function (r) { return makeConvToSmall('kg-g-to-g', UNITS.wt, r); },
    'g-to-kg-g': function (r) { return makeConvToBig('g-to-kg-g', UNITS.wt, r); },
    't-to-kg': function (r) { return makeTonConv('t-to-kg', r); },
    'kg-to-t': function (r) { return makeTonConv('kg-to-t', r); },
    'wt-add-carry': function (r) { return makeArith('wt-add-carry', UNITS.wt, '+', 'carry', false, r); },
    'wt-sub-borrow': function (r) { return makeArith('wt-sub-borrow', UNITS.wt, '−', 'borrow', false, r); },
    'unit-pick': makeUnitPick,
    estimate: makeEstimate
  };

  function makeProblem(kind, rng) {
    var r = pickRng(rng), maker = MAKERS[kind], i, p;
    if (!maker) throw new Error('알 수 없는 문제 종류: ' + kind);
    for (i = 0; i < MAX_TRIES; i++) {
      p = maker(r);
      if (p) return p;
    }
    if (kind === 'jar-height') return finishProblem({ kind: kind, mode: 'pick', unit: UNITS.cap, otherChoices: ['나', '같아요'], fact: '가득 채운 물을 같은 통에 옮겼어요', question: '들이가 더 많은 것은?', answerText: '가', picture: { type: 'twoJars', left: 70, right: 40, names: ['가', '나'] }, explain: '물이 더 높이 올라간 가예요.' });
    if (kind === 'cup-count') return finishProblem({ kind: kind, mode: 'pick', unit: UNITS.cap, otherChoices: ['물병', '같아요'], fact: '', question: '어느 것에 물이 더 많이 들어갈까요?', answerText: '주전자', picture: { type: 'cups', items: [{ name: '주전자', icon: '🥤', n: 7 }, { name: '물병', icon: '🥤', n: 4 }] }, explain: '컵으로 더 많은 주전자예요.' });
    return maker(fallbackRng);
  }

  function makeCollector(ansText, opts) {
    var out = [], o = opts || {}, ansVal = toSmall(ansText), isTon = o.ton === true;
    var splitOnly = o.splitOnly === true, estOnly = o.estOnly === true, u = o.unit || UNITS.cap;
    function normVal(v) { return isTon && v !== null ? v / 1000 : v; }
    var ansNorm = normVal(ansVal);
    function valid(text, mistake) {
      var v = toSmall(text), nv = normVal(v), big, sm;
      if (v === null) return false;
      if (mistake === 'zero-slip' && isTon) return nv >= 1 && nv <= 99000;
      if (estOnly && nv >= 1000 && mistake !== 'unit-swap') return false;
      if (nv < 1 || (nv > 9999 && mistake !== 'unit-swap')) return false;
      if (splitOnly) {
        big = Math.floor(nv / 1000); sm = nv % 1000;
        if (big < 1 || big > 9 || sm < 1 || sm > 999) return false;
      }
      return true;
    }
    function push(text, mistake) {
      var i, nv = normVal(toSmall(text));
      if (out.length >= 2 || !text || !valid(text, mistake)) return;
      if (ansNorm !== null && nv === ansNorm) return;
      for (i = 0; i < out.length; i++) if (normVal(toSmall(out[i].text)) === nv) return;
      out.push({ text: text, mistake: mistake });
    }
    function fill(deltas, stepFn, mistakeFn) {
      var i, d;
      for (i = 0; i < deltas.length && out.length < 2; i++) {
        d = deltas[i];
        push(stepFn(d), mistakeFn ? mistakeFn(d) : 'count-slip');
      }
    }
    return { out: out, push: push, fill: fill, u: u };
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, k = p.kind, u = p.unit || UNITS.cap, col, i;
    if (k === 'jar-height' || k === 'cup-count' || k === 'balance-cmp' || k === 'balance-order') {
      var mName = k === 'jar-height' ? 'cmp-height' : (k === 'cup-count' ? 'cmp-cups' : (k === 'balance-cmp' ? 'cmp-balance' : 'cmp-order'));
      return p.otherChoices.map(function (t) { return { text: t, mistake: mName }; });
    }
    if (k === 'unit-pick') return p.item.wrongs.map(function (w) { return { text: w.text, mistake: w.mistake }; });

    if (k === 'l-ml-to-ml' || k === 'kg-g-to-g') {
      col = makeCollector(p.answerText, { unit: u });
      if (p.small >= 100) {
        col.push((100 * p.big + p.small) + u.small, 'big-as-hundred');
        if (half && p.small % 10 === 0) col.push((1000 * p.big + p.small / 10) + u.small, 'zero-shift');
        else col.push((p.val + (half ? 100 : -100)) + u.small, 'count-slip');
      } else {
        col.push((p.small < 10 ? 10 * p.big + p.small : 100 * p.big + p.small) + u.small, 'zero-drop');
        if (half) col.push((1000 * p.big + (p.small < 10 ? 100 * p.small : 10 * p.small)) + u.small, 'zero-shift');
        else col.push((p.val + 100) + u.small, 'count-slip');
      }
      col.fill([100, -100, 200, -200, 1000, -1000], function (d) { return (p.val + d) + u.small; }, function (d) { return Math.abs(d) >= 1000 ? 'big-slip' : 'count-slip'; });
      return col.out;
    }

    if (k === 'ml-to-l-ml' || k === 'g-to-kg-g') {
      col = makeCollector(p.answerText, { unit: u, splitOnly: true });
      if (p.small >= 100 && p.small % 10 === 0) col.push(fmt(1000 * p.big + p.small / 10, u), 'zero-shift');
      else if (p.small < 100) col.push(fmt(1000 * p.big + (p.small < 10 ? 100 * p.small : 10 * p.small), u), 'zero-extra');
      if (half) col.push(fmt(p.val + (p.big === 1 ? 1000 : (p.big === 9 ? -1000 : 1000)), u), 'big-slip');
      else col.push(fmt(p.val + (p.small >= 200 ? -100 : 100), u), 'count-slip');
      col.fill([100, -100, 200, -200, 1000, -1000, 2000, -2000], function (d) { return fmt(p.val + d, u); }, function (d) { return Math.abs(d) >= 1000 ? 'big-slip' : 'count-slip'; });
      return col.out;
    }

    if (k === 't-to-kg' || k === 'kg-to-t') {
      col = makeCollector(p.answerText, { unit: UNITS.ton, ton: true });
      if (k === 't-to-kg') {
        col.push((100 * p.n) + 'kg', 'zero-shift');
        if (randInt(0, 2, r) !== 0) col.push((1000 * (p.n < 9 ? p.n + 1 : p.n - 1)) + 'kg', 'count-slip');
        else col.push((10 * p.n) + 'kg', 't-as-ten');
        col.fill([1000, -1000, 2000, -2000], function (d) { return (p.val + d) + 'kg'; });
      } else {
        col.push((10 * p.n) + 't', 'zero-slip');
        col.push((p.n === 1 ? 2 : (p.n === 9 ? 8 : (half ? p.n + 1 : p.n - 1))) + 't', 'count-slip');
        col.fill([1, -1, 2, -2], function (d) { return (p.n + d) + 't'; });
      }
      return col.out;
    }

    if (k === 'beaker-read') {
      col = makeCollector(p.answerText, { unit: u });
      col.push((p.val === 100 ? 200 : (p.val === 900 ? 800 : (half ? p.val + 100 : p.val - 100))) + 'mL', 'tick-off');
      if (half) col.push((p.val / 10) + 'mL', 'zero-drop');
      else col.push((p.val + 200 <= 900 ? p.val + 200 : p.val - 200) + 'mL', 'tick-off');
      col.fill([100, -100, 200, -200], function (d) { return (p.val + d) + 'mL'; }, function () { return 'tick-off'; });
      return col.out;
    }

    if (k === 'dial-read' || k === 'weigh') {
      var baseAns = p.after ? p.after.answerText : p.answerText, v = p.val || p.target;
      col = makeCollector(baseAns, { unit: UNITS.wt });
      col.push(fmt(v + (half ? 100 : -100), UNITS.wt), 'tick-off');
      if (half) col.push(fmt(v >= 1600 ? v - 500 : v + 500, UNITS.wt), 'mid-tick');
      else col.push(fmt(v + (v < 2000 ? 1000 : -1000), UNITS.wt), 'big-slip');
      col.fill([100, -100, 200, -200, 1000, -1000], function (d) { return fmt(v + d, UNITS.wt); });
      return col.out;
    }

    if (k === 'cup-diff' || k === 'clip-diff') {
      col = makeCollector(p.answerText, { unit: u });
      col.push((p.bigN + p.smallN) + p.suffix, 'add-instead');
      col.push((p.diff + (half || p.diff <= 1 ? 1 : -1)) + p.suffix, 'count-slip');
      col.fill([1, -1, 2, -2], function (d) { return (p.diff + d) + p.suffix; });
      return col.out;
    }

    if (k === 'estimate') {
      col = makeCollector(p.answerText, { unit: u, estOnly: true });
      col.push('약 ' + p.val + (u === UNITS.cap ? 'L' : 'kg'), 'unit-swap');
      var base = p.estItem.base, n2 = half && p.n > 2 ? p.n - 1 : (base * (p.n + 1) < 1000 ? p.n + 1 : p.n - 1);
      col.push('약 ' + (base * n2) + u.small, 'count-slip');
      col.fill([100, -100, 200, -200], function (d) { return '약 ' + (p.val + d) + u.small; });
      return col.out;
    }

    col = makeCollector(p.answerText, { unit: u });
    if (k === 'cap-add' || k === 'cap-sub') {
      // 방향을 따로 무작위로 — 늘 작은 쪽이면 정답이 늘 가장 큼(시험에서 찾음)
      var up1 = randInt(0, 1, r) === 0, up2 = randInt(0, 1, r) === 0;
      col.push(fmt(p.val + ((up1 && p.val % 1000 <= 800) || p.val % 1000 < 200 ? 100 : -100), u), 'count-slip');
      col.push(fmt(p.val + ((up2 && p.val + 1000 <= 9999) || p.val < 2000 ? 1000 : -1000), u), 'big-slip');
    } else if (k === 'cap-add-carry' || k === 'wt-add-carry') {
      col.push(fmt(p.val - 1000, u), 'carry-lost');
      if (half && p.val + 1000 <= 9999) col.push(fmt(p.val + 1000, u), 'carry-extra');
      else col.push(fmt(p.val + (p.val % 1000 >= 200 ? -100 : 100), u), 'count-slip');
    } else if (k === 'cap-sub-borrow' || k === 'wt-sub-borrow') {
      col.push(fmt((p.b1 - p.b2) * 1000 + (p.s2 - p.s1), u), 'reverse-sub');
      if (half) col.push(fmt(p.val + 1000, u), 'borrow-kept');
      else col.push(fmt(p.val >= 2000 ? p.val - 1000 : p.val + 1000, u), 'borrow-extra');
    }
    col.fill([100, -100, 200, -200, 1000, -1000], function (d) { return fmt(p.val + d, u); }, function (d) { return Math.abs(d) >= 1000 ? 'big-slip' : 'count-slip'; });
    return col.out;
  }

  function hintFor(mistake, p) {
    // 1t과 1000kg은 힌트가 곧 답이라 g과 kg으로 떠올리게 한다
    var ans = p && (p.kind === 't-to-kg' || p.kind === 'kg-to-t') ? String(p.answerText).replace(/\s/g, '') : '';
    if (ans === '1000kg') return '1kg은 몇 g이죠? 그만큼이에요';
    if (ans === '1t') return '1000g은 몇 kg이죠? 똑같아요';
    if (p && p.unit === UNITS.wt && WT_HINTS[mistake]) return WT_HINTS[mistake];
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function keyOf(p) { return (p.question || '') + '|' + (p.fact || ''); }
  function makeUnique(kind, seen, r, forceStory) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = forceStory ? makeArith('cap-sub-borrow', UNITS.cap, '−', 'borrow', true, r) : makeProblem(kind, r);
      k = keyOf(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = forceStory ? makeArith('cap-sub-borrow', UNITS.cap, '−', 'borrow', true, r) : makeProblem(kind, r);
    seen[keyOf(p)] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {};
    if (lab === 1) {
      out.push(makeUnique('jar-height', seen, r));
      out.push(makeUnique('cup-count', seen, r));
      out.push(makeUnique('cup-diff', seen, r));
    } else if (lab === 2) {
      out.push(makeUnique('fill', seen, r));
      out.push(makeUnique(randInt(0, 1, r) === 0 ? 'l-ml-to-ml' : 'ml-to-l-ml', seen, r));
      out.push(makeUnique('beaker-read', seen, r));
    } else if (lab === 3) {
      out.push(makeUnique(randInt(0, 1, r) === 0 ? 'cap-add' : 'cap-sub', seen, r));
      out.push(makeUnique('cap-add-carry', seen, r));
      out.push(makeUnique('cap-sub-borrow', seen, r, randInt(0, 3, r) === 0));
    } else if (lab === 4) {
      out.push(makeUnique('balance-cmp', seen, r));
      out.push(makeUnique('clip-diff', seen, r));
      out.push(makeUnique('balance-order', seen, r));
    } else if (lab === 5) {
      out.push(makeUnique('weigh', seen, r));
      out.push(makeUnique('dial-read', seen, r));
      var conv5 = randInt(0, 4, r) === 0
        ? (randInt(0, 1, r) === 0 ? 't-to-kg' : 'kg-to-t')
        : (randInt(0, 1, r) === 0 ? 'kg-g-to-g' : 'g-to-kg-g');
      out.push(makeUnique(conv5, seen, r));
    } else {
      out.push(makeUnique(randInt(0, 1, r) === 0 ? 'wt-add-carry' : 'wt-sub-borrow', seen, r));
      out.push(makeUnique('unit-pick', seen, r));
      out.push(makeUnique('estimate', seen, r));
    }
    return out;
  }

  var BINGO_KINDS = ['l-ml-to-ml', 'ml-to-l-ml', 'kg-g-to-g', 'g-to-kg-g', 'cap-add-carry', 'wt-sub-borrow'];
  function bingoCall(p) {
    if (p.kind === 'l-ml-to-ml' || p.kind === 'kg-g-to-g') return josaUnit(p.from, 'eul') + ' ' + josaUnit(p.unit.small, 'ro');
    if (p.kind === 'ml-to-l-ml' || p.kind === 'g-to-kg-g') return josaUnit(p.from, 'eul') + ' ' + josaUnit(p.unit.big, 'gwa') + ' ' + josaUnit(p.unit.small, 'ro');
    return p.a + ' ' + p.op + ' ' + p.b;
  }

  function makeBingo(rng) {
    var r = pickRng(rng), usedText = {}, usedVal = {}, out = [], i, t, cand, call, v, k, b, s;
    for (i = 0; i < 9; i++) {
      cand = null;
      for (t = 0; t < MAX_TRIES; t++) {
        k = BINGO_KINDS[randInt(0, BINGO_KINDS.length - 1, r)];
        cand = makeProblem(k, r);
        call = bingoCall(cand);
        v = toSmall(cand.answerText);
        if (call.length <= 25 && cand.answerText.length <= 9 && !usedText[cand.answerText] && !usedVal[v]) break;
        cand = null;
      }
      if (!cand) {
        for (b = 1; b <= 9 && !cand; b++) {
          for (s = 10; s <= 950 && !cand; s += 10) {
            v = b * 1000 + s;
            if (!usedVal[v] && !usedText[v + 'mL']) {
              cand = makeProblem('l-ml-to-ml', r);
              cand.from = fmt(v, UNITS.cap);
              cand.answerText = v + 'mL';
              call = bingoCall(cand);
            }
          }
        }
      }
      v = toSmall(cand.answerText);
      usedText[cand.answerText] = true;
      usedVal[v] = true;
      out.push({ kind: cand.kind, call: call, speak: speakText(call), answerText: cand.answerText });
    }
    return out;
  }

  global.CapWeightCore = {
    UNITS: UNITS, LAB_KINDS: LAB_KINDS, KIND_ORDER: KIND_ORDER, HINTS: HINTS, UNIT_ITEMS: UNIT_ITEMS,
    randInt: randInt, fmt: fmt, fmtSmall: fmtSmall, toSmall: toSmall,
    josa: josa, josaNum: josaNum, josaUnit: josaUnit, speakText: speakText,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor,
    makeRound: makeRound, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.CapWeightCore;
})(typeof window !== 'undefined' ? window : globalThis);
