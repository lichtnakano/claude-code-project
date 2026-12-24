"""尿管と腸骨静脈の位置関係を直す（右の腎盂は kidure.py）：
もとの形（Z-Anatomy）では、尿管が腰部で大腰筋に最大 0.9cm 埋まり、骨盤縁では外腸骨動脈を貫いて、動脈と静脈のあいだを通っていた。
尿管は大腰筋の前面を下り、総腸骨動脈の分岐部の前を越えて、外腸骨静脈の内側を小骨盤へ入る。総腸骨〜外腸骨静脈は動脈の背側・内側へ下げる。
外腸骨動脈（とくに右）は大腰筋の内側縁に埋もれていたので、筋の側に動脈の通る溝を作り、大腰筋の面を距離の場から作り直す（groove）。
尿管と静脈は、高さ z ごとの横断面を x・y 方向へなめらかに移すだけで、点の数と並びは変えない。"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.argv=['x']; sys.path.insert(0,ROOT)
import numpy as np, json, base64, os
from kidfit import field, B
from scipy.optimize import least_squares
from scipy.interpolate import RegularGridInterpolator as RGI, PchipInterpolator as PC
W=B; f0=W+'kid/ure0.json'; O=json.load(open(f0)); D=json.load(open(W+'src/lx.json'))
KS=['civL','civR','eivL','eivR','ureL','psL','psR']                                                  # ureR のもとの形は kidure.py が保存している
for k in KS:
    if k not in O: O[k]=D[k]
json.dump(O,open(f0,'w'),separators=(',',':'))
import kidfit; kidfit.D.update({k:O[k] for k in('psL','psR')})                              # 何度実行しても、もとの大腰筋から計算する
dec=lambda o:(np.frombuffer(base64.b64decode(o['p']),'<i2').reshape(-1,3)/100.,np.frombuffer(base64.b64decode(o['i']),'<u2').reshape(-1,3).astype(int)); enc=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
def sec(P,F,z):                                                                            # 平面 z の断面：中心と、接線方向をならした半径
    t=P[F]; s=t[:,:,2]-z; q=[]
    for i,j in((0,1),(1,2),(2,0)):
        m=(s[:,i]<0)!=(s[:,j]<0); u=(s[m,i]/(s[m,i]-s[m,j]))[:,None]; q.append(t[m,i]+u*(t[m,j]-t[m,i]))
    q=np.vstack(q)[:,:2]
    if len(q)<6: return None
    c=(q.min(0)+q.max(0))/2; a=np.arctan2(*(q-c).T[::-1]); q=q[np.argsort(a)]; A=.5*abs(np.sum(q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1))); n=np.roll(q,-1,0); w=(q[:,0]*n[:,1]-n[:,0]*q[:,1]); g=((q+n)*w[:,None]).sum(0)/(3*w.sum()); return g[0],g[1],A
def line(P,F,Z):                                                                           # z ごとの中心と半径
    R=[(z,*s) for z in Z for s in[sec(P,F,z)] if s is not None]; R=np.array(R); T=np.gradient(R[:,1:3],R[:,0],axis=0); c=1/np.sqrt(1+(T**2).sum(1)); return R[:,0],R[:,1:3],np.sqrt(R[:,3]*c/np.pi)
def ylow(P,F,x,z):
    a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; q=(np.minimum(np.minimum(a[:,2],b[:,2]),c[:,2])<=z)&(np.maximum(np.maximum(a[:,2],b[:,2]),c[:,2])>=z); a,b,c=a[q],b[q],c[q]; d=(b[:,0]-a[:,0])*(c[:,2]-a[:,2])-(c[:,0]-a[:,0])*(b[:,2]-a[:,2]); d=np.where(np.abs(d)<1e-9,1e-9,d); r=[]
    for X in x:
        u=((X-a[:,0])*(c[:,2]-a[:,2])-(c[:,0]-a[:,0])*(z-a[:,2]))/d; v=((b[:,0]-a[:,0])*(z-a[:,2])-(X-a[:,0])*(b[:,2]-a[:,2]))/d; m=(u>=0)&(v>=0)&(u+v<=1); r.append((a[:,1]+u*(b[:,1]-a[:,1])+v*(c[:,1]-a[:,1]))[m].min() if m.any() else 9.)
    return r
X=json.load(open(W+'src/lx_pel.json')); GX=np.arange(.6,6.01,.1); GZ=np.arange(.6,14.01,.2); OUT={}
def solve(s,S):
    M=lambda k:dec(D[k+S]); U0,UF=dec(D['ureR']) if S=='R' else dec(O['ureL']); Z=np.arange(-6.25,13.01,.25); n=len(Z)
    zu,cu,ru=line(U0,UF,Z); assert len(zu)==n; ru=np.convolve(np.pad(ru,2,mode='edge'),np.ones(5)/5,'valid')
    za,ca,ra=line(*M('cia'),np.arange(1.2,5.6,.25)); zb,cb,rb=line(*M('eia'),np.arange(5.75,14.6,.25)); AZ=np.r_[za,zb]; AC=np.column_stack([np.vstack([ca,cb]),AZ]); AR=np.r_[ra,rb]
    zc,cc,rc=line(*dec(O['civ'+S]),np.arange(1.2,5.7,.25)); zd,cd,rd=line(*dec(O['eiv'+S]),np.arange(6.,15.6,.25)); VZ=np.r_[zc,zd]; VC=np.vstack([cc,cd]); VR=np.r_[rc,rd]; nv=len(VZ)
    lo,hi=np.array([min(s*.8,s*6.2),-3.6,-8.]),np.array([max(s*.8,s*6.2),4.2,10.]); ps=field('ps'+S,lo,hi,.15); kd=field('kid'+S,lo,hi,.15); kw=np.clip((Z-(-5.4 if S=='R' else -6.2))/.5,0,1)*(Z<0)
    G=np.min([[ylow(*dec(X[m]),s*GX,z) for z in GZ] for m in('pvM','pvF')],0); sf=RGI((GZ,GX),G,bounds_error=False,fill_value=None); surf=lambda x,z:np.where(z>=.6,sf(np.column_stack([np.clip(z,.6,14),np.clip(s*x,.6,6)])),9.)
    # 始めの形：動脈の前を越えて内側へ。静脈は下げる
    xu=PC([-6.25,3,4.5,5.5,6,6.5,7,7.5,8,8.5,9,10,11,12,13],[cu[0,0]*s,*np.interp([3,4.5],Z,cu[:,0]*s),3.2,3.1,2.95,2.75,2.5,2.35,2.4,2.55,2.95,3.3,*np.interp([12,13],Z,cu[:,0]*s)]); yu=PC([-6.25,3,4.5,5.5,6,6.5,7,7.5,8,8.5,9,10,11,12,13],[cu[0,1],*np.interp([3,4.5],Z,cu[:,1]),2.,1.9,1.55,1.15,.7,.1,-.35,-.7,-1.35,-1.75,*np.interp([12,13],Z,cu[:,1])])
    q=(Z>3); u=cu.copy(); u[q]=np.column_stack([s*xu(Z[q]),yu(Z[q])]); dv=PC([0,5,5.5,6,6.5,7,7.5,8,9,10,11,12,13,14,16],[0,0,-.05,-.25,-.55,-.85,-1.05,-1.15,-1.2,-1.2,-1.,-.6,-.2,0,0]); v=VC.copy(); v[:,1]+=dv(VZ)
    h=lambda a:np.maximum(0,a); sm=lambda t:np.clip(t,0,1)**2*(3-2*np.clip(t,0,1)); fu=sm((Z+6.25)/2.5)*sm((13-Z)/1.5); fv=np.clip((VZ-4.6)/.8,0,1)*np.clip((14.2-VZ)/.8,0,1)
    def res(p,full=False):
        a=cu+(p[:2*n].reshape(-1,2))*fu[:,None]; b=VC+p[2*n:].reshape(-1,2)*fv[:,None]; A3=np.column_stack([a,Z]); B3=np.column_stack([b,VZ])
        dA=np.linalg.norm(A3[:,None]-AC[None],axis=2)-AR[None]-ru[:,None]-.03; dV=np.linalg.norm(A3[:,None]-B3[None],axis=2)-VR[None]-ru[:,None]-.03; dW=np.linalg.norm(B3[:,None]-AC[None],axis=2)-VR[:,None]-AR[None]-.0
        gp=ps(A3)-ru-.02; gs=np.min([surf(a[:,0]+o,Z) for o in(-.12,0,.12)],0)-a[:,1]-ru-.05; gv=np.min([surf(b[:,0]+o,VZ) for o in(-.3,0,.3)],0)-b[:,1]-VR-.02; gq=ps(np.column_stack([b,np.minimum(VZ,9.9)]))-.72*VR
        ku=(Z>-4.6)&(Z<12.6); da=a-cu; db=b-VC; K=dict(動脈=h(-dA).max(1)*fu,静脈=h(-dV).max(1)*fu,大腰筋=h(-gp)*np.clip((Z+4.6)/.6,0,1)*(Z<9.9),腹膜=h(-gs)*(Z>=.6)*(Z<12.4),腎臓=h(ru*.9+.03-kd(A3))*kw,静脈と動脈=h(-dW).max(1)*fv,静脈と腹膜=h(-gv)*(VZ>5.5)*(VZ<10.2)*fv,静脈と筋=h(-gq)*(VZ<9.9)*fv)
        if full: return a,b,K
        return np.concatenate([6*np.concatenate([K[k] for k in('動脈','静脈','腹膜','静脈と動脈')]),4*K['大腰筋'],4*K['腎臓'],3*K['静脈と腹膜'],1.5*K['静脈と筋'],1.6*np.diff(da,2,axis=0).ravel(),1.6*np.diff(db,2,axis=0).ravel(),.9*np.diff(a,2,axis=0).ravel(),.6*np.diff(b,2,axis=0).ravel()*0,.02*da.ravel(),.05*db.ravel()])
    p0=np.r_[(u-cu).ravel(),(v-VC).ravel()]; r=least_squares(res,p0,max_nfev=60,x_scale=.3); a,b,K=res(r.x,True); print(S,'反復',r.nfev,{k:float(round(x.max(),2)) for k,x in K.items()})
    print('  尿管',[(float(z),*map(float,c.round(2))) for z,c in zip(Z[::4],a[::4])]); print('  静脈の移動',[(float(z.round(1)),*map(float,c.round(2))) for z,c in zip(VZ[14::3],(b-VC)[14::3])])
    return dict(Z=Z,cu=cu,a=a,VZ=VZ,VC=VC,b=b)
def bend(P,z,c0,c1):                                                                       # 断面ごとに移し、傾きの変化で管の太さが変わらないようにする
    g0,g1=np.gradient(c0,z,axis=0),np.gradient(c1,z,axis=0); I=lambda c:np.column_stack([np.interp(P[:,2],z,c[:,i]) for i in(0,1)]); m=(P[:,2]>=z[0])&(P[:,2]<=z[-1]); o=P[:,:2]-I(c0); 
    for g,e in((I(g0),1),(I(g1),-1)): l=np.linalg.norm(g,axis=1); t=g/np.maximum(l,1e-6)[:,None]; k=1/np.sqrt(1+l*l); f=(k if e>0 else 1/k)-1; o=o+((o*t).sum(1)*f)[:,None]*t
    Q=P.copy(); Q[m,:2]=(I(c1)+o)[m]; return Q
def groove(s,S,h=.14,nv=2200):                                                               # 大腰筋：距離場から動脈の通り道（内側・腹側へ開いた溝）を引いて、面を作り直す
    from skimage.measure import marching_cubes; from scipy.sparse import coo_matrix, diags; from scipy.sparse.csgraph import connected_components; import bpy
    P,F=dec(O['ps'+S]); lo,hi=P.min(0)-.5,P.max(0)+.5; g=field('ps'+S,lo,hi,h); AX=g.grid; val=g.values
    za,ca,ra=line(*dec(D['cia'+S]),np.arange(3.,5.6,.25)); zb,cb,rb=line(*dec(D['eia'+S]),np.arange(5.75,14.6,.25)); z=np.r_[za,zb]; c=np.vstack([ca,cb]); r=np.r_[ra,rb]; k=np.ones(5)/5; r=np.convolve(np.pad(r,2,mode='edge'),k,'valid')
    d=np.array([s*.86,-.51]); e=np.array([-d[1],d[0]]); X,Y,ZZ=np.meshgrid(*AX,indexing='ij'); qx,qy=X-np.interp(ZZ,z,c[:,0]),Y-np.interp(ZZ,z,c[:,1]); R=np.interp(ZZ,z,r)+.05; t=qx*d[0]+qy*d[1]; w=np.abs(qx*e[0]+qy*e[1])
    cv=np.where(t<0,np.where(t<-2.6,w-R+(-2.6-t),w-R),np.hypot(t,w)-R)+1.6*(1-np.clip((ZZ-3.6)/1.2,0,1)*np.clip((14.-ZZ)/2.5,0,1)); a,b=val,-cv; u=np.clip(.5+.5*(a-b)/.22,0,1); V=b*(1-u)+a*u+.22*u*(1-u); V[:, :, [0,-1]]=1; V[[0,-1]]=1; V[:,[0,-1]]=1
    v,f,_,_=marching_cubes(V,0,spacing=(h,)*3); v=v+lo; f=f[:,::-1]; n=len(v); ed=np.vstack([f[:,[0,1]],f[:,[1,2]],f[:,[2,0]]]); A=coo_matrix((np.ones(2*len(ed)),(np.r_[ed[:,0],ed[:,1]],np.r_[ed[:,1],ed[:,0]])),shape=(n,n)).tocsr(); A.data[:]=1
    cc=connected_components(A)[1]; m=cc==np.bincount(cc).argmax(); ix=np.cumsum(m)-1; f=ix[f[m[f].all(1)]]; v=v[m]; A=A[m][:,m]; Wm=diags(1/np.asarray(A.sum(1)).ravel())@A
    for _ in range(8): v=v+.5*(Wm@v-v); v=v-.53*(Wm@v-v)
    me=bpy.data.meshes.new('p'); me.from_pydata(v.tolist(),[],f.tolist()); me.validate(); ob=bpy.data.objects.new('p',me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active=ob; q=ob.modifiers.new('d','DECIMATE'); q.ratio=min(1,nv/len(v)); q.use_collapse_triangulate=True; bpy.ops.object.modifier_apply(modifier='d'); me=ob.data; me.calc_loop_triangles()
    Q=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',Q); Q=Q.reshape(-1,3); T=np.empty(len(me.loop_triangles)*3,np.int32); me.loop_triangles.foreach_get('vertices',T); T=T.reshape(-1,3); vol=lambda P,F:np.einsum('ij,ij->i',P[F[:,0]],np.cross(P[F[:,1]],P[F[:,2]])).sum()/6
    if vol(Q,T)*vol(P,F)<0: T=T[:,::-1]
    E=np.sort(np.vstack([T[:,[0,1]],T[:,[1,2]],T[:,[2,0]]]),1); cn=np.unique(E,axis=0,return_counts=True)[1]; from scipy.spatial import cKDTree; zz=(Q[:,2]<3.)|(Q[:,2]>14.6); dd=cKDTree(np.vstack([P[F].mean(1),P,(P[F[:,0]]+P[F[:,1]])/2,(P[F[:,1]]+P[F[:,2]])/2,(P[F[:,2]]+P[F[:,0]])/2])).query(Q[zz])[0]
    print('大腰筋',S,'点',len(P),'→',len(Q),'面',len(T),'体積 %.0f → %.0f cm3'%(abs(vol(P,F)),abs(vol(Q,T))),'開いた辺',int((cn!=2).sum()),'溝以外でのもとの面との差 中央値 %.2f 95%% %.2f cm'%(np.median(dd),np.percentile(dd,95))); return Q,T
if __name__=='__main__':
    new={'ps'+S:groove(s,S) for s,S in((-1,'R'),(1,'L'))}
    for s,S in((-1,'R'),(1,'L')):
        r=solve(s,S); u=dec(D['ureR'] if S=='R' else O['ureL'])[0]; new['ure'+S]=bend(u,r['Z'],r['cu'],r['a'])
        for k in('civ','eiv'): new[k+S]=bend(dec(O[k+S])[0],r['VZ'],r['VC'],r['b'])
    for f,sep in((W+'src/lx.json',(',',':')),):
        d=json.load(open(f))
        for k,P in new.items(): P,F=P if isinstance(P,tuple) else (P,None); d[k]={**(d[k]),'p':enc(np.round(P*100).astype('<i2')),**({} if F is None else {'i':enc(F.astype('<u2')),'ao':enc(np.full(len(P),220,'u1'))})}
        json.dump(d,open(f,'w'),separators=sep) if sep else json.dump(d,open(f,'w'))
