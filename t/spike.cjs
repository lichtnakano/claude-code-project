// 動いている間の、コマごとの計算時間の並びを調べる（最長フレームがどのコマで、何の計算から生じるか）。使い方: [WARM=回数] node spike.cjs ページ [操作の番号,…]
// 操作：0 体位の変更、1 体位（2 回目）、2 大網めくり、3 小腸よけ、4 胆嚢挙上、5 虫垂展開、6 子宮の挙上、7 側壁の展開。perf.cjs と同じ順にすべて行い、指定した操作の並びだけを書き出す
const { chromium } = require('./pw.cjs');
(async () => {
  const b = await chromium.connectOverCDP(''), p = b.contexts()[0].pages()[0], er = []; p.on('pageerror', (e) => er.push(String(e))); await p.setViewportSize({ width: 320, height: 200 });
  await p.addInitScript(() => { const o = window.requestAnimationFrame.bind(window), T = window.__ft = { c: 0, t: -1, a: [] }; window.requestAnimationFrame = (f) => o((t) => { const a = performance.now(); f(t); const d = performance.now() - a; if (T.t === t) T.a[T.a.length - 1] += d; else T.a.push(d); T.t = t; }); });
  await p.goto('http://localhost:8765/' + process.argv[2]); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 });
  const r = await p.evaluate(async (warm) => { window.__draw = false; const L = window.__lv, P = L.PROF, F = window.__ft, raf = () => new Promise((q) => requestAnimationFrame(q)); let out = [];
    L.start(); if (L.ADAPT) { L.ADAPT.told = true; L.ADAPT.slow = -1e9; L.ADAPT.wait = 1e9; } if (L.REST) L.REST.on = false; for (let i = 0; i < 5; i++) await raf();
    const run = async (n, f, N) => { f(); let ps = P.si, po = P.om; F.a = []; const S = [], O = []; for (let i = 0; i < N; i++) { await raf(); S.push(+(P.si - ps).toFixed(1)); O.push(+(P.om - po).toFixed(1)); ps = P.si; po = P.om; } out.push({ n, 全体: F.a.map((x) => +x.toFixed(1)), 小腸: S, 大網: O }); };
    const all = async () => { await run('体位の変更', () => L.setPose(2, true), 25); L.setPose(0, true); L.snapAbd(); await run('体位（2回目）', () => L.setPose(2, true), 25); await run('大網めくり', () => L.setOmentum(true), 25); await run('小腸よけ', () => L.setRetract(true), 25); L.applyState({}); L.snapAbd(); await run('胆嚢挙上', () => L.setGB(1, true), 25); L.applyState({}); L.snapAbd(); await run('虫垂展開', () => L.setAP(true, true), 25); L.applyState({ pose: 1, om: 1, si: 1, sex: 'f' }); L.snapAbd(); for (let i = 0; i < 60; i++) await raf(); await run('子宮の挙上', () => L.setPelvis('f', '', 1), 25); await run('側壁の展開', () => L.setPelvis('f', 's', 0), 10); };
    for (let i = 0; i < warm; i++) { await all(); out = []; L.applyState({}); L.snapAbd(); for (let k = 0; k < 5; k++) await raf(); } await all(); return out; }, +(process.env.WARM || 0));
  const w = (process.argv[3] || '0,1,2,3,4,5,6,7').split(',').map(Number); for (const i of w) { const q = r[i]; console.log(q.n, '最長', Math.max(...q.全体)); console.log('  全体', q.全体.join(' ')); console.log('  小腸', q.小腸.join(' ')); console.log('  大網', q.大網.join(' ')); }
  console.log('errors', er.length); process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
