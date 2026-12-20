# 🎯 가족 보드게임: 낱말 빙고 (여러 기기 대결 + 요정 대결) 명세서

> **문서 버전**: v1.0 (2026-12-18)
> **상태**: 구현 완료 (2026-12-18, Claude Code, 브랜치 `family-bingo`). 결과와 명세에서 달라진 점은 §13. 실기기 두 대·실제 음성은 미확인.
> **근거**: 2026-12-18 사용자 기획서 「공부방 놀이터 빙고 게임 (멀티 기기 + 1인 요정 대결)」을 저장소 구조와 대조해 고친 판. 기획서와 달라진 점은 §12에 모았다. 민서는 빙고를 좋아한다(촉감 공방 키캡 빙고, 받침 빙고).
> **작업자 참고**: `AGENTS.md` 순서대로 `GEMINI.md`, `kids/core/CORE_CATALOG.md`를 먼저 읽는다. 그다음 `docs/family_room_spec.md`(특히 §3·§10-1·§13), `docs/family_omok_spec.md`, 오목 파일(`kids/playground/family/omok*`·`family-room*.js`·`family-players.js`·`family-sound.js`), `tests/family-omok.test.mjs`·`tests/omok-engine.test.mjs`·`tests/family-room-ui.test.mjs`를 읽는다.

---

## 0. 진행 방식
- **먼저 계획(파일별 내용·예상 줄 수, 엔진 API, 공용 방 UI에 더할 옵션의 정확한 모양, 이 문서와 다르게 하려는 점)만 보고하고 멈춘다.** 승인을 받으면 구현한다.
- 임시 작업 폴더는 `D:/ai-sandbox/` 아래 worktree, 브랜치는 `family-bingo`. 그 폴더 밖을 고치지 않는다. `main` 병합·푸시는 하지 않는다.
- 게임 기록을 노션에 저장하지 않는다. 보석·사탕·경험치와 연결하지 않는다(`family_room_spec.md` §10과 같다).
- **위험도**: L1-화면. `kids/core/`·Worker를 고치지 않는다. 공용 방 화면 `family-room-ui.js`에 옵션 하나를 더하므로(§6-3) 오목·야추·윷 회귀 시험이 모두 통과해야 한다.
- **완료 보고 규칙**: 실행한 시험 명령과 출력 마지막 10줄 원문, 파일별 줄 수 표, 커밋 해시 또는 "커밋 못 함", 하지 못한 것.

---

## 1. A (목표)
놀이터에 **3×3·5×5 낱말 빙고**를 더한다.
- **여러 기기 대결**: 가족 방(`family-room` Worker)으로 2~4명이 각자 기기에서 자기 판을 채우고 번갈아 낱말을 부른다.
- **요정 대결**: 혼자서 요정과 한 기기로 겨룬다.
- 키보드 없이 **탭만으로** 판을 채운다. 민수(초5)와 민서(초1)가 같이 한다.

## 2. 규칙
- **판 크기와 목표 줄**: 3×3은 기본 2줄(1~3 조정), 5×5는 기본 3줄(1~5 조정). 줄은 가로·세로·대각선이다(3×3 8줄, 5×5 12줄).
- **판 채우기**: 같은 주제의 낱말로 각자 판을 채운다. 한 판 안에 같은 낱말은 없다. 남의 판은 끝날 때까지 보이지 않는다.
- **부르기**: 자기 차례에 **자기 판의 아직 불리지 않은 칸**을 하나 누르면 그 낱말이 불린다. 불린 낱말은 모든 사람의 판에서 같은 낱말 칸이 체크된다(판마다 따로 저장하지 않고 불린 목록과 비교해 계산).
- **끝**: 부를 때마다 모든 판의 줄 수를 센다. 목표 줄에 닿은 사람이 하나라도 생기면 그 즉시 끝난다. 둘 이상이 함께 닿으면 **공동 우승**이다. 부르는 사람은 자기 판에서만 부르므로 판은 언젠가 반드시 끝난다.
- **다시 하기**: 같은 사람·같은 설정으로 판 채우기부터 다시 한다. 먼저 부르는 사람은 한 칸씩 돌아간다.
- **에러리스**: 진 사람 강조, 실패 효과음, 하트 감소는 없다. 결과 화면 말투는 "누가 먼저 ○줄을 만들었어요"이다.

## 3. S (범위·파일)
모두 `kids/playground/family/` 안이다. 오목·윷·야추 엔진이 있는 자리이며 L2 경로가 아니다.

| 파일 | 내용 | 줄 상한 (끝 공백 제외) |
| :--- | :--- | :--- |
| `bingo-engine.js` | `window.BingoEngine`. DOM·네트워크 없음. 줄 계산·판 검사·상태 전이·요정 고르기 | 300 |
| `bingo-themes.js` | `window.BingoThemes`. 주제별 낱말 묶음(데이터만) | 데이터라 상한 없음, 주제당 40낱말 이상 |
| `bingo-ui.js` | `window.BingoUI`. 화면·칩 배치·음성·방 연결 | 600 (500 넘으면 판 그리기를 `bingo-board.js`로 나눈다) |
| `bingo.html` | 래퍼. `omok.html`과 같은 뼈대 | 150 |
| `bingo.css` | 빙고 전용 모양. 공용은 `design-system.css`·`yacht.css`·`family-room.css` | 200 |
| `family-room-ui.js` | `mount`에 `hiddenHands` 옵션 하나 추가(§6-3) | 기존 310줄 + 15 이내 |
| `../index.html` | 놀이터에 빙고 카드 한 장(오목 카드 바로 뒤) | — |
| `tests/bingo-engine.test.mjs`, `tests/family-bingo.test.mjs` | 엔진 시험, 화면·방 계약 시험 | — |
| `tests/family-browser.mjs` | 빙고 모듈 로드 추가(윷 때와 같다) | — |

- `kids/core/`에 새 파일을 두지 않는다. 그래서 `CORE_CATALOG.md`는 고치지 않는다.
- **기존 빙고는 건드리지 않는다.** 수학 `MathBingo`(`kids/subjects/math/js/math_bingo.js`)는 3×3 줄 목록이 고정이고, 받침 빙고가 그것을 빌려 쓴다. 새 엔진의 N×N 줄 계산으로 둘을 합치는 일은 다음 대청소 후보로 §11에 적어 둔다. 촉감 공방 키캡 빙고는 `vendor/` 원본이라 불러 쓰지 않는다(`tactile_toys_spec.md` §3).
- 주제 낱말은 학습 콘텐츠가 아닌 놀이 데이터라 노션에서 받지 않는다(놀이터 다른 게임과 같다). JSON을 `fetch`하지 않고 스크립트로 싣는다. 비동기 로딩이 없고 `stamp_versions.mjs`가 `?v=`를 맞춘다.

## 4. D (데이터)

### 4-1. 게임 상태 (한 기기 저장과 방 `act`에 같은 모양)
```js
{ gameType: 'bingo', v: 1,
  config: { size: 3 | 5, target: 1..size, themeId: 'food' },
  stage: 'build' | 'play' | 'result',     // 방의 phase(lobby·playing)와 다른 이름. 방 phase는 서버 것이다.
  round: 0,                               // 다시 하기마다 1씩. 판 채우기 초안이 지난 판 것인지 가린다
  players: [ { id: 'p1', name, avatar, assist, fairy?: 'easy' | 'normal' } ],  // 순서 = 부르는 순서
  boards: { p1: [] | string[size*size] },  // build 중 준비 전에는 빈 배열
  ready: { p1: false },
  turnPlayer: 0,                          // players 번호. FamilyRoom.permissionsFor가 이 이름을 읽는다
  firstPlayer: 0,                         // 다시 하기 때 한 칸 돈다
  calledWords: [],                        // 불린 순서대로, 중복 없음
  lastCall: null | { by: 'p1', word: '라면' },
  result: null | { winners: ['p1'], lines: { p1: 2, p2: 1 } } }
```
- **`version` 필드를 두지 않는다.** 방에서는 서버의 `room.rev`가 `baseRev`로 같은 일을 하고(`family_room_spec.md` §5), 상태 모양의 버전은 `v`가 맡는다. 화면 버전이 다르면 입력을 잠그고 「새로고침해 주세요」를 띄운다(같은 명세 §7).
- **체크 상태는 저장하지 않는다.** 칸이 체크됐는지는 `calledWords.includes(낱말)`로 계산한다.
- 낱말 비교는 `normalize('NFC').trim()` 뒤에 한다.
- 크기: 4명·5×5·낱말 4자 기준 수 KB다. Worker 상태 상한 64KB 안이다.

### 4-2. 주제 데이터 (`BingoThemes`)
```js
window.BingoThemes = Object.freeze({ list: [ { id: 'food', title: '🍜 음식', words: ['라면', '김밥', ...] }, ... ] });
```
- 첫 판 주제: 음식, 동물, 학교생활, 탈것. 주제마다 **40낱말 이상, 모두 4자 이하**이다(5×5 칸에 한 줄로 들어가야 한다).
- 낱말은 민서가 읽을 수 있는 쉬운 말로 고른다. 상품·캐릭터 이름은 쓰지 않는다.
- **넓히기 자리**: 엔진에 `wordsFor(themeId, deps = {})`를 둔다. 기본은 `BingoThemes`를 읽는다. 나중에 `deps.loadWords`로 VOCA_DB·마음일기 낱말을 넣을 수 있게 한다. 이번에는 연결하지 않는다.

### 4-3. 엔진 API (`BingoEngine`)
모든 함수는 상태를 바꾸지 않고 새 상태를 돌려준다. 잘못된 입력에는 한국어 문구의 `Error`를 던진다(오목 엔진과 같다). 비결정 요소는 `deps = { rng = Math.random }`로 받는다.

| 함수 | 하는 일 |
| :--- | :--- |
| `lines(size)` | 줄마다 칸 번호 배열. 3→8줄, 5→12줄 |
| `countLines(board, calledWords)` | 완성된 줄 수 |
| `nearLines(board, calledWords)` | 한 칸만 남은 줄의 남은 칸 번호들(도움·요정용) |
| `maxLen(size)` | 3→6, 5→4 |
| `checkWord(word, used, size)` | `{ ok, word, reason }`. 빈 값, 너무 김, 이미 있음을 걸러 낸다(직접 쓰기용) |
| `autoFill(board, pool, size, deps)` | 빈 칸만 풀에서 겹치지 않게 채운다 |
| `isValidBoard(board, size)` | 칸 수, 빈 칸 없음, 중복 없음, 글자 수 |
| `createGame(players, config)` | `stage:'build'` 상태. 사람 2~4명(요정 포함) |
| `setBoard(state, id, board)` | 그 사람 판을 넣고 `ready[id]=true`. 모두 준비되면 `stage:'play'` |
| `unready(state, id)` | 아직 `build`일 때만 준비를 풀고 판을 비운다(다시 고치기) |
| `call(state, id, word)` | 차례·자기 판·안 불린 낱말을 확인하고 부른다. 결과를 계산하고 차례를 넘긴다 |
| `fairyPick(board, calledWords, level, deps)` | `easy`: 안 불린 칸 중 무작위. `normal`: 70%는 완성에 가장 가까운 줄의 칸, 30%는 무작위. 요정은 남의 판을 보지 않는다 |
| `rematch(state)` | 판·준비·불린 목록을 비우고 `firstPlayer`를 한 칸 돌린다 |
| `summary(state)` | `{ topic, winners, lastWord, size, target }` |
| `isValidState(state)` | 모양 검사와 불린 목록 재생(§6-2의 판 검사에 쓴다) |

### 4-4. 끝난 판 요약 (나중에 요정 대화와 잇는 고리)
결과로 넘어갈 때 `document.dispatchEvent(new CustomEvent('bingo:finish', { detail: BingoEngine.summary(state) }))`를 한 번 보낸다. 지금은 듣는 곳이 없다. 다른 저장·전송은 하지 않는다.

## 5. 화면

### 5-1. 시작 (`bingo.html`)
`omok.html`과 같은 뼈대다. 맨 위 두 버튼은 **[🧚 요정이랑]**(한 기기, 기본)과 **[📱📱 여러 기기로]**이다. 공용 방 UI가 찾는 `singleDevice` 버튼 ID는 요정 버튼이 그대로 쓴다.
- **요정이랑**: 내 자리 1명(`FamilyPlayers.createSetup({ count:1 })`), 요정 난이도(쉬움·보통, 기본은 도움 단계 `helper`→쉬움, 나머지→보통), 판 크기, 목표 줄, 주제를 고른다. 요정 말은 🧚, 이름은 「요정」이다.
- **여러 기기로**: 공용 입구·대기실을 그대로 쓴다(`gameType:'bingo'`, `maxSeats:4`). 방장 옵션(`hostOptions`)으로 판 크기·목표 줄·주제를 고른다.
- 한 기기 저장 키는 `familyBingoGame`이고 요정 대결에만 쓴다. 이어하기 화면은 오목과 같다.

### 5-2. 판 채우기 (`stage:'build'`)
- 위에 내 판, 아래에 **낱말 칩 트레이**가 있다. 칩을 누르면 판의 첫 빈 칸에 들어간다. 채운 칸을 누르면 그 낱말이 트레이로 돌아간다.
- 버튼: **[자동 채우기]**(빈 칸만), **[모두 비우기]**, **[+ 직접 쓰기]**(`checkWord`로 거른다. 너무 길거나 이미 있으면 그 자리에서 안내한다), **[준비 완료]**(판이 다 차야 켜진다).
- **여러 기기에서는 채우는 동안 아무것도 보내지 않는다.** 판은 이 기기에만 있고, 새로고침에 대비해 `familyBingoDraft`(`{code, seatId, board}`)에 둔다. [준비 완료]를 누를 때 최신 스냅샷 상태에 `setBoard`를 한 번 적용해 `act`로 보낸다.
- 둘이 거의 동시에 [준비 완료]를 누르면 서버가 늦은 쪽을 거절한다(같은 `baseRev`). 거절된 요청은 자동으로 다시 보내지 않는다(`family_room_spec.md` §13). 판은 그대로 두고 「한 번 더 눌러 줘요」를 띄운다. 다시 누르면 새 스냅샷 위에 다시 적용한다.
- 준비한 사람은 다른 사람을 기다리는 동안 **[다시 고치기]**(`unready`)를 쓸 수 있다. 남의 준비 여부는 이름 옆 ✅로만 보인다.
- 요정 대결에서는 요정 판을 `autoFill`로 바로 채운다.

### 5-3. 부르기 (`stage:'play'`)
- 내 판만 보인다. 체크된 칸은 도장 무늬로 보인다. 완성된 줄은 선으로 잇는다.
- 내 차례에만 안 불린 칸을 누를 수 있다. 누르면 그 칸이 「이 낱말을 부를까요?」로 강조되고, **한 번 더 누르면** 부른다(잘못 누름 방지, 오목의 두 번 누르기와 같다). 보내는 동안은 입력이 잠긴다.
- 새로 불린 낱말(`lastCall`)은 모든 기기가 한 번 읽는다(§7). 위쪽 알림 띠에 「민수가 '라면'을 불렀어요」를 띄운다. 내 판에 없으면 「… — 내 판에는 없어요」를 덧붙인다.
- 줄 수 표시는 「나 2줄 / 목표 3줄」이다. 남의 줄 수는 결과 전까지 숫자로만 보인다(판은 숨긴다).
- **도움 단계(그 사람 판에만)**: `helper`는 칸을 누르면 낱말을 읽어 주고, 한 칸 남은 줄의 남은 칸이 은은히 빛난다. `tactic`은 한 칸 남은 줄 수만 보여 준다. `classic`은 도움이 없다.
- 요정 차례에는 1~1.5초 쉬었다가 `fairyPick`으로 부른다. 그동안 「요정이 고르는 중…」을 띄운다.

### 5-4. 결과 (`stage:'result'`)
- 모든 판을 공개한다(작은 판을 나란히 놓고 완성된 줄 표시). 우승자 이름에 왕관을 붙인다. 공동 우승이면 「함께 우승!」이다.
- 버튼: **[한 판 더]**(`rematch`. 방에서는 자리 있는 사람의 `act`, 구경 기기는 꺼짐), **[처음으로]**.
- `bingo:finish` 이벤트를 한 번 보낸다(§4-4).

### 5-5. 폰 크기 (세로 360~390px)
- 5×5: 칸 약 62px, 글자 15px 이상, 4자 한 줄. 3×3: 칸 약 105px, 글자 20px 이상, 6자까지는 두 줄을 허용한다.
- 칩·버튼 높이 44px 이상. 트레이는 줄바꿈으로 쌓고, 높이가 넘치면 트레이만 스크롤한다.
- 판·트레이·버튼이 가로로 넘치지 않는다. 태블릿 가로에서는 판과 트레이를 나란히 놓는다.

## 6. 가족 방 연결

### 6-1. 서버
`family-room` Worker를 **고치지 않는다.** 서버는 규칙을 모르고 전체 상태를 중계한다. `gameType:'bingo'`는 서버 검사(`^[a-z]{2,16}$`)를 통과한다. 차례 검사는 서버가 하지 않으므로 화면이 `FamilyRoom.permissionsFor(s).turn`으로 막는다. 판 채우기의 [준비 완료]는 차례와 상관없이 자리 있는 사람이 보낸다.

### 6-2. 판 검사와 효과 (`BingoUI.validSnapshot / inputFor / effectsFor`)
오목·윷과 같은 순수 판단 API다.
- `validSnapshot`: `FamilyRoomUI.validRoom(s,'bingo')`, 로비면 `state === null`. 진행 중이면 `gameType`·`v`, `isValidState`, `players`의 ID가 자리 ID와 같은 집합인지, 말이 `usableAvatar`인지 본다.
- `inputFor`: 연결됨·잠금 아님·`stage:'play'`·내 차례·결과 없음.
- `effectsFor`: `rev`가 오르고 `lastCall`이 바뀐 때만 읽기와 알림 띠를 낸다. 재접속·같은 판 재수신에서는 되풀이하지 않는다.

### 6-3. 패 숨기기 (`family_room_spec.md` §10-1 「화면에서 가리기」)
- 전체 상태가 모든 기기에 가고 화면이 내 판만 그린다. **개발자 도구로 통신 내용을 열면 남의 판이 보인다.** 가족용이라 받아들이며, 이 한계를 숨기지 않는다.
- 구경 기기에는 결과 전까지 어떤 판도 보이지 않는다(불린 낱말과 줄 수만 보인다).
- 「내가 대신 하기」로 자리를 넘겨받으면 그 자리의 판이 넘겨받은 기기에 보인다(§10-1과 같다).
- **공용 방 UI에 `hiddenHands` 옵션(기본 `false`)을 더한다.** `true`이면 두 가지가 바뀐다.
  1. 끊긴 뒤의 **「이 기기 하나로 이어서 하기」를 보이지 않는다.** 한 기기로 넘기면 모든 판이 한 화면에 드러나기 때문이다(§10-1).
  2. **대기실에서 한 기기에 자리를 더 늘리지 않는다.** 「+ 이 기기에서 한 명 더」를 숨기고, 이미 앉은 기기에는 대기실 「내가 대신 하기」를 보이지 않는다. 한 기기에 두 사람이 앉으면 서로의 판을 보게 된다. 내 자리 카드의 `max`는 그대로 둔다(진행 중 「내가 대신 하기」로 두 자리가 된 기기가 대기실로 돌아와도 카드가 깨지지 않게).
- 진행 중 넘겨받아 한 기기가 두 자리를 가지면, 판 채우기는 아직 준비하지 않은 자리부터, 부르기는 지금 차례인 자리의 판을 그린다.
- 다른 세 게임은 옵션을 넘기지 않으므로 지금 동작 그대로다. 이것은 시험으로 확인한다(§9).

## 7. 소리
- 스크립트 순서는 `omok.html`과 같다: `fairy-config.js` → `fairy-tts.js` → `fairy-settings-catalog.js` → `fairy-engine.js`. `window.speechSynthesis`를 직접 부르지 않는다.
- 음성 켜고 끄기는 `FamilySound.bindToggle`를 그대로 쓴다(따로 만들지 않는다).
- 불린 낱말: `speakFairyTTS(낱말, done, { skipPreset: true })`(오목의 말하기 함수와 같은 경로). 판 채우기 시작과 내 차례는 짧은 안내 한 마디만 한다.
- 내 판에서 줄이 완성되면 `fairyPraise()`, 내가 우승하면 그 기기에서 `fairyReward()`. 진 쪽 효과음은 없다.
- 화면이 숨겨지거나 떠날 때 `stopFairyTTS()`로 멈춘다(오목과 같다).

## 8. 범위 밖
서버에서 판 걸러 보내기(§10-1 둘째 방법), 5명 이상, 노션 낱말 연결(자리만 둔다), 보석·사탕·전적, 요정 대화 연결(이벤트만 보낸다), `MathBingo` 합치기, 5×5보다 큰 판.

## 9. T (시험)
`node --test --test-concurrency=1 "tests/**/*.test.mjs"` (이 PC는 동시 실행이면 메모리가 모자란다).

**`tests/bingo-engine.test.mjs`**
- `lines(3)` 8줄·`lines(5)` 12줄, 가로·세로·두 대각선이 각각 맞다. `countLines`가 줄마다 정확하다.
- 한 번 부를 때 둘이 함께 목표에 닿으면 `winners`가 둘(공동 우승). 한 명이면 한 명.
- `checkWord`: 빈 값·공백만·글자 수 초과(3×3 7자, 5×5 5자)·이미 있는 낱말(NFC·앞뒤 공백 차이 포함)을 거른다.
- `call`: 남의 차례, 내 판에 없는 낱말, 이미 불린 낱말, `build`·`result` 단계에서 던진다.
- `setBoard`: 잘못된 판을 거르고, 모두 준비되면 `play`로 넘어간다. `unready`는 `play`에서 던진다.
- 같은 씨앗의 `rng`면 `autoFill`·`fairyPick`이 같은 결과를 낸다. `normal`은 한 칸 남은 줄이 있으면(씨앗 고정) 그 칸을 고른다.
- 무작위 300판(2~4명, 3×3·5×5) 모두 끝나고 `isValidState`를 통과한다. 상태 크기는 64KB보다 작다.
- `rematch`가 `firstPlayer`를 돌리고 판·준비·불린 목록을 비운다.

**`tests/family-bingo.test.mjs`**
- `validSnapshot`: 다른 `gameType`·`v`, 자리와 다른 사람 ID, 판 칸 수 틀림, 불린 목록에 아무 판에도 없는 낱말이 있으면 거절.
- `inputFor`: 남의 차례·잠금·구경·결과 뒤에는 `false`.
- `effectsFor`: 같은 `rev` 재수신과 첫 접속에서는 읽기 효과가 없다.
- `hiddenHands:true`면 「이 기기 하나로 이어서 하기」가 없고, 대기실에 「+ 이 기기에서 한 명 더」와 앉은 기기의 「내가 대신 하기」가 없다. 옵션이 없으면(오목) 지금과 같다.
- `bingo.html`: 스크립트 순서(§7), 상대 경로만, `?v=` 붙음, `speechSynthesis` 직접 호출 없음, 파일 줄 상한(§3).
- `tests/family-browser.mjs`로 모듈 로드가 오류 없이 된다.

**자동 관문**: `node scripts/stamp_versions.mjs` 뒤에 `python -X utf8 scripts/ci_local.py`(전체), 관제탑 `verify_contracts.py --mode git-diff` `[ALL PASS]`.

## 10. 화면 확인 (Claude, L1-화면)
쓰기 차단 서버(`guarded_preview_server.py`)에서 세로 375px로 직접 조작하고 사진을 찍는다.
1. 요정 대결 3×3: 칩 탭 배치, 칸 탭 반환, 직접 쓰기 거절 안내, 자동 채우기, 부르기(두 번 누르기), 요정 차례, 결과 판 공개.
2. 요정 대결 5×5: 4자 낱말이 칸 안에 한 줄로 들어감, 트레이 스크롤, 가로 넘침 없음.
3. 여러 기기: 브라우저 한 기기 + Node 한 기기(윷 때와 같은 방식)로 방 만들기 → 옵션 → 판 채우기 → 동시 준비 거절 후 다시 누르기 → 부르기 → 「내 판에는 없어요」 띠 → 결과 공개 → 한 판 더 → 새로고침 복귀.
4. 오목 한 판을 열어 「이 기기 하나로 이어서 하기」가 그대로 있는지 본다(공용 옵션 회귀).
- 실기기 두 대와 실제 음성은 사용자 확인으로 남긴다. 확인하지 못한 것은 보고에 그대로 적는다.

## 11. 문서·다음 할 일
- 이 문서의 결과 절(구현 계약·실제 줄 수), `family_room_spec.md`에 「빙고 연결」 절과 §10-1에 `hiddenHands` 한 줄, 놀이터 카드 문구.
- 조감도 자료를 다시 만들었다면 그 뒤에 `stamp_versions.mjs`.
- **대청소 후보**: `MathBingo`의 3×3 줄 계산과 받침 빙고를 `BingoEngine.lines/countLines`로 합치기. 이번 범위에서는 하지 않는다.
- 다음 확장 후보: VOCA_DB 낱말 주제(§4-2 `deps.loadWords`), 끝난 판 요약을 요정 대화에 잇기(§4-4).

## 12. 처음 기획서와 달라진 점 (2026-12-18)
| 기획서 | 이 명세 | 까닭 |
| :--- | :--- | :--- |
| `version` 정수로 동시성 제어 | 서버 `room.rev`(`baseRev`)와 상태 `v` | 가족 방에 이미 있다. 둘을 두면 어긋난다 |
| `phase: SETUP/BUILD/PLAY/RESULT` | 방 phase(lobby·playing)는 서버 것. 게임 안은 `stage: build/play/result`. SETUP은 대기실 방장 옵션 | 방 phase 이름과 겹친다 |
| 2인 고정 `players:{p1,p2}`, `winner:'p1'|'p2'|'draw'` | 2~4명 `players[]`·`turnPlayer`, `result.winners[]` | 가족 방은 자리 ID를 쓰고 `permissionsFor`가 `players[turnPlayer]`를 읽는다. 빙고는 여럿이 할수록 재미있다 |
| `kids/core/bingo-engine.js` | `kids/playground/family/bingo-engine.js` | 가족 게임 엔진 자리. `kids/core/`면 쓸데없이 L2가 된다 |
| `bingo_themes.json` | `bingo-themes.js` | 다른 가족 게임처럼 스크립트로 싣는다. 비동기 로딩이 없다 |
| 판 채우기를 방 상태로 동기화 | 기기 안에서만 채우고 [준비 완료] 때 한 번 보냄 | 채우는 중에 보내면 `rev` 충돌이 잦다 |
| `currentUser`, `theme--arcade/slime` | `FamilyPlayers` 자리(이름·말·도움 단계), 가족 게임 공용 CSS | 가족 게임의 기존 방식 |
| 음소거 토글 새로 | `FamilySound.bindToggle` | 이미 있다 |
| 직접 쓰기 8자 | 3×3 6자, 5×5 4자 | 360px에서 5×5 칸은 약 62px |
| 칩 높이 40px | 44px | 놀이터 다른 버튼과 같다 |
| HTML 래퍼 50~70줄 | 150줄 상한 | 방 화면 자리 때문에 오목 84줄, 윷 122줄이다 |
| 한 기기 둘이서 | 없음. 한 기기는 요정 대결 | 패를 숨기는 게임은 한 기기로 넘기지 않는다(§10-1) |
| (없음) | 공용 방 UI `hiddenHands` 옵션 | 끊긴 뒤 한 기기로 넘기기와 한 기기 두 자리를 막는다 |

## 13. 구현 결과 (2026-12-18)
- **파일과 줄 수**(끝 공백 제외): `bingo-engine.js` 213줄(상한 300), `bingo-ui.js` 498줄(600), `bingo.html` 89줄(150), `bingo.css` 78줄(200), `bingo-themes.js` 주제 4개(음식 48·동물 48·학교생활 48·탈것 46낱말, 모두 4글자 이하), `family-room-ui.js` 310→315줄. 놀이터 카드 아이콘은 윷놀이 🎯과 겹치지 않게 🔤로 했다.
- **시험**: `tests/bingo-engine.test.mjs` 11개(줄 계산, 공동 우승, 직접 쓰기 거르기, 씨앗 고정 요정, 무작위 300판 완주·64KB 미만, 다시 하기, 고친 상태 거절), `tests/family-bingo.test.mjs` 12개(요정 대결 채우기·부르기·끝·한 판 더, 직접 쓰기, 판 검사·입력·효과 판단, 준비 완료 한 번 전송과 거절 뒤 다시 누르기, 다시 고치기, 상대 판 숨김·구경, 결과 공개·rematch, `hiddenHands`와 오목 대조, 리소스 계약). `tests/family-browser.mjs`에 빙고 뼈대를 더했다. `python -X utf8 scripts/ci_local.py` 모두 통과.
- **화면 확인**(쓰기 차단 서버 8871, 세로 375px): 요정 대결 3×3에서 칩 배치·칸 빼기·직접 쓰기·새로고침 뒤 초안 복구·자동 채우기·준비·두 번 눌러 부르기·요정 차례·「내 판에는 없어요」 띠·끝 화면 모든 판 공개를 직접 조작해 확인. 5×5는 375·360px에서 가로 넘침 없고 4글자 낱말이 한 칸에 한 줄로 들어간다(처음 15px에서 두 줄로 꺾여 14px·여백 0으로 고침). 사람 카드의 이름이 한 글자씩 꺾이던 것도 고쳤다.
- **여러 기기**: 운영 `family-room` Worker(윷 때와 같은 방식)에서 화면 한 기기 + Node 한 기기로 방 만들기 → 입장 → 시작 → 판 채우기 → 준비 → 부르기 왕복 → 새로고침 복귀 → 한 판 끝(결과 두 판 공개) → 한 판 더(round 1) → 방 나가기. 거절은 0건, 상대 판 낱말은 결과 전 화면 글자에 없었다. 새로고침하면 방장이 온라인 상대에게 넘어가는 것은 기존 동작이다.
- **확인 못 한 것**: 실기기 두 대, 실제 음성(`speakFairyTTS`·`fairyPraise`·`fairyReward`), 거의 동시 [준비 완료]의 실제 거절(가짜 소켓 시험으로만 확인), 태블릿 가로 배치.
- **교차 검토**: 고친 경로가 L2(`kids/core/` 등)가 아니라 받지 않았다(§0 L1-화면).
