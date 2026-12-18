// 5-2 수학 4단원 소수의 곱셈: 연습 문제·보기·힌트 (DecimalPractice, 화면 코드 없음 · 시험 대상)
// 명세 docs/math_5-2_move_spec.md §4. 싣는 순서: shell → ladder → choice-slots → core → practice → labs-a → labs-b
// 문제 = { kind, question, answerText, wrongs:[{ token, mistake }], explain, a, b, helper?, order?, note?, pic? }
(function (global) {
  'use strict';

  var C = global.DecimalCore;
  var S = global.MathSlots;
  var PREFIX = 'dmul';

  function f(d) { return C.format(d); }
  function josa(word, type) { return global.MathExplorer.josa(String(word), type); }
  function ri(min, max, rng) { return C.randInt(min, max, rng); }
  function half(rng) { return ri(0, 1, rng) === 0; }

  // 소수점을 k칸 (오른쪽 +, 왼쪽 -)
  function shift(d, k) {
    if (k <= d.places) return C.dec(d.int, d.places - k);
    return C.dec(d.int * Math.pow(10, k - d.places), 0);
  }

  // ───────── 보기: 정답 자리(작은 쪽·가운데·큰 쪽)를 먼저 고르게 정하고 오답을 찾는다 ─────────

  // 소수점 자리만 다른 오답 둘. must(칸)를 주면 그 보기를 반드시 넣는다
  function pointWrongs(prod, rng, must) {
    var pool = [1, 2, -1, -2].map(function (k) { return { x: shift(prod, k), k: k }; });
    var list = S.pairs(pool, 0).filter(function (pair) {
      return must === undefined || pair[0].k === must || pair[1].k === must;
    });
    return S.bySlot([list], S.rankBy(function (c) { return c.k < 0; }), rng).pair;
  }

  // 자리 수는 같고 숫자가 다른 오답 둘: 더하기 실수, 곱셈 실수. 곱은 소수 한 자리(n × d의 10분의 1)
  function digitWrongs(n, d, rng) {
    var ans = n * d;
    var add = n * 10 + d;
    var seen = {};
    var pool = [];
    seen[ans] = true;
    function push(v, mistake) {
      if (v <= 0 || v % 10 === 0 || seen[v]) return;
      seen[v] = true;
      pool.push({ x: C.dec(v, 1), mistake: mistake });
    }
    push(add, 'add');
    [n * (d + 1), n * (d - 1), (n + 1) * d, (n - 1) * d, ans + 10, ans - 10].forEach(function (v) { push(v, 'mul-slip'); });
    return S.bySlot([S.pairs(pool, 0)], S.rankBy(function (c) { return c.x.int < ans; }), rng, {
      prefer: function (pair) { return pair[0].mistake === 'add' || pair[1].mistake === 'add'; }
    }).pair;
  }

  // 고른 실수 이름: 1보다 작은 수를 곱했는데 원래 수보다 크거나 같으면 too-big
  function pointMistake(x, base) {
    return base && C.compare(x, base) >= 0 ? 'too-big' : 'point';
  }

  function toWrongs(pair, textOf, mistakeOf) {
    return pair.map(function (c) { return { token: textOf(c.x), mistake: c.mistake || mistakeOf(c) }; });
  }

  // 살펴보기 활동의 3지선다 보기 (정답이 맨 앞, 화면이 섞는다)
  function pointTrio(prod, rng) {
    return [f(prod)].concat(pointWrongs(prod, rng).map(function (c) { return f(c.x); }));
  }

  // 자리 수 고르기: 정답보다 하나·둘 많거나 적은 수. 0자리는 내지 않는다
  function placeWrongs(total, rng) {
    var pool = [1, 2, -1, -2].filter(function (k) { return total + k >= 1; }).map(function (k) { return { x: total + k, k: k }; });
    return S.bySlot([S.pairs(pool, 0)], S.rankBy(function (c) { return c.k < 0; }), rng).pair.map(function (c) {
      return { token: c.x + '자리', mistake: 'count' };
    });
  }

  // ───────── 1·2관: 자연수 n × 소수 d(소수 한 자리의 숫자). 절반은 (소수) × (자연수) ─────────

  var STORIES = {
    nd: [
      { unit: 'kg', text: function (n, d) { return '잡곡 ' + n + ' kg의 ' + d + '배는 몇 kg일까요?'; } },
      { unit: 'L', text: function (n, d) { return '물 ' + n + ' L의 ' + d + '배는 몇 L일까요?'; } },
      { unit: 'm', text: function (n, d) { return '길이가 ' + n + ' m인 끈의 ' + d + '배는 몇 m일까요?'; } }
    ],
    dn: [
      { unit: 'L', text: function (n, d) { return '주스가 ' + d + ' L씩 ' + n + '병 있어요. 모두 몇 L일까요?'; } },
      { unit: 'kg', text: function (n, d) { return '설탕을 ' + d + ' kg씩 ' + n + '봉지 샀어요. 모두 몇 kg일까요?'; } },
      { unit: 'm', text: function (n, d) { return '끈을 ' + d + ' m씩 ' + n + '도막 잘랐어요. 모두 몇 m일까요?'; } }
    ]
  };

  function barPic(n, tenths) { return { type: 'bar', n: n, tenths: tenths }; }

  function makeCmp(kind, rng) {
    var n = ri(2, 9, rng);
    var d = kind === 'cmp-eq' ? 10 : kind === 'cmp-lt' ? ri(1, 9, rng) : ri(1, 2, rng) * 10 + ri(1, 9, rng);
    var b = C.dec(d, 1);
    var answer = { 'cmp-lt': '작아요', 'cmp-eq': '같아요', 'cmp-gt': '커요' }[kind];
    var why = { 'cmp-lt': '1보다 작은 수를 곱하면 작아져요.', 'cmp-eq': '1을 곱하면 그대로예요.', 'cmp-gt': '1보다 큰 수를 곱하면 커져요.' }[kind];
    var order = ['작아요', '같아요', '커요'];
    return {
      kind: kind, a: C.dec(n, 0), b: b,
      question: josa(n + ' × ' + f(b), 'eun') + ' ' + n + '보다 어떨까요?',
      answerText: answer, order: order,
      wrongs: order.filter(function (t) { return t !== answer; }).map(function (t) { return { token: t, mistake: 'cmp' }; }),
      explain: why, pic: barPic(n, d)
    };
  }

  // flip: true면 (소수) × (자연수)
  function makeTimes(kind, rng, flip) {
    var base = kind.indexOf('lt1') === 0 ? C.makeLab1(rng) : C.makeLab2(rng);
    var n = base.a.int;
    var d = base.b.int;
    var dn = flip === undefined ? half(rng) : flip;
    var a = dn ? base.b : base.a;
    var b = dn ? base.a : base.b;
    var prod = C.mul(a, b);
    var small = kind.indexOf('lt1') === 0 ? base.a : null;
    var helper = a.int + ' × ' + b.int + ' = ' + (n * d);
    var p = { kind: kind, a: a, b: b, pic: barPic(n, d) };
    function mistakeOf(c) { return pointMistake(c.x, small); }
    if (kind.slice(-5) === '-calc') {
      p.helper = helper;
      p.question = f(a) + ' × ' + f(b) + ' = ?';
      p.answerText = f(prod);
      p.wrongs = toWrongs(pointWrongs(prod, rng), f, mistakeOf);
      p.explain = josa(helper, 'ieyo') + '. 소수점을 한 칸 옮기면 ' + josa(f(prod), 'ieyo') + '.';
      return p;
    }
    var list = STORIES[dn ? 'dn' : 'nd'];
    var story = list[ri(0, list.length - 1, rng)];
    var withUnit = function (x) { return f(x) + ' ' + story.unit; };
    p.question = story.text(n, f(base.b));
    p.answerText = withUnit(prod);
    // 짜임을 섞으면 혼자 다른 숫자가 티 난다: 소수점 실수 둘, 또는 숫자 실수 둘
    p.wrongs = toWrongs(half(rng) ? pointWrongs(prod, rng) : digitWrongs(n, d, rng), withUnit, mistakeOf);
    p.times = dn;
    p.explain = f(a) + ' × ' + josa(f(b), 'eul') + ' 해요. ' + josa(helper, 'ieyo') + '. 소수점을 한 칸 옮기면 ' + josa(f(prod), 'ieyo') + '.';
    return p;
  }

  // 이어진 구간 셋(작은 차례로 고정). 정답 구간이 처음·가운데·끝에 고르게
  function makeGt1Est(rng) {
    var n = ri(2, 9, rng);
    var pos = ri(0, 2, rng);
    var w = pos === 2 ? 2 : ri(1, 2, rng);
    var b = C.dec(w * 10 + ri(1, 9, rng), 1);
    var start = w - pos;
    var order = [start, start + 1, start + 2].map(function (k) { return josa(n * k, 'gwa') + ' ' + n * (k + 1) + ' 사이'; });
    return {
      kind: 'gt1-est', a: C.dec(n, 0), b: b,
      question: josa(n + ' × ' + f(b), 'eun') + ' 어디쯤일까요?',
      answerText: order[pos], order: order,
      wrongs: order.filter(function (t, i) { return i !== pos; }).map(function (t) { return { token: t, mistake: 'est' }; }),
      explain: n + '의 ' + w + '배는 ' + n * w + ', ' + (w + 1) + '배는 ' + josa(n * (w + 1), 'ieyo') + '. ' + f(b) + '배는 그 사이예요.',
      pic: barPic(n, b.int)
    };
  }

  // ───────── 3·4관: 소수끼리 ─────────

  // 두 수의 숫자 x·y를 고른다. ok(x*y)가 맞을 때까지
  function pickTwo(range, ok, rng, digits) {
    for (var t = 0; t < 300; t += 1) {
      var x = ri(range[0], range[1], rng);
      var y = ri(range[2], range[3], rng);
      if (x % 10 === 0 || y % 10 === 0) continue;
      if (digits && (digits.indexOf(x % 10) < 0 || digits.indexOf(y % 10) < 0)) continue;
      if (ok(x * y)) return [x, y];
    }
    return null;
  }

  function makeSmall(kind, rng) {
    var xy = kind === 'll-zero'
      ? pickTwo([1, 9, 1, 9], function (v) { return v < 10; }, rng) || [2, 3]
      : pickTwo([2, 9, 2, 9], function (v) { return v > 10 && v % 10 !== 0; }, rng) || [8, 6];
    var a = C.dec(xy[0], 1);
    var b = C.dec(xy[1], 1);
    var prod = C.mul(a, b);
    var cell = kind === 'll-cell';
    var text = cell ? function (x) { return f(x) + ' m²'; } : f;
    return {
      kind: kind, a: a, b: b,
      note: cell ? '작은 한 칸의 넓이는 0.01 m²예요.' : '',
      question: cell ? '색칠한 곳의 넓이는 몇 m²일까요?' : f(a) + ' × ' + f(b) + ' = ?',
      answerText: text(prod),
      wrongs: toWrongs(pointWrongs(prod, rng), text, function () { return cell ? 'cell' : 'point'; }),
      explain: cell
        ? '0.01 m²가 ' + prod.int + '칸이라 ' + josa(text(prod), 'ieyo') + '.'
        : xy[0] + ' × ' + xy[1] + ' = ' + josa(prod.int, 'ieyo') + '. 소수 두 자리라서 ' + (kind === 'll-zero' ? '앞에 0을 채워 ' : '') + josa(f(prod), 'ieyo') + '.',
      pic: { type: 'grid', w: xy[0], h: xy[1], first: cell }
    };
  }

  function makeBig(kind, rng) {
    var xy;
    if (kind === 'gg-calc') {
      var lab = C.makeLab4(rng);
      xy = [lab.a.int, lab.b.int];
    } else if (kind === 'gg-zero') {
      xy = pickTwo([11, 29, 11, 29], function (v) { return v % 10 === 0 && v % 100 !== 0; }, rng) || [24, 15];
    } else {
      // 어림: 가까운 자연수가 뚜렷한 수만 (□.1 □.2 □.8 □.9)
      xy = pickTwo([11, 29, 11, 29], function () { return true; }, rng, [1, 2, 8, 9]) || [21, 19];
    }
    var a = C.dec(xy[0], 1);
    var b = C.dec(xy[1], 1);
    var prod = C.mul(a, b);
    var p = { kind: kind, a: a, b: b, pic: { type: 'area', a: a, b: b } };
    if (kind === 'gg-est') {
      var ra = Math.round(xy[0] / 10);
      var rb = Math.round(xy[1] / 10);
      var about = function (x) { return f(x) + '쯤'; };
      p.question = josa(f(a) + ' × ' + f(b), 'eun') + ' 얼마쯤일까요?';
      p.answerText = about(C.dec(ra * rb, 0));
      p.wrongs = toWrongs(pointWrongs(C.dec(ra * rb, 0), rng), about, function () { return 'est'; });
      p.explain = josa(f(a), 'eun') + ' ' + ra + '쯤, ' + josa(f(b), 'eun') + ' ' + rb + '쯤이에요. ' + ra + ' × ' + rb + ' = ' + josa(ra * rb, 'ieyo') + '.';
      return p;
    }
    var zero = kind === 'gg-zero';
    p.helper = xy[0] + ' × ' + xy[1] + ' = ' + prod.int;
    p.question = f(a) + ' × ' + f(b) + ' = ?';
    p.answerText = f(prod);
    // 360의 0을 먼저 지우고 두 칸을 옮긴 답(0.36)을 반드시 넣는다
    p.wrongs = toWrongs(pointWrongs(prod, rng, zero ? -1 : undefined), f, function (c) { return zero && c.k === -1 ? 'zero-first' : 'point'; });
    p.explain = josa(p.helper, 'ieyo') + '. ' + (zero
      ? C.formatRaw(prod) + '에서 끝자리 0을 지워 ' + josa(f(prod), 'ieyo') + '.'
      : '소수 두 자리라서 ' + josa(f(prod), 'ieyo') + '.');
    return p;
  }

  // ───────── 5관: 소수점 이동 ─────────

  // 끝자리가 0이 아닌 두 자리 수
  function twoDigits(rng) { return ri(1, 9, rng) * 10 + ri(1, 9, rng); }

  function tenText(k) { return k > 0 ? String(Math.pow(10, k)) : f(C.dec(1, -k)); }

  // k칸 옮기는 문제의 처음 수: 오른쪽이면 3.5·0.35, 왼쪽이면 35·350·3500
  function shiftBase(k, rng) {
    var v = twoDigits(rng);
    if (k > 0) return C.dec(v, ri(1, 2, rng));
    var z = ri(Math.max(0, -k - 2), k === -1 ? 1 : 2, rng);
    return C.dec(v * Math.pow(10, z), 0);
  }

  function moveText(k) { return '소수점이 ' + (k > 0 ? '오른쪽' : '왼쪽') + '으로 ' + Math.abs(k) + '칸'; }

  function makeMove(kind, rng) {
    var k = ri(1, 3, rng) * (kind === 'mv-up' ? 1 : -1);
    var a = shiftBase(k, rng);
    var prod = shift(a, k);
    return {
      kind: kind, a: a, b: k > 0 ? C.dec(Math.pow(10, k), 0) : C.dec(1, -k),
      question: f(a) + ' × ' + tenText(k) + ' = ?',
      answerText: f(prod),
      wrongs: toWrongs(pointWrongs(prod, rng), f, function () { return 'move'; }),
      explain: moveText(k) + ' 가서 ' + josa(f(prod), 'ieyo') + '.'
    };
  }

  var TENS = [-3, -2, -1, 1, 2, 3];

  function makeFind(rng) {
    // 정답 자리를 먼저 정하고, 그 자리에 설 수 있는 수를 고른다
    var pos = ri(0, 2, rng);
    var i = ri(pos === 2 ? 2 : pos, pos === 0 ? 3 : pos === 1 ? 4 : 5, rng);
    var k = TENS[i];
    var a = shiftBase(k, rng);
    var below = S.shuffle(TENS.slice(0, i), rng).slice(0, pos);
    var above = S.shuffle(TENS.slice(i + 1), rng).slice(0, 2 - pos);
    return {
      kind: 'mv-find', a: a, b: shift(a, k),
      question: f(a) + ' × □ = ' + f(shift(a, k)) + '에서 □에 알맞은 수는?',
      answerText: tenText(k),
      wrongs: below.concat(above).map(function (x) { return { token: tenText(x), mistake: 'find' }; }),
      explain: moveText(k) + ' 갔으니 ' + josa(tenText(k), 'eul') + ' 곱했어요.'
    };
  }

  function makeFact(rng) {
    var xy = half(rng)
      ? pickTwo([2, 9, 2, 9], function (v) { return v % 10 !== 0; }, rng) || [4, 7]
      : pickTwo([11, 59, 11, 59], function (v) { return v % 10 !== 0; }, rng) || [54, 59];
    var at = [[1, 2], [2, 1], [1, 1], [0, 2], [2, 0]];
    var pl = at[ri(0, at.length - 1, rng)];
    var a = C.dec(xy[0], pl[0]);
    var b = C.dec(xy[1], pl[1]);
    var prod = C.mul(a, b);
    return {
      kind: 'mv-fact', a: a, b: b,
      helper: xy[0] + ' × ' + xy[1] + ' = ' + prod.int,
      question: f(a) + ' × ' + f(b) + ' = ?',
      answerText: f(prod),
      wrongs: toWrongs(pointWrongs(prod, rng), f, function () { return 'point'; }),
      explain: '소수점 아래가 ' + pl[0] + ' + ' + pl[1] + ' = ' + prod.places + '자리라서 ' + josa(f(prod), 'ieyo') + '.'
    };
  }

  // ───────── 한 문제·한 판 ─────────

  function makeProblem(kind, rng, flip) {
    if (kind.indexOf('cmp-') === 0) return makeCmp(kind, rng);
    if (kind === 'gt1-est') return makeGt1Est(rng);
    if (kind.indexOf('lt1-') === 0 || kind.indexOf('gt1-') === 0) return makeTimes(kind, rng, flip);
    if (kind.indexOf('ll-') === 0) return makeSmall(kind, rng);
    if (kind.indexOf('gg-') === 0) return makeBig(kind, rng);
    if (kind === 'mv-find') return makeFind(rng);
    if (kind === 'mv-fact') return makeFact(rng);
    return makeMove(kind, rng);
  }

  // 관 번호(1~6) → 한 판. 1·2관의 계산과 이야기는 한쪽이 (소수) × (자연수)
  function makeRound(num, rng) {
    var flip = half(rng);
    if (num === 1) {
      var c = ri(0, 9, rng);
      return [makeProblem(c < 4 ? 'cmp-lt' : c < 8 ? 'cmp-gt' : 'cmp-eq', rng), makeProblem('lt1-calc', rng, flip), makeProblem('lt1-story', rng, !flip)];
    }
    if (num === 2) return [makeProblem('gt1-est', rng), makeProblem('gt1-calc', rng, flip), makeProblem('gt1-story', rng, !flip)];
    if (num === 3) return ['ll-cell', 'll-calc', 'll-zero'].map(function (k) { return makeProblem(k, rng); });
    if (num === 4) return ['gg-est', 'gg-calc', 'gg-zero'].map(function (k) { return makeProblem(k, rng); });
    if (num === 5) return ['mv-up', 'mv-down', half(rng) ? 'mv-find' : 'mv-fact'].map(function (k) { return makeProblem(k, rng); });
    return C.makeDrillSet(5, rng).map(function (p) {
      p.answerText = f(C.mul(p.a, p.b));
      return p;
    });
  }

  // 첫 오답에 나오는 글. 답이나 옮길 방향을 말하지 않는다
  function hintFor(mistake, p) {
    if (mistake === 'too-big') return '1보다 작은 수를 곱했어요. 커질까요?';
    if (mistake === 'add') return p.times ? '같은 양이 여러 번 있는 문제예요' : '몇 배를 구하는 문제예요';
    if (mistake === 'mul-slip') return '자연수 곱셈부터 다시 해 봐요';
    if (mistake === 'zero-first') return '0을 지우기 전에 소수점을 찍어요';
    if (mistake === 'cmp') return '곱하는 수를 1과 견주어 봐요';
    if (mistake === 'est') return p.kind === 'gt1-est' ? '1배와 2배가 얼마인지 먼저 봐요' : '두 수를 자연수로 바꿔 어림해요';
    if (mistake === 'cell') return '0.01이 몇 개인지 생각해 봐요';
    if (mistake === 'move') return p.kind === 'mv-up' ? '곱하는 수에 0이 몇 개인지 세어 봐요' : '소수점 아래가 몇 자리인지 세어 봐요';
    if (mistake === 'find') return '소수점이 어느 쪽으로 몇 칸 갔나요?';
    if (mistake === 'count') return '두 수의 소수점 아래 자리를 더해요';
    return '소수점 아래 자리 수를 다시 세어 봐요';
  }

  function hintsOf(p) {
    var out = {};
    p.wrongs.forEach(function (w) { out[w.mistake] = hintFor(w.mistake, p); });
    return out;
  }

  global.DecimalPractice = {
    PREFIX: PREFIX,
    KINDS: {
      1: ['cmp-lt', 'cmp-gt', 'cmp-eq', 'lt1-calc', 'lt1-story'],
      2: ['gt1-est', 'gt1-calc', 'gt1-story'],
      3: ['ll-cell', 'll-calc', 'll-zero'],
      4: ['gg-est', 'gg-calc', 'gg-zero'],
      5: ['mv-up', 'mv-down', 'mv-find', 'mv-fact']
    },
    shift: shift,
    pointTrio: pointTrio,
    placeWrongs: placeWrongs,
    makeProblem: makeProblem,
    makeRound: makeRound,
    hintFor: hintFor,
    hintsOf: hintsOf
  };
})(typeof window !== 'undefined' ? window : globalThis);
