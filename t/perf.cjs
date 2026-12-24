// 動いている間の計算時間（描画を除く JS）を、公開中の版と新しい版で比べる。小さい画面で描画の負担を減らす
const { chromium } = require('./pw.cjs');
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), p = b.contexts()[0].pages()[0], errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.setViewportSize({ width: 320, height: 200 });
  for (const [n, u] of (process.argv[2] || 'V17=v17.html,V18=fast.html').split(',').map((q) => q.split('='))) {
    await p.goto('http://localhost:8765/' + u); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 });
    const r = await p.evaluate(async (n) => {
      const L = window.__lv, P = L.PROF, raf = () => new Promise((q) => requestAnimationFrame(q)), out = [];
      L.start(); for (let i = 0; i < 5; i++) await raf();
      const run = async (name, f, N) => { f(); for (const k in P) if (typeof P[k] === 'number') P[k] = 0; const mx = { si: 0, om: 0 }; let ps = 0, po = 0; for (let i = 0; i < N; i++) { await raf(); mx.si = Math.max(mx.si, P.si - ps); mx.om = Math.max(mx.om, P.om - po); ps = P.si; po = P.om; }
        out.push(`${name.padEnd(8, '　')} 1フレームあたり 小腸 ${(P.si / N).toFixed(1)}ms（最大${mx.si.toFixed(0)}） 大網 ${(P.om / N).toFixed(1)}ms（最大${mx.om.toFixed(0)}）`); };
      await run('体位の変更', () => L.setPose(2, true), 25);
      L.setPose(0, true); L.snapAbd(); await run('体位（2回目）', () => L.setPose(2, true), 25);
      await run('大網めくり', () => L.setOmentum(true), 25);
      await run('小腸よけ', () => L.setRetract(true), 25);
      if (L.setGB) { L.applyState({}); L.snapAbd(); await run('胆嚢挙上', () => L.setGB(1, true), 25); L.applyState({}); L.snapAbd(); await run('虫垂展開', () => L.setAP(true, true), 25); }
      if (L.setPelvis) { L.applyState({ pose: 1, om: 1, si: 1, sex: 'f' }); L.snapAbd(); for (let i = 0; i < 60; i++) await raf(); await run('子宮の挙上', () => L.setPelvis('f', '', 1), 25); await run('側壁の展開', () => L.setPelvis('f', 's', 0), 10); }
      return out;
    }, n);
    console.log(n + '\n  ' + r.join('\n  '));
  }
  await p.setViewportSize({ width: 900, height: 560 }); console.log('errors', JSON.stringify(errs)); process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
