// 6-1 직육면체의 겉넓이와 부피 탐험관 시험 (docs/math_6-1_cvol_spec.md): 계산 부품 CVolCore, 화면 파일, 퀴즈 자료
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
const C = load([`${JS}math_choice-slots.js`, `${JS}cuboid_volume-core.js`]).CVolCore;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const PRACTICE = [...new Set(Object.values(C.PRACTICE_KINDS).flat())];
const BOX_KINDS = ['sa-face', 'sa-three', 'sa-box', 'sa-side', 'vol-box', 'vol-base', 'vol-height'];
const SA_KINDS = ['sa-three', 'sa-box', 'sa-side', 'sa-cube'];
const COUNT_KINDS = ['vol-count', 'vol-compare'];
const EXTRA_HINTS = ['count-slip'];
// 답이 한 자리 수라 작은 쪽 자연 오답이 없는 꼴: 가장 큰 자리 10% 기준만 뺌 (명세 §3)
const NO_BIG = (p) => p.kind === 'cube-edge' || (p.kind === 'm3-to-cm3' && p.params.dir === 'down');
// 자연 오답이 하나뿐인 수가 많아 메움 상한을 조금 올림 (명세 §10)
const SLIP_MAX = { 'cube-edge': 0.4 };

// 숫자 받침: 0·1·3·6·7·8 있음
const HAS = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 };
const RIEUL = { 1: 1, 7: 1, 8: 1 };
function checkJosa(text, tag) {
  assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const pairs = [['이에요', '예요'], ['은', '는'], ['을', '를'], ['이라', '라'], ['이', '가']];
  for (const [withB, noB] of pairs) {
    for (const m of text.matchAll(new RegExp(`(\\d+)(${withB}|${noB})(?=[ .서]|$)`, 'g'))) {
      if (withB === '이' && m[2] === '이' && /^이라|^이에요/.test(text.slice(m.index + m[0].length - 1))) continue;
      assert.equal(m[2], HAS[m[1].at(-1)] ? withB : noB, `${tag} 조사 ${m[0]} — ${text}`);
    }
  }
  for (const m of text.matchAll(/(\d)(으로|로)(?= )/g)) {
    assert.equal(m[2], HAS[m[1]] && !RIEUL[m[1]] ? '으로' : '로', `${tag} 으로/로 ${m[0]} — ${text}`);
  }
  assert.doesNotMatch(text, /\d\s*번(?!째)/, `${tag} 숫자+번`);
}

// 쉼표 꼴: 1000 이상이면 세 자리마다 쉼표, 아니면 그대로
const COMMA = /^(?:\d{1,3}(?:,\d{3})+|\d{1,3})$/;
function num(t, tag) {
  assert.match(String(t), COMMA, `${tag} 수 꼴 ${t}`);
  return Number(String(t).replace(/,/g, ''));
}
// 글 안의 모든 수가 쉼표 꼴
function checkCommas(text, tag) {
  for (const m of String(text).matchAll(/\d[\d,]*/g)) {
    const t = m[0].replace(/,$/, '');
    assert.match(t, COMMA, `${tag} 쉼표 꼴 ${t} — ${text}`);
  }
}
const n3 = (re, s, tag) => { const m = re.exec(s); assert.ok(m, `${tag} 꼴 ${s}`); return m.slice(1).map((x) => (/^[\d,]+$/.test(x) ? Number(x.replace(/,/g, '')) : x)); };
const distinct3 = (a, b, c) => a !== b && b !== c && a !== c;
const in2_9 = (...xs) => xs.every((x) => Number.isInteger(x) && x >= 2 && x <= 9);
const BOX_FACT = /^가로 (\d+) cm, 세로 (\d+) cm, 높이 (\d+) cm예요\.$/;

function boxDims(p, tag, unit = 'cm') {
  if (p.draw) {
    assert.equal(p.draw.type, 'box', tag);
    assert.equal(p.draw.unit, unit, tag);
    assert.equal(p.draw.labels, true, tag);
    return [p.draw.a, p.draw.b, p.draw.c];
  }
  const re = unit === 'm' ? /^가로 (\d+) m, 세로 (\d+) m, 높이 (\d+) m예요\.$/ : BOX_FACT;
  return n3(re, p.fact, tag);
}
function cubeEdge(p, tag) {
  if (p.draw) {
    const d = p.draw;
    assert.ok(d.type === 'box' && d.a === d.b && d.b === d.c && d.labels === true, `${tag} 정육면체 그림`);
    return d.a;
  }
  return n3(/^한 모서리가 (\d+) cm예요\.$/, p.fact, tag)[0];
}

// 질문·상황·그림 자료에서 정답 다시 계산 → 수
function solve(p, tag) {
  const k = p.kind, q = p.question, f = p.fact || '', d = p.draw;
  switch (k) {
    case 'sa-face': {
      assert.equal(q, '?인 면의 넓이는 몇 cm²예요?', tag);
      assert.ok(d.type === 'net' && d.mark === 'face', tag);
      assert.ok(in2_9(d.a, d.b, d.c) && distinct3(d.a, d.b, d.c), `${tag} 모서리 ${d.a} ${d.b} ${d.c}`);
      return { top: d.a * d.b, front: d.a * d.c, side: d.b * d.c }[d.face];
    }
    case 'sa-three': {
      assert.equal(q, '직육면체의 겉넓이는 몇 cm²예요?', tag);
      const [x, y, z] = n3(/^크기가 다른 세 면이 ([\d,]+) cm², ([\d,]+) cm², ([\d,]+) cm²예요\.$/, f, tag);
      const [a, b, c] = p.params.dims;
      assert.deepEqual([x, y, z].sort((m, n) => m - n), [a * b, b * c, c * a].sort((m, n) => m - n), `${tag} 세 면이 한 직육면체`);
      assert.ok(distinct3(x, y, z), `${tag} 크기가 다른 세 면`);
      return 2 * (x + y + z);
    }
    case 'sa-box': {
      assert.equal(q, '직육면체의 겉넓이는 몇 cm²예요?', tag);
      const [a, b, c] = boxDims(p, tag);
      return 2 * (a * b + b * c + c * a);
    }
    case 'sa-side': {
      assert.equal(q, '옆면 전체의 넓이는 몇 cm²예요?', tag);
      assert.ok(d.type === 'net' && d.mark === 'side', tag);
      return 2 * (d.a + d.b) * d.c;
    }
    case 'sa-cube': {
      assert.equal(q, '정육면체의 겉넓이는 몇 cm²예요?', tag);
      const a = cubeEdge(p, tag);
      assert.ok(in2_9(a), tag);
      return 6 * a * a;
    }
    case 'cube-face': {
      assert.equal(q, '한 면의 넓이는 몇 cm²예요?', tag);
      const [S] = n3(/^정육면체의 겉넓이가 ([\d,]+) cm²예요\.$/, f, tag);
      const a = Math.round(Math.sqrt(S / 6));
      assert.ok(6 * a * a === S && in2_9(a), `${tag} 겉넓이 ${S}`);
      return S / 6;
    }
    case 'vol-count': {
      assert.equal(q, '부피는 몇 cm³예요?', tag);
      assert.equal(f, '쌓기나무 한 개의 부피는 1 cm³예요.', tag);
      assert.equal(d.type, 'stack', tag);
      assert.ok(d.a >= 2 && d.a <= 5 && d.b >= 2 && d.b <= 4 && d.c >= 2 && d.c <= 3 && d.a >= d.b, `${tag} 쌓기나무 ${d.a} ${d.b} ${d.c}`);
      return d.a * d.b * d.c;
    }
    case 'vol-layer': {
      assert.equal(q, '부피는 몇 cm³예요?', tag);
      const [n, h] = n3(/^한 층에 쌓기나무 (\d+)개씩 (\d+)층으로 쌓았어요\.$/, f, tag);
      assert.ok(n >= 4 && n <= 36 && h >= 2 && h <= 6, `${tag} 수 ${f}`);
      return n * h;
    }
    case 'vol-compare': {
      assert.equal(q, '가는 나보다 몇 cm³ 더 커요?', tag);
      assert.equal(f, '쌓기나무 한 개의 부피는 1 cm³예요.', tag);
      assert.equal(d.type, 'twoStacks', tag);
      const L = d.left, R = d.right;
      assert.ok(L.label === '가' && R.label === '나', tag);
      for (const s of [L, R]) assert.ok(s.a >= 2 && s.a <= 4 && s.b >= 2 && s.b <= 3 && s.c >= 2 && s.c <= 3, `${tag} 덩어리 ${JSON.stringify(s)}`);
      assert.equal(L.c, R.c, `${tag} 층 수 같음`);
      const v1 = L.a * L.b * L.c, v2 = R.a * R.b * R.c;
      assert.ok(v1 > v2, `${tag} 가가 더 큼`);
      return v1 - v2;
    }
    case 'vol-box': {
      assert.equal(q, '직육면체의 부피는 몇 cm³예요?', tag);
      const [a, b, c] = boxDims(p, tag);
      return a * b * c;
    }
    case 'vol-base': {
      assert.equal(q, '부피는 몇 cm³예요?', tag);
      const [B, h] = n3(/^밑면의 넓이가 (\d+) cm², 높이가 (\d+) cm예요\.$/, f, tag);
      const [a, b, c] = p.params.dims;
      assert.ok(B === a * b && h === c, `${tag} 속 모서리 ${p.params.dims}`);
      return B * h;
    }
    case 'vol-height': {
      assert.equal(q, '높이는 몇 cm예요?', tag);
      const [V, a, b] = n3(/^부피 ([\d,]+) cm³, 가로 (\d+) cm, 세로 (\d+) cm예요\.$/, f, tag);
      assert.ok(V % (a * b) === 0, tag);
      const c = V / (a * b);
      assert.ok(in2_9(a, b, c) && distinct3(a, b, c), `${tag} 모서리 ${a} ${b} ${c}`);
      return c;
    }
    case 'vol-cube': {
      assert.equal(q, '정육면체의 부피는 몇 cm³예요?', tag);
      const a = cubeEdge(p, tag);
      assert.ok(in2_9(a), tag);
      return a ** 3;
    }
    case 'cube-edge': {
      assert.equal(q, '한 모서리는 몇 cm예요?', tag);
      const [V] = n3(/^정육면체의 부피가 ([\d,]+) cm³예요\.$/, f, tag);
      const a = Math.round(Math.cbrt(V));
      assert.ok(a ** 3 === V && [2, 3, 4, 5, 6, 10].includes(a), `${tag} 부피 ${V}`);
      return a;
    }
    case 'cube-sa-vol': {
      assert.equal(q, '부피는 몇 cm³예요?', tag);
      const [S] = n3(/^정육면체의 겉넓이가 ([\d,]+) cm²예요\.$/, f, tag);
      const a = Math.round(Math.sqrt(S / 6));
      assert.ok(6 * a * a === S && a >= 2 && a <= 5, `${tag} 겉넓이 ${S}`);
      return a ** 3;
    }
    case 'm3-to-cm3': {
      let m;
      if ((m = /^(\d) m³는 몇 cm³예요\?$/.exec(q))) {
        assert.equal(p.params.dir, 'up', tag);
        assert.ok(+m[1] >= 2, tag);
        return +m[1] * 1000000;
      }
      m = /^([\d,]+) cm³는 몇 m³예요\?$/.exec(q);
      assert.ok(m && p.params.dir === 'down', `${tag} 질문 ${q}`);
      const N = num(m[1], tag);
      assert.ok(N % 1000000 === 0 && N / 1000000 >= 2 && N / 1000000 <= 9, tag);
      return N / 1000000;
    }
    case 'm3-box': {
      assert.equal(q, '부피는 몇 m³예요?', tag);
      const [a, b, c] = boxDims(p, tag, 'm');
      assert.ok([a, b, c].every((x) => x >= 2 && x <= 5), `${tag} 모서리 ${a} ${b} ${c}`);
      return a * b * c;
    }
    case 'm3-mixed': {
      assert.equal(q, '부피는 몇 m³예요?', tag);
      const m = /^가로 (\d+) (cm|m), 세로 (\d+) (cm|m), 높이 (\d+) (cm|m)예요\.$/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const parts = [[+m[1], m[2]], [+m[3], m[4]], [+m[5], m[6]]];
      const cms = parts.filter((x) => x[1] === 'cm');
      assert.equal(cms.length, 2, `${tag} cm 모서리 둘 ${f}`);
      for (const [v, u] of parts) {
        if (u === 'cm') assert.ok(v % 100 === 0 && v >= 200 && v <= 500, `${tag} cm ${v}`);
        else assert.ok(v >= 2 && v <= 5, `${tag} m ${v}`);
      }
      return parts.reduce((s, [v, u]) => s * (u === 'cm' ? v / 100 : v), 1);
    }
    default:
      assert.fail(`${tag} 모르는 종류 ${k}`);
  }
  return null;
}

function variants(kind) {
  const out = [{ opts: undefined, tag: kind }];
  if (PRACTICE.includes(kind)) out.push({ opts: { noDraw: true }, tag: `${kind}(그림 없음)` });
  return out;
}
const groupOf = (p) => (p.kind === 'm3-to-cm3' ? `:${p.params.dir}` : '');

test('순수 함수: 쉼표·조사', () => {
  assert.equal(C.fmtNum(999), '999');
  assert.equal(C.fmtNum(1000), '1,000');
  assert.equal(C.fmtNum(3000000), '3,000,000');
  assert.equal(C.josa('3,000,000', '이에요'), '3,000,000이에요');
  assert.equal(C.josa('64', '이라'), '64라');
  assert.equal(C.josa('27 cm³', '이에요'), '27 cm³예요');
  assert.equal(C.josa('정육면체', '은'), '정육면체는');
});

test('문제 seed 300개: 정답 검산·종류 조건·길이·쉼표·해설·그림이 답을 숨김', () => {
  const minUnique = { 'cube-edge': 6, 'sa-cube': 8, 'vol-cube': 8, 'cube-face': 8, 'cube-sa-vol': 4, 'm3-to-cm3': 16 };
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
        for (const t of [p.question, p.fact || '', p.explain]) checkCommas(t, tag);
        assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번(?!째)/, `${tag} 질문 숫자+번`);
        if (opts && opts.noDraw) assert.ok(!p.draw, `${tag} 그림 없음`);
        const v = solve(p, tag);
        assert.equal(num(p.answerText, tag), v, `${tag} 검산 ${p.question} ${p.fact || ''}`);
        assert.equal(p.answerValue, v, tag);
        assert.ok(p.explain.includes(p.answerText), `${tag} 해설에 정답 ${p.explain}`);
        if (BOX_KINDS.includes(kind)) {
          const [a, b, c] = p.params.dims;
          assert.ok(in2_9(a, b, c) && distinct3(a, b, c), `${tag} 세 모서리 ${p.params.dims}`);
          if (p.draw && p.draw.type === 'box') assert.ok(p.draw.a >= p.draw.b, `${tag} 가로 ≥ 세로`);
        }
        if (p.draw && p.draw.type === 'net') assert.ok(p.draw.a >= p.draw.b, `${tag} 전개도 가로 ≥ 세로`);
        // 그림이 답을 숨김: 그림 자료에 정답 수가 들어 있지 않음(모서리 길이만)
        if (p.draw) assert.ok(!Object.values(p.draw).includes(v) || ['m3-to-cm3', 'cube-edge'].includes(kind) || v <= 9, `${tag} 그림에 답 ${JSON.stringify(p.draw)}`);
      }
      const want = minUnique[kind] || 15;
      assert.ok(seen.size >= want, `${vt} 서로 다른 문제 ${seen.size} < ${want}`);
    }
  }
});

test('오답 seed 300개: 2개·다름·0보다 큼·자리 고르게·메움 ⅓ 이하·짝수·힌트 문맥', () => {
  for (const kind of KINDS) {
    for (const { opts, tag: vt } of variants(kind)) {
      const pos = {}, slip = {}, cnt = {}, noBig = {};
      for (let s = 1; s <= 300; s += 1) {
        const rng = seeded(s * 31 + kind.length);
        const p = C.makeProblem(kind, rng, opts);
        const wrongs = Array.from(C.wrongChoices(p, rng));
        const tag = `${vt} seed ${s}`;
        const g = groupOf(p);
        pos[g] = pos[g] || [0, 0, 0]; slip[g] = slip[g] || 0; cnt[g] = (cnt[g] || 0) + 1; noBig[g] = NO_BIG(p);
        assert.equal(wrongs.length, 2, tag);
        const all = [p.answerText, ...wrongs.map((w) => w.text)];
        assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
        const vs = all.map((t) => num(t, tag));
        assert.equal(new Set(vs).size, 3, `${tag} 값 겹침 ${all}`);
        assert.ok(vs.every((x) => Number.isInteger(x) && x > 0), `${tag} 0보다 큼 ${all}`);
        // 겉넓이 메움은 짝수(정답이 늘 짝수라 홀짝 단서를 메움이 만들지 않게). 「× 2 빠뜨림」(half)은 홀수일 수 있는 실제 실수라 둠
        if (SA_KINDS.includes(kind)) wrongs.forEach((w, i) => { if (w.mistake === 'count-slip') assert.equal(vs[i + 1] % 2, 0, `${tag} 겉넓이 메움 짝수 ${all}`); });
        if (kind === 'm3-to-cm3' && p.params.dir === 'up') {
          const lead = String(vs[0])[0];
          assert.ok(vs.every((x) => String(x)[0] === lead), `${tag} 앞자리 같음 ${all}`);
        }
        for (const w of wrongs) {
          assert.ok(C.HINTS[w.mistake] || EXTRA_HINTS.includes(w.mistake), `${tag} 힌트 없는 오개념 ${w.mistake}`);
          const h = C.hintFor(w.mistake, p);
          assert.ok(h.length <= 26, `${tag} 힌트 길이 ${h}`);
          if (w.mistake === 'count-slip') {
            slip[g] += 1;
            assert.match(h, COUNT_KINDS.includes(kind) ? /세어 봐요/ : /계산해 봐요/, `${tag} 메움 힌트 ${h}`);
          }
          if (w.mistake === 'surface' && kind !== 'vol-count') assert.match(h, /부피/, `${tag} 부피 종류 surface 힌트 ${h}`);
          if (w.mistake === 'add' && kind === 'vol-compare') assert.match(h, /빼/, `${tag} 차 문제 add 힌트 ${h}`);
          if (w.mistake === 'edge' && kind === 'cube-sa-vol') assert.match(h, /세 번/, `${tag} edge 힌트 ${h}`);
          if (kind === 'm3-to-cm3' && p.params.dir === 'down') assert.doesNotMatch(h, /곱해/, `${tag} 거꾸로 방향 힌트 ${h}`);
        }
        pos[g][vs.filter((x) => x < vs[0]).length] += 1;
      }
      for (const g of Object.keys(pos)) {
        const n = cnt[g];
        for (let i = 0; i < 3; i += 1) {
          assert.ok(pos[g][i] / n < 0.7, `${vt}${g} 정답 자리 ${i} 쏠림 ${pos[g]}`);
          if (!(i === 2 && noBig[g])) assert.ok(pos[g][i] / n >= 0.1, `${vt}${g} 정답 자리 ${i} 드묾 ${pos[g]}`);
        }
        assert.ok(slip[g] / (2 * n) <= (SLIP_MAX[kind] || 1 / 3), `${vt}${g} 메움 ${slip[g]}/${2 * n}`);
      }
    }
  }
});

test('한 판·연습 마당', () => {
  const LAB_OF = {};
  for (const [lab, ks] of Object.entries(C.PRACTICE_KINDS)) for (const k of ks) LAB_OF[k] = Number(lab);
  const practiceSeen = new Set();
  const sortedDims = (p) => JSON.stringify([...p.params.dims].sort((a, b) => a - b));
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => p.key)).size, 3, `관 ${lab} 같은 문제`);
      assert.deepEqual(round.map((p) => p.kind), [...C.LAB_KINDS[lab]], `관 ${lab} 차례`);
      round.forEach((p, i) => assert.equal(p.answerValue, solve(p, `관 ${lab} seed ${s} ${i}`)));
      if (lab === 1 || lab === 4) assert.equal(new Set(round.map(sortedDims)).size, 3, `관 ${lab} 서로 다른 직육면체`);
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    const k7 = r7.map((p) => p.kind);
    assert.equal(new Set(k7).size, 10, `연습 마당 종류 겹침 ${k7}`);
    for (const k of k7) { assert.ok(PRACTICE.includes(k), `연습 마당 종류 ${k}`); practiceSeen.add(k); }
    for (let lab = 1; lab <= 6; lab += 1) assert.ok(k7.some((k) => LAB_OF[k] === lab), `7관 ${lab}관 종류 ${k7}`);
    for (let i = 1; i < 10; i += 1) assert.notEqual(r7[i].lab, r7[i - 1].lab, `7관 이웃 같은 관 ${k7}`);
    assert.ok(r7.every((p) => !p.draw), '연습 마당 그림 없음');
    r7.forEach((p, i) => assert.equal(p.answerValue, solve(p, `7관 seed ${s} ${i}`)));
  }
  assert.deepEqual([...practiceSeen].sort(), [...PRACTICE].sort(), '연습 마당 판 200개에 모든 종류');
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-1·계단 칩', () => {
  const file = 'kids/subjects/math/cuboid_volume.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'cuboid_volume-core', 'cuboid_volume-draw', 'cuboid_volume-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'cvol61');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_cuboid_volume.css'], 'cvol61');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'cvol61');
  assert.match(html, /<body class="mx-theme-cvol61">/);
  assert.match(html, /href="cuboid_cube\.html"/);
  assert.match(html, /href="polygon_area\.html"/);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="cuboid_volume.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}cuboid_volume-core.js`, `${JS}cuboid_volume-draw.js`, `${JS}cuboid_volume-labs.js`, 'kids/css/math_cuboid_volume.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}cuboid_volume-labs.js`);
  assert.match(labs, /grade:\s*'6-1'/);
  assert.match(labs, /'6\. 직육면체의 겉넓이와 부피'/);
  assert.match(labs, /KEY = 'cvol61'/);
  for (const f of [`${JS}cuboid_volume-core.js`, `${JS}cuboid_volume-draw.js`, `${JS}cuboid_volume-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis|innerHTML/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
  assert.doesNotMatch(read(`${JS}cuboid_volume-core.js`), /Math\.random/, '코어에 Math.random 없음');
});

test('6-1 직육면체의 겉넓이와 부피 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-1_6.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-1');
  assert.equal(data.unit, '6. 직육면체의 겉넓이와 부피');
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
