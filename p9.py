# 胸腔鏡の修正（V18）：縦隔・脊柱のそばの神経を、胸膜の直下を走る索として描く
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m
    c=m.count(a); assert c==n,(c,a[:90]); m=m.replace(a,b)
rep("function buildVats(side) {","""/* ---- 胸膜の直下を走る神経（横隔・迷走・左反回・交感神経幹） ----
   胸膜の点の間隔は約 0.3〜1cm あり、点の色で描くと細い神経は途切れる（v17 では、横隔神経が心膜の側面で消えていた）。
   走行はアトラスの神経の線（横隔神経と反回神経は作図）を、いちばん近い胸膜の面へ移したもの。胸膜をわずかに持ち上げる索として描く。心膜横隔動静脈は作図 */
function vNerves(side, wall) {
  const g = wall.mesh.geometry, BT = treeNow(g) || (g.computeBoundsTree(), g.boundsTree), F = g.index.array, CO = g.attributes.color.array, PO = g.attributes.position.array, { cx, cy } = VS.PL.sides[side], q = {}, R = side === 'r', res = [];
  const NT = VS.PL.sides[side].NT, cost = VS.PL.sides[side].cost, md = []; for (let f = 0; f < F.length; f += 3) if (F[f] < wall.n && F[f + 1] < wall.n && F[f + 2] < wall.n && cost[F[f] % NT] < 0.55 && cost[F[f + 1] % NT] < 0.55 && cost[F[f + 2] % NT] < 0.55) md.push(F[f], F[f + 1], F[f + 2]);
  const MG = new THREE.BufferGeometry(); MG.setAttribute('position', g.attributes.position); MG.setIndex(md); MG.computeBoundsTree(); const MT = MG.boundsTree, MF = MG.index.array; let CT = MT, CF = MF;
  const on = (p) => { CT.closestPointToPoint(p, q); return q; }, A3 = (A, i, v) => v.set(A[3 * i], A[3 * i + 1], A[3 * i + 2]), a1 = V3(), a2 = V3(), a3 = V3();
  const nrm = (p, f) => { A3(PO, CF[3 * f], a1); A3(PO, CF[3 * f + 1], a2).sub(a1); A3(PO, CF[3 * f + 2], a3).sub(a1); const n = a2.clone().cross(a3).normalize(); return (CT === MT ? n.x * (R ? -1 : 1) + n.y * 1e-3 : n.x * (cx - p.x) + n.y * (cy - p.y)) < 0 ? n.negate() : n; };      // 胸腔の側を向く法線
  const lay = (L, lim) => { const cv = new THREE.CatmullRomCurve3(L), n = Math.max(6, Math.round(cv.getLength() / 0.25)); let run = [], best = [];
    for (let i = 0; i <= n; i++) { const t = on(cv.getPointAt(i / n)); if (t.distance <= lim) run.push(t.point.clone()); else run = []; if (run.length > best.length) best = run; }
    for (let k = 0; k < 14; k++) best = smoothLine(best, 6).map((p) => on(p).point.clone()); return smoothLine(best, 1).map((p) => p.lerp(on(p).point, 0.7)); };
  const cord = (P, rad, col, mix) => { const n = P.length, RS = 9, pos = [], cl = [], idx = [], nr = [], N = P.map((p) => { const t = on(p); return nrm(p, t.faceIndex); }), T = V3(), B = V3(), c = new THREE.Color(), k = vc(col), e = new THREE.Color();
    for (let it = 0; it < 4; it++) N.forEach((v, i) => { if (i && i < n - 1) v.add(N[i - 1]).add(N[i + 1]).normalize(); });
    for (let i = 0; i < n; i++) { T.subVectors(P[Math.min(n - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(); const v = N[i].clone().addScaledVector(T, -N[i].dot(T)).normalize(); B.crossVectors(T, v); const f = on(P[i]).faceIndex; e.setRGB(0, 0, 0); for (let d = 0; d < 3; d++) { const w = CF[3 * f + d]; e.r += CO[3 * w] / 3; e.g += CO[3 * w + 1] / 3; e.b += CO[3 * w + 2] / 3; }
      const r = (typeof rad === 'function' ? rad(P[i]) : rad) * (0.15 + 0.85 * sm(0, 5, Math.min(i, n - 1 - i)));
      for (let j = 0; j < RS; j++) { const a = (j / (RS - 1) - 0.5) * Math.PI * 1.16, y = Math.cos(a) * 0.95, x = Math.sin(a) * 1.35, hN = 0.45 + 0.75 * Math.max(0, y), hB = Math.sin(a) * 0.75, hl = Math.hypot(hN, hB); pos.push(P[i].x + r * (v.x * y + B.x * x), P[i].y + r * (v.y * y + B.y * x), P[i].z + r * (v.z * y + B.z * x)); nr.push((v.x * hN + B.x * hB) / hl, (v.y * hN + B.y * hB) / hl, (v.z * hN + B.z * hB) / hl); c.copy(e).lerp(k, mix * sm(0.02, 0.6, y)); cl.push(c.r, c.g, c.b); } }
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < RS - 1; j++) { const a = i * RS + j, b = a + 1; idx.push(a, b, a + RS, b, b + RS, a + RS); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nr, 3)); G.setIndex(idx); return G; };
  const add = (k, ja, en, P, gs, w = '縦隔胸膜') => { const M = new THREE.Mesh(gs.length > 1 ? mergeGeometries(gs) : gs[0], tissue(0xffffff, 3, { vessel: 0.1, rough: 0.38, cc: 0.95, ccr: 0.1, side: THREE.DoubleSide, scale: 1.2 })); M.userData = { key: k, ja: `${w}越しに${ja}`, en: `${en} (under pleura)` }; res.push({ k, ja, P, mesh: M, u: { ja: M.userData.ja, en: M.userData.en } }); };
  const pts = (L) => L.map((p) => V3(p[0], p[1], p[2]));
  { const P = lay(pts(phrenicLines(TX.byId.peri.meshes[0].geometry)[R ? 0 : 1]).filter((p) => p.z > (R ? -39.6 : -38.2)), 2.4), side2 = (d) => smoothLine(P.map((p, i) => { const T = V3().subVectors(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]).normalize(), t = on(p), B = V3().crossVectors(T, nrm(p, t.faceIndex)); return on(p.clone().addScaledVector(B, d)).point.clone(); }), 3);
    add('phr', '横隔神経', 'Phrenic nerve', P, [cord(P, 0.115, VCOL.nerve, 0.95), cord(side2(0.24), 0.06, 0xa8323a, 0.62), cord(side2(-0.23), 0.07, 0x5a4a86, 0.55)]); }
  { const V = cMain(R ? 'vagR' : 'vagL', 2).filter((p) => p.z > -40.5 && p.z < (R ? -28.6 : -30.6)), P = lay(V, 2.1); if (P.length > 8) add('vag', '迷走神経', 'Vagus nerve', P, [cord(P, 0.13, VCOL.nerve, 0.9)]);
    if (!R) { const L = pts(rlnLines()[0]).slice(0, 4), v = P.reduce((b, p) => (p.distanceToSquared(L[0]) < b.distanceToSquared(L[0]) ? p : b)); L[0] = v; const Q = lay(L, 1.5); if (Q.length > 5) add('rln', '左反回神経', 'Left recurrent laryngeal nerve', Q, [cord(Q, 0.085, VCOL.nerve, 0.85)]); } }
  CT = BT; CF = F;      // 交感神経幹は肋骨の側の胸膜の下にもかかるので、面の全体を使う
  { const G = tPts(R ? 'symGR' : 'symGL'), P = lay(cMain(R ? 'symR' : 'symL').filter((p) => p.z > -39 && p.z < -12.5), 1.7), sw = (p) => { let d = 9; for (const v of G) d = Math.min(d, v.distanceToSquared(p)); return 0.1 + 0.09 * (1 - sm(0.3, 1.5, Math.sqrt(d))); };
    if (P.length > 8) add('sym', '交感神経幹', 'Sympathetic trunk', P, [cord(P, sw, VCOL.nerve, 0.8)], '壁側胸膜'); }
  const u0 = wall.mesh.userData.under; wall.mesh.userData.under = (h) => { if (h.point) for (const n of res) for (const p of n.P) if (p.distanceToSquared(h.point) < 0.07) return n.u; return u0(h); };      // 索のすぐそばも神経と読む
  return res;
}

function buildVats(side) {""")
rep("  const pickables = [wall.mesh, dia, ...lung.meshes];\n","  const NV = vNerves(side, wall), nv = (k, f) => { const n = NV.find((q) => q.k === k); return n ? n.P.reduce((b, p) => (f(p) < f(b) ? p : b)).clone() : null; }; grp.add(...NV.map((n) => n.mesh));\n  const pickables = [wall.mesh, dia, ...lung.meshes, ...NV.map((n) => n.mesh)];\n")
i=m.index("  { const ph = phrenicLines(TX.byId.peri.meshes[0].geometry)[side === 'r' ? 0 : 1]; const p = ph[Math.floor(ph.length * 0.55)];"); j=m.index('\n',i)
m=m[:i]+"  L('phr', '横隔神経', nv('phr', (p) => Math.abs(p.z + 27))); L('vag', '迷走神経', nv('vag', (p) => Math.abs(p.z + 36))); if (side === 'l') L('rln', '左反回神経', nv('rln', (p) => Math.abs(p.z + 32.6)));"+m[j:]
rep("  L('sym', '交感神経幹', near(atZ(cMain(side === 'r' ? 'symR' : 'symL'), -24)));","  L('sym', '交感神経幹', nv('sym', (p) => Math.abs(p.z + 24)));")
# 左の横隔神経（作図）：左鎖骨下動脈のすぐ外側・腹側を下り、大動脈弓の外側へ移る（v17 では動脈の 2cm 外側にあり、肺尖に食い込んでいた。lsca.x）
rep("const v = z < -34.5 ? atZ(cMain('lsca'), z) : atZ(cMain('aoArch'), z); pts.push(V3(Math.max(v.x, 1.5) + 2.0, v.y + 1.2, z)); }","const up = z < -34.5, v = up ? atZ(cMain('lsca'), z) : atZ(cMain('aoArch'), z); pts.push(V3(Math.max(v.x, 1.5) + (up ? 0.9 : 2.0), v.y + (up ? 1.5 : 1.2), z)); }")
# 肋骨と肋間の境のぎざつき
rep("smooth(fRib, 1, 1, 0.6); smooth(fGr, 1, 1, 0.6);","smooth(fRib, 1, 3, 0.45); smooth(fGr, 1, 3, 0.45);")
# 胸膜頂のふた：列ごとの色のまま縮めると扇形の色分けに見えたので、頂へ向かって平均の色に近づける
rep("C2.push(col[3 * t], col[3 * t + 1], col[3 * t + 2]); }\n    for (let t = 0; t < NT; t++) { const a = prev + t,","const g = f * f; for (let c = 0; c < 3; c++) C2.push(col[3 * t + c] * g + mc[c] * (1 - g)); }\n    for (let t = 0; t < NT; t++) { const a = prev + t,")
rep("C2.push(col[0], col[1], col[2]);","C2.push(...mc);")
rep("  ax /= NT; ay /= NT; az /= NT; const RK = 5; let prev = 0;","  ax /= NT; ay /= NT; az /= NT; const RK = 5, mc = [0, 1, 2].map((c) => { let a = 0; for (let t = 0; t < NT; t++) a += col[3 * t + c]; return a / NT; }); let prev = 0;")
rep("  // 面（すべての部分）＋胸膜頂のふた\n","  for (let r = 0; r < NZ; r++) { const wt = 1 - sm(-40.5, -37.5, pos0[3 * r * NT + 2]); if (wt <= 0) break; const o = 3 * r * NT, m = [0, 1, 2].map((c) => { let a = 0; for (let t = 0; t < NT; t++) a += col[o + 3 * t + c]; return a / NT; }); for (let t = 0; t < NT; t++) for (let c = 0; c < 3; c++) col[o + 3 * t + c] += (m[c] - col[o + 3 * t + c]) * wt * 0.85; }      // 胸膜頂へ向かって、色の差をなくす\n  // 面（すべての部分）＋胸膜頂のふた\n")
# 名前の指す点：決めた点が画面の外や陰にあるときは、同じ構造の見えている別の点を指す（腹腔と同じ扱い）
rep("  const lab = [], L = (k, ja, p) => { if (p) lab.push({ k, ja, p, m: null }); };","  const far16 = (P) => { const K = Math.min(220, P.length), Q = []; for (let i = 0; i < K; i++) Q.push(P[Math.floor((i + 0.5) / K * P.length)]); const D = Q.map(() => 1e9), R = []; let b = 0; for (let k = 0; k < Math.min(16, K); k++) { R.push(Q[b]); let c = 0; for (let i = 0; i < K; i++) { D[i] = Math.min(D[i], Q[i].distanceToSquared(Q[b])); if (D[i] > D[c]) c = i; } b = c; } return R; };\n  let AZ = null; const altS = { svc: '上大静脈', azy: '奇静脈', azv: '奇静脈', eso: '食道', trach: '気管', ivc: '下大静脈', arch: '大動脈弓', dao: '下行大動脈', lsca: '左鎖骨下動脈', peri: '心膜（下に心臓）', bcv: '腕頭静脈', pa: '肺動脈' };\n  const lab = [], L = (k, ja, p) => { let alt; if (k === 'azy') AZ = p; const c = NV.find((q) => q.k === k); if (c) alt = c.P.filter((_, i) => i % 5 === 2 && i > 4 && i < c.P.length - 4); else if (altS[k]) { const NT = wall.n / wall.NZ, id = wall.S.findIndex((q) => q.ja === altS[k]), A = [], A1 = [], on = (i) => wall.under[i] === id && wall.kind[i] === 2; for (let i = 0; i < wall.n; i++) { if (wall.under[i] !== id || wall.kind[i] !== 2) continue; const q = V3(wall.pos[3 * i], wall.pos[3 * i + 1], wall.pos[3 * i + 2]); if (AZ && k === 'azy' ? q.distanceTo(AZ) > 2 : AZ && k === 'azv' && q.distanceTo(AZ) < 3) continue; A.push(q); if ([-1, 1, -NT, NT, -NT - 1, -NT + 1, NT - 1, NT + 1].every((d) => on(i + d))) A1.push(q); }\n      const B = A1.length > 5 ? A1 : A; if (B.length > 4) { alt = far16(B); if (p) { const p0 = p; p = B.reduce((a, b) => (a.distanceToSquared(p0) <= b.distanceToSquared(p0) ? a : b)); } } }      // 膜の下の構造の境目を避け、まわりの頂点も同じ構造である所に名札の点を置く\n     if (p || alt) lab.push({ k, ja, p: p || alt[0], m: null, t: 0.45, alt: alt && (() => alt) }); };")
rep("  L('peri', '心膜', near(TX.heartC.clone().add(V3(s * 4, 1, 1))));","  L('peri', '心膜', near(TX.heartC.clone().add(V3(s * 4, 1, 1)))); L('bcv', side === 'r' ? '右腕頭静脈' : '左腕頭静脈', null); L('pa', side === 'r' ? '右肺動脈' : '左肺動脈', null);")
# 胸腔アトラスの壁側胸膜も、心膜・大血管の外側に張る
rep("const t0 = performance.now(), peri = pericardGeo(), pl = pleuraGeo();","const t0 = performance.now(), peri = pericardGeo(), pl = pleuraGeo({ peri });")
rep("    out.sides[side] = { pos: Float32Array.from(pos), NT, NZ,","    if (o.peri) vDrape(side, pos, NT, NZ, cost, o.peri);\n    out.sides[side] = { pos: Float32Array.from(pos), NT, NZ,")
rep("【作図】肋骨の内面と肺の縦隔面に沿わせて作った。","【作図】肋骨の内面、肺の縦隔面、心膜と大血管の外面に沿わせて作った。")
# 点の色で描いていた神経は除く
rep("const S = vStructs().filter((q) => !VSIDE[q.ja] || VSIDE[q.ja] === side)","const S = vStructs().filter((q) => (!VSIDE[q.ja] || VSIDE[q.ja] === side) && !/神経/.test(q.ja))")

# ---- 縦隔胸膜を、心膜・大血管の外側（胸腔の側）に張り直す ----
rep("/* ---- 胸壁と縦隔の膜（作図した壁側胸膜の格子を使う） ---- */","""/* ---- 縦隔胸膜を心膜・大血管の外側に張る ----
   壁側胸膜は肺の形から作図したもので、縦隔の側は心膜の内側を通っていた（左で最大 5cm、右で約 1cm）。胸腔の側から見た心膜の外形と大血管の太さに合わせて、膜を外側へ押し出す */
function vDrape(side, pos, NT, NZ, cost, peri) {
  const s = side === 'r' ? -1 : 1, n = NT * NZ, BV = (g) => treeNow(g) || (g.computeBoundsTree(), g.boundsTree), PB = BV(peri || TX.byId.peri.meshes[0].geometry), ray = new THREE.Ray(), q = V3();
  // 心膜の外形：前後・高さ 0.25cm ごとに、胸腔の側から見たいちばん外の位置
  const D = 0.25, y0 = -5, z0 = -34, NY = 61, NH = 65; let G = new Float32Array(NY * NH).fill(-99);
  for (let j = 0; j < NH; j++) for (let i = 0; i < NY; i++) { ray.origin.set(s * 25, y0 + i * D, z0 + j * D); ray.direction.set(-s, 0, 0); const h = PB.raycastFirst(ray, THREE.DoubleSide); if (h && h.point.x * s > -6) G[j * NY + i] = h.point.x * s; }
  for (let j = NH - 1; j > 0; j--) if (z0 + j * D > -22) for (let i = 0; i < NY; i++) { let k = j; while (k > 0 && z0 + k * D > -22.2) k--; G[j * NY + i] = Math.max(G[j * NY + i], G[k * NY + i]); }      // 横隔膜に接する下端は、欠けのない高さの形を下へ延ばす
  for (let it = 0; it < 4; it++) { const B = G.slice(); for (let j = 0; j < NH; j++) for (let i = 0; i < NY; i++) { if (B[j * NY + i] < -90) continue; let a = 0, w = 0; for (let c = -1; c <= 1; c++) for (let d = -1; d <= 1; d++) { const u = i + c, v = j + d; if (u < 0 || v < 0 || u >= NY || v >= NH || B[v * NY + u] < -90) continue; a += B[v * NY + u]; w++; } G[j * NY + i] = a / w; } }
  const lat = (y, z) => { const u = (y - y0) / D, v = (z - z0) / D, i = Math.floor(u), j = Math.floor(v); if (i < 0 || j < 0 || i >= NY - 1 || j >= NH - 1) return -99; const f = u - i, g = v - j, a = G[j * NY + i], b = G[j * NY + i + 1], c = G[(j + 1) * NY + i], d = G[(j + 1) * NY + i + 1]; if (a < -90 && b < -90 && c < -90 && d < -90) return -99; const m = Math.max(a, b, c, d), x = (t) => (t < -90 ? m - 1.2 : t); return (x(a) * (1 - f) + x(b) * f) * (1 - g) + (x(c) * (1 - f) + x(d) * f) * g; };
  // 胸壁（同じ高さの輪の、いちばん外側）
  const base = pos.slice(), wallX = (r, y) => { let m = -99; for (let t = 0; t < NT; t++) { const a = 3 * (r * NT + t), b = 3 * (r * NT + (t + 1) % NT), ya = base[a + 1], yb = base[b + 1]; if ((ya - y) * (yb - y) > 0 || ya === yb) continue; m = Math.max(m, s * (base[a] + (base[b] - base[a]) * (y - ya) / (yb - ya))); } return m; };
  // 大血管：中心線と半径
  const VP = []; for (const [k, m] of side === 'r' ? [['svc', 0.1], ['rbcv', 0], ['azy', 0.06]] : [['aoArch', 0.12], ['aoThor', 0.1], ['lsca', 0.08]]) for (const L of cLines(k)) for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], c = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.3)); for (let e = 0; e < c; e++) { const f = e / c; VP.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, (a[3] ?? 0.2) + ((b[3] ?? 0.2) - (a[3] ?? 0.2)) * f + m]); } }
  const med = new Uint8Array(n), mv = new Uint8Array(n); for (let i = 0; i < n; i++) med[i] = cost[i % NT] < 0.72 ? 1 : 0;
  const NB = new Array(n); for (let i = 0; i < n; i++) { if (!med[i]) continue; const L = []; for (const v of VP) if ((pos[3 * i] - v[0]) ** 2 + (pos[3 * i + 1] - v[1]) ** 2 + (pos[3 * i + 2] - v[2]) ** 2 < 16) L.push(v); NB[i] = L; }
  const cap = new Float32Array(n).fill(99); for (let i = 0; i < n; i++) if (med[i]) cap[i] = wallX((i / NT) | 0, pos[3 * i + 1]) - 0.25;
  const put = (i, it) => { const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]; let X = s * x;
    const g = lat(y, z); if (g > -90 && X < g + 0.2) X = g + 0.2;
    const r = (i / NT) | 0, t = i % NT, a = 3 * (r * NT + (t + 1) % NT), b = 3 * (r * NT + (t + NT - 1) % NT), c = 3 * (Math.min(NZ - 1, r + 1) * NT + t), d = 3 * (Math.max(0, r - 1) * NT + t);
    let ux = pos[a] - pos[b], uy = pos[a + 1] - pos[b + 1], uz = pos[a + 2] - pos[b + 2], vx = pos[c] - pos[d], vy = pos[c + 1] - pos[d + 1], vz = pos[c + 2] - pos[d + 2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1; if (nx * s < 0) l = -l; nx = nx / l * 0.4 + s * 0.6; ny = ny / l * 0.4; nz = nz / l * 0.4; l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    let T = 0; for (const v of NB[i]) { const dx = s * X - v[0], dy = y - v[1], dz = z - v[2], e = dx * nx + dy * ny + dz * nz, d2 = dx * dx + dy * dy + dz * dz, c2 = d2 - v[3] * v[3]; if (d2 > 9 || (c2 >= 0 && e >= 0)) continue; const q2 = e * e - c2; if (q2 <= 0) continue; const tt = Math.sqrt(q2) - e; if (tt > T) T = tt; } T = Math.min(T, 1.8) * sm(-39.5, -36, z);
    X += T * nx * s; X = Math.min(X, Math.max(cap[i], s * base[3 * i])); if (Math.abs(X - s * x) > 1e-3 || T > 0) mv[i] = 1; pos[3 * i] = s * X; pos[3 * i + 1] = y + T * ny; pos[3 * i + 2] = z + (r > 2 ? T * nz : 0); };
  for (let i = 0; i < n; i++) if (med[i]) put(i, 0);
  { const B = mv.slice(); for (let k = 0; k < 4; k++) { const C = B.slice(); for (let i = 0; i < n; i++) { if (C[i]) continue; const r = (i / NT) | 0, t = i % NT; if (C[r * NT + (t + 1) % NT] || C[r * NT + (t + NT - 1) % NT] || C[Math.min(NZ - 1, r + 1) * NT + t] || C[Math.max(0, r - 1) * NT + t]) B[i] = 1; } } for (let i = 0; i < n; i++) mv[i] = B[i] && med[i]; }
  for (let it = 0; it < 14; it++) { const B = pos.slice(); for (let i = 0; i < n; i++) { if (!mv[i]) continue; const r = (i / NT) | 0, t = i % NT; if (r < 1 || r > NZ - 2) continue; for (let c = 0; c < 3; c++) pos[3 * i + c] = B[3 * i + c] * 0.4 + (B[3 * (r * NT + (t + 1) % NT) + c] + B[3 * (r * NT + (t + NT - 1) % NT) + c] + B[3 * (i + NT) + c] + B[3 * (i - NT) + c]) * 0.15; } if (it < 13) for (let i = 0; i < n; i++) if (mv[i]) put(i, it + 1); }
  // 肺が心膜に食い込まないよう、外側へ逃がす（厚みと順序は保つ）
  const lung = (p) => { const g = lat(p.y, p.z); if (g < -90) return p; const u = s * p.x - (g + 0.3), k = 0.7; p.x = s * (g + 0.3 + (u > 12 ? u : k * Math.log(1 + Math.exp(u / k)))); return p; };
  return { lat, lung, moved: mv };
}

/* ---- 胸壁と縦隔の膜（作図した壁側胸膜の格子を使う） ---- */""")
# 下縁を横隔膜まで延ばし、ならしたあとに押し出す
rep("  { const z0 = pos.filter((_, j) => j % 3 === 2); smooth(pos, 3, 14); for (let i = 0; i < n; i++) if ((i / NT | 0) === 0) pos[3 * i + 2] = z0[i]; }   // 胸膜頂の縁は高さを保つ","""  // 縦隔の側の下縁を、横隔膜の下まで延ばす（v17 では、心膜の下に面のない所があり、黒く抜けていた）
  for (let t = 0; t < NT; t++) { let e = NZ - 1; while (e > 0 && pos[3 * ((e - 1) * NT + t) + 2] > pos[3 * (e * NT + t) + 2] - 1e-4) e--; const i0 = 3 * (e * NT + t), zl = pos[i0 + 2]; for (let r = e + 1; r < NZ; r++) { const i = 3 * (r * NT + t); pos[i] = pos[i0]; pos[i + 1] = pos[i0 + 1]; pos[i + 2] = Math.max(zl, Math.min(cost[t] > 0.62 ? zl + 1.8 : Math.max(-16.5, zl + 1.2), zl + (r - e) * 0.3)); } }
  { const z0 = pos.filter((_, j) => j % 3 === 2); smooth(pos, 3, 14); for (let i = 0; i < n; i++) if ((i / NT | 0) === 0) pos[3 * i + 2] = z0[i]; }   // 胸膜頂の縁は高さを保つ
  for (let r = 0; r < NZ; r++) { const wt = 1 - sm(-36.5, -31.5, pos[3 * r * NT + 2]); if (wt <= 0) break;            // 胸膜頂の近くの縦ひだ：輪に沿って弧の長さでならす（点の間隔が狭いので、隣の点との平均では消えない）
    for (let it = 0; it < 2; it++) { const o = 3 * r * NT, Q = pos.slice(o, o + 3 * NT), L = new Float32Array(NT + 1); for (let t = 0; t < NT; t++) { const u = (t + 1) % NT; L[t + 1] = L[t] + Math.hypot(Q[3 * u] - Q[3 * t], Q[3 * u + 1] - Q[3 * t + 1]); } const T = L[NT], sg = Math.min(0.75, T * 0.05);
      for (let t = 0; t < NT; t++) { let a = 0, b = 0, w = 0; for (let d = -48; d <= 48; d++) { const u = (t + d + 2 * NT) % NT; let e = L[u] - L[t]; if (e > T / 2) e -= T; if (e < -T / 2) e += T; if (Math.abs(e) > 3 * sg) continue; const g = Math.exp(-e * e / (2 * sg * sg)) * (L[u + 1] - (u ? L[u - 1] : L[NT - 1] - T)) / 2; a += Q[3 * u] * g; b += Q[3 * u + 1] * g; w += g; } if (w > 0) { pos[o + 3 * t] += (a / w - Q[3 * t]) * wt; pos[o + 3 * t + 1] += (b / w - Q[3 * t + 1]) * wt; } } } }
  const pos0 = pos.slice(), DR = vDrape(side, pos, NT, NZ, cost);""")
rep("const bump = w * fRib[i] * 0.16 + (1 - w) * fSv[i] * 0.3;","const bump = w * fRib[i] * 0.16;")
rep("  return { mesh: m, S, kind, under, pos, n, NZ };","  return { mesh: m, S, kind, under, pos, pos0, DR, n, NZ };")
rep("NZ = wall.NZ, W2 = wall.pos, s = side === 'r' ? -1 : 1, Hc = lung.hilum;","NZ = wall.NZ, W2 = wall.pos0, s = side === 'r' ? -1 : 1, Hc = lung.hilum;")
# 肺：もとの位置も含めて、心膜の外側に収める
rep("    if (r > R) { p.x = cx + dx / r * R; p.y = cy + dy / r * R; }\n    return p; };","    if (r > R) { p.x = cx + dx / r * R; p.y = cy + dy / r * R; }\n    return wall.DR.lung(p); };")
rep("    const B = m.userData.base, n = B.length / 3;\n","    const B = m.userData.base, n = B.length / 3; for (let i = 0; i < n; i++) { p.set(B[3 * i], B[3 * i + 1], B[3 * i + 2]); wall.DR.lung(p); B[3 * i] = p.x; }\n    m.geometry.attributes.position.array.set(B); m.geometry.attributes.position.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere(); m.geometry.computeBoundingBox(); treeNow(m.geometry)?.refit();\n")
# 名前の位置を決める前に、肺を心膜の外側へ収める
rep("  const lr = vRetract(side, wall, dia, lung);\n","")
rep("  for (const m of pickables) m.geometry.computeBoundsTree();\n","  for (const m of pickables) m.geometry.computeBoundsTree();\n  const lr = vRetract(side, wall, dia, lung);\n")
# 胸膜の下縁のうち、真上にも真下にも横隔膜がない所（右の脊柱のわき）を閉じる
rep("  for (const m of pickables) m.geometry.computeBoundsTree();\n  const lr = vRetract(","  dia.geometry.computeBoundsTree(); vClose(wall, dia, side === 'r' ? -1 : 1);\n  for (const m of pickables) if (m !== dia) m.geometry.computeBoundsTree();\n  const lr = vRetract(")
rep("function vDiaph(side) {","""/* 胸膜の下縁のうち、真上にも真下にも横隔膜がない列（右の脊柱のわきの 11 列）を、横隔膜の面の少し裏まで延ばす。残しておくと、横隔膜との間に幅 1cm ほどのすき間があく */
function vClose(wall, dia, sd) {
  const g = wall.mesh.geometry, P = g.attributes.position, tr = dia.geometry.boundsTree, NT = wall.n / wall.NZ, ray = new THREE.Ray(), p = V3(), q = V3(), a = V3(), b = V3(), q0 = V3(sd * 0.75, 0.65, 0).normalize(); let c = 0;      // 外側・腹側へ向かう向き（この高さの横隔膜の背側の面に垂直）
  for (let t = 0; t < NT; t++) { p.fromBufferAttribute(P, (wall.NZ - 1) * NT + t); if (p.z < -24) continue; ray.origin.set(p.x, p.y, -60); ray.direction.set(0, 0, 1); if (tr.raycastFirst(ray, THREE.DoubleSide)) continue;
    ray.origin.copy(p); ray.direction.copy(q0); const h = tr.raycastFirst(ray, THREE.DoubleSide); if (!h || h.distance > 2) continue; q.copy(q0).multiplyScalar(h.distance + 0.25); a.copy(p); c++;
    for (let r = wall.NZ - 1, s = 0; r >= 0 && s < 0.8; r--) { const i = r * NT + t; b.fromBufferAttribute(P, i); s += a.distanceTo(b); a.copy(b); const w = 1 - sm(0, 0.8, s); P.setXYZ(i, b.x + q.x * w, b.y + q.y * w, b.z + q.z * w); } }
  if (c) { P.needsUpdate = true; g.computeVertexNormals(); }
}
function vDiaph(side) {""")
open(S+'main.js','w',encoding='utf-8').write(m)
