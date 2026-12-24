// 胆嚢の見え方：ポート・体位・大網ごとに、先端の位置を変えて、胆嚢の表面のうち見える割合と、遮っている物を数える
const { open } = require('./lib.cjs');
(async () => {
  const { b, p, errs, ms } = await open(); console.log('load', ms);
  await p.click('#goFree', { timeout: 240000 }); await p.waitForTimeout(1500);
  const r = await p.evaluate(async () => {
    const L = window.__lv, T = L.THREE, V = (x, y, z) => new T.Vector3(x, y, z), out = [];
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const g = L.ORG.gb.mesh.geometry, P = g.attributes.position, N = g.attributes.normal, idx = []; for (let i = 0; i < P.count; i += 12) idx.push(i);
    const rc = new T.Raycaster(); rc.firstHitOnly = true;
    for (const pose of [0, 4]) for (const om of [false, true]) {
      L.setPose(pose, true); L.setOmentum(om, true); await wait(9000);
      for (const port of [0, 1, 2]) for (const dep of [1, 4, 7, 10]) {
        const p0 = L.W.ports[port].p, c = V(-4.8, 5.8, -9.5), d = c.clone().sub(p0), dist = d.length(); if (dep > dist - 2) continue; const tip = p0.clone().addScaledVector(d.normalize(), dep);
        // 先端が物の中に入っていないか
        rc.set(p0.clone().addScaledVector(d, 0.3), d); rc.far = dep; const inn = rc.intersectObjects(L.pickables.filter((m) => m.userData.key !== 'wall'), false)[0];
        let vis = 0, fac = 0; const by = {};
        for (const i of idx) { const q = V(P.getX(i), P.getY(i), P.getZ(i)), n = V(N.getX(i), N.getY(i), N.getZ(i)), e = q.clone().sub(tip); if (n.dot(e) > 0) continue; fac++;
          const D = e.length(); rc.set(tip, e.normalize()); rc.far = D + 0.5; const h = rc.intersectObjects(L.pickables, false)[0];
          if (!h || h.object === L.ORG.gb.mesh) vis++; else { const k = h.object.userData.key; by[k] = (by[k] || 0) + 1; } }
        out.push({ pose, om, port, dep, dist: +dist.toFixed(1), hit: inn ? inn.object.userData.key + '@' + inn.distance.toFixed(1) : '-', vis: +(vis / Math.max(1, fac)).toFixed(2), by });
      } }
    return out;
  });
  for (const x of r) console.log(JSON.stringify(x));
  console.log('errs', errs.slice(0, 5)); await b.close();
})();
