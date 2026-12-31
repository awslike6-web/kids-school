// 5-2 수학 1단원 그림: 수의 범위 수직선·반올림 언덕·자리 아래 가르기 (RangeDraw) — docs/math_5-2_ranges_spec.md
(function (global) {
  'use strict';

  var W = 320; // 폰에서 글자가 작아지지 않게 320 너비 판에 그린다

  // 범위를 칠한 수직선. o: { range, from, to }. 끝 점은 들어가면 속이 찬 점, 아니면 빈 점
  function line(ui, o) {
    var board = ui.board('0 0 ' + W + ' 84', 'mx-board-wide');
    var s = board.svg;
    var span = o.to - o.from;
    var y = 34;
    function x(v) { return 26 + (v - o.from) / span * (W - 52); }
    function seg(a, b, cls) { s.appendChild(ui.svg('line', { x1: a, y1: y, x2: b, y2: y, class: cls })); }
    function head(px, dir, cls) {
      s.appendChild(ui.svg('polygon', { points: [px + dir * 9, y, px, y - 7, px, y + 7].join(' '), class: cls }));
    }
    seg(12, W - 12, 're-axis');
    head(10, -1, 're-axis-head');
    head(W - 10, 1, 're-axis-head');
    var r = o.range;
    seg(r.min ? x(r.min.n) : 14, r.max ? x(r.max.n) : W - 14, 're-band');
    if (!r.min) head(10, -1, 're-band-head');
    if (!r.max) head(W - 10, 1, 're-band-head');
    var ends = [r.min, r.max].filter(Boolean);
    var step = span > 12 ? 5 : 1;
    for (var v = o.from; v <= o.to; v += 1) {
      s.appendChild(ui.svg('line', { x1: x(v), y1: y - (v % 5 ? 5 : 8), x2: x(v), y2: y + (v % 5 ? 5 : 8), class: 're-tick' }));
      var isEnd = ends.some(function (e) { return e.n === v; });
      // 끝 수는 꼭 적고, 나머지는 끝 수와 겹치지 않을 때만
      var near = ends.some(function (e) { return e.n !== v && Math.abs(x(e.n) - x(v)) < 25; });
      if (isEnd || (v % step === 0 && !near && (step > 1 || (v - o.from) % 2 === 0))) ui.text(s, x(v), y + 28, String(v), isEnd ? 'mx-label re-end' : 'mx-label mx-label-sm');
    }
    ends.forEach(function (e) {
      s.appendChild(ui.svg('circle', { cx: x(e.n), cy: y, r: 7, class: 're-dot ' + (e.closed ? 'is-in' : 'is-out') }));
    });
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', '수직선. ' + ends.map(function (e) { return e.n + '에 속이 ' + (e.closed ? '찬' : '빈') + ' 점'; }).join(', '));
    return board.wrap;
  }

  // 언덕 위 자리: 0~4는 왼쪽 비탈, 5~9는 오른쪽 비탈
  function spot(d) {
    var t = (d + 0.5) / 10;
    return { x: 30 + t * 260, y: 112 - Math.sin(t * Math.PI) * 78 };
  }

  // 반올림 언덕. digit이 있으면 그 숫자를 칠하고, 없으면 숫자만. 돌려줌: { wrap, roll(숫자) }
  function hill(ui, digit) {
    var board = ui.board('0 0 ' + W + ' 150', 'mx-board-wide');
    var s = board.svg;
    function path(from, to) {
      var pts = [];
      for (var i = from; i <= to; i += 1) { var t = i / 20; pts.push((30 + t * 260).toFixed(1) + ',' + (112 - Math.sin(t * Math.PI) * 78).toFixed(1)); }
      return pts.join(' ');
    }
    s.appendChild(ui.svg('polyline', { points: path(0, 10), class: 're-hill is-down' }));
    s.appendChild(ui.svg('polyline', { points: path(10, 20), class: 're-hill is-up' }));
    ui.text(s, 62, 138, '⬅ 버려요', 'mx-label re-down');
    ui.text(s, 258, 138, '올려요 ➡', 'mx-label re-up');
    for (var d = 0; d < 10; d += 1) {
      var p = spot(d);
      var on = d === digit;
      s.appendChild(ui.svg('circle', { cx: p.x, cy: p.y, r: on ? 14 : 11, class: 're-digit' + (d >= 5 ? ' is-up' : ' is-down') + (on ? ' is-on' : '') }));
      ui.text(s, p.x, p.y, String(d), 'mx-label mx-label-sm' + (on ? ' re-on' : ''));
    }
    var ball = null;
    return {
      wrap: board.wrap,
      roll: function (n) {
        if (ball) s.removeChild(ball);
        var at = spot(n);
        var end = n >= 5 ? { x: 304, y: 108 } : { x: 16, y: 108 };
        ball = ui.svg('g', { class: 're-ball' });
        ball.appendChild(ui.svg('circle', { cx: 0, cy: 0, r: 13 }));
        ui.text(ball, 0, 0, String(n), 'mx-label re-on');
        ball.style.transform = 'translate(' + at.x + 'px,' + at.y + 'px)';
        s.appendChild(ball);
        // 숫자 자리에서 시작해 비탈 끝까지 굴러간다
        global.setTimeout(function () { ball.style.transform = 'translate(' + end.x + 'px,' + end.y + 'px)'; }, 60);
      }
    };
  }

  // 구하려는 자리에서 수를 가른다: 6,0 | 83. 답은 적지 않고 아래에 남는 수만 보인다. o: { n, unit }
  function split(ui, o) {
    var C = global.RangeCore;
    var text = C.comma(o.n);
    var cut = text.length;
    for (var left = String(o.unit).length - 1; left > 0; cut -= 1) if (text[cut - 1] !== ',') left -= 1;
    var rest = o.n % o.unit;
    var box = ui.el('div', 're-split');
    var num = ui.el('p', 're-split-num');
    num.appendChild(ui.el('span', 're-split-keep', text.slice(0, cut)));
    num.appendChild(ui.el('span', 're-split-rest', text.slice(cut)));
    box.appendChild(num);
    box.appendChild(ui.el('p', 're-split-talk', C.PLACES[o.unit] + ' 아래에 ' + (rest ? C.josa(C.comma(rest), 'i') + ' 남아요' : '남는 수가 없어요')));
    return box;
  }

  function picture(ui, pic) {
    if (pic.type === 'split') return split(ui, pic);
    return pic.type === 'hill' ? hill(ui, pic.digit).wrap : line(ui, pic);
  }

  global.RangeDraw = { line: line, hill: hill, split: split, picture: picture };
})(typeof window !== 'undefined' ? window : globalThis);
