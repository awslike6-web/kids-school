---
name: english-unit-register
description: 초등 영어 단원 어휘(VOCA_DB)와 클래스카드 DB를 함께 등록·갱신할 때 사용. 두 노션 DB 표기 차이(VOCA_DB 품사 분리·패턴 ...·뜻 병기 vs 클래스카드 DB 원문·구간·읽기 say), 공식 도구(register_voca.py·register_classcard.py) 미리보기→적용→재조회(page_id 보고), 한글 발음 사전(english_phonics.js)·버전 해시(stamp_versions.mjs)·회귀 시험·명세서 동기화 표준 절차. "영어 N단원 등록", "클래스카드 N단원 올라왔어", "클래스카드 DB에도 등록해줘", "하이클래스 영어 단어·문장 대조", "영어 단원 어휘 수정" 요청에서 호출.
---

# 🔤 영어 단원 어휘 · 클래스카드 등록 절차 (english-unit-register)

> **원본 위치**: 이 파일은 `.agent/skills/english-unit-register/SKILL.md`가 원본입니다. `.claude/skills/`는 사본이므로 직접 고치지 마세요. 고친 뒤에는 루트에서 `python scripts/sync_agent_skills.py`를 실행합니다.
>
> **경로 기준**: 모든 경로는 `kids-school-main/` 기준입니다. master-tower 루트에서 작업 중이면 앞에 `kids-school-main/`을 붙이고, git 명령은 그 폴더 안에서 실행합니다(별도 저장소 `awslike6-web/kids-school`).
>
> **사실 정보의 원본은 따로 있습니다**: 영어방·등록 규격은 `docs/english_spec.md` §2-3·§7, 노션 속성은 `docs/notion_schemas_school.md`, 등록기 구현은 `scripts/register_voca.py`·`scripts/register_classcard.py`가 원본입니다. 이 스킬은 순서와 판단 기준만 둡니다.

## 1. 두 노션 DB 비교 (한눈에)

단원 어휘·클래스카드 등록 요청이 오면, 특별한 제외 지시가 없는 한 **아래 두 DB를 함께 확인·등록**한다.

| 구분 | 용어사전 DB (`VOCA_DB`) | 클래스카드 DB (`426a27115b6880c38712d98cf367adb4`) |
| :--- | :--- | :--- |
| **자료 JSON** | `scripts/data/voca/english_<학년>_L<단원>.json` | `scripts/data/classcard/english_<학년>_L<단원>.json` |
| **공식 도구** | `scripts/register_voca.py` | `scripts/register_classcard.py` |
| **쓰는 곳** | 영어방 2·3·4단계, 5분 퀘스트(3·3·3), `listen_place` | 영어방 「클래스카드 연습」 (`classcard.html`) |
| **영어·뜻 표기** | 품사 태그(`[명]`·`[동]`·`[접]`·`[부]`) 제거 후 `품사` 칸 분리. 교과 뜻과 클래스카드·안내표 뜻이 다르면 쉼표로 병기 | **클래스카드 원문 그대로** (`[동] 좋아하다`, 오역도 선생님이 고치기 전까지 원문 유지) |
| **패턴·기호** | `~` 대신 `...` 사용 (`I like ...`, `Where is the ...?`) — 5분 퀘스트(`quest-mastery.js`) 패턴 인식용 | 원문 그대로 (`I like ~.`, `Where is the~?`) 적고, `{}~/` 기호가 있으면 기호 없는 **`say`(읽기)** 칸 필수 |
| **구간·번호** | 없음 (`어휘유형`: `단어`/`숙어`/`문장`, `시험범위`: `true`) | `no`(카드번호)·`section`(구간 1, 2, 3…) 필수. `order` 생략 시 `no` |
| **절대 건드리지 않는 칸** | `숙련도`·`달성` (퀘스트 진도), 기존 행 삭제 금지(`page_id` 보존) | `no`(별표·문항기록 키), 기존 행의 `사용` 체크박스(`--update`도 덮지 않음) |

## 2. 작업 순서

1. **원천 확인**:
   - 사용자가 캡처 이미지를 함께 올렸으면 텍스트 복붙만 믿지 말고 **이미지에서 누락된 행·구간·오타를 직접 대조**한다.
   - 하이클래스·클래스팅 등 웹 확인 요청이면 읽기 전용으로만 읽고(좋아요·확인·댓글 금지), 로그인이 풀려 있으면 즉시 멈추고 보고한다.
2. **기존 등록 조회**:
   - 새 단원이든 보완이든 먼저 노션의 해당 학년·단원 기존 행을 조회해 중복·기존 `page_id`를 확인한다.
   - 이미 등록된 행은 **절대 삭제 후 재등록하지 않는다**(민수 5분 퀘스트 `숙련도`와 `listen_place`의 `pageIds` 연결이 깨짐).
3. **자료 JSON 작성·갱신**:
   - 직전 단원 JSON(`english_5-2_L12.json` 등)을 참고해 `voca/`와 `classcard/` JSON을 작성한다.
   - **일회성 등록 스크립트(`insert_eng_l*_voca.py` 등)는 만들지 않는다** (`scripts/allowed_scripts.txt`가 차단).
   - 클래스카드 DB에 선생님 앱보다 먼저 넣는 예비 문장은 `"use": false`로 두고, 나중에 `--set-use on --cards <범위>`로 켠다.
4. **미리보기 → 적용 → 재조회**:
   ```bash
   python -X utf8 scripts/register_voca.py --file scripts/data/voca/english_<학년>_L<단원>.json
   python -X utf8 scripts/register_voca.py --file scripts/data/voca/english_<학년>_L<단원>.json --apply   # 기존 행 뜻 병기 수정 포함 시 --update

   python -X utf8 scripts/register_classcard.py --file scripts/data/classcard/english_<학년>_L<단원>.json
   python -X utf8 scripts/register_classcard.py --file scripts/data/classcard/english_<학년>_L<단원>.json --apply
   ```
   - 미리보기에서 스키마 경고·중복·오류가 없음을 확인한 뒤 적용한다. (사용자가 미리보기 확인을 요청했으면 승인 후 적용.)
   - 적용 뒤 **두 DB 모두 다시 조회**해 총 행 수, 유형별(`단어`/`숙어`/`문장`)·구간별 분포, `page_id` 목록을 출력한다.
5. **후속 동기화 체크리스트 (코드·문서 연계)**:
   - **한글 발음 사전**: `kids/js/english_phonics.js`의 `ENGLISH_PHONICS_DICT`에 새 단원 누락 단어 발음을 추가한다.
   - **회귀 시험**: `tests/english-stage4-advance.test.mjs`의 발음 사전 검사 대상 배열에 새 단원 JSON을 추가해 영문 잔존이 없는지 확인한다. (`scripts/test_register_voca.py`에 단원 건수 고정이 있으면 함께 맞춘다.)
   - **캐시 버전 해시**: `english_phonics.js` 등 JS를 고쳤으면 **`node scripts/stamp_versions.mjs`** 를 반드시 실행한다(빠뜨리면 `pre-push`의 `version-stamps.test.mjs`가 실패).
   - **명세서 동기화**: `docs/english_spec.md` §7에 새 단원 SSOT(행 수·핵심 어휘·문장)를 적는다.
   - **노션 타임라인**: master-tower 루트에서 `python -X utf8 scripts/log_dev_timeline.py --part "공부방" --zone "영어" ...`로 기록한다.

## 3. 커밋·브랜치 규칙 (`docs/AGENT_COMMIT_PROTOCOL.md` §4-4)

- **자료 JSON만 바꾼 등록 커밋**(`scripts/data/voca/*.json`, `scripts/data/classcard/*.json`): `G:` `main`에서 바로 커밋·푸시해도 된다 (`pre-push` 로컬 CI 통과 필수).
- **코드·문서까지 함께 고친 경우**(`english_phonics.js`, `english.html`, `tests/`, `docs/english_spec.md` 포함): `D:/ai-sandbox/worktrees/<저장소>-<이름>` worktree의 `antigravity/<이름>` 브랜치에 커밋·푸시하고 `main` 병합은 검증자에게 넘긴다. (등록 JSON만 `main`에 먼저 올리고 발음·문서는 브랜치로 분리해도 된다.)

## 4. 완료 보고 형식

1. **적용·재조회 출력 원문 그대로** (총 행 수, 유형별·구간별 건수, `page_id` 목록 — 기억으로 옮겨 적지 않음).
2. **뜻 병기·패턴 변환 등 보정 내역** (예: 오타 교정, `~` → `...` 변환, 누락 단어 보충).
3. **검증·배포 결과** (`verify_contracts.py`, `node --test`, 로컬 CI, 커밋 해시/브랜치, 노션 타임라인 ID).
4. **화면 반영 안내**: `VOCA_DB`는 하루 캐시이므로 공부방 설정 → **노션 동기화(캐시 초기화)** 안내. 클래스카드 연습 화면은 열 때마다 노션을 새로 읽는다.
