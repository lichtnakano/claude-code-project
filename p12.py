"""V20：画質を 3 段階（軽量・標準・高精細）にして描画を軽くし、選んだモードの領域だけを組み立てる構成に作り替える"""
import pathlib,re; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:110]); m=m.replace(a,b)
def cut(a,b,put='',incl=False):                          # a から b の手前まで（incl なら b も含めて）を取り除いて返し、その場所に put を置く
    global m; assert m.count(a)==1,(m.count(a),a[:110]); i=m.index(a); j=m.index(b,i+len(a))+(len(b) if incl else 0); t=m[i:j]; m=m[:i]+put+m[j:]; return t
def line(a,put=''):                                      # a で始まる 1 行
    return cut(a,'\n',put,True)

# ================= 1. 形状データ：腹腔（lx）と胸腔（tx）を分け、要るほうだけを最初に使うときに展開する =================
rep("const PK = openPack(await readPack($('lx').textContent)); $('lx').remove(); const D = PK.D;      // D の各欄は「どのメッシュの何番目の値か」を指すだけで、形は b64() で取り出すときに初めて展開する","""/* 形状データは腹腔（lx）と胸腔（tx）に分けて埋め込み、選ばれたモードで要るほうだけを、最初に使うときに展開する（V20）。
   D・TD の各欄は「どのメッシュの何番目の値か」を指すだけで、形は b64()・tb64() で取り出すときに初めて作る */
let PK = null, D = null, TK = null, TD = null;
const unpackOf = async (id) => { const e = $(id), P = openPack(await readPack(e.textContent)); e.remove(); return P; };""")
line("const TD = PK.TD;")
rep("const q = b64(d.p, Int16Array), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 100;\n  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(b64(d.i, Uint16Array), 1));\n  g.computeVertexNormals(); return g;",
    "const q = TK.get(d.p), p = new Float32Array(q.length); for (let i = 0; i < q.length; i++) p[i] = q[i] / 100;\n  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(TK.get(d.i), 1));\n  g.computeVertexNormals(); return g;")

# ================= 2. 設定と描画の準備 =================
line("const SETK = 'lapview.set.v1', SETS = { mode: 0 };"); line("const setSave = () =>")
cut("const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });","const scene = new THREE.Scene();","""/* 設定：操作の向き（mode）、画質（q）、小窓を出すか（ins）。この端末に覚えておく。URL に ?q=0〜2 を付けると、そのページでは画質をその段に固定する（自動の切り替えもしない） */
/* どの版か（V20）：all は単一版。モード別ビルド（./all.sh split）では、src/build.py が lap（腹腔鏡と腹部の学習）・vats（胸腔鏡と胸部の学習）・atlas（3D アトラス）に置き換える */
const BUILD = 'all', HASM = { learn: BUILD !== 'atlas', lap: /all|lap/.test(BUILD), vats: /all|vats/.test(BUILD), atlas: /all|atlas/.test(BUILD) };
const SETK = 'lapview.set.v1', SETS = { mode: 0, q: 0, ins: 1 }; try { Object.assign(SETS, JSON.parse(localStorage.getItem(SETK) || '{}')); } catch { /* 保存できない環境 */ }
const setSave = () => { try { localStorage.setItem(SETK, JSON.stringify(SETS)); } catch { /* 同上 */ } }; if (![0, 1, 2].includes(SETS.q)) SETS.q = 0;
/* 画質（V20）。0 軽量：軽い材質を画面へ直接描く　1 標準：軽い雑音と MeshStandardMaterial、レンズのゆがみ　2 高精細：V19 と同じ材質と後処理 */
const QN = ['軽量', '標準', '高精細'], QT = ['動きの軽さを優先した初期設定。細かな凹凸・毛細血管の網・縁のなめらかさ・レンズのゆがみを省きます。', '凹凸、縁のなめらかさ、レンズのゆがみを加えます。', 'これまでの版（Version 19 まで）と同じ、いちばん細かい描画です。グラフィックス性能に余裕のある PC に向きます。'], QURL = /[?&]q=([012])\\b/.exec(location.search);
let QUALITY = QURL ? +QURL[1] : SETS.q, DYN = 1;                // DYN：解像度の自動調整（adaptRes）
const prFor = () => Math.min(QUALITY === 2 ? 2 : TOUCH ? 1.25 : 1.5, devicePixelRatio) * DYN;
let renderer = null, composer = null, bloom = null;            // WebGL は、モードを選んで描き始めるときに用意する（入口では使わない）
""")
cut("// 後処理を通す画面は、キャンバスのアンチエイリアスが効かない。","const LapCam = new ShaderPass({")
cut("composer.addPass(new OutputPass());","addEventListener('resize', resize); resize();","""/* 描画の用意。軽量では後処理を作らず、画面へ直接描く。標準・高精細は、マルチサンプルの描画先に描いてから後処理を通す（後処理を通すとキャンバスのアンチエイリアスは効かないので、描画先の側で行う） */
function initGL() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0; renderer.autoClear = false;
  canvas.addEventListener('webglcontextrestored', () => { TEX.ok = false; INS.sig = ''; texReady(); wake(); });      // GPU が一度止まって戻ったとき：焼き付けた画像と小窓を描き直す（形は three.js が送り直す）
}
function dropPost() { if (!composer) return; for (const p of composer.passes) if (p !== LapCam && p.dispose) p.dispose(); composer.dispose(); composer = bloom = null; }
function initPost() {
  dropPost(); LENS.k = QUALITY ? 0.045 : 0; if (!QUALITY) return;
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: QUALITY === 2 && !TOUCH ? 4 : 2 }));
  composer.addPass(new RenderPass(scene, camera));
  if (QUALITY === 2) { bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.32, 0.35, 0.82);
    bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace('vec3 luma', 'texel.rgb = min( texel.rgb, vec3( 6.0 ) ); vec3 luma');      // 反射の強い 1 画素が、にじみの処理で白い四角形に広がるのを防ぐ
    composer.addPass(bloom); }
  composer.addPass(new OutputPass()); composer.addPass(LapCam);                      // 色調の調整はトーンマッピング後（表示の色空間）で行う
}
function resize() {
  const pr = prFor(), w = innerWidth, h = innerHeight;
  if (renderer && GPU.on) { renderer.setPixelRatio(pr); renderer.setSize(w, h, false); if (composer) { composer.setPixelRatio(pr); composer.setSize(w, h); } }
  camera.aspect = w / h; LENS.a = camera.aspect; LENS.m = 1 + (LENS.k ? LENS.k + 0.005 : 0) * 0.25 * (1 + LENS.a * LENS.a); LapCam.uniforms.uM.value = LENS.m;
  camera.fov = Math.atan(Math.tan(35 * Math.PI / 180) * LENS.m) * 360 / Math.PI; camera.updateProjectionMatrix();
  LapCam.uniforms.uRes.value.set(w * pr, h * pr); LapCam.uniforms.uAspect.value = w / h;
  if (bloom) bloom.resolution.set(w / 2, h / 2);
}
const GPU = { on: false };                                     // 頂点バッファと描画先を使っている間は true（入口へ戻ると解放して false）
""")

# ================= 3. 腹腔モデル：読み込み時に作っていた文を buildAbd() に集める =================
A0='/* ================= モデル ================= */\n'; A1='/* ================= スコープ ================= */\n'
i0=m.index(A0); i1=m.index(A1); sec=m[i0+len(A0):i1].split('\n')
STAY={'b64','ART','Z_BRIM','DEEP','POSES','_rv','_sp','RETRACT','pvOf','wallPt','colorize','tube','along','visOf','apTo'}      # データを使わない値と関数は、これまでどおり先に定義しておく
HOIST=[]; keep=[]; build=[]; cur=None; com=False; note=[]
def flush():
    global cur,note
    if cur is None: return
    t='\n'.join(cur); h=cur[0]; mm=re.match(r'(const|let) (\w+)',h)
    if h.startswith('function ') or (mm and mm.group(2) in STAY): keep.extend(note+cur)
    else:
        if mm: HOIST.append(mm.group(2)); cur[0]=h[len(mm.group(1))+1:]
        build.extend(note+cur)
    cur=None; note=[]
for l in sec:
    if com: note.append(l); com='*/' not in l; continue
    top=l and l[0] not in ' \t})]'
    if top and (l.startswith('//') or l.startswith('/*')):
        flush(); note.append(l); com=l.startswith('/*') and '*/' not in l; continue
    if top: flush(); cur=[l]
    elif cur is None: note.append(l)
    else: cur.append(l)
flush(); build.extend(note)
HOIST+=['WP','WL','NE','ZBOT']                            # 1 つの宣言に並んでいた残りの名前
assert set(HOIST)=={'ORG','organs','pickables','WZ','WP','WL','NE','ZTOP','ZBOT','LIG','WTG','HOLES','deepMeshes','LOMEN','RET','pose','SI','ROOT','MES','OM','OC','siT','wallMat','wall','solids','PEL','SIG','marks','UMB','LT','teresPts','BL','RINGS','GBF','AP','GB','R4U'},sorted(HOIST)
m=m[:i0]+A0+'@@STATE@@\n'+'\n'.join(keep)+'\n@@BUILD@@\n'+m[i1:]

# ---- 後ろの節から、組み立てに含める文を移す ----
B2=[]
B2.append(cut("const PORTS = [\n","];\n",'',True).replace('const PORTS','PORTS',1))
B2.append(line("ext.add(new THREE.Mesh(PEL.wallFull,"))
B2.append(line("const portDots = PORTS.map(").replace('const portDots','portDots',1))
B2.append(cut("{\n  const LI = Object.fromEntries(PEL.lab.map(","\n}\n",'',True))
B2.append(cut("PEL.HID = new Set(); PEL.bare = false;\n{","\n}\n",'',True))
B2.append(cut("const GROUPS = [\n","\n];\n",'',True).replace('const GROUPS','GROUPS',1))
B2.append(line("const ITEMS = GROUPS.flatMap(").replace('const ITEMS','ITEMS',1))
B2.append(cut("{\n  const box = $('plist');","\n}\n",'',True))
B2.append(line("for (const m of new Set([...pickables, ...solids])) if (m.geometry) lazyTree(m.geometry);"))
line("PEL.ready = true;"); line("setPort(0, true); updateScope(0.016, 0);")

STATE="""/* 腹腔・骨盤のモデルは、腹腔を使うモードを初めて選んだときに buildAbd() で組み立てる（V20）。それまでは、ほかのモードの処理が参照しても困らない空の値を入れておく。
   毎フレームの計算で使うもの（大網の格子 OC など）は、let で後から代入すると V8 が定数として扱えず、計算が 15 % ほど遅くなる。const の空のオブジェクトを用意し、組み立てのときに中身を入れる */
const ORG = {}, WZ = [], WP = [], WL = [], WTG = {}, LOMEN = {}, RET = {}, SI = {}, MES = {}, OM = {}, OC = {}, SIG = {}, AP = {}, GB = { stage: 0 }, R4U = {}, PEL = { sex: 'm', win: '', ut: 0, cut: 0, tri: false, UT: { a: 1, follow: [] } };
const NE = 2.6;                                                // 腹壁の断面（超楕円）の指数
let organs, pickables = [], ZTOP, ZBOT, LIG, HOLES = {}, deepMeshes = [], pose = 0, ROOT, siT = 0, wallMat, wall, solids = [], marks, UMB, LT, teresPts, BL, RINGS, GBF, PORTS = [], portDots = [], GROUPS = [], ITEMS = [];
const BUILT = { abd: false, tx: false };"""
import re as _re
BT='\n'.join(build)+'\n'+''.join(B2)
for n in 'WTG LOMEN RET SI MES OM OC SIG AP GB R4U PEL'.split():
    a=_re.findall(r'(?m)^'+n+r' = \{.*$',BT); assert len(a)==1,(n,len(a)); l=a[0]; d=0                             # 1 行に収まるオブジェクトの終わりを数えて、Object.assign に包む
    i=l.index('{')
    for j in range(i,len(l)):
        d+=(l[j]=='{')-(l[j]=='}')
        if d==0: break
    assert l[j+1]==';',(n,l[j:j+5]); BT=BT.replace(l,f'Object.assign({n}, {l[i:j+1]})'+l[j+1:],1)
a='ORG = {\n'; assert BT.startswith(a) and ('\n'+a) not in BT; k=BT.index('\n};'); BT='Object.assign(ORG, {\n'+BT[len(a):k]+'\n});'+BT[k+3:]
a='WZ = D.wall.z, WP = D.wall.p, WL = D.wall.lift, NE = 2.6;'; assert BT.count(a)==1; BT=BT.replace(a,'WZ.push(...D.wall.z); WP.push(...D.wall.p); WL.push(...D.wall.lift);')
m=m.replace('@@STATE@@',STATE,1).replace('@@BUILD@@\n',"/* 腹腔・骨盤のモデルの組み立て（V19 までは読み込み時に並んでいた文を、順序を変えずにまとめたもの） */\nfunction buildAbd() {\n"+BT+"PEL.ready = true; abdWorld(); setPort(0, true); updateScope(0.016, 0);\n}\n",1)

# ================= 4. いまスコープを入れている空間 =================
rep("const W = { kind: 'abd', scene, ports: PORTS, solids, pickables, wall, up: V3(0, 1, 0), fwd: V3(0, 0, -1), pmin: -0.05, pmax: 1.52 };",
"""const W = { kind: '', scene, ports: [], solids: [], pickables: [], wall: null, up: V3(0, 1, 0), fwd: V3(0, 0, -1), pmin: -0.05, pmax: 1.52 };
const abdWorld = () => Object.assign(W, { kind: 'abd', scene, ports: PORTS, solids, pickables, wall, up: V3(0, 1, 0), pmin: -0.05, pmax: 1.52, labels: null, hud2: null, pre: null, inset: insetAbd });""")

# ================= 5. 小窓（体の外から見た図）：専用の描画先に描き、動いたときだけ、1 秒に 12 回まで描き直す =================
rep("import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';","import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';\nimport { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';")
rep("  $('insetCap').textContent = TOUCH ? '外から見たスコープ' : '体の外から見たスコープ · ' + EXT_VIEWS[extView].n;\n}\n","""  $('insetCap').textContent = TOUCH ? '外から見たスコープ' : '体の外から見たスコープ · ' + EXT_VIEWS[extView].n;
}
/* 小窓の描画（V20）。小窓は専用の描画先に描き、本画面を描くたびにそこから写す。描き直すのは、スコープ・臓器・表示が動いたときだけで、1 秒に 12 回まで。
   動きがなければ描き直さない。小窓を消しているとき（SETS.ins = 0）は何もしない */
const INS = { rt: null, q: null, t: 0, sig: '', mv: 0, n: 0, ease: false, k: '', r: null, gap: 83 };
function insRect() { const k = `${innerWidth} ${innerHeight} ${document.body.className}`; if (INS.k !== k) { INS.k = k; const b = $('inset').getBoundingClientRect(); INS.r = b.width ? { x: b.left, y: innerHeight - b.bottom, w: b.width, h: b.height } : null; } return INS.r; }
const visSig = (sc) => { let h = 0; sc.traverse((o) => { if (o.isMesh) h = (Math.imul(h, 31) + (o.visible ? 1 : 0) + 2 * Math.round((o.material.opacity ?? 1) * 64)) | 0; }); return h; };
function drawInset(now) {
  const r = insRect(); if (!r) return; const pr = prFor(), w = Math.max(2, Math.round(r.w * pr)), h = Math.max(2, Math.round(r.h * pr)), ex = renderer.toneMappingExposure;
  if (!INS.rt) { INS.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: QUALITY ? 4 : 0 }); INS.sig = ''; }
  else if (INS.rt.width !== w || INS.rt.height !== h) { INS.rt.setSize(w, h); INS.sig = ''; }
  if (!INS.q) INS.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tD: { value: null } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'uniform sampler2D tD; varying vec2 vUv; void main(){ gl_FragColor = vec4(texture2D(tD, vUv).rgb, 1.0);\\n#include <tonemapping_fragment>\\n#include <colorspace_fragment>\\n}' }));
  renderer.toneMappingExposure = 1;
  if (!INS.sig || now - INS.t >= INS.gap) {
    const g = [_tip.x, _tip.y, _tip.z, _vw.x, _vw.y, _vw.z, _up.x, _up.y, _up.z].map((v) => Math.round(v * 60)).join() + `|${S.port}|${extView}|${AID.a > 0.02 ? Math.ceil(AID.a * 4) : 0}|${INS.mv}|${visSig(W.scene)}`;
    if (g !== INS.sig || INS.ease) { AID.dt = Math.min(0.25, (now - INS.t) / 1000); INS.sig = g; INS.t = now; INS.n++;
      if (extCam.aspect !== r.w / r.h) { extCam.aspect = r.w / r.h; extCam.updateProjectionMatrix(); }
      renderer.setRenderTarget(INS.rt); renderer.setClearColor(0x0a0b18, 1); renderer.clear(); renderer.setClearColor(0x000000, 1); W.inset(); INS.ease = XF.mv > 0.03; }
  }
  renderer.setRenderTarget(null); renderer.setViewport(r.x, r.y, r.w, r.h); INS.q.material.uniforms.tD.value = INS.rt.texture; INS.q.render(renderer); renderer.setViewport(0, 0, innerWidth, innerHeight); renderer.toneMappingExposure = ex;
}
/* 腹腔の小窓。小さいので、組織の材質の代わりに、色と透明度だけを写した軽い材質（extMatOf）で描く。解剖の確認用に、深部の構造も出す */
function insetAbd() {
  drawExt(); wall.visible = false; ext.visible = true; extLight.visible = extDir.visible = true; scopeLight.visible = scopeLight2.visible = false; fill.intensity = 0.4; scene.fog.far = 1e4;
  for (const m of deepMeshes) m.visible = !(PEL.sex === 'f' && /^(dd|tes)/.test(m.userData.key)); RET.mesh.visible = PEL.grp.visible = false;
  const sw = []; scene.traverse((o) => { if (o.isMesh && o.material.userData.tissue) { sw.push(o, o.material); o.material = extMatOf(o.material); } });
  renderer.render(scene, extCam); for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1]; abdShow();
}
/* 腹腔の本画面で見せるもの：深部の構造は腹膜の下にあって見えない。肝十二指腸間膜を半透明にしたときと、後腹膜を外したときだけ中身を出す */
function abdShow() {
  wall.visible = !wall.userData.off; ext.visible = false; extLight.visible = extDir.visible = false; scopeLight.visible = scopeLight2.visible = true; fill.intensity = 0.05; scene.fog.far = 46;
  for (const m of deepMeshes) m.visible = !!m.userData.show || PEL.bareOk(m.userData.key); RET.mesh.visible = !RET.mesh.userData.off; PEL.grp.visible = true;
}
/* 小窓の表示・非表示。基本操作の「手元と先端は逆に動く」のように、小窓を見比べる課題（HK.ins）では、消していても出す */
const insShow = () => document.body.classList.toggle('noins', !SETS.ins && !HK.ins);
function setInset(on, quiet) { SETS.ins = on ? 1 : 0; setSave(); insShow(); if (!quiet) toast(on ? '小窓（体の外から見た図）を表示' : '小窓を消した：小窓の描画も止まります'); syncBar(); }
""")
rep("XF.x += (cx - XF.x) * k; XF.y += (cy - XF.y) * k; XF.d += (D - XF.d) * k;","XF.x += (cx - XF.x) * k; XF.y += (cy - XF.y) * k; XF.d += (D - XF.d) * k; XF.mv = Math.abs(cx - XF.x) + Math.abs(cy - XF.y) + Math.abs(D - XF.d);")
rep("  AID.dt = dt;\n  if (dt > 0) { AID.v.lerp(","  if (dt > 0) { AID.v.lerp(")
# 胸腔鏡の小窓も同じ描画先に描く
rep("""  const ib = $('inset').getBoundingClientRect(), w = ib.width, h = ib.height, x = ib.left, y = innerHeight - ib.bottom;
  if (extCam.aspect !== w / h) { extCam.aspect = w / h; extCam.updateProjectionMatrix(); }
  const far = extCam.far; extCam.far = 400; extCam.updateProjectionMatrix();
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
  renderer.setClearColor(0x0a0b18, 1); renderer.clear(); renderer.setClearColor(0x000000, 1);
  const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; tHead.position.copy(extCam.position); tHead.target.position.set(0, 0, -26);
  vExt.visible = true; renderer.render(tScene, extCam); vExt.visible = false;
  renderer.toneMappingExposure = ex; renderer.setScissorTest(false); extCam.far = far; extCam.updateProjectionMatrix();
""","""  tHead.position.copy(extCam.position); tHead.target.position.set(0, 0, -26); vExt.visible = true; renderer.render(tScene, extCam); vExt.visible = false;
""")

rep("g.userData.m.opacity = AID.a; }","g.userData.m.opacity = Math.ceil(AID.a * 4) / 4; }")                                # 矢印は 4 段階で消す（消える間の描き直しを 4 回までにする）

# ================= 6. 描画のループ：モードに入っている間だけ回す。腹腔の計算は腹腔にいるときだけ =================
cut("// 解像度の自動調整：遅いフレーム（約38fps未満）が続いたら","const extMats = new Map();","""/* 描画の自動調整（V20）。1.5 秒の平均が 30 fps に届かないとき、1 段ずつ軽くする：まず解像度を 0.8 倍にし、それでも足りなければ画質を 1 段下げて解像度を戻す。
   軽量まで下げても足りないときは、解像度を 0.5 倍まで下げる。余裕が続けば解像度だけを戻す（画質まで自動で上げると、また重くなって行き来する）。
   省電力の設定などで 30 fps に固定された端末では、コマの間隔が 25 ms より短くなることがない。そのときは、ときどきコマが欠けただけで下げ続けないように、境を 27 fps にする。
   平均からは、いちばん長い 1 コマを除く。一度だけの引っかかり（不要になったメモリーの回収など）を、遅さが続いているとみなさないようにする */
const ADAPT = { t: 0, n: 0, s: 0, mx: 0, fast: 0, hold: 6, wait: 1, told: false, log: [] };
const adaptRest = (w = 0.6) => { ADAPT.t = ADAPT.n = ADAPT.s = ADAPT.mx = 0; ADAPT.wait = Math.max(ADAPT.wait, w); };
function adaptRes(dt) {
  if (ADAPT.wait > 0) { ADAPT.wait -= dt; return; }                                              // 始めた直後や切り替えた直後の引っかかりは数えない
  ADAPT.t += dt; ADAPT.n++; ADAPT.mx = Math.max(ADAPT.mx, dt); if (dt < 0.025) ADAPT.s++; if (ADAPT.t < 1.5) return;
  const fps = (ADAPT.n - 1) / (ADAPT.t - ADAPT.mx), lo = QUALITY ? 0.8 : 0.5, low = ADAPT.s < ADAPT.n * 0.1 ? 27 : 29.5; ADAPT.t = ADAPT.n = ADAPT.s = ADAPT.mx = 0; ADAPT.fps = fps;
  if (fps < low) { ADAPT.fast = 0;
    if (DYN > lo + 1e-3) { DYN = Math.max(lo, DYN * 0.8); if (ADAPT.up) { ADAPT.hold = Math.min(24, ADAPT.hold * 2); ADAPT.up = false; } resize(); if (!ADAPT.told) toast('動作を軽くするため、画面の解像度を自動で下げました'); ADAPT.told = true; }
    else if (QUALITY && !QURL) { DYN = 1; setQuality(QUALITY - 1, true); toast(`動作を軽くするため、画質を「${QN[QUALITY]}」に自動で切り替えました`); }
    else return; ADAPT.log.push([+fps.toFixed(1), QUALITY, +DYN.toFixed(2)]); adaptRest(); }
  else if (fps > 54 && DYN < 1) { ADAPT.fast += 1.5; if (ADAPT.fast >= ADAPT.hold) { DYN = Math.min(1, DYN / 0.8); if (DYN > 0.99) DYN = 1; ADAPT.fast = 0; ADAPT.up = true; resize(); ADAPT.log.push([+fps.toFixed(1), QUALITY, +DYN.toFixed(2)]); } } else ADAPT.fast = 0;
}
""")
rep("  let e = extMats.get(m);\n  if (!e) { e = new THREE.MeshLambertMaterial({ color: m.color, vertexColors: m.vertexColors, side: m.side }); extMats.set(m, e); }",
    "  const k = m.userData.F || m; let e = extMats.get(k);                       // 画質を変えても、同じ構造には同じ軽い材質を使う\n  if (!e) { e = new THREE.MeshLambertMaterial({ color: m.color, vertexColors: m.vertexColors, side: m.side }); extMats.set(k, e); }")
cut("function frame(now) {\n","/* ================= 構造の一覧（分類ごとの表示・非表示、選択、半透明） ================= */","""const LOOP = { on: false, id: 0 };
const tick = () => { if (LOOP.on) LOOP.id = requestAnimationFrame(frame); };
function runLoop() { gpuOn(); wake(); if (!LOOP.on) { LOOP.on = true; last = performance.now(); adaptRest(1); tick(); } }
function stopLoop() { LOOP.on = false; cancelAnimationFrame(LOOP.id); $('toast').classList.remove('show'); toastT = 0; }
/* 本画面を描く。軽量は画面へ直接、標準・高精細は後処理を通す */
function drawMain(dt) {
  if (composer) { composer.passes[0].scene = W.scene; composer.render(dt); return; }
  renderer.setRenderTarget(null); renderer.clear(); renderer.render(W.scene, camera);
}
/* 軽量では、レンズのくもり（臓器に触れたとき）と、骨盤を切り替えたときの暗転を、画面に重ねた幕で表す */
const VEIL = { k: 0 };
function veil() { const u = LapCam.uniforms, c = QUALITY ? 0 : u.uCut.value, s = QUALITY ? 0 : u.uSmear.value, k = Math.round(c * 60) * 100 + Math.round(s * 60); if (k === VEIL.k) return; VEIL.k = k; const e = $('veil'); e.style.opacity = c > 0 ? c.toFixed(3) : (s * 0.62).toFixed(3); e.style.backgroundColor = c > 0 ? '#000' : '#8d5a50'; }
function frame(now) {
  if (!LOOP.on) return; tick();                             // 次のコマを先に予約する（途中で例外が起きても、描画の繰り返しを止めない）
  const raw = clamp((now - last) / 1000, 0, 0.25), dt = Math.min(0.05, raw); last = now; const t = now / 1000;   // raw：自動調整用（打ち切ると、とても遅い端末でなかなか下がらない）。形の組み立てなどの長い処理の直後は、コマの時刻が runLoop で記録した時刻より前になるので、負にならないようにする
  if (MODE === 'atlas') { if (tCtl) tCtl.update(); if (still(tCam, A && A.kind === 'abd' ? scene : tScene, A ? (A.labels ? 1000 : 0) + (A.sel ? A.items.indexOf(A.sel) + 1 : 0) : 0) < 90 || !REST.on) { adaptRes(raw); atlasFrame(dt); } else { adaptRest(0); if (A) atLabels(); } toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show'); return; }   // アトラス表示（胸腔・腹腔、src/thorax.js）
  if (state === 'run') { scopeInput(dt); if (HK.pre) HK.pre(dt); if (REST.n < 80) adaptRes(raw); else adaptRest(0); }
  const abd = W.kind === 'abd', quiet = !(abd && (SI.dirty || SIG.dirty || OM.dirty || GB.dirty || AP.dirty || PEL.UT.a < 1 || PEL.cut > 0)) && settled(), calm = quiet && !(Math.abs(expoT - renderer.toneMappingExposure) > 0.01); if (!calm) REST.n = 0; if (!quiet) INS.mv++;
  REST.c = quiet && state === 'run' && abd ? REST.c + 1 : 0; if (REST.c === 30 && PEL.sex === 'f' && !PEL.UT.follow.length && PEL.UT.a >= 1) PEL.whole(PEL.UT.bind);
  const rest = REST.on ? still(camera, W.scene, S.port) : 0, skip = rest > 90 && rest % (rest > 600 ? 60 : 8) !== 0;                                       // スコープの視野：1.5 秒動きがなければ 8 コマに 1 回、10 秒では 60 コマに 1 回まで描画を減らす
  PROF.f0 = performance.now(); const p0 = PROF.f0; if (abd) { updateSI(dt); updateSig(dt); PEL.UT.step(dt); } const p1 = performance.now(); if (abd) { updateGB(dt); updateAP(dt); updateOmentum(dt); } const p2 = performance.now();
  if (state === 'run') lookStep(dt); updateScope(dt, t); if (state === 'run') aidStep(dt); const p3 = performance.now();
  PROF.si += p1 - p0; PROF.om += p2 - p1; PROF.scope += p3 - p2; PROF.n++;
  { const e = renderer.toneMappingExposure; renderer.toneMappingExposure += (expoT - e) * (1 - Math.exp(-(expoT < e ? 9 : 3) * dt)); }   // 暗くするのは速く、明るくするのはゆっくり（実機の AGC に近い）
  if (state === 'run') {
    senseT -= dt; if (senseT <= 0) { senseT = 0.12; const q = performance.now(); senseCenter(); PROF.sense += performance.now() - q; }
    labT -= dt; if (labT <= 0) { labT = 0.2; drawLabels(); } else if (showLabels) labMove();
    drawDirs(); if (HK.step) HK.step(dt); if (!LOOP.on) return;       // 学習の処理の中で入口へ戻ったときは、解放した資源を使って描かない
    const hs = `${Math.round(S.ob * 180 / Math.PI)}° SCOPE · PORT: ${W.ports[S.port].name}<br>${W.hud2 ? W.hud2() : `体位：${POSES[pose].n}${OM.flipped ? ' · 大網めくり' : ''}${['', ' · 胆嚢挙上', ' · Calot三角 剥離後'][GB.stage]}${AP.on ? ' · 虫垂間膜の展開' : ''}${PEL.sex === 'f' ? ' · 女性' : ''}${PWIN[PEL.win] ? ' · ' + PWIN[PEL.win][0] : ['', ' · 子宮を挙上', ' · 子宮を後方へ'][PEL.ut]}`}<br>挿入 ${S.depth.toFixed(1)} cm · 斜視の向き ${((((S.phi * 180 / Math.PI) % 360) + 540) % 360 - 180).toFixed(0)}°`; if (hs !== HUDS.s) { HUDS.s = hs; $('hudTR').innerHTML = hs; }
  }
  toastT -= dt; if (toastT <= 0) $('toast').classList.remove('show');
  if (skip) { PROF.frame += performance.now() - PROF.f0; return; }
  // 本画面
  renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  if (abd) abdShow(); else { scopeLight.visible = scopeLight2.visible = true; fill.intensity = 0.05; scene.fog.far = 46; if (W.pre) W.pre(dt, t); }
  { const q = performance.now(); if (state === 'run') agcStep(); PROF.agc += performance.now() - q; }
  PEL.cut = Math.max(0, PEL.cut - dt / 0.55); LapCam.uniforms.uCut.value = sm(0, 1, PEL.cut); LapCam.uniforms.uTime.value = t; veil();
  { const q = performance.now(); drawMain(dt); PROF.render += performance.now() - q; }
  if (QUALITY === 1) { AGC.q = quiet && camera.position.distanceTo(AGC.p) <= 0.3 * dt && camera.quaternion.angleTo(AGC.r) <= 0.03 * dt ? AGC.q + 1 : 0; AGC.p.copy(camera.position); AGC.r.copy(camera.quaternion); }      // スコープと臓器がほぼ止まっているコマの数（手ぶれは毎秒 0.02 cm ほどなので、止まっているとみなす）
  if (state === 'run') agcMeasure(dt);
  if (state === 'run' && !hudOff && W.inset) { const q = performance.now(); drawInset(now); PROF.ext += performance.now() - q; }      // 小窓（体の外から見た図）
  PROF.frame += performance.now() - PROF.f0;
}
""")

line("const MODEN = ")                                         # 使っていなかった定数

# ================= 7. 画面の操作：入口と 4 つのモード =================
rep("  if (!$('tbScope')) return;\n  $('tbScope').firstChild","  { const on = (id, v) => { const e = $(id); if (e) e.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === String(v))); }; on('segSex', PEL.sex); on('segScope', S.ob > 0.1 ? 30 : 0); on('segQ', QUALITY); on('segIns', SETS.ins); $('qualN').textContent = QT[QUALITY]; $('tbIns').lastChild.textContent = SETS.ins ? '消す' : '出す'; }\n  if (!W.ports[S.port]) return;                             // まだモードを選んでいない\n  $('tbScope').firstChild")
rep("on('plSex', PEL.sex); on('segSex', PEL.sex); on('plUt',","on('plSex', PEL.sex); on('plUt',")
rep("  if (W.kind !== 'abd') leaveVats();                      // 胸腔鏡から腹腔へ戻す（src/vats.js）\n","  if (W.kind !== 'abd') { leaveVats(); abdWorld(); }      // 胸腔鏡から腹腔へ戻す（src/vats.js）\n  runLoop();\n")
rep("function toMenu() { document.body.classList.remove('running'); state = 'menu'; show('menu', true); }\n$('goFree').onclick = start;\n","""/* ---- 入口と 4 つのモード（V20） ----
   入口（メニュー・学習の一覧）では、WebGL もモデルも使わない。モードを選んだときに、その領域（abd 腹腔・骨盤／tx 胸腔）の形状データを展開して組み立て、
   シェーダーを用意してから始める。入口へ戻ると描画を止め、GPU の頂点バッファ・描画先・テクスチャを解放する（形は CPU 側に残し、次に入るときに送り直す） */
const busy = (t) => { if (t) $('tbusy').textContent = t; $('tbusy').classList.toggle('on', !!t); };
const paint = () => new Promise((r) => { let n = 0; const f = () => { if (!n++) setTimeout(r, 0); }; requestAnimationFrame(f); setTimeout(f, 90); });      // 「組み立てています」の表示を出してから、重い処理に入る
const GO = { p: null, err: 0 };
function enter(f) { return GO.p || (GO.p = f().catch((e) => { GO.err++; console.error(e); closeMode(); show('learn', false); show('menu', true); toast('この端末では 3D の表示を始められませんでした', 'warn'); }).finally(() => { busy(''); GO.p = null; })); }
async function need(k, msg) {
  if (!BUILT[k]) { busy(msg || (k === 'abd' ? '腹腔・骨盤のモデルを組み立てています…' : '胸腔のモデルを組み立てています…')); await paint(); }
  gpuOn(); if (BUILT[k]) return;
  if (k === 'tx') { TK = await unpackOf('tx'); TD = TK.TD; BUILT.tx = true; return; }
  const t0 = performance.now(), sx = PEL.sex; PK = await unpackOf('lx'); D = PK.D; buildAbd(); PK.free(); BUILT.abd = true; if (sx === 'f') setPelvis('f', '', 0, true);
  PROF.build = Math.round(performance.now() - t0); await prewarm(); setTimeout(treeIdle, 300);
}
const openLap = () => enter(async () => { await need('abd'); start(); });
const openAtlas = (kind) => { if (kind === 'abd') { if (BUILT.abd && ATL.abd) { start(); enterAtlas('abd'); } else enter(async () => { await need('abd', '腹腔アトラスを組み立てています…'); start(); buildAbdAtlas(); enterAtlas('abd'); }); } else enterAtlas('thorax'); };
/* GPU の資源。gpuOn：描き始める前に描画先を用意する（頂点バッファは three.js が最初の描画で送る）　gpuOff：入口へ戻るときに解放する */
function gpuOn() { if (!renderer) initGL(); if (GPU.on) return; GPU.on = true; initPost(); resize(); INS.sig = ''; canvas.style.visibility = ''; }
function gpuOff() {
  if (!GPU.on) return; GPU.on = false; canvas.style.visibility = 'hidden'; dropPost(); if (INS.rt) { INS.rt.dispose(); INS.rt = null; }
  freeTree(scene); freeTree(tScene); freeTree(vScene); for (const s of ['r', 'l']) if (VS[s]) freeTree(VS[s].grp); for (const g of RET.G || []) freeGeo(g); if (INS.q) freeGeo(INS.q._mesh.geometry);
  dropAtlas(); for (const s of ['r', 'l']) if (VS[s] && s !== VS.side) VS[s] = null; renderer.renderLists.dispose(); renderer.setPixelRatio(1); renderer.setSize(2, 2, false);
}
/* 形の GPU バッファを消す。three.js の geometry.dispose() が消すのは、いま付いている属性のバッファだけなので、順番に使い回している控えの属性（ringAttrs）と、差し替える並びも、仮の形に付けて同じ手順で消す */
function freeGeo(g) {
  const f = g._listeners && g._listeners.dispose; if (!f || !f.length) return; const u = g.userData, X = [];
  if (u.ring) for (const s of u.ring.sets) X.push(...s); if (u.ix) X.push(...u.ix); if (u.full) X.push(u.full.ix);
  if (X.length) { const t = new THREE.BufferGeometry(); X.forEach((a, i) => t.setAttribute('x' + i, a)); t._listeners = { dispose: f.slice() }; t.dispose(); renderer.info.memory.geometries++; }
  g.dispose();
}
const freeTree = (o) => o.traverse((x) => { if (x.geometry) freeGeo(x.geometry); });
/* 腹腔アトラスだけで使う面（子宮の切り出しと、開いた視野の面）は、入口へ戻るときに捨てる。次に使うときに作り直す */
function dropAtlas() {
  const at = ATL.abd; if (!at) return; const keep = new Set(['m', 'f', PEL.cur]), dead = new Set(); ATL.abd = null; ATLB.clear(); for (const id of ['tlist', 'tinfo', 'tlabels']) $(id).innerHTML = '';      // 一覧の部品が持つ参照も外す
  for (const it of at.items) if (it.id === 'a_utero') dead.add(it.meshes[0]); for (const m of at.all) if (m) delete m.userData.item;
  for (const n in PEL.vs) if (!keep.has(n)) { for (const m of PEL.vs[n].on) dead.add(m); delete PEL.vs[n]; } for (const n in PEL.vs) for (const m of PEL.vs[n].on) dead.delete(m);
  for (const m of dead) { if (m.parent) m.parent.remove(m); freeGeo(m.geometry); for (const L of [PEL.all, pickables, solids]) { const i = L.indexOf(m); if (i >= 0) L.splice(i, 1); } }
}
/* 入口へ戻る前の片づけ */
function closeMode() {
  lookCancel(); if (MODE === 'atlas') leaveAtlas(); if (W.kind === 'vats') leaveVats(); document.body.classList.remove('running'); state = 'menu'; keys.clear();
  for (const k in labelEls) { labelEls[k].remove(); delete labelEls[k]; } $('ghint').classList.remove('on'); $('tell').classList.remove('on'); togglePanel(false); stopLoop(); gpuOff();
}
function toMenu() { closeMode(); show('menu', true); syncBar(); }
$('goFree').onclick = openLap;
""")
rep("['segQ', (v) => { QUALITY = +v; resize(); }]]","['segQ', (v) => setQuality(+v)], ['segIns', (v) => setInset(+v, true)]]")
rep("  if (e.code === 'KeyH') setHud(!hudOff);\n","  if (e.code === 'KeyH') setHud(!hudOff);\n  if (e.code === 'KeyG') setInset(!SETS.ins);\n")
rep("$('tbHud').onclick = () => setHud(!hudOff);","$('tbHud').onclick = () => setHud(!hudOff); $('tbIns').onclick = $('btnIns').onclick = () => setInset(!SETS.ins);")
rep("function toast(msg, kind = '') { const e = $('toast'); e.textContent = msg; e.className = 'show ' + kind; toastT = 2.2; }","function toast(msg, kind = '') { const e = $('toast'); e.textContent = msg; e.className = 'show ' + kind; toastT = 2.2; if (!LOOP.on) setTimeout(() => { if (!LOOP.on) e.classList.remove('show'); }, 2600); }")
rep("function setPelvis(sex, win = '', ut = 0, quiet) {\n","function setPelvis(sex, win = '', ut = 0, quiet) {\n  if (!BUILT.abd) { PEL.sex = sex; syncBar(); return; }                          // まだ組み立てていないときは、選んだ性別だけを覚えておく\n")
rep("function togglePanel(on) {","function togglePanel(on) { if (!BUILT.abd) return;")

# ---- 起動：入口を出すだけで、モデルは作らない ----
cut("async function prewarm() {\n","const treeIdle = ","""async function prewarm() {
  const t0 = performance.now(), sc = W.scene, mats = new Set(); sc.traverse((o) => { if (o.material && o.material.userData && o.material.userData.tissue) mats.add(o.material); });
  if (W.kind === 'abd') abdShow(); else scopeLight.visible = scopeLight2.visible = true;                                  // 本画面と同じ光の組み合わせ
  renderer.setRenderTarget(composer ? composer.readBuffer : null);                  // 本画面と同じ描画先（標準・高精細は後処理の描画先、軽量は画面）で用意する
  const flip = () => { for (const m of mats) { m.transparent = !m.transparent; m.needsUpdate = true; } };
  try { await renderer.compileAsync(sc, camera); flip(); await renderer.compileAsync(sc, camera); }   // 不透明・半透明の両方（透明度を変えると別のプログラムになる）
  catch (e) { console.warn('prewarm', e); }
  finally { flip(); renderer.setRenderTarget(null); }
  PROF.warm = Math.round(performance.now() - t0);
}
""")
line("const READY = prewarm().finally(")
i=m.index("window.__lv = {"); j=m.index("};\n",i); t=m[i+len("window.__lv = {"):j]
LAZY=set("ORG pickables PEL SIG GB GBF AP RINGS OM SI RET HOLES LOMEN ITEMS PORTS R4U renderer composer deepMeshes PORTS".split()); out=[]; seen=set()
depth=0; cur=''; parts=[]
for c in t:
    if c in '({[': depth+=1
    if c in ')}]': depth-=1
    if c==',' and depth==0: parts.append(cur.strip()); cur=''
    else: cur+=c
if cur.strip(): parts.append(cur.strip())
for p in parts:
    if p in seen or p=='READY': continue
    seen.add(p); out.append(f'get {p}() {{ return {p}; }}' if p in LAZY else p)
m=m[:i]+"window.__lv = { "+', '.join(out)+", get QUALITY() { return QUALITY; }, setQuality, INS, LOOP, GPU, BUILT, need, prewarm, setInset, SETS, PK: () => PK, visSig, openLap, openAtlas, closeMode, toMenu, "+m[j:]

# ================= 8. 3D アトラス =================
rep("function buildAbdAtlas() {\n","function buildAbdAtlas() {\n  snapAbd();                                                // 小腸などは最初の描画で形ができるので、腹腔鏡を一度も開いていないときは、ここで作る\n")
rep("""  if (kind === 'abd' && W.kind !== 'abd') leaveVats();   // 腹腔アトラスは腹腔鏡と同じシーン・光を使う
  const at = ATL[kind];
  if (!at || !at.built) { $('tbusy').classList.add('on'); setTimeout(() => { if (kind === 'thorax') buildThorax(); else buildAbdAtlas(); $('tbusy').classList.remove('on'); enterAtlas(kind); }, 30); return; }
""","""  const at = ATL[kind];
  if (!at || !at.built) { enter(async () => { busy(`${kind === 'thorax' ? '胸腔' : '腹腔'}アトラスを組み立てています…`); await paint(); await need(kind === 'thorax' ? 'tx' : 'abd', `${kind === 'thorax' ? '胸腔' : '腹腔'}アトラスを組み立てています…`); if (kind === 'thorax') buildThorax(); else { if (W.kind !== 'abd') start(); buildAbdAtlas(); } enterAtlas(kind); }); return; }
  if (W.kind === 'vats') leaveVats(); if (kind === 'abd') abdWorld();   // 腹腔アトラスは腹腔鏡と同じシーン・光を使う
  runLoop();
""")
rep("document.body.classList.toggle('atlas-abd', (kind === 'abd' && W.kind === 'abd') || (kind === 'thorax' && W.kind === 'vats')); $('tbLap').textContent = W.kind === 'vats' ? '← 胸腔鏡へ' : '← 腹腔鏡へ'; show('menu', false);",
    "document.body.classList.toggle('atlas-abd', kind === 'abd'); $('tbAtA').classList.toggle('on', kind === 'abd'); $('tbAtT').classList.toggle('on', kind !== 'abd'); freeTree(kind === 'abd' ? tScene : scene); show('menu', false);")
rep("toast((kind === 'abd' ? '腹腔アトラス' : '胸腔モード') + '：","toast((kind === 'abd' ? '腹腔アトラス' : '胸腔アトラス') + '：")
cut("$('goThorax').onclick = enterThorax;\n","$('tbMenuT').onclick = ","""$('goThorax').onclick = enterThorax; $('goAtlasA').onclick = () => openAtlas('abd');       // 腹腔は、体位・大網などを初期化してから外から見る
$('tbAtA').onclick = () => { if (!A || A.kind !== 'abd') openAtlas('abd'); }; $('tbAtT').onclick = () => { if (!A || A.kind !== 'thorax') openAtlas('thorax'); };
""")
rep("$('tbMenuT').onclick = () => { if (tCtl) tCtl.enabled = false; state = 'menu'; show('menu', true); };","$('tbMenuT').onclick = toMenu;")
line("addEventListener('keydown', (e) => { if (MODE === 'abd' && state === 'run' && e.code === 'KeyG') enterAtlas(")
rep("""    const rp = composer.passes[0]; rp.camera = tCam; rp.scene = scene; bloom.enabled = LapCam.enabled = false;
    renderer.setClearColor(0x0b0d18, 1); composer.render(dt); renderer.setClearColor(0x000000, 1);
    rp.camera = camera; bloom.enabled = LapCam.enabled = true; renderer.toneMappingExposure = ex;
""","""    renderer.setClearColor(0x0b0d18, 1); drawAtlas(scene, dt); renderer.setClearColor(0x000000, 1); renderer.toneMappingExposure = ex;
""")
rep("    renderer.setClearColor(0x0b0d18, 1); renderer.clear(); renderer.render(sc, tCam); renderer.setClearColor(0x000000, 1);\n",
    "    const ex = renderer.toneMappingExposure; renderer.toneMappingExposure = 1; renderer.setClearColor(0x0b0d18, 1); drawAtlas(sc, dt); renderer.setClearColor(0x000000, 1); renderer.toneMappingExposure = ex;\n")
rep("/* ---- 描画 ---- */\nconst _tv = V3();\n","""/* ---- 描画 ---- */
const _tv = V3();
/* 軽量は画面へ直接、標準・高精細はマルチサンプルの描画先に描いて縁をなめらかにする（ブルームとレンズの効果は使わない） */
const ATBG = new THREE.Color(0.012196, 0.013738, 0.024293);
function drawAtlas(sc, dt) {
  if (!composer) { renderer.setRenderTarget(null); renderer.clear(); renderer.render(sc, tCam); return; }
  const rp = composer.passes[0], bg = sc.background; if (sc === tScene) sc.background = ATBG;      // 後処理の色調の変換で背景が黒くならないように、変換後に元の色（#0b0d18）になる値を塗る
  rp.camera = tCam; rp.scene = sc; if (bloom) bloom.enabled = false; LapCam.enabled = false; composer.render(dt); rp.camera = camera; if (bloom) bloom.enabled = true; LapCam.enabled = true; sc.background = bg;
}
""")

# ================= 9. 胸腔鏡 =================
rep("""  if (!VS[side]) { $('tbusy').textContent = '胸腔鏡の視野を組み立てています…'; $('tbusy').classList.add('on');
    setTimeout(() => { buildVats(side); $('tbusy').classList.remove('on'); $('tbusy').textContent = '胸腔モデルを組み立てています…'; enterVats(side); }, 30); return; }
""","""  if (!VS[side]) { enter(async () => { busy(`${side === 'r' ? '右' : '左'}の胸腔鏡の視野を組み立てています…`); await paint(); await need('tx', '胸腔鏡の視野を組み立てています…'); buildVats(side); enterVats(side); stopLoop(); await prewarm(); runLoop(); toast(`${side === 'r' ? '右' : '左'}胸腔：${VS[side].ports[0].name}から挿入（肺は虚脱）`); }); return; }
""")
line("  if (W.kind === 'abd') VS.abd = { scene: W.scene, ports: W.ports,")
rep("  for (const sd of ['r', 'l']) if (VS[sd]) vScene.remove(VS[sd].grp);\n","  for (const sd of ['r', 'l']) if (VS[sd]) { vScene.remove(VS[sd].grp); if (sd !== side) freeTree(VS[sd].grp); }\n")
rep("  document.body.classList.add('running', 'vats'); state = 'run'; show('menu', false); showLabels = false;\n","  document.body.classList.add('running', 'vats'); state = 'run'; show('menu', false); showLabels = false; runLoop();\n")
rep("  if (W.kind !== 'vats' || !VS.abd) return;\n  Object.assign(W, VS.abd, { kind: 'abd', labels: null, hud2: null, pre: null, inset: null });\n","  if (W.kind !== 'vats') return; if (BUILT.abd) abdWorld(); else Object.assign(W, { kind: '', scene, ports: [], solids: [], pickables: [], wall: null, up: V3(0, 1, 0), labels: null, hud2: null, pre: null, inset: null });\n")
rep("$('goVats').onclick = () => enterVats(VS.side);","$('goVats').onclick = () => enterVats('r'); $('goVatsL').onclick = () => enterVats('l');")
rep("<kbd>G</kbd> 外から見る（胸腔アトラス）","<kbd>G</kbd> 小窓")

# ================= 10. 学習モード：始めるときに、要る領域だけを用意する =================
rep("  const side = c.side; if (!side) { if (MODE === 'atlas') leaveAtlas(); if (c.sex) setPelvis(c.sex, '', 0, true); start(); go(); return; }\n",
    "  const side = c.side, f = () => { if (MODE === 'atlas') leaveAtlas(); if (c.sex) setPelvis(c.sex, '', 0, true); start(); go(); };\n  if (!side) { if (BUILT.abd) f(); else { for (const id of ['menu', 'learn', 'result']) show(id, false); enter(async () => { await need('abd'); f(); }); } return; }\n")
rep("enterVats(side); const w = () => { if (W.kind","enterVats(side); const er = GO.err, w = () => { if (GO.err !== er) return; if (W.kind")
rep("lnOff(); document.body.classList.remove('running'); state = 'menu'; show('result', true);","lnOff(); document.body.classList.remove('running'); state = 'menu'; stopLoop(); show('result', true);")
rep("$('rsFree').onclick = () => { S.ob = obE; show('result', false); document.body.classList.add('running'); state = 'run'; syncBar(); };","$('rsFree').onclick = () => { S.ob = obE; show('result', false); document.body.classList.add('running'); state = 'run'; syncBar(); runLoop(); };")
rep("const CID = {};","/* モード別ビルド：その版に入っている領域の項目だけを残す（腹腔鏡版は腹腔、胸腔鏡版は胸腔） */\nif (BUILD !== 'all') for (const L of [COURSES, FIELDS]) for (let i = L.length - 1; i >= 0; i--) if (!!L[i].side !== (BUILD === 'vats')) L.splice(i, 1);\nconst CID = {};")
rep("    + LGROUP.map((","    + LGROUP.filter((g) => g[2].some((id) => CID[id])).map((")
rep("REC.d = { g: {}, p: {}, q: {}, z: {}, w: {} }; recSave(); lnHome(); };","for (const k in REC.d) for (const id in REC.d[k]) if (BUILD === 'all' || (k === 'z' ? FIELDS.some((F) => F.id === id) : CID[id.split('.')[0]])) delete REC.d[k][id]; recSave(); lnHome(); };")
rep("function lnHome() {\n  document.body.classList.remove('running'); state = 'menu'; show('menu', false);","function lnHome() {\n  closeMode(); show('menu', false);")
rep("$('goLearn').onclick = () => { if (MODE === 'atlas') leaveAtlas(); lnHome(); };","$('goLearn').onclick = lnHome;")
rep("return /^(Key[VGNXUTKPIOBL]|Digit[0-9])$/.test(e.code)","return /^(Key[VNXUTKPIOBL]|Digit[0-9])$/.test(e.code)")
rep("HK.names = s.nm ?? (s.ty === 'see' || s.ty === 'do' || s.ty === 'act'); HK.lock = null;","HK.names = s.nm ?? (s.ty === 'see' || s.ty === 'do' || s.ty === 'act'); HK.ins = /小窓/.test(`${s.t || ''}${s.d || ''}${s.q || ''}`); insShow(); HK.lock = null;")
rep("HK.names = true; HK.lock = null; HK.axm = false; showLabels = false; drawLabels(); setRing(0);","HK.names = true; HK.lock = null; HK.axm = false; HK.ins = false; insShow(); showLabels = false; drawLabels(); setRing(0);")
rep("\nsetMode(SETS.mode);","""
setMode(SETS.mode); insShow(); syncBar();
/* 入口を出す。URL に ?m=learn・lap・vats・vatsl・atlas・thorax を付けると、そのモードから始める（モード別に分けた版の入口からの移動に使う） */
function openHome() {
  document.querySelectorAll('[data-b]').forEach((e) => { if (!e.dataset.b.split(' ').includes(BUILD)) e.remove(); });            // この版にない部品を外す
  $('loading').remove(); canvas.style.visibility = GPU.on ? '' : 'hidden'; const q = /[?&]m=(\\w+)/.exec(location.search), f = q && { learn: HASM.learn && lnHome, lap: HASM.lap && openLap, vats: HASM.vats && (() => enterVats('r')), vatsl: HASM.vats && (() => enterVats('l')), atlas: HASM.atlas && (() => openAtlas('abd')), thorax: HASM.atlas && (() => openAtlas('thorax')) }[q[1]]; if (f) f();
}
window.__lv.READY = (async () => { openHome(); })();""")
# ================= 11. 材質：同じ構造に、画質ごとの材質を持たせる =================
rep("// type: 0 漿膜（小腸・胃） 1 肝臓","""/* 組織の材質（V20）。1 つの構造につき、画質ごとの材質（軽量・標準・高精細）を、使うときに作って組（F）にする。透明度・色・発光・切り口の状態は組で共有するので、
   どの画質の材質に書き込んだ値も、画質を切り替えたあとに引き継がれる。画質を変えたときは、swapMats() がメッシュの材質を同じ組の中で取り替える */
const SSK = { 0: 0.5, 1: 0.25, 2: 0.42, 3: 0.35, 4: 0.3, 5: 0.45, 6: 0.35, 7: 0.25, 8: 0.35, 9: 0.4, 11: 0.42 }, GRADE = { value: 1 }, INK = { value: 1 };
const tissue = (color, type, o = {}) => matQ({ a: [color, type, o], v: [], s: null, cut: false });
function matQ(F) {
  if (F.v[QUALITY]) return F.v[QUALITY];
  const [color, type, o] = F.a, first = F.v.find(Boolean), m = QUALITY === 2 ? tissueHi(color, type, o) : tissueSoft(QUALITY === 1, color, type, o); F.v[QUALITY] = m;
  if (!first) F.s = { opacity: m.opacity, transparent: m.transparent, depthWrite: m.depthWrite, side: m.side, forceSinglePass: m.forceSinglePass }; else { m.color = first.color; m.emissive = first.emissive; }
  for (const p in F.s) Object.defineProperty(m, p, { get: () => F.s[p], set: (v) => { F.s[p] = v; }, enumerable: true, configurable: true });
  Object.defineProperty(m, 'needsUpdate', { set: (v) => { if (v) for (const x of F.v) if (x) x.version++; }, configurable: true });
  if (o.cut) {                                             // 骨盤の腹膜：部分ごとに隠すときの切り口（aH > 0.5 の画素を捨てる）。使うときだけ PCUT を定義する
    const ob = m.onBeforeCompile, k = m.customProgramCacheKey(), IF = '\\n#ifdef PCUT\\n'; if (F.cut) m.defines.PCUT = '';
    m.onBeforeCompile = (sh, r) => { ob(sh, r); sh.vertexShader = IF + 'attribute float aH; varying float vH;\\n#endif\\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + IF + 'vH = aH;\\n#endif'); sh.fragmentShader = IF + 'varying float vH;\\n#endif\\n' + sh.fragmentShader.replace('void main() {', 'void main() {' + IF + 'if (vH > 0.5) discard;\\n#endif'); };
    m.customProgramCacheKey = () => k + 'cut'; }
  m.userData.tissue = true; m.userData.F = F; return m;
}
const cutOn = (m, on) => { const F = m.userData.F; if (F.cut === on) return; F.cut = on; for (const x of F.v) if (x) { if (on) x.defines.PCUT = ''; else delete x.defines.PCUT; } m.needsUpdate = true; };
function swapMats() {
  const f = (o) => { const F = o.material && o.material.userData && o.material.userData.F; if (F) o.material = matQ(F); };
  for (const r of [scene, tScene, vScene, VS.r && VS.r.grp, VS.l && VS.l.grp]) if (r) r.traverse(f); for (const L of [pickables, solids, PEL.all || []]) L.forEach(f);
}
/* 画質の切り替え。auto：動作が遅いときの自動切り替え（端末に覚えさせない） */
function setQuality(q, auto) {
  q = clamp(Math.round(+q) || 0, 0, 2); if (!auto) { SETS.q = q; setSave(); DYN = 1; ADAPT.told = false; ADAPT.hold = 6; }
  if (q !== QUALITY) { QUALITY = q; swapMats(); if (INS.rt) { INS.rt.dispose(); INS.rt = null; } if (GPU.on) initPost(); AGC.corr = 1; AGC.mt = 0; REST.n = 0; adaptRest(1); }
  document.body.classList.toggle('lite', !QUALITY); INK.value = QUALITY ? 1 : 0.4; VEIL.k = -1; resize(); texReady(); syncBar();
}
/* 軽量・標準で使う画像（起動後、最初に使うときに計算で作る。外部の画像は使わない）
   n：256×256 の繰り返しノイズ。R 大きなむら、G 細かいむら、B 小葉の境（2 次元のボロノイ）、A 小葉ごとの乱数。面の向きに応じて 3 方向から貼る
   o：大網の血管と脂肪の模様。V19 の計算式のまま一度だけ描いて画像にし、以後は読むだけにする（R 脂肪の厚さ、G 血管、B 静脈らしさ） */
const TEX = { n: null, o: null, ok: false };
function noiseTex() {
  if (TEX.n) return TEX.n; const N = 256, rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })(), D = new Uint8Array(N * N * 4), C = 14;
  const lay = (n) => { const g = Array.from({ length: n * n }, rnd), o = new Float32Array(N * N), ix = new Uint16Array(N), jx = new Uint16Array(N), f = new Float32Array(N); for (let x = 0; x < N; x++) { const u = x / N * n, i = Math.floor(u), t = u - i; ix[x] = i; jx[x] = (i + 1) % n; f[x] = t * t * (3 - 2 * t); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = ix[y] * n, b = jx[y] * n, k = f[x], h = f[y]; o[y * N + x] = (g[a + ix[x]] * (1 - k) + g[a + jx[x]] * k) * (1 - h) + (g[b + ix[x]] * (1 - k) + g[b + jx[x]] * k) * h; } return o; };
  const A = [lay(8), lay(17), lay(37), lay(61)], B = [lay(24), lay(53), lay(97), lay(128)], P = Array.from({ length: C * C }, () => [rnd(), rnd(), rnd()]);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const e = y * N + x, i = 4 * e, u = x / N * C, v = y / N * C, a = Math.floor(u), b = Math.floor(v); let d1 = 9, d2 = 9, id = 0;
    for (let p = -1; p <= 1; p++) for (let q = -1; q <= 1; q++) { const c = P[((b + q + C) % C) * C + (a + p + C) % C], dx = a + p + c[0] - u, dy = b + q + c[1] - v, d = Math.sqrt(dx * dx + dy * dy); if (d < d1) { d2 = d1; d1 = d; id = c[2]; } else if (d < d2) d2 = d; }
    D[i] = 255 * (0.5 * A[0][e] + 0.27 * A[1][e] + 0.15 * A[2][e] + 0.08 * A[3][e]); D[i + 1] = 255 * (0.5 * B[0][e] + 0.27 * B[1][e] + 0.15 * B[2][e] + 0.08 * B[3][e]); D[i + 2] = 255 * Math.min(1, (d2 - d1) / 0.4); D[i + 3] = 255 * id; }
  const t = TEX.n = new THREE.DataTexture(D, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const omenTex = () => (TEX.o || (TEX.o = new THREE.WebGLRenderTarget(1536, 768, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }))).texture;
function texReady() {                                      // 大網の模様を描く（GPU を解放したあとは描き直す）
  if (QUALITY === 2 || TEX.ok || !GPU.on || !BUILT.abd) return; TEX.ok = true; omenTex();
  const q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { uOne: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vUv;\\n' + GLSL + `
    void main(){
@@OMGL@@      float sel = mix(step(0.5, fract(cl * 0.37 + 0.2)), smoothstep(-0.15, 0.15, aV - aA), smoothstep(2.2, 1.9, d)); gl_FragColor = vec4(fat, ves, sel, 1.0); }` }));
  renderer.setRenderTarget(TEX.o); q.render(renderer); renderer.setRenderTarget(null); q._mesh.geometry.dispose(); q.material.dispose();
}
/* 軽量と標準の材質（V20）。軽量：MeshLambertMaterial＋頂点の色、ノイズ画像、簡易な照り返しとフレネル。標準：MeshStandardMaterial＋2 回の fbm と、fbm から作る凹凸。
   どちらも、組織の種類ごとの色のむら・脂肪の小葉・骨盤の腹膜の下の脂肪と筋・大網の血管は残し、毛細血管の網と細かなさざ波は省く */
const SOFT = {
  color: `#include <color_fragment>
    float lw = length(fwidth(vWP)) * 180.0, ks = uT == 2.0 ? 0.17 : uT == 11.0 ? 0.13 : 0.1, ld = log2(max(lw * ks, 1.0));   // ノイズ画像の縮小の段（枝分かれの前に、位置の変化量から求めておく）
    vec3 aN = abs(normalize(vWN)); aN = max(aN - 0.35, 0.0); aN /= aN.x + aN.y + aN.z + 1e-4; vec4 nz = vec4(0.0);
    if (aN.x > 0.0) nz += aN.x * textureLod(tN, vWP.yz * ks, ld); if (aN.y > 0.0) nz += aN.y * textureLod(tN, vWP.xz * ks, ld); if (aN.z > 0.0) nz += aN.z * textureLod(tN, vWP.xy * ks, ld);
    #ifdef TSTD
    float hB = fbm(vWP * (uT == 2.0 ? 3.2 : uT == 1.0 ? 4.5 : 2.4)), n1 = fbm(vWP * 1.7), n2 = hB;
    #else
    float n1 = nz.r, n2 = nz.g;
    #endif
    vec3 c = diffuseColor.rgb;
    if (uT == 1.0) c *= vec3(0.95, 0.93, 0.97) * (0.92 + 0.16 * n2);
    else if (uT == 2.0) { c *= 0.86 + 0.14 * nz.b + 0.1 * (n2 - 0.5); c *= mix(vec3(1.05, 1.0, 0.9), vec3(1.0, 0.86, 0.62), nz.a); c = mix(c, c * vec3(0.88, 0.68, 0.46), 0.4 * (1.0 - smoothstep(0.0, 0.45, nz.b)) * (0.45 + 0.55 * n1)); }   // 脂肪の小葉
    else if (uT == 10.0) {                                                                                                                                           // 肺：小葉の境に沿った、途切れがちな炭粉。ところどころ赤み
      float ed = (1.0 - smoothstep(0.02, 0.22, nz.b)) * smoothstep(0.5, 0.62, n2); c *= 0.89 + 0.18 * (n2 - 0.5); c = mix(c, c * vec3(1.05, 0.84, 0.88), 0.3 * smoothstep(0.48, 0.66, n1)); c = mix(c, vec3(0.2, 0.17, 0.19), ed * (0.18 + 0.28 * smoothstep(0.42, 0.62, n1))); }
    else c *= 0.86 + 0.2 * n1 + 0.1 * n2;
    #ifdef OMEN
    { vec4 b = texture2D(tO, vec2((vOm.x + 30.0) / 60.0, vOm.y / 24.0)); c = mix(vec3(0.765, 0.595, 0.391) * (0.9 + 0.2 * n2), c, b.r);                               // 大網の脂肪と血管
      c = mix(c, c * mix(vec3(0.7, 0.12, 0.1), vec3(0.44, 0.2, 0.32), b.b), b.g * mix(0.92, 0.72, b.r)); diffuseColor.a *= mix(0.9, 1.0, max(b.r, b.g * 0.6)); }
    #else
    if (uT == 11.0) {                                                                                                                                                // 骨盤の腹膜：下の脂肪と、前腹壁の筋・腱膜の線維
      float cell = smoothstep(0.0, 0.7, nz.b), pat = smoothstep(0.38, 0.62, n1), fk = vK.x * (0.3 + 0.7 * pat); c = mix(c, mix(vec3(0.80, 0.47, 0.17), vec3(0.86, 0.60, 0.30), nz.a) * (0.78 + 0.26 * cell), 0.8 * fk * (0.35 + 0.65 * cell)); c = mix(c, vec3(0.84, 0.62, 0.52), 0.32 * fk * (1.0 - cell));
      if (vK.y > 0.02) { float q = vWP.z + 0.34 * abs(vWP.x), l2 = log2(max(lw * 0.4, 1.0)), s1 = textureLod(tN, vec2(q * 0.36, vWP.x * 0.045), l2).r, s2 = textureLod(tN, vec2(q * 0.5, vWP.x * 0.05 + 0.3), l2).g, st = smoothstep(0.47, 0.62, 0.5 * s1 + 0.5 * s2);
        c = mix(c, c * vec3(0.92, 0.66, 0.62), 0.45 * vK.y * smoothstep(0.55, 0.3, s1)); c = mix(c, vec3(0.90, 0.74, 0.68), 0.6 * vK.y * st); }
      c = mix(c, c * vec3(0.9, 0.66, 0.64), 0.18 * vK.z); }
    #endif
    diffuseColor.rgb = c;`,
  normal: `#include <normal_fragment_begin>
    #ifdef DOUBLE_SIDED
    if (dot(normal, normalize(vViewPosition)) < -0.2) normal = -normal;
    #endif
    { vec3 Vw = normalize(vViewPosition); float nv = dot(normal, Vw); if (nv < 0.12) normal = normalize(normal + Vw * (0.12 - nv)); }`,
  bump: `#include <normal_fragment_maps>
    #ifdef TSTD
    normal = normalize(normal - (uT == 2.0 ? 0.03 : 0.022) * (1.0 - smoothstep(5.0, 25.0, lw)) * sgrad(hB, normal, -vViewPosition));   // 遠くでは凹凸が画素より細かくなり、ざらつきに見えるので弱める
    #endif`,
  light: `#include <lights_fragment_end>
    vec3 Lv = normalize(-vViewPosition), Ve = -Lv; float dv = length(vViewPosition), att = 36.0 / pow(max(dv, 0.8), 1.55);
    { float nl = dot(normal, Lv), wrap = clamp((nl + 0.7) / 1.7, 0.0, 1.0); vec3 tint = uT == 2.0 ? vec3(1.0, 0.74, 0.28) : uT == 1.0 ? vec3(0.5, 0.25, 0.31) : uT == 4.0 ? vec3(0.75, 0.7, 0.5) : vec3(0.92, 0.42, 0.45);   // 表面下散乱の近似（V19 と同じ）
      reflectedLight.directDiffuse += diffuseColor.rgb * tint * att * uSS * (max(wrap - max(nl, 0.0), 0.0) + 0.08) * RECIPROCAL_PI; }`,
  gloss: `{ vec3 nn = normalize(normal + 0.1 * vec3(n1 - 0.5, n2 - 0.5, 0.0)); float nv = clamp(dot(nn, Ve), 0.0, 1.0), f = pow(1.0 - clamp(dot(normal, Ve), 0.0, 1.0), 4.0);
      #ifdef TSTD
      outgoingLight += uG * att * 0.16 * pow(nv, 420.0) + diffuseColor.rgb * att * 0.05 * f;
      #else
      outgoingLight += uG * att * (0.2 * pow(nv, 420.0) + 0.02 * pow(nv, 40.0)) + diffuseColor.rgb * att * 0.05 * f;
      #endif
    }      // ぬれた面の照り返しと、縁の簡易フレネル
    #include <opaque_fragment>`,
  grade: `#include <dithering_fragment>
    #ifndef TSTD
    { vec3 k = clamp(gl_FragColor.rgb * vec3(1.04, 0.97, 0.95), 0.0, 1.0); gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(k, k * k * (3.0 - 2.0 * k), 0.25), uGr); }      // 内視鏡カメラの色調（標準・高精細では後処理が行う）
    #endif` };
function tissueSoft(std, color, type, o) {
  const p = { color, vertexColors: true, side: o.side ?? THREE.FrontSide, transparent: !!o.op, opacity: o.op ?? 1 }, mat = std ? new THREE.MeshStandardMaterial({ ...p, roughness: o.rough ?? 0.42 }) : new THREE.MeshLambertMaterial(p);
  const U = { uT: { value: type }, uSS: { value: o.ss ?? SSK[type] ?? 0.4 }, uG: { value: o.cc ?? 0.85 }, tN: { value: noiseTex() }, uOne: { value: 1 }, uGr: GRADE }; if (o.om) U.tO = { value: omenTex() };
  mat.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); const v = o.om ? '#define OMEN\\nvarying vec2 vOm;\\n' : 'varying vec3 vK;\\n';
    sh.vertexShader = 'varying vec3 vWP, vWN;\\n' + (o.om ? 'attribute vec2 aOm;\\n' : 'attribute vec3 aK;\\n') + v + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\\nvWP = (modelMatrix * vec4(position, 1.0)).xyz; vWN = mat3(modelMatrix) * normal; ' + (o.om ? 'vOm = aOm;' : 'vK = aK;'));
    let f = sh.fragmentShader; for (const [a, b] of [['color_fragment', SOFT.color], ['normal_fragment_begin', SOFT.normal], ['normal_fragment_maps', SOFT.bump], ['lights_fragment_end', SOFT.light], ['opaque_fragment', SOFT.gloss], ['dithering_fragment', SOFT.grade]]) f = f.replace(`#include <${a}>`, b);
    sh.fragmentShader = 'varying vec3 vWP, vWN; uniform float uT, uSS, uG, uGr; uniform sampler2D tN;\\n#ifdef OMEN\\nuniform sampler2D tO;\\n#endif\\n'.replace('#ifdef OMEN', v + '#ifdef OMEN') + (std ? '#define TSTD\\n' + GLSL + '\\n' : '') + f; };
  mat.defines = mat.defines || {}; mat.customProgramCacheKey = () => (std ? 'tissueStd' : 'tissueLite') + (o.om ? 'om' : ''); return mat;
}
// type: 0 漿膜（小腸・胃） 1 肝臓""")
i=m.index("          float xo = vOm.x, d = vOm.y;"); j=m.index("          vec3 win = vec3(0.9, 0.7, 0.46) * 0.85;"); OMGL=re.sub(r'(?m)^          ','      ',m[i:j].replace("float xo = vOm.x, d = vOm.y;","float xo = vUv.x * 60.0 - 30.0, d = vUv.y * 24.0;"))
m=m.replace('@@OMGL@@',OMGL,1)
rep("function tissue(color, type, o = {}) {\n  const mat = new THREE.MeshPhysicalMaterial(","function tissueHi(color, type, o) {      // 高精細：V19 と同じ材質\n  const mat = new THREE.MeshPhysicalMaterial(")
rep("  const SS = { 0: 0.5, 1: 0.25, 2: 0.42, 3: 0.35, 4: 0.3, 5: 0.45, 6: 0.35, 7: 0.25, 8: 0.35, 9: 0.4, 11: 0.42 };\n",""); rep("o.ss ?? SS[type] ?? 0.4","o.ss ?? SSK[type] ?? 0.4")
rep("  mat.userData.tissue = true;\n  return mat;\n}","  return mat;\n}")
# 骨盤の腹膜の切り口は、材質の側（o.cut）で用意する
rep("mat = tissue(0xffffff, 11, { vessel: 0.3, rough: 0.38, cc: 0.9, ccr: 0.12, scale: 1, bump: 0.9 });","mat = tissue(0xffffff, 11, { vessel: 0.3, rough: 0.38, cc: 0.9, ccr: 0.12, scale: 1, bump: 0.9, cut: 1 });")
rep("const M0 = PEL.vs.m.surf[0].material, ob = M0.onBeforeCompile, IF = '\\n#ifdef PCUT\\n', _a = V3()","const M0 = PEL.vs.m.surf[0].material, _a = V3()")
line("  M0.onBeforeCompile = (sh, r) => { ob(sh, r);"); line("  M0.customProgramCacheKey = () => 'pelvis';")
rep("  const pcut = (on) => { if ('PCUT' in M0.defines === on) return; if (on) M0.defines.PCUT = ''; else delete M0.defines.PCUT; M0.needsUpdate = true; };\n","  const pcut = (on) => cutOn(M0, on);\n")
# 重ね表示（三角・Rouvière 溝の線・表在血管）：軽量では画面へ直接描くので、色の変換を材質の側で行う（後処理の描画先に描くときは何もしない）
TM="\\n#include <tonemapping_fragment>\\n#include <colorspace_fragment>\\n}'"
rep("gl_FragColor = vec4(uC * uK, a * mix(0.92, 0.4, smoothstep(0.065 - w, 0.065 + w, vS))); }'","gl_FragColor = vec4(uC * uK, a * mix(0.92, 0.4, smoothstep(0.065 - w, 0.065 + w, vS)));"+TM)
rep("if (a < 0.02) discard; gl_FragColor = vec4(c * uK, a); }'","if (a < 0.02) discard; gl_FragColor = vec4(c * uK, a);"+TM)
rep("uniforms: { uPx: { value: 0.0016 } }, vertexShader: 'attribute vec3 aS;","uniforms: { uPx: { value: 0.0016 }, uInk: INK }, vertexShader: 'attribute vec3 aS;")
rep("fragmentShader: 'varying float vX, vA, vK; void main(){","fragmentShader: 'uniform float uInk; varying float vX, vA, vK; void main(){")
rep("gl_FragColor = vec4(mix(vec3(1.0), mix(vec3(0.62, 0.16, 0.13), vec3(0.42, 0.22, 0.42), vK), a), 1.0); }'","gl_FragColor = vec4(pow(mix(vec3(1.0), mix(vec3(0.62, 0.16, 0.13), vec3(0.42, 0.22, 0.42), vK), a), vec3(uInk)), 1.0); }'")
# 自動露出：軽量は見積もりだけ（画素を読まない）、標準は 1 秒ごと、高精細は V19 と同じ 0.2 秒ごとに読んで補正する
rep("  AGC.mt -= dt; if (AGC.mt > 0) return; AGC.mt = 0.2;","""  if (!QUALITY) return; AGC.mt -= dt; if (AGC.mt > 0) return;
  if (QUALITY === 1 && (AGC.q < 10 || Math.abs(Math.log(expoT / renderer.toneMappingExposure)) > 0.1)) return;      // 標準は 1 秒に 1 回しか読まない。動いている途中の画面や、露出が目標に追いつく前の画面で補正すると、次に読むまで暗すぎたり明るすぎたりする。スコープと臓器が 10 コマ止まり（見積もりの 25 点が一巡する）、露出も追いついてから読む
  AGC.mt = QUALITY === 2 ? 0.2 : 1;""")
rep("if (AGC.clip > 0.12) r = Math.min(r, 0.7);\n","if (AGC.clip > 0.12) r = Math.min(r, 0.7);\n  if (Math.abs(Math.log(r)) < 0.06) return;      // 目標との差が 6 % 未満なら動かさない（V19 では、センサーのノイズで露出がわずかに揺れ続け、止まっていても描画の間引きに入らない視野があった）\n")
rep("  expoT = clamp(Math.min(AGC.key / (AGC.mean + 1e-5), AGC.hi / (mx + 1e-5)) * AGC.corr, 0.01, 5);","  expoT = AGC.goal();")
rep("for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; AGC.pts.push(","AGC.q = 0; AGC.p = V3(); AGC.r = new THREE.Quaternion(); AGC.goal = () => (QUALITY < 2 ? litGoal() * AGC.corr : clamp(Math.min(AGC.key / (AGC.mean + 1e-5), AGC.hi / (AGC.max + 1e-5)) * AGC.corr, 0.01, 5));      // 見積もった明るさから決まる露出\nfor (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; AGC.pts.push(")
rep("function agcStep() {\n","""/* 軽量・標準の見積もり（V20）。画面の中央付近 25 点へ光線を飛ばし、当たった点の頂点の色・面の向き・距離から、材質（SOFT）と光の式どおりに映る明るさを計算する。
   その 25 点を色調の変換（ACES）に通した平均が目標（AGC.target）になる露出を解く。画面を読まずに済み、必要な露出との差は 63 視野で標準偏差 8 %（V19 の見積もりは反射率の表と距離だけで、最大 2 倍ずれた） */
const LIT = { L: [], P: new Float64Array(25), i: 0, g: 0, c: V3(), n: V3(), a: V3() }, TINTS = { 1: [0.5, 0.25, 0.31], 2: [1, 0.74, 0.28], 4: [0.75, 0.7, 0.5] }, TINT0 = [0.92, 0.42, 0.45], SPC = [1, 0.905, 0.823], PTC = [1, 0.855, 0.723], LUM = [0.2126, 0.7152, 0.0722];
function litOf(h, dir) {
  const o = h.object, g = o.geometry, F = o.material.userData.F, C = g.attributes.color, N = g.attributes.normal, f = h.face, t = F ? F.a[1] : 0, op = F ? F.a[2] : {}, d = Math.max(0.3, h.distance), c = LIT.c.set(0.3, 0.3, 0.3), n = LIT.n.copy(f.normal);
  if (C) c.set((C.getX(f.a) + C.getX(f.b) + C.getX(f.c)) / 3, (C.getY(f.a) + C.getY(f.b) + C.getY(f.c)) / 3, (C.getZ(f.a) + C.getZ(f.b) + C.getZ(f.c)) / 3); if (o.material.color) { c.x *= o.material.color.r; c.y *= o.material.color.g; c.z *= o.material.color.b; }
  if (N) n.set(N.getX(f.a) + N.getX(f.b) + N.getX(f.c), N.getY(f.a) + N.getY(f.b) + N.getY(f.c), N.getZ(f.a) + N.getZ(f.b) + N.getZ(f.c)); n.transformDirection(o.matrixWorld); let nl = -n.dot(dir); if (nl < -0.2 && o.material.side === THREE.DoubleSide) nl = -nl; nl = Math.max(nl, 0.12);
  if (t === 1) { c.x *= 0.95; c.y *= 0.93; c.z *= 0.97; } else if (t === 2) { c.x *= 0.97; c.y *= 0.9; c.z *= 0.73; } else if (t === 11 && g.attributes.aK) { const K = g.attributes.aK, w = 0.4 * K.getX(f.a), q = 0.3 * K.getY(f.a); c.lerp(LIT.a.set(0.8, 0.51, 0.22), w).lerp(LIT.a.set(0.9, 0.74, 0.68), q); }
  const at = 36 / Math.max(d, 0.8) ** 1.55, sp = 36 * sm(0.4976, 0.9332, _vw.dot(dir)) / d ** 1.55, pt = 6 / d ** 1.8 * Math.max(0, 1 - (d / 30) ** 4) ** 2, tn = TINTS[t] || TINT0, sss = at * (op.ss ?? SSK[t] ?? 0.4) * (Math.min(1, (nl + 0.7) / 1.7) - nl + 0.08), gl = (op.cc ?? 0.85) * at * 0.02 * nl ** 40, rim = at * 0.05 * (1 - Math.min(1, nl)) ** 4, fog = 1 - clamp((d - 16) / 30, 0, 1); let L = 0;
  for (let k = 0; k < 3; k++) { const v = c.getComponent(k); L += LUM[k] * (v * (((sp * SPC[k] + pt * PTC[k]) * nl + 0.05 + tn[k] * sss) / Math.PI + rim) + gl); } return L * fog;
}
const nearHit = (rc, M) => { let b = null; for (const m of M) { if (!m.layers.test(rc.layers)) continue; _nh.length = 0; m.raycast(rc, _nh); for (const h of _nh) if (!b || h.distance < b.distance) { b = h; rc.far = h.distance; } } return b; }, _nh = [];      // いちばん近い面。1 つ見つかるたびに、それより遠い面を調べる範囲から外す（intersectObjects(M)[0] と同じ結果）
const TONE = new Float64Array(514); for (let i = 0; i < 514; i++) { const x = Math.exp(i / 32 - 10), y = clamp((x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081), 0, 1), q = y ** 0.4545 * 0.98; TONE[i] = (q + (q * q * (3 - 2 * q) - q) * 0.25) ** 2.2; }      // 光の強さ x が画面の明るさになるまでの変換（ACES、ガンマ、コントラスト）。x の自然対数 -10〜6 を 1/32 刻みで表にしておき、毎コマの累乗の計算を省く
function litGoal() {
  if (LIT.g) return LIT.g; const P = LIT.P; let n = 0; for (const l of LIT.L) if (l !== undefined) P[n++] = l > 0 ? (Math.log(l / 0.6) + 10) * 32 : -1e9; if (!n) return 1;      // 25 点の明るさが前と同じなら、前に求めた値を使う
  let lo = Math.log(0.01), hi = Math.log(5);
  for (let k = 0; k < 13; k++) { const m = (lo + hi) / 2; let s = 0; for (let i = 0; i < n; i++) { const q = P[i] + 32 * m; if (q <= 0) continue; if (q >= 512) { s += TONE[512]; continue; } const j = q | 0; s += TONE[j] + (TONE[j + 1] - TONE[j]) * (q - j); } if (s / n > AGC.target) hi = m; else lo = m; }
  return LIT.g = Math.exp((lo + hi) / 2);
}
function agcStep() {
  if (QUALITY < 2) { const M = W.pickables.filter((m) => hasTree(m.geometry) && !m.userData.off); for (let s = 0; s < 3; s++) { const i = LIT.i++ % 25, x = i % 5 - 2, y = Math.floor(i / 5) - 2; _ag.set(x * 0.22 / camera.aspect, y * 0.22); agRay.setFromCamera(_ag, camera); agRay.far = 60; const h = nearHit(agRay, M); const v = h ? litOf(h, agRay.ray.direction) : 0; if (v !== LIT.L[i]) { LIT.L[i] = v; LIT.g = 0; } } expoT = AGC.goal(); return; }
""")
rep("AGC.corr = clamp(AGC.corr * Math.pow(r, 0.45), 0.2, 5);","AGC.corr = clamp(AGC.corr * Math.pow(r, QUALITY === 2 ? 0.45 : 0.8), 0.2, 5);")
rep("\nsetMode(SETS.mode); insShow(); syncBar();\n","\nsetMode(SETS.mode); insShow(); document.body.classList.toggle('lite', !QUALITY); INK.value = QUALITY ? 1 : 0.4; syncBar();\n")
rep("function runLoop() { gpuOn(); wake();","function runLoop() { gpuOn(); texReady(); wake();")
rep("PROF.build = Math.round(performance.now() - t0); await prewarm();","PROF.build = Math.round(performance.now() - t0); texReady(); await prewarm();")
rep("if (INS.rt) { INS.rt.dispose(); INS.rt = null; }\n  freeTree(scene);","if (INS.rt) { INS.rt.dispose(); INS.rt = null; } if (TEX.o) TEX.o.dispose(); if (TEX.n) TEX.n.dispose(); TEX.ok = false;\n  freeTree(scene);")

# ================= 12. 動いている間の毎コマの計算を短くする（座標と色は V19 と 1 ビットも変えない。法線も同じで、三角形を並べる順が違うS状結腸と間膜にだけ、丸め誤差の差がある。t/same.cjs で確かめる） =================
# 小腸・小腸間膜：座標の並びを数値の配列に持ち、短い関数だけで計算する。V19 の buildSI・relaxSI は 1 つの長い関数で、点ごとにオブジェクトを作っていた。
# 長い関数は、読み込んだ直後と、操作で計算の経路が変わるたび（大網をめくると、その上に小腸を載せる計算が加わる）に、ブラウザーの最適化が済むまで何倍も遅くなり、体位・大網・小腸の操作の最長フレームを決めていた。
# 中心線は、three.js の CatmullRomCurve3.getPointAt が点を 1 つ求めるたびに区間の係数を計算し直し、折れをならす反復もすべての点を毎回調べていたので、係数は区間ごとに 1 回だけ求め、反復の 2 回目からは動いた点の周りだけを調べる
import hashlib
def swap(a,b,h,new):                                     # a から b の手前までを new に替える。もとの文が、書き直しの対象にした文（h）と同じことを確かめる
    global m; assert m.count(a)==1,(m.count(a),a[:90]); i=m.index(a); j=m.index(b,i); q=hashlib.sha1(m[i:j].encode()).hexdigest()[:12]; assert q==h,('もとの文が違う',a[:60],q); m=m[:i]+new+m[j:]
swap("const _rv = V3();\nfunction relaxSI(P, iters, home) {","// 形が変わるたびに新しい形を作ると、GPU の静的なバッファを","7c59f9fde657","""/* ---- 小腸の形を解き直す計算（V20）：座標を x, y, z の順に並べた数値の配列と、短い関数だけで書く。出る値は V19 と同じ（t/same.cjs、t/crv.mjs） ---- */
const SW = { n: 0, cc: null, C: null };                    // 作業用の配列（点の数が同じ間は使い回す）
function siWork(n) {
  if (SW.n === n) return SW; const RS = 22, s = 2 * n + 1, f = (k) => new Float64Array(k), g = (k) => new Float32Array(k), A = Array.from({ length: RS }, (_, j) => (j / RS) * Math.PI * 2), q = 3 * n * (MES.M + 1);
  return Object.assign(SW, { n, X: f(3 * n), T: f(3 * s), N: f(3 * s), B: f(3 * s), R: g(s * RS), cs: Float64Array.from(A, (v) => Math.cos(v)), sn: Float64Array.from(A, (v) => Math.sin(v)), L: g(3 * s), pos: g(3 * s * RS), col: g(3 * s * RS), mp: g(q), mc: g(q), ring: Uint32Array.from({ length: s * RS }, (_, v) => 3 * Math.floor(v / RS)) });
}
/* ループどうしのめり込みをほどく。X：点の座標、E：座標の数（点の数 × 3）。両端の 3 点ずつは動かさない */
function siApart(X, E, gap, D) {                           // 離れた区間どうしを、2r 弱（D）まで押し離す。gap：となりとみなす範囲
  const D2 = D * D, Z = E - 12;
  for (let a = 0; a < E; a += 3) { const mv = a > 8 && a <= Z; let x = X[a], y = X[a + 1], z = X[a + 2];
    for (let b = a + gap; b < E; b += 3) {
      const dx = X[b] - x; if (dx > D || dx < -D) continue; const dy = X[b + 1] - y; if (dy > D || dy < -D) continue; const dz = X[b + 2] - z; if (dz > D || dz < -D) continue;
      const d2 = dx * dx + dy * dy + dz * dz; if (d2 >= D2 || d2 < 1e-8) continue;
      const d = Math.sqrt(d2), k = (D - d) / d * 0.4, fx = dx * k, fy = dy * k * 0.6, fz = dz * k;   // 上下へは控えめに逃がす
      if (mv) { x -= fx; y -= fy; z -= fz; } if (b > 8 && b <= Z) { X[b] += fx; X[b + 1] += fy; X[b + 2] += fz; } }
    X[a] = x; X[a + 1] = y; X[a + 2] = z; }
}
function siSpace(X, E, R) {                                // となりどうしの間隔（＝腸の長さ）を保つ
  const Z = E - 12;
  for (let a = 0, b = 3, i = 0; b < E; a += 3, b += 3, i++) { const x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], d = Math.sqrt(x * x + y * y + z * z); if (d < 1e-6) continue;
    const c = (d - R[i]) / d * 0.5; if (a > 8 && a <= Z) { X[a] += x * c; X[a + 1] += y * c; X[a + 2] += z * c; } if (b > 8 && b <= Z) { X[b] -= x * c; X[b + 1] -= y * c; X[b + 2] -= z * c; } }
}
function siBend(X, E, R) {                                 // 曲げの制限：急に折れると管の内側が自分自身にめり込んで折り目になる。1つおきの点の間隔に下限をつける（曲率半径 ≥ 約1.5cm）
  const Z = E - 12;
  for (let a = 0, b = 6, i = 0; b < E; a += 3, b += 3, i++) { const x = X[b] - X[a], y = X[b + 1] - X[a + 1], z = X[b + 2] - X[a + 2], d = Math.sqrt(x * x + y * y + z * z), mn = (R[i] + R[i + 1]) * 0.975; if (d >= mn || d < 1e-6) continue;
    const c = (d - mn) / d * 0.5; if (a > 8 && a <= Z) { X[a] += x * c; X[a + 1] += y * c; X[a + 2] += z * c; } if (b > 8 && b <= Z) { X[b] -= x * c; X[b + 1] -= y * c; X[b + 2] -= z * c; } }
}
function siColon(X, n, C, r) {                             // 結腸（中心線と半径の管）の外へ押し出す。両端は結腸の裏と回盲部につながるので弱める
  for (let i = 6; i < n - 7; i++) { const k = 3 * i, w = Math.min(1, (i - 5) / 14, (n - 6 - i) / 12); let x = X[k], y = X[k + 1], z = X[k + 2];
    for (let q = 0; q < C.length; q += 4) { const dx = x - C[q]; if (dx > 3.8 || dx < -3.8) continue; const dz = z - C[q + 2]; if (dz > 3.8 || dz < -3.8) continue; const dy = y - C[q + 1], m = C[q + 3] + r * 0.92, d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d >= m || d < 1e-3) continue;
      const f = (m - d) / d * 0.6 * w; x += dx * f; y += dy * f; z += dz * f; }
    X[k] = x; X[k + 1] = y; X[k + 2] = z; }
}
function siBound(X, n, home) {                             // 後腹膜・めくった大網・腹壁の間に収める。home：もとの位置（少しずつ引き戻す）
  const r = SI.r, o = SI.over, e = 3 * (n - 3);
  for (let k = 9; k < e; k += 3) { let x = X[k], y = X[k + 1], z = X[k + 2];
    if (home) { const h = home[k / 3]; x += (h.x - x) * 0.01; y += (h.y - y) * 0.01; z += (h.z - z) * 0.01; }
    const fl = RET.y(x, z) + r * 0.9; if (y < fl) y = fl;                              // 後腹膜より下へは沈まない
    if (o) { const t = o(x, z); if (y < t + r * 3 && y > t - 2.2) { const gx = (o(x - 0.4, z) - o(x + 0.4, z)) / 0.8, gz = (o(x, z - 0.4) - o(x, z + 0.4)) / 0.8, L = Math.sqrt(1 + gx * gx + gz * gz), f = (r * 0.95 - (y - t) / L) / L; if (f > 0) { x += gx * f; y += f; z += gz * f; } } }      // めくった大網と横行結腸の上に載る（それより背側にあるループは、結腸の裏を通るもの）
    const top = wallTop(x, z) - r - 0.5; if (y > top) y = top;
    X[k] = x; X[k + 1] = y; X[k + 2] = z; }
}
function siRelax(X, n, iters, home) {
  if (SW.cc !== SI.cc) { SW.cc = SI.cc; SW.C = SI.cc ? Float64Array.from(SI.cc.flatMap((c) => [c[0], c[1], c[2], c[3]])) : null; }
  const E = 3 * n, R = SI.rest; for (let it = 0; it < iters; it++) { siApart(X, E, 3 * SI.skip, SI.D); siSpace(X, E, R); siBend(X, E, R); siSpace(X, E, R); if (SW.C) siColon(X, n, SW.C, SI.r); siBound(X, n, home); }
}
function relaxSI(P, iters, home) {                         // 点の並び（Vector3）で渡す入口
  const n = P.length, X = new Float64Array(3 * n); P.forEach((p, i) => p.toArray(X, 3 * i)); siRelax(X, n, iters, home); P.forEach((p, i) => p.fromArray(X, 3 * i)); return P;
}
/* l 個の点 P を通る曲線の上に、弧長で等間隔の点を n + 1 個とる。three.js の CatmullRomCurve3（centripetal、開いた曲線）の getPointAt(i / n) と同じ値になる（t/crv.mjs） */
const CRS = { s: new Float64Array(201), o: new Float64Array(3) };
function crSpaced(P, l, n) {
  const m = l - 1, S = CRS.s, o = CRS.o, X = new Float64Array(3 * l + 6), D = new Float64Array(l + 1), C = new Float64Array(12 * m), Q = new Float64Array(3 * n + 3);      // X：両端の外へ 1 点ずつ足した座標、D：となりの点との距離の平方根、C：区間ごとの 3 次式の係数、S：曲線を 200 等分した所までの弧長
  for (let k = 0; k < 3 * l; k++) X[k + 3] = P[k];
  for (let s = 0, e = 3 * l; s < 3; s++) { X[s] = X[3 + s] - X[6 + s] + X[3 + s]; X[e + 3 + s] = X[e + s] - X[e - 3 + s] + X[e + s]; }
  for (let i = 0; i <= l; i++) { const k = 3 * i, x = X[k] - X[k + 3], y = X[k + 1] - X[k + 4], z = X[k + 2] - X[k + 5]; D[i] = Math.pow(x * x + y * y + z * z, 0.25); }
  for (let i = 0; i < m; i++) { let a = D[i], b = D[i + 1], c = D[i + 2]; if (b < 1e-4) b = 1; if (a < 1e-4) a = b; if (c < 1e-4) c = b;
    for (let s = 0; s < 3; s++) { const k = 3 * i + s, q = 12 * i + 4 * s, x0 = X[k], x1 = X[k + 3], x2 = X[k + 6], x3 = X[k + 9], u = ((x1 - x0) / a - (x2 - x0) / (a + b) + (x2 - x1) / b) * b, v = ((x2 - x1) / b - (x3 - x1) / (b + c) + (x3 - x2) / c) * b;
      C[q] = x1; C[q + 1] = u; C[q + 2] = -3 * x1 + 3 * x2 - 2 * u - v; C[q + 3] = 2 * x1 - 2 * x2 + u + v; } }
  const at = (t) => { const p = m * t; let i = Math.floor(p), w = p - i; if (w === 0 && i === m) { i--; w = 1; } const w2 = w * w, w3 = w2 * w; for (let s = 0, q = 12 * i; s < 3; s++, q += 4) o[s] = C[q] + C[q + 1] * w + C[q + 2] * w2 + C[q + 3] * w3; };
  at(0); let x = o[0], y = o[1], z = o[2], L = 0; for (let i = 1; i <= 200; i++) { at(i / 200); const a = o[0] - x, b = o[1] - y, c = o[2] - z; S[i] = L += Math.sqrt(a * a + b * b + c * c); x = o[0]; y = o[1]; z = o[2]; }
  for (let k = 0; k <= n; k++) { const T = (k / n) * L; let lo = 0, hi = 200; while (lo <= hi) { const i = (lo + hi) >> 1, c = S[i] - T; if (c < 0) lo = i + 1; else if (c > 0) hi = i - 1; else { hi = i; break; } }
    at(S[hi] === T ? hi / 200 : (hi + (T - S[hi]) / (S[hi + 1] - S[hi])) / 200); Q[3 * k] = o[0]; Q[3 * k + 1] = o[1]; Q[3 * k + 2] = o[2]; }
  return Q;
}
/* 小腸の中心線：l 個の点 P を通る曲線を n 等分し、折れをならす。返すのは n + 1 点の座標 */
function siLine(P, l, n) {
  const X = crSpaced(P, l, n), e = 3 * n;
  for (let it = 0; it < SI.sm; it++) for (let s = 0; s < 3; s++) { let a = X[s]; for (let k = 3 + s; k < e; k += 3) { const b = X[k]; X[k] = 0.25 * a + 0.5 * b + 0.25 * X[k + 3]; a = b; } }      // 中心線の細かい折れをならす（折れた所で管の内側の面が裏返り、黒い欠けに見えた）
  // 折り返しの頂点が1〜2輪に集まると、外側が平らな面や尖りに見えた。曲がりが急な所（曲率×半径 > SI.km）だけ、まわりの輪へ曲がりを分ける。2 回目からは、前の回に動いた点ととなりの点だけを調べる（ほかの点の結果は変わらない）
  const D = new Float64Array(e), m = SI.km / SI.r; let on = new Uint8Array(n + 1).fill(1), nx = new Uint8Array(n + 1);
  for (let it = 0; it < SI.kn; it++) { let bad = 0, pi = 0, pB = 0;
    for (let i = 1; i < n; i++) { if (!on[i]) continue;
      const k = 3 * i, ax = X[k] - X[k - 3], ay = X[k + 1] - X[k - 2], az = X[k + 2] - X[k - 1], bx = X[k + 3] - X[k], by = X[k + 4] - X[k + 1], bz = X[k + 5] - X[k + 2], A = pi && pi === i - 1 ? pB : Math.hypot(ax, ay, az) + 1e-9, B = Math.hypot(bx, by, bz) + 1e-9, t = m * 0.5 * (A + B), c = (ax * bx + ay * by + az * bz) / (A * B);
      pi = i; pB = B; if (c >= 1 - 0.5 * t * t) { D[k] = D[k + 1] = D[k + 2] = 0; continue; }
      bad++; D[k] = (bx - ax) * 0.25; D[k + 1] = (by - ay) * 0.25; D[k + 2] = (bz - az) * 0.25; nx[i - 1] = nx[i] = nx[i + 1] = 1; }
    if (!bad) break; for (let i = 3; i < e; i++) X[i] += D[i]; const q = on; on = nx; nx = q; nx.fill(0); }
  return X;
}
/* 管の輪の向き（N と B。T：進む向き）と半径（R）。L：中心線の座標、e：輪の数 − 1、RS：1 つの輪の頂点の数 */
function siRings(L, e, RS, W) {
  const { T, N, B, R, cs, sn } = W, E = 3 * e, r = SI.r, h0 = SI.h0, h1 = SI.h1, dr = SI.dr, m = (e + 1) * RS;
  for (let k = 0; k <= E; k += 3) { const a = k ? k - 3 : 0, b = k < E ? k + 3 : E, x = L[b] - L[a], y = L[b + 1] - L[a + 1], z = L[b + 2] - L[a + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); T[k] = x * l; T[k + 1] = y * l; T[k + 2] = z * l; }
  let nx = 0, ny = 1, nz = 0; if (Math.abs(T[1]) > 0.9) { nx = 1; ny = 0; }
  for (let i = 0, v = 0; i <= e; i++) { const k = 3 * i, a = i ? k - 3 : 0, b = i < e ? k + 3 : E, x = T[k], y = T[k + 1], z = T[k + 2];
    const q = -(nx * x + ny * y + nz * z); nx += x * q; ny += y * q; nz += z * q; const l = 1 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1); nx *= l; ny *= l; nz *= l;      // 平行移動フレーム（フレネ枠は変曲点で急にねじれ、輪が斜めに裂けたような継ぎ目になった）
    const bx = y * nz - z * ny, by = z * nx - x * nz, bz = x * ny - y * nx; N[k] = nx; N[k + 1] = ny; N[k + 2] = nz; B[k] = bx; B[k + 1] = by; B[k + 2] = bz;
    const dx = L[a] - L[b], dy = L[a + 1] - L[b + 1], dz = L[a + 2] - L[b + 2], s = 1 / Math.max(0.05, Math.sqrt(dx * dx + dy * dy + dz * dz)), kx = (T[b] - T[a]) * s, ky = (T[b + 1] - T[a + 1]) * s, kz = (T[b + 2] - T[a + 2]) * s;      // 曲率ベクトル（曲がりの内側を向く）
    const u = i / e, rr = r * (1 + 0.06 * Math.sin(u * 310) + 0.04 * Math.sin(u * 97)), kn = kx * nx + ky * ny + kz * nz, kb = kx * bx + ky * by + kz * bz;          // ところどころ太さが変わる（蠕動・内容物）
    for (let j = 0; j < RS; j++, v++) { const h = rr * (cs[j] * kn + sn[j] * kb); R[v] = h > h0 ? rr * (h0 + h1 * (1 - Math.exp(-(h - h0) / h1))) / h : rr; } }   // 曲がりの内側：h が 1 を超えると隣の輪と交わって面が裏返るので、管をへこませる
  for (let v = RS; v < m; v++) { const q = R[v - RS] + dr; if (R[v] > q) R[v] = q; } for (let v = m - RS - 1; v >= 0; v--) { const q = R[v + RS] + dr; if (R[v] > q) R[v] = q; }      // へこみは長さ方向になだらかにつなぐ
}
function siTube(L, e, RS, W) {                             // 管の頂点
  const { N, B, R, cs, sn, pos: P } = W;
  for (let i = 0, v = 0, k = 0; i <= e; i++) { const c = 3 * i, x = L[c], y = L[c + 1], z = L[c + 2], nx = N[c], ny = N[c + 1], nz = N[c + 2], bx = B[c], by = B[c + 1], bz = B[c + 2];
    for (let j = 0; j < RS; j++, v++, k += 3) { const a = cs[j] * R[v], b = sn[j] * R[v]; P[k] = x + nx * a + bx * b; P[k + 1] = y + ny * a + by * b; P[k + 2] = z + nz * a + bz * b; } }
}
function siTouch(X, n) {                                   // 各点の近くにある「別のループ」の点（接する所を暗くするのに使う）。点 i の分は、q の o[i] 番目から o[i + 1] 番目の手前まで
  const lim = (SI.D + SI.r * 1.4) ** 2, sk = SI.skip, I = [], o = new Int32Array(n + 1);
  for (let i = 0; i < n; i++) { const x = X[3 * i], y = X[3 * i + 1], z = X[3 * i + 2]; for (let j = i + sk; j < n; j++) { const dx = x - X[3 * j], dy = y - X[3 * j + 1], dz = z - X[3 * j + 2]; if (dx * dx + dy * dy + dz * dz < lim) { I.push(i, j); o[i + 1]++; o[j + 1]++; } } }
  for (let i = 0; i < n; i++) o[i + 1] += o[i]; const q = new Int32Array(I.length), w = o.slice(); for (let t = 0; t < I.length; t += 2) { q[w[I[t]]++] = 3 * I[t + 1]; q[w[I[t + 1]]++] = 3 * I[t]; } return { o, q };
}
function siShade(X, n, L, e, RS, W) {                      // 管の色：下側と、別のループに接する所は、すきまに光が入らず暗い
  const { N, B, R, cs, sn, col: K } = W, { o, q: Q } = siTouch(X, n), c0 = new THREE.Color(0xc68c98), r0 = SI.r;
  for (let i = 0, v = 0, k = 0; i <= e; i++) { const c = 3 * i, ci = Math.round((i / e) * (n - 1)), t0 = o[ci], t1 = o[ci + 1];
    for (let j = 0; j < RS; j++, v++, k += 3) { const rr = R[v], a = cs[j] * rr, b = sn[j] * rr, x = L[c] + N[c] * a + B[c] * b, y = L[c + 1] + N[c + 1] * a + B[c + 1] * b, z = L[c + 2] + N[c + 2] * a + B[c + 2] * b;
      let s = 0.78 + 0.22 * clamp((y - L[c + 1]) / rr * 0.5 + 0.6, 0, 1), g = 81; for (let t = t0; t < t1; t++) { const p = Q[t], dx = x - X[p], dy = y - X[p + 1], dz = z - X[p + 2], d = dx * dx + dy * dy + dz * dz; if (d < g) g = d; }
      s *= 0.42 + 0.58 * sm(-0.1, 1.1, Math.sqrt(g) - r0); K[k] = c0.r * s; K[k + 1] = c0.g * s; K[k + 2] = c0.b * s; } }
}
function siMeso(X, n, M, P, K) {                           // 小腸間膜：根部から各ループの腸間膜縁へ扇状に広がる（空腸・回腸動静脈が通る）
  const A = ROOT[0], E = ROOT[1], F = new THREE.Color(0xd89a24), V = new THREE.Color(0xa8382c), Y = RET.col, s = SI.r * 0.85;
  for (let i = 0, k = 0; i < n; i++) { const u = 1 - i / (n - 1), rx = A.x + (E.x - A.x) * u, ry = A.y + (E.y - A.y) * u, rz = A.z + (E.z - A.z) * u;              // 中心線は回盲部→十二指腸空腸曲の順
    const px = X[3 * i], py = X[3 * i + 1], pz = X[3 * i + 2], dx = rx - px, dy = ry - py, dz = rz - pz, l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1), bx = px + dx * l * s, by = py + dy * l * s, bz = pz + dz * l * s;
    const ea = sm(4, 34, i) * sm(4, 34, n - 1 - i), h = 1.3 * ea - 0.5, g = 3 * (Math.round((rz - RET.z0) / RET.d) * RET.nx + Math.round((rx - RET.x0) / RET.d)), v = i % 5 === 0 ? 0.24 : i % 5 === 1 || i % 5 === 4 ? 0.07 : 0;      // v：空腸・回腸動静脈は腸間膜の脂肪の中。露出した赤い筋ではなく、脂肪越しにうっすら透ける程度
    for (let m = 0; m <= M; m++, k += 3) { const t = m / M, x = rx + (bx - rx) * t, z = rz + (bz - rz) * t, y0 = RET.y(x, z); let y = ry + (by - ry) * t; y += Math.sin(Math.PI * t) * h;
      const f = y0 + 0.45 * sm(0, 0.25, t) * (t > 0.85 ? (1 - t) / 0.15 : 1); if (y < f && (ea >= 1 || f < by)) y = f; else if (ea < 1) y = Math.max(y, Math.min(by, y0 + 0.12)); P[k] = x; P[k + 1] = y; P[k + 2] = z;      // 腸間膜は後腹膜の上に広がる
      const w = v * (0.5 + 0.5 * t); let r = F.r + (V.r - F.r) * w, q = F.g + (V.g - F.g) * w, b = F.b + (V.b - F.b) * w; if (t < 0.2) { const c = 0.85 * (1 - sm(0, 0.2, t)); r += (Y[g] - r) * c; q += (Y[g + 1] - q) * c; b += (Y[g + 2] - b) * c; } K[k] = r; K[k + 1] = q; K[k + 2] = b; } }      // 根部は後腹膜の色へなじませる
}
""")
swap("function windSI(g) {\n","function updGeo(mesh, pos, col, idx, fix) {","2460fae383fa","""function windSI(g) {
  const u = g.userData;
  if (u.ring) { if (!u.ix) { u.ix = [g.index, g.index.clone(), g.index.clone()]; u.ii = 0; u.ix.forEach((q) => q.setUsage(THREE.DynamicDrawUsage)); } u.ii = (u.ii + 1) % 3; const q = u.ix[u.ii]; q.array.set(g.index.array); q.needsUpdate = true; g.setIndex(q); }
  siWind(g.index.array, g.attributes.position.array, SW.L, SW.ring);
}
function siWind(I, P, C, Q) {                              // C：中心線の座標、Q：頂点ごとの輪の番号 × 3
  for (let t = 0; t < I.length; t += 3) { const i = I[t], j = I[t + 1], k = I[t + 2], a = 3 * i, b = 3 * j, c = 3 * k, A = Q[i], B = Q[j], E = Q[k];
    const x = P[a], y = P[a + 1], z = P[a + 2], ux = P[b] - x, uy = P[b + 1] - y, uz = P[b + 2] - z, vx = P[c] - x, vy = P[c + 1] - y, vz = P[c + 2] - z;
    const ox = x + P[b] + P[c] - C[A] - C[B] - C[E], oy = y + P[b + 1] + P[c + 1] - C[A + 1] - C[B + 1] - C[E + 1], oz = z + P[b + 2] + P[c + 2] - C[A + 2] - C[B + 2] - C[E + 2];
    if ((uy * vz - uz * vy) * ox + (uz * vx - ux * vz) * oy + (ux * vy - uy * vx) * oz < 0) { I[t + 1] = k; I[t + 2] = j; } }
}
""")
swap("function buildSI() {\n","function setOmentum(f, quiet) {","fa08a33b42e5","""function buildSI() {
  const n = SI.base.length, e = 2 * n, RS = 22, M = MES.M, W = siWork(n), X = W.X, idx = [], mi = [];
  for (let i = 0, k = 0; i < n; i++, k += 3) { const p = SI.base[i], c = SI.cur[i]; X[k] = p.x + c.x; X[k + 1] = p.y + c.y; X[k + 2] = p.z + c.z; }
  if (pose !== 0 || SI.cur.some((c) => c.lengthSq() > 1e-4)) siRelax(X, n, SI.dirty ? 3 : SI.solved ? 4 : SI.retract ? 40 : 14, null);   // 体位で寄ったループもめり込ませない
  const L = siLine(X, n, e); W.L.set(L); siRings(L, e, RS, W); siTube(L, e, RS, W);
  if (!SI.dirty || !SI.col) { siShade(X, n, L, e, RS, W); SI.col = W.col; }        // 動いている間は、接する所の陰（重い）を前の結果のまま使う
  SI.fc = []; for (let k = 0; k <= 3 * e; k += 3) SI.fc.push(V3(L[k], L[k + 1], L[k + 2]));
  if (!SI.mesh.geometry.userData.dyn) for (let i = 0; i < e; i++) for (let j = 0; j < RS; j++) { const a = i * RS + j, b = i * RS + (j + 1) % RS, c = a + RS, d = b + RS; idx.push(a, b, c, b, d, c); }      // 三角形の並びは最初の 1 回だけ作る
  updGeo(SI.mesh, W.pos, SI.col, idx, windSI);
  if (!MES.mesh.geometry.userData.dyn) for (let i = 0; i < n - 1; i++) for (let m = 0; m < M; m++) { const a = i * (M + 1) + m, b = a + 1, c = a + M + 1, d = c + 1; mi.push(a, c, b, b, c, d); }
  siMeso(X, n, M, W.mp, W.mc); updGeo(MES.mesh, W.mp, W.mc, mi);
}

""")
# 子宮の挙上：表在血管・管を面に結びつける計算（65〜110 ms）は、女性の骨盤を表示して静止している間に、1 コマ 4 ms ずつ済ませる（V19 は静止して 30 コマ後にまとめて計算し、それより早く挙上すると最初のコマが止まった）。結果は同じ（t/ubind.cjs、t/same.cjs）
a=m.index("    U.bind = () => { g.boundsTree || g.computeBoundsTree();"); b=m.index("    U.put = (w1) => {",a); old=m[a:b]
for q in ("tr.closestPointToPoint(p, hit, 0, 2.5); const f = 3 * hit.faceIndex; if (!on[idx[f]] && !on[idx[f + 1]] && !on[idx[f + 2]]) continue;","I.push(i); T.push(idx[f], idx[f + 1], idx[f + 2]); Wt.push(bc.x, bc.y, bc.z); }","box.expandByScalar(0.8);"): assert old.count(q)==1,q
m=m[:a]+"""    U.bind = (ms) => { const t0 = performance.now(), p = V3(), a = V3(), b = V3(), c = V3(), bc = V3(); let n = 0; g.boundsTree || g.computeBoundsTree();      // ms を渡すと、その時間だけ進めて戻る（続きは次に呼んだとき）
      const J = U.job || (U.job = { M: [...B0.ve, ...B0.tube], j: 0, i: 0, r: null, hit: { point: V3(), distance: 0, faceIndex: 0 }, box: mv.reduce((x, v) => x.expandByPoint(p.fromArray(P0, 3 * v)), new THREE.Box3()).expandByScalar(0.8) }), { M, hit, box } = J, tr = g.boundsTree, idx = g.index.array;
      for (; J.j < M.length; J.j++, J.i = 0, J.r = null) { const q = M[J.j].geometry.attributes.position, { q0, I, T, W } = J.r || (J.r = { q, q0: Float32Array.from(q.array), I: [], T: [], W: [], m: M[J.j] });
        for (; J.i < q.count; J.i++) { const i = J.i; if (ms && !(++n & 31) && performance.now() - t0 > ms) return; p.fromArray(q0, 3 * i); if (!box.containsPoint(p)) continue; tr.closestPointToPoint(p, hit, 0, 2.5); const f = 3 * hit.faceIndex; if (!on[idx[f]] && !on[idx[f + 1]] && !on[idx[f + 2]]) continue;
          THREE.Triangle.getBarycoord(hit.point, a.fromArray(P0, 3 * idx[f]), b.fromArray(P0, 3 * idx[f + 1]), c.fromArray(P0, 3 * idx[f + 2]), bc); I.push(i); T.push(idx[f], idx[f + 1], idx[f + 2]); W.push(bc.x, bc.y, bc.z); }
        if (I.length) { q.setUsage(THREE.DynamicDrawUsage); U.follow.push(J.r); } }
      U.job = null; U.ok = true; };
"""+m[b:]
rep("if (!U.follow.length) PEL.whole(U.bind);","if (!U.ok) PEL.whole(U.bind);")
rep("if (REST.c === 30 && PEL.sex === 'f' && !PEL.UT.follow.length && PEL.UT.a >= 1) PEL.whole(PEL.UT.bind);","if (REST.c > 2 && PEL.sex === 'f' && !PEL.UT.ok && PEL.UT.a >= 1) { if (PEL.HID.size) { if (REST.c === 30) PEL.whole(PEL.UT.bind); } else if (treeNow(PEL.vs.f.surf[0].geometry)) PEL.UT.bind(4); }")
# 当たり判定の木（BVH）の箱を、動かしたあとの座標に合わせる計算（大網・小腸・骨盤の面など）：three-mesh-bvh の refit は、頂点ごとに関数を 3 回呼びながら木を再帰でたどる。配列を後ろから 1 回たどるだけにした。箱の値は同じ（t/refit.cjs）
rep("import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast } from 'three-mesh-bvh';","import { computeBoundsTree, disposeBoundsTree, acceleratedRaycast, MeshBVH } from 'three-mesh-bvh';")
rep("/* 当たり判定の木（BVH）は、最初に使うときか、","""/* 当たり判定の木（BVH）の箱を、いまの座標に合わせる。three-mesh-bvh 0.7.6 の refit と同じ値になる。木の節は 32 バイトずつ並び、子は必ず親より後ろにあるので、後ろから 1 回たどればよい。C：箱が変わった節 */
const refit0 = MeshBVH.prototype.refit, RFT = { c: new Uint8Array(0) };
function refitRoot(buf, I, P) {
  const F = new Float32Array(buf), U = new Uint32Array(buf), S = new Uint16Array(buf), n = U.length >> 3; if (RFT.c.length < n) RFT.c = new Uint8Array(n); const C = RFT.c;
  for (let q = n - 1; q >= 0; q--) { const k = 8 * q; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    if (S[2 * k + 15] === 0xffff) { const o = 3 * U[k + 6], e = o + 3 * S[2 * k + 14];                              // 葉：三角形の頂点を囲む箱
      for (let i = o; i < e; i++) { const v = 3 * I[i], x = P[v], y = P[v + 1], z = P[v + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      if (F[k] === x0 && F[k + 1] === y0 && F[k + 2] === z0 && F[k + 3] === x1 && F[k + 4] === y1 && F[k + 5] === z1) { C[q] = 0; continue; } C[q] = 1; F[k] = x0; F[k + 1] = y0; F[k + 2] = z0; F[k + 3] = x1; F[k + 4] = y1; F[k + 5] = z1; }
    else { const a = k + 8, b = U[k + 6]; if (!C[q + 1] && !C[b >> 3]) { C[q] = 0; continue; } C[q] = 1;               // 枝：2 つの子の箱を合わせた箱
      for (let i = 0; i < 3; i++) { F[k + i] = F[a + i] < F[b + i] ? F[a + i] : F[b + i]; F[k + 3 + i] = F[a + 3 + i] > F[b + 3 + i] ? F[a + 3 + i] : F[b + 3 + i]; } } }
}
MeshBVH.prototype.refit = function (ids) { const g = this.geometry, ix = g.index, p = g.attributes.position; if (ids || this.indirect || !ix || p.isInterleavedBufferAttribute || p.normalized || p.itemSize !== 3 || !(p.array instanceof Float32Array)) return refit0.call(this, ids); for (const b of this._roots) refitRoot(b, ix.array, p.array); };
/* 当たり判定の木（BVH）は、最初に使うときか、""")
# 大網：位置・持ち上げ・腹壁への当たりを、短い関数に分ける。次の場合は計算を省く（結果は同じ）
#   ・点の座標が目標とまったく同じになったあとは、体位が変わるまで、目標へ近づける計算をしない
#   ・小腸・S状結腸の形と胆嚢の挙上の程度が前のコマと同じなら、臓器の上面の高さ（ocTop）は前の値を使う
#   ・頭側へめくり終えたあとは、体位・小腸・S状結腸が動いても大網の形は変わらないので、計算し直さない
swap("function foldFix(a) {","function ocTop() {","de38c4d63282","""function foldScan(a, tri, r0, q) { let n = 0; for (let t = 0, f = 0; t < tri.length; t += 3, f++) { const A = tri[t], B = tri[t + 1], C = tri[t + 2]; if ((a[B + 2] - a[A + 2]) * (a[C] - a[A]) - (a[B] - a[A]) * (a[C + 2] - a[A + 2]) < r0[f]) q[n++] = t; } return n; }
function foldFix(a) {                                       // 前葉の三角形が裏返ったり、線のようにつぶれたりした所だけ、まわりの点の平均へ寄せてほどく（黒い線に見えた）
  if (!OC.ff) { const I = OM.mesh.geometry.index.array, H = OM.hang, tri = [], r0 = [], nb = new Map();
    for (let t = 0; t < I.length; t += 3) { const A = 3 * I[t], B = 3 * I[t + 1], C = 3 * I[t + 2], q = (H[B + 2] - H[A + 2]) * (H[C] - H[A]) - (H[B] - H[A]) * (H[C + 2] - H[A + 2]); if (q < 0.003) continue; tri.push(A, B, C); r0.push(q * 0.15);
      for (const [u, v] of [[A, B], [B, C], [C, A]]) { if (!nb.has(u)) nb.set(u, new Set()); if (!nb.has(v)) nb.set(v, new Set()); nb.get(u).add(v); nb.get(v).add(u); } }
    OC.ff = { tri: Uint16Array.from(tri), r0: Float32Array.from(r0), q: new Uint32Array(r0.length), nb: new Map([...nb].map(([k, v]) => [k, Uint16Array.from(v)])) }; }
  const { tri, r0, nb, q: Q } = OC.ff, bad = new Set(), P = [];
  for (let it = 0; it < 6; it++) { const n = foldScan(a, tri, r0, Q); if (!n) break; bad.clear(); P.length = 0; for (let i = 0; i < n; i++) { const t = Q[i]; bad.add(tri[t]); bad.add(tri[t + 1]); bad.add(tri[t + 2]); }
    for (const k of bad) { if (OM.d[k / 3] < 0.15) continue; const N = nb.get(k), m = N.length; let x = 0, y = 0, z = 0; for (const j of N) { x += a[j]; y += a[j + 1]; z += a[j + 2]; } P.push(k, x / m, y / m, z / m); }
    for (let i = 0; i < P.length; i += 4) { const k = P[i]; for (let q = 0; q < 3; q++) a[k + q] += (P[i + 1 + q] - a[k + q]) * 0.7; } }
}
""")
swap("function ocTop() {","/* 小腸をよける（助手が腸鉗子で骨盤から掻き出す）：","c559b5efc2aa","""function ocMax(T, P, x0, z0, d, nx, nz) { for (let i = 0; i < P.length; i += 3) { const gi = Math.round((P[i] - x0) / d), gj = Math.round((P[i + 2] - z0) / d); if (gi < 0 || gj < 0 || gi >= nx || gj >= nz) continue; const g = gj * nx + gi; if (P[i + 1] > T[g]) T[g] = P[i + 1]; } }
function ocTop() {                                         // いまの状態での、臓器の上面の高さ
  if (!OC.H) ocBuild();
  const { x0, z0, d, nx, nz, H, T } = OC, e = GB.e, h0 = H[0], h1 = H[1], N = T.length, S = [SI.mesh, ...OC.more], was = OC.was, now = [H, e]; for (const o of S) { const q = o.geometry.attributes.position; now.push(q, q.version); }
  if (was && was.length === now.length && now.every((v, i) => v === was[i])) return; OC.was = now;      // 下の臓器の形が前と同じ
  if (e <= 0) T.set(h0); else if (e >= 1) T.set(h1); else for (let i = 0; i < N; i++) { const a = h0[i], b = h1[i]; T[i] = a > -90 ? (b > -90 ? a + (b - a) * e : a - 8 * e) : b > -90 ? b - 8 * (1 - e) : -99; }
  for (const o of S) ocMax(T, o.geometry.attributes.position.array, x0, z0, d, nx, nz);
  ocTent(T);
}
function ocTent(T) {                                       // 傾きの上限（約50°）：谷には落ち込まず、張り渡される。最後にならす
  const { nx, nz, U } = OC, s = 0.6, sd = 0.85;
  for (let j = 0, g = 0; j < nz; j++) for (let i = 0; i < nx; i++, g++) { let v = T[g], q = 0; if (i) { q = T[g - 1] - s; if (q > v) v = q; } if (j) { q = T[g - nx] - s; if (q > v) v = q; if (i) { q = T[g - nx - 1] - sd; if (q > v) v = q; } if (i < nx - 1) { q = T[g - nx + 1] - sd; if (q > v) v = q; } } T[g] = v; }
  for (let j = nz - 1, g = nx * nz - 1; j >= 0; j--) for (let i = nx - 1; i >= 0; i--, g--) { let v = T[g], q = 0; if (i < nx - 1) { q = T[g + 1] - s; if (q > v) v = q; } if (j < nz - 1) { q = T[g + nx] - s; if (q > v) v = q; if (i < nx - 1) { q = T[g + nx + 1] - sd; if (q > v) v = q; } if (i) { q = T[g + nx - 1] - sd; if (q > v) v = q; } } T[g] = v; }
  for (let it = 0; it < 3; it++) { U.set(T); for (let j = 1; j < nz - 1; j++) for (let g = j * nx + 1, e = g + nx - 2; g < e; g++) { const m = (U[g - 1] + U[g + 1] + U[g - nx] + U[g + nx] + U[g]) / 5; if (m > T[g]) T[g] = m; } }
}
function ocNeed(a, w, T, L, x0, z0, d, nx, nz) {           // 大網の点が臓器の上面に足りない高さを、まわりの 4 つの格子点に集める
  const mx = nx - 1.001, mz = nz - 1.001;
  for (let i = 0, k = 0; k < a.length; i++, k += 3) { if (w[i] <= 0) continue; const X = (a[k] - x0) / d, Z = (a[k + 2] - z0) / d, u = Math.max(0, Math.min(mx, X)), v = Math.max(0, Math.min(mz, Z)), c = Math.floor(u), r = Math.floor(v), p = u - c, s = v - r, h = r * nx + c;
    const q = ((T[h] * (1 - p) + T[h + 1] * p) * (1 - s) + (T[h + nx] * (1 - p) + T[h + nx + 1] * p) * s + 0.14 - a[k + 1]) * w[i]; if (q <= 0) continue;
    const g = Math.max(0, Math.min(nz - 2, Math.floor(Z))) * nx + Math.max(0, Math.min(nx - 2, Math.floor(X))); if (q > L[g]) L[g] = q; if (q > L[g + 1]) L[g + 1] = q; if (q > L[g + nx]) L[g + nx] = q; if (q > L[g + nx + 1]) L[g + nx + 1] = q; }
}
function ocRaise(a, w, T, L, x0, z0, d, nx, nz) {          // なだらかにした高さ L を足す。臓器の上 0.7cm まで（足りている点まで同じだけ持ち上げると、傾いた所でテント状に尖った）
  const mx = nx - 1.001, mz = nz - 1.001;
  for (let i = 0, k = 0; k < a.length; i++, k += 3) { if (!(w[i] > 0)) continue; const u = Math.max(0, Math.min(mx, (a[k] - x0) / d)), v = Math.max(0, Math.min(mz, (a[k + 2] - z0) / d)), c = Math.floor(u), r = Math.floor(v), p = u - c, s = v - r, h = r * nx + c;
    const l = (L[h] * (1 - p) + L[h + 1] * p) * (1 - s) + (L[h + nx] * (1 - p) + L[h + nx + 1] * p) * s, t = (T[h] * (1 - p) + T[h + 1] * p) * (1 - s) + (T[h + nx] * (1 - p) + T[h + nx + 1] * p) * s + 0.7 - a[k + 1], q = l < t ? l : t; if (q > 0) a[k + 1] += q * w[i]; }
}
function ocLift(a, w) { ocTop(); const { x0, z0, d, nx, nz, T, L } = OC; L.fill(0); ocNeed(a, w, T, L, x0, z0, d, nx, nz); ocTent(L); ocRaise(a, w, T, L, x0, z0, d, nx, nz); }      // 大網の各点（座標 a）で足りない高さを格子に集め、なだらかにして足す
function ocAt(T, x, z) { const { x0, z0, d, nx, nz } = OC, fi = clamp((x - x0) / d, 0, nx - 1.001), fj = clamp((z - z0) / d, 0, nz - 1.001), i = Math.floor(fi), j = Math.floor(fj), a = fi - i, b = fj - j, g = j * nx + i;
  return (T[g] * (1 - a) + T[g + 1] * a) * (1 - b) + (T[g + nx] * (1 - a) + T[g + nx + 1] * a) * b; }
function omMove(U, T, kk) { let f = 0; for (let i = 0; i < U.length; i++) { const q = T[i] - U[i], d = q * kk; if (q !== 0) f |= 1; if (d > 1e-4 || d < -1e-4) f |= 2; U[i] += d; } return f; }      // 目標へ近づける。返す値：1 まだ目標と違う点がある、2 目に見えて動いた点がある
function omPut(a, e, ge) {                                 // 下垂した形 H ⇄ めくった形 F。U：体位による移動（割合 Q）、M：胆嚢の挙上による移動（程度 ge）、l0・s0：付着線からの距離で決まる係数
  if (!OM.l0) { OM.l0 = Float64Array.from(OM.d, (d) => Math.min(7, 1.0 + d * 0.45)); OM.s0 = Float64Array.from(OM.d, (d) => sm(0.15, 1.1, d)); }
  const { hang: H, flip: F, cur: U, wt: Q, w, l0, s0 } = OM, M = GB.om, f = 1 - e, s = Math.sin(Math.PI * e);
  for (let i = 0, k = 0; k < a.length; i++, k += 3) { const q = Q[i];
    a[k] = H[k] + (F[k] - H[k]) * e + (U[k] * q + M[k] * ge) * f; a[k + 1] = H[k + 1] + (F[k + 1] - H[k + 1]) * e + (U[k + 1] * q + M[k + 1] * ge) * f; a[k + 1] += s * l0[i]; a[k + 2] = H[k + 2] + (F[k + 2] - H[k + 2]) * e + (U[k + 2] * q + M[k + 2] * ge) * f;
    w[i] = (ge ? Math.max(s0[i], sm(0.2, 1.4, M[k + 2] * ge)) : s0[i]) * f; }              // 付着線の近くは動かさない
}
function omWall(a) { for (let k = 0; k < a.length; k += 3) { const t = wallTop(a[k], a[k + 2]) - 0.45; if (a[k + 1] > t) a[k + 1] = t; } }      // 腹壁より上へは出ない
function omTone(c, A, B, e) { for (let i = 0; i < c.length; i++) c[i] = A[i] + (B[i] - A[i]) * e; }
function updateOmentum(dt) {
  const ta = OM.flipped ? 1 : 0, da = ta - OM.a; let moving = Math.abs(da) > 1e-4;
  OM.a += Math.sign(da) * Math.min(Math.abs(da), dt * 0.8);
  if (!OM.eq) { const f = omMove(OM.cur, OM.tgt, 1 - Math.exp(-2.5 * dt)); if (f & 2) moving = true; OM.eq = !(f & 1); }      // OM.eq：すべての点が目標の位置にある
  if (!moving && !OM.dirty) return; if (OM.a >= 1 && OM.still) { OM.dirty = moving; return; }      // OM.still：めくり終えた形と当たり判定ができている
  nextAttrs(OM.mesh.geometry);
  const P = OM.mesh.geometry.attributes.position, a = P.array, e = OM.a * OM.a * (3 - 2 * OM.a);
  omPut(a, e, GB.e);
  if (e < 1) ocLift(a, OM.w);
  omWall(a);
  if (e <= 0) foldFix(a);
  if (e < 1) leafPut(a, 1 - e);
  if (e !== OM.ce) { const C = OM.mesh.geometry.attributes.color; omTone(C.array, OM.c0, OM.c1, e); C.needsUpdate = true; OM.ce = e; }      // 陰も、めくった形のものへ移す
  P.needsUpdate = true; OM.mesh.geometry.computeVertexNormals(); OM.mesh.geometry.computeBoundingSphere();
  const bt = treeNow(OM.mesh.geometry), rf = bt && (!moving || (OM.rf = (OM.rf || 0) + 1) % 6 === 0); if (rf) bt.refit(); OM.still = e >= 1 && (!bt || rf);   // 当たり判定：動いている間は6フレームごと、止まったら必ず更新
  OM.dirty = moving;
}
""")
rep("OM.tgt[3 * k + 2] = d[2] * 0.8; }\n","OM.tgt[3 * k + 2] = d[2] * 0.8; } OM.eq = false;\n")
# S状結腸と間膜・腹膜垂：点・向き・曲がりを数値の配列に持ち、管・脂肪垂・間膜を別の短い関数で計算する。ひだ・結腸ひもの係数と色、間膜の波と色は走行によらないので、最初に一度だけ計算する
swap("  const C = [], T = [], N = [], B = [], KV = [], KL = [], ph0 = Math.PI, p = V3(), q = V3(), d = V3(), w = V3(), sv = V3();\n","  SIG.bvh = () => {","4bf88fc2f41b","""  // 点・向き・曲がりは、x, y, z の順に並べた数値の配列に持つ（V20。値は V19 と同じ）。C 中心線、T 進む向き、N・B 輪の向き、KV・KL 曲がり
  const eC = 3 * NU, fa = (n) => new Float64Array(n), C = fa(eC + 3), T = fa(eC + 3), N = fa(eC + 3), B = fa(eC + 3), KV = fa(eC + 3), KL = fa(eC + 3), RAD = Float64Array.from({ length: NU + 1 }, (_, i) => rad(i / NU)), RX = Float64Array.from(RT, (p) => p.x), RZ = Float64Array.from(RT, (p) => p.z), F = {}, p = V3(), d = V3(), w = V3();
  for (const k in PA) if (Array.isArray(PA[k])) PA[k] = Float64Array.from(PA[k].flatMap((v) => [v.x, v.y, v.z]));
  for (const a of AP_) { const f = a.u * NU; a.i = Math.floor(f); a.f = f - a.i; a.rr = rad(a.u) * 0.97; a.co = Math.cos(a.ph); a.si = Math.sin(a.ph); }
  const sigLine = (A, Z, e) => { const h = 1.1 * Math.sin(Math.PI * e);
    for (let i = 0, k = 0; i <= NU; i++, k += 3) { const u = i / NU; C[k] = A[k] + (Z[k] - A[k]) * e; C[k + 1] = A[k + 1] + (Z[k + 1] - A[k + 1]) * e; C[k + 2] = A[k + 2] + (Z[k + 2] - A[k + 2]) * e; C[k + 1] += h * sm(0.05, 0.3, u) * sm(0.95, 0.7, u); }
    for (let i = 0, k = 0; i <= NU; i++, k += 3) { const u = i / NU, fl = RET.y(C[k], C[k + 2]) + RAD[i] * 0.86; if (C[k + 1] < fl) C[k + 1] += (fl - C[k + 1]) * (sm(0.93, 0.8, u) * sm(0.0, 0.12, u)); }
    for (let q = 0; q < 6; q++) for (let k = 3; k < eC; k++) C[k] = 0.25 * C[k - 3] + 0.5 * C[k] + 0.25 * C[k + 3]; };
  const sigFrame = () => {                                 // 枠：N は間膜（根部）と反対の向き
    for (let i = 0, k = 0; k <= eC; i++, k += 3) { const a = k ? k - 3 : 0, b = k < eC ? k + 3 : eC; let x = C[b] - C[a], y = C[b + 1] - C[a + 1], z = C[b + 2] - C[a + 2], l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l; T[k] = x; T[k + 1] = y; T[k + 2] = z;
      let dx = C[k] - RX[i], dy = C[k + 1] - RET.y(RX[i], RZ[i]), dz = C[k + 2] - RZ[i]; const s = -(dx * x + dy * y + dz * z); dx += x * s; dy += y * s; dz += z * s;
      if (dx * dx + dy * dy + dz * dz < 0.05) { if (k) { dx = N[k - 3]; dy = N[k - 2]; dz = N[k - 1]; } else { dx = 0; dy = 1; dz = 0; } } l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); N[k] = dx * l; N[k + 1] = dy * l; N[k + 2] = dz * l; }
    for (let q = 0; q < 14; q++) for (let k = 3; k < eC; k += 3) { const x = T[k], y = T[k + 1], z = T[k + 2]; let dx = N[k - 3] + N[k] + N[k] + N[k + 3], dy = N[k - 2] + N[k + 1] + N[k + 1] + N[k + 4], dz = N[k - 1] + N[k + 2] + N[k + 2] + N[k + 5]; const s = -(dx * x + dy * y + dz * z); dx += x * s; dy += y * s; dz += z * s; const l = 1 / (Math.sqrt(dx * dx + dy * dy + dz * dz) || 1); N[k] = dx * l; N[k + 1] = dy * l; N[k + 2] = dz * l; }
    for (let k = 0; k <= eC; k += 3) { B[k] = T[k + 1] * N[k + 2] - T[k + 2] * N[k + 1]; B[k + 1] = T[k + 2] * N[k] - T[k] * N[k + 2]; B[k + 2] = T[k] * N[k + 1] - T[k + 1] * N[k]; } };
  const sigBend = (K, o, a, b) => { const x = C[a] - C[b], y = C[a + 1] - C[b + 1], z = C[a + 2] - C[b + 2], s = 1 / Math.max(1e-3, Math.sqrt(x * x + y * y + z * z)); K[o] = (T[b] - T[a]) * s; K[o + 1] = (T[b + 1] - T[a + 1]) * s; K[o + 2] = (T[b + 2] - T[a + 2]) * s; };      // 点 a と b の間の曲がり（中心へ向く）
  const sigCoef = () => { F.R = fa(nT); F.S = fa(nT); F.c = fa(3 * NV); F.cs = fa(NV); F.sn = fa(NV); F.w = fa(nM); F.k = new Float32Array(3 * nM); F.h = fa(NU + 1);                       // 半径のひだ（R）、陰影（S）、結腸ひもの色（c）、間膜の波（w）と色（k）と裾の幅（h）
    for (let i = 0; i <= NU; i++) { const u = i / NU, r = rad(u); F.h[i] = -(0.5 + 0.22 * Math.sin(u * 37) + 0.12 * Math.sin(u * 83));
      for (let j = 0; j < NV; j++) { const ph = (j / NV) * TAU; let bk = 9; for (const a of TA) bk = Math.min(bk, Math.abs(((ph - a + 3 * Math.PI) % TAU) - Math.PI)); const tw = Math.exp(-(bk * bk) / 0.03);
        const row = Math.floor(((ph - TA[0] + TAU) % TAU) / (TAU / 3)), hs = ((u * 11.5 + row * 0.37 + 0.09 * Math.sin(u * 40 + row)) % 1 + 1) % 1, sl = Math.exp(-(Math.min(hs, 1 - hs) ** 2) / 0.011) * sm(0.12, 0.5, bk), bg = sm(0.0, 0.75, bk) * sm(0.0, 0.08, u);
        F.R[i * NV + j] = r * (0.86 + 0.2 * bg - 0.2 * sl * bg); F.S[i * NV + j] = 1 - 0.42 * sl; if (!i) { cc.copy(cB).lerp(cT, 0.9 * tw); cc.toArray(F.c, 3 * j); F.cs[j] = Math.cos(ph); F.sn[j] = Math.sin(ph); } }
      for (let j = 0; j <= NW; j++) { const v = j / NW, sg = Math.sin(Math.PI * v), q = i * (NW + 1) + j, sh = 0.72 + 0.28 * sm(0, 0.35, v); F.w[q] = 0.2 * sg * Math.sin(u * 60 + 3 * v) + 0.12 * sg * Math.sin(u * 23); cc.copy(cM).lerp(cR, sm(0.5, 0.97, v)); F.k[3 * q] = cc.r * sh; F.k[3 * q + 1] = cc.g * sh; F.k[3 * q + 2] = cc.b * sh; } } };
  const sigTube = (P, K) => { const { R: FR, S: FS, c: FC, cs: CS, sn: SN } = F;
    for (let i = 0, v = 0, k = 0; i <= NU; i++) { const o = 3 * i, a = i ? o - 3 : 0, b = i < NU ? o + 3 : eC, cx = C[o], cy = C[o + 1], cz = C[o + 2], nx = N[o], ny = N[o + 1], nz = N[o + 2], bx = B[o], by = B[o + 1], bz = B[o + 2];
      for (let j = 0; j < NV; j++, v++, k += 3) { const c = CS[j], s = SN[j], x = nx * c + bx * s, y = ny * c + by * s, z = nz * c + bz * s; let R = FR[v], m = x * KV[o] + y * KV[o + 1] + z * KV[o + 2], q = x * KV[a] + y * KV[a + 1] + z * KV[a + 2]; if (q > m) m = q; q = x * KV[b] + y * KV[b + 1] + z * KV[b + 2]; if (q > m) m = q; q = i ? x * KL[a] + y * KL[a + 1] + z * KL[a + 2] : 0; if (q > m) m = q; q = i < NU ? x * KL[o] + y * KL[o + 1] + z * KL[o + 2] : 0; if (q > m) m = q;
        if (m > 0.3) { q = 0.84 / m; if (q < R) R = q; }      // 曲がりの内側で、隣の輪と交差させない
        P[k] = cx + x * R; P[k + 1] = cy + y * R; P[k + 2] = cz + z * R; const g = y * 0.6 + 0.6, sh = (0.62 + 0.38 * (g < 0 ? 0 : g > 1 ? 1 : g)) * FS[v]; K[k] = FC[3 * j] * sh; K[k + 1] = FC[3 * j + 1] * sh; K[k + 2] = FC[3 * j + 2] * sh; } } };
  const sigLeaf = (P, M, e, t, k, x0, y0, z0, ax, ay, az, bx, by, bz, cx, cy, cz) => { const Q = t.p, D = t.n, gx = G.x, gy = G.y, gz = G.z, n = 3 * t.N;      // 脂肪垂 1 つ：ひな形 t を k 倍し、点 (x0, y0, z0) に、軸 a・b・c の向きで置く
    for (let j = 0; j < n; j += 3, e += 3) { const x = Q[j] * k, y = Q[j + 1] * k, z = Q[j + 2] * k, bd = 0.07 * x * x - 0.1 * k, u = D[j], v = D[j + 1], s = D[j + 2]; P[e] = x0 + ax * x + bx * y + cx * z + gx * bd; P[e + 1] = y0 + ay * x + by * y + cy * z + gy * bd; P[e + 2] = z0 + az * x + bz * y + cz * z + gz * bd; M[e] = ax * u + bx * v + cx * s; M[e + 1] = ay * u + by * v + cy * s; M[e + 2] = az * u + bz * v + cz * s; } };
  const a1 = V3(), a2 = V3(), a3 = V3(), sigFat = (P, M) => { for (const a of AP_) { const k = 3 * a.i, f = a.f, { co, si } = a;
      w.set(N[k] * co + B[k] * si, N[k + 1] * co + B[k + 1] * si, N[k + 2] * co + B[k + 2] * si); p.set(C[k] + (C[k + 3] - C[k]) * f, C[k + 1] + (C[k + 4] - C[k + 1]) * f, C[k + 2] + (C[k + 5] - C[k + 2]) * f).addScaledVector(w, a.rr);
      a1.copy(w).multiplyScalar(0.55).addScaledVector(G, 0.7).add(d.set(...a.r).multiplyScalar(0.8)); { const dn = a1.dot(w); if (dn < 0.2) a1.addScaledVector(w, 0.2 - dn); } a1.normalize(); a2.crossVectors(a1, w); if (a2.lengthSq() < 0.02) a2.fromArray(T, k); a2.normalize().multiplyScalar(a.s); a3.crossVectors(a1, a2).multiplyScalar(a.s);
      sigLeaf(P, M, 3 * a.o, a.t, a.k, p.x, p.y, p.z, a1.x, a1.y, a1.z, a2.x, a2.y, a2.z, a3.x, a3.y, a3.z); } };
  const sigMeso = (P) => { const FW = F.w, n = NW + 1;
    for (let i = 0, k = 0; i <= NU; i++) { const u = i / NU, o = 3 * i, r = -(RAD[i] * 0.86), px = C[o] + N[o] * r, py = C[o + 1] + N[o + 1] * r, pz = C[o + 2] + N[o + 2] * r, qx = RX[i], qz = RZ[i], qy = RET.y(qx, qz) + 0.1, lx = px - qx, ly = py - qy, lz = pz - qz, L = Math.sqrt(lx * lx + ly * ly + lz * lz), a = i ? i - 1 : 0, b = i < NU ? i + 1 : NU;
      let mx = RX[b] - RX[a], mz = RZ[b] - RZ[a], l = 1 / (Math.sqrt(mx * mx + 0 + mz * mz) || 1); mx *= l; mz *= l; let dx = lx, dz = lz; const s = -(dx * mx + 0 + dz * mz); dx += mx * s; dz += mz * s; if (dx * dx + dz * dz < 0.01) { dx = 1; dz = 0; } l = 1 / (Math.sqrt(dx * dx + dz * dz) || 1); dx *= l; dz *= l;
      const h = F.h[i], ex = qx + dx * h, ez = qz + dz * h, ey = RET.y(ex, ez) - 0.15, bx = B[o], by = B[o + 1], bz = B[o + 2], g = u > 0.88 ? sm(0.88, 0.95, u) : 0;      // (ex, ey, ez)：根部は、腸と反対の側へ裾を引いて後腹膜に移る
      for (let j = 0; j < n; j++, k += 3) { const v = j / NW, wv = FW[i * n + j], A = (1 - v) * (1 - v), Bq = 2 * v * (1 - v), Cq = v * v; let x = px * A + qx * Bq + ex * Cq, y = py * A + qy * Bq + ey * Cq, z = pz * A + qz * Bq + ez * Cq; x += bx * wv; y += by * wv; z += bz * wv; y -= 0.05 * L * Math.sin(Math.PI * v);
        const fl = RET.y(x, z) + 0.05 * (1 - v) - 0.15 * sm(0.8, 1, v); if (y < fl) y = fl;          // 裾の端は腹膜の下へ入れる（縁が浮いてすき間が見えるのを防ぐ）
        if (u > 0.88) { x += (px - x) * g; y += (py - y) * g; z += (pz - z) * g; }                  // 直腸に移る所では間膜がなくなり、後腹膜に固定される
        P[k] = x; P[k + 1] = y; P[k + 2] = z; } } };
  const CV = Array.from({ length: NU + 1 }, () => V3());
  SIG.build = () => {
    const s = PEL.sex, up = PEL.win === 'i', at = (m, k) => m.geometry.attributes[k].array; { const q = SIG.meso.userData; q.so = up; q.off = !!(q.io || q.so); SIG.meso.visible = !q.off; } if (!F.R) sigCoef();
    sigLine(PA[s + 0], up ? PA.i : PA[s + 1], SIG.e); sigFrame(); for (let k = 0; k <= eC; k += 3) { sigBend(KV, k, k > 6 ? k - 6 : 0, k < eC - 6 ? k + 6 : eC); if (k) sigBend(KL, k - 3, k - 3, k); }      // KL は隣どうしの輪だけで求めた値
    sigTube(at(SIG.mesh, 'position'), at(SIG.mesh, 'color')); sigFat(at(SIG.fat, 'position'), at(SIG.fat, 'normal')); sigMeso(at(SIG.meso, 'position')); at(SIG.meso, 'color').set(F.k);
    for (const m of [SIG.mesh, SIG.fat, SIG.meso]) { const g = m.geometry; g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; if (m === SIG.fat) g.attributes.normal.needsUpdate = true; else g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); }
    CV.forEach((p, i) => p.fromArray(C, 3 * i)); SIG.C = CV;
  };
""")
# S状結腸を動かし終えたときの当たり判定：木を作り直さず（3 つの面で 16〜24 ms）、箱だけを合わせる。光線の当たり方は同じ（t/refit.cjs）
rep("  SIG.bvh = () => { for (const m of [SIG.mesh, SIG.fat, SIG.meso]) { if (m.geometry.boundsTree) m.geometry.disposeBoundsTree(); m.geometry.computeBoundsTree(); } };\n","  SIG.bvh = () => { for (const m of [SIG.mesh, SIG.fat, SIG.meso]) { const g = m.geometry, t = treeNow(g), u = g.userData; if (t && u.tr === t) t.refit(); else { if (t) g.disposeBoundsTree(); g.computeBoundsTree(); u.tr = g.boundsTree; } } };      // u.tr：この処理で、実際の形から作った木。手のすいた時間（treeIdle）に、座標がまだすべて 0 のうちに作られた木は、1 つの葉に全三角形が入っていて、箱を合わせても使えない（光線 1 本に 3 ms かかる）ので作り直す\n")
# 頂点を囲む箱（computeBoundingBox）も、外接球と同じように配列を直接読む
rep("{ const G = THREE.BufferGeometry.prototype, vn = G.computeVertexNormals, bs = G.computeBoundingSphere, ok = ","{ const G = THREE.BufferGeometry.prototype, vn = G.computeVertexNormals, bs = G.computeBoundingSphere, bb = G.computeBoundingBox, ok = ")
rep("  G.computeBoundingSphere = function () {\n","""  G.computeBoundingBox = function () {
    const pa = this.attributes.position; if (!ok(pa) || !pa.count || (this.morphAttributes.position && this.morphAttributes.position.length)) return bb.call(this);
    if (this.boundingBox === null) this.boundingBox = new THREE.Box3(); const P = pa.array, n = 3 * pa.count; let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < n; i += 3) { const x = P[i], y = P[i + 1], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    this.boundingBox.min.set(x0, y0, z0); this.boundingBox.max.set(x1, y1, z1); };
  G.computeBoundingSphere = function () {
""")
# ================= 13. 術式ガイドの名札：置く順番を変えても欠けるときは、点と向きの組み合わせを探す =================
# 名札を付ける点の候補（altOf）は、臓器が動いている途中の形から選ばれることがあり、選ばれ方によっては、小さな横画面でどの順番に置いても 1 個が欠けた
rep("const labPlace = (e, s, big) => { if (big","const labPlace = (e, s, big) => { const f = HK.labO ? HK.labO.get(e) : undefined; if (f !== undefined) { const [x, y] = labAt(f, s, e._W); return labFree(x, y, e._W, s) ? f : -1; } if (big")
rep("  HK.labTop = b.top; HK.labPt = b.pt; E.forEach((e, i) => { [e._o, e._a, e._w] = b.s[i]; }); drawLabels();\n}\n","""  if (b.m.length && lnLabFit(E.length - b.m.length)) { HK.labTop = null; if (!off().length) HK.labKeep = lnSig(); return; }
  HK.labTop = b.top; HK.labPt = b.pt; E.forEach((e, i) => { [e._o, e._a, e._w] = b.s[i]; }); drawLabels();
}
/* 名札ごとに、見えている点と文字の向きの組み合わせを挙げ、互いに重ならない選び方を探す。置ける候補がいちばん少ない名札から決め、残りの名札の候補をそのつど絞り、候補がなくなれば後戻りする。min 個より多く置けるときだけ使う */
const lnOver = (p, q) => (Math.abs(p.x - q.s.x) < (p.w + 5) / 2 + 2 && Math.abs(p.y - q.s.y) < 13.5) || segBox(p.s.x, p.s.y, p.x, p.y, q);      // p の文字が q の点を隠すか、p の引出線が q の文字を横切る
const lnClash = (a, b) => (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 2 && Math.abs(a.y - b.y) < 21) || Math.hypot(a.s.x - b.s.x, a.s.y - b.s.y) < (a.big || b.big ? 46 : 8) || lnOver(a, b) || lnOver(b, a) || segSeg(a.s.x, a.s.y, a.x, a.y, [b.s.x, b.s.y, b.x, b.y]);      // 間隔は labFree と同じ
function lnLabFit(min) {
  const gr = LN.gr && LN.gr.sig === lnSig().join() ? LN.gr : { h: [], f: {} }, V = [], R = new Map(), pt = HK.labPt || {}, fx = (L, p) => [p, { ...L, fx: p }]; labPut = labPut.filter((q) => q.hud); labLn = [];
  for (const L of labList()) { const e = labelEls[L.k]; if (!e || !LN.s.lab.includes(L.k)) continue;
    const T = lnKeyT(L), Q = [...(L.p ? [[L.p, L]] : []), ...(pt[L.k] ? [fx(L, pt[L.k])] : []), ...(L.alt ? L.alt().map((p) => [p, L]) : []), ...[...gr.h.filter((h) => isT(h.w, T)), ...(gr.f[L.k] || [])].map((h) => fx(L, h.p))].map(([p, l]) => ({ p, s: labSee(l, p) })).filter((q) => q.s), C = [], O = [];      // 決めた点、いま使っている点、面の上の候補点、画面を調べて見えていた点
    const mx = Q.reduce((a, q) => a + q.s.x, 0) / Q.length, my = Q.reduce((a, q) => a + q.s.y, 0) / Q.length, d = (q) => Math.hypot(q.s.x - mx, q.s.y - my); Q.sort((a, b) => d(a) - d(b));
    for (const q of Q) if (C.length < 10 && C.every((c) => Math.hypot(c.s.x - q.s.x, c.s.y - q.s.y) > 9)) C.push(q);                     // 見えている範囲の中ほどから、9 画素以上離れた 10 点まで
    C.forEach((c, n) => LABO.forEach((_, i) => { const [x, y] = labAt(i, c.s, e._W); if (labFree(x, y, e._W, c.s)) O.push({ p: c.p, s: c.s, i, x, y, w: e._W, h: 20, big: L.r > 3, n: n * 0.4 + (i > 13 ? 3 : i > 7 ? 2 : 0) }); }));
    if (O.length) V.push({ k: L.k, e, O: O.sort((a, b) => a.n - b.n) }); }
  if (V.length <= min) return false; let left = 400;
  const go = (U) => { if (!U.length) return true; const v = U.reduce((a, u) => (u.O.length < a.O.length ? u : a)), W = U.filter((u) => u !== v);
    for (const q of v.O) { if (left-- <= 0) return false; const N = []; for (const u of W) { const O = u.O.filter((r) => !lnClash(q, r)); if (!O.length) break; N.push({ k: u.k, O }); } if (N.length === W.length && go(N)) { R.set(v.k, q); return true; } } return false; };
  if (!go(V)) return false;
  HK.labPt = {}; HK.labO = new Map(); for (const v of V) { const q = R.get(v.k); HK.labPt[v.k] = q.p.clone(); HK.labO.set(v.e, q.i); v.e._w = 0; } drawLabels(); HK.labO = null; return V.every((v) => lnShown(v.k));
}
""")
# 構造が画面の外にあるときは「画面に出ていない構造」の案内をカードに書く。その分だけカードが伸びて、ほかの名札の場所をふさぐことがあったので、書いたあとで置き直し、その置き方を保つ
rep("if (s.ty === 'see' && !s.cv && LN.note !== n) { LN.note = n; LQ('.h').innerHTML = n; }","if (s.ty === 'see' && !s.cv && LN.note !== n) { LN.note = n; LQ('.h').innerHTML = n; if (n) lnNoted(f); }")
rep("/* ---- 毎フレームの処理 ---- */\nHK.pre =","""/* 案内を書いて伸びたカードを避け、名札を置き直す。さらに欠けた名札があれば、その名前も案内に加える */
function lnNoted(f) {
  for (let k = 0; k < 3; k++) { lnLabRe(); const g = labList().filter((L) => LN.s.lab.includes(L.k) && !lnShown(L.k)).map((L) => L.ja); if (g.join() === f.join()) break; f = g; LN.note = f.length ? lnNote(f) : ''; LQ('.h').innerHTML = LN.note; }
  HK.labKeep = lnSig();
}

/* ---- 毎フレームの処理 ---- */
HK.pre =""")
rep("{ if (!f.length) HK.labKeep = lnSig(); const n = f.length","{ HK.labKeep = lnSig(); const n = f.length")      # 欠けた名札があっても、決めた置き方を保つ（順に置き直し続けると、ほかの名札が消えたり現れたりする）
rep("const n = f.length ? `<b>画面に出ていない構造</b>${[...new Set(f)].join('、')}。視野を動かして探してください` : '';","const n = f.length ? lnNote(f) : '';")
rep("function lnLabRe() {\n","const lnNote = (f) => `<b>画面に出ていない構造</b>${[...new Set(f)].join('、')}。視野を動かして探してください`;\nfunction lnLabRe() {\n")
rep("lnLabFix, lnLabRe, labSee","lnLabFix, lnLabRe, lnLabFit, labSee")
open(S+'main.js','w',encoding='utf-8').write(m); print('p12 ok',len(m))
