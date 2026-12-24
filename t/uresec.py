import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,json,base64,numpy as np
B=ROOT; D=json.load(open(B+'src/lx.json')); dec=lambda k:(np.frombuffer(base64.b64decode(D[k]['p']),'<i2').reshape(-1,3)/100.,np.frombuffer(base64.b64decode(D[k]['i']),'<u2').reshape(-1,3).astype(int))
def sec(P,F,z):      # 平面 z の断面の線分
    a=P[F]; s=a[:,:,2]-z; o=[]
    for t,q in zip(a,s):
        p=[]
        for i,j in((0,1),(1,2),(2,0)):
            if (q[i]<0)!=(q[j]<0): u=q[i]/(q[i]-q[j]); p.append(t[i]+u*(t[j]-t[i]))
        if len(p)==2: o.append([x[:2] for x in p])
    return np.array(o)
import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
C=dict(dd="g",blad="k",colD="0.6",colS="0.6",colA="0.6",ure='#d8a000',ps='#c06040',cia='r',eia='r',civ='b',eiv='b',kid='#a06020',il='#d0a090',tesA='m',tesV='m',aorta='r',ivc='b')
fig,ax=plt.subplots(3,5,figsize=(20,12)); 
for z,A in zip(eval(sys.argv[1]),ax.ravel()):
    for k,c in C.items():
        for s in(('L','R') if k not in("aorta","ivc","blad","colD","colS","colA") else('',)):
            if k+s not in D: continue
            S=sec(*dec(k+s),z)
            for q in S: A.plot(q[:,0],q[:,1],color=c,lw=2.2 if k=='ure' else 1)
    A.set_title('z %.1f'%z); A.set_aspect('equal'); A.set_xlim(-6,6); A.set_ylim(-4,4); A.grid(alpha=.3)
plt.tight_layout(); plt.savefig(B+'out/uresec3.png',dpi=60)
