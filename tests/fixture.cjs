// 検査に共通の道具。ページを開いたときから終わりまで、エラー、失敗した通信、WebGL コンテキストロストを集め、0 件であることを確かめる。app は教材の画面、lab は検査のページ（tests/lab/）を使う。
const { test: base, expect } = require('playwright/test'), { PROCEDURES } = require('../src/procedures/index.ts');

/** 画面を縮めて、写っている画素（黒でない画素）の割合、平均の明るさ、色の並びを返す */
const survey = (page, png) => page.evaluate(async (s) => {
  const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), g = new OffscreenCanvas(120, 90).getContext('2d');
  g.drawImage(image, 0, 0, 120, 90);
  const { data } = g.getImageData(0, 0, 120, 90), light = Array.from({ length: 10800 }, (_, i) => (data[4 * i] + data[4 * i + 1] + data[4 * i + 2]) / 3);
  return { lit: light.filter((v) => v > 12).length / 10800, mean: light.reduce((a, b) => a + b, 0) / 10800, pixels: [...data] };
}, png);

/** ページ page で起きた異常を集める。finish で、forgive に挙げたもののほかに 1 件もなく、コンテキストロストが expected 回であることを確かめる */
async function watch(page) {
  const wrong = [], asked = [], forgiven = [], loss = { expected: 0 };
  page.on('pageerror', (e) => wrong.push(`例外 ${e}`));
  // 「GPU stall due to ReadPixels」は、画面のないブラウザーが canvas を写し取るときに出る（画素を読み取らないページでも出る）ので数えない
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('GPU stall due to ReadPixels')) wrong.push(`コンソール ${m.text()}`); });
  page.on('requestfailed', (r) => wrong.push(`通信 ${r.url()}`));
  page.on('response', (r) => { asked.push(new URL(r.url()).pathname); if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
  await page.addInitScript(() => { window.lost = 0; addEventListener('webglcontextlost', () => { window.lost++; }, true); });
  const finish = async () => { expect(wrong.filter((w) => !forgiven.some((re) => re.test(w)))).toEqual([]); expect(await page.evaluate(() => window.lost)).toBe(loss.expected); };
  return { asked, forgiven, loss, finish };
}

const test = base.extend({
  app: async ({ page }, use) => {
    const { asked, forgiven, loss, finish } = await watch(page);
    await use({
      asked,
      /** わざと起こすエラーのうち、数えないもの（正規表現） */
      forgive: (re) => { forgiven.push(re); },
      /** WebGL のコンテキストを途切れさせる。restore を呼ぶと戻る */
      cut: async () => { loss.expected++; await page.evaluate(() => { window.broken = document.querySelector('#view').getContext('webgl2').getExtension('WEBGL_lose_context'); window.broken.loseContext(); }); },
      restore: () => page.evaluate(() => { window.broken.restoreContext(); }),
      /** 画面 name（route.ts の nameOf）の視点と形が止まり、名札まで並ぶのを待つ */
      ready: (name) => page.waitForFunction((n) => document.body.dataset.ready === n, name, { timeout: 60000 }),
      /** 3D の領域を撮影する。名札と、上に重なるボタンは消しておく */
      look: async () => {
        await page.waitForTimeout(500);
        const png = await page.locator('#view').screenshot({ style: '#tags, #leads, #back, #dial { visibility: hidden !important }' });
        return { png, ...(await survey(page, png.toString('base64'))) };
      },
    });
    await finish();
  },
  lab: async ({ page }, use) => {
    const { finish } = await watch(page);
    await page.goto('http://127.0.0.1:4174/tests/lab/lab.html');
    await page.waitForFunction(() => globalThis.lab);
    await use(page);
    await finish();
  },
});

/** 2 枚の画像の、画素の値の差の平均（0〜255） */
const apart = (a, b) => a.pixels.reduce((s, v, i) => s + Math.abs(v - b.pixels[i]), 0) / a.pixels.length;

/** 遷移まで作り終えた術式。ほかの術式の遷移は、測った値を表示するだけにする */
const MOVED = ['chole', 'appe', 'tapp'];

module.exports = { test, expect, PROCEDURES, MOVED, apart };
