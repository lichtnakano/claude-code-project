# 腹膜を開いた所の色と名前（pelcol.colour から exec する）
W_=pickle.load(open(B+f'win_{name_}.pkl','rb')); g=samp(W_['G'].astype('f4'),V); f0=samp(W_['F0'].astype('f4'),V); raw=(g>-.12)&(f0<-.035); LB=[n for n,_ in W_['lay']]; S=np.stack([samp(f.astype('f4'),V) for _,f in W_['lay']],1); k=S.argmin(1); lw=np.array(LB,dtype=object)[k]
LC={'tfas':0xc07a66,'psfa':0xab5a50,'pubb':0xd6a88f,'obin':0xb4625a,'pfat':0xe0af62,'retz':0xe2b469,'blad2':0xdf9f8c,'sfat':0xe2b469,'prsp':0xdda868,'pvsp':0xdda868,'levt':0xa9584e,'psac':0xdcb9a2,'afat':0xe0b478,'mleaf':0xd9a08a,'card':0xdcb08a}
cr=np.stack([lin(hx(LC[n])) for n in LB])[k]; e=np.sort(S,1); t=np.clip((e[:,1]-e[:,0])/.35,0,1)[:,None]; k2=np.argsort(S,1)[:,1]; cr=cr*(.5+.5*t)+np.stack([lin(hx(LC[n])) for n in LB])[k2]*(.5-.5*t)     # 層の境目はなめらかに混ぜる
fz=np.clip(.35+.55*n1+.3*n2,0,1)[:,None]; fatc=lin(hx(0xe2b260)); wf=np.where(np.isin(lw,['tfas','psfa','obin','psac','blad2']),.30,.0)[:,None]; cr=cr*(1-wf*fz)+fatc*wf*fz      # 残った脂肪と疎性組織
wh=np.clip(.2+.6*n2-.3*n1,0,1)[:,None]*np.where(np.isin(lw,['tfas','psfa','levt','obin','psac']),.2,.07)[:,None]; cr=cr*(1-wh)+lin(hx(0xf0dccb))*wh      # 筋膜の白み
w=(sm(-.12,.1,g)*sm(-.03,-.12,f0))[:,None]; c=c*(1-w)+cr*w; m=raw&(w[:,0]>.5); lab[m]=lw[m]
if name_[1]=='t':
    xl=np.interp(z,IEA[::-1,2],IEA[::-1,0]); m2=m&(lw=='tfas')&(ax<np.minimum(xl,3.7)-.15)&(y>5.4); lab[m2&(ax<2.9)]='rabd'; w=.7*sm(3.3,2.7,ax)*m2; c=c+(lin(hx(0xb5564c))-c)*w[:,None]; d_,_=dlig(x,z); lab[m&(lw=='tfas')&(ax>2.4)&(ax<xl)&(d_<3.0)&(d_>.2)]='hesm'
# 切開縁：腹膜の断面と縁の白み
ed=np.exp(-((g+.02)/.10)**2)*(f0>-.42)*(f0<.12); c=c+(lin(hx(0xf3ddca))-c)*(.75*ed)[:,None]; lab[(np.abs(g+.02)<.09)&(f0>-.36)&(f0<-.03)]='cute'
WP_=('coop','iptr','drng','frng','pfat','flap','card','disc','mleaf'); best=np.full(len(V),9.)
for nm,Q,R,wd in parts:
    if nm not in WP_: continue
    dd=Pts(Q,R).d(V,far=1.4,k=5); h,a,s_=PC[nm]; w=a*np.exp(-(np.maximum(dd,0)/s_)**2); hh=lin(hx(h)); 
    if nm=='flap': hh=hh*(1+.12*n2[:,None])+(lin(hx(0xdca052))-hh)*np.clip(.25+.6*n1+.4*n2,0,.8)[:,None]
    c=c+(hh-c)*w[:,None]; q=(dd<min(wd,.16))&(dd<best); best[q]=dd[q]; lab[q]=nm
