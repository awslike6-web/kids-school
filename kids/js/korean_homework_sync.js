// 🎒 방학숙제 진행도 함께 보기 — 전역 KoreanHomeworkSync (docs/homework_sync_spec.md §A)
// 기기 기록과 노션 「숙제기록」 칸을 합친다. 아이는 읽고 쓰고, 부모는 읽기만 한다.
// 칸 형식: {"v":1,"r":{"5-1#2":["261227","261228",1,"261227"]}} = 배운 날, 숙제 책 한 날, 보석 받음, 낱말 익힌 날(없으면 뺀다)
(function (global) {
  'use strict';

  var PROP = '숙제기록';

  // '[방학숙제 5-1] 2회. …' → '5-1#2'
  function codeOf(unit) {
    var m = /^\[방학숙제 (\d-\d)\] (\d+)회\./.exec(String(unit));
    return m ? m[1] + '#' + m[2] : '';
  }
  // 기기와 화면은 YYYY-MM-DD, 노션은 YYMMDD. 형식이 틀리면 없는 것으로 본다
  function shortDate(d) { return /^20\d\d-\d\d-\d\d$/.test(d || '') ? d.slice(2).replace(/-/g, '') : ''; }
  function longDate(d) { return /^\d{6}$/.test(d || '') ? '20' + d.slice(0, 2) + '-' + d.slice(2, 4) + '-' + d.slice(4) : ''; }
  function earlier(a, b) { return a && b ? (a < b ? a : b) : (a || b || ''); }

  // 기록 모양: { '<회차 열쇠>': { learn, paper, paid, words } }
  function merge(a, b) {
    var out = {};
    [a, b].forEach(function (side) {
      Object.keys(side || {}).forEach(function (code) {
        var r = side[code] || {};
        var was = out[code] || {};
        out[code] = { learn: earlier(was.learn, r.learn), paper: earlier(was.paper, r.paper), paid: Boolean(was.paid || r.paid), words: earlier(was.words, r.words) };
      });
    });
    return out;
  }
  function pack(rounds) {
    var r = {};
    Object.keys(rounds).sort(function (a, b) { return a.localeCompare(b, 'ko', { numeric: true }); }).forEach(function (code) {
      var x = rounds[code];
      if (!x.learn && !x.paper && !x.paid && !x.words) return;
      r[code] = [shortDate(x.learn), shortDate(x.paper), x.paid ? 1 : 0];
      if (shortDate(x.words)) r[code].push(shortDate(x.words));
    });
    return JSON.stringify({ v: 1, r: r });
  }
  // 읽을 수 없는 글이면 null (덮어쓰지 않고 기기에만 적는다)
  function parse(text) {
    if (!text) return {};
    var d;
    try { d = JSON.parse(text); } catch (e) { return null; }
    if (!d || d.v !== 1 || !d.r || typeof d.r !== 'object') return null;
    var out = {};
    Object.keys(d.r).forEach(function (code) {
      var x = d.r[code];
      if (/^\d-\d#\d+$/.test(code) && Array.isArray(x)) out[code] = { learn: longDate(x[0]), paper: longDate(x[1]), paid: x[2] === 1, words: longDate(x[3]) };
    });
    return out;
  }

  // create({ store, note }) → sync(units) → Promise<{ state: 'ok'|'local'|'fail', changed }>
  // 'local' = 칸이 없거나 읽을 수 없는 글(기기에만 적는다), 'fail' = 끊김(다음에 다시)
  function create(o) {
    var store = o.store;
    var note = o.note;
    var chain = Promise.resolve();

    async function once(units) {
      if (!note || !store.child) return { state: 'local', changed: false };
      var got;
      try { got = await note.read(); } catch (e) { return { state: 'fail', changed: false }; }
      var cloud = got.state === 'ok' ? parse(got.text) : null;
      if (!cloud) return { state: 'local', changed: false };
      var mine = {};
      var unitOf = {};
      units.forEach(function (unit) {
        var code = codeOf(unit);
        if (!code) return;
        unitOf[code] = unit;
        mine[code] = store.shared(unit);
      });
      var merged = merge(cloud, mine);
      var changed = false;
      Object.keys(cloud).forEach(function (code) {
        if (unitOf[code] && store.absorb(unitOf[code], merged[code])) changed = true;
      });
      var text = pack(merged);
      if (store.pays && text !== pack(cloud)) {
        try { await note.write(text); } catch (e) { return { state: 'fail', changed: changed }; }
      }
      return { state: 'ok', changed: changed };
    }

    // 한 줄로 세워 보낸다 (읽기 → 합치기 → 쓰기가 서로 엇갈리지 않게)
    return function sync(units) {
      chain = chain.then(function () { return once(units); }).catch(function () { return { state: 'fail', changed: false }; });
      return chain;
    };
  }

  function open(store) {
    var N = global.InventoryNote;
    return create({ store: store, note: N && store.child ? N.open({ child: store.child, prop: PROP }) : null });
  }

  global.KoreanHomeworkSync = { PROP: PROP, codeOf: codeOf, merge: merge, pack: pack, parse: parse, create: create, open: open };
})(typeof window !== 'undefined' ? window : globalThis);
