# 김s 공부방 공통 부품 인덱스 (CORE_CATALOG)

> **규칙 (2026-12-05 경량 인덱스 전환)**:
> - 새 기능을 만들 때 아래 공통 부품을 먼저 재사용한다(복붙·재발명 금지).
> - **이 파일은 200줄 이내 경량 인덱스로 유지한다.** 신규·수정 모듈은 표에 **경로 · 전역(`window.*`) · 한 줄 역할**만 1줄 갱신하고, 상세 API·설계·변경 이력은 해당 과목 `docs/*_spec.md`에 적는다.
> - 2026-12-05 이전 누적 상세 설명·이력 전체는 [`docs/core_catalog_archive.md`](../../docs/core_catalog_archive.md)에서 필요할 때만 열어 본다.

---

## 1. 설정·인증·코어 부팅
| 파일 경로 | 전역 / 핵심 API | 한 줄 역할 | 상세 문서 |
| :--- | :--- | :--- | :--- |
| `kids/config.js` | `APP_CONFIG`, `FAIRY_CORE_CHAIN`, `loadCoreScripts`, `window.FamilyAuth`, `window.ChildGrade` | DB ID·보상 재화 설정, 날짜로 아이 학년 계산(`docs/homeschool_spec.md` §3), 요정 로드 순서 SSOT, `X-Family-Key` fetch 래퍼·인앱 비밀번호 모달·설정창 키 입력 | `docs/refactor_C_fairy_chain_spec.md` |
| `kids/core/core.js` | `requiredCores` | 교과 화면 공통 부팅 파사드 (요정·노션·활동계측 일괄 로드) | `docs/homeschool_spec.md` |

## 2. 오디오·요정·설정·AI 챗봇
| 파일 경로 | 전역 / 핵심 API | 한 줄 역할 | 상세 문서 |
| :--- | :--- | :--- | :--- |
| `kids/core/fairy-config.js` | `FAIRY_CONFIG` | 요정 코코 오디오 프리셋·기본 음성 설정 (`FAIRY_CORE_CHAIN` 1번) | `docs/refactor_C_fairy_chain_spec.md` |
| `kids/core/fairy-tts.js` | `speakFairyTTS`, `speakEnglish`, `stopFairyTTS`, `setFairyVoiceVolume` | Edge/OpenAI 실시간 문장 대기열·한영 분리 낭독·속도·녹음 재생 (`CHAIN` 2번) | `docs/core_catalog_archive.md` |
| `kids/core/fairy-settings-catalog.js` | `VOICE_CATALOG`, `FAIRY_AUDIO_PRESETS`, `chunkLearningSettingsRichText`, `saveLearningSettingsPatch` | 캐릭터 목소리·코코 녹음 도감·노션 `학습설정` 1,900자 분할 및 4곳 공용 안전 쓰기 단일 원천 (`CHAIN` 3번) | `docs/learning_settings_chunk_spec.md` |
| `kids/core/fairy-engine.js` | `fairyPraise`, `fairyEncourage`, `fairyHint`, `fairyReward`, `fairyGreet` | 요정·캐릭터 페르소나 상황별 음성 라우터·음성 ON/OFF (`CHAIN` 4번) | `docs/refactor_C_fairy_chain_spec.md` |
| `kids/core/fairy-settings-engine.js` | `window.SettingsManager` | 공부방 통합 맞춤 설정 모달 (`fairy-settings-modal.css` 정적 로드 필수) | `docs/core_catalog_archive.md` |
| `kids/core/fairy-chatbot.js` | `FairyChatbot` | 화면 플로팅 코코 AI 요정 질문 창·대화 기억 연동 | `docs/core_catalog_archive.md` |
| `kids/core/bgm-player.js` | `window.BgmPlayer` | 공간별(민수·민서·공용) 확장형 BGM 재생·곡 설정 모달·TTS 자동 덕킹 (`bgm-player.css`) | `docs/bgm_system_spec.md` |
| `kids/core/center-reading-audio.js` | `CenterReadingAudio` | 센터 독해 고정 MP3 사전 생성 오디오 재생기 | `docs/korean_spec.md` |
| `kids/core/stt-debouncer.js` | `setupDebouncedSTT` | 음성 인식(STT) 디바운스·세션 관리 | `docs/english_spec.md` |
| `kids/core/gemini-chat.js` | `fetchWithGeminiRetry`, `buildFullAISystemPrompt` | Worker `/v1/gemini` 재시도·아이별 말투 AI 대화 공용 IIFE | `docs/core_catalog_archive.md` |
| `kids/core/chat-memory.js` | `saveChatMemoryFromConversation`, `registerChatMemorySource` | `NOTION_CHAT_MEMORY_DB` 대화 요약·전문 저장 및 `pagehide` keepalive | `docs/core_catalog_archive.md` |

## 3. 노션 통신·캐시·보상·학습 기록·통계
| 파일 경로 | 전역 / 핵심 API | 한 줄 역할 | 상세 문서 |
| :--- | :--- | :--- | :--- |
| `kids/core/notion-helper.js` | (파사드·자동 로더) | 노션 API·캐시·시간표·학습일지·보상 서브모듈 통합 로더 | `docs/core_catalog_archive.md` |
| `kids/core/notion-api-client.js` | `window.NotionApiClient`, `fetchNotionPageBlocksPlainText` | Worker 프록시 통신, VOCA(바뀐 낱말만 합치기·앞뒤 동시 받기)·독해·교재 조회, 지수 백오프 재시도 | `docs/core_catalog_archive.md` |
| `kids/core/notion-cache-manager.js` | `syncAllNotionData`, `prefetchVocaData` | LocalStorage 1일 캐시(어휘 ALL 공유, 지난 저장분 `_loadVocaSnapshot`)·뒤에서 전체 새로 받기·전체 최신화 토스트 | `docs/core_catalog_archive.md` |
| `kids/core/notion-timetable.js` | `window.NotionTimetable`, `fetchTimetableFromNotion` | 주간 시간표·알림장 파서·안정 정렬(`STABLE_SORTS`)·캐시 단일 원천 | `docs/timetable_diary_spec.md` |
| `kids/core/reward-grant.js` | `window.MinminRewardGrant` (`grant`, `flushQueue`, `toast`) | **보상 지급·오프라인 대기열 단일 원천** (`?force=true`, Web Locks, 복습 이월, `X-Family-Key`) | `docs/reward_grant_shared_spec.md` |
| `kids/core/notion-study-logger.js` | `window.NotionStudyLogger` (`grantRewardAndShowUI`, `sendStudyLogToNotion`, `calculateLevelInfo`) | `STUDY_LOG_DB` 학습일지 전송 진입점·보상 껍데기(`notion-helper.js`·퀘스트·미술·동화가 모두 이 한 벌) | `docs/reward_grant_shared_spec.md` |
| `kids/core/study-log-store.js` | `window.StudyLogStore` (`upsertStudyLog`, `refreshStreak`, `renderStreakBadge`) | `STUDY_LOG_DB` 당일 Upsert 단일 원천·연속 학습 스트릭 배지 | `docs/core_catalog_archive.md` |
| `kids/core/learning-log.js` | `window.LearningLog` (`attempt`, `question`, `itemTracker`, `flush`) | 문항 단위 정오답·힌트 기록 (`STUDY_LOG_DB` `문항기록` JSON v1) | `docs/learning_record_spec.md` |
| `kids/core/study-activity.js` | `window.StudyActivity` (`flush`, `recordCorrect`, `recordLessonComplete`) | 가디언 연동 실제 활동시간·정답 계측기 (`kids-screen-guardian`과 동일 사본 유지) | `docs/core_catalog_archive.md` |
| `kids/core/learning-stats.js` | `window.LearningStats` (`buildRadar`, `calcStreak`, `calcDailyStudySummary`, `buildTrafficLights`, `masterySummary`) | 부모 대시보드·관제탑 공용 능력치 레이더·오늘 공부시간(과목별)·3·3·3 단원 망각곡선·스트릭·숙련도 계산 단일 원천 | `docs/archive/parent_dashboard_split_spec.md` |
| `kids/core/mission-reward-engine.js` | `claimMissionRewardOnce`, `openMissionRewardModal`, `grantVocaDwellReward` | 일일 1회 미션 보상 지급·축하 모달 렌더러 | `docs/core_catalog_archive.md` |

## 4. 과목방 허브·퀴즈·독해·동화·루틴 UI
| 파일 경로 | 전역 / 핵심 API | 한 줄 역할 | 상세 문서 |
| :--- | :--- | :--- | :--- |
| `kids/core/subject-room-hub.js` | `window.SubjectRoomHub` | 전 과목(6개 방) 공통 1줄 미니 헤더·2×2~2×3 가변 카드 그리드·설정 바텀시트 | `kids/css/subject-room-hub.css` |
| `kids/core/subject_engine.js` | `SubjectEngine` | 교과 공통 초기화·학생 프로필 감지 헬퍼 | `docs/homeschool_spec.md` |
| `kids/core/quiz-flow-controller.js` | `window.QuizChoices`, `triggerQuizAdvance`, `setQuizFlowMode` | 객관식 보기 자동 섞기(`arrange`/`shuffle`) + 아이별 스피드/탐구 템포 제어 | `docs/quiz_choice_shuffle_spec.md` |
| `kids/core/answer-focus.js` | `window.AnswerFocus` (`hold`, `to`, `retryIfWrongOpen`) | 문제가 바뀌어도 글자·숫자 답 칸에 커서(폰은 자판) 유지. 답 칸에 `data-answer-input`, 정답 처리 첫 줄에 `hold()` | `docs/korean_spec.md` §5-3-2 |
| `kids/core/quiz-feedback-overlay.js` | `promptQuizRetryOrSkip`, `getVocaCommonUrl`, `__quizLeaveGuard` | 오답 다시풀기·뜻풀이·보카사전 딥링크 모달·이탈 방지 가드 | `docs/core_catalog_archive.md` |
| `kids/core/reading_engine.js` | `ReadingEngine` | 모바일 핀포인트 독해 뷰어·힌트·3단계 문제 엔진 | `docs/korean_spec.md` |
| `kids/js/korean_homework.js` | `KoreanHomework` | 🎒 방학숙제 디딤돌: 회차별 먼저 배우기·낱말 익히기·숙제 책·다음 날 다시 만나기 화면 (민수 국어방) | `docs/korean_homework_vocab_spec.md` |
| `kids/js/korean_homework_words.js` | `KoreanHomeworkWords` (`start`, `wordsOf`, `questionOf`) | 📇 방학숙제 낱말 익히기: 숙제 책을 펴기 전 카드·뜻 보고 고르기·첫소리로 떠올리기 | `docs/korean_homework_vocab_spec.md` |
| `kids/js/korean_homework_sync.js` | `KoreanHomeworkSync` (`create`, `merge`, `pack`, `parse`) | 방학숙제 진행도를 노션 「숙제기록」 칸과 합치기 (아이는 읽고 쓰기, 부모는 읽기만) | `docs/homework_sync_spec.md` |
| `kids/core/inventory-note.js` | `InventoryNote.open({ child, prop })` → `read`, `write` | 인벤토리 아이 줄의 글자 칸 하나만 읽고 쓰는 공용 부품 | `docs/homework_sync_spec.md` |
| `kids/js/vacation_record.js` · `lobby_vacation_plan.js` | `VacationRecord` (`mark`, `sync`, `set`) · `LobbyVacationPlan.mount` | 🗓️ 방학 계획: 영어 칸·받아쓰기 회차·수학 관을 노션 「방학기록」에 적고 로비 카드로 보이기 (부모는 고치기만) | `docs/vacation_plan_spec.md` |
| `kids/subjects/math/js/arithmetic_goals.js` | `ArithmeticGoals` (`hit`, `show`) | ✅ 덧셈·뺄셈 탐험대: 활동마다 정한 횟수를 채우면 마침 표시와 방학 계획 신호 | `docs/vacation_plan_spec.md` §1-2 |
| `kids/js/storybook_engine.js` | `initStorybook`, `dispenseStorybookReward` | PC 양면 책 넘김·모바일 웹툰 동화 공통 뷰어 (`MinminRewardGrant` 완독 보상) | `kids-school-main/GEMINI.md` §3 |
| `kids/js/storybook_voice.js` | `window.StorybookVoice` (`attach`, `listBooks`) | 동화책 가족 목소리(아빠·민서)/원래 목소리 전환 및 미지원·실패 쪽 무중단 폴백 | `docs/korean_spec.md` §3 |
| `kids/core/unit_chip_bar.js` | `UnitChipBar` | 단원 선택 칩 바 및 특별 활동 `?grade=&unit=` 쿼리 바인딩 | `docs/english_spec.md`, `docs/society_spec.md` |
| `kids/js/english_qwerty.js` · `kids/js/english_spell_tiles.js` | `EnglishQwerty`, `EnglishSpellTiles` (`mount`·`tokenize`) | 영어 철자 입력기 두 벌(폰 자판·글자 블럭), 같은 `mount` 계약. 클래스카드·단어퐁당 공용 | `docs/english_spec.md` §2-3·§2-4 |
| `kids/core/grouped_list.js` | `GroupedList` | 단원·범주별 아코디언/그룹 리스트 공통 렌더러 | `docs/core_catalog_archive.md` |
| `kids/core/image_zoom_modal.js` | `openImageZoomModal` | 교과서 사료·실험 사진 고화질 확대 라이트박스 | `docs/science_spec.md`, `docs/society_spec.md` |
| `kids/core/video-unit.js` | `VideoUnit` | 단원별 유튜브 학습 영상 임베드·완료 체크 공용 엔진 | `docs/science_spec.md` |
| `kids/subjects/science/js/science_lab_finish.js` | `ScienceLabFinish` | 과학 가상 실험실 18곳의 보석 지급(처음 한 번)·문항 기록·에러리스 한 문장 퀴즈 | `docs/science_spec.md` §5-7 |
| `kids/js/science_acid_lab.js` · `kids/data/science_acid_data.js` | `ScienceAcidLab` (`init`·`indicatorResult`·`reactionResult`·`mixState`), `SCIENCE_ACID_DATA` | 6-1 1단원 「산과 염기」 가상 실험실 3곳의 화면과 자료(용액·지시약·색) | `docs/science_spec.md` §3 |
| `kids/core/today-path.js` | `window.TodayPath` (`markDone`, `snapshot`, `guidedOn`, `guidedHref`, `guidedStatus`) | 로비 「오늘의 길」 과목별 완료 장부 단일 원천, 안내 모드 판정 | `docs/today_path_spec.md` |
| `kids/core/timetable-boost.js` | `TimetableBoost` | 당일 시간표 과목 기준 1.2배 복습 경험치·일일 상한 부스트 계산, 방학 시간표(「적용 기간」) 판정 `getSeasonLessons` | `docs/timetable_diary_spec.md` |
| `kids/core/screentime-tracker.js` | `window.ScreenTimeTracker` | 인벤토리 기반 스크린타임·일일 보상 누적 로컬 동기화 | `docs/core_catalog_archive.md` |
| `kids/core/daily-diary-base.js` / `-forms.js` / `-submit.js` / `-sync.js` | `DailyDiary*` | 하루 마음일기 작성·폼·노션 제출·동기화 4분할 모듈 | `docs/archive/daily_diary_split_spec.md` |
| `kids/core/quick-uploader.js` | `openQuickUploader`, `closeQuickUploader`, `sendQuickUpload` | 모바일 사진·작품 Worker `/api/upload-media` 퀵업로드 위젯 (`config.js` FamilyAuth 먼저 로드). 전송만 쓰려면 `data-send-only`와 `sendQuickUpload(payload)` | `docs/gallery_archive_spec.md` |
| `kids/core/family-media.js` | `FamilyMedia.load`, `FamilyMedia.request`, `FamilyMedia.items`, `FamilyMedia.state`, `FamilyMedia.createNotice`, `FamilyMedia.cleanMeta` | 가족 사진함(특별한 날 사진·글)을 가족 키로 받아 오기. 갤러리·하루방 공용 (`config.js` FamilyAuth 먼저 로드), 사진 주소는 저장 금지 | `docs/gallery_archive_spec.md` §5 |
| `kids/subjects/math/js/math_explorer-shell.js` · `-quiz.js` · `-ladder.js` | `MathExplorer`, `MathDrill`, `MathExplorerQuiz`, `MathLadder` | 수학 단원 탐험관 공용 틀(관·3지선다·진도 저장 `openProgress`·보상·네 문제씩 퀴즈·🪜 계단·2단계 힌트 `hintSteps: 2`·틀린 유형 다시 만나기·다른 날 다시 만나기 `MathDrill.revisit`·`dueTab`([명세](../../docs/math_retry_day_spec.md))·주소 `?tab=N` 관 바로 열기·접힌 살펴보기 `MathDrill.peek`. 힌트와 다시 만나기는 기본으로 켜짐, 아이별 값은 `HELP`). 단원 계산·그리기 부품(5-2 `DecimalCore`·`DecimalPractice`·`AverageCore`·`AverageChance`·`AveragePractice`, 1-1 `NineCore`, `AddSubNineCore`, `CompareCore`·`CompareDraw`, 최근 6-1 `FracDivCore`·`FracDivDraw`, `PrismCore`·`PrismDraw`, `DecDivCore`·`DecDivDraw`, `RatioCore`·`RatioDraw`, `VGraphCore`·`VGraphDraw`, `CVolCore`·`CVolDraw`, 6-2 `FracDiv2Core`·`FracDiv2Draw`, `DecDiv2Core`·`DecDiv2Draw`, `SpaceCore`·`SpaceDraw`, `PropCore`·`PropDraw`, `CAreaCore`·`CAreaDraw`, `CylCore`·`CylDraw`)은 단원 명세 | `docs/math_spec.md` |
| `kids/subjects/math/js/math_practice-tab.js` | `MathPracticeTab` | 수학 탐험관 「연습 먼저, 활동은 접힌 살펴보기」 관 만들기(`create(문제 부품).practiceTab`·`explore`)과 그림을 눌러 답하는 문제의 틀(`create(…).tapStep`), 그림을 고친 뒤 내고 확인하는 문제의 틀(`create(…).submitStep`). 5-2 소수의 곱셈·평균과 가능성·직육면체와 정육면체·합동과 대칭, 3-1 평면도형·나눗셈·길이와 시간·분수와 소수, 4-1 큰 수·각도·평면도형의 이동이 쓴다 | `docs/math_5-2_move_spec.md` §3·§11-8·§13-6, `docs/math_3-4_move_spec.md` §8-6·§9-6 |
| `kids/subjects/math/js/math_solo.js` | `MathSolo` | 수학 탐험관 관 끝의 「✍️ 혼자 풀기」(민수만, 보기 없이 숫자를 직접 쓰는 세 문제). 관 표와 마침 규칙은 `VacationRecord.SOLO`·`soloOf`. 명세 `docs/math_solo_spec.md` |
| `kids/subjects/math/js/math_solo-problems.js` | `MathSoloProblems` | 「혼자 풀기」 문제 만들기·답 보기와 막혔을 때 갈 관 표(`helpOf`). 화면 없음 |
| `kids/subjects/math/print_math.html` · `js/math_print.js` · `kids/css/print_room.css` | `MathPrint` | 수학 문제 인쇄방(주관식 골라 A4로 뽑기·정답지). `print_room.css`는 인쇄방 공용 모양(영어 공책 인쇄방과 함께 씀) |
| `kids/js/calc_memo.js` | `CalcMemo` | 계산 연습장 창(글씨로 적기·손으로 그리기). `CalcMemo.open({ about: 문제 글 })`, 모양 `kids/css/calc_memo.css`. 세로셈 본부와 「혼자 풀기」가 함께 쓴다 |
| `kids/subjects/math/js/math_choice-slots.js` | `MathSlots` | 수학 탐험관 오답 보기 둘을 「정답 자리 먼저 → 자연 오답 → 메움」으로 고르는 공용 부품(`pairs`·`bySlot`·`pickPair`·`pickNum`). 단원 계산 부품보다 먼저 싣는다 | `docs/math_spec.md` §18-7 |
| `kids/subjects/art/art.html` · `art_studio.html` · `js/art-*.js` · `data/art-outlines.js` · `data/art-missions.js` | `ArtStudio`, `ArtMission`, `ArtReward`, `ArtSubmit`, `ArtStamp`, `ArtEngine`, `ArtFill`, `ArtHistory`, `ArtOutline`, `ArtStore` | 민수 미술방과 드로잉 스튜디오: 미션과 보상(하루 2개), 작품 내기와 부모님 도장(도장 화면 `kids/common_space/art_stamp.html`), 레이어·붓·페인트통·되돌리기, 사진→선 밑그림, PNG·A4 인쇄, 기기 저장(IndexedDB) | `docs/art_studio_spec.md` |
| `kids/subjects/haru/js/haru-reward.js` | `HaruReward` (`give`, `retry`, `giverFor`) | 하루방 보상: 종류마다 하루 횟수를 지키며 공용 지갑에 넣기 | `docs/haru_spec.md` §8 |
| `kids/subjects/haru/play_stamp.html` · `js/haru-play-store.js` · `js/haru-play.js` · `data/haru_plays.js` | `HaruPlayStore`, `HaruPlay`, `HARU_PLAYS` | 온가족 놀이 도장판: 놀이 8가지 방법과 아이별 도장(학습일지 한 줄씩), 완주 소원권 | `docs/haru_spec.md` §9 |
| `kids/subjects/english/my_story.html` · `kids/js/english_my_story*.js` · `kids/subjects/english/data/my_story_l8.js` | `MyStoryText`, `MyStoryFigure`, `MyStoryStore`, `MyStory`, `MY_STORY_L8` | 나만의 이야기책: 낱말 블록으로 그림·문장을 만들어 책장(학습일지 한 줄씩)에 모으기 | `docs/english_spec.md` §10 |

## 5. 로비·5분 퀘스트·가족 공간·월드
| 파일 경로 | 전역 / 핵심 API | 한 줄 역할 | 상세 문서 |
| :--- | :--- | :--- | :--- |
| `kids/js/lobby_controller.js` · `lobby_config.js` · `lobby_subject_hud.js` · `lobby_today_path.js` | `LobbyController` | 민수(사이버)/민서(슬라임) 듀얼 테마 로비·2대 탭·오늘의 길 HUD | `docs/homeschool_spec.md` |
| `kids/js/parent_device.js` | `ParentDevice` (`state`, `leaveIfExpired`, `ask`, `toggle`) | 부모 모드 1시간 판단과 「이 기기는 부모님 폰」 (첫 화면·로비 공용) | `docs/homework_sync_spec.md` |
| `kids/js/lobby_guided_mode.js` | `LobbyGuidedMode` (`sync`, `update`, `holdPlay`) | 아이별 안내 모드: 「오늘 할 일」 큰 버튼 + 접힌 놀이 서랍 (꺼지면 아무것도 그리지 않음) | `docs/today_path_spec.md` §17 |
| `kids/js/lobby_guardian_bank.js` | `GuardianBank` | 로비 가디언 칸·정산 창의 🏦 시간 저금통(가디언 `/api/kid/status`, 가족 키, 도장·쿠폰·교환, 읽기 전용) | `docs/homeschool_spec.md` 「로비 시간 저금통」 |
| `kids/subjects/quest/quest-mastery.js` · `quest-lesson.js` · `quest-runner.js` · `quest_engine.js` | `QuestMastery`(`creditPractice` 5분방 밖 정답 반영, `flushPending` 밀린 숙련도 다시 보내기), `QuestLesson`, `getParentQuestSettings`·`mergeParentQuestSettings`(부모 진도 = 이 기기 값 + 노션 학습설정, 진도판과 같은 규칙) | 5분 퀘스트 3·3·3 마스터리(은메달·금메달·녹슨 왕관)·에러리스 4대 UI·레슨 엔진 | `docs/quest_lesson_spec.md`, `.agent/skills/quest-engine-spec` |
| `kids/subjects/quest/parent_unit_chips.js` | `ParentUnitChips` | 부모 진도판 단원 칩·학기 버튼(노션 `학년` 칸에서 생성, 직전 학기 복습 문구) | `docs/quest_semester_tabs_spec.md` |
| `kids/subjects/quest/quest-math-units.js` · `quest-math-picker.js` · `quest-math-gen.js` · `quest-unit-mastery.js` | `QuestMathUnits`, `QuestMathPicker`, `QuestMathGen`, `QuestUnitMastery` | 5분 퀘스트 수학 단원 고르기: 노션 탐구퀴즈(민수 2-1~6-2, 민서 1-1~2-2 읽어 주기) 보관·목록·4+1/두루 복습 출제 + 민수 출격 전 아이 직접 선택 바텀시트 + 11개 핵심 연산 단원 `*-core.js` 무한 생성 어댑터 + 아이×과목×단원 숙련도 분류·우선 복습·클라우드 동기화 | `docs/quest_math_units_spec.md` |
| `kids/subjects/quest/monster_lab_controller.js` · `parent_progress_controller.js` | `MonsterLab`, `ParentProgress` | 퀘스트 대기실·몬스터 도감·부모 진도 제어 패널 | `docs/monster_moreum_spec.md` |
| `kids/subjects/quest/parent_guided_toggle.js` | `ParentGuidedToggle` (`open`, `take`, `save`) | 부모 진도판의 아이별 안내 모드 스위치·로비 「부모님 설정」 입구 | `docs/today_path_spec.md` §17 |
| `kids/core/family-mail.js` · `kids/common_space/family-mail-page.js` | `FamilyMail` | 가족 우체통 메시지 송수신·웹 푸시 구독 클라이언트, 한 기기에서 아이 이름으로 보내기(`sendAs`) | `docs/family_mail_spec.md` |
| `kids/core/family-quiz-store.js` · `kids/common_space/family-quiz-*.js` | `FamilyQuizStore` | 가족 출제 퀴즈(오빠가 낸 문제) 작성·풀이·노션 저장 | `docs/family_quiz_spec.md` |
| `kids/common_space/gallery_controller.js` · `gallery-3d-*.js` · `gallery-spot-diff.js` · `gallery-mini-runner.js` | `Gallery3DHall`, `Gallery3DSeason`, `GallerySpotDiff` | 성장 아카이브 갤러리·3D 전시관(달별 방·12월 시즌 장식)·틀린그림찾기·캐릭터 런너 | `docs/gallery_archive_spec.md`, `docs/gallery_3d_hall_spec.md` |
| `kids/common_space/photobook.js` · `photobook.html` · `photobook.css` | `PhotobookView` (`slidesOf`, `labelOf`, `videoUrl`) | 한 해 책 넘겨보기: 폭에 따라 한 쪽·두 면, 크게 보기, 특별한 날 영상 단추. 가족 키 필요, 저장 없음 | `docs/gallery_archive_spec.md` §5-5 |
| `kids/common_space/my-room-*.js` · `voca_common.js` · `voca_modal.js` | `MyRoom`, `VocaCommon` | 마이룸 꾸미기·인형놀이·전 과목 통합 용어사전 | `docs/archive/my_room_split_spec.md` |
| `kids/common_space/gallery-play-zone.js` · `gallery-puzzle.js` · `gallery-puzzle-core.js` | `GalleryPlayZone`, `GalleryPuzzle`, `GalleryPuzzleCore` | 갤러리 놀이 구역(영상·틀린그림·달리기 고르기, 카드 표시, 오늘의 퍼즐 `?play=puzzle`)과 작품 사진 한 장으로 되는 직소 퍼즐(6~48조각, 이 기기 저장, 보상 없음) | `docs/gallery_puzzle_spec.md` |
| `kids/common_space/gallery-game-kit.js` · `gallery-zoom-quiz.js` · `gallery-memory.js` | `GalleryGameKit`, `GalleryZoomQuiz`, `GalleryMemory` | 갤러리 작품 놀이: 전체 화면 놀이 창 공통 틀, 확대 퀴즈, 짝 맞추기 카드(혼자·둘이서). 저장·보상 없음 | `docs/gallery_games_spec.md` |
| `kids/playground/theater/index.html` · `theater-core.js` · `theater-player.js` · `theater-ui.js` | `MiniTheater` (`Core`, `createPlayer`) | 🎬 미니 극장: 노션에서 고른 아이별 유튜브 영상·재생목록 이어보기(카테고리당 5·전체 20), 추천·이탈 막는 재생 무대, 시간·보상 중립 | `docs/mini_theater_spec.md` |
| `kids/playground/family/yut-custom-map.js` · `yut-map-editor.js` | `YutCustomMap`, `YutMapEditor` | 가족 윷놀이 4종 이벤트 칸·프리셋 3종·29칸 커스텀 맵 편집기 | `docs/family_yut_ui_spec.md` §9 |
| `kids/playground/family/baduk-engine.js` · `baduk-ui.js` · `baduk.html` · `baduk.css` | `BadukEngine`, `BadukUI` | 가족 입문 바둑(9×9·13×13, 중국식 계가, 한 기기/가족 방 `baduk` 2인) | `docs/family_baduk_spec.md` |
| `kids/playground/family/janggi-engine.js` · `janggi-ui.js` · `janggi.html` · `janggi.css` | `JanggiEngine`, `JanggiUI` | 가족 한국 장기(9×10 교차점, 4차림, 빅장·×2 점수제, 한 기기/가족 방 `janggi` 2인) | `docs/family_janggi_spec.md` |
| `kids/playground/family/chess-engine.js` · `chess-ui.js` · `chess.html` · `chess.css` | `ChessEngine`, `ChessUI` | 가족 체스(8×8 정식 규칙, 캐슬링·앙파상·승진·3회 반복·기물 부족, 한 기기/가족 방 `chess` 2인) | `docs/family_chess_spec.md` |
| `kids/playground/family/family-guide.js` · `family-guide.css` | `FamilyGuide` | 가족 보드게임 7종 공용 저학년 눈높이 그림·소리 놀이 방법 도감(모달·3×3 도해·TTS 낭독) | `kids/playground/family/family-guide.js` |
| `kids/playground/minseo/origami-engine.js` · `origami-fold.js` · `origami-folds.js` · `origami-play.js` | `OrigamiEngine`, `OrigamiFold`, `ORIGAMI_FOLDS`, `OrigamiPlay` | 종이접기: 접힌 모양 계산, 끌어 접는 캔버스, 작품별 접는 순서, 다 접은 뒤의 놀이 | `docs/origami_spec.md` |
| `kids/js/parent_dashboard.js` · `parent_dashboard_render.js` | `ParentDashboard` | 부모 대시보드(능력치 레이더·신호등·주간 리포트) | `docs/archive/parent_dashboard_split_spec.md` |
| `kids/js/timetable_controller.js` · `timetable_grid.js` · `timetable_notices.js` | `TimetableController` | 주간 시간표 그리드·동적 알림장 오버레이 화면 | `docs/archive/timetable_controller_split_spec.md` |

## 6. 공통 CSS & 🤖 자동화·검증 스크립트
| 파일 경로 | 용도 / 명령 | 한 줄 역할 | 상세 문서 |
| :--- | :--- | :--- | :--- |
| `kids/css/design-system.css` | 공통 테마 CSS | 듀얼 테마 CSS 변수·버튼·카드 기본 디자인 토큰 | `docs/core_catalog_archive.md` |
| `kids/css/fairy-settings-modal.css` | 설정 모달 CSS | `SettingsManager.openModal` 진입 HTML에 정적 `<link>` 필수 | `tests/family-auth-and-settings-guard.test.mjs` |
| `kids/css/subject-room-hub.css` | 과목방 허브 CSS | 6개 과목방 1줄 헤더·2×2~2×3 가변 그리드·바텀시트 스타일 | `kids/core/subject-room-hub.js` |
| `scripts/notion_auth.py` | `with_family_key()` | 공부방 파이썬 스크립트 전용 `X-Family-Key` 독립 인증 헬퍼 | `scripts/allowed_scripts.txt` |
| `scripts/build_storybook.py` | 원클릭 동화 빌더 | 양면 펼침면 합성 + Edge-TTS + 75줄 표준 HTML 자동 생성 | `kids-school-main/GEMINI.md` §3 |
| `scripts/register_voca.py` · `register_curriculum.py` · `register_classcard.py` | 노션 콘텐츠 공식 등록기 | 어휘(`VOCA_DB`)·교재/사료(`CURRICULUM_DB`)·영어 카드 등록 | `docs/notion_schemas_school.md` |
| `tests/adult-names.test.mjs` | `['아빠', '엄마', '어른', 'admin']` | kids/core 부모 이름 목록 한 벌 가드 (공식 목록 밖 부모 이름 글자 금지, 작성자 구분 줄만 허용) | `docs/homeschool_spec.md` §3 |
| `scripts/stamp_versions.mjs` | `node scripts/stamp_versions.mjs` | JS/CSS 내용 해시 기반 `?v=` 캐시버스팅 일괄 갱신 | `tests/version-stamps.test.mjs` |
| `scripts/ci_local.py` | `python -X utf8 scripts/ci_local.py` | 공부방 로컬 CI (`node` 회귀 시험 · 파이썬 등록기 · `allowed_scripts`) | `.github/workflows/regression.yml` |
| `scripts/build_system_map.py` | `python -X utf8 scripts/build_system_map.py` | 시스템 조감도 자동 데이터(`system_map_generated.js`) 갱신·검증 | `minmin_system_map.html` |
