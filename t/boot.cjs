// 起動の内訳（ブラウザーは毎回新しく起動）。使い方: [RUN=1] [Q=0〜2] node boot.cjs ページ,ページ 回数 CPUの減速率
// RUN=1：入口が使えるようになった直後に「腹腔鏡を始める」を押し、最初の 1 枚を描き終えるまでの時間と、そのときのヒープも測る
const { chromium } = require('playwright'), { serve } = require('./pw.cjs');      // ページは srv18 のファイルをその場で返す
(async () => {
  const pages = process.argv[2].split(','), n = +(process.argv[3] || 3), cpu = +(process.argv[4] || 1);
  for (const u of pages) { const T = [], H = [], S = [], R = [], G = [], GH = []; let mk = null;
    for (let i = 0; i < n; i++) {
      const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 560 } }), p = (await serve(ctx), await ctx.newPage()), c = await p.context().newCDPSession(p); if (cpu > 1) await c.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
      await p.addInitScript(() => { window.__dn = 0; const P = WebGL2RenderingContext.prototype, f = P.drawElements; P.drawElements = function (...a) { window.__dn++; return f.apply(this, a); }; const o = new MutationObserver(() => { if (document.readyState !== 'loading' && !document.getElementById('loading') && window.__lv && !window.__up) { window.__up = performance.now(); } }); o.observe(document, { childList: true, subtree: true }); });
      await p.goto('http://localhost:8765/' + u); await p.waitForFunction(() => window.__up, null, { timeout: 240000, polling: 30 });
      const m = await p.evaluate(() => ({ up: Math.round(window.__up), resp: Math.round(performance.getEntriesByType('navigation')[0].responseEnd), warm: window.__lv.PROF.warm, marks: performance.getEntriesByType('measure').map((e) => [e.name, Math.round(e.duration)]) })); T.push(m.up); R.push(m.resp); S.push(m.warm); mk = m.marks;
      await c.send('HeapProfiler.collectGarbage'); const h = await c.send('Runtime.getHeapUsage'); H.push(Math.round((h.usedSize + (h.backingStorageSize || 0)) / 1e6)); if (process.env.RUN) { const t = await p.evaluate(async () => { const raf = () => new Promise((r) => requestAnimationFrame(r)); document.getElementById('goFree').click(); for (;;) { const a = window.__dn; await raf(); if (document.body.classList.contains('running') && window.__dn - a > 40) break; } const gl = window.__lv.renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); return Math.round(performance.now() - window.__up); }); G.push(t); await c.send('HeapProfiler.collectGarbage'); const g = await c.send('Runtime.getHeapUsage'); GH.push(Math.round((g.usedSize + (g.backingStorageSize || 0)) / 1e6)); }
      if (errs.length) console.log(u, errs.slice(0, 3)); await b.close(); }
    const med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1]; console.log(u.padEnd(14), `操作できるまで 中央値 ${med(T)} ms（${T.join(', ')}）　受信完了 ${med(R)}　シェーダー ${med(S)}　ヒープ ${med(H)} MB`, mk && mk.length ? JSON.stringify(mk) : ''); if (G.length) console.log(''.padEnd(14), `腹腔鏡の最初の 1 枚まで（押してから） 中央値 ${med(G)} ms（${G.join(', ')}）　起動からの合計 ${med(T.map((t, i) => t + G[i]))} ms　ヒープ ${med(GH)} MB`); }
  process.exit(0);
})();
