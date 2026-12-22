# 5분 퀘스트 수학 단원 고르기 (QuestMathUnits) 명세

> 2026-12-10 시작. 민수(초5) 수학 5분 퀘스트가 5-2 「나눗셈·분수의 곱셈」 두 칸에 묶여 있던 것을, 2-1~6-2 여러 학기 단원을 골라 담아 섞어 풀 수 있게 넓힌다.
> 위험도: **L2** (`kids/subjects/quest/`). 설계 검토 카본·네온, diff 검토 카본.

## 0. 왜

- 노션 CURRICULUM_DB에 수학 탐험관 퀴즈가 57단원(2-1~6-2), 단원마다 12제쯤 등록돼 있다. 퀘스트는 이 퀴즈를 쓰지 않는다.
- 민수는 학년·학기를 넘나들며 익숙해질 때까지 많이 푸는 쪽이 맞고(「많이 풀며 익숙해지기」), 몇 달 뒤 6학년이 된다.
- 부모가 여러 학기 단원을 담아 두면, 그 안에서 섞어 출제한다.

## 1. 단계 (이 명세 = 1단계)

| 단계 | 내용 | 상태 |
| :--- | :--- | :--- |
| **1** | 단원 목록(노션에서 만듦) + 노션 탐구퀴즈로 4+1 출제 + 부모 진도판에서 여러 단원 담기 | 완료 (2026-12-10) |
| **2** | 아이가 퀘스트 시작 전에 고르는 화면(📌 지금 진도 · 🧺 골라 담기 · 🎲 두루 복습) | **이 명세 (2026-12-19)** |
| 3 | 단원별 무한 문제 생성기(`*-core.js`) 연결 | **완료 (2026-12-19)** |
| 4 | 단원별 숙련도 → 두루 복습이 약한 단원 먼저 + 클라우드 동기화 | **완료 (2026-12-19)** |

## 2. 계약

### 2-1. 단원 열쇠 (unit key)
- 꼴: `{학년}::{단원}` — 학년 = CURRICULUM_DB `학년` select 원문(`4-2`), 단원 = `단원` rich_text 원문(`1. 분수의 덧셈과 뺄셈`). 예: `6-2::6. 원기둥, 원뿔, 구`.
- 우리가 만든 꼴이라 `::` 첫 자리에서만 나눈다(노션 사람용 글을 정규식으로 읽지 않는다, GEMINI §8-5).
- 열쇠인지 가리기: `/^\d-\d::\S/` (우리 꼴만 검사, 단원 첫 글자가 빈칸이면 열쇠 아님).

### 2-2. 부모 설정 `MINMIN_QUEST_SETTINGS.minsu.math`
- 지금처럼 문자열 하나 또는 배열. 값이 **열쇠 꼴이면 새 길**, 아니면(`division`·`fraction`) 지금의 정적 문제은행 길을 그대로 탄다.
- 수학 단원 묶음 상한 **6개**(다른 과목은 지금처럼 4개).
- 정적 칩(`division`·`fraction`)과 열쇠는 섞지 않는다: 정적 칩을 누르면 묶음이 그 칩 하나로 바뀌고, 열쇠 칩을 누르면 정적 값이 그 열쇠 하나로 바뀐다.
- 수학 묶음 가능 여부는 `combinableUnits`(그려진 칩 목록)가 아니라 **`QuestMathUnits.isKey`**로 본다 — 다른 학년 탭 칩이 아직 안 그려졌거나 담은 단원이 노션에서 사라져도 묶음이 지워지지 않게(네온 지적).
- 노션 클라우드 설정(`questSettings.minsu.math`)에도 같은 값이 저장된다(꼴 변경 없음).
- 러너 URL `unit=`: 배열은 `|`로 이어 싣는다(지금 규칙). 단원명에 `|`가 들어간 단원은 없다(시험으로 확인).

### 2-3. 노션 조회
- CURRICULUM_DB 조회: `과목 = 수학` AND `구역 = 탐구퀴즈`, `page_size 100`, `has_more`/`next_cursor`로 이어 받기(최대 15쪽).
- 문항 해석은 `MathExplorerQuiz.buildQuizFromPages`(`kids/subjects/math/js/math_explorer-quiz.js`)를 그대로 쓴다. 이 함수가 돌려주는 문항에 **`grade`(학년 select 이름)·`unit`(단원 rich_text) 두 칸만 덧붙인다**(기존 칸·정렬 그대로).
- 보관: `localStorage['MINMIN_MATH_QUIZ_CACHE_V1'] = { date: 'YYYY-MM-DD'(KST), items: [{id, grade, unit, title, q, choices, answerIndex, explain}] }`. **마지막 쪽(`has_more` 거짓)까지 다 받고 문항이 1개 이상일 때만** 보관한다(중간 실패한 일부를 오늘 보관본으로 남기지 않음). 저장 실패(용량)는 조용히 넘긴다.
- 기다림 제한(`budgetMs`)은 **기다림만** 끊는다. 조회는 뒤에서 계속되고, 끝까지 받으면 보관본을 갱신한다(다음 판부터 씀).
- **러너**: 보관본이 있으면 날짜와 상관없이 바로 출제한다(아이를 기다리게 하지 않음). 단, 담은 열쇠 중 보관본에 문항이 0개인 열쇠가 있으면(오늘 부모가 새로 등록·담은 단원) 한 번 새로 조회해 최대 8초 기다린다(카본 지적). 오늘 날짜가 아니면 뒤에서 새로 조회해 보관본만 갱신한다. 보관본이 없을 때만 최대 8초 기다리고, 그래도 없으면 지금의 정적 길(`getSubjectQuest`)로 출제.
- **부모 진도판**: 보관본으로 먼저 그리고, 판을 열 때 한 번 새로 조회(`force`)해 다시 그린다. 조회가 실패하면 보관본 그대로 두고 한 줄 알림.

### 2-4. 단원 목록
- 보관 문항을 `grade`·`unit`으로 묶어 `[{ key, grade, unit, count }]`. `grade`가 `/^\d-\d$/`가 아니거나 `unit`이 빈 행은 뺀다(출제에서도).
- 차례: 학년 문자열 순 → 같은 학년 안에서는 `unit.localeCompare(other, 'ko', { numeric: true })`(표시 차례일 뿐 분기에 쓰지 않음).
- 다음 단원 = 이 차례에서 바로 뒤 단원(마지막이면 없음).

## 3. 출제 (4+1 틀 유지, 문항 5개)

| 번호 | 무엇 |
| :--- | :--- |
| 1~3 | 담은 단원들에서 고르게: 단원 차례를 섞은 뒤 돌아가며 한 문제씩(단원 1개면 그 단원에서 3개). 한 판 안에서 같은 문항은 두 번 내지 않음(`id` 집합) |
| 4 | 오답 큐(`getAdaptiveQueue('minsu','math')`)에서 `source = notion_math_unit`이고 **`unitKey`가 지금 담은 열쇠**이며 1~3번과 `id`·질문 글이 다른 첫 문항(뺀 단원·옛 정적 문항은 큐에 그대로 두고 꺼내지만 않음, 카본 지적). 없으면 담은 단원의 아직 안 낸 문항 |
| 5 | 🎁 맛보기: 담은 단원 중 차례가 가장 뒤인 단원의 **다음 단원** 문항(`isPreview: true`, 하트 차감 없음). 다음 단원이 없거나 문항이 없으면 담은 단원에서 한 문제 더(맛보기 표시 없음) |

- 4+1 화면은 `q`·`formula`·보기·해설을 `innerHTML`로 그린다. 수학 퀴즈에 `<`·`>`가 실제로 있으므로(4-1 큰 수, 5-1 약분과 통분) **문항으로 바꿀 때 `& < >`를 글자 실체로 바꾼다**(네온 지적, 읽어 주기 `audioText`는 민수 문항에 쓰지 않음, 민서는 §10).
- 문항 꼴(4+1 공용): `{ id: 'mu_' + 노션 id, q, formula: '📐 ' + grade + ' · ' + unit, options: choices, answer: answerIndex, hint: explain, source: 'notion_math_unit', subject: 'math', targetChild: 'minsu', unitKey }`. 민서는 §10.
- 보기 섞기: 러너 길과 같은 `withShuffledOptions`(퀘스트 엔진)를 거친다 — 4+1 화면은 받은 보기 차례 그대로 그리므로 꼭 섞는다(노션 퀴즈는 보기 3개).
- 2026-12-10 자료 기준 57단원·648제. 4-2 「2. 삼각형」·「4. 사각형」·「6. 다각형」은 4제, 4-1 「5. 막대그래프」·4-2 「5. 꺾은선그래프」는 6제뿐이다. 5-2 1·2단원, 2-2 2단원은 퀴즈가 없다(5-2 분수의 곱셈은 정적 칩으로 남김).
- 담은 단원의 안 낸 문항이 모자라 5개를 못 채울 때만 이미 낸 문항을 다시 넣고, 하나도 없으면 정적 길로 간다.
- 노션에서 사라진 열쇠는 출제·제목 수·「가장 뒤 단원」 계산에서 모두 뺀다.
- 제목: 단원 1개 = `{과목방 이름} · {학년} {단원}`, 여러 개 = `{과목방 이름} · 수학 단원 N개 섞기`. 과목방 이름은 러너의 지금 제목 앞부분(아이콘은 러너가 따로 그림).

### 3-1. 오답 큐
- `recordWrongItem`이 문항의 `source`·`subject`·`targetChild`·`unitKey`가 있으면 함께 저장한다.
- `isValidQuestionForChild`는 `source === 'notion_math_unit'`이면 `targetChild`(아이 일치)·`subject`(math)만 보고 통과시킨다(정적 은행에 없어도 지우지 않음).

## 4. 부모 진도판 (monster_lab.html 민수 탭 수학 칸)

```
🧮 수학 현재 진도                          📚 3개 묶음: 4-2 1. 분수의…
[⚡ 두 자릿수 나눗셈] [⚡ 5-2 분수의 곱셈]          ← 지금 정적 칩 그대로
── 학년 단원에서 골라 담기 (최대 6개) ──
[2-1][2-2][3-1][3-2][4-1]
[4-2•2][5-1•1][5-2][6-1][6-2]                    ← 학년 탭(담은 수 •N), 고른 상태는 저장 안 함
[1. 분수의 덧셈과 뺄셈 · 12제 ✓] [2. 삼각형 · 12제] …  ← 그 학년 단원 칩, 누르면 담기/빼기
📚 3개 단원 · 퀴즈 36제 · 노션 수학 퀴즈 57단원
```
- 학년 탭 처음 값: 담은 단원 중 첫 단원의 학년 → 없으면 `semester`(5-2) → 목록 첫 학년.
- 상단 「출제 학기·과정 범위」 알약(5-2/5-1/지혜반/전체)은 이 학년 칩에 영향을 주지 않는다(별도 DOM, `.parent-chip` 클래스를 쓰지 않음).
- 학년 탭 위에 **담은 단원 요약 칩 줄**: `4-2 1. 분수의 덧셈과 뺄셈 ×`처럼 담은 단원마다 하나, 누르면 빼기(다른 학년 탭을 찾아 들어가지 않아도 됨, 카본 지적). 마지막 하나는 빼지 않는다(지금 규칙).
- 노션 목록이 비면 「노션 수학 퀴즈를 불러오는 중이에요」/「불러오지 못했어요」 한 줄.
- 폰 세로 360~390px에서 학년 탭 5칸×2줄, 단원 칩 1칸(긴 단원명 줄바꿈).

## 5. 파일

| 파일 | 할 일 |
| :--- | :--- |
| `kids/subjects/quest/quest-math-units.js` (새, ~460줄, `window.QuestMathUnits`, node에서 `require` 가능) | 열쇠·조회·보관·단원 목록·다음 단원·출제(순수 함수 `buildQuest({ items, keys, queue, rng })`) + `loadQuest(unitValue, opts)` + 러너용 `swapRunnerQuest({ isMinseo, subj, unit, quest })`(민서도 열쇠면 바꿈, §10)(보기는 엔진 `withShuffledOptions`로 섞음, 하루 한 번만 강제 재조회 `MINMIN_MATH_QUIZ_CACHE_V1_RETRY`) |
| `kids/subjects/quest/parent_unit_chips.js` | 수학 학년 탭·단원 칩 그리기 `renderMathUnitPicker` |
| `kids/subjects/quest/parent_progress_controller.js` | 수학 묶음 상한 6·묶음 판별 `isKey`, 진도판 열 때 수학 목록(보관본 먼저 → 새로 조회), 그리기 연결, 배지·큰 버튼 안내의 단원 이름(`unitLabel`) |
| `kids/subjects/quest/quest_engine.js` | 오답 큐 칸 보존·유효성 통과, `withShuffledOptions` 전역 노출 |
| `kids/subjects/quest/quest-runner.js` | `bootQuest`에서 `QuestMathUnits.swapRunnerQuest`를 기다려 출제 판을 바꿈(두 줄, 러너 702줄 상한 때문에 연결 코드는 모듈 쪽) |
| `kids/subjects/math/js/math_explorer-quiz.js` | `buildQuizFromPages` 문항에 `grade`·`unit` 덧붙임 |
| `quest_runner.html`, `monster_lab.html` | 스크립트 두 줄(`math_explorer-quiz.js`, `quest-math-units.js`) + 진도판 수학 칸 자리 |
| `tests/quest-math-units.test.mjs` (새) | 아래 §6 |
| `kids/core/CORE_CATALOG.md` | 한 줄 |

## 6. 시험 (노션 미접속)

1. 열쇠 만들기·가리기: `makeKey('4-2','1. 분수의 덧셈과 뺄셈')` ↔ `parseKey`, 정적 값(`division`)은 열쇠 아님.
2. 단원 목록: 학년 순, 같은 학년 안 `2.` < `10.` 차례, count 맞음.
3. 다음 단원: 학년 경계 넘기(4-2 마지막 → 5-1 첫), 마지막 단원 → 없음.
4. 출제: 5문항, 1~3이 담은 단원 3개에서 하나씩(단원 3개일 때), 한 판 중복 없음, 5번 `isPreview`가 다음 단원 문항, 다음 단원 없으면 맛보기 없음.
5. 오답 큐에 유효 문항 있으면 4번 = 그 문항.
6. 담은 단원이 목록에 없음(노션에서 지워짐) → 남은 단원으로, 모두 없으면 `null`.
7. 보관본: 오늘 날짜면 조회 안 함(가짜 fetch 호출 0), 지난 보관본이면 바로 돌려주고 뒤에서 갱신, 둘 다 없으면 `null`. 중간 쪽 실패면 보관 안 함. 기다림 제한을 넘겨도 조회가 끝나면 보관.
8. 쪽 이어 받기: `has_more`가 참이면 `start_cursor`를 실어 다시 부름.
9. 엔진: `notion_math_unit` 문항이 오답 큐에 들어가 `source`가 보존되고 `isValidQuestionForChild`를 통과.
10. `buildQuizFromPages`가 `grade`·`unit`을 채움.
11. `<`·`>`·`&`가 든 문항은 글자 실체로 바뀜. 학년이 이상하거나 단원이 빈 행은 목록·출제에서 빠짐.
12. 교차 검토(카본) 반영 시험: 맛보기에서 틀려 큐에 든 문항은 4번에서 `isPreview` 없이 나옴. 지문이 같은 다른 행은 한 판에 한 번만. 빈 지문·`id` 없음·정답 번호가 보기 밖·단원이 글자가 아닌 행은 빠지고 학년·단원 앞뒤 공백은 정리. 노션 응답에 `results`가 없거나 `has_more`인데 `next_cursor`가 없으면 실패로 보고 보관하지 않음(같은 쪽 되풀이 조회 없음).

## 7. 2단계: 아이 직접 선택 화면 (QuestMathPicker, 2026-12-19)

- **진입**: `monster_lab.html`에서 민수가 수학 퀘스트를 시작할 때(큰 버튼 과목이 수학이거나 과목 서랍에서 수학 선택) `QuestMathPicker.open` 바텀시트를 연다. 민서와 타 과목은 기존 원터치 직결 출격 그대로 유지한다(민서 단원은 부모 진도판에서 담는다, §10).
- **3가지 모드**:
  1. `📌 지금 진도 바로 출격`: 부모 설정(`MINMIN_QUEST_SETTINGS.minsu.math`) 요약 표시, 누르면 기존과 동일하게 출격.
  2. `🎲 두루 복습`: `quest_runner.html?subject=math&user=minsu&mathMode=review`로 이동. `QuestMathUnits.buildReviewQuest`가 부모 `semester`(기본 `5-2`) 이하 단원 풀에서 1~3번 서로 다른 단원, 4번 범위 내 오답 큐 우선, 5번 상위 학기 맛보기(없으면 안 낸 단원)로 5문제를 출제한다.
  3. `🧺 골라 담기`: `ParentUnitChips.renderMathUnitPicker`를 그대로 재사용해 2-1~6-2(`unitsForChild`) 최대 6개 단원을 아이가 직접 선택한다. 선택값은 기기 임시 저장(`MINMIN_MATH_KID_PICK_V1`)에만 남기며 **부모 설정·노션 `학습설정`은 절대 덮어쓰지 않는다**.
- **신규 파일**: `kids/subjects/quest/quest-math-picker.js` (`window.QuestMathPicker`).

## 8. 3단계: 단원별 무한 문제 생성기 연결 (QuestMathGen, 2026-12-19)

- **신규 모듈**: `kids/subjects/quest/quest-math-gen.js` (`window.QuestMathGen`, node에서 `require` 가능).
- **지원 단원 11개**: `3-1::1. 덧셈과 뺄셈`(`ThreeDigitCore`), `3-2::1. 곱셈`(`MulBigCore`), `3-2::2. 나눗셈`(`DivOneCore`), `4-2::1. 분수의 덧셈과 뺄셈`(`FractionCore`), `5-1::1. 자연수의 혼합 계산`(`MixCalcCore`), `5-1::2. 약수와 배수`(`FactorMultCore`), `5-1::5. 분수의 덧셈과 뺄셈`(`FracUnlikeCore`), `6-1::1. 분수의 나눗셈`(`FracDivCore`), `6-1::3. 소수의 나눗셈`(`DecDivCore`), `6-2::1. 분수의 나눗셈`(`FracDiv2Core`), `6-2::2. 소수의 나눗셈`(`DecDiv2Core`).
- **핵심 계약**:
  - 값 기반 보기 중복 차단 `canonicalValue(str)`(분수/대분수 약분 유리수 키, 소수 수치 정규화, 기타 공백 정리).
  - 내용 해시 ID `mg_` + FNV-1a 32비트(`unitKey|rawQ|rawAns`), HTML 이스케이프(`& < >`) 1회 적용, 조건 미충족 시 최대 8회 재시도 후 `null`.
  - 하이브리드 배분: 생성기 지원 단원이 포함되면 1·2번 생성기 우선(실패 시 노션 폴백), 3번 노션 우선(없으면 생성기 폴백). 생성기가 없거나 지원 단원이 없으면 기존 경로와 동일하게 동작해 `rng()`를 추가 소비하지 않는다.
  - 오프라인 출제: `loadItems`가 비어 있어도 지원 단원이 있으면 5문항 생성. 두루 복습(`buildReviewQuest`/`loadReviewQuest`)도 `maxGrade` 이하 지원 단원으로 출제 가능.
  - 오답 큐 왕복: `quest_engine.js`의 `isValidQuestionForChild`가 `core_math_gen`도 허용하고, 4번 슬롯에서 재출제된다.

## 9. 4단계: 단원별 숙련도 기반 약한 단원 우선 복습 (QuestUnitMastery, 2026-12-19)

- **신규 모듈**: `kids/subjects/quest/quest-unit-mastery.js` (`window.QuestUnitMastery`, 타 모듈 의존성 없음, node에서 `require` 가능).
- **저장 구조 (`localStorage['MINMIN_UNIT_MASTERY_V1']`)**:
  - `child(minsu|minseo) → subject(math|korean|...) → unitKey → { ok, ng, s, d, r }`
  - `r`: 최근 5회 정오답 문자열(`/^[01]{0,5}$/`), `s`: 연속 정답 streak, `d`: 최근 풀이 KST 날짜(`YYYY-MM-DD`).
  - `_dirty`: 미전송 변경 키, `_seen`: 당일 중복 기록 방지(`MAX_SEEN_IDS=200`).
- **분류 우선순위 (`weak > stale > strong`)**:
  - `weak`: 오답 큐 > 0, 또는 `r`에 오답이 있고 `s < 2`, 또는 최근 2회 이상이고 최근 정답률 < 70%.
  - `stale`: 기록 없음, 날짜 없음/14일 이상 경과, `ok < 2`, 또는 `s < 2`.
  - `strong`: 그 외(최근 14일 이내, 큐 0, `ok >= 2`, `s >= 2`, 최근 정답률 >= 70%).
- **두루 복습 우선 배치 (`orderReviewKeys`)**:
  - 기록과 유효 오답 큐가 모두 없으면 `null`을 반환해 기존 `shuffle(reviewKeys, rng)` 경로와 `rng()` 소비를 그대로 보존한다.
  - 있으면 1~2번은 `weak` 가중 비복원 추출(당일 푼 단원 점수 절반) 우선, 3번은 `stale` → `strong` 우선, `excludeFirstKey`(4번 오답 단원)는 뒤로 미룬다.
- **클라우드 동기화 (`INVENTORY_DB.학습설정.unitMastery`)**:
  - `quest-runner-ui.js` 완주 시(`mountClearPartner`) 및 `quest-math-picker.js` 열림 시 `pushChanges`가 `saveLearningSettingsPatch({ ownKey: 'unitMastery', cacheTiming: 'after', merge })`로 병합 전송 후 성공 시 dirty 해제(`quest-runner.js`·`reward-grant.js`는 수정하지 않음).
  - `MINMIN_CLOUD_SETTINGS_{민수|민서}` 캐시와 로컬 값을 `mergeRecord`로 병합한다. 당일 같은 문항은 첫 시도만 기록(리벤지 어뷰징 방지)하며, 멀티기기 동시 오프라인 풀이는 `max(ok/ng)` 기준으로 합친다.
- **UI 연동**: `parent_unit_chips.js` 단원 칩에 `weak`→` 💪` / `strong`→` ⭐` 표시, `quest-math-picker.js` 두루 복습 카드 부제에 약한 단원 수 안내.
- **민서 수학 확장**: `quest_engine.js`가 민서 수학(`100num`·`addsub`·`shapes`) 문항에 `unitKey`를 부착해 `QuestUnitMastery` 기록·클라우드 동기화를 자동 연동하고, 4번 오답 큐가 비면 다른 단원 중 `weak` 단원에서 1문항을 우선 복습한다(`parent_unit_chips.js` 민서 수학 칩에도 `💪`/`⭐` 표시).

## 10. 민서 학년 단원 고르기 (2026-12-22)

- **왜**: 민서 진도판 수학 칸에는 정적 칩 두 개만 보여, 민수처럼 학기별로 골라 담을 수 없었다. 저장 꼴·러너 주소·상한 6개는 §2와 같고 `MINMIN_QUEST_SETTINGS.minseo.math`에도 열쇠(문자열 또는 배열)가 들어간다. 옛 값(`100num`·`addsub`)은 그대로 정적 길을 탄다.
- **아이별 학년 범위 `CHILD_GRADES`**: 민서 `1-1`~`2-2`, 민수 `2-1`~`6-2`. 고르는 목록은 `unitsForChild(units, child)`로 거른다(부모 진도판 두 탭, 민수 골라 담기). 민수 두루 복습도 `2-1`부터다. 이미 저장된 범위 밖 열쇠는 막지 않고 그대로 출제한다.
- **출제 `buildQuest({ child: 'minseo' })`**: §3의 4+1과 같고 다음만 다르다.
  - `targetChild: 'minseo'`, 생성기(§8)를 쓰지 않고 노션 퀴즈만 낸다.
  - 맛보기는 `2-2`를 넘지 않는다(넘으면 담은 단원에서 한 문제 더, 맛보기 표시 없음).
  - `audioText`·`audioLang: 'ko'`·`autoRead: true`를 붙여 문제가 뜨면 읽어 주고 「소리 듣기」 버튼도 보인다. 오답 큐는 `autoRead`를 저장하지 않으므로 4번에 꺼낼 때 다시 붙인다. 보기는 읽지 않는다.
- **읽는 말 `speechText`**: 음성 정리에서 지워지는 `+ − × = □ ○`를 말로 바꾼다. 질문에 「읽」이 있으면 기호 읽는 법을 묻는 문제로 보고 답이 새지 않게 「기호」라고만 읽는다. 자동 읽기 문항은 짧은 글이 녹음 음성으로 바뀌지 않게 `skipPreset`을 켠다(다른 문항은 그대로).
- **범위 밖**: 출격 전 고르기 화면(§7)과 두루 복습은 민수만 쓴다. 로비 「5분」은 국어·영어만 고르므로 민서 수학은 `monster_lab.html` 큰 버튼·과목 서랍·오늘의 길로 들어간다.
- **노션 자료 (2026-12-23)**: 민서 범위 23단원·276제(단원마다 12제, 보기 3개)로 1-1~2-2의 모든 단원이 있다. 1-2의 1·2·4·6단원(`scripts/data/curriculum/math_1-2_{1,2,4,6}.json`)은 5분 퀘스트에서만 나오고 탐험관 화면에는 퀴즈 탭이 없다. 2-2의 2단원(`math_2-2_2.json`, 곱셈구구 12제)도 5분 퀘스트에서만 나온다(`gugudan.html`의 퀴즈 탭은 화면이 스스로 만드는 문제라 이 자료를 쓰지 않는다). 단원 내용은 2단원 = 세 수의 계산·10 만들기(2024학년도 학교 평가계획으로 확인), 4단원 = 십몇이 되는 덧셈·십몇에서 빼기, 6단원 = 받아올림·받아내림 없는 두 자리 수(추정, 교과서 확인 전). 퀴즈를 등록하면 코드 수정 없이 나타나며, 모든 단원을 채우지 않고 필요한 단원만 등록한다(사용자 결정).
- **시험**: `tests/minseo-math-units.test.mjs`.
