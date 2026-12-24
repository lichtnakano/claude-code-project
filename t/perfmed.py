"""perf.cjs の記録（log_pg17_*.txt・log_pg18_*.txt）から、操作ごとの 1 フレームあたりの計算時間の中央値を並べる"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import re,glob,statistics as st
W=ROOT+'t/'; D={}
for v in ('17','18'):
    for f in sorted(glob.glob(W+f'log_pg{v}_*.txt')):
        for l in open(f,encoding='utf-8'):
            m=re.match(r'\s+(\S+)\s+1フレームあたり 小腸 ([\d.]+)ms（最大(\d+)） 大網 ([\d.]+)ms（最大(\d+)）',l.replace('\u3000',' '))
            if m: D.setdefault(m[1],{}).setdefault(v,[]).append((float(m[2]),float(m[4]),int(m[3])))
for k,d in D.items():
    r=[]
    for v in ('17','18'):
        a=d[v]; s=[x+y for x,y,_ in a]; r.append((st.median(x for x,_,_ in a),st.median(y for _,y,_ in a),st.median(s),min(s),max(s),max(m for *_,m in a),len(a)))
    print(k.ljust(8,'　'),'V17 %.1f／%.1f 計%.1f (%.1f〜%.1f) 最大%d n%d'%r[0],'| V18 %.1f／%.1f 計%.1f (%.1f〜%.1f) 最大%d n%d'%r[1],'| 比 %.2f'%(r[1][2]/r[0][2]))
