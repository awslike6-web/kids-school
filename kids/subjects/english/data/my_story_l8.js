// 나만의 이야기책 낱말 블록 (5-2 8단원 외모·옷차림) — 전역 window.MY_STORY_L8 (명세: docs/english_spec.md §10)
// 그림(english_my_story_figure.js)과 짝을 이루는 블록이라 노션 대신 파일에 둔다(사용자 승인 2026-12-27).
// id는 저장한 책에 그대로 적히므로 바꾸거나 지우지 않는다. 더하는 것은 괜찮다.
// far: 「친구 찾기」에서 바꿔 낼 값. 작은 그림에서도 눈에 띄게 다른 것으로 고른다.
(function (root) {
  'use strict';
  const color = (id, ko, hex, far) => ({ id, en: id, ko, hex, far });
  const CLOTHES_COLORS = [
    color('red', '빨간색', '#e74c3c', 'blue'), color('blue', '파란색', '#3b82f6', 'yellow'), color('yellow', '노란색', '#f6c945', 'blue'),
    color('green', '초록색', '#34a853', 'red'), color('black', '검은색', '#3d4350', 'yellow'), color('white', '흰색', '#ffffff', 'red')
  ];
  const data = {
    unit: 'L8',
    // 고르는 차례. need: 이 조건일 때만 묻는다
    steps: [
      { title: '누구를 만들까?', keys: ['name', 'who'] },
      { title: '머리와 눈', keys: ['length', 'shape', 'hair', 'eyes'] },
      { title: '옷', keys: ['top', 'topColor', 'bottom', 'bottomColor'] },
      { title: '안경과 모자', keys: ['glasses', 'cap'] }
    ],
    parts: {
      name: { ko: '이름', items: [
        { id: 'sam', en: 'Sam', ko: '샘', be: '샘이에요' }, { id: 'mia', en: 'Mia', ko: '미아', be: '미아예요' },
        { id: 'leo', en: 'Leo', ko: '리오', be: '리오예요' }, { id: 'luna', en: 'Luna', ko: '루나', be: '루나예요' },
        { id: 'max', en: 'Max', ko: '맥스', be: '맥스예요' }, { id: 'coco', en: 'Coco', ko: '코코', be: '코코예요' }] },
      who: { ko: '그 / 그녀', items: [{ id: 'he', en: 'he', ko: '그 (남자)' }, { id: 'she', en: 'she', ko: '그녀 (여자)' }] },
      length: { ko: '머리 길이', items: [{ id: 'short', en: 'short', ko: '짧은', far: 'long' }, { id: 'long', en: 'long', ko: '긴', far: 'short' }] },
      shape: { ko: '머리 모양', items: [{ id: 'straight', en: 'straight', ko: '생머리', far: 'curly' }, { id: 'curly', en: 'curly', ko: '곱슬머리', far: 'straight' }] },
      hair: { ko: '머리 색', items: [color('black', '검은색', '#2b2b33', 'blonde'), color('brown', '갈색', '#7a4a2b', 'blonde'), color('blonde', '금색', '#f2c14e', 'black')] },
      eyes: { ko: '눈 색', items: [color('brown', '갈색', '#7b4422', 'blue'), color('blue', '파란색', '#2f80ed', 'brown'), color('green', '초록색', '#2e9e5b', 'brown'), color('hazel', '연한 갈색', '#c58b3a', 'blue')] },
      top: { ko: '윗옷', items: [
        { id: 'tshirt', en: 'T-shirt', ko: '티셔츠' }, { id: 'shirt', en: 'shirt', ko: '셔츠' },
        { id: 'hoodie', en: 'hoodie', ko: '후드티' }, { id: 'dress', en: 'dress', ko: '원피스' }] },
      topColor: { ko: '윗옷 색', items: CLOTHES_COLORS },
      bottom: { ko: '아래옷', need: { key: 'top', not: 'dress' }, items: [{ id: 'pants', en: 'pants', ko: '바지' }, { id: 'skirt', en: 'skirt', ko: '치마' }] },
      bottomColor: { ko: '아래옷 색', need: { key: 'top', not: 'dress' }, items: CLOTHES_COLORS },
      glasses: { ko: '안경', items: [{ id: 'none', en: 'no glasses', ko: '안 써요', far: 'glasses' }, { id: 'glasses', en: 'glasses', ko: '안경', far: 'none' }] },
      cap: { ko: '모자', items: [{ id: 'none', en: 'no cap', ko: '안 써요', far: 'red' }, ...CLOTHES_COLORS.filter(item => item.id !== 'white').map(item => ({ ...item, far: 'none' }))] }
    },
    first: { name: 'sam', who: 'he', length: 'short', shape: 'straight', hair: 'brown', eyes: 'brown', top: 'tshirt', topColor: 'red', bottom: 'pants', bottomColor: 'blue', glasses: 'none', cap: 'none' }
  };
  root.MY_STORY_L8 = data;
  if (typeof module !== 'undefined' && module.exports) module.exports = data;
})(typeof window !== 'undefined' ? window : globalThis);
