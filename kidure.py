"""腎臓の差し替え（kidpack.py）のあと、右の尿管の上端（腎盂）を新しい腎門へ合わせる。上端から約 3cm の範囲だけをなめらかに移す。もとの形は kid/ure0.json（Z-Anatomy）"""
import pathlib; ROOT=next(f'{d}/' for d in pathlib.Path(__file__).resolve().parents if (d/'all.sh').exists())      # このリポジトリの最上位（all.sh のある場所）
import sys,json,base64,os,numpy as np
B=ROOT; sys.path.insert(0,B)
import meshfix
from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import dijkstra; from scipy.spatial import cKDTree
dec=lambda o:(np.frombuffer(base64.b64decode(o['p']),'<i2').reshape(-1,3)/100.,np.frombuffer(base64.b64decode(o['i']),'<u2').reshape(-1,3).astype(int)); enc=lambda a:base64.b64encode(np.ascontiguousarray(a).tobytes()).decode()
D=json.load(open(B+"src/lx.json")); f0=B+'kid/ure0.json'
if not os.path.exists(f0): json.dump({'ureR':D['ureR']},open(f0,'w'),separators=(',',':'))
o=json.load(open(f0))['ureR']; V,F=dec(o); K,KF=dec(D['kidR'])
E,_,_=meshfix.topo(F,len(V)); w=np.linalg.norm(V[E[:,0]]-V[E[:,1]],axis=1)+1e-6; G=coo_matrix((np.r_[w,w],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(V),)*2).tocsr()
d=dijkstra(G,indices=np.argmax(V[:,2])); L=d.max()-d                                   # 上端からの道のり
def solid(P,F,X):                                                                      # 立体角で内外を調べる（内側 1）
    r=[]
    for x in X: a,b,c=(P[F[:,j]]-x for j in range(3)); la,lb,lc=(np.linalg.norm(q,axis=1) for q in(a,b,c)); r.append(2*np.arctan2(np.einsum('ij,ij->i',a,np.cross(b,c)),la*lb*lc+np.einsum('ij,ij->i',a,b)*lc+np.einsum('ij,ij->i',b,c)*la+np.einsum('ij,ij->i',c,a)*lb).sum()/(4*np.pi))
    return np.abs(np.array(r))
def move(sh,L0,L1): t=np.clip((L-L0)/(L1-L0),0,1); return V+.5*(1+np.cos(np.pi*t))[:,None]*np.array(sh)
def dens(P,F,n=30000,rng=np.random.default_rng(1)):
    a,b,c=P[F[:,0]],P[F[:,1]],P[F[:,2]]; A=np.linalg.norm(np.cross(b-a,c-a),axis=1); i=rng.choice(len(F),n,p=A/A.sum()); u,v=rng.random((2,n)); q=u+v>1; u[q],v[q]=1-u[q],1-v[q]; return a[i]+u[:,None]*(b-a)[i]+v[:,None]*(c-a)[i]
T={k:(cKDTree(dens(*dec(D[k]))),*dec(D[k])) for k in('kidR','duod','ivc','psR','adrR','liver','colA') if isinstance(D.get(k),dict) and 'p' in D[k]}
def rep(U,tag):
    q=L<5; s=[]
    for k,(t,P,f) in T.items(): dd=t.query(U[q])[0]; ins=solid(P,f,U[q])>.5; s.append('%s 最短%.2f 内側の点%d 深さ%.2f'%(k,dd.min(),ins.sum(),dd[ins].max() if ins.any() else 0))
    print(tag,'上端の中心',U[L<.5].mean(0).round(2),'｜'.join(s))
if __name__=='__main__':
    rep(V,'もと')
    U=move((-1.0,-.45,-1.35),1.0,3.4); rep(U,'移動後')
    for f,sep in((B+'src/lx.json',(',',':')),):
        d=json.load(open(f)); d['ureR']={**o,'p':enc(np.round(U*100).astype('<i2'))}; json.dump(d,open(f,'w'),separators=sep) if sep else json.dump(d,open(f,'w'))
