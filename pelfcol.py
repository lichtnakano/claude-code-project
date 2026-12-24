rot=lambda P,c,a:(lambda q:np.stack([q[...,0],q[...,1]*np.cos(a)+q[...,2]*np.sin(a),-q[...,1]*np.sin(a)+q[...,2]*np.cos(a)],-1))(P-np.asarray(c))
X_=pickle.load(open(B+f'extra_{name_}.pkl','rb')); TILT,UC,UC2,CC_,TU=(X_[k] for k in('TILT','UC','UC2','CC','TU'))
mix_=lambda h,w: c.__iadd__((lin(hx(h))-c)*np.clip(np.asarray(w),0,1)[:,None])
du=smin(ellip(rot(V,UC,TU),(0,0,0),(2.45,2.35,1.7)),ellip(rot(V,UC2,TU),(0,0,0),(1.75,1.9,1.35)),1.0)
if X_.get('UC3'): du=smin(du,ellip(rot(V,X_['UC3'][0],X_['UC3'][1]),(0,0,0),X_['UC3'][2]),.6)
dc=ellip(rot(V,CC_,TILT),(0,0,0),(1.55,1.9,1.15))
sp=np.isin(lab,['tubeL','tubeR','ampuL','ampuR','rlL','rlR','ovlL','ovlR'])
w=.9*np.exp(-(np.maximum(dc,0)/.4)**2)*(~sp); mix_(0xdda89f,.75*w); m=(dc<.25)&~sp&(lab!='blad'); lab[m]='cerv'
w=np.exp(-(np.maximum(du,0)/.16)**2)*(~sp); mix_(0xca7a7a,.95*w); mix_(0xe6a8a2,.35*w*np.clip(.5+.6*n2,0,1)); m=(du<.12)&~sp; lab[m]='uter'; q_=rot(V,UC,TU); lab[m&(q_[:,1]>1.0)]='fund'
bl=((0,2.0,19.1),(3.1,2.9,1.75)); lab[(z>16.4)&(y>-.6)&(ax<2.6)&(du>.12)&(ellip(V,*bl)>.25)&(y<3.4)]='vup'
lab[(z>16.9)&(y<-2.3)&(ax<2.0)&(dc>.25)]='pod'; lab[(z>15.7)&(y<-3.3)&(ax<1.7)&(lab=='rect')]='pod'; mix_(0xdfa273,.35*((z>16.6)&(y<-2.3)&(ax<2.2)))
for s in 'LR':
    c_o,M_o,r_o=X_['ov'+s]; d=ellip((V-c_o)@M_o.T,(0,0,0),r_o); w=np.exp(-(np.maximum(d-.03,0)/.09)**2); mix_(0xf0ecd6,.97*w); mix_(0xd2b6aa,.22*w*np.clip(n2,0,1)); lab[d<.13]='ov'+s
