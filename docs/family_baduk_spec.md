# 가족 입문 바둑 명세서 (`family_baduk_spec.md`)

> 한 기기(마주 앉기)와 여러 기기(가족 방 `gameType: 'baduk'`, `maxSeats: 2`)를 모두 지원하는 초등 입문 바둑(9×9 기본 · 13×13 선택) 규칙과 화면 계약입니다.

## 1. 파일 구성
- `kids/playground/family/baduk-engine.js`: 순수 규칙 엔진 (`window.BadukEngine`, CommonJS `module.exports`). DOM·저장소·통신 의존 없음.
- `kids/playground/family/baduk-ui.js`: 화면 제어·한 기기 저장(`localStorage['familyBadukGame']`)·가족 방 연동 (`window.BadukUI`).
- `kids/playground/family/baduk.html`: 마크업(`#setupView`, `#resumeView`, `#gameView`, `#passConfirmBox`, `#resignConfirmBox`).
- `kids/playground/family/baduk.css`: 화점·단수·따내기·살리기·패 금지·집 표시·모바일 360px 반응형 스타일.
- `tests/baduk-engine.test.mjs`: 규칙 엔진·계가·무르기·힌트·변조 방어·리소스 계약 자동 시험.

## 2. 규칙 요약
- **판 크기**: `9`(입문 추천 기본) · `13`. 덤(`komi`) 기본 `5.5` (`0 <= komi <= 20`).
- **착수**: 빈 교차점. 인접 상대 그룹 중 활로 0인 그룹은 즉시 따냄. 따낸 뒤에도 내 그룹 활로가 0이면 자충수(`suicide`)로 거부.
- **단순 패(`koPoint`)**: 방금 따낸 상대 돌이 정확히 1개이고, 내 그룹 크기가 1이며, 그 활로가 방금 따낸 1칸뿐이면 다음 수에서 그 칸 착수 금지.
- **패스(`PASS = -1`)**: 연속 2회 패스 또는 수 상한(`size * size * 3`) 도달 시 종료.
  - 화면에서는 상대가 직전 패스(`passes === 1`)했을 때 `한 수 쉬기(패스)`를 누르면 예상 점수와 함께 확인 바(`#passConfirmBox`)를 먼저 띄움.
- **중국식 영역 계가(`scoreBoard`)**: `내 돌 수 + 내 집 수` (백은 `+ komi`). 빈 판 2연속 패스는 무승부(`0 / 0`).
- **기권(`resign(state, playerId)`)**: 상대가 기권승. 가족 방에서는 내 자리 ID로만 기권 가능.
- **무르기(`undo(state)`)**: 1인당 2회. 종료 전 `PLACE`/`PASS` 직후에만 가능하며 `createGame`부터 리플레이해 복원, `stateVersion`은 단조 증가.
- **힌트(`hints(state, mode)`)**: O(N) 그룹 분석.
  - `tactic`: `atari`(내 단수 돌 좌표).
  - `helper`: `atari` + `capture`(상대 단수 따내기 활로, 패 제외) + `save`(실제 착수 시 활로 2개 이상이 되는 살리기 칸, 축 제외).
- **저장 검증(`isValidSaved`)**: 최상위 키·버전·좌표 범위·`undoLeft`·전체 리플레이 일치·기권/계가 결과 일치·`stateVersion >= moves.length + 2 * usedUndo`.

## 3. 진입점
- 놀이터: `kids/playground/index.html` (`family/baduk.html`)
- 로비: `kids/js/lobby_config.js` 민수·민서 `PLAYGROUND_ITEMS`
