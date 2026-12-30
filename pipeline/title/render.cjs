// タイトル画面の画像を作る：術式ごとに、代表的な視野を描き、正方形の画像と一覧用の小さな画像を title/ に WebP で書き出す。
// 使い方：GL=mesa LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a node pipeline/title/render.cjs [術式…]
const fs = require('node:fs'), path = require('node:path'), stage = require('../compare/stage.cjs');

const OUT = path.join(__dirname, '../../title'), SIDE = 600, SMALL = [264, 200];
/** 視野と、小さな画像に切り出す範囲の中心（画像の幅と高さに対する割合） */
const VIEWS = {
  chole: { state: 'cvs', eye: [-2.3, 10.4, -6.6], at: [-4.1, 5, -11.6], crop: [0.42, 0.42] },
  appe: { state: 'fan', eye: [-3.6, 9.2, 6.8], at: [-6.2, 2.6, 10.8], crop: [0.45, 0.4] },
  tapp: { state: 'open', eye: [-2.06, 6.47, 6.92], at: [-4.2, 3.6, 13.2], crop: [0.5, 0.4] },
  sigm: { state: 'open', eye: [0.44, 10.02, 0.08], at: [4.2, 4.1, 1.9], up: [0.8, 0.6, 0.09], crop: [0.62, 0.36] },
  tlh: { state: 'base', eye: [0, 9, 8.53], at: [0, 2.2, 13], crop: [0.5, 0.36] },
};
const LARGE = { quality: 0.8 }, TINY = { quality: 0.82, share: 0.62 };

stage({ width: SIDE, height: SIDE }, async (page) => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [id, v] of Object.entries(VIEWS).filter(([id]) => process.argv.length < 3 || process.argv.includes(id))) {
    await page.evaluate(async ([id, { state, eye, at, up = [0, 1, 0] }]) => {
      const to = at.map((x, k) => x - eye[k]), l = Math.hypot(...to), dir = to.map((x) => x / l), k = up.reduce((s, x, i) => s + x * dir[i], 0);
      await globalThis.engine.open(id, { state }, { eye, dir, up: up.map((x, i) => x - k * dir[i]), fov: 70 });
    }, [id, v]);
    await page.waitForFunction(() => globalThis.engine.settled, null, { timeout: 60000 });
    await page.waitForTimeout(400);
    const shot = (await page.screenshot()).toString('base64');
    const files = await page.evaluate(async ([shot, [w, h], [cx, cy], large, tiny]) => {
      const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${shot}`)).blob()), side = image.width;
      const save = async (width, height, quality, ...from) => { const c = new OffscreenCanvas(width, height), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(image, ...from, 0, 0, width, height); return [...new Uint8Array(await (await c.convertToBlob({ type: 'image/webp', quality })).arrayBuffer())]; };
      const cw = side * tiny.share, ch = (cw * h) / w, at = (c, size) => Math.max(0, Math.min(side - size, c * side - size / 2));
      return [await save(side, side, large.quality, 0, 0, side, side), await save(w, h, tiny.quality, at(cx, cw), at(cy, ch), cw, ch)];
    }, [shot, SMALL, v.crop, LARGE, TINY]);
    files.forEach((bytes, i) => fs.writeFileSync(path.join(OUT, `${id}${i ? '-small' : ''}.webp`), Buffer.from(bytes)));
    console.log(id, files.map((b) => `${(b.length / 1000).toFixed(0)} KB`).join('、'));
  }
}, 2).catch((e) => { console.error(e); process.exit(1); });
