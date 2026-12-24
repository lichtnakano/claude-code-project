"""子宮の位置を変えた形： python peldef.py → pv_f.npz に V1（腹側・頭側へ挙上：ダグラス窩の展開）を書き足す（背側へ倒した形は、面のつながりが大きく変わるので pelbuild.py f r で別に作る）
   子宮体は剛体として動かし、骨盤壁・膀胱・直腸は動かさない。その間（靱帯・卵管・卵巣・広間膜・腹膜）は、面の上の重調和な重みで曲がりをつなぐ"""
import numpy as np,time
from scipy.sparse import coo_matrix,diags,identity
from scipy.sparse.linalg import splu
from pelsdf import *
from pelcol import KEYS
t0=time.time(); D=dict(np.load(B+'pv_f.npz')); V,Fc=D['V'].astype(float),D['F']; L=np.array(KEYS)[D['L']]; n=len(V)
import pickle; X_=pickle.load(open(B+'extra_f.pkl','rb')); UC,UC2,CC_,TILT=X_['UC'],X_['UC2'],X_['CC'],X_['TILT']; rot=lambda P,c,a:(lambda q:np.stack([q[...,0],q[...,1]*np.cos(a)+q[...,2]*np.sin(a),-q[...,1]*np.sin(a)+q[...,2]*np.cos(a)],-1))(P-np.asarray(c))
uter=lambda P: smin(ellip(rot(P,UC,TILT),(0,0,0),(2.45,2.35,1.7)),ellip(rot(P,UC2,TILT),(0,0,0),(1.75,1.9,1.35)),1.0)
du=uter(V); dc=ellip(rot(V,CC_,TILT),(0,0,0),(1.55,1.9,1.15)); x,y,z=V.T; ax=np.abs(x)
# 余接重みのラプラシアン
def lap(V,F):
    I=[];J=[];W=[]
    for a,b,c in((0,1,2),(1,2,0),(2,0,1)):
        u=V[F[:,a]]-V[F[:,c]]; v=V[F[:,b]]-V[F[:,c]]; w=.5*np.einsum('ij,ij->i',u,v)/np.maximum(np.linalg.norm(np.cross(u,v),axis=1),1e-9); w=w.clip(.02,8); I+=[F[:,a],F[:,b]]; J+=[F[:,b],F[:,a]]; W+=[w,w]
    A=coo_matrix((np.concatenate(W),(np.concatenate(I),np.concatenate(J))),shape=(len(V),len(V))).tocsr(); return diags(np.asarray(A.sum(1)).ravel())-A
Lp=lap(V,Fc)
def weight(one,zero):                                       # one で 1、zero で 0、間は Δ²w=0（なめらか）
    fr=~(one|zero); M=Lp@Lp; w=np.zeros(n); w[one]=1; b=-(M[fr][:,one]@np.ones(one.sum())); w[fr]=splu((M[fr][:,fr]+1e-9*identity(fr.sum())).tocsc()).solve(b); return w.clip(-.02,1.02)
R_=lambda a,ax_:(lambda c,s,u:np.array([[c+u[0]**2*(1-c),u[0]*u[1]*(1-c)-u[2]*s,u[0]*u[2]*(1-c)+u[1]*s],[u[1]*u[0]*(1-c)+u[2]*s,c+u[1]**2*(1-c),u[1]*u[2]*(1-c)-u[0]*s],[u[2]*u[0]*(1-c)-u[1]*s,u[2]*u[1]*(1-c)+u[0]*s,c+u[2]**2*(1-c)]]))(np.cos(a),np.sin(a),np.asarray(ax_,float))
def pose(P,w,ang,piv,tr): # 重み w に比例した回転・並進
    a=ang*w; c,s=np.cos(a),np.sin(a); d=P-piv; q=np.stack([d[:,0],d[:,1]*c-d[:,2]*s,d[:,1]*s+d[:,2]*c],1); return piv+q+np.asarray(tr)*w[:,None]
b=np.array([q[:-1] if q[-1] in 'LR' and q!='uter' else q for q in L]); far=(ax>4.7)|(z<12.2)|(z>18.6)|(y>5.2)|np.isin(b,('rect','wall','psoas','medial','median','svf','lif','mif','lat','eia','prom','ret','ring'))|((b=='blad')&(y>1.0))|(np.isin(b,('prf','ure','side'))&(y<-2.8))
S={}
# 1：挙上。子宮頸部を軸に、子宮底を腹側へ起こしながら全体を腹側・頭側へ引き上げる（子宮マニピュレーター・把持鉗子で前上方へ）。ダグラス窩と仙骨子宮靱帯が開く
one=(du<.06)&(y>-1.2)|((dc<.05)&(y<-1.0)&(y>-2.4)&(z<17)); z1=far|(b=='pod')&(y<-3.2)|(np.isin(b,('usl',))&(ax>2.4)); w1=weight(one&~z1,z1); S['w1']=w1; D['V1']=pose(V,w1,np.deg2rad(-14),np.array([0,-1.6,16.8]),(0,1.35,-.35))
def nrm(V,F): fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,i],fn) for i in range(3)]; return N/np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]
N0=nrm(V,Fc)
for k in '1':
    D['N'+k]=(lambda q:q/np.maximum(np.linalg.norm(q,axis=1),1e-9)[:,None])(nrm(D['V'+k],Fc)+(D['N']-N0))   # 元のなめらかな法線との差を引き継ぐ
    d=np.linalg.norm(D['V'+k]-V,axis=1); e0=np.linalg.norm(V[Fc]-V[np.roll(Fc,1,1)],axis=2); e1=np.linalg.norm(D['V'+k][Fc]-D['V'+k][np.roll(Fc,1,1)],axis=2); r=(e1/np.maximum(e0,1e-3)); print('形',k,'最大の移動 %.1f cm  のび 99.5%% %.2f 倍  動く頂点 %d'%(d.max(),np.quantile(r,.995),(d>.05).sum()))
np.savez(B+'pv_f.npz',**D); np.savez(B+'pvw.npz',**S); print('%.1fs'%(time.time()-t0))
