// 起動の内訳（常駐サーバーから配信。ブラウザーは毎回新しく起動）。使い方: node boot.cjs ページ,ページ 回数 CPUの減速率
const { chromium } = require('playwright'), { serve } = require('./pw.cjs');      // ページは srv18 のファイルをその場で返す
(async () => {
  const pages = process.argv[2].split(','), n = +(process.argv[3] || 3), cpu = +(process.argv[4] || 1);
  for (const u of pages) { const T = [], H = [], S = [], R = []; let mk = null;
    for (let i = 0; i < n; i++) {
      const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 560 } }), p = (await serve(ctx), await ctx.newPage()), c = await p.context().newCDPSession(p); if (cpu > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
      await p.addInitScript(() => { const o = new MutationObserver(() => { if (document.readyState !== 'loading' && !document.getElementById('loading') && window.__lv && !window.__up) { window.__up = performance.now(); } }); o.observe(document, { childList: true, subtree: true }); });
      await p.goto('http://localhost:8765/' + u); await p.waitForFunction(() => window.__up, null, { timeout: 240000, polling: 30 });
      const m = await p.evaluate(() => ({ up: Math.round(window.__up), resp: Math.round(performance.getEntriesByType('navigation')[0].responseEnd), warm: window.__lv.PROF.warm, marks: performance.getEntriesByType('measure').map((e) => [e.name, Math.round(e.duration)]) })); T.push(m.up); R.push(m.resp); S.push(m.warm); mk = m.marks;
      await c.send('HeapProfiler.collectGarbage'); const h = await c.send('Runtime.getHeapUsage'); H.push(Math.round((h.usedSize + (h.backingStorageSize || 0)) / 1e6)); if (errs.length) console.log(u, errs.slice(0, 3)); await b.close(); }
    const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1]; console.log(u.padEnd(14), `操作できるまで 中央値 ${med(T)} ms（${T.join(', ')}）　受信完了 ${med(R)}　シェーダー ${med(S)}　ヒープ ${med(H)} MB`, mk && mk.length ? JSON.stringify(mk) : ''); }
  process.exit(0);
})();
