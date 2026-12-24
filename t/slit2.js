// 大網の黒い裂け目：画面の点に当たる面を、表裏・三角形の番号・頂点の座標つきで並べる
if (window.__tx.A) document.getElementById('tbLap').click(); L.start(); const S = L.S; L.applyState(ST); L.snapAbd(); if (S.port !== VW[0]) L.setPort(VW[0], true); Object.assign(S, { yaw: VW[1], ty: VW[1], pitch: VW[2], tp: VW[2], depth: VW[3], td: VW[3], phi: VW[4], tphi: VW[4] }); await raf(); await raf(); L.scene.updateMatrixWorld(true);
const r = new T.Raycaster(); r.firstHitOnly = false; const ms = L.pickables.filter((m) => !m.userData.off && m.geometry.boundsTree), out = [];
for (const [x, y] of PX) { r.setFromCamera(new T.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), L.camera); const h = r.intersectObjects(ms, false).slice(0, 5);
  out.push(`(${x},${y}) ` + h.map((q) => { const n = q.face.normal.dot(r.ray.direction); return `${q.object.userData.key || q.object.userData.ja}${n < 0 ? '表' : '裏'}${q.distance.toFixed(2)}[${q.face.a},${q.face.b},${q.face.c}]`; }).join(' → ')); }
const P = L.OM.mesh.geometry.attributes.position; out.push('大網の頂点数 ' + P.count + ' side ' + L.OM.mesh.material.side + ' 小腸 side ' + L.SI.mesh.material.side); return out;
