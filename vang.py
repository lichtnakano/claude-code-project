"""精管と精巣静脈のなす角（内鼠径輪から n cm の弦）。3次元の角と、臍のポートから見た見かけの角"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import numpy as np,sys
W=ROOT
def ang(f,a,b,s=''):
    t=np.load(W+f,allow_pickle=True); vas,tes=t[a+'|C'],t[b+'|C']; d=np.linalg.norm(vas[:,None]-tes[None],axis=2); i,j=np.unravel_index(d.argmin(),d.shape); r=(vas[i]+tes[j])/2; w=r-np.array([0,13.4,0]); w/=np.linalg.norm(w); o=[]
    for n in(2,3,4,5):
        P=[]
        for C in(vas,tes):
            i0=np.linalg.norm(C-r,axis=1).argmin(); e=C[i0:] if i0<len(C)/2 else C[:i0+1][::-1]; q=np.r_[0,np.cumsum(np.linalg.norm(np.diff(e,axis=0),axis=1))]; P.append(np.array([np.interp(n,q,e[:,c]) for c in range(3)])-r)
        g=lambda u,v:np.degrees(np.arccos(u@v/np.linalg.norm(u)/np.linalg.norm(v))); o.append(f'{n}cm 実 {g(*P):.0f}° 見かけ {g(*[p-w*(p@w) for p in P]):.0f}°')
    print(f,a,'輪',r.round(2),' / '.join(o))
ang('tube_m.npz','vasR','tesVR'); ang('tube_m.npz','vasL','tesVL'); ang('tube_mt.npz','xvdR','xtvR')
