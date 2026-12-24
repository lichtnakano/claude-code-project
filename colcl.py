"""結腸（上行・横行・下行）の中心線と半径 → src/lx_col.json。小腸が結腸の中へ入らないようにする当たり判定に使う"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,numpy as np
from scipy.ndimage import gaussian_filter1d
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
B=ROOT; d=json.load(open(B+'om/dump.json')); out=[]
for k,ends in(('colA',((-8.8,1.5,9.5),(-8.0,2.5,-6.0))),('colT',((-8.6,3.8,-5.4),(9.6,2.9,-7.6))),('colD',((9.2,2.2,-8.0),(8.0,1.0,10.5)))):
    V=np.array(d['o'][k]['p']).reshape(-1,3); F=np.array(d['o'][k]['i']).reshape(-1,3); n=len(V); e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); G=coo_matrix((np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); G=G.maximum(G.T)
    a=np.argsort(np.linalg.norm(V-np.array(ends[0]),axis=1))[:40]; D=dijkstra(G,indices=a).min(0); D[~np.isfinite(D)]=-1; h=.7; L=[]                      # 一端からの道のりで輪切りにし、各輪の重心と半径をとる
    for q in range(int(D.max()/h)+1):
        s=(D>=q*h)&(D<(q+1)*h)
        if s.sum()<12: continue
        c=V[s].mean(0); L.append([*c,np.median(np.linalg.norm(V[s]-c,axis=1))])
    L=np.array(L); C=gaussian_filter1d(L,1.2,axis=0,mode='nearest'); 
    for i in range(len(C)): dd=np.linalg.norm(V-C[i,:3],axis=1); C[i,3]=np.quantile(np.sort(dd)[:max(20,int(.06*n*1/len(C)*8))],.5)
    C[:,3]=gaussian_filter1d(np.clip(C[:,3],1.2,2.4),1.5,mode='nearest'); print(k,'輪',len(C),'半径 %.2f..%.2f'%(C[:,3].min(),C[:,3].max()),'端',C[0].round(1).tolist(),C[len(C)//2].round(1).tolist(),C[-1].round(1).tolist())
    # 確かめ：表面の点から、中心線の管までの差
    from scipy.spatial import cKDTree
    dd,ii=cKDTree(C[:,:3]).query(V); r=dd-C[ii,3]; print('   表面 − 管：中央 %.2f 5%% %.2f 95%% %.2f'%(np.median(r),np.quantile(r,.05),np.quantile(r,.95))); out+=C.round(2).tolist()
json.dump({'colc':out},open(B+'src/lx_col.json','w'),separators=(',',':')); print('点',len(out))
