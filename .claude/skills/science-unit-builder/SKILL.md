---
name: science-unit-builder
description: 초등 과학 단원(가상 실험실, 『실험관찰』 실험연계 디지털 탐구 보고서, NotebookLM 보고서 연동, 과학 대기실) 신규 제작·개선·검증 시 사용. 5대 가상 실험실(에러리스 터치·Retina DPI·rAF 절전·1회성 보석 잠금)과 실험연계 탐구 보고서(개념 비교표·실험 상세 분석·SVG 그래프·심화 탐구 박스·채점기준 연동 서술형 빌더·섞인 실험 순서 직접 조립기·별점 체크리스트) 표준 규격을 강제 적용할 때 호출.
---

# 🔬 초등 과학 단원 제작·검증 절차 (science-unit-builder)

> **원본 위치**: `kids-school-main/.agent/skills/science-unit-builder/SKILL.md` (수정 후 루트에서 `python -X utf8 scripts/sync_agent_skills.py`).
> **원천 직접 조회**: 데이터 스키마·필드 예시를 이 파일에 복제하지 않는다. 작업 전 아래 원천 3곳을 직접 연다.
> 1. `kids-school-main/kids/data/science_lab_data.js` (`window.SCIENCE_LAB_REPORT_3_DATA` — 3단원 골드 스탠다드 레퍼런스)
> 2. `kids-school-main/docs/science_spec.md` · `kids-school-main/kids/core/CORE_CATALOG.md` (`ScienceLabFinish` 등)
> 3. `scripts/verify_science_unit.py` (탐구 보고서 필수 스키마·빈칸·순서 자동 검사기)

## 1. 📑 NotebookLM 보고서 추출 프롬프트 (사용자/부모용)
교과서·평가자료를 NotebookLM에 넣고 아래 5항목으로 뽑아 붙여넣으면 에이전트가 `SCIENCE_LAB_REPORT_{N}_DATA`로 변환한다:
1. 단원 핵심 용어 및 실험 도구/원리 비교표 2~3종 (`conceptTables`)
2. 주요 탐구 실험 4~5개 상세 분석: 목표·준비물·단계·결과/그래프·결론·안전 수칙 (`summaryDoc`)
3. 첨단 과학/실생활 심화 탐구 스토리 (`specialDeepDive`)
4. 실험 연계 실전 문제: 채점기준(30%/30%/40%) 서술형 2문항 + 추론 4지선다 2문항 + 실험 순서 배열 1문항 (`quizItems`)
5. 나의 배움 확인 체크리스트 5~6항목 (`self_check`)

## 2. 🚫 탐구 보고서 퇴행 금지 규칙 (`kids/js/science_report.js` 플러그앤플레이)
- 엔진 코드를 고치지 않고 `kids/data/science_lab_data.js`에 `window.SCIENCE_LAB_REPORT_{N}_DATA` 객체만 추가한다.
- **단순 용어 빈칸 금지**: `q1`·`q5`는 반드시 `rubric` + `templateHtml` + 과학 구절 블록 기반 **서술형 문장 조립 빌더**로 작성한다.
- **이미 정렬된 순서 확인 버튼 금지**: `q3`(`type: "order"`)의 `steps`는 `id: 1~4`로 작성해 엔진이 무작위로 섞어 제시하게 한다.
- **객관식 보기 섞기**: 새 객관식 화면은 `window.QuizChoices.arrange`를 쓰고 해설에 보기 번호(「1번은…」)를 쓰지 않는다(`tests/quiz-choices-guard.test.mjs` 검사).

## 3. 🧪 가상 실험실(Virtual Labs) 5대 기술 가드레일
공통 스타일 `../../css/science_lab_common.css` 및 공통 엔진 `../../js/science_u3_engine.js`(`window.ScienceU3Engine`)를 임포트한다.
1. **에러리스 터치**: 모바일 스크롤과 충돌하는 `touchmove` 드래그 대신 버튼·토글·슬라이더 클릭 방식 사용.
2. **숨김 탭 Retina DPI**: `ScienceU3Engine.setupHiDPICanvas(canvas)`로 `display:none` 상태 0px 붕괴 방지.
3. **rAF 절전 루프**: `ScienceU3Engine.createLoop(drawFn)`으로 백그라운드 탭 CPU 점유 차단.
4. **1회성 보석 잠금**: `ScienceU3Engine.setupQuiz(...)`(또는 `ScienceLabFinish.blankQuiz`) → `ScienceLabFinish.finish` 및 `minmin_sci_u{N}_{labId}_cleared` 중복 적립 방지.
5. **파일 크기**: 1곳 전용 실험실 HTML·JS는 800줄 초과 전에 분리한다(`GEMINI.md` §7-2).

## 4. 🔍 자동 검증 및 배포 순서
1. **단원 자동 검증**: `python -X utf8 scripts/verify_science_unit.py --unit <N>` → `[ALL PASS]` 확인.
2. **캐시 버전 해시**: JS·CSS·데이터 수정 후 `node scripts/stamp_versions.mjs` 실행(`tests/version-stamps.test.mjs` 통과).
3. **노션 동기화**: 공식 등록기(`register_voca.py`, `register_curriculum.py`)로 `VOCA_DB`·`CURRICULUM_DB` 반영.
4. **문서·CI·기록**: `docs/science_spec.md`·`CORE_CATALOG.md` 갱신 → `ci_local.py` 통과 → 커밋·푸시 → `log_dev_timeline.py`.
