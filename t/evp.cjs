// 新しいページ（描画は止め、計算だけ進める）で JS を評価する。並行して走らせられる：node evp.cjs <JS のファイル> ['置き換え前=>置き換え後' …]
const { chromium } = require('./pw.cjs'), fs = require('fs');
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), ctx = await b.newContext({ viewport: { width: +(process.env.VP || '560x350').split('x')[0], height: +(process.env.VP || '560x350').split('x')[1] } }), p = await ctx.newPage(), errs = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  let js = fs.readFileSync(process.argv[2], 'utf8'); for (const r of process.argv.slice(3)) { const i = r.indexOf('=>'), a = r.slice(0, i), c = r.slice(i + 2); if (!js.includes(a)) throw new Error('置き換えの対象がない：' + a); js = js.split(a).join(c); }
  try {
    await p.goto(process.env.URL || 'http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 80000 });
    await p.evaluate((keep) => { const L = window.__lv; L.start(); if (!keep) { L.composer.render = () => {}; L.renderer.render = () => {}; } }, !!process.env.DRAW);
    const t0 = Date.now(), r = await p.evaluate((s) => (0, eval)(`(async()=>{const L=window.__lv,T=L.THREE,$=(i)=>document.getElementById(i),wait=(ms)=>new Promise(r=>setTimeout(r,ms)),raf=()=>new Promise(r=>requestAnimationFrame(r));${s}})()`), js);
    console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', 'errors', JSON.stringify(errs.slice(0, 5)));
  } finally { await ctx.close(); }
  process.exit(0);
})().catch((e) => { console.error(String(e).slice(0, 800)); process.exit(1); });
