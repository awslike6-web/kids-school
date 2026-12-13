// 🖼️ 기본 밑그림 목록 (명세: docs/art_studio_spec.md §7)
// 도안을 바꾸거나 늘리려면 outlines/에 그림 파일(SVG·PNG)을 넣고 여기에 한 줄을 더한다. id는 한번 정하면 바꾸지 않는다(숨김 기록의 열쇠).
// 공개 저장소이므로 저작권이 있는 캐릭터 도안은 넣지 않는다. 그런 도안은 화면의 「도안 그림 넣기」로 그 기기에만 저장한다.
window.ART_OUTLINES = Object.freeze([
  { id: 'cat', title: '아기 고양이', file: 'outlines/cat.svg' },
  { id: 'dino', title: '아기 공룡', file: 'outlines/dino.svg' },
  { id: 'unicorn', title: '마법 유니콘', file: 'outlines/unicorn.svg' },
  { id: 'cactus', title: '꼬마 선인장', file: 'outlines/cactus.svg' }
]);
