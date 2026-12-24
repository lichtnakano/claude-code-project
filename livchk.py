"""肝臓の面の細い三角形・裏返り・法線の乱れを調べる（Rouvière 溝の近くを重点的に）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,base64,numpy as np,sys
W=ROOT
d=json.load(open(sys.argv[1] if len(sys.argv)>1 else W+'src/lx_add.json'))['liver']
p=np.frombuffer(base64.b64decode(d['p']),'<i2').reshape(-1,3)/100.; f=np.frombuffer(base64.b64decode(d['i']),'<u2').reshape(-1,3).astype(int); S=np.array(d['sulcus'])
a,b,c=p[f[:,0]],p[f[:,1]],p[f[:,2]]; n=np.cross(b-a,c-a); A=np.linalg.norm(n,axis=1)/2; u=n/np.maximum(2*A[:,None],1e-12)
L=np.stack([np.linalg.norm(b-a,axis=1),np.linalg.norm(c-b,axis=1),np.linalg.norm(a-c,axis=1)],1); h=2*A/np.maximum(L.max(1),1e-9)
e={}
for t,(i,j,k) in enumerate(f):
    for x,y in((i,j),(j,k),(k,i)): e.setdefault((min(x,y),max(x,y)),[]).append(t)
dih=np.zeros(len(f)); 
for (x,y),t in e.items():
    if len(t)==2: v=np.degrees(np.arccos(np.clip(u[t[0]]@u[t[1]],-1,1))); dih[t[0]]=max(dih[t[0]],v); dih[t[1]]=max(dih[t[1]],v)
m=p[f].mean(1); D=np.min(np.linalg.norm(m[:,None]-S[None],axis=2),axis=1)
print('三角形',len(f),'面積0',(A<1e-7).sum(),'高さ0.01cm未満',(h<.01).sum(),'0.02cm未満',(h<.02).sum(),'隣と90°以上',(dih>90).sum(),'120°以上',(dih>120).sum(),'境界の辺',sum(len(t)!=2 for t in e.values()))
q=np.where((D<1.2)&((dih>70)|(h<.015)))[0]; print('溝から1.2cm以内で異常',len(q))
for t in q[np.argsort(-dih[q])][:40]: print(t,'重心',np.round(m[t],2),'高さ%.3f 最長%.2f 二面角%.0f 溝まで%.2f'%(h[t],L[t].max(),dih[t],D[t]))
