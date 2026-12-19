// 초등 3학년 1학기 길이와 시간 탐험관 순수 계산 모듈 (LenTimeCore): 길이·시간 글자와 초 멈추기 판정
// 길이는 mm·m 정수, 시간은 초 정수로만 계산한다(부동소수 없음). 문제는 length_time-practice.js가 만든다
(function (global) {
  'use strict';

  function randInt(lo, hi, rng) {
    return lo + Math.floor((typeof rng === 'function' ? rng : Math.random)() * (hi - lo + 1));
  }

  // 큰 단위 하나가 작은 단위 per: (24, 10, 'cm', 'mm') → 「2cm 4mm」, 0인 쪽은 쓰지 않음
  function twoUnits(v, per, big, small) {
    var b = Math.floor(v / per);
    var s = v % per;
    if (b === 0) return s + small;
    return s === 0 ? b + big : b + big + ' ' + s + small;
  }

  function fmtMm(mm) { return twoUnits(mm, 10, 'cm', 'mm'); } // 24 → 「2cm 4mm」
  function fmtM(m) { return twoUnits(m, 1000, 'km', 'm'); } // 2030 → 「2km 30m」
  function fmtSec(s) { return twoUnits(s, 60, '분', '초'); } // 100 → 「1분 40초」

  // 초 멈추기: 목표 초와 멈춘 시간(ms) → 차이 판정 (±1초 안이면 성공)
  var SENSE_TARGETS = [5, 7, 10, 12, 15];

  function tenthText(tenth) { return Math.floor(tenth / 10) + '.' + (tenth % 10) + '초'; }

  function judgeSense(target, ms) {
    var tenth = Math.round(ms / 100); // 0.1초 단위
    var diff = tenth - target * 10;
    return {
      shown: tenthText(tenth),
      diffTenth: Math.abs(diff),
      diffText: tenthText(Math.abs(diff)),
      early: diff < 0,
      ok: Math.abs(diff) <= 10
    };
  }

  global.LenTimeCore = {
    randInt: randInt,
    fmtMm: fmtMm,
    fmtM: fmtM,
    fmtSec: fmtSec,
    SENSE_TARGETS: SENSE_TARGETS,
    judgeSense: judgeSense
  };
})(typeof window !== 'undefined' ? window : globalThis);
