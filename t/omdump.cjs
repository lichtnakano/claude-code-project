// 大網の作り直しに使う形（実行時の値）を書き出す → om/dump.json
module.exports = async ({ p, log }) => { const r = await p.evaluate(() => { const L = window.__lv, OM = L.OM, A = (a) => Array.from(a, (v) => +v.toFixed(3)), o = {}; L.start(); L.applyState({ pose: 0 }); L.snapAbd();
    const add = (k, m) => { const g = m.geometry, P = g.attributes.position; o[k] = { p: A(P.array), i: Array.from(g.index.array) }; };
    for (const k of ['stom', 'colT', 'colA', 'colD', 'liver', 'gb', 'duod', 'lomen', 'spleen', 'panc', 'mcol', 'hdl', 'cov']) if (L.ORG[k] && L.ORG[k].mesh) add(k, L.ORG[k].mesh);
    L.scene.traverse((m) => { if (m.isMesh && ['teres', 'falci', 'ret'].includes(m.userData.key) && !o[m.userData.key]) add(m.userData.key, m); });
    const wt = []; for (let j = 0; j <= 80; j++) for (let i = 0; i <= 64; i++) wt.push(+L.wallTop(-16 + i * 0.5, -22 + j * 0.5).toFixed(3));
    const si = {}; for (const [n, q] of Object.entries({ p0: { pose: 0, om: 1 }, p1s: { pose: 1, om: 1, si: 1, sex: 'm' }, p2: { pose: 2, om: 1 }, p2s: { pose: 2, om: 1, si: 1 }, p3: { pose: 3, om: 1 }, p3s: { pose: 3, om: 1, si: 1, sex: 'm' }, ap: { ap: 1 } })) { L.applyState(q); L.snapAbd(); const P = L.SI.mesh.geometry.attributes.position; si[n] = A(P.array); if (n === 'p0') si.i = Array.from(L.SI.mesh.geometry.index.array); }
    L.applyState({ pose: 0 }); L.snapAbd(); return { o, hang: A(OM.hang), d: A(OM.d), cur: A(OM.mesh.geometry.attributes.position.array), idx: Array.from(OM.mesh.geometry.index.array), wt, si, ports: L.PORTS.map((q) => q.p.toArray()) }; });
  require('fs').writeFileSync(__dirname + '/../om/dump.json', JSON.stringify(r)); log('臓器', Object.keys(r.o).join(' '), '大網', r.hang.length / 3); };
