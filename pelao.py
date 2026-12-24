"""骨盤の面の陰（AO）：python pelao.py 面.npz [--extra a.npz,b.npz] → 同じファイルに ao を書き足す
   遮るもの：その面自身＋動かない臓器（下行結腸・上行結腸）。頂点を間引かず、余弦重みの半球へ 48 本"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,time,numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
B=ROOT; sys.path.insert(0,B); import geo
def ao(V,N,tr,R=3.0,n=48,lift=.05):
    i=np.arange(n)+.5; ph=np.pi*(1+5**.5)*i; ct,s=np.sqrt(1-i/n),np.sqrt(i/n); L=np.stack([s*np.cos(ph),s*np.sin(ph),ct],1)
    t1=np.cross(N,np.where(np.abs(N[:,1:2])<.9,[[0,1.,0]],[[1.,0,0]])); t1/=np.linalg.norm(t1,axis=1)[:,None]; t2=np.cross(N,t1); D=np.einsum('kj,vji->vki',L,np.stack([t1,t2,N],1)); O=V+N*lift; out=np.zeros(len(V)); rc=tr.ray_cast
    for j in range(len(V)):
        o=Vector(O[j]); h=0.
        for d in D[j]: x=rc(o,Vector(d),R)[3]; h+=1. if x is None else x/R
        out[j]=h/n
    return out
def tree(L):
    V=[];F=[];n=0
    for v,f in L: V.append(v); F.append(np.asarray(f)+n); n+=len(v)
    return BVHTree.FromPolygons(np.vstack(V).tolist(),np.vstack(F).tolist())
if __name__=='__main__':
    t0=time.time(); f=sys.argv[1]; D=dict(np.load(B+f)); ex=[(D['V'],D['F'])]
    for q in ('colA','colD'):
        v,t=geo.P(q),geo.I(q); ex.append((v,t[v[t][:,:,2].mean(1)<6.6] if q=='colD' else t))
    D['ao']=ao(D['V'],D['N'],tree(ex)); print(f,'AO 中央 %.2f 下位10%% %.2f  %.1fs'%(np.median(D['ao']),np.quantile(D['ao'],.1),time.time()-t0))
    for k in '12':                                          # 子宮を動かした形：動く所のまわりだけ計算し直す
        if 'V'+k not in D: continue
        v=D['V'+k]; m=np.linalg.norm(v-D['V'],axis=1)>.02; from_=np.where(m)[0]
        from scipy.spatial import cKDTree
        near=np.where(cKDTree(np.vstack([v[m],D['V'][m]])).query(D['V'],distance_upper_bound=2.2)[0]<2.2)[0]; a=D['ao'].copy(); a[near]=ao(v[near],D['N'+k][near],tree([(v,D['F'])]+ex[1:])); D['ao'+k]=a; print('  形',k,'計算し直した点',len(near),'%.1fs'%(time.time()-t0))
    # 頭側の縁：となりの V16 の腹壁・後腹膜には陰を焼き込んでいないので、縁へ向けて陰を消し、境目に明るさの段を作らない
    t=np.clip((D['V'][:,2]-.9)/3.4,0,1); w=t*t*(3-2*t)
    for k in('ao','ao1','ao2'):
        if k in D: D[k]=1-(1-D[k])*w
    np.savez(B+f,**D)
