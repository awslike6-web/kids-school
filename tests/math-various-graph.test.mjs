// 6-1 여러 가지 그래프 탐험관 시험 (docs/math_6-1_vgraph_spec.md): 계산 부품 VGraphCore, 화면 파일, 퀴즈 자료
// 정답은 코어를 믿지 않고 질문·상황·그림 자료에서 다시 계산한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';

function load(files) {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  for (const f of files) vm.runInContext(read(f), sandbox, { filename: f });
  return sandbox.window;
}
const C = load([`${JS}math_choice-slots.js`, `${JS}various_graph-core.js`]).VGraphCore;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const PRACTICE = [...new Set(Object.values(C.PRACTICE_KINDS).flat())];
const NAME_KINDS = ['band-two', 'pick-graph'];
const COUNT_KINDS = ['pic-read', 'pic-diff', 'pic-round', 'band-read', 'pie-read', 'pie-ticks'];
const EXTRA_HINTS = ['pick-a', 'other-way', 'count-slip'];
// 그림 없이 낼 때 아이가 볼 수 없는 오답
const NEEDS_DRAW = ['other-item', 'other-times'];

// 숫자 받침: 0·1·3·6·7·8 있음, 분수는 분자, %는 받침 없음
const HAS = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 };
const RIEUL = { 1: 1, 7: 1, 8: 1 };
function checkJosa(text, tag) {
  assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const pairs = [['이에요', '예요'], ['은', '는'], ['을', '를'], ['이라', '라'], ['이', '가']];
  for (const [withB, noB] of pairs) {
    for (const m of text.matchAll(new RegExp(`(\\d+)(?:/(\\d+))?(%)?(${withB}|${noB})(?=[ .서]|$)`, 'g'))) {
      if (withB === '이' && m[4] === '이' && /^이라|^이에요/.test(text.slice(m.index + m[0].length - 1))) continue;
      const want = m[3] ? noB : (HAS[m[1].at(-1)] ? withB : noB);
      assert.equal(m[4], want, `${tag} 조사 ${m[0]} — ${text}`);
    }
  }
  for (const m of text.matchAll(/(\d)(으로|로)(?= )/g)) {
    assert.equal(m[2], HAS[m[1]] && !RIEUL[m[1]] ? '으로' : '로', `${tag} 으로/로 ${m[0]} — ${text}`);
  }
  assert.doesNotMatch(text, /\d\s*번(?!째)/, `${tag} 숫자+번`);
}

const PIC_RE = /^큰 그림 (\d+)개, 작은 그림 (\d+)개$/;
// 보기 글 → 수 (그림은 큰 1000·작은 100)
function valOf(t) {
  let m;
  if ((m = PIC_RE.exec(t))) return { type: 'pic', v: +m[1] * 1000 + +m[2] * 100, b: +m[1], s: +m[2] };
  if ((m = /^(\d+)%$/.exec(t))) return { type: 'pct', v: +m[1] };
  if ((m = /^\d+$/.exec(t))) return { type: 'int', v: +t };
  return null;
}
const picOf = (v) => `큰 그림 ${Math.floor(v / 1000)}개, 작은 그림 ${(v % 1000) / 100}개`;

function checkItems(items, tag) {
  assert.equal(items.length, 4, `${tag} 항목 4개`);
  const ps = [...items].map((x) => x.pct);
  assert.equal(ps.reduce((a, b) => a + b, 0), 100, `${tag} 합 100 ${ps}`);
  assert.equal(new Set(ps).size, 4, `${tag} 모두 다름 ${ps}`);
  assert.ok(ps.every((x) => x % 5 === 0 && x >= 10 && x <= 45), `${tag} 5의 배수 10~45 ${ps}`);
  assert.deepEqual([...ps].sort((a, b) => b - a), ps, `${tag} 큰 것부터 ${ps}`);
  assert.equal(new Set(items.map((x) => x.name)).size, 4, `${tag} 이름 다름`);
}
function checkPicRows(rows, tag) {
  assert.equal(rows.length, 4, tag);
  assert.equal(new Set(rows.map((r) => r.value)).size, 4, `${tag} 값 다름`);
  assert.ok(rows.filter((r) => r.value % 1000 === 0).length <= 1, `${tag} 작은 그림 0은 하나까지`);
  for (const r of rows) {
    const b = Math.floor(r.value / 1000), s = (r.value % 1000) / 100;
    assert.ok(b >= 1 && b <= 4 && Number.isInteger(s) && s >= 0 && s <= 6, `${tag} 그림 수 ${r.value}`);
  }
}
const item = (items, name, tag) => { const it = items.find((x) => x.name === name); assert.ok(it, `${tag} 이름 ${name}`); return it; };
const row = (p, name, tag) => { const r = p.draw.rows.find((x) => x.name === name); assert.ok(r, `${tag} 그림 이름 ${name}`); return r; };

// 질문·상황·그림 자료에서 정답 다시 계산 → 정답 글
function solve(p, tag) {
  const k = p.kind, q = p.question, f = p.fact || '', d = p.draw;
  let m;
  switch (k) {
    case 'pic-read': {
      checkPicRows(d.rows, tag);
      m = /^(\S+) (마을|공원)[은는] 몇 (상자|그루)예요\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      assert.equal(d.blankRow, undefined, `${tag} 빈 줄 없음`);
      return String(row(p, m[1], tag).value);
    }
    case 'pic-diff': {
      checkPicRows(d.rows, tag);
      m = /^(\S+) (마을|공원)[은는] (\S+) (마을|공원)보다 몇 (상자|그루) 더 많아요\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      const v1 = row(p, m[1], tag).value, v2 = row(p, m[3], tag).value;
      assert.ok(v1 > v2, tag);
      return String(v1 - v2);
    }
    case 'pic-round': {
      let R;
      if (d) {
        checkPicRows(d.rows, tag);
        m = /^(\S+) (마을|공원)의 (\S+)[은는] (\d+)(상자|그루)(이에요|예요)\.$/.exec(f);
        assert.ok(m, `${tag} 상황 ${f}`);
        assert.equal(d.rows[d.blankRow].name, m[1], `${tag} 빈 줄이 묻는 곳`);
        assert.equal(q, '십의 자리에서 반올림해 그림으로 나타내면?', tag);
        R = +m[4];
      } else {
        m = /^(\d+)(상자|그루)[을를] 십의 자리에서 반올림해 나타내면\?$/.exec(q);
        assert.ok(m, `${tag} 질문 ${q}`);
        assert.match(f, /^큰 그림은 1000(상자|그루), 작은 그림은 100(상자|그루)(이에요|예요)\.$/, `${tag} 상황 ${f}`);
        R = +m[1];
      }
      assert.ok(R % 10 === 0 && R % 100 !== 0 && R > 1000, `${tag} 반올림할 수 ${R}`);
      const v = Math.round(R / 100) * 100;
      assert.ok(v >= 1000 && v <= 4600, `${tag} 반올림 값 ${v}`);
      return picOf(v);
    }
    case 'band-read': case 'pie-read': {
      checkItems(d.items, tag);
      assert.equal(d.type, k === 'band-read' ? 'band' : 'pie', tag);
      assert.equal(d.showPct, false, `${tag} 그림에 % 숨김`);
      m = /^(\S+)[은는] 전체의 몇 %예요\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      assert.ok(d.items.findIndex((x) => x.name === m[1]) >= 1, `${tag} 처음 칸은 묻지 않음`);
      return `${item(d.items, m[1], tag).pct}%`;
    }
    case 'band-missing': case 'pie-missing': {
      m = /^(나머지 )?(\S+)[은는] 몇 %예요\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      if (d) {
        checkItems(d.items, tag);
        assert.equal(d.items[d.blank].name, m[2], `${tag} 빈 칸이 묻는 항목`);
        return `${100 - d.items.reduce((s, x, i) => s + (i === d.blank ? 0 : x.pct), 0)}%`;
      }
      const fm = /^(띠|원)그래프에서 (\S+) (\d+)%, (\S+) (\d+)%, (\S+) (\d+)%예요\.$/.exec(f);
      assert.ok(fm && m[1], `${tag} 상황 ${f}`);
      assert.equal(fm[1], k === 'band-missing' ? '띠' : '원', tag);
      assert.ok(![fm[2], fm[4], fm[6]].includes(m[2]), `${tag} 묻는 항목은 상황에 없음`);
      return `${100 - (+fm[3] + +fm[5] + +fm[7])}%`;
    }
    case 'band-times': {
      m = /^(\S+)[은는] (\S+)의 몇 배예요\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      let a, b;
      if (d) { checkItems(d.items, tag); a = item(d.items, m[1], tag).pct; b = item(d.items, m[2], tag).pct; } else {
        const fm = /^띠그래프에서 (\S+) (\d+)%, (\S+) (\d+)%예요\.$/.exec(f);
        assert.ok(fm && fm[1] === m[1] && fm[3] === m[2], `${tag} 상황 ${f}`);
        a = +fm[2]; b = +fm[4];
      }
      assert.ok(a % b === 0 && a / b >= 2 && a / b <= 4, `${tag} 몇 배 ${a} ${b}`);
      return String(a / b);
    }
    case 'make-pct': {
      if (d) {
        m = /^(띠그래프|원그래프)에서 (\S+)[은는] 몇 %예요\?$/.exec(q);
        assert.ok(m, `${tag} 질문 ${q}`);
        assert.equal(m[1], p.form === 'pie' ? '원그래프' : '띠그래프', `${tag} 그래프 이름`);
        assert.equal(d.type, 'table', tag);
        assert.ok([20, 40, 200].includes(d.total), `${tag} 전체 ${d.total}`);
        assert.equal(d.values.reduce((a, b) => a + b, 0), d.total, `${tag} 표 합`);
        assert.match(d.title, /\S/, tag);
        const i = d.names.indexOf(m[2]);
        assert.ok(i >= 0, `${tag} 표 이름`);
        const pct = (d.values[i] * 100) / d.total;
        assert.ok(Number.isInteger(pct), tag);
        return `${pct}%`;
      }
      m = /^(\S+)[은는] 전체의 몇 %예요\?$/.exec(q);
      const fm = /^(\d+)명 중 (\d+)명이 (\S+)[을를] 골랐어요\.$/.exec(f);
      assert.ok(m && fm && fm[3] === m[1], `${tag} 질문·상황 ${q} ${f}`);
      assert.ok([20, 40, 200].includes(+fm[1]), tag);
      return `${(+fm[2] * 100) / +fm[1]}%`;
    }
    case 'make-len': {
      m = /^길이 (\d+) cm인 띠그래프에서 (\S+)[이가] (\d+)%(이에요|예요)\.$/.exec(f);
      assert.ok(m && q === `${m[2]} 칸은 몇 cm예요?`, `${tag} 상황 ${f} ${q}`);
      const L = +m[1], pct = +m[3];
      assert.ok([10, 20, 30, 40].includes(L) && pct % 5 === 0 && pct >= 10 && pct <= 45, `${tag} 수 ${f}`);
      assert.ok(Number.isInteger((L * pct) / 100), `${tag} 길이 자연수 ${f}`);
      assert.equal(d, undefined, tag);
      return String((L * pct) / 100);
    }
    case 'pie-count': case 'real-count': {
      m = /^(\S+)[을를] 고른 학생은 몇 명이에요\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      let N, pct, fm;
      if (k === 'real-count') {
        fm = /^학생 (\d+)명을 조사한 띠그래프에서 (\S+)[은는] (\d+)%(이에요|예요)\.$/.exec(f);
        assert.ok(fm && fm[2] === m[1], `${tag} 상황 ${f}`);
        N = +fm[1]; pct = +fm[3];
        assert.ok(!d, tag);
      } else if (d) {
        checkItems(d.items, tag);
        assert.equal(d.showPct, true, tag);
        fm = /^학생 (\d+)명에게 물어본 결과예요\.$/.exec(f);
        assert.ok(fm, `${tag} 상황 ${f}`);
        N = +fm[1]; pct = item(d.items, m[1], tag).pct;
      } else {
        fm = /^원그래프에서 (\S+)[은는] (\d+)%, 조사한 학생은 (\d+)명이에요\.$/.exec(f);
        assert.ok(fm && fm[1] === m[1], `${tag} 상황 ${f}`);
        N = +fm[3]; pct = +fm[2];
      }
      assert.ok([200, 300, 400, 500].includes(N), `${tag} 학생 수 ${N}`);
      return String((N * pct) / 100);
    }
    case 'pie-ticks': {
      m = /^(\d+)%는 몇 칸이에요\?$/.exec(q);
      assert.ok(m && f === '원그래프 눈금 한 칸은 5%예요.', `${tag} ${q} ${f}`);
      assert.ok(+m[1] % 5 === 0 && +m[1] >= 15 && +m[1] <= 85 && +m[1] !== 50, tag);
      if (d) assert.ok(d.empty && d.items.length === 0, `${tag} 빈 원`);
      return String(+m[1] / 5);
    }
    case 'real-diff': {
      m = /^(\S+)[은는] (\S+)보다 몇 명 더 많아요\?$/.exec(q);
      const fm = /^학생 (\d+)명 중 (\S+) (\d+)%, (\S+) (\d+)%예요\.$/.exec(f);
      assert.ok(m && fm && fm[2] === m[1] && fm[4] === m[2], `${tag} ${q} ${f}`);
      const N = +fm[1], a = +fm[3], b = +fm[5];
      assert.ok([200, 300, 400, 500].includes(N) && a > b && b >= 10 && a <= 45, `${tag} 수 ${f}`);
      return String((N * (a - b)) / 100);
    }
    case 'band-two': {
      assert.equal(d.type, 'twoBands', tag);
      assert.deepEqual([...d.labels], ['작년', '올해'], tag);
      const [b0, b1] = d.bands;
      checkItems(b0, `${tag} 작년`);
      assert.equal(b1.length, 4, tag);
      assert.equal(b1.reduce((s, x) => s + x.pct, 0), 100, `${tag} 올해 합`);
      assert.deepEqual(b1.map((x) => x.name), b0.map((x) => x.name), `${tag} 같은 차례`);
      const up = /늘어난/.test(q);
      assert.ok(up || /줄어든/.test(q), `${tag} 질문 ${q}`);
      const moved = b0.filter((x, i) => (up ? b1[i].pct > x.pct : b1[i].pct < x.pct));
      assert.equal(moved.length, 1, `${tag} 답 하나`);
      assert.ok(b0.filter((x, i) => b1[i].pct === x.pct).length <= 1, `${tag} 같은 항목 하나까지`);
      return moved[0].name;
    }
    case 'pick-graph': {
      const sc = C.PICK_SCENES.find((s) => s.q === q);
      assert.ok(sc && sc.group === p.group, `${tag} 장면 ${q}`);
      assert.ok(C.SCENE_RULE[sc.group].ans.includes(p.answerText), `${tag} 정답 ${p.answerText}`);
      return p.answerText;
    }
    default:
      assert.fail(`${tag} 모르는 종류 ${k}`);
  }
  return null;
}

function variants(kind) {
  const out = [{ kind, opts: undefined, tag: kind }];
  if (PRACTICE.includes(kind)) out.push({ kind, opts: { noDraw: true }, tag: `${kind}(그림 없음)` });
  if (kind === 'make-pct') out.push({ kind, opts: { form: 'pie' }, tag: `${kind}(원그래프)` });
  return out;
}

test('순수 함수: 조사', () => {
  assert.equal(C.josa('35%', '이에요'), '35%예요');
  assert.equal(C.josa('30', '이라'), '30이라');
  assert.equal(C.josa('35/100', '이라'), '35/100라');
  assert.equal(C.josa('해님 마을', '은'), '해님 마을은');
  assert.equal(C.josa('바다', '은'), '바다는');
  assert.equal(C.josa('3450', '을'), '3450을');
  assert.equal(C.josa('2300상자', '이에요'), '2300상자예요');
  assert.equal(C.josa('1200그루', '이라'), '1200그루라');
});

test('문제 seed 300개: 정답 검산·종류 조건·길이·해설·그림이 답을 숨김', () => {
  const minUnique = { 'pie-ticks': 14, 'make-len': 12, 'pick-graph': 10 };
  for (const kind of KINDS) {
    for (const { opts, tag: vt } of variants(kind)) {
      const seen = new Set();
      for (let s = 1; s <= 300; s += 1) {
        const p = C.makeProblem(kind, seeded(s * 17 + kind.length), opts);
        const tag = `${vt} seed ${s}`;
        assert.equal(p.kind, kind, tag);
        assert.equal(p.mode, 'pick', tag);
        seen.add(p.key);
        assert.ok(p.question.length <= 30, `${tag} 질문 길이 ${p.question}`);
        if (p.fact) assert.ok(p.fact.length <= 40, `${tag} 상황 길이 ${p.fact}`);
        checkJosa(p.explain, tag);
        assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번(?!째)/, `${tag} 질문 숫자+번`);
        if (opts && opts.noDraw) assert.ok(!p.draw, `${tag} 그림 없음`);
        assert.equal(p.answerText, solve(p, tag), `${tag} 검산 ${p.question} ${p.fact || ''}`);
        assert.ok(p.explain.includes(p.answerText.replace(/%$/, '')), `${tag} 해설에 정답 ${p.explain}`);
        if (NAME_KINDS.includes(kind)) {
          assert.equal(p.answerType, 'name', tag);
        } else {
          const a = valOf(p.answerText);
          assert.ok(a && a.v === p.answerValue && a.v > 0, `${tag} 정답 값 ${p.answerText}`);
          if (a.type === 'pct') assert.ok(a.v < 100, tag);
          assert.equal(p.answerType, a.type === 'pic' ? 'pic' : 'int', tag);
        }
        if (p.lab === 5 && kind === 'make-pct') assert.match(p.question, /^원그래프에서/, tag);
      }
      const want = minUnique[kind] || 15;
      assert.ok(seen.size >= want, `${vt} 서로 다른 문제 ${seen.size} < ${want}`);
    }
  }
});

test('오답 seed 300개: 2개·다름·값 범위·자리 고르게·메움 ⅓ 이하·힌트', () => {
  for (const kind of KINDS) {
    for (const { opts, tag: vt } of variants(kind)) {
      const pos = [0, 0, 0];
      let slip = 0;
      for (let s = 1; s <= 300; s += 1) {
        const rng = seeded(s * 31 + kind.length);
        const p = C.makeProblem(kind, rng, opts);
        const wrongs = Array.from(C.wrongChoices(p, rng));
        const tag = `${vt} seed ${s}`;
        assert.equal(wrongs.length, 2, tag);
        const all = [p.answerText, ...wrongs.map((w) => w.text)];
        assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
        for (const w of wrongs) {
          assert.ok(C.HINTS[w.mistake] || EXTRA_HINTS.includes(w.mistake), `${tag} 힌트 없는 오개념 ${w.mistake}`);
          const h = C.hintFor(w.mistake, p);
          assert.ok(h.length <= 26, `${tag} 힌트 길이 ${h}`);
          if (w.mistake === 'count-slip') {
            slip += 1;
            assert.match(h, COUNT_KINDS.includes(kind) ? /세어 봐요/ : /계산해 봐요/, `${tag} 메움 힌트 ${h}`);
          }
          if (opts && opts.noDraw) assert.ok(!NEEDS_DRAW.includes(w.mistake), `${tag} 그림 없이 못 보는 오답 ${w.mistake}`);
        }
        if (kind === 'band-two') {
          const [b0, b1] = p.draw.bands;
          const up = /늘어난/.test(p.question);
          for (const w of wrongs) {
            const i = b0.findIndex((x) => x.name === w.text);
            assert.ok(i >= 0, `${tag} 띠에 있는 이름 ${w.text}`);
            assert.ok(up ? b1[i].pct <= b0[i].pct : b1[i].pct >= b0[i].pct, `${tag} 오답이 답이 됨 ${w.text}`);
          }
          continue;
        }
        if (kind === 'pick-graph') {
          const rule = C.SCENE_RULE[p.group];
          for (const w of wrongs) assert.ok(rule.wrong.includes(w.text) && !rule.ans.includes(w.text), `${tag} 그래프 오답 ${w.text}`);
          continue;
        }
        const vs = all.map(valOf);
        assert.ok(vs.every((x) => x && x.type === vs[0].type && x.v > 0), `${tag} 보기 꼴 ${all}`);
        assert.equal(new Set(vs.map((x) => x.v)).size, 3, `${tag} 값 겹침 ${all}`);
        for (const x of vs) {
          if (x.type === 'pct') assert.ok(x.v < 100, `${tag} 100% 넘음 ${all}`);
          if (x.type === 'pic') assert.ok(x.b >= 1 && x.s <= 9, `${tag} 그림 수 ${all}`);
        }
        if (kind === 'band-times') {
          for (const [i, w] of wrongs.entries()) assert.ok(vs[i + 1].v >= 2 || w.mistake === 'times-more', `${tag} 1배 ${all}`);
        }
        pos[vs.filter((x) => x.v < vs[0].v).length] += 1;
      }
      if (NAME_KINDS.includes(kind)) continue;
      for (let i = 0; i < 3; i += 1) {
        assert.ok(pos[i] / 300 < 0.7, `${vt} 정답 자리 ${i} 쏠림 ${pos}`);
        assert.ok(pos[i] / 300 >= 0.1, `${vt} 정답 자리 ${i} 드묾 ${pos}`);
      }
      assert.ok(slip / 600 <= 1 / 3, `${vt} 메움 ${slip}/600`);
    }
  }
});

test('한 판·연습 마당', () => {
  const LAB_OF = {};
  for (const [lab, ks] of Object.entries(C.PRACTICE_KINDS)) for (const k of ks) LAB_OF[k] = Number(lab);
  const practiceSeen = new Set();
  const want = {
    1: ['pic-read', 'pic-diff', 'pic-round'],
    2: ['band-read', 'band-missing', 'band-times'],
    3: ['make-pct', 'make-pct', 'make-len'],
    4: ['pie-read', 'pie-missing', 'pie-count'],
    5: ['pie-ticks', 'make-pct', 'band-two'],
    6: ['real-count', 'real-diff', 'pick-graph']
  };
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => p.key)).size, 3, `관 ${lab} 같은 문제`);
      assert.deepEqual(round.map((p) => p.kind), want[lab], `관 ${lab} 차례`);
      round.forEach((p, i) => assert.equal(p.answerText, solve(p, `관 ${lab} seed ${s} ${i}`)));
      if (lab === 1) {
        assert.equal(new Set(round.map((p) => JSON.stringify(p.draw.rows))).size, 1, '1관 같은 그림그래프');
        assert.equal(new Set(round.map((p) => p.draw.title)).size, 1, '1관 같은 주제');
      }
      if (lab === 3) {
        const [a, b] = round;
        assert.deepEqual(a.draw, b.draw, '3관 같은 표');
        assert.notEqual(a.params.idx, b.params.idx, '3관 다른 항목');
        assert.ok(round.slice(0, 2).every((p) => /^띠그래프에서/.test(p.question)), '3관 띠그래프');
      }
      if (lab === 5) assert.match(round[1].question, /^원그래프에서/, '5관 원그래프로 나타내기');
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.equal(new Set(r7.map((p) => p.key)).size, 10, '연습 마당 같은 문제');
    const k7 = r7.map((p) => p.kind);
    assert.ok(new Set(k7).size >= 9, `연습 마당 종류 9가지 ${k7}`);
    for (const k of k7) { assert.ok(PRACTICE.includes(k), `연습 마당 종류 ${k}`); practiceSeen.add(k); }
    for (let lab = 1; lab <= 6; lab += 1) assert.ok(k7.some((k) => LAB_OF[k] === lab), `7관 ${lab}관 종류 ${k7}`);
    assert.ok(r7.every((p) => !p.draw), '연습 마당 그림 없음');
    r7.forEach((p, i) => assert.equal(p.answerText, solve(p, `7관 seed ${s} ${i}`)));
  }
  assert.deepEqual([...practiceSeen].sort(), [...PRACTICE].sort(), '연습 마당 판 200개에 모든 종류');
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-1·계단 칩', () => {
  const file = 'kids/subjects/math/various_graph.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'picture_graph-draw', 'math_choice-slots', 'various_graph-core', 'various_graph-draw', 'various_graph-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'vgraph61');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_picture_graph.css', '../../css/math_various_graph.css'], 'vgraph61');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'vgraph61');
  assert.match(html, /<body class="mx-theme-vgraph61">/);
  assert.match(html, /href="ratio\.html"/);
  assert.match(html, /href="bar_line\.html"/);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="various_graph.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}various_graph-core.js`, `${JS}various_graph-draw.js`, `${JS}various_graph-labs.js`, 'kids/css/math_various_graph.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}various_graph-labs.js`);
  assert.match(labs, /grade:\s*'6-1'/);
  assert.match(labs, /'5\. 여러 가지 그래프'/);
  assert.match(labs, /KEY = 'vgraph61'/);
  for (const f of [`${JS}various_graph-core.js`, `${JS}various_graph-draw.js`, `${JS}various_graph-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis|innerHTML/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
  assert.doesNotMatch(read(`${JS}various_graph-core.js`), /Math\.random/, '코어에 Math.random 없음');
});

test('6-1 여러 가지 그래프 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-1_5.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-1');
  assert.equal(data.unit, '5. 여러 가지 그래프');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    const tag = it.title;
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, tag);
    assert.equal(new Set(it.choices).size, 3, tag);
    cnt[it.answer] += 1;
    assert.ok(it.question.length <= 60, `${tag} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    assert.doesNotMatch(it.explanation, /\d\s*번(?!째)/, tag);
    assert.doesNotMatch(it.question, /\d\s*번(?!째)/, tag);
    checkJosa(it.explanation, tag);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
