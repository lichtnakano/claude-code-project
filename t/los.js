const o = {};
for (const vi of [12, 13, 15, 10, 17]) { const V = L.VIEWS[vi], v = V.v, S = L.S; L.applyState(V.st); L.snapAbd(); if (S.port !== v.port) L.setPort(v.port, true); S.yaw = S.ty = v.yaw; S.pitch = S.tp = v.pitch; S.depth = S.td = v.depth; S.phi = S.tphi = v.phi ?? 0; for (let i = 0; i < 4; i++) await raf(); L.scene.updateMatrixWorld(true);
  const P = L.PEL.vs[L.PEL.cur], lb = L.PEL.labels ? L.PEL.labels() : []; o[vi] = { ja: V.ja, cam: L.camera.position.toArray().map((q) => +q.toFixed(2)), labels: lb.filter((l) => /卵巣|卵管|仙骨|円索/.test(l.ja) && l.p).map((l) => l.ja + ' ' + l.p.toArray().map((q) => q.toFixed(1)).join(',')).join(' | ') }; }
return o;
