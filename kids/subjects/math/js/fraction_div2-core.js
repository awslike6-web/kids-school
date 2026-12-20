// 초등 6학년 2학기 '1. 분수의 나눗셈' 순수 계산 (FracDiv2Core, docs/math_6-2_fracdiv_spec.md)
(function (global) {
  'use strict';

  var FC = global.FractionCore || (typeof require === 'function' ? require('./fraction_add-core.js') : null);
  var FR = global.FracReduceCore || (typeof require === 'function' ? require('./fraction_reduce-core.js') : null);
  var FD = global.FracDivCore || (typeof require === 'function' ? require('./fraction_div-core.js') : null);
  if (!FC || !FR || !FD) throw new Error('FractionCore, FracReduceCore, FracDivCore가 먼저 필요합니다');

  var MAX_TRIES = 200;

  var LAB_KINDS = {
    1: ['same-div-pic', 'same-div', 'same-story'],
    2: ['same-frac-pic', 'same-frac', 'same-frac-small'],
    3: ['diff-pic', 'diff-to-same', 'diff-div'],
    4: ['nf-pic', 'nf-div', 'nf-story'],
    5: ['ff-to-mul', 'ff-mul', 'ff-mul-reduce'],
    6: ['imp-div', 'mixed-div', 'ff-story']
  };

  var PRACTICE_KINDS = [
    'same-div', 'same-frac', 'same-frac-small',
    'diff-div', 'diff-div', 'nf-div',
    'ff-mul', 'ff-mul-reduce', 'imp-div', 'mixed-div'
  ];

  var HINTS = {
    'mul-num': { pic: '묶음 수를 세어 봐요', plain: '분자끼리 나눠요' },
    'keep-den': { pic: '몫은 묶음 수예요', plain: '분자끼리만 나눠요' },
    'sub-num': { pic: '묶음 수를 세어 봐요', plain: '빼지 말고 나눠요' },
    'count-slip': { pic: '다시 세어 봐요', plain: '다시 계산해 봐요' },
    'whole-plus': { pic: '꽉 찬 묶음만 세어요', plain: '몫이 자연수 부분이에요' },
    'whole-minus': { pic: '꽉 찬 묶음을 다시 세어요', plain: '대분수로 다시 바꿔 봐요' },
    'rem-over-den': { pic: '남은 칸은 한 묶음의 몇?', plain: '나머지를 나누는 수로 나눠요' },
    'quot-only': { pic: '남은 칸도 몫이에요', plain: '나머지도 분수로 써요' },
    'swap': { pic: '무엇으로 묶는지 봐요', plain: '나누어지는 수가 분자예요' },
    'num-only': { pic: '쪼갠 칸으로 다시 세어요', plain: '먼저 통분해요' },
    'mul-den-only': { pic: '칸이 아니라 묶음을 세어요', plain: '분자로 나눠요' },
    'div-only': { pic: '1을 쪼갠 칸으로 세어요', plain: '분모를 곱해요' }
  };
  // 그림 문제·식 문제 말이 같은 힌트
  var SAME_HINTS = {
    'keep-num': '분자에도 같은 수를 곱해요',
    'add-den': '분자에도 같은 수를 곱해요',
    'mul-den': '분모에 곱한 수만큼 곱해요',
    'mul-frac': '곱하지 말고 나눠요',
    'no-flip': '분모와 분자를 바꾸어 곱해요',
    'flip-first': '뒤의 분수를 바꿔요',
    'flip-both': '앞의 분수는 그대로예요',
    'swap-slip': '바꾼 수를 다시 봐요',
    'not-reduced': '기약분수로 나타내요',
    'frac-only': '먼저 가분수로 바꿔요',
    'drop-whole': '자연수까지 가분수로 바꿔요',
    'concat': '자연수 × 분모 + 분자예요'
  };
  Object.keys(SAME_HINTS).forEach(function (k) { HINTS[k] = { pic: SAME_HINTS[k], plain: SAME_HINTS[k] }; });

  var fallbackState = 135792468;
  function fallbackRng() { fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296; return fallbackState / 4294967296; }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = Math.min(Math.max(pickRng(rng)(), 0), 0.999999999999);
    return lo + Math.floor(r * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }

  function frac(w, n, d) { return { w: w, n: n, d: d }; }
  function lcm(x, y) { return FR.lcm(x, y); }

  function divFrac(f, g) {
    var af = FD.toImproper(f), bg = FD.toImproper(g);
    var raw = frac(0, af.n * bg.d, af.d * bg.n);
    return { raw: raw, answer: FR.simplify(raw) };
  }

  var UNIT_JOSA = { eul: ['을', '를'], i: ['이', '가'], ro: ['으로', '로'], eun: ['은', '는'] };
  function josaUnit(unit, type) { return unit + (UNIT_JOSA[type] || UNIT_JOSA.eun)[FD.UNIT_READ[unit] ? 0 : 1]; }

  function hasOnly2357(num) {
    [2, 3, 5, 7].forEach(function (pr) { while (num >= 1 && num % pr === 0) num = num / pr; });
    return num === 1;
  }

  function canUseNotReduced(raw) {
    if (!raw || raw.d <= 1 || raw.n % raw.d === 0) return false;
    var g = FR.gcd(raw.n, raw.d);
    return g > 1 && hasOnly2357(g);
  }

  // 단위분수로 나누기 비율을 1/4 이하(풀에서 약 1/6 이하)로 제한
  function capUnitDivisor(nonUnit, unit) {
    var out = nonUnit.slice(), maxU = Math.floor(nonUnit.length / 5), i, stride;
    if (maxU < 1 || unit.length === 0) return out;
    if (unit.length <= maxU) {
      for (i = 0; i < unit.length; i++) out.push(unit[i]);
      return out;
    }
    stride = unit.length / maxU;
    for (i = 0; i < maxU; i++) out.push(unit[Math.floor(i * stride)]);
    return out;
  }

  // 두 묶음을 반반으로 섞음
  function balanceTwo(a, b) {
    if (a.length === 0) return b.slice();
    if (b.length === 0) return a.slice();
    var small = a.length <= b.length ? a : b;
    var big = a.length <= b.length ? b : a;
    var out = small.slice(), stride = big.length / small.length, i;
    for (i = 0; i < small.length; i++) out.push(big[Math.floor(i * stride)]);
    return out;
  }

  function fitsMeasureWidth(cells, shaded, group) {
    if (cells > 12) return false;
    var full = Math.floor(shaded / group);
    return Math.max(cells, (full + 1) * group) <= 16;
  }

  var POOLS = {};
  function buildPool(kind) {
    var pool = [], nonUnit = [], unit = [], partA = [], partB = [];
    var a, b, c, d, p, q, r, s, k, L, P, R, nat, w1, w2, imp1, imp2, cells;

    if (kind === 'same-div-pic' || kind === 'same-div' || kind === 'same-story') {
      for (d = 3; d <= 12; d++) {
        for (b = 1; b < d; b++) {
          for (q = 2; q <= 6; q++) {
            a = b * q;
            if (a >= d) break;
            if (kind === 'same-div-pic' && !fitsMeasureWidth(d, a, b)) continue;
            (b === 1 ? unit : nonUnit).push({ f: frac(0, a, d), g: frac(0, b, d), q: q });
          }
        }
      }
      pool = capUnitDivisor(nonUnit, unit);
    } else if (kind === 'same-frac-pic' || kind === 'same-frac') {
      for (d = 3; d <= 12; d++) {
        for (b = 2; b < d; b++) {
          for (a = b + 1; a < d; a++) {
            if (a % b === 0) continue;
            q = Math.floor(a / b);
            if (q < 1 || q > 4) continue;
            if (kind === 'same-frac-pic' && !fitsMeasureWidth(d, a, b)) continue;
            pool.push({ f: frac(0, a, d), g: frac(0, b, d), q: q, rem: a % b });
          }
        }
      }
    } else if (kind === 'same-frac-small') {
      for (d = 3; d <= 12; d++) {
        for (a = 1; a < d; a++) {
          for (b = a + 1; b < d; b++) {
            pool.push({ f: frac(0, a, d), g: frac(0, b, d) });
          }
        }
      }
    } else if (kind === 'diff-pic' || kind === 'diff-to-same') {
      for (q = 2; q <= 6; q++) {
        for (k = 2; k <= 3; k++) {
          s = q * k;
          if (s > 12) continue;
          for (p = 1; p < q; p++) {
            if (FR.gcd(p, q) !== 1) continue;
            P = p * k;
            for (r = 1; r < s; r++) {
              if (FR.gcd(r, s) !== 1 || P === r) continue;
              if (kind === 'diff-pic') {
                if (P <= r || !fitsMeasureWidth(s, P, r)) continue;
              } else {
                if (r > 9 || P < 3) continue; // □ = 2면 작은 쪽 자연수 오답이 1 하나뿐
              }
              (r === 1 ? unit : nonUnit).push({
                f: frac(0, p, q), g: frac(0, r, s), k: k, L: s, P: P, R: r
              });
            }
          }
        }
      }
      pool = capUnitDivisor(nonUnit, unit);
    } else if (kind === 'diff-div') {
      var mNon = [], mUnit = [], nNon = [], nUnit = [];
      for (q = 2; q <= 12; q++) {
        for (s = 2; s <= 12; s++) {
          if (q === s) continue;
          L = lcm(q, s);
          if (L > 24) continue;
          var isMult = (q % s === 0 || s % q === 0);
          for (p = 1; p < q; p++) {
            if (FR.gcd(p, q) !== 1) continue;
            P = p * (L / q);
            for (r = 1; r < s; r++) {
              if (FR.gcd(r, s) !== 1) continue;
              R = r * (L / s);
              if (P === R) continue;
              var it = { f: frac(0, p, q), g: frac(0, r, s), L: L, P: P, R: R };
              if (isMult) (r === 1 ? mUnit : mNon).push(it);
              else (r === 1 ? nUnit : nNon).push(it);
            }
          }
        }
      }
      pool = balanceTwo(capUnitDivisor(mNon, mUnit), capUnitDivisor(nNon, nUnit));
    } else if (kind === 'nf-pic') {
      for (nat = 1; nat <= 4; nat++) {
        for (d = 2; d <= 6; d++) {
          cells = nat * d;
          if (cells > 12) continue;
          for (c = 1; c < d; c++) {
            if (FR.gcd(c, d) !== 1) continue;
            if (!fitsMeasureWidth(cells, cells, c)) continue;
            (c === 1 ? unit : nonUnit).push({ nat: nat, g: frac(0, c, d) });
          }
        }
      }
      pool = capUnitDivisor(nonUnit, unit);
    } else if (kind === 'nf-div') {
      for (nat = 2; nat <= 9; nat++) {
        for (d = 2; d <= 9; d++) {
          for (c = 1; c < d; c++) {
            if (FR.gcd(c, d) !== 1) continue;
            if (nat % c === 0) {
              if ((nat / c) * d > 60) continue;
              (c === 1 ? unit : nonUnit).push({ nat: nat, g: frac(0, c, d) });
            } else {
              partB.push({ nat: nat, g: frac(0, c, d) });
            }
          }
        }
      }
      pool = balanceTwo(capUnitDivisor(nonUnit, unit), partB);
    } else if (kind === 'nf-story') {
      for (nat = 2; nat <= 9; nat++) {
        for (d = 2; d <= 9; d++) {
          for (c = 1; c < d; c++) {
            if (FR.gcd(c, d) !== 1 || nat % c !== 0) continue;
            if ((nat / c) * d > 60) continue;
            (c === 1 ? unit : nonUnit).push({ nat: nat, g: frac(0, c, d) });
          }
        }
      }
      pool = capUnitDivisor(nonUnit, unit);
    } else if (kind === 'ff-to-mul' || kind === 'ff-mul' || kind === 'ff-mul-reduce') {
      for (b = 2; b <= 9; b++) {
        for (a = 1; a < b; a++) {
          if (FR.gcd(a, b) !== 1) continue;
          for (d = 2; d <= 9; d++) {
            for (c = (kind === 'ff-to-mul' ? 2 : 1); c < d; c++) {
              if (FR.gcd(c, d) !== 1) continue;
              if (a === c && b === d) continue;
              if (a * d > 54 || b * c > 54) continue;
              if (kind === 'ff-mul' && FR.gcd(a * d, b * c) !== 1) continue;
              if (kind === 'ff-mul-reduce' && FR.gcd(a * d, b * c) === 1) continue;
              pool.push({ f: frac(0, a, b), g: frac(0, c, d) });
            }
          }
        }
      }
    } else if (kind === 'imp-div') {
      for (b = 2; b <= 6; b++) {
        for (a = b + 1; a <= 3 * b; a++) {
          if (FR.gcd(a, b) !== 1) continue;
          for (d = 2; d <= 6; d++) {
            for (c = 1; c < d; c++) {
              if (FR.gcd(c, d) !== 1) continue;
              if (a * c === b * d) continue;
              if (a * d > 60 || b * c > 60) continue;
              pool.push({ f: frac(0, a, b), g: frac(0, c, d) });
            }
          }
        }
      }
    } else if (kind === 'mixed-div' || kind === 'ff-story') {
      for (w1 = 1; w1 <= 3; w1++) {
        for (b = 2; b <= 6; b++) {
          for (a = 1; a < b; a++) {
            if (FR.gcd(a, b) !== 1) continue;
            imp1 = w1 * b + a;
            for (d = 2; d <= 6; d++) {
              for (c = 1; c < d; c++) {
                if (FR.gcd(c, d) !== 1) continue;
                if (imp1 * d <= 60 && b * c <= 60) {
                  partA.push({ f: frac(w1, a, b), g: frac(0, c, d) });
                }
              }
            }
            if (kind === 'mixed-div') {
              for (w2 = 1; w2 <= 2; w2++) {
                for (d = 2; d <= 5; d++) {
                  for (c = 1; c < d; c++) {
                    if (FR.gcd(c, d) !== 1) continue;
                    imp2 = w2 * d + c;
                    if (imp1 * d === b * imp2) continue;
                    if (imp1 * d <= 60 && b * imp2 <= 60) {
                      partB.push({ f: frac(w1, a, b), g: frac(w2, c, d) });
                    }
                  }
                }
              }
            }
          }
        }
      }
      pool = kind === 'mixed-div' ? balanceTwo(partA, partB) : partA;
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
    obj.fact = obj.fact || ''; obj.mode = obj.mode || 'pick'; obj.key = obj.key || obj.expr || '';
    return obj;
  }

  // 바꾼 분수: 분자가 1이면 자연수로 씀(초등 교과서에 「6/1」 꼴은 없음)
  function flipTok(g) {
    return g.n === 1 ? String(g.d) : g.d + '/' + g.n;
  }

  function rawTail(raw, ans) {
    if (ans.w === 0 && ans.n === raw.n && ans.d === raw.d) return FD.josaFrac(ans, 'ieyo');
    return FC.token(raw) + ' = ' + FD.josaFrac(ans, 'ieyo');
  }

  function formatProblem(kind, item, r) {
    var f, g, ans, res, raw, expr, eq, st, fact, q, cells, full, left, remF, impF, impG, flipG, tail;

    if (kind === 'same-div-pic' || kind === 'same-div' || kind === 'same-story') {
      f = item.f; g = item.g; ans = frac(item.q, 0, 1);
      expr = FC.token(f) + ' ÷ ' + FC.token(g);
      if (kind === 'same-div-pic') {
        return finishProblem({
          kind: kind, mode: 'play', f: f, g: g, expr: expr,
          question: expr + '의 몫은?',
          answer: ans, answerText: FC.token(ans),
          draw: { type: 'measure', cells: f.d, shaded: f.n, group: g.n, unitAfter: '1/' + f.d },
          explain: FC.token(f) + ' 안에 ' + FD.josaFrac(g, 'i') + ' ' + item.q + '묶음 들어가서 몫은 ' + FD.josaFrac(ans, 'ieyo') + '.'
        });
      }
      if (kind === 'same-div') {
        return finishProblem({
          kind: kind, mode: 'pick', f: f, g: g, expr: expr,
          question: FC.token(f) + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
          answer: ans, answerText: FC.token(ans),
          explain: '분모가 같으니 ' + f.n + ' ÷ ' + g.n + ' = ' + FD.josaFrac(ans, 'ieyo') + '.'
        });
      }
      st = pickOne(FD.STORIES, r);
      if (st.holder === '도막') {
        fact = st.thing + ' ' + FC.token(f) + ' ' + josaUnit(st.unit, 'eul') + ' ' + FC.token(g) + ' ' + st.unit + '씩 잘라요';
        q = '모두 몇 도막이 될까요?';
      } else if (st.verb === '나눠요') {
        fact = st.thing + ' ' + FC.token(f) + ' ' + josaUnit(st.unit, 'eul') + ' ' + FC.token(g) + ' ' + st.unit + '씩 나눠요';
        q = '모두 몇 덩이가 될까요?';
      } else {
        fact = st.thing + ' ' + FC.token(f) + ' ' + josaUnit(st.unit, 'eul') + ' ' + FC.token(g) + ' ' + st.unit + '씩 담아요';
        q = '모두 몇 ' + FD.josa(st.holder, 'i') + ' 될까요?';
      }
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, fact: fact, expr: expr, question: q,
        answer: ans, answerText: FC.token(ans),
        explain: expr + ' = ' + f.n + ' ÷ ' + g.n + ' = ' + FD.josaFrac(ans, 'ieyo') + '.'
      });
    }

    if (kind === 'same-frac-pic' || kind === 'same-frac') {
      f = item.f; g = item.g; ans = FR.simplify(frac(0, f.n, g.n));
      expr = FC.token(f) + ' ÷ ' + FC.token(g);
      if (kind === 'same-frac-pic') {
        remF = FR.simplify(frac(0, item.rem, g.n));
        return finishProblem({
          kind: kind, mode: 'play', f: f, g: g, expr: expr,
          question: expr + '의 몫은?',
          answer: ans, answerText: FC.token(ans),
          draw: { type: 'measure', cells: f.d, shaded: f.n, group: g.n, unitAfter: '1/' + f.d },
          explain: FC.token(g) + '씩 ' + item.q + '묶음, 남은 ' + item.rem + '칸은 한 묶음의 ' + FD.josaFrac(remF, 'ira') + ' ' + FD.josaFrac(ans, 'ieyo') + '.'
        });
      }
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, expr: expr,
        question: FC.token(f) + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
        answer: ans, answerText: FC.token(ans),
        explain: '분모가 같으니 ' + f.n + ' ÷ ' + g.n + ' = ' + f.n + '/' + g.n + ' = ' + FD.josaFrac(ans, 'ieyo') + '.'
      });
    }

    if (kind === 'same-frac-small') {
      f = item.f; g = item.g; ans = FR.simplify(frac(0, f.n, g.n));
      expr = FC.token(f) + ' ÷ ' + FC.token(g);
      tail = (ans.n === f.n && ans.d === g.n) ? FD.josaFrac(ans, 'ieyo') : (f.n + '/' + g.n + ' = ' + FD.josaFrac(ans, 'ieyo'));
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, expr: expr,
        question: FC.token(f) + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
        answer: ans, answerText: FC.token(ans),
        explain: '분모가 같으니 ' + f.n + ' ÷ ' + g.n + ' = ' + tail + '.'
      });
    }

    if (kind === 'diff-pic' || kind === 'diff-to-same' || kind === 'diff-div') {
      f = item.f; g = item.g;
      expr = FC.token(f) + ' ÷ ' + FC.token(g);
      if (kind === 'diff-to-same') {
        ans = frac(item.P, 0, 1);
        eq = expr + ' = □/' + item.L + ' ÷ ' + FC.token(g);
        return finishProblem({
          kind: kind, mode: 'pick', f: f, g: g, k: item.k, L: item.L, P: item.P, R: item.R,
          expr: eq, question: eq + '에서 □는?',
          answer: ans, answerText: FC.token(ans),
          explain: FC.token(f) + ' = ' + item.P + '/' + item.L + '이므로 □는 ' + FD.josaFrac(ans, 'ieyo') + '.'
        });
      }
      ans = FR.simplify(frac(0, item.P, item.R));
      tail = (ans.n === 0 || (ans.w === 0 && ans.n === item.P && ans.d === item.R))
        ? FD.josaFrac(ans, 'ieyo')
        : (item.P + '/' + item.R + ' = ' + FD.josaFrac(ans, 'ieyo'));
      if (kind === 'diff-pic') {
        return finishProblem({
          kind: kind, mode: 'play', f: f, g: g, k: item.k, L: item.L, P: item.P, R: item.R,
          expr: expr, question: expr + '의 몫은?',
          answer: ans, answerText: FC.token(ans),
          draw: {
            type: 'measure', cells: item.L, shaded: item.P, group: item.R, split: item.k,
            unitBefore: '1/' + f.d, unitAfter: '1/' + item.L
          },
          explain: item.P + '/' + item.L + ' ÷ ' + item.R + '/' + item.L + ' = ' + item.P + ' ÷ ' + item.R + ' = ' + tail + '.'
        });
      }
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, L: item.L, P: item.P, R: item.R,
        expr: expr, question: FC.token(f) + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
        answer: ans, answerText: FC.token(ans),
        explain: item.P + '/' + item.L + ' ÷ ' + item.R + '/' + item.L + ' = ' + item.P + ' ÷ ' + item.R + ' = ' + tail + '.'
      });
    }

    if (kind === 'nf-pic' || kind === 'nf-div' || kind === 'nf-story') {
      f = frac(item.nat, 0, 1); g = item.g;
      cells = item.nat * g.d;
      ans = FR.simplify(frac(0, cells, g.n));
      expr = item.nat + ' ÷ ' + FC.token(g);
      if (kind === 'nf-pic') {
        full = Math.floor(cells / g.n);
        left = cells % g.n;
        var picExp;
        if (left === 0) {
          picExp = FD.josaNum(item.nat, 'eun') + ' 1/' + g.d + '이 ' + cells + '칸이고 ' + g.n + '칸씩 ' + full + '묶음이라 ' + FD.josaFrac(ans, 'ieyo') + '.';
        } else {
          remF = FR.simplify(frac(0, left, g.n));
          picExp = g.n + '칸씩 ' + full + '묶음, 남은 ' + left + '칸은 한 묶음의 ' + FD.josaFrac(remF, 'ira') + ' ' + FD.josaFrac(ans, 'ieyo') + '.';
        }
        return finishProblem({
          kind: kind, mode: 'play', f: f, nat: item.nat, g: g, expr: expr,
          question: expr + '의 몫은?',
          answer: ans, answerText: FC.token(ans),
          draw: { type: 'measure', cells: cells, shaded: cells, group: g.n, major: g.d, unitAfter: '1/' + g.d },
          explain: picExp
        });
      }
      var nfExp = (item.nat % g.n === 0)
        ? '(' + item.nat + ' ÷ ' + g.n + ') × ' + g.d + ' = ' + FD.josaFrac(ans, 'ieyo') + '.'
        : item.nat + ' × ' + g.d + ' ÷ ' + g.n + ' = ' + cells + '/' + g.n + ' = ' + FD.josaFrac(ans, 'ieyo') + '.';
      if (kind === 'nf-div') {
        return finishProblem({
          kind: kind, mode: 'pick', f: f, nat: item.nat, g: g, expr: expr,
          question: item.nat + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
          answer: ans, answerText: FC.token(ans),
          explain: nfExp
        });
      }
      st = pickOne(FD.STORIES, r);
      if (st.holder === '도막') {
        fact = st.thing + ' ' + item.nat + ' ' + josaUnit(st.unit, 'i') + ' 전체의 ' + FC.token(g) + '만큼이에요';
        q = '전체 길이는 몇 ' + st.unit + '일까요?';
      } else if (st.verb === '나눠요') {
        fact = st.thing + ' ' + item.nat + ' ' + josaUnit(st.unit, 'i') + ' 한 덩이의 ' + FC.token(g) + '만큼이에요';
        q = '한 덩이는 몇 ' + st.unit + '일까요?';
      } else {
        fact = st.thing + ' ' + item.nat + ' ' + josaUnit(st.unit, 'ro') + ' ' + st.holder + '의 ' + FD.josaFrac(g, 'eul') + ' 채웠어요';
        q = st.holder + ' 하나를 채우려면 몇 ' + st.unit + '일까요?';
      }
      return finishProblem({
        kind: kind, mode: 'pick', f: f, nat: item.nat, g: g, fact: fact, expr: expr, question: q,
        answer: ans, answerText: FC.token(ans),
        explain: nfExp
      });
    }

    if (kind === 'ff-to-mul') {
      f = item.f; g = item.g; ans = frac(0, g.d, g.n);
      eq = FC.token(f) + ' ÷ ' + FC.token(g) + ' = ' + FC.token(f) + ' × □';
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, expr: eq,
        question: eq + '에서 □는?',
        answer: ans, answerText: FC.token(ans),
        explain: '÷ ' + FD.josaFrac(g, 'eun') + ' × ' + FD.josaFrac(ans, 'gwa') + ' 같으므로 □는 ' + FD.josaFrac(ans, 'ieyo') + '.'
      });
    }

    if (kind === 'ff-mul' || kind === 'ff-mul-reduce' || kind === 'imp-div') {
      f = item.f; g = item.g;
      res = divFrac(f, g); raw = res.raw; ans = res.answer;
      expr = FC.token(f) + ' ÷ ' + FC.token(g);
      flipG = frac(0, g.d, g.n);
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, raw: raw, expr: expr,
        question: FC.token(f) + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
        answer: ans, answerText: FC.token(ans),
        explain: expr + ' = ' + FC.token(f) + ' × ' + flipTok(g) + ' = ' + rawTail(raw, ans) + '.'
      });
    }

    if (kind === 'mixed-div' || kind === 'ff-story') {
      f = item.f; g = item.g;
      impF = FD.toImproper(f); impG = FD.toImproper(g);
      flipG = frac(0, impG.d, impG.n);
      res = divFrac(f, g); raw = res.raw; ans = res.answer;
      expr = FC.token(f) + ' ÷ ' + FC.token(g);
      var mExp = expr + ' = ' + FC.token(impF) + ' × ' + flipTok(impG) + ' = ' + rawTail(raw, ans) + '.';
      if (kind === 'mixed-div') {
        return finishProblem({
          kind: kind, mode: 'pick', f: f, g: g, raw: raw, expr: expr,
          question: FC.token(f) + ' ÷ ' + FD.josaFrac(g, 'eul') + ' 계산하면?',
          answer: ans, answerText: FC.token(ans),
          explain: mExp
        });
      }
      st = pickOne(FD.STORIES, r);
      if (st.holder === '도막') {
        fact = st.thing + ' ' + FC.token(f) + ' ' + josaUnit(st.unit, 'i') + ' 전체의 ' + FC.token(g) + '만큼이에요';
        q = '전체 길이는 몇 ' + st.unit + '일까요?';
      } else if (st.verb === '나눠요') {
        fact = st.thing + ' ' + FC.token(f) + ' ' + josaUnit(st.unit, 'i') + ' 한 덩이의 ' + FC.token(g) + '만큼이에요';
        q = '한 덩이는 몇 ' + st.unit + '일까요?';
      } else {
        fact = st.thing + ' ' + FC.token(f) + ' ' + josaUnit(st.unit, 'i') + ' ' + st.holder + '의 ' + FC.token(g) + '만큼이에요';
        q = st.holder + ' 하나에는 몇 ' + josaUnit(st.unit, 'i') + ' 들어갈까요?';
      }
      return finishProblem({
        kind: kind, mode: 'pick', f: f, g: g, raw: raw, fact: fact, expr: expr, question: q,
        answer: ans, answerText: FC.token(ans),
        explain: mExp
      });
    }

    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function makeProblem(kind, rng) {
    var r = pickRng(rng), pool = getPool(kind);
    return formatProblem(kind, pickOne(pool, r), r);
  }

  function addNatFill(w, big, small) {
    big.push({ f: frac(w + 1, 0, 1), mistake: 'count-slip' });
    big.push({ f: frac(w + 2, 0, 1), mistake: 'count-slip' });
    if (w - 1 >= 1) small.push({ f: frac(w - 1, 0, 1), mistake: 'count-slip' });
    if (w - 2 >= 1) small.push({ f: frac(w - 2, 0, 1), mistake: 'count-slip' });
  }

  function addMixedFill(ans, big, small) {
    if (ans.w >= 1 && ans.n > 0) {
      big.push({ f: frac(ans.w + 1, ans.n, ans.d), mistake: 'whole-plus' });
      if (ans.w >= 2) small.push({ f: frac(ans.w - 1, ans.n, ans.d), mistake: 'whole-minus' });
    }
  }

  function pushRawFrac(list, n, d, ans, mistake) {
    if (n < 1 || d < 2 || n === d) return;
    if (FR.gcd(n, d) !== 1) return;
    if (n === ans.n && d === ans.d) return;
    list.push({ f: frac(0, n, d), mistake: mistake });
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, big = [], small = [], ans = p.answer;
    var a, b, c, d, q, rem, w, nat, impF, impG, delta;

    if (k === 'same-div-pic' || k === 'same-div' || k === 'same-story') {
      a = p.f.n; b = p.g.n; d = p.f.d; q = ans.w;
      big.push({ f: frac(a * b, 0, 1), mistake: 'mul-num' });
      if (a - b > 0 && a - b !== q) big.push({ f: frac(a - b, 0, 1), mistake: 'sub-num' });
      small.push({ f: FR.simplify(frac(0, q, d)), mistake: 'keep-den' });
      addNatFill(q, big, small);
    } else if (k === 'same-frac-pic' || k === 'same-frac') {
      a = p.f.n; b = p.g.n; d = p.f.d; q = ans.w; rem = a % b;
      // mul-num을 먼저: whole-plus와 rem-over-den 짝이면 정답이 다수결 가운데가 됨
      big.push({ f: frac(a * b, 0, 1), mistake: 'mul-num' });
      big.push({ f: frac(q + 1, ans.n, ans.d), mistake: 'whole-plus' });
      small.push({ f: FR.simplify(frac(q, rem, d)), mistake: 'rem-over-den' });
      small.push({ f: frac(q, 0, 1), mistake: 'quot-only' });
      small.push({ f: FR.simplify(frac(0, b, a)), mistake: 'swap' });
      small.push({ f: FR.simplify(frac(0, a, b * d)), mistake: 'keep-den' });
      if (q >= 2) small.push({ f: frac(q - 1, ans.n, ans.d), mistake: 'whole-minus' });
    } else if (k === 'same-frac-small') {
      a = p.f.n; b = p.g.n; d = p.f.d;
      big.push({ f: FR.simplify(frac(0, b, a)), mistake: 'swap' });
      big.push({ f: frac(a * b, 0, 1), mistake: 'mul-num' });
      small.push({ f: FR.simplify(frac(0, a, d)), mistake: 'rem-over-den' });
      small.push({ f: FR.simplify(frac(0, a, b * d)), mistake: 'keep-den' });
    } else if (k === 'diff-to-same') {
      a = p.f.n; d = p.g.d;
      small.push({ f: frac(a, 0, 1), mistake: 'keep-num' });
      big.push({ f: frac(a * d, 0, 1), mistake: 'mul-den' });
      if (a + p.k !== ans.w) big.push({ f: frac(a + p.k, 0, 1), mistake: 'add-den' });
      addNatFill(ans.w, big, small);
    } else if (k === 'diff-pic' || k === 'diff-div') {
      big.push({ f: frac(p.P * p.R, 0, 1), mistake: 'mul-num' });
      big.push({ f: FR.simplify(frac(0, p.f.n, p.g.n)), mistake: 'num-only' });
      small.push({ f: FR.simplify(frac(0, p.R, p.P)), mistake: 'swap' });
      small.push({ f: FR.simplify(frac(0, p.f.n * p.g.n, p.f.d * p.g.d)), mistake: 'mul-frac' });
      small.push({ f: FR.simplify(frac(0, p.P, p.R * p.L)), mistake: 'keep-den' });
      if (k === 'diff-pic' && ans.w >= 1 && ans.n > 0) {
        small.push({ f: FR.simplify(frac(ans.w, p.P % p.R, p.L)), mistake: 'rem-over-den' });
      }
      if (ans.n === 0) addNatFill(ans.w, big, small);
      else addMixedFill(ans, big, small);
    } else if (k === 'nf-pic' || k === 'nf-div' || k === 'nf-story') {
      nat = p.nat; c = p.g.n; d = p.g.d;
      big.push({ f: frac(nat * d, 0, 1), mistake: 'mul-den-only' });
      small.push({ f: FR.simplify(frac(0, nat, c)), mistake: 'div-only' });
      small.push({ f: FR.simplify(frac(0, nat * c, d)), mistake: 'mul-frac' });
      if (k === 'nf-pic' && ans.w >= 1 && ans.n > 0) {
        small.push({ f: FR.simplify(frac(ans.w, (nat * d) % c, d)), mistake: 'rem-over-den' });
      }
      if (ans.n === 0) addNatFill(ans.w, big, small);
      else addMixedFill(ans, big, small);
    } else if (k === 'ff-to-mul') {
      a = p.f.n; b = p.f.d; c = p.g.n; d = p.g.d;
      small.push({ f: frac(0, c, d), mistake: 'no-flip' });
      if (a >= 2) pushRawFrac(big, b, a, ans, 'flip-first');
      pushRawFrac(big, d + 1, c, ans, 'swap-slip');
      pushRawFrac(small, d, c + 1, ans, 'swap-slip');
      pushRawFrac(big, d, c - 1, ans, 'swap-slip');
      pushRawFrac(small, d - 1, c, ans, 'swap-slip');
      for (delta = 1; delta <= 6; delta++) {
        pushRawFrac(big, d + delta, c, ans, 'count-slip');
        pushRawFrac(big, d, c - delta, ans, 'count-slip');
        pushRawFrac(small, d, c + delta, ans, 'count-slip');
        pushRawFrac(small, d - delta, c, ans, 'count-slip');
      }
    } else if (k === 'ff-mul' || k === 'ff-mul-reduce') {
      a = p.f.n; b = p.f.d; c = p.g.n; d = p.g.d;
      small.push({ f: FR.simplify(frac(0, a * c, b * d)), mistake: 'no-flip' });
      small.push({ f: FR.simplify(frac(0, b * c, a * d)), mistake: 'flip-first' });
      big.push({ f: FR.simplify(frac(0, b * d, a * c)), mistake: 'flip-both' });
      if (ans.n === 0) addNatFill(ans.w, big, small);
      else addMixedFill(ans, big, small);
      if (k === 'ff-mul-reduce' && canUseNotReduced(p.raw) && r() < 0.26) {
        big.push({ f: p.raw, mistake: 'not-reduced' });
      }
    } else if (k === 'imp-div') {
      a = p.f.n; b = p.f.d; c = p.g.n; d = p.g.d;
      if (ans.n === 0) addNatFill(ans.w, big, small);
      else addMixedFill(ans, big, small);
      small.push({ f: FR.simplify(frac(0, a * c, b * d)), mistake: 'no-flip' });
      small.push({ f: FR.simplify(frac(0, b * c, a * d)), mistake: 'flip-first' });
      small.push({ f: FR.simplify(frac(0, b * d, a * c)), mistake: 'flip-both' });
      if (canUseNotReduced(p.raw) && r() < 0.26) {
        big.push({ f: p.raw, mistake: 'not-reduced' });
      }
    } else if (k === 'mixed-div' || k === 'ff-story') {
      w = p.f.w; a = p.f.n; b = p.f.d;
      impF = FD.toImproper(p.f); impG = FD.toImproper(p.g);
      big.push({ f: FR.simplify(frac(0, (w * 10 + a) * impG.d, b * impG.n)), mistake: 'concat' });
      if (ans.n === 0) addNatFill(ans.w, big, small);
      else addMixedFill(ans, big, small);
      small.push({ f: FR.simplify(frac(w, a * impG.d, b * impG.n)), mistake: 'frac-only' });
      small.push({ f: FR.simplify(frac(0, a * impG.d, b * impG.n)), mistake: 'drop-whole' });
      small.push({ f: FR.simplify(frac(0, impF.n * impG.n, impF.d * impG.d)), mistake: 'no-flip' });
      if (canUseNotReduced(p.raw) && r() < 0.26) {
        big.push({ f: p.raw, mistake: 'not-reduced' });
      }
    }

    return pickGuarded(ans, big, small, r);
  }

  // 보기 글 → [자연수, 분자, 분모]
  function parts(text) {
    var m = /^(\d+)[과와] (\d+)\/(\d+)$/.exec(text);
    if (m) return [+m[1], +m[2], +m[3]];
    m = /^(\d+)\/(\d+)$/.exec(text);
    if (m) return [0, +m[1], +m[2]];
    return [+text, 0, 1];
  }

  // 정답이 (자연수, 분자, 분모) 세 칸에서 다른 두 보기와 가장 많이 겹치는 유일한 보기이면 true
  function answerIsCenter(ansText, wrongs) {
    var P = [parts(ansText), parts(wrongs[0].text), parts(wrongs[1].text)], score = [0, 0, 0], i, j, t;
    for (i = 0; i < 3; i++) {
      for (j = 0; j < 3; j++) {
        if (i === j) continue;
        for (t = 0; t < 3; t++) if (P[i][t] === P[j][t]) score[i] += 1;
      }
    }
    return score[0] > score[1] && score[0] > score[2];
  }

  // FD.pickWrongs는 후보 목록 앞에서부터 고르므로, 정답이 다수결 가운데가 되면 후보 차례를 돌려 다시 고름
  // 정답보다 작은 오답 수 = 정답 자리(0 가장 작음 · 1 가운데 · 2 가장 큼)
  function slotOf(ans, wrongs) {
    var v = FD.value(ans), n = 0, i, P;
    for (i = 0; i < 2; i++) {
      P = parts(wrongs[i].text);
      if (P[0] + P[1] / P[2] < v - 1e-9) n += 1;
    }
    return n;
  }

  // 다시 고를 때도 처음 정해진 정답 자리를 지켜 자리 고르기가 쏠리지 않게 함
  function pickGuarded(ans, big, small, r) {
    var out = FD.pickWrongs(ans, big, small, r), tries, alt, slot;
    var ansText = FC.token(ans);
    if (!answerIsCenter(ansText, out)) return out;
    slot = slotOf(ans, out);
    for (tries = 0; tries < 8; tries++) {
      if (tries % 2 === 0 && big.length > 1) big.push(big.shift());
      else if (small.length > 1) small.push(small.shift());
      alt = FD.pickWrongs(ans, big, small, r);
      if (!answerIsCenter(ansText, alt) && slotOf(ans, alt) === slot) return alt;
    }
    return out;
  }

  function hintFor(mistake, p) {
    if (mistake === 'keep-den') {
      if (p && p.draw) return HINTS['keep-den'].pic;
      if (p && (p.kind === 'same-div-pic' || p.kind === 'same-div' || p.kind === 'same-story')) {
        return '분자끼리 나눈 수가 몫이에요';
      }
      return HINTS['keep-den'].plain;
    }
    // 2관(분모 같은 분수)에서는 분자끼리 나눈 몫이 자연수 부분, 그 밖에는 대분수 바꾸기 실수
    if ((mistake === 'whole-plus' || mistake === 'whole-minus') && p && !p.draw) {
      return (p.kind === 'same-frac' || p.kind === 'same-frac-small') ? '몫이 자연수 부분이에요' : '대분수로 다시 바꿔 봐요';
    }
    // 몫이 1보다 작으면 나머지가 없으니 「분자끼리 나눠 분수로」
    if (mistake === 'rem-over-den' && p && p.kind === 'same-frac-small') return '분자끼리 나눠 분수로 써요';
    if (mistake === 'mul-frac' && p && p.draw && p.kind === 'nf-pic') {
      return '칸 묶음을 세어 봐요';
    }
    var entry = HINTS[mistake];
    if (!entry) return '다시 생각해 봐요';
    return (p && p.draw) ? entry.pic : entry.plain;
  }

  function makeUnique(kind, seen, r) {
    var pool = getPool(kind), i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = formatProblem(kind, pickOne(pool, r), r);
      k = p.key || p.expr || '';
      if (!seen[k]) { seen[k] = true; return p; }
    }
    for (i = 0; i < pool.length; i++) {
      p = formatProblem(kind, pool[i], r);
      k = p.key || p.expr || '';
      if (!seen[k]) { seen[k] = true; return p; }
    }
    seen[k] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, kinds, i, p;
    kinds = lab === 7 ? PRACTICE_KINDS : (LAB_KINDS[lab] || LAB_KINDS[1]);
    for (i = 0; i < kinds.length; i++) {
      p = makeUnique(kinds[i], seen, r);
      p.lab = lab;
      out.push(p);
    }
    return out;
  }

  global.FracDiv2Core = {
    LAB_KINDS: LAB_KINDS,
    PRACTICE_KINDS: PRACTICE_KINDS,
    HINTS: HINTS,
    randInt: randInt,
    lcm: lcm,
    divFrac: divFrac,
    makeProblem: makeProblem,
    wrongChoices: wrongChoices,
    hintFor: hintFor,
    makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FracDiv2Core;
})(typeof window !== 'undefined' ? window : globalThis);
