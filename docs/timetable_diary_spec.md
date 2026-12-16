# 📅 시간표 · 알림장 · 일기 시스템 상세 명세서 (Timetable, Notice & Diary Spec)

> **문서 버전**: v1.0.0 (2026-09-11 기준)  
> **관할 도메인**: 주간 정적 시간표, 실시간 알림장/이벤트 오버레이, 하루 마음 일기 & 종이 일기 아카이빙  
> **상위 헌법**: `GEMINI.md` (프로젝트 규칙 준수)  
> **연계 명세서**: `docs/minsu_learning_profile.md` (민수 맞춤형 인지 프로필), `docs/haru_spec.md` (하루방 연계), `docs/homeschool_spec.md` (공부방 공통 구조)

---

## 1. 시스템 핵심 아키텍처 (2-Track 하이브리드 오버레이)

시간표 시스템은 **오프라인 즉시 렌더링(정적 베이스)**과 **클라우드 실시간 알림장(동적 오버레이)**이 결합된 2-Track 구조로 작동합니다.

```mermaid
graph TD
    A[사용자 접속: timetable.html] --> B{로컬 캐시 / 베이스 시간표}
    B -->|0.01초 렌더링| C[Track 1: 주간 정적 시간표 격자]
    A -->|SWR 백그라운드 fetch| D[노션 듀얼 DB 동기화]
    D -->|정적 수업 DB 32ba...| C
    D -->|알림장 DB e3f9...| E[Track 2: 동적 이벤트 오버레이]
    E --> F[① 상단 긴급 띠배너]
    E --> G[② 요일 헤더 일일 전체 뱃지]
    E --> H[③ 과목 칸 빨간 배지 & 완료 토글]
```

### 1) Track 1: 정적 주간 시간표 (Static Base)
- **역할**: 학기 중 매주 반복되는 월~금 1~6교시(+0교시 아침활동, 하교 후 학원/수영/센터) 기본 수업.
- **방어 원칙**: 노션 통신이 지연되거나 오프라인 환경이어도 `timetable_controller.js`의 `DEFAULT_BASE_TIMETABLE`에 의해 0.01초 만에 화면이 뜨며 절대 백지화되지 않는다.

### 2) Track 2: 동적 이벤트/알림장 오버레이 (Dynamic Overlay)
- **역할**: 특정 날짜의 준비물(🎒), 단축수업/현장학습(🚩), 긴급 학교 공지(📢).
- **3대 노출 레이어**:
  1. **상단 띠배너 (`#topNoticeBannerArea`)**: 적용 범위 `전체 공지`인 긴급 학사 일정.
  2. **요일 헤더 뱃지 (`th .day-event-badge`)**: 적용 범위 `일일 전체`인 단축수업, 행사, 복장, 급식 공지.
  3. **과목 블록 뱃지 (`.lesson-overlay-badge`)**: 적용 범위 `과목별`인 준비물/숙제. 터치 시 모달 팝업 및 **`[챙겼어요! ✅]` 실시간 완료 토글(노션 즉시 패치)** 지원.

---

## 2. 핵심 파일 맵 및 DOM 무결성 가이드 (File Map & DOM Guard)

| 파일 경로 | 핵심 역할 및 무결성 유지 항목 |
| :--- | :--- |
| [`timetable.html`](../timetable.html) | **시간표 뷰포트**: 88줄 초경량 HTML. DOM ID(`gridContent`, `noticeContent`, `filterTabs`, `clockTime`, `topNoticeBannerArea`, `noticeGuideBtn`, `overlayModalPortal`) **절대 변경/삭제 금지**. |
| [`kids/js/timetable_controller.js`](../kids/js/timetable_controller.js) | **기본 시간표·공통 헬퍼**(504줄): `DEFAULT_BASE_TIMETABLE`, 공유 상태, 보기 설정·날짜·공지 판정, `buildGridMap`·`renderLessonCell`. |
| [`kids/js/timetable_grid.js`](../kids/js/timetable_grid.js) | **격자·모달**(424줄): `renderWeeklyGrid`, 모바일 열 너비·스크롤, 상단 공지 배너, `openOverlayItemModal`·`closeOverlayModal`·`openNoticeGuideModal`·`toggleOverlayItemComplete`. |
| [`kids/js/timetable_notices.js`](../kids/js/timetable_notices.js) | **공지·초기화**(281줄): 공지 정렬·`renderNotices`·`renderAll`, 자녀 필터(`setChildFilter`)·툴팁, `loadTimetableData`, 시계·타이머·이벤트 등록. |
| [`kids/css/timetable.css`](../kids/css/timetable.css) | **기본 스타일시트**(458줄): 변수·네온 칠판 테마, 로비 모니터, 주간 격자·공지판. |
| [`kids/css/timetable-overlay.css`](../kids/css/timetable-overlay.css) | **오버레이·반응형 스타일시트**(553줄): 이벤트 띠배너·요일 뱃지·과목 인디케이터, 모달·툴팁·모바일·가로모드·데스크톱 퀵탭 숨김. timetable.css 다음에 로드. |
| [`kids/core/notion-timetable.js`](file:///g:/master-tower/kids-school-main/kids/core/notion-timetable.js) | **노션 시간표 통신 코어**: 워커 프록시 호출, 듀얼 DB 전량 쿼리, 교시 파싱(`parseTimetablePeriodSlot`), 완료 체크 패치. |
| [`daily-diary-base.js`](../kids/core/daily-diary-base.js) → [`daily-diary-forms.js`](../kids/core/daily-diary-forms.js) → [`daily-diary-sync.js`](../kids/core/daily-diary-sync.js) → [`daily-diary-submit.js`](../kids/core/daily-diary-submit.js) | **마음일기 코어**: 순서대로 날짜·로컬 저장·STT·모달, 민서/민수 폼·노션 전송·보상, 조회·캐시 동기화, 제출·목록·전역 바인딩. 클래식 스크립트이며 로더 두 곳과 하루방·국어방·부모 일기장에서 같은 순서로 로드. HTML은 네 태그를 한 줄에 공백 하나로 연결(`?v=20261031-diary-split`). |
| [`kids/config.js`](file:///g:/master-tower/kids-school-main/kids/config.js) | **글로벌 환경 설정**: 워커 프록시 URL, DB ID 모음. |
| [`festival.html`](../festival.html) · [`festival_2026_data.js`](../kids/data/festival_2026_data.js) · [`festival.css`](../kids/css/festival.css) · [`festival_controller.js`](../kids/js/festival_controller.js) | **2026 원신초 학예발표회 안내 (2026-11-20)**: `timetable.html` 상단 `#festivalGuideBtn`에서 진입. 1단계 핵심 요약·민서(1·6·11·13)/민수(5·12)/10번 확인필요 중심 타임라인 + 타 학년 사이 무대·학교 원문 `<details>` 접이식 + 현장 진행 체크(`localStorage`). 시험: `tests/festival-guide.test.mjs`. |

시간표 JS는 기존 `kids/config.js` → `kids/core/notion-timetable.js` 뒤에서 controller → grid → notices 순서로 연달아 로드합니다(클래식 스크립트, 상대 경로, 세 태그 모두 `?v=20261031-timetable-split`). 기존 전역 API·최상위 상태·DOM·통신 방식은 보존합니다. 분리 계약은 [`timetable_controller_split_spec.md`](archive/timetable_controller_split_spec.md), 원문·부분 로드·전역 함수/상태·이벤트/타이머 검증은 [`tests/timetable-split.test.mjs`](../tests/timetable-split.test.mjs)를 따릅니다.

시간표 CSS는 기존 Google Fonts 링크 다음에서 `kids/css/timetable.css` → `kids/css/timetable-overlay.css`를 상대 경로·동일 버전 `?v=20261031-timetable-css-split`으로 바로 다음 줄에 연속 로드합니다. 원본 규칙·선언 순서·들여쓰기를 보존하며 `@import`는 쓰지 않습니다. 분리 계약은 [`timetable_css_split_spec.md`](archive/timetable_css_split_spec.md), 고정 원본 재결합·600줄 상한·블록 경계·참조 검증은 [`tests/timetable-css-split.test.mjs`](../tests/timetable-css-split.test.mjs)를 따릅니다.

---

## 3. 노션 4대 연동 데이터베이스 명세 (Single Source of Truth)

모든 노션 호출은 Cloudflare Worker 프록시(`https://minmin-notion.awslike6.workers.dev/v1/`)를 통과하며, 헤더는 `Content-Type: application/json`, `User-Agent: Mozilla/5.0`을 표준으로 한다.

### 🏛️ DB 1: 고정 정적 시간표 DB (`32ba27115b68828bbda201a1bdce12fc`)
- **용도**: 학기별 매주 반복되는 정규 교과 수업.
- **주요 프로퍼티 스키마**:
  - `수업` (title): 제목 (예: `월요 1교시 난타`, `화요 4교시 국어`)
  - `아이` (select): `민수` | `민서`
  - `요일` (select): `월요일` | `화요일` | `수요일` | `목요일` | `금요일`
  - `교시` (select): `0교시` | `1교시` ~ `6교시` | `방과후` | `하교 후`
  - `과목` (select): `국어`, `수학`, `영어`, `사회`, `과학`, `도덕`, `음악`, `체육`, `미술`, `실과`, `난타`, `도서관`, `하루`, `수영장`, `센터` 등

### 🎒 DB 2: 동적 알림장 및 이벤트 오버레이 DB (`e3f9b3917c2b48bfa3d47db4bd0545fd`)
- **용도**: 특정 일자의 학교 알림장, 과목별 준비물, 행사, 공지사항.
- **주요 프로퍼티 스키마**:
  - `제목` (title): 공지 제목 (예: `알림장`, `국어 알림장`, `주간 글쓰기 과제 (1편)`)
  - `아이` (select): `민수` | `민서` | `공통`
  - `적용 범위` (select): `일일 전체` (요일 헤더) | `과목별` (해당 과목 칸) | `전체 공지` (상단 띠배너)
  - `과목` (select): `과목별` 적용 시 해당 과목 선택 (없으면 빈값)
  - `요일` (select): 적용 요일 (`월요일` 등)
  - `날짜` (date): `{"start": "YYYY-MM-DD"}` 또는 주간 기간형 `{"start": "YYYY-MM-DD", "end": "YYYY-MM-DD"}`
  - `완료` (checkbox): 준비물/과제 완료 여부 (`true` 시 취소선 및 체크)
  - `메모` (rich_text): 상세 숙제 내용 및 공지 본문
  - `알림` (date): 알림장 원본 수신 일자

### 📖 DB 3: [공부방] 아이들 성장 갤러리 & 마음일기 DB (`3dfa27115b688010a85be385f91d64ee`)
- **용도**: 공부방 웹에서 쓴 마음일기(민서), 일기/목표(민수), 종이 일기 전사 기록 및 성장 작품(아카이브) 단일 원천.
- **주요 프로퍼티 스키마**:
  - `식별ID` (title): `{학생}_{날짜} ({시간/부제})` (예: `민수_2026-09-08 (보건 수업과 척추)`, `민서_2026-09-13 (오전 10:40)`)
  - `구분` (select): `마음일기` (민서) | `일기` (민수/부모) | `종이일기` | `작품` | `특별한 날`
  - `주인공` (select): `민수` | `민서` | `부모관리자` | `공동`
  - `날짜` (date): `{"start": "YYYY-MM-DD"}`
  - `제목` (rich_text): 일기 제목 또는 대표 감정/기분 (예: `☀️ 맑음 [🎈 신나요]`, `😎 꿀잼·대만족`)
  - `작가의 한마디/일기본문` (rich_text): **일기 본문 내용 전문** + `[날씨/감정]`, `[나-전달법/다짐]` 수록
  - `AI 대화록 및 일상 기록 DB` (relation): 당일 일상 기록 DB(DB 4)와 **양방향 필수 연동**
  - `가족 칭찬 댓글` (rich_text): 가족들의 따뜻한 피드백 JSON 저장
  - `🏆 트로피`, `❤️ 하트`, `✨ 별`, `👍 최고` (number): 감정 리액션 카운트
  - `페이지 본문(Children)`: 📖 헤딩2 및 콜아웃(💖/⭐/☕), 인용 블록(💬 나-전달법/다짐)으로 가독성 극대화
- **일기장 조회·캐시 동기화 규칙 (`kids/core/daily-diary-sync.js`, 규칙 2026-10-25 / 분리 2026-10-31)**:
  - 조회(`fetchNotionDiaries`)는 `구분`이 `마음일기`·`일기`·`종이일기`인 페이지만 받는다. `특별한 날`·`작품`은 일기장에 들어오지 않는다.
  - 아이 일기장의 `주인공` 조건은 `{아이}` + `부모관리자`다. 부모 모드에서 아이 일기를 대신 쓰면 `주인공: 부모관리자`, 제목 `부모관리자_{날짜} ({아이} {구분})`로 저장되기 때문이다. `공동`은 넣지 않는다.
  - 노션이 단일 원천이다. 신규 DB를 다음 페이지 없이 끝까지 받은 동기화에서는, 그 아이의 노션 연동 캐시 항목(`notionPageId`) 중 결과에 없는 것을 `localStorage['mimi_daily_diaries']`에서 지운다(`pruneStaleNotionEntries`). 예전에 캐시에 들어간 `특별한 날`과 노션에서 지운 일기가 이때 정리된다.
  - 노션에 아직 안 올라간 로컬 일기와 저장 후 10분이 안 된 항목은 지우지 않는다. 레거시 DB 폴백 결과나 `has_more`가 남은 결과로는 정리하지 않는다.
  - **회귀 시험 (일기 조회·파서·동기화를 고쳤으면 커밋 전에 필수)**: `node scripts/verify_diary_sync.js`가 `PASS`로 끝나야 한다(실패 시 종료 코드 1). 실제 노션 데이터로도 보려면 `--live`(조회만). 고친 코드를 실제로 불러 예전 코드가 오염시킨 캐시에서 시작하므로, 조회 조건만 세는 검증으로 대신하지 않는다.

### 🏡 DB 4: 라이프 메인 당일 일상 기록 DB (`392a27115b6880dba5eede7ff33a22b9`)
- **용도**: 하루의 모든 활동(일상, 일기, 개발 타임라인, 운동)을 총망라하는 부모-패밀리 통합 일지.
- **연동 규칙**: 일기나 개발 타임라인 등록 시 당일 레코드(`YYYY-MM-DD 일상 기록`)가 없으면 자동 생성 후 관계형으로 연결한다.

---

## 4. 실전 알림장 등록 4대 헌법 (Operational Rules)

알림장 입력 시 아래 4대 규칙을 절대적으로 준수한다.

### 📜 규칙 ①: 실행일(내일 등교일) 기준 등록 원칙 (SSOT)
- **원칙**: *"알림장은 받은 날이 아니라, 아이가 가방을 메고 학교에 가는 날(내일 등교일)의 시간표에 꽂아둔다!"*
- **이유**:
  - **오늘 저녁 가방 쌀 때**: '내일' 세로 한 줄만 위에서 아래로 훑어보면 [하루 전체 공지 + 과목별 준비물]이 한눈에 파악됨.
  - **내일 아침 등교 직전**: 당일 시간표 헤더에 알림장이 그대로 살아있어 빼먹지 않고 최종 점검 가능.
  - **수신 시각 보존**: 알림장 수신 시간은 노션의 `생성일(created_time)` 및 `알림` 속성에 안전하게 자동 보존됨.

### 📜 규칙 ②: 주간 과제(글쓰기/독서록 등) 기간형 등록
- **원칙**: 1주일 중 1회 수행하는 과제는 시작일~종료일 **기간형(`start: 월요일, end: 금요일`)**으로 등록한다.
- **효과**: 한 주 내내 시간표 상단/공지판에 상시 유지되며, 과제를 완수한 날 화면에서 **`[챙겼어요! ✅]`**를 누르면 깔끔하게 완료(취소선) 처리된다.

### 📜 규칙 ③: 인지 부하 차단 (아이 맞춤 정제 원칙)
- **원칙**: 학교 전체 알림장 내용 중 우리 아이가 제외되거나 해당하지 않는 안내(예: 민수 제외 학습지 공지 등)는 **공지 본문에서 과감히 삭제**하고 등록한다.
- **이유**: 불필요한 공지는 민수와 민서에게 "나도 이걸 해야 하나?"라는 불필요한 혼선과 불안감을 유발하므로, 아이가 직접 해야 할 핵심 미션만 정제하여 등록한다.

### 📜 규칙 ④: 원문 100% 충실 원칙 (임의 추측·고정 시간표 일정 끼워넣기 절대 금지)
- **원칙**: 학교 선생님이 보내주신 **알림장 원문 내용에만 100% 충실**하며, 부모님이 인입해 준 텍스트에 없는 내용을 에이전트가 자의적으로 추측하여 추가하지 않는다.
- **이유**:
  - 수영장, 센터, 피구 등 고정 정규 수업은 이미 주간 정적 시간표 격자(Track 1)에 상시 노출되어 있으므로, 알림장에 중복 표기할 필요가 없다.
  - "하교 후 수영장 챙기기"처럼 원문에 없는 항목을 임의로 끼워 넣으면 문구 왜곡 및 불필요한 혼선을 초래한다.
  - 알림장 오버레이(Track 2)는 오직 선생님이 전달한 **실제 공지·과제·준비물 팩트만**을 정제하여 수록한다.

### 🛠️ 등록 도구: `master-tower/scripts/register_notices.py` (2026-10-27~)
- 날짜별 사본(`register_notices_MMDD.py`)을 만들지 않는다. 그날 알림장을 데이터 파일 `master-tower/scratch/notices/YYYY-MM-DD.json`(git 제외)에 적고 도구 하나로 등록한다.
- 데이터 형식: `{"받은날": "YYYY-MM-DD", "알림장": [{"제목", "아이", "적용 범위", "과목"(과목별만), "날짜", "끝날짜"(기간형만), "메모"(문자열 또는 줄 목록)}]}`
  - `받은날` → 노션 `알림`, `날짜` → 등교하는 날(규칙 ①), `끝날짜`가 있으면 기간형(규칙 ②).
  - `요일`은 `날짜`에서 자동 계산하므로 적지 않는다.
- 실행: 먼저 `python -X utf8 scripts/register_notices.py scratch/notices/YYYY-MM-DD.json --dry-run`으로 확인한 뒤 `--dry-run` 없이 등록한다 (master-tower 루트에서).
- 같은 제목·아이·날짜가 이미 있으면 건너뛰므로 다시 실행해도 중복되지 않는다. 데이터에 오류(아이·적용 범위 값, 과목 누락, 날짜 형식)가 하나라도 있으면 아무것도 등록하지 않고 오류 목록을 보여 준다.
- 웹 자동 수신: [`notice_web_intake_spec.md`](notice_web_intake_spec.md)

---

## 5. 종이 일기 ➔ 디지털 전사 & 영구 아카이빙 파이프라인

아이들이 공책이나 스케치북에 손글씨로 쓴 일기는 다음 절차에 따라 보존한다:

```mermaid
graph LR
    A[종이 일기 사진 업로드] --> B[AI 시각 OCR 전사]
    B --> C[맞춤법 교정 & 격려 피드백]
    B --> D[노션 성장 갤러리 & 마음일기 DB 3dfa... 등록]
    D --> E[당일 일상 기록 DB 392a... 관계형 연동]
    A --> F[uploads/ex/갤러리/{학생}/ 안전 저장]
    F --> G[build_gallery.py 실행 ➔ kids-archive 배포]
```

1. **텍스트 전사(OCR)**: 아이의 문장 구조, 귀여운 표현(예: 중성화 수술 ➔ 포경수술), 오탈자 수정 흔적(`않하고` ➔ `안 하고`)을 세심하게 읽어내어 기록한다.
2. **노션 DB 적재**: DB 3(`3dfa...`)의 `작가의 한마디/일기본문` 필드에 본문을 넣고, 본문 블록에도 예쁜 콜아웃과 문단으로 구성하여 등록한다.
3. **영구 미디어 보관**:
   - 원본 사진은 `uploads/ex/갤러리/{학생}/YYYYMMDD_{학생}일기_{주제}.jpg`로 복사.
   - `build_gallery.py` 실행 시 1200px 압축 후 영구 보존소인 **`kids-archive`** (`https://github.com/awslike6-web/kids-archive`)에 배포되어 12년 성장 아카이브로 영구 보존된다.
4. **손글씨 종이일기 원본 보존 & 노션 연동 표준 파이프라인 (`scripts/sync_paper_diaries.py`) [구축 완료]**:
   - **원본 수납**: `kids-school-main/uploads/ex/일기/{학생}/`
   - **영구 배포**: `kids-archive/assets/media/{학생}/paper_diary/paper_diary_{학생}_{YYYYMMDD}_{주제}.jpg` (EXIF 보정, 1400px 최적화)
   - **GitHub CDN 참조**: `https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/{학생}/paper_diary/...`
   - **노션 블록 레이아웃 표준 (Page content 카드 뷰 최적화)**:
     - **단순 종이 사진만 업로드 시 (`구분: 종이일기`)**: 1번 블록에 고화질 손글씨 이미지 블록(`image external`) 배치 ➔ 노션 카드 썸네일에서 손글씨 사진이 바로 노출.
     - **텍스트 전사 완료 시 (`구분: 일기`)**: 1번 블록(아이가 쓴 일기 텍스트 paragraph ➔ 카드 요약 텍스트 노출) + 2번 블록(다짐/한마디 callout) + 3번 블록(고화질 손글씨 원본 image external 블록 연동).
   - **일괄 재구성 보호**: `scripts/update_diary_page_blocks.py` 실행 시에도 기존 image 블록이 절대 유실되지 않고 자동 보존됨.

---

## 6. 2026학년도 2학기 최신 확정 정규 시간표 (Single Source of Truth)

### 👦 민수 (초등학교 5학년 2학기)
- **월요일**: 1.도덕 / 2.음악 / 3.영어 / 4.체육 / 5.수학 / 6.국어
- **화요일**: 1.과학 / 2.과학 / 3.사회 / 4.국어 / 5.미술 / 6.미술
- **수요일**: 0.피구(아침) / 1.사회 / 2.영어 / 3.창체(체육) / 4.국어 / 5.수학 / 8.센터
- **목요일**: 1.과학 / 2.영어 / 3.체육 / 4.음악 / 5.사회 / 6.수학
- **금요일**: 0.피구(아침) / 1.실과 / 2.실과 / 3.국어 / 4.국어 / 5.체육 / 6.창체 / 8.센터

### 👧 민서 (초등학교 1학년 2학기)
- **월요일**: 1.난타 / 2.도서관 / 3.국어 / 4.수학 / 5.하루 / 8.수영장
- **화요일**: *(미확정 · 확보 시 추가 등록)*
- **수요일**: 1.체육 / 2.체육 / 3.국어 / 4.수학 / 5.하루
- **목요일**: 1.난타 / 2.국어 / 3.수학 / 4.하루 / 8.수영장
- **금요일**: 1.체육 / 2.체육 / 3.수학 / 4.하루

---

## 7. 대화방 도메인 경계 가드 및 타 시스템 연동 규칙

1. **전담 대화방 우선 원칙 (규칙 13항)**:
   - 본 대화방은 **[시간표 · 알림장 · 일기 전담 관제실]**이다.
   - 자산 관제탑, PnC 금융봇, 타 과목 교과 학습 등의 지시가 인입될 경우, 임의로 코드를 수정하지 않고 반드시 1회 확인을 요청한다.
2. **부모 모드 특권 UI (`noticeGuideBtn`)**:
   - 시간표 웹 접속자가 `아빠`, `엄마`, `어른`, `admin` 또는 모니터 뷰일 때만 **`[💡 알림장 등록 가이드]`** 버튼을 노출한다.
3. **작업 완료 후 노션 타임라인 기록 의무화 (규칙 2항)**:
   - 시간표 코드 수정 및 깃 푸시 완료 후 반드시 다음 스크립트를 실행하여 3계층 개발 DB에 기록한다:
     ```bash
     python scripts/log_dev_timeline.py --part "공부방" --zone "기지국 공통" --stage "완료" --title "작업 내용" --summary "세부 요약" --url "https://github.com/awslike6-web/kids-school"
     ```
