// 胸腔鏡の名前表示を撮る：node vshot.cjs <page> <肺の位置> <出力名>
const { chromium } = require('./pw.cjs'), [, , url, q, out] = process.argv;
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), ctx = await b.newContext({ viewport: { width: 1000, height: 620 } }), p = await ctx.newPage(), errs = [], W = (ms) => new Promise((r) => setTimeout(r, ms));
  p.on('pageerror', (e) => errs.push(String(e)));
  try {
    await p.goto('http://localhost:8765/' + url); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 80000 });
    await p.evaluate(() => window.__vats.enterVats('r')); await p.waitForFunction(() => document.body.classList.contains('vats'), null, { timeout: 60000 });
    if (+q) await p.evaluate((q) => window.__vats.setLungPos(q), +q); await p.keyboard.press('KeyL'); await W(9000);
    console.log(await p.evaluate(() => { const L = window.__lv, V = window.__vats.VS.r, T = L.THREE, r = new T.Raycaster(); return V.labels.filter((x) => x.p).map((x) => { const v = x.p.clone().project(L.camera), d = L.camera.position.distanceTo(x.p); r.set(L.camera.position, x.p.clone().sub(L.camera.position).normalize()); const h = r.intersectObjects(V.pickables.filter((m) => !m.userData.off && m.visible), false)[0]; return `${x.ja} ${((v.x + 1) / 2 * innerWidth).toFixed(0)},${((1 - v.y) / 2 * innerHeight).toFixed(0)} z${v.z.toFixed(2)} d${d.toFixed(1)} hit ${h ? (h.object.userData.ja || '?') + h.distance.toFixed(1) : '-'}`; }).join('\n'); }));
    await p.screenshot({ path: `${__dirname}/../${out}.png` });
  } finally { await ctx.close(); }
  console.log('errors', JSON.stringify(errs)); process.exit(0);
})().catch((e) => { console.error(String(e).slice(0, 500)); process.exit(1); });
