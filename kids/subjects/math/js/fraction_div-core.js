// 초등 6학년 1학기 '1. 분수의 나눗셈' 순수 계산 (FracDivCore, docs/math_6-1_fracdiv_spec.md)
(function (global) {
  'use strict';

  var FC = global.FractionCore || (typeof require === 'function' ? require('./fraction_add-core.js') : null);
  var FR = global.FracReduceCore || (typeof require === 'function' ? require('./fraction_reduce-core.js') : null);
  if (!FC || !FR) throw new Error('FractionCore와 FracReduceCore가 먼저 필요합니다');

  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['nat-unit-pic', 'nat-proper-pic', 'nat-proper'],
    2: ['nat-improper-pic', 'nat-improper-frac', 'nat-improper'],
    3: ['fn-divisible-pic', 'fn-divisible', 'fn-divisible'],
    4: ['fn-split-pic', 'fn-split-pic', 'fn-divisible-pic'],
    5: ['fn-to-mul', 'fn-mul-plain', 'fn-mul-reduce'],
    6: ['mixed-to-improper', 'mixed-div', 'mixed-story']
  };

  var PRACTICE_KINDS = [
    'nat-proper', 'nat-improper',
    'fn-divisible', 'fn-divisible',
    'fn-mul-plain', 'fn-mul-plain',
    'fn-mul-reduce', 'fn-improper',
    'mixed-div', 'mixed-div'
  ];

  var STORIES = [
    { thing: '밀가루', unit: 'kg', holder: '봉지', verb: '나눠 담아요' },
    { thing: '물', unit: 'L', holder: '병', verb: '나눠 담아요' },
    { thing: '주스', unit: 'L', holder: '컵', verb: '나눠 담아요' },
    { thing: '끈', unit: 'm', holder: '도막', verb: '잘라요' },
    { thing: '찰흙', unit: 'kg', holder: '덩이', verb: '나눠요' },
    { thing: '페인트', unit: 'L', holder: '통', verb: '나눠 담아요' }
  ];

  var UNIT_READ = { kg: true, L: false, m: false };

  var HINTS = {
    'swap': { pic: '막대 수가 분자예요', plain: '나누어지는 수가 분자예요' },
    'count-slip': { pic: '다시 세어 봐요', plain: '다시 계산해 봐요' },
    'one-more': { pic: '한 사람 몫을 다시 세어 봐요', plain: '분자는 나누어지는 수예요' },
    'one-less': { pic: '한 사람 몫을 다시 세어 봐요', plain: '분자는 나누어지는 수예요' },
    'two-less': { pic: '한 사람 몫을 다시 세어 봐요', plain: '분자는 나누어지는 수예요' },
    'total-pieces': { pic: '막대 하나가 1이에요', plain: '분모는 나누는 수예요' },
    'whole-plus': { pic: '통째 막대를 다시 세어 봐요', plain: '몫이 자연수 부분이에요' },
    'whole-minus': { pic: '통째 막대를 다시 세어 봐요', plain: '몫이 자연수 부분이에요' },
    'rem-complement': { pic: '남은 조각을 다시 세어 봐요', plain: '나머지가 분자예요' },
    'rem-complement-up': { pic: '남은 조각을 다시 세어 봐요', plain: '나머지가 분자예요' },
    'rem-over-dividend': { pic: '분모는 나누는 사람 수예요', plain: '분모는 나누는 수예요' },
    'mul-den': { pic: '분자는 나누어지는 수예요', plain: '분자는 나누어지는 수예요' },
    'mul-num': { pic: '나누면 작아져요', plain: '나누면 작아져요' },
    'quot-only': { pic: '전체 칸 수는 그대로예요', plain: '분모는 그대로 둬요' },
    'keep-num': { pic: '한 묶음만 봐요', plain: '나누는 수로 나눠야 해요' },
    'double': { pic: '전체 칸 수는 그대로예요', plain: '분자는 그대로 둬요' },
    'unit-only': { pic: '주황 칸을 모두 세어 봐요', plain: '분자를 확인해 봐요' },
    'forgot-divide': { pic: '쪼갠 뒤 한 묶음만 봐요', plain: '쪼갠 뒤 한 묶음만 봐요' },
    'mul-whole': { pic: '× 4가 아니라 × 1/4이에요', plain: '× 4가 아니라 × 1/4이에요' },
    'num-over-n': { pic: '□의 분자는 1이에요', plain: '□의 분자는 1이에요' },
    'den-times': { pic: '□는 나누는 수만 써요', plain: '□는 나누는 수만 써요' },
    'unit-slip': { pic: '나누는 수를 다시 봐요', plain: '나누는 수를 다시 봐요' },
    'not-reduced': { pic: '기약분수로 나타내요', plain: '기약분수로 나타내요' },
    'frac-only': { pic: '먼저 가분수로 바꿔요', plain: '먼저 가분수로 바꿔요' },
    'drop-whole': { pic: '자연수까지 가분수로 바꿔요', plain: '자연수까지 가분수로 바꿔요' },
    'concat': { pic: '자연수 × 분모 + 분자예요', plain: '자연수 × 분모 + 분자예요' },
    'add-whole': { pic: '자연수 × 분모 + 분자예요', plain: '자연수 × 분모 + 분자예요' },
    'whole-slip': { pic: '자연수 × 분모 + 분자예요', plain: '자연수 × 분모 + 분자예요' },
    'forgot-num': { pic: '분자를 더해요', plain: '분자를 더해요' }
  };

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
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = randInt(0, i, rng);
      tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var JOSA = {
    eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'],
    eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], ira: ['이라', '라']
  };
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), ch = s.charAt(s.length - 1), code;
    if (!ch) return false;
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
  function josaNum(n, type) {
    var t = type === 'iga' ? 'i' : (type === 'eunneun' ? 'eun' : (type === 'eulreul' ? 'eul' : type));
    return josa(String(Math.abs(n | 0)), t);
  }
  function josaFrac(f, type) {
    var t = type === 'iga' ? 'i' : (type === 'eunneun' ? 'eun' : (type === 'eulreul' ? 'eul' : type));
    var pair = JOSA[t] || JOSA.eul;
    var tok = FC.token(f);
    if (f.n === 0) return josaNum(f.w, t);
    var num = Math.abs(f.n | 0);
    var b = (num % 10 === 0) ? true : DIGIT_BATCHIM[num % 10];
    if (t === 'ro' && (num % 10 === 1 || num % 10 === 7 || num % 10 === 8)) b = false;
    return tok + (b ? pair[0] : pair[1]);
  }
  function josaUnit(unit, type) {
    var pair = JOSA[type] || JOSA.eul;
    return unit + (UNIT_READ[unit] ? pair[0] : pair[1]);
  }

  function frac(w, n, d) { return { w: w, n: n, d: d }; }
  function toImproper(f) { return FC.toImproper(f); }
  function value(f) { return (f.w * f.d + f.n) / f.d; }
  function divNat(a, b) { return FR.simplify(frac(0, a, b)); }
  function divFracNat(f, n) {
    var imp = toImproper(f);
    var raw = frac(0, imp.n, imp.d * n);
    return { raw: raw, answer: FR.simplify(raw) };
  }

  var POOLS = {};
  function buildPool(kind) {
    var pool = [], a, b, d, n, m, w, q, r, f, res, i, m1, m2;

    if (kind === 'nat-unit-pic') {
      for (b = 2; b <= 9; b++) pool.push({ a: 1, b: b });
    } else if (kind === 'nat-proper-pic') {
      for (a = 2; a <= 4; a++) {
        for (b = a + 1; b <= 9; b++) if (FR.gcd(a, b) === 1) pool.push({ a: a, b: b });
      }
    } else if (kind === 'nat-proper') {
      for (a = 2; a <= 8; a++) {
        for (b = a + 1; b <= 9; b++) if (FR.gcd(a, b) === 1) pool.push({ a: a, b: b });
      }
    } else if (kind === 'nat-improper-pic') {
      for (b = 2; b <= 4; b++) {
        for (a = b + 1; a <= 10; a++) if (FR.gcd(a, b) === 1) pool.push({ a: a, b: b });
      }
    } else if (kind === 'nat-improper-frac') {
      for (b = 2; b <= 9; b++) {
        for (a = b + 1; a <= 4 * b; a++) if (FR.gcd(a, b) === 1) pool.push({ a: a, b: b });
      }
    } else if (kind === 'nat-improper') {
      for (b = 2; b <= 9; b++) {
        for (q = 1; q <= 4; q++) {
          for (r = 1; r < b; r++) {
            a = b * q + r;
            if (FR.gcd(a, b) === 1) pool.push({ a: a, b: b });
          }
        }
      }
    } else if (kind === 'fn-divisible-pic') {
      for (d = 3; d <= 9; d++) {
        for (n = 2; n <= 4; n++) {
          for (m = 1; m <= 4; m++) {
            a = n * m;
            if (a < d && FR.gcd(a, d) === 1) pool.push({ f: frac(0, a, d), n: n, m: m });
          }
        }
      }
    } else if (kind === 'fn-divisible') {
      m1 = []; m2 = [];
      for (d = 3; d <= 12; d++) {
        for (n = 2; n <= 4; n++) {
          for (m = 1; m <= 4; m++) {
            a = n * m;
            if (a < d && FR.gcd(a, d) === 1) {
              (m >= 2 ? m2 : m1).push({ f: frac(0, a, d), n: n, m: m });
            }
          }
        }
      }
      for (i = 0; i < m2.length; i++) pool.push(m2[i]);
      var stride = Math.max(1, Math.ceil((m1.length * 2) / Math.max(1, m2.length)));
      for (i = 0; i < m1.length; i += stride) pool.push(m1[i]);
    } else if (kind === 'fn-split-pic') {
      for (d = 2; d <= 9; d++) {
        for (n = 2; n <= 6; n++) {
          if (d * n > 18) continue;
          for (a = 1; a < d; a++) {
            if (FR.gcd(a, d) === 1 && FR.gcd(a, n) === 1) pool.push({ f: frac(0, a, d), n: n });
          }
        }
      }
    } else if (kind === 'fn-to-mul') {
      for (d = 2; d <= 12; d++) {
        for (a = 1; a < d; a++) {
          if (FR.gcd(a, d) !== 1) continue;
          for (n = 2; n <= 9; n++) pool.push({ f: frac(0, a, d), n: n });
        }
      }
    } else if (kind === 'fn-mul-plain') {
      for (d = 2; d <= 12; d++) {
        for (a = 1; a < d; a++) {
          if (FR.gcd(a, d) !== 1) continue;
          for (n = 2; n <= 9; n++) {
            if (d * n <= 36 && FR.gcd(a, n) === 1) pool.push({ f: frac(0, a, d), n: n });
          }
        }
      }
    } else if (kind === 'fn-mul-reduce') {
      for (d = 2; d <= 12; d++) {
        for (a = 1; a < d; a++) {
          if (FR.gcd(a, d) !== 1) continue;
          for (n = 2; n <= 9; n++) {
            if (d * n <= 36 && FR.gcd(a, n) > 1) pool.push({ f: frac(0, a, d), n: n });
          }
        }
      }
    } else if (kind === 'fn-improper') {
      for (d = 2; d <= 6; d++) {
        for (a = d + 1; a <= 3 * d && a <= 40; a++) {
          if (FR.gcd(a, d) !== 1) continue;
          for (n = 2; n <= 9; n++) {
            if (d * n <= 36) pool.push({ f: frac(0, a, d), n: n });
          }
        }
      }
    } else if (kind === 'mixed-to-improper' || kind === 'mixed-div' || kind === 'mixed-story') {
      for (w = 1; w <= 3; w++) {
        for (d = 2; d <= 6; d++) {
          for (a = 1; a < d; a++) {
            if (FR.gcd(a, d) !== 1 || w * d + a > 40) continue;
            for (n = 2; n <= 6; n++) {
              if (d * n <= 36) pool.push({ f: frac(w, a, d), n: n });
            }
          }
        }
      }
    } else {
      throw new Error('알 수 없는 문제 종류: ' + kind);
    }

    if (pool.length === 0) throw new Error('후보 풀이 비어 있습니다: ' + kind);
    return pool;
  }

  function getPool(kind) {
    if (!POOLS[kind]) POOLS[kind] = buildPool(kind);
    return POOLS[kind];
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.mode) obj.mode = 'pick';
    return obj;
  }

  function formatProblem(kind, item, r) {
    var ans, res, raw, imp, st, fact, q;

    if (kind === 'nat-unit-pic' || kind === 'nat-proper-pic' || kind === 'nat-proper') {
      ans = divNat(item.a, item.b);
      return finishProblem({
        kind: kind, mode: kind === 'nat-proper' ? 'pick' : 'play',
        a: item.a, b: item.b, expr: item.a + ' ÷ ' + item.b,
        question: item.a + ' ÷ ' + item.b + '의 몫을 분수로 나타내면?',
        answer: ans, answerText: FC.token(ans),
        draw: kind === 'nat-proper' ? undefined : { type: 'share', a: item.a, b: item.b },
        explain: item.a + ' ÷ ' + item.b + '의 몫은 ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'nat-improper-pic' || kind === 'nat-improper') {
      ans = divNat(item.a, item.b);
      return finishProblem({
        kind: kind, mode: kind === 'nat-improper-pic' ? 'play' : 'pick',
        a: item.a, b: item.b, expr: item.a + ' ÷ ' + item.b,
        question: item.a + ' ÷ ' + item.b + '의 몫을 대분수로 나타내면?',
        answer: ans, answerText: FC.token(ans),
        draw: kind === 'nat-improper-pic' ? { type: 'share', a: item.a, b: item.b } : undefined,
        explain: item.a + ' ÷ ' + item.b + ' = ' + item.a + '/' + item.b + ' = ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'nat-improper-frac') {
      ans = frac(0, item.a, item.b);
      return finishProblem({
        kind: kind, mode: 'pick', a: item.a, b: item.b,
        expr: item.a + ' ÷ ' + item.b,
        question: item.a + ' ÷ ' + item.b + '의 몫을 가분수로 나타내면?',
        answer: ans, answerText: FC.token(ans),
        explain: item.a + ' ÷ ' + item.b + '의 몫을 가분수로 나타내면 ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'fn-divisible-pic' || kind === 'fn-divisible') {
      ans = frac(0, item.m, item.f.d);
      return finishProblem({
        kind: kind, mode: kind === 'fn-divisible-pic' ? 'play' : 'pick',
        f: item.f, n: item.n, expr: FC.token(item.f) + ' ÷ ' + item.n,
        question: FC.token(item.f) + ' ÷ ' + item.n + '의 몫은?',
        answer: ans, answerText: FC.token(ans),
        draw: kind === 'fn-divisible-pic' ? { type: 'group', d: item.f.d, a: item.f.n, n: item.n, divisible: true } : undefined,
        explain: josaFrac(item.f, 'eul') + ' ' + item.n + '묶음으로 나누면 한 묶음은 ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'fn-split-pic') {
      ans = frac(0, item.f.n, item.f.d * item.n);
      var splitF = frac(0, item.f.n * item.n, item.f.d * item.n);
      return finishProblem({
        kind: kind, mode: 'play', f: item.f, n: item.n,
        expr: FC.token(item.f) + ' ÷ ' + item.n,
        question: FC.token(item.f) + ' ÷ ' + item.n + '의 몫은?',
        answer: ans, answerText: FC.token(ans),
        draw: { type: 'group', d: item.f.d, a: item.f.n, n: item.n, divisible: false },
        explain: josaFrac(item.f, 'eul') + ' ' + josaFrac(splitF, 'ro') + ' 쪼개 ' + item.n + '묶음으로 나누면 한 묶음은 ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'fn-to-mul') {
      ans = frac(0, 1, item.n);
      var eq = FC.token(item.f) + ' ÷ ' + item.n + ' = ' + FC.token(item.f) + ' × □';
      return finishProblem({
        kind: kind, mode: 'pick', f: item.f, n: item.n, expr: eq,
        question: eq + '에서 □는?',
        answer: ans, answerText: FC.token(ans),
        explain: '÷ ' + josaNum(item.n, 'eun') + ' × ' + josaFrac(ans, 'gwa') + ' 같으므로 □는 ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'fn-mul-plain' || kind === 'fn-mul-reduce' || kind === 'fn-improper') {
      res = divFracNat(item.f, item.n);
      raw = res.raw; ans = res.answer;
      var sameAsRaw = raw.n === ans.n && raw.d === ans.d && ans.w === 0;
      return finishProblem({
        kind: kind, mode: 'pick', f: item.f, n: item.n, raw: raw,
        expr: FC.token(item.f) + ' ÷ ' + item.n,
        question: FC.token(item.f) + ' ÷ ' + josaNum(item.n, 'eul') + ' 계산하면?',
        answer: ans, answerText: FC.token(ans),
        explain: FC.token(item.f) + ' ÷ ' + item.n + ' = ' + FC.token(item.f) + ' × 1/' + item.n + ' = ' +
          (sameAsRaw ? josaFrac(ans, 'ieyo') : FC.token(raw) + ' = ' + josaFrac(ans, 'ieyo')) + '.'
      });
    }
    if (kind === 'mixed-to-improper') {
      ans = toImproper(item.f);
      return finishProblem({
        kind: kind, mode: 'pick', f: item.f, n: item.n,
        expr: FC.token(item.f) + ' ÷ ' + item.n,
        question: '앞의 대분수를 가분수로 나타내면?',
        answer: ans, answerText: FC.token(ans),
        explain: josaFrac(item.f, 'eun') + ' ' + josaFrac(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'mixed-div' || kind === 'mixed-story') {
      imp = toImproper(item.f);
      res = divFracNat(item.f, item.n);
      raw = res.raw; ans = res.answer;
      var eqImp = FC.token(item.f) + ' ÷ ' + item.n + ' = ' + FC.token(imp) + ' × 1/' + item.n + ' = ';
      var tail = (raw.n === ans.n && raw.d === ans.d && ans.w === 0)
        ? josaFrac(ans, 'ieyo')
        : FC.token(raw) + ' = ' + josaFrac(ans, 'ieyo');
      if (kind === 'mixed-div') {
        return finishProblem({
          kind: kind, mode: 'pick', f: item.f, n: item.n, raw: raw,
          expr: FC.token(item.f) + ' ÷ ' + item.n,
          question: FC.token(item.f) + ' ÷ ' + josaNum(item.n, 'eul') + ' 계산하면?',
          answer: ans, answerText: FC.token(ans),
          explain: eqImp + tail + '.'
        });
      }
      st = pickOne(STORIES, r);
      if (st.holder === '도막') {
        fact = st.thing + ' ' + FC.token(item.f) + ' ' + josaUnit(st.unit, 'eul') + ' ' + st.holder + ' ' + item.n + '개로 똑같이 ' + st.verb;
        q = '한 도막은 몇 ' + st.unit + '일까요?';
      } else {
        fact = st.thing + ' ' + FC.token(item.f) + ' ' + josaUnit(st.unit, 'eul') + ' ' + st.holder + ' ' + item.n + '개에 똑같이 ' + st.verb;
        q = st.verb === '나눠요'
          ? '한 ' + josa(st.holder, 'eun') + ' 몇 ' + st.unit + '일까요?'
          : '한 ' + st.holder + '에 몇 ' + st.unit + '씩 담을까요?';
      }
      return finishProblem({
        kind: kind, mode: 'pick', f: item.f, n: item.n, raw: raw,
        fact: fact, expr: FC.token(item.f) + ' ÷ ' + item.n, question: q,
        answer: ans, answerText: FC.token(ans),
        explain: eqImp + tail + '.'
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), pool = getPool(kind);
    return formatProblem(kind, pickOne(pool, r), r);
  }

  function pickWrongs(ans, big, small, rng, opts) {
    var r = pickRng(rng), o = opts || {}, form = o.form || 'normal';
    var ansText = FC.token(ans), ansVal = value(ans);
    var bigList = [], smallList = [], notReduced = null;
    var usedTok = {}, usedVal = {};
    usedTok[ansText] = true;

    function pushCand(list, c) {
      if (!c || !c.f || c.f.d < 1) return false;
      var simp = FR.simplify(c.f);
      if (simp.d > 100) return false;
      if (form === 'mixed' && !(c.f.w >= 1 && c.f.n > 0 && c.f.n < c.f.d)) return false;
      if (form === 'improper' && !(c.f.w === 0 && c.f.n > c.f.d && c.f.n % c.f.d !== 0)) return false;
      var v = value(c.f), t = FC.token(c.f);
      if (!(v > 0) || usedTok[t]) return false;
      if (Math.abs(v - ansVal) < 1e-9) {
        if (c.mistake === 'not-reduced' && !notReduced) {
          notReduced = { text: t, mistake: 'not-reduced', value: c.f };
          usedTok[t] = true;
          return true;
        }
        return false;
      }
      var vk = v.toFixed(9);
      if (usedVal[vk]) return false;
      usedTok[t] = true;
      usedVal[vk] = true;
      list.push({ f: c.f, v: v, text: t, mistake: c.mistake });
      return true;
    }

    var i, c;
    for (i = 0; i < (big || []).length; i++) {
      c = big[i];
      if (!c || !c.f) continue;
      if (c.mistake === 'not-reduced') pushCand(bigList, c);
      else if (value(c.f) > ansVal + 1e-9) pushCand(bigList, c);
      else if (value(c.f) < ansVal - 1e-9) pushCand(smallList, c);
    }
    for (i = 0; i < (small || []).length; i++) {
      c = small[i];
      if (!c || !c.f) continue;
      if (c.mistake === 'not-reduced') pushCand(smallList, c);
      else if (value(c.f) < ansVal - 1e-9) pushCand(smallList, c);
      else if (value(c.f) > ansVal + 1e-9) pushCand(bigList, c);
    }

    if (notReduced && (bigList.length >= 1 || smallList.length >= 1)) {
      var sidePool = [];
      if (bigList.length >= 1) sidePool.push(bigList[0]);
      if (smallList.length >= 1) sidePool.push(smallList[0]);
      var other = pickOne(sidePool, r);
      return [notReduced, { text: other.text, mistake: other.mistake }];
    }

    // 모자라면 메움 (count-slip)
    var k, cand;
    if (form === 'improper') {
      for (k = 1; (bigList.length < 2 || smallList.length < 2) && k <= 12; k++) {
        if (bigList.length < 2 && (ans.n + k) % ans.d !== 0) {
          pushCand(bigList, { f: frac(0, ans.n + k, ans.d), mistake: 'count-slip' });
        }
        if (smallList.length < 2 && ans.n - k > ans.d && (ans.n - k) % ans.d !== 0) {
          pushCand(smallList, { f: frac(0, ans.n - k, ans.d), mistake: 'count-slip' });
        }
      }
      for (k = 1; smallList.length < 2 && k <= 6; k++) {
        cand = frac(0, ans.n * 2 - k, ans.d * 2);
        if (cand.n > cand.d && cand.n % cand.d !== 0) pushCand(smallList, { f: cand, mistake: 'count-slip' });
      }
    } else {
      if (ans.w === 0 && ans.n === 1) {
        if (ans.d >= 3) pushCand(bigList, { f: frac(0, 1, ans.d - 1), mistake: 'count-slip' });
        pushCand(smallList, { f: frac(0, 1, ans.d + 1), mistake: 'count-slip' });
        pushCand(smallList, { f: frac(0, 1, ans.d + 2), mistake: 'count-slip' });
      }
      for (k = 1; (bigList.length < 2 || smallList.length < 2) && k <= 10; k++) {
        if (bigList.length < 2) {
          pushCand(bigList, { f: FR.simplify(frac(ans.w, ans.n + k, Math.max(2, ans.d))), mistake: 'count-slip' });
        }
        if (smallList.length < 2 && ans.n - k >= 1) {
          pushCand(smallList, { f: FR.simplify(frac(ans.w, ans.n - k, Math.max(2, ans.d))), mistake: 'count-slip' });
        }
      }
      for (k = 1; smallList.length < 2 && k <= 10; k++) {
        pushCand(smallList, { f: FR.simplify(frac(ans.w, Math.max(1, ans.n), ans.d + k)), mistake: 'count-slip' });
      }
      for (k = 1; bigList.length < 2 && k <= 6; k++) {
        pushCand(bigList, { f: FR.simplify(frac(ans.w + k, ans.n, Math.max(2, ans.d))), mistake: 'count-slip' });
      }
    }

    var modes = [];
    if (bigList.length >= 2) modes.push(0);
    if (smallList.length >= 1 && bigList.length >= 1) modes.push(1);
    if (smallList.length >= 2) modes.push(2);
    var pos = pickOne(modes, r), picked;
    if (pos === 0) picked = [bigList[0], bigList[1]];
    else if (pos === 2) picked = [smallList[0], smallList[1]];
    else picked = [smallList[0], bigList[0]];
    return [{ text: picked[0].text, mistake: picked[0].mistake }, { text: picked[1].text, mistake: picked[1].mistake }];
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, big = [], small = [], opts = {};
    var ans = p.answer, a, b, d, n, q, rem, w, imp, useNR;

    if (k === 'nat-unit-pic') {
      big.push({ f: frac(p.b, 0, 1), mistake: 'swap' });
      if (p.b >= 3) big.push({ f: frac(0, 1, p.b - 1), mistake: 'count-slip' });
      small.push({ f: frac(0, 1, p.b + 1), mistake: 'count-slip' });
      small.push({ f: frac(0, 1, p.b + 2), mistake: 'count-slip' });
    } else if (k === 'nat-proper-pic' || k === 'nat-proper') {
      big.push({ f: FR.simplify(frac(0, p.b, p.a)), mistake: 'swap' });
      if (p.a + 1 < p.b) big.push({ f: FR.simplify(frac(0, p.a + 1, p.b)), mistake: 'one-more' });
      small.push({ f: FR.simplify(frac(0, p.a, p.a * p.b)), mistake: 'total-pieces' });
      if (p.a - 1 >= 1) small.push({ f: FR.simplify(frac(0, p.a - 1, p.b)), mistake: 'one-less' });
    } else if (k === 'nat-improper-pic' || k === 'nat-improper') {
      opts.form = 'mixed';
      q = ans.w; rem = ans.n; b = ans.d;
      big.push({ f: frac(q + 1, rem, b), mistake: 'whole-plus' });
      if (b - rem !== rem) big.push({ f: frac(q + 1, b - rem, b), mistake: 'rem-complement-up' });
      small.push({ f: FR.simplify(frac(q, rem, p.a)), mistake: 'rem-over-dividend' });
      if (q >= 2) small.push({ f: frac(q - 1, rem, b), mistake: 'whole-minus' });
      if (b - rem < rem) small.push({ f: frac(q, b - rem, b), mistake: 'rem-complement' });
    } else if (k === 'nat-improper-frac') {
      opts.form = 'improper';
      a = p.a; b = p.b;
      if ((a + 1) % b !== 0) big.push({ f: frac(0, a + 1, b), mistake: 'one-more' });
      big.push({ f: frac(0, a + b, b), mistake: 'mul-den' });
      if (a - 1 > b && (a - 1) % b !== 0) small.push({ f: frac(0, a - 1, b), mistake: 'one-less' });
      if (a - 2 > b && (a - 2) % b !== 0) small.push({ f: frac(0, a - 2, b), mistake: 'two-less' });
    } else if (k === 'fn-divisible-pic' || k === 'fn-divisible') {
      a = p.f.n; d = p.f.d; n = p.n;
      big.push({ f: FR.simplify(frac(0, a * n, d)), mistake: 'mul-num' });
      big.push({ f: frac(ans.n, 0, 1), mistake: 'quot-only' });
      big.push({ f: frac(0, a, d), mistake: 'keep-num' });
      small.push({ f: FR.simplify(frac(0, ans.n, d * n)), mistake: 'double' });
      if (ans.n >= 2) small.push({ f: frac(0, 1, d), mistake: 'unit-only' });
    } else if (k === 'fn-split-pic') {
      a = p.f.n; d = p.f.d; n = p.n;
      big.push({ f: FR.simplify(frac(0, a * n, d)), mistake: 'mul-num' });
      big.push({ f: frac(0, a * n, d * n), mistake: 'forgot-divide' });
      big.push({ f: frac(0, a, d), mistake: 'keep-num' });
      if (a >= 2) small.push({ f: frac(0, 1, d * n), mistake: 'unit-only' });
      small.push({ f: frac(0, a, d * n * n), mistake: 'double' });
    } else if (k === 'fn-to-mul') {
      a = p.f.n; d = p.f.d; n = p.n;
      big.push({ f: frac(n, 0, 1), mistake: 'mul-whole' });
      if (a >= 2) big.push({ f: FR.simplify(frac(0, a, n)), mistake: 'num-over-n' });
      small.push({ f: frac(0, 1, d * n), mistake: 'den-times' });
      small.push({ f: frac(0, 1, n + 1), mistake: 'unit-slip' });
    } else if (k === 'fn-mul-plain' || k === 'fn-mul-reduce' || k === 'fn-improper') {
      imp = toImproper(p.f); a = imp.n; d = imp.d; n = p.n;
      big.push({ f: FR.simplify(frac(0, a * n, d)), mistake: 'mul-num' });
      big.push({ f: FR.simplify(imp), mistake: 'keep-num' });
      small.push({ f: FR.simplify(frac(0, a, d * n * n)), mistake: 'double' });
      if (a >= 2) small.push({ f: FR.simplify(frac(0, 1, d * n)), mistake: 'unit-only' });
      useNR = p.raw && FR.gcd(p.raw.n, p.raw.d) > 1 && randInt(0, 2, r) === 0;
      if (useNR) big.push({ f: p.raw, mistake: 'not-reduced' });
    } else if (k === 'mixed-to-improper') {
      opts.form = 'improper';
      w = p.f.w; a = p.f.n; b = p.f.d;
      big.push({ f: frac(0, w * 10 + a, b), mistake: 'concat' });
      big.push({ f: frac(0, (w + 1) * b + a, b), mistake: 'whole-slip' });
      if (w + a > b) small.push({ f: frac(0, w + a, b), mistake: 'add-whole' });
      if (w * b - a > b) small.push({ f: frac(0, w * b - a, b), mistake: 'forgot-num' });
      if (w * b + a - 1 > b) small.push({ f: frac(0, w * b + a - 1, b), mistake: 'count-slip' });
    } else if (k === 'mixed-div' || k === 'mixed-story') {
      w = p.f.w; a = p.f.n; b = p.f.d; n = p.n; imp = toImproper(p.f);
      big.push({ f: FR.simplify(frac(w, a, b * n)), mistake: 'frac-only' });
      big.push({ f: FR.simplify(imp), mistake: 'keep-num' });
      small.push({ f: FR.simplify(frac(0, a, b * n)), mistake: 'drop-whole' });
      small.push({ f: FR.simplify(frac(0, imp.n, b * n * n)), mistake: 'double' });
      useNR = p.raw && FR.gcd(p.raw.n, p.raw.d) > 1 && randInt(0, 2, r) === 0;
      if (useNR) big.push({ f: p.raw, mistake: 'not-reduced' });
    }
    return pickWrongs(ans, big, small, r, opts);
  }

  function hintFor(mistake, p) {
    if (mistake === 'mul-whole' && p && p.kind === 'fn-to-mul') return '하나를 ' + p.n + '등분해서 떠올려 봐요';
    if (mistake === 'mul-whole' && p && p.n) {
      return '× ' + josaNum(p.n, 'i') + ' 아니라 × 1/' + p.n + '이에요';
    }
    var entry = HINTS[mistake];
    if (!entry) return '다시 생각해 봐요';
    return (p && p.draw) ? entry.pic : entry.plain;
  }

  function probKey(p) {
    return p.expr || '';
  }

  function makeUnique(kind, seen, r, filterFn) {
    var pool = getPool(kind), items = filterFn ? pool.filter(filterFn) : pool, i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = formatProblem(kind, pickOne(items, r), r);
      k = probKey(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    for (i = 0; i < items.length; i++) {
      p = formatProblem(kind, items[i], r);
      k = probKey(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    seen[k] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, kinds, i, k;
    if (lab === 7) {
      kinds = PRACTICE_KINDS;
    } else if (lab === 4) {
      kinds = shuffle(LAB_KINDS[4], r);
      for (i = 0; i < kinds.length; i++) {
        k = kinds[i];
        out.push(makeUnique(k, seen, r, k === 'fn-divisible-pic' ? function (it) { return it.f.d * it.n <= 18; } : null));
      }
      return out;
    } else if (lab === 5) {
      kinds = ['fn-to-mul', 'fn-mul-plain', randInt(0, 1, r) === 0 ? 'fn-mul-reduce' : 'fn-improper'];
    } else {
      kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    }
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  global.FracDivCore = {
    LAB_KINDS: LAB_KINDS,
    PRACTICE_KINDS: PRACTICE_KINDS,
    STORIES: STORIES,
    HINTS: HINTS,
    UNIT_READ: UNIT_READ,
    randInt: randInt,
    josa: josa,
    josaNum: josaNum,
    josaFrac: josaFrac,
    value: value,
    divNat: divNat,
    divFracNat: divFracNat,
    toImproper: toImproper,
    pickWrongs: pickWrongs,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FracDivCore;
})(typeof window !== 'undefined' ? window : globalThis);
