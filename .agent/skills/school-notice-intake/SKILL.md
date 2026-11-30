---
name: school-notice-intake
description: 하이클래스·클래스팅 알림장 자동 수신·노션 등록, '알림장 가져와 줘' 요청 시 사용.
---

# 🎒 학교 앱 알림장 웹 자동 수신 절차 (school-notice-intake)

> **원본 위치**: 이 파일은 `.agent/skills/school-notice-intake/SKILL.md`가 원본입니다. `.claude/skills/`는 사본이므로 직접 고치지 마세요. 고친 뒤에는 `python scripts/sync_agent_skills.py`를 실행합니다.
> **기준 문서**: `docs/notice_web_intake_spec.md` §2·§3, `docs/timetable_diary_spec.md` §4 (알림장 등록 4대 헌법·공식 도구).
> **읽는 곳**:
> - 민수 (5학년 2반, 하이클래스): `https://www.hiclass.net/main/home` → '내 소식'의 「알림장」 글
> - 민서 (1학년 1반, 클래스팅): `https://www.classting.com/home` → 「2026 원신초등학교 1학년 1반」 알림장 글 (`newclass.classting.com/classrooms/.../posts/...`, 처음 1~3초 로딩 점 대기)

## 1. 읽기
1. **기본 수집(무인·백그라운드 가능)**: 먼저 터미널에서 공식 읽기 전용 수집기를 실행한다.
   ```bash
   cd G:\master-tower
   python -X utf8 scripts/fetch_school_notices.py
   ```
   (`python` 별칭이 막히는 환경이면 `C:\Users\pc\AppData\Local\Python\pythoncore-3.14-64\python.exe -X utf8 scripts/fetch_school_notices.py` 사용)
   - 이 스크립트는 시스템 Chrome 전용 프로필(`D:\ai-sandbox\notice-browser-profile`)로 하이클래스·클래스팅 두 곳만 열어 오늘(한국 시간) 알림장을 읽고 `G:\master-tower\scratch\notices\raw\{받은날}_{아이}.txt`에 저장한다.
   - 종료코드가 `2`(로그인 필요)면 **즉시 멈추고** "하이클래스(또는 클래스팅) 로그인이 풀렸습니다. `python -X utf8 scripts/fetch_school_notices.py --login`으로 다시 로그인해 주세요."라고 보고한다. 아이디·비밀번호는 절대 입력하지 않는다.
2. 스크립트로 확인이 안 되고 현재 대화가 Hub 창에 열려 있는 경우에만 내장 브라우저로 두 곳만 열어 보완한다. 하이톡·클래스톡 대화, 가정통신문, 광고, 다른 사이트·탭은 읽지 않는다. **댓글·좋아요·확인했어요 버튼은 누르지 않는다.**
3. 오늘(한국 시간) 올라온 「알림장」 글만 고른다. 없으면 "오늘 새 알림장 없음"으로 끝낸다.

## 2. 원문 보존 (검수용, 필수)
- 읽은 글의 화면 텍스트를 손대지 않고 `G:\master-tower\scratch\notices\raw\{받은날}_{아이}.txt`에 저장한다(첫 줄에 글 주소와 올린 시각). `scratch/`는 Git 제외 폴더다.
- 원문 파일에서는 번호·띄어쓰기·맞춤법도 고치지 않는다(예: 화면이 `1.받아쓰기`이고 다음 줄에 번호가 없으면 그대로 둔다). 번호 붙이기·줄 나누기는 §3 데이터 파일 메모에서만 한다.
- 노션에 들어가는 메모는 반드시 이 원문 파일에 있는 문장이어야 한다. 검수자는 이 파일과 노션을 대조한다.

## 3. 데이터 파일 작성 (`timetable_diary_spec.md` §4 그대로)
- `받은날` = 글이 올라온 날. `날짜` = 아이가 그 알림장을 들고 학교 가는 날 = 다음 평일. 알림장에 휴일·재량휴업이 적혀 있으면 그다음 등교일. 확실하지 않으면 다음 평일로 두고 보고에 "등교일 확인 필요"라고 적는다.
- 아이별로 `제목: "알림장"`, `적용 범위: "일일 전체"` 항목 1개. 메모는 원문의 번호 줄을 **글자 그대로** 줄 목록으로 넣는다. 번호가 없거나 붙어 있으면 줄만 나누고 `1. 2. 3.` 번호를 붙인다.
- 메모에서는 공백만 정리한다: 겹친 띄어쓰기는 한 칸으로, 번호 뒤에는 한 칸(`1.받아쓰기` → `1. 받아쓰기`), 줄 앞뒤 공백은 지운다. 낱말·맞춤법·문장부호는 고치지 않는다.
- 원문에 없는 내용(교시, 준비물 추측, 이모지, 고정 시간표 일정)을 더하지 않는다(규칙 ④). 하이클래스 끝의 「오늘의 안전 수칙」 문단은 매일 붙는 고정 문구라 넣지 않는다.
- 우리 아이와 관계없는 줄(예: "○○ 제외", 다른 반 대상)은 빼고, 보고에 뺀 줄과 이유를 적는다(규칙 ③). 애매하면 빼지 말고 넣은 뒤 보고에 표시한다.
- 원문에 과목이 **글자로 적힌** 과제만 `과목별` 항목(`제목: "{과목} 알림장"`)을 추가한다. 과목을 추측하지 않는다.
- 파일: `G:\master-tower\scratch\notices\{날짜}.json`. **이미 있으면 읽어서 기존 항목은 한 글자도 바꾸지 않고** 새 항목만 더한다. 그 파일에 같은 아이의 `"알림장"`이 이미 있으면(부모가 손으로 넣은 것) 그 아이는 이번 회차에 아무것도 더하지 않는다.

## 4. 등록과 확인
```bash
cd G:\master-tower
python -X utf8 scripts/register_notices.py scratch/notices/{날짜}.json --dry-run
python -X utf8 scripts/register_notices.py scratch/notices/{날짜}.json
python -X utf8 scripts/register_notices.py scratch/notices/{날짜}.json --dry-run
```
- 첫 미리보기에 오류가 있으면 등록하지 않고 오류 원문을 보고한다.
- 마지막 미리보기에서 모든 항목이 `⏭️ 이미 있음`이어야 등록 성공이다. 세 번의 출력 원문을 보고에 붙인다.
- `register_notices.py`를 고치지 않는다. 날짜별 사본이나 일회성 스크립트를 만들지 않는다. 커밋·푸시하지 않는다(데이터 파일은 Git 제외).

## 5. 보고 형식
1. (있으면 맨 위) 로그인 풀림·읽기 실패·등교일 확인 필요
2. 아이별: 글 제목, 올린 시각, 원문 파일 경로, 등교일, 등록/건너뜀 건수
3. 원문에서 뺀 줄과 이유
4. 등록과 확인 명령 출력 원문
