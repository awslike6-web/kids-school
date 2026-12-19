// 3-1 나눗셈 그림 부품 (DivConceptDraw): 묶음 줄, 몇 단의 수, 접시, 점 배열
// 명세 docs/math_3-4_move_spec.md §6-6. 그림에는 「몇 줄」·「몇 묶음」을 쓰지 않는다(세는 것은 아이 몫)
(function (global) {
  'use strict';

  function repeat(ch, n) { return new Array(n + 1).join(ch); }

  // 그림 글자를 per개씩 테두리로 묶는다. 남는 것은 테두리 없이 끝에. p: { total, per, item, note }
  function rows(ui, p) {
    var box = ui.el('div', 'dv-rows-box');
    box.appendChild(ui.el('p', 'dv-rows-note', p.note));
    var wrap = ui.el('div', 'dv-rows');
    for (var left = p.total; left > 0; left -= p.per) {
      wrap.appendChild(ui.el('span', left >= p.per ? 'dv-row' : 'dv-row is-rest', repeat(p.item, Math.min(left, p.per))));
    }
    box.appendChild(wrap);
    return box;
  }

  // 7 · 14 · 21 … 63: 몇 번째 칸인지는 아이가 센다
  function table(ui, d) {
    var box = ui.el('div', 'dv-rows-box');
    box.appendChild(ui.el('p', 'dv-rows-note', d + '단의 수를 차례로 놓았어요'));
    var line = ui.el('div', 'dv-table');
    for (var i = 1; i <= 9; i += 1) line.appendChild(ui.el('span', 'dv-table-cell', String(d * i)));
    box.appendChild(line);
    return box;
  }

  // 접시(사람) 여러 개: { el, set(i, n) }
  function plates(ui, count, label, item, cls) {
    var wrap = ui.el('div', 'dv-plates');
    var slots = [];
    for (var i = 0; i < count; i += 1) {
      var one = ui.el('div', 'dv-plate' + (cls ? ' ' + cls : ''));
      one.appendChild(ui.el('p', 'dv-plate-title', label + ' ' + (i + 1)));
      var items = ui.el('p', 'dv-plate-items', '');
      var num = ui.el('p', 'dv-plate-num', '0개');
      one.appendChild(items);
      one.appendChild(num);
      wrap.appendChild(one);
      slots.push({ items: items, num: num });
    }
    return {
      el: wrap,
      set: function (i, n) {
        slots[i].items.textContent = repeat(item, n);
        slots[i].num.textContent = n + '개';
      }
    };
  }

  // 점 배열: down줄에 across개씩. side가 'row'면 가로로, 'col'이면 세로로 묶고, 없으면 묶지 않는다
  function dots(ui, down, across, side) {
    var byCol = side === 'col';
    var wrap = ui.el('div', 'dv-dots' + (byCol ? ' by-col' : '') + (side ? '' : ' is-plain'));
    for (var i = 0; i < (byCol ? across : down); i += 1) {
      var group = ui.el('div', 'dv-dots-group');
      for (var j = 0; j < (byCol ? down : across); j += 1) group.appendChild(ui.el('span', 'dv-dot'));
      wrap.appendChild(group);
    }
    return wrap;
  }

  global.DivConceptDraw = { rows: rows, table: table, plates: plates, dots: dots, repeat: repeat };
})(typeof window !== 'undefined' ? window : globalThis);
