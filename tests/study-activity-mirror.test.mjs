// kids/core/study-activity.js ↔ 관제탑 kids-screen-guardian/learning/study-activity.js 동일 사본 확인 (2026-12-06)
// CORE_CATALOG 「kids-screen-guardian과 동일 사본 유지」 약속을 기계로 지킨다. 관제탑 가디언 시험 activity.test.js에도
// 같은 확인이 있어 어느 저장소에서 푸시하든 잡힌다. 관제탑이 옆에 없는 곳(D: worktree·GitHub Actions)에서는 건너뛴다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const SCHOOL = path.join(ROOT, 'kids', 'core', 'study-activity.js');
const GUARDIAN = path.join(ROOT, '..', 'kids-screen-guardian', 'learning', 'study-activity.js');

// 줄바꿈(CRLF/LF)은 git autocrlf 설정 차이라 맞춰서 비교한다
const digest = file => createHash('sha256').update(fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n')).digest('hex');

// 관제탑 가디언 폴더가 없을 때만 건너뛴다. 폴더는 있는데 사본이 없으면(이동·삭제) 실패한다.
const GUARDIAN_DIR = path.join(ROOT, '..', 'kids-screen-guardian');

test('study-activity.js: 공부방 사본과 가디언 사본의 내용 해시가 같다', { skip: !fs.existsSync(GUARDIAN_DIR) }, () => {
  assert.ok(fs.existsSync(GUARDIAN), `가디언 사본이 없습니다: ${GUARDIAN} (이동했다면 이 시험 경로도 고치세요)`);
  assert.equal(digest(SCHOOL), digest(GUARDIAN),
    '두 사본이 다릅니다. 고친 쪽 내용을 다른 저장소 사본에도 그대로 복사하세요 (kids/core/CORE_CATALOG.md).');
});
