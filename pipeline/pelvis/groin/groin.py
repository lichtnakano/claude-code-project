"""右の鼠径部の壁：場 fld_mg.npz → 窓のまわりだけを切り出し、間引き、色・陰・質感を付ける → groin.npz、管は tube_mg.npz"""
import sys,os,time,pickle,numpy as np
import bpy
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pelsdf import *
from pelmesh import iso,reduce,comps,compact,fnormal
from pelcol import colour,kind,smooth,KEYS
from pelao import ao,tree
import geo, pelwtube
t0=time.time(); NV=int(sys.argv[1]) if len(sys.argv)>1 else 12000; C0=np.array([-6.,3.,12.5]); R0=6.; NAME='mg'
F0,F1=np.load(B+'fld_m.npz')['F'],np.load(B+'fld_mg.npz')['F']; W_=pickle.load(open(B+'win_mg.pkl','rb')); G=W_['G'].astype('f4')
V,T=iso(F1); g=samp(G,V); f0=samp(F0,V); ok=(g>-1.0)&(f0<-.04)&(f0>-4.6)&(V[:,0]<.2); T=T[ok[T].all(1)]; V,T,_=compact(V,T); l=comps(T,len(V)); c=np.bincount(l[T[:,0]]); T=T[l[T[:,0]]==c.argmax()]; V,T,_=compact(V,T); print('切り出し',len(V),'%.1fs'%(time.time()-t0))
P,Q,N=reduce(V,T,NV,C0,R0); N=fnormal(F1,P,N); parts=pickle.load(open(B+f'parts_{NAME}.pkl','rb')); C,L=colour(P,N,'m',parts,NAME); K=smooth(kind(P,N,L,None),Q,len(P)); dk=np.isin(L,[KEYS.index('drng')]).astype(float)[:,None]; K=K*(1-smooth(dk,Q,len(P)))*(1-dk)
EX=pickle.load(open(B+'extra_mg.pkl','rb')); RU,RP,RR=EX['ring_u'],EX['ring_p'],EX['ring_r']; dd_=np.linalg.norm(P[:,None]-RP[None],axis=2)-RR; j_=dd_.argmin(1); uu=RU[j_]; near_=dd_.min(1); f0=samp(F0,P); inside=(near_<.16)&(uu>.05)&(f0<-.3)
from pelcol import lin,srgb,hx
t_=np.clip((uu-.55)/1.5,0,1)[:,None]; tone=(lin(hx(0xa8584c))*(1-t_)+lin(hx(0x3a1613))*t_); w_=(sm(.16,.02,near_)*sm(.15,.5,uu)*sm(-.25,-.5,f0))[:,None]; C=srgb(lin(np.clip(C,0,255))*(1-w_)+tone*w_); L=np.where((w_[:,0]>.5)&(uu>.35),KEYS.index('drng'),np.where(L==KEYS.index('drng'),KEYS.index('tfas'),L)).astype('u1'); K=K*(1-w_)   # 孔の内側：奥ほど暗い、腹横筋膜と精索の脂肪の色
E_=np.linalg.norm(P[Q]-P[np.roll(Q,1,1)],axis=2).max(1); print('間引き後',len(P),len(Q),'辺 中央 %.2f 95%% %.2f 最大 %.2f'%(np.median(E_),np.quantile(E_,.95),E_.max()),'%.1fs'%(time.time()-t0))
M=np.load(B+'pv_m.npz'); gm=samp(G,M['V']); keep=M['F'][~(gm[M['F']]>.05).any(1)]
tubes=pelwtube.run(NAME,(P,Q),(M['V'],M['F'])) if os.path.exists(B+'pelwtube_g.py') else []
tr=tree([(P,Q),(M['V'],keep)]+tubes); a=ao(P,N,tr,R=2.4,n=40); print('陰 中央 %.2f 下位10%% %.2f'%(np.median(a),np.quantile(a,.1)),'%.1fs'%(time.time()-t0))
d=samp(F0,P); u,n=np.unique(L,return_counts=True); print({KEYS[k]:(int(v),round(float(np.median(-d[L==k])),2)) for k,v in zip(u,n)})
np.savez(B+'groin.npz',V=P,F=Q,N=N,C=C,L=L,K=K,ao=a,g=samp(G,P),d=d,keys=np.array(KEYS)); print('%.1fs'%(time.time()-t0))
