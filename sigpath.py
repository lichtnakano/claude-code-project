"""S状結腸の中心線を作り直す：曲がりの半径が管の半径を下回らないようにし、後腹膜・骨盤壁・ほかの臓器・自分自身とぶつからない範囲で、もとの走行に近い B スプラインを最小二乗で求める
   入力 sigdump.json（t/sigdump.cjs）と fld_m/f.npz、出力 sigpath.json（制御点）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,sys,time,numpy as np
from scipy.ndimage import map_coordinates
from scipy.spatial import cKDTree
from scipy.interpolate import BSpline
from scipy.optimize import least_squares
W=ROOT; H=.15; LO=np.array([-13.65,-7.5,.45]); J=json.load(open(W+'sigdump.json')); RT=np.array(J['ret']).reshape(121,101)
sm=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((np.asarray(x,float)-a)/(b-a),0,1)); NU=132; U=np.linspace(0,1,NU+1)
rad=1.3+.5*(1-sm(0,.16,U))-.2*sm(.3,.58,U)*sm(1,.93,U)+.06*np.sin(21*U)+.04*np.sin(47*U); RB=np.maximum(1.66,1.06*rad+.22)       # 曲がりの半径の下限
floor=lambda X:map_coordinates(RT,[(X[:,0]+1)/.1,(X[:,2]-3)/.12],order=1,mode='nearest')
def resamp(X,n=NU+1):
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(X,axis=0),axis=1))]; u=np.linspace(0,s[-1],n); return np.stack([np.interp(u,s,X[:,i]) for i in range(3)],1)
def basis(nc,u=U,p=3): t=np.r_[np.zeros(p),np.linspace(0,1,nc-p+1),np.ones(p)]; return np.stack([BSpline(t,np.eye(nc)[i],p)(np.minimum(u,1-1e-9)) for i in range(nc)],1)
def curv(X,u=U):
    d1=np.gradient(X,u,axis=0,edge_order=2); d2=np.gradient(d1,u,axis=0,edge_order=2); return np.linalg.norm(np.cross(d1,d2),axis=1)/np.maximum(np.linalg.norm(d1,axis=1),1e-6)**3
def solve(name,X0=None,nc=15,wd=.12,free=None,ends=None):
    F=np.load(W+f'fld_{name[0]}.npz')['F']; X0=resamp(np.array(J[name] if X0 is None else X0,float)); near=J['near_'+{'m0':'m0','f0':'f0','m1':'m1','f1':'m1'}[name]]
    Q=np.vstack([np.array(v).reshape(-1,3) for k,v in near.items() if k not in('colD','ret','pv','wall')]); kt=cKDTree(Q); d0=kt.query(resamp(np.array(J[name],float)))[0]
    fs=lambda Y:map_coordinates(F,((Y-LO)/H).T,order=1,mode='nearest'); f0=fs(resamp(np.array(J[name],float))); Bm=basis(nc); c0=np.linalg.lstsq(Bm,X0,rcond=None)[0]; e0,e1=(J[name][0],J[name][-1]) if ends is None else ends; c0[0]=e0; c0[-1]=e1
    t0=np.array([.02,.22,.97]); c0[1]=c0[0]+t0*max(.6,(c0[1]-c0[0])@t0); kf=sm(.93,.8,U)*sm(0,.12,U); idx=np.arange(NU+1); far=np.abs(idx[:,None]-idx[None]); wdv=wd if np.isscalar(wd) else np.asarray(wd)
    RQ=RB if name[1]=='0' else np.where((U>.56)&(U<.92),1.2,RB); WD=np.where((U>.56)&(U<.95),3.,1.) if name[1]=='1' else 1.     # よけた形で骨盤縁を越える所は、内側が骨盤縁に隠れるので、やや強く曲げてよい（管の内側は sig.js で平らにする）
    LZ=X0[(U>.6)&(U<.86)]; LZ=LZ[np.argsort(LZ[:,2])]
    def un(p): c=c0.copy(); c[1]=c0[0]+t0*abs(p[0]); c[2:-1]=p[1:].reshape(-1,3); return c
    def res(p,full=False):
        X=Bm@un(p); k=curv(X); sp=np.linalg.norm(np.diff(X,axis=0),axis=1); ds=sp.mean(); r=[np.maximum(0,k*RQ-1)*6, ((X-X0)*np.reshape(wdv*WD*np.ones(NU+1),(-1,1))).ravel(), (sp/ds-1)*.6]
        r.append(np.maximum(0,floor(X)+rad*.88-X[:,1])*kf*5); nd=np.where(U>.84,-9,np.minimum(rad*.92,np.maximum(f0,.45))); r.append(np.maximum(0,nd-fs(X))*2.5); d=kt.query(X)[0]; r.append(np.maximum(0,np.minimum(rad*1.0,d0+.05)-d)*np.where(U<.05,0,2.))
        G=np.linalg.norm(X[:,None]-X[None],axis=2); r.append(np.where(far*ds>5.2,np.maximum(0,(rad[:,None]+rad[None])*1.0-G),0).max(1)*1.5); r.append(np.gradient(k)*3)
        if name[1]=='1': r.append(np.maximum(0,X[:,1]-5.0)*1.2); r.append(np.where((X[:,2]>5)&(X[:,2]<11.5)&(U>.45)&(U<.85),np.maximum(0,np.interp(X[:,2],LZ[:,2],LZ[:,0])+.45-X[:,0]),0)*3.)     # よけた形：高く盛り上げず、骨盤へ下る脚を外側に保つ
        return (X,k,d,G,ds,r) if full else np.concatenate([q.ravel() for q in r])
    p0=np.r_[np.linalg.norm(c0[1]-c0[0]),c0[2:-1].ravel()]; s=least_squares(res,p0,method='trf',max_nfev=60,x_scale=1.,ftol=1e-5); X,k,d,G,ds,r=res(s.x,True); X=resamp(X); b=1/np.maximum(curv(X),1e-6)
    print(name,'長さ %.1f'%np.linalg.norm(np.diff(X,axis=0),axis=1).sum(),'曲がりの半径の最小 %.2f'%b[1:-1].min(),'管の半径との比 %.2f'%(b/(1.06*rad))[1:-1].min(),'移動の最大 %.2f 平均 %.2f'%(np.linalg.norm(X-X0,axis=1).max(),np.linalg.norm(X-X0,axis=1).mean()),'後腹膜への沈み %.2f'%((floor(X)+rad*.88-X[:,1])*kf).max(),'臓器との距離/半径 %.2f'%(d/rad)[8:-3].min(),'自分との重なり %.2f'%np.where(far*ds>5.2,(rad[:,None]+rad[None])-G,-9).max(),'壁 %.2f'%fs(X)[(U<.84)].min(),'評価 %.2f'%s.cost,'残差',[round(float((q**2).sum()),2) for q in r],flush=True)
    return X
def put():                                                        # sig.js へ書き込む
    P=json.load(open(W+'sigpath.json')); s=open(W+'sig.js',encoding='utf-8').read(); i=s.index("  const PT = {\n"); j=s.index("  PT.f1 = PT.m1;"); f=lambda L:'['+', '.join('['+', '.join(('%.2f'%c).rstrip('0').rstrip('.') for c in p)+']' for p in L)+']'
    open(W+'sig.js','w',encoding='utf-8').write(s[:i]+"  const PT = {\n"+',\n'.join(f"    {k}: {f(P[k])}" for k in('m0','f0','m1'))+" };\n"+s[j:])
if __name__=='__main__' and sys.argv[1:]==['put']: put()
elif __name__=='__main__':
    t=time.time(); out={k:solve(k) for k in('m0','f0','m1')}; print('%.0fs'%(time.time()-t)); json.dump({k:[[round(float(c),2) for c in p] for p in resamp(v,27)] for k,v in out.items()},open(W+'sigpath.json','w'))
    for k,v in out.items(): print(k,resamp(v,14).round(1).tolist())
