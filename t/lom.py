"""小網（肝胃間膜）の折り重なりの分布を調べる"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import numpy as np
from collections import defaultdict
B=ROOT
Q=np.load(B+'calot_prep.npz'); F=Q['lomen.F']; V0=Q['lomen.V'].astype(float); V1=Q['lomen.V1'].astype(float)
E=defaultdict(list)
for i,f in enumerate(F):
    for a,b in ((0,1),(1,2),(2,0)): E[min(f[a],f[b]),max(f[a],f[b])].append(i)
bd=[e for e,l in E.items() if len(l)==1]; nm=[e for e,l in E.items() if len(l)>2]
print('頂点',len(V0),'面',len(F),'境界辺',len(bd),'非多様体辺',len(nm))
for n,V in (('安静',V0),('挙上',V1)):
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); A=np.linalg.norm(fn,axis=1)/2; u=fn/np.maximum(2*A,1e-12)[:,None]
    P=np.array([(l[0],l[1]) for e,l in E.items() if len(l)==2]); d=(u[P[:,0]]*u[P[:,1]]).sum(1)
    print(n,'面積 %.1f'%A.sum(),'折れ90°超の辺',(d<0).sum(),'135°超',(d<-.7).sum(),'範囲',V.min(0).round(1),V.max(0).round(1),'辺長中央',np.median(np.linalg.norm(V[F[:,0]]-V[F[:,1]],axis=1)).round(2))
    sel=np.unique(P[d<-.3]); c=V[F[sel]].mean(1)
    if len(sel): print('  折れの位置（代表）',c[::max(1,len(c)//8)].round(1).tolist())
print('動き 最大',np.linalg.norm(V1-V0,axis=1).max().round(2))
bv=np.unique(np.array(bd)) if bd else np.zeros(0,int); print('境界の頂点',len(bv), V0[bv][::max(1,len(bv)//10)].round(1).tolist() if len(bv) else '')
