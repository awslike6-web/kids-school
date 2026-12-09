// 수학 탐험관 공용 보기 고르기(MathSlots) 시험 — 정답 자리 먼저·자연 오답 우선·메움 상한
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const S = require('../kids/subjects/math/js/math_choice-slots.js');

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const nat = (val) => ({ val, text: String(val), mistake: 'nat' });
const slip = (val) => ({ val, text: String(val), mistake: 'count-slip' });

test('pairs: 자연 오답 최소 수로 짝을 거름', () => {
  const pool = [nat(1), nat(2), slip(3), slip(4)];
  assert.equal(S.pairs(pool, 0).length, 6);
  assert.equal(S.pairs(pool, 1).length, 5, '메움 둘 짝 하나 빠짐');
  assert.equal(S.pairs(pool, 2).length, 1, '자연 둘 짝만');
});

test('bySlot: 자리 고르게·맞은 시도 번호·prefer', () => {
  const rank = S.rankBy((c) => c.val < 10);
  const pool = [nat(5), nat(6), nat(15), nat(16)];
  const cnt = { small: 0, middle: 0, big: 0 };
  for (let s = 1; s <= 900; s++) {
    const got = S.bySlot([S.pairs(pool, 2)], rank, seeded(s));
    cnt[got.slot]++;
    assert.equal(got.index, 0);
    assert.equal(rank(got.pair), S.SLOT_NAMES.indexOf(got.slot));
  }
  for (const k of S.SLOT_NAMES) assert.ok(cnt[k] / 900 > 0.28 && cnt[k] / 900 < 0.39, `자리 ${k} ${cnt[k]}`);
  // 자연 짝이 없는 자리는 다음 시도(메움 섞음)에서 찾음
  const got = S.bySlot([[], () => S.pairs([nat(5), slip(15)], 1)], rank, seeded(3));
  assert.equal(got.index, 1);
  // prefer: 맞는 짝이 있으면 그중에서만
  for (let s = 1; s <= 50; s++) {
    const g = S.bySlot([S.pairs([nat(5), { val: 6, text: '6', mistake: 'bad' }, nat(7)], 2)], rank, seeded(s), { prefer: (pr) => pr.every((c) => c.mistake !== 'bad') });
    if (g.slot === 'big') assert.deepEqual(g.pair.map((c) => c.val), [5, 7]);
  }
});

test('pickPair: 자연 둘 → 메움 하나 → 메움 둘, p.slot 기록', () => {
  const rank = S.rankBy((c) => c.val < 10);
  for (let s = 1; s <= 300; s++) {
    const p = {};
    const pair = S.pickPair(p, seeded(s), [nat(4), nat(15)], [slip(9), slip(11)], rank);
    assert.equal(pair.length, 2);
    assert.ok(pair.filter((c) => c.mistake === 'count-slip').length <= 1, '자연 오답이 둘이면 메움은 많아야 하나');
    assert.equal(rank(pair), S.SLOT_NAMES.indexOf(p.slot));
  }
  const p = {};
  const pair = S.pickPair(p, seeded(1), [], [slip(9), slip(11)], rank);
  assert.equal(p.slot, 'middle', '메움 둘만 있으면 그 짝');
  assert.deepEqual(S.toChoices(pair).map((c) => c.mistake), ['count-slip', 'count-slip']);
});

test('pickNum: 정답 자리 고르게·가까운 메움·기본 간격', () => {
  const pos = [0, 0, 0];
  for (let s = 1; s <= 600; s++) {
    const p = { answerValue: 500, cands: [{ value: 300, text: '3', mistake: 'a' }, { value: 800, text: '8', mistake: 'b' }] };
    const out = S.pickNum(p, seeded(s), (v) => (v / 100).toFixed(2), 100);
    assert.equal(out.length, 2);
    assert.equal(new Set(out.map((c) => c.value)).size, 2);
    out.filter((c) => c.mistake === 'count-slip').forEach((c) => {
      assert.ok(Math.abs(c.value - 500) % 100 === 0 && Math.abs(c.value - 500) <= 300, `메움 간격 ${c.value}`);
      assert.equal(c.text, (c.value / 100).toFixed(2));
    });
    pos[out.filter((c) => c.value < 500).length]++;
  }
  pos.forEach((n, i) => assert.ok(n / 600 > 0.25, `정답 자리 ${i} ${pos}`));
  const p = { answerValue: 1, step: 0, cands: [] };
  assert.deepEqual(S.pickNum(p, seeded(1)).map((c) => c.value), [2, 3], '답 1·후보 없음: 위쪽 메움 둘');
});
