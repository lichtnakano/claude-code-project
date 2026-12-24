module.exports = async ({ p, log, args, shot, agc }) => {
  const v = JSON.parse(args[0] || '[1.571,1.571,5.8,3.1416]');
  await p.evaluate(async (v) => { const L = window.__lv, N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); L.start(); L.applyState({ pose: 3, om: 1, si: 1, sex: 'm', win: 'i' }); L.snapAbd(); const t = performance.now(); while (performance.now() - t < 6000 && !N.settled()) await raf(); await raf(); N.S.ob = Math.PI / 6; N.lnPlace({ port: v[4] || 0, yaw: v[0], pitch: v[1], depth: v[2], phi: v[3] }); }, v);
  const st = () => p.evaluate(() => { const L = window.__lv, A = L.AGC; return JSON.stringify({ meas: A.meas, corr: A.corr, mean: A.mean, max: A.max, clip: A.clip, exp: L.renderer.toneMappingExposure, L: A.L.slice(0, 4), lost: L.renderer.getContext().isContextLost(), err: L.renderer.getContext().getError(), draw: window.__draw, st: document.body.className, calls: L.renderer.info.render.calls, frame: L.renderer.info.render.frame, tip: (window.__ln.S.tip || (L.cam || L.camera).position).toArray() }); });
  log('前', await st()); await shot(args[1] || 'blk'); log('後', await st());
};
