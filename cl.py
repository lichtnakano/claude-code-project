import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys; sys.path.insert(0,ROOT)
import numpy as np
Z=np.load(ROOT+'dump.npz')
def comps(F,n):
    p=np.arange(n)
    def f(a):
        while p[a]!=a: p[a]=p[p[a]]; a=p[a]
        return a
    for t in F:
        a,b,c=f(t[0]),f(t[1]),f(t[2]); p[b]=a; p[f(c)]=a
    r=np.array([f(i) for i in range(n)]); return r
def show(k,step=1.0):
    V,F=Z[k+'.V'],Z[k+'.F']; r=comps(F,len(V)); used=np.unique(F)
    for c in np.unique(r[used]):
        v=V[(r==c)]; 
        if len(v)<12: continue
        ax=np.argmax(np.ptp(v,axis=0)); q=v[:,ax]; print(k,'comp n',len(v),'min',v.min(0).round(2),'max',v.max(0).round(2),'axis','xyz'[ax])
        for a in np.arange(q.min(),q.max(),step):
            s=v[(q>=a)&(q<a+step)]
            if len(s): m=s.mean(0); print('    ',m.round(2),'r~',np.linalg.norm((s-m)[:,[i for i in range(3) if i!=ax]],axis=1).mean().round(2))
for k,s in (('pha',.8),('pv',1.5),('bd',.8),('lga',1.0),('spa',1.5)): show(k,s)
V=Z['aorta.V']; q=V[V[:,2]<0]; 
for a in np.arange(q[:,2].min(),0,1.5): s=q[(q[:,2]>=a)&(q[:,2]<a+1.5)]; print('aorta',s.mean(0).round(2),'yrange',s[:,1].min().round(2),s[:,1].max().round(2),'x',s[:,0].min().round(2),s[:,0].max().round(2))
V=Z['sma.V']; i=np.argsort(V[:,2])[:12]; print('sma top',V[i].mean(0).round(2), V.min(0).round(1),V.max(0).round(1))
V=Z['panc.V']; print('panc',V.min(0).round(1),V.max(0).round(1))
for x in range(-5,10): s=V[abs(V[:,0]-x)<.5]; print('  panc x',x,'n',len(s),'z',s[:,2].min().round(1),s[:,2].max().round(1),'y',s[:,1].min().round(1),s[:,1].max().round(1)) if len(s) else None
