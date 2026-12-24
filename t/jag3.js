L.lookCancel(); L.applyState(L.VIEWS[16].st || {}); L.snapAbd(); for (let i = 0; i < 6; i++) await raf();
const P = L.PEL, all = []; L.scene.traverse((o) => { if (o.isMesh) { let q = o, vis = true; while (q) { if (!q.visible) vis = false; q = q.parent; } if (vis) all.push((o.name || o.userData.key || o.userData.ja || '?') + ':' + (o.geometry.attributes.position?.count) + (o.geometry.boundsTree ? 'b' : '')); } });
return JSON.stringify({ st: L.VIEWS[16].st, keys: Object.keys(P).join(','), cur: P.cur, S: [L.S.sex, L.S.win], all: all.join(' ') });
