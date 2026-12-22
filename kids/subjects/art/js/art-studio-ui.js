// 🎨 미술 스튜디오 화면 연결 — 전역 window.ArtStudio (명세: docs/art_studio_spec.md §9·§10)
// 도구 모음, 심플·프로 모드, 레이어 목록, 단축키를 부품에 잇는다. 그리는 계산은 여기에 두지 않는다.
(function (root) {
  'use strict';
  const doc = root.document, $ = id => doc.getElementById(id);
  const { ArtEngine, ArtBrush, ArtColor, ArtStore, ArtOutline, ArtOutput, ArtCanvasView, ArtMission, ArtReward, ArtStamp, ArtSubmit } = root;

  // 아이별 자리. 민서에게 미술 과목이 생기면 minseo.home만 미술방으로 바꾼다.
  const ROOMS = {
    minsu: { name: '민수', mode: 'pro', home: 'art.html?user=minsu' },
    minseo: { name: '민서', mode: 'simple', home: '../haru/haru.html?user=minseo' }
  };
  // 도구마다 굵기를 따로 기억한다. 가운데 값이 처음 굵기다(펜 12 = 실측 기본값).
  const SIZES = { pen: [6, ArtBrush.DEFAULT_SIZE, 28], marker: [20, 36, 64], air: [40, 70, 110], eraser: [16, 36, 80] };
  const SIMPLE_TOOLS = ['pen', 'marker', 'fill', 'eraser'];
  const TAP_MOVE = 16; // 채우기·색집기는 이만큼 안 움직이고 뗐을 때만

  function childOf() {
    const asked = new URLSearchParams(root.location.search).get('user');
    let kept = '';
    try { kept = root.localStorage.getItem('currentUser') || root.localStorage.getItem('currentChild') || ''; } catch { /* 없으면 민수 */ }
    return /^(minseo|daughter)$/.test(asked || kept) ? 'minseo' : 'minsu';
  }
  const child = childOf(), room = ROOMS[child];
  { // 공부 시간 측정(study-activity.js)이 주소로 아이를 정하므로, 주소에 없으면 적어 둔다
    const url = new URL(root.location.href);
    if (url.searchParams.get('user') !== child) { url.searchParams.set('user', child); root.history.replaceState(null, '', url); }
  }
  const makeCanvas = (width, height) => Object.assign(doc.createElement('canvas'), { width, height });

  const MODE_KEY = `art_mode_${child}`;
  let mode = room.mode;
  try { if (/^(simple|pro)$/.test(root.localStorage.getItem(MODE_KEY))) mode = root.localStorage.getItem(MODE_KEY); } catch { /* 기본 모드 */ }
  let tool = 'pen', smoothing = ArtBrush.DEFAULT_SMOOTHING, symmetry = 'none', drawer = null;
  const sizes = Object.fromEntries(Object.entries(SIZES).map(([name, list]) => [name, list[1]]));
  let engine = null, view = null, autosave = null, mission = null, ready = false;
  let exitTo = room.home, fresh = false;
  let working = null; // 지금 긋는 색. 지우개면 null(미션이 그린 양으로 세지 않는다)

  // ---------- 알림과 확인 ----------
  let toastTimer = null;
  // 빈 글이면 닫는다. 오래 걸리는 일은 keep을 길게 주고 끝나면 닫는다
  function notify(text, keep = 2600) {
    const toast = $('artToast');
    if (!text) { clearTimeout(toastTimer); if (toast.matches(':popover-open')) toast.hidePopover(); return; }
    toast.textContent = text;
    // 열린 창보다 위에 보이게 다시 띄운다
    if (toast.matches(':popover-open')) toast.hidePopover();
    toast.showPopover();
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.hidePopover(), keep);
  }
  function confirm(text, yes, no = '아니요') {
    const dialog = $('artConfirm');
    $('artConfirmText').textContent = text;
    $('artConfirmYes').textContent = yes;
    $('artConfirmNo').textContent = no;
    return new Promise(resolve => {
      let answer = false;
      $('artConfirmYes').onclick = () => { answer = true; dialog.close(); };
      $('artConfirmNo').onclick = () => dialog.close();
      dialog.addEventListener('close', () => resolve(answer), { once: true });
      dialog.showModal();
    });
  }

  // ---------- 색 ----------
  const color = ArtColor.create({ child, onChange: hex => doc.documentElement.style.setProperty('--now', hex) });
  doc.documentElement.style.setProperty('--now', color.hex);

  // ---------- 도구 ----------
  const sizeTool = () => sizes[tool] === undefined ? 'pen' : tool;
  const press = (box, key, value) => box.querySelectorAll(`[data-${key}]`).forEach(node => node.setAttribute('aria-pressed', String(node.dataset[key] === String(value))));
  function renderTools() {
    press($('artTools'), 'tool', tool);
    const name = sizeTool(), size = sizes[name], sized = sizes[tool] !== undefined;
    $('artSizes').querySelectorAll('button').forEach((button, i) => {
      button.setAttribute('aria-pressed', String(sized && SIZES[name][i] === size));
      button.disabled = !sized;
    });
    $('artSizeRange').disabled = !sized;
    $('artSizeRange').value = String(size);
    $('artSizeText').textContent = sized ? String(size) : '–';
    $('artSmoothRange').value = String(smoothing);
    $('artSmoothText').textContent = String(smoothing);
    press($('artSymmetry'), 'symmetry', symmetry);
    $('artGuide').dataset.symmetry = symmetry;
    $('artView').dataset.tool = tool;
  }
  function setTool(next) {
    if (mode === 'simple' && !SIMPLE_TOOLS.includes(next)) return;
    tool = next; renderTools();
  }
  function setSize(value) {
    if (sizes[tool] === undefined) return;
    sizes[tool] = Math.min(ArtBrush.MAX_SIZE, Math.max(ArtBrush.MIN_SIZE, Math.round(value)));
    renderTools();
  }
  function setDrawer(next) {
    drawer = next;
    $('artPanel').dataset.open = drawer || '';
    press($('artDrawerTabs'), 'drawer', drawer || '');
  }
  function setMode(next) {
    mode = next;
    try { root.localStorage.setItem(MODE_KEY, mode); } catch { /* 이번만 적용 */ }
    doc.body.dataset.mode = mode;
    $('artMode').textContent = mode === 'simple' ? '🛠️ 프로 모드로 바꾸기' : '🌱 심플 모드로 바꾸기';
    if (mode === 'simple') {
      symmetry = 'none'; smoothing = ArtBrush.DEFAULT_SMOOTHING; setDrawer(null);
      if (!SIMPLE_TOOLS.includes(tool)) tool = 'pen';
      engine.selectTopVisible(); // 레이어 목록이 안 보이므로 보이는 맨 위 장에 그린다
    }
    renderTools();
    view.refit();
  }

  // 정전식 펜은 손과 똑같은 신호라, 손을 대고 그리려면 두 손가락 확대를 끈다. 심플은 처음부터 켜 둔다.
  const HAND_KEY = `art_hand_${child}`;
  let hand = room.mode === 'simple';
  try { if (/^(on|off)$/.test(root.localStorage.getItem(HAND_KEY))) hand = root.localStorage.getItem(HAND_KEY) === 'on'; } catch { /* 기본값 */ }
  function setHand(next) {
    hand = next;
    view.setHand(hand);
    $('artHand').textContent = hand ? '🖐️ 손 대고 그리기: 켜짐' : '🖐️ 손 대고 그리기: 꺼짐';
    $('artHand').setAttribute('aria-pressed', String(hand));
  }

  // ---------- 레이어 목록 ----------
  function button(text, label, onClick, disabled = false) {
    const node = doc.createElement('button');
    node.type = 'button'; node.className = 'art-btn'; node.textContent = text; node.disabled = disabled;
    node.setAttribute('aria-label', label);
    node.addEventListener('click', onClick);
    return node;
  }
  function renderLayers() {
    const layers = engine.layers;
    const rows = layers.map((layer, i) => {
      const row = doc.createElement('div'), name = doc.createElement('button');
      row.className = 'art-layer-row';
      row.classList.toggle('is-active', layer.id === engine.activeId);
      name.type = 'button'; name.className = 'art-layer-name'; name.textContent = layer.name;
      name.setAttribute('aria-pressed', String(layer.id === engine.activeId));
      name.addEventListener('click', () => engine.setActive(layer.id));
      row.append(
        button(layer.visible ? '👁️' : '🙈', `${layer.name} ${layer.visible ? '숨기기' : '보이기'}`, () => engine.setVisible(layer.id, !layer.visible)),
        name,
        button('▲', `${layer.name} 위로`, () => engine.moveLayer(layer.id, 1), i === layers.length - 1),
        button('▼', `${layer.name} 아래로`, () => engine.moveLayer(layer.id, -1), i === 0),
        button('🗑️', `${layer.name} 지우기`, () => {
          if (engine.removeLayer(layer.id)) notify('레이어를 지웠어요. ↩️로 되돌릴 수 있어요');
        }, layers.length === 1)
      );
      return row;
    });
    $('artLayerList').replaceChildren(...rows.reverse()); // 위에 있는 장을 위에 보여 준다
    $('artLayerAdd').disabled = layers.length >= ArtEngine.MAX_LAYERS;
    const active = layers.find(layer => layer.id === engine.activeId), percent = Math.round(active.opacity * 100);
    $('artOpacity').value = String(percent);
    $('artOpacityText').textContent = `${percent}%`;
  }
  function renderOutline() {
    $('artOutlineRow').hidden = !engine.outline;
    $('artOutlineEye').textContent = engine.outlineVisible ? '👁️' : '🙈';
    $('artOutlineEye').setAttribute('aria-label', engine.outlineVisible ? '밑그림 숨기기' : '밑그림 보이기');
  }
  function renderTurn() {
    $('artTurn').textContent = engine.orientation === 'portrait' ? '🔄 종이를 가로로 바꾸기' : '🔄 종이를 세로로 바꾸기';
  }
  function renderHistory() {
    $('artUndo').disabled = !engine.canUndo;
    $('artRedo').disabled = !engine.canRedo;
  }

  // ---------- 그리기 ----------
  const on = {
    start(point) {
      if (!ready) return false;
      if (mission) mission.tick();
      working = point.eraser || tool === 'eraser' ? null : color.hex;
      if (drawer) setDrawer(null); // 좁은 화면의 서랍이 종이를 가리지 않게
      if (tool === 'fill' || tool === 'pick') return true; // 손을 뗄 때 한다. 확대하려던 손가락에 칠해지지 않게
      const name = point.eraser ? 'eraser' : tool;
      const begun = engine.beginStroke({ tool: name, color: color.rgb, size: sizes[name], smoothing, symmetry }, point);
      if (!begun) notify('숨긴 레이어예요. 👁️를 눌러 보이게 해 주세요');
      else if (name !== 'eraser') color.use();
      return begun;
    },
    move(point) { if (mission) mission.tick(); engine.moveStroke(point); },
    end(point) {
      if (mission) mission.tick();
      if (engine.drawing) {
        if (point.rested) engine.cancelStroke(); else engine.endStroke(); // 얹었다 뗀 손의 점은 지운다(채우기는 오래 눌러도 된다)
        return;
      }
      if (point.moved > TAP_MOVE) return;
      if (tool === 'fill') {
        if (engine.fillAt(point.x, point.y, color.rgb)) color.use();
      } else if (tool === 'pick') {
        const picked = engine.pickColor(point.x, point.y);
        if (picked) { color.set(ArtColor.rgbToHex(picked)); setTool('pen'); }
      }
    },
    cancel() { engine.cancelStroke(); },
    zoom(value) {
      $('artZoomFit').textContent = `${Math.round(value * 100)}%`;
      $('artZoom').dataset.fitted = String(Math.abs(value - 1) < 0.01);
    }
  };

  engine = ArtEngine.create({
    stage: $('artStage'), makeCanvas,
    onChange(kind, how, step) {
      if (!engine) return; // 만드는 중
      if (kind === 'history') { renderHistory(); if (mission) mission.history(how, step && step.pixels ? working : null); }
      if (kind === 'layers') renderLayers();
      if (kind === 'outline') renderOutline();
      if (kind === 'size') { view.setPaper(engine.width, engine.height); renderTurn(); }
      if (kind === 'paper' && ready) autosave.schedule();
    }
  });
  view = ArtCanvasView.create({ viewport: $('artView'), paper: $('artPaper'), on });
  autosave = ArtStore.createAutosave({ engine, child, onStatus: ok => { $('artWarning').hidden = ok; } });

  // ---------- 버튼 ----------
  const act = (id, run) => $(id).addEventListener('click', run);
  async function attempt(work, text) {
    try { await work(); } catch (error) { console.warn('[미술 스튜디오]', error); notify(text); }
  }
  const undo = () => { view.settle(); engine.undo(); }, redo = () => { view.settle(); engine.redo(); };
  act('artUndo', undo);
  act('artRedo', redo);
  act('artZoomIn', () => view.zoomBy(1.4));
  act('artZoomOut', () => view.zoomBy(1 / 1.4));
  act('artZoomFit', () => view.refit());
  $('artZoom').addEventListener('pointerdown', event => event.stopPropagation()); // 단추 위에서는 그리지 않는다
  act('artPrint', () => attempt(() => ArtOutput.print(engine, $('artPrintHolder'), makeCanvas), '인쇄 창을 열지 못했어요. ☰ 메뉴에서 파일로 저장해 보세요'));
  act('artSave', () => {
    $('artMenuDialog').close();
    savePicture();
  });
  act('artMenu', () => $('artMenuDialog').showModal());
  act('artMode', () => { $('artMenuDialog').close(); setMode(mode === 'simple' ? 'pro' : 'simple'); });
  act('artHand', () => {
    setHand(!hand);
    try { root.localStorage.setItem(HAND_KEY, hand ? 'on' : 'off'); } catch { /* 이번만 적용 */ }
    $('artMenuDialog').close();
    notify(hand ? '손이 닿아도 확대되지 않아요' : '두 손가락으로 확대할 수 있어요');
  });
  act('artTurn', () => { $('artMenuDialog').close(); view.settle(); if (engine.turnPaper()) notify('종이 방향을 바꿨어요. ↩️로 되돌릴 수 있어요'); });
  act('artNew', () => { $('artMenuDialog').close(); $('artNewDialog').showModal(); });
  function newPaper(paper) {
    engine.newPaper({ paper });
    view.setPaper(engine.width, engine.height);
    renderOutline(); renderTurn();
    if (mission) mission.newPaper();
  }
  $('artNewDialog').querySelectorAll('[data-paper]').forEach(node => node.addEventListener('click', () => {
    newPaper(node.dataset.paper);
    $('artNewDialog').close();
  }));
  doc.querySelectorAll('[data-close]').forEach(node => node.addEventListener('click', () => node.closest('dialog').close()));
  $('artTools').addEventListener('click', event => { const node = event.target.closest('[data-tool]'); if (node) setTool(node.dataset.tool); });
  $('artSizes').addEventListener('click', event => { const node = event.target.closest('[data-size]'); if (node) setSize(SIZES[sizeTool()][Number(node.dataset.size)]); });
  $('artSymmetry').addEventListener('click', event => { const node = event.target.closest('[data-symmetry]'); if (node) { symmetry = node.dataset.symmetry; renderTools(); } });
  $('artDrawerTabs').addEventListener('click', event => { const node = event.target.closest('[data-drawer]'); if (node) setDrawer(drawer === node.dataset.drawer ? null : node.dataset.drawer); });
  $('artSizeRange').addEventListener('input', event => setSize(Number(event.target.value)));
  $('artSmoothRange').addEventListener('input', event => { smoothing = Number(event.target.value); renderTools(); });
  act('artLayerAdd', () => engine.addLayer());
  act('artOutlineEye', () => engine.setOutlineVisible(!engine.outlineVisible));

  let opacityFrom = null;
  $('artOpacity').addEventListener('input', event => {
    const layer = engine.layers.find(item => item.id === engine.activeId);
    if (opacityFrom === null) opacityFrom = layer.opacity;
    engine.setOpacity(layer.id, Number(event.target.value) / 100, { commit: false });
    $('artOpacityText').textContent = `${event.target.value}%`;
  });
  $('artOpacity').addEventListener('change', event => {
    engine.setOpacity(engine.activeId, Number(event.target.value) / 100, { from: opacityFrom === null ? undefined : opacityFrom });
    opacityFrom = null;
  });

  const library = ArtOutline.createLibrary({
    el: {
      library: $('artLibrary'), grid: $('artOutlineGrid'), tidy: $('artTidy'), restore: $('artRestore'),
      photoInput: $('artPhotoInput'), imageInput: $('artImageInput'), fromDrawing: $('artFromDrawing'),
      photo: $('artPhoto'), preview: $('artPreview'), amount: $('artAmount'), photoOk: $('artPhotoOk'), photoCancel: $('artPhotoCancel')
    },
    child, builtins: root.ART_OUTLINES, store: ArtStore, makeCanvas, confirm, notify,
    use: (source, meta) => {
      if (fresh && source) newPaper(source.width > source.height ? 'landscape' : 'portrait');
      engine.setOutline(source, meta);
    },
    flatten: () => engine.flatten()
  });
  act('artOutlines', () => library.show());
  $('artPhoto').addEventListener('close', () => { fresh = false; });

  // 갤러리 「다시 색칠하기」에서 온 길: photo=작품 사진(성장 아카이브 안의 경로만). 새로고침에는 다시 열지 않는다
  const ARCHIVE = 'https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/';
  const photoUrl = path => (/^[^\\:?#]+\.(jpe?g|png|webp)$/i.test(path) && !path.split('/').some(part => !part || /^\.+$/.test(part))
    ? ARCHIVE + path.split('/').map(encodeURIComponent).join('/') : '');
  async function openGalleryPhoto() {
    const url = new URL(root.location.href), path = url.searchParams.get('photo');
    if (path === null) return;
    url.searchParams.delete('photo');
    root.history.replaceState(null, '', url);
    exitTo = '../../common_space/gallery.html';
    $('artExit').href = exitTo;
    if (!photoUrl(path)) return;
    const blank = !engine.outline && engine.layers.every(layer => layer.revision === 0);
    if (!blank && !await confirm('그리던 그림이 있어요. 새 종이에서 색칠하면 그리던 그림은 사라져요.', '새 종이에서 색칠')) return;
    fresh = true; // 선 그림을 고른 순간에만 새 종이로 바꾼다. 창을 그냥 닫으면 그리던 그림이 남는다
    if (!await library.showPhoto(photoUrl(path))) fresh = false;
  }

  // ---------- 미션 ----------
  const savePicture = () => attempt(async () => { await ArtOutput.download(engine, room.name); notify('그림을 파일로 저장했어요'); }, '그림을 저장하지 못했어요. 다시 해 주세요');
  function mountMission() {
    const reward = ArtReward.create({
      child, storage: root.localStorage, today: () => ArtMission.dayOf(new Date()),
      grant: (...args) => root.MinminRewardGrant.grant(...args)
    });
    mission = ArtMission.mount({
      el: {
        bar: $('artMission'), name: $('artMissionName'), count: $('artMissionCount'), finish: $('artMissionFinish'),
        picker: $('artMissionPicker'), grid: $('artMissionGrid'),
        hint: $('artMissionHint'), hintTitle: $('artMissionHintTitle'), hintText: $('artMissionHintText'), hintNeed: $('artMissionHintNeed'), quit: $('artMissionQuit'),
        party: $('artMissionParty'), partyText: $('artMissionPartyText'), partyReward: $('artMissionPartyReward'), more: $('artMissionMore')
      },
      child, missions: root.ART_MISSIONS, storage: root.localStorage, confirm, notify,
      blank: () => !engine.outline && engine.layers.every(layer => layer.revision === 0),
      newPaper: () => newPaper(engine.orientation),
      settle: () => view.settle(),
      reward: id => reward.give(id),
      phase: name => { if (root.StudyActivity) root.StudyActivity.setPhase(name); } // 미션을 그리는 동안만 공부 시간
    });
    reward.resume();
    act('artMissions', () => { $('artMenuDialog').close(); mission.showPicker(); });
    act('artMissionSave', savePicture);
    // 미술방에서 온 길: mission=today는 오늘의 미션, mission=pick은 고르기. 새로고침에는 다시 열지 않는다
    const url = new URL(root.location.href), asked = url.searchParams.get('mission');
    if (!asked) return;
    url.searchParams.delete('mission');
    root.history.replaceState(null, '', url);
    if (asked === 'today') mission.openToday(); else mission.showPicker();
  }

  // ---------- 작품 내기와 부모님 도장 ----------
  function mountSubmit() {
    const stamps = ArtStamp.connect(child);
    const submit = ArtSubmit.mount({
      el: {
        ask: $('artSubmitDialog'), preview: $('artSubmitPreview'), who: $('artSubmitWho'), title: $('artSubmitTitle'), note: $('artSubmitNote'), ok: $('artSubmitOk'),
        done: $('artSubmitted'), doneTitle: $('artSubmittedTitle'), doneText: $('artSubmittedText'), doneMail: $('artSubmittedMail'), connect: $('artMailConnect'),
        codeBox: $('artMailDialog'), codeText: $('artMailText'), code: $('artMailCode'), codeNote: $('artMailNote'), codeOk: $('artMailOk')
      },
      child, childName: room.name, prize: ArtReward.CHILDREN[child].prize, bonus: ArtStamp.BONUS, log: stamps.log, mail: root.FamilyMail, notify,
      submitter: ArtSubmit.createSubmitter({ childName: room.name, log: stamps.log, send: payload => root.sendQuickUpload(payload), open: stamps.open }),
      picture: () => ArtOutput.toPicture(engine, makeCanvas),
      blank: () => engine.layers.every(layer => layer.revision === 0),
      settle: () => view.settle(),
      titleNow: () => mission.title || '자유 그림'
    });
    act('artSubmit', () => { $('artMenuDialog').close(); submit.show(); });
    act('artMissionSubmit', () => { $('artMissionParty').close(); submit.show(); });
    stamps.check().then(submit.tellLate);
  }

  // ---------- 단축키 (한글 자판이어도 되게 자리로 본다) ----------
  const KEYS = { KeyB: 'pen', KeyM: 'marker', KeyA: 'air', KeyE: 'eraser', KeyG: 'fill', KeyI: 'pick' };
  root.addEventListener('keydown', event => {
    if (doc.querySelector('dialog[open]')) return;
    if (event.ctrlKey || event.metaKey) {
      if (event.code === 'KeyZ') { event.preventDefault(); event.shiftKey ? redo() : undo(); }
      if (event.code === 'KeyY') { event.preventDefault(); redo(); }
      return;
    }
    if (event.altKey) return;
    if (event.code === 'Space' && !event.target.closest('button, a, input')) { event.preventDefault(); view.setSpace(true); }
    if (KEYS[event.code]) setTool(KEYS[event.code]);
    if (event.code === 'BracketLeft') setSize(sizes[sizeTool()] - (sizes[sizeTool()] > 20 ? 4 : 1));
    if (event.code === 'BracketRight') setSize(sizes[sizeTool()] + (sizes[sizeTool()] >= 20 ? 4 : 1));
    if (event.code === 'Digit0') view.refit();
  });
  root.addEventListener('keyup', event => { if (event.code === 'Space') view.setSpace(false); });
  root.addEventListener('blur', () => view.setSpace(false));

  // ---------- 저장과 나가기 ----------
  doc.addEventListener('visibilitychange', () => { if (doc.visibilityState === 'hidden' && ready) { view.settle(); autosave.flush(); } });
  root.addEventListener('pagehide', () => { if (ready) { view.settle(); autosave.flush(); } });
  $('artExit').href = exitTo;
  $('artExit').addEventListener('click', async event => {
    event.preventDefault();
    view.settle();
    const saved = !ready || await autosave.flush();
    if (saved || await confirm('그림을 저장하지 못했어요. 그래도 나갈까요?', '나가기')) root.location.href = exitTo;
  });

  // 주소에 check=1을 붙이면 펜 신호를 화면에 적는다(끊김을 그 기기에서 살필 때)
  function showCheck() {
    const box = doc.createElement('p'), { stats } = view;
    box.className = 'art-check';
    $('artView').append(box);
    setInterval(() => {
      box.textContent = `펜 ${stats.pen} · 손 ${stats.touch} · 마우스 ${stats.mouse} | 이어 줌 ${stats.joined} · 손바닥 ${stats.palm} · 확대 ${stats.pinch} · 끊김 ${stats.cancel} | 늦음 ${stats.lag}ms | 다시 닿음 ${stats.gaps.join(', ') || '없음'}`;
    }, 500);
  }

  async function openDraft() {
    const draft = await ArtStore.loadDraft(child);
    if (!draft || draft.blank) return;
    const items = [];
    for (const { blob, ...layer } of draft.layers) items.push({ ...layer, image: blob ? await ArtOutline.loadBlob(blob) : null });
    engine.restore({ paper: draft.paper, items, active: draft.active });
    if (draft.outline) {
      engine.setOutline(await ArtOutline.loadBlob(draft.outline));
      if (draft.outlineVisible === false) engine.setOutlineVisible(false);
    }
  }
  async function start() {
    doc.body.dataset.child = child;
    $('artChild').textContent = room.name;
    color.mountPalette($('artDockPalette'));
    color.mountPicker($('artPicker'));
    color.mountPalette($('artPanelPalette'));
    setMode(mode); setHand(hand);
    await attempt(openDraft, '그리던 그림을 불러오지 못했어요');
    view.setPaper(engine.width, engine.height);
    renderLayers(); renderOutline(); renderHistory(); renderTurn();
    autosave.markSaved();
    ready = true;
    mountMission();
    mountSubmit();
    openGalleryPhoto();
    if (new URLSearchParams(root.location.search).get('check') === '1') showCheck();
    new ResizeObserver(() => { if (!view.busy) view.refit(true); }).observe($('artView'));
  }
  start();

  root.ArtStudio = { ROOMS, SIZES, engine, view, color, get mode() { return mode; }, get tool() { return tool; } };
})(window);
