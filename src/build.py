"""src/ の部品から index.html を組み立てる。使い方: python3 build.py [出力先]"""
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
P=S+'../pack/'; q=subprocess.run(['node',P+'pack.mjs',P+'lx_all.json',S+'tx.json',P+'data.txt']+(['zopfli'] if os.environ.get('ZOPFLI') else []),capture_output=True,text=True); print(q.stdout.strip().split('\n')[-1]); assert q.returncode==0,q.stderr
out=r('head.html')+'<script id="lx" type="text/plain">'+open(P+'data.txt').read()+'</script>\n<script type="module">'+r('main.js')+'</script>'+r('tail.html')
o=sys.argv[1] if len(sys.argv)>1 else S+'../index.html'
open(o,'w',encoding='utf-8').write(out); print(o,len(out.encode()))
