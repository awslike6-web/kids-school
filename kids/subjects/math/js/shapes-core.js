// 1-1 수학 「여러 가지 모양 탐험관」 자료와 계산 (window.ShapesCore, 화면 없음) — docs/math_1-1_shapes_spec.md
(function (global) {
  'use strict';

  var KINDS = ['box', 'cylinder', 'sphere'];
  var NAMES = { box: '상자 모양', cylinder: '둥근기둥 모양', sphere: '공 모양' };
  var ICONS = { box: '📦', cylinder: '🥫', sphere: '⚽' };

  // 1관 살펴보기 글
  var VIEW = {
    box: {
      intro: '상자 모양은 평평한 면만 있고 뾰족한 곳이 있어요. 어느 쪽으로 놓아도 잘 쌓여요.',
      flat: '상자 모양은 여섯 면이 모두 평평해요. 그래서 흔들리지 않아요.',
      round: '상자 모양은 둥근 면이 없어요. 그래서 굴러가지 않아요.',
      point: '상자 모양은 뾰족한 곳이 여덟 군데 있어요.'
    },
    cylinder: {
      intro: '둥근기둥 모양은 위와 아래가 평평하고 옆이 둥글어요. 세우면 쌓이고 눕히면 굴러가요.',
      flat: '둥근기둥 모양은 위와 아래, 두 면이 평평해요. 이쪽으로 세우면 쌓을 수 있어요.',
      round: '둥근기둥 모양은 옆면이 둥글어요. 눕히면 데굴데굴 굴러가요.',
      point: '둥근기둥 모양은 뾰족한 곳이 없어요.'
    },
    sphere: {
      intro: '공 모양은 모든 쪽이 둥글어요. 어느 쪽으로나 잘 굴러가요.',
      flat: '공 모양은 평평한 면이 없어요. 그래서 쌓기 어려워요.',
      round: '공 모양은 모든 쪽이 둥글어요. 어느 쪽으로 밀어도 굴러가요.',
      point: '공 모양은 뾰족한 곳이 없어요.'
    }
  };

  // 1관 연습: 차례가 학습 기록 열쇠(s:shape-quiz:번호)라 바꾸거나 끼워 넣지 않는다. 새 물건은 끝에 더한다
  var ITEMS = [
    { emoji: '🎲', name: '주사위', kind: 'box' },
    { emoji: '🥫', name: '음료수 캔', kind: 'cylinder' },
    { emoji: '🏀', name: '농구공', kind: 'sphere' },
    { emoji: '📦', name: '택배 상자', kind: 'box' },
    { emoji: '🛢️', name: '기름 드럼통', kind: 'cylinder' },
    { emoji: '⚽', name: '축구공', kind: 'sphere' },
    { emoji: '🧱', name: '붉은 벽돌', kind: 'box' },
    { emoji: '🪵', name: '통나무 토막', kind: 'cylinder' },
    { emoji: '🌍', name: '지구본', kind: 'sphere' },
    { emoji: '🎁', name: '선물 상자', kind: 'box' }
  ];

  // 틀린 보기를 고르면 고른 모양의 특징을 알려 준다 (정답 이름은 말하지 않음)
  var HINTS = {
    box: '상자 모양은 평평한 면만 있어서 굴러가지 않아요.',
    cylinder: '둥근기둥 모양은 눕히면 구르고, 세우면 쌓을 수 있어요.',
    sphere: '공 모양은 평평한 면이 없어서 어느 쪽으로나 굴러요.'
  };

  function pick(list, rng) { return list[Math.floor(rng() * list.length)]; }

  function shuffle(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 한 판: 상자·둥근기둥·공 물건을 하나씩, 차례를 섞어서
  function makeRound(rng) {
    var r = rng || Math.random;
    return shuffle(KINDS, r).map(function (kind) {
      var item = pick(ITEMS.filter(function (it) { return it.kind === kind; }), r);
      return {
        kind: kind, no: ITEMS.indexOf(item), name: item.name, emoji: item.emoji,
        question: item.name + ', 어떤 모양일까요?', answerText: NAMES[kind],
        explain: NAMES[kind] + '이에요. ' + VIEW[kind].intro.replace(/^.*?모양은 /, '')
      };
    });
  }

  // 2관 미끄럼틀
  var SLIDES = [
    { id: 'box', icon: '📦', name: '상자 모양', rolls: false, result: '평평한 면이 닿아서 구르지 않고 스르륵 미끄러졌어요.' },
    { id: 'cyl-stand', icon: '🥫', name: '세운 둥근기둥', rolls: false, result: '평평한 면이 닿아서 구르지 않고 스르륵 미끄러졌어요.' },
    { id: 'cyl-roll', icon: '🛢️', name: '눕힌 둥근기둥', rolls: true, result: '둥근 옆면이 닿아서 바퀴처럼 데굴데굴 굴러갔어요.' },
    { id: 'sphere', icon: '⚽', name: '공 모양', rolls: true, result: '모든 쪽이 둥글어서 데굴데굴 가장 멀리 굴러갔어요.' }
  ];
  var SLIDE_END = 2.5; // 초

  function slideOf(id) { return SLIDES.filter(function (s) { return s.id === id; })[0]; }

  // t초 뒤의 자리: 1.2초까지 비탈, 그 뒤 평지. 둥근 면이 닿은 모양만 돈다
  function slideAt(id, t) {
    var rolls = slideOf(id).rolls;
    if (t <= 0) return { x: 70, y: 60, angle: rolls ? 0 : 0.52 };
    if (t <= 1.2) return { x: 70 + 310 * t / 1.2, y: 60 + 175 * t / 1.2, angle: rolls ? t * 12 : 0.52 };
    var s = Math.min(t, SLIDE_END) - 1.2;
    if (id === 'sphere') return { x: Math.min(710, 380 + s * 250), y: 232, angle: 14.4 + s * 10 };
    if (id === 'cyl-roll') return { x: Math.min(660, 380 + s * 210), y: 232, angle: 14.4 + s * 8 };
    if (id === 'box') return { x: Math.min(460, 380 + (1 - Math.exp(-s * 2.5)) * 90), y: 232, angle: 0 };
    return { x: Math.min(480, 380 + (1 - Math.exp(-s * 2.8)) * 105), y: 232, angle: 0 };
  }

  // 3관 탑 쌓기: 층마다 고를 수 있는 블록 (3층은 위에 얹을 것이 없어 공도 된다)
  var BLOCKS = {
    box: { icon: '📦', name: '상자' },
    'cyl-stand': { icon: '🥫', name: '세운 기둥' },
    'cyl-roll': { icon: '🛢️', name: '눕힌 기둥' },
    sphere: { icon: '⚽', name: '공' }
  };
  var FLOORS = [
    ['box', 'cyl-stand', 'cyl-roll', 'sphere'],
    ['cyl-stand', 'box', 'cyl-roll', 'sphere'],
    ['sphere', 'box', 'cyl-stand']
  ];

  // 무너지게 한 층(1·2)이나 0(튼튼함)
  function weakFloor(tower) {
    for (var i = 0; i < 2; i += 1) if (tower[i] === 'sphere' || tower[i] === 'cyl-roll') return i + 1;
    return 0;
  }

  // 4관 조립 공방. steps의 차례가 학습 기록 열쇠(s:shape-ws-테마:단계)
  var WORKS = [
    { id: 'robot', icon: '🤖', name: '모양 로봇', done: '모양 로봇을 다 만들었어요!', steps: [
      { part: 'box', q: '로봇의 몸통을 만들어 볼까요?', tip: '중심을 단단히 잡게 평평한 면만 있는 모양이 좋아요.' },
      { part: 'cylinder', q: '로봇의 팔과 다리를 달아 볼까요?', tip: '길쭉하고 옆이 둥근 모양이 좋아요.' },
      { part: 'sphere', q: '로봇의 머리를 올려 볼까요?', tip: '어디서 보아도 동글동글한 모양이 좋아요.' }
    ] },
    { id: 'car', icon: '🚗', name: '씽씽 자동차', done: '씽씽 자동차를 다 만들었어요!', steps: [
      { part: 'box', q: '자동차의 몸체를 만들어 볼까요?', tip: '짐을 실어도 흔들리지 않게 평평한 면만 있는 모양이 좋아요.' },
      { part: 'cylinder', q: '자동차에 바퀴를 달아 볼까요?', tip: '눕히면 데굴데굴 구르고, 양쪽 끝은 평평한 모양이 좋아요.' },
      { part: 'sphere', q: '자동차에 불빛을 달아 볼까요?', tip: '평평한 면도 뾰족한 곳도 없는 모양이 좋아요.' }
    ] },
    { id: 'castle', icon: '🏰', name: '튼튼한 성', done: '튼튼한 성을 다 만들었어요!', steps: [
      { part: 'box', q: '성벽을 쌓아 볼까요?', tip: '바닥에 착 붙고 뾰족한 곳이 있는 모양이 좋아요.' },
      { part: 'cylinder', q: '높은 성탑을 세워 볼까요?', tip: '세우면 쌓을 수 있고 옆은 둥근 모양이 좋아요.' },
      { part: 'sphere', q: '꼭대기에 마법 구슬을 얹어 볼까요?', tip: '모든 쪽이 둥근 모양이 좋아요.' }
    ] }
  ];

  // 5관 입체 도장: 입체 → 찍히는 면
  var STAMPS = [
    { id: 'box', name: '상자', face: 'square' },
    { id: 'cylinder', name: '둥근기둥', face: 'circle' },
    { id: 'prism', name: '삼각기둥', face: 'triangle' }
  ];
  var FACES = {
    square: { icon: '□', name: '네모' },
    triangle: { icon: '△', name: '세모' },
    circle: { icon: '○', name: '동그라미' }
  };
  var MAX_PIECES = 60;
  var GUIDES = [['house', '집'], ['train', '기차'], ['butterfly', '나비'], ['free', '자유롭게']];

  // 도화지(600×360) 안으로
  function clamp(x, y) {
    return { x: Math.max(50, Math.min(550, x)), y: Math.max(50, Math.min(310, y)) };
  }

  // 「빈자리에 찍기」 자리: 한 줄 다섯, 세 줄
  function spot(n) { return { x: 100 + n % 5 * 100, y: 70 + Math.floor(n / 5) % 3 * 110 }; }

  // 읽는 글: 도형 기호는 이름으로, 남는 그림 글자는 뺀다
  function speakText(text) {
    return String(text === undefined || text === null ? '' : text)
      .replace(/[□■]/g, '네모').replace(/[△▲]/g, '세모').replace(/[○●]/g, '동그라미')
      .replace(/\s*·\s*/g, ', ')
      .replace(/[\p{Extended_Pictographic}\u200d\ufe0f]/gu, '')
      .replace(/\s+/g, ' ').trim();
  }

  global.ShapesCore = {
    KINDS: KINDS, NAMES: NAMES, ICONS: ICONS, VIEW: VIEW, ITEMS: ITEMS, HINTS: HINTS, makeRound: makeRound,
    SLIDES: SLIDES, SLIDE_END: SLIDE_END, slideOf: slideOf, slideAt: slideAt,
    BLOCKS: BLOCKS, FLOORS: FLOORS, weakFloor: weakFloor, WORKS: WORKS,
    STAMPS: STAMPS, FACES: FACES, MAX_PIECES: MAX_PIECES, GUIDES: GUIDES, clamp: clamp, spot: spot, speakText: speakText
  };
})(typeof window !== 'undefined' ? window : globalThis);
