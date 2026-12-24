import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.path.insert(0,ROOT)
from geo import *; import field as F0
from scipy.spatial import cKDTree
V,F=P('liver'),I('liver'); e=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); bd=u[c==1]; print('boundary edges',len(bd))
if len(bd):
    adj={}
    for a,b in bd: adj.setdefault(a,[]).append(b); adj.setdefault(b,[]).append(a)
    seen=set()
    for s in adj:
        if s in seen: continue
        st=[s]; comp=[]
        while st:
            q=st.pop()
            if q in seen: continue
            seen.add(q); comp.append(q); st+=adj[q]
        p=V[comp]; print(' loop',len(comp),'c',p.mean(0).round(2),'r',np.linalg.norm(p-p.mean(0),axis=1).mean().round(2),'lifted',F0.liver(p).mean(0).round(2))
# 肝門の近く：臓側面の z（x,y の格子）
L=F0.liver(V); 
def visc(VV,x,y):   # その (x,y) で最も尾側の面の z
    s=section(VV,F,0,x); 
    if not len(s): return None
    z=[]
    for a,b in s:
        if (a[1]-y)*(b[1]-y)<=0 and a[1]!=b[1]: t=(y-a[1])/(b[1]-a[1]); z.append(a[2]+(b[2]-a[2])*t)
    return max(z) if z else None
for nm,VV in (('base',V),('lift',L)):
    print(nm,'visceral z:   y=',[2,3,4,5,6,7,8,9,10,11])
    for x in [-6,-5,-4,-3.5,-3,-2.5,-2,-1.5,-1,-.5,0,.5,1]: print('  x',x,[ (None if visc(VV,x,y) is None else round(visc(VV,x,y),1)) for y in [2,3,4,5,6,7,8,9,10,11]])
