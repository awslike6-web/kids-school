// 초등 6학년 2학기 '4. 비례식과 비례배분' 그리기 (PropDraw, docs/math_6-2_prop_spec.md §3-1)
// 비례식 한 줄(항 칸 + 위·아래 호와 꼬리표) · 풀이 줄(비 → 비) · 비례배분 띠. 색은 CSS 클래스(math_proportion.css)
(function (global) {
  'use strict';

  // ---------- 비례식 한 줄 (SVG, 폭 260 고정 칸) ----------
  var LINE_W = 260, LINE_H = 124, CELL = 46, COLON = 18, SEP = 30, ROW_Y = 62;

  // 항 칸 가운데 x: [t1, t2, t3, t4], 쌍점·가운데 기호 x
  function lineLayout() {
    var total = 4 * CELL + 2 * COLON + SEP, x0 = (LINE_W - total) / 2;
    var c1 = x0 + CELL / 2, k1 = x0 + CELL + COLON / 2, c2 = x0 + CELL + COLON + CELL / 2;
    var sep = x0 + 2 * CELL + COLON + SEP / 2, c3 = x0 + 2 * CELL + COLON + SEP + CELL / 2;
    var k2 = c3 + CELL / 2 + COLON / 2, c4 = c3 + CELL + COLON;
    return { terms: [c1, c2, c3, c4], colons: [k1, k2], sep: sep, total: total };
  }

  function arc(ui, svg, x1, x2, up, height, cls, arrow) {
    var y = up ? ROW_Y - 20 : ROW_Y + 16, cy = up ? y - height : y + height;
    var d = 'M ' + x1 + ' ' + y + ' Q ' + (x1 + x2) / 2 + ' ' + cy + ' ' + x2 + ' ' + y;
    svg.appendChild(ui.svg('path', { d: d, class: 'pp-arc ' + cls }));
    if (arrow) {
      var s = up ? -1 : 1;
      svg.appendChild(ui.svg('path', { d: 'M ' + (x2 - 6) + ' ' + (y + s * 7) + ' L ' + x2 + ' ' + y + ' L ' + (x2 + 4) + ' ' + (y + s * 8), class: 'pp-arc ' + cls }));
    }
    return (y + cy) / 2;
  }

  function label(ui, svg, x, y, text, cls) {
    if (!text) return;
    var w = Math.max(28, String(text).length * 7.4 + 10);
    svg.appendChild(ui.svg('rect', { x: x - w / 2, y: y - 10, width: w, height: 20, rx: 6, class: 'pp-tag-bg ' + cls }));
    ui.text(svg, x, y, String(text), 'pp-tag ' + cls);
  }

  function drawLine(ui, svg, o) {
    var L = lineLayout(), terms = o.terms || [], i, x, mid;
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    for (i = 0; i < 4; i++) {
      x = L.terms[i];
      if (terms[i] === '□') {
        svg.appendChild(ui.svg('rect', { x: x - 17, y: ROW_Y - 15, width: 34, height: 30, rx: 5, class: 'pp-box' }));
      } else {
        ui.text(svg, x, ROW_Y, String(terms[i]), o.solvedAt === i ? 'pp-term pp-term-new' : 'pp-term');
      }
    }
    ui.text(svg, L.colons[0], ROW_Y, ':', 'pp-term');
    ui.text(svg, L.colons[1], ROW_Y, ':', 'pp-term');
    ui.text(svg, L.sep, ROW_Y, o.sep === '→' ? '→' : '=', 'pp-term pp-sep');
    var labels = o.labels || {};
    if (o.arcs === 'scale') {
      mid = arc(ui, svg, L.terms[0], L.terms[2], true, 26, 'pp-arc-top', true);
      label(ui, svg, (L.terms[0] + L.terms[2]) / 2, mid - 4, labels.top, 'pp-tag-top');
      mid = arc(ui, svg, L.terms[1], L.terms[3], false, 26, 'pp-arc-bottom', true);
      label(ui, svg, (L.terms[1] + L.terms[3]) / 2, mid + 4, labels.bottom, 'pp-tag-bottom');
    } else if (o.arcs === 'cross') {
      mid = arc(ui, svg, L.terms[0], L.terms[3], true, 30, 'pp-arc-top', false);
      label(ui, svg, (L.terms[0] + L.terms[3]) / 2, mid - 4, labels.top, 'pp-tag-top');
      mid = arc(ui, svg, L.terms[1], L.terms[2], false, 22, 'pp-arc-bottom', false);
      label(ui, svg, (L.terms[1] + L.terms[2]) / 2, mid + 6, labels.bottom, 'pp-tag-bottom');
    }
  }

  // opts: { terms, sep, arcs: 'none'|'scale'|'cross', labels: { top, bottom } } → { el, set(opts) }
  function propLine(ui, opts) {
    var b = ui.board('0 0 ' + LINE_W + ' ' + LINE_H, 'pp-line'), cur = opts || {};
    b.svg.setAttribute('role', 'img');
    function render(o) {
      cur = o;
      drawLine(ui, b.svg, o);
      b.svg.setAttribute('aria-label', (o.terms || []).join(' ').replace(/□/g, '네모'));
    }
    render(cur);
    return {
      el: b.wrap,
      set: function (o) {
        var next = {}, k;
        for (k in cur) next[k] = cur[k];
        for (k in o) next[k] = o[k];
        if (o.terms && cur.terms) next.solvedAt = cur.terms.indexOf('□');
        render(next);
      }
    };
  }

  // ---------- 풀이 줄 ----------
  // { steps: ['0.6 : 1.5', '6 : 15', '2 : 5'], ops: ['× 10', '÷ 3'] } → { el }. (화살표 + 다음 비)를 한 묶음으로 줄바꿈
  function chain(ui, opts) {
    var wrap = ui.el('div', 'pp-chain'), steps = opts.steps || [], ops = opts.ops || [], i, group, arrow;
    wrap.setAttribute('aria-label', '풀이');
    wrap.appendChild(ui.fill(ui.el('span', 'pp-chain-step'), steps[0] || ''));
    for (i = 1; i < steps.length; i++) {
      group = ui.el('span', 'pp-chain-group');
      arrow = ui.el('span', 'pp-chain-arrow');
      arrow.appendChild(ui.el('span', 'pp-chain-op', ops[i - 1] || ''));
      arrow.appendChild(ui.el('span', 'pp-chain-mark', '→'));
      group.appendChild(arrow);
      group.appendChild(ui.fill(ui.el('span', 'pp-chain-step' + (i === steps.length - 1 ? ' pp-chain-last' : '')), steps[i]));
      wrap.appendChild(group);
    }
    return { el: wrap };
  }

  // ---------- 비례배분 띠 ----------
  // 칸 폭(합 = width). 칸 수 a + b, 남는 화소는 앞 칸부터 하나씩
  function barLayout(a, b, width) {
    var n = a + b, w = Math.floor(width / n), extra = width - w * n, out = [], i;
    for (i = 0; i < n; i++) out.push(w + (i < extra ? 1 : 0));
    return out;
  }

  // { total, a, b, names: [앞, 뒤], unit, reveal } → { el, reveal() }
  function shareBar(ui, opts) {
    var a = opts.a, b = opts.b, n = a + b, m = opts.total / n, unit = opts.unit || '', widths = barLayout(a, b, 280);
    var wrap = ui.el('div', 'pp-share'), top = ui.el('div', 'pp-share-total', '전체 ' + opts.total + unit);
    var bar = ui.el('div', 'pp-share-bar'), names = ui.el('div', 'pp-share-names'), cells = [], i, cell, wA = 0, wB = 0, nameA, nameB, sumA, sumB;
    for (i = 0; i < n; i++) {
      cell = ui.el('span', 'pp-share-cell ' + (i < a ? 'pp-share-a' : 'pp-share-b'));
      cell.style.width = widths[i] + 'px';
      bar.appendChild(cell);
      cells.push(cell);
      if (i < a) wA += widths[i]; else wB += widths[i];
    }
    nameA = ui.el('span', 'pp-share-name pp-share-name-a');
    nameB = ui.el('span', 'pp-share-name pp-share-name-b');
    nameA.style.width = wA + 'px';
    nameB.style.width = wB + 'px';
    nameA.appendChild(ui.el('span', 'pp-share-who', (opts.names || [])[0] || '앞'));
    nameB.appendChild(ui.el('span', 'pp-share-who', (opts.names || [])[1] || '뒤'));
    sumA = ui.el('span', 'pp-share-sum');
    sumB = ui.el('span', 'pp-share-sum');
    nameA.appendChild(sumA);
    nameB.appendChild(sumB);
    names.appendChild(nameA);
    names.appendChild(nameB);
    wrap.appendChild(top);
    wrap.appendChild(bar);
    wrap.appendChild(names);
    wrap.setAttribute('aria-label', '전체 ' + opts.total + unit + '을 ' + a + '칸과 ' + b + '칸으로 나눈 띠');
    function reveal() {
      cells.forEach(function (c) { c.textContent = String(m); });
      sumA.textContent = String(m * a) + unit;
      sumB.textContent = String(m * b) + unit;
      wrap.classList.add('is-revealed');
    }
    if (opts.reveal) reveal();
    return { el: wrap, reveal: reveal };
  }

  var api = { propLine: propLine, chain: chain, shareBar: shareBar, barLayout: barLayout, lineLayout: lineLayout, LINE_W: LINE_W };
  global.PropDraw = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
