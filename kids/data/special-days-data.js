// 🌟 kids/data/special-days-data.js
// 김s 가족 특별한 날 추억 & 체험 피드 마스터 데이터 (Single Source of Truth)
// ※ 갤러리 특별한 날 탭과 하루방이 함께 읽는다. 등록은 관제탑 scripts/sync_quick_upload.py --cat "특별한 날"
//   (빌더 kids-school-main/scripts/add_activity_photo.py)이 이 파일을 다시 쓴다. 배열 본문은 JSON 형식을 유지한다.
// ※ 12년 성장 아카이브(kids-archive CDN) 및 노션 DB(3dfa2711...)와 실시간 양방향 연동

const DEFAULT_SPECIAL_DAYS_DATA = [
  {
    "videoUrl": "",
    "id": "evt_minseo_kimchi_making_20261209",
    "author": "민서",
    "category": "생태/텃밭/체험",
    "categoryIcon": "🥬",
    "title": "🥬 고사리손으로 정성껏! 민서의 1학년 김장 체험 🌶️",
    "date": "2026-12-09",
    "desc": "12월 9일 수요일, 서울원신초등학교 1학년 1반 친구들과 함께 김치 만들기 체험을 했습니다! 앞치마와 비닐장갑을 야무지게 끼고 절인 배추 잎 사이사이에 맛있는 빨간 양념을 골고루 버무려, 직접 담은 김치통을 품에 안고 뿌듯하게 브이! 🥬🌶️✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261209_kimchi_making_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261209_kimchi_making_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261209_kimchi_making_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261209_kimchi_making_03.jpg"
    ],
    "likes": 0,
    "stickers": {
      "heart": 0,
      "thumb": 0,
      "star": 0,
      "trophy": 0
    },
    "comments": []
  },
  {
    "videoUrl": "https://photos.app.goo.gl/zvKaWo3oJojgHi8Q9",
    "id": "evt_together_school_festival_20261126",
    "author": "공동",
    "category": "학교행사/운동회",
    "categoryIcon": "🎭",
    "title": "🎭 2026 서울원신초 학예발표회! 민수·민서의 빛나는 6가지 무대 ✨",
    "date": "2026-11-26",
    "desc": "민수와 민서가 함께 빛낸 서울원신초등학교 학예발표회! 민서는 가야금·핸드벨·난타·무용 4가지 무대를 멋지게 해냈고, 민수는 우쿨렐레 합주와 빨간 망토 연극 무대로 관객들의 큰 박수를 받았어요. 6편의 무대 풀영상을 구글 포토 앨범에 시간순으로 담았습니다! 🎸🥁🎭✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_03.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_04.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_05.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261126_school_festival_06.jpg"
    ],
    "videoBtnText": "🎬 학예회 6편 풀영상 앨범 보기",
    "likes": 0,
    "stickers": {
      "heart": 0,
      "thumb": 0,
      "star": 0,
      "trophy": 0
    },
    "comments": []
  },
  {
    "videoUrl": "",
    "id": "evt_minseo_horse_riding_20261113",
    "author": "민서",
    "category": "생태/텃밭/체험",
    "categoryIcon": "🐴",
    "title": "🐴 승마 체험",
    "date": "2026-11-13",
    "desc": "1, 2학년이 함께 말을 타고 말에게 먹이를 주었어요. 늘봄 활동 시간에 만났던 말을 다시 만나 전보다 더 친해진 사이가 되었답니다.",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261113_horse_riding_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261113_horse_riding_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261113_horse_riding_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261113_horse_riding_03.jpg"
    ],
    "likes": 0,
    "stickers": {
      "heart": 0,
      "thumb": 0,
      "star": 0,
      "trophy": 0
    },
    "comments": []
  },
  {
    "videoUrl": "https://photos.app.goo.gl/r3cdi8cgtJ5earTMA",
    "id": "evt_minsu_everland_20261109",
    "author": "민수",
    "category": "소풍/현장학습",
    "categoryIcon": "🎡",
    "title": "🎡 민수와 아빠의 스릴 만점 에버랜드 대모험! 🦁🎆",
    "date": "2026-11-09",
    "desc": "어제 민수와 단둘이 가을 정취 가득한 에버랜드로 특별한 나들이를 다녀왔습니다! 스릴 넘치는 대형 놀이기구와 티익스프레스도 씩씩하게 즐기고, 사파리 월드에서 멋진 백호와 불곰도 가까이서 만났어요. 밤하늘을 화려하게 수놓은 퍼레이드와 환상적인 불꽃놀이까지, 아빠와 민수 둘만의 잊지 못할 행복한 추억을 사진과 하이라이트 영상으로 가득 담았습니다! 🎢🦁🎆✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_03.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_04.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_05.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minsu/activities/minsu_20261109_everland_06.jpg"
    ],
    "videos": [
      {
        "url": "https://photos.app.goo.gl/r3cdi8cgtJ5earTMA",
        "text": "🎡 에버랜드 나들이 하이라이트 영상"
      },
      {
        "url": "https://photos.app.goo.gl/HPBRwzbTDpTFZqpj8",
        "text": "🦁 사파리 월드 탐험 영상"
      },
      {
        "url": "https://photos.app.goo.gl/5LLXXotPaoRzNvYK8",
        "text": "🎆 퍼레이드 & 불꽃놀이 풀영상"
      }
    ],
    "videoBtnText": "🎡 에버랜드 나들이 하이라이트 영상",
    "likes": 0,
    "stickers": {
      "heart": 0,
      "thumb": 0,
      "star": 0,
      "trophy": 0
    },
    "comments": []
  },
  {
    "videoUrl": "https://photos.app.goo.gl/1vW5j1pYXL2mDkQ18",
    "id": "evt_minseo_lotteworld_20261105",
    "author": "민서",
    "category": "소풍/현장학습",
    "categoryIcon": "🏰",
    "title": "🏰 민서와 함께한 마법 같은 롯데월드 모험! 🎡🐰",
    "date": "2026-11-05",
    "desc": "민서와 함께 환상의 나라 롯데월드로 마법 같은 가을 나들이를 다녀왔습니다! 토끼 귀 머리띠를 예쁘게 쓰고 무지개 의자에 앉아 씩씩하게 차례를 기다린 우리 민서, 생각보다 무서운 놀이기구들도 씩씩하고 용감하게 잘 타서 아빠를 깜짝 놀라게 했어요! 화려하고 신비로운 10분 롯데월드 퍼레이드 쇼와 알록달록 놀이기구들의 즐거운 순간들을 사진과 영상으로 가득 담았습니다. 🎡🎢🎠🐰✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261105_lotteworld_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261105_lotteworld_01.jpg"
    ],
    "videoBtnText": "🏰 10분 퍼레이드 풀영상 감상하기",
    "videos": [
      {
        "url": "https://photos.app.goo.gl/1vW5j1pYXL2mDkQ18",
        "text": "🏰 10분 퍼레이드 풀영상 감상하기",
        "icon": "🏰"
      },
      {
        "url": "https://photos.app.goo.gl/GMkyJKJbTt3gmqrv7",
        "text": "🎢 롯데월드 놀이기구 동영상 모음",
        "icon": "🎢"
      },
      {
        "url": "https://photos.app.goo.gl/xvDRG22R3AdUtGjVA",
        "text": "📷 구글 포토 전체 사진 앨범 보기",
        "icon": "📷"
      }
    ],
    "likes": 0,
    "stickers": {
      "heart": 0,
      "thumb": 0,
      "star": 0,
      "trophy": 0
    },
    "comments": []
  },
  {
    "videoUrl": "https://photos.app.goo.gl/emqV1o6i1QpDddRx9",
    "id": "evt_together_gyeongdong_market_20261031",
    "author": "공동",
    "category": "소풍/현장학습",
    "categoryIcon": "☕",
    "title": "☕ 레트로 감성 가득한 경동시장 나들이 & 커피한약방 탐방!",
    "date": "2026-10-31",
    "desc": "가을 정취가 가득한 10월의 마지막 날, 온 가족이 함께 활기 넘치는 경동시장으로 특별한 나들이를 다녀왔습니다! 전통시장의 정겨운 풍경과 맛있는 먹거리들을 구경하고, 고풍스럽고 독특한 레트로 한옥 감성이 물씬 풍기는 명소 '커피한약방'에 들러 따뜻하고 향긋한 시간도 보냈어요. 구글 포토 동영상으로 담아둔 가족의 소중하고 행복한 시장 나들이 추억입니다! ☕🏮🍂✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261031_gyeongdong_market_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261031_gyeongdong_market_01.jpg"
    ],
    "videoBtnText": "🎬 경동시장 나들이 동영상 감상하기",
    "likes": 0,
    "stickers": {
      "heart": 0,
      "thumb": 0,
      "star": 0,
      "trophy": 0
    },
    "comments": []
  },
  {
    "id": "evt_minseo_pet_trainer_20261022",
    "author": "민서",
    "category": "학교행사/운동회",
    "categoryIcon": "🐕",
    "title": "🐕 진로체험: 반려동물 훈련사와의 따뜻한 만남!",
    "date": "2026-10-22",
    "desc": "진로주간을 맞아 1-2학년 친구들이 멋진 반려동물 훈련사 선생님과 함께하는 특별한 진로체험 시간을 가졌습니다! 민서도 훈련사 선생님의 지도에 따라 크고 온순한 강아지의 보드라운 털을 다정하게 쓰다듬어 주며 활짝 웃는 얼굴로 깊은 교감을 나누었어요. 동물과 소통하고 교감하며 존중하는 법, 그리고 반려동물 훈련사의 멋진 역할을 직접 배우며 마음이 한 뼘 더 자란 뜻깊은 하루였습니다! 🐶🐾✨ (담임 조현애 선생님 알림)",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261022_pet_trainer_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20261022_pet_trainer_01.jpg"
    ],
    "videoUrl": "",
    "likes": 12,
    "stickers": {
      "heart": 8,
      "thumb": 6,
      "star": 5,
      "trophy": 3
    },
    "comments": [
      {
        "author": "아빠",
        "text": "강아지를 무서워하지 않고 다정하게 쓰다듬는 민서 모습이 정말 사랑스럽다! 🐶❤️",
        "date": "2026-10-22"
      }
    ]
  },
  {
    "id": "evt_school_flea_market_20261021",
    "author": "민서",
    "category": "학교행사/운동회",
    "categoryIcon": "🎒",
    "title": "🎒 전교생이 함께한 2026 가을 나눔 장터!",
    "date": "2026-10-21",
    "desc": "전체 학년 친구들과 함께 즐거운 가을 나눔 장터를 열었습니다! 민서도 체육관에 돗자리를 펴고 귀여운 인형들과 물건들을 가지런히 진열하여 판매해 보았어요. 친구들과 함께 자신의 물건을 팔기 위해 열심히 노력하고, 현명한 소비를 위해 어떤 물건을 사야 할지 많이 고민하며 물건을 구입하는 알차고 뜻깊은 경제 배움의 날이었습니다! 🧸🧺🍂 (※ 민수 사진도 추후 추가 예정)",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_KakaoTalk_20261021_152143970_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_KakaoTalk_20261021_152143970_01.jpg"
    ],
    "videoUrl": "",
    "likes": 12,
    "stickers": {
      "heart": 8,
      "thumb": 6,
      "star": 5,
      "trophy": 3
    },
    "comments": [
      {
        "author": "아빠",
        "text": "스스로 돗자리 펴고 물건도 팔아보고 경제도 배우니 정말 대견하다 민서야! 👍",
        "date": "2026-10-21"
      }
    ]
  },
  {
    "id": "evt_family_20261018_opening",
    "author": "공동",
    "category": "가족/생일파티",
    "categoryIcon": "🚗",
    "title": "🚗 대구 외삼촌 '퍼펙트 자동차유리' 개업식 축하 모임!",
    "date": "2026-10-18",
    "desc": "온 가족이 함께 대구로 내려가 외삼촌(처남네)의 새로운 출발인 '퍼펙트 자동차유리' 개업을 진심으로 축하드렸어요! 가게 앞에서 다 함께 모여 예쁜 폴라로이드 사진도 찍고 따뜻한 응원의 마음을 전했습니다. 사업이 날마다 번창하고 늘 안전과 행복이 가득하길 온 가족이 힘차게 응원합니다! 🚗🎉✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261018_opening.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20261018_opening.jpg"
    ],
    "videoUrl": "",
    "likes": 15,
    "stickers": {
      "heart": 9,
      "thumb": 8,
      "star": 7,
      "trophy": 5
    },
    "comments": [
      {
        "author": "아빠",
        "text": "외삼촌 개업 진심으로 축하해요! 퍼펙트 자동차유리 대박나길 응원합니다! 👍",
        "date": "2026-10-18"
      }
    ]
  },
  {
    "id": "evt_chuseok_reunion_20260926",
    "author": "공동",
    "category": "가족/생일파티",
    "categoryIcon": "🌕",
    "title": "🌕 추석맞이 친척들과의 만남! (펜션 카페 & 대전 어린이 과학관)",
    "date": "2026-09-26",
    "desc": "추석을 맞이하여 온 가족과 친척들이 함께 모여 즐겁고 따뜻한 시간을 보냈습니다. 펜션 근처 예쁜 카페 테라스 흔들의자에서 시원한 가을바람을 맞으며 달콤한 휴식을 즐기고, 대전 어린이 과학관으로 이동해 신나는 음악에 맞춰 춤추는 로봇쇼도 보고 야외 놀이터에서 회전 놀이기구를 타며 온 가족이 행복한 웃음꽃을 피웠답니다! 🤖☕🎶",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260926_chuseok_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260926_chuseok_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260926_chuseok_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260926_chuseok_03.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260926_chuseok_04.jpg"
    ],
    "videoUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260926_robotshow.mp4",
    "videoBtnText": "🤖 과학관 로봇쇼 풀영상 감상하기",
    "likes": 12,
    "stickers": {
      "heart": 8,
      "thumb": 6,
      "star": 5,
      "trophy": 3
    },
    "comments": [
      {
        "author": "아빠",
        "text": "친척들과 다 함께 모여 맛있는 것도 먹고 과학관에서 신나게 뛰노니 정말 보람찬 추석 연휴였어! 👍",
        "date": "2026-09-26"
      }
    ]
  },
  {
    "id": "evt_baseball_droneshow_20260912",
    "author": "공동",
    "category": "가족/생일파티",
    "categoryIcon": "⚾",
    "title": "⚾ 밤하늘을 수놓은 영웅 야구 드론쇼",
    "date": "2026-09-12",
    "desc": "온 가족이 함께 밤하늘에서 반짝반짝 빛나는 환상적인 야구 드론쇼를 보았어요! 멋진 야구 모자와 펄럭이는 망토를 두른 히어로 캐릭터가 밤하늘을 가득 채울 때 온 가족이 감탄했답니다. 15분 동안 눈을 뗄 수 없었던 감동의 드론쇼였어요! ✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260912_droneshow_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260912_droneshow_01.jpg"
    ],
    "videoUrl": "https://photos.app.goo.gl/fgvwr6ChSVsTjfna7",
    "videoBtnText": "15분 드론쇼 풀영상 감상하기",
    "likes": 12,
    "stickers": {
      "heart": 8,
      "thumb": 5,
      "star": 6,
      "trophy": 3
    },
    "comments": [
      {
        "author": "아빠",
        "text": "드론쇼 불빛이 아직도 생생하네! 정말 멋진 가을밤이었어 👍",
        "date": "2026-09-12"
      }
    ]
  },
  {
    "id": "evt_cheerleader_dance_20260912",
    "author": "공동",
    "category": "소중한 하루",
    "categoryIcon": "💃",
    "title": "💃 치어리더 음악에 맞춘 신나는 댄스 파티!",
    "date": "2026-09-12",
    "desc": "드론쇼가 시작하기 전, 신나는 야구 치어리더 음악에 맞춰 아이들이 온몸으로 리듬을 타며 춤을 추었어요! 엉덩이를 씰룩이며 신나게 노는 귀여운 모습에 엄마 아빠 모두 빵 터져서 웃음꽃이 활짝 피었답니다! 🎶🍬",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/together/activities/together_20260912_droneshow_01.jpg",
    "videoUrl": "https://photos.app.goo.gl/UWsCZfbhVteVu5LM7",
    "videoBtnText": "아이들 치어리더 댄스 영상 보기",
    "likes": 9,
    "stickers": {
      "heart": 7,
      "thumb": 6,
      "star": 4,
      "trophy": 2
    },
    "comments": []
  },
  {
    "id": "evt_minseo_peanut_20260910",
    "author": "민서",
    "category": "생태/텃밭/체험",
    "categoryIcon": "🌱",
    "title": "🥜 5학년 선배들이 선물한 가을 텃밭 땅콩 수확",
    "date": "2026-09-10",
    "desc": "우리 학교 5학년 선배들이 정성껏 재배한 땅콩을 수확하는 선물을 1학년이 받았어요! 땅콩 줄기를 쑥 뽑아보고 땅콩 단을 번쩍 안고 사진도 찍었답니다. 흙에서 딴 땅콩을 깨끗이 씻어 말리는 중인데, 잘 마르면 고소하게 맛볼 것이랍니다!",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260910_peanut_01_single.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260910_peanut_01_single.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260910_peanut_02_friends.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260910_peanut_03_harvest.jpg"
    ],
    "videoUrl": "",
    "likes": 8,
    "stickers": {
      "heart": 5,
      "thumb": 4,
      "star": 3,
      "trophy": 1
    },
    "comments": []
  },
  {
    "id": "evt_minseo_birthday_20260915",
    "author": "민서",
    "category": "가족/생일파티",
    "categoryIcon": "🎂",
    "title": "🎂 사랑하는 민서의 8번째 생일 파티 (꽃다발과 슬라임 선물!)",
    "date": "2026-09-15",
    "desc": "민서의 8번째 생일을 축하하며 온 가족이 모여 행복한 생일 축하 파티를 열었어요! 환하게 반짝반짝 빛나는 은은한 LED 꽃다발과 알록달록 신나는 박사퍼티 슬라임 선물을 받고 민서 얼굴에 행복한 웃음꽃이 활짝 피었답니다. 가족들의 따뜻한 축하와 사랑이 가득 넘쳤던 세상에서 가장 행복하고 특별한 하루였어요! 💐🎂✨",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260915_birthday_01_flower.png",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260915_birthday_01_flower.png",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260915_birthday_02_slime.jpg"
    ],
    "videoUrl": "https://photos.app.goo.gl/YLZokUWW4x2uwkNZ9",
    "videoBtnText": "🎂 가족 생일 축하 파티 영상 보기",
    "likes": 15,
    "stickers": {
      "heart": 10,
      "thumb": 8,
      "star": 9,
      "trophy": 5
    },
    "comments": [
      {
        "author": "엄마",
        "text": "우리 민서 8번째 생일 정말 축하해 사랑해 💖",
        "date": "2026-09-15"
      }
    ],
    "videos": [
      {
        "url": "https://photos.app.goo.gl/YLZokUWW4x2uwkNZ9",
        "text": "🎂 가족들의 생일 축하 노래 & 촛불 끄기 영상",
        "icon": "🎂"
      },
      {
        "url": "https://photos.app.goo.gl/f47BfrTRV5jDTzue6",
        "text": "🎶 수노 AI 생일 축하송 & 민서 추억 뮤직비디오",
        "icon": "🎵"
      }
    ]
  },
  {
    "id": "evt_minseo_horse_20260922",
    "author": "민서",
    "category": "생태/텃밭/체험",
    "categoryIcon": "🐴",
    "title": "🐴 조랑조랑 말들과 친숙해져요",
    "date": "2026-09-22",
    "desc": "학교 수업이 끝나고 늘봄 시간에 조랑조랑 말들과 친숙한 시간을 보냈습니다. 말의 눈을 바라보고, 말의 등을 만져보며 말과 친해지는 시간을 가졌습니다.",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_horse_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_horse_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_horse_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_horse_03.jpg"
    ],
    "videoUrl": "",
    "likes": 10,
    "stickers": {
      "heart": 6,
      "thumb": 5,
      "star": 4,
      "trophy": 2
    },
    "comments": []
  },
  {
    "id": "evt_minseo_soap_20260922",
    "author": "민서",
    "category": "학교행사/운동회",
    "categoryIcon": "🌕",
    "title": "🌕 추석맞이 클레이 비누와 복주머니 만들기",
    "date": "2026-09-22",
    "desc": "추석을 맞이하여 클레이 비누를 만들었습니다. 여러 모양으로 만든 비누와 복이 담기는 복주머니를 만들었습니다. 비누는 가정에서 사용할 수 있습니다. 이렇게 만들기를 하다보니 마음은 벌써 추석으로 가 있습니다.",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_soap_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_soap_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260922_soap_02.jpg"
    ],
    "videoUrl": "",
    "likes": 8,
    "stickers": {
      "heart": 5,
      "thumb": 4,
      "star": 3,
      "trophy": 1
    },
    "comments": []
  },
  {
    "id": "evt_minseo_farm_20260904",
    "author": "민서",
    "category": "생태/텃밭/체험",
    "categoryIcon": "🌱",
    "title": "🌱 배추와 무 모종 심기",
    "date": "2026-09-04",
    "desc": "토마토와 고추 및 당근을 심었던 상자 텃밭에 배추와 무 모종을 심었습니다. 손바닥보다 작은 모종이 아직은 여려서 조심조심 심었습니다. \"무럭무럭 자라라\" \"잘 자라주기를 바래\" 이렇게 다정하게 인사하며 배추와 무의 모종을 심었습니다.",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_sprout_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_sprout_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_sprout_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_sprout_03.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_sprout_04.jpg"
    ],
    "videoUrl": "",
    "likes": 11,
    "stickers": {
      "heart": 7,
      "thumb": 6,
      "star": 5,
      "trophy": 3
    },
    "comments": []
  },
  {
    "id": "evt_minseo_semester2_20260904",
    "author": "민서",
    "category": "학교행사/운동회",
    "categoryIcon": "🎒",
    "title": "🎒 2학기 시작! 친구들과 신나는 놀이터",
    "date": "2026-09-04",
    "desc": "2학기를 시작하며 놀이터에서 함께 사진을 찍었습니다. 우리 아이들이 방학 동안 자란 모습이 사진에도 보이네요.",
    "imageUrl": "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_playground_01.jpg",
    "galleryImages": [
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_playground_01.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_playground_02.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_playground_03.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_playground_04.jpg",
      "https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/minseo/activities/minseo_20260904_playground_05.jpg"
    ],
    "videoUrl": "",
    "likes": 9,
    "stickers": {
      "heart": 6,
      "thumb": 5,
      "star": 4,
      "trophy": 2
    },
    "comments": []
  }
];

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { DEFAULT_SPECIAL_DAYS_DATA };
}
