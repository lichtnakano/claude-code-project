# 公開用 index.html から試験用ページを作る（CDN をローカルに、fast 版はマルチサンプルを切って描画を速く）
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,re
src=sys.argv[1] if len(sys.argv)>1 else ROOT+'index.html'
s=open(src,encoding='utf-8').read()
s=s.replace('https://cdn.jsdelivr.net/npm/three@0.160.0/','/node_modules/three/').replace('https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.7.6/','/node_modules/three-mesh-bvh/')
s=re.sub(r'<link[^>]*fonts\.googleapis[^>]*>','',s)
assert 'cdn.jsdelivr' not in s
R=ROOT+'srv18/'; import os; os.makedirs(R,exist_ok=True)
open(R+'full.html','w',encoding='utf-8').write(s)
f=s.replace('samples: TOUCH ? 2 : 4','samples: 0'); assert f!=s
# 試験用：window.__draw = false の間は描画を省き、計算と判定だけを進める（ソフトウェア描画を待たずに操作の試験を行う）
for x,y in (('Object.assign(RET, { Y, ok, col, top, topK, keys });','Object.assign(RET, { Y, ok, col, top, topK, keys, Yraw: Y.slice(), Craw: col.slice() });'),('composer.render(dt); PROF.render','if (window.__draw !== false) composer.render(dt); PROF.render'),("if (state === 'run') agcMeasure(dt);","if (state === 'run' && window.__draw !== false) agcMeasure(dt);"),("if (state === 'run' && !hudOff && W.inset) {","if (window.__draw === false) { /* 描画を省く */ } else if (state === 'run' && !hudOff && W.inset) {")):
    assert f.count(x)==1,(f.count(x),x); f=f.replace(x,y)
open(R+'fast.html','w',encoding='utf-8').write(f)
assert f.count('samples: 0')==1; open(R+'cap.html','w',encoding='utf-8').write(f.replace('samples: 0','samples: 4'))      # 図の撮影用：公開版と同じマルチサンプルで、動きの途中だけ描画を止められる
print('ok',len(s))
