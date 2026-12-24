// 胸腔鏡の名前表示を V14 と比べる：node vlab.cjs <index.html|fast.html>
const { chromium } = require('./pw.cjs'), url = process.argv[2];
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), ctx = await b.newContext({ viewport: { width: 900, height: 560 } }), p = await ctx.newPage(), errs = [], W = (ms) => new Promise((r) => setTimeout(r, ms));
  p.on('pageerror', (e) => errs.push(String(e)));
  try {
    await p.goto('http://localhost:8765/' + url); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 80000 });
    await p.evaluate(() => window.__vats.enterVats('r')); await p.waitForFunction(() => document.body.classList.contains('vats'), null, { timeout: 60000 });
    await p.evaluate(() => { const L = window.__lv; L.composer.render = () => {}; L.renderer.render = () => {}; });
    for (const q of [0, 1, 2, 3]) {
      if (q) await p.evaluate((q) => window.__vats.setLungPos(q), q); if (!q) await p.keyboard.press('KeyL'); await W(2500);
      console.log(url, q, await p.evaluate(() => [...document.querySelectorAll('.lab')].filter((e) => e.style.display !== 'none').map((e) => e.textContent).join('・') || '（なし）'));
    }
  } finally { await ctx.close(); }
  console.log('errors', JSON.stringify(errs)); process.exit(0);
})().catch((e) => { console.error(String(e).slice(0, 500)); process.exit(1); });
