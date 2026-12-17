---
name: minsu-center-reading
description: 민수(초5) 언어치료 센터 독해 수업(교재 사진·손글씨 메모)을 노션 LIBRARY_DB·VOCA_DB에 등록하고 Edge-TTS 고정 음성을 생성·검증·배포하는 표준 절차. "민수 센터 공부 등록", "센터 독해 등록", "센터 보충수업 등록", "어제/오늘 센터에서 배운 내용 등록" 요청에서 호출.
---

# 🏥 민수 센터 독해 등록 절차 (minsu-center-reading)

> **원본 위치**: 이 파일은 `kids-school-main/.agent/skills/minsu-center-reading/SKILL.md`가 원본입니다. `.claude/skills/`와 루트 사본은 직접 고치지 말고, 수정 후 루트에서 `python -X utf8 scripts/sync_agent_skills.py`를 실행합니다.
>
> **경로 기준**: 등록·음성·타임라인 스크립트는 `master-tower` 루트(`scripts/`)에 있고, 데이터·음성·테스트와 git 배포 대상은 하위 저장소 `kids-school-main/`(`awslike6-web/kids-school`)입니다.
>
> **사실 정보의 원본은 따로 있습니다**: 상세 규격은 `kids-school-main/docs/korean_spec.md` §5-6·§8-1, 노션 속성 도감은 `kids-school-main/docs/notion_schemas_school.md`, 커밋·승인 규칙은 루트 `GEMINI.md`가 원본입니다. 이 스킬은 실행 순서와 실전 함정만 정리합니다.

## 1. 데이터 구조 (한눈에)
| 데이터 | 저장 위치 · 핵심 규칙 | 쓰는 곳 |
| :--- | :--- | :--- |
| 독해 지문·문항 | `LIBRARY_DB` · `도서 키(ID)=book_<N>` · `트랙=🏥 센터 독해` · `단원=2학기 <N>번` · `순번=<N>` · `학생=민수` · `학년=5-2` | 국어방 정밀 독해 멀티버스방 |
| 어휘·관용구·속담 | `VOCA_DB` · `과목=국어` · `학생=민수` · `학년=5-2` · `단원=[센터 5-2] <N>번 - <제목>` (같은 국어 표제어가 이미 있으면 기존 행에 `\|`로 회차 병합) | 국어 용어방, 5분 퀘스트(3·3·3) |
| 로컬 백업 캐시 | `kids-school-main/kids/data/reading_passages_cache.json` | 오프라인 안전망 · 로컬 검증 |
| 고정 음성 MP3 | `kids-school-main/kids/assets/audio/center_reading/<SHA-256 앞 24자>.mp3` + `manifest.json` | 정밀 독해 낭독, 5분 퀘스트 어휘 듣기 |

## 2. 작업 순서
1. **사진 확인 및 다음 순번 조회**:
   - 교재 사진(본문·문제·어휘 익히기)과 손글씨 메모를 직접 열어 읽는다.
   - `kids-school-main/kids/data/reading_passages_cache.json`의 마지막 항목을 조회해 다음 순번(`<N>`)을 확정한다.
2. **기존 `VOCA_DB` 중복 조회**:
   - `master-tower` 루트에서 `register_reading_passage.send_notion_request`를 불러 이번 회차 어휘·관용구·속담의 기존 등록 여부를 조회한다(신규 vs 기존 병합 대상 구분).
   ```powershell
   C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 -c "
   import sys; sys.path.insert(0, 'scripts')
   from register_reading_passage import send_notion_request, VOCA_DB_ID
   for w in ['단어1', '단어2']:
       res = send_notion_request(f'/v1/databases/{VOCA_DB_ID}/query', {'filter': {'property': '단어', 'title': {'equals': w}}})
       print(w, len((res or {}).get('results', [])))
   "
   ```
3. **ASDST 계획 보고 및 사용자 승인**:
   - 회차·학습일·제목·지문 문단 수·객관식 문항 수·어휘 목록(신규/병합 구분)·합격 기준을 ASDST 형식으로 보고하고 승인을 받는다.
4. **JSON 작성 및 공식 등록·음성 생성 실행**:
   - 임시 JSON은 `D:/ai-sandbox/scratch/reading_passage_<N>.json`에 작성한다(NVMe 수명 방어).
   - 아래 명령으로 노션 `LIBRARY_DB`·`VOCA_DB` 등록, 로컬 캐시 저장, Edge-TTS MP3 생성을 한 번에 실행한다.
   ```powershell
   C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 scripts/register_reading_passage.py --file "D:\ai-sandbox\scratch\reading_passage_<N>.json"
   ```
   - DB 일부 실패나 MP3 생성 실패가 나면 노션 재등록을 반복하지 말고 `build_center_reading_audio.py`로 음성만 보완한다.
5. **정적 검증 (모두 통과 필수)**:
   - 노션 재조회: `LIBRARY_DB` `book_<N>` = 1건, `VOCA_DB` `단원 contains '<N>번'` = 등록 어휘 수 일치.
   - 음성 매핑 점검: `C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 scripts/build_center_reading_audio.py --order <N> --check` → `생성 필요 0개 · 매핑 누락 0개`.
   - 파이썬 테스트: `C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 scripts/test_center_reading_audio.py` → OK.
   - 계약 검사: `C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 scripts/verify_contracts.py --mode file --file kids-school-main/kids/data/reading_passages_cache.json`.
   - 공부방 Node 회귀 테스트: `cd kids-school-main; node --test --test-reporter=tap "tests/**/*.test.mjs" | Select-Object -Last 10` → `fail 0`.
6. **모바일(412×915) 미리보기 및 MP3 HTTP 200 확인**:
   - `kids-school-main/scripts/guarded_preview_server.py 8767`을 백그라운드로 띄운다.
   - Playwright 스크립트(`D:/ai-sandbox/scratch/verify_<N>_ui.py`)로 노션 쓰기(`/pages`, `PATCH`)는 차단하고, `가족 인증 키 등록` 모달이 뜨면 `_proxy_headers({})["X-Family-Key"]`를 `input:visible`에 입력해 저장한다.
   - 아래 5장 스크린샷을 `D:/ai-sandbox/scratch/verify_<N>/`에 캡처하고 직접 열어 눈으로 확인한다:
     1. 정밀 독해 목록의 `<N>번 <제목> · <문항수>문항` 카드
     2. 지문 화면 + `⏹️ 낭독 멈추기` 상태 (MP3 HTTP 200 확인)
     3. 1번 객관식 문제 화면
     4. 국어 용어방 `<N>번 - <제목> (<어휘수>개)` 항목
     5. `monster_lab.html?user=minsu` 부모 진도 관리판의 `<N>번` 칩
   - `PAGE ERRORS: []`와 MP3 HTTP 200 확인 후 미리보기 서버를 종료한다.
7. **커밋·푸시 및 노션 기록**:
   - `kids-school-main`에서 변경된 데이터·음성 파일만 지정해 커밋·푸시한다(`git add -A` 금지, `Agent: {도구} ({모델})` 트레일러 필수, 로컬 CI 통과 확인).
     ```powershell
     cd g:\master-tower\kids-school-main
     git add kids/data/reading_passages_cache.json kids/assets/audio/center_reading/
     git commit -m "센터 독해 <N>번(<제목>) 지문·어휘·음성 등록" -m "Agent: <도구> (<모델>)"
     git push origin main
     ```
   - `master-tower` 루트에서 타임라인·현황판 기록:
     ```powershell
     C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 scripts/log_dev_timeline.py --part "공부방" --zone "국어" --title "센터 독해 <N>번 『<제목>』 등록·검증" --summary "..." --board-card "센터 독해 <N>번 등록" --board-status "완료"
     ```
   - 완료 보고서에는 노션 페이지 ID, 신규/병합 어휘 수, MP3 생성 수, 테스트 수, 직접 확인한 화면 범위와 미확인 범위(예: PC 1280px 폭·5분 퀘스트 실제 플레이)를 나눠 적는다.

## 3. JSON 작성 규칙
- **원문 보존**: 교재 인쇄 본문과 문단 구분(`\n\n`)을 그대로 옮기고 필기·채점 흔적은 제외한다. `full_text`와 `fullText`를 동일하게 넣는다. 지문 속 `㉠`~`㉤` 기호는 문제와 연결되므로 유지한다.
- **제목**: 교재 `<제목의 의미 추론하기>` 등에 원제목이 명시돼 있으면 그대로 쓰고, 제목이 없는 지문은 핵심 주제를 간결하게 짓는다.
- **문항(`questions`)**: 모바일·웹에서 바로 풀 수 있도록 `type: "choice"` 객관식으로 정제한다. 교재 1~6번을 빠짐없이 반영하되 `answer`는 `options` 중 하나와 글자까지 일치해야 하며, `clue`(지문 근거)와 `explanation`(초5 눈높이 해설)을 반드시 채운다.
- **어휘(`vocas`)**: 교재 「어휘 익히기」(낱말 뜻·관용 표현·한자어) + 본문 핵심어 + 손글씨 메모(관용구·속담 포함)를 모두 포함한다.
  - `vtype`: `어휘` · `개념어` · `한자어` · `관용구` · `속담` · `사자성어`
  - `desc`(예문): 표제어를 `[표제어]`로 감싸 5분 퀘스트 빈칸 출제에 연결하고, 한자어·사자성어는 끝에 `(한자: ...)`를 붙인다.

## 4. 함정 (실전 주의사항)
- **Worker 가족 인증 키(`X-Family-Key`)**: `minmin-notion` 프록시는 `X-Family-Key` 헤더가 없으면 401을 반환한다. Python 노션 조회는 직접 `urllib`를 짜지 말고 `register_reading_passage.send_notion_request`를 재사용한다.
- **`--check` 옵션**: `build_center_reading_audio.py --order <N> --check`는 로컬 캐시 기준으로 검사하며, `--from-notion`은 인증 헤더가 없을 때 401이 날 수 있으므로 로컬 캐시 갱신 직후 점검에는 `--order <N> --check`를 사용한다.
- **Playwright 모달 입력**: `korean.html`에 숨겨진 `#fairy-input`이 먼저 잡히므로 가족 인증 키 모달 입력 시 반드시 `page.locator("input:visible").first`를 사용한다.
- **Python 실행 경로**: 이 PC에서 `edge-tts`가 설치된 실행 파일은 `C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe`이다(`python` 별칭은 샌드박스에서 실패할 수 있음).
- **공유 폴더 안전**: `kids-school-main`에는 미추적 `scratch/` 등이 있을 수 있으므로 절대 `git add -A`·`git commit -a`를 쓰지 않는다.
