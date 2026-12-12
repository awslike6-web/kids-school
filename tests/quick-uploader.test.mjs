// 📸 바로 올리기: 첫 화면에 config.js가 없어 401로 모두 거절되고, 갤러리에서 스크립트가 빠졌던 사고의 재발 방지 (2026-12-12)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)));
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const PAGES = ['index.html', 'lobby.html', 'parent_diary.html', 'kids/common_space/gallery.html'];

test('사진 올리기 화면은 config.js(가족 인증)를 먼저, quick-uploader.js를 그 뒤에 싣는다', () => {
  for (const rel of PAGES) {
    const html = read(rel);
    const config = html.search(/<script src="[^"]*\bconfig\.js/);
    const uploader = html.search(/<script src="[^"]*quick-uploader\.js/);
    assert.ok(config >= 0, `${rel}: config.js가 없으면 올리기가 401로 거절된다`);
    assert.ok(uploader > config, `${rel}: quick-uploader.js는 config.js 뒤에 있어야 한다`);
    assert.match(html, /quick-uploader\.css/, rel);
  }
});

test('전송이 실패해도 사진 없는 노션 카드를 만들어 「완료」로 알리지 않는다', () => {
  assert.doesNotMatch(read('kids/core/quick-uploader.js'), /\/v1\/pages/);
});
