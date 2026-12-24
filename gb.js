/* ================= 胆嚢の挙上と Calot 三角の剥離（腹腔鏡下胆嚢摘出術の視野） =================
   0 ふだんの位置　1 挙上：助手の鉗子で胆嚢底部を頭側へ、術者の鉗子で漏斗部を右・尾側へ牽引し、体位を頭高位＋左下にする
   2 剥離後：Calot 三角の脂肪と腹膜を除き、頸部を胆嚢板から離した状態（胆嚢に入るのは胆嚢管と胆嚢動脈の2本だけ）
   肝・胆嚢・腸・大網の動きは下の変位の場で決める（tools/field.py と同じ式）。Calot 三角の構造は、挙上前と挙上後の2つの形（p, q）を持つ。 */
const visOf = (m) => { m.userData.off = !!(m.userData.io || m.userData.so); m.visible = !m.userData.off; };   // io：一覧で隠した　so：いまの段階では見えない
const GBF = (() => {
  const CY = 4.2, CZ = -13.4, SN = Math.sin(44 * Math.PI / 180), CS = Math.cos(44 * Math.PI / 180), pos = (v) => 0.5 * (v + Math.sqrt(v * v + 1)), P0 = pos(0);
  const A = V3(-3.05, 3.9, -11.9), B = V3(-5.2, 7.7, -8.0), AB = B.clone().sub(A), L2 = AB.lengthSq(), TR = V3(-1.35, 0.2, 1.25);
  const f = {
    s: (p) => clamp(((p.x - A.x) * AB.x + (p.y - A.y) * AB.y + (p.z - A.z) * AB.z) / L2, -0.3, 1.2),   // 胆嚢の長軸：頸部 0 → 底部 1
    // 肝：肝門の高さを軸に、下縁ほど頭側・腹側へ起こす。左葉外側・背側・横隔膜の近くは動かない
    liver: (p) => {
      const w = sm(5.5, -1.5, p.x) * (0.15 + 0.85 * sm(-13.5, -8, p.x)) * sm(-1.5, 4.5, p.y) * sm(-21.5, -13, p.z), dy = p.y - CY, dz = p.z - CZ;
      p.z += w * (-dy * SN - dz * (1 - CS)); p.y += w * (pos(dz) - P0) * SN;
      const top = wallTop(p.x, clamp(p.z, -23.5, 30)) - 0.3, d = top - p.y; if (d < 1.2) p.y = top - 1.2 * Math.exp((d - 1.2) / 1.2);
      return p; },
    gb: (p) => { const k = 1 - sm(0.15, 0.85, f.s(p)); return f.liver(p).addScaledVector(TR, k); },
    bowel: (p) => { const w = sm(4.5, -1.5, p.x) * sm(9, -3, p.z) * sm(0.5, 4, p.y); p.x += 0.5 * w; p.y -= 1.1 * w; p.z += 1.6 * w; return p; },
    omen: (p, d, o, k) => { const w = sm(4.5, -1.5, p.x), t = sm(0, 6, d); o[k] = 0.5 * w * sm(16, 2, d); o[k + 1] = -(1.1 + 0.6 * t) * w * sm(7, 1, d); o[k + 2] = (1.6 + 2.2 * t) * w * sm(17, 2, d); },   // 付着部は胃・結腸と一緒に、離れた所ほど大きく尾側へ（胃結腸間膜が伸びる）
    si: (p, t) => { const w = sm(5, -2, p.x) * sm(9, -1, p.z); t.x += 1.2 * w; t.y -= 0.8 * w; t.z += 3.6 * w; },
  };
  return f;
})();
const AP = { on: false, a: 0, e: 0, dirty: false, list: [], tool: null, prev: null };   // 虫垂の挙上（虫垂間膜の展開）
const GB = { stage: 0, a: 0, b: 0, e: 0, dirty: false, pose0: 0, list: [], om: new Float32Array(OM.hang.length), tools: [], by: {} };
{
  const p = V3(), nrm = (g, P) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.BufferAttribute(P, 3)); t.setIndex(g.index); t.computeVertexNormals(); return t.attributes.normal.array; };
  for (let i = 0; i < OM.d.length; i++) { p.fromArray(OM.hang, 3 * i); GBF.omen(p, OM.d[i], GB.om, 3 * i); }
  // m：メッシュ　to：挙上後の座標（関数、または座標の配列）
  const add = (k, m, to, list = GB.list) => {
    const g = m.geometry, p0 = Float32Array.from(g.attributes.position.array), n = p0.length / 3, p1 = typeof to === 'function' ? new Float32Array(p0.length) : to;
    if (typeof to === 'function') for (let i = 0; i < n; i++) to(p.fromArray(p0, 3 * i), i).toArray(p1, 3 * i);
    const d = D[k], n0 = Float32Array.from(g.attributes.normal.array), r = { k, m, p0, p1, n0, n1: g.userData.keepN ? n0 : nrm(g, p1) };
    if (d && d.ao1) {                                       // 挙上後の陰（まわりの臓器から離れて明るくなる）
      const a1 = b64(d.ao1, Uint8Array), vc = d.c && b64(d.c, Uint8Array), c = new THREE.Color(ORG[k].c), c0 = Float32Array.from(g.attributes.color.array), c1 = c0.slice();
      for (let i = 0; i < a1.length; i++) { const a = Math.pow(a1[i] / 255, 1.25); if (vc) c.setRGB(vc[3 * i] / 255, vc[3 * i + 1] / 255, vc[3 * i + 2] / 255, THREE.SRGBColorSpace); c1[3 * i] = c.r * a; c1[3 * i + 1] = c.g * a; c1[3 * i + 2] = c.b * a; }
      for (const [s, cnt, loop] of g.userData.fill || []) for (let q = 0; q < 3; q++) { let v = 0; for (const j of loop) v += c1[3 * j + q] / loop.length; for (let j = s; j < s + cnt; j++) c1[3 * j + q] = v; }
      r.c0 = c0; r.c1 = c1;
    }
    let ai = 0; for (let i = 1; i < n; i++) if (p0[3 * i + 1] > p0[3 * ai + 1]) ai = i; r.ai = ai;
    ringAttrs(g, r.c0 ? ['position', 'normal', 'color'] : ['position', 'normal']); list.push(r); GB.by[k] = r; return r;
  };
  const q16 = (s) => { const q = b64(s, Int16Array), o = new Float32Array(q.length); for (let i = 0; i < q.length; i++) o[i] = q[i] / 100; return o; };
  add('liver', ORG.liver.mesh, GBF.liver); add('gb', ORG.gb.mesh, GBF.gb);
  for (const k of ['stom', 'duod', 'colT', 'colA', 'mcol', 'tFree', 'tMeso', 'tOm', 'rgev', 'lgev', 'mca', 'mcv', 'marg', 'rca', 'rcv']) if (ORG[k] && ORG[k].mesh) add(k, ORG[k].mesh, GBF.bowel);
  for (const k of ['cov', 'hdl', 'cysd', 'cysa', 'cnode', 'lomen']) add(k, ORG[k].mesh, q16(D[k].q));
  { const g = ORG.panc.mesh.geometry, w = g.userData.keepN; g.userData.keepN = true; add('panc', ORG.panc.mesh, Float32Array.from(g.attributes.position.array)); g.userData.keepN = w; }   // 膵臓は動かない。十二指腸が離れるので、陰だけを変える
  ORG.panc.mesh.userData.under = () => ({ ja: '腹膜越しに膵臓', en: 'Pancreas (under peritoneum)' });
  // 肝円索・肝鎌状間膜：臍側と腹壁側は動かず、肝側だけが肝と一緒に頭側へ動く
  const LT1 = GBF.liver(LT.clone()), dLT = LT1.clone().sub(LT), under = (v, m) => { v.y = Math.min(v.y, wallTop(v.x, v.z) - m); return v; };
  const mk = (k) => marks.children.find((m) => m.userData.key === k), nT = teresPts.length;
  add('teres', mk('teres'), (v, i) => under(v.addScaledVector(dLT, Math.pow(Math.floor(i / 13) / 64, 1.5)), 0.4));
  const low = []; add('falci', mk('falci'), (v, i) => { const j = i >> 1;
    if (j < nT) return i % 2 ? v : under(v.addScaledVector(dLT, Math.pow(j / (nT - 1), 1.5)), 0.35);
    if (i % 2 === 0) { GBF.liver(v); under(v, 0.35); low[j] = v.clone(); return v; } return wallPt(low[j].x, low[j].z, 0.05); });
  { // 剥離後の肝：胆嚢板（胆嚢床の白っぽい線維性の膜）が露出する
    const r = GB.by.liver, i = b64(D.liver.pi, Uint16Array), w = b64(D.liver.pw, Uint8Array), c = new THREE.Color(0xc9a293); r.c2 = r.c1.slice(); r.plate = new Map();
    i.forEach((v, j) => { const k = w[j] / 255; r.plate.set(v, k); const a = 0.35 + 0.65 * Math.min(1, r.c1[3 * v] / new THREE.Color(ORG.liver.c).r); for (const [q, x] of [[0, c.r], [1, c.g], [2, c.b]]) r.c2[3 * v + q] += (x * a - r.c1[3 * v + q]) * 0.8 * k; });
  }
  // 名前：胆嚢の部位、Calot 三角の脂肪、Rouvière 溝、胆嚢板
  const rest = V3(), SUL = D.liver.sulcus.map((q) => V3(...q)), at = (r, h) => rest.fromArray(r.p0, 3 * h.face.a);
  GB.sul1 = GBF.liver(SUL[SUL.length >> 1].clone());
  GB.sulP = [0.25, 0.38, 0.62, 0.75, 0.88].map((u) => GBF.liver(SUL[Math.round(u * (SUL.length - 1))].clone()));
  ORG.gb.mesh.userData.under = (h) => { const s = GBF.s(at(GB.by.gb, h)); return s > 0.8 ? { ja: '胆嚢（底部）', en: 'Fundus of gallbladder' } : s > 0.34 ? { ja: '胆嚢（体部）', en: 'Body of gallbladder' } : s > 0.09 ? { ja: '胆嚢（漏斗部・Hartmann嚢）', en: 'Infundibulum (Hartmann pouch)' } : { ja: '胆嚢（頸部）', en: 'Neck of gallbladder' }; };
  ORG.cov.mesh.userData.labIn = (v) => GB.by.cov.p1[3 * v] >= -2.3;      // 名札「肝十二指腸間膜」は、同じ面の Calot三角の脂肪の側には付けない
  { const r = GB.by.cov, p = r.p1; let a = -1; for (let i = 0; i < p.length / 3; i++) if (p[3 * i] >= -2.3 && (a < 0 || p[3 * i + 1] > p[3 * a + 1])) a = i; r.ai = a; ORG.cov.anchor.fromArray(ORG.cov.mesh.geometry.attributes.position.array, 3 * a); }
  ORG.cov.mesh.userData.under = (h) => (GB.by.cov.p1[3 * h.face.a] < -2.3 ? { ja: 'Calot三角の脂肪（腹膜に覆われる）', en: 'Fat of the hepatocystic (Calot) triangle' } : null);
  ORG.liver.mesh.userData.under = (h) => { const v = at(GB.by.liver, h); if (GB.b >= 1 && (GB.by.liver.plate.get(h.face.a) ?? 0) > 0.45) return { ja: '胆嚢板（胆嚢床）', en: 'Cystic plate' };
    let d = 9; for (const q of SUL) d = Math.min(d, q.distanceTo(v)); return d < 0.42 ? { ja: 'Rouvière溝（肝下面）', en: "Rouviere's sulcus" } : null; };
  // 把持鉗子（作図）：先端は胆嚢の表面の1点につき、胆嚢と一緒に動く
  const cyl = (r0, r1, y0, y1, hex, n = 20) => { const g = new THREE.CylinderGeometry(r1, r0, y1 - y0, n); g.translate(0, (y0 + y1) / 2, 0); return colorize(g, hex); };
  const jaw = (s) => { const g = new THREE.BoxGeometry(0.13, 1.9, 0.4, 2, 10, 4), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const y = P.getY(i) + 0.95, t = y / 1.9, k = 0.62 + 0.38 * sm(0, 0.35, t); P.setXYZ(i, s * (0.1 + 0.06 * Math.sin(Math.PI * t)) + P.getX(i) * (0.7 + 0.3 * t), y, P.getZ(i) * k); }
    g.computeVertexNormals(); return colorize(g, 0xb8bdc6); };
  const parts = [jaw(-1), jaw(1), cyl(0.2, 0.25, 1.8, 2.35, 0xaab0ba), cyl(0.25, 0.25, 2.35, 26, 0x17181c)], pos = [], nor = [], col = [], idx = [];
  for (const g of parts) { const b = pos.length / 3; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); col.push(...g.attributes.color.array); for (const i of g.index.array) idx.push(i + b); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); tg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); tg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); tg.setIndex(idx);
  const tm = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.45, roughness: 0.36 }), g1 = GB.by.gb;
  for (const [ja, en, x, y, z, port] of [['把持鉗子（胆嚢底部を頭側へ牽引）', 'Grasper on the fundus', -5.7, 10.9, -11.0, wallPt(-11, -1.5, 0)], ['把持鉗子（漏斗部を右・尾側へ牽引）', 'Grasper on the infundibulum', -6.05, 5.7, -9.75, wallPt(-9.2, -2.5, 0)]]) {
    let best = 0, bd = 1e9; for (let i = 0; i < g1.p1.length; i += 3) { const d = (g1.p1[i] - x) ** 2 + (g1.p1[i + 1] - y) ** 2 + (g1.p1[i + 2] - z) ** 2; if (d < bd) { bd = d; best = i; } }
    const m = new THREE.Mesh(tg, tm); m.userData = { key: 'grasp', ja, en, so: true }; marks.add(m); pickables.push(m); visOf(m);
    GB.tools.push({ m, i: best, port, n: V3().fromArray(g1.n1, best) });
  }
  { // 虫垂：腹膜の上に横たわる形（p）と、虫垂間膜の先端側を鉗子でつまんで腹側・尾側へ持ち上げた形（q）
    add('app', ORG.app.mesh, q16(D.app.q), AP.list); const r = add('mapp', ORG.mapp.mesh, q16(D.mapp.q), AP.list), NV = 20, NU = 34, i = 3 * (31 * NV + 3);
    const m = new THREE.Mesh(tg, tm); m.userData = { key: 'grasp', ja: '把持鉗子（虫垂間膜を腹側・尾側へ牽引）', en: 'Grasper on the mesoappendix', so: true }; marks.add(m); pickables.push(m); visOf(m);
    AP.tool = { m, i, port: wallPt(2.6, 17.5, 0), n: V3().fromArray(r.n1, i), sheet: true, in: 0.55 };
    ORG.app.mesh.userData.under = (h) => { const q = Math.floor(h.face.a / 14); return q < 9 ? { ja: '虫垂（根部）', en: 'Base of the appendix' } : q > 62 ? { ja: '虫垂（先端）', en: 'Tip of the appendix' } : null; };
    ORG.mapp.mesh.userData.under = (h) => (h.face.a >= 2 * NU * NV ? { ja: '虫垂動脈（虫垂間膜の中）', en: 'Appendicular artery' } : null);
    if (D.appA.q) add('appA', ORG.appA.mesh, q16(D.appA.q), AP.list);
    AP.base = V3().fromArray(GB.by.app.p0, 3 * 14 * 5); AP.art = V3().fromArray(r.p1, 3 * (30 * NV + 11));
  }
}
function putTool(t, r, e, slide) {                         // 鉗子の先端を、つまんだ所（頂点 t.i）につけて、ポートの方へ向ける
  const tip = V3(), y = V3(), x = V3(), z = V3(); for (let q = 0; q < 3; q++) tip.setComponent(q, r.p0[t.i + q] + (r.p1[t.i + q] - r.p0[t.i + q]) * e);
  y.subVectors(t.port, tip).normalize(); if (t.sheet) x.copy(t.n).addScaledVector(y, -t.n.dot(y)).normalize(); else x.crossVectors(y, t.n).normalize(); z.crossVectors(x, y);   // 2枚の顎で、胆嚢壁のひだ・間膜を挟む向き
  t.m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); t.m.position.copy(tip).addScaledVector(y, -(t.in ?? 0.95) + (1 - slide) * 14); t.m.updateMatrixWorld();
}
function gbVis() {                                         // 段階ごとの表示（一覧で隠したものは隠したまま）
  const c = GB.b > 0 || !!LOMEN.clear, S0 = [[LOMEN.hd, GB.b >= 1], [LOMEN.hdl, GB.b <= 0], ...['cysd', 'cysa', 'cnode'].map((k) => [ORG[k].mesh, !c]), ...GB.tools.map((t) => [t.m, GB.a <= 0])];
  for (const [m, so] of S0) if (m.userData.so !== so) { m.userData.so = so; visOf(m); }
}
gbVis();
function gbPut(r, e = GB.e) {                              // 挙上の度合い e に応じた形・法線・陰
  const g = r.m.geometry; nextAttrs(g); const P = g.attributes.position, N = g.attributes.normal, p = P.array, n = N.array, { p0, p1, n0, n1 } = r;
  for (let i = 0, l = p.length; i < l; i++) { p[i] = p0[i] + (p1[i] - p0[i]) * e; n[i] = n0[i] + (n1[i] - n0[i]) * e; }
  P.needsUpdate = N.needsUpdate = true;
  if (r.c0) { const C = g.attributes.color, c = C.array, { c0, c1, c2 } = r, b = GB.b; for (let i = 0, l = c.length; i < l; i++) c[i] = c0[i] + (c1[i] - c0[i]) * e; if (c2 && b > 0) for (const v of r.plate.keys()) for (let q = 3 * v; q < 3 * v + 3; q++) c[q] += (c2[q] - c1[q]) * b; C.needsUpdate = true; }
}
function updateGB(dt) {
  const ta = GB.stage > 0 ? 1 : 0, tb = GB.stage > 1 ? 1 : 0;
  if (GB.a === ta && GB.b === tb && !GB.dirty) return;
  if (ta && GB.a < 1) GB.a = Math.min(1, GB.a + dt / 1.7);                 // 挙上が終わってから剥離、戻すときは逆の順
  else if (ta) GB.b = tb ? Math.min(1, GB.b + dt / 0.9) : Math.max(0, GB.b - dt / 0.5);
  else if (GB.b > 0) GB.b = Math.max(0, GB.b - dt / 0.3);
  else GB.a = Math.max(0, GB.a - dt / 1.2);
  const e = sm(0.2, 1, GB.a), done = GB.a === ta && GB.b === tb;
  if (e !== GB.e || GB.dirty) { GB.e = e; OM.dirty = true; for (const r of GB.list) gbPut(r); } else gbPut(GB.by.liver);
  LOMEN.fade = 1 - GB.b; hdLook(); gbVis(); for (const t of GB.tools) putTool(t, GB.by.gb, GB.e, sm(0, 0.2, GB.a)); GB.dirty = false;
  if (done) gbDone(GB.list);
}
function gbDone(list) {                                    // 当たり判定と名前の位置を、動き終わった形にあわせる
  for (const r of list) {
    const g = r.m.geometry; g.computeBoundingSphere(); if (g.boundsTree) g.boundsTree.refit();
    if (ORG[r.k] && ORG[r.k].anchor) ORG[r.k].anchor.fromArray(g.attributes.position.array, 3 * r.ai); }
}
GB.labels = () => (AP.on && AP.a >= 1 ? [{ k: 'apb', ja: '虫垂根部', p: AP.base, m: ORG.app.mesh, pt: 1, t: 0.6 }, { k: 'apa', ja: '虫垂動脈', p: AP.art, m: ORG.mapp.mesh, pt: 1, t: 0.4 }] : GB.stage > 0 && GB.a >= 1 ? [{ k: 'calot', ja: 'Calot三角', p: V3(-2.9, 4.75, -11.55), m: null }, { k: 'rouv', ja: 'Rouvière溝', p: GB.sul1, m: ORG.liver.mesh, alt: () => GB.sulP, pt: 1, t: 0.4, nm: 'Rouvière' }] : []);
function setGB(s, quiet) {
  if (s > 0 && AP.on) { AP.prev = null; setAP(false, true); }
  const was = GB.stage; GB.stage = s;
  if (s > 0) { if (OM.flipped) setOmentum(false, true); SI.retract = false; if (!was) GB.pose0 = pose; setPose(was ? pose : 5, true); }
  else if (was) setPose(pose === 5 ? GB.pose0 : pose, true);
  if (!quiet) toast(['胆嚢を元の位置に戻した', '胆嚢を挙上した（底部を頭側へ、漏斗部を右・尾側へ牽引。頭高位＋左下）', 'Calot三角の脂肪と腹膜を剥離した：胆嚢に入るのは胆嚢管と胆嚢動脈の2本'][s]);
  syncBar();
}

/* ---- 虫垂の挙上：虫垂間膜の先端側をつまんで持ち上げ、間膜を扇状に広げる（虫垂動脈の処理の前の視野）。体位は頭低位＋左下、大網と小腸はよける ---- */
function updateAP(dt) {
  const ta = AP.on ? 1 : 0; if (AP.a === ta && !AP.dirty) return;
  AP.a = ta ? Math.min(1, AP.a + dt / 1.5) : Math.max(0, AP.a - dt / 1.1); AP.e = sm(0.2, 1, AP.a); AP.dirty = false;
  for (const r of AP.list) gbPut(r, AP.e);
  AP.tool.m.userData.so = AP.a <= 0; visOf(AP.tool.m); putTool(AP.tool, GB.by.mapp, AP.e, sm(0, 0.2, AP.a));
  if (AP.a === ta) gbDone(AP.list);
}
function setAP(on, quiet) {
  if (on) { if (GB.stage) setGB(0, true); AP.prev = { pose, om: OM.flipped, si: !!SI.retract }; AP.on = true; if (!OM.flipped) setOmentum(true, true); SI.retract = true; setPose(2, true); }
  else { AP.on = false; const q = AP.prev; AP.prev = null; if (q) { setOmentum(q.om, true); SI.retract = q.si; setPose(q.pose, true); } }
  if (!quiet) toast(on ? '虫垂間膜をつまんで持ち上げた（間膜が扇状に広がり、自由縁の近くを虫垂動脈が走る。頭低位＋左下）' : '虫垂を元の位置に戻した');
  syncBar();
}
