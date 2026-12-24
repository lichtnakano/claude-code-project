import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; import numpy as np, json, bpy
from mathutils.bvhtree import BVHTree
B=ROOT; Z=np.load(B+'om/fit.npz'); P,F,s,tau=Z['V'],Z['D'],Z['s'],Z['tau']; H=np.array(json.load(open(B+'om/dump.json'))['hang']).reshape(-1,3)
tr=BVHTree.FromPolygons(P.tolist(),F.tolist()); fs=[set(map(int,t)) for t in F]; x=np.array([(i,j) for i,j in tr.overlap(tr) if i<j and not fs[i]&fs[j]]); S=s[F].mean(1); X=H[F][:,:,0].mean(1); Tt=tau[F].mean(1)
def hist(ix,t): print(t,len(ix)); [print('  s %4.1f..%4.1f'%(a,b),[int(((S[ix]>=a)&(S[ix]<b)&(X[ix]>=c)&(X[ix]<c+3)).sum()) for c in range(-12,12,3)]) for a,b in((-9,-1.5),(-1.5,-.7),(-.7,-.2),(-.2,.3),(.3,.8),(.8,1.5),(1.5,3),(3,8),(8,15),(15,22))]
if len(x): hist(np.unique(x.ravel()),'交差（列は x -12,-9,…,9）')
fn=np.cross(P[F[:,1]]-P[F[:,0]],P[F[:,2]]-P[F[:,0]]); ar=np.linalg.norm(fn,axis=1); n=np.zeros_like(P); [np.add.at(n,F[:,q],fn) for q in range(3)]; n/=np.linalg.norm(n,axis=1)[:,None]+1e-12; bad=((fn*n[F].sum(1)).sum(1)<.35*ar)|(ar<.004); hist(np.where(bad)[0],'つぶれ・裏返り'); L=np.linalg.norm(P[F]-P[np.roll(F,1,1)],axis=2).max(1); hist(np.where(L>1.2)[0],'長い辺')
vis=lambda i:(S[i]>-.1)&(Tt[i]>.6)      # 外から見える面（返した後葉）
if len(x): v=vis(x[:,0])|vis(x[:,1]); print('見える面が関わる交差',int(v.sum()),'例',[P[F[i]].mean(0).round(1).tolist()+[round(float(S[i]),1),round(float(Tt[i]),1),round(float(S[j]),1),round(float(Tt[j]),1)] for i,j in x[v][:8]])
