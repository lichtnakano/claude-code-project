/* ================= 骨盤の面の部分ごとの表示・非表示と、後腹膜を外したときの深部（V18） =================
   骨盤の腹膜は1枚の面なので、頂点の標識で 5 つの部分に分け、隠す部分の三角形だけを外した並びに替える。
   W 前腹壁の裏　P 骨盤壁・骨盤底の腹膜　B 膀胱　R 直腸　U 子宮と付属器　T 腹膜の下の管・血管・神経 */
PEL.HID = new Set(); PEL.bare = false;
{
  const RX = [['W', /^(wall|svf|mif|lif|median|lat[LR]|medial[LR]|ring[LR]|tfas|rabd|hesm|iptr|drng)$/], ['B', /^(blad|blad2|tvf)$/], ['R', /^rect$/], ['U', /^(uter|fund|cerv|tube[LR]|ampu[LR]|ov[LR]|ovl[LR]|rl[LR]|ip[LR]|usl[LR]|bl[LR]|mleaf|card)$/]];
  const PT = PEL.lab.map((q) => (RX.find((r) => r[1].test(q[0])) || ['P'])[0]), H = PEL.HID, act = () => PEL.vs[PEL.cur];
  /* 切り口：標識は頂点ごとなので、三角形の単位で外すとのこぎり状になる。隠す部分を 1、残す部分を 0 とした値（aH）を面の上でならし、0.5 の線に沿って画素ごとに切る。光線の当たり判定も同じ線で切る */
  const M0 = PEL.vs.m.surf[0].material, ob = M0.onBeforeCompile, IF = '\n#ifdef PCUT\n', _a = V3(), _b = V3(), _c = V3(), _q = V3();
  M0.onBeforeCompile = (sh, r) => { ob(sh, r); sh.vertexShader = IF + 'attribute float aH; varying float vH;\n#endif\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + IF + 'vH = aH;\n#endif'); sh.fragmentShader = IF + 'varying float vH;\n#endif\n' + sh.fragmentShader.replace('void main() {', 'void main() {' + IF + 'if (vH > 0.5) discard;\n#endif'); };
  M0.customProgramCacheKey = () => 'pelvis';
  const pcut = (on) => { if ('PCUT' in M0.defines === on) return; if (on) M0.defines.PCUT = ''; else delete M0.defines.PCUT; M0.needsUpdate = true; };
  const soft = (g, L) => { const u = g.userData, n = g.attributes.position.count, I = u.full.ix.array; if (!u.nb) { const c = new Uint32Array(n + 1); for (const i of I) c[i + 1] += 2; for (let i = 0; i < n; i++) c[i + 1] += c[i]; const a = new Uint16Array(c[n]), q = c.slice(0, n); for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const i = I[t + e]; a[q[i]++] = I[t + (e + 1) % 3]; a[q[i]++] = I[t + (e + 2) % 3]; } u.nb = { c, a }; }
    const { c, a } = u.nb; let h = new Float32Array(n), k = new Float32Array(n); for (let i = 0; i < n; i++) h[i] = H.has(PT[L[i]]) ? 1 : 0;
    for (let r = 0; r < 8; r++) { for (let i = 0; i < n; i++) { const e = c[i + 1] - c[i]; let q = 0; for (let j = c[i]; j < c[i + 1]; j++) q += h[a[j]]; k[i] = e ? 0.4 * h[i] + 0.6 * q / e : h[i]; } [h, k] = [k, h]; }
    const id = new Uint8Array(n); for (let i = 0; i < n; i++) { if (id[i]) continue; const z = h[i] > 0.5, m = [i]; let o = false; id[i] = 1; for (let q = 0; q < m.length; q++) for (let j = c[m[q]]; j < c[m[q] + 1]; j++) { const b = a[j]; if (h[b] > 0.5 !== z) o = true; else if (!id[b]) { id[b] = 1; m.push(b); } } if (o && m.length < 160) for (const b of m) h[b] = z ? 0 : 1; }      // 離れ島になった小さな切れ端は、まわりに合わせる
    let A = g.attributes.aH; if (!A) g.setAttribute('aH', A = new THREE.BufferAttribute(new Uint8Array(n), 1, true)); for (let i = 0; i < n; i++) A.array[i] = Math.round(255 * h[i]); A.needsUpdate = true; return A.array; };
  const ray0 = THREE.Mesh.prototype.raycast, gone = (g, h) => { const P = g.attributes.position, A = g.attributes.aH, f = h.face; THREE.Triangle.getBarycoord(h.point, _a.fromBufferAttribute(P, f.a), _b.fromBufferAttribute(P, f.b), _c.fromBufferAttribute(P, f.c), _q); return A.getX(f.a) * _q.x + A.getX(f.b) * _q.y + A.getX(f.c) * _q.z > 0.5; };
  function rayCut(rc, out) { const g = this.geometry; if (!g.userData.hk) return ray0.call(this, rc, out); const f = rc.firstHitOnly, q = []; rc.firstHitOnly = false; ray0.call(this, rc, q); rc.firstHitOnly = f; let b = null; for (const h of q) { if (f && b && h.distance >= b.distance) continue; if (gone(g, h)) continue; b = h; if (!f) out.push(h); } if (f && b) out.push(b); }
  const vnear = (m, s) => { const u = m.geometry.userData; if (u.vp) return u.vp; const P = m.geometry.attributes.position, g = s.geometry, n = P.count, r = u.vp = new Uint16Array(n), p = V3(), h = {}; if (!g.boundsTree) g.computeBoundsTree(); const bt = g.boundsTree, I = g.index.array;      // 表在血管は、いちばん近い面の頂点に合わせて切る
    for (let i = 0; i < n; i += 2) { bt.closestPointToPoint(p.fromBufferAttribute(P, i), h, 0, 1); r[i] = r[i + 1] = I[3 * h.faceIndex]; } return r; };
  const cut = (m, s) => { const g = m.geometry, u = g.userData, k = [...H].filter((q) => q !== 'T').sort().join(''); if ((u.hk || '') === k) return; const bvh = !s;
    if (!u.full) u.full = { ix: g.index, bt: g.boundsTree }; if (bvh && k && !u.full.bt) { g.computeBoundsTree(); u.full.bt = g.boundsTree; }
    const at = s ? vnear(m, s) : null, I = u.full.ix.array; u.hk = k;
    if (!k) { g.setIndex(u.full.ix); if (bvh) { g.boundsTree = u.full.bt; g.boundsTree.refit(); } return; }
    if (bvh && m.raycast !== rayCut) m.raycast = rayCut;
    const o = [], h = bvh ? soft(g, m.userData.L) : s.geometry.attributes.aH.array, v = (i) => (h[at ? at[i] : i] > 127 ? 1 : 0); for (let t = 0; t < I.length; t += 3) if (v(I[t]) + v(I[t + 1]) + v(I[t + 2]) < (bvh ? 3 : 2)) o.push(I[t], I[t + 1], I[t + 2]); if (!o.length) o.push(0, 0, 0);
    g.setIndex(o); if (bvh) { g.boundsTree = null; g.computeBoundsTree(); } };
  PEL.tubeHid = (m) => H.has(/^fim[LR]$/.test(m.userData.id || '') ? 'U' : 'T');                       // 卵管采は管の仲間に入れているが、子宮・付属器と一緒に消す
  PEL.recut = (v = act()) => { if (!v) return; pcut([...H].some((q) => q !== 'T')); for (const m of v.tube) if (/^fim[LR]$/.test(m.userData.id || '')) { m.userData.io = H.has('U'); pvOf(m); } if (H.size) v.ve.forEach((m, i) => vnear(m, v.surf[Math.min(i, v.surf.length - 1)]));      // 面の並びを替える前に、血管にいちばん近い頂点を求めておく
    v.surf.forEach((m) => cut(m)); v.ve.forEach((m, i) => cut(m, v.surf[Math.min(i, v.surf.length - 1)])); };
  PEL.whole = (f) => { const k = [...H]; if (!k.length) return f(); H.clear(); PEL.recut(PEL.vs.f); f(); k.forEach((q) => H.add(q)); PEL.recut(PEL.vs.f); PEL.recut(); };      // 面の全体が要る計算（子宮の動きの結びつけ）のあいだだけ、隠した部分を戻す
  PEL.hide = (part, on) => { if (H.has(part) === on) return; if (on) H.add(part); else H.delete(part); PEL.recut(); };
  /* 後腹膜を外したとき：下にある大血管・尿管・腎臓・筋を出す。腹膜越しの色で描いた管は、もとの色の構造に替える */
  const BR = /^(aorta|ivc|cia|civ|eia|eiv|ure|tes|dd|ima|imv|lca|sga|sgv|sar|kid|adr|ps|il|ipf)/, base = /^(ure|iea|iev|vas|tesA|tesV)[LR]$/;
  PEL.bareOk = (k) => PEL.bare && (PEL.win === '' || PEL.win === 'r') && BR.test(k) && !(PEL.sex === 'f' && /^(dd|tes)/.test(k));
  PEL.bareSet = (on) => { if (PEL.bare === on) return; PEL.bare = on;
    for (const m of deepMeshes) { if (!BR.test(m.userData.key)) continue; const i = pickables.indexOf(m); if (on && i < 0) { if (!m.geometry.boundsTree) m.geometry.computeBoundsTree(); pickables.push(m); } else if (!on && i >= 0) pickables.splice(i, 1); }
    PEL.bareSync(); };
  PEL.bareSync = () => { const b = PEL.bare && (PEL.win === '' || PEL.win === 'r'); for (const m of PEL.all) if (base.test(m.userData.id || '')) { m.userData.io = b; pvOf(m); } for (const m of deepMeshes) if (BR.test(m.userData.key)) m.userData.off = PEL.bare && !PEL.bareOk(m.userData.key); };
}
