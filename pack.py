"""V15 で追加・変更する形を、ページに埋め込む形式（lx_add.json）にまとめる"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import json,base64,numpy as np,sys
sys.path.insert(0,ROOT); import geo,meshfix
B=ROOT; Q=np.load(B+'calot_prep.npz'); C=np.load(B+'calot_p1.npz'); b0=np.load(B+'calot_bake0.npz'); b1=np.load(B+'calot_bake1.npz')
enc=lambda a: base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
pos=lambda V: enc(np.round(np.asarray(V)*100).astype('<i2')); idx=lambda F: enc(np.asarray(F).astype('<u2')); u8=lambda a: enc(np.clip(np.round(np.asarray(a)*255),0,255).astype('u1'))
def vol(V,F): a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]]; return np.einsum('ij,ij->i',a,np.cross(b,c)).sum()/6
out={}
for k in ('cysd','cysa','cnode','cov','hdl','chd','bd','pv','celi','cha','pha','gda'):
    V,F=C[k+'.V'],C[k+'.F']; v=vol(V,F); 
    if k not in('cov','hdl') and v<0: F=F[:,::-1]; print('flip',k)
    d={'p':pos(Q[k+'.V0'] if k+'.V0' in Q else V),'i':idx(F),'ao':u8(b1[k] if k in b1 else np.ones(len(V)))}
    if k+'.V0' in Q: d['q']=pos(V)
    if k+'.C' in Q: d['c']=enc(np.clip(np.round(Q[k+'.C']),0,255).astype('u1'))
    out[k]=d; print(k,len(V),'vol %.2f'%v)
out['liver']={'p':pos(meshfix.unfold(Q['liver.V'],Q['liver.F'],ang=80,hmin=.01)),'i':idx(Q['liver.F']),'ao':u8(b0['liver']),'ao1':u8(b1['liver'])}
pl=Q['plate']; i=np.where(pl>.03)[0]; out['liver']['pi']=enc(i.astype('<u2')); out['liver']['pw']=u8(pl[i]); out['liver']['sulcus']=[[round(float(v),2) for v in q] for q in Q['sulcus'][::5]]
for k in ('gb','stom','duod','colT'): assert len(b1[k])==len(geo.P(k)); out[k]={'ao1':u8(b1[k])}
from scipy.spatial import cKDTree
d,i=cKDTree(geo.P('lomen')).query(Q['lomen.V']); out['lomen']={'p':pos(Q['lomen.V']),'i':idx(Q['lomen.F']),'q':pos(Q['lomen.V1']),'ao':u8(geo.AO('lomen')[i]/255)}
AC={}                                                                            # 臓器の陰（よけたりめくったりする小腸・大網を除いて計算し直したもの：aoall.py）
for q in range(3): AC.update(np.load(B+f'aoall{q}.npz'))
# 大網の後葉の陰は、すぐ前の前葉と同じにする（後葉だけ暗く、挙上時に前葉のすきまから三角形の破片のように見えた。めくったときも、面に出た後葉が不自然に暗かった）
V,F=geo.P('omen'),geo.I('omen'); n=np.zeros_like(V); fn=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]]); [np.add.at(n,F[:,q],fn) for q in range(3)]; up=n[:,1]>0; print('大網 前葉 %d 点 平均%.2f／後葉 %d 点 平均%.2f'%(up.sum(),AC['omen'][up].mean(),(~up).sum(),AC['omen'][~up].mean()))
AC['omen']=AC['omen'].copy(); AC['omen'][~up]=AC['omen'][up][cKDTree(V[up][:,[0,2]]).query(V[~up][:,[0,2]])[1]]
for k,v in AC.items():
    q,l=(k.split('|')+[''])[:2]; n_=len(Q['lomen.V']) if q=='lomen' else len(geo.P(q)); assert len(v)==n_,(k,len(v),n_); out.setdefault(q,{})['ao1' if l else 'ao']=u8(.25+.75*v)
# 結腸ひも：走行（中心線）だけを元データからとり、帯はページの中で結腸の表面に沿って作る（taenia.js）。盲腸側の端は虫垂の根部へ集める
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
from scipy.ndimage import gaussian_filter1d
AB=np.load(B+'appx.npz')['app0'][:14].mean(0); CC=geo.P('colA'); CC=CC[CC[:,2]>8].mean(0)
for k in ('tFree','tMeso','tOm'):
    V,F=geo.P(k),geo.I(k); n=len(V); e=np.vstack([F[:,[0,1]],F[:,[1,2]],F[:,[2,0]]]); G=coo_matrix((np.linalg.norm(V[e[:,0]]-V[e[:,1]],axis=1),(e[:,0],e[:,1])),shape=(n,n)).tocsr(); G=G.maximum(G.T)
    a=int(np.argmax(np.linalg.norm(V-AB,axis=1)*0+dijkstra(G,indices=int(np.argmin(np.linalg.norm(V-AB,axis=1)))))); d=dijkstra(G,indices=a); b=(d/.45).astype(int)   # a：直腸側の端
    L=np.array([V[b==q].mean(0) for q in range(b.max()+1) if (b==q).any()]); L=gaussian_filter1d(L,1.6,axis=0,mode='nearest'); far=np.linalg.norm(L-AB,axis=1)>2.3; L=L[:np.where(far)[0].max()+1]
    u=np.linspace(0,1,9)[1:,None]; o=(L[-1]+AB)/2-CC; o/=np.linalg.norm(o); L=np.vstack([L,L[-1]+(AB-L[-1])*u+o*1.1*np.sin(np.pi*u)]); s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(L,axis=0),axis=1))]; m=int(s[-1]/.36)+1; L=np.stack([np.interp(np.linspace(0,s[-1],m),s,L[:,i]) for i in range(3)],1)
    out[k]={'p':pos(AB+np.eye(3)*.01),'i':idx([[0,1,2]]),'ao':u8(np.ones(3)),'line':pos(L)}; print('結腸ひも',k,'長さ%.1f cm 点%d'%(s[-1],m))
X=np.load(B+'appx.npz')                                                         # 虫垂・虫垂間膜・虫垂動脈
out['app']={'p':pos(X['app0']),'q':pos(X['app1']),'i':idx(X['appF']),'ao':u8(np.maximum(X['app.ao0'],.5)),'ao1':u8(np.maximum(X['app.ao1'],.5))}
out['mapp']={'p':pos(X['m0']),'q':pos(X['m1']),'i':idx(X['mF']),'ao':u8(X['m.ao0']),'ao1':u8(X['m.ao1']),'c':enc(np.clip(np.round(X['mC']),0,255).astype('u1'))}
out['appA']={'p':pos(X['aV']),'q':pos(X['aV1']),'i':idx(X['aF']),'ao':u8(np.ones(len(X['aV'])))}
json.dump(out,open(B+'src/lx_add.json','w'),separators=(',',':')); print('KB',len(open(B+'src/lx_add.json').read())//1024)
