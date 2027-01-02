// 초안: 안티그래비티 Neon, 검토: Claude
// 수학 탐험관 「✍️ 혼자 풀기」 공용 부품 (MathSolo, docs/math_solo_spec.md)
(function (global) {
  'use strict';

  var P = global.MathSoloProblems;
  var PREFIX = { add3: 'add3', mul3: 'mul3', divide3: 'div3', time2: 'time2', mul32: 'mul32' };

  function soloMap() { return (global.VacationRecord && global.VacationRecord.SOLO) || {}; }
  function isMinsu() { return (global.currentChild || 'minsu') === 'minsu'; }
  function isTarget(key, idx) { return isMinsu() && typeof idx === 'number' && soloMap()[key] === idx + 1; }

  var active = null, cardState = null;
  var localDone = {}, localOpened = {};
  var urlChecked = false, wantAutoOpen = false, synced = false;

  function show(node, block) {
    if (node && typeof node.scrollIntoView === 'function') node.scrollIntoView({ behavior: 'smooth', block: block || 'nearest' });
  }
  // 부모가 풀어 본 것이 아이의 이어 풀기를 바꾸지 않게 열쇠를 나눈다
  function storeKey(key, idx) {
    var parent = global.VacationRecord && global.VacationRecord.isParent && global.VacationRecord.isParent();
    return 'math_solo_' + key + '_' + idx + (parent ? '_parent' : '_minsu');
  }
  function loadSaved(key, idx) {
    try {
      var d = JSON.parse(global.localStorage.getItem(storeKey(key, idx)));
      if (d && Array.isArray(d.ok) && d.ok.length === 3) {
        var arr = [Boolean(d.ok[0]), Boolean(d.ok[1]), Boolean(d.ok[2])];
        if (!arr[0] || !arr[1] || !arr[2]) return arr;
      }
    } catch (e) {}
    return [false, false, false];
  }
  function saveProgress(key, idx, ok) {
    try { global.localStorage.setItem(storeKey(key, idx), JSON.stringify({ ok: ok })); } catch (e) {}
  }
  function clearSaved(key, idx) {
    try { global.localStorage.removeItem(storeKey(key, idx)); } catch (e) {}
  }

  function statusOf(key, idx, ctx) {
    var vr = global.VacationRecord;
    var rec = vr && typeof vr.local === 'function' ? vr.local('minsu') : null;
    var info = vr && typeof vr.soloOf === 'function' ? vr.soloOf(rec, key, idx) : null;
    var k = key + ':' + idx;
    var practiced = Boolean((info && info.practice) || localOpened[k] || (ctx && ctx.progress && ctx.progress.isLabDone(idx)));
    var passed = Boolean((info && info.solo) || localDone[k]);
    return { practiced: practiced, passed: passed, info: info };
  }

  function badge(key, idx) {
    if (!isTarget(key, idx)) return '';
    var st = statusOf(key, idx, null);
    if (st.passed) return '';
    if (st.info && st.info.owed) return st.info.done ? '✅✍️' : '🌱';
    return localOpened[key + ':' + idx] ? '🌱' : '';
  }

  function startTracker(key, kind) {
    var log = global.LearningLog;
    var name = (PREFIX[key] || key) + '-solo-' + kind;
    var k = log && typeof log.keyFor === 'function' ? log.keyFor('g', name) : null;
    if (!log || !k || typeof log.question !== 'function') return null;
    return log.question({ subject: '수학', key: k });
  }

  function finishTracker(sess) {
    if (sess && sess.tracker && !sess.trackerDone) {
      sess.trackerDone = true;
      sess.tracker.done();
    }
  }

  function leave() {
    wantAutoOpen = false;
    if (global.CalcMemo) global.CalcMemo.close();
    if (active) {
      if (active.timer) clearTimeout(active.timer);
      if (active.hadWrong) finishTracker(active);
      active = null;
    }
    cardState = null;
  }

  // 종이로 뽑아 푸는 길 (수학 문제 인쇄방, docs/math_solo_spec.md §10)
  function paperLink(ui, key) {
    var link = ui.el('a', 'mx-btn', '🖨️ 종이로 뽑기');
    link.href = 'print_math.html?unit=' + key;
    return link;
  }

  function renderCard(card, container, ctx, key, idx) {
    var ui = ctx.ui;
    var st = statusOf(key, idx, ctx);
    card.replaceChildren();
    card.appendChild(ui.el('h3', 'ms-card-title', '✍️ 혼자 풀기'));
    if (st.passed) {
      card.appendChild(ui.el('p', 'ms-note', '✅ 혼자 풀기까지 마쳤어요.'));
      var r1 = ui.el('div', 'mx-btn-row');
      r1.appendChild(ui.button('다시 풀어 보기', 'mx-btn', function () { startSolo(container, ctx, key, idx, true); }));
      r1.appendChild(paperLink(ui, key));
      card.appendChild(r1);
    } else if (st.practiced) {
      card.appendChild(ui.el('p', 'ms-note', '보기 없이 세 문제를 혼자 힘으로 풀어 봐요.'));
      var r2 = ui.el('div', 'mx-btn-row');
      r2.appendChild(ui.button('✍️ 혼자 풀기 시작', 'mx-btn primary', function () { startSolo(container, ctx, key, idx, false); }));
      r2.appendChild(paperLink(ui, key));
      card.appendChild(r2);
    } else {
      card.appendChild(ui.el('p', 'ms-note', '연습 한 판을 마치면 열려요.'));
    }
  }

  function renderDone(sess) {
    var ui = sess.ctx.ui;
    sess.container.replaceChildren();
    var card = ui.el('section', 'mx-card ms-card');
    card.appendChild(ui.el('h3', 'ms-card-title', '🎉 혼자 힘으로 다 풀었어요!'));
    card.appendChild(ui.el('p', 'ms-note', sess.replay ? '다시 한 번 끝까지 잘 풀었어요.' : '이 관을 끝까지 마쳤어요.'));
    var row = ui.el('div', 'mx-btn-row');
    if (sess.ctx.hasNext && sess.ctx.hasNext() && sess.ctx.goNext) {
      row.appendChild(ui.button('다음 관 ▶', 'mx-btn primary', function () { sess.ctx.goNext(); }));
    }
    row.appendChild(ui.button('관으로 돌아가기', 'mx-btn', function () { sess.ctx.redraw(); }));
    card.appendChild(row);
    sess.container.appendChild(card);
    active = null;
  }

  function pass(sess) {
    localDone[sess.key + ':' + sess.idx] = true;
    clearSaved(sess.key, sess.idx);
    if (global.VacationRecord && typeof global.VacationRecord.mark === 'function') {
      // 연습 칸이 비어 있으면(예전에 이 기기에서만 마쳤거나 부모가 끈 때) 함께 적는다. 이미 있으면 처음 날짜가 남는다
      global.VacationRecord.mark([{ g: 'm', c: sess.key, i: sess.idx }, { g: 'm', c: 'solo_' + sess.key, i: sess.idx }]);
    }
    if (sess.ctx.refresh) sess.ctx.refresh();
  }

  // 막혔을 때: 쉬운 관으로 가는 길. 돌아올 자리는 이 탭에만 적어 둔다 (돌아가기 단추는 math_explorer-ladder.js backLink)
  function helpBox(sess) {
    var ui = sess.ctx.ui;
    var box = ui.el('div', 'ms-help');
    box.appendChild(ui.el('p', 'ms-line', '🧩 먼저 이걸 해 보면 쉬워져요. 하고 나서 다시 돌아와요.'));
    P.helpOf(sess.key, sess.slot).forEach(function (x) {
      box.appendChild(ui.button(x.label + ' ▶', 'mx-btn', function () {
        var back = (global.location.pathname || '').split('/').pop() + '?tab=' + (sess.idx + 1) + '&solo=1';
        try { global.sessionStorage.setItem('math_solo_back', JSON.stringify({ to: x.file, href: back })); } catch (e) {}
        // 기기의 뒤로 가기로도 혼자 풀기로 돌아온다
        if (global.history && global.history.replaceState) global.history.replaceState(null, '', back);
        leave();
        global.location.href = x.href;
      }));
    });
    return box;
  }

  function renderProblem(sess) {
    var ui = sess.ctx.ui;
    var prob = sess.problems[sess.slot];
    sess.tracker = startTracker(sess.key, prob.kind);
    sess.trackerDone = false;
    sess.hadWrong = false;
    sess.tries = 0;
    sess.lastWrong = '';
    sess.locked = false;
    sess.advancing = false;

    sess.container.replaceChildren();
    var card = ui.el('section', 'mx-card ms-card');
    var head = ui.el('div', 'ms-head');
    head.appendChild(ui.el('span', 'ms-count', (sess.slot + 1) + '/3'));
    var dots = ui.el('div', 'ms-dots');
    var dotEls = [], i;
    for (i = 0; i < 3; i += 1) {
      var d = ui.el('span', sess.ok[i] ? 'ms-dot is-ok' : 'ms-dot');
      dots.appendChild(d);
      dotEls.push(d);
    }
    head.appendChild(dots);
    head.appendChild(ui.button('오늘은 여기까지', 'mx-btn ms-quit', function () {
      var c = sess.ctx;
      leave();
      c.redraw();
    }));
    card.appendChild(head);
    var tip = ui.el('div', 'ms-tip');
    tip.appendChild(ui.el('span', '', '공책에 풀고 답을 써요.'));
    tip.appendChild(ui.button('🔊 읽어 주기', 'mx-btn', function () { sess.ctx.say(prob.speak); }));
    card.appendChild(tip);
    if (prob.note) card.appendChild(ui.el('p', 'ms-note', prob.note));
    card.appendChild(ui.el('p', 'ms-question', prob.question));
    var fieldsBox = ui.el('div', 'ms-fields');
    var inputs = [];
    function onSubmit() {
      if (sess.locked || sess.advancing || active !== sess) return;
      var raw = inputs.map(function (el) { return el.value; });
      var res = P.check(prob, raw);
      if (res.empty >= 0) {
        msgEl.textContent = '빈 칸에 숫자를 써 주세요.';
        msgEl.hidden = false;
        if (inputs[res.empty]) inputs[res.empty].focus();
        return;
      }
      var cleaned = raw.map(P.cleanDigits);
      if (res.ok) {
        sess.advancing = true;
        finishTracker(sess);
        sess.ok[sess.slot] = true;
        dotEls[sess.slot].classList.add('is-ok');
        var next = sess.ok.indexOf(false);
        if (!sess.replay) {
          if (next === -1) pass(sess); // 바로 나가도 통과가 남게 기다리지 않고 적는다
          else saveProgress(sess.key, sess.idx, sess.ok);
        }
        if (next !== -1 && global.AnswerFocus && typeof global.AnswerFocus.hold === 'function') global.AnswerFocus.hold(); // 칸을 잠그기 전에 맡아야 폰 자판이 안 내려간다
        inputs.forEach(function (el) { el.disabled = true; });
        submitBtn.disabled = true;
        msgEl.textContent = '잘 풀었어요!';
        msgEl.hidden = false;
        sess.ctx.praise();
        sess.timer = setTimeout(function () {
          if (active !== sess) return;
          if (next === -1) {
            if (sess.ctx.finale) sess.ctx.finale();
            renderDone(sess);
          } else {
            sess.slot = next;
            renderProblem(sess);
          }
        }, 900);
        return;
      }
      var attempt = cleaned.join('|');
      if (sess.hadWrong && attempt === sess.lastWrong) {
        msgEl.textContent = '방금 쓴 답과 같아요. 숫자를 고친 뒤 다시 눌러 볼까요?';
        msgEl.hidden = false;
        return;
      }
      sess.tries += 1;
      sess.hadWrong = true;
      sess.lastWrong = attempt;
      if (sess.tracker && !sess.trackerDone) sess.tracker.wrong(P.formatWrong(prob, cleaned));
      if (sess.tries === 1) {
        msgEl.textContent = '아직 아니에요. 공책의 계산을 한 번만 더 살펴볼까요?';
        msgEl.hidden = false;
        show(actRow);
        return;
      }
      sess.locked = true;
      inputs.forEach(function (el) { el.disabled = true; });
      submitBtn.hidden = true;
      if (sess.tracker && !sess.trackerDone) {
        sess.trackerDone = true;
        sess.tracker.hint();
        sess.tracker.done();
      }
      sess.seenKeys[sess.slot].push(prob.answerKey);
      sess.solveCount[sess.slot] += 1;
      msgEl.hidden = true;
      solveEl.replaceChildren();
      prob.explain.forEach(function (line) { solveEl.appendChild(ui.el('p', 'ms-line', line)); });
      if (sess.solveCount[sess.slot] >= 2) {
        solveEl.appendChild(ui.el('p', 'ms-line', '오늘은 여기까지 하고 연습을 한 판 더 해 봐도 좋아요.'));
      }
      solveEl.hidden = false;
      stuckBtn.hidden = true;
      if (!helpEl.hidden) helpEl.hidden = true;
      solveEl.appendChild(helpBox(sess));
      actRow.appendChild(ui.button('새 문제 풀기', 'mx-btn primary', function () {
        if (active !== sess) return;
        var avoid = sess.seenKeys[sess.slot].slice();
        for (var j = 0; j < 3; j += 1) {
          if (j !== sess.slot) avoid.push(sess.problems[j].answerKey);
        }
        sess.problems[sess.slot] = P.makeOne(sess.key, sess.slot, avoid);
        renderProblem(sess);
        show(sess.container, 'start');
      }));
      show(actRow);
    }

    prob.fields.forEach(function (f, fi) {
      var wrap = ui.el('span', 'ms-field');
      if (f.before) wrap.appendChild(ui.el('span', 'ms-unit', f.before));
      var inp = ui.el('input', 'ms-input');
      inp.type = 'text';
      inp.inputMode = 'numeric';
      inp.autocomplete = 'off';
      inp.maxLength = 4;
      inp.setAttribute('data-answer-input', '');
      inp.setAttribute('aria-label', f.after ? f.after + ' 앞 답 칸' : (fi + 1) + '번 답 칸');
      inp.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        var nextEmpty = -1, k;
        for (k = fi + 1; k < inputs.length; k += 1) {
          if (P.cleanDigits(inputs[k].value) === '') { nextEmpty = k; break; }
        }
        if (nextEmpty < 0) {
          for (k = 0; k < fi; k += 1) {
            if (P.cleanDigits(inputs[k].value) === '') { nextEmpty = k; break; }
          }
        }
        if (nextEmpty >= 0) inputs[nextEmpty].focus();
        else onSubmit();
      });
      inputs.push(inp);
      wrap.appendChild(inp);
      if (f.after) wrap.appendChild(ui.el('span', 'ms-unit', f.after));
      fieldsBox.appendChild(wrap);
    });
    card.appendChild(fieldsBox);

    var msgEl = ui.el('p', 'ms-msg');
    msgEl.hidden = true;
    card.appendChild(msgEl);
    var solveEl = ui.el('div', 'ms-solve');
    solveEl.hidden = true;
    card.appendChild(solveEl);
    var actRow = ui.el('div', 'mx-btn-row');
    var submitBtn = ui.button('다 풀었어요', 'mx-btn primary', onSubmit);
    actRow.appendChild(submitBtn);
    if (global.CalcMemo) {
      actRow.appendChild(ui.button('📝 계산 연습장', 'mx-btn', function () {
        global.CalcMemo.open({ about: (prob.note ? prob.note + ' ' : '') + prob.question });
      }));
    }
    var stuckBtn = ui.button('🧩 막혔어요', 'mx-btn', function () {
      if (sess.advancing) return;
      if (sess.tracker && !sess.trackerDone) sess.tracker.hint();
      stuckBtn.hidden = true;
      helpEl.hidden = false;
      show(helpEl);
    });
    actRow.appendChild(stuckBtn);
    var helpEl = helpBox(sess);
    helpEl.hidden = true;
    card.appendChild(actRow);
    card.appendChild(helpEl);
    sess.container.appendChild(card);
  }

  function startSolo(container, ctx, key, idx, replay) {
    try { global.sessionStorage.removeItem('math_solo_back'); } catch (e) {}
    wantAutoOpen = false;
    var ok = replay ? [false, false, false] : loadSaved(key, idx);
    var first = ok.indexOf(false);
    active = {
      container: container, ctx: ctx, key: key, idx: idx, replay: Boolean(replay),
      ok: ok, slot: first >= 0 ? first : 0, problems: P.makeSet(key),
      seenKeys: [[], [], []], solveCount: [0, 0, 0], timer: null
    };
    renderProblem(active);
    show(container, 'start');
  }

  function opened(key, idx) {
    if (!isTarget(key, idx)) return;
    localOpened[key + ':' + idx] = true;
    if (!cardState || cardState.key !== key || cardState.idx !== idx || active) return;
    if (cardState.ctx.refresh) cardState.ctx.refresh();
    renderCard(cardState.card, cardState.container, cardState.ctx, key, idx);
    show(cardState.card);
  }

  function readUrlSolo() {
    var loc = global.location;
    var USP = global.URLSearchParams || (typeof URLSearchParams === 'function' ? URLSearchParams : null);
    if (!loc || !loc.search || !USP) return false;
    try {
      var sp = new USP(loc.search);
      if (sp.get('solo') !== '1') return false;
      sp.delete('solo');
      if (global.history && typeof global.history.replaceState === 'function') {
        var qs = sp.toString();
        global.history.replaceState(null, '', (loc.pathname || '') + (qs ? '?' + qs : '') + (loc.hash || ''));
      }
      return true;
    } catch (e) { return false; }
  }

  function attach(container, ctx, key, idx) {
    if (!isTarget(key, idx)) return;
    if (!urlChecked) {
      urlChecked = true;
      wantAutoOpen = readUrlSolo();
    }
    var card = ctx.ui.el('section', 'mx-card ms-card');
    cardState = { card: card, container: container, ctx: ctx, key: key, idx: idx };
    renderCard(card, container, ctx, key, idx);
    container.appendChild(card);

    var st = statusOf(key, idx, ctx);
    if (wantAutoOpen && st.practiced) {
      wantAutoOpen = false;
      startSolo(container, ctx, key, idx, st.passed);
    }

    // 기록을 기다리는 사이 아이가 연습을 시작했으면 화면을 바꾸지 않는다
    if (wantAutoOpen) container.addEventListener('pointerdown', function () { wantAutoOpen = false; });

    if (!synced && global.VacationRecord && typeof global.VacationRecord.sync === 'function') {
      synced = true;
      Promise.resolve(global.VacationRecord.sync('minsu')).then(function () {
        if (!cardState || cardState.key !== key || cardState.idx !== idx) return;
        if (cardState.ctx.refresh) cardState.ctx.refresh();
        if (active) return;
        renderCard(cardState.card, cardState.container, cardState.ctx, key, idx);
        var nextSt = statusOf(key, idx, cardState.ctx);
        if (wantAutoOpen && nextSt.practiced) {
          wantAutoOpen = false;
          startSolo(cardState.container, cardState.ctx, key, idx, nextSt.passed);
        }
      }, function () {});
    }
  }

  global.MathSolo = {
    makeSet: P.makeSet, makeOne: P.makeOne, check: P.check, isTarget: isTarget,
    attach: attach, opened: opened, badge: badge, leave: leave
  };
})(typeof window !== 'undefined' ? window : globalThis);
