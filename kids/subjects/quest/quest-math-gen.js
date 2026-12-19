// 5분 퀘스트 수학 단원별 무한 문제 생성기 어댑터 (QuestMathGen) — docs/quest_math_units_spec.md §8
// 11개 핵심 연산 단원의 *-core.js를 4+1 퀘스트 문항 규격으로 변환한다.
// DOM 조작 없음(순수 생성·변환 모듈).
(function (root) {
  'use strict';

  const MAX_RETRIES = 8;

  // 정적 <script> 로드 순서 SSOT (선행 2개 + 연산 11개, 의존성 순: fraction_add → fraction_reduce → unlike/div/div2, math_choice-slots → decdiv → decdiv2)
  const UNIT_FILES = [
    'math_choice-slots.js',
    'add_sub_three-core.js',
    'mul_three_two-core.js',
    'div_by_one-core.js',
    'fraction_add-core.js',
    'fraction_reduce-core.js',
    'mixed_calc-core.js',
    'factor_multiple-core.js',
    'fraction_unlike-core.js',
    'fraction_div-core.js',
    'decimal_div-core.js',
    'fraction_div2-core.js',
    'decimal_div2-core.js'
  ];

  // 지원 단원 11개 매핑 표 (unitKey → 전역 이름·파일명·추출 어댑터)
  const UNIT_SPECS = {
    '3-1::1. 덧셈과 뺄셈': {
      globalName: 'ThreeDigitCore',
      file: 'add_sub_three-core.js',
      kinds: core => core.KIND_ORDER,
      adapt: (core, p, wrongs) => ({
        q: (p.kind === 'est-add' || p.kind === 'est-sub')
          ? core.estQuestion(p)
          : (p.kind === 'box-find' ? '□에 알맞은 수는 얼마일까요?' : '다음을 계산하면 얼마일까요?'),
        formula: core.exprText(p),
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: p.kind === 'box-find'
          ? '□는 반대 셈으로 구해요'
          : ((wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake) : '자릿값을 맞춰 계산해 봐요')
      })
    },
    '3-2::1. 곱셈': {
      globalName: 'MulBigCore',
      file: 'mul_three_two-core.js',
      kinds: core => core.KIND_ORDER,
      adapt: (core, p, wrongs) => ({
        q: p.kind === 'story' ? `${p.fact} ${p.question}` : '다음을 계산하면 얼마일까요?',
        formula: p.kind === 'story' ? '📐 3-2 · 1. 곱셈' : core.exprText(p),
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: (wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake) : '자릿값을 맞춰 곱해 봐요'
      })
    },
    '3-2::2. 나눗셈': {
      globalName: 'DivOneCore',
      file: 'div_by_one-core.js',
      kinds: core => core.KIND_ORDER,
      adapt: (core, p, wrongs) => ({
        q: p.kind === 'story'
          ? `${p.fact} ${p.question}`
          : (p.kind === 'check-value'
            ? `${p.fact} — ${p.question}`
            : (p.kind === 'check-find' ? p.question : '다음을 계산하면 얼마일까요?')),
        formula: (p.kind === 'story' || p.kind === 'check-value' || p.kind === 'check-find')
          ? '📐 3-2 · 2. 나눗셈'
          : core.exprText(p),
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: (wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake) : '나누는 수와 몫을 곱해 확인해 봐요'
      })
    },
    '4-2::1. 분수의 덧셈과 뺄셈': {
      globalName: 'FractionCore',
      file: 'fraction_add-core.js',
      kinds: core => core.KIND_ORDER.filter(k => k !== 'unit-count'),
      adapt: (core, p, wrongs) => ({
        q: '다음을 계산하면 얼마일까요?',
        formula: `${core.token(p.a)} ${p.op === '-' ? '−' : '+'} ${core.token(p.b)}`,
        answerText: core.token(p.answer),
        wrongs: wrongs.map(w => w && w.token),
        hint: p.op === '-' ? '분모는 그대로 두고 분자끼리 빼요' : '분모는 그대로 두고 분자끼리 더해요'
      })
    },
    '5-1::1. 자연수의 혼합 계산': {
      globalName: 'MixCalcCore',
      file: 'mixed_calc-core.js',
      kinds: core => core.MIXED_KINDS.concat(['story', 'story-paren']),
      adapt: (_core, p, wrongs) => {
        const isStory = p.kind === 'story' || p.kind === 'story-paren';
        return {
          q: isStory ? `${p.story} ${p.ask} (바른 식은?)` : '다음을 계산하면 얼마일까요?',
          formula: isStory ? '📐 5-1 · 1. 자연수의 혼합 계산' : p.text,
          answerText: p.answerText,
          wrongs: wrongs.map(w => w && w.token),
          hint: p.kind.indexOf('paren') >= 0
            ? '괄호 안을 먼저 계산해요'
            : '곱셈·나눗셈을 덧셈·뺄셈보다 먼저 계산해요'
        };
      }
    },
    '5-1::2. 약수와 배수': {
      globalName: 'FactorMultCore',
      file: 'factor_multiple-core.js',
      kinds: core => [
        ...core.LAB_KINDS[1], ...core.LAB_KINDS[2], ...core.LAB_KINDS[3],
        ...core.LAB_KINDS[4], ...core.LAB_KINDS[5], ...core.LAB_KINDS[6]
      ],
      adapt: (core, p, wrongs) => ({
        q: (p.fact ? `${p.fact} ` : '') + p.question,
        formula: '📐 5-1 · 2. 약수와 배수',
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: p.explain || ((wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake, p) : '약수와 배수의 관계를 떠올려 봐요')
      })
    },
    '5-1::5. 분수의 덧셈과 뺄셈': {
      globalName: 'FracUnlikeCore',
      deps: ['FractionCore'],
      file: 'fraction_unlike-core.js',
      kinds: core => core.MIXED_KINDS.filter(k => k.indexOf('-reduce') === -1),
      adapt: (_core, p, wrongs) => {
        const fc = root.FractionCore;
        return {
          q: '다음을 계산하면 얼마일까요?',
          formula: `${fc.token(p.a)} ${p.op === '-' ? '−' : '+'} ${fc.token(p.b)}`,
          answerText: p.answerText,
          wrongs: wrongs.map(w => w && w.token),
          hint: p.op === '-' ? '분모를 통분한 뒤 빼고 기약분수로 나타내요' : '분모를 통분한 뒤 더하고 기약분수로 나타내요'
        };
      }
    },
    '6-1::1. 분수의 나눗셈': {
      globalName: 'FracDivCore',
      file: 'fraction_div-core.js',
      kinds: core => Array.from(new Set(core.PRACTICE_KINDS.concat(['mixed-story']))),
      adapt: (core, p, wrongs) => ({
        q: (p.fact ? `${p.fact} ` : '') + p.question,
        formula: p.kind === 'mixed-story' ? '📐 6-1 · 1. 분수의 나눗셈' : (p.expr || '📐 6-1 · 1. 분수의 나눗셈'),
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: p.explain || ((wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake, p) : '나누는 자연수를 역수로 곱해 봐요')
      })
    },
    '6-1::3. 소수의 나눗셈': {
      globalName: 'DecDivCore',
      file: 'decimal_div-core.js',
      kinds: core => Array.from(new Set(core.PRACTICE_KINDS)),
      adapt: (core, p, wrongs) => ({
        q: (p.fact ? `${p.fact} ` : '') + p.question,
        formula: p.expr || '📐 6-1 · 3. 소수의 나눗셈',
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: p.explain || ((wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake, p) : '소수점 자리에 주의해 나눠 봐요')
      })
    },
    '6-2::1. 분수의 나눗셈': {
      globalName: 'FracDiv2Core',
      file: 'fraction_div2-core.js',
      kinds: core => Array.from(new Set(core.PRACTICE_KINDS.concat(['same-story', 'nf-story', 'ff-story']))),
      adapt: (core, p, wrongs) => ({
        q: (p.fact ? `${p.fact} ` : '') + p.question,
        formula: p.kind.slice(-6) === '-story' ? '📐 6-2 · 1. 분수의 나눗셈' : (p.expr || '📐 6-2 · 1. 분수의 나눗셈'),
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: p.explain || ((wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake, p) : '뒤의 분수를 역수로 바꾸어 곱해요')
      })
    },
    '6-2::2. 소수의 나눗셈': {
      globalName: 'DecDiv2Core',
      file: 'decimal_div2-core.js',
      kinds: core => Array.from(new Set(core.PRACTICE_KINDS.concat(['nat-story', 'scale-same']))),
      adapt: (core, p, wrongs) => ({
        q: (p.fact ? `${p.fact} ` : '') + p.question,
        formula: (p.kind === 'nat-story' || p.kind === 'rest-count' || p.kind === 'rest-amount')
          ? '📐 6-2 · 2. 소수의 나눗셈'
          : (p.expr || '📐 6-2 · 2. 소수의 나눗셈'),
        answerText: p.answerText,
        wrongs: wrongs.map(w => w && w.text),
        hint: p.explain || ((wrongs[0] && wrongs[0].mistake) ? core.hintFor(wrongs[0].mistake, p) : '두 수의 소수점을 똑같이 옮겨 계산해요')
      })
    }
  };

  const SUPPORTED_KEYS = Object.keys(UNIT_SPECS);

  function escapeHtml(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function gcd(a, b) {
    let x = Math.abs(a | 0);
    let y = Math.abs(b | 0);
    while (y !== 0) {
      const t = x % y;
      x = y;
      y = t;
    }
    return x || 1;
  }

  function formatReducedRational(num, den) {
    if (!Number.isFinite(num) || !Number.isFinite(den) || den === 0) return null;
    if (num === 0) return '0';
    const g = gcd(num, den);
    const n = num / g;
    const d = den / g;
    return d === 1 ? String(n) : `${n}/${d}`;
  }

  // 값 기반 보기 중복 판정: 분수/대분수는 약분된 유리수 키, 소수는 수치 정규화, 나머지는 공백 정리
  function canonicalValue(str) {
    const s = String(str == null ? '' : str).replace(/\s+/g, ' ').trim();
    if (!s) return '';

    const mixed = s.match(/^(\d+)\s*[과와]\s*(\d+)\s*\/\s*(\d+)$/);
    if (mixed) {
      const w = Number(mixed[1]);
      const n = Number(mixed[2]);
      const d = Number(mixed[3]);
      if (d > 0) return formatReducedRational(w * d + n, d) || s;
    }

    const frac = s.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (frac) {
      const n = Number(frac[1]);
      const d = Number(frac[2]);
      if (d > 0) return formatReducedRational(n, d) || s;
    }

    if (/^-?\d+(?:\.\d+)?$/.test(s)) {
      const num = Number(s);
      if (Number.isFinite(num)) return Object.is(num, -0) ? '0' : String(num);
    }

    return s;
  }

  // FNV-1a 32비트 결정적 해시 (8자리 16진수)
  function hash32(str) {
    const s = String(str == null ? '' : str);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i += 1) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  function hasGenerator(unitKey) {
    const spec = UNIT_SPECS[unitKey];
    if (!spec) return false;
    const core = root[spec.globalName];
    if (!core || typeof core.makeProblem !== 'function' || typeof core.wrongChoices !== 'function') return false;
    if (Array.isArray(spec.deps)) {
      for (let i = 0; i < spec.deps.length; i += 1) {
        if (!root[spec.deps[i]]) return false;
      }
    }
    return true;
  }

  function isValidChoices(ansText, wrongTexts) {
    if (typeof ansText !== 'string' || !ansText.trim()) return false;
    if (!Array.isArray(wrongTexts) || wrongTexts.length < 2) return false;
    const opts = [ansText, wrongTexts[0], wrongTexts[1]];
    const seenRaw = new Set();
    const seenVal = new Set();
    for (let i = 0; i < opts.length; i += 1) {
      if (typeof opts[i] !== 'string' || !opts[i].trim()) return false;
      const trimmed = opts[i].replace(/\s+/g, ' ').trim();
      const canon = canonicalValue(trimmed);
      if (!canon || seenRaw.has(trimmed) || seenVal.has(canon)) return false;
      seenRaw.add(trimmed);
      seenVal.add(canon);
    }
    return true;
  }

  function generateOne(unitKey, opts) {
    const spec = UNIT_SPECS[unitKey];
    if (!spec) return null;
    const core = root[spec.globalName];
    if (!core || typeof core.makeProblem !== 'function' || typeof core.wrongChoices !== 'function') {
      return null;
    }
    const o = opts || {};
    const rand = typeof o.rng === 'function' ? o.rng : Math.random;
    const usedQs = o.usedQs instanceof Set ? o.usedQs : null;
    const isPreview = Boolean(o.isPreview);
    const kindList = spec.kinds(core);
    if (!Array.isArray(kindList) || !kindList.length) return null;

    for (let tries = 0; tries < MAX_RETRIES; tries += 1) {
      const kind = kindList[Math.floor(rand() * kindList.length)];
      let problem;
      let wrongs;
      try {
        problem = core.makeProblem(kind, rand);
        wrongs = core.wrongChoices(problem, rand);
      } catch (e) {
        continue;
      }
      if (!problem || !Array.isArray(wrongs) || wrongs.length < 2) continue;

      let adapted;
      try {
        adapted = spec.adapt(core, problem, wrongs);
      } catch (e) {
        continue;
      }
      if (!adapted || !adapted.q || !adapted.q.trim()) continue;
      if (!isValidChoices(adapted.answerText, adapted.wrongs)) continue;

      const rawQ = String(adapted.q).trim();
      const rawFormula = String(adapted.formula || '').trim();
      const rawAns = String(adapted.answerText).trim();
      const escQ = escapeHtml(rawQ);
      const escFormula = escapeHtml(rawFormula);
      const dedupKey = escFormula ? (escQ + '|' + escFormula) : escQ;
      if (usedQs && usedQs.has(dedupKey)) continue;

      const id = 'mg_' + hash32(unitKey + '|' + rawQ + '|' + rawFormula + '|' + rawAns);
      const qObj = {
        id,
        q: escQ,
        formula: escFormula,
        options: [
          escapeHtml(rawAns),
          escapeHtml(String(adapted.wrongs[0]).trim()),
          escapeHtml(String(adapted.wrongs[1]).trim())
        ],
        answer: 0,
        hint: escapeHtml(adapted.hint || ''),
        source: 'core_math_gen',
        subject: 'math',
        targetChild: 'minsu',
        unitKey
      };
      if (isPreview) qObj.isPreview = true;
      return qObj;
    }
    return null;
  }

  const api = {
    SUPPORTED_KEYS,
    UNIT_FILES,
    hasGenerator,
    canonicalValue,
    hash32,
    generateOne
  };
  root.QuestMathGen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
