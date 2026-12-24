# 胸膜の下縁のうち横隔膜の真上にない点から、横隔膜の面までの最短距離と最も近い点：python3 vedge2.py 側
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys, json, numpy as np
B=ROOT
for s in sys.argv[1]:
    D=json.load(open(B+'t/plsec.json'))[s]; P=np.array(D['pleura']['P']).reshape(-1,3); I=np.array(D['pleura']['I']).reshape(-1,3); E={}
    for f in I:
        for a in range(3):
            k=tuple(sorted((int(f[a]),int(f[(a+1)%3])))); E[k]=E.get(k,0)+1
    b=sorted({v for k,c in E.items() if c==1 for v in k}); b=[i for i in b if P[i][2]>-24]
    d=np.array(D['diaph']['P']).reshape(-1,3); Td=d[np.array(D['diaph']['I']).reshape(-1,3)]
    def below(p):      # 真下・真上に横隔膜の面があるか
        a,b1,c=Td[:,0,:2],Td[:,1,:2],Td[:,2,:2]; q=p[:2]; cr=lambda u,v:u[:,0]*v[:,1]-u[:,1]*v[:,0]; s1,s2,s3=cr(b1-a,q-a),cr(c-b1,q-b1),cr(a-c,q-c); m=((s1>=0)&(s2>=0)&(s3>=0))|((s1<=0)&(s2<=0)&(s3<=0)); return Td[m][:,:,2].mean(1) if m.any() else []
    for i in b:
        z=below(P[i])
        if len(z)==0:
            r=np.linalg.norm(d-P[i],axis=1); j=r.argmin(); print(s,i,i%D['side']['NT'],P[i],'最短',round(float(r[j]),2),d[j])
