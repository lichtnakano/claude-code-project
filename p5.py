"""V18：学習モード・斜視鏡の補助表示・操作の向きの是正などを main.js に加える（p4.py のあとに実行する）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import re
S=ROOT+'src/'; W=ROOT; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:110]); m=m.replace(a,b)
rd=lambda f: open(W+f,encoding='utf-8').read()
# ---- 操作の向き：3方式（標準・見たい方向へ・実機）。V17 の「見たい方向へ」は、ドラッグでは逆の意味になっていた ----
rep('ob: Math.PI / 6, inv: false, contact: 0 };','ob: Math.PI / 6, mode: 0, contact: 0 };')
rep("const f = slow ? 0.35 : 1, ang = 0.6 * f * dt, lin = 5 * f * dt, h = S.inv ? -1 : 1;\n  if (keys.has('KeyW')) S.tp -= ang; if (keys.has('KeyS')) S.tp += ang;",
    "const f = slow ? 0.35 : 1, lin = 5 * f * dt, h = S.mode === 2 ? -1 : 1, ang = 0.6 * f * dt * (S.mode === 2 ? 27.5 / Math.max(8, SCOPE_L - S.depth) : 1);\n  if (keys.has('KeyW')) S.tp -= ang * h; if (keys.has('KeyS')) S.tp += ang * h;")
rep("  const k = (e.shiftKey ? 0.35 : 1) * 2.4 / Math.max(innerWidth, innerHeight);\n",'')
rep("else { S.ty -= dx * k * (S.inv ? -1 : 1); S.tp = clamp(S.tp - dy * k, W.pmin, W.pmax); }\n});","else dragTo(dx, dy, e.shiftKey ? 0.35 : 1);\n});")
rep("if (tp.size === 1) { const k = 2.4 / Math.max(innerWidth, innerHeight); S.ty -= dx * k * (S.inv ? -1 : 1); S.tp = clamp(S.tp - dy * k, W.pmin, W.pmax); }","if (tp.size === 1) dragTo(dx, dy);")
rep("if (state !== 'run' || (e.target.closest && e.target.closest('#plist'))) return; lookCancel();","const over = e.target.closest && e.target.closest('#plist,#mission'); if (state !== 'run' || (over && (over.id === 'plist' || over.scrollHeight > over.clientHeight + 2))) return; lookCancel();")
rep("['segInv', (v) => { S.inv = v === '1'; }]","['segInv', (v) => setMode(+v)]")
# ---- 押したとき（ドラッグでない）：構造の名前、学習モードの選択。小窓を押すと視点の切り替え（ダブルタップをやめた） ----
rep("mouseDrag = { x: e.clientX, y: e.clientY, b: e.button };","mouseDrag = { x: e.clientX, y: e.clientY, b: e.button, x0: e.clientX, y0: e.clientY, t: performance.now() };")
rep("const mUp = (e) => { mouseDrag = null;","""const nextExt = () => { extView = (extView + 1) % EXT_VIEWS.length; toast('小窓：' + (W.kind === 'vats' ? VEXT : EXT_VIEWS)[extView].n); };
const tapAt = (x, y, touch) => { const b = $('inset').getBoundingClientRect(); if (b.width && x > b.left && x < b.right && y > b.top && y < b.bottom) nextExt(); else if (HK.click) HK.click(x, y, touch); };
const mUp = (e) => { const d = mouseDrag; if (d && d.b === 0 && e.type === 'pointerup' && state === 'run' && performance.now() - d.t < 450 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 5) tapAt(e.clientX, e.clientY, false); mouseDrag = null;""")
rep("let pinch = null, lastTap = 0; const tl = $('touch');","let pinch = null, multi = false; const tl = $('touch');")
rep("tp.set(e.pointerId, { x: e.clientX, y: e.clientY });\n  if (tp.size === 2) pinch = two();\n  if (tp.size === 1) { const now = performance.now(); if (now - lastTap < 280) { extView = (extView + 1) % EXT_VIEWS.length; toast('小窓：' + EXT_VIEWS[extView].n); } lastTap = now; }",
    "tp.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() });\n  if (tp.size === 1) multi = false; if (tp.size === 2) { pinch = two(); multi = true; }")
rep("const tUp = (e) => { tp.delete(e.pointerId);","const tUp = (e) => { const d = tp.get(e.pointerId); if (d && !multi && e.type === 'pointerup' && state === 'run' && performance.now() - d.t < 450 && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 9) tapAt(e.clientX, e.clientY, true); tp.delete(e.pointerId);")
rep("addEventListener('keydown', (e) => {\n  if (e.code === 'Tab') { e.preventDefault(); extView = (extView + 1) % EXT_VIEWS.length; return; }",
    "addEventListener('keydown', (e) => {\n  if (HK.key && HK.key(e)) { e.preventDefault(); e.stopImmediatePropagation(); return; }                 // 学習モードのキー\n  if (e.code === 'Tab' && state === 'run') { e.preventDefault(); nextExt(); return; }")
# ---- 小窓：カメラヘッドまで入る画角にする ----
rep("extCam.position.copy(EXT_VIEWS[extView].p); extCam.up.set(0, extView === 1 ? 0 : 1, extView === 1 ? -1 : 0); extCam.lookAt(0, 1, 0);","extFrame('a' + extView, EXT_VIEWS[extView].p, V3(0, 1, 0), extView === 1 ? V3(0, 0, -1) : UPY, BOXA);")
rep("extCam.position.copy(V.f(s)); extCam.up.set(0, extView % 3 === 2 ? 1 : 0, extView % 3 === 2 ? 0 : -1); extCam.lookAt(0, 0, -26);","extFrame(VS.side + extView, V.f(s), V3(0, 0, -26), extView % 3 === 2 ? UPY : V3(0, 0, -1), V.box || (V.box = corners([-15, -10, -42], [15, 11, -8])));")
# ---- V17 の誤り：「奇静脈弓」の名前が、弓（上大静脈に入る所）ではなく横隔膜近くの奇静脈に付いていた ----
rep("L('azy', '奇静脈弓', near(mid('azy', 0.85)));","L('azy', '奇静脈弓', near(mid('azy', 0.07))); L('azv', '奇静脈', near(mid('azy', 0.4)));")
# ---- 補助表示（aid.js）と、学習モードからの差し込み口（HK） ----
rep("/* ================= 体外図 ================= */","/* 学習モード（末尾の learn.js）からの差し込み口。pre・step：毎フレーム　center：中央の表示　click・key：入力　names：中央の構造名を出すか　lock：向きと深さの固定　lab：出す名前 */\nconst HK = { pre: null, step: null, center: null, click: null, key: null, names: true, lock: null, axm: false, lab: null };\n"+rd('aid.js')+"\n/* ================= 体外図 ================= */")
rep("ext.add(rod, rodOut, cone);\n","ext.add(rod, rodOut, cone); const EXTK = KIT(ext, { rodOut });\n")
rep("setCyl(rodOut, port, port.clone().addScaledVector(_ax, -14));","kitPut(EXTK, port);")
rep("vExt.visible = false; tScene.add(vExt);","vExt.visible = false; tScene.add(vExt); const VEXTK = KIT(vExt, { rodOut: vRodOut });")
rep("setCyl(vRodOut, port, port.clone().addScaledVector(_ax, -12));","kitPut(VEXTK, port);")
rep("if (state === 'run') { scopeInput(dt); adaptRes(raw); }","if (state === 'run') { scopeInput(dt); if (HK.pre) HK.pre(dt); adaptRes(raw); }")
rep("if (state === 'run' && W.kind === 'abd') lookStep(dt); updateScope(dt, t);","if (state === 'run') lookStep(dt); updateScope(dt, t); if (state === 'run') aidStep(dt);")
rep("    drawDirs();\n    $('hudTR').innerHTML = `","    drawDirs(); if (HK.step) HK.step(dt);\n    const hs = `")
rep("斜視の向き ${((((S.phi * 180 / Math.PI) % 360) + 540) % 360 - 180).toFixed(0)}°`;","斜視の向き ${((((S.phi * 180 / Math.PI) % 360) + 540) % 360 - 180).toFixed(0)}°`; if (hs !== HUDS.s) { HUDS.s = hs; $('hudTR').innerHTML = hs; }")
rep("let last = performance.now(), senseT = 0, labT = 0;","let last = performance.now(), senseT = 0, labT = 0; const HUDS = { s: '' };")
rep("$('center').innerHTML = centerObj ? `${ja}<small>${en} · ${h.distance.toFixed(1)} cm</small>` : '';","const s = HK.center ? HK.center(h, ja, en) : centerObj ? `${ja}<small>${en} · ${h.distance.toFixed(1)} cm</small>` : ''; if (s !== HUDS.c) { HUDS.c = s; $('center').innerHTML = s; }")
rep("const settled = () => !SI.dirty","const settled = () => W.kind === 'vats' ? !(VS[VS.side] && VS[VS.side].lr.moving) : !SI.dirty")
# ---- 方位の表示：小窓・ダイヤル・学習のカードを避ける（中心から外へ向かう線が、枠に当たる手前に置く） ----
rep("  DP.ix = r.width ? r.left - DP.x + 26 : 1e9; DP.iy = r.width ? r.top - 18 : 1e9;\n","  DP.box = ['inset', 'dial', 'mission'].map((i) => $(i).getBoundingClientRect()).filter((b) => b.width).map((b) => [b.left - 42, b.right + 42, b.top - 16, b.bottom + 16]);\n")
rep("DP.k = k;\n  const H = innerHeight, tall = H > innerWidth, r = $('inset').getBoundingClientRect(), hb","DP.k = k;\n  const H = innerHeight, tall = H > innerWidth, hb")
rep("    if (q.dx > 0 && q.dy > 0) k = Math.min(k, Math.max((DP.ix - W2) / q.dx, (DP.iy - H2) / q.dy));\n","""    for (const [l, r, t, b] of DP.box) { const x1 = (l - W2) / q.dx, x2 = (r - W2) / q.dx, y1 = (t - H2) / q.dy, y2 = (b - H2) / q.dy, a = Math.max(Math.min(x1, x2), Math.min(y1, y2)), z = Math.min(Math.max(x1, x2), Math.max(y1, y2)); if (a > 0 && a < z && a < k) k = a; }
""")
# ---- 名前：候補の一覧を関数に分け、課題で決めた名前だけを出せるようにする ----
i=m.index("  let list; if (W.labels) { list = W.labels();"); j=m.index("  labAnc = []; for (const L of list) if (L.p)",i); body=m[i:j]
m=m[:i]+"  let list = labList(); if (HK.lab) list = list.filter((L) => HK.lab.includes(L.k));\n"+m[j:]
rep("function drawLabels() {\n","function labList() {                                   // 名前をつけられる構造（いまの空間・状態）\n"+body.rstrip()+"\n  return list;\n}\nfunction drawLabels() {\n")
rep("document.querySelectorAll('.hud,#inset,#center,#tbar,#plist')","document.querySelectorAll('.hud,#inset,#center,#tbar,#plist,#dial,#mission,#tell')")
rep("ui: /^(inset|tbar|plist)$/.test(e.id)","ui: /^(inset|tbar|plist|dial|mission|tell)$/.test(e.id)")
# ---- アトラスの説明文を、名前を押したときの説明・構造あての解説にも使う ----
AD={}; DK={}
def ad(mm):
    i_,ja,en,ms,desc=mm.group(1),mm.group(2),mm.group(3),mm.group(4),mm.group(5); AD[i_]=desc
    k=re.match(r"K\(([^)]*)\)",ms)
    if k:
        for q in re.findall(r"'(\w+)'",k.group(1)): DK[q]=i_
    return f"AB('{i_}', '{ja}', '{en}', {ms}, AD.{i_}"
m,n=re.subn(r"AB\('(\w+)', '([^']*)', '([^']*)', (K\([^)]*\)|\[[^\]]*\]|pelOf\([^)]*\)), '([^']*)'",ad,m); assert n>45,n
DK.update(si='a_si',sig='a_colS',epi='a_colS',mes='a_mes',msig='a_msig',teres='a_teres',falci='a_falci',ret='a_ret',wall='a_wall',cov='a_calot',hdl='a_hd')
q=lambda s:"'"+s+"'"
rep("const AB = (id, ja, en, meshes, desc, o = {})","const AD = {\n"+''.join(f"  {k}: {q(v)},\n" for k,v in AD.items())+"};\nconst DESC = Object.fromEntries(Object.entries({ "+', '.join(f"{k}: '{v}'" for k,v in DK.items())+" }).map(([k, id]) => [k, AD[id]]));       // 構造の名前（ORG のキーなど）→ 説明\nconst AB = (id, ja, en, meshes, desc, o = {})")
print('descriptions',n)
import os
LV=rd('lv.json').strip() if os.path.exists(W+'lv.json') else '{}'
m+="\n"+rd('lessons.js')+"\n/* お手本の視野とヒントの点。ポート、ヨー、ピッチ、深さ、斜視の向き、[目標の座標] */\nconst LV = "+LV+";\n"+rd('learn.js')+"\nsetMode(SETS.mode);\n"
open(S+'main.js','w',encoding='utf-8').write(m)
