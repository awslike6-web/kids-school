// 초안: 안티그래비티 Neon, 검토: Claude
// 수학 탐험관 「✍️ 혼자 풀기」 공용 부품 (MathSolo, docs/math_solo_spec.md)
(function (global) {
  'use strict';

  var MINUS = '\u2212';
  var TIMES = '\u00D7';
  var DIV = '\u00F7';
  var PREFIX = { add3: 'add3', mul3: 'mul3', divide3: 'div3', time2: 'time2', mul32: 'mul32' };

  var ADD_STORIES = [
    { unit: '장', make: function (a, b) { return ['색종이가 ' + a + '장 있었어요. ' + b + '장을 썼어요.', '남은 색종이는 몇 장일까요?']; } },
    { unit: '개', make: function (a, b) { return ['구슬이 ' + a + '개 있었어요. ' + b + '개를 친구에게 주었어요.', '남은 구슬은 몇 개일까요?']; } },
    { unit: '권', make: function (a, b) { return ['도서관에 책이 ' + a + '권 있었어요. ' + b + '권을 빌려 갔어요.', '남은 책은 몇 권일까요?']; } }
  ];
  var MUL_STORIES = [
    { unit: '개', make: function (a, b) { return ['귤이 한 상자에 ' + a + '개씩 있어요.', b + '상자에는 모두 몇 개일까요?']; } },
    { unit: '개', make: function (a, b) { return ['사탕이 한 봉지에 ' + a + '개씩 있어요.', b + '봉지에는 모두 몇 개일까요?']; } },
    { unit: '장', make: function (a, b) { return ['색종이가 한 묶음에 ' + a + '장씩 있어요.', b + '묶음에는 모두 몇 장일까요?']; } }
  ];
  var MUL32_STORIES = [
    { unit: '명', make: function (a, b) { return ['한 반에 학생이 ' + a + '명씩 있어요.', b + '반에는 모두 몇 명일까요?']; } },
    { unit: '쪽', make: function (a, b) { return ['책을 하루에 ' + a + '쪽씩 읽어요.', b + '일 동안 모두 몇 쪽을 읽을까요?']; } },
    { unit: '장', make: function (a, b) { return ['색종이가 한 묶음에 ' + a + '장씩 있어요.', b + '묶음에는 모두 몇 장일까요?']; } }
  ];

  function rand(rng) { return typeof rng === 'function' ? rng() : Math.random(); }
  function pick(list, rng) {
    var i = Math.floor(rand(rng) * list.length);
    return list[i < 0 ? 0 : (i >= list.length ? list.length - 1 : i)];
  }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function toSpeak(s) {
    return String(s || '')
      .replace(/\u2212/g, ' 빼기 ')
      .replace(/\u00D7/g, ' 곱하기 ')
      .replace(/\u00F7/g, ' 나누기 ')
      .replace(/\s+/g, ' ')
      .replace(/^\s+|\s+$/g, '');
  }
  function cleanDigits(v) { return String(v === undefined || v === null ? '' : v).replace(/[^0-9]/g, ''); }
  function soloMap() { return (global.VacationRecord && global.VacationRecord.SOLO) || {}; }
  function isMinsu() { return (global.currentChild || 'minsu') === 'minsu'; }
  function isTarget(key, idx) { return isMinsu() && typeof idx === 'number' && soloMap()[key] === idx + 1; }

  function subExplain(a, b, ans) {
    var ao = a % 10, at = Math.floor(a / 10) % 10, ah = Math.floor(a / 100);
    var bo = b % 10, bt = Math.floor(b / 10) % 10, bh = Math.floor(b / 100);
    var b1 = ao < bo ? 1 : 0;
    var oTop = ao + (b1 ? 10 : 0);
    var tAfter = at - b1;
    var b2 = tAfter < bt ? 1 : 0;
    var tTop = tAfter + (b2 ? 10 : 0);
    var hTop = ah - b2;
    return [
      '일의 자리: ' + oTop + ' ' + MINUS + ' ' + bo + ' = ' + (oTop - bo),
      '십의 자리: ' + tTop + ' ' + MINUS + ' ' + bt + ' = ' + (tTop - bt),
      '백의 자리: ' + hTop + ' ' + MINUS + ' ' + bh + ' = ' + (hTop - bh),
      a + ' ' + MINUS + ' ' + b + ' = ' + ans
    ];
  }

  // 식 하나(a 기호 b)짜리 문제. stories가 있으면 짧은 이야기로 낸다
  function calc(kind, a, op, b, answer, explain, stories, rng) {
    var st = stories ? pick(stories, rng) : null;
    var pair = st ? st.make(a, b) : ['', a + ' ' + op + ' ' + b];
    return {
      kind: st ? 'story' : kind, note: pair[0], question: pair[1],
      speak: toSpeak(pair[0] + ' ' + pair[1]),
      fields: [{ before: st ? '' : '=', answer: answer, after: st ? st.unit : '' }],
      explain: explain, expr: a + op + b, answerKey: String(answer)
    };
  }
  // 곱을 둘로 나눠 더하는 풀이: [[a1, b1], [a2, b2]]
  function mulExplain(parts, answer) {
    var made = parts.map(function (x) { return x[0] * x[1]; });
    return parts.map(function (x, i) { return x[0] + ' ' + TIMES + ' ' + x[1] + ' = ' + made[i]; })
      .concat(made[0] + ' + ' + made[1] + ' = ' + answer);
  }

  function buildAdd3(slot, rng) {
    var kind = slot === 1 ? pick(['sub-zero', 'sub-hundred'], rng) : 'sub-two';
    var p = global.ThreeDigitCore.makeProblem(kind, rng);
    return calc(kind, p.a, MINUS, p.b, p.answer, subExplain(p.a, p.b, p.answer), slot === 2 ? ADD_STORIES : null, rng);
  }

  function buildMul3(slot, rng) {
    var kind = slot === 0 ? 'carry-ones' : (slot === 1 ? 'carry-both' : pick(['carry-both', 'carry-ones'], rng));
    var p = global.MulOneCore.makeProblem(kind, rng);
    var ones = p.a % 10;
    return calc(kind, p.a, TIMES, p.b, p.answer, mulExplain([[p.a - ones, p.b], [ones, p.b]], p.answer), slot === 2 ? MUL_STORIES : null, rng);
  }

  function buildMul32(slot, rng) {
    var p = global.MulBigCore.makeProblem('two-two', rng);
    var ones = p.b % 10;
    return calc('two-two', p.a, TIMES, p.b, p.answer, mulExplain([[p.a, p.b - ones], [p.a, ones]], p.answer), slot === 2 ? MUL32_STORIES : null, rng);
  }

  function buildDiv3(slot, rng) {
    var core = global.DivConceptPractice;
    var x;
    if (slot === 0) {
      x = core.numbers(2, 9, 7, 40, false, rng);
      var q0 = x.n + '에서 ' + x.d + '씩 몇 번 빼면 0이 될까요?';
      return {
        kind: 'sub-count',
        note: '',
        question: q0,
        speak: toSpeak(q0),
        fields: [{ before: '', answer: x.q, after: '번' }],
        explain: [x.d + ' ' + TIMES + ' ' + x.q + ' = ' + x.n, x.n + ' ' + DIV + ' ' + x.d + ' = ' + x.q],
        expr: x.n + DIV + x.d,
        answerKey: String(x.q)
      };
    }
    x = core.numbers(2, 6, 9, 36, false, rng);
    var share = slot === 1;
    var note = share ? ('쿠키 ' + x.n + '개를 ' + x.d + '곳에 똑같이 나누어 놓아요.') : ('쿠키 ' + x.n + '개를 한 접시에 ' + x.d + '개씩 담아요.');
    var q = share ? '한 곳에 몇 개씩 놓을지 나눗셈식으로 써요.' : '접시가 몇 개 필요할지 나눗셈식으로 써요.';
    return {
      kind: share ? 'share' : 'group',
      note: note,
      question: q,
      speak: toSpeak(note + ' ' + q),
      fields: share
        ? [{ before: '', answer: x.n, after: '개 ' + DIV }, { before: '', answer: x.d, after: '곳 =' }, { before: '', answer: x.q, after: '개' }]
        : [{ before: '', answer: x.n, after: '개 ' + DIV }, { before: '', answer: x.d, after: '개 =' }, { before: '', answer: x.q, after: '접시' }],
      explain: [x.d + ' ' + TIMES + ' ' + x.q + ' = ' + x.n, x.n + ' ' + DIV + ' ' + x.d + ' = ' + x.q],
      expr: x.n + DIV + x.d,
      answerKey: x.n + '/' + x.d + '/' + x.q
    };
  }

  function buildTime2(slot, rng) {
    var core = global.TimeClockCore;
    var p, tot, h, m, exp, i, toHour, note, q;
    if (slot === 0) {
      p = core.makeProblem('h-to-min', rng);
      tot = p.h * 60 + p.m;
      q = core.fmtDur(tot) + '은 몇 분일까요?';
      exp = ['1시간은 60분이에요.'];
      if (p.h > 1) exp.push(p.h + '시간은 ' + (p.h * 60) + '분이에요.');
      exp.push((p.h * 60) + ' + ' + p.m + ' = ' + tot + '분');
      return {
        kind: 'h-to-min', note: '', question: q, speak: toSpeak(q),
        fields: [{ before: '', answer: tot, after: '분' }],
        explain: exp, expr: p.h + '시간' + p.m + '분', answerKey: String(tot)
      };
    }
    if (slot === 1) {
      p = core.makeProblem('min-to-h', rng);
      h = Math.floor(p.min / 60);
      m = p.min % 60;
      q = p.min + '분은 몇 시간 몇 분일까요?';
      exp = ['1시간은 60분이에요.'];
      if (h > 1) exp.push(h + '시간은 ' + (h * 60) + '분이에요.');
      exp.push(p.min + ' ' + MINUS + ' ' + (h * 60) + ' = ' + m);
      exp.push(p.min + '분 = ' + h + '시간 ' + m + '분');
      return {
        kind: 'min-to-h', note: '', question: q, speak: toSpeak(q),
        fields: [{ before: '', answer: h, after: '시간' }, { before: '', answer: m, after: '분' }],
        explain: exp, expr: p.min + '분', answerKey: String(p.min)
      };
    }
    p = null;
    for (i = 0; i < 60; i += 1) {
      var cand = core.makeProblem('elapsed', rng);
      if (cand.dur < 60) { p = cand; break; }
    }
    if (!p) p = { sh: 2, sm: 40, eh: 3, em: 10, dur: 30 };
    note = core.fmtTime(p.sh, p.sm) + '에 시작해서 ' + core.fmtTime(p.eh, p.em) + '에 끝났어요.';
    q = '걸린 시간은 몇 분일까요?';
    toHour = 60 - p.sm;
    exp = ['1시간은 60분이에요.', core.fmtTime(p.sh, p.sm) + '부터 ' + p.eh + '시까지 ' + toHour + '분'];
    if (p.em > 0) {
      exp.push(p.eh + '시부터 ' + core.fmtTime(p.eh, p.em) + '까지 ' + p.em + '분');
      exp.push(toHour + ' + ' + p.em + ' = ' + p.dur + '분');
    }
    return {
      kind: 'elapsed', note: note, question: q, speak: toSpeak(note + ' ' + q),
      fields: [{ before: '', answer: p.dur, after: '분' }],
      explain: exp, expr: p.sh + ':' + pad2(p.sm) + '~' + p.eh + ':' + pad2(p.em), answerKey: String(p.dur)
    };
  }

  function buildRaw(key, slot, rng) {
    if (key === 'add3') return buildAdd3(slot, rng);
    if (key === 'mul3') return buildMul3(slot, rng);
    if (key === 'divide3') return buildDiv3(slot, rng);
    if (key === 'time2') return buildTime2(slot, rng);
    return buildMul32(slot, rng);
  }

  function makeOne(key, slot, avoid, rng) {
    var skip = Array.isArray(avoid) ? avoid : [];
    var p = null, i;
    for (i = 0; i < 60; i += 1) {
      p = buildRaw(key, slot, rng);
      if (skip.indexOf(p.answerKey) === -1) return p;
    }
    return p;
  }

  function makeSet(key, rng) {
    var out = [], avoid = [], i, p;
    for (i = 0; i < 3; i += 1) {
      p = makeOne(key, i, avoid, rng);
      out.push(p);
      avoid.push(p.answerKey);
    }
    return out;
  }

  function check(problem, values) {
    var fields = problem && problem.fields ? problem.fields : [];
    var vals = Array.isArray(values) ? values : [];
    var i, s, allOk = fields.length > 0;
    for (i = 0; i < fields.length; i += 1) {
      s = cleanDigits(vals[i]);
      if (s === '') return { empty: i, ok: false };
      if (Number(s) !== Number(fields[i].answer)) allOk = false;
    }
    return { empty: -1, ok: allOk };
  }

  function formatWrong(prob, vals) {
    var s;
    if (prob.fields.length === 3) s = vals[0] + DIV + vals[1] + '=' + vals[2];
    else if (prob.fields.length === 2) s = prob.expr + '=' + vals[0] + '시간' + vals[1] + '분';
    else if (prob.fields[0].after === '분') s = prob.expr + '=' + vals[0] + '분';
    else s = prob.expr + '=' + vals[0];
    return s.slice(0, 20);
  }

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
    if (active) {
      if (active.timer) clearTimeout(active.timer);
      if (active.hadWrong) finishTracker(active);
      active = null;
    }
    cardState = null;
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
      card.appendChild(r1);
    } else if (st.practiced) {
      card.appendChild(ui.el('p', 'ms-note', '보기 없이 세 문제를 혼자 힘으로 풀어 봐요.'));
      var r2 = ui.el('div', 'mx-btn-row');
      r2.appendChild(ui.button('✍️ 혼자 풀기 시작', 'mx-btn primary', function () { startSolo(container, ctx, key, idx, false); }));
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
      var res = check(prob, raw);
      if (res.empty >= 0) {
        msgEl.textContent = '빈 칸에 숫자를 써 주세요.';
        msgEl.hidden = false;
        if (inputs[res.empty]) inputs[res.empty].focus();
        return;
      }
      var cleaned = raw.map(cleanDigits);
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
      if (sess.tracker && !sess.trackerDone) sess.tracker.wrong(formatWrong(prob, cleaned));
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
      actRow.appendChild(ui.button('새 문제 풀기', 'mx-btn primary', function () {
        if (active !== sess) return;
        var avoid = sess.seenKeys[sess.slot].slice();
        for (var j = 0; j < 3; j += 1) {
          if (j !== sess.slot) avoid.push(sess.problems[j].answerKey);
        }
        sess.problems[sess.slot] = makeOne(sess.key, sess.slot, avoid);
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
          if (cleanDigits(inputs[k].value) === '') { nextEmpty = k; break; }
        }
        if (nextEmpty < 0) {
          for (k = 0; k < fi; k += 1) {
            if (cleanDigits(inputs[k].value) === '') { nextEmpty = k; break; }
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
    card.appendChild(actRow);
    sess.container.appendChild(card);
  }

  function startSolo(container, ctx, key, idx, replay) {
    wantAutoOpen = false;
    var ok = replay ? [false, false, false] : loadSaved(key, idx);
    var first = ok.indexOf(false);
    active = {
      container: container, ctx: ctx, key: key, idx: idx, replay: Boolean(replay),
      ok: ok, slot: first >= 0 ? first : 0, problems: makeSet(key),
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
    makeSet: makeSet, makeOne: makeOne, check: check, isTarget: isTarget,
    attach: attach, opened: opened, badge: badge, leave: leave
  };
})(typeof window !== 'undefined' ? window : globalThis);
