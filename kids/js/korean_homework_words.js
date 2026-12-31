// 📇 방학숙제 「낱말 익히기」 — 전역 KoreanHomeworkWords (docs/korean_homework_vocab_spec.md §2)
// 숙제 책을 펴기 전에 그 회차 낱말을 뜻·예문으로 배운다. 낱말은 노션 VOCA_DB의 회차 낱말을 그대로 쓴다.
// 카드 네 장 보기 → 뜻 보고 낱말 고르기를 되풀이하고, 틀린 낱말은 한 번 더, 끝에 첫소리만 보고 떠올린다.
(function (global) {
  'use strict';

  var GROUP = 4;
  var BLANK = /\(\s*\)/;

  // '사진관' → 'ㅅㅈㄱ' (core.js 공용 함수)
  function firstSounds(word) { return global.getChosung(word); }

  // 노션 낱말 → 그 회차 낱말 [{ word, meaning, blank, example }]. 등록한 순서대로, 같은 낱말은 한 번만
  function wordsOf(records, unit) {
    var seen = {};
    return (records || []).filter(function (r) {
      return r && r.word && r.meaning && String(r.level || r.stage || '').trim() === unit;
    }).sort(function (a, b) { return String(a.createdTime || '').localeCompare(String(b.createdTime || '')); })
      .filter(function (r) {
        if (Object.prototype.hasOwnProperty.call(seen, r.word)) return false;
        seen[r.word] = true;
        return true;
      }).map(function (r) {
        var d = String(r.detailContext || '');
        return { word: r.word, meaning: r.meaning, blank: BLANK.test(d) ? d.replace(BLANK, '○○○') : '', example: d.replace(BLANK, r.word) };
      });
  }

  function shuffled(list, rng) {
    var a = list.slice();
    for (var i = a.length - 1; i > 0; i -= 1) {
      var j = Math.floor(rng() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 보기 셋. 첫 글자나 끝 글자가 같은 낱말(사진관·박물관)을 먼저 섞어 뜻으로 가르게 한다
  function questionOf(item, words, rng) {
    var random = rng || Math.random;
    var last = item.word.slice(-1);
    var near = function (w) { return w.word.charAt(0) === item.word.charAt(0) || w.word.slice(-1) === last; };
    var others = shuffled(words.filter(function (w) { return w.word !== item.word; }), random);
    var picked = others.filter(near).slice(0, 1);
    others.forEach(function (w) { if (picked.length < 2 && picked.indexOf(w) === -1) picked.push(w); });
    return {
      question: '이 뜻을 가진 낱말은 무엇일까요?\n「' + item.meaning + '」',
      choices: [item.word].concat(picked.map(function (w) { return w.word; })), answer: 0,
      hint: '첫소리는 ' + firstSounds(item.word) + '이에요.' + (item.blank ? ' ' + item.blank : ''),
      explain: item.word + ': ' + item.meaning + (item.example ? '. ' + item.example : '')
    };
  }

  // 네 개씩. 마지막에 하나만 남으면 앞 묶음에 붙인다
  function groupsOf(words) {
    var out = [];
    for (var i = 0; i < words.length; i += GROUP) out.push(words.slice(i, i + GROUP));
    if (out.length > 1 && out[out.length - 1].length === 1) out[out.length - 2].push(out.pop()[0]);
    return out;
  }

  // o = { ui, words, show(nodes), say(text), onDone(), onQuit(), rng }
  function start(o) {
    var ui = o.ui;
    var el = ui.el;
    var groups = groupsOf(o.words);
    var again = []; // 틀렸거나 도움을 받은 낱말

    function screen(title, count, nodes, next) {
      var card = ui.card(title);
      if (count) card.appendChild(el('div', 'mx-quiz-counter', count));
      nodes.forEach(function (n) { card.appendChild(n); });
      if (next) card.appendChild(next);
      o.show([card, ui.button('그만하고 돌아가기', 'mx-btn hw-quit', o.onQuit)]);
    }
    function nextRow(label, go) {
      var row = el('div', 'mx-btn-row');
      row.appendChild(ui.button(label, 'mx-btn primary', go));
      return row;
    }

    function cards(g) {
      if (g >= groups.length) { retry(); return; }
      var list = groups[g].map(function (w) {
        var box = el('div', 'hw-word');
        var top = el('div', 'hw-word-top');
        top.appendChild(el('strong', 'hw-word-name', w.word));
        var ear = ui.button('🔊', 'mx-btn hw-word-ear', function () { o.say(w.word + '. ' + w.meaning + '. ' + w.example); });
        ear.setAttribute('aria-label', w.word + ' 듣기');
        top.appendChild(ear);
        box.appendChild(top);
        box.appendChild(el('p', 'hw-word-mean', w.meaning));
        if (w.example) box.appendChild(el('p', 'hw-word-ex', w.example));
        return box;
      });
      screen('📇 낱말과 뜻을 읽어요', (g + 1) + ' / ' + groups.length + ' 묶음', list,
        nextRow('다 읽었어요 ▶', function () { quiz(shuffled(groups[g], o.rng || Math.random), 0, function () { cards(g + 1); }); }));
    }

    function quiz(list, i, done) {
      if (i >= list.length) { done(); return; }
      var item = list[i];
      var q = questionOf(item, o.words, o.rng);
      var slipped = false;
      function slip() { if (!slipped) { slipped = true; again.push(item); } }
      var row = nextRow('다음 ▶', function () { quiz(list, i + 1, done); });
      row.hidden = true;
      screen('📇 뜻을 보고 골라요', (i + 1) + ' / ' + list.length, [ui.choiceQuestion({
        question: q.question, choices: q.choices, answer: q.answer, column: true, hint: q.hint, explain: q.explain,
        onHelp: slip, onWrong: slip, onSolved: function () { row.hidden = false; }
      })], row);
    }

    // 틀린 낱말만 한 바퀴 더. 또 틀려도 여기서 멈춘다 (막혔어요로 언제든 다시 온다)
    function retry() {
      var list = again;
      again = [];
      quiz(list, 0, recall);
    }

    // 숙제 책은 보기 없이 낱말을 써야 한다. 첫소리만 보고 떠올린 뒤 눌러서 맞춰 본다
    function recall() {
      var list = o.words.map(function (w) {
        var line = el('div', 'hw-recall');
        line.appendChild(el('p', 'hw-word-mean', w.meaning));
        var btn = ui.button(firstSounds(w.word), 'mx-btn hw-recall-btn', function () {
          btn.textContent = w.word;
          btn.classList.add('is-correct');
        });
        line.appendChild(btn);
        return line;
      });
      screen('✏️ 보지 않고 떠올려요', '', [ui.guide('뜻을 읽고 낱말을 말해 봐요. 그다음 첫소리를 누르면 맞는지 볼 수 있어요.')].concat(list), nextRow('다 떠올렸어요 🎉', o.onDone));
    }
    cards(0);
  }

  global.KoreanHomeworkWords = { firstSounds: firstSounds, wordsOf: wordsOf, questionOf: questionOf, groupsOf: groupsOf, start: start };
})(typeof window !== 'undefined' ? window : globalThis);
