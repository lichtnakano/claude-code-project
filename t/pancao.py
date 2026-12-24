"""膵臓の暗い筋の原因：遮るものを1つずつ外して、暗い点の陰がどう変わるか"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, numpy as np
B=ROOT; sys.argv=['x','2']
src=open(B+'aoall.py',encoding='utf-8').read().split("trees, out = {}, {}")[0]; exec(src)
V,F=mesh('panc'); a=np.load(B+'aoall2.npz')['panc']; from scipy.spatial import cKDTree
d,i=cKDTree(V).query(V,k=40); md=np.median(a[i],1); sel=np.where((a<md-.2)&(V[:,1]>2.5))[0]; print('頂点',len(V),'暗い点',len(sel),'範囲',V[sel].min(0).round(1),V[sel].max(0).round(1),'面の種類 自分自身の折れを含む')
vn=normals(V,F); S=V[sel][:200]
def aosel(tr):
    G=np.zeros(len(S)); n=64; ii=np.arange(n)+.5; ph=np.pi*(1+5**.5)*ii; ct,s=np.sqrt(1-ii/n),np.sqrt(ii/n); L=np.stack([s*np.cos(ph),s*np.sin(ph),ct],1); N=vn[sel][:200]
    t1=np.cross(N,np.where(np.abs(N[:,1:2])<.9,np.array([[0,1.,0]]),np.array([[1.,0,0]]))); t1/=np.linalg.norm(t1,axis=1)[:,None]; t2=np.cross(N,t1); D=np.einsum('kj,vji->vki',L,np.stack([t1,t2,N],1))
    for j in range(len(S)):
        h=0
        for q in D[j]:
            x=tr.ray_cast(Vector(S[j]+N[j]*.04),Vector(q),3.0)[3]; h+=1 if x is None else x/3
        G[j]=h/n
    return G
print('全部 %.2f'%aosel(bvh(RO)).mean())
for k in RO:
    if np.linalg.norm(cKDTree(mesh(k)[0]).query(S)[0].min())<3: print(' -',k,'%.2f'%aosel(bvh([q for q in RO if q!=k])).mean())
