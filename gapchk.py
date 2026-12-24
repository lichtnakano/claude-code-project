"""内側アプローチのパッチの尾側の縁と、骨盤の面のずれを測る"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import bpy, numpy as np
from mathutils.bvhtree import BVHTree
B=ROOT; Z=np.load(B+'pw_mi.npz'); M=np.load(B+'pv_m.npz'); V,F=M['V'].astype(float),M['F']; P,Q=Z['V'].astype(float),Z['F']; t=BVHTree.FromPolygons(V.tolist(),F.tolist()); tp=BVHTree.FromPolygons(P.tolist(),Q.tolist())
def sd(q,tr,Vt): p,n,i,d=tr.find_nearest(q.tolist()); return float((q-np.array(p))@np.array(n))
for lo,hi in((10.6,10.9),(10.9,11.1),(11.1,11.3),(11.3,11.45),(11.45,11.6)):
    i=np.where((P[:,2]>lo)&(P[:,2]<=hi))[0]; d=np.array([sd(P[k],t,V) for k in i]); print('z %.2f-%.2f 点 %d 面とのずれ（正は腹側） 中央 %.3f 5%% %.3f 95%% %.3f 最大 %.3f'%(lo,hi,len(i),np.median(d),*np.quantile(d,[.05,.95]),np.abs(d).max()))
rm=Z['rm']; a=rm[F].any(1); zm=V[F][:,:,2].max(1); print('外す三角形',a.sum(),'うち尾側の端にかかるもの',(a&(zm>=11.42)).sum()); k=np.where(a&(zm>=11.42))[0]; c=V[F[k]].mean(1); print('範囲',c.min(0).round(2),c.max(0).round(2))
