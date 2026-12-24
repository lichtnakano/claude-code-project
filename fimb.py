"""卵管采（作図）： 卵管の先が漏斗状に広がり、縁が深く切れ込んで波打つ房になる → fimb_f.npz
   3枚の漏斗（外・中・内）を重ねる。どれも縁の長さを房ごとに変え、縁ほど大きく波打たせる"""
import numpy as np
from pelsdf import *
import sys,pickle; NAME=sys.argv[1] if len(sys.argv)>1 else 'f'; X_=pickle.load(open(B+f'extra_{NAME}.pkl','rb'))
rng=np.random.default_rng(11); out={}; NT,NR=104,11
for s in(1,-1):
    t=X_['tube'+('L' if s>0 else 'R')]; e=t[-1]; d=t[-1]-t[-9]; d/=np.linalg.norm(d); a=np.cross(d,[0,1,.2]); a/=np.linalg.norm(a); b=np.cross(d,a); V=[];F=[];C=[];AO=[];n=0
    for R,L,r0,m,z0 in((.62,.50,.33,11,-.10),(.44,.62,.24,9,-.08),(.24,.60,.14,6,-.05)):
        th=np.arange(NT)/NT*2*np.pi; ed=np.sort((np.arange(m)+rng.uniform(-.28,.28,m))/m)*2*np.pi; k=np.searchsorted(ed,th)%m; lo=ed[(k-1)%m]; hi=ed[k]; w=(hi-lo)%(2*np.pi); f=((th-lo)%(2*np.pi))/w         # 房の番号と、房の中の位置（0–1）
        la=rng.uniform(.72,1.18,m)[k]; pet=np.clip(np.sin(np.pi*f),0,1)**.42; le=la*(.42+.58*pet); p1,p2=rng.uniform(0,6,2); tw=rng.uniform(-.5,.5,m)[k]
        for i in range(NR):
            u=i/(NR-1); r=r0+R*le*(.25*u+.75*u**1.7)-.10*la*max(0,u-.75)*2; ax=z0+L*le*(u-.22*u*u)+u*u*(.085*np.sin(2*np.pi*f*1.5+p1+k*1.7)+.05*np.sin(th*17+p2))*(.4+.6*pet)+.16*u*u*tw*(f-.5)
            rd=a[None]*np.cos(th)[:,None]+b[None]*np.sin(th)[:,None]; tn=np.cross(d,rd); q=e+d*ax[:,None]+rd*r[:,None]+tn*(.05*u*u*np.sin(th*13+p1))[:,None]+np.array([0,-.10,0])*u*u; V.append(q)
            g=np.clip(.35*(1-pet)+.25*(1-u),0,1)[:,None]; C.append(np.array([206,104,96])*(1-g)+np.array([150,48,48])*g+np.array([14,16,14])*u*pet[:,None]); AO.append(np.clip(.45+.55*u,0,1)*(.72+.28*pet))
        for i in range(NR-1):
            for j in range(NT): p,o,c_,d_=n+i*NT+j,n+i*NT+(j+1)%NT,n+(i+1)*NT+j,n+(i+1)*NT+(j+1)%NT; F+=[(p,c_,o),(o,c_,d_)]
        n+=NT*NR
    V=np.vstack(V); F=np.array(F); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,i],fn) for i in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
    S='L' if s>0 else 'R'; out|={S+'V':V,S+'F':F,S+'N':N,S+'C':np.vstack(C),S+'e':e,S+'ao':np.concatenate(AO)}; print(S,len(V),'端',e.round(2),'向き',d.round(2))
np.savez(B+f'fimb_{NAME}.npz',**out)
