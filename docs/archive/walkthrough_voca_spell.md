# 단어퐁당 「✍️ 뜻 보고 철자」 + 영어 12단원 등록 점검 기록 (2026-12-10)

사용자 요청(원문): "민수 선생님이 클래스 카드 12단원을 올려주셔서 보카/클래스카드 db에 등록하고 앱에 업뎃 했는데 잘 등록됐는지 이상없는지 확인해주고 영어 단어퐁당에서 한글 뜻을 보고 영단어 스펠링을 블럭으로도 고르고 타이핑 할수도 있게 고를 수 있는 것으로 개선하자."

## 1. 12단원 등록 점검 (읽기만 함, 노션 쓰기 없음)

### 확인한 것
- `register_voca.py --file scripts/data/voca/english_5-2_L12.json`(미리보기): 「신규 0(만듦 0) · 그대로 26 · 바뀔 칸 있음 0(고침 0) · 중복 0 · 노션에만 있음 0」.
- `register_classcard.py --file scripts/data/classcard/english_5-2_L12.json`(미리보기): 「신규 0(만듦 0) · 그대로 26 · 바뀔 칸 있음 0(고침 0) · 중복 0 · 노션에만 있음 0 · 카드번호 빈 행 0」.
- 노션 직접 조회(읽기 전용, 저장소 밖 임시 점검 코드):
  - VOCA_DB 5-2 영어 단원별 행: L7 53 · L8 48 · L9 47 · L10 63 · L11 73 · **L12 26** (모두 학생 민수). L12 근처 다른 키(`12`, `Lesson12` 등) 없음.
  - L12 어휘유형 단어 10 · 숙어 11 · 문장 5, 시험범위 꺼진 행 0, 뜻 빈 행 0, 중복 단어 0, 숙련도 기록 0(아직 퀘스트 전).
  - 클래스카드 DB L12: 26장, 사용 26장 켬, 구간 1:10 · 2:10 · 3:6, 학생 민수, 카드번호 1~26 연속, 순번 빈 행 0, 읽기 칸 `I like ~.`→`I like`, `I can ~.`→`I can`.
- 코드에 단원별로 적어 둔 곳 없음(`L12` 문자열 검색 0건). 노션 행만으로 단원 칩·🃏 칸이 생기는 구조.

### 확인하지 못한 것
- 영어방·클래스카드·5분 퀘스트를 **실제 노션 데이터로** 연 화면: 미리보기 브라우저에 가족 인증 키가 없어 노션 Worker가 401을 냈다(비밀값이라 에이전트가 넣지 않음).
- 대신 등록 자료 JSON 26행을 페이지 안에서 `fetchVocaFromNotion` 결과로 넣어 영어방 단어퐁당을 열었다. 「📚 [5-2] 도전할 단원을 선택하세요!」에 「L12 (12단원)」 칩이 나오는 것까지 확인(실제 노션 아님).

### 참고 (오류 아님, 고칠지는 사용자 결정)
- VOCA 문장 `I like ...`, `I can ...`이 영어방 4단계 「문장 블록」에서 `...`를 블럭 하나로 낼 것으로 보인다(코드 `renderStage4UI`가 띄어쓰기로만 자름, 화면 미확인). 5분 퀘스트는 `quest-mastery.js`가 `...`를 패턴 문항으로 따로 낸다.
- 단어퐁당 「뜻 맞추기」 오답 보기에 문장 뜻(「당신은 어떤 음식을 좋아하시나요?」)이 섞여 나왔다(화면에서 봄). 오답 보기를 `allRecords` 전체에서 고르기 때문이며 이번 변경 전부터 있던 동작이다.

## 2. 바뀐 것

- `kids/js/english_spell_tiles.js` + `kids/css/english_spell_tiles.css` (새 부품, `window.EnglishSpellTiles`): 글자 블럭 입력기. 클래스카드 안에 있던 블럭 쪼개기(`tokenize`)·맞은 앞부분(`matchedPrefix`)을 옮겨 한 벌로 두고, 클래스카드 `english_classcard_cards.js`는 이 부품을 부른다(`Cards.tokenize` 이름 유지).
- `kids/js/english_voca.js`: 단어퐁당 방식 단추에 「✍️ 뜻 보고 철자 쓰기」를 더하고, 그 안에서 🧩 블럭 고르기 / ⌨️ 직접 타이핑을 고른다(아이별 저장 `english_voca_spell_method_{son|daughter}`). 타이핑은 기존 `EnglishQwerty.mount`를 그대로 쓴다.
- `english.html`에 자판·블럭 JS·CSS, `classcard.html`에 블럭 부품 태그를 더했다.
- 영어방 공통 `.wrong`이 빨간 테두리를 강제해서(english.css 337줄) 블럭 입력기 상태 클래스는 `st-retry`·`st-done`으로 바꿨다(화면에서 빨간 테두리를 보고 고침).

## 3. 자동 검사

- `node --test "tests/**/*.test.mjs"`: tests 1633, pass 1633, fail 0 (새 `tests/english-voca-spell.test.mjs` 9개 포함).
- `verify_contracts.py --mode git-diff --repo kids-school-main`: `[ALL PASS]` (경고 22건은 이번 변경과 무관한 추적 안 된 `scratch/` 그림 파일).
- `node scripts/stamp_versions.mjs`, `python -X utf8 scripts/build_system_map.py` 실행.
- 줄 수(`wc -l`): `english_voca.js` 755 · `english_spell_tiles.js` 177 · `english_spell_tiles.css` 25 · `english.css` 743 · `english_classcard_cards.js` 403.

## 4. 화면 검증 (쓰기 차단 서버 `guarded_preview_server.py` 8767, 폰 375×812, 민수)

자료는 위 1절처럼 12단원 등록 JSON을 페이지에 넣은 것(실제 노션 아님). 노션 쓰기 차단 기록 `__blockedWrites` 0건.

1. 단어퐁당 → 「L12 (12단원)」 → 「✍️ 뜻 보고 철자 쓰기」: 방식 단추 세 개가 두 줄로 나뉘어 보이고, 아래에 「🧩 블럭 고르기」(선택됨)·「⌨️ 직접 타이핑」 칩, 뜻 「수영하러 가다」, 블럭 `swim` `ming` `go`가 보였다. 영어 정답은 화면에 없다.
2. 블럭을 `swim → ming → go`로 틀리게 놓음: 답 칸이 노란 테두리·연노랑 바탕으로 바뀌고(빨간색 없음) 잠시 뒤 비워졌다(맞은 앞부분 0개).
3. `go → swim → ming`: 답 칸 초록, 위에 「1초 후 자동 이동」이 떴고 「단어 퐁당 2 / 10」으로 넘어갔다.
4. 「⌨️ 직접 타이핑」: 뜻 「~때문에, 왜냐하면」, 글자 칸 7개, 폰 자판(10-9-7, ⌫, `'`, Space, 💡 힌트)이 375px 안에 들어왔다.
5. `x`(오타)를 누르자 칸에 들어가지 않았고, `b e c a u s e`를 치자 칸이 초록으로 채워지고 「1초 후 자동 이동」 뒤 「단어 퐁당 3 / 10」. 3번 문제도 타이핑 방식으로 열렸다(선택 기억 `english_voca_spell_method_son = typing`).
6. 오답노트 `engWrongNotes`: `go swimming`(오답 `swim ming go`) · `because`(오답 `x`) — 문항마다 한 번씩.

사진(커밋 제외): `D:/ai-sandbox/scratch/voca-spell/1-tiles-start-375.jpg`, `2-tiles-wrong-375.jpg`, `3-tiles-correct-375.jpg`, `4-typing-start-375.jpg`, `5-typing-correct-375.jpg`. 다섯 장 모두 찍을 때 눈으로 봤고, 2·4는 기록을 쓰며 다시 열어 확인했다. 사진 4는 자판 쪽으로 내려 찍어서 뜻 글자는 위로 가려져 있고(뜻은 화면 글자 읽기로 확인), 글자 칸 7개와 「b」 키가 연두색으로 반짝이는 상태(3초 멈춤 안내)가 보인다.

클래스카드 화면은 이번에 다시 열어 보지 않았다(블럭 쪼개기 함수만 옮겼고 `tests/english-classcard.test.mjs` 통과로 갈음).

## 5. 고침: 타이핑 글자가 안 보임 (2026-12-11 사용자 제보)

- 제보(원문): "민수 영어퐁당에서 직접 타이핑으로 하니까 검은 배경에 글자도 검은 색인지 안 보여."
- 원인: 폰 자판 부품의 글자 칸(`.qw-slots`)은 바탕이 투명하고 친 글자가 진회색(`--qw-key-text: #2f2f2f`)이다. 클래스카드의 밝은 카드에 맞춘 색이라 민수 영어방의 어두운 카드 위에서는 묻힌다. 12-10 검증 때는 빈 칸(사진 4)과 다 친 뒤 연두 바탕(사진 5)만 찍어서 치는 도중 상태를 놓쳤다.
- 조치: `kids/css/english.css`에서 단어퐁당 안(`.voca-spell-host`)의 글자 칸에만 흰 바탕을 깔았다(다 친 뒤 연두 바탕은 그대로). 클래스카드 자판은 건드리지 않았다.
- 확인(쓰기 차단 서버 8767, 375×812, 민수, 12단원 자료 주입): 「하이킹을 가다, 등산 가다」에서 `g o Space h i`까지 친 상태에서 흰 칸 위에 「go hi」가 진하게 보이고 다음 칸에 연두 커서가 있다. 사진: `D:/ai-sandbox/scratch/voca-spell/6-typing-midway-fixed-375.jpg`.
