// 🎯 미술 미션 목록 — 전역 window.ART_MISSIONS (명세: docs/art_studio_spec.md §12)
// 한 줄 = { id, icon, title, hint, need? }. need에 적은 값만 아이 기본값(획·색·분)을 바꾼다.
// id는 완성 기록의 열쇠라 바꾸지 않는다.
window.ART_MISSIONS = {
  minsu: {
    need: { strokes: 15, colors: 3, minutes: 3 },
    list: [
      { id: 'hero', icon: '🦸', title: '나를 닮은 캐릭터', hint: '내가 좋아하는 것 세 가지를 옷이나 소품에 숨겨 그려 보세요.' },
      { id: 'tone', icon: '🎨', title: '한 가지 색의 변신', hint: '색 하나를 골라 밝게, 어둡게 바꿔 가며 풍경을 그려요. 색 서랍의 명암 추천 세 칸을 써 보세요.', need: { colors: 4 } },
      { id: 'mirror', icon: '🦋', title: '거울 문양', hint: '붓 서랍의 대칭 자를 켜고 문양을 만들어요. 네 방향 대칭은 한 번에 네 개씩 그려져요.', need: { strokes: 12 } },
      { id: 'light', icon: '🔦', title: '빛과 그림자', hint: '빛이 오는 쪽을 먼저 정해요. 반대쪽은 어둡게 칠하고 바닥에 그림자를 놓아 보세요.' },
      { id: 'robot', icon: '🤖', title: '로봇 설계도', hint: '로봇의 앞모습을 그리고 부품마다 화살표로 하는 일을 적어 보세요.', need: { strokes: 20, colors: 2 } },
      { id: 'city', icon: '🌃', title: '밤에 빛나는 도시', hint: '어두운색을 먼저 깔고 새 레이어에 네온 팔레트로 불빛을 그려요. 에어브러시로 번지게 해 보세요.', need: { colors: 4 } },
      { id: 'comic', icon: '💬', title: '네 칸 만화', hint: '종이를 네 칸으로 나눠요. 시작, 사건, 깜짝 놀랄 일, 끝을 한 칸씩 그려 보세요.', need: { strokes: 25 } },
      { id: 'boss', icon: '🐉', title: '게임 보스', hint: '약점 하나와 필살기 하나를 정하고, 그림만 봐도 알 수 있게 그려 보세요.' },
      { id: 'logo', icon: '🏷️', title: '나만의 로고', hint: '멀리서 봐도 알아볼 수 있게 모양은 단순하게, 색은 두 가지만 써 보세요.', need: { strokes: 8, colors: 2 } },
      { id: 'look', icon: '👀', title: '눈앞의 물건', hint: '책상 위 물건 하나를 골라 1분 동안 보기만 해요. 그다음 보이는 대로 그려 보세요.', need: { minutes: 4 } }
    ]
  },
  minseo: {
    need: { strokes: 10, colors: 3, minutes: 2 },
    list: [
      { id: 'squishy', icon: '🫧', title: '말랑이 친구', hint: '꾹 누르면 어떤 모양이 될까요? 얼굴도 그려 주세요.' },
      { id: 'rainbow', icon: '🌈', title: '무지개와 나', hint: '무지개 아래에서 노는 내 모습을 그려요.', need: { colors: 5 } },
      { id: 'keycap', icon: '⌨️', title: '알록달록 키캡', hint: '네모 키캡을 여러 개 그리고 저마다 다른 그림을 넣어요.', need: { colors: 4 } },
      { id: 'dance', icon: '💃', title: '춤추는 나', hint: '팔과 다리를 크게 벌린 모습을 그려요.' },
      { id: 'cake', icon: '🎂', title: '생일 케이크', hint: '누구의 생일인가요? 촛불도 켜 주세요.' },
      { id: 'tree', icon: '🌳', title: '우리 동네 나무', hint: '지금 나무는 어떤 색인가요? 떠올려서 그려요.' },
      { id: 'pet', icon: '🐱', title: '같이 살고 싶은 동물', hint: '동물이 좋아하는 먹이도 그려 주세요.' },
      { id: 'house', icon: '🏠', title: '과자로 만든 집', hint: '문은 어떤 과자로 만들까요?', need: { colors: 4 } }
    ]
  }
};
