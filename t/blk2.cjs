// 描き始めの明るさの推移：何コマ目から見えるか（隠す・待つ・視点を戻すの3条件）
module.exports = async ({ p, log, args }) => {
  const v = JSON.parse(args[0] || '[1.571,1.571,5.8,3.1416]');
  await p.evaluate(async (v) => { const L = window.__lv, N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); L.start(); L.applyState({ pose: 3, om: 1, si: 1, sex: 'm', win: 'i' }); L.snapAbd(); const t = performance.now(); while (performance.now() - t < 6000 && !N.settled()) await raf(); await raf(); N.S.ob = Math.PI / 6; N.lnPlace({ port: v[4] || 0, yaw: v[0], pitch: v[1], depth: v[2], phi: v[3] }); }, v);
  const go = (n) => p.evaluate(async (n) => { const L = window.__lv, A = L.AGC, S = window.__ln.S, raf = () => new Promise((r) => requestAnimationFrame(r)), o = []; window.__draw = true; for (let i = 0; i < n; i++) { await raf(); o.push([A.meas, A.corr, L.renderer.toneMappingExposure, S.depth, S.yaw, S.pitch].map((x) => +x.toFixed(3)).join('/')); } window.__draw = false; return o; }, n);
  for (const x of await go(8)) log('meas/corr/exp/depth/yaw/pitch', x);
  log(await p.evaluate(() => { const L = window.__lv, c = L.composer; return JSON.stringify({ passes: c ? c.passes.map((q) => q.constructor.name + ':' + q.enabled) : null, ca: L.renderer.getClearAlpha() }); }));
};
