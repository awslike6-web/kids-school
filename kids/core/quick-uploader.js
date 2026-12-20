// kids/core/quick-uploader.js
// 📸 모바일 원터치 패밀리 성장 사진 퀵 업로더 엔진 (kids-archive & 노션 DB 연동)

(function () {
  'use strict';

  const NOTION_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  const UPLOAD_TIMEOUT_MS = 60000;

  let currentAuthor = '민수';
  let currentCategory = '종이일기';
  let compressedDataUrl = null;
  let uploadTicket = null;
  let isSubmitting = false;
  let retryReady = false; // 전송이 실패해 사진을 들고 기다리는 중

  // 1. 모달 DOM 자동 주입
  function injectModalDom() {
    if (document.getElementById('quickUploaderOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'quickUploaderOverlay';
    overlay.className = 'quick-uploader-modal-overlay';
    overlay.innerHTML = `
      <div class="quick-uploader-modal" role="dialog" aria-modal="true" aria-labelledby="quTitle">
        <!-- 헤더 -->
        <div class="qu-header">
          <h3 id="quTitle" class="qu-title">📸 우리 가족 찰칵! 바로 올리기</h3>
          <button type="button" class="qu-close-btn" id="quCloseBtn" aria-label="닫기">✕</button>
        </div>

        <!-- 1. 사진 촬영 및 선택 (폰에서 열자마자 보이게 맨 위) -->
        <div class="qu-section">
          <label class="qu-label">📷 사진을 찍거나 골라주세요</label>
          <div class="qu-photo-area" id="quPhotoArea">
            <div id="quPhotoBtns" class="qu-btn-row">
              <button type="button" class="qu-photo-btn primary" id="quCameraBtn">
                <span>📸</span> 카메라 찰칵!
              </button>
              <button type="button" class="qu-photo-btn" id="quGalleryBtn">
                <span>🖼️</span> 앨범에서 선택
              </button>
            </div>
            <div id="quPreviewContainer" style="display:none; width:100%;">
              <div class="qu-preview-wrapper">
                <img id="quPreviewImg" class="qu-preview-img" alt="미리보기" />
                <button type="button" class="qu-remove-btn" id="quRemovePhotoBtn" title="사진 삭제">✕</button>
              </div>
            </div>
          </div>
          <!-- 숨겨진 파일 인풋 (카메라 직결용 / 갤러리용) -->
          <input type="file" id="quInputCamera" accept="image/*" capture="environment" style="display:none;" />
          <input type="file" id="quInputGallery" accept="image/*" style="display:none;" />
        </div>

        <!-- 2. 작성자 선택 -->
        <div class="qu-section">
          <label class="qu-label">👦 누가 올리나요?</label>
          <div class="qu-chip-group" id="quAuthorChips">
            <button type="button" class="qu-chip active" data-author="민수"><span class="qu-emoji">👦</span>민수</button>
            <button type="button" class="qu-chip" data-author="민서"><span class="qu-emoji">👧</span>민서</button>
            <button type="button" class="qu-chip" data-author="아빠"><span class="qu-emoji">👨</span>아빠</button>
            <button type="button" class="qu-chip" data-author="엄마"><span class="qu-emoji">👩</span>엄마</button>
          </div>
        </div>

        <!-- 3. 종류 선택 -->
        <div class="qu-section">
          <label class="qu-label">📂 어떤 사진인가요?</label>
          <div class="qu-chip-group category" id="quCategoryChips">
            <button type="button" class="qu-chip active" data-category="종이일기"><span class="qu-emoji">📝</span>손글씨 종이일기</button>
            <button type="button" class="qu-chip" data-category="작품"><span class="qu-emoji">🎨</span>미술 작품/만들기</button>
            <button type="button" class="qu-chip" data-category="캐릭터"><span class="qu-emoji">🧸</span>내 캐릭터 (월드 알)</button>
            <button type="button" class="qu-chip" data-category="무기"><span class="qu-emoji">🗡️</span>내 무기 (아레나)</button>
            <button type="button" class="qu-chip" data-category="상장"><span class="qu-emoji">🏆</span>상장 / 임명장</button>
            <button type="button" class="qu-chip" data-category="특별한 날"><span class="qu-emoji">🌟</span>특별한 날/체험학습</button>
          </div>
        </div>

        <!-- 4. 한 줄 메모 (선택) -->
        <div class="qu-section">
          <label class="qu-label" for="quMemoInput">✏️ 한 줄 메모 (생략 가능)</label>
          <input type="text" id="quMemoInput" class="qu-input" placeholder="예: 오늘 그린 피카소 고양이, 척추 보건수업 일기" maxlength="100" />
        </div>

        <!-- 5. 상태 메시지 + 등록 버튼 (스크롤해도 아래에 붙어 있음) -->
        <div class="qu-footer">
          <div id="quStatusBox" class="qu-status-box" role="status"></div>
          <button type="button" id="quSubmitBtn" class="qu-submit-btn" disabled>
            <span>🚀</span> 바로 등록하기!
          </button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);

    initModalEvents();
  }

  // 2. 모달 이벤트 리스너 바인딩
  function initModalEvents() {
    const overlay = document.getElementById('quickUploaderOverlay');
    const closeBtn = document.getElementById('quCloseBtn');
    const cameraBtn = document.getElementById('quCameraBtn');
    const galleryBtn = document.getElementById('quGalleryBtn');
    const inputCamera = document.getElementById('quInputCamera');
    const inputGallery = document.getElementById('quInputGallery');
    const removeBtn = document.getElementById('quRemovePhotoBtn');
    const submitBtn = document.getElementById('quSubmitBtn');

    // 닫기
    closeBtn.addEventListener('click', closeQuickUploader);
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) closeQuickUploader();
    });

    // 작성자 칩 선택
    document.querySelectorAll('#quAuthorChips .qu-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#quAuthorChips .qu-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentAuthor = btn.getAttribute('data-author');
      });
    });

    // 카테고리 칩 선택
    document.querySelectorAll('#quCategoryChips .qu-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#quCategoryChips .qu-chip').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        currentCategory = btn.getAttribute('data-category');
        // 🧸 내 캐릭터: 메모 칸 = 캐릭터 이름. 올리면 내 친구 월드 광장에 「🥚 알」로 나온다 (world_module_spec §17)
        const memoInput = document.getElementById('quMemoInput');
        // 🗡️ 내 무기: 메모 칸 = 무기 이름. 등록되면 아레나 「무기」 줄에 그 그림이 나온다 (world_module_spec §18)
        if (memoInput) memoInput.placeholder = currentCategory === '캐릭터' ? '캐릭터 이름을 적어 줘! 예: 보라 용'
          : currentCategory === '무기' ? '무기 이름을 적어 줘! 예: 불꽃 칼'
          : '예: 오늘 그린 피카소 고양이, 척추 보건수업 일기';
      });
    });

    // 카메라/갤러리 트리거
    cameraBtn.addEventListener('click', () => inputCamera.click());
    galleryBtn.addEventListener('click', () => inputGallery.click());

    inputCamera.addEventListener('change', handleFileSelect);
    inputGallery.addEventListener('change', handleFileSelect);

    // 사진 삭제
    removeBtn.addEventListener('click', () => { if (!isSubmitting) clearPhoto(); });

    // 제출
    submitBtn.addEventListener('click', submitUpload);
  }

  // 3. 이미지 압축 및 리사이즈 (Canvas 1200px)
  function handleFileSelect(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;

    showStatus('loading', '⏳ 사진 최적화 중입니다...');
    // 폰 원본(10MB 이상)을 base64로 통째 읽으면 메모리가 모자라 멈출 수 있어 객체 주소로 연다
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    const fail = () => {
      URL.revokeObjectURL(objectUrl);
      clearPhoto();
      showStatus('error', '이 사진을 열지 못했어요. 다시 찍거나 다른 사진을 골라 주세요.');
    };
    img.onerror = fail;
    img.onload = function () {
      try {
        // 최대 가로/세로 1200px 리사이즈
        const ratio = Math.min(1, 1200 / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);

        // JPEG 82% 고화질 경량 압축 (모바일 10MB -> 150KB 내외). 캔버스가 실패하면 'data:,'가 나온다
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        if (!dataUrl.startsWith('data:image/jpeg')) { fail(); return; }
        URL.revokeObjectURL(objectUrl);

        compressedDataUrl = dataUrl;
        uploadTicket = createUploadTicket();
        document.getElementById('quPreviewImg').src = dataUrl;
        document.getElementById('quPhotoBtns').style.display = 'none';
        document.getElementById('quPreviewContainer').style.display = 'block';
        document.getElementById('quPhotoArea').classList.add('has-file');
        document.getElementById('quSubmitBtn').disabled = false;
        hideStatus();
      } catch (err) {
        console.warn('⚠️ [퀵 업로더] 사진 압축 실패:', err);
        fail();
      }
    };
    img.src = objectUrl;
  }

  function clearPhoto() {
    compressedDataUrl = null;
    uploadTicket = null;
    retryReady = false;
    document.getElementById('quInputCamera').value = '';
    document.getElementById('quInputGallery').value = '';
    document.getElementById('quPreviewContainer').style.display = 'none';
    document.getElementById('quPhotoBtns').style.display = 'flex';
    document.getElementById('quPhotoArea').classList.remove('has-file');
    document.getElementById('quSubmitBtn').disabled = true;
    hideStatus();
  }

  // 사진 한 장에 번호·파일명·날짜를 한 번만 정한다. 「다시 시도하기」도 같은 번호로 보내 Worker가 두 번 등록하지 않게 한다
  function createUploadTicket() {
    const now = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    const ymd = [now.getFullYear(), pad(now.getMonth() + 1), pad(now.getDate())];
    const hms = `${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    return {
      id: `up_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
      filename: `${ymd.join('')}_${hms}.jpg`,
      date: ymd.join('-')
    };
  }

  // 4. 퀵업로드 제출 (Worker /api/upload-media). 가족 키 창은 config.js FamilyAuth가 띄운다
  function uploadError(message) {
    return Object.assign(new Error(message), { friendly: true });
  }

  async function askFamilyKey(message) {
    const auth = window.FamilyAuth;
    const key = auth ? await auth.openKeyModal(message, { force: true, flush: false }) : '';
    if (!key) throw uploadError('가족 인증 키가 있어야 올릴 수 있어요. 부모님께 부탁해 주세요.');
  }

  async function postUpload(payload) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), UPLOAD_TIMEOUT_MS);
    try {
      return await fetch(`${NOTION_PROXY}/api/upload-media`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        signal: controller.signal,
        familyAuthSilent: true // 401은 아래 submitUpload가 직접 다룬다 (「나중에」를 누른 뒤에도 다시 물을 수 있게)
      });
    } catch (err) {
      console.warn('⚠️ [퀵 업로더] 전송 실패:', err);
      throw uploadError('인터넷 연결이 불안정해요. 사진은 그대로 있으니 다시 시도해 주세요.');
    } finally {
      clearTimeout(timer);
    }
  }

  // 사진 한 장을 보내고 Worker 응답을 돌려준다. 실패하면 화면에 그대로 보여 줄 말(friendly)을 담아 던진다.
  // 미술 스튜디오의 「작품 내기」도 이 함수로 보낸다 (docs/art_studio_spec.md §12-2)
  async function sendQuickUpload(payload) {
    if (!window.FamilyAuth?.getKey()) {
      await askFamilyKey('사진을 올리려면 가족 인증 키가 필요해요. 이 기기에서 한 번만 입력하면 됩니다.');
    }
    let resp = await postUpload(payload);
    if (resp.status === 401) {
      await askFamilyKey('가족 인증 키가 맞지 않아요. 다시 입력해 주세요.');
      resp = await postUpload(payload);
    }
    if (resp.status === 401) throw uploadError('가족 인증 키가 맞지 않아요. 키를 확인하고 다시 시도해 주세요.');
    if (!resp.ok) throw uploadError(`서버가 사진을 받지 못했어요 (${resp.status}). 잠시 뒤 다시 시도해 주세요.`);
    const data = await resp.json();
    window.FamilyAuth?.flushPendingQueues?.();
    return data;
  }
  window.sendQuickUpload = sendQuickUpload;

  async function submitUpload() {
    if (isSubmitting || !compressedDataUrl) return;

    isSubmitting = true;
    const submitBtn = document.getElementById('quSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>⏳</span> 등록 중입니다...';
    showStatus('loading', '🚀 사진을 보내고 있습니다...');

    const memoText = document.getElementById('quMemoInput').value.trim();
    const payload = {
      ...uploadTicket,
      author: currentAuthor,
      category: currentCategory,
      memo: memoText,
      image: compressedDataUrl, // Canvas 1200px 압축 Base64 JPEG
      createNotionPage: true
    };

    try {
      const resData = await sendQuickUpload(payload);

      saveLocalQuickRecord({
        id: resData.id,
        filename: payload.filename,
        author: payload.author,
        category: payload.category,
        memo: memoText,
        date: payload.date,
        preview: payload.image.substring(0, 100),
        githubCommitted: resData.githubCommitted || false
      });

      showStatus('success', '🎉 사진을 잘 받았어요! 컴퓨터에서 등록하면 갤러리에 나와요.');
      submitBtn.innerHTML = '<span>✅</span> 보내기 완료!';

      setTimeout(() => {
        isSubmitting = false;
        retryReady = false;
        closeQuickUploader();
        if (typeof window.refreshGalleryFeed === 'function') window.refreshGalleryFeed();
      }, 1800);
    } catch (err) {
      // 사진은 창에 그대로 두고 다시 보내게 한다. 사진 없이 노션 카드만 만드는 우회는 하지 않는다(사진이 사라진 채 「완료」로 보였다)
      console.error('❌ 퀵 업로드 실패:', err);
      showStatus('error', err.friendly ? err.message : '사진을 올리지 못했어요. 다시 시도해 주세요.');
      submitBtn.disabled = false;
      submitBtn.innerHTML = '<span>🚀</span> 다시 시도하기';
      isSubmitting = false;
      retryReady = true;
    }
  }

  function saveLocalQuickRecord(item) {
    try {
      const key = 'kids_quick_uploaded_list';
      const list = JSON.parse(localStorage.getItem(key) || '[]');
      list.unshift(item);
      localStorage.setItem(key, JSON.stringify(list.slice(0, 30)));
    } catch (e) { }
  }

  function showStatus(type, msg) {
    const box = document.getElementById('quStatusBox');
    if (!box) return;
    box.className = `qu-status-box ${type}`;
    box.textContent = msg;
  }

  function hideStatus() {
    const box = document.getElementById('quStatusBox');
    if (box) box.className = 'qu-status-box';
  }

  // 5. 전역 노출 API
  window.openQuickUploader = function (options = {}) {
    injectModalDom();
    const overlay = document.getElementById('quickUploaderOverlay');
    if (!overlay) return;
    // 보내는 중이거나 전송에 실패한 사진이 있으면 지우지 않고 그대로 보여 준다
    if (isSubmitting || retryReady) { overlay.classList.add('active'); return; }

    if (options.defaultAuthor) {
      const aBtn = document.querySelector(`#quAuthorChips .qu-chip[data-author="${options.defaultAuthor}"]`);
      if (aBtn) aBtn.click();
    }
    if (options.defaultCategory) {
      const cBtn = document.querySelector(`#quCategoryChips .qu-chip[data-category="${options.defaultCategory}"]`);
      if (cBtn) cBtn.click();
    }

    clearPhoto();
    document.getElementById('quMemoInput').value = '';
    const submitBtn = document.getElementById('quSubmitBtn');
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span>🚀</span> 바로 등록하기!';

    overlay.classList.add('active');
  };

  window.closeQuickUploader = function () {
    const overlay = document.getElementById('quickUploaderOverlay');
    if (overlay) overlay.classList.remove('active');
  };

  // DOM 로드 시 모달 준비. 전송 함수만 쓰는 화면은 태그에 data-send-only를 붙인다(창을 만들지 않음)
  if (document.currentScript?.hasAttribute('data-send-only')) return;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectModalDom);
  } else {
    injectModalDom();
  }

})();
