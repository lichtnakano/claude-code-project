/* ================= S状結腸と、その間膜（作図） =================
   Z-Anatomy の「S状結腸」は実際には直腸で、骨盤縁から先の S状結腸はデータにない。左結腸の断端（左腸骨窩）から第3仙椎の前（直腸の始まり）まで、
   半月ひだ・結腸ひも・腹膜垂（脂肪垂）のある管と、逆V字に付着する間膜を作る。形は2つ：0 ふだん（骨盤へ落ちる） 1 骨盤を見るとき（左・頭側へよける） */
const SIG = { e: 0, a: 0, to: 0, dirty: true, L: null };
{
  // 中心線：sigpath.py で、曲がりの半径が管の半径を下回らないように求めた（m0・f0 ふだん、m1 よけた形）
  const PT = {
    m0: [[9.3, 1.5, 5.9], [9.22, 1.98, 6.84], [9, 2.79, 7.49], [8.81, 3.65, 8.09], [8.71, 4.2, 8.99], [8.34, 4.39, 9.96], [7.76, 4.51, 10.84], [6.98, 4.7, 11.55], [6.09, 4.9, 12.09], [5.16, 4.92, 12.61], [4.25, 4.68, 13.12], [3.38, 4.2, 13.48], [2.55, 3.55, 13.63], [1.72, 2.88, 13.69], [0.84, 2.27, 13.71], [-0.08, 1.77, 13.56], [-0.98, 1.45, 13.09], [-1.61, 1.29, 12.26], [-1.66, 1.17, 11.22], [-1.11, 1.04, 10.34], [-0.16, 0.81, 9.94], [0.78, 0.36, 10.05], [1.36, -0.35, 10.56], [1.57, -1.13, 11.26], [1.47, -1.86, 12.02], [1.04, -2.51, 12.75], [0.45, -3.2, 13.3]],
    f0: [[9.3, 1.5, 5.9], [9.08, 1.93, 6.9], [8.53, 2.62, 7.59], [8.08, 3.51, 8.09], [7.93, 4.36, 8.79], [7.65, 4.89, 9.73], [7, 5.18, 10.58], [6.03, 5.22, 11.13], [4.96, 5.01, 11.37], [3.94, 4.54, 11.34], [2.99, 3.95, 11.36], [2.06, 3.39, 11.66], [1.11, 2.94, 12.06], [0.04, 2.68, 12.21], [-1.01, 2.69, 11.84], [-1.75, 2.76, 11.02], [-1.88, 2.68, 9.93], [-1.39, 2.43, 8.97], [-0.44, 2.08, 8.53], [0.59, 1.7, 8.7], [1.31, 1.3, 9.43], [1.53, 0.9, 10.45], [1.32, 0.41, 11.43], [0.77, -0.29, 12.09], [0.25, -1.2, 12.47], [0.14, -2.27, 12.78], [0.45, -3.2, 13.3]],
    m1: [[9.3, 1.5, 5.9], [9.21, 1.88, 6.74], [8.93, 2.53, 7.35], [8.56, 3.33, 7.66], [8.18, 4.17, 7.55], [7.87, 4.82, 6.98], [7.59, 5.08, 6.14], [7.08, 5.01, 5.36], [6.32, 4.8, 4.88], [5.46, 4.46, 4.83], [4.73, 4.04, 5.22], [4.34, 3.6, 5.94], [4.29, 3.28, 6.81], [4.37, 3.21, 7.74], [4.4, 3.36, 8.66], [4.23, 3.49, 9.57], [3.82, 3.4, 10.4], [3.34, 3.01, 11.09], [3.01, 2.24, 11.49], [2.88, 1.33, 11.6], [2.8, 0.39, 11.58], [2.64, -0.53, 11.57], [2.41, -1.42, 11.73], [2.14, -2.23, 12.12], [1.79, -2.92, 12.64], [1.31, -3.5, 13.2], [0.7, -4, 13.7]] };
  PT.f1 = PT.m1;
  const NU = 132, NV = 26, TAU = Math.PI * 2, G = V3(0, -0.92, -0.38).normalize();
  let sd = 7; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const rad = (u) => 1.3 + 0.5 * (1 - sm(0.0, 0.16, u)) - 0.2 * sm(0.3, 0.58, u) * sm(1.0, 0.93, u) + 0.06 * Math.sin(u * 21) + 0.04 * Math.sin(u * 47);
  const TA = [0.35, 0.35 + TAU / 3, 0.35 + 2 * TAU / 3];                       // 3本の結腸ひも（φ=0 が間膜の反対側）
  // 腹膜垂：自由ひもの両わきに2列。脂肪小葉の集まった葉状の房（tools/pelapp.py のひな形6種）を、大きさと向きを変えて並べる
  const TP = [0, 1, 2, 3, 4, 5].map((k) => { const d = D['epi' + k], q = b64(d.e, Int16Array), n = b64(d.n, Int8Array), c = b64(d.c, Uint8Array), ao = b64(d.ao, Uint8Array); return { p: Float32Array.from(q, (v) => v / 1000), n: Float32Array.from(n, (v) => v / 127), c, ao, i: b64(d.j, Uint16Array), N: ao.length }; });
  const AP_ = []; let nF = 0; for (let i = 0; i < 25; i++) { const u0 = 0.05 + 0.85 * (i + 0.7 * rnd()) / 25, side = i % 2 ? 1 : -1, ph0 = 0.6 + 0.8 * rnd(), m = 1 + Math.floor(rnd() * 2.8), r0 = [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5];      // 1〜3枚ずつ、根もとを寄せて束にする
    for (let q = 0; q < m; q++) { const u = u0 + 0.012 * (q - (m - 1) / 2) + 0.004 * (rnd() - 0.5), t = TP[Math.floor(rnd() * 6) % 6]; AP_.push({ u, t, o: nF, ph: side * (ph0 + 0.22 * (rnd() - 0.5)) + 0.1, k: (0.62 + 0.42 * rnd()) * (1 - 0.35 * sm(0.78, 0.92, u)), s: rnd() < 0.5 ? -1 : 1, r: r0.map((v, c) => 0.75 * v + 0.5 * (rnd() - 0.5) + (c === 2 ? 0.5 * (q - (m - 1) / 2) : 0)), c: rnd() }); nF += t.N; } }
  const nT = (NU + 1) * NV, NW = 13, nM = (NU + 1) * (NW + 1);
  const mk = (n, idx, mat, ud) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * n), 3)); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.userData = ud; m.frustumCulled = false; organs.add(m); pickables.push(m); return m; };
  const iT = [], iF = [], iM = [];
  for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = i * NV + j, b = i * NV + (j + 1) % NV; iT.push(a, b, a + NV, b, b + NV, a + NV); }
  for (const a of AP_) for (let j = 0; j < a.t.i.length; j += 3) iF.push(a.o + a.t.i[j], a.o + a.t.i[j + (a.s > 0 ? 1 : 2)], a.o + a.t.i[j + (a.s > 0 ? 2 : 1)]);
  for (let i = 0; i < NU; i++) for (let j = 0; j < NW; j++) { const a = i * (NW + 1) + j, b = a + 1, c = a + NW + 1; iM.push(a, b, c, b, c + 1, c); }
  SIG.mesh = mk(nT, iT, tissue(0xffffff, 5, { vessel: 0.45 }), { key: 'sig', ja: 'S状結腸', en: 'Sigmoid colon', under: (h) => { const u = Math.floor(h.face.a / NV) / NU; return u > 0.9 ? { ja: '直腸S状部', en: 'Rectosigmoid junction' } : null; } });
  SIG.fat = mk(nF, iF, tissue(0xffffff, 2, { vessel: 0.25, bump: 0.75, cc: 1 }), { key: 'epi', ja: '腹膜垂（S状結腸の脂肪垂）', en: 'Epiploic (omental) appendices' });
  { const K = SIG.fat.geometry.attributes.color.array, c = new THREE.Color(); for (const a of AP_) for (let i = 0; i < a.t.N; i++) { const e = 3 * (a.o + i), q = Math.pow(a.t.ao[i] / 255, 1.25) * (0.93 + 0.14 * a.c); c.setRGB(a.t.c[3 * i] / 255, a.t.c[3 * i + 1] / 255, a.t.c[3 * i + 2] / 255, THREE.SRGBColorSpace); K[e] = c.r * q; K[e + 1] = c.g * q; K[e + 2] = c.b * q; } }
  SIG.meso = mk(nM, iM, tissue(0xffffff, 2, { vessel: 0.35, bump: 0.7, side: THREE.DoubleSide }), { key: 'msig', ja: 'S状結腸間膜', en: 'Sigmoid mesocolon' });
  const rs = (pts) => { const c = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), false, 'centripetal'), a = c.getSpacedPoints(NU); return a; };
  const PA = {}; for (const k of ['m0', 'f0', 'm1']) PA[k] = rs(PT[k]); PA.f1 = PA.m1;
  const cB = new THREE.Color(0xc18a7e), cT = new THREE.Color(0xe6cab4), cM = new THREE.Color(0xdca458), cR = new THREE.Color(0xdda283), cc = new THREE.Color();
  // 間膜の根部：左の総腸骨動脈の分かれ目を頂点とする逆V字
  const RT = (() => { const c = new THREE.CatmullRomCurve3([[8.4, 0, 7.6], [7.0, 0, 7.3], [5.4, 0, 6.7], [4.0, 0, 6.1], [3.0, 0, 5.8], [2.3, 0, 6.6], [1.7, 0, 8.0], [1.2, 0, 9.4], [0.8, 0, 10.8], [0.55, 0, 12.2]].map((p) => V3(...p))); return c.getSpacedPoints(NU); })();
  const C = [], T = [], N = [], B = [], KV = [], KL = [], ph0 = Math.PI, p = V3(), q = V3(), d = V3(), w = V3(), sv = V3();
  SIG.build = () => {
    const s = PEL.sex, e = SIG.e, A0 = PA[s + 0], A1 = PA[s + 1];
    for (let i = 0; i <= NU; i++) { const c = C[i] || (C[i] = V3()); c.lerpVectors(A0[i], A1[i], e); c.y += 1.1 * Math.sin(Math.PI * e) * sm(0.05, 0.3, i / NU) * sm(0.95, 0.7, i / NU); }
    for (let i = 0; i <= NU; i++) { const u = i / NU, fl = RET.y(C[i].x, C[i].z) + rad(u) * 0.86, w2 = sm(0.93, 0.8, u) * sm(0.0, 0.12, u); if (C[i].y < fl) C[i].y += (fl - C[i].y) * w2; }
    for (let k = 0; k < 6; k++) for (let i = 1; i < NU; i++) { C[i].y = 0.25 * C[i - 1].y + 0.5 * C[i].y + 0.25 * C[i + 1].y; C[i].x = 0.25 * C[i - 1].x + 0.5 * C[i].x + 0.25 * C[i + 1].x; C[i].z = 0.25 * C[i - 1].z + 0.5 * C[i].z + 0.25 * C[i + 1].z; }
    // 枠：N は間膜（根部）と反対の向き
    for (let i = 0; i <= NU; i++) { (T[i] || (T[i] = V3())).subVectors(C[Math.min(NU, i + 1)], C[Math.max(0, i - 1)]).normalize(); q.copy(RT[i]); q.y = RET.y(q.x, q.z); d.subVectors(C[i], q); d.addScaledVector(T[i], -d.dot(T[i])); if (d.lengthSq() < 0.05) d.copy(i ? N[i - 1] : V3(0, 1, 0)); (N[i] || (N[i] = V3())).copy(d.normalize()); }
    for (let k = 0; k < 14; k++) for (let i = 1; i < NU; i++) { d.copy(N[i - 1]).add(N[i]).add(N[i]).add(N[i + 1]); d.addScaledVector(T[i], -d.dot(T[i])).normalize(); N[i].copy(d); }
    for (let i = 0; i <= NU; i++) (B[i] || (B[i] = V3())).crossVectors(T[i], N[i]);
    for (let i = 0; i <= NU; i++) { const a = Math.max(0, i - 2), b = Math.min(NU, i + 2); (KV[i] || (KV[i] = V3())).subVectors(T[b], T[a]).divideScalar(Math.max(1e-3, C[a].distanceTo(C[b]))); if (i) (KL[i - 1] || (KL[i - 1] = V3())).subVectors(T[i], T[i - 1]).divideScalar(Math.max(1e-3, C[i].distanceTo(C[i - 1]))); }      // 曲がり（中心へ向く）。KL は隣どうしの輪だけで求めた値
    { const P = SIG.mesh.geometry.attributes.position.array, K = SIG.mesh.geometry.attributes.color.array; let len = 0;
      for (let i = 0; i <= NU; i++) { const u = i / NU, r = rad(u); if (i) len += C[i].distanceTo(C[i - 1]);
        for (let j = 0; j < NV; j++) { const ph = (j / NV) * TAU; let tw = 0, bk = 9; for (const a of TA) { let x = Math.abs(((ph - a + 3 * Math.PI) % TAU) - Math.PI); bk = Math.min(bk, x); } tw = Math.exp(-(bk * bk) / 0.03);
          const row = Math.floor(((ph - TA[0] + TAU) % TAU) / (TAU / 3)), hs = ((u * 11.5 + row * 0.37 + 0.09 * Math.sin(u * 40 + row)) % 1 + 1) % 1, sl = Math.exp(-(Math.min(hs, 1 - hs) ** 2) / 0.011) * sm(0.12, 0.5, bk), bg = sm(0.0, 0.75, bk) * sm(0.0, 0.08, u);
          let R = r * (0.86 + 0.2 * bg - 0.2 * sl * bg); const k = 3 * (i * NV + j), cs = Math.cos(ph), sn = Math.sin(ph); w.copy(N[i]).multiplyScalar(cs).addScaledVector(B[i], sn); { const cv = Math.max(w.dot(KV[i]), w.dot(KV[Math.max(0, i - 1)]), w.dot(KV[Math.min(NU, i + 1)]), i ? w.dot(KL[i - 1]) : 0, i < NU ? w.dot(KL[i]) : 0); if (cv > 0.3) R = Math.min(R, 0.84 / cv); }      // 曲がりの内側で、隣の輪と交差させない
          P[k] = C[i].x + w.x * R; P[k + 1] = C[i].y + w.y * R; P[k + 2] = C[i].z + w.z * R;
          const sh = (0.62 + 0.38 * clamp(w.y * 0.6 + 0.6, 0, 1)) * (1 - 0.42 * sl); cc.copy(cB).lerp(cT, 0.9 * tw); K[k] = cc.r * sh; K[k + 1] = cc.g * sh; K[k + 2] = cc.b * sh; } } }
    { const P = SIG.fat.geometry.attributes.position.array, M = SIG.fat.geometry.attributes.normal.array, a1 = V3(), a2 = V3(), a3 = V3();
      for (const a of AP_) { const fi = a.u * NU, i = Math.floor(fi), f = fi - i, r = rad(a.u) * 0.97; p.lerpVectors(C[i], C[i + 1], f); w.copy(N[i]).multiplyScalar(Math.cos(a.ph)).addScaledVector(B[i], Math.sin(a.ph)); p.addScaledVector(w, r);
        a1.copy(w).multiplyScalar(0.55).addScaledVector(G, 0.7).add(d.set(...a.r).multiplyScalar(0.8)); { const dn = a1.dot(w); if (dn < 0.2) a1.addScaledVector(w, 0.2 - dn); } a1.normalize(); a2.crossVectors(a1, w); if (a2.lengthSq() < 0.02) a2.copy(T[i]); a2.normalize().multiplyScalar(a.s); a3.crossVectors(a1, a2).multiplyScalar(a.s);
        const t = a.t, k = a.k; let e = 3 * a.o; for (let j = 0; j < 3 * t.N; j += 3, e += 3) { const x = t.p[j] * k, y = t.p[j + 1] * k, z = t.p[j + 2] * k, bd = 0.07 * x * x - 0.1 * k; P[e] = p.x + a1.x * x + a2.x * y + a3.x * z + G.x * bd; P[e + 1] = p.y + a1.y * x + a2.y * y + a3.y * z + G.y * bd; P[e + 2] = p.z + a1.z * x + a2.z * y + a3.z * z + G.z * bd;
          const nx = t.n[j], ny = t.n[j + 1], nz = t.n[j + 2]; M[e] = a1.x * nx + a2.x * ny + a3.x * nz; M[e + 1] = a1.y * nx + a2.y * ny + a3.y * nz; M[e + 2] = a1.z * nx + a2.z * ny + a3.z * nz; } } }
    { const P = SIG.meso.geometry.attributes.position.array, K = SIG.meso.geometry.attributes.color.array, q2 = V3(), md = V3(); let k = 0;
      for (let i = 0; i <= NU; i++) { const u = i / NU, r = rad(u) * 0.86; p.copy(C[i]).addScaledVector(N[i], -r); q.copy(RT[i]); q.y = RET.y(q.x, q.z) + 0.1; const L = p.distanceTo(q);
        md.subVectors(RT[Math.min(NU, i + 1)], RT[Math.max(0, i - 1)]).setY(0).normalize(); d.set(p.x - q.x, 0, p.z - q.z); d.addScaledVector(md, -d.dot(md)); if (d.lengthSq() < 0.01) d.set(1, 0, 0); d.normalize(); q2.copy(q).addScaledVector(d, -(0.5 + 0.22 * Math.sin(u * 37) + 0.12 * Math.sin(u * 83)));     // 根部は、腸と反対の側へ裾を引いて後腹膜に移る
        for (let j = 0; j <= NW; j++) { const v = j / NW, sg = Math.sin(Math.PI * v), wv = 0.2 * sg * Math.sin(u * 60 + 3 * v) + 0.12 * sg * Math.sin(u * 23), A = (1 - v) * (1 - v), Bq = 2 * v * (1 - v), Cq = v * v; sv.set(p.x * A + q.x * Bq + q2.x * Cq, p.y * A + q.y * Bq + (RET.y(q2.x, q2.z) - 0.15) * Cq, p.z * A + q.z * Bq + q2.z * Cq).addScaledVector(B[i], wv); sv.y -= 0.05 * L * sg; { const fl = RET.y(sv.x, sv.z) + 0.05 * (1 - v) - 0.15 * sm(0.8, 1, v); if (sv.y < fl) sv.y = fl; }          // 裾の端は腹膜の下へ入れる（縁が浮いてすき間が見えるのを防ぐ）
          if (u > 0.88) sv.lerp(p, sm(0.88, 0.95, u));          // 直腸に移る所では間膜がなくなり、後腹膜に固定される
         
          P[k] = sv.x; P[k + 1] = sv.y; P[k + 2] = sv.z; const sh = 0.72 + 0.28 * sm(0, 0.35, v), f = sm(0.5, 0.97, v); cc.copy(cM).lerp(cR, f); K[k] = cc.r * sh; K[k + 1] = cc.g * sh; K[k + 2] = cc.b * sh; k += 3; } } }
    for (const m of [SIG.mesh, SIG.fat, SIG.meso]) { const g = m.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; if (m === SIG.fat) g.attributes.normal.needsUpdate = true; else g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); }
    SIG.C = C;
  };
  SIG.bvh = () => { for (const m of [SIG.mesh, SIG.fat, SIG.meso]) { if (m.geometry.boundsTree) m.geometry.disposeBoundsTree(); m.geometry.computeBoundsTree(); } };
  for (const k of ['colS', 'colS2']) { const m = ORG[k].mesh, i = pickables.indexOf(m); if (i >= 0) pickables.splice(i, 1); const j = solids.indexOf(m); if (j >= 0) solids.splice(j, 1); m.visible = false; m.userData.gone = true; m.parent.remove(m); }   // 直腸は骨盤の面に、S状結腸は上の形に替えた
  solids.push(SIG.mesh);
}
function updateSig(dt) {                                   // 小腸をよける操作と一緒に動く
  const to = SI.retract || AP.on ? 1 : 0; if (SIG.sex !== PEL.sex) { SIG.sex = PEL.sex; SIG.dirty = true; }
  if (SIG.a !== to) { SIG.a = dt ? clamp(SIG.a + Math.sign(to - SIG.a) * dt / 1.6, 0, 1) : to; SIG.dirty = true; }
  if (!SIG.dirty) return; const mv = SIG.a !== to; SIG.e = sm(0, 1, SIG.a); SIG.build(); if (!mv) { SIG.bvh(); SIG.dirty = false; }
}
