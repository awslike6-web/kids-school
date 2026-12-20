// 🔍 수학 탐험관 17개 파일의 문항기록(MathDrill.track)·카운터(MathDrill.counter) 동작 고정 시험
// 리팩토링 묶음 H: 감싸개(makeTrack/makeTracker/makeCounter) 제거 전후 동일한 calls.log 순서·키와 카운터 동작을 검증한다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { unitPage, read, JS } from './explorer-page.mjs';

const btnsOf = (box) => box.all((e) => e.tag === 'button');
const btnText = (box, text) => btnsOf(box).find((b) => b.textContent.includes(text));
const click = (el) => { assert.ok(el, '누를 버튼이 없습니다'); el.click(); };

function drillStoreKey(win, key) {
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return `math_${key}_drill_${win.currentChild || 'minsu'}_${ymd}`;
}

function readDrill(win, key) {
  const raw = win.localStorage.getItem(drillStoreKey(win, key));
  return raw ? JSON.parse(raw) : { solved: 0, gems: 0 };
}

function seedDrill(win, key, solved, gems = 0) {
  win.localStorage.setItem(drillStoreKey(win, key), JSON.stringify({ solved, gems }));
}

// 한 세트를 원하는 유형 하나로 바꿔 연다 (무작위 첫 문제가 다른 유형이면 고친 자리를 지나가지 않는다)
function openKind(unit, core, kind, lab) {
  const p = unitPage(unit, { seed: 7 });
  const C = p.win[core];
  p.problem = C.makeProblem(kind, p.win.Math.random);
  C.makeRound = () => [p.problem];
  // 화면 파일이 직접 부른 기록 자리만 모은다 (공용 문제 카드가 안에서 쓰는 기록과 구분)
  const track = p.win.MathDrill.track;
  p.direct = [];
  p.win.MathDrill.track = (a, b) => { p.direct.push(`g:${a}-${b}`); return track(a, b); };
  p.box = p.open(lab);
  return p;
}

function assertWrongThenDone(log, expectedKey) {
  const keys = log.filter((e) => e[1] === expectedKey);
  const wIdx = keys.findIndex((e) => e[0] === 'wrong');
  const dIdx = keys.findIndex((e) => e[0] === 'done');
  assert.ok(wIdx >= 0, `wrong 기록 없음 (${expectedKey}): ${JSON.stringify(log)}`);
  assert.ok(dIdx > wIdx, `wrong 뒤 done 순서 불일치 (${expectedKey}): ${JSON.stringify(log)}`);
}

test('1. add_sub_nine (as9): 6관 이야기 풀기 renderStorySolve 오답 → 정답', () => {
  const p = openKind('add_sub_nine', 'AddSubNineCore', 'story-solve', 5);
  assert.deepEqual(p.direct, ['g:as9-story-solve']);
  const [right, wrong] = p.problem.op === '+' ? ['더하기', '빼기'] : ['빼기', '더하기'];
  click(btnText(p.box, wrong));
  assert.deepEqual(p.calls.log.map((e) => e.slice(0, 2)), [['wrong', 'g:as9-story-solve']]);
  click(btnText(p.box, right));
  for (const b of btnsOf(p.box)) {
    if (/왜 그럴까|도와줘요|더하기|빼기/.test(b.textContent)) continue;
    b.click();
    if (p.calls.log.some((e) => e[0] === 'done')) break;
  }
  assertWrongThenDone(p.calls.log, 'g:as9-story-solve');
});

test('2. capacity_weight (capwt32): 2관 L와 mL renderFill track wrong → done', () => {
  const p = unitPage('capacity_weight', { seed: 7 });
  const box = p.open(1);
  // 목표: 1L 900mL
  click(btnText(box, '다 부었어요')); // 0mL 오답
  click(btnText(box, '＋1L'));
  click(btnText(box, '＋500mL'));
  for (let i = 0; i < 4; i++) click(btnText(box, '＋100mL'));
  click(btnText(box, '다 부었어요'));
  assertWrongThenDone(p.calls.log, 'g:capwt32-fill');
});

test('3. circle (circle32): 4관 컴퍼스 renderCompass track wrong → done', () => {
  const p = unitPage('circle', { seed: 7 });
  const box = p.open(3);
  // 목표: 반지름 3cm (초기 1cm)
  click(btnText(box, '⭕ 원 그리기')); // 1cm 오답
  click(btnText(box, '▶'));
  click(btnText(box, '▶'));
  click(btnText(box, '⭕ 원 그리기'));
  assertWrongThenDone(p.calls.log, 'g:circle32-compass-r');
});

test('4. classify (sort21): 2관 바구니 나누기 track(sort-play) + counter(perReward:6)', () => {
  const p = unitPage('classify', { seed: 7 });
  seedDrill(p.win, 'sort21', 5, 0);
  const box = p.open(1);
  const baskets = () => btnsOf(box).filter((b) => /빨강|노랑|파랑/.test(b.textContent));
  for (let step = 0; step < 30; step++) {
    if (p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:sort21-sort-play')) break;
    for (const b of baskets()) {
      b.click();
      if (p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:sort21-sort-play')) break;
    }
  }
  assertWrongThenDone(p.calls.log, 'g:sort21-sort-play');
  // 1판 완료 시 counter.add() 2회 호출 (5 → 7, 6번째에서 보상 1회)
  assert.equal(readDrill(p.win, 'sort21').solved, 7);
  assert.equal(p.calls.grant, 1, '6문제마다 보상 1회');
});

test('5. fraction_group (frac32): 1관 묶음으로 분수 renderGroup track wrong → done', () => {
  const p = unitPage('fraction_group', { seed: 7 });
  const box = p.open(0);
  // 귤 12개를 6묶음 → 2개씩
  click(btnText(box, '3개씩'));
  click(btnText(box, '2개씩'));
  assertWrongThenDone(p.calls.log, 'g:frac32-group-make');
});

test('6. length_cm (cm21): 5관 애벌레 키우기 track(bug) + counter(perReward:6)', () => {
  const p = unitPage('length_cm', { seed: 7 });
  seedDrill(p.win, 'cm21', 5, 0);
  const box = p.open(4);
  // 목표: 3cm (1cm로 오답 제출 후 3cm로 정답)
  click(btnText(box, '＋ 1cm'));
  click(btnText(box, '다 됐어요'));
  click(btnText(box, '＋ 1cm'));
  click(btnText(box, '＋ 1cm'));
  click(btnText(box, '다 됐어요'));
  assertWrongThenDone(p.calls.log, 'g:cm21-bug');
  assert.equal(readDrill(p.win, 'cm21').solved, 6);
  assert.equal(readDrill(p.win, 'cm21').gems, 1);
});

test('7. length_m (lenm): 6관 리본 가게 track(ribbon) + counter(perReward:6)', () => {
  const p = unitPage('length_m', { seed: 7 });
  seedDrill(p.win, 'lenm', 5, 0);
  const box = p.open(5);
  // 목표: 1m 10cm
  click(btnText(box, '✂️ 자르기'));
  click(btnText(box, '＋ 1m'));
  click(btnText(box, '＋ 10cm'));
  click(btnText(box, '✂️ 자르기'));
  assertWrongThenDone(p.calls.log, 'g:lenm-ribbon');
  assert.equal(readDrill(p.win, 'lenm').solved, 6);
  assert.equal(p.calls.grant, 1);
});

test('8. mul_group (mul21): 5관 사탕 봉지 track(bag-play) + counter(perReward:6)', () => {
  const p = unitPage('mul_group', { seed: 7 });
  seedDrill(p.win, 'mul21', 5, 0);
  const box = p.open(4);
  // 목표: 2개씩 4봉지 (1봉지로 오답 제출 후 4봉지로 정답 → 총 개수 선택)
  click(btnText(box, '＋ 한 봉지'));
  click(btnText(box, '다 담았어요'));
  for (let i = 0; i < 3; i++) click(btnText(box, '＋ 한 봉지'));
  click(btnText(box, '다 담았어요'));
  for (const b of btnsOf(box)) {
    if (/왜 그럴까|봉지|담았어요/.test(b.textContent)) continue;
    b.click();
    if (p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:mul21-bag-play')) break;
  }
  assertWrongThenDone(p.calls.log, 'g:mul21-bag-play');
  // 봉지 맞추기 + 총 개수 맞추기 2회 누적 (5 → 7, 6번째에서 보상 1회)
  assert.equal(readDrill(p.win, 'mul21').solved, 7);
  assert.equal(readDrill(p.win, 'mul21').gems, 1);
});

test('9. number9 (n9): 1관 담기 renderPutCount · 3관 몇째 renderPickOrder 오답 → 정답', () => {
  const put = openKind('number9', 'NineCore', 'put-count', 0);
  assert.deepEqual(put.direct, ['g:n9-put-count']);
  click(btnText(put.box, '다 담았어요'));
  for (let i = 0; i < put.problem.n; i += 1) click(btnText(put.box, '＋'));
  click(btnText(put.box, '다 담았어요'));
  assert.deepEqual(put.calls.log.map((e) => e.slice(0, 2)), [['wrong', 'g:n9-put-count'], ['done', 'g:n9-put-count']]);

  const pick = openKind('number9', 'NineCore', 'pick-order', 2);
  assert.deepEqual(pick.direct, ['g:n9-pick-order']);
  const animals = pick.box.all((e) => e.cls && e.cls.has('n9-animal-btn'));
  click(animals[pick.problem.index === 0 ? 1 : 0]);
  click(animals[pick.problem.index]);
  assert.deepEqual(pick.calls.log.map((e) => e.slice(0, 2)), [['wrong', 'g:n9-pick-order'], ['done', 'g:n9-pick-order']]);
});

test('10. number_three-twenty (num3): 7관 수 스무고개 track(twenty) + counter(perReward:6)', () => {
  const p = unitPage('number_three', { seed: 7 });
  p.win.setTimeout = (fn) => { fn(); return 0; };
  seedDrill(p.win, 'num3', 5, 0);
  const box = p.open(6);
  const playOne = () => {
    const catOrder = ['📏 크기', '십의 자리', '일의 자리', '백의 자리', '📏 크기'];
    for (const catName of catOrder) {
      if (btnsOf(box).some((b) => b.cls.has('tw20-guess'))) break;
      const catBtn = btnText(box, catName);
      if (catBtn) catBtn.click();
      for (let k = 0; k < 5; k++) {
        if (btnsOf(box).some((b) => b.cls.has('tw20-guess'))) break;
        const chip = btnsOf(box).find((b) => b.cls.has('tw20-chip') && !b.disabled);
        if (!chip) break;
        chip.click();
      }
    }
    const prevDone = p.calls.log.filter((e) => e[0] === 'done' && e[1] === 'g:num3-twenty').length;
    const guesses = btnsOf(box).filter((b) => b.cls.has('tw20-guess'));
    assert.ok(guesses.length >= 1, '맞히기 보기 버튼 생성');
    for (const b of guesses) {
      b.click();
      if (p.calls.log.filter((e) => e[0] === 'done' && e[1] === 'g:num3-twenty').length > prevDone) break;
    }
  };
  // 첫 판은 관 완료(ctx.complete), [한 판 더] 두 번째 판에서 counter.add() 호출
  playOne();
  click(btnText(box, '한 판 더'));
  playOne();
  assert.equal(p.calls.log.filter((e) => e[0] === 'done' && e[1] === 'g:num3-twenty').length, 2);
  assert.equal(readDrill(p.win, 'num3').solved, 6);
  assert.equal(readDrill(p.win, 'num3').gems, 1);
});

test('11. picture_graph (pgraph32): 3관 그림그래프 그리기 renderDraw track wrong → done', () => {
  const p = unitPage('picture_graph', { seed: 7 });
  const box = p.open(2);
  // 해님 마을 43명 → 큰 그림 4 + 작은 그림 3
  click(btnText(box, '다 그렸어요'));
  for (let i = 0; i < 4; i++) click(btnText(box, '큰 그림'));
  for (let i = 0; i < 3; i++) click(btnText(box, '작은 그림'));
  click(btnText(box, '다 그렸어요'));
  assertWrongThenDone(p.calls.log, 'g:pgraph32-pg-draw');
});

test('12. rule_corr (corr51): 6관 요술 상자 counter(기본 perReward=10 유지)', () => {
  // 상자 1개 완료 시 counter.add() 2회: 4→6에서는 보상 없음, 8→10에서 보상 1회 (perReward:6으로 바뀌면 실패)
  for (const [startSolved, expectedGems] of [[4, 0], [8, 1]]) {
    const p = unitPage('rule_corr', { seed: 7 });
    p.win.setTimeout = (fn) => { fn(); return 0; };
    const ElProto = Object.getPrototypeOf(p.win.document.createElement('div'));
    if (!('isConnected' in ElProto)) Object.defineProperty(ElProto, 'isConnected', { get: () => true, configurable: true });
    seedDrill(p.win, 'corr51', startSolved, 0);
    const box = p.open(5);
    click(btnText(box, '1'));
    click(btnText(box, '2'));
    for (const b of btnsOf(box)) {
      if (/왜 그럴까|도와줘요|^[1235]$/.test(b.textContent.trim())) continue;
      b.click();
      if (readDrill(p.win, 'corr51').solved === startSolved + 2) break;
    }
    assert.equal(readDrill(p.win, 'corr51').solved, startSolved + 2);
    assert.equal(readDrill(p.win, 'corr51').gems, expectedGems, `startSolved=${startSolved}일 때 보상=${expectedGems}`);
  }
});

test('13. rule_find (rule2): 6관 무늬 타일 퍼즐 track(puzzle) + counter(perReward:6)', () => {
  const p = unitPage('rule_find', { seed: 7 });
  seedDrill(p.win, 'rule2', 5, 0);
  const box = p.open(5);
  const tiles = () => btnsOf(box).filter((b) => b.cls.has('rf-pal-btn'));
  const slots = () => btnsOf(box).filter((b) => b.cls.has('is-empty'));
  for (let round = 0; round < 10; round++) {
    const empty = slots();
    if (!empty.length || p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:rule2-puzzle')) break;
    empty[0].click();
    for (const t of tiles()) {
      t.click();
      if (slots().length < empty.length || p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:rule2-puzzle')) break;
    }
  }
  assert.ok(p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:rule2-puzzle'));
  assert.equal(readDrill(p.win, 'rule2').solved, 6);
  assert.equal(p.calls.grant, 1);
});

test('14. rule_four (rule41): 1관 수 배열표 renderFill track wrong → done', () => {
  const p = unitPage('rule_four', { seed: 7 });
  const box = p.open(0);
  const blanks = () => btnsOf(box).filter((b) => b.textContent.trim() === '□');
  const numBtns = () => btnsOf(box).filter((b) => /^\d+$/.test(b.textContent.trim()));
  for (let step = 0; step < 6; step++) {
    if (p.calls.log.some((e) => e[0] === 'done')) break;
    const bs = blanks();
    if (bs.length) bs[0].click();
    for (const n of numBtns()) {
      n.click();
      if (blanks().length < bs.length || p.calls.log.some((e) => e[0] === 'done')) break;
    }
  }
  const doneEntry = p.calls.log.find((e) => e[0] === 'done');
  assert.ok(doneEntry && doneEntry[1].startsWith('g:rule41-'), `done 기록 확인: ${JSON.stringify(p.calls.log)}`);
});

test('15. shape_kinds (shape21): 5관 도형 스무고개 track(riddle) + counter(perReward:6)', () => {
  const p = unitPage('shape_kinds', { seed: 7 });
  seedDrill(p.win, 'shape21', 5, 0);
  const box = p.open(4);
  const solveOne = () => {
    for (let i = 0; i < 6; i++) {
      const ready = btnsOf(box).filter((b) => b.cls.has('sk-riddle-card') && !b.disabled);
      if (ready.length === 1) break;
      const chip = btnsOf(box).find((b) => b.cls.has('sk-riddle-chip') && !b.disabled);
      if (!chip) break;
      chip.click();
    }
    const prevDone = p.calls.log.filter((e) => e[0] === 'done' && e[1] === 'g:shape21-riddle').length;
    for (const c of btnsOf(box).filter((b) => b.cls.has('sk-riddle-card') && !b.disabled)) {
      c.click();
      if (p.calls.log.filter((e) => e[0] === 'done' && e[1] === 'g:shape21-riddle').length > prevDone) break;
    }
  };
  // 첫 판은 관 완료(ctx.complete), [한 판 더] 두 번째 판에서 counter.add() 호출
  solveOne();
  click(btnText(box, '한 판 더'));
  solveOne();
  assert.equal(p.calls.log.filter((e) => e[0] === 'done' && e[1] === 'g:shape21-riddle').length, 2);
  assert.equal(readDrill(p.win, 'shape21').solved, 6);
  assert.equal(readDrill(p.win, 'shape21').gems, 1);
});

test('16. table_graph (graph2): 4관 그래프 그리기 track(draw-col) + 6관 우리 반 투표 counter(perReward:6)', () => {
  const p1 = unitPage('table_graph', { seed: 7 });
  const box1 = p1.open(3);
  // 빈 기둥(수영 3명 또는 빈 칸)을 0 상태에서 먼저 확인(오답) 후 칸 수 채워 완료
  click(btnText(box1, '✔ 다 됐어요'));
  const colBtns = btnsOf(box1).filter((b) => b.textContent.trim() === '');
  for (let i = 0; i < colBtns.length; i++) {
    colBtns[i].click();
    click(btnText(box1, '✔ 다 됐어요'));
    if (p1.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:graph2-draw-col')) break;
  }
  assertWrongThenDone(p1.calls.log, 'g:graph2-draw-col');

  const p2 = unitPage('table_graph', { seed: 7 });
  seedDrill(p2.win, 'graph2', 5, 0);
  const box2 = p2.open(5);
  click(btnText(box2, '○'));
  // 투표 카드에 맞춰 버튼을 눌러 그래프 완성 → 가장 많은 항목 선택 → counter 6
  for (let step = 0; step < 30; step++) {
    if (readDrill(p2.win, 'graph2').solved === 6) break;
    for (const b of btnsOf(box2)) {
      if (/왜 그럴까|새 투표|^[○×/]$/.test(b.textContent.trim())) continue;
      b.click();
      if (readDrill(p2.win, 'graph2').solved === 6) break;
    }
  }
  assert.equal(readDrill(p2.win, 'graph2').solved, 6);
  assert.equal(p2.calls.grant, 1);
});

test('17. time_clock (time2): 6관 약속 시계 track(promise) + counter(perReward:6)', () => {
  const p = unitPage('time_clock', { seed: 7 });
  seedDrill(p.win, 'time2', 5, 0);
  const box = p.open(5);
  // 곰곰과 11시 56분: 먼저 오답 → 1분 ▶ 버튼으로 56분까지 이동 후 확인
  click(btnText(box, '✔ 다 됐어요'));
  const plusBtn = btnText(box, '1분 ▶');
  for (let m = 0; m < 60; m++) {
    plusBtn.click();
    click(btnText(box, '✔ 다 됐어요'));
    if (p.calls.log.some((e) => e[0] === 'done' && e[1] === 'g:time2-promise')) break;
  }
  assertWrongThenDone(p.calls.log, 'g:time2-promise');
  assert.equal(readDrill(p.win, 'time2').solved, 6);
  assert.equal(p.calls.grant, 1);
});

const REFACTORED_17 = [
  'add_sub_nine-labs.js', 'capacity_weight-labs.js', 'circle-labs.js',
  'classify-labs.js', 'fraction_group-labs.js', 'length_cm-labs.js',
  'length_m-labs.js', 'mul_group-labs.js', 'number9-labs.js',
  'number_three-twenty.js', 'picture_graph-labs.js', 'rule_corr-labs.js',
  'rule_find-labs.js', 'rule_four-labs.js', 'shape_kinds-labs.js',
  'table_graph-labs.js', 'time_clock-labs.js',
];

test('18. 되돌림 방지: 17개 파일에 MathDrill.track/counter 방어 래퍼가 다시 생기지 않는다', () => {
  for (const file of REFACTORED_17) {
    const src = read(JS + file);
    assert.ok(
      !src.includes("typeof global.MathDrill.track === 'function'"),
      `${file}에 track 방어가 남아 있습니다`
    );
    assert.ok(
      !src.includes("typeof global.MathDrill.counter === 'function'"),
      `${file}에 counter 방어가 남아 있습니다`
    );
  }
});

// 위 시험이 화면으로 지나가지 않는 자리(새 문제로 넘어갈 때 다시 만드는 기록 등)까지 키·사탕 간격을 묶는다.
// 감싸개를 걷어내기 전 main(0981b3de)의 호출과 하나씩 대조한 값이다.
const KIND = 'track(KEY, p.kind)';
const SIX = 'counter(KEY, { perReward: 6 })';
const CALLS = {
  'add_sub_nine-labs.js': [KIND],
  'capacity_weight-labs.js': [KIND, KIND],
  'circle-labs.js': [KIND],
  'classify-labs.js': [SIX, "track(KEY, 'sort-play')", SIX, "track(KEY, 'free-sort')"],
  'fraction_group-labs.js': [KIND, KIND, KIND],
  'length_cm-labs.js': [SIX, "track(KEY, 'bug')", "track(KEY, 'bug')"],
  'length_m-labs.js': [SIX, "track(KEY, 'ribbon')", "track(KEY, 'ribbon')"],
  'mul_group-labs.js': [SIX, "track(KEY, 'bag-play')", "track(KEY, 'bag-play')"],
  'number9-labs.js': [KIND, KIND],
  'number_three-twenty.js': ['counter(conf.key, { perReward: 6 })', "track(key, 'twenty')"],
  'picture_graph-labs.js': [KIND],
  'rule_corr-labs.js': ['counter(KEY)'],
  'rule_find-labs.js': [SIX, "track(KEY, 'puzzle')"],
  'rule_four-labs.js': [KIND],
  'shape_kinds-labs.js': [KIND, SIX, "track(KEY, 'riddle')"],
  'table_graph-labs.js': ["track(KEY, 'draw-col')", SIX],
  'time_clock-labs.js': [KIND, SIX, "track(KEY, 'promise')", "track(KEY, 'promise')"],
};

test('19. 17개 파일의 기록 키와 사탕 간격이 걷어내기 전과 같다', () => {
  assert.deepEqual(Object.keys(CALLS).sort(), [...REFACTORED_17].sort());
  for (const [file, expected] of Object.entries(CALLS)) {
    const calls = [...read(JS + file).matchAll(/MathDrill\.((?:track|counter)\([^;]*?\));/g)].map((m) => m[1]);
    assert.deepEqual(calls, expected, file);
  }
});
