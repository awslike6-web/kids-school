// 접는 순서 자료 (window.ORIGAMI_FOLDS). 형식은 docs/origami_spec.md §2.
// fold.from을 잡아 fold.to에 겹치게 접는다. 좌표는 그 단계의 종이 위 자리(가운데 0,0 · 모서리 ±1 · 위쪽이 +).
(function () {
  'use strict';
  const tail = Math.SQRT2 * 2 - 2;          // 5단계 뒤 꼬리의 반쪽 폭
  const wing = 1 - Math.hypot(tail, 2);     // 날개 바깥 변을 등선에 포갰을 때 끝이 닿는 높이

  // 종이학: 마름모로 놓는다. 꼭짓점은 (0, ±√2)·(±√2, 0)
  const R2 = Math.SQRT2, mid = 1 - R2, corner = [-R2 / 2, -R2 / 2], tip = [0, 2 - R2], hipSide = [mid, mid], inner = [0, Math.hypot(1, mid) - R2];
  const aim = ([x, y], deg, len) => [x + len * Math.cos(deg * Math.PI / 180), y + len * Math.sin(deg * Math.PI / 180)];
  const hip = [0, -.45], neck = aim(hip, 130, R2 - .45), nape = aim(hip, 130, R2 - .72); // 목·꼬리를 꺾는 허리, 목 끝, 머리를 꺾는 자리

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
    ],
    // 처음에 반으로 접으면 가운데 선이 x = -.5다. pair는 그 선의 좌우를 함께 접는다
    frog: [
      { title: '반으로 접기', desc: '흰 면이 보이게 놓아요. 오른쪽 끝을 왼쪽 끝에 맞춰 반으로 접어요.', tip: '이번에는 펴지 않고 접은 채로 두어요.',
        fold: { t: 'fold', from: [1, -1], to: [-1, -1] } },
      { title: '비스듬히 접었다 펴기', desc: '오른쪽 위 모서리를 왼쪽 변에 맞춰 접었다가 다시 펴요.', tip: '다시 펴는 게 맞아요. 접은 선만 남기면 돼요.',
        fold: { t: 'fold', from: [0, 1], to: [-1, 0], crease: true, all: true } },
      { title: '반대쪽도 접었다 펴기', desc: '왼쪽 위 모서리도 오른쪽 변에 맞춰 접었다 펴요. 엑스 모양 선이 생겨요.', tip: '손톱으로 꾹꾹 눌러 선을 또렷하게 만들어요.',
        fold: { t: 'fold', from: [-1, 1], to: [0, 0], crease: true, all: true } },
      { title: '뒤로 접었다 펴기', desc: '위쪽 끝을 종이 뒤로 넘겨요. 엑스 가운데를 지나게 접었다가 다시 펴요.', tip: '꼭 뒤로 접어야 다음에 쏙 오므라들어요.',
        fold: { t: 'fold', from: [-.5, 1], to: [-.5, 0], crease: true, all: true, back: true } },
      { title: '모아 접어 지붕 만들기', desc: '위쪽 끝을 아래로 내리면서 양옆을 안으로 쏙 밀어 넣어요. 세모 지붕이 돼요.', tip: '양옆 가운데를 손가락으로 살짝 밀면 저절로 모여요.',
        fold: { t: 'gather', from: [-.5, 1], to: [-.5, 0] } },
      { title: '앞다리 올리기', desc: '지붕의 윗장만 잡아, 양쪽 끝을 꼭대기로 올려 접어요.', tip: '한쪽씩 차례로 접어요. 아랫장은 그대로 두어요.',
        fold: { t: 'fold', from: [-1, 0], to: [-.5, .5], pair: -.5 } },
      { title: '앞발 만들기', desc: '꼭대기에 모인 두 끝을 바깥으로 꺾어 앞발을 만들어요.', tip: '왼쪽 끝은 왼쪽으로, 오른쪽 끝은 오른쪽으로 꺾어요.',
        fold: { t: 'fold', from: [-.5, .5], to: [-.788, .401], grab: [-.52, .4], ply: 4, pair: -.5 } },
      { title: '몸통 양옆 접기', desc: '몸통의 양옆을 가운데 선에 맞춰 접어요.', tip: '앞다리는 접히지 않게 살짝 비켜 두어요.',
        fold: { t: 'fold', from: [-1, -1], to: [-.5, -1], pair: -.5 } },
      { title: '뒷발 만들기', desc: '아래쪽 가운데에 모인 두 모서리를 바깥으로 꺾어요.', tip: '겹친 종이를 함께 잡아요. 옆으로 삐죽 나오면 잘한 거예요.',
        fold: { t: 'fold', from: [-.5, -1], to: [-.874, -.8], grab: [-.55, -.9], ply: 2, pair: -.5 } },
      { title: '반으로 올려 접기', desc: '몸통 아래쪽을 앞다리 바로 밑까지 올려 접어요.', tip: '두꺼워서 힘들면 어른과 같이 눌러요.',
        fold: { t: 'fold', from: [-.75, -1], to: [-.75, 0], all: true } },
      { title: '다시 내려 접기', desc: '올린 종이의 위쪽 끝을 아래로 다시 접어 내려요. 이 계단이 스프링이에요.', tip: '너무 꾹 누르지 않아야 더 높이 뛰어요.',
        fold: { t: 'fold', from: [-.75, 0], to: [-.75, -.5], grab: [-.6, -.1] } },
      { title: '뒤집기', desc: '종이를 옆으로 휙 뒤집어요.', tip: '뾰족한 머리는 계속 위를 봐요.',
        fold: { t: 'flip' } },
      { title: '폴짝 뛰면 완성!', desc: '바닥에 세우면 개구리 완성이에요. 개구리를 톡 누르면 폴짝 뛰어요.', tip: '진짜 개구리는 엉덩이 끝을 눌렀다가 손가락을 미끄러뜨려요. 눈도 그려 주세요.',
        fold: { t: 'pose', open: { 9: 150, 10: 135 }, hop: { 9: 118, 10: 100 }, eyes: [[.39, .27], [.61, .27]] } }
    ],
    crane: [
      { title: '반으로 접었다 펴기', desc: '흰 면이 보이게, 뾰족한 곳이 위로 오게 놓아요. 위쪽 끝을 오른쪽 끝에 맞춰 접었다가 다시 펴요.', tip: '손톱으로 꾹꾹 눌러 선을 또렷하게 만들어요.',
        fold: { t: 'fold', diamond: true, from: [0, R2], to: [R2, 0], crease: true } },
      { title: '반대쪽도 접었다 펴기', desc: '이번에는 위쪽 끝을 왼쪽 끝에 맞춰 접었다가 다시 펴요. 엑스 모양 선이 생겨요.', tip: '다시 펴는 게 맞아요. 접은 선만 남기면 돼요.',
        fold: { t: 'fold', from: [0, R2], to: [-R2, 0], crease: true, all: true } },
      { title: '뒤로 접었다 펴기', desc: '위쪽 끝을 종이 뒤로 넘겨 아래쪽 끝에 맞춰 접었다가 다시 펴요.', tip: '꼭 뒤로 접어야 다음에 쏙 오므라들어요.',
        fold: { t: 'fold', from: [0, R2], to: [0, -R2], crease: true, all: true, back: true } },
      { title: '모아 접어 네모 만들기', desc: '위쪽 끝을 아래로 내리면서 양옆을 안으로 쏙 밀어 넣어요. 작은 네모가 돼요.', tip: '아래쪽이 벌어지고, 위쪽은 막혀 있어야 해요.',
        fold: { t: 'gather', from: [0, R2], to: [0, -R2] } },
      { title: '양옆을 접었다 펴기', desc: '맨 위 한 장만 잡아요. 양옆 모서리를 가운데 선에 맞춰 접었다가 다시 펴요.', tip: '아이스크림 콘 모양을 만들었다가 펴는 거예요.',
        fold: { t: 'fold', from: corner, to: [0, mid], crease: true, ply: 2, pair: 0 } },
      { title: '위쪽 세모 접었다 펴기', desc: '위쪽 세모를 아래로 접었다가 다시 펴요. 방금 만든 두 선의 끝을 지나게 접어요.', tip: '모든 겹을 함께 꾹 눌러 접어요.',
        fold: { t: 'fold', from: [0, 0], to: [0, 2 * mid], crease: true, all: true } },
      { title: '꽃잎처럼 들어 올리기', desc: '아래쪽 끝을 맨 위 한 장만 잡아 위로 쭉 올려요. 양옆이 가운데로 모여 길쭉해져요.', tip: '천천히 올리면서 양옆을 살살 눌러 주세요. 어려우면 어른과 같이 해요.',
        fold: { t: 'petal', from: [0, -R2], to: tip, side: corner } },
      { title: '뒤집기', desc: '종이를 옆으로 휙 뒤집어요.', tip: '벌어진 쪽은 계속 아래를 봐요.',
        fold: { t: 'flip' } },
      { title: '뒤쪽도 접었다 펴기', desc: '이쪽도 양옆 모서리를 가운데 선에 맞춰 접었다가 다시 펴요.', tip: '맨 위 한 장만 잡아요.',
        fold: { t: 'fold', from: corner, to: [0, mid], crease: true, ply: 2, pair: 0 } },
      { title: '뒤쪽도 들어 올리기', desc: '아래쪽 끝을 한 장만 잡아 위로 쭉 올려요. 앞뒤가 똑같은 길쭉한 마름모가 돼요.', tip: '아래쪽에 두 갈래로 갈라진 다리가 보이면 잘한 거예요.',
        fold: { t: 'petal', from: [0, -R2], to: tip, side: corner } },
      { title: '다리를 가늘게 접기', desc: '양옆 모서리를 가운데 선에 맞춰 접어요. 아래쪽 다리가 가늘어져요.', tip: '가운데 갈라진 틈을 살짝 남기면 다음이 쉬워요.',
        fold: { t: 'fold', from: hipSide, to: inner, pair: 0 } },
      { title: '뒤집기', desc: '한 번 더 뒤집어요.', tip: '가는 다리는 계속 아래를 봐요.',
        fold: { t: 'flip' } },
      { title: '뒤쪽 다리도 가늘게', desc: '이쪽도 양옆 모서리를 가운데 선에 맞춰 접어요.', tip: '두꺼우니 힘주어 눌러요.',
        fold: { t: 'fold', from: hipSide, to: inner, pair: 0 } },
      { title: '목 올리기', desc: '왼쪽 다리를 몸통 사이로 넣어 위로 올려요. 학의 목이 돼요.', tip: '다리를 살짝 벌리고 안쪽으로 꺾어 넣은 뒤 꾹 눌러요.',
        fold: { t: 'tuck', from: [0, -R2], to: neck, hip } },
      { title: '꼬리 올리기', desc: '오른쪽 다리도 몸통 사이로 넣어 위로 올려요. 이쪽은 꼬리예요.', tip: '목과 꼬리의 높이가 비슷하면 예뻐요.',
        fold: { t: 'tuck', from: [0, -R2], to: [-neck[0], neck[1]], hip } },
      { title: '머리 만들기', desc: '목 끝을 안쪽으로 꺾어 머리와 부리를 만들어요.', tip: '끝을 조금만 꺾어요. 손톱으로 눌러 뾰족하게 만들어요.',
        fold: { t: 'tuck', from: neck, to: aim(nape, 200, .27), hip: nape } },
      { title: '앞쪽 날개 내리기', desc: '위로 솟은 날개를 한 장만 잡아 아래로 접어 내려요.', tip: '몸통 꼭대기에 맞춰 접어요.',
        fold: { t: 'fold', from: tip, to: [0, -tip[1]] } },
      { title: '뒤집기', desc: '옆으로 뒤집어요.', tip: '날개가 하나 더 남았어요.',
        fold: { t: 'flip' } },
      { title: '뒤쪽 날개 내리기', desc: '남은 날개도 똑같이 아래로 접어 내려요.', tip: '두 날개 크기가 같으면 잘 접은 거예요.',
        fold: { t: 'fold', from: tip, to: [0, -tip[1]] } },
      { title: '날개를 펴면 완성!', desc: '날개를 양옆으로 펴면 종이학 완성이에요. 학을 톡 누르면 날갯짓을 해요.', tip: '진짜 학은 목 아래와 꼬리를 잡고 살살 당기면 날개가 움직여요.',
        fold: { t: 'pose', open: { 16: 82, 18: 82 }, flap: [38, 128] } }
    ]
  };
})();
