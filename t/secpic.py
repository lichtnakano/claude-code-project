# 胸膜（青）・横隔膜（赤）の水平断面を並べて描く：python3 secpic.py 側 z,z,… 出力名（t/plsec.json を使う）
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, json, numpy as np
from PIL import Image, ImageDraw
B=ROOT
D=json.load(open(B+'t/plsec.json'))[sys.argv[1]]; Z=[float(v) for v in sys.argv[2].split(',')]; x0,x1,y0,y1=[float(v) for v in (sys.argv[4] if len(sys.argv)>4 else '-8,4,-6,3').split(',')]; K=52
def seg(o,z):
    P=np.array(o['P']).reshape(-1,3); I=np.array(o['I']).reshape(-1,3); T=P[I]; s=T[:,:,2]-z; m=(s.min(1)<0)&(s.max(1)>0); out=[]
    for t,d in zip(T[m],s[m]):
        q=[]
        for a in range(3):
            b=(a+1)%3
            if d[a]*d[b]<0: f=d[a]/(d[a]-d[b]); q.append(t[a]+(t[b]-t[a])*f)
        if len(q)==2: out.append(q)
    return out
W=int((x1-x0)*K); H=int((y1-y0)*K); im=Image.new('RGB',(W*min(3,len(Z)),H*((len(Z)+2)//3)),'white'); d=ImageDraw.Draw(im)
for n,z in enumerate(Z):
    ox,oy=W*(n%3),H*(n//3); d.rectangle([ox,oy,ox+W-1,oy+H-1],outline=(180,180,180)); d.text((ox+6,oy+6),f'z={z}',fill=(0,0,0))
    for g in range(int(x0),int(x1)+1): d.line([ox+(g-x0)*K,oy+H-6,ox+(g-x0)*K,oy+H],fill=(0,0,0)); d.text((ox+(g-x0)*K+2,oy+H-18),str(g),fill=(90,90,90))
    for g in range(int(y0),int(y1)+1): d.line([ox,oy+(y1-g)*K,ox+6,oy+(y1-g)*K],fill=(0,0,0)); d.text((ox+8,oy+(y1-g)*K-6),str(g),fill=(90,90,90))
    for k,c in (('pleura',(30,80,220)),('diaph',(220,40,30)),('peri',(40,150,60))):
        if k not in D: continue
        for a,b in seg(D[k],z):
            q=[ox+(a[0]-x0)*K,oy+(y1-a[1])*K,ox+(b[0]-x0)*K,oy+(y1-b[1])*K]
            if min(q[0],q[2])<ox or max(q[0],q[2])>ox+W or min(q[1],q[3])<oy or max(q[1],q[3])>oy+H: continue
            d.line(q,fill=c,width=2)
im.save(B+'shots/'+sys.argv[3]+'.png'); print(im.size)
