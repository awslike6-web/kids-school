# ✖️ 3-1 곱셈 탐험관 설계 명세 (math_3-1_mul_spec.md)

> 상태: **구현 끝 (2026-11-30)** · 네온(medium) 설계 검토 12건 반영(§9). 초안 하이드로젠·네온 medium, 검산·시험·360px 화면 확인 Claude(7개 관 자동 완주·오답 먼저, 나눠 곱하기 판·한 줄 세로셈 판 300px 안, 빙고 완성, 가로 넘침·콘솔 오류 없음). Claude 고친 곳: 올림 없는 곱셈·십의 자리 올림이 11·41 같은 꼴만 반복 → 곱하는 수 2~4를 더 자주, 퀴즈 오답 두 개를 오개념 값으로. 퀴즈 12제 노션 CURRICULUM_DB 등록 끝(2026-11-30, 사용자 승인). 남은 것: 실제 폰 확인.
> 앞선 작업: [`math_3-1_addsub_spec.md`](math_3-1_addsub_spec.md)(같은 틀·같은 규격 — §1 「리팩토링·점검 뒤 규격」 그대로) · 아래 계단 2-2 곱셈구구 `gugudan.html` · 위 계단 4-1 `multiply_divide.html` · 공용 틀: [`CORE_CATALOG.md`](../kids/core/CORE_CATALOG.md) 「수학 단원 탐험관 공용 틀」

## 1. 왜 만드나

- 「2학년 2학기부터 아래서부터」의 3-1 마지막 빈 단원(1단원 덧셈과 뺄셈은 8bd58093, 2·3·5·6단원은 리팩토링 묶음 F).
- 4-1 곱셈 세로셈판 `MulDivDraw.mulBoard`는 **× 두 자리**(부분곱 두 줄) 전용이라 3-1 **두 자리 × 한 자리**에는 맞지 않는다. 그래서 작은 그리기 부품 `MulOneDraw` 하나만 새로 만든다(공용 부품은 고치지 않음).

```
2-2  gugudan.html          곱셈구구
  ⬆
3-1  mul_by_one.html       몇십 × 몇 · 두 자리 × 한 자리(올림 없음·십의 자리 올림·일의 자리 올림·두 번)   ← 이번
  ⬆
3-2  (세 자리 × 한 자리, 두 자리 × 두 자리 — 아직 없음)
4-1  multiply_divide.html  세 자리 × 두 자리
```

## 2. 교과 범위

- 3-1 「4. 곱셈」: (몇십) × (몇) → (몇십몇) × (몇) 올림 없음 → 십의 자리에서 올림(답 세 자리) → 일의 자리에서 올림 → 올림 두 번 → 생활 속 곱셈.
- **말은 하나로만**: 「올림」(곱셈에서는 「받아올림」 대신 교과서대로 「올림」), 「일의 자리」·「십의 자리」·「백의 자리」, 「곱해요」, 「곱셈구구」, 「○개씩 ○묶음」. 곱한 값을 「곱」 단독으로 쓰지 않는다.
- 수의 크기: 곱해지는 수 10~99(몇십은 10~90), 곱하는 수 2~9, 답 ≤ 891.
- **소리**: `speakText(p)` = 식을 읽되 `×` → 「곱하기」, `=` → 앞 수에 맞는 「은/는」(`josaNum`, 3-1 덧셈과 뺄셈과 같은 규칙), `□` → 「네모」. 이모지 지움.

## 3. 공통 설계 (3-1 덧셈과 뺄셈과 같음)

- 틀 `MathExplorer.mount`(`rememberTab`, `wishBox`), `MathDrill.ask/rounds/algo/why/expr/track`, `MathBingo`(제목 옵션 `title`), `MathExplorerQuiz`. 학습일지 `g:mul3-<종류>`. key `mul3`, 테마 `mx-theme-mul3`(보라·초록). 학년 몸 클래스 없음.
- 질문 25자 이내(문장제 전제는 `fact`), 오답 힌트 20자 안팎 자동 읽기, 버튼 56px, 6문제마다 🍬.
- 한 판 = 3문제, `mode` = `column, column, pick`(1관·6관은 모두 `pick`). column은 식 → `MulOneDraw` 세로셈 → 끝나면 `ui.guide('식 = 답')`·칭찬·다음. pick은 식 + 「식 = ?」 3지선다(오개념 오답, 계단 카드).
- 계단 이동 칩: `⬇ 2학년 곱셈구구`(gugudan.html) · `⬆ 4학년 곱셈과 나눗셈`(multiply_divide.html).

### 3-1. 그리기 부품 `MulOneDraw` (`js/mul_by_one-draw.js`, 새 파일, ~260줄)

360px 카드 안쪽 300px. 세로셈 칸은 공용 칸판 모양(`da-col`·`da-col-row`·`da-col-cell`·`da-col-mark`·`da-col-bar`, `math_explorer.css`에 있음)을 그대로 쓰고 큰 칸(`mx-col-big`, 52px).

- `groups(ui, a, b)` → `el` — **수 모형 묶음**: `BaseTenDraw.picture(a)`를 b개, 묶음마다 작은 번호 배지 「1묶음」…. 줄바꿈 허용(flex-wrap), 묶음 하나 폭 ≤ 140px(십 모형 막대 9개까지). 1관 첫 문제에만 쓴다.
- `split(ui, { a, b, onWrong, onDone })` → `el` — **나눠 곱하기 세로셈**(2관·3관 column): 줄 = a / × b / 막대 / ① 일의 자리 곱 `ao × b` / ② 십의 자리 곱 `at0 × b` / 막대 / ③ 합. 칸은 보통 크기(`mx-col-big` 아님, 세로 넘침 방지), 지금 단계 줄은 강조하고 그 줄 오른쪽에 작은 꼬리표(`2 × 3`, `40 × 3`). 단계마다 `ui.choiceQuestion`(보기 3개 가로): ① 질문 「{ao} × {b}{josaNum(b,'eunneun')}?」(정답 / 정답 ± b `table-slip`, 1 이상) → 줄에 오른쪽 맞춤으로 씀, ② 질문 「{at0} × {b}{은/는}?」(정답 / 0을 뗀 at × b `drop-zero` / 정답 ± 10 반반) → 씀, ③ 질문 「두 수를 더하면?」(정답 / 일의 자리 곱을 십의 자리에 더한 `②값 + ①값 × 10` `place-slip`(같으면 정답 + 20) / 정답 ± 10 반반) → 씀. 칸 수 = 답 자릿수 + 1(기호 칸). 보기는 늘 서로 다른 글. 틀린 보기는 `onWrong(글)`.
- `carry(ui, { a, b, onWrong, onDone })` → `el` — **한 줄 세로셈**(4관·5관 column): 줄 = 올림 표시 / a / × b / 막대 / 답. ① 「일의 자리에 쓸 숫자는?」(정답 `ao×b % 10` / (정답+1)%10 / ao×b의 십의 자리 숫자 — 앞의 둘과 하나라도 같으면 (정답+2)%10, 그래도 같으면 (정답+3)%10; 세 보기는 늘 서로 다름) → 일의 자리 칸에 씀, 올림 수를 십의 자리 위 표시 칸에(작게, 주황) ② 「십의 자리 곱에 올림을 더하면?」(정답 `at×b + 올림` / `no-carry` at×b(늘 작음) / 둘째는 문제마다 반반: `carry-first` (at+올림)×b(큼) 또는 `table-slip` (at−1)×b + 올림(작음, at = 1이면 carry-first) — 정답이 늘 가운데가 되지 않게) → 값이 두 자리면 백·십의 자리 두 칸에 나눠 쓰고 두 칸을 함께 강조. 끝나면 `onDone()`.
- 모두 순수 함수 `splitPlan(a, b)` → `{ ones, tens, sum }` · `carryPlan(a, b)` → `{ onesDigit, carry, tensValue, answer }` · `splitChoices(a, b, step, rng)`·`carryChoices(a, b, step, rng)` → 보기 글 3개(첫째가 정답)를 함께 내보낸다(시험 대상: 늘 서로 다름·1 이상).

## 4. 곱셈 탐험관 (`mul_by_one.html`, key `mul3`)

자리 숫자: a = at·ao(십·일), b = 곱하는 수.

| 관 | 배우는 것 | 문제 종류 (판 순서) | 🪜 |
| :--- | :--- | :--- | :---: |
| 1관 🧱 몇십 × 몇 | 곱셈구구에 0 붙이기 | 모두 pick. 첫 문제 `tens-x-pic`(`tens-x`와 같되 b 2~4) + `groups` 그림 + 풀기 전 안내 「십 모형이 3개씩 2묶음이에요」(답 없음), 해설에서 「3 × 2 = 6이라서 30 × 2 = 60이에요」 · `tens-x`(a = 몇십 10~90, b 2~9, at × b ≤ 9 → 답 두 자리) · `tens-x-big`(at × b ≥ 10 → 답 세 자리, 예 70 × 4) | ✓ |
| 2관 ✂️ 올림 없는 곱셈 | 나눠 곱하기 | `no-carry`(ao × b ≤ 9, at × b ≤ 9, ao ≠ 0, 예 32 × 3) — split · split · pick | ✓ |
| 3관 💯 십의 자리 올림 | 답이 세 자리 | `carry-tens`(ao × b ≤ 9, at × b ≥ 10, ao ≠ 0, 예 42 × 3) — split · split · pick | |
| 4관 🔼 일의 자리 올림 | 올림 표시 | `carry-ones`(ao × b ≥ 10, at × b + 올림 ≤ 9, 예 16 × 4) — carry · carry · pick | ✓ |
| 5관 🔁 올림 두 번 | 일·십의 자리 모두 | `carry-both`(ao × b ≥ 10, at × b + 올림 ≥ 10, 예 47 × 6) — carry · carry · pick | |
| 6관 🛒 생활 속 곱셈 | 문장제 | 모두 pick. `story`: 장면 표 `STORIES` 6가지, 장면마다 문장 틀이 따로(`{ unit, fact(a), question(bWord), count }`): 상자의 사과(개)·봉지의 사탕(개)·바구니의 귤(개)·한 줄 의자(개)·한 묶음 색종이(장)·책꽂이 한 칸 책(권). 수는 `no-carry`·`carry-ones`·`carry-both`·`carry-tens` 중 하나로 뽑음. 곱하는 수는 고유어로(2 두·3 세·4 네·5 다섯·6 여섯·7 일곱·8 여덟·9 아홉) — 예 fact 「사과가 한 상자에 24개씩 있어요」, question 「세 상자에는 모두 몇 개일까요?」, 답 글 `72개`. 해설은 「24 × 3 = 72라서 72개예요」 | |
| 7관 🎯 곱셈 빙고 | 섞어 풀기 | `MathBingo`(title 「🎯 곱셈 빙고」), 9문제: `tens-x`·`no-carry`·`carry-tens`·`carry-ones`·`carry-both` 섞어, 답 9개 서로 다름, `call` = 식(「24 × 3」) | |
| 퀴즈 배틀 | 단원 정리 | 노션 CURRICULUM_DB `학년=3-1 · 단원 "4. 곱셈"` 탐구퀴즈 12제 | |

- **계단 카드**(pick 문제, 2학년 곱셈구구 받침):
  - 1관 「🪜 곱셈구구」: "같은 수를 여러 번 더한 것을 곱셈으로 나타내요." 질문 "3 × 4는?" (12 / 7 / 15).
  - 2관 「🪜 나눠 곱하기」: "일의 자리와 십의 자리를 따로 곱해 더해요." 질문 "12 × 3은?" (36 / 15 / 33).
  - 4관 「🪜 올림」: "일의 자리 곱이 10이거나 10보다 크면 십의 자리로 올려요." 질문 "15 × 2는?" (30 / 20 / 210).
- **오답** (`wrongChoices(p, rng)` 정확히 2개, 정답·서로와 다름, 값 ≥ 1, 대표 + 둘째(문제마다 같은 쪽/반대쪽 반반 — 정답이 늘 가운데·늘 끝이 되지 않게)):

| 종류 | 대표 오답 | 둘째 — 같은 쪽 | 둘째 — 반대쪽 |
| :--- | :--- | :--- | :--- |
| `tens-x`·`tens-x-pic`·`tens-x-big` | `drop-zero` at × b | `table-slip` (at × b − b) × 10 (0 이하면 (at × b + b) × 10) | `extra-zero` 답 × 10 |
| `no-carry` | `ones-only` at×10 + ao×b (십의 자리를 안 곱함) | `table-slip` 답 − 10 | `table-slip` 답 + 10 |
| `carry-tens` | `drop-hundreds` 답 % 100 (백의 자리를 안 씀; 10 미만이면 대신 `ones-only`) | `table-slip` 답 − b (세 자리 오답 — 자릿수만으로 찍지 못하게) | `table-slip` 답 + 100 |
| `carry-ones` | `no-carry` (at×b)×10 + (ao×b)%10 | `table-slip` 답 − b | `write-both` 숫자로 at×b 뒤에 ao×b를 이어 쓴 수(16 × 4 → `424`) |
| `carry-both` | `no-carry` | `table-slip` 답 − 10 | `carry-first` ((at + 올림) × b) × 10 + (ao×b)%10 |
| `story` | `add-instead` a + b (늘 작음) | 계산 종류의 대표 오답(작음) | 정답보다 큰 오답 — `carry-first`(올림 있는 종류) 또는 답 + 10 `table-slip` |

  - 값은 숫자로 계산해 `String`, 문장제는 뒤에 단위(`72개`). 겹치거나 1 미만이면 답 ± 10 → ± 1(이름 `table-slip`).
- **힌트**: `place-slip`(「일의 자리 곱은 일의 자리에」), `drop-zero`(「몇십은 0을 붙여요」), `extra-zero`(「0은 하나만 붙여요」), `table-slip`(「곱셈구구를 다시 봐요」), `ones-only`(「십의 자리도 곱해요」), `drop-hundreds`(「십의 자리 곱을 다 써요」), `no-carry`(「올린 수를 더해요」), `write-both`(「올림은 위에 작게 써요」), `carry-first`(「먼저 곱하고 올림을 더해요」), `add-instead`(「몇씩 몇 묶음은 곱해요」).

## 5. 순수 계산 모듈 `MulOneCore` (`js/mul_by_one-core.js`, DOM 없음, 시험 대상)

- `randInt`, `digits(n)`, `josaNum(n, pair)`(3-1 덧셈과 뺄셈과 같은 규칙), `nativeCount(n)`(2~9 → 두~아홉), `exprText(p)`(`24 × 3`), `speakText(p)`(계산은 식만 읽음 — 화면 질문 「= ?」는 읽지 않음; 문장제는 `fact + '. ' + question`, 마침표·물음표는 그대로 두고 이모지·`×`만 바꿈), `STORIES`.
- `makeProblem(kind, rng)` → `{ kind, a, b, answer, answerText }`(story는 `{ …, story, calcKind, fact, question }`, answerText `72개`). §4 자리 제약, `MAX_TRIES` 뒤엔 종류별 고정 예시(tens-x 30 × 2, tens-x-big 70 × 4, no-carry 32 × 3, carry-tens 42 × 3, carry-ones 16 × 4, carry-both 47 × 6).
- `wrongChoices(p, rng)`, `HINTS`, `hintFor(mistake)`(없으면 「다시 계산해 봐요」), `LAB_KINDS`, `makeRound(lab, rng)`(mode 포함, 한 판 식 겹침 없음), `makeBingo(rng)`(답 9개 다름).

## 6. 파일 계획

| 파일 | 내용 | 예상 줄 | 초안 |
| :--- | :--- | ---: | :--- |
| `kids/subjects/math/js/mul_by_one-core.js` | `MulOneCore` | ~380 | 하이드로젠 medium |
| `kids/subjects/math/js/mul_by_one-draw.js` | `MulOneDraw` groups·split·carry + 순수 plan | ~260 | 네온 medium |
| `kids/subjects/math/js/mul_by_one-labs.js` | 관 1~7 + mount | ~400 | 네온 medium |
| `kids/css/math_mul_by_one.css` | 테마·묶음·올림 표시 | ~120 | 네온 medium |
| `kids/subjects/math/mul_by_one.html` | 감싸개(`add_sub_three.html` 모양, `base_ten-draw.js`·`math_bingo.js`) | ~76 | 하이드로젠 medium |
| `scripts/data/curriculum/math_3-1_4.json` | 퀴즈 12제 | - | 하이드로젠 medium |
| `tests/math-mul-by-one.test.mjs` | 계산 seed 300·plan·화면 파일·퀴즈 | ~220 | Claude |
| `math.html` | 3학년 칸·자연수와 사칙연산 칸 카드(≤ 598줄) | | Claude |

- 작업 등급 L1(화면), 퀴즈 L0. 공용 부품은 고치지 않는다.

## 7. 검증

- seed 300 × 종류: 자리 제약(올림 위치를 다시 계산해 대조)·답 = a × b·a·b 범위·오답 2개 다름·값 ≥ 1·대표 오답 이름과 값·찍기 틈 통계(정답이 가장 작은/가운데/가장 큰 보기 비율 각 90% 미만, 세 자리 정답 종류에서 세 자리 보기가 정답뿐인 비율 < 60%, `splitChoices`·`carryChoices` 단계별로도 같은 통계)·질문 25자·읽는 글에 `× = □`·이모지 없음·한 판 겹침 없음·빙고 답 9개 다름·`splitPlan`·`carryPlan` 표본(42 × 3 → 6·120·126, 16 × 4 → 4·2·6·64, 47 × 6 → 2·4·28·282).
- 360px에서 7개 관 자동 완주(오답 먼저 포함)·가로 넘침 없음·세 자리 답 세로셈·수 모형 묶음(`tens-x-pic` 최대 90 × 4) 사진.
- 퀴즈: 검산, 해설 끝 `예요/이에요`, 숫자+「번」 없음(횟수는 「회」), 정답과 값이 같은 다른 꼴 없음, 정답 번호 4/4/4.

## 8. 범위 밖

- 세 자리 × 한 자리·두 자리 × 두 자리(3-2), 곱셈 어림, 수 모형을 눌러 묶기, 단원 동화, 「오늘의 길」 연결.

## 9. 설계 검토 기록 (2026-11-30)

네온(medium) 12건, 모두 반영.
- 찍기 틈: 문장제 정답이 늘 가장 큼 → 큰 오답 섞기, 한 줄 세로셈 ②단계 정답이 늘 가운데 → 둘째 오답 반반, 나눠 곱하기 ③단계 ± 10 대칭 → `place-slip` + 반반, 3관 세 자리 정답만 세 자리 → 세 자리 오답(답 − b), 검증에 「가장 큰 보기 비율」·단계별 통계 추가.
- 값 오류: ①단계 보기 서로 겹침 → 중복 검사, `drop-hundreds` 한 자리·`ones-only`와 충돌 → 대체 규칙, `tens-x` table-slip 0 → 반대쪽 값, `carry-ones` 답 − 1 → 답 − b.
- 화면: 1관 그림 안내가 답을 미리 보여 줌 → 풀기 전엔 묶음 안내만, 그림 문제는 b 2~4, 나눠 곱하기는 보통 칸 + 줄 꼬리표, 5관 질문 「십의 자리 곱에 올림을 더하면?」·두 칸 강조.
- 말·소리: 「× b는」 조사 `josaNum`, 계단 카드 「10이거나 10보다 크면」, 문장제 곱하는 수를 고유어로(세 상자), 장면마다 문장 틀(팀·주 뺌).
