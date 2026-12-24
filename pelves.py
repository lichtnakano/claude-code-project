"""骨盤の腹膜の表在血管：面の上で枝を伸ばす（space colonization）。 python pelves.py m|f → ves_<性別>.npz
   根（太い側）から、領域にまいた目標点へ向かって枝を伸ばし、一歩ごとに面（符号つき距離 0）へ寄せる。太さは末梢から Murray の法則で決める"""
import sys,time,numpy as np
from pelsdf import *
from pelcol import KEYS
from scipy.spatial import cKDTree
SEX=sys.argv[1]; t0=time.time(); D=np.load(B+f'pv_{SEX}.npz'); V,Fc,L=D['V'],D['F'],np.array(KEYS)[D['L']]; F=np.load(B+f'fld_{SEX}.npz')['F']; FL_=F
rng=np.random.default_rng(11)
def grad(P,e=.12): g=np.stack([samp(F,P+np.eye(3)[i]*e)-samp(F,P-np.eye(3)[i]*e) for i in range(3)],1)/(2*e); return g/np.maximum(np.linalg.norm(g,axis=1),.25)[:,None]
def proj(P,it=3):
    for _ in range(it): P=P-(samp(F,P)*.85).clip(-.3,.3)[:,None]*grad(P)
    return P
c=V[Fc].mean(1); ar=.5*np.linalg.norm(np.cross(V[Fc[:,1]]-V[Fc[:,0]],V[Fc[:,2]]-V[Fc[:,0]]),axis=1); fl=L[Fc[:,0]]
def grow(mask,roots,n,kind,di=1.7,dk=.2,step=.13,rmax=.05,r0=.011,it=260,wob=.35):
    """mask：領域（三角形）、roots：根の点、n：目標点の数、kind：0 動脈 1 静脈"""
    i=np.where(mask)[0]; p=ar[i]/ar[i].sum(); j=i[rng.choice(len(i),n,p=p)]; u=rng.random((n,2)); u=np.where(u.sum(1)[:,None]>1,1-u,u); A=V[Fc[j,0]]+(V[Fc[j,1]]-V[Fc[j,0]])*u[:,:1]+(V[Fc[j,2]]-V[Fc[j,0]])*u[:,1:]
    X=[*proj(np.asarray(roots,float))]; par=[-1]*len(X); live=np.ones(len(A),bool)
    for _ in range(it):
        if not live.any(): break
        XA=np.array(X); d,k=cKDTree(XA).query(A[live]); near=d<di
        if not near.any(): di*=1.25; 
        if di>6: break
        a=A[live][near]; k=k[near]; dv=a-XA[k]; dv/=np.maximum(np.linalg.norm(dv,axis=1),1e-6)[:,None]; S=np.zeros((len(XA),3)); np.add.at(S,k,dv); g=np.where(np.linalg.norm(S,axis=1)>1e-6)[0]
        if len(g)==0: continue
        nd=S[g]/np.linalg.norm(S[g],axis=1)[:,None]+wob*rng.standard_normal((len(g),3)); pd=np.array([XA[q]-XA[par[q]] if par[q]>=0 else np.zeros(3) for q in g]); nd+=.55*pd/np.maximum(np.linalg.norm(pd,axis=1),1e-6)[:,None]*(np.linalg.norm(pd,axis=1)>0)[:,None]
        nd/=np.linalg.norm(nd,axis=1)[:,None]; q=proj(XA[g]+nd*step,2); ok=(np.linalg.norm(q-XA[g],axis=1)>.03)&(cKDTree(XA).query(q)[0]>.035)
        for a_,b_ in zip(q[ok],g[ok]): X.append(a_); par.append(int(b_))
        l=np.where(live)[0]; dd=cKDTree(np.array(X)).query(A[l])[0]; live[l[dd<dk]]=False
        if len(X)>4200: break
    X=np.array(X); par=np.array(par); ch=[[] for _ in X]; [ch[p].append(i) for i,p in enumerate(par) if p>=0]
    R=np.zeros(len(X))
    for i in range(len(X)-1,-1,-1): R[i]=r0 if not ch[i] else (sum(R[c]**2.7 for c in ch[i]))**(1/2.7)
    if R.max()>rmax: R=r0+(R-r0)*(rmax-r0)/(R.max()-r0)
    out=[]
    st=[(i,-1) for i in range(len(X)) if par[i]<0]
    while st:                                               # 太い枝を続けてたどり、細い枝は別の線にする
        i,p=st.pop(); ln=[p] if p>=0 else []
        while True:
            ln.append(i)
            if not ch[i]: break
            o=sorted(ch[i],key=lambda c:-R[c]); st+=[(c,i) for c in o[1:]]; i=o[0]
        if len(ln)>=(4 if p>=0 else 3): out.append((X[ln],np.r_[R[ln[1]],R[ln[1:]]] if p>=0 else R[ln],kind))
    return out
lab=lambda *k: np.isin(np.array([q[:-1] if q[-1] in 'LR' and q!='uter' else q for q in fl]),k); s_=lambda s: c[:,0]*s>0
J=[]
if SEX=='m':
    J+=[(lab('blad','tvf','svf')&(c[:,1]<6.6)&(np.abs(c[:,0])<3.6),[(0,4.2,16.3),(3.2,1.0,17.2),(-3.2,1.2,17.2)],330,0,dict(rmax=.05)),(lab('blad','tvf')&(np.abs(c[:,0])<3.4),[(2.6,-1.2,17.4),(-2.7,-1.0,17.4),(.8,3.4,16.2)],90,1,dict(rmax=.045))]
else:
    J+=[(lab('blad','vup','svf')&(c[:,1]<6.6)&(np.abs(c[:,0])<3.6),[(0,4.2,16.6),(3.0,2.4,17.2),(-3.0,2.6,17.2)],230,0,dict(rmax=.045)),(lab('uter','fund','cerv'),[(1.9,-.6,16.2),(-1.9,-.6,16.2)],110,0,dict(rmax=.0105,r0=.0038)),
        (lab('pod','usl','cerv','rect')&(c[:,2]>14),[(1.0,-3.0,17.4),(-1.0,-3.0,17.4)],150,1,dict(rmax=.04))]
    for s in(1,-1): J+=[(lab('bl','pvf','prf','side','ovf','rl')&s_(s)&(np.abs(c[:,0])<4.6)&(c[:,2]>13.2),[(s*2.0,-1.2,16.4),(s*3.9,1.4,14.9)],240,0,dict(rmax=.045)),(lab('bl','pvf','prf','side','ip')&s_(s)&(c[:,2]>12),[(s*4.0,1.2,13.4)],110,1,dict(rmax=.05))]
for s in(1,-1):
    J+=[(lab('medial')&s_(s)&(c[:,2]>3)&(c[:,2]<15.6),[(s*3.85,4.6,15.4)],60,0,dict(rmax=.035,di=2.4)),
        (lab('wall','mif','lif','lat','ring')&s_(s)&(c[:,2]>2.5),[(s*5.1,4.7,13.9),(s*4.2,7.3,12.2),(s*3.7,9.6,9.2)],170,0,dict(rmax=.05,di=2.6,dk=.3)),(lab('wall','lif','psoas')&s_(s)&(c[:,2]>4)&(c[:,1]>2.5),[(s*6.6,4.4,13.4)],70,1,dict(rmax=.05,di=2.8,dk=.3)),
        (lab('psoas','gon','eia','ip','ret')&s_(s)&(c[:,2]>2)&(c[:,1]<3.6),[(s*5.0,2.3,6.0),(s*5.5,2.9,10.5)],130,0,dict(rmax=.045,di=2.4,dk=.28)),(lab('side','iia','ure','eiv','prf','sgf')&s_(s)&(c[:,2]>9.5)&(c[:,1]<1.5),[(s*3.3,-.6,10.2)],120,0,dict(rmax=.045,di=2.2,dk=.24))]
J+=[(lab('prom','ret','side')&(np.abs(c[:,0])<2.9)&(c[:,2]>3.5)&(c[:,2]<12),[(.3,.9,7.6),(-.6,1.6,5.4)],110,0,dict(rmax=.045,di=2.2)),(lab('median')&(c[:,2]>3)&(c[:,2]<15.8),[(0,5.2,15.6)],34,0,dict(rmax=.03,di=2.6))]
_vt=cKDTree(V); BAD=np.isin(np.array([q[:-1] if q[-1] in 'LR' and q!='uter' else q for q in L]),('ov','tube','ampu'))
def clip(Q):                                               # 卵巣・卵管の上を横切る枝は、そこで切る
    out=[]
    for q,r,k in Q:
        b=BAD[_vt.query(q)[1]]; i=0
        while i<len(q):
            if b[i]: i+=1; continue
            j=i
            while j<len(q) and not b[j]: j+=1
            if j-i>=4: out.append((q[i:j],r[i:j],k))
            i=j
    return out
O=[]
for m,r,n,k,o in J:
    if m.sum()<5: print('領域が空',r); continue
    O+=clip(grow(m,r,n,k,**o))
P=[];R=[];S=[0];K=[]
for q,r,k in O:                                             # なめらかにして、点の数を間引く
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1))]; g=gaussian_filter(q,(1.1,0),mode='nearest'); g[0]=q[0]; g[-1]=q[-1]; m=max(3,int(s[-1]/.17)+1); u=np.linspace(0,s[-1],m); g=np.stack([np.interp(u,s,g[:,i]) for i in range(3)],1); P.append(g); R.append(np.interp(u,s,gaussian_filter(r,1.2,mode='nearest'))*np.interp(u,[0,max(s[-1]-.5,.01),s[-1]],[1,1,.45])); S.append(S[-1]+m); K.append(k)
P=np.vstack(P); R=np.concatenate(R); P=proj(P,3); N_=grad(P); N_/=np.linalg.norm(N_,axis=1)[:,None]
np.savez(B+f'ves_{SEX}.npz',P=P,N=N_,R=R,S=np.array(S),K=np.array(K)); print(SEX,'血管 線%d 点%d 太さ %.3f〜%.3f %.1fs'%(len(O),len(P),R.min(),R.max(),time.time()-t0))
