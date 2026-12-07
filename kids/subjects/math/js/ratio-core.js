// 초등 6학년 1학기 '4. 비와 비율' 순수 계산 (RatioCore, docs/math_6-1_ratio_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['cmp-sub', 'cmp-div'],
    2: ['ratio-write', 'ratio-whole', 'ratio-read', 'ratio-base'],
    3: ['rate-frac', 'rate-dec', 'rate-whole'],
    4: ['use-speed', 'use-density', 'use-salt', 'use-compare'],
    5: ['pct-grid', 'pct-from-dec', 'pct-to-rate', 'pct-from-frac'],
    6: ['pct-vote', 'pct-discount', 'pct-success', 'pct-compare']
  };

  var PRACTICE_KINDS = {
    1: ['cmp-div', 'cmp-sub'],
    2: ['ratio-read', 'ratio-base'],
    3: ['rate-frac', 'rate-dec'],
    4: ['use-speed', 'use-density', 'use-salt'],
    5: ['pct-from-dec', 'pct-to-rate', 'pct-from-frac'],
    6: ['pct-vote', 'pct-discount', 'pct-success']
  };

  var CMP_CONTEXTS = [
    { a: '꽃병', b: '꽃', unit: '송이' },
    { a: '모둠', b: '모둠원', unit: '명' },
    { a: '접시', b: '쿠키', unit: '개' },
    { a: '상자', b: '공', unit: '개' },
    { a: '봉지', b: '사탕', unit: '개' }
  ];

  var TOKEN_SETS = [
    { aIcon: '🍎', a: '사과', bIcon: '🍐', b: '배', all: '과일' },
    { aIcon: '🔴', a: '빨간 구슬', bIcon: '🔵', b: '파란 구슬', all: '구슬' },
    { aIcon: '🐶', a: '강아지', bIcon: '🐱', b: '고양이', all: '동물' },
    { aIcon: '⭐', a: '별', bIcon: '🌙', b: '달', all: '모양' }
  ];

  var HINTS = {
    'no-sub': '뺄셈으로 차를 구해요', 'add': '더 많은 만큼은 빼서 구해요', 'div-instead': '몇 배인지는 나눗셈, 차는 뺄셈이에요',
    'sub-instead': '몇 배인지는 나눗셈, 차는 뺄셈이에요', 'pick-a': '표의 두 수를 비교해요', 'pick-b': '표의 두 수를 비교해요',
    'swap': '「~에 대한」 앞이 기준량이에요', 'other-part': '「~에 대한」 앞이 기준량이에요', 'pick-other': '「~에 대한」 앞이 기준량이에요',
    'whole': '두 수를 그대로 써요', 'whole-swap': '두 수를 그대로 써요', 'other-whole': '두 수를 그대로 써요', 'sum': '두 수를 그대로 써요',
    'sum-swap': '두 수를 그대로 써요', 'other-sum': '두 수를 그대로 써요', 'add-base': '비교하는 양 ÷ 기준량이에요',
    'whole-dec': '비교하는 양 ÷ 기준량이에요', 'minus-base': '비교하는 양 ÷ 기준량이에요', 'part': '전체가 기준량이에요', 'other': '전체가 기준량이에요',
    'diff': '두 수 중 하나를 골라요', 'rest-dec': '비교하는 양으로 구해요', 'glue': '비율은 나눗셈으로 구해요', 'point-big': '소수점 자리를 다시 봐요',
    'point-small': '소수점 자리를 다시 봐요', 'point-shift': '소수점 자리를 다시 봐요', 'swap-dec': '기준량으로 나눠요', 'no-base': '기준량으로 나눠요',
    'swap-digit': '숫자 차례를 다시 봐요', 'sub': '간 거리 ÷ 걸린 시간이에요', 'one-more': '간 거리 ÷ 걸린 시간이에요',
    'one-less': '간 거리 ÷ 걸린 시간이에요', 'water-base': '소금물 전체가 기준량이에요', 'count': '전체가 100칸이 아니에요',
    'unit-only': '하나만이 아니라 전부 세어요', 'other-count': '묻는 쪽을 봐요', 'num-x10': '분자를 분모로 나눠요', 'rest': '색칠한 부분을 봐요',
    'times10': '100을 곱하거나 나눠요', 'x10': '100을 곱하거나 나눠요', 'x1000': '100을 곱하거나 나눠요', 'no-move': '100을 곱하거나 나눠요',
    'small': '100을 곱하거나 나눠요', 'sale-rate': '깎아 준 금액으로 구해요', 'drop-zero': '원래 가격으로 나눠요', 'sale-drop': '깎아 준 금액으로 구해요',
    'vs-sale': '원래 가격이 기준량이에요', 'compare-amount': '비율을 계산해 봐요', 'compare-base': '기준량으로 나눠서 비교해요',
    'compare-same': '비율을 계산해 봐요', 'count-slip': '다시 천천히 계산해 봐요'
  };

  var fallbackState = 246813579;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = Math.min(Math.max(pickRng(rng)(), 0), 0.999999999999);
    return lo + Math.floor(r * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, tmp;
    for (i = out.length - 1; i > 0; i--) { j = randInt(0, i, rng); tmp = out[i]; out[i] = out[j]; out[j] = tmp; }
    return out;
  }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var JOSA = { '이에요': ['이에요', '예요'], '을': ['을', '를'], '이': ['이', '가'], '은': ['은', '는'], '으로': ['으로', '로'], '이라': ['이라', '라'], '와': ['과', '와'] };
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), ch = s.charAt(s.length - 1), code;
    if (!ch) return false;
    if (/[0-9]/.test(ch)) return !!DIGIT_BATCHIM[ch];
    code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return code >= 0x3131 && code <= 0x314e;
  }
  function josa(text, type) {
    var pair = JOSA[type] || JOSA['을'], s = String(text), tr = s.replace(/\s+$/g, '');
    var m = /(\d+)\/\d+$/.exec(tr), target = m ? m[1] : tr;
    var ch = target.charAt(target.length - 1), code = ch.charCodeAt(0), b;
    if (!ch || ch === '%' || ch === '\u00b2') {
      b = false;
    } else if (/[0-9]/.test(ch)) {
      b = !!DIGIT_BATCHIM[ch];
      if (type === '으로' && /[178]/.test(ch)) b = false;
    } else {
      b = hasBatchim(target);
      if (type === '으로' && (code === 0x3139 || (code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8))) b = false;
    }
    return s + (b ? pair[0] : pair[1]);
  }

  function gcd(a, b) {
    var x = Math.abs(a), y = Math.abs(b), t;
    while (y !== 0) { t = x % y; x = y; y = t; }
    return x || 1;
  }
  function frac(n, d) { var g = gcd(n, d); return { n: n / g, d: d / g }; }
  function cmpVal(a, b) { return a.n * b.d - b.n * a.d; }
  function eqVal(a, b) { return a.n * b.d === b.n * a.d; }
  function pow10(k) { var v = 1, i; for (i = 0; i < k; i++) v *= 10; return v; }
  function normDec(x) {
    var n = x.n | 0, p = (x.p || 0) | 0;
    if (n <= 0) return { n: 0, p: 0 };
    while (p > 0 && n % 10 === 0) { n = n / 10; p--; }
    return { n: n, p: p };
  }
  // n/d가 소수 둘째 자리까지 나누어떨어지면 {n,p}, 아니면 null
  function decOf(n, d) { return d > 0 && (n * 100) % d === 0 ? normDec({ n: (n * 100) / d, p: 2 }) : null; }
  function decToFrac(x) { var nx = normDec(x); return frac(nx.n, pow10(nx.p)); }
  function fmtDec(x) {
    var d = normDec(x), s;
    if (d.p === 0) return String(d.n);
    s = String(d.n);
    while (s.length <= d.p) s = '0' + s;
    return s.slice(0, s.length - d.p) + '.' + s.slice(s.length - d.p);
  }
  function fmtFrac(x) { return x.n + '/' + x.d; }
  function fmtRatio(a, b) { return a + ' : ' + b; }
  function fmtPct(x) { return (typeof x === 'number' ? String(x) : fmtDec(x)) + '%'; }

  function pickCoprimePair(lo, hi, r, gtFirst) {
    var i, a, b;
    for (i = 0; i < MAX_TRIES; i++) {
      a = randInt(lo, hi, r); b = randInt(lo, hi, r);
      if (a !== b && gcd(a, b) === 1 && (!gtFirst || a > b)) return [a, b];
    }
    return gtFirst ? [5, 3] : [3, 4];
  }

  function makeCompareSide(form, r) {
    var t, v, m, N, cands, picked, T, s;
    if (form === 'speed') {
      t = randInt(2, 5, r); v = randInt(4, 9, r) * 10;
      return { base: t, amt: v * t, rate: frac(v, 1), rateText: String(v), lines: [t + '시간', (v * t) + ' km'] };
    }
    if (form === 'density') {
      t = pickOne([2, 4, 5], r); m = randInt(1, 5, r) * 100;
      return { base: t, amt: t * m, rate: frac(m, 1), rateText: String(m), lines: [t + ' km²', (t * m) + '명'] };
    }
    if (form === 'salt') {
      cands = [];
      var Ts = [100, 200, 250, 400, 500], rs = [{ n: 1, p: 1 }, { n: 2, p: 1 }, { n: 25, p: 2 }, { n: 3, p: 1 }, { n: 4, p: 1 }], ti, ri;
      for (ti = 0; ti < Ts.length; ti++) for (ri = 0; ri < rs.length; ri++) if ((Ts[ti] * rs[ri].n) % pow10(rs[ri].p) === 0) cands.push({ T: Ts[ti], r: rs[ri] });
      picked = pickOne(cands, r); T = picked.T; s = (T * picked.r.n) / pow10(picked.r.p);
      return { base: T, amt: s, rate: decToFrac(picked.r), rateText: fmtDec(picked.r), lines: ['소금물 ' + T + ' g', '소금 ' + s + ' g'] };
    }
    if (form === 'vote') {
      N = pickOne([10, 20, 25, 50], r); v = randInt(1, N - 1, r);
      return { base: N, amt: v, rate: frac((v * 100) / N, 1), rateText: String((v * 100) / N), lines: [N + '명 중', v + '명 찬성'] };
    }
    var P = randInt(2, 9, r) * 1000, qs = [10, 20, 25, 30, 40], disc = [];
    for (ti = 0; ti < qs.length; ti++) if ((P * (100 - qs[ti])) % 10000 === 0) disc.push(qs[ti]);
    var q = disc.length ? pickOne(disc, r) : 20, S = (P * (100 - q)) / 100;
    return { base: P, amt: P - S, rate: frac(q, 1), rateText: String(q), lines: [P + '원', '→ ' + S + '원'] };
  }

  function buildCompare(form, r) {
    var target = pickOne(['가', '가', '나', '나', '같아요'], r), wantSmaller = randInt(0, 1, r) === 0;
    var i, g, n, c, winAmt, loseAmt;
    for (i = 0; i < MAX_TRIES; i++) {
      g = makeCompareSide(form, r); n = makeCompareSide(form, r);
      c = cmpVal(g.rate, n.rate);
      if (target === '같아요') {
        if (c === 0 && g.base !== n.base) return { g: g, n: n, ans: '같아요' };
      } else {
        if ((target === '가' && c <= 0) || (target === '나' && c >= 0)) continue;
        winAmt = target === '가' ? g.amt : n.amt; loseAmt = target === '가' ? n.amt : g.amt;
        if (!wantSmaller || winAmt < loseAmt) return { g: g, n: n, ans: target };
      }
    }
    if (form === 'speed') return { g: { base: 3, amt: 180, rate: frac(60, 1), rateText: '60', lines: ['3시간', '180 km'] }, n: { base: 4, amt: 200, rate: frac(50, 1), rateText: '50', lines: ['4시간', '200 km'] }, ans: '가' };
    if (form === 'density') return { g: { base: 2, amt: 600, rate: frac(300, 1), rateText: '300', lines: ['2 km²', '600명'] }, n: { base: 4, amt: 800, rate: frac(200, 1), rateText: '200', lines: ['4 km²', '800명'] }, ans: '가' };
    if (form === 'salt') return { g: { base: 100, amt: 30, rate: frac(3, 10), rateText: '0.3', lines: ['소금물 100 g', '소금 30 g'] }, n: { base: 200, amt: 40, rate: frac(1, 5), rateText: '0.2', lines: ['소금물 200 g', '소금 40 g'] }, ans: '가' };
    if (form === 'vote') return { g: { base: 20, amt: 12, rate: frac(60, 1), rateText: '60', lines: ['20명 중', '12명 찬성'] }, n: { base: 50, amt: 20, rate: frac(40, 1), rateText: '40', lines: ['50명 중', '20명 찬성'] }, ans: '가' };
    return { g: { base: 2000, amt: 600, rate: frac(30, 1), rateText: '30', lines: ['2000원', '→ 1400원'] }, n: { base: 5000, amt: 1000, rate: frac(20, 1), rateText: '20', lines: ['5000원', '→ 4000원'] }, ans: '가' };
  }

  function makeKey(kind, params) {
    var keys = [], k, i;
    for (k in params) if (Object.prototype.hasOwnProperty.call(params, k)) keys.push(k);
    keys.sort();
    for (i = 0; i < keys.length; i++) keys[i] = keys[i] + '=' + JSON.stringify(params[keys[i]]);
    return kind + ':' + keys.join(',');
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, lab = 1, fact = null, draw = null, form = null;
    var question, answerText, answerValue, answerType, explain, params = {};
    var i, a, b, s, pair, x, y, d, k, kn, n, ctx, veh, t, v, pool, P, m, T, rVal, total, name, N, q, S, cmp, tail;

    if (kind === 'cmp-sub' || kind === 'cmp-div') {
      lab = 1;
      ctx = o.ctx || pickOne(CMP_CONTEXTS, r);
      n = o.n || randInt(3, 8, r);
      k = o.k || (o.table ? randInt(2, 4, r) : (kind === 'cmp-div' ? randInt(2, n - 1, r) : randInt(2, 9, r)));
      kn = k * n;
      fact = ctx.a + ' ' + k + '개에 ' + josa(ctx.b, '이') + ' ' + kn + ctx.unit + ' 있어요.';
      if (o.table) draw = { type: 'table', aName: ctx.a, bName: ctx.b, n: n, cols: 4, mark: k };
      answerType = 'int';
      params = { ctx: ctx.a, k: k, n: n };
      if (kind === 'cmp-sub') {
        question = ctx.b + ' 수는 ' + ctx.a + ' 수보다 몇 더 많아요?';
        answerText = String(kn - k); answerValue = frac(kn - k, 1);
        explain = kn + ' − ' + k + ' = ' + josa(kn - k, '이라') + '서 ' + ctx.b + ' 수가 ' + (kn - k) + '만큼 더 많은 거예요.';
      } else {
        question = ctx.b + ' 수는 ' + ctx.a + ' 수의 몇 배예요?';
        answerText = String(n); answerValue = frac(n, 1);
        explain = kn + ' ÷ ' + k + ' = ' + josa(n, '이라') + '서 ' + n + '배예요.';
      }
    } else if (kind === 'ratio-write' || kind === 'ratio-whole') {
      lab = 2;
      s = o.set || pickOne(TOKEN_SETS, r);
      pair = pickCoprimePair(1, 9, r, kind === 'ratio-whole' && randInt(0, 9, r) < 6);
      a = pair[0]; b = pair[1];
      draw = { type: 'tokens', rows: [{ icon: s.aIcon, count: a, label: s.a }, { icon: s.bIcon, count: b, label: s.b }] };
      answerType = 'ratio';
      if (kind === 'ratio-write') {
        var flip = randInt(0, 1, r) === 0;
        var cmpN = flip ? a : b, baseN = flip ? b : a, cmpLbl = flip ? s.a : s.b, baseLbl = flip ? s.b : s.a;
        question = baseLbl + ' 수에 대한 ' + cmpLbl + ' 수의 비는?';
        answerText = fmtRatio(cmpN, baseN); answerValue = frac(cmpN, baseN);
        explain = baseLbl + ' 수가 기준량이라 ' + cmpLbl + ' 수 ' + josa(cmpN, '을') + ' 앞에 써서 ' + josa(answerText, '이에요') + '.';
        params = { set: s.all, a: a, b: b, c: cmpN, base: baseN };
      } else {
        question = '전체 ' + s.all + ' 수에 대한 ' + s.a + ' 수의 비는?';
        answerText = fmtRatio(a, a + b); answerValue = frac(a, a + b);
        explain = '전체 ' + (a + b) + '개가 기준량이라 ' + josa(answerText, '이에요') + '.';
        params = { set: s.all, a: a, b: b };
      }
    } else if (kind === 'ratio-read') {
      lab = 2;
      pair = pickCoprimePair(1, 12, r, false); x = pair[0]; y = pair[1];
      form = pickOne(['about-first', 'about-second', 'and', 'dae'], r);
      if (form === 'about-first') question = x + '에 대한 ' + y + '의 비를 기호로 쓰면?';
      else if (form === 'about-second') question = y + '의 ' + x + '에 대한 비를 기호로 쓰면?';
      else if (form === 'and') question = josa(y, '와') + ' ' + x + '의 비를 기호로 쓰면?';
      else question = y + ' 대 ' + josa(x, '을') + ' 기호로 쓰면?';
      answerText = fmtRatio(y, x); answerValue = frac(y, x); answerType = 'ratio';
      explain = (form === 'and' || form === 'dae')
        ? '말한 차례대로 써서 ' + josa(answerText, '이에요') + '.'
        : josa(x, '이') + ' 기준량이라 ' + josa(answerText, '이에요') + '.';
      params = { x: x, y: y, form: form };
    } else if (kind === 'ratio-base') {
      lab = 2;
      pair = pickCoprimePair(1, 12, r, false); a = pair[0]; b = pair[1];
      form = randInt(0, 1, r) === 0 ? 'base' : 'cmp';
      var ansB = form === 'base' ? b : a;
      question = fmtRatio(a, b) + (form === 'base' ? '에서 기준량은?' : '에서 비교하는 양은?');
      answerText = String(ansB); answerValue = frac(ansB, 1); answerType = 'int';
      explain = fmtRatio(a, b) + '에서 ' + (form === 'base' ? '기준량은 오른쪽의 ' + josa(b, '이에요') : '비교하는 양은 왼쪽의 ' + josa(a, '이에요')) + '.';
      params = { a: a, b: b, form: form };
    } else if (kind === 'rate-frac') {
      lab = 3;
      for (i = 0; i < MAX_TRIES; i++) {
        b = randInt(3, 12, r); a = randInt(2, b - 1, r);
        if (gcd(a, b) === 1) break;
      }
      if (gcd(a, b) !== 1) { a = 3; b = 4; }
      question = fmtRatio(a, b) + '의 비율을 분수로 나타내면?';
      answerValue = frac(a, b); answerText = fmtFrac(answerValue); answerType = 'frac';
      explain = '비교하는 양 ' + josa(a, '을') + ' 기준량 ' + josa(b, '으로') + ' 나누면 ' + josa(answerText, '이에요') + '.';
      params = { a: a, b: b };
    } else if (kind === 'rate-dec') {
      lab = 3;
      b = randInt(1, 10, r) === 1 ? 2 : pickOne([4, 5, 10, 20, 25, 50], r);
      for (i = 0; i < MAX_TRIES; i++) {
        a = randInt(1, b - 1, r);
        if (gcd(a, b) === 1) break;
      }
      if (gcd(a, b) !== 1) { a = 1; b = 4; }
      d = decOf(a, b);
      question = fmtRatio(a, b) + '의 비율을 소수로 나타내면?';
      answerText = fmtDec(d); answerValue = frac(a, b); answerType = 'dec';
      explain = a + ' ÷ ' + b + ' = ' + josa(answerText, '이에요') + '.';
      params = { a: a, b: b, dec: d };
    } else if (kind === 'rate-whole') {
      lab = 3;
      s = o.set || pickOne(TOKEN_SETS, r);
      pair = pickCoprimePair(2, 9, r, randInt(0, 9, r) < 6); a = pair[0]; b = pair[1];
      draw = { type: 'tokens', rows: [{ icon: s.aIcon, count: a, label: s.a }, { icon: s.bIcon, count: b, label: s.b }] };
      question = '전체 ' + s.all + ' 수에 대한 ' + s.a + ' 수의 비율을 분수로?';
      if (question.length > 30) question = s.all + ' 전체에 대한 ' + s.a + '의 비율은?';
      answerValue = frac(a, a + b); answerText = fmtFrac(answerValue); answerType = 'frac';
      explain = '전체 ' + (a + b) + '개가 기준량이라 ' + josa(answerText, '이에요') + '.';
      params = { set: s.all, a: a, b: b };
    } else if (kind === 'use-speed') {
      lab = 4; form = 'speed';
      veh = pickOne(['자동차', '버스', '기차'], r); t = randInt(2, 5, r); pool = [];
      for (v = 40; v <= 90; v += 5) if ((v * t) % (t + 1) === 0 || (t >= 3 && (v * t) % (t - 1) === 0)) pool.push(v);
      v = (pool.length && randInt(1, 10, r) <= 7) ? pickOne(pool, r) : randInt(8, 18, r) * 5;
      k = v * t;
      fact = josa(veh, '이') + ' ' + t + '시간 동안 ' + k + ' km를 갔어요.';
      question = '걸린 시간에 대한 간 거리의 비율은?';
      answerText = String(v); answerValue = frac(v, 1); answerType = 'int';
      explain = k + ' ÷ ' + t + ' = ' + josa(v, '이라') + '서 비율은 ' + josa(v, '이에요') + '.';
      params = { veh: veh, t: t, v: v, d: k };
    } else if (kind === 'use-density') {
      lab = 4; form = 'density';
      a = randInt(2, 6, r); pool = [];
      for (m = 100; m <= 900; m += 50) if ((m * a) % (a + 1) === 0 || (a >= 3 && (m * a) % (a - 1) === 0)) pool.push(m);
      m = (pool.length && randInt(1, 10, r) <= 7) ? pickOne(pool, r) : randInt(2, 18, r) * 50;
      P = a * m;
      fact = '넓이가 ' + a + ' km²인 마을에 ' + P + '명이 살아요.';
      question = '넓이에 대한 인구의 비율은?';
      answerText = String(m); answerValue = frac(m, 1); answerType = 'int';
      explain = P + ' ÷ ' + a + ' = ' + josa(m, '이라') + '서 비율은 ' + josa(m, '이에요') + '.';
      params = { A: a, m: m, P: P };
    } else if (kind === 'use-salt') {
      lab = 4; form = 'salt';
      var Ts = [100, 200, 250, 400, 500], rs = [{ n: 5, p: 2 }, { n: 1, p: 1 }, { n: 15, p: 2 }, { n: 2, p: 1 }, { n: 25, p: 2 }, { n: 3, p: 1 }, { n: 35, p: 2 }, { n: 4, p: 1 }];
      pool = [];
      for (i = 0; i < Ts.length; i++) for (var j = 0; j < rs.length; j++) if ((Ts[i] * rs[j].n) % pow10(rs[j].p) === 0) pool.push({ T: Ts[i], r: rs[j] });
      var sp = pickOne(pool, r); T = sp.T; rVal = sp.r; kn = (T * rVal.n) / pow10(rVal.p);
      fact = '소금물 ' + T + ' g에 소금이 ' + kn + ' g 녹아 있어요.';
      question = '소금물 양에 대한 소금 양의 비율은?';
      answerText = fmtDec(rVal); answerValue = frac(kn, T); answerType = 'dec';
      explain = kn + ' ÷ ' + T + ' = ' + josa(answerText, '이에요') + '.';
      params = { T: T, s: kn, dec: rVal };
    } else if (kind === 'use-compare') {
      lab = 4; form = pickOne(['speed', 'density', 'salt'], r);
      cmp = buildCompare(form, r);
      draw = { type: 'compare', items: [{ name: '가', lines: cmp.g.lines }, { name: '나', lines: cmp.n.lines }] };
      fact = form === 'speed' ? '자동차 두 대가 달린 기록이에요.' : (form === 'density' ? '두 마을의 넓이와 인구예요.' : '소금물 두 컵이에요.');
      question = form === 'speed' ? '더 빠른 쪽은?' : (form === 'density' ? '더 붐비는 쪽은?' : '더 진한 쪽은?');
      answerText = cmp.ans; answerValue = frac(cmp.ans === '가' ? 1 : (cmp.ans === '나' ? 2 : 3), 1); answerType = 'pick3';
      tail = form === 'speed' ? ['빠르기가', '더 빠른 쪽은 '] : (form === 'density' ? ['붐비는 정도가', '더 붐비는 쪽은 '] : ['진하기가', '더 진한 쪽은 ']);
      explain = cmp.ans === '같아요'
        ? '둘 다 ' + josa(cmp.g.rateText, '이라') + '서 ' + tail[0] + ' 같아요.'
        : '가는 ' + cmp.g.rateText + ', 나는 ' + josa(cmp.n.rateText, '이라') + '서 ' + tail[1] + cmp.ans + '예요.';
      params = { form: form, g: cmp.g.lines.join('/'), n: cmp.n.lines.join('/'), amtG: cmp.g.amt, amtN: cmp.n.amt };
    } else if (kind === 'pct-grid') {
      lab = 5;
      total = pickOne([10, 20, 25, 50], r); k = randInt(1, total - 1, r); kn = (k * 100) / total; d = decOf(k, total);
      draw = { type: 'grid', total: total, shaded: k };
      question = '색칠한 부분은 전체의 몇 %예요?';
      answerText = fmtPct(kn); answerValue = frac(kn, 1); answerType = 'pct';
      explain = total + '칸 중 ' + k + '칸이라 ' + k + ' ÷ ' + total + ' = ' + fmtDec(d) + ', ' + fmtPct(kn) + '예요.';
      params = { total: total, k: k, pct: kn };
    } else if (kind === 'pct-from-dec') {
      lab = 5;
      if (randInt(1, 10, r) <= 3) k = randInt(1, 9, r) * 10;
      else { k = randInt(1, 99, r); if (k % 10 === 0) k += 1; }
      d = normDec({ n: k, p: 2 });
      question = '비율 ' + josa(fmtDec(d), '을') + ' 백분율로 나타내면?';
      answerText = fmtPct(k); answerValue = frac(k, 1); answerType = 'pct';
      explain = fmtDec(d) + ' × 100 = ' + josa(k, '이라') + '서 ' + fmtPct(k) + '예요.';
      params = { k: k, dec: d };
    } else if (kind === 'pct-to-rate') {
      lab = 5;
      if (randInt(1, 10, r) <= 3) k = randInt(1, 9, r) * 10;
      else { for (i = 0; i < MAX_TRIES; i++) { k = randInt(11, 99, r); if (k % 10 !== 0 && k % 11 !== 0) break; } }
      d = normDec({ n: k, p: 2 });
      question = k + '%를 소수로 나타내면?';
      answerText = fmtDec(d); answerValue = frac(k, 100); answerType = 'dec';
      explain = k + ' ÷ 100 = ' + josa(answerText, '이에요') + '.';
      params = { k: k, dec: d };
    } else if (kind === 'pct-from-frac') {
      lab = 5;
      b = pickOne([2, 4, 5, 10, 20, 25, 50], r);
      for (i = 0; i < MAX_TRIES; i++) { a = randInt(1, b - 1, r); if (gcd(a, b) === 1) break; }
      if (gcd(a, b) !== 1) { a = 1; b = 4; }
      kn = (a * 100) / b; d = decOf(a, b);
      question = '비율 ' + josa(a + '/' + b, '을') + ' 백분율로 나타내면?';
      answerText = fmtPct(kn); answerValue = frac(kn, 1); answerType = 'pct';
      explain = a + ' ÷ ' + b + ' = ' + josa(fmtDec(d), '이라') + '서 ' + fmtPct(kn) + '예요.';
      params = { a: a, b: b, pct: kn };
    } else if (kind === 'pct-vote') {
      lab = 6;
      name = pickOne(['하늘', '바다', '가람', '누리', '소율'], r);
      N = pickOne([20, 25, 50, 200, 250, 500], r); pool = [];
      for (v = 1; v < N; v++) if ((v * 100) % N === 0 && (v * 100) / N !== 50) pool.push(v);
      v = pickOne(pool, r); kn = (v * 100) / N; d = decOf(v, N);
      fact = (N < 100 ? '반장 ' : '전교 회장 ') + '선거에서 ' + N + '명 중 ' + v + '명이 ' + josa(name, '을') + ' 뽑았어요.';
      if (fact.length > 40) fact = '선거에서 ' + N + '명 중 ' + v + '명이 ' + josa(name, '을') + ' 뽑았어요.';
      question = name + '의 득표율은 몇 %예요?';
      answerText = fmtPct(kn); answerValue = frac(kn, 1); answerType = 'pct';
      explain = v + ' ÷ ' + N + ' = ' + josa(fmtDec(d), '이라') + '서 득표율은 ' + fmtPct(kn) + '예요.';
      params = { name: name, N: N, v: v, pct: kn };
    } else if (kind === 'pct-discount') {
      lab = 6;
      var item = pickOne(['공', '필통', '모자', '인형', '책'], r);
      pool = [];
      for (P = 2000; P <= 9000; P += 1000) {
        var qs = [10, 20, 25, 30, 40];
        for (i = 0; i < qs.length; i++) if ((P * (100 - qs[i])) % 10000 === 0) pool.push({ P: P, q: qs[i] });
      }
      var dp = pickOne(pool, r); P = dp.P; q = dp.q; S = (P * (100 - q)) / 100;
      fact = P + '원짜리 ' + josa(item, '을') + ' ' + S + '원에 샀어요.';
      question = '할인율은 몇 %예요?';
      answerText = fmtPct(q); answerValue = frac(q, 1); answerType = 'pct';
      explain = '깎아 준 금액 ' + (P - S) + '원 ÷ ' + P + '원 = ' + josa(fmtDec(decOf(P - S, P)), '이라') + '서 ' + fmtPct(q) + '예요.';
      params = { item: item, P: P, S: S, q: q };
    } else if (kind === 'pct-success') {
      lab = 6;
      N = pickOne([10, 20, 25, 50], r); pool = [];
      for (v = 1; v < N; v++) if ((v * 100) / N !== 50) pool.push(v);
      v = pickOne(pool, r); kn = (v * 100) / N; d = decOf(v, N);
      if (randInt(0, 1, r) === 0) {
        fact = '슛 ' + N + '개 중 ' + v + '개가 들어갔어요.'; question = '성공률은 몇 %예요?'; form = 'shoot';
      } else {
        fact = '화살 ' + N + '개 중 ' + v + '개가 과녁에 맞았어요.'; question = '맞힌 비율은 몇 %예요?'; form = 'arrow';
      }
      answerText = fmtPct(kn); answerValue = frac(kn, 1); answerType = 'pct';
      explain = v + ' ÷ ' + N + ' = ' + josa(fmtDec(d), '이라') + '서 ' + fmtPct(kn) + '예요.';
      params = { form: form, N: N, v: v, pct: kn };
    } else if (kind === 'pct-compare') {
      lab = 6; form = randInt(0, 1, r) === 0 ? 'vote' : 'discount';
      cmp = buildCompare(form, r);
      draw = { type: 'compare', items: [{ name: '가', lines: cmp.g.lines }, { name: '나', lines: cmp.n.lines }] };
      fact = form === 'vote' ? '두 반의 찬성한 사람 수예요.' : '두 가게의 원래 가격과 판 가격이에요.';
      question = form === 'vote' ? '찬성한 비율이 더 높은 쪽은?' : '할인율이 더 높은 쪽은?';
      answerText = cmp.ans; answerValue = frac(cmp.ans === '가' ? 1 : (cmp.ans === '나' ? 2 : 3), 1); answerType = 'pick3';
      explain = cmp.ans === '같아요'
        ? '둘 다 ' + cmp.g.rateText + '%라서 같아요.'
        : '가는 ' + cmp.g.rateText + '%, 나는 ' + josa(cmp.n.rateText + '%', '이라') + '서 더 높은 쪽은 ' + cmp.ans + '예요.';
      params = { form: form, g: cmp.g.lines.join('/'), n: cmp.n.lines.join('/'), amtG: cmp.g.amt, amtN: cmp.n.amt };
    } else {
      throw new Error('알 수 없는 문제 종류: ' + kind);
    }

    return {
      kind: kind, lab: lab, mode: 'pick', question: question, fact: fact, draw: draw,
      answerText: answerText, answerValue: answerValue, answerType: answerType,
      explain: explain, form: form, params: params, key: makeKey(kind, params)
    };
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, pm = p.params, ans = p.answerValue;
    if (p.answerType === 'pick3') {
      p.pattern = 'pick3'; p.slot = null;
      var picks = ['가', '나', '같아요'], res = [], pi;
      for (pi = 0; pi < picks.length; pi++) {
        if (picks[pi] === p.answerText) continue;
        if (picks[pi] === '같아요') res.push({ text: '같아요', mistake: 'compare-same' });
        else {
          var isBigAmt = (picks[pi] === '가' && pm.amtG > pm.amtN) || (picks[pi] === '나' && pm.amtN > pm.amtG);
          res.push({ text: picks[pi], mistake: isBigAmt ? 'compare-amount' : 'compare-base' });
        }
      }
      return res;
    }

    var seen = {}, nat = [], diff = [], slips = [];
    seen[p.answerText] = true;
    function validVal(val, text, kindType) {
      if (!val || val.n <= 0 || val.d <= 0) return false;
      if (eqVal(val, ans) || seen[text]) return false;
      if (kindType === 'frac' && val.d === 1) return false;
      if (kindType === 'pct' && val.n >= 1000 * val.d) return false;
      return true;
    }
    function push(list, text, val, mistake, shape, kindType) {
      if (!validVal(val, text, kindType)) return;
      for (var i = 0; i < list.length; i++) if (eqVal(list[i].val, val)) return;
      seen[text] = true;
      list.push({ text: text, val: val, mistake: mistake, shape: shape || 'same', kindType: kindType || p.answerType });
    }
    function addInt(n, mis, shape) { if (n > 0) push(shape === 'diff' ? diff : nat, String(n), frac(n, 1), mis, shape || 'same', 'int'); }
    function addRatio(a, b, mis) { if (a >= 1 && b >= 1) push(nat, fmtRatio(a, b), frac(a, b), mis, 'same', 'ratio'); }
    function addFrac(a, b, mis, shape) {
      if (a >= 1 && b >= 2) { var f = frac(a, b); push(shape === 'diff' ? diff : nat, fmtFrac(f), f, mis, shape || 'same', 'frac'); }
    }
    function addDec(d, mis, shape, p3) {
      if (!d) return;
      var nd = normDec(d);
      if (nd.n > 0 && nd.p <= (p3 ? 3 : 2)) push(shape === 'diff' ? diff : nat, fmtDec(nd), decToFrac(nd), mis, shape || 'same', 'dec');
    }
    function addPct(x, mis, shape) {
      if (typeof x === 'number') { if (x > 0 && x < 1000) push(shape === 'diff' ? diff : nat, fmtPct(x), frac(x, 1), mis, shape || 'same', 'pct'); }
      else if (x) {
        var nd = normDec(x);
        if (nd.n > 0 && nd.p <= 2 && nd.n < 1000 * pow10(nd.p)) push(shape === 'diff' ? diff : nat, fmtPct(nd), decToFrac(nd), mis, shape || 'same', 'pct');
      }
    }

    var kn, a, b, x, y, d, N, v, P, S, q, sd, T;
    if (k === 'cmp-sub') {
      kn = pm.k * pm.n;
      addInt(kn, 'no-sub'); addInt(kn + pm.k, 'add'); addInt(pm.n, 'div-instead');
      if (pm.k !== pm.n) addInt(pm.k, 'pick-a');
    } else if (k === 'cmp-div') {
      kn = pm.k * pm.n;
      addInt(kn - pm.k, 'sub-instead'); addInt(kn, 'pick-b');
      if (pm.k < pm.n) addInt(pm.k, 'pick-a');
    } else if (k === 'ratio-write') {
      a = pm.c; b = pm.base;
      addRatio(b, a, 'swap'); addRatio(a, a + b, 'whole'); addRatio(a + b, a, 'whole-swap'); addRatio(b, a + b, 'other-whole');
    } else if (k === 'ratio-whole') {
      a = pm.a; b = pm.b;
      addRatio(a, b, 'part'); addRatio(a + b, a, 'swap'); addRatio(b, a + b, 'other'); addRatio(b, a, 'other-part');
    } else if (k === 'ratio-read') {
      x = pm.x; y = pm.y;
      addRatio(x, y, 'swap'); addRatio(y, x + y, 'sum'); addRatio(x + y, y, 'sum-swap'); addRatio(x, x + y, 'other-sum');
    } else if (k === 'ratio-base') {
      a = pm.a; b = pm.b;
      addInt(pm.form === 'base' ? a : b, 'pick-other'); addInt(a + b, 'sum');
      if (a !== b) addInt(a > b ? a - b : b - a, 'diff');
    } else if (k === 'rate-frac') {
      a = pm.a; b = pm.b;
      addFrac(a, a + b, 'whole', 'same'); addFrac(b, a + b, 'other-whole', 'same');
      if (a < b - a) addFrac(a, b - a, 'minus-base', 'same');
      addFrac(b, a, 'swap', 'diff'); addFrac(a + b, b, 'add-base', 'diff');
    } else if (k === 'rate-dec') {
      a = pm.a; b = pm.b; d = pm.dec;
      if (a <= 9) addDec({ n: a * pow10(String(b).length) + b, p: 1 + String(b).length }, 'glue', 'same');
      addDec(decOf(a, a + b), 'whole-dec', 'same');
      addDec({ n: pow10(d.p) - d.n, p: d.p }, 'rest-dec', 'same');
      addDec({ n: a, p: a < 10 ? 1 : 2 }, 'no-base', 'same');
      addDec(decOf(b, a), 'swap-dec', 'diff');
      addDec({ n: d.n, p: d.p > 0 ? d.p - 1 : 0 }, 'point-big', 'diff');
      addDec({ n: d.n, p: d.p + 1 }, 'point-small', 'diff');
    } else if (k === 'rate-whole') {
      a = pm.a; b = pm.b;
      addFrac(b, a + b, 'other', 'same');
      addFrac(a, b, 'part', a < b ? 'same' : 'diff');
      addFrac(b, a, 'other-part', b < a ? 'same' : 'diff');
      addFrac(a + b, a, 'swap', 'diff');
    } else if (k === 'use-speed' || k === 'use-density') {
      var base = k === 'use-speed' ? pm.t : pm.A, amt = k === 'use-speed' ? pm.d : pm.P, rate = k === 'use-speed' ? pm.v : pm.m;
      addInt(amt - base, 'sub');
      if (base >= 3 && amt % (base - 1) === 0) addInt(amt / (base - 1), 'one-less');
      if (rate % 10 === 0) addInt(rate / 10, 'point-small');
      if (amt % (base + 1) === 0) addInt(amt / (base + 1), 'one-more');
    } else if (k === 'use-salt') {
      T = pm.T; v = pm.s; d = pm.dec;
      addDec(decOf(v, T - v), 'water-base', 'same');
      addDec({ n: pow10(d.p) - d.n, p: d.p }, 'rest-dec', 'same');
      addDec({ n: d.n, p: d.p > 0 ? d.p - 1 : 0 }, 'point-big', 'diff');
      addDec({ n: d.n, p: d.p + 1 }, 'point-small', 'diff');
      if (T % v === 0) addDec({ n: T / v, p: 0 }, 'swap-dec', 'diff');
    } else if (k === 'pct-grid') {
      addPct(pm.k, 'count', 'same'); addPct(100 - pm.pct, 'rest', 'same'); addPct(pm.total - pm.k, 'other-count', 'same');
      if (pm.k > 1) addPct(100 / pm.total, 'unit-only', 'same');
      if (pm.total !== 10 && pm.k * 10 < 100) addPct(pm.k * 10, 'times10', 'same');
    } else if (k === 'pct-from-dec') {
      kn = pm.k; d = pm.dec;
      addPct(100 - kn, 'rest', 'same');
      if (kn >= 10 && kn % 10 !== 0) { sd = (kn % 10) * 10 + (kn - (kn % 10)) / 10; if (sd !== kn) addPct(sd, 'swap-digit', 'same'); }
      addPct(kn % 10 === 0 ? kn / 10 : { n: kn, p: 1 }, 'x10', 'diff');
      addPct(kn * 10, 'x1000', 'diff'); addPct(d, 'no-move', 'diff');
    } else if (k === 'pct-to-rate') {
      kn = pm.k;
      addDec({ n: 100 - kn, p: 2 }, 'rest-dec', 'same');
      if (kn >= 10 && kn % 10 !== 0) { sd = (kn % 10) * 10 + (kn - (kn % 10)) / 10; if (sd !== kn) addDec({ n: sd, p: 2 }, 'swap-digit', 'same'); }
      addDec({ n: kn, p: 1 }, 'x10', 'diff'); addDec({ n: kn, p: 0 }, 'no-move', 'diff');
      addDec({ n: kn, p: 3 }, 'small', 'diff', true);  // 0.045: 1000으로 나눔(다른 꼴, 이 종류에만 셋째 자리)
    } else if (k === 'pct-from-frac') {
      a = pm.a; b = pm.b; kn = pm.pct;
      if (a <= 9 && b <= 9) addPct(a * 10 + b, 'glue', 'same');
      addPct(100 - kn, 'rest', 'same');
      if (a * 10 < 100) addPct(a * 10, 'num-x10', 'same');
      if (a > 1) addPct(100 / b, 'unit-only', 'same');
      addPct(kn % 10 === 0 ? kn / 10 : { n: kn, p: 1 }, 'x10', 'diff');
      if ((b * 100) % a === 0) addPct((b * 100) / a, 'swap', 'diff');
    } else if (k === 'pct-vote' || k === 'pct-success') {
      kn = pm.pct;
      if (pm.N !== 100) addPct(pm.v, 'count', 'same');
      addPct(100 - kn, 'rest', 'same');
      if (pm.N - pm.v < 100) addPct(pm.N - pm.v, 'other-count', 'same');
      addPct(kn % 10 === 0 ? kn / 10 : { n: kn, p: 1 }, 'x10', 'diff');
    } else if (k === 'pct-discount') {
      P = pm.P; S = pm.S; q = pm.q;
      addPct((S * 100) / P, 'sale-rate', 'same');
      if ((P - S) / 100 < 100) addPct((P - S) / 100, 'drop-zero', 'same');
      if (((P - S) * 100) % S === 0) addPct(((P - S) * 100) / S, 'vs-sale', 'same');
      if (S / 100 < 100 && S % 100 === 0) addPct(S / 100, 'sale-drop', 'same');
    }

    function addSlip(text, val, kindType) {
      if (!validVal(val, text, kindType)) return;
      for (var i = 0; i < nat.length; i++) if (eqVal(nat[i].val, val)) return;
      for (i = 0; i < slips.length; i++) if (eqVal(slips[i].val, val)) return;
      seen[text] = true;
      slips.push({ text: text, val: val, mistake: 'count-slip', shape: 'same', kindType: kindType });
    }
    function buildSlips(range) {
      var dl, step, na, nb, dd, nd, np;
      for (dl = 1; dl <= range; dl++) {
        if (p.answerType === 'int') {
          step = k === 'use-speed' ? 10 : (k === 'use-density' ? 50 : 1);
          addSlip(String(ans.n + dl * step), frac(ans.n + dl * step, 1), 'int');
          if (ans.n - dl * step > 0) addSlip(String(ans.n - dl * step), frac(ans.n - dl * step, 1), 'int');
        } else if (p.answerType === 'ratio') {
          na = ans.n; nb = ans.d;
          if (na + dl !== nb && gcd(na + dl, nb) === 1) addSlip(fmtRatio(na + dl, nb), frac(na + dl, nb), 'ratio');
          if (na - dl >= 1 && na - dl !== nb && gcd(na - dl, nb) === 1) addSlip(fmtRatio(na - dl, nb), frac(na - dl, nb), 'ratio');
          if (na !== nb + dl && gcd(na, nb + dl) === 1) addSlip(fmtRatio(na, nb + dl), frac(na, nb + dl), 'ratio');
          if (nb - dl >= 1 && na !== nb - dl && gcd(na, nb - dl) === 1) addSlip(fmtRatio(na, nb - dl), frac(na, nb - dl), 'ratio');
        } else if (p.answerType === 'frac') {
          na = ans.n; nb = ans.d;
          if (na + dl < nb && gcd(na + dl, nb) === 1) addSlip(fmtFrac(frac(na + dl, nb)), frac(na + dl, nb), 'frac');
          if (na - dl >= 1 && gcd(na - dl, nb) === 1) addSlip(fmtFrac(frac(na - dl, nb)), frac(na - dl, nb), 'frac');
          if (na < nb + dl && gcd(na, nb + dl) === 1) addSlip(fmtFrac(frac(na, nb + dl)), frac(na, nb + dl), 'frac');
          if (nb - dl >= 2 && na < nb - dl && gcd(na, nb - dl) === 1) addSlip(fmtFrac(frac(na, nb - dl)), frac(na, nb - dl), 'frac');
        } else if (p.answerType === 'dec') {
          dd = pm.dec;
          if (dd.n + dl > 0 && (dd.n + dl) % 10 !== 0) { nd = { n: dd.n + dl, p: dd.p }; addSlip(fmtDec(nd), decToFrac(nd), 'dec'); }
          if (dd.n - dl > 0 && (dd.n - dl) % 10 !== 0) { nd = { n: dd.n - dl, p: dd.p }; addSlip(fmtDec(nd), decToFrac(nd), 'dec'); }
        } else if (p.answerType === 'pct') {
          np = ans.n;
          if (np + dl * 5 < 100) addSlip(fmtPct(np + dl * 5), frac(np + dl * 5, 1), 'pct');
          if (np - dl * 5 >= 1) addSlip(fmtPct(np - dl * 5), frac(np - dl * 5, 1), 'pct');
        }
      }
    }
    buildSlips(2);
    if (nat.length + slips.length < 4) buildSlips(6);

    function shiftOf(c) {
      if (c.kindType === 'pct' && c.val.d === 1) {
        var nv = c.val.n >= 10 ? (c.val.n % 10 === 0 ? c.val.n / 10 : { n: c.val.n, p: 1 }) : c.val.n * 10;
        var nt = fmtPct(nv), nval = typeof nv === 'number' ? frac(nv, 1) : decToFrac(nv);
        if (validVal(nval, nt, 'pct') && !eqVal(nval, c.val)) return { text: nt, val: nval, mistake: 'x10', shape: 'diff' };
      } else if (c.kindType === 'dec') {
        var d0 = decOf(c.val.n, c.val.d);
        if (d0 && d0.p > 0) {
          var d1 = normDec({ n: d0.n, p: d0.p - 1 }), dt = fmtDec(d1), dval = decToFrac(d1);
          if (validVal(dval, dt, 'dec') && !eqVal(dval, c.val)) return { text: dt, val: dval, mistake: 'point-shift', shape: 'diff' };
        }
      } else if (c.kindType === 'frac' && c.val.n >= 2) {
        var ff = frac(c.val.d, c.val.n), ft = fmtFrac(ff);
        if (validVal(ff, ft, 'frac') && !eqVal(ff, c.val)) return { text: ft, val: ff, mistake: 'swap', shape: 'diff' };
      }
      return null;
    }

    function rankOf(pair) { return (cmpVal(pair[0].val, ans) < 0 ? 1 : 0) + (cmpVal(pair[1].val, ans) < 0 ? 1 : 0); }
    function pairsA(pool) {
      var out = [], x, y;
      for (x = 0; x < pool.length; x++) for (y = x + 1; y < pool.length; y++) {
        if (pool[x].mistake !== 'count-slip' || pool[y].mistake !== 'count-slip') out.push([pool[x], pool[y]]);
      }
      return out;
    }
    function pairsSlip(pool) {
      var out = [], x, y;
      for (x = 0; x < pool.length; x++) for (y = x + 1; y < pool.length; y++) out.push([pool[x], pool[y]]);
      return out;
    }
    function pairsB(pool) {
      var out = [], x, y;
      for (x = 0; x < diff.length; x++) for (y = 0; y < pool.length; y++) out.push([diff[x], pool[y]]);
      return out;
    }
    function pairsC(pool) {
      var out = [], x, sx;
      for (x = 0; x < pool.length; x++) { sx = shiftOf(pool[x]); if (sx) out.push([pool[x], sx]); }
      return out;
    }

    var slotNames = ['small', 'middle', 'big'], chosenSlot = pickOne(slotNames, r);
    var slotRank = chosenSlot === 'small' ? 0 : (chosenSlot === 'middle' ? 1 : 2);
    // 고른 자리를 먼저: 고른 짜임(자연) → 다른 짜임(자연) → 같은 차례로 메움 하나까지, 안 되면 다른 자리를 같은 차례로.
    // 메움 둘이 정답을 감싸는 짝(0.37·0.39)은 어느 자리도 안 될 때만
    function bySlot(tries) {
      var rest = shuffle([0, 1, 2], r), order = [slotRank], ri, ti, pi, all, hit;
      for (ri = 0; ri < rest.length; ri++) if (rest[ri] !== slotRank) order.push(rest[ri]);
      for (ri = 0; ri < order.length; ri++) {
        for (ti = 0; ti < tries.length; ti++) {
          all = tries[ti][0](tries[ti][1]); hit = [];
          for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[ri]) hit.push(all[pi]);
          if (hit.length) return { pair: pickOne(hit, r), slot: slotNames[order[ri]], pat: tries[ti][0] };
        }
      }
      return null;
    }
    function triesFor(make) {
      var ms = nat.concat(slips), tries = [[make, nat]], others = shuffle([pairsA, pairsB, pairsC], r), ti;
      for (ti = 0; ti < others.length; ti++) if (others[ti] !== make && (others[ti] === pairsA || diff.length)) tries.push([others[ti], nat]);
      tries.push([make, ms]);
      for (ti = 0; ti < others.length; ti++) if (others[ti] !== make && (others[ti] === pairsA || diff.length)) tries.push([others[ti], ms]);
      return tries;
    }
    function out(got, pat) {
      p.pattern = pat; p.slot = got.slot;
      return [{ text: got.pair[0].text, mistake: got.pair[0].mistake }, { text: got.pair[1].text, mistake: got.pair[1].mistake }];
    }

    var pat = diff.length ? pickOne(nat.length >= 2 ? ['A', 'A', 'B', 'C'] : ['A', 'B', 'B', 'C'], r) : 'A';
    var got = bySlot(triesFor(pat === 'C' ? pairsC : (pat === 'B' ? pairsB : pairsA))) || bySlot([[pairsSlip, nat.concat(slips)]]);
    if (got) return out(got, got.pat === pairsC ? 'C' : (got.pat === pairsB ? 'B' : 'A'));
    var merged = nat.concat(slips, diff);
    p.pattern = 'A'; p.slot = slotNames[rankOf([merged[0], merged[1]])];
    return [{ text: merged[0].text, mistake: merged[0].mistake }, { text: merged[1].text, mistake: merged[1].mistake }];
  }

  function hintFor(mistake, p) {
    var k = p ? p.kind : '', f = p ? p.form : '';
    if (mistake === 'pick-a' || mistake === 'pick-b') return k === 'cmp-sub' ? '두 수의 차를 구해요' : '큰 수를 작은 수로 나눠요';
    if (mistake === 'other-part' && (k === 'ratio-whole' || k === 'rate-whole')) return '전체가 기준량이에요';
    if (mistake === 'swap' && k === 'pct-from-frac') return '분자를 분모로 나눠요';
    if (mistake === 'rest-dec' && k === 'use-salt') return '소금 양을 소금물 양으로 나눠요';
    if (mistake === 'other-count' && k === 'pct-grid') return '색칠한 칸을 세어요';
    if (HINTS[mistake] === '100을 곱하거나 나눠요') return k === 'pct-to-rate' ? '백분율을 100으로 나눠요' : '비율에 100을 곱해요';
    if (mistake === 'sale-drop') return '깎아 준 금액 ÷ 원래 가격이에요';
    if (mistake === 'count-slip' && k.indexOf('ratio-') === 0) {
      return k === 'ratio-base' ? (f === 'base' ? '「:」 오른쪽이 기준량이에요' : '「:」 왼쪽이 비교하는 양이에요') : '두 수를 그대로 써요';
    }
    if (mistake === 'swap' || mistake === 'other-part' || mistake === 'pick-other') {
      if (k === 'ratio-read') return (f === 'and' || f === 'dae') ? '말한 차례대로 써요' : '「~에 대한」 앞이 기준량이에요';
      if (k === 'ratio-write') return '묻는 말에서 「~에 대한」을 찾아요';
      if (k === 'ratio-base') return f === 'base' ? '「:」 오른쪽이 기준량이에요' : '「:」 왼쪽이 비교하는 양이에요';
      if (k.indexOf('rate-') === 0) return '기준량으로 나눠요';
    }
    if (mistake === 'whole' || mistake === 'whole-swap' || mistake === 'other-whole' || mistake === 'sum' || mistake === 'sum-swap' || mistake === 'other-sum' || mistake === 'add-base' || mistake === 'whole-dec' || mistake === 'minus-base') {
      return k.indexOf('rate-') === 0 ? '비교하는 양 ÷ 기준량이에요' : '두 수를 그대로 써요';
    }
    if (mistake === 'sub' || mistake === 'one-more' || mistake === 'one-less') return f === 'density' ? '인구 ÷ 넓이예요' : '간 거리 ÷ 걸린 시간이에요';
    if (mistake === 'count') return (k === 'pct-vote' || k === 'pct-success') ? '전체 수로 나눠요' : '전체가 100칸이 아니에요';
    if (mistake === 'rest') {
      if (k === 'pct-grid') return '색칠한 부분을 봐요';
      if (k === 'pct-from-dec' || k === 'pct-from-frac') return '100에서 빼지 않아요';
      return '묻는 쪽을 봐요';
    }
    if (mistake === 'rest-dec') return k === 'pct-to-rate' ? '100에서 빼지 않아요' : '비교하는 양으로 구해요';
    if (mistake === 'compare-amount') {
      if (f === 'speed') return '간 거리만 보지 않아요';
      if (f === 'density') return '인구만 보지 않아요';
      if (f === 'salt') return '소금 양만 보지 않아요';
      if (f === 'vote') return '찬성한 사람 수만 보지 않아요';
      if (f === 'discount') return '깎아 준 금액만 보지 않아요';
    }
    return HINTS[mistake] || '다시 천천히 계산해 봐요';
  }

  function makeUnique(kind, seen, r, opts) {
    var i, p;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, opts);
      if (!seen[p.key]) { seen[p.key] = true; return p; }
    }
    seen[p.key] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, i, t, ok;
    if (lab === 1) {
      var ctx = pickOne(CMP_CONTEXTS, r), n = randInt(5, 8, r), ks = shuffle([2, 3, 4], r);
      var k1 = ['cmp-sub', 'cmp-div', 'cmp-sub'];
      for (i = 0; i < 3; i++) out.push(makeUnique(k1[i], seen, r, { ctx: ctx, n: n, k: ks[i], table: true }));
      return out;
    }
    if (lab === 7) {
      var picked = [], rest = [], labNum;
      for (labNum = 1; labNum <= 6; labNum++) {
        var ksLab = shuffle(PRACTICE_KINDS[labNum], r);
        picked.push(ksLab[0]);
        for (i = 1; i < ksLab.length; i++) rest.push(ksLab[i]);
      }
      rest = shuffle(rest, r);
      var all = picked.concat(rest.slice(0, 4)), probs = [];
      for (i = 0; i < all.length; i++) probs.push(makeUnique(all[i], seen, r, { table: false }));
      for (t = 0; t < 50; t++) {
        probs = shuffle(probs, r); ok = true;
        for (i = 1; i < probs.length; i++) if (probs[i].lab === probs[i - 1].lab) { ok = false; break; }
        if (ok) break;
      }
      return probs;
    }
    var kinds;
    if (lab === 2) kinds = [randInt(0, 1, r) === 0 ? 'ratio-write' : 'ratio-whole', 'ratio-read', 'ratio-base'];
    else if (lab === 3) kinds = ['rate-frac', 'rate-dec', 'rate-whole'];
    else if (lab === 4) kinds = [randInt(0, 1, r) === 0 ? 'use-speed' : 'use-density', 'use-salt', 'use-compare'];
    else if (lab === 5) kinds = ['pct-grid', randInt(0, 1, r) === 0 ? 'pct-from-dec' : 'pct-to-rate', 'pct-from-frac'];
    else if (lab === 6) kinds = ['pct-vote', 'pct-discount', randInt(0, 1, r) === 0 ? 'pct-success' : 'pct-compare'];
    else kinds = LAB_KINDS[1];
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  global.RatioCore = {
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, HINTS: HINTS, CMP_CONTEXTS: CMP_CONTEXTS, TOKEN_SETS: TOKEN_SETS,
    randInt: randInt, gcd: gcd, josa: josa, fmtDec: fmtDec, fmtFrac: fmtFrac, fmtRatio: fmtRatio, fmtPct: fmtPct, decOf: decOf,
    makeProblem: makeProblem, wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.RatioCore;
})(typeof window !== 'undefined' ? window : globalThis);
