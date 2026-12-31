// 🎒 방학숙제 디딤돌(KoreanHomework) 시험: 다음 날 열림·저장·조회 이어 읽기·자료 계약 (docs/korean_homework_vocab_spec.md)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync, readdirSync } from 'node:fs';
import { read } from './split-rules.mjs';

// core.js의 공용 초성 함수만 꺼내 쓴다
const getChosung = vm.runInNewContext(`(${read('kids/core/core.js').match(/function getChosung\(str\) \{[\s\S]*?\n\}/)[0]})`);
const plain = (x) => JSON.parse(JSON.stringify(x));
function load(extra = {}) {
  const window = { getChosung, ...extra };
  const sandbox = { window, setTimeout, console };
  vm.createContext(sandbox);
  for (const f of ['kids/subjects/math/js/math_explorer-quiz.js', 'kids/subjects/math/js/math_explorer-ladder.js', 'kids/js/korean_homework_words.js', 'kids/js/korean_homework.js']) {
    vm.runInContext(read(f), sandbox, { filename: f });
  }
  return window;
}
const H = load().KoreanHomework;

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), map: m };
}
const U1 = '[방학숙제 5-1] 1회. 공통된 한자가 쓰인 말 ①';
const KEY = 'korean_homework_v1_minsu';

test('한국 날짜: 자정 앞뒤로 날짜가 바뀐다 (기기 시간대와 무관)', () => {
  assert.equal(H.kstDate(Date.parse('2026-12-31T14:59:59Z')), '2026-12-31');
  assert.equal(H.kstDate(Date.parse('2026-12-31T15:00:00Z')), '2027-01-01');
});

test('다시 만나기는 숙제를 마친 다음 날부터, 부모는 모두 열어 본다', () => {
  const r = { learn: '2026-12-31', paper: '2026-12-31' };
  assert.equal(H.stepsOf({}, '2026-12-31').again, 'closed');
  assert.equal(H.stepsOf({}, '2026-12-31').paperOpen, false);
  assert.equal(H.stepsOf(r, '2026-12-31').again, 'tomorrow');
  assert.equal(H.stepsOf(r, '2027-01-01').again, 'open');
  assert.deepEqual(plain(H.stepsOf({}, '2026-12-31', true)), { learnDone: false, wordsDone: false, wordsOpen: true, paperOpen: true, paperDone: false, again: 'open' });
});

test('숙제 책은 낱말을 익힌 뒤에 열린다. 낱말을 못 불러오면 막지 않고, 이미 푼 회차는 다시 잠그지 않는다', () => {
  const day = '2026-12-31';
  const open = (r, words) => H.stepsOf(r, day, false, words).paperOpen;
  assert.equal(open({ learn: day }, 'ready'), false, '3회처럼 배우기만 마친 회차도 낱말부터');
  assert.equal(open({ learn: day }, 'wait'), false);
  assert.equal(open({ learn: day }, 'none'), true);
  assert.equal(open({ words: day }, 'ready'), false);
  assert.equal(open({ learn: day, words: day }, 'ready'), true);
  assert.equal(open({ learn: day, paper: day }, 'ready'), true);
  assert.equal(H.stepsOf({ learn: day, paper: day }, day, false, 'ready').wordsDone, false, '익히지 않은 것을 익혔다고 하지 않는다');
  const storage = memoryStorage({ currentUser: 'son', currentUserName: '민수' });
  const s = H.openStore({ storage });
  s.markWords(U1);
  assert.deepEqual(plain(s.shared(U1)), { learn: '', paper: '', paid: false, words: s.today() }, '노션에 올릴 몫에 들어간다');
  s.absorb(U1, { learn: day });
  assert.ok(s.get(U1).words, '노션에 아직 없어도 이 기기의 표시는 남는다');
});

test('낱말 익히기: 그 회차 낱말만 등록 순서대로, 네 개씩 묶는다', () => {
  const W = load().KoreanHomeworkWords;
  const rec = (word, level, createdTime) => ({ word, level, createdTime, meaning: `${word} 뜻`, detailContext: '나는 ( )을 봐요.' });
  const got = W.wordsOf([rec('나', U1, '2'), rec('가', U1, '1'), rec('다', '다른 단원', '0'), rec('가', U1, '3')], U1);
  assert.deepEqual(plain(got.map((w) => w.word)), ['가', '나']);
  assert.equal(got[0].example, '나는 가을 봐요.');
  assert.equal(W.firstSounds('손을 흔들다'), 'ㅅㅇ ㅎㄷㄷ');
  assert.deepEqual(plain(W.groupsOf([...'123456789']).map((g) => g.length)), [4, 5]);
  assert.deepEqual(plain(W.groupsOf([...'123456']).map((g) => g.length)), [4, 2]);
  assert.deepEqual(plain(W.groupsOf([])), []);
});

test('저장: 처음 적은 날짜와 보상 표시를 덮지 않고, 다른 회차를 지우지 않는다', () => {
  const storage = memoryStorage({ currentUser: 'son', currentUserName: '민수', [KEY]: '{"다른 회차":{"learn":"2026-12-01"}}' });
  let now = Date.parse('2026-12-28T03:00:00Z');
  const s = H.openStore({ storage, now: () => now });
  assert.equal(s.markLearn(U1), true);
  assert.equal(s.markPaper(U1), true);
  assert.equal(s.markPaid(U1), true);
  now += 86400000;
  assert.equal(s.markPaper(U1), false, '다음 날 또 눌러도 처음 날짜 그대로');
  assert.equal(s.markPaid(U1), false, '보상은 회차마다 한 번');
  assert.deepEqual(JSON.parse(storage.getItem(KEY)), { '다른 회차': { learn: '2026-12-01' }, [U1]: { learn: '2026-12-28', paper: '2026-12-28', paid: true } });
  s.unmarkPaid(U1);
  assert.equal(s.markPaid(U1), true, '지급에 실패하면 다시 받을 수 있다');
});

test('저장: 부모는 저장도 보상도 없고, 로그인이 없으면 화면 안에서만', () => {
  const parent = memoryStorage({ currentUser: 'son', currentUserName: '아빠' });
  const p = H.openStore({ storage: parent });
  assert.equal(p.pays, false);
  assert.equal(p.markLearn(U1), false);
  assert.equal(parent.getItem(KEY), null);
  const guest = memoryStorage();
  const g = H.openStore({ storage: guest });
  assert.equal(g.pays, false);
  assert.equal(g.markLearn(U1), true);
  assert.ok(g.get(U1).learn);
  assert.equal(guest.map.size, 0);
  const broken = memoryStorage({ currentUser: 'son', currentUserName: '민수', [KEY]: '[깨진' });
  assert.deepEqual(plain(H.openStore({ storage: broken }).get(U1)), {});
});

const rich = (t) => ({ type: 'rich_text', rich_text: [{ plain_text: t }] });
function page(id, grade, unit, title) {
  return { id, properties: { 제목: { type: 'title', title: [{ plain_text: title }] }, 단원: rich(unit), 학년: { type: 'select', select: { name: grade } },
    '퀴즈 질문': rich('질문'), '보기 1~4': rich('가\n나\n다'), 정답: { type: 'number', number: 2 }, 해설: rich('풀이'), 힌트: rich('힌트') } };
}
const reply = (body, status = 200) => Promise.resolve({ ok: status < 400, status, json: () => Promise.resolve(body) });

test('조회: 100행이 넘어도 이어 읽고, 회차는 숙제 책 순서·문항은 번호 순서', async () => {
  const bodies = [];
  const w = load({ fetch: (url, init) => {
    const b = JSON.parse(init.body); bodies.push(b);
    return b.start_cursor
      ? reply({ results: [page('c', '5-1', '[방학숙제 5-1] 2회. 나', 'Q01'), page('d', '5-1', U1, 'Q01')], has_more: false })
      : reply({ results: [page('a', '5-1', '[방학숙제 5-1] 10회. 다', 'Q01'), page('b', '5-1', U1, 'Q02')], has_more: true, next_cursor: 'n2' });
  } });
  const got = await w.KoreanHomework.loadRounds();
  assert.equal(got.fail, '');
  assert.deepEqual(plain(got.rounds.map((r) => r.title)), ['1회. 공통된 한자가 쓰인 말 ①', '2회. 나', '10회. 다']);
  assert.deepEqual(plain(got.rounds[0].items.map((i) => i.id)), ['d', 'b']);
  assert.equal(bodies.length, 2);
  assert.equal(bodies[1].start_cursor, 'n2');
  assert.deepEqual(bodies[0].filter.and.map((f) => f.property), ['과목', '구역', '단원']);
  assert.ok(bodies[0].sorts.length, '정렬이 없으면 쪽 경계에서 행이 빠진다');
});

test('조회 실패: 빈 결과·가족 키·끊김을 나누고, 키 문제는 다시 묻지 않는다', async () => {
  const run = async (fn) => { let n = 0; const w = load({ fetch: () => { n += 1; return fn(n); } }); const g = await w.KoreanHomework.loadRounds({ wait: () => Promise.resolve() }); return [g.fail, n]; };
  assert.deepEqual(await run(() => reply({ results: [] })), ['empty', 1]);
  assert.deepEqual(await run(() => reply({}, 401)), ['key', 1]);
  assert.deepEqual(await run(() => Promise.reject(new Error('끊김'))), ['offline', 3]);
  assert.deepEqual(await run((n) => (n === 1 ? reply({}, 502) : reply({ results: [page('a', '5-1', U1, 'Q01')] }))), ['', 2]);
});

test('다시 만나기 ✅: 그 회차 낱말만, 기기나 노션 숙련도가 1 이상이면 센다', () => {
  const parse = (t) => ({ c: Number(String(t || '').split('|')[0]) || 0 });
  const recs = [{ id: 'a', level: U1, mastery: '' }, { id: 'b', level: U1, mastery: '2|2026-12-29|' }, { id: 'c', level: U1, mastery: '' }, { id: 'd', level: '다른 단원', mastery: '3||' }];
  assert.equal(H.metCount(recs, U1, { items: { a: { c: 1 } } }, parse), 2);
  assert.equal(H.questUrl(U1, 'minsu').split('unit=')[1], encodeURIComponent(U1));
});

test('오늘은 여기부터: 다시 만날 회차 하나와 풀다 만 회차(없으면 다음 회차) 하나', () => {
  const st = (learnDone, paperDone, again, met = false) => ({ learnDone, paperDone, again, met });
  const pick = (states) => plain(H.pickToday(states.map((_, i) => i + 1), (r) => states[r - 1]));
  assert.deepEqual(pick([st(false, false, 'closed'), st(false, false, 'closed')]), [1], '처음에는 첫 회차');
  assert.deepEqual(pick([st(true, true, 'tomorrow'), st(false, false, 'closed')]), [2], '내일 열리는 회차는 아직');
  assert.deepEqual(pick([st(true, true, 'open'), st(true, true, 'open'), st(false, false, 'closed'), st(true, false, 'closed')]), [1, 4], '풀다 만 회차가 먼저');
  assert.deepEqual(pick([st(true, true, 'open', true)]), [], '다 마치면 비운다');
});

const files = (dir) => readdirSync(`scripts/data/${dir}`).filter((f) => /^korean_.*_hw\d+\.json$/.test(f)).sort();
const json = (dir, f) => JSON.parse(readFileSync(`scripts/data/${dir}/${f}`, 'utf8'));

test('등록 자료: 문항과 낱말의 단원 이름이 글자까지 같다', () => {
  assert.deepEqual(files('curriculum'), files('voca'));
  for (const f of files('curriculum')) {
    const q = json('curriculum', f), v = json('voca', f);
    assert.equal(q.unit, v.unit, f);
    assert.equal(q.grade, v.grade, f);
    assert.ok(q.unit.startsWith(`${H.UNIT_HEAD}${q.grade}] `), q.unit);
    assert.ok(v.voca.length >= 9, '3단계 레슨은 9개부터');
    assert.ok(q.items.length >= 8, f);
  }
});

test('등록 자료: 두 책의 17회차가 빠짐없이 책 순서대로 있다', () => {
  for (const g of ['5-1', '5-2']) {
    const units = files('curriculum').map((f) => json('curriculum', f)).filter((q) => q.grade === g).map((q) => q.unit);
    const nums = units.map((u) => Number(u.match(/\] (\d+)회\. /)[1])).sort((a, b) => a - b);
    assert.deepEqual(nums, Array.from({ length: 17 }, (_, i) => i + 1), g);
    assert.equal(new Set(units.map((u) => u.split('회. ')[1])).size, 17, '제목이 겹치지 않는다');
  }
});

test('등록 자료: 빈칸 앞뒤 조사가 낱말의 받침과 맞는다', () => {
  const needs = { 이에요: true, 예요: false, 을: true, 를: false, 이: true, 가: false, 은: true, 는: false };
  for (const f of files('voca')) for (const v of json('voca', f).voca) {
    const m = v.detail.match(/\( \)(이에요|예요|을|를|이|가|은|는)(?=[\s.,]|$)/);
    if (m) assert.equal((v.word.charCodeAt(v.word.length - 1) - 0xAC00) % 28 > 0, needs[m[1]], `${f} ${v.word}: ${v.detail}`);
  }
});

test('다시 만나기: 모든 낱말이 5분 퀘스트에서 보기 셋과 하나뿐인 정답으로 나온다', () => {
  const sb = { window: {}, localStorage: memoryStorage(), console };
  vm.createContext(sb);
  for (const f of ['kids/subjects/quest/quest-questions.js', 'kids/subjects/quest/quest-mastery.js']) vm.runInContext(read(f), sb, { filename: f });
  const M = sb.window.QuestMastery;
  for (const f of files('voca')) {
    const all = json('voca', f).voca.map((v, i) => ({ id: `w${i}`, word: v.word, meaning: v.meaning, detail: v.detail, wordType: v.type, isDictation: false }))
      .map((v) => ({ ...v, kind: M.classify(v) }));
    for (const item of all) {
      assert.equal(item.kind, 'word', item.word);
      if (/\( \)/.test(item.detail)) {
        const fill = M.buildFillBlank(item, all, 'ko', Math.random);
        assert.equal(fill.mode, 'choice', item.word);
        assert.equal(new Set(fill.options).size, 3, item.word);
        assert.equal(fill.options[fill.answer], item.word);
      }
      for (const level of [1, 2, 3]) {
        const q = M.buildQuestion(item, level, all, { rng: () => 0.9, lang: 'ko', subj: 'korean', maxChunks: 5 }, {});
        assert.ok(q.q && !/undefined/.test(q.q), item.word);
        if (level < 3) assert.equal(new Set(q.options).size, 3, item.word);
      }
    }
  }
});

test('낱말 익히기: 34회차 모든 낱말이 보기 셋으로 나오고 힌트가 정답을 말하지 않는다', () => {
  const W = load().KoreanHomeworkWords;
  for (const f of files('voca')) {
    const v = json('voca', f);
    const words = W.wordsOf(v.voca.map((x) => ({ word: x.word, meaning: x.meaning, detailContext: x.detail, level: v.unit })), v.unit);
    assert.equal(words.length, v.voca.length, f);
    assert.equal(new Set(words.map((w) => w.meaning)).size, words.length, `${f} 뜻이 같은 낱말`);
    for (const w of words) {
      const q = W.questionOf(w, words, () => 0.5);
      assert.equal(new Set(q.choices).size, 3, w.word);
      assert.equal(q.choices[q.answer], w.word);
      assert.ok(!q.hint.includes(w.word) && !q.question.includes(w.word), `${f} ${w.word}`);
      assert.doesNotMatch(q.explain, /\(\s*\)/);
    }
  }
});

test('등록 자료: 첫 힌트가 정답을 말하지 않고, 풀이에 보기 번호가 없다', () => {
  for (const f of files('curriculum')) for (const i of json('curriculum', f).items) {
    const answer = i.choices[i.answer - 1].replace(/\s/g, '');
    assert.ok(i.hint && !i.hint.replace(/\s/g, '').includes(answer), `${f} ${i.title}`);
    assert.doesNotMatch(i.explanation, /[1-4]번/);
    assert.equal(new Set(i.choices).size, 3, i.title);
  }
});

test('등록 자료: 낱말은 문장 문제로 바뀌지 않는 어휘유형, 뜻풀이는 32자 안', () => {
  for (const f of files('voca')) for (const v of json('voca', f).voca) {
    assert.equal(v.type, '단어', v.word);
    assert.ok(v.meaning.length <= 32 && !v.meaning.includes(v.word), v.word);
    assert.ok((v.detail.match(/\(\s*\)/g) || []).length <= 1, v.word);
  }
});

test('용어방: 방학숙제는 교과 단원과 섞이지 않고, 없으면 묶음도 없다', () => {
  const sb = { window: {}, document: { addEventListener() {} }, localStorage: memoryStorage(), console };
  sb.window.QuestMastery = undefined;
  vm.createContext(sb);
  vm.runInContext(read('kids/js/korean_voca.js'), sb);
  const build = (recs) => plain(sb.window.KoreanVoca.buildUnitGroups(recs));
  const book = { level: '1. 작품에 대한 의견을 나누어요', grades: ['5-2'] };
  const groups = build([book, { level: U1, grades: ['5-1'] }]);
  assert.deepEqual(groups.map((g) => g.title), ['교과 단원', '센터 회차', '방학숙제']);
  assert.deepEqual(groups[0].children.flatMap((c) => c.items.map((i) => i.id)), [book.level]);
  assert.equal(groups[2].children[0].items[0].id, U1);
  assert.equal(build([book]).length, 2);
});

test('화면 파일: 과목을 수학 부품보다 먼저 정하고, 국어방은 민수에게만 카드를 준다', () => {
  const html = read('kids/subjects/korean/homework.html');
  assert.ok(html.indexOf("window.currentSubject = '국어'") > 0 && html.indexOf("window.currentSubject = '국어'") < html.indexOf('src="../math/js/math_explorer-shell.js'));
  assert.ok(html.indexOf('korean_homework_words.js') < html.indexOf('/korean_homework.js'), '낱말 부품 먼저');
  const room = read('kids/subjects/korean/korean.html');
  const cards = room.slice(room.indexOf("cards: (child) => child === 'minseo'"));
  assert.ok(cards.indexOf('homework.html') > cards.indexOf('핵심 용어방'), '민수 목록 쪽');
  assert.equal(room.split('homework.html').length, 2);
  assert.doesNotMatch(read('kids/js/korean_homework.js'), /speechSynthesis/);
});
