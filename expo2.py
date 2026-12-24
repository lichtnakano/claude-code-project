"""窓の外（腹膜が残っている所）で、血管・神経の管が腔へ出ている所を探す： expo2.py 状態…"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,pickle,numpy as np
from scipy.ndimage import map_coordinates
from pelsdf import LO,H
B=ROOT
for st in sys.argv[1:]:
    F=np.load(B+f'fld_{st}.npz')['F']; T=np.load(B+f'tube_{st}.npz',allow_pickle=True); G=pickle.load(open(B+f'win_{st}.pkl','rb'))['G'].astype('f4'); print('==',st)
    sm_=lambda A,X:map_coordinates(A,((X-LO)/H).reshape(-1,3).T,order=1,mode='nearest').reshape(X.shape[:-1])
    for k in [str(x) for x in T['keys']]:
        C,r=T[k+'|C'],T[k+'|r']; D=np.gradient(C,axis=0); D/=np.linalg.norm(D,axis=1)[:,None]; a=np.cross(D,[.03,.02,1.]); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(D,a); th=np.linspace(0,2*np.pi,24,endpoint=False)
        X=C[:,None]+r[:,None,None]*(a[:,None]*np.cos(th)[None,:,None]+b[:,None]*np.sin(th)[None,:,None]); f=sm_(F,X); g=sm_(G,X); m=(f>.02)&(g<-.25)
        if m.sum()>=3 and k[0]=='x': i=np.flatnonzero(m.any(1)); print(k,'点',int(m.sum()),'高さ %.2f'%f[m].max(),'範囲 %s 〜 %s'%(C[i[0]].round(1).tolist(),C[i[-1]].round(1).tolist()),'輪の番号',i[0],'〜',i[-1],'/',len(C),'窓の外へ %.2f'%(-g[m].min()))
