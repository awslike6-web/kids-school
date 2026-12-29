# AI 에이전트 진입 안내 (kids-school)

> 이 파일은 **연결 전용**입니다. 규칙 본문을 여기에 쓰지 마세요.
> 규칙은 `GEMINI.md` 한 벌만 유지하고, 모듈·API 사실 정보는 `kids/core/CORE_CATALOG.md`가 유일한 원본입니다.

## 작업 전에 반드시 읽을 것 (순서대로)
1. **`GEMINI.md`**: 공부방 헌법 (3단계 학습 사다리, 5분 퀘스트, 파일 크기, 상대 경로, TTS·보상 오디오 규칙)
2. **`../GEMINI.md`** (master-tower 안에서 작업할 때): 전사 최고 헌법 (ASDST 사전 보고, 노션 개발 타임라인 기록, 안전 방어선)
3. **`kids/core/CORE_CATALOG.md`**: 새 코드를 짜기 전에 재사용할 공통 엔진을 먼저 찾습니다.
4. 해당 과목 명세서: `docs/{과목}_spec.md`, 노션 스키마: `docs/notion_schemas_school.md`. 등록 작업은 명세서에 적힌 공식 도구를 씁니다(일회성 스크립트 금지, `../GEMINI.md` §9-5).
   - 갤러리 작품 등록: [`docs/gallery_archive_spec.md`](docs/gallery_archive_spec.md) — 작품·특별한 날 등록과 "잘 등록됐는지 확인"은 `gallery-special-day-register` 스킬 순서대로 하고, 끝에 점검표 `scripts/verify_gallery_entry.py`(§9)와 사진 육안 확인을 거친다
   - 특별한 날 등록: [`docs/gallery_archive_spec.md` §5](docs/gallery_archive_spec.md) (입구 관제탑 `scripts/sync_quick_upload.py --cat "특별한 날"`, 빌더 `scripts/add_activity_photo.py`)
   - 알림장 등록: [`docs/timetable_diary_spec.md` §4](docs/timetable_diary_spec.md) · 웹 자동 수신은 `school-notice-intake` 스킬 ([`docs/notice_web_intake_spec.md`](docs/notice_web_intake_spec.md))
   - 종이일기 등록: [`docs/timetable_diary_spec.md` §5](docs/timetable_diary_spec.md)
   - 센터 교재·독해 등록: [`docs/korean_spec.md` §8-1](docs/korean_spec.md#센터-독해-등록-표준)
   - 민서 국어 단원 등록: `minseo-korean-unit` 스킬
   - 영어 등 단원 어휘(VOCA_DB)·클래스카드 DB 등록: `english-unit-register` 스킬 (`scripts/register_voca.py` + `scripts/register_classcard.py`, `docs/english_spec.md` §7, 단원별 스크립트 금지)
   - 고정 시간표(학기·방학 수업) 등록: `scripts/register_timetable.py` ([`docs/timetable_diary_spec.md` §1-3](docs/timetable_diary_spec.md), 자료는 아이 일정이라 커밋하지 않음)
   - 사회 사료·지도·도표, 과학 실험 문항(CURRICULUM_DB) 등록: `scripts/register_curriculum.py` + 자료 `scripts/data/curriculum/*.json` (`docs/society_spec.md` §6, 단원별 스크립트 금지)

## 작업별 스킬 (필요할 때 읽기)
- 원본 위치: `.agent/skills/<스킬>/SKILL.md`
- Claude Code용 사본: `.claude/skills/` (직접 고치지 말 것)
- 스킬을 고쳤으면 `python scripts/sync_agent_skills.py`로 사본을 맞춥니다. ▶ 어긋나면 푸시 관문(`scripts/ci_local.py`)이 막습니다.
- 현재 스킬:
  - `quest-engine-spec` (5분 퀘스트 3·3·3 마스터리 엔진·에러리스 UI·VOCA_DB 숙련도 동기화)
  - `minseo-korean-unit` (민서 국어 단원 추가: 받아쓰기 회차 → 5분방 정제 어휘 + 미니 독해 지문·mp3 등록 표준 절차)
  - `gallery-special-day-register` (갤러리 작품·특별한 날 등록·점검: 입구 미리보기→실행, 온 가족 작성자=`공동`, 구글 포토 링크, 등록 후 점검표, 육안 확인, 보고 형식)
  - `science-unit-builder` (초등 과학 5대 가상실험실 & NotebookLM 기반 『실험관찰』 실험연계 디지털 탐구 보고서·서술형 빌더·실험순서 조립 표준 제작)
  - `school-notice-intake` (하이클래스·클래스팅 웹 알림장 자동 수신 → 원문 보존·JSON 작성·공식 도구 노션 등록)
  - `english-unit-register` (초등 영어 단원 VOCA_DB·클래스카드 DB 동시 등록·갱신, 발음 사전·버전 해시·시험·명세서 동기화 표준 절차)

## 로컬 실행·검증 메모 (이 PC 기준)
- **병렬 작업 Scope 점유**: 여러 에이전트가 병렬 작업할 때는 착수 전 `python -X utf8 G:/master-tower/scripts/check_scope.py --claim --repo kids-school-main ...`, 푸시 전 `--verify`, 병합 후 `--release`를 거칩니다(패스트트랙 1파일 15줄 이내 생략, 상세: 관제탑 `docs/AGENT_COMMIT_PROTOCOL.md` §9).
- **로컬 CI (푸시 전 필수, `.githooks/pre-push` 자동 실행)**: `python -X utf8 scripts/ci_local.py` — `node --test "tests/**/*.test.mjs"`, 파이썬 등록기 시험, `allowed_scripts`, 관제탑 `verify_contracts.py`를 실행합니다(`--no-verify` 금지). `KIDS_TEST_FULL=1`이면 연산 스튜디오 전수 시험.
- **캐시 버전 해시 (`?v=`)**: JS·CSS 수정 후 커밋 전에 `node scripts/stamp_versions.mjs` 실행(빠뜨리면 `tests/version-stamps.test.mjs` 실패; 누락 태그는 `--add-missing`, 조감도 갱신 `build_system_map.py` 뒤에 실행).
- **노션 Worker(`minmin-notion`) 호출**: Python 스크립트는 직접 `urllib` 헤더를 짜지 말고 `scripts/notion_auth.py`의 `with_family_key()`를 씁니다(`User-Agent` 누락 시 403). Worker 소스는 관제탑 `workers/minmin-notion/`에만 있으며 배포는 `npx wrangler deploy -c workers/minmin-notion/wrangler.toml`.
- **운영 DB 보호**: 화면 검증은 노션 쓰기 차단 서버 `python -X utf8 scripts/guarded_preview_server.py`(포트 8767)에서만 합니다. 실제 쓰기 시험은 사용자 승인 후 1건만 하고 원복을 재조회 확인합니다.
