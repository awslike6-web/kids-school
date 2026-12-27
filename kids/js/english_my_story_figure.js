// 나만의 이야기책 주인공 그림 — 전역 window.MyStoryFigure (명세: docs/english_spec.md §10)
// 고른 블록대로 SVG 글자를 돌려준다. 그림 파일을 쓰지 않는다.
(function (root) {
  'use strict';
  const LINE = '#3a4152', SKIN = '#ffdcc0';
  const dots = (list, r) => list.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('');

  /** 얼굴 뒤에 놓이는 머리카락 */
  function hairBack({ length, shape }) {
    if (shape === 'straight') return length === 'long'
      ? '<path d="M50 86Q46 26 100 26Q154 26 150 86L156 186Q142 196 126 188L74 188Q58 196 44 186Z"/>'
      : '<path d="M52 100Q42 28 100 28Q158 28 148 100Q140 108 134 100L66 100Q60 108 52 100Z"/>';
    const top = [[55, 78], [58, 56], [74, 40], [100, 33], [126, 40], [142, 56], [145, 78]];
    const sides = length === 'long' ? [100, 122, 144, 166, 184].flatMap(y => [[50, y], [150, y], [66, y], [134, y]]) : [[53, 98], [147, 98]];
    return dots([...top, ...sides], 17) + (length === 'long' ? '<path stroke="none" d="M58 70H142V186H58Z"/>' : '');
  }
  /** 이마 위 앞머리 */
  const hairFront = ({ shape }) => shape === 'straight'
    ? '<path d="M57 80Q56 40 100 38Q144 40 143 80Q130 62 114 70Q102 58 88 70Q72 62 57 80Z"/>'
    : dots([[66, 60], [82, 52], [100, 49], [118, 52], [134, 60]], 13);

  const sleeve = (color, long) => long
    ? `<path fill="${color}" d="M68 144Q50 150 44 208L60 210L72 172ZM132 144Q150 150 156 208L140 210L128 172Z"/>`
    : `<path fill="${color}" d="M68 144Q52 150 48 178L64 182L72 166ZM132 144Q148 150 152 178L136 182L128 166Z"/>`;
  function clothes({ top, bottom }, topHex, bottomHex) {
    const arms = `<path fill="${SKIN}" d="M50 172L45 212Q51 222 58 212L64 176ZM150 172L155 212Q149 222 142 212L136 176Z"/>`;
    const legs = `<path fill="${SKIN}" d="M78 222H95V284H78ZM105 222H122V284H105Z"/>`;
    const shoes = `<path fill="#5b6475" d="M70 282H97V294H66Q64 284 70 282ZM130 282H103V294H134Q136 284 130 282Z"/>`;
    if (top === 'dress') return `${legs}${shoes}${arms}<path fill="${topHex}" d="M70 142Q100 132 130 142L132 184L150 250Q100 262 50 250L68 184Z"/>${sleeve(topHex, false)}<path fill="none" d="M68 186Q100 194 132 186"/>`;
    const low = bottom === 'pants'
      ? `<path fill="${bottomHex}" d="M68 206H132L128 284H104L100 230L96 284H72Z"/>`
      : `${legs}<path fill="${bottomHex}" d="M68 206H132L146 252Q100 262 54 252Z"/>`;
    const body = `<path fill="${topHex}" d="M68 144Q100 132 132 144L134 214Q100 220 66 214Z"/>`;
    const detail = top === 'shirt' ? '<path fill="none" d="M86 139L100 154L114 139M100 154V216"/><g fill="#3a4152" stroke="none"><circle cx="105" cy="168" r="2.4"/><circle cx="105" cy="184" r="2.4"/><circle cx="105" cy="200" r="2.4"/></g>'
      : top === 'hoodie' ? `<path fill="${topHex}" d="M72 142Q100 168 128 142Q118 130 100 132Q82 130 72 142Z"/><path fill="none" d="M92 156V174M108 156V174M80 212L86 190H114L120 212"/>`
        : '<path fill="none" d="M86 139Q100 152 114 139"/>';
    return `${low}${shoes}${arms}${sleeve(topHex, top !== 'tshirt')}${body}${detail}`;
  }
  const eye = (x, hex) => `<ellipse cx="${x}" cy="94" rx="12" ry="13" fill="#fff"/><g stroke="none"><circle cx="${x}" cy="95" r="9" fill="${hex}"/><circle cx="${x}" cy="95" r="3.6" fill="#1c1c24"/><circle cx="${x + 3}" cy="91" r="2.6" fill="#fff"/></g>`;
  const cap = hex => `<path fill="${hex}" d="M54 66Q54 24 100 24Q146 24 146 66Z"/><path fill="${hex}" d="M50 66Q100 54 150 66Q152 76 142 75Q100 66 58 75Q48 76 50 66Z"/><circle fill="${hex}" cx="100" cy="24" r="5"/>`;

  /** text: MyStoryText.create(...) · label: 읽어 줄 이름 */
  function svg(choice, text, label = '') {
    const hex = key => text.item(choice, key)?.hex;
    const safe = label.replace(/[&<>"]/g, '');
    return `<svg class="story-figure" viewBox="28 12 144 288" role="img" aria-label="${safe}"><g stroke="${LINE}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">`
      + `<g fill="${hex('hair')}">${hairBack(choice)}</g>`
      + `<path fill="${SKIN}" d="M90 124H110V146Q100 152 90 146Z"/>${clothes(choice, hex('topColor'), hex('bottomColor'))}`
      + `<ellipse cx="100" cy="88" rx="43" ry="45" fill="${SKIN}"/><g stroke="none" fill="#ffb3a7" opacity=".7"><circle cx="69" cy="111" r="7"/><circle cx="131" cy="111" r="7"/></g>`
      + `${eye(82, hex('eyes'))}${eye(118, hex('eyes'))}<path fill="none" d="M89 116Q100 126 111 116"/>`
      + `<g fill="${hex('hair')}">${hairFront(choice)}</g>`
      + (choice.glasses !== 'none' ? '<g fill="none" stroke="#1f2937" stroke-width="4"><circle cx="82" cy="95" r="17"/><circle cx="118" cy="95" r="17"/><path d="M99 93H101M65 92L58 89M135 92L142 89"/></g>' : '')
      + (choice.cap !== 'none' ? cap(hex('cap')) : '') + '</g></svg>';
  }
  root.MyStoryFigure = { svg };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.MyStoryFigure;
})(typeof window !== 'undefined' ? window : globalThis);
