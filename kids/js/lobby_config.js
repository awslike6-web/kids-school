/**
 * ==============================================================================
 * 🏰 [Lobby Controller] Stitch AI 듀얼 테마 로비 & 한도 도달 모달 통합 컨트롤러
 * ==============================================================================
 * 역할 및 구성:
 * 1. USER_CONFIGS & 상수: 민수(SECTOR-07 다크) / 민서(구름섬 라이트) 설정 및 하위 호환 유지.
 * 2. 동적 테마 & 뷰 스왑: html.light.theme-minseo ↔ html.dark.theme-minsu 즉시 전환.
 * 3. 노션 INVENTORY_DB & SWR 캐시: 하리보/다이아몬드, 통합 레벨, 소원권, 가디언 남은 시간 연동.
 * 4. 시간표 연동 다중 과목 버프 & 과목별 일일 한도(Daily Cap) 신호등:
 *    - 시간표 과목(2~4과목 동시 지원): 🔥 오늘 복습(1.2x, 한도 150) / ✨ 내일 예습(+2 보너스) 점등
 *    - 여유(🟢/⚡) ➔ 마감임박 70%+(🟡/CRITICAL) ➔ 한도 100% 도달 시 소등(💤 완료/냉각)
 * 5. 한도 도달 갈림길 모달(한도도달ui) & 5구역 하단바(일기·찰칵·용어사전·놀이터·프로필) 라우팅.
 * ==============================================================================
 */

// 🖼️ 민수 상단 프로필 아바타 상수 (외부 임시 URL 대체 · 추후 자작 캐릭터로 교체 용이)
const MINSU_AVATAR_SRC = './kids/assets/images/monsters/purple_monster.png';

// 📚 과목 메타데이터 사전 (라우팅 경로, 아이콘, 추천 우선순위)
const SUBJECT_META = {
  korean: {
    key: 'korean', ko: '국어', code: 'KOR', shortId: 'kor',
    emoji: '📖', icon: 'menu_book', roomLabel: '📖 국어 방',
    href: 'kids/subjects/korean/korean.html', bonusText: '남은 시간 +30분 보너스'
  },
  math: {
    key: 'math', ko: '수학', code: 'MATH', shortId: 'math',
    emoji: '🧮', icon: 'calculate', roomLabel: '🧮 수학 방',
    href: 'kids/subjects/math/math.html', bonusText: '남은 시간 +30분 보너스'
  },
  english: {
    key: 'english', ko: '영어', code: 'ENG', shortId: 'eng',
    emoji: '🔤', icon: 'translate', roomLabel: '🔤 영어 방',
    href: 'kids/subjects/english/english.html', bonusText: '남은 시간 +30분 보너스'
  },
  society: {
    key: 'society', ko: '사회', code: 'SOC', shortId: 'soc',
    emoji: '🏛️', icon: 'public', roomLabel: '🏛️ 사회 방',
    href: 'kids/subjects/society/society.html', bonusText: '남은 시간 +30분 보너스'
  },
  science: {
    key: 'science', ko: '과학', code: 'SCI', shortId: 'sci',
    emoji: '🧪', icon: 'science', roomLabel: '🧪 과학 방',
    href: 'kids/subjects/science/science.html', bonusText: '남은 시간 +30분 보너스'
  },
  haru: {
    key: 'haru', ko: '하루', code: 'HARU', shortId: 'haru',
    emoji: '🌱', icon: 'wb_sunny', roomLabel: '🌱 하루 방',
    href: 'kids/subjects/haru/haru.html', bonusText: '일일 30초 체크인 보너스'
  },
  // 민수만 배운다. 민서 과목 목록(USER_CONFIGS.minseo.subjects)과 오늘의 길 후보에는 넣지 않는다
  art: {
    key: 'art', ko: '미술', code: 'ART', shortId: 'art',
    emoji: '🎨', icon: 'palette', roomLabel: '🎨 미술 방',
    href: 'kids/subjects/art/art.html', bonusText: '오늘의 그리기 미션'
  }
};

// 🎡 자녀별 놀이터 & 특별 탐험 목록
const PLAYGROUND_ITEMS = {
  minsu: [
    { icon: '🌍', title: '내 친구 월드', desc: '내가 그린 캐릭터들이 사는 광장! 아레나에서 보스와 한판', href: 'kids/playground/world/hub.html', badge: 'NEW' },
    { icon: '🧩', title: '우리 작품 퍼즐', desc: '내 작품을 24조각, 35조각으로! 다 맞추면 움직이는 작품도 있어요', href: 'kids/common_space/gallery.html?play=puzzle', badge: 'NEW' },
    { icon: '🧸', title: '촉감 공방', desc: '딸깍 키캡, 비트패드, 신스, 물레 도자기! 손맛 좋은 장난감 13가지', href: 'kids/playground/tactile/index.html', badge: 'NEW' },
    { icon: '📐', title: '종이접기 스튜디오', desc: '표창·팽이·딱지·비행기·상자까지 직접 끌어 접어요!', href: 'kids/playground/minseo/origami.html', badge: '공예' },
    { icon: '⚔️', title: '브롤 DPS & 밸런스 연구소', desc: '5학년 수학 연계! 브롤러 스탯 분석 & 1:1 시뮬레이션', href: 'kids/playground/minsu/brawl_dps.html', badge: '인기' },
    { icon: '🎁', title: '스타 드롭 & 트로피 보관소', desc: '톡톡 탭해서 전설 스타 드롭 개봉 및 보상 획득!', href: 'kids/playground/minsu/starr_drop.html', badge: '보상' },
    { icon: '🎬', title: '미니 극장', desc: '과학 실험, 역사, 수학 원리! 골라 둔 지식 영상 몇 편', href: 'kids/playground/theater/index.html', badge: 'NEW' },
    { icon: '🌱', title: '30초 데일리 루틴 & 저금통', desc: '착한 습관 저금통 + 건강 운동 도장 + 마음 날씨 체크인', href: 'kids/subjects/haru/haru.html?user=minsu', badge: '매일' },
    { icon: '🎲', title: '가족 보드게임 · 야추 다이스', desc: '내 캐릭터와 주사위 다섯 개! 한 기기로 돌아가며, 또는 각자 기기로 함께 놀아요', href: 'kids/playground/family/yacht.html', badge: '가족' },
    { icon: '⚫', title: '가족 보드게임 · 오목', desc: '내 캐릭터로 다섯 돌을 이어요. 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/omok.html', badge: '가족' },
    { icon: '⚪', title: '가족 보드게임 · 입문 바둑', desc: '9줄·13줄 판에서 돌을 따내고 집을 지어요. 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/baduk.html', badge: '가족' },
    { icon: '🏯', title: '가족 보드게임 · 한국 장기', desc: '초와 한으로 차림을 골라 한판 둬요. 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/janggi.html', badge: '가족' },
    { icon: '♟️', title: '가족 보드게임 · 체스', desc: '백과 흑으로 정식 체스 한판! 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/chess.html', badge: '가족' },
    { icon: '🔤', title: '가족 보드게임 · 낱말 빙고', desc: '낱말로 내 판을 채우고 번갈아 불러요. 요정이랑, 또는 가족과 함께', href: 'kids/playground/family/bingo.html', badge: '가족' },
    { icon: '🎯', title: '가족 보드게임 · 윷놀이', desc: '내 캐릭터 말로 윷판을 한 바퀴! 한 기기로 돌아가며 2~4명이 함께해요', href: 'kids/playground/family/yut.html', badge: '가족' }
  ],
  minseo: [
    { icon: '🎬', title: '미니 극장', desc: '댄스, 슬라임, 동물 친구들! 아빠가 골라 준 재미있는 영상', href: 'kids/playground/theater/index.html', badge: 'NEW' },
    { icon: '🌍', title: '내 친구 월드', desc: '내가 그린 친구들이 뛰어노는 광장에 놀러 가요!', href: 'kids/playground/world/hub.html', badge: 'NEW' },
    { icon: '🧩', title: '우리 작품 퍼즐', desc: '내가 만든 작품이 퍼즐이 됐어요! 조각을 톡톡 놓아 맞춰요', href: 'kids/common_space/gallery.html?play=puzzle', badge: 'NEW' },
    { icon: '🧸', title: '촉감 공방', desc: '바풍, 슬라임, 키캡 빙고, 칼림바! 말랑하고 딸깍하는 장난감', href: 'kids/playground/tactile/index.html', badge: 'NEW' },
    { icon: '🎨', title: '매직 컬러링 스튜디오', desc: '사진을 넣으면 밑그림으로 변신! 웹 색칠 & A4 도안 출력', href: 'kids/playground/minseo/coloring.html', badge: '미술' },
    { icon: '📐', title: '종이접기 스튜디오', desc: '하트·튤립·상자·딱지·팽이·풍선까지 직접 끌어 접어요!', href: 'kids/playground/minseo/origami.html', badge: '공예' },
    { icon: '🎁', title: '스타 드롭 & 트로피 보관소', desc: '톡톡 탭해서 신나는 스타 드롭 개봉!', href: 'kids/playground/minsu/starr_drop.html', badge: '보상' },
    { icon: '🔬', title: '3학년 과학 실험실 (미리보기)', desc: '동물, 곤충, 별자리 요정들의 비밀을 알아보는 과학방', href: 'kids/subjects/science/science.html?user=minseo', badge: '예습' },
    { icon: '🏛️', title: '3학년 사회 역사방 (미리보기)', desc: '우리 동네 지도와 옛날 위인 동화 속으로 떠나는 모험', href: 'kids/subjects/society/society.html?user=minseo', badge: '예습' },
    { icon: '🎲', title: '가족 보드게임 · 야추 다이스', desc: '내 캐릭터와 주사위 다섯 개! 한 기기로 돌아가며, 또는 각자 기기로 함께 놀아요', href: 'kids/playground/family/yacht.html', badge: '가족' },
    { icon: '⚫', title: '가족 보드게임 · 오목', desc: '내 캐릭터로 다섯 돌을 이어요. 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/omok.html', badge: '가족' },
    { icon: '⚪', title: '가족 보드게임 · 입문 바둑', desc: '9줄·13줄 판에서 돌을 따내고 집을 지어요. 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/baduk.html', badge: '가족' },
    { icon: '🏯', title: '가족 보드게임 · 한국 장기', desc: '초와 한으로 차림을 골라 한판 둬요. 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/janggi.html', badge: '가족' },
    { icon: '♟️', title: '가족 보드게임 · 체스', desc: '백과 흑으로 정식 체스 한판! 한 기기로, 또는 각자 기기로', href: 'kids/playground/family/chess.html', badge: '가족' },
    { icon: '🔤', title: '가족 보드게임 · 낱말 빙고', desc: '낱말로 내 판을 채우고 번갈아 불러요. 요정이랑, 또는 가족과 함께', href: 'kids/playground/family/bingo.html', badge: '가족' },
    { icon: '🎯', title: '가족 보드게임 · 윷놀이', desc: '내 캐릭터 말로 윷판을 한 바퀴! 한 기기로 돌아가며 2~4명이 함께해요', href: 'kids/playground/family/yut.html', badge: '가족' }
  ]
};

// 💎 기존 모듈과의 하위 호환성을 위한 USER_CONFIGS 유지
const USER_CONFIGS = {
  minsu: {
    name: '민수', key: 'son', themeClass: 'theme--arcade',
    htmlClasses: ['dark', 'theme-minsu'],
    subjects: ['english', 'korean', 'math', 'society', 'science', 'haru'],
    studyWorlds: [
      { title: '🧮 수학 월드', color: '#f59e0b', rooms: [{ name: '수학 멀티버스 대모험', href: 'kids/subjects/math/math.html', desc: '단원 동화부터 실전 연산까지!' }] },
      { title: '✍️ 국어 월드', color: '#ec4899', rooms: [{ name: '국어 문장 구성방', href: 'kids/subjects/korean/korean.html', desc: '어휘, 정밀독해, AI토론까지!' }] },
      { title: '🔤 영어 던전', color: '#0284c7', rooms: [{ name: '영단어 기억방', href: 'kids/subjects/english/english.html', desc: '사이버 알파벳 던전 탐험!' }] },
      { title: '🧪 과학 실험실', color: '#10b981', rooms: [{ name: '과학 개념 탐구방', href: 'kids/subjects/science/science.html', desc: '생태계와 과학 법칙 실험실' }] },
      { title: '🏛️ 사회 연대기', color: '#d97706', rooms: [{ name: '사회 역사 탐험방', href: 'kids/subjects/society/society.html', desc: '지리와 역사 타임머신' }] },
      { title: '🦖 탐구 사전관', color: '#8b5cf6', rooms: [{ name: '종합 용어사전방', href: 'kids/common_space/voca.html', desc: '모든 교과서 낱말 총집합!' }] }
    ],
    hideoutWorlds: []
  },
  minseo: {
    name: '민서', key: 'daughter', themeClass: 'theme--hideout',
    htmlClasses: ['light', 'theme-minseo'],
    subjects: ['korean', 'math', 'english', 'haru'],
    studyWorlds: [
      { title: '🧮 수학 월드', color: '#f59e0b', rooms: [{ name: '수학 놀이터 대모험', href: 'kids/subjects/math/math.html', desc: '단원 동화부터 세로셈 연산까지!' }] },
      { title: '✍️ 국어 월드', color: '#ec4899', rooms: [{ name: '국어 문장 구성방', href: 'kids/subjects/korean/korean.html', desc: '감정 스토리북과 논리 대화방' }] },
      { title: '🌱 슬기로운 하루', color: '#2ed573', rooms: [{ name: '하루 탐험관', href: 'kids/subjects/haru/haru.html', desc: '매일 30초 착한 습관 체크인!' }] },
      { title: '🔤 영어 던전', color: '#0284c7', rooms: [{ name: '영단어 기억방', href: 'kids/subjects/english/english.html', desc: '반짝이는 마법 단어장' }] },
      { title: '🦖 탐구 사전관', color: '#8b5cf6', rooms: [{ name: '종합 용어사전방', href: 'kids/common_space/voca.html', desc: '초등 새싹 개념 백과사전' }] }
    ],
    futureWorlds: [],
    hideoutWorlds: []
  }
};

Object.values(USER_CONFIGS).forEach(cfg => {
  cfg.worlds = [...(cfg.studyWorlds || []), ...(cfg.futureWorlds || []), ...(cfg.hideoutWorlds || [])];
});
window.USER_CONFIGS = USER_CONFIGS;
