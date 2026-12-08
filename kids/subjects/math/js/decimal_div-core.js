// 초등 6학년 1학기 '3. 소수의 나눗셈' 순수 계산 (DecDivCore, docs/math_6-1_decdiv_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['scale-tenth', 'scale-hundredth', 'scale-times'],
    2: ['div-easy', 'div-tenth', 'div-hundredth'],
    3: ['small-tenth', 'small-hundredth', 'div-tenth'],
    4: ['zero-append', 'zero-append', 'nat-dec'],
    5: ['zero-quotient', 'zero-quotient', 'zero-both'],
    6: ['estimate', 'estimate-point', 'story'],
    7: ['div-easy', 'div-tenth', 'div-hundredth', 'small-tenth', 'small-hundredth',
        'zero-append', 'zero-quotient', 'nat-dec', 'nat-dec', 'story']
  };
  var PRACTICE_KINDS = LAB_KINDS[7].slice();

  var STORIES = [
    { fact: '리본 {a} m를 {b}명이 똑같이 나누어 가져요.', question: '한 명은 몇 m일까요?', tail: '한 명은 {q} m예요' },
    { fact: '밀가루 {a} kg을 {b}봉지에 똑같이 나눠 담아요.', question: '한 봉지는 몇 kg일까요?', tail: '한 봉지는 {q} kg이에요' },
    { fact: '물 {a} L를 {b}병에 똑같이 나누어 담아요.', question: '한 병은 몇 L일까요?', tail: '한 병은 {q} L예요' },
    { fact: '철사 {a} cm를 {b}도막으로 똑같이 잘라요.', question: '한 도막은 몇 cm일까요?', tail: '한 도막은 {q} cm예요' },
    { fact: '길 {a} km를 {b}일 동안 똑같이 걸어요.', question: '하루에 몇 km씩 걸을까요?', tail: '하루에 {q} km예요' },
    { fact: '찰흙 {a} kg을 {b}명이 똑같이 나누어 가져요.', question: '한 명은 몇 kg일까요?', tail: '한 명은 {q} kg이에요' }
  ];

  var HINTS = {
    'rem-drop': '남은 수는 다음 자리로 넘겨요',
    'whole-only': '소수 부분도 함께 나눠요',
    'quot-up': '곱이 나누어지는 수를 넘지 않게 해요',
    'no-point': '소수점을 같은 자리에 찍어요',
    'point-shift': '소수점을 같은 자리에 찍어요',
    'no-zero': '몫의 일의 자리에 0을 써요',
    'stop-early': '남으면 끝에 0을 붙여 더 나눠요',
    'rem-digit': '나머지 뒤에 0을 붙여 더 나눠요',
    'rem-point': '나머지 뒤에 0을 붙여 더 나눠요',
    'skip-zero': '못 나누면 몫에 0을 써요',
    'count-slip': '한 자리씩 다시 나눠 봐요',
    'point-big': '몇 배인지 다시 봐요',
    'point-small': '몇 배인지 다시 봐요',
    'times-size': '소수점이 몇 칸 갔는지 봐요',
    'times-dir': '나누어지는 수가 작아지면 몫도 작아요',
    'est-near': '나누는 수의 배수 중 가까운 수로 어림해요',
    'est-point': '어림한 몫과 가까운 수를 골라요'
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
    '이에요': ['이에요', '예요'], '은': ['은', '는'], '을': ['을', '를'],
    '이': ['이', '가'], '으로': ['으로', '로'], '이라': ['이라', '라'], '이고': ['이고', '고']
  };
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), ch = s.charAt(s.length - 1), code;
    if (!ch) return false;
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return code >= 0x3131 && code <= 0x314e;
  }
  function josa(text, type) {
    var pair = JOSA[type] || JOSA['을'], s = String(text), tr = s.replace(/\s+$/g, '');
    var b = hasBatchim(tr), ch = tr.charAt(tr.length - 1), code = ch.charCodeAt(0);
    if (type === '으로') {
      if (/[178]$/.test(tr) || code === 0x3139 || (code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 === 8)) b = false;
    }
    return s + (b ? pair[0] : pair[1]);
  }

  function pow10(k) {
    var v = 1, i;
    for (i = 0; i < k; i++) v *= 10;
    return v;
  }
  function dec(n, p) { return { n: n, p: p || 0 }; }
  function norm(x) {
    var n = x.n | 0, p = (x.p || 0) | 0;
    if (n <= 0) return { n: 0, p: 0 };
    while (p > 0 && n % 10 === 0) { n = n / 10; p--; }
    return { n: n, p: p };
  }
  function fmt(x) {
    var d = norm(x), s;
    if (d.p === 0) return String(d.n);
    s = String(d.n);
    while (s.length <= d.p) s = '0' + s;
    return s.slice(0, s.length - d.p) + '.' + s.slice(s.length - d.p);
  }
  function padDec(x, p) {
    var s = String(x.n * pow10(Math.max(0, p - x.p)));
    if (p === 0) return s;
    while (s.length <= p) s = '0' + s;
    return s.slice(0, s.length - p) + '.' + s.slice(s.length - p);
  }
  function places(x) { return norm(x).p; }
  function digitsOf(x) { return String(norm(x).n); }
  function cmpDec(x, y) {
    var p = Math.max(x.p, y.p);
    return x.n * pow10(p - x.p) - y.n * pow10(p - y.p);
  }
  function shiftDec(x, k) {
    if (k >= 0) return x.p >= k ? norm(dec(x.n, x.p - k)) : norm(dec(x.n * pow10(k - x.p), 0));
    return norm(dec(x.n, x.p - k));
  }
  function div(a, b) {
    var na = norm(a), num;
    if (!b || b < 1 || na.p > 2) return null;
    num = na.n * pow10(2 - na.p);
    if (num % b !== 0) return null;
    return norm(dec(num / b, 2));
  }

  function longDiv(a, b) {
    var q = div(a, b), s, D = [], digits, pointAfter, appended, origLen, i;
    var quotient = [], steps = [], onesCol, cur = 0, lastStep = null, d, prod, rem;
    if (!q) return null;
    s = String(a.n);
    while (s.length <= a.p) s = '0' + s;
    for (i = 0; i < s.length; i++) D.push(Number(s.charAt(i)));
    pointAfter = s.length - a.p;
    appended = Math.max(0, q.p - a.p);
    digits = D.slice();
    for (i = 0; i < appended; i++) digits.push(0);
    origLen = digits.length - appended;
    onesCol = pointAfter - 1;

    for (i = 0; i < digits.length; i++) {
      cur = cur * 10 + digits[i];
      d = Math.floor(cur / b);
      if (lastStep) lastStep.bring.push(i);
      if (d === 0) {
        if (i >= onesCol) quotient.push({ col: i, digit: 0, zero: true });
      } else {
        if (lastStep) lastStep.show = cur;
        quotient.push({ col: i, digit: d, zero: false });
        prod = d * b;
        rem = cur - prod;
        lastStep = { col: i, product: prod, remain: rem, bring: [], show: 0 };
        steps.push(lastStep);
        cur = rem;
      }
    }
    return {
      digits: digits, pointAfter: pointAfter, origLen: origLen, appended: appended,
      hasPoint: a.p > 0, quotient: quotient, steps: steps, qPointAfter: pointAfter
    };
  }

  function hasWrittenZero(ld) {
    var i;
    for (i = 0; i < ld.quotient.length; i++) if (ld.quotient[i].zero) return true;
    return false;
  }

  function pickScale(r) {
    var i, N, b, M;
    for (i = 0; i < MAX_TRIES; i++) {
      b = randInt(2, 9, r);
      M = randInt(Math.ceil(100 / b), Math.floor(999 / b), r);
      N = M * b;
      if (N >= 100 && N <= 999 && N % 10 !== 0 && M % 10 !== 0) return { N: N, b: b, M: M };
    }
    return { N: 369, b: 3, M: 123 };
  }

  function pickCommon(kind, r) {
    var i, b, q, a, qn, ap, intA, ld, qs, k, bk, loA, hiA;
    if (kind === 'div-easy') {
      for (i = 0; i < MAX_TRIES; i++) {
        b = randInt(2, 4, r);
        ap = randInt(1, 2, r);
        var mx = Math.floor(9 / b);
        qn = randInt(1, mx, r) * pow10(ap) + randInt(1, mx, r) * (ap === 2 ? 10 : 1) + (ap === 2 ? randInt(1, mx, r) : 0);
        q = dec(qn, ap); a = dec(qn * b, ap); ld = longDiv(a, b);
        if (ld && ld.digits.length <= 4) return { a: a, b: b, q: q };
      }
      return { a: dec(48, 1), b: 2, q: dec(24, 1) };
    }
    if (kind === 'div-tenth' || kind === 'div-hundredth') {
      ap = kind === 'div-tenth' ? 1 : 2;
      for (i = 0; i < MAX_TRIES; i++) {
        b = randInt(2, 9, r);
        qn = randInt(pow10(ap) + 1, Math.floor((20 * pow10(ap) - 1) / b), r);
        if (qn % 10 === 0 || (qn * b) % 10 === 0) continue;
        a = dec(qn * b, ap); q = dec(qn, ap);
        intA = Math.floor(a.n / pow10(ap));
        if (intA < b || intA % b === 0 || intA > 19) continue;
        ld = longDiv(a, b);
        if (ld && ld.digits.length <= 4 && ld.appended === 0 && !hasWrittenZero(ld)) return { a: a, b: b, q: q };
      }
      return kind === 'div-tenth' ? { a: dec(64, 1), b: 4, q: dec(16, 1) } : { a: dec(735, 2), b: 5, q: dec(147, 2) };
    }
    if (kind === 'small-tenth' || kind === 'small-hundredth') {
      ap = kind === 'small-tenth' ? 1 : 2;
      for (i = 0; i < MAX_TRIES; i++) {
        b = randInt(2, 9, r);
        qn = ap === 1 ? randInt(1, 9, r) : randInt(11, 99, r);
        if (qn % 10 === 0 || (qn * b) % 10 === 0) continue;
        a = dec(qn * b, ap); q = dec(qn, ap);
        if (Math.floor(a.n / pow10(ap)) >= b) continue;
        ld = longDiv(a, b);
        if (ld && ld.digits.length <= 4 && ld.appended === 0) return { a: a, b: b, q: q };
      }
      return kind === 'small-tenth' ? { a: dec(24, 1), b: 3, q: dec(8, 1) } : { a: dec(135, 2), b: 5, q: dec(27, 2) };
    }
    if (kind === 'zero-append') {
      for (i = 0; i < MAX_TRIES; i++) {
        b = pickOne([2, 4, 5, 6, 8], r);
        qn = randInt(11, Math.floor(1999 / b), r);
        if (qn % 10 === 0 || Math.floor(qn / 10) % 10 === 0 || (qn * b) % 10 !== 0) continue;
        a = dec((qn * b) / 10, 1); q = dec(qn, 2);
        if (a.n % 10 === 0 || Math.floor(a.n / 10) > 19) continue;
        ld = longDiv(a, b);
        if (ld && ld.digits.length <= 4 && ld.appended === 1) return { a: a, b: b, q: q };
      }
      return { a: dec(34, 1), b: 4, q: dec(85, 2) };
    }
    if (kind === 'nat-dec') {
      for (i = 0; i < MAX_TRIES; i++) {
        b = pickOne([2, 4, 5, 8], r);
        intA = randInt(1, 19, r);
        if (intA % b === 0) continue;
        a = dec(intA, 0); q = div(a, b); ld = longDiv(a, b);
        if (q && q.p >= 1 && q.p <= 2 && ld && ld.digits.length <= 4) return { a: a, b: b, q: q };
      }
      return { a: dec(7, 0), b: 4, q: dec(175, 2) };
    }
    if (kind === 'zero-quotient') {
      for (i = 0; i < MAX_TRIES; i++) {
        b = randInt(2, 9, r);
        qn = randInt(1, Math.floor(19 / b), r) * 100 + randInt(1, 9, r);
        if ((qn * b) % 10 === 0) continue;
        a = dec(qn * b, 2); q = dec(qn, 2);
        // 소수 첫째 자리가 0이면 「0은 못 나눠서」가 어색 → 1 이상만
        if (Math.floor(a.n / 100) > 19 || Math.floor((a.n % 100) / 10) === 0) continue;
        ld = longDiv(a, b);
        if (ld && ld.digits.length <= 4 && ld.appended === 0) return { a: a, b: b, q: q };
      }
      return { a: dec(624, 2), b: 6, q: dec(104, 2) };
    }
    if (kind === 'zero-both') {
      for (i = 0; i < MAX_TRIES; i++) {
        b = pickOne([2, 4, 5, 6, 8], r);
        qn = randInt(1, Math.floor(19 / b), r) * 100 + randInt(1, 9, r);
        if ((qn * b) % 10 !== 0) continue;
        a = dec((qn * b) / 10, 1); q = dec(qn, 2);
        if (a.n % 10 === 0 || Math.floor(a.n / 10) > 19) continue;
        ld = longDiv(a, b);
        if (ld && ld.digits.length <= 4 && ld.appended === 1) return { a: a, b: b, q: q };
      }
      return { a: dec(42, 1), b: 4, q: dec(105, 2) };
    }
    if (kind === 'estimate' || kind === 'estimate-point') {
      for (i = 0; i < MAX_TRIES; i++) {
        k = randInt(3, 9, r);
        var bs = [], jb;
        for (jb = 2; jb <= 9; jb++) if (jb * k <= 20) bs.push(jb);
        b = pickOne(bs, r); bk = b * k;
        loA = Math.max(11, bk * 10 - (b * 5 - 1));
        hiA = Math.min(199, bk * 10 + (b * 5 - 1));
        if (loA > hiA) continue;
        qs = randInt(loA, hiA, r);
        if (qs === bk * 10 || qs % 10 === 0) continue;
        a = dec(qs, 1); q = div(a, b);
        if (q && longDiv(a, b).digits.length <= 4) return { a: a, b: b, q: q, k: k };
      }
      return { a: dec(192, 1), b: 4, q: dec(48, 1), k: 5 };
    }
    if (kind === 'story') {
      for (i = 0; i < MAX_TRIES; i++) {
        b = randInt(2, 6, r);
        ap = randInt(1, 2, r);
        qs = randInt(pow10(ap), 19 * pow10(ap) + pow10(ap) - 1, r);
        if (qs % 10 === 0) continue;
        a = dec(qs, ap); q = div(a, b); ld = longDiv(a, b);
        if (q && q.n > 0 && ld && ld.digits.length <= 4) return { a: a, b: b, q: q };
      }
      return { a: dec(75, 1), b: 3, q: dec(25, 1) };
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, sc, d, a, b, q, expr, helper = null, fact = null;
    var board = false, question, answer, answerText, explain, pattern = null;

    if (kind === 'scale-tenth' || kind === 'scale-hundredth' || kind === 'scale-times') {
      sc = pickScale(r); b = sc.b;
      var sp = kind === 'scale-tenth' ? 1 : (kind === 'scale-hundredth' ? 2 : randInt(1, 2, r));
      a = dec(sc.N, sp); q = dec(sc.M, sp);
      helper = sc.N + ' ÷ ' + b + ' = ' + sc.M;
      expr = fmt(a) + ' ÷ ' + b;
      var ratio = sp === 1 ? '1/10' : '1/100';
      if (kind === 'scale-times') {
        var fwd = randInt(0, 1, r) === 0;
        answer = null; pattern = 'times';
        if (fwd) {
          answerText = ratio + '배';
          question = expr + '의 몫은 ' + sc.M + '의 몇 배?';
          explain = josa(fmt(a), '은') + ' ' + sc.N + '의 ' + ratio + '배라서 몫도 ' + sc.M + '의 ' + answerText + '예요.';
        } else {
          answerText = (sp === 1 ? '10' : '100') + '배';
          question = josa(sc.M, '은') + ' ' + expr + '의 몫의 몇 배?';
          explain = expr + '의 몫은 ' + josa(fmt(q), '이라') + ' ' + josa(sc.M, '은') + ' 그 몫의 ' + answerText + '예요.';
        }
      } else {
        answer = q; answerText = fmt(q); pattern = 'point';
        question = '몫은 얼마일까요?';
        explain = sc.N + ' ÷ ' + b + ' = ' + sc.M + '이고 ' + josa(fmt(a), '은') + ' ' + sc.N + '의 ' + ratio + '배라서 몫도 ' + ratio + '배인 ' + josa(answerText, '이에요') + '.';
      }
    } else {
      d = pickCommon(kind, r); a = d.a; b = d.b; q = d.q;
      answer = q; answerText = fmt(q);
      if (kind === 'estimate') {
        expr = null; answer = dec(d.k, 0); answerText = String(d.k); pattern = 'est';
        question = fmt(a) + ' ÷ ' + josa(b, '을') + ' 어림하면 약 몇일까요?';
        explain = josa(fmt(a), '을') + ' 약 ' + josa(b * d.k, '으로') + ' 어림하면 ' + (b * d.k) + ' ÷ ' + b + ' = ' + josa(d.k, '이라') + '서 몫은 약 ' + josa(d.k, '이에요') + '.';
      } else if (kind === 'estimate-point') {
        expr = null; pattern = 'point';
        question = '어림해 보고 고르세요. ' + fmt(a) + ' ÷ ' + b + '의 몫은?';
        explain = josa(fmt(a), '을') + ' 약 ' + josa(b * d.k, '으로') + ' 어림하면 ' + (b * d.k) + ' ÷ ' + b + ' = ' + josa(d.k, '이라') + '서 몫은 ' + d.k + '에 가까운 ' + josa(answerText, '이에요') + '.';
      } else if (kind === 'story') {
        var st = o.storyIdx !== undefined ? STORIES[o.storyIdx % STORIES.length] : pickOne(STORIES, r);
        expr = null;
        fact = st.fact.replace('{a}', fmt(a)).replace('{b}', String(b));
        question = st.question;
        explain = fmt(a) + ' ÷ ' + b + ' = ' + josa(answerText, '이라') + '서 ' + st.tail.replace('{q}', answerText) + '.';
      } else {
        board = true; expr = fmt(a) + ' ÷ ' + b;
        question = '계산하면 얼마일까요?';
        var intA = Math.floor(a.n / pow10(a.p));
        if (kind === 'div-easy' || kind === 'div-tenth' || kind === 'div-hundredth') {
          explain = digitsOf(a) + ' ÷ ' + b + ' = ' + digitsOf(q) + '처럼 나누고 소수점을 같은 자리에 찍으면 ' + josa(answerText, '이에요') + '.';
        } else if (kind === 'small-tenth' || kind === 'small-hundredth') {
          explain = '일의 자리 ' + josa(intA, '은') + ' ' + josa(b, '으로') + ' 못 나눠서 몫에 0.을 쓰고 ' + digitsOf(a) + ' ÷ ' + b + ' = ' + josa(digitsOf(q), '이라') + ' ' + josa(answerText, '이에요') + '.';
        } else if (kind === 'zero-append') {
          explain = josa(fmt(a), '을') + ' ' + josa(padDec(a, 2), '으로') + ' 보고 ' + (a.n * 10) + ' ÷ ' + b + ' = ' + digitsOf(q) + '처럼 나누면 ' + josa(answerText, '이에요') + '.';
        } else if (kind === 'nat-dec') {
          explain = josa(fmt(a), '을') + ' ' + josa(padDec(a, q.p), '으로') + ' 보고 나누면 ' + josa(answerText, '이에요') + '.';
        } else if (kind === 'zero-quotient') {
          var d1 = Math.floor((a.n % 100) / 10), d12 = a.n % 100;
          explain = '소수 첫째 자리 ' + josa(d1, '은') + ' ' + josa(b, '으로') + ' 못 나눠서 몫에 0을 쓰고 ' + josa(d12, '을') + ' 나누면 ' + josa(answerText, '이에요') + '.';
        } else {
          var ds1 = a.n % 10;
          explain = '소수 첫째 자리 ' + josa(ds1, '은') + ' ' + josa(b, '으로') + ' 못 나눠서 몫에 0을 쓰고 끝에 0을 붙여 ' + josa(ds1 * 10, '을') + ' 나누면 ' + josa(answerText, '이에요') + '.';
        }
      }
    }
    return {
      kind: kind, mode: 'pick', a: a, b: b, expr: expr, helper: helper, fact: fact, board: board,
      question: question, answer: answer, answerText: answerText, explain: explain,
      pattern: pattern, key: fmt(a) + '/' + b
    };
  }

  function isValidCand(x, ans) {
    var nx = norm(x);
    if (nx.n <= 0 || nx.p > 3) return false;
    if (nx.n >= 10000 * pow10(nx.p)) return false;
    return cmpDec(nx, ans) !== 0;
  }

  function pickPosChoices(bigList, smallList, ans, r) {
    var modes = [], pos, needB, needS, picked;
    if (bigList.length >= 2) modes.push(0);
    if (bigList.length >= 1 && smallList.length >= 1) modes.push(1);
    if (smallList.length >= 2) modes.push(2);
    if (!modes.length) return null;
    pos = pickOne(modes, r);
    needB = pos === 0 ? 2 : (pos === 1 ? 1 : 0);
    needS = 2 - needB;
    picked = smallList.slice(0, needS).concat(bigList.slice(0, needB));
    return [{ text: fmt(picked[0].x), mistake: picked[0].mistake }, { text: fmt(picked[1].x), mistake: picked[1].mistake }];
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, q = p.answer, a = p.a, b = p.b;
    if (k === 'scale-times') {
      p.pattern = 'times';
      var tSize = p.answerText === '1/10배' ? '1/100배' : (p.answerText === '1/100배' ? '1/10배' : (p.answerText === '10배' ? '100배' : '10배'));
      var tDir = p.answerText === '1/10배' ? '10배' : (p.answerText === '10배' ? '1/10배' : (p.answerText === '1/100배' ? '100배' : '1/100배'));
      return [{ text: tSize, mistake: 'times-size' }, { text: tDir, mistake: 'times-dir' }];
    }
    if (k === 'scale-tenth' || k === 'scale-hundredth' || k === 'estimate-point') {
      p.pattern = 'point';
      var bigP = [], smallP = [], seenP = {};
      seenP[fmt(q)] = true;
      function addP(list, x, mis) {
        var nx = norm(x), t = fmt(nx);
        if (!isValidCand(nx, q) || seenP[t]) return;
        seenP[t] = true;
        list.push({ x: nx, mistake: mis });
      }
      addP(bigP, shiftDec(q, 1), 'point-big'); addP(bigP, shiftDec(q, 2), 'point-big');
      addP(smallP, shiftDec(q, -1), 'point-small'); addP(smallP, shiftDec(q, -2), 'point-small');
      return pickPosChoices(bigP, smallP, q, r);
    }
    if (k === 'estimate') {
      p.pattern = 'est';
      var kv = q.n, bigE = [{ x: dec(kv + 1, 0), mistake: 'est-near' }, { x: dec(kv * 10, 0), mistake: 'est-point' }];
      var smallE = [{ x: dec(kv - 1, 0), mistake: 'est-near' }, { x: dec(kv - 2, 0), mistake: 'est-near' }];
      return pickPosChoices(shuffle(bigE, r), shuffle(smallE, r), q, r);
    }

    var qp = places(q), ld = longDiv(a, b), seen = {}, i;
    var numBig = [], numSmall = [], shapeMove = [], shapeOther = [];
    seen[fmt(q)] = true;
    function pushCand(x, mis, isMove) {
      var nx = norm(x), t = fmt(nx);
      if (!isValidCand(nx, q) || seen[t]) return;
      seen[t] = true;
      if (nx.p === qp) (cmpDec(nx, q) > 0 ? numBig : numSmall).push({ x: nx, mistake: mis });
      else (isMove ? shapeMove : shapeOther).push({ x: nx, mistake: mis });
    }

    var intA = Math.floor(a.n / pow10(a.p)), qInt = Math.floor(intA / b);
    var decStr = a.p > 0 ? String(a.n % pow10(a.p)) : '', decAcc = 0;
    while (decStr.length < a.p) decStr = '0' + decStr;
    for (i = 0; i < decStr.length; i++) decAcc = decAcc * 10 + Math.floor(Number(decStr.charAt(i)) / b);
    pushCand(dec(qInt * pow10(a.p) + decAcc, a.p), 'rem-drop', false);

    if (k.indexOf('div-') === 0 || k.indexOf('small-') === 0) {
      pushCand(dec(qInt * pow10(a.p) + (a.n % pow10(a.p)), a.p), 'whole-only', false);
    }
    if (k !== 'estimate' && k !== 'estimate-point') {
      var qs = digitsOf(q), d0 = Number(qs.charAt(0));
      if (d0 < 9) pushCand(dec(Number((d0 + 1) + qs.slice(1)), q.p), 'quot-up', false);
    }
    pushCand(dec(Number(digitsOf(q)), 0), cmpDec(q, dec(1, 0)) < 0 ? 'no-zero' : 'no-point', true);
    pushCand(shiftDec(q, 1), 'point-shift', true);
    pushCand(shiftDec(q, -1), 'point-shift', true);
    if (q.p === 2 && ld && ld.appended >= 1) pushCand(dec(Math.floor(q.n / 10), 1), 'stop-early', false);
    if (k === 'zero-append' || k === 'zero-both') {
      var q1 = Math.floor(q.n / 10), rem1 = a.n - q1 * b;
      if (rem1 > 0 && rem1 < 10) pushCand(dec(q1 * 10 + rem1, 2), 'rem-digit', false);
    }
    if (k === 'nat-dec') pushCand(dec(Math.floor(a.n / b) * 10 + (a.n % b), 1), 'rem-point', false);
    if (k === 'zero-quotient' || k === 'zero-both') {
      pushCand(dec(Math.floor(q.n / 100) * 10 + (q.n % 10), 1), 'skip-zero', false);
    }

    return arrangeChoices(p, q, { numBig: numBig, numSmall: numSmall, shapeMove: shapeMove, shapeOther: shapeOther, seen: seen }, r);
  }

  // 숫자/모양 갈래로 모은 오답 후보에서 짜임 A·B·C와 정답 자리(먼저 고르게)로 둘을 고른다
  // (6-2 DecDiv2Core도 같이 씀) pools = { numBig, numSmall, shapeMove, shapeOther, seen, noC?, patterns? } — noC면 C 짜임 대신 A, patterns는 짜임 뽑기 목록(4개)
  function arrangeChoices(p, q, pools, r) {
    var numBig = pools.numBig, numSmall = pools.numSmall, shapeMove = pools.shapeMove, shapeOther = pools.shapeOther;
    var seen = pools.seen, qp = places(q);
    // 메움(count-slip)은 따로 모아 두고, 고른 자리를 자연 오답으로 못 채울 때만 쓴다
    var nat = numBig.concat(numSmall), slips = [], lastQ = q.n % 10, dl;
    function addSlip(x) {
      var nx = norm(x), t = fmt(nx);
      if (nx.p !== qp || !isValidCand(nx, q) || seen[t]) return;
      seen[t] = true;
      slips.push({ x: nx, mistake: 'count-slip' });
    }
    for (dl = 1; dl <= 2; dl++) {
      if (lastQ + dl <= 9) addSlip(dec(q.n + dl, qp));
      if (lastQ - dl >= 1) addSlip(dec(q.n - dl, qp));
    }
    function rankOf(pair) {
      return (cmpDec(pair[0].x, q) < 0 ? 1 : 0) + (cmpDec(pair[1].x, q) < 0 ? 1 : 0);
    }
    function pairsA(pool) {
      var out = [], x, y;
      for (x = 0; x < pool.length; x++) for (y = x + 1; y < pool.length; y++) out.push([pool[x], pool[y]]);
      return out;
    }
    function pairsB(shapes, pool) {
      var out = [], x, y;
      for (x = 0; x < shapes.length; x++) for (y = 0; y < pool.length; y++) out.push([shapes[x], pool[y]]);
      return out;
    }
    function pairsC(pool) {
      var out = [], x, j, sx, dirs = [1, -1];
      for (x = 0; x < pool.length; x++) {
        for (j = 0; j < 2; j++) {
          sx = shiftDec(pool[x].x, dirs[j]);
          if (isValidCand(sx, q) && cmpDec(sx, pool[x].x) !== 0 && !seen[fmt(sx)]) out.push([pool[x], { x: sx, mistake: 'point-shift' }]);
        }
      }
      return out;
    }
    // 정답 자리(작은·가운데·큰)를 먼저 고르게 정하고, 자연 오답 짝 → 메움 섞은 짝 차례로 찾는다
    function bySlot(make) {
      var order = shuffle([0, 1, 2], r), tries = [make(nat), make(nat.concat(slips))], si, ti, hit, pi, all;
      for (si = 0; si < order.length; si++) {
        for (ti = 0; ti < tries.length; ti++) {
          all = tries[ti]; hit = [];
          for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[si]) hit.push(all[pi]);
          if (hit.length) return pickOne(hit, r);
        }
      }
      return null;
    }
    function out(pair) {
      return [{ text: fmt(pair[0].x), mistake: pair[0].mistake }, { text: fmt(pair[1].x), mistake: pair[1].mistake }];
    }

    // 자연 숫자 오답이 하나뿐이면(몫에 0 쓰기 등) 숫자 오답 둘이 드는 A를 줄여 메움을 막는다
    var pat = pickOne(pools.patterns || (nat.length >= 2 ? ['A', 'A', 'B', 'C'] : ['A', 'B', 'B', 'C']), r), got = null;
    if (pat === 'C' && !pools.noC) {
      got = bySlot(pairsC);
      if (got) { p.pattern = 'C'; return out(got); }
    }
    if (pat === 'B' && shapeMove.length + shapeOther.length > 0) {
      var first = randInt(0, 1, r) === 0 ? shapeMove : shapeOther, second = first === shapeMove ? shapeOther : shapeMove;
      got = (first.length && bySlot(function (pool) { return pairsB(first, pool); })) ||
        (second.length && bySlot(function (pool) { return pairsB(second, pool); })) || null;
      if (got) { p.pattern = 'B'; return out(got); }
    }
    p.pattern = 'A';
    got = bySlot(pairsA);
    if (got) return out(got);
    var merged = nat.concat(slips, shapeMove, shapeOther);
    return out([merged[0], merged[1]]);
  }

  function hintFor(mistake, p) {
    return HINTS[mistake] || '다시 생각해 봐요';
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
    var r = pickRng(rng), out = [], seen = {}, kinds, i, ok, t;
    if (lab === 7) {
      for (t = 0; t < 40; t++) {
        kinds = shuffle(PRACTICE_KINDS, r);
        ok = true;
        for (i = 1; i < kinds.length; i++) if (kinds[i] === kinds[i - 1]) { ok = false; break; }
        if (ok) break;
      }
      for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
      return out;
    }
    if (lab === 3) {
      kinds = shuffle(['small-tenth', 'small-hundredth', randInt(0, 1, r) === 0 ? 'div-tenth' : 'div-hundredth'], r);
    } else {
      kinds = LAB_KINDS[lab] || LAB_KINDS[1];
    }
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  global.DecDivCore = {
    LAB_KINDS: LAB_KINDS,
    PRACTICE_KINDS: PRACTICE_KINDS,
    HINTS: HINTS,
    STORIES: STORIES,
    randInt: randInt,
    josa: josa,
    fmt: fmt,
    norm: norm,
    div: div,
    places: places,
    digitsOf: digitsOf,
    longDiv: longDiv,
    dec: dec,
    pow10: pow10,
    cmpDec: cmpDec,
    shiftDec: shiftDec,
    isValidCand: isValidCand,
    pickPosChoices: pickPosChoices,
    arrangeChoices: arrangeChoices,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.DecDivCore;
})(typeof window !== 'undefined' ? window : globalThis);
