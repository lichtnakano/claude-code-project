"""視野を展開した形のうち、もとの面と変わる所だけを切り出す： python pelpatch.py 性別 変化 頂点数 中心x,y,z R0 → pw_<名前>.npz
   もとの面（pv_<性別>.npz）で外す三角形は rm（頂点ごと）、残す表在血管の点は vk。境目の帯は両方の面が重なり、同じ等値面なので継ぎ目は見えない"""
import sys,os,time,pickle,numpy as np
import bpy
from pelsdf import *
from pelmesh import iso,reduce,comps,compact,fnormal
from pelcol import colour,kind,smooth,KEYS
from pelao import ao,tree
import geo
from scipy.spatial import cKDTree
SEX,VAR,NV=sys.argv[1],sys.argv[2],int(sys.argv[3]); C0=np.array([float(q) for q in sys.argv[4].split(',')]); R0=float(sys.argv[5]); NAME=SEX+VAR; t0=time.time()
F0,F1=np.load(B+f'fld_{SEX}.npz')['F'],np.load(B+f'fld_{NAME}.npz')['F']; ch=(np.abs(F1-F0)>.02)&(np.minimum(np.abs(F0),np.abs(F1))<.45)
from scipy.ndimage import label
lb,k=label(ch); sz=np.bincount(lb.ravel()); ch&=sz[lb]>60; DD=(distance_transform_edt(~ch)*H).astype('f4')
V,T=iso(F1); d=samp(DD,V); T=T[(d[T]<1.3).all(1)]; V,T,_=compact(V,T); l=comps(T,len(V)); c=np.bincount(l[T[:,0]]); T=T[c[l[T[:,0]]]>8]; V,T,_=compact(V,T); print('切り出し',len(V),'%.1fs'%(time.time()-t0))
P,Q,N=reduce(V,T,NV,C0,R0)
def unfold(P,Q,c=-.05,it=10):                               # 間引きで折れ重なった所（となりの面と 90° を超えて折れる辺）だけを、まわりの点へならす。切り口の縁は動かさない
    P=P.astype(float).copy(); e=np.vstack([Q[:,[0,1]],Q[:,[1,2]],Q[:,[2,0]]]); f=np.tile(np.arange(len(Q)),3); e=np.sort(e,1); o=np.lexsort((e[:,1],e[:,0])); e,f=e[o],f[o]; same=(e[1:]==e[:-1]).all(1); i=np.where(same)[0]; E,A,B_=e[i],f[i],f[i+1]
    single=np.ones(len(e),bool); single[i]=False; single[i+1]=False; fix=np.zeros(len(P),bool); fix[e[single].ravel()]=True; dg=np.bincount(E.ravel(),minlength=len(P)).astype(float); n0=0
    for k in range(it):
        n=np.cross(P[Q[:,1]]-P[Q[:,0]],P[Q[:,2]]-P[Q[:,0]]); n/=np.maximum(np.linalg.norm(n,axis=1),1e-9)[:,None]; bad=(n[A]*n[B_]).sum(1)<c; n0=n0 or int(bad.sum()); w=np.zeros(len(P)); w[E[bad].ravel()]=1.
        if not bad.any(): break
        for _ in range(1): m=np.zeros(len(P)); np.maximum.at(m,E[:,0],w[E[:,1]]); np.maximum.at(m,E[:,1],w[E[:,0]]); w=np.maximum(w,.5*m)
        w[fix]=0; s=np.zeros_like(P); np.add.at(s,E[:,0],P[E[:,1]]); np.add.at(s,E[:,1],P[E[:,0]]); s/=np.maximum(dg,1)[:,None]; P+=(s-P)*(.55*w)[:,None]
    print('折れ重なり',n0,'→',int(bad.sum())); return P.astype('f4')
P=unfold(P,Q); N=fnormal(F1,P,N); parts=pickle.load(open(B+f'parts_{NAME}.pkl','rb')); C,L=colour(P,N,SEX,parts,NAME); K=smooth(kind(P,N,L,None),Q,len(P)); from pelcol import KEYS as KY_; dk=np.isin(L,[KY_.index('drng')]).astype(float)[:,None]; K=K*(1-smooth(dk,Q,len(P)))*(1-dk)
E_=np.linalg.norm(P[Q]-P[np.roll(Q,1,1)],axis=2).max(1); print('間引き後',len(P),len(Q),'辺 中央 %.2f 95%% %.2f 最大 %.2f'%(np.median(E_),np.quantile(E_,.95),E_.max()))
M=np.load(B+f'pv_{SEX}.npz'); rm=samp(DD,M["V"])<.25; keep=M['F'][~rm[M['F']].any(1)]; ex=[(P,Q),(M['V'],keep)]+[(geo.P(q),geo.I(q)) for q in('colA',)]

if os.path.exists(B+f'pelwtube_{VAR}.py'): import pelwtube; ex+=pelwtube.run(NAME,(np.vstack([P,M['V']]),np.vstack([Q,keep+len(P)])),(M['V'],M['F']))      # 出てくる血管・神経（陰にも効かせる）
tr=tree(ex); a=ao(P,N,tr); dm=samp(DD,M['V']); j=np.where(~rm&(dm<2.6))[0]; aj=ao(M['V'][j],M['N'][j],tr); w=sm(1.6,2.6,dm[j]); aj=aj*(1-w)+M['ao'][j]*w; ok=np.abs(aj-M['ao'][j])>.03; j,aj=j[ok],aj[ok]; print('もとの面の陰を直す点',len(j))
ve=np.load(B+f'ves_{SEX}.npz'); vk=samp(DD,ve["P"])>.24
np.savez(B+f'pw_{NAME}.npz',V=P,F=Q,N=N,C=C,L=L,K=K,ao=a,rm=rm,vk=vk,ji=j,ja=aj); u,n=np.unique(L,return_counts=True); print(NAME,'頂点',len(P),'外す三角形',len(M['F'])-len(keep),'消す血管の点',int((~vk).sum()),'/',len(vk),'%.1fs'%(time.time()-t0),{KEYS[k]:int(v) for k,v in zip(u,n)})
