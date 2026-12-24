"""V18：骨盤の面の部分ごとの表示・非表示（腹腔鏡の一覧と腹腔アトラス）、後腹膜を外したときの深部、アトラスの「内側アプローチ」（p6.py のあとに実行する）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; B=ROOT; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:110]); m=m.replace(a,b)
rep("/* 鼠径部の三角の重ね表示。名前と一緒に出す */",open(B+'pelpart.js',encoding='utf-8').read()+"/* 鼠径部の三角の重ね表示。名前と一緒に出す */")
rep("PEL.mesh = v.surf[0]; PEL.triShow();","PEL.mesh = v.surf[0]; if (PEL.recut) { PEL.recut(v); if (PEL.bare) PEL.bareSync(); } PEL.triShow();")
rep("if (!U.follow.length) U.bind();","if (!U.follow.length) PEL.whole(U.bind);")
rep("const L = m.userData.L, I = m.geometry.index.array, u = new Uint8Array(L.length),","const L = m.userData.L, I = (m.geometry.userData.full ? m.geometry.userData.full.ix : m.geometry.index).array, u = new Uint8Array(L.length),")
rep("const M = PEL.make(s).surf[0], LB = M.userData.L; const Y = B.Y = Y0.slice(), T = new Float32Array(nx * nz).fill(-1e9), P = M.geometry.attributes.position, I = M.geometry.index.array,","const M = PEL.make(s).surf[0], LB = M.userData.L; const Y = B.Y = Y0.slice(), T = new Float32Array(nx * nz).fill(-1e9), P = M.geometry.attributes.position, I = (M.geometry.userData.full ? M.geometry.userData.full.ix : M.geometry.index).array,")
rep("const b = PEL.make('f').surf[0], L = b.userData.L, I = b.geometry.index.array,","const b = PEL.make('f').surf[0], L = b.userData.L, I = (b.geometry.userData.full ? b.geometry.userData.full.ix : b.geometry.index).array,")
rep("for (const m of deepMeshes) m.visible = !!m.userData.show; RET.mesh.visible","for (const m of deepMeshes) m.visible = !!m.userData.show || PEL.bareOk(m.userData.key); RET.mesh.visible")
rep("for (const m of deepMeshes) m.visible = !m.userData.off && !(PEL.sex","for (const m of deepMeshes) m.visible = !(PEL.sex")
rep("filter(([k, o]) => o.mesh && !o.deep &&","filter(([k, o]) => o.mesh && (!o.deep || PEL.bareOk(k)) &&")
# ---- 腹腔鏡の「構造の一覧」 ----
rep("pel: true, vw: o.vw,","pel: true, part: o.part, vw: o.vw,")
rep("IT('腹壁（壁側腹膜）', [wall], {","IT('腹壁（壁側腹膜）', [wall], { part: 'W',")
rep("IT('後腹膜（壁側腹膜）', [RET.mesh], {","IT('後腹膜・骨盤壁の腹膜', [RET.mesh], { part: 'P', bare: true,")
rep("PI('膀胱', ['blad'])","PI('膀胱', ['blad'], { part: 'B' })"); rep("PI('直腸', ['rect'])","PI('直腸', ['rect'], { part: 'R' })")
rep("PI('子宮', ['uter', 'fund'], { sex: 'f' })","PI('子宮', ['uter', 'fund'], { sex: 'f', part: 'U' })")
rep("for (const m of it.meshes) { m.userData.io = !on; visOf(m); } const cb = $('pl' + ITEMS.indexOf(it));","for (const m of it.meshes) { m.userData.io = !on; visOf(m); } if (it.part) PEL.hide(it.part, !on); if (it.bare) PEL.bareSet(!on); const cb = $('pl' + ITEMS.indexOf(it));")
rep("it.pel ? '<i class=\"pldt\"></i>'","it.pel && !it.part ? '<i class=\"pldt\"></i>'")
rep("if (!it.pel) $('pl' + i).onchange = (e) => setItem(it, e.target.checked);","if (!it.pel || it.part) $('pl' + i).onchange = (e) => { setItem(it, e.target.checked); if (it.bare) toast(e.target.checked ? '後腹膜と骨盤壁の腹膜を戻した' : '後腹膜と骨盤壁の腹膜を外した：大動脈・下大静脈・尿管・腎臓・腸腰筋が見える'); };")
rep("骨盤の構造は1枚の腹膜の面にまとめて作ってあるので、表示・非表示の切り替えはありません。","「後腹膜・骨盤壁の腹膜」を外すと、その下の大血管・尿管・腎臓・腸腰筋が見えます。骨盤の腹膜はひと続きの面なので、消せるのは腹壁側・骨盤壁側・膀胱・直腸・子宮（付属器と靱帯を含む）の単位です。")
# ---- 腹腔アトラス ----
i=m.index("    ['骨盤（男女・展開した視野）', ["); j=m.index("  ];\n",i); a=m[i:j]
a=a.replace("['骨盤（男女・展開した視野）', [","['骨盤（1つを選ぶ）', [")
q=a.rindex("    ]],\n"); a=a[:q]+"""      AB('a_pwi', 'S状結腸間膜の内側アプローチ', 'Medial approach to the sigmoid mesocolon', pelOf('mi'), AD.a_pwi, { kind: 'drawn', on: false }),
    ]],
    ['骨盤の部分（選んだ骨盤に適用）', [['P', 'a_pp', '骨盤壁・骨盤底の腹膜', 'Peritoneum of the pelvic wall and floor'], ['W', 'a_pw', '前腹壁の裏（臍ひだ・鼠径部）', 'Posterior surface of the anterior wall'], ['B', 'a_pb', '膀胱（腹膜におおわれた面）', 'Bladder'], ['R', 'a_pr', '直腸', 'Rectum'], ['U', 'a_pu', '子宮・付属器・靱帯', 'Uterus, adnexa and ligaments'], ['T', 'a_pt', '腹膜の下の管・血管・神経', 'Ducts, vessels and nerves']].map(([part, id, ja, en]) => Object.assign(AB(id, ja, en, [], AD.a_part, { kind: 'drawn' }), { part }))],
"""
m=m[:i]+a+m[j:]
rep("  a_wall: '気腹して持ち上がった","  a_pwi: 'S状結腸間膜の根部の右側を切開し、間膜を腹側へ持ち上げたところ。背側に左の尿管と精巣動静脈が残り、下腸間膜動脈の根部のまわりに上下腹神経叢が見える。【作図】大血管・尿管との位置関係から描いた。',\n  a_part: '骨盤の腹膜はひと続きの面なので、上の一覧で選んだ骨盤を、この単位で表示・非表示にする。「骨盤壁・骨盤底の腹膜」を外すと、下を走る血管・尿管・神経がたどれる。',\n  a_wall: '気腹して持ち上がった")
rep("wallIds: ['a_wall', 'a_ret']","wallIds: ['a_wall', 'a_ret', 'a_pw', 'a_pp']")
rep("const sx = { a_pvm: 'm', a_pvf: 'f', a_pwt: 'm', a_pws: 'f', a_pwp: PEL.sex, a_utero: 'f' };","const sx = { a_pvm: 'm', a_pvf: 'f', a_pwt: 'm', a_pws: 'f', a_pwp: PEL.sex, a_pwi: 'm', a_utero: 'f' };")
rep("{ t: 'a_pwt', s: 'a_pws', p: 'a_pwp' }[PEL.win]","{ t: 'a_pwt', s: 'a_pws', p: 'a_pwp', i: 'a_pwi' }[PEL.win]")
rep("for (const k of ['a_dd', 'a_tes', 'a_blad']) at.byId[k].on0 = at.byId[k].on = !f; }; }","for (const k of ['a_dd', 'a_tes', 'a_blad']) at.byId[k].on0 = at.byId[k].on = !f; at.byId.a_msig.on0 = at.byId.a_msig.on = PEL.win !== 'i'; }; }")
rep("function tSetOn(it, on) { it.on = on;","""const PVS = { a_pvm: '', a_pvf: '', a_pwt: 't', a_pws: 's', a_pwp: 'p', a_pwi: 'i' };
const pvItem = () => A && A.kind === 'abd' && A.items.find((x) => x.rad && x.on && x.id !== 'a_utero');
function tPart(it, on) {                                    // 骨盤の部分：選んでいる骨盤の面の、並び（三角形）を替える
  it.on = on; const s = pvItem(), v = s && PEL.vs[s.vk]; if (on) PEL.HID.delete(it.part); else PEL.HID.add(it.part);
  if (v) { PEL.recut(v); for (const m of v.tube) m.visible = !PEL.tubeHid(m); for (const m of v.ve) m.visible = true; } const cb = $(A.prefix + it.id); if (cb) cb.checked = on; }
function tSetOn(it, on) { if (it.part) return tPart(it, on);
  if (on && it.rad && MODE === 'atlas' && (it.id === 'a_pwi') !== (PEL.win === 'i')) {      // 内側アプローチは、S状結腸と小腸の位置も変わる：腹腔鏡の状態ごと替えて入り直す
    const id = it.id; leaveAtlas(true); applyState({ pose: id === 'a_pwi' ? 3 : 1, om: 1, si: 1, sex: it.sx, win: PVS[id] || '' }); MODE = 'abd'; enterAtlas('abd'); const jt = A.byId[id]; if (!jt.on) tSetOn(jt, true); toast(jt.ja); return; }
  it.on = on;""")
rep("for (const m of it.meshes) m.visible = on; const cb = $((A ? A.prefix : 'tl_') + it.id); if (cb) cb.checked = on; }","for (const m of it.meshes) m.visible = on; if (it.rad && it.id !== 'a_utero') { const v = PEL.vs[it.vk]; for (const x of v.ve) x.visible = on; if (on) { PEL.recut(v); for (const x of v.tube) x.visible = !PEL.tubeHid(x); } } const cb = $((A ? A.prefix : 'tl_') + it.id); if (cb) cb.checked = on; }")
rep("for (const k in sx) { at.byId[k].sx = sx[k]; at.byId[k].rad = 'pv'; }","for (const k in sx) { at.byId[k].sx = sx[k]; at.byId[k].rad = 'pv'; at.byId[k].vk = sx[k] + (PVS[k] || ''); }")
rep("+ (it.kind === 'info' ? '' : `<div class=\"tic\">","+ (it.part ? `<div class=\"tic\"><button id=\"tiHide\">${it.on ? '隠す' : '表示する'}</button></div>` : it.kind === 'info' ? '' : `<div class=\"tic\">")
rep("  if (it.kind !== 'info') {\n    $('tiOp').oninput","  if (it.part) { $('tiHide').onclick = () => { tSetOn(it, !it.on); tSelect(it); }; if (!pvItem()) toast('骨盤の面は、上の「骨盤（1つを選ぶ）」で選ぶと出ます', 'warn'); }\n  else if (it.kind !== 'info') {\n    $('tiOp').oninput")
rep("for (const x of A.items) if (x.kind !== 'info') tSetOn(x, x === it); toast(","for (const x of A.items) if (x.kind !== 'info' && !x.part) tSetOn(x, x === it); toast(")
rep("const ids = A.wallIds, on = !ids.some((id) => A.byId[id] && A.byId[id].on);","const ids = A.wallIds, pv = pvItem(), on = !ids.some((id) => A.byId[id] && A.byId[id].on && (!A.byId[id].part || pv));")
rep("for (const m of pv) m.visible = false; at.sync(); }","for (const m of pv) m.visible = false; at.hid = [...PEL.HID]; at.sync(); for (const it of at.items) if (it.part) { if (it.on) PEL.HID.delete(it.part); else PEL.HID.add(it.part); } }")
rep("  at.snap = null;\n}","  at.snap = null; PEL.HID.clear(); for (const k of at.hid) PEL.HID.add(k); PEL.recut();\n}")
# ---- 小腸の位置：体位・大網・小腸よけの組み合わせごとに解いた表（t/sisolve.cjs・sipack.py） ----
i=m.index("  if (i === 3 && SI.retract && D.med.si) SI.tgt.forEach("); j=m.index("\n",i); m=m[:i]+"  { const T = SI.table, q = T && !GB.stage ? T[`${i}${+!!OM.flipped}${+!!SI.retract}`] : null; SI.solved = !!q; if (q) SI.tgt.forEach((t, k) => t.fromArray(q, 3 * k).multiplyScalar(0.01)); }      // 結腸・大網・肝・胃・ほかのループと、スコープの通り道を避けた位置（tools/sisolve.cjs）"+m[j:]
rep("{ const home = SI.base.map((p) => p.clone()); relaxSI(SI.base, 80, home); SI.cc = D.colc; }","{ const home = SI.base.map((p) => p.clone()); relaxSI(SI.base, 80, home); SI.cc = D.colc; }\n{ const q = D.sit && b64(D.sit.p, Int16Array), w = 3 * SI.n; SI.table = q && q.length === D.sit.keys.length * w ? {} : null; if (SI.table) D.sit.keys.forEach((k, s) => { const a = SI.table[k] = q.slice(s * w, (s + 1) * w); for (let i = 3; i < w; i++) a[i] += a[i - 3]; }); }      // 前の点との差分から戻す")
rep("relaxSI(pts, SI.dirty ? 3 : SI.retract ? 40 : 14, null);","relaxSI(pts, SI.dirty ? 3 : SI.solved ? 4 : SI.retract ? 40 : 14, null);")
rep("SI.over = f ? OM.top : null; SI.dirty = true;","SI.over = f ? OM.top : null; setPose(pose, true); SI.dirty = true;")
# よけた状態では虚脱した腸の太さ（直径 2.2 cm）にする。もとの 2.6 cm のままでは、側腹壁の内側に収まらない
rep("SI.solved = !!q;","SI.solved = !!q; SI.rT = q && SI.retract ? 1.1 : 1.3;")
rep("  SI.dirty = moving;\n  siT -= dt;","  if (SI.rT && Math.abs(SI.rT - SI.r) > 1e-3) { SI.setR(SI.r + (SI.rT - SI.r) * kk); moving = true; }\n  SI.dirty = moving;\n  siT -= dt;")
rep("SI.D = SI.r * 2 * 0.94; SI.skip","SI.setR = (r) => { SI.r = r; SI.D = r * 2 * 0.94; }; SI.setR(SI.r); SI.skip")
rep("  SI.cur.forEach((c, k) => c.copy(SI.tgt[k])); SI.dirty = true; siT = 0;","  if (SI.rT) SI.setR(SI.rT); SI.cur.forEach((c, k) => c.copy(SI.tgt[k])); SI.dirty = true; siT = 0;")
rep('window.__lv = { relaxSI,','window.__lv = { tSetOn, relaxSI,')
# ---- 虫垂動脈：小腸をよけた頭低位では、間膜に入ってから先だけが虫垂と一緒に動き、起始側は回腸末端の後ろにとどまる（v17 では全長が回転し、体の外へ出ていた） ----
rep("      else for (let k = 0; k < n; k++) { v.fromArray(q.p0, 3 * k); const [x, z] = mv(v.x, v.z), h = v.y - RET.y(v.x, v.z);","""      else { const art = q === GB.by.appA, NR = art ? Math.floor(n / 8) : 0, C = [], M = GB.by.mapp.p0; let E = -1, dX = 0, dZ = 0, aE = 0;
        for (let i = 0; i < NR; i++) { c.set(0, 0, 0); for (let j = 0; j < 8; j++) c.add(v.fromArray(q.p0, 3 * (8 * i + j))); C.push(c.clone().multiplyScalar(1 / 8)); if (E < 0) for (let j = 0; j < M.length; j += 3) if ((M[j] - C[i].x) ** 2 + (M[j + 1] - C[i].y) ** 2 + (M[j + 2] - C[i].z) ** 2 < 0.015) { E = i; break; } }
        if (E > 0) { const [x, z] = mv(C[E].x, C[E].z); dX = x - C[E].x; dZ = z - C[E].z; aE = 1.35 * sm(0.2, 2.8, Math.hypot(C[E].x - b.x, C[E].z - b.z)); }
        for (let k = 0; k < n; k++) { v.fromArray(q.p0, 3 * k); const ri = k < 8 * NR ? Math.floor(k / 8) : k === 8 * NR ? 0 : NR - 1; let [x, z] = mv(v.x, v.z);
          if (art && ri < E) { const s = sm(0, 1, ri / E), a = aE * s, cs = Math.cos(a), sn = Math.sin(a), ox = v.x - C[ri].x, oz = v.z - C[ri].z; x = C[ri].x + dX * s + ox * cs + oz * sn; z = C[ri].z + dZ * s - ox * sn + oz * cs; }      // 虫垂動脈の起始側
          const h = v.y - RET.y(v.x, v.z);""")
rep("p2[3 * k + 1] = RET.y(x, z) + Math.max(0.1, h < HM ? h : HM + 0.1 * Math.min(1, h - HM)); }","p2[3 * k + 1] = RET.y(x, z) + Math.max(0.1, h < HM ? h : HM + 0.1 * Math.min(1, h - HM)); } }")
open(S+'main.js','w',encoding='utf-8').write(m)
