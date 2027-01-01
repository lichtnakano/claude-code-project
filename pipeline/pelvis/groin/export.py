"""groin.npz と tube_mg.npz → 形の原本へ収める JSON（位置 cm、色は線形 0..255、mix は質感 3 つと部分の番号）。領域（triangle of doom・pain、Hesselbach三角）も新しい壁の上に張り直す"""
import sys,os,json,numpy as np
import bpy
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from pelsdf import *
from pelcol import lin,hx,KEYS
from pelao import ao,tree
from pelwtube import TB
from mathutils import Vector
from mathutils.bvhtree import BVHTree
Z=dict(np.load(B+'groin.npz',allow_pickle=True)); T=np.load(B+'tube_mg.npz',allow_pickle=True); G=__import__('pickle').load(open(B+'win_mg.pkl','rb'))['G'].astype('f4'); M=np.load(B+'pv_m.npz')
_L=Z['L']; _f,_m=[KEYS.index(k) for k in('pfat','psfa')]; _V=Z['V']; _q=(_L==_f)&(_V[:,0]<-6.9)&(_V[:,2]>10.5); _own=np.flatnonzero(_L==_m); _near=_own[np.array([np.argmin(((_V[_own]-p)**2).sum(1)) for p in _V[_q]],int)]; Z['C'][_q]=Z['C'][_near]; Z['K'][_q]=Z['K'][_near]; Z['L'][_q]=_m; print('筋の色に戻した脂肪',_q.sum())      # 腸恥靱帯の外側の溝に薄く残る脂肪は、面が粗くて塗りむらに見える
def tidy(L,F,small=45,rounds=6):                            # 部分の境目のぎざぎざと、飛び地をならす：まわりの頂点の多数決。数の少ない島は、囲んでいる部分に合わせる
    from collections import Counter; n=len(L); nb=[set() for _ in range(n)]
    for a,b,c in F: nb[a]|={b,c}; nb[b]|={a,c}; nb[c]|={a,b}
    L=L.copy(); out=0
    for _ in range(rounds):
        M=L.copy()
        for v in range(n):
            c=Counter(L[list(nb[v])].tolist()); k,m=c.most_common(1)[0] if c else (L[v],0)
            if k!=L[v] and m>=.6*len(nb[v]): M[v]=k
        L=M
    seen=np.zeros(n,bool)
    for v in range(n):
        if seen[v]: continue
        q=[v]; seen[v]=True
        for u in q:
            for w in nb[u]:
                if not seen[w] and L[w]==L[v]: seen[w]=True; q.append(w)
        if len(q)<small:
            c=Counter(int(L[w]) for u in q for w in nb[u] if L[w]!=L[v])
            if c: L[q]=c.most_common(1)[0][0]; out+=1
    print('ならした飛び地',out); return L
_keep=np.isin(Z['L'],[KEYS.index(k) for k in('drng','frng')]); _T=tidy(Z['L'].astype(int),Z['F']); Z['L']=np.where(_keep,Z['L'],_T).astype('u1')
Z['C']=np.where((Z['L']==_m)[:,None],Z['C']*np.array([.96,.93,.93]),Z['C'])                  # 腸腰筋は、上を走る神経が見分けられるように、わずかに暗くする
shade=lambda c,a:np.clip(np.round(lin(c)*((.22+.78*a)**1.249)[:,None]*np.array([1,.926,1.073])*255),0,255).astype(int)
def tube(C,r,k):
    t=np.gradient(C,axis=0); t/=np.linalg.norm(t,axis=1)[:,None]; a=np.cross(t[0],[.3,.9,.2]); A=[]
    for q in t: a=a-(a@q)*q; a/=np.linalg.norm(a); A.append(a)
    A=np.array(A); b=np.cross(t,A); ph=np.arange(k)/k*2*np.pi; n=A[:,None]*np.cos(ph)[None,:,None]+b[:,None]*np.sin(ph)[None,:,None]; V=(C[:,None]+n*np.reshape(r,(-1,1,1))).reshape(-1,3); F=[]; m=len(C)
    for i in range(m-1):
        for j in range(k): p,q=i*k+j,i*k+(j+1)%k; F+=[(p,q,p+k),(q,q+k,p+k)]
    N=n.reshape(-1,3); V=np.vstack([V,C[0]-t[0]*r[0]*.6,C[-1]+t[-1]*r[-1]*.6]); N=np.vstack([N,-t[0],t[-1]])
    for j in range(k): F+=[(m*k,(j+1)%k,j),(m*k+1,(m-1)*k+j,(m-1)*k+(j+1)%k)]
    F=np.array(F); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); 
    if (fn*N[F].mean(1)).sum()<0: F=F[:,::-1]
    return V,F,N
def fine(C,r,step):                                          # 中心線をなめらかに刻み直す
    l=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; u=np.linspace(0,l[-1],max(6,int(l[-1]/step)+1)); return np.stack([CubicSpline(l,C[:,i])(u) for i in range(3)],1),np.interp(u,l,r)
keep=M['F'][~(samp(G,M['V'])[M['F']]>.05).any(1)]; tubes={str(k):fine(T[f'{k}|C'],T[f'{k}|r'],.16 if T[f'{k}|r'].max()>.3 else .13) for k in T['keys']}; geoms={k:tube(C,r,16 if r.max()>.3 else 10) for k,(C,r) in tubes.items()}
tr=tree([(Z['V'],Z['F']),(M['V'],keep)]+[g[:2] for g in geoms.values()]); I=np.round(np.clip(Z['K'],0,1)*255).astype(int)
out=dict(bed=dict(pos=Z['V'].round(4).ravel().tolist(),nrm=Z['N'].round(4).ravel().tolist(),idx=Z['F'].ravel().tolist(),col=shade(np.clip(np.round(Z['C']),0,255),Z['ao']).ravel().tolist(),mix=I.ravel().tolist(),part=[KEYS[q] for q in Z['L']]),tubes={},zones={})
NERVE={'xln','xgg','xgf'}                                                                # 神経は、まわりの筋と見分けられるように、白に近い色とし、陰を浅くする
for k in NERVE: TB[k][2]=0xfffbec
for k,(V,F,N) in geoms.items():
    a=ao(V,N,tr,R=1.6,n=32,lift=.03); a=a if len(a) else a; out['tubes'][k]=dict(pos=V.round(4).ravel().tolist(),nrm=N.round(4).ravel().tolist(),idx=F.ravel().tolist(),col=shade(np.tile(np.array([(TB[k[:3]][2]>>16)&255,(TB[k[:3]][2]>>8)&255,TB[k[:3]][2]&255],float),(len(V),1)),(.85+.15*a) if k[:3] in NERVE else .35+.65*a).ravel().tolist(),line=tubes[k][0].round(3).tolist(),r=tubes[k][1].round(3).tolist()); print(k,len(V),'陰の中央 %.2f'%np.median(a))
# 領域
def res(C,n): C=np.asarray(C,float); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; u=np.linspace(0,1,n)*s[-1]; return np.stack([np.interp(u,s,C[:,i]) for i in range(3)],1)
def cut(C,L): s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))]; return C[s<=L]
surf=BVHTree.FromPolygons(np.vstack([Z['V']]+[geoms[k][0] for k in('xiaR','xivR')]).tolist(),np.vstack([Z['F'],geoms['xiaR'][1]+len(Z['V']),geoms['xivR'][1]+len(Z['V'])+len(geoms['xiaR'][0])]).tolist())
def fan(A,B_,nu=30,nv=20,off=.07,free=None):
    a,b=res(A,nu),res(B_,nu); v=np.linspace(0,1,nv)[None,:,None]; P=a[:,None]*(1-v)+b[:,None]*v; Q=np.empty_like(P)
    for i in range(nu):
        for j in range(nv): c,n,_,_=surf.find_nearest(Vector(P[i,j])); w=1. if free is None else float(sm(free[0],free[1],i/(nu-1))); Q[i,j]=np.array(c)*w+P[i,j]*(1-w)+np.array(n)*off
    for _ in range(3): R=Q.copy(); R[1:-1,1:-1]=.5*Q[1:-1,1:-1]+.125*(Q[:-2,1:-1]+Q[2:,1:-1]+Q[1:-1,:-2]+Q[1:-1,2:]); Q=R
    if off<.05:                                                                             # 壁に密着させる領域：ならしたあとで、もう一度壁へ寄せる（上を走る神経が、塗りの手前に出る）
        for i in range(nu):
            if free is not None and i/(nu-1)<free[1]+.05: continue
            for j in range(nv): c,n,_,_=surf.find_nearest(Vector(Q[i,j])); Q[i,j]=np.array(c)+np.array(n)*off
    return Q
def sheet(Q): nu,nv=Q.shape[:2]; i=np.arange(nu*nv).reshape(nu,nv); return Q.reshape(-1,3),np.vstack([np.stack([i[:-1,:-1],i[1:,:-1],i[:-1,1:]],-1).reshape(-1,3),np.stack([i[:-1,1:],i[1:,:-1],i[1:,1:]],-1).reshape(-1,3)])
EX=__import__('pickle').load(open(B+'extra_mg.pkl','rb')); ap=np.array([np.interp(.35,EX['ring_u'],EX['ring_p'][:,i]) for i in range(3)]); W_=lambda x,z,o=0.:(x,float(wallY(np.array([x]),np.array([z]))[0])+o,z); m=np.array([-1,1,1.])
near=lambda C,p:C[np.argmin(np.linalg.norm(C-p,axis=1)):]                                    # 内鼠径輪の口に近い所から始める
vd=near(tubes['xvdR'][0],ap); cord=near(tubes['xtvR'][0][::-1],ap); ie=tubes['xeaR'][0][::-1]
tract=np.array([W_(6.3,14.55,-.1),W_(6.9,14.1,.1),W_(7.8,13.25,.2),W_(8.9,12.1,.2),W_(9.7,11.2,.2),W_(10.4,10.5,.2),W_(10.9,9.9,.2),(11.,4.6,9.2),(10.8,3.4,8.4),(10.3,2.4,7.7),(9.7,1.7,7.1)])*m; hA=np.array([W_(2.95,11.3,.3),W_(2.9,12.6,.3),W_(2.8,14.0,.3),W_(2.65,15.6,.3),W_(2.5,17.0,.3)])*m; i0=np.argmin(np.abs(ie[:,2]-11.0)); i1=np.argmin(np.abs(ie[:,2]-15.6))
for k,Q in dict(doomR=fan(cut(vd,5.2),cut(cord,5.6),free=(.05,.3)),painR=fan(cut(cord,7.8),tract,nu=56,nv=32,off=.02,free=(.05,.3)),hessR=fan(hA,ie[min(i0,i1):max(i0,i1)+1])).items():
    V,F=sheet(Q); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); N=np.zeros_like(V); [np.add.at(N,F[:,i],fn) for i in range(3)]; N/=np.maximum(np.linalg.norm(N,axis=1),1e-9)[:,None]; c=np.array([-3.,8.,6.])-V.mean(0)
    if (N.mean(0)*c).sum()<0: F=F[:,::-1]; N=-N
    out['zones'][k]=dict(pos=V.round(4).ravel().tolist(),nrm=N.round(4).ravel().tolist(),idx=F.ravel().tolist()); print(k,len(V),V.mean(0).round(2))
out['ring']=dict(u=EX['ring_u'].round(4).tolist(),p=EX['ring_p'].round(4).tolist(),r=EX['ring_r'].round(4).tolist())
json.dump(out,open(B+'groin.json','w')); print('%.1f MB'%(os.path.getsize(B+'groin.json')/1e6))
