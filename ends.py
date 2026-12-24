import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.path.insert(0,ROOT)
import numpy as np, field as F0
Z=np.load(ROOT+'dump.npz')
def near(k,q,n=14):
    V=Z[k+'.V']; d=np.linalg.norm(V-np.array(q),axis=1); i=np.argsort(d)[:n]; return V[i].mean(0).round(2), d[i[0]].round(2)
# 血管の端：開いた縁の輪
def loops(k):
    V,F=Z[k+'.V'],Z[k+'.F']; e=np.sort(np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]),1); u,c=np.unique(e,axis=0,return_counts=True); b=u[c==1]; adj={}
    for a,d in b: adj.setdefault(a,[]).append(d); adj.setdefault(d,[]).append(a)
    seen=set(); o=[]
    for s in adj:
        if s in seen: continue
        st=[s]; q=[]
        while st:
            x=st.pop()
            if x in seen: continue
            seen.add(x); q.append(x); st+=adj[x]
        p=V[q]; o.append((p.mean(0).round(2).tolist(),float(np.linalg.norm(p-p.mean(0),axis=1).mean().round(2)),len(q)))
    return o
for k in ('spa','lga','pha','pv','bd','sma','gb','duod','stom','lomen','spv','smv'): L=loops(k); print(k,len(L),L[:8])
V=Z['gb.V'].astype(float); s=F0.gbs(V); print('gb n',len(V),'s',s.min().round(2),s.max().round(2)); W=F0.gb(V)
for a in np.arange(-.12,1.15,.1):
    m=(s>=a)&(s<a+.1)
    if m.any(): print('  s %.2f n %d rest %s r %.2f | lift %s'%(a+.05,m.sum(),V[m].mean(0).round(2),np.linalg.norm(V[m]-V[m].mean(0),axis=1).mean(),W[m].mean(0).round(2)))
i=np.argsort(s)[:6]; print('neck tip rest',V[i].round(2).tolist(),'lift',W[i].round(2).tolist())
v=Z['bd.V']; o=np.argsort(v[:,0]); print('bd: x sorted'); 
for x in np.arange(-3.2,-1.3,.2): m=(v[:,0]>=x)&(v[:,0]<x+.2)&(v[:,2]<-10.6); print('  ',v[m].mean(0).round(2) if m.any() else None, m.sum())
print('liver n',len(Z['liver.V']),'gb',len(V),{k[:-2]:len(Z[k]) for k in Z.files if k.endswith('.V') and len(Z[k])>1500})
