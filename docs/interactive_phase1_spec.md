# 인터랙티브 1차: 과학 실험실 보상 연결 + 수학 탐험관 진도 저장 명세

> 2026-12-18 시작. 상태: **구현 끝 (네온 설계 검토 2회, 구현 검토 2회 반영)**. 노션 실제 지급은 아직 눌러 보지 않았다(§6).
> 위험도: 경로 규칙으로는 L2가 아니지만(`kids/core/`를 고치지 않음) 보상·저장을 바꾸므로 **L2로 다룬다** — 설계 검토 2회, 구현 diff 교차 검토 1회, 폰 크기 화면 확인.

## 0. 왜

| 지금 | 확인한 것 (2026-12-18) |
| :--- | :--- |
| 과학 실험실 15곳이 「+5💎 획득!」이라고 하지만 지갑에 들어가지 않는다 | 화면이 보상 엔진을 싣지 않고 기기 글자 `min_science_gems`·`minmin_gems`만 올림. 전도 실험실 정답 클릭 때 노션 쓰기 0건 |
| 실험실 퀴즈는 틀려도 맞아도 기록이 없다 | `LearningLog`가 실리지 않음 |
| 실험실 11곳에서 틀리면 버저음이 난다 | 220Hz 톱니파. 민수 원칙(실패 회피가 큼, 경고음 금지)과 어긋남 |
| 수학 탐험관 57곳의 「마친 관 ✅」이 새로고침하면 0이 된다 | `doneMap`이 메모리에만 있음 |
| 퀴즈가 12문제(묶음 단원은 더 많음)를 한 줄로 내고, 중간에 나가면 1번부터다 | `state.idx`가 메모리에만 있음 |

**사용자 결정 (2026-12-18)**: 그동안 못 받은 실험실 보석은 **소급하지 않는다**. 과학은 민수만 하고 거의 하지 않았다.

## 1. 하지 않는 것

- 보상 계산식·일일 상한(과목당 100)·레벨 규칙, `kids/core/` 파일, 노션 스키마.
- 진도의 노션 저장. 1차는 **그 기기 안에서만** 이어진다(폰에서 마친 관이 태블릿에 보이지 않음).
- 관 **안쪽** 진행(한 관의 3번째 문제까지 풀었다) 저장. 관 단위까지만.
- 퀴즈 힌트가 해설을 그대로 보여 주는 문제(답이 드러남), 오답별 힌트 → 피드백 차수에서.
- 같은 가짜 보석 화면 `fractions_training`·`math_voca` → §8 다음 후보.
- 「오늘의 길」 완료 신호 추가. 실험실 퀴즈는 1문제, 탐험관 한 판은 4문제라 2번 정거장(공부)을 켜기에는 짧다. 4번 정거장은 파사드가 싣는 체류 30초 판정이 과목에 맞게 이미 처리한다(실험실도 §2-1로 파사드가 실리면 자동으로 됨).

## 2. 과학 실험실 15곳

### 2-1. 싣는 것
- 15곳 모두 아래를 **자기 스크립트보다 먼저**, 다른 과학 화면과 같은 순서로 싣는다: `../../config.js` → `js/science_lab_finish.js`(새 파일, 과목 이름을 먼저 정함) → `../../core/notion-helper.js`(보상·문항기록·측정기·시간표 부스트·오늘의 길을 함께 부름) → `fairy-config` → `fairy-tts` → `fairy-settings-catalog` → `fairy-engine`.
- 뒤쪽의 `study-activity.js` 태그는 뺀다(파사드가 이미 싣고, 같은 주소면 다시 싣지 않지만 HTML 태그는 막지 못함). `video-unit.js`는 그대로 둔다.
- `core.js`는 싣지 않는다(`lobby` 링크 처리·방 초기화·다이어리까지 실려 무겁고, 실험실에는 방 초기화 함수가 없음).
- 이름 충돌: 2026-12-18 검사에서 실험실 최상위 이름과 공통 부품 이름이 겹치는 것 0개.

### 2-2. 새 파일 `kids/subjects/science/js/science_lab_finish.js` (전역 `window.ScienceLabFinish`, IIFE)

```
window.currentSubject = '과학' (비어 있을 때만)

open({ labId, part = 0 }) → q          // 문항 하나. LearningLog 키 s:sci-lab-<labId>:<part>
                                       // LearningLog는 wrong·right가 처음 불릴 때 찾는다(파사드가 늦게 실려도 기록됨)
  q.wrong(고른 글자)                    // fairyEncourage + 기록
  q.right()                            // 기록 done. 소리는 내지 않음
finish({ labId, gems }) → Promise<'first' | 'again' | 'guest' | 'parent' | 'retry'>
finishWithNote({ labId, gems }, box)   // finish + 결과 글 한 줄 (noteText(result))
blankQuiz({ labId, gems, answer, slot, explain, hint, chime })  // 2단원 한 문장 퀴즈 4곳
isCleared(labId) → bool · lockKey(labId)
```

- **마침 열쇠** (`u2_`로 시작하는 이름표는 `u3_`를 덧붙이지 않게 열쇠 만들기를 이 부품으로 옮긴다): 3·4단원은 지금 이름 그대로(`minmin_sci_u3_<id>_cleared`, `minmin_sci_u4_lab1~5_cleared`; `science.html`의 ✅가 읽음). 2단원은 새로 `minmin_sci_u2_<cloud|wind|dew_fog|hygrometer|airmass>_cleared`. 값은 `'true'`. 민서(`daughter`)로 들어왔을 때만 끝에 `_daughter`를 붙인다 — 과학은 민수만 하지만, 민서가 눌러 본 것이 민수 몫을 잠그지 않게 한다. `science.html`의 ✅는 지금처럼 민수 열쇠만 본다.
- **`finish` 규칙** (위에서부터 먼저 맞는 것):
  1. 부모 이름(`아빠·엄마·어른·admin`)으로 들어왔으면 `'parent'`: 열쇠를 쓰지 않고 지급도 안 함. 지금은 부모가 먼저 풀면 아이 몫이 잠긴다.
  2. 열쇠가 이미 있으면 `'again'`: 지급 안 함. **이미 마친 실험실은 소급하지 않으므로** 예전에 잠긴 열쇠도 그대로 유효하다.
  3. `currentUser`가 `son`·`daughter`가 아니면 `'guest'`: 지급 안 함. 보상 엔진은 `son`이 아니면 모두 민서로 치기 때문이다.
  4. 보상 함수 `grantRewardAndShowUI`가 실릴 때까지 최대 5초 기다린다. 안 실리면 `'retry'`: 열쇠를 쓰지 않는다(다음에 다시 풀면 받음). **기다린 뒤에는 1~3을 다시 본다**(그사이 다른 탭에서 마쳤거나 사람이 바뀌었을 수 있음).
  5. 열쇠를 **먼저** 쓰고 `grantRewardAndShowUI(gems, false)`을 부른다. 결과가 거짓인데 `window.MinminRewardGrant`도 없으면(지급 모듈이 못 실림) 열쇠를 지우고 `'retry'`. 그 밖의 거짓(일일 상한, 연결 실패로 대기열에 들어감)은 열쇠를 남긴다 — 대기열이 나중에 넣고, 상한이면 다른 화면과 똑같이 그날 몫은 없다.
  - 같은 화면에서 두 번 불려도 한 번만 지급(진행 중 Promise를 돌려줌).
- **금액은 지금 화면에 적힌 그대로**: 3·4단원 5, 구름·바람·이슬안개·습도 1, 기단은 5문제를 모두 마쳤을 때 5(문제마다 오르던 1은 뺀다 — 위 숫자판에만 있던 값).
- **문구**: 화면 글에서 「+N💎 획득」을 뺀다. 실제로 들어간 양은 보상 엔진의 위쪽 말풍선이 알려 준다(상한·대기열 안내도 그쪽이 함). 정답을 누르면 **지급을 기다리지 않고 바로** 보기를 모두 잠그고 「🎉 정답이에요!」와 해설을 보인 뒤, `finish` 결과가 오면 덧붙인다:

| 결과 | 덧붙이는 글 |
| :--- | :--- |
| first | 이 실험실을 마쳤어요 ✅ |
| again · parent · guest | (없음) |
| retry | 보석은 인터넷이 될 때 다시 풀면 들어와요. |

### 2-3. 기록
- 화면을 열 때 이미 마친 실험실이면 **기록하지 않는다**(정답이 미리 보여 거짓 정답이 쌓임).
- 문항키 `s:sci-lab-<labId>:<번호>`. 기단만 0~4, 나머지는 0. `finish` 뒤 `LearningLog.flush()`.
- 답을 누른 순간에도 `LearningLog`가 없으면 그 문항 기록만 건너뛰고 화면은 그대로 간다. 부모 이름일 때 기록을 막는 일은 `LearningLog`가 이미 한다.

### 2-4. 오답 (에러리스)
- 버저음(`playWrongBuzzer`, 기단 392줄 톱니파)을 없애고 `fairyEncourage()`. 구름 펌프음과 장마전선 천둥음 톱니파는 실험 소리라 둔다.
- 고른 보기는 빨간색·흔들림 대신 **흐리게 끄고**(`disabled`) 남은 보기로 다시 고른다.
- 기단 퀴즈: 지금은 틀리면 정답을 바로 공개하고 넘어간다. 다른 실험실처럼 **맞을 때까지 다시 고르기**로 바꾸고, 빨간 글상자와 「정답은 N번입니다」를 없앤다.
- 맞히는 즉시 `fairyPraise()`, 이어서 결과가 `first`면 `fairyReward()`. 요정 부품이 없을 때만 지금 화음(`playSuccessFanfare`·`playCorrectChime`)을 쓴다.

### 2-5. 가짜 보석 정리
- 15곳의 위쪽 `#gemCount` 숫자판을 없앤다. 지갑과 다른 숫자이고, 실제 지갑 값을 보여 주려면 노션 조회가 하나 더 든다.
- `min_science_gems`는 읽기·쓰기를 모두 없앤다. 기기에 남은 값은 지우지 않는다. `minmin_gems`는 수학 화면 2곳이 쓰므로 과학 쪽 쓰기만 없앤다.
- `science_u3_engine.js`의 `grantLabReward`·`getCurrentGems`·`updateGemDisplay`·`playWrongBuzzer`는 `setupQuiz` 밖에서 쓰는 곳이 없으므로 지운다.

### 2-6. 실험실 이름표

| 화면 | labId | 보석 |
| :--- | :--- | :--- |
| cloud · wind · dew_fog · hygrometer | `u2_cloud` · `u2_wind` · `u2_dew_fog` · `u2_hygrometer` | 1 |
| season_airmass | `u2_airmass` | 5 |
| thermometer · conduction · liquid_convection · gas_convection · insulation | `thermometer` · `conduction` · `convection` · `gas_convection` · `insulation` | 5 |
| acid_indicator · acid_reaction · acid_mix (6-1 1단원) | `u61_1_indicator` · `u61_1_reaction` · `u61_1_mix` | 5 |
| wind_turbine · resource_finite · renewable_energy · energy_efficiency · eco_house | `u4_lab1`~`u4_lab5` | 5 |

- 새 학기 단원의 이름표는 `u{학년}{학기}_{단원}_{이름}` 꼴로 짓는다(`u61_1_` = 6-1 1단원). 이 꼴과 `u2_`·`u4_`가 아닌 이름표는 예전처럼 `u3_`가 붙는다.
- `science.html`의 2단원 카드에도 `doneKey`를 넣어 ✅가 보이게 한다.

## 3. 수학 탐험관 진도 (57곳)

공용 틀 `math_explorer-shell.js`의 `mount`를 쓰는 56곳과, 따로 만든 5-2 「합동과 대칭」 1곳.

### 3-1. 저장 꼴
- 열쇠 `math_<key>_progress_<minsu|minseo>` 하나:

```
{ "v": 1,
  "done":  { "<관 이름표>": "2026-12-18" },              // 처음 마친 날. 계속 남음
  "today": { "d": "2026-12-18", "labs": ["<관 이름표>"], "q": ["<문항 id>"], "bonus": ["all"] },  // 날짜가 바뀌면 새로
  "quiz":  { "solved": ["<문항 id>"], "laps": 0 } }     // laps = 처음부터 다시 누른 횟수
```

- 관 이름표 = `lab.id || lab.title`. 한 화면에 같은 제목이 있으면 뒤의 것에 `#번호`를 붙인다. 순번을 쓰지 않는 까닭: 관을 가운데 끼워 넣어도 ✅가 밀리지 않는다. 제목을 고치면 그 관의 ✅만 사라진다.
- 날짜는 틀에 있는 `localDateKey()`(`toISOString` 금지).
- 깨진 값·모르는 `v`는 빈 값으로 본다. 쓰기 직전에 다시 읽어 합친 뒤 쓴다(탭 두 개에서 서로 지우지 않게). 단 저장된 `laps`가 내 것보다 크면 다른 탭이 새 바퀴를 시작한 것이므로 `solved`는 합치지 않고 저장된 쪽을 따른다. 저장 실패는 조용히 넘어간다.
- 누구의 진도인가: `currentUser`가 `son`이면 minsu, `daughter`면 minseo(보상 엔진과 같은 기준). 둘 다 아니면 저장과 지급 없이 화면 안에서만 센다(지금은 진도는 민수, 보석은 민서로 엇갈림).
- 부모 이름으로 들어왔으면 저장된 진도를 **읽되 쓰지 않는다**. 화면 안의 사본은 그대로 바뀌어 [다음 4문제]와 [처음부터 다시]가 부모에게도 동작한다. 완주 +5를 받았다는 표시도 옛 열쇠 `math_<key>_allclear_…` 대신 이 진도 안 `today.bonus`에 두어 부모가 완주해도 아이의 그날 +5가 사라지지 않는다.

### 3-2. 부품
- `math_explorer-shell.js`에 `openProgress({ key, labs, storage?, now? })`를 만들고 `MathExplorer.openProgress`로 내놓는다. 새 파일로 나누면 화면 57곳의 태그를 모두 고쳐야 해서 틀 안에 둔다(507줄 → 580줄).
- 합동과 대칭은 이 틀 파일을 추가로 싣고 같은 함수를 쓴다(`key: 'cs'`). 틀 파일은 싣기만 해서는 화면을 건드리지 않는다.

```
progress.tags · isLabDone(번호) · doneCount() · firstOpen()   // 지금 화면의 관만 센다(제목이 바뀐 옛 관은 세지 않음)
progress.markLab(번호)   → 이번 관으로 모두 마쳤나 (보석 1개 지급까지)
progress.payBonus()      → 'paid' | 'already' | 'skip'  (완주 창 글은 MathExplorer.bonusText)
progress.solved() → [문항 id] · markQuestion(id) · newLap()   // 지급이 시작되지 못하면 오늘 표시는 안에서 되돌린다
```

### 3-3. 관을 마쳤을 때
- **✅와 진도 막대**는 저장된 `done`으로 그린다(화면을 열 때부터).
- **보석 1개**는 관마다 **하루 한 번**(`today.labs`). 지금은 새로고침하면 다시 받는다.
- **지급 순서** (관·문항·완주 +5 모두): 보상 함수가 아직 안 실렸으면 오늘 표시를 남기지 않는다(다시 하면 받음). 부른 뒤 결과가 거짓이고 `window.MinminRewardGrant`도 없으면 표시를 되돌린다. 상한·대기열로 인한 거짓은 그대로 둔다. ✅는 지급과 상관없이 남는다.
- **완주 창과 +5**는 ① 이번 관으로 `done`이 다 찼을 때, 또는 ② 이번 관으로 `today.labs`가 다 찼을 때. +5는 지금처럼 하루 한 번. 여러 날에 나눠 마쳐도 완주가 되고, 다 마친 뒤에도 하루에 전부 다시 풀면 또 받는다.
- **`ctx.isDone()`은 「이번에 연 화면에서 마쳤나」 그대로 둔다.** 수학 파일 25개(공용 사다리 포함)가 이 값으로 「더 풀기」 모드를 정하는데, 저장된 ✅로 바꾸면 다음 날 처음부터 더 풀기로 열려 마침 신호(`ctx.complete`)가 다시 오지 않는다.

### 3-4. 다시 열 때 첫 관
- `rememberTab`을 켠 45곳은 지금처럼 마지막 관.
- 안 켠 11곳은 **아직 안 마친 첫 관**. 다 마쳤거나 저장이 없으면 1관.

### 3-5. 퀴즈 네 문제씩
- `MathExplorerQuiz.nextRound(list, solved)` (순수 함수): 안 푼 문항을 목록 순서대로 4개. **남은 것이 5개 이하면 전부**(1문제짜리 판을 만들지 않음). 12 → 4·4·4, 6 → 4·2, 5 → 5, 13 → 4·4·5.
- **판 목록은 시작할 때 정해 `state.round`에 고정**한다. 다시 계산하는 때는 문항을 처음 받았을 때, [다음 문제들 ▶], [처음부터 다시]뿐이다. 다시 그릴 때마다 계산하면 방금 푼 문제가 빠지면서 다음 문제를 건너뛴다.
- 맞히면 바로 `solved`에 넣고 아래 작은 글도 바로 바뀐다. [다음 문제]를 누르지 않고 다른 관을 다녀오면 다음 문제부터 나온다. 중간에 나갔다 와도 푼 문제는 다시 나오지 않는다.
- 화면: 「문제 2 / 4」, 아래 작은 글 「모두 12문제 중 5문제 풀었어요」(지금 목록에 있는 문항만 센다).
- 한 판 끝: 「4문제 끝! 여기서 쉬어도 좋아요」 + [다음 4문제 ▶](숫자 = 다음 판의 실제 길이). 전부 끝: 지금 글 + [처음부터 다시](`solved` 비움, `laps` +1).
- 소리 `ctx.finale()`은 **이번에 연 화면에서 문제를 풀어** 판이 끝났을 때만 판마다 한 번. 이미 다 푼 퀴즈를 다시 열면 소리 없이 끝 화면을 보인다. 문항이 0개면 지금의 `empty` 안내로 간다.
- 문항 보석 1개는 문항마다 **하루 한 번**(`today.q`). 판 보너스는 새로 만들지 않는다.
- 문항 id가 없으면 지금처럼 제목. 노션에서 문항이 지워지면 `solved`에 남아도 무시, 새로 생기면 안 푼 문항.
- `LearningLog.itemTracker`에는 전체 목록이 아니라 **그 판의 목록과 새 `session`**을 넘긴다.
- 합동과 대칭의 `CSQuiz`도 `nextRound`와 같은 저장을 쓴다.

## 4. 고치는 파일

| 파일 | 내용 |
| :--- | :--- |
| 새 `kids/subjects/science/js/science_lab_finish.js` | §2-2 |
| `kids/js/science_u3_engine.js` | `setupQuiz`가 새 부품을 부름, 가짜 보석·버저 제거 |
| 실험실 HTML 15, `js/science_{cloud,wind,season_airmass}_lab.js` | 태그, 숫자판 제거, 퀴즈 처리 |
| `kids/subjects/science/science.html` | 2단원 `doneKey` |
| `kids/subjects/math/js/math_explorer-shell.js`·`-quiz.js` | §3 |
| `congruence_symmetry.html`·`-main.js`·`-quiz.js` | 같은 저장 쓰기 |
| `docs/science_spec.md` §5·§7, `docs/learning_record_spec.md`(새 `s:sci-lab-`), `docs/math_spec.md`, `CORE_CATALOG.md` | 사실 갱신 |

## 5. 시험

1. 새 `tests/science-lab-finish.test.mjs`: `finish` 다섯 결과, 열쇠 먼저 쓰기, 모듈이 없을 때 열쇠 되돌림, 두 번 눌러도 지급 1회, 상한·대기열 거짓이면 열쇠 유지, 부모는 열쇠 안 씀, 민서 열쇠 분리, 5초 안에 실림·안 실림, 기다린 뒤 다시 검사, `LearningLog`가 늦게 실려도 기록, 과목이 `과학`, 문항키 꼴, 이미 마친 실험실은 기록 없음.
2. 실험실 15곳 HTML: 싣는 순서, `study-activity.js` 태그·`gemCount`·`min_science_gems`·`playWrongBuzzer`·기단 220Hz 톱니파 없음, 이름표(labId)와 `science.html`의 `doneKey`가 서로 맞음.
3. `tests/science-labs-split.test.mjs`: 지금 `min_science_gems`·`gemCount` 초기 읽기를 **꼭 하도록** 못 박은 부분을 「읽지 않음」으로 바꾼다. `tests/quiz-choices.test.mjs`의 기단 경우(틀리면 정답 번호를 바로 보여 줌)도 §2-4에 맞게 바꾼다. 나머지 검사는 그대로.
4. 새 `tests/math-explorer-progress.test.mjs`: 저장·다시 읽기, 날짜 넘어감, 깨진 값, 같은 제목, 두 탭 합치기, 부모는 쓰지 않지만 화면 안에서는 바뀜, 로그인 없음, `laps`가 다른 두 탭, 옛 제목이 남았을 때 완주, 보상 함수 없을 때 표시 되돌림, 완주 ①②, 보석 하루 한 번, `isDone` 뜻 유지, 첫 관 고르기.
5. `nextRound`: 문항 0·1·4·5·6·9·12·13·24, 중간까지 푼 상태(남은 5개·6개 경계), 사라진 문항, 다시 풀기. 화면 시험: 탭을 옮겼다 와도 판이 밀리지 않음, 다 푼 뒤 다시 열면 소리 없음, `itemTracker`에 판 목록과 새 `session`, `CSQuiz`도 같은 저장.
6. `node --test --test-concurrency=1 "tests/**/*.test.mjs"` 전체와 `python -X utf8 scripts/ci_local.py`.

## 6. 화면 확인 (쓰기 차단 서버, 375×812)

- 실험실: 3단원 1곳, 2단원 1곳, 기단. 오답 → 정답 → 말풍선 → 새로고침. 어두운 화면에서 말풍선이 읽히는지, 콘솔 오류 0.
- 탐험관: 민수 1곳, 민서 1곳, 합동과 대칭. 관 완료 → 새로고침 뒤 ✅, 퀴즈 4문제 → 나갔다 오기 → 이어짐.
- 실제 노션 지급은 사용자 승인 뒤 1건만 하고 되돌린다.

## 7. 나누어 올리기

1. 과학 실험실(§2) 2. 수학 탐험관(§3). 따로 커밋해 문제가 생기면 하나만 되돌린다. 진도와 퀴즈는 같은 저장을 써서 코드가 맞물리므로 나누지 않았다.

## 8. 다음 후보

- `math_voca`의 가짜 보석(`minmin_gems`) 연결(`fractions_training`은 2026-12-22 분수의 곱셈 탐험관에 합쳐 없어짐). 같은 방식이지만 문제마다 지급이라 하루 양을 따로 정해야 한다.
- 진도의 기기 간 이어짐(노션 저장).

## 9. 설계 검토 (2026-12-18, 네온 medium 2회)

- ① 데이터·저장·지급 8개 중 6개, ② 화면·조작·시험 8개 중 8개를 반영했다.
- 반영하지 않은 2개: 과목이 「사회」로 잡힌다는 지적은 보상 엔진이 **지급할 때** 과목을 읽고 체류 판정은 과목을 주소에서 찾으므로 일어나지 않는다(싣는 순서는 그래도 앞으로 옮김). 부모가 풀면 아이 기록에 섞인다는 지적은 `LearningLog.currentChild()`가 부모 이름에 `null`을 돌려주어 이미 막혀 있다.

## 10. 구현 검토와 화면 확인 (2026-12-18)

- **네온 medium 2회 (과학·수학)**: 15개 중 3개가 실제 버그라 고쳤다 — 퀴즈를 맞히고 다른 관에 다녀오면 같은 문제가 또 나옴, 다른 탭에서 다 마친 뒤 완주 창이 한 번 더 뜸, 두 탭에서 [처음부터 다시]를 누르면 새 바퀴가 지워짐.
- 반영하지 않은 것 중 알아 둘 것: 과목 하루 상한에 닿은 날에도 완주 창은 「보너스를 받았어요」라고 하고, 상한 안내는 보상 엔진의 말풍선이 따로 한다(예전부터 같음).
- **폰 크기(375×812, 쓰기 차단)**: 전도·구름·기단 실험실, 길이 재기(민서), 합동과 대칭에서 오답 → 정답 → 지급 호출 → 새로고침 뒤 ✅를 확인했다. 과학방 단원 칩의 ✅가 2단원에 빠져 있던 것을 찾아 `SCIENCE_UNITS`의 `doneKey` 한 벌로 합쳤다.
- 퀴즈는 가짜 문항으로 확인했다(미리보기 서버에는 가족 인증 키가 없음). 실제 노션 지급 1건은 아직 하지 않았다.
