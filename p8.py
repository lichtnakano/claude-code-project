"""V18 その8：圧縮した形状データの読み込み（src/unpack.js・pack/pack.mjs）、遅延初期化、メニュー中の描画停止"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m
    assert m.count(a)==n,(m.count(a),a[:90]); m=m.replace(a,b)
rep("const D = JSON.parse($('lx').textContent);",open(S+'unpack.js',encoding='utf-8').read()+"const PK = openPack(await readPack($('lx').textContent)); $('lx').remove(); const D = PK.D;      // D の各欄は「どのメッシュの何番目の値か」を指すだけで、形は b64() で取り出すときに初めて展開する")
i=m.index("const b64 = (s, T) => {"); j=m.index("\n",i); m=m[:i]+"const b64 = (x) => PK.get(x);                             // 欄 → 型つき配列（呼ぶたびに新しい写しを返す）"+m[j:]
rep("const TD = JSON.parse($('tx').textContent);","const TD = PK.TD;")
i=m.index("const HF = D.hf;"); j=m.index("const OM = {",i); m=m[:i]+m[j:]

# ---- 当たり判定の木（BVH）の遅延生成 ----
import re
rep("THREE.Mesh.prototype.raycast = acceleratedRaycast;","""/* 当たり判定の木（BVH）は、最初に使うときか、起動後の手のすいた時間に作る（起動時にまとめて作ると約 0.17 秒かかった） */
const LAZY = new Set(), _lzS = new THREE.Sphere();
const makeTree = (g) => { if (!LAZY.delete(g)) return; delete g.boundsTree; g.computeBoundsTree(); }, hasTree = (g) => LAZY.has(g) || !!g.boundsTree, treeNow = (g) => (LAZY.has(g) ? null : g.boundsTree);
const lazyTree = (g) => { if (g.boundsTree || !g.attributes.position) return; LAZY.add(g); Object.defineProperty(g, 'boundsTree', { configurable: true, enumerable: true, get() { makeTree(g); return g.boundsTree; }, set(v) { LAZY.delete(g); Object.defineProperty(g, 'boundsTree', { value: v, writable: true, configurable: true, enumerable: true }); } }); };
THREE.Mesh.prototype.raycast = function (rc, hits) { const g = this.geometry; if (LAZY.has(g)) { if (!g.boundingSphere) g.computeBoundingSphere(); if (!rc.ray.intersectsSphere(_lzS.copy(g.boundingSphere).applyMatrix4(this.matrixWorld))) return; makeTree(g); } acceleratedRaycast.call(this, rc, hits); };""")
rep("for (const m of new Set([...pickables, ...solids])) if (m.geometry && !m.geometry.boundsTree) m.geometry.computeBoundsTree();","for (const m of new Set([...pickables, ...solids])) if (m.geometry) lazyTree(m.geometry);")
rep("const READY = prewarm().finally(() => {","const treeIdle = () => { const t = performance.now(); for (const g of LAZY) { makeTree(g); if (performance.now() - t > 6) break; } if (LAZY.size) (window.requestIdleCallback || ((f) => setTimeout(f, 40)))(treeIdle); };\nconst READY = prewarm().finally(() => { setTimeout(treeIdle, 300);")
for a,n in (("W.pickables.filter((m) => m.geometry.boundsTree && !m.userData.off)",1),("live(W.pickables).filter((m) => m.geometry.boundsTree)",2),("live(W.solids).filter((m) => m.geometry.boundsTree)",1)): rep(a,a.replace("m.geometry.boundsTree","hasTree(m.geometry)"),n)
n0=len(re.findall(r"if \(([\w.]+)\.boundsTree\) \1\.boundsTree\.refit\(\)",m)); m=re.sub(r"if \(([\w.]+)\.boundsTree\) \1\.boundsTree\.refit\(\)",r"treeNow(\1)?.refit()",m); print('refit を直した所',n0); assert n0>=4
rep("if (OM.mesh.geometry.boundsTree && (!moving","if (treeNow(OM.mesh.geometry) && (!moving")
# ---- 距離計算の枝刈り（結果は同じ） ----
rep("let b = 1e9, q = 0; for (let j = 0; j < L.length; j++) { const e = (x - L[j][0]) ** 2 + (z - L[j][1]) ** 2; if (e < b) { b = e; q = j; } }","let b = 1e9, q = 0; const j0 = clamp(Math.round((x + 13) * 10), 0, LN - 1);      // 近い x から左右へ調べ、x の差だけで遠いとわかったら打ち切る\n    for (let j = j0; j < LN; j++) { const dx = x - LX[j]; if (dx * dx > b) break; const dz = z - LZ[j], e = dx * dx + dz * dz; if (e < b) { b = e; q = j; } } for (let j = j0 - 1; j >= 0; j--) { const dx = x - LX[j]; if (dx * dx > b) break; const dz = z - LZ[j], e = dx * dx + dz * dz; if (e <= b) { b = e; q = j; } }")
rep("L.push([x, OM.za(x)]); const n = OM.d.length; OM.wt = new Float32Array(n);","L.push([x, OM.za(x)]); const n = OM.d.length, LN = L.length, LX = Float64Array.from(L, (p) => p[0]), LZ = Float64Array.from(L, (p) => p[1]); OM.wt = new Float32Array(n);")
# 頂点の法線と外接球の計算：three.js と同じ式・同じ順序で、配列を直接読み書きする（値は 1 ビットも変わらない）
rep("THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;",r"""/* 頂点の法線と外接球：three.js と同じ式・同じ順序のまま、配列を直接読み書きして速くする（1 頂点ごとの関数呼び出しが、起動と腸・大網の変形の負担になっていた） */
{ const G = THREE.BufferGeometry.prototype, vn = G.computeVertexNormals, bs = G.computeBoundingSphere, ok = (a) => a && !a.isInterleavedBufferAttribute && !a.isGLBufferAttribute && !a.normalized && a.itemSize === 3 && a.array instanceof Float32Array;
  G.computeVertexNormals = function () {
    const ix = this.index, pa = this.attributes.position; let na = this.attributes.normal; if (!ix || !ok(pa) || (na && !ok(na))) return vn.call(this);
    if (na) na.array.fill(0); else this.setAttribute('normal', na = new THREE.BufferAttribute(new Float32Array(pa.count * 3), 3));
    const I = ix.array, P = pa.array, N = na.array;
    for (let t = 0, m = ix.count; t < m; t += 3) { const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2], bx = P[b], by = P[b + 1], bz = P[b + 2], ux = P[c] - bx, uy = P[c + 1] - by, uz = P[c + 2] - bz, vx = P[a] - bx, vy = P[a + 1] - by, vz = P[a + 2] - bz, x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      N[a] += x; N[a + 1] += y; N[a + 2] += z; N[b] += x; N[b + 1] += y; N[b + 2] += z; N[c] += x; N[c + 1] += y; N[c + 2] += z; }
    for (let i = 0; i < N.length; i += 3) { const x = N[i], y = N[i + 1], z = N[i + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); N[i] = x * l; N[i + 1] = y * l; N[i + 2] = z * l; }
    na.needsUpdate = true; };
  G.computeBoundingSphere = function () {
    const pa = this.attributes.position; if (!ok(pa) || !pa.count || (this.morphAttributes.position && this.morphAttributes.position.length)) return bs.call(this);
    if (this.boundingSphere === null) this.boundingSphere = new THREE.Sphere(); const P = pa.array, n = 3 * pa.count; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity, r = 0;
    for (let i = 0; i < n; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5; for (let i = 0; i < n; i += 3) { const dx = cx - P[i], dy = cy - P[i + 1], dz = cz - P[i + 2], d = dx * dx + dy * dy + dz * dz; if (d > r) r = d; }
    this.boundingSphere.center.set(cx, cy, cz); this.boundingSphere.radius = Math.sqrt(r); }; }
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;""")
# 小腸の形は、起動の直後（最初のコマ）に体位を反映して作るので、読み込み中には作らない（同じ計算を 2 回していた）。当たり判定の木も必要になってから作る
rep("\nbuildSI();\n","\n")
rep("  if (g.boundsTree) { if (!u.ix)","  if (u.ring) { if (!u.ix)")
rep("g.computeBoundingSphere(); g.computeBoundsTree(); mesh.geometry = g; return;","g.computeBoundingSphere(); lazyTree(g); mesh.geometry = g; return;")
rep("g.computeVertexNormals(); g.computeBoundingSphere(); g.boundsTree.refit();","g.computeVertexNormals(); g.computeBoundingSphere(); if (!LAZY.has(g)) g.boundsTree.refit();")
rep("for (const F of FOLDS) { let d2 = 1e9, tt = 0; for (const [px, pz, t] of F.p) { const e = (px - x) ** 2 + (pz - z) ** 2; if (e < d2) { d2 = e; tt = t; } }","for (const F of FOLDS) { if (!F.b) { const X = F.p.map((q) => q[0]), Z = F.p.map((q) => q[1]); F.b = [Math.min(...X) - 2, Math.max(...X) + 2, Math.min(...Z) - 2, Math.max(...Z) + 2]; } if (x < F.b[0] || x > F.b[1] || z < F.b[2] || z > F.b[3]) continue; let d2 = 1e9, tt = 0; for (let q = 0; q < F.p.length; q++) { const w = F.p[q], dx = w[0] - x, dz = w[1] - z, e = dx * dx + dz * dz; if (e < d2) { d2 = e; tt = w[2]; } }")
# ---- 動きのない画面では描画を止めるか、間引く（電池と発熱を抑える） ----
rep("/* 当たり判定の木（BVH）は、","""/* 動きがないときの描画：メニュー・学習の一覧とアトラスでは止め、スコープの視野では 8 コマに 1 回に減らす。操作・画面の大きさの変更・表示の変化で元に戻る */
const REST = { n: 0, sig: 0, on: true, t: 0, a: 1 }, wake = () => { REST.n = 0; REST.t = 0; };
for (const t of ['pointerdown', 'pointerup', 'pointermove', 'wheel', 'keydown', 'input', 'change', 'click', 'touchstart', 'touchmove', 'resize', 'visibilitychange']) addEventListener(t, wake, { capture: true, passive: true });
const still = (cam, sc, x) => { let h = x | 0; const add = (v) => { h = (Math.imul(h, 31) + Math.round(v)) | 0; }, p = cam.position, q = cam.quaternion; for (const v of [p.x, p.y, p.z, q.x, q.y, q.z, q.w, cam.aspect]) add(v * 4096);
  sc.traverse((o) => { if (o.isMesh) add((o.visible ? 1 : 0) + 2 * Math.round((o.material.opacity ?? 1) * 64)); }); if (h !== REST.sig) { REST.sig = h; REST.n = 0; } return ++REST.n; };
/* 当たり判定の木（BVH）は、""")
rep("  if (MODE === 'atlas') { atlasFrame(dt);","  if (MODE === 'atlas') { if (tCtl) tCtl.update(); if (still(tCam, A && A.kind === 'abd' ? scene : tScene, A ? (A.labels ? 1000 : 0) + (A.sel ? A.items.indexOf(A.sel) + 1 : 0) : 0) < 90 || !REST.on) atlasFrame(dt);")
rep("function atlasFrame(dt) {\n  if (tCtl) tCtl.update();\n","function atlasFrame(dt) {\n")
rep("  PROF.f0 = performance.now(); const p0 = PROF.f0; updateSI(dt);","""  const calm = !(SI.dirty || SIG.dirty || OM.dirty || GB.dirty || AP.dirty || PEL.UT.a < 1 || PEL.cut > 0 || Math.abs(expoT - renderer.toneMappingExposure) > 0.01) && settled(); if (!calm) REST.n = 0;
  const rest = REST.on ? still(camera, W.scene, S.port) : 0; if (state === 'menu' && rest > 20) { toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); requestAnimationFrame(frame); return; }
  const skip = rest > 90 && rest % 8 !== 0;                                       // スコープの視野：1.5 秒動きがなければ、描画だけを間引く
  PROF.f0 = performance.now(); const p0 = PROF.f0; updateSI(dt);""")
rep("if (HK.pre) HK.pre(dt); adaptRes(raw); }","if (HK.pre) HK.pre(dt); if (REST.n < 80) adaptRes(raw); }")
rep("  // 本画面（後処理つき）\n","  if (skip) { PROF.frame += performance.now() - PROF.f0; requestAnimationFrame(frame); return; }\n  // 本画面（後処理つき）\n")
rep("window.__lv = { tSetOn,","window.__lv = { REST, tSetOn,")
rep("  camera.position.copy(_tip).add(V3(Math.sin(t * 0.7) * 0.03 + Math.sin(t * 2.3) * 0.008, Math.sin(t * 0.25) * 0.05 + Math.sin(t * 1.9 + 1) * 0.01, Math.sin(t * 0.25 + 0.5) * 0.03));","""  REST.t += dt; REST.a += ((REST.t < 5 ? 1 : 0) - REST.a) * (1 - Math.exp(-2 * dt)); if (REST.t > 8) REST.a = 0;      // 5 秒操作がなければ揺れをおさめ、描画を間引けるようにする
  camera.position.copy(_tip).add(V3(Math.sin(t * 0.7) * 0.03 + Math.sin(t * 2.3) * 0.008, Math.sin(t * 0.25) * 0.05 + Math.sin(t * 1.9 + 1) * 0.01, Math.sin(t * 0.25 + 0.5) * 0.03).multiplyScalar(REST.a));""")
# ---- 方位の表示：小窓・カードに重なる所と、照準の輪の上には置かない。中央の名前は、カードに隠れるときに右へずらす ----
rep("if (Math.abs(y - H2) > Math.abs(x - W2) * H2 / W2) x = hit.x + (x < hit.x ? -76 : 76); else y = hit.y + (y < hit.y ? -30 : 30); }","const vx = Math.abs(y - H2) > Math.abs(x - W2) * H2 / W2, s = vx ? (x < hit.x ? -76 : 76) : y < hit.y ? -30 : 30, C = [s, -s].map((d) => (vx ? [hit.x + d, y] : [x, hit.y + d])).find(([u, v]) => !DP.in(u, v) && u > 40 && u < innerWidth - 40 && !put.some((p) => Math.abs(p.x - u) < 72 && Math.abs(p.y - v) < 27)); if (!C) { q.e.style.display = 'none'; continue; } [x, y] = C; }\n    if ((Math.abs(x - W2) < 78 && Math.abs(y - H2) < 46) || (HK.sp && Math.abs(x - HK.sp.x) < 66 && Math.abs(y - HK.sp.y) < 40)) { q.e.style.display = 'none'; continue; }      // 照準の輪と、問題の印の上")
rep("map((b) => [b.left - 42, b.right + 42, b.top - 16, b.bottom + 16]);\n}","map((b) => [b.left - 42, b.right + 42, b.top - 16, b.bottom + 16]);\n  DP.in = (x, y) => DP.box.some(([l, r, t, b]) => x > l + 3 && x < r - 3 && y > t + 3 && y < b - 3); DP.m = $('mission').getBoundingClientRect(); HUDS.c = null;\n}")
rep("$('center').innerHTML = s; }","const e = $('center'); e.innerHTML = s; e.style.marginLeft = e.style.maxWidth = e.style.whiteSpace = ''; const m = DP.m, b = e.getBoundingClientRect(), g = m && m.width && b.width && b.top < m.bottom && b.bottom > m.top ? m.right + 8 - b.left : 0; let l = b.left, w = b.width; if (g > 0 && b.left > m.left) l += g; const I = $('inset').getBoundingClientRect(), r = (I.width && b.top < I.bottom && b.bottom > I.top && I.left > innerWidth / 2 ? I.left : innerWidth) - 8; e.style.maxWidth = e.style.whiteSpace = ''; if (l + w > r && r - l > 130) { w = r - l; e.style.maxWidth = w + 'px'; e.style.whiteSpace = 'normal'; } if (l !== b.left || w !== b.width) e.style.marginLeft = l + w / 2 - innerWidth / 2 + 'px'; }")
# ---- 小腸間膜：ループを大きくよけても、後腹膜の下へ潜らせない（v17 では途中で途切れて見えた） ----
rep("cc = fat.clone().lerp(art, v * (0.5 + 0.5 * t)); mc.push(cc.r, cc.g, cc.b);","cc = fat.clone().lerp(art, v * (0.5 + 0.5 * t)); if (t < 0.2) { const g = Math.round((r.z - RET.z0) / RET.d) * RET.nx + Math.round((r.x - RET.x0) / RET.d), C = RET.col, w = 0.85 * (1 - sm(0, 0.2, t)); cc.r += (C[3 * g] - cc.r) * w; cc.g += (C[3 * g + 1] - cc.g) * w; cc.b += (C[3 * g + 2] - cc.b) * w; } mc.push(cc.r, cc.g, cc.b);      // 根部は後腹膜の色へなじませる")
rep("const MES = { M: 6 };","const MES = { M: 9 };")
rep("if (ea < 1) p.y = Math.max(p.y, Math.min(b.y, RET.y(p.x, p.z) + 0.12)); mp.push(p.x, p.y, p.z);","{ const f = RET.y(p.x, p.z) + 0.45 * sm(0, 0.25, t) * (t > 0.85 ? (1 - t) / 0.15 : 1); if (p.y < f && (ea >= 1 || f < b.y)) p.y = f; else if (ea < 1) p.y = Math.max(p.y, Math.min(b.y, RET.y(p.x, p.z) + 0.12)); } mp.push(p.x, p.y, p.z);      // 腸間膜は後腹膜の上に広がる")
# ---- 胸腔鏡：縦隔胸膜越しに見せる構造を、その側の胸膜に接するものに限る（v17 では、右の胸腔で大動脈弓・下行大動脈も透けて見えた） ----
rep("  const S = vStructs(), SH = vStructHash(S);","  const VSIDE = { 上大静脈: 'r', 上行大動脈: 'r', 奇静脈: 'r', 下大静脈: 'r', 右鎖骨下動脈: 'r', 腕頭動脈: 'r', 気管: 'r', 大動脈弓: 'l', 下行大動脈: 'l', 左鎖骨下動脈: 'l', 左総頸動脈: 'l', 半奇静脈: 'l', 左反回神経: 'l' };      // 片側の縦隔胸膜だけに接する構造\n  const S = vStructs().filter((q) => !VSIDE[q.ja] || VSIDE[q.ja] === side), SH = vStructHash(S);")
open(S+'main.js','w',encoding='utf-8').write(m)
