// 🎒 방학숙제 디딤돌 (국어 어휘, docs/korean_homework_vocab_spec.md)
// 회차마다 네 칸: 🌱 먼저 배우기(3지선다) → 📇 낱말 익히기(korean_homework_words.js) → 📖 숙제 책 풀기(종이) → 👋 다시 만나기(다음 날 5분 퀘스트)
// - 문항·회차 목록은 노션 CURRICULUM_DB에서만 읽는다: 과목=국어 · 구역=탐구퀴즈 · 단원이 「[방학숙제 」로 시작.
// - 문제 화면과 2단계 힌트는 수학 탐험관 공용 부품(MathExplorer.makeUi, MathDrill)을 그대로 쓴다.
// - 숙제 책의 문제와 답은 보여 주지 않는다.
(function (global) {
  'use strict';

  var UNIT_HEAD = '[방학숙제 ';
  var DEFAULT_PROXY = 'https://minmin-notion.awslike6.workers.dev';
  var DEFAULT_DB_ID = '3e8a27115b68806d94bfc81e9b3435fa';
  var STORE_PREFIX = 'korean_homework_v1_';
  var RETRY_WAITS = [1500, 3500];
  var MAX_PAGES = 20; // 100행씩. 34회차면 272행
  var MET_WORDS = 6; // 이만큼 한 번 이상 맞히면 「다시 만나기」 ✅
  var LEARN_GEMS = 3;

  // ---------- 노션 ----------
  function buildQueryBody(cursor) {
    var body = {
      page_size: 100,
      filter: { and: [
        { property: '과목', select: { equals: '국어' } },
        { property: '구역', select: { equals: '탐구퀴즈' } },
        { property: '단원', rich_text: { starts_with: UNIT_HEAD } }
      ] },
      sorts: [{ timestamp: 'created_time', direction: 'ascending' }] // 정렬이 없으면 쪽 경계에서 행이 빠진다
    };
    if (cursor) body.start_cursor = cursor;
    return body;
  }

  function fetchAll() {
    var cfg = (typeof global.APP_CONFIG !== 'undefined' && global.APP_CONFIG) || {};
    var url = (cfg.WORKER_PROXY_URL || DEFAULT_PROXY) + '/v1/databases/' + (cfg.CURRICULUM_DB_ID || DEFAULT_DB_ID) + '/query';
    var pages = [];
    function next(cursor, n) {
      return global.fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(buildQueryBody(cursor)) })
        .then(function (res) {
          if (!res.ok) { var err = new Error('HTTP ' + res.status); err.status = res.status; throw err; }
          return res.json();
        })
        .then(function (data) {
          pages = pages.concat((data && data.results) || []);
          if (data && data.has_more && data.next_cursor && n < MAX_PAGES) return next(data.next_cursor, n + 1);
          return pages;
        });
    }
    return next('', 1);
  }

  // → Promise<{ rounds, fail }> (fail: '' | 'offline' | 'key' | 'empty'). 거절(reject)하지 않는다.
  function loadRounds(opts) {
    var o = opts || {};
    var wait = o.wait || function (ms) { return new Promise(function (done) { setTimeout(done, ms); }); };
    function attempt(n) {
      return fetchAll().then(function (pages) {
        var rounds = groupRounds(global.MathExplorerQuiz.buildQuizFromPages(pages));
        return { rounds: rounds, fail: rounds.length ? '' : 'empty' };
      }).catch(function (err) {
        if (err && (err.status === 401 || err.status === 403)) return { rounds: [], fail: 'key' };
        if (n > RETRY_WAITS.length) return { rounds: [], fail: 'offline' };
        return wait(RETRY_WAITS[n - 1]).then(function () { return attempt(n + 1); });
      });
    }
    return attempt(1);
  }

  // ---------- 회차 ----------
  function titleOf(unit) {
    var at = unit.indexOf('] ');
    return at === -1 ? unit : unit.slice(at + 2);
  }

  // 문항(학년·단원·제목순) → 회차 [{ unit, grade, title, items }], 숙제 책 순서
  function groupRounds(items) {
    var byUnit = {};
    var rounds = [];
    (items || []).forEach(function (item) {
      if (!item || typeof item.unit !== 'string' || item.unit.indexOf(UNIT_HEAD) !== 0) return;
      if (!Object.prototype.hasOwnProperty.call(byUnit, item.unit)) {
        byUnit[item.unit] = { unit: item.unit, grade: item.grade || '', title: titleOf(item.unit), items: [] };
        rounds.push(byUnit[item.unit]);
      }
      byUnit[item.unit].items.push(item);
    });
    return rounds.sort(function (a, b) { return a.unit.localeCompare(b.unit, 'ko', { numeric: true }); });
  }

  // ---------- 진도 (기기 저장. 노션과 합치기는 korean_homework_sync.js) ----------
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  // 기기 시간대와 상관없이 한국 날짜 YYYY-MM-DD
  function kstDate(now) {
    var d = new Date((now === undefined ? Date.now() : now) + 9 * 3600 * 1000);
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function openStore(opts) {
    var o = opts || {};
    var storage = null;
    try { storage = o.storage || global.localStorage; } catch (e) { storage = null; }
    function raw(k) { try { return storage ? storage.getItem(k) : null; } catch (e) { return null; } }
    var child = { son: 'minsu', daughter: 'minseo' }[raw('currentUser')] || '';
    var parent = ['아빠', '엄마', '어른', 'admin'].indexOf(raw('currentUserName')) !== -1;
    if (parent && !child) child = raw('currentChild') === 'minseo' ? 'minseo' : 'minsu'; // 부모는 아이 것을 보기만 한다
    var keeps = Boolean(child) && !parent;
    var holding = {}; // 보석을 주는 중인 회차. 지급이 접수될 때까지 노션에 「받음」으로 올리지 않는다
    var memory = {}; // 로그인이 없거나 저장이 안 되면 이 화면 안에서만
    function today() { return kstDate(o.now ? o.now() : undefined); }
    function all() {
      if (!keeps) return memory;
      try {
        var d = JSON.parse(raw(STORE_PREFIX + child) || '{}');
        return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
      } catch (e) { return {}; }
    }
    function get(unit) {
      var d = all();
      var r = Object.prototype.hasOwnProperty.call(d, unit) ? d[unit] : null;
      return r && typeof r === 'object' ? r : {};
    }
    // 쓸 때마다 다시 읽어 그 회차만 고친다. 이미 적힌 값은 그대로 둔다 → 새로 적었으면 true
    function mark(unit, key, value) {
      if (parent) return false;
      var d = all();
      var r = get(unit);
      if (r[key]) return false;
      r[key] = value;
      d[unit] = r;
      if (!keeps) { memory = d; return true; }
      try { storage.setItem(STORE_PREFIX + child, JSON.stringify(d)); } catch (e) { keeps = false; memory = d; }
      return true;
    }
    function unmark(unit, key) {
      var d = all();
      if (!d[unit] || !d[unit][key]) return;
      delete d[unit][key];
      if (!keeps) return;
      try { storage.setItem(STORE_PREFIX + child, JSON.stringify(d)); } catch (e) { /* 다음에 다시 */ }
    }
    // 노션에 올릴 몫
    function shared(unit) {
      var r = get(unit);
      return { learn: r.learn || '', paper: r.paper || '', paid: Boolean(r.paid && !holding[unit]) };
    }
    // 노션과 합친 기록을 받아 적는다 (부모는 화면 안에서만) → 달라졌으면 true
    function absorb(unit, rec) {
      var d = all();
      var was = get(unit);
      var r = Object.assign({}, was);
      ['learn', 'paper', 'paid'].forEach(function (k) { if (rec[k]) r[k] = rec[k]; });
      if (rec.paid) delete r.owe;
      if (JSON.stringify(r) === JSON.stringify(was)) return false;
      d[unit] = r;
      if (!keeps) { memory = d; return true; }
      try { storage.setItem(STORE_PREFIX + child, JSON.stringify(d)); } catch (e) { keeps = false; memory = d; }
      return true;
    }
    return {
      child: child, parent: parent, pays: Boolean(child) && !parent, today: today, get: get,
      shared: shared, absorb: absorb,
      hold: function (unit, on) { if (on) holding[unit] = true; else delete holding[unit]; },
      markOwe: function (unit) { return mark(unit, 'owe', true); }, // 노션을 못 읽어 미룬 보석 (이 기기에만)
      unmarkOwe: function (unit) { unmark(unit, 'owe'); },
      markLearn: function (unit) { return mark(unit, 'learn', today()); },
      markWords: function (unit) { return mark(unit, 'words', today()); }, // 이 기기에만 (노션 「숙제기록」에는 칸이 없다)
      markPaper: function (unit) { return mark(unit, 'paper', today()); },
      markPaid: function (unit) { return mark(unit, 'paid', true); },
      unmarkPaid: function (unit) { unmark(unit, 'paid'); }
    };
  }

  // 네 칸의 상태. again: 'closed' | 'tomorrow' | 'open' (부모는 모두 열어 봄)
  // words: 'ready' | 'wait'(불러오는 중) | 'none'(못 불러옴. 숙제 책을 막지 않는다)
  function stepsOf(record, today, parent, words) {
    var r = record || {};
    var again = !r.paper ? 'closed' : (r.paper < today ? 'open' : 'tomorrow');
    var wordsDone = Boolean(r.words);
    return { learnDone: Boolean(r.learn), wordsDone: wordsDone, wordsOpen: Boolean(parent || r.learn),
      paperOpen: Boolean(parent || (r.learn && (wordsDone || r.paper || words === 'none'))), paperDone: Boolean(r.paper), again: parent ? 'open' : again };
  }

  function questUrl(unit, child) {
    return '../../../quest_runner.html?user=' + (child === 'minseo' ? 'minseo' : 'minsu') + '&subject=korean&unit=' + encodeURIComponent(unit);
  }

  // 회차가 34개라 맨 위에 보여 줄 것만 고른다: 다시 만날 회차 하나 + 풀다 만 회차(없으면 책 순서대로 다음 회차) 하나
  function pickToday(rounds, stateOf) {
    var again = null;
    var doing = null;
    var next = null;
    rounds.forEach(function (round) {
      var s = stateOf(round);
      if (!again && s.paperDone && s.again === 'open' && !s.met) again = round;
      if (!doing && s.learnDone && !s.paperDone) doing = round;
      if (!next && !s.paperDone) next = round;
    });
    return [again, doing || next].filter(Boolean);
  }

  // 그 회차 낱말 중 한 번 이상 맞힌 수. 기기의 숙련도와 노션 숙련도 중 하나라도 있으면 센다
  function metCount(records, unit, mastery, parseMastery) {
    var items = (mastery && mastery.items) || {};
    return (records || []).filter(function (r) {
      if (!r || String(r.level || r.stage || '').trim() !== unit) return false;
      var local = items[r.id || r.pageId]; // 퀘스트 숙련도와 같은 열쇠 순서
      var remote = typeof parseMastery === 'function' ? parseMastery(r.mastery) : null;
      return Boolean((local && local.c > 0) || (remote && remote.c > 0));
    }).length;
  }

  // ---------- 화면 ----------
  function call(name, arg) {
    if (typeof global[name] !== 'function') return undefined;
    try { return global[name](arg); } catch (e) { return undefined; } // 소리 오류는 학습을 멈추지 않는다
  }

  function mount(root, opts) {
    if (!root || !global.MathExplorer || !global.MathExplorerQuiz) return null;
    var store = (opts && opts.store) || openStore();
    var say = function (text) { call('speakFairyTTS', text); };
    var ui = global.MathExplorer.makeUi(say, function () { call('fairyPraise'); }, function () { call('fairyEncourage'); }, { hintSteps: 2 });
    var el = ui.el;
    var rounds = [];
    var words = []; // 국어 낱말 (낱말 익히기, 다시 만나기 ✅)
    var wordsState = global.KoreanHomeworkWords && typeof global.fetchVocaFromNotion === 'function' ? 'wait' : 'none';
    var sync = (opts && opts.sync) || (global.KoreanHomeworkSync ? global.KoreanHomeworkSync.open(store)
      : function () { return Promise.resolve({ state: 'local', changed: false }); });
    var synced = ''; // 마지막 결과: '' | 'ok' | 'local' | 'fail'
    var paying = false; // 보석은 하나씩
    var redraw = null; // 낱말이 늦게 오면 다시 그릴 화면 (문제를 푸는 중에는 없음)

    function show(nodes, again) {
      redraw = again || null;
      call('stopFairyTTS');
      root.replaceChildren.apply(root, nodes);
      if (typeof global.scrollTo === 'function') global.scrollTo(0, 0);
    }
    function row(buttons) {
      var r = el('div', 'mx-btn-row');
      buttons.forEach(function (b) { r.appendChild(b); });
      return r;
    }
    function met(unit) {
      var M = global.QuestMastery;
      if (!M || !store.child) return false;
      return metCount(words, unit, M.loadStore(store.child), M.parseMastery) >= MET_WORDS;
    }
    function wordsFor(round) {
      return global.KoreanHomeworkWords ? global.KoreanHomeworkWords.wordsOf(words, round.unit) : [];
    }
    function stateOf(round) {
      var state = wordsState === 'ready' && !wordsFor(round).length ? 'none' : wordsState;
      var s = stepsOf(store.get(round.unit), store.today(), store.parent, state);
      s.words = state;
      s.met = s.paperDone && met(round.unit); // 용어방에서 먼저 맞혔어도 숙제 뒤에 ✅
      return s;
    }
    function nowText(s) {
      if (s.learnDone && s.paperDone && s.met) return '모두 마쳤어요';
      if (!s.learnDone) return '🌱 먼저 배우기부터';
      if (!s.wordsDone && s.words !== 'none') return '📇 숙제에 나올 낱말 익히기';
      if (!s.paperDone) return '📖 숙제 책을 펴요';
      return s.again === 'open' ? '👋 낱말을 다시 만나요' : '👋 내일 다시 만나요';
    }

    function roundButton(round) {
      var s = stateOf(round);
      var btn = ui.button('', 'mx-btn hw-round', function () { showRound(round); });
      btn.appendChild(el('span', 'hw-round-title', round.title));
      btn.appendChild(el('span', 'hw-round-now', nowText(s)));
      var marks = el('span', 'hw-round-marks', (store.parent ? [s.learnDone, s.paperDone, s.met] : [s.learnDone, s.wordsDone, s.paperDone, s.met]).map(function (d) { return d ? '✅' : '⬜'; }).join(''));
      marks.setAttribute('aria-hidden', 'true');
      btn.appendChild(marks);
      return btn;
    }

    function showList() {
      var nodes = [];
      var grade = null;
      var card = null;
      if (store.parent) nodes.push(ui.guide(parentText()));
      var today = store.parent ? [] : pickToday(rounds, stateOf);
      if (today.length) {
        card = ui.card('⭐ 오늘은 여기부터');
        today.forEach(function (round) {
          card.appendChild(el('div', 'hw-today-book', '숙제 책 ' + round.grade));
          card.appendChild(roundButton(round));
        });
        nodes.push(card);
      }
      rounds.forEach(function (round) {
        if (round.grade !== grade) {
          grade = round.grade;
          card = ui.card('📗 숙제 책 ' + grade);
          nodes.push(card);
        }
        card.appendChild(roundButton(round));
      });
      show(nodes, showList);
      payOwed();
    }
    function parentText() {
      var who = store.child === 'minseo' ? '민서' : '민수';
      if (synced === 'fail') return '👀 지금은 ' + who + '의 진행도를 불러오지 못했어요. 나중에 다시 열어 주세요.';
      return '👀 ' + who + '가 한 데까지 보여요. 여기서 풀어도 기록과 보석은 남지 않아요.';
    }
    // 노션과 진도를 맞춘다. 문제를 푸는 중이면(redraw 없음) 다시 그리지 않는다
    function syncNow() {
      return sync(rounds.map(function (r) { return r.unit; })).then(function (got) {
        var news = got.changed || (store.parent && got.state !== synced);
        synced = got.state;
        if (news && redraw) redraw();
        return got.state;
      });
    }

    function stepCard(icon, title, state, text, buttons) {
      var card = el('section', 'mx-card hw-step hw-' + state);
      var head = el('div', 'hw-step-head');
      head.appendChild(el('span', 'hw-step-icon', state === 'done' ? '✅' : icon));
      head.appendChild(el('h2', 'mx-title', title));
      card.appendChild(head);
      card.appendChild(ui.guide(text));
      if (buttons.length) card.appendChild(row(buttons));
      return card;
    }

    function showRound(round) {
      var s = stateOf(round);
      var learn = stepCard('🌱', '먼저 배우기', s.learnDone ? 'done' : 'now',
        s.learnDone ? '다 배웠어요. 언제든 다시 볼 수 있어요.' : '낱말 속에 숨은 규칙을 먼저 찾아요. ' + round.items.length + '문제예요.',
        [ui.button(s.learnDone ? '다시 배우기' : '▶ 시작', s.learnDone ? 'mx-btn' : 'mx-btn primary', function () { startLearn(round); })]);

      var wordsText = !s.wordsOpen ? '먼저 배우기를 마치면 열려요.'
        : s.words === 'wait' ? '낱말을 불러오는 중이에요…'
          : s.words === 'none' ? '지금은 낱말을 불러오지 못했어요. 숙제 책부터 풀어도 돼요.'
            : store.parent ? '숙제에 나올 낱말 ' + wordsFor(round).length + '개예요. 마쳤는지는 아이 기기에서만 보여요.'
              : s.wordsDone ? '낱말을 다 익혔어요. 언제든 다시 볼 수 있어요.'
                : s.paperDone ? '숙제 책을 풀 때 몰랐던 낱말이 있었나요? 여기서 익힐 수 있어요.'
                  : '숙제에 나올 낱말 ' + wordsFor(round).length + '개를 뜻과 함께 익혀요. 모르는 낱말이 있어도 괜찮아요.';
      var learned = s.wordsDone && !store.parent;
      var wordStep = stepCard('📇', '낱말 익히기', learned ? 'done' : (s.wordsOpen && s.words === 'ready' ? 'now' : 'locked'), wordsText,
        s.wordsOpen && s.words === 'ready' ? [ui.button(learned ? '다시 익히기' : '▶ 시작', learned ? 'mx-btn' : 'mx-btn primary', function () { startWords(round); })] : []);

      var paperText = !s.paperOpen ? '낱말 익히기를 마치면 열려요.'
        : (s.paperDone ? '숙제 책까지 다 풀었어요!' : '숙제 책 ' + round.grade + '의 「' + round.title + '」를 펴고 풀어요.');
      var paper = stepCard('📖', '숙제 책 풀기', s.paperDone ? 'done' : (s.paperOpen ? 'now' : 'locked'), paperText,
        s.paperOpen && !s.paperDone ? [
          ui.button('다 했어요', 'mx-btn primary', function () {
            store.markPaper(round.unit);
            syncNow();
            showRound(round); // 화면을 바꿀 때 소리를 멈추므로 칭찬은 그다음에
            call('fairyPraise');
          }),
          ui.button('막혔어요', 'mx-btn', function () { if (s.words === 'ready') startWords(round); else startLearn(round); })
        ] : []);

      var againText = { closed: '숙제 책을 다 풀면 다음 날 열려요.', tomorrow: '내일 열려요. 오늘은 여기까지!', open: '숙제에서 만난 낱말을 새 문장으로 다시 만나요.' }[s.again];
      var again = stepCard('👋', '다시 만나기', s.met ? 'done' : (s.again === 'open' ? 'now' : 'locked'),
        s.met ? '낱말을 잘 기억하고 있어요. 또 만나도 좋아요.' : againText,
        s.again === 'open' ? [ui.button('⚡ 5분 퀘스트로', 'mx-btn primary', function () {
          global.location.href = questUrl(round.unit, store.child);
        })] : []);

      var head = ui.card('');
      head.classList.add('hw-round-head');
      head.appendChild(el('p', 'hw-book', '📗 숙제 책 ' + round.grade));
      head.appendChild(el('h2', 'mx-title', round.title));
      head.appendChild(ui.button('📚 다른 회차', 'mx-btn', showList));
      show([head, learn, wordStep, paper, again], function () { showRound(round); });
    }

    // 📇 낱말 익히기: 숙제 책을 펴기 전에 (보석은 먼저 배우기에서만)
    function startWords(round) {
      global.KoreanHomeworkWords.start({
        ui: ui, words: wordsFor(round), show: show, say: say,
        onQuit: function () { showRound(round); },
        onDone: function () {
          store.markWords(round.unit);
          showRound(round); // 화면을 바꿀 때 소리를 멈추므로 칭찬은 그다음에
          call('fairyPraise');
        }
      });
    }

    // 🌱 먼저 배우기: 문항을 제목(Q01…) 순서대로 한 번씩
    function startLearn(round) {
      var session = {};
      var LL = global.LearningLog;
      function ask(idx) {
        if (idx >= round.items.length) { finish(); return; }
        var item = round.items[idx];
        var track = LL && LL.itemTracker && item.id
          ? LL.itemTracker({ subject: '국어', list: round.items, idx: idx, session: session, key: LL.keyFor('c', item.id) }) : null;
        var card = ui.card('🌱 먼저 배우기');
        var top = el('div', 'hw-learn-top');
        top.appendChild(el('div', 'mx-quiz-counter', (idx + 1) + ' / ' + round.items.length));
        top.appendChild(ui.button('🔊 읽어 줘요', 'mx-btn', function () { say(item.q); }));
        card.appendChild(top);
        var next = ui.button(idx + 1 < round.items.length ? '다음 ▶' : '다 했어요 🎉', 'mx-btn primary', function () { ask(idx + 1); });
        var nextRow = row([next]);
        nextRow.hidden = true;
        card.appendChild(ui.choiceQuestion({
          question: item.q, choices: item.choices, answer: item.answerIndex, column: true,
          hint: item.hint, explain: item.explain,
          onHelp: function () { if (track) track.hint(); },
          onWrong: function (text) { if (track) track.wrong(text); },
          onSolved: function () { if (track) track.done(); nextRow.hidden = false; }
        }));
        card.appendChild(nextRow);
        show([card, ui.button('그만하고 돌아가기', 'mx-btn hw-quit', function () { showRound(round); })]);
      }
      function finish() {
        store.markLearn(round.unit);
        if (store.pays && global.TodayPath) global.TodayPath.markDone({ subject: '국어', kind: 'quiz' });
        showRound(round); // 화면을 바꿀 때 소리를 멈추므로 보상은 그다음에
        payLearn(round.unit);
        call('fairyReward');
      }
      ask(0);
    }

    // 회차마다 처음 한 번만, 어느 기기에서든. 노션을 읽어 다른 기기에서 받았는지 본 뒤 준다.
    // 끊겨서 못 보면 미뤘다가(owe) 다음에 목록에서 준다. 칸이 없으면('local') 이 기기 기록만 보고 준다
    function payLearn(unit) {
      var due = store.pays && !store.get(unit).paid && typeof global.grantRewardAndShowUI === 'function';
      if (due) store.markOwe(unit);
      if (!due || paying) { syncNow(); return Promise.resolve(false); }
      paying = true;
      return syncNow().then(function (state) {
        if (state === 'fail') return false;
        if (store.get(unit).paid) { store.unmarkOwe(unit); return false; }
        store.hold(unit, true);
        store.markPaid(unit); // 주는 사이에 화면이 닫혀도 이 기기에서 두 번 주지 않는다
        store.unmarkOwe(unit);
        var res;
        try { res = global.grantRewardAndShowUI(LEARN_GEMS, false, 'korean'); } catch (e) { res = Promise.reject(e); }
        return Promise.resolve(res).then(function (ok) {
          return Boolean(ok || global.MinminRewardGrant); // 거짓이어도 지급 모듈이 있으면 상한이거나 대기열
        }, function () { return false; }).then(function (done) {
          store.hold(unit, false);
          if (!done) { store.unmarkPaid(unit); store.markOwe(unit); return false; }
          return syncNow().then(function () { return true; });
        });
      }).then(function (done) { paying = false; return done; }, function () { paying = false; return false; });
    }
    // 미뤄 둔 보석: 목록에 있을 때만 하나씩
    function payOwed() {
      if (!store.pays || paying || (synced !== 'ok' && synced !== 'local')) return;
      var owed = rounds.filter(function (r) { var x = store.get(r.unit); return x.owe && !x.paid; })[0];
      // 주었거나 다른 기기가 벌써 받은 것이면 다음 회차로. 표시가 남았으면(끊김·지급 실패) 멈춘다
      if (owed) payLearn(owed.unit).then(function () { if (!store.get(owed.unit).owe && redraw === showList) payOwed(); });
    }

    var FAIL_EMPTY = '아직 준비된 회차가 없어요. 부모님께 알려 주세요.';
    function load() {
      show([ui.guide('방학숙제를 불러오는 중이에요…')]);
      return loadRounds(opts).then(function (got) {
        if (got.fail) {
          show([ui.guide(got.fail === 'empty' ? FAIL_EMPTY : global.MathExplorerQuiz.failText(got.fail)),
            row([ui.button('🔁 다시 불러오기', 'mx-btn primary', load)])]);
          return;
        }
        rounds = got.rounds;
        showList();
        loadWords();
        syncNow().then(function () { if (redraw === showList) payOwed(); });
      });
    }
    // 화면을 켜 둔 채 다른 기기에서 했을 수 있으니 돌아오면 다시 맞춘다
    if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && rounds.length && redraw) syncNow().then(function () { if (redraw === showList) payOwed(); });
      });
    }
    // 낱말이 늦으면 「불러오는 중」, 실패하면 숙제 책을 막지 않는다
    function loadWords() {
      if (typeof global.fetchVocaFromNotion !== 'function') return;
      function settle(list) {
        words = list || [];
        wordsState = words.length && global.KoreanHomeworkWords ? 'ready' : 'none';
        if (redraw) redraw();
      }
      Promise.resolve(global.fetchVocaFromNotion({ subject: '국어', studentName: store.child === 'minseo' ? '민서' : '민수' }))
        .then(settle, function () { settle([]); });
    }
    return load();
  }

  var api = {
    UNIT_HEAD: UNIT_HEAD, MET_WORDS: MET_WORDS,
    buildQueryBody: buildQueryBody, loadRounds: loadRounds, groupRounds: groupRounds, titleOf: titleOf,
    kstDate: kstDate, openStore: openStore, stepsOf: stepsOf, questUrl: questUrl, pickToday: pickToday, metCount: metCount, mount: mount
  };
  global.KoreanHomework = api;

  if (typeof document !== 'undefined' && document && typeof document.addEventListener === 'function') {
    document.addEventListener('DOMContentLoaded', function () {
      var root = document.getElementById('hwRoot');
      if (root) mount(root);
    });
  }
})(typeof window !== 'undefined' ? window : globalThis);
