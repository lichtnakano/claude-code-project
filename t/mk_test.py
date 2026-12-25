# 公開用 index.html から試験用ページを作る（CDN をローカルに、fast 版はマルチサンプルを切って描画を速く）
#   hub.html   公開版そのまま（入口から始まり、モデルはモードを選んだときに組み立てる）。起動時間・入口・モードの行き来の試験に使う
#   full.html  腹腔のモデルを先に組み立ててから入口を出す（それ以外は公開版と同じ）。視野や操作の試験は、読み込み直後から手順を進められるようにこちらを使う
#   fast.html  full.html に加えて、マルチサンプルを切り、描画を止められるようにしたもの　cap.html  公開版と同じマルチサンプルで、描画を止められるもの
#   画質は ?q=0〜2（軽量・標準・高精細）で選ぶ
#   python3 mk_test.py split  … モード別ビルド（dist/）の試験用ページを srv18/dist/ に作る
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,re
def local(s): return re.sub(r'<link[^>]*fonts\.googleapis[^>]*>','',s.replace('https://cdn.jsdelivr.net/npm/three@0.160.0/','/node_modules/three/').replace('https://cdn.jsdelivr.net/npm/three-mesh-bvh@0.7.6/','/node_modules/three-mesh-bvh/'))
if sys.argv[1:2]==['split']:
    import os; os.makedirs(ROOT+'srv18/dist',exist_ok=True)
    for f in ('index','lap','vats','atlas'):
        s=local(open(ROOT+f'dist/{f}.html',encoding='utf-8',newline='').read()); assert 'cdn.jsdelivr' not in s; open(ROOT+f'srv18/dist/{f}.html','w',encoding='utf-8',newline='').write(s)
    print('ok dist'); sys.exit()
src=sys.argv[1] if len(sys.argv)>1 else ROOT+'index.html'
s=local(open(src,encoding='utf-8').read())
assert 'cdn.jsdelivr' not in s
R=ROOT+'srv18/'; import os; os.makedirs(R,exist_ok=True)
open(R+'hub.html','w',encoding='utf-8').write(s)
a='window.__lv.READY = (async () => { openHome(); })();'; assert s.count(a)==1; s=s.replace(a,"window.__lv.READY = (async () => { await need('abd'); busy(''); openHome(); })();"); open(R+'full.html','w',encoding='utf-8').write(s)
f=s
# 試験用：window.__draw = false の間は描画を省き、計算と判定だけを進める（ソフトウェア描画を待たずに操作の試験を行う）
for x,y in (('Object.assign(RET, { Y, ok, col, top, topK, keys });','Object.assign(RET, { Y, ok, col, top, topK, keys, Yraw: Y.slice(), Craw: col.slice() });'),('drawMain(dt); PROF.render','if (window.__draw !== false) drawMain(dt); PROF.render'),("if (state === 'run') agcMeasure(dt);","if (state === 'run' && window.__draw !== false) agcMeasure(dt);"),("if (state === 'run' && !hudOff && W.inset) {","if (window.__draw === false) { /* 描画を省く */ } else if (state === 'run' && !hudOff && W.inset) {")):
    assert f.count(x)==1,(f.count(x),x); f=f.replace(x,y)
open(R+'cap.html','w',encoding='utf-8').write(f)                  # 図の撮影用
for x in ('samples: QUALITY === 2 && !TOUCH ? 4 : 2','samples: QUALITY ? 4 : 0'): assert f.count(x)==1,x; f=f.replace(x,'samples: 0')
open(R+'fast.html','w',encoding='utf-8').write(f); print('ok',len(s))
