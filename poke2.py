"""血管の管の上に、まわりを管に囲まれて島のように突き出した面を探す（意図して面の下へ入れた所は島にならない）： poke2.py 状態… """
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,numpy as np,bpy
from mathutils.bvhtree import BVHTree
from mathutils import Vector
from scipy.ndimage import label
B=ROOT
def islands(st,nT=40,dz=.05,far=.3,verbose=True):
    sx=st[0]; M=np.load(B+f'pv_{sx}.npz'); T=np.load(B+f'tube_{st}.npz',allow_pickle=True); trs={}
    if len(st)>1:
        Z=np.load(B+f'pw_{st}.npz'); keep=M['F'][~Z['rm'][M['F']].any(1)]; trs={'窓':BVHTree.FromPolygons(Z['V'].tolist(),Z['F'].tolist()),'土台':BVHTree.FromPolygons(M['V'].tolist(),keep.tolist())}
    else: trs={'土台':BVHTree.FromPolygons(M['V'].tolist(),M['F'].tolist())}
    out=[]
    for k in [str(x) for x in T['keys']]:
        C,r=T[k+'|C'],T[k+'|r']; s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; u=np.arange(0,s[-1],dz)
        if len(u)<6: continue
        P=np.stack([np.interp(u,s,C[:,i]) for i in range(3)],1); R=np.interp(u,s,r); D=np.gradient(P,axis=0); D/=np.linalg.norm(D,axis=1)[:,None]; a=np.cross(D,[.03,.02,1.]); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(D,a); th=np.linspace(0,2*np.pi,nT,endpoint=False)
        H=np.zeros((len(P),nT)); who=np.zeros((len(P),nT),int); X=P[:,None]+R[:,None,None]*(a[:,None]*np.cos(th)[None,:,None]+b[:,None]*np.sin(th)[None,:,None]); N=(X-P[:,None])/R[:,None,None]
        for i in range(len(P)):
            for j in range(nT):
                for w,(nm,tr) in enumerate(trs.items(),1):
                    h=tr.ray_cast(Vector(X[i,j]-N[i,j]*.004),Vector(N[i,j]),far)
                    if h[0] is not None and h[1].dot(Vector(N[i,j]))>0 and h[3]>.006 and (H[i,j]==0 or h[3]<H[i,j]): H[i,j]=h[3]; who[i,j]=w
        G=np.hstack([H>0]*3); L,n=label(G,np.ones((3,3)))
        for q in range(1,n+1):
            ii,jj=np.nonzero(L==q)
            if jj.min()<nT//2 or jj.min()>=nT//2+nT or np.ptp(jj)>nT*.6 or ii.min()==0 or ii.max()==len(P)-1: continue
            ar=(R[ii]*2*np.pi/nT*dz).sum(); j=jj%nT; e=H[ii,j].argmax(); nn=N[ii,j].mean(0)
            if ar<.6: out.append((k,list(trs)[who[ii[e],j[e]]-1],X[ii,j].mean(0),nn,ar,H[ii,j].max(),R[ii].mean()))
    if verbose:
        for o in sorted(out,key=lambda o:-o[4]): print(st,o[0],o[1],'中心',o[2].round(2),'向き',o[3].round(2),'面積 %.3f cm² 高さ %.3f 半径 %.2f'%o[4:])
    return out
if __name__=='__main__':
    for st in sys.argv[1:]: print('==',st); islands(st)
