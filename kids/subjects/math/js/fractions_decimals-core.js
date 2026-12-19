// 초등 3학년 분수와 소수 첫걸음 탐험관 순수 계산 모듈 (FracDec3Core)
// 소수는 0.1 단위 정수(tenths)로만 다룬다 → 부동소수 오차 없음. 화면 글자는 세로 분수 표기 계약("3/4", "1과 4/10").
(function (global) {
  'use strict';

  // 자연수 끝 숫자에 맞는 과/와 (2·4·5·9는 '와')
  function gwa(w) {
    var last = w % 10;
    return (last === 2 || last === 4 || last === 5 || last === 9) ? '와' : '과';
  }

  // 0.1 단위 정수 → 소수 글자: 7 → '0.7', 14 → '1.4', 10 → '1', 20 → '2'
  function decimalText(tenths) {
    var t = Math.round(tenths);
    if (t < 0) throw new Error('0보다 작은 소수는 쓰지 않습니다');
    var w = Math.floor(t / 10);
    var r = t % 10;
    return r === 0 ? String(w) : w + '.' + r;
  }

  // 0.1 단위 정수 → 분수 글자: 7 → '7/10', 10 → '10/10', 14 → '1과 4/10', 20 → '20/10'
  function tenthsToken(tenths) {
    var t = Math.round(tenths);
    if (t <= 0) throw new Error('0은 분수로 쓰지 않습니다');
    var w = Math.floor(t / 10);
    var r = t % 10;
    if (w === 0 || r === 0) return t + '/10';
    return w + gwa(w) + ' ' + r + '/10';
  }

  global.FracDec3Core = { decimalText: decimalText, tenthsToken: tenthsToken };
})(typeof window !== 'undefined' ? window : globalThis);
