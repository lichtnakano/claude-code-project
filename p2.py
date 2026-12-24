import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; W=ROOT; m=open(S+'main.js',encoding='utf-8').read(); h=open(S+'head.html',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:90]); m=m.replace(a,b)
# ---- 見る・代表的な視野 ----
rep("function togglePanel(on) {",open(W+'look.js',encoding='utf-8').read()+"function togglePanel(on) {")
# 一覧（HTML）は VIEWS のあとで作る
i=m.index("{\n  const box = $('plist');"); j=m.index("/* ================= 見たい構造へスコープを向ける"); lst=m[i:j]; m=m[:i]+m[j:]
lst=lst.replace("""const i = ITEMS.indexOf(it);
    return `<div class="plr"><input type="checkbox" id="pl${i}" checked><span class="pln" data-i="${i}">${it.ja}</span>""","""const i = ITEMS.indexOf(it);
    return `<div class="plr"><input type="checkbox" id="pl${i}" checked><span class="pln" data-i="${i}">${it.ja}</span><button class="plv" data-i="${i}" aria-label="${it.ja}を見る">見る</button>""")
a="""  box.innerHTML = '<div class="plh">構造の一覧<button id="plClose" aria-label="閉じる">×</button></div>' + GROUPS"""; assert lst.count(a)==1
lst=lst.replace(a,"""  box.innerHTML = '<div class="plh">構造の一覧<button id="plClose" aria-label="閉じる">×</button></div><div class="plg">代表的な視野</div><div class="plvw">' + VIEWS.map((v, i) => `<button data-v="${i}">${v.n}</button>`).join('') + '</div>' + GROUPS""")
a="""  box.querySelectorAll('.pln').forEach((e) => { e.onclick = () => selectItem(ITEMS[+e.dataset.i]); });"""; assert lst.count(a)==1
lst=lst.replace(a,a+"""
  box.querySelectorAll('.plv').forEach((e) => { e.onclick = () => lookItem(ITEMS[+e.dataset.i]); });
  box.querySelectorAll('.plvw button').forEach((e) => { e.onclick = () => goView(+e.dataset.v); });""")
lst=lst.replace("名前を押すと、その構造が光ります。","名前を押すとその構造が光り、「見る」を押すと見える位置へスコープが動きます。")
k=m.index("function togglePanel(on) {"); m=m[:k]+lst+m[k:]
rep("  updateScope(dt, t); const p3","  if (state === 'run' && W.kind === 'abd') lookStep(dt); updateScope(dt, t); const p3")
rep("function start() {\n","function start() {\n  lookCancel();\n")
rep("  if (e.pointerType === 'touch' || state !== 'run') return;\n  mouseDrag = {","  if (e.pointerType === 'touch' || state !== 'run') return; lookCancel();\n  mouseDrag = {")
rep("addEventListener('wheel', (e) => {\n  if (state !== 'run') return;","addEventListener('wheel', (e) => {\n  if (state !== 'run' || (e.target.closest && e.target.closest('#plist'))) return; lookCancel();")
rep("tl.addEventListener('pointerdown', (e) => {\n","tl.addEventListener('pointerdown', (e) => {\n  lookCancel();\n")
rep("  keys.add(e.code); slow = e.shiftKey;\n  if (state !== 'run') return;","  keys.add(e.code); slow = e.shiftKey;\n  if (state !== 'run') return;\n  if (/^(Key[WASDQEZC]|Digit[123])$/.test(e.code)) lookCancel();")
rep("$('tbPort').onclick = () => setPort(","$('tbPort').onclick = () => (lookCancel(), setPort(")
rep("(S.port + 1) % W.ports.length);","(S.port + 1) % W.ports.length));")
rep("window.__lv = { GB, GBF, setGB, snapAbd,","window.__lv = { GB, GBF, setGB, snapAbd, LK, VIEWS, goView, lookItem, findView, aimAt, RINGS, flyTo, lookCancel, settled,")
rep("IT('腹壁（壁側腹膜）', [wall])","IT('腹壁（壁側腹膜）', [wall], { aim: V3(0, wallTop(0, 10), 10), near: 5 })")
for a,b in (
  ("IT('横行結腸間膜', [byKey('mcol')])","IT('横行結腸間膜', [byKey('mcol')], { st: { om: 1 } })"),("IT('小腸間膜', [MES.mesh])","IT('小腸間膜', [MES.mesh], { st: { pose: 2, om: 1 } })"),("IT('虫垂間膜', [byKey('mapp')])","IT('虫垂間膜', [byKey('mapp')], { st: { ap: 1 } })"),
  ("IT('十二指腸', [byKey('duod')])","IT('十二指腸', [byKey('duod')], { st: { gb: 1 } })"),("IT('小腸（空腸・回腸）', [SI.mesh])","IT('小腸（空腸・回腸）', [SI.mesh], { st: { om: 1 } })"),("IT('上行結腸・盲腸', [byKey('colA')])","IT('上行結腸・盲腸', [byKey('colA')], { st: { pose: 2, om: 1 } })"),
  ("IT('横行結腸', [byKey('colT')])","IT('横行結腸', [byKey('colT')], { st: { om: 1 } })"),("IT('下行結腸', [byKey('colD')])","IT('下行結腸', [byKey('colD')], { st: { pose: 3, om: 1 } })"),("IT('S状結腸', [byKey('colS'), byKey('colS2')])","IT('S状結腸', [byKey('colS'), byKey('colS2')], { st: { pose: 1, om: 1, si: 1 } })"),
  ("IT('虫垂', [byKey('app')])","IT('虫垂', [byKey('app')], { st: { pose: 2, om: 1, si: 1 } })"),("IT('結腸ひも', [byKey('tFree'), byKey('tMeso'), byKey('tOm')])","IT('結腸ひも', [byKey('tOm'), byKey('tMeso'), byKey('tFree')], { st: { pose: 2, om: 1 }, aim: V3(-7.5, 3.8, 4), near: 5 })"),
  ("IT('脾臓', [byKey('spleen')])","IT('脾臓', [byKey('spleen')], { st: { om: 1 } })"),("IT('膵臓', [byKey('panc')])","IT('膵臓', [byKey('panc')], { hid: '胃と小網・横行結腸間膜の後ろ（後腹膜）にあります。腹腔アトラスで見られます' })"),("IT('後腹膜（壁側腹膜）', [RET.mesh])","IT('後腹膜（壁側腹膜）', [RET.mesh], { st: { pose: 1, om: 1, si: 1 } })")): rep(a,b)
# ---- 大網枝：模様の横方向が引き伸ばされた所で、血管の端が槍の穂先のように広がって見えるのを防ぐ ----
rep("          float sp = 2.8, cl = floor(wx / sp), fx = fract(wx / sp) - 0.5;","""          float gx = abs(xo + 0.06 + (fbm(vec3((xo + 0.06) * 0.25, d * 0.16, 3.0)) - 0.5) * (1.0 + d * 0.25) - wx) / 0.06, gf = smoothstep(0.12, 0.45, gx); gx = clamp(gx, 0.25, 2.2);   // 横方向の伸び
          float sp = 2.8, cl = floor(wx / sp), fx = fract(wx / sp) - 0.5;""")
rep("float ep = smoothstep(wv, wv * 0.3, abs(fx)) * has","float ep = smoothstep(wv, wv * 0.3, abs(fx) / gx) * gf * has")
rep("float br = smoothstep(wv * 0.7, wv * 0.2, abs(fx2)) * step(","float br = smoothstep(wv * 0.7, wv * 0.2, abs(fx2) / gx) * gf * step(")
# ---- 小腸の急な曲がりで、管の内側の面が裏返って黒く見えるのを防ぐ ----
rep("""  const FN = [], FB = [], nrm = V3(0, 1, 0);
  for (let i = 0; i <= seg; i++) {
    const T = curve.getTangentAt(i / seg).normalize();""","""  const FN = [], FB = [], nrm = V3(0, 1, 0), FC = [];
  for (let i = 0; i <= seg; i++) FC.push(curve.getPointAt(i / seg));
  for (let it = 0; it < SI.sm; it++) { let ax = FC[0].x, ay = FC[0].y, az = FC[0].z;                    // 中心線の細かい折れをならす（折れた所で管の内側の面が裏返り、黒い欠けに見えた）
    for (let i = 1; i < seg; i++) { const b = FC[i], c = FC[i + 1], bx = b.x, by = b.y, bz = b.z; b.set(0.25 * ax + 0.5 * bx + 0.25 * c.x, 0.25 * ay + 0.5 * by + 0.25 * c.y, 0.25 * az + 0.5 * bz + 0.25 * c.z); ax = bx; ay = by; az = bz; } }
  const FT = FC.map((_, i) => V3().subVectors(FC[Math.min(seg, i + 1)], FC[Math.max(0, i - 1)]).normalize());
  let FK = FC.map((_, i) => { const a = Math.max(0, i - 1), b = Math.min(seg, i + 1); return V3().subVectors(FT[b], FT[a]).divideScalar(Math.max(0.05, FC[a].distanceTo(FC[b]))); });   // 曲率ベクトル（曲がりの内側を向く）
  const RR = new Float32Array((seg + 1) * RS), CS = [], SN = []; for (let j = 0; j < RS; j++) { CS.push(Math.cos((j / RS) * Math.PI * 2)); SN.push(Math.sin((j / RS) * Math.PI * 2)); }
  for (let i = 0; i <= seg; i++) {
    const T = FT[i];""")
rep("nrm.addScaledVector(T, -nrm.dot(T)).normalize(); FN.push(nrm.clone()); FB.push(V3().crossVectors(T, nrm));\n  }","""nrm.addScaledVector(T, -nrm.dot(T)).normalize(); FN.push(nrm.clone()); FB.push(V3().crossVectors(T, nrm));
    const u = i / seg, rr = SI.r * (1 + 0.06 * Math.sin(u * 310) + 0.04 * Math.sin(u * 97)), kn = FK[i].dot(FN[i]), kb = FK[i].dot(FB[i]);          // ところどころ太さが変わる（蠕動・内容物）
    for (let j = 0; j < RS; j++) { const h = rr * (CS[j] * kn + SN[j] * kb); RR[i * RS + j] = h > SI.h0 ? rr * (SI.h0 + SI.h1 * (1 - Math.exp(-(h - SI.h0) / SI.h1))) / h : rr; }   // 曲がりの内側：h が 1 を超えると隣の輪と交わって面が裏返るので、管をへこませる
  }
  for (let i = 1; i <= seg; i++) for (let j = 0; j < RS; j++) { const v = RR[(i - 1) * RS + j] + SI.dr; if (RR[i * RS + j] > v) RR[i * RS + j] = v; }                                       // へこみは長さ方向になだらかにつなぐ
  for (let i = seg - 1; i >= 0; i--) for (let j = 0; j < RS; j++) { const v = RR[(i + 1) * RS + j] + SI.dr; if (RR[i * RS + j] > v) RR[i * RS + j] = v; }
  SI.fc = FC;""")
rep("    const u = i / seg, c = curve.getPointAt(u), N = FN[i], B = FB[i];","    const u = i / seg, c = FC[i], N = FN[i], B = FB[i];")
rep("    const rr = SI.r * (1 + 0.06 * Math.sin(u * 310) + 0.04 * Math.sin(u * 97));          // ところどころ太さが変わる（蠕動・内容物）\n","")
rep("      const a = (j / RS) * Math.PI * 2, nx = Math.cos(a), ny = Math.sin(a);\n      const p = _sp","      const nx = CS[j], ny = SN[j], rr = RR[i * RS + j];\n      const p = _sp")
rep("const SI = { base: D.si.map((p) => V3(...p)), r: 1.3 };","const SI = { base: D.si.map((p) => V3(...p)), r: 1.3, sm: 14, h0: 0.4, h1: 0.32, dr: 0.16, km: 1.6, kn: 60 };")
# ---- 大網のかぶさり ----
rep("function updateOmentum(dt) {",open(W+'oc.js',encoding='utf-8').read()+"function updateOmentum(dt) {")
rep("""    a[k + 1] += lift;
    const top = wallTop(a[k], a[k + 2]) - 0.45; if (a[k + 1] > top) a[k + 1] = top;
  }""","""    a[k + 1] += lift; OM.w[i] = Math.max(sm(0.15, 1.1, d), sm(0.2, 1.4, GB.om[k + 2] * GB.e)) * (1 - e);   // 付着線の近くは動かさない
  }
  if (e < 1) ocLift(a, P.count, OM.w);
  for (let i = 0, n = P.count; i < n; i++) { const k = 3 * i, top = wallTop(a[k], a[k + 2]) - 0.45; if (a[k + 1] > top) a[k + 1] = top; }
  if (e <= 0) foldFix(a);
  if (e < 1) leafPut(a, 1 - e);""")
rep("const OM = { mesh: ORG.omen.mesh, a: 0, flipped: false, dirty: true };","const OM = { mesh: ORG.omen.mesh, a: 0, flipped: false, dirty: true, w: new Float32Array(ORG.omen.mesh.geometry.attributes.position.count) };")
rep("if (siT <= 0 || !moving) { buildSI(); siT = 0.15; }","if (siT <= 0 || !moving) { buildSI(); siT = 0.15; if (OM.a < 1) OM.dirty = true; }")
rep("  SI.cur.forEach((c, k) => c.copy(SI.tgt[k])); SI.dirty = true; siT = 0; updateSI(0);\n","")
rep("  OM.a = OM.flipped ? 1 : 0; OM.cur.set(OM.tgt); OM.dirty = true; updateOmentum(0);","  SI.cur.forEach((c, k) => c.copy(SI.tgt[k])); SI.dirty = true; siT = 0; updateSI(0);\n  OM.a = OM.flipped ? 1 : 0; OM.cur.set(OM.tgt); OM.dirty = true; updateOmentum(0);")
i=m.index("{ // 結腸ひも：帯が結腸の表面から 0.1〜0.15cm 浮いていて"); j=m.index("const solids = [...pickables];",i); m=m[:i]+open(W+'taenia.js',encoding='utf-8').read()+m[j:]
for k in ('tFree:  ','tMeso:  ','tOm:    '): i=m.index('  '+k+'{ ja:'); j=m.index('o: { vessel: 0 }',i); m=m[:j]+'o: { vessel: 0.4 }'+m[j+16:]          # 結腸と同じ質感（縁の継ぎ目を出さない）
rep("""  return abs(det) < 1e-12 ? vec3(0.0) : (dFdx(h) * r1 + dFdy(h) * r2) / det; }`;""","""  float k = abs(det) / (length(cross(px, py)) + 1e-20);      // なめらかな法線と実際の面が直角に近い所（薄い膜の側面など）では勾配が発散し、黒い線になっていた
  return k < 0.12 || abs(det) < 1e-12 ? vec3(0.0) : smoothstep(0.12, 0.4, k) * (dFdx(h) * r1 + dFdy(h) * r2) / det; }`;""")
# ---- 虫垂の挙上・結腸ひもの名称 ----
rep("updateGB(dt); updateOmentum(dt); const p2","updateGB(dt); updateAP(dt); updateOmentum(dt); const p2")
rep("GB.dirty = true; updateGB(0);","GB.dirty = true; updateGB(0); AP.a = AP.on ? 1 : 0; AP.dirty = true; updateAP(0);")
rep("GB.stage = 0; GB.a = GB.b = 0; GB.dirty = true; setPort(0, true);","GB.stage = 0; GB.a = GB.b = 0; GB.dirty = true; AP.on = false; AP.prev = null; AP.a = 0; AP.dirty = true; setPort(0, true);")
rep("[GB.stage]}`}<br>挿入","[GB.stage]}${AP.on ? ' · 虫垂間膜の展開' : ''}`}<br>挿入")
rep("function setOmentum(f, quiet) { if (f && GB.stage) setGB(0, true);","function setOmentum(f, quiet) { if (f && GB.stage) setGB(0, true); if (!f && AP.on) { AP.prev = null; setAP(false, true); }")
rep("  if (on && GB.stage) setGB(0, true); SI.retract = on;","  if (on && GB.stage) setGB(0, true); if (!on && AP.on) { AP.prev = null; setAP(false, true); } SI.retract = on;")
rep("  if (e.code === 'KeyP') setGB((GB.stage + 1) % 3);","  if (e.code === 'KeyP') setGB((GB.stage + 1) % 3);\n  if (e.code === 'KeyI') setAP(!AP.on);")
rep("window.__lv = { GB, GBF, setGB,","window.__lv = { GB, GBF, setGB, AP, setAP, applyState,")
rep("IT('把持鉗子', GB.tools.map((t) => t.m), { gb: 1 })","IT('把持鉗子', [...GB.tools.map((t) => t.m), AP.tool.m], { st: { gb: 1 } })")
rep("IT('胆嚢管', [byKey('cysd')], { gb: 2 }), IT('胆嚢動脈', [byKey('cysa')], { gb: 2 }), IT('胆嚢管リンパ節', [byKey('cnode')], { gb: 2 })","IT('胆嚢管', [byKey('cysd')], { st: { gb: 2 } }), IT('胆嚢動脈', [byKey('cysa')], { st: { gb: 2 } }), IT('胆嚢管リンパ節', [byKey('cnode')], { st: { gb: 2 } })")
for k,a,b in (('tFree',"ja: '自由ひも（結腸ひも）', en: 'Free taenia'","ja: '間膜ひも（結腸ひも）', en: 'Mesocolic taenia'"),('tMeso',"ja: '間膜ひも（結腸ひも）', en: 'Mesocolic taenia'","ja: '大網ひも（結腸ひも）', en: 'Omental taenia'"),('tOm',"ja: '大網ひも（結腸ひも）', en: 'Omental taenia'","ja: '自由ひも（結腸ひも）', en: 'Free taenia'")):
    pre={'tFree':'  tFree:  { ','tMeso':'  tMeso:  { ','tOm':'  tOm:    { '}[k]; rep(pre+a,pre+b)
# ---- 腹腔アトラス ----
rep("""      AB('a_hd', '肝十二指腸間膜（小網）', 'Hepatoduodenal ligament', [LOMEN.hd], '小網の右の自由縁。総胆管（右前）・固有肝動脈（左前）・門脈（後）を包み、網嚢孔の前縁になる。【作図】門脈三つ組の位置から作った。', { kind: 'drawn' }),""",
"""      AB('a_hd', '肝十二指腸間膜（小網）', 'Hepatoduodenal ligament', [LOMEN.hdl], '小網の右の自由縁。胆管（右前）・固有肝動脈（左前）・門脈（後）を包み、網嚢孔の前縁になる。【作図】門脈・胆管・動脈の位置から作った。', { kind: 'drawn' }),
      AB('a_calot', 'Calot三角の脂肪と腹膜', 'Fat of the hepatocystic triangle', [LOMEN.hd], '胆嚢管・総肝管・肝下面に囲まれた三角（原著では上縁が胆嚢動脈）を埋める脂肪と腹膜。胆嚢摘出術では、この脂肪を除いて胆嚢管と胆嚢動脈を確認する。【作図】', { kind: 'drawn', on: false }),""")
rep("""      AB('a_celiac', '腹腔動脈の枝', 'Branches of the celiac trunk', K('spa', 'lga', 'pha'), '脾動脈（膵の上縁を蛇行して脾門へ）、左胃動脈（小彎へ）、固有肝動脈（肝十二指腸間膜の中を肝門へ）。腹腔動脈そのものはデータにない。'),""",
"""      AB('a_celi', '腹腔動脈・総肝動脈', 'Celiac trunk / common hepatic artery', K('celi', 'cha'), '腹腔動脈は大動脈裂孔のすぐ下で大動脈の前面から出て、左胃動脈・脾動脈・総肝動脈に分かれる。総肝動脈は膵の上縁を右へ走り、固有肝動脈と胃十二指腸動脈に分かれる。【作図】データにある脾動脈・左胃動脈の起始と大動脈をつないだ。', { kind: 'drawn' }),
      AB('a_pha', '固有肝動脈（左右の肝動脈）', 'Proper hepatic artery', K('pha'), '肝十二指腸間膜の左前を肝門へ上がり、左右の肝動脈に分かれる。右肝動脈は多くの場合、総肝管の後ろを通って Calot 三角に入る。【作図】', { kind: 'drawn' }),
      AB('a_cysa', '胆嚢動脈', 'Cystic artery', K('cysa'), '多くは右肝動脈から出て Calot 三角を通り、胆嚢頸部で浅枝（腹膜側）と深枝（肝床側）に分かれる。起始と本数には変異が多い。【作図】', { kind: 'drawn' }),
      AB('a_gda', '胃十二指腸動脈', 'Gastroduodenal artery', K('gda'), '総肝動脈から分かれ、十二指腸球部の後ろを下り、右胃大網動脈と前上膵十二指腸動脈になる。球部後壁の潰瘍で出血の原因になる。【作図】', { kind: 'drawn' }),
      AB('a_spa', '脾動脈・左胃動脈', 'Splenic / left gastric arteries', K('spa', 'lga'), '脾動脈は膵の上縁を蛇行して脾門へ、左胃動脈は噴門の近くから小彎に沿って下る。'),""")
rep("""      AB('a_pv', '門脈', 'Portal vein', K('pv'), '膵頸部の後ろで上腸間膜静脈と脾静脈が合流してでき、肝十二指腸間膜の後部を肝門へ上がる。'),""",
"""      AB('a_pv', '門脈', 'Portal vein', K('pv'), '膵頸部の後ろで上腸間膜静脈と脾静脈が合流してでき、肝十二指腸間膜の後部を肝門へ上がり、右枝と左枝に分かれる。【作図】データの走行に沿って、実際の太さ（径 約1.1cm）で作り直した。', { kind: 'drawn' }),""")
rep("""      AB('a_bd', '総胆管', 'Bile duct', K('bd'), '肝十二指腸間膜の右前を下り、十二指腸上部と膵頭の後ろを通って、下行部の大十二指腸乳頭に開く。'),""",
"""      AB('a_chd', '総肝管（左右の肝管）', 'Common hepatic duct', K('chd'), '左右の肝管が肝門で合わさってでき、胆嚢管と合流して総胆管になる。Calot 三角の内側の辺。【作図】', { kind: 'drawn' }),
      AB('a_cysd', '胆嚢管', 'Cystic duct', K('cysd'), '胆嚢頸部から出て総肝管に合流する、長さ2〜4cmの管。内腔にらせんひだがある。Calot 三角の下の辺。【作図】', { kind: 'drawn' }),
      AB('a_bd', '総胆管', 'Common bile duct', K('bd'), '肝十二指腸間膜の右前を下り、十二指腸球部と膵頭の後ろを通って、下行部の大十二指腸乳頭に開く。【作図】データの管は径約2mmで膵頭の前を通っていたため、標準的な走行と太さ（径 約6mm）で作り直した。', { kind: 'drawn' }),
      AB('a_cnode', '胆嚢管リンパ節', 'Cystic lymph node', K('cnode'), '胆嚢動脈の近くにあるリンパ節で、胆嚢動脈を探す目印になる。【作図】', { kind: 'drawn' }),""")
rep("""AB('a_gb', '胆嚢', 'Gallbladder', K('gb'), '肝の下面の胆嚢窩にある。胆嚢管が総肝管と合わさって総胆管になる。'),""","""AB('a_gb', '胆嚢', 'Gallbladder', K('gb'), '肝の下面の胆嚢窩にある。底部・体部・頸部に分かれ、頸部の手前のふくらみを漏斗部（Hartmann 嚢）とよぶ。胆嚢管が総肝管と合わさって総胆管になる。'),""")
rep("下面の肝門に門脈・固有肝動脈・総胆管が出入りする。","下面の肝門に門脈・固有肝動脈・肝管が出入りする。肝門の右には Rouvière 溝（右葉後区域の脈管が入る裂け目、【作図】）があり、胆嚢摘出術で剥離の高さの目印になる。")
rep("  at.all = at.items.flatMap((it) => it.meshes); at.built = true;","  { const b = at.byId.a_calot; b.base = b.base.map(() => ({ op: 1, tr: false, dw: true })); at.byId.a_hd.base = at.byId.a_hd.base.map(() => ({ op: 1, tr: false, dw: true })); }   // 剥離の途中や「中を透かす」の透明度を、元の値として覚えない\n  at.all = [...at.items.flatMap((it) => it.meshes), ...[...GB.tools, AP.tool].map((t) => t.m)]; at.built = true;")
rep("    if (kind === 'abd') { snapAbd(); saveAbd();","    if (kind === 'abd') { snapAbd(); saveAbd(); for (const t of [...GB.tools, AP.tool]) t.m.visible = false;\n      for (const it of at.items) { const bx = new THREE.Box3(); for (const x of it.meshes) { x.geometry.computeBoundingBox(); bx.union(x.geometry.boundingBox.clone().applyMatrix4(x.matrixWorld)); } if (!bx.isEmpty()) bx.getCenter(it.anchor); }   // 胆嚢の挙上などで動いた形にあわせる\n")
rep("""AB('a_app', '虫垂', 'Vermiform appendix', K('app'), '盲腸の後内側、3本の結腸ひもが集まる所から出る。向きは個人差が大きく、盲腸の後ろにあることが多い。'),""",
"""AB('a_app', '虫垂', 'Vermiform appendix', K('app'), '盲腸の下内側、3本の結腸ひもが集まる所から出る。向きは個人差が大きく、盲腸の後ろ（盲腸後位）や骨盤の方（骨盤位）が多い。【作図】データの虫垂は後腹膜に埋まっていたため、骨盤位・長さ約7cmで作り直した。', { kind: 'drawn' }),""")
rep("'結腸の縦走筋が集まった3本の帯（自由ひも・間膜ひも・大網ひも）。虫垂の根部で合流するので、手術で虫垂を探す目印になる。'","'結腸の縦走筋が集まった3本の帯。自由ひもは腹側、間膜ひもは結腸間膜がつく側、大網ひもは大網がつく側にある。虫垂の根部で合流するので、手術で虫垂を探す目印になる。'")
rep("AB('a_mapp', '虫垂間膜', 'Meso-appendix', K('mapp'), '虫垂を吊る小さな間膜。虫垂動脈が通る。'),","AB('a_mapp', '虫垂間膜', 'Meso-appendix', K('mapp'), '虫垂を吊る小さな間膜。回腸末端の腸間膜の後ろから続き、自由縁の近くを虫垂動脈が通る。【作図】', { kind: 'drawn' }),")
rep("AB('a_appA', '虫垂動脈', 'Appendicular artery', K('appA'), '回結腸動脈の枝で、虫垂間膜の中を通る。虫垂切除で結紮する血管。'),","AB('a_appA', '虫垂動脈', 'Appendicular artery', K('appA'), '回結腸動脈の枝で、回腸末端の後ろを通って虫垂間膜に入り、自由縁の近くを先端へ走る。虫垂切除で処理する血管。【作図】', { kind: 'drawn' }),")
rep("if (GB.stage) GBF.si(p, SI.tgt[k]); });","if (GB.stage) GBF.si(p, SI.tgt[k]);\n    const w = sm(0, 14, k) * sm(0, 14, SI.n - 1 - k); if (w < 1) SI.tgt[k].multiplyScalar(w); });      // 両端（回盲弁・十二指腸空腸曲）は後腹膜に固定されていて動かない。以前は回腸末端が盲腸から離れて後腹膜にもぐっていた")
rep("p.y += Math.sin(Math.PI * t) * 0.8; mp.push(p.x, p.y, p.z);","const ea = sm(4, 34, i) * sm(4, 34, n - 1 - i); p.y += Math.sin(Math.PI * t) * (1.3 * ea - 0.5); if (ea < 1) p.y = Math.max(p.y, Math.min(b.y, RET.y(p.x, p.z) + 0.12)); mp.push(p.x, p.y, p.z);")          # 両端の近くの腸間膜は、腸の手前へふくらませず後ろに敷く
rep("{ k: 'si', ja: '小腸', p: SI.base[Math.floor(SI.n / 2)].clone().add(V3(0, SI.r, 0)), m: SI.mesh }","{ k: 'si', ja: '小腸', p: SI.fc[SI.fc.length >> 1].clone().add(V3(0, SI.r, 0)), m: SI.mesh }, { k: 'siT', ja: '回腸末端', p: SI.fc[14].clone().add(V3(0, SI.r, 0)), m: SI.mesh }")
rep("const solids = [...pickables];","""// 場所によって名前を出し分ける：小腸の両端、盲腸と上行結腸（回盲弁の高さで分ける）
SI.mesh.userData.under = (h) => { const q = Math.floor(h.face.a / 22), n = SI.fc.length; return q < 30 ? { ja: '回腸末端', en: 'Terminal ileum' } : q > n - 26 ? { ja: '空腸の始まり（十二指腸空腸曲）', en: 'Duodenojejunal flexure' } : null; };
ORG.colA.mesh.userData.under = (h) => (h.point.z > 7.8 ? { ja: '盲腸', en: 'Cecum' } : { ja: '上行結腸', en: 'Ascending colon' });
const solids = [...pickables];""")
i=m.index("function drawDirs() {"); j=m.index("const _c = new THREE.Vector2(0, 0);",i); m=m[:i]+open(W+'dirs.js',encoding='utf-8').read()+m[j:]
rep("""          float arc = smoothstep(0.42, 0.12, abs(d - 1.3 - wob));""","""          // 動脈と伴走静脈の2本。脂肪に埋まっているので縁はぼやける
          float da = d - 1.2 - wob, aA = smoothstep(0.15, 0.04, abs(da)), aV = smoothstep(0.2, 0.05, abs(da - 0.36)), arc = max(max(aA, aV), 0.3 * smoothstep(0.55, 0.1, abs(da - 0.18)));""")
rep("""step(0.5, fract(cl * 0.37 + 0.2)));   // 動脈と伴走静脈""","""step(0.5, fract(cl * 0.37 + 0.2)));   // 動脈と伴走静脈
          vc = mix(vc, mix(vec3(0.7, 0.12, 0.1), vec3(0.44, 0.2, 0.32), smoothstep(-0.15, 0.15, aV - aA)), smoothstep(2.2, 1.9, d));   // アーケードの色は区画ごとに変えない（四角い色の切れ目が見えた）""")
rep("vis = !h || h.distance > dist - 1.2 || (L.m && h.object === L.m); }","vis = !h || (L.m && h.object === L.m) || h.distance > dist - (L.m && !W.labels ? 0.15 : 1.2); }   // 腹腔では、大網のすぐ裏に隠れた構造の名前は出さない（胸腔鏡では胸膜越しに見える構造にも名前を出す）")
rep("if (vis) { e.style.left = s.x + 'px'; e.style.top = s.y - 6 + 'px'; }","if (vis) { const w = 12.5 * L.ja.length + 16, y0 = s.y - 6; s.x = clamp(s.x, w / 2 + 4, innerWidth - w / 2 - 4); const hit = (o) => put.some((q) => Math.abs(q.x - s.x) < (q.w + w) / 2 && Math.abs(q.y - y0 - o) < 20); e._o = [0, e._o || 0, 21, -21, 42, -42, 63].find((o) => !hit(o)) ?? 0; const y = y0 + e._o; put.push({ x: s.x, y, w }); e.style.left = s.x + 'px'; e.style.top = y + 'px'; }")
rep("  for (const L of list) {\n    let e = labelEls[L.k];","  const cy = innerHeight / 2 + 66, put = centerObj ? [{ x: innerWidth / 2, y: cy, w: 130 }, { x: innerWidth / 2, y: cy + 20, w: 150 }] : [];   // 重なる名前は上か下へずらす。中央の構造名も避ける\n  for (const L of list) {\n    let e = labelEls[L.k];")
rep("p: RINGS[1], m: null }, ...GB.labels());","p: RINGS[1], m: null }), list.unshift(...GB.labels());")
rep("'結腸の縦走筋が集まった3本の帯。自由ひもは腹側、間膜ひもは結腸間膜がつく側、大網ひもは大網がつく側にある。虫垂の根部で合流するので、手術で虫垂を探す目印になる。'","'結腸の縦走筋が集まった3本の帯。自由ひもは腹側、間膜ひもは結腸間膜がつく側、大網ひもは大網がつく側にある。虫垂の根部で合流するので、手術で虫垂を探す目印になる。データの走行に沿って、結腸の表面に密着する帯として作り直した。', { kind: 'derived' }")
rep("  OM.za = (x) => { const b0","  { const ks = Object.keys(bins).map(Number).sort((a, b) => a - b); for (let it = 0; it < 6; it++) { const v = ks.map((k) => bins[k]); ks.forEach((k, j) => { bins[k] = (v[Math.max(0, j - 1)] + 2 * v[j] + v[Math.min(ks.length - 1, j + 1)]) / 4; }); } }   // 1cm 刻みの凹凸をならす（変位が横方向に細かく波打ち、三角形が裏返って黒い裂け目に見えた）\n  OM.za = (x) => { const b0")
# ---- 裏返った三角形（黒い欠け・裂け目）の対策 ----
rep("  const FT = FC.map((_, i) => V3().subVectors(FC[Math.min(seg, i + 1)]","""  { // 折り返しの頂点が1〜2輪に集まると、外側が平らな面や尖りに見えた。曲がりが急な所（曲率×半径 > SI.km）だけ、まわりの輪へ曲がりを分ける
    const n = seg + 1, X = new Float64Array(3 * n), D = new Float64Array(3 * n), m = SI.km / SI.r; FC.forEach((p, i) => p.toArray(X, 3 * i));
    for (let it = 0; it < SI.kn; it++) { let bad = 0;
      for (let i = 1; i < seg; i++) { const k = 3 * i, ax = X[k] - X[k - 3], ay = X[k + 1] - X[k - 2], az = X[k + 2] - X[k - 1], bx = X[k + 3] - X[k], by = X[k + 4] - X[k + 1], bz = X[k + 5] - X[k + 2], A = Math.hypot(ax, ay, az) + 1e-9, B = Math.hypot(bx, by, bz) + 1e-9, t = m * 0.5 * (A + B), c = (ax * bx + ay * by + az * bz) / (A * B);
        if (c >= 1 - 0.5 * t * t) { D[k] = D[k + 1] = D[k + 2] = 0; continue; } bad++; D[k] = (bx - ax) * 0.25; D[k + 1] = (by - ay) * 0.25; D[k + 2] = (bz - az) * 0.25; }
      if (!bad) break; for (let i = 3; i < 3 * seg; i++) X[i] += D[i]; }
    for (let i = 1; i < seg; i++) FC[i].fromArray(X, 3 * i); }
  const FT = FC.map((_, i) => V3().subVectors(FC[Math.min(seg, i + 1)]""")
rep("function updGeo(mesh, pos, col, idx) {","""// 小腸の曲がりの内側で裏返った三角形は、頂点の並びを入れ替えて外向きにそろえる（そのままだと黒い欠けに見える）。並びのバッファも3つを順に使う
function windSI(g) {
  const u = g.userData, RS = 22, F = SI.fc, C = new Float32Array(F.length * 3); F.forEach((p, i) => p.toArray(C, 3 * i));
  if (g.boundsTree) { if (!u.ix) { u.ix = [g.index, g.index.clone(), g.index.clone()]; u.ii = 0; u.ix.forEach((q) => q.setUsage(THREE.DynamicDrawUsage)); } u.ii = (u.ii + 1) % 3; const q = u.ix[u.ii]; q.array.set(g.index.array); q.needsUpdate = true; g.setIndex(q); }
  const I = g.index.array, P = g.attributes.position.array;
  for (let t = 0; t < I.length; t += 3) {
    const a = 3 * I[t], b = 3 * I[t + 1], c = 3 * I[t + 2], A = 3 * Math.floor(I[t] / RS), B = 3 * Math.floor(I[t + 1] / RS), E = 3 * Math.floor(I[t + 2] / RS);
    const x = P[a], y = P[a + 1], z = P[a + 2], ux = P[b] - x, uy = P[b + 1] - y, uz = P[b + 2] - z, vx = P[c] - x, vy = P[c + 1] - y, vz = P[c + 2] - z;
    const ox = x + P[b] + P[c] - C[A] - C[B] - C[E], oy = y + P[b + 1] + P[c + 1] - C[A + 1] - C[B + 1] - C[E + 1], oz = z + P[b + 2] + P[c + 2] - C[A + 2] - C[B + 2] - C[E + 2];
    if ((uy * vz - uz * vy) * ox + (uz * vx - ux * vz) * oy + (ux * vy - uy * vx) * oz < 0) { const q = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = q; }
  }
}
function updGeo(mesh, pos, col, idx, fix) {""")
rep("g.setIndex(idx); g.computeVertexNormals(); g.attributes.normal.setUsage","g.setIndex(idx); if (fix) fix(g); g.computeVertexNormals(); g.attributes.normal.setUsage")
rep("g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;\n  g.computeVertexNormals(); g.computeBoundingSphere(); g.boundsTree.refit();","g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;\n  if (fix) fix(g); g.computeVertexNormals(); g.computeBoundingSphere(); g.boundsTree.refit();")
rep("updGeo(SI.mesh, pos, col, idx);","updGeo(SI.mesh, pos, col, idx, windSI);")
rep("      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n        { float sq","""      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
        #ifdef DOUBLE_SIDED                                                          // 膜（大網・間膜など）の三角形が裏返っていても、なめらかな法線を見ている側へ向ける
        if (dot(normal, normalize(vViewPosition)) < -0.2) { normal = -normal; nonPerturbedNormal = normal; }
        #endif`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n        { float sq""")
open(S+'main.js','w',encoding='utf-8').write(m)
def reph(a,b,n=1):
    global h; assert h.count(a)==n,(h.count(a),a[:90]); h=h.replace(a,b)
if '.plvw' not in h:
    reph(".pln{cursor:pointer;color:#e6e8f2}",".plv{margin-left:auto;font:inherit;font-size:11px;font-weight:700;color:#fff;background:var(--card2);border:1px solid var(--line);border-radius:7px;padding:2px 9px;cursor:pointer}.plv:hover,.plvw button:hover{border-color:var(--accent-2)}\n.plvw{display:flex;flex-wrap:wrap;gap:6px}.plvw button{font:inherit;font-size:12px;font-weight:700;color:#fff;background:var(--card2);border:1px solid var(--line);border-radius:9px;padding:6px 10px;cursor:pointer}\nbody.touch .plv{padding:6px 12px;font-size:12px}body.touch .plvw button{padding:9px 12px}\n.pln{cursor:pointer;color:#e6e8f2;flex:1;min-width:0}")
    reph(".plx{margin-left:22px;",".plx{margin-left:22px;flex-basis:100%;")
    open(S+'head.html','w',encoding='utf-8').write(h)
if '虫垂間膜をつまんで' not in h:
    reph("<kbd>P</kbd> 胆嚢の挙上→剥離　<kbd>V</kbd> 構造の一覧　","<kbd>P</kbd> 胆嚢の挙上→剥離　<kbd>I</kbd> 虫垂間膜の展開　<kbd>V</kbd> 構造の一覧・代表的な視野　")
    reph('<button id="btnList">≡ 構造の一覧 <kbd>V</kbd></button>','<button id="btnList">≡ 構造の一覧・視野 <kbd>V</kbd></button>')
    reph('<button id="tbList">一覧<small>構造</small></button>','<button id="tbList">一覧<small>構造・視野</small></button>')
    reph('      <div class="key"><kbd>V</kbd> 構造の一覧（分類ごとに表示・非表示、名前を押すと光る、肝十二指腸間膜を透かす）　','      <div class="key"><kbd>I</kbd> 虫垂間膜をつまんで広げる／戻す（虫垂切除術の視野。虫垂根部・虫垂動脈）</div>\n      <div class="key"><kbd>V</kbd> 構造の一覧と代表的な視野（<b>「見る」を押すと、その構造が見える位置へスコープが動く</b>。表示・非表示、名前を押すと光る）　')
    reph('大網をめくる、名前、画面だけ表示。横向きがおすすめです。</div>','大網をめくる、小腸をよける、胆嚢の挙上、名前、画面だけ表示。<b>「一覧」から、代表的な視野や見たい構造へスコープを動かせます。</b>横向きがおすすめです。</div>')
    reph('下腹壁動静脈や精管まで入っています。','下腹壁動静脈や精管まで入っています。<b>胆嚢を挙上してCalot三角を剥離した視野</b>や、<b>虫垂間膜を広げた視野</b>も見られます。')
    reph('小腸間膜、肝円索・肝鎌状間膜、臍ひだ・内鼠径輪、胸腔鏡の壁側胸膜・縦隔胸膜越しの色・虚脱した肺の形は作図です。','小腸間膜、肝円索・肝鎌状間膜、臍ひだ・内鼠径輪、肝十二指腸間膜とその中の門脈・胆管・肝動脈、胆嚢管・胆嚢動脈・Calot三角の脂肪、Rouvière溝、虫垂・虫垂間膜・虫垂動脈、胆嚢や虫垂を挙上したときの臓器の動き、把持鉗子、胸腔鏡の壁側胸膜・縦隔胸膜越しの色・虚脱した肺の形は作図です。')
    open(S+'head.html','w',encoding='utf-8').write(h)
if '/* v15 */' not in h:
    reph("body.clean #tbar{opacity:.35}","""body.clean #tbar{opacity:.35}
/* v15 */
body:not(.touch) #hudBL{max-width:calc(100vw - 350px)}@media (max-width:1040px){body:not(.touch) #hudBL div+div{display:none}}
@media (orientation:portrait){#tbar{flex-wrap:wrap}#tbar button{flex:1 0 14.5%}body.vats #tbar button{flex-basis:22%}body.touch #inset{bottom:calc(122px + env(safe-area-inset-bottom))}#qopts{bottom:calc(122px + env(safe-area-inset-bottom))}body.touch.running #plist.on{max-height:calc(100vh - 176px)}}""")
    open(S+'head.html','w',encoding='utf-8').write(h)
if '結腸ひも（走行は' not in h:
    reph('小腸間膜、肝円索・肝鎌状間膜、臍ひだ・内鼠径輪、肝十二指腸間膜','結腸ひも（走行は Z-Anatomy、帯の形は作り直し）、小腸間膜、肝円索・肝鎌状間膜、臍ひだ・内鼠径輪、肝十二指腸間膜')
    open(S+'head.html','w',encoding='utf-8').write(h)
print('p2 ok',len(m))
