"""骨・筋の符号つき距離（外が正）を骨盤の格子の上に作る： python pelbody.py → body.npz。もとの形は Z-Anatomy（zpel.npz）"""
import time,numpy as np
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pelsdf import *
Z=np.load(B+'zpel.npz'); t0=time.time(); out={}
def occ(names):                                             # 列ごとに光線を通し、入る・出るを数えて中身を決める
    M=np.zeros(N,bool)
    for nm in names:
        if nm+'|V' not in Z.files: print('ない',nm); continue
        V,T=Z[nm+'|V'].astype(float),Z[nm+'|F']; tr=BVHTree.FromPolygons(V.tolist(),T.tolist()); lo,hi=V.min(0),V.max(0); a=np.maximum(np.ceil((lo-LO)/H).astype(int),0); b=np.minimum(np.floor((hi-LO)/H).astype(int),N-1); z0=lo[2]-1.
        for i in range(a[0],b[0]+1):
            for j in range(a[1],b[1]+1):
                x,y=LO[0]+H*i+1e-3,LO[1]+H*j+1.3e-3; o=z0; hs=[]
                for _ in range(24):
                    r=tr.ray_cast(Vector((x,y,o)),Vector((0,0,1)))
                    if r[0] is None: break
                    hs.append((r[0].z,r[1].z)); o=r[0].z+1e-3
                q=[h for h,_ in hs]
                if len(q)%2: q=[h for k,h in enumerate(q) if k==0 or h-q[k-1]>.01]
                for u,v in zip(q[0::2],q[1::2]): k0,k1=int(np.ceil((u-LO[2])/H)),int(np.floor((v-LO[2])/H)); M[i,j,max(k0,0):max(k1+1,0)]=True
    return M
S={'hip':['Hip bone.l','Hip bone.r','Pubic symphysis','Interpubic disc','Superior pubic ligament'],'obt':['Obturator internus.l','Obturator internus.r'],'ips':['Iliacus muscle.l','Iliacus muscle.r','Psoas major.l','Psoas major.r']}
n=[k[:-2] for k in Z.files if k.endswith('|V')]; import re
S['sac']=[k for k in n if re.fullmatch(r'Sacrum|Coccyx|Vertebra L5|L5|Vertebra L4|.*[Ll]umbosacral.*disc.*|.*L5.*disc.*|.*disc.*L5.*|.*disc.*L4.*',k)]; S['lev']=[k for k in n if re.search(r'Pubococcygeus|Iliococcygeus|Pubo-analis|Coccygeus|Puborectalis',k)]; S['pir']=[k for k in n if re.search(r'^Piriformis',k)]
print({k:v for k,v in S.items() if k in('sac','lev','pir')})
for k,v in S.items(): m=occ(v); out[k]=signed(m,.13).astype('f2'); print(k,int(m.sum()),'%.1fs'%(time.time()-t0))
np.savez(B+'body.npz',**out)
