// 옛 수학 화면 주소가 끊기지 않고 새 화면으로 이어지는지 (docs/refactor_batches.md 묶음 K)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { root } from './split-rules.mjs';
import path from 'node:path';

const DIR = path.join(root, 'kids/subjects/math');
// 옛 주소 → 바로 옮겨 갈 화면
const MOVED = { 'addition_subtraction_concept.html': 'addition_concept.html', 'fractions_training.html': 'fractions_multiplication.html' };

for (const [from, to] of Object.entries(MOVED)) {
  test(`${from} → ${to}`, () => {
    const html = fs.readFileSync(path.join(DIR, from), 'utf8');
    const go = html.match(/http-equiv="refresh" content="0; url=([^"]+)"/);
    assert.ok(go, '바로 이동 표시가 있음');
    assert.equal(go[1], to);
    const links = [...html.matchAll(/href="([^"]+)"/g)].map(m => m[1]);
    assert.ok(links.includes(to), '저절로 옮겨 가지 않을 때 누를 링크가 있음');
    for (const file of links) assert.ok(fs.existsSync(path.join(DIR, file)), `${file} 있음`);
  });
}
