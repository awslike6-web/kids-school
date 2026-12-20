# 가족 한국 장기 명세서 (`family_janggi_spec.md`)

> 한 기기(마주 앉기)와 여러 기기(가족 방 `gameType: 'janggi'`, `maxSeats: 2`)를 모두 지원하는 가족 한국 장기(9×10 교차점) 규칙과 화면 계약입니다.

## 1. 파일 구성
- `kids/playground/family/janggi-engine.js`: 순수 규칙 엔진 (`window.JanggiEngine`, CommonJS `module.exports`). DOM·저장소·통신 의존 없음.
- `kids/playground/family/janggi-ui.js`: 화면 제어·한 기기 저장(`localStorage['familyJanggiGame']`)·가족 방 연동 (`window.JanggiUI`).
- `kids/playground/family/janggi.html`: 마크업(`#setupView`, `#resumeView`, `#gameView`, `#alertBanner`, `#resignConfirmBox`).
- `kids/playground/family/janggi.css`: 2중 팔각형 기물(초=파랑, 한=빨강, 궁 대/차포마상 중/사졸 소), 고정 높이 상태 줄, 모바일 360px 반응형 스타일.
- `tests/janggi-engine.test.mjs`: 차림 16종·포/차/마/상/졸/궁 사선·장군/외통수/빅장/2연속 패스/200수·×2 점수·변조 방어·리소스 계약 시험.

## 2. 규칙 요약
- **보드**: `9×10` 교차점(`sq = y * 9 + x`, `0..89`), 180자 문자열(칸당 2자: `'..'` 또는 `c|h` + `K|R|C|H|E|G|P`).
- **차림(`FORMATIONS`)**: `MSMS`·`SMMS`·`MSSM`·`SMSM` (판 절대 `x` 좌표 `1, 2, 6, 7` 순서, `M`=마 `H`, `S`=상 `E`).
- **점수(`PIECE_SCORE_X2`)**: 차 `26`(13)·포 `14`(7)·마 `10`(5)·상 `6`(3)·사 `6`(3)·졸/병 `4`(2)·궁 `0`, 한 덤 `HAN_KOMI_X2 = 3`(1.5점).
- **궁 사선**: 귀↔중앙만 연결(변 가운데 `(4,0),(3,1),(5,1),(4,2)` 및 `(4,7),(3,8),(5,8),(4,9)` 대각선 없음).
- **이동·공격 공유(`pseudoMovesOf`, `isAttacked`)**:
  - `K`·`G`: 자기 궁 안에서 직선·궁 사선 1칸.
  - `R`: 직선 + 양쪽 궁 사선 직진(중앙 막힘 시 반대편 귀 불가).
  - `C`: 직선 + 양쪽 궁 사선(귀↔반대편 귀만)에서 포가 아닌 기물 정확히 1개(궁 포함) 넘기. 포 넘기·포 잡기 금지.
  - `H`: 직선 1칸 멱 확인 → 대각선 1칸.
  - `E`: 직선 1칸 1차 멱 + 대각선 1칸 2차 멱 확인 → 같은 방향 대각선 1칸.
  - `P`: 앞·좌·우 + 상대 궁 안에서 앞 대각선만(후퇴 불가).
- **장군·빅장·종료**:
  - `isFacingKings`: 장군/자살수가 아님.
  - 종료 우선순위: 외통수(`checkmate`) → 빅장 미해소(`bigjang`, 이동·패스 모두) → 2연속 패스(`passes`) → 200수(`moveLimit`).
  - 장군 중 패스 금지(`canPass`).
- **무르기·기권·재대국·검증**: 1인당 무르기 2회(리플레이 복원, `stateVersion + 1`), 기권(`resign`), 재대국(`rematch`, 초·한 교대·차림 유지), `isValidSaved` 전체 리플레이 검증.

## 3. 화면 특기 사항
- 2대 기기 가족 방에서 한(`han`) 진영 기기는 UI 좌표만 180도 회전(`displaySq = 89 - sq`).
- 도우미/전술 모드이거나 `가 한글 표시` 토글이 켜지면 한자 아래 한글 기물명을 병기.

## 4. 진입점
- 놀이터: `kids/playground/index.html` (`family/janggi.html`)
- 로비: `kids/js/lobby_config.js` 민수·민서 `PLAYGROUND_ITEMS`
