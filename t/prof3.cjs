// 起動時の CPU プロファイル：関数ごとの自己時間の多い順（node prof3.cjs ページ [減速率]）
const { chromium } = require('playwright'), { serve } = require('./pw.cjs');
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), ctx = await b.newContext({ viewport: { width: 900, height: 560 } }); await serve(ctx); const p = await ctx.newPage(), c = await p.context().newCDPSession(p);
  if (process.argv[3]) await c.send('Emulation.setCPUThrottlingRate', { rate: +process.argv[3] });
  await c.send('Profiler.enable'); await c.send('Profiler.setSamplingInterval', { interval: 200 }); await c.send('Profiler.start');
  await p.goto('http://localhost:8765/' + process.argv[2]); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 100000, polling: 30 });
  const { profile } = await c.send('Profiler.stop'), N = new Map(profile.nodes.map((n) => [n.id, n])), F = new Map(); let sum = 0;
  profile.samples.forEach((s, i) => { const n = N.get(s), k = `${n.callFrame.functionName || '(無名)'}:${n.callFrame.lineNumber + 1}`, d = profile.timeDeltas[i] / 1000; F.set(k, (F.get(k) || 0) + d); sum += d; });
  console.log(process.argv[2], '合計', sum.toFixed(0), 'ms'); console.log([...F].sort((x, y) => y[1] - x[1]).slice(0, 22).map(([k, t]) => t.toFixed(0).padStart(6) + ' ms  ' + k).join('\n')); 
  const src = require('fs').readFileSync(__dirname + '/../srv18/' + process.argv[2], 'utf8').split('\n'), Q = process.argv[4] ? process.argv[4].split(',') : [], L = new Map(); let tk = 0;
  for (const n of profile.nodes) if (Q.includes(`${n.callFrame.functionName || '(無名)'}:${n.callFrame.lineNumber + 1}`)) for (const q of n.positionTicks || []) { L.set(q.line, (L.get(q.line) || 0) + q.ticks); tk += q.ticks; }
  if (Q.length) console.log('計', (tk * 0.2).toFixed(0), 'ms\n' + [...L].sort((x, y) => y[1] - x[1]).slice(0, 24).map(([l, t]) => (t * 0.2).toFixed(1).padStart(7) + ' ms ' + l + ' ' + src[l - 1].trim().slice(0, 170)).join('\n')); await b.close(); process.exit(0); })();
