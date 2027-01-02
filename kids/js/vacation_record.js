// 🗓️ 방학 기록 — 전역 window.VacationRecord (docs/vacation_plan_spec.md §2)
// 아이가 방학에 끝낸 영어 칸·받아쓰기 회차·수학 관을 노션 「방학기록」 칸에 적는다. 노션이 원본이고 기기에는 못 올린 것만 남긴다.
// 칸 형식: {"v":1,"e":{"5-2#11":["261230","","",""]},"d":{"1-2#1":["261230"]},"m":{"n9":["261230",""]}}
(function (root) {
  'use strict';
  var PROP = '방학기록';
  var STAGE_CELL = { voca_pool: 0, stage2: 1, stage4: 2 }; // 단어 · 소리 · 문장 (3 = 독해나 코코)
  var STORY = 3;
  var MAX_CELL = 19;
  // ✍️ 혼자 풀기가 있는 민수 수학 관 (탐험관 열쇠: 관 번호). 통과한 날은 m.solo_<열쇠>에 적는다 (docs/math_solo_spec.md §4)
  var SOLO = { add3: 4, mul3: 6, divide3: 1, time2: 3, mul32: 5 };
  var SOLO_FROM = '270103'; // 이날 전에 연습을 마친 관은 ✅를 그대로 둔다

  // ----- 열쇠 -----
  // ('5-2', 'L11' | '11단원' | '5단원(심화)') → '5-2#11'. 그 밖의 단원은 빈 글자
  function codeOf(grade, unit) {
    var g = String(grade || '').trim();
    var m = /^L0*(\d+)$/i.exec(String(unit || '').trim()) || /^0*(\d+)단원/.exec(String(unit || '').trim());
    return m && /^(\d-\d|기초)$/.test(g) ? g + '#' + m[1] : '';
  }
  // '겨울방학 3회 (2. 낱말을 …)' → { n: 3, name: '2. 낱말을 …' } | null
  function roundOf(unit) {
    var m = /^겨울방학 (\d+)회(?:\s*\((.*)\))?\s*$/.exec(String(unit || '').trim());
    return m ? { n: Number(m[1]), name: m[2] || '' } : null;
  }
  function shortDay(ms) { return new Date(ms + 9 * 3600 * 1000).toISOString().slice(2, 10).replace(/-/g, ''); } // 한국 날짜 YYMMDD
  function isDay(d) { return typeof d === 'string' && /^\d{6}$/.test(d); }
  function okItem(x) {
    return Boolean(x) && /^[edm]$/.test(x.g) && typeof x.c === 'string' && x.c !== '' && x.c !== '__proto__' && x.i >= 0 && x.i <= MAX_CELL && x.i % 1 === 0;
  }

  // ----- 글 형식 -----
  // 빈 글이면 빈 기록, 읽을 수 없는 글이면 null (덮어쓰지 않는다)
  function parse(text) {
    if (!text || !String(text).trim()) return { v: 1 };
    var d;
    try { d = JSON.parse(text); } catch (e) { return null; }
    if (!d || d.v !== 1) return null;
    var broken = ['e', 'd', 'm'].some(function (g) { return d[g] !== undefined && (!d[g] || typeof d[g] !== 'object' || Array.isArray(d[g])); });
    return broken ? null : d;
  }
  function pack(rec) { return JSON.stringify(rec); }
  function cellsOf(rec, g, c) {
    var group = rec && rec[g];
    var row = group && Object.prototype.hasOwnProperty.call(group, c) ? group[c] : null;
    return Array.isArray(row) ? row : [];
  }
  function dayAt(rec, x) { var d = cellsOf(rec, x.g, x.c)[x.i]; return isDay(d) ? d : ''; }
  // 관 하나: 연습과 혼자 풀기를 합쳐 마쳤는지 본다. i = 관 번호 - 1
  function soloOf(rec, key, i) {
    var need = Object.prototype.hasOwnProperty.call(SOLO, key) && SOLO[key] === i + 1;
    var practice = dayAt(rec, { g: 'm', c: key, i: i });
    var solo = need && practice ? dayAt(rec, { g: 'm', c: 'solo_' + key, i: i }) : '';
    return { need: need, practice: practice, solo: solo, done: Boolean(practice) && (!need || Boolean(solo) || practice < SOLO_FROM), owed: need && Boolean(practice) && !solo };
  }
  function put(rec, x, day) {
    var row = cellsOf(rec, x.g, x.c).slice();
    while (row.length <= x.i) row.push('');
    row[x.i] = day;
    if (!rec[x.g]) rec[x.g] = {};
    rec[x.g][x.c] = row;
  }
  // 빈 칸에만 얹는다 (처음 마친 날이 남는다)
  function overlay(rec, items) {
    items.forEach(function (x) { if (okItem(x) && isDay(x.d) && !dayAt(rec, x)) put(rec, x, x.d); });
    return rec;
  }
  function same(a, b) { return a.g === b.g && a.c === b.c && a.i === b.i; }

  // ----- 한 아이의 기록 -----
  // create({ child, parent, storage, note, now, locks }) → { mark, sync, set, local }
  function create(o) {
    var CACHE = 'vacation_record_cache_' + o.child;
    var PENDING = 'vacation_record_pending_' + o.child;
    var memory = []; // 기기에 못 적을 때만 쓴다
    var chain = Promise.resolve();
    function get(k) { try { return o.storage ? o.storage.getItem(k) : null; } catch (e) { return null; } }
    function save(k, v) { try { o.storage.setItem(k, v); return true; } catch (e) { return false; } }
    // 고치기 직전마다 다시 읽는다 (다른 탭이 방금 넣은 것을 지우지 않게)
    function pending() {
      var list = null;
      try { list = JSON.parse(get(PENDING)); } catch (e) { list = null; }
      return (Array.isArray(list) ? list : []).concat(memory).filter(function (x) { return okItem(x) && isDay(x.d); });
    }
    function savePending(list) { memory = save(PENDING, JSON.stringify(list)) ? [] : list; }
    function dropPending(gone) { savePending(pending().filter(function (x) { return !gone.some(function (y) { return same(x, y); }); })); }
    function cached() { return parse(get(CACHE)) || { v: 1 }; }
    function local() { return overlay(cached(), pending()); }

    async function read() {
      var got = await o.note.read();
      return got.state === 'ok' ? parse(got.text) : null;
    }
    async function push() {
      if (!o.note) return { state: 'local', rec: local() };
      var rec;
      try {
        rec = await read();
        if (!rec) return { state: 'local', rec: local() };
        for (var turn = 0; turn < 2 && !o.parent && pending().length; turn += 1) {
          var list = pending();
          if (list.some(function (x) { return !dayAt(rec, x); })) {
            await o.note.write(pack(overlay(rec, list)));
            rec = await read(); // 다른 기기가 거의 같은 때 덮었을 수 있어 들어갔는지 본다
            if (!rec) return { state: 'local', rec: local() };
          }
          dropPending(list.filter(function (x) { return dayAt(rec, x); }));
        }
      } catch (e) { return { state: 'fail', rec: local() }; }
      save(CACHE, pack(rec));
      return { state: 'ok', rec: overlay(rec, o.parent ? [] : pending()) };
    }
    async function change(x, on) {
      if (!o.note) return { state: 'local', rec: local() };
      try {
        var rec = await read();
        if (!rec) return { state: 'local', rec: local() };
        // 연습을 끄면 혼자 풀기 통과도 함께 끈다 (다시 연습했을 때 옛 통과가 되살아나지 않게)
        var twin = { g: 'm', c: 'solo_' + x.c, i: x.i };
        var both = !on && x.g === 'm' && SOLO[x.c] === x.i + 1 && Boolean(dayAt(rec, twin));
        if (Boolean(dayAt(rec, x)) !== on || both) {
          put(rec, x, on ? shortDay(o.now()) : '');
          if (both) put(rec, twin, '');
          await o.note.write(pack(rec));
        }
        if (!on) dropPending([x, twin]);
        save(CACHE, pack(rec));
        return { state: 'ok', rec: rec };
      } catch (e) { return { state: 'fail', rec: local() }; }
    }
    // 읽기 → 고치기 → 쓰기가 엇갈리지 않게 한 줄로 (탭끼리는 navigator.locks)
    function queue(job) {
      chain = chain.then(function () { return o.locks ? o.locks.request('vacation_record_' + o.child, job) : job(); })
        .catch(function () { return { state: 'fail', rec: local() }; });
      return chain;
    }

    return {
      local: local,
      sync: function () { return queue(push); },
      // 아이가 마친 칸. 이미 있는 칸이면 쓰지 않는다. 기기에 있는 글은 낡았을 수 있어(부모가 그새 껐거나) 노션과 견준다.
      // known = true: 지난 일을 다시 알리는 것이라 기기에 이미 있으면 묻지도 않는다
      mark: function (items, known) {
        if (o.parent) return Promise.resolve(null);
        var have = known ? local() : { v: 1 };
        var today = shortDay(o.now());
        var fresh = items.filter(okItem).map(function (x) { return { g: x.g, c: x.c, i: x.i, d: isDay(x.d) ? x.d : today }; })
          .filter(function (x) { return !dayAt(have, x); });
        if (!fresh.length) return Promise.resolve(null);
        savePending(pending().concat(fresh));
        return queue(push);
      },
      set: function (x, on) { return o.parent && okItem(x) ? queue(function () { return change(x, Boolean(on)); }) : Promise.resolve(null); }
    };
  }

  // ----- 이 화면 -----
  var opened = {};
  function raw(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function currentChild() { return { son: 'minsu', daughter: 'minseo' }[raw('currentUser')] || ''; }
  function isParent() { return ['아빠', '엄마', '어른', 'admin'].indexOf(raw('currentUserName')) !== -1; }
  function openFor(child) {
    var parent = isParent();
    var key = child + (parent ? ':p' : '');
    if (!opened[key]) {
      var storage = null;
      try { storage = root.localStorage; } catch (e) { storage = null; }
      opened[key] = create({
        child: child, parent: parent, storage: storage, now: function () { return Date.now(); },
        note: root.InventoryNote ? root.InventoryNote.open({ child: child, prop: PROP }) : null,
        locks: (root.navigator && root.navigator.locks) || null
      });
    }
    return opened[key];
  }
  function mark(items, known) {
    var child = currentChild();
    return child ? openFor(child).mark(items, known) : Promise.resolve(null);
  }

  // 영어 한 판: 나온 기록의 단원이 모두 같을 때만. grade = 아이가 고른 학기
  function englishItem(records, stage, grade) {
    if (!Object.prototype.hasOwnProperty.call(STAGE_CELL, stage) || !records || !records.length) return null;
    var picked = records.every(function (r) { return r.grade === grade || (r.grades || []).indexOf(grade) !== -1; });
    var codes = records.map(function (r) { return codeOf(picked ? grade : r.grade, r.level); });
    var one = codes[0] && codes.every(function (c) { return c === codes[0]; });
    return one ? { g: 'e', c: codes[0], i: STAGE_CELL[stage] } : null;
  }
  function passageCode(p) {
    if (!p) return '';
    return codeOf((Array.isArray(p.grades) && p.grades[0]) || String(p.grade || '').split(',')[0], p.unit);
  }

  root.VacationRecord = {
    PROP: PROP, STORY: STORY, codeOf: codeOf, roundOf: roundOf, passageCode: passageCode, englishItem: englishItem,
    SOLO: SOLO, soloOf: soloOf,
    parse: parse, pack: pack, cellsOf: cellsOf, shortDay: shortDay, create: create,
    mark: mark,
    markEnglish: function (records, stage, grade) { var x = englishItem(records, stage, grade); return x ? mark([x]) : Promise.resolve(null); },
    markPassage: function (p) { var c = passageCode(p); return c ? mark([{ g: 'e', c: c, i: STORY }]) : Promise.resolve(null); },
    // list = [{ unit, grade, day: 'YYYY-MM-DD' }] 모두 통과한 받아쓰기 회차. 방학 회차만 적는다
    markDictation: function (list) {
      return mark(list.filter(function (x) { return roundOf(x.unit) && /^\d-\d$/.test(x.grade || ''); }).map(function (x) {
        return { g: 'd', c: x.grade + '#' + roundOf(x.unit).n, i: 0, d: String(x.day || '').slice(2).replace(/-/g, '') };
      }), true);
    },
    sync: function (child) { return openFor(child).sync(); },
    set: function (child, x, on) { return openFor(child).set(x, on); },
    local: function (child) { return openFor(child).local(); },
    isParent: isParent
  };
})(typeof window !== 'undefined' ? window : globalThis);
