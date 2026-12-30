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

/** GPU に置いたもの（バッファ、テクスチャ、プログラムなど）を、作った数から消した数を引いて数える */
const countGpu = (page) => page.addInitScript(() => {
  const live = {}, g = WebGL2RenderingContext.prototype, sizes = new Map(), flat = new Map(); window.gpu = { live, bytes: 0 };
  for (const kind of ['Buffer', 'Texture', 'Framebuffer', 'Renderbuffer', 'Program', 'VertexArray']) {
    const [make, drop] = [g[`create${kind}`], g[`delete${kind}`]]; live[kind] = 0;
    g[`create${kind}`] = function () { const o = make.call(this); live[kind]++; return o; };
    g[`delete${kind}`] = function (o) { if (o) { live[kind]--; window.gpu.bytes -= sizes.get(o) ?? 0; sizes.delete(o); } drop.call(this, o); };
  }
  const { bufferData, texStorage2D, texImage2D, generateMipmap } = g, put = (o, n) => { window.gpu.bytes += n - (sizes.get(o) ?? 0); sizes.set(o, n); };
  g.bufferData = function (target, data, ...rest) { const at = { [this.ARRAY_BUFFER]: this.ARRAY_BUFFER_BINDING, [this.ELEMENT_ARRAY_BUFFER]: this.ELEMENT_ARRAY_BUFFER_BINDING, [this.PIXEL_PACK_BUFFER]: this.PIXEL_PACK_BUFFER_BINDING, [this.UNIFORM_BUFFER]: this.UNIFORM_BUFFER_BINDING }[target]; put(this.getParameter(at), typeof data === 'number' ? data : data.byteLength); bufferData.call(this, target, data, ...rest); };
  g.texStorage2D = function (target, levels, format, w, h) { put(this.getParameter(this.TEXTURE_BINDING_2D), Array.from({ length: levels }, (_, k) => 4 * Math.max(1, w >> k) * Math.max(1, h >> k)).reduce((a, b) => a + b, 0)); texStorage2D.call(this, target, levels, format, w, h); };
  g.texImage2D = function (...a) { const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5].width, a[5].height], o = this.getParameter(this.TEXTURE_BINDING_2D); flat.set(o, 4 * w * h); put(o, 4 * w * h); texImage2D.apply(this, a); };
  g.generateMipmap = function (target) { const o = this.getParameter(this.TEXTURE_BINDING_2D); if (flat.has(o)) put(o, (flat.get(o) * 4) / 3); generateMipmap.call(this, target); };
});

test('術式を 2 周しても、GPU に置くものが増えない', async ({ app }, info) => {
  await countGpu(app.page);
  await app.page.goto('/');
  await app.ready('chole');
  const read = async () => { await app.page.waitForTimeout(700); return app.page.evaluate(() => ({ ...window.gpu.live, KB: Math.round(window.gpu.bytes / 1000) })); }, laps = [await read()];
  for (let lap = 0; lap < 2; lap++) {
    for (const id of ['appe', 'tapp', 'sigm', 'tlh', 'chole']) { await app.page.getByRole('button', { name: PROCEDURES[id], exact: true }).click(); await app.ready(id); }
    laps.push(await read());
  }
  console.log(info.project.name, JSON.stringify(laps));
  expect(laps[0].Texture).toBeGreaterThan(8);
  expect(laps[0].KB).toBeGreaterThan(5000);
  expect(laps[1]).toEqual(laps[0]);
  expect(laps[2]).toEqual(laps[0]);
});

test('WebGL のコンテキストが途切れても、同じ視野に戻る', async ({ page }) => {
  await page.goto('/#tapp');
  const ready = () => page.waitForFunction(() => document.body.dataset.ready === 'tapp' && document.querySelector('#status').textContent === '', null, { timeout: 60000 }), mean = async () => { await page.waitForTimeout(900); return page.evaluate(async (s) => { const i = await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), c = new OffscreenCanvas(96, 96), g = c.getContext('2d'); g.drawImage(i, 0, 0, 96, 96); return [...g.getImageData(0, 0, 96, 96).data]; }, (await page.locator('#view').screenshot()).toString('base64')); };
  await ready();
  const before = await mean();
  await page.evaluate(() => { window.cut = document.querySelector('#view').getContext('webgl2').getExtension('WEBGL_lose_context'); window.cut.loseContext(); });
  await expect(page.locator('#status')).toHaveText('描画を復元しています');
  await page.evaluate(() => { window.cut.restoreContext(); });
  await ready();
  const after = await mean();
  expect(before.reduce((t, v, i) => t + Math.abs(v - after[i]), 0) / before.length).toBeLessThan(2);
});

test('動いている間だけ解像度を下げ、止まると元へ戻す', async ({ app }) => {
  await app.page.goto('/#tlh');
  await app.ready('tlh');
  await app.page.waitForTimeout(700);
  const seen = await app.page.evaluate(async () => {
    const v = document.querySelector('#view'), full = Math.floor(v.clientWidth * Math.min(devicePixelRatio, 2)), seen = [], r = v.getBoundingClientRect(), send = (type, x, buttons) => { v.dispatchEvent(new PointerEvent(type, { pointerId: 1, isPrimary: true, bubbles: true, clientX: r.x + x, clientY: r.y + 200, buttons })); };
    v.setPointerCapture = () => undefined;      // 合成した操作には、本物のポインターがない
    send('pointerdown', 100, 1);
    for (let i = 0; i < 90; i++) { send('pointermove', 100 + (i % 2 ? 6 : 0), 1); await new Promise((ok) => { requestAnimationFrame(ok); }); seen.push(v.width); }
    send('pointerup', 100, 0);
    await new Promise((ok) => { setTimeout(ok, 1500); });
    return { full, moving: Math.min(...seen), rest: v.width };
  });
  expect(seen.moving).toBeLessThan(seen.full);      // ソフトウェア描画では、必ず 1 コマの時間が目安を超える
  expect(seen.rest).toBe(seen.full);
});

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
