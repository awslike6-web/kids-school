// 영어 5-2 12단원 만화 동화: 칸마다 그림·음성이 짝맞고, 서가와 핵심 문장이 이어지는지 (docs/english_spec.md §9)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = rel => fs.readFileSync(new URL(`../${rel}`, import.meta.url), 'utf8');
const win = {};
vm.runInNewContext(read('kids/subjects/english/data/story_eng_5_2_l12.js'), { window: win });
const book = win.STORY_BOOK;

test('칸 번호·그림·음성 번호가 1:1이고 음성 파일이 있다', () => {
  assert.equal(book.pages.length, 37);
  book.pages.forEach((p, i) => {
    const no = String(i + 1).padStart(2, '0');
    assert.equal(p.page, i + 1);
    assert.equal(p.spreadImg, `panel_${no}.jpg`);
    assert.equal(p.audio, `../../assets/audio/storybook/english_l12/panel_${no}.mp3`);
    assert.ok(fs.statSync(new URL(`../kids/assets/audio/storybook/english_l12/panel_${no}.mp3`, import.meta.url)).size > 5000, no);
  });
});

test('단원 핵심 문장과 활동 표현이 화면 글에 나온다', () => {
  const text = book.pages.map(p => p.textHtml).join('\n');
  for (const s of ['What season do you like?', 'I like summer because I can swim in the sea!', 'I like winter because I can make a snowman!',
    'Why do you like', "don't like", 'see beautiful flowers', 'ride a bike', 'go skiing', 'go hiking', 'go camping', 'go swimming',
    'play with a beach ball', 'visit flower festivals', 'colorful leaves']) assert.ok(text.includes(s), s);
});

test('서가 카드는 웹툰 보기로 열고, 완독 뒤 12단원 문제로 이어진다', () => {
  assert.match(read('kids/js/english_storybook.js'), /english_l12_storybook\.html\?mode=webtoon/);
  assert.equal(book.questLink.subject, 'english');
  assert.equal(book.questLink.unit, 'L12');
});
