# ➕ 3-1 덧셈과 뺄셈 탐험관 설계 명세 (math_3-1_addsub_spec.md)

> 상태: **구현 끝 (2026-11-30)** · 네온(medium) 설계 검토 11건 반영(§9). 초안 하이드로젠·네온 medium, 검산·시험·360px 화면 확인 Claude(6개 관 자동 완주·오답 힌트·빙고 완성·네 자리 세로셈 5칸 300px 안·가로 넘침·콘솔 오류 없음). 퀴즈 12제 노션 CURRICULUM_DB 등록 끝(2026-11-30, 사용자 승인). 남은 것: 실제 폰 확인.
> 앞선 작업: 2-1 [`add_sub_two.html`](../kids/subjects/math/add_sub_two.html)(두 자리 덧셈·뺄셈, 같은 틀 — 이번 화면은 이 화면을 세 자리로 올린 것) · 아래 계단: 2-1 세 자리 수 `number_three.html` · 공용 틀: [`CORE_CATALOG.md`](../kids/core/CORE_CATALOG.md) 「수학 단원 탐험관 공용 틀」

## 1. 왜 만드나

- 사용자 요청(2026-11-26): 「2학년 2학기부터 아래서부터 남은 것들」. 2-2는 다 채움(규칙 찾기 f15019a0). 3-1은 리팩토링 묶음 F(2026-11-28)에서 2·3·5·6단원(평면도형·나눗셈·길이와 시간·분수와 소수)이 공용 틀로 옮겨져, 빈 단원은 **1. 덧셈과 뺄셈**(이번)과 4. 곱셈(다음)뿐이다.
- 리팩토링·점검 뒤 규격(2026-11-27~29)을 따른다: 대문 카드 「3학년: 단원 이름」 + 설명 한 줄(`a · b · c`), `?v=`는 손으로 쓰지 않고 `stamp_versions.mjs`, 요정 스크립트는 `config.js` `FAIRY_CORE_CHAIN` 순서(감싸개는 다른 탐험관과 같은 머리·꼬리), 기계음·공용 음성 함수 덮어쓰기 금지(`tests/society-tts.test.mjs`), 해설 끝 「예요」는 `josa(…, 'ieyo')`, 퀴즈 해설에 숫자+「번」 금지, 보기에 정답과 값이 같은 다른 꼴 금지, 등록은 미리보기를 본 뒤 따로 `--apply`, 푸시 뒤 개발 타임라인 기록.

```
2-1  number_three.html    세 자리 수
2-1  add_sub_two.html     두 자리 덧셈·뺄셈
  ⬆
3-1  add_sub_three.html   세 자리 덧셈·뺄셈 · 어림 · □ 구하기     ← 이번
  ⬆
4-1  multiply_divide.html 세 자리 × 두 자리 (세로셈 다음 계단)
```

## 2. 교과 범위

- 3-1 「1. 덧셈과 뺄셈」: (세 자리 수) + (세 자리 수) 받아올림 없음·한 번·여러 번(천의 자리까지) → (세 자리 수) − (세 자리 수) 받아내림 없음·한 번·두 번(가운데 0, 몇백에서 빼기) → 계산 결과 어림(약 몇백).
- **말은 하나로만**: 「받아올림」·「받아내림」, 자리는 「일의 자리」·「십의 자리」·「백의 자리」·「천의 자리」, 어림은 「약 700」·「약 몇백」, □는 화면에 `□`, 읽을 때 「네모」. 「빌려 와요」는 받아내림 설명에서만.
- 수의 크기: 두 수 모두 세 자리(100~999). 덧셈 답 ≤ 1998, 뺄셈 답 ≥ 10(3관은 ≥ 100).
- **소리**: `speakText` = 화면 식을 그대로 읽되 `+` → 「더하기」, `−`(U+2212) → 「빼기」, `=` → 앞 수에 맞는 「은/는」(`josaNum`), `□` → 「네모」. 이모지는 읽는 글에서 지운다(변이 선택자 `U+FE0F`까지).
- **숫자 뒤 조사 `josaNum(n, 'eunneun'|'iga'|'eul')`**: 숫자를 읽는 소리의 끝 받침으로 고른다. 끝 자리가 0이 아니면 그 숫자(1 일·3 삼·6 육·7 칠·8 팔 → 받침 있음, 2 이·4 사·5 오·9 구 → 없음), 끝 자리가 0이면 십·백·천(모두 받침 있음). 예: 411은 · 245는 · 246은 · 700은. 5관 질문 「298 + 411은 약 몇백?」의 조사도 이 함수로.

## 3. 공통 설계 (2-1 덧셈과 뺄셈 탐험관과 같음)

- 틀 `MathExplorer.mount`(`rememberTab`, `wishBox`), `MathDrill.ask/rounds/algo/why/expr/track`, `MathBingo`, `MathExplorerQuiz`. 보기 순서는 공용 틀이 섞는다(`QuizChoices`). 학습일지 `g:add3-<종류>`. key `add3`, 테마 `mx-theme-add3`(파랑·주황). 3학년 화면이라 학년 몸 클래스는 없다(묶음 F 3학년 화면들과 같음).
- 질문 자동 읽기·오답 힌트 자동 읽기(20자 안팎)·`question` 25자 이내·버튼 56px·보기 세로 1열·지난번 관 기억·`[다음 관 ▶]`·6문제마다 🍬1.
- 그림은 **기존 공용 부품만** 쓴다(새 그리기 파일 없음): `BaseTenDraw.picture(n)`(수 모형, 0~9999) · `ColumnDraw.column(ui, { a, b, op, big: true, onWrong, onDone })`(세로셈 칸판 — 정수면 자리마다 「이 자리 숫자는?」 3지선다, 받아올림 1·받아내림 표시를 윗칸에 적음, 결과가 네 자리면 천의 자리 칸까지). 공용 부품은 고치지 않는다.
- 계단 이동 칩: `⬇ 2학년 덧셈과 뺄셈`(add_sub_two.html) · `⬇ 2학년 세 자리 수`(number_three.html).

### 3-1. 한 판의 모양 (1~4관)

한 판 = 3문제. `makeRound(lab)`이 문제마다 `mode`를 붙인다.
- 첫째·둘째 문제 `mode: 'column'`: 식(`MathDrill.expr`) → 세로셈 칸판(바로 아래라 자리 보기 버튼이 한 화면에 들어옴) → (1관·3관만) 칸판 **아래** 접힌 상자 `<details class="add3-pics"><summary>🧱 수 모형으로 보기</summary>…</details>`: 1관은 `picture(a)`·`+`·`picture(b)`, 3관은 `picture(a)` 하나와 안내 「a에서 b만큼 덜어 내요」(뺄셈에서 두 모형을 나란히 두면 합치는 그림으로 보이므로). 칸판을 다 채우면 `ui.guide('식 = 답')`, 칭찬, 다음 문제. 자리마다 틀린 숫자는 `MathDrill.track(KEY, kind).wrong(…)`으로 학습일지에(2-1 `renderColumnProblem`과 같은 흐름).
- 셋째 문제 `mode: 'pick'`: 식 + 「식 = ?」 3지선다(`MathDrill.ask`, 읽기 = `speakText(p)`, 오답 = `wrongChoices(p)` 2개, 오답 힌트 자동 읽기, 🪜 계단 카드). 세로셈 없이 머릿속으로 골라 본다.
- 세로셈 칸판은 `big: true`(칸 52px). 네 자리 답이면 기호 칸 + 4칸 = 5칸 × 52 = 260px로 300px 안. 화면 확인에서 넘치면 `math_add_sub_three.css`에서 테마 안 칸 폭만 줄인다(공용 부품은 고치지 않음).

## 4. 덧셈과 뺄셈 탐험관 (`add_sub_three.html`, key `add3`)

자리 숫자: a = ah·at·ao(백·십·일), b = bh·bt·bo.

| 관 | 배우는 것 | 문제 종류 (판 순서: column, column, pick) | 🪜 |
| :--- | :--- | :--- | :---: |
| 1관 ➕ 받아올림 한 번 | 세 자리 + 세 자리 | `add-none`(ao+bo ≤ 9, at+bt ≤ 9, ah+bh ≤ 9) · 둘째는 반반 `add-one-o`(ao+bo ≥ 10, at+bt+1 ≤ 9, ah+bh ≤ 9) 또는 `add-one-h`(ao+bo ≤ 9, at+bt ≤ 9, ah+bh ≥ 10 → 답 ≥ 1000, 예 623 + 514) · `add-one-t`(ao+bo ≤ 9, at+bt ≥ 10, ah+bh+1 ≤ 9) | ✓ |
| 2관 🧮 받아올림 여러 번 | 천의 자리까지 | `add-two`(ao+bo ≥ 10, at+bt+1 ≥ 10, ah+bh+1 ≤ 9 → 답 < 1000) · `add-two-th`(ao+bo ≤ 9, at+bt ≥ 10, ah+bh+1 ≥ 10 → 답 ≥ 1000) · `add-three`(셋 다 받아올림, 답 ≥ 1000) | ✓ |
| 3관 ➖ 받아내림 한 번 | 세 자리 − 세 자리 | `sub-none`(ao ≥ bo, at ≥ bt, ah > bh) · `sub-one-t`(ao < bo, at−1 ≥ bt, ah > bh) · `sub-one-h`(ao ≥ bo, at < bt, ah−1 > bh) — 셋 다 답 ≥ 100 | ✓ |
| 4관 🧱 받아내림 두 번 | 가운데 0, 몇백에서 | `sub-two`(ao < bo, at−1 < bt, ah−1 ≥ bh) · `sub-zero`(at = 0, ao ≠ 0, ao < bo, ah−1 ≥ bh, 예 503 − 278) · `sub-hundred`(a = 몇백 200~900, bo ≠ 0, ah−1 ≥ bh, 예 600 − 254) — 셋 다 답 ≥ 10을 따로 검사(답이 두 자리여도 됨, 200 − 1xx 가능) | ✓ |
| 5관 🔎 어림과 □ | 약 몇백, 거꾸로 구하기 | 모두 `pick`. `est-add`: 두 수가 모두 몇백에 가까움(어림한 몇백 ra·rb = 200~800, 수 = 몇백 ± 1~15, 정확히 몇백은 안 됨), 어림한 합 ≤ 900 + 질문 「298 + 411은 약 몇백?」(조사 `josaNum`) (`약 700` / 백의 자리 숫자만 더한 `cut-down`(298 → 200처럼 버림, 정답과 같으면 이 오답 대신 `round-slip` 반대 방향) / `round-slip` 정답 ± 100 반반, 정답이 900이면 − 100) · `est-sub`: 같은 수 조건, 어림한 차 ≥ 200 + 질문 「612 − 289는 약 몇백?」 (`약 300` / 백의 자리 숫자끼리만 뺀 `cut-down` / `round-slip` 정답 ± 100 반반) — 오답 둘이 서로 같으면 `round-slip`을 반대 방향으로 · `box-find`: `□ + b = c`(□ = c − b ≥ 100, c + b ≤ 999라 오답 c + b `wrong-op`도 세 자리) 또는 `□ − b = c`(□ = c + b ≤ 999, c − b ≥ 100이라 오답 c − b `wrong-op`도 세 자리) 반반, b·c 세 자리 + 질문 「□는 얼마일까요?」 (정답 / `wrong-op` / 정답 ± 100 반반 `off-by-hundred`) | |
| 6관 🎯 세 자리 빙고 | 섞어 풀기 | `MathBingo`. 9문제: 덧셈(`add-one-o`·`add-one-t`·`add-two`)과 뺄셈(`sub-one-t`·`sub-one-h`·`sub-two`·`sub-zero`·`sub-hundred`)에서 섞어 뽑기, 답 9개 모두 세 자리(100~999)·서로 다름. `call` = 식(「356 + 278」), `speak` = `speakText` | |
| 퀴즈 배틀 | 단원 정리 | 노션 CURRICULUM_DB `학년=3-1 · 단원 "1. 덧셈과 뺄셈"` 탐구퀴즈 12제 | |

- `answerText`: 계산은 숫자 글(`1023`), 어림은 `약 700`(띄어쓰기 한 칸), □는 숫자 글.
- **🪜 계단 카드** (`pick` 문제의 계단 버튼, 2학년 받침):
  - 1관 「🪜 두 자리 받아올림」: "일의 자리끼리 더해 10이 넘으면 십의 자리로 1을 올려요." 질문 "38 + 45는?" (83 / 73 / 713).
  - 2관 「🪜 받아올림 한 번」: "올린 1을 윗자리에 꼭 더해요." 질문 "256 + 137은?" (393 / 383 / 3813).
  - 3관 「🪜 두 자리 받아내림」: "일의 자리가 모자라면 십의 자리에서 10을 빌려 와요." 질문 "52 − 17은?" (35 / 45 / 34).
  - 4관 「🪜 받아내림 한 번」: "빌려 준 자리는 1 작아진 수로 빼요." 질문 "463 − 128은?" (335 / 345 / 325).
- **오답** (`wrongChoices(p, rng)` 정확히 2개, 정답·서로와 글자가 다름, 값 ≥ 1). 대표 오답 하나 + 둘째 오답 하나. **둘째 오답은 문제마다 반반으로 「대표와 같은 쪽」·「반대쪽」 후보에서 고른다** — 정답이 늘 가장 작거나·늘 가운데·늘 유일한 네 자리가 되지 않게(보기 크기·자릿수만 보고 찍는 틈을 막음).

| 종류 | 대표 오답 | 둘째 — 같은 쪽 | 둘째 — 반대쪽 |
| :--- | :--- | :--- | :--- |
| `add-none` | `over-carry` 정답 + 10 | `over-carry` 정답 + 100 | `off-by-ten` 정답 − 10 |
| `add-one-o` | `no-carry` 정답 − 10 | `off-by-one` 정답 − 1 | `write-sum` 자리마다 합을 이어 쓴 수(256 + 137 → `3813`) |
| `add-one-t` | `no-carry` 정답 − 100 | `off-by-ten` 정답 − 10 | `write-sum`(352 + 461 → `7113`) |
| `add-one-h` | `no-thousand` 정답 − 1000 (세 자리) | `off-by-ten` 정답 − 10 (네 자리) | `off-by-ten` 정답 + 10 (네 자리) |
| `add-two` | `no-carry` 정답 − 110 | `lost-carry` 정답 − 10 | `off-by-ten` 정답 + 10 |
| `add-two-th` | `lost-carry` 정답 − 100 (네 자리) | `no-thousand` 정답 − 1000 | `off-by-ten` 정답 + 10 |
| `add-three` | `lost-carry` 정답 − 10 (네 자리) | `no-thousand` 정답 − 1000 | `off-by-ten` 정답 + 100 |
| `sub-none` | `over-borrow` 정답 − 10 | `over-borrow` 정답 − 100 | `off-by-ten` 정답 + 10 |
| `sub-one-t` | `no-borrow-mark` 정답 + 10 | `reverse-subtract` 자리마다 \|위 − 아래\| | `extra-borrow` 정답 − 100 (1 미만이면 − 10) |
| `sub-one-h` | `no-borrow-mark` 정답 + 100 | `reverse-subtract` | `extra-borrow` 정답 − 10 |
| `sub-two` | `no-borrow-mark` 정답 + 110 | `reverse-subtract` | `extra-borrow` 정답 − 10 |
| `sub-zero`·`sub-hundred` | `zero-passthrough` 정답 + 100 (0인 십의 자리를 9로 만들지 않고 백의 자리를 줄이지 않음) | `reverse-subtract` | `extra-borrow` 정답 − 10 (1 미만이면 + 10 `off-by-ten`) |

  - `est-*`·`box-find`는 5관 칸 그대로(`cut-down`·`round-slip`, `wrong-op`·`off-by-hundred`).
  - 값은 숫자로 계산해 `String(값)`(앞자리 0 없음). 후보가 정답·대표와 같거나 1 미만이면 정답 ± 10 → ± 1 순으로 채운다(방향은 그 문제의 같은 쪽/반대쪽 선택을 따름, 이름 `off-by-ten`·`off-by-one`).
- **힌트** (20자 안팎, 3-1 교과서 말): `over-carry`(「10이 안 되면 올리지 않아요」), `no-carry`·`lost-carry`(「받아올림한 1을 윗자리에 더해요」), `write-sum`(「한 자리에는 숫자 하나만 써요」), `no-thousand`(「백이 10개면 천이 돼요」), `over-borrow`·`extra-borrow`(「받아내림은 모자랄 때만 해요」), `reverse-subtract`(「위 수에서 아래 수를 빼요」), `no-borrow-mark`(「받아내림한 자리는 1 작아져요」), `zero-passthrough`(「0이면 백의 자리에서 받아내림해요」), `cut-down`(「어느 몇백에 가까운지 봐요」), `round-slip`(「가까운 몇백끼리 계산해요」), `wrong-op`(「□는 반대 셈으로 구해요」), `off-by-ten`·`off-by-hundred`·`off-by-one`(「다시 계산해 봐요」).

## 5. 순수 계산 모듈 `ThreeDigitCore` (`js/add_sub_three-core.js`, DOM 없음, 시험 대상)

- `randInt(lo, hi, rng)`, `digits(n)` → `{ th, h, t, o }`, `MINUS`·`BOX`.
- `makeProblem(kind, rng)` → `{ kind, op, a, b, answer, answerText }`(계산 종류) · `est-*` → `{ kind, op, a, b, ra, rb, answer(어림 값), exact, answerText: '약 700' }` · `box-find` → `{ kind, form: 'plus'|'minus', b, c, answer, answerText }`. §4 자리 제약을 모두 지킨다(조건에 맞을 때까지 뽑되 `MAX_TRIES` 뒤에는 종류별 고정 예시로).
- `exprText(p)`: `356 + 278` · `503 − 278` · `298 + 411` · `□ + 245 = 612` · `□ − 128 = 455` (띄어쓰기 고정, 빼기는 U+2212).
- `josaNum(n, pair)`(§2), `speakText(p)`(§2), `estQuestion(p)`(「298 + 411은 약 몇백?」), `wrongChoices(p, rng)`(§4 오답 표, rng 없으면 결정적 기본 난수), `hintFor(mistake)`(§4 힌트, 없으면 「다시 계산해 봐요」).
- `LAB_KINDS`(1~5관 §4 순서, 1관 둘째는 `add-one-o`·`add-one-h` 반반), `makeRound(lab, rng)` → 3문제, 1~4관은 `mode` = `column, column, pick`, 5관은 모두 `pick`, 한 판 안 식 겹침 없음. `makeBingo(rng)` → 9문제 `{ kind, call, speak, answer, answerText }`(답 9개 다름, 100~999).

## 6. 파일 계획

| 파일 | 내용 | 예상 줄 | 초안 |
| :--- | :--- | ---: | :--- |
| `kids/subjects/math/js/add_sub_three-core.js` | `ThreeDigitCore` 순수 계산 | ~420 | 하이드로젠 medium |
| `kids/subjects/math/js/add_sub_three-labs.js` | 관 1~6 + `mount` (2-1 `add_sub_two-labs.js`와 같은 모양) | ~380 | 네온 medium |
| `kids/css/math_add_sub_three.css` | 테마 `mx-theme-add3`·수 모형 두 개 나란히(좁으면 위아래) | ~80 | 네온 medium (labs와 함께) |
| `kids/subjects/math/add_sub_three.html` | 감싸개(`add_sub_two.html` 모양: `base_ten-draw.js`·`math_column-draw.js`·`math_bingo.js`) | ~76 | 하이드로젠 medium |
| `scripts/data/curriculum/math_3-1_1.json` | 퀴즈 12제 | - | 하이드로젠 medium |
| `tests/math-add-sub-three.test.mjs` | 계산 seed 300·화면 파일·퀴즈 자료 | ~200 | Claude |
| `math.html` | 3학년 칸 맨 앞 카드 + 「자연수와 사칙연산」 칸 카드(598줄 상한 — 넘으면 기존 카드 한 줄 압축) | ≤ 598 | Claude |
| `docs/math_spec.md`, `CORE_CATALOG.md` | 절 추가 | | Claude |

- 작업 등급 L1(화면), 퀴즈 자료 L0. 공용 부품(`BaseTenDraw`·`ColumnDraw`·`MathDrill`)은 고치지 않는다. 노션 학년 `3-1` 선택지는 있다(묶음 F1).

## 7. 검증

- 계산 모듈 seed 300개 × 종류: 종류별 자리 제약(받아올림·받아내림 횟수를 자리마다 다시 세어 대조) · 답 = a ± b · 두 수 세 자리 · 3관 답 ≥ 100 · 4관 답 ≥ 10 · `sub-zero` 십의 자리 0 · `sub-hundred` a % 100 = 0, a = 200도 나옴 · 어림: ra·rb 200~800, 두 수와 몇백의 차 1~15, 정답 = 어림한 두 수의 합·차, 합 ≤ 900·차 ≥ 200, 오답에 `약 0`·`약 1000` 없음 · `box-find` 검산·`wrong-op` 세 자리 · 질문 25자 이하 · 오답 2개가 정답·서로와 다름, 값 ≥ 1, 대표 오답 이름이 표대로 · **찍기 틈 통계**: 종류마다 300문제에서 정답이 가장 작은 보기인 비율·가운데인 비율이 모두 90% 미만, 네 자리 정답 종류에서 네 자리 보기가 정답 하나뿐인 비율 < 60% · 읽는 글에 `+ − = □` 없음·`josaNum` 표본(411은·245는·246은·700은·1000은) · 한 판 식 겹침 없음 · 빙고 답 9개 다름·세 자리.
- 쓰기 차단 서버 360·375px에서 6개 관 자동 완주(오답 먼저 포함) 오류 0건·가로 넘침 없음, 네 자리 답 세로셈·수 모형 두 개·빙고판 사진.
- 퀴즈 자료: 정답 검산, 해설 끝 `예요`, 해설에 숫자+「번」 없음, 보기에 정답과 값이 같은 다른 꼴 없음, 정답 번호 고르게.

## 8. 범위 밖

- 수 모형을 직접 눌러 더하기·빼기(세 자리는 누르는 횟수가 10번을 넘음 — 2-1 화면에 있음), 네 자리 수 계산(4학년), 세 수의 계산, 단원 동화, 「오늘의 길」 연결.

## 9. 설계 검토 기록 (2026-11-30)

네온(medium) 11건, 모두 반영.
- 생성 모순: 4관 `ah−1 > bh` → `ah−1 ≥ bh` + 답 ≥ 10 따로 검사(200 − 1xx, 두 자리 답 가능).
- 찍기 틈: 네 자리 정답 종류에 네 자리 오답(`lost-carry`·± 10) 섞기, 받아내림 종류에 정답보다 작은 오답(`extra-borrow`), 둘째 오답을 문제마다 같은 쪽·반대쪽 반반(§4 오답 표), `add-none`·`sub-none` 둘째 오답을 대칭 ± 10에서 벗어나게.
- 값 오류: `write-sum`은 받아올림 한 번(1관)만(다섯 자리 방지), 값은 숫자로 계산해 앞자리 0 없음, `box-find` 오답이 세 자리가 되게 c ± b 범위 제한, 어림 ra·rb 200~800·합 ≤ 900·차 ≥ 200(`약 0`·`약 1000` 없음).
- 범위: 백의 자리만 받아올림해 천이 되는 `add-one-h` 넣음(1관 둘째 반반), 빙고에 `sub-zero`·`sub-hundred`.
- 화면: 수 모형은 세로셈 아래 접힌 상자(자리 보기 버튼이 한 화면에), 뺄셈은 빼지는 수 모형 하나만.
- 소리·말: `=`와 5관 질문 조사를 숫자 읽는 소리로(`josaNum`), 힌트를 「받아내림」 말로, 어림 힌트는 「어느 몇백에 가까운지」.
