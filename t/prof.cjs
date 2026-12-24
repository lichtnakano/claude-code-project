// 起動時の CPU プロファイル：関数ごとの自己時間と、行ごとの合計時間の上位を出す
const { chromium } = require('playwright'), { serve } = require('./pw.cjs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 560 } }), p = (await serve(ctx), await ctx.newPage()), c = await p.context().newCDPSession(p);
  await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 }); await c.send('Profiler.start');
  await p.goto('http://localhost:8765/' + process.argv[2]); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 100000, polling: 30 });
  const { profile } = await c.send('Profiler.stop'); const N = new Map(profile.nodes.map((n) => [n.id, n])), self = new Map(), dt = profile.timeDeltas; profile.samples.forEach((s, i) => self.set(s, (self.get(s) || 0) + dt[i]));
  const par = new Map(); for (const n of profile.nodes) for (const k of n.children || []) par.set(k, n.id);
  const F = new Map(), T = new Map(); const nm = (n) => `${n.callFrame.functionName || '(無名)'} ${n.callFrame.url.split('/').pop()}:${n.callFrame.lineNumber + 1}`;
  for (const [id, t] of self) { const n = N.get(id); F.set(nm(n), (F.get(nm(n)) || 0) + t); const seen = new Set(); let q = id; while (q !== undefined) { const k = nm(N.get(q)); if (!seen.has(k)) { seen.add(k); T.set(k, (T.get(k) || 0) + t); } q = par.get(q); } }
  const top = (M, k) => [...M].sort((x, y) => y[1] - x[1]).slice(0, k).map(([a, t]) => `${(t / 1000).toFixed(0).padStart(6)} ms  ${a}`).join('\n'); console.log('自己時間\n' + top(F, 26) + '\n合計時間\n' + top(T, 34)); await b.close(); process.exit(0);
})();
