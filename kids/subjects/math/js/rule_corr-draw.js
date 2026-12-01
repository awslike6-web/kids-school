// 초등 5학년 1학기 '3. 규칙과 대응' 그리기 부품 RuleCorrDraw: 짝 그림·대응 표·요술 상자 (docs/math_5-1_corr_spec.md)
(function (global) {
  'use strict';

  var COUNT_UNITS = {
    '개': true,
    '자루': true,
    '장': true,
    '마리': true,
    '일': true,
    '살': true,
    '명': true,
    '대': true,
    '권': true,
    '송이': true,
    '병': true
  };

  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    try {
      return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function uiHelpers(ui) {
    var elFn = (ui && typeof ui.el === 'function') ? ui.el : makeEl;
    var btnFn = (ui && typeof ui.button === 'function') ? ui.button : function (text, cls, fn) {
      var b = makeEl('button', cls || 'mx-btn', text);
      b.type = 'button';
      if (typeof fn === 'function') b.addEventListener('click', fn);
      return b;
    };
    return { el: elFn, button: btnFn };
  }

  function playTapSound() {
    var sq = global.MathSquishy;
    if (!sq) return;
    try {
      if (typeof sq.tap === 'function') sq.tap();
      else if (typeof sq.pop === 'function') sq.pop();
      else if (typeof sq.play === 'function') sq.play('tap');
    } catch (e) {
      // 효과음 모듈이 없거나 실패하면 조용히 넘김
    }
  }

  function normalizeOp(op) {
    if (op === '×' || op === '*' || op === 'x' || op === 'X') return '×';
    if (op === '+') return '+';
    if (op === '−' || op === '-') return '−';
    if (op === '÷' || op === '/') return '÷';
    return '';
  }

  function isIntNum(v) {
    return typeof v === 'number' && isFinite(v) && Math.floor(v) === v;
  }

  function clonePairs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      out.push([list[i][0], list[i][1]]);
    }
    return out;
  }

  // 순수 함수: 규칙 적용 (DOM 없음)
  function applyRule(rule, x) {
    if (!rule || typeof rule !== 'object') return null;
    var op = normalizeOp(rule.op);
    var k = Number(rule.k);
    var n = Number(x);
    if (!op || !isFinite(k) || !isFinite(n)) return null;
    if (op === '×') return n * k;
    if (op === '+') return n + k;
    if (op === '−') return n - k;
    if (op === '÷') {
      if (k === 0 || n % k !== 0) return null;
      return n / k;
    }
    return null;
  }

  // 순수 함수: 규칙을 식으로 변환 (DOM 없음)
  function ruleText(rule) {
    if (!rule || typeof rule !== 'object') return '';
    var op = normalizeOp(rule.op);
    if (!op || rule.k === undefined || rule.k === null) return '';
    return '△ = □ ' + op + ' ' + String(rule.k);
  }

  // 순수 함수: 모든 (□, △) 짝이 규칙에 맞는지 확인 (DOM 없음)
  function fitsAll(rule, pairs) {
    if (!rule || !Array.isArray(pairs) || pairs.length === 0) return false;
    for (var i = 0; i < pairs.length; i += 1) {
      var p = pairs[i];
      var x;
      var y;
      if (Array.isArray(p) && p.length >= 2) {
        x = Number(p[0]);
        y = Number(p[1]);
      } else if (p && typeof p === 'object') {
        x = Number(p.x !== undefined ? p.x : p.top);
        y = Number(p.y !== undefined ? p.y : p.bottom);
      } else {
        return false;
      }
      var res = applyRule(rule, x);
      if (res === null || res !== y) return false;
    }
    return true;
  }

  // 순수 함수: 한 짝 (x, y)에 맞는 §2 범위 안의 규칙들 (자기 자신 규칙은 제외, DOM 없음)
  function firstPairRules(x, y, excludeRule) {
    var nx = Number(x);
    var ny = Number(y);
    if (!isIntNum(nx) || !isIntNum(ny) || nx < 1 || ny < 1) return [];

    var exOp = excludeRule ? normalizeOp(excludeRule.op) : '';
    var exK = excludeRule ? Number(excludeRule.k) : NaN;
    var out = [];

    function pushIfAllowed(op, k) {
      if (exOp && op === exOp && k === exK) return;
      out.push({ op: op, k: k });
    }

    if (ny % nx === 0) {
      var mk = ny / nx;
      if (mk >= 2 && mk <= 9) pushIfAllowed('×', mk);
    }
    var ak = ny - nx;
    if (ak >= 1 && ak <= 20) pushIfAllowed('+', ak);

    var sk = nx - ny;
    if (sk >= 1 && sk <= 5) pushIfAllowed('−', sk);

    if (nx % ny === 0) {
      var dk = nx / ny;
      if (dk >= 2 && dk <= 9) pushIfAllowed('÷', dk);
    }

    return out;
  }

  function formatPerLabel(o) {
    if (o.perText !== undefined && o.perText !== null && o.perText !== '') {
      return String(o.perText);
    }
    var per = o.per !== undefined && o.per !== null ? String(o.per) : '';
    var unit = o.unit !== undefined && o.unit !== null ? String(o.unit) : '';
    if (!per) return unit;
    if (!unit) return per + '개';
    if (COUNT_UNITS[unit]) return per + unit;
    return unit + ' ' + per + '개';
  }

  // 1) 짝 그림 줄 (1관·3관)
  function pairPics(opts) {
    var o = opts || {};
    var n = Math.max(1, Math.min(4, Math.floor(Number(o.n) || 2)));
    var icon = o.icon !== undefined && o.icon !== null ? String(o.icon) : '';
    var perLabel = formatPerLabel(o);

    var wrap = makeEl('div', 'rc-pair-pics');
    wrap.setAttribute('role', 'group');
    if (o.caption) {
      wrap.setAttribute('aria-label', String(o.caption));
      wrap.appendChild(makeEl('div', 'rc-caption', String(o.caption)));
    }

    var cards = makeEl('div', 'rc-cards');
    for (var i = 0; i < n; i += 1) {
      var card = makeEl('div', 'rc-card');
      var iconEl = makeEl('span', 'rc-icon', icon);
      iconEl.setAttribute('aria-hidden', 'true');
      card.appendChild(iconEl);
      if (perLabel) {
        card.appendChild(makeEl('span', 'rc-per', perLabel));
      }
      cards.appendChild(card);
    }

    wrap.appendChild(cards);
    return wrap;
  }

  function makeRowHeader(sym, symCls, rawLabel) {
    var th = makeEl('th', 'rc-th');
    th.setAttribute('scope', 'row');
    th.appendChild(makeEl('span', 'rc-sym ' + symCls, sym));
    var text = rawLabel !== undefined && rawLabel !== null ? String(rawLabel).trim() : '';
    if (text.indexOf(sym) === 0) {
      text = text.slice(sym.length).trim();
    }
    if (text) {
      th.appendChild(makeEl('span', 'rc-th-text', text));
    }
    return th;
  }

  // 2) 대응 표 (2관·3관)
  function corrTable(opts) {
    var o = opts || {};
    var top = o.top || {};
    var bottom = o.bottom || {};
    var topVals = Array.isArray(top.values) ? top.values : [];
    var botVals = Array.isArray(bottom.values) ? bottom.values : [];
    var blanks = Array.isArray(o.blanks) ? o.blanks : [];
    var hasAsk = o.ask !== undefined && o.ask !== null && o.ask !== '';

    var maxBase = hasAsk ? 3 : 5;
    var baseCount = Math.min(maxBase, Math.max(topVals.length, botVals.length));
    var blankOrder = {};
    for (var b = 0; b < blanks.length; b += 1) {
      blankOrder[Number(blanks[b])] = b;
    }

    var table = makeEl('table', 'rc-table');
    var tbody = makeEl('tbody');
    var trTop = makeEl('tr', 'rc-row rc-top');
    var trBot = makeEl('tr', 'rc-row rc-bottom');

    trTop.appendChild(makeRowHeader('□', 'rc-sym-top', top.label));
    trBot.appendChild(makeRowHeader('△', 'rc-sym-bottom', bottom.label));

    var orderedBlankCells = [];
    for (var i = 0; i < baseCount; i += 1) {
      var tVal = topVals[i] !== undefined && topVals[i] !== null ? String(topVals[i]) : '';
      trTop.appendChild(makeEl('td', 'rc-cell', tVal));

      var isBlank = blankOrder[i] !== undefined;
      if (isBlank) {
        var bCell = makeEl('td', 'rc-cell rc-blank', '?');
        bCell.setAttribute('aria-label', '빈칸');
        trBot.appendChild(bCell);
        orderedBlankCells[blankOrder[i]] = bCell;
      } else {
        var bVal = botVals[i] !== undefined && botVals[i] !== null ? String(botVals[i]) : '';
        trBot.appendChild(makeEl('td', 'rc-cell', bVal));
      }
    }

    var revealTargets = [];
    for (var r = 0; r < orderedBlankCells.length; r += 1) {
      if (orderedBlankCells[r]) revealTargets.push(orderedBlankCells[r]);
    }

    if (hasAsk) {
      var dotsTop = makeEl('td', 'rc-cell rc-dots', '…');
      var dotsBot = makeEl('td', 'rc-cell rc-dots', '…');
      dotsTop.setAttribute('aria-hidden', 'true');
      dotsBot.setAttribute('aria-hidden', 'true');
      trTop.appendChild(dotsTop);
      trBot.appendChild(dotsBot);

      var askTopText = (typeof o.ask === 'object' && o.ask !== null)
        ? String(o.ask.top !== undefined ? o.ask.top : (o.ask.x !== undefined ? o.ask.x : ''))
        : String(o.ask);
      trTop.appendChild(makeEl('td', 'rc-cell rc-ask-top', askTopText));

      var askCell = makeEl('td', 'rc-cell rc-blank rc-ask', '?');
      askCell.setAttribute('aria-label', '구할 수');
      trBot.appendChild(askCell);
      revealTargets.push(askCell);
    }

    tbody.appendChild(trTop);
    tbody.appendChild(trBot);
    table.appendChild(tbody);

    function reveal(answers) {
      var list = Array.isArray(answers)
        ? answers
        : (answers !== undefined && answers !== null ? [answers] : []);
      for (var k = 0; k < revealTargets.length; k += 1) {
        if (k >= list.length || list[k] === undefined || list[k] === null) continue;
        var cell = revealTargets[k];
        cell.textContent = String(list[k]);
        cell.classList.remove('rc-blank');
        cell.classList.add('rc-filled');
        cell.removeAttribute('aria-label');
      }
    }

    return {
      el: table,
      reveal: reveal
    };
  }

  // 3) 요술 상자 놀이 (6관)
  function ruleBox(ui, opts) {
    var hasOpts = Boolean(opts && typeof opts === 'object');
    var o = hasOpts ? opts : (ui && typeof ui === 'object' ? ui : {});
    var h = uiHelpers(hasOpts ? ui : null);

    var rule = o.rule || { op: '+', k: 1 };
    var inputs = Array.isArray(o.inputs) ? o.inputs.slice(0, 4) : [1, 2, 3, 4];
    var maxSlots = Math.max(1, Math.min(4, inputs.length));
    var minTries = Math.max(1, Math.min(maxSlots, Math.floor(Number(o.minTries) || 2)));

    var triedPairs = [];
    var readyCbs = [];
    if (typeof o.onReady === 'function') readyCbs.push(o.onReady);
    var readyCalled = false;
    var animating = false;
    var revealed = false;
    var dropTimer = null;
    var chipBtns = [];

    var wrap = h.el('div', 'rc-rule-box');

    var chipsRow = h.el('div', 'rc-chips');
    chipsRow.setAttribute('role', 'group');
    chipsRow.setAttribute('aria-label', '넣을 수 칩');

    var boxEl = h.el('div', 'rc-box');
    var hatEl = h.el('span', 'rc-box-hat', '🎩');
    hatEl.setAttribute('aria-hidden', 'true');
    var dropEl = h.el('span', 'rc-drop-token', '');
    dropEl.hidden = true;
    dropEl.setAttribute('aria-hidden', 'true');
    var boxRuleEl = h.el('span', 'rc-box-rule', '?');
    boxEl.appendChild(hatEl);
    boxEl.appendChild(dropEl);
    boxEl.appendChild(boxRuleEl);

    var logTable = h.el('table', 'rc-table rc-log');
    var logBody = h.el('tbody');
    var logTop = h.el('tr', 'rc-row rc-top');
    var logBot = h.el('tr', 'rc-row rc-bottom');
    logTop.appendChild(makeRowHeader('□', 'rc-sym-top', '넣은 수'));
    logBot.appendChild(makeRowHeader('△', 'rc-sym-bottom', '나온 수'));

    var logTopCells = [];
    var logBotCells = [];
    for (var s = 0; s < maxSlots; s += 1) {
      var tc = h.el('td', 'rc-cell rc-log-empty', '');
      var bc = h.el('td', 'rc-cell rc-log-empty', '');
      logTop.appendChild(tc);
      logBot.appendChild(bc);
      logTopCells.push(tc);
      logBotCells.push(bc);
    }
    logBody.appendChild(logTop);
    logBody.appendChild(logBot);
    logTable.appendChild(logBody);

    function guideMessage(cnt) {
      return '위 숫자 칩을 ' + minTries + '개 골라 상자에 넣어 보세요 (' + cnt + '/' + minTries + ')';
    }

    var guideEl = h.el('div', 'rc-guide', guideMessage(0));
    guideEl.setAttribute('aria-live', 'polite');

    function fireReadyOnce() {
      if (readyCalled) return;
      readyCalled = true;
      var list = readyCbs.slice();
      readyCbs = [];
      var snapshot = clonePairs(triedPairs);
      for (var i = 0; i < list.length; i += 1) {
        list[i](snapshot);
      }
    }

    function commitTry(inVal, outVal) {
      animating = false;
      dropTimer = null;
      dropEl.classList.remove('rc-drop');
      dropEl.hidden = true;

      var idx = triedPairs.length;
      triedPairs.push([inVal, outVal]);

      if (idx < maxSlots) {
        var tc = logTopCells[idx];
        var bc = logBotCells[idx];
        tc.textContent = String(inVal);
        bc.textContent = outVal !== null ? String(outVal) : '?';
        tc.classList.remove('rc-log-empty');
        bc.classList.remove('rc-log-empty');
        if (!reducedMotion()) {
          tc.classList.add('rc-log-new');
          bc.classList.add('rc-log-new');
        }
      }

      guideEl.textContent = guideMessage(triedPairs.length);
      if (triedPairs.length >= minTries) {
        guideEl.hidden = true;
        boxEl.classList.add('rc-box-small');
        fireReadyOnce();
      }
    }

    function bindChip(btn, val) {
      btn.addEventListener('click', function () {
        if (animating || revealed || btn.disabled) return;
        btn.disabled = true;
        btn.classList.add('is-used');
        btn.setAttribute('aria-pressed', 'true');
        playTapSound();

        var outVal = applyRule(rule, val);
        if (reducedMotion()) {
          commitTry(val, outVal);
          return;
        }

        animating = true;
        dropEl.textContent = String(val);
        dropEl.hidden = false;
        dropEl.classList.remove('rc-drop');
        void dropEl.offsetWidth;
        dropEl.classList.add('rc-drop');
        dropTimer = global.setTimeout(function () {
          commitTry(val, outVal);
        }, 400);
      });
    }

    for (var c = 0; c < maxSlots; c += 1) {
      var val = Number(inputs[c]);
      var chip = h.button(String(val), 'mx-btn rc-chip', null);
      chip.setAttribute('aria-pressed', 'false');
      chip.setAttribute('aria-label', String(val) + ' 상자에 넣기');
      bindChip(chip, val);
      chipBtns.push(chip);
      chipsRow.appendChild(chip);
    }

    function reveal() {
      revealed = true;
      if (dropTimer !== null) {
        global.clearTimeout(dropTimer);
        dropTimer = null;
      }
      animating = false;
      dropEl.classList.remove('rc-drop');
      dropEl.hidden = true;
      for (var i = 0; i < chipBtns.length; i += 1) {
        chipBtns[i].disabled = true;
      }
      boxRuleEl.textContent = ruleText(rule);
      boxEl.classList.add('is-revealed');
    }

    function tried() {
      return clonePairs(triedPairs);
    }

    function onReady(fn) {
      if (typeof fn !== 'function') return;
      if (readyCalled) return;
      readyCbs.push(fn);
    }

    wrap.appendChild(chipsRow);
    wrap.appendChild(boxEl);
    wrap.appendChild(logTable);
    wrap.appendChild(guideEl);

    return {
      el: wrap,
      reveal: reveal,
      tried: tried,
      onReady: onReady
    };
  }

  global.RuleCorrDraw = {
    applyRule: applyRule,
    ruleText: ruleText,
    fitsAll: fitsAll,
    firstPairRules: firstPairRules,
    pairPics: pairPics,
    corrTable: corrTable,
    ruleBox: ruleBox
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.RuleCorrDraw;
})(typeof window !== 'undefined' ? window : globalThis);
