// 使い方: node shot.cjs <出力名> <JSON 配列> [url] ： 状態を即時に設定し、露出を早く収束させて撮る
// 1件: { port, pose, om, tgt:[x,y,z] | key, depth, phi(度), ob(0|30), eval:'js', n:名前, clean:bool }
const { open } = require('./lib.cjs');
(async () => {
  const name = process.argv[2], shots = JSON.parse(process.argv[3]), url = process.argv[4] || 'http://localhost:8765/fast.html';
  const [w, h] = (process.env.VP || '900x560').split('x').map(Number);
  const { chromium } = require('./pw.cjs'); const b = await chromium.connectOverCDP('http://localhost:9333'); const c = b.contexts()[0], p = c.pages()[0]; const errs = [];
  p.on('pageerror', (e) => errs.push('pageerror ' + String(e))); p.on('console', (m) => { if (m.type() === 'error') errs.push('console ' + m.text()); });
  const tl = Date.now(); if (p.viewportSize()?.width !== w) await p.setViewportSize({ width: w, height: h });
  if (process.env.RELOAD || !p.url().startsWith('http')) { await p.goto(url); await p.waitForFunction(() => !document.getElementById('loading'), null, { timeout: 100000 }); await p.evaluate(() => { window.__lv.start(); }); }
  const ms = Date.now() - tl;
  let k = 0; const t0 = Date.now();
  for (const s of shots) {
    const info = await p.evaluate(async (s) => {
      const L = window.__lv, T = L.THREE, raf = () => new Promise((r) => requestAnimationFrame(r)); L.ADAPT.told = true;
      if (s.port !== undefined || s.first) L.setPort(s.port ?? 0, true);
      if (s.pose !== undefined) L.setPose(s.pose, true); if (s.om !== undefined) L.setOmentum(!!s.om, true);
      if (s.eval) await (0, eval)(`(async()=>{const L=window.__lv,S=L.S,T=L.THREE;${s.eval}})()`);
      if (s.gb !== undefined) L.setGB(s.gb, true); if (s.port !== undefined || s.pose !== undefined || s.om !== undefined || s.gb !== undefined || s.eval) L.snapAbd();
      const W = L.W, S = L.S; S.ob = (s.ob ?? 30) * Math.PI / 180; S.phi = S.tphi = (s.phi ?? 0) * Math.PI / 180;
      let c; if (s.tgt) c = new T.Vector3(...s.tgt); else if (s.key) { const m = L.ORG[s.key].mesh; m.geometry.computeBoundingBox(); c = m.geometry.boundingBox.getCenter(new T.Vector3()); }
      let info = {};
      if (c) { // 斜視鏡：先端から見た目標の向きが、軸から ob だけ下（phi の向き）になるように、軸の向きを反復で求める
        const P = W.ports[S.port].p, sd = new T.Vector3().crossVectors(W.fwd, W.up), dep = s.depth ?? 6; let yaw, pitch, a = c.clone().sub(P).normalize();
        const ang = (v) => [Math.atan2(v.dot(sd), v.dot(W.fwd)), Math.asin(Math.max(-1, Math.min(1, -v.dot(W.up))))];
        [yaw, pitch] = ang(a);
        for (let it = 0; it < 40; it++) { const ax = W.fwd.clone().multiplyScalar(Math.cos(pitch) * Math.cos(yaw)).addScaledVector(sd, Math.cos(pitch) * Math.sin(yaw)).addScaledVector(W.up, -Math.sin(pitch));
          const up = W.up.clone().addScaledVector(ax, -ax.dot(W.up)).normalize(), rt = new T.Vector3().crossVectors(ax, up).normalize();
          const vw = ax.clone().multiplyScalar(Math.cos(S.ob)).addScaledVector(up, -Math.cos(S.phi) * Math.sin(S.ob)).addScaledVector(rt, Math.sin(S.phi) * Math.sin(S.ob)).normalize();
          const want = c.clone().sub(P.clone().addScaledVector(ax, dep)).normalize(), [y1, p1] = ang(want), [y2, p2] = ang(vw); yaw += (y1 - y2) * 0.6; pitch += (p1 - p2) * 0.6; pitch = Math.max(W.pmin, Math.min(W.pmax, pitch)); }
        S.yaw = S.ty = yaw; S.pitch = S.tp = pitch; S.depth = S.td = dep; info = { yaw: +yaw.toFixed(3), pitch: +pitch.toFixed(3) }; }
      if (s.set) for (const k in s.set) { S[k] = s.set[k]; const t = { yaw: 'ty', pitch: 'tp', depth: 'td', phi: 'tphi' }[k]; if (t) S[t] = s.set[k]; }
      for (let i = 0; i < (s.frames ?? 6); i++) { L.AGC.mt = 0; await raf(); const A = L.AGC, e = Math.max(0.01, Math.min(5, Math.min(A.key / (A.mean + 1e-5), A.hi / (A.max + 1e-5)) * A.corr)); if (i > 1) L.renderer.toneMappingExposure = e; }
      document.getElementById('toast').classList.remove('show'); await raf();
      const tip = L.camera.position; return { ...info, depth: +S.depth.toFixed(2), lim: +S.lim.toFixed(2), tip: tip.toArray().map((v) => +v.toFixed(1)), center: L.centerObj && L.centerObj.userData.ja, meas: +L.AGC.meas.toFixed(3), corr: +L.AGC.corr.toFixed(2), clip: L.AGC.clip };
    }, s);
    if (s.clean) await p.evaluate(() => document.body.classList.add('clean')); else await p.evaluate(() => document.body.classList.remove('clean'));
    const f = `${__dirname}/../${name}_${s.n ?? k}.png`; await p.screenshot({ path: f, animations: 'disabled' }); k++;
    console.log(((Date.now() - t0) / 1000).toFixed(1) + 's', s.n ?? k - 1, JSON.stringify(info));
  }
  console.log('load', ms, 'errors:', errs.slice(0, 5)); process.exit(0);
})();
