// 초등 4학년 1학기 '6. 규칙 찾기' 순수 계산 (RuleFourCore, docs/math_4-1_rule_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;
  var BINGO_TRIES = 30;
  var STEPS = [1, 10, 100, 1000];

  var FIG_FAMILIES = {
    ell: function (n) { return 2 * n - 1; },
    tee: function (n) { return 3 * n - 2; },
    plus: function (n) { return 4 * n - 3; },
    square: function (n) { return n * n; },
    stair: function (n) { return n * (n + 1) / 2; }
  };

  var MUL_FAMILIES = {
    ones: { lines: ['1 × 1 = 1', '11 × 11 = 121', '111 × 111 = 12321'], nextExpr: '1111 × 1111', ans: 1234321, wrongs: [123321, 12344321] },
    nines: { lines: ['9 × 9 = 81', '99 × 99 = 9801'], nextExpr: '999 × 999', ans: 998001, wrongs: [99801, 9980001] },
    thirty7: { a: 37, step: 3, unit: 111, lines: ['37 × 3 = 111', '37 × 6 = 222', '37 × 9 = 333'], nextExpr: '37 × 12', ans: 444, wrongs: [434, 4444] },
    rep101: { a: 101, step: 11, unit: 1111, lines: ['101 × 11 = 1111', '101 × 22 = 2222', '101 × 33 = 3333'], nextExpr: '101 × 44', ans: 4444, wrongs: [4404, 44444] }
  };
  var MUL_KEYS = ['ones', 'nines', 'thirty7', 'rep101'];
  var MUL_WHICH_KEYS = ['thirty7', 'rep101'];

  var DIV_FAMILIES = {
    div11: { a: 110, b: 10, q: 11 },
    div101: { a: 1111, b: 11, q: 101 },
    div25: { a: 100, b: 4, q: 25 }
  };
  var DIV_KEYS = ['div11', 'div101', 'div25'];

  var LAB_KINDS = {
    1: ['grid-fill', 'grid-rule', 'grid-star'],
    2: ['fig-rule', 'fig-next', 'fig-tenth', 'fig-diff', 'fig-fifth'],
    3: ['eq-add', 'eq-sub', 'eq-blank'],
    4: ['mul-next', 'mul-which', 'div-next'],
    5: ['cal-three', 'cal-cross', 'eq-equal']
  };
  var KIND_ORDER = LAB_KINDS[1].concat(LAB_KINDS[2], LAB_KINDS[3], LAB_KINDS[4], LAB_KINDS[5]);

  var HINTS = {
    'dir-swap': '가로와 세로를 나눠 봐요',
    'one-dir': '↘은 → 한 칸 ↓ 한 칸',
    'place-slip': '자리를 맞춰 빼 봐요',
    'step-slip': '다시 세어 봐요',
    'count-slip': '다시 세어 봐요',
    'same-step': '늘어나는 수도 커져요',
    'linear-guess': '늘어나는 수도 커져요',
    'value-as-diff': '늘어난 수만 세요',
    'skip-step': '바로 다음만 구해요',
    'times-n': '첫째에서 9번 늘어나요',
    'operand-slip': '두 수 모두 규칙대로',
    'digit-copy': '곱하는 수 규칙을 봐요',
    'pattern-slip': '수의 배열을 다시 봐요',
    'ends-only': '세 수를 다 더해요',
    'same-dir': '한쪽이 크면 한쪽은 작게',
    'answer-sum': '□만 구해요',
    'grid-wrong': '가로·세로 규칙을 봐요',
    'other-blank': '그 수는 다른 빈칸에 알맞아요'
  };
  var FAMILY_HINTS = {
    ones: '가운데 수를 봐요',
    nines: '9와 0의 개수를 세어 봐요',
    thirty7: '세 자리 숫자를 봐요',
    rep101: '네 자리 숫자를 봐요'
  };
  var FAMILY_EXPLAIN = {
    ones: '1의 개수만큼 가운데 수가 커지므로 ',
    nines: '9가 하나 늘면 9와 0이 하나씩 늘므로 ',
    thirty7: '곱하는 수가 3씩 커지면 답의 자리도 커지므로 ',
    rep101: '곱하는 수가 11씩 커지면 답의 자리도 커지므로 '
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

  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/★ 칸/g, '별 칸').replace(/★/g, '별');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '');
    s = s.replace(/□는/g, '빈칸은').replace(/□가/g, '빈칸이').replace(/□를/g, '빈칸을');
    s = s.replace(/□ 칸/g, '빈칸').replace(/□/g, '빈칸');
    s = s.replace(/★ 칸/g, '별 칸').replace(/★/g, '별');
    s = s.replace(/↘/g, '오른쪽 아래').replace(/↙/g, '왼쪽 아래').replace(/→/g, '오른쪽').replace(/↓/g, '아래');
    s = s.replace(/([^\s=]+)\s*=\s*(\d+)(?!\s*[+\-−×÷])/g, function (_, lhs, rhs) {
      return josa(lhs, 'eun') + ' ' + rhs;
    });
    s = s.replace(/([^\s=]+)\s*=\s*/g, function (_, lhs) {
      return josa(lhs, 'eun') + ' ';
    });
    s = s.replace(/=/g, '은');
    s = s.replace(/×/g, ' 곱하기 ').replace(/÷/g, ' 나누기 ').replace(/\+/g, ' 더하기 ').replace(/[−-]/g, ' 빼기 ');
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function eqSpeak(fact, a, b, c) {
    var prefix = fact ? speakText(fact) + '. ' : '';
    return prefix + a + ' 더하기 ' + josa(b, 'gwa') + ' ' + c + ' 더하기 빈칸이 같아요. 빈칸에 알맞은 수는?';
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    if (!obj.speak) obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function makeGrid(rng) {
    var r = pickRng(rng), rows = randInt(3, 4, r), cols = 4, st = shuffle(STEPS, r);
    var stepC = st[0], stepR = st[1], start = randInt(1000, 9000, r), cells = [], i, j, row;
    for (i = 0; i < rows; i++) {
      row = [];
      for (j = 0; j < cols; j++) row.push(start + i * stepR + j * stepC);
      cells.push(row);
    }
    return { rows: rows, cols: cols, cells: cells, stepR: stepR, stepC: stepC };
  }

  function calDate(firstDay, r, c) { return r * 7 + c - firstDay + 1; }
  function calValid(firstDay, days, coords) {
    var i, d, out = [];
    for (i = 0; i < coords.length; i++) {
      d = calDate(firstDay, coords[i][0], coords[i][1]);
      if (d < 1 || d > days) return null;
      out.push(d);
    }
    return out;
  }

  function makeCalendar(rng, shape) {
    var r = pickRng(rng), sh = shape || 'row', t, firstDay, days, row, col, coords, mark;
    for (t = 0; t < MAX_TRIES; t++) {
      firstDay = randInt(0, 6, r);
      days = randInt(0, 1, r) === 0 ? 30 : 31;
      if (sh === 'row') {
        row = randInt(0, 5, r); col = randInt(0, 4, r);
        coords = [[row, col], [row, col + 1], [row, col + 2]];
      } else if (sh === 'col') {
        row = randInt(0, 3, r); col = randInt(1, 5, r);
        coords = [[row, col], [row + 1, col], [row + 2, col]];
      } else if (sh === 'diag') {
        row = randInt(0, 3, r); col = randInt(0, 4, r);
        coords = [[row, col], [row + 1, col + 1], [row + 2, col + 2]];
      } else {
        row = randInt(0, 4, r); col = randInt(0, 5, r);
        coords = [[row, col], [row, col + 1], [row + 1, col], [row + 1, col + 1]];
      }
      mark = calValid(firstDay, days, coords);
      if (mark) return { firstDay: firstDay, days: days, mark: mark, dates: mark.slice() };
    }
    mark = sh === 'row' ? [9, 10, 11] : (sh === 'col' ? [9, 16, 23] : (sh === 'diag' ? [9, 17, 25] : [9, 10, 16, 17]));
    return { firstDay: 0, days: 31, mark: mark, dates: mark.slice() };
  }

  function makeEqAddData(r, diffSteps) {
    var a0 = randInt(100, 400, r), b0 = randInt(100, 400, r), st = shuffle([10, 20, 50, 100], r);
    var da = st[0], db = diffSteps ? st[1] : pickOne([10, 20, 50, 100], r), lines = [], i;
    for (i = 0; i < 4; i++) lines.push((a0 + i * da) + ' + ' + (b0 + i * db) + ' = ' + (a0 + b0 + i * (da + db)));
    return { lines: lines, a4: a0 + 4 * da, b4: b0 + 4 * db, c4: a0 + b0 + 4 * (da + db), da: da, db: db };
  }

  function makeProblem(kind, rng, ctx) {
    var r = pickRng(rng), o = ctx || {}, g, i, j, k, dir, marks, step, star, ans, q, ex, fact;
    if (kind === 'grid-fill') {
      g = makeGrid(r);
      var rowsIdx = shuffle(g.rows === 3 ? [0, 1, 2] : [0, 1, 2, 3], r);
      var colsIdx = shuffle([0, 1, 2, 3], r), blanks = [], used = {}, ansVals = [], traps = [], br, bc, v;
      for (i = 0; i < g.rows; i++) for (j = 0; j < g.cols; j++) used[g.cells[i][j]] = true;
      for (i = 0; i < 3; i++) {
        br = rowsIdx[i]; bc = colsIdx[i];
        blanks.push([br, bc]);
        ansVals.push(g.cells[br][bc]);
      }
      for (i = 0; i < 3 && traps.length < 2; i++) {
        br = blanks[i][0]; bc = blanks[i][1];
        v = g.cells[0][0] + br * g.stepC + bc * g.stepR;
        if (!used[v] && v <= 99999) { used[v] = true; traps.push(v); }
      }
      var fallDeltas = [g.stepC, -g.stepC, g.stepR, -g.stepR, 2 * g.stepC, 2 * g.stepR, 1, -1, 10, -10, 11, -11, 101, -101];
      for (i = 0; i < fallDeltas.length && traps.length < 2; i++) {
        v = ansVals[0] + fallDeltas[i];
        if (!used[v] && v > 0 && v <= 99999) { used[v] = true; traps.push(v); }
      }
      return finishProblem({
        kind: kind, mode: 'fill', fact: '규칙을 찾아 빈칸을 채워요', question: '빈칸에 알맞은 수를 넣어요',
        answerText: '', explain: '가로 ' + g.stepC + '씩, 세로 ' + g.stepR + '씩 커지는 수 배열표예요.',
        grid: { rows: g.rows, cols: g.cols, stepR: g.stepR, stepC: g.stepC, cells: g.cells, blanks: blanks },
        blanks: blanks, chips: shuffle(ansVals.concat(traps), r)
      });
    }
    if (kind === 'grid-rule') {
      g = makeGrid(r); dir = o.dir || pickOne(['→', '↓', '↘'], r);
      if (dir === '→') {
        i = randInt(0, g.rows - 1, r); j = randInt(0, 1, r);
        marks = [[i, j], [i, j + 1], [i, j + 2]]; step = g.stepC;
      } else if (dir === '↓') {
        i = randInt(0, g.rows - 3, r); j = randInt(0, 3, r);
        marks = [[i, j], [i + 1, j], [i + 2, j]]; step = g.stepR;
      } else {
        i = randInt(0, g.rows - 3, r); j = randInt(0, 1, r);
        marks = [[i, j], [i + 1, j + 1], [i + 2, j + 2]]; step = g.stepR + g.stepC;
      }
      ans = step + '씩 커져요';
      ex = (dir === '↘' ? '오른쪽 아래로 가며 두 방향을 더해 ' : '칠한 두 칸의 차가 같아 ') + josa(step + '씩 커지는 규칙', 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', dir: dir, fact: dir + ' 방향으로 칠했어요', question: '칠한 수는 몇씩 커져요?',
        answerText: ans, explain: ex, grid: { rows: g.rows, cols: g.cols, stepR: g.stepR, stepC: g.stepC, cells: g.cells, marks: marks }
      });
    }
    if (kind === 'grid-star') {
      g = makeGrid(r); i = randInt(0, g.rows - 1, r); j = (i + randInt(1, 3, r)) % 4;
      star = [i, j]; ans = g.cells[i][j];
      return finishProblem({
        kind: kind, mode: 'pick', fact: '', question: '★에 알맞은 수는?', answerText: String(ans),
        explain: '가로는 ' + g.stepC + '씩, 세로는 ' + g.stepR + '씩 커지므로 ' + josa(String(ans), 'ieyo') + '.',
        grid: { rows: g.rows, cols: g.cols, stepR: g.stepR, stepC: g.stepC, cells: g.cells, star: star }
      });
    }
    if (kind === 'fig-rule' || kind === 'fig-next' || kind === 'fig-tenth' || kind === 'fig-diff' || kind === 'fig-fifth') {
      var fam = o.family || pickOne(kind === 'fig-rule' || kind === 'fig-tenth' ? ['ell', 'tee', 'plus'] : ['ell', 'tee', 'plus', 'square', 'stair'], r);
      var fn = FIG_FAMILIES[fam], d = fn(2) - fn(1);
      if (kind === 'fig-rule') {
        return finishProblem({
          kind: kind, mode: 'pick', family: fam, fact: '', question: '사각형이 몇 개씩 늘어나요?',
          answerText: d + '개씩', explain: '다음 모양마다 사각형이 ' + josa(d + '개씩 늘어나는 규칙', 'ieyo') + '.',
          fig: { family: fam, show: 3 }
        });
      }
      if (kind === 'fig-next' || kind === 'fig-fifth') {
        var n = kind === 'fig-next' ? 4 : 5;
        ans = fn(n);
        q = (kind === 'fig-next' ? '넷째' : '다섯째') + ' 모양의 사각형은 몇 개?';
        ex = '앞 모양에 ' + (fn(n) - fn(n - 1)) + '개를 더하면 ' + josa(String(ans), 'ieyo') + '.';
        return finishProblem({
          kind: kind, mode: 'pick', family: fam, fact: '', question: q, answerText: String(ans), explain: ex,
          fig: { family: fam, show: 3 }
        });
      }
      if (kind === 'fig-tenth') {
        ans = fn(10);
        return finishProblem({
          kind: kind, mode: 'pick', family: fam, fact: '', question: '열째 모양의 사각형은 몇 개?',
          answerText: String(ans), explain: '첫째 1개에서 ' + d + '개씩 9만큼 더 늘어나므로 ' + josa(String(ans), 'ieyo') + '.',
          fig: { family: fam, show: 3 }
        });
      }
      ans = fn(4) - fn(3);
      return finishProblem({
        kind: kind, mode: 'pick', family: fam, fact: '', question: '넷째는 셋째보다 몇 개 더 많아요?',
        answerText: String(ans), explain: '넷째 ' + fn(4) + '개에서 셋째 ' + fn(3) + '개를 빼면 ' + josa(String(ans), 'ieyo') + '.',
        fig: { family: fam, show: 3 }
      });
    }
    if (kind === 'eq-add') {
      var ea = makeEqAddData(r, false);
      ans = ea.a4 + ' + ' + ea.b4 + ' = ' + ea.c4;
      return finishProblem({
        kind: kind, mode: 'pick', fact: '', question: '다섯째 계산식은?', answerText: ans,
        explain: '앞의 수는 ' + ea.da + '씩, 뒤의 수는 ' + ea.db + '씩 커지므로 ' + josa(ans, 'ieyo') + '.',
        eq: { lines: ea.lines, last: '?' }, a4: ea.a4, b4: ea.b4, c4: ea.c4, da: ea.da, db: ea.db
      });
    }
    if (kind === 'eq-sub') {
      var a0 = randInt(10, 30, r) * 100, b0 = randInt(2, 8, r) * 100, sd = pickOne([50, 100, 200], r), slines = [];
      for (i = 0; i < 4; i++) slines.push((a0 + i * sd) + ' − ' + (b0 + i * sd) + ' = ' + (a0 - b0));
      var sa4 = a0 + 4 * sd, sb4 = b0 + 4 * sd, sc0 = a0 - b0;
      ans = sa4 + ' − ' + sb4 + ' = ' + sc0;
      return finishProblem({
        kind: kind, mode: 'pick', fact: '', question: '다섯째 계산식은?', answerText: ans,
        explain: '앞의 수와 빼는 수가 같이 ' + sd + '씩 커져 차가 같은 ' + josa(ans, 'ieyo') + '.',
        eq: { lines: slines, last: '?' }, a4: sa4, b4: sb4, c0: sc0, d: sd
      });
    }
    if (kind === 'eq-blank') {
      var eb = makeEqAddData(r, true), lastLine = eb.a4 + ' + □ = ' + eb.c4;
      return finishProblem({
        kind: kind, mode: 'pick', fact: '', question: '□에 알맞은 수는?', answerText: String(eb.b4),
        explain: '뒤의 수가 ' + eb.db + '씩 커지므로 ' + josa(String(eb.b4), 'ieyo') + '.',
        eq: { lines: eb.lines, last: lastLine }, da: eb.da, db: eb.db
      });
    }
    if (kind === 'mul-next') {
      var mk = o.family || pickOne(MUL_KEYS, r), mf = MUL_FAMILIES[mk];
      return finishProblem({
        kind: kind, mode: 'pick', family: mk, fact: '', question: '다음 계산식의 답은?',
        answerText: String(mf.ans), explain: FAMILY_EXPLAIN[mk] + josa(String(mf.ans), 'ieyo') + '.',
        eq: { lines: mf.lines.slice(), last: mf.nextExpr + ' = ?' }
      });
    }
    if (kind === 'mul-which') {
      var wk = o.family || pickOne(MUL_WHICH_KEYS, r), wf = MUL_FAMILIES[wk], wkN = randInt(4, 9, r);
      var wb = wf.step * wkN, wrhs = wf.unit * wkN;
      return finishProblem({
        kind: kind, mode: 'pick', family: wk, fact: '', question: wf.a + ' × □ = ' + wrhs + '에서 □는?',
        answerText: String(wb), explain: '곱하는 수가 ' + wf.step + '씩 커지면 답의 각 자리도 1씩 커지므로 ' + josa(String(wb), 'ieyo') + '.',
        eq: { lines: wf.lines.slice() }, rhs: wrhs
      });
    }
    if (kind === 'div-next') {
      var dk = o.family || pickOne(DIV_KEYS, r), df = DIV_FAMILIES[dk], stK = randInt(1, 3, r), dlines = [];
      for (i = 0; i < 3; i++) {
        k = stK + i;
        dlines.push((df.a * k) + ' ÷ ' + (df.b * k) + ' = ' + df.q);
      }
      var k4 = stK + 3;
      ans = (df.a * k4) + ' ÷ ' + (df.b * k4) + ' = ' + df.q;
      return finishProblem({
        kind: kind, mode: 'pick', family: dk, fact: '', question: '다음에 올 계산식은?', answerText: ans,
        explain: '나누어지는 수와 나누는 수가 같은 배수로 커져 몫이 같은 ' + josa(ans, 'ieyo') + '.',
        eq: { lines: dlines, last: '?' }, fam: df, k4: k4
      });
    }
    if (kind === 'cal-three') {
      var cal = makeCalendar(r, pickOne(['row', 'col', 'diag'], r)), mid = cal.mark[1];
      ans = mid * 3;
      return finishProblem({
        kind: kind, mode: 'pick', fact: '세 수의 합은 가운데 수로 구할 수 있어요', question: '칠한 세 수의 합은?',
        answerText: String(ans), explain: '가운데 수 ' + mid + '의 3배이므로 ' + josa(String(ans), 'ieyo') + '.',
        cal: { firstDay: cal.firstDay, days: cal.days, mark: cal.mark }
      });
    }
    if (kind === 'cal-cross') {
      var ccal = makeCalendar(r, 'cross'), cm = ccal.mark, ca = cm[0], cb = cm[1], cc = cm[2], cd = cm[3];
      fact = '대각선으로 마주 보는 두 수의 합은 같아요';
      return finishProblem({
        kind: kind, mode: 'pick', fact: fact, question: ca + ' + ' + cd + ' = ' + cb + ' + □',
        speak: eqSpeak(fact, ca, cd, cb), answerText: String(cc),
        explain: josa(String(ca), 'gwa') + ' ' + cd + '의 합 ' + (ca + cd) + '에서 ' + josa(String(cb), 'eul') + ' 빼면 ' + josa(String(cc), 'ieyo') + '.',
        cal: { firstDay: ccal.firstDay, days: ccal.days, mark: ccal.mark }, topLeft: ca
      });
    }
    if (kind === 'eq-equal') {
      var ea0 = randInt(15, 65, r), dl = randInt(2, 12, r), eb0 = randInt(dl + 10, 80, r);
      var ec = ea0 + dl, eans = eb0 - dl;
      return finishProblem({
        kind: kind, mode: 'pick', fact: '', question: ea0 + ' + ' + eb0 + ' = ' + ec + ' + □',
        speak: eqSpeak('', ea0, eb0, ec), answerText: String(eans),
        explain: josa(String(ea0), 'i') + ' ' + dl + ' 커졌으므로 ' + josa(String(eb0), 'eun') + ' ' + dl + ' 작아진 ' + josa(String(eans), 'ieyo') + '.',
        a: ea0, b: eb0, delta: dl
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function makeCollector(ansVal, suffix) {
    var out = [], used = {}, suf = suffix || '';
    used[ansVal] = true;
    function pushVal(v, mistake) {
      if (out.length >= 2 || v < 1 || used[v]) return;
      used[v] = true;
      out.push({ text: v + suf, mistake: mistake });
    }
    function fill(deltas, mistake) {
      for (var i = 0; i < deltas.length && out.length < 2; i++) pushVal(ansVal + deltas[i], mistake || 'count-slip');
    }
    return { out: out, pushVal: pushVal, fill: fill };
  }

  function pushEqChoice(out, usedLeft, ansLeft, eqStr, mistake) {
    var left = eqStr.split(' = ')[0];
    if (out.length >= 2 || left === ansLeft || usedLeft[left]) return;
    usedLeft[left] = true;
    out.push({ text: eqStr, mistake: mistake });
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, k = p.kind, ansN = parseInt(p.answerText, 10), col, out = [];
    if (k === 'grid-fill') return [];
    if (k === 'grid-rule') {
      var g = p.grid, sc = g.stepC, sr = g.stepR;
      col = makeCollector(ansN, '씩 커져요');
      if (p.dir === '→') {
        col.pushVal(sr, 'dir-swap');
        col.pushVal(half ? sc * 10 : (sc >= 10 ? sc / 10 : sc * 10), 'place-slip');
      } else if (p.dir === '↓') {
        col.pushVal(sc, 'dir-swap');
        col.pushVal(half ? sr * 10 : (sr >= 10 ? sr / 10 : sr * 10), 'place-slip');
      } else {
        col.pushVal(half ? sc : sr, 'one-dir');
        col.pushVal(half ? sc + 10 * sr : 10 * sc + sr, 'place-slip');
      }
      col.fill([10, 100, 1000, 1, -1, 20], 'place-slip');
      return col.out;
    }
    if (k === 'grid-star') {
      var gg = p.grid, st = gg.star, dStep = randInt(0, 1, r) === 0 ? gg.stepC : gg.stepR;
      col = makeCollector(ansN);
      col.pushVal(gg.cells[0][0] + st[0] * gg.stepC + st[1] * gg.stepR, 'dir-swap');
      col.pushVal(ansN + (half ? dStep : -dStep), 'step-slip');
      col.fill([gg.stepC, -gg.stepC, gg.stepR, -gg.stepR, 10, -10], 'step-slip');
      return col.out;
    }
    if (k === 'fig-rule') {
      col = makeCollector(ansN, '개씩');
      col.pushVal(ansN - 1, 'count-slip');
      col.pushVal(ansN + (half ? 1 : 2), 'count-slip');
      col.fill([1, -1, 2, 3], 'count-slip');
      return col.out;
    }
    if (k === 'fig-diff') {
      var fnD = FIG_FAMILIES[p.family];
      col = makeCollector(ansN);
      col.pushVal(fnD(3) - fnD(2), 'same-step');
      if (half) col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 1 : -1), 'count-slip');
      else col.pushVal(fnD(4), 'value-as-diff');
      col.fill([1, -1, 2, -2, 3], 'count-slip');
      return col.out;
    }
    if (k === 'fig-next' || k === 'fig-fifth') {
      var fnN = FIG_FAMILIES[p.family], nIdx = k === 'fig-next' ? 4 : 5, isLin = p.family === 'ell' || p.family === 'tee' || p.family === 'plus';
      col = makeCollector(ansN);
      if (isLin) col.pushVal(fnN(nIdx - 1) + (fnN(2) - fnN(1)) + (randInt(0, 1, r) === 0 ? 1 : -1), 'step-slip');
      else col.pushVal(2 * fnN(nIdx - 1) - fnN(nIdx - 2), 'linear-guess');
      if (half) col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 1 : -1), 'count-slip');
      else col.pushVal(fnN(nIdx + 1), 'skip-step');
      col.fill([1, -1, 2, -2, 3], 'count-slip');
      return col.out;
    }
    if (k === 'fig-tenth') {
      var fnT = FIG_FAMILIES[p.family], dT = fnT(2) - fnT(1);
      col = makeCollector(ansN);
      col.pushVal(10 * dT, 'times-n');
      col.pushVal(half ? fnT(9) : fnT(11), 'step-slip');
      col.fill([1, -1, dT, -dT, 2], 'step-slip');
      return col.out;
    }
    if (k === 'eq-add' || k === 'eq-sub' || k === 'div-next') {
      var usedL = {}, ansL = p.answerText.split(' = ')[0];
      if (k === 'eq-add') {
        pushEqChoice(out, usedL, ansL, p.a4 + ' + ' + (p.b4 - p.db) + ' = ' + (p.a4 + p.b4 - p.db), 'operand-slip');
        if (half) pushEqChoice(out, usedL, ansL, (p.a4 - p.da) + ' + ' + p.b4 + ' = ' + (p.a4 - p.da + p.b4), 'operand-slip');
        else pushEqChoice(out, usedL, ansL, (p.a4 + p.da) + ' + ' + (p.b4 + p.db) + ' = ' + (p.a4 + p.da + p.b4 + p.db), 'skip-step');
        pushEqChoice(out, usedL, ansL, (p.a4 + p.da) + ' + ' + p.b4 + ' = ' + (p.a4 + p.da + p.b4), 'operand-slip');
        pushEqChoice(out, usedL, ansL, p.a4 + ' + ' + (p.b4 + p.db) + ' = ' + (p.a4 + p.b4 + p.db), 'operand-slip');
      } else if (k === 'eq-sub') {
        pushEqChoice(out, usedL, ansL, p.a4 + ' − ' + (p.b4 - p.d) + ' = ' + (p.a4 - (p.b4 - p.d)), 'operand-slip');
        if (half) pushEqChoice(out, usedL, ansL, (p.a4 - p.d) + ' − ' + p.b4 + ' = ' + (p.a4 - p.d - p.b4), 'operand-slip');
        else pushEqChoice(out, usedL, ansL, (p.a4 + p.d) + ' − ' + (p.b4 + p.d) + ' = ' + p.c0, 'skip-step');
        pushEqChoice(out, usedL, ansL, (p.a4 + p.d) + ' − ' + p.b4 + ' = ' + (p.a4 + p.d - p.b4), 'operand-slip');
        pushEqChoice(out, usedL, ansL, p.a4 + ' − ' + (p.b4 + p.d) + ' = ' + (p.a4 - p.b4 - p.d), 'operand-slip');
      } else {
        var df = p.fam, k4 = p.k4;
        pushEqChoice(out, usedL, ansL, (df.a * k4) + ' ÷ ' + df.b + ' = ' + (df.q * k4), 'operand-slip');
        if (half) pushEqChoice(out, usedL, ansL, (df.a * (k4 + 1)) + ' ÷ ' + (df.b * (k4 + 1)) + ' = ' + df.q, 'skip-step');
        else if (k4 % 2 === 0) pushEqChoice(out, usedL, ansL, (df.a * k4) + ' ÷ ' + (df.b * 2) + ' = ' + (df.q * k4 / 2), 'operand-slip');
        else pushEqChoice(out, usedL, ansL, (df.a * (k4 + 2)) + ' ÷ ' + (df.b * (k4 + 2)) + ' = ' + df.q, 'skip-step');
        pushEqChoice(out, usedL, ansL, (df.a * (k4 + 1)) + ' ÷ ' + (df.b * (k4 + 1)) + ' = ' + df.q, 'skip-step');
      }
      return out;
    }
    col = makeCollector(ansN);
    if (k === 'eq-blank') {
      col.pushVal(ansN + (randInt(0, 1, r) === 0 ? p.db : -p.db), 'step-slip');
      if (half) col.pushVal(ansN + (p.da !== p.db ? p.da : 2 * p.db), 'step-slip');
      else col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 1 : -1), 'count-slip');
      col.fill([1, -1, p.db, -p.db, 2, -2], 'count-slip');
    } else if (k === 'mul-next') {
      var ws = MUL_FAMILIES[p.family].wrongs;
      col.pushVal(ws[0], 'pattern-slip');
      if (half) col.pushVal(ws[1], 'pattern-slip');
      else col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 1 : -1), 'count-slip');
      col.fill([1, -1, 10, -10, 2], 'count-slip');
    } else if (k === 'mul-which') {
      var mst = MUL_FAMILIES[p.family].step;
      col.pushVal(ansN + (randInt(0, 1, r) === 0 ? mst : -mst), 'step-slip');
      if (half) col.pushVal(Number(String(p.rhs).charAt(0)), 'digit-copy');
      else col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 1 : -1), 'count-slip');
      col.fill([1, -1, mst, -mst, 2], 'count-slip');
    } else if (k === 'cal-three') {
      col.pushVal(p.cal.mark[0] + p.cal.mark[2], 'ends-only');
      if (half) col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 3 : -3), 'count-slip');
      else col.pushVal(p.cal.mark[1] * 2, 'count-slip');
      col.fill([3, -3, 1, -1, 2, -2], 'count-slip');
    } else if (k === 'cal-cross') {
      col.pushVal(p.topLeft + 9, 'same-dir');
      col.pushVal(ansN + (half ? (randInt(0, 1, r) === 0 ? 1 : -1) : (randInt(0, 1, r) === 0 ? 7 : -7)), 'count-slip');
      col.fill([1, -1, 2, -2, 7], 'count-slip');
    } else if (k === 'eq-equal') {
      col.pushVal(p.b + p.delta, 'same-dir');
      if (half) col.pushVal(ansN + (randInt(0, 1, r) === 0 ? 1 : -1), 'count-slip');
      else col.pushVal(p.a + p.b, 'answer-sum');
      col.fill([1, -1, 2, -2, p.delta], 'count-slip');
    }
    return col.out;
  }

  function hintFor(mistake, p) {
    if (mistake === 'pattern-slip' && p && p.family && FAMILY_HINTS[p.family]) return FAMILY_HINTS[p.family];
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function keyOf(p) { return (p.question || '') + '|' + (p.fact || '') + '|' + (p.eq ? p.eq.lines.join(';') : ''); }
  function makeUnique(kind, seen, r, ctx) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, ctx); k = keyOf(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r, ctx); seen[keyOf(p)] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, kinds, i;
    if (lab === 1) {
      out.push(makeUnique('grid-fill', seen, r));
      out.push(makeUnique('grid-rule', seen, r, { dir: pickOne(['→', '↓', '↘'], r) }));
      out.push(makeUnique('grid-star', seen, r));
      return out;
    }
    if (lab === 2) {
      var isLin = randInt(0, 2, r) < 2;
      var fam = pickOne(isLin ? ['ell', 'tee', 'plus'] : ['square', 'stair'], r);
      kinds = isLin ? ['fig-rule', 'fig-next', 'fig-tenth'] : ['fig-diff', 'fig-next', 'fig-fifth'];
      for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r, { family: fam }));
      return out;
    }
    if (lab === 4) {
      var mf = pickOne(MUL_KEYS, r), wfPool = [], wk, dk = pickOne(DIV_KEYS, r);
      for (i = 0; i < MUL_WHICH_KEYS.length; i++) if (MUL_WHICH_KEYS[i] !== mf) wfPool.push(MUL_WHICH_KEYS[i]);
      wk = pickOne(wfPool, r);
      out.push(makeUnique('mul-next', seen, r, { family: mf }));
      out.push(makeUnique('mul-which', seen, r, { family: wk }));
      out.push(makeUnique('div-next', seen, r, { family: dk }));
      return out;
    }
    kinds = LAB_KINDS[lab] || LAB_KINDS[5];
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r));
    return out;
  }

  function tryOneBingo(kind, r) {
    var s, d, a, b, dl, c, k1, k2, call, ans, spk;
    if (kind === 'seq-step') {
      d = pickOne([10, 100, 1000], r); s = randInt(1000, 8000, r); ans = s + 3 * d;
      call = s + ', ' + (s + d) + ', ' + (s + 2 * d) + ' 다음 수는?';
      return { kind: kind, call: call, speak: speakText(call), answerText: String(ans) };
    }
    if (kind === 'fig-seq') {
      d = randInt(2, 5, r); s = randInt(1, 3, r); ans = s + 4 * d;
      call = s + ', ' + (s + d) + ', ' + (s + 2 * d) + ', ' + (s + 3 * d) + ' 다음 수는?';
      return { kind: kind, call: call, speak: speakText(call), answerText: String(ans) };
    }
    if (kind === 'eq-equal') {
      a = randInt(11, 55, r); dl = randInt(1, 9, r); b = randInt(dl + 5, 60, r);
      c = a + dl; ans = b - dl;
      call = a + ' + ' + b + ' = ' + c + ' + □';
      return { kind: kind, call: call, speak: eqSpeak('', a, b, c), answerText: String(ans) };
    }
    k1 = randInt(1, 3, r) * 3; k2 = randInt(4, 9, r) * 3;
    ans = 37 * k2;
    call = '37 × ' + k1 + ' = ' + (37 * k1) + '이면 37 × ' + josa(String(k2), 'eun') + '?';
    spk = speakText(call);
    return { kind: kind, call: call, speak: spk, answerText: String(ans) };
  }

  function makeBingo(rng) {
    var r = pickRng(rng), base = ['seq-step', 'seq-step', 'fig-seq', 'fig-seq', 'eq-equal', 'eq-equal', 'mul-clue', 'mul-clue'];
    var kinds = shuffle(base.concat([pickOne(['seq-step', 'fig-seq', 'eq-equal', 'mul-clue'], r)]), r), t, i, out, used, item;
    for (t = 0; t < BINGO_TRIES; t++) {
      out = []; used = {};
      for (i = 0; i < kinds.length; i++) {
        item = tryOneBingo(kinds[i], r);
        if (!item || used[item.answerText] || item.call.length > 25) { out = null; break; }
        used[item.answerText] = true; out.push(item);
      }
      if (out) return out;
    }
    return [
      { kind: 'seq-step', call: '3105, 3205, 3305 다음 수는?', speak: speakText('3105, 3205, 3305 다음 수는?'), answerText: '3405' },
      { kind: 'seq-step', call: '1200, 2200, 3200 다음 수는?', speak: speakText('1200, 2200, 3200 다음 수는?'), answerText: '4200' },
      { kind: 'fig-seq', call: '1, 4, 7, 10 다음 수는?', speak: speakText('1, 4, 7, 10 다음 수는?'), answerText: '13' },
      { kind: 'fig-seq', call: '1, 5, 9, 13 다음 수는?', speak: speakText('1, 5, 9, 13 다음 수는?'), answerText: '17' },
      { kind: 'eq-equal', call: '35 + 47 = 40 + □', speak: eqSpeak('', 35, 47, 40), answerText: '42' },
      { kind: 'eq-equal', call: '11 + 13 = 12 + □', speak: eqSpeak('', 11, 13, 12), answerText: '12' },
      { kind: 'mul-clue', call: '37 × 3 = 111이면 37 × 9는?', speak: speakText('37 × 3 = 111이면 37 × 9는?'), answerText: '333' },
      { kind: 'mul-clue', call: '37 × 3 = 111이면 37 × 12는?', speak: speakText('37 × 3 = 111이면 37 × 12는?'), answerText: '444' },
      { kind: 'mul-clue', call: '37 × 6 = 222이면 37 × 15는?', speak: speakText('37 × 6 = 222이면 37 × 15는?'), answerText: '555' }
    ];
  }

  global.RuleFourCore = {
    MUL_FAMILIES: MUL_FAMILIES, DIV_FAMILIES: DIV_FAMILIES, FIG_FAMILIES: FIG_FAMILIES,
    LAB_KINDS: LAB_KINDS, KIND_ORDER: KIND_ORDER, HINTS: HINTS,
    randInt: randInt, josa: josa, josaNum: josaNum, speakText: speakText,
    makeGrid: makeGrid, makeCalendar: makeCalendar, makeProblem: makeProblem,
    wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.RuleFourCore;
})(typeof window !== 'undefined' ? window : globalThis);
