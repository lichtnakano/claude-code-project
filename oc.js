/* 大網のかぶさり：体位・胆嚢の挙上・小腸の動きで、下の臓器（胃・横行結腸・結腸間膜・小腸）が大網を突き抜けないように、
   臓器の上面の高さを格子にとり、足りない所だけ大網を持ち上げる。前後の2葉には同じ場所で同じ量を足す（別々に動かすと2葉が入れ替わり、黒い斑に見えた） */
const OC = { x0: -16, z0: -15, d: 0.5, nx: 65, nz: 78, H: null };
function ocBuild() {
  const { x0, z0, d, nx, nz } = OC, N = nx * nz, H = [new Float32Array(N).fill(-99), new Float32Array(N).fill(-99)];
  OC.T = new Float32Array(N); OC.U = new Float32Array(N); OC.L = new Float32Array(N); OC.H = H;
  { // 結腸間膜とその中の血管は、大網の付着部の後ろに収まるように少し沈める（縁が大網の表面に黒い線となって出ていた）
    const M = ['mcol', 'mca', 'mcv', 'marg'].map((k) => GB.by[k]).filter(Boolean), lo = new Float32Array(N), L = OC.L, cells = (x, z) => { const g = clamp(Math.floor((z - z0) / d), 0, nz - 2) * nx + clamp(Math.floor((x - x0) / d), 0, nx - 2); return [g, g + 1, g + nx, g + nx + 1]; };
    for (const [pk, nk, e] of [['p0', 'n0', 0], ['p1', 'n1', 1]]) {
      lo.fill(99); for (let i = 0; i < OM.hang.length; i += 3) for (const g of cells(OM.hang[i] + GB.om[i] * e, OM.hang[i + 2] + GB.om[i + 2] * e)) lo[g] = Math.min(lo[g], OM.hang[i + 1] + GB.om[i + 1] * e);
      L.fill(0); for (const r of M) { const P = r[pk]; for (let i = 0; i < P.length; i += 3) { const c = cells(P[i], P[i + 2]), q = P[i + 1] + 0.15 - Math.min(...c.map((g) => lo[g])); if (q > 0 && q < 3) for (const g of c) L[g] = Math.max(L[g], q); } }
      ocTent(L); for (const r of M) { const P = r[pk]; for (let i = 0; i < P.length; i += 3) P[i + 1] -= Math.max(0, ocAt(L, P[i], P[i + 2]));
        const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.BufferAttribute(P, 3)); t.setIndex(r.m.geometry.index); t.computeVertexNormals(); r[nk] = t.attributes.normal.array; } }
    for (const r of M) { gbPut(r); if (r.m.geometry.boundsTree) r.m.geometry.boundsTree.refit(); }
  }
  const tri = (h, P, I) => {                               // 三角形の上面の高さを格子に書く
    const put = (i, j, y) => { if (i >= 0 && j >= 0 && i < nx && j < nz && y > h[j * nx + i]) h[j * nx + i] = y; };
    for (let t = 0; t < I.length; t += 3) {
      const [a, b, c] = [3 * I[t], 3 * I[t + 1], 3 * I[t + 2]], ax = (P[a] - x0) / d, az = (P[a + 2] - z0) / d, bx = (P[b] - x0) / d, bz = (P[b + 2] - z0) / d, cx = (P[c] - x0) / d, cz = (P[c + 2] - z0) / d;
      put(Math.round(ax), Math.round(az), P[a + 1]); put(Math.round(bx), Math.round(bz), P[b + 1]); put(Math.round(cx), Math.round(cz), P[c + 1]);
      const q = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(q) < 1e-9) continue;
      for (let i = Math.ceil(Math.min(ax, bx, cx)); i <= Math.max(ax, bx, cx); i++) for (let j = Math.ceil(Math.min(az, bz, cz)); j <= Math.max(az, bz, cz); j++) {
        const u = ((bz - cz) * (i - cx) + (cx - bx) * (j - cz)) / q, v = ((cz - az) * (i - cx) + (ax - cx) * (j - cz)) / q; if (u >= 0 && v >= 0 && u + v <= 1) put(i, j, u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1]); } } };
  for (const k of ['stom', 'duod', 'colT', 'colA', 'mcol', 'tFree', 'tMeso', 'tOm']) { const r = GB.by[k]; if (r) { tri(H[0], r.p0, r.m.geometry.index.array); tri(H[1], r.p1, r.m.geometry.index.array); } }
  if (ORG.colD && ORG.colD.mesh) for (const h of H) tri(h, ORG.colD.mesh.geometry.attributes.position.array, ORG.colD.mesh.geometry.index.array);
}
/* 大網の2葉：後葉の各点を、向かい合う前葉の三角形に結びつけ、元の厚みのまま一緒に動かす（別々に動かすと、体位や挙上で2葉が交わって黒い斑が出た） */
function leafBuild() {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(OM.hang.slice(), 3)); g.setIndex(OM.mesh.geometry.index.clone()); g.computeVertexNormals(); g.computeBoundsTree();
  const P = g.attributes.position, N = g.attributes.normal, m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster(), n = V3(), o = V3(), q = V3(), T = new THREE.Triangle(), id = [], wt = []; rc.firstHitOnly = true; rc.far = 0.8;
  for (let i = 0; i < P.count; i++) { n.fromBufferAttribute(N, i); if (n.y > -0.05) continue; o.fromBufferAttribute(P, i); rc.set(q.copy(o).addScaledVector(n, -0.004), n.clone().negate()); const h = rc.intersectObject(m, false)[0]; if (!h) continue;
    const { a, b, c } = h.face; if (Math.min(N.getY(a), N.getY(b), N.getY(c)) < 0) continue; T.a.fromBufferAttribute(P, a); T.b.fromBufferAttribute(P, b); T.c.fromBufferAttribute(P, c); T.getBarycoord(h.point, q); if (!Number.isFinite(q.x)) continue;
    id.push(i, a, b, c); wt.push(q.x, q.y, q.z, o.x - h.point.x, o.y - h.point.y, o.z - h.point.z); }
  g.disposeBoundsTree(); g.dispose(); OC.leaf = { id: Uint16Array.from(id), wt: Float32Array.from(wt) };
}
function leafPut(a, k) {                                   // k：効かせる割合（めくった状態では使わない）
  if (!OC.leaf) leafBuild(); const { id, wt } = OC.leaf;
  for (let j = 0, q = 0; j < id.length; j += 4, q += 6) { const i = 3 * id[j], A = 3 * id[j + 1], B = 3 * id[j + 2], C = 3 * id[j + 3]; for (let s = 0; s < 3; s++) a[i + s] += (wt[q] * a[A + s] + wt[q + 1] * a[B + s] + wt[q + 2] * a[C + s] + wt[q + 3 + s] - a[i + s]) * k; }
}
function foldFix(a) {                                       // 前葉の三角形が裏返ったり、線のようにつぶれたりした所だけ、まわりの点の平均へ寄せてほどく（黒い線に見えた）
  if (!OC.ff) { const I = OM.mesh.geometry.index.array, H = OM.hang, tri = [], r0 = [], nb = new Map();
    for (let t = 0; t < I.length; t += 3) { const A = 3 * I[t], B = 3 * I[t + 1], C = 3 * I[t + 2], q = (H[B + 2] - H[A + 2]) * (H[C] - H[A]) - (H[B] - H[A]) * (H[C + 2] - H[A + 2]); if (q < 0.003) continue; tri.push(A, B, C); r0.push(q * 0.15);
      for (const [u, v] of [[A, B], [B, C], [C, A]]) { if (!nb.has(u)) nb.set(u, new Set()); if (!nb.has(v)) nb.set(v, new Set()); nb.get(u).add(v); nb.get(v).add(u); } }
    OC.ff = { tri: Uint16Array.from(tri), r0: Float32Array.from(r0), nb: new Map([...nb].map(([k, v]) => [k, Uint16Array.from(v)])) }; }
  const { tri, r0, nb } = OC.ff, bad = new Set(), P = [];
  for (let it = 0; it < 6; it++) { bad.clear();
    for (let t = 0, f = 0; t < tri.length; t += 3, f++) { const A = tri[t], B = tri[t + 1], C = tri[t + 2]; if ((a[B + 2] - a[A + 2]) * (a[C] - a[A]) - (a[B] - a[A]) * (a[C + 2] - a[A + 2]) < r0[f]) { bad.add(A); bad.add(B); bad.add(C); } }
    if (!bad.size) break; P.length = 0;
    for (const k of bad) { if (OM.d[k / 3] < 0.15) continue; const N = nb.get(k), m = N.length; let x = 0, y = 0, z = 0; for (const j of N) { x += a[j]; y += a[j + 1]; z += a[j + 2]; } P.push(k, x / m, y / m, z / m); }
    for (let i = 0; i < P.length; i += 4) { const k = P[i]; for (let q = 0; q < 3; q++) a[k + q] += (P[i + 1 + q] - a[k + q]) * 0.7; } }
}
function ocTop() {                                         // いまの状態での、臓器の上面の高さ
  if (!OC.H) ocBuild();
  const { x0, z0, d, nx, nz, H, T, U } = OC, e = GB.e, h0 = H[0], h1 = H[1], N = T.length;
  for (let i = 0; i < N; i++) { const a = h0[i], b = h1[i]; T[i] = e <= 0 ? a : e >= 1 ? b : a > -90 ? (b > -90 ? a + (b - a) * e : a - 8 * e) : b > -90 ? b - 8 * (1 - e) : -99; }
  const P = SI.mesh.geometry.attributes.position.array;
  for (let i = 0; i < P.length; i += 3) { const gi = Math.round((P[i] - x0) / d), gj = Math.round((P[i + 2] - z0) / d); if (gi < 0 || gj < 0 || gi >= nx || gj >= nz) continue; const g = gj * nx + gi; if (P[i + 1] > T[g]) T[g] = P[i + 1]; }
  ocTent(T);
}
function ocTent(T) {                                       // 傾きの上限（約50°）：谷には落ち込まず、張り渡される。最後にならす
  const { nx, nz, U } = OC, s = 0.6, sd = 0.85;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const g = j * nx + i; let v = T[g]; if (i) v = Math.max(v, T[g - 1] - s); if (j) { v = Math.max(v, T[g - nx] - s); if (i) v = Math.max(v, T[g - nx - 1] - sd); if (i < nx - 1) v = Math.max(v, T[g - nx + 1] - sd); } T[g] = v; }
  for (let j = nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--) { const g = j * nx + i; let v = T[g]; if (i < nx - 1) v = Math.max(v, T[g + 1] - s); if (j < nz - 1) { v = Math.max(v, T[g + nx] - s); if (i < nx - 1) v = Math.max(v, T[g + nx + 1] - sd); if (i) v = Math.max(v, T[g + nx - 1] - sd); } T[g] = v; }
  for (let it = 0; it < 3; it++) { U.set(T); for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) { const g = j * nx + i, m = (U[g - 1] + U[g + 1] + U[g - nx] + U[g + nx] + U[g]) / 5; if (m > T[g]) T[g] = m; } }
}
function ocLift(a, n, w) {                                 // 大網の各点（座標 a）で足りない高さを格子に集め、なだらかにして足す
  ocTop(); const { x0, z0, d, nx, nz, T, L } = OC; L.fill(0);
  for (let i = 0; i < n; i++) { if (w[i] <= 0) continue; const k = 3 * i, q = (ocAt(T, a[k], a[k + 2]) + 0.14 - a[k + 1]) * w[i]; if (q <= 0) continue;
    const g = clamp(Math.floor((a[k + 2] - z0) / d), 0, nz - 2) * nx + clamp(Math.floor((a[k] - x0) / d), 0, nx - 2); for (const h of [g, g + 1, g + nx, g + nx + 1]) if (q > L[h]) L[h] = q; }
  ocTent(L); for (let i = 0; i < n; i++) if (w[i] > 0) { const k = 3 * i, q = Math.min(ocAt(L, a[k], a[k + 2]), ocAt(T, a[k], a[k + 2]) + 0.7 - a[k + 1]); if (q > 0) a[k + 1] += q * w[i]; }   // 臓器の上 0.7cm まで（足りている点まで同じだけ持ち上げると、傾いた所でテント状に尖った）
}
function ocAt(T, x, z) { const { x0, z0, d, nx, nz } = OC, fi = clamp((x - x0) / d, 0, nx - 1.001), fj = clamp((z - z0) / d, 0, nz - 1.001), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j, g = j * nx + i;
  return (T[g] * (1 - a) + T[g + 1] * a) * (1 - b) + (T[g + nx] * (1 - a) + T[g + nx + 1] * a) * b; }
