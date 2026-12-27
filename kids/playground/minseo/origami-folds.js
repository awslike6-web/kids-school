// 접는 순서 자료 (window.ORIGAMI_FOLDS). 형식은 docs/origami_spec.md §2.
// fold.from을 잡아 fold.to에 겹치게 접는다. 좌표는 그 단계의 종이 위 자리(가운데 0,0 · 모서리 ±1 · 위쪽이 +).
(function () {
  'use strict';
  const tail = Math.SQRT2 * 2 - 2;          // 5단계 뒤 꼬리의 반쪽 폭
  const wing = 1 - Math.hypot(tail, 2);     // 날개 바깥 변을 등선에 포갰을 때 끝이 닿는 높이

  window.ORIGAMI_FOLDS = {
    airplane: [
      { title: '반으로 접었다 펴요', desc: '흰 면이 보이게 놓아요. 오른쪽 끝을 왼쪽 끝에 맞춰 접고 다시 펴면 가운데 선이 생겨요.', tip: '손톱으로 꾹꾹 눌러 선을 또렷하게 만들어요.',
        fold: { t: 'fold', from: [1, -1], to: [-1, -1], crease: true } },
      { title: '오른쪽 위 모서리 접기', desc: '모서리가 가운데 선에 닿게 접어요.', tip: '선을 살짝 넘지 않게 맞춰요.',
        fold: { t: 'fold', from: [1, 1], to: [0, 0] } },
      { title: '왼쪽 위 모서리 접기', desc: '반대쪽도 똑같이 접어 뾰족한 지붕을 만들어요.', tip: '두 모서리가 가운데에서 만나요.',
        fold: { t: 'fold', from: [-1, 1], to: [0, 0] } },
      { title: '오른쪽을 한 번 더 접기', desc: '비스듬한 변을 가운데 선에 나란히 맞춰 접어요.', tip: '뾰족한 앞쪽부터 맞추면 쉬워요.',
        fold: { t: 'fold', from: [1, 0], to: [0, 1 - Math.SQRT2] } },
      { title: '왼쪽도 한 번 더 접기', desc: '왼쪽 비스듬한 변도 가운데 선에 맞춰 접어요.', tip: '양쪽이 가운데에서 만나면 잘 접은 거예요.',
        fold: { t: 'fold', from: [-1, 0], to: [0, 1 - Math.SQRT2] } },
      { title: '반으로 접기', desc: '가운데 선을 따라 오른쪽을 왼쪽 위로 덮어요.', tip: '두꺼워졌으니 힘주어 눌러요.',
        fold: { t: 'fold', from: [tail, -1], to: [-tail, -1] } },
      { title: '날개 접기', desc: '맨 위 한 겹만 잡아서, 비스듬한 변을 오른쪽 곧은 변에 맞춰 접어요.', tip: '아래쪽 종이는 그대로 두어요.',
        fold: { t: 'fold', from: [-tail, -1], to: [0, wing] } },
      { title: '뒤집기', desc: '종이를 옆으로 휙 뒤집어요.', tip: '뾰족한 앞쪽은 계속 위를 봐요.',
        fold: { t: 'flip' } },
      { title: '반대쪽 날개 접기', desc: '이쪽 날개도 똑같이, 비스듬한 변을 곧은 변에 맞춰 접어요.', tip: '두 날개 크기가 같아야 똑바로 날아요.',
        fold: { t: 'fold', from: [tail, -1], to: [0, wing] } },
      { title: '날개를 펼치면 완성!', desc: '접어 둔 날개를 양옆으로 펴면 비행기 완성이에요. 종이를 끌면 돌려 볼 수 있어요.', tip: '아래쪽 몸통을 잡고 살짝 밀듯이 날려요.',
        fold: { t: 'pose', open: { 5: 152, 6: 74, 8: 74 } } }
    ]
  };
})();
