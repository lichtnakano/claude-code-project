import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
S=ROOT+'src/'; W=ROOT; m=open(S+'main.js',encoding='utf-8').read()
def rep(a,b,n=1):
    global m; assert m.count(a)==n,(m.count(a),a[:90]); m=m.replace(a,b)
rep("/* ================= UI ================= */\n",open(W+'pelui.js',encoding='utf-8').read()+"\n/* ================= UI ================= */\n")
# ---- 骨盤の名前 ----
rep("list.unshift(...GB.labels());","list.unshift(...PEL.labels(), ...GB.labels());")
rep("h.distance > dist - (L.m && !W.labels ? 0.15 : 1.2);","h.distance > dist - (L.t ?? (L.m && !W.labels ? 0.15 : 1.2));")
rep(", { k: 'ringR', ja: '右内鼠径輪', p: RINGS[-1], m: null }, { k: 'ringL', ja: '左内鼠径輪', p: RINGS[1], m: null })",")")
# ---- 前の版の臍ひだ・内鼠径輪の当たり判定は外し、骨盤の面の標識に任せる ----
rep("  RINGS[s] = ring;\n}\n","  RINGS[s] = V3(5.75 * s, 4.9, 14.35);\n}\nfor (const m of [...marks.children]) if (/^(median|medial-?1|ring-?1)$/.test(m.userData.key || '')) { marks.remove(m); const i = pickables.indexOf(m); if (i >= 0) pickables.splice(i, 1); }   // 名前は骨盤の面の標識から出す（src/pel.js）\n")
# ---- 体の外から見た小窓：女性では精管・精巣動静脈を出さない ----
rep("for (const m of deepMeshes) m.visible = !m.userData.off; RET.mesh.visible = PEL.grp.visible = false;","for (const m of deepMeshes) m.visible = !m.userData.off && !(PEL.sex === 'f' && /^(dd|tes)/.test(m.userData.key)); RET.mesh.visible = PEL.grp.visible = false;")
# ---- 状態の切り替え ----
rep("function applyState(q) { setPelvis(q.sex ?? PEL.sex, q.win ?? '', q.ut ?? 0, true);","function applyState(q) { setPelvis(q.sex ?? PEL.sex, q.win ?? '', q.ut ?? 0, true); if (PEL.tri !== !!q.tri) setTri(!!q.tri, true);")
rep("const stName = (q) => (q.gb ?","const stName = (q) => [q.sex ? (q.sex === 'f' ? '女性' : '男性') + 'の骨盤' : '', q.win ? PWIN[q.win][0] : '', ['', '子宮を挙上', '子宮を後方へ'][q.ut || 0], stName0(q)].filter(Boolean).join('・');\nconst stName0 = (q) => (q.gb ?")
rep("SI.retract = false; GB.stage = 0; GB.a = GB.b = 0; GB.dirty = true;","setPelvis(PEL.sex, '', 0, true); PEL.tri = false; PEL.triShow(); LAUTO = false; SI.retract = false; GB.stage = 0; GB.a = GB.b = 0; GB.dirty = true;")
rep("let toastT = 0, state = 'menu', hudOff = false;","let toastT = 0, state = 'menu', hudOff = false, LAUTO = false;")
rep("  if (e.code === 'KeyL') { showLabels = !showLabels; syncBar(); }","  if (e.code === 'KeyL') { showLabels = !showLabels; LAUTO = false; syncBar(); }")
rep("$('tbLab').onclick = () => { showLabels = !showLabels; syncBar(); };","$('tbLab').onclick = () => { showLabels = !showLabels; LAUTO = false; syncBar(); };\n$('tbSex').onclick = () => setPelvis(PEL.sex === 'm' ? 'f' : 'm', PEL.win); $('tbExp').onclick = () => nextExpo(1);")
rep("  if (e.code === 'KeyI') setAP(!AP.on);","""  if (e.code === 'KeyI') setAP(!AP.on);
  if (e.code === 'KeyX') setPelvis(PEL.sex === 'm' ? 'f' : 'm', PEL.win);
  if (e.code === 'KeyU') { if (PEL.sex === 'f') setPelvis('f', '', (PEL.ut + 1) % 3); else toast('子宮の位置は、女性の骨盤（X）で変えられます', 'warn'); }
  if (e.code === 'KeyN') nextExpo(e.shiftKey ? -1 : 1);""")
rep("  $('tbLab').style.background = showLabels ? 'var(--accent)' : '';","""  $('tbSex').firstChild.textContent = PEL.sex === 'f' ? '女性' : '男性';
  { const on = (id, v) => { const e = $(id); if (e) e.querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.v === v)); }; on('plSex', PEL.sex); on('segSex', PEL.sex); on('plUt', PEL.sex === 'f' ? String(PEL.ut) : ''); if ($('plUt')) $('plUt').classList.toggle('dis', PEL.sex !== 'f'); if ($('plTri')) $('plTri').checked = PEL.tri; if ($('plLab')) $('plLab').checked = showLabels; }
  $('tbLab').style.background = showLabels ? 'var(--accent)' : '';""")
rep("${AP.on ? ' · 虫垂間膜の展開' : ''}`}","${AP.on ? ' · 虫垂間膜の展開' : ''}${PEL.sex === 'f' ? ' · 女性' : ''}${PWIN[PEL.win] ? ' · ' + PWIN[PEL.win][0] : ['', ' · 子宮を挙上', ' · 子宮を後方へ'][PEL.ut]}`}")
# ---- 色収差：画面の縁で赤と青が 12 画素ほどずれ、細い血管が虹色の縞に見えていた ----
rep("float ca = 0.0028 * smoothstep(0.15, 0.75, r);","float ca = 0.0008 * smoothstep(0.15, 0.75, r);")
# レンズのゆがみ：画面の外を参照して端が縦横に引き伸ばされていたので、隅がちょうど像の隅に来る倍率 uM で割り、その分だけ画角を広げる（中央の見え方は変えない）。名前の位置も同じ式で合わせる
rep("float r2 = dot(c, c); c *= 1.0 + k * r2; c.x /= uAspect;","float r2 = dot(c, c); c *= (1.0 + k * r2) / uM; c.x /= uAspect;")
rep("uniform float uTime, uSmear, uAspect, uCut; varying vec2 vUv;\n    float hash","uniform float uTime, uSmear, uAspect, uCut, uM; varying vec2 vUv;\n    float hash")
rep("uCut: { value: 0 }, uAspect: { value: 1 } },","uCut: { value: 0 }, uAspect: { value: 1 }, uM: { value: 1 } },")
rep("  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();\n","  camera.aspect = innerWidth / innerHeight; LENS.a = camera.aspect; LENS.m = 1 + (LENS.k + 0.005) * 0.25 * (1 + LENS.a * LENS.a); LapCam.uniforms.uM.value = LENS.m;\n  camera.fov = Math.atan(Math.tan(35 * Math.PI / 180) * LENS.m) * 360 / Math.PI; camera.updateProjectionMatrix();\n")
rep("composer.addPass(new OutputPass());\ncomposer.addPass(LapCam);","const LENS = { k: 0.045, a: 1, m: 1 };\ncomposer.addPass(new OutputPass());\ncomposer.addPass(LapCam);")
rep("function toScreen(p) { const v = p.clone().project(camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z }; }",
"""function toScreen(p) {                                  // 画面上の位置（レンズのゆがみを含む）：r + k r^3 = R を解く
  const v = p.clone().project(camera), R = Math.hypot(v.x * LENS.a, v.y) / 2 * LENS.m; let r = R; for (let i = 0; i < 4; i++) r -= (r + LENS.k * r * r * r - R) / (1 + 3 * LENS.k * r * r);
  const g = R > 1e-6 ? r / R * LENS.m : LENS.m; return { x: (v.x * g + 1) / 2 * innerWidth, y: (1 - v.y * g) / 2 * innerHeight, z: v.z };
}""")
# ---- 名前の表示：引出線をつけ、指す点を見えている所へ移す（lab.js） ----
i=m.index("function drawLabels() {\n"); j=m.index("\n}\n",i)+3; m=m[:i]+open(W+'lab.js',encoding='utf-8').read()+m[j:]
rep("if (labT <= 0) { labT = 0.2; drawLabels(); }","if (labT <= 0) { labT = 0.2; drawLabels(); } else if (showLabels) labMove();")
# ---- 構造の一覧：骨盤 ----
rep("IT('後腹膜（壁側腹膜）', [RET.mesh], { st: { pose: 1, om: 1, si: 1 } })]],\n];","""IT('後腹膜（壁側腹膜）', [RET.mesh], { st: { pose: 1, om: 1, si: 1 } })]],
  ['骨盤（男女共通）', [PI('膀胱', ['blad']), PI('直腸', ['rect']), PI('岬角', ['prom'], { sex: '' }), PI('尿管（腹膜越し）', ['ureL', 'ureR'], { tb: ['ure'] }), PI('正中臍ひだ（尿膜管索）', ['median']), PI('内側臍ひだ（臍動脈索）', ['medialL', 'medialR']), PI('外側臍ひだ（下腹壁動静脈）', ['latL', 'latR']), PI('内鼠径輪', ['ringL', 'ringR']), PI('外腸骨動静脈（腹膜越し）', ['eiaL', 'eiaR', 'eivL', 'eivR'])]],
  ['男性の骨盤（X で切替）', [PI('直腸膀胱窩', ['rvp'], { sex: 'm', vw: '直腸膀胱窩' }), PI('精管（腹膜越し）', ['vasL', 'vasR'], { sex: 'm', tb: ['vas'] }), PI('精巣動静脈（腹膜越し）', ['gonL', 'gonR'], { sex: 'm', tb: ['tesA', 'tesV'] })]],
  ['女性の骨盤（X で切替）', [PI('子宮', ['uter', 'fund'], { sex: 'f' }), PI('卵管', ['tubeL', 'tubeR', 'ampuL', 'ampuR'], { sex: 'f' }), PI('卵巣', ['ovL', 'ovR'], { sex: 'f', ut: 1 }), PI('子宮円索（円靱帯）', ['rlL', 'rlR'], { sex: 'f' }), PI('卵巣提索（骨盤漏斗靱帯）', ['ipL', 'ipR'], { sex: 'f' }), PI('仙骨子宮靱帯', ['uslL', 'uslR'], { sex: 'f', ut: 1, vw: 'ダグラス窩と仙骨子宮靱帯' }), PI('ダグラス窩', ['pod'], { sex: 'f', ut: 1, vw: 'ダグラス窩と仙骨子宮靱帯' }), PI('膀胱子宮窩', ['vup'], { sex: 'f', ut: 2, vw: '膀胱子宮窩' })]],
  ['腹膜を開くと見える構造', [PI('Cooper靱帯', ['coop'], { win: 't' }), PI('腸恥靱帯', ['iptr'], { win: 't' }), PI('下腹壁動静脈', [], { win: 't', tb: ['xea', 'xev'] }), PI('corona mortis（死冠）', [], { win: 't', tb: ['xcm'] }), PI('陰部大腿神経・外側大腿皮神経', [], { win: 't', tb: ['xgg', 'xgf', 'xln'] }), PI('尿管（骨盤側壁）', [], { win: 's', tb: ['xur'] }), PI('子宮動脈', [], { win: 's', tb: ['xut'] }), PI('内腸骨動脈・臍動脈', [], { win: 's', tb: ['xii', 'xum'] }), PI('外腸骨動静脈', [], { win: 's', tb: ['xia', 'xiv'] }), PI('閉鎖神経', [], { win: 's', tb: ['xob'] }), PI('直腸側腔', ['prsp'], { win: 's' }), PI('膀胱側腔', ['pvsp'], { win: 's' }), PI('左総腸骨静脈', [], { win: 'p', tb: ['xcv'] }), PI('正中仙骨動静脈', [], { win: 'p', tb: ['xms', 'xmv'] }), PI('上下腹神経叢・下腹神経', [], { win: 'p', tb: ['xsh0', 'xsh1', 'xsh2', 'xsh3', 'xhn'] })]],
];""")
rep("const GROUPS = [\n","""/* 骨盤の構造：面の標識（lab）と管（tb）で指定し、見える状態（頭低位・大網めくり・小腸よけ、性別、子宮の位置、展開）をまとめて指定する */
const PI = (ja, lab, o = {}) => IT(ja, [], { lab, tb: o.tb, pel: true, vw: o.vw, min: 0.4, st: { pose: 1, om: 1, si: 1, ...(o.win === 't' ? { sex: 'm', win: 't' } : o.win === 's' ? { sex: 'f', win: 's' } : o.win ? { win: o.win } : o.sex ? { sex: o.sex } : {}), ...(o.ut ? { ut: o.ut } : {}) } });
const meshesOf = (it) => (it.pel ? PEL.tubes(it.tb) : it.meshes);
const GROUPS = [
""")
rep("function selectItem(it) {                                 // 選んだ構造を一瞬光らせて名前を出す\n","function selectItem(it) {                                 // 選んだ構造を一瞬光らせて名前を出す\n  if (it.pel) PEL.hl(it.lab, it.tb);\n")
rep("  const box = new THREE.Box3().setFromPoints(pts.map((p) => p[0])),","  if (o.lab) pts.push(...PEL.sample(o.lab, 90));\n  const box = new THREE.Box3().setFromPoints(pts.map((p) => p[0])),")
rep("const r = findView(it.meshes.filter((m) => !m.userData.off), it);","const r = findOf(it);")
rep("  LK.v = null; const go = () => {","""  if (it.vw) { const V = typeof it.vw === 'string' ? VIEWS.find((v) => v.n === it.vw) : { st: it.st, v: { port: 0, yaw: it.vw[0], pitch: it.vw[1], depth: it.vw[2], phi: it.vw[3] } }; LK.v = null; applyState(V.st); toast(`${it.ja}：見える向きを探しています`); LK.wait = () => { flyTo(V.v); selectItem(it); toast(`${it.ja}（${W.ports[V.v.port].name}のポートから。${stName(V.st)}状態）`); }; return; }      // 決まった視野がある構造は、そこへ向ける
  LK.v = null; const go = () => {""")
rep("const settled = () =>","""const findOf = (it) => {                                  // 左右で対になる骨盤の構造は片側ずつ調べて、よく見える側へ向ける（同じくらいなら右）
  const ms = meshesOf(it).filter((m) => !m.userData.off), pr = it.pel && [...it.lab, ...ms.map((m) => m.userData.id)].filter((k) => /[LR]$/.test(k)); if (!pr || !pr.some((k) => k.endsWith('L')) || !pr.some((k) => k.endsWith('R'))) return findView(ms, it);
  const [r, l] = ['R', 'L'].map((s) => findView(ms.filter((m) => m.userData.id.endsWith(s)), { ...it, lab: it.lab.filter((k) => k.endsWith(s)) })); return !r.best || (l.best && l.best.sc > 1.25 * r.best.sc) ? (l.best ? l : r) : r; };
const settled = () =>""")
rep("  toast(!it.on ? `${it.ja}（非表示中）`","  if (it.pel && !PEL.tubes(it.tb).length && !it.lab.some((k) => PEL.pts(k).length)) { toast(`${it.ja}：「見る」を押すと、${stName({ ...it.st, pose: 0, om: 0, si: 0 })}で見られます`); return; }\n  toast(!it.on ? `${it.ja}（非表示中）`")
# ---- 代表的な視野 ----
rep("  { n: '骨盤', st: { pose: 1, om: 1, si: 1 },","  { n: '骨盤（男性）', st: { pose: 1, om: 1, si: 1, sex: 'm' },")
rep("  { n: '右の鼠径部', st: { pose: 1, om: 1, si: 1 },","  { n: '右の鼠径部（腹膜越し）', st: { pose: 1, om: 1, si: 1, sex: 'm' },")
rep("how: '斜視を腹側へ向け、前腹壁の裏を見る' },\n];","""how: '斜視を腹側へ向け、前腹壁の裏を見る' },
  { n: '骨盤（女性）', st: { pose: 1, om: 1, si: 1, sex: 'f' }, v: { port: 0, yaw: Math.PI, pitch: 0.475, depth: 9.6 }, how: '前傾した子宮、左右の円靱帯・卵管・卵巣、子宮の手前に膀胱子宮窩' },
  { n: 'ダグラス窩と仙骨子宮靱帯', x: 1, st: { pose: 1, om: 1, si: 1, sex: 'f', ut: 1 }, v: { port: 0, yaw: Math.PI, pitch: 1.04, depth: 10.8, phi: Math.PI }, how: '子宮を腹側・頭側へ挙上し、斜視を腹側へ向けて後面を見上げる。左右の仙骨子宮靱帯の間がダグラス窩' },
  { n: '膀胱子宮窩', x: 1, st: { pose: 1, om: 1, si: 1, sex: 'f', ut: 2 }, v: { port: 0, yaw: Math.PI, pitch: 0.334, depth: 10.5 }, how: '子宮を後方へ倒す。膀胱と子宮の間の腹膜の翻転部（膀胱剥離の開始部）' },
  { n: '骨盤側壁（尿管と子宮動脈）', x: 1, st: { pose: 1, om: 1, si: 1, sex: 'f', win: 's' }, v: { port: 0, yaw: -2.893, pitch: 0.52, depth: 9.6 }, how: '右の広間膜を開いた視野。広間膜の後葉に付く尿管の上を、子宮動脈が越える' },
  { n: '岬角の展開', x: 1, st: { pose: 1, om: 1, si: 1, win: 'p' }, v: { port: 0, yaw: -3.07, pitch: 0.691, depth: 8.5 }, how: '岬角の前の腹膜を開いた視野。右総腸骨動脈と左総腸骨静脈の間に、正中仙骨動静脈と下腹神経' },
  { n: '直腸膀胱窩', x: 1, st: { pose: 1, om: 1, si: 1, sex: 'm' }, v: { port: 0, yaw: Math.PI, pitch: 0.5, depth: 10.6 }, how: '膀胱と直腸の間。左右の直腸膀胱ひだが縁をつくる' },
  { n: '鼠径部の三角（腹膜越し）', x: 1, lab: 1, st: { pose: 1, om: 1, si: 1, sex: 'm', tri: 1 }, v: { port: 0, yaw: -2.795, pitch: 0.835, depth: 7.6, phi: Math.PI }, how: '青 triangle of doom、黄 triangle of pain、緑 Hesselbach三角' },
  { n: '鼠径部の腹膜前腔（TAPP）', x: 1, st: { pose: 1, om: 1, si: 1, sex: 'm', win: 't' }, v: { port: 0, yaw: -2.852, pitch: 0.764, depth: 10, phi: Math.PI }, how: '右の鼠径部の腹膜を切開・剥離した視野。下腹壁動静脈、内鼠径輪、精管、精巣動静脈、Cooper靱帯' },
];
for (const k of [2, 3, 9]) VIEWS[k].x = 1;                                      // x：手術で重要な展開
const EXPO = [2, 3, 9, ...VIEWS.map((v, i) => (i > 9 && v.x ? i : -1)).filter((i) => i >= 0)]; let expo = -1;
function nextExpo(d) { expo = (expo + d + EXPO.length + (expo < 0 && d < 0 ? 1 : 0)) % EXPO.length; goView(EXPO[expo], `（${expo + 1}/${EXPO.length}）`); }""")
rep("function goView(i) {\n  const V = VIEWS[i], q = V.st || {}; lookCancel(); if (TOUCH || innerWidth < 900) togglePanel(false);\n  applyState(q);","function goView(i, no = '') {\n  const V = VIEWS[i], q = V.st || {}; lookCancel(); if (TOUCH || innerWidth < 900) togglePanel(false); { const e = EXPO.indexOf(i); if (e >= 0) expo = e; }\n  applyState(q); if (V.lab) { if (!showLabels) LAUTO = true; showLabels = true; } else if (LAUTO) { showLabels = false; LAUTO = false; }")
rep("toast(`${V.n}：${V.how}`); syncBar();","toast(`${V.n}${no}：${V.how}`); syncBar();")
rep("""<div class="plg">代表的な視野</div><div class="plvw">' + VIEWS.map((v, i) => `<button data-v="${i}">${v.n}</button>`).join('') + '</div>' + GROUPS.map(""","""<div class="plg">手術で重要な展開（N で順に）</div><div class="plvw">' + EXPO.map((i) => `<button data-v="${i}">${VIEWS[i].n}</button>`).join('') + '</div><div class="plg">臓器の視野</div><div class="plvw">' + VIEWS.map((v, i) => (v.x ? '' : `<button data-v="${i}">${v.n}</button>`)).join('') + '</div><div class="plg">骨盤の表示</div><div class="plpv"><span class="plsg" id="plSex"><button data-v="m">男性</button><button data-v="f">女性</button></span><span class="plsg" id="plUt" title="子宮の位置"><button data-v="0">子宮 自然</button><button data-v="1">挙上</button><button data-v="2">後方</button></span></div><label class="plx pl0"><input type="checkbox" id="plTri">鼠径部の三角（triangle of doom・triangle of pain・Hesselbach三角）を重ねる</label><label class="plx pl0"><input type="checkbox" id="plLab">構造の名前を表示（L）</label>' + GROUPS.map(""")
rep("""return `<div class="plr"><input type="checkbox" id="pl${i}" checked>""","""return `<div class="plr">${it.pel ? '<i class="pldt"></i>' : `<input type="checkbox" id="pl${i}" checked>`}""")
rep("ITEMS.forEach((it, i) => { $('pl' + i).onchange =","ITEMS.forEach((it, i) => { if (!it.pel) $('pl' + i).onchange =")
rep("  $('plReset').onclick = resetItems;","  $('plSex').querySelectorAll('button').forEach((b) => { b.onclick = () => setPelvis(b.dataset.v, PEL.win); }); $('plUt').querySelectorAll('button').forEach((b) => { b.onclick = () => (PEL.sex === 'f' ? setPelvis('f', '', +b.dataset.v) : toast('子宮の位置は、女性の骨盤で変えられます', 'warn')); });\n  $('plTri').onchange = (e) => { if (e.target.checked && PEL.sex !== 'm') setPelvis('m', '', 0, true); setTri(e.target.checked); }; $('plLab').onchange = (e) => { showLabels = e.target.checked; LAUTO = false; syncBar(); };\n  $('plReset').onclick = resetItems;")
rep("肝十二指腸間膜の「中を透かす」で門脈・固有肝動脈・総胆管・総肝管が見えます。</div>';","肝十二指腸間膜の「中を透かす」で門脈・固有肝動脈・総胆管・総肝管が見えます。骨盤の構造は1枚の腹膜の面にまとめて作ってあるので、表示・非表示の切り替えはありません。</div>';")
rep("window.__lv = { PEL, SIG, GB,","window.__lv = { toScreen, LENS, drawLabels, labMove, labOn: () => showLabels, PEL, SIG, setPelvis, setTri, nextExpo, EXPO, GB,")
rep("for (const [id, fn] of [['segScope',","for (const [id, fn] of [['segSex', (v) => { setPelvis(v, '', 0, true); }], ['segScope',")
# ---- アトラス：骨盤（男女）と展開した視野 ----
rep("""      AB('a_folds', '臍索（正中・内側）', 'Umbilical ligaments', [mk('median'), mk('medial-1'), mk('medial1')], '正中臍索は尿膜管、内側臍索は臍動脈の遺残。腹腔鏡では腹膜を持ち上げる正中・内側臍ひだとして見える（腹腔鏡の表示ではひだとして描いている）。【作図】', { kind: 'drawn' }),\n""","""      AB('a_msig', 'S状結腸間膜', 'Sigmoid mesocolon', [SIG.meso], 'S状結腸を後腹壁につなぐ間膜。根部は左の総腸骨動脈の分岐部を頂点とする逆V字形で、その奥を左の尿管が下る。【作図】', { kind: 'drawn' }),\n""")
rep("AB('a_colS', 'S状結腸', 'Sigmoid colon', [SIG.mesh, SIG.fat], '骨盤縁から第3仙椎の高さ（直腸の始まり）まで。S状結腸間膜をもってよく動く。'),","AB('a_colS', 'S状結腸', 'Sigmoid colon', [SIG.mesh, SIG.fat], '骨盤縁から第3仙椎の高さ（直腸の始まり）まで。S状結腸間膜をもってよく動き、表面に腹膜垂（脂肪の房）が並ぶ。【作図】データでは骨盤縁より先がなかったため、下行結腸の端から直腸までを描いた。', { kind: 'drawn' }),")
rep("腹腔側からは直接見えない（腹膜を開くと腸恥靱帯が見える）。'),\n    ]],","""腹腔側からは直接見えない（腹膜を開くと、横筋筋膜の肥厚した腸恥靱帯（iliopubic tract）が見える）。'),
    ]],
    ['骨盤（男女・展開した視野）', [
      AB('a_utero', '子宮・卵管・卵巣（女性）', 'Uterus, uterine tubes and ovaries', [PEL.uterus()], '子宮は膀胱と直腸の間にあり、ふつう前傾・前屈する。卵管は子宮角から外側へ伸び、膨大部と卵管采で卵巣に接する。卵巣は卵巣固有靱帯で子宮と、卵巣提索（骨盤漏斗靱帯、卵巣動静脈を含む）で骨盤壁とつながる。子宮円索は子宮角の前から内鼠径輪へ、仙骨子宮靱帯は頸部の後面から仙骨へ向かう。【作図】データが男性のため、標準的な大きさと位置関係から描いた。', { kind: 'drawn', on: false }),
      AB('a_pvm', '骨盤の腹膜（男性）', 'Pelvic peritoneum, male', pelOf('m'), '前腹壁の下部から膀胱の上面、直腸膀胱窩、直腸の前面へ続く腹膜。正中・内側・外側臍ひだと内鼠径輪があり、精管・精巣動静脈・尿管・外腸骨動静脈が腹膜越しの隆起として見える。前の壁を透かして、骨盤の中を見る。【作図】骨・筋・血管・尿管・膀胱の位置はデータから取り、面とひだは描いた。', { kind: 'drawn', on: false }),
      AB('a_pvf', '骨盤の腹膜（女性）', 'Pelvic peritoneum, female', pelOf('f'), '膀胱と子宮の間が膀胱子宮窩、子宮と直腸の間がダグラス窩（直腸子宮窩）。子宮の両側に子宮広間膜が張り、上縁に卵管、前に子宮円索、後ろに卵巣がある。【作図】', { kind: 'drawn', on: false }),
      AB('a_pwt', '鼠径部の腹膜前腔（右、男性）', 'Right preperitoneal space (TAPP)', pelOf('mt'), '右の鼠径部の腹膜を切開して剥離した所（TAPP）。下腹壁動静脈の内側が Hesselbach 三角、外側に内鼠径輪がある。内鼠径輪には精管（内側から）と精巣動静脈（外側から）が集まり、その間（triangle of doom）を外腸骨動静脈が通る。精巣動静脈と腸恥靱帯の間（triangle of pain）には大腿神経・外側大腿皮神経・陰部大腿神経の大腿枝がある。恥骨上枝の Cooper 靱帯の上を、下腹壁動脈と閉鎖動脈の吻合枝（corona mortis）が越えることがある。【作図】', { kind: 'drawn', on: false }),
      AB('a_pws', '骨盤側壁（右、女性）', 'Right pelvic sidewall', pelOf('fs'), '右の子宮広間膜を開いた所。内腸骨動脈から臍動脈と子宮動脈が出て、子宮動脈は尿管の上（腹側）を越えて子宮頸部の外側へ向かう。尿管は広間膜の後葉に付いて下る。基靱帯（子宮動静脈を含む）を境に、腹側が膀胱側腔、背側が直腸側腔。【作図】', { kind: 'drawn', on: false }),
      AB('a_pwp', '岬角の展開', 'Sacral promontory, opened', pelOf(PEL.sex + 'p'), '岬角の前の腹膜を開いた所。右に右総腸骨動脈、左・頭側に左総腸骨静脈があり、その間を正中仙骨動静脈と、上下腹神経叢から分かれた左右の下腹神経が下る。仙骨腟固定術や直腸の手術で目印になる。【作図】', { kind: 'drawn', on: false }),
    ]],""")
rep("mk = (k) => marks.children.find((m) => m.userData.key === k) || null;\n  const G = [","mk = (k) => marks.children.find((m) => m.userData.key === k) || null, pelOf = (n) => { const v = PEL.make(n); return [...v.surf, ...v.tube]; };\n  const G = [")
rep("  at.all = [...at.items.flatMap((it) => it.meshes),","""  { const sx = { a_pvm: 'm', a_pvf: 'f', a_pwt: 'm', a_pws: 'f', a_pwp: PEL.sex, a_utero: 'f' }; for (const k in sx) { at.byId[k].sx = sx[k]; at.byId[k].rad = 'pv'; }          // 骨盤の面は、どれか1つだけを出す。男女で違う構造もそろえる
    at.sync = () => { const cur = { t: 'a_pwt', s: 'a_pws', p: 'a_pwp' }[PEL.win], f = PEL.sex === 'f'; for (const k in sx) at.byId[k].on0 = at.byId[k].on = k === cur || (k === 'a_utero' && f && !cur); for (const k of ['a_dd', 'a_tes', 'a_blad']) at.byId[k].on0 = at.byId[k].on = !f; }; }
  at.all = [...at.items.flatMap((it) => it.meshes),""")
rep("function tSetOn(it, on) { it.on = on;","""function tSetOn(it, on) { it.on = on;
  if (on && it.sx) { for (const x of A.items) if (x !== it && x.on && x.rad) tSetOn(x, false); for (const k of ['a_dd', 'a_tes', 'a_blad']) if (A.byId[k].on !== (it.sx === 'm')) tSetOn(A.byId[k], it.sx === 'm'); for (const m of it.meshes) m.userData.item = it; }""")
rep("function saveAbd() { const at = ATL.abd; at.snap = at.all.map(","function saveAbd() { const at = ATL.abd, pv = [...PEL.all, ...Object.values(PEL.over).flat()]; PEL.grp.visible = true; at.snap = [...new Set([...at.all, ...pv])].map(")
rep("m.renderOrder]); }\nfunction restoreAbd()","m.renderOrder]); for (const m of pv) m.visible = false; at.sync(); }\nfunction restoreAbd()")
rep("    tSelect(h ? h.object.userData.item : null);","    tSelect(h ? h.object.userData.item : null);\n    if (h && A.kind === 'abd' && (h.object.userData.item.rad || h.object.userData.key === 'utero')) { const d = h.object.userData, u = (d.under && d.under(h)) || d; $('tinfo').querySelector('b').textContent = u.ja; $('tinfo').querySelector('.tie').textContent = `${u.en} · ${d.item.ja}`; }      // 骨盤の面は、押した所の構造の名前を出す")
# ---- 大網のかぶさり：S状結腸と腹膜垂も下の臓器として数える（作り直した S状結腸が大網を突き抜けていた） ----
rep("const OC = { x0: -16, z0: -15, d: 0.5, nx: 65, nz: 78, H: null };","const OC = { x0: -16, z0: -15, d: 0.5, nx: 65, nz: 78, H: null, more: [] };")
rep("  ocTent(T);\n}\nfunction ocTent(T) {","""  for (const m of OC.more) { const Q = m.geometry.attributes.position.array; for (let i = 0; i < Q.length; i += 3) { const gi = Math.round((Q[i] - x0) / d), gj = Math.round((Q[i + 2] - z0) / d); if (gi < 0 || gj < 0 || gi >= nx || gj >= nz) continue; const g = gj * nx + gi; if (Q[i + 1] > T[g]) T[g] = Q[i + 1]; } }
  ocTent(T);
}
function ocTent(T) {""")
rep("SIG.e = sm(0, 1, SIG.a); SIG.build();","SIG.e = sm(0, 1, SIG.a); SIG.build(); OM.dirty = true;")
rep("  solids.push(SIG.mesh);","  solids.push(SIG.mesh); OC.more.push(SIG.mesh, SIG.fat);")
# ---- 「見る」：骨盤側の面に置き換わった腹壁・後腹膜も探す。いまの状態で見え方が乏しいときは、勧める状態に変えて探し直す ----
rep("IT('腹壁（壁側腹膜）', [wall], { aim: V3(0, wallTop(0, 10), 10), near: 5 }), IT('後腹膜（壁側腹膜）', [RET.mesh], {","IT('腹壁（壁側腹膜）', [wall], { lab: ['wall'], aim: V3(0, wallTop(0, 10), 10), near: 5 }), IT('後腹膜（壁側腹膜）', [RET.mesh], { lab: ['ret', 'psoas', 'prom'], aim: V3(-3.5, 1.5, 6), near: 6,")
rep("  if (it.pel) PEL.hl(it.lab, it.tb);","  if (it.lab) PEL.hl(it.lab, it.tb);")
rep("LK.v = null; const go = () => { const r = findOf(it);\n    if (r.best) {","LK.v = null; const go = () => { const r = findOf(it), weak = r.best && !tried && !it.pel && !it.hid && r.best.sc < (it.st ? 8 : 4);\n    if (r.best && !weak) {")
open(S+'main.js','w',encoding='utf-8').write(m); print('p4 ok',len(m))
