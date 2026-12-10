// 부모 이름 목록 한 벌 가드 (2026-12-11)
// kids/core 공통 코어는 config.js 없이도 돌아야 해서(멀티버스 화면·시험 가짜 화면) 판정 함수를 한 파일에 모으지 않고,
// 파일마다 같은 목록 글자를 쓰게 한 뒤 이 시험이 대조한다. 목록이 한 곳만 바뀌면 화면마다 부모 판정이 갈린다.
// 교차 검토(carbon, 2026-12-11) 반영: 배열·=== 모양만 찾지 않고, 따옴표로 감싼 부모 이름이 나오는 줄을 모두 센다
// (큰따옴표·백틱·!==·switch·여러 줄 배열도 걸림).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const CORE_DIR = new URL('../kids/core/', import.meta.url);
// 공식 목록: 첫 화면(index.html)이 저장하는 부모 이름은 아빠·엄마, 어른·admin은 예전 화면 호환용
const ADULT_NAMES = ['아빠', '엄마', '어른', 'admin'];
const CANON = `['아빠', '엄마', '어른', 'admin']`;
const QUOTED_NAME = /['"`](?:아빠|엄마|어른)['"`]/;
// 로그인한 사람을 가리키는 값. 이것을 'admin'과 직접 비교하면 공식 목록을 건너뛴 판정이다.
const SESSION_VALUES = /savedName|currentUserName|loginName|studentTarget|getItem\(/;

// 세션 판정이 아니라 「누가 쓴 글인가·누구에게 보내나」를 다루는 줄. 파일별 줄 수를 고정한다.
// - daily-diary-*: 일기 작성자(entry.childName·parentName·matchedChild) 구분
// - family-mail.js: 우체통 받는 사람 목록, quick-uploader.js: 갤러리 작성자 칩
const AUTHOR_LINES = {
  'daily-diary-forms.js': 1,
  'daily-diary-submit.js': 1,
  'daily-diary-sync.js': 6,
  'family-mail.js': 2,
  'quick-uploader.js': 3,
};

const coreFiles = fs.readdirSync(CORE_DIR).filter(f => f.endsWith('.js')).sort();
const linesOf = f => fs.readFileSync(new URL(f, CORE_DIR), 'utf8').split(/\r?\n/);

test('kids/core: 부모 이름 글자는 공식 목록 안에서만 쓴다 (작성자 구분 줄 제외)', () => {
  const extra = {};
  const misuse = [];
  let canonUses = 0;
  for (const f of coreFiles) {
    linesOf(f).forEach((line, i) => {
      canonUses += line.split(CANON).length - 1;
      const rest = line.split(CANON).join('');
      if (!QUOTED_NAME.test(rest)) return;
      extra[f] = (extra[f] || 0) + 1;
      if (f in AUTHOR_LINES && SESSION_VALUES.test(line)) misuse.push(`${f}:${i + 1}: ${line.trim()}`);
    });
  }
  assert.deepEqual(misuse, [], '작성자 구분 줄에 로그인 판정이 섞였다. 세션 판정은 공식 목록 includes로 따로 쓴다');
  assert.deepEqual(extra, AUTHOR_LINES,
    `세션 판정은 ${CANON}.includes(이름)로 쓴다. 작성자 구분 줄을 새로 넣었다면 AUTHOR_LINES에 사유와 함께 더한다`);
  assert.ok(canonUses >= 20, `공식 목록 사용처가 너무 적음(${canonUses}) — 검사식이 망가졌는지 확인`);
});

test("kids/core: 로그인 이름을 'admin'과 직접 비교하지 않는다", () => {
  const value = String.raw`(?:savedName|currentUserName|loginName|studentTarget|getItem\([^)]*\))`;
  const admin = String.raw`['"\x60]admin['"\x60]`;
  const re = new RegExp(String.raw`${value}\s*[!=]==?\s*${admin}|${admin}\s*[!=]==?\s*${value}`);
  const found = [];
  for (const f of coreFiles) {
    linesOf(f).forEach((line, i) => { if (re.test(line.split(CANON).join(''))) found.push(`${f}:${i + 1}`); });
  }
  assert.deepEqual(found, []);
});

test('today-path.js isParentSession: 공식 목록 이름은 부모, 아이 이름·빈 값은 아이', () => {
  const require = createRequire(import.meta.url);
  const TodayPath = require(fileURLToPath(new URL('today-path.js', CORE_DIR)));
  const storageOf = name => ({ getItem: k => (k === 'currentUserName' ? name : null) });
  for (const name of ADULT_NAMES) assert.equal(TodayPath.isParentSession(storageOf(name)), true, name);
  for (const name of ['민수', '민서', '', null]) assert.equal(TodayPath.isParentSession(storageOf(name)), false, String(name));
});
