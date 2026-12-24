"""骨盤の作り直し（3）男女それぞれの腹膜の面を組み立てる： python pelbuild.py m|f [check]
   部品（名前・点の群れ・半径）を残しておき、あとで頂点の名前と色を決めるのに使う"""
import sys,time,json,os,numpy as np
from pelsdf import *
SEX=sys.argv[1]; F_=SEX=='f'; t0=time.time(); VAR=sys.argv[2] if len(sys.argv)>2 else ''       # VAR：視野の展開（r 子宮を後方へ、s 右の骨盤側壁、t 右の鼠径部、p 岬角）。面の一部だけが変わる
NAME=SEX+VAR; EXTRA={}
rng=np.random.default_rng(5)
parts=[]                                                    # (名前, Pts, 効く幅)
def part(name,o,w=.35): parts.append((name,o,w)); return o
# ---- 土台：前腹壁＋後腹壁＋側縁 ----
wall=heightSDF(WY.astype('f4'),below=False); post=heightSDF(Y2.astype('f4'))
xc_,a,y0_,y1_=geo.prof(AX[2].astype(float)).T; yc_=y0_+.42*(y1_-y0_)                # 側腹壁：V16 の腹壁の断面（超楕円）の下半分。頭側の縁で段ができないよう、丸みもあわせる（骨盤の高さでは垂直のまま）
t_=np.clip((yc_[None,:]-AX[1][:,None])/(yc_-y0_)[None,:],0,.99); ay=a[None,:]*(1-t_**geo.NE)**(1/geo.NE); w_=sm(9,5.5,AX[2])[None,:]; ay=a[None,:]*(1-w_)+ay*w_
side=((ay[None]-np.abs(AX[0][:,None,None]-xc_[None,None,:]))/np.sqrt(1+np.gradient(ay,H,axis=0)**2)[None]).astype('f4')
# 鼠径靱帯に近い所ほど大きな丸みでつなぐ。頭側の縁（z≈0.45〜2）は V16 の腹壁・後腹膜にぴったりあわせる
# 骨盤側壁：外腸骨血管より下の脂肪
yy=AX[1][None,:,None]; yv=np.interp(AX[2],EIV[:,2],EIV[:,1])[None,None,:]; xw=np.interp(AX[2],XWZ,XWX)[None,None,:]+.45*sm(-2.0,2.6,yy)-.75*sm(-.6,-4.4,yy)+12*sm(0,2.4,yy-yv-.2)**1.5+9*sm(9.6,7.2,AX[2])[None,None,:]+9*sm(7.3,5.9,AX[2])[None,None,:]
gxw=np.gradient(xw,H,axis=1); gzw=np.gradient(xw,H,axis=2); sw=gaussian_filter((xw-np.abs(AX[0][:,None,None]))/np.sqrt(1+gxw**2+gzw**2),1.2).astype('f4'); post=smin(post,sw,1.0)
for s in(1,-1):
    for C,r,pr in((EIV,.56,-.02),(EIA,.56,.04),(IIA,.33,-.06)):
        q=curve((C+([.22,0,0] if C is IIA else [.2,-.28,0] if C is EIV else [.12,-.12,0]))*[s,1,1]); o=part(('eivL','eiaL','iiaL')[(.56,.33).index(r)*2 if C is not EIA else 1] if s>0 else ('eivR','eiaR','iiaR')[(.56,.33).index(r)*2 if C is not EIA else 1],Pts(q,np.full(len(q),r+pr)),.3); g=Fld(post); g.add(o,1.15,far=2.6); post=g.F
w=(sm(4.5,7.5,AX[2])[None,None,:]*sm(8.5,6.5,np.abs(AX[0]))[:,None,None]).astype('f4'); post=post*(1-w)+gaussian_filter(post,2.6)*w          # 骨盤入口の縁は、腹膜下の脂肪でなだらかになる
kz=(.25+1.15*sm(2,7,AX[2]))[None,None,:].astype('f4'); f=smin(wall,post,kz); f=smin(f,side,.5*kz)
FL=Fld(f.astype('f4'))
# ---- 骨盤底（腹膜の底）：z = Zf(x,y) より尾側が組織 ----
GX,GY=np.meshgrid(AX[0],AX[1],indexing='ij'); ax_=np.abs(GX); g2=lambda cx,cy,sx,sy:np.exp(-((ax_-cx)/sx)**2-((GY-cy)/sy)**2)
if F_:
    zbl=16.0-.5*(GY-.4)                                     # 広間膜の高さ
    zf=np.where(True,17.35,0)+0*GX
    lat=sm(1.3,2.0,ax_)*sm(3.6,2.7,GY)*sm(-3.4,-2.2,GY); zf=zf*(1-lat)+zbl.clip(14.8,17.0)*lat
    zf=zf-.45*sm(1.0,2.6,ax_)*sm(-2.4,-3.4,GY)              # 仙骨子宮靱帯より外側（直腸傍窩）は浅い
    zf+=1.35*np.exp(-((ax_)/1.15)**2-((GY+4.0)/.75)**2)     # ダグラス窩
else:
    zf=17.0+.55*np.exp(-((ax_)/1.7)**2-((GY+3.9)/.8)**2)+.25*g2(4.0,2.2,1.0,1.3)-.5*sm(1.8,3.2,ax_)*sm(-3.0,-4.0,GY)
zf=gaussian_filter(zf,2.0)[:,:,None]; gx,gy=np.gradient(zf[:,:,0],H); nf=np.sqrt(1+gx**2+gy**2)[:,:,None]
FL.F=smin(FL.F,((zf-AX[2][None,None,:])/nf).astype('f4'),1.1).astype('f4')
# ---- 膀胱 ----
if F_: bl=(np.array([0,2.0,19.1]),np.array([3.1,2.9,1.75]))
else: bl=(np.array([0,.55,18.75]),np.array([3.35,3.6,2.95]))
FL.an(lambda P:ellip(P,*bl),bl[0]-bl[1]-1.5,bl[0]+bl[1]+1.5,.9)
# ---- 直腸 ----
REC=np.array([(0,-5.1,19.2,1.35),(0,-5.35,17.6,1.4),(.05,-5.35,15.8,1.45),(.15,-5.0,14.2,1.45),(.3,-4.1,12.7,1.4),(.45,-3.0,11.5,1.2)]) if F_ else np.array([(0,-5.0,19.2,1.5),(0,-5.2,17.6,1.6),(.05,-5.2,15.8,1.65),(.15,-4.85,14.2,1.6),(.3,-4.0,12.7,1.5),(.45,-2.9,11.5,1.25)])
q=curve(REC); q[:,3]+=.12*np.sin(np.arange(len(q))*.07*2*np.pi/2.3)      # Kohlrausch ひだに対応する、ごく浅いくびれ
FL.add(part('rect',Pts(q[:,:3],q[:,3]),.8),.7,far=2.2)
# ================= ひだと、腹膜の下を走る管の隆起 =================
S_=lambda s:'L' if s>0 else 'R'
def ridge(name,path,r,prot,k,s=1,far=1.0,w=.35,keep=None):  # 面へ寄せた走行に沿って、prot だけ盛り上げる
    P=np.asarray(path,float)*[s,1,1]; q=curve(P); p,n=FL.proj(q); r=np.broadcast_to(r,len(q)) if np.ndim(r)<1 or len(r)!=len(q) else r
    pr=np.interp(np.linspace(0,1,len(q)),np.linspace(0,1,len(np.atleast_1d(prot))),np.atleast_1d(prot)); u=np.linspace(0,1,len(q)); pr=pr*sm(0,.04,u)*sm(1,.96,u)
    if keep is not None: f=keep(q); g=f>.01; pr=pr*f-.25*(1-f); p,n,pr,r=p[g],n[g],pr[g],np.broadcast_to(r,len(q))[g]      # keep：走行のうち隆起を残す割合（窓の中では消す）
    c=p+n*(pr-r)[:,None]; o=part(name,Pts(c,r),w); FL.add(o,k,far); return p,n
def curtain(name,p,n,h,re,rb,k=.3,w=.45,far=1.0,step=.09):  # 壁から垂れるひだ：付着線 p、内向きの法線 n、高さ h、自由縁の太さ re、付着部の厚さ rb
    Q=[];R=[]
    for pi,ni,hi,ri,bi in zip(p,n,h,re,rb):
        m=max(2,int(hi/step)+1); t=np.linspace(-.1/max(hi,.1),1,m); Q.append(pi+ni*(t*(hi-ri))[:,None]); R.append(np.where(t<.62,bi*(1-t/.62)**.7+.62*ri*(t/.62),.62*ri+.38*ri*sm(.62,.95,t)))
    o=part(name,Pts(np.vstack(Q),np.concatenate(R)),w); FL.add(o,k,far); return o
lin=lambda q,zs,vs:np.interp(q[:,2],zs,vs)
base=FL.F.copy()
# 下腹壁動静脈（外側臍ひだ）
for s in(1,-1): ridge('lat'+S_(s),IEA,.55,[.3,.34,.3,.22,.12,.05],.5,s,w=.3)
for s in(1,-1): ridge('eia'+S_(s),EIA[3:]+[.1,-.1,0],.62,[.02,.08,.1,.1,.08,.02],.9,s,far=1.4,w=.3)
# 精管・精巣動静脈（男性）／卵巣動静脈（女性は骨盤漏斗靱帯へ）、尿管
for s in(1,-1):
    ridge('ure'+S_(s),URE[(URE[:,2]>.5)],.2,[0,.1,.13,.14,.14,.13,.1,.05],.25,s)
    if not F_:
        ridge('gon'+S_(s),GON[GON[:,2]>.5],.24,[0,.06,.1,.12,.14,.12],.35,s); ridge('vas'+S_(s),VAS,.18,[.12,.16,.17,.16,.12,.08],.22,s,keep=(lambda q:sm(.6,-.1,q[:,1])) if VAR=='t' and s<0 else None)
# 内鼠径輪：浅いくぼみ
for s in(1,-1):
    c,n=FL.proj(np.array([[RING[0]*s,4.9,RING[1]]])); FL.add(part('ring'+S_(s),Pts(c-n*.12+np.zeros((1,3)),np.array([.42])),.25),.45,1.0,sub=True)
# 臍ひだ
u=np.linspace(0,1,90)
def onwall(x,z): p=np.c_[x,np.zeros_like(x),z]; p[:,1]=wallY(p[:,0],p[:,2])-.1; return FL.proj(p)
z=np.linspace(1.6,15.4,170); x=.05*np.sin(z*.9)*sm(2,6,z); p,n=onwall(x,z); hh=np.interp(z,[1.6,4,8,12,15.4],[.12,.3,.42,.5,.6])*(.75 if F_ else 1); curtain('median',p,n,hh,np.interp(z,[1.6,6,15.4],[.09,.15,.2]),np.interp(z,[1.6,6,15.4],[.1,.1,.12]),k=.25)
ap=np.array([0,bl[0][1]+bl[1][1]*.72,bl[0][2]-bl[1][2]*.72]); e=p[-1]+n[-1]*hh[-1]*.8; q=curve(np.array([p[-14]+n[-14]*.4,e,(e+ap)/2+[0,.15,-.12],ap,ap+[0,-.9,-.25]])); part('median',Pts(q,np.full(len(q),.17)),.4); FL.add(parts[-1][1],.45)
def web(name,C,rc,rb,k,flat=0.,w=.45,far=1.6,step=.09,mid=.8,it=8):   # ひだ：自由縁の曲線 C から、いちばん近い土台の面へ膜を張る。rc 縁の太さ、rb 付着部の厚さ、flat 縁を帯状に広げる幅
    P0,nn=FL.proj(C,it=it); Q=[];R=[]; T=np.gradient(C,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]
    for i,(c,p) in enumerate(zip(C,P0)):
        d=p-c; L=np.linalg.norm(d); m=max(2,int(L/step)+2); t=np.linspace(0,1.0+.15/max(L,.15),m); Q.append(c+d*t[:,None]); e=mid*min(rc[i],rb[i]); R.append(np.where(t<.4,rc[i]+(e-rc[i])*sm(0,.4,t),e+(rb[i]-e)*sm(.4,1,t)))
        if np.ndim(flat) or flat:
            fl=flat[i] if np.ndim(flat) else flat; bn=np.cross(T[i],d/max(L,1e-6)); bn/=max(np.linalg.norm(bn),1e-6)
            for q in(-1,1): Q.append((c+bn*q*fl)[None]); R.append(np.array([rc[i]*.82]))
    o=part(name,Pts(np.vstack(Q),np.concatenate(R)),w); FL.add(o,k,far); return P0
for s in(1,-1):                                            # 内側臍ひだ：臍の近くから前腹壁を下り、膀胱の外側で骨盤側壁へ回って内腸骨動脈（臍動脈）へ続く。脂肪を含む厚い帯で、垂れ幕のように下がる
    tp=VAR=='t' and s<0; z=np.linspace(1.6,14.2,40); x=np.interp(z,[1.6,4,8,11.5,14.2],[.55,.95,1.15,1.0,.85] if tp else [.55,1.1,2.05,2.95,3.6]); q=np.c_[x*s,wallY(x,z)-.1,z]; p,n=FL.proj(q); n=gaussian_filter(n,(4,0),mode='nearest'); n/=np.linalg.norm(n,axis=1)[:,None]
    hh=np.interp(z,[1.6,3.5,6,9,11.5,13,14.2],[.12,.3,.65,1.1,1.22,1.08,.85])*(1+.06*np.sin(z*1.7+s)); c=p+n*hh[:,None]; c[:,0]-=s*.2*sm(4,9,z)*sm(14.5,11,z)
    C=curve(np.vstack([c[::3],[[s*.95,4.4,15.2],[s*1.3,3.3,15.7],[s*1.95,2.2,15.8],[s*2.8,1.0,15.6],[s*3.6,-.3,15.05],[s*4.1,-1.3,14.0]] if tp else [[s*3.72,4.85,15.35],[s*3.8,3.6,16.1],[s*3.95,2.3,16.3],[s*4.15,.9,15.85],[s*4.35,-.4,15.05],[s*4.42,-1.3,14.0]]]),step=.09); u=np.linspace(0,1,len(C)); l=u*np.linalg.norm(np.diff(C,axis=0),axis=1).sum()
    e=1+.07*np.sin(l*2.1+1.3*s); rc=np.interp(l,[0,3,7,11,13.4,15,17,l[-1]],[.12,.2,.28,.27,.2,.15,.13,.1])*e; rb=np.interp(l,[0,3,7,11,14,18,l[-1]],[.12,.24,.42,.44,.32,.22,.14]); fl=np.interp(l,[0,3,8,11,14.5,l[-1]],[.0,.08,.2,.2,.03,0]); web('medial'+S_(s),C,rc*(.7 if tp else 1),rb*(.7 if tp else 1),.7,fl*(.4 if tp else 1),w=.5)
# 膀胱横ひだ
if not F_: ridge('tvf',[(-3.9,1.4,16.6),(-2.4,1.9,16.2),(0,2.2,15.9),(2.4,1.9,16.2),(3.9,1.4,16.6)],.3,[.1,.16,.18,.16,.1],.45)
exec(open(B+('pelf.py' if F_ else 'pelm.py')).read())
if VAR in('s','t','p'): exec(open(B+'pelwin.py').read())      # 腹膜を開いて、下の層を出す
# ---- 細かな起伏（頭側の縁では 0） ----
def noise3(seed,wl):
    r=np.random.default_rng(seed); g=r.standard_normal([int(np.ceil(N[i]*H/wl))+4 for i in range(3)]); c=np.stack(np.meshgrid(*[1+AX[i]-LO[i] for i in range(3)],indexing='ij'))/wl; return map_coordinates(g,c+1,order=2).astype('f4')
w=sm(1.2,3.5,AX[2])[None,None,:]; FL.F+=(w*(.045*noise3(1,2.4)+.02*noise3(2,1.0))).astype('f4')
F=FL.F
# 気腹腔とつながらない小さな空洞をなくす
from scipy.ndimage import label
L,_=label(F>0); i=tuple(np.round((np.array([0,8,3.])-LO)/H).astype(int)); F=np.where((F>0)&(L!=L[i]),-.05,F).astype('f4')
np.savez(B+f'fld_{NAME}.npz',F=F)
import pickle; pickle.dump([(n,o.t.data.copy(),o.R,w) for n,o,w in parts],open(B+f'parts_{NAME}.pkl','wb')); pickle.dump(EXTRA,open(B+f'extra_{NAME}.pkl','wb')); print('field %.1fs parts %d'%(time.time()-t0,len(parts)))
