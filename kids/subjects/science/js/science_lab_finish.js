/**
 * 🧪 과학 실험실 마침 부품 (science_lab_finish.js) — 전역 window.ScienceLabFinish
 * 실험실의 「맞힘 → 진짜 보석 지급(1회) → 문항 기록」을 한 벌로 모은다. 명세: docs/interactive_phase1_spec.md §2
 * - 지급은 notion-helper.js 파사드의 grantRewardAndShowUI, 기록은 LearningLog. 둘 다 늦게 실려도 된다.
 * - notion-helper.js보다 먼저 싣는다(과목 이름을 먼저 정함).
 */
(function (root) {
  'use strict';

  var ADULTS = ['아빠', '엄마', '어른', 'admin']; // kids/core 부모 이름 목록과 같은 값
  var WAIT_MS = 5000;
  var STEP_MS = 100;
  var running = {}; // 같은 화면에서 두 번 눌러도 한 번만 지급

  if (!root.currentSubject) root.currentSubject = '과학';

  function read(key) {
    try { return root.localStorage.getItem(key); } catch (e) { return null; }
  }

  // 3·4단원 이름은 science.html의 ✅가 읽으므로 바꾸지 않는다. 민서가 눌러 본 것은 민수 몫을 잠그지 않게 따로 둔다.
  function lockKey(labId) {
    var id = String(labId || '');
    var base = /^u(?:[24]|\d{2}_\d)_/.test(id) ? id : 'u3_' + id; // u61_1_ = 6-1 1단원
    return 'minmin_sci_' + base + '_cleared' + (read('currentUser') === 'daughter' ? '_daughter' : '');
  }

  function isCleared(labId) { return read(lockKey(labId)) === 'true'; }

  function call(name) {
    if (typeof root[name] !== 'function') return false;
    try { root[name](); } catch (e) { /* 소리 오류는 학습을 멈추지 않는다 */ }
    return true;
  }

  // 문항 하나. LearningLog는 답을 처음 누를 때 찾는다(파사드가 늦게 실려도 기록됨).
  // 열 때 이미 마친 실험실이면 기록하지 않는다(정답이 미리 보임).
  function open(opts) {
    var o = opts || {};
    var replay = isCleared(o.labId);
    var item = null;
    function tracker() {
      if (!item && !replay && root.LearningLog && typeof root.LearningLog.question === 'function') {
        item = root.LearningLog.question({ subject: '과학', key: 's:sci-lab-' + o.labId + ':' + (o.part || 0) });
      }
      return item;
    }
    return {
      wrong: function (text) {
        var t = tracker();
        if (t) t.wrong(text);
        call('fairyEncourage');
      },
      right: function () {
        var t = tracker();
        if (t) t.done();
      }
    };
  }

  function blocked(labId) {
    if (ADULTS.indexOf(read('currentUserName')) !== -1) return 'parent';
    if (isCleared(labId)) return 'again';
    var who = read('currentUser');
    return who === 'son' || who === 'daughter' ? '' : 'guest'; // 보상 엔진은 son이 아니면 모두 민서로 친다
  }

  function waitForGrant(left) {
    if (typeof root.grantRewardAndShowUI === 'function') return Promise.resolve(true);
    if (left <= 0) return Promise.resolve(false);
    return new Promise(function (done) {
      root.setTimeout(function () { done(waitForGrant(left - STEP_MS)); }, STEP_MS);
    });
  }

  function pay(labId, gems) {
    var stop = blocked(labId);
    if (stop) return Promise.resolve(stop);
    return waitForGrant(WAIT_MS).then(function (ready) {
      // 기다리는 사이 다른 탭에서 마쳤거나 사람이 바뀌었을 수 있다
      var again = blocked(labId);
      if (again) return again;
      if (!ready) return 'retry';
      var key = lockKey(labId);
      try { root.localStorage.setItem(key, 'true'); } catch (e) { return 'retry'; }
      return Promise.resolve(root.grantRewardAndShowUI(gems, false)).catch(function () { return false; }).then(function (ok) {
        // 거짓이어도 지급 모듈이 있으면 상한이거나 대기열에 들어간 것이라 그대로 둔다
        if (ok || root.MinminRewardGrant) return 'first';
        try { root.localStorage.removeItem(key); } catch (e) { /* 다음에 다시 */ }
        return 'retry';
      });
    });
  }

  // → Promise<'first'|'again'|'guest'|'parent'|'retry'> (거절하지 않음)
  function finish(opts) {
    var o = opts || {};
    if (running[o.labId]) return running[o.labId];
    var job = pay(o.labId, o.gems).catch(function () { return 'retry'; }).then(function (result) {
      delete running[o.labId];
      if (result === 'first') call('fairyReward');
      if (root.LearningLog && typeof root.LearningLog.flush === 'function') {
        Promise.resolve(root.LearningLog.flush()).catch(function () {});
      }
      return result;
    });
    running[o.labId] = job;
    return job;
  }

  var NOTES = { first: '이 실험실을 마쳤어요 ✅', retry: '보석은 인터넷이 될 때 다시 풀면 들어와요.' };
  function noteText(result) { return NOTES[result] || ''; }

  // 결과가 오면 해설 글 아래에 한 줄 덧붙인다
  function finishWithNote(opts, box) {
    return finish(opts).then(function (result) {
      var text = noteText(result);
      if (text && box) {
        var line = root.document.createElement('div');
        line.style.marginTop = '8px';
        line.style.fontWeight = 'bold';
        line.textContent = text;
        box.appendChild(line);
      }
      return result;
    });
  }

  function paint(node, bg, color) {
    node.style.background = bg;
    node.style.color = color;
  }

  /**
   * 2단원 「한 문장 완성」 퀴즈 (구름·바람·이슬안개·습도): #blank1·#quizMsg·.option-chip
   * cfg: { labId, gems, answer, slot(빈칸에 넣을 글), explain, hint, chime(요정이 없을 때 소리) }
   */
  function blankQuiz(cfg) {
    var doc = root.document;
    var slot = doc.getElementById('blank1');
    var msg = doc.getElementById('quizMsg');
    var chips = Array.prototype.slice.call(doc.querySelectorAll('.quiz-options-row .option-chip'));
    var q = open({ labId: cfg.labId });
    var solved = false;

    function off(chip) {
      chip.style.opacity = '0.4';
      chip.style.pointerEvents = 'none';
      chip.setAttribute('aria-disabled', 'true');
    }
    function chipOf(ans) {
      return chips.filter(function (c) { return String(c.getAttribute('onclick')).indexOf("'" + ans + "'") !== -1; })[0];
    }
    function say(bg, color, html) {
      msg.style.display = 'block';
      paint(msg, bg, color);
      msg.innerHTML = html;
    }

    return {
      select: function (ans) {
        if (solved) return;
        if (ans !== cfg.answer) {
          var chip = chipOf(ans);
          if (chip) off(chip);
          slot.textContent = '다시 생각하기 💡';
          paint(slot, '#854d0e', '#fef08a');
          say('#78350f', '#fde68a', '💡 <b>힌트</b>: ' + cfg.hint);
          q.wrong(ans);
          return;
        }
        solved = true;
        chips.forEach(function (c) { c.style.pointerEvents = 'none'; });
        slot.textContent = cfg.slot;
        paint(slot, '#0284c7', 'white');
        say('#065f46', '#a7f3d0', '🎉 <b>정답이에요!</b> ' + cfg.explain);
        if (!call('fairyPraise') && cfg.chime) cfg.chime();
        q.right();
        finishWithNote({ labId: cfg.labId, gems: cfg.gems }, msg);
      },
      clear: function () {
        if (solved) return;
        slot.textContent = '[ ❓ 선택 ]';
        paint(slot, '#1e3a66', '#38bdf8');
        msg.style.display = 'none';
      }
    };
  }

  root.ScienceLabFinish = {
    open: open,
    finish: finish,
    finishWithNote: finishWithNote,
    noteText: noteText,
    isCleared: isCleared,
    lockKey: lockKey,
    blankQuiz: blankQuiz
  };
})(typeof window !== 'undefined' ? window : globalThis);
