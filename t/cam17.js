L.lookCancel(); L.applyState(L.VIEWS[17].st || {}); L.snapAbd(); const v = L.VIEWS[17].v, S = L.S; S.yaw = S.ty = v.yaw; S.pitch = S.tp = v.pitch; S.depth = S.td = v.depth; S.phi = S.tphi = 0; for (let i = 0; i < 3; i++) await raf();
return JSON.stringify({ cam: L.camera.getWorldPosition(new T.Vector3()).toArray(), m: Array.from(L.camera.matrixWorld.elements), fov: L.camera.fov });
