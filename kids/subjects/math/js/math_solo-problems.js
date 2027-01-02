// 초안: 안티그래비티 Neon, 검토: Claude
// 「✍️ 혼자 풀기」 문제 만들기·답 보기·막혔을 때 갈 관 (MathSoloProblems, 화면 없음, docs/math_solo_spec.md §2·§9)
(function (global) {
  'use strict';

  var MINUS = '\u2212';
  var TIMES = '\u00D7';
  var DIV = '\u00F7';

  var ADD_STORIES = [
    { unit: '장', make: function (a, b) { return ['색종이가 ' + a + '장 있었어요. ' + b + '장을 썼어요.', '남은 색종이는 몇 장일까요?']; } },
    { unit: '개', make: function (a, b) { return ['구슬이 ' + a + '개 있었어요. ' + b + '개를 친구에게 주었어요.', '남은 구슬은 몇 개일까요?']; } },
    { unit: '권', make: function (a, b) { return ['도서관에 책이 ' + a + '권 있었어요. ' + b + '권을 빌려 갔어요.', '남은 책은 몇 권일까요?']; } }
  ];
  var MUL_STORIES = [
    { unit: '개', make: function (a, b) { return ['귤이 한 상자에 ' + a + '개씩 있어요.', b + '상자에는 모두 몇 개일까요?']; } },
    { unit: '개', make: function (a, b) { return ['사탕이 한 봉지에 ' + a + '개씩 있어요.', b + '봉지에는 모두 몇 개일까요?']; } },
    { unit: '장', make: function (a, b) { return ['색종이가 한 묶음에 ' + a + '장씩 있어요.', b + '묶음에는 모두 몇 장일까요?']; } }
  ];
  var MUL32_STORIES = [
    { unit: '명', make: function (a, b) { return ['한 반에 학생이 ' + a + '명씩 있어요.', b + '반에는 모두 몇 명일까요?']; } },
    { unit: '쪽', make: function (a, b) { return ['책을 하루에 ' + a + '쪽씩 읽어요.', b + '일 동안 모두 몇 쪽을 읽을까요?']; } },
    { unit: '장', make: function (a, b) { return ['색종이가 한 묶음에 ' + a + '장씩 있어요.', b + '묶음에는 모두 몇 장일까요?']; } }
  ];

  function rand(rng) { return typeof rng === 'function' ? rng() : Math.random(); }
  function pick(list, rng) {
    var i = Math.floor(rand(rng) * list.length);
    return list[i < 0 ? 0 : (i >= list.length ? list.length - 1 : i)];
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function toSpeak(s) {
    return String(s || '')
      .replace(/\u2212/g, ' 빼기 ')
      .replace(/\u00D7/g, ' 곱하기 ')
      .replace(/\u00F7/g, ' 나누기 ')
      .replace(/\s+/g, ' ')
      .replace(/^\s+|\s+$/g, '');
  }
  function cleanDigits(v) { return String(v === undefined || v === null ? '' : v).replace(/[^0-9]/g, ''); }
  function subExplain(a, b, ans) {
    var ao = a % 10, at = Math.floor(a / 10) % 10, ah = Math.floor(a / 100);
    var bo = b % 10, bt = Math.floor(b / 10) % 10, bh = Math.floor(b / 100);
    var b1 = ao < bo ? 1 : 0;
    var oTop = ao + (b1 ? 10 : 0);
    var tAfter = at - b1;
    var b2 = tAfter < bt ? 1 : 0;
    var tTop = tAfter + (b2 ? 10 : 0);
    var hTop = ah - b2;
    return [
      '일의 자리: ' + oTop + ' ' + MINUS + ' ' + bo + ' = ' + (oTop - bo),
      '십의 자리: ' + tTop + ' ' + MINUS + ' ' + bt + ' = ' + (tTop - bt),
      '백의 자리: ' + hTop + ' ' + MINUS + ' ' + bh + ' = ' + (hTop - bh),
      a + ' ' + MINUS + ' ' + b + ' = ' + ans
    ];
  }

  // 식 하나(a 기호 b)짜리 문제. stories가 있으면 짧은 이야기로 낸다
  function calc(kind, a, op, b, answer, explain, stories, rng) {
    var st = stories ? pick(stories, rng) : null;
    var pair = st ? st.make(a, b) : ['', a + ' ' + op + ' ' + b];
    return {
      kind: st ? 'story' : kind, note: pair[0], question: pair[1],
      speak: toSpeak(pair[0] + ' ' + pair[1]),
      fields: [{ before: st ? '' : '=', answer: answer, after: st ? st.unit : '' }],
      explain: explain, expr: a + op + b, answerKey: String(answer)
    };
  }
  // 곱을 둘로 나눠 더하는 풀이: [[a1, b1], [a2, b2]]
  function mulExplain(parts, answer) {
    var made = parts.map(function (x) { return x[0] * x[1]; });
    return parts.map(function (x, i) { return x[0] + ' ' + TIMES + ' ' + x[1] + ' = ' + made[i]; })
      .concat(made[0] + ' + ' + made[1] + ' = ' + answer);
  }

  function buildAdd3(slot, rng) {
    var kind = slot === 1 ? pick(['sub-zero', 'sub-hundred'], rng) : 'sub-two';
    var p = global.ThreeDigitCore.makeProblem(kind, rng);
    return calc(kind, p.a, MINUS, p.b, p.answer, subExplain(p.a, p.b, p.answer), slot === 2 ? ADD_STORIES : null, rng);
  }

  function buildMul3(slot, rng) {
    var kind = slot === 0 ? 'carry-ones' : (slot === 1 ? 'carry-both' : pick(['carry-both', 'carry-ones'], rng));
    var p = global.MulOneCore.makeProblem(kind, rng);
    var ones = p.a % 10;
    return calc(kind, p.a, TIMES, p.b, p.answer, mulExplain([[p.a - ones, p.b], [ones, p.b]], p.answer), slot === 2 ? MUL_STORIES : null, rng);
  }

  function buildMul32(slot, rng) {
    var p = global.MulBigCore.makeProblem('two-two', rng);
    var ones = p.b % 10;
    return calc('two-two', p.a, TIMES, p.b, p.answer, mulExplain([[p.a, p.b - ones], [p.a, ones]], p.answer), slot === 2 ? MUL32_STORIES : null, rng);
  }

  function buildDiv3(slot, rng) {
    var core = global.DivConceptPractice;
    var x;
    if (slot === 0) {
      x = core.numbers(2, 9, 7, 40, false, rng);
      var q0 = x.n + '에서 ' + x.d + '씩 몇 번 빼면 0이 될까요?';
      return {
        kind: 'sub-count',
        note: '',
        question: q0,
        speak: toSpeak(q0),
        fields: [{ before: '', answer: x.q, after: '번' }],
        explain: [x.d + ' ' + TIMES + ' ' + x.q + ' = ' + x.n, x.n + ' ' + DIV + ' ' + x.d + ' = ' + x.q],
        expr: x.n + DIV + x.d,
        answerKey: String(x.q)
      };
    }
    x = core.numbers(2, 6, 9, 36, false, rng);
    var share = slot === 1;
    var note = share ? ('쿠키 ' + x.n + '개를 ' + x.d + '곳에 똑같이 나누어 놓아요.') : ('쿠키 ' + x.n + '개를 한 접시에 ' + x.d + '개씩 담아요.');
    var q = share ? '한 곳에 몇 개씩 놓을지 나눗셈식으로 써요.' : '접시가 몇 개 필요할지 나눗셈식으로 써요.';
    return {
      kind: share ? 'share' : 'group',
      note: note,
      question: q,
      speak: toSpeak(note + ' ' + q),
      fields: share
        ? [{ before: '', answer: x.n, after: '개 ' + DIV }, { before: '', answer: x.d, after: '곳 =' }, { before: '', answer: x.q, after: '개' }]
        : [{ before: '', answer: x.n, after: '개 ' + DIV }, { before: '', answer: x.d, after: '개 =' }, { before: '', answer: x.q, after: '접시' }],
      explain: [x.d + ' ' + TIMES + ' ' + x.q + ' = ' + x.n, x.n + ' ' + DIV + ' ' + x.d + ' = ' + x.q],
      expr: x.n + DIV + x.d,
      answerKey: x.n + '/' + x.d + '/' + x.q
    };
  }

  function buildTime2(slot, rng) {
    var core = global.TimeClockCore;
    var p, tot, h, m, exp, i, toHour, note, q;
    if (slot === 0) {
      p = core.makeProblem('h-to-min', rng);
      tot = p.h * 60 + p.m;
      q = core.fmtDur(tot) + '은 몇 분일까요?';
      exp = ['1시간은 60분이에요.'];
      if (p.h > 1) exp.push(p.h + '시간은 ' + (p.h * 60) + '분이에요.');
      exp.push((p.h * 60) + ' + ' + p.m + ' = ' + tot + '분');
      return {
        kind: 'h-to-min', note: '', question: q, speak: toSpeak(q),
        fields: [{ before: '', answer: tot, after: '분' }],
        explain: exp, expr: p.h + '시간' + p.m + '분', answerKey: String(tot)
      };
    }
    if (slot === 1) {
      p = core.makeProblem('min-to-h', rng);
      h = Math.floor(p.min / 60);
      m = p.min % 60;
      q = p.min + '분은 몇 시간 몇 분일까요?';
      exp = ['1시간은 60분이에요.'];
      if (h > 1) exp.push(h + '시간은 ' + (h * 60) + '분이에요.');
      exp.push(p.min + ' ' + MINUS + ' ' + (h * 60) + ' = ' + m);
      exp.push(p.min + '분 = ' + h + '시간 ' + m + '분');
      return {
        kind: 'min-to-h', note: '', question: q, speak: toSpeak(q),
        fields: [{ before: '', answer: h, after: '시간' }, { before: '', answer: m, after: '분' }],
        explain: exp, expr: p.min + '분', answerKey: String(p.min)
      };
    }
    p = null;
    for (i = 0; i < 60; i += 1) {
      var cand = core.makeProblem('elapsed', rng);
      if (cand.dur < 60) { p = cand; break; }
    }
    if (!p) p = { sh: 2, sm: 40, eh: 3, em: 10, dur: 30 };
    note = core.fmtTime(p.sh, p.sm) + '에 시작해서 ' + core.fmtTime(p.eh, p.em) + '에 끝났어요.';
    q = '걸린 시간은 몇 분일까요?';
    toHour = 60 - p.sm;
    exp = ['1시간은 60분이에요.', core.fmtTime(p.sh, p.sm) + '부터 ' + p.eh + '시까지 ' + toHour + '분'];
    if (p.em > 0) {
      exp.push(p.eh + '시부터 ' + core.fmtTime(p.eh, p.em) + '까지 ' + p.em + '분');
      exp.push(toHour + ' + ' + p.em + ' = ' + p.dur + '분');
    }
    return {
      kind: 'elapsed', note: note, question: q, speak: toSpeak(note + ' ' + q),
      fields: [{ before: '', answer: p.dur, after: '분' }],
      explain: exp, expr: p.sh + ':' + pad2(p.sm) + '~' + p.eh + ':' + pad2(p.em), answerKey: String(p.dur)
    };
  }

  function buildRaw(key, slot, rng) {
    if (key === 'add3') return buildAdd3(slot, rng);
    if (key === 'mul3') return buildMul3(slot, rng);
    if (key === 'divide3') return buildDiv3(slot, rng);
    if (key === 'time2') return buildTime2(slot, rng);
    return buildMul32(slot, rng);
  }

  function makeOne(key, slot, avoid, rng) {
    var skip = Array.isArray(avoid) ? avoid : [];
    var p = null, i;
    for (i = 0; i < 60; i += 1) {
      p = buildRaw(key, slot, rng);
      if (skip.indexOf(p.answerKey) === -1) return p;
    }
    return p;
  }

  function makeSet(key, rng) {
    var out = [], avoid = [], i, p;
    for (i = 0; i < 3; i += 1) {
      p = makeOne(key, i, avoid, rng);
      out.push(p);
      avoid.push(p.answerKey);
    }
    return out;
  }

  function check(problem, values) {
    var fields = problem && problem.fields ? problem.fields : [];
    var vals = Array.isArray(values) ? values : [];
    var i, s, allOk = fields.length > 0;
    for (i = 0; i < fields.length; i += 1) {
      s = cleanDigits(vals[i]);
      if (s === '') return { empty: i, ok: false };
      if (Number(s) !== Number(fields[i].answer)) allOk = false;
    }
    return { empty: -1, ok: allOk };
  }

  function formatWrong(prob, vals) {
    var s;
    if (prob.fields.length === 3) s = vals[0] + DIV + vals[1] + '=' + vals[2];
    else if (prob.fields.length === 2) s = prob.expr + '=' + vals[0] + '시간' + vals[1] + '분';
    else if (prob.fields[0].after === '분') s = prob.expr + '=' + vals[0] + '분';
    else s = prob.expr + '=' + vals[0];
    return s.slice(0, 20);
  }

  // ───────── 막혔을 때 갈 관: 문제 자리마다 한 계단 쉬운 것부터 (docs/math_solo_spec.md §9) ─────────
  var UNITS = {
    add_sub_three: '3-1 덧셈과 뺄셈', add_sub_two: '2-1 덧셈과 뺄셈', number_three: '2-1 세 자리 수', mul_by_one: '3-1 곱셈',
    mul_group: '2-1 곱셈', mul_three_two: '3-2 곱셈', division_concept: '3-1 나눗셈', time_clock: '2-2 시각과 시간'
  };
  // [화면, 관 번호, 관 이름]
  var BORROW_ONE = ['add_sub_three', 3, '받아내림 한 번'], SUB_TWO = ['add_sub_two', 4, '두 자리 − 두 자리'];
  var TIMES_WORD = ['mul_group', 3, '몇의 몇 배'], GROUPS = ['mul_group', 2, '묶어 세기'], PAIR = ['division_concept', 2, '곱셈구구 짝꿍'];
  var HOUR = ['time_clock', 3, '1시간은 60분'], MUL_CARRY = ['mul_by_one', 5, '올림 두 번'], MUL_TENS = ['mul_three_two', 4, '몇 × 몇십몇'];
  var HELP = {
    add3: [[BORROW_ONE, SUB_TWO], [BORROW_ONE, ['number_three', 4, '자릿값']], [BORROW_ONE, SUB_TWO]],
    mul3: [[['mul_by_one', 4, '일의 자리 올림'], ['mul_by_one', 2, '올림 없는 곱셈']], [MUL_CARRY, ['mul_by_one', 4, '일의 자리 올림']], [TIMES_WORD, MUL_CARRY]],
    divide3: [[GROUPS, PAIR], [PAIR, ['mul_group', 4, '곱셈식']], [GROUPS, PAIR]],
    time2: [[HOUR, ['add_sub_two', 2, '두 자리 + 두 자리']], [HOUR, SUB_TWO], [['time_clock', 2, '몇 시 몇 분 (1분)'], HOUR]],
    mul32: [[MUL_TENS, MUL_CARRY], [MUL_TENS, MUL_CARRY], [TIMES_WORD, MUL_TENS]]
  };
  function helpOf(key, slot) {
    return HELP[key][slot].map(function (x) {
      return { file: x[0], tab: x[1], title: x[2], label: UNITS[x[0]] + ' ' + x[1] + '관 · ' + x[2], href: x[0] + '.html?tab=' + x[1] };
    });
  }

  global.MathSoloProblems = { makeSet: makeSet, makeOne: makeOne, check: check, formatWrong: formatWrong, cleanDigits: cleanDigits, helpOf: helpOf };
})(typeof window !== 'undefined' ? window : globalThis);
