// 초등 5학년 1학기 '2. 약수와 배수' 그리기 부품 FactorMultDraw: 똑같이 나누기 놀이·수 줄·짝 칩 (docs/math_5-1_factor_spec.md)
(function (global) {
  'use strict';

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

  // 순수 함수: n의 약수 오름차순 (DOM 없음)
  function factorsOf(n) {
    var num = Math.floor(Number(n));
    if (isNaN(num) || num < 1) return [];
    var low = [];
    var high = [];
    for (var i = 1; i * i <= num; i += 1) {
      if (num % i === 0) {
        low.push(i);
        var q = num / i;
        if (q !== i) high.push(q);
      }
    }
    for (var j = high.length - 1; j >= 0; j -= 1) {
      low.push(high[j]);
    }
    return low;
  }

  // 순수 함수: a의 배수 count개 [a, 2a, ...] (DOM 없음)
  function multiplesOf(a, count) {
    var base = Math.floor(Number(a));
    var cnt = Math.floor(Number(count));
    if (isNaN(base) || base < 1 || isNaN(cnt) || cnt < 1) return [];
    var out = [];
    for (var i = 1; i <= cnt; i += 1) {
      out.push(base * i);
    }
    return out;
  }

  // 순수 함수: 최대공약수 (DOM 없음)
  function gcd(a, b) {
    var x = Math.abs(Math.floor(Number(a)));
    var y = Math.abs(Math.floor(Number(b)));
    if (isNaN(x) || isNaN(y)) return 0;
    if (x === 0 && y === 0) return 0;
    while (y !== 0) {
      var t = x % y;
      x = y;
      y = t;
    }
    return x;
  }

  // 순수 함수: 최소공배수 (DOM 없음)
  function lcm(a, b) {
    var x = Math.abs(Math.floor(Number(a)));
    var y = Math.abs(Math.floor(Number(b)));
    if (isNaN(x) || isNaN(y) || x === 0 || y === 0) return 0;
    return (x / gcd(x, y)) * y;
  }

  // 순수 함수: d가 n의 약수인지 (DOM 없음)
  function isFactor(d, n) {
    var dn = Number(d);
    var nn = Number(n);
    var div = Math.floor(dn);
    var num = Math.floor(nn);
    if (isNaN(div) || isNaN(num) || div !== dn || num !== nn) return false;
    if (div < 1 || num < 1) return false;
    return num % div === 0;
  }

  // 순수 함수: m이 a의 배수인지 (DOM 없음)
  function isMultiple(m, a) {
    var mn = Number(m);
    var an = Number(a);
    var mul = Math.floor(mn);
    var base = Math.floor(an);
    if (isNaN(mul) || isNaN(base) || mul !== mn || base !== an) return false;
    if (mul < 1 || base < 1) return false;
    return mul % base === 0;
  }

  // 순수 함수: 곱해서 n이 되는 짝 [[1, n], [2, n/2], ...] (작은 쪽 <= 큰 쪽, DOM 없음)
  function smallPairs(n) {
    var num = Math.floor(Number(n));
    if (isNaN(num) || num < 1) return [];
    var out = [];
    for (var i = 1; i * i <= num; i += 1) {
      if (num % i === 0) {
        out.push([i, num / i]);
      }
    }
    return out;
  }

  // 순수 함수: n개를 k개씩 나눌 때 묶음 수와 나머지 (DOM 없음)
  function divideLayout(n, k) {
    var total = Math.max(0, Math.floor(Number(n) || 0));
    var per = Math.max(1, Math.floor(Number(k) || 1));
    return {
      groups: Math.floor(total / per),
      left: total % per
    };
  }

  function clonePairs(list) {
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      out.push([list[i][0], list[i][1]]);
    }
    return out;
  }

  function pairKey(a, b) {
    var lo = a <= b ? a : b;
    var hi = a <= b ? b : a;
    return String(lo) + 'x' + String(hi);
  }

  // 1) 똑같이 나누기 놀이 (1관)
  function dividePlay(ui, opts) {
    var hasOpts = Boolean(opts && typeof opts === 'object');
    var o = hasOpts ? opts : (ui && typeof ui === 'object' ? ui : {});
    var h = uiHelpers(hasOpts ? ui : null);

    var n = Math.max(4, Math.floor(Number(o.n) || 12));
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var maxK = Math.min(9, Math.floor(n / 2));
    var targetPairs = smallPairs(n);
    var foundMap = {};
    var foundList = [[1, n]];
    foundMap[pairKey(1, n)] = true;

    var locked = false;
    var doneCalled = false;
    var btnByK = {};
    var allKBtns = [];

    var wrap = h.el('div', 'fm-play');
    var beadsEl = h.el('div', 'fm-beads is-loose');
    beadsEl.setAttribute('aria-label', '구슬 ' + n + '개');

    var statusEl = h.el('div', 'fm-status', n + '개를 몇 개씩 나누어 볼까요?');
    statusEl.setAttribute('aria-live', 'polite');

    var kRow = h.el('div', 'fm-k-row');
    kRow.setAttribute('role', 'group');
    kRow.setAttribute('aria-label', '묶음 수 고르기');

    var pairsBox = h.el('div', 'fm-pairs-box');
    var pairsLabel = h.el('div', 'fm-pairs-label', '찾은 짝');
    var pairsEl = h.el('div', 'fm-pairs');
    pairsBox.appendChild(pairsLabel);
    pairsBox.appendChild(pairsEl);

    var doneBtn = h.button('다 찾았어요', 'mx-btn fm-done-btn', null);
    doneBtn.setAttribute('aria-label', '다 찾았어요');

    function renderLooseBeads() {
      beadsEl.innerHTML = '';
      beadsEl.classList.add('is-loose');
      for (var i = 0; i < n; i += 1) {
        var b = h.el('span', 'fm-bead');
        b.setAttribute('aria-hidden', 'true');
        beadsEl.appendChild(b);
      }
    }

    function renderGroupedBeads(k, layout) {
      beadsEl.innerHTML = '';
      beadsEl.classList.remove('is-loose');
      var animCls = reducedMotion() ? '' : ' fm-pop';

      for (var g = 0; g < layout.groups; g += 1) {
        var grp = h.el('div', 'fm-group' + animCls);
        grp.setAttribute('aria-hidden', 'true');
        for (var i = 0; i < k; i += 1) {
          grp.appendChild(h.el('span', 'fm-bead'));
        }
        beadsEl.appendChild(grp);
      }

      if (layout.left > 0) {
        var leftBox = h.el('div', 'fm-left' + animCls);
        leftBox.setAttribute('aria-hidden', 'true');
        for (var r = 0; r < layout.left; r += 1) {
          leftBox.appendChild(h.el('span', 'fm-bead is-left'));
        }
        beadsEl.appendChild(leftBox);
      }
    }

    function renderFoundPairs(newKey) {
      pairsEl.innerHTML = '';
      var anim = !reducedMotion();
      for (var i = 0; i < foundList.length; i += 1) {
        var p = foundList[i];
        var cls = 'fm-pair-chip';
        if (anim && newKey && pairKey(p[0], p[1]) === newKey) {
          cls += ' fm-pop';
        }
        pairsEl.appendChild(h.el('span', cls, String(p[0]) + ' × ' + String(p[1])));
      }
    }

    function addFoundPair(a, b) {
      var lo = a <= b ? a : b;
      var hi = a <= b ? b : a;
      var key = pairKey(lo, hi);
      if (foundMap[key]) return '';
      foundMap[key] = true;
      foundList.push([lo, hi]);
      foundList.sort(function (x, y) { return x[0] - y[0]; });
      return key;
    }

    function allPairsFound() {
      for (var i = 0; i < targetPairs.length; i += 1) {
        if (!foundMap[pairKey(targetPairs[i][0], targetPairs[i][1])]) {
          return false;
        }
      }
      return true;
    }

    function lockAll() {
      locked = true;
      wrap.classList.add('is-locked');
      for (var i = 0; i < allKBtns.length; i += 1) {
        allKBtns[i].disabled = true;
      }
      doneBtn.disabled = true;
    }

    function markYesButton(val) {
      var target = btnByK[val];
      if (!target) return;
      target.classList.remove('is-no');
      target.classList.add('is-yes');
      target.disabled = true;
      target.setAttribute('aria-pressed', 'true');
    }

    function onPickK(k, btn) {
      if (locked || doneCalled || btn.disabled) return;
      playTapSound();

      var layout = divideLayout(n, k);
      renderGroupedBeads(k, layout);

      if (layout.left === 0) {
        markYesButton(k);
        if (layout.groups >= 2 && layout.groups <= maxK) {
          markYesButton(layout.groups);
        }
        var addedKey = addFoundPair(k, layout.groups);
        renderFoundPairs(addedKey);

        statusEl.textContent = k + '개씩 ' + layout.groups + '묶음 — ' + k + ' × ' + layout.groups + ' = ' + n;
        statusEl.classList.remove('is-no');
        statusEl.classList.add('is-yes');
        return;
      }

      btn.classList.remove('is-yes');
      btn.classList.add('is-no');
      btn.disabled = true;
      btn.setAttribute('aria-pressed', 'true');

      statusEl.textContent = layout.left + '개 남아요';
      statusEl.classList.remove('is-yes');
      statusEl.classList.add('is-no');
    }

    function bindKButton(btn, k) {
      btn.addEventListener('click', function () {
        onPickK(k, btn);
      });
    }

    for (var k = 2; k <= maxK; k += 1) {
      var kBtn = h.button(k + '개씩', 'mx-btn fm-k-btn', null);
      kBtn.setAttribute('aria-pressed', 'false');
      kBtn.setAttribute('aria-label', k + '개씩 나누기');
      btnByK[k] = kBtn;
      allKBtns.push(kBtn);
      bindKButton(kBtn, k);
      kRow.appendChild(kBtn);
    }

    doneBtn.addEventListener('click', function () {
      if (locked || doneCalled) return;
      playTapSound();
      if (allPairsFound()) {
        lockAll();
        if (!doneCalled) {
          doneCalled = true;
          if (onDone) onDone(clonePairs(targetPairs));
        }
        return;
      }
      if (onWrong) onWrong('not-all');
    });

    renderLooseBeads();
    renderFoundPairs('');

    wrap.appendChild(beadsEl);
    wrap.appendChild(statusEl);
    wrap.appendChild(kRow);
    wrap.appendChild(pairsBox);
    wrap.appendChild(doneBtn);
    return { el: wrap };
  }

  // 2) 수 줄 (약수 줄·배수 줄)
  function numRows(opts) {
    var o = opts || {};
    var rows = Array.isArray(o.rows) ? o.rows : [];
    var hlMap = {};
    if (Array.isArray(o.highlight)) {
      for (var h = 0; h < o.highlight.length; h += 1) {
        hlMap[String(Number(o.highlight[h]))] = true;
      }
    }
    var hasMark = o.mark !== undefined && o.mark !== null && o.mark !== '';
    var markKey = hasMark ? String(Number(o.mark)) : '';

    var wrap = makeEl('div', 'fm-num-rows');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', '수 줄');

    for (var i = 0; i < rows.length; i += 1) {
      var row = rows[i] || {};
      var rowEl = makeEl('div', 'fm-row');
      if (row.label !== undefined && row.label !== null && row.label !== '') {
        rowEl.appendChild(makeEl('div', 'fm-row-title', String(row.label)));
      }

      var chipsEl = makeEl('div', 'fm-chips');
      var nums = Array.isArray(row.nums) ? row.nums : [];
      for (var j = 0; j < nums.length; j += 1) {
        var valStr = String(nums[j]);
        var numKey = String(Number(nums[j]));
        var cls = 'fm-chip';
        if (hlMap[numKey]) cls += ' is-hl';
        if (hasMark && numKey === markKey) cls += ' is-mark';
        chipsEl.appendChild(makeEl('span', cls, valStr));
      }

      if (row.more) {
        var moreEl = makeEl('span', 'fm-chip is-more', '…');
        moreEl.setAttribute('aria-label', '계속');
        chipsEl.appendChild(moreEl);
      }

      rowEl.appendChild(chipsEl);
      wrap.appendChild(rowEl);
    }

    return wrap;
  }

  // 3) 짝 칩 [1 × 12] [2 × 6] ...
  function pairChips(n, pairs) {
    var list = Array.isArray(pairs) ? pairs : smallPairs(n);
    var wrap = makeEl('div', 'fm-pairs');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', (n ? String(n) + '의 ' : '') + '곱셈 짝');

    for (var i = 0; i < list.length; i += 1) {
      var p = list[i];
      if (!Array.isArray(p) || p.length < 2) continue;
      wrap.appendChild(makeEl('span', 'fm-pair-chip', String(p[0]) + ' × ' + String(p[1])));
    }

    return wrap;
  }

  global.FactorMultDraw = {
    factorsOf: factorsOf,
    multiplesOf: multiplesOf,
    gcd: gcd,
    lcm: lcm,
    isFactor: isFactor,
    isMultiple: isMultiple,
    smallPairs: smallPairs,
    divideLayout: divideLayout,
    dividePlay: dividePlay,
    numRows: numRows,
    pairChips: pairChips
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.FactorMultDraw;
})(typeof window !== 'undefined' ? window : globalThis);
