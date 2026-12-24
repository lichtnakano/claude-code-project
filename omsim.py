"""頭側へめくった大網の形（1）：横行結腸の大網ひもを折り目にして、前掛けの部分を布として胃・肝の上へ落とす（Blender のクロス）→ om/sim.npz
  単位は 1 cm = 0.1 Blender unit。衝突：臓器の上面（高さの格子）と、折り返さずに残る胃結腸間膜。天井：気腹した腹壁。"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,time; sys.path.insert(0,ROOT); import numpy as np, json, base64
import bpy
from scipy.spatial import Delaunay, cKDTree
from scipy.ndimage import gaussian_filter, grey_dilation, binary_closing, binary_opening, label
from scipy.interpolate import RegularGridInterpolator as RGI, PchipInterpolator
from skimage.measure import find_contours
from omcom import unfolder
B=ROOT; t0=time.time(); d=json.load(open(B+'om/dump.json')); H=np.array(d['hang']).reshape(-1,3); F=np.array(d['idx']).reshape(-1,3); rng=np.random.default_rng(3)
X2=lambda a,b:a[:,0]*b[:,1]-a[:,1]*b[:,0]
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1))
org={k:(np.array(v['p']).reshape(-1,3),np.array(v['i']).reshape(-1,3)) for k,v in d['o'].items()}
# ---- 折り目：横行結腸の大網ひも（鍵名 tMeso）。両端は結腸の曲がりに沿って延ばす ----
A=json.load(open(B+'src/lx_add.json')); T=np.frombuffer(base64.b64decode(A['tMeso']['line']),'<i2').reshape(-1,3)/100.; T=T[(np.abs(T[:,0])<7.6)&(T[:,2]<-3)&(T[:,1]>4)]; T=T[np.argsort(T[:,0])]; xs=np.arange(-7,7.1,1.); hz=np.array([T[np.abs(T[:,0]-x)<.6][:,2].mean() for x in xs]); hy=np.array([T[np.abs(T[:,0]-x)<.6][:,1].mean() for x in xs])
xe=np.r_[-11.5,-9.5,xs,9,11.5]; hz=np.r_[hz[0]+.3,hz[0]+.1,hz,hz[-1]-.7,hz[-1]-1.6]; hy=np.r_[hy[0]-1.6,hy[0]-.9,hy,hy[-1]-.6,hy[-1]-1.4]; xe=np.r_[-14,xe]; hz=np.r_[hz[0],hz]; hy=np.r_[hy[0]-1.2,hy]; ZH=PchipInterpolator(xe,hz); YH=PchipInterpolator(xe,hy); print('折り目 z',[round(float(ZH(x)),1) for x in range(-10,12,2)],'y',[round(float(YH(x)),1) for x in range(-10,12,2)])
# ---- 臓器の上面 ----
h=.2; X=np.arange(-15,15.01,h); Zz=np.arange(-22,3.01,h); TOP=np.full((len(X),len(Zz)),-9.)
def raster(V,I):
    for t in I:
        a=V[t]; u=(a[:,0]-X[0])/h; w=(a[:,2]-Zz[0])/h; i0,i1=int(np.ceil(u.min())),int(np.floor(u.max())); j0,j1=int(np.ceil(w.min())),int(np.floor(w.max()))
        if i1<0 or j1<0 or i0>=len(X) or j0>=len(Zz) or i1<i0 or j1<j0: continue
        q=(w[1]-w[2])*(u[0]-u[2])+(u[2]-u[1])*(w[0]-w[2])
        if abs(q)<1e-9: continue
        ii,jj=np.meshgrid(np.arange(max(0,i0),min(len(X)-1,i1)+1),np.arange(max(0,j0),min(len(Zz)-1,j1)+1),indexing='ij'); l0=((w[1]-w[2])*(ii-u[2])+(u[2]-u[1])*(jj-w[2]))/q; l1=((w[2]-w[0])*(ii-u[2])+(u[0]-u[2])*(jj-w[2]))/q; m=(l0>=-1e-6)&(l1>=-1e-6)&(l0+l1<=1+1e-6); y=l0*a[0,1]+l1*a[1,1]+(1-l0-l1)*a[2,1]; TOP[ii[m],jj[m]]=np.maximum(TOP[ii[m],jj[m]],y[m])
for k in('stom','colT','colA','colD','liver','gb','duod','lomen','spleen','panc','hdl','cov','ret'): raster(*org[k])
wt=np.array(d['wt']).reshape(81,65).T; WT=RGI((np.arange(65)*.5-16,np.arange(81)*.5-22),wt,bounds_error=False,fill_value=None); C=TOP.copy(); C[C<-5]=np.nan
env=np.where(np.isnan(C),-1.,C); env=grey_dilation(env,size=(3,3)); E=gaussian_filter(env,1.2); E=np.maximum(E,env-.05); TO=RGI((X,Zz),E,bounds_error=False,fill_value=None)                 # 臓器だけの上面
bx=np.round(H[:,0]).astype(int); za={k:H[bx==k][:,2].min() for k in np.unique(bx)}; ka=np.array(sorted(za)); va=np.array([za[k] for k in ka]); [va.__setitem__(slice(None),np.convolve(np.pad(va,1,mode='edge'),[.25,.5,.25],'valid')) for _ in range(6)]; ZA=lambda x:np.interp(x,ka,va)      # 付着線（大彎）
XE=np.linspace(-13.5,12,103); yh=YH(XE); tp=TO(np.stack([XE,ZH(XE)],1))+.08; w_=sm(6.2,8.2,np.abs(XE)); yh=yh*(1-w_)+np.maximum(tp,yh-1.5)*w_; yh=np.maximum(yh,tp); yh=gaussian_filter(yh,2.2); YH=PchipInterpolator(XE,yh); print('折り目の高さ（補正後）',[round(float(YH(x)),1) for x in range(-10,12,2)])
gX,gZ=np.meshgrid(X,Zz,indexing='ij')
TOP[:]=-9.; keep=(H[F][:,:,2]<ZH(H[F][:,:,0])+.25).all(1); raster(H,F[keep]); hk=np.where(TOP>-5,TOP,np.nan); m_=~np.isnan(hk); f0=gaussian_filter(np.where(m_,hk,0.),1.2)/np.maximum(1e-6,gaussian_filter(m_.astype(float),1.2)); wk=gaussian_filter(m_.astype(float),1.); hb=sm(-1.6,0,gZ-ZH(gX)); hk=f0*(1-hb)+(YH(gX)+.16)*hb      # 残す部分（大彎〜大網ひも）は垂れた状態のまま。折り目へ向けて低くする
sup=gaussian_filter(np.maximum(E,2.5),8)-.7; gr=np.hypot(*np.gradient(gaussian_filter(np.where(np.isfinite(hk),hk,0),1.),h)); E2=np.maximum(E+.08,np.where(wk>.35,hk+np.minimum(.6,.12*np.sqrt(1+gr**2)),-9)); E2=np.maximum(E2,sup); E2=np.maximum(gaussian_filter(E2,.9),E2-.03); TP=RGI((X,Zz),E2,bounds_error=False,fill_value=None)
Es=gaussian_filter(np.maximum(E2,3.),9); Es=np.maximum(Es,E2); Es=gaussian_filter(Es,3)+.15; TS=RGI((X,Zz),Es,bounds_error=False,fill_value=None)      # はじめの形に使う、なだらかな覆い
# ---- 布：前掛けの輪郭（x-z へ投影）を、間隔 0.36 cm の三角形で埋める ----
N0=np.zeros_like(H); f3=np.cross(H[F[:,1]]-H[F[:,0]],H[F[:,2]]-H[F[:,0]]); [np.add.at(N0,F[:,q],f3) for q in range(3)]; N0/=np.linalg.norm(N0,axis=1)[:,None]; U=unfolder(H,N0)(H); g=.1; gx=np.arange(-14,13,g); gz=np.arange(-14,18,g); M=np.zeros((len(gx),len(gz)),bool)
for t in F:
    a=U[t]; u=(a[:,0]-gx[0])/g; w=(a[:,1]-gz[0])/g; q=(w[1]-w[2])*(u[0]-u[2])+(u[2]-u[1])*(w[0]-w[2])
    if abs(q)<1e-9: continue
    ii,jj=np.meshgrid(np.arange(int(np.ceil(u.min())),int(u.max())+1),np.arange(int(np.ceil(w.min())),int(w.max())+1),indexing='ij'); l0=((w[1]-w[2])*(ii-u[2])+(u[2]-u[1])*(jj-w[2]))/q; l1=((w[2]-w[0])*(ii-u[2])+(u[0]-u[2])*(jj-w[2]))/q; m=(l0>=0)&(l1>=0)&(l0+l1<=1); M[ii[m],jj[m]]=1
GX,GZ=np.meshgrid(gx,gz,indexing='ij'); M&=GZ>ZH(GX)-.0; M=binary_closing(M,iterations=3); M=gaussian_filter(M.astype(float),3)>.5; M&=GZ>ZH(GX); lb,_=label(M); M=lb==np.bincount(lb[lb>0]).argmax(); c=max(find_contours(np.pad(gaussian_filter(M.astype(float),1),1),.5),key=len); c=(c-1)*g+[gx[0],gz[0]]
l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(c,axis=0),axis=1))]; st=.36; m=int(l[-1]/st); bd=np.stack([np.interp(np.linspace(0,l[-1],m,endpoint=False),l,c[:,i]) for i in(0,1)],1); px=np.arange(-14,13,st); pts=np.array([(x+(j%2)*st/2,z) for j,z in enumerate(np.arange(-14,18,st*.866)) for x in px]); pts+=rng.normal(0,.03,pts.shape)
MI=RGI((gx,gz),M.astype(float),bounds_error=False,fill_value=0); pts=pts[(MI(pts)>.99)&(cKDTree(bd).query(pts)[0]>st*.6)]; Q=np.vstack([bd,pts]); D=Delaunay(Q).simplices; D=D[MI(Q[D].mean(1))>.5]; a=Q[D]; ar=X2(a[:,1]-a[:,0],a[:,2]-a[:,0]); D=D[np.abs(ar)>1e-4]; ar=X2(Q[D][:,1]-Q[D][:,0],Q[D][:,2]-Q[D][:,0]); D=np.where((ar>0)[:,None],D[:,::-1],D)
S=Q[:,1]-ZH(Q[:,0]); print('布',len(Q),len(D),'長さ s 最大 %.1f'%S.max(),'幅',Q[:,0].min().round(1),Q[:,0].max().round(1),'%.1fs'%(time.time()-t0))
np.savez(B+'om/cloth.npz',Q=Q,D=D,S=S,E=E,X=X,Z=Zz)
# ---- はじめの形：臓器の上に浮かせて、頭側へ折り返した位置（縦は詰める） ----
SH=float(sys.argv[1]) if len(sys.argv)>1 else .8; CZ=float(sys.argv[2]) if len(sys.argv)>2 else .60; NF=int(sys.argv[3]) if len(sys.argv)>3 else 90
x0=Q[:,0]; zh=ZH(x0); z1=zh-S*CZ; zz_=np.arange(-20,-3.9,.4); xx_=np.arange(-14,14.01,.1); ARC=np.zeros((len(zz_),len(xx_)))                       # 左右は、覆いの面に沿った長さが布の幅と合うように寄せる（急な斜面で布が引き伸ばされていた）
for i,z_ in enumerate(zz_): y_=TS(np.stack([xx_,np.full(len(xx_),z_)],1)); l_=np.r_[0,np.cumsum(np.hypot(np.diff(xx_),np.diff(y_)))]; ARC[i]=l_-np.interp(1.,xx_,l_)
iz=np.clip(np.round((z1+20)/.4).astype(int),0,len(zz_)-1); xa=np.array([np.interp((x-1)*.93,ARC[i],xx_) for x,i in zip(x0,iz)]); f_=sm(.2,4,S); x1=x0*(1-f_)+xa*f_
q1=np.stack([x1,z1],1); y1=np.maximum(TS(q1),TP(q1)+.1)+.12*np.sin(z1*2.1+x1*.5)*sm(.8,3,S)+.10*np.sin(x1*1.7+z1*.6)*sm(.5,3,S); y1=np.minimum(y1,WT(q1)-.7)
hin=S<.36; hs=np.clip(S,0,.36); f=sm(.36,1.6,S); y1=np.where(hin,YH(x0)+.16+.8*hs,(YH(x0)+.45+.5*np.minimum(S-.36,1.5))*(1-f)+y1*f); y1=np.maximum(y1,np.where(hin,-9,TP(q1)+.06)); z1=np.where(hin,zh-.35*S,z1-.12*(1-f)*0)
P0=np.stack([x1,y1,z1],1)
sc=bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
k=.1; toB=lambda V:np.stack([V[:,0],-V[:,2],V[:,1]],1)*k; frB=lambda V:np.stack([V[:,0],V[:,2],-V[:,1]],1)/k                                                       # Blender：z が上（腹側）
def add(n,V,I): me=bpy.data.meshes.new(n); me.from_pydata(toB(V).tolist(),[],I.tolist()); me.update(); o=bpy.data.objects.new(n,me); sc.collection.objects.link(o); return o
Xc=np.arange(-13,13.01,.5); Zc=np.arange(-21.5,-1.9,.5); ii=np.arange(len(Xc)*len(Zc)).reshape(len(Xc),len(Zc)); q=np.stack([ii[:-1,:-1],ii[1:,:-1],ii[1:,1:],ii[:-1,1:]],-1).reshape(-1,4); gxx,gzz=np.meshgrid(Xc,Zc,indexing='ij'); hf=np.stack([gxx.ravel(),TP(np.stack([gxx.ravel(),gzz.ravel()],1)),gzz.ravel()],1); tri=np.vstack([q[:,[0,1,2]],q[:,[0,2,3]]]); n=np.cross(toB(hf)[tri[:,1]]-toB(hf)[tri[:,0]],toB(hf)[tri[:,2]]-toB(hf)[tri[:,0]]); tri=tri if n[:,2].mean()>0 else tri[:,::-1]; low=add('org',hf,tri)
ce=hf.copy(); ce[:,1]=WT(ce[:,[0,2]])-.45; up=add('wall',ce,tri[:,::-1])
for o in(low,up): m_=o.modifiers.new('c','COLLISION'); o.collision.thickness_outer=.012; o.collision.thickness_inner=.2; o.collision.cloth_friction=5; o.collision.damping=.6
cl=add('cloth',P0,D); vg=cl.vertex_groups.new(name='pin'); [vg.add([int(i)],1.0,'REPLACE') for i in np.where(hin)[0]]
rest=np.stack([Q[:,0],np.zeros(len(Q)),Q[:,1]],1)*SH; cl.shape_key_add(name='Basis'); sk=cl.shape_key_add(name='rest'); sk.data.foreach_set('co',toB(rest).ravel()); sk.value=0
cm=cl.modifiers.new('cloth','CLOTH'); s=cm.settings; s.quality=int(sys.argv[4]) if len(sys.argv)>4 else 5; s.mass=.25; s.air_damping=4; s.tension_stiffness=12; s.compression_stiffness=8; s.shear_stiffness=6; s.bending_stiffness=2.2; s.tension_damping=12; s.compression_damping=12; s.shear_damping=8; s.bending_damping=1.5; s.vertex_group_mass='pin'; s.rest_shape_key=sk
c_=cm.collision_settings; c_.use_collision=True; c_.collision_quality=2; c_.distance_min=.012; c_.use_self_collision=(len(sys.argv)>5 and sys.argv[5]=='1'); c_.self_distance_min=.022; c_.self_friction=8; cm.point_cache.frame_end=NF; sc.frame_end=NF
for f in range(1,NF+1):
    sc.frame_set(f)
    if f in(2,5,10,20,40,60,80): print('  コマ',f,'%.1fs'%(time.time()-t0),flush=True)
ev=cl.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=ev.to_mesh(); V=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',V); V=frB(V.reshape(-1,3))
e=np.vstack([D[:,[0,1]],D[:,[1,2]],D[:,[2,0]]]); L=np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1)/np.linalg.norm(rest[e[:,0]]-rest[e[:,1]],axis=1); print('範囲',V.min(0).round(1),V.max(0).round(1),'伸び 中央 %.2f 5%% %.2f 95%% %.2f'%(np.median(L),np.quantile(L,.05),np.quantile(L,.95)),'臓器への食い込み 最大 %.2f'%(TP(V[:,[0,2]])-V[:,1]).max(),'%.1fs'%(time.time()-t0))
np.savez(B+'om/sim.npz',hk=np.where(np.isfinite(f0),f0,0),wk=wk,V=V,Q=Q,D=D,S=S,XE=XE,ZH=ZH(XE),YH=YH(XE),ka=ka,va=va,X=X,Z=Zz,E=E,E2=E2,WX=np.arange(65)*.5-16,WZ=np.arange(81)*.5-22,WT=wt)
