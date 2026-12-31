// タイトル画面の画像を作る：術式ごとに、代表的な視野を描き、正方形の画像と一覧用の小さな画像を title/ に WebP で書き出す。
// 使い方：GL=mesa LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a node pipeline/title/render.cjs [術式…]
const fs = require('node:fs'), path = require('node:path'), stage = require('../compare/stage.cjs');

const OUT = path.join(__dirname, '../../title'), SIDE = 600, SMALL = [264, 200];
/** 場面の手順と、小さな画像に切り出す範囲の中心（画像の幅と高さに対する割合）。視野は、pose がなければその手順の規定視野 */
const VIEWS = {
  chole: { step: 'cvs', crop: [0.42, 0.42] },
  appe: { step: 'meso', crop: [0.45, 0.4] },
  tapp: { step: 'mpo', crop: [0.5, 0.4] },
  tlh: { step: 'field', crop: [0.5, 0.5] },
};
const LARGE = { quality: 0.8 }, TINY = { quality: 0.82, share: 0.62 };

stage({ width: SIDE, height: SIDE }, async (page) => {
  fs.mkdirSync(OUT, { recursive: true });
  for (const [id, v] of Object.entries(VIEWS).filter(([id]) => process.argv.length < 3 || process.argv.includes(id))) {
    await page.evaluate(async ([id, { step, pose }]) => { const { lab } = globalThis; await lab.open(id, lab.procedures.find((p) => p.id === id).steps.findIndex((s) => s.id === step), {}); if (pose) lab.pose(pose); }, [id, v]);
    await page.waitForFunction(() => globalThis.lab.engine.settled, null, { timeout: 60000 });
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
