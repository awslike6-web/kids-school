// 초등 4학년 1학기 큰 수: 쉼표·한글 단위 읽기·자리 이름·크기 비유 (BigNumCore). 문제는 big_numbers-practice.js
// 1조 대 수까지 다루므로 Number 안전 범위(2^53) 안. 쉼표·한글 단위 읽기는 직접 만든다(toLocaleString은 환경마다 다름).
(function (global) {
  'use strict';

  // 16자리 자릿값(천조 → 일). desc는 사실과 맞는 비유만 둔다(2026-11-28 옮기며 틀린 비유 정리).
  var PLACES = [
    { key: 'chunjo', name: '천조', exp: 15, sub: '100조가 10개 모인 수', desc: '0이 15개! 상상하기도 어려운 큰 수예요.' },
    { key: 'baekjo', name: '백조', exp: 14, sub: '10조가 10개 모인 수', desc: '0이 14개예요. 1조가 100개 모인 수예요.' },
    { key: 'sipjo', name: '십조', exp: 13, sub: '1조가 10개 모인 수', desc: '0이 13개예요. 1억이 10만 개 모인 수예요.' },
    { key: 'jo', name: '1조', exp: 12, sub: '1000억이 10개 모인 수', desc: '우리은하의 별(약 1000억~4000억 개)보다도 많아요.' },
    { key: 'chuneok', name: '천억', exp: 11, sub: '100억이 10개 모인 수', desc: '우리은하의 별 수(약 1000억~4000억 개)와 비슷한 크기예요.' },
    { key: 'baekeok', name: '백억', exp: 10, sub: '10억이 10개 모인 수', desc: '지구에 사는 모든 사람(약 80억 명)보다 많아요.' },
    { key: 'sipeok', name: '십억', exp: 9, sub: '1억이 10개 모인 수', desc: '0이 9개예요. 1만이 10만 개 모인 수예요.' },
    { key: 'eok', name: '1억', exp: 8, sub: '1000만이 10개 모인 수', desc: '우리나라 사람 수(약 5천만 명)의 두 배쯤이에요.' },
    { key: 'chunman', name: '천만', exp: 7, sub: '100만이 10개 모인 수', desc: '서울에 사는 사람 수(약 1000만 명)쯤이에요.' },
    { key: 'baekman', name: '백만', exp: 6, sub: '10만이 10개 모인 수', desc: '큰 도시 하나에 사는 사람 수쯤이에요.' },
    { key: 'sipman', name: '십만', exp: 5, sub: '1만이 10개 모인 수', desc: '작은 시나 군 하나에 사는 사람 수쯤이에요.' },
    { key: 'man', name: '1만', exp: 4, sub: '1000이 10개 모인 수', desc: '실내 체육관을 가득 채운 관중 수쯤이에요.' },
    { key: 'chun', name: '천', exp: 3, sub: '100이 10개 모인 수', desc: '큰 초등학교의 전체 학생 수쯤이에요.' },
    { key: 'baek', name: '백', exp: 2, sub: '10이 10개 모인 수', desc: '시험 100점 만점의 100이에요.' },
    { key: 'sip', name: '십', exp: 1, sub: '1이 10개 모인 수', desc: '양손 손가락 수예요.' },
    { key: 'il', name: '일', exp: 0, sub: '가장 작은 낱개 1', desc: '사과 한 개예요.' }
  ];

  function pow10(e) {
    var n = 1;
    for (var i = 0; i < e; i += 1) n *= 10;
    return n;
  }

  // 34000 → '34,000'
  function comma(n) {
    var s = String(Math.round(n));
    var out = '';
    while (s.length > 3) {
      out = ',' + s.slice(-3) + out;
      s = s.slice(0, -3);
    }
    return s + out;
  }

  // 교과서 읽기 표기: 540000000 → '5억 4000만', 2300000000000 → '2조 3000억', 85000 → '8만 5000', 0 → '0'
  function korean(n) {
    var v = Math.round(n);
    if (v === 0) return '0';
    var units = ['', '만', '억', '조'];
    var parts = [];
    for (var i = 0; v > 0 && i < units.length; i += 1) {
      var g = v % 10000;
      if (g > 0) parts.unshift(g + units[i]);
      v = Math.floor(v / 10000);
    }
    if (v > 0) throw new Error('조보다 큰 단위는 다루지 않습니다');
    return parts.join(' ');
  }

  // 지수 → 자리 이름: 7 → '천만의 자리', 8 → '억의 자리', 0 → '일의 자리'
  function placeName(exp) {
    for (var i = 0; i < PLACES.length; i += 1) {
      if (PLACES[i].exp === exp) return PLACES[i].name.replace(/^1/, '') + '의 자리';
    }
    throw new Error('없는 자리: ' + exp);
  }

  global.BigNumCore = {
    PLACES: PLACES,
    pow10: pow10,
    comma: comma,
    korean: korean,
    placeName: placeName
  };
})(typeof window !== 'undefined' ? window : globalThis);
