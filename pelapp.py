"""腹膜垂（S状結腸の脂肪垂）のひな形： python pelapp.py → epi.npz（6種）。小さな脂肪小葉（球）の集まりを、なめらかな和でつないだ葉状の房。根もと（原点）から +x へ伸びる"""
import numpy as np, time
import bpy
from pelsdf import *
from pelao import ao,tree
from skimage.measure import marching_cubes
from pelmesh import reduce
t0=time.time(); rng=np.random.default_rng(21); out={}; h=.055
for k,(L_,W_,T_) in enumerate(((1.4,.40,.34),(1.8,.46,.38),(2.2,.50,.42),(2.6,.52,.42),(1.9,.62,.40),(1.2,.46,.36))):
    # 芯：先の丸い、少し平たい葉。表面に脂肪小葉のゆるい凹凸をのせる
    x_=np.linspace(0,L_-.3,9); u=x_/(L_-.3); wd=W_*np.sin(np.pi*np.clip(.14+.74*u,0,1))**.75; C=[];R=[]
    for xi,ui,wi in zip(x_,u,wd):
        r=.15+.13*np.sin(np.pi*np.clip(.1+.8*ui,0,1)); m=max(1,int(np.ceil(2*max(wi-r,0)/(.8*r)))+1)
        for yi in (np.linspace(-(wi-r),wi-r,m) if wi>r else [0.]): C.append((xi+.05,yi+.14*np.sin(3*ui+k),.10*np.sin(4*ui+1.7*k))); R.append(r)
    nc=len(C); n=int(12+15*L_*W_)
    for i in range(n):
        c0=np.array(C[rng.integers(nc//5,nc)]); r0=.24; e=rng.normal(size=3); e/=np.linalg.norm(e); C.append(tuple(c0+e*[.15,.2,.22])); R.append(rng.uniform(.14,.25))
    C=np.array(C); R=np.array(R); lo=C.min(0)-.5; N_=((C.max(0)+.5-lo)/h).astype(int)+1; G=np.stack(np.meshgrid(*[lo[i]+h*np.arange(N_[i]) for i in range(3)],indexing='ij'),-1); d=np.linalg.norm(G[...,None,:]-C,axis=-1)-R; b=.05; F=-b*np.log(np.exp(-np.clip(d/b,-60,60)).sum(-1))+.03      # 小葉の境目が浅い溝として残る、なめらかな和
    V,T,_,_=marching_cubes(F.astype('f4'),0.,spacing=(h,h,h)); V=V+lo; P,Q,N=reduce(V+[0,0,20],T[:,::-1],520,(L_/2,0,20),50.); P=P-[0,0,20]
    c=P[Q].mean(1); fn=np.cross(P[Q[:,1]]-P[Q[:,0]],P[Q[:,2]]-P[Q[:,0]]); 
    if (np.einsum('ij,ij->i',fn,c-P.mean(0))>0).mean()<.5: Q=Q[:,::-1]; N=-N
    a=ao(P,N,tree([(P,Q)]),R=1.0,n=48,lift=.02); i=np.linalg.norm(P[:,None]-C[nc:],axis=2)-R[nc:]; j=i.argmin(1); q=np.sort(i,axis=1); cre=np.clip((q[:,1]-q[:,0])/.13,0,1)**.7; tone=rng.uniform(-1,1,len(C)-nc)[j]; col=np.array([226,176,92])*(1+.06*tone[:,None])+np.array([6,10,22])*tone[:,None]; col=col*(.74+.26*cre[:,None]); col=col*(1-.25*np.clip(1-P[:,:1]/.35,0,1)); out|={f'{k}V':P,f'{k}F':Q,f'{k}N':N,f'{k}C':np.clip(col,0,255),f'{k}ao':a}; print(k,len(P),len(Q),'長さ',P[:,0].max().round(2),'AO',np.median(a).round(2))
np.savez(B+'epi.npz',**out); print('%.1fs'%(time.time()-t0))
