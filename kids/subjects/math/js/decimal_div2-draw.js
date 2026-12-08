// 초등 6학년 2학기 '2. 소수의 나눗셈' 그리기 부품 DecDiv2Draw: 소수점 옮기기 판·반올림 띠·남는 양 막대 (docs/math_6-2_decdiv_spec.md)
(function (global) {
  'use strict';

  var STEP_MS = 300;
  var SHIFT_MS = 400;
  var FOLD_MS = 600;
  var ROUND_MS = 400;
  var BAR_W = 300;
  var MIN_LEFT = 20;

  function reducedMotion() {
    if (typeof global.matchMedia !== 'function') return false;
    try {
      return Boolean(global.matchMedia('(prefers-reduced-motion: reduce)').matches);
    } catch (e) {
      return false;
    }
  }

  function makeEl(ui, tag, cls, text) {
    if (ui && typeof ui.el === 'function') {
      return ui.el(tag, cls, text);
    }
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function fmtDec(val) {
    if (val && typeof val === 'object') {
      if (global.DecDivCore && typeof global.DecDivCore.fmt === 'function') {
        return global.DecDivCore.fmt(val);
      }
      if (typeof val.n === 'number') {
        return String(val.n / Math.pow(10, val.p || 0));
      }
    }
    return val === undefined || val === null ? '' : String(val);
  }

  function toNum(val) {
    if (typeof val === 'number') return val;
    if (val && typeof val === 'object') return Number(fmtDec(val));
    return Number(val);
  }

  function parseDigits(str) {
    var s = String(str);
    var dotIdx = s.indexOf('.');
    var digits = [];
    var i, ch;
    for (i = 0; i < s.length; i += 1) {
      ch = s.charAt(i);
      if (ch !== '.') digits.push(ch);
    }
    return {
      digits: digits,
      hasDot: dotIdx !== -1,
      dotAfter: dotIdx !== -1 ? dotIdx : digits.length
    };
  }

  function runQueue(actions, delayMs, onDone) {
    var doneFn = typeof onDone === 'function' ? onDone : null;
    var i;
    if (reducedMotion()) {
      for (i = 0; i < actions.length; i += 1) actions[i]();
      if (doneFn) doneFn();
      return;
    }
    var idx = 0;
    function next() {
      if (idx < actions.length) {
        actions[idx]();
        idx += 1;
        global.setTimeout(next, delayMs);
        return;
      }
      if (doneFn) doneFn();
    }
    next();
  }

  function buildShiftGroup(ui, info, k, extraZeros, isNaturalFaint) {
    var total = info.digits.length + extraZeros;
    var cells = [];
    var ghosts = [];
    var hops = [];
    var i, cell, hop;

    for (i = 0; i < total; i += 1) {
      if (i < info.digits.length) {
        cell = makeEl(ui, 'span', 'dd2-cell', info.digits[i]);
      } else {
        cell = makeEl(ui, 'span', 'dd2-cell dd2-ghost', '0');
        cell.hidden = true;
        ghosts.push(cell);
      }
      cells.push(cell);
    }

    var oldPt = null;
    if (info.dotAfter > 0 && info.dotAfter <= cells.length) {
      oldPt = makeEl(
        ui,
        'span',
        (!info.hasDot && isNaturalFaint) ? 'dd2-pt is-faint' : 'dd2-pt',
        '.'
      );
      oldPt.setAttribute('aria-hidden', 'true');
      cells[info.dotAfter - 1].appendChild(oldPt);
    }

    var newPt = null;
    var newAfter = info.dotAfter + k;
    if (k > 0) {
      for (i = info.dotAfter; i < newAfter && i < cells.length; i += 1) {
        hop = makeEl(
          ui,
          'span',
          i === newAfter - 1 ? 'dd2-hop is-last' : 'dd2-hop',
          ''
        );
        hop.setAttribute('aria-hidden', 'true');
        hop.hidden = true;
        cells[i].appendChild(hop);
        hops.push(hop);
      }
      if (newAfter > 0 && newAfter <= cells.length) {
        newPt = makeEl(ui, 'span', 'dd2-pt is-new', '.');
        newPt.setAttribute('aria-hidden', 'true');
        newPt.hidden = true;
        cells[newAfter - 1].appendChild(newPt);
      }
    }

    return {
      cells: cells,
      ghosts: ghosts,
      hops: hops,
      oldPt: oldPt,
      newPt: newPt
    };
  }

  function revealShift(group) {
    var i;
    for (i = 0; i < group.ghosts.length; i += 1) {
      group.ghosts[i].hidden = false;
    }
    if (group.oldPt) {
      group.oldPt.classList.remove('is-faint');
      group.oldPt.classList.add('is-old');
    }
    for (i = 0; i < group.hops.length; i += 1) {
      group.hops[i].hidden = false;
    }
    if (group.newPt) {
      group.newPt.hidden = false;
    }
  }

  function shiftBoard(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var sh = o.shift;
    if (!sh && global.DecDivCore && typeof global.DecDivCore.shift === 'function') {
      sh = global.DecDivCore.shift(o.a, o.b);
    }
    sh = sh || { k: 0, A: o.a, B: toNum(o.b), appended: 0 };

    var wrap = makeEl(ui, 'div', 'dd2-shift-wrap');
    var box = makeEl(ui, 'div', 'dd2-shift-box');
    var row = makeEl(ui, 'div', 'dd2-shift-row');
    var divEl = makeEl(ui, 'div', 'dd2-div');
    var roofEl = makeEl(ui, 'div', 'dd2-roof');

    var aStr = fmtDec(o.a);
    var bStr = fmtDec(o.b);
    var aNewStr = fmtDec(sh.A);
    var bNewStr = fmtDec(sh.B);
    var k = typeof sh.k === 'number' ? sh.k : 0;
    var aInfo = parseDigits(aStr);
    var bInfo = parseDigits(bStr);
    var bExtra = Math.max(0, bInfo.dotAfter + k - bInfo.digits.length);
    var aExtra = Math.max(
      typeof sh.appended === 'number' ? sh.appended : 0,
      Math.max(0, aInfo.dotAfter + k - aInfo.digits.length)
    );

    var bGroup = buildShiftGroup(ui, bInfo, k, bExtra, false);
    var aGroup = buildShiftGroup(ui, aInfo, k, aExtra, true);
    var i;
    for (i = 0; i < bGroup.cells.length; i += 1) divEl.appendChild(bGroup.cells[i]);
    for (i = 0; i < aGroup.cells.length; i += 1) roofEl.appendChild(aGroup.cells[i]);

    row.appendChild(divEl);
    row.appendChild(roofEl);
    box.appendChild(row);
    wrap.appendChild(box);

    var sumText = aStr + ' ÷ ' + bStr + ' → ' + aNewStr + ' ÷ ' + bNewStr;
    var sumEl = makeEl(ui, 'div', 'dd2-sum', sumText);
    sumEl.hidden = true;
    wrap.appendChild(sumEl);

    var boardSlot = makeEl(ui, 'div', 'dd2-board-slot');
    wrap.appendChild(boardSlot);

    var played = false;
    function mountSubBoard(doneFn) {
      box.classList.add('is-folded');
      sumEl.hidden = false;
      if (global.DecDivDraw && typeof global.DecDivDraw.board === 'function') {
        var sub = global.DecDivDraw.board(ui, { a: sh.A, b: toNum(sh.B) });
        if (sub && sub.el) boardSlot.appendChild(sub.el);
        if (sub && typeof sub.play === 'function') {
          sub.play(doneFn);
          return;
        }
      }
      if (doneFn) doneFn();
    }

    function play(onDone) {
      var doneFn = typeof onDone === 'function' ? onDone : null;
      if (played) {
        if (doneFn) doneFn();
        return;
      }
      played = true;

      if (reducedMotion()) {
        mountSubBoard(doneFn);
        return;
      }

      revealShift(bGroup);
      revealShift(aGroup);
      global.setTimeout(function () {
        global.setTimeout(function () {
          mountSubBoard(doneFn);
        }, FOLD_MS);
      }, SHIFT_MS);
    }

    return { el: wrap, play: play };
  }

  function roundStrip(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var text = o.text === undefined || o.text === null ? '' : String(o.text);
    var answerText = o.answerText === undefined || o.answerText === null ? '' : String(o.answerText);
    var wrap = makeEl(ui, 'div', 'dd2-round');
    wrap.hidden = true;

    var charEls = [];
    var lookIdx = -1;
    var played = false;

    function play(onDone) {
      var doneFn = typeof onDone === 'function' ? onDone : null;
      if (played) {
        if (doneFn) doneFn();
        return;
      }
      played = true;

      var actions = [
        function () {
          var charsWrap = makeEl(ui, 'div', 'dd2-rchars');
          var i, ch, cls, span;
          for (i = 0; i < text.length; i += 1) {
            ch = text.charAt(i);
            cls = 'dd2-rchar';
            if (ch === '.') cls += ' is-dot';
            else if (ch === '…') cls += ' is-ellip';
            if (ch >= '0' && ch <= '9') lookIdx = i;
            span = makeEl(ui, 'span', cls, ch);
            charEls.push(span);
            charsWrap.appendChild(span);
          }
          wrap.appendChild(charsWrap);
          wrap.hidden = false;
        },
        function () {
          if (lookIdx >= 0 && charEls[lookIdx]) {
            charEls[lookIdx].classList.add('is-look');
          }
          var tagCls = o.up ? 'dd2-tag is-up' : 'dd2-tag is-down';
          var tagTxt = o.up ? '올림 ↑' : '버림';
          wrap.appendChild(makeEl(ui, 'span', tagCls, tagTxt));
        },
        function () {
          wrap.appendChild(makeEl(ui, 'span', 'dd2-rarrow', '→'));
          wrap.appendChild(makeEl(ui, 'span', 'dd2-result', answerText));
        }
      ];

      runQueue(actions, ROUND_MS, doneFn);
    }

    return { el: wrap, play: play };
  }

  function restLayout(a, b, q, r, width) {
    var aNum = toNum(a);
    var bNum = toNum(b);
    var rNum = toNum(r);
    var count = Math.max(0, Math.floor(Number(q) || 0));
    var total = Math.round(Number(width) || BAR_W);
    var out = [];
    var i;

    if (count === 0 || !(aNum > 0)) {
      return [total];
    }

    var rawPiece = total * bNum / aNum;
    var rawLeft = total * rNum / aNum;
    if (rawLeft < MIN_LEFT && total >= MIN_LEFT) {
      rawPiece = rawPiece - (MIN_LEFT - rawLeft) / count;
    }

    var pieceW = Math.round(rawPiece);
    if (pieceW < 0) pieceW = 0;
    var leftW = total - pieceW * count;

    if (leftW < MIN_LEFT && total >= MIN_LEFT) {
      pieceW = Math.max(0, Math.floor((total - MIN_LEFT) / count));
      leftW = total - pieceW * count;
    }

    for (i = 0; i < count; i += 1) {
      out.push(pieceW);
    }
    out.push(leftW);
    return out;
  }

  function restBar(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var aStr = fmtDec(o.a);
    var bStr = fmtDec(o.b);
    var rStr = fmtDec(o.r);
    var count = Math.max(0, Math.floor(Number(o.q) || 0));
    var unit = o.unit ? String(o.unit) : '';

    var wrap = makeEl(ui, 'div', 'dd2-rest');
    var ends = makeEl(ui, 'div', 'dd2-rest-ends');
    ends.appendChild(makeEl(ui, 'span', 'dd2-rest-end', '0'));
    ends.appendChild(makeEl(ui, 'span', 'dd2-rest-end', aStr));
    wrap.appendChild(ends);

    var bar = makeEl(ui, 'div', 'dd2-rest-bar');
    wrap.appendChild(bar);

    var labels = makeEl(ui, 'div', 'dd2-rest-labels');
    labels.hidden = true;
    wrap.appendChild(labels);

    var noteText = unit ? (rStr + ' ' + unit + ' 남음') : (rStr + ' 남음');
    var noteWrap = makeEl(ui, 'div', 'dd2-left-wrap');
    var note = makeEl(ui, 'div', 'dd2-left-note', noteText);
    noteWrap.appendChild(note);
    noteWrap.hidden = true;
    wrap.appendChild(noteWrap);

    var played = false;
    function play(onDone) {
      var doneFn = typeof onDone === 'function' ? onDone : null;
      if (played) {
        if (doneFn) doneFn();
        return;
      }
      played = true;

      var barW = (bar && bar.clientWidth > 0) ? bar.clientWidth : BAR_W;
      var widths = restLayout(o.a, o.b, count, o.r, barW);
      var actions = [];
      var i;

      labels.hidden = false;
      for (i = 0; i < count; i += 1) {
        actions.push((function (w) {
          return function () {
            var piece = makeEl(ui, 'div', 'dd2-piece', '');
            piece.style.width = w + 'px';
            bar.appendChild(piece);
            var lbl = makeEl(ui, 'span', 'dd2-plabel', bStr);
            lbl.style.width = w + 'px';
            labels.appendChild(lbl);
          };
        })(widths[i]));
      }

      actions.push(function () {
        var leftW = widths[count];
        var leftPiece = makeEl(ui, 'div', 'dd2-piece is-left', '');
        leftPiece.style.width = leftW + 'px';
        bar.appendChild(leftPiece);
        var leftLbl = makeEl(ui, 'span', 'dd2-plabel is-left', '');
        leftLbl.style.width = leftW + 'px';
        labels.appendChild(leftLbl);
        noteWrap.hidden = false;
      });

      runQueue(actions, STEP_MS, doneFn);
    }

    return { el: wrap, play: play };
  }

  global.DecDiv2Draw = {
    shiftBoard: shiftBoard,
    roundStrip: roundStrip,
    restBar: restBar,
    restLayout: restLayout
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.DecDiv2Draw;
})(typeof window !== 'undefined' ? window : globalThis);
