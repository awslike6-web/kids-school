// 하루방 보상과 온가족 놀이 도장판: 실제 haru-reward.js·haru-play-store.js·art-reward.js·reward-grant.js를 가짜 노션 위에서 돌린다.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const settle = async () => { for (let i = 0; i < 40; i++) await new Promise(r => setImmediate(r)); };

/** 가족이 함께 쓰는 노션 한 벌. lag=true면 방금 쓴 줄이 조회에 보이지 않는다 */
function cloud() {
  return { rows: [], hidden: [], lag: false, readFail: false, saveFail: false, lostReply: false, payFail: false,
    wallet: { 민서: {}, 민수: {} }, patches: [] };
}
function device(net, { child = 'minseo', name = '민서', store = new Map(), now = Date.parse('2026-12-27T10:00:00+09:00') } = {}) {
  const clock = { now }, toasts = [];
  store.set('currentUserName', name); store.set('currentUser', child === 'minsu' ? 'son' : 'daughter');
  class FakeDate extends Date {
    constructor(...args) { super(...(args.length ? args : [clock.now])); }
    static now() { return clock.now; }
  }
  const window = { currentChild: child, addEventListener() {} };
  const context = vm.createContext({
    window, Date: FakeDate, Intl, setTimeout, clearTimeout, console: { log() {}, warn() {}, error() {} }, alert() {},
    localStorage: { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: k => store.delete(k) },
    calculateLevelInfo: () => ({ level: 1, remainingForNext: 1 }),
    fetch: async (url, options = {}) => {
      if (net.payFail) throw new Error('끊김');
      const body = JSON.parse(options.body);
      if (options.method === 'PATCH') {
        const who = url.split('/').pop();
        net.patches.push({ who, props: body.properties });
        Object.assign(net.wallet[who], body.properties);
        return { ok: true, json: async () => ({}) };
      }
      const who = body.filter.title.equals;
      return { ok: true, json: async () => ({ results: [{ id: who, properties: { ...net.wallet[who] } }] }) };
    }
  });
  for (const path of ['kids/core/reward-grant.js', 'kids/subjects/art/js/art-reward.js', 'kids/subjects/haru/data/haru_plays.js',
    'kids/subjects/haru/js/haru-reward.js', 'kids/subjects/haru/js/haru-play-store.js']) vm.runInContext(read(path), context);
  window.MinminRewardGrant.toast = text => toasts.push(text);
  let seq = 0;
  const playIds = window.HARU_PLAYS.map(play => play.id);
  const board = (who = child) => window.HaruPlayStore.create({
    child: who, playIds, storage: context.localStorage, now: () => clock.now, random: () => (++seq * 0.0137 + store.size * 0.001) % 1,
    stamp: () => new Date(clock.now + 9 * 3600e3).toISOString().slice(0, 19),
    query: async prefix => { if (net.readFail) throw new Error('못 읽음'); return net.rows.filter(row => row.startsWith(prefix) && !net.hidden.includes(row)); },
    append: async title => {
      if (net.saveFail) throw new Error('못 씀');
      net.rows.push(title);
      if (net.lag) net.hidden.push(title);
      if (net.lostReply) throw new Error('답을 못 받음');
    },
    give: window.HaruReward.giverFor(who)
  });
  return { window, context, store, clock, toasts, board, playIds, minute: (n = 1) => { clock.now += n * 60000; } };
}
const candy = (net, who) => net.wallet[who][who === '민수' ? '다이아몬드 개수' : '슬라임 파츠 개수']?.number || 0;
const ticket = (net, who) => net.wallet[who]['소원권 개수']?.number || 0;

test('놀이마다 처음 한 번만 +2, 같은 날 다시 누르면 새로 찍지 않고 다른 날은 횟수만 는다', async () => {
  const net = cloud(), phone = device(net), board = phone.board();
  const first = await board.stampPlay('p58');
  assert.deepEqual([first.fresh, first.prize, first.board.count], [true, 'paid', 1]);
  assert.match(net.rows[0], /^놀이도장::민서::p58::2026-12-27T10:00:00::[0-9a-z]{6}$/);
  assert.equal(net.wallet.민서['하루 경험치'].number, 2);
  const again = await board.stampPlay('p58');
  assert.deepEqual([again.fresh, again.prize, net.rows.length], [false, null, 1]);
  phone.minute(24 * 60);
  const next = await board.stampPlay('p58');
  assert.deepEqual([next.fresh, next.prize, next.board.plays.p58.times], [true, null, 2]);
  assert.equal(candy(net, '민서'), 2);
});

test('여덟 가지를 다 모으면 소원권이 정확히 한 장 나가고, 다른 기기에서 다시 열어도 또 나가지 않는다', async () => {
  const net = cloud(), phone = device(net), board = phone.board();
  let last;
  for (const id of phone.playIds) { last = await board.stampPlay(id); phone.minute(); }
  assert.deepEqual([last.wish, last.board.count, last.board.wish], ['paid', 8, true]);
  assert.equal(candy(net, '민서'), 16);
  assert.equal(ticket(net, '민서'), 1);
  const tablet = device(net).board();
  await tablet.load();
  assert.equal((await tablet.resume()).wish, null);
  assert.equal(ticket(net, '민서'), 1);
});

test('방금 쓴 줄이 노션 조회에 늦게 보여도 두 번 찍거나 소원권을 놓치지 않는다', async () => {
  const net = cloud(), phone = device(net), board = phone.board();
  net.lag = true;
  for (const id of phone.playIds) { await board.stampPlay(id); await board.stampPlay(id); phone.minute(); }
  assert.equal(net.rows.length, 9); // 놀이 8 + 소원권 1
  assert.deepEqual([candy(net, '민서'), ticket(net, '민서')], [16, 1]);
});

test('노션에서 지운 도장은 10분 뒤 그 도장을 찍은 기기에서도 사라지고, 옛 방식으로 적힌 기기 기록도 되살리지 않는다', async () => {
  const net = cloud(), store = new Map(), phone = device(net, { store }), board = phone.board();
  await board.stampPlay('p58'); phone.minute(); await board.stampPlay('p60');
  net.rows.splice(0, 1);
  assert.equal((await board.load()).count, 2); // 조회가 늦는 것일 수 있어 잠깐은 그대로 둔다
  phone.minute(10);
  assert.deepEqual([(await board.load()).plays.p58.times, board.board().plays.p60.times], [0, 1]);
  const old = [0, 1].map(day => `놀이도장::민서::p62::2026-12-${26 + day}T10:00:00::aaaaa${day}`);
  store.set('haru_play_mine_minseo', JSON.stringify(old));
  assert.equal((await board.load()).plays.p62.times, 0);
  store.set('haru_play_mine_minseo', JSON.stringify([...old, '놀이도장::민서::p62::2026-12-27T10:09:00::bbbbbb']));
  assert.equal((await board.load()).plays.p62.times, 1); // 바꾸기 직전에 찍은 것은 늦게 보여도 남는다
  await board.stampPlay('p66');
  assert.equal(Object.keys(JSON.parse(store.get('haru_play_mine_minseo'))).length, 2);
});

test('두 기기가 나눠 찍어 여덟이 되면 다음에 여는 기기가 소원권을 챙긴다', async () => {
  const net = cloud(), phone = device(net), tablet = device(net), a = phone.board(), b = tablet.board();
  net.lag = true;
  for (const id of phone.playIds.slice(0, 4)) await a.stampPlay(id);
  for (const id of phone.playIds.slice(4)) await b.stampPlay(id);
  assert.equal(ticket(net, '민서'), 0);
  net.lag = false; net.hidden = [];
  await a.load();
  assert.equal((await a.resume()).wish, 'paid');
  await b.load();
  assert.equal((await b.resume()).wish, null);
  assert.deepEqual([candy(net, '민서'), ticket(net, '민서')], [16, 1]);
});

test('저장 답을 못 받았으면 같은 이름으로 다시 써서 한 번으로 세고 보상도 한 번 준다', async () => {
  const net = cloud(), phone = device(net), board = phone.board();
  net.lostReply = net.lag = true;
  await assert.rejects(board.stampPlay('p60'));
  net.lostReply = false; phone.minute();
  const retry = await board.stampPlay('p60');
  assert.equal(net.rows[0], net.rows[1]);
  net.hidden = [];
  await board.load();
  assert.deepEqual([retry.prize, board.board().plays.p60.times, candy(net, '민서')], ['paid', 1, 2]);
});

test('저장은 됐는데 화면을 닫았으면 다음에 열 때 보상만 넣는다', async () => {
  const net = cloud(), store = new Map(), phone = device(net, { store });
  net.lostReply = true;
  await assert.rejects(phone.board().stampPlay('p62'));
  net.lostReply = false;
  const reopened = device(net, { store }).board();
  await reopened.load(); await reopened.resume();
  assert.deepEqual([net.rows.length, candy(net, '민서')], [1, 2]);
});

test('읽지 못하거나 쓰지 못하면 도장도 보상도 남지 않는다', async () => {
  for (const fail of ['readFail', 'saveFail']) {
    const net = cloud(), board = device(net).board();
    net[fail] = true;
    await assert.rejects(board.stampPlay('p58'));
    assert.deepEqual([net.rows.length, net.patches.length, board.board().count], [0, 0, 0]);
  }
});

test('같이 논 다른 아이에게는 그 아이의 줄과 지갑으로 들어간다', async () => {
  const net = cloud(), phone = device(net);
  await phone.board('minsu').stampPlay('p66');
  assert.match(net.rows[0], /^놀이도장::민수::p66::/);
  assert.deepEqual([candy(net, '민수'), candy(net, '민서')], [2, 0]);
});

test('보상만 끊기면 대기열에 한 번 들어가고, 연결되면 한 번만 지급된다', async () => {
  const net = cloud(), phone = device(net), board = phone.board();
  net.payFail = true;
  assert.equal((await board.stampPlay('p70')).prize, 'queued');
  await board.resume();
  net.payFail = false;
  await phone.window.MinminRewardGrant.flushQueue(); await settle();
  await board.resume();
  assert.equal(candy(net, '민서'), 2);
});

test('소원권을 얹지 않은 지급은 소원권 수를 그대로 둔다', async () => {
  const net = cloud(), phone = device(net);
  net.wallet.민서['소원권 개수'] = { number: 3 };
  await phone.board().stampPlay('p58');
  assert.equal(ticket(net, '민서'), 3);
});

test('하루방 보상은 종류마다 하루 한 번, 추억 도장은 이야기마다 한 번·하루 세 번이며 실제 지갑에 들어간다', async () => {
  const net = cloud(), phone = device(net), { give } = phone.window.HaruReward;
  assert.deepEqual([give(1, 'workout'), give(1, 'workout'), give(5, 'license')], [true, false, true]);
  assert.deepEqual(['a', 'a', 'b', 'c', 'd'].map(id => give(2, 'stamp', id)), [true, false, true, true, false]);
  await settle();
  assert.equal(candy(net, '민서'), 1 + 5 + 6);
  phone.minute(24 * 60);
  assert.equal(give(1, 'workout'), true);
});

test('첫 도장 보상을 못 넣은 채 다음 날 같은 놀이를 다시 찍어도 첫 보상은 남아서 들어간다', async () => {
  const net = cloud(), phone = device(net), real = phone.window.MinminRewardGrant.grant, board = phone.board('minsu');
  phone.window.MinminRewardGrant.grant = async () => false; // 대기열에도 못 들어간 실패
  assert.equal((await board.stampPlay('p58')).prize, 'failed');
  phone.minute(24 * 60);
  assert.equal((await board.stampPlay('p58')).prize, 'failed');
  assert.equal(board.hasPending(), true);
  phone.window.MinminRewardGrant.grant = real;
  await board.load(); await board.resume();
  assert.deepEqual([candy(net, '민수'), board.hasPending(), board.board().plays.p58.times], [2, false, 2]);
});

test('대기열에도 못 들어간 하루방 보상은 다시 열 때 한 번만 들어간다', async () => {
  const net = cloud(), phone = device(net), real = phone.window.MinminRewardGrant.grant, { give, retry } = phone.window.HaruReward;
  phone.window.MinminRewardGrant.grant = async () => false;
  assert.equal(give(2, 'stamp', 'a'), true);
  await settle();
  phone.window.MinminRewardGrant.grant = real;
  await Promise.all([retry(), retry()]); await retry();
  assert.equal(candy(net, '민서'), 2);
});

/** 저금통 화면 코드를 같은 기기 위에 얹는다 */
function piggy(phone) {
  const context = phone.context, said = [];
  phone.window.speakText = text => said.push(text);
  phone.window.grantReward = (...args) => phone.window.HaruReward.give(...args);
  phone.window.HARU_DATA = { dailyHabits: { piggyBank: { maxCoins: 20, habits: [] }, workout: { exercises: [] }, mind: { moodColors: [] } } };
  Object.assign(context, { document: { getElementById: id => id === 'checkInModalInnerBody' ? {} : null, addEventListener() {}, querySelectorAll: () => [] },
    saveLearningSettingsPatch: async () => ({ ok: true }) });
  vm.runInContext(read('kids/subjects/haru/js/haru-checkin-engine.js'), context);
  return { said, coins: () => phone.window.getPiggyCoins(), press: name => phone.window.recordHabitAction(name),
    checkIn: name => { phone.window.selectCheckInHabit(name, ''); phone.window.selectCheckInWorkout('달리기', ''); phone.window.selectCheckInMood('맑음', '', '', ''); } };
}

test('저금통 20칸을 채우면 가족 소원권이 실제로 1장 들어가고 저금통은 비워진다', async () => {
  const net = cloud(), phone = device(net), bank = piggy(phone);
  phone.window.setPiggyCoins(19);
  bank.press('책 읽기'); await settle();
  assert.deepEqual([ticket(net, '민서'), candy(net, '민서'), bank.coins()], [1, 0, 0]);
});

test('같은 습관은 단추로든 체크인으로든 하루 한 번만 동전이 들어가고 다음 날은 다시 들어간다', async () => {
  const net = cloud(), phone = device(net), bank = piggy(phone);
  for (let i = 0; i < 25; i++) bank.press('책 읽기');
  bank.checkIn('책 읽기');
  assert.equal(bank.coins(), 1);
  bank.press('정리하기'); bank.checkIn('신발 놓기'); bank.checkIn('신발 놓기'); await settle();
  assert.deepEqual([bank.coins(), ticket(net, '민서'), candy(net, '민서')], [3, 0, 1]);
  assert.match(bank.said.at(-1), /새로 적었어요/);
  phone.minute(24 * 60); bank.press('책 읽기');
  assert.equal(bank.coins(), 4);
});

test('저금통 소원권을 못 넣었으면 하루방을 다시 열 때 한 장만 들어간다', async () => {
  const net = cloud(), phone = device(net), real = phone.window.MinminRewardGrant.grant, bank = piggy(phone);
  phone.window.MinminRewardGrant.grant = async () => false;
  phone.window.setPiggyCoins(19); bank.press('책 읽기'); await settle();
  assert.equal(ticket(net, '민서'), 0);
  phone.window.MinminRewardGrant.grant = real;
  await phone.window.HaruReward.retry(); await phone.window.HaruReward.retry();
  assert.equal(ticket(net, '민서'), 1);
});

test('부모 계정에서는 하루방 보상이 나가지 않는다', async () => {
  const net = cloud(), phone = device(net, { name: '아빠' });
  assert.equal(phone.window.HaruReward.give(5, 'license'), false);
  await settle();
  assert.equal(net.patches.length, 0);
});

test('주아 화면은 공용 부품과 같은 전역 이름을 선언하지 않는다 (겹치면 화면 코드 전체가 멈춘다)', () => {
  const shared = ['kids/config.js', 'kids/core/notion-helper.js'].flatMap(f => [...read(f).matchAll(/^(?:var|const|let) (\w+)/gm)].map(m => m[1]));
  assert.ok(shared.includes('INVENTORY_DB_ID'));
  for (const page of ['math', 'gugudan'])
    for (const [, name] of read(`multiverse/jua/${page}.html`).matchAll(/^(?:const|let) (\w+)/gm)) assert.ok(!shared.includes(name), `${page}: ${name}`);
});

test('놀이 자료와 화면이 서로 맞고, 하루방의 보상 호출은 정해진 종류만 쓴다', () => {
  const plays = device(cloud()).window.HARU_PLAYS;
  assert.equal(new Set(plays.map(play => play.id)).size, 8);
  for (const play of plays) assert.ok(['in', 'out', 'both'].includes(play.place) && play.steps.length >= 3 && play.care && !play.id.includes('::'), play.id);
  const html = read('kids/subjects/haru/play_stamp.html'), js = read('kids/subjects/haru/js/haru-play.js');
  for (const [, id] of js.matchAll(/\$\('(\w+)'\)/g)) assert.ok(html.includes(`id="${id}"`), id);
  const kinds = ['haru-checkin-engine', 'haru-safety-quiz', 'haru-special-days', 'haru-timeline-engine', 'haru_common']
    .flatMap(file => [...read(`kids/subjects/haru/js/${file}.js`).matchAll(/grantReward\(\d, ("?\w+"?)/g)].map(match => match[1]));
  assert.deepEqual(kinds.sort(), ['"checkin"', '"license"', '"sky"', '"stamp"', '"story"', '"timeline"', '"workout"']);
});
