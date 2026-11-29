// 초등 3학년 1학기 '4. 곱셈' 그리기 부품 MulOneDraw: 수 모형 묶음·나눠 곱하기·한 줄 세로셈 (docs/math_3-1_mul_spec.md) (3-2 곱셈에서 세 자리 a로 넓힘)
(function (global) {
  'use strict';

  function josaNum(n) {
    var d = Math.abs(n | 0) % 10;
    return (d === 0 || d === 1 || d === 3 || d === 6 || d === 7 || d === 8) ? '은' : '는';
  }

  function makeEl(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) { node.className = cls; }
    if (text !== undefined && text !== null) { node.textContent = String(text); }
    return node;
  }

  function uniquePositive(ans, w1, w2, delta) {
    var step = delta || 1;
    var out = [ans];
    var cands = [w1, w2];
    for (var i = 0; i < cands.length; i += 1) {
      var v = cands[i];
      var tries = 0;
      while ((v < 1 || out.indexOf(v) !== -1) && tries < 20) {
        tries += 1;
        v = ans + step * tries;
      }
      out.push(v);
    }
    return [String(out[0]), String(out[1]), String(out[2])];
  }

  function splitPlan(a, b) {
    var ao = a % 10;
    var at0 = a - ao;
    var ones = ao * b;
    var tens = at0 * b;
    return {
      ones: ones,
      tens: tens,
      sum: ones + tens
    };
  }

  function carryPlan(a, b) {
    var ao = a % 10;
    var onesProd = ao * b;
    var onesDigit = onesProd % 10;
    var carry = (onesProd - onesDigit) / 10;
    if (a < 100) {
      var at = (a - ao) / 10;
      var tensValue = at * b + carry;
      return {
        onesDigit: onesDigit,
        carry: carry,
        tensValue: tensValue,
        answer: a * b
      };
    }
    var at3 = Math.floor(a / 10) % 10;
    var ah = Math.floor(a / 100);
    var tensProd = at3 * b + carry;
    var tensDigit = tensProd % 10;
    var carry2 = (tensProd - tensDigit) / 10;
    var hundredsValue = ah * b + carry2;
    return {
      onesDigit: onesDigit,
      carry: carry,
      tensDigit: tensDigit,
      carry2: carry2,
      hundredsValue: hundredsValue,
      answer: a * b
    };
  }

  function splitChoices(a, b, step, rng) {
    var rand = typeof rng === 'function' ? rng : Math.random;
    var p = splitPlan(a, b);
    var at = Math.floor(a / 10);
    if (step === 'ones') {
      var lo = p.ones - b;
      var hi = p.ones + b;
      return uniquePositive(p.ones, hi, lo >= 1 ? lo : p.ones + b * 2, b);
    }
    if (step === 'tens') {
      var dropZero = at * b;
      var shift = rand() < 0.5 ? p.tens + 10 : p.tens - 10;
      return uniquePositive(p.tens, dropZero, shift, 10);
    }
    var placeSlip = p.tens + p.ones * 10;
    if (placeSlip === p.sum) { placeSlip = p.sum + 20; }
    var sumShift = rand() < 0.5 ? p.sum + 10 : p.sum - 10;
    return uniquePositive(p.sum, placeSlip, sumShift, 10);
  }

  function carryChoices(a, b, step, rng) {
    var rand = typeof rng === 'function' ? rng : Math.random;
    var p = carryPlan(a, b);
    if (step === 'ones') {
      var ans = p.onesDigit;
      var w1 = (ans + 1) % 10;
      var w2 = p.carry;
      if (w2 === ans || w2 === w1) { w2 = (ans + 2) % 10; }
      if (w2 === ans || w2 === w1) { w2 = (ans + 3) % 10; }
      return [String(ans), String(w1), String(w2)];
    }
    if (a < 100) {
      var at = Math.floor(a / 10);
      var noCarry = at * b;
      var useCarryFirst = at <= 1 || rand() < 0.5;
      var second = useCarryFirst
        ? (at + p.carry) * b
        : (at - 1) * b + p.carry;
      return uniquePositive(p.tensValue, noCarry, second, 1);
    }
    var at3 = Math.floor(a / 10) % 10;
    if (step === 'tensDigit') {
      var td = p.tensDigit;
      var tw1 = (td + 1) % 10;
      var tw2 = p.carry > 0 ? (at3 * b) % 10 : ((at3 + 1) * b) % 10;
      if (tw2 === td || tw2 === tw1) { tw2 = (td + 2) % 10; }
      if (tw2 === td || tw2 === tw1) { tw2 = (td + 3) % 10; }
      return [String(td), String(tw1), String(tw2)];
    }
    var ah = Math.floor(a / 100);
    var hw1;
    var hw2;
    if (p.carry2 > 0) {
      hw1 = ah * b;
      var useFirst = ah <= 1 || rand() < 0.5;
      hw2 = useFirst
        ? (ah + p.carry2) * b
        : (ah - 1) * b + p.carry2;
    } else {
      hw1 = (ah + 1) * b;
      hw2 = ah <= 1 ? (ah + 2) * b : (ah - 1) * b;
    }
    return uniquePositive(p.hundredsValue, hw1, hw2, 1);
  }

  function fillNumber(cells, num) {
    var s = String(num);
    for (var i = 0; i < cells.length; i += 1) {
      var idx = s.length - 1 - i;
      cells[i].textContent = idx >= 0 ? s.charAt(idx) : '';
    }
  }

  function setCellsHighlight(cells, on) {
    for (var i = 0; i < cells.length; i += 1) {
      if (!cells[i]) { continue; }
      cells[i].className = cells[i].className.replace(' da-col-hl', '') + (on ? ' da-col-hl' : '');
    }
  }

  function clearNode(node) {
    while (node.firstChild) { node.removeChild(node.firstChild); }
  }

  function bindWrong(qOpts, onWrong) {
    if (!onWrong) { return; }
    qOpts.onWrong = function (picked) {
      onWrong(String(picked));
    };
  }

  // 수 모형 묶음 (BaseTenDraw.picture(a) × b)
  function groups(ui, a, b) {
    var wrap = ui.el('div', 'mo-groups');
    var count = Math.max(0, b | 0);
    for (var i = 1; i <= count; i += 1) {
      var box = ui.el('div', 'mo-group');
      box.appendChild(ui.el('span', 'mo-badge', i + '묶음'));
      if (global.BaseTenDraw && typeof global.BaseTenDraw.picture === 'function') {
        box.appendChild(global.BaseTenDraw.picture(a));
      }
      wrap.appendChild(box);
    }
    return wrap;
  }

  // 나눠 곱하기 세로셈 (2관·3관)
  function split(ui, o) {
    var a = o.a;
    var b = o.b;
    var ao = a % 10;
    var at0 = a - ao;
    var plan = splitPlan(a, b);
    var totalDigits = String(a * b).length;

    var root = makeEl('div', 'da-col mo-split');
    var table = makeEl('div', 'da-col-grid');
    var ctrl = makeEl('div', 'da-col-ctrl');
    root.appendChild(table);
    root.appendChild(ctrl);

    function buildRow(cls, signChar, withTag) {
      var row = makeEl('div', 'da-col-row ' + cls);
      row.appendChild(makeEl('span', 'da-col-cell da-col-sign', signChar));
      var cells = [];
      for (var c = totalDigits - 1; c >= 0; c -= 1) {
        var cell = makeEl('span', 'da-col-cell');
        cells[c] = cell;
        row.appendChild(cell);
      }
      var tag = makeEl('span', 'mo-tag', '');
      if (!withTag) { tag.setAttribute('aria-hidden', 'true'); }
      row.appendChild(tag);
      table.appendChild(row);
      return { cells: cells, tag: tag };
    }

    var rowA = buildRow('da-col-a', '', false);
    var rowB = buildRow('da-col-b', '×', false);
    fillNumber(rowA.cells, a);
    fillNumber(rowB.cells, b);
    table.appendChild(makeEl('div', 'da-col-bar'));

    var rowOnes = buildRow('mo-split-ones', '', true);
    var rowTens = buildRow('mo-split-tens', '', true);
    table.appendChild(makeEl('div', 'da-col-bar'));
    var rowSum = buildRow('da-col-ans', '', false);

    function runStep(stepIdx) {
      clearNode(ctrl);
      if (stepIdx === 0) {
        rowOnes.tag.textContent = ao + ' × ' + b;
        setCellsHighlight(rowOnes.cells, true);
        var q1 = {
          question: ao + ' × ' + b + josaNum(b) + '?',
          choices: splitChoices(a, b, 'ones'),
          answer: 0,
          hint: '곱셈구구를 차근차근 떠올려 봐요.',
          onSolved: function () {
            fillNumber(rowOnes.cells, plan.ones);
            setCellsHighlight(rowOnes.cells, false);
            runStep(1);
          }
        };
        bindWrong(q1, o.onWrong);
        ctrl.appendChild(ui.choiceQuestion(q1));
        return;
      }
      if (stepIdx === 1) {
        rowTens.tag.textContent = at0 + ' × ' + b;
        setCellsHighlight(rowTens.cells, true);
        var q2 = {
          question: at0 + ' × ' + b + josaNum(b) + '?',
          choices: splitChoices(a, b, 'tens'),
          answer: 0,
          hint: '십의 자리라 끝에 0이 하나 붙어요.',
          onSolved: function () {
            fillNumber(rowTens.cells, plan.tens);
            setCellsHighlight(rowTens.cells, false);
            runStep(2);
          }
        };
        bindWrong(q2, o.onWrong);
        ctrl.appendChild(ui.choiceQuestion(q2));
        return;
      }
      setCellsHighlight(rowSum.cells, true);
      var q3 = {
        question: '두 수를 더하면?',
        choices: splitChoices(a, b, 'sum'),
        answer: 0,
        hint: '같은 자리끼리 맞추어 더해 봐요.',
        onSolved: function () {
          fillNumber(rowSum.cells, plan.sum);
          setCellsHighlight(rowSum.cells, false);
          clearNode(ctrl);
          if (o.onDone) { o.onDone(); }
        }
      };
      bindWrong(q3, o.onWrong);
      ctrl.appendChild(ui.choiceQuestion(q3));
    }

    runStep(0);
    return root;
  }

  // 한 줄 세로셈 (4관·5관, 세 자리 a는 3단계)
  function carry(ui, o) {
    var a = o.a;
    var b = o.b;
    var isThree = a >= 100;
    var plan = carryPlan(a, b);
    var totalDigits = String(a * b).length;

    var root = makeEl('div', isThree ? 'da-col mx-col-big mo-carry3' : 'da-col mx-col-big');
    var table = makeEl('div', 'da-col-grid');
    var ctrl = makeEl('div', 'da-col-ctrl');
    root.appendChild(table);
    root.appendChild(ctrl);

    var markCells = [];
    var aCells = [];
    var bCells = [];
    var ansCells = [];

    function buildRow(cls, signChar, cellCls, outArr) {
      var row = makeEl('div', 'da-col-row ' + cls);
      row.appendChild(makeEl('span', 'da-col-cell da-col-sign', signChar));
      for (var c = totalDigits - 1; c >= 0; c -= 1) {
        var cell = makeEl('span', cellCls);
        outArr[c] = cell;
        row.appendChild(cell);
      }
      table.appendChild(row);
    }

    buildRow('da-col-marks', '', 'da-col-mark', markCells);
    buildRow('da-col-a', '', 'da-col-cell', aCells);
    buildRow('da-col-b', '×', 'da-col-cell', bCells);
    fillNumber(aCells, a);
    fillNumber(bCells, b);
    table.appendChild(makeEl('div', 'da-col-bar'));
    buildRow('da-col-ans', '', 'da-col-cell', ansCells);

    function runTensStep() {
      clearNode(ctrl);
      var hlCells = [aCells[1], markCells[1], ansCells[1]];
      if (plan.tensValue >= 10 && ansCells[2]) { hlCells.push(ansCells[2]); }
      setCellsHighlight(hlCells, true);

      var q2 = {
        question: '십의 자리 곱에 올림을 더하면?',
        choices: carryChoices(a, b, 'tens'),
        answer: 0,
        hint: '십의 자리를 곱한 뒤 위 올림 수를 더해요.',
        onSolved: function () {
          if (plan.tensValue >= 10 && ansCells[2]) {
            ansCells[2].textContent = String(Math.floor(plan.tensValue / 10));
            ansCells[1].textContent = String(plan.tensValue % 10);
          } else if (ansCells[1]) {
            ansCells[1].textContent = String(plan.tensValue);
          }
          setCellsHighlight(hlCells, false);
          clearNode(ctrl);
          if (o.onDone) { o.onDone(); }
        }
      };
      bindWrong(q2, o.onWrong);
      ctrl.appendChild(ui.choiceQuestion(q2));
    }

    function runHundredsStep() {
      clearNode(ctrl);
      var hlCells = [aCells[2], bCells[0], ansCells[2]];
      if (plan.carry2 > 0 && markCells[2]) { hlCells.push(markCells[2]); }
      if (plan.hundredsValue >= 10 && ansCells[3]) { hlCells.push(ansCells[3]); }
      setCellsHighlight(hlCells, true);

      var q3 = {
        question: plan.carry2 > 0 ? '백의 자리 수에 곱하고 올림을 더하면?' : '백의 자리 수에 곱하면?',
        choices: carryChoices(a, b, 'hundreds'),
        answer: 0,
        hint: plan.carry2 > 0 ? '백의 자리를 곱한 뒤 위 올림 수를 더해요.' : '백의 자리 수와 곱해 봐요.',
        onSolved: function () {
          if (plan.hundredsValue >= 10 && ansCells[3]) {
            ansCells[3].textContent = String(Math.floor(plan.hundredsValue / 10));
            ansCells[2].textContent = String(plan.hundredsValue % 10);
          } else if (ansCells[2]) {
            ansCells[2].textContent = String(plan.hundredsValue);
          }
          setCellsHighlight(hlCells, false);
          clearNode(ctrl);
          if (o.onDone) { o.onDone(); }
        }
      };
      bindWrong(q3, o.onWrong);
      ctrl.appendChild(ui.choiceQuestion(q3));
    }

    function runTensDigitStep() {
      clearNode(ctrl);
      var hlCells = [aCells[1], bCells[0], ansCells[1]];
      if (plan.carry > 0 && markCells[1]) { hlCells.push(markCells[1]); }
      setCellsHighlight(hlCells, true);

      var q2 = {
        question: '십의 자리에 쓸 숫자는?',
        choices: carryChoices(a, b, 'tensDigit'),
        answer: 0,
        hint: plan.carry > 0 ? '십의 자리를 곱해 올림을 더한 끝 숫자를 봐요.' : '십의 자리와 곱한 수의 끝 숫자를 봐요.',
        onSolved: function () {
          ansCells[1].textContent = String(plan.tensDigit);
          setCellsHighlight(hlCells, false);
          if (plan.carry2 > 0 && markCells[2]) {
            markCells[2].textContent = String(plan.carry2);
            markCells[2].className = 'da-col-mark mo-carry';
          }
          runHundredsStep();
        }
      };
      bindWrong(q2, o.onWrong);
      ctrl.appendChild(ui.choiceQuestion(q2));
    }

    function runOnesStep() {
      clearNode(ctrl);
      var hlCells = [aCells[0], bCells[0], ansCells[0]];
      setCellsHighlight(hlCells, true);

      var q1 = {
        question: '일의 자리에 쓸 숫자는?',
        choices: carryChoices(a, b, 'ones'),
        answer: 0,
        hint: '일의 자리끼리 곱한 수의 끝 숫자를 봐요.',
        onSolved: function () {
          ansCells[0].textContent = String(plan.onesDigit);
          setCellsHighlight(hlCells, false);
          if (plan.carry > 0 && markCells[1]) {
            markCells[1].textContent = String(plan.carry);
            markCells[1].className = 'da-col-mark mo-carry';
          }
          if (isThree) {
            runTensDigitStep();
          } else {
            runTensStep();
          }
        }
      };
      bindWrong(q1, o.onWrong);
      ctrl.appendChild(ui.choiceQuestion(q1));
    }

    runOnesStep();
    return root;
  }

  global.MulOneDraw = {
    groups: groups,
    split: split,
    carry: carry,
    splitPlan: splitPlan,
    carryPlan: carryPlan,
    splitChoices: splitChoices,
    carryChoices: carryChoices
  };
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = global.MulOneDraw;
  }
})(typeof window !== 'undefined' ? window : globalThis);
