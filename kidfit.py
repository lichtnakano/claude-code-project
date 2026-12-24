"""腎臓の位置合わせ：となりの臓器へのめり込みがなくなるように、ICP で得た位置からごく小さく動かす（平行移動・回転・拡大）。
内外の判定は、3 方向の光線と面の交差回数の多数決による（最も近い面の法線による判定は、粗い面の角で誤るため使わない）。"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.path.insert(0,ROOT); sys.argv=['x']
import numpy as np, json, base64, struct
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro
from scipy.interpolate import RegularGridInterpolator as RGI
B=ROOT; D=json.load(open(B+'src/lx.json'))
def app(k): d=D[k]; return np.frombuffer(base64.b64decode(d['p']),'<i2').reshape(-1,3)/100., np.frombuffer(base64.b64decode(d['i']),'<u2').reshape(-1,3).astype(int)
def stl(p):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[80:84])[0]; a=np.frombuffer(b[84:],dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')])); V,inv=np.unique(a['v'].astype(float).reshape(-1,3).round(4),axis=0,return_inverse=True); return V,inv.reshape(-1,3)
def inside(tr,AX):
    """格子の各点が閉じた面の内側にあるか：軸に沿った光線の交差位置から、区間の内外を決める"""
    N=[len(a) for a in AX]; vote=np.zeros(N,np.int8)
    for ax in range(3):
        o=[i for i in range(3) if i!=ax]; d=[0,0,0]; d[ax]=1.; d=Vector(d)
        for i,a in enumerate(AX[o[0]]):
            for j,b in enumerate(AX[o[1]]):
                p=[0,0,0]; p[ax]=-60.; p[o[0]]=a+1e-4; p[o[1]]=b+1.7e-4; q=Vector(p); hs=[]
                while len(hs)<40:
                    h=tr.ray_cast(q,d)
                    if h[0] is None: break
                    hs.append(h[0][ax]); q=h[0]+d*1e-4
                if not hs: continue
                c=np.searchsorted(np.array(hs),AX[ax])%2; s=[slice(None)]*3; s[o[0]]=i; s[o[1]]=j; vote[tuple(s)]+=c.astype(np.int8)
    return vote>=2
def field(k,lo,hi,h=.25):
    P,I=app(k); tr=BVHTree.FromPolygons(P.tolist(),I.tolist()); AX=[np.arange(lo[i],hi[i]+h,h) for i in range(3)]; ins=inside(tr,AX); g=np.stack(np.meshgrid(*AX,indexing='ij'),-1).reshape(-1,3); d=np.array([tr.find_nearest(Vector(p))[3] for p in g]).reshape(ins.shape)
    return RGI(AX,np.where(ins,-d,d),bounds_error=False,fill_value=5.)
if __name__=='__main__':
    G=np.load(B+'kid/reg.npz'); s,R,t=float(G['s']),G['R'],G['t']
    NB={'kidL':['spleen','colD','psL','adrL','stom','panc'],'kidR':['liver','colA','colT','duod','psR','adrR']}; out={}
    for k,f in(('kidL','FMA7205'),('kidR','FMA7204')):
        V,F=stl(B+'bp3d/%s.stl'%f); V=s*V@R.T+t; vol=np.einsum('ij,ij->i',V[F[:,0]],np.cross(V[F[:,1]],V[F[:,2]])).sum()/6
        if vol<0: F=F[:,::-1]
        rg=np.random.default_rng(0); q=V[rg.choice(len(V),1500,replace=False)]; c0=V.mean(0); lo,hi=V.min(0)-1,V.max(0)+1; T=[(n,field(n,lo,hi)) for n in NB[k]]
        ur=app('ure'+k[-1])[0]; top=ur[ur[:,2]<ur[:,2].min()+.35].mean(0)
        mv=lambda x:(lambda X:(1+x[6])*Ro.from_rotvec(x[3:6]).apply(X-c0)+c0+x[:3])
        def res(x):
            X=mv(x)(q); r=[np.minimum(0,g(X)-.06)*.6 for n,g in T]; h=X[np.linalg.norm(X-top,axis=1).argmin()]; return np.concatenate(r+[x[:3]*1.6,x[3:6]*14,[x[6]*60],(h-top)*.5])
        dep=lambda X:[(n,round(float((-np.minimum(0,g(X))).max()),2),round(100*float((g(X)<-.02).mean()),1)) for n,g in T]
        r0=dep(q); S=least_squares(res,np.zeros(7),diff_step=.02,max_nfev=40); x=S.x; X=mv(x)(q)
        print(k,'体積 %.0f cm3'%abs(vol),'\n  めり込み（最大 cm, 点の%）前',r0,'\n  後',dep(X),'\n  移動 %s cm 回転 %.1f度 倍率 %.3f 尿管の上端 %s までの距離 %.2f'%(x[:3].round(2),np.degrees(np.linalg.norm(x[3:6])),1+x[6],top.round(1),np.linalg.norm(X-top,axis=1).min()))
        W=mv(x)(V); P0,I0=app(k); trn=BVHTree.FromPolygons(P0.tolist(),I0.tolist()); d=np.array([trn.find_nearest(Vector(p))[3] for p in W[::9]]); a=W-W.mean(0); L=np.linalg.svd(a,full_matrices=False)[2]; e=a@L.T
        o0=P0-P0.mean(0); L0=np.linalg.svd(o0,full_matrices=False)[2]; e0=o0@L0.T
        print('  大きさ 長さ×幅×厚さ 新 %s 旧 %s cm'%(np.ptp(e,axis=0).round(1),np.ptp(e0,axis=0).round(1)),' 体積 新 %.0f'%(abs(vol)*(1+x[6])**3),' 旧の表面との距離 中央 %.2f 90%% %.2f'%(np.median(d),np.quantile(d,.9)),'\n  範囲',W.min(0).round(1),W.max(0).round(1),' 旧',P0.min(0).round(1),P0.max(0).round(1)); out[k+'.V']=W; out[k+'.F']=F
    np.savez(B+'kid/fit.npz',**out)
