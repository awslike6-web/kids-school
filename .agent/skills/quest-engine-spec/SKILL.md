---
name: quest-engine-spec
description: 5분 퀘스트(quest_runner.html, 퀘스트 러너) 작업 시 사용. 3·3·3 마스터리 엔진(숙련도·은메달·금메달·녹슨 왕관), 동적 스테이지, 에러리스 4대 UI(choice_audio·match_3x3·fill_blank·scramble), 노션 VOCA_DB 숙련도/달성 동기화, 영어·국어·사회·과학 단원 연동, 퀘스트 보상·학습일지·가디언 계측 흐름을 수정·점검·확장하거나 검증할 때 호출.
---

# 🎯 5분 퀘스트 작업·검증 절차 (quest-engine-spec)

> **원본 위치**: `kids-school-main/.agent/skills/quest-engine-spec/SKILL.md` (수정 후 루트에서 `python -X utf8 scripts/sync_agent_skills.py`).
> **원천 직접 조회**: 레벨·슬롯·레슨 수식과 API는 아래 원천 파일을 직접 읽는다. 이 스킬에는 불변 외부 계약, 검증 절차, 런타임 함정만 둔다.
> 1. `kids/core/CORE_CATALOG.md` §5 (`QuestMastery`, `QuestLesson`, `ParentUnitChips`)
> 2. `docs/quest_lesson_spec.md` (최신 full/bite 레슨 계약) · `docs/quest_reward_retry_spec.md` (보상 오프라인 큐)
> 3. `docs/notion_schemas_school.md` (`VOCA_DB` `숙련도`·`시험범위`·`달성`·`학년`) · 실제 엔진 `kids/subjects/quest/quest-mastery.js`

## 1. 불변 계약 (절대 깨뜨리지 않을 것)
- **모듈 경계**: `quest-mastery.js`는 DOM을 만지지 않는다(화면은 `quest-ui-renderer.js`, 흐름은 `quest-runner.js`). 출제 함수 복사 금지, 기존 `QuestMastery` 공개 함수를 재사용한다.
- **외부 연동 시그니처 보존**: `grantRewardAndShowUI(3, true)`, `sendStudyLogToNotion`, `StudyActivity.setPhase`/`recordCorrect`는 가디언 앱·윈도우 제어기가 의존하므로 시그니처를 바꾸지 않는다.
- **에러리스·파트너**: 오답에 경고음·하트 감소·빨간 X를 넣지 않고 `fairyEncourage`와 `MonsterRoster.playReaction`만 쓴다.
- **레슨·학습일지 안전**: 같은 항목은 레슨당 크레딧 1회(재출제 `noCredit`), 학습일지 조회 실패 시 신규 POST 금지(큐 재시도), 민서 bite는 완주당 3분·하루 최대 30분.

## 2. 작업 및 검증 절차
1. 노션 스키마·동기화·공통 엔진 변경(L2/L3)은 착수 전 4줄 경계(ASDST) 보고 및 승인을 받는다.
2. **엔진 단위 검증**: `node scripts/verify_quest_mastery.js` 및 `node --test "tests/**/*.test.mjs"` 전부 PASS 확인(규칙 변경 시 케이스 추가).
3. **모바일(375px) 화면 검증**: 노션 쓰기 차단 서버 `python -X utf8 scripts/guarded_preview_server.py`(포트 8767)에서 아래 3경로를 확인한다.
   - `quest_runner.html?subject=english&user=minsu&unit=L9` (3·3·3 마스터리)
   - `quest_runner.html?subject=math&user=minsu` (기존 4+1)
   - `quest_runner.html?subject=english&user=minseo` · `subject=korean&user=minseo` (민서 3·3·3)
4. **실제 노션 쓰기 시험**: 별도 사용자 승인 시에만 1건 수행하고, 원복 후 재조회 확인한다.
5. **동기화·기록**: `CORE_CATALOG.md`·해당 spec 갱신, `node scripts/stamp_versions.mjs`, 로컬 CI(`ci_local.py`) 통과 후 커밋.

## 3. 런타임 함정 (코드만 봐서는 놓치기 쉬운 항목)
- **가디언 계측은 실제 터치만 집계**: `StudyActivity.recordCorrect`는 5초 내 `event.isTrusted === true` 입력만 인정한다. JS `.click()`으로 푼 문제는 0이 정상이다.
- **관리자 모드 노션 미전송**: `localStorage.currentUserName`이 `아빠`/`엄마`/`어른`이면 `updateVocaMasteryProgress`가 PATCH를 건너뛰고 `true`를 반환한다.
- **Worker 5분 캐시**: 조회는 인스턴스당 최대 5분 캐시된다. 캐시 우회는 `Pragma` 대신 `?force=true`를 쓰며, 숙련도 지연은 10분 로컬 보호 규칙이 흡수한다.
- **단원명·번호 함정**:
  - 쉼표가 든 단원명(`[센터 5-1] 06번 - 프랑스의 황제, 나폴레옹 1`) 때문에 여러 단원은 배열 또는 `|`로 전달한다.
  - 민서 1-1 받아쓰기 단원명이 숫자(`1`~`11`)이므로, 민서 국어 기본값은 `1단원 (1. 기분을 말해요)` 전체 이름을 쓴다.
  - 번호만으로 맞추면 학기가 섞인다: 과학 `3`은 "3. 온도와 열"(5-2)과 "3-1~3-5 용해와 용액"(5-1)에 모두 걸려 `학년`으로 거른다(맞는 항목이 3개 미만이면 단원 전체 사용). 새 단원을 등록할 때 `학년`을 꼭 채운다.
  - 번호 비교·중복 제거에는 첫 숫자가 학년과 섞이지 않게 `getLeadingUnitNumber`만 쓴다.
  - `parent_unit_chips.js`는 `학생` 속성으로 칩을 거르므로 민서 단원 등록 시 `학생`을 비우지 않는다.
  - 1-2 받아쓰기 `상세설명`의 출처 표기(`1학년 2학기 받아쓰기 …`)는 `isSourceTag`로 힌트에서 제외한다.
- **4+1 정답 위치**: 정적 뱅크(`quest_data_minseo.js`·`quest_data_minsu.js`)는 `answer: 0`으로 두므로 새 출제 경로는 반드시 `buildSubjectQuest` → `withShuffledOptions`를 거친다(퀘스트 밖 객관식 화면은 `window.QuizChoices.arrange`, `tests/quiz-choices-guard.test.mjs` 검증).
