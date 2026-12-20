# 🧺 1-1 덧셈과 뺄셈 탐험관 설계 명세 (math_1-1_addsub_spec.md)

> 상태: **구현 끝 (2026-12-13)** · 사용자 승인: 「계획대로 진행해줘」(만들기·검증·로컬 커밋까지). 퀴즈 12제 노션 CURRICULUM_DB 등록·재대조 끝(사용자 승인, 「그대로 12·중복 0」). 배포된 화면에서 퀴즈 배틀 문제가 나오는 것을 사용자가 확인, 쓰기 차단 서버 360px에서 12문제를 오답부터 골라 완주(2026-12-13). 남은 것: 교과서 차시 순서 대조(§2). 초안 하이드로젠 medium(계산·CSS)·네온 medium(화면), 검산·시험·360px 화면 확인 Claude(1~6관을 오답 먼저 골라 네 판씩, 빙고 한 판 완성, 가로 넘침·콘솔 오류 없음). Claude 고친 곳: 「2개가 먹어요」, 덜어 내는 이야기 그림이 늘어난 것처럼 보임, 순서만 바꾼 덧셈식이 오답으로 나옴, 빙고 부르기에 답이 들림(「8 − 4」), 조작 단추 이름 어긋남, 다 쓴 단추를 흐리게, 전체 수를 고르면 그에 맞는 힌트.
> 앞선 작업: [`math_1-1_number9_spec.md`](math_1-1_number9_spec.md)의 공통 설계(§3)를 그대로 따른다.

## 1. 왜 만드나

1-1 다섯 단원 중 3단원만 화면이 없었다. 코드로 확인한 것(2026-12-13): `addition_concept.html`·`subtraction_concept.html`은 10의 짝꿍, 합 11 이상 덧셈, 십몇에서 빼기가 중심이고, 9 이하 모으기·가르기와 0이 있는 계산을 배우는 곳은 없다. 합 9 이하 덧셈은 「그림 문장제」·「개념 퀴즈」에 무작위로 섞이기만 하고, 한 자리 수 뺄셈은 「세 수 기차」(세 수)와 세로셈의 무작위 「1자리 − 1자리」뿐이다.

```
1-1  number9.html        세기 · 0 · 크기 비교
  ⬆
1-1  add_sub_nine.html   모으기·가르기 · 덧셈 · 뺄셈 · 0   ← 이번
  ⬆
1-2  addition_concept.html · subtraction_concept.html   10 만들기
```

## 2. 교과 범위

- 2022 개정 성취기준(2026-12-13 검색 결과로 확인, 고시 원문 파일은 열지 않음): `[2수01-04]` 수의 분해와 합성, `[2수01-05]` 실생활 상황과 연결한 덧셈·뺄셈의 의미, `[2수01-06]` 덧셈·뺄셈 계산.
- 교과서 차시 차례는 구하지 못했다(관 차례는 초안). 교과서 사진이 생기면 대조한다.
- **수·합·차·보기·오답에 나오는 수는 모두 0~9.** 10과 받아올림·받아내림은 없다. `+`·`−`(U+2212)·`=`는 이 단원에서 처음 쓴다. 0은 5관에서만 나온다(1~4·6관의 두 수와 답은 1 이상, 오답에는 0이 나와도 된다).
- 말: 「모으면」·「가르면」·「더하기」·「빼기」·「몇 개 더 많아요」.

## 3. 공통 설계

- 틀 `MathExplorer.mount`·`MathDrill`·`MathBingo` 그대로. key `as9`, 테마 `mx-theme-as9`(귤 주황·하늘), 몸 클래스 `mx-grade1`, 학습일지 `g:as9-<종류>`, `rememberTab`·`wishBox` 켬, 6문제마다 🍬1(하루 3). 계단 칩 ⬇ `number9.html` · ⬆ `addition_concept.html`.
- 질문·힌트 자동 읽기, 힌트 20자 안, 버튼 56px, 조작은 문제마다 누르기 10번 안(대부분 4번 안), 한 화면 장난감 하나.
- **읽는 글**: `speakText`가 `+`→「더하기」, `−`→「빼기」, `= □`→「은/는 얼마예요」, 남은 `=`도 앞 수 받침에 맞춰 「은/는」(「3 + 2 = 5」 → 「3 더하기 2는 5」), `n개`·`n마리`·`n대`·`n명`→세는 말. 기호와 □를 그대로 읽지 않는다.
- 조작이 있는 문제(★)는 조작이 끝난 뒤에 질문과 보기가 나온다.
- 세는 그림은 5개씩 한 줄. 예외: `sub-compare`는 한 칸 36px로 7칸을 한 줄에 놓아 짝이 꺾이지 않게 한다(`number9` 6관과 같음).
- 식·긴 글 보기(`add-eq`·`sub-eq`·`zero-pick`·`story-eq`)는 세로로 놓는다.

## 4. 탐험관 (`add_sub_nine.html`)

| 관 | 배우는 것 | 문제 종류 (판 순서) |
| :--- | :--- | :--- |
| 1관 🧺 모으기 | 두 수를 모아 한 수로 | ★`gather-basket`: 접시 두 개(a·b)를 `[🧺 바구니에 모으기]` 한 번 → 「3과 2를 모으면?」 · `gather-tree`: 모으기 그림(위에 a·b, 아래 □)과 점 → 「두 수를 모으면?」 · `gather-pair`: 「모아서 7이 되는 두 수는?」 보기 「3과 4」 |
| 2관 👛 가르기 | 한 수를 두 수로 | ★`split-pocket`: 구슬 n개, `[👈 왼쪽 주머니에 담기]` a번 → 나머지가 오른쪽 주머니로 → 「5는 2와 몇으로 가를까요?」 · `split-tree`: 가르기 그림(위 n, 아래 a·□)과 점(a개만 색) → 「빈 곳에 들어갈 수는?」 · `split-pair`: 「6을 바르게 가른 것은?」 보기 「2와 4」 |
| 3관 ➕ 덧셈 | 늘어나기·합치기 | ★`add-join`: 「새 3마리가 있어요. 2마리가 더 날아와요」 `[하나 더 부르기]` b번 → 「모두 몇 마리예요?」 · `add-eq`: 두 무리 그림 → 「그림에 맞는 덧셈식은?」 보기(세로) 「3 + 2 = 5」 · `add-calc`: 「4 + 3 = □」와 점 |
| 4관 ➖ 뺄셈 | 덜어 내기·비교하기 | ★`sub-take`: 「풍선 6개가 있어요. 2개가 터져요」 `[하나 터뜨리기]` b번 → 「남은 것은 몇 개예요?」 · `sub-eq`: n개 중 b개에 × 표 → 「그림에 맞는 뺄셈식은?」 · `sub-compare`: 두 과일을 두 줄로 짝 지음 → 「사과는 귤보다 몇 개 더 많아요?」 |
| 5관 🍽️ 0이 있는 계산 | 0을 더하고 빼기 | `zero-add`: 접시 둘 중 하나가 빔 「3 + 0 = □」/「0 + 3 = □」 반반 · `zero-sub`: 「4 − 0 = □」/「4 − 4 = □」 반반, 그림에 × 표 · `zero-pick`: 「답이 0인 식은?」 보기 「4 − 4」「4 − 0」「0 + 4」 |
| 6관 🔍 더할까 뺄까 | 이야기에서 식 찾기 | `story-op`: 이야기 → 「더할까요, 뺄까요?」 보기 2개 `더하기`·`빼기`(차례 고정) · `story-eq`: 이야기 → 「알맞은 식은?」 보기 「5 − 2」 · ★`story-solve`: 이야기 → 먼저 더하기/빼기 고르기 → 식 「5 − 2 = □」이 나오고 답 고르기 |
| 7관 🎯 셈 빙고 | 섞어 풀기 | `MathBingo`. 답 1~9 하나씩. 부르기 4종 `call-add`(「3 + 4」)·`call-sub`(「9 − 2」)·`call-gather`(「3과 4를 모으면?」)·`call-split`(「9는 2와 몇?」) |
| 퀴즈 배틀 | 단원 정리 | 노션 CURRICULUM_DB `학년=1-1 · 단원 "3. 덧셈과 뺄셈"` 탐구퀴즈 12제 |

## 5. 순수 계산 모듈 `AddSubNineCore` (`js/add_sub_nine-core.js`, DOM 없음)

`number9-core.js`를 먼저 싣고 `NineCore.josa`·`countWord`·`FRUITS`·`speakText`를 불러 쓴다(다시 만들지 않음).

- `LAB_KINDS = {1:['gather-basket','gather-tree','gather-pair'], 2:['split-pocket','split-tree','split-pair'], 3:['add-join','add-eq','add-calc'], 4:['sub-take','sub-eq','sub-compare'], 5:['zero-add','zero-sub','zero-pick'], 6:['story-op','story-eq','story-solve']}`
- `speakText(text)`: §3. 예 `3 + 2 = □` → 「3 더하기 2는 얼마예요?」, `4 + 3 = □` → 「4 더하기 3은 얼마예요?」, `새 3마리` → 「새 세 마리」, `5 − 2` → 「5 빼기 2」.
- `makeProblem(kind, rng)` → 공통 `{ kind, question, speak, answerText, explain, order? }` +
  - `gather-basket`·`gather-tree` `{ a, b, n, fruit }`(a·b 1~7, n 3~9) · `gather-pair` `{ n, a, b }`(n 4~9, answerText 「3과 4」는 `josa(a,'gwa')+' '+b`)
  - `split-pocket` `{ n, a, b, intro }`(n 3~9, a 1~min(4, n−1) = 누르는 수, b = n−a, intro 「구슬 5개 중 2개를 왼쪽 주머니에 담아요」) · `split-tree` `{ n, a, b }` · `split-pair` `{ n, a, b }`(n 4~9)
  - `add-join` `{ scene, a, b, n, intro }`(b 1~4, a ≥ 1, n 3~9) · `add-eq` `{ a, b, n, fruit, other }`(a≠b) · `add-calc` `{ a, b, n }`
  - `sub-take` `{ scene, n, b, a }`(a = 남은 수 ≥1, b 1~4, n 3~9, intro) · `sub-eq` `{ n, b, a, fruit }`(b≠a, n 3~9) · `sub-compare` `{ a, b, n, fruit, other }`(a 3~7 > b ≥1, n = a−b)
  - `zero-add` `{ a, b, n, fruit }`(0이 아닌 수 2~7) · `zero-sub` `{ n, b, a, fruit }`(n 2~7, b는 0 또는 n, a = 답) · `zero-pick` `{ n }`(2~9)
  - `story-op`·`story-eq`·`story-solve` `{ story, type:'join'|'combine'|'take'|'compare', op:'+'|'−', a, b, n, item, unit }`. type은 넷이 고르게, op 반반. a는 식의 앞 수, b는 뒤 수, n은 답. a≠b, 모두 1~9. `speak`는 이야기 + 질문. `story-solve`는 `question`이 식 「5 − 2 = □」, `opQuestion` 「더할까요, 뺄까요?」.
- 장면: `JOIN = [새 마리 「더 날아와요」, 물고기 마리 「더 헤엄쳐 와요」, 자동차 대 「더 들어와요」]`, `TAKE = [풍선 개 「터져요」 하나 터뜨리기, 과자 개 「먹어요」 하나 먹기, 새 마리 「날아가요」 하나 보내기]`. 이야기 네 종류는 구하는 것이 글에 드러나야 한다(「모두」·「남은」만 보고 찍지 않게 다른 말로):
  - `join` 「연못에 오리가 3마리 있어요. 2마리가 더 왔어요. 오리는 몇 마리가 되었을까요?」
  - `combine` 「빨간 구슬 3개와 파란 구슬 2개를 한 통에 담아요. 통에는 구슬이 몇 개일까요?」
  - `take` 「과자가 5개 있어요. 2개를 먹었어요. 접시에는 과자가 몇 개 있을까요?」
  - `compare` 「사과가 5개, 귤이 2개 있어요. 사과는 귤보다 몇 개 더 많을까요?」 — 덧셈 쪽 `join`에도 「더」가 있어 낱말 하나로는 못 고른다
- `wrongChoices(p, rng)` → `[{ text, mistake }]`. 2개(`story-op` 1개). 정답·서로 겹침 없음, 수는 0~9. 정답이 늘 같은 크기 자리에 오지 않게 작은 쪽 둘·양옆·큰 쪽 둘을 고르게 섞는다.
  - 수를 고르는 문제: 오개념 하나(`only-one` 한쪽 수만 셈, `add-instead` 빼야 하는데 더함 ≤9일 때, `sub-instead` 더해야 하는데 뺌 ≥0)를 반쯤 섞고 나머지는 `off-by-one`
  - 짝(`gather-pair`·`split-pair`) `pair-less`·`pair-more`(합이 n보다 1~2 작거나 큰 두 수, 각각 1~8, 합 9 이하라 n=9면 둘 다 작은 쪽)
  - `add-eq`: `wrong-count`(한 수가 그림과 다름) 둘, 절반은 하나를 `wrong-sign`(「3 − 2 = 1」, 앞 수가 클 때)으로. `sub-eq`: `take-left`(빼는 수 자리에 남은 수를 씀 「6 − 4 = 2」) 하나 + `wrong-count` 또는 `wrong-sign`(합이 9 이하일 때) 하나. 식에 나오는 수는 모두 1~9(0 식은 5관부터). **오답 식도 계산은 맞는 식**이라 그림을 봐야 고를 수 있다
  - `zero-add` `zero-wipes`(0)·`off-by-one`, `zero-sub` 빼는 수 0이면 `zero-wipes`(0)·`off-by-one`, 모두 빼면 `zero-keeps`(n)·`off-by-one`(1), `zero-pick`은 `zero-wipes`(「4 − 0」 또는 「0 + 4」) 하나 + `not-all`(0이 없는 「4 − 2」) 하나
  - `story-op` `op-swap` · `story-eq` `op-swap`(기호 반대, 덧셈이면 앞 수가 클 때·뺄셈이면 합이 9 이하일 때만)·`wrong-number`(수 하나 다름, 앞 수가 더 큰 식), `op-swap`을 못 쓰면 `wrong-number` 둘 · `story-solve` 수 고르기 규칙
- `HINTS[mistake]` 20자 안. **「늘었는지 줄었는지」는 늘고 주는 이야기(`join`·`take`)에만**, 합치기·비교에는 다른 말을 쓴다: off-by-one 「하나씩 짚으며 세어요」, only-one 「두 쪽을 모두 봐요」, whole-again 「전체 말고 빈 곳을 봐요」(가르기에서 전체 수를 고름), add-instead 「남은 것만 세어 봐요」, sub-instead 「모두 모아 세어 봐요」, pair-less 「모으면 조금 모자라요」, pair-more 「모으면 너무 많아요」, wrong-count 「그림을 다시 세어 봐요」, wrong-sign 「더하기인지 빼기인지 봐요」, take-left 「없어진 수를 세어 봐요」, count-row 「짝이 없는 것만 세어요」(비교에서 한 줄 수를 고름), zero-wipes 「0은 아무것도 없는 거예요」, zero-keeps 「모두 빼면 하나도 없어요」, not-all 「모두 빼야 0이 돼요」, op-swap-join 「새로 와서 늘었어요」, op-swap-combine 「두 무리를 한데 모아요」, op-swap-take 「없어져서 줄었어요」, op-swap-compare 「짝 짓고 남은 것을 세어요」, wrong-number 「이야기 속 수를 다시 봐요」. (`op-swap`은 이야기 종류를 붙인 이름으로 낸다.)
- `makeRound(lab, rng)` 3문제(종류 차례 그대로), `makeBingo(rng)` 9문제 `{ kind, n, call, speak, answerText }`(답 1~9 하나씩, 4종 모두, `call`에 답 숫자 없음, 수 1~9. 답 1은 `call-sub`·`call-split`만, 답 9는 `call-add`·`call-gather`만).
- 해설 끝은 「예요/이에요」.
- `story-solve` 1단계: 틀리면 그 단추만 꺼지고 `op-swap-*` 힌트를 읽어 준다. 오답은 같은 종류(`story-solve`)로 한 번 적고, 푼 문제는 2단계까지 마쳤을 때 한 번만 센다.

## 6. 파일 계획

| 파일 | 내용 | 초안 |
| :--- | :--- | :--- |
| `kids/subjects/math/js/add_sub_nine-core.js` | `AddSubNineCore` | 하이드로젠 medium |
| `kids/subjects/math/js/add_sub_nine-labs.js` | `AddSubNineLabs` 1~7관 + 퀴즈 + mount | 네온 medium |
| `kids/css/math_add_sub_nine.css` | 테마·접시·모으기 그림·주머니 | 네온 medium |
| `kids/subjects/math/add_sub_nine.html` | 감싸개(`number9.html` 모양) | Claude |
| `scripts/data/curriculum/math_1-1_3.json` | 퀴즈 12제 | Claude |
| `tests/math-add-sub-nine.test.mjs` | 계산 seed 300·화면·퀴즈 | Claude |
| `math.html`·`number9.html`·`addition_concept.html` | 카드 두 곳·계단 칩 | Claude |

작업 등급 L1, 퀴즈 L0. 공용 틀은 고치지 않는다.

## 7. 검증

- 계산: seed 300 × 종류 — 답을 시험에서 따로 다시 계산, 수 0~9, 보기 겹침 없음, 정답 자리 쏠림 없음, 오답 식의 계산이 맞음, 읽는 글에 기호 없음.
- 화면: 쓰기 차단 서버 **360px**에서 1~7관을 오답 먼저 골라 완주, 가로 넘침·콘솔 오류 없음, 사진을 열어 확인.

## 8. 범위 밖

- 10 만들기(`addition_concept.html`), 세 수의 계산, 식 직접 쓰기(손글씨), 5분 퀘스트 연결.

## 9. 설계 검토 기록 (2026-12-13)

네온 medium 한 번(10건, 9건 반영): 이야기에서 구하는 것이 안 드러남, 「늘었는지 줄었는지」 힌트가 합치기·비교에도 나옴, 빙고 답 1·9 배정, `split-pocket` 안내와 범위, `zero-pick`을 0 모양으로 찍는 틈, `sub-eq` 남은 수 혼동 오답, `story-eq` 음수·10 넘는 식, `=` 읽기, `story-solve` 1단계 규칙. 반영 안 함: 비교 그림을 5칸 이하로 줄이기(7칸 한 줄이 `number9`에서 이미 됨).
