"""S状結腸間膜の内側アプローチ（1）場を作る： 切開した腹膜・後腹膜下筋膜の床・腹側へ持ち上げた結腸間膜  → med_fld.npz
   後腹膜（格子の面）と骨盤の面（fld_m）にまたがる範囲を、別の細かい格子で作る。もとの面と変わらない所は、同じ等値面なのでつながる"""
import numpy as np, pickle, sys, time
import pelsdf as S
B=S.B; t0=time.time()
Fm=np.load(B+'fld_m.npz')['F']; BD=np.load(B+'body.npz')
H=.12; LO=np.array([-4.8,-3.6,-6.2]); N=np.array([122,122,150]); AX=[(LO[i]+H*np.arange(N[i])).astype('f4') for i in range(3)]
G3=np.stack(np.meshgrid(*AX,indexing='ij'),-1); X,Y,Z=[G3[...,i] for i in range(3)]; shp=tuple(N)
old=lambda F:S.samp(F.astype('f4'),G3.reshape(-1,3)).reshape(shp).astype('f4')                 # 骨盤の格子 → この格子
Fp=old(Fm); sac=old(BD['sac'])
S.H,S.LO,S.N,S.AX=H,LO,N,AX
from pelsdf import *
from scipy.interpolate import PchipInterpolator as PC1, RegularGridInterpolator as RGI
from matplotlib.path import Path
import geo
# ---- もとの面 ----
R=np.load(B+'ret18.npz'); rv=R['ret.V'].reshape(96,81,3); RY=RGI((rv[:,0,2],rv[0,:,0]),rv[:,:,1],bounds_error=False,fill_value=None)
xz=np.stack(np.meshgrid(AX[0],AX[2],indexing='ij'),-1); hR=RY(xz[...,::-1].reshape(-1,2)).reshape(xz.shape[:2]).astype('f4'); gx,gz=np.gradient(hR,H); q=1/np.sqrt(1+gx**2+gz**2); Fr=((Y-hR[:,None,:])*q[:,None,:]).clip(-3,3)
w=sm(.7,1.4,Z); F0=(Fr*(1-w)+np.clip(Fp,-3,3)*w).astype('f4'); base_y=lambda x,z: RY(np.c_[np.ravel(z),np.ravel(x)]).reshape(np.shape(x))
# ---- 床：血管・筋・椎体に筋膜がかぶさった面 ----
def tube(k,ext=()):                                          # 血管の形（面）→ 中心線と半径
    p=geo.P(k); out=[]
    for z in np.arange(p[:,2].min()+.2,p[:,2].max()-.1,.25):
        a=p[np.abs(p[:,2]-z)<.3]
        if len(a)>4: lo,hi=a.min(0),a.max(0); out.append([(lo[0]+hi[0])/2,(lo[1]+hi[1])/2,z,max(.3,(hi[0]-lo[0]+hi[1]-lo[1])/4-.12)])
    return np.array(out)
def pts(q): c=curve(q[:,:3],step=.1); r=np.interp(np.linspace(0,1,len(c)),np.linspace(0,1,len(q)),q[:,3]); return Pts(c,r)
def dist(o,far=3.): return o.d(G3.reshape(-1,3),far).reshape(shp).astype('f4')
ves={}
A=tube('aorta'); A=A[A[:,2]<.9]; A[:,3]=.84; ves['aor']=A
ciaL=np.array([(.75,3.15,.4,.72),(.95,2.9,1.6,.66),(1.35,2.5,3.,.62),(1.85,2.05,4.1,.6),(2.4,1.5,5.1,.58),(2.85,1.05,5.9,.54)]); ciaR=np.array([(.55,3.15,.4,.72),(.15,3.05,1.6,.68),(-.6,2.8,3.,.64),(-1.5,2.3,4.1,.62),(-2.3,1.6,5.1,.58),(-2.8,1.1,6.,.54)])
civL=np.array([(-.85,2.5,1.0,.72),(-.4,2.45,2.,.68),(.15,2.4,3.,.62),(.78,2.05,4.,.62),(1.32,1.62,5.,.62),(1.75,1.25,6.,.6)]); ivc=tube('ivc'); ivc[:,3]=.74
eiaL=np.array([(2.85,1.05,5.9,.5),(3.4,.75,6.8,.46),(3.9,.4,7.9,.44),(4.35,.2,9.1,.44),(4.7,.2,10.2,.44),(5.0,.4,11.2,.44)]); eivL=np.array([(1.75,1.25,6.,.6),(2.3,.8,7.,.55),(2.8,.6,8.1,.52),(3.2,.55,9.2,.5),(3.6,.6,10.2,.5),(4.0,.8,11.2,.5)]); iiaL=np.array([(2.8,.95,5.9,.42),(3.05,.3,7.,.4),(3.15,-.3,8.2,.36),(3.2,-.9,9.4,.34)])
ves|=dict(ciaL=ciaL,ciaR=ciaR,civL=civL,ivc=ivc,eiaL=eiaL,eivL=eivL,iiaL=iiaL); D={k:dist(pts(v)) for k,v in ves.items()}
# 腸腰筋・腰椎・仙骨。椎体は大動脈のすぐ後ろに、前面が丸い柱として置く
yf=np.interp(AX[2],[-6.2,-2,0,2,4,6,7,8],[1.2,1.5,1.7,1.75,1.45,.95,.8,.55]); spine=(np.sqrt(((X-.1)/2.35)**2+((Y-(yf-2.2)[None,None,:])/2.2)**2)-1)*2.1; spine=np.where(Z<8.5,spine,9).astype('f4')
pz=[-6.2,-3,0,3,5,6.5,8,9.5,11.5]; pcx=np.interp(AX[2],pz,[2.9,3.2,3.7,4.1,4.6,5.2,5.6,6.0,6.6]); prx=np.interp(AX[2],pz,[1.35,1.6,1.9,2.1,2.1,2.1,2.1,2.0,1.9]); ptop=np.interp(AX[2],pz,[.1,.75,1.05,1.3,1.35,1.15,1.05,1.2,1.5])
psoas=((np.sqrt(((X-pcx[None,None,:])/prx[None,None,:])**2+((Y-(ptop-1.7)[None,None,:])/1.7)**2)-1)*1.65).astype('f4')
fatn=lambda s,wl:gaussian_filter(np.random.default_rng(s).standard_normal(shp),wl/H/2.6).astype('f4')
def nz(s,wl): a=fatn(s,wl); return a/a.std()
bed=smin(smin(spine-.25,psoas-.30,.9),np.where(Z>4,sac-.30,9).astype('f4'),.6)      # 椎体・筋・仙骨の間は脂肪で埋まる
for k in('ivc','aor','ciaR','civL','ciaL','iiaL','eivL','eiaL'): bed=smin(bed,D[k]-(.10 if k in('ciaL','aor','eiaL') else .06),.42)
# 床は高さの地図にする：血管の間の細い谷は脂肪と筋膜で埋まり、筋膜がなだらかに張る
from scipy.ndimage import grey_closing
in_=bed<0; top=np.where(in_.any(1),N[1]-1-in_[:,::-1,:].argmax(1),0); ii,kk=np.meshgrid(np.arange(N[0]),np.arange(N[2]),indexing='ij'); f0_=bed[ii,top,kk]; f1_=bed[ii,np.minimum(top+1,N[1]-1),kk]; hb=AX[1][top]+H*np.clip(-f0_/np.maximum(f1_-f0_,1e-6),0,1)
hb=np.where(in_.any(1),hb,-3.6); hb=np.maximum(hb,np.interp(AX[0],[-4.8,5.5,7.,9.9],[-3.,.6,.3,-1.2])[:,None]); yy,xx=np.mgrid[-4:5,-4:5]; foot=(yy**2+xx**2)<=13; hb=.55*grey_closing(hb,footprint=foot)+.45*hb; hb=gaussian_filter(hb,1.0)
URL=np.array([(3.9,-1.5,-6.2),(3.25,-.35,-4),(3.05,.45,-2.1),(2.95,1.05,0),(2.88,1.4,1),(2.85,1.7,2),(2.85,1.88,3),(2.9,1.9,4),(2.95,1.78,5),(3.02,1.5,6),(3.12,1.0,7),(3.2,.3,8),(3.3,-.9,9),(3.42,-1.7,10)]); GVL=np.array([(1.7,3.05,-5),(2.4,2.95,-3),(3.05,2.7,-2.1),(3.65,2.35,-1),(4.02,2.12,0),(4.3,1.93,1),(4.53,1.75,2),(4.65,1.6,3),(4.77,1.5,4),(4.9,1.4,5),(5.08,1.2,6),(5.25,1.0,7)])
for q_,w_,o_ in((URL,.9,.10),(GVL,.8,.06)):                 # 尿管と性腺動静脈は、筋膜のすぐ下を走る：床をその高さまでゆるく盛り上げる
    xq,yq=[np.interp(AX[2],q_[:,2],q_[:,i]) for i in(0,1)]; hb=np.maximum(hb,np.where(AX[2]<8.2,yq-o_-(np.abs(AX[0][:,None]-xq)/w_)**2*.55-.25*np.maximum(np.abs(AX[0][:,None]-xq)-.3,0),-9))
hb=gaussian_filter(hb,.8)
hb=hb+.035*nz(4,.8)[:,0,:]*sm(2.2,3.4,AX[0])[:,None]
hs=np.minimum(hb,np.where(np.abs(hR)<50,9,9)); gx,gz=np.gradient(hs,H); deep=((Y-hs[:,None,:])/np.sqrt(1+gx**2+gz**2)[:,None,:]).clip(-3,3).astype('f4')
deep=smax(deep,F0+.13,.12)                                    # 床は、もとの腹膜より必ず奥
# ---- 切り開く範囲（平面図）：内側は腹膜の切開線、外側は剥離の行き止まり（結腸の裏） ----
INC=np.array([(.55,-2.75),(.02,-2.0),(-.22,-.9),(-.36,.4),(-.48,1.8),(-.58,3.2),(-.62,4.6),(-.60,5.9),(-.50,7.1),(-.30,8.2),(-.02,9.2),(.30,9.95)])
LAT=np.array([(1.0,10.25),(2.1,10.0),(3.4,9.35),(4.6,8.4),(5.55,7.2),(6.15,5.8),(6.4,4.2),(6.45,2.6),(6.35,1.0),(6.05,-.5),(5.4,-1.75),(4.3,-2.55),(3.0,-2.95),(1.7,-3.05)])
ctl=np.vstack([INC,LAT]); c_=np.vstack([ctl,ctl[:1]]); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c_,axis=0),axis=1)**.6)]; from scipy.interpolate import CubicSpline as CSp; LP2=CSp(t,c_,bc_type='periodic')(np.linspace(0,t[-1],700)[:-1])
px=.03; g0=LP2.min(0)-1.5; M=((LP2.max(0)+1.5-g0)/px).astype(int)+1; gx_,gz_=np.meshgrid(*[g0[i]+px*np.arange(M[i]) for i in(0,1)],indexing='ij'); m=Path(LP2).contains_points(np.c_[gx_.ravel(),gz_.ravel()]).reshape(M); sd=((distance_transform_edt(m)-distance_transform_edt(~m))*px).astype('f4')
G2=map_coordinates(sd,[(xz[...,0]-g0[0])/px,(xz[...,1]-g0[1])/px],order=1,mode='constant',cval=-3.); G=np.minimum(np.broadcast_to(G2[:,None,:],shp),6.4-Y).astype('f4')       # 前腹壁は切らない
F1=smax(F0,smin(deep,G,.28),.08).astype('f4')
# ---- 腹側へ持ち上げた結腸間膜：断面（x,y）の多角形を z ごとに決め、間をなめらかにつなぐ ----
#      z      尾根（下腸間膜動脈・上直腸動脈の通る縁）  外側の付け根    結腸の腸間膜縁
K=np.array([(-4.2,  2.2,1.2,   5.6,-.2,   7.0,.6),(-3.2, 2.0,1.9,  5.6,.0,  7.1,1.6),(-2.5, 1.95,2.6,  5.5,.2,   7.2,2.5),(-1.7, 2.05,3.6, 5.6,.5,  7.35,3.5),(-.7, 2.45,4.85,  6.05,.7, 7.55,4.7),
 (.5, 3.05,5.9,  6.4,.9,   7.75,5.9),(2., 3.7,6.5,  6.55,1.,  7.8,6.9),(3.5, 4.0,6.7, 6.55,1.,   7.65,7.45),(5., 3.95,6.5,  6.3,.9,   7.35,7.55),(6.5, 3.45,5.7,  5.75,.8,  6.85,7.2),
 (7.7, 2.75,4.5,   5.0,.6,  6.15,6.5),(8.8, 1.85,2.8,   4.1,.3,   5.0,5.2),(9.7, 1.1,1.1,   3.1,-.3,  3.9,3.4),(10.5, .7,-.6,  2.4,-1.3,  3.1,1.0),(11.5, .6,-2.4,  2.0,-3.,   2.6,-1.4)])
C=[PC1(K[:,0],K[:,i]) for i in range(1,7)]
def poly2(zv):                                               # 断面の輪郭（反時計回り）
    xr,yr,xb,yb,xc,yc=[c(zv) for c in C]; h=np.clip((yr-yb)/5.,0,1); u=np.linspace(0,1,9)[1:-1]
    roof=np.c_[xr+(xb-xr)*u+.42*h*np.sin(np.pi*u),yr-.35+(yb-yr+.35)*u+.30*h*np.sin(np.pi*u)]                # 天井：中ほどが外側・腹側へふくらむ
    leaf=np.c_[xc+(xr-xc)*u,yc+(yr+.40-yc)*u-.42*h*np.sin(np.pi*u)]                                         # 内側の腹膜：尾根と結腸の間でたわむ
    return np.vstack([[xr-.02,yr-.30],roof,[xb+.1,yb-1.2],[xc+1.0,yb-1.4],[xc+.95,yc-2.2],[xc+.55,yc-.6],[xc,yc-.05],leaf,[xr-.02,yr+.38]])
W=np.full(shp,3.,'f4'); xy=np.stack(np.meshgrid(AX[0],AX[1],indexing='ij'),-1).reshape(-1,2)
for k,zv in enumerate(AX[2]):
    if zv<-4.2 or zv>11.4: continue
    P=poly2(zv); best=np.full(len(xy),9.)
    for a,b in zip(P,np.roll(P,-1,0)): d=b-a; tt=np.clip(((xy-a)@d)/max(d@d,1e-9),0,1); best=np.minimum(best,np.linalg.norm(xy-a-tt[:,None]*d,axis=1))
    W[:,:,k]=np.where(Path(P).contains_points(xy),-best,best).reshape(N[0],N[1])
W=gaussian_filter(W,(.8,.8,1.2)); g_=np.stack(np.gradient(W,H)); W=(W/np.clip(np.sqrt((g_**2).sum(0)),.7,2.2)-.16).astype('f4')
# 間膜の中の血管（S状結腸動脈・左結腸動脈・辺縁動脈）にそって脂肪が厚く、間は薄くたわむ
rl=lambda z,u,d=0.:(float(C[0](z))*(1-u)+float(C[4](z))*u,(float(C[1](z))+.40)*(1-u)+float(C[5](z))*u+d,z)
VS={'xsa0':[rl(1.5,.02),rl(1.35,.25),rl(1.5,.5),rl(2.0,.78)],'xsa1':[rl(3.5,.02),rl(3.55,.25),rl(3.9,.5),rl(4.3,.78)],'xsa2':[rl(5.3,.02),rl(5.6,.25),rl(6.0,.5),rl(6.3,.78)],'xsa3':[rl(6.9,.02),rl(7.3,.28),rl(7.7,.55),rl(8.0,.8)],
 'xsm':[rl(-.6,.80),rl(.6,.76),rl(2.0,.78),rl(3.2,.74),rl(4.3,.78),rl(5.3,.74),rl(6.3,.78),rl(7.2,.75),rl(8.0,.8),rl(8.9,.72)],'xlc':[rl(-.75,.04),rl(-1.2,.24),rl(-1.65,.48),rl(-2.05,.72),rl(-2.4,.95)]}
def onW(q,off=0.):                                           # 間膜の内側の面へ寄せる
    c=curve(np.array(q),step=.12)
    for _ in range(14): g=np.stack([samp(W,c+np.eye(3)[i]*.12)-samp(W,c-np.eye(3)[i]*.12) for i in range(3)],1)/.24; g/=np.maximum(np.linalg.norm(g,axis=1),.3)[:,None]; c=c-((samp(W,c)-off)*.7).clip(-.5,.5)[:,None]*g
    return c
W0=W.copy(); dv=np.full(shp,3.,'f4')
VP={k:onW(q) for k,q in VS.items()}
for k,c in VP.items(): dv=np.minimum(dv,Pts(c,np.zeros(len(c))).d(G3.reshape(-1,3),2.2).reshape(shp).astype('f4'))
thin=sm(.35,1.1,dv)*sm(-1.2,.6,Z)*sm(9.2,8.2,Z); W=W+.17*thin-.10*np.exp(-(dv/.24)**2)+.075*nz(11,1.3)+.035*nz(12,.62)
F=smin(F1,W,.36).astype('f4')
# 切開縁：薄い腹膜の縁を細くめくれた帯にする（内側の切開線と、持ち上げた間膜の縁）
iq=curve(np.c_[INC[:,0]-.04,base_y(INC[:,0],INC[:,1]),INC[:,1]],step=.08); FF=Fld(F0.copy()); iq,_n=FF.proj(iq,it=8); rn=np.random.default_rng(3); wv=np.interp(np.arange(len(iq)),np.arange(0,len(iq)+8,8),rn.uniform(-.5,1,len(range(0,len(iq)+8,8)))); u=np.linspace(0,1,len(iq)); en=sm(0,.05,u)*sm(1,.93,u); FF=Fld(F); FF.add(Pts(iq+_n*(.02+.045*wv*en-.10*(1-en))[:,None]+np.c_[.05*wv,0*wv,0*wv],.085+.02*wv),.09)
zz=np.arange(-1.0,8.7,.08); wv=np.interp(np.arange(len(zz)),np.arange(0,len(zz)+7,7),rn.uniform(-.6,1,len(range(0,len(zz)+7,7)))); eq=np.c_[C[0](zz)+.02,C[1](zz)+.47+.05*wv,zz]; u=np.linspace(0,1,len(zz)); en=sm(0,.09,u)*sm(1,.86,u); eq[:,1]-=.5*(1-en); eq[:,0]+=.12*(1-en); FF.add(Pts(eq,.085+.02*wv),.10)      # 両端は間膜の中へもぐらせる（細く終わらせると、縁との間に穴があいた）; F=FF.F.astype('f4')
np.savez(B+'med_fld.npz',F=F,F0=F0,F1=F1,W=W,G=np.array(G),deep=deep.astype('f4'),K=K,LP2=LP2,hb=hb.astype('f4'),dv=dv,**{'V_'+k:c for k,c in VP.items()}); pickle.dump(dict(ves=ves,INC=INC,LAT=LAT),open(B+'med_ves.pkl','wb'))
print('場 %.1fs'%(time.time()-t0),'床の高さ',[(x,z,round(float(hb[int(round((x-LO[0])/H)),int(round((z-LO[2])/H))]),2)) for x,z in((.7,-2),(1.5,0),(2.9,2),(4.5,2),(6,2),(2.9,4),(1,6),(2.9,7),(1,9))])
