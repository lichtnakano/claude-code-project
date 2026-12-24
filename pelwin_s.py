# 右の骨盤側壁：骨盤漏斗靱帯の外側で腹膜を開き、付属器と広間膜の後葉（尿管が付く）を内側へよけた形
s=-1; zz=np.array([4.4,6.2,8.0,9.8,11.4,12.6,13.6,14.6,15.6,16.6])
TX,TY=np.array([3.95,3.45,2.55,1.85,1.6,1.75,2.0,2.25,2.35,2.2]),np.array([2.35,2.9,3.3,3.2,2.75,2.45,2.3,2.1,1.6,.9])                  # 後葉の上の縁
UR=np.array([(3.0,1.7,5.2),(2.9,1.1,6.8),(2.75,.0,8.1),(2.65,-1.0,9.4),(2.65,-1.8,10.8),(2.7,-2.25,12.2),(2.65,-2.4,13.6),(2.5,-2.35,14.9),(2.25,-2.1,16.0),(1.95,-1.5,17.0)])                                                   # 尿管（後葉の外側面に付く）
BX,BY=np.array([3.0,2.8,2.55,2.45,2.4,2.35,2.35,2.35,2.3,2.2]),np.array([1.6,1.0,-.2,-1.5,-2.9,-3.8,-4.3,-4.5,-4.2,-3.4])                  # 後葉の下の縁（直腸のわき）
z_=AX[2].astype(float); tx,ty,bx,by=(gaussian_filter(np.interp(z_,zz,q),3) for q in(TX,TY,BX,BY)); uq=curve(UR); ux,uy=(np.interp(z_,uq[:,2],uq[:,i]) for i in(0,1)); uy=np.clip(uy,by+.4,ty-.5)
y_=AX[1].astype(float); XL=np.stack([np.interp(y_,[by[k],uy[k],ty[k]],[bx[k],ux[k],tx[k]]) for k in range(len(z_))],1); XL=gaussian_filter(XL,(2.5,2))[None]; YY=y_[None,:,None]; ZZ_=z_[None,None,:]; gy_,gz_=np.gradient(XL[0],H); gn=np.sqrt(1+gy_**2+gz_**2)[None]
side=((-XL-XYZ[...,0])/gn).astype('f4')                       # 後葉より外側で正
sheet=np.maximum.reduce([np.abs(side+.17)-.17,np.broadcast_to(YY-ty[None,None,:],side.shape),np.broadcast_to(by[None,None,:]-.5-YY,side.shape),np.broadcast_to(ZZ_-16.4,side.shape),np.broadcast_to(4.6-ZZ_,side.shape)]).astype('f4')
F0=smin(F0,sheet,.3).astype('f4'); FL.F=F0.copy(); FL0=Fld(F0)
def on(x,z):
    y=np.linspace(6.5,-6,420); f=samp(F0,np.c_[np.full(420,s*x),y,np.full(420,z)]); i=np.argmax((f[:-1]>0)&(f[1:]<=0)); return (x,float(y[i]),z)
ctl=[on(3.75,6.0),on(4.6,6.9),on(5.2,8.4),on(5.55,10.2),on(5.75,12.0),(5.75,3.6,13.4),(5.3,4.0,14.6),(4.75,3.9,15.6),(4.0,3.4,16.2),(3.2,2.9,16.4),(2.7,2.3,16.3),(2.5,2.3,15.3),(2.3,2.6,14.2),(2.05,2.9,12.9),(1.85,3.2,11.4),(2.15,3.55,9.8),(2.75,3.6,8.2),(3.3,3.2,6.8)]
p,nn,tk=loop(ctl,s); LP=p; G=cone(p,np.array([-4.3,8.8,6.6]),np.array([-3.6,0.,13.2]))
UA=np.array([(4.0,-1.75,12.5),(3.85,-1.6,13.5),(3.45,-1.4,14.5),(2.95,-1.25,15.4),(2.45,-1.2,16.05),(1.95,-1.1,16.4)])   # 子宮動脈の走行＝基靱帯の上縁
q=curve(np.vstack([[(4.75,-1.9,13.6)],[(4.3,-1.75,14.1)],[(3.6,-1.6,14.9)],[(2.95,-1.5,15.6)],[(2.35,-1.45,16.2)],[(1.7,-1.5,16.6)]])*[s,1,1],step=.12); Q=[];R=[]
for t in np.arange(0,3.0,.12): Q.append(q+np.array([0,-.95,.30])*t); R.append(np.full(len(q),.17+.10*t))
CARD=Pts(np.vstack(Q),np.concatenate(R))
def solid(o,far=2.5): return np.where((XYZ[...,0]>o.lo[0]-far)&(XYZ[...,0]<o.hi[0]+far)&(XYZ[...,1]>o.lo[1]-far)&(XYZ[...,1]<o.hi[1]+far)&(XYZ[...,2]>o.lo[2]-far)&(XYZ[...,2]<o.hi[2]+far),1,0).astype(bool)
def sdf(o,far=2.0): m=solid(o,far); f=np.full(F0.shape,9.,'f4'); f[m]=o.d(XYZ[m],far); return f
yf=gaussian_filter(np.interp(z_,[4,6,7,9,11,13,15,17],[1.6,.9,.2,-1.5,-3.2,-4.6,-5.0,-5.0]),3)
fl=layer('psfa',body('ips')-.06); fh=layer('sfat',smin(body('hip')-.34,body('obt')-.14,.2)+.06*noise3w(51,.8)); ff=layer('prsp',((YY-yf[None,None,:])/np.sqrt(1+np.gradient(yf,H)**2)[None,None,:]+.09*noise3w(52,.8)).astype('f4')); fv=layer('pvsp',np.broadcast_to(17.9+.12*YY-ZZ_,side.shape)+.07*noise3w(53,.8)); fc=layer('card',sdf(CARD)); fm=layer('mleaf',side)
ub=smin(ellip(XYZ,(0,2.0,19.1),(3.25,3.05,1.95)),smin(uter(XYZ),ellip(rot(XYZ,CC_,TILT),(0,0,0),(1.7,2.0,1.25)),.5),.5).astype('f4'); fu=layer('blad2',ub)
RLp=curve(RL*[s,1,1]); keep=sdf(Pts(RLp,np.full(len(RLp),.2)))
FD=smin(smin(fl,fh,.5),smin(ff,fv,.8),.6); FD=smin(FD,fc,.45); FD=smin(FD,smin(fm,fu,.3),.22); FD=smin(FD,keep,.12)
FL.F=opened(FD,G,kg=.2,ke=.1,deep=6.); EXTRA['UA']=UA; EXTRA['UR']=UR
Q=[]
for a,m_ in(((4.6,-.2,11.5,.3),10),((4.8,-1.2,15.2,.3),8),((3.9,-3.2,12.4,.34),10),((3.6,.3,17.2,.3),7),((3.6,.6,8.4,.28),7),((5.3,1.6,10.6,.26),5)):
    for _ in range(m_): d_=rw.normal(size=3)*[.3,.4,.7]; Q.append((s*(a[0]+d_[0]),a[1]+d_[1],a[2]+d_[2],a[3]*rw.uniform(.6,1.2)))
Q=np.array(Q); Q=Q[samp(G,Q[:,:3])>.35]; blobs('pfat',Q,k=.3,prot=.32)
a_,b_=seg(p,nn,tk,0,6); roll('flap',a_,b_,G,[.4,.8,1.0,1.0,.8,.4],.22,r=.17,wv=.10,sd=5)
