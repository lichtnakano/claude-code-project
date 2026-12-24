// 結腸ひもの縁の黒い線：画素を読み、暗い画素にある面を調べる
if (window.__tx.A) document.getElementById('tbLap').click(); L.start(); await raf(); L.applyState({ pose: 2, om: 1 }); L.snapAbd(); const S = L.S; if (S.port !== 0) L.setPort(0, true);
const V = { yaw: -1.773, pitch: 0.618, depth: 6 }; Object.assign(S, { ...V, ty: V.yaw, tp: V.pitch, td: V.depth, phi: 0, tphi: 0 });
for (let i = 0; i < 3; i++) { L.AGC.mt = 0; await raf(); }
L.scene.updateMatrixWorld(true);
const cv = L.renderer.domElement, W = cv.width, H = cv.height, c2 = document.createElement('canvas'); c2.width = W; c2.height = H; const g = c2.getContext('2d', { willReadFrequently: true });
await raf(); L.composer.render(); g.drawImage(cv, 0, 0); const D = g.getImageData(0, 0, W, H).data, lum = (x, y) => { const i = 4 * (y * W + x); return 0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2]; };
const r = new T.Raycaster(), hits = {}, ex = [], TA = ['tFree', 'tMeso', 'tOm'];
const ms = L.pickables.filter((m) => !m.userData.off && m.geometry.boundsTree), ta = ms.filter((m) => TA.includes(m.userData.key));
let dark = 0;
for (let y = 6; y < H - 6; y += 1) for (let x = 6; x < W - 6; x += 1) {
  const v = lum(x, y); if (v > 38) continue; const a = Math.max(lum(x, y - 4), lum(x, y + 4)), b = Math.min(lum(x, y - 4), lum(x, y + 4)); if (b < 70) continue; dark++; if (dark % 7) continue;
  r.firstHitOnly = false; r.setFromCamera(new T.Vector2((x + 0.5) / W * 2 - 1, 1 - (y + 0.5) / H * 2), L.camera); const hs = r.intersectObjects(ms, false); if (!hs.length) { hits['なし'] = (hits['なし'] || 0) + 1; continue; }
  const h = hs[0], bf = h.face.normal.dot(r.ray.direction) > 0 ? '裏' : '表', k = h.object.userData.key + bf; hits[k] = (hits[k] || 0) + 1;
  if (ex.length < 8) ex.push(`(${x},${y}) 明るさ${v.toFixed(0)} ` + hs.slice(0, 3).map((q) => q.object.userData.key + (q.face.normal.dot(r.ray.direction) > 0 ? '裏' : '表') + q.distance.toFixed(2)).join(' → '));
}
const m = ta[0].material; return { 大きさ: [W, H], 細い暗線の画素: dark, 面: hits, 例: ex, 材質: { side: m.side, polygonOffset: m.polygonOffset, transparent: m.transparent }, 結腸の材質: L.pickables.find((q) => q.userData.key === 'colA').material.side };
