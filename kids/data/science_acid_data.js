/**
 * 6-1 과학 1단원 「산과 염기」 가상 실험실 자료 (window.SCIENCE_ACID_DATA)
 * - 범위: 2022 개정 [6과09-01]·[6과09-02]. 중성·pH·중화는 초등에서 다루지 않으므로 화면 글에 쓰지 않는다.
 * - 색과 변화는 학교 실험에서 보이는 대표 모습이다. 실제 색은 진하기에 따라 조금씩 다르다(화면에도 안내).
 * - 교과서가 나오면 용액·준비물을 책에 맞춘다. 명세: docs/science_spec.md §3 「6-1 1단원」
 */
window.SCIENCE_ACID_DATA = {
  solutions: [
    { id: 'vinegar', name: '식초', look: '연한 노란색, 투명', kind: 'acid', liquid: '#f3e6a2', cabbage: '#e0527a' },
    { id: 'lemon', name: '레몬즙', look: '연한 노란색, 불투명', kind: 'acid', liquid: '#f0e27a', cabbage: '#dd4a6e' },
    { id: 'cider', name: '사이다', look: '색깔 없음, 투명', kind: 'acid', liquid: '#dcecf2', cabbage: '#c95f9c' },
    { id: 'hcl', name: '묽은 염산', look: '색깔 없음, 투명', kind: 'acid', liquid: '#dcecf2', cabbage: '#d92038' },
    { id: 'glass', name: '유리 세정제', look: '연한 푸른색, 투명', kind: 'base', liquid: '#8fcdf0', cabbage: '#2c8fa6' },
    { id: 'soap', name: '빨랫비누 물', look: '하얀색, 불투명', kind: 'base', liquid: '#eef0ee', cabbage: '#3a78b8' },
    { id: 'lime', name: '석회수', look: '색깔 없음, 투명', kind: 'base', liquid: '#dcecf2', cabbage: '#3fa36b' },
    { id: 'naoh', name: '묽은 수산화 나트륨 용액', look: '색깔 없음, 투명', kind: 'base', liquid: '#dcecf2', cabbage: '#d9c51e' }
  ],
  // color가 null이면 색이 그대로다. cabbage는 용액마다 달라 solutions의 cabbage 색을 쓴다
  indicators: [
    { id: 'blueLitmus', name: '푸른색 리트머스 종이', type: 'paper', base: '#4f7fd6',
      acid: { color: '#e2607a', text: '붉은색으로 변했어요' }, basic: { color: null, text: '색깔이 그대로예요' } },
    { id: 'redLitmus', name: '붉은색 리트머스 종이', type: 'paper', base: '#e58a9c',
      acid: { color: null, text: '색깔이 그대로예요' }, basic: { color: '#4f7fd6', text: '푸른색으로 변했어요' } },
    { id: 'phenol', name: '페놀프탈레인 용액', type: 'drop', base: null,
      acid: { color: null, text: '색깔이 그대로예요' }, basic: { color: '#e6438f', text: '붉은색으로 변했어요' } },
    { id: 'cabbage', name: '붉은 양배추 지시약', type: 'drop', base: null,
      acid: { color: 'cabbage', text: '붉은색 계열로 변했어요' }, basic: { color: 'cabbage', text: '푸른색이나 노란색 계열로 변했어요' } }
  ],
  materials: [
    { id: 'shell', name: '달걀 껍데기', reactsWith: 'acid',
      now: '껍데기에서 기포가 생겨요', later: '껍데기가 녹아서 사라지고 얇은 막만 남았어요' },
    { id: 'marble', name: '대리석 조각', reactsWith: 'acid',
      now: '대리석에서 기포가 생겨요', later: '대리석이 녹아서 크기가 작아졌어요' },
    { id: 'eggWhite', name: '삶은 달걀흰자', reactsWith: 'base',
      now: '아직 눈에 띄는 변화가 없어요', later: '달걀흰자가 흐물흐물해지고 용액이 뿌옇게 흐려졌어요' },
    { id: 'tofu', name: '두부', reactsWith: 'base',
      now: '아직 눈에 띄는 변화가 없어요', later: '두부가 흐물흐물해지고 용액이 뿌옇게 흐려졌어요' }
  ],
  noChange: '변화가 없어요',
  // 붉은 양배추 지시약을 넣은 용액의 색. 0 = 묽은 염산 쪽, 6 = 묽은 수산화 나트륨 용액 쪽 (칸 수는 가상 값)
  mixSteps: [
    { name: '붉은색', color: '#d92038' }, { name: '분홍색', color: '#e0608f' }, { name: '보라색', color: '#8b4fa8' },
    { name: '푸른색', color: '#3f6fc0' }, { name: '청록색', color: '#2c9a96' }, { name: '연두색', color: '#8fb83a' },
    { name: '노란색', color: '#d9c51e' }
  ]
};
