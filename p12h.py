"""V20：画面の部品。入口を 4 つのモード（術式・学習／腹腔鏡／胸腔鏡／3D アトラス）に分け、画質と小窓の設定、軽量用の幕を head.html に加える（p5h.py のあとに使う）。
   data-b は、その部品を出す版の一覧（all 単一版、lap・vats・atlas モード別ビルド）。合わない部品は、入口を出す前に p12.py の openHome が取り除く"""
import pathlib,re; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
F=ROOT+'src/head.html'; h=open(F,encoding='utf-8').read()
def rep(a,b,n=1):
    global h; assert h.count(a)==n,(h.count(a),a[:90]); h=h.replace(a,b)
def cut(a,b,put=''):                                     # a から b の手前までを put に置き換える
    global h; assert h.count(a)==1,(h.count(a),a[:90]); i=h.index(a); j=h.index(b,i+len(a)); h=h[:i]+put+h[j:]

# ---- 説明文 ----
rep('学習モードでは、スコープ操作の基礎、','術式・学習モードでは、スコープ操作の基礎、')
rep('外から見るアトラスでは臓器や血管を選んで名前を確かめられます。','入口は、術式・学習、腹腔鏡、胸腔鏡、3D 解剖アトラスの 4 つのモードに分かれ、選んだモードで使う領域だけを組み立てます。画質は軽量・標準・高精細から選べます。アトラスでは臓器や血管を選んで名前を確かめられます。')

# ---- 軽量用の幕（周辺減光・レンズのくもり・暗転）と、小窓のボタン ----
rep('<canvas id="view"></canvas>','<canvas id="view"></canvas><div id="vig"></div><div id="veil"></div>')
rep('<button id="btnAtlas">⟳ 外から見る（アトラス） <kbd>G</kbd></button>','<button id="btnIns">小窓 <kbd>G</kbd></button>')
rep('<button id="tbAtlasA">外から<small>アトラス</small></button>','<button id="tbIns">小窓<small>消す</small></button>')
rep('<button id="tbLap">← 腹腔鏡へ</button>','<button id="tbAtA">腹腔</button><button id="tbAtT">胸腔</button>')
rep('<div id="tbusy">胸腔モデルを組み立てています…</div>','<div id="tbusy">モデルを組み立てています…</div>')
rep('<div id="loading">解剖モデルを準備しています…</div>','<div id="loading">読み込んでいます…</div>')
rep('<kbd>L</kbd> 名前　<kbd>H</kbd> 表示を隠す','<kbd>L</kbd> 名前　<kbd>G</kbd> 小窓　<kbd>H</kbd> 表示を隠す')
rep('body.vats #btnAtlas{left:22px}','body.vats #btnIns{left:22px}')
cut('#btnAtlas{position:fixed;left:180px;','#btnAtlas kbd{','#btnIns{position:fixed;left:180px;top:18px;z-index:3;font:inherit;font-size:12px;font-weight:700;color:#fff;background:rgba(20,22,42,.82);border:1px solid rgba(167,139,250,.45);border-radius:10px;padding:6px 10px;cursor:pointer}\n')
rep('#btnAtlas kbd{','#btnIns kbd{'); rep('body:not(.running) #btnAtlas,body.clean #btnAtlas,body.touch #btnAtlas{','body:not(.running) #btnIns,body.clean #btnIns,body.touch #btnIns{')
rep('#tbLap{display:none}body.atlas-abd #tbLap{display:inline-block}\n',''); rep('body.learn #btnAtlas,','body.learn #btnIns,')

# ---- 入口 ----
rep('.mode.wide{grid-column:1/-1}','')
cut('.mode{background:var(--card);','.opts{display:flex;','''.mc{background:var(--card);border:1px solid var(--line);border-radius:16px;padding:16px 18px 18px;display:flex;flex-direction:column}
.mc.main{border-color:#5b3bb0;background:linear-gradient(160deg,#1b1440,var(--card) 62%)}
.mc h2{font-size:19px;font-weight:900;line-height:1.4;display:flex;align-items:center;gap:10px}.mc h2 i{font-style:normal;width:36px;height:36px;border-radius:10px;display:grid;place-items:center;flex:none;background:linear-gradient(135deg,#2a1d52,#1a2240 60%,#123a35);border:1px solid #2f2d55;font-size:18px}
.mc p{font-size:13px;color:#b9bdd0;line-height:1.75;margin:8px 0 12px;flex:1}.mc .o{margin-bottom:12px}
.go{display:flex;gap:8px}.go button{flex:1;min-width:0;font:inherit;font-size:14.5px;font-weight:700;line-height:1.4;color:#fff;background:var(--accent);border:1px solid var(--accent);border-radius:12px;padding:11px 10px;cursor:pointer}.go button:hover{filter:brightness(1.12)}
''')
rep('.mode{display:flex;flex-direction:column;align-items:flex-start}\n','')
rep('.optn{flex-basis:100%;font-size:12px;color:var(--muted);margin-top:-8px}','.optn{font-size:12px;line-height:1.7;color:var(--muted);margin-top:5px}')
rep('.opts{display:flex;flex-wrap:wrap;gap:18px;margin-top:22px;align-items:center}','.opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:14px 22px;margin-top:20px;padding-top:18px;border-top:1px solid var(--line)}')
i=h.index('<div class="ov" id="menu">'); j=h.index('<div class="keys tonly"',i); brand=re.search(r'<div class="brand">.*?</div>',h[i:j]).group(0)
MENU=f'''<div class="ov" id="menu">
  <div class="panel">
    {brand}
    <div class="kick">腹腔鏡・胸腔鏡の視野トレーナー · Z-Anatomy / BodyParts3D</div>
    <h1>スコープを動かすと、<br>どう見えるか。</h1>
    <p class="lead">オープンソースの解剖アトラス <b>Z-Anatomy</b>（BodyParts3D をもとに改良された3Dモデル）で組み立てた腹腔と胸腔を、ポートから入れたスコープで観察します。目的に合うモードを選ぶと、そのモードで使う領域だけを組み立てて始めます。</p>
    <div class="grid" id="modes">
      <section class="mc main" data-b="all lap vats"><h2><i>🎓</i>術式・学習</h2>
        <p><span data-b="all">スコープ操作の基礎、胆嚢摘出術・虫垂切除術・TAPP・S状結腸切除術・子宮全摘術、胸腔鏡を、</span><span data-b="lap">スコープ操作の基礎、胆嚢摘出術・虫垂切除術・TAPP・S状結腸切除術・子宮全摘術を、</span><span data-b="vats">左右の胸腔鏡で見える構造を、</span>解説・実践課題・確認問題で学びます。指定された構造を、自分でスコープを動かして視野の中央に捉えます。</p>
        <div class="go"><button id="goLearn">学習項目を選ぶ</button></div></section>
      <section class="mc" data-b="all lap"><h2><i>🔭</i>腹腔鏡シミュレーター</h2>
        <p>臍部などのポートから腹腔と骨盤を自由に観察します。体位、大網、胆嚢の挙上とCalot三角の剥離、虫垂間膜、骨盤側壁・鼠径部・S状結腸間膜の内側の展開を試せます。</p>
        <div class="o"><span class="optl">骨盤</span><span class="seg" id="segSex"><button data-v="m" class="on">男性</button><button data-v="f">女性</button></span></div>
        <div class="go"><button id="goFree">腹腔鏡を始める</button></div></section>
      <section class="mc" data-b="all vats"><h2><i>🩺</i>胸腔鏡シミュレーター</h2>
        <p>側臥位・片肺換気で、肋間のポートから胸腔を自由に観察します。虚脱した肺と、縦隔胸膜越しの上大静脈・奇静脈・大動脈・食道・神経を見られます。</p>
        <div class="go"><button id="goVats">右の胸腔</button><button id="goVatsL">左の胸腔</button></div></section>
      <section class="mc" data-b="all atlas"><h2><i>🧭</i>3D 解剖アトラス</h2>
        <p>体の外から回して観察します。構造ごとの選択・表示切替・透明度・説明で、位置関係を確かめられます。</p>
        <div class="go"><button id="goAtlasA">腹腔・骨盤</button><button id="goThorax">胸腔</button></div></section>
    </div>
    <div class="opts">
      <div><span class="optl">画質</span><span class="seg" id="segQ"><button data-v="0" class="on">軽量</button><button data-v="1">標準</button><button data-v="2">高精細</button></span><div class="optn" id="qualN"></div></div>
      <div data-b="all lap vats"><span class="optl">操作の向き</span><span class="seg" id="segInv"><button data-v="0" class="on">標準</button><button data-v="1">見たい方向へ</button><button data-v="2">実機</button></span><div class="optn" id="modeN"></div></div>
      <div data-b="all lap vats"><span class="optl">スコープ</span><span class="seg" id="segScope"><button data-v="0">0° 直視鏡</button><button data-v="30" class="on">30° 斜視鏡</button></span></div>
      <div data-b="all lap vats"><span class="optl">小窓</span><span class="seg" id="segIns"><button data-v="1" class="on">出す</button><button data-v="0">消す</button></span><div class="optn">体の外から見たスコープの図。消すと、その分の描画も止まります。</div></div>
    </div>
    <p class="sib" data-b="lap vats atlas">ほかのモード：<a href="index.html">モードの選択画面</a><a href="lap.html" data-b="vats atlas">腹腔鏡と腹部の学習</a><a href="vats.html" data-b="lap atlas">胸腔鏡と胸部の学習</a><a href="atlas.html" data-b="lap vats">3D 解剖アトラス</a></p>
    <details class="how" data-b="all lap vats"><summary>操作方法</summary>
    '''
h=h[:i]+MENU+h[j:]
rep('<div class="key"><kbd>H</kbd> 文字を隠して映像だけ　<kbd>Tab</kbd> 小窓の視点</div>\n    </div>\n','<div class="key"><kbd>G</kbd> 小窓（体の外から見た図）の表示・非表示　<kbd>Tab</kbd> 小窓の視点　<kbd>H</kbd> 文字を隠して映像だけ</div>\n    </div></details>\n')
rep('名前、画面だけ表示。<b>「一覧」から','名前、小窓、画面だけ表示。<b>「一覧」から')
rep('</style>\n</head>','''/* ---- V20：軽量用の幕、小窓の表示・非表示、入口 ---- */
#vig,#veil{position:fixed;inset:0;pointer-events:none;display:none}
#vig{background:radial-gradient(circle at 50% 50%,rgba(0,0,0,0) 42vh,rgba(0,0,0,.2) 55vh,rgba(0,0,0,.42) 68vh,rgba(0,0,0,.62) 81vh,rgba(0,0,0,.76) 95vh)}#veil{opacity:0}
body.lite.running #vig,body.lite.running #veil{display:block}
body.noins #inset{display:none!important}body:not(.touch).noins #dial{bottom:18px}
body.touch.noins #dial{bottom:calc(76px + env(safe-area-inset-bottom))}body.touch.learn.noins #dial{bottom:calc(10px + env(safe-area-inset-bottom))}
@media (orientation:portrait){body.touch.noins #dial{bottom:calc(122px + env(safe-area-inset-bottom))}body.touch.learn.noins #dial{bottom:calc(10px + env(safe-area-inset-bottom))}}
@media (max-width:760px){body:not(.touch).noins #dial{bottom:10px}}
.sib{margin-top:16px;font-size:13px;line-height:2;color:var(--muted)}.sib a{color:var(--accent-2);font-weight:700;margin-right:16px}
.how{margin-top:20px}.how summary{cursor:pointer;font-size:14px;font-weight:700;color:var(--accent-2)}.how .keys{margin-top:12px}
@media (max-width:389px){body.touch #menu h1{font-size:7.5vw}}
@media (max-width:480px){.seg button{padding:8px 11px}.optl{display:inline-block;margin-bottom:5px}.mc{padding:14px 14px 15px}}
</style>
</head>''')
open(F,'w',encoding='utf-8').write(h); print('head',len(h))
