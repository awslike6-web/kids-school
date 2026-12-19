// 4-1 큰 수 그림 부품 (BigNumDraw): 네 자리 묶음 칸, 빈칸, 자리 맞춰 놓기, 뛰어 세기 띠
// 명세 docs/math_3-4_move_spec.md §7-6
(function (global) {
  'use strict';

  var C = global.BigNumCore;
  var UNITS = ['일', '만', '억', '조']; // 오른쪽 묶음부터

  function row(ui, name, shown) {
    var line = ui.el('div', 'bn-group');
    line.appendChild(ui.el('span', 'bn-group-name', shown ? name : ''));
    return line;
  }

  // 한 줄에 네 칸, 묶음마다 한 줄. o: { names: 묶음 이름 보이기, mark: 색을 넣을 자리들(10의 몇 번 곱),
  //   onTap(자리 이름): 있으면 칸이 버튼, state: tapStep이 주는 { off, glow, fixed }, right: 맞힌 자리 이름 }
  function cells(ui, n, o) {
    var s = String(n);
    var box = ui.el('div', 'bn-cells');
    var marks = [].concat(o.mark === undefined ? [] : o.mark);
    for (var g = Math.ceil(s.length / 4) - 1; g >= 0; g -= 1) {
      var line = row(ui, UNITS[g], o.names);
      for (var k = 3; k >= 0; k -= 1) line.appendChild(cell(ui, s, g * 4 + k, marks, o));
      box.appendChild(line);
    }
    return box;
  }

  function cell(ui, s, exp, marks, o) {
    if (exp >= s.length) return ui.el('span', 'bn-cell is-none');
    var name = C.placeName(exp);
    var cls = 'bn-cell' + (marks.indexOf(exp) >= 0 ? ' is-mark' : '');
    var digit = s.charAt(s.length - 1 - exp);
    if (!o.state) return ui.el('span', cls, digit);
    var st = o.state;
    if (st.off[name]) cls += ' is-off';
    if (st.glow === name) cls += ' mx-glow';
    if (st.fixed && o.right === name) cls += ' is-right';
    var b = ui.el('button', cls, digit);
    b.type = 'button';
    b.disabled = !!(st.fixed || st.off[name]);
    b.dataset.place = name;
    b.addEventListener('click', function () { o.onTap(name); });
    return b;
  }

  // 숫자 없는 빈칸. lead가 있으면 묶음(조·억·만·일)마다 네 칸(맨 앞 묶음은 lead칸), 없으면 이름마다 한 칸
  function slots(ui, names, lead) {
    var box;
    if (!lead) {
      box = ui.el('div', 'bn-slots');
      names.forEach(function (name) {
        var one = ui.el('div', 'bn-slot');
        one.appendChild(ui.el('span', 'bn-group-name', name));
        one.appendChild(ui.el('span', 'bn-cell is-empty'));
        box.appendChild(one);
      });
      return box;
    }
    box = ui.el('div', 'bn-cells');
    names.forEach(function (name, i) {
      var line = row(ui, name, true);
      for (var k = 4; k > 0; k -= 1) line.appendChild(ui.el('span', i === 0 && k > lead ? 'bn-cell is-none' : 'bn-cell is-empty'));
      box.appendChild(line);
    });
    return box;
  }

  // 여러 수(숫자 글자, □ 포함)를 오른쪽 끝에 맞춰 한 줄씩. 네 자리마다 세로줄. upto: 왼쪽부터 몇 칸까지 색을 넣을지
  function stack(ui, list, upto) {
    var len = Math.max.apply(null, list.map(function (s) { return s.length; }));
    var box = ui.el('div', 'bn-stack');
    list.forEach(function (s) {
      var line = ui.el('div', 'bn-stack-row');
      for (var i = 0; i < len; i += 1) {
        var at = i - (len - s.length);
        var right = len - i; // 오른쪽에서 몇째
        line.appendChild(ui.el('span', 'bn-stack-cell' + (right % 4 === 0 && i > 0 ? ' is-cut' : '') + (i < (upto || 0) ? ' is-mark' : ''), at < 0 ? '' : s.charAt(at)));
      }
      box.appendChild(line);
    });
    return box;
  }

  // 뛰어 세기 띠. blank 자리는 ?
  function strip(ui, values, blank) {
    var box = ui.el('div', 'bn-strip');
    values.forEach(function (v, i) {
      box.appendChild(ui.el('span', i === blank ? 'bn-strip-card is-blank' : 'bn-strip-card', i === blank ? '?' : v));
    });
    return box;
  }

  global.BigNumDraw = { cells: cells, slots: slots, stack: stack, strip: strip };
})(typeof window !== 'undefined' ? window : globalThis);
