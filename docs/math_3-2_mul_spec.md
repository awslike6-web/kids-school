# ✖️ 3-2 곱셈 탐험관 설계 명세 (math_3-2_mul_spec.md)

> 상태: **구현 끝 (2026-11-30)** · 네온(medium) 설계 검토 11건 반영(§9). 초안 하이드로젠·네온 medium, 검산·시험·360px 화면 확인 Claude(7개 관 자동 완주·오답 먼저, 네 자리 한 줄 세로셈·두 줄 판 300px 안, 빙고 완성, 3-1 곱셈 4·5관 다시 풀어 봄, 가로 넘침·콘솔 오류 없음). Claude 고친 곳: 몇십 × 몇십 곱셈구구 실수 오답의 자리값(× 10 빠짐), 합 단계 오답 힌트를 덧셈 실수용 `add-slip`으로, 퀴즈 해설 한 곳. 퀴즈 12제 노션 CURRICULUM_DB 등록 끝(2026-11-30, 사용자 승인, 학년 선택지 `3-2` 새로 생김 — `notion_schemas_school.md` 갱신). 남은 것: 실제 폰 확인.
> 앞선 작업: [`math_3-1_mul_spec.md`](math_3-1_mul_spec.md)(같은 틀·같은 규격 — 3-1 덧셈과 뺄셈 명세 §1 「리팩토링·점검 뒤 규격」 그대로) · 아래 계단 3-1 `mul_by_one.html` · 위 계단 4-1 `multiply_divide.html`

## 1. 왜 만드나

- 「아래서부터 남은 단원」: 3-1이 끝나(3a5d508e) 3-2로 올라옴. 3-2는 여섯 단원(곱셈·나눗셈·원·분수·들이와 무게·그림그래프)이 모두 비어 있고, 이번이 첫 단원 「1. 곱셈」.
- **새 그리기 파일 없음**: 세 자리 × 한 자리는 3-1 `MulOneDraw.carry`를 세 자리까지 넓혀 쓰고(3-1 화면은 그대로 동작), (몇) × (몇십몇)·(몇십몇) × (몇십몇)은 4-1 `MulDivDraw.mulBoard`(일의 자리 곱 줄 → 십의 자리 곱 줄 → 합)를 그대로 쓴다. 4-1 판 CSS `math_muldiv.css`를 함께 싣는다.

```
3-1  mul_by_one.html       두 자리 × 한 자리
  ⬆
3-2  mul_three_two.html    세 자리 × 한 자리 · 몇십 × 몇십 · 몇 × 몇십몇 · 두 자리 × 두 자리   ← 이번
  ⬆
4-1  multiply_divide.html  세 자리 × 두 자리
```

## 2. 교과 범위

- 3-2 「1. 곱셈」: (세 자리 수) × (한 자리 수) 올림 없음·한 번·여러 번 → (몇십) × (몇십), (몇십몇) × (몇십) → (몇) × (몇십몇) → (몇십몇) × (몇십몇) → 생활 속 곱셈.
- **말**: 「올림」, 「일의 자리」·「십의 자리」·「백의 자리」·「천의 자리」, 「곱셈구구」. 「일의 자리 곱」·「십의 자리 곱」은 **두 줄 곱셈 판(4·5관)의 줄 이름으로만** 쓰고, 한 줄 세로셈(1·2관)은 「백의 자리 수에 곱하고 올림을 더하면?」처럼 「○의 자리 수에 곱하면」으로 쓴다. 「곱」 단독 금지.
- 수의 크기: 세 자리 × 한 자리는 100~999(몇백은 빼고) × 2~9(답 ≤ 8991, 종류마다 b 상한은 생성기가 조건을 다시 뽑아 지킴), 몇십 × 몇십 20~90 × 20~90(× 10은 빼고), 몇십몇 × 몇십 11~99(일의 자리 ≠ 0) × 20~90, 몇 × 몇십몇 2~9 × 11~99, 몇십몇 × 몇십몇은 **판이 있는 문제(4·5관 board) 11~99 × 11~99, 판 없이 고르는 문제(pick·문장제·빙고) 11~39 × 11~29**(두 수 모두 일의 자리 ≠ 0).
- **소리**: 3-1 곱셈과 같음(`×` → 곱하기, `=` → 은/는 `josaNum`). board 단계 질문은 따로 읽는 글 `boardSpeak(p, slot)`(「일의 자리 곱, 6 곱하기 4」·「십의 자리 곱, 6 곱하기 20」·「두 줄을 더해요, 24 더하기 120」 — `① ② : ? + =` 없음). 문장제는 단위에 맞게: 고유어 단위(상자·봉지·권…) 앞의 한 자리 수는 고유어(세 상자), 두 자리 수 앞에는 한자어로 읽어도 자연스러운 단위(명·쪽·일·반·원·m·회)만 쓴다.

## 3. 공통 설계 (3-1 곱셈과 같음)

- 틀·말 길이·버튼·보상·`mode`(column/pick)·계단 칩 규칙은 3-1 곱셈과 같다. key `mul32`, 테마 `mx-theme-mul32`(남색·주황), 학습일지 `g:mul32-<종류>`. 계단 칩 `⬇ 3-1 곱셈`(mul_by_one.html) · `⬆ 4학년 곱셈과 나눗셈`(multiply_divide.html).
- 화면은 `base_ten-draw.js`(MulOneDraw가 씀)·`mul_by_one-draw.js`·`mul_div-draw.js`·`math_muldiv.css`를 함께 싣는다.

### 3-1. `MulOneDraw.carry` 세 자리로 넓히기 (`js/mul_by_one-draw.js` 고침)

- `carryPlan(a, b)`: a가 두 자리면 **지금과 똑같은 값**(`{ onesDigit, carry, tensValue, answer }`, 3-1 시험 그대로 통과). a가 세 자리면 `{ onesDigit, carry, tensDigit, carry2, hundredsValue, answer }`(carry = 일의 자리 올림, tensDigit = (십 × b + carry) % 10, carry2 = 그 올림, hundredsValue = 백 × b + carry2).
- `carryChoices(a, b, step, rng)`: step `'ones'`·`'tens'`(두 자리 a — 지금 그대로), 세 자리 a는 `'ones'`·`'tensDigit'`·`'hundreds'`. `tensDigit`: 정답 / (정답 + 1) % 10 / 올림이 있으면 (십 × b) % 10(올림을 안 더함), 올림이 0이면 ((십 + 1) × b) % 10(곱셈구구 실수) — 겹치면 +2, +3. `hundreds`: carry2 > 0이면 정답 / 백 × b(올림 안 더함) / 반반 (백 + carry2) × b(먼저 더함) 또는 (백 − 1) × b + carry2(백 = 1이면 앞의 것); carry2 = 0이면 정답 / (백 + 1) × b / (백 − 1) × b(백 = 1이면 (백 + 2) × b). 세 글은 늘 서로 다르고 1 이상(어긋나면 정답 ± 1·± 2로 채움).
- `carry(ui, { a, b, … })`: 세 자리면 단계 ① 「일의 자리에 쓸 숫자는?」 → 십의 자리 위에 올림 표시 ② 「십의 자리에 쓸 숫자는?」 → 백의 자리 위에 올림 표시 ③ carry2 > 0이면 「백의 자리 수에 곱하고 올림을 더하면?」, 0이면 「백의 자리 수에 곱하면?」 → 두 자리면 천·백 칸에 나눠 쓰고 두 칸을 함께 강조. 두 자리 a는 지금 흐름·글 그대로. 세 자리 판에만 클래스 `mo-carry3`를 더해(3-1 화면 모양은 그대로) 360px에서 5칸(기호 + 4)이 300px 안에 들어가게 한다.

## 4. 곱셈 탐험관 (`mul_three_two.html`, key `mul32`)

| 관 | 배우는 것 | 문제 종류 (판 순서) | 🪜 |
| :--- | :--- | :--- | :---: |
| 1관 ➡️ 세 자리 × 한 자리 | 올림 없음·한 번 | `h-none`(자리 곱 모두 ≤ 9) · `h-carry-o`(일의 자리 곱 ≥ 10, 십 × b + 올림 ≤ 9, 백 × b ≤ 9) · `h-carry-t`(일의 자리 곱 ≤ 9, 십 × b ≥ 10, 백 × b + 올림 ≤ 9) — carry · carry · pick | ✓ |
| 2관 🔁 올림 여러 번·천의 자리 | 답이 네 자리까지 | `h-carry-two`(일·십 올림, 백 × b + 올림 ≤ 9) · `h-carry-th`(일·십 올림 없음, 백 × b ≥ 10 → 답 네 자리) · `h-carry-all`(셋 다 올림, 답 네 자리) — carry · carry · pick | |
| 3관 0️⃣ 몇십 × 몇십 | 0 두 개 붙이기 | 모두 pick. 곱하는 수·곱해지는 수에 10은 없음. `tens-tens`(30 × 20) · `two-tens`(23 × 30 — 23 × 3이 두 자리) · `two-tens-big`(47 × 60 — 47 × 6이 세 자리) — 첫 문제 guide 「3 × 2를 하고 0을 두 개 붙여요」 꼴은 **정답을 맞힌 뒤** 해설로만 | ✓ |
| 4관 📏 몇 × 몇십몇 | 두 줄로 곱하기 | `one-two`(a 2~9, b 11~99 일의 자리 ≠ 0) — board · board · pick | ✓ |
| 5관 🧮 몇십몇 × 몇십몇 | 일의 자리 곱 + 십의 자리 곱 | `two-two`(두 수 11~99, 일의 자리 ≠ 0) — board · board · pick | |
| 6관 🛒 생활 속 곱셈 | 문장제 | 모두 pick. 장면 표 둘(장면마다 문장 틀): `STORIES_BIG`(세 자리 × 한 자리 — 「공책 한 권은 450원이에요」/「세 권은 모두 몇 원일까요?」, 「운동장 한 바퀴는 350m예요」/「네 바퀴는 몇 m일까요?」, 「줄넘기를 하루에 145회씩 해요」/「여섯 날 동안 모두 몇 회일까요?」 — 450·350처럼 끝이 0인 수도 허용) · `STORIES_TWO`(두 자리 × 두 자리 작은 범위 — 「한 반에 학생이 24명씩 있어요」/「15반은 모두 몇 명일까요?」, 「책을 하루에 12쪽씩 읽어요」/「25일 동안 모두 몇 쪽일까요?」, 「색종이가 한 묶음에 32장씩 있어요」/「14묶음은 모두 몇 장일까요?」). 수는 `h-carry-o`·`h-carry-two` 또는 작은 `two-two`. 답 글에 단위 | |
| 7관 🎯 곱셈 빙고 | 섞어 풀기 | `MathBingo`(title 「🎯 곱셈 빙고」), `h-carry-o`·`h-carry-two`·`tens-tens`·`one-two`·`two-two` 섞어 9문제, 답 서로 다름 | |
| 퀴즈 배틀 | 단원 정리 | 노션 CURRICULUM_DB `학년=3-2 · 단원 "1. 곱셈"` 탐구퀴즈 12제(학년 선택지 `3-2`는 처음 — 등록 때 생기고 스키마 문서 학년 줄 갱신) | |

- **board 모드**(4·5관 column): `MulDivDraw.mulBoard(ui, a, b)` + 아래 단계 상자. ① 「일의 자리 곱: a × (b의 일의 자리) = ?」 → `board.fill('ones')` ② 「십의 자리 곱: a × (b의 십의 자리)0 = ?」 → `fill('tens')` ③ 「두 줄 더하기: ① + ② = ?」 → `fill('sum')` → 다음. 단계 보기 = `slotChoices(p, slot, rng)`(4-1 `multiply_divide` 2관과 같은 흐름, `MathDrill.ask`에 wrongs로).
- **계단 카드**: 1관 「🪜 두 자리 × 한 자리」 "일의 자리부터 곱하고 올림을 윗자리에 더해요." 질문 "24 × 3은?" (72 / 62 / 92) · 3관 「🪜 몇십 × 몇」 "곱셈구구를 하고 0을 붙여요." 질문 "30 × 4는?" (120 / 12 / 1200) · 4관 「🪜 나눠 곱하기」 "일의 자리와 십의 자리를 따로 곱해 더해요." 질문 "12 × 4는?" (48 / 44 / 84).
- **오답** (`wrongChoices(p, rng)` 2개, 대표 + 둘째 같은 쪽/반대쪽 반반, 정답·서로와 다름, 1 이상). 계산을 흉내 내는 함수 둘을 core에 둔다: `noCarryValue(a, b)`(자리마다 곱의 일의 자리만 쓰고 올림을 버림, 맨 윗자리 곱은 그대로) · `carryFirstValue(a, b)`(올림을 다음 자리 숫자에 먼저 더하고 곱함).

| 종류 | 대표 오답 | 둘째 — 같은 쪽 | 둘째 — 반대쪽 |
| :--- | :--- | :--- | :--- |
| `h-none` | `over-carry` 답 + 10 | `over-carry` 답 + 100 | `table-slip` 답 − b |
| `h-carry-o`·`h-carry-t`·`h-carry-two`·`h-carry-all` | `no-carry` noCarryValue | `table-slip` 답 − b | `carry-first` carryFirstValue — 같거나 자릿수가 정답과 다르면 대신 답 + 100 `table-slip` |
| `h-carry-th` | `no-thousand` 답 % 1000(100 미만이면 답 − 100) | `table-slip` 답 − b | `table-slip` 답 + 100 |
| `tens-tens`·`two-tens`·`two-tens-big` | **반반으로 짝 하나**: (가) `drop-zero` 답 ÷ 10 + `table-slip` 정답보다 작은 값(tens-tens는 ((a/10) − 1) × 10 × b, 그 밖은 답 − b) / (나) `extra-zero` 답 × 10 + `table-slip` 정답보다 큰 값(tens-tens는 ((a/10) + 1) × 10 × b, 그 밖은 답 + b) — 0 하나·0 하나 더를 한 문제에 같이 두지 않음 | | |
| `one-two`·`two-two` | `no-shift` 일의 자리 곱 + 십의 자리 곱 ÷ 10 (둘째 줄을 한 칸 밀지 않음) | `table-slip` 답 − a | `table-slip` 답 + a × 10 |
| `story` | 계산 종류의 대표 오답(`no-carry`·`no-shift`) | `one-less` 한 묶음 빠뜨림 답 − a | 정답보다 큰 값(계산 종류의 반대쪽 값, 없으면 답 + a) |

- **slotChoices(p, slot, rng)** (board 단계, 글 3개 첫째 정답, 서로 다름·1 이상): `ones` a × b1 / a × (b1 ± 1) 반반(b1 = 1이면 + 1만) / 정답 + 10(정답 > 10이면 ± 10 반반) · `tens` a × b2 × 10 / 0을 뗀 a × b2 `drop-zero` / 정답 ± a × 10 반반(b2 = 1이면 + 만) · `sum` 합 / 합 ± 100 반반(두 줄 덧셈의 올림 실수) / 합 ± 10(앞과 반대 방향) — 판에 ②줄이 0까지 보이므로 `no-shift`는 sum 단계에 쓰지 않고 pick 문제에서만 쓴다. 어긋나면 ± 1·± 2로 채움.
- **힌트**(20자 안팎): 3-1 곱셈 힌트 + `no-shift`(「십의 자리 곱은 한 칸 왼쪽」), `over-carry`(「10이 안 되면 올리지 않아요」), `add-slip`(합 단계, 「자리를 맞춰 다시 더해요」).

## 5. 순수 계산 모듈 `MulBigCore` (`js/mul_three_two-core.js`, DOM 없음, 시험 대상)

- `randInt`, `digits`, `josaNum`, `nativeCount`, `exprText`(`245 × 3`, `24 × 36`), `speakText`, `boardSpeak(p, slot)`, `STORIES_BIG`·`STORIES_TWO`, `noCarryValue`, `carryFirstValue`, `makeProblem(kind, rng, opts)`(`{ kind, a, b, answer, answerText }`, story는 3-1과 같은 꼴 + `calcKind`; `two-two`는 `opts.small`이면 11~39 × 11~29 — pick·빙고·문장제는 늘 small), `wrongChoices(p, rng)`, `slotChoices(p, slot, rng)`, `HINTS`, `hintFor`, `LAB_KINDS`, `makeRound(lab, rng)`(1·2관 carry, carry, pick / 3·6관 pick ×3 / 4·5관 board, board, pick, 한 판 겹침 없음), `makeBingo(rng)`.
- 곱하는 수 5 이상에서 같은 꼴만 남는 종류(`h-none`·`h-carry-t` 등)는 3-1처럼 2~4를 더 자주 뽑는다. 고정 예시: h-none 213 × 3, h-carry-o 216 × 3, h-carry-t 241 × 3, h-carry-two 157 × 4, h-carry-th 423 × 3, h-carry-all 376 × 5, tens-tens 30 × 20, two-tens 23 × 30, two-tens-big 47 × 60, one-two 6 × 24, two-two 24 × 36.

## 6. 파일 계획

| 파일 | 내용 | 예상 줄 | 초안 |
| :--- | :--- | ---: | :--- |
| `kids/subjects/math/js/mul_three_two-core.js` | `MulBigCore` | ~520 | 하이드로젠 medium |
| `kids/subjects/math/js/mul_by_one-draw.js` | carry 세 자리로 넓히기(+ ~90줄) | ≤ 450 | 네온 medium |
| `kids/subjects/math/js/mul_three_two-labs.js` | 관 1~7 + mount | ~420 | 네온 medium |
| `kids/css/math_mul_three_two.css` | 테마 | ~60 | 네온 medium |
| `kids/subjects/math/mul_three_two.html` | 감싸개(`mul_by_one.html` 모양 + `math_muldiv.css`·`mul_div-draw.js`) | ~78 | 하이드로젠 medium |
| `scripts/data/curriculum/math_3-2_1.json` | 퀴즈 12제 | - | 하이드로젠 medium |
| `tests/math-mul-three-two.test.mjs` | 계산 seed 300·세 자리 carry 순수 함수·화면·퀴즈 | ~240 | Claude |
| `math.html` | 3학년 칸·자연수와 사칙연산 칸 카드(≤ 598줄) | | Claude |

- 작업 등급 L1(화면) — `mul_by_one-draw.js`는 수학 화면 부품(공용 코어 아님). 3-1 시험(`tests/math-mul-by-one.test.mjs`)이 그대로 통과해야 한다. 퀴즈 L0(학년 선택지 `3-2` 새로 생김 — 사용자 승인 뒤 등록).

## 7. 검증

- seed 300 × 종류: 자리 제약(자리마다 올림을 다시 계산해 대조)·답 = a × b·범위·오답 2개·대표 오답 이름과 값·`noCarryValue`·`carryFirstValue` 표본(216 × 3 → 638·668, 376 × 5 → 1550·…은 시험에 손 계산값으로)·찍기 틈 통계(가장 작은/가운데/가장 큰 각 90% 미만, 네 자리 정답 종류에서 네 자리 보기가 정답뿐 < 60%)·`slotChoices` 단계별 서로 다름·질문 25자·읽는 글 기호 없음·한 판 겹침 없음·빙고 답 9개 다름·세 자리 `carryPlan`·`carryChoices` 표본(376 × 5 → 0·3·8·3·18·1880).
- 3-1 곱셈 시험 그대로 통과(두 자리 `carryPlan` 값 불변).
- 360px에서 7개 관 자동 완주·네 자리 답 한 줄 세로셈·`mulBoard`(99 × 99까지) 300px 안·가로 넘침·콘솔 오류 없음. 3-1 곱셈 화면 4·5관도 다시 한 번 풀어 봄.

## 8. 범위 밖

- 세 자리 × 두 자리(4-1에 있음), 곱셈 어림, 단원 동화, 「오늘의 길」 연결.

## 9. 설계 검토 기록 (2026-11-30)

네온(medium) 11건, 모두 반영.
- 오답이 정답과 같아짐: `h-carry-th`는 일·십 올림이 없어 noCarry·carryFirst가 정답과 같음 → 따로 `no-thousand`, carry 판 올림 0인 자리 보기 분기(곱셈구구 실수), `slotChoices` b1·b2 = 1일 때 0·음수 막음, carryFirst가 자릿수를 바꾸면 답 + 100.
- 찍기 틈: 몇십 × 몇십은 0 하나 빠짐·0 하나 더를 한 문제에 같이 두지 않고 짝으로, 문장제 대표 오답을 곱셈 오개념 + 한 묶음 빠뜨림으로, 합 단계는 `no-shift` 대신 덧셈 올림 실수 ± 100.
- 범위: 판 없는 두 자리 × 두 자리는 11~39 × 11~29, × 10·몇백 빼기, 2관 이름 「올림 여러 번·천의 자리」.
- 말·소리: 줄 이름(일의 자리 곱)과 한 줄 세로셈 질문을 구분, board 질문 읽는 글 `boardSpeak`, 문장제 장면을 세 자리용·두 자리용으로 나누고 단위에 맞는 읽기.
- 화면: 세 자리 carry 판에 `mo-carry3`(3-1 화면 그대로), 360px 세로 높이·`mulBoard` 한 자리 × 두 자리 정렬을 화면 확인에서 봄.
