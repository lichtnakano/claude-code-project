// 展開した視野ごとの面の抜け：腹腔・骨盤腔の中の点から骨盤の側（z>1）へ細かく光線を飛ばし、どの面にも当たらずに抜ける数を数える
const out = [], rc = new T.Raycaster(); rc.firstHitOnly = true; rc.far = 45; L.applyState({ pose: 0 }); await raf();
for (const [s, w, u] of [['m', '', 0], ['m', 't', 0], ['m', 'p', 0], ['m', 'i', 0], ['f', '', 0], ['f', '', 1], ['f', '', 2], ['f', 's', 0], ['f', 'p', 0]]) { L.setPelvis(s, w, u, true); await raf(); const ms = [L.W.wall, L.RET.mesh, ...L.PEL.vs[L.PEL.cur].surf.filter((m) => m.visible)]; for (const m of ms) if (!m.geometry.boundsTree) m.geometry.computeBoundsTree();
  const sd = ms.map((m) => m.material.side); ms.forEach((m) => { m.material.side = T.DoubleSide; }); let n = 0, miss = 0; const M = [];
  for (const o of [[0, 8, 6], [0, 6, 9], [-2, 6.5, 8], [3, 6, 9], [-3, 5, 11], [0, 4, 11]]) { const O = new T.Vector3(...o), N = 26000; for (let i = 0; i < N; i++) { const c = 1 - 2 * (i + .5) / N, r = Math.sqrt(1 - c * c), a = i * 2.399963, d = new T.Vector3(r * Math.cos(a), r * Math.sin(a), c); if (d.z < -.35) continue; rc.set(O, d); n++; if (!rc.intersectObjects(ms, false).length) { miss++; if (M.length < 5) M.push(o.join('/') + '→' + d.toArray().map((v) => v.toFixed(2)).join(',')); } } }
  ms.forEach((m, i) => { m.material.side = sd[i]; }); out.push(L.PEL.cur + ' レイ ' + n + ' 抜けた数 ' + miss + ' ' + M.join(' | ')); }
L.setPelvis('m', '', 0, true); return out.join('\n');
