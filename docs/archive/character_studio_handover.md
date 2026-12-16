# 🎨 [SSOT] 김s 캐릭터 & 몬스터 아틀리에 전담 인계 명세서 (character_studio_handover.md)

> **문서 목적**: 초5 민수(사이버 몬스터/로봇)와 초1 민서(러블리 클레이/인형)의 수호 파트너 캐릭터 제작, 신규 몬스터 추가, 손그림 누끼 작업, 화면 연동을 전담하는 대화방을 위한 **남매 통합 단일 원천(SSOT) 인계 가이드**.

---

## 1. 민수 vs 민서 캐릭터 2대 무대 및 스타일 표준

두 아이의 세계관과 감성이 확연히 다르므로, 각자의 고유 테마를 철저히 존중하여 디자인합니다:

| 구분 | 👦 첫째 민수 (초5 아케이드) | 👧 둘째 민서 (초1 아지트) |
| :--- | :--- | :--- |
| **디자인 세계관** | **사이버 몬스터, 네온 사이언스, 진화 로봇, 드래곤** | **몽글몽글 클레이, 러블리 파스텔, 아기 동물, 별빛 요정** |
| **메인 컬러 톤** | 네온 그린 (`#00ff9d`), 네온 시안, 다크 사이버 퍼플 | 베이비 핑크 (`#ff85a2`), 크림 화이트, 파스텔 민트 |
| **5분 퀘스트 랩 무대** | **네온 페디스탈 발판 링 (`#monsterImg`)**<br>• 바닥 네온 링 펄스 및 부유 모션 | **분홍 튜브 챔버 쿠션 (`#minseoPartnerImg`)**<br>• 튜브 위 둥실 부유 & 콕 터치 바운스 모션 |
| **실전 러너 무대** | `#cheerMonster` (사이버 크리처 치어리딩) | `#cheerMonster` (러블리 인형 승리 점프) |
| **역할 이름표** | 예: `⚡ 네온 바이트 (수호 파트너)` | 예: `💖 핑크 토끼 요정 (수호 파트너)` |

---

## 2. 공통 그래픽 규격 & 저장 경로

* **파일 포맷**: **투명 배경 PNG (Alpha Channel 필수)** (단색 배경 100% 제거)
* **해상도**: **512 x 512 ~ 1024 x 1024 px** (캐릭터 외곽선 기준 여백 최소화 정렬)
* **저장 디렉토리 표준**:
  * 👦 민수 전용: `kids-school-main/kids/assets/images/monsters/`
  * 👧 민서 전용: `kids-school-main/kids/assets/images/characters/`
  * 🎨 아카이브 보존: `kids-archive/assets/media/characters/`

---

## 3. 캐릭터 제작 및 시스템 등록 4단계 파이프라인

새 방에서 부모님이 사진이나 그림을 주시면 아래 순서로 일괄 자동 실행합니다:

### [1단계] 소스 수급
* 아이들이 스케치북에 직접 그린 손그림 사진
* 아이클레이/찰흙으로 직접 빚은 작품 사진
* AI(제미나이 잼스/달리 등)로 생성한 캐릭터 일러스트

### [2단계] 자동 투명 배경(누끼) 정제
* 파이썬 스크립트(`scripts/process_character_png.py`)로 배경 투명화 및 센터 정렬:
  ```python
  from PIL import Image
  # 알파 마스크 및 여백 자동 크롭
  ```

### [3단계] 에셋 파일 배치
* 👦 민수: `kids/assets/images/monsters/{식별자}.png` (예: `minsu_cyber_dragon.png`)
* 👧 민서: `kids/assets/images/characters/{식별자}.png` (예: `minseo_pink_rabbit.png`)

### [4단계] 화면 연결 (monster_lab.html & quest_runner.html)
1. **메인 랩 (`monster_lab.html`)**:
   * 민수 접속 시: `#monsterImg`의 `src` 및 `#partnerName` 업데이트
   * 민서 접속 시: `#minseoPartnerImg`의 `src` 및 하단 튜브 안내 배너 업데이트
2. **실전 러너 (`quest_runner.html`)**:
   * `#cheerMonster`의 각 학생별 이미지 소스 업데이트

---

## 4. 🚪 대화방 구성 옵션 및 새 방 개설 인계 프롬프트
### 갤러리 자작 캐릭터 → 파트너 (2026-10-29)

- 기존 캐릭터 제작·6포즈 에셋 규격은 유지합니다. 갤러리 파트너는 작품별 선택 메타 `character: {sprite, name}`를 사용하는 별도 연결입니다. `hasCutout`으로 캐릭터 여부를 추정하지 않습니다.
- 그림은 캐릭터 하나만 남긴 투명 PNG(완전 투명 픽셀 10% 이상), 이름은 앞뒤 공백을 뺀 1~12자입니다. 빌더는 EXIF 보정 → 알파 경계와 사방 4% 여백 → 비율 유지·긴 변 512px 이하로 정리합니다. 아카이브의 해당 작품/아이/학년 경로에 저장하며 포트폴리오 데이터에는 캐릭터 필드를 넣지 않습니다.
- 화면 계약은 `character: {spriteUrl, name}`입니다. 갤러리 장착은 `MonsterRoster.equipGalleryPartner`를 사용하며 민수는 로스터 항목 `gallery_partner`로 6포즈를 같은 그림에 연결합니다. 민서는 연구소·러너에서 별도 저장값을 읽습니다.
- `galleryPartner_son`/`galleryPartner_daughter`의 값은 `{artId,name,spriteUrl,equippedAt}`이고, 기존 `selectedMonster`는 민수 전용입니다. 저장 키·JSON을 화면에서 직접 다루지 않습니다. 장착은 현재 기기에서만 유지되며 노션/다른 기기에 동기화하지 않습니다.
- 갤러리 모달에서 장착 해제·60초 미니 런을 시작합니다. 실제 작품에 캐릭터 필드를 임의로 추가하지 않습니다. 상세 API·등록 절차는 [`gallery_character_runner_spec.md`](../gallery_character_runner_spec.md), [`gallery_archive_spec.md`](../gallery_archive_spec.md)를 따릅니다.


### [옵션 추천 가이드]
* **추천 A (통합 1개 방)**: **`🎨 김s 캐릭터 & 몬스터 아틀리에`**
  * 이유: 누끼 따기, 리사이징, 화면 연결 코드가 100% 동일하므로 한 방에서 "민수용", "민서용"만 지정해 작업하면 방 개수도 늘어나지 않고 가장 편리합니다.
* **추천 B (아이별 분리 2개 방)**: **`👦 민수 몬스터 연구소`** vs **`👧 민서 캐릭터 스튜디오`**
  * 이유: 민수의 사이버 네온 취향과 민서의 파스텔 클레이 취향을 아예 뇌(컨텍스트) 레벨에서 완벽히 분리하고 싶을 때 적합합니다.

### 📝 새 대화창 첫 프롬프트 템플릿

```markdown
🎨 [김s 캐릭터 & 몬스터 아틀리에] 전담 대화창을 시작합니다.
- 사전 필독 문서: kids-school-main/docs/archive/character_studio_handover.md
- 이번 작업 대상: [민수 / 민서]
- 캐릭터 소재/요청사항: [예: 민서가 그린 핑크 토끼 손그림 / 민수가 요청한 네온 사이버 드래곤 등]

위 인계 규격에 맞춰 1) 투명 배경(누끼) 정제, 2) 표준 에셋 폴더 저장, 3) monster_lab.html 및 quest_runner.html 화면 연결 및 깃 배포를 진행해줘.
```
