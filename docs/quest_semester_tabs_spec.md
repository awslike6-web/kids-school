# 5분 퀘스트 부모 진도판 학기 버튼 — 노션 자료에서 만들기

> 2026-12-10~. 관련: [`quest_math_units_spec.md`](quest_math_units_spec.md)(수학은 따로 학년 탭 피커), [`quest_lesson_spec.md`](quest_lesson_spec.md).
> 위험도 L2 (`kids/subjects/quest/`). 설계 교차 검토(카본·네온) → 초안(agy) → 시험·화면 → diff 검토(카본).

## 0. 왜

- 부모 진도판(monster_lab.html 「부모 진도 관리판」)의 학기 버튼이 HTML에 박혀 있다: 민수 `5-2 · 5-1 · 지혜반 · 전체`, 민서 `1-2 · 1-1 · 기초 · 전체`.
- 칩이 어느 학기 칸에 보일지(`data-sem`)는 `parent_unit_chips.js semTypeOf`가 정한다. 5-1·5-2·1-1·1-2를 글자로 가정하고, 학년이 없으면 **단원 이름 숫자가 6 이하면 5-1**로 추정한다(사람용 글 해석 — 공부방 헌법 §8-5 위반).
- 그래서 민수가 6학년이 되어 6-1 어휘를 등록하면 6-1 버튼이 없고, 그 단원은 「전체」 안에서만 다른 학기와 섞여 보인다. 민서 2-1도 같다.
- 복습 스위치 「1학기(5-1) 복습 단어 함께 섞기」·「1-1학기 및 기초 낱말 복습 풀」도 5-1·1-1에 박혀 있고, 출제쪽 `quest_notion_synth.js` 학기 거르기도 `5-1·5-2·1-1·1-2`만 안다(영어는 단원 숫자 ≤6이면 1학기로 추정).

노션 VOCA_DB 실제 `학년` 값(2026-12-10 조회, 2,335행): 민수 `5-1`·`5-2`·`지혜`(영어 `5-1/지혜` 겹침 있음), 민서 `1-1`·`1-2`·`기초`, 학생 `공통` 행은 사회 `5-2`·수학 여러 학년. **`학년`이 빈 행은 없다.**

## 1. 바꾸는 것 (요약)

1. 학기 버튼을 **지금 그려진 칩 중 그 아이 몫(학생칸에 이름이 있는 행)의 학년에서** 만든다: 학년(`N-N`) 버튼은 오름차순, 그다음 특별 버튼(민수 `지혜반`, 민서 `기초`)은 해당 칩이 있을 때만, 맨 끝 `전체`. 저장된 현재 학기는 칩이 없어도 버튼으로 넣는다.
2. 칩 분류(`semTypeOf`)는 **`학년` 칸만** 본다. 단원 이름 해석 없음.
3. 복습 스위치는 「직전 학기」로 일반화한다(5-2 → 5-1, 6-1 → 5-2, 1-2 → 1-1). 스위치 글자도 현재 학기에 맞춰 바뀐다. 저장 키(`includeReviewSem1`)는 그대로 둔다(기존 설정 호환). 직전 학기 어휘가 없는 과목은 복습을 건너뛴다(현재 학기 어휘에 「누적 복습」 머리표가 붙지 않게).
4. 출제쪽 학기 거르기(`quest_notion_synth.js` `semesterScope`)를 일반 `N-N`으로: `학년`에 그 학기가 있는 행만. 영어 숫자 추정 삭제.
5. 수학(민수)은 이미 학년 탭 피커가 있으니 이번 범위 밖. 민수 수학 정적 칩(`division`·`fraction`, `data-sem="5-2"`)은 지금처럼 학기 버튼에 따라 보이고 숨는다.

## 2. 계약

학기 꼴은 **`/^[1-6]-[12]$/` 하나로 통일**한다(이하 「학기 값」). 모든 순수 함수는 입력을 `String(v == null ? '' : v).trim()`으로 다듬고, 이상한 입력에 예외 없이 빈 결과(`''`·`null`·`false`)를 낸다.

### 2-1. 칩 분류 `semTypeOf(child, r, stage)` → 쉼표로 이은 글자 (`data-sem`)

`gList` = `r.grades`(배열) 또는 `[r.grade]`, 각 원소 다듬기, 빈 값·`공통` 제외. **`stage`·`r.wordType`은 쓰지 않는다**(헌법 §8-5. 2026-12-10 자료 확인: `지혜` 어휘유형·단원명 행은 모두 `학년`에 `지혜`가 있음).

| 조건 (원소 일치) | 결과에 넣는 값 |
| :--- | :--- |
| 학기 값인 원소 | 그 값들 (나온 순서) |
| 원소가 `지혜` 또는 `지혜반` | `jihye` |
| 원소가 `기초` | 아이2: `basic`, `*` (모든 학년 버튼에서도 보임 — 지금 동작 유지) · 아이1: `basic`만 |
| 위에 하나도 없음 | `''` (모든 버튼에서 보임) |

결과는 중복 없이. 예: `['5-1','지혜']` → `'5-1,jihye'`; `['5-1','5-2']` → `'5-1,5-2'`; 아이2 `['기초']` → `'basic,*'`; `['6-1']` → `'6-1'`; `[]`·`['공통']` → `''`.

### 2-1a. 칩에 싣는 두 속성 (`renderSubjectChips`·`collectNotionUnits`)

- `collectNotionUnits`는 단원 항목마다 `semType`(위 함수)과 함께 **`own`**(그 행의 `학생`에 그 아이 이름이 **정확히** 들어 있으면 참. 학생칸이 비었거나 `공통`만이면 거짓)을 싣는다.
- `renderSubjectChips`는 같은 `(과목, 단원)`의 모든 항목을 합쳐 칩 하나를 만든다(지금처럼 단원당 칩 1개):
  - `data-sem` = 모든 항목 `semType` 합집합(쉼표, 중복 없음).
  - `data-sem-own` = `own`인 항목들의 `semType` 합집합(없으면 `''`).
- 기존 `item.semType || '5-2'` 같은 **기본값 덮어쓰기는 모두 지운다**(빈 글자는 빈 글자 그대로).
- 아이2 정적 뼈대 칩(`BASE_UNITS.minseo`)은 그 아이 몫이라 `data-sem` = `data-sem-own` = 지금 `sem` 값(그림 낱말·여러가지 모양이 1-1 버튼을 지킨다).
- 아이1 비상용 뼈대 칩(노션 행이 없는 과목에만 나옴, 모두 `5-2` 고정값)은 `data-sem-own=''` — 진급 뒤 낡은 5-2 버튼을 붙잡지 않게.
- **민수 수학 칩(정적·노션 모두)은 `data-sem-own=''`** — 수학은 학년 피커가 따로 있고, 노션 수학 개념 행이 1~6학년이라 버튼이 넘친다(2026-12-10 화면 확인에서 발견).

### 2-2. 보임 판정 `isChipVisible(dataSem, sem)`

`sem === 'all'` → 참. `dataSem`을 쉼표로 나눠 다듬고 빈 값 뺀 목록이 비었으면 참. 목록에 `sem` 또는 `*`가 있으면 참. 아니면 거짓. `null`·숫자 입력도 예외 없이.

### 2-3. 버튼 목록 `semesterTabs(child, ownLists, current)`

- `ownLists`: 그 아이 설정 영역 안 `.parent-chip`들의 **`data-sem-own`** 배열(숨겨진 칩 포함). 학생칸이 빈 행·`공통` 행·민수 수학 칩은 버튼을 만들지 못한다 → 아이2 판에 5학년 버튼이 생기지 않고(그 칩은 「전체」에서만 보임), 민수 수학 칩이 1~6학년 버튼을 만들거나 6학년 뒤에도 5-2 버튼을 붙잡지 않는다.
- 결과 `[{ sem, label }]` 순서: ① 학기 값(`ownLists`에 있거나 `current`가 학기 값이면 포함) 문자열 오름차순 → ② 특별: 아이1 `jihye`(라벨 `지혜반`), 아이2 `basic`(라벨 `기초`) — `ownLists`에 있거나 `current`가 그 값일 때 → ③ `{ sem: 'all', label: '전체' }` 항상.
- **지금 학기와 다음 학기 (2026-12-27)**: 진도판이 `ownLists`에 `ChildGrade.semester(아이)`와 그다음 학기를 더해 넘긴다 → 6-1·2-1 어휘를 등록하기 전에도 버튼이 있다.
- `*`·빈 값·다른 아이의 특별 값(아이2의 `jihye`, 아이1의 `basic`)은 버튼이 아니다.

### 2-3a. 실제로 쓰는 학기 `effectiveSemester(tabs, current)`

`current`가 `tabs`의 `sem` 중 하나면 그대로, 아니면 `'all'`. 컨트롤러는 칩 보임·버튼 켜짐·설명 줄 모두 이 값으로 한다(저장값은 바꾸지 않음).

### 2-4. 직전 학기 `prevQuestSemester(sem)` — **엔진(`quest_engine.js`)에 한 벌만**

학기 값만: `N-2` → `N-1`, `N-1` → `(N-1)-2` (N≥2), `1-1` → `null`. 그 밖 → `null`. `window.prevQuestSemester`로 공개. 칩 모듈의 `prevSemester`는 `window.prevQuestSemester`를 부르기만 한다(없으면 `null`). monster_lab.html은 엔진을 칩 모듈보다 먼저 싣는다(지금 그대로).

### 2-5. 학기 설명 줄 `semesterDesc(sem)`

학기 값 → `${sem}학기 집중`, `jihye` → `지혜반 집중`, `basic` → `기초·파닉스 집중`, `all` → `전체 단원 펼침`, 그 밖 → 그대로.

### 2-5a. 복습 스위치 글자 `reviewSwitchText(child, sem)` → `{ enabled, label, desc }`

`prev = prevSemester(sem)`.
- `prev` 있음: `enabled: true`, 라벨 아이1 `직전 학기(${prev}) 복습 단어 함께 섞기` · 아이2 `직전 학기(${prev}) 낱말 복습 함께 섞기`, 설명 `4번 오답/복습 문제에 ${prev}학기 어휘를 함께 불러옵니다.`
- `prev` 없음: `enabled: false`, 라벨 `직전 학기 복습 없음`, 설명 `5-2처럼 2학기나 6-1처럼 새 학년 학기를 고르면 켤 수 있어요.`
- 아이2 「기초 낱말」 문구는 뺀다(엔진은 직전 학기 행만 부른다).

### 2-6. 화면 그리기 `renderSemesterTabs(o)` (칩 모듈)

`o = { container, child, tabs, current, onPick(sem) }` (`current`는 2-3a 값). `container`를 비우고 탭마다 `<button type="button" data-sem="…" aria-pressed="true|false">`. 글자: 켜진 버튼은 `✓ ` + 라벨, 나머지는 라벨. 클래스: `py-1.5 px-1.5 rounded-xl text-xs font-bold text-center border transition-all flex-1 min-w-[22%]` + 켜짐(아이2 `bg-pink-500 text-white border-pink-400 shadow-sm font-black`, 아이1 `bg-neon-cyan text-lab-bg border-neon-cyan shadow-sm font-black`) / 꺼짐(`bg-lab-bg/80 text-gray-400 border-lab-card-border hover:text-white`). 그릇은 HTML에서 `flex flex-wrap gap-1.5`(버튼 수와 상관없이 줄을 채움).

### 2-7. 컨트롤러(`parent_progress_controller.js`)

- `renderParentProgressChips`의 아이2·아이1 두 덩어리(버튼 색칠·설명 줄·칩 보임)를 아이별 공통 함수 하나로 합친다: ① 영역 안 `.parent-chip`의 `data-sem-own` 모으기 → `semesterTabs` → `effectiveSemester` ② `renderSemesterTabs`(`onPick: sem => setParentSemester(child, sem)`) ③ 설명 줄 `semesterDesc` ④ 칩마다 `isChipVisible(data-sem, 실제 학기)` + 지금의 선택 색칠(아이별 색·선택 판정은 지금 코드 그대로) ⑤ 복습 스위치: `reviewSwitchText` → 라벨·설명 글자, `checkbox.disabled = !enabled`, `checkbox.checked = enabled && 저장값`(저장값은 그대로 둠).
- 노션 캐시가 늦게 와서 칩을 다시 그리는 경로(`refreshNotionUnitsOnce` → `syncDynamicUnitChips` → `renderParentProgressChips`)는 지금 순서 그대로(칩 먼저, 버튼 나중).
- 이 파일은 757줄(상한 800). **줄 수가 늘면 안 된다** — 두 덩어리를 합쳐 줄이고, 글자 조립은 칩 모듈 순수 함수로.

### 2-8. 출제쪽

- `quest_engine.js`: `prevQuestSemester` 정의·공개. 아이1 복습: `const prev = prevQuestSemester(parentSettings.semester); if (parentSettings.includeReviewSem1 && prev) { … semesterScope: prev, strictScope: true … 머리표 [${prev} 누적 복습 🔄] } else if (parentSettings.includeJihye) { 지금 그대로 }`. 아이2 복습도 같은 꼴(`prev`, `strictScope: true`, 머리표 `[${prev} 누적 복습 🔄]`). 학기 값을 쓰는 다른 호출은 없다.
- `quest_notion_synth.js` 학기 거르기(`requestedScope`, `gList` 원소 다듬어 **일치**):
  - `jihye` → 원소 `지혜`·`지혜반`. (`stage`·`wordType` 검사 삭제)
  - `basic` → 원소 `기초`.
  - 학기 값 → 원소가 그 값.
  - 그 밖(`all` 등) → 거르지 않음. 영어 단원 숫자 추정 삭제.
  - 걸러서 0개: `options.strictScope`가 참이면 **빈 배열 반환**(복습 건너뜀), 아니면 지금처럼 거르지 않음.

### 2-9. HTML(`monster_lab.html`)

- `#minsuSemesterTabGroup`·`#minseoSemesterTabGroup` 안의 박힌 버튼을 지우고 빈 그릇만(`class="flex flex-wrap gap-1.5"`).
- 복습 스위치 글자 줄에 id: `#labelMinsuReviewSem1`·`#descMinsuReviewSem1`, `#labelMinseoReviewSem1`·`#descMinseoReviewSem1`. 처음 글자는 지금 5-2·1-2 기준 문구(스크립트가 곧 덮어씀).
- 엔진 → 합성기 → 칩 모듈 싣는 순서는 그대로.

## 3. 바꾸지 않는 것

- 설정 저장 모양(`semester` 문자열, `includeReviewSem1`·`includeJihye`), 기본값(민수 `5-2`, 민서 `1-2`).
- `quest-mastery.js selectUnitItems`의 학기 거르기(이미 `학년` 원소 일치, 3개 미만이면 거르지 않음). 2026-12-27부터 여러 단원 묶음도 단원마다 같은 기준으로 거른다(5-1 L1과 6-1 L1 섞임 방지). 4+1 판 `buildVocaQuestionsFromNotion`의 단원 낱말도 고른 학기 것이 2개 이상이면 그것만 쓴다.
- 수학 피커(`renderMathUnitPicker`)와 민수 수학 정적 칩.
- 노션 스키마·자료.

## 4. 시험 (`tests/parent-semester-tabs.test.mjs`, 노션 미접속)

1. `semTypeOf`: §2-1 예 전부 + `[센터 5-1]` 단원명·학년 `5-2` → `'5-2'`, 학년 없음 → `''`, `wordType`만 지혜 → 지혜 아님, `['지혜','지혜']` 중복 없음, `grade` 하나 꼴.
2. `isChipVisible`: `all`, 빈 글자, `null`, `'5-1,jihye'`(5-1·jihye 참, 5-2 거짓), `'basic,*'`(1-2 참), `'5-1'`과 `'15-1'` 구분.
3. `semesterTabs`·`effectiveSemester`: 아이1 own `['5-2','5-1,jihye','5-1,5-2','']` 현재 `5-2` → `5-1,5-2,지혜반,전체`; 현재 `6-1` → `6-1` 버튼 추가; 지혜 없으면 지혜반 없음; 아이2 own `['1-2','basic,*','1-1']` → `1-1,1-2,기초,전체`; 아이2의 `jihye`·아이1의 `basic`은 버튼 아님; 이상한 현재값 → 버튼 없음·`effectiveSemester` = `all`.
4. `prevQuestSemester`(엔진)·칩 `prevSemester`(위임): `5-2→5-1`, `6-1→5-2`, `1-2→1-1`, `2-1→1-2`, `1-1·all·jihye·0-2·5-3·7-1·null → null`.
5. `semesterDesc`, `reviewSwitchText`(prev 있음/없음, 아이별 문구).
6. `collectNotionUnits`+`renderSubjectChips`(가짜 DOM): 학생칸 빈 영어 행·`공통` 행은 `data-sem`에는 들어가고 `data-sem-own`에는 안 들어감; 같은 단원 두 행(5-1·5-2)이 칩 하나에 `data-sem="5-1,5-2"`로 합쳐짐; 학년 없는 행은 `data-sem=""`(5-2로 덮어쓰지 않음); 아이2 그림 낱말 뼈대 칩 `data-sem-own="1-1,basic"`; 아이1 수학 칩(정적·노션)은 `data-sem-own=""`.
7. 출제쪽 거르기: `6-1` 원소 일치, `5-1`이 `15-1`에 안 걸림, 영어 `L3`·`5-2`는 `5-1`에 안 들어감, `jihye`·`basic` 원소 일치, 0개면 기본은 거르지 않음·`strictScope`면 빈 배열, 학년 원소 공백 다듬기.
8. 엔진 소스: `semesterScope: '5-1'`·`'1-1'` 고정 호출 없음, 복습 분기가 `includeReviewSem1 && prev` 꼴.
9. HTML: 두 학기 그릇에 박힌 `data-sem` 버튼 없음, 복습 스위치 id 4개. 컨트롤러 줄 수 ≤ 757. 칩 모듈에 단원 숫자 학기 추정 없음.

## 5. 변경 이력

- 2026-12-10 첫 판. 설계 교차 검토(카본·네온, 직교 질문), 초안 네온 medium, diff 검토 카본. 375px 화면에서 실제 어휘 2,335행 보관본으로 확인: 아이1 `5-1·✓5-2·(6-1)·지혜반·전체`(6-1 행을 넣으면 버튼이 저절로 생김), 아이2 `1-1·✓1-2·기초·전체`, 아이2 1-1에서 복습 스위치 꺼짐.
- 화면 확인에서 발견: 노션 수학 개념 행(1~6학년)이 아이1에게 1-2~3-2 버튼을 만들었다 → 아이1 수학 칩은 `data-sem-own=''`(§2-1a).
- diff 검토(카본) 반영: 아이1 비상 뼈대 칩 own 비움, `기초`의 `*`(상시 노출)는 아이2 판에서만, 엔진 복습 분기는 저장 학기가 없으면 화면과 같은 기본 학기(`1-2`·`5-2`)로 직전 학기를 계산. 허용 밖 학기값 + `strictScope` 지적은 그런 호출이 없어 그대로(§2-8).
