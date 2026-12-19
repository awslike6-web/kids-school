// 3-1 길이와 시간 그림 부품 (LenTimeDraw): 자, 막대 끝을 크게 본 자, 60초 묶음 칸, 초바늘 시계
// 명세 docs/math_3-4_move_spec.md §5-6. 초바늘 시계는 2-2의 ClockDraw를 다시 쓴다
(function (global) {
  'use strict';

  // ── 자: fromMm~toMm 구간을 1mm에 unit만큼 ──
  function drawRuler(ui, svg, fromMm, toMm, unit, bar) {
    var X0 = 14;
    var x = function (mm) { return X0 + (mm - fromMm) * unit; };
    var big = unit >= 12;
    var top = 56;
    svg.appendChild(ui.svg('rect', { x: X0 - 8, y: top, width: (toMm - fromMm) * unit + 16, height: big ? 52 : 46, rx: 6, class: 'lt-ruler' }));
    for (var mm = fromMm; mm <= toMm; mm += 1) {
      var len = mm % 10 === 0 ? 20 : mm % 5 === 0 ? 13 : 8;
      svg.appendChild(ui.svg('line', { x1: x(mm), y1: top, x2: x(mm), y2: top + len, class: mm % 10 === 0 ? 'lt-tick lt-tick-cm' : 'lt-tick' }));
      if (mm % 10 === 0) ui.text(svg, x(mm), top + 33, String(mm / 10), big ? 'lt-cm-label lt-cm-big' : 'lt-cm-label');
    }
    var s = Math.max(bar.start, fromMm - 1);
    var e = Math.min(bar.end, toMm + 1);
    svg.appendChild(ui.svg('rect', { x: x(s), y: 16, width: Math.max(0, (e - s) * unit), height: 26, rx: bar.start < fromMm || bar.end > toMm ? 0 : 5, class: 'lt-bar' }));
    [bar.start, bar.end].forEach(function (v) {
      if (v < fromMm || v > toMm) return;
      svg.appendChild(ui.svg('line', { x1: x(v), y1: 12, x2: x(v), y2: top, class: 'lt-edge' }));
    });
  }

  function ruler(ui, bar, fromMm, toMm, unit, cls) {
    var from = fromMm || 0;
    var to = toMm || 60;
    var u = unit || 5;
    var b = ui.board('0 0 ' + ((to - from) * u + 28) + ' ' + (u >= 12 ? 114 : 108), cls || 'lt-ruler-board');
    drawRuler(ui, b.svg, from, to, u, bar);
    return b.wrap;
  }

  // 막대의 양 끝(0에서 시작하면 끝만)을 12mm씩 크게
  function zoom(ui, bar) {
    var box = ui.el('div', 'lt-zoom');
    (bar.start > 0 ? [['시작 부분', bar.start], ['끝 부분', bar.end]] : [['끝 부분', bar.end]]).forEach(function (it) {
      var one = ui.el('div', 'lt-zoom-box');
      one.appendChild(ui.el('p', 'lt-zoom-label', '🔍 ' + it[0] + ' 크게 보기'));
      var from = Math.max(0, Math.min(60 - 12, it[1] - 6));
      one.appendChild(ruler(ui, bar, from, from + 12, 18, 'lt-zoom-board'));
      box.appendChild(one);
    });
    return box;
  }

  // ── 60초 묶음 칸: 60초 띠 여러 개와 남은 초. 몇 묶음인지 세는 것은 아이 몫이라 「분」은 쓰지 않는다 ──
  // p: { sec, rest: 남은 띠 아래 글, note? }, packed(선택): 지금까지 묶은 수. 나머지는 묶지 않은 긴 띠로
  function pack(ui, p, packed) {
    var W = 56; // 60초
    var GAP = 5;
    var all = Math.floor(p.sec / 60);
    var done = packed === undefined ? all : packed;
    var box = ui.el('div', 'lt-pack');
    if (p.note) box.appendChild(ui.el('p', 'lt-pack-note', p.note));
    var b = ui.board('0 0 320 70', 'lt-pack-board');
    var x = 10;
    for (var i = 0; i < done; i += 1) {
      b.svg.appendChild(ui.svg('rect', { x: x, y: 8, width: W, height: 34, rx: 7, class: 'lt-pack-full' }));
      ui.text(b.svg, x + W / 2, 25, '60초', 'lt-pack-label');
      x += W + GAP;
    }
    var left = p.sec - done * 60;
    if (left > 0) {
      var w = left * W / 60;
      b.svg.appendChild(ui.svg('rect', { x: x, y: 8, width: w.toFixed(1), height: 34, rx: Math.min(7, w / 2), class: 'lt-pack-rest' }));
      ui.text(b.svg, Math.min(300, Math.max(x + w / 2, x + 12)), 57, done < all ? left + '초' : p.rest, 'lt-pack-label rest');
    }
    box.appendChild(b.wrap);
    return box;
  }

  // ── 초바늘 하나만 있는 시계 (시침을 뺀 시계의 긴바늘을 초바늘로) ──
  function hand(ui, sec) {
    var box = ui.el('div', 'lt-hand');
    var made = global.ClockDraw.clock({ h: 12, m: sec, hideHour: true });
    box.appendChild(made.el);
    var svg = made.el.querySelector('svg');
    if (svg) svg.setAttribute('aria-label', '초바늘만 있는 시계');
    return box;
  }

  global.LenTimeDraw = { ruler: ruler, zoom: zoom, pack: pack, hand: hand };
})(typeof window !== 'undefined' ? window : globalThis);
