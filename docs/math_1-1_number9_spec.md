# 🍓 1-1 9까지의 수 탐험관 설계 명세 (math_1-1_number9_spec.md)

> 상태: **구현 끝 (2026-12-13)**, 퀴즈 12제 노션 CURRICULUM_DB 등록·재대조 끝(사용자 승인), 남은 것은 실제 폰 확인 · 초안 하이드로젠 medium(계산)·네온 medium(화면·CSS), 검산·시험·360px 화면 확인 Claude(1~6관을 오답 먼저 골라 네 번씩 완주, 빙고 완성, 가로 넘침·콘솔 오류 없음). Claude 고친 곳: 제목 바탕이 진해 글자가 안 보임 → 연한 바탕, 「1만큼 더 큰 수」의 답이 늘 가장 큰 보기 → 섞음, 세는 문제의 답이 늘 가운데 보기 → 섞음, 토끼 7마리가 테두리에 닿음.
> 사용자 승인: 「1학년 1학기 남은 단원도 마무리」 → 이 단원과 [`비교하기`](math_1-1_compare_spec.md).
> 앞선 작업: [`math_1_bridge_spec.md`](math_1_bridge_spec.md)(1학년 틀·`mx-grade1`) · [`math_2-1_ladder_spec.md`](math_2-1_ladder_spec.md) §3-0(민서에게 맞추기)·§3-3(놀이 층)을 그대로 따른다.

## 1. 왜 만드나

- 수학 대문을 교과서 단원표와 대조했을 때(2026-12-09) 화면이 없는 단원이 1-1 「9까지의 수」·「비교하기」 둘이었다.
- 민서는 1-1을 이미 배웠다. 새 진도가 아니라 **겨울방학에 쉽게 이기는 복습**이고, 1-1이 다시 필요할 때(동생·사촌, 「오늘의 길」) 쓸 첫 계단이다.

```
1-1  number9.html   세기 · 읽기 · 몇째 · 순서 · 0 · 크기 비교   ← 이번
  ⬆
1-1  number50.html  10개씩 묶음과 낱개
```

## 2. 교과 범위

- 2022 개정 교육과정 원문 확인(2026-12-13): `[2수01-01]` 0과 100까지의 수 개념·세고 읽고 쓰기, `[2수01-03]` 수의 계열·크기 비교. 고려 사항: 「~보다 ~만큼 더 큰 수」·「더 작은 수」라는 말을 쓰고, 수를 한글로 **쓰게** 하는 것은 하지 않는다(읽는 말을 고르는 것만).
- 교과서 차시 차례는 원문을 구하지 못했다(관 차례는 초안). 1-1 교과서를 찍은 사진이 생기면 대조한다.
- 수 0~9만. 보기·오답도 0~9, 4관은 1~9(0은 5관에서 처음), 6관은 1~9(10은 5단원에서 처음 만든다). **`>`·`<`·`=` 기호는 쓰지 않는다**(`number100.html` 4관에서 처음). 덧셈·뺄셈 식도 없음(3단원).
- 말: 「몇 개」·「몇째」·「1만큼 더 큰 수」·「1만큼 더 작은 수」·「더 많아요」·「더 큰 수」·「가장 큰 수」.

## 3. 공통 설계

- 틀 `MathExplorer.mount`, `MathDrill`·`MathBingo` 그대로. key `n9`, 테마 `mx-theme-n9`(딸기 빨강·연두), 몸 클래스 `mx-grade1`, 학습일지 `g:n9-<종류>`, `rememberTab`·`wishBox` 켬, 보상 🍬(6문제마다 1, 하루 3). 계단 칩 `⬆ 1학년 50까지의 수`(number50.html). 1학년 첫 단원이라 🪜 계단 카드는 없다.
- 질문 자동 읽기, 힌트 자동 읽기(20자 안), 버튼 56px, 한 문제 누르기 10번 안, 한 화면 장난감 하나.
- **읽는 글**: `NineCore.speakText` — 이모지 지움, `n개`·`n마리`·`n명` → 「세 개」. 수 읽기를 묻는 문제(2관)는 **수를 소리 내지 않는다**(`speak`에 수 없음).
- 세는 그림은 이모지를 5개씩 한 줄로 놓는다(5와 몇으로 보이게). 이모지 크기 40px.

## 4. 탐험관 (`number9.html`)

| 관 | 배우는 것 | 문제 종류 (판 순서) |
| :--- | :--- | :--- |
| 1관 🍓 세어 보기 | 하나씩 짚어 세기 | `count-picture`: 과일 n개(3~9) 「딸기는 몇 개예요?」 · `put-count`: 「딸기를 6개 담아요」(n 3~7) `[＋ 딸기]`·`[－ 빼기]`·`[다 담았어요]` → 맞으면 풀림(보기 없음), 모자라거나 넘치면 힌트 · `count-mixed`: 두 가지 과일이 섞인 판(각 2~5, 서로 다름, 합 9 이하) 「바나나는 몇 개예요?」 |
| 2관 🗣️ 두 가지로 읽기 | 하나·일 | `read-native`: 수 카드 → 「물건을 셀 때처럼 읽으면?」 다섯 · `read-sino`: 수 카드 → 「날짜를 말할 때처럼 읽으면?」 오 · `listen-number`: 들려주는 말(둘 중 하나) → 숫자 고르기 |
| 3관 🏃 몇째 | 순서를 나타내는 수 | `which-order`: 동물 **6마리 한 줄**(한 칸 48px, 줄바꿈 없음), 하나에 ⭐ 「왼쪽에서 몇째예요?」(절반은 「오른쪽에서」) · `pick-order`: 「왼쪽에서 넷째 동물을 눌러요」 동물을 직접 누름 · `order-or-count`: 동그라미 7개 줄 — 왼쪽부터 n개를 칠했거나 n째 하나만 칠함 「색칠한 것을 바르게 말하면?」 보기(세로) 「왼쪽부터 세 개」 / 「왼쪽에서 셋째」 / 「왼쪽에서 넷째」 |
| 4관 🦘 수의 순서 | 1만큼 더 큰 수·작은 수 | `fill-strip`: 이어진 수 5칸 중 빈칸 하나 · `one-more`: 「5보다 1만큼 더 큰 수는?」 · `one-less`: 「5보다 1만큼 더 작은 수는?」 |
| 5관 🍪 0 알아보기 | 아무것도 없는 것 0 | `eat-cookies`: 과자 n개(3~5)를 `[🍪 하나 먹기]`로 `eat`번 먹음(절반은 모두 먹어 0, 절반은 1~2개 남음) → 다 먹은 뒤에 보기가 나옴 「남은 과자는 몇 개예요?」 · `zero-plate`: 접시 세 개(빨간·노란·파란, 하나만 빔) 「0개인 접시는?」 · `zero-step`: 반반 「1보다 1만큼 더 작은 수는?」 0 / 「0보다 1만큼 더 큰 수는?」 1 |
| 6관 🐰 크기 비교 | 하나씩 짝 지어 비교 | `compare-picture`: 토끼 a마리·당근 b개를 두 줄로 나란히(한 칸 36px, 1~7개) 「어느 것이 더 많아요?」(절반은 「더 적어요」, a≠b, 차 1~4) · `compare-number`: 「7과 4 중 더 큰 수는?」(절반 「더 작은 수는?」) · `compare-three`: 「4, 8, 6 중 가장 큰 수는?」(절반 「가장 작은 수는?」) |
| 7관 🎯 수 빙고 | 섞어 풀기 | `MathBingo` 그대로. 답 1~9가 하나씩. 부르기 4종: `call-native`(「일곱」) · `call-sino`(「칠」) · `call-more`(「6보다 1만큼 더 큰 수」, 답 2~9) · `call-less`(「8보다 1만큼 더 작은 수」, 답 1~8) |
| 퀴즈 배틀 | 단원 정리 | 노션 CURRICULUM_DB `학년=1-1 · 단원 "1. 9까지의 수"` 탐구퀴즈 12제 |

## 5. 순수 계산 모듈 `NineCore` (`js/number9-core.js`, DOM 없음, 시험 대상)

- `LAB_KINDS = {1:['count-picture','put-count','count-mixed'], 2:['read-native','read-sino','listen-number'], 3:['which-order','pick-order','order-or-count'], 4:['fill-strip','one-more','one-less'], 5:['eat-cookies','zero-plate','zero-step'], 6:['compare-picture','compare-number','compare-three']}`
- `FRUITS = [{ emoji, name }]` 5개(🍓 딸기·🍌 바나나·🍎 사과·🍊 귤·🍇 포도), `ANIMALS` 이모지 9개(🐶🐱🐰🐻🐼🐯🦁🐷🐸, 이름 같이).
- `readNative(n)`(0~9: 0은 `''`, 하나…아홉), `readSino(n)`(영·일…구), `countWord(n)`(한·두·세·네·다섯·여섯·일곱·여덟·아홉), `orderWord(n)`(첫째·둘째·셋째·넷째·다섯째·여섯째·일곱째·여덟째·아홉째), `josa(word, type)`(type `eun`·`i`·`gwa`·`eul`·`ieyo`, 숫자는 한자어 읽기 기준: 1·3·6·7·8·0 받침 있음), `speakText(text)`(`0개` → 「영 개」).
- `makeProblem(kind, rng)` → 공통 `{ kind, question, speak, answerText, explain, order? }` +
  - `count-picture` `{ fruit, n }` · `put-count` `{ fruit, n }`(answerText = String(n)) · `count-mixed` `{ items:[{fruit}] 섞인 목록, fruit(묻는 것), other, n, m }`
  - `read-native`·`read-sino` `{ n }`(1~9) · `listen-number` `{ n, reading, way:'native'|'sino' }`(speak = reading)
  - `which-order` `{ animals:[{emoji,name}] 6마리 서로 다름, index(0부터 왼쪽 기준), side:'left'|'right', k(몇째) }`, k 2~5 · `pick-order` `{ animals, side, k, index }`(answerText = 동물 이름) · `order-or-count` `{ total:7, k(2~5), mode:'count'|'order' }`(answerText 「왼쪽부터 세 개」 또는 「왼쪽에서 셋째」)
  - `fill-strip` `{ strip:[이어진 수 5개], blankIndex(0~4), n(빠진 수) }`(1~9 안) · `one-more` `{ start, n }`(start 1~8) · `one-less` `{ start, n }`(start 2~9)
  - `eat-cookies` `{ count(3~5), eat, n(= count − eat) }` · `zero-plate` `{ plates:[{ label:'빨간 접시', tone:'red', n }] 3개 고정 순서 }`(나머지 둘은 1~5, 서로 다름), `order` = 세 이름 · `zero-step` `{ start, n }`
  - `compare-picture` `{ a, b(1~7, a≠b), ask:'more'|'less' }`(answerText `토끼`·`당근`, `order` = ['토끼','당근']) · `compare-number` `{ a, b(1~9, a≠b), ask:'big'|'small' }` · `compare-three` `{ nums:[1~9 서로 다른 수 3개, 섞인 차례], ask }`
- `wrongChoices(p, rng)` → `[{ text, mistake }]`. 개수: `put-count`·`pick-order` 0개, `compare-picture`·`compare-number` 1개, 나머지 2개. 정답·서로 겹침 없음, 숫자 오답 0~9.
  - 세기 `off-by-one`(±1)·`count-mixed`는 `other-kind`(다른 과일 수)·`count-all`(합)을 먼저 · 읽기 `neighbor`(옆 수의 같은 읽기)·`other-way`(다른 읽는 말: 「다섯」을 물었는데 「오」) · `listen-number` `neighbor` 둘(±1·±2)
  - 몇째 `other-side`(반대쪽에서 센 몇째, 같으면 빼고)·`order-slip`(±1) · `order-or-count` `count-order-swap`(같은 수, 다른 말꼴)·`order-slip`(±1, 말꼴은 **정답과 같은 꼴·다른 꼴 반반** — 말꼴 개수로 찍지 못하게)
  - 순서 `off-by-one`·`wrong-direction`(1만큼 더 작은/큰 쪽)·`same-number`(그대로), 1~9를 벗어나면 ±2로 메움 · `eat-cookies` `off-by-one`·`count-start`(처음 수)·`count-eaten`(먹은 수)에서 겹치지 않게 둘, `zero-step` `wrong-direction`(1보다 → 2)·`same-number`, 0보다 1만큼 더 큰 수는 `same-number`(0)·`off-by-one`(2) · `zero-plate` `not-empty`
  - 비교 `reverse`, `compare-three` `reverse`(반대쪽 끝)·`middle`
- `HINTS[mistake]` 20자 안: off-by-one 「하나씩 짚으며 세어요」, other-kind 「어떤 과일인지 다시 봐요」, count-all 「한 가지만 세어 봐요」, neighbor 「손가락으로 세며 읽어요」, other-way 「세는 말을 다시 봐요」, other-side 「어느 쪽부터 세는지 봐요」, order-slip 「첫째부터 짚어 봐요」, count-order-swap 「하나인지 여러 개인지 봐요」, wrong-direction 「커지는지 작아지는지 봐요」, same-number 「한 칸 움직여 봐요」, count-eaten 「접시에 남은 것을 봐요」, count-start 「먹고 난 뒤를 봐요」, too-few 「조금 더 담아요」, too-many 「너무 많아요, 빼 봐요」, not-empty 「아무것도 없는 접시예요」, reverse 「무엇을 묻는지 다시 봐요」, middle 「더 큰 수나 작은 수가 있어요」.
- `makeRound(lab, rng)`(3문제, 종류 차례 그대로), `makeBingo(rng)` → 9문제 `{ kind, n, call, speak, answerText }`(답 1~9 하나씩, 4종 모두 나옴, `call`에 답 숫자 없음).
- 해설 끝은 「예요/이에요」. `rng`가 없으면 `Math.random`.

## 6. 파일 계획

| 파일 | 내용 | 예상 줄 | 초안 |
| :--- | :--- | ---: | :--- |
| `kids/subjects/math/js/number9-core.js` | `NineCore` | ~380 | 하이드로젠 medium |
| `kids/subjects/math/js/number9-labs.js` | `NineLabs` 1~7관 + 퀴즈 + mount | ~480 | 네온 medium |
| `kids/css/math_number9.css` | 테마·세는 판·동물 줄·접시·비교 줄 | ~110 | 네온 medium |
| `kids/subjects/math/number9.html` | 감싸개(`classify.html` 모양) | ~73 | Claude |
| `scripts/data/curriculum/math_1-1_1.json` | 퀴즈 12제 | - | 하이드로젠 medium |
| `tests/math-number9.test.mjs` | 계산 seed 300·화면·퀴즈 | ~200 | Claude |
| `math.html` · `number50.html` | 카드 두 곳 · 계단 칩 | | Claude |

- 실제 줄 수는 계산 부품이 약 700줄(예상 380줄)로, 800줄 안이라 나누지 않았다.
- 작업 등급 L1, 퀴즈 L0(등록은 사용자 승인 2026-12-13). 공용 틀은 고치지 않는다.

## 7. 검증

- 계산: seed 300 × 종류 — 범위 0~9, 보기 겹침 없음, 그림 자료와 답이 맞음(다시 세어 확인), 읽는 글에 이모지·「숫자+개」 없음, 2관 `speak`에 답이 없음(`listen-number` 제외), 힌트 20자, 해설 끝.
- 화면: **360px**에서 1~7관을 오답 먼저 골라 완주, 가로 넘침·콘솔 오류 없음, 사진.

## 9. 설계 검토 기록 (2026-12-13)

네온 medium 한 번에 두 명세를 함께 봄(16건, 15건 반영). 이 단원: 2관 질문에 정답 소리(「일, 이, 삼으로」)가 섞임 → 「날짜를 말할 때처럼」, 동물·당근 줄이 360px를 넘침 → 6마리·7개, 0 관 답이 늘 0 → 반은 남김, 4관 오답에 아직 안 배운 0 → 1~9, 말꼴로 찍는 틈, 빠진 필드·힌트 이름.

## 8. 범위 밖

- 숫자 따라 쓰기(손글씨 판정 필요), 모으기·가르기와 9 이하 덧셈·뺄셈(1-1 3단원, [`math_1-1_addsub_spec.md`](math_1-1_addsub_spec.md)), 5분 퀘스트 연결, 단원 동화.
