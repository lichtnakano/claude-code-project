# 形状データの読み込みと断面の作図（共通部品）
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json, base64, numpy as np
B=ROOT
D=json.load(open(B+'src/lx.json')); TXD=json.load(open(B+'src/tx.json'))
def P(k,D=D): return np.frombuffer(base64.b64decode(D[k]['p']),'<i2').reshape(-1,3).astype(float)/100
def I(k,D=D): return np.frombuffer(base64.b64decode(D[k]['i']),'<u2').reshape(-1,3).astype(int)
def AO(k,D=D): return np.frombuffer(base64.b64decode(D[k]['ao']),'u1').astype(float)
WZ=np.array(D['wall']['z']); WP=np.array(D['wall']['p']); WL=np.array(D['wall']['lift']); NE=2.6
def prof(z):
    t=np.clip((np.asarray(z,float)-WZ[0])/(WZ[1]-WZ[0]),0,len(WZ)-1.0001); i=np.floor(t).astype(int); f=(t-i)[...,None]
    return WP[i]+(WP[i+1]-WP[i])*f
def wallTop(x,z):
    p=prof(z); xc,a,y0,y1=[p[...,q] for q in range(4)]; yc=y0+0.42*(y1-y0); u=np.minimum(0.999,np.abs((np.asarray(x)-xc)/a)); return yc+(y1-yc)*(1-u**NE)**(1/NE)
def wallBot(x,z):
    p=prof(z); xc,a,y0,y1=[p[...,q] for q in range(4)]; yc=y0+0.42*(y1-y0); u=np.minimum(0.999,np.abs((np.asarray(x)-xc)/a)); return yc-(yc-y0)*(1-u**NE)**(1/NE)
def section(V,F,ax,val):
    """平面 (軸 ax = val) との交線の線分"""
    d=V[:,ax]-val; s=d[F]; m=(s.min(1)<0)&(s.max(1)>=0); segs=[]
    for f in F[m]:
        q=[]
        for a,b in ((0,1),(1,2),(2,0)):
            da,db=d[f[a]],d[f[b]]
            if (da<0)!=(db<0): t=da/(da-db); q.append(V[f[a]]*(1-t)+V[f[b]]*t)
        if len(q)==2: segs.append(q)
    return np.array(segs)
COL=dict(liver='#7a4654',gb='#4a8a3a',stom='#d08c98',duod='#b06030',colT='#cc6c52',colA='#a05030',omen='#e0b020',lomen='#c0a040',mcol='#c08000',panc='#e39050',bd='#207020',pha='#d02020',pv='#3030a0',kidR='#905030',ivc='#5050c0',adrR='#d0a000')
