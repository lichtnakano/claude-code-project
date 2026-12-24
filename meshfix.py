"""0.01cm 刻みへ丸めた面で折り返したり潰れたりした小さな三角形を、頂点を隣の頂点の平均へ寄せて開く（つながりと頂点の順番は変えない）"""
import numpy as np
def quality(V,F):
    a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; n=np.cross(b-a,c-a); A=np.linalg.norm(n,axis=1)/2; u=n/np.maximum(2*A[:,None],1e-12)
    L=np.stack([np.linalg.norm(b-a,axis=1),np.linalg.norm(c-b,axis=1),np.linalg.norm(a-c,axis=1)],1); return u,A,2*A/np.maximum(L.max(1),1e-9),L.max(1)
def topo(F,n):
    E=np.sort(np.concatenate([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),axis=1); T=np.tile(np.arange(len(F)),3); o=np.lexsort((E[:,1],E[:,0])); E,T=E[o],T[o]
    s=np.flatnonzero(np.r_[True,(E[1:]!=E[:-1]).any(1)]); cnt=np.diff(np.r_[s,len(E)]); two=s[cnt==2]; pair=np.stack([T[two],T[two+1]],1); fix=np.zeros(n,bool); fix[E[s[cnt!=2]].ravel()]=True; return E[s],pair,fix
def dihedral(u,pair,m):
    v=np.degrees(np.arccos(np.clip((u[pair[:,0]]*u[pair[:,1]]).sum(1),-1,1))); d=np.zeros(m); np.maximum.at(d,pair[:,0],v); np.maximum.at(d,pair[:,1],v); return d
def unfold(V,F,it=80,hmin=.012,ang=70,w=.5,near=None):
    V=np.asarray(V,float).copy(); V0=V.copy(); F=np.asarray(F,int); n=len(V); E,pair,fix=topo(F,n); R=lambda X:np.round(X*100)/100
    def stat(X): u,A,h,L=quality(R(X),F); d=dihedral(u,pair,len(F)); return d,h,A
    d,h,A=stat(V); s0=((d>90).sum(),(d>120).sum(),(h<.01).sum(),(A<1e-7).sum()); deg=np.bincount(E.ravel(),minlength=n)
    for k in range(it):
        d,h,A=stat(V); bad=(d>ang)&(h<.06)|(h<hmin)
        if not bad.any(): break
        q=np.zeros(n,bool); q[F[bad].ravel()]=True; q&=~fix; S=np.zeros((n,3)); np.add.at(S,E[:,0],V[E[:,1]]); np.add.at(S,E[:,1],V[E[:,0]]); V[q]+=w*(S[q]/deg[q,None]-V[q])
    d,h,A=stat(V); mv=np.linalg.norm(V-V0,axis=1); print('折れ・潰れ：90°以上 %d→%d、120°以上 %d→%d、高さ0.01cm未満 %d→%d、面積0 %d→%d'%tuple(x for y in zip(s0,((d>90).sum(),(d>120).sum(),(h<.01).sum(),(A<1e-7).sum())) for x in y),'／動かした頂点 %d 最大 %.3fcm 平均 %.3fcm'%((mv>1e-6).sum(),mv.max(),mv[mv>1e-6].mean() if (mv>1e-6).any() else 0),'反復',k+1); return V
