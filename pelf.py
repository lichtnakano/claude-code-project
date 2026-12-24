# 女性：子宮・卵管・卵巣・靱帯・ダグラス窩（作図。大きさは成人の標準：子宮体の幅 約5cm、卵巣 約3cm、卵管 約10cm）
rot=lambda P,c,a:(lambda q:np.stack([q[...,0],q[...,1]*np.cos(a)+q[...,2]*np.sin(a),-q[...,1]*np.sin(a)+q[...,2]*np.cos(a)],-1))(P-np.asarray(c))
TILT=-.18; UT_PIV=np.array([0,-1.5,16.7]); UT_ANG=np.deg2rad(-62) if VAR=='r' else 0.; UT_TR=np.array([0,.6,.1]) if VAR=='r' else np.zeros(3)      # 子宮の長軸：子宮底が腹側・やや頭側（前傾）。r では峡部を軸に背側・頭側へ倒す
def UM(p): c_,s_=np.cos(UT_ANG),np.sin(UT_ANG); d=np.asarray(p,float)-UT_PIV; return UT_PIV+np.stack([d[...,0],d[...,1]*c_-d[...,2]*s_,d[...,1]*s_+d[...,2]*c_],-1)+UT_TR
UC=UM([0,1.55,15.55]); UC2=UM([0,-.4,16.15]); CC_=np.array([0,-1.45,16.75]); TU=TILT+UT_ANG; EXTRA|=dict(UC=UC,UC2=UC2,CC=CC_,TILT=TILT,TU=TU)
FL.an(lambda P:ellip(rot(P,CC_,TILT),(0,0,0),(1.55,1.9,1.15)),CC_-3,CC_+3,.7)          # 頸部〜峡部
UC3=(UC2+CC_)/2+np.array([0,.25,0]); EXTRA['UC3']=(UC3,TILT+UT_ANG*.75,(1.6,1.75,1.3)) if VAR=='r' else None
if VAR=='r': FL.an(lambda P:ellip(rot(P,UC3,TILT+UT_ANG*.75),(0,0,0),(1.6,1.75,1.3)),CC_-4,CC_+4,.8)
def uter(P): return smin(ellip(rot(P,UC,TU),(0,0,0),(2.45,2.35,1.7)),ellip(rot(P,UC2,TU),(0,0,0),(1.75,1.9,1.35)),1.0)
FL.an(uter,UC-4,UC+4,.35)
CORN=UM([2.05,2.75,15.15])
RL=np.array([UM([1.9,3.1,15.25]),(3.0,3.75,15.15),(4.1,4.3,14.95),(5.0,4.7,14.65),(RING[0],4.95,RING[1])]) if VAR!='r' else np.array([UM([1.85,3.1,15.25]),(2.9,1.35,12.5),(3.85,2.85,13.2),(4.8,4.1,13.85),(RING[0],4.95,RING[1])])
TUBE=np.array([CORN+[-.2,-.05,-.05],(2.75,2.75,14.75),(3.4,2.45,14.2),(3.95,1.75,13.75),(4.15,.75,13.55),(4.05,-.25,13.75),(3.75,-1.0,14.2),(3.35,-1.35,14.65)])
if VAR=='r': TUBE=np.array([CORN+[-.2,-.1,.05],(2.75,-.6,12.45),(3.25,-.85,12.8),(3.55,-1.2,13.3),(3.6,-1.7,13.9),(3.4,-2.1,14.5),(3.05,-2.35,14.9)])
OV=np.array([3.1,.05,14.95]) if VAR!='r' else np.array([2.85,-1.5,13.9]); OVL=np.array([CORN+[-.25,-.75,.2],(2.4,1.35,15.3),(2.75,.95,15.1)]) if VAR!='r' else np.array([CORN+[-.2,-.6,.4],(2.35,-1.1,13.2),(2.6,-1.3,13.5)])
IP=np.array([(3.55,2.3,5.6),(3.95,1.95,7.6),(4.25,1.55,9.6),(4.35,1.1,11.4),(4.2,.6,13.0),(3.85,.2,14.1)])
IPC=np.array([(3.95,2.35,4.4),(4.05,2.5,6.2),(4.0,2.45,8.2),(3.85,2.15,10.2),(3.65,1.65,12.0),(3.45,1.1,13.4),(3.3,.75,14.2)])      # 骨盤漏斗靱帯：総腸骨動脈の分かれ目の外側で骨盤入口を越え、卵巣の卵管側の端へ
if VAR=='r': IPC[4:]=[(3.6,1.4,12.0),(3.4,.4,12.9),(3.1,-.6,13.5)]
USL=np.array([(0,-2.75,16.55),(.7,-2.95,16.45),(1.4,-3.35,16.15),(2.05,-3.9,15.6),(2.6,-4.45,14.8),(2.95,-4.8,13.8),(3.05,-4.6,12.7)])
# 側壁を開く視野（s）では、右の付属器を内側・頭側へよけておく
TUBE_S=np.array([(1.85,2.7,15.1),(2.35,3.3,14.3),(2.15,3.75,13.3),(1.55,3.85,12.3),(.8,3.55,11.6),(.1,3.0,11.2),(-.5,2.4,11.2)]); OV_S=np.array([1.05,1.45,12.85]); OVL_S=np.array([(1.8,2.0,15.3),(1.6,1.7,14.6),(1.3,1.5,14.0)]); IPC_S=np.array([(3.95,2.35,4.4),(3.45,2.9,6.2),(2.55,3.3,8.0),(1.8,3.2,9.8),(1.35,2.75,11.3),(1.15,2.2,12.3)]); T0_=(TUBE,OV,OVL,IPC)
for s in(1,-1):
    m=np.array([s,1,1.]); sd_=VAR=='s' and s<0; TUBE,OV,OVL,IPC=(TUBE_S,OV_S,OVL_S,IPC_S) if sd_ else T0_
    # 広間膜：卵管の下に張る薄い膜（中膜）。卵管と土台（floor の広間膜）の間を埋める
    if VAR=='r':                                            # 円靱帯から膀胱の外側へ、子宮広間膜の前葉が張る
        t=curve(RL*m,step=.09); Q=[];R=[]
        for p_,u_ in zip(t[:int(len(t)*.8)],np.linspace(0,.8,int(len(t)*.8))):
            b_=np.array([p_[0]*(1-.12*(1-u_)),p_[1]*.72+.15,16.7-.5*u_]); k_=max(2,int(np.linalg.norm(b_-p_)/.09)); w_=np.linspace(0,1,k_)[:,None]; sg_=np.sin(np.pi*w_)*np.array([[0,.0,.0]]); Q.append(p_*(1-w_)+b_*w_+sg_); R.append(np.full(k_,.18)+.08*w_[:,0])
        FL.add(part('bl'+S_(s),Pts(np.vstack(Q),np.concatenate(R)),.16),.45)
    t=curve(TUBE*m,step=.08); n_=len(t); u=np.linspace(0,1,n_); Q=[];R=[]
    for p_,u_ in zip(t[:int(n_*.86)],u):
        b_=np.array([p_[0]*.93,p_[1]*.8-.1,15.9-.35*(p_[1]-.4)]); k_=max(2,int(np.linalg.norm(b_-p_)/.09)); w_=np.linspace(0,1,k_)[:,None]; Q.append(p_*(1-w_)+b_*w_); R.append(np.full(k_,.1))
    if not sd_: FL.add(part('bl'+S_(s),Pts(np.vstack(Q),np.concatenate(R)),.12),.25)
    # 子宮円索・卵巣提索・卵巣固有靱帯・仙骨子宮靱帯
    q=curve(RL*m); u=np.linspace(0,1,len(q)); FL.add(part('rl'+S_(s),Pts(q,np.interp(u,[0,.15,.6,1],[.34,.25,.2,.17])),.2),.45)
    c=curve(IPC*m,step=.09); u=np.linspace(0,1,len(c)); 
    if sd_: EXTRA['ipS']=c; FL.add(part('ip'+S_(s),Pts(c,np.interp(u,[0,.2,.7,1],[.2,.27,.27,.24])),.2),.5)
    if not sd_:
      p_,nn=FL.proj(c); nn=gaussian_filter(nn,(9,0),mode='nearest'); nn/=np.linalg.norm(nn,axis=1)[:,None]; on_=gaussian_filter(p_+nn*np.interp(u,[0,.2,.6,.8,1],[-.05,.1,.2,.32,.4])[:,None],(7,0),mode='nearest'); w_=sm(.62,.97,u)[:,None]; c=on_*(1-w_)+c*w_
      web('ip'+S_(s),c,np.interp(u,[0,.15,.5,1],[.1,.17,.2,.22]),np.interp(u,[0,.2,.7,1],[.1,.3,.34,.2]),.8,np.interp(u,[0,.2,.8,1],[0,.16,.14,0]),w=.35)
    q=curve(OVL*m); FL.add(part('ovl'+S_(s),Pts(q,np.linspace(.2,.15,len(q))),.2),.3)
    q=curve(USL*m); u=np.linspace(0,1,len(q)); p_,nn=FL.proj(q); up=sm(.15,.35,u)[:,None]; q=q*(1-up)+(p_+nn*np.interp(u,[.15,.4,.75,1],[.42,.58,.4,.0])[:,None])*up; q=gaussian_filter(q,(4,0),mode='nearest'); FL.add(part('usl'+S_(s),Pts(q,np.interp(u,[0,.2,.6,1],[.42,.4,.38,.3])),.34),.85)
    # 卵管：峡部は細く、膨大部は太くうねる
    t=curve(TUBE*m,step=.05); u=np.linspace(0,1,len(t)); wv=np.stack([.07*np.sin(u*34+s),.1*np.sin(u*27+1),.09*np.cos(u*31)],1)*sm(.3,.55,u)[:,None]; r=np.interp(u,[0,.1,.35,.6,.85,1],[.32,.21,.21,.33,.4,.46]); t=t+wv; EXTRA['tube'+S_(s)]=t
    i_=int(len(t)*.45); part('tube'+S_(s),Pts(t[:i_+3],r[:i_+3]),.2); part('ampu'+S_(s),Pts(t[i_:],r[i_:]),.2); FL.add(Pts(t,r),.16)
    # 卵巣：広間膜の後面から卵巣間膜でぶら下がる
    oc=OV*m; ax1=np.array([s*.32,.52,-.42]); ax1=ax1/np.linalg.norm(ax1); ax2=np.cross(ax1,[s*1.,0,.2]); ax2/=np.linalg.norm(ax2); ax3=np.cross(ax1,ax2); M_=np.stack([ax1,ax2,ax3])
    FL.an(lambda P:ellip((P-oc)@M_.T,(0,0,0),(1.65,1.0,.82))+.05*np.sin(P[...,0]*4.1+s)*np.sin(P[...,1]*3.7)*np.sin(P[...,2]*4.4+1),oc-2.6,oc+2.6,.14)
    EXTRA['ov'+S_(s)]=(oc,M_,(1.65,1.0,.82))
