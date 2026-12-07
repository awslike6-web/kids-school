// 6-1 각기둥과 각뿔 탐험관 시험 (docs/math_6-1_prism_spec.md): 계산 부품 PrismCore(입체·전개도 좌표 포함), 화면 파일, 퀴즈 자료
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
const W = load([`${JS}cuboid_cube-geo.js`, `${JS}prism_pyramid-core.js`]);
const C = W.PrismCore;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 시험 쪽에서 따로 세는 규칙 (코어를 믿지 않음)
const NAMES = ['', '', '', '삼각', '사각', '오각', '육각', '칠각', '팔각', '구각', '십각'];
const COUNT = {
  prism: (n) => ({ face: n + 2, edge: 3 * n, vertex: 2 * n }),
  pyramid: (n) => ({ face: n + 1, edge: 2 * n, vertex: n + 1 }),
};
const nameOf = (kind, n) => NAMES[n] + (kind === 'prism' ? '기둥' : '뿔');
function parseName(t) {
  const m = /^(삼각|사각|오각|육각|칠각|팔각|구각|십각)(기둥|뿔)$/.exec(t);
  return m ? { n: NAMES.indexOf(m[1]), kind: m[2] === '기둥' ? 'prism' : 'pyramid' } : null;
}
const numOf = (t) => (/^(\d+)( cm)?$/.test(t) ? Number(t.replace(' cm', '')) : null);
const TERMS = ['밑면', '옆면', '모서리', '꼭짓점', '높이', '각뿔의 꼭짓점'];
const TERM_OF = { base: '밑면', side: '옆면', edge: '모서리', 'side-edge': '모서리', vertex: '꼭짓점', apex: '각뿔의 꼭짓점', height: '높이' };
const KINDS = [...new Set([...Object.values(C.LAB_KINDS).flat(), ...C.PRACTICE_KINDS])];
const NAME_KINDS = ['prism-name-pic', 'pyr-name-pic', 'net-name', 'prism-name-side', 'pyr-name-side', 'prism-from-count', 'pyr-from-count'];
const TYPED_NAME = ['prism-name-side', 'pyr-name-side', 'prism-from-count', 'pyr-from-count'];
const NUM_KINDS = ['prism-count-pic', 'pyr-count-pic', 'prism-count', 'pyr-count', 'prism-height-len', 'net-height'];
const WHATS = ['face', 'edge', 'vertex'];
const solidOf = (k) => (k.startsWith('pyr') ? 'pyramid' : 'prism');

function optsFor(kind, s) {
  const o = { what: WHATS[s % 3] };
  if (kind === 'prism-part-pic') o.highlight = ['base', 'side', 'edge', 'side-edge', 'vertex', 'height'][s % 6];
  if (kind === 'pyr-part-pic') o.highlight = ['base', 'side', 'edge', 'side-edge', 'vertex', 'apex', 'height'][s % 7];
  return o;
}

// 종류마다 정답 (명세 §4)
function expectOf(p) {
  const k = p.kind;
  const n = p.n;
  if (k === 'net-meet') {
    const L = C.netLayout(p.draw.n, p.draw.a, p.draw.h);
    const hl = L.edges.find((e) => e.id === p.draw.highlight);
    const tag = Object.entries(p.draw.tags).find(([, id]) => id === hl.meet);
    assert.ok(tag, `${k} 정답 표가 빨간 선분의 짝`);
    return tag[0];
  }
  if (k === 'prism-height-len') { const h = Number(p.draw.dims.side.replace(' cm', '')); return `${h} cm`; }
  if (k === 'net-height') { const lab = p.draw.labels.find((l) => /^v-/.test(l.id)); return lab.text; }
  if (k.endsWith('part-pic')) return TERM_OF[p.draw.highlight.type];
  if (k === 'side-shape') return p.solidKind === 'prism' ? '직사각형' : '삼각형';
  if (k.includes('count')) {
    if (k.includes('from-count')) return nameOf(solidOf(k), n);
    return String(COUNT[solidOf(k)](n)[p.what]);
  }
  if (k === 'net-name') return nameOf('prism', n);
  return nameOf(solidOf(k), n);
}

function endsWithJosa(explain, tag) {
  assert.match(explain, /(이에요|예요)\.$/, `${tag} 해설 끝 ${explain}`);
  const m = /(\S+?)(이에요|예요)\.$/.exec(explain);
  const w = m[1];
  const last = w[w.length - 1];
  if (/cm$/.test(w)) return assert.equal(m[2], '예요', `${tag} cm 조사 ${explain}`);
  if (/[가-힣]/.test(last)) {
    const has = (last.charCodeAt(0) - 0xac00) % 28 !== 0;
    assert.equal(m[2], has ? '이에요' : '예요', `${tag} 조사 ${explain}`);
  }
}

test('순수 함수: 수 규칙·거꾸로·입체 면 방향·보기 각도·전개도', () => {
  for (let n = 3; n <= 10; n += 1) {
    for (const kind of ['prism', 'pyramid']) {
      assert.deepEqual({ ...C.counts(kind, n) }, COUNT[kind](n), `${kind} ${n} 수`);
      assert.equal(C.name(kind, n), nameOf(kind, n));
      for (const w of WHATS) assert.equal(C.fromCount(kind, w, COUNT[kind](n)[w]), n, `${kind} ${w} 거꾸로`);
      const s = C.solid(kind, n);
      const cnt = COUNT[kind](n);
      assert.equal(s.faces.length, cnt.face, `${kind} ${n} 면 수`);
      assert.equal(s.vertices.length, cnt.vertex, `${kind} ${n} 꼭짓점 수`);
      assert.equal(s.edges.length, cnt.edge, `${kind} ${n} 모서리 수`);
      const c = s.vertices.reduce((a, p) => a.map((x, i) => x + p[i] / s.vertices.length), [0, 0, 0]);
      for (const f of s.faces) {
        const [a, b, d] = f.v.slice(0, 3).map((i) => s.vertices[i]);
        const u = b.map((x, i) => x - a[i]); const v = d.map((x, i) => x - a[i]);
        const nr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        const fc = f.v.reduce((acc, i) => acc.map((x, j) => x + s.vertices[i][j] / f.v.length), [0, 0, 0]);
        assert.ok(nr.reduce((t, x, i) => t + x * (fc[i] - c[i]), 0) > 0, `${kind} ${n} 면 바깥 방향 ${f.id}`);
      }
    }
  }
  assert.equal(C.fromCount('prism', 'edge', 16), null, '각기둥 모서리 16은 규칙 밖');
  assert.equal(C.fromCount('pyramid', 'edge', 7), null, '각뿔 모서리 7은 규칙 밖');
  assert.equal(C.fromCount('prism', 'face', 4), null, '각기둥 면 4는 3 미만');
  for (let n = 3; n <= 6; n += 1) {
    for (const kind of ['prism', 'pyramid']) {
      const v = C.viewSolid(kind, n, {});
      const base = v.baseFaces.map((i) => v.solid.faces[i]);
      const top = kind === 'prism' ? base.find((f) => f.v.every((i) => i >= n)) : null;
      const bottom = base.find((f) => f.v.every((i) => i < n));
      assert.equal(v.faceVisible[v.solid.faces.indexOf(bottom)], false, `${kind} ${n} 아래 밑면 숨음`);
      if (top) assert.equal(v.faceVisible[v.solid.faces.indexOf(top)], true, `${kind} ${n} 위 밑면 보임`);
      for (const views of [v, C.viewSolid(kind, n, { topView: true })]) {
        const pts = views.points;
        for (const [x, y] of pts) assert.ok(x >= 0 && x <= 300 && y >= 0 && y <= 240, `${kind} ${n} 화면 안 ${x},${y}`);
        for (let i = 0; i < pts.length; i += 1) {
          for (let j = i + 1; j < pts.length; j += 1) {
            const same = kind === 'prism' && Math.abs(i - j) === n; // 위에서 보면 위·아래 꼭짓점이 겹침
            if (same && views !== v) continue;
            const d = Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]);
            assert.ok(d >= 14, `${kind} ${n} 꼭짓점 ${i}-${j} 거리 ${d.toFixed(1)}`);
          }
        }
      }
      const types = kind === 'prism' ? ['base', 'side', 'edge', 'side-edge', 'vertex', 'height'] : ['base', 'side', 'edge', 'side-edge', 'vertex', 'apex', 'height'];
      for (const t of types) assert.ok(C.highlightTarget(v, t, seeded(n)), `${kind} ${n} 강조 후보 ${t}`);
      assert.ok(v.heightLine, `${kind} ${n} 높이 선`);
    }
  }
  for (let n = 3; n <= 6; n += 1) {
    for (const [a, h] of [[1, 1.4], [1, 1.5], [10, 8], [3, 12], [12, 4]]) {
      const L = C.netLayout(n, a, h);
      assert.ok(L.width <= 300 && L.height <= 260, `전개도 ${n} 크기 ${L.width}×${L.height}`);
      for (const p of L.polys) for (const [x, y] of p.pts) assert.ok(x >= 0 && x <= 300 && y >= 0 && y <= 260, `전개도 ${n} 점 ${x},${y}`);
      const byId = Object.fromEntries(L.edges.map((e) => [e.id, e]));
      const k = Math.floor((n - 1) / 2);
      let outer = 0;
      for (const e of L.edges) {
        if (!e.outer) { assert.equal(e.meet, null, `안쪽 선 짝 없음 ${e.id}`); continue; }
        outer += 1;
        const m = byId[e.meet];
        assert.ok(m && m.meet === e.id, `전개도 ${n} 짝 서로 ${e.id}↔${e.meet}`);
        const len = (x) => Math.hypot(x.p[0] - x.q[0], x.p[1] - x.q[1]);
        assert.ok(Math.abs(len(e) - len(m)) < 0.01, `전개도 ${n} 짝 길이 ${e.id}`);
      }
      // 바깥 둘레 = 옆 2 + 직사각형 위·아래 2(n−1) + 밑면 변 2(n−1)
      assert.equal(outer, 2 + 4 * (n - 1), `전개도 ${n} 바깥 선분 수`);
      // 짝 규칙(명세 §5): 밑면은 직사각형 k에 붙고, 붙은 변 오른쪽 끝에서 이어지는 밑면 변 s는 직사각형 (k+s)의 변과 만난다
      const near = (u, w) => Math.abs(u[0] - w[0]) < 0.01 && Math.abs(u[1] - w[1]) < 0.01;
      assert.ok(near(byId['t-1'].p, byId[`top-${k}`].q), `전개도 ${n} 위 밑면이 직사각형 ${k}에 붙음`);
      assert.ok(near(byId['b-1'].p, byId[`bot-${k}`].q), `전개도 ${n} 아래 밑면이 직사각형 ${k}에 붙음`);
      assert.equal(byId[`top-${k}`].outer, false, '붙은 변은 안쪽');
      for (let s = 1; s < n; s += 1) {
        assert.equal(byId[`t-${s}`].meet, `top-${(k + s) % n}`, `전개도 ${n} t-${s}`);
        assert.equal(byId[`b-${s}`].meet, `bot-${(k + s) % n}`, `전개도 ${n} b-${s}`);
        if (s > 1) assert.ok(near(byId[`t-${s}`].p, byId[`t-${s - 1}`].q), `전개도 ${n} 밑면 변 이어짐 ${s}`);
      }
      assert.ok(near(byId[`t-${n - 1}`].q, byId[`top-${k}`].p), `전개도 ${n} 밑면 닫힘`);
      assert.equal(byId['v-0'].meet, `v-${n}`);
    }
  }
  for (const [m, h] of Object.entries(C.HINTS)) {
    const groups = h.prism ? [h.prism, h.pyramid] : [h];
    for (const g of groups) {
      assert.ok(g.pic && g.plain, `힌트 둘 ${m}`);
      for (const t of [g.pic, g.plain]) assert.ok(t.length <= 26, `힌트 길이 ${m} ${t}`);
      assert.doesNotMatch(g.plain, /빨간|주황|그림/, `그림 없는 힌트에 그림 말 ${m}`);
    }
  }
});

test('문제 seed 300개: 정답 검산·범위·질문 길이·해설', () => {
  for (const kind of KINDS) {
    const seen = new Set();
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 13 + kind.length), optsFor(kind, s));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.answerText, expectOf(p), `${tag} 정답 ${p.question}`);
      assert.ok(p.question.length <= 30, `${tag} 질문 ${p.question.length}자 ${p.question}`);
      endsWithJosa(p.explain, tag);
      assert.doesNotMatch(p.question + p.explain, /\d\s*번(?!째)|오일러|□/, `${tag} 숫자+번·오일러·빈칸 식`);
      const pic = kind.endsWith('-pic') || kind.startsWith('net-') || kind === 'prism-height-len';
      assert.equal(Boolean(p.draw), pic, `${tag} 그림`);
      if (pic && p.draw.type === 'solid') assert.ok(p.n >= 3 && p.n <= 6, `${tag} 그림 n ${p.n}`);
      if (!pic) assert.ok(p.n >= 3 && p.n <= 10, `${tag} n ${p.n}`);
      if (/name-pic$/.test(kind)) assert.ok(!p.draw.highlight, `${tag} 이름 문제는 강조 없음`);
      if (/count-pic$/.test(kind)) assert.equal(p.draw.topView, true, `${tag} 위에서 보기`);
      if (kind === 'net-meet') assert.ok(p.n <= 5 && p.draw.a !== p.draw.h, `${tag} 전개도 n·a≠h`);
      if (kind === 'prism-height-len' || kind === 'net-height') {
        const a = numOf(p.draw.dims ? p.draw.dims.base : p.draw.labels.find((l) => !/^v-/.test(l.id)).text);
        const h = numOf(expectOf(p));
        assert.ok(a >= 3 && a <= 12 && h >= 4 && h <= 12 && Math.abs(a - h) >= 2, `${tag} 길이 a ${a} h ${h}`);
      }
      seen.add(`${p.question}|${p.n}|${p.answerText}`);
    }
    assert.ok(seen.size >= 4, `${kind} 서로 다른 문제 ${seen.size}`);
  }
  // 높이 문제 a > h·a < h 반반
  let big = 0;
  for (let s = 1; s <= 300; s += 1) {
    const p = C.makeProblem('prism-height-len', seeded(s * 7));
    if (numOf(p.draw.dims.base) > numOf(p.draw.dims.side)) big += 1;
  }
  assert.ok(big >= 100 && big <= 200, `높이 문제 a > h 비율 ${big}/300`);
});

test('오답 seed 300개: 2개·다름·자리·다수결·메움·배수·같은 종류·용어', () => {
  for (const kind of KINDS) {
    const pos = [0, 0, 0];
    let cnt = 0, slip = 0, maj2 = 0, maj2N = 0, majN = 0, majNn = 0, mult = 0, multN = 0, posA = [0, 0, 0], nA = 0;
    const tagCount = { 가: 0, 나: 0, 다: 0 };
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng, optsFor(kind, s));
      const wrongs = Array.from(C.wrongChoices(p, rng));
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      for (const w of wrongs) {
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 없는 오개념 ${w.mistake}`);
        const h = C.hintFor(w.mistake, p);
        assert.ok(h.length <= 26, `${tag} 힌트 길이 ${h}`);
        if (!p.draw) assert.doesNotMatch(h, /빨간|주황|그림/, `${tag} 그림 없는 힌트 ${h}`);
        if (w.mistake === 'count-slip') slip += 1;
      }
      if (NUM_KINDS.includes(kind)) {
        const v = all.map(numOf);
        assert.ok(v.every((x) => x !== null && x >= 1), `${tag} 수 보기 ${all}`);
        const sorted = [...v].sort((a, b) => a - b);
        pos[sorted.indexOf(v[0])] += 1; cnt += 1;
        const what = p.what;
        if (!kind.includes('height') && (what === 'edge' || (solidOf(kind) === 'prism' && what === 'vertex'))) {
          const m = solidOf(kind) === 'prism' ? (what === 'edge' ? 3 : 2) : 2;
          multN += 1;
          if (v.filter((x) => x % m === 0).length === 1) mult += 1;
        }
      }
      if (NAME_KINDS.includes(kind)) {
        const P = all.map(parseName);
        assert.ok(P.every(Boolean), `${tag} 이름 보기 ${all}`);
        if (TYPED_NAME.includes(kind)) assert.ok(P.every((x) => x.kind === solidOf(kind)), `${tag} 종류가 적힌 질문은 같은 종류만 ${all}`);
        assert.ok(P.every((x) => x.n >= 3 && x.n <= 10), `${tag} 이름 수 범위 ${all}`);
        const score = P.map((a, i) => P.reduce((t, b, j) => t + (i === j ? 0 : (a.n === b.n) + (a.kind === b.kind)), 0));
        const top = Math.max(...score);
        if (score.filter((x) => x === top).length === 1) { maj2N += 1; if (score[0] === top) maj2 += 1; }
        const nScore = P.map((a, i) => P.filter((b, j) => i !== j && a.n === b.n).length);
        const nTop = Math.max(...nScore);
        // 수 칸만 보고 많이 나온 수를 찍을 때 맞힐 기대값 (둘이 같은 수면 반반)
        const nTopCnt = nScore.filter((x) => x === nTop).length;
        if (nTop > 0 && nTopCnt < 3) { majNn += 1; if (nScore[0] === nTop) majN += 1 / nTopCnt; }
        if (P.every((x) => x.kind === P[0].kind)) {
          const ns = P.map((x) => x.n); const so = [...ns].sort((a, b) => a - b);
          posA[so.indexOf(ns[0])] += 1; nA += 1;
        }
      }
      if (kind.endsWith('part-pic')) {
        assert.ok(all.every((t) => TERMS.includes(t)), `${tag} 용어 보기 ${all}`);
        if (p.draw.highlight.type === 'apex') assert.ok(!all.includes('꼭짓점'), `${tag} 각뿔의 꼭짓점 강조에 꼭짓점 보기`);
      }
      if (kind === 'net-meet') {
        tagCount[p.answerText] += 1;
        const L = C.netLayout(p.draw.n, p.draw.a, p.draw.h);
        const byId = Object.fromEntries(L.edges.map((e) => [e.id, e]));
        const ids = [p.draw.highlight, ...Object.values(p.draw.tags)];
        assert.equal(new Set(ids).size, 4, `${tag} 선분 넷이 서로 다름`);
        for (const id of ids) assert.ok(byId[id] && byId[id].outer, `${tag} 바깥 선분 ${id}`);
        for (const w of wrongs) assert.notEqual(p.draw.tags[w.text], byId[p.draw.highlight].meet, `${tag} 오답 표가 짝`);
      }
    }
    if (cnt >= 50) {
      for (let i = 0; i < 3; i += 1) assert.ok(pos[i] / cnt < 0.7, `${kind} 정답 자리 ${i} 쏠림 ${pos}`);
      for (let i = 0; i < 3; i += 1) assert.ok(pos[i] / cnt >= 0.1, `${kind} 정답 자리 ${i} 드묾 ${pos}`);
    }
    if (nA >= 50) for (let i = 0; i < 3; i += 1) assert.ok(posA[i] / nA < 0.7, `${kind} 이름 수 자리 ${i} 쏠림 ${posA}`);
    if (maj2N >= 50) assert.ok(maj2 / maj2N < 0.6, `${kind} 두 칸 다수결이 정답 ${maj2}/${maj2N}`);
    if (majNn >= 50) assert.ok(majN / majNn < 0.6, `${kind} 수 칸 다수결이 정답 ${majN}/${majNn}`);
    if (multN >= 50) assert.ok(mult / multN < 0.6, `${kind} 정답만 배수 ${mult}/${multN}`);
    assert.ok(slip / 600 <= 1 / 3, `${kind} 메움 비율 ${slip}/600`);
    if (kind === 'net-meet') for (const t of ['가', '나', '다']) assert.ok(tagCount[t] / 300 < 0.7, `net-meet 정답 글자 ${t} ${tagCount[t]}`);
  }
});

test('한 판·연습 마당', () => {
  const termCount = {};
  let termN = 0;
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.deepEqual(round.map((p) => p.kind), Array.from(C.LAB_KINDS[lab]), `관 ${lab} 차례`);
      const keys = round.map((p) => `${p.kind}|${p.n}|${p.what || ''}|${p.draw && p.draw.highlight ? (p.draw.highlight.type || p.draw.highlight) : ''}`);
      assert.equal(new Set(keys).size, 3, `관 ${lab} 중복 ${keys}`);
      if (lab === 2) {
        const hs = round.slice(0, 2).map((p) => p.draw.highlight.type);
        assert.notEqual(TERM_OF[hs[0]], TERM_OF[hs[1]], `2관 강조 둘이 다른 용어 ${hs}`);
      }
      if (lab === 3) assert.deepEqual(round.map((p) => p.what).sort(), ['edge', 'face', 'vertex'], '3관 면·모서리·꼭짓점');
      if (lab === 6) assert.notEqual(round[0].what, round[1].what, '6관 둘이 다름');
      for (const p of round) if (p.kind.endsWith('part-pic')) { termCount[p.answerText] = (termCount[p.answerText] || 0) + 1; termN += 1; }
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.ok(!r7.some((p) => p.draw), '연습 마당에 그림 없음');
    const k7 = r7.map((p) => p.kind);
    assert.equal(k7.filter((k) => k === 'prism-count').length, 3, `각기둥 세기 셋 ${k7}`);
    assert.equal(k7.filter((k) => k === 'pyr-count').length, 3, `각뿔 세기 셋 ${k7}`);
    for (const sk of ['prism', 'pyramid']) {
      assert.deepEqual(r7.filter((p) => p.kind === (sk === 'prism' ? 'prism-count' : 'pyr-count')).map((p) => p.what).sort(), ['edge', 'face', 'vertex'], `7관 ${sk} 세기 셋`);
    }
    for (let i = 1; i < 10; i += 1) assert.ok(!(r7[i].solidKind === r7[i - 1].solidKind && r7[i].n === r7[i - 1].n), `7관 이웃 같은 입체 ${i}`);
    assert.equal(new Set(r7.map((p) => `${p.kind}|${p.solidKind}|${p.n}|${p.what || ''}`)).size, 10, '연습 마당 중복 없음');
  }
  for (const [t, c] of Object.entries(termCount)) assert.ok(c / termN <= 0.4, `용어 정답 쏠림 ${t} ${c}/${termN}`);
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-1·계단 칩', () => {
  const file = 'kids/subjects/math/prism_pyramid.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'cuboid_cube-geo', 'prism_pyramid-core', 'prism_pyramid-draw', 'prism_pyramid-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'prism61');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_prism_pyramid.css'], 'prism61');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'prism61');
  assert.match(html, /<body class="mx-theme-prism61">/);
  assert.match(html, /href="cuboid_cube\.html"/);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="prism_pyramid.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}prism_pyramid-core.js`, `${JS}prism_pyramid-draw.js`, `${JS}prism_pyramid-labs.js`, 'kids/css/math_prism_pyramid.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}prism_pyramid-labs.js`);
  assert.match(labs, /grade:\s*'6-1'/);
  assert.match(labs, /'2\. 각기둥과 각뿔'/);
  for (const f of [`${JS}prism_pyramid-draw.js`, `${JS}prism_pyramid-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('6-1 각기둥과 각뿔 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게·검산', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-1_2.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-1');
  assert.equal(data.unit, '2. 각기둥과 각뿔');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)|오일러|□/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 40, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    endsWithJosa(it.explanation, it.title);
    assert.doesNotMatch(it.explanation, /는 거예요/, `${it.title} 「는 거예요」`);
    // 「□각기둥의 면/모서리/꼭짓점은 …」 꼴은 따로 센다
    const m = /^(삼각|사각|오각|육각|칠각|팔각|구각|십각)(기둥|뿔)의 (면|모서리|꼭짓점)은/.exec(it.question);
    if (m) {
      const n = NAMES.indexOf(m[1]);
      const want = COUNT[m[2] === '기둥' ? 'prism' : 'pyramid'](n)[{ 면: 'face', 모서리: 'edge', 꼭짓점: 'vertex' }[m[3]]];
      assert.equal(it.choices[it.answer - 1], `${want}개`, `${it.title} 검산`);
    }
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
