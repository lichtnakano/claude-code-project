L.lookCancel(); L.applyState(L.VIEWS[16].st || {}); L.snapAbd(); const v = L.VIEWS[16].v, S = L.S; S.yaw = S.ty = v.yaw; S.pitch = S.tp = v.pitch; S.depth = S.td = v.depth; S.phi = S.tphi = 0; for (let i = 0; i < 4; i++) await raf();
const rc = new T.Raycaster(), W0 = 1300, H0 = 860, cam = L.camera, k = Math.tan(cam.fov / 2 * Math.PI / 180), out = [], all = []; L.scene.traverse((o) => { if (o.isMesh && o.visible) { let q = o, vis = true; while (q) { if (!q.visible) vis = false; q = q.parent; } if (vis) all.push(o); } });
rc.firstHitOnly = false;
for (const [x, y] of [[839, 477], [829, 470], [834, 474], [845, 474], [850, 480], [858, 478], [820, 470]]) {
  const d = new T.Vector3((x - W0 / 2) / (H0 / 2) * k, -(y - H0 / 2) / (H0 / 2) * k, -1).transformDirection(cam.matrixWorld), o = cam.getWorldPosition(new T.Vector3()); rc.set(o, d); rc.far = 9; const h = rc.intersectObjects(all, false).slice(0, 7);
  out.push(x + ',' + y + ' ' + h.map((q) => `${q.distance.toFixed(2)} ${q.object.name || q.object.userData.key || q.object.userData.ja || q.object.type}${q.face ? (q.face.normal.clone().transformDirection(q.object.matrixWorld).dot(d) < 0 ? '表' : '裏') : ''}`).join(' | ')); }
return out.join('\n');
