// 6-1 비와 비율 탐험관 시험 (docs/math_6-1_ratio_spec.md): 계산 부품 RatioCore, 화면 파일, 퀴즈 자료
// 정답은 코어를 믿지 않고 질문·상황·그림 자료의 글에서 다시 계산한다.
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
const W = load([`${JS}math_choice-slots.js`, `${JS}ratio-core.js`]);
const C = W.RatioCore;

function seeded(seed) {
  let s = seed >>> 0 || 1;
  return () => { s = (s * 1103515245 + 12345) >>> 0; return s / 4294967296; };
}

// 정확한 분수 [n, d]
const g = (a, b) => (b ? g(b, a % b) : Math.abs(a));
const fr = (n, d) => { const k = g(n, d) || 1; return [n / k, d / k]; };
const eq = (x, y) => x[0] * y[1] === y[0] * x[1];
const lt = (x, y) => x[0] * y[1] < y[0] * x[1];
function decFr(t) {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t);
  if (!m) return null;
  const p = (m[2] || '').length;
  return fr(Number(m[1] + (m[2] || '')), 10 ** p);
}
const dp = (t) => (String(t).split('.')[1] || '').length;
// 보기 글 → 값과 꼴
function parse(t) {
  let m;
  if ((m = /^(\d+) : (\d+)$/.exec(t))) return { type: 'ratio', v: fr(+m[1], +m[2]), a: +m[1], b: +m[2] };
  if ((m = /^(\d+)\/(\d+)$/.exec(t))) return { type: 'frac', v: fr(+m[1], +m[2]), a: +m[1], b: +m[2] };
  if ((m = /^(\d+(?:\.\d+)?)%$/.exec(t))) return { type: 'pct', v: decFr(m[1]), s: m[1] };
  if ((m = /^\d+(?:\.\d+)?$/.exec(t))) return { type: 'dec', v: decFr(t), s: t };
  if (['가', '나', '같아요'].includes(t)) return { type: 'pick3', v: null };
  return null;
}
// 정답과 같은 꼴인가 (명세 §3 짜임: 자연수 %, 1보다 작은 소수, 진분수, 같은 범위의 비, 자연수)
function sameShape(ans, x) {
  if (ans.type !== x.type) return false;
  if (ans.type === 'pct') return Number.isInteger(+x.s) && +x.s < 100 && Number.isInteger(+ans.s) === true;
  if (ans.type === 'dec') return (lt(x.v, [1, 1]) === lt(ans.v, [1, 1])) && Number.isInteger(+x.s) === Number.isInteger(+ans.s);
  if (ans.type === 'frac') return lt(x.v, [1, 1]) === lt(ans.v, [1, 1]);
  return true;
}

const KINDS = [...new Set(Object.values(C.LAB_KINDS).flat())];
const PRACTICE = [...new Set(Object.values(C.PRACTICE_KINDS).flat())];
const TWO_COL = ['ratio-write', 'ratio-whole', 'ratio-read', 'rate-frac', 'rate-whole'];
const PICK3 = ['use-compare', 'pct-compare'];
const ABOUT = /에 대한/;

// 숫자 받침: 0·1·3·6·7·8 있음, 분수는 분자, %는 받침 없음
const HAS = { 0: 1, 1: 1, 3: 1, 6: 1, 7: 1, 8: 1 };
const RIEUL = { 1: 1, 7: 1, 8: 1 };
function checkJosa(text, tag, allowSame) {
  if (allowSame && /같아요\.$/.test(text)) { /* 비교 문제 같아요 */ } else assert.match(text, /(이에요|예요)\.$/, `${tag} 해설 끝 ${text}`);
  const pairs = [['이에요', '예요'], ['은', '는'], ['을', '를'], ['이라', '라'], ['이', '가']];
  for (const [withB, noB] of pairs) {
    for (const m of text.matchAll(new RegExp(`(\\d+)(?:/(\\d+))?(%)?(${withB}|${noB})(?=[ .서]|$)`, 'g'))) {
      if (withB === '이' && m[4] === '이' && /^이라|^이에요/.test(text.slice(m.index + m[0].length - 1))) continue;
      const digit = m[1].at(-1);
      const want = m[3] ? noB : (HAS[digit] ? withB : noB);
      assert.equal(m[4], want, `${tag} 조사 ${m[0]} — ${text}`);
    }
  }
  for (const m of text.matchAll(/(\d)(으로|로)(?= )/g)) {
    assert.equal(m[2], HAS[m[1]] && !RIEUL[m[1]] ? '으로' : '로', `${tag} 으로/로 ${m[0]} — ${text}`);
  }
  assert.doesNotMatch(text, /\d\s*번(?!째)/, `${tag} 숫자+번`);
}

const nums = (t) => [...String(t).matchAll(/\d+(?:\.\d+)?/g)].map((m) => m[0]);
const rowCount = (p, name) => { const r = p.draw.rows.find((x) => x.label === name); return r ? r.count : null; };

// 질문·상황·그림 자료에서 정답 다시 계산 → { text } 또는 { v, type }
function solve(p, tag) {
  const k = p.kind, q = p.question, f = p.fact || '';
  let m;
  switch (k) {
    case 'cmp-sub': case 'cmp-div': {
      m = /^(\S+) (\d+)개에 (\S+?)[이가] (\d+)\S+ 있어요\.$/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const kk = +m[2], kn = +m[4];
      assert.ok(kn % kk === 0, tag);
      const n = kn / kk;
      assert.ok(n >= 3 && n <= 8 && kk >= 2 && kk <= 9, `${tag} 수 ${kk} ${n}`);
      if (p.draw) assert.ok(p.draw.type === 'table' && p.draw.n === n && p.draw.mark === kk && kk <= 4, `${tag} 표 ${JSON.stringify(p.draw)}`);
      return { text: String(k === 'cmp-sub' ? kn - kk : n) };
    }
    case 'ratio-write': {
      m = /^(.+) 수에 대한 (.+) 수의 비는\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      const base = rowCount(p, m[1]), cmp = rowCount(p, m[2]);
      assert.ok(base && cmp, `${tag} 그림 이름 ${q}`);
      return { text: `${cmp} : ${base}` };
    }
    case 'ratio-whole': case 'rate-whole': {
      m = /^전체 (\S+) 수에 대한 (.+) 수의 비/.exec(q) || /^(\S+) 전체에 대한 (.+)의 비율/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      const a = rowCount(p, m[2]);
      const tot = p.draw.rows.reduce((s, r) => s + r.count, 0);
      assert.ok(a, `${tag} 그림 이름 ${q}`);
      return { text: k === 'ratio-whole' ? `${a} : ${tot}` : `${a / g(a, tot)}/${tot / g(a, tot)}`, a, b: tot - a };
    }
    case 'ratio-read': {
      if ((m = /^(\d+)에 대한 (\d+)의 비를/.exec(q))) return { text: `${m[2]} : ${m[1]}` };
      if ((m = /^(\d+)의 (\d+)에 대한 비를/.exec(q))) return { text: `${m[1]} : ${m[2]}` };
      if ((m = /^(\d+)[와과] (\d+)의 비를/.exec(q))) return { text: `${m[1]} : ${m[2]}` };
      if ((m = /^(\d+) 대 (\d+)[을를] /.exec(q))) return { text: `${m[1]} : ${m[2]}` };
      assert.fail(`${tag} 질문 꼴 ${q}`);
      break;
    }
    case 'ratio-base': {
      m = /^(\d+) : (\d+)에서 (기준량|비교하는 양)은\?$/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      return { text: m[3] === '기준량' ? m[2] : m[1] };
    }
    case 'rate-frac': {
      m = /^(\d+) : (\d+)의 비율을 분수로/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      assert.ok(+m[1] >= 2 && +m[1] < +m[2] && +m[2] <= 12, `${tag} 수 ${q}`);
      return { text: `${m[1]}/${m[2]}` };
    }
    case 'rate-dec': {
      m = /^(\d+) : (\d+)의 비율을 소수로/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      assert.ok([2, 4, 5, 10, 20, 25, 50].includes(+m[2]) && +m[1] < +m[2], `${tag} 수 ${q}`);
      return { v: fr(+m[1], +m[2]), type: 'dec' };
    }
    case 'use-speed': {
      m = /(\d+)시간 동안 (\d+) km를 갔어요\.$/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const t = +m[1], d = +m[2];
      assert.ok(t >= 2 && t <= 5 && d % t === 0 && d / t >= 40 && d / t <= 90, `${tag} 수 ${f}`);
      return { text: String(d / t) };
    }
    case 'use-density': {
      m = /^넓이가 (\d+) km²인 마을에 (\d+)명이 살아요\.$/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const A = +m[1], P = +m[2];
      assert.ok(A >= 2 && A <= 6 && P % A === 0 && (P / A) % 50 === 0, `${tag} 수 ${f}`);
      return { text: String(P / A) };
    }
    case 'use-salt': {
      m = /^소금물 (\d+) g에 소금이 (\d+) g 녹아 있어요\.$/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const T = +m[1], s = +m[2];
      const v = fr(s, T);
      assert.ok(!lt(v, [1, 20]) && !lt([2, 5], v), `${tag} 비율 범위 ${f}`);
      return { v, type: 'dec' };
    }
    case 'pct-grid': {
      const { total, shaded } = p.draw;
      assert.ok([10, 20, 25, 50].includes(total) && shaded > 0 && shaded < total, `${tag} 칸 ${total} ${shaded}`);
      return { text: `${shaded * 100 / total}%` };
    }
    case 'pct-from-dec': {
      m = /^비율 (0\.\d+)[을를] 백분율로/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      const v = decFr(m[1]);
      return { text: `${v[0] * 100 / v[1]}%` };
    }
    case 'pct-to-rate': {
      m = /^(\d+)%를 소수로/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      return { v: fr(+m[1], 100), type: 'dec' };
    }
    case 'pct-from-frac': {
      m = /^비율 (\d+)\/(\d+)[을를] 백분율로/.exec(q);
      assert.ok(m, `${tag} 질문 ${q}`);
      assert.ok(+m[1] < +m[2] && g(+m[1], +m[2]) === 1, tag);
      return { text: `${+m[1] * 100 / +m[2]}%` };
    }
    case 'pct-vote': case 'pct-success': {
      m = /(\d+)(?:명|개) 중 (\d+)(?:명|개)/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const N = +m[1], v = +m[2];
      assert.ok(v < N && (v * 100) % N === 0, `${tag} 수 ${f}`);
      return { text: `${v * 100 / N}%` };
    }
    case 'pct-discount': {
      m = /^(\d+)원짜리 \S+ (\d+)원에 샀어요\.$/.exec(f);
      assert.ok(m, `${tag} 상황 ${f}`);
      const P = +m[1], S = +m[2];
      assert.ok(P >= 2000 && P <= 9000 && P % 1000 === 0 && S % 100 === 0, `${tag} 수 ${f}`);
      const r = (P - S) * 100 / P;
      assert.ok([10, 20, 25, 30, 40].includes(r), `${tag} 할인율 ${r}`);
      return { text: `${r}%` };
    }
    case 'use-compare': case 'pct-compare': {
      const vals = p.draw.items.map((it) => {
        const n = it.lines.join(' ').match(/\d+/g).map(Number);
        const L = it.lines.join(' ');
        if (/시간/.test(L)) return { v: fr(n[1], n[0]), amt: n[1] };
        if (/km²/.test(L)) return { v: fr(n[1], n[0]), amt: n[1] };
        if (/소금물/.test(L)) return { v: fr(n[1], n[0]), amt: n[1] };
        if (/찬성/.test(L)) return { v: fr(n[1], n[0]), amt: n[1] };
        if (/원/.test(L)) return { v: fr(n[0] - n[1], n[0]), amt: n[0] - n[1] };
        assert.fail(`${tag} 비교 카드 ${L}`);
        return null;
      });
      const [x, y] = vals;
      const text = eq(x.v, y.v) ? '같아요' : (lt(y.v, x.v) ? '가' : '나');
      return { text, amtBig: x.amt === y.amt ? null : (x.amt > y.amt ? '가' : '나') };
    }
    default:
      assert.fail(`${tag} 모르는 종류 ${k}`);
  }
  return null;
}

test('순수 함수: 글 꼴·조사', () => {
  assert.equal(C.fmtRatio(3, 5), '3 : 5');
  assert.equal(C.fmtFrac({ n: 3, d: 5 }), '3/5');
  assert.equal(C.fmtDec({ n: 350, p: 3 }), '0.35');
  assert.equal(C.fmtPct(35), '35%');
  assert.equal(C.gcd(12, 18), 6);
  assert.equal(C.decOf(1, 3), null);
  assert.equal(C.fmtDec(C.decOf(7, 20)), '0.35');
  assert.equal(C.josa('3/5', '이에요'), '3/5이에요');
  assert.equal(C.josa('2/5', '이에요'), '2/5예요');
  assert.equal(C.josa('35%', '이에요'), '35%예요');
  assert.equal(C.josa('0.35', '을'), '0.35를');
  assert.equal(C.josa('3 : 7', '이에요'), '3 : 7이에요');
  assert.equal(C.josa('7', '으로'), '7로');
  assert.equal(C.josa('6', '으로'), '6으로');
});

test('문제 seed 300개: 정답 검산·종류 조건·길이·해설', () => {
  for (const kind of KINDS) {
    const seen = new Set();
    const pick3 = { 가: 0, 나: 0, 같아요: 0 };
    let notAmt = 0, amtN = 0, aBig = 0, aN = 0;
    for (let s = 1; s <= 300; s += 1) {
      const p = C.makeProblem(kind, seeded(s * 17 + kind.length));
      const tag = `${kind} seed ${s}`;
      assert.equal(p.kind, kind, tag);
      assert.equal(p.mode, 'pick', tag);
      seen.add(p.question + '|' + (p.fact || '') + '|' + JSON.stringify(p.draw || ''));
      assert.ok(p.question.length <= 30, `${tag} 질문 길이 ${p.question}`);
      if (p.fact) assert.ok(p.fact.length <= 40, `${tag} 상황 길이 ${p.fact}`);
      checkJosa(p.explain, tag, PICK3.includes(kind));
      assert.doesNotMatch(p.question + (p.fact || ''), /\d\s*번(?!째)/, `${tag} 질문 숫자+번`);
      const sol = solve(p, tag);
      if (sol.text !== undefined) assert.equal(p.answerText, sol.text, `${tag} 검산 ${p.question} ${p.fact || ''}`);
      else {
        const a = parse(p.answerText);
        assert.ok(a && a.type === sol.type && eq(a.v, sol.v), `${tag} 검산 ${p.answerText}`);
      }
      const ans = parse(p.answerText);
      assert.ok(ans, `${tag} 정답 꼴 ${p.answerText}`);
      if (ans.type === 'ratio' || ans.type === 'frac') {
        assert.ok(ans.a !== ans.b && g(ans.a, ans.b) === 1, `${tag} 서로 다른 두 수·gcd 1 ${p.answerText}`);
      }
      if (ans.type === 'frac') assert.ok(ans.a < ans.b && ans.b >= 2, `${tag} 진분수 ${p.answerText}`);
      if (ans.type === 'dec') assert.ok(dp(p.answerText) <= 2 && !/\.\d*0$/.test(p.answerText), `${tag} 소수 ${p.answerText}`);
      if (ans.type === 'pct') assert.ok(/^\d{1,2}%$/.test(p.answerText), `${tag} 자연수 % ${p.answerText}`);
      if (['rate-dec', 'use-salt', 'pct-to-rate'].includes(kind)) assert.ok(lt(ans.v, [1, 1]), `${tag} 비율 < 1`);
      if (p.answerText !== '같아요' && !PICK3.includes(kind)) assert.ok(p.explain.includes(p.answerText.replace(/%$/, '')), `${tag} 해설에 정답 ${p.explain}`);
      if (p.draw && p.draw.type === 'tokens') {
        assert.ok(p.draw.rows.every((r) => r.count >= 1 && r.count <= 9), `${tag} 구슬 ≤ 9`);
      }
      if (kind === 'ratio-whole' || kind === 'rate-whole') { aN += 1; if (sol.a > sol.b) aBig += 1; }
      if (PICK3.includes(kind)) {
        pick3[sol.text] += 1;
        if (sol.text !== '같아요' && sol.amtBig) { amtN += 1; if (sol.amtBig !== sol.text) notAmt += 1; }
      }
    }
    assert.ok(seen.size >= 15, `${kind} 서로 다른 문제 ${seen.size}`);
    if (aN) assert.ok(aBig / aN >= 0.45, `${kind} a > b 비율 ${aBig}/${aN}`);
    if (PICK3.includes(kind)) {
      for (const t of ['가', '나', '같아요']) assert.ok(pick3[t] / 300 >= 0.15, `${kind} ${t} 분포 ${JSON.stringify(pick3)}`);
      assert.ok(pick3['같아요'] / 300 <= 0.3, `${kind} 같아요 많음 ${JSON.stringify(pick3)}`);
      assert.ok(notAmt / amtN >= 0.3, `${kind} 비교하는 양 큰 쪽이 정답 아님 ${notAmt}/${amtN}`);
    }
  }
});

test('오답 seed 300개: 2개·다름·값 범위·자리·메움·다수결·꼴 단서·힌트 꼴', () => {
  for (const kind of KINDS) {
    const pos = [0, 0, 0];
    let slip = 0, maj = 0, majN = 0, lone = 0;
    for (let s = 1; s <= 300; s += 1) {
      const rng = seeded(s * 31 + kind.length);
      const p = C.makeProblem(kind, rng);
      const wrongs = Array.from(C.wrongChoices(p, rng));
      const tag = `${kind} seed ${s}`;
      assert.equal(wrongs.length, 2, tag);
      const all = [p.answerText, ...wrongs.map((w) => w.text)];
      assert.equal(new Set(all).size, 3, `${tag} 글 겹침 ${all}`);
      for (const w of wrongs) {
        assert.ok(C.HINTS[w.mistake], `${tag} 힌트 없는 오개념 ${w.mistake}`);
        const h = C.hintFor(w.mistake, p);
        assert.ok(h.length <= 26, `${tag} 힌트 길이 ${h}`);
        if (kind === 'ratio-read' && !ABOUT.test(p.question)) assert.doesNotMatch(h, ABOUT, `${tag} 「~에 대한」 없는 질문에 그 힌트 ${h}`);
        if (w.mistake === 'count-slip') slip += 1;
      }
      if (PICK3.includes(kind)) {
        assert.deepEqual([...all].sort(), ['가', '나', '같아요'].sort(), `${tag} 비교 보기 ${all}`);
        continue;
      }
      const ps = all.map(parse);
      assert.ok(ps.every((x) => x && x.v && x.v[0] > 0), `${tag} 보기 값 ${all}`);
      ps.forEach((x, i) => {
        if (x.type === 'frac' || x.type === 'ratio') assert.ok(x.a >= 1 && x.b >= 1, tag);
        if (x.type === 'frac') assert.ok(x.b >= 2, `${tag} 분모 1 ${all}`);
        // 셋째 자리는 백분율 → 소수의 「1000으로 나눔」(0.045, 다른 꼴 오답)만
        const p3 = kind === 'pct-to-rate' && i > 0 && wrongs[i - 1].mistake === 'small';
        if (x.type === 'dec' || x.type === 'pct') assert.ok(dp(x.s) <= (p3 ? 3 : 2) && !/\.\d*0$/.test(x.s), `${tag} 소수 자리 ${all}`);
        if (x.type === 'pct') assert.ok(Number(x.s) < 1000, `${tag} 백분율 범위 ${all}`);
      });
      assert.ok(!eq(ps[0].v, ps[1].v) && !eq(ps[0].v, ps[2].v) && !eq(ps[1].v, ps[2].v), `${tag} 값 겹침 ${all}`);
      const rank = ps.filter((x) => lt(x.v, ps[0].v)).length;
      pos[rank] += 1;
      if (ps.filter((x) => sameShape(ps[0], x)).length === 1) lone += 1;
      if (TWO_COL.includes(kind)) {
        // 두 칸 다수결: 칸마다 가장 많이 나온 수(둘 이상 나온 것)와 같은 칸 수
        const score = ps.map((x) => [0, 1].reduce((t, c) => {
          const col = ps.map((y) => (c ? y.b : y.a));
          const mine = c ? x.b : x.a;
          return t + (col.filter((v) => v === mine).length >= 2 ? 1 : 0);
        }, 0));
        const top = Math.max(...score);
        majN += 1;
        if (score.filter((x) => x === top).length === 1 && score[0] === top) maj += 1;
      }
    }
    if (PICK3.includes(kind)) continue;
    for (let i = 0; i < 3; i += 1) {
      assert.ok(pos[i] / 300 < 0.7, `${kind} 정답 자리 ${i} 쏠림 ${pos}`);
      assert.ok(pos[i] / 300 >= 0.1, `${kind} 정답 자리 ${i} 드묾 ${pos}`);
    }
    assert.ok(slip / 600 <= 1 / 3, `${kind} 메움 ${slip}/600`);
    assert.ok(lone / 300 < 0.4, `${kind} 같은 꼴이 정답 하나뿐 ${lone}/300`);
    if (majN) assert.ok(maj / majN < 0.6, `${kind} 두 칸 다수결 ${maj}/${majN}`);
  }
});

test('한 판·연습 마당', () => {
  const LAB_OF = {};
  for (const [lab, ks] of Object.entries(C.PRACTICE_KINDS)) for (const k of ks) LAB_OF[k] = Number(lab);
  const practiceSeen = new Set();
  for (let s = 1; s <= 200; s += 1) {
    for (let lab = 1; lab <= 6; lab += 1) {
      const round = Array.from(C.makeRound(lab, seeded(s * 7 + lab)));
      assert.equal(round.length, 3, `관 ${lab} 3문제`);
      assert.equal(new Set(round.map((p) => p.question + (p.fact || '') + JSON.stringify(p.draw || ''))).size, 3, `관 ${lab} 같은 문제`);
      const kinds = round.map((p) => p.kind);
      const want = {
        1: [['cmp-sub'], ['cmp-div'], ['cmp-sub']],
        2: [['ratio-write', 'ratio-whole'], ['ratio-read'], ['ratio-base']],
        3: [['rate-frac'], ['rate-dec'], ['rate-whole']],
        4: [['use-speed', 'use-density'], ['use-salt'], ['use-compare']],
        5: [['pct-grid'], ['pct-from-dec', 'pct-to-rate'], ['pct-from-frac']],
        6: [['pct-vote'], ['pct-discount'], ['pct-success', 'pct-compare']]
      }[lab];
      kinds.forEach((k, i) => assert.ok(want[i].includes(k), `관 ${lab} 차례 ${kinds}`));
      if (lab === 1) {
        const facts = round.map((p) => /^(\S+) (\d+)개에 \S+ (\d+)/.exec(p.fact));
        assert.equal(new Set(facts.map((m) => m[1])).size, 1, '1관 같은 상황');
        assert.equal(new Set(facts.map((m) => +m[3] / +m[2])).size, 1, '1관 같은 n');
        assert.equal(new Set(facts.map((m) => m[2])).size, 3, '1관 서로 다른 열');
        assert.ok(round.every((p) => p.draw && p.draw.type === 'table'), '1관 표');
      }
    }
    const r7 = Array.from(C.makeRound(7, seeded(s * 11)));
    assert.equal(r7.length, 10, '연습 마당 10문제');
    const k7 = r7.map((p) => p.kind);
    assert.equal(new Set(k7).size, 10, `연습 마당 종류 겹침 ${k7}`);
    for (const k of k7) { assert.ok(PRACTICE.includes(k), `연습 마당 그림 없는 종류 ${k}`); practiceSeen.add(k); }
    for (let lab = 1; lab <= 6; lab += 1) assert.ok(k7.some((k) => LAB_OF[k] === lab), `7관 ${lab}관 종류 ${k7}`);
    for (let i = 1; i < 10; i += 1) assert.notEqual(LAB_OF[k7[i]], LAB_OF[k7[i - 1]], `7관 이웃 같은 관 ${k7}`);
    assert.ok(r7.every((p) => !p.draw), '연습 마당 그림 없음');
  }
  assert.deepEqual([...practiceSeen].sort(), [...PRACTICE].sort(), '연습 마당 판 200개에 모든 종류');
});

test('화면 파일: 실림 순서·상대 경로·인라인 없음·줄 수·대문 카드·퀴즈 6-1·계단 칩', () => {
  const file = 'kids/subjects/math/ratio.html';
  const html = read(file);
  const js = ['math_explorer-shell', 'math_squishy', 'math_explorer-quiz', 'math_explorer-ladder', 'math_choice-slots', 'ratio-core', 'ratio-draw', 'ratio-labs'];
  assertLoadsInOrder(html, 'script', js.map((j) => `./js/${j}.js`), 'ratio61');
  assertLoadsInOrder(html, 'style', ['../../css/math_explorer.css', '../../css/math_ratio.css'], 'ratio61');
  assertRelativeAssets(file, 'script', assetTags(html, 'script').map((t) => t.src));
  assertRelativeAssets(file, 'style', assetTags(html, 'style').filter((t) => !/^https?:/.test(t.src)).map((t) => t.src));
  assertNoInlineStyleOrScript(html, 'ratio61');
  assert.match(html, /<body class="mx-theme-ratio61">/);
  assert.match(html, /href="rule_corr\.html"/);
  assert.match(html, /href="fraction_reduce\.html"/);
  const mathHtml = read('kids/subjects/math/math.html');
  assert.equal(mathHtml.split('href="ratio.html"').length - 1, 2, '수학 대문 두 곳에 카드');
  assert.ok(mathHtml.split('\n').length <= 599, `math.html 598줄 이하 (${mathHtml.split('\n').length - 1})`);
  for (const f of [`${JS}ratio-core.js`, `${JS}ratio-draw.js`, `${JS}ratio-labs.js`, 'kids/css/math_ratio.css', file]) {
    assert.ok(lineCount(f) < 800, `${f} 800줄 미만`);
  }
  const labs = read(`${JS}ratio-labs.js`);
  assert.match(labs, /grade:\s*'6-1'/);
  assert.match(labs, /'4\. 비와 비율'/);
  assert.match(labs, /fractions:\s*true/);
  for (const f of [`${JS}ratio-core.js`, `${JS}ratio-draw.js`, `${JS}ratio-labs.js`]) {
    assert.doesNotMatch(read(f), /speechSynthesis|innerHTML/, f);
    assert.doesNotMatch(read(f), /#[0-9a-fA-F]{3,6}\b|rgba?\(/, `${f} 인라인 색 없음`);
  }
  assert.doesNotMatch(read(`${JS}ratio-core.js`), /Math\.random/, '코어에 Math.random 없음');
});

test('6-1 비와 비율 퀴즈 자료 12제: 3지선다·단원 원문·정답 번호 고르게', () => {
  const data = JSON.parse(read('scripts/data/curriculum/math_6-1_4.json'));
  assert.equal(data.subject, '수학');
  assert.equal(data.grade, '6-1');
  assert.equal(data.unit, '4. 비와 비율');
  assert.equal(data.items.length, 12);
  const cnt = { 1: 0, 2: 0, 3: 0 };
  for (const it of data.items) {
    const tag = it.title;
    assert.equal(it.zone, '탐구퀴즈');
    assert.equal(it.choices.length, 3, tag);
    assert.equal(new Set(it.choices).size, 3, tag);
    cnt[it.answer] += 1;
    assert.ok(it.question.length <= 60, `${tag} 질문 길이`);
    assert.doesNotMatch(JSON.stringify(it), /민수|민서|비례식|비례배분/);
    assert.doesNotMatch(it.explanation, /\d\s*번(?!째)/, tag);
    assert.doesNotMatch(it.question, /\d\s*번(?!째)/, tag);
    checkJosa(it.explanation, tag, true);
  }
  assert.deepEqual(cnt, { 1: 4, 2: 4, 3: 4 });
});
