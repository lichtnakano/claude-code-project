// 1 枚にまとめた HTML（dist-single/）の検査。通信を断ったブラウザーでファイルを直接開き、入っている術式のすべてを、両方のモードで表示できることを確かめる。
// 使い方：node pipeline/offline.mjs のあとに、node tests/offline.cjs
const fs = require('node:fs'), path = require('node:path'), { pathToFileURL } = require('node:url'), { chromium } = require('playwright');

const DIR = path.join(__dirname, '../dist-single'), files = fs.readdirSync(DIR).filter((f) => f.endsWith('.html'));

(async () => {
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), seen = [];
  let bad = files.length ? 0 : 1;
  for (const file of files) {
    const context = await browser.newContext({ viewport: { width: 900, height: 600 }, offline: true, reducedMotion: 'reduce' }), page = await context.newPage(), wrong = [];
    page.on('pageerror', (e) => wrong.push(String(e)));
    page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('GPU stall due to ReadPixels')) wrong.push(m.text()); });
    page.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) wrong.push(`通信 ${r.url()}`); });
    await page.goto(pathToFileURL(path.join(DIR, file)).href);
    await page.waitForFunction(() => document.body.dataset.ready === 'title');
    const list = await page.locator('#list input').evaluateAll((all) => all.map((e) => e.value)), broken = await page.locator('#title img').evaluateAll(async (all) => { await Promise.allSettled(all.map((i) => i.decode())); return all.filter((i) => !i.naturalWidth).length; });
    if (broken) wrong.push(`表示されない画像 ${broken}`);
    for (const id of list) for (const mode of ['guide', 'free']) {
      await page.evaluate((h) => { location.hash = h; }, `${id}-${mode}`);
      await page.waitForFunction(([id, mode]) => document.body.dataset.ready?.startsWith(`${id}-${mode}`), [id, mode], { timeout: 60000 });
      await page.waitForTimeout(400);
      const png = (await page.locator('#view').screenshot({ style: '#tags, #leads, #back, #dial { visibility: hidden !important }' })).toString('base64');
      const lit = await page.evaluate(async (s) => { const g = new OffscreenCanvas(90, 60).getContext('2d'); g.drawImage(await createImageBitmap(await (await fetch(`data:image/png;base64,${s}`)).blob()), 0, 0, 90, 60); const { data } = g.getImageData(0, 0, 90, 60); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 36) n++; return n / 5400; }, png);
      if (lit < 0.9) wrong.push(`${id} ${mode}：写っている画素が ${(100 * lit).toFixed(0)} %`);
    }
    seen.push(...list);
    if (wrong.length) bad++;
    console.log(`${file}：${list.join('、')}、両方のモードを表示。エラーと通信 ${wrong.length} 件`); for (const w of wrong) console.log(`  ${w}`);
    await context.close();
  }
  await browser.close();
  console.log(`入っている術式：${new Set(seen).size}／4`);
  process.exitCode = bad || new Set(seen).size !== 4 ? 1 : 0;
})().catch((e) => { console.error(e); process.exit(1); });
