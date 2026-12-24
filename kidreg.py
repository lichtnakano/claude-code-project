"""BodyParts3D（CC BY-SA 2.1 JP）の腎臓を、本モデルの座標へ合わせる。
肝臓・脾臓・胆嚢・副腎の表面どうしを、相似変換（拡大・回転・平行移動）の ICP で重ね、その変換を腎臓に使う。"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.path.insert(0,ROOT)
import numpy as np, json, base64, struct
from scipy.spatial import cKDTree
B=ROOT; D=json.load(open(B+'src/lx.json'))
def stl(p):
    b=open(p,'rb').read(); n=struct.unpack('<I',b[80:84])[0]
    if len(b)==84+50*n: a=np.frombuffer(b[84:],dtype=np.dtype([('n','<f4',3),('v','<f4',(3,3)),('a','<u2')])); T=a['v'].astype(float)
    else: T=np.array([[float(x) for x in l.split()[1:]] for l in b.decode('ascii','ignore').splitlines() if l.strip().startswith('vertex')]).reshape(-1,3,3)
    V,inv=np.unique(T.reshape(-1,3).round(4),axis=0,return_inverse=True); return V,inv.reshape(-1,3)
def app(k): d=D[k]; return np.frombuffer(base64.b64decode(d['p']),'<i2').reshape(-1,3)/100., np.frombuffer(base64.b64decode(d['i']),'<u2').reshape(-1,3)
def samp_(V,F,n=6000,seed=0):
    rg=np.random.default_rng(seed); a=V[F]; A=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1); f=rg.choice(len(F),n,p=A/A.sum()); u,v=rg.random((2,n)); m=u+v>1; u[m],v[m]=1-u[m],1-v[m]; return a[f,0]+(a[f,1]-a[f,0])*u[:,None]+(a[f,2]-a[f,0])*v[:,None]
P={'liver':'FMA7197','spleen':'FMA7196','gb':'FMA7202'}; S={k:stl(B+'bp3d/%s.stl'%v) for k,v in {**P,'a1':'FMA15629','a2':'FMA15630','kidR':'FMA7204','kidL':'FMA7205'}.items()}
for k,(V,F) in S.items(): print(k,len(V),len(F),'範囲',V.min(0).round(1),V.max(0).round(1),'重心',V.mean(0).round(1))
for k in('liver','spleen','gb','adrL','adrR','kidL','kidR'): V,F=app(k); print('本モデル',k,len(V),V.min(0).round(1),V.max(0).round(1),V.mean(0).round(1))
# ---- 相似変換の ICP（外れ値 20% を除く） ----
PAIR=[('liver','liver',1.),('spleen','spleen',1.),('gb','gb',.7),('a1','adrR',.4),('a2','adrL',.4)]
A=[]; Tt=[]
for a,b,w in PAIR: V,F=S[a]; A.append((samp_(V,F,int(7000*w)),b)); V,F=app(b); Tt.append((b,cKDTree(samp_(V,F,60000,1)),))
Tt=dict(Tt); R=np.diag([1.,-1,-1]); s=.1; q0=np.vstack([p.mean(0) for p,_ in A]); q1=np.vstack([Tt[b].data.mean(0) for _,b in A]); t=q1.mean(0)-s*(q0@R.T).mean(0)
def fit(X,Y):
    mx,my=X.mean(0),Y.mean(0); U,D_,Vt=np.linalg.svd((Y-my).T@(X-mx)); E=np.diag([1,1,np.sign(np.linalg.det(U@Vt))]); R=U@E@Vt; s=(D_*np.diag(E)).sum()/((X-mx)**2).sum(); return s,R,my-s*R@mx
for it in range(120):
    X=[];Y=[]
    for p,b in A:
        q=s*p@R.T+t; d,i=Tt[b].query(q); k=d<=np.quantile(d,.8); X.append(p[k]); Y.append(Tt[b].data[i[k]])
    s2,R2,t2=fit(np.vstack(X),np.vstack(Y)); e=abs(s2-s)/s+np.abs(R2-R).max()+np.abs(t2-t).max(); s,R,t=s2,R2,t2
    if e<1e-6: break
print('反復',it,'倍率',round(s*10,4),'回転角',round(float(np.degrees(np.arccos((np.trace(R@np.diag([1.,-1,-1]))-1)/2))),2),'度')
for p,b in A: d,_=Tt[b].query(s*p@R.T+t); print(b,'距離 中央 %.2f 90%% %.2f cm'%(np.median(d),np.quantile(d,.9)))
np.savez(B+'kid/reg.npz',s=s,R=R,t=t)
for k in('kidL','kidR'):
    V,F=S[k]; V2=s*V@R.T+t; W,G=app(k); d,_=cKDTree(samp_(W,G,30000,1)).query(samp_(V2,F,6000)); print(k,'新',V2.min(0).round(1),V2.max(0).round(1),V2.mean(0).round(1),'長径 %.1f cm'%np.ptp(V2@np.linalg.svd(V2-V2.mean(0),full_matrices=False)[2][0]),' 旧との距離 中央 %.2f 90%% %.2f'%(np.median(d),np.quantile(d,.9)))
