// 수학 단원 탐험관 공용 틀 (MathExplorer): 탭·진도막대·보상·완주 창·그리기 도우미·에러리스 3지선다
// 5-2 4단원(소수의 곱셈)·5단원(직육면체)·6단원(평균과 가능성) 탐험관이 함께 쓴다.
// 화면 쪽 HTML 아이디 계약: mxTabs, mxContainer, mxDoneCount, mxTotal, mxProgressFill,
//   mxCompleteModal, mxCompleteReward, mxCompleteClose, mxGoQuiz
// 쓰는 법: MathExplorer.mount({ key: 'dm', labs: [관 6개], quiz: 퀴즈 탭 })
//   관 = { title, icon, sub, render(container, ctx) } — 활동을 마치면 ctx.complete()
(function (global) {
  'use strict';
  // 보상 엔진은 과목이 없으면 기본 '사회' 칸에 적립한다 → 수학으로 명시 (시간표 부스트도 수학 기준, 2026-11-23)
  if (!global.currentSubject) global.currentSubject = '수학';

  var SVG_NS = 'http://www.w3.org/2000/svg';

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  // 로컬(KST) 날짜 YYYY-MM-DD. toISOString은 UTC라 쓰지 않는다.
  function localDateKey(d) {
    var date = d && typeof d.getFullYear === 'function' ? d : new Date();
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
  }

  function safeCall(fnName, arg) {
    var fn = global[fnName];
    if (typeof fn !== 'function') return;
    try {
      fn(arg);
    } catch (e) {
      // 음성·효과음 오류는 학습을 멈추지 않는다
    }
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function svgEl(tag, attrs) {
    var node = document.createElementNS(SVG_NS, tag);
    if (attrs && typeof attrs === 'object') {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v !== null && v !== undefined && v !== '') node.setAttribute(k, String(v));
      });
    }
    return node;
  }

  // Fisher–Yates (원본 불변). 공용 QuizChoices가 있으면 그쪽을 쓴다.
  function shuffle(arr, rng) {
    if (global.QuizChoices && typeof global.QuizChoices.shuffle === 'function') {
      return global.QuizChoices.shuffle(arr, rng);
    }
    var rand = typeof rng === 'function' ? rng : Math.random;
    var out = arr.slice();
    for (var i = out.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rand() * (i + 1));
      var tmp = out[i];
      out[i] = out[j];
      out[j] = tmp;
    }
    return out;
  }

  // 보기 화면 순서: [{text, index}] (index = 원래 번호). QuizChoices가 없으면 원래 순서.
  function arrangeChoices(choices, opts) {
    if (global.QuizChoices && typeof global.QuizChoices.arrange === 'function') {
      return global.QuizChoices.arrange(choices, opts || {});
    }
    return choices.map(function (text, index) { return { text: text, index: index }; });
  }

  function randInt(min, max, rng) {
    var rand = typeof rng === 'function' ? rng : Math.random;
    return min + Math.floor(rand() * (max - min + 1));
  }

  // 숫자·단위 뒤 조사: 마지막 글자를 읽은 소리의 받침으로 고른다 (8을, 4를, 7과, 9와, 3.2 kg이에요, 1.8 L예요)
  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var UNIT_BATCHIM = { kg: true, g: false, L: false, mL: false, m: false, cm: false, 'm²': false, 'cm²': false, '배': false, '칸': true, '개': false, '분': true, '점': true, '쪽': true };
  var JOSA = { eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'], eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'] };

  function hasBatchim(word) {
    var s = String(word).trim();
    var parts = s.split(/\s+/);
    var last = parts[parts.length - 1];
    if (Object.prototype.hasOwnProperty.call(UNIT_BATCHIM, last)) return UNIT_BATCHIM[last];
    var ch = s.charAt(s.length - 1);
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    var code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    // 자음 글자(ㄱ~ㅎ)는 이름(기역·니은…)으로 읽으면 모두 받침이 있다: 면 ㄴㅂㅅㄷ과
    if (code >= 0x3131 && code <= 0x314e) return true;
    return false;
  }

  // ro: 받침 ㄹ(1·7·8)은 '로'
  function josa(word, type) {
    var pair = JOSA[type] || JOSA.eul;
    var b = hasBatchim(word);
    if (type === 'ro' && /[178]$/.test(String(word).trim())) b = false;
    return String(word) + (b ? pair[0] : pair[1]);
  }

  // 세로 분수 글자 표기 계약 (5분 퀘스트 formatFractions와 같은 꼴): 대분수 "2와 3/5"·"1과 3/4", 진분수·가분수 "3/5"
  var FRAC_RE = /(\d+)([와과]) (\d+)\/(\d+)|(\d+)\/(\d+)/g;

  // 글자 → [{ type: 'text', s } | { type: 'frac', w, n, d }] (w는 대분수일 때만)
  function fracParts(text) {
    var s = String(text === undefined || text === null ? '' : text);
    var out = [];
    var last = 0;
    var m;
    FRAC_RE.lastIndex = 0;
    while ((m = FRAC_RE.exec(s)) !== null) {
      if (m.index > last) out.push({ type: 'text', s: s.slice(last, m.index) });
      if (m[1] !== undefined) out.push({ type: 'frac', w: m[1], j: m[2], n: m[3], d: m[4] });
      else out.push({ type: 'frac', w: '', n: m[5], d: m[6] });
      last = FRAC_RE.lastIndex;
    }
    if (last < s.length) out.push({ type: 'text', s: s.slice(last) });
    return out;
  }

  // 분수 표기 뒤 조사: 분수는 분자를 마지막에 읽으므로("5분의 3") 분자에 맞춘다. "3/5"+을 → "3/5을", "2/5"+을 → "2/5를"
  function josaFrac(text, type) {
    var s = String(text);
    var m = /(\d+)\/\d+\s*$/.exec(s);
    var spoken = m ? m[1] : s;
    return s + josa(spoken, type).slice(String(spoken).length);
  }

  // 음성용: "2와 3/5" → "2와 5분의 3", "3/5" → "5분의 3"
  function fracSpeech(text) {
    return String(text === undefined || text === null ? '' : text).replace(FRAC_RE, function (all, w, j, n1, d1, n2, d2) {
      return w !== undefined ? w + j + ' ' + d1 + '분의 ' + n1 : d2 + '분의 ' + n2;
    });
  }

  // 세로 분수 요소 (분자 위·가로선·분모 아래, 대분수는 자연수와 붙임). innerHTML 없이 DOM으로 만든다.
  function fracNode(p) {
    var wrap = el('span', p.w ? 'mx-frac mx-frac-mixed' : 'mx-frac');
    wrap.setAttribute('aria-label', fracSpeech(p.w ? p.w + (p.j || '와') + ' ' + p.n + '/' + p.d : p.n + '/' + p.d));
    if (p.w) wrap.appendChild(el('span', 'mx-frac-whole', p.w));
    var stack = el('span', 'mx-frac-stack');
    stack.appendChild(el('span', 'mx-frac-num', p.n));
    stack.appendChild(el('span', 'mx-frac-den', p.d));
    wrap.appendChild(stack);
    return wrap;
  }

  // 노드 글자 채우기: 세로 분수가 켜져 있으면 분수 표기만 세로 분수 요소로, 나머지는 글자 그대로
  function fillText(node, text, fractions) {
    if (!fractions) {
      node.textContent = text === undefined || text === null ? '' : String(text);
      return node;
    }
    node.replaceChildren();
    fracParts(text).forEach(function (p) {
      node.appendChild(p.type === 'frac' ? fracNode(p) : document.createTextNode(p.s));
    });
    return node;
  }

  // opts.fractions: true면 질문·보기·힌트·해설·개념 카드·안내의 분수 표기를 세로 분수로 그린다
  // opts.hintSteps: 2면 첫 오답에는 힌트만, 정답 반짝임과 풀이는 그다음에 (MathDrill.hintStage가 실린 화면만). 기본 1 = 첫 오답에 함께
  function makeUi(say, praise, encourage, opts) {
    var fractions = Boolean(opts && opts.fractions);
    var hintSteps = opts && opts.hintSteps === 2 && global.MathDrill ? 2 : 1;
    function textEl(tag, cls, text) {
      return fillText(el(tag, cls), text, fractions);
    }

    function button(text, cls, onClick) {
      var b = textEl('button', cls || 'mx-btn', text);
      b.type = 'button';
      if (typeof onClick === 'function') b.addEventListener('click', onClick);
      return b;
    }

    function hint(hintEl, text) {
      fillText(hintEl, text || '', fractions);
      hintEl.hidden = !text;
    }

    // 에러리스 3지선다. 틀리면 고른 보기만 조용히 꺼지고 노란 힌트 + 정답 보기 반짝임(hintSteps 2면 반짝임은 두 번째에).
    // opts: { question, choices:[글자], answer: 원래 번호(0부터), hint: 글자|함수(틀린 번호),
    //         explain, onSolved, column, sayQuestion, speak(읽는 글, 없으면 question), onWrong(고른 글자) — 문항기록용, 선택,
    //         hintSteps 2에서만: sayHint(힌트·풀이 읽는 함수), onHelp(풀이가 열릴 때 한 번) }
    function choiceQuestion(opts) {
      var box = el('div', 'mx-choice-box');
      if (opts.question) box.appendChild(textEl('p', 'mx-question', opts.question));
      var row = el('div', opts.column ? 'mx-choice-row mx-choice-col' : 'mx-choice-row');
      var hintEl = el('div', 'mx-hint');
      hintEl.hidden = true;
      box.appendChild(row);
      box.appendChild(hintEl);
      var solved = false;
      var answerBtn = null;
      var stage = hintSteps === 2 ? global.MathDrill.hintStage({ button: button, hint: hint }, {
        hintEl: hintEl, wrongs: opts.choices.length - 1, say: opts.sayHint,
        answer: opts.choices[opts.answer], solution: function () { return opts.explain; },
        onSolution: function () {
          if (answerBtn) answerBtn.classList.add('mx-glow');
          if (typeof opts.onHelp === 'function') opts.onHelp();
        }
      }) : null;
      if (stage) box.appendChild(stage.btn); // 계단 버튼보다 앞에 오게 미리 둔다
      arrangeChoices(opts.choices, { fixed: Boolean(opts.fixed) }).forEach(function (ch) {
        var btn = button(ch.text, opts.column ? 'mx-btn mx-choice mx-choice-wide' : 'mx-btn mx-choice');
        if (ch.index === opts.answer) answerBtn = btn;
        btn.addEventListener('click', function () {
          if (solved || btn.disabled) return;
          if (ch.index === opts.answer) {
            solved = true;
            btn.classList.remove('mx-glow');
            btn.classList.add('is-correct');
            praise();
            if (stage) stage.done();
            hint(hintEl, opts.explain ? '✨ ' + opts.explain : '');
            if (typeof opts.onSolved === 'function') opts.onSolved();
            return;
          }
          btn.disabled = true;
          btn.classList.add('is-off');
          if (typeof opts.onWrong === 'function') opts.onWrong(ch.text);
          encourage();
          var h = typeof opts.hint === 'function' ? opts.hint(ch.index) : opts.hint;
          if (stage) {
            stage.wrong(h);
            return;
          }
          hint(hintEl, '💡 ' + (h || '반짝이는 보기를 다시 살펴볼까요?'));
          if (answerBtn) answerBtn.classList.add('mx-glow');
        });
        row.appendChild(btn);
      });
      if (opts.sayQuestion && opts.question) say(opts.speak || opts.question);
      return box;
    }

    // 단계 진행: steps = [function(box, next)] 를 차례로 아래에 붙인다. 끝나면 onDone().
    function sequence(container, steps, onDone) {
      var i = 0;
      function runNext() {
        if (i >= steps.length) {
          if (typeof onDone === 'function') onDone();
          return;
        }
        var box = el('div', 'mx-step-box');
        container.appendChild(box);
        var step = steps[i];
        i += 1;
        var called = false;
        step(box, function () {
          if (called) return;
          called = true;
          runNext();
        });
      }
      runNext();
    }

    return {
      el, svg: svgEl, shuffle, arrange: arrangeChoices, randInt, josa,
      button, hint, hintSteps, choiceQuestion, sequence, fractions,
      card: function (title) {
        var card = el('section', 'mx-card');
        if (title) card.appendChild(el('h2', 'mx-title', title));
        return card;
      },
      guide: function (text) { return textEl('p', 'mx-guide', text); },
      concept: function (title, body) {
        var card = el('div', 'mx-card mx-concept');
        var head = el('div', 'mx-concept-head');
        head.appendChild(textEl('div', 'mx-title', title));
        head.appendChild(button('🔊 들어 보기', 'mx-btn', function () { say(body); }));
        card.appendChild(head);
        card.appendChild(textEl('p', 'mx-concept-body', body));
        return card;
      },
      // 아무 노드에나 분수 표기를 세로 분수로 채운다 (단원 화면용)
      fill: function (node, text) { return fillText(node, text, fractions); },
      fracNode: function (text) { return fillText(el('span', 'mx-frac-line'), text, true); },
      doneBadge: function (text) { return el('div', 'mx-done', '✅ ' + (text || '이 관을 마쳤어요!')); },
      board: function (viewBox, cls) {
        var wrap = el('div', cls ? 'mx-board ' + cls : 'mx-board');
        var s = svgEl('svg', { viewBox: viewBox });
        wrap.appendChild(s);
        return { wrap: wrap, svg: s };
      },
      text: function (s, x, y, str, cls, anchor) {
        var t = svgEl('text', { x: x, y: y, class: cls || 'mx-label', 'text-anchor': anchor || 'middle', 'dominant-baseline': 'central' });
        t.textContent = str;
        s.appendChild(t);
        return t;
      }
    };
  }

  // 📌 진도 저장 (docs/interactive_phase1_spec.md §3): 화면·아이마다 열쇠 하나. 마친 관(done)은 계속, 오늘 받은 보석(today)은 날짜마다 새로.
  // 부모 이름이면 읽기만, 로그인이 없으면 저장도 지급도 없이 화면 안에서만 센다.
  // o: { key, labs(관 배열), storage?, now? }
  function openProgress(o) {
    var storage = null;
    try { storage = o.storage || global.localStorage; } catch (e) { storage = null; }
    function raw(k) { try { return storage ? storage.getItem(k) : null; } catch (e) { return null; } }
    var child = { son: 'minsu', daughter: 'minseo' }[raw('currentUser')] || '';
    var parent = ['아빠', '엄마', '어른', 'admin'].indexOf(raw('currentUserName')) !== -1;
    var storeKey = 'math_' + (o.key || 'explorer') + '_progress_' + child;
    var keeps = Boolean(child) && !parent; // 저장·지급하는 화면인가
    var data = load();
    var lap = data.quiz.laps;
    // 관 이름표는 제목: 관을 가운데 끼워 넣어도 ✅가 밀리지 않는다. 같은 제목이면 번호를 붙인다
    var tags = [];
    (o.labs || []).forEach(function (lab, i) {
      var tag = String((lab && (lab.id || lab.title)) || i);
      tags.push(tags.indexOf(tag) === -1 ? tag : tag + '#' + (i + 1));
    });

    function today() { return localDateKey(o.now ? o.now() : null); }
    function arr(v) { return Array.isArray(v) ? v : []; }
    function load() {
      var d = null;
      try { d = child ? JSON.parse(raw(storeKey)) : null; } catch (e) { d = null; }
      if (!d || d.v !== 1) d = {};
      var t = d.today || {};
      var q = d.quiz || {};
      return {
        v: 1,
        done: d.done && typeof d.done === 'object' ? d.done : {},
        today: { d: t.d || '', labs: arr(t.labs), q: arr(t.q), bonus: arr(t.bonus) },
        quiz: { solved: arr(q.solved), laps: Number(q.laps) || 0 }
      };
    }
    // 쓸 때마다 저장된 값을 다시 읽어 고친다 (탭 두 개에서 서로 지우지 않게)
    function update(change) {
      if (keeps) data = load();
      if (data.today.d !== today()) data.today = { d: today(), labs: [], q: [], bonus: [] };
      change(data);
      if (!keeps) return;
      try { storage.setItem(storeKey, JSON.stringify(data)); } catch (e) { keeps = false; /* 저장이 안 되면 화면 안에서만 */ }
    }
    function full(has) { return tags.length > 0 && tags.every(has); }
    function isDone(tag) { return Object.prototype.hasOwnProperty.call(data.done, tag); }
    function isToday(tag) { return data.today.d === today() && data.today.labs.indexOf(tag) !== -1; }

    // 하루 한 번 지급: kind = labs | q | bonus → 'paid' | 'already' | 'skip'
    function pay(kind, id, amount) {
      var paid = 'skip';
      var ready = typeof global.grantRewardAndShowUI === 'function';
      var pays = Boolean(child) && !parent;
      if (pays && !ready) return paid; // 보상 엔진이 아직 없으면 표시도 남기지 않는다 (다시 하면 받음)
      update(function (d) {
        if (d.today[kind].indexOf(id) !== -1) { paid = 'already'; return; }
        d.today[kind].push(id);
        if (pays) paid = 'paid';
      });
      if (paid !== 'paid') return paid;
      var day = data.today.d;
      var res = false;
      try { res = global.grantRewardAndShowUI(amount, false, 'math'); } catch (e) { res = false; }
      Promise.resolve(res).catch(function () { return false; }).then(function (ok) {
        // 거짓이어도 지급 모듈이 있으면 상한이거나 대기열에 들어간 것
        if (ok || global.MinminRewardGrant) return;
        update(function (d) { if (d.today.d === day) d.today[kind] = d.today[kind].filter(function (x) { return x !== id; }); });
      });
      return paid;
    }

    return {
      tags: tags,
      revisitKey: keeps ? 'math_' + (o.key || 'explorer') + '_revisit_' + child : '', // 다른 날 다시 만나기 (MathDrill.revisit)
      isLabDone: function (idx) { return isDone(tags[idx]); },
      doneCount: function () { return tags.filter(isDone).length; },
      firstOpen: function () { for (var i = 0; i < tags.length; i += 1) if (!isDone(tags[i])) return i; return 0; },
      // → 이번 관으로 모두 마쳤나 (처음으로 다 찼거나, 오늘 하루에 다 풀었거나)
      markLab: function (idx) {
        var tag = tags[idx];
        if (keeps) data = load(); // 다른 탭에서 이미 다 마쳤으면 축하 창을 또 띄우지 않는다
        var hadAll = full(isDone);
        var hadToday = full(isToday);
        update(function (d) { if (!isDone(tag)) d.done[tag] = today(); });
        if (o.reward !== false) pay('labs', tag, 1); if (keeps && global.VacationRecord) global.VacationRecord.mark([{ g: 'm', c: o.key, i: idx }]); // 🗓️ 방학 계획 (실은 화면만)
        return (!hadAll && full(isDone)) || (!hadToday && full(isToday));
      },
      payBonus: function () { return pay('bonus', 'all', 5); },
      solved: function () { if (keeps) data = load(); lap = data.quiz.laps; return data.quiz.solved.slice(); },
      markQuestion: function (id) {
        // 다른 탭이 새 바퀴를 시작했으면 지난 바퀴에서 푼 것은 새 바퀴에 넣지 않는다
        update(function (d) { if (d.quiz.laps === lap && d.quiz.solved.indexOf(id) === -1) d.quiz.solved.push(id); });
        pay('q', id, 1);
      },
      newLap: function () { update(function (d) { d.quiz = { solved: [], laps: d.quiz.laps + 1 }; }); lap = data.quiz.laps; }
    };
  }

  // 완주 창 글: pay 결과별
  function bonusText(result) {
    if (result === 'already') return '오늘 보너스는 이미 받았어요. 내일 또 도전해요!';
    if (result !== 'paid') return '모든 관을 마쳤어요!';
    // 민서는 사탕, 민수는 보석 (지급 엔진은 아이별로 처리, 여기는 보이는 글자만, 2026-11-24)
    return global.currentChild === 'minseo' ? '사탕 +5🍬 보너스를 받았어요!' : '보석 +5💎 보너스를 받았어요!';
  }

  function mount(config) {
    var cfg = config || {};
    var tabsNav = document.getElementById('mxTabs');
    var container = document.getElementById('mxContainer');
    if (!tabsNav || !container) return null;

    var labs = Array.isArray(cfg.labs) ? cfg.labs : [];
    var total = labs.length;
    var tabs = labs.slice();
    if (cfg.quiz) tabs.push(cfg.quiz);
    var progress = openProgress({ key: cfg.key, labs: labs });
    var doneNow = labs.map(function () { return false; }); // 이번에 연 화면에서 마친 관 (ctx.isDone)
    var tabButtons = [];
    var doneCountEl = document.getElementById('mxDoneCount');
    var totalEl = document.getElementById('mxTotal');
    var progressFillEl = document.getElementById('mxProgressFill');
    var modalEl = document.getElementById('mxCompleteModal');
    var modalRewardEl = document.getElementById('mxCompleteReward');
    if (totalEl) totalEl.textContent = String(total);

    function updateProgressUI() {
      var done = progress.doneCount();
      if (doneCountEl) doneCountEl.textContent = String(done);
      if (progressFillEl) progressFillEl.style.width = (total ? Math.round((done / total) * 100) : 0) + '%';
      tabButtons.slice(0, total).forEach(function (btn, i) {
        if (!progress.isLabDone(i)) return;
        btn.classList.add('done');
        var badge = btn.querySelector('.mx-tab-badge');
        if (badge) badge.textContent = (global.MathSolo && global.MathSolo.badge(cfg.key, i)) || '✅'; // ✍️ 혼자 풀기가 남은 관은 🌱 (docs/math_solo_spec.md)
      });
    }

    // 모든 관을 마치면 하루 한 번 +5 보너스
    function openCompleteModal() {
      if (!modalEl) return;
      var text = bonusText(progress.payBonus());
      if (modalRewardEl) modalRewardEl.textContent = text;
      modalEl.hidden = false;
    }

    // 관 완주: ✅는 계속 남고, 보석 1개는 관마다 하루 한 번
    function markDone(idx) {
      if (idx < 0 || idx >= total || doneNow[idx]) return;
      doneNow[idx] = true;
      var allDone = progress.markLab(idx);
      updateProgressUI();
      if (allDone) {
        safeCall('fairyReward');
        openCompleteModal();
      }
    }

    function makeCtx(tabIdx) {
      var fractions = Boolean(cfg.fractions);
      // 세로 분수를 켠 화면은 "3/5"를 "5분의 3"으로 바꿔 읽는다
      var say = function (text) { safeCall('speakFairyTTS', fractions ? fracSpeech(text) : text); };
      var praise = function () { safeCall('fairyPraise'); };
      var encourage = function () { if (global.MathDrill) global.MathDrill.missed(); safeCall('fairyEncourage'); };
      return {
        ui: makeUi(say, praise, encourage, { fractions: fractions, hintSteps: cfg.hintSteps || (global.MathDrill ? global.MathDrill.help().steps : 1) }),
        say: say,
        praise: praise,
        encourage: encourage,
        finale: function () { safeCall('fairyReward'); },
        progress: progress,
        revisit: global.MathDrill ? global.MathDrill.revisit(progress, tabIdx) : null,
        complete: function () { markDone(tabIdx); if (global.MathSolo) global.MathSolo.opened(cfg.key, tabIdx); },
        refresh: updateProgressUI,
        // 「이번에 연 화면에서 마쳤나」. 저장된 ✅로 바꾸면 다음 날 더 풀기로 열려 마침 신호가 다시 오지 않는다
        isDone: function () { return Boolean(doneNow[tabIdx]); },
        redraw: function () { selectTab(tabIdx, false); },
        // 다음 관 열기 (저학년 [다음 관 ▶], 2026-11-24). 마지막 관 다음은 퀴즈 탭
        hasNext: function () { return tabIdx + 1 < tabs.length; },
        goNext: function () { if (tabIdx + 1 < tabs.length) selectTab(tabIdx + 1, true); }
      };
    }

    // scroll: 아이가 탭을 눌렀을 때만 내용 위치로 내려간다 (첫 화면은 제목·진도부터 보이게)
    // cfg.rememberTab: 아이·화면별 마지막 관을 기억했다가 다시 열 때 그 관부터 (2026-11-24, 민서 "들어가는 길이 길면 피함")
    var tabMemoryKey = 'math_' + (cfg.key || 'explorer') + '_tab_' + (global.currentChild || 'minsu');
    function rememberTab(idx) {
      if (!cfg.rememberTab) return;
      try { global.localStorage.setItem(tabMemoryKey, String(idx)); } catch (e) { /* 기억 못 해도 진행 */ }
    }
    function urlTab() {
      var loc = global.location;
      var USP = global.URLSearchParams || (typeof URLSearchParams === 'function' ? URLSearchParams : null);
      if (!loc || !loc.search || !USP) return -1;
      try {
        var sp = new USP(loc.search);
        if (!sp.has('tab')) return -1;
        var raw = String(sp.get('tab') || '').trim();
        sp.delete('tab');
        // 카드에서 넘긴 관 번호는 연 뒤 주소에서 지워 새로 고침·뒤로 가기에 되풀이되지 않게 한다
        if (global.history && typeof global.history.replaceState === 'function') {
          var qs = sp.toString();
          global.history.replaceState(null, '', (loc.pathname || '') + (qs ? '?' + qs : '') + (loc.hash || ''));
        }
        var n = /^\d+$/.test(raw) ? Number(raw) - 1 : -1;
        return n >= 0 && n < total ? n : -1;
      } catch (e) { return -1; }
    }
    function savedTab() {
      var fromUrl = urlTab();
      if (fromUrl >= 0) return fromUrl;
      var due = global.MathDrill ? global.MathDrill.dueTab(progress) : -1; // 다시 만날 유형이 있는 관이 먼저
      if (due < 0 && !cfg.rememberTab) return progress.firstOpen(); // 기억하지 않는 화면은 아직 안 마친 첫 관부터
      var n = due;
      try { if (due < 0) n = parseInt(global.localStorage.getItem(tabMemoryKey), 10); } catch (e) { n = 0; }
      return n >= 0 && n < tabs.length ? n : 0;
    }

    function selectTab(idx, scroll) {
      if (global.MathDrill) global.MathDrill.leave();
      if (global.MathSolo) global.MathSolo.leave();
      if (scroll) rememberTab(idx); // 저절로 연 관은 기억하지 않는다
      tabButtons.forEach(function (b, i) {
        b.classList.toggle('active', i === idx);
        b.setAttribute('aria-selected', i === idx ? 'true' : 'false');
      });
      container.replaceChildren();
      var tab = tabs[idx];
      if (tab && typeof tab.render === 'function') {
        var ctx = makeCtx(idx);
        tab.render(container, ctx);
        if (global.MathSolo && idx < total) global.MathSolo.attach(container, ctx, cfg.key, idx);
      } else {
        container.appendChild(el('div', 'mx-card', '이 관은 아직 준비 중이에요.'));
      }
      if (scroll) container.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    tabs.forEach(function (tab, idx) {
      var btn = el('button', 'mx-tab-btn');
      btn.type = 'button';
      btn.setAttribute('role', 'tab');
      var top = el('span', 'mx-tab-top');
      top.appendChild(el('span', 'mx-tab-icon', tab.icon || '⭐'));
      top.appendChild(el('span', 'mx-tab-badge', ''));
      btn.appendChild(top);
      btn.appendChild(el('span', 'mx-tab-title', tab.title || (idx + 1) + '관'));
      btn.appendChild(el('span', 'mx-tab-sub', tab.sub || ''));
      btn.addEventListener('click', function () { selectTab(idx, true); });
      tabsNav.appendChild(btn);
      tabButtons.push(btn);
    });

    var closeBtn = document.getElementById('mxCompleteClose');
    var goQuizBtn = document.getElementById('mxGoQuiz');
    if (closeBtn && modalEl) closeBtn.addEventListener('click', function () { modalEl.hidden = true; });
    if (goQuizBtn && modalEl) {
      goQuizBtn.hidden = !cfg.quiz;
      goQuizBtn.addEventListener('click', function () {
        modalEl.hidden = true;
        selectTab(total, true);
      });
    }

    updateProgressUI();
    // 🫧 말랑 버튼: 화면이 math_squishy.js를 실었으면 머리에 [🫧 내 버튼]을 붙이고 모든 버튼에 감촉·소리 (2026-11-24)
    if (global.MathSquishy && typeof global.MathSquishy.mount === 'function') {
      try { global.MathSquishy.mount(document.querySelector('.mx-header')); } catch (e) { /* 꾸미기 실패는 학습을 막지 않음 */ }
    }
    // 📮 요정 건의함 (cfg.wishBox, 2026-11-24): 아빠에게 "바라는 것"을 보내는 가족 우체통 쓰기 화면을 연다.
    // 쓰던 글이 없을 때만 "[수학방에 바라는 것] "으로 시작하는 임시 글을 넣어 둔다(우체통 코드는 고치지 않음, 임시 글 이름 familyMailDraft).
    if (cfg.wishBox) {
      var head = document.querySelector('.mx-header');
      if (head && !head.querySelector('.mx-wish-btn')) {
        var wish = el('button', 'mx-btn mx-wish-btn', '📮 바라는 것');
        wish.type = 'button';
        wish.addEventListener('click', function () {
          try {
            var saved = JSON.parse(global.localStorage.getItem('familyMailDraft') || 'null');
            if (!saved || !saved.text) {
              global.localStorage.setItem('familyMailDraft', JSON.stringify({ to: 'dad', text: '[' + (cfg.wishLabel || '수학방') + '에 바라는 것] ' }));
            }
          } catch (e) { /* 임시 글을 못 넣어도 우체통은 연다 */ }
          global.location.href = cfg.wishUrl || '../../common_space/family_mail.html?compose=dad';
        });
        head.appendChild(wish);
      }
    }
    selectTab(savedTab(), false);
    return { selectTab: selectTab, markDone: markDone };
  }

  global.MathExplorer = {
    mount, openProgress, bonusText, makeUi, localDateKey,
    shuffle, randInt, josa, hasBatchim, fracParts, fracSpeech, josaFrac
  };
})(typeof window !== 'undefined' ? window : globalThis);
