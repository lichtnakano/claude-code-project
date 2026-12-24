"""骨盤の作り直し（4）等値面 → 間引き： python pelmesh.py m|f 頂点数 R0"""
import sys,time,pickle,numpy as np
import bpy                                                   # bpy は先に読む
from pelsdf import *
from skimage.measure import marching_cubes
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
def comps(T,n): A=coo_matrix((np.ones(len(T)*3),(T.ravel(),np.roll(T,1,1).ravel())),shape=(n,n)); return connected_components(A,False)[1]
def compact(V,T): u=np.unique(T); mp=-np.ones(len(V),int); mp[u]=np.arange(len(u)); return V[u],mp[T],u
def iso(F):                                                 # 等値面 → いちばん大きい続きだけ → 向きをそろえる → なめらかに
    V,T,_,_=marching_cubes(F,0.,spacing=(H,H,H)); V=V+LO; l=comps(T,len(V)); big=np.bincount(l).argmax(); T=T[l[T[:,0]]==big]; V,T,_=compact(V,T); n=len(V)
    fn=np.cross(V[T[:,1]]-V[T[:,0]],V[T[:,2]]-V[T[:,0]]); c=V[T].mean(1); g=np.stack([samp(F,c+np.eye(3)[i]*.1)-samp(F,c-np.eye(3)[i]*.1) for i in range(3)],1)
    if (np.einsum('ij,ij->i',fn,g)>0).mean()<.5: T=T[:,::-1]
    e=np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]); W=coo_matrix((np.ones(len(e)*2),(np.r_[e[:,0],e[:,1]],np.r_[e[:,1],e[:,0]])),shape=(n,n)).tocsr(); W.data[:]=1; deg=np.asarray(W.sum(1)).ravel(); edge=V[:,2]<LO[2]+.01
    for k in range(5):
        for lam in(.5,-.52): d=(W@V)/deg[:,None]-V; d[edge]=0; V=V+lam*d
    return V,T
def reduce(V,T,NT,C0,R0):                                   # 中心 C0 から離れるほど縮めた空間で間引き、もとへ戻す（中心の近くほど細かい三角形が残る）
    C0=np.asarray(C0,float); d=V-C0; r=np.linalg.norm(d,axis=1)[:,None]; WV=d/np.maximum(r,1e-6)*R0*np.log1p(r/R0)
    me=bpy.data.meshes.new('p'); me.from_pydata(WV.tolist(),[],T.tolist()); me.update(); ob=bpy.data.objects.new('p',me); bpy.context.scene.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; ob.select_set(True)
    md=ob.modifiers.new('d','DECIMATE'); md.ratio=min(1,2*NT/len(T)); bpy.ops.object.modifier_apply(modifier='d'); me=ob.data; me.calc_loop_triangles()
    P=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); Q=np.empty(len(me.loop_triangles)*3,'i4'); me.loop_triangles.foreach_get('vertices',Q); Q=Q.reshape(-1,3); bpy.data.objects.remove(ob)
    r=np.linalg.norm(P,axis=1)[:,None]; P=C0+P/np.maximum(r,1e-6)*R0*np.expm1(r/R0); a=np.linalg.norm(np.cross(P[Q[:,1]]-P[Q[:,0]],P[Q[:,2]]-P[Q[:,0]]),axis=1); Q=Q[a>1e-7]; P[P[:,2]<LO[2]+.03,2]=LO[2]
    fn=np.cross(P[Q[:,1]]-P[Q[:,0]],P[Q[:,2]]-P[Q[:,0]]); vn=np.zeros_like(P); [np.add.at(vn,Q[:,k],fn) for k in range(3)]; vn/=np.maximum(np.linalg.norm(vn,axis=1),1e-9)[:,None]; return P,Q,vn
def fnormal(F,V,N):                                         # 面の法線は場の勾配から（合わない所は三角形から）
    g=np.stack([samp(F,V+np.eye(3)[i]*.12)-samp(F,V-np.eye(3)[i]*.12) for i in range(3)],1); g/=np.maximum(np.linalg.norm(g,axis=1),1e-6)[:,None]; q=(g*N).sum(1); M=np.where((q>.6)[:,None],g,N); e=V[:,2]<LO[2]+.05; M[e]=N[e]; return M
if __name__=='__main__':
    SEX=sys.argv[1]; NT=int(sys.argv[2]); R0=float(sys.argv[3]); t0=time.time()
    V,T=iso(np.load(B+f'fld_{SEX}.npz')['F']); print('MC',len(V),'%.1fs'%(time.time()-t0)); P,Q,vn=reduce(V,T,NT,(0,.5,15.),R0)
    E_=np.linalg.norm(P[Q]-P[np.roll(Q,1,1)],axis=2).max(1); ip=(P[Q[:,0],2]>9)&(np.abs(P[Q[:,0],0])<5.5)&(P[Q[:,0],1]<5.5); print('間引き後',len(P),len(Q),'辺 骨盤内 中央 %.2f 95%% %.2f／ほか 中央 %.2f 95%% %.2f 最大 %.2f'%(np.median(E_[ip]),np.quantile(E_[ip],.95),np.median(E_[~ip]),np.quantile(E_[~ip],.95),E_.max()),'縁の点',(P[:,2]<LO[2]+.02).sum(),'%.1fs'%(time.time()-t0))
    # 頭側の縁は V16 の腹壁・後腹膜と 0.5 cm ほど重なる。重なる所だけ 0.05 cm 奥へずらし、2枚の面が交互に見えるのを防ぐ
    t=np.clip((1.7-P[:,2])/.6,0,1); o=vn.copy(); o[:,2]=0; P=P-o*(.05*t*t*(3-2*t))[:,None]
    np.savez(B+f'pv_{SEX}_raw.npz',V=P,F=Q,N=vn)
