// 🗓️ 로비 「방학 계획」 카드 — 전역 window.LobbyVacationPlan (docs/vacation_plan_spec.md §3)
// 국어·영어·수학에서 오늘 한 것, 다음에 할 것, 끝낸 수를 한눈에 보인다. 방학 시간표가 있는 동안만 뜬다.
(function (root) {
  'use strict';
  const HOMEWORK_TOTAL = 34; // 방학숙제 교재의 회차 수
  const TIMETABLE_KEY = 'MINMIN_TIMETABLE_STATIC_V1'; // lobby_today_path.js가 하루 한 번 받아 둔다
  const RETRY_MS = [3000, 8000, 20000];
  const CELL_NAMES = ['단어', '소리', '문장', '독해·코코'];
  const STEPS = ['words', 'sound', 'sentence', 'story'];
  // 민서 1학년 수학 탐험관: labs = 관 수 (tests/vacation-plan.test.mjs가 화면과 맞는지 본다)
  const MATH = [
    { key: 'n9', file: 'number9', name: '9까지의 수', labs: 7 },
    { key: 'shape11', file: 'shapes', name: '여러 가지 모양', labs: 6 },
    { key: 'as9', file: 'add_sub_nine', name: '덧셈과 뺄셈', labs: 7 },
    { key: 'cmp11', file: 'compare', name: '비교하기', labs: 7 },
    { key: 'n50', file: 'number50', name: '50까지의 수', labs: 4 },
    { key: 'n100', file: 'number100', name: '100까지의 수', labs: 7 },
    { key: 'cpa_add', file: 'addition_concept', name: '덧셈 탐험대', labs: 6 },
    { key: 'cpa_sub', file: 'subtraction_concept', name: '뺄셈 탐험대', labs: 5 },
    { key: 'clock', file: 'clock_rules', name: '시계와 규칙', labs: 4 }
  ];
  // 민수 수학 13개 순서표: 한 번에 관 하나 (tests/vacation-plan.test.mjs가 화면과 맞는지 본다)
  const MATH_MINSU = [
    { key: 'add3', file: 'add_sub_three', unit: '3-1 덧셈과 뺄셈', lab: 4, title: '받아내림 두 번' },
    { key: 'mul3', file: 'mul_by_one', unit: '3-1 곱셈', lab: 6, title: '생활 속 곱셈' },
    { key: 'divide3', file: 'division_concept', unit: '3-1 나눗셈', lab: 1, title: '똑같이 나누기' },
    { key: 'time2', file: 'time_clock', unit: '2-2 시각과 시간', lab: 3, title: '1시간은 60분' },
    { key: 'mul32', file: 'mul_three_two', unit: '3-2 곱셈', lab: 5, title: '몇십몇 × 몇십몇' },
    { key: 'div32', file: 'div_by_one', unit: '3-2 나눗셈', lab: 4, title: '내림이 있는 나눗셈' },
    { key: 'muldiv', file: 'multiply_divide', unit: '4-1 곱셈과 나눗셈', lab: 2, title: '× 두 자리 수' },
    { key: 'fracdec3', file: 'fractions_decimals', unit: '3-1 분수와 소수', lab: 1, title: '피자 분수' },
    { key: 'fracdec3', file: 'fractions_decimals', unit: '3-1 분수와 소수', lab: 2, title: '분수의 이름' },
    { key: 'frac32', file: 'fraction_group', unit: '3-2 분수', lab: 1, title: '묶음으로 분수 나타내기' },
    { key: 'frac32', file: 'fraction_group', unit: '3-2 분수', lab: 2, title: '분수만큼은 얼마' },
    { key: 'frac32', file: 'fraction_group', unit: '3-2 분수', lab: 4, title: '대분수' },
    { key: 'frac32', file: 'fraction_group', unit: '3-2 분수', lab: 5, title: '대분수 ↔ 가분수' }
  ];
  // 민수 「남는 날에 하기」: 13관과 따로 센다. 앱에서 먼저 배우고 종이 숙제의 그 쪽을 편다. paper = 수학 숙제 쪽
  const MATH_EXTRA = [
    { key: 'range52', file: 'ranges_estimation', unit: '5-2 수의 범위와 어림', lab: 2, title: '올림', paper: '1~2쪽' },
    { key: 'range52', file: 'ranges_estimation', unit: '5-2 수의 범위와 어림', lab: 3, title: '버림', paper: '3~4쪽' }
  ];
  const ENGLISH = 'kids/subjects/english/english.html';
  const KOREAN = 'kids/subjects/korean/korean.html';
  const V = () => root.VacationRecord;
  const NAMES = { minsu: '민수', minseo: '민서' };

  // ---------- 계산 (화면 없이 시험한다) ----------
  // 오늘이 방학이면 { left: 남은 날(오늘 포함) }, 아니면 null, 시간표를 모르면 undefined
  function season(rows, name, today) {
    if (!Array.isArray(rows) || !rows.length) return undefined;
    const ends = rows.filter(r => r.child === name && r.validFrom && r.validTo && r.validFrom <= today && today <= r.validTo).map(r => r.validTo).sort();
    if (!ends.length) return null;
    return { left: Math.round((Date.parse(ends[ends.length - 1]) - Date.parse(today)) / 86400000) + 1 };
  }

  // 묶음 하나 { code, need: [칸 번호], maybe: [있는지 모르는 칸] } → 지금 상태
  function stateOf(rec, g, item) {
    if (item.solo) { // 민수 수학의 혼자 풀기가 있는 관: 통과까지 해야 마친 것 (docs/math_solo_spec.md §6)
      const s = V().soloOf(rec, item.code, item.need[0]);
      const met = [s.practice, s.solo].filter(Boolean).sort();
      return { days: met, last: met[met.length - 1] || '', done: s.done, owed: s.owed };
    }
    const row = V().cellsOf(rec, g, item.code);
    const days = item.need.concat(item.maybe || []).map(i => row[i]).filter(Boolean).sort();
    return { days, last: days[days.length - 1] || '', done: item.need.length > 0 && item.need.every(i => row[i]) };
  }
  // 하다 만 것 중 최근 → 최근에 끝낸 것의 다음 → 골라 둔 것 → (first면) 첫째
  function nextOf(rec, g, items, pick, first) {
    const list = items.map((item, at) => ({ item, at, ...stateOf(rec, g, item) }));
    const open = list.filter(x => !x.done);
    if (!open.length) return null;
    const latest = arr => arr.reduce((a, b) => (!a || b.last >= a.last ? b : a), null);
    const half = latest(open.filter(x => x.last));
    if (half) return half.item;
    const ended = latest(list.filter(x => x.done));
    if (ended) return (open.find(x => x.at > ended.at) || open[0]).item;
    const chosen = open.find(x => x.item.code === pick);
    return chosen ? chosen.item : (first ? open[0].item : null);
  }
  function progress(rec, g, items, today) {
    const all = items.map(item => stateOf(rec, g, item));
    return { done: all.filter(x => x.done).length, total: items.length, today: all.some(x => x.days.includes(today)) };
  }

  // 어휘 기록 → 영어 단원들. passages가 null이면 지문 목록을 모르는 것 (민서는 단원 지문이 없어 늘 빈 목록)
  function englishUnits(voca, passages, name) {
    const units = new Map();
    const story = new Set((passages || []).map(p => V().passageCode(p)));
    voca.forEach(r => {
      if (![].concat(r.subject || []).includes('영어')) return;
      if (Array.isArray(r.target) && r.target.length && !r.target.some(t => String(t).includes(name))) return;
      const grades = (r.grades && r.grades.length ? r.grades : [r.grade]);
      grades.forEach(grade => {
        const code = V().codeOf(grade, r.level);
        if (!code) return;
        if (!units.has(code)) units.set(code, { code, grade, unit: String(r.level).trim(), words: false, sentence: false });
        const type = String(r.wordType || r.type || r.pos || '').trim();
        units.get(code)[type === '문장' ? 'sentence' : 'words'] = true;
      });
    });
    return [...units.values()].sort((a, b) => a.code.localeCompare(b.code, 'ko', { numeric: true })).map(u => {
      const need = [...(u.words ? [0, 1] : []), ...(u.sentence ? [2] : []), ...(story.has(u.code) ? [3] : [])];
      return { code: u.code, grade: u.grade, unit: u.unit, need, maybe: passages === null ? [3] : [],
        label: `${u.grade === '기초' ? '기초' : u.grade} ${u.code.split('#')[1]}단원` };
    });
  }
  function dictationRounds(voca, name) {
    const rounds = new Map();
    voca.forEach(r => {
      if (![].concat(r.subject || []).includes('받아쓰기')) return;
      if (Array.isArray(r.target) && r.target.length && !r.target.some(t => String(t).includes(name))) return;
      const round = V().roundOf(r.level);
      if (round) rounds.set(`${r.grade}#${round.n}`, { code: `${r.grade}#${round.n}`, unit: String(r.level).trim(), n: round.n, need: [0], label: `받아쓰기 ${round.n}회` });
    });
    return [...rounds.values()].sort((a, b) => a.n - b.n);
  }
  const mathItems = () => MATH.map(m => ({ code: m.key, need: Array.from({ length: m.labs }, (_, i) => i), label: m.name, href: `kids/subjects/math/${m.file}.html` }));
  const labItems = table => table.map((m, idx) => ({
    code: m.key, need: [m.lab - 1], solo: V().SOLO[m.key] === m.lab, n: idx + 1, lab: m.lab, unit: m.unit, title: m.title,
    label: `${m.unit} ${m.lab}관 · ${m.title}`, href: `kids/subjects/math/${m.file}.html?tab=${m.lab}`, paper: m.paper
  }));
  const minsuMathItems = () => labItems(MATH_MINSU);
  // 혼자 풀기 자리를 바로 여는 줄
  const soloItem = item => ({ ...item, label: `${item.label} · ✍️ 혼자 풀기`, href: `${item.href}&solo=1` });
  // 예전에 ✅가 켜졌지만 혼자 풀기는 아직인 관
  function soloLeft(child, rec) {
    if (child !== 'minsu') return [];
    return minsuMathItems().filter(item => { const s = stateOf(rec, 'm', item); return s.owed && s.done; }).map(soloItem);
  }
  // 남는 날에 하기: 오늘 표시(✅🌱)와 13관 수에는 넣지 않는다
  function extras(child, rec) {
    if (child !== 'minsu') return [];
    return labItems(MATH_EXTRA).map(item => ({ ...item, done: stateOf(rec, 'm', item).done }));
  }

  function homeworkRow(rounds, today) {
    const all = Object.values(rounds || {});
    const done = all.filter(r => r.learn && r.paper).length;
    const now = all.some(r => r.paper === today) ? 'done' : all.some(r => r.learn === today) ? 'half' : 'none';
    return { id: 'korean', name: '국어', mark: now, text: done >= HOMEWORK_TOTAL ? '방학숙제를 모두 마쳤어요!' : '방학숙제 하루 1회', done, total: HOMEWORK_TOTAL, unit: '회', href: 'kids/subjects/korean/homework.html' };
  }
  function unitRow(o) {
    const p = progress(o.rec, o.g, o.items, o.today);
    // single(민수 수학)은 차례로 밟는 순서표라, 건너뛰었거나 부모가 체크를 끈 관이 있으면 늘 그 맨 앞부터
    const first = o.single ? o.items.find(it => !stateOf(o.rec, o.g, it).done) || null : null;
    const next = o.single ? (first && stateOf(o.rec, o.g, first).owed ? soloItem(first) : first) : nextOf(o.rec, o.g, o.items, o.pick, o.first);
    // 수학 탐험관은 하루에 관 하나면 오늘 한 것으로 본다. single: 관 하나가 한 묶음(민수)이라 마친 날에는 다음 관을 「다음은」으로 알린다
    // 민수는 관을 마친 날만 ✅, 연습만 한 날은 🌱
    const todayDone = o.single ? o.items.some(it => { const s = stateOf(o.rec, o.g, it); return s.done && s.days.includes(o.today); }) : o.g === 'm' ? p.today : o.items.some(it => { const s = stateOf(o.rec, o.g, it); return s.done && s.last === o.today; });
    return { id: o.id, name: o.name, mark: todayDone ? 'done' : p.today ? 'half' : 'none', done: p.done, total: p.total, unit: o.unit, next,
      text: next ? (todayDone && (o.g !== 'm' || o.single) ? `다음은 ${next.label}` : next.label) : (p.total && p.done === p.total ? '모두 마쳤어요!' : o.empty) };
  }
  // d = { child, rec, homework, voca, passages, pick, today(YYYY-MM-DD) } → 줄 세 개
  function rows(d) {
    const short = d.today.slice(2).replace(/-/g, '');
    const name = NAMES[d.child];
    const minseo = d.child === 'minseo';
    const eng = englishUnits(d.voca, d.passages, name);
    const english = unitRow({ id: 'english', name: '영어', g: 'e', rec: d.rec, items: eng, today: short, pick: d.pick, first: minseo, unit: '단원', empty: eng.length ? '단원을 골라 시작해요' : '영어방 열기' });
    english.href = ENGLISH;
    if (english.next) {
      const row = V().cellsOf(d.rec, 'e', english.next.code);
      const cells = english.next.need.concat(english.next.maybe).sort();
      const step = cells.find(i => !row[i]);
      english.cells = cells.map(i => ({ name: CELL_NAMES[i], on: Boolean(row[i]) }));
      english.href = `${ENGLISH}?grade=${encodeURIComponent(english.next.grade)}&unit=${encodeURIComponent(english.next.unit)}&step=${STEPS[step === undefined ? 0 : step]}`;
    }
    if (!minseo) {
      const math = unitRow({ id: 'math', name: '수학', g: 'm', rec: d.rec, items: minsuMathItems(), today: short, first: true, single: true, unit: '관', empty: '' });
      math.href = math.next ? math.next.href : 'kids/subjects/math/math.html';
      return [homeworkRow(d.homework, d.today), english, math];
    }
    const rounds = dictationRounds(d.voca, name);
    const korean = unitRow({ id: 'korean', name: '국어', g: 'd', rec: d.rec, items: rounds, today: short, first: true, unit: '회', empty: '받아쓰기 열기' });
    korean.href = korean.next ? `${KOREAN}?dictation=${encodeURIComponent(korean.next.unit)}` : KOREAN;
    const math = unitRow({ id: 'math', name: '수학', g: 'm', rec: d.rec, items: mathItems(), today: short, first: true, unit: '곳', empty: '' });
    math.href = math.next ? math.next.href : 'kids/subjects/math/math.html';
    if (math.next) {
      const row = V().cellsOf(d.rec, 'm', math.next.code);
      math.text += ` · ${math.next.need.filter(i => row[i]).length}/${math.next.need.length}관`;
    }
    return [korean, english, math];
  }

  // ---------- 그리기 ----------
  const MARK = { done: ['✅', '오늘 했어요'], half: ['🌱', '오늘 조금 했어요'], none: ['⬜', '오늘은 아직이에요'], wait: ['⏳', '아직 정하지 않았어요'] };
  let active = '';
  let token = 0;
  let timer = null;
  let editing = false;
  let busy = false;
  let notice = '';
  let extraOpen = false; // 다시 그려도 펼친 채로 둔다
  const seen = {}; // 아이별로 이 화면에서 읽은 숙제기록·지문

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }
  function ensureStyle() {
    if (document.getElementById('vacation-plan-style')) return;
    const style = el('style');
    style.id = 'vacation-plan-style';
    style.textContent = `
      .vp-card{border-radius:20px;padding:12px;border:2px solid}
      .vp-head{display:flex;align-items:center;gap:8px;margin:0 2px 8px}
      .vp-head h2{font-size:1rem;font-weight:800;margin:0}
      .vp-left{margin-left:auto;font-size:.8rem;font-weight:800}
      .vp-row{display:flex;align-items:center;gap:10px;min-height:56px;padding:8px 10px;margin-top:6px;border-radius:14px;text-decoration:none;color:inherit}
      a.vp-row:active{opacity:.75}
      .vp-mark{font-size:1.25rem;flex:none}
      .vp-body{flex:1 1 auto;min-width:0}
      .vp-text{display:block;font-size:.95rem;font-weight:800;line-height:1.35;word-break:keep-all}
      .vp-cells{display:flex;flex-wrap:wrap;gap:4px 8px;margin-top:2px;font-size:.78rem;font-weight:700}
      .vp-cells .is-off{opacity:.6}
      .vp-count{flex:none;font-size:.8rem;font-weight:800;white-space:nowrap}
      .vp-edit-btn,.vp-toggle{min-height:44px;padding:6px 12px;border-radius:12px;border:2px solid;background:transparent;color:inherit;font-size:.85rem;font-weight:800;cursor:pointer}
      .vp-edit-btn{width:100%;margin-top:8px}
      .vp-group{margin-top:10px;font-size:.88rem;font-weight:800}
      .vp-item{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-top:6px;font-size:.82rem}
      .vp-item>span{flex:1 0 100%}
      .vp-toggle[aria-pressed=true]{background:#16a34a;border-color:#16a34a;color:#fff}
      .vp-note{margin:8px 2px 0;font-size:.8rem;font-weight:700}
      .vp-extra{margin-top:8px}
      .vp-extra summary{display:flex;align-items:center;gap:8px;min-height:44px;padding:6px 10px;font-size:.88rem;font-weight:800;cursor:pointer}
      .vp-extra summary::after{content:'▾'}
      .vp-extra[open] summary::after{content:'▴'}
      .vp-extra summary .vp-count{margin-left:auto}
      .vp-extra .vp-note{margin:2px 10px 0}
      .vp-sub{display:block;margin-top:2px;font-size:.8rem;font-weight:700}
      .vp-minsu{color:#e2e8f0;background:rgba(15,23,42,.85);border-color:rgba(34,211,238,.35)}
      .vp-minsu .vp-row{background:rgba(30,41,59,.85)}
      .vp-minsu .vp-left,.vp-minsu .vp-count{color:#67e8f9}
      .vp-minseo{color:#4b5563;background:#fff;border-color:#fbcfe8}
      .vp-minseo .vp-row{background:#fdf2f8}
      .vp-minseo .vp-left,.vp-minseo .vp-count{color:#be185d}
    `;
    document.head.appendChild(style);
  }
  function rowNode(r) {
    const node = el(r.href ? 'a' : 'div', 'vp-row');
    if (r.href) node.href = r.href;
    node.dataset.subject = r.id;
    const mark = el('span', 'vp-mark', MARK[r.mark][0]);
    mark.setAttribute('role', 'img');
    mark.setAttribute('aria-label', MARK[r.mark][1]);
    const body = el('span', 'vp-body');
    body.appendChild(el('span', 'vp-text', `${r.name} · ${r.text}`));
    if (r.cells) {
      const cells = el('span', 'vp-cells');
      r.cells.forEach(c => cells.appendChild(el('span', c.on ? '' : 'is-off', `${c.on ? '✅' : '⬜'} ${c.name}`)));
      body.appendChild(cells);
    }
    node.append(mark, body);
    if (r.total) node.appendChild(el('span', 'vp-count', `⭐ ${r.done}/${r.total}${r.unit}`));
    return node;
  }

  function extraNode(items) {
    const box = el('details', 'vp-extra');
    box.open = extraOpen;
    box.addEventListener('toggle', () => { extraOpen = box.open; });
    const head = el('summary', '', '🌤️ 남는 날에 하기');
    head.appendChild(el('span', 'vp-count', `⭐ ${items.filter(x => x.done).length}/${items.length}관`));
    box.append(head, el('p', 'vp-note', '오늘 할 것을 마치고 더 하고 싶은 날에만 해요.'));
    items.forEach(item => {
      const row = el('a', 'vp-row');
      row.href = item.href;
      const mark = el('span', 'vp-mark', item.done ? '✅' : '📘');
      mark.setAttribute('role', 'img');
      mark.setAttribute('aria-label', item.done ? '마쳤어요' : '앱에서 먼저 배워요');
      const body = el('span', 'vp-body');
      body.append(el('span', 'vp-text', `수학 · ${item.title}`),
        el('span', 'vp-sub', `${item.done ? '이제' : '마친 뒤'} 수학 숙제 ${item.paper} (소수 문제는 건너뛰어요)`));
      row.append(mark, body);
      box.appendChild(row);
    });
    return box;
  }

  // ✍️ 혼자 풀기가 남은 관: 앞에서부터 하나만 보여 준다
  function soloNode(items) {
    const row = el('a', 'vp-row vp-solo');
    row.href = items[0].href;
    const mark = el('span', 'vp-mark', '✍️');
    mark.setAttribute('aria-hidden', 'true');
    const body = el('span', 'vp-body');
    body.append(el('span', 'vp-text', `혼자 풀기 · ${items[0].unit} ${items[0].lab}관`), el('span', 'vp-sub', '보기 없이 세 문제, 내 힘으로 풀어 봐요'));
    row.append(mark, body, el('span', 'vp-count', `${items.length}곳`));
    return row;
  }

  // 부모만: 모든 칸을 켜고 끈다
  function editNode(child, d) {
    const box = el('div');
    const group = (title, g, items, nameOf) => {
      if (!items.length) return;
      box.appendChild(el('div', 'vp-group', title));
      let line = null; // 칸이 하나뿐인 묶음(받아쓰기 회차)은 한 줄에 이어 놓는다
      items.forEach(item => {
        if (!line || !nameOf.one) { line = el('div', 'vp-item'); box.appendChild(line); }
        if (!nameOf.one) line.appendChild(el('span', '', item.label));
        const row = V().cellsOf(d.rec, g, item.code);
        item.need.concat(item.maybe || []).sort((a, b) => a - b).forEach(i => {
          const on = Boolean(row[i]);
          const btn = el('button', 'vp-toggle', `${on ? '✅' : '⬜'} ${nameOf(i, item)}`);
          btn.type = 'button';
          btn.setAttribute('aria-pressed', String(on));
          btn.disabled = busy;
          btn.onclick = () => toggle(child, { g, c: item.code, i }, !on);
          line.appendChild(btn);
        });
      });
    };
    if (child === 'minseo') group('국어 받아쓰기', 'd', dictationRounds(d.voca, '민서'), Object.assign((i, item) => `${item.n}회`, { one: true }));
    else box.appendChild(el('p', 'vp-note', '국어는 방학숙제 화면의 기록을 그대로 보여 줘서 여기서는 고치지 않아요.'));
    group('영어', 'e', englishUnits(d.voca, d.passages, NAMES[child]), i => CELL_NAMES[i]);
    if (child === 'minseo') group('수학', 'm', mathItems(), i => `${i + 1}관`);
    else group('수학', 'm', minsuMathItems(), Object.assign((i, item) => `${item.n}. ${item.unit} ${item.lab}관 (${item.title})`, { one: true }));
    if (child === 'minsu') group('수학 · 혼자 풀기', 'm', minsuMathItems().filter(item => item.solo).map(item => ({ ...item, code: `solo_${item.code}`, solo: false })), Object.assign((i, item) => `${item.unit} ${item.lab}관 (${item.title})`, { one: true }));
    group('수학 · 남는 날에 하기', 'm', extras(child, d.rec), Object.assign((i, item) => `${item.unit} ${item.lab}관 (${item.title})`, { one: true }));
    return box;
  }
  async function toggle(child, x, on) {
    if (busy) return;
    busy = true;
    notice = '저장하고 있어요…';
    draw(child);
    const res = await V().set(child, x, on);
    busy = false;
    if (child === active) notice = res && res.state === 'ok' ? '' : '저장하지 못했어요. 인터넷을 확인하고 다시 눌러 주세요.';
    draw(active); // 저장하는 동안 다른 아이로 바꿨으면 그 카드의 단추를 푼다
  }

  function loadVoca(name) {
    if (typeof root._loadVocaFromCache !== 'function') return [];
    const db = (typeof APP_CONFIG !== 'undefined' && APP_CONFIG.VOCA_DB_ID) || '375a27115b688038b686d3994ee12919';
    return root._loadVocaFromCache('ALL', db) || root._loadVocaFromCache(name, db) || [];
  }
  function pickOf(child) {
    try {
      const p = JSON.parse(localStorage.getItem(`english_unit_pick_${child === 'minseo' ? 'daughter' : 'son'}`));
      return p ? V().codeOf(p.grade, p.unit) : '';
    } catch (e) { return ''; }
  }
  const todayLong = () => '20' + V().shortDay(Date.now()).replace(/(\d\d)(\d\d)(\d\d)/, '$1-$2-$3');
  function seasonNow(child) {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(TIMETABLE_KEY)); } catch (e) { saved = null; }
    return season(saved && saved.rows, NAMES[child], todayLong());
  }

  function draw(child) {
    if (child !== active) return;
    const box = document.getElementById(child === 'minseo' ? 'vacationPlanMinseo' : 'vacationPlanMinsu');
    if (!box) return;
    const now = seasonNow(child);
    if (!now) { box.hidden = true; box.replaceChildren(); return; }
    ensureStyle();
    const got = seen[child] || {};
    const d = { child, rec: V().local(child), homework: got.homework, voca: loadVoca(NAMES[child]), passages: child === 'minseo' ? [] : got.passages || null, pick: pickOf(child), today: todayLong() };
    const card = el('section', `vp-card vp-${child}`);
    card.setAttribute('aria-label', '방학 계획');
    const head = el('div', 'vp-head');
    head.append(el('h2', '', '🗓️ 방학 계획'), el('span', 'vp-left', now.left === 1 ? '방학 마지막 날' : `방학 ${now.left}일 남음`));
    card.appendChild(head);
    rows(d).forEach(r => card.appendChild(rowNode(r)));
    const left = soloLeft(child, d.rec);
    if (left.length) card.appendChild(soloNode(left));
    const more = extras(child, d.rec);
    if (more.length) card.appendChild(extraNode(more));
    if (V().isParent()) {
      const btn = el('button', 'vp-edit-btn', editing ? '✏️ 체크 고치기 닫기' : '✏️ 체크 고치기');
      btn.type = 'button';
      btn.onclick = () => { editing = !editing; notice = ''; draw(child); };
      card.appendChild(btn);
      if (notice) { const p = el('p', 'vp-note', notice); p.setAttribute('role', 'status'); card.appendChild(p); }
      if (editing) card.appendChild(editNode(child, d));
    }
    box.replaceChildren(card);
    box.hidden = false;
  }

  // ---------- 읽기 ----------
  async function readHomework() {
    if (!root.InventoryNote || !root.KoreanHomeworkSync) return null;
    const got = await root.InventoryNote.open({ child: 'minsu', prop: root.KoreanHomeworkSync.PROP }).read();
    return got.state === 'ok' ? root.KoreanHomeworkSync.parse(got.text) : null;
  }
  async function readPassages(child) {
    if (typeof root.fetchReadingPassagesFromNotion !== 'function') return null;
    const list = await root.fetchReadingPassagesFromNotion({ subject: '영어', track: '🏫 교과서 독해', student: NAMES[child] });
    return Array.isArray(list) && list.length ? list : null;
  }
  async function refresh(child, my) {
    if (!seen[child]) seen[child] = {};
    const keep = seen[child];
    const live = () => { if (my === token) draw(child); };
    const jobs = [V().sync(child)];
    if (child === 'minsu') {
      jobs.push(readHomework().then(r => { if (r) keep.homework = r; }));
      if (!keep.passages) jobs.push(readPassages(child).then(p => { if (p) keep.passages = p; }));
    }
    await Promise.all(jobs.map(job => job.catch(e => console.warn('[방학 계획] 읽기 실패:', e)).then(live)));
    // 첫 진입이면 어휘가 늦게 온다
    Promise.resolve(root.__lobbyVocaPrefetch).catch(() => {}).then(live);
  }
  function mount(child) {
    if (!V()) return;
    if (active !== child) { editing = false; notice = ''; }
    active = child;
    token += 1;
    const my = token;
    clearTimeout(timer);
    const attempt = n => {
      if (my !== token) return;
      const now = seasonNow(child);
      draw(child);
      if (now) refresh(child, my);
      else if (now === undefined && n < RETRY_MS.length) timer = setTimeout(() => attempt(n + 1), RETRY_MS[n]);
    };
    attempt(0);
  }

  if (root.document && root.addEventListener) {
    const again = () => { if (active && !busy) mount(active); };
    root.addEventListener('pageshow', e => { if (e.persisted) again(); });
    root.document.addEventListener('visibilitychange', () => { if (root.document.visibilityState === 'visible') again(); });
  }
  root.LobbyVacationPlan = { mount, MATH, MATH_MINSU, MATH_EXTRA, season, nextOf, englishUnits, dictationRounds, rows, extras, soloLeft };
})(typeof window !== 'undefined' ? window : globalThis);
