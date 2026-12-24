"""LAP VIEW V15：虫垂・虫垂間膜・虫垂動脈の作り直し（Python / mathutils）
元データの虫垂は後腹膜の面より奥（最大約3cm）にあり、腹腔鏡の視野から見えなかった。
3本の結腸ひもが集まる所（盲腸の下内側）から出て、壁側腹膜の上を骨盤の入口へ向かう形（骨盤位）に作り直す。
2つの形をもつ：rest（腹膜の上に横たわる）と lift（鉗子で腹側・左へ持ち上げ、虫垂間膜を扇状に展開した形）【作図】"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, numpy as np
sys.path.insert(0,ROOT); import geo
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.interpolate import LinearNDInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d, gaussian_filter
B=ROOT; A=lambda *p: np.array(p,float); Z=np.load(B+'dump.npz')
rv=Z['ret.V'].astype(float); RYi=LinearNDInterpolator(rv[:,[0,2]],rv[:,1]); RY=lambda x,z: RYi(np.asarray(x,float),np.asarray(z,float))
sm=lambda a,b,x: (lambda t: t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
def curve(P,n):
    P=np.asarray(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P,axis=0),axis=1))]; C=CubicSpline(t,P)(np.linspace(0,t[-1],600)); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]
    return np.stack([np.interp(np.linspace(0,s[-1],n),s,C[:,i]) for i in range(3)],1),s[-1]
def tube(C,r,rs):
    """中心線 C・半径 r → 管（両端は丸く閉じる）。同じ点数なら形が変わっても面のつなぎ方は同じ"""
    T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; n=np.cross(T[0],[0,1.,0]); n/=np.linalg.norm(n); V=[];F=[]; m=len(C)
    for i in range(m):
        n=n-T[i]*(n@T[i]); n/=np.linalg.norm(n); b=np.cross(T[i],n); a=2*np.pi*np.arange(rs)/rs; V+=list(C[i]+(n*np.cos(a)[:,None]+b*np.sin(a)[:,None])*r[i])
    for i in range(m-1):
        for j in range(rs): a=i*rs+j; b=i*rs+(j+1)%rs; F+=[(a,b,a+rs),(b,b+rs,a+rs)]
    for i,s in ((0,-1),(m-1,1)):
        prev=i*rs; base=V[prev:prev+rs]
        for g,h in ((.8,.5),(.45,.85)):
            cur=len(V); V+=[C[i]+(v-C[i])*g+T[i]*s*r[i]*h for v in base]
            for j in range(rs): a,b,p,q=prev+j,prev+(j+1)%rs,cur+j,cur+(j+1)%rs; F+=[(a,b,p),(b,q,p)] if s>0 else [(b,a,p),(q,b,p)]
            prev=cur
        V.append(C[i]+T[i]*s*r[i]*.98)
        for j in range(rs): F.append((prev+j,prev+(j+1)%rs,len(V)-1) if s>0 else (prev+(j+1)%rs,prev+j,len(V)-1))
    return np.array(V),np.array(F)
vol=lambda V,F: np.einsum('ij,ij->i',V[F[:,0]],np.cross(V[F[:,1]],V[F[:,2]])).sum()/6
# ---- 虫垂 ----
N=72; u=np.linspace(0,1,N)
xz=[(-7.45,10.62),(-7.0,10.95),(-6.35,11.05),(-5.65,11.6),(-4.8,11.65),(-4.2,11.15),(-3.5,11.0),(-2.85,11.4),(-2.45,11.95)]
Cr,_=curve([(x,0,z) for x,z in xz],N); r=.33+.05*(1-sm(0,.12,u))+.035*sm(.72,.95,u)+.012*np.sin(u*31)+.008*np.sin(u*73+1)
y=RY(Cr[:,0],Cr[:,2]); y=np.maximum(gaussian_filter1d(y,5,mode='nearest'),y)+r*.82; y=np.maximum(gaussian_filter1d(y,3,mode='nearest'),RY(Cr[:,0],Cr[:,2])+r*.8); Cr[:,1]=y
Cr[:,1]+=.12*np.sin(np.pi*sm(.05,.5,u))+.25*sm(.8,1,u)                                 # 先端は少し浮く
s0=np.r_[0,np.cumsum(np.linalg.norm(np.diff(Cr,axis=0),axis=1))]; Lr=s0[-1]; Cr=np.stack([np.interp(np.linspace(0,Lr,N),s0,Cr[:,i]) for i in range(3)],1)
b0=Cr[0]; b1=Cr[6]                                                                       # 根部は動かない
Cl,Ll=curve([b0,b1,Cr[9]+A(-.02,.3,.12),(-6.25,4.15,11.75),(-5.35,5.05,12.35),(-4.2,5.45,12.7),(-3.0,5.4,12.8),(-1.9,5.05,12.75),(-1.0,4.7,12.7)],600)
Cl=Cl[np.linspace(0,min(599,int(599*Lr/Ll)),N).round().astype(int)]; Cl[:,:]=gaussian_filter1d(Cl,1.0,axis=0,mode='nearest'); Ll=np.linalg.norm(np.diff(Cl,axis=0),axis=1).sum()   # 長さは変わらない
print('虫垂の長さ rest %.2f lift %.2f cm'%(Lr,Ll)); app0,Fa=tube(Cr,r,14); app1,_=tube(Cl,r,14); 
if vol(app0,Fa)<0: Fa=Fa[:,::-1]
# ---- 虫垂間膜 ----
nu,nv=34,20; U,Vv=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); rng=np.random.default_rng(4)
lump=gaussian_filter(rng.standard_normal((nu,nv)),1.5); lump/=np.abs(lump).max(); lump2=gaussian_filter(rng.standard_normal((nu,nv)),.8); lump2/=np.abs(lump2).max()
tau=(.24+.13*np.sin(np.pi*np.clip(Vv,0,1))**.7)*(1+.45*lump+.18*lump2)*(1-.55*sm(.8,1,U))*(.55+.45*sm(0,.1,U)); tau=np.maximum(tau,.07)
Ro,_=curve([(-6.95,0,9.75),(-6.65,0,9.1),(-6.25,0,8.55),(-5.75,0,8.2)],nu); Ro[:,1]=RY(Ro[:,0],Ro[:,2])
def sheet(C,lift):
    k=.05+U*.87; a=np.stack([np.interp(k,np.linspace(0,1,N),C[:,i]) for i in range(3)],-1); rr=np.interp(k,np.linspace(0,1,N),r)[...,None]; b=Ro[:,None,:]*np.ones((1,nv,1)); v=Vv[...,None]
    dn=b-a; dn/=np.linalg.norm(dn,axis=-1,keepdims=True); a=a+dn*rr*.55; P=a*(1-v)+b*v
    mid=(a[0,0]+b[0,-1])/2-(a[-1,0]+b[-1,-1])/2; mid/=np.linalg.norm(mid); P=P+mid*(.75*np.sin(np.pi*Vv)*U**3)[...,None]           # 自由縁は凹
    ry=RY(P[...,0],P[...,2]); 
    if not lift: P[...,1]=np.maximum(ry+.03+tau/2-.22*sm(.8,1,Vv),P[...,1]*(1-sm(0,.18,Vv))+(ry+.03+tau/2)*sm(0,.18,Vv)-.22*sm(.8,1,Vv)); P[...,1]=np.maximum(gaussian_filter(P[...,1],1.0,mode='nearest'),ry+.02+tau/2-.25*sm(.75,1,Vv))
    else:
        P[...,1]-=.32*np.sin(np.pi*Vv)*np.sin(np.pi*np.clip(U,.12,1)*.8+.3); P[...,1]=np.maximum(P[...,1],ry+.03+tau/2-.25*sm(.8,1,Vv)); P=P+(np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1))/(np.linalg.norm(np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)),axis=-1,keepdims=True)+1e-9))*(.05*np.sin(U*17+Vv*2)*Vv*(1-Vv)*4)[...,None]
    n=np.cross(np.gradient(P,axis=0),np.gradient(P,axis=1)); n/=np.linalg.norm(n,axis=-1,keepdims=True)+1e-9
    if n[...,1].mean()<0: n=-n
    return P,n
S={}
for nm,C,l in (('0',Cr,0),('1',Cl,1)): S[nm]=sheet(C,l)
def slab(P,n): return np.concatenate([(P+n*tau[...,None]/2).reshape(-1,3),(P-n*tau[...,None]/2).reshape(-1,3)])
M=nu*nv; F=[]; q=lambda i,j: i*nv+j
for i in range(nu-1):
    for j in range(nv-1): a,b,c,d=q(i,j),q(i+1,j),q(i+1,j+1),q(i,j+1); F+=[(a,b,c),(a,c,d),(a+M,c+M,b+M),(a+M,d+M,c+M)]
rim=[q(i,0) for i in range(nu)]+[q(nu-1,j) for j in range(1,nv)]+[q(i,nv-1) for i in range(nu-2,-1,-1)]+[q(0,j) for j in range(nv-2,0,-1)]
for a,b in zip(rim,rim[1:]+rim[:1]): F+=[(a,a+M,b),(b,a+M,b+M)]
F=np.array(F); sl0=slab(*S['0']); sl1=slab(*S['1'])
if vol(sl0,F)<0: F=F[:,::-1]
# 虫垂動脈：自由縁の近くを先端へ向かい、虫垂へ枝を出す（脂肪の中にあり、腹膜越しにうっすら盛り上がって見える）
def on(st,uu,vv,off): 
    P,n=S[st]; from scipy.ndimage import map_coordinates as mc
    c=[np.asarray(uu)*(nu-1),np.asarray(vv)*(nv-1)]; g=lambda f: mc(f,c,order=1,mode='nearest'); p=np.stack([g(P[...,i]) for i in range(3)],1); m=np.stack([g(n[...,i]) for i in range(3)],1); return p+m*(g(tau)/2+off)[:,None]
t=np.linspace(0,1,34); art=[(np.interp(t,[0,.25,.7,1],[.93,.9,.9,.96]),np.interp(t,[0,1],[.97,.05]),.075,.05)]
for u1,v0,u0 in ((.2,.74,.9),(.4,.6,.9),(.58,.45,.9),(.75,.3,.9)): w=np.linspace(0,1,16); art.append((u0+(u1-u0)*w+.03*np.sin(w*7),v0+(.04-v0)*w**1.15,.05,.032))
V0,V1,Fm,col=[sl0],[sl1],[F],[]; fat=A(0xd8,0x9e,0x3c); red=A(0xc0,0x6c,0x3c); nvtx=len(sl0)
yel=.5+.5*lump; cc=(fat*(1-.16*yel[...,None])+A(0xe8,0xc0,0x78)*.16*yel[...,None]); thin=sm(.16,.08,tau)[...,None]; cc=cc*(1-.4*thin)+A(0xe2,0xb8,0x92)*.4*thin; col=[cc.reshape(-1,3),cc.reshape(-1,3)]
for uu,vv,ra,rb in art:
    rr=np.linspace(ra,rb,len(uu)); a0,f=tube(on('0',uu,vv,-ra*.6),rr,7); a1,_=tube(on('1',uu,vv,-ra*.6),rr,7)
    if vol(a0,f)<0: f=f[:,::-1]
    V0.append(a0);V1.append(a1);Fm.append(f+nvtx);nvtx+=len(a0);col.append(np.repeat(red[None],len(a0),0))
m0,m1,Fm,col=np.vstack(V0),np.vstack(V1),np.vstack(Fm),np.vstack(col)
# 虫垂動脈の本幹（アトラス用）：回結腸動脈から回腸の後ろを通って間膜の自由縁へ
aA=Z['appA.V'].astype(float); st=aA[np.abs(aA[:,2]-2.9)<.15].mean(0); g=on('0',art[0][0],art[0][1],0)
ap,_=curve([st,(-5.42,2.0,4.4),(-5.5,1.75,5.6),(-5.62,float(RY(-5.62,6.9))+.05,6.9),(-5.8,float(RY(-5.8,7.9))+.1,7.9),*g[::7]],90); aV,aF=tube(ap,np.linspace(.11,.05,90),8)
g1=on('1',art[0][0],art[0][1],0); ap1,_=curve([st,(-5.42,2.0,4.4),(-5.5,1.75,5.6),(-5.62,float(RY(-5.62,6.9))+.05,6.9),(-5.8,float(RY(-5.8,7.9))+.1,7.9),*g1[::7]],90); aV1,_=tube(ap1,np.linspace(.11,.05,90),8)
if vol(aV,aF)<0: aF=aF[:,::-1]
# ---- 陰（まわりに遮られる割合） ----
ca=(Z['colA.V'].astype(float),Z['colA.F']); re=(rv,Z['ret.F'])
def ao(V,F,occ,R=3.0,n=110):
    a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; fn=np.cross(b-a,c-a); vn=np.zeros_like(V)
    for k in range(3): np.add.at(vn,F[:,k],fn)
    vn/=np.linalg.norm(vn,axis=1)[:,None]+1e-9; tr=[BVHTree.FromPolygons(v.tolist(),f.tolist()) for v,f in occ]; out=np.zeros(len(V)); i=np.arange(n)+.5; ph=np.pi*(1+5**.5)*i; ct=np.sqrt(1-i/n); s=np.sqrt(i/n); L=np.stack([s*np.cos(ph),s*np.sin(ph),ct],1)
    for j,(p,nn) in enumerate(zip(V,vn)):
        t1=np.cross(nn,[0,1.,0] if abs(nn[1])<.9 else [1.,0,0]); t1/=np.linalg.norm(t1); D=L@np.stack([t1,np.cross(nn,t1),nn]); o=Vector(p+nn*.03); h=0
        for d in D:
            dv=Vector(d); m=R
            for t_ in tr:
                x=t_.ray_cast(o,dv,m)[3]
                if x is not None and x<m: m=x
            h+=m/R if m<R else 1
        out[j]=h/n
    return out
out=dict(app0=app0,app1=app1,appF=Fa,m0=m0,m1=m1,mF=Fm,mC=col,aV=aV,aV1=aV1,aF=aF)
out['app.ao0']=ao(app0,Fa,[(app0,Fa),(m0,Fm),ca,re]); out['app.ao1']=ao(app1,Fa,[(app1,Fa),(m1,Fm),ca,re]); out['m.ao0']=ao(m0,Fm,[(app0,Fa),(m0,Fm),ca,re]); out['m.ao1']=ao(m1,Fm,[(app1,Fa),(m1,Fm),ca,re])
np.savez_compressed(B+'appx.npz',**out); print({k:v.shape for k,v in out.items()}); print('AO',[(k,out[k].min().round(2),out[k].mean().round(2)) for k in out if 'ao' in k]); print('grasp',Cl[int(N*.86)].round(2),'root',Ro[-1].round(2),'base',Cr[3].round(2))
