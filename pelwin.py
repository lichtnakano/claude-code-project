# 腹膜を開いて下の層を出す（pelbuild.py から exec する）。窓の輪郭を面の上に決め、視点 WC から見通した円錐の内側だけ、深い層の場 FD に置き換える
from matplotlib.path import Path
from scipy.interpolate import CubicSpline as _CS
BD=np.load(B+'body.npz'); F0=FL.F.copy(); FL0=Fld(F0); rw=np.random.default_rng(17); body=lambda k:BD[k].astype('f4')
def noise3w(seed,wl):
    r=np.random.default_rng(seed); g=r.standard_normal([int(np.ceil(N[i]*H/wl))+4 for i in range(3)]); c=np.stack(np.meshgrid(*[1+AX[i]-LO[i] for i in range(3)],indexing='ij'))/wl; return map_coordinates(g,c+1,order=2).astype('f4')
def loop(ctl,s,n=260):                                      # 閉じた輪郭：面へ寄せてなめらかにつなぐ
    q=np.array(ctl,float)*[s,1,1]; q,_=FL0.proj(q,it=14); q=np.vstack([q,q[:1]]); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(q,axis=0),axis=1)**.7)]; u=np.linspace(0,t[-1],n+1)[:-1]; p=_CS(t,q,bc_type='periodic')(u); p,nn=FL0.proj(p,it=5); return p,nn,t[:-1]/t[-1]
def cone(q,WC,WT,px=.004,pad=.5):                           # 輪郭の内側で正になる場（cm の目安）
    d=np.asarray(WT,float)-WC; d/=np.linalg.norm(d); r=np.cross(d,[0,1.,0]); r/=np.linalg.norm(r); u=np.cross(r,d); v=q-WC; w=v@d; assert w.min()>.5; uv=np.c_[v@r/w,v@u/w]; lo=uv.min(0)-pad; M=((uv.max(0)+pad-lo)/px).astype(int)+1
    gx,gy=np.meshgrid(*[lo[i]+px*np.arange(M[i]) for i in(0,1)],indexing='ij'); m=Path(uv).contains_points(np.c_[gx.ravel(),gy.ravel()]).reshape(M); sd=((distance_transform_edt(m)-distance_transform_edt(~m))*px).astype('f4')
    P=np.stack(np.meshgrid(*AX,indexing='ij'),-1)-np.asarray(WC,'f4'); w=P@d.astype('f4'); ok=w>.6; w1=np.where(ok,w,1.); a=(P@r.astype('f4'))/w1; b=(P@u.astype('f4'))/w1
    g=map_coordinates(sd,[(a-lo[0])/px,(b-lo[1])/px],order=1,mode='nearest')*w1; return np.where(ok,g,-9).astype('f4')
XYZ=np.stack(np.meshgrid(*AX,indexing='ij'),-1); ax3=np.abs(XYZ[...,0]); LAY=[]
def layer(name,F): LAY.append((name,F.astype('f4'))); return F
def opened(FD,G,kg=.22,ke=.1,deep=3.6): return smax(F0,smin(np.where(F0<-deep,-1.,FD),G,kg),ke).astype('f4')
def onto(path,s,it=10): q=curve(np.asarray(path,float)*[s,1,1]); return FL.proj(q,it=it)
def band(name,path,s,r,prot,k=.3,w=.25,flat=.0): # 面にそう帯（靱帯）
    p,n=onto(path,s); T=np.gradient(p,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; bn=np.cross(T,n); u=np.linspace(0,1,len(p)); e=sm(0,.06,u)*sm(1,.94,u); rr=np.interp(u,np.linspace(0,1,len(np.atleast_1d(r))),np.atleast_1d(r)); fl=np.interp(u,np.linspace(0,1,len(np.atleast_1d(flat))),np.atleast_1d(flat)); Q=[];R=[]
    for o in np.linspace(-1,1,5 if np.any(fl>0) else 1): Q.append(p+bn*(o*fl)[:,None]+n*(prot*e*(1-.35*o*o)-rr)[:,None]); R.append(rr)
    o=part(name,Pts(np.vstack(Q),np.concatenate(R)),w); FL.add(o,k); return p,n
def blobs(name,cs,k=.18,w=.12,prot=.55): # 脂肪のかたまり
    c=np.array([q[:3] for q in cs],float); r=np.array([q[3] for q in cs]); p,n=FL.proj(c,it=8); o=part(name,Pts(p+n*((prot*2-1)*r)[:,None],r),w); FL.add(o,k)
def heal(o,s=.12,far=.5):                                    # めくった膜にあいた小さな穴・すき間をふさぐ：膜の近くだけ、場をならした値と小さい方をとる（組織は減らさない）
    from pelsdf import LO,H,N
    a=np.maximum(np.floor((o.lo-o.m-far-LO)/H).astype(int),0); b=np.minimum(np.ceil((o.hi+o.m+far-LO)/H).astype(int)+1,N); sl=tuple(slice(i,j) for i,j in zip(a,b))
    X=np.stack(np.meshgrid(*[AX[i][sl[i]] for i in range(3)],indexing='ij'),-1).reshape(-1,3); d=o.d(X,far).reshape(b-a); f=FL.F[sl]; w=sm(.34,.12,d); g=f
    for _ in range(3): g=np.minimum(g,gaussian_filter(g,s/H)-.012)
    FL.F[sl]=(f*(1-w)+smin(f,g,.04)*w).astype('f4')
def roll(name,p,nn,G,width,hgt,r=.15,wv=.18,k=.14,sd=3,ends=.08,sink=0.):      # めくった腹膜：輪郭の一部から窓の外へ折り返し、面の上に波打って重なる
    gG=np.stack([samp(G,p+np.eye(3)[i]*.2)-samp(G,p-np.eye(3)[i]*.2) for i in range(3)],1); e=-(gG-(gG*nn).sum(1)[:,None]*nn); e/=np.maximum(np.linalg.norm(e,axis=1),1e-6)[:,None]; e=gaussian_filter(e,(5,0),mode='nearest'); e/=np.linalg.norm(e,axis=1)[:,None]
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(p,axis=0),axis=1))]; u=l/l[-1]; en=sm(0,ends,u)*sm(1,1-ends,u); Q=[];R=[]; W_=np.interp(u,np.linspace(0,1,len(np.atleast_1d(width))),np.atleast_1d(width)); rr=np.random.default_rng(sd).uniform(0,6.28,4)
    wd=W_*(.35+.65*en)*(1+.16*np.sin(l*2.1+rr[0])+.10*np.sin(l*4.7+rr[1])); up=wv*(np.sin(l*2.7+rr[2])+.5*np.sin(l*5.3+rr[3]))
    base,_=FL0.proj(p,it=3); m=16
    for t in np.linspace(0,1,m):
        c=base+e*(wd*t)[:,None]; c,n2=FL0.proj(c,off=.02,it=4); h=r*.7+(hgt*np.sin(np.pi*min(1,t*1.25+.12))**1.2+np.maximum(0,up*(.25+t)))*en-sink*r*(1-en)**2; Q.append(c+n2*h[:,None]); R.append(np.full(len(p),r*(1-.15*t)))
    o=part(name,Pts(np.vstack(Q),np.concatenate(R)),.1); FL.add(o,k); heal(o); return l
seg=lambda p,nn,tk,a,b:(lambda i:(p[i],nn[i]))((np.arange(int(round(tk[a]*len(p))),int(round((tk[b] if b<len(tk) else 1)*len(p))))%len(p)))
exec(open(B+f'pelwin_{VAR}.py').read())
import pickle as _pk; _pk.dump({'G':G.astype('f2'),'F0':F0.astype('f2'),'lay':[(n_,f_.astype('f2')) for n_,f_ in LAY],'loop':LP},open(B+f'win_{NAME}.pkl','wb'))
