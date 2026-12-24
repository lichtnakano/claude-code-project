"""鼠径部の三角（triangle of doom・triangle of pain・Hesselbach三角）の重ね表示（作図）： python pelover.py → over_m.npz（左右）と over_mt.npz（腹膜前腔、右）
   2本の縁の曲線のあいだに格子を張り、面へ寄せて少し浮かせる"""
import numpy as np, json
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pelsdf import *
from pelwtube import mesh
NAMES={'doom':('triangle of doom（精管と精巣動静脈の間：外腸骨動静脈が通る）','Triangle of doom',0x4f86e8),'pain':('triangle of pain（精巣動静脈と腸恥靱帯の間：神経が通る）','Triangle of pain',0xe8c33a),'hess':('Hesselbach三角（下腹壁動静脈・腹直筋外縁・鼠径靱帯の間）','Hesselbach triangle (inguinal triangle)',0x5cc98a)}
W_=lambda x,z,o=0.:(x,float(wallY(np.array([x]),np.array([z]))[0])+o,z)
def res(C,n,a=0.,b=1.): C=np.asarray(C,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; u=np.linspace(a,b,n)*s[-1]; return np.stack([np.interp(u,s,C[:,i]) for i in range(3)],1)
def cut(C,L): s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; return C[s<=L]
def fan(tr,A,B,nu=30,nv=20,off=.07,free=None): # free：頂点の近くで面へ寄せない割合（u）
    a,b=res(A,nu),res(B,nu); v=np.linspace(0,1,nv)[None,:,None]; P=a[:,None]*(1-v)+b[:,None]*v; Q=np.empty_like(P)
    for i in range(nu):
        for j in range(nv): c,n,_,_=tr.find_nearest(Vector(P[i,j])); w=1. if free is None else float(sm(free[0],free[1],i/(nu-1))); Q[i,j]=np.array(c)*w+P[i,j]*(1-w)+np.array(n)*off
    for _ in range(3): R=Q.copy(); R[1:-1,1:-1]=.5*Q[1:-1,1:-1]+.125*(Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:]); Q=R
    return Q
def seg2(p,A,B_):                                           # 2次元：点から折れ線（各線分）までの距離
    d=B_-A; t=np.clip(((p[:,None]-A)*d).sum(-1)/np.maximum((d*d).sum(-1),1e-9),0,1); return np.linalg.norm(p[:,None]-A-d*t[...,None],axis=-1).min(1)
def rim(Q): return np.vstack([Q[:,0],Q[-1,1:],Q[-2::-1,-1]])
def drape(M,Q,off=.02,R0=.75):                                     # 腹膜の三角形をそのまま使い、縁からの距離（内側が正、cm）を頂点に持たせる
    from matplotlib.path import Path; from scipy.spatial import cKDTree
    V,F=M['V'],M['F']; fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); a=np.linalg.norm(fn,axis=1); fn=fn/np.maximum(a,1e-9)[:,None]; P=Q.reshape(-1,3); near=cKDTree(P).query(V)[0]<R0; f=near[F].all(1)
    k=cKDTree(V[F].mean(1)[f]).query(P)[1]; d=fn[f][k].mean(0); d/=np.linalg.norm(d); f&=(fn@d)>-.12; F=F[f]; u,inv=np.unique(F,return_inverse=True); F=inv.reshape(-1,3); N=M['N'][u]; X=V[u]
    for _ in range(1):                                      # 1回だけ細かく分ける（縁の距離の補間をなめらかにする）
        e=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); ue,ie=np.unique(e,axis=0,return_inverse=True); ie=ie.reshape(-1); n=len(X); m=n+ie.reshape(3,-1); X=np.vstack([X,X[ue].mean(1)]); N=np.vstack([N,N[ue].mean(1)]); F=np.vstack([np.stack([F[:,0],m[0],m[2]],1),np.stack([m[0],F[:,1],m[1]],1),np.stack([m[2],m[1],F[:,2]],1),np.stack([m[0],m[1],m[2]],1)])
    e1=np.cross(d,[0,0,1.]); e1/=np.linalg.norm(e1); e2=np.cross(d,e1); E=np.stack([e1,e2],1); R=rim(Q)@E; x=X@E; s_=seg2(x,R,np.roll(R,-1,0))*np.where(Path(R).contains_points(x),1,-1)
    F=F[(s_[F]>-.01).any(1)]
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc_              # 離れた小片は捨て、いちばん大きいひと続きだけを残す
    l=cc_(coo_matrix((np.ones(len(F)*2),(np.r_[F[:,0],F[:,1]],np.r_[F[:,1],F[:,2]])),shape=(len(X),)*2),directed=False)[1]; F=F[l[F[:,0]]==np.bincount(l[F[:,0]]).argmax()]
    u,inv=np.unique(F,return_inverse=True); N=N[u]/np.linalg.norm(N[u],axis=1)[:,None]; return X[u]+N*off,inv.reshape(-1,3),s_[u]
def sheet(Q):                                               # 宙に張った格子：縁からの距離は格子の上で測る
    nu,nv=Q.shape[:2]; i=np.arange(nu*nv).reshape(nu,nv); F=np.vstack([np.stack([i[:-1,:-1],i[1:,:-1],i[:-1,1:]],-1).reshape(-1,3),np.stack([i[:-1,1:],i[1:,:-1],i[1:,1:]],-1).reshape(-1,3)]); R=rim(Q); X=Q.reshape(-1,3); A,B_=R,np.roll(R,-1,0); d=B_-A; t=np.clip(((X[:,None]-A)*d).sum(-1)/np.maximum((d*d).sum(-1),1e-9),0,1); return X,F,np.linalg.norm(X[:,None]-A-d*t[...,None],axis=-1).min(1)
def save(name,L): np.savez(B+f'over_{name}.npz',keys=np.array(list(L)),**{f'{k}|{q}':v for k,t in L.items() for q,v in zip('VFS',t)}); print('三角',name,{k:(len(t[0]),len(t[1])) for k,t in L.items()})
if __name__=='__main__':
    M=np.load(B+'pv_m.npz'); tr=BVHTree.FromPolygons(M['V'].tolist(),M['F'].tolist()); out={}
    T0=np.load(B+'tube_m.npz')                                       # 縁は、描いた精管・精巣静脈の中心線そのものを使う
    for s in(1,-1):
        S='L' if s>0 else 'R'; m=np.array([s,1,1.]); vas=T0[f'vas{S}|C']*m; gon=T0[f'tesV{S}|C'][::-1]*m; tract=curve([tuple(gon[0]),(6.6,4.85,14.25),(7.6,4.75,13.45),(8.6,4.7,12.5),(9.5,4.8,11.6)]); hA=np.array([W_(3.0,10.9),W_(2.95,12.3),W_(2.85,13.8),W_(2.75,15.3),W_(2.7,16.3)]); hB=np.array([W_(3.75,10.6),W_(4.1,11.8),W_(4.45,13.0),W_(4.75,14.1),W_(4.95,15.1)])
        out['doom'+S]=drape(M,fan(tr,cut(vas,3.6)*m,cut(gon,4.6)*m),R0=1.35); out['pain'+S]=drape(M,fan(tr,cut(gon,4.6)*m,cut(tract,4.6)*m)); out['hess'+S]=drape(M,fan(tr,hA*m,hB*m))
    save('m',out)
    Z=np.load(B+'pw_mt.npz'); T=np.load(B+'tube_mt.npz'); keep=M['F'][~Z['rm'][M['F']].any(1)]; V=[Z['V'],M['V']]; F=[Z['F'],keep+len(Z['V'])]; n=len(Z['V'])+len(M['V'])
    for k in('xiaR','xivR'): v,f=mesh(T[k+'|C'],T[k+'|r']); V.append(v); F.append(f+n); n+=len(v)
    tr=BVHTree.FromPolygons(np.vstack(V).tolist(),np.vstack(F).tolist()); out={}; m=np.array([-1,1,1.]); cord=T['xtvR|C'][::-1]; vd=T['xvdR|C']; ie=T['xeaR|C'][::-1]
    lo=.35; tract=np.array([W_(5.9,14.95,.2),W_(6.6,14.45,.25),W_(7.6,13.45,.25),W_(8.7,12.3,.25),W_(9.4,11.55,.25)])*m; hA=np.array([W_(2.95,11.3,.3),W_(2.9,12.6,.3),W_(2.8,14.0,.3),W_(2.65,15.6,.3),W_(2.5,17.0,.3)])*m
    s_=np.linalg.norm(np.diff(ie,axis=0),axis=1).cumsum(); i0=np.argmin(np.abs(ie[:,2]-11.0)); i1=np.argmin(np.abs(ie[:,2]-15.6)); 
    out['doomR']=fan(tr,cut(vd,4.6),cut(cord,5.0),free=(.05,.35)); out['painR']=fan(tr,cut(cord,5.0),tract,free=(.05,.35)); out['hessR']=fan(tr,hA,ie[min(i0,i1):max(i0,i1)+1])
    save('mt',{k:sheet(v) for k,v in out.items()})
