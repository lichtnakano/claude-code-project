import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; W=ROOT; m=open(S+'main.js',encoding='utf-8').read(); h=open(S+'head.html',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:90]); m=m.replace(a,b)
# ---- 前腹壁：鼠径靱帯・恥骨に固定された所からの立ち上がり ----
rep("function wallTop(x, z) {","function wallTop0(x, z) {")
rep("""  return yc + bt * Math.pow(1 - Math.pow(u, NE), 1 / NE);
}

for (const [k, o] of Object.entries(ORG)) {""","""  return yc + bt * Math.pow(1 - Math.pow(u, NE), 1 / NE);
}
/* 気腹で持ち上がるのは筋の部分だけで、鼠径靱帯と恥骨の上縁は骨に固定されている。そこからの距離に応じて立ち上がる面と、
   上の腹壁の面とを、なめらかに低い方へつなぐ（V16 までは鼠径部まで一律に持ち上げていて、精管・精巣動静脈が柱のように引き伸ばされていた） */
const LIG = [[13.4, 6.6, 4.9], [12.4, 8.7, 4.8], [10.8, 10.6, 4.7], [9, 12.45, 4.6], [7.15, 14.35, 4.55], [5.4, 16.15, 4.5], [3.8, 17.65, 4.4], [2.2, 18.6, 4.3], [1, 18.95, 4.2], [0, 19, 4.2]];
const WTG = { x0: -14, z0: 0.5, d: 0.25, nx: 113, nz: 87, Y: null };
{
  const { x0, z0, d, nx, nz } = WTG, Y = WTG.Y = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = x0 + i * d, ax = Math.abs(x), z = z0 + j * d; let b = 1e9, sg = 1, yl = 0;
    for (let q = 0; q < LIG.length - 1; q++) { const A = LIG[q], B = LIG[q + 1], dx = B[0] - A[0], dz = B[1] - A[1], t = clamp(((ax - A[0]) * dx + (z - A[1]) * dz) / (dx * dx + dz * dz), 0, 1), ex = ax - A[0] - dx * t, ez = z - A[1] - dz * t, e = Math.hypot(ex, ez);
      if (e < b) { b = e; sg = ex * dz - ez * dx < 0 ? 1 : -1; yl = A[2] + (B[2] - A[2]) * t; } }
    const g = yl + (sg > 0 ? 1.02 * b + 0.012 * b * b : -0.9 * b), w = wallTop0(x, z), h = clamp(0.5 + 0.5 * (g - w) / 1.6, 0, 1); Y[j * nx + i] = g * (1 - h) + w * h - 1.6 * h * (1 - h); }
}
function wallTop(x, z) {
  if (z <= WTG.z0) return wallTop0(x, z);
  const { x0, z0, d, nx, nz, Y } = WTG, fi = clamp((x - x0) / d, 0, nx - 1.001), fj = clamp((z - z0) / d, 0, nz - 1.001), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j, k = j * nx + i;
  return (Y[k] * (1 - a) + Y[k + 1] * a) * (1 - b) + (Y[k + nx] * (1 - a) + Y[k + nx + 1] * a) * b;
}

for (const [k, o] of Object.entries(ORG)) {""")
rep("top0 = wallTop(x, z) - liftAt(z)","top0 = wallTop0(x, z) - liftAt(z)")
# ---- 腹壁・後腹膜の土台は V16 の式のまま作り、尾側は骨盤の面に替える ----
i=m.index("function wallBot(x, z) {"); j=m.index("/* ---- 体位：小腸と大網は重力で低い側へ寄る ---- */"); seg=m[i:j]; assert seg.count("wallTop(")==1; m=m[:i]+seg.replace("wallTop(","wallTop0(")+m[j:]
i=m.index("const wallMat = tissue("); j=m.index("{ // 後腹膜の膜（高さの格子から面を作る）"); seg=m[i:j]; assert seg.count("wallTop(")==2; m=m[:i]+seg.replace("wallTop(","wallTop0(")+m[j:]
rep("const solids = [...pickables];\n","const solids = [...pickables];\n"+open(W+'pel.js',encoding='utf-8').read()+open(W+'sig.js',encoding='utf-8').read())
rep("ext.add(new THREE.Mesh(wall.geometry,","ext.add(new THREE.Mesh(PEL.wallFull,")
rep("wall: 0.5, ret: 0.55, si: 0.42 };","wall: 0.5, pv: 0.5, ret: 0.55, si: 0.42 };")
rep("RET.mesh.visible = !RET.mesh.userData.off; }","RET.mesh.visible = !RET.mesh.userData.off; PEL.grp.visible = true; }")
rep("RET.mesh.visible = false;      // 小窓","RET.mesh.visible = PEL.grp.visible = false;      // 小窓")
rep("const cols = ['colA', 'colT', 'colD', 'colS', 'colS2']","const cols = ['colA', 'colT', 'colD']")
rep("L[3 * i + 2] / 100), 2); if (r) S.push(r); }","L[3 * i + 2] / 100), 2); if (r && !(L[3 * i] > 400 && L[3 * i + 2] > 600)) S.push(r); }")
rep("updateSI(dt); const p1 = performance.now();","updateSI(dt); updateSig(dt); PEL.UT.step(dt); const p1 = performance.now();")
rep("SI.dirty = true; siT = 0; updateSI(0);","SI.dirty = true; siT = 0; updateSI(0); updateSig(0); PEL.UT.step(9);")
rep("const settled = () => !SI.dirty &&","const settled = () => !SI.dirty && !SIG.dirty && SIG.a === (SI.retract || AP.on ? 1 : 0) && PEL.UT.a >= 1 &&")
rep("IT('S状結腸', [byKey('colS'), byKey('colS2')],","IT('S状結腸（腹膜垂を含む）', [SIG.mesh, SIG.fat],")
rep("IT('虫垂間膜', [byKey('mapp')], { st: { ap: 1 } })]],","IT('虫垂間膜', [byKey('mapp')], { st: { ap: 1 } }), IT('S状結腸間膜', [SIG.meso], { st: { pose: 1, om: 1, si: 1 } })]],")
rep("K('colS', 'colS2'),","[SIG.mesh, SIG.fat],")
rep("wall: 0.5, pv: 0.5,","wall: 0.5, pv: 0.5, sig: 0.42, epi: 0.84, msig: 0.8,")
rep("9: 0.4 };","9: 0.4, 11: 0.42 };")
rep("const om = o.om ? '#define OMEN\\nvarying vec2 vOm;\\n' : '';","const om = (o.om ? '#define OMEN\\nvarying vec2 vOm;\\n' : '') + (o.om ? '' : '#define KIND\\nvarying vec3 vK;\\n');")
rep("(o.om ? 'attribute vec2 aOm;\\n' : '') + om","(o.om ? 'attribute vec2 aOm;\\n' : '') + (o.om ? '' : 'attribute vec3 aK;\\n') + om")
rep("(o.om ? '\\nvOm = aOm;' : '')","(o.om ? '\\nvOm = aOm;' : '') + (o.om ? '' : '\\nvK = aK;')")
rep("        else if (t == 10.0) { // 肺","""        #ifdef KIND
        else if (t == 11.0) { // 骨盤の腹膜：薄い膜の下に、黄色い脂肪の小葉、前腹壁の筋・腱膜の線維、毛細血管が透ける
          vec3 w3 = vec3(fbm(P * 0.8 + 1.0), fbm(P * 0.8 + 5.0), fbm(P * 0.8 + 9.0)); vec3 v = vor3(P * 1.7 + 1.1 * w3); vec2 u = vor(P * 4.4 + 1.6 * w3);
          float cell = smoothstep(0.0, 0.3, v.y - v.x), sub = smoothstep(0.0, 0.22, u.y - u.x), pat = smoothstep(0.38, 0.66, fbm(P * 0.5 + 5.0)), f = vK.x * (0.3 + 0.7 * pat);
          c = mix(c, mix(vec3(0.80, 0.47, 0.17), vec3(0.86, 0.60, 0.30), v.z) * (0.78 + 0.16 * cell + 0.1 * sub), 0.8 * f * (0.35 + 0.65 * cell));
          c = mix(c, vec3(0.84, 0.62, 0.52), 0.32 * f * (1.0 - cell));
          float q = P.z + 0.34 * abs(P.x) + 0.24 * w3.x, s1 = vn(vec3(q * 5.6, P.x * 0.5, P.y * 0.5)), s2 = vn(vec3(q * 17.0, P.x * 1.1 + 7.0, P.y * 1.1)), st = smoothstep(0.47, 0.68, 0.58 * s1 + 0.42 * s2);
          c = mix(c, c * vec3(0.92, 0.66, 0.62), 0.45 * vK.y * smoothstep(0.55, 0.2, s1)); c = mix(c, vec3(0.90, 0.74, 0.68), 0.4 * vK.y * st * (0.45 + 0.9 * n1));
          vec2 r = vor(P * 2.7 + 1.9 * w3); float net = (1.0 - smoothstep(0.0, 0.05, r.y - r.x)) * smoothstep(0.42, 0.62, fbm(P * 1.0 + 23.0));
          c = mix(c, c * vec3(0.78, 0.36, 0.34), 0.55 * vK.z * net * smoothstep(0.3, 0.6, fbm(P * 4.0 + 7.0)));
          c *= 0.92 + 0.16 * (n1 - 0.5) + 0.08 * (n2 - 0.5); c = mix(c, c * vec3(0.9, 0.62, 0.6), 0.3 * smoothstep(0.58, 0.8, fbm(P * 0.42 + 41.0))); }
        #endif
        else if (t == 10.0) { // 肺""")
rep("vessel(P, t == 3.0 ? 0.55","vessel(P, t == 3.0 || t == 11.0 ? 0.55")
rep("normal = normalize(normal - uB * (uT == 2.0 ? 0.072 : 0.06) / sq * sgrad(hB, normal, -vViewPosition)); }","normal = normalize(normal - uB * (uT == 2.0 ? 0.072 : uT == 11.0 ? 0.085 : 0.06) / sq * sgrad(hB, normal, -vViewPosition)); }")
rep("function applyState(q) {","function applyState(q) { setPelvis(q.sex ?? PEL.sex, q.win ?? '', q.ut ?? 0, true);")
rep("const stName = (q) =>","""/* 骨盤：性別、視野の展開（s 骨盤側壁 t 鼠径部 p 岬角）、子宮の位置（0 自然 1 挙上 2 後方へ） */
const PWIN = { s: ['骨盤側壁の展開', '右の骨盤側壁の腹膜を開いた：尿管の上を子宮動脈が越える'], t: ['鼠径部の腹膜前腔の展開', '右鼠径部の腹膜を切開して剥離した（TAPP の視野）'], p: ['岬角の展開', '岬角の前の腹膜を開いた：右の総腸骨動脈と左の総腸骨静脈の間'] };
function setPelvis(sex, win = '', ut = 0, quiet) {
  if ((win === 's' && sex !== 'f') || (win === 't' && sex !== 'm') || !PWIN[win]) win = ''; if (sex !== 'f' || win) ut = 0;
  const U = PEL.UT, was = [PEL.sex, PEL.win, PEL.ut]; if (was[0] === sex && was[1] === (ut === 2 ? 'r' : win) && was[2] === ut) return;
  const e = ut === 1 ? 1 : 0; PEL.ut = ut; if (U.to !== e) { U.from = U.w; U.to = e; U.a = sex === 'f' && was[0] === 'f' && was[1] === '' && ut !== 2 && !win ? 0 : 0.999; } PEL.set(sex, ut === 2 ? 'r' : win);
  if (!quiet) toast(was[0] !== sex ? (sex === 'f' ? '女性の骨盤に切り替えた（子宮・卵管・卵巣）' : '男性の骨盤に切り替えた（精管・精巣動静脈）') : win ? PWIN[win][1] : was[1] && was[1] !== 'r' && !ut ? '腹膜を開く前の状態に戻した' : ['子宮を自然な位置に戻した', '子宮を腹側・頭側へ挙上した：ダグラス窩と仙骨子宮靱帯が見える', '子宮を後方へ倒した：膀胱子宮窩と子宮の前面が見える'][ut]);
  syncBar();
}
const stName = (q) =>""")
rep("""        if (dot(normal, normalize(vViewPosition)) < -0.2) { normal = -normal; nonPerturbedNormal = normal; }
        #endif`)""","""        if (dot(normal, normalize(vViewPosition)) < -0.2) { normal = -normal; nonPerturbedNormal = normal; }
        #endif
        { vec3 Vw = normalize(vViewPosition); float nv = dot(normal, Vw); if (nv < 0.12) { normal = normalize(normal + Vw * (0.12 - nv)); nonPerturbedNormal = normal; } }   // 輪郭の画素で、なめらかな法線が裏を向いて黒い縁取りになるのを防ぐ`)""")
rep("uSmear: { value: 0 },","uSmear: { value: 0 }, uCut: { value: 0 },")
rep("      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);\n    }`,\n});\ncomposer.addPass(new OutputPass());","      gl_FragColor = vec4(clamp(col, 0.0, 1.0) * (1.0 - uCut), 1.0);\n    }`,\n});\ncomposer.addPass(new OutputPass());")
rep("uniform float uTime, uSmear, uAspect;","uniform float uTime, uSmear, uAspect, uCut;")
rep("  LapCam.uniforms.uTime.value = t;","  PEL.cut = Math.max(0, PEL.cut - dt / 0.55); LapCam.uniforms.uCut.value = sm(0, 1, PEL.cut);\n  LapCam.uniforms.uTime.value = t;")
rep("for (const m of new Set([...pickables, ...solids])) if (m.geometry && !m.geometry.boundsTree) m.geometry.computeBoundsTree();","for (const m of new Set([...pickables, ...solids])) if (m.geometry && !m.geometry.boundsTree) m.geometry.computeBoundsTree();\nPEL.ready = true;")
# ---- 骨盤を見るとき（頭低位で小腸をよける）は、虫垂も盲腸の根部を軸に頭側へよける ----
rep("    AP.base = V3().fromArray(","""    for (const q of AP.list) { const n = q.p0.length / 3, b = V3().fromArray(GB.by.app.p0, 0), p2 = new Float32Array(q.p0.length), v = V3(), c = V3(), tube = q === GB.by.app, HM = 0.7;
      const mv = (x0, z0) => { const dx = x0 - b.x, dz = z0 - b.z, a = 1.35 * sm(0.2, 2.8, Math.hypot(dx, dz)), cs = Math.cos(a), sn = Math.sin(a); return [b.x + dx * cs + dz * sn, b.z - dx * sn + dz * cs]; };
      if (tube) { const NR = Math.floor(n / 14), hy = []; for (let i = 0; i < NR; i++) { c.set(0, 0, 0); for (let j = 0; j < 14; j++) c.add(v.fromArray(q.p0, 3 * (14 * i + j))); c.multiplyScalar(1 / 14); const [x, z] = mv(c.x, c.z), h = c.y - RET.y(c.x, c.z); hy.push(RET.y(x, z) + (h < HM ? h : HM + 0.1 * Math.min(1, h - HM)) - c.y); }      // 骨盤の上に出ていた先のほうも、よけた先では後腹膜の上に寝かせる
        for (let k = 0; k < 8; k++) for (let i = 1; i < NR - 1; i++) hy[i] = 0.25 * hy[i - 1] + 0.5 * hy[i] + 0.25 * hy[i + 1];
        for (let k = 0; k < n; k++) { v.fromArray(q.p0, 3 * k); const [x, z] = mv(v.x, v.z); p2[3 * k] = x; p2[3 * k + 2] = z; p2[3 * k + 1] = Math.max(v.y + hy[Math.min(NR - 1, Math.floor(k / 14))], RET.y(x, z) + 0.05); } }
      else for (let k = 0; k < n; k++) { v.fromArray(q.p0, 3 * k); const [x, z] = mv(v.x, v.z), h = v.y - RET.y(v.x, v.z); p2[3 * k] = x; p2[3 * k + 2] = z; p2[3 * k + 1] = RET.y(x, z) + Math.max(0.1, h < HM ? h : HM + 0.1 * Math.min(1, h - HM)); }
      q.p2 = p2; q.n2 = nrm(q.m.geometry, p2); }
    AP.base = V3().fromArray(""")
rep("""function updateAP(dt) {
  const ta = AP.on ? 1 : 0; if (AP.a === ta && !AP.dirty) return;
  AP.a = ta ? Math.min(1, AP.a + dt / 1.5) : Math.max(0, AP.a - dt / 1.1); AP.e = sm(0.2, 1, AP.a); AP.dirty = false;
  for (const r of AP.list) gbPut(r, AP.e);""","""const apTo = () => (SI.retract && pose === 1 && !AP.on ? 1 : 0);
function apPut(r, e, e2) { const g = r.m.geometry; nextAttrs(g); const P = g.attributes.position, N = g.attributes.normal, p = P.array, n = N.array, { p0, p1, p2, n0, n1, n2 } = r;
  for (let i = 0, l = p.length; i < l; i++) { p[i] = p0[i] + (p1[i] - p0[i]) * e + (p2[i] - p0[i]) * e2; n[i] = n0[i] + (n1[i] - n0[i]) * e + (n2[i] - n0[i]) * e2; } P.needsUpdate = N.needsUpdate = true; if (r.c0) gbCol(r, e); }
function updateAP(dt) {
  const ta = AP.on ? 1 : 0, tb = apTo(); if (AP.a === ta && AP.b === tb && !AP.dirty) return;
  AP.a = ta ? Math.min(1, AP.a + dt / 1.5) : Math.max(0, AP.a - dt / 1.1); AP.b = tb ? Math.min(1, AP.b + dt / 1.5) : Math.max(0, AP.b - dt / 1.1); AP.e = sm(0.2, 1, AP.a); AP.dirty = false;
  for (const r of AP.list) apPut(r, AP.e, sm(0, 1, AP.b));""")
rep("  if (AP.a === ta) gbDone(AP.list);","  if (AP.a === ta && AP.b === tb) gbDone(AP.list);")
rep("const AP = { on: false, a: 0, e: 0,","const AP = { on: false, a: 0, b: 0, e: 0,")
rep("AP.a = AP.on ? 1 : 0; AP.dirty = true; updateAP(0);","AP.a = AP.on ? 1 : 0; AP.b = apTo(); AP.dirty = true; updateAP(0);")
rep("AP.a === (AP.on ? 1 : 0) &&","AP.a === (AP.on ? 1 : 0) && AP.b === apTo() &&")
rep("  if (r.c0) { const C = g.attributes.color, c = C.array,","  if (r.c0) gbCol(r, e);\n}\nfunction gbCol(r, e) {\n  { const g = r.m.geometry, C = g.attributes.color, c = C.array,")
rep("AP.prev = null; AP.a = 0; AP.dirty = true;","AP.prev = null; AP.a = AP.b = 0; AP.dirty = true;")
rep("  AGC.meas = s / n; AGC.clip = clip / n;","  for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * Math.PI * 2; gl.readPixels(Math.round(W0 / 2 + Math.cos(a) * 0.4 * H0), Math.round(H0 / 2 + Math.sin(a) * 0.38 * H0), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (Math.max(px[0], px[1], px[2]) > 250) clip++; }      // 周辺（AGC.rim）の白飛びも数える\n  AGC.meas = s / n; AGC.clip = clip / (n + 8);")
rep("window.__lv = { GB,","window.__lv = { PEL, SIG, GB,")
open(S+'main.js','w',encoding='utf-8').write(m); print('p3 ok',len(m))
