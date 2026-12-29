const { test: base, expect } = require('playwright/test');

const PROCEDURES = { chole: '胆嚢摘出術', appe: '虫垂切除術', tapp: '鼠径ヘルニア修復術（TAPP）', sigm: 'S状結腸切除術', tlh: '腹腔鏡下子宮全摘術' };

/** 画面を開いたときから終わりまで、エラー・失敗した通信・WebGL コンテキストロストを集め、0 件であることを確かめる */
const test = base.extend({
  app: async ({ page }, use) => {
    const wrong = [], asked = [];
    page.on('pageerror', (e) => wrong.push(`例外 ${e}`));
    page.on('console', (m) => { if (m.type() === 'error') wrong.push(`コンソール ${m.text()}`); });
    page.on('requestfailed', (r) => wrong.push(`通信 ${r.url()}`));
    page.on('response', (r) => { asked.push(new URL(r.url()).pathname); if (r.status() >= 400) wrong.push(`${r.status()} ${r.url()}`); });
    await page.addInitScript(() => { window.lost = 0; addEventListener('webglcontextlost', () => { window.lost++; }, true); });
    const ready = (id) => page.waitForFunction((i) => document.body.dataset.ready === i && document.querySelector('#status').textContent === '', id, { timeout: 60000 });
    /** 3D の領域を撮影し、写っている画素の割合と平均の明るさ、画像そのものを返す */
    const look = async () => {
      await page.waitForTimeout(700);
      const png = (await page.locator('#view').screenshot()).toString('base64');
      return { png, ...(await page.evaluate(async (s) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), c = new OffscreenCanvas(160, 120), g = c.getContext('2d'); g.drawImage(i, 0, 0, 160, 120); const d = g.getImageData(0, 0, 160, 120).data; let lit = 0, sum = 0; for (let k = 0; k < d.length; k += 4) { const v = (d[k] + d[k + 1] + d[k + 2]) / 3; sum += v; if (v > 12) lit++; } return { lit: lit / 19200, mean: sum / 19200 }; }, png)) };
    };
    await use({ page, ready, look, asked });
    expect(wrong).toEqual([]);
    expect(await page.evaluate(() => window.lost)).toBe(0);
  },
});

for (const [id, title] of Object.entries(PROCEDURES)) {
  test(`${title}：その術式のデータだけを読み込んで表示する`, async ({ app }, info) => {
    await app.page.goto(`/#${id}`);
    await app.ready(id);
    await expect(app.page.getByRole('button', { name: title, exact: true })).toHaveAttribute('aria-pressed', 'true');
    const seen = await app.look();
    expect(seen.lit).toBeGreaterThan(0.8);
    expect(seen.mean).toBeGreaterThan(45);
    expect(app.asked.filter((p) => p.includes('/packs/'))).toEqual([`/packs/${id}.json`]);
    const size = info.project.name === 'phone' ? 512 : 1024, images = app.asked.filter((p) => p.endsWith('.webp'));
    expect(images.length).toBeGreaterThanOrEqual(16);
    expect(new Set(images).size).toBe(images.length);
    expect(await app.page.evaluate(async (list) => Promise.all(list.map(async (p) => (await createImageBitmap(await (await fetch(p)).blob())).height)), images)).toEqual(images.map(() => size));
  });
}

test('5 術式を順に切り替えて、最初の術式へ戻れる', async ({ app }) => {
  await app.page.goto('/');
  await app.ready('chole');
  const first = await app.look();
  for (const id of ['appe', 'tapp', 'sigm', 'tlh', 'chole']) {
    await app.page.getByRole('button', { name: PROCEDURES[id], exact: true }).click();
    await app.ready(id);
  }
  const last = await app.look();
  expect(Math.abs(last.mean - first.mean)).toBeLessThan(3);
});

test('回転と拡大で視野が変わる', async ({ app }, info) => {
  await app.page.goto('/#sigm');
  await app.ready('sigm');
  const start = await app.look(), box = await app.page.locator('#view').boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
  if (info.project.name === 'phone') {
    const touch = await app.page.context().newCDPSession(app.page), send = (type, points) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([px, py], id) => ({ x: px, y: py, id })) });
    await send('touchStart', [[x, y]]); for (let i = 1; i <= 6; i++) await send('touchMove', [[x + 12 * i, y + 5 * i]]); await send('touchEnd', []);
    const turned = await app.look(); expect(turned.png).not.toBe(start.png); expect(turned.lit).toBeGreaterThan(0.6);
    await send('touchStart', [[x - 40, y], [x + 40, y]]); for (let i = 1; i <= 6; i++) await send('touchMove', [[x - 40 - 8 * i, y], [x + 40 + 8 * i, y]]); await send('touchEnd', []);
    expect((await app.look()).png).not.toBe(turned.png);
  } else {
    await app.page.mouse.move(x, y); await app.page.mouse.down(); await app.page.mouse.move(x + 90, y + 40, { steps: 6 }); await app.page.mouse.up();
    const turned = await app.look(); expect(turned.png).not.toBe(start.png); expect(turned.lit).toBeGreaterThan(0.6);
    await app.page.mouse.wheel(0, -240);
    expect((await app.look()).png).not.toBe(turned.png);
  }
});

test('画面からはみ出さず、3D の領域が 80 % 以上を占める', async ({ app }) => {
  await app.page.goto('/');
  await app.ready('chole');
  const r = await app.page.evaluate(() => { const v = document.querySelector('#view').getBoundingClientRect(), n = document.querySelector('#list').getBoundingClientRect(); return { over: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight], share: (v.width * v.height) / (innerWidth * innerHeight), gap: n.top - v.bottom }; });
  expect(r.over).toEqual([0, 0]);
  expect(r.share).toBeGreaterThan(0.8);
  expect(r.gap).toBeGreaterThanOrEqual(0);
});
