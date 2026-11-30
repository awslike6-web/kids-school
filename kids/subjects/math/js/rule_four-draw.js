// 초등 4학년 1학기 '6. 규칙 찾기' 그리기 부품 RuleFourDraw: 수 배열표·빈칸 채우기 놀이·도형의 배열·계산식 줄 (docs/math_4-1_rule_spec.md)
(function (global) {
  'use strict';

  var FIG_NAMES = ['첫째', '둘째', '셋째', '넷째', '다섯째'];
  var MAX_FIG_WIDTH = 72;
  var MIN_CELL_PX = 8;
  var MAX_CELL_PX = 16;

  function clamp(n, lo, hi) {
    var v = Math.floor(Number(n));
    if (isNaN(v)) v = lo;
    if (v < lo) return lo;
    if (v > hi) return hi;
    return v;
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

  function pairKey(r, c) {
    return String(r) + ',' + String(c);
  }

  function buildCoordMap(list) {
    var map = {};
    if (!Array.isArray(list)) return map;
    for (var i = 0; i < list.length; i += 1) {
      var p = list[i];
      if (Array.isArray(p) && p.length >= 2) {
        map[pairKey(Math.floor(Number(p[0])), Math.floor(Number(p[1])))] = true;
      }
    }
    return map;
  }

  function resolveDims(o) {
    var cells = Array.isArray(o.cells) ? o.cells : [];
    var rows = o.rows !== undefined ? clamp(o.rows, 1, 8) : Math.max(1, cells.length);
    var firstCols = Array.isArray(cells[0]) ? cells[0].length : 1;
    var cols = o.cols !== undefined ? clamp(o.cols, 1, 6) : Math.max(1, firstCols);
    return { rows: rows, cols: cols, cells: cells };
  }

  function cellAt(cells, r, c) {
    if (!Array.isArray(cells) || !Array.isArray(cells[r])) return '';
    var v = cells[r][c];
    return v !== undefined && v !== null ? v : '';
  }

  // 순수 함수: 도형 종류(family)와 순서(n)에 따른 칸 좌표 [[x, y], ...] (DOM 없음)
  function figCells(family, n) {
    var k = Math.floor(Number(n));
    if (isNaN(k) || k < 1) return [];
    var pts = [];
    var i, j, cx;

    if (family === 'ell') {
      pts.push([0, 0]);
      for (i = 1; i < k; i += 1) pts.push([i, 0]);
      for (j = 1; j < k; j += 1) pts.push([0, j]);
      return pts;
    }

    if (family === 'tee') {
      cx = k - 1;
      pts.push([cx, 0]);
      for (i = 1; i < k; i += 1) pts.push([cx - i, 0]);
      for (i = 1; i < k; i += 1) pts.push([cx + i, 0]);
      for (j = 1; j < k; j += 1) pts.push([cx, j]);
      return pts;
    }

    if (family === 'plus') {
      cx = k - 1;
      pts.push([cx, cx]);
      for (i = 1; i < k; i += 1) {
        pts.push([cx - i, cx]);
        pts.push([cx + i, cx]);
        pts.push([cx, cx - i]);
        pts.push([cx, cx + i]);
      }
      return pts;
    }

    if (family === 'square') {
      for (j = 0; j < k; j += 1) {
        for (i = 0; i < k; i += 1) pts.push([i, j]);
      }
      return pts;
    }

    if (family === 'stair') {
      for (j = 0; j < k; j += 1) {
        for (i = 0; i <= j; i += 1) pts.push([i, j]);
      }
      return pts;
    }

    return [];
  }

  // 순수 함수: 도형 칸 개수 (DOM 없음)
  function figCount(family, n) {
    var k = Math.floor(Number(n));
    if (isNaN(k) || k < 1) return 0;
    if (family === 'ell') return 2 * k - 1;
    if (family === 'tee') return 3 * k - 2;
    if (family === 'plus') return 4 * k - 3;
    if (family === 'square') return k * k;
    if (family === 'stair') return (k * (k + 1)) / 2;
    return 0;
  }

  // 1) 수 배열표 (머리 칸 없음, 화살표 없음)
  function numGrid(opts) {
    var o = opts || {};
    var dim = resolveDims(o);
    var starKey = Array.isArray(o.star) && o.star.length >= 2
      ? pairKey(Math.floor(Number(o.star[0])), Math.floor(Number(o.star[1])))
      : '';
    var blankMap = buildCoordMap(o.blanks);
    var markMap = buildCoordMap(o.marks);

    var tbl = makeEl('table', 'r4-grid');
    tbl.setAttribute('aria-label', '수 배열표');
    var tbody = makeEl('tbody');

    for (var r = 0; r < dim.rows; r += 1) {
      var tr = makeEl('tr');
      for (var c = 0; c < dim.cols; c += 1) {
        var key = pairKey(r, c);
        var isStar = key === starKey;
        var isBlank = Boolean(blankMap[key]);
        var isMark = Boolean(markMap[key]);
        var cls = 'r4-cell';
        if (isMark) cls += ' is-mark';
        if (isStar) cls += ' r4-star';
        else if (isBlank) cls += ' r4-blank';

        var text = isStar ? '★' : (isBlank ? '□' : String(cellAt(dim.cells, r, c)));
        tr.appendChild(makeEl('td', cls, text));
      }
      tbody.appendChild(tr);
    }

    tbl.appendChild(tbody);
    return tbl;
  }

  // 2) 수 배열표 빈칸 채우기 놀이 (1관)
  function gridPlay(ui, opts) {
    var o = opts || {};
    var h = uiHelpers(ui);
    var dim = resolveDims(o);
    var markMap = buildCoordMap(o.marks);
    var chips = Array.isArray(o.chips) ? o.chips : [];
    var onDone = typeof o.onDone === 'function' ? o.onDone : null;
    var onWrong = typeof o.onWrong === 'function' ? o.onWrong : null;

    var blankList = [];
    var blankIdxByKey = {};
    if (Array.isArray(o.blanks)) {
      for (var b = 0; b < o.blanks.length; b += 1) {
        var pos = o.blanks[b];
        if (!Array.isArray(pos) || pos.length < 2) continue;
        var br = Math.floor(Number(pos[0]));
        var bc = Math.floor(Number(pos[1]));
        var bKey = pairKey(br, bc);
        if (blankIdxByKey[bKey] !== undefined) continue;
        blankIdxByKey[bKey] = blankList.length;
        blankList.push({
          r: br,
          c: bc,
          ans: String(cellAt(dim.cells, br, bc)),
          filled: false,
          btn: null
        });
      }
    }

    var current = blankList.length > 0 ? 0 : -1;
    var locked = false;
    var doneCalled = false;
    var chipBtns = [];
    var chipUsed = [];

    var wrap = h.el('div', 'r4-play');
    var tbl = h.el('table', 'r4-grid is-play');
    tbl.setAttribute('aria-label', '수 배열표 빈칸 채우기');
    var tbody = h.el('tbody');

    function syncCurrent() {
      for (var i = 0; i < blankList.length; i += 1) {
        var slot = blankList[i];
        if (!slot.btn) continue;
        var isCur = !locked && i === current && !slot.filled;
        slot.btn.classList.toggle('is-current', isCur);
        slot.btn.setAttribute('aria-pressed', isCur ? 'true' : 'false');
      }
    }

    function lockAll() {
      locked = true;
      wrap.classList.add('is-locked');
      for (var i = 0; i < blankList.length; i += 1) {
        if (blankList[i].btn) blankList[i].btn.disabled = true;
      }
      for (var j = 0; j < chipBtns.length; j += 1) {
        chipBtns[j].disabled = true;
      }
      syncCurrent();
    }

    function bindSlot(btn, idx) {
      btn.addEventListener('click', function () {
        if (locked || blankList[idx].filled) return;
        current = idx;
        syncCurrent();
      });
    }

    function pickChip(chipIdx, valStr) {
      if (locked || chipUsed[chipIdx]) return;
      if (current < 0 || !blankList[current] || blankList[current].filled) return;

      var target = blankList[current];
      if (valStr === target.ans) {
        target.filled = true;
        chipUsed[chipIdx] = true;
        if (target.btn) {
          target.btn.textContent = target.ans;
          target.btn.classList.remove('is-current');
          target.btn.classList.add('is-filled');
          target.btn.disabled = true;
          target.btn.setAttribute('aria-pressed', 'false');
        }
        chipBtns[chipIdx].disabled = true;
        chipBtns[chipIdx].classList.add('is-used');

        var next = -1;
        for (var k = 0; k < blankList.length; k += 1) {
          if (!blankList[k].filled) {
            next = k;
            break;
          }
        }
        current = next;

        if (next === -1) {
          lockAll();
          if (!doneCalled) {
            doneCalled = true;
            if (onDone) onDone();
          }
        } else {
          syncCurrent();
        }
        return;
      }

      for (var m = 0; m < blankList.length; m += 1) {
        if (m !== current && !blankList[m].filled && blankList[m].ans === valStr) {
          if (onWrong) onWrong('other-blank');
          return;
        }
      }
      if (onWrong) onWrong('grid-wrong');
    }

    function bindChip(btn, idx, valStr) {
      btn.addEventListener('click', function () {
        pickChip(idx, valStr);
      });
    }

    for (var r = 0; r < dim.rows; r += 1) {
      var tr = h.el('tr');
      for (var c = 0; c < dim.cols; c += 1) {
        var key = pairKey(r, c);
        var cls = markMap[key] ? 'r4-cell is-mark' : 'r4-cell';
        var bIdx = blankIdxByKey[key];
        if (bIdx !== undefined) {
          var tdSlot = h.el('td', cls + ' is-slot-cell');
          var sBtn = h.button('□', 'r4-slot', null);
          sBtn.setAttribute('aria-label', (r + 1) + '줄 ' + (c + 1) + '칸 빈칸');
          blankList[bIdx].btn = sBtn;
          bindSlot(sBtn, bIdx);
          tdSlot.appendChild(sBtn);
          tr.appendChild(tdSlot);
        } else {
          tr.appendChild(h.el('td', cls, String(cellAt(dim.cells, r, c))));
        }
      }
      tbody.appendChild(tr);
    }
    tbl.appendChild(tbody);

    var chipRow = h.el('div', 'r4-chips');
    for (var p = 0; p < chips.length; p += 1) {
      var cStr = String(chips[p]);
      var cBtn = h.button(cStr, 'mx-btn r4-chip', null);
      cBtn.setAttribute('aria-label', cStr + ' 넣기');
      chipUsed.push(false);
      chipBtns.push(cBtn);
      bindChip(cBtn, p, cStr);
      chipRow.appendChild(cBtn);
    }

    syncCurrent();
    wrap.appendChild(tbl);
    wrap.appendChild(chipRow);
    return { el: wrap };
  }

  // 3) 도형의 배열 (모양 show개 + '?' 한 줄)
  function figSeries(opts) {
    var o = opts || {};
    var family = o.family ? String(o.family) : 'ell';
    var show = clamp(o.show === undefined ? 3 : o.show, 1, 5);
    var coordsList = [];
    var dimsList = [];
    var maxCols = 1;

    for (var n = 1; n <= show; n += 1) {
      var pts = figCells(family, n);
      var mx = 0;
      var my = 0;
      for (var i = 0; i < pts.length; i += 1) {
        if (pts[i][0] > mx) mx = pts[i][0];
        if (pts[i][1] > my) my = pts[i][1];
      }
      var cols = pts.length > 0 ? mx + 1 : 1;
      var rows = pts.length > 0 ? my + 1 : 1;
      if (cols > maxCols) maxCols = cols;
      coordsList.push(pts);
      dimsList.push({ cols: cols, rows: rows });
    }

    var fitCell = clamp(Math.floor((MAX_FIG_WIDTH - (maxCols - 1)) / maxCols), MIN_CELL_PX, MAX_CELL_PX);
    var cellPx = o.cell !== undefined
      ? Math.min(clamp(o.cell, MIN_CELL_PX, MAX_CELL_PX), fitCell)
      : fitCell;

    var wrap = makeEl('div', 'r4-figs r4-sz-' + String(cellPx));
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', '도형의 배열');

    for (var idx = 0; idx < show; idx += 1) {
      var unit = makeEl('div', 'r4-fig-unit');
      var box = makeEl('div', 'r4-fig-box');
      var grid = makeEl('div', 'r4-fig-grid');
      var occ = {};
      var curPts = coordsList[idx];
      for (var p = 0; p < curPts.length; p += 1) {
        occ[pairKey(curPts[p][0], curPts[p][1])] = true;
      }

      var dim = dimsList[idx];
      for (var y = 0; y < dim.rows; y += 1) {
        var rowEl = makeEl('div', 'r4-fig-row');
        for (var x = 0; x < dim.cols; x += 1) {
          rowEl.appendChild(makeEl('span', occ[pairKey(x, y)] ? 'r4-sq' : 'r4-sq-empty'));
        }
        grid.appendChild(rowEl);
      }

      box.appendChild(grid);
      unit.appendChild(box);
      unit.appendChild(makeEl('span', 'r4-fig-name', FIG_NAMES[idx] || ((idx + 1) + '째')));
      wrap.appendChild(unit);
    }

    var qUnit = makeEl('div', 'r4-fig-unit is-q');
    qUnit.appendChild(makeEl('div', 'r4-fig-q', '?'));
    qUnit.appendChild(makeEl('span', 'r4-fig-name', FIG_NAMES[show] || ((show + 1) + '째')));
    wrap.appendChild(qUnit);

    return wrap;
  }

  // 4) 계산식의 배열
  function eqList(opts) {
    var o = opts || {};
    var lines = Array.isArray(o.lines) ? o.lines : [];
    var wrap = makeEl('div', 'r4-eqs');
    wrap.setAttribute('role', 'group');
    wrap.setAttribute('aria-label', '계산식의 배열');

    for (var i = 0; i < lines.length; i += 1) {
      wrap.appendChild(makeEl('div', 'r4-eq', String(lines[i])));
    }
    if (o.last !== undefined && o.last !== null && o.last !== '') {
      wrap.appendChild(makeEl('div', 'r4-eq is-last', String(o.last)));
    }
    return wrap;
  }

  global.RuleFourDraw = {
    figCells: figCells,
    figCount: figCount,
    numGrid: numGrid,
    gridPlay: gridPlay,
    figSeries: figSeries,
    eqList: eqList
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.RuleFourDraw;
})(typeof window !== 'undefined' ? window : globalThis);
