# 종이접기 스튜디오 명세 (끌어 접는 종이)

> 2026-12-27 시작. 놀이터 → 「종이접기 스튜디오」. 하트는 영상, 비행기는 화면 속 종이를 직접 끌어 접는다. 개구리·종이학은 「준비 중」.

## 1. 파일
| 파일 | 역할 |
| :--- | :--- |
| `kids/playground/minseo/origami.html` · `origami.js` | 작품 고르기, 단계 단추·설명·음성, 하트 영상, 완성 보상 |
| `kids/playground/minseo/origami-engine.js` | `OrigamiEngine`: 접힌 모양 계산. 화면·저장을 모르는 순수 계산 |
| `kids/playground/minseo/origami-fold.js` | `OrigamiFold.create(canvas, onChange)`: 종이 그리기, 끌어 접기, 돌려 보기, 날리기 |
| `kids/playground/minseo/origami-folds.js` | `ORIGAMI_FOLDS`: 작품별 접는 순서 자료 |
| `tests/origami-fold.test.mjs` · `tests/origami-reward.test.mjs` | 엔진·순서 자료 시험 / 화면 연결·보상 시험 |

## 2. 접는 순서 자료
한 단계 = `{ title, desc, tip, fold }`. 종이는 가운데 (0,0), 모서리 ±1, 위쪽이 +. 흰 면을 위로 놓고 시작한다.

| `fold.t` | 뜻 | 값 |
| :--- | :--- | :--- |
| `fold` | `from`을 잡아 `to`에 겹치게 접는다 (접는 선은 두 점의 수직이등분선) | `crease: true`면 접었다 펴기, `all: true`면 모든 겹 |
| `flip` | 옆으로 뒤집기 | - |
| `pose` | 마지막에 날개 펼치기 | `open: { 접은 단계 번호(0부터): 펼친 각도 }`. 맨 앞 번호가 몸통, 180이면 다 접힌 채 |

- `from`·`to`는 **그 단계에 놓인 종이 위의 자리**다. 앞 단계를 고치면 뒤 단계 좌표도 다시 맞춘다.
- 한 겹만 접을 때는 `from`에 닿은 맨 위 겹에서 시작해, 접는 쪽에서 붙어 있는 겹과 그 위를 덮은 겹이 함께 움직인다.
- 새 작품은 자료를 더하고 `origami.js`의 모델에 `hasFold: true`를 적은 뒤, 시험이 넓이·찢어짐·잡는 점을 통과해야 한다.
- 아직 못 하는 것: 안쪽을 벌려 눌러 접기, 안으로 넣어 접기. 그래서 개구리·종이학은 열지 않는다.
- 순서 자료는 코드 파일에 있다. 노션으로 옮길지는 작품이 늘 때 사용자와 정한다(스키마 변경이라 사전 승인).

## 3. 화면 계약
- `onChange({ idx, s, busy, type })`: 단계, 접힌 정도(0~1), 움직이는 중, 접기 종류. 단추 글·막대·보상 칸은 이것만 보고 바꾼다.
- 노란 점 가까이를 잡았을 때만 스크롤을 막는다. 종이의 빈 곳을 밀면 화면이 그대로 움직인다. 조금만 끌고 놓으면 되돌아간다.
- 뒤집기도 노란 점을 끌어서 할 수 있다. 단추(「접어 보기」)와 막대로도 끝까지 갈 수 있다.
- 단계가 바뀌면 제목과 설명을 `speakFairyTTS`로 읽고, 다 접으면 `fairyPraise`가 한 번 나온다.
- 폰에서는 이전·다음과 보상 단추를 종이 바로 아래에 둔다(`.fold-mode`).

## 4. 완성 보상
작품마다 하루 한 번(기기마다 셈) 젤리·다이아 2개와 미술 경험치 2, 트로피 50·스타 드롭 1. 비행기는 마지막 날개를 다 펴야 보상 단추가 나온다. 지급은 `ArtReward.createGiver`, 하루 장부는 `localStorage` `origami_reward_{minsu|minseo}`.
