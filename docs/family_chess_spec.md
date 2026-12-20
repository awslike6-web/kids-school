# 가족 체스 명세서 (`family_chess_spec.md`)

> 한 기기(마주 앉기)와 여러 기기(가족 방 `gameType: 'chess'`, `maxSeats: 2`)를 모두 지원하는 가족 체스(8×8 정식 규칙) 명세와 화면 계약입니다.

## 1. 파일 구성
- `kids/playground/family/chess-engine.js`: 순수 규칙 엔진 (`window.ChessEngine`, CommonJS `module.exports`). DOM·저장소·통신 의존 없음.
- `kids/playground/family/chess-ui.js`: 화면 제어·한 기기 저장(`localStorage['familyChessGame']`)·가족 방 연동 (`window.ChessUI`).
- `kids/playground/family/chess.html`: 마크업(`#setupView`, `#resumeView`, `#gameView`, `#alertBanner`, `#promoBar`, `#resignConfirmBox`).
- `kids/playground/family/chess.css`: 8×8 체스판, 채워진 유니코드 글리프 외곽선, 모서리 좌표 라벨, 승진 선택 바, 반응형 스타일.
- `tests/chess-engine.test.mjs`: Perft(시작·Kiwipete·Position 3)·메이트/스테일메이트·캐슬링·앙파상 가로 핀·3회 반복/기물 부족/50수·승진·무르기/기권/재대국·변조 방어·리소스 계약 시험.

## 2. 규칙 요약
- **보드**: `8×8` 칸(`sq = y * 8 + x`, `0..63`, `a8 = 0`, `h1 = 63`), 64자 문자열(`'.'`, 백 `PNBRQK`, 흑 `pnbrqk`).
- **기보(`moves`)**: UCI 문자열 배열(`/^[a-h][1-8][a-h][1-8][qrbn]?$/`). 캐슬링은 킹 이동(`e1g1`/`e1c1`/`e8g8`/`e8c8`).
- **캐슬링**: 권한 문자·사이 칸 비어 있음·현재 체크 아님·출발/통과/도착 칸 공격 없음(퀸사이드 `b1`/`b8`은 비어 있기만 하면 합법). 킹 이동 및 `a1/h1/a8/h8` 출발·도착(프로모션 잡기 포함) 시 권한 제거.
- **앙파상**: 실제 합법 앙파상 수가 있을 때만 `positionKey`에 포함(핀 방어 반영).
- **종료 판정 우선순위**:
  1. 합법 수 0개: 체크면 `checkmate`, 아니면 `stalemate`
  2. 기물 부족(`insufficient`: K vs K, K+N/B vs K, 같은 색 칸 비숍만 남은 경우)
  3. 3회 반복(`threefold`)
  4. 50수 규칙(`fiftyMove`, `halfmoveClock >= 100`)
  5. 최대 수(`moveLimit`, `MAX_MOVES = 300` 반수)
- **무르기·기권·재대국·검증**: 1인당 무르기 2회(리플레이 복원, `stateVersion + 1`), 기권(`resign`), 재대국(`rematch`, 백·흑 교대), `isValidSaved` 전체 리플레이 검증.

## 3. 화면 특기 사항
- 2대 기기 가족 방에서 흑(`black`) 자리 기기는 렌더링 인덱스만 `63 - sq`로 뒤집어 내 진영이 아래쪽에 오게 표시.
- 채워진 유니코드 글리프(`♚♛♜♝♞♟` + `\uFE0E`)를 사용하고, 백은 흰 채움 + 진한 4방향 `text-shadow`, 흑은 진한 채움 + 밝은 미세 외곽선으로 대비 확보.
- 폰이 끝 줄에 도달하면 `#promoBar`를 열고 판 입력을 잠근 뒤 `q/r/b/n` 선택 후 한 번만 이동 전송.

## 4. 진입점
- 놀이터: `kids/playground/index.html` (`family/chess.html`)
- 로비: `kids/js/lobby_config.js` 민수·민서 `PLAYGROUND_ITEMS`
