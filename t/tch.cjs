// タッチ端末の胸腔鏡・アトラスの配置：node tch.cjs <390x844|844x390> <vats|abd>
const { chromium } = require('./pw.cjs'), W15 = __dirname + '/../', [w, h] = process.argv[2].split('x').map(Number), part = process.argv[3];
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true, deviceScaleFactor: 1 }), p = await ctx.newPage(), errs = [], t0 = Date.now(), W = (ms) => new Promise((r) => setTimeout(r, ms));
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  const chk = (sel) => p.evaluate((sel) => { const B = [...document.querySelectorAll(sel)].filter((e) => e.getBoundingClientRect().width > 0).map((e) => [e.id || e.textContent.slice(0, 8), e.getBoundingClientRect()]), hit = [], out = []; B.forEach(([n, r], i) => { if (r.right > innerWidth + 1 || r.left < -1 || r.bottom > innerHeight + 1 || r.top < -1) out.push(n); for (let j = i + 1; j < B.length; j++) { const c = B[j][1]; if (Math.min(r.right, c.right) - Math.max(r.left, c.left) > 1 && Math.min(r.bottom, c.bottom) - Math.max(r.top, c.top) > 1) hit.push(n + '×' + B[j][0]); } }); return JSON.stringify({ 数: B.length, はみ出し: out, 重なり: hit, 最小: B.length ? [Math.round(Math.min(...B.map((x) => x[1].width))), Math.round(Math.min(...B.map((x) => x[1].height)))] : 0 }); }, sel);
  try {
    await p.goto('http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 80000 });
    if (part === 'vats') { await p.evaluate(() => window.__vats.enterVats('r')); await p.waitForFunction(() => document.body.classList.contains('vats'), null, { timeout: 60000 }); await W(1200); console.log('胸腔鏡', await chk('#tbar button,#inset')); await p.tap('#tbLungV'); await W(900); console.log('肺の圧排', await p.evaluate(() => document.getElementById('tbLungV').textContent)); await p.tap('#tbLab'); await W(900); console.log('名前', await p.evaluate(() => [...document.querySelectorAll('.lab')].filter((e) => e.style.display !== 'none').map((e) => e.textContent).join('・'))); }
    else { await p.evaluate(() => window.__tx.enterAtlas('abd')); await p.waitForFunction(() => window.__tx.A, null, { timeout: 60000 }); await W(800); console.log('腹腔アトラス', await chk('#tbarT button')); await p.tap('#tbListT'); await W(600); }
    await p.screenshot({ path: `${W15}tch_${part}_${w}.png` });
  } finally { await ctx.close(); }
  console.log(((Date.now() - t0) / 1000).toFixed(0) + 's errors', JSON.stringify(errs.slice(0, 5))); process.exit(0);
})().catch((e) => { console.error(String(e).slice(0, 500)); process.exit(1); });
