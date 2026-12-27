# 🎨 꿈나무 갤러리 · 성장 아카이브 상세 명세서 (Gallery & Growth Archive Spec)

> **문서 버전**: v2.8.0 (2026-10-29 기준, 자작 캐릭터 파트너·미니 런 추가)
> **관할 도메인**: 꿈나무 갤러리 웹(`gallery.html`), 특별한 날 추억 피드(`family-media.js`, `haru-special-days.js`), 12년 성장 미디어 단일 원천(`kids-archive`), 작품·특별한 날 등록 도구(`scripts/sync_quick_upload.py` → `build_gallery.py` / `add_activity_photo.py`)  
> **상위 헌법**: `g:/master-tower/GEMINI.md`, `kids-school-main/GEMINI.md`  
> **연계 명세서**: [`docs/timetable_diary_spec.md`](timetable_diary_spec.md) (종이일기·일기장 격리 규칙), [`docs/haru_spec.md`](haru_spec.md) (하루방 특별한 날 연계)

---

## 0. 등록 도구 원칙

- 갤러리 작품 등록("갤러리 작품 등록해줘", "사진 묶어서 등록해줘", "퀵업로드 등록해줘")은 관제탑 루트의 **`python -X utf8 scripts/sync_quick_upload.py`** 하나로 처리한다.
- 등록할 때마다 일회성 스크립트(`process_*.py`, `register_*_notion.py` 등)를 새로 만들지 않는다. 옵션이 모자라면 `sync_quick_upload.py` 본체를 고친다.
- 특별한 날 등록("특별한 날 등록해줘", "행사 사진 올려줘")도 같은 입구 `sync_quick_upload.py`(`--cat "특별한 날"`, 폰 큐 `구분: 특별한 날`)로 한다. 입구가 빌더 `kids-school-main/scripts/add_activity_photo.py`를 불러 쓴다 (§5). 사진함 원본(`special-days.json`)을 손으로 고치거나 행사 사진을 작품 경로(`build_gallery.py`)로 올리지 않는다.

---

## 1. 시스템 핵심 아키텍처 & 동기화 계약

### 1) kids-archive 영구 보존 단일 원천 원칙
- **12년 성장 기록 영구 보존**: 초등/중등/고등 12년간의 모든 작품과 상장은 영구 보존용 단일 원천 레포지토리인 **`kids-archive`** (`https://github.com/awslike6-web/kids-archive`)에만 보관합니다.
- **공부방 레포지토리(kids-school) 0MB 경량화**: `kids-school`은 작품 사진을 내부에 저장하지 않으며, `kids-archive`의 GitHub CDN 링크(`https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/...`)를 직접 참조합니다.

- **사람이 나온 사진은 공개 저장소에 두지 않는다 (2026-12-20)**: 특별한 날 사진·글과 종이 일기는 비공개 저장소 `family-data/kids_media`(가족 사진함)가 원천이고, 화면은 가족 키로 서버에서 받는다. 서버·올리기 계약은 관제탑 `docs/family_media_spec.md`.

### 2) 작품 등록 흐름
갤러리 작품은 아래 4곳이 함께 맞아야 웹·모바일·노션에서 빠짐없이 보입니다. `sync_quick_upload.py`가 한 번에 처리합니다.

```mermaid
flowchart TD
    A["사용자 등록 지시<br>(폰 퀵업로드 / PC 로컬 사진·다중사진·MP4 영상)"] --> B["python -X utf8 scripts/sync_quick_upload.py"]
    B --> C["① kids-archive 영구 미디어 최적화 배포<br>(assets/media/... + data/archive-master-data.js)"]
    B --> D["② kids-school 프론트 데이터 갱신<br>(gallery-meta.json ➔ gallery-data.js)"]
    D --> E["③ 데이터를 가리키는 ?v= 를 내용 해시로 다시 찍기<br>(version_stamp.py ➔ 모바일 즉시 반영)"]
    B --> F["④ 노션 성장 갤러리 DB (3dfa2711...) 작품 카드 Upsert<br>(식별ID = art_... 1:1 일치 + 당일 일상 392a... 연동)"]
```

### 3) 지켜야 할 계약
1. **웹 데이터 누락 금지**: 노션(`3dfa2711...`)과 `kids-archive`에만 올리고 `gallery-meta.json` + `build_gallery.py`(`gallery-data.js`)를 갱신하지 않으면 **공부앱 갤러리(`gallery.html`)에 카드가 나타나지 않는다.** (`gallery-data-sync.js`는 `DEFAULT_GALLERY_DATA`에 있는 카드를 기준으로 노션과 동기화함)
2. **노션 `식별ID` 1:1 일치**:
   - 노션 성장 갤러리 DB(`3dfa27115b688010a85be385f91d64ee`)의 제목 속성 **`식별ID`**는 프론트엔드 데이터의 `id`와 글자 하나 틀리지 않고 같아야 한다.
   - 갤러리 작품: `art_{minsu|minseo|together}_{파일베이스명}` (예: `art_minsu_20261020_moodlight_real`)
   - 특별한 날: `evt_...` (예: `evt_minseo_pet_trainer_20261022`)
   - ❌ 금지: `[작품] 민수_2026-10-25 (...)`처럼 한글 제목을 `식별ID`에 넣으면 웹-노션 동기화가 끊어진다. (폰 퀵업로드 임시 카드 `[퀵업로드] ...`는 PC 등록 때 `art_...`로 바뀐다, §3①)
   - 노션 카드에 쓰는 속성 이름은 [`docs/notion_schemas_school.md`](notion_schemas_school.md)의 `3dfa2711...` 표에 있는 것만 쓴다. `분야`(카테고리) 속성은 노션에 없으므로 `gallery-meta.json`에만 둔다.
3. **당일 일상 연결**: 작품 카드의 `AI 대화록 및 일상 기록 DB` 연결은 작품 날짜의 일상 페이지(`392a...`)로 한다. 오늘 작품인데 그날 일상 페이지가 아직 없으면 `sync_quick_upload.py`가 개발 타임라인 기록과 같은 함수(`log_dev_timeline.get_or_create_daily_log_page`)로 만들어 연결한다. 지난 날짜는 있는 페이지만 연결하고, 없으면 경고만 하고 비워 둔다(2026-10-28, 작품 등록이 그날 첫 작업이라 연결이 빠지던 문제).
4. **일기장 분리**: 민서/민수 일기장(`kids/core/daily-diary-base.js` → `daily-diary-forms.js` → `daily-diary-sync.js` → `daily-diary-submit.js`, 클래식 스크립트 순차 로드)의 조회·파서·동기화는 `daily-diary-sync.js`가 맡으며 `구분`이 `마음일기`·`일기`·`종이일기`인 항목만 표시한다. 작품 카드는 `구분: 작품`, 특별한 날 카드는 `구분: 특별한 날`로 지정해 일기장에 섞이지 않게 한다.
5. **모바일 캐시 버스팅**: `gallery-data.js`가 바뀌면 그 파일을 가리키는 `?v=`(gallery.html 등)도 바뀌어야 스마트폰에서 새로고침 시 바로 새 작품이 뜬다. 입구(`sync_quick_upload.py`)가 데이터를 쓴 **뒤에** `scripts/version_stamp.py`(→ `node scripts/stamp_versions.mjs --only …`)로 그 자리만 내용 해시로 맞추고 같은 커밋에 넣는다. 등록 전부터 커밋 안 한 다른 변경이 있던 화면은 자동 커밋에서 빼고, 그런 화면이 있거나 node가 없어 도장을 못 찍으면 **커밋만 하고 자동 푸시는 멈춘다**(안내대로 고친 뒤 사람이 푸시). 예전의 시각 글자(`?v=YYYYMMDD-HHMM`)는 버전 시험(`tests/version-stamps.test.mjs`)을 깨뜨려 자동 푸시가 막히므로 쓰지 않는다(2026-11-27).

---

## 2. 핵심 파일 맵 및 저장소 구조 (File Map)

| 위치 / 저장소 | 파일 경로 | 핵심 역할 |
| :--- | :--- | :--- |
| **`master-tower`** | [`scripts/sync_quick_upload.py`](file:///g:/master-tower/scripts/sync_quick_upload.py) | **[작품·특별한 날 등록 진입점] 폰 퀵업로드 + 로컬 사진/다중사진/동영상 + 노션 카드 Upsert + 양쪽 Git 푸시**. 특별한 날은 빌더 `add_activity_photo.py`로 넘김(§5). 노션 실패 시 ❌ 원문을 보여 주고 종료 코드 1 |
| **`kids-school`** | [`kids-school-main/scripts/build_gallery.py`](file:///g:/master-tower/kids-school-main/scripts/build_gallery.py) | `uploads/ex/갤러리/` 스캔 ➔ 1200px EXIF 보정 리사이즈 ➔ `kids-archive` 배포 ➔ `gallery-data.js` & `archive-master-data.js` 생성 (`subImages`, `videoUrl`, `videoBtnText` 지원) |
| **`kids-school`** | [`kids/data/gallery-meta.json`](file:///g:/master-tower/kids-school-main/kids/data/gallery-meta.json) | 개별 작품 커스텀 메타데이터 (`title`, `category`, `date`, `grade`, `artistNote`, `subImages`, `videoUrl`, `videoBtnText`) |
| **`kids-school`** | [`kids/data/gallery-data.js`](file:///g:/master-tower/kids-school-main/kids/data/gallery-data.js) | 프론트엔드 갤러리 작품 마스터 데이터 (`DEFAULT_GALLERY_DATA`) |
| **`kids-school`** | [`scripts/add_activity_photo.py`](../scripts/add_activity_photo.py) | **[특별한 날 빌더]** 사진 EXIF 보정·1200px ➔ `family-data/kids_media/media/{아이}/activities/` ➔ `special-days.json` id upsert (비공개). 입구 `sync_quick_upload.py`가 불러 씀 |
| **`family-data`** (비공개) | `kids_media/special-days.json` | 특별한 날 글의 단일 원천 `{"items":[…]}`. 갤러리 특별한 날 탭과 하루방이 서버를 거쳐 함께 읽음 |
| **`kids-school`** | [`kids/core/family-media.js`](../kids/core/family-media.js) | `window.FamilyMedia`: 가족 키로 목록 받기, 키 없음·틀림·오류 안내 상자, 만료된 사진 주소 다시 받기 |
| **`kids-school`** | [`kids/common_space/photobook.html`](../kids/common_space/photobook.html) · `photobook.js` · `photobook.css` | 한 해 책 넘겨보기 (§5-5). 갤러리 `📖 2026 가을·겨울 책` 단추에서 연다 |
| **`kids-school`** | [`kids/common_space/gallery.html`](file:///g:/master-tower/kids-school-main/kids/common_space/gallery.html) | 꿈나무 갤러리 & 특별한 날 통합 뷰포트 |
| **`kids-school`** | [`kids/common_space/gallery_controller.js`](file:///g:/master-tower/kids-school-main/kids/common_space/gallery_controller.js) | 갤러리/특별한 날 탭 전환, 필터, 카드 그리드 렌더러 |
| **`kids-school`** | [`kids/common_space/gallery-data-sync.js`](file:///g:/master-tower/kids-school-main/kids/common_space/gallery-data-sync.js) | 로컬 스토리지 및 노션 DB(`3dfa2711...`) 실시간 양방향 동기화 |
| **`kids-school`** | [`kids/common_space/gallery-modal-manager.js`](file:///g:/master-tower/kids-school-main/kids/common_space/gallery-modal-manager.js) | 상세 모달 뷰어 (다중 사진 썸네일 스위처 + `🎬 3D 회전영상` 인라인 `<video>` 플레이어 지원) |
| **`kids-school`** | [`kids/common_space/gallery.css`](file:///g:/master-tower/kids-school-main/kids/common_space/gallery.css) | 갤러리 변수·테마·내비·히어로·통계·필터·3D 카드 스타일 (406줄) |
| **`kids-school`** | `kids/common_space/gallery-modal.css` | 라이트박스·스티커·방명록·등록 모달·빈 상태·뷰 스위처 (455줄). `gallery.css` 바로 다음에 같은 `?v=20261031-gallery-split`로 로드. `tests/gallery-css-split.test.mjs`가 원문 재결합·로드 계약 검증 |
| **`kids-school`** | `kids/common_space/gallery-spot-diff.js` | `GallerySpotDiff` 놀이·부모 좌표 추출·RGB 차이 검수. 모달 매니저보다 먼저 로드 |
| **`kids-school`** | `kids/common_space/gallery-play-zone.js` · `gallery-puzzle.js` · `gallery-puzzle-core.js` | 놀이 구역·카드 표시·작품 퍼즐. 새 작품은 등록만 하면 퍼즐이 된다(따로 등록할 것 없음). 계약: [`gallery_puzzle_spec.md`](gallery_puzzle_spec.md) |
| **`kids-school`** | `kids/common_space/gallery-mini-runner.js` | `GalleryMiniRunner` 장착 버튼·토스트·60초 미니 런·순수 물리 API |
| **`kids-school`** | `kids/common_space/gallery-3d-layout.js` · `gallery-3d-scene.js` · `gallery-3d-hall.js` · `gallery-3d.css` | `🏛️ 3D 전시관`(보기 전용). 지금 필터의 작품을 복도 벽 액자로 걸고 액자를 누르면 앞에 선 뒤 `🔍 크게 보기` 버튼으로 상세 창 진입. 등록 자료는 따로 필요 없음(`imageUrl`·`hasCutout`·`characters[0]`을 그대로 씀). 명세 [`gallery_3d_hall_spec.md`](gallery_3d_hall_spec.md) |
| **`kids-school`** | `kids/subjects/quest/monster_roster.js` | 갤러리 파트너·최고 기록의 자녀별 로컬 저장 원천, 민수 로스터 동적 항목 |
| **`kids-archive`** | [`kids-archive/data/archive-master-data.js`](file:///g:/master-tower/kids-archive/data/archive-master-data.js) | 12년 성장 포트폴리오 마스터 DB |
| **`kids-archive`** | `kids-archive/assets/media/{minsu|minseo|together}/` | 웹 최적화된 고화질 영구 사진(`.jpg`/`.png`) 및 영상(`.mp4`) |

---

## 3. 상황별 실행 명령어

모든 명령은 관제탑 루트(`g:/master-tower`)에서 실행합니다.

### ① 폰 퀵업로드 2단계
- **화면 조건 (2026-12-12)**: 입구는 첫 화면(`index.html`)·로비·부모 일기장·갤러리 네 곳이다. 네 화면 모두 `kids/config.js`(`FamilyAuth`)를 먼저, `quick-uploader.js`를 그 뒤에 싣는다. `config.js`가 빠지면 가족 키가 실리지 않아 401로 모두 거절된다(2026-12-03~12 첫 화면 사고, 시험 `tests/quick-uploader.test.mjs`).
- **실패하면 사진을 지우지 않는다**: 키가 없거나 틀리면 키 창을 띄우고, 전송에 실패하면 사진·메모를 창에 둔 채 「다시 시도하기」를 보여 준다. 다시 보내도 같은 번호(`id`)라 두 번 등록되지 않는다. 사진 없이 노션 카드만 만들던 우회는 없앴다.
- **1단계 (폰, 현장)**: 스마트폰 브라우저에서 퀵업로더(`kids/core/quick-uploader.js`) 접속 ➔ 사진 촬영/선택 ➔ 자녀(민서/민수) 선택 ➔ 메모 작성 ➔ 전송. Cloudflare Worker(`workers/minmin-notion`)가 노션 성장 DB에 임시 카드를 만들고, 그 카드 번호(`notionPageId`)와 함께 사진을 대기 큐에 넣는다:
  - `식별ID`: `[퀵업로드] 자녀_YYYY-MM-DD (메모)`
  - `구분`: 업로드 때 고른 분류(`작품`, `상장`, `종이일기`, `특별한 날`), `주인공`: `민서`·`민수`(엄마·아빠는 `부모관리자`)
- **2단계 (PC)**: 사용자가 **"퀵업로드 올린 거 등록해줘"**라고 하면 아래 명령을 1회 실행한다. 대기 큐 사진을 `uploads/ex/`로 내려받아 `gallery-meta.json`에 등록하고, 빌드·캐시 버스팅·양쪽 Git 푸시까지 끝낸다.
  - 작품·상장은 임시 카드의 `식별ID`를 `art_...`로, `구분`을 `작품`으로 바꾸고 사진 블록을 붙인다. 카드 번호가 없는 옛 큐 항목은 `art_...`로 찾아 갱신하거나 새로 만든다. 같은 `art_...` 카드가 이미 있으면 그 카드를 갱신하고, 남은 임시 카드는 노션에서 직접 지우라고 안내한다.
  - 노션까지 성공한 항목만 대기 큐에서 지운다. 실패한 항목은 큐에 남아 다음 실행 때 다시 처리된다.
  - 특별한 날 사진은 `uploads/ex/갤러리/하루아카이브/{민서|민수|공통}/`에 내려받아 빌더로 등록하고, 임시 카드를 `evt_...`로 바꾼다 (§5). 작품 메타(`gallery-meta.json`)에는 넣지 않는다.
  - 종이일기 임시 카드는 이 도구가 바꾸지 않는다 ([`timetable_diary_spec.md` §5](timetable_diary_spec.md)).
```bash
python -X utf8 scripts/sync_quick_upload.py
```

### ② PC 로컬 사진(단일/다중) + MP4 동영상 ➔ 갤러리 작품 등록
사용자가 다운로드 폴더(`E:\Downloads\...` 등)의 작품 사진 1장 또는 여러 장, 회전 동영상(`.mp4`)을 주며 갤러리에 등록해 달라고 할 때:
```bash
python -X utf8 scripts/sync_quick_upload.py \
  --author "민수" \
  --cat "만들기/공예" \
  --date "2026-10-25" \
  --id "art_minsu_20261020_moodlight_real" \
  --title "은하수 달님과 별빛 마을 원통 무드등 (실물 & 도안 & 3D 회전영상)" \
  --file "E:/Downloads/Mobile Devices/20261020_165921.jpg" \
  --sub-files "E:/Downloads/Mobile Devices/20261025_114413.jpg" \
  --video "C:/Users/pc/Downloads/Rotating_cylindrical_artwork.mp4" \
  --video-btn "3D 회전 AI 영상 감상하기 🔄" \
  --note "검은색 도화지에 집과 나무, 달님과 은하수를 그려 완성한 원통 무드등 작품입니다."
```
- `--file`과 `--sub-files`는 `kids-school-main/uploads/ex/갤러리/{민수|민서}/`에 정식 파일명으로 복사됩니다.
- `--video`에 로컬 `.mp4` 경로를 넘기면 `kids-archive/assets/media/...`에 복사되고 CDN URL이 `videoUrl`로 연결되어, 모달의 `🎬 3D 회전영상` 탭과 하단 버튼에서 인라인 재생됩니다.
- 노션 카드 등록이 실패하면 마지막 줄에 `⚠️ [일부 실패]`가 뜨고 종료 코드가 1입니다. 이때는 완료로 보고하지 말고 ❌ 메시지(노션 오류 원문)를 그대로 보고한다.

### ③ 손글씨 종이일기 사진
- 종이일기는 갤러리 작품이 아니므로 [`docs/timetable_diary_spec.md` §5](timetable_diary_spec.md)의 전용 도구 `python -X utf8 scripts/sync_paper_diaries.py`를 사용합니다.

### ④ 기존 작품에 틀린그림찾기 연결
```bash
python -X utf8 scripts/sync_quick_upload.py --id "art_minsu_20261028_paldo_bibimmyeon" --author "민수" --diff-file "E:/Downloads/paldo_diff.jpg" --diff-spots "E:/Downloads/spots.json"
```
- `--diff-file`: 로컬 변형 그림. `uploads/ex/갤러리/{작가}/{원본베이스}_diff{확장자}`로 복사합니다.
- `--diff-spots`: spots 배열 JSON 파일 경로를 우선으로 읽습니다. `[`로 시작하는 JSON 문자열도 허용합니다.
- 한 옵션만 지정하면 기존 `spotDiff`의 나머지 값을 유지합니다. 둘 다 생략하면 기존 값이 그대로 남습니다. 신규 연결은 두 값을 모두 채워야 합니다.
- 잘못된 좌표·없는 입력 파일은 복사·메타 저장·큐 처리 전에 종료 코드 1로 거절합니다. `--id`와 차이 옵션만으로 기존 작품을 갱신할 수 있으며 제목·날짜·설명을 보존합니다.
- `--no-push`는 원격 푸시만 생략하며 기존 도구의 로컬 커밋 동작은 유지합니다. 노션 시험은 임시 환경에서 큐 조회를 모의하고 제목 옵션 없이 실행합니다.

---

## 3-1. 사진·동영상의 촬영 위치 지우기

- 공개 저장소에는 촬영 위치가 든 사진·동영상을 올리지 않는다. 갤러리·특별한 날 사진은 빌더가 새로 저장하면서 빠지고, 동영상은 입구(`sync_quick_upload.py`)가 아카이브 사본에서 지운다(내 원본 파일은 그대로).
- 교과서·실험 사진처럼 도구 없이 폴더에 직접 넣는 파일은 커밋 검사가 막는다. 관제탑에서 `python -X utf8 scripts/photo_meta.py --strip <파일>`로 지우고 다시 `git add` 한다. 화소는 그대로이고 위치·기종·촬영 시각만 빠진다.
- 원격에서는 `tests/photo-location.test.mjs`가 공부방 사진 전체를 다시 본다.

---

## 4. 다중 사진 번들링 (사진 2장 이상 1개 카드 묶기)

- **원칙**: 수료증(표지+본문), 만들기 과정 사진, 입체 작품 등 같은 대상의 사진이 2장 이상이면 갤러리 카드를 여러 개로 쪼개지 않고 **1개의 카드로 묶습니다.**
- **구현 방식**:
  - 등록 도구에서는 대표 사진을 `--file`, 나머지를 `--sub-files`(쉼표 구분)로 넘긴다. 이미 `uploads/ex/갤러리/`에 있는 파일이면 `--sub`에 파일명만 쓴다.
  - 결과적으로 `gallery-meta.json`의 해당 작품 항목에 `"subImages": ["파일명2.jpg", "파일명3.jpg"]`가 기록된다.
  - 빌더가 이를 `galleryImages` 배열로 묶고, 갤러리 카드에 **`📷 N장` 배지**와 모달 썸네일 스위처를 자동으로 만든다.

---

## 5. 특별한 날 등록

### 1) 원천과 화면
- **원천은 비공개 `family-data/kids_media/special-days.json` 하나다 (2026-12-20).** 화면은 `kids/core/family-media.js`(`FamilyMedia.load()`)로 서버 `GET /api/family-media/special-days`에서 받는다. 갤러리 특별한 날 탭(`gallery-data-sync.js`)과 하루방(`haru-special-days.js`, [`docs/haru_spec.md`](haru_spec.md) §3-3)이 같은 목록을 읽는다.
- **가족 키가 없으면** 특별한 날 자리에 「🔒 가족 키를 넣으면 추억이 보여요」와 키 넣기 버튼이 나온다. 작품 탭은 키 없이 그대로 보인다.
- **기기에 남기지 않는다**: 서버에서 받은 글과 사진 주소는 localStorage에 저장하지 않는다(주소는 12~24시간 뒤 닫힌다). 화면에서 직접 쓴 추억(`evt_custom_…`), 반응, 제목·설명 수정만 남긴다.
- 하루방은 지금 아이(`민서`/`민수`)의 행사와 `공동`·`아빠`·`엄마` 행사만 보여 준다. 갤러리는 전부 보여 준다.
- **온 가족 행사의 저장값은 `공동` 하나다.** 노션 `주인공`, 갤러리 '👨‍👩‍👧‍👦 온 가족' 이름표·탭, 아카이브 이름표가 모두 `공동`을 쓴다. 2026-11-06 경동시장을 `공통`으로 저장해 '온 가족 추억' 탭에서 빠졌다. 지금은 빌더 `normalize_author`가 `공통·가족·온가족·함께`를 `공동`으로 바꿔 저장하고, `tests/gallery-data-contract.test.mjs`가 데이터를 검사한다.
- 항목 필드: `id`, `author`(민서·민수·공동·아빠·엄마), `category`(갤러리 특별한 날 분류 6종), `categoryIcon`, `title`, `date`(YYYY-MM-DD), `desc`, `imageUrl`·`galleryImages`(원본에는 `media/…` 상대 경로), `videoUrl`(+`videoBtnText`), 선택 `videos` 배열(하루방 영상 여러 편), `likes`, `stickers`, `comments`.

### 2) 등록 명령 (관제탑 루트에서)
- **폰**: 퀵업로더에서 `특별한 날/체험학습`을 고르고 메모를 적어 올린다 → PC에서 "퀵업로드 올린 거 등록해줘" = `python -X utf8 scripts/sync_quick_upload.py`. 같은 작성자·날짜·메모 사진은 행사 하나로 묶인다. 제목은 메모 첫 줄(`⭐ ...`), 분류는 `소중한 하루`로 들어가니 갤러리 화면 ✏️에서 고친다. 묶인 사진의 임시 카드 중 첫 장 카드를 `evt_...`로 바꾸고, 나머지 임시 카드는 노션에서 직접 지우라고 안내한다.
- **PC 사진**: 먼저 `--dry-run`으로 할 일을 확인하고, 같은 명령에서 `--dry-run`만 빼고 실행한다.
```bash
python -X utf8 scripts/sync_quick_upload.py --cat "특별한 날" --dry-run \
  --author "민서" --date "2026-10-22" --slug pet_trainer \
  --event-cat "학교행사/운동회" --icon "🐕" \
  --title "🐕 진로체험: 반려동물 훈련사와의 따뜻한 만남!" --note "알림장 본문" \
  --file "E:/Downloads/a.jpg" --sub-files "E:/Downloads/b.jpg,E:/Downloads/c.jpg" \
  --video "https://photos.app.goo.gl/..." --video-btn "🎬 그날의 영상 보기"
```
- `--author`: 민서·민수·공동·아빠·엄마 (`공통`·`가족`·`온가족`·`함께`는 `공동`으로 저장). `--event-cat`: 가족/생일파티·생태/텃밭/체험·소풍/현장학습·학교행사/운동회·사계절 자연관찰·소중한 하루(기본). `--slug`: id에 들어갈 영문 이름(없으면 첫 사진 파일 이름). 이미 있는 행사를 고칠 때는 `--id evt_...`.
- `--video`: 로컬 `.mp4/.mov/.webm`은 activities 폴더에 복사, http(s) 주소는 그대로 연결. 노션 카드에는 사진·영상을 붙이지 않고 「가족 사진함에 있어요」 안내 글만 넣는다.
- `--videos-json`: 영상·앨범 링크가 여러 개일 때 `'[{"url":"https://photos.app.goo.gl/...","text":"🏰 퍼레이드 풀영상"},{"url":"...","text":"🎢 놀이기구 모음"}]'`. `--video`가 없으면 첫 항목이 `videoUrl`·`videoBtnText`가 된다. `text` 맨 앞 이모지가 버튼 아이콘이 되므로 `icon`은 생략해도 된다. JSON이 틀리거나 http(s) `url`이 없는 항목이 있으면 등록 전에 종료 코드 1로 멈춘다.
- 화면: 구글 포토·유튜브 같은 공유 주소는 새 창 버튼으로만 열린다. 갤러리 모달의 창 안 `🎬 3D 회전영상` 칸은 `.mp4/.webm/.mov/.m4v` 파일 주소일 때만 나온다.

### 3) 도구가 하는 일 (입구 `sync_quick_upload.py` → 빌더 `kids-school-main/scripts/add_activity_photo.py`)
1. **빌더**: EXIF 회전 보정·긴 변 1200px JPEG(quality 88) → `family-data/kids_media/media/{minseo|minsu|together}/activities/{아이}_{YYYYMMDD}_{slug}_{NN}.jpg`. `special-days.json`에 id `evt_{아이}_{slug}_{YYYYMMDD}`로 upsert(같은 id 재실행은 덮어쓰기, 중복 없음, `likes`·`stickers`·`comments` 보존, 신규는 날짜 순서 자리). 공개 저장소 파일은 바꾸지 않고, `family-data`가 없으면 멈춘다.
2. **입구**: 노션 성장 갤러리 DB(`3dfa2711...`) 카드를 `upsert_notion_gallery_card`로 맞춘다. 속성은 `식별ID=evt_...`, `구분: 특별한 날`, `주인공`(아빠·엄마는 `부모관리자`), `날짜`, `제목`, `작가의 한마디/일기본문`(=desc), 당일 일상 연결(§1-3)만 쓴다. 노션까지 성공한 큐 항목만 큐에서 지운다.
3. **저장·올리기**: `family-data`(비공개) 커밋·푸시 → 관제탑 `scripts/family_media.py`로 서버에 올린다. 실패하면 종료 코드 1이고 원본은 PC에 남으니 `python -X utf8 scripts/family_media.py --push`로 다시 올린다. `--no-push`면 커밋만 하고 서버에 올리지 않는다.
4. **점검표**: 등록한 id로 `verify_gallery_entry.py`를 자동 실행한다(§9). ❌가 있으면 종료 코드 1.
- `--dry-run`은 특별한 날에서만 된다. 큐·파일·Git·노션을 건드리지 않고 id·사진 경로·넣을 항목·바뀔 파일을 출력한다. 빌더 단독 `python -X utf8 scripts/add_activity_photo.py --dry-run ...`(공부방 루트, `--category`)도 같다. 빌더 단독 실제 실행은 노션 카드를 만들지 않으므로 공식 등록은 입구로 한다.
- 시험 사진을 실제 `kids-archive`·`family-data`에 올리지 않는다. 도구 검증은 `--dry-run`과 임시 폴더·모의 노션으로 한다.

### 4) 미디어 폴더 계약
- 특별한 날·하루방 사진은 비공개 `family-data/kids_media/media/{아이}/activities/`, 작품은 `kids-archive` 학년 폴더(`2026_elem_1` 등)에 둔다. 폴더와 학년은 `build_gallery.py school_info`가 **작품 날짜**로 정하고(3월 1일 기준), 이미 등록된 작품은 폴더를 옮기지 않는다. 같은 파일을 작품과 특별한 날에 함께 등록하지 않는다. `tests/media-archive-paths.test.mjs`가 검사한다(2026-10-29 행사 사진 2건이 작품 폴더에 들어간 사고 재발 방지).
- **이름·학교가 보이는 작품 (2026-12-20)**: 수료증·서명·낙관처럼 성과 이름이나 학교가 보이면, 원본은 비공개 `family-data/kids_media/originals/works/`에 두고 공개 아카이브에는 그 부분을 가린 사진을 같은 이름으로 넣는다. 작품 제목·설명에도 성과 학교 이름을 쓰지 않는다. 글은 커밋 검사가 막지만 사진 속 글자는 막지 못하므로 눈으로 확인한다.

### 5) 한 해 책 넘겨보기 (`photobook.html?year=2026`, 2026-12-23)
- 쪽 그림과 안내는 가족 키로 서버(`FamilyMedia.request('book/2026')`)에서 받고 기기에 저장하지 않는다. 만들기·올리기·형식은 관제탑 `docs/family_media_spec.md` §8. 이 저장소에는 책의 사진·글을 넣지 않는다.
- 가로 화면(가로가 세로의 1.2배 이상)은 두 면, 그 밖에는 한 쪽씩 옆으로 넘긴다. 내지 1쪽은 오른쪽 면이다. 밀기·단추·화살표 키·아래 막대로 넘기고, 보던 쪽은 주소의 `#p12`에 남는다.
- 쪽을 누르면 크게 보이고 끌어서 본다. 닫기 단추·Esc·뒤로 가기로 닫는다.
- 영상 단추의 주소는 특별한 날 목록에서 그때 찾는다. 링크를 바꾸면 바로 따라가고, 없는 영상의 단추는 눌리지 않는다.
- 그림은 앞뒤 두 칸까지만 미리 받고 네 칸보다 멀어지면 놓는다(폰 기억 장치). 주소가 닫혀 그림이 안 열리면 그 자리를 눌러 다시 받는다.
- 다음 해 책은 서버에 올린 뒤 `gallery.html`의 단추 주소와 이름만 고친다. 시험: `tests/photobook.test.mjs`.

---

## 6. 노션 저장 규칙 (갤러리 화면)

- 갤러리 화면에서 작품·특별한 날의 제목·날짜·설명을 고치면 `gallery-data-sync.js`가 노션 카드의 `제목`·`날짜`·`작가의 한마디/일기본문`을 바꾸고, 바뀐 내용은 카드 본문에 수정 이력으로 남긴다.
- 분야(카테고리)·동영상 주소는 노션 DB에 속성이 없어 보내지 않는다. 없는 속성을 하나라도 보내면 노션이 저장 전체를 거부한다 (2026-10-27까지 이 문제로 화면 수정이 노션에 저장되지 않았음).
- 이 규칙은 공부방 회귀 시험 `tests/notion-contract.test.mjs`의 갤러리 시험이 지킨다.

## 7. 틀린그림찾기 등록

- 계약: [`gallery_spot_diff_spec.md`](gallery_spot_diff_spec.md). 메타의 선택 필드 `spotDiff`는 `modifiedImage` 파일명과 `spots` 배열입니다. 화면 결과는 `modifiedImageUrl`과 `spots`입니다. 노션 속성·블록 및 아카이브 포트폴리오 데이터에 넣지 않습니다.
- 정답 3~5곳, `x/y` 0~1, `r` 0.03~0.15(그림의 짧은 변 비율), 힌트 1~30자입니다. 빌더는 소수 셋째 자리로 반올림합니다.
- 변형 파일은 단독 카드로 만들지 않습니다. EXIF 보정 후 원본 결과와 같은 픽셀 크기에 맞춥니다. 일반 작품은 RGB/JPEG 품질 85(`.jpg`)로 저장하고, 누끼 작품은 원본 PNG의 알파 채널을 변형본에 입혀 투명 PNG(`.png`)로 저장합니다. 원본과 바뀐 그림의 비율 차이가 1%를 넘으면 제외합니다. 업로드 파일이 없으면 변환된 아카이브 파일을 확인합니다. 오류 시 `⚠️ [spotDiff 제외] {art_id}: {이유}`를 출력하고 작품 카드는 유지합니다.

부모 제작 절차:
- **누끼 작품 제작 절차**: 원본 투명 PNG를 흰 배경 JPG로 합친 그림을 준비해 AI 편집과 `spot_diff_align.py --original`에 쓰고, 등록하면 빌더가 원본 알파 채널을 자동으로 입혀 투명 PNG로 저장·배포합니다 (`spot_diff_align.py`의 투명 원본 거부 규칙 유지).
1. **AI 편집**: 원본 사진(누끼 작품은 흰 배경 합성 JPG)과 함께 「구도·시점·색감은 그대로 두고 지정한 곳만 바꿔 줘」라고 요청합니다. 민서는 크고 분명한 차이 3곳, 민수는 작은 차이 4~5곳을 권장합니다.
2. **분석**: 공부방 루트에서 다음 명령으로 자동 맞춤·후보·검수 그림을 만듭니다. `--id`는 최종 아카이브 원본을 로컬에서 읽습니다. 등록 전 작품은 `--original "원본 경로"`를 씁니다.
   ```bash
   python -X utf8 scripts/spot_diff_align.py analyze --id "art_..." --ai "E:/Downloads/gemini_edit.webp"
   ```
   기본 작업 폴더는 `uploads/ex/갤러리/_spotdiff_work/{id 또는 원본파일명}/`입니다. `review.jpg`를 열고 품질 수치를 `report.json`에서 확인합니다. 실패하면 AI 편집을 다시 요청합니다.
3. **정답 선택**: `candidates.json`을 복사해 `spots.json`으로 저장합니다. 워터마크 등 불필요한 후보를 지우고 붙은 후보는 나누며 힌트 1~30자를 적습니다. 후보의 빈 힌트는 자동 등록을 막기 위한 것입니다. 옮긴 물건은 원래 자리도 확인합니다.
4. **합성**: 같은 원본·AI 파일과 선택한 좌표로 실행합니다.
   ```bash
   python -X utf8 scripts/spot_diff_align.py compose --id "art_..." --ai "E:/Downloads/gemini_edit.webp" --spots "작업폴더/spots.json"
   ```
   `{원본베이스}_diff.jpg`와 `check.jpg`, 갱신된 `report.json`이 나옵니다. 원본과 크기가 같은지, 워터마크·예상 밖의 변화·두 겹 선·색 띠가 없는지 직접 확인합니다. 노란 점선은 선택하지 않아 원본으로 돌린 큰 변화입니다. 물건의 예전 자리라면 좌표를 보완합니다. `--no-color-match`로 색 맞춤을 끌 수 있습니다.
5. **등록**: 검수 후 도구가 출력한 `--diff-file`·`--diff-spots` 경로를 §3④의 기존 관제탑 명령에 넣습니다. 맞춤 도구는 노션·Worker·Git·네트워크에 접근하거나 등록을 실행하지 않습니다.
6. **확인**: 등록 후 배포된 갤러리에서 한 판을 끝까지 진행합니다. 보석·사탕·학습시간·진행 기록은 지급·저장하지 않습니다.

자동 후보가 맞지 않을 때는 기존 **부모 관리자 좌표 추출기**를 보조로 씁니다. 로컬 `gallery-data.js`의 해당 작품에 미리보기에서 읽을 수 있는 `spotDiff.modifiedImageUrl`과 빈 `spots`를 임시로 넣고 아빠·엄마 계정으로 `gallery.html?admin=diff`를 엽니다. 원본 또는 변형 그림에서 좌표·반지름·힌트를 편집하고 「spots 전체 복사」를 누릅니다. 복사가 막히면 선택된 텍스트 영역을 복사합니다. 「차이 보기」로 검수한 뒤 임시 데이터 수정을 되돌립니다. 아이 계정에서는 이 관리자 모드가 켜지지 않습니다.

자동 맞춤의 품질 기준·출력 계약·한계는 [`gallery_spot_diff_align_spec.md`](gallery_spot_diff_align_spec.md)를 참고합니다. NumPy·OpenCV·Pillow를 쓰며 OpenCV가 없으면 `python -m pip install opencv-python-headless`를 안내합니다. 작업 폴더와 검수 그림은 커밋하지 않습니다.

## 8. 자작 캐릭터 파트너·미니 런 등록

1. 아이의 캐릭터 그림이나 인형 사진에서 배경을 지워 **캐릭터 하나만 남긴 투명 PNG**를 준비합니다. 완전 투명 픽셀이 10% 이상이어야 합니다. 손·책상·불필요한 배경이 남지 않았는지 직접 확인합니다.
2. 이미 등록된 작품 ID에 다음 옵션으로 붙입니다. 두 옵션 중 하나만 주면 기존 `character`의 나머지 값은 유지합니다. 이름은 앞뒤 공백을 뺀 1~12자입니다.
   ```bash
   python -X utf8 scripts/sync_quick_upload.py --id "art_..." --author "민수" --character-key "main" --character-sprite "E:/Downloads/dragon.png" --character-name "보라 용"
   ```
3. 도구는 `uploads/ex/갤러리/{작가}/{원본베이스}_sprite.png`로 복사하기 **전에** PNG·알파·투명도·이름·기존 작품/작가를 검사합니다. 잘못된 입력은 메타를 쓰지 않고 종료 코드 1로 끝납니다. 메타에 항목이 없어도 생성 데이터에 있는 작품이면 허용합니다.
4. `--title` 없는 호출은 `character`만 병합합니다. 기존 제목·분류·메모·틀린그림 데이터는 유지하며 캐릭터를 노션 속성/블록으로 보내지 않습니다. 두 옵션이 모두 없으면 기존 동작을 유지합니다.
5. 빌더는 EXIF 보정 → 알파 경계와 사방 4% 여백 → 비율 유지·긴 변 512px 이하의 투명 PNG로 정리합니다. 잘못된 캐릭터는 `⚠️ [character 제외]` 경고 후 그 필드만 제외하고 작품 카드는 생성합니다. sprite는 단독 카드로 만들지 않으며 포트폴리오 데이터에는 넣지 않습니다.
6. 갤러리에서 「내 공부방 파트너로 장착」 후 연구소와 실전 퀘스트에서 그림·이름을 확인합니다. 부모는 「민수에게/민서에게 장착」을 사용합니다. 「이 캐릭터로 달리기」로 미니 런도 한 판 확인합니다. 보석·사탕·학습시간은 지급하지 않습니다.

- 등록 구현: 관제탑 `scripts/sync_quick_upload.py` → `scripts/gallery_registration_options.py`의 `prepare_character`/`apply_character_plan`. 기존 `prepare_spot_diff`·부분 병합도 보조 모듈로 옮겼고 진입점에서 재노출합니다. 입력 검증은 공부방 빌더의 `validate_character_name`/`load_character_sprite`를 재사용합니다.
- 등록 회귀 시험: 관제탑 `python -X utf8 scripts/test_gallery_registration_options.py`. worktree 시험은 `GALLERY_SCHOOL_SOURCE`에 공부방 A의 절대 경로를 지정합니다. 임시 구조·모의 큐·`--no-push`·제목 없는 호출로 검사하며 운영 API/노션/원격 Git은 호출하지 않습니다.
- 저장·게임의 API와 한계는 [`gallery_character_runner_spec.md`](gallery_character_runner_spec.md)를 참고합니다. 파트너·최고 기록은 현재 기기에서만 유지됩니다. 실제 캐릭터 작품 등록은 별도 콘텐츠 작업입니다.

**캐릭터 전용 분류 (2026-11-20)**: 작품이라기보다 캐릭터·아이템으로 쓰고 싶은 그림은 `--cat "캐릭터"`로 올립니다. 갤러리에 「🧸 캐릭터 친구들」로 모이고, 등록된 캐릭터는 내 친구 월드(광장·아레나·정원·마이룸)에 자동으로 나옵니다([`world_module_spec.md`](world_module_spec.md) §3). 다른 분류 작품에 붙인 캐릭터도 똑같이 나옵니다.
```bash
python -X utf8 scripts/sync_quick_upload.py --id "art_..." --author "민서" --title "토끼 공주" --cat "캐릭터" --date "2026-11-20" --file "E:/Downloads/rabbit.jpg" --character-sprite "E:/Downloads/rabbit_cutout.png" --character-name "토끼 공주"
```

**무기 분류 (2026-11-21)**: 아이가 그린 칼·총 같은 무기는 `--cat "무기"`로 올리고 누끼 그림을 캐릭터와 똑같이 붙입니다(`--character-sprite`·`--character-name`). 갤러리에 「🗡️ 내가 만든 무기」로 모이고, 내 친구 월드에서는 친구로 돌아다니지 않고 아레나 「무기」 줄에만 나옵니다(모양만 바뀌고 세기는 같음, [`world_module_spec.md`](world_module_spec.md) §18). 아이는 찰칵등록 「🗡️ 내 무기 (아레나)」 칩으로 올립니다.

```bash
python -X utf8 scripts/sync_quick_upload.py --id "art_..." --author "민수" --title "불꽃 칼" --cat "무기" --date "2026-11-21" --file "E:/Downloads/sword.jpg" --character-sprite "E:/Downloads/sword_cutout.png" --character-name "불꽃 칼"
```

다중 캐릭터는 `--character-key`로 선택해 최대 6개를 등록합니다. `--character-remove KEY`는 해당 메타만 제거하고 파일을 보존하며 마지막 삭제는 characters 키도 제거합니다. 배열 계약과 호환·등록 규칙은 [gallery_multi_character_spec.md](gallery_multi_character_spec.md)를 따릅니다.

---

## 9. 등록 후 점검표 & 데이터 규칙 (누가 등록해도 같은 확인)

agy·Claude·사람 누가 등록하든 같은 항목을 같은 방법으로 확인한다. 절차는 스킬 `gallery-special-day-register`(`.agent/skills/`)를 따른다.

- **점검표** `scripts/verify_gallery_entry.py --id {id} [--id ...]` (공부방 루트, 읽기 전용). 관제탑 입구가 작품·특별한 날 등록과 푸시를 마친 뒤 등록한 id로 자동 실행한다(`--no-push`면 CDN 확인만 뺀다, 푸시 직후 CDN은 90초까지 다시 시도).
  1. 데이터(특별한 날 = 가족 사진함 `special-days.json`, 작품 = `gallery-data.js`)에 정확히 1건
  2. 작성자 저장값 (온 가족 = `공동`)
  3. 작품만: `kids-archive/data/archive-master-data.js`에 같은 id·같은 작성자
  4. 사진 파일 실존, 폴더 규칙(§5-4), EXIF 회전값 없음, 크기
  5. 작품 = CDN 주소가 열림, 특별한 날 = 사진함 서버에서 내려받아 원본과 같은지 대조
  6. 영상 링크(`videoUrl`·`videos`)가 열림
  7. 노션 성장 갤러리 DB 카드가 정확히 1장, `구분`·`주인공`·`날짜`·`제목` 일치 (+ 일상 기록 연결은 ⚠️ 안내)
- 사진이 바로 서 있는지·대상이 잘리지 않았는지·제목과 맞는지는 기계가 판단하지 못한다. 점검표 끝 `👀` 목록의 사진을 직접 열어 확인한다(`GEMINI.md` §5-3). 점검표 ❌나 육안 미확인이 있으면 완료로 보고하지 않는다.
- **데이터 규칙 시험** `tests/gallery-data-contract.test.mjs` (회귀 시험 묶음, GitHub Actions에서도 실행): 특별한 날 작성자·id·날짜·분류 6종·사진 폴더·영상 주소, 작품 작성자·id·날짜, (로컬에 `../kids-archive`가 있으면) 아카이브 마스터의 작성자를 검사한다. 특별한 날 규칙은 비공개 `../family-data`가 있는 PC에서만 확인하고 GitHub Actions에서는 건너뛴다(2026-12-20). 2026-11-06 이 시험을 처음 돌렸을 때 옛 분류 `학교생활/진로`·`학교생활/행사` 2건이 걸려 `학교행사/운동회`로 고쳤다.
