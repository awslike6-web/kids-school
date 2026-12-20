(function (root) {
  'use strict';

  const GUIDES = Object.freeze({
    chess: {
      title: '♟️ 가족 체스 놀이 방법',
      goal: '상대 왕(킹)이 도망가지 못하게 막으면 이겨요!',
      steps: [
        '내 말을 누르면 갈 수 있는 칸에 초록 점이 떠요.',
        '초록 점이나 빨간 링을 누르면 이동하고 상대 말을 잡아요.',
        '상대 킹이 잡힐 위기인데 피할 곳이 없으면 체크메이트 승리!'
      ],
      cardsTitle: '말들이 움직이는 길',
      cards: [
        { icon: '♚︎', name: '킹 (왕)', desc: '어느 쪽으로든 딱 1칸! 킹이 잡히면 지니까 꼭 지켜요.' },
        { icon: '♛︎', name: '퀸 (여왕)', desc: '가로·세로·대각선 어디든 쭉쭉! 가장 강한 말이에요.' },
        { icon: '♜︎', name: '룩 (성)', desc: '앞·뒤·옆 가로세로로 쭉쭉 달려요.' },
        { icon: '♝︎', name: '비숍', desc: '대각선(비스듬히)으로만 쭉쭉 달려요.' },
        { icon: '♞︎', name: '나이트 (말)', desc: 'L자 모양으로 껑충! 다른 말을 뛰어넘을 수 있어요.' },
        { icon: '♟︎', name: '폰 (병사)', desc: '앞으로 1칸(처음엔 2칸), 잡을 땐 앞 대각선! 끝까지 가면 퀸으로 변신!' },
        { icon: '🏰', name: '캐슬링', desc: '킹과 룩이 한 번도 안 움직였고 사이가 비었으면 킹을 2칸 옮겨 안전하게 숨어요.' },
        { icon: '⚡', name: '앙파상', desc: '상대 폰이 2칸 뛰어 내 옆에 서면, 바로 다음 차례에 스치듯 대각선으로 잡을 수 있어요.' }
      ],
      tips: [
        '도우미 모드를 켜면 말을 누를 때 한글 이름과 갈 수 있는 칸을 알려 줘요.',
        '킹이 공격받으면 "체크!"가 떠요. 먼저 킹을 안전한 곳으로 지켜요.'
      ],
      voiceText: '가족 체스 놀이 방법이에요. 상대 왕인 킹이 도망가지 못하게 막으면 이겨요. 첫째, 내 말을 누르면 갈 수 있는 칸에 초록 점이 떠요. 둘째, 초록 점이나 빨간 링을 누르면 이동하고 상대 말을 잡아요. 셋째, 상대 킹이 잡힐 위기인데 피할 곳이 없으면 체크메이트 승리! 도우미 모드를 켜면 말 이름과 갈 수 있는 칸을 쉽게 알려 줘요.'
    },
    janggi: {
      title: '🏯 가족 한국 장기 놀이 방법',
      goal: '상대 왕(궁)이 도망가지 못하게 막으면 이겨요!',
      steps: [
        '파랑(초)이 먼저 두고, 빨강(한)과 번갈아 내 말을 움직여요.',
        '말을 누르면 갈 수 있는 칸에 초록 점이 떠요.',
        '왕(궁)이 공격받을 때 피할 곳이 없으면 외통수 승리!'
      ],
      cardsTitle: '장기 말들이 움직이는 길',
      cards: [
        { icon: '楚·漢', name: '궁 (왕)', desc: '자기 궁(네모 9칸) 안에서 선을 따라 1칸씩 움직여요.' },
        { icon: '車', name: '차', desc: '가로·세로 어디든 쭉쭉! 궁 안의 X자 사선도 달려요. 가장 강해요!' },
        { icon: '包', name: '포', desc: '반드시 다른 말 1개를 뛰어넘어 이동하고 잡아요. 단, 포는 못 넘고 못 잡아요!' },
        { icon: '馬', name: '마', desc: '앞·옆 1칸 갔다가 비스듬히 1칸! 첫 칸에 말이 있으면 막혀요.' },
        { icon: '象', name: '상', desc: '1칸 가고 비스듬히 2칸! 길목 두 칸이 모두 비어 있어야 가요.' },
        { icon: '士', name: '사', desc: '왕을 지키는 경호원! 자기 궁 안에서 선을 따라 1칸씩 움직여요.' },
        { icon: '卒·兵', name: '졸·병', desc: '앞이나 옆으로 1칸! 뒤로는 못 가요. 상대 궁에선 앞 대각선도 OK!' },
        { icon: '👀', name: '빅장', desc: '두 왕이 마주 보면 "빅장!" 피하지 않으면 남은 말 점수로 승부를 가려요.' }
      ],
      tips: [
        '포는 꼭 다리(말 1개)가 있어야 움직여요!',
        '장군일 땐 "한 수 쉬기"를 못 하고 먼저 왕을 지켜야 해요.'
      ],
      voiceText: '가족 한국 장기 놀이 방법이에요. 상대 왕인 궁이 도망가지 못하게 막으면 이겨요. 파랑 초가 먼저 두고, 빨강 한과 번갈아 움직여요. 말을 누르면 갈 수 있는 칸에 초록 점이 떠요. 왕이 공격받을 때 피할 곳이 없으면 외통수 승리! 포는 꼭 다른 말 한 개를 뛰어넘어야 움직일 수 있어요.'
    },
    baduk: {
      title: '⚪ 가족 입문 바둑 놀이 방법',
      goal: '돌로 둘러싸서 내 땅(집)을 더 넓게 만들면 이겨요!',
      steps: [
        '선과 선이 만나는 교차점에 흑·백이 번갈아 돌을 놓아요.',
        '상대 돌의 숨길(위·아래·양옆)을 다 막으면 돌을 따낼 수 있어요!',
        '더 둘 곳이 없으면 둘 다 "한 수 쉬기"를 눌러 집을 세어 봐요.'
      ],
      cardsTitle: '그림으로 보는 바둑 핵심 4가지',
      cards: [
        { icon: '🎯', name: '따내기', desc: '상대 돌의 위·아래·양옆 숨길 4곳을 다 막으면 쏙 따내요!', diagram: '.b.bwb.x.' },
        { icon: '🏠', name: '내 집 만들기', desc: '내 돌로 빈 칸을 빙 둘러싸면 그 안이 모두 내 집이 돼요.', diagram: 'bbb.x.bbb' },
        { icon: '🚫', name: '스스로 잡히기 금지', desc: '놓자마자 내 숨길이 0개면 둘 수 없어요. (상대를 따내면 OK!)', diagram: '.w.wxw.w.' },
        { icon: '🏆', name: '점수 계산', desc: '내 돌 개수 + 내 집 개수! 나중에 두는 백은 보너스 5.5점을 받아요.' }
      ],
      tips: [
        '도우미 모드는 따낼 수 있는 칸과 위험한 내 돌을 빛으로 알려 줘요.',
        '죽은 돌은 끝까지 따내고 "한 수 쉬기"를 누르면 점수가 정확해요!'
      ],
      voiceText: '가족 입문 바둑 놀이 방법이에요. 돌로 둘러싸서 내 땅인 집을 더 넓게 만들면 이겨요. 선과 선이 만나는 교차점에 흑과 백이 번갈아 돌을 놓아요. 상대 돌의 위, 아래, 양옆 숨길을 모두 막으면 따낼 수 있어요. 더 둘 곳이 없으면 둘 다 한 수 쉬기를 눌러 집을 세어 봐요.'
    },
    yut: {
      title: '🎯 가족 윷놀이 놀이 방법',
      goal: '내 말들을 모두 윷판 한 바퀴 돌려 완주하면 이겨요!',
      steps: [
        '"🎲 윷 던지기"를 눌러 도·개·걸·윷·모가 나오면 말을 옮겨요.',
        '윷이나 모가 나오거나, 상대 말을 잡으면 한 번 더 던져요!',
        '모서리에 딱 멈추면 짧은 지름길로 슝~ 20번 칸을 지나면 완주!'
      ],
      cardsTitle: '윷 결과와 모험 이벤트 칸',
      cards: [
        { icon: '🐷', name: '도 (1칸)', desc: '배(평평한 면) 1개 → 앞으로 1칸!' },
        { icon: '🐶', name: '개 (2칸)', desc: '배 2개 → 앞으로 2칸!' },
        { icon: '🐑', name: '걸 (3칸)', desc: '배 3개 → 앞으로 3칸!' },
        { icon: '🐄', name: '윷 (4칸)', desc: '배 4개 → 앞으로 4칸 + 한 번 더 던지기!' },
        { icon: '🐴', name: '모 (5칸)', desc: '등 4개(배 0개) → 앞으로 5칸 + 한 번 더 던지기!' },
        { icon: '↩️', name: '빽도 (-1칸)', desc: '표시된 윷 1개만 배 → 왔던 길로 1칸 뒤로!' },
        { icon: '🤝', name: '업기·잡기', desc: '내 말과 만나면 함께 업고 가고, 상대 말을 잡으면 대기실로 보내고 한 번 더!' },
        { icon: '🚀', name: '커스텀 이벤트', desc: '🚀 +2칸 부스트 · 🌪️ -2칸 뒤로 · 🎁 한 번 더 · 🌀 짝꿍 칸으로 순간이동!' }
      ],
      tips: [
        '"✏️ 우리 가족 맵"에서 원하는 칸을 눌러 우리만의 이벤트 윷판을 만들 수 있어요!'
      ],
      voiceText: '가족 윷놀이 놀이 방법이에요. 내 말들을 모두 윷판 한 바퀴 돌려 완주하면 이겨요. 윷 던지기를 눌러 도, 개, 걸, 윷, 모가 나오면 말을 옮겨요. 윷이나 모가 나오거나 상대 말을 잡으면 한 번 더 던져요. 모서리에 딱 멈추면 짧은 지름길로 갈 수 있고, 20번 칸을 지나면 완주해요!'
    },
    omok: {
      title: '⚫ 가족 오목 놀이 방법',
      goal: '내 돌 5개를 한 줄로 먼저 이으면 이겨요!',
      steps: [
        '흑이 먼저 두고, 번갈아 빈 교차점에 돌을 하나씩 놓아요.',
        '가로·세로·대각선 어느 쪽이든 5개가 이어지면 바로 승리!',
        '실수하지 않게 한 번 눌러 미리 보고, 다시 눌러서 둬요.'
      ],
      cardsTitle: '오목 이기는 요령',
      cards: [
        { icon: '✨', name: '5개 잇기', desc: '가로, 세로, 비스듬한 대각선 모두 5개 이상이면 이겨요!', diagram: 'b...b...b' },
        { icon: '🛡️', name: '3개·4개 막기', desc: '상대 돌이 3~4개 이어지려 하면 얼른 앞을 막아요!', diagram: '.b.bbb.x.' },
        { icon: '↩️', name: '무르기 2번', desc: '방금 둔 내 돌이 아쉽다면 상대가 두기 전에 2번까지 무를 수 있어요.' }
      ],
      tips: [
        '도우미 모드는 바로 이기는 칸과 꼭 막아야 할 칸을 반짝이며 알려 줘요.'
      ],
      voiceText: '가족 오목 놀이 방법이에요. 내 돌 다섯 개를 한 줄로 먼저 이으면 이겨요. 흑이 먼저 두고 번갈아 빈 교차점에 돌을 하나씩 놓아요. 가로, 세로, 대각선 어느 쪽이든 다섯 개가 이어지면 바로 승리! 상대 돌이 세 개나 네 개 이어지려 하면 얼른 앞을 막아 보세요.'
    },
    yacht: {
      title: '🎲 가족 야추 놀이 방법',
      goal: '주사위 5개로 좋은 짝을 만들어 점수를 가장 많이 모아요!',
      steps: [
        '주사위를 굴리고, 마음에 드는 주사위를 눌러 고정해요(최대 3번 굴리기).',
        '점수판의 빈 칸 하나를 골라 점수를 적어요.',
        '12번 모두 적으면 끝! 점수가 가장 높은 사람이 우승!'
      ],
      cardsTitle: '알아두면 좋은 점수 족보',
      cards: [
        { icon: '🔢', name: '숫자 칸(1~6)', desc: '같은 눈 주사위만 다 더해요. 위쪽 합계가 63점 넘으면 보너스 +35점!' },
        { icon: '🏠', name: '풀하우스', desc: '같은 눈 3개 + 같은 눈 2개! (예: 3·3·3·5·5)' },
        { icon: '🪜', name: '스트레이트', desc: '숫자가 이어지게! 4개 이어지면 스몰(15점), 5개 이어지면 라지(30점)!' },
        { icon: '👑', name: '야추 (50점!)', desc: '주사위 5개가 전부 똑같은 눈! 최고의 대박 점수예요!' }
      ],
      tips: [
        '도우미 모드는 지금 주사위로 가장 점수가 높은 칸을 추천해 줘요.'
      ],
      voiceText: '가족 야추 놀이 방법이에요. 주사위 다섯 개로 좋은 짝을 만들어 점수를 가장 많이 모으면 이겨요. 주사위를 굴리고 마음에 드는 주사위를 눌러 고정해요. 한 차례에 최대 세 번 굴릴 수 있어요. 점수판의 빈 칸 하나를 골라 점수를 적고, 열두 번 모두 적으면 끝이에요!'
    },
    bingo: {
      title: '🧩 가족 빙고 놀이 방법',
      goal: '가로·세로·대각선 줄을 목표만큼 먼저 완성하면 빙고!',
      steps: [
        '아래 낱말 칩을 톡톡 눌러 내 빙고판을 먼저 채워요.',
        '차례대로 낱말을 하나씩 부르면 모두의 판에 도장이 쾅 찍혀요!',
        '한 줄이 완성될 때마다 빙고! 목표 줄 수를 먼저 채우면 우승!'
      ],
      cardsTitle: '빙고 꿀팁',
      cards: [
        { icon: '✏️', name: '자유 배치', desc: '판에 넣은 낱말을 다시 누르면 빼서 자리를 바꿀 수 있어요.' },
        { icon: '🎯', name: '가운데 칸 노리기', desc: '정가운데 칸은 가로·세로·대각선 4줄에 다 들어가서 아주 유리해요!' },
        { icon: '🎉', name: '함께 우승', desc: '같은 차례에 여러 명이 목표 줄을 채우면 다 함께 우승해요!' }
      ],
      tips: [
        '도장을 많이 모을 수 있게 이미 찍힌 줄과 이어지는 낱말을 불러 보세요.'
      ],
      voiceText: '가족 빙고 놀이 방법이에요. 가로, 세로, 대각선 줄을 목표만큼 먼저 완성하면 빙고! 아래 낱말 칩을 톡톡 눌러 내 빙고판을 먼저 채워요. 차례대로 낱말을 하나씩 부르면 모두의 판에 도장이 쾅 찍혀요. 정가운데 칸은 네 줄에 다 들어가서 아주 유리해요!'
    }
  });

  const state = {
    gameId: null,
    speaking: false,
    keyBound: false,
    lastTrigger: null
  };

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function clearNode(node) {
    while (node.firstChild) {
      node.removeChild(node.firstChild);
    }
  }

  function setSpeakButtonUI(isSpeaking) {
    const btn = document.getElementById('familyGuideSpeakBtn');
    if (!btn) return;
    btn.textContent = isSpeaking ? '⏹️ 멈추기' : '🔊 읽어 주기';
    btn.setAttribute('aria-pressed', isSpeaking ? 'true' : 'false');
    if (btn.classList && btn.classList.toggle) {
      btn.classList.toggle('is-speaking', Boolean(isSpeaking));
    }
  }

  function stopSpeaking() {
    state.speaking = false;
    setSpeakButtonUI(false);
    if (typeof root.stopFairyTTS === 'function') {
      try { root.stopFairyTTS(); } catch (_) { /* ignore */ }
    }
  }

  function toggleSpeak() {
    if (state.speaking) {
      stopSpeaking();
      return;
    }
    const guide = GUIDES[state.gameId];
    if (!guide || !guide.voiceText) return;
    if (typeof root.speakFairyTTS !== 'function') return;
    state.speaking = true;
    setSpeakButtonUI(true);
    try {
      root.speakFairyTTS(guide.voiceText, function () {
        state.speaking = false;
        setSpeakButtonUI(false);
      }, { skipPreset: true });
    } catch (_) {
      state.speaking = false;
      setSpeakButtonUI(false);
    }
  }

  function buildDiagram(pattern) {
    const grid = el('div', 'fg-diagram');
    grid.setAttribute('aria-hidden', 'true');
    const cells = String(pattern).slice(0, 9);
    for (let i = 0; i < cells.length; i += 1) {
      const ch = cells.charAt(i);
      let cls = 'fg-cell';
      if (ch === 'b') cls += ' fg-stone-b';
      else if (ch === 'w') cls += ' fg-stone-w';
      else if (ch === 'x') cls += ' fg-stone-x';
      const cell = el('span', cls);
      grid.appendChild(cell);
    }
    return grid;
  }

  function renderGuideContent(body, guide) {
    clearNode(body);

    const goalBox = el('div', 'fg-goal');
    goalBox.appendChild(el('span', 'fg-goal-badge', '목표'));
    goalBox.appendChild(el('p', 'fg-goal-text', guide.goal));
    body.appendChild(goalBox);

    const stepsList = el('ol', 'fg-steps');
    stepsList.setAttribute('aria-label', '놀이 순서');
    guide.steps.forEach(function (stepText, idx) {
      const item = el('li', 'fg-step-item');
      item.appendChild(el('span', 'fg-step-num', String(idx + 1)));
      item.appendChild(el('span', 'fg-step-text', stepText));
      stepsList.appendChild(item);
    });
    body.appendChild(stepsList);

    if (guide.cardsTitle) {
      body.appendChild(el('h3', 'fg-section-title', guide.cardsTitle));
    }

    const cardsWrap = el('div', 'fg-cards');
    guide.cards.forEach(function (card) {
      const cardEl = el('article', card.diagram ? 'fg-card fg-card-with-diagram' : 'fg-card');
      const head = el('div', 'fg-card-head');
      head.appendChild(el('span', 'fg-card-icon', card.icon));
      head.appendChild(el('strong', 'fg-card-name', card.name));
      cardEl.appendChild(head);
      if (card.diagram) {
        const inner = el('div', 'fg-card-diagram-row');
        inner.appendChild(buildDiagram(card.diagram));
        inner.appendChild(el('p', 'fg-card-desc', card.desc));
        cardEl.appendChild(inner);
      } else {
        cardEl.appendChild(el('p', 'fg-card-desc', card.desc));
      }
      cardsWrap.appendChild(cardEl);
    });
    body.appendChild(cardsWrap);

    if (guide.tips && guide.tips.length) {
      const tipsBox = el('div', 'fg-tips');
      tipsBox.appendChild(el('strong', 'fg-tips-title', '💡 알고 있으면 좋아요!'));
      const tipsList = el('ul', 'fg-tips-list');
      guide.tips.forEach(function (tip) {
        tipsList.appendChild(el('li', '', tip));
      });
      tipsBox.appendChild(tipsList);
      body.appendChild(tipsBox);
    }
  }

  function ensureOverlay() {
    let overlay = document.getElementById('familyGuideOverlay');
    if (overlay) return overlay;

    overlay = el('div', 'fg-overlay');
    overlay.id = 'familyGuideOverlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'familyGuideTitle');
    overlay.hidden = true;

    const sheet = el('div', 'fg-sheet');

    const header = el('div', 'fg-header');
    const title = el('h2', 'fg-title', '');
    title.id = 'familyGuideTitle';
    header.appendChild(title);

    const actions = el('div', 'fg-header-actions');
    const speakBtn = el('button', 'fg-speak-btn', '🔊 읽어 주기');
    speakBtn.id = 'familyGuideSpeakBtn';
    speakBtn.type = 'button';
    speakBtn.setAttribute('aria-pressed', 'false');
    speakBtn.addEventListener('click', toggleSpeak);
    actions.appendChild(speakBtn);

    const closeBtn = el('button', 'fg-close-btn', '✕ 닫기');
    closeBtn.id = 'familyGuideCloseBtn';
    closeBtn.type = 'button';
    closeBtn.setAttribute('aria-label', '놀이 방법 닫기');
    closeBtn.addEventListener('click', close);
    actions.appendChild(closeBtn);

    header.appendChild(actions);
    sheet.appendChild(header);

    const body = el('div', 'fg-body');
    body.id = 'familyGuideBody';
    sheet.appendChild(body);

    overlay.appendChild(sheet);
    overlay.addEventListener('click', function (event) {
      if (event && event.target === overlay) close();
    });

    if (document.body) document.body.appendChild(overlay);
    return overlay;
  }

  function onKeyDown(event) {
    if (!event || event.key !== 'Escape') return;
    const overlay = document.getElementById('familyGuideOverlay');
    if (overlay && !overlay.hidden) close();
  }

  function open(gameId) {
    const targetId = gameId || state.gameId;
    const guide = GUIDES[targetId];
    if (!guide) return false;
    state.gameId = targetId;

    const overlay = ensureOverlay();
    const title = document.getElementById('familyGuideTitle');
    const body = document.getElementById('familyGuideBody');
    if (title) title.textContent = guide.title;
    if (body) renderGuideContent(body, guide);

    overlay.hidden = false;
    setSpeakButtonUI(state.speaking);
    const closeBtn = document.getElementById('familyGuideCloseBtn');
    if (closeBtn && typeof closeBtn.focus === 'function') closeBtn.focus();
    return true;
  }

  function close() {
    stopSpeaking();
    const overlay = document.getElementById('familyGuideOverlay');
    if (overlay) overlay.hidden = true;
    if (state.lastTrigger && typeof state.lastTrigger.focus === 'function') {
      state.lastTrigger.focus();
    }
    return true;
  }

  function mount(gameId) {
    if (typeof document === 'undefined') return false;
    const guide = GUIDES[gameId];
    if (!guide) return false;
    state.gameId = gameId;

    ensureOverlay();

    if (!state.keyBound && typeof document.addEventListener === 'function') {
      document.addEventListener('keydown', onKeyDown);
      state.keyBound = true;
    }

    const header = document.querySelector('.page-header');
    if (header && !document.getElementById('familyGuideBtn')) {
      const btn = el('button', 'fg-trigger-btn', '📖 놀이 방법');
      btn.id = 'familyGuideBtn';
      btn.type = 'button';
      btn.setAttribute('aria-haspopup', 'dialog');
      btn.addEventListener('click', function () {
        state.lastTrigger = btn;
        open(gameId);
      });
      const soundBtn = document.getElementById('soundToggle');
      if (soundBtn && soundBtn.parentNode === header && typeof header.insertBefore === 'function') {
        header.insertBefore(btn, soundBtn);
      } else {
        header.appendChild(btn);
      }
    }

    const rulesBox = document.querySelector('#setupView details.rules');
    if (rulesBox && !document.getElementById('familyGuideRulesBtn')) {
      const rulesBtn = el('button', 'fg-rules-btn', '📖 쉬운 그림·소리 설명 열기');
      rulesBtn.id = 'familyGuideRulesBtn';
      rulesBtn.type = 'button';
      rulesBtn.addEventListener('click', function () {
        state.lastTrigger = rulesBtn;
        open(gameId);
      });
      rulesBox.appendChild(rulesBtn);
    }

    return true;
  }

  function detectGameId() {
    if (typeof document === 'undefined') return '';
    if (document.currentScript && typeof document.currentScript.getAttribute === 'function') {
      const id = document.currentScript.getAttribute('data-game');
      if (id && GUIDES[id]) return id;
    }
    if (typeof document.querySelector === 'function') {
      const script = document.querySelector('script[src*="family-guide.js"][data-game]');
      if (script && typeof script.getAttribute === 'function') {
        const id = script.getAttribute('data-game');
        if (id && GUIDES[id]) return id;
      }
    }
    return '';
  }

  const autoGameId = detectGameId();
  if (autoGameId && typeof document !== 'undefined') {
    if (document.readyState === 'loading' && typeof document.addEventListener === 'function') {
      document.addEventListener('DOMContentLoaded', function () { mount(autoGameId); });
    } else {
      mount(autoGameId);
    }
  }

  const api = Object.freeze({ GUIDES, mount, open, close });
  root.FamilyGuide = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
