// 常駐ページで JS を評価する：node ev.cjs '<async 関数の本体>' [撮影ファイル名]
const { chromium } = require('./pw.cjs');
(async () => { const b = await chromium.connectOverCDP('http://localhost:9333'); const p = b.contexts()[0].pages()[0]; const errs = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  if (process.env.RELOAD) { await p.goto(process.env.URL || 'http://localhost:8765/fast.html'); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 100000 }); }
  const t0 = Date.now(); const r = await p.evaluate((s) => (0, eval)(`(async()=>{const L=window.__lv,T=L.THREE,$=(i)=>document.getElementById(i),wait=(ms)=>new Promise(r=>setTimeout(r,ms)),raf=()=>new Promise(r=>requestAnimationFrame(r));${s}})()`), process.argv[2]);
  console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1)); if (process.argv[3]) await p.screenshot({ path: `${__dirname}/../${process.argv[3]}.png` });
  console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', 'errors', errs.slice(0, 5)); process.exit(0); })();
