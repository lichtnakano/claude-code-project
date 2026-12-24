"""2 つに分けた zpel_1.npz・zpel_2.npz をつないで zpel.npz に戻す（引数 split で分ける）"""
import os, sys, numpy as np
W=os.path.dirname(os.path.abspath(__file__))+'/'
if sys.argv[1:]==['split']:
    D=np.load(W+'zpel.npz'); n=sorted({k.split('|')[0] for k in D.files}); size=lambda q:sum(D[k].nbytes for k in(q+'|V',q+'|F') if k in D.files); half=sum(map(size,n))/2; t=0; P=({},{})
    for q in n:
        for k in(q+'|V',q+'|F'):
            if k in D.files: P[t>=half][k]=D[k]
        t+=size(q)
    assert sum(map(len,P))==len(D.files)
    for i in(0,1): np.savez_compressed(W+f'zpel_{i+1}.npz',**P[i])
else:
    O={}
    for i in(1,2): d=np.load(W+f'zpel_{i}.npz'); O.update({k:d[k] for k in d.files})
    np.savez_compressed(W+'zpel.npz',**O)
print('ok')
