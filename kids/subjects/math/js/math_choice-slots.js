// 수학 탐험관 공용: 오답 보기 둘을 「정답 자리 먼저」로 고르기 (MathSlots)
// 정답 자리 = 세 보기를 작은 차례로 놓았을 때 정답이 놓이는 곳(small·middle·big).
// 자리를 고르게 먼저 정하고, 자연 오답(실제 실수) → 메움(count-slip, 정답 ± 한 칸) 차례로 그 자리에 맞는 짝을 찾는다.
// 쓰는 곳: proportion·circle_area·cylinder(pickNum), cuboid_volume·various_graph·space_solid(pickPair),
//          decimal_div·ratio(bySlot — 짜임 A·B·C를 단원이 만들어 넘김). 명세 docs/math_spec.md §18-7
(function (global) {
  'use strict';

  var SLOT_NAMES = ['small', 'middle', 'big'];

  function rnd(r) { return typeof r === 'function' ? r() : Math.random(); }
  function shuffle(arr, r) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(rnd(r) * (i + 1)); t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function pickOne(arr, r) { return arr[Math.floor(rnd(r) * arr.length)]; }
  function isSlip(c) { return c.mistake === 'count-slip'; }

  // 둘씩 짝: minNat = 짝 안 자연 오답(메움이 아닌 것) 최소 수 (2: 둘 다 자연, 1: 메움 하나까지, 0: 메움 둘도 됨)
  function pairs(pool, minNat) {
    var out = [], a, b, nat;
    for (a = 0; a < pool.length; a++) {
      for (b = a + 1; b < pool.length; b++) {
        nat = (isSlip(pool[a]) ? 0 : 1) + (isSlip(pool[b]) ? 0 : 1);
        if (nat >= (minNat || 0)) out.push([pool[a], pool[b]]);
      }
    }
    return out;
  }

  // 정답보다 작은 보기 수 = 자리 번호(0 small · 1 middle · 2 big). isBelow(보기) → 정답보다 작으면 true
  function rankBy(isBelow) {
    return function (pair) { return (isBelow(pair[0]) ? 1 : 0) + (isBelow(pair[1]) ? 1 : 0); };
  }

  // 자리 차례(무작위) × 시도 차례로 첫 짝을 찾음. tries[i]는 짝 배열 또는 짝 배열을 돌려주는 함수(필요할 때 한 번만 만듦)
  // opts.prefer(짝) → 맞는 짝이 있으면 그중에서 고름. 돌려줌: { pair, slot, rank, index(맞은 시도 번호) } 또는 null
  function bySlot(tries, rankOf, r, opts) {
    var o = opts || {}, order = shuffle([0, 1, 2], r), made = [], si, ti, all, hit, pref, pi;
    for (si = 0; si < order.length; si++) {
      for (ti = 0; ti < tries.length; ti++) {
        if (!made[ti]) made[ti] = typeof tries[ti] === 'function' ? tries[ti]() : tries[ti];
        all = made[ti]; hit = [];
        for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[si]) hit.push(all[pi]);
        if (!hit.length) continue;
        if (o.prefer) { pref = hit.filter(o.prefer); if (pref.length) hit = pref; }
        return { pair: pickOne(hit, r), slot: SLOT_NAMES[order[si]], rank: order[si], index: ti };
      }
    }
    return null;
  }

  // 흔한 꼴: 모든 자리에서 (자연 둘 → 메움 하나까지)를 먼저, 그래도 없으면 모든 자리에서 메움 둘.
  // p.slot을 적고 짝(보기 둘)을 돌려줌. 짝이 아예 없으면 앞의 둘.
  function pickPair(p, r, nat, slips, rankOf, opts) {
    var all = nat.concat(slips), got;
    got = bySlot([function () { return pairs(nat, 2); }, function () { return pairs(all, 1); }], rankOf, r, opts) ||
      bySlot([function () { return pairs(all, 0); }], rankOf, r);
    if (got) { p.slot = got.slot; return got.pair; }
    p.slot = SLOT_NAMES[rankOf([all[0], all[1]])];
    return [all[0], all[1]];
  }

  // 짝 → 화면 보기 [{ text, mistake }]. textOf가 없으면 c.text
  function toChoices(pair, textOf) {
    return [
      { text: textOf ? textOf(pair[0]) : pair[0].text, mistake: pair[0].mistake },
      { text: textOf ? textOf(pair[1]) : pair[1].text, mistake: pair[1].mistake }
    ];
  }

  // 수 하나 답(p.answerValue, 후보 p.cands = [{ value, text, mistake }]) 꼴: 정답 자리를 먼저 고르고
  // 자연 오답으로 채움 → 모자라면 가장 가까운 메움(± p.step × 1..3)으로. fmt(값) → 메움 글, defStep = p.step이 없을 때 간격(기본 1)
  function pickNum(p, r, fmt, defStep) {
    var ans = p.answerValue, step = p.step || defStep || 1, small = [], big = [], i, order, want, got;
    var show = fmt || String;
    p.cands.forEach(function (c) { (c.value < ans ? small : big).push(c); });
    small = shuffle(small, r); big = shuffle(big, r);
    function slips(dir) {
      var out = [], k, v;
      for (k = 1; k <= 3; k++) {
        v = ans + dir * k * step;
        if (v > 0 && !p.cands.some(function (c) { return c.value === v; })) out.push({ value: v, text: show(v), mistake: 'count-slip' });
      }
      return out;
    }
    function tryTake(slot, maxFill) {
      var nS = SLOT_NAMES.indexOf(slot), nB = 2 - nS, s = small.slice(0, nS), b = big.slice(0, nB), out;
      if (maxFill) { s = s.concat(slips(-1)).slice(0, nS); b = b.concat(slips(1)).slice(0, nB); }
      out = s.concat(b);
      if (out.length !== 2 || out.filter(isSlip).length > maxFill) return null;
      return out;
    }
    want = pickOne(SLOT_NAMES, r);
    order = shuffle(SLOT_NAMES.filter(function (s) { return s !== want; }), r);
    if ((got = tryTake(want, 0)) || (got = tryTake(want, 1))) return got;
    for (i = 0; i < order.length; i++) if ((got = tryTake(order[i], 0))) return got;
    for (i = 0; i < order.length; i++) if ((got = tryTake(order[i], 2))) return got;
    return slips(1).slice(0, 2);
  }

  var api = {
    SLOT_NAMES: SLOT_NAMES,
    shuffle: shuffle,
    pickOne: pickOne,
    pairs: pairs,
    rankBy: rankBy,
    bySlot: bySlot,
    pickPair: pickPair,
    toChoices: toChoices,
    pickNum: pickNum
  };
  if (typeof module === 'object' && module.exports) module.exports = api;
  global.MathSlots = api;
})(typeof window !== 'undefined' ? window : globalThis);
