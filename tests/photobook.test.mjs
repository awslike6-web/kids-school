// 한 해 책 화면(photobook.js) 시험: 두 면 묶기, 이름표, 영상 주소 찾기 (node --test)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadBrowserScripts } from './browser-sandbox.mjs';

const { slidesOf, labelOf, videoUrl } = loadBrowserScripts(['kids/common_space/photobook.js']).sandbox.PhotobookView;
const plain = (v) => JSON.parse(JSON.stringify(v));

test('한 면: 쪽마다 한 칸', () => {
  assert.deepEqual(plain(slidesOf(4, false)), [[0], [1], [2], [3]]);
});

test('두 면: 표지는 혼자, 내지 1쪽은 오른쪽 면, 모든 쪽이 한 번씩 나온다', () => {
  assert.deepEqual(plain(slidesOf(6, true)), [[0], [null, 1], [2, 3], [4, null], [5]]);
  assert.deepEqual(plain(slidesOf(5, true)), [[0], [null, 1], [2, 3], [4]]);
  for (const count of [2, 3, 5, 6, 46, 47]) {
    const slides = plain(slidesOf(count, true));
    assert.deepEqual(slides.flat().filter((n) => n !== null), Array.from({ length: count }, (_, i) => i), `${count}쪽`);
    for (const s of slides.filter((x) => x.length === 2)) assert.ok(s[0] === null || s[0] % 2 === 0, '왼쪽 면은 짝수 쪽');
  }
});

test('이름표: 표지, 한 쪽, 같은 제목으로 이어진 두 면, 제목이 다른 두 면', () => {
  const pages = [{ title: '책' }, { title: '여는 글' }, { title: '시장' }, { title: '시장' }, { title: '일기' }, { title: '끝' }, { title: '책' }];
  assert.equal(labelOf([0], pages), '앞표지');
  assert.equal(labelOf([null, 1], pages), '1쪽 · 여는 글');
  assert.equal(labelOf([2, 3], pages), '2–3쪽 · 시장');
  assert.equal(labelOf([4, 5], pages), '4–5쪽 · 일기 / 끝');
  assert.equal(labelOf([6], pages), '뒤표지');
});

test('영상: 순서가 바뀌거나 새 링크가 되어도 버튼 글로 찾고, 열 수 없는 주소는 쓰지 않는다', () => {
  const link = { event: 'evt_a', index: 0, text: '퍼레이드' };
  const day = (videos, extra = {}) => [{ id: 'evt_a', videos, ...extra }];
  assert.equal(videoUrl(link, day([{ url: 'https://new.example/1', text: '새 영상' }, { url: 'https://new.example/2', text: '퍼레이드' }])), 'https://new.example/2');
  assert.equal(videoUrl(link, day([{ url: 'https://new.example/3', text: '이름 바꿈' }])), 'https://new.example/3');
  assert.equal(videoUrl(link, day(undefined, { videoUrl: 'https://new.example/4', videoBtnText: '보기' })), 'https://new.example/4');
  assert.equal(videoUrl(link, day([{ url: 'javascript:alert(1)', text: '퍼레이드' }])), '');
  assert.equal(videoUrl(link, day([])), '');
  assert.equal(videoUrl(link, []), '');
});
