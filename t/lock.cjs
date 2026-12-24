// 「回すだけ」の課題の向きと深さを選ぶ：左右の内鼠径輪が、斜視の向きを変えるだけで輪に入る幅（度）を調べる
module.exports = async ({ p, log }) => {
  const r = await p.evaluate(async () => { const N = window.__ln, L = window.__lv, S = N.S, raf = () => new Promise((r) => requestAnimationFrame(r)); document.getElementById('goLearn').click(); N.lnBegin({ id: 'x', n: 'x', sex: 'm', from: { yaw: Math.PI, pitch: 0.35, depth: 5 } }, 'p', [{ ty: 'pick', t: 'x', k: ['none'] }]); for (let k = 0; k < 300 && !(N.LN.on && N.LN.s); k++) await raf();
    N.applyState({ pose: 1, om: 1, si: 1, sex: 'm' }); L.snapAbd(); const w0 = performance.now(); while (performance.now() - w0 < 6000 && !N.settled()) await raf(); S.ob = Math.PI / 6; const out = [];
    for (let pitch = 0.05; pitch <= 0.75; pitch += 0.05) for (let dep = 2; dep <= 11; dep += 1) { const w = { L: [], R: [] }; let lim = 0; for (let k = -180; k < 180; k += 5) { lim = N.lnPlace({ port: 0, yaw: Math.PI, pitch, depth: dep, phi: k * Math.PI / 180 }); if (lim < dep + 0.8) break; for (const s of ['L', 'R']) if (N.lnAim({ k: ['ring' + s], cm: [0, 30] }).in === 1) w[s].push(k); } if (w.L.length && w.R.length) out.push({ pitch: +pitch.toFixed(2), dep, L: [w.L.length * 5, w.L[0], w.L[w.L.length - 1]], R: [w.R.length * 5, w.R[0], w.R[w.R.length - 1]], lim: +lim.toFixed(1) }); }
    return out.sort((a, b) => Math.min(b.L[0], b.R[0]) - Math.min(a.L[0], a.R[0])).slice(0, 14); });
  for (const q of r) log(q);
};
