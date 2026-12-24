# 名前の表示と当たり判定の修正（V18）：透かした肝十二指腸間膜の中の脈管、結腸ひも、胸膜の下の神経、胸膜頂
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m
    c=m.count(a); assert c==n,(c,a[:90]); m=m.replace(a,b)
rep("const live = (a) => a.filter((m) => !m.userData.off);","const live = (a) => a.filter((m) => !m.userData.off && !(m.userData.thru && a !== W.solids));")
i=m.index("function setHDClear(on) {"); j=m.index("\n}\n",i); b=m[i:j]; a="LOMEN.clear = on; hdLook(); for (const v of LOMEN.inside) v.userData.show = on;"; assert b.count(a)==1
m=m[:i]+b.replace(a,"""LOMEN.clear = on; hdLook(); LOMEN.hd.userData.thru = LOMEN.hdl.userData.thru = on;      // 透かしている間は、指した先を中の脈管とする（スコープの先端は、いままでどおり膜に当たる）
  for (const v of LOMEN.inside) { v.userData.show = on; const i = pickables.indexOf(v); if (on && i < 0) { lazyTree(v.geometry); pickables.push(v); } else if (!on && i >= 0) pickables.splice(i, 1); }""")+m[j:]
rep("(!o.deep || PEL.bareOk(k)) && !o.mesh.userData.off && !o.mesh.userData.gone && !['tFree', 'tMeso', 'tOm'].includes(k))","(!o.deep || o.mesh.userData.show || PEL.bareOk(k)) && !o.mesh.userData.off && !o.mesh.userData.gone && (!['tFree', 'tMeso', 'tOm'].includes(k) || (HK.lab && HK.lab.includes(k))))")
rep("p: p || alt[0], m: null, t: 0.45","p: p || alt[0], m: c ? c.mesh : null, nm: c ? null : altS[k], t: c ? 0.12 : 0.45")
rep("['mrf', '結腸間膜の背側面'],","['mrf', '結腸間膜の背側面'], ['rpf', '後腹膜下筋膜'],")
rep("    const i = h.face.a < n ? h.face.a : h.face.b; const k = kind[i], u = under[i];\n","    const i = h.face.a < n ? h.face.a : h.face.b; if (i >= n) return { ja: '壁側胸膜（胸膜頂）', en: 'Cervical pleura (cupula)' }; const k = kind[i], u = under[i];\n")
rep("if (HK.lab) list = list.filter((L) => HK.lab.includes(L.k));","if (HK.lab) { list = list.filter((L) => HK.lab.includes(L.k)); if (HK.labPt) for (const L of list) if (HK.labPt[L.k]) L.p = L.fx = HK.labPt[L.k]; }")
rep("GB.stage > 0 && GB.a >= 1 ? [{ k: 'calot',","GB.stage > 0 && GB.a >= 1 ? [...(GB.b >= 1 ? [{ k: 'plate', ja: '胆嚢板', p: plateP(), m: ORG.liver.mesh, pt: 1, t: 0.4 }] : []), { k: 'calot',")
rep("GB.labels = () =>","/* 胆嚢板の名前の位置：剥離で露出した範囲の重心にいちばん近い頂点 */\nfunction plateP() { const G = GB.by.liver, A = ORG.liver.mesh.geometry.attributes.position; if (G.pv === undefined) { const V = [...G.plate].filter((e) => e[1] > 0.7).map((e) => e[0]), c = V3(), q = V3(); for (const i of V) c.add(q.fromBufferAttribute(A, i)); c.multiplyScalar(1 / Math.max(1, V.length)); G.pv = V.reduce((a, i) => { const d = q.fromBufferAttribute(A, i).distanceToSquared(c); return d < a[1] ? [i, d] : a; }, [V[0], 1e9])[0]; } return V3().fromBufferAttribute(A, G.pv); }\nGB.labels = () =>")
# 「見る」：見えた点の重心ではなく、重心にいちばん近い「見えている点」を画面の中央に置く（三日月形や、とびとびに見える構造でも中央に来る）
rep("const see = (tip, vw, cone) => { let ok = 0, near = 0; c.set(0, 0, 0);","const see = (tip, vw, cone) => { let ok = 0, near = 0; c.set(0, 0, 0); const vis = [];")
rep("ok += w; near += d * w; c.addScaledVector(p, w); } else block.set(","ok += w; near += d * w; c.addScaledVector(p, w); vis.push(p); } else block.set(")
rep("return { ok, d: ok ? near / ok : 0, c: ok ? c.clone().multiplyScalar(1 / ok) : null }; };","if (ok) c.multiplyScalar(1 / ok); return { ok, d: ok ? near / ok : 0, c: ok ? vis.reduce((a, q) => (q.distanceToSquared(c) < a.distanceToSquared(c) ? q : a)).clone() : null }; };")
rep("IT('横行結腸間膜', [byKey('mcol')], { st: { om: 1 } })","IT('横行結腸間膜', [byKey('mcol')], { hid: '頭側の面は網嚢に、尾側の面は横行結腸の背側に隠れています。手術では横行結腸を腹側・頭側へ持ち上げて尾側の面を見ます。腹腔アトラスで見られます' })")
rep("for (let it = 0; it < 2; it++) { a = aimAt(P, T, dep, S.ob, phi); if (a.off > 0.3) break;","for (let it = 0; it < 4; it++) { a = aimAt(P, T, dep, S.ob, phi); if (a.off > 0.3) break;")
rep("s = see(a.tip, a.vw, 0.8); if (!s.c || it) break; T = s.c.clone(); }","s = see(a.tip, a.vw, 0.8); if (!s.c) break; s.on = mark(a, T); if (it && s.on) break; if (it < 3) T = s.c; }      // 画面の中央の光線が目的の構造に当たるまで、向け直す（3 回まで）")
rep("* (phi === 0 ? 1.12 : Math.abs(phi) < 1 ? 1.05 : 1);\n","* (phi === 0 ? 1.12 : Math.abs(phi) < 1 ? 1.05 : 1) * (s.on ? 1.35 : 1);\n")
rep("  const mid = o.aim ? o.aim.clone() :","  const mark = (a, T) => { lookRay.set(a.tip, a.vw); lookRay.far = 40; const h = lookRay.intersectObjects(occ, false)[0]; return !!h && (set.has(h.object) || Math.abs(h.distance - a.tip.distanceTo(T)) < 0.4); };\n  const mid = o.aim ? o.aim.clone() :")
# 肋間は 11 まで。第12肋骨の下は「肋下」とする
rep("    if (k === 3) return { ja: `${fr(u)}肋間動静脈・神経（肋骨の下縁）`","    if (u >= 12) return k === 3 ? { ja: '肋下動静脈・神経（第12肋骨の下縁）', en: 'Subcostal vessels and nerve' } : { ja: '壁側胸膜（第12肋骨より尾側）', en: 'Parietal pleura below the 12th rib' };\n    if (k === 3) return { ja: `${fr(u)}肋間動静脈・神経（肋骨の下縁）`")
rep("ja = `後腹膜越しに${u.ja}`;","ja = `後腹膜越しに${u.ja.replace(/（後腹膜(越し)?）$/, '')}`;")
rep("ja = `後腹膜越しに${r.ja}`;","ja = `後腹膜越しに${r.ja.replace(/（後腹膜(越し)?）$/, '')}`;")
# 面積のない三角形だけに囲まれた頂点は法線が 0 になり、暗い点として写る。隣の頂点の法線で補う
rep("scene.background = new THREE.Color(0x000000);","""{ // 面積のない三角形だけに囲まれた頂点は法線が 0 になり、暗い点として写る。隣の頂点の法線で補う
  const f0 = THREE.BufferGeometry.prototype.computeVertexNormals;
  THREE.BufferGeometry.prototype.computeVertexNormals = function () {
    f0.call(this); const a = this.attributes.normal?.array, I = this.index?.array; if (!a || !I) return; let z = null;
    for (let i = 0; i < a.length; i += 3) if (a[i] === 0 && a[i + 1] === 0 && a[i + 2] === 0) (z || (z = new Map())).set(i / 3, [0, 0, 0]);
    if (!z || z.size > 300) return;
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k++) { const s = z.get(I[t + k]); if (s) for (const j of [I[t + (k + 1) % 3], I[t + (k + 2) % 3]]) for (let q = 0; q < 3; q++) s[q] += a[3 * j + q]; }
    for (const [i, s] of z) { const l = Math.hypot(s[0], s[1], s[2]); if (l > 1e-6) for (let q = 0; q < 3; q++) a[3 * i + q] = s[q] / l; }
  };
}
scene.background = new THREE.Color(0x000000);""")
# 反射の強い 1 画素が、にじみの処理で白い四角形に広がるのを防ぐ（にじみに入れる明るさに上限を設ける）
rep("composer.addPass(bloom);","""bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec3 luma', 'texel.rgb = min( texel.rgb, vec3( 6.0 ) ); vec3 luma');      // 反射の強い 1 画素が、にじみの処理で白い四角形に広がるのを防ぐ
composer.addPass(bloom);""")
# 構造の名前に付けていた「（後腹膜越し）」をやめる：後腹膜を外した状態でも付いていた。膜越しに見ているときは、読み取った名前の側で「後腹膜越しに」と付ける
for s_,n_ in (('左','腎（後腹膜）'),('右','腎（後腹膜）'),('左','大腰筋（後腹膜越し）'),('右','大腰筋（後腹膜越し）'),('左','腸骨筋（後腹膜越し）'),('右','腸骨筋（後腹膜越し）')): rep(f"ja: '{s_}{n_}'",f"ja: '{s_}{n_.split('（')[0]}'")
rep("骨盤縁で総腸骨動脈の分岐部の前を越える。精巣動静脈が前を斜めに横切る。'","骨盤縁で総腸骨動脈の分岐部の前を越えて、外腸骨静脈の内側を小骨盤へ入る。精巣動静脈が前を斜めに横切る。'")
# 子宮の挙上の準備（血管や管を面の三角形へ結びつける計算、約 60 ms）を、女性の骨盤を表示して画面が落ち着いたときに済ませておく：挙上を始めた最初のコマが止まらないように
rep("const REST = { n: 0, sig: 0, on: true, t: 0, a: 1 }","const REST = { n: 0, sig: 0, on: true, t: 0, a: 1, c: 0 }")
rep("  const calm = !(SI.dirty || SIG.dirty || OM.dirty || GB.dirty || AP.dirty || PEL.UT.a < 1 || PEL.cut > 0 || Math.abs(expoT - renderer.toneMappingExposure) > 0.01) && settled();","  const quiet = !(SI.dirty || SIG.dirty || OM.dirty || GB.dirty || AP.dirty || PEL.UT.a < 1 || PEL.cut > 0) && settled(), calm = quiet && !(Math.abs(expoT - renderer.toneMappingExposure) > 0.01);")
rep("  const rest = REST.on ? still(camera, W.scene, S.port) : 0;","  REST.c = quiet && state === 'run' && W.kind !== 'vats' ? REST.c + 1 : 0; if (REST.c === 30 && PEL.sex === 'f' && !PEL.UT.follow.length && PEL.UT.a >= 1) PEL.whole(PEL.UT.bind);\n  const rest = REST.on ? still(camera, W.scene, S.port) : 0;")
# アトラスの名前：見えている面の点を指し、引出線で結ぶ（atlab.js）
i=m.index("  if (!A) return;\n  // 名前の表示（見えている構造だけ。"); j=m.index("window.__tx = {",i); assert m[i:j].rstrip().endswith("}).join('');\n}"),m[i:j][-80:]
m=m[:i]+"  if (A) atLabels();\n}\n"+open(S+'../atlab.js',encoding='utf-8').read()+m[j:]
rep("}; NM.fp = NM.p; NM.mp = [...NM.p];","}; NM.fp = NM.p; NM.mp = [...NM.p]; PEL.NM = NM;")
# 静止して描画を止めたあとも、名前の点を探し終えるまでは続ける
rep("< 90 || !REST.on) atlasFrame(dt);","< 90 || !REST.on) atlasFrame(dt); else if (A) atLabels();")
# 前腹壁の裏を隠すと、外側臍ひだの中を走る下腹壁動静脈だけが残る。名前も血管の名前に替える
rep("for (const [k, ja] of w ? NM[s + w] : on ? NM.tri : [...NM[s], ...NM.all]) { const tk","for (let [k, ja] of w ? NM[s + w] : on ? NM.tri : [...NM[s], ...NM.all]) { const vx = ja === '外側臍ひだ' && PEL.HID.has('W'); if (vx) ja = '下腹壁動静脈'; const tk")
rep("if (p) L.push({ k: 'pv_' + k, ja, p, m: t || null","if (p) L.push({ k: 'pv_' + k + (vx ? 'x' : ''), ja, p, m: t || null")
# アトラス：男性の骨盤の面には精管が描いてあるので、Z-Anatomy の精管（深鼠径輪の位置が約 1cm 違う）を重ねて出さない
rep("for (const k of ['a_dd', 'a_tes', 'a_blad']) at.byId[k].on0 = at.byId[k].on = !f;","for (const k of ['a_dd', 'a_tes', 'a_blad']) at.byId[k].on0 = at.byId[k].on = !f && !(k === 'a_dd' && cur);")
rep("for (const m of it.meshes) m.visible = on; if (it.rad && it.id !== 'a_utero') { const v = PEL.vs[it.vk];","for (const m of it.meshes) m.visible = on; if (it.rad && it.id !== 'a_utero') { if (it.sx === 'm' && A && A.byId.a_dd.on === on) tSetOn(A.byId.a_dd, !on); const v = PEL.vs[it.vk];")
rep("window.__tx = { TX, ATL,","window.__tx = { ATLB, atLabels, TX, ATL,")
open(S+'main.js','w',encoding='utf-8').write(m)
