"""LAP VIEW V15：肝門部と Calot 三角の構造（Blender / NumPy / scikit-image）
胆嚢を挙上した状態（t=1）で形を作り、まわりの臓器の動きにあわせて挙上前（t=0）の形も求める。
作図：胆嚢管・総肝管（左右肝管）・総胆管・門脈・腹腔動脈・総肝動脈・固有肝動脈（左右肝動脈）・胃十二指腸動脈・胆嚢動脈（浅枝・深枝）・胆嚢管リンパ節・肝十二指腸間膜・Calot 三角の脂肪と腹膜"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, json, numpy as np
sys.path.insert(0,ROOT)
import field as F0
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from skimage.measure import marching_cubes
from scipy.interpolate import CubicSpline
from scipy.spatial import cKDTree
B=ROOT
Z=np.load(B+'dump.npz'); A=lambda *p: np.array(p,float)
R={k:(Z[k+'.V'].astype(float),Z[k+'.F']) for k in ('liver','gb','stom','duod','panc','aorta','ivc','colT')}
L1={'liver':F0.liver(R['liver'][0]),'gb':F0.gb(R['gb'][0]),'stom':F0.bowel(R['stom'][0]),'duod':F0.bowel(R['duod'][0]),'colT':F0.bowel(R['colT'][0]),'panc':R['panc'][0]}
tree={k:BVHTree.FromPolygons(L1[k].tolist(),R[k][1].tolist()) for k in L1}
def nearest(k,p): c,n,i,d=tree[k].find_nearest(Vector(p)); return np.array(c),np.array(n),d

# ---------- 管 ----------
def spline(P,n):
    P=np.asarray(P,float); t=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:3],axis=0),axis=1))]; cs=CubicSpline(t,P[:,:3]); u=np.linspace(0,t[-1],n); r=np.interp(u,t,P[:,3]) if P.shape[1]>3 else None
    return cs(u),r,t[-1]
def tube(P,seg=None,rs=12,cap=(True,True),bump=0.0,seed=0):
    """制御点 [x,y,z,r] の列 → 管（端は丸く閉じる）"""
    C,r,Ln=spline(P,400); seg=seg or max(8,int(Ln/0.09)); u=np.linspace(0,1,seg+1); q=np.linspace(0,1,400); c=np.stack([np.interp(u,q,C[:,i]) for i in range(3)],1); r=np.interp(u,q,r)
    if bump: rng=np.random.default_rng(seed); r=r*(1+bump*np.interp(u,np.linspace(0,1,seg//3+2),rng.uniform(-1,1,seg//3+2)))
    T=np.gradient(c,axis=0); T/=np.linalg.norm(T,axis=1)[:,None]; n=np.cross(T[0],[0,0,1.]); n=n/np.linalg.norm(n) if np.linalg.norm(n)>.1 else A(1,0,0); V=[];F=[]
    for i in range(seg+1):
        n=n-T[i]*(n@T[i]); n/=np.linalg.norm(n); b=np.cross(T[i],n)
        for j in range(rs): a=2*np.pi*j/rs; V.append(c[i]+(n*np.cos(a)+b*np.sin(a))*r[i])
    for i in range(seg):
        for j in range(rs): a=i*rs+j; b=i*rs+(j+1)%rs; F+=[(a,b,a+rs),(b,b+rs,a+rs)]
    for e,(on,i,s) in enumerate(((cap[0],0,-1),(cap[1],seg,1))):
        if not on: continue
        base=i*rs; k0=len(V)
        for g,h in ((.75,.45),(.4,.8)):                                       # 半球に近い端
            for j in range(rs): V.append(c[i]+(V[base+j]-c[i])*g+T[i]*s*r[i]*h)
        V.append(c[i]+T[i]*s*r[i]*.92); prev=base
        for m in range(2):
            cur=k0+m*rs
            for j in range(rs): a,b,p,q2=prev+j,prev+(j+1)%rs,cur+j,cur+(j+1)%rs; F+=[(a,b,p),(b,q2,p)] if s>0 else [(b,a,p),(q2,b,p)]
            prev=cur
        for j in range(rs): F.append((prev+j,prev+(j+1)%rs,len(V)-1) if s>0 else (prev+(j+1)%rs,prev+j,len(V)-1))
    return np.array(V),np.array(F)
def merge(*ms):
    V,F,n=[],[],0
    for v,f in ms: V.append(v);F.append(f+n);n+=len(v)
    return np.vstack(V),np.vstack(F)

# ---------- 走行（挙上した状態） ----------
J=A(-1.50,3.94,-11.05)                                                         # 三管合流部
gV=R['gb'][0]; gs=F0.gbs(gV); G1=L1['gb']
def gc(s,w=.05): m=np.abs(gs-s)<w; return G1[m].mean(0)
S=np.linspace(.03,1.0,40); GC=np.array([gc(s) for s in S]); gcs=lambda s: np.array([np.interp(s,S,GC[:,i]) for i in range(3)])
i=np.argsort(gs)[:12]; NK=G1[i].mean(0); nd=NK-gcs(.10); nd/=np.linalg.norm(nd)       # 頸部の先端と向き
print('neck',NK.round(2),'dir',nd.round(2))
PATH={}
PATH['cysd']=[(*(NK-nd*.35),.22),(*NK,.2),(*(NK+nd*.45+A(0,-.12,.02)),.17),(-3.35,4.50,-10.90,.17),(-2.75,4.34,-11.12,.165),(-2.15,4.12,-10.98,.17),(*(J+A(-.18,.02,.0)),.18),(*(J+A(.05,-.02,.12)),.18)]
PATH['chd']=[(*(J+A(.02,-.02,.35)),.29),(*J,.3),(-1.62,4.05,-11.65,.31),(-1.80,4.24,-12.35,.31),(-1.95,4.42,-12.95,.31),(-2.06,4.46,-13.35,.28)]
RHD=[(-1.98,4.44,-13.05,.26),(-2.2,4.42,-13.5,.24),(-2.65,4.40,-13.95,.2),(-3.3,4.5,-14.4,.15)]; LHD=[(-1.98,4.44,-13.05,.25),(-1.85,4.6,-13.55,.22),(-1.35,4.85,-13.95,.19),(-.6,5.2,-14.3,.14)]
PATH['bd']=[(*(J+A(-.02,.02,-.25)),.3),(*(J+A(.0,-.02,.15)),.31),(-1.47,3.78,-10.4,.32),(-1.55,3.25,-9.7,.31),(-1.85,2.35,-8.9,.3),(-2.5,1.8,-7.7,.28),(-3.4,1.62,-6.3,.25),(-4.05,1.6,-5.35,.2),(-4.42,1.62,-4.95,.15)]
PATH['pv']=[(-.39,3.05,-10.72,.5),(-.46,3.05,-11.6,.54),(-.62,3.06,-12.7,.55),(-.85,3.1,-13.5,.52)]
RPV=[(-.8,3.08,-13.3,.45),(-1.45,3.2,-13.8,.42),(-2.4,3.4,-14.1,.36),(-3.5,3.7,-14.5,.28)]; LPV=[(-.8,3.08,-13.3,.42),(-.45,3.4,-14.05,.38),(.25,4.0,-14.4,.33),(.7,4.9,-14.5,.26)]
PATH['celi']=[(.95,1.7,-11.0,.34),(.88,2.3,-11.25,.33),(.72,2.95,-11.52,.31),(.6,3.24,-11.6,.27)]
PATH['cha']=[(.68,3.12,-11.58,.24),(.35,3.62,-11.3,.235),(-.1,4.0,-10.95,.23),(-.5,4.22,-10.7,.22),(-.72,4.28,-10.62,.2)]
PATH['pha']=[(-.45,4.2,-10.72,.18),(-.68,4.3,-10.95,.185),(-.76,4.32,-11.5,.185),(-.86,4.28,-12.05,.18),(-.9,4.26,-12.2,.17)]
LHA=[(-.85,4.28,-12.0,.15),(-.78,4.42,-12.5,.14),(-.62,4.7,-13.1,.13),(-.35,5.1,-13.9,.1)]
RHA=[(-.86,4.28,-12.0,.165),(-1.05,4.02,-12.3,.165),(-1.45,3.76,-12.5,.165),(-1.95,3.7,-12.55,.16),(-2.4,3.86,-12.52,.155),(-2.75,3.98,-12.85,.14),(-3.05,4.05,-13.5,.11)]
PATH['gda']=[(-.62,4.26,-10.66,.18),(-.95,4.3,-10.2,.18),(-1.35,4.45,-9.5,.175),(-1.7,4.62,-8.7,.17),(-2.0,4.85,-7.9,.16),(-2.2,5.0,-7.2,.14)]
# 胆嚢動脈：右肝動脈から、総肝管の右で Calot 三角に入り、頸部で浅枝（腹膜側）と深枝（肝床側）に分かれる
def on_gb(s,al,off=.05):
    c=gcs(s); a=gcs(min(1,s+.06))-gcs(max(.03,s-.06)); a/=np.linalg.norm(a); fr=A(.15,0,1); fr-=a*(fr@a); fr/=np.linalg.norm(fr); md=A(1,0,0)-a*a[0]; md-=fr*(md@fr); md/=np.linalg.norm(md)
    d=np.cos(al)*md+np.sin(al)*fr; h=tree['gb'].ray_cast(Vector(c+d*4),Vector(-d)); p=np.array(h[0]); n=np.array(h[1]); return p+n*off
D2=np.deg2rad
SUP=[on_gb(s,D2(a)) for s,a in ((.20,-6),(.28,6),(.37,12),(.47,22),(.58,20),(.68,30))]
DEP=[on_gb(s,D2(a)) for s,a in ((.24,-50),(.32,-60),(.41,-64),(.51,-68),(.62,-62))]
BF=A(-4.02,5.28,-11.42)                                                        # 浅枝と深枝の分岐
print('sup0',SUP[0].round(2),'dep0',DEP[0].round(2))
PATH['cysa']=[(-2.32,3.84,-12.52,.1),(-2.62,4.12,-12.28,.1),(-3.1,4.52,-11.98,.098),(-3.6,4.95,-11.72,.096),(*BF,.092)]
def arc(a,b,off,n=3): return [tuple(a+(b-a)*t+np.array(off)*np.sin(np.pi*t)) for t in np.linspace(0,1,n+2)[1:-1]]
sup=[(*p,r) for p,r in zip([(-3.85,5.15,-11.55),tuple(BF)]+arc(BF,SUP[0],(.0,.06,.1),1)+SUP,(.085,.084,.08,.076,.07,.063,.055,.046,.034))]
dep=[(*p,r) for p,r in zip([(-3.85,5.15,-11.55),tuple(BF)]+arc(BF,DEP[0],(.05,.08,-.04),1)+DEP,(.08,.079,.076,.07,.064,.055,.045,.034))]
def twig(P,s0,al0,ds,da,r):
    return [(*on_gb(s0+ds*t,D2(al0+da*t),.035),r*(1-.6*t)) for t in np.linspace(0,1,5)]
M={}
M['cysd']=tube(PATH['cysd'],bump=.09,seed=3,rs=14)
M['chd']=merge(tube(PATH['chd'],rs=16),tube(RHD),tube(LHD)); M['bd']=tube(PATH['bd'],rs=16); M['pv']=merge(tube(PATH['pv'],rs=18),tube(RPV,rs=14),tube(LPV,rs=14))
M['celi']=tube(PATH['celi']); M['cha']=tube(PATH['cha']); M['pha']=merge(tube(PATH['pha']),tube(LHA),tube(RHA)); M['gda']=tube(PATH['gda'])
M['cysa']=merge(tube(PATH['cysa'],rs=10),tube(sup,rs=9),tube(dep,rs=9),*[tube(twig(None,s0,a0,ds,da,.036),seg=12,rs=7) for s0,a0,ds,da in ((.28,6,.10,36),(.47,22,.12,-30),(.41,-64,.10,-28))])
# 胆嚢管リンパ節（Calot のリンパ節）
def ell(c,ax,r,nu=20,nv=12):
    ax=ax/np.linalg.norm(ax); u=np.cross(ax,[0,1,0.]); u/=np.linalg.norm(u); w=np.cross(ax,u); V=[];F=[]
    for j in range(nv+1):
        th=np.pi*j/nv
        for i in range(nu): a=2*np.pi*i/nu; V.append(c+ax*r[0]*np.cos(th)*(1+.06*np.sin(3*a))+(u*np.cos(a)*r[1]+w*np.sin(a)*r[2])*np.sin(th))
    for j in range(nv):
        for i in range(nu): a,b=j*nu+i,j*nu+(i+1)%nu; F+=[(a,a+nu,b),(b,a+nu,b+nu)]
    return np.array(V),np.array(F)
M['cnode']=ell(A(-3.45,4.93,-11.42),A(-.85,.4,.25),(.36,.2,.24))

# ---------- 脂肪・腹膜（距離関数の滑らかな和 → 等値面） ----------
h=.085; lo=A(-7.4,1.5,-14.7); hi=A(1.1,10.6,-7.7); n=np.ceil((hi-lo)/h).astype(int); ax=[lo[i]+h*np.arange(n[i]) for i in range(3)]; X=np.stack(np.meshgrid(*ax,indexing='ij'),-1).reshape(-1,3)
def cap(P):
    """制御点の列 [x,y,z,r] のカプセルの和までの距離"""
    P=np.asarray(P,float); d=np.full(len(X),9.)
    for a,b in zip(P[:-1],P[1:]):
        ab=b[:3]-a[:3]; t=np.clip((X-a[:3])@ab/(ab@ab+1e-9),0,1); q=np.linalg.norm(X-a[:3]-t[:,None]*ab,axis=1)-(a[3]+(b[3]-a[3])*t); d=np.minimum(d,q)
    return d
def smin(a,b,k): h_=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h_)+a*h_-k*h_*(1-h_)
def pathr(P,r,n=9): C,_,_=spline(np.asarray(P)[:,:3] if len(P[0])>3 else P,n); return [(*c,r) for c in C]
rng=np.random.default_rng(1)
def lump(sc,seed):                                                            # なだらかな凹凸（脂肪の小葉）
    rg=np.random.default_rng(seed); o=np.zeros(len(X))
    for _ in range(14): k=rg.normal(size=3); k*=sc*rg.uniform(.7,1.4)/np.linalg.norm(k); o+=np.sin(X@k+rg.uniform(0,6.28))
    return o/14**.5
# 肝十二指腸間膜：門脈・胆管・肝動脈を包む。頭側は肝門へ、尾側は十二指腸球部の上縁へ広がる
hd=cap([(-.8,3.1,-13.9,.62),(-.62,3.06,-12.7,.74),(-.45,3.05,-11.2,.76),(-.42,3.0,-10.1,.74),(-.5,2.9,-9.2,.7)])
hd=smin(hd,cap([(-2.0,4.4,-13.6,.5),(-1.95,4.4,-12.95,.52),(-1.75,4.18,-12.2,.5),(-1.52,3.95,-11.2,.52),(-1.48,3.75,-10.3,.56),(-1.6,3.4,-9.3,.62)]),.45)
hd=smin(hd,cap([(-.5,4.8,-13.6,.36),(-.72,4.45,-12.8,.38),(-.76,4.28,-11.6,.42),(-.6,4.2,-10.7,.44),(-.55,4.05,-9.9,.5),(-.6,3.9,-9.0,.55)]),.45)
for q in (A(-2.35,3.9,-12.9),A(-1.4,4.7,-13.2),A(-2.3,4.5,-13.2),A(-.2,4.2,-13.2)):   # 肝門での広がり
    c,_,_=nearest('liver',q); hd=smin(hd,cap([(*q,.36),(*(c+(c-q)*.5),.42)]),.4)
hd=smin(hd,cap([(-1.25,3.95,-13.3,.6),(-1.15,3.85,-12.2,.5),(-1.05,3.7,-10.8,.52),(-1.05,3.5,-9.4,.6)]),.35)
for q,r in ((A(-1.95,4.75,-13.75),.52),(A(-1.55,4.8,-13.85),.5),(A(-2.3,4.35,-13.45),.5),(A(-1.1,4.75,-13.6),.5)): hd=smin(hd,np.linalg.norm(X-q,axis=1)-r,.45)
hd=smin(hd,cap([(-3.0,4.05,-12.95,.3),(-2.6,4.2,-13.15,.44),(-1.9,4.75,-13.8,.56),(-1.2,4.85,-13.85,.56),(-.5,4.65,-13.65,.5),(.1,4.45,-13.5,.42),(.7,4.3,-13.45,.28)]),.55)   # 肝門（横溝）に沿って左右へ広がる脂肪
hd=smin(hd,cap([(-1.12,3.75,-11.6,.72),(-1.15,3.95,-12.5,.86),(-1.15,4.25,-13.3,1.02),(-1.15,4.5,-13.9,1.1)]),.5)                                                      # 肝門へ向かって漏斗状に広がる
for q in (A(-2.0,3.6,-9.6),A(-1.2,4.2,-9.6),A(-.7,4.4,-9.8)):
    k='duod' if q[0]<-1.5 else 'stom'; c,_,_=nearest(k,q); hd=smin(hd,cap([(*q,.42),(*(c+(c-q)*.4),.45)]),.4)
hdl=hd+.035*lump(4.5,5)
# Calot 三角：胆嚢管・胆嚢動脈のまわりと、肝下面・胆嚢床との間の膜
cy=pathr(PATH['cysd'],.0,12); w=cap([(*p[:3],.36) for p in cy]); ar=pathr(PATH['cysa'],.0,8); w=smin(w,cap([(*p[:3],.32) for p in ar]),.35)
for p in cy[1:-1]:
    p=np.array(p[:3]); c,_,_=nearest('liver',p+A(0,.15,-.7)); w=smin(w,cap([(*p,.34),(*(p*.5+c*.5+A(0,.1,0)),.34),(*(c+(c-p)*.06+A(0,.12,0)),.46)]),.34)
for s in np.linspace(.02,.72,12):                                             # 胆嚢と肝床の間（腹膜の折り返し）
    c=gcs(s); q,_,d=nearest('liver',c); g,_,_=nearest('gb',q); w=smin(w,cap([(*(g+(c-g)*.25),.34+.12*s),(*(q+(q-c)*.06),.42+.14*s)]),.3)
cov=smin(hd+.02,w,.42)+.04*lump(4.5,5)+.025*lump(9,8)
def surf(f):
    v,fc,_,_=marching_cubes(f.reshape(n),0,spacing=(h,)*3); return v+lo,fc[:,::-1]
S1={'cov':surf(cov),'hdl':surf(hdl)}
print({k:(len(v),len(f)) for k,(v,f) in S1.items()})
import bpy, bmesh
bpy.ops.wm.read_factory_settings(use_empty=True)
def refine(V,F,target,it=6):
    me=bpy.data.meshes.new('t'); me.from_pydata(V.tolist(),[],F.tolist()); me.update(); o=bpy.data.objects.new('t',me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active=o; o.select_set(True)
    bm=bmesh.new(); bm.from_mesh(me); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=1e-4); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); bm.to_mesh(me); bm.free()
    m=o.modifiers.new('s','SMOOTH'); m.iterations=it; m.factor=.5; bpy.ops.object.modifier_apply(modifier='s')
    m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,target/len(me.vertices)); m.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d')
    P=np.array([v.co[:] for v in o.data.vertices]); T=np.array([p.vertices[:] for p in o.data.polygons]); bpy.data.objects.remove(o); return P,T
def drop_inside(V,F,keys,depth=.12):
    """肝・胆嚢・腸の中に深く埋まった三角形は描かない"""
    ins=np.zeros(len(V),bool)
    for k in keys:
        for i,p in enumerate(V):
            c,nn,_,d=tree[k].find_nearest(Vector(p))
            if d>depth and (Vector(p)-c).dot(nn)<0: ins[i]=True
    keep=~ins[F].all(1); F=F[keep]; par=np.arange(len(V))                        # 腸を突き抜けて反対側に出た切れ端は捨て、いちばん大きな塊だけ残す
    def root(a):
        while par[a]!=a: par[a]=par[par[a]]; a=par[a]
        return a
    for f in F: a,b,c=map(root,f); par[b]=a; par[root(c)]=a
    r=np.array([root(f[0]) for f in F]); F=F[r==np.bincount(r).argmax()]; u=np.unique(F); m=np.full(len(V),-1); m[u]=np.arange(len(u)); return V[u],m[F]
M['cov']=drop_inside(*refine(*S1['cov'],5200),('liver','gb','stom','duod')); M['hdl']=drop_inside(*refine(*S1['hdl'],2600),('liver','stom','duod'))
print({k:(len(v),len(f)) for k,(v,f) in M.items()})
np.savez(B+'calot_p1.npz',**{k+'.V':v for k,(v,f) in M.items()},**{k+'.F':f for k,(v,f) in M.items()})
for k,(v,f) in M.items(): np.savez(B+f'cm_{k}.npz',V=v,F=f)
