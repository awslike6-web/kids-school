# 5-2 분수의 곱셈 탐험관 명세

> 2026-12-22 시작. 묶음 K의 마지막([`refactor_batches.md`](refactor_batches.md)). 옛 화면 `fractions_multiplication.html`(개념 여섯 관)과 `fractions_training.html`(실전 훈련관)을 공용 탐험관 틀 하나로 합친다. 활동은 다시 설계하지 않는다.
> 노션 단원 원문: `2. 분수의 곱셈`. 단원 동화책 `math_minsu_bakery_storybook.html`과 서로 이어진다. 아래 계단 `fraction_reduce.html`, 위 계단 `fraction_div.html`.

## 1. 관

공용 틀 `MathExplorer.mount`, 열쇠 `fracmul52`, 세로 분수(`fractions: true`), 테마 `mx-theme-fracmul`. `MathPracticeTab`으로 「연습 먼저, 활동은 접힌 살펴보기」 모양이다. 한 판 3문제.

| 관 | 살펴보기(옛 활동) | 연습 유형(기록 이름 `g:fracmul-*`) |
| :--- | :--- | :--- |
| 1관 피자 복제기 | 피자 셋, 한 번씩 더하고 빼기 | `nat` 진분수 × 자연수 · `natred` 약분되는 것 · `cup` 생활 문제 |
| 2관 수직선 징검다리 | 개구리가 2/5씩 세 번 점프 | `out` 가분수를 대분수로 · `over` 답이 1보다 큰 곱셈 · `overred` 약분되는 것 |
| 3관 가분수 투구 | 병과 잔 네 단계 | `helmet` 대분수를 가분수로 · `mixnat` 대분수 × 자연수 · `bottle` 생활 문제 |
| 4관 무지개 털실 | 6 m 털실 세 단계 | `natcut` 자연수와 분모를 먼저 나누기 · `natfrac` 자연수 × 진분수(절반은 나누어떨어지지 않음) · `yarn` 전체의 몇 분의 몇 |
| 5관 크리스털 창문 | 두 빛 겹치기 셋 | `window` 겹친 칸 읽기 · `unit` 단위분수끼리 · `piece` 남은 것의 몇 분의 몇 |
| 6관 번개 약분 | 빨간 수를 눌러 자르기 둘 | `cut` 분모와 분자를 같은 수로 나누기 · `cross` 진분수 × 진분수 · `mixed` 대분수 × 대분수 |
| 퀴즈 배틀 | 옛 훈련관의 10제 | 노션 문제. 코드에 박혀 있던 10제는 노션에 이미 있어 지웠다 |

옛 화면과 다른 점:

- 훈련관의 여섯 파트 30제와 무한 문제는 각 관 연습으로 합쳤다. 단계별 빈칸에 숫자를 넣던 방식은 3지선다로 바꾸고, 중간 단계(가분수로 바꾸기, 먼저 나누기)를 따로 묻는 문제(`out`·`helmet`·`natcut`·`cut`)로 남겼다. 풀이에는 단계가 차례로 나온다.
- `fractions_training.html`은 새 화면으로 바로 이어 주는 연결만 남겼다. `quest-runner-ui.js`가 이 주소를 쓴다.
- 두 화면이 따로 세던 보석 수(`math_gem_count`, `minmin_gems`)는 실제 보석과 이어지지 않아 없앴다. 보상은 공용 규칙을 따른다.
- 「아빠표 1초 코칭」 글은 따로 싣지 않고 뜻만 [💡 왜 그럴까?]에 옮겼다.

## 2. 지키는 것

- 답은 기약분수나 대분수로 보인다(`helmet`만 가분수). 정답과 크기가 같은 다른 꼴(2/4와 1/2)은 보기에 넣지 않는다.
- 정답이 크기 순서로 한 자리에 몰리지 않는다(자리마다 10~50%, `MathSlots`).
- 처음에 틀리면 같은 숫자의 그림이 문제 아래에 나온다. 6관은 함께 나눌 수 있는 짝을 같은 색으로 보인다.

## 3. 파일

`fractions_multiplication.html`(껍데기) · `fractions_training.html`(옛 주소 연결) · `js/fractions_multiplication-core.js`(`FracMulCore`, 화면 없음. 5-1 `FracReduceCore`·4-2 `FractionCore`를 불러 씀) · `js/fractions_multiplication-draw.js`(`FracMulDraw`) · `js/fractions_multiplication-labs.js`(`FracMulLabs`) · `kids/css/math_fractions_multiplication.css` · 시험 `tests/math-fractions-multiplication.test.mjs`, `tests/math-old-address.test.mjs`.
