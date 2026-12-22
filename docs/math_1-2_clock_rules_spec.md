# 1-2 시계와 규칙 탐험관 명세

> 2026-12-22 시작. 묶음 K의 두 번째([`refactor_batches.md`](refactor_batches.md)). 옛 화면 `clock_rules.html`의 활동 네 개를 다시 설계하지 않고 공용 탐험관 틀로 옮긴다.
> 위 계단: 2-2 `time_clock.html`(5분·1분 단위)·`rule_find.html`(두 가지가 겹친 규칙).

## 1. 관

공용 틀 `MathExplorer.mount`, 열쇠 `clock`(옛 탭 기억 `math_clock_tab_{아이}`의 0~3번이 그대로 이어진다), 테마 `mx-theme-clock1`, 몸 클래스 `mx-grade1`.

| 관 | 옛 활동 | 새 모양 | 완료 |
| :--- | :--- | :--- | :--- |
| 1관 시계 읽기 | 긴바늘 자유롭게 돌리기 + 시계 읽기 3지선다 | 돌리기는 접힌 「시계 돌려 보기」, 읽기는 한 판 3문제(정각·30분·둘 중 하나) | 한 판 |
| 2관 규칙 만들기 | 규칙 기차·팔찌, 규칙 찾아 주기, 다음 구슬 잇기 | 그대로 | 서로 다른 규칙 3개 |
| 3관 다음 구슬 | ab·abb·abc 다음 구슬 고르기(보기 4개) | 한 판 3문제(ab·abb·abc 하나씩, 차례 섞음) | 한 판 |
| 4관 뛰어 세기 | 1~100 배열판에서 다음 수 누르기 | 한 판 3문제(2·5·10씩, 차례 섞음) | 한 판 |
| 퀴즈 배틀 | 없음 | 1-2 「3. 모양과 시각」·「5. 규칙 찾기」. 2026-12-22 노션 등록(단원마다 12제, `scripts/data/curriculum/`) | |

옛 화면과 다른 점: 3관은 구슬 차례를 섞고, 4관은 시작하는 수가 여러 가지다. 전에는 답이 늘 두 번째 구슬이거나 10·25·50이라 외워서 맞힐 수 있었다.

## 2. 지키는 것

- 학습 기록 열쇠: `clock-{시}-{00|30}`, `pattern-{ab|abb|abc}`, `skipcount-{2|5|10}`. 다시 만난 문제는 공용 규칙대로 끝에 `~2`. 2관은 전처럼 기록하지 않는다.
- 자유롭게 돌리기: 12시 경계와 거꾸로 돌리기에서 짧은바늘이 이어진다(`CORE.turn`). 단추 ±1분·±30분, 방향키.
- 시계 그림은 2-2의 `ClockDraw`(`time_clock-draw.js`)를 그대로 쓴다. 읽기 문제에서는 짧은바늘 자리 색칠을 숨겼다가 틀리거나 맞히면 보여 준다.

## 3. 파일

`clock_rules.html`(껍데기) · `js/clock_rules-core.js`(`ClockRulesCore`, 화면 없음) · `js/clock_rules-labs.js`(`ClockRulesLabs`) · `css/math_clock_rules.css` · 시험 `tests/math-clock-rules.test.mjs`. 옛 `js/clock_rules_logic.js`(`window.MathPlay`)는 이 화면만 실어서 지웠다.
