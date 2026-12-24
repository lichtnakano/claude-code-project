"""骨盤の作り直し（2）腹膜の面：符号つき距離の場 → 等値面
   空気（気腹腔）を正、組織を負とし、前腹壁・後腹壁・骨盤底・膀胱・直腸・ひだ・（女性では）子宮と付属器の靱帯を、なめらかな和でつなぐ。
   python pelsdf.py m|f"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import numpy as np, sys, time
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
from scipy.spatial import cKDTree
from scipy.interpolate import CubicSpline
B=ROOT; sys.path.insert(0,B); import geo
sm=lambda a,b,t:(lambda u:u*u*(3-2*u))(np.clip((np.asarray(t,float)-a)/(b-a),0,1))
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
smax=lambda a,b,k:-smin(-a,-b,k)
# ---- 格子 ----
H=.15; LO=np.array([-13.65,-7.5,.45]); N=np.array([183,143,132])                 # x -13.65..13.65, y -7.5..13.8, z .45..20.1
AX=[(LO[i]+H*np.arange(N[i])).astype('f4') for i in range(3)]
idx=lambda P:((np.asarray(P,float)-LO)/H).T
samp=lambda F,P,o=1: map_coordinates(F,idx(P),order=o,mode='nearest')
# ---- 前腹壁：気腹で持ち上がる腹壁（wallTop）と、骨に固定された鼠径靱帯・恥骨から立ち上がる面 ----
LIG=np.array([(13.4,6.6),(12.4,8.7),(10.8,10.6),(9,12.45),(7.15,14.35),(5.4,16.15),(3.8,17.65),(2.2,18.6),(1.0,18.95),(0,19.0)]); LIGY=np.array([4.9,4.8,4.7,4.6,4.55,4.5,4.4,4.3,4.2,4.2])
def dlig(x,z):                                             # 鼠径靱帯・恥骨上縁からの距離（平面図で、腹腔側が正）
    ax=np.abs(x); best=np.full(np.shape(x),1e9); sg=np.ones(np.shape(x)); yl=np.zeros(np.shape(x))
    for a,b,ya,yb in zip(LIG[:-1],LIG[1:],LIGY[:-1],LIGY[1:]):
        d=b-a; L=d@d; t=np.clip(((ax-a[0])*d[0]+(z-a[1])*d[1])/L,0,1); ex=ax-a[0]-d[0]*t; ez=z-a[1]-d[1]*t; q=np.hypot(ex,ez); m=q<best
        s=np.where(ex*d[1]-ez*d[0]<0,1.,-1.); best=np.where(m,q,best); sg=np.where(m,s,sg); yl=np.where(m,ya+(yb-ya)*t,yl)
    return best*sg,yl
def wallY(x,z):
    d,yl=dlig(x,z); g=yl+np.where(d>0,1.02*d+.012*d*d,.9*d); return smin(geo.wallTop(x,z),g,1.6)
if __name__=='__main__' or True:
    XX,ZZ=np.meshgrid(AX[0],AX[2],indexing='ij'); WY=wallY(XX.astype(float),ZZ.astype(float)); WY=gaussian_filter(WY,1.6)
    BB=np.load(B+'pelbase.npz'); Yb=map_coordinates(BB['Y'],[(ZZ-BB['z0'])/BB['h'],(XX-BB['x0'])/BB['h']],order=1,mode='nearest')
# 直腸間膜・仙骨前の脂肪：仙骨の前のくぼみを埋める
FZ=[6,8,9,10,11,12,13,14,15,16,18,20.5]; FY=[-1.5,-.6,-.35,-.9,-2.2,-3.4,-4.2,-4.7,-4.95,-5.1,-5.0,-4.9]
fill=gaussian_filter(np.interp(ZZ,FZ,FY)-.02*np.abs(XX)**2,(0,4)); Y2=smax(Yb,fill,.8)
XWZ=[7,8.5,10,11.5,13,16.5,18,21]; XWX=[1.5,2.9,3.6,4.0,4.35,4.45,4.3,4.2]      # 骨盤側壁（閉鎖筋・内腸骨血管の枝をおおう脂肪と腹膜）の位置
def ellip(P,c,r): q=(P-np.asarray(c))/np.asarray(r); k0=np.linalg.norm(q,axis=-1); k1=np.linalg.norm(q/np.asarray(r),axis=-1); return k0*(k0-1)/np.maximum(k1,1e-6)
def curve(pts,step=.07,rad=None):
    P=np.asarray(pts,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(P[:,:3],axis=0),axis=1))]; n=max(8,int(s[-1]/step)); u=np.linspace(0,s[-1],n)
    if len(P)>2: from scipy.interpolate import PchipInterpolator as I; Q=I(s,P)(u); Q[:,:3]=gaussian_filter(Q[:,:3],(max(1,.22/step),0),mode='nearest')
    else: Q=P[0]+(P[1]-P[0])*(u/s[-1])[:,None]
    return Q                                                # 列：x,y,z,(半径),(そのほか)
class Pts:                                                  # 点の群れ（それぞれ半径つき）までの距離
    def __init__(s,Q,R): s.t=cKDTree(Q); s.R=np.asarray(R,float); s.m=s.R.max(); s.lo=Q.min(0); s.hi=Q.max(0)
    def d(s,P,far=1.6,k=6):
        k=min(k,len(s.R)); dd,ii=s.t.query(P,k=k,distance_upper_bound=far+s.m,workers=4); R=np.r_[s.R,0]; q=np.where(np.isfinite(dd),dd-R[ii],9.); return q.min(1) if k>1 else q
class Fld:
    def __init__(s,F): s.F=F
    def add(s,obj,k,far=1.6,sub=False):
        a=np.maximum(np.floor((obj.lo-obj.m-far-LO)/H).astype(int),0); b=np.minimum(np.ceil((obj.hi+obj.m+far-LO)/H).astype(int)+1,N); sl=tuple(slice(i,j) for i,j in zip(a,b))
        G=np.stack(np.meshgrid(*[AX[i][sl[i]] for i in range(3)],indexing='ij'),-1).reshape(-1,3); d=obj.d(G,far).reshape(b-a); f=s.F[sl]
        s.F[sl]=np.where(d<far,smax(f,-d,k) if sub else smin(f,d,k),f).astype('f4')
    def an(s,fn,lo,hi,k):                                   # 式で書いた形を、範囲 lo..hi だけに足す
        a=np.maximum(np.floor((np.array(lo)-LO)/H).astype(int),0); b=np.minimum(np.ceil((np.array(hi)-LO)/H).astype(int)+1,N); sl=tuple(slice(i,j) for i,j in zip(a,b))
        G=np.stack(np.meshgrid(*[AX[i][sl[i]] for i in range(3)],indexing='ij'),-1); s.F[sl]=smin(s.F[sl],fn(G),k).astype('f4')
    def proj(s,P,off=0.,it=6):                              # 点を面へ寄せる（off：面から空気側への距離）。法線も返す
        P=np.array(P,float); e=.12
        for _ in range(it):
            g=np.stack([samp(s.F,P+np.eye(3)[i]*e)-samp(s.F,P-np.eye(3)[i]*e) for i in range(3)],1)/(2*e); g/=np.maximum(np.linalg.norm(g,axis=1),.3)[:,None]; f=samp(s.F,P); P-=((f-off)*.8).clip(-.6,.6)[:,None]*g
        return P,g
def signed(mask,sig):                                       # 占有の格子 → なめらかな符号つき距離
    d=distance_transform_edt(~mask)-distance_transform_edt(mask); return gaussian_filter((d-.5*np.sign(d))*H,sig/H).astype('f4')
def heightSDF(h,below=True):                                # 高さの地図 y=h(x,z) の下（below）または上が組織。急な壁でも崩れないよう、距離変換から作る
    y=AX[1][None,:,None]; q=(y-h[:,None,:]); gx,gz=np.gradient(h,H); n=np.sqrt(1+np.minimum(gx**2+gz**2,60))[:,None,:]; a=q/n
    e=signed(q<0,.12); w=sm(1.5,3.0,np.sqrt(gx**2+gz**2))[:,None,:]; f=a*(1-w)+e*w; f=np.clip(f,-3,3); f=gaussian_filter(f,.6).astype('f4'); return f if below else -f
mir=lambda L:[L,np.asarray(L,float)*np.r_[-1,np.ones(np.shape(L)[1]-1)]]
# ================= 走行（左側。右は左右反転） =================
CL=np.load(B+'cl17.npz')
RING=(5.75,14.35)                                           # 内鼠径輪（平面図 x,z）：鼠径靱帯の中点のやや内側、約1cm 頭側
def data(n,zlo,zhi,rev=False):
    C=CL[n+'|C']; m=(C[:,2]>=zlo)&(C[:,2]<=zhi); q=C[m]; return q[::-1] if rev else q
EIA=np.array([(.5,3.1,.9),(1.4,2.45,3.1),(2.3,1.6,4.8),(2.95,1.15,5.8),(3.6,.75,6.9),(4.2,.6,8.2),(4.6,.6,9.7),(5.0,.85,11.1),(5.25,1.45,12.4),(5.4,2.2,13.5),(5.4,2.95,14.5),(5.25,3.55,15.7),(5.1,3.9,16.6)])
EIV=np.array([(2.2,.9,6.7),(2.8,.6,8.1),(3.3,.5,9.5),(3.8,.7,10.9),(4.2,1.3,12.2),(4.4,2.3,13.2),(4.4,3.0,14.3),(4.35,3.5,15.5),(4.3,3.8,16.5)])
IIA=np.array([(2.95,1.05,5.8),(3.3,.4,7.0),(3.3,-.2,8.3),(3.25,-.9,9.7),(3.5,-1.6,11.2),(4.0,-1.9,12.6),(4.3,-1.6,14.0),(4.35,-.6,15.3)])   # 内腸骨動脈 → 前枝 → 臍動脈（内側臍ひだへ続く）
URE=np.array([(3.0,.7,-1.5),(2.9,1.5,1.3),(2.9,1.9,3.2),(3.0,1.7,5.2),(3.1,.9,6.8),(3.2,-.3,8.1),(3.35,-1.4,9.3),(3.55,-2.1,10.6),(3.8,-2.6,12.0),(3.9,-2.9,13.4),(3.7,-3.05,14.8),(3.1,-3.0,16.0)])
GON=np.array([(3.4,2.1,-.6),(3.9,2.2,1.2),(4.4,2.2,3.0),(4.75,2.2,5.2),(5.05,2.3,7.4),(5.35,2.6,9.6),(5.65,3.1,11.6),(5.8,3.9,13.2),(RING[0],4.9,RING[1])])
VAS=np.array([(RING[0]-.05,4.9,RING[1]+.05),(5.33,4.25,13.95),(4.95,3.85,13.5),(4.6,3.2,13.25),(4.3,2.2,13.35),(4.1,1.0,13.95),(4.05,-.2,14.8),(4.0,-1.25,15.75),(3.6,-2.3,16.5),(2.6,-3.1,17.1),(1.6,-3.5,17.6)])   # 精管：内鼠径輪から外腸骨動静脈の上を斜めに（内側・背側・頭側へ）越え、骨盤側壁を下る。精巣動静脈となす角は約45°（解剖体で 43.5±4.8°、doi:10.1002/ca.23886）
IEA=np.array([(5.2,2.7,13.9),(5.0,3.9,13.9),(4.75,5.2,13.6),(4.35,7,12.4),(3.95,8.6,10.8),(3.65,9.8,8.8),(3.5,10.8,6.2),(3.4,11.6,3.4),(3.4,12,.4)])
