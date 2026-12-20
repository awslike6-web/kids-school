// 초등 3학년 2학기 '6. 그림그래프' 순수 계산 (PicGraphCore, docs/math_3-2_picgraph_spec.md)
(function (global) {
  'use strict';

  var MAX_TRIES = 200;
  var BINGO_TRIES = 30;

  var TOPICS = [
    {
      key: 'village', title: '마을별 학생 수', unit: '명', icon: '🧒', units: [10, 1], place: '마을',
      names: ['해님', '달빛', '별빛', '구름', '푸른', '초록'],
      scene: { fact: '학생이 가장 많은 마을에 도서관을 지어요', question: '어느 마을에 지을까요?', pick: 'max' }
    },
    {
      key: 'orchard', title: '과수원별 사과 수', unit: '상자', icon: '🍎', units: [100, 10], place: '과수원',
      names: ['해님', '달빛', '별빛', '사과골', '푸른', '꽃길'],
      scene: { fact: '사과가 가장 적은 과수원에 일손을 보내요', question: '어느 과수원에 보낼까요?', pick: 'min' }
    },
    {
      key: 'bakery', title: '가게별 판 빵 수', unit: '개', icon: '🍞', units: [10, 1], place: '가게',
      names: ['하나', '두리', '세모', '네모', '다솜', '보라'],
      scene: { fact: '가장 많이 팔린 가게에 빵을 더 보내요', question: '어느 가게에 보낼까요?', pick: 'max' }
    },
    {
      key: 'bottle', title: '반별 모은 빈 병', unit: '개', icon: '🍼', units: [10, 1], place: '반',
      names: ['사랑', '믿음', '소망', '기쁨', '지혜', '바른'],
      scene: { fact: '가장 많이 모은 반에 상을 줘요', question: '어느 반에 줄까요?', pick: 'max' }
    },
    {
      key: 'farm', title: '농장별 소', unit: '마리', icon: '🐄', units: [10, 1], place: '농장',
      names: ['푸른', '초원', '햇살', '바람', '산들', '들꽃'],
      scene: { fact: '소가 가장 적은 농장에 송아지를 보내요', question: '어느 농장에 보낼까요?', pick: 'min' }
    },
    {
      key: 'tree', title: '마을별 나무', unit: '그루', icon: '🌳', units: [100, 10], place: '마을',
      names: ['소나무', '대나무', '은행골', '단풍골', '버들', '산들'],
      scene: { fact: '나무가 가장 적은 마을에 나무를 심어요', question: '어느 마을에 심을까요?', pick: 'min' }
    }
  ];

  var LAB_KINDS = {
    1: ['pg-icons', 'pg-read', 'pg-read-100'], 2: ['pg-most', 'pg-diff', 'pg-total'],
    3: ['pg-draw', 'pg-draw-pick'], 4: ['pg-to-table', 'pg-missing', 'pg-units'],
    5: ['pg-decide', 'pg-compare-sum', 'pg-why']
  };
  var KIND_ORDER = LAB_KINDS[1].concat(LAB_KINDS[2], LAB_KINDS[3], LAB_KINDS[4], LAB_KINDS[5]);

  var HINTS = {
    'count-icons': '큰 그림은 10이에요', 'swap-units': '큰 그림부터 세어요',
    'one-unit': '그림이 나타내는 수를 봐요', 'count-slip': '다시 세어 봐요', 'big-slip': '다시 세어 봐요',
    'most-least-swap': '가장 많은지 적은지 봐요', 'add-instead': '더 많은 만큼은 빼요',
    'icon-diff': '그림 크기도 봐요', 'skip-one': '빠뜨린 마을이 있어요', 'double-one': '한 번씩만 더해요',
    'total-as': '나머지를 모두 빼요', 'value-as-count': '큰 그림만 세어요',
    'big-under': '큰 그림이 모자라요', 'big-over': '큰 그림이 많아요',
    'small-under': '작은 그림이 모자라요', 'small-over': '작은 그림이 많아요',
    'small-ten': '작은 그림 10개는 큰 그림 1개'
  };

  var WHY_POOL = [
    {
      q: '그림그래프로 나타내면 좋은 점은?', answer: '많고 적음을 한눈에 알 수 있어요',
      wrongs: ['조사한 사람 이름을 알 수 있어요', '칸마다 정확한 합계를 바로 알 수 있어요'],
      hint: '한눈에 보이는 것을 골라요', explain: '그림그래프는 많고 적음이 한눈에 보이는 특징이에요.'
    },
    {
      q: '표로 나타내면 좋은 점은?', answer: '항목별 수와 합계를 바로 알 수 있어요',
      wrongs: ['그림 크기로 많고 적음을 바로 봐요', '조사에 참여한 사람 이름을 알 수 있어요'],
      hint: '합계를 바로 보는 것을 골라요', explain: '표는 항목별 수와 합계를 바로 알 수 있는 자료예요.'
    },
    {
      q: '그림그래프만 보고 알 수 없는 것은?', answer: '누가 조사에 참여했는지',
      wrongs: ['어느 항목이 가장 많은지', '큰 그림 하나가 나타내는 수'],
      hint: '그림으로 못 보는 것을 골라요', explain: '그림그래프만으로는 조사에 참여한 사람을 알 수 없는 부분이에요.'
    },
    {
      q: '그림그래프를 보고 알 수 있는 것은?', answer: '가장 많은 항목과 가장 적은 항목',
      wrongs: ['조사한 날짜와 날씨', '물건을 만든 사람의 이름'],
      hint: '그림으로 알 수 있는 것을 골라요', explain: '그림그래프를 보면 가장 많은 것과 적은 것을 알 수 있는 내용이에요.'
    },
    {
      q: '그림 크기를 다르게 그리는 까닭은?', answer: '큰 수를 적은 그림으로 나타내려고',
      wrongs: ['그림을 더 예쁘게 꾸미려고', '합계를 안 써도 되게 하려고'],
      hint: '수를 줄여 그리는 뜻을 봐요', explain: '큰 수를 적은 수의 그림으로 나타내려는 까닭이에요.'
    },
    {
      q: '마을별 학생 수 그림그래프로 모르는 것은?', answer: '학생들의 키와 몸무게',
      wrongs: ['어느 마을에 학생이 가장 많은지', '두 마을 학생 수의 차이'],
      hint: '그래프에 없는 것을 골라요', explain: '마을별 학생 수만 조사했으니 키와 몸무게는 모르는 내용이에요.'
    }
  ];

  var fallbackState = 246813579;
  function fallbackRng() {
    fallbackState = (fallbackState * 1664525 + 1013904223) % 4294967296;
    return fallbackState / 4294967296;
  }
  function pickRng(rng) { return typeof rng === 'function' ? rng : fallbackRng; }
  function randInt(lo, hi, rng) {
    var r = pickRng(rng)();
    if (r < 0) r = 0;
    if (r >= 1) r = 0.999999999999;
    return lo + Math.floor(r * (hi - lo + 1));
  }
  function pickOne(arr, rng) { return arr[randInt(0, arr.length - 1, rng)]; }
  function shuffle(arr, rng) {
    var out = arr.slice(), i, j, tmp;
    for (i = out.length - 1; i > 0; i--) {
      j = randInt(0, i, rng);
      tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  var DIGIT_BATCHIM = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
  var UNIT_SUFFIXES = [['상자', false], ['마리', false], ['그루', false], ['명', true], ['개', false]];
  var JOSA = {
    eul: ['을', '를'], gwa: ['과', '와'], i: ['이', '가'],
    eun: ['은', '는'], ieyo: ['이에요', '예요'], ro: ['으로', '로'], ira: ['이라', '라']
  };
  var NATIVE_ONES = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉'];
  var NATIVE_TENS = ['', '열', '스물', '서른', '마흔'];

  function nativeCount(n) {
    return n === 20 ? '스무' : NATIVE_TENS[Math.floor(n / 10)] + NATIVE_ONES[n % 10];
  }
  function hasBatchim(word) {
    var s = String(word || '').replace(/^\s+|\s+$/g, ''), i, suf, ch, code;
    for (i = 0; i < UNIT_SUFFIXES.length; i++) {
      suf = UNIT_SUFFIXES[i][0];
      if (s.length >= suf.length && s.slice(-suf.length) === suf) return UNIT_SUFFIXES[i][1];
    }
    ch = s.charAt(s.length - 1);
    if (/[0-9]/.test(ch)) return DIGIT_BATCHIM[ch];
    code = ch.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28 !== 0;
    return code >= 0x3131 && code <= 0x314e;
  }
  function josa(word, type) {
    var pair = JOSA[type] || JOSA.eul, s = String(word), b = hasBatchim(s);
    if (type === 'ro' && /[178]$/.test(s.replace(/^\s+|\s+$/g, ''))) b = false;
    return s + (b ? pair[0] : pair[1]);
  }
  function josaNum(n, type) {
    var t = type === 'iga' ? 'i' : (type === 'eunneun' ? 'eun' : (type === 'eulreul' ? 'eul' : type));
    return josa(String(Math.abs(n | 0)), t);
  }

  function speakText(text) {
    var s = text && typeof text === 'object'
      ? (text.fact ? text.fact + '. ' + text.question : text.question)
      : String(text || '');
    s = s.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]|[\u2600-\u27BF\u2B00-\u2BFF\uFE0F\u200D]/g, '');
    s = s.replace(/□/g, '빈칸').replace(/(^|\s)\?(?=\s|$|[은는이가을를에로과와])/g, '$1빈칸');
    s = s.replace(/(^|[^0-9])([1-9]|[1-4][0-9])\s*(명|개|마리|그루|상자)/g, function (_, pre, num, u) {
      return pre + nativeCount(Number(num)) + ' ' + u;
    });
    return s.replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
  }

  function split(value, units) {
    var u = units || [10, 1];
    return [Math.floor(value / u[0]), Math.floor((value % u[0]) / u[1])];
  }
  function iconCount(val, units) { var sp = split(val, units); return sp[0] + sp[1]; }

  function validValues(vals, units, needTrap) {
    var i, j, zeros = 0, total = 0, sp, maxIdx = 0, minIdx = 0, hasHighIcon = false, hasLowIcon = false;
    for (i = 0; i < vals.length; i++) {
      sp = split(vals[i], units);
      if (sp[0] < 1 || sp[1] < 0 || sp[1] > 6) return false;
      if (sp[1] === 0) zeros++;
      total += vals[i];
      for (j = i + 1; j < vals.length; j++) if (vals[i] === vals[j]) return false;
      if (vals[i] > vals[maxIdx]) maxIdx = i;
      if (vals[i] < vals[minIdx]) minIdx = i;
    }
    if (zeros > 1 || (units[0] === 100 && total >= 1000)) return false;
    if (needTrap) {
      var maxIc = iconCount(vals[maxIdx], units), minIc = iconCount(vals[minIdx], units);
      for (i = 0; i < vals.length; i++) {
        if (i !== maxIdx && iconCount(vals[i], units) > maxIc) hasHighIcon = true;
        if (i !== minIdx && iconCount(vals[i], units) < minIc) hasLowIcon = true;
      }
      if (!hasHighIcon || !hasLowIcon) return false;
    }
    return true;
  }

  function pickTopic(r, opts) {
    var pool = [], i;
    if (opts && opts.topic) return opts.topic;
    if (opts && opts.units) {
      for (i = 0; i < TOPICS.length; i++) if (TOPICS[i].units[0] === opts.units[0]) pool.push(TOPICS[i]);
    }
    return pickOne(pool.length ? pool : TOPICS, r);
  }

  function makeData(rng, opts) {
    var r = pickRng(rng), o = opts || {}, topic = pickTopic(r, o);
    var units = (o.units ? o.units : topic.units).slice(), names = shuffle(topic.names, r).slice(0, 4);
    var vals = null, t, i, cand, big, small, rows = [];
    for (t = 0; t < MAX_TRIES; t++) {
      cand = [];
      for (i = 0; i < 4; i++) {
        big = randInt(1, units[0] === 100 ? 3 : 4, r);
        small = randInt(0, 6, r);
        if (units[0] === 10 && big === 4 && small > 6) small = 6;
        if (units[0] === 100 && big === 3 && small > 5) small = 5;
        cand.push(big * units[0] + small * units[1]);
      }
      if (validValues(cand, units, !!o.trap)) { vals = cand; break; }
    }
    if (!vals) {
      vals = units[0] === 100
        ? (o.trap ? [300, 260, 150, 210] : [140, 230, 310, 120])
        : (o.trap ? [30, 26, 15, 21] : [14, 23, 35, 42]);
    }
    for (i = 0; i < 4; i++) rows.push({ name: names[i], value: vals[i] });
    return { topic: topic, title: topic.title, rows: rows, units: units, unit: topic.unit, icon: topic.icon };
  }

  function cloneGraph(d, extra) {
    var g = { title: d.title, rows: d.rows, unit: d.unit, icon: d.icon, units: d.units };
    if (extra) {
      if (extra.blankRow !== undefined) g.blankRow = extra.blankRow;
      if (extra.highlight !== undefined) g.highlight = extra.highlight;
      if (extra.onlyRow !== undefined) g.onlyRow = extra.onlyRow;
    }
    return g;
  }

  function buildTable(d, blankIdx) {
    var kinds = [], values = [], i, stem = d.topic.title.replace(/^.+별\s*/, '');
    for (i = 0; i < d.rows.length; i++) { kinds.push({ label: d.rows[i].name }); values.push(d.rows[i].value); }
    var tbl = { head: d.topic.place, rowHead: stem + '(' + d.unit + ')', kinds: kinds, values: values, noTotal: true };
    if (blankIdx !== undefined) tbl.blank = blankIdx;
    return tbl;
  }

  function finishProblem(obj) {
    if (obj.fact === undefined) obj.fact = '';
    obj.speak = speakText(obj.fact ? obj.fact + '. ' + obj.question : obj.question);
    return obj;
  }

  function extremeIdx(rows, wantMax) {
    var idx = 0, i;
    for (i = 1; i < rows.length; i++) {
      if (wantMax ? rows[i].value > rows[idx].value : rows[i].value < rows[idx].value) idx = i;
    }
    return idx;
  }

  function pickRowMatching(d, r, minSmall, diffBigSmall) {
    var cands = [], i, sp;
    for (i = 0; i < d.rows.length; i++) {
      sp = split(d.rows[i].value, d.units);
      if (sp[1] >= minSmall && (!diffBigSmall || sp[0] !== sp[1])) cands.push(i);
    }
    return cands.length ? pickOne(cands, r) : -1;
  }

  function ensureDataFor(r, units, trap, minSmall, diffBigSmall) {
    var t, d, idx;
    for (t = 0; t < MAX_TRIES; t++) {
      d = makeData(r, { units: units, trap: trap });
      idx = pickRowMatching(d, r, minSmall, diffBigSmall);
      if (idx >= 0) return { data: d, idx: idx };
    }
    return { data: makeData(r, { units: units, trap: trap }), idx: 0 };
  }

  function pickOrEnsure(d, r, minSmall) {
    if (!d) return ensureDataFor(r, null, false, minSmall, true);
    var idx = pickRowMatching(d, r, minSmall, true);
    return idx >= 0 ? { data: d, idx: idx } : ensureDataFor(r, d.units, false, minSmall, true);
  }

  function pickOrRandRow(d, r) {
    var idx = pickRowMatching(d, r, 1, true);
    return idx < 0 ? randInt(0, 3, r) : idx;
  }

  function itemSubject(d) {
    var stem = d.topic.title.replace(/^.+별\s*/, '').replace(/\s*수$/, '');
    if (stem === '판 빵') return '빵';
    return stem === '모은 빈 병' ? '빈 병' : stem;
  }

  function makeProblem(kind, rng, data) {
    var r = pickRng(rng), d = data, idx, row, sp, u0, u1, ans, fact, q, ex, total, i, res;
    if (kind === 'pg-icons') {
      if (!d || d.units[0] !== 10) { res = ensureDataFor(r, [10, 1], false, 1, true); d = res.data; idx = res.idx; }
      else idx = pickOrRandRow(d, r);
      row = d.rows[idx]; sp = split(row.value, d.units); u0 = d.units[0]; u1 = d.units[1];
      ans = row.value + d.unit;
      fact = '큰 그림은 ' + u0 + d.unit + ', 작은 그림은 ' + u1 + d.unit;
      q = josa(row.name + ' ' + d.topic.place, 'eun') + ' 몇 ' + d.unit + '일까요?';
      ex = '큰 그림 ' + sp[0] + '개는 ' + (sp[0] * u0) + d.unit + ', 작은 그림 ' + sp[1] + '개는 ' +
        josa((sp[1] * u1) + d.unit, 'ira') + ' ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx,
        fact: fact, question: q, answerText: ans, explain: ex, graph: cloneGraph(d, { onlyRow: idx })
      });
    }
    if (kind === 'pg-read' || kind === 'pg-read-100') {
      var want100 = kind === 'pg-read-100';
      if (!d || d.units[0] !== (want100 ? 100 : 10)) d = makeData(r, { units: want100 ? [100, 10] : [10, 1] });
      idx = pickOrRandRow(d, r); row = d.rows[idx]; sp = split(row.value, d.units); u0 = d.units[0]; u1 = d.units[1];
      ans = row.value + d.unit;
      q = josa(row.name + ' ' + d.topic.place, 'eun') + (want100 ? ' 몇 ' + d.unit + '?' : ' 몇 ' + d.unit + '일까요?');
      ex = '큰 그림 ' + sp[0] + '개는 ' + josa(sp[1] > 0 ? (sp[0] * u0) + d.unit + ', 작은 그림 ' + sp[1] + '개는 ' +
        (sp[1] * u1) + d.unit : (sp[0] * u0) + d.unit, 'ira') + ' ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx,
        fact: '', question: q, answerText: ans, explain: ex, graph: cloneGraph(d)
      });
    }
    if (kind === 'pg-most') {
      if (!d) d = makeData(r, { units: [10, 1], trap: true });
      var wantMax = randInt(0, 1, r) === 0;
      idx = extremeIdx(d.rows, wantMax); ans = d.rows[idx].name;
      q = josa(itemSubject(d), 'i') + ' 가장 ' + (wantMax ? '많은' : '적은') + ' ' + josa(d.topic.place, 'eun') + '?';
      ex = '가장 ' + (wantMax ? '많은 ' : '적은 ') + d.rows[idx].value + d.unit + '인 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx, wantMax: wantMax,
        fact: '', question: q, answerText: ans, explain: ex, graph: cloneGraph(d)
      });
    }
    if (kind === 'pg-diff') {
      if (!d) d = makeData(r, { units: [10, 1], trap: true });
      var pairs = [], a, b, j;
      for (i = 0; i < 4; i++) for (j = 0; j < 4; j++) if (d.rows[i].value > d.rows[j].value) pairs.push([i, j]);
      var pair = pickOne(pairs, r); a = pair[0]; b = pair[1];
      ans = (d.rows[a].value - d.rows[b].value) + d.unit;
      q = josa(d.rows[a].name, 'eun') + ' ' + d.rows[b].name + '보다 몇 ' + d.unit + ' 더 많을까요?';
      ex = d.rows[a].value + d.unit + '에서 ' + josa(d.rows[b].value + d.unit, 'eul') + ' 빼면 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, a: a, b: b,
        fact: '', question: q, answerText: ans, explain: ex, graph: cloneGraph(d)
      });
    }
    if (kind === 'pg-total') {
      if (!d || d.units[0] !== 10) d = makeData(r, { units: [10, 1], trap: true });
      total = 0; for (i = 0; i < 4; i++) total += d.rows[i].value;
      ans = total + d.unit;
      q = '네 ' + d.topic.place + ' ' + josa(itemSubject(d), 'eun') + ' 모두 몇 ' + d.unit + '?';
      ex = '네 ' + d.topic.place + '의 수를 모두 더하면 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, total: total,
        fact: '', question: q, answerText: ans, explain: ex, graph: cloneGraph(d)
      });
    }
    if (kind === 'pg-draw') {
      if (!d) d = makeData(r, { units: [10, 1] });
      idx = randInt(0, 3, r); row = d.rows[idx]; sp = split(row.value, d.units); ans = row.value + d.unit;
      fact = '표를 보고 그림그래프를 그려요'; q = josa(row.name + ' ' + d.topic.place, 'eul') + ' 그려요';
      ex = josa(ans, 'eun') + ' 큰 그림 ' + sp[0] + '개' + (sp[1] > 0 ? ', 작은 그림 ' + sp[1] + '개' : '') + '예요.';
      return finishProblem({
        kind: kind, mode: 'draw', data: d, target: idx,
        fact: fact, question: q, answerText: ans, explain: ex,
        graph: cloneGraph(d, { blankRow: idx }), table: buildTable(d)
      });
    }
    if (kind === 'pg-draw-pick') {
      res = pickOrEnsure(d, r, 1); d = res.data; idx = res.idx;
      row = d.rows[idx]; sp = split(row.value, d.units);
      ans = '큰 그림 ' + sp[0] + '개, 작은 그림 ' + sp[1] + '개';
      fact = '큰 그림은 ' + d.units[0] + d.unit + ', 작은 그림은 ' + d.units[1] + d.unit;
      q = josa(row.value + d.unit, 'eul') + ' 그림으로 나타내면?';
      ex = josa(row.value + d.unit, 'eun') + ' ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx,
        fact: fact, question: q, answerText: ans, explain: ex, graph: cloneGraph(d, { onlyRow: idx, blankRow: idx })
      });
    }
    if (kind === 'pg-to-table') {
      if (!d) d = makeData(r);
      idx = pickOrRandRow(d, r); row = d.rows[idx]; ans = row.value + d.unit;
      q = '표의 빈칸에 알맞은 수는?';
      ex = row.name + ' 그림이 나타내는 수가 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx,
        fact: '', question: q, answerText: ans, explain: ex, graph: cloneGraph(d), table: buildTable(d, idx)
      });
    }
    if (kind === 'pg-missing') {
      if (!d || d.units[0] !== 10) d = makeData(r, { units: [10, 1] });
      idx = randInt(0, 3, r); row = d.rows[idx]; total = 0;
      for (i = 0; i < 4; i++) total += d.rows[i].value;
      ans = row.value + d.unit;
      fact = '네 ' + josa(d.topic.place, 'eun') + ' 모두 ' + total + d.unit;
      q = josa(row.name + ' ' + d.topic.place, 'eun') + ' 몇 ' + d.unit + '일까요?';
      ex = total + d.unit + '에서 나머지 셋을 빼면 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx, total: total,
        fact: fact, question: q, answerText: ans, explain: ex, graph: cloneGraph(d, { blankRow: idx })
      });
    }
    if (kind === 'pg-units') {
      res = pickOrEnsure(d, r, 2); d = res.data; idx = res.idx;
      row = d.rows[idx]; sp = split(row.value, d.units); u0 = d.units[0]; u1 = d.units[1];
      ans = sp[0] + '개';
      fact = '큰 그림 ' + u0 + d.unit + ', 작은 그림 ' + u1 + d.unit;
      q = josa(row.value + d.unit, 'eul') + ' 나타낼 때 큰 그림은 몇 개?';
      ex = josa(row.value + d.unit, 'eun') + ' ' + u0 + d.unit + '짜리 큰 그림 ' +
        josa(sp[0] + '개', 'ira') + ' ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx,
        fact: fact, question: q, answerText: ans, explain: ex, graph: cloneGraph(d, { onlyRow: idx, blankRow: idx })
      });
    }
    if (kind === 'pg-decide') {
      if (!d) d = makeData(r, { trap: true });
      var sc = d.topic.scene; idx = extremeIdx(d.rows, sc.pick === 'max'); ans = d.rows[idx].name;
      ex = '가장 ' + (sc.pick === 'max' ? '많은' : '적은') + ' ' + d.rows[idx].value + d.unit + '인 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, target: idx,
        fact: sc.fact, question: sc.question, answerText: ans, explain: ex, graph: cloneGraph(d)
      });
    }
    if (kind === 'pg-compare-sum') {
      if (!d || d.units[0] !== 10) d = makeData(r, { units: [10, 1] });
      var ia = randInt(0, 3, r), ib = (ia + randInt(1, 3, r)) % 4;
      ans = (d.rows[ia].value + d.rows[ib].value) + d.unit;
      q = josa(d.rows[ia].name, 'gwa') + ' ' + josa(d.rows[ib].name, 'eul') + ' 합하면 몇 ' + d.unit + '?';
      ex = josa(d.rows[ia].value + d.unit, 'gwa') + ' ' + josa(d.rows[ib].value + d.unit, 'eul') + ' 더하면 ' + josa(ans, 'ieyo') + '.';
      return finishProblem({
        kind: kind, mode: 'pick', data: d, a: ia, b: ib,
        fact: '', question: q, answerText: ans, explain: ex, graph: cloneGraph(d)
      });
    }
    if (kind === 'pg-why') {
      var item = pickOne(WHY_POOL, r);
      return finishProblem({
        kind: kind, mode: 'pick', data: null, whyItem: item,
        fact: '', question: item.q, answerText: item.answer, explain: item.explain, graph: null
      });
    }
    throw new Error('알 수 없는 문제 종류: ' + kind);
  }

  function makeCollector(ansVal, unit, opts) {
    var out = [], used = {}, o = opts || {};
    used[ansVal] = true;
    function pushVal(v, mistake) {
      if (out.length >= 2 || v < 1 || used[v] || (o.min100 && v < 100)) return;
      used[v] = true;
      out.push({ text: v + unit, mistake: mistake });
    }
    function fill(deltas, mistake) {
      for (var i = 0; i < deltas.length && out.length < 2; i++) pushVal(ansVal + deltas[i], mistake || 'count-slip');
    }
    return { out: out, pushVal: pushVal, fill: fill };
  }

  function wrongChoices(p, rng) {
    var r = pickRng(rng), half = randInt(0, 1, r) === 0, k = p.kind, d = p.data, out = [], i;
    if (k === 'pg-why') return p.whyItem.wrongs.map(function (w) { return { text: w, mistake: 'why' }; });
    if (k === 'pg-most' || k === 'pg-decide') {
      var wantMax = k === 'pg-most' ? p.wantMax : (d.topic.scene.pick === 'max');
      var oppIdx = extremeIdx(d.rows, !wantMax), trapIdx = -1, bestIc = iconCount(d.rows[p.target].value, d.units);
      for (i = 0; i < 4; i++) {
        var ic = iconCount(d.rows[i].value, d.units);
        if (i !== p.target && (wantMax ? ic > bestIc : ic < bestIc)) { bestIc = ic; trapIdx = i; }
      }
      var usedName = {}; usedName[p.answerText] = true;
      if (trapIdx >= 0 && !usedName[d.rows[trapIdx].name]) {
        usedName[d.rows[trapIdx].name] = true;
        out.push({ text: d.rows[trapIdx].name, mistake: 'count-icons' });
      }
      if (!usedName[d.rows[oppIdx].name]) {
        usedName[d.rows[oppIdx].name] = true;
        out.push({ text: d.rows[oppIdx].name, mistake: 'most-least-swap' });
      }
      for (i = 0; i < 4 && out.length < 2; i++) {
        if (!usedName[d.rows[i].name]) {
          usedName[d.rows[i].name] = true;
          out.push({ text: d.rows[i].name, mistake: 'count-icons' });
        }
      }
      return out;
    }
    var u = d.units, u0 = u[0], u1 = u[1];
    if (k === 'pg-draw-pick') {
      var sp0 = split(d.rows[p.target].value, u), b = sp0[0], s = sp0[1], usedV = {};
      usedV[d.rows[p.target].value] = true;
      function pushDraw(ca, cb, m) {
        var v = ca * u0 + cb * u1;
        if (out.length >= 2 || ca < 1 || cb < 0 || cb > 9 || usedV[v]) return;
        usedV[v] = true;
        out.push({ text: '큰 그림 ' + ca + '개, 작은 그림 ' + cb + '개', mistake: m });
      }
      pushDraw(s, b, 'swap-units');
      if (half) pushDraw(b, s < 9 && randInt(0, 1, r) === 0 ? s + 1 : s - 1, 'count-slip');
      else {
        var bCand = b > 1 && randInt(0, 1, r) === 0 ? b - 1 : b + 1;
        if (bCand * u0 + s * u1 === s * u0 + b * u1) bCand = bCand > b ? Math.max(1, b - 1) : b + 1;
        pushDraw(bCand, s, 'big-slip');
      }
      var pairs = [[b, s + 1], [b, s - 1], [b + 1, s], [b - 1, s], [b + 1, s + 1], [b, s + 2]];
      for (i = 0; i < pairs.length && out.length < 2; i++) pushDraw(pairs[i][0], pairs[i][1], 'count-slip');
      return out;
    }
    if (k === 'pg-units') {
      var spU = split(d.rows[p.target].value, u), colU = makeCollector(spU[0], '개');
      colU.pushVal(spU[1], 'swap-units');
      if (half) colU.pushVal(d.rows[p.target].value, 'value-as-count');
      else colU.pushVal(spU[0] > 1 && randInt(0, 1, r) === 0 ? spU[0] - 1 : spU[0] + 1, 'count-slip');
      colU.fill([1, -1, 2, -2, 3, -3]);
      return colU.out;
    }
    var val, sp, col;
    if (k === 'pg-icons' || k === 'pg-read' || k === 'pg-to-table') {
      val = d.rows[p.target].value; sp = split(val, u); col = makeCollector(val, d.unit);
      col.pushVal(sp[0] + sp[1], 'count-icons');
      if (half && sp[1] >= 1 && sp[0] !== sp[1]) col.pushVal(sp[1] * u0 + sp[0] * u1, 'swap-units');
      else col.pushVal(val + (u0 === 100 ? (half ? 10 : -10) : (randInt(0, 1, r) === 0 ? 1 : 10)), 'count-slip');
      col.fill(u0 === 100 ? [10, -10, 100, -100] : [1, 10, -1, -10, 2, -2]);
      return col.out;
    }
    if (k === 'pg-read-100') {
      val = d.rows[p.target].value; sp = split(val, u); col = makeCollector(val, d.unit);
      if (sp[1] >= 1 && sp[0] !== sp[1] && half) {
        col.pushVal(sp[1] * 100 + sp[0] * 10, 'swap-units');
        if (randInt(0, 1, r) === 0) col.pushVal(sp[0] * 10 + sp[1], 'one-unit');
        else col.pushVal(val + (val >= 200 ? -10 : 10), 'count-slip');
      } else {
        col.pushVal(sp[0] + sp[1], 'count-icons');
        col.pushVal(val + (randInt(0, 1, r) === 0 ? 10 : -10), 'count-slip');
      }
      col.fill([10, -10, 100, -100, 20, -20]);
      return col.out;
    }
    if (k === 'pg-diff') {
      var va = d.rows[p.a].value, vb = d.rows[p.b].value, diff = va - vb;
      var icDiff = Math.abs(iconCount(va, u) - iconCount(vb, u));
      col = makeCollector(diff, d.unit); col.pushVal(va + vb, 'add-instead');
      if (half && icDiff >= 1 && icDiff !== diff) col.pushVal(icDiff, 'icon-diff');
      else col.pushVal(diff + (diff > 10 && randInt(0, 1, r) === 0 ? -10 : 10), 'count-slip');
      col.fill([1, -1, 10, -10, 2, -2]);
      return col.out;
    }
    if (k === 'pg-total') {
      col = makeCollector(p.total, d.unit);
      col.pushVal(p.total - d.rows[randInt(0, 3, r)].value, 'skip-one');
      if (half) col.pushVal(p.total + d.rows[randInt(0, 3, r)].value, 'double-one');
      else col.pushVal(p.total - 10, 'count-slip');
      col.fill([10, -10, 1, -1, 2, -2]);
      return col.out;
    }
    if (k === 'pg-compare-sum') {
      var sa = d.rows[p.a].value, sb = d.rows[p.b].value, sum = sa + sb;
      col = makeCollector(sum, d.unit);
      col.pushVal(iconCount(sa, u) + iconCount(sb, u), 'count-icons');
      col.pushVal(sum + (half ? (sum > 10 ? -10 : 10) : (randInt(0, 1, r) === 0 ? 1 : -1)), 'count-slip');
      col.fill([10, -10, 1, -1, 2, -2]);
      return col.out;
    }
    if (k === 'pg-missing') {
      val = d.rows[p.target].value;
      var others = [], oi, dropIdx, twoSum = 0;
      for (oi = 0; oi < 4; oi++) if (oi !== p.target) others.push(d.rows[oi].value);
      dropIdx = randInt(0, 2, r);
      for (oi = 0; oi < 3; oi++) if (oi !== dropIdx) twoSum += others[oi];
      col = makeCollector(val, d.unit);
      col.pushVal(p.total - twoSum, 'total-as');
      col.pushVal(val + (half && val > 10 ? -10 : (randInt(0, 1, r) === 0 ? 10 : 1)), 'count-slip');
      col.fill([10, -10, 1, -1, 2, -2]);
      return col.out;
    }
    return out;
  }

  function hintFor(mistake, p) {
    if (mistake === 'why' && p && p.whyItem) return p.whyItem.hint;
    if (p && p.kind === 'pg-decide' && (mistake === 'count-icons' || mistake === 'most-least-swap')) {
      return p.data && p.data.topic && p.data.topic.scene && p.data.topic.scene.pick === 'min'
        ? '가장 적은 곳을 찾아요' : '가장 많은 곳을 찾아요';
    }
    if (mistake === 'count-icons' && p && p.data && p.data.units && p.data.units[0] === 100) {
      return '큰 그림은 100이에요';
    }
    return HINTS[mistake] || '다시 생각해 봐요';
  }

  function keyOf(p) { return (p.question || '') + '|' + (p.fact || ''); }
  function makeUnique(kind, seen, r, dataArg) {
    var i, p, k;
    for (i = 0; i < MAX_TRIES; i++) {
      p = makeProblem(kind, r, dataArg); k = keyOf(p);
      if (!seen[k]) { seen[k] = true; return p; }
    }
    p = makeProblem(kind, r, dataArg); seen[keyOf(p)] = true;
    return p;
  }

  function makeRound(lab, rng) {
    var r = pickRng(rng), out = [], seen = {}, d2, list, i;
    if (lab === 3) {
      out.push(makeUnique('pg-draw', seen, r, makeData(r, { units: [10, 1] })));
      out.push(makeUnique('pg-draw', seen, r, makeData(r, { units: [100, 10] })));
      out.push(makeUnique('pg-draw-pick', seen, r));
      return out;
    }
    d2 = lab === 2 ? makeData(r, { units: [10, 1], trap: true }) : undefined;
    list = LAB_KINDS[lab] || LAB_KINDS[5];
    for (i = 0; i < list.length; i++) out.push(makeUnique(list[i], seen, r, d2));
    return out;
  }

  function tryBingo(d, r) {
    var problems = [], usedAns = {}, cands = [], i, j, call, ans, total = 0;
    for (i = 0; i < 4; i++) {
      call = josa(d.rows[i].name, 'eun') + ' 몇 ' + d.unit + '?';
      ans = d.rows[i].value + d.unit;
      if (usedAns[ans] || call.length > 25) return null;
      usedAns[ans] = true; total += d.rows[i].value;
      problems.push({ kind: 'bingo-count', call: call, speak: speakText(call), answerText: ans });
    }
    for (i = 0; i < 4; i++) {
      for (j = i + 1; j < 4; j++) {
        var big = d.rows[i].value > d.rows[j].value ? d.rows[i] : d.rows[j];
        var sml = d.rows[i].value > d.rows[j].value ? d.rows[j] : d.rows[i];
        cands.push({
          kind: 'bingo-diff', val: big.value - sml.value,
          call: josa(big.name, 'eun') + ' ' + sml.name + '보다 몇 ' + d.unit + ' 더?'
        });
        cands.push({
          kind: 'bingo-pair', val: d.rows[i].value + d.rows[j].value,
          call: josa(d.rows[i].name, 'gwa') + ' ' + josa(d.rows[j].name, 'eun') + ' 모두 몇 ' + d.unit + '?'
        });
      }
    }
    cands.push({ kind: 'bingo-total', val: total, call: '네 ' + josa(d.topic.place, 'eun') + ' 모두 몇 ' + d.unit + '?' });
    cands = shuffle(cands, r);
    for (i = 0; i < cands.length && problems.length < 9; i++) {
      ans = cands[i].val + d.unit;
      if (usedAns[ans] || cands[i].call.length > 25) continue;
      usedAns[ans] = true;
      problems.push({ kind: cands[i].kind, call: cands[i].call, speak: speakText(cands[i].call), answerText: ans });
    }
    return problems.length === 9 ? problems : null;
  }

  function makeBingo(rng) {
    var r = pickRng(rng), t, d, probs;
    for (t = 0; t < BINGO_TRIES; t++) {
      d = makeData(r, { units: [10, 1] }); probs = tryBingo(d, r);
      if (probs) return { data: d, problems: probs };
    }
    d = {
      topic: TOPICS[0], title: TOPICS[0].title,
      rows: [
        { name: '해님', value: 11 }, { name: '달빛', value: 23 },
        { name: '별빛', value: 35 }, { name: '구름', value: 42 }
      ],
      units: [10, 1], unit: '명', icon: '🧒'
    };
    return { data: d, problems: tryBingo(d, r) || [] };
  }

  global.PicGraphCore = {
    TOPICS: TOPICS, LAB_KINDS: LAB_KINDS, KIND_ORDER: KIND_ORDER, HINTS: HINTS, WHY_POOL: WHY_POOL,
    randInt: randInt, josa: josa, josaNum: josaNum, speakText: speakText, split: split,
    makeData: makeData, makeProblem: makeProblem, wrongChoices: wrongChoices,
    hintFor: hintFor, makeRound: makeRound, makeBingo: makeBingo
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = global.PicGraphCore;
})(typeof window !== 'undefined' ? window : globalThis);
