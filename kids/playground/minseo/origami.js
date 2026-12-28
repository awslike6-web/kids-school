// 📐 단계별 종이접기 스튜디오 (origami.js): 하트는 영상, 나머지 작품은 직접 끌어 접는 종이(origami-fold.js)

(function () {
  'use strict';

  // -------------------------------------------------------------
  // 1. 종이접기 모델 정의 (비디오 타임스탬프 & 단계별 텍스트)
  // -------------------------------------------------------------
  /** 끌어 접는 작품: 접는 그림은 origami-fold.js, 순서 자료는 origami-folds.js */
  function foldModel(key) {
    const steps = (window.ORIGAMI_FOLDS?.[key] ?? []).map((st, i) => ({ step: i + 1, ...st }));
    return { hasVideo: false, hasFold: true, totalSteps: steps.length, steps };
  }

  const ORIGAMI_MODELS = {
    heart: {
      id: 'heart',
      name: '💖 마법의 반짝 사랑 하트',
      icon: '💖',
      claimText: '💖 마법 하트 접기 성공! (보상 받기)',
      tagline: '구글 플로우 3D 비디오로 배우는 반짝이는 입체 하트',
      videoSrc: '../assets/videos/heart_origami.mp4',
      hasVideo: true,
      totalSteps: 5,
      steps: [
        {
          step: 1,
          startTime: 0.0,
          endTime: 1.5,
          title: '1단계: 가운데 중심 십자선 만들기',
          desc: '색종이를 반으로 반듯하게 접었다가 펼쳐서 가운데 기준선을 만들어요.',
          tip: '💡 손톱으로 꾹꾹 눌러주면 다음 단계가 훨씬 쉬워져요!'
        },
        {
          step: 2,
          startTime: 1.5,
          endTime: 3.2,
          title: '2단계: 위쪽 모서리 삼각 접기',
          desc: '위쪽 모서리를 가운데 중심선에 맞춰 세모 모양으로 반듯하게 접어 내려요.',
          tip: '💡 꼭짓점이 중심선에 딱 닿도록 각도를 맞춰주세요.'
        },
        {
          step: 3,
          startTime: 3.2,
          endTime: 5.0,
          title: '3단계: 양쪽 날개 중심선으로 모으기',
          desc: '양쪽 날개를 가운데 선을 향해 안쪽으로 접어 하트의 기본 뼈대를 잡아요.',
          tip: '💡 양쪽 날개의 높이가 똑같은지 확인해 보세요!'
        },
        {
          step: 4,
          startTime: 5.0,
          endTime: 6.5,
          title: '4단계: 뾰족한 모서리 뒤로 넘겨 하트 완성!',
          desc: '위쪽과 양옆의 뾰족한 모서리를 뒤로 살짝 접어 넘겨 부드러운 하트를 만들어요.',
          tip: '💡 모서리를 살짝만 접어주면 귀여운 둥근 하트가 완성돼요!'
        },
        {
          step: 5,
          startTime: 6.5,
          endTime: 9.5,
          title: '5단계: ✨ 반짝이는 마법 하트 피날레!',
          desc: '완성된 하트가 반짝이는 별빛과 함께 공중으로 둥실 떠올라요!',
          tip: '💡 완성된 하트를 부모님이나 친구에게 선물해 보세요!'
        }
      ]
    },
    dog: {
      id: 'dog',
      name: '🐶 복슬복슬 강아지',
      icon: '🐶',
      claimText: '🐶 강아지 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접고 얼굴을 그려 주세요!',
      color: 'blue',
      poseText: ['얼굴 보기', '지우고 다시 그리기'],
      ...foldModel('dog')
    },
    fortune: {
      id: 'fortune',
      name: '🧭 동서남북 점치기',
      icon: '🧭',
      claimText: '🧭 동서남북 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접고 톡 누르면 입을 벌려요!',
      color: 'red',
      poseText: ['입체로 모으기', '몇 번 움직일까?'],
      ...foldModel('fortune')
    },
    hat: {
      id: 'hat',
      name: '🎩 용감한 종이 모자',
      icon: '🎩',
      claimText: '🎩 종이 모자 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접으면 모자를 써 봐요!',
      color: 'red',
      poseText: ['모자 쓰기', '다른 친구 씌우기'],
      ...foldModel('hat')
    },
    balloon: {
      id: 'balloon',
      name: '🎈 통통 종이 풍선',
      icon: '🎈',
      claimText: '🎈 풍선 접기 성공! (보상 받기)',
      tagline: '색종이 한 장을 접고 바람을 후 불면 네모난 풍선이 돼요!',
      color: 'red',
      poseText: ['후! 불기', '통통 튀기기'],
      ...foldModel('balloon')
    },
    star: {
      id: 'star',
      name: '🌟 빙글 표창',
      icon: '🌟',
      claimText: '🌟 표창 접기 성공! (보상 받기)',
      tagline: '색종이 두 장을 서로 거울 모양으로 접어 끼워요. 다 접으면 풍선을 맞혀요!',
      color: 'blue',
      poseText: ['풍선 띄우기', '표창 날리기'],
      ...foldModel('star')
    },
    top: {
      id: 'top',
      name: '🌀 뱅글 팽이',
      icon: '🌀',
      claimText: '🌀 팽이 접기 성공! (보상 받기)',
      tagline: '몸통과 손잡이를 한 장씩 접어 끼워요. 다 접으면 팽이가 돌아요!',
      color: 'green',
      poseText: ['손잡이 끼우기', '팽이 돌리기'],
      ...foldModel('top')
    },
    ttakji: {
      id: 'ttakji',
      name: '💥 힘센 딱지',
      icon: '💥',
      claimText: '💥 딱지 접기 성공! (보상 받기)',
      tagline: '색종이 두 장으로 접어요. 다 접으면 딱지치기를 할 수 있어요!',
      color: 'red',
      poseText: ['딱지치기 준비', '내리치기'],
      ...foldModel('ttakji')
    },
    hippo: {
      id: 'hippo',
      name: '🦛 수다쟁이 하마',
      icon: '🦛',
      claimText: '🦛 하마 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접고 톡 누르면 하마가 말해요!',
      color: 'purple',
      poseText: ['입 벌리기', '하마야, 말해 줘'],
      ...foldModel('hippo')
    },
    boat: {
      id: 'boat',
      name: '⛵ 둥실둥실 종이배',
      icon: '⛵',
      claimText: '⛵ 종이배 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접으면 물에 띄워요!',
      color: 'blue',
      poseText: ['물에 띄우기', '한 바퀴 돌기'],
      ...foldModel('boat')
    },
    frog: {
      id: 'frog',
      name: '🐸 폴짝 점핑 개구리',
      icon: '🐸',
      claimText: '🐸 개구리 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접고 톡 누르면 폴짝 뛰어요!',
      color: 'green',
      poseText: ['세워 보기', '폴짝 뛰기'],
      ...foldModel('frog')
    },
    airplane: {
      id: 'airplane',
      name: '🚀 슈퍼 제트 비행기',
      icon: '🚀',
      claimText: '🚀 비행기 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 색종이도 옆에 놓고 같이 접어요!',
      color: 'red',
      poseText: ['펼쳐 보기', '날려 보기'],
      ...foldModel('airplane')
    },
    crane: {
      id: 'crane',
      name: '🕊️ 전통 종이학',
      icon: '🕊️',
      claimText: '🕊️ 종이학 접기 성공! (보상 받기)',
      tagline: '노란 점을 잡아 끌면 종이가 접혀요. 다 접고 톡 누르면 날갯짓을 해요!',
      color: 'purple',
      poseText: ['날개 펴기', '날갯짓하기'],
      ...foldModel('crane')
    }
  };

  let currentModelKey = 'heart';
  let currentStepIdx = 0; // 0-based
  let currentPlaybackRate = 1.0;
  let targetStepEndTime = null;
  let hasAwardedForCurrentRun = false;

  let folder = null; // 접는 화면 (처음 고를 때 만든다)
  let pickedColor = ''; // 아이가 고른 색종이 색 (안 골랐으면 작품마다 정한 색)
  let foldView = { idx: 0, s: 0, busy: false, type: '', say: '', said: 0 };

  const videoElem = document.getElementById('origamiMainVideo');

  // -------------------------------------------------------------
  // 2. 모델 선택 및 뷰 초기화
  // -------------------------------------------------------------
  function loadModel(modelKey) {
    currentModelKey = modelKey;
    currentStepIdx = 0;
    targetStepEndTime = null;
    hasAwardedForCurrentRun = false;

    const model = ORIGAMI_MODELS[modelKey];
    document.getElementById('currentOrigamiTitle').textContent = model.name;
    document.getElementById('currentOrigamiTagline').textContent = model.tagline;

    // 비디오 지원 여부에 따른 UI 분기
    const videoSection = document.getElementById('videoPlayerSection');
    const foldSection = document.getElementById('foldSection');
    const stepTabsContainer = document.getElementById('stepButtonsContainer');

    videoElem.pause();
    updatePlayPauseBtn(false);
    window.stopFairyTTS?.();
    folder?.stop();
    foldSection.style.display = document.getElementById('foldExtra').style.display = model.hasFold ? 'flex' : 'none';
    foldSection.parentElement.classList.toggle('fold-mode', !!model.hasFold);
    document.getElementById('claimOrigamiRewardBtn').textContent = model.claimText || '';

    if (model.hasVideo) {
      videoSection.style.display = 'block';

      // 비디오 소스 설정
      videoElem.src = model.videoSrc;
      videoElem.load();
      videoElem.playbackRate = currentPlaybackRate;
    } else {
      videoSection.style.display = 'none';
    }

    // 단계별 버튼 렌더링
    renderStepButtons(model);
    updateStepText(0);

    if (model.hasFold) {
      folder ||= window.OrigamiFold.create(document.getElementById('foldCanvas'), onFoldChange);
      useColor(pickedColor || model.color);
      folder.load(model.steps.map(st => st.fold));
      speakStep();
    }
  }

  // -------------------------------------------------------------
  // 2-1. 끌어 접는 작품: 접힌 정도에 맞춰 단추·막대·보상 칸을 바꾸고, 단계 설명을 요정 목소리로 읽는다
  // -------------------------------------------------------------
  function onFoldChange(view) {
    if (view.say !== foldView.say || view.said > foldView.said) { // 마지막 놀이가 하는 말(동서남북의 할 일)은 설명 자리에 보이고 읽어 준다
      document.getElementById('stepDescText').textContent = view.say || ORIGAMI_MODELS[currentModelKey].steps[view.idx].desc;
      if (view.say) window.speakFairyTTS?.(view.say, null, { skipPreset: true });
    }
    foldView = view;
    const done = view.s >= 1, pose = view.type === 'pose', last = view.idx === ORIGAMI_MODELS[currentModelKey].steps.length - 1;
    const btn = document.getElementById('foldPlayBtn');
    btn.textContent = pose ? ORIGAMI_MODELS[currentModelKey].poseText[done ? 1 : 0] : done ? '다시 보기' : view.type === 'flip' ? '뒤집어 보기' : view.type === 'stand' ? '세워 보기' : '접어 보기';
    btn.disabled = view.busy;
    document.getElementById('foldScrub').value = Math.round(view.s * 1000);
    document.getElementById('origamiCompleteArea').style.display = last && done ? 'block' : 'none';
    if (last && done && !hasAwardedForCurrentRun) {
      hasAwardedForCurrentRun = true;
      window.fairyPraise?.();
    }
  }

  function useColor(name) {
    document.querySelectorAll('.fold-color-btn').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.color === name)));
    folder.setColor(name);
  }

  function speakStep() {
    const st = ORIGAMI_MODELS[currentModelKey].steps[currentStepIdx];
    window.speakFairyTTS?.(`${st.title}. ${st.desc}`, null, { skipPreset: true });
  }

  // -------------------------------------------------------------
  // 3. 단계별 버튼 UI 렌더링
  // -------------------------------------------------------------
  function renderStepButtons(model) {
    const container = document.getElementById('stepButtonsContainer');
    container.innerHTML = '';

    model.steps.forEach((st, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `step-pill-btn ${idx === 0 ? 'active' : ''}`;
      btn.dataset.stepIdx = idx;
      btn.innerHTML = `<span>${idx === model.steps.length - 1 ? model.icon || '⭐' : '👉'}</span> <b>${st.step}단계</b>`;
      
      btn.addEventListener('click', () => {
        jumpToStep(idx);
      });

      container.appendChild(btn);
    });
  }

  // -------------------------------------------------------------
  // 4. 비디오 스텝 점프 및 타임스탬프 동기화
  // -------------------------------------------------------------
  function jumpToStep(idx) {
    const model = ORIGAMI_MODELS[currentModelKey];
    if (idx < 0 || idx >= model.steps.length) return;

    currentStepIdx = idx;
    updateStepActiveBtn(idx);
    updateStepText(idx);

    if (model.hasVideo && videoElem) {
      const step = model.steps[idx];
      videoElem.currentTime = step.startTime;
      targetStepEndTime = step.endTime;
      videoElem.play();
      updatePlayPauseBtn(true);

      if (window.StarrDropEngine && window.StarrDropEngine.AudioEngine) {
        window.StarrDropEngine.AudioEngine.playTap(1.1 + idx * 0.15);
      }
    } else if (model.hasFold) {
      folder.go(idx);
      speakStep();
    }
  }

  function updateStepActiveBtn(idx) {
    document.querySelectorAll('.step-pill-btn').forEach(btn => {
      const isActive = parseInt(btn.dataset.stepIdx, 10) === idx;
      btn.classList.toggle('active', isActive);
      // 폰에서는 단추 줄이 화면보다 길다: 화면은 그대로 두고 줄만 옆으로 옮겨 지금 단계를 보여 준다
      if (isActive) btn.parentElement.scrollLeft += btn.getBoundingClientRect().left - btn.parentElement.getBoundingClientRect().left - 60;
    });
  }

  function updateStepText(idx) {
    const model = ORIGAMI_MODELS[currentModelKey];
    const st = model.steps[idx];

    document.getElementById('stepTitleBadge').textContent = st.title;
    document.getElementById('stepDescText').textContent = st.desc;
    document.getElementById('stepTipText').textContent = st.tip;
    document.getElementById('stepProgressIndicator').textContent = `${st.step} / ${model.totalSteps} 단계`;

    // 이전/다음 버튼 활성화 제어
    document.getElementById('prevStepBtn').disabled = (idx === 0);
    document.getElementById('nextStepBtn').disabled = (idx === model.totalSteps - 1);

    // 마지막 단계일 경우 완성 보상 영역 표시 (끌어 접는 작품은 onFoldChange가 다 접은 뒤에 연다)
    const completeArea = document.getElementById('origamiCompleteArea');
    if (completeArea) {
      completeArea.style.display = (idx === model.totalSteps - 1 && !model.hasFold) ? 'block' : 'none';
    }
  }

  // -------------------------------------------------------------
  // 5. 비디오 타임스탬프 리스너 & 피날레 잭팟 연동
  // -------------------------------------------------------------
  if (videoElem) {
    videoElem.addEventListener('timeupdate', () => {
      const model = ORIGAMI_MODELS[currentModelKey];
      if (!model || !model.hasVideo) return;

      const curTime = videoElem.currentTime;

      // 1. 프로그레스 바 갱신
      if (videoElem.duration) {
        const pct = (curTime / videoElem.duration) * 100;
        document.getElementById('videoProgressBar').style.width = `${pct}%`;
      }

      // 2. 단계별 자동 일시정지 (Step-by-Step Stop & Boundary Clamp)
      if (targetStepEndTime !== null && curTime >= targetStepEndTime - 0.05) {
        videoElem.pause();
        videoElem.currentTime = Math.max(0, targetStepEndTime - 0.02); // 경계선 안쪽에 안전하게 고정
        targetStepEndTime = null;
        updatePlayPauseBtn(false);
        updateStepActiveBtn(currentStepIdx);
        updateStepText(currentStepIdx);
        return;
      }

      // 3. 자유 연속 재생 중에만 현재 시간에 맞춰 활성 스텝 업데이트
      if (targetStepEndTime === null && !videoElem.paused) {
        model.steps.forEach((st, idx) => {
          if (curTime >= st.startTime && curTime < st.endTime) {
            if (currentStepIdx !== idx) {
              currentStepIdx = idx;
              updateStepActiveBtn(idx);
              updateStepText(idx);
            }
          }
        });
      }

      // 4. 마법 피날레 (6.8초 이후 마법 하트 등장 시 효과음 & 보상 활성화)
      if (curTime >= 6.8 && !hasAwardedForCurrentRun) {
        hasAwardedForCurrentRun = true;
        if (window.StarrDropEngine && window.StarrDropEngine.AudioEngine) {
          window.StarrDropEngine.AudioEngine.playFanfare(4);
        }
      }
    });

    videoElem.addEventListener('ended', () => {
      updatePlayPauseBtn(false);
      targetStepEndTime = null;
    });
  }

  function updatePlayPauseBtn(isPlaying) {
    const btn = document.getElementById('playPauseVideoBtn');
    if (btn) {
      btn.innerHTML = isPlaying ? '<span>⏸️ 일시 정지</span>' : '<span>▶️ 재생하기</span>';
    }
  }

  // -------------------------------------------------------------
  // 6. 완성 보상: 작품마다 하루 한 번, 모두 합쳐 하루 세 작품까지 (민수 다이아몬드·민서 하리보 젤리 2개 + 미술 경험치 2)
  //    지급은 미술방과 같은 ArtReward.createGiver가 하고, 여기서는 하루 장부만 맡는다.
  //    장부 origami_reward_{아이} = { day, ids: { 작품: 시작한 시각(넣는 중) | 'done' } } — 이 기기의 오늘 것만 본다.
  // -------------------------------------------------------------
  const REWARD_AMOUNT = 2;
  const DAILY_MODELS = 3; // 하루에 보상을 주는 작품 수 (2개씩이므로 하루 최대 6개)
  const kstDay = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date()); // YYYY-MM-DD

  function readRewardBook(key, day) {
    try {
      const book = JSON.parse(localStorage.getItem(key));
      return book && book.day === day && book.ids ? book.ids : {};
    } catch { return {}; }
  }
  function saveRewardBook(key, day, ids) {
    try { localStorage.setItem(key, JSON.stringify({ day, ids })); return true; } catch { return false; }
  }

  /** 보상을 넣고 { given: 받았는지, text: 아이에게 보일 글 }을 돌려준다. */
  async function giveOrigamiReward(modelKey) {
    const { ArtReward } = window;
    if (!ArtReward) return { given: false, text: '지금은 보상을 넣지 못했어요. 화면을 새로 고쳐 주세요.' };
    if (ArtReward.isParent(localStorage)) return { given: false, text: '부모님 계정이라 보상은 넣지 않았어요.' };
    const child = localStorage.getItem('currentUser') === 'son' ? 'minsu' : 'minseo';
    const key = `origami_reward_${child}`, day = kstDay(), ids = readRewardBook(key, day), state = ids[modelKey];
    // 넣는 중에 화면을 나가 끝을 못 본 것은 LEFT_MS가 지나면 다시 받을 수 있다
    if (state === 'done' || (state && Date.now() - state < ArtReward.LEFT_MS)) {
      return { given: false, text: '이 작품의 보상은 오늘 이미 받았어요. 내일 또 받을 수 있어요!' };
    }
    // 끝을 못 본 다른 작품도 받은 것으로 센다(그 작품은 위 규칙대로 다시 받을 수 있다)
    if (Object.keys(ids).filter(id => id !== modelKey).length >= DAILY_MODELS) {
      return { given: false, text: `오늘 종이접기 보상 ${DAILY_MODELS}번을 모두 받았어요. 접기는 계속할 수 있고, 보상은 내일 또 받을 수 있어요!` };
    }
    // 기다리기 전에 장부부터 적는다. 장부를 못 적으면 거듭 받을 수 있으므로 지급하지 않는다
    if (!saveRewardBook(key, day, { ...ids, [modelKey]: Date.now() })) return { given: false, text: '지금은 보상을 넣지 못했어요.' };

    const give = ArtReward.createGiver({ child, storage: localStorage, grant: (...args) => window.MinminRewardGrant.grant(...args) });
    const result = await give(`origami-${child}-${day}-${modelKey}`, REWARD_AMOUNT);
    const latest = readRewardBook(key, day);
    if (result === 'failed') delete latest[modelKey]; else latest[modelKey] = 'done';
    if (kstDay() === day) saveRewardBook(key, day, latest); // 자정을 넘겨 끝난 지급이 새날 장부를 건드리지 않게
    if (result === 'failed') return { given: false, text: '지금은 보상을 넣지 못했어요. 조금 뒤에 다시 눌러 주세요.' };
    const prize = `${ArtReward.CHILDREN[child].prize} ${REWARD_AMOUNT}개`;
    return { given: true, text: result === 'paid' ? `${prize}를 받았어요!` : `${prize}는 인터넷이 연결되면 들어가요.` };
  }

  async function completeAndClaimReward() {
    const btn = document.getElementById('claimOrigamiRewardBtn');
    if (btn.disabled) return;
    btn.disabled = true;
    const modelName = ORIGAMI_MODELS[currentModelKey].name;
    try {
      const { given, text } = await giveOrigamiReward(currentModelKey);
      if (!given) { alert(text); return; }

      // 스타 드롭에서도 젤리가 나오므로 트로피·스타 드롭도 보상을 받은 때만 준다
      let bonus = '';
      if (window.StarrDropEngine) {
        window.StarrDropEngine.addTrophies(50);
        window.StarrDropEngine.addDrop(1);
        window.StarrDropEngine.AudioEngine?.playFanfare(4);
        bonus = '\n🏆 트로피 +50점 & 🎁 스타 드롭 1개도 받았어요!';
      }
      alert(`🎉 와아! [${modelName}] 접기를 끝까지 해냈어요!\n\n${text}${bonus}`);
      window.location.href = '../minsu/starr_drop.html';
    } finally {
      btn.disabled = false;
    }
  }

  // -------------------------------------------------------------
  // 7. 이벤트 바인딩
  // -------------------------------------------------------------
  document.addEventListener('DOMContentLoaded', () => {
    // 모델 선택 버튼
    document.querySelectorAll('.origami-model-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.origami-model-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        loadModel(e.currentTarget.dataset.model);
        // 폰에서는 작품 목록 아래에 접는 칸이 있어 그리로 내려 준다
        if (ORIGAMI_MODELS[currentModelKey].hasFold) document.getElementById('foldSection').scrollIntoView({ block: 'start', behavior: 'smooth' });
      });
    });

    // 비디오 전체 재생/일시정지 버튼
    document.getElementById('playPauseVideoBtn')?.addEventListener('click', () => {
      if (videoElem.paused) {
        targetStepEndTime = null;
        videoElem.play();
        updatePlayPauseBtn(true);
      } else {
        videoElem.pause();
        updatePlayPauseBtn(false);
      }
    });

    // 비디오 처음부터 다시보기
    document.getElementById('replayVideoBtn')?.addEventListener('click', () => {
      jumpToStep(0);
    });

    // 배속 조절 (0.75x, 1.0x, 1.25x)
    document.querySelectorAll('.speed-pill-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        document.querySelectorAll('.speed-pill-btn').forEach(b => b.classList.remove('active'));
        e.currentTarget.classList.add('active');
        currentPlaybackRate = parseFloat(e.currentTarget.dataset.speed);
        if (videoElem) videoElem.playbackRate = currentPlaybackRate;
      });
    });

    // 이전/다음 단계 버튼
    document.getElementById('prevStepBtn')?.addEventListener('click', () => {
      if (currentStepIdx > 0) jumpToStep(currentStepIdx - 1);
    });

    document.getElementById('nextStepBtn')?.addEventListener('click', () => {
      const model = ORIGAMI_MODELS[currentModelKey];
      if (currentStepIdx < model.steps.length - 1) jumpToStep(currentStepIdx + 1);
    });

    // 끌어 접는 작품의 단추
    document.getElementById('foldPlayBtn')?.addEventListener('click', () => {
      if (foldView.type === 'pose' && foldView.s >= 1) folder.act(); else folder.play();
    });
    document.getElementById('foldSpeakBtn')?.addEventListener('click', speakStep);
    document.getElementById('foldScrub')?.addEventListener('input', e => folder.scrub(e.target.value / 1000));
    document.getElementById('foldSlow')?.addEventListener('change', e => folder.setSlow(e.target.checked));
    document.querySelectorAll('.fold-color-btn').forEach(btn => btn.addEventListener('click', () => useColor(pickedColor = btn.dataset.color)));

    // 완성 보상 및 인쇄
    document.getElementById('claimOrigamiRewardBtn')?.addEventListener('click', completeAndClaimReward);
    document.getElementById('printPatternBtn')?.addEventListener('click', () => window.print());

    // 초기 하트 모델 로드
    loadModel('heart');
  });

})();
