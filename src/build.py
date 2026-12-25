"""src/ の部品から配布用の HTML を組み立てる。
   python3 build.py [出力先]   単一版 index.html（4 つのモードを入口で選ぶ。形状データは元の値のまま）
   python3 build.py split      モード別ビルド dist/（index.html：入口、lap.html：腹腔鏡と腹部の学習、vats.html：胸腔鏡と胸部の学習、atlas.html：3D アトラス）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,json
S=ROOT+'src/'; r=lambda f:open(S+f,encoding='utf-8').read()
import os
lx=r('lx.json')
if os.path.exists(S+'lx_add.json'):                      # V15 の形（pack.py の出力）を臓器ごとに重ねる
    d=json.loads(lx)
    for k,v in json.loads(r('lx_add.json')).items(): d[k]={**d.get(k,{}),**v} if k not in('bd','pv','pha') else v
    lx=json.dumps(d,separators=(',',':'))
if os.path.exists(S+'lx_pel.json'): d=json.loads(lx); d.update(json.loads(r('lx_pel.json'))); lx=json.dumps(d,separators=(',',':'),ensure_ascii=False)      # V17 の骨盤
if os.path.exists(S+'lx_med.json'): d=json.loads(lx); d.update(json.loads(r('lx_med.json'))); lx=json.dumps(d,separators=(',',':'),ensure_ascii=False)      # V18 の内側アプローチ
if os.path.exists(S+'lx_ret.json'): d=json.loads(lx); d.update(json.loads(r('lx_ret.json'))); lx=json.dumps(d,separators=(',',':'),ensure_ascii=False)      # V18 腎臓の差し替えに伴う後腹膜の高さの補正
if os.path.exists(S+'lx_om.json'): d=json.loads(lx); d.update(json.loads(r('lx_om.json'))); lx=json.dumps(d,separators=(',',':'),ensure_ascii=False)      # V18 頭側へめくった大網
if os.path.exists(S+'lx_col.json'): d=json.loads(lx); d.update(json.loads(r('lx_col.json'))); lx=json.dumps(d,separators=(',',':'),ensure_ascii=False)      # V18 結腸の中心線（小腸との当たり判定）
if os.path.exists(S+'lx_sit.json'): d=json.loads(lx); d.update(json.loads(r('lx_sit.json'))); lx=json.dumps(d,separators=(',',':'),ensure_ascii=False)      # V18 小腸の位置（体位・大網・小腸よけの組み合わせごと）
open(S+'../pack/lx_all.json','w',encoding='utf-8').write(lx)      # 圧縮（pack/pack.mjs）の入力
import subprocess
P=S+'../pack/'; Z=['zopfli'] if os.environ.get('ZOPFLI') else []
def packs(jobs):                                          # 腹腔と胸腔は別々の塊にする（V20）。同時に走らせて、終わるのを待つ
    q=[subprocess.Popen(['node',P+'pack.mjs',a,b,o]+Z,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True) for a,b,o in jobs]
    for x in q: t,e=x.communicate(); assert x.returncode==0,e; print(t.strip().split('\n')[-1])
if sys.argv[1:2]!=['split']:
    packs([(P+'lx_all.json','-',P+'data_lx.txt'),('-',S+'tx.json',P+'data_tx.txt')])
    tag=lambda i,f:f'<script id="{i}" type="text/plain">'+open(P+f).read()+'</script>\n'
    out=r('head.html')+tag('lx','data_lx.txt')+tag('tx','data_tx.txt')+'<script type="module">'+r('main.js')+'</script>'+r('tail.html')
    o=sys.argv[1] if len(sys.argv)>1 else S+'../index.html'
    open(o,'w',encoding='utf-8').write(out); n=len(out.encode()); print(o,n); assert n<4_000_000,'単一版が 4 MB を超えています'
    sys.exit()

# ---- モード別ビルド：その版で使う領域のデータだけを、7 ビット詰めの文字列（pack/t7.mjs）で入れる。本体は同じものを使い、BUILD の値だけを変える ----
import re
O=os.environ.get('DIST') or ROOT+'dist/'; os.makedirs(O,exist_ok=True); LIM=2_000_000
VER={'lap':('LAP VIEW 腹腔鏡と腹部の学習',['lx_lap']),'vats':('LAP VIEW 胸腔鏡と胸部の学習',['tx']),'atlas':('LAP VIEW 3D 解剖アトラス',['lx_atlas','tx'])}
Z+=['fine']; js=r('main.js'); b="const BUILD = 'all',"; assert js.count(b)==1
jobs=[(P+'lx_all.json','-',P+'data_lx_lap.t7'),('-',S+'tx.json',P+'data_tx.t7')]
q=[subprocess.Popen(['node',P+'pack.mjs',P+'lx_all.json','-',P+'data_lx_atlas.t7']+Z+['atlas'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)]
for v in VER: open(P+f'main_{v}.js','w',encoding='utf-8').write(js.replace(b,f"const BUILD = '{v}',")); q.append(subprocess.Popen(['node',P+'t7.mjs',P+f'main_{v}.js',P+f'data_js_{v}.t7'],stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True))
packs(jobs)
for x in q: t,e=x.communicate(); assert x.returncode==0,e; print(t.strip().split('\n')[-1])
h=r('head.html'); h=re.sub(r'<meta name="claude:search"[^>]*>\n?','',h[h.index('<!DOCTYPE html>'):]); brand=re.search(r'<div class="brand">.*?</div>',h).group(0)      # 先頭の行は公開ページの枠の名残、claude:search は公開ページの検索用の説明（4 つのモードすべての説明）なので、単独で開く版には入れない
u=r('unpack.js'); i=u.index('function inflateRaw('); inf=u[i:u.index('\n}\n',i)+3]; boot=re.sub(r'^/\*.*?\*/\n','',r('boot7.js').replace('/*@@INFLATE@@*/',inf),count=1,flags=re.S)
sz={}
for v,(t,data) in VER.items():
    a='<title>LAP VIEW</title>'; assert h.count(a)==1; out=h.replace(a,f'<title>{t}</title>')
    for d in data: out+=f'<script id="{d[:2]}" type="text/plain">'+open(P+f'data_{d}.t7',encoding='utf-8',newline='').read()+'</script>\n'
    out+='<script id="js" type="text/plain">'+open(P+f'data_js_{v}.t7',encoding='utf-8',newline='').read()+'</script>\n<script>\n'+boot+'</script>\n</body>\n</html>\n'
    assert out.count('</script')==out.count('<script'),v
    open(O+v+'.html','w',encoding='utf-8',newline='').write(out); sz[v]=len(out.encode()); print(v+'.html',sz[v]); assert sz[v]<=LIM,f'{v}.html が {LIM} バイトを超えています'
mb=lambda n:f'{n/1e6:.1f}'; L=r('launch.html').replace('@@BRAND@@',brand).replace('@@MAX@@',mb(max(sz.values())))
for v in sz: L=L.replace(f'@@{v.upper()}@@',mb(sz[v]))
assert '@@' not in L; open(O+'index.html','w',encoding='utf-8').write(L); print('index.html',len(L.encode()))
