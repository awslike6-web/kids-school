// 1-1 여러 가지 모양 탐험관 시험 (docs/math_1-1_shapes_spec.md): 자료·계산, 관 여섯 개를 실제로 눌러 보기, 옛 기록 열쇠. 노션 미접속.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { unitPage } from './explorer-page.mjs';
import { read, assetTags, assertLoadsInOrder, assertRelativeAssets, assertNoInlineStyleOrScript } from './split-rules.mjs';

const JS = 'kids/subjects/math/js/';
const PAGE = 'kids/subjects/math/shapes.html';
const sb = { window: {} };
vm.createContext(sb);
vm.runInContext(read(`${JS}shapes-core.js`), sb, { filename: 'shapes-core.js' });
const C = sb.window.ShapesCore;
const plain = v => JSON.parse(JSON.stringify(v));

test('1관 문제: 세 모양이 하나씩, 번호는 옛 문제 차례 그대로, 힌트와 도움말은 정답을 말하지 않는다', () => {
  assert.deepEqual(plain(C.ITEMS.map(i => i.name)), ['주사위', '음료수 캔', '농구공', '택배 상자', '기름 드럼통', '축구공', '붉은 벽돌', '통나무 토막', '지구본', '선물 상자']);
  for (let n = 0; n < 200; n += 1) {
    const r = C.makeRound();
    assert.deepEqual(plain(r.map(p => p.kind)).sort(), ['box', 'cylinder', 'sphere']);
    for (const p of r) {
      assert.equal(C.ITEMS[p.no].name, p.name);
      assert.equal(C.ITEMS[p.no].kind, p.kind);
      assert.ok(p.explain.startsWith(`${p.answerText}이에요. `) && !/undefined/.test(p.explain));
    }
  }
  for (const [k, text] of Object.entries(C.HINTS)) for (const o of C.KINDS) if (o !== k) assert.ok(!text.includes(C.NAMES[o]));
  for (const w of C.WORKS) {
    assert.equal(w.steps.length, 3);
    for (const s of w.steps) for (const k of C.KINDS) assert.ok(!`${s.q}${s.tip}`.includes(C.NAMES[k]), s.tip);
  }
});

test('미끄럼틀: 비탈에서 평지로 끊기지 않고, 공이 가장 멀리, 평평한 면은 돌지 않는다', () => {
  const end = id => C.slideAt(id, C.SLIDE_END);
  for (const { id, rolls } of C.SLIDES) {
    const a = C.slideAt(id, 1.2); const b = C.slideAt(id, 1.2001);
    assert.ok(Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 5, id);
    let x = 0;
    for (let t = 0; t <= 3; t += 0.02) { const p = C.slideAt(id, t); assert.ok(p.x >= x && p.x <= 800, id); x = p.x; }
    assert.equal(end(id).angle > 1, rolls);
  }
  assert.ok(end('sphere').x > end('cyl-roll').x && end('cyl-roll').x > end('cyl-stand').x && end('cyl-stand').x >= end('box').x);
});

test('탑: 1·2층에 둥근 면이 있으면 그 층을 알려 주고, 3층은 공이어도 튼튼하다', () => {
  assert.equal(C.weakFloor(['box', 'cyl-stand', 'sphere']), 0);
  assert.equal(C.weakFloor(['box', 'cyl-roll', 'box']), 2);
  assert.equal(C.weakFloor(['sphere', 'cyl-roll', 'box']), 1);
  assert.ok(!C.FLOORS[2].includes('cyl-roll'));
});

test('도화지 자리와 읽는 글', () => {
  assert.deepEqual(plain(C.clamp(-9, 999)), { x: 50, y: 310 });
  for (let n = 0; n < C.MAX_PIECES; n += 1) assert.deepEqual(plain(C.clamp(C.spot(n).x, C.spot(n).y)), plain(C.spot(n)));
  assert.equal(C.speakText('🛢️ □ · △ · ○'), '네모, 세모, 동그라미');
});

// 실제 화면 코드를 가짜 화면에 띄워 눌러 본다. 열쇠는 진짜 LearningLog.keyFor로 만든다
const real = { window: {}, console, setTimeout, clearTimeout };
real.window.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
real.localStorage = real.window.localStorage;
vm.createContext(real);
vm.runInContext(read('kids/core/learning-log.js'), real, { filename: 'learning-log.js' });
const keyFor = (real.window.LearningLog || real.LearningLog).keyFor;

const btns = (box, t) => box.all(e => e.tag === 'button' && e.textContent === t);
const tap = (box, t) => { const b = btns(box, t).at(-1); assert.ok(b, t); b.click(); };
const has = (box, t) => box.all(e => e.textContent.includes(t)).length > 0;
const NAME = plain(C.NAMES);

function open(i) {
  const pg = unitPage('shapes', { child: 'minseo' });
  const log = [];
  pg.win.LearningLog = { keyFor, question: ({ subject, key }) => { assert.equal(subject, '수학'); let bad = false; return { wrong: t => { bad = true; log.push(['wrong', key, t]); }, hint: () => log.push(['hint', key]), done: () => log.push(['done', key]), skip: () => { if (bad) log.push(['skip', key]); } }; } };
  return { pg, log, box: pg.open(i) };
}

test('1관: 기록 열쇠는 s:shape-quiz:번호, 첫 오답은 힌트만·두 번째에 반짝임, 틀리면 다른 물건으로 한 문제 더', () => {
  const { box, log } = open(0);
  const items = () => box.all(e => e.cls.has('mx-question')).map(e => C.ITEMS.find(i => e.textContent.startsWith(i.name + ',')));
  const first = items()[0];
  const wrong = plain(C.KINDS).filter(k => k !== first.kind);
  tap(box, NAME[wrong[0]]);
  assert.equal(box.all(e => e.cls.has('mx-glow')).length, 0);
  assert.ok(has(box, C.HINTS[wrong[0]]));
  tap(box, NAME[wrong[1]]);
  assert.deepEqual(box.all(e => e.cls.has('mx-glow')).map(e => e.textContent), [NAME[first.kind]]);
  for (let i = 0; i < items().length; i += 1) tap(box, NAME[items()[i].kind]);
  assert.equal(items().length, 4);
  assert.equal(items()[3].kind, first.kind);
  assert.notEqual(items()[3], first);
  assert.ok(has(box, '한 판 끝!'));
  const k = `s:shape-quiz:${C.ITEMS.indexOf(first)}`;
  assert.deepEqual(log.slice(0, 4), [['wrong', k, NAME[wrong[0]]], ['wrong', k, NAME[wrong[1]]], ['hint', k], ['done', k]]);
  assert.equal(log.at(-1)[1], `s:shape-quiz:${C.ITEMS.indexOf(items()[3])}_2`);
});

test('1관 살펴보기: 세 모양의 특징 글이 모두 나온다', () => {
  const { box } = open(0);
  tap(box, '📦 모양 돌려 보기');
  for (const [k, short] of [['box', '📦 상자'], ['cylinder', '🥫 둥근기둥'], ['sphere', '⚽ 공']]) {
    tap(box, short); assert.ok(has(box, C.VIEW[k].intro));
    for (const [b, part] of [['평평한 면 찾기', 'flat'], ['둥근 면 찾기', 'round'], ['뾰족한 곳 찾기', 'point']]) { tap(box, b); assert.ok(has(box, C.VIEW[k][part])); }
  }
});

test('2관: 서로 다른 모양 세 가지가 도착해야 마치고, 같은 모양은 세지 않는다', () => {
  const pg = unitPage('shapes', { child: 'minseo' });
  let now = 0; const queue = [];
  pg.win.requestAnimationFrame = f => queue.push(f);
  const box = pg.open(1);
  const run = () => { while (queue.length) { now += 100; queue.shift()(now); } };
  const go = () => { tap(box, '🚀 준비, 출발!'); run(); };
  go(); go(); assert.ok(has(box, '내려 보낸 모양 1 / 3'));
  tap(box, '🛢️ 눕힌 둥근기둥'); go(); assert.ok(has(box, '바퀴처럼 데굴데굴'));
  assert.ok(!has(box, '세 가지를 내려 보냈어요!'));
  tap(box, '⚽ 공 모양'); go(); assert.ok(has(box, '세 가지를 내려 보냈어요!'));
});

test('3관: 무너지면 층을 알려 주고 세지 않으며, 서로 다른 튼튼한 탑 셋이면 마친다', () => {
  const { box } = open(2);
  const floor = (n, t) => tap(box.all(e => e.cls.has('sh-floor'))[3 - n], t);
  const build = () => tap(box, '🏗️ 탑 쌓기!');
  floor(1, '⚽ 공'); build(); assert.ok(has(box, '1층을 바꿔 볼까요?')); assert.ok(has(box, '튼튼한 탑 0 / 3'));
  floor(1, '📦 상자'); build(); build(); assert.ok(has(box, '튼튼한 탑 1 / 3'));
  floor(2, '📦 상자'); build(); floor(3, '📦 상자'); build();
  assert.ok(has(box, '서로 다른 튼튼한 탑을 세 개 쌓았어요!'));
});

test('4관: 기록 열쇠는 s:shape-ws-작품:단계, 틀린 채 작품을 바꾸면 그대로 남고, 다시 조립하면 새로 기록하며, 세 작품이면 마친다', () => {
  const { box, log } = open(3);
  const make = () => ['box', 'cylinder', 'sphere'].forEach(k => tap(box, NAME[k]));
  tap(box, NAME.sphere); make();
  assert.ok(has(box, '모양 로봇을 다 만들었어요!'));
  tap(box, '다시 조립하기'); tap(box, NAME.cylinder); tap(box, '🚗 씽씽 자동차');
  make(); assert.ok(!has(box, '작품 세 개를 모두 만들었어요!'));
  tap(box, '다음 작품 만들기 ▶'); make();
  assert.ok(has(box, '작품 세 개를 모두 만들었어요!'));
  const w = n => [0, 1, 2].map(i => ['done', `s:shape-ws-${n}:${i}`]);
  assert.deepEqual(log, [['wrong', 's:shape-ws-robot:0', NAME.sphere], ...w('robot'), ['wrong', 's:shape-ws-robot:0', NAME.cylinder], ['skip', 's:shape-ws-robot:0'], ...w('car'), ...w('castle')]);
});

test('5관: 잉크를 묻혀야 한 번 찍히고, 세 입체를 찍으면 마치며, 60개에서 멈춘다', () => {
  const { box } = open(4);
  const paper = box.querySelector('.sh-paper');
  const stamp = () => tap(box, '빈자리에 찍기');
  stamp(); assert.equal(paper.children.length, 0); assert.ok(has(box, '먼저 잉크를 묻혀 주세요.'));
  for (const [s, face] of [['상자', '네모가'], ['둥근기둥', '동그라미가'], ['삼각기둥', '세모가']]) { tap(box, s); tap(box, '잉크 묻히기'); stamp(); assert.ok(has(box, `${face} 찍혔어요!`)); }
  stamp(); assert.equal(paper.children.length, 3);
  assert.ok(has(box, '세 가지를 모두 찍어 봤어요!'));
  for (let i = 0; i < 70; i += 1) { tap(box, '잉크 묻히기'); stamp(); }
  assert.equal(paper.children.length, 60);
  tap(box, '도화지 비우기'); assert.equal(paper.children.length, 0);
});

test('6관: 돌리기·지우기·방향키·새 도화지, 세 모양을 쓰면 마치며, 60개에서 멈춘다', () => {
  const { box } = open(5);
  const paper = box.querySelector('.sh-paper');
  const list = () => paper.children.filter(c => c.cls.has('sh-piece'));
  const at = () => list().at(-1).attrs.transform;
  assert.equal(btns(box, '지우기')[0].disabled, true);
  tap(box, '□ 네모'); assert.equal(at(), 'translate(220 150) rotate(0)');
  tap(box, '↻ 돌리기'); paper.on.keydown({ key: 'ArrowRight', preventDefault() {} });
  assert.equal(at(), 'translate(230 150) rotate(45)');
  tap(box, '지우기'); assert.equal(list().length, 0);
  tap(box, '△ 세모'); assert.ok(!has(box, '모두 썼어요!'));
  tap(box, '○ 동그라미'); assert.ok(has(box, '모두 썼어요!'));
  for (let i = 0; i < 70; i += 1) tap(box, '□ 네모');
  assert.equal(list().length, 60);
  tap(box, '새 도화지'); assert.equal(paper.children.length, 1, '밑그림만 남는다');
});

test('화면 파일: 퀴즈 단원, 상대 경로, 싣는 차례, 위 계단 칩, 옛 코드가 남지 않음', () => {
  const pg = unitPage('shapes');
  assert.equal(pg.config.key, 'shape11');
  assert.equal(pg.config.labs.length, 6);
  assert.match(read(`${JS}shapes-labs.js`), /grade: '1-1',\s+unit: '2\. 여러 가지 모양'/);
  const html = read(PAGE);
  for (const kind of ['script', 'style']) assertRelativeAssets(PAGE, kind, assetTags(html, kind).map(t => t.src).filter(s => !/^https?:/.test(s)));
  assertNoInlineStyleOrScript(html);
  assertLoadsInOrder(html, 'script', ['math_explorer-shell.js', 'math_squishy.js', 'math_explorer-quiz.js', 'math_explorer-ladder.js', 'shapes-core.js', 'shapes-draw.js', 'shapes-labs.js'].map(f => './js/' + f));
  assert.match(html, /href="shape_kinds\.html"/);
  assert.match(html, /mx-theme-shape11 mx-grade1/);
  for (const f of ['js/shapes_logic.js', 'js/shapes_viewer.js', 'js/shapes_physics.js', 'js/shapes_stamp.js', 'math_play.css']) assert.equal(fs.existsSync(new URL(`../kids/subjects/math/${f}`, import.meta.url)), false, f);
});
