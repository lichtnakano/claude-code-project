// 操作を始めてから止まるまで（160 コマ）の計算時間を、2 つの版で交互に測って比べる（最長のコマが操作の途中か、終わりかも分かる）。使い方: node whole.cjs ページA ページB [回数]
// perf.cjs は動き始めの 25 コマまでを測る。こちらは、動き終えたときの当たり判定の更新などを含む
const { chromium } = require('./pw.cjs'), PG = process.argv.slice(2, 4), N = +(process.argv[4] || 4), med = (a) => { const b = [...a].sort((x, y) => x - y), n = b.length >> 1; return b.length % 2 ? b[n] : (b[n - 1] + b[n]) / 2; };
(async () => {
  const b = await chromium.connectOverCDP(''), R = PG.map(() => []); let er = 0;
  for (let i = 0; i < N; i++) for (let q = 0; q < PG.length; q++) { const c = await b.newContext({ viewport: { width: 320, height: 200 } }), p = await c.newPage(); p.on('pageerror', (e) => { er++; console.log('例外', String(e).slice(0, 300)); });
    await p.addInitScript(() => { const o = window.requestAnimationFrame.bind(window), T = window.__ft = { t: -1, a: [] }; window.requestAnimationFrame = (f) => o((t) => { const a = performance.now(); f(t); const d = performance.now() - a; if (T.t === t) T.a[T.a.length - 1] += d; else T.a.push(d); T.t = t; }); });
    await p.goto('http://localhost:8765/' + PG[q]); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 90000 });
    R[q].push(await p.evaluate(async () => { window.__draw = false; const L = window.__lv, F = window.__ft, raf = () => new Promise((r) => requestAnimationFrame(r)), out = []; L.start(); if (L.ADAPT) { L.ADAPT.told = true; L.ADAPT.slow = -1e9; L.ADAPT.wait = 1e9; } if (L.REST) L.REST.on = false; for (let i = 0; i < 40; i++) await raf();
      const run = async (n, f) => { f(); F.a = []; for (let i = 0; i < 160; i++) await raf(); let k = 0; F.a.forEach((v, i) => { if (v > F.a[k]) k = i; }); out.push({ n, avg: F.a.reduce((x, y) => x + y, 0) / 160, max: F.a[k], at: k }); };
      await run('体位の変更', () => L.setPose(2, true)); await run('大網をめくる', () => L.setOmentum(true)); await run('小腸をよける', () => L.setRetract(true)); await run('小腸を戻す', () => L.setRetract(false)); await run('大網を戻す', () => L.setOmentum(false));
      await run('胆嚢の挙上', () => L.setGB(1, true)); await run('胆嚢の剥離', () => L.setGB(2, true)); await run('胆嚢を戻す', () => L.setGB(0, true)); await run('虫垂の展開', () => L.setAP(true, true)); await run('虫垂を戻す', () => L.setAP(false, true));
      L.applyState({ pose: 1, om: 1, si: 1, sex: 'f' }); L.snapAbd(); for (let i = 0; i < 90; i++) await raf(); await run('子宮の挙上', () => L.setPelvis('f', '', 1)); await run('側壁の展開', () => L.setPelvis('f', 's', 0)); return out; })); await c.close(); }
  console.log(`A = ${PG[0]}　B = ${PG[1]}　各 ${N} 回の中央値（ms）`); R[0][0].forEach((o, k) => { const v = R.map((r) => `平均 ${med(r.map((x) => x[k].avg)).toFixed(1)}・最長 ${med(r.map((x) => x[k].max)).toFixed(0)}（コマ ${r.map((x) => x[k].at).join(' ')}）`); console.log(`  ${o.n}　A ${v[0]}　B ${v[1] || ''}`); });
  console.log('例外', er); process.exit(er ? 1 : 0);
})().catch((e) => { console.error(String(e).slice(0, 500)); process.exit(1); });
