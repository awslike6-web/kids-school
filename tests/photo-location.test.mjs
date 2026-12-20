// 📍 사진에 촬영 위치(GPS) 같은 부가 정보가 들어오지 않게 지키는 시험
// 지우기: 관제탑 scripts/photo_meta.py --strip <파일>. PC에서는 커밋 검사가 먼저 막고, 이 시험은 원격에서 다시 본다.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 사진 정보(TIFF) 첫 목록에 GPS 칸(0x8825)이 있는지
function hasGps(buf) {
  for (const mark of ['Exif\0\0', 'eXIf']) {
    for (let at = buf.indexOf(mark, 0, 'latin1'); at >= 0; at = buf.indexOf(mark, at + 1, 'latin1')) {
      const t = buf.subarray(at + mark.length), order = t.toString('latin1', 0, 2);
      if ((order !== 'II' && order !== 'MM') || t.length < 8) continue;
      const le = order === 'II', u16 = (i) => (le ? t.readUInt16LE(i) : t.readUInt16BE(i));
      const start = le ? t.readUInt32LE(4) : t.readUInt32BE(4);
      if (start + 2 > t.length) continue;
      for (let i = 0, n = u16(start); i < n && start + 4 + 12 * i <= t.length; i += 1) if (u16(start + 2 + 12 * i) === 0x8825) return true;
    }
  }
  return false;
}

test('위치가 든 사진을 알아본다', () => {
  const tiff = Buffer.from([0x49, 0x49, 0x2a, 0, 8, 0, 0, 0, 1, 0, 0x25, 0x88, 4, 0, 1, 0, 0, 0, 26, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(hasGps(Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff])), true);
});

test('저장소의 사진에 촬영 위치가 없다', () => {
  const files = execFileSync('git', ['-c', 'core.quotepath=false', 'ls-files', '-z'], { cwd: ROOT, encoding: 'utf8' })
    .split('\0').filter((f) => /\.(jpe?g|png|webp|heic)$/i.test(f));
  assert.ok(files.length > 100, `사진 목록을 읽지 못했습니다 (${files.length}장)`);
  assert.deepEqual(files.filter((f) => hasGps(readFileSync(path.join(ROOT, f)))), []);
});
