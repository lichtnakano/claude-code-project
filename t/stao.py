"""胃の挙上後の陰で、まわりだけ極端に暗い点の近くにある臓器を調べる"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, numpy as np
from scipy.spatial import cKDTree
B=ROOT; sys.argv=['x','1']
src=open(B+'aoall.py',encoding='utf-8').read().split("trees, out = {}, {}")[0]; exec(src)
for lift in (0,1):
    V,F=mesh('stom',bool(lift)); a=np.load(B+'aoall1.npz')['stom'+('|1' if lift else '')]; t=cKDTree(V); d,i=t.query(V,k=40); md=np.median(a[i],1); sel=np.where((a<md-.22)&(V[:,1]>4))[0]
    print('挙上' if lift else '安静','頂点',len(V),'極端に暗い点',len(sel)); 
    for j in sel[::max(1,len(sel)//14)]:
        near=[]
        for k in PERI:
            if k in('stom','wall','ret'): continue
            q=mesh(k,bool(lift))[0]; dd=np.linalg.norm(q-V[j],axis=1).min(); near.append((dd,k))
        near.sort(); print('  ',V[j].round(1).tolist(),'陰 %.2f 周囲 %.2f'%(a[j],md[j]),[(k,round(float(d),2)) for d,k in near[:4]])
