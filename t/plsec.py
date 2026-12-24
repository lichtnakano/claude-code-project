import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,sys,numpy as np
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
B=ROOT; R=json.load(open(B+'t/plsec.json')); out=sys.argv[1]
def sec(m,z):
    P=np.array(m['P']).reshape(-1,3); I=np.array(m['I']).reshape(-1,3); T=P[I]; o=[]
    d=T[:,:,2]-z; k=(d.min(1)<0)&(d.max(1)>0)
    for t,e in zip(T[k],d[k]):
        q=[]
        for a,b in ((0,1),(1,2),(2,0)):
            if e[a]*e[b]<0: f=e[a]/(e[a]-e[b]); q.append(t[a]+(t[b]-t[a])*f)
        if len(q)==2: o.append((q[0][:2],q[1][:2]))
    return o
Z=tuple(float(v) for v in sys.argv[2].split(",")) if len(sys.argv)>2 else (-37.07,-33.07,-30.07,-27.07,-24.07,-21.07)
fig,ax=plt.subplots(2,6,figsize=(27,10))
for r,s in enumerate('rl'):
    for c,z in enumerate(Z):
        A=ax[r][c]
        for k,col,lw in (('pleura','#c0504d',1.4),('peri','#4f81bd',1.2),('diaph','#8b5a2b',1.2),('phr','k',2.5),('vag','g',2.5),('sym','m',2.5),('rln','c',2.5),('lung0','#e9a',.8),('lung1','#c7a',.8),('lung2','#a8c',.8)):
            if k not in R[s]: continue
            for a,b in sec(R[s][k],z): A.plot([a[0],b[0]],[a[1],b[1]],color=col,lw=lw)
        A.plot(R[s]['side']['cx'],R[s]['side']['cy'],'r+'); A.set_title(f'{s} z={z}'); A.set_aspect('equal'); A.grid(alpha=.3); A.set_xlim(-12,14); A.set_ylim(-8,10)
plt.tight_layout(); plt.savefig(B+'shots/%s.png'%out,dpi=55)
