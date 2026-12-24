const SPEC={st:{gb:1},v:{port:0,yaw:-0.2,pitch:0.75,depth:3,phi:0},W:700,H:440,pts:[[450,325],[448,340],[446,355],[443,372],[440,390],[437,405],[433,425],[430,350],[460,350],[212,405],[155,355]]};
// 画面の点にある面を調べる：SPEC = { st, v:{port,yaw,pitch,depth,phi}, W, H, pts:[[x,y],...] }（座標は撮影画像の画素）
if (window.__tx.A) { document.getElementById('tbLap').click(); L.start(); await raf(); }
L.applyState(SPEC.st); L.snapAbd(); const S = L.S, v = SPEC.v; if (S.port !== v.port) L.setPort(v.port, true);
Object.assign(S, { yaw: v.yaw, pitch: v.pitch, depth: v.depth, ty: v.yaw, tp: v.pitch, td: v.depth, phi: v.phi || 0, tphi: v.phi || 0 });
for (let i = 0; i < 3; i++) { L.AGC.mt = 0; await raf(); } L.scene.updateMatrixWorld(true);
const r = new T.Raycaster(), all = []; L.scene.traverseVisible((o) => { if (o.isMesh && o.geometry.attributes.position) all.push(o); });
const cam = L.camera.clone(); cam.aspect = SPEC.W / SPEC.H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
return SPEC.pts.map(([x, y]) => { r.setFromCamera(new T.Vector2(x / SPEC.W * 2 - 1, 1 - y / SPEC.H * 2), cam); const hs = r.intersectObjects(all, false).slice(0, 4);
  return `(${x},${y}) ` + hs.map((h) => `${h.object.userData.key || h.object.name || h.object.type}${h.object.material.transparent ? '(透)' : ''}#${h.faceIndex} d${h.distance.toFixed(2)} [${h.point.toArray().map((q) => q.toFixed(1))}]`).join(' → '); });
