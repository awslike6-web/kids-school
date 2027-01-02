// 수학 탐험관 공용 계단 힌트·반복 풀이 도우미
(function (global) {
  'use strict';

  function noop() {}

  // 틀렸을 때 돕는 방식을 아이마다 (docs/math_help_all_spec.md §2). 되돌리거나 줄일 때는 이 숫자만 고친다
  // steps: 힌트 단계(2 = 첫 오답에는 힌트만, 1 = 힌트와 정답 반짝임 함께), again: 한 판에 다시 내는 문제 수(0 = 안 냄),
  // days: 처음에 틀린 유형을 며칠 뒤까지 다른 날 첫 문제로 다시 내나(0 = 끔, docs/math_retry_day_spec.md)
  var HELP = { minsu: { steps: 2, again: 2, days: 30 }, minseo: { steps: 2, again: 1, days: 30 } };

  function help() {
    return HELP[global.currentChild] || HELP.minsu;
  }

  // 지금 풀고 있는 판의 문제 칸 { p, missed, picked, answer, again }. 판 밖(개념·빙고·놀이)에서는 null
  var now = null;

  function leave() { now = null; }

  // 틀의 격려 함수가 부른다: 3지선다·채우기·끌기 모두 틀리면 여기로 온다
  function missed() { if (now) now.missed = true; }

  var BASE_HINT = '고른 보기를 하나 뺐어요. 남은 것에서 다시 골라 봐요.';

  // 글에 정답이 홀로 서 있는가 (첫 힌트가 답을 말하지 않게). 「1000 kg」 = 「1000kg」, 「10」은 100·1/10·10.5와 다름
  function tells(text, answer) {
    var a = String(answer === undefined || answer === null ? '' : answer).replace(/\s/g, '');
    var t = String(text || '');
    if (!a || !t) return false;
    var chars = a.split('').map(function (c) { return c.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&'); });
    var head = /^\d/.test(a) ? '(^|[^가-힣A-Za-z\\d.,/])' : '(^|[^가-힣A-Za-z\\d./])';
    var tail = '';
    if (/\d$/.test(a)) tail = '(?!\\d|[.,/]\\d)';
    else if (/[A-Za-z]$/.test(a)) tail = '(?![A-Za-z])'; // 「1m」는 「1mm」와 다름
    else if (/^[가-힣]$/.test(a)) tail = '(?=(?:이에요|예요|은|는|이|가|을|를|와|과|의)?(?![가-힣]))'; // 「나」는 「나누어」와 다름
    return new RegExp(head + chars.join('\\s*') + tail).test(t);
  }

  // 계단 패널·카운터 전용 스타일을 head에 한 번만 넣는다
  function ensureStyle() {
    if (document.getElementById('mx-ladder-style')) return;
    var s = document.createElement('style');
    s.id = 'mx-ladder-style';
    s.textContent = [
      '.mx-ladder-btn{margin-top:8px}',
      '.mx-ladder-panel{margin-top:8px;padding:12px;border-radius:12px;',
      'background:var(--mx-soft,#fffbeb);border:1.5px solid var(--mx-line,#fcd34d)}',
      '.mx-ladder-panel.mx-ladder-hidden{display:none}',
      '.mx-ladder-done{margin-top:8px;font-weight:700;color:var(--mx-strong,#b45309)}',
      '.mx-drill-count{display:inline-block;margin:6px 0;font-size:14px;font-weight:700}',
      '.mx-drill-round{width:100%}'
    ].join('');
    document.head.appendChild(s);
  }

  // hostEl 안에 3학년 계단 다시 보기 버튼과 접이식 패널을 한 번만 붙인다
  // opts(선택, 2026-11-24): { label: 버튼 글자(기본 '🪜 3학년 계단 다시 보기'), say: 음성 함수 — 주면 판이 열릴 때 본문을 읽어 줌 }
  function attachLadder(hostEl, card, ui, opts) {
    if (!hostEl || !card || hostEl.querySelector('.mx-ladder-btn')) return;
    ensureStyle();
    var op = opts || {};
    var panel = null;
    var btn = ui.button(op.label || '🪜 3학년 계단 다시 보기', 'mx-btn mx-ladder-btn', function () {
      if (panel) {
        panel.classList.toggle('mx-ladder-hidden');
        return;
      }
      if (typeof op.say === 'function') op.say(card.body);
      panel = ui.el('div', 'mx-ladder-panel');
      hostEl.insertBefore(panel, btn.nextSibling);
      panel.appendChild(ui.concept(card.title, card.body));
      var q = card.question;
      panel.appendChild(ui.choiceQuestion({
        question: q.question,
        choices: q.choices,
        answer: q.answer,
        hint: q.hint,
        explain: q.explain,
        onSolved: function () {
          if (q.onSolved) q.onSolved();
          if (panel.querySelector('.mx-ladder-done')) return;
          panel.appendChild(ui.el('p', 'mx-ladder-done', '좋아요! 이제 위 문제로 돌아가요 ⬆'));
          panel.appendChild(ui.button('접기', 'mx-btn', function () {
            panel.classList.add('mx-ladder-hidden');
          }));
        }
      }));
    });
    hostEl.appendChild(btn);
  }

  // LearningLog가 있으면 문제 기록기를 반환하고 없으면 빈 객체를 반환한다
  function track(prefix, kind) {
    var log = global.LearningLog;
    var name = prefix + '-' + kind + (now && now.again ? '~2' : ''); // 다시 만난 문제는 따로 센다
    var key = log && log.keyFor ? log.keyFor('g', name) : null;
    if (!log || !key || !log.question) return { wrong: noop, hint: noop, done: noop };
    return log.question({ subject: '수학', key: key });
  }

  // 2단계 힌트 진행 한 벌 (docs/interactive_phase2_spec.md): 첫 오답 → 힌트 + [도와줘요], 버튼이나 다음 오답 → 풀이
  // o: { hintEl, solution: 함수 → 풀이 글(비면 마지막 힌트를 다시), onSolution(풀이가 처음 열릴 때 한 번), say(읽는 함수, 선택),
  //      answer(정답 글자, 선택) — 첫 힌트가 정답을 말하면 기본 글로 가린다,
  //      wrongs(오답 보기 수, 선택) — 남은 보기가 정답뿐이면 바로 풀이 }
  function hintStage(ui, o) {
    var step = 0;
    var over = false;
    var shown = '';
    var raw = ''; // 가리기 전의 힌트
    var count = 0;
    function show(text) {
      shown = text;
      ui.hint(o.hintEl, '💡 ' + text);
      if (typeof o.say === 'function') o.say(text);
    }
    function openSolution() {
      if (over || step === 2) return;
      step = 2;
      btn.hidden = true;
      if (typeof o.onSolution === 'function') o.onSolution();
      show(o.solution() || (raw ? raw.replace(/([^.?!])$/, '$1.') + ' 반짝이는 보기를 눌러 봐요.' : '반짝이는 보기를 눌러 볼까요?'));
    }
    var btn = ui.button('🙋 도와줘요', 'mx-btn mx-help', openSolution);
    btn.hidden = true;
    return {
      btn: btn,
      wrong: function (text) {
        if (over) return;
        count += 1;
        raw = text || raw;
        if (step === 2) { show(shown); return; }
        if (step === 1 || count >= o.wrongs) { openSolution(); return; }
        step = 1;
        btn.hidden = false;
        show(text && !tells(text, o.answer) ? text : BASE_HINT);
      },
      again: function () { if (!over && step) show(shown); },
      done: function () { over = true; btn.hidden = true; }
    };
  }

  // 오답 유형별 힌트·계단 연결·더 풀기 카운터를 묶은 에러리스 3지선다
  // 저학년 옵션(2026-11-24, 모두 선택): say(음성 함수) — 주면 질문을 바로 읽어 줌(speak가 있으면 그 글자를 대신 읽음: 수 읽기 문제처럼
  //   질문에 정답 소리가 섞이면 안 될 때), sayHint — 오답 힌트도 읽어 줌, column — 보기 세로 1열, ladderLabel — 계단 버튼 글자
  function ask(ui, o) {
    var tracker = track(o.prefix, o.kind);
    var choices = [o.answer];
    var i;
    for (i = 0; i < o.wrongs.length; i += 1) choices.push(o.wrongs[i].token);
    // o.order: 순서가 뜻을 가지는 보기(> < =)는 이 순서로 고정해 보여 준다
    var fixed = Array.isArray(o.order);
    if (fixed) choices = o.order.slice();
    var answerIdx = fixed ? choices.indexOf(o.answer) : 0;
    function wrongOf(idx) {
      var text = choices[idx];
      for (var j = 0; j < o.wrongs.length; j += 1) if (o.wrongs[j].token === text) return o.wrongs[j];
      return null;
    }
    var box = ui.choiceQuestion({
      question: o.question,
      choices: choices,
      answer: answerIdx,
      fixed: fixed,
      column: Boolean(o.column),
      hint: function (wrongIdx) {
        var w = wrongOf(wrongIdx);
        var h = (w && o.hints && o.hints[w.mistake]) || o.hint || '';
        if (ui.hintSteps === 2) return h; // 기본 글과 읽기는 틀이 단계에 맞춰 한 번만
        h = h || '반짝이는 보기를 다시 살펴볼까요?';
        if (o.sayHint && typeof o.say === 'function') o.say(h);
        return h;
      },
      explain: o.explain,
      sayHint: o.sayHint ? o.say : null,
      onHelp: function () { tracker.hint(); }, // 2단계 화면에서 힌트 = 풀이까지 간 횟수
      onWrong: function (text) {
        tracker.wrong(text);
        if (now && now.picked === undefined) { now.picked = text; now.answer = o.answer; } // 처음 틀린 질문 하나만
        if (o.ladder) attachLadder(box, o.ladder, ui, { label: o.ladderLabel, say: o.sayHint ? o.say : null });
        // o.onWrong(고른 글자, 오답 정보 {token, mistake}|null, 문제 상자): 5-1 디딤돌(덜 약분한 답이면 나누기 줄 열기)처럼 화면이 더 할 일
        if (typeof o.onWrong === 'function') o.onWrong(text, wrongOf(choices.indexOf(text)), box);
      },
      onSolved: function () {
        tracker.done();
        if (o.extra && o.counter) o.counter.add();
        if (o.onSolved) o.onSolved();
      }
    });
    if (typeof o.say === 'function') o.say(o.speak !== undefined ? o.speak : o.question);
    return box;
  }

  // 보상 글자: 민서는 사탕, 민수는 보석 (지급 엔진은 이미 아이별로 처리, 여기는 보이는 글자만)
  function rewardIcon() {
    return global.currentChild === 'minseo' ? '🍬' : '💎';
  }

  // 로컬 날짜 키(YYYY-MM-DD)를 구한다
  function localDateKey() {
    if (global.MathExplorer && global.MathExplorer.localDateKey) return global.MathExplorer.localDateKey();
    var d = new Date();
    var m = d.getMonth() + 1;
    var day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  // 오늘 더 푼 문제 수와 perReward문제(기본 10)마다 주는 보상(최대 3개)을 localStorage로 관리한다
  // opts.perReward: 2학년(민서)은 6 — 3문제 한 판 두 번마다 (2026-11-24)
  // opts.expType: 보상 경험치 종류(기본 'math'; 국어 받침 빙고는 'korean', 과목은 window.currentSubject가 정함)
  function counter(key, opts) {
    var per = (opts && opts.perReward) || 10;
    var expType = (opts && opts.expType) || 'math';
    var child = global.currentChild || 'minsu';
    var storeKey = 'math_' + key + '_drill_' + child + '_' + localDateKey();
    var data = { solved: 0, gems: 0 };
    var spans = [];
    try {
      var raw = global.localStorage.getItem(storeKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed.solved === 'number') data.solved = parsed.solved;
        if (parsed && typeof parsed.gems === 'number') data.gems = parsed.gems;
      }
    } catch (e) {}

    function label() {
      return '오늘 더 푼 문제 ' + data.solved + '개 · ' + rewardIcon() + ' ' + data.gems + '/3';
    }

    function add() {
      data.solved += 1;
      if (data.solved % per === 0 && data.gems < 3) {
        data.gems += 1;
        try {
          if (typeof global.grantRewardAndShowUI === 'function') global.grantRewardAndShowUI(1, false, expType);
        } catch (e) {}
      }
      try {
        global.localStorage.setItem(storeKey, JSON.stringify(data));
      } catch (e) {}
      for (var i = 0; i < spans.length; i += 1) spans[i].textContent = label();
    }

    function view() {
      var sp = document.createElement('span');
      sp.className = 'mx-drill-count';
      sp.textContent = label();
      spans.push(sp);
      return sp;
    }

    return { add: add, view: view };
  }

  function bare(v) { return String(v).replace(/\s/g, ''); }

  // 문제에 적힌 정답 글자들. 객체(소수·분수 값)는 견줄 수 없어 뺀다
  function answersOf(p) {
    var steps = Array.isArray(p.steps) ? p.steps.map(function (s) { return s && s.answerText; }) : [];
    return [p.answerText, p.answer].concat(steps).filter(function (v) {
      return v !== undefined && v !== null && v !== '' && typeof v !== 'object';
    }).map(bare);
  }

  // 같은 유형의 다른 문제 (docs/math_help_all_spec.md §3-2): ① 정답이 방금 정답과도 잘못 고른 답과도 다름 → ② 정답은 같고 내용이 다름
  // → ③ 같은 문제 그대로(바로 앞에서 풀었으면 내지 않음). 잘못 고른 답이 정답인 문제는 틀린 생각 그대로 맞으므로 내지 않는다
  function sameKind(makeRound, entry, used) {
    var p = entry.p;
    if (!p || !p.kind) return null;
    var seen = {};
    used.forEach(function (u) { seen[JSON.stringify(u)] = true; });
    var old = answersOf(p);
    if (entry.answer !== undefined) old.push(bare(entry.answer)); // 질문이 여럿이면 어느 정답과도 겹치지 않게
    var picked = entry.picked !== undefined ? bare(entry.picked) : null;
    var second = null;
    var until = Date.now() + 200;
    for (var n = 0; n < 40 && Date.now() < until; n += 1) {
      var list = makeRound();
      for (var i = 0; i < list.length; i += 1) {
        var c = list[i];
        if (c.kind !== p.kind || seen[JSON.stringify(c)]) continue;
        var as = answersOf(c);
        if (picked !== null && as.indexOf(picked) >= 0) continue;
        if (!old.some(function (v) { return as.indexOf(v) >= 0; })) return c;
        second = second || c;
      }
    }
    if (second) return second;
    if (used[used.length - 1] === p) return null;
    var copy = {};
    Object.keys(p).forEach(function (k) { copy[k] = p[k]; });
    return copy;
  }

  // 이번 판에서 처음에 틀린 칸을 순서대로 많아야 max개, 새 문제로. make(칸, 지금까지 나온 문제들) → 문제|null
  function pickAgain(entries, make, max) {
    var used = entries.map(function (e) { return e.p; });
    var out = [];
    for (var i = 0; i < entries.length && out.length < max; i += 1) {
      var p = null;
      try { p = entries[i].missed ? make(entries[i], used) : null; } catch (e) { p = null; } // 못 고르면 판을 그냥 끝낸다
      if (p) { out.push(p); used.push(p); }
    }
    return out;
  }

  // ── 다른 날 다시 만나기 (docs/math_retry_day_spec.md): 처음에 틀린 유형을 기기에 적어 두었다가 다른 날 그 관의 첫 문제로 ──
  // 저장 { v: 1, items: [[관 이름표, 유형, 적은 날]] (적은 순서), met: { 관 이름표: 오늘 하나를 마친 날 } }
  function openNotes(progress) {
    var key = progress && progress.revisitKey;
    var days = help().days;
    if (!key || !(days > 0)) return null; // 부모·로그인 없음·끔
    var today = localDateKey();
    var from = new Date();
    from.setDate(from.getDate() - days);
    from = global.MathExplorer.localDateKey(from);
    var d = null;
    try { d = JSON.parse(global.localStorage.getItem(key)); } catch (e) { d = null; }
    if (!d || d.v !== 1) d = {};
    var met = d.met && typeof d.met === 'object' ? d.met : {};
    var items = (Array.isArray(d.items) ? d.items : []).filter(function (x) { return Array.isArray(x) && x[2] >= from; });
    return {
      today: today,
      items: items,
      met: met,
      // 오늘 낼 수 있는 줄, 나중에 적은 것부터
      due: function () { return items.filter(function (x) { return x[2] < today && met[x[0]] !== today; }).reverse(); },
      save: function () {
        try { global.localStorage.setItem(key, JSON.stringify({ v: 1, items: items, met: met })); } catch (e) { /* 저장이 안 되면 평소 판으로 */ }
      }
    };
  }

  // 관 하나의 다시 만나기. 쓸 때마다 저장된 값을 다시 읽는다 (탭 두 개에서 서로 지우지 않게)
  function revisit(progress, idx) {
    var tag = progress && progress.tags ? progress.tags[idx] : undefined;
    if (tag === undefined || !openNotes(progress)) return null;
    return {
      kinds: function () {
        var n = openNotes(progress);
        return (n ? n.due() : []).filter(function (x) { return x[0] === tag; }).map(function (x) { return x[1]; });
      },
      // 문제를 마쳤을 때: 틀렸으면 오늘로 적고, 전날까지 적힌 것을 한 번에 맞혔으면 지운다. met = 첫 문제로 다시 만난 것
      end: function (kind, missed, met) {
        var n = openNotes(progress);
        if (!n) return;
        var i = n.items.findIndex(function (x) { return x[0] === tag && x[1] === kind; });
        if (kind && i >= 0 && (missed || n.items[i][2] < n.today)) n.items.splice(i, 1);
        else if (!missed && !met) return;
        if (kind && missed) n.items.push([tag, kind, n.today]);
        if (met) n.met[tag] = n.today;
        n.save();
      }
    };
  }

  // 먼저 열 관 번호. 다시 만날 것이 없으면 -1
  function dueTab(progress) {
    var n = openNotes(progress);
    var hit = n ? n.due().filter(function (x) { return progress.tags.indexOf(x[0]) >= 0; })[0] : null;
    return hit ? progress.tags.indexOf(hit[0]) : -1;
  }

  // kinds(앞의 것이 먼저) 중 하나가 든 판을 만들어 그 문제를 맨 앞으로 옮긴다 (문제 수는 그대로).
  // 모두 합쳐 40번·0.2초까지만. 첫 유형이 안 나오면 그때까지 찾은 다음 유형, 하나도 없으면 null
  function withFirst(makeRound, kinds) {
    var until = Date.now() + 200;
    var best = kinds.length;
    var out = null;
    for (var n = 0; n < 40 && best > 0 && Date.now() < until; n += 1) {
      var list = makeRound();
      for (var i = 0; i < list.length; i += 1) {
        var at = kinds.indexOf(list[i].kind);
        if (at < 0 || at >= best) continue;
        best = at;
        out = [list[i]].concat(list.slice(0, i), list.slice(i + 1));
      }
    }
    return out;
  }

  // 한 판씩 문제를 순서대로 풀고 끝나면 [한 판 더]로 새 판을 여는 진행기
  // o.perReward(보상 간격), o.nextButton(true면 [다음 관 ▶] — 틀의 ctx.goNext가 있을 때) — 2026-11-24 저학년 옵션
  // 처음에 틀린 유형은 판 끝에 한 번 더 낸다(아이별 수는 HELP, o.again으로 이 화면만 바꿈).
  // o.makeAgain(문제, 이번 판 문제들, 칸) → 새 문제|null: 같은 유형 안에서도 같은 쪽을 골라야 하는 단원만 준다
  function rounds(container, ctx, o) {
    var cnt = counter(o.counterKey, { perReward: o.perReward });
    var roundEl = ctx.ui.el('div', 'mx-drill-round');
    container.appendChild(roundEl);

    var max = o.again !== undefined ? o.again : help().again;

    function makeOne(entry, used) {
      return o.makeAgain ? o.makeAgain(entry.p, used, entry) : sameKind(o.makeRound, entry, used);
    }

    function makeStep(entry, extra, beforeNext) {
      return function (box, next) {
        now = entry;
        if (entry.again) box.appendChild(ctx.ui.el('div', 'mx-again', '🔁 한 번 더!'));
        if (entry.met) box.appendChild(ctx.ui.el('div', 'mx-again', '👋 또 만났네!'));
        o.renderProblem(box, entry.p, function () {
          if (!entry.again && ctx.revisit) ctx.revisit.end(entry.p.kind, Boolean(entry.missed), Boolean(entry.met));
          if ((entry.again || entry.met) && !entry.missed) box.appendChild(ctx.ui.el('div', 'mx-again', '🌱 이번에는 한 번에!'));
          if (beforeNext) beforeNext();
          next();
        }, extra, cnt);
      };
    }

    function runRound(extra) {
      roundEl.replaceChildren();
      var list = withFirst(o.makeRound, ctx.revisit ? ctx.revisit.kinds() : []); // 다른 날 다시 만나기
      var entries = (list || o.makeRound()).map(function (p) { return { p: p }; });
      if (list) entries[0].met = true;
      var steps = [];
      function addAgain() {
        pickAgain(entries, makeOne, max).forEach(function (p) { steps.push(makeStep({ p: p, again: true }, extra)); });
      }
      for (var i = 0; i < entries.length; i += 1) {
        steps.push(makeStep(entries[i], extra, i === entries.length - 1 ? addAgain : null));
      }
      ctx.ui.sequence(roundEl, steps, function () {
        leave();
        if (!extra) ctx.complete();
        roundEl.appendChild(ctx.ui.doneBadge('한 판 끝!'));
        roundEl.appendChild(cnt.view());
        var row = ctx.ui.el('div', 'mx-btn-row');
        row.appendChild(ctx.ui.button('🔁 한 판 더', 'mx-btn primary', function () {
          runRound(true);
        }));
        if (o.nextButton && typeof ctx.goNext === 'function' && ctx.hasNext && ctx.hasNext()) {
          row.appendChild(ctx.ui.button('다음 관 ▶', 'mx-btn', function () { ctx.goNext(); }));
        }
        var back = backLink('mx-btn');
        if (back) row.appendChild(back);
        roundEl.appendChild(row);
      });
    }

    runRound(ctx.isDone() ? true : false);
  }

  // 1-2-3 계산 순서 카드 (번호 동그라미는 CSS가 그림)
  function algo(ui, steps) {
    var box = ui.el('div', 'mx-algo');
    var i;
    for (i = 0; i < steps.length; i++) {
      var row = ui.el('div', 'mx-algo-row');
      var txt = ui.el('span', 'mx-algo-txt');
      ui.fill(txt, steps[i]);
      row.appendChild(txt);
      box.appendChild(row);
    }
    return box;
  }

  // 접힌 [왜 그럴까?] 토글 카드
  function why(ui, title, body) {
    var wrap = ui.el('div', 'mx-why');
    var card = ui.concept(title, body);
    var opened = false;
    var btn = ui.button('💡 왜 그럴까?', 'mx-btn mx-why-btn', function () {
      opened = !opened;
      if (opened) {
        wrap.appendChild(card);
      } else if (card.parentNode === wrap) {
        wrap.removeChild(card);
      }
    });
    wrap.appendChild(btn);
    return wrap;
  }

  // 접힌 살펴보기 활동 (docs/math_5-2_move_spec.md §3-1). 처음 열 때 한 번만 그리고, 다시 누르면 접는다.
  // 같은 화면의 연습 문제에 「틀림」이 새지 않게 missed()를 부르지 않는 ctx를 따로 만든다. 완료·보상·문항기록도 없다
  function peek(ctx, label, render) {
    var ui = ctx.ui;
    var wrap = ui.el('div', 'mx-peek');
    var box = null;
    function calm() {
      try { if (typeof global.fairyEncourage === 'function') global.fairyEncourage(); } catch (e) { /* 소리 오류는 넘어간다 */ }
    }
    var btn = ui.button(label, 'mx-btn mx-peek-btn', function () {
      if (box) {
        box.hidden = !box.hidden;
      } else {
        box = ui.el('div', 'mx-peek-box');
        wrap.appendChild(box);
        var own = {};
        Object.keys(ctx).forEach(function (k) { own[k] = ctx[k]; });
        own.ui = global.MathExplorer.makeUi(ctx.say, ctx.praise, calm, { fractions: ui.fractions, hintSteps: ui.hintSteps });
        own.encourage = calm;
        own.complete = noop;
        own.revisit = null;
        render(box, own);
      }
      btn.setAttribute('aria-expanded', box.hidden ? 'false' : 'true');
    });
    btn.setAttribute('aria-expanded', 'false');
    wrap.appendChild(btn);
    return wrap;
  }

  // 「✍️ 혼자 풀기」에서 막혀 온 화면이면 돌아가는 단추 (docs/math_solo_spec.md §9). 아니면 null
  function backLink(cls) {
    var back = null;
    try { back = JSON.parse(global.sessionStorage.getItem('math_solo_back')); } catch (e) { back = null; }
    var here = ((global.location && global.location.pathname) || '').split('/').pop().replace(/\.html$/, '');
    if (!back || back.to !== here || /[?&]solo=1/.test(global.location.search) || !/^\w+\.html\?tab=\d+&solo=1$/.test(back.href)) return null;
    var link = document.createElement('a');
    link.className = cls;
    link.href = back.href;
    link.textContent = '↩ 혼자 풀기로 돌아가기';
    return link;
  }
  var nav = global.document && document.querySelector && document.querySelector('.mx-ladder-links');
  var backChip = nav && backLink('mx-chip green');
  if (backChip) nav.insertBefore(backChip, nav.firstChild);

  // 식 한 줄 표시
  function expr(ui, text) {
    var node = ui.el('div', 'mx-expr');
    ui.fill(node, text);
    return node;
  }

  global.MathLadder = { attach: attachLadder };
  global.MathDrill = { track: track, ask: ask, hintStage: hintStage, help: help, leave: leave, missed: missed, tells: tells, sameKind: sameKind, pickAgain: pickAgain, revisit: revisit, dueTab: dueTab, withFirst: withFirst, counter: counter, rounds: rounds, algo: algo, why: why, peek: peek, expr: expr, rewardIcon: rewardIcon };
})(typeof window !== 'undefined' ? window : globalThis);
