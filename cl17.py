"""管状の構造の中心線を取り出す → cl17.npz （ring ごとの平均。輪の点の数は 12）"""
import numpy as np, re
Z=np.load('zpel.npz'); O={}
def cl(n,k=12):
    V=Z[n+'|V'].astype(float); m=len(V)//k
    C=V[:m*k].reshape(m,k,3).mean(1); r=np.linalg.norm(V[:m*k].reshape(m,k,3)-C[:,None],axis=2).mean(1); return C,r
names=['Ureter.l','Ureter.r','Ductus deferens.l','Left testicular artery','Left testicular vein','External iliac artery.l','External iliac vein.l','Common iliac artery.l','Common iliac artery.r','Common iliac vein.l','Common iliac vein.r','Internal iliac artery.l','Internal iliac vein.l','Anterior division of internal iliac artery.l','Posterior division of internal iliac artery.l','Obturator artery.l','Obturator nerve.l','Inferior epigastric artery.l','Inferior epigastric vein.l','Genitofemoral nerve.l','Genital branch of genitofemoral nerve.l','Femoral branch of genitofemoral nerve.l','Lateral femoral cutaneous nerve.l','Femoral nerve.l','Ilio-inguinal nerve.l','Median sacral artery','Superior anorectal artery','Inferior gluteal artery.l','Internal pudendal artery.l','Superior gluteal artery.l','Sciatic nerve.l','Femoral artery.l','Femoral vein.l','Inferior gluteal veins.l','Inferior mesenteric artery','Sigmoid arteries']
for n in names:
    V=Z[n+'|V']; best=None
    for k in (12,):
        C,r=cl(n,k); best=(C,r)
    C,r=best; O[n+'|C']=C; O[n+'|r']=r; L=np.linalg.norm(np.diff(C,axis=0),axis=1)
    print(n,len(V),'rings',len(C),'len %.1f maxstep %.2f'%(L.sum(),L.max()),'r %.2f-%.2f'%(r.min(),r.max()),'A',C[0].round(1).tolist(),'B',C[-1].round(1).tolist())
np.savez('cl17.npz',**O)
d=O['Ductus deferens.l|C']; t=O['Left testicular artery|C']; print('vas'); print(d[::12].round(1).tolist()); print('tes'); print(t[::20].round(1).tolist())
g=O['Genital branch of genitofemoral nerve.l|C']; print('genital br',g[::8].round(1).tolist()); ie=O['Inferior epigastric artery.l|C']; print('iea',ie[::10].round(1).tolist())
