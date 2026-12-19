// 🧪 공간별 BGM 시스템(bgm-player.js) 및 TTS 자동 덕킹 이벤트 계약 회귀 테스트
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const bgmMod = require(path.join(ROOT, 'kids/core/bgm-player.js'));

const {
  resolveProfile,
  resolveChannel,
  resolveSlot,
  resolveAssetUrl,
  parsePrefs,
  resolveTrack,
  shouldResumePlayback,
  calcTargetVolume,
  shouldPersistState,
  BASE_VOLUME,
  DUCK_VOLUME,
  RESUME_WINDOW_MS
} = bgmMod;

const SAMPLE_CATALOG = [
  { id: 'minsu_default', title: '민수 기본', tag: '민수', src: 'minsu_default.mp3', defaultFor: 'minsu', available: true },
  { id: 'minseo_default', title: '민서 기본', tag: '민서', src: 'minseo_default.mp3', defaultFor: 'minseo', available: true },
  { id: 'common_default', title: '공용 기본', tag: '공용', src: 'common_default.mp3', defaultFor: 'common', available: true },
  { id: 'extra_track', title: '별밤 피아노', tag: '자유', src: 'https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/bgm/star.mp3', available: true },
  { id: 'pending_track', title: '준비중 곡', tag: '준비중', src: 'pending.mp3', available: false }
];

test('resolveProfile: URL ?user= 우선, localStorage 폴백, 미식별 null', () => {
  assert.equal(resolveProfile('son', 'minsu', '?user=minseo'), 'daughter');
  assert.equal(resolveProfile('daughter', 'minseo', '?user=minsu'), 'son');
  assert.equal(resolveProfile('daughter', '', ''), 'daughter');
  assert.equal(resolveProfile('', 'minsu', ''), 'son');
  assert.equal(resolveProfile('', '', ''), null);
  assert.equal(resolveProfile('unknown', 'none', ''), null);
});

test('resolveChannel & resolveSlot: 선언 우선, 경로 폴백, 제외 구역 및 마이룸 판별', () => {
  assert.equal(resolveChannel('common', '/lobby.html'), 'common');
  assert.equal(resolveChannel('none', '/lobby.html'), 'none');
  assert.equal(resolveChannel('', '/kids-school/lobby.html'), 'profile');
  assert.equal(resolveChannel('', '/kids/common_space/my-room.html'), 'profile');
  assert.equal(resolveChannel('', '/kids/subjects/art/art_studio.html'), 'common');
  assert.equal(resolveChannel('', '/kids/common_space/family_mail.html'), 'common');
  assert.equal(resolveChannel('', '/kids/common_space/family_quiz.html'), 'common');
  assert.equal(resolveChannel('', '/kids/common_space/gallery.html'), 'common');
  assert.equal(resolveChannel('', '/kids/playground/theater/index.html'), 'none');
  assert.equal(resolveChannel('', '/quest_runner.html'), 'none');
  assert.equal(resolveChannel('', '/kids/subjects/english/english_classcard.html'), 'none');
  assert.equal(resolveChannel('', '/kids/subjects/korean/korean_dictation.html'), 'none');

  assert.equal(resolveSlot('profile', 'son'), 'minsu');
  assert.equal(resolveSlot('profile', 'daughter'), 'minseo');
  assert.equal(resolveSlot('common', 'son'), 'common');
  assert.equal(resolveSlot('common', null), 'common');
  assert.equal(resolveSlot('none', 'son'), null);
});

test('resolveAssetUrl: ?v= 캐시버스터 제거, file://, 상대경로 및 CDN 절대 URL 통과', () => {
  assert.equal(
    resolveAssetUrl('http://127.0.0.1:8767/kids/core/bgm-player.js?v=1234abcd', 'minsu_default.mp3'),
    'http://127.0.0.1:8767/kids/assets/audio/bgm/minsu_default.mp3'
  );
  assert.equal(
    resolveAssetUrl('file:///G:/kids-school/kids/core/bgm-player.js?v=aaaa1111', './common_default.mp3'),
    'file:///G:/kids-school/kids/assets/audio/bgm/common_default.mp3'
  );
  const cdn = 'https://raw.githubusercontent.com/awslike6-web/kids-archive/main/assets/media/bgm/a.mp3';
  assert.equal(resolveAssetUrl('http://127.0.0.1:8767/kids/core/bgm-player.js', cdn), cdn);
});

test('parsePrefs: 손상 JSON·부분 누락 시 안전한 기본값 병합', () => {
  assert.deepEqual(parsePrefs(null), { enabled: true, slots: { self: null, common: null } });
  assert.deepEqual(parsePrefs('{broken json'), { enabled: true, slots: { self: null, common: null } });
  assert.deepEqual(parsePrefs('{"enabled":false}'), { enabled: false, slots: { self: null, common: null } });
  assert.deepEqual(parsePrefs('{"slots":{"self":"extra_track"}}'), { enabled: true, slots: { self: 'extra_track', common: null } });
});

test('resolveTrack: 자유 배정 우선 → 삭제/미배치/실패 시 슬롯 기본곡 폴백 → 전체 실패 시 null', () => {
  const defaultPrefs = parsePrefs(null);
  assert.equal(resolveTrack(defaultPrefs, 'minsu', SAMPLE_CATALOG)?.id, 'minsu_default');
  assert.equal(resolveTrack(defaultPrefs, 'minseo', SAMPLE_CATALOG)?.id, 'minseo_default');
  assert.equal(resolveTrack(defaultPrefs, 'common', SAMPLE_CATALOG)?.id, 'common_default');

  // 민수가 공용 공간에 민수 기본곡 지정
  const customCommon = parsePrefs({ enabled: true, slots: { self: null, common: 'minsu_default' } });
  assert.equal(resolveTrack(customCommon, 'common', SAMPLE_CATALOG)?.id, 'minsu_default');

  // 삭제된 곡 ID → 해당 슬롯 기본곡으로 폴백
  const deletedId = parsePrefs({ enabled: true, slots: { self: 'deleted_999', common: null } });
  assert.equal(resolveTrack(deletedId, 'minseo', SAMPLE_CATALOG)?.id, 'minseo_default');

  // 미배치(available:false) 곡 지정 → 기본곡 폴백
  const unavailable = parsePrefs({ enabled: true, slots: { self: 'pending_track', common: null } });
  assert.equal(resolveTrack(unavailable, 'minsu', SAMPLE_CATALOG)?.id, 'minsu_default');

  // 지정곡 404 실패 → 기본곡 폴백 → 기본곡도 실패하면 null(무한 루프 없음)
  const failed1 = new Set(['extra_track']);
  const customExtra = parsePrefs({ enabled: true, slots: { self: 'extra_track', common: null } });
  assert.equal(resolveTrack(customExtra, 'minsu', SAMPLE_CATALOG, failed1)?.id, 'minsu_default');

  const failedBoth = new Set(['extra_track', 'minsu_default']);
  assert.equal(resolveTrack(customExtra, 'minsu', SAMPLE_CATALOG, failedBoth), null);
});

test('shouldResumePlayback: 15초 경계·음수 경과·duration 초과·손상 JSON 검증', () => {
  const now = 100000;
  assert.deepEqual(
    shouldResumePlayback(JSON.stringify({ trackId: 'a', time: 12.5, ts: now - (RESUME_WINDOW_MS - 1) }), 'a', now, 40),
    { resume: true, time: 12.5 }
  );
  assert.deepEqual(
    shouldResumePlayback(JSON.stringify({ trackId: 'a', time: 12.5, ts: now - (RESUME_WINDOW_MS + 1) }), 'a', now, 40),
    { resume: false, time: 0 }
  );
  // 시계 역행(음수 경과) 거부
  assert.deepEqual(
    shouldResumePlayback(JSON.stringify({ trackId: 'a', time: 10, ts: now + 5000 }), 'a', now, 40),
    { resume: false, time: 0 }
  );
  // 다른 트랙 거부
  assert.deepEqual(
    shouldResumePlayback(JSON.stringify({ trackId: 'b', time: 10, ts: now - 1000 }), 'a', now, 40),
    { resume: false, time: 0 }
  );
  // duration 초과 거부
  assert.deepEqual(
    shouldResumePlayback(JSON.stringify({ trackId: 'a', time: 45, ts: now - 1000 }), 'a', now, 40),
    { resume: false, time: 0 }
  );
  // 손상 JSON 거부
  assert.deepEqual(shouldResumePlayback('{invalid', 'a', now, 40), { resume: false, time: 0 });
});

test('calcTargetVolume & shouldPersistState: 덕킹·일시정지 중첩 및 이월 조건', () => {
  assert.equal(calcTargetVolume({ enabled: true, duckReasons: new Set(), suspendReasons: new Set() }), BASE_VOLUME);
  assert.equal(calcTargetVolume({ enabled: true, duckReasons: new Set(['tts']), suspendReasons: new Set() }), DUCK_VOLUME);
  assert.equal(calcTargetVolume({ enabled: true, duckReasons: new Set(['tts']), suspendReasons: new Set(['preview']) }), 0);
  assert.equal(calcTargetVolume({ enabled: false, duckReasons: new Set(), suspendReasons: new Set() }), 0);

  assert.equal(shouldPersistState({ hasStartedPlayback: true, isPreviewing: false, isFailed: false, suspendCount: 0 }), true);
  assert.equal(shouldPersistState({ hasStartedPlayback: false, isPreviewing: false, isFailed: false, suspendCount: 0 }), false);
  assert.equal(shouldPersistState({ hasStartedPlayback: true, isPreviewing: true, isFailed: false, suspendCount: 0 }), false);
  assert.equal(shouldPersistState({ hasStartedPlayback: true, isPreviewing: false, isFailed: false, suspendCount: 1 }), false);
  assert.equal(shouldPersistState({ hasStartedPlayback: true, isPreviewing: false, isFailed: true, suspendCount: 0 }), false);
});

test('정적 거버넌스 계약: 800줄 상한, 동적 script/link 주입 금지, 학습설정 무접촉, CORE_CATALOG 200줄 상한, 제외 구역 미로드', () => {
  const bgmSrc = fs.readFileSync(path.join(ROOT, 'kids/core/bgm-player.js'), 'utf8');
  const lines = bgmSrc.split(/\r?\n/).length;
  assert.ok(lines <= 800, `bgm-player.js 줄 수 초과: ${lines}`);
  assert.ok(!/createElement\s*\(\s*['"](script|link)['"]\s*\)/.test(bgmSrc), '동적 script/link 주입 금지');
  assert.ok(!bgmSrc.includes('INVENTORY_DB'), 'INVENTORY_DB 직접 접촉 금지');

  const catalog = fs.readFileSync(path.join(ROOT, 'kids/core/CORE_CATALOG.md'), 'utf8');
  assert.ok(catalog.split(/\r?\n/).length <= 200, 'CORE_CATALOG.md 200줄 상한 초과');
  assert.ok(catalog.includes('kids/core/bgm-player.js'), 'CORE_CATALOG.md에 bgm-player.js 누락');

  for (const excluded of ['kids/playground/theater/index.html', 'quest_runner.html']) {
    const html = fs.readFileSync(path.join(ROOT, excluded), 'utf8');
    assert.ok(!html.includes('bgm-player.js'), `제외 구역(${excluded})에 bgm-player.js 로드 금지`);
  }

  for (const track of bgmMod.TRACK_CATALOG) {
    if (track.available === false || /^https?:\/\//i.test(track.src)) continue;
    const mp3Path = path.join(ROOT, 'kids/assets/audio/bgm', track.src);
    assert.ok(fs.existsSync(mp3Path), `카탈로그 음원 파일 누락: ${track.src}`);
  }
});

test('fairy-tts.js 이벤트 계약: 프리셋 재생 성공/실패 및 stopFairyTTS에서 start/end/stop 대칭 발행', async () => {
  const ttsCode = fs.readFileSync(path.join(ROOT, 'kids/core/fairy-tts.js'), 'utf8');
  const events = [];
  let audioInstances = [];
  let nextPlayReject = null;

  class MockAudio {
    constructor(src) {
      this.src = src;
      this.volume = 1;
      this.currentTime = 0;
      this.onended = null;
      this.onerror = null;
      audioInstances.push(this);
    }
    pause() {}
    play() {
      if (nextPlayReject) {
        const err = nextPlayReject;
        nextPlayReject = null;
        return Promise.reject(err);
      }
      return Promise.resolve();
    }
  }

  const sandbox = {
    console: { log() {}, warn() {}, error() {} },
    setTimeout,
    clearTimeout,
    URL: { createObjectURL: () => 'blob:mock', revokeObjectURL() {} },
    Event: class { constructor(type) { this.type = type; } },
    CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init?.detail; } },
    Audio: MockAudio,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    window: null,
    document: { addEventListener() {}, removeEventListener() {} }
  };
  sandbox.window = sandbox;
  sandbox.addEventListener = () => {};
  sandbox.dispatchEvent = (ev) => { events.push(ev.type); };

  vm.runInNewContext(ttsCode, sandbox);

  // 1) 프리셋 정상 재생 → start 후 onended → end
  sandbox.playFairyPresetAudio('ok.mp3');
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(events.includes('fairy-audio-start'), '정상 재생 시 fairy-audio-start 발행');
  audioInstances.at(-1).onended();
  assert.equal(events.at(-1), 'fairy-audio-end', '종료 시 fairy-audio-end 발행');

  // 2) 프리셋 play() reject(자동재생 차단) → start 자체가 발행되지 않아 영구 덕킹 없음
  events.length = 0;
  nextPlayReject = Object.assign(new Error('blocked'), { name: 'NotAllowedError' });
  sandbox.playFairyPresetAudio('blocked.mp3');
  await new Promise((r) => setTimeout(r, 10));
  assert.ok(!events.includes('fairy-audio-start'), 'play() 거부 시 start 미발행');

  // 3) 재생 중 stopFairyTTS() → fairy-audio-stop 발행
  events.length = 0;
  sandbox.playFairyPresetAudio('stop_test.mp3');
  await new Promise((r) => setTimeout(r, 10));
  sandbox.stopFairyTTS();
  assert.equal(events.at(-1), 'fairy-audio-stop', 'stopFairyTTS() 시 fairy-audio-stop 발행');
});
