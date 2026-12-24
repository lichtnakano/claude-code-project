{ /* ---- 結腸ひも ----
     元の形は厚みのある帯で、結腸から浮いてテープを貼ったように見え、側面が黒い筋になっていた。
     元データの走行（中心線 D[k].line）だけを使い、結腸の表面に沿う幅約1cmの帯を作り直す。
     縁は結腸と同じ色・同じ面の向きなので、継ぎ目が出ない */
  const cols = ['colA', 'colT', 'colD', 'colS', 'colS2'].map((k) => ORG[k] && ORG[k].mesh).filter(Boolean), tg = {}, tr = new THREE.Triangle(), bc = V3(), q = V3();
  for (const c of cols) if (!c.geometry.boundsTree) c.geometry.computeBoundsTree();
  const near = (p, far) => {                                 // 結腸の表面の最も近い点と、そこの法線・色
    let b = null, bd = far; for (const c of cols) { const r = c.geometry.boundsTree.closestPointToPoint(p, tg, 0, bd); if (r && r.distance < bd) { bd = r.distance; b = { p: r.point.clone(), f: r.faceIndex, g: c.geometry }; } }
    if (!b) return null; const { position: P, normal: N, color: C } = b.g.attributes, t = [0, 1, 2].map((s) => b.g.index.getX(3 * b.f + s));
    tr.a.fromBufferAttribute(P, t[0]); tr.b.fromBufferAttribute(P, t[1]); tr.c.fromBufferAttribute(P, t[2]); tr.getBarycoord(b.p, bc); const w = [bc.x, bc.y, bc.z];
    b.n = V3(); b.c = [0, 0, 0]; t.forEach((i, s) => { b.n.addScaledVector(q.fromBufferAttribute(N, i), w[s]); b.c[0] += C.getX(i) * w[s]; b.c[1] += C.getY(i) * w[s]; b.c[2] += C.getZ(i) * w[s]; }); b.n.normalize(); return b; };
  const a0 = new THREE.Color(0xcc9c92), a1 = new THREE.Color(0xe8c8b2), ratio = [a1.r / a0.r, a1.g / a0.g, a1.b / a0.b];
  const OF = [-0.62, -0.42, -0.21, 0, 0.21, 0.42, 0.62], WT = [0, 0.45, 0.95, 0.9, 0.95, 0.45, 0], LF = [0.004, 0.016, 0.03, 0.034, 0.03, 0.016, 0.004], M = OF.length, sm = THREE.MathUtils.smoothstep;
  for (const k of ['tFree', 'tMeso', 'tOm']) { const m = ORG[k] && ORG[k].mesh; if (!m || !D[k].line) continue;
    const L = b64(D[k].line, Int16Array), n = L.length / 3, S = [], pos = [], nor = [], col = [], idx = [], t = V3(), b = V3(), v = V3();
    for (let i = 0; i < n; i++) { const r = near(v.set(L[3 * i] / 100, L[3 * i + 1] / 100, L[3 * i + 2] / 100), 2); if (r) S.push(r); }
    for (let it = 0; it < 2; it++) for (let i = 1; i < S.length - 1; i++) { const r = near(v.copy(S[i - 1].p).add(S[i + 1].p).multiplyScalar(0.25).addScaledVector(S[i].p, 0.5), 2); if (r) S[i] = r; }   // 横揺れをならす
    S.forEach((s, i) => { t.copy(S[Math.min(S.length - 1, i + 2)].p).sub(S[Math.max(0, i - 2)].p); b.crossVectors(s.n, t).normalize();
      const u = i / (S.length - 1), wd = 0.62 + 0.38 * sm(1 - u, 0, 0.05) + 0.3 * (1 - sm(u, 0, 0.12)), fd = sm(u, 0, 0.05);           // 虫垂の根部へ向かって細くなり、直腸側では広がって消える
      for (let j = 0; j < M; j++) { const r = near(v.copy(s.p).addScaledVector(b, OF[j] * wd), 1.2) || s, w = WT[j] * fd * (0.9 + 0.1 * Math.sin(i * 0.23 + j * 2.1)); v.copy(r.p).addScaledVector(r.n, LF[j]);
        pos.push(v.x, v.y, v.z); nor.push(r.n.x, r.n.y, r.n.z); for (let c = 0; c < 3; c++) col.push(Math.min(1, r.c[c] * (1 + w * (ratio[c] - 1)))); }
      if (i) for (let j = 0; j < M - 1; j++) { const e = (i - 1) * M + j, f = i * M + j; idx.push(e, e + 1, f, e + 1, f + 1, f); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    { const A = V3(), B = V3(), C = V3(), N = V3(), q = V3(), I = g.index.array;                                                  // 面の表裏を、三角形ごとに法線へあわせる
      for (let i = 0; i < I.length; i += 3) { A.fromArray(pos, 3 * I[i]); B.fromArray(pos, 3 * I[i + 1]).sub(A); C.fromArray(pos, 3 * I[i + 2]).sub(A); N.set(0, 0, 0); for (let s = 0; s < 3; s++) N.add(q.fromArray(nor, 3 * I[i + s])); if (B.cross(C).dot(N) < 0) { const h = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = h; } } }
    g.userData.keepN = true; g.computeBoundingSphere(); const old = m.geometry; if (old.boundsTree) { old.disposeBoundsTree(); g.computeBoundsTree(); } m.geometry = g; old.dispose(); }
}
