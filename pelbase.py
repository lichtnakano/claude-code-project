"""骨盤の作り直し（1）後腹壁・腸骨窩・仙骨前面の高さの地図 → pelbase.npz
   元データ（Z-Anatomy）の骨・筋・大血管の腹側の面を格子に落とし、脂肪と腹膜の厚さを足してなめらかにする。
   精管・精巣動静脈は入れない（V16 では、腹壁へ上がるこれらの管を高さの地図に含めたため、内鼠径輪の下に大きな突起ができていた）。"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import numpy as np, sys
from scipy.ndimage import gaussian_filter, distance_transform_edt, map_coordinates
sys.path.insert(0,ROOT); import geo
B=ROOT; Z=np.load(B+'zpel.npz')
H=.2; X0,Z0=-14.,-3.; NX,NZ=141,116                      # x -14..14, z -3..20
def raster(names,mode='max'):
    T=np.full((NZ,NX),-1e9)
    for n in names:
        V,F=(geo.P(n[4:]),geo.I(n[4:])) if n.startswith('app:') else (Z[n+'|V'].astype(float),Z[n+'|F']); A,Bv,C=V[F[:,0]],V[F[:,1]],V[F[:,2]]
        L=np.maximum(np.linalg.norm(Bv-A,axis=1),np.linalg.norm(C-A,axis=1)); m=(A[:,2].clip(-9,99)>-6)
        for k in (4,8,16,32):                             # 大きな三角形ほど細かく標本をとる
            s=m&(L<=k*.1)&(L>(k/2*.1 if k>4 else -1)) if k<32 else m&(L>1.6)
            if not s.any(): continue
            u,v=np.meshgrid(np.arange(k+1)/k,np.arange(k+1)/k); g=(u+v)<=1.0001; u,v=u[g],v[g]
            Q=(A[s][:,None]+(Bv[s]-A[s])[:,None]*u[:,None]+(C[s]-A[s])[:,None]*v[:,None]).reshape(-1,3)
            i=np.round((Q[:,0]-X0)/H).astype(int); j=np.round((Q[:,2]-Z0)/H).astype(int); ok=(i>=0)&(i<NX)&(j>=0)&(j<NZ); np.maximum.at(T,(j[ok],i[ok]),Q[ok,1])
    return T
S=lambda *a:[n+s for n in a for s in('.l','.r')]
mus=raster(S('Psoas major','Iliacus muscle','Piriformis muscle','Obturator internus','Coccygeus muscle','Iliococcygeus muscle','Hip bone')+['Sacrum','Coccyx','Vertebra L5','Vertebra L4','Vertebra L3','Intervertebral disc L3-L4','Intervertebral disc L4-L5','Intervertebral disc L5-S1'])
ves=raster(['app:aorta','app:ivc']+S('Common iliac artery','Common iliac vein'))   # 外腸骨動静脈は、あとで管として足す（骨盤側壁へ張り出す形になる）
x=X0+H*np.arange(NX); z=Z0+H*np.arange(NZ); XX,ZZ=np.meshgrid(x,z)
bad=mus<-50; i=distance_transform_edt(bad,return_distances=False,return_indices=True); mus=mus[i[0],i[1]]
mus=.5*(mus+mus[:,::-1])                                   # 左右の平均（骨と筋は左右対称とみなす）
# 筋・骨の上には脂肪が乗ってなだらかになる。血管は脂肪の下に少し埋まる
lo=np.minimum(mus,4.6)
base=gaussian_filter(lo,1.6)+.3
V=np.where(ves<-50,-9,ves+.12); up=V
soft=np.maximum(base,up)
for _ in range(3): soft=np.maximum(gaussian_filter(soft,1.0),up-.05*_)
Yn=gaussian_filter(soft,.7)
# V16 の後腹膜：上行・下行結腸が半分埋まる所と、頭側の縁はこれにあわせる
R=np.load(B+'ret16.npz')['ret.V']; RY=R[:,1].reshape(96,81); rx=lambda a:(a+16)/.4; rz=lambda a:(a+11)/.4
RI=map_coordinates(RY,[rz(ZZ),rx(XX)],order=1,mode='nearest')
sm=lambda a,b,t:(lambda u:u*u*(3-2*u))(np.clip((t-a)/(b-a),0,1))
w=1-sm(.4,3.2,ZZ)                                          # 頭側の縁
w=np.maximum(w,sm(-4.8,-6.2,XX)*(1-sm(10.0,12.5,ZZ))*sm(-13.4,-11.6,XX))      # 上行結腸・盲腸
w=np.maximum(w,sm(4.8,6.2,XX)*(1-sm(5.5,8.0,ZZ))*sm(13.4,11.6,XX))          # 下行結腸
Y=RI*w+Yn*(1-w)
np.savez(B+'pelbase.npz',Y=Y,x0=X0,z0=Z0,h=H,RI=RI,mus=mus,w=w)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
fig,A=plt.subplots(1,2,figsize=(17,8))
for a,q,t in((A[0],Y,'new base Y'),(A[1],Yn,'Yn')):
    m=a.contourf(x,z,q,levels=np.arange(-8,7,.5),cmap='terrain'); c=a.contour(x,z,q,levels=np.arange(-8,7,1),colors='k',linewidths=.4); a.clabel(c,fontsize=6); a.invert_yaxis(); a.set_aspect('equal'); a.set_title(t); plt.colorbar(m,ax=a)
plt.tight_layout(); plt.savefig(B+'pelbase.png',dpi=65); print('ok')
