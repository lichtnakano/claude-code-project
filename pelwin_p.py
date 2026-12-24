# 岬角：S状結腸間膜の右で後腹膜を縦に開いた形（直腸の授動・仙骨膣固定術のはじめの視野）
s=1; Y_=lambda x,z:(x,float(samp(-post,np.array([[x,3.,z]]))[0]),z)
def on(x,z):                                                # 後腹膜の面の上の点（上から下ろす）
    y=np.linspace(6,-6,400); f=samp(F0,np.c_[np.full(400,x),y,np.full(400,z)]); i=np.argmax((f[:-1]>0)&(f[1:]<=0)); return (x,float(y[i]),z)
ctl=[on(*q) for q in((.2,4.6),(-1.35,4.8),(-2.65,5.6),(-3.0,6.9),(-2.55,8.5),(-2.0,10.0),(-1.6,11.3),(-1.0,12.3),(-.45,12.4),(-.15,11.3),(.05,10.0),(.35,8.8),(.8,7.6),(1.15,6.4),(1.0,5.3))]
p,nn,tk=loop(ctl,s); LP=p; G=cone(p,np.array([-.6,11.,3.]),np.array([-.6,0.,8.4]))
fp=layer('afat',post+.34+.07*noise3w(41,.9)); fs=layer('psac',body('sac')-.10); FD=smin(smax(fp,-(body('sac')-.42),.3),fs,.25)
FL.F=opened(FD,G,kg=.2,ke=.1)
band('disc',[(-1.5,.7,8.15),(-.7,.8,8.15),(.0,.8,8.15),(.8,.7,8.15)],s,[.3,.42,.42,.3],.10,.35,.3,[.1,.12,.12,.1])
Q=[]
for a,m_ in(((-1.9,.6,6.6,.3),7),((-1.7,0,9.2,.3),8),((-1.0,-1.4,11.0,.28),7),((.3,1.2,6.2,.26),6)):
    for _ in range(m_): d_=rw.normal(size=3)*[.35,.2,.7]; Q.append((a[0]+d_[0],a[1]+d_[1],a[2]+d_[2],a[3]*rw.uniform(.6,1.2)))
Q=np.array(Q); Q=Q[samp(G,Q[:,:3])>.35]; blobs('pfat',Q,k=.3,prot=.32)
a_,b_=seg(p,nn,tk,1,8); roll('flap',a_,b_,G,[.3,.45,.42,.36,.24,.24,.24],.2,r=.16,wv=.10,sd=5,sink=2.2,ends=.14); a_,b_=seg(p,nn,tk,8,15); roll('flap',a_,b_,G,[.4,.6,.7,.6,.4],.2,r=.16,wv=.08,sd=8,sink=2.2,ends=.14)
