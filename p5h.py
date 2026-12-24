"""V18：画面の部品（学習モード、斜視鏡のダイヤル、名前の吹き出し）を head.html に加える。もとは src/head.v17.html"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
W=ROOT; h=open(W+'src/head.v17.html',encoding='utf-8').read()
def rep(a,b,n=1):
    global h; assert h.count(a)==n,(h.count(a),a[:90]); h=h.replace(a,b)
def drop(a):
    rep(a,'')
# ---- Web フォントを待たずに起動する。以前は、フォントの CSS の応答が遅い（または遮断された）回線で、応答があるまで起動しなかった ----
rep('&display=swap" rel="stylesheet">','&display=swap" rel="stylesheet" media="print" id="fontCss">\n<script>{ const f = document.getElementById("fontCss"), on = () => { f.media = "all"; }; if (f && f.sheet) on(); else if (f) f.addEventListener("load", on); }</script>')
import re
# ---- 使っていなかった古い枠（#mission・#qopts など）の書式を外し、学習モードの書式に置き換える ----
lines=h.split('\n'); keep=[]
for l in lines:
    if re.match(r'(body\.touch )?#(mission|qopts|vign_unused|smear_unused|hudTL)\b',l): continue
    if l.startswith('body.touch #mission') or l.startswith('body.touch #hudTL'): continue
    keep.append(l)
h='\n'.join(keep)
rep('#tbar button small{font-size:9px}body.touch #mission{width:min(300px,70vw)}}','#tbar button small{font-size:9px}}')
rep('#qopts{bottom:calc(122px + env(safe-area-inset-bottom))}','')
rep('</style>\n</head>','''/* ---- 斜視鏡のダイヤル・軸の先・構造名の吹き出し（V18） ---- */
#dial{position:fixed;right:18px;bottom:248px;z-index:3;display:none;align-items:center;gap:10px;background:rgba(10,11,24,.78);border:1px solid var(--line);border-radius:14px;padding:7px 12px 7px 8px;touch-action:none;user-select:none;-webkit-user-select:none}
body.running #dial{display:flex}body.clean #dial{display:none}
#dialS{width:88px;height:88px;cursor:grab;display:block;touch-action:none}#dialS:active{cursor:grabbing}
#dial .dt{font-size:11px;line-height:1.75;color:#d6d9e6;white-space:nowrap}#dialT{font-weight:700;font-size:12px;color:#fff}
#dial .dt i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px}
#dialA{font:inherit;font-size:11px;font-weight:700;color:#fff;background:var(--card2);border:1px solid #3a3f5c;border-radius:8px;padding:2px 9px;margin-top:3px;cursor:pointer}#dialA.on{background:var(--accent);border-color:var(--accent)}
#dial .zv{display:none}#dial.zero .zv{display:block}#dial.zero .ov30{opacity:.12}#dial.zero .l30{visibility:hidden}
body.touch #dial{right:10px;bottom:calc(196px + env(safe-area-inset-bottom));padding:3px;border-radius:50%}body.touch #dial .dt{display:none}body.touch #dialS{width:66px;height:66px}
@media (orientation:portrait){body.touch #dial{bottom:calc(250px + env(safe-area-inset-bottom))}}
#axm{position:fixed;left:0;top:0;display:none;pointer-events:none}#axm::before,#axm::after{content:'';position:absolute;background:#7dd3fc;box-shadow:0 0 3px #000}#axm::before{left:-9px;top:-1px;width:18px;height:2px}#axm::after{left:-1px;top:-9px;width:2px;height:18px}
#axm b{position:absolute;left:12px;top:-8px;font-size:10px;color:#bfe9ff;white-space:nowrap;text-shadow:0 1px 2px #000}
body:not(.running) #axm,body:not(.running) #spot,body:not(.running) #tell{display:none!important}
#tell{position:fixed;left:22px;bottom:112px;width:min(400px,calc(100vw - 380px));display:none;pointer-events:none;background:rgba(10,11,24,.86);border:1px solid var(--line);border-radius:12px;padding:9px 13px;z-index:3}
#tell.on{display:block}body.clean #tell{display:none}#tell b{font-size:15px}#tell small{display:block;font-size:11px;color:var(--muted)}#tell p{font-size:12.5px;line-height:1.7;color:#e2e5f0;margin-top:4px}
body.touch #tell{left:10px;bottom:calc(78px + env(safe-area-inset-bottom));width:min(320px,calc(100vw - 186px));padding:7px 10px}body.touch #tell p{font-size:11.5px;line-height:1.6;max-height:34vh;overflow:hidden}
@media (orientation:portrait){body.touch #tell{bottom:calc(124px + env(safe-area-inset-bottom));width:calc(100vw - 150px)}}
/* ---- 学習モード（V18） ---- */
#xh.far i{border-color:var(--warn)}body.learn #xh i{transform:scale(var(--rf,1))}body.learn #xh svg{transform:rotate(-90deg) scale(var(--rf,1))}body.learn #center{margin-top:calc((var(--rf,1) - 1) * 33px)}#xhu,#xhs{display:none}#xh.hint #xhu,#xh.hint #xhs{display:block}
#xhu{position:absolute;left:50%;top:50%;width:20px;height:18px;margin:-9px 0 0 -10px;background:var(--warn);clip-path:polygon(0 0,100% 50%,0 100%)}
#xhs{position:absolute;left:50%;top:50%;font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;color:var(--warn);text-shadow:0 1px 2px #000;text-decoration:none}
#center em{display:block;text-align:center;font-style:normal;font-size:12.5px;color:var(--warn)}
#spot{position:fixed;left:0;top:0;pointer-events:none;display:none}#spot::before{content:'';position:absolute;left:-19px;top:-19px;width:38px;height:38px;border:3px solid #fde047;border-radius:50%;box-shadow:0 0 0 1.5px rgba(0,0,0,.7),inset 0 0 0 1.5px rgba(0,0,0,.7);animation:spot 1.3s ease-in-out infinite}
@keyframes spot{50%{transform:scale(1.14)}}
#mission{position:fixed;left:18px;bottom:58px;width:min(376px,34vw);max-height:calc(100vh - 76px);overflow-y:auto;display:none;z-index:4;background:rgba(11,12,26,.93);border:1px solid var(--line);border-radius:16px;padding:11px 15px 14px;font-size:13.5px;line-height:1.78}
@media (max-width:1040px){body:not(.touch) #mission{bottom:72px;max-height:calc(100vh - 90px)}}
body.learn.running #mission{display:block}body.learn #btnList,body.learn #btnAtlas,body.learn #plist,body.learn #tbar,body.learn #hudBL div+div{display:none!important}
#mission .mh{display:flex;align-items:center;gap:6px}#mission .no{flex:1;min-width:0;font-size:11px;font-weight:700;color:var(--accent-2)}
#mission .mh button{font:inherit;font-size:12px;font-weight:700;color:#cfd3e2;background:none;border:1px solid var(--line);border-radius:8px;padding:2px 9px;cursor:pointer;white-space:nowrap}#lnMore{display:none}
#mission .t{font-size:16.5px;font-weight:900;line-height:1.5;margin:5px 0 3px}#mission .t em{font-style:normal;margin-right:6px}#mission .ok{color:var(--ok)}#mission .ng{color:var(--bad)}
#mission .d p{margin:6px 0;color:#e2e5f0}#mission .d p b{color:#fff}#mission .why b:first-child,#mission .cau b:first-child{display:inline-block;font-size:11px;line-height:1.6;padding:0 8px;border-radius:999px;margin-right:7px}
#mission .why b:first-child{background:#1f3a63;color:#c5e3ff}#mission .cau b:first-child{background:#63301c;color:#ffd5bd}#mission .d .ex{border-left:3px solid var(--accent-2);padding-left:10px}#mission sup,#learn sup,#result sup{font-size:9.5px;color:var(--accent-2);line-height:0}
#mission .cv{display:grid;gap:5px;margin:7px 0}#mission .cv button{font:inherit;line-height:1.5;text-align:left;color:#fff;background:var(--card2);border:1px solid #3a3f5c;border-radius:9px;padding:5px 9px;cursor:pointer;display:flex;gap:8px;align-items:flex-start}
#mission .cv i{flex:none;width:15px;height:15px;margin-top:2.5px;border:1.5px solid var(--accent-2);border-radius:4px}#mission .cv .ok{border-color:var(--ok);background:#11321f}#mission .cv .ok i{border-color:var(--ok);background:var(--ok) url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 12 12'%3E%3Cpath d='M2.5 6.2 5 8.7 9.6 3.6' fill='none' stroke='%230b1a10' stroke-width='2'/%3E%3C/svg%3E")}.lab.hot{background:#fde047;color:#14151f;z-index:2}
#mission .h{color:var(--warn);font-size:12.5px;line-height:1.7}#mission .h b{margin-right:5px}
#qopts{display:none;grid-template-columns:1fr;gap:6px;margin:8px 0 2px}#qopts.on{display:grid}
#qopts button{font:inherit;font-size:13.5px;font-weight:700;line-height:1.5;text-align:left;color:#fff;background:var(--card2);border:1px solid #3a3f5c;border-radius:10px;padding:8px 11px;cursor:pointer;display:flex;gap:9px;align-items:baseline}
#qopts button i{font-style:normal;font-family:'JetBrains Mono',monospace;font-size:11px;color:var(--accent-2)}#qopts button:disabled{cursor:default;color:#cfd3e2}#qopts button.ok{border-color:var(--ok);background:#11321f;color:#fff}#qopts button.ng{border-color:var(--bad);background:#3a1620;color:#fff}
#mission .b{display:flex;gap:7px;flex-wrap:wrap;margin-top:9px}#mission .b button{font:inherit;font-size:13px;font-weight:700;color:#fff;background:var(--card2);border:1px solid #3a3f5c;border-radius:10px;padding:7px 14px;cursor:pointer}#mission .b button.p{background:var(--accent);border-color:var(--accent);padding:7px 22px}
#mission .dots{display:flex;gap:5px;margin-top:11px;flex-wrap:wrap}#mission .dots i{width:8px;height:8px;border-radius:50%;background:var(--badge)}#mission .dots i.on{background:var(--ok)}#mission .dots i.part{background:var(--warn)}#mission .dots i.cur{background:var(--accent-2)}
@media(max-width:480px){#mission .dots{display:none}}
body.touch #mission{left:calc(8px + env(safe-area-inset-left));bottom:auto;top:calc(8px + env(safe-area-inset-top));width:min(350px,42vw);max-height:calc(100vh - 20px);padding:8px 11px 10px;font-size:12.5px;line-height:1.65;border-radius:13px}
body.touch #mission .t{font-size:14.5px;margin:3px 0 1px}body.touch #qopts button{padding:9px 10px;font-size:13px}body.touch #mission .b button{padding:9px 14px}body.touch #lnMore{display:block}
body.touch #mission .cv button{padding:8px 9px}body.touch.learn.running #mission.tpl{display:flex;flex-direction:column;overflow:hidden}body.touch #mission.tpl>*{flex:none}body.touch #mission.tpl .dots{display:none}body.touch #mission.tpl .d{flex:0 1 auto;min-height:0;overflow-y:auto}
body.touch #mission.tpl .d.more{-webkit-mask-image:linear-gradient(#000 calc(100% - 15px),transparent);mask-image:linear-gradient(#000 calc(100% - 15px),transparent)}
@media (orientation:landscape) and (max-height:500px){body.touch #mission .cv{gap:4px;margin:4px 0}body.touch #mission .cv button{padding:6px 9px}}
body.touch #mission.mini .d{display:none}body.touch #mission.mini.open .d{display:block}body.touch #mission:not(.mini) #lnMore{display:none}
body.touch.learn #inset{bottom:calc(10px + env(safe-area-inset-bottom))}body.touch.learn #dial{bottom:calc(130px + env(safe-area-inset-bottom))}
@media (orientation:landscape){body.touch.learn #hudTR{max-width:calc(100vw - min(350px,42vw) - 32px - env(safe-area-inset-left))}}
@media (orientation:portrait){body.touch.learn #hudTR{display:none}body.touch #mission{width:auto;right:8px;top:calc(8px + env(safe-area-inset-top));max-height:46vh}body.touch.learn #dial{bottom:calc(140px + env(safe-area-inset-bottom))}}
@media (max-width:760px){body:not(.touch) #inset{width:176px;height:146px;right:10px;bottom:10px;border-radius:10px}body:not(.touch) #inset .cap{font-size:9px;left:7px;top:4px}body:not(.touch) #inset .cap2{display:none}body:not(.touch) #dial{right:10px;bottom:164px;padding:5px 10px 5px 6px;gap:7px}body:not(.touch) #dialS{width:66px;height:66px}body:not(.touch) #hudTR{right:12px;top:10px;font-size:9.5px;letter-spacing:.04em;line-height:1.6}body:not(.touch) #hudBL{left:12px;bottom:10px;max-width:calc(100vw - 210px)}body:not(.touch).learn #hudBL{display:none!important}body:not(.touch).learn #mission{left:10px;bottom:10px;max-height:calc(100vh - 80px)}}
@media (max-width:760px) and (orientation:portrait){body:not(.touch).learn #hudTR{display:none}body:not(.touch).learn #mission{left:8px;right:8px;width:auto;top:8px;bottom:auto;max-height:46vh}}
.lh{display:flex;justify-content:space-between;align-items:flex-start;gap:16px}.lh .btn{flex:none;white-space:nowrap}.lh h2{word-break:keep-all;overflow-wrap:anywhere}#result th,#result td.m{white-space:nowrap}#result th.m{text-align:right}@media(max-width:480px){.lh{display:block;position:relative}.lh .btn{position:absolute;right:0;top:-8px;padding:9px 14px;font-size:13px}#learn .lh h2{font-size:20px;margin-top:14px}#result td,#result th{padding:8px 6px}}#learn h2,#result h2{font-size:26px;font-weight:900;line-height:1.35;margin:6px 0 10px}#learn .kick,#result .kick{margin-top:0}
.lg{margin:26px 0 10px;font-size:15px;font-weight:900}.lg small{font-size:12px;font-weight:400;color:var(--muted);margin-left:10px}
.lcs{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr));gap:12px}.lc{background:var(--card);border:1px solid var(--line);border-radius:15px;padding:14px 15px;display:flex;flex-direction:column}
.lt{font-size:16px;font-weight:900}.ld{font-size:12.5px;line-height:1.7;color:#b9bdd0;margin:4px 0 11px;flex:1}.lb{display:flex;gap:6px}
.lb button,.lz button{font:inherit;font-size:12.5px;font-weight:700;line-height:1.35;color:#fff;background:var(--card2);border:1px solid #3a3f5c;border-radius:10px;padding:8px 6px;cursor:pointer}.lb button{flex:1;min-width:0}.lb small,.lz small{display:block;font-size:10.5px;font-weight:500;color:var(--muted);margin-top:2px}
.lb button:hover,.lz button:hover:enabled{border-color:var(--accent-2)}.lb .dn,.lz .dn{border-color:#2f8f5a}.lb .dn small,.lz .dn small{color:#8fe3b4}
.lz{display:flex;gap:8px;flex-wrap:wrap}.lz button{padding:9px 16px}.lz button:disabled{opacity:.45;cursor:default}
.src{margin-top:12px;font-size:12px;color:#aab0c6;line-height:1.75}.src summary{cursor:pointer;font-weight:700;color:var(--accent-2)}.src ol{margin:8px 0 8px 22px}.src li{margin:4px 0}.src a{color:#9ec9ff}
#result .ex,#result td p{font-size:12px;line-height:1.7;color:#b9bdd0;margin-top:3px}#result .st small{display:block;font-size:11px;color:var(--muted)}#result td:first-child{white-space:nowrap}
body.touch #learn h2,body.touch #result h2{font-size:20px}body.touch #learn .panel,body.touch #result .panel{padding:18px 14px}body.touch td,body.touch th{padding:7px 5px}
.mode.wide{grid-column:1/-1}.optn{flex-basis:100%;font-size:12px;color:var(--muted);margin-top:-8px}
</style>
</head>''')
# ---- 照準の輪・ダイヤル・印・吹き出し・学習のカード ----
rep('<div id="xh"><i></i><b></b></div>','<div id="xh"><i></i><b></b><svg viewBox="0 0 78 78"><circle id="xhp" cx="39" cy="39" r="36"/></svg><u id="xhu"></u><s id="xhs"></s></div><div id="axm"><b>軸の先</b></div><div id="spot"></div>')
rep('<div id="plist"></div>','''<div id="plist"></div>
<div id="dial"><svg id="dialS" viewBox="0 0 100 100" role="img" aria-label="手元側から見たスコープ：ライトガイドと視線の向き"><circle cx="50" cy="50" r="46" fill="#0b0d1a" stroke="#3a3f5c" stroke-width="2"/><g stroke="#6d7288" stroke-width="2"><path d="M50 5v6M50 89v6M5 50h6M89 50h6"/></g>
  <g id="dialG"><g class="ov30"><path d="M50 50 L27 85 A42 42 0 0 0 73 85 Z" fill="#fbbf24" fill-opacity=".38"/><path d="M50 66v18m-7-7l7 8 7-8" fill="none" stroke="#fbbf24" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g><path d="M50 40V17" stroke="#7cc4ff" stroke-width="8" stroke-linecap="round"/><circle cx="50" cy="14" r="6.5" fill="#7cc4ff"/></g>
  <circle cx="50" cy="50" r="14" fill="#cfd4db" stroke="#0b0d1a" stroke-width="2"/><circle class="zv" cx="50" cy="50" r="8" fill="#fbbf24"/></svg>
  <div class="dt"><div id="dialT">30° 斜視鏡</div><div class="l30"><i style="background:#fbbf24"></i>視線</div><div><i style="background:#7cc4ff"></i>ライトガイド</div><button id="dialA" class="l30">軸の先を表示</button></div></div>
<div id="tell"></div>
<div id="mission"><div class="mh"><span class="no"></span><button id="lnMore">説明</button><button id="lnX">やめる</button></div><div class="t"></div><div class="d"></div><div id="qopts"></div><div class="h"></div><div class="b"></div><div class="dots"></div></div>''')
rep('👆👆 ダブルタップ：小窓の視点を切り替え</div>','👆 タップ：構造の名前と説明。小窓をタップ：視点の切り替え<br>🎛️ 右のダイヤル：斜視鏡のライトガイドを回す</div>')
rep('<div class="cap2">Tab：視点を切り替え</div>','<div class="cap2">押す・Tab：視点を切り替え</div>')
# ---- メニュー ----
rep('<button class="mode primary" id="goFree">','''<button class="mode primary wide" id="goLearn"><div class="ic">🎓</div><div class="ti">学習モード</div><div class="de">スコープ操作の基礎と、代表的な手術の視野（胆嚢摘出術・虫垂切除術・TAPP・S状結腸切除術・子宮全摘術）、胸腔鏡を、解説・実践課題・確認問題で学びます。指定された構造を、自分でスコープを動かして視野の中央に捉えます。</div></button>
      <button class="mode" id="goFree">''')
rep('<span><span class="optl">左右の操作</span><span class="seg" id="segInv"><button data-v="0" class="on">見たい方向へ</button><button data-v="1">支点で逆（実機）</button></span></span>','<span><span class="optl">操作の向き</span><span class="seg" id="segInv"><button data-v="0" class="on">標準</button><button data-v="1">見たい方向へ</button><button data-v="2">実機</button></span></span>')
rep('<button data-v="2">高画質</button></span></span>\n    </div>','<button data-v="2">高画質</button></span></span>\n      <div class="optn" id="modeN"></div>\n    </div>')
rep('<div class="ov" id="menu">','<div class="ov hidden" id="learn"><div class="panel" id="learnP"></div></div>\n<div class="ov hidden" id="result"><div class="panel" id="resultP"></div></div>\n<div class="ov" id="menu">')
# ---- 出典：腎臓を BodyParts3D のモデルへ差し替えた ----
rep('をもとに作成。腎臓は Lissie Cowley（CC BY-NC 4.0）。','をもとに作成。')
rep('腎臓は Lissie Cowley 作のモデル（CC BY-NC 4.0、非営利に限る）で、Z-Anatomy に収録されたもの。いずれも','腎臓は BodyParts3D の FMA7204・FMA7205 を、肝臓・脾臓・胆嚢・副腎の対応から座標を合わせて使用。いずれも')
rep('骨盤側壁・鼠径部・岬角で腹膜を開いた形とそこに出る血管・神経','骨盤側壁・鼠径部・岬角・S状結腸間膜の内側で腹膜を開いた形とそこに出る血管・神経')
rep('胸腔鏡の壁側胸膜・縦隔胸膜越しの色・虚脱した肺の形は作図です。','胸腔鏡の壁側胸膜・縦隔胸膜越しの色・横隔神経と伴行する血管・迷走神経・反回神経・交感神経幹の盛り上がり・虚脱した肺の形は作図です。')
# ---- 案内文：内側アプローチと学習モード ----
rep('<b>骨盤側壁（尿管と子宮動脈）・鼠径部の腹膜前腔（TAPP）・岬角</b>を展開した視野を見られます。','<b>骨盤側壁（尿管と子宮動脈）・鼠径部の腹膜前腔（TAPP）・岬角・S状結腸間膜の内側（下腸間膜動脈と左尿管）</b>を展開した視野を見られます。')
rep('直腸膀胱窩、鼠径部の三角、TAPP の腹膜前腔</div>','直腸膀胱窩、鼠径部の三角、TAPP の腹膜前腔、S状結腸間膜の内側</div>')
m=re.search(r'<meta name="claude:search" content="[^"]*">',h); assert m
h=h.replace(m.group(0),'<meta name="claude:search" content="LAP VIEW は、腹腔鏡と胸腔鏡で見える解剖を3Dで学ぶ教材です。学習モードでは、スコープ操作の基礎、胆嚢摘出術、虫垂切除術、TAPP、S状結腸切除術、子宮全摘術、胸腔鏡を、解説・実践課題・確認問題・構造あてクイズで学べます。臍部などのポートから0°・30°の硬性鏡を入れ、マウスやタッチで向き・深さ・ライトガイドの向きを操作し、体位変換、大網めくり、小腸よけ、胆嚢の挙上とCalot三角の剥離、虫垂間膜の展開、肺の圧排を試せます。骨盤は男性と女性を切り替えられ、ダグラス窩、骨盤側壁の尿管と子宮動脈、鼠径部のtriangle of doom・triangle of pain、S状結腸間膜の内側アプローチ（下腸間膜動脈と左尿管）などの展開を順に見られます。外から見るアトラスでは臓器や血管を選んで名前を確かめられます。暗い画面に円い照明の術野が映ります。腹腔鏡シミュレーター、内視鏡解剖アトラス、laparoscopy / VATS / surgical anatomy trainer。">')
rep('から座標を合わせて使用。いずれも間引き','から座標を合わせて使用。尿管・総腸骨〜外腸骨静脈・大腰筋は、尿管が大腰筋と腸骨動静脈の前を通るように形を直した。いずれも間引き')
open(W+'src/head.html','w',encoding='utf-8').write(h); print('head',len(h))
