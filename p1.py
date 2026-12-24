import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; m=open(S+'main.v14fix.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:90]); m=m.replace(a,b)
def cut(a,b,new):                                        # a から b の直前までを new に置き換える
    global m; assert m.count(a)==1,(m.count(a),a[:80]); i=m.index(a); j=m.index(b,i); m=m[:i]+new+m[j:]
# ---- 形の読み込み：頂点ごとの色（c）に対応 ----
rep("""  for (let i = 0; i < ao.length; i++) { const a = Math.pow(ao[i] / 255, 1.25); col[3 * i] = c.r * a;""","""  const vc = d.c && b64(d.c, Uint8Array);                  // 頂点ごとの色（脂肪が胆嚢・肝へ移り変わる所）
  for (let i = 0; i < ao.length; i++) { const a = Math.pow(ao[i] / 255, 1.25); if (vc) c.setRGB(vc[3 * i] / 255, vc[3 * i + 1] / 255, vc[3 * i + 2] / 255, THREE.SRGBColorSpace); col[3 * i] = c.r * a;""")
# ---- 構造の表 ----
rep("""  bd:     { ja: '総胆管', en: 'Bile duct', c: 0x9fae6a, t: 8, o: {} },""","""  bd:     { ja: '総胆管', en: 'Common bile duct', c: 0x9fae6a, t: 8, o: {} },""")
rep("""  pha:    { ja: '固有肝動脈', en: 'Proper hepatic a.', c: ART, t: 8, o: {} },""","""  pha:    { ja: '固有肝動脈（左右の肝動脈）', en: 'Proper hepatic a.', c: ART, t: 8, o: {} },""")
rep("""  sar:    { ja: '上直腸動脈', en: 'Superior rectal a.', c: ART, t: 8, o: {} },
};""","""  sar:    { ja: '上直腸動脈', en: 'Superior rectal a.', c: ART, t: 8, o: {} },
  /* ---- 肝門部と Calot 三角（作図、tools/calot.py） ----
     Z-Anatomy の「固有肝動脈」は胆嚢の腹側から肝右葉の中へ入る枝だけで、肝十二指腸間膜の中の本幹がなかった。
     門脈（径 約0.55cm）と総胆管（約0.2cm）も実際（門脈 1.0〜1.3cm、総胆管 0.6〜0.8cm）より細い。胆嚢管・総肝管・胆嚢動脈・腹腔動脈はデータにない。
     このため、データの端の位置（脾動脈・左胃動脈の起始、門脈の合流部、胆嚢頸部、三管合流部）をつなぐ形で作り直した。 */
  cov:    { ja: '肝十二指腸間膜（小網の右の自由縁）', en: 'Hepatoduodenal ligament', c: 0xffffff, t: 2, o: { vessel: 0.3, bump: 0.8 } },
  hdl:    { ja: '肝十二指腸間膜（小網の右の自由縁）', en: 'Hepatoduodenal ligament', c: 0xe4c486, t: 2, o: { vessel: 0.25, bump: 0.7 } },
  cysd:   { ja: '胆嚢管', en: 'Cystic duct', c: 0xb9ae88, t: 4, o: { vessel: 0.35, scale: 1.8, bump: 0.3 } },
  cysa:   { ja: '胆嚢動脈', en: 'Cystic a.', c: 0xa8463a, t: 8, o: { vessel: 0 } },
  cnode:  { ja: '胆嚢管リンパ節', en: 'Cystic lymph node', c: 0xc49478, t: 7, o: { vessel: 0.3, scale: 1.6 } },
  chd:    { ja: '総肝管（左右の肝管）', en: 'Common hepatic duct', c: 0x9fae6a, t: 8, o: {} },
  celi:   { ja: '腹腔動脈', en: 'Celiac trunk', c: ART, t: 8, o: {} },
  cha:    { ja: '総肝動脈', en: 'Common hepatic a.', c: ART, t: 8, o: {} },
  gda:    { ja: '胃十二指腸動脈', en: 'Gastroduodenal a.', c: ART, t: 8, o: {} },
};""")
# 胃・十二指腸の穴をふさいだ頂点の由来を残す（挙上時の陰の計算に使う）
rep("  const pos = Array.from(P.array), col = Array.from(C.array), idx = Array.from(g.index.array), RINGS = 4;","  const pos = Array.from(P.array), col = Array.from(C.array), idx = Array.from(g.index.array), RINGS = 4; g.userData.fill = [];")
rep("    nrm.normalize();\n    let prev = L.v;","    nrm.normalize(); g.userData.fill.push([pos.length / 3, RINGS * n + 1, L.v]);\n    let prev = L.v;")
rep("'appA', 'rgev', 'lgev', 'spa', 'spv', 'pv', 'bd', 'lga', 'pha', 'sar',","'appA', 'rgev', 'lgev', 'spa', 'spv', 'pv', 'bd', 'chd', 'lga', 'celi', 'cha', 'gda', 'pha', 'sar',")
# ---- 小網：鞘は Blender で作った形に置き換え ----
cut("/* ---- 小網：肝胃間膜と肝十二指腸間膜 ----","function wallBot(x, z) {","""/* ---- 小網：肝胃間膜と肝十二指腸間膜 ----
   肝十二指腸間膜は、門脈・胆管・固有肝動脈を包む脂肪と腹膜の形として作った（tools/calot.py）。
   cov：Calot 三角の脂肪までひと続きの形（ふだん・挙上中）　hdl：Calot 三角の脂肪を除いたあとの形（剥離後）
   肝胃間膜（lomen）は、小網のうち肝十二指腸間膜の左縁より左の部分。 */
const LOMEN = { hd: ORG.cov.mesh, hdl: ORG.hdl.mesh, inside: ['pv', 'pha', 'bd', 'chd'].map((k) => ORG[k].mesh), fade: 1 };
ORG.lomen.ja = '肝胃間膜（小網）'; ORG.lomen.en = 'Hepatogastric ligament'; Object.assign(ORG.lomen.mesh.userData, { ja: ORG.lomen.ja, en: ORG.lomen.en });
function hdLook() {                                      // 透明度：中を透かす（一覧）と、剥離で脂肪が消えていく途中
  for (const [m, op] of [[LOMEN.hd.material, (LOMEN.clear ? 0.28 : 1) * LOMEN.fade], [LOMEN.hdl.material, LOMEN.clear ? 0.28 : 1]]) {
    const tr = op < 1; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = op; m.depthWrite = !tr; }
}
function setHDClear(on) {                                 // 肝十二指腸間膜を半透明にして中の門脈・固有肝動脈・総胆管・総肝管を見る
  LOMEN.clear = on; hdLook(); for (const v of LOMEN.inside) v.userData.show = on; gbVis();
}
""")
# ---- 体位 ----
rep("""s: '頭高', f: (x, y, z) => { const w = 1 - sm(-10, 4, z); return [0, -0.8 * w, 3.0 * w]; } },
];""","""s: '頭高', f: (x, y, z) => { const w = 1 - sm(-10, 4, z); return [0, -0.8 * w, 3.0 * w]; } },
  { n: '頭高位＋左下（右側を上げる）', s: '頭高左下', f: (x, y, z) => { const w = 1 - sm(-10, 6, z), u = 1 - sm(-4, 8, x); return [2.6 * u * (0.4 + 0.6 * w), -0.8 * w - 0.4 * u, 3.0 * w]; } },   // 胆嚢摘出術の体位
];""")
# ---- 大網・小腸：挙上中のずれ ----
rep("    for (let q = 0; q < 3; q++) a[k + q] = OM.hang[k + q] + (OM.flip[k + q] - OM.hang[k + q]) * e + OM.cur[k + q] * (1 - e) * wt;","    for (let q = 0; q < 3; q++) a[k + q] = OM.hang[k + q] + (OM.flip[k + q] - OM.hang[k + q]) * e + (OM.cur[k + q] * wt + GB.om[k + q] * GB.e) * (1 - e);")
rep("function setOmentum(f, quiet) { OM.flipped = f;","function setOmentum(f, quiet) { if (f && GB.stage) setGB(0, true); OM.flipped = f;")
rep("  SI.retract = on; setPose(pose, true);","  if (on && GB.stage) setGB(0, true); SI.retract = on; setPose(pose, true);")
rep("if (SI.retract) SI.tgt[k].add(V3(...RETRACT(p.x, p.y, p.z))); });","if (SI.retract) SI.tgt[k].add(V3(...RETRACT(p.x, p.y, p.z))); if (GB.stage) GBF.si(p, SI.tgt[k]); });")
# ---- 本体 ----
rep("/* ================= スコープ ================= */\nconst PORTS = [",open(ROOT+'gb.js',encoding='utf-8').read()+"\n/* ================= スコープ ================= */\nconst PORTS = [")
rep("const ALB = { liver: 0.13, spleen: 0.12, gb: 0.25,","const ALB = { cov: 0.8, hdl: 0.8, cysd: 0.3, cysa: 0.2, cnode: 0.3, grasp: 0.3, liver: 0.13, spleen: 0.12, gb: 0.25,")
rep("""{ k: 'ringL', ja: '左内鼠径輪', p: RINGS[1], m: null });""","""{ k: 'ringL', ja: '左内鼠径輪', p: RINGS[1], m: null }, ...GB.labels());""")
rep("    e.style.display = vis ? '' : 'none'; if (vis) { e.style.left = s.x + 'px'; e.style.top = s.y - 6 + 'px'; }\n  }\n}","    e.style.display = vis ? '' : 'none'; if (vis) { e.style.left = s.x + 'px'; e.style.top = s.y - 6 + 'px'; }\n  }\n  const on = new Set(list.map((L) => L.k)); for (const k in labelEls) if (!on.has(k)) labelEls[k].style.display = 'none';   // 一覧で隠した構造の名前が、元の位置に残っていた\n}")
rep("  $('tbSI').lastChild.textContent = SI.retract ? '戻す' : 'よける';","  $('tbSI').lastChild.textContent = SI.retract ? '戻す' : 'よける';\n  $('tbGB').lastChild.textContent = ['挙上', '剥離', '戻す'][GB.stage];")
rep("  SI.retract = false; setPort(0, true); setPose(0, true); setOmentum(false, true); S.contact = 0;","  SI.retract = false; GB.stage = 0; GB.a = GB.b = 0; GB.dirty = true; setPort(0, true); setPose(0, true); setOmentum(false, true); S.contact = 0;")
rep("  if (['Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'].includes(e.code)) setPose(+e.code.slice(-1) - 5);","  if (e.code === 'KeyP') setGB((GB.stage + 1) % 3);\n  if (['Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0'].includes(e.code)) setPose((+e.code.slice(-1) + 5) % 10);")
rep("$('tbSI').onclick = () => setRetract(!SI.retract);","$('tbSI').onclick = () => setRetract(!SI.retract);\n$('tbGB').onclick = () => setGB((GB.stage + 1) % 3);")
rep("const p1 = performance.now(); updateOmentum(dt);","const p1 = performance.now(); updateGB(dt); updateOmentum(dt);")
rep("${OM.flipped ? ' · 大網めくり' : ''}`","${OM.flipped ? ' · 大網めくり' : ''}${['', ' · 胆嚢挙上', ' · Calot三角 剥離後'][GB.stage]}`")
# ---- 一覧：表示の状態を、一覧（io）と段階（so）に分ける ----
rep("""IT('肝十二指腸間膜（小網）', [LOMEN.hd], { clear: true }),""","""IT('肝十二指腸間膜（小網）', [LOMEN.hd, LOMEN.hdl], { clear: true }),""")
rep("""  ['腹壁・後腹膜', [IT('腹壁（壁側腹膜）', [wall]),""","""  ['Calot三角（胆嚢の挙上 P で見る）', [IT('胆嚢管', [byKey('cysd')], { gb: 2 }), IT('胆嚢動脈', [byKey('cysa')], { gb: 2 }), IT('胆嚢管リンパ節', [byKey('cnode')], { gb: 2 }), IT('把持鉗子', GB.tools.map((t) => t.m), { gb: 1 })]],
  ['腹壁・後腹膜', [IT('腹壁（壁側腹膜）', [wall]),""")
rep("function setItem(it, on) { it.on = on; for (const m of it.meshes) { m.visible = on; m.userData.off = !on; }","function setItem(it, on) { it.on = on; for (const m of it.meshes) { m.userData.io = !on; visOf(m); }")
rep("  toast(it.on ? it.ja : `${it.ja}（非表示中）`);","  toast(!it.on ? `${it.ja}（非表示中）` : (it.gb ?? 0) > GB.stage ? `${it.ja}：胆嚢の挙上（P）を${it.gb}回押すと見えます` : it.ja);")
rep("for (const m of new Set([...pickables, ...solids, LOMEN.hd])) if","for (const m of new Set([...pickables, ...solids])) if")
rep("window.__lv = { get W() { return W; },","window.__lv = { GB, GBF, setGB, snapAbd, get W() { return W; },")
rep("let siT = 0;\nfunction updateSI(dt) {","""let siT = 0;
function snapAbd() {                                      // 動きの途中を飛ばして、体位・大網・胆嚢を最後の状態にする（アトラスに入るとき。アトラスの間は動きの計算をしない）
  GB.a = GB.stage > 0 ? 1 : 0; GB.b = GB.stage > 1 ? 1 : 0; GB.dirty = true; updateGB(0);
  OM.a = OM.flipped ? 1 : 0; OM.cur.set(OM.tgt); OM.dirty = true; updateOmentum(0);
  SI.cur.forEach((c, k) => c.copy(SI.tgt[k])); SI.dirty = true; siT = 0; updateSI(0);
}
function updateSI(dt) {""")
rep("    if (kind === 'abd') { saveAbd();","    if (kind === 'abd') { snapAbd(); saveAbd();")
rep("名前を押すと、その構造が光ります。肝十二指腸間膜の「中を透かす」で門脈・固有肝動脈・総胆管が見えます。","名前を押すと、その構造が光ります。肝十二指腸間膜の「中を透かす」で門脈・固有肝動脈・総胆管・総肝管が見えます。")
open(S+'main.js','w',encoding='utf-8').write(m); print('patched',len(m))
