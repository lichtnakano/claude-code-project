// 内側アプローチの検討：いまの状態での見え方と、まわりの座標
module.exports = async ({ p, log, shot }) => {
  await p.addStyleTag({ content: '.hud,#inset,#xh,#center,#dirs,#btnList,#btnAtlas,#tbar,#plist,#toast,#mission,#dial{display:none!important}' });
  const r = await p.evaluate(async () => { const L = window.__lv, N = window.__ln, raf = () => new Promise((r) => requestAnimationFrame(r)); L.start(); L.applyState({ pose: 3, om: 1, si: 1, sex: 'm' }); L.snapAbd(); const t = performance.now(); while (performance.now() - t < 6000 && !N.settled()) await raf(); await raf();
    const f = (v) => v.toArray().map((x) => +x.toFixed(2)); const out = { ports: L.PORTS.map((q) => f(q.p)), C: L.SIG.C.filter((_, i) => i % 6 === 0).map(f), rety: [] }; for (let z = -4; z <= 12; z += 2) out.rety.push([z, ...[-2, -1, 0, 1, 2, 3, 4, 5, 6, 7].map((x) => +L.RET.y(x, z).toFixed(2))]); return out; });
  log(r);
  const views = { a: [-1, [1.5, 2, 4], 3, 0], b: [0, [2, 1.5, 4], 3.5, 0.8], c: [0, [1.5, 2, 1], 2.5, 1.2] };
  for (const [k, [, t, d, phi]] of Object.entries(views)) { const v = await p.evaluate(([t, d, phi]) => { const L = window.__lv, N = window.__ln, a = L.aimAt(L.PORTS[0].p, new L.THREE.Vector3(...t), d, Math.PI / 6, phi); N.S.ob = Math.PI / 6; const lim = N.lnPlace({ port: 0, yaw: a.yaw, pitch: a.pitch, depth: d, phi }); return [a.yaw, a.pitch, lim, a.off].map((x) => +x.toFixed(2)); }, [t, d, phi]); log(k, v); await shot('med_' + k); }
};
