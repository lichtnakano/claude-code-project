"""小網の挙上後の形を、付着部の動きを内側へなめらかに渡す（調和）変位で作り直す試し"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, numpy as np, scipy.sparse as sp
from scipy.sparse.linalg import spsolve
from scipy.spatial import cKDTree
from collections import defaultdict
B=ROOT; sys.path.insert(0,B)
import geo, bpy, field as F0
Q=np.load(B+'calot_prep.npz'); Z=np.load(B+'dump.npz'); F=Q['lomen.F']; V0=Q['lomen.V'].astype(float); V1=Q['lomen.V1'].astype(float); L=Q['liver.V'].astype(float); S=Z['stom.V'].astype(float)
E=defaultdict(list)
for i,f in enumerate(F):
    for a,b in ((0,1),(1,2),(2,0)): E[min(f[a],f[b]),max(f[a],f[b])].append(i)
P=np.array([(l[0],l[1]) for l in E.values() if len(l)==2])
def folds(V):
    fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); A=np.linalg.norm(fn,axis=1); u=fn/np.maximum(A,1e-12)[:,None]; d=(u[P[:,0]]*u[P[:,1]]).sum(1); mid=V[F[P[:,0]]].mean(1)[:,0]>-.4
    return '面積 %.1f 折れ90°超 %d 135°超 %d（右縁を除く %d）'%(A.sum()/2,(d<0).sum(),(d<-.7).sum(),((d<-.7)&mid).sum())
print('安静',folds(V0)); print('いまの挙上',folds(V1))
dl,il=cKDTree(L).query(V0); ds,is_=cKDTree(S).query(V0); print('肝まで中央 %.2f 胃まで中央 %.2f'%(np.median(dl),np.median(ds)))
DL=F0.liver(L)-L; DS=F0.bowel(S)-S; n=len(V0); ed=np.array(list(E.keys())); W=sp.coo_matrix((np.ones(len(ed)),(ed[:,0],ed[:,1])),shape=(n,n)); W=(W+W.T).tocsr(); La=sp.diags(np.asarray(W.sum(1)).ravel())-W
for th in (.15,.25,.4):
    kl=np.exp(-(dl/th)**2)*3; ks=np.exp(-(ds/th)**2)*3; kr=(V0[:,0]<-.45)*3.0; K=sp.diags(kl+ks+kr); rhs=kl[:,None]*DL[il]+ks[:,None]*DS[is_]
    for nm,M in (('調和',La),('重調和',La@La)):
        D=np.stack([spsolve((M+K+1e-6*sp.eye(n)).tocsc(),rhs[:,q]) for q in range(3)],1); X=V0+D; e=np.linalg.norm(X-V1,axis=1); print(nm,th,folds(X),'いまとの差 最大%.2f'%e.max(),'付着部のずれ 肝%.2f 胃%.2f'%(np.linalg.norm(D-DL[il],axis=1)[dl<.1].max() if (dl<.1).any() else 0,np.linalg.norm(D-DS[is_],axis=1)[ds<.1].max() if (ds<.1).any() else 0))
