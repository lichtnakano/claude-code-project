// 「見る」「代表的な視野」を実際に動かして試す：node look.cjs <views|items> <何番目から> <いくつ>
// 小さい画面の新しいページで動かし、止まったときに目的の構造が中央または視野内にあるか、途中で先端が臓器にめり込まないかを調べる
const { chromium } = require('./pw.cjs'), [kind, a, n] = [process.argv[2], +process.argv[3], +process.argv[4]];
(async () => {
  const b = await chromium.connectOverCDP('http://localhost:9333'), ctx = await b.newContext({ viewport: { width: 300, height: 190 } }), p = await ctx.newPage(), errs = [], t0 = Date.now();
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto('' + (process.env.PG || 'http://localhost:8765/fast.html') + ''); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 60000 }); await p.evaluate(() => { const L = window.__lv; L.start(); if (L.composer) L.composer.render = () => {}; L.renderer.render = () => {}; });          // 描画だけを止め、動きの計算は実時間で進める
  console.log('読み込み', ((Date.now() - t0) / 1000).toFixed(1) + 's');
  for (let i = a; i < a + n; i++) {
    const r = await p.evaluate(async ([kind, i]) => {
      const L = window.__lv, S = L.S, raf = () => new Promise((q) => requestAnimationFrame(q)), T = L.THREE, t0 = performance.now(); const L0 = kind === 'views' ? L.VIEWS : L.ITEMS; if (i >= L0.length) return null;
      const it = L0[i]; if (kind === 'views') L.goView(i); else L.lookItem(it);
      let f = 0, near = 9; for (; f < 400; f++) { await raf(); if (L.S.hit !== undefined) near = Math.min(near, L.S.hit); if (!L.LK.v && !L.LK.wait && f > 3) break; if (performance.now() - t0 > 14000) break; }
      for (let k = 0; k < 3; k++) await raf();
      const c = L.centerObj, st = document.getElementById('center').textContent; let res;
      if (kind === 'views') { const v = it.v; const dy = Math.atan2(Math.sin(S.yaw - v.yaw), Math.cos(S.yaw - v.yaw)); res = `ずれ 向き${(Math.hypot(dy, S.pitch - v.pitch) * 57.3).toFixed(1)}° 深さ${(S.depth - v.depth).toFixed(2)}cm ポート${S.port === v.port ? '○' : '×'}`; }
      else { L.scene.updateMatrixWorld(true); const ms = new Set(it.meshes), r = new T.Raycaster(); r.firstHitOnly = true; const live = L.pickables.filter((m) => !m.userData.off && m.geometry.attributes.position); let hit = 0, all = 0; for (let y = -8; y <= 8; y++) for (let x = -10; x <= 10; x++) { r.setFromCamera(new T.Vector2(x / 11, y / 9), L.camera); const h = r.intersectObjects(live, false)[0]; all++; if (h && ms.has(h.object)) hit++; } res = `視野の${(100 * hit / all).toFixed(0)}%` + (ms.has(c) ? '・中央' : ''); }
      return `${i} ${(it.n || it.ja).padEnd(16, '　')} ${((performance.now() - t0) / 1000).toFixed(1)}s ${res}  中央：${st}`;
    }, [kind, i]);
    if (r === null) break; console.log(r);
  }
  await ctx.close(); console.log('errors', JSON.stringify(errs.slice(0, 4)), ((Date.now() - t0) / 1000).toFixed(0) + 's'); process.exit(0);
})().catch((e) => { console.error(String(e)); process.exit(1); });
