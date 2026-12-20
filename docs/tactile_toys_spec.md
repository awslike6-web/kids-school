# 🧸 촉감 공방 명세 (시제품 장난감 섬)

> 2026-11-30 시작. 놀이터 → 「🧸 촉감 공방」.
> 작업자 참고: `AGENTS.md` 순서대로 `GEMINI.md`, `kids/core/CORE_CATALOG.md`를 먼저 읽는다.

## 1. 왜 있나 (관찰 단계)
- 사용자가 제미니와 만든 촉감·악기·공방 시제품(단일 HTML, WebGL1·Web Audio, 외부 라이브러리 없음)을 **아이들이 실제로 다시 여는지 보려고** 원본 그대로 올린 곳이다.
- 지금은 보상·노션 저장·학습 계측과 **연결하지 않는다**. 보석·사탕·EXP 없음.
- 일주일쯤 지켜본 뒤 아이가 여러 번 다시 연 장난감만 다음 단계(학습 화면 조각으로 새로 짜기, 창작물 저장, 해금 등)로 넘긴다. 나머지는 견본으로 남긴다.

## 2. 파일
| 파일 | 역할 |
| :--- | :--- |
| `kids/playground/tactile/index.html` | 얇은 허브 래퍼. 놀이터 `playground.css` 테마(민수 arcade·민서 hideout)를 쓴다 |
| `kids/playground/tactile/tactile-hub.js` | IIFE. 장난감 목록(`GROUPS`), 카드 그리기, iframe 무대 열고 닫기, 연 횟수 세기 |
| `kids/playground/tactile/vendor/*.html` | **시제품 원본 13개** (아래 표). 고치지 않는다 |

### 장난감 목록 (원본 파일 → 공방 파일)
| id | 이름 | 원본 |
| :--- | :--- | :--- |
| `bapung-3d` | 빅텐트 바풍 | `바풍4.html` (바풍1~3은 옛 판이라 올리지 않음) |
| `slime-lab` | 말랑 슬라임 | `Tactile Slime Lab (1).html` |
| `slime-liquid` | 물 슬라임 | `Tactile Liquid Slime Lab (WebGL).html` |
| `clay-pudding` | 점토 & 푸딩 | `tactile_clay_pudding_lab_v3_…relief.html` (v1은 올리지 않음) |
| `keycap-fidget` | 키캡 피젯 패드 | `키캡 피젯 패드 3D …html` |
| `keycap-bingo` | 키캡 빙고 3×3 | `키캡 빙고 3×3 (3D Mechanical Keycap Bingo).html` (`3_3.html`은 옛 판) |
| `kalimba` | 포켓 칼림바 | `포켓 칼림바 3D …html` |
| `beatpad` | 포켓 비트패드 | `포켓 비트패드 3D …html` |
| `synth` | 포켓 신스 | `포켓 신스 3D …html` |
| `pottery` | 물레 도자기 | `3d_pottery_wheel_studio_3d.html` |
| `marbling` | 수조 마블링 | `수조 마블링 공방 …html` |
| `impasto` | 꾸덕 유화 | `꾸덕 유화 · 나이프 페인팅 공방 …html` |
| `reveal-lab` | 발굴 & 유리 닦기 | `Tactile Reveal Lab — 발굴 & 유리 닦기.html` |

원본 폴더: 사용자 PC `G:\자료\내 컴퓨터\alluploads\프로토타입` (저장소 밖). 학습 드릴 템플릿 두 개(`5분 학습 드릴…`, `my_study_drill.html`)는 장난감이 아니라 올리지 않았다.

## 3. 섬 규칙 (`vendor/` 폴더만의 예외)
- `vendor/*.html`은 **외부 시제품 원본**이다. 폴더 이름이 `vendor`라서 계약 검사(`verify_contracts.py`)의 800줄 검사에서 빠진다. 골디락스 800줄 상한, 공통 코어(`fairy-engine` 등) 사용, 상대 경로 외 규칙 검사 대상이 아니다. 파일마다 2,200~3,800줄이다.
- 손으로 고치지 않는다. 바꿀 때는 새 원본으로 **통째로 바꾸고** 이 표를 고친다.
- 올리기 전 점검: 외부 주소는 Google Fonts만 허용, `fetch`·`XMLHttpRequest`·`eval`·저장소(`localStorage` 등)·카메라·위치 접근이 없어야 한다(2026-11-30 13개 모두 통과).
- 공부방 본체 코드에서 `vendor/` 안의 함수를 불러 쓰지 않는다. 학습 화면에 쓰고 싶은 조각은 원본을 견본 삼아 규칙대로 **새로 짠다**(예: 키캡 빙고 → 받아쓰기 낱말 빙고, 유리 닦기 → 에러리스 힌트).

## 4. 허브 동작 계약
- 카드를 누르면 화면 전체 무대(위 막대 + 아래 iframe)에 `vendor/{id}.html`을 연다. 막대의 「⬅️ 공방으로」와 폰 뒤로 가기 모두 무대를 닫는다(`history.pushState` + `popstate`).
- 닫을 때 iframe을 `about:blank`로 비운 뒤 **요소를 지운다**. 장난감마다 WebGL 문맥·AudioContext가 쌓여 폰이 검은 화면이 되거나 뜨거워지는 것을 막는다. 한 번에 장난감 하나만 연다.
- 소리는 장난감 안을 한 번 눌러야 켜진다(브라우저 자동 재생 규칙).
- 연 횟수: `localStorage['tactile_open_counts_v1'] = { son|daughter: { toyId: { n, last: 'YYYY-MM-DD'(로컬 날짜) } } }`. 이 기기에서만 쓰는 관찰용 값이다. 카드 오른쪽 위 `🔁 n`으로 보인다. 저장이 막혀도 놀이는 된다.

## 5. 진입점
- 놀이터 `kids/playground/index.html` 카드 「촉감 공방」
- 로비 놀이터 모달 `kids/js/lobby_config.js` `PLAYGROUND_ITEMS` (민수·민서 둘 다)

## 6. 다음 단계 후보 (관찰 뒤 정함)
1. 아이가 자주 연 장난감만 남기고 나머지 카드 내리기.
2. 학습 조각 새로 짜기: 키캡 빙고 → 민서 받아쓰기 낱말 빙고, 유리 닦기 → 3·3·3 에러리스 힌트.
3. 창작물 저장(비트 배열·마블링 캡처 → 갤러리), 퀘스트 보상 해금, 학습 시간과 놀이 시간 나누기는 그 뒤에 정한다.
