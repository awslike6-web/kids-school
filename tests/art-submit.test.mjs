// 작품 내기 → 부모님 도장 → 보너스 (docs/art_studio_spec.md §12-2). 실제 노션·우체통을 부르지 않는다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import path from 'node:path';
import { root, read, lineCount } from './split-rules.mjs';
import { createBrowser, deviceStorage, fakeServer } from './family-mail-browser.mjs';

const require = createRequire(import.meta.url);
const load = file => require(path.join(root, file));
const ArtStamp = load('kids/subjects/art/js/art-stamp.js'), ArtSubmit = load('kids/subjects/art/js/art-submit.js');
const StampPage = load('kids/common_space/art-stamp-page.js');
const QUEUE = 'MINMIN_REWARD_QUEUE_V1', GALLERY = '3dfa27115b688010a85be385f91d64ee';

function memory() {
    const kept = new Map();
    return { kept, getItem: key => kept.has(key) ? kept.get(key) : null, setItem: (key, value) => kept.set(key, String(value)), removeItem: key => kept.delete(key) };
}
// 노션 카드와 임시 보관소를 흉내 낸다. net.down이면 연결이 끊긴 것
function cloud() {
    const cards = new Map(), queue = new Map(), box = { cards, queue, calls: [], down: false, patchDown: false, cardFails: false };
    const reply = (status, body) => ({ ok: status < 300, status, json: async () => body });
    const cardBody = (id, card) => ({ id, archived: Boolean(card.archived), properties: { '부모 도장': { select: card.stamp ? { name: card.stamp } : null } } });
    box.fetch = async (url, init = {}) => {
        const { pathname, searchParams } = new URL(url), method = init.method || 'GET';
        box.calls.push({ method, pathname, body: init.body && JSON.parse(init.body), silent: init.familyAuthSilent });
        if (box.down) throw new TypeError('끊김');
        if (pathname.startsWith('/v1/pages/')) {
            const id = pathname.split('/').pop(), card = cards.get(id);
            if (!card) return reply(404, {});
            if (method === 'PATCH') {
                if (box.patchDown) return reply(503, {});
                card.stamp = JSON.parse(init.body).properties['부모 도장'].select.name;
            }
            return reply(200, cardBody(id, card));
        }
        if (pathname === '/api/pending-media') {
            const id = searchParams.get('id');
            if (!id) return reply(200, { items: [...queue.values()].map(({ image, ...rest }) => rest) });
            return queue.has(id) ? reply(200, queue.get(id)) : reply(404, {});
        }
        if (pathname.endsWith('/query')) return reply(200, { results: [...cards].filter(([, card]) => card.stamp === '기다림').map(([id, card]) => ({ id, properties: {
            '작가의 한마디/일기본문': { rich_text: [{ plain_text: card.title || '' }] }, '주인공': { select: { name: '민서' } }, '날짜': { date: { start: '2026-12-14' } } } })) });
        if (pathname.startsWith('/v1/blocks/')) return reply(200, { results: (cards.get(pathname.split('/')[3]) || {}).blocks || [] });
        return reply(404, {});
    };
    box.upload = async payload => {
        box.calls.push({ upload: payload });
        if (box.down) throw Object.assign(new Error('인터넷 연결이 불안정해요.'), { friendly: true });
        if (queue.has(payload.id)) { const { image, ...rest } = queue.get(payload.id); return { ...rest, duplicate: true }; }
        const page = box.cardFails ? null : `page-${cards.size + 1}`;
        if (page) cards.set(page, { title: payload.memo });
        queue.set(payload.id, { ...payload, notionPageId: page });
        if (box.lostReply) { box.lostReply = false; throw Object.assign(new Error('인터넷 연결이 불안정해요.'), { friendly: true }); }
        return { status: 'ok', id: payload.id, notionPageId: page };
    };
    return box;
}
function studio({ child = 'minseo', childName = '민서', storage = memory(), net = cloud(), grant, locks } = {}) {
    const box = { at: new Date(2026, 11, 14, 15, 0, 0).getTime(), storage, net, grants: [] };
    box.log = ArtStamp.createLog({ child, storage });
    const api = ArtStamp.createApi({ fetch: net.fetch, base: 'https://worker.test' });
    box.open_ = () => ArtStamp.createCollector({ child, storage, log: box.log, api, now: () => box.at, locks, grant: async (...args) => { box.grants.push(args); return grant ? grant(args, box) : true; } });
    box.collect = () => box.open_().collect();
    box.submitter = () => ArtSubmit.createSubmitter({ childName, log: box.log, send: net.upload, open: box.open_().open, now: () => new Date(box.at) });
    return box;
}
const uploads = net => net.calls.filter(call => call.upload).map(call => call.upload);

test('내기: 퀵업로드 형식으로 보내고 카드에 「기다림」을 적는다. 하루 한 작품', async () => {
    const box = studio(), submitter = box.submitter();
    assert.equal(submitter.today, null);
    const entry = await submitter.submit('우리 가족', 'data:image/jpeg;base64,AA');
    const [sent] = uploads(box.net);
    assert.deepEqual([sent.author, sent.category, sent.memo, sent.date, sent.createNotionPage], ['민서', '작품', '우리 가족', '2026-12-14', true]);
    assert.match(sent.id, /^up_\d+_[a-z0-9]+$/);
    assert.equal(sent.filename, '20261214_150000.jpg');
    assert.equal(entry.state, 'wait');
    assert.equal(box.net.cards.get('page-1').stamp, '기다림');
    await assert.rejects(submitter.submit('또', 'x'), /이미 냈어요/);
    assert.equal(submitter.today.title, '우리 가족');
    box.at += 86400000;
    await submitter.submit('다음 날', 'x');
    assert.equal(box.log.all().length, 2);
    const minsu = studio({ child: 'minsu', childName: '민수', storage: box.storage, net: box.net });
    await minsu.submitter().submit('로봇', 'x'); // 같은 컴퓨터여도 아이마다 따로 센다
    assert.equal(uploads(box.net).at(-1).author, '민수');
});

test('내기: 끊기면 같은 번호와 파일 이름으로 다시 보내 카드가 하나만 생긴다', async () => {
    const box = studio(), submitter = box.submitter();
    box.net.lostReply = true; // 서버에는 도착했는데 응답을 못 받음
    await assert.rejects(submitter.submit('첫 제목', 'x'), /불안정/);
    assert.equal(submitter.today, null, '보내다 끊긴 것은 다시 낼 수 있다');
    box.at += 5000;
    const entry = await box.submitter().submit('바꾼 제목', 'y');
    const [first, second] = uploads(box.net);
    assert.deepEqual([second.id, second.filename], [first.id, first.filename]);
    assert.equal(box.net.cards.size, 1);
    assert.deepEqual([entry.title, entry.state], ['첫 제목', 'wait'], '서버에 있는 제목을 따른다');
    const both = studio().submitter();
    const results = await Promise.allSettled([both.submit('a', 'x'), both.submit('b', 'x')]);
    assert.deepEqual(results.map(item => item.status), ['fulfilled', 'rejected']);
});

test('내기: 장부를 못 적으면 보내지 않고, 노션 카드를 못 만들면 도장을 기다리지 않는다', async () => {
    const full = studio(); full.storage.setItem = () => { throw new Error('가득 참'); };
    await assert.rejects(full.submitter().submit('a', 'x'), /자리가 없어요/);
    assert.equal(uploads(full.net).length, 0);
    const box = studio(); box.net.cardFails = true;
    const entry = await box.submitter().submit('a', 'x');
    assert.deepEqual([entry.state, entry.noCard], ['done', true]);
    assert.deepEqual(await box.collect(), []);
});

test('내기: 먼저 보낸 것이 아직 카드를 만드는 중이면 낸 것으로 보고, 나중에 번호를 찾는다', async () => {
    const box = studio();
    box.log.put({ id: 'up_1_a', file: 'f.jpg', day: '2026-12-14', at: box.at, title: '그림', page: null, state: 'send' });
    box.net.queue.set('up_1_a', { id: 'up_1_a', memo: '그림', notionPageId: null });
    await box.submitter().submit('그림', 'x');
    assert.equal(box.submitter().today.title, '그림');
    box.net.cards.set('page-9', { title: '그림' }); box.net.queue.get('up_1_a').notionPageId = 'page-9';
    await box.collect();
    assert.equal(box.net.cards.get('page-9').stamp, undefined, '2분 안에는 건드리지 않는다');
    box.at += 121000;
    await box.collect();
    assert.equal(box.net.cards.get('page-9').stamp, '기다림');
});

test('도장: 찍히면 보너스 10개를 한 번만 넣고 알린다', async () => {
    const box = studio();
    await box.submitter().submit('우리 가족', 'x');
    assert.deepEqual(await box.collect(), []);
    box.net.cards.get('page-1').stamp = '엄마';
    assert.deepEqual(await box.collect(), [{ title: '우리 가족', by: '엄마', result: 'paid' }]);
    const [amount, silent, type, context] = box.grants[0];
    assert.deepEqual([amount, silent, type, context.childName, context.currentTheme, context.subject], [10, true, null, '민서', '슬라임', '미술']);
    assert.equal(context.id, `art-stamp-${box.log.all()[0].id}`);
    assert.deepEqual(await box.collect(), []);
    assert.equal(box.grants.length, 1);
    assert.ok(box.net.calls.filter(call => call.method).every(call => call.silent), '화면을 열 때 가족 키 창을 띄우지 않는다');
});

test('도장: 두 탭이 함께 열려도 한 번만 넣는다', async () => {
    let chain = Promise.resolve();
    const locks = { request: (name, run) => (chain = chain.then(run)) };
    for (const lock of [locks, undefined]) {
        const box = studio({ locks: lock });
        await box.submitter().submit('a', 'x');
        box.net.cards.get('page-1').stamp = '아빠';
        const got = await Promise.all([box.collect(), box.collect()]);
        assert.equal(box.grants.length, 1);
        assert.equal(got.flat().length, 1);
    }
});

test('도장: 「기다림」을 못 적었으면 다음에 적되, 이미 찍힌 도장은 덮지 않는다', async () => {
    const box = studio(); box.net.patchDown = true;
    assert.equal((await box.submitter().submit('a', 'x')).state, 'card');
    box.net.patchDown = false;
    await box.collect();
    assert.equal(box.net.cards.get('page-1').stamp, '기다림');
    const early = studio(); early.net.patchDown = true;
    await early.submitter().submit('a', 'x');
    early.net.patchDown = false; early.net.cards.get('page-1').stamp = '엄마';
    assert.equal((await early.collect())[0].by, '엄마');
    assert.equal(early.net.cards.get('page-1').stamp, '엄마');
});

test('도장: 부모 계정이면 아이 보너스를 건드리지 않고, 못 넣으면 다음에 다시, 끊기면 대기열에 맡긴다', async () => {
    const box = studio();
    await box.submitter().submit('a', 'x');
    box.net.cards.get('page-1').stamp = '아빠';
    box.storage.setItem('currentUserName', '아빠');
    assert.deepEqual(await box.collect(), []);
    box.storage.setItem('currentUserName', '민서');
    assert.equal((await box.collect()).length, 1);

    let fail = true;
    const retry = studio({ grant: () => { if (fail) throw new Error('못 넣음'); return true; } });
    await retry.submitter().submit('a', 'x'); retry.net.cards.get('page-1').stamp = '아빠';
    assert.deepEqual(await retry.collect(), []);
    fail = false;
    assert.equal((await retry.collect())[0].result, 'paid');

    const offline = studio({ grant: (args, { storage }) => { storage.setItem(QUEUE, JSON.stringify({ [args[3].id]: {} })); return false; } });
    await offline.submitter().submit('a', 'x'); offline.net.cards.get('page-1').stamp = '아빠';
    assert.equal((await offline.collect())[0].result, 'queued');
    assert.deepEqual(await offline.collect(), []);
    assert.equal(offline.grants.length, 1);
});

test('도장: 넣는 중에 나가면 1분 뒤 같은 번호로 한 번만 다시 넣는다', async () => {
    const box = studio({ grant: (args, { grants }) => grants.length === 1 ? new Promise(() => {}) : true });
    await box.submitter().submit('a', 'x'); box.net.cards.get('page-1').stamp = '아빠';
    box.collect();
    while (!box.grants.length) await new Promise(setImmediate);
    assert.deepEqual(await box.collect(), []);
    box.at += 60000;
    assert.deepEqual(await box.collect(), [{ title: 'a', by: '아빠', result: 'paid' }]);
    assert.equal(box.grants[0][3].id, box.grants[1][3].id);
    box.at += 60000;
    await box.collect();
    assert.equal(box.grants.length, 2);
});

test('도장: 도착하지 않은 것과 지워진 카드는 정리하고, 인터넷이 끊기면 그대로 둔다', async () => {
    const box = studio(); box.net.down = true;
    await assert.rejects(box.submitter().submit('a', 'x'));
    box.at += 121000;
    await box.collect();
    assert.equal(box.log.all().length, 1);
    box.net.down = false;
    await box.collect();
    assert.equal(box.log.all().length, 1, '다른 지역으로 접속해 안 보이는 것일 수 있다');
    box.at += 7 * 86400000;
    await box.collect();
    assert.equal(box.log.all().length, 0);
    await box.submitter().submit('b', 'x');
    box.net.down = true; await box.collect();
    assert.equal(box.log.all()[0].state, 'wait');
    box.net.down = false; box.net.cards.get('page-1').archived = true;
    await box.collect();
    assert.equal(box.log.all()[0].state, 'done');
    box.storage.kept.set('art_submit_minseo', '{깨짐');
    assert.deepEqual(await box.collect(), []);
});

// ---------- 우체통 ----------
function mailbox(storage, server = fakeServer()) {
    const browser = createBrowser({ html: read('lobby.html'), storage, fetch: server.fetch, watch: '' });
    browser.load('kids/core/family-mail.js');
    return { browser, server, mail: browser.window.FamilyMail };
}
test('우체통: 한 컴퓨터에서 아이마다 자기 이름으로 보내고, 기기 주인 등록은 그대로다', async () => {
    const { browser, server, mail } = mailbox(deviceStorage());
    const owner = browser.localData.get('familyMailDevice');
    assert.equal(mail.canSendAs('minseo'), true, '기기 주인은 바로 보낼 수 있다');
    assert.equal(mail.canSendAs('minsu'), false);
    await assert.rejects(mail.registerSender({ familyCode: 'nope', member: 'minsu' }), error => error.code === 'wrong_code');
    await mail.registerSender({ familyCode: 'family-code', member: 'minsu' });
    assert.equal(server.calls.at(-1).body.previousToken, undefined, '보내면 서버가 주인 등록을 지운다');
    for (const child of ['minsu', 'minseo']) {
        const log = ArtStamp.createLog({ child, storage: memory() });
        log.put({ id: 'a', title: '로봇', state: 'card' });
        assert.equal(await ArtSubmit.tell({ mail, child, log, id: 'a' }), false, '도장 화면에 안 보이면 알리지 않는다');
        log.set('a', { state: 'wait' });
        assert.equal(await ArtSubmit.tell({ mail, child, log, id: 'a' }), true);
        await ArtSubmit.tell({ mail, child, log, id: 'a' }); // 이미 알렸으면 또 보내지 않는다
    }
    assert.deepEqual(server.messages.map(item => `${item.from}>${item.to}`), ['minsu>mom', 'minsu>dad', 'minseo>mom', 'minseo>dad']);
    assert.match(server.messages[0].text, /「로봇」/);
    assert.equal(browser.localData.get('familyMailDevice'), owner);
    delete server.members[browser.localData.get('familyMailSender_minsu')];
    await assert.rejects(mail.sendAs('minsu', { to: 'mom', text: 'x', clientId: mail.newClientId() }));
    assert.equal(mail.canSendAs('minsu'), false, '거절된 아이 등록만 지운다');
    assert.equal(browser.localData.get('familyMailDevice'), owner);
});
test('우체통: 한 통이 실패하면 같은 번호로 다시 보낸다', async () => {
    const { server, mail } = mailbox(deviceStorage()), log = ArtStamp.createLog({ child: 'minseo', storage: memory() });
    log.put({ id: 'a', title: '꽃', state: 'wait' });
    server.state.failSend = 1;
    assert.equal(await ArtSubmit.tell({ mail, child: 'minseo', log, id: 'a' }), false);
    assert.equal(await ArtSubmit.tell({ mail, child: 'minseo', log, id: 'a' }), true);
    const ids = server.calls.filter(call => call.path === '/send').map(call => call.body.clientId);
    assert.equal(new Set(ids).size, 2);
});

// ---------- 부모 화면 ----------
test('부모 화면: 비밀번호를 넣은 엄마·아빠만 1시간 동안 찍을 수 있다', () => {
    const storage = memory(), now = 1e12;
    assert.equal(StampPage.parentOf(storage, now), '');
    storage.setItem('currentUserName', '엄마');
    assert.equal(StampPage.parentOf(storage, now), '');
    storage.setItem('MINMIN_ADMIN_SESSION_AT', now - 1000);
    assert.equal(StampPage.parentOf(storage, now), '엄마');
    assert.equal(StampPage.parentOf(storage, now + 3600000), '');
    storage.setItem('currentUserName', '민수');
    assert.equal(StampPage.parentOf(storage, now), '');
});
test('부모 화면: 기다리는 작품과 사진을 찾고, 먼저 찍힌 도장은 덮지 않는다', async () => {
    const net = cloud(), api = StampPage.createApi({ fetch: net.fetch, base: 'https://worker.test', databaseId: GALLERY });
    net.cards.set('ab-cd', { title: '우리 가족', stamp: '기다림' });
    net.cards.set('p2', { title: '등록됨', stamp: '기다림', blocks: [{ type: 'paragraph' }, { type: 'image', image: { external: { url: 'https://cdn.test/a.jpg' } } }] });
    net.cards.set('p3', { title: '다른 곳에서', stamp: '기다림' });
    net.cards.set('p4', { title: '찍음', stamp: '아빠' });
    net.queue.set('up_1', { id: 'up_1', notionPageId: 'abcd', image: 'data:image/jpeg;base64,AA' });
    const cards = await api.waiting(), list = await api.uploads();
    assert.deepEqual(cards[0], { page: 'ab-cd', title: '우리 가족', child: '민서', date: '12월 14일' });
    assert.equal(cards.length, 3);
    assert.deepEqual(await Promise.all(cards.map(card => api.photo(card.page, list))), ['data:image/jpeg;base64,AA', 'https://cdn.test/a.jpg', '']);
    assert.equal(await api.stamp('ab-cd', '엄마'), 'ok');
    assert.equal(await api.stamp('ab-cd', '아빠'), '엄마');
    assert.equal(net.cards.get('ab-cd').stamp, '엄마');
    assert.equal(await api.stamp('없음', '아빠'), 'fail');
});

test('연결: 세 화면이 필요한 부품을 차례대로 싣고, 부모 메뉴에서 도장 화면으로 간다', () => {
    const order = (file, names) => {
        const html = read(file), at = names.map(name => html.search(new RegExp(`<script src="[^"]*${name}\\.js\\?v=`)));
        assert.ok(at.every(pos => pos > 0), `${file}: ${names[at.findIndex(pos => pos < 0)]}`);
        assert.deepEqual([...at].sort((a, b) => a - b), at, file);
        return html;
    };
    const studioPage = order('kids/subjects/art/art_studio.html', ['config', 'reward-grant', 'notion-study-logger', 'quick-uploader', 'family-mail', 'art-reward', 'art-mission', 'art-stamp', 'art-submit', 'art-studio-ui']);
    assert.match(studioPage, /quick-uploader\.js\?v=\w+" data-send-only>/);
    assert.match(order('kids/subjects/art/art.html', ['config', 'reward-grant', 'notion-study-logger', 'art-reward', 'art-stamp']), /ArtStamp\.connect\('minsu'\)\.check\(\)/);
    order('kids/common_space/art_stamp.html', ['config', 'art-reward', 'art-stamp', 'art-stamp-page']);
    assert.ok(read('index.html').includes("goAdminCustom('kids/common_space/art_stamp.html')"));
    assert.ok(read('kids/js/parent_device.js').includes("SESSION_KEY = 'MINMIN_ADMIN_SESSION_AT'") && read('index.html').includes('ADMIN_SESSION_KEY = ParentDevice.SESSION_KEY'));
    assert.ok(read('kids/config.js').includes(`GALLERY_DB_ID: "${GALLERY}"`));
    for (const id of read('kids/subjects/art/js/art-studio-ui.js').matchAll(/\$\('(art\w+)'\)/g)) assert.ok(studioPage.includes(`id="${id[1]}"`), id[1]);
    for (const file of ['kids/common_space/art_stamp.html', 'kids/common_space/art-stamp-page.js', 'kids/common_space/art-stamp-page.css', 'kids/subjects/art/js/art-submit.js', 'kids/subjects/art/js/art-stamp.js']) {
        assert.ok(lineCount(read(file)) < 800, file);
        assert.doesNotMatch(read(file), /speechSynthesis|toISOString|innerHTML/, file);
    }
});
