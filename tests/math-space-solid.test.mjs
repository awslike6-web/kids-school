// 6-2 공간과 입체 탐험관 시험 (docs/math_6-2_space_spec.md): 계산 부품 SpaceCore(보이는지 판정·세 그림 해·문제·보기), 그리기 순수 함수 SpaceDraw, 화면 파일, 퀴즈 자료
// 보이는지는 시험 쪽에서 그리기 순서(뒤 → 앞 덧칠)로 따로 칠해 코어(깊이 비교)와 맞춰 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { read, lineCount, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';

// vm 상자 안에서는 격자(Float64Array) 계산이 열 배 넘게 느려서 require로 불러옴(두 파일 모두 module.exports가 있음)
const require = createRequire(import.meta.url);
const C = require(`../${JS}space_solid-make.js`); // 코어를 불러 문제 만들기를 붙임
const D = require(`../${JS}space_solid-draw.js`);

function seeded(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HAS = { 0: true, 1: true, 2: false, 3: true, 4: false, 5: false, 6: true, 7: true, 8: true, 9: false };
function checkEnd(text, tag) {
  assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const m = /(\d)(이에요|예요)\.$/.exec(text);
  if (m) assert.equal(m[2], HAS[m[1]] ? '이에요' : '예요', `${tag} 조사 ${text}`);
}

// ---------- 시험 쪽 계산 (코어를 믿지 않음) ----------
const plain = (h) => h.map((row) => Array.from(row));
const cells = (h) => { const o = []; for (let y = 0; y < 3; y++) for (let x = 0; x < 3; x++) if (h[y][x] > 0) o.push([x, y]); return o; };
const sum = (h) => cells(h).reduce((s, [x, y]) => s + h[y][x], 0);
const fronts = (h) => [0, 1, 2].map((x) => Math.max(h[0][x], h[1][x], h[2][x]));
const sides = (h) => [0, 1, 2].map((y) => Math.max(...h[y]));
function bars(b) { const o = []; b.forEach((v, i) => { for (let z = 0; z < v; z++) o.push([i, z]); }); return o; }
function tok(sq) {
  const mc = Math.min(...sq.map((s) => s[0])), mr = Math.min(...sq.map((s) => s[1]));
  const t = sq.map(([c, r]) => [c - mc, r - mr]);
  const cols = Math.max(...t.map((s) => s[0])) + 1, rows = Math.max(...t.map((s) => s[1])) + 1;
  const on = new Set(t.map((s) => s.join(',')));
  const lines = [];
  for (let r = rows - 1; r >= 0; r--) { let l = ''; for (let c = 0; c < cols; c++) l += on.has(`${c},${r}`) ? '■' : '□'; lines.push(l); }
  return lines.join('/');
}
const topSq = (h) => cells(h);
const mirror = (sq) => { const mc = Math.max(...sq.map((q) => q[0])); return sq.map(([c, r]) => [mc - c, r]); };
const layerSq = (h, n) => cells(h).filter(([x, y]) => h[y][x] >= n);
// 바닥 칸·앞·옆 그림을 만족하는 높이 지도 모두 (칸마다 1~3)
function allSolutions(h) {
  const cs = cells(h), F = fronts(h), S = sides(h), out = [];
  const n = cs.length, hs = new Array(n).fill(1);
  const total = 3 ** n;
  for (let code = 0; code < total; code++) {
    let c = code;
    for (let i = 0; i < n; i++) { hs[i] = (c % 3) + 1; c = Math.floor(c / 3); }
    const g = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
    cs.forEach(([x, y], i) => { g[y][x] = hs[i]; });
    if (fronts(g).join() === F.join() && sides(g).join() === S.join()) out.push(g);
  }
  return out;
}

// 그리기 순서로 덧칠하는 격자 (코어와 같은 화면 좌표·판정 점, 다른 방법)
const U = 20, DD = 7, UMIN = -27, VMIN = -7, RW = 136, RH = 116;
function inPar(u, v, ou, ov, au, av, bu, bv) {
  // 점 = o + s·a + t·b, 0 ≤ s, t < 1
  const det = au * bv - av * bu;
  const du = u - ou, dv = v - ov;
  const s = (du * bv - dv * bu) / det, t = (au * dv - av * du) / det;
  return s >= -1e-9 && s < 1 - 1e-9 && t >= -1e-9 && t < 1 - 1e-9;
}
function faceList(x, y, z) {
  const ou = x * U + y * DD, ov = z * U + y * DD;
  return [
    ['top', ou, ov + U, U, 0, DD, DD],
    ['front', ou, ov, U, 0, 0, U],
    ['side', ou + U, ov, DD, DD, 0, U]
  ];
}
function facePixels(fu, fv, au, av, bu, bv) {
  const out = [];
  const i0 = Math.max(0, Math.floor(fu - UMIN - 2)), i1 = Math.min(RW, Math.ceil(fu + au + bu - UMIN + 2));
  const j0 = Math.max(0, Math.floor(fv - VMIN - 2)), j1 = Math.min(RH, Math.ceil(fv + av + bv - VMIN + 2));
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) {
    if (inPar(UMIN + i + 0.5, VMIN + j + 0.25, fu, fv, au, av, bu, bv)) out.push(j * RW + i);
  }
  return out;
}
const PIX = new Map();
function pixelsOf(x, y, z, k) {
  const key = `${x},${y},${z},${k}`;
  if (!PIX.has(key)) { const f = faceList(x, y, z)[k]; PIX.set(key, facePixels(f[1], f[2], f[3], f[4], f[5], f[6])); }
  return PIX.get(key);
}
const NAMES = ['top', 'front', 'side'];
function paint(cubeList) {
  const ids = new Array(RW * RH).fill(null);
  for (const [x, y, z] of cubeList) for (let k = 0; k < 3; k++) for (const q of pixelsOf(x, y, z, k)) ids[q] = `${x},${y},${z},${NAMES[k]}`;
  return ids;
}
const orderOf = (h) => Array.from(D.drawOrder(h)).map((c) => [c.x, c.y, c.z]);
const before = (a, b) => (b[1] - a[1]) || (a[2] - b[2]) || (a[0] - b[0]);
const TOP_AREA = pixelsOf(0, 0, 0, 0).length;
function counter(ids) { const m = new Map(); for (const s of ids) if (s) m.set(s, (m.get(s) || 0) + 1); return m; }
// (x, y, z)에 하나를 얹으면 그 윗면이 몇 화소 보일지: 그리기 순서로 뒤에 칠해지는 쌓기나무가 덮는 화소를 뺌
function addedTopSeen(h, x, y, z) {
  const mine = new Set(pixelsOf(x, y, z, 0));
  for (const c of orderOf(h)) {
    if (before(c, [x, y, z]) <= 0) continue;
    for (let k = 0; k < 3; k++) for (const q of pixelsOf(c[0], c[1], c[2], k)) mine.delete(q);
  }
  return mine.size;
}
// 시험 쪽 판정: { ok, hidden: 숨은 칸 수, invisible: 보이지 않는 쌓기나무 수 }
function judge(h) {
  const ids = paint(orderOf(h)), cnt = counter(ids), need = 0.6 * TOP_AREA;
  const colSeen = (x, y) => { let n = 0; for (const [k, v] of cnt) if (k.startsWith(`${x},${y},`)) n += v; return n; };
  let ok = true, hidden = 0;
  for (const [x, y] of cells(h)) {
    const hh = h[y][x];
    if (addedTopSeen(h, x, y, hh) < need) { ok = false; continue; }
    if ((cnt.get(`${x},${y},${hh - 1},top`) || 0) >= need) continue;
    if (colSeen(x, y) === 0 && hh === 1) { hidden++; continue; }
    ok = false;
  }
  let invisible = 0;
  for (const [x, y, z] of orderOf(h)) if (!NAMES.some((nm) => cnt.get(`${x},${y},${z},${nm}`))) invisible++;
  return { ok, hidden, invisible, cnt };
}

const KINDS = ['dir-view', 'pick-front', 'pick-side', 'pick-top', 'pic-count', 'hidden-count', 'views-count', 'views-cell', 'num-cell', 'num-front', 'num-side', 'layers-count', 'layer-pick', 'layer-at', 'views-max', 'views-min', 'fill-box'];
const NUM_KINDS = new Set(['pic-count', 'hidden-count', 'views-count', 'layers-count', 'layer-at', 'views-max', 'views-min', 'fill-box']);
const CELL_KINDS = new Set(['views-cell', 'num-cell']);
const PIC_KINDS = new Set(['pick-front', 'pick-side', 'pick-top', 'num-front', 'num-side', 'layer-pick']);
const DETERMINATE = new Set(['pic-count', 'hidden-count', 'num-cell', 'layer-pick', 'fill-box']);
const SEEDS = 300;
const JUDGE_SEEDS = 100;

test('보이는지: 코어 깊이 비교 = 시험 덧칠, 그리기 순서 = 코어 순서, 판정이 같음', () => {
  assert.equal(C.PROJ.k, 0.35);
  assert.equal(C.TOP_AREA, TOP_AREA, '윗면 화소 수');
  const r = seeded(4242);
  for (let s = 0; s < 120; s++) {
    const h = plain(C.makeShape(r));
    const rs = C.raster(h);
    const cubes = Array.from(rs.cubes).map((c) => Array.from(c));
    assert.deepEqual(cubes, orderOf(h), '코어 쌓기나무 순서 = 그리기 순서');
    const mine = paint(orderOf(h));
    const names = ['top', 'front', 'side'];
    for (let k = 0; k < mine.length; k++) {
      const id = rs.ids[k];
      const core = id < 0 ? null : `${cubes[Math.floor(id / 3)].join(',')},${names[id % 3]}`;
      if (core !== mine[k]) assert.fail(`화소 ${k} 다름 ${core} / ${mine[k]} (${C.hKey(h)})`);
    }
    const j = judge(h);
    assert.equal(C.determinate(h), j.ok, `정해짐 ${C.hKey(h)}`);
    if (j.ok) assert.equal(C.hiddenCells(h).length, j.hidden, `숨은 칸 ${C.hKey(h)}`);
  }
});

test('모양: 당겨 맞춤·이어짐·칸 3~7·높이 1~3·모두 4~14', () => {
  const r = seeded(77);
  for (let s = 0; s < 400; s++) {
    const h = plain(C.makeShape(r));
    const cs = cells(h);
    assert.ok(cs.length >= 3 && cs.length <= 7, `칸 수 ${C.hKey(h)}`);
    assert.ok(sum(h) >= 4 && sum(h) <= 14, `모두 ${C.hKey(h)}`);
    assert.equal(Math.min(...cs.map((c) => c[0])), 0, '가장 작은 x = 0');
    assert.equal(Math.min(...cs.map((c) => c[1])), 0, '가장 작은 y = 0');
    assert.ok(C.connected(h), '이어짐');
    for (const [x, y] of cs) assert.ok(h[y][x] >= 1 && h[y][x] <= 3);
  }
});

test('문제 seed 300 × 종류: 정답 검산·모양 조건·그림 보기·글', () => {
  for (const kind of KINDS) {
    const keys = new Set();
    const dirs = {}, targets = {}, hiddenK = {};
    let wide = 0, n = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 101 + kind.length));
      assert.ok(p, `${kind} 만들기 실패 seed ${s}`);
      const h = plain(p.h), tag = `${kind} ${C.hKey(h)}`;
      n++;
      keys.add(p.key);
      assert.equal(p.kind, kind);
      assert.equal(p.lab, C.KIND_LAB[kind]);
      assert.ok(p.question.length <= 30, `${tag} 질문 30자 ${p.question}`);
      if (p.fact) assert.ok(p.fact.length <= 40, `${tag} fact`);
      assert.doesNotMatch(p.question + p.explain + (p.fact || ''), /\d\s*번(?!째)/, `${tag} 숫자+번`);
      checkEnd(p.explain, tag);
      const deep = s <= JUDGE_SEEDS; // 시험 쪽 덧칠 판정은 앞 seed만 (시간)
      if (p.lab === 1) {
        assert.equal(p.fact, '보이지 않는 쌓기나무는 없어요.', `${tag} 1관 약속`);
        const j = deep ? judge(h) : { ok: true, hidden: 0 };
        assert.ok(j.ok && j.hidden === 0, `${tag} 1관 겨냥도 숨은 칸 없음`);
        assert.equal(new Set([tok(topSq(h)), tok(bars(fronts(h))), tok(bars(sides(h)))]).size, 3, `${tag} 세 그림 다름`);
      }
      if (DETERMINATE.has(kind) && deep) assert.ok(judge(h).ok, `${tag} 위 그림과 함께 정해짐`);
      // 정답 검산
      if (kind === 'dir-view') {
        dirs[p.dir] = (dirs[p.dir] || 0) + 1;
        const want = { top: topSq(h), front: bars(fronts(h)), side: bars(sides(h)) }[p.dir];
        assert.equal(tok(Array.from(p.draw.view)), tok(want), `${tag} 방향 그림`);
        assert.equal(p.answerText, { top: '위', front: '앞', side: '옆' }[p.dir]);
      }
      if (kind === 'pick-front' || kind === 'num-front') {
        assert.equal(p.answerText, tok(bars(fronts(h))), `${tag} 앞 그림`);
        assert.notEqual(tok(bars(fronts(h))), tok(mirror(bars(fronts(h)))), `${tag} 앞 그림 좌우 대칭 아님`);
      }
      if (kind === 'pick-side' || kind === 'num-side') {
        assert.equal(p.answerText, tok(bars(sides(h))), `${tag} 옆 그림`);
        assert.notEqual(tok(bars(sides(h))), tok(mirror(bars(sides(h)))), `${tag} 옆 그림 좌우 대칭 아님`);
      }
      if (kind === 'pick-top') {
        const t0 = topSq(h), my = Math.max(...t0.map((q) => q[1]));
        assert.equal(new Set([tok(t0), tok(mirror(t0)), tok(t0.map(([c, r]) => [c, my - r]))]).size, 3, `${tag} 위 그림 대칭 없음`);
      }
      if (kind === 'pick-top') assert.equal(p.answerText, tok(topSq(h)), `${tag} 위 그림`);
      if (kind === 'layer-pick') {
        assert.equal(p.answerText, tok(layerSq(h, 2)), `${tag} 2층 그림`);
        assert.equal(new Set([tok(layerSq(h, 1)), tok(layerSq(h, 2)), tok(layerSq(h, 3))]).size, 3, `${tag} 층 그림 다름`);
      }
      if (PIC_KINDS.has(kind)) {
        assert.equal(p.mode, 'pic');
        const ws = Array.from(C.wrongChoices(p, seeded(s)));
        assert.equal(ws.length, 2);
        const toks = [p.answerText, ws[0].text, ws[1].text];
        assert.equal(new Set(toks).size, 3, `${tag} 그림 보기 셋 다름`);
        for (const t of toks) assert.equal(tok(Array.from(p.pics[t]).map((q) => Array.from(q))), t, `${tag} 그림 = 토큰`);
        for (const w of ws) assert.ok(C.HINTS[w.mistake], `${tag} 힌트 ${w.mistake}`);
      }
      if (NUM_KINDS.has(kind) || CELL_KINDS.has(kind)) assert.equal(p.answerText, String(p.answerValue));
      if (['pic-count', 'hidden-count', 'views-count', 'layers-count'].includes(kind)) assert.equal(p.answerValue, sum(h), `${tag} 모두`);
      if (kind === 'pic-count' && deep) {
        const j = judge(h);
        assert.equal(j.hidden, 0, `${tag} 숨은 칸 없음`);
        assert.ok(j.invisible >= 1, `${tag} 가려진 쌓기나무 하나 이상`);
        assert.equal(p.invisible, j.invisible, `${tag} 가려진 수`);
      }
      if (kind === 'hidden-count') {
        if (deep) assert.equal(judge(h).hidden, p.hiddenCount, `${tag} 숨은 칸 수`);
        hiddenK[p.hiddenCount] = (hiddenK[p.hiddenCount] || 0) + 1;
        assert.equal(p.solvedMarks.length, p.hiddenCount);
      }
      if (kind === 'views-count' || kind === 'views-cell') assert.equal(allSolutions(h).length, 1, `${tag} 세 그림 해 하나`);
      if (CELL_KINDS.has(kind)) {
        const [mx, my] = p.mark;
        assert.equal(p.answerValue, h[my][mx], `${tag} ○ 칸`);
        targets[p.answerValue] = (targets[p.answerValue] || 0) + 1;
      }
      if (kind === 'num-cell' && deep) {
        // ○ 칸은 숨은 칸이 아님: 맨 위 윗면이 보임
        const [mx, my] = p.mark;
        assert.ok((judge(h).cnt.get(`${mx},${my},${h[my][mx] - 1},top`) || 0) >= 0.6 * TOP_AREA, `${tag} ○ 칸 보임`);
      }
      if (kind === 'layer-at') assert.equal(p.answerValue, layerSq(h, 2).length, `${tag} 2층`);
      if (kind === 'layer-at' || kind === 'layer-pick') for (const v of [1, 2, 3]) assert.ok(cells(h).some(([x, y]) => h[y][x] === v), `${tag} 높이 ${v} 칸`);
      if (kind === 'views-max' || kind === 'views-min') {
        const sols = allSolutions(h).map(sum);
        const lo = Math.min(...sols), hi = Math.max(...sols);
        assert.ok(lo < hi, `${tag} 적을 때 < 많을 때`);
        assert.equal(p.answerValue, kind === 'views-max' ? hi : lo, `${tag} 답`);
        if (hi - lo >= 2) wide++;
      }
      if (kind === 'fill-box') {
        const cs = cells(h), w = Math.max(...cs.map((c) => c[0])) + 1, d = Math.max(...cs.map((c) => c[1])) + 1, m = Math.max(...cs.map(([x, y]) => h[y][x]));
        assert.equal(p.answerValue, w * d * m - sum(h), `${tag} 더 필요`);
        assert.ok(p.answerValue >= 2);
        assert.deepEqual({ ...p.draw.iso.ghostBox }, { w, d, hgt: m }, `${tag} 점선 상자`);
      }
      if (NUM_KINDS.has(kind) || CELL_KINDS.has(kind)) assert.ok(p.explain.includes(String(p.answerValue)), `${tag} 해설에 정답`);
      if (p.solvedNumbers) assert.equal(p.solvedNumbers.length, cells(h).length, `${tag} 풀이 뒤 수 칸`);
    }
    assert.ok(keys.size >= 15, `${kind} 서로 다른 문제 ${keys.size}`);
    if (kind === 'dir-view') for (const d of ['top', 'front', 'side']) assert.ok((dirs[d] || 0) >= 0.2 * n, `방향 ${d} ${dirs[d]}`);
    if (CELL_KINDS.has(kind)) for (const v of [1, 2, 3]) assert.ok((targets[v] || 0) >= 0.2 * n, `${kind} 답 ${v} ${targets[v]}`);
    if (kind === 'views-max' || kind === 'views-min') assert.ok(wide >= 0.4 * n, `${kind} 차 2 이상 ${wide}/${n}`);
    if (kind === 'hidden-count') assert.ok(hiddenK[1] > 0 && hiddenK[2] > 0, `숨은 칸 1개·2개 ${JSON.stringify(hiddenK)}`);
  }
});

test('수 보기 seed 300 × 종류: 2개·다름·0보다 큼·정답 자리·메움·힌트', () => {
  for (const kind of KINDS) {
    if (PIC_KINDS.has(kind)) continue;
    const slot = { small: 0, middle: 0, big: 0 };
    let fill = 0, n = 0;
    for (let s = 1; s <= SEEDS; s++) {
      const p = C.makeProblem(kind, seeded(s * 31 + 7));
      const ws = Array.from(C.wrongChoices(p, seeded(s * 13 + 1)));
      const tag = `${kind} ${C.hKey(plain(p.h))}`;
      assert.equal(ws.length, 2, tag);
      const texts = [p.answerText, ws[0].text, ws[1].text];
      assert.equal(new Set(texts).size, 3, `${tag} 보기 다름 ${texts}`);
      for (const w of ws) {
        const hint = C.hintFor(w.mistake, p);
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 ${w.mistake}`);
        assert.ok(hint.length <= 26, `${tag} 힌트 26자 ${hint}`);
        if (w.mistake === 'count-slip') fill++;
      }
      if (kind === 'dir-view') {
        assert.deepEqual(texts.slice().sort(), ['앞', '옆', '위'].sort());
        continue;
      }
      for (const t of texts) assert.match(t, /^[1-9]\d*$/, `${tag} 자연수 ${t}`);
      if (CELL_KINDS.has(kind)) {
        assert.deepEqual(texts.slice().sort(), ['1', '2', '3']);
        continue;
      }
      const a = Number(p.answerText), below = ws.filter((w) => Number(w.text) < a).length;
      slot[['small', 'middle', 'big'][below]]++;
      n++;
    }
    if (kind === 'dir-view' || CELL_KINDS.has(kind)) continue;
    for (const k of ['small', 'middle', 'big']) {
      assert.ok(slot[k] < 0.7 * n, `${kind} 정답 자리 ${k} 70% 미만 ${JSON.stringify(slot)}`);
      assert.ok(slot[k] >= 0.1 * n, `${kind} 정답 자리 ${k} 10% 이상 ${JSON.stringify(slot)}`);
    }
    assert.ok(fill <= (2 * n) / 3, `${kind} 메움 1/3 이하 ${fill}/${2 * n}`);
  }
});

test('한 판·연습 마당', () => {
  const seen7 = new Set();
  for (let s = 1; s <= 100; s++) {
    for (let lab = 1; lab <= 6; lab++) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => C.hKey(p.h))).size, 3, `관 ${lab} 같은 모양 없음`);
      const want = Array.from(C.LAB_KINDS[lab]);
      const got = round.map((p) => p.kind);
      if (lab === 1) assert.ok(got[1] === 'pick-front' || got[1] === 'pick-side', '1관 둘째 앞·옆');
      else assert.deepEqual(got, want, `관 ${lab} 차례`);
      if (lab === 1) { assert.equal(got[0], 'dir-view'); assert.equal(got[2], 'pick-top'); }
      if (lab === 2) assert.equal(round[1].hiddenCount, 1, '2관 둘째 숨은 칸 1개');
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    assert.equal(new Set(r7.map((p) => p.kind)).size, 10, '종류 겹침 없음');
    for (let lab = 1; lab <= 6; lab++) assert.ok(r7.some((p) => p.lab === lab), `연습 마당 ${lab}관`);
    assert.ok(r7.filter((p) => C.HEAVY[p.kind]).length <= 4, '무거운 종류 4개까지');
    for (let i = 1; i < 10; i++) assert.notEqual(r7[i].lab, r7[i - 1].lab, '이웃 같은 관');
    assert.equal(new Set(r7.map((p) => C.hKey(p.h))).size, 10, '연습 마당 같은 모양 없음');
    for (const p of r7) seen7.add(p.kind);
  }
  assert.deepEqual([...seen7].sort(), KINDS.slice().sort(), '연습 마당에 모든 종류');
});

test('그리기 순수 함수·계단 카드', () => {
  assert.equal(D.fitCell(3, 3, 88, 88, 22), 22);
  assert.equal(D.fitCell(3, 6, 76, 70, 20), 11);
  const full = [[3, 3, 3], [3, 3, 3], [3, 3, 3]];
  // 겨냥도 상자 190 × 150, 여백 빼고 152 × 116
  const span = 3 + 3 * C.PROJ.k;
  const u = Math.min(34, 152 / span, 116 / span);
  const sz = D.isoSize(full, u, { w: 3, d: 3, hgt: 3 });
  assert.ok(sz.w <= 152 + 0.01 && sz.h <= 116 + 0.01, `3 × 3 × 3 겨냥도 ${JSON.stringify(sz)}`);
  assert.match(read(`${JS}space_solid-draw.js`), /SpaceCore[\s\S]{0,40}PROJ/, '그리기 부품이 코어 투영 비율을 읽음');
  const labsSrc = read(`${JS}space_solid-labs.js`);
  const ctx = { window: { document: { readyState: 'complete' }, SpaceCore: C, SpaceDraw: D, MathExplorer: { mount() {} }, MathExplorerQuiz: { create() { return {}; } }, MathDrill: {} } };
  vm.createContext(ctx);
  vm.runInContext(labsSrc, ctx);
  const L = ctx.window.SpaceLabs.LADDERS;
  const titles = new Set(), qs = new Set();
  for (let lab = 1; lab <= 6; lab++) {
    const c = L[lab];
    titles.add(c.title); qs.add(c.question.question);
    assert.ok(c.question.question.length <= 30, `계단 ${lab} 질문`);
    assert.equal(new Set(c.question.choices).size, 3);
    assert.equal(c.question.answer, 0);
    assert.doesNotMatch(c.body + c.question.question + c.question.explain, /\d\s*번(?!째)/);
  }
  assert.equal(titles.size, 6, '계단 카드 제목 다름');
  assert.equal(qs.size, 6, '계단 카드 질문 다름');
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-2·계단 칩', () => {
  const file = 'kids/subjects/math/space_solid.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'space_solid-core', 'math_choice-slots', 'space_solid-make', 'space_solid-draw', 'space_solid-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'space62');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_space_solid.css'], 'space62');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'space62');
  assert.match(html, /<body class="mx-theme-space62">/);
  for (const h of ['cuboid_volume.html', 'shape_kinds.html']) assert.match(html, new RegExp(`href="${h.replace('.', '\\.')}"`), h);
  assert.match(read('kids/subjects/math/cuboid_volume.html'), /href="space_solid\.html">⬆/, '6-1 화면 ⬆ 칩');
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="space_solid.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 600, `math.html 599줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}space_solid-core.js`, `${JS}space_solid-make.js`, `${JS}space_solid-draw.js`, `${JS}space_solid-labs.js`, 'kids/css/math_space_solid.css', file]) {
    assert.ok(lineCount(read(f)) < 800, `${f} 800줄 미만 (${lineCount(read(f))})`);
  }
  const labs = read(`${JS}space_solid-labs.js`);
  assert.match(labs, /grade:\s*'6-2'/);
  assert.match(labs, /'3\. 공간과 입체'/);
  assert.match(labs, /'space62'/);
  for (const f of [`${JS}space_solid-draw.js`, `${JS}space_solid-labs.js`, `${JS}space_solid-core.js`, `${JS}space_solid-make.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis|Math\.random\(\)\s*[<>*]/, f);
  }
  for (const f of ['core', 'make']) assert.doesNotMatch(read(`${JS}space_solid-${f}.js`), /Math\.random/, `${f}에 Math.random 없음`);
  for (const f of [`${JS}space_solid-draw.js`, `${JS}space_solid-labs.js`]) {
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
});

test('6-2 공간과 입체 퀴즈 자료 12제: 3지선다·검산·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-2_3.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-2');
  assert.equal(data.unit, '3. 공간과 입체');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, it.title);
    assert.equal(new Set(it.choices).size, 3, it.title);
    cnt[it.answer] += 1;
    assert.doesNotMatch(it.explanation + it.question + it.choices.join(''), /\d\s*번(?!째)/, `${it.title} 숫자+번`);
    assert.ok(it.question.length <= 60, `${it.title} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서/);
    checkEnd(it.explanation, it.title);
    const ans = it.choices[it.answer - 1];
    assert.ok(it.explanation.includes(ans.replace(/(개|층)$/, '')), `${it.title} 해설에 정답`);
    // 「칸에 쓴 수가 a, b, c…이면 모두 몇 개?」는 시험 쪽에서 다시 더함
    const m = /쓴 수가 ([\d, ]+)(?:이|)면 쌓기나무는 모두 몇 개/.exec(it.question);
    if (m) assert.equal(ans, `${m[1].split(',').reduce((s, v) => s + Number(v), 0)}개`, `${it.title} 검산`);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
