// 📝 계산 연습장 (글씨로 적기 / 손으로 그리기) — 전역 window.CalcMemo
// 세로셈 본부에 있던 것을 2027-01-02 공용으로 꺼냈다. 세로셈은 자기 HTML의 창을, 다른 화면은 open()이 만든 창을 쓴다.
// CalcMemo.open({ about: '503 − 167' }) — about이 지난번과 다르면 새 문제로 보고 비운다. 모양은 kids/css/calc_memo.css
(function (root) {
  'use strict';
  var mode = 'text';
  var drawing = false;
  var pen = null;
  var lastAbout = null;

  function byId(id) { return root.document.getElementById(id); }

  function pointOf(canvas, e) {
    var rect = canvas.getBoundingClientRect();
    var at = (e.touches && e.touches[0]) || e;
    return { x: (at.clientX - rect.left) * (canvas.width / rect.width), y: (at.clientY - rect.top) * (canvas.height / rect.height) };
  }

  // 화면 크기에 맞춘다. 숨어 있을 때는 크기를 알 수 없어 건너뛰고, 그린 것은 그대로 옮긴다
  function resize() {
    var canvas = byId('memo-canvas');
    if (!canvas || !pen) return;
    var rect = canvas.getBoundingClientRect();
    var w = Math.floor(rect.width), h = Math.floor(rect.height);
    if (w && h && (canvas.width !== w || canvas.height !== h)) {
      var old = root.document.createElement('canvas');
      old.width = canvas.width;
      old.height = canvas.height;
      old.getContext('2d').drawImage(canvas, 0, 0);
      canvas.width = w;
      canvas.height = h;
      pen.drawImage(old, 0, 0);
    }
    pen.lineCap = 'round';
    pen.lineJoin = 'round';
    pen.lineWidth = 3;
    pen.strokeStyle = '#2D2D4E';
  }

  function init() {
    var canvas = byId('memo-canvas');
    if (!canvas || canvas.dataset.ready === '1') return;
    pen = canvas.getContext('2d');
    canvas.dataset.ready = '1';
    resize();
    function start(e) {
      if (mode !== 'draw') return;
      drawing = true;
      var p = pointOf(canvas, e);
      pen.beginPath();
      pen.moveTo(p.x, p.y);
      e.preventDefault();
    }
    function move(e) {
      if (!drawing) return;
      var p = pointOf(canvas, e);
      pen.lineTo(p.x, p.y);
      pen.stroke();
      e.preventDefault();
    }
    function end() { drawing = false; }
    // 바깥을 누르면 닫는다. 그리다가 창 밖에서 손을 뗀 것은 바깥을 누른 것이 아니다
    var modal = byId('calc-memo-modal');
    var outside = false;
    modal.addEventListener('mousedown', function (e) { outside = e.target === modal; });
    modal.addEventListener('click', function (e) { if (outside && e.target === modal) toggle(false); });
    canvas.addEventListener('mousedown', start);
    canvas.addEventListener('mousemove', move);
    canvas.addEventListener('mouseup', end);
    canvas.addEventListener('mouseleave', end);
    canvas.addEventListener('touchstart', start, { passive: false });
    canvas.addEventListener('touchmove', move, { passive: false });
    canvas.addEventListener('touchend', end);
    root.addEventListener('resize', resize);
    root.document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && modal.style.display === 'flex') toggle(false); });
  }

  function setMode(next) {
    mode = next;
    root.document.querySelectorAll('.memo-tab').forEach(function (tab) { tab.classList.toggle('active', tab.dataset.mode === next); });
    var text = byId('memo-text');
    var wrap = byId('memo-draw-wrap');
    if (!text || !wrap) return;
    text.hidden = next !== 'text';
    wrap.hidden = next === 'text';
    if (next !== 'text') {
      init();
      resize();
    }
  }

  function clear() {
    var text = byId('memo-text');
    if (text) text.value = '';
    var canvas = byId('memo-canvas');
    if (canvas && pen) pen.clearRect(0, 0, canvas.width, canvas.height);
  }

  function toggle(force) {
    var modal = byId('calc-memo-modal');
    if (!modal) return;
    var open = typeof force === 'boolean' ? force : !modal.style.display || modal.style.display === 'none';
    modal.style.display = open ? 'flex' : 'none';
    if (open) {
      init();
      setTimeout(resize, 50);
    }
  }

  // 창이 없는 화면에서 만든다 (세로셈 HTML과 같은 이름)
  function build() {
    var doc = root.document;
    function el(tag, cls, text, parent) {
      var node = doc.createElement(tag);
      if (cls) node.className = cls;
      if (text) node.textContent = text;
      if (parent) parent.appendChild(node);
      return node;
    }
    function button(cls, text, parent, run) {
      var b = el('button', cls, text, parent);
      b.type = 'button';
      b.addEventListener('click', run);
      return b;
    }
    var modal = el('div', 'calc-memo-modal');
    modal.id = 'calc-memo-modal';
    modal.style.display = 'none';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-label', '계산 연습장');
    var box = el('div', 'calc-memo-modal-content', '', modal);
    var bar = el('div', 'memo-modal-top-bar', '', box);
    var tabs = el('div', 'memo-tabs', '', bar);
    [['draw', '🖊️ 그리기'], ['text', '✏️ 글씨']].forEach(function (t) {
      button('memo-tab', t[1], tabs, function () { setMode(t[0]); }).dataset.mode = t[0];
    });
    var side = el('div', 'memo-tabs', '', bar);
    button('memo-clear-btn', '🗑️ 지우기', side, clear);
    button('memo-close-btn', '✕ 닫기', side, function () { toggle(false); });
    el('div', 'memo-about', '', box).id = 'memo-about';
    var text = el('textarea', 'memo-text', '', box);
    text.id = 'memo-text';
    text.placeholder = '풀이를 자유롭게 적어 보세요';
    text.setAttribute('aria-label', '풀이 적는 칸');
    var wrap = el('div', 'memo-draw-wrap', '', box);
    wrap.id = 'memo-draw-wrap';
    el('canvas', '', '', wrap).id = 'memo-canvas';
    doc.body.appendChild(modal);
    // 손가락·펜이면 그리기, 마우스면 글씨부터
    setMode(root.matchMedia && root.matchMedia('(pointer: fine)').matches ? 'text' : 'draw');
  }

  function open(o) {
    var about = (o && o.about) || '';
    if (!byId('calc-memo-modal')) build();
    if (about !== lastAbout) clear();
    lastAbout = about;
    var line = byId('memo-about');
    if (line) line.textContent = about;
    toggle(true);
  }

  root.CalcMemo = { open: open, close: function () { toggle(false); }, clear: clear };
  // 세로셈 HTML의 onclick과 첫 준비가 부르는 이름
  window.getMemoCanvasPoint = pointOf;
  window.initMemoPad = init;
  window.resizeMemoCanvas = resize;
  window.switchMemoMode = setMode;
  window.clearMemoPad = clear;
  window.toggleCalcMemoModal = toggle;
})(window);
