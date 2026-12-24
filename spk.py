# 面の細い突起を調べる：カメラから画素の向きに光線を飛ばし、面（表裏とも）と管との交点を並べる
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import bpy, sys, numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
W=ROOT
D=np.load(W+'pw_mt.npz',allow_pickle=True); print({k:D[k].shape for k in D.files})
V=D['V'].astype(float); F=D['F'].astype(int); tr=BVHTree.FromPolygons([tuple(p) for p in V],[tuple(f) for f in F])
cam=np.array([-2.05,6.51,6.93])
for tgt in ((-3.98,2.02,13.42),(-4.02,1.95,13.38),(-3.99,2.10,13.48),(-3.88,2.09,13.25),(-4.17,1.87,13.46)):
    d=np.array(tgt)-cam; d/=np.linalg.norm(d); o=cam.copy(); L=[]; t0=0
    for _ in range(5):
        h=tr.ray_cast(Vector(o),Vector(d))
        if h[0] is None: break
        t0+=h[3]+1e-3; L.append(f"{t0:.2f} f{h[2]} 向き{'表' if np.dot(h[1],d)<0 else '裏'}"); o=np.array(h[0])+d*1e-3
    print(tgt,L)
c=V[F].mean(1); m=(np.linalg.norm(c-np.array([-3.95,2.1,13.35]),axis=1)<.7); I=np.flatnonzero(m); print(len(I)); 
for i in I[:40]: print(i,V[F[i]].round(2).tolist())
