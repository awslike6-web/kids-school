// 초등 6학년 1학기 '5. 여러 가지 그래프' 순수 계산 (VGraphCore, docs/math_6-1_vgraph_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 80;
  var LAB_KINDS = {
    1: ['pic-read', 'pic-diff', 'pic-round'],
    2: ['band-read', 'band-missing', 'band-times'],
    3: ['make-pct', 'make-len'],
    4: ['pie-read', 'pie-missing', 'pie-count'],
    5: ['pie-ticks', 'make-pct', 'band-two'],
    6: ['real-count', 'real-diff', 'pick-graph']
  };
  // 7관(그림 없음): 관마다 하나씩 + 나머지에서 넷
  var PRACTICE_KINDS = {
    1: ['pic-round'], 2: ['band-times'], 3: ['make-pct', 'make-len'],
    4: ['pie-missing'], 5: ['pie-ticks'], 6: ['real-count', 'real-diff', 'pick-graph']
  };
  var TICK_KINDS = { 'pic-read': 1, 'pic-diff': 1, 'pic-round': 1, 'band-read': 1, 'pie-read': 1, 'pie-ticks': 1 };

  var TOPICS = [
    { title: '좋아하는 운동', names: ['축구', '야구', '수영', '피구'] },
    { title: '좋아하는 과일', names: ['사과', '포도', '딸기', '수박'] },
    { title: '가고 싶은 곳', names: ['바다', '산', '숲', '강'] },
    { title: '좋아하는 색', names: ['빨강', '파랑', '노랑', '초록'] },
    { title: '좋아하는 간식', names: ['과자', '빵', '떡', '우유'] }
  ];
  var PIC_TOPICS = [
    { title: '마을별 사과 상자 수', item: '사과', place: '마을', unit: '상자', icon: '🍎' },
    { title: '마을별 감자 상자 수', item: '감자', place: '마을', unit: '상자', icon: '🥔' },
    { title: '공원별 나무 수', item: '나무', place: '공원', unit: '그루', icon: '🌳' }
  ];
  var PLACES = ['해님', '달빛', '별빛', '구름', '바람'];
  var GRAPHS = ['그림그래프', '막대그래프', '꺾은선그래프', '띠그래프', '원그래프'];
  var PICK_SCENES = [
    { group: 'change', q: '하루 동안 바뀌는 기온을 나타낼 그래프는?' },
    { group: 'change', q: '해마다 자란 내 키를 나타낼 그래프는?' },
    { group: 'change', q: '달마다 바뀐 강아지 몸무게를 나타낼 그래프는?' },
    { group: 'ratio', q: '좋아하는 과일의 비율을 나타낼 그래프는?' },
    { group: 'ratio', q: '용돈을 쓴 곳의 비율을 나타낼 그래프는?' },
    { group: 'ratio', q: '하루 시간을 쓴 비율을 나타낼 그래프는?' },
    { group: 'pic', q: '지역별 쌀 생산량을 지도에 나타낼 그래프는?' },
    { group: 'pic', q: '지역별 학생 수를 지도에 나타낼 그래프는?' },
    { group: 'bar', q: '반별 안경 쓴 학생 수를 비교할 그래프는?' },
    { group: 'bar', q: '과일별 팔린 개수를 비교할 그래프는?' }
  ];
  // 장면 묶음마다 정답과 틀린 보기로 쓸 수 있는 그래프
  var SCENE_RULE = {
    change: { ans: ['꺾은선그래프'], wrong: ['막대그래프', '띠그래프', '원그래프', '그림그래프'] },
    ratio: { ans: ['띠그래프', '원그래프'], wrong: ['꺾은선그래프', '그림그래프', '막대그래프'] },
    pic: { ans: ['그림그래프'], wrong: ['꺾은선그래프', '띠그래프', '원그래프'] },
    bar: { ans: ['막대그래프'], wrong: ['꺾은선그래프', '띠그래프', '원그래프'] }
  };
  var SCENE_EXPLAIN = {
    change: '시간에 따라 바뀌는 모습을 나타내는 그래프는 꺾은선그래프예요.',
    pic: '지역별 많고 적음을 그림의 크기로 한눈에 보여 주는 그래프는 그림그래프예요.',
    bar: '항목끼리 수량을 비교하기 좋은 그래프는 막대그래프예요.'
  };

  var HINTS = {
    'swap-units': '큰 그림부터 세어요', 'big-only': '작은 그림도 세어요', 'all-big': '작은 그림은 100이에요', 'double-sub': '한 번씩만 빼요',
    'add': '더 많은 만큼은 빼요', 'icon-diff': '작은 그림도 빼요', 'tens-as-small': '백의 자리 수가 작은 그림이에요',
    'end-tick': '끝 눈금에서 시작 눈금을 빼요', 'start-tick': '칸의 길이를 읽어요', 'tick-ten': '눈금 한 칸이 몇 %인지 봐요',
    'ticks-as-pct': '눈금 한 칸은 5%예요', 'sum-shown': '100%에서 빼요', 'skip-one': '모든 항목을 더해요',
    'sub': '몇 배는 나눗셈이에요', 'times-more': '큰 수를 작은 수로 나눠요', 'small-only': '큰 그림도 빼요', 'other-len': '전체 길이를 다시 봐요', 'other-times': '묻는 두 항목을 봐요', 'count': '전체 수로 나눠요',
    'rest': '묻는 항목을 봐요', 'other-row': '묻는 곳의 줄을 읽어요', 'other-item': '묻는 항목을 봐요', 'pct-as-len': '전체 길이의 몇 %인지 구해요',
    'rest-len': '묻는 칸의 길이예요', 'tenth': '전체 길이를 곱해요', 'div10': '한 칸은 5%예요',
    'rest-ticks': '묻는 칸만 세어요', 'pct-as-ticks': '5로 나눠요', 'pct-as-count': '전체 수의 1%부터 구해요',
    'rest-count': '묻는 항목의 수예요', 'ten-per': '0의 개수를 다시 봐요', 'sum': '더 많은 만큼은 빼요',
    'pct-diff': '전체 수의 1%부터 구해요', 'band-two': '두 띠에서 같은 항목을 비교해요',
    'graph-change': '시간에 따라 바뀌는 모습이에요', 'graph-ratio': '전체에 대한 비율이에요',
    'graph-pic': '그림의 크기로 많고 적음을 보여요', 'graph-bar': '항목끼리 수를 비교해요'
  };

  var fallbackState = 135792468;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = Math.min(Math.max(pickRng(rng)(), 0), 0.999999999999);
    return lo + Math.floor(r * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, tmp;
    for (i = out.length - 1; i > 0; i--) { j = randInt(0, i, rng); tmp = out[i]; out[i] = out[j]; out[j] = tmp; }
    return out;
  }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var JOSA = { '이에요': ['이에요', '예요'], '을': ['을', '를'], '이': ['이', '가'], '은': ['은', '는'], '으로': ['으로', '로'], '이라': ['이라', '라'], '와': ['과', '와'] };
  function josa(text, type) {
    var pair = JOSA[type] || JOSA['을'], s = String(text), tr = s.replace(/\s+$/g, ''), m = /(\d+)\/\d+$/.exec(tr);
    var ch = (m ? m[1] : tr).slice(-1), code = ch.charCodeAt(0), b;
    if (!ch || ch === '%') b = false;
    else if (/[0-9]/.test(ch)) { b = !!DIGIT_BATCHIM[ch]; if (type === '으로' && /[178]/.test(ch)) b = false; }
    else if (code >= 0xac00 && code <= 0xd7a3) {
      b = (code - 0xac00) % 28 !== 0;
      if (type === '으로' && (code - 0xac00) % 28 === 8) b = false;
    } else b = false;
    return s + (b ? pair[0] : pair[1]);
  }
  function fmtPct(p) { return p + '%'; }
  function picText(b, s) { return '큰 그림 ' + b + '개, 작은 그림 ' + s + '개'; }

  // 항목 4개: 5의 배수, 10~45%, 모두 다름, 합 100, 큰 것부터
  function makePcts(r) {
    var i, a, b, c, d, vals;
    for (i = 0; i < 400; i++) {
      a = randInt(2, 9, r) * 5; b = randInt(2, 9, r) * 5; c = randInt(2, 9, r) * 5; d = 100 - a - b - c;
      if (d < 10 || d > 45 || d % 5 !== 0) continue;
      if (a === b || a === c || a === d || b === c || b === d || c === d) continue;
      vals = [a, b, c, d].sort(function (x, y) { return y - x; });
      return vals;
    }
    return [40, 30, 20, 10];
  }
  function makeItems(topic, r, pcts) {
    var names = shuffle(topic.names, r), ps = pcts || makePcts(r), out = [], i;
    for (i = 0; i < 4; i++) out.push({ name: names[i], pct: ps[i] });
    return out;
  }
  function startOf(items, idx) { var s = 0, i; for (i = 0; i < idx; i++) s += items[i].pct; return s; }
  function itemsWithPair(r) {
    var i, j, t, ps, wantK = pickOne([2, 3, 4, 4], r); // 4배여야 정답이 가장 큰 자리에 올 수 있어 조금 더 자주
    for (t = 0; t < 200; t++) {
      ps = makePcts(r);
      var pairs = [];
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) if (i !== j && ps[i] % ps[j] === 0 && ps[i] / ps[j] >= 2 && ps[i] / ps[j] <= 4) pairs.push([i, j]);
      if (!pairs.length) continue;
      var byK = {}, ks = [], q;
      for (q = 0; q < pairs.length; q++) { var kk = ps[pairs[q][0]] / ps[pairs[q][1]]; if (!byK[kk]) { byK[kk] = []; ks.push(kk); } byK[kk].push(pairs[q]); }
      if (t < 150 && wantK && !byK[wantK]) continue;
      return { pcts: ps, pair: pickOne(byK[wantK] || byK[pickOne(ks, r)], r) };
    }
    return { pcts: [40, 30, 20, 10], pair: [0, 3] };
  }

  // 그림그래프 행: 큰 그림 1~4·작은 그림 0~6, 값 모두 다름, 작은 그림 0은 많아야 하나
  function makePicRows(r) {
    var names = shuffle(PLACES, r).slice(0, 4), rows = [], used = {}, zeros = 0, i, t, b, s, v;
    for (i = 0; i < 4; i++) {
      for (t = 0; t < 60; t++) {
        b = randInt(1, 4, r); s = randInt(0, 6, r); v = b * 1000 + s * 100;
        if (used[v] || (s === 0 && zeros >= 1)) continue;
        break;
      }
      used[v] = true; if (s === 0) zeros++;
      rows.push({ name: names[i], value: v });
    }
    return rows;
  }
  function picDraw(tp, rows, blank) {
    var d = { type: 'pic', title: tp.title, rows: rows, unit: tp.unit, icon: tp.icon, units: [1000, 100] };
    if (typeof blank === 'number') d.blankRow = blank;
    return d;
  }
  function makeTable(r) {
    var tp = pickOne(TOPICS, r), N = pickOne([20, 40, 200], r), items = makeItems(tp, r), vals = [], i;
    for (i = 0; i < 4; i++) vals.push((N * items[i].pct) / 100);
    return { topic: tp, N: N, items: items, values: vals };
  }

  function base(kind, lab, question, answerText, answerValue, explain, extra) {
    var p = { kind: kind, lab: lab, mode: 'pick', question: question, answerText: answerText, answerValue: answerValue, answerType: 'int', explain: explain, params: {} };
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) p[k] = extra[k];
    p.key = kind + '|' + JSON.stringify([p.question, p.fact || '', p.draw || null, p.params]);
    return p;
  }

  function makeProblem(kind, rng, opts) {
    var r = pickRng(rng), o = opts || {}, noDraw = !!o.noDraw;
    var tp, rows, t, v, b, s, i, items, idx, p1, p2, a, N, L, ans, name, q, fact, d;
    if (kind === 'pic-read' || kind === 'pic-diff') {
      tp = o.picTopic || pickOne(PIC_TOPICS, r); rows = o.rows || makePicRows(r);
      if (kind === 'pic-read') {
        t = randInt(0, 3, r); v = rows[t].value; b = Math.floor(v / 1000); s = (v % 1000) / 100;
        return base(kind, 1, josa(rows[t].name + ' ' + tp.place, '은') + ' 몇 ' + tp.unit + '예요?', String(v), v,
          (s > 0 ? '큰 그림 ' + b + '개는 ' + (b * 1000) + tp.unit + ', 작은 그림 ' + s + '개는 ' + josa((s * 100) + tp.unit, '이라') + '서 '
            : '큰 그림 ' + b + '개는 ' + josa((b * 1000) + tp.unit, '이라') + '서 ') + josa(v + tp.unit, '이에요') + '.',
          { draw: picDraw(tp, rows), params: { row: t, b: b, s: s, unit: tp.unit, near: rows.filter(function (x, j) { return j === t - 1 || j === t + 1; }).map(function (x) { return x.value; }) } });
      }
      var pair = shuffle([0, 1, 2, 3], r).slice(0, 2);
      if (rows[pair[0]].value < rows[pair[1]].value) pair.reverse();
      var v1 = rows[pair[0]].value, v2 = rows[pair[1]].value;
      return base(kind, 1, josa(rows[pair[0]].name + ' ' + tp.place, '은') + ' ' + rows[pair[1]].name + ' ' + tp.place + '보다 몇 ' + tp.unit + ' 더 많아요?',
        String(v1 - v2), v1 - v2, v1 + ' − ' + v2 + ' = ' + josa(String(v1 - v2), '이라') + '서 ' + (v1 - v2) + tp.unit + ' 더 많은 거예요.',
        { draw: picDraw(tp, rows), params: { v1: v1, v2: v2, b1: Math.floor(v1 / 1000), b2: Math.floor(v2 / 1000), unit: tp.unit } });
    }
    if (kind === 'pic-round') {
      tp = o.picTopic || pickOne(PIC_TOPICS, r); rows = (o.rows || makePicRows(r)).slice();
      t = typeof o.row === 'number' ? o.row : randInt(0, 3, r);
      v = rows[t].value; b = Math.floor(v / 1000); s = (v % 1000) / 100;
      var up = randInt(0, 1, r) === 1, tens, R;
      if (up && v - 100 < 1000) up = false;
      tens = up ? randInt(5, 9, r) : randInt(1, 4, r);
      R = up ? v - 100 + tens * 10 : v + tens * 10;
      if (!noDraw) fact = rows[t].name + ' ' + tp.place + '의 ' + josa(tp.item, '은') + ' ' + josa(R + tp.unit, '이에요') + '.';
      else fact = '큰 그림은 1000' + tp.unit + ', 작은 그림은 100' + josa(tp.unit, '이에요') + '.';
      q = noDraw ? josa(R + tp.unit, '을') + ' 십의 자리에서 반올림해 나타내면?' : '십의 자리에서 반올림해 그림으로 나타내면?';
      return base(kind, 1, q, picText(b, s), v,
        josa(String(R), '을') + ' 십의 자리에서 반올림하면 ' + josa(String(v), '이라') + '서 ' + josa(picText(b, s), '이에요') + '.',
        { fact: fact, draw: noDraw ? null : picDraw(tp, rows, t), answerType: 'pic', params: { R: R, tens: tens, up: up, b: b, s: s, unit: tp.unit } });
    }
    if (kind === 'band-read' || kind === 'pie-read') {
      tp = pickOne(TOPICS, r); items = makeItems(tp, r); idx = randInt(1, 3, r); a = startOf(items, idx); p1 = items[idx].pct;
      return base(kind, kind === 'band-read' ? 2 : 4, josa(items[idx].name, '은') + ' 전체의 몇 %예요?', fmtPct(p1), p1,
        kind === 'band-read' ? a + '%에서 시작해 ' + (a + p1) + '%에서 끝나서 ' + (a + p1) + ' − ' + a + ' = ' + p1 + ', ' + josa(fmtPct(p1), '이에요') + '.'
          : '눈금 ' + (p1 / 5) + '칸이고 한 칸이 5%라서 ' + josa(fmtPct(p1), '이에요') + '.',
        { draw: { type: kind === 'band-read' ? 'band' : 'pie', title: tp.title, items: items, showPct: false }, params: { idx: idx, start: a, pct: p1, items: items } });
    }
    if (kind === 'band-missing' || kind === 'pie-missing') {
      tp = pickOne(TOPICS, r); items = makeItems(tp, r); idx = randInt(0, 3, r); p1 = items[idx].pct;
      var others = [], sum = 0;
      for (i = 0; i < 4; i++) if (i !== idx) { others.push(items[i]); sum += items[i].pct; }
      var plus = others[0].pct + ' + ' + others[1].pct + ' + ' + others[2].pct;
      fact = noDraw ? (kind === 'band-missing' ? '띠그래프에서 ' : '원그래프에서 ') + others[0].name + ' ' + others[0].pct + '%, ' + others[1].name + ' ' + others[1].pct + '%, ' + others[2].name + ' ' + others[2].pct + '%예요.' : null;
      q = noDraw ? '나머지 ' + josa(items[idx].name, '은') + ' 몇 %예요?' : josa(items[idx].name, '은') + ' 몇 %예요?';
      return base(kind, kind === 'band-missing' ? 2 : 4, q, fmtPct(p1), p1,
        '100 − (' + plus + ') = ' + josa(String(p1), '이라') + '서 ' + josa(fmtPct(p1), '이에요') + '.',
        { fact: fact, draw: noDraw ? null : { type: kind === 'band-missing' ? 'band' : 'pie', title: tp.title, items: items, showPct: true, blank: idx },
          params: { idx: idx, pct: p1, others: [others[0].pct, others[1].pct, others[2].pct] } });
    }
    if (kind === 'band-times') {
      tp = pickOne(TOPICS, r); var ip = itemsWithPair(r); items = makeItems(tp, r, ip.pcts);
      p1 = items[ip.pair[0]].pct; p2 = items[ip.pair[1]].pct; ans = p1 / p2;
      var n1 = items[ip.pair[0]].name, n2 = items[ip.pair[1]].name;
      fact = noDraw ? '띠그래프에서 ' + n1 + ' ' + p1 + '%, ' + n2 + ' ' + p2 + '%예요.' : null;
      return base(kind, 2, josa(n1, '은') + ' ' + n2 + '의 몇 배예요?', String(ans), ans,
        p1 + ' ÷ ' + p2 + ' = ' + josa(String(ans), '이라') + '서 ' + ans + '배예요.',
        { fact: fact, draw: noDraw ? null : { type: 'band', title: tp.title, items: items, showPct: true }, params: { p1: p1, p2: p2, pcts: ip.pcts, noDraw: noDraw } });
    }
    if (kind === 'make-pct') {
      var tb = o.table || makeTable(r);
      idx = typeof o.idx === 'number' ? o.idx : randInt(0, 3, r);
      name = tb.items[idx].name; p1 = tb.items[idx].pct; var c = tb.values[idx];
      var pie = o.form === 'pie';
      q = pie ? '원그래프에서 ' + josa(name, '은') + ' 몇 %예요?' : (noDraw ? josa(name, '은') + ' 전체의 몇 %예요?' : '띠그래프에서 ' + josa(name, '은') + ' 몇 %예요?');
      fact = noDraw ? tb.N + '명 중 ' + c + '명이 ' + josa(name, '을') + ' 골랐어요.' : null;
      var names = [], vals = [];
      for (i = 0; i < 4; i++) { names.push(tb.items[i].name); vals.push(tb.values[i]); }
      return base(kind, pie ? 5 : 3, q, fmtPct(p1), p1,
        c + '/' + tb.N + ' = ' + josa(p1 + '/100', '이라') + '서 ' + josa(fmtPct(p1), '이에요') + '.',
        { fact: fact, form: pie ? 'pie' : 'band', draw: noDraw ? null : { type: 'table', title: tb.topic.title, names: names, values: vals, unit: '명', total: tb.N },
          params: { idx: idx, c: c, N: tb.N, pct: p1, noDraw: noDraw, pcts: tb.items.map(function (x) { return x.pct; }) } });
    }
    if (kind === 'make-len') {
      tp = pickOne(TOPICS, r); name = pickOne(tp.names, r); L = pickOne([10, 20, 30, 40], r);
      p1 = (L === 10 || L === 30) ? randInt(1, 4, r) * 10 : randInt(2, 9, r) * 5; ans = (L * p1) / 100;
      return base(kind, 3, name + ' 칸은 몇 cm예요?', String(ans), ans,
        L + ' cm의 ' + (p1 % 10 === 0 ? '10%는 ' + (L / 10) : '5%는 ' + (L / 20)) + ' cm라서 ' + fmtPct(p1) + '는 ' + ans + ' cm예요.',
        { fact: '길이 ' + L + ' cm인 띠그래프에서 ' + josa(name, '이') + ' ' + josa(fmtPct(p1), '이에요') + '.', params: { L: L, pct: p1 } });
    }
    if (kind === 'pie-count' || kind === 'real-count') {
      tp = pickOne(TOPICS, r); items = makeItems(tp, r); idx = randInt(0, 3, r); name = items[idx].name; p1 = items[idx].pct;
      N = pickOne([200, 300, 400, 500], r); ans = (N * p1) / 100;
      if (kind === 'pie-count') {
        fact = noDraw ? '원그래프에서 ' + josa(name, '은') + ' ' + p1 + '%, 조사한 학생은 ' + N + '명이에요.' : '학생 ' + N + '명에게 물어본 결과예요.';
      } else fact = '학생 ' + N + '명을 조사한 띠그래프에서 ' + josa(name, '은') + ' ' + josa(fmtPct(p1), '이에요') + '.';
      return base(kind, kind === 'pie-count' ? 4 : 6, josa(name, '을') + ' 고른 학생은 몇 명이에요?', String(ans), ans,
        N + '명의 1%는 ' + (N / 100) + '명이라서 ' + fmtPct(p1) + '는 ' + (N / 100) + ' × ' + p1 + ' = ' + ans + '명이에요.',
        { fact: fact, draw: kind === 'pie-count' && !noDraw ? { type: 'pie', title: tp.title, items: items, showPct: true } : null, params: { N: N, pct: p1 } });
    }
    if (kind === 'pie-ticks') {
      p1 = pickOne([15, 20, 25, 30, 35, 40, 45, 55, 60, 65, 70, 75, 80, 85], r); ans = p1 / 5;
      return base(kind, 5, fmtPct(p1) + '는 몇 칸이에요?', String(ans), ans,
        p1 + ' ÷ 5 = ' + josa(String(ans), '이라') + '서 ' + ans + '칸이에요.',
        { fact: '원그래프 눈금 한 칸은 5%예요.', draw: noDraw ? null : { type: 'pie', items: [], empty: true }, params: { pct: p1 } });
    }
    if (kind === 'real-diff') {
      tp = pickOne(TOPICS, r); var two = shuffle(tp.names, r).slice(0, 2), pp;
      for (i = 0; i < 50; i++) { pp = [randInt(2, 9, r) * 5, randInt(2, 9, r) * 5]; if (pp[0] !== pp[1]) break; }
      if (pp[0] < pp[1]) pp.reverse();
      N = pickOne([200, 300, 400, 500], r); a = (N * pp[0]) / 100; b = (N * pp[1]) / 100;
      return base(kind, 6, josa(two[0], '은') + ' ' + two[1] + '보다 몇 명 더 많아요?', String(a - b), a - b,
        N + '명의 1%는 ' + (N / 100) + '명이라 ' + two[0] + ' ' + a + '명, ' + two[1] + ' ' + josa(b + '명', '이라') + '서 ' + (a - b) + '명 더 많은 거예요.',
        { fact: '학생 ' + N + '명 중 ' + two[0] + ' ' + pp[0] + '%, ' + two[1] + ' ' + pp[1] + '%예요.', params: { N: N, p1: pp[0], p2: pp[1] } });
    }
    if (kind === 'band-two') {
      tp = pickOne(TOPICS, r);
      var res = makeTwoBands(tp, r), dir = res.dir, target = res.items0[res.idx].name;
      return base(kind, 5, dir === 'up' ? '작년보다 비율이 늘어난 것은?' : '작년보다 비율이 줄어든 것은?', target, null,
        josa(target, '이') + ' ' + res.items0[res.idx].pct + '%에서 ' + res.items1[res.idx].pct + '%로 ' + (dir === 'up' ? '늘어난' : '줄어든') + ' 거예요.',
        { answerType: 'name', draw: { type: 'twoBands', title: tp.title, labels: ['작년', '올해'], bands: [res.items0, res.items1], showPct: true },
          names: res.others, params: { dir: dir, idx: res.idx, a: res.items0.map(function (x) { return x.pct; }), b: res.items1.map(function (x) { return x.pct; }) } });
    }
    if (kind === 'pick-graph') {
      var sc = pickOne(PICK_SCENES, r), rule = SCENE_RULE[sc.group], ansG = pickOne(rule.ans, r), wr = shuffle(rule.wrong, r).slice(0, 2);
      return base(kind, 6, sc.q, ansG, null,
        sc.group === 'ratio' ? '전체에 대한 부분의 비율을 나타내는 그래프는 ' + josa(ansG, '이에요') + '.' : SCENE_EXPLAIN[sc.group],
        { answerType: 'name', group: sc.group, names: wr, params: { group: sc.group } });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  // 두 해 띠: 늘어난(또는 줄어든) 항목 하나, 같은 항목 많아야 하나, 차례·이름 같음
  function makeTwoBands(tp, r) {
    var t, i, a, bb, dir, idx, up, down, same, ok;
    for (t = 0; t < 300; t++) {
      a = makeItems(tp, r); bb = makePcts(r); dir = randInt(0, 1, r) === 0 ? 'up' : 'down';
      up = []; down = []; same = [];
      for (i = 0; i < 4; i++) { if (bb[i] > a[i].pct) up.push(i); else if (bb[i] < a[i].pct) down.push(i); else same.push(i); }
      ok = same.length <= 1 && (dir === 'up' ? up.length === 1 : down.length === 1);
      if (!ok) continue;
      idx = dir === 'up' ? up[0] : down[0];
      var items1 = [], others = [];
      for (i = 0; i < 4; i++) { items1.push({ name: a[i].name, pct: bb[i] }); if (i !== idx) others.push(a[i].name); }
      return { items0: a, items1: items1, idx: idx, dir: dir, others: shuffle(others, r).slice(0, 2) };
    }
    a = [{ name: tp.names[0], pct: 40 }, { name: tp.names[1], pct: 30 }, { name: tp.names[2], pct: 20 }, { name: tp.names[3], pct: 10 }];
    var b2 = [{ name: tp.names[0], pct: 35 }, { name: tp.names[1], pct: 25 }, { name: tp.names[2], pct: 15 }, { name: tp.names[3], pct: 25 }];
    return { items0: a, items1: b2, idx: 3, dir: 'up', others: [tp.names[0], tp.names[1]] };
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), k = p.kind, pm = p.params, ans = p.answerValue;
    if (p.answerType === 'name') {
      var mis = k === 'band-two' ? 'band-two' : 'graph-' + p.group;
      p.slot = null;
      return [{ text: p.names[0], mistake: mis }, { text: p.names[1], mistake: mis }];
    }
    var nat = [], slips = [], seen = {};
    seen[ans] = true;
    function fmt(v) {
      if (p.answerType === 'pic') return picText(Math.floor(v / 1000), (v % 1000) / 100);
      return /%$/.test(p.answerText) ? fmtPct(v) : String(v);
    }
    function okVal(v) {
      if (!(v > 0) || v !== Math.floor(v) || seen[v]) return false;
      if (p.answerType === 'pic' && (v < 1000 || v > 9900 || v % 100 !== 0)) return false;
      if (/%$/.test(p.answerText) && v >= 100) return false;
      if (k === 'band-times' && v < 2 && !(v === 1 && allowOne)) return false;
      return true;
    }
    var allowOne = false;
    function add(v, mistake) { if (okVal(v)) { seen[v] = true; nat.push({ text: fmt(v), val: v, mistake: mistake }); } }
    function addSlip(v) { if (okVal(v)) { seen[v] = true; slips.push({ text: fmt(v), val: v, mistake: 'count-slip' }); } }
    var i, x, step = 1;
    if (k === 'pic-read') {
      if (pm.s >= 1 && pm.b !== pm.s) add(pm.s * 1000 + pm.b * 100, 'swap-units');
      if (pm.s >= 1) add(pm.b * 1000, 'big-only');
      if (pm.s >= 1) add((pm.b + pm.s) * 1000, 'all-big');
      // 작은 그림이 없으면 위 오답이 없으니 이웃 줄을 읽은 값
      if (pm.s === 0) for (i = 0; i < pm.near.length; i++) add(pm.near[i], 'other-row');
      step = 100;
    } else if (k === 'pic-diff') {
      add(pm.v1 + pm.v2, 'add'); add(pm.v1, 'pick-a');
      add((pm.b1 - pm.b2) * 1000, 'icon-diff');
      add(((pm.v1 % 1000) - (pm.v2 % 1000)), 'small-only');
      step = 100;
    } else if (k === 'pic-round') {
      add(pm.up ? ans - 100 : ans + 100, 'other-way');
      if (pm.s >= 1 && pm.b !== pm.s && pm.b <= 9) add(pm.s * 1000 + pm.b * 100, 'swap-units');
      add(Math.floor(pm.R / 1000) * 1000 + pm.tens * 100, 'tens-as-small');
      step = 100;
    } else if (k === 'band-read' || k === 'pie-read') {
      add(pm.start + pm.pct, 'end-tick');
      if (pm.start > 0) add(pm.start, 'start-tick');
      if (k === 'pie-read') add(pm.pct / 5, 'ticks-as-pct');
      add(pm.pct + 10, 'tick-ten'); add(pm.pct - 10, 'tick-ten');
      step = 5;
    } else if (k === 'band-missing' || k === 'pie-missing') {
      var o = pm.others;
      add(o[0] + o[1] + o[2], 'sum-shown');
      for (i = 0; i < 3; i++) add(100 - (o[0] + o[1] + o[2] - o[i]), 'skip-one');
      add(100 - (o[0] + o[1] + o[2]) - Math.min(o[0], o[1], o[2]), 'double-sub');
      step = 5;
    } else if (k === 'band-times') {
      add(pm.p1 - pm.p2, 'sub');
      allowOne = true; add(pm.p1 / pm.p2 - 1, 'times-more'); allowOne = false;
      var ps = pm.pcts, a2, b2;
      for (a2 = 0; a2 < 4; a2++) for (b2 = 0; b2 < 4; b2++) {
        if (pm.noDraw) break;
        if (a2 !== b2 && ps[a2] % ps[b2] === 0 && !(ps[a2] === pm.p1 && ps[b2] === pm.p2) && ps[a2] / ps[b2] >= 2) add(ps[a2] / ps[b2], 'other-times');
      }
    } else if (k === 'make-pct') {
      if (pm.c !== pm.pct) add(pm.c, 'count');
      add(100 - pm.pct, 'rest');
      if (!pm.noDraw) for (i = 0; i < 4; i++) if (i !== pm.idx) add(pm.pcts[i], 'other-item');
      step = 5;
    } else if (k === 'make-len') {
      if (pm.pct <= 30) add(pm.pct, 'pct-as-len');
      add(pm.L - ans, 'rest-len');
      if (pm.pct % 10 === 0) add(pm.pct / 10, 'other-len');
      if (pm.pct % 5 === 0) add(pm.pct / 5, 'other-len');
    } else if (k === 'pie-ticks') {
      if (pm.pct % 10 === 0) add(pm.pct / 10, 'div10');
      add(20 - ans, 'rest-ticks');
      add(pm.pct, 'pct-as-ticks');
    } else if (k === 'pie-count' || k === 'real-count') {
      add(pm.pct, 'pct-as-count'); add(pm.N - ans, 'rest-count');
      if (ans % 10 === 0) add(ans / 10, 'ten-per');
      step = pm.N / 20;
    } else if (k === 'real-diff') {
      add((pm.N * pm.p1) / 100, 'pick-a'); add((pm.N * (pm.p1 + pm.p2)) / 100, 'sum'); add(pm.p1 - pm.p2, 'pct-diff');
      step = pm.N / 20;
    }
    for (x = 1; x <= 3; x++) {
      if (p.answerType === 'pic' && (ans % 1000) / 100 + x > 9) { /* 작은 그림 10개는 메움으로 쓰지 않음 */ } else addSlip(ans + x * step);
      if (p.answerType === 'pic' && (ans % 1000) / 100 - x < 0) { /* 큰 그림이 바뀌는 메움은 쓰지 않음 */ } else addSlip(ans - x * step);
      if (nat.length + slips.length >= 5) break;
    }

    function rankOf(pair) { return (pair[0].val < ans ? 1 : 0) + (pair[1].val < ans ? 1 : 0); }
    function pairsNat(pool) {
      var out = [], a, b;
      for (a = 0; a < pool.length; a++) for (b = a + 1; b < pool.length; b++) if (pool[a].mistake !== 'count-slip' || pool[b].mistake !== 'count-slip') out.push([pool[a], pool[b]]);
      return out;
    }
    function pairsAll(pool) {
      var out = [], a, b;
      for (a = 0; a < pool.length; a++) for (b = a + 1; b < pool.length; b++) out.push([pool[a], pool[b]]);
      return out;
    }
    var slotNames = ['small', 'middle', 'big'], want = randInt(0, 2, r), order = [want], rest = shuffle([0, 1, 2], r), ri, ti, pi;
    for (ri = 0; ri < 3; ri++) if (rest[ri] !== want) order.push(rest[ri]);
    var tries = [nat, nat.concat(slips)], hit, all;
    for (ri = 0; ri < 3; ri++) {
      for (ti = 0; ti < tries.length; ti++) {
        all = pairsNat(tries[ti]); hit = [];
        for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[ri]) hit.push(all[pi]);
        if (hit.length) { var got = pickOne(hit, r); p.slot = slotNames[order[ri]]; return [{ text: got[0].text, mistake: got[0].mistake }, { text: got[1].text, mistake: got[1].mistake }]; }
      }
    }
    all = pairsAll(nat.concat(slips));
    for (ri = 0; ri < 3; ri++) {
      hit = [];
      for (pi = 0; pi < all.length; pi++) if (rankOf(all[pi]) === order[ri]) hit.push(all[pi]);
      if (hit.length) { var g2 = pickOne(hit, r); p.slot = slotNames[order[ri]]; return [{ text: g2[0].text, mistake: g2[0].mistake }, { text: g2[1].text, mistake: g2[1].mistake }]; }
    }
    var m = nat.concat(slips);
    p.slot = slotNames[rankOf([m[0], m[1]])];
    return [{ text: m[0].text, mistake: m[0].mistake }, { text: m[1].text, mistake: m[1].mistake }];
  }

  function hintFor(mistake, p) {
    var k = p ? p.kind : '';
    if (mistake === 'pick-a') return k === 'real-diff' ? '두 항목의 차를 구해요' : '두 곳의 차를 구해요';
    if (mistake === 'other-way') return p && p.params && p.params.up ? '5 이상이면 올려요' : '4 이하면 버려요';
    if (mistake === 'start-tick' && k === 'pie-read') return '부채꼴의 칸 수를 세어요';
    if (mistake === 'count-slip') return TICK_KINDS[k] ? '다시 천천히 세어 봐요' : '다시 천천히 계산해 봐요';
    return HINTS[mistake] || '다시 천천히 생각해 봐요';
  }

  function makeUnique(kind, seen, r, opts) {
    var i, p;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, opts);
      if (!seen[p.key]) { seen[p.key] = true; return p; }
    }
    seen[p.key] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, i, t, ok;
    if (lab === 1) {
      var tp = pickOne(PIC_TOPICS, r), rows = makePicRows(r);
      out.push(makeUnique('pic-read', seen, r, { picTopic: tp, rows: rows }));
      out.push(makeUnique('pic-diff', seen, r, { picTopic: tp, rows: rows }));
      out.push(makeUnique('pic-round', seen, r, { picTopic: tp, rows: rows }));
      return out;
    }
    if (lab === 3) {
      var tb = makeTable(r), two = shuffle([0, 1, 2, 3], r);
      out.push(makeUnique('make-pct', seen, r, { table: tb, idx: two[0] }));
      out.push(makeUnique('make-pct', seen, r, { table: tb, idx: two[1] }));
      out.push(makeUnique('make-len', seen, r));
      return out;
    }
    if (lab === 7) {
      var picked = [], rest = [], labNum, ks;
      for (labNum = 1; labNum <= 6; labNum++) {
        ks = shuffle(PRACTICE_KINDS[labNum], r);
        picked.push(ks[0]);
        for (i = 1; i < ks.length; i++) rest.push(ks[i]);
      }
      var kinds7 = picked.concat(shuffle(rest, r).slice(0, 4)), probs = [];
      while (kinds7.length < 10) kinds7.push(pickOne(picked, r));
      for (i = 0; i < kinds7.length; i++) probs.push(makeUnique(kinds7[i], seen, r, { noDraw: true }));
      for (t = 0; t < 60; t++) {
        probs = shuffle(probs, r); ok = true;
        for (i = 1; i < probs.length; i++) if (probs[i].lab === probs[i - 1].lab) { ok = false; break; }
        if (ok) break;
      }
      return probs;
    }
    var kinds = lab === 5 ? ['pie-ticks', 'make-pct', 'band-two'] : LAB_KINDS[lab];
    for (i = 0; i < kinds.length; i++) out.push(makeUnique(kinds[i], seen, r, kinds[i] === 'make-pct' ? { form: 'pie' } : null));
    return out;
  }

  global.VGraphCore = {
    LAB_KINDS: LAB_KINDS, PRACTICE_KINDS: PRACTICE_KINDS, HINTS: HINTS, TOPICS: TOPICS, PIC_TOPICS: PIC_TOPICS, PICK_SCENES: PICK_SCENES,
    SCENE_RULE: SCENE_RULE, GRAPHS: GRAPHS, randInt: randInt, josa: josa, makeProblem: makeProblem,
    wrongChoices: wrongChoices, hintFor: hintFor, makeRound: makeRound
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.VGraphCore;
})(typeof window !== 'undefined' ? window : globalThis);
