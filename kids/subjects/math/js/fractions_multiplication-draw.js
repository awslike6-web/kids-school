// 5-2 수학 2단원 분수의 곱셈 그림: 피자·개구리 수직선·병·털실·창문·약분할 짝 (FracMulDraw) — docs/math_5-2_fracmul_spec.md
(function (global) {
  'use strict';

  var W = 320;
  function put(ui, cls, text) { return ui.fill(ui.el('p', cls), text); }

  // 피자 여러 판. cells = 칠할 조각 수
  function pizza(ui, d, cells) {
    var count = Math.max(1, Math.ceil(cells / d));
    var size = 104;
    var board = ui.board('0 0 ' + Math.max(W, count * size) + ' 110', 'mx-board-wide');
    var s = board.svg;
    var left = (Math.max(W, count * size) - count * size) / 2 + size / 2;
    for (var k = 0; k < count; k += 1) {
      var cx = left + k * size;
      for (var i = 0; i < d; i += 1) {
        var a = (i / d * 2 - 0.5) * Math.PI;
        var b = ((i + 1) / d * 2 - 0.5) * Math.PI;
        var on = k * d + i < cells;
        s.appendChild(ui.svg('path', {
          d: 'M ' + cx + ' 55 L ' + (cx + 46 * Math.cos(a)).toFixed(1) + ' ' + (55 + 46 * Math.sin(a)).toFixed(1) + ' A 46 46 0 0 1 ' + (cx + 46 * Math.cos(b)).toFixed(1) + ' ' + (55 + 46 * Math.sin(b)).toFixed(1) + ' Z',
          class: 'fm-slice' + (on ? ' is-on' : '')
        }));
      }
    }
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', d + '조각으로 나눈 피자 ' + count + '판에 ' + cells + '조각이 칠해져 있어요');
    return board.wrap;
  }

  // 개구리 수직선: n칸씩 jumps번 뛴 자리. 눈금 한 칸 = 1/d
  function jump(ui, n, d, jumps, max) {
    var board = ui.board('0 0 ' + W + ' 104', 'mx-board-wide');
    var s = board.svg;
    var ends = Math.max(1, max || Math.ceil(n * jumps / d));
    var y = 66;
    function x(cell) { return 20 + cell / (ends * d) * (W - 40); }
    s.appendChild(ui.svg('line', { x1: 14, y1: y, x2: W - 14, y2: y, class: 'fm-axis' }));
    for (var c = 0; c <= ends * d; c += 1) {
      var big = c % d === 0;
      s.appendChild(ui.svg('line', { x1: x(c), y1: y - (big ? 9 : 5), x2: x(c), y2: y + (big ? 9 : 5), class: big ? 'fm-tick is-big' : 'fm-tick' }));
      if (big) ui.text(s, x(c), y + 24, String(c / d), 'mx-label fm-num');
    }
    for (var j = 0; j < jumps; j += 1) {
      var a = x(j * n);
      var b = x((j + 1) * n);
      s.appendChild(ui.svg('path', { d: 'M ' + a + ' ' + y + ' Q ' + (a + b) / 2 + ' ' + (y - 62) + ' ' + b + ' ' + y, class: 'fm-hop' }));
    }
    s.appendChild(ui.svg('circle', { cx: x(n * jumps), cy: y, r: 7, class: 'fm-frog' }));
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', '한 칸이 ' + d + '분의 1인 수직선에서 ' + n + '칸씩 ' + jumps + '번 뛰었어요');
    return board.wrap;
  }

  // 막대로 보는 대분수 묶음: 한 줄 = 대분수 하나 (온전한 1은 d칸)
  function jars(ui, o) {
    var row = 24;
    var board = ui.board('0 0 ' + W + ' ' + (o.m * row + 8), 'mx-board-wide');
    var s = board.svg;
    var cell = (W - 20 - o.w * 8) / ((o.w + 1) * o.d);
    for (var r = 0; r < o.m; r += 1) {
      for (var i = 0; i < (o.w + 1) * o.d; i += 1) {
        var on = i < o.w * o.d + o.n;
        s.appendChild(ui.svg('rect', { x: (10 + i * cell + Math.floor(i / o.d) * 8).toFixed(1), y: 6 + r * row, width: cell.toFixed(1), height: 16, class: 'fm-cell' + (on ? ' is-on' : '') }));
      }
    }
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', '1을 ' + o.d + '칸으로 나눈 막대가 ' + o.m + '줄 있어요. 한 줄에 ' + (o.w * o.d + o.n) + '칸씩 칠했어요');
    return board.wrap;
  }

  // 털실을 d도막으로. picked도막을 칠한다. each: 도막마다 적을 글(없으면 비움)
  function yarn(ui, d, picked, each) {
    var board = ui.board('0 0 ' + W + ' 62', 'mx-board-wide');
    var s = board.svg;
    var w = (W - 20) / d;
    for (var i = 0; i < d; i += 1) {
      s.appendChild(ui.svg('rect', { x: (10 + i * w + 1.5).toFixed(1), y: 10, width: (w - 3).toFixed(1), height: 42, rx: 8, class: 'fm-yarn' + (i < picked ? ' is-on' : '') }));
      if (each) ui.text(s, 10 + (i + 0.5) * w, 32, each, 'mx-label fm-num');
    }
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', '똑같이 ' + d + '도막으로 나눈 털실에서 ' + picked + '도막을 골랐어요');
    return board.wrap;
  }

  // 창문: 세로로 a줄 중 x줄은 파란빛, 가로로 b줄 중 y줄은 노란빛, 겹친 곳은 초록. split이면 두 빛만(칸은 나누지 않음)
  function glass(ui, o, split) {
    var size = 190;
    var x0 = (W - size) / 2;
    var board = ui.board('0 0 ' + W + ' 210', 'mx-board-wide');
    var s = board.svg;
    function rect(x, y, w, h, cls) { s.appendChild(ui.svg('rect', { x: x.toFixed(1), y: y.toFixed(1), width: w.toFixed(1), height: h.toFixed(1), class: cls })); }
    var cw = size / o.a;
    var ch = size / o.b;
    if (split) {
      rect(x0, 10, size, size, 'fm-glass');
      rect(x0, 10, cw * o.x, size, 'fm-glass is-blue');
      rect(x0, 10, size, ch * o.y, 'fm-glass is-yellow');
    } else {
      for (var r = 0; r < o.b; r += 1) {
        for (var c = 0; c < o.a; c += 1) {
          var blue = c < o.x;
          var yellow = r < o.y;
          rect(x0 + c * cw, 10 + r * ch, cw, ch, 'fm-glass' + (blue && yellow ? ' is-both' : blue ? ' is-blue' : yellow ? ' is-yellow' : ''));
        }
      }
    }
    s.setAttribute('role', 'img');
    s.setAttribute('aria-label', '세로로 ' + o.a + '줄 중 ' + o.x + '줄에 파란빛, 가로로 ' + o.b + '줄 중 ' + o.y + '줄에 노란빛');
    return board.wrap;
  }

  // 약분할 수 있는 짝을 같은 색으로 보인 곱셈식. o: { n, a, m, b }
  function pairs(ui, o) {
    var gcd = global.FracMulCore.gcd;
    var one = gcd(o.a, o.m) > 1 ? ' is-red' : '';
    var two = gcd(o.b, o.n) > 1 ? ' is-blue' : '';
    var box = ui.el('div', 'fm-expr');
    function frac(top, topCls, down, downCls) {
      var f = ui.el('span', 'fm-frac');
      f.appendChild(ui.el('span', 'fm-part' + topCls, String(top)));
      f.appendChild(ui.el('span', 'fm-bar'));
      f.appendChild(ui.el('span', 'fm-part' + downCls, String(down)));
      return f;
    }
    box.appendChild(frac(o.n, two, o.a, one));
    box.appendChild(ui.el('span', 'fm-times', '×'));
    box.appendChild(frac(o.m, one, o.b, two));
    var wrap = ui.el('div', 'fm-pairs');
    wrap.appendChild(box);
    wrap.appendChild(put(ui, 'mx-note', '같은 색끼리 같은 수로 나눌 수 있어요.'));
    return wrap;
  }

  // 연습 문제 아래(또는 위)에 놓는 도움 그림
  function picture(ui, p) {
    if (p.type === 'pizza') return pizza(ui, p.d, p.n * p.m);
    if (p.type === 'jump') return jump(ui, p.n, p.d, p.m);
    if (p.type === 'jars') return jars(ui, p);
    if (p.type === 'yarn') return yarn(ui, p.d, p.n);
    if (p.type === 'window') return glass(ui, p);
    return pairs(ui, p);
  }

  global.FracMulDraw = { pizza: pizza, jump: jump, yarn: yarn, glass: glass, pairs: pairs, picture: picture, put: put };
})(typeof window !== 'undefined' ? window : globalThis);
