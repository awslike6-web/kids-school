// 초등 6학년 1학기 '3. 소수의 나눗셈' 그리기 부품 DecDivDraw: 소수 나눗셈 세로셈 판·도움 식 칩 (docs/math_6-1_decdiv_spec.md)
(function (global) {
  'use strict';

  var STEP_MS = 300;
  var ARROW_MS = 600;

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

  function safeLongDiv(a, b) {
    var core = global.DecDivCore;
    if (!core || typeof core.longDiv !== 'function') return null;
    try {
      var res = core.longDiv(a, b);
      if (!res || !res.digits || !res.digits.length) return null;
      return res;
    } catch (e) {
      return null;
    }
  }

  function makeRow(ui, cols, gutterText, rowCls, bodyCls) {
    var row = makeEl(ui, 'div', rowCls ? 'dd-row ' + rowCls : 'dd-row');
    var gutter = makeEl(ui, 'span', 'dd-gutter', gutterText);
    var body = makeEl(ui, 'div', bodyCls ? 'dd-body ' + bodyCls : 'dd-body');
    var cells = [];
    var i, cell;
    for (i = 0; i < cols; i += 1) {
      cell = makeEl(ui, 'span', 'dd-cell', '');
      cells.push(cell);
      body.appendChild(cell);
    }
    row.appendChild(gutter);
    row.appendChild(body);
    return { el: row, gutter: gutter, body: body, cells: cells };
  }

  // 칸 안의 소수점·화살표(자식 span)는 두고 숫자 글만 바꾼다
  function setDigit(cell, ch) {
    var j;
    for (j = cell.childNodes.length - 1; j >= 0; j -= 1) {
      if (cell.childNodes[j].nodeType === 3) cell.removeChild(cell.childNodes[j]);
    }
    cell.insertBefore(document.createTextNode(String(ch)), cell.firstChild);
  }

  function writeRight(cells, numStr, endCol) {
    var str = String(numStr);
    var start = endCol - str.length + 1;
    var touched = [];
    var i, idx;
    for (i = 0; i < str.length; i += 1) {
      idx = start + i;
      if (idx >= 0 && idx < cells.length) {
        cells[idx].textContent = str.charAt(i);
        cells[idx].classList.remove('dd-hide');
        touched.push(cells[idx]);
      }
    }
    return touched;
  }

  function board(ui, opts) {
    var o = (opts && typeof opts === 'object') ? opts : {};
    var plan = safeLongDiv(o.a, o.b);
    var wrap = makeEl(ui, 'div', 'dd-board');

    if (!plan) {
      return {
        el: wrap,
        play: function (onDone) {
          if (typeof onDone === 'function') onDone();
        }
      };
    }

    var digits = plan.digits;
    var cols = digits.length;
    var origLen = typeof plan.origLen === 'number' ? plan.origLen : cols;
    var pointAfter = plan.pointAfter;
    var qPointAfter = typeof plan.qPointAfter === 'number' ? plan.qPointAfter : pointAfter;
    var hasPoint = Boolean(plan.hasPoint);
    var quotient = plan.quotient || [];
    var steps = plan.steps || [];

    var grid = makeEl(ui, 'div', 'dd-grid');
    wrap.appendChild(grid);

    var qRow = makeRow(ui, cols, '', 'dd-qrow', '');
    var i;
    for (i = 0; i < cols; i += 1) {
      qRow.cells[i].classList.add('dd-hide');
    }

    var qPt = null;
    if (qPointAfter > 0 && qPointAfter < cols && qRow.cells[qPointAfter - 1]) {
      qPt = makeEl(ui, 'span', 'dd-pt', '.');
      qPt.setAttribute('aria-hidden', 'true');
      qPt.hidden = true;
      qRow.cells[qPointAfter - 1].appendChild(qPt);
    }
    grid.appendChild(qRow.el);

    var aRow = makeRow(ui, cols, String(o.b), 'dd-arow', 'dd-roof');
    for (i = 0; i < cols; i += 1) {
      aRow.cells[i].textContent = String(digits[i]);
      if (i >= origLen) {
        aRow.cells[i].classList.add('dd-ghost', 'dd-hide');
      }
    }

    var aPt = null;
    var arrowEl = null;
    if (pointAfter > 0 && pointAfter <= cols && aRow.cells[pointAfter - 1]) {
      aPt = makeEl(ui, 'span', hasPoint ? 'dd-pt' : 'dd-pt dd-ghost', '.');
      aPt.setAttribute('aria-hidden', 'true');
      if (!hasPoint) aPt.hidden = true;
      aRow.cells[pointAfter - 1].appendChild(aPt);

      if (qPt) {
        arrowEl = makeEl(ui, 'span', 'dd-arrow', '↑');
        arrowEl.setAttribute('aria-hidden', 'true');
        arrowEl.hidden = true;
        aRow.cells[pointAfter - 1].appendChild(arrowEl);
      }
    }
    grid.appendChild(aRow.el);

    var stepViews = [];
    var s, prodRow, barRow, barBody, showRow, k;
    for (s = 0; s < steps.length; s += 1) {
      prodRow = makeRow(ui, cols, '', 'dd-prow dd-hide', '');
      barRow = makeEl(ui, 'div', 'dd-row dd-brow dd-hide');
      barRow.appendChild(makeEl(ui, 'span', 'dd-gutter', ''));
      barBody = makeEl(ui, 'div', 'dd-body');
      barBody.appendChild(makeEl(ui, 'div', 'dd-bar'));
      barRow.appendChild(barBody);

      showRow = makeRow(ui, cols, '', 'dd-srow dd-wait', '');
      for (k = 0; k < cols; k += 1) {
        showRow.cells[k].classList.add('dd-hide');
      }

      grid.appendChild(prodRow.el);
      grid.appendChild(barRow);
      grid.appendChild(showRow.el);
      stepViews.push({ prodRow: prodRow, barRow: barRow, showRow: showRow });
    }

    var activeNow = [];
    function clearNow() {
      var j;
      for (j = 0; j < activeNow.length; j += 1) {
        activeNow[j].classList.remove('dd-now');
      }
      activeNow = [];
    }

    function markNow(nodes) {
      var j;
      clearNow();
      for (j = 0; j < nodes.length; j += 1) {
        if (nodes[j]) {
          nodes[j].classList.add('dd-now');
          activeNow.push(nodes[j]);
        }
      }
    }

    var qByCol = {};
    var qShown = {};
    for (i = 0; i < quotient.length; i += 1) {
      qByCol[quotient[i].col] = quotient[i];
    }

    var actions = [];
    function pushQuotient(qItem) {
      qShown[qItem.col] = true;
      actions.push(function () {
        var cell = qRow.cells[qItem.col];
        if (!cell) return;
        setDigit(cell, qItem.digit);
        cell.classList.remove('dd-hide');
        if (qItem.zero) cell.classList.add('dd-zero');
        markNow([cell]);
      });
    }

    var firstCol = steps.length ? steps[0].col : cols;
    for (i = 0; i < quotient.length; i += 1) {
      if (quotient[i].col < firstCol && quotient[i].zero) {
        pushQuotient(quotient[i]);
      }
    }

    var step, view, bring, showStr, endCol, showStart, bIdx, bCol;
    for (s = 0; s < steps.length; s += 1) {
      step = steps[s];
      view = stepViews[s];

      if (qByCol[step.col] && !qShown[step.col]) {
        pushQuotient(qByCol[step.col]);
      }

      actions.push((function (v, st) {
        return function () {
          v.prodRow.el.classList.remove('dd-hide');
          v.barRow.classList.remove('dd-hide');
          v.showRow.el.classList.remove('dd-wait');
          markNow(writeRight(v.prodRow.cells, st.product, st.col));
        };
      })(view, step));

      bring = step.bring || [];
      showStr = String(step.show);
      endCol = step.col + bring.length;
      showStart = endCol - showStr.length + 1;

      if (showStart <= step.col) {
        actions.push((function (v, str, sStart, sCol) {
          return function () {
            var touched = [];
            var c;
            for (c = sStart; c <= sCol; c += 1) {
              if (c >= 0 && c < v.showRow.cells.length) {
                v.showRow.cells[c].textContent = str.charAt(c - sStart);
                v.showRow.cells[c].classList.remove('dd-hide');
                touched.push(v.showRow.cells[c]);
              }
            }
            markNow(touched);
          };
        })(view, showStr, showStart, step.col));
      }

      for (bIdx = 0; bIdx < bring.length; bIdx += 1) {
        bCol = bring[bIdx];
        if (bCol >= origLen) {
          actions.push((function (colIdx) {
            return function () {
              if (!hasPoint && aPt && aPt.hidden) aPt.hidden = false;
              var cell = aRow.cells[colIdx];
              if (!cell) return;
              cell.classList.remove('dd-hide');
              markNow([cell]);
            };
          })(bCol));
        }
        if (bCol >= showStart && bCol <= endCol) {
          actions.push((function (v, colIdx, ch) {
            return function () {
              var cell = v.showRow.cells[colIdx];
              if (!cell) return;
              cell.textContent = ch;
              cell.classList.remove('dd-hide');
              markNow([cell]);
            };
          })(view, bCol, showStr.charAt(bCol - showStart)));
        }
        if (qByCol[bCol] && qByCol[bCol].zero && !qShown[bCol]) {
          pushQuotient(qByCol[bCol]);
        }
      }
    }

    for (i = 0; i < quotient.length; i += 1) {
      if (!qShown[quotient[i].col]) pushQuotient(quotient[i]);
    }

    function showFinalPoint() {
      clearNow();
      if (qPt) {
        if (qRow.cells[qPointAfter - 1]) {
          qRow.cells[qPointAfter - 1].classList.remove('dd-hide');
        }
        qPt.hidden = false;
      }
      if (arrowEl) arrowEl.hidden = false;
    }

    var played = false;
    function play(onDone) {
      var doneFn = typeof onDone === 'function' ? onDone : null;
      if (played) {
        if (doneFn) doneFn();
        return;
      }
      played = true;

      if (reducedMotion()) {
        for (i = 0; i < actions.length; i += 1) actions[i]();
        showFinalPoint();
        if (doneFn) doneFn();
        return;
      }

      var idx = 0;
      function next() {
        if (idx < actions.length) {
          actions[idx]();
          idx += 1;
          global.setTimeout(next, STEP_MS);
          return;
        }
        showFinalPoint();
        if (qPt && arrowEl) {
          global.setTimeout(function () {
            if (doneFn) doneFn();
          }, ARROW_MS);
        } else if (doneFn) {
          doneFn();
        }
      }
      next();
    }

    return { el: wrap, play: play };
  }

  function helper(ui, text) {
    var content = '💡 ' + (text === undefined || text === null ? '' : String(text));
    return { el: makeEl(ui, 'div', 'dd-helper', content) };
  }

  global.DecDivDraw = { board: board, helper: helper };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.DecDivDraw;
})(typeof window !== 'undefined' ? window : globalThis);
