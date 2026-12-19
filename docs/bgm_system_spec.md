# 🎵 김s 공부방 공간별 BGM 시스템 명세서 (`bgm-player.js`)

> **공용 모듈**: `kids/core/bgm-player.js` (`window.BgmPlayer`) · 스타일 `kids/css/bgm-player.css`  
> **음원 폴더**: `kids/assets/audio/bgm/` (40초 내외 96~128kbps MP3, 향후 `kids-archive` CDN URL 지원)  
> **최초 도입**: 2026-12-19 (L2)

---

## 1. 트랙 카탈로그 확장 규칙
- `kids/core/bgm-player.js` 상단 `TRACK_CATALOG` 단일 배열로 관리한다.
- 새 곡을 추가할 때:
  1. 경량 MP3 파일을 `kids/assets/audio/bgm/`에 배치(또는 `kids-archive` CDN 절대 URL 사용)
  2. `TRACK_CATALOG`에 `{ id, title, tag, src, defaultFor? }` 1줄 추가 (`available: false`는 미배치 항목용, 파일 배치 시 제거 또는 `true`)
  3. `node scripts/stamp_versions.mjs` 실행

## 2. 공간(슬롯) 매핑 및 제외 구역
`<body data-bgm-channel="profile|common|none">` 선언을 우선하고, 미선언 시 경로 기반 매핑으로 폴백한다.

| 채널 | 슬롯 | 적용 화면 | 기본 트랙 |
| :--- | :--- | :--- | :--- |
| `profile` | `minsu` (`son`) / `minseo` (`daughter`) | `lobby.html`, 과목방 허브 7곳(`art`, `haru`, `korean`, `math`, `english`, `science`, `society`), `kids/common_space/my-room.html` | `minsu_default` / `minseo_default` |
| `common` | `common` | `kids/subjects/art/art_studio.html`, `kids/common_space/family_mail.html`, `family_quiz.html`, `gallery.html` | `common_default` |
| `none` (제외) | 없음 | `kids/playground/theater/index.html`, 동화책 뷰어, 영어 듣기/클래스카드, 국어 받아쓰기, 5분 퀘스트(`quest_runner.html`) | 모듈 미로드 |

- `haru.html` 달팽이 빗소리 ASMR(`playRainSound`) 실행 중에는 `BgmPlayer.suspend('asmr')`로 2.2초간 BGM을 자동 정지 후 복귀한다.

## 3. 저장소 격리 및 트랙 결정 우선순위
- `localStorage` 키: `KIDS_BGM_PREFS_son` / `KIDS_BGM_PREFS_daughter` (`INVENTORY_DB.학습설정` 스키마 무변경)
  - 형식: `{ enabled: boolean, slots: { self: trackId | null, common: trackId | null } }`
  - 프로필 미식별(`null`) 시 저장하지 않고 읽기 전용 기본값으로 동작한다.
- 결정 우선순위: ① 현재 사용자의 슬롯 지정곡 → ② 슬롯 기본곡 → ③ 미배치/404 시 무음 대기(`failedIds`로 순환 차단).
- `sessionStorage` 키: `KIDS_BGM_STATE` (`{ trackId, time, ts }`)
  - 동일 트랙 MPA 이동 15초 이내만 이어 재생. 미재생·미리듣기·`suspend`·실패 상태에서는 이전 상태를 덮어쓰지 않고 이월한다.

## 4. 오디오 제어 · TTS 자동 덕킹 · iOS 대응
- 자동재생 차단: `NotAllowedError`만 `pendingGesture` 대기(첫 물리 제스처 시 600ms 페이드인, 토글 버튼 첫 클릭 시 충돌 방지). `NotSupportedError`/404는 실패 폴백.
- 볼륨·페이드: 기본 `0.18`, 덕킹 `0.03`, 단일 rAF 페이드 컨트롤러(`document.hidden`에서는 즉시 대입).
- iOS Safari 등 `audio.volume` 읽기 전용 환경: 기능 탐지 후 덕킹 시 `pause()`/`play()`로 자동 강등.
- TTS 연동(`kids/core/fairy-tts.js`): 4대 발화 경로(센터 MP3, 프리셋, 실시간 문장 대기열, WebSpeech)에서 `fairy-audio-start` / `fairy-audio-end` / `fairy-audio-stop` 이벤트 발행. `BgmPlayer`는 `Set<reason>` + 350ms 복구 디바운스 + 15초 워치독으로 펌핑·영구 덕킹을 차단한다.

## 5. 역할별 UI
- **로비(`lobby.html`)**: 민서·민수 헤더 보조 바에 ON/OFF 토글 버튼 1개(`🎵`)만 배치. 상세 곡 선택·미리듣기(1곡 끝까지 재생, `⏹`·모달 닫기 시 정지)는 우측 상단 `⚙️ 설정`(`SettingsManager`) → `배경음악 (BGM) → 곡 선택 ›`에서 네이티브 `<dialog closedby="any">` 창을 열어 설정.
- **과목방·미술방·공용 공간**: 모바일 헤더 간결성을 위해 ON/OFF 토글 버튼 1개(`data-bgm-toggle`)만 배치.
