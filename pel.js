/* ================= 骨盤腔（V17） =================
   前腹壁の下部・後腹膜の尾側・骨盤側壁・膀胱・直腸の表面・臍ひだ・尿管や血管の隆起を、ひと続きの腹膜の面として作り直した（tools/pel*.py）。
   位置は Z-Anatomy の骨盤骨・筋・血管・尿管・精管・膀胱から取り、ひだの高さ・膜の厚み・色は作図。男女で別の面をもち、性別の切替で入れ替える。
   視野の展開（r 子宮を後方へ、s 骨盤側壁、t 鼠径部、p 岬角）は、もとの面から変わる所の三角形を外し、切り出した面（pw_*）と、出てくる血管・神経の管を重ねる。 */
const PEL = { sex: 'm', win: '', ut: 0, lab: D.pel.lab, by: {}, vs: {}, cur: '', mesh: null, grp: new THREE.Group(), all: [], cut: 0 }; organs.add(PEL.grp);
const pvOf = (m) => { m.userData.off = !!(m.userData.io || m.userData.so); m.visible = !m.userData.off; };
{
  const ZC = 0.9, mat = tissue(0xffffff, 11, { vessel: 0.3, rough: 0.38, cc: 0.9, ccr: 0.12, scale: 1, bump: 0.9 });
  const cut = (m, z) => {                                                      // V16 の腹壁・後腹膜は、骨盤の面と重なる尾側を外す
    const g = m.geometry, P = g.attributes.position, I = g.index.array, k = []; for (let i = 0; i < I.length; i += 3) if (Math.min(P.getZ(I[i]), P.getZ(I[i + 1]), P.getZ(I[i + 2])) < z) k.push(I[i], I[i + 1], I[i + 2]); return k; };
  PEL.wallFull = wall.geometry.clone();
  for (const m of [wall, RET.mesh]) { const k = cut(m, ZC); m.geometry.setIndex(k); if (m.geometry.boundsTree) { m.geometry.disposeBoundsTree(); m.geometry.computeBoundsTree(); } }
  const reg = (m, pick, solid) => { PEL.grp.add(m); PEL.all.push(m); m.userData.so = true; pvOf(m); if (pick) pickables.push(m); if (solid) solids.push(m); return m; };
  const surf = (k, idx) => {                                                   // 埋め込んだ面。idx：使う三角形を絞るとき
    const g = geoOf(k, 0xffffff), L = b64(D[k].l, Uint8Array); { const q = b64(D[k].n, Int8Array), N = g.attributes.normal.array; for (let i = 0; i < q.length; i++) N[i] = q[i] / 127; } g.setAttribute('aK', new THREE.BufferAttribute(b64(D[k].k, Uint8Array), 3, true));
    { const c = g.attributes.color.array, K = g.attributes.aK.array, P = g.attributes.position.array; for (let i = 0; i < c.length; i += 3) { const f = (1 - 0.7 * K[i] / 255) * sm(0.9, 3.6, P[i + 2]); c[i + 1] *= 1 - 0.13 * f; c[i + 2] *= 1 + 0.13 * f; } }      // 腹膜の色を参考の腹腔鏡画像の色相（0〜13°）に寄せる。脂肪の黄色と、頭側の縁（となりの面との境）は残す
    if (idx) g.setIndex(new THREE.BufferAttribute(idx, 1));
    const m = new THREE.Mesh(g, mat); m.userData = { key: 'pv', ja: '骨盤の腹膜', en: 'Pelvic peritoneum', L, under: (h) => { const q = PEL.lab[L[h.face.a]]; return q ? { ja: q[1], en: q[2] } : null; } }; return reg(m, true, true); };
  /* 腹膜の表在血管（作図、tools/pelves.py）：面の上を伸びる細いリボン。下の面の色に掛け合わせる（乗算）ので、光の当たり方・照り返しは面と同じになる。
     遠いとき・面を斜めから見るときは、見かけの幅が1画素より細くならないように広げ、そのぶん薄くする（途切れて破線に見えるのを防ぐ） */
  const vMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendEquation: THREE.AddEquation, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -6,
    uniforms: { uPx: { value: 0.0016 } }, vertexShader: 'attribute vec3 aS; attribute vec3 aR; uniform float uPx; varying float vX, vA, vK; void main(){ vec4 c = modelViewMatrix * vec4(position, 1.0); vec3 s = normalize(mat3(modelViewMatrix) * aS), d = normalize(c.xyz); float f = max(length(s - d * dot(s, d)), 0.14), w = max(aR.x, uPx * -c.z / f); vA = aR.x / w; vX = aR.y; vK = aR.z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + aS * aR.y * w * 1.35, 1.0); }',
    fragmentShader: 'varying float vX, vA, vK; void main(){ float a = smoothstep(1.0, 0.35, abs(vX)) * vA * 0.86; gl_FragColor = vec4(mix(vec3(1.0), mix(vec3(0.62, 0.16, 0.13), vec3(0.42, 0.22, 0.42), vK), a), 1.0); }' });
  const ribbon = (k, mask) => { if (!D[k]) return null; const q = b64(D[k].vp, Int16Array), n = b64(D[k].vn, Int8Array), r = b64(D[k].vr, Uint8Array), S = b64(D[k].vs, Uint16Array), K = b64(D[k].vk, Uint8Array), N = r.length, ok = mask && b64(mask, Uint8Array), use = (i) => !ok || (ok[i >> 3] >> (i & 7)) & 1;
    const pos = new Float32Array(6 * N), sd = new Float32Array(6 * N), ar = new Float32Array(6 * N), idx = [], t = V3(), b = V3(), nn = V3();
    for (let l = 0; l < S.length - 1; l++) for (let i = S[l]; i < S[l + 1]; i++) { const a = 3 * Math.max(S[l], i - 1), c = 3 * Math.min(S[l + 1] - 1, i + 1), e = 3 * i; t.set(q[c] - q[a], q[c + 1] - q[a + 1], q[c + 2] - q[a + 2]).normalize(); nn.set(n[e], n[e + 1], n[e + 2]).normalize(); b.crossVectors(nn, t).normalize();
      for (let v = 0; v < 2; v++) { const o = 3 * (2 * i + v); pos[o] = q[e] / 100 + nn.x * 0.018; pos[o + 1] = q[e + 1] / 100 + nn.y * 0.018; pos[o + 2] = q[e + 2] / 100 + nn.z * 0.018; b.toArray(sd, o); ar[o] = r[i] / 2000 * Math.min(1, 0.25 + 0.3 * (i - S[l]));      // 根もとは細く始める（枝が集まる点で乗算が重なって黒くならないように）
        ar[o + 1] = v ? 1 : -1; ar[o + 2] = K[l]; }
      if (i > S[l] && use(i) && use(i - 1)) { const x = 2 * i; idx.push(x - 2, x - 1, x, x - 1, x + 1, x); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.BufferAttribute(sd, 3)); g.setAttribute('aR', new THREE.BufferAttribute(ar, 3)); g.setIndex(idx); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, vMat); m.renderOrder = 1; m.raycast = () => {}; return reg(m); };
  /* 腹膜の下を走る管・展開した視野に出てくる血管と神経（作図、tools/peltube.py）。[名前, 英名, 色, 質感, 露出の見積りに使う名前] */
  const U_ = ' (under peritoneum)', TB = { ure: ['の尿管（腹膜越し）', 'ureter' + U_, 0xe0ad90, 0], iea: ['の下腹壁動脈（外側臍ひだ）', 'inferior epigastric a. (lateral umbilical fold)', 0xc67e6c, 0], iev: ['の下腹壁静脈（外側臍ひだ）', 'inferior epigastric v. (lateral umbilical fold)', 0xa9828e, 0], vas: ['の精管（腹膜越し）', 'ductus deferens' + U_, 0xecd0b8, 0], tesA: ['の精巣動脈（腹膜越し）', 'testicular a.' + U_, 0xbf7a68, 0], tesV: ['の精巣静脈（腹膜越し）', 'testicular v.' + U_, 0x9a7488, 0],
    ...Object.fromEntries((D.pel.tb || []).map(([k, ja, en, c, t]) => [k, [ja, en, c, t]])) };
  const tMat = [tissue(0xffffff, 3, { vessel: 0.25, rough: 0.38, cc: 0.9, ccr: 0.12 }), tissue(0xffffff, 8, { rough: 0.36, cc: 0.9, ccr: 0.14, vessel: 0.42, sheen: 0.2 }), tissue(0xffffff, 3, { vessel: 0.12, rough: 0.42, cc: 0.8, ccr: 0.16 }), tissue(0xffffff, 8, { rough: 0.3, cc: 1, ccr: 0.12, vessel: 0 })];   // 0 腹膜の下の管 1 露出した動脈 2 神経・靱帯・尿管 3 露出した静脈
  const tubesOf = (name) => (D.pel['tube_' + name] || []).map(([k, pb, rb]) => { const q = b64(pb, Int16Array), n = q.length / 3, P = [], side = /[LR]$/.test(k) && TB[k.slice(0, -1)] && TB[k.slice(0, -1)][0][0] === 'の' ? (k.endsWith('L') ? '左' : '右') : '', t = TB[side ? k.slice(0, -1) : k]; for (let i = 0; i < n; i++) P.push(V3(q[3 * i] / 100, q[3 * i + 1] / 100, q[3 * i + 2] / 100));
    const c = new THREE.CatmullRomCurve3(P), RS = Math.max(...rb) > 250 ? 22 : 10, TS = n * 2, g = new THREE.TubeGeometry(c, TS, 1, RS), A = g.attributes.position, o = V3(), col = new Float32Array(A.count * 3), cc = new THREE.Color(t[2]); if (!t[3]) { cc.g *= 0.88; cc.b *= 1.12; }
    for (let i = 0; i <= TS; i++) { const u = i / TS, f = u * (rb.length - 1), a = Math.min(rb.length - 2, Math.floor(f)), r = (rb.length > 1 ? rb[a] + (rb[a + 1] - rb[a]) * (f - a) : rb[0]) / 1000; c.getPointAt(u, o);
      for (let j = 0; j <= RS; j++) { const e = i * (RS + 1) + j; A.setXYZ(e, o.x + (A.getX(e) - o.x) * r, o.y + (A.getY(e) - o.y) * r, o.z + (A.getZ(e) - o.z) * r); cc.toArray(col, 3 * e); } }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, tMat[t[3]]); m.userData = { key: t[3] & 1 ? 'pvsl' : 'pv', id: k, ja: side + t[0], en: (side ? (side === '右' ? 'Right ' : 'Left ') : '') + t[1], mid: P[n >> 1], path: [0.12, 0.24, 0.36, 0.48, 0.6, 0.72, 0.84].map((u) => P[Math.round(u * (n - 1))]) }; return reg(m, true); });
  const fMat = tissue(0xffffff, 0, { vessel: 0.5, side: THREE.DoubleSide, rough: 0.36 }), fim = (k, mx) => { if (!D[k]) return null; const m = new THREE.Mesh(fim[k] || (fim[k] = geoOf(k, 0xb5515a)), fMat); m.userData = { key: 'pv', id: k, ja: (k === 'fimL' ? '左' : '右') + 'の卵管采', en: (k === 'fimL' ? 'Left ' : 'Right ') + 'fimbriae of uterine tube' }; if (mx) { m.matrixAutoUpdate = false; m.matrix.fromArray(mx); m.updateMatrixWorld(true); } return reg(m, true); };
  /* 面の組を作る。もとの面は起動時に、展開した視野は最初に使うときに組み立てる */
  PEL.make = (n) => { if (PEL.vs[n]) return PEL.vs[n]; const s = n[0], K = s === 'm' ? 'M' : 'F', X = D.pel['x_' + n], v = PEL.vs[n] = { surf: [], tube: [], ve: [] };
    if (n.length === 1) { v.surf = [surf('pv' + K)]; v.ve = [ribbon('ve' + K)]; v.tube = tubesOf(n); if (s === 'f') v.tube.push(fim('fimL'), fim('fimR')); }
    else { const b = PEL.make(s), I = b64(D['pv' + K].i, Uint16Array), rm = b64(X.rm, Uint8Array), idx = []; for (let t = 0; t < I.length / 3; t++) if (!((rm[t >> 3] >> (t & 7)) & 1)) idx.push(I[3 * t], I[3 * t + 1], I[3 * t + 2]);
      v.surf = [surf('pv' + K, new Uint16Array(idx)), surf('pw_' + n)]; { const c = v.surf[0].geometry.attributes.color.array, ao = b64(D['pv' + K].ao, Uint8Array), ja = b64(X.ja, Uint8Array); b64(X.ji, Uint16Array).forEach((i, q) => { const f = Math.pow(ja[q] / Math.max(1, ao[i]), 1.25); c[3 * i] *= f; c[3 * i + 1] *= f; c[3 * i + 2] *= f; }); } v.ve = [ribbon('ve' + K, X.vk), ribbon('ve_' + n)]; const own = tubesOf(n), ids = new Set([...own.map((m) => m.userData.id), ...(X.hide || []), ...(X.fim ? ['fimL', 'fimR'] : [])]);
      v.tube = [...b.tube.filter((m) => m && !ids.has(m.userData.id)), ...own]; if (X.fim) v.tube.push(fim('fimL', X.fim[0]), fim('fimR', X.fim[1]));
      for (const m of [...v.surf, ...v.tube]) if (m && PEL.ready && !m.geometry.boundsTree) m.geometry.computeBoundsTree(); }
    v.tube = v.tube.filter(Boolean); v.ve = v.ve.filter(Boolean); v.on = new Set([...v.surf, ...v.tube, ...v.ve]); return v; };
  /* 小腸・大網がもぐらない床：骨盤の面のうち上（腹側）を向いた所の高さを、後腹膜と同じ格子にまとめる */
  const Y0 = RET.Y.slice(), { x0, z0, d, nx, nz } = RET;
  const UPW = /^(wall|svf|mif|lif|lat|medial|median)/;
  PEL.floor = (s) => { const B = PEL.by[s] || (PEL.by[s] = {}); if (B.Y) return B.Y; const M = PEL.make(s).surf[0], LB = M.userData.L; const Y = B.Y = Y0.slice(), T = new Float32Array(nx * nz).fill(-1e9), P = M.geometry.attributes.position, I = M.geometry.index.array, a = V3(), b = V3(), c = V3(), n = V3(), e = V3();
    for (let i = 0; i < I.length; i += 3) { a.fromBufferAttribute(P, I[i]); b.fromBufferAttribute(P, I[i + 1]); c.fromBufferAttribute(P, I[i + 2]); n.crossVectors(e.copy(b).sub(a), c.clone().sub(a)); const L = n.length(); if (n.y < 0.12 * L || wallTop(a.x, a.z) - a.y < 1.6) continue;
      if (UPW.test(PEL.lab[LB[I[i]]][0])) continue;                       // 前腹壁から垂れるひだは床ではない
      const m = Math.max(1, Math.ceil(Math.sqrt(L) / 0.25)); for (let u = 0; u <= m; u++) for (let v = 0; u + v <= m; v++) { const p = u / m, q = v / m, x = a.x + (b.x - a.x) * p + (c.x - a.x) * q, y = a.y + (b.y - a.y) * p + (c.y - a.y) * q, z = a.z + (b.z - a.z) * p + (c.z - a.z) * q, g = Math.round((z - z0) / d) * nx + Math.round((x - x0) / d); if (y > T[g]) T[g] = y; } }
    for (let it = 0; it < 40; it++) { let bad = 0; const T2 = T.slice();                    // 面のない格子（腹壁の外）は、まわりの高さを広げて埋める（以前の後腹膜の高さを残すと、鼠径部の隆起が残る）
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const g = j * nx + i; if (T2[g] > -1e8 || z0 + j * d < 0.6) continue; let q = 0, w = 0; for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const ii = i + a, jj = j + b; if (ii < 0 || jj < 0 || ii >= nx || jj >= nz || T2[jj * nx + ii] < -1e8) continue; q += T2[jj * nx + ii]; w++; } if (w) T[g] = q / w; else bad++; }
      if (!bad) break; }
    for (let j = 0; j < nz; j++) { const w = sm(0.9, 1.7, z0 + j * d); if (w > 0) for (let i = 0; i < nx; i++) { const g = j * nx + i; if (T[g] > -1e8) Y[g] += (T[g] - Y[g]) * w; } }
    return Y; };
  /* 子宮の位置（作図、tools/peldef.py）：0 自然　1 腹側・頭側へ挙上（ダグラス窩と仙骨子宮靱帯が開く）。背側へ倒した形（2）は面のつながりが変わるので、別の面（fr）にした。
     子宮体は剛体として動き、骨盤壁・膀胱・直腸は動かない。間の靱帯・卵管・卵巣・腹膜は、面の上のなめらかな重みで付いてくる */
  PEL.make('m'); PEL.make('f');
  {
    const U = PEL.UT = { to: 0, w: 0, a: 1, from: 0 }, B0 = PEL.vs.f, g = B0.surf[0].geometry, n = g.attributes.position.count, P0 = Float32Array.from(g.attributes.position.array), N0 = Float32Array.from(g.attributes.normal.array), C0 = Float32Array.from(g.attributes.color.array), ao0 = b64(D.pvF.ao, Uint8Array);
    const on = new Uint8Array(n), A = ((k) => { const q = D.pvF['m' + k], i = b64(q.i, Uint16Array), d = b64(q.d, Int16Array), nn = b64(q.n, Int8Array), ao = b64(q.ao, Uint8Array), dP = new Float32Array(3 * n), dN = new Float32Array(3 * n), dC = new Float32Array(3 * n);
      i.forEach((v, j) => { on[v] = 1; const r = Math.pow(ao[j] / 255, 1.25) / Math.pow(Math.max(1, ao0[v]) / 255, 1.25) - 1; for (let c = 0; c < 3; c++) { dP[3 * v + c] = d[3 * j + c] / 1000; dN[3 * v + c] = nn[3 * j + c] / 127 - N0[3 * v + c]; dC[3 * v + c] = C0[3 * v + c] * r; } }); return { dP, dN, dC }; })(1);
    const mv = []; for (let v = 0; v < n; v++) if (on[v]) mv.push(v);
    ringAttrs(g, ['position', 'normal', 'color']); for (const s of g.userData.ring.sets) for (const a of s) a.array.set(s[0].array);
    U.follow = [];                                                              // 面に付いて動くもの（表在血管・卵管采・管）：いちばん近い三角形に結びつける
    U.bind = () => { g.boundsTree || g.computeBoundsTree(); const tr = g.boundsTree, idx = g.index.array, hit = { point: V3(), distance: 0, faceIndex: 0 }, p = V3(), a = V3(), b = V3(), c = V3(), bc = V3(), box = new THREE.Box3(); for (const v of mv) box.expandByPoint(p.fromArray(P0, 3 * v)); box.expandByScalar(0.8);
      for (const m of [...B0.ve, ...B0.tube]) { const q = m.geometry.attributes.position, q0 = Float32Array.from(q.array), I = [], T = [], Wt = []; for (let i = 0; i < q.count; i++) { p.fromArray(q0, 3 * i); if (!box.containsPoint(p)) continue; tr.closestPointToPoint(p, hit, 0, 2.5); const f = 3 * hit.faceIndex; if (!on[idx[f]] && !on[idx[f + 1]] && !on[idx[f + 2]]) continue;
          THREE.Triangle.getBarycoord(hit.point, a.fromArray(P0, 3 * idx[f]), b.fromArray(P0, 3 * idx[f + 1]), c.fromArray(P0, 3 * idx[f + 2]), bc); I.push(i); T.push(idx[f], idx[f + 1], idx[f + 2]); Wt.push(bc.x, bc.y, bc.z); }
        if (I.length) { q.setUsage(THREE.DynamicDrawUsage); U.follow.push({ q, q0, I, T, W: Wt, m }); } } };
    U.put = (w1) => { nextAttrs(g); const p = g.attributes.position.array, nn = g.attributes.normal.array, c = g.attributes.color.array;
      for (const v of mv) for (let k = 3 * v; k < 3 * v + 3; k++) { p[k] = P0[k] + w1 * A.dP[k]; nn[k] = N0[k] + w1 * A.dN[k]; c[k] = C0[k] + w1 * A.dC[k]; }
      g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = g.attributes.color.needsUpdate = true;
      for (const f of U.follow) { const q = f.q.array; for (let j = 0; j < f.I.length; j++) for (let k = 0; k < 3; k++) { let s = 0; for (let e = 0; e < 3; e++) { const v = 3 * f.T[3 * j + e] + k; s += f.W[3 * j + e] * w1 * A.dP[v]; } q[3 * f.I[j] + k] = f.q0[3 * f.I[j] + k] + s; } f.q.needsUpdate = true; } };
    U.done = () => { g.computeBoundingSphere(); if (g.boundsTree) g.boundsTree.refit(); for (const f of U.follow) if (f.m.geometry.boundsTree) f.m.geometry.boundsTree.refit(); };
    U.base = { P0, N0, C0 };
    U.step = (dt) => { if (U.a >= 1) return; if (!U.follow.length) U.bind(); U.a = Math.min(1, U.a + dt / 1.5); U.w = U.from + (U.to - U.from) * sm(0, 1, U.a); U.put(U.w); if (U.a >= 1) U.done(); };
  }
  /* 鼠径部の三角（作図、tools/pelover.py）：2本の縁のあいだに張った格子を、面から少し浮かせて半透明に重ねる。
     triangle of doom 内側 精管／外側 精巣動静脈、triangle of pain 内側 精巣動静脈／外側 腸恥靱帯、Hesselbach三角 内側 腹直筋の外縁／外側 下腹壁動静脈／下 鼠径靱帯 */
  const OVN = { doom: ['triangle of doom', 'triangle of doom（死の三角：外腸骨動静脈が通る）', 'between the ductus deferens and the testicular vessels', 0x3f7df0], pain: ['triangle of pain', 'triangle of pain（痛みの三角：大腿神経・外側大腿皮神経・陰部大腿神経の大腿枝が通る）', 'lateral to the testicular vessels, below the iliopubic tract', 0xf2c21c], hess: ['Hesselbach三角', 'Hesselbach三角（直接鼠径ヘルニアの出る所）', 'Hesselbach (inguinal) triangle', 0x35c98a] };
  PEL.over = {}; PEL.tri = false;
  const oMat = (hex) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uC: { value: new THREE.Color(hex) }, uK: { value: 1 } },
    vertexShader: 'attribute float aS; varying float vS; void main(){ vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform vec3 uC; uniform float uK; varying float vS; void main(){ float w = fwidth(vS), a = smoothstep(-w, w, vS); if (a < 0.01) discard; gl_FragColor = vec4(uC * uK, a * mix(0.92, 0.4, smoothstep(0.065 - w, 0.065 + w, vS))); }' });
  const overOf = (n) => { if (PEL.over[n]) return PEL.over[n]; const R = PEL.over[n] = [], O = D.pel['ov_' + n]; if (!O) return R;
    for (const k in O) { const t = OVN[k.slice(0, -1)], q = b64(O[k][0], Int16Array), sd = b64(O[k][2], Int8Array), P = Float32Array.from(q, (v) => v / 100), S = Float32Array.from(sd, (v) => v / 100);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setIndex(new THREE.BufferAttribute(b64(O[k][1], Uint16Array), 1)); g.computeBoundingSphere();
      const m = new THREE.Mesh(g, oMat(t[3])); m.renderOrder = 3; m.raycast = () => {}; m.onBeforeRender = (r) => { m.material.uniforms.uK.value = 0.5 / Math.max(0.02, r.toneMappingExposure); };          // 自動露出で明るさが変わっても、重ねた色は同じに見せる
      const c = V3(), v = V3(); let e = 0; for (let i = 0; i < S.length; i++) if (S[i] > 0) { c.addScaledVector(v.fromArray(P, 3 * i), S[i]); e += S[i]; } c.multiplyScalar(1 / e); let b = 1e9, mid = c.clone(); for (let i = 0; i < S.length; i++) { const d = v.fromArray(P, 3 * i).distanceToSquared(c); if (d < b) { b = d; mid.copy(v); } }
      m.userData = { key: 'over', ov: k, ja: (k.endsWith('L') ? '左の' : '右の') + t[1], en: t[2], short: t[0], mid }; m.visible = false; PEL.grp.add(m); R.push(m); }
    return R; };
  PEL.triShow = () => { const on = PEL.tri && PEL.sex === 'm' && (PEL.win === '' || PEL.win === 't'); const n = PEL.win === 't' ? 'mt' : 'm'; if (on) overOf(n); for (const k in PEL.over) for (const m of PEL.over[k]) m.visible = on && k === n; };
  /* アトラス用：女性の面から、子宮・卵管・卵巣・靱帯だけを取り出した形 */
  PEL.uterus = () => { const b = PEL.make('f').surf[0], L = b.userData.L, I = b.geometry.index.array, S = new Set(PEL.lab.map((q, i) => (/^(uter|fund|cerv|tube[LR]|ampu[LR]|ov[LR]|ovl[LR]|rl[LR]|ip[LR]|usl[LR]|bl[LR])$/.test(q[0]) ? i : -1))), idx = []; for (let t = 0; t < I.length; t += 3) if (S.has(L[I[t]]) && S.has(L[I[t + 1]]) && S.has(L[I[t + 2]])) idx.push(I[t], I[t + 1], I[t + 2]);
    const g = new THREE.BufferGeometry(), B = PEL.UT.base; g.setAttribute('position', new THREE.BufferAttribute(B.P0.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(B.N0.slice(), 3)); g.setAttribute('color', new THREE.BufferAttribute(B.C0.slice(), 3)); g.setAttribute('aK', b.geometry.attributes.aK); g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.userData = { ...b.userData, key: 'utero' }; m.visible = false; PEL.grp.add(m); return m; };
  /* 性別 s（m／f）と視野の展開 w（''／r／s／t／p）に応じて、使う面・管だけを表示する */
  PEL.set = (s, w = '') => { const n = s + w; if (PEL.cur === n) return; const v = PEL.make(n), first = !PEL.cur; for (const m of PEL.all) { const so = !v.on.has(m); if (m.userData.so !== so) { m.userData.so = so; pvOf(m); } }
    if (first || PEL.sex !== s) { RET.Y.set(PEL.floor(s)); SI.dirty = true; OM.dirty = true; } PEL.sex = s; PEL.win = w; PEL.cur = n; PEL.mesh = v.surf[0]; PEL.triShow(); if (!first) PEL.cut = 1; };
  PEL.set('m');
}
