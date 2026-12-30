// 초1·2 수학 3×3 빙고 공용 모듈 (MathBingo)
(function (global) {
  'use strict';

  var STYLE_ID = 'mx-bingo-style';
  var LINES = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6]
  ];

  function noop() {}

  // 다 찬 줄의 LINES 번호 배열 반환
  function completedLines(marked) {
    var out = [];
    if (!marked || marked.length < 9) return out;
    for (var i = 0; i < LINES.length; i += 1) {
      var line = LINES[i];
      if (marked[line[0]] && marked[line[1]] && marked[line[2]]) out.push(i);
    }
    return out;
  }

  // 답 글자 배열을 원본 변경 없이 섞어 반환
  function autoPlace(answers, rng) {
    var list = Array.isArray(answers) ? answers.slice() : [];
    var rand = typeof rng === 'function' ? rng : Math.random;
    var i, j, tmp;
    for (i = list.length - 1; i > 0; i -= 1) {
      j = Math.floor(rand() * (i + 1));
      if (j < 0) j = 0;
      if (j > i) j = i;
      tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  // 3줄 이상 완성이거나 9칸 모두 찼으면 true
  function isRoundOver(marked) {
    if (!marked || marked.length < 9) return false;
    if (completedLines(marked).length >= 3) return true;
    for (var i = 0; i < 9; i += 1) {
      if (!marked[i]) return false;
    }
    return true;
  }

  // 빙고 전용 스타일을 head에 한 번만 삽입
  function ensureStyle() {
    if (typeof document === 'undefined' || !document || !document.head) return;
    if (document.getElementById(STYLE_ID)) return;
    var s = document.createElement('style');
    s.id = STYLE_ID;
    s.textContent = [
      '.mx-bingo-wrap{width:100%;max-width:340px;margin:0 auto;text-align:center}',
      '.mx-bingo-wrap [hidden]{display:none}',
      // ⌨️ 키캡 판 (2026-11-25, 사용자가 스티치로 만든 「키캡 빙고 3×3」 시안을 옮김): 오목한 받침판 + 3D 키캡.
      // 빈 칸 = 키가 빠진 자리, 놓인 칸 = 흰 키캡(네 모서리는 하늘색), 터뜨린 칸 = 파란 눌린 키, 빙고 줄 = 민트 키
      '.mx-bingo-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;',
      'width:100%;max-width:330px;margin:10px auto;padding:10px 10px 14px;box-sizing:border-box;border-radius:18px;',
      'background:linear-gradient(180deg,#CBD5E8 0%,#B8C6DF 100%);',
      'box-shadow:inset 0 3px 8px rgba(26,27,35,.22),inset 0 1px 0 rgba(255,255,255,.45)}',
      '.mx-bingo-grid .mx-bingo-cell{min-height:80px;aspect-ratio:1/1;width:100%;box-sizing:border-box;margin:0;',
      'padding:6px 9px 14px;border:0;border-radius:14px;position:relative;isolation:isolate;cursor:pointer;',
      'display:flex;align-items:center;justify-content:center;font-size:1.4rem;font-weight:800;line-height:1.15;',
      'word-break:keep-all;color:#1A1B23;background:rgba(26,27,35,.16);',
      'box-shadow:inset 0 2px 5px rgba(26,27,35,.3);transform:none;',
      'transition:transform 95ms cubic-bezier(.34,1.56,.64,1),box-shadow 95ms ease}',
      '.mx-bingo-grid .mx-bingo-cell::before{content:"";position:absolute;top:5px;left:7px;right:7px;bottom:12px;',
      'border-radius:10px;z-index:-1;display:none}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled{transform:translateY(-2px);',
      'background:linear-gradient(180deg,#E8EEF8 0%,#CBD6EA 62%,#B5C3DC 100%);',
      'box-shadow:0 6px 0 0 #9AAACE,0 10px 14px -3px rgba(26,27,35,.28),inset 0 1px 0 rgba(255,255,255,.85)}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled::before{display:block;',
      'background:linear-gradient(180deg,#FFFFFF 0%,#F4F7FC 100%);',
      'box-shadow:inset 0 2px 3px #fff,inset 0 -2px 4px rgba(181,195,220,.35),0 1px 2px rgba(26,27,35,.08)}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.mx-key-alt{',
      'background:linear-gradient(180deg,#DCEBFE 0%,#B4D0F7 62%,#98BAE9 100%);',
      'box-shadow:0 6px 0 0 #7FA4D8,0 10px 14px -3px rgba(26,27,35,.28),inset 0 1px 0 rgba(255,255,255,.85)}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.mx-key-alt::before{',
      'background:linear-gradient(180deg,#F3F8FF 0%,#E1EEFE 100%)}',
      '.mx-bingo-grid .mx-bingo-cell.mx-squish,.mx-bingo-grid .mx-bingo-cell.is-filled.mx-squish{',
      'transform:translateY(4px);box-shadow:0 0 0 0 #9AAACE,0 2px 4px rgba(26,27,35,.22),',
      '0 0 14px 2px rgba(147,197,253,.65)}',
      '.mx-bingo-grid .mx-bingo-cell.mx-squish-out{animation:none}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-popped{color:#fff;transform:translateY(1px);',
      'background:linear-gradient(180deg,#2B5CE0 0%,#0037B0 65%,#002785 100%);',
      'box-shadow:0 3px 0 0 #001B61,0 5px 10px -2px rgba(0,38,130,.38),0 0 12px 1px rgba(59,130,246,.45);',
      'animation:mxBingoPop .3s ease}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-popped::before{',
      'background:linear-gradient(180deg,#3B6DF0 0%,#1D4ED8 100%);',
      'box-shadow:inset 0 2px 3px rgba(255,255,255,.28),inset 0 -2px 4px rgba(0,27,97,.28)}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-popped::after{',
      'content:"✓";position:absolute;top:7px;right:12px;',
      'font-size:.85rem;line-height:1;color:#fff}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-line{color:#fff;',
      'background:linear-gradient(180deg,#10966E 0%,#047857 65%,#035940 100%);',
      'box-shadow:0 3px 0 0 #023F2D,0 5px 10px -2px rgba(4,120,87,.38),0 0 14px 2px rgba(52,211,153,.5);',
      'animation:mxBingoLine .6s ease}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-line::before{',
      'background:linear-gradient(180deg,#16A87D 0%,#059669 100%)}',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-line::after{content:"⭐"}',
      '.mx-bingo-grid .mx-bingo-cell.is-shake{animation:mxBingoShake .4s ease}',
      '.mx-bingo-grid .mx-bingo-cell.is-decoy{opacity:.5;text-decoration:line-through}',
      '.mx-bingo-grid .mx-bingo-cell.mx-glow{outline:3px solid #60A5FA;outline-offset:3px;',
      'animation:mxBingoGlow .9s ease infinite}',
      '.mx-bingo-chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;',
      'width:100%;max-width:330px;margin:10px auto}',
      '.mx-bingo-chips .mx-bingo-chip{min-height:56px;width:100%;box-sizing:border-box;border-radius:12px;',
      'border:0;margin-bottom:4px;font-size:1.2rem;font-weight:800;color:#1A1B23;',
      'background:linear-gradient(180deg,#FFFFFF 0%,#E8EEF8 100%);',
      'box-shadow:0 4px 0 0 #9AAACE,0 6px 10px -3px rgba(26,27,35,.25)}',
      '.mx-bingo-chips .mx-bingo-chip.mx-squish{transform:translateY(3px);box-shadow:0 1px 0 0 #9AAACE}',
      '.mx-bingo-chips .mx-bingo-chip.is-picked{color:#fff;',
      'background:linear-gradient(180deg,#3B6DF0 0%,#1D4ED8 100%);box-shadow:0 4px 0 0 #001B61}',
      '.mx-bingo-auto,.mx-bingo-hear,.mx-bingo-unlock-btn{min-height:56px;box-sizing:border-box}',
      '.mx-bingo-auto{width:100%;max-width:330px;margin:6px auto 0}',
      '.mx-bingo-call-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;',
      'gap:8px;margin:8px 0;padding:10px;border-radius:14px;',
      'background:var(--mx-soft,#fffbeb);border:1.5px solid var(--mx-line,#fcd34d)}',
      '.mx-bingo-call{font-size:1.35rem;font-weight:800;color:var(--mx-strong,#b45309);',
      'flex:1 1 180px;word-break:keep-all}',
      '.mx-bingo-banner{margin:8px auto;padding:8px 14px;border-radius:999px;font-weight:800;',
      'font-size:1.1rem;background:var(--mx-accent,#f59e0b);color:#fff;display:inline-block}',
      '.mx-bingo-unlock{margin:10px auto;padding:12px;border-radius:14px;',
      'background:var(--mx-soft,#fffbeb);border:1.5px solid var(--mx-line,#fcd34d)}',
      '.mx-bingo-unlock-msg{margin:0 0 8px;font-weight:700;color:var(--mx-strong,#b45309)}',
      '.mx-bingo-unlock-row{display:flex;flex-wrap:wrap;gap:8px;justify-content:center}',
      '.mx-bingo-actions{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:10px}',
      '.mx-bingo-actions .mx-btn{min-height:56px;flex:1 1 140px;box-sizing:border-box}',
      '@keyframes mxBingoShake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}',
      '50%{transform:translateX(6px)}75%{transform:translateX(-4px)}}',
      '@keyframes mxBingoPop{0%{transform:scale(.9)}60%{transform:scale(1.06)}100%{transform:scale(1)}}',
      '@keyframes mxBingoLine{0%,100%{transform:scale(1)}50%{transform:scale(1.06)}}',
      '@keyframes mxBingoGlow{0%,100%{outline-offset:2px}50%{outline-offset:6px}}',
      '@media (prefers-reduced-motion:reduce){',
      '.mx-bingo-grid .mx-bingo-cell.is-shake,.mx-bingo-grid .mx-bingo-cell.is-filled.is-line,',
      '.mx-bingo-grid .mx-bingo-cell.is-filled.is-popped,.mx-bingo-grid .mx-bingo-cell.mx-glow{',
      'animation:none;transition:none}}'
    ].join('');
    document.head.appendChild(s);
  }

  function speakProblem(p) {
    if (!p) return '';
    // 문제가 읽는 말을 따로 가지면 그것을 읽는다 (1학년 10 빙고 「8 더하기 몇은 10?」, 2026-11-24)
    if (typeof p.speak === 'string' && p.speak) return p.speak;
    if (global.TwoDigitCore && typeof global.TwoDigitCore.speakText === 'function' &&
        (p.op || p.ops || p.kind === 'box-add')) {
      return global.TwoDigitCore.speakText(p);
    }
    return p.call || '';
  }

  function trackProblem(prefix, kind) {
    if (global.MathDrill && typeof global.MathDrill.track === 'function') {
      return global.MathDrill.track(prefix, kind);
    }
    return { wrong: noop, done: noop };
  }

  function makeCounter(ui, key, perReward, expType) {
    if (global.MathDrill && typeof global.MathDrill.counter === 'function') {
      return global.MathDrill.counter(key, { perReward: perReward, expType: expType });
    }
    return {
      add: noop,
      view: function () { return ui.el('span', 'mx-drill-count', ''); }
    };
  }

  function getLockedSounds() {
    var sq = global.MathSquishy;
    var out = [];
    if (!sq || !Array.isArray(sq.SOUNDS) || typeof sq.isUnlocked !== 'function') return out;
    if (typeof sq.unlock !== 'function') return out;
    for (var i = 0; i < sq.SOUNDS.length; i += 1) {
      var item = sq.SOUNDS[i];
      if (item && item.locked && !sq.isUnlocked(item.id)) out.push(item);
    }
    return out;
  }

  // 빙고 한 판을 area 안에 그린다
  function render(area, ctx, o) {
    ensureStyle();
    var ui = ctx.ui;
    var say = typeof ctx.say === 'function' ? ctx.say : noop;
    var praise = typeof ctx.praise === 'function' ? ctx.praise : noop;
    var encourage = typeof ctx.encourage === 'function' ? ctx.encourage : noop;
    var cnt = makeCounter(ui, o.counterKey, o.perReward || 6, o.expType);
    var labels = o.labels || {};
    var roundToken = 0;

    // 문항기록: 화면이 o.track(문제)를 주면 그것(국어 받침 빙고는 VOCA 낱말 키), 없으면 g:<prefix>-<종류>
    function trackFor(p) {
      var t = typeof o.track === 'function' ? o.track(p) : null;
      if (t && typeof t.wrong === 'function' && typeof t.done === 'function') return t;
      return trackProblem(o.prefix, p.kind);
    }

    function startRound(extra) {
      roundToken += 1;
      var myToken = roundToken;
      area.replaceChildren();

      var card = ui.card(o.title || '🎯 수 빙고');
      var wrap = ui.el('div', 'mx-bingo-wrap');
      card.appendChild(wrap);
      area.appendChild(card);

      // makeBingo는 문제 배열, 또는 { problems, decoys }(decoys = 부르지 않는 함정 칩, 국어 받침 빙고)를 준다
      var made = o.makeBingo({ extra: Boolean(extra) });
      var problems = Array.isArray(made) ? made : (made && made.problems) || [];
      var decoys = (!Array.isArray(made) && made && Array.isArray(made.decoys)) ? made.decoys : [];
      var answers = [];
      for (var i = 0; i < problems.length; i += 1) answers.push(problems[i].answerText);
      for (var di = 0; di < decoys.length; di += 1) answers.push(decoys[di].text);

      var phase = 'place';
      var board = [null, null, null, null, null, null, null, null, null];
      var marked = [false, false, false, false, false, false, false, false, false];
      var filledCount = 0;
      var poppedCount = 0;
      var pickedChip = null;
      var chipItems = [];
      var cellBtns = [];
      var queue = [];
      var qIdx = 0;
      var wrongCount = 0;
      var tracker = { wrong: noop, done: noop };
      var prevLines = [];
      var locked = false;

      var guideEl = ui.guide(labels.place || '숫자를 골라 내 판에 놓아요');
      var bannerEl = ui.el('div', 'mx-bingo-banner', '');
      bannerEl.hidden = true;
      var callBar = ui.el('div', 'mx-bingo-call-bar');
      var callEl = ui.el('div', 'mx-bingo-call');
      var hearBtn = ui.button('🔊 다시 듣기', 'mx-btn mx-bingo-hear', function () {
        if (phase === 'play' && queue[qIdx]) say(speakProblem(queue[qIdx]));
      });
      callBar.appendChild(callEl);
      callBar.appendChild(hearBtn);
      callBar.hidden = true;

      var grid = ui.el('div', 'mx-bingo-grid');
      var hintEl = ui.el('div', 'mx-hint');
      hintEl.hidden = true;
      var chipsBox = ui.el('div', 'mx-bingo-chips');
      var autoBtn = ui.button('✨ 알아서 놓기', 'mx-btn primary mx-bingo-auto', handleAutoPlace);
      var endBox = ui.el('div', 'mx-bingo-end');
      endBox.hidden = true;

      wrap.appendChild(guideEl);
      wrap.appendChild(bannerEl);
      wrap.appendChild(callBar);
      wrap.appendChild(grid);
      wrap.appendChild(hintEl);
      wrap.appendChild(chipsBox);
      wrap.appendChild(autoBtn);
      wrap.appendChild(endBox);

      function clearGlow() {
        for (var k = 0; k < cellBtns.length; k += 1) cellBtns[k].classList.remove('mx-glow');
      }

      function showCurrentProblem() {
        var p = queue[qIdx];
        wrongCount = 0;
        clearGlow();
        ui.hint(hintEl, '');
        tracker = trackFor(p);
        ui.fill(callEl, p.call);
        say(speakProblem(p));
      }

      function enterPlayPhase() {
        phase = 'play';
        guideEl.hidden = true;
        chipsBox.hidden = true;
        autoBtn.hidden = true;
        ui.hint(hintEl, '');
        callBar.hidden = false;
        queue = autoPlace(problems);
        qIdx = 0;
        locked = false;
        showCurrentProblem();
      }

      function buildUnlockBox() {
        var lockedList = getLockedSounds();
        if (!lockedList.length) return null;
        var box = ui.el('div', 'mx-bingo-unlock');
        var msg = ui.el('p', 'mx-bingo-unlock-msg', '🎁 새 버튼 소리 하나를 골라 열어요!');
        var row = ui.el('div', 'mx-bingo-unlock-row');
        for (var j = 0; j < lockedList.length; j += 1) {
          (function (item) {
            var b = ui.button(item.label, 'mx-btn mx-bingo-unlock-btn', function () {
              global.MathSquishy.unlock(item.id);
              if (typeof global.MathSquishy.play === 'function') global.MathSquishy.play(item.id);
              msg.textContent = '열렸어요! 🫧 내 버튼에서 골라 써요';
              if (row.parentNode === box) box.removeChild(row);
            });
            row.appendChild(b);
          })(lockedList[j]);
        }
        box.appendChild(msg);
        box.appendChild(row);
        return box;
      }

      function finishRound() {
        phase = 'done';
        locked = true;
        clearGlow();
        callBar.hidden = true;
        ui.hint(hintEl, '');
        var doneNow = typeof ctx.isDone === 'function' ? ctx.isDone() : false;
        if (!extra && !doneNow && typeof ctx.complete === 'function') ctx.complete();
        if (typeof ctx.onRound === 'function') ctx.onRound(); // 오늘 이미 했어도 한 판을 마칠 때마다
        endBox.replaceChildren();
        endBox.appendChild(ui.doneBadge('빙고 완성! (' + poppedCount + '칸)'));
        // 함정 칩이 있던 판: 남은 함정 칸을 표시하고 바른 글자를 함께 보여 준다 (국어 받침 빙고 「달타 → 닳다」)
        if (decoys.length) {
          var notes = [];
          for (var dn = 0; dn < decoys.length; dn += 1) {
            notes.push(decoys[dn].text + ' → ' + decoys[dn].of);
            for (var dc = 0; dc < 9; dc += 1) {
              if (board[dc] === decoys[dn].text) cellBtns[dc].classList.add('is-decoy');
            }
          }
          endBox.appendChild(ui.guide('🙈 함정 칸: ' + notes.join(' · ')));
        }
        endBox.appendChild(cnt.view());
        var unlockBox = buildUnlockBox();
        if (unlockBox) endBox.appendChild(unlockBox);
        var actRow = ui.el('div', 'mx-bingo-actions');
        actRow.appendChild(ui.button('🔁 한 판 더', 'mx-btn primary', function () {
          startRound(true);
        }));
        if (typeof ctx.hasNext === 'function' && ctx.hasNext() && typeof ctx.goNext === 'function') {
          actRow.appendChild(ui.button('다음 관 ▶', 'mx-btn', function () { ctx.goNext(); }));
        }
        endBox.appendChild(actRow);
        endBox.hidden = false;
      }

      function placeInCell(idx, text) {
        board[idx] = text;
        filledCount += 1;
        ui.fill(cellBtns[idx], text);
        cellBtns[idx].classList.add('is-filled');
      }

      function handleAutoPlace() {
        if (phase !== 'place') return;
        var remTexts = [];
        var remCells = [];
        var k;
        for (k = 0; k < chipItems.length; k += 1) {
          if (!chipItems[k].used) {
            remTexts.push(chipItems[k].text);
            chipItems[k].used = true;
            if (chipItems[k].btn.parentNode) chipItems[k].btn.parentNode.removeChild(chipItems[k].btn);
          }
        }
        for (k = 0; k < 9; k += 1) {
          if (board[k] === null) remCells.push(k);
        }
        var mixed = autoPlace(remTexts);
        for (k = 0; k < remCells.length && k < mixed.length; k += 1) {
          placeInCell(remCells[k], mixed[k]);
        }
        pickedChip = null;
        if (filledCount >= 9) enterPlayPhase();
      }

      function handleCellClick(idx) {
        if (phase === 'place') {
          if (board[idx] !== null) return;
          if (!pickedChip) {
            ui.hint(hintEl, labels.pickFirst || '먼저 아래 숫자를 골라요');
            return;
          }
          placeInCell(idx, pickedChip.text);
          pickedChip.used = true;
          if (pickedChip.btn.parentNode) pickedChip.btn.parentNode.removeChild(pickedChip.btn);
          pickedChip = null;
          ui.hint(hintEl, '');
          if (filledCount >= 9) enterPlayPhase();
          return;
        }
        if (phase !== 'play' || locked || marked[idx]) return;

        var cur = queue[qIdx];
        var cell = cellBtns[idx];
        if (board[idx] === cur.answerText) {
          marked[idx] = true;
          poppedCount += 1;
          cell.classList.remove('mx-glow');
          cell.classList.remove('is-shake');
          cell.classList.add('is-popped');
          cell.disabled = true;
          ui.hint(hintEl, '');
          praise();
          tracker.done();
          if (extra) cnt.add();
          // 이 낱말의 함정 칸은 함께 닫혀 줄에 들어간다 (국어 받침 빙고: 함정이 3줄을 막지 않게, 바른 글자를 바로 보여 줌)
          var closed = [];
          for (var dj = 0; dj < decoys.length; dj += 1) {
            if (decoys[dj].of !== cur.answerText) continue;
            for (var dk = 0; dk < 9; dk += 1) {
              if (board[dk] === decoys[dj].text && !marked[dk]) {
                marked[dk] = true;
                cellBtns[dk].classList.remove('mx-glow');
                cellBtns[dk].classList.add('is-decoy');
                cellBtns[dk].disabled = true;
                closed.push(decoys[dj].text + ' → ' + decoys[dj].of);
              }
            }
          }
          if (closed.length) ui.hint(hintEl, '🙈 함정 칸 닫힘: ' + closed.join(' · '));

          var lines = completedLines(marked);
          if (lines.length > prevLines.length) {
            for (var li = 0; li < lines.length; li += 1) {
              var lineIdx = lines[li];
              if (prevLines.indexOf(lineIdx) === -1) {
                var cells = LINES[lineIdx];
                for (var ci = 0; ci < cells.length; ci += 1) {
                  cellBtns[cells[ci]].classList.add('is-line');
                }
              }
            }
            prevLines = lines;
            var msg = '빙고 ' + lines.length + '줄!';
            bannerEl.textContent = msg;
            bannerEl.hidden = false;
            say(msg);
          }

          locked = true;
          setTimeout(function () {
            if (myToken !== roundToken) return;
            if (isRoundOver(marked) || qIdx + 1 >= queue.length) {
              finishRound();
            } else {
              qIdx += 1;
              locked = false;
              showCurrentProblem();
            }
          }, 600);
          return;
        }

        // 오답: 에러리스(흔들림 + 노란 안내, 두 번째 오답에 정답 칸 반짝임)
        cell.classList.remove('is-shake');
        cell.classList.add('is-shake');
        if (cell._mxShakeTimer) clearTimeout(cell._mxShakeTimer);
        cell._mxShakeTimer = setTimeout(function () {
          cell.classList.remove('is-shake');
        }, 400);
        encourage();
        tracker.wrong(board[idx]);
        // o.wrongHint(문제, 누른 칸 글자)를 주면 그 안내를 보이고 읽어 준다 (국어 받침 빙고 함정 칸)
        var custom = typeof o.wrongHint === 'function' ? o.wrongHint(cur, board[idx]) : '';
        if (custom) {
          ui.hint(hintEl, custom);
          say(custom);
        } else {
          ui.hint(hintEl, '다시 계산해 볼까요? 🔊로 다시 들을 수 있어요');
        }
        wrongCount += 1;
        if (wrongCount >= 2) {
          for (var c = 0; c < 9; c += 1) {
            if (board[c] === cur.answerText && !marked[c]) {
              cellBtns[c].classList.add('mx-glow');
              break;
            }
          }
        }
      }

      // 3×3 판 칸 생성
      for (var cIdx = 0; cIdx < 9; cIdx += 1) {
        (function (index) {
          var cell = ui.button('', 'mx-btn mx-bingo-cell', function () {
            handleCellClick(index);
          });
          if (index === 0 || index === 2 || index === 6 || index === 8) cell.classList.add('mx-key-alt');
          cellBtns.push(cell);
          grid.appendChild(cell);
        })(cIdx);
      }

      // 섞은 답 칩 9개 생성
      var shuffledAnswers = autoPlace(answers);
      for (var aIdx = 0; aIdx < shuffledAnswers.length; aIdx += 1) {
        (function (text) {
          var item = { text: text, used: false, btn: null };
          item.btn = ui.button(text, 'mx-btn mx-bingo-chip', function () {
            if (phase !== 'place' || item.used) return;
            for (var m = 0; m < chipItems.length; m += 1) {
              chipItems[m].btn.classList.remove('is-picked');
            }
            item.btn.classList.add('is-picked');
            pickedChip = item;
            ui.hint(hintEl, '');
          });
          chipItems.push(item);
          chipsBox.appendChild(item.btn);
        })(shuffledAnswers[aIdx]);
      }
    }

    var firstExtra = typeof ctx.isDone === 'function' ? Boolean(ctx.isDone()) : false;
    startRound(firstExtra);
  }

  function safeCall(fnName, arg) {
    var fn = global[fnName];
    if (typeof fn !== 'function') return;
    try {
      fn(arg);
    } catch (e) {}
  }

  // 탐험관 틀이 없는 화면용 작은 ctx (1학년 10 빙고·국어 받침 빙고)
  // o.keyPrefix: 첫 판 보상 키 앞부분 → '{keyPrefix}_{아이}_{로컬 날짜}', o.expType: 보상 경험치 종류(기본 'math')
  function makeCtx(o) {
    var opt = o || {};
    var expType = opt.expType || 'math';
    var say = function (text) { safeCall('speakFairyTTS', text); };
    var praise = function () { safeCall('fairyPraise'); };
    var encourage = function () { safeCall('fairyEncourage'); };
    var ui = global.MathExplorer.makeUi(say, praise, encourage);

    function doneKey() {
      var child = global.currentChild || 'minsu';
      var dateKey = global.MathExplorer && typeof global.MathExplorer.localDateKey === 'function'
        ? global.MathExplorer.localDateKey()
        : '';
      return opt.keyPrefix + '_' + child + '_' + dateKey;
    }

    function isDone() {
      try {
        return Boolean(global.localStorage.getItem(doneKey()));
      } catch (e) {
        return false;
      }
    }

    function complete() {
      if (isDone()) return;
      if (typeof global.grantRewardAndShowUI === 'function') {
        try {
          var res = global.grantRewardAndShowUI(1, false, expType);
          if (res && typeof res.catch === 'function') res.catch(noop);
        } catch (e) {}
      }
      try {
        global.localStorage.setItem(doneKey(), '1');
      } catch (e) {}
    }

    return {
      ui: ui,
      say: say,
      praise: praise,
      encourage: encourage,
      complete: complete,
      isDone: isDone,
      hasNext: function () { return false; },
      goNext: noop
    };
  }

  global.MathBingo = {
    makeCtx: makeCtx,
    LINES: LINES,
    completedLines: completedLines,
    autoPlace: autoPlace,
    isRoundOver: isRoundOver,
    render: render
  };
})(typeof window !== 'undefined' ? window : globalThis);
