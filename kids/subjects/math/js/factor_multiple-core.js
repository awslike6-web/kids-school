// 초등 5학년 1학기 '2. 약수와 배수' 순수 계산 (FactorMultCore, docs/math_5-1_factor_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  // 6~60, 공약수 3개 이상(gcd 합성수), 배수 쌍 4/24(<=1/4)
  var GCD_PAIRS = [
    [8, 12], [8, 20], [12, 18], [12, 20], [12, 30], [12, 42],
    [15, 45], [16, 24], [16, 40], [18, 24], [18, 27], [18, 36],
    [20, 28], [20, 30], [24, 36], [24, 40], [24, 48], [27, 36],
    [28, 42], [30, 45], [32, 48], [36, 48], [12, 24], [40, 56]
  ];

  // 2~12, lcm<=72: 서로소 12 + 배수 6 + 일반 9 = 27쌍
  var LCM_PAIRS = [
    [2, 3], [2, 5], [3, 4], [3, 5], [3, 7], [4, 5],
    [4, 7], [5, 6], [5, 7], [7, 8], [5, 9], [8, 9],
    [2, 6], [3, 9], [4, 8], [4, 12], [5, 10], [6, 12],
    [4, 6], [4, 10], [6, 8], [6, 9], [6, 10], [8, 10],
    [8, 12], [9, 12], [10, 12]
  ];

  var STORIES = {
    gcd: [
      { pairs: [[12, 18], [18, 24], [24, 36], [16, 24]], fact: function (a, b) { return '사탕 ' + a + '개, 초콜릿 ' + b + '개를 남김없이 똑같이 나눠요'; }, q: '가능한 한 많은 친구에게 주면 몇 명?' },
      { pairs: [[12, 20], [18, 30], [24, 40], [20, 30]], fact: function (a, b) { return '공책 ' + a + '권, 연필 ' + b + '자루를 남김없이 똑같이 나눠요'; }, q: '가능한 한 많은 모둠에 주면 몇 모둠?' },
      { pairs: [[16, 24], [24, 32], [28, 42], [12, 30]], fact: function (a, b) { return '장미 ' + a + '송이, 튤립 ' + b + '송이를 남김없이 똑같이 꽂아요'; }, q: '가능한 한 많은 꽃병에 꽂으면 몇 병?' },
      { pairs: [[18, 27], [24, 36], [32, 48], [20, 28]], fact: function (a, b) { return '구슬 ' + a + '개, 딱지 ' + b + '장을 남김없이 똑같이 나눠요'; }, q: '가능한 한 많은 상자에 담으면 몇 상자?' }
    ],
    lcm: [
      { pairs: [[4, 6], [6, 8], [6, 9], [8, 12]], fact: function (a, b) { return '버스는 ' + a + '분, 지하철은 ' + b + '분마다 떠나요'; }, q: '다시 함께 떠나는 때는 몇 분 뒤?' },
      { pairs: [[3, 4], [4, 5], [5, 6], [6, 10]], fact: function (a, b) { return '파란 불은 ' + a + '초, 노란 불은 ' + b + '초마다 켜져요'; }, q: '다시 함께 켜지는 때는 몇 초 뒤?' },
      { pairs: [[3, 5], [4, 6], [6, 8], [4, 10]], fact: function (a, b) { return '큰 시계는 ' + a + '분, 작은 시계는 ' + b + '분마다 울려요'; }, q: '다시 함께 울리는 때는 몇 분 뒤?' },
      { pairs: [[3, 7], [4, 7], [5, 7], [6, 9]], fact: function (a, b) { return '빵집은 ' + a + '일, 서점은 ' + b + '일마다 쉬어요'; }, q: '다시 같은 날 쉬는 때는 며칠 뒤?' }
    ]
  };

  var LAB_KINDS = {
    1: ['factor-divide', 'factor-pick', 'factor-list'],
    2: ['multiple-nth', 'multiple-pick', 'multiple-count'],
    3: ['relation-mul', 'relation-pair', 'relation-say'],
    4: ['cf-count', 'gcd-find', 'gcd-plain'],
    5: ['cm-first', 'lcm-find', 'cm-nth'],
    6: ['gcd-story', 'lcm-story', 'which-tool']
  };

  var HINTS = {
    'pairs-count': '짝의 두 수를 모두 세요',
    'miss-ends': '1과 자기 자신도 약수예요',
    'near-miss': '나누어떨어지는지 봐요',
    'multiple-confuse': '약수는 그 수보다 크지 않아요',
    'miss-one': '1도 공약수예요',
    'swap-one': '약수가 아닌 수가 끼어 있어요',
    'off-by-one': '몇 번째인지 세어요',
    'factor-confuse': '배수는 그 수보다 작지 않아요',
    'add-confuse': '더하기가 아니라 몇 배예요',
    'upper-include': '상한을 넘지 않게 세요',
    'count-slip': '다시 세어 봐요',
    'swap': '큰 수가 배수, 작은 수가 약수',
    'not-related': '나누어떨어지는지 봐요',
    'share-factor': '큰 수가 작은 수로 나누어떨어지나요',
    'not-greatest': '가장 큰 공약수예요',
    'small-as-gcd': '두 수를 모두 나누는지 봐요',
    'lcm-confuse': '공약수는 작은 수보다 클 수 없어요',
    'product': '곱보다 작은 공배수가 있나 봐요',
    'gcd-confuse': '공배수는 큰 수보다 작을 수 없어요',
    'second-common': '가장 작은 공배수예요',
    'big-as-lcm': '작은 수로도 나누어떨어지나 봐요',
    'tool-swap': '나누기인지 만나기인지 봐요',
    'not-all': '아직 나누어 볼 수가 남았어요'
  };

  var DIVIDE_POOL = [12, 14, 15, 18, 20, 21, 22, 24, 26, 27, 28, 30, 32, 33, 34, 35];
  var UPPERS = [30, 40, 50, 60, 70, 80, 90, 100];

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

  function factorsOf(n) {
    var low = [], high = [], d;
    for (d = 1; d * d <= n; d++) {
      if (n % d === 0) {
        low.push(d);
        if (d * d !== n) high.push(n / d);
      }
    }
    for (d = high.length - 1; d >= 0; d--) low.push(high[d]);
    return low;
  }
  function multiplesOf(a, count) {
    var out = [], i;
    for (i = 1; i <= count; i++) out.push(a * i);
    return out;
  }
  function gcd(a, b) {
    var t;
    a = Math.abs(a | 0); b = Math.abs(b | 0);
    while (b !== 0) { t = a % b; a = b; b = t; }
    return a;
  }
  function lcm(a, b) { return (a / gcd(a, b)) * b; }
  function isFactor(d, n) { return d >= 1 && n >= 1 && n % d === 0; }
  function isMultiple(m, a) { return a >= 1 && m >= a && m % a === 0; }

  function numWrongs(ans, cands, rng, opts) {
    var r = pickRng(rng), o = opts || {}, lo = o.lo !== undefined ? o.lo : 1, hi = o.hi !== undefined ? o.hi : 100;
    var unit = o.unit || '', smalls = [], bigs = [], seen = {}, i, c, v;
    seen[ans] = true;
    for (i = 0; i < cands.length; i++) {
      c = cands[i];
      if (c && c.v >= lo && c.v <= hi && !seen[c.v]) {
        seen[c.v] = true;
        if (c.v < ans) smalls.push(c); else bigs.push(c);
      }
    }
    var fb = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5];
    for (i = 0; i < fb.length; i++) {
      v = ans + fb[i];
      if (v >= lo && v <= hi && !seen[v]) {
        seen[v] = true;
        if (v < ans) smalls.push({ v: v, m: 'count-slip' }); else bigs.push({ v: v, m: 'count-slip' });
      }
    }
    var modes = [];
    if (smalls.length >= 1 && bigs.length >= 1) modes.push('mid');
    if (bigs.length >= 2) modes.push('low');
    if (smalls.length >= 2) modes.push('high');
    var mode = pickOne(modes, r), picked;
    if (mode === 'low') picked = [bigs[0], bigs[1]];
    else if (mode === 'high') picked = [smalls[0], smalls[1]];
    else picked = [smalls[0], bigs[0]];
    return [{ text: picked[0].v + unit, mistake: picked[0].m }, { text: picked[1].v + unit, mistake: picked[1].m }];
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.mode) obj.mode = 'pick';
    return obj;
  }

  function pickComposite(lo, hi, maxLen, r) {
    var i, n, f;
    for (i = 0; i < MAX_TRIES; i++) {
      n = randInt(lo, hi, r);
      f = factorsOf(n);
      if (f.length >= 4 && (!maxLen || f.length <= maxLen)) return n;
    }
    return 18;
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), n, f, d, a, b, k, upper, ans, pair, g, L, cf, st, i, c, prod, roll, sub, oth;

    if (kind === 'factor-divide') {
      n = pickOne(DIVIDE_POOL, r);
      f = factorsOf(n);
      ans = f.length + '개';
      return finishProblem({
        kind: kind, mode: 'play', n: n,
        fact: josaNum(n, 'eul') + ' 똑같이 나눌 수 있는 수를 찾아요',
        question: n + '의 약수는 모두 몇 개예요?',
        answerText: ans,
        explain: n + '의 약수는 ' + f.join(', ') + '이므로 모두 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'factor-pick') {
      n = pickComposite(6, 50, 12, r);
      f = factorsOf(n);
      d = f[randInt(1, f.length - 2, r)];
      return finishProblem({
        kind: kind, mode: 'pick', n: n, d: d,
        question: n + '의 약수는 어느 것일까요?',
        answerText: String(d),
        explain: n + ' ÷ ' + d + ' = ' + josaNum(n / d, 'ro') + ' 나누어떨어지므로 ' + josaNum(d, 'eun') + ' ' + n + '의 약수예요.'
      });
    }
    if (kind === 'factor-list') {
      n = pickComposite(12, 36, 8, r);
      f = factorsOf(n);
      ans = f.join(', ');
      return finishProblem({
        kind: kind, mode: 'pick', column: true, n: n,
        question: n + '의 약수를 바르게 늘어놓은 것은?',
        answerText: ans,
        explain: n + '의 약수는 1과 자기 자신을 포함해 ' + josa(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'multiple-nth') {
      a = randInt(3, 12, r);
      k = randInt(4, Math.min(10, Math.floor(100 / a)), r);
      ans = a * k;
      return finishProblem({
        kind: kind, mode: 'pick', a: a, k: k,
        rows: [{ label: a + '의 배수', nums: multiplesOf(a, 3) }],
        question: a + '의 배수 중 ' + k + '번째 수는?',
        answerText: String(ans),
        explain: a + '의 ' + k + '번째 배수는 ' + a + ' × ' + k + ' = ' + josaNum(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'multiple-pick') {
      a = randInt(3, 12, r);
      k = randInt(2, Math.min(8, Math.floor(100 / a)), r);
      ans = a * k;
      return finishProblem({
        kind: kind, mode: 'pick', a: a, k: k,
        question: a + '의 배수는 어느 것일까요?',
        answerText: String(ans),
        explain: a + ' × ' + k + ' = ' + ans + '이므로 ' + josaNum(ans, 'eun') + ' ' + a + '의 배수예요.'
      });
    }
    if (kind === 'multiple-count') {
      for (i = 0; i < MAX_TRIES; i++) {
        upper = pickOne(UPPERS, r);
        a = randInt(3, 12, r);
        ans = Math.floor(upper / a);
        if (upper % a !== 0 && ans >= 3 && ans <= 12) break;
      }
      if (upper % a === 0 || ans < 3 || ans > 12) { upper = 50; a = 8; ans = 6; }
      return finishProblem({
        kind: kind, mode: 'pick', a: a, upper: upper, count: ans,
        question: '1부터 ' + upper + '까지 수 중 ' + a + '의 배수는 몇 개?',
        answerText: ans + '개',
        explain: upper + ' ÷ ' + a + ' = ' + ans + '…' + (upper % a) + '이므로 ' + a + '의 배수는 ' + josa(ans + '개', 'ieyo') + '.'
      });
    }
    if (kind === 'relation-mul') {
      a = randInt(2, 11, r);
      b = randInt(a + 1, 12, r);
      prod = a * b;
      roll = randInt(0, 7, r);
      if (roll < 3) {
        return finishProblem({
          kind: kind, mode: 'pick', a: a, b: b, order: ['약수', '배수', '둘 다 아니에요'],
          fact: a + ' × ' + b + ' = ' + prod,
          question: josaNum(prod, 'eun') + ' ' + a + '의 무엇일까요?',
          answerText: '배수',
          explain: a + '에 ' + josaNum(b, 'eul') + ' 곱하면 ' + prod + '이므로 ' + josaNum(prod, 'eun') + ' ' + a + '의 배수예요.'
        });
      }
      if (roll < 6) {
        return finishProblem({
          kind: kind, mode: 'pick', a: a, b: b, order: ['약수', '배수', '둘 다 아니에요'],
          fact: a + ' × ' + b + ' = ' + prod,
          question: josaNum(a, 'eun') + ' ' + prod + '의 무엇일까요?',
          answerText: '약수',
          explain: josaNum(prod, 'eun') + ' ' + josaNum(a, 'ro') + ' 나누어떨어지므로 ' + josaNum(a, 'eun') + ' ' + prod + '의 약수예요.'
        });
      }
      for (i = 0; i < MAX_TRIES; i++) {
        c = randInt(3, 11, r);
        if (c !== a && c !== b && prod % c !== 0) break;
      }
      if (prod % c === 0) c = 11;
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b, c: c, order: ['약수', '배수', '둘 다 아니에요'],
        fact: a + ' × ' + b + ' = ' + prod,
        question: josaNum(prod, 'eun') + ' ' + c + '의 무엇일까요?',
        answerText: '둘 다 아니에요',
        explain: josaNum(prod, 'eun') + ' ' + josaNum(c, 'ro') + ' 나누어떨어지지 않으므로 약수도 배수도 아닌 수예요.'
      });
    }
    if (kind === 'relation-pair') {
      a = randInt(2, 12, r);
      k = randInt(2, Math.min(5, Math.floor(60 / a)), r);
      b = a * k;
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b,
        question: '약수와 배수의 관계인 두 수는?',
        answerText: josaNum(a, 'gwa') + ' ' + b,
        explain: josaNum(b, 'eun') + ' ' + josaNum(a, 'ro') + ' 나누어떨어지므로 약수와 배수의 관계예요.'
      });
    }
    if (kind === 'relation-say') {
      if (randInt(0, 3, r) === 0) {
        a = randInt(4, 12, r);
        b = a * randInt(2, 4, r) + randInt(1, a - 1, r);
        sub = randInt(0, 1, r) === 0 ? a : b;
        oth = sub === a ? b : a;
        return finishProblem({
          kind: kind, mode: 'pick', column: true, a: a, b: b, sub: sub, oth: oth, related: false,
          question: josaNum(a, 'gwa') + ' ' + b + '에 대해 바른 말은?',
          answerText: josaNum(a, 'gwa') + ' ' + josaNum(b, 'eun') + ' 약수와 배수 사이가 아니에요',
          explain: josaNum(b, 'eun') + ' ' + josaNum(a, 'ro') + ' 나누어떨어지지 않으므로 약수와 배수 사이가 아니에요.'
        });
      }
      a = randInt(3, 12, r);
      b = a * randInt(2, 5, r);
      sub = randInt(0, 1, r) === 0 ? a : b;
      oth = sub === a ? b : a;
      return finishProblem({
        kind: kind, mode: 'pick', column: true, a: a, b: b, sub: sub, oth: oth, related: true,
        question: josaNum(a, 'gwa') + ' ' + b + '에 대해 바른 말은?',
        answerText: josaNum(sub, 'eun') + ' ' + oth + '의 ' + (sub === a ? '약수예요' : '배수예요'),
        explain: sub === a
          ? josaNum(b, 'eun') + ' ' + josaNum(a, 'ro') + ' 나누어떨어지므로 ' + josaNum(a, 'eun') + ' ' + b + '의 약수예요.'
          : josaNum(b, 'eun') + ' ' + a + '의 ' + (b / a) + '배이므로 ' + josaNum(b, 'eun') + ' ' + a + '의 배수예요.'
      });
    }
    if (kind === 'cf-count' || kind === 'gcd-find' || kind === 'gcd-plain') {
      var gPool = kind === 'gcd-plain'
        ? GCD_PAIRS.filter(function (pr) { return pr[1] <= 24; })
        : GCD_PAIRS;
      pair = pickOne(gPool, r);
      a = pair[0]; b = pair[1]; g = gcd(a, b); cf = factorsOf(g);
      if (kind === 'cf-count') {
        return finishProblem({
          kind: kind, mode: 'pick', a: a, b: b, g: g, cfCount: cf.length,
          rows: [{ label: a + '의 약수', nums: factorsOf(a) }, { label: b + '의 약수', nums: factorsOf(b) }],
          highlight: cf, mark: g,
          question: josaNum(a, 'gwa') + ' ' + b + '의 공약수는 모두 몇 개?',
          answerText: cf.length + '개',
          explain: josaNum(a, 'gwa') + ' ' + b + '의 공약수는 ' + cf.join(', ') + '이므로 ' + josa(cf.length + '개', 'ieyo') + '.'
        });
      }
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b, g: g, cf: cf,
        rows: kind === 'gcd-find' ? [{ label: a + '의 약수', nums: factorsOf(a) }, { label: b + '의 약수', nums: factorsOf(b) }] : undefined,
        highlight: kind === 'gcd-find' ? cf : undefined,
        mark: kind === 'gcd-find' ? g : undefined,
        question: josaNum(a, 'gwa') + ' ' + b + '의 최대공약수는?',
        answerText: String(g),
        explain: josaNum(a, 'gwa') + ' ' + b + '의 공약수 ' + cf.join(', ') + ' 중 가장 큰 수는 ' + josaNum(g, 'ieyo') + '.'
      });
    }
    if (kind === 'cm-first' || kind === 'lcm-find') {
      var lPool = kind === 'cm-first'
        ? LCM_PAIRS.filter(function (pr) { return lcm(pr[0], pr[1]) <= pr[1] * 8; })
        : LCM_PAIRS;
      pair = pickOne(lPool, r);
      a = pair[0]; b = pair[1]; L = lcm(a, b);
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b, lcmVal: L,
        rows: kind === 'cm-first' ? [{ label: b + '의 배수', nums: multiplesOf(b, 8) }] : undefined,
        highlight: kind === 'cm-first' ? [L] : undefined,
        mark: kind === 'cm-first' ? L : undefined,
        question: kind === 'cm-first'
          ? josaNum(a, 'gwa') + ' ' + b + '의 공배수 중 가장 작은 수는?'
          : josaNum(a, 'gwa') + ' ' + b + '의 최소공배수는?',
        answerText: String(L),
        explain: b + '의 배수 중 ' + josaNum(a, 'ro') + ' 나누어떨어지는 첫 수는 ' + josaNum(L, 'ieyo') + '.'
      });
    }
    if (kind === 'cm-nth') {
      pair = pickOne(LCM_PAIRS.filter(function (pr) { return lcm(pr[0], pr[1]) <= 24; }), r);
      a = pair[0]; b = pair[1]; L = lcm(a, b);
      k = randInt(2, Math.min(4, Math.floor(100 / L)), r);
      ans = L * k;
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b, lcmVal: L, k: k,
        question: josaNum(a, 'gwa') + ' ' + b + '의 공배수 중 ' + k + '번째로 작은 수는?',
        answerText: String(ans),
        explain: josaNum(a, 'gwa') + ' ' + b + '의 최소공배수 ' + L + '의 ' + k + '배는 ' + josaNum(ans, 'ieyo') + '.'
      });
    }
    if (kind === 'gcd-story') {
      st = pickOne(STORIES.gcd, r);
      pair = pickOne(st.pairs, r);
      a = pair[0]; b = pair[1]; g = gcd(a, b); cf = factorsOf(g);
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b, g: g, cf: cf,
        fact: st.fact(a, b), question: st.q, answerText: String(g),
        explain: josaNum(a, 'gwa') + ' ' + b + '의 최대공약수를 구하면 ' + josaNum(g, 'ieyo') + '.'
      });
    }
    if (kind === 'lcm-story') {
      st = pickOne(STORIES.lcm, r);
      pair = pickOne(st.pairs, r);
      a = pair[0]; b = pair[1]; L = lcm(a, b);
      return finishProblem({
        kind: kind, mode: 'pick', a: a, b: b, lcmVal: L,
        fact: st.fact(a, b), question: st.q, answerText: String(L),
        explain: josaNum(a, 'gwa') + ' ' + b + '의 최소공배수를 구하면 ' + josaNum(L, 'ieyo') + '.'
      });
    }
    if (kind === 'which-tool') {
      var tools = [
        { q: '가능한 한 많은 친구에게 똑같이 나누려면?', a: '최대공약수', ex: '똑같이 나누는 가장 큰 수는 최대공약수예요.' },
        { q: '처음으로 다시 함께 떠나는 때는?', a: '최소공배수', ex: '처음으로 다시 만나는 때는 최소공배수예요.' },
        { q: '함께 떠나는 때를 모두 찾으려면?', a: '공배수', ex: '함께 만나는 때를 모두 찾으면 공배수예요.' }
      ];
      st = pickOne(tools, r);
      return finishProblem({
        kind: kind, mode: 'pick', order: ['최대공약수', '최소공배수', '공배수'],
        question: st.q, answerText: st.a, explain: st.ex
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function sortNums(arr) { return arr.slice().sort(function (x, y) { return x - y; }); }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, cands = [], out = [], used = {}, i, v, f, cf, L, g;

    if (k === 'factor-divide') {
      f = factorsOf(p.n);
      cands.push({ v: Math.floor(f.length / 2), m: 'pairs-count' });
      if (f.length - 2 >= 1) cands.push({ v: f.length - 2, m: 'miss-ends' });
      return numWrongs(f.length, cands, r, { lo: 1, hi: 12, unit: '개' });
    }
    if (k === 'factor-pick') {
      f = factorsOf(p.n);
      for (i = 1; i < f.length; i++) {
        if (f[i] + 1 <= 100 && !isFactor(f[i] + 1, p.n)) { v = f[i] + 1; break; }
        if (f[i] - 1 >= 2 && !isFactor(f[i] - 1, p.n)) { v = f[i] - 1; break; }
      }
      if (v) { used[v] = true; out.push({ text: String(v), mistake: 'near-miss' }); }
      if (p.n * 2 <= 100 && !isFactor(p.n * 2, p.n)) {
        used[p.n * 2] = true;
        out.push({ text: String(p.n * 2), mistake: 'multiple-confuse' });
      }
      for (v = 2; out.length < 2 && v <= 100; v++) {
        if (!isFactor(v, p.n) && !used[v]) {
          used[v] = true;
          out.push({ text: String(v), mistake: out.length === 0 ? 'near-miss' : 'multiple-confuse' });
        }
      }
      return out;
    }
    if (k === 'factor-list') {
      f = factorsOf(p.n);
      var nonFacs = [], swapRow, missRow, idx;
      for (v = 2; v <= p.n + 5 && nonFacs.length < 6; v++) if (!isFactor(v, p.n)) nonFacs.push(v);
      nonFacs = shuffle(nonFacs, r);
      idx = randInt(1, f.length - 2, r);
      swapRow = f.slice(); swapRow[idx] = nonFacs[0];
      missRow = randInt(0, 1, r) === 0 ? f.slice(1) : f.slice(0, f.length - 1);
      missRow.push(nonFacs[1] !== nonFacs[0] ? nonFacs[1] : nonFacs[2]);
      return [
        { text: sortNums(swapRow).join(', '), mistake: 'swap-one' },
        { text: sortNums(missRow).join(', '), mistake: 'miss-ends' }
      ];
    }
    if (k === 'multiple-nth') {
      var ansN = p.a * p.k;
      cands.push({ v: p.a * (p.k - 1), m: 'off-by-one' });
      cands.push({ v: p.a * (p.k + 1), m: 'off-by-one' });
      cands.push({ v: p.a * (p.k + 2), m: 'off-by-one' });
      cands.push({ v: p.a * (p.k - 2), m: 'off-by-one' });
      return numWrongs(ansN, cands, r, { lo: 1, hi: 100, unit: '' });
    }
    if (k === 'multiple-pick') {
      f = factorsOf(p.a);
      if (f.length > 2) {
        v = f[randInt(1, f.length - 2, r)];
        used[v] = true; out.push({ text: String(v), mistake: 'factor-confuse' });
      } else {
        for (i = 1; i <= 3; i++) {
          if (!isMultiple(p.a + i, p.a)) {
            used[p.a + i] = true; out.push({ text: String(p.a + i), mistake: 'add-confuse' }); break;
          }
        }
      }
      var ansM = p.a * p.k, deltas = [1, -1, 2, -2, 3];
      for (i = 0; i < deltas.length && out.length < 2; i++) {
        v = ansM + deltas[i];
        if (v >= 1 && v <= 100 && !isMultiple(v, p.a) && !used[v]) {
          used[v] = true; out.push({ text: String(v), mistake: 'near-miss' });
        }
      }
      for (v = 1; out.length < 2 && v <= 100; v++) {
        if (!isMultiple(v, p.a) && !used[v]) { used[v] = true; out.push({ text: String(v), mistake: 'near-miss' }); }
      }
      return out;
    }
    if (k === 'multiple-count') {
      cands.push({ v: p.count + 1, m: 'upper-include' });
      cands.push({ v: p.count - 1, m: 'count-slip' });
      cands.push({ v: p.count + 2, m: 'count-slip' });
      return numWrongs(p.count, cands, r, { lo: 1, hi: 20, unit: '개' });
    }
    if (k === 'relation-mul') {
      if (p.answerText === '배수') return [{ text: '약수', mistake: 'swap' }, { text: '둘 다 아니에요', mistake: 'not-related' }];
      if (p.answerText === '약수') return [{ text: '배수', mistake: 'swap' }, { text: '둘 다 아니에요', mistake: 'not-related' }];
      return [{ text: '약수', mistake: 'not-related' }, { text: '배수', mistake: 'not-related' }];
    }
    if (k === 'relation-pair') {
      var sf = null, nm = null, x, y;
      for (x = 4; x <= 18 && !sf; x++) {
        for (y = x + 2; y <= 30 && !sf; y++) {
          if (gcd(x, y) > 1 && y % x !== 0) sf = josaNum(x, 'gwa') + ' ' + y;
        }
      }
      for (x = p.a; x <= 20 && !nm; x++) {
        for (y = p.b - 2; y <= p.b + 5 && !nm; y++) {
          if (y > x && y % x !== 0 && (josaNum(x, 'gwa') + ' ' + y) !== sf) nm = josaNum(x, 'gwa') + ' ' + y;
        }
      }
      return [{ text: sf, mistake: 'share-factor' }, { text: nm, mistake: 'near-miss' }];
    }
    if (k === 'relation-say') {
      if (!p.related) {
        return [
          { text: josaNum(p.sub, 'eun') + ' ' + p.oth + '의 약수예요', mistake: 'not-related' },
          { text: josaNum(p.sub, 'eun') + ' ' + p.oth + '의 배수예요', mistake: 'not-related' }
        ];
      }
      return [
        { text: josaNum(p.sub, 'eun') + ' ' + p.oth + '의 ' + (p.sub === p.a ? '배수예요' : '약수예요'), mistake: 'swap' },
        { text: josaNum(p.a, 'gwa') + ' ' + josaNum(p.b, 'eun') + ' 약수와 배수 사이가 아니에요', mistake: 'not-related' }
      ];
    }
    if (k === 'cf-count') {
      cands.push({ v: p.cfCount - 1, m: 'miss-one' });
      cands.push({ v: p.cfCount + 1, m: 'count-slip' });
      cands.push({ v: p.cfCount + 2, m: 'count-slip' });
      return numWrongs(p.cfCount, cands, r, { lo: 1, hi: 12, unit: '개' });
    }
    if (k === 'gcd-find' || k === 'gcd-plain') {
      cf = p.cf;
      for (i = cf.length - 2; i >= 1; i--) { cands.push({ v: cf[i], m: 'not-greatest' }); break; }
      if (p.a !== p.g) cands.push({ v: p.a, m: 'small-as-gcd' });
      L = lcm(p.a, p.b);
      if (L <= 100 && L !== p.g) cands.push({ v: L, m: 'lcm-confuse' });
      return numWrongs(p.g, cands, r, { lo: 1, hi: 100, unit: '' });
    }
    if (k === 'cm-first' || k === 'lcm-find') {
      L = p.lcmVal; g = gcd(p.a, p.b);
      if (p.a * p.b !== L && p.a * p.b <= 100) cands.push({ v: p.a * p.b, m: 'product' });
      if (g !== 1) cands.push({ v: g, m: 'gcd-confuse' });
      if (2 * L <= 100) cands.push({ v: 2 * L, m: 'second-common' });
      if (p.b !== L) cands.push({ v: p.b, m: 'big-as-lcm' });
      return numWrongs(L, cands, r, { lo: 1, hi: 100, unit: '' });
    }
    if (k === 'cm-nth') {
      L = p.lcmVal;
      cands.push({ v: L * (p.k - 1), m: 'off-by-one' });
      cands.push({ v: L * (p.k + 1), m: 'off-by-one' });
      cands.push({ v: L * (p.k + 2), m: 'off-by-one' });
      return numWrongs(L * p.k, cands, r, { lo: 1, hi: 100, unit: '' });
    }
    if (k === 'gcd-story') {
      cf = p.cf;
      for (i = cf.length - 2; i >= 1; i--) { cands.push({ v: cf[i], m: 'not-greatest' }); break; }
      return numWrongs(p.g, cands, r, { lo: 1, hi: Math.min(p.a, p.b) - 1, unit: '' });
    }
    if (k === 'lcm-story') {
      L = p.lcmVal; g = gcd(p.a, p.b);
      if (2 * L <= 100) cands.push({ v: 2 * L, m: 'second-common' });
      if (g !== 1) cands.push({ v: g, m: 'tool-swap' });
      if (p.a * p.b !== L && p.a * p.b <= 100) cands.push({ v: p.a * p.b, m: 'product' });
      return numWrongs(L, cands, r, { lo: 1, hi: 100, unit: '' });
    }
    if (k === 'which-tool') {
      var all = ['최대공약수', '최소공배수', '공배수'];
      for (i = 0; i < all.length; i++) if (all[i] !== p.answerText) out.push({ text: all[i], mistake: 'tool-swap' });
      return out;
    }
    return [];
  }

  function hintFor(mistake, p) {
    if (mistake === 'swap' && p && p.kind === 'relation-mul') return '누가 누구를 나누는지 봐요';
    if (mistake === 'upper-include' && p && p.upper) return josaNum(p.upper, 'eul') + ' 넘지 않게 세요';
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function probKey(p) { return (p.kind || '') + '|' + (p.fact || '') + '|' + (p.question || '') + '|' + (p.answerText || ''); }
  function makeUnique(kind, seen, r) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r); k = probKey(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r); seen[probKey(p)] = true;
    return p;
  }

  function pickOrdered(arr, count, r) {
    var drop = randInt(0, arr.length - 1, r), out = [], i;
    if (count >= arr.length) return arr.slice();
    for (i = 0; i < arr.length; i++) if (i !== drop) out.push(arr[i]);
    return out.slice(0, count);
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, kinds, i;
    if (lab === 7) {
      kinds = ['factor-pick', 'factor-list']
        .concat(pickOrdered(LAB_KINDS[2], 2, r))
        .concat(pickOrdered(LAB_KINDS[3], 2, r))
        .concat(pickOrdered(LAB_KINDS[4], 2, r))
        .concat([pickOne(LAB_KINDS[5], r), pickOne(LAB_KINDS[6], r)]);
    } else {
      kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    }
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  global.FactorMultCore = {
    GCD_PAIRS: GCD_PAIRS, LCM_PAIRS: LCM_PAIRS, STORIES: STORIES,
    LAB_KINDS: LAB_KINDS, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum,
    factorsOf: factorsOf, multiplesOf: multiplesOf, gcd: gcd, lcm: lcm,
    isFactor: isFactor, isMultiple: isMultiple, numWrongs: numWrongs,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FactorMultCore;
})(typeof window !== 'undefined' ? window : globalThis);
