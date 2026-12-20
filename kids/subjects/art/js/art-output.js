// 🖨️ 미술 스튜디오 저장과 인쇄 — 전역 window.ArtOutput (명세: docs/art_studio_spec.md §11)
(function (root, factory) {
  'use strict';
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.ArtOutput = api;
})(typeof window !== 'undefined' ? window : null, function (root) {
  'use strict';

  const pad = n => String(n).padStart(2, '0');
  // 기기 날짜(KST)로 이름을 짓는다
  const fileName = (childName, date = new Date()) =>
    `미술_${childName}_${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}.png`;

  const toBlob = canvas => new Promise((resolve, reject) => {
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('그림 파일을 만들지 못했어요')), 'image/png');
  });

  async function download(engine, childName) {
    const canvas = engine.flatten(), url = URL.createObjectURL(await toBlob(canvas));
    canvas.width = 0;
    const link = root.document.createElement('a');
    link.href = url; link.download = fileName(childName);
    root.document.body.append(link);
    link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  // 가로 그림은 90도 돌려 세로 A4에 맞춘다. 안드로이드 인쇄는 @page 가로 지정을 따르지 않을 때가 있다.
  function toPortrait(canvas, makeCanvas) {
    if (canvas.width <= canvas.height) return canvas;
    const turned = makeCanvas(canvas.height, canvas.width), ctx = turned.getContext('2d');
    ctx.translate(turned.width, 0); ctx.rotate(Math.PI / 2);
    ctx.drawImage(canvas, 0, 0);
    canvas.width = 0;
    return turned;
  }

  // holder: 인쇄할 때만 보이는 칸. 여백은 CSS(사방 7mm)가 맡는다.
  // 인쇄 창이 늦게 그림을 읽는 기기가 있어 다 쓴 그림은 다음 인쇄 때 치운다.
  async function print(engine, holder, makeCanvas) {
    const canvas = toPortrait(engine.flatten(), makeCanvas), url = URL.createObjectURL(await toBlob(canvas));
    canvas.width = 0;
    const old = holder.querySelector('img');
    const image = root.document.createElement('img');
    image.alt = '인쇄할 그림'; image.src = url;
    await image.decode();
    holder.replaceChildren(image);
    if (old) URL.revokeObjectURL(old.src);
    root.print();
  }

  // 작품 내기용: 흰 바탕에 합친 그림을 긴 변 1600px JPEG로
  const SEND_SIDE = 1600;
  function toPicture(engine, makeCanvas) {
    const full = engine.flatten(), ratio = Math.min(1, SEND_SIDE / Math.max(full.width, full.height));
    const small = makeCanvas(Math.round(full.width * ratio), Math.round(full.height * ratio)), ctx = small.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(full, 0, 0, small.width, small.height);
    const url = small.toDataURL('image/jpeg', 0.86);
    full.width = 0; small.width = 0;
    return url;
  }

  return { fileName, toPortrait, toPicture, download, print };
});
