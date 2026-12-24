import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,json,base64,numpy as np
B=ROOT; sys.path.insert(0,B)
from scipy.spatial import cKDTree
from kidure import solid,dens
f=sys.argv[1] if len(sys.argv)>1 else B+'src/lx.json'
D=json.load(open(f)); dec=lambda k:(np.frombuffer(base64.b64decode(D[k]['p']),'<i2').reshape(-1,3)/100.,np.frombuffer(base64.b64decode(D[k]['i']),'<u2').reshape(-1,3).astype(int))
for s in 'RL':
    U,UF=dec('ure'+s)
    for k in('ps'+s,'il'+s,'kid'+s,'ivc','aorta','cia'+s,'civ'+s,'eia'+s,'eiv'+s,'colA','colD','duod','tesA'+s,'tesV'+s,'ima','sma','eivR','eivL','civR','civL'):
        if not(isinstance(D.get(k),dict) and 'p' in D[k]): continue
        P,F=dec(k); ins=solid(P,F,U)>.5
        if not ins.any(): continue
        dd=cKDTree(dens(P,F)).query(U)[0]; h=[]
        for z in np.arange(-7,17,1.):
            q=(U[:,2]>=z)&(U[:,2]<z+1)
            if (q&ins).any(): h.append('%d〜:%d/%d(%.2f)'%(z,(q&ins).sum(),q.sum(),dd[q&ins].max()))
        print('ure'+s,'が',k,'の中：',' '.join(h))
